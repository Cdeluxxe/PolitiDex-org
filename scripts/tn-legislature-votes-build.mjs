#!/usr/bin/env node
// Build db/tn-legislature-votes.json and db/tn-legislature-audit.json from the
// official Tennessee General Assembly bill information pages
// (https://wapp.capitol.tn.gov/apps/BillInfo/Default?BillNumber=...&ga=114),
// already downloaded and parsed under /workspace/tn-state-work/ (floors.json).
// Nothing is fetched live.
//
// Verification guarantees:
// - Every curated bill in db/vr-tennessee-bills.json is an enacted 114th General
//   Assembly Public Chapter, and its sourceUrl is the official capitol.tn.gov
//   bill information page.
// - For each curated bill, one substantive passing floor roll call per chamber
//   is selected (the chamber's latest passing floor roll call on the bill:
//   third consideration passage, concurrence in the other chamber's amendment,
//   or adoption of a conference committee report), excluding previous question,
//   amendment, tabling, and re-referral motions and failed votes. The official
//   Ayes / Noes / Present and not voting tally printed for each roll call is
//   recomputed member-by-member from the named voter lists and asserted to
//   match identically (allTalliesVerified: true).
// - Every voter is matched deterministically by chamber + official roll-call
//   name to an active Tennessee PolitiDex profile (33 Senate incl. Lieutenant
//   Governor / Senate Speaker Randy McNally; 97 House incl. Speaker Cameron
//   Sexton), or documented cleanly as a former-member voter (HD 75 Jeff
//   Burkhart, HD 84 Joe Towns Jr., HD 31 Ron Travis), with zero unrecognized or
//   ambiguous names. HD 31 and HD 84 are not profiled.
//
// Usage: node scripts/tn-legislature-votes-build.mjs [path/to/floors.json]

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const FLOORS = process.argv[2] || process.env.TN_FLOORS_JSON || "/workspace/tn-state-work/floors.json";

const BILL_URL = "https://wapp.capitol.tn.gov/apps/BillInfo/Default?BillNumber=";
const LOPSIDED_BELOW = 0.1;
const SESSION = "114th";
const SESSION_LABEL = "114th General Assembly (2025-2026)";

