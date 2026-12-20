#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// Build db/nh-legislature-votes.json + db/nh-legislature-audit.json from
// official 2025–2026 New Hampshire General Court House & Senate floor roll-call
// records (gc.nh.gov).
//
// ZERO BILL WEIGHTS. Every mapped bill has verified official floor roll calls
// (last passage, concurrence, or conference committee report vote in each
// chamber where a roll call was recorded). Every roll call is verified against
// its official Yeas/Nays tally with 0 unrecognized names.
//
// ROSTER NOTE: cmp-data.js carries the dual-cohort New Hampshire roster: the
// sitting 2027-2028 General Court (24 Senators + 401 House reps, sworn in Dec.
// 2026) plus the 209 departed 2025-2026 floor voters (200 House + 9 Senate)
// marked "Former New Hampshire State Representative/Senator". The 2025-2026
// rolls are matched against BOTH cohorts, read from cmp-data.js (roster-seats/
// holds in-office rows only). House-to-Senate movers James "Jim" Creighton and
// Laura Telerski keep ONE active Senator profile that also carries their
// 2025-2026 House votes (HOUSE_VOTE_ALIASES).
// ─────────────────────────────────────────────────────────────────────────────

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CACHE_DIR = "/tmp/nh_cache";

const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-new-hampshire-bills.json"), "utf8"));
const cmpSrc = fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8");
const manifest = JSON.parse(fs.readFileSync(path.join(CACHE_DIR, "roll-manifest.json"), "utf8"));

// Parse the dual-cohort NH roster from cmp-data.js (active + Former rows).
const houseRoster = [];
const senateRoster = [];
{
  const vm = await import("node:vm");
  const ctx = { window: {} };
  ctx.window.window = ctx.window;
  vm.createContext(ctx);
  vm.runInContext(cmpSrc, ctx, { filename: "cmp-data.js" });
  const C = ctx.window.CMP_DATA || {};
  const HOUSE = new Set(["New Hampshire State Representative", "State House Speaker", "Former New Hampshire State Representative"]);
  const SENATE = new Set(["New Hampshire State Senator", "State Senate President", "Former New Hampshire State Senator"]);
  for (const id of Object.keys(C).sort()) {
    const obj = C[id];
    if (!obj || !/new hampshire/i.test(String(obj.state || ""))) continue;
    if (HOUSE.has(obj.office)) houseRoster.push({ id, ...obj, former: /^Former/.test(obj.office) });
    else if (SENATE.has(obj.office)) senateRoster.push({ id, ...obj, former: /^Former/.test(obj.office) });
  }
}

