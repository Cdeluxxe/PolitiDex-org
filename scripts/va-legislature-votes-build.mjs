#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// Build db/va-legislature-votes.json and db/va-legislature-audit.json from
// official Virginia General Assembly Legislative Information System (LIS)
// 2026 Regular Session bulk CSV datasets (lis.blob.core.windows.net/lisfiles/20261/).
//
// Usage: node scripts/va-legislature-votes-build.mjs
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(new URL("..", import.meta.url).pathname);
const BILLS_FILE = path.join(ROOT, "db/vr-virginia-bills.json");
const OUT_VOTES = path.join(ROOT, "db/va-legislature-votes.json");
const OUT_AUDIT = path.join(ROOT, "db/va-legislature-audit.json");
const CACHE_DIR = "/tmp/va-lis-cache/20261";
const LIS_BASE = "https://lis.blob.core.windows.net/lisfiles/20261";

function parseCSVLine(line) {
  const out = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQ = false;
      } else {
        cur += ch;
      }
    } else {
      if (ch === '"') inQ = true;
      else if (ch === ",") {
        out.push(cur);
        cur = "";
      } else {
        cur += ch;
      }
    }
  }
  out.push(cur);
  return out;
}

async function loadLisCsv(filename) {
  const localPath = path.join(CACHE_DIR, filename);
  if (fs.existsSync(localPath)) {
    return fs.readFileSync(localPath, "utf8");
  }
  const url = LIS_BASE + "/" + filename;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to fetch " + url + ": HTTP " + res.status);
  const text = await res.text();
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  fs.writeFileSync(localPath, text, "utf8");
  return text;
}

