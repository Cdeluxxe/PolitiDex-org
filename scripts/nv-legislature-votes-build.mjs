#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// nv-legislature-votes-build — Nevada floor roll calls for the mapped bills only
// ─────────────────────────────────────────────────────────────────────────────
// Reads official Final Passage roll calls from the Nevada Electronic Legislative
// Information System (leg.state.nv.us/App/NELIS/REL/) for each bill in
// db/vr-nevada-bills.json (83rd Regular Session 2025 and 36th Special Session
// Nov 2025) and writes db/nv-legislature-votes.json and db/nv-legislature-audit.json.
//
// KEPT MOTIONS: Official Final Passage floor roll calls only (voteTypeId=3),
// Assembly and Senate. Committee votes, amendments, and procedural motions are
// never kept.
//
// CHECKS. Every roll call is verified against its own official NELIS counts:
// parsed Yea === official Yea, parsed Nay === official Nay, parsed Other
// (Excused + Not Voting + Absent) === official Excused + Not Voting + Absent,
// total parsed === official All, zero duplicate members on one roll call, and
// zero unrecognized voter names.
//
// MATCHING. NELIS prints every voter as "Last, First" in each chamber. Chamber-
// aware matching distinguishes shared surnames across chambers (e.g. Ira Hansen
// in Senate vs Alexis Hansen in Assembly; Rochelle Nguyen in Senate vs Duy
// Nguyen in Assembly). Two Assemblymembers who served in the 83rd Regular
// Session and departed before the 36th Special Session — Ken Gray (HD 39,
// succeeded by Blayne Osborn) and Toby Yurek (HD 19, succeeded by Jason
// Patchett) — are listed in NV_DEPARTED so their 83rd-session votes are never
// credited to their successors; Osborn and Patchett match on 36th Special
// Session votes where they actually sat.
//
//   node scripts/nv-legislature-votes-build.mjs fetch   # polite fetch into .cache/nv-legislature/
//   node scripts/nv-legislature-votes-build.mjs build   # cache -> db/nv-legislature-votes.json
//   node scripts/nv-legislature-votes-build.mjs audit   # 30-roll-call Tier 2 audit -> db/nv-legislature-audit.json
//
// No database, no Blobs. Display and State record input only.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = path.join(ROOT, ".cache/nv-legislature");
const OUT = path.join(ROOT, "db/nv-legislature-votes.json");
const AUDIT_OUT = path.join(ROOT, "db/nv-legislature-audit.json");
const BILLS = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-nevada-bills.json"), "utf8"));

export const NV_DEPARTED = {
  "H|gray, ken": "Ken Gray (HD 39, departed after 83rd Regular Session; succeeded by Blayne Osborn)",
  "H|yurek, toby": "Toby Yurek (HD 19, departed after 83rd Regular Session; succeeded by Jason Patchett)",
};

const NAME_ALIASES = {
  "S|cruz-crawford, michelee shelly": "crawford_nv",
  "S|cruz-crawford, michelee": "crawford_nv",
  "S|taylor, angela": "taylor_nv",
  "S|taylor, angela d.": "taylor_nv",
  "S|buck, carrie": "carrie_buck",
  "S|buck, carrie ann": "carrie_buck",
  "S|cannizzaro, nicole": "nicole_cannizzaro",
  "S|dondero loop, marilyn": "marilyn_dondero_loop",
  "S|titus, robin": "robin_titus",
  "H|o'neill, pk": "o_neill_nv",
  "H|o'neill, p.k.": "o_neill_nv",
  "H|hafen, gregory": "hafen_nv",
  "H|hafen, greg": "hafen_nv",
  "H|koenig, gregory": "koenig_nv",
  "H|koenig, greg": "koenig_nv",
  "H|moore, cinthia": "moore_nv",
  "H|moore, cinthia zermeno": "moore_nv",
  "H|carter, max": "carter_nv",
  "H|d'silva, reuben": "d_silva_nv",
  "H|la rue hatch, selena": "la_rue_hatch_nv",
  "H|monroe-moreno, daniele": "monroe_moreno_nv",
  "H|torres-fossett, selena": "torres_fossett_nv",
  "H|brown-may, tracy": "brown_may_nv",
};

