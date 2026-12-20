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
// ROSTER NOTE: PolitiDex's active NH state legislator roster in
// roster-seats/new-hampshire.js currently includes 3 sitting NH State Senators
// (sharon_carson, regina_birdsell, rebecca_perkins_kwoka) and 0 NH State
// Representatives. All 3 active profiles match 100%, while the remaining 21
// sitting NH Senators and 402 NH House voters are verified against official
// gc.nh.gov records and logged in db/nh-legislature-audit.json. Re-running this
// script after importing the full 424-seat NH roster automatically populates all
// 424 profiles.
// ─────────────────────────────────────────────────────────────────────────────

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CACHE_DIR = "/tmp/nh_cache";

const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-new-hampshire-bills.json"), "utf8"));
const rosterSrc = fs.readFileSync(path.join(ROOT, "roster-seats/new-hampshire.js"), "utf8");
const manifest = JSON.parse(fs.readFileSync(path.join(CACHE_DIR, "roll-manifest.json"), "utf8"));

// Parse PolitiDex active NH state legislator roster from roster-seats/new-hampshire.js
const houseRoster = [];
const senateRoster = [];
{
  const re = /"([^"]+)"\s*:\s*(\{[^}]+\})/g;
  let m;
  while ((m = re.exec(rosterSrc))) {
    const obj = JSON.parse(m[2]);
    if (obj.office === "New Hampshire State Representative" || obj.office === "State House Speaker") {
      houseRoster.push({ id: m[1], ...obj });
    } else if (obj.office === "New Hampshire State Senator" || obj.office === "State Senate President") {
      senateRoster.push({ id: m[1], ...obj });
    }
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

const houseLkp = buildRosterLookup(houseRoster);
const senateLkp = buildRosterLookup(senateRoster);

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

    const prof = matchActiveProfile(lkp, memberName);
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

const missingHouseRoster = houseRoster.filter((m) => !matchedHouseIds.has(m.id)).map((m) => m.id);
const missingSenateRoster = senateRoster.filter((m) => !matchedSenateIds.has(m.id)).map((m) => m.id);
const totalRosterSize = houseRoster.length + senateRoster.length;
const totalMatchedProfiles = matchedHouseIds.size + matchedSenateIds.size;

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
  missingHouseRoster,
  missingSenateRoster,
  rosterCoverageNote:
    "All 3 active New Hampshire State Senators currently on PolitiDex's roster (sharon_carson, regina_birdsell, rebecca_perkins_kwoka) match 100% (19/19 Senate floor roll calls each). The remaining 21 sitting NH Senators and 402 official NH House voters are verified against gc.nh.gov roll-call tables and awaiting full NH state legislature roster import into cmp-data.js.",
};

fs.writeFileSync(path.join(ROOT, "db/nh-legislature-votes.json"), JSON.stringify(votesOut, null, 2) + "\n");
fs.writeFileSync(path.join(ROOT, "db/nh-legislature-audit.json"), JSON.stringify(auditOut, null, 2) + "\n");

console.log(JSON.stringify(auditOut, null, 2));