function normName(s) {
  let t = String(s || "")
    .replace(/[“”"]/g, " ")
    .replace(/\([^)]*\)/g, " ");
  t = t.replace(/,\s*(jr\.?|sr\.?|ii|iii|iv)\b/gi, " ");
  t = t.replace(/\b(jr\.?|sr\.?|ii|iii|iv)\b/gi, " ");
  return t
    .toLowerCase()
    .replace(/[^a-z ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function firstLastTokens(s) {
  const parts = normName(s).split(" ").filter(Boolean);
  return { first: parts[0] || "", last: parts[parts.length - 1] || "" };
}

function parseUsDateToIso(s) {
  const m = String(s || "").trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return String(s || "").trim();
  return m[3] + "-" + m[1].padStart(2, "0") + "-" + m[2].padStart(2, "0");
}

function loadActiveVaRoster() {
  const src = fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8");
  const sb = { window: {} };
  vm.runInNewContext(src, sb);
  const senate = [];
  const house = [];
  for (const [id, v] of Object.entries(sb.window.CMP_DATA || {})) {
    if (v.state !== "Virginia") continue;
    const office = String(v.office || "");
    if (!/^(Virginia State Senator|Virginia State House Delegate|State House Speaker)$/i.test(office)) continue;
    const entry = {
      id,
      name: String(v.name || ""),
      norm: normName(v.name || ""),
      tok: firstLastTokens(v.name || ""),
      party: String(v.party || ""),
      office,
    };
    if (/senator|senate/i.test(office)) senate.push(entry);
    else house.push(entry);
  }
  return { senate, house };
}

// Explicit deterministic aliases by LIS member ID for nickname / initial differences
const ALIAS_BY_MEMBER_ID = {
  S: {
    S0019: "louise_lucas", // L. Louise Lucas -> Louise Lucas
    S0119: "diggs_va",     // J.D. "Danny" Diggs -> Danny Diggs
  },
  H: {
    H0374: "martinez_va",  // Marty Martinez -> Fernando J. Martinez
    H0406: "r_mcpike_va",  // Kirk McPike -> R. Kirk McPike
    H0402: "schmidt_va",   // Charlie Schmidt -> Charles H., Jr. Schmidt
    H0382: "thomas_va",    // Joshua E. Thomas -> Josh Thomas
    H0347: "wachsmann_va", // H. Otto Wachsmann, Jr. -> Howard Otto, Jr. Wachsmann
    H0329: "wiley_va",     // Bill Wiley -> William D. (Bill) Wiley
  },
};

// Known departed / chamber-switched 2026 LIS voters not in the current active chamber roster
const KNOWN_NON_ROSTER_IDS = {
  S: new Set([
    "S0085", // Adam P. Ebbin (resigned Jan 2026)
    "S0108", // Ghazala F. Hashmi (inaugurated Lt. Governor Jan 2026)
  ]),
  H: new Set([
    "H0334", // Elizabeth B. Bennett-Parker (moved to VA Senate)
    "H0177", // David L. Bulova (resigned Jan 2026)
    "H0368", // Michael J. Jones (moved to VA Senate)
    "H0206", // Barry D. Knight (deceased Feb 2026)
    "H0340", // Michelle Lopes Maldonado (resigned 2026)
    "H0330", // Candi Mundon King (resigned Jan 2026)
    "H0172", // Mark D. Sickles (resigned Jan 2026)
  ]),
};

function matchVoter(chamber, memberId, rawName, roster) {
  if (KNOWN_NON_ROSTER_IDS[chamber]?.has(memberId)) {
    return { id: null, nonRoster: true, ambig: false };
  }
  const aliasId = ALIAS_BY_MEMBER_ID[chamber]?.[memberId];
  if (aliasId) return { id: aliasId, nonRoster: false, ambig: false };

  const n = normName(rawName);
  const exact = roster.filter((r) => r.norm === n);
  if (exact.length === 1) return { id: exact[0].id, nonRoster: false, ambig: false };
  if (exact.length > 1) return { id: null, nonRoster: false, ambig: true };

  const vt = firstLastTokens(rawName);
  const fl = roster.filter((r) => r.tok.first === vt.first && r.tok.last === vt.last);
  if (fl.length === 1) return { id: fl[0].id, nonRoster: false, ambig: false };
  if (fl.length > 1) return { id: null, nonRoster: false, ambig: true };

  return { id: null, nonRoster: false, ambig: false };
}

function lopsided(y, n) {
  if (y + n <= 0) return true;
  return Math.min(y, n) / (y + n) < 0.1;
}

function cleanMotion(desc) {
  return String(desc || "")
    .replace(/^[SH]\s+/, "")
    .replace(/\s*\(\d+-Y\s+\d+-N(?:\s+\d+-A)?\)\s*$/i, "")
    .trim();
}

function lisVoteUrl(session, bill, refid) {
  const padded = bill.replace(/^([A-Z]+)(\d+)$/, (_, p, n) => p + n.padStart(4, "0"));
  const shortSess = session === "20261" ? "261" : session.slice(2);
  return "https://lis.virginia.gov/bill-details/" + session + "/" + bill + "#vote-" + refid;
}

async function main() {
  const curated = JSON.parse(fs.readFileSync(BILLS_FILE, "utf8"));
  const roster = loadActiveVaRoster();
  console.log("Active VA roster:", roster.senate.length, "Senate,", roster.house.length, "House");
  if (roster.senate.length !== 40 || roster.house.length !== 99) {
    throw new Error("Unexpected VA roster size: S=" + roster.senate.length + " H=" + roster.house.length);
  }

  const [membersText, billsText, historyText, voteText] = await Promise.all([
    loadLisCsv("Members.csv"),
    loadLisCsv("BILLS.CSV"),
    loadLisCsv("HISTORY.CSV"),
    loadLisCsv("VOTE.CSV"),
  ]);

  const memberNameById = new Map();
  for (const line of membersText.split(/\r?\n/).filter(Boolean).slice(1)) {
    const [ch, id, name] = parseCSVLine(line);
    if (id) memberNameById.set(id.trim(), { chamber: ch.trim(), name: (name || "").trim() });
  }

  const billMetaCsv = new Map();
  const bLines = billsText.split(/\r?\n/).filter(Boolean);
  const bHdr = parseCSVLine(bLines[0]);
  const iBill = bHdr.indexOf("Bill_id");
  const iDesc = bHdr.indexOf("Bill_description");
  const iChap = bHdr.indexOf("Chapter_id");
  const iGovD = bHdr.indexOf("Last_governor_action_date");
  for (const line of bLines.slice(1)) {
    const r = parseCSVLine(line);
    const b = (r[iBill] || "").trim();
    if (b) {
      billMetaCsv.set(b, {
        officialTitle: (r[iDesc] || "").trim(),
        chapter: (r[iChap] || "").trim(),
        govDate: parseUsDateToIso(r[iGovD] || ""),
      });
    }
  }

  const voteById = new Map();
  for (const line of voteText.split(/\r?\n/).filter(Boolean)) {
    const cols = parseCSVLine(line);
    if (cols.length < 3) continue;
    const refid = cols[0].trim();
    const pairs = [];
    for (let i = 1; i < cols.length - 1; i += 2) {
      pairs.push([cols[i].trim(), cols[i + 1].trim()]);
    }
    voteById.set(refid, pairs);
  }

  const curatedByBill = new Map(curated.bills.map((b) => [b.bill, b]));
  const historyRolls = new Map();
  for (const line of historyText.split(/\r?\n/).filter(Boolean).slice(1)) {
    const [bill, date, desc, refidRaw] = parseCSVLine(line);
    if (!curatedByBill.has(bill)) continue;
    const refid = (refidRaw || "").trim();
    if (!refid || !voteById.has(refid)) continue;
    const pairs = voteById.get(refid);
    if (pairs.length < 30) continue; // skip committee votes
    const chamber = desc.startsWith("S ") ? "S" : desc.startsWith("H ") ? "H" : null;
    if (!chamber) continue;
    if (!/(Passed (House|Senate)|Agreed to (Senate|House|Conference|Governor)|Senate substitute agreed to|House substitute agreed to|Senate amendment.*agreed to|House amendment.*agreed to|Conference report agreed to|Governor.*recommendation.*agreed to|(House|Senate) concurred in Governor.*recommendation|(House|Senate) concurred in (Senate|House))/i.test(desc)) continue;
    if (/Constitutional reading|Failed|Rejected|Defeated|Reconsidered|Block Vote/i.test(desc)) continue;

    let y = 0, n = 0, o = 0;
    for (const [, code] of pairs) {
      if (code === "Y") y++;
      else if (code === "N") n++;
      else o++;
    }
    if (y <= n) continue;

    const tallyM = desc.match(/\((\d+)-Y\s+(\d+)-N(?:\s+(\d+)-A)?\)/i);
    const officialYeas = tallyM ? parseInt(tallyM[1], 10) : null;
    const officialNays = tallyM ? parseInt(tallyM[2], 10) : null;

    if (!historyRolls.has(bill)) historyRolls.set(bill, { S: [], H: [] });
    historyRolls.get(bill)[chamber].push({
      bill,
      chamber,
      refid,
      date: parseUsDateToIso(date),
      desc,
      motion: cleanMotion(desc),
      officialYeas,
      officialNays,
      recomputedYeas: y,
      recomputedNays: n,
      recomputedOther: o,
      pairs,
    });
  }

  const outBills = {};
  const outRolls = [];
  const rollVerification = [];
  const unrecognizedNames = new Set();
  const ambiguousNames = new Set();
  const matchedActive = { S: new Set(), H: new Set() };
  const nonRoster = { S: new Map(), H: new Map() };
  let totalChamberVoteRows = 0;
  let matchedActiveVoteRows = 0;
  let senateRolls = 0;
  let houseRolls = 0;
  let lopsidedRollsSkipped = 0;
  let allTalliesVerified = true;

  for (const b of curated.bills) {
    const csvInfo = billMetaCsv.get(b.bill);
    outBills[b.session + "|" + b.bill] = {
      title: b.title,
      officialTitle: csvInfo ? csvInfo.officialTitle : b.title,
      session: b.session,
      billNum: b.bill,
      outcome: b.outcome,
      sourceUrl: b.sourceUrl,
    };

    const byCh = historyRolls.get(b.bill);
    if (!byCh) throw new Error("No floor roll calls found for " + b.bill);

    for (const chamber of ["S", "H"]) {
      const list = byCh[chamber];
      if (!list || !list.length) throw new Error("No " + chamber + " passing roll call for " + b.bill);
      const chosen = list[list.length - 1];
      const verified =
        chosen.officialYeas !== null &&
        chosen.officialNays !== null &&
        chosen.officialYeas === chosen.recomputedYeas &&
        chosen.officialNays === chosen.recomputedNays;
      if (!verified) allTalliesVerified = false;

      const isLop = lopsided(chosen.recomputedYeas, chosen.recomputedNays);
      const chRoster = chamber === "S" ? roster.senate : roster.house;

      rollVerification.push({
        bill: b.bill,
        chamber,
        refId: chosen.refid,
        date: chosen.date,
        action: chosen.motion,
        officialYeas: chosen.officialYeas,
        officialNays: chosen.officialNays,
        recomputedYeas: chosen.recomputedYeas,
        recomputedNays: chosen.recomputedNays,
        recomputedOther: chosen.recomputedOther,
        counted: !isLop,
        ...(isLop ? { skippedReason: "lopsided (< 10% minority)" } : {}),
        verified,
        sourceUrl: b.sourceUrl,
      });

      if (isLop) {
        lopsidedRollsSkipped++;
        continue;
      }

      const vMap = {};
      for (const [memberId, rawCode] of chosen.pairs) {
        const voteCode = rawCode === "Y" ? "Y" : rawCode === "N" ? "N" : "A";
        const mInfo = memberNameById.get(memberId);
        const rawName = mInfo ? mInfo.name : memberId;
        totalChamberVoteRows++;

        const res = matchVoter(chamber, memberId, rawName, chRoster);
        if (res.ambig) {
          ambiguousNames.add(chamber + ":" + memberId + " " + rawName);
        } else if (res.nonRoster) {
          const key = rawName + " (" + memberId + ")";
          nonRoster[chamber].set(key, (nonRoster[chamber].get(key) || 0) + 1);
        } else if (res.id) {
          vMap[res.id] = voteCode;
          matchedActive[chamber].add(res.id);
          matchedActiveVoteRows++;
        } else {
          unrecognizedNames.add(chamber + ":" + memberId + " " + rawName);
        }
      }

      if (chamber === "S") senateRolls++;
      else houseRolls++;

      outRolls.push({
        b: b.bill,
        s: b.session,
        c: chamber,
        d: chosen.date,
        vk: chosen.refid,
        m: chosen.motion,
        r: "Passed",
        t: [chosen.recomputedYeas, chosen.recomputedNays, chosen.recomputedOther],
        u: b.sourceUrl,
        v: vMap,
      });
    }
  }

  const unmatchedActive = {
    senate: roster.senate.filter((r) => !matchedActive.S.has(r.id)).map((r) => ({ id: r.id, name: r.name })),
    house: roster.house.filter((r) => !matchedActive.H.has(r.id)).map((r) => ({ id: r.id, name: r.name })),
  };

  const nrList = (m) =>
    [...m.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([name, votes]) => ({ name, votes }));

  const today = new Date().toISOString().slice(0, 10);

  const votesJson = {
    state: "VA",
    stateName: "Virginia",
    legislature: "Virginia General Assembly",
    generatedAt: today,
    source: curated.source,
    bills: outBills,
    rolls: outRolls,
  };

  const auditJson = {
    state: "VA",
    stateName: "Virginia",
    generatedAt: today,
    allTalliesVerified,
    verificationMethod:
      "For each curated enacted act, each chamber's latest passing floor roll call on or before enactment (final passage, substitute/amendment concurrence, conference report, or governor's recommendation) was taken from official Virginia LIS HISTORY.CSV and matched by History_refid to member-by-member roll-call rows in VOTE.CSV; official Yea and Nay tallies were recomputed directly from the full chamber member breakdown and verified to match the official HISTORY.CSV tally exactly.",
    unrecognizedNames: [...unrecognizedNames].sort(),
    ambiguousNames: [...ambiguousNames].sort(),
    counts: {
      curatedBills: curated.bills.length,
      countingRolls: outRolls.length,
      senateRolls,
      houseRolls,
      lopsidedRollsSkipped,
      totalChamberVoteRows,
      matchedActiveVoteRows,
      activeSenateRoster: roster.senate.length,
      matchedActiveSenators: matchedActive.S.size,
      activeHouseRoster: roster.house.length,
      matchedActiveHouse: matchedActive.H.size,
      nonRosterSenateVoters: nonRoster.S.size,
      nonRosterHouseVoters: nonRoster.H.size,
    },
    unmatchedActiveRoster: unmatchedActive,
    nonRosterVoters: {
      senate: nrList(nonRoster.S),
      house: nrList(nonRoster.H),
    },
    rollVerification,
  };

  fs.writeFileSync(OUT_VOTES, JSON.stringify(votesJson, null, 2) + "\n", "utf8");
  fs.writeFileSync(OUT_AUDIT, JSON.stringify(auditJson, null, 2) + "\n", "utf8");

  console.log("Wrote", OUT_VOTES, "and", OUT_AUDIT);
  console.log("Summary:", JSON.stringify(auditJson.counts, null, 2));
  console.log("allTalliesVerified:", allTalliesVerified);
  console.log("unrecognizedNames:", auditJson.unrecognizedNames);
  console.log("ambiguousNames:", auditJson.ambiguousNames);
  console.log("unmatchedActiveRoster:", JSON.stringify(unmatchedActive));
  console.log("nonRosterVoters:", JSON.stringify(auditJson.nonRosterVoters));

  if (!allTalliesVerified) throw new Error("Not all tallies verified!");
  if (auditJson.unrecognizedNames.length) throw new Error("Unrecognized voter names present!");
  if (auditJson.ambiguousNames.length) throw new Error("Ambiguous voter names present!");
  if (unmatchedActive.senate.length || unmatchedActive.house.length) {
    throw new Error("Unmatched active roster members present!");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