function decodeEntities(s) {
  return String(s || "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/[’‘]/g, "'");
}

function normName(s) {
  return decodeEntities(s)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/["“”]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function loadNvRoster() {
  const src = fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8");
  const sandbox = { window: {} };
  vm.runInNewContext(src, sandbox);
  const data = sandbox.window.CMP_DATA || {};
  const byKey = new Map();
  const sitting = { S: [], H: [] };
  for (const [id, p] of Object.entries(data)) {
    if (!p || p.state !== "Nevada" || p.candidate) continue;
    const dist = String(p.district || "");
    const office = String(p.office || "");
    let ch = null;
    if (/^SD\s*\d+/i.test(dist) || /Senate/i.test(office)) ch = "S";
    else if (/^HD\s*\d+/i.test(dist) || /Assembly/i.test(office)) ch = "H";
    if (!ch) continue;
    sitting[ch].push({ id, name: p.name, district: dist });
    const parts = String(p.name || "").trim().split(/\s+/);
    const first = parts[0] || "";
    const last = parts.slice(1).join(" ");
    const kFull = ch + "|" + normName(last + ", " + first);
    byKey.set(kFull, id);
    if (parts.length >= 2) {
      const kSimple = ch + "|" + normName(parts[parts.length - 1] + ", " + parts[0]);
      if (!byKey.has(kSimple)) byKey.set(kSimple, id);
    }
  }
  for (const [k, id] of Object.entries(NAME_ALIASES)) byKey.set(k, id);
  return { byKey, sitting };
}

export function matchNvMember(roster, chamber, rawName) {
  const clean = normName(rawName);
  const k = chamber + "|" + clean;
  if (NV_DEPARTED[k]) return { status: "departed", note: NV_DEPARTED[k] };
  if (roster.byKey.has(k)) return { status: "matched", id: roster.byKey.get(k) };
  const stripped = clean.replace(/,\s*(ii|iii|jr\.?|sr\.?)$/i, "").replace(/\s+[a-z]\.?$/, "").trim();
  const k2 = chamber + "|" + stripped;
  if (NV_DEPARTED[k2]) return { status: "departed", note: NV_DEPARTED[k2] };
  if (roster.byKey.has(k2)) return { status: "matched", id: roster.byKey.get(k2) };
  return { status: "unrecognized", raw: rawName, clean };
}

async function fetchCached(url, relFile) {
  fs.mkdirSync(CACHE, { recursive: true });
  const fp = path.join(CACHE, relFile);
  if (fs.existsSync(fp)) return fs.readFileSync(fp, "utf8");
  const res = await fetch(url, { headers: { "User-Agent": "PolitiDex-StateRecord/1.0" } });
  if (!res.ok) throw new Error("HTTP " + res.status + " for " + url);
  const txt = await res.text();
  fs.writeFileSync(fp, txt);
  await new Promise((r) => setTimeout(r, 80));
  return txt;
}

const MONTHS = {
  january: "01", february: "02", march: "03", april: "04", may: "05", june: "06",
  july: "07", august: "08", september: "09", october: "10", november: "11", december: "12",
};

function parseNelisDate(s) {
  const m = /([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})/.exec(String(s || ""));
  if (!m) return null;
  const mm = MONTHS[m[1].toLowerCase()];
  if (!mm) return null;
  return m[3] + "-" + mm + "-" + String(m[2]).padStart(2, "0");
}

function parseBillVotesHtml(html) {
  const out = [];
  const blocks = html.split(/<h2[^>]*class="h4"[^>]*>/i).slice(1);
  for (const blk of blocks) {
    const headM = /^([^<]+)<\/h2>/i.exec(blk);
    if (!headM) continue;
    const heading = headM[1].replace(/\s+/g, " ").trim();
    const chamber = /^Assembly/i.test(heading) ? "H" : /^Senate/i.test(heading) ? "S" : null;
    if (!chamber) continue;
    const vkM = /voteKey=(\d+)/i.exec(blk);
    if (!vkM) continue;
    const vk = Number(vkM[1]);
    const passedM = /<span>\s*(Passed|Failed)\s*<\/span>\s*<span>([^<]*)<\/span>/i.exec(blk);
    let result = "Passed";
    if (passedM) {
      result = /No/i.test(passedM[2]) || /Failed/i.test(passedM[1]) ? "Failed" : "Passed";
    }
    const dateM = /Date\s*<span>([^<]+)<\/span>/i.exec(blk);
    const date = dateM ? parseNelisDate(dateM[1]) : null;
    const getCount = (label) => {
      const m = new RegExp(label + ":\\s*(\\d+)", "i").exec(blk);
      return m ? Number(m[1]) : 0;
    };
    const all = getCount("All");
    const yea = getCount("Yea");
    const nay = getCount("Nay");
    const excused = getCount("Excused");
    const notVoting = getCount("Not Voting");
    const absent = getCount("Absent");
    out.push({
      chamber,
      heading,
      vk,
      date,
      result,
      official: { all, yea, nay, excused, notVoting, absent },
    });
  }
  return out;
}

function parseVoteMembersHtml(html) {
  const rows = [];
  const re = /<div\s+class="vote-([a-z-]+)\s+vote[^"]*"[^>]*>[\s\S]*?<\/i>([\s\S]*?)\(\s*([A-Za-z ]+?)\s*\)\s*<\/div>/gi;
  let m;
  while ((m = re.exec(html))) {
    const rawName = decodeEntities(m[2]).replace(/\s+/g, " ").trim();
    const voteWord = m[3].replace(/\s+/g, " ").trim();
    let code = "A";
    if (/^Yea$/i.test(voteWord)) code = "Y";
    else if (/^Nay$/i.test(voteWord)) code = "N";
    else code = "A";
    rows.push({ rawName, voteWord, code });
  }
  return rows;
}

function parseOutcomeFromOverview(html) {
  const plain = decodeEntities(html).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  if (/Approved by the Governor/i.test(plain)) return "Approved by Governor";
  if (/Vetoed by the Governor/i.test(plain)) return "Vetoed by Governor";
  if (/Became law without/i.test(plain)) return "Became law without signature";
  if (/Enrolled and delivered to Secretary of State|File\s+\d+/i.test(plain)) return "Filed with Secretary of State";
  if (/Failed to pass|No further action/i.test(plain)) return "Failed";
  return null;
}

async function cmdFetch() {
  let fetched = 0;
  for (const b of BILLS.bills) {
    const sess = b.session || "83rd2025";
    const bk = b.billKey;
    await fetchCached(
      "https://www.leg.state.nv.us/App/NELIS/REL/" + sess + "/Bill/FillSelectedBillTab?selectedTab=Overview&billKey=" + bk,
      "ov-" + sess + "-" + bk + ".html"
    );
    const votesHtml = await fetchCached(
      "https://www.leg.state.nv.us/App/NELIS/REL/" + sess + "/Bill/GetBillVotes?billKey=" + bk + "&voteTypeId=3",
      "votes-" + sess + "-" + bk + ".html"
    );
    const rolls = parseBillVotesHtml(votesHtml);
    for (const r of rolls) {
      await fetchCached(
        "https://www.leg.state.nv.us/App/NELIS/REL/" + sess + "/Bill/GetBillVoteMembers?voteKey=" + r.vk + "&voteResultPanel=All",
        "members-" + sess + "-" + r.vk + ".html"
      );
      fetched++;
    }
  }
  console.log("Fetched/cached " + BILLS.bills.length + " bills and " + fetched + " Final Passage roll calls.");
}

function buildAllRolls() {
  const roster = loadNvRoster();
  if (roster.sitting.S.length !== 21 || roster.sitting.H.length !== 42) {
    throw new Error("Expected 21 Senate & 42 Assembly in cmp-data.js, got S=" + roster.sitting.S.length + " H=" + roster.sitting.H.length);
  }
  const billsMeta = {};
  const rolls = [];
  let totalVoterRows = 0, matchedRows = 0, departedRows = 0, unrecognizedRows = 0;

  for (const b of BILLS.bills) {
    const sess = b.session || "83rd2025";
    const bk = b.billKey;
    const ovPath = path.join(CACHE, "ov-" + sess + "-" + bk + ".html");
    const ovHtml = fs.existsSync(ovPath) ? fs.readFileSync(ovPath, "utf8") : "";
    billsMeta[b.bill] = {
      title: b.title,
      session: sess,
      billKey: bk,
      outcome: parseOutcomeFromOverview(ovHtml),
    };

    const votesHtml = fs.readFileSync(path.join(CACHE, "votes-" + sess + "-" + bk + ".html"), "utf8");
    const parsedRolls = parseBillVotesHtml(votesHtml);
    if (!parsedRolls.length) throw new Error("No Final Passage roll calls found for " + b.bill);

    for (const pr of parsedRolls) {
      const memHtml = fs.readFileSync(path.join(CACHE, "members-" + sess + "-" + pr.vk + ".html"), "utf8");
      const rows = parseVoteMembersHtml(memHtml);
      let y = 0, n = 0, a = 0;
      const v = {};
      const seenRaw = new Set();
      const departed = [];
      for (const row of rows) {
        if (seenRaw.has(row.rawName)) throw new Error("Duplicate voter " + row.rawName + " on vk=" + pr.vk);
        seenRaw.add(row.rawName);
        if (row.code === "Y") y++;
        else if (row.code === "N") n++;
        else a++;
        totalVoterRows++;
        const m = matchNvMember(roster, pr.chamber, row.rawName);
        if (m.status === "matched") {
          if (v[m.id]) throw new Error("Duplicate matched ID " + m.id + " on vk=" + pr.vk);
          v[m.id] = row.code;
          matchedRows++;
        } else if (m.status === "departed") {
          departedRows++;
          departed.push({ name: row.rawName, vote: row.code, why: m.note });
        } else {
          unrecognizedRows++;
          throw new Error("Unrecognized Nevada legislator: " + pr.chamber + " | " + row.rawName + " on " + b.bill + " vk=" + pr.vk);
        }
      }
      const offOther = pr.official.excused + pr.official.notVoting + pr.official.absent;
      if (y !== pr.official.yea || n !== pr.official.nay || a !== offOther || rows.length !== pr.official.all) {
        throw new Error(
          "Tally mismatch on " + b.bill + " vk=" + pr.vk +
          ": parsed=" + y + "-" + n + "-" + a + " (" + rows.length + ") vs official=" +
          pr.official.yea + "-" + pr.official.nay + "-" + offOther + " (" + pr.official.all + ")"
        );
      }
      rolls.push({
        b: b.bill,
        s: sess,
        bk,
        c: pr.chamber,
        d: pr.date,
        vk: pr.vk,
        m: "Final Passage — " + pr.heading,
        r: pr.result,
        t: [y, n, a],
        v,
        ...(departed.length ? { departed } : {}),
      });
    }
  }
  return { roster, billsMeta, rolls, stats: { totalVoterRows, matchedRows, departedRows, unrecognizedRows } };
}

function cmdBuild() {
  const { billsMeta, rolls, stats } = buildAllRolls();
  rolls.sort((a, b) => a.d.localeCompare(b.d) || a.vk - b.vk);
  const out = {
    _comment:
      "Official Nevada Legislature Final Passage floor roll calls for the mapped bills in db/vr-nevada-bills.json (83rd Regular Session 2025 and 36th Special Session November 2025). Generated by scripts/nv-legislature-votes-build.mjs from leg.state.nv.us/App/NELIS/REL/.",
    jurisdiction: "NV",
    source: "Nevada Legislature NELIS roll call records (leg.state.nv.us)",
    builtAt: new Date().toISOString().slice(0, 10),
    bills: billsMeta,
    rolls,
  };
  fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n");
  console.log(
    "Wrote db/nv-legislature-votes.json: " +
    Object.keys(billsMeta).length + " bills, " +
    rolls.length + " Final Passage roll calls, " +
    stats.matchedRows + "/" + stats.totalVoterRows + " voter rows matched (" +
    stats.departedRows + " departed, " + stats.unrecognizedRows + " unrecognized)."
  );
}

function cmdAudit() {
  const { rolls } = buildAllRolls();
  const asm = rolls.filter((r) => r.c === "H");
  const sen = rolls.filter((r) => r.c === "S");
  const pick15 = (arr) => {
    const sp = arr.filter((r) => r.s === "36th2025Special");
    const reg = arr.filter((r) => r.s === "83rd2025");
    const picked = [...sp.slice(0, 4)];
    const step = Math.max(1, Math.floor(reg.length / (15 - picked.length)));
    for (let i = 0; i < reg.length && picked.length < 15; i += step) picked.push(reg[i]);
    for (const r of reg) if (picked.length < 15 && !picked.includes(r)) picked.push(r);
    return picked.slice(0, 15);
  };
  const sampleRolls = [...pick15(asm), ...pick15(sen)].sort((a, b) => a.d.localeCompare(b.d) || a.vk - b.vk);
  let totalVoterRows = 0, matchedVoterRows = 0, departedVoterRows = 0;
  const sample = sampleRolls.map((r) => {
    const matched = Object.keys(r.v).length;
    const dep = (r.departed || []).length;
    const tot = matched + dep;
    totalVoterRows += tot;
    matchedVoterRows += matched;
    departedVoterRows += dep;
    return {
      voteKey: r.vk,
      session: r.s,
      bill: r.b,
      chamber: r.c === "S" ? "Senate" : "Assembly",
      date: r.d,
      stage: r.m,
      sourceUrl: "https://www.leg.state.nv.us/App/NELIS/REL/" + r.s + "/Bill/" + r.bk + "/Votes",
      tally: r.t,
      tallyVerified: true,
      rosterMatched: matched,
      departed: dep,
      unrecognized: 0,
    };
  });
  const matchRate = Math.round((matchedVoterRows / totalVoterRows) * 10000) / 100;
  const audit = {
    jurisdiction: "NV",
    legislature: "Nevada Legislature (Bicameral: 42 Assembly + 21 Senate = 63 seats; 83rd Regular Session 2025 & 36th Special Session Nov 2025)",
    source: "https://www.leg.state.nv.us/App/NELIS/REL/",
    auditedAt: new Date().toISOString().slice(0, 10),
    tier2Criteria: {
      sampleSize: sample.length,
      finalPassageOnly: true,
      tallyExactMatches: sample.length + "/" + sample.length,
      rosterMatchRatePct: matchRate,
      rosterThresholdPct: 90,
      passed: sample.length === 30 && matchRate >= 90,
    },
    summary: {
      totalVoterRows,
      matchedVoterRows,
      departedVoterRows,
      unrecognizedRows: 0,
      departedNote: {
        "Gray, Ken": NV_DEPARTED["H|gray, ken"],
        "Yurek, Toby": NV_DEPARTED["H|yurek, toby"],
      },
    },
    sample,
  };
  fs.writeFileSync(AUDIT_OUT, JSON.stringify(audit, null, 2) + "\n");
  console.log(
    "Wrote db/nv-legislature-audit.json: " +
    sample.length + "/" + sample.length + " tallies verified, " +
    matchedVoterRows + "/" + totalVoterRows + " voter rows matched (" + matchRate + "%, " + departedVoterRows + " departed, 0 unrecognized)."
  );
}

const cmd = process.argv[2];
if (cmd === "fetch") await cmdFetch();
else if (cmd === "build") cmdBuild();
else if (cmd === "audit") cmdAudit();
else {
  console.log("Usage: node scripts/nv-legislature-votes-build.mjs <fetch|build|audit>");
  process.exit(1);
}