// One substantive passing floor roll call per bill per chamber:
// [bill, chamber, date (M/D/YYYY), exact official motion, [ayes, noes]]
const SELECTED = [
  ["SB 1004", "H", "4/16/2025", "FLOOR VOTE: REGULAR CALENDAR PASSAGE ON THIRD CONSIDERATION", [71, 18]],
  ["SB 1004", "S", "4/7/2025", "FLOOR VOTE: as Amended Third Consideration", [25, 3]],
  ["SB 449", "H", "4/10/2025", "FLOOR VOTE: REGULAR CALENDAR AS AMENDED PASSAGE ON THIRD CONSIDERATION", [54, 37]],
  ["SB 449", "S", "4/14/2025", "FLOOR VOTE: Motion to Concur House Amendment # 4", [27, 3]],
  ["HB 2018", "H", "4/16/2026", "FLOOR VOTE: MESSAGE CALENDAR CONCUR IN SENATE AMENDMENT # 2", [76, 18]],
  ["HB 2018", "S", "4/14/2026", "FLOOR VOTE: as Amended Third Consideration", [27, 5]],
  ["HB 1704", "H", "3/16/2026", "FLOOR VOTE: REGULAR CALENDAR AS AMENDED PASSAGE ON THIRD CONSIDERATION", [73, 22]],
  ["HB 1704", "S", "4/6/2026", "FLOOR VOTE: Third Consideration", [26, 6]],
  ["HB 2219", "H", "4/20/2026", "FLOOR VOTE: REGULAR CALENDAR AS AMENDED PASSAGE ON THIRD CONSIDERATION", [71, 25]],
  ["HB 2219", "S", "4/23/2026", "FLOOR VOTE: Third Consideration", [24, 7]],
  ["HB 1707", "H", "4/23/2026", "FLOOR VOTE: MOTION TO ADOPT CONFERENCE COMMITTEE REPORT", [72, 17]],
  ["HB 1707", "S", "4/23/2026", "FLOOR VOTE: Motion to Adopt Conference Committee Report", [26, 5]],
  ["HB 2532", "H", "4/16/2026", "FLOOR VOTE: MESSAGE CALENDAR CONCUR IN SENATE AMENDMENT # 5", [63, 28]],
  ["HB 2532", "S", "4/16/2026", "FLOOR VOTE: Third Consideration", [18, 14]],
  ["SB 1360", "H", "4/15/2025", "FLOOR VOTE: REGULAR CALENDAR PASSAGE ON THIRD CONSIDERATION", [72, 20]],
  ["SB 1360", "S", "4/15/2025", "FLOOR VOTE: as Amended Third Consideration", [26, 6]],
  ["HB 1093", "H", "4/21/2025", "FLOOR VOTE: REGULAR CALENDAR AS AMENDED PASSAGE ON THIRD CONSIDERATION", [67, 12]],
  ["HB 1093", "S", "4/22/2025", "FLOOR VOTE: Third Consideration", [23, 8]],
  ["SB 1084", "H", "4/22/2025", "FLOOR VOTE: REGULAR CALENDAR PASSAGE ON THIRD CONSIDERATION", [72, 25]],
  ["SB 1084", "S", "4/22/2025", "FLOOR VOTE: as Amended Third Consideration", [27, 6]],
  ["HB 2070", "H", "3/12/2026", "FLOOR VOTE: REGULAR CALENDAR PASSAGE ON THIRD CONSIDERATION", [69, 18]],
  ["HB 2070", "S", "3/23/2026", "FLOOR VOTE: Third Consideration", [26, 5]],
  ["SB 1603", "H", "4/13/2026", "FLOOR VOTE: REGULAR CALENDAR PASSAGE ON THIRD CONSIDERATION", [73, 22]],
  ["SB 1603", "S", "3/26/2026", "FLOOR VOTE: as Amended Third Consideration", [21, 12]],
  ["SB 799", "H", "4/14/2025", "FLOOR VOTE: REGULAR CALENDAR PASSAGE ON THIRD CONSIDERATION", [60, 25]],
  ["SB 799", "S", "4/9/2025", "FLOOR VOTE: as Amended Third Consideration", [27, 3]],
  ["SB 2690", "H", "4/16/2026", "FLOOR VOTE: APPROPRIATIONS CALENDAR PASSAGE ON THIRD CONSIDERATION", [83, 12]],
  ["SB 2690", "S", "4/16/2026", "FLOOR VOTE: as Amended Third Consideration", [26, 5]],
  ["HB 2186", "H", "4/6/2026", "FLOOR VOTE: REGULAR CALENDAR PASSAGE ON THIRD CONSIDERATION", [76, 16]],
  ["HB 2186", "S", "4/15/2026", "FLOOR VOTE: Third Consideration", [27, 5]],
  ["HB 2502", "H", "4/22/2026", "FLOOR VOTE: MESSAGE CALENDAR CONCUR IN SENATE AMENDMENT # 2", [70, 19]],
  ["HB 2502", "S", "4/16/2026", "FLOOR VOTE: as Amended Third Consideration", [21, 7]],
  ["SB 218", "H", "3/5/2026", "FLOOR VOTE: REGULAR CALENDAR AS AMENDED PASSAGE ON THIRD CONSIDERATION", [65, 25]],
  ["SB 218", "S", "3/12/2026", "FLOOR VOTE: Motion to Concur House Amendment # 3", [26, 6]],
  ["SB 1788", "H", "4/6/2026", "FLOOR VOTE: REGULAR CALENDAR AS AMENDED PASSAGE ON THIRD CONSIDERATION", [76, 20]],
  ["SB 1788", "S", "4/9/2026", "FLOOR VOTE: Motion to Concur House Amendment # 2", [25, 4]],
  ["SB 674", "H", "2/23/2026", "FLOOR VOTE: REGULAR CALENDAR PASSAGE ON THIRD CONSIDERATION", [70, 22]],
  ["SB 674", "S", "4/9/2025", "FLOOR VOTE: Third Consideration", [24, 5]],
  ["SB 468", "H", "4/22/2026", "FLOOR VOTE: MESSAGE CALENDAR MOTION TO ADOPT CONFERENCE COMMITTEE REPORT", [71, 18]],
  ["SB 468", "S", "4/21/2026", "FLOOR VOTE: Motion to Adopt Conference Committee Report", [25, 5]],
];