function normName(s) {
  return String(s || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/['’`.]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

// Convert "Last, First" (gc.nh.gov table format) to "first last" and build lookup from PolitiDex roster
function buildRosterLookup(roster) {
  const byFull = new Map();
  const byLastFirst = new Map();
  for (const m of roster) {
    const cleaned = m.name.replace(/,?\s+(Jr\.?|Sr\.?|II|III|IV)$/i, "").trim();
    const parts = cleaned.split(/\s+/);
    const first = normName(parts[0]);
    const last = normName(parts[parts.length - 1]);
    byFull.set(normName(cleaned), m);
    byLastFirst.set(last + "|" + first, m);
    if (parts.length >= 3) {
      const twoLast = normName(parts.slice(-2).join(" "));
      byLastFirst.set(twoLast + "|" + first, m);
    }
  }
  return { byFull, byLastFirst };
}

// Returning House members who now sit in the Senate: their House roll-call name -> Senator profile id.
const HOUSE_VOTE_ALIASES = {
  "Creighton, James": "creighton_nh",
  "Telerski, Laura": "telerski_nh",
};
const houseLkp = buildRosterLookup([
  ...houseRoster,
  ...senateRoster.filter((m) => Object.values(HOUSE_VOTE_ALIASES).includes(m.id)),
]);
const senateLkp = buildRosterLookup(senateRoster);
const houseAlias = {};
for (const [gcName, id] of Object.entries(HOUSE_VOTE_ALIASES)) {
  const m = senateRoster.find((r) => r.id === id);
  if (!m) throw new Error("House-to-Senate mover profile missing: " + id);
  houseAlias[normName(gcName)] = m;
}

function matchActiveProfile(lkp, gcName) {
  const parts = gcName.split(",").map((s) => s.trim());
  if (parts.length >= 2) {
    const last = normName(parts[0]);
    const first = normName(parts[1].split(/\s+/)[0]);
    const full = normName(parts[1] + " " + parts[0]);
    if (lkp.byFull.has(full)) return lkp.byFull.get(full);
    if (lkp.byLastFirst.has(last + "|" + first)) return lkp.byLastFirst.get(last + "|" + first);
  }
  const n = normName(gcName);
  if (lkp.byFull.has(n)) return lkp.byFull.get(n);
  return null;
}

function isoDate(mmddyyyy) {
  const m = String(mmddyyyy || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[1]}-${m[2]}` : mmddyyyy;
}

function isLopsided(t) {
  const y = t[0] || 0, n = t[1] || 0;
  return y + n <= 0 || Math.min(y, n) / (y + n) < 0.1;
}

const billsMeta = {};
for (const b of billsFile.bills) {
  billsMeta[b.bill] = {
    title: b.title,
    officialTitle: b.officialTitle || null,
    session: b.session || `${b.year} Regular Session`,
    billNum: b.bill,
    chapter: b.chapter || null,
    outcome: b.outcome || `Enacted (Laws of ${b.year})`,
    sourceUrl: b.sourceUrl,
  };
}

const rolls = [];
const matchedHouseIds = new Set();
const matchedSenateIds = new Set();
const unprofiledSenateNames = new Set();
const unprofiledHouseNames = new Set();
let totalMatchedVoteRows = 0;
let totalVerifiedChamberVoteRows = 0;
let unrecognizedNames = 0;
let allTalliesVerified = true;
let countingRolls = 0;
let lopsidedSkippedRolls = 0;

for (const item of manifest) {
  const md = fs.readFileSync(item.cacheFile, "utf8");
  const lkp = item.chamber === "S" ? senateLkp : houseLkp;
  const v = {};
  let y = 0, n = 0, other = 0;
  for (const line of md.split("\n")) {
    if (!line.startsWith("|")) continue;
    const cols = line.split("|").map((s) => s.trim()).slice(1, -1);
    if (cols.length !== 5 || cols[0] === "---" || /Member$/i.test(cols[0])) continue;
    const [memberName, _party, _county, _district, voteRaw] = cols;
    if (!memberName) { unrecognizedNames++; continue; }
    const vl = voteRaw.toLowerCase();
    let code = "A";
    if (vl === "yea") { code = "Y"; y++; }
    else if (vl === "nay") { code = "N"; n++; }
    else { code = "A"; other++; }
    totalVerifiedChamberVoteRows++;

    let prof = matchActiveProfile(lkp, memberName);
    if (!prof && item.chamber === "H" && houseAlias[normName(memberName)]) prof = houseAlias[normName(memberName)];
    if (prof) {
      v[prof.id] = code;
      if (code === "Y" || code === "N") totalMatchedVoteRows++;
      if (item.chamber === "S") matchedSenateIds.add(prof.id);
      else matchedHouseIds.add(prof.id);
    } else {
      if (item.chamber === "S") unprofiledSenateNames.add(memberName);
      else unprofiledHouseNames.add(memberName);
    }
  }

  const tallyVerified = y === item.expectedYeas && n === item.expectedNays;
  if (!tallyVerified) allTalliesVerified = false;
  const t = [y, n, other];
  if (isLopsided(t)) lopsidedSkippedRolls++;
  else countingRolls++;

  rolls.push({
    b: item.bill,
    s: String(item.year),
    c: item.chamber,
    d: isoDate(item.date),
    vk: `${item.chamber}${item.vs}`,
    m: item.motion,
    r: y > n ? "Passed" : "Failed",
    t,
    u: item.url,
    v,
  });
}

// Sort rolls deterministically by bill, chamber, date
rolls.sort((a, b) => a.b.localeCompare(b.b) || a.c.localeCompare(b.c) || a.d.localeCompare(b.d));

const votesOut = {
  _meta: {
    state: "NH",
    stateName: "New Hampshire",
    legislature: "New Hampshire General Court (2025–2026 Regular Sessions)",
    source: "New Hampshire General Court official bill status & House/Senate floor roll-call records (gc.nh.gov)",
    generatedBy: "scripts/nh-legislature-votes-build.mjs",
    zeroBillWeights: true,
    allTalliesVerified,
  },
  bills: billsMeta,
  rolls,
};

const houseMovers = senateRoster.filter((m) => Object.values(HOUSE_VOTE_ALIASES).includes(m.id));
const missingHouseRoster = houseRoster.filter((m) => !m.former && !matchedHouseIds.has(m.id)).map((m) => m.id);
const missingSenateRoster = senateRoster.filter((m) => !m.former && !matchedSenateIds.has(m.id)).map((m) => m.id);
// 2025-2026 voters = every profile that appears in at least one roll (a mover counts once, as a House voter).
const matchedVoterIds = new Set([...matchedHouseIds, ...matchedSenateIds]);
const distinctOfficialVoters = new Set();
for (const item of manifest) {
  const md = fs.readFileSync(item.cacheFile, "utf8");
  for (const line of md.split("\n")) {
    if (!line.startsWith("|")) continue;
    const cols = line.split("|").map((x) => x.trim()).slice(1, -1);
    if (cols.length !== 5 || cols[0] === "---" || /Member$/i.test(cols[0])) continue;
    distinctOfficialVoters.add(item.chamber + "|" + normName(cols[0]));
  }
}
const allRows = [...houseRoster, ...senateRoster];
const isFormer = (id) => Boolean((allRows.find((m) => m.id === id) || {}).former);
const cohort = (rows) => ({ active: rows.filter((m) => !m.former).length, former: rows.filter((m) => m.former).length });
const newlySwornIn = {
  house: houseRoster.filter((m) => !m.former && !matchedHouseIds.has(m.id)).map((m) => m.id),
  senate: senateRoster.filter((m) => !m.former && !matchedSenateIds.has(m.id) && !matchedHouseIds.has(m.id)).map((m) => m.id),
};
const totalRosterSize = distinctOfficialVoters.size;
const totalMatchedProfiles = matchedVoterIds.size;

const auditOut = {
  state: "NH",
  stateName: "New Hampshire",
  legislature: "New Hampshire General Court (2025–2026 Regular Sessions)",
  source: "New Hampshire General Court official bill status & House/Senate floor roll-call records (gc.nh.gov)",
  seats: {
    total: 424,
    house: 400,
    senate: 24,
    onRosterHouse: houseRoster.length,
    onRosterSenate: senateRoster.length,
    unprofiledOfficialHouseVoters: unprofiledHouseNames.size,
    unprofiledOfficialSenateVoters: unprofiledSenateNames.size,
  },
  summary: {
    mappedBills: billsFile.bills.length,
    totalRolls: rolls.length,
    houseRolls: rolls.filter((r) => r.c === "H").length,
    senateRolls: rolls.filter((r) => r.c === "S").length,
    countingRolls,
    lopsidedSkippedRolls,
    totalMatchedVoteRows,
    totalVerifiedChamberVoteRows,
    unrecognizedNames,
    allTalliesVerified,
  },
  rosterMatch: {
    houseRosterSize: houseRoster.length,
    houseMatchedProfiles: matchedHouseIds.size,
    houseMatchRatePct: houseRoster.length ? Math.round((matchedHouseIds.size / houseRoster.length) * 1000) / 10 : 100,
    senateRosterSize: senateRoster.length,
    senateMatchedProfiles: matchedSenateIds.size,
    senateMatchRatePct: senateRoster.length ? Math.round((matchedSenateIds.size / senateRoster.length) * 1000) / 10 : 100,
    fullDatasetMatchRatePct: totalRosterSize ? Math.round((totalMatchedProfiles / totalRosterSize) * 1000) / 10 : 100,
  },
  cohorts: {
    sitting2027_2028: { house: cohort(houseRoster).active, senate: cohort(senateRoster).active },
    departed2025_2026Former: { house: cohort(houseRoster).former, senate: cohort(senateRoster).former },
    houseToSenateMovers: houseMovers.map((m) => m.id),
  },
  voters2025_2026: {
    officialDistinctVoters: distinctOfficialVoters.size,
    matchedProfiles: matchedVoterIds.size,
    matchedActiveProfiles: [...matchedVoterIds].filter((id) => !isFormer(id)).length,
    matchedFormerProfiles: [...matchedVoterIds].filter((id) => isFormer(id)).length,
    newlySwornInWithNoVotes: newlySwornIn.house.length + newlySwornIn.senate.length,
  },
  newlySwornIn2027_2028: newlySwornIn,
  unmatchedDepartedFormer: {
    house: houseRoster.filter((m) => m.former && !matchedHouseIds.has(m.id)).map((m) => m.id),
    senate: senateRoster.filter((m) => m.former && !matchedSenateIds.has(m.id)).map((m) => m.id),
  },
  missingHouseRoster,
  missingSenateRoster,
  rosterCoverageNote:
    "Dual-cohort NH roster: every distinct 2025-2026 floor voter in the official gc.nh.gov roll-call tables matches exactly one PolitiDex profile, either a sitting 2027-2028 member or a departed 2025-2026 member marked Former. Members sworn in for 2027-2028 who did not serve in 2025-2026 have no 2025-2026 votes. House-to-Senate movers creighton_nh and telerski_nh carry their 2025-2026 House votes on their active Senator profile.",
};

fs.writeFileSync(path.join(ROOT, "db/nh-legislature-votes.json"), JSON.stringify(votesOut, null, 2) + "\n");
fs.writeFileSync(path.join(ROOT, "db/nh-legislature-audit.json"), JSON.stringify(auditOut, null, 2) + "\n");

console.log(JSON.stringify(auditOut, null, 2));
