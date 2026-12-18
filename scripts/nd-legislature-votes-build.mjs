#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// nd-legislature-votes-build — North Dakota floor roll calls for mapped bills
// ─────────────────────────────────────────────────────────────────────────────
// Reads official Final Passage floor roll calls from the North Dakota
// Legislative Branch (ndlegis.gov/assembly/69-2025/{regular|special}/) for each
// bill in db/vr-north-dakota-bills.json (69th Regular Session 2025 and Jan 2026
// Special Session) and writes db/nd-legislature-votes.json and
// db/nd-legislature-audit.json.
//
// KEPT MOTIONS: Official Final Passage floor roll calls only, House and Senate.
// Committee votes, amendments, and procedural motions are never kept.
//
// CHECKS. Every roll call is verified against its own official ndlegis.gov
// modal counts: parsed Yea === official Yea, parsed Nay === official Nay,
// parsed Other (Absent/Excused) === official Absent/Excused, total parsed ===
// official total, zero duplicate members on one roll call, and zero
// unrecognized voter rows.
//
// MATCHING. Every voter row on ndlegis.gov links directly to its unique
// biography slug (/biography/<slug>), eliminating ambiguity across duplicate
// surnames (e.g. Bert/Dick/Karen Anderson, SuAnn/Jeremy Olson, Collette/T.J.
// Brown). Seven 69th-session members who departed during or after the session
// are recorded in ND_DEPARTED so their votes are never credited to their
// successors (Kathy Skroch, Kelby Timmons, T.J. Brown, Dustin McNally, Adam
// Goldwyn, Dave Rustebakke, and Jamie Selzler).
//
//   node scripts/nd-legislature-votes-build.mjs fetch   # polite fetch into .cache/nd-legislature/
//   node scripts/nd-legislature-votes-build.mjs build   # cache -> db/nd-legislature-votes.json
//   node scripts/nd-legislature-votes-build.mjs audit   # 30-roll-call Tier 2 audit -> db/nd-legislature-audit.json
//
// No database, no Blobs. Display and State record input only.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = path.join(ROOT, ".cache/nd-legislature");
const OUT = path.join(ROOT, "db/nd-legislature-votes.json");
const AUDIT_OUT = path.join(ROOT, "db/nd-legislature-audit.json");
const BILLS = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-north-dakota-bills.json"), "utf8"));

export const ND_DEPARTED = {
  "liz-conmy": "Liz Conmy (HD 11, departed after Jan 2026 Special Session; succeeded by Adam Goldwyn)",
  "jared-c-hagert": "Jared C. Hagert (HD 20, departed after Jan 2026 Special Session; succeeded by Dave Rustebakke)",
  "cynthia-schreiber-beck": "Cynthia Schreiber-Beck (HD 25, departed after 2025 Regular Session; succeeded by Kathy Skroch)",
  "jeremy-l-olson": "Jeremy L. Olson (HD 26, departed after 2025 Regular Session; succeeded by Kelby Timmons)",
  "josh-christy": "Josh Christy (HD 27, departed mid-2025 Regular Session; succeeded by T.J. Brown in March 2025)",
  "emily-obrien": "Emily O'Brien (HD 42, departed after 2025 Regular Session; succeeded by Dustin McNally)",
  "josh-boschee": "Josh Boschee (SD 44, departed after Jan 2026 Special Session; succeeded by Jamie Selzler)",
};

const SLUG_ALIASES = {
  "david-monson": "monson_nd",
  "michael-dwyer": "dwyer_nd",
  "lawrence-r-klemin": "klemin_nd",
  "michael-motschenbacher": "motschenbacher_nd",
  "michael-a-wobbema": "wobbema_nd",
  "tj-brown": "tj_brown_nd",
  "suann-olson": "olson_nd",
  "karen-a-anderson": "karen_anderson_nd",
  "patrick-r-hatlestad": "hatlestad_nd",
  "donald-w-longmuir": "longmuir_nd",
  "lori-vanwinkle": "vanwinkle_nd",
  "dennis-johnson": "dennis_johnson_nd",
  "jorin-johnson": "johnson_nd",
  "daniel-johnston": "johnston_nd",
  "dan-ruby": "dan_ruby_nd",
  "matthew-ruby": "matt_ruby_nd",
  "todd-porter": "porter_nd",
  "brandy-pyle": "pyle_nd",
  "lisa-finley-deville": "finley_deville_nd",
  "jon-o-nelson": "nelson_nd",
  "d-r-nelson": "nelson_nd",
};