const LEADER_PROFILES = new Map([
  ["randy_mcnally", { chamber: "S", district: 5 }], // Lieutenant Governor and Senate Speaker, SD 5
  ["cameron_sexton", { chamber: "H", district: 25 }], // House Speaker, HD 25
]);

const SENATE_NAMES = {
  "Lowe": "lowe_tn", "Hatcher": "hatcher_tn", "Crowe": "crowe_tn", "Harshbarger": "harshbarger_tn",
  "Mr. Speaker McNally": "randy_mcnally", "Massey": "massey_tn", "Briggs": "briggs_tn", "Seal": "seal_tn",
  "Southerland": "southerland_tn", "Gardenhire": "gardenhire_tn", "Watson": "watson_tn", "Yager": "yager_tn",
  "White": "dawn_white_tn", "Reeves": "shane_reeves_tn", "Bailey": "bailey_tn", "Bowling": "bowling_tn",
  "Pody": "pody_tn", "Haile": "haile_tn", "Oliver": "oliver_tn", "Campbell": "campbell_tn",
  "Yarbro": "yarbro_tn", "Powers": "bill_powers_tn", "Roberts": "roberts_tn", "Stevens": "john_stevens_tn",
  "Jackson": "jackson_tn", "Walley": "walley_tn", "Johnson": "jack_johnson_tn", "Hensley": "hensley_tn",
  "Akbari": "raumesh_akbari", "Kyle": "kyle_tn", "Taylor": "brent_taylor", "Rose": "rose_tn", "Lamar": "lamar_tn",
};
const HOUSE_NAMES = {
  "Crawford": "crawford_tn", "Hulsey": "hulsey_tn", "Hill": "hill_tn", "Jones R": "renea_jones_tn",
  "Hawk": "hawk_tn", "Hicks T": "tim_hicks_tn", "Alexander": "alexander_tn", "Moon": "moon_tn",
  "Hicks G": "gary_hicks_tn", "Eldridge": "eldridge_tn", "Faison": "faison_tn", "Atchley": "atchley_tn",
  "Stevens": "robert_stevens_tn", "Zachary": "zachary_tn", "McKenzie": "mckenzie_tn", "Carringer": "carringer_tn",
  "Farmer": "farmer_tn", "Davis": "davis_tn", "Wright": "wright_tn", "Stinnett": "stinnett_tn",
  "Russell": "russell_tn", "Howell": "howell_tn", "Cochran": "cochran_tn", "Raper": "raper_tn",
  "Mr. Speaker Sexton": "cameron_sexton", "Martin G": "greg_martin_tn", "Reneau": "reneau_tn", "Hakeem": "hakeem_tn",
  "Vital": "vital_tn", "Helton-Haynes": "helton_haynes_tn", "Fritts": "fritts_tn", "Scarbrough": "scarbrough_tn",
  "Rudd": "rudd_tn", "Slater": "slater_tn", "Powers": "dennis_powers_tn", "Baum": "baum_tn",
  "Keisling": "keisling_tn", "Rudder": "rudder_tn", "Hale": "hale_tn", "Butler": "butler_tn",
  "Williams": "williams_tn", "Sherrell": "sherrell_tn", "Lamberth": "lamberth_tn", "Garrett": "johnny_garrett",
  "Boyd": "boyd_tn", "Bricken": "bricken_tn", "Terry": "terry_tn", "Sparks": "sparks_tn",
  "Mitchell": "mitchell_tn", "Behn": "behn_tn", "Jones J": "justin_jones_tn", "Powell": "powell_tn",
  "Dixie": "dixie_tn", "Clemmons": "clemmons_tn", "Freeman": "freeman_tn", "Lynn": "lynn_tn",
  "Love": "love_tn", "Hemmer": "hemmer_tn", "Brooks": "brooks_tn", "Bulso": "bulso_tn",
  "Marsh": "marsh_tn", "McCalmon": "mccalmon_tn", "Cepicky": "cepicky_tn", "Reeves": "lee_reeves_tn",
  "Kumar": "kumar_tn", "Glynn": "glynn_tn", "Maberry": "maberry_tn", "Barrett": "barrett_tn",
  "Doggett": "doggett_tn", "Capley": "capley_tn", "Haston": "haston_tn", "Todd": "todd_tn",
  "Reedy": "reedy_tn", "Lankford": "lankford_tn", "Darby": "darby_tn", "Grills": "grills_tn",
  "Littleton": "littleton_tn", "Martin B": "brock_martin_tn", "Shaw": "shaw_tn", "Moody": "moody_tn",
  "Hurt": "hurt_tn", "White": "mark_white_tn", "Chism": "chism_tn", "Pearson": "justin_pearson",
  "Camper": "camper_tn", "Miller": "miller_tn", "Lafferty": "lafferty_tn", "Johnson": "gloria_johnson_tn",
  "Harris": "harris_tn", "Warner": "warner_tn", "Hardaway": "hardaway_tn", "Gant": "gant_tn",
  "Vaughan": "vaughan_tn", "Salinas": "salinas_tn", "Gillespie": "gillespie_tn", "Parkinson": "parkinson_tn",
  "Leatherwood": "leatherwood_tn",
};
// Voters on these roll calls who are not active profiled Tennessee legislators.
const NON_ROSTER = {
  S: {},
  H: {
    "Burkhart": { name: "Jeff Burkhart (HD 75)", kind: "former-member voter (died in office; HD 75 seat filled by Michael Lankford, appointed December 8, 2025, sworn in January 13, 2026)" },
    "Towns": { name: "Joe Towns Jr. (HD 84)", kind: "former-member voter (resigned August 31, 2026, after the 114th General Assembly session; HD 84 is not profiled)" },
    "Travis": { name: "Ron Travis (HD 31)", kind: "former-member voter (left office August 31, 2026, after the 114th General Assembly session; successor Andy Swafford took office November 3, 2026; HD 31 is not profiled)" },
  },
};
const UNPROFILED_SEATS = [
  { seat: "HD 31", note: "Not profiled in cmp-data.js. Ron Travis held HD 31 through every House vote in this set and left office August 31, 2026; Andy Swafford took office November 3, 2026." },
  { seat: "HD 84", note: "Not profiled in cmp-data.js. Joe Towns Jr. held HD 84 through every House vote in this set and resigned August 31, 2026." },
];

const PROCEDURAL = /PREVIOUS QUESTION|MOTION TO CONSIDER|MOTION TO ADOPT AMENDMENT|LAY ON THE TABLE|Lay on the Table|REREFER|RE-REFER|SUSPEND|RECONSIDER|Motion to Table/i;
const pad = (n) => String(n).padStart(2, "0");
const iso = (s) => { const [m, d, y] = s.split("/").map(Number); return `${y}-${pad(m)}-${pad(d)}`; };
const key = (bill) => { const [t, n] = bill.split(" "); return t + String(Number(n)).padStart(4, "0"); };
const isLopsided = (y, n) => (y + n <= 0 ? true : Math.min(y, n) / (y + n) < LOPSIDED_BELOW);
const motionLabel = (m) => m.replace(/^FLOOR VOTE:\s*/, "").replace(/\s+/g, " ").trim();

function loadActiveTnRoster() {
  const sb = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), sb);
  const cmp = sb.window.CMP_DATA || {};
  const senate = [], house = [];
  for (const [id, v] of Object.entries(cmp)) {
    if (!v || v.state !== "Tennessee" || v.former || v.status === "former") continue;
    const off = String(v.office || "");
    const district = Number(String(v.district || "").replace(/\D+/g, ""));
    const leader = LEADER_PROFILES.get(id);
    if (leader) {
      if (district !== leader.district) throw new Error("Leader district mismatch " + id);
      (leader.chamber === "S" ? senate : house).push({ id, chamber: leader.chamber, name: v.name, district });
    } else if (/^Tennessee State Senator$/i.test(off)) senate.push({ id, chamber: "S", name: v.name, district });
    else if (/^Tennessee State Representative$/i.test(off)) house.push({ id, chamber: "H", name: v.name, district });
  }
  return { senate, house };
}