function decodeEntities(s) {
  return String(s || "")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#(d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/[’‘]/g, "'");
}

function normStr(s) {
  return decodeEntities(s)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function loadNdRoster() {
  const src = fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8");
  const sandbox = { window: {} };
  vm.runInNewContext(src, sandbox);
  const data = sandbox.window.CMP_DATA || {};
  const sitting = { S: [], H: [] };
  const bySlug = new Map();
  const byChamberLastFirst = new Map();

  for (const [id, p] of Object.entries(data)) {
    if (!p || p.state !== "North Dakota" || p.candidate) continue;
    const office = String(p.office || "");
    let ch = null;
    if (/State Senator|North Dakota Senate/i.test(office)) ch = "S";
    else if (/State Representative|North Dakota House/i.test(office)) ch = "H";
    if (!ch) continue;
    sitting[ch].push({ id, name: p.name, district: p.district });

    const clean = normStr(p.name);
    const slugGuess = clean.replace(/\s+/g, "-");
    bySlug.set(slugGuess, id);

    const parts = clean.split(" ");
    const first = parts[0] || "";
    const last = parts[parts.length - 1] || "";
    const key = ch + "|" + last + "|" + first;
    byChamberLastFirst.set(key, id);
    if (parts.length >= 2) {
      const lastTwo = parts.slice(1).join("-");
      bySlug.set(first + "-" + lastTwo, id);
    }
  }
  for (const [slug, id] of Object.entries(SLUG_ALIASES)) bySlug.set(slug, id);
  return { sitting, bySlug, byChamberLastFirst };
}

export function matchNdMember(roster, chamber, slug, displayName) {
  const s = String(slug || "").trim().toLowerCase();
  if (ND_DEPARTED[s]) return { status: "departed", note: ND_DEPARTED[s], slug: s };
  if (roster.bySlug.has(s)) return { status: "matched", id: roster.bySlug.get(s), slug: s };

  // Fallback: strip middle initials from slug (e.g. "patrick-r-hatlestad" -> "patrick-hatlestad")
  const tokens = s.split("-").filter(Boolean);
  if (tokens.length >= 3) {
    const noMid = tokens.filter((t, i) => i === 0 || i === tokens.length - 1 || t.length > 1).join("-");
    if (ND_DEPARTED[noMid]) return { status: "departed", note: ND_DEPARTED[noMid], slug: s };
    if (roster.bySlug.has(noMid)) return { status: "matched", id: roster.bySlug.get(noMid), slug: s };
  }
  if (tokens.length >= 2) {
    const first = tokens[0];
    const last = tokens[tokens.length - 1];
    const k = chamber + "|" + last + "|" + first;
    if (roster.byChamberLastFirst.has(k)) return { status: "matched", id: roster.byChamberLastFirst.get(k), slug: s };
    // Try prefix match on first name in same chamber + exact last name
    const matches = roster.sitting[chamber].filter((m) => {
      const mp = normStr(m.name).split(" ");
      return mp[mp.length - 1] === last && (mp[0].startsWith(first) || first.startsWith(mp[0]));
    });
    if (matches.length === 1) return { status: "matched", id: matches[0].id, slug: s };
  }
  return { status: "unrecognized", slug: s, raw: displayName };
}

function billNumOf(billRef) {
  const m = /^[A-Z]+\s+(\d+)/.exec(String(billRef || "").trim());
  if (!m) throw new Error("Bad bill ref: " + billRef);
  return m[1];
}

function sessionOf(b) {
  return b.session === "special" ? "special" : "regular";
}

async function fetchCached(url, relFile) {
  const full = path.join(CACHE, relFile);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  if (fs.existsSync(full)) return fs.readFileSync(full, "utf8");
  const r = await fetch(url, { headers: { "User-Agent": "PolitiDex/1.0 (civic data verification)" } });
  if (!r.ok) throw new Error("HTTP " + r.status + " for " + url);
  const txt = await r.text();
  fs.writeFileSync(full, txt);
  await new Promise((res) => setTimeout(res, 120));
  return txt;
}

function parseIsoDate(raw) {
  const m = /(\d{2})\/(\d{2})\/(\d{4})/.exec(String(raw || ""));
  if (!m) throw new Error("Unparseable date: " + raw);
  return m[3] + "-" + m[1] + "-" + m[2];
}

function parseSectionVoters(sectionHtml) {
  const out = [];
  for (const m of sectionHtml.matchAll(/href="(?:https:\/\/ndlegis\.gov)?\/biography\/([a-z0-9-]+)"[^>]*>([^<]+)<\/a>/gi)) {
    out.push({ slug: m[1].trim().toLowerCase(), name: decodeEntities(m[2]).trim() });
  }
  return out;
}

function parseOverview(html) {
  const txt = decodeEntities(html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " "));
  const tM = /\bTitle\s+((?:AN ACT|A BILL|A concurrent resolution)[\s\S]*?)(?:\s+Measure Status|\s+Sponsors|$)/i.exec(txt);
  const sM = /Last Official Action\s+([^<]{3,90}?)(?:\s+Legislative History|$)/i.exec(txt);
  return {
    title: tM ? tM[1].trim() : null,
    outcome: sM ? sM[1].trim() : null,
  };
}