function main() {
  const floors = JSON.parse(fs.readFileSync(FLOORS, "utf8"));
  const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-tennessee-bills.json"), "utf8"));
  const { senate, house } = loadActiveTnRoster();
  if (senate.length !== 33 || house.length !== 97) throw new Error(`Roster ${senate.length} S / ${house.length} H`);
  const rosterIds = { S: new Map(senate.map((p) => [p.id, p])), H: new Map(house.map((p) => [p.id, p])) };
  const billByRef = new Map(billsFile.bills.map((b) => [b.bill, b]));

  const billsMeta = {};
  for (const b of billsFile.bills) {
    if (b.sourceUrl !== BILL_URL + key(b.bill) + "&ga=114") throw new Error("sourceUrl " + b.bill);
    if (!/^Enacted \(signed by Governor .*Public Chapter \d+\)$/.test(b.outcome || "")) throw new Error("outcome " + b.bill);
    const f = floors[key(b.bill)];
    if (!f || !f.pc || !b.outcome.endsWith(`Public Chapter ${f.pc})`)) throw new Error("Public Chapter mismatch " + b.bill);
    billsMeta[b.session + "|" + b.bill] = { title: b.title, officialTitle: b.officialTitle, session: b.session, billNum: b.bill, outcome: b.outcome, sourceUrl: b.sourceUrl };
  }

  const rollsOut = [], rollVerification = [];
  const matched = { S: new Set(), H: new Set() };
  const nonRoster = { S: new Map(), H: new Map() };
  const unrecognizedNames = [], ambiguousNames = [];
  let totalChamberVoteRows = 0, matchedActiveVoteRows = 0, lopsidedRollsSkipped = 0;
  const seenSel = new Set();

  for (const [bill, ch, date, motion, expected] of SELECTED) {
    if (!billByRef.get(bill)) throw new Error("Selected bill not curated: " + bill);
    if (seenSel.has(bill + ch)) throw new Error("Duplicate selection " + bill + ch);
    seenSel.add(bill + ch);
    const f = floors[key(bill)];
    const cands = f.floors.filter((x) => x.chamber === ch && x.date === date && x.motion.replace(/\s+/g, " ") === motion);
    if (cands.length !== 1) throw new Error(`Selection not unique ${bill} ${ch} ${date} ${motion}: ${cands.length}`);
    const rc = cands[0];
    if (rc.result !== "Passed") throw new Error("Not a passing roll call " + bill + ch);
    if (PROCEDURAL.test(rc.motion)) throw new Error("Procedural motion selected " + bill + ch);
    if (rc.ayes !== expected[0] || (rc.noes || 0) !== expected[1]) throw new Error("Expected tally differs " + bill + ch);
    // Later substantive passing floor roll calls in the same chamber would supersede this one.
    const dnum = (s) => { const [m, d, y] = s.split("/").map(Number); return y * 10000 + m * 100 + d; };
    const later = f.floors.filter((x) => x.chamber === ch && x.result === "Passed" && x.ayes !== null && !PROCEDURAL.test(x.motion) &&
      /(THIRD CONSIDERATION|CONCUR|CONFERENCE)/i.test(x.motion) && dnum(x.date) > dnum(date));
    if (later.length) throw new Error("Later passing floor roll call exists " + bill + ch);

    const pnv = rc.pnv || 0;
    const recomputed = [rc.aye.length, rc.no.length, rc.present.length];
    const all = [...rc.aye, ...rc.no, ...rc.present];
    const verified = recomputed[0] === rc.ayes && recomputed[1] === (rc.noes || 0) && recomputed[2] === pnv &&
      all.length === new Set(all).size && (rc.other || []).length === 0;
    if (!verified) throw new Error("Tally mismatch " + bill + ch + " official " + [rc.ayes, rc.noes, pnv] + " recomputed " + recomputed);
    const lopsided = isLopsided(rc.ayes, rc.noes || 0);
    const votesUrl = BILL_URL + key(bill) + "&ga=114";
    rollVerification.push({
      bill, session: SESSION, chamber: ch, date: iso(date), motion: motionLabel(rc.motion), rollCallBill: rc.bill,
      votesUrl, officialTally: [rc.ayes, rc.noes || 0, pnv], recomputedTally: recomputed, memberRows: all.length,
      lopsided, verified,
    });
    if (lopsided) { lopsidedRollsSkipped++; continue; }

    const table = ch === "S" ? SENATE_NAMES : HOUSE_NAMES;
    const voteMap = {};
    for (const [list, code] of [[rc.aye, "Y"], [rc.no, "N"], [rc.present, "A"]]) {
      for (const name of list) {
        totalChamberVoteRows++;
        const id = table[name];
        if (id) {
          if (!rosterIds[ch].has(id)) { unrecognizedNames.push({ bill, chamber: ch, name, id }); continue; }
          if (voteMap[id]) ambiguousNames.push({ bill, chamber: ch, id, name });
          voteMap[id] = code;
          matchedActiveVoteRows++;
          matched[ch].add(id);
          continue;
        }
        const nr = NON_ROSTER[ch][name];
        if (nr) {
          const prev = nonRoster[ch].get(nr.name) || { name: nr.name, kind: nr.kind, votes: 0 };
          prev.votes++;
          nonRoster[ch].set(nr.name, prev);
          continue;
        }
        unrecognizedNames.push({ bill, chamber: ch, name });
      }
    }
    rollsOut.push({
      b: bill, s: SESSION, c: ch, d: iso(date),
      vk: rc.bill + "_" + iso(date).replace(/-/g, "") + "_" + ch,
      m: motionLabel(rc.motion), r: "Passed", t: [rc.ayes, rc.noes || 0, pnv], u: votesUrl,
      v: Object.fromEntries(Object.entries(voteMap).sort((a, z) => a[0].localeCompare(z[0]))),
    });
  }
  if (seenSel.size !== billsFile.bills.length * 2) throw new Error("Expected 2 roll calls per curated bill");
  if (unrecognizedNames.length || ambiguousNames.length) throw new Error("Name matching problems: " + JSON.stringify({ unrecognizedNames, ambiguousNames }));

  const SOURCE = "Tennessee General Assembly official bill information pages with inline House and Senate floor roll-call votes (wapp.capitol.tn.gov) for the 114th General Assembly";
  const votesOut = {
    state: "TN", stateName: "Tennessee", legislature: "Tennessee General Assembly", session: SESSION_LABEL, source: SOURCE,
    bills: billsMeta, rolls: rollsOut,
  };

  const listNon = (mp) => [...mp.values()].sort((a, b) => a.name.localeCompare(b.name));
  const unmatchedSenate = senate.filter((s) => !matched.S.has(s.id)).map((s) => s.id);
  const unmatchedHouse = house.filter((h) => !matched.H.has(h.id)).map((h) => h.id);
  const auditOut = {
    state: "TN", stateName: "Tennessee", legislature: "Tennessee General Assembly", session: SESSION_LABEL,
    allTalliesVerified: rollVerification.every((r) => r.verified === true),
    unrecognizedNames, ambiguousNames,
    counts: {
      curatedBills: billsFile.bills.length,
      countingRolls: rollsOut.length,
      senateRolls: rollsOut.filter((r) => r.c === "S").length,
      houseRolls: rollsOut.filter((r) => r.c === "H").length,
      lopsidedRollsSkipped,
      totalChamberVoteRows,
      matchedActiveVoteRows,
      activeSenateRoster: senate.length,
      matchedActiveSenators: matched.S.size,
      activeHouseRoster: house.length,
      matchedActiveHouse: matched.H.size,
      activeProfiledLegislators: senate.length + house.length,
      matchedActiveProfiledLegislators: matched.S.size + matched.H.size,
      unprofiledSeats: UNPROFILED_SEATS.length,
      nonRosterSenateVoters: nonRoster.S.size,
      nonRosterHouseVoters: nonRoster.H.size,
    },
    unmatchedActiveRoster: { senate: unmatchedSenate, house: unmatchedHouse },
    lankfordSuccession: {
      note: "Michael Lankford (lankford_tn, HD 75) was appointed December 8, 2025 and sworn in January 13, 2026, succeeding Jeff Burkhart. His votes appear only on the 2026 roll calls in this set; Burkhart's 2025 HD 75 votes are logged as a former-member voter and are not assigned to Lankford.",
      id: "lankford_tn",
      voteRows: rollsOut.filter((r) => Object.prototype.hasOwnProperty.call(r.v, "lankford_tn")).length,
    },
    unprofiledSeats: {
      note: "HD 31 and HD 84 are not profiled in cmp-data.js. Both seats were held through every House roll call in this set by members who left office after the session (August 31, 2026), so their votes are logged as former-member voters.",
      seats: UNPROFILED_SEATS,
    },
    nonRosterVoters: {
      note: "Voters on the selected official 114th General Assembly floor roll calls who are not active profiled Tennessee legislators in cmp-data.js: three former House members (HD 75 Jeff Burkhart, HD 84 Joe Towns Jr., HD 31 Ron Travis).",
      senate: listNon(nonRoster.S),
      house: listNon(nonRoster.H),
    },
    rollSelectionNotes: [
      "SB 449 Senate: the April 14, 2025 concurrence in House Amendment 4 (27-3) is used; the March 17, 2025 Senate passage (29-0) is lopsided and earlier.",
      "HB 2018 House (April 16, 2026 concurrence in Senate Amendment 2), HB 2532 House (April 16, 2026 concurrence in Senate Amendment 5) and HB 2502 House (April 22, 2026 concurrence in Senate Amendment 2) use the later concurrence rather than the earlier third consideration passage.",
      "SB 218 Senate (March 12, 2026 concurrence in House Amendment 3, 26-6) and SB 1788 Senate (April 9, 2026 concurrence in House Amendment 2) use the later concurrence rather than the 2025/March 2026 third consideration passage.",
      "HB 1707 (April 23, 2026) and SB 468 (House April 22, 2026; Senate April 21, 2026) use the adoption of the conference committee report, the chamber's final passing floor vote.",
      "SB 1585 Senate: the April 22, 2026 third consideration failed (16-14); it is not used anywhere because SB 1585 is not curated.",
      "Previous question, amendment, tabling, and re-referral motions are never selected.",
    ],
    rollVerification,
  };

  fs.writeFileSync(path.join(ROOT, "db/tn-legislature-votes.json"), JSON.stringify(votesOut, null, 2) + "\n");
  fs.writeFileSync(path.join(ROOT, "db/tn-legislature-audit.json"), JSON.stringify(auditOut, null, 2) + "\n");
  console.log("SUCCESS! Wrote db/tn-legislature-votes.json and db/tn-legislature-audit.json");
  console.log("Counts:", JSON.stringify(auditOut.counts, null, 2));
  console.log("allTalliesVerified:", auditOut.allTalliesVerified);
  console.log("unmatchedActiveRoster:", JSON.stringify(auditOut.unmatchedActiveRoster));
  console.log("nonRoster:", JSON.stringify(auditOut.nonRosterVoters.house), "lankford rows:", auditOut.lankfordSuccession.voteRows);
}

try { main(); } catch (err) { console.error(err); process.exit(1); }