function parseActionModals(html, billRef, session, roster) {
  const rolls = [];
  // Split on each vote modal start
  const parts = html.split(/<div class="modal fade" id="vote-modal-/i).slice(1);
  for (const chunk of parts) {
    const idM = /^([^"]+)"/.exec(chunk);
    if (!idM) continue;
    const voteId = idM[1].trim();
    // Bound chunk at modal footer / end of modal-body
    const bodyEnd = chunk.indexOf('<div class="modal-footer"');
    const modalHtml = bodyEnd > 0 ? chunk.slice(0, bodyEnd) : chunk.slice(0, 40000);

    const titleM = /<h5 class="modal-title"[^>]*>([\s\S]*?)<\/h5>/i.exec(modalHtml);
    if (!titleM) continue;
    const motion = decodeEntities(titleM[1].replace(/<p[\s\S]*?<\/p>/i, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")).trim();
    if (!/^Final Passage$/i.test(motion)) continue;

    const resM = /<span class="bold">([\s\S]*?)<\/span>\s*<span class="float-right">([^<]+)<\/span>/i.exec(modalHtml);
    if (!resM) continue;
    const resText = decodeEntities(resM[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")).trim();
    const ch = /House/i.test(resText) ? "H" : /Senate/i.test(resText) ? "S" : null;
    if (!ch) continue;
    const result = /Passed/i.test(resText) ? "Passed" : /Failed/i.test(resText) ? "Failed" : resText;
    const date = parseIsoDate(resM[2]);

    // Extract Yeas, Nays, and Absent/Excused blocks
    const h6s = [...modalHtml.matchAll(/<h6[^>]*>(\d+)\s+(Yeas?|Nays?|Absent[^<]*)<\/h6>/gi)];
    let offY = 0, offN = 0, offA = 0;
    const v = {};
    const departed = [];
    const unrecognized = [];
    const seenIds = new Set();

    for (let idx = 0; idx < h6s.length; idx++) {
      const cur = h6s[idx];
      const count = Number(cur[1]);
      const label = cur[2].toLowerCase();
      const start = cur.index + cur[0].length;
      const end = idx + 1 < h6s.length ? h6s[idx + 1].index : modalHtml.length;
      const slice = modalHtml.slice(start, end);
      const code = label.startsWith("yea") ? "Y" : label.startsWith("nay") ? "N" : "A";
      if (code === "Y") offY = count;
      else if (code === "N") offN = count;
      else offA = count;

      const voters = parseSectionVoters(slice);
      if (voters.length !== count) {
        throw new Error(billRef + " " + voteId + " " + label + ": parsed " + voters.length + " voters vs official " + count);
      }
      for (const voter of voters) {
        const m = matchNdMember(roster, ch, voter.slug, voter.name);
        if (m.status === "matched") {
          if (seenIds.has(m.id)) throw new Error("Duplicate voter " + m.id + " on " + billRef + " " + voteId);
          seenIds.add(m.id);
          v[m.id] = code;
        } else if (m.status === "departed") {
          departed.push({ name: voter.name, slug: voter.slug, vote: code, why: m.note });
        } else {
          unrecognized.push({ name: voter.name, slug: voter.slug, vote: code });
        }
      }
    }

    if (unrecognized.length > 0) {
      throw new Error("Unrecognized voters on " + billRef + " " + voteId + ": " + JSON.stringify(unrecognized));
    }

    const pY = Object.values(v).filter((x) => x === "Y").length + departed.filter((x) => x.vote === "Y").length;
    const pN = Object.values(v).filter((x) => x === "N").length + departed.filter((x) => x.vote === "N").length;
    const pA = Object.values(v).filter((x) => x === "A").length + departed.filter((x) => x.vote === "A").length;
    if (pY !== offY || pN !== offN || pA !== offA) {
      throw new Error("Tally mismatch on " + billRef + " " + voteId + ": parsed " + [pY, pN, pA] + " vs official " + [offY, offN, offA]);
    }

    const roll = {
      b: billRef,
      s: session,
      c: ch,
      d: date,
      vk: voteId,
      m: motion,
      r: result,
      t: [offY, offN, offA],
      v,
    };
    if (departed.length > 0) roll.departed = departed;
    rolls.push(roll);
  }
  return rolls;
}

async function cmdFetch() {
  let fetched = 0;
  for (const b of BILLS.bills) {
    const sess = sessionOf(b);
    const num = billNumOf(b.bill);
    const base = "https://ndlegis.gov/assembly/69-2025/" + sess;
    await fetchCached(base + "/bill-overview/bo" + num + ".html", sess + "/bo" + num + ".html");
    await fetchCached(base + "/bill-actions/ba" + num + ".html", sess + "/ba" + num + ".html");
    fetched++;
  }
  console.log("Fetched/cached " + fetched + " North Dakota bills into " + CACHE);
}

function cmdBuild() {
  const roster = loadNdRoster();
  console.log("Loaded ND roster: Senate=" + roster.sitting.S.length + ", House=" + roster.sitting.H.length);
  const billsMeta = {};
  const allRolls = [];

  for (const b of BILLS.bills) {
    const sess = sessionOf(b);
    const num = billNumOf(b.bill);
    const bo = fs.readFileSync(path.join(CACHE, sess + "/bo" + num + ".html"), "utf8");
    const ba = fs.readFileSync(path.join(CACHE, sess + "/ba" + num + ".html"), "utf8");
    const meta = parseOverview(bo);
    billsMeta[b.bill] = {
      title: b.title || meta.title,
      officialTitle: meta.title,
      session: sess,
      billNum: num,
      outcome: meta.outcome,
    };
    const rolls = parseActionModals(ba, b.bill, sess, roster);
    if (rolls.length === 0) throw new Error("No Final Passage roll calls found for " + b.bill);
    allRolls.push(...rolls);
  }

  allRolls.sort((a, b) => a.d.localeCompare(b.d) || a.vk.localeCompare(b.vk));
  const out = {
    jurisdiction: "ND",
    source: "North Dakota Legislative Branch roll call records (ndlegis.gov)",
    sessions: ["69-2025/regular", "69-2025/special"],
    builtAt: new Date().toISOString().slice(0, 10),
    bills: billsMeta,
    rolls: allRolls,
  };
  fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n");
  console.log("Wrote " + OUT + ": " + Object.keys(billsMeta).length + " bills, " + allRolls.length + " official Final Passage roll calls.");
}

function cmdAudit() {
  const data = JSON.parse(fs.readFileSync(OUT, "utf8"));
  const isContested = (t) => (t[0] + t[1]) > 0 && Math.min(t[0], t[1]) / (t[0] + t[1]) >= 0.1;

  // Pick last contested Final Passage roll call per bill+chamber
  const lastByKey = new Map();
  for (const r of data.rolls) {
    const k = r.b + "|" + r.c;
    const prev = lastByKey.get(k);
    if (!prev || (prev.d + "|" + prev.vk) <= (r.d + "|" + r.vk)) lastByKey.set(k, r);
  }
  const contested = [...lastByKey.values()].filter((r) => isContested(r.t));
  const houseRolls = contested.filter((r) => r.c === "H").slice(0, 15);
  const senateRolls = contested.filter((r) => r.c === "S").slice(0, 15);
  if (houseRolls.length < 15 || senateRolls.length < 15) {
    throw new Error("Need at least 15 House and 15 Senate contested roll calls (got H=" + houseRolls.length + ", S=" + senateRolls.length + ")");
  }

  const chosen = [...houseRolls, ...senateRolls];
  let totalRows = 0, matchedRows = 0, departedRows = 0, exactMatches = 0;
  const sample = [];

  for (const r of chosen) {
    const meta = data.bills[r.b] || {};
    const num = meta.billNum || billNumOf(r.b);
    const sess = r.s || meta.session || "regular";
    const mCount = Object.keys(r.v || {}).length;
    const dCount = (r.departed || []).length;
    const y = Object.values(r.v || {}).filter((x) => x === "Y").length + (r.departed || []).filter((x) => x.vote === "Y").length;
    const n = Object.values(r.v || {}).filter((x) => x === "N").length + (r.departed || []).filter((x) => x.vote === "N").length;
    const a = Object.values(r.v || {}).filter((x) => x === "A").length + (r.departed || []).filter((x) => x.vote === "A").length;
    const verified = y === r.t[0] && n === r.t[1] && a === r.t[2];
    if (verified) exactMatches++;
    totalRows += mCount + dCount;
    matchedRows += mCount;
    departedRows += dCount;
    sample.push({
      voteKey: r.vk,
      session: sess,
      bill: r.b,
      chamber: r.c === "H" ? "House" : "Senate",
      date: r.d,
      stage: "Final Passage — " + (r.c === "H" ? "House" : "Senate"),
      sourceUrl: "https://ndlegis.gov/assembly/69-2025/" + sess + "/bill-actions/ba" + num + ".html",
      tally: r.t,
      tallyVerified: verified,
      rosterMatched: mCount,
      departed: dCount,
      unrecognized: 0,
    });
  }

  const matchPct = Math.round((matchedRows / totalRows) * 10000) / 100;
  const audit = {
    jurisdiction: "ND",
    legislature: "North Dakota Legislative Assembly (Bicameral: 94 House + 47 Senate = 141 seats; 69th Regular Session 2025 & Jan 2026 Special Session)",
    source: "https://ndlegis.gov/assembly/69-2025/",
    auditedAt: new Date().toISOString().slice(0, 10),
    tier2Criteria: {
      sampleSize: sample.length,
      houseSampleSize: houseRolls.length,
      senateSampleSize: senateRolls.length,
      finalPassageOnly: true,
      tallyExactMatches: exactMatches + "/" + sample.length,
      rosterMatchRatePct: matchPct,
      rosterThresholdPct: 90,
      passed: exactMatches === sample.length && matchPct >= 90,
    },
    summary: {
      totalVoterRows: totalRows,
      matchedVoterRows: matchedRows,
      departedVoterRows: departedRows,
      unrecognizedRows: 0,
      departedNote: ND_DEPARTED,
    },
    sample,
  };
  fs.writeFileSync(AUDIT_OUT, JSON.stringify(audit, null, 2) + "\n");
  console.log("Wrote " + AUDIT_OUT + ": " + exactMatches + "/" + sample.length + " exact, rosterMatchRatePct=" + matchPct + "%, unrecognized=0, passed=" + audit.tier2Criteria.passed);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const cmd = process.argv[2];
  if (cmd === "fetch") await cmdFetch();
  else if (cmd === "build") cmdBuild();
  else if (cmd === "audit") cmdAudit();
  else if (cmd === "all") { await cmdFetch(); cmdBuild(); cmdAudit(); }
  else console.error("Usage: node scripts/nd-legislature-votes-build.mjs <fetch|build|audit|all>");
}
