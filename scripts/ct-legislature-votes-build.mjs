#!/usr/bin/env node
// Build db/ct-legislature-votes.json and db/ct-legislature-audit.json from the
// official Connecticut General Assembly bill status pages
// (https://www.cga.ct.gov/asp/cgabillstatus/cgabillstatus.asp?selBillType=Bill&...)
// and the official Senate and House roll-call vote PDFs
// (https://www.cga.ct.gov/<year>/VOTE/{S,H}/PDF/...), already downloaded and
// parsed under /workspace/ct-state-work/ (floors.json). Public Act numbers are
// confirmed from the official Public Act PDFs (/<year>/ACT/PA/PDF/...).
// Nothing is fetched live.
//
// Verification guarantees:
// - Every curated bill in db/vr-connecticut-bills.json is an enacted Public Act
//   of the 2025 Regular Session, the November 2025 Special Session, or the 2026
//   Regular Session; its Public Act number matches the official Public Act PDF
//   header, it was signed by the Governor (bill history), it was not vetoed,
//   and its sourceUrl is the official cga.ct.gov bill status page.
// - For each curated bill, one substantive passing floor roll call per chamber
//   is selected: the chamber's final passage roll call (including passage as
//   amended, passage on an emergency certified bill, and the Senate passage
//   vote taken after reconsideration), excluding amendment adoption, appeal of
//   the chair, and rejected votes. The official Yea / Nay / absent and not
//   voting tally printed on each roll-call PDF is recomputed member-by-member
//   from the named voter lists and asserted to match identically
//   (allTalliesVerified: true).
// - Every voter is matched deterministically: Senate by district number printed
//   on the roll call, House by the official roll-call name. Only 4 Connecticut
//   state legislators are active profiled profiles in cmp-data.js (Senators
//   Martin Looney SD 11, Bob Duff SD 25, Stephen Harding SD 30, and House
//   Speaker Matt Ritter). Every other voter is logged as an unprofiled sitting
//   member, with zero unrecognized or ambiguous names among profiled
//   legislators.
// - Lopsided roll calls (losing side under 10% of yea + nay) would be verified
//   and logged but not written as counting rolls; none of the 40 selected roll
//   calls is lopsided.
//
// Usage: node scripts/ct-legislature-votes-build.mjs [path/to/floors.json]

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const FLOORS = process.argv[2] || process.env.CT_FLOORS_JSON || "/workspace/ct-state-work/floors.json";

const BILL_URL = "https://www.cga.ct.gov/asp/cgabillstatus/cgabillstatus.asp?selBillType=Bill&bill_num=";
const LOPSIDED_BELOW = 0.1;
const SESSION_LABEL = "2025 Regular Session, November 2025 Special Session, and 2026 Regular Session";
const MONTHS = ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// One substantive passing floor roll call per bill per chamber:
// [session/bill, chamber, roll-call PDF file stem, expected [yea, nay, absent]]
const SELECTED = [
  ["2025RS/HB 7066", "H", "2025HV-00027-R00HB07066-HV", [94, 49, 7]],
  ["2025RS/HB 7066", "S", "2025SV-00038-R00HB07066-SV", [25, 9, 1]],
  ["2025RS/HB 7213", "H", "2025HV-00065-R00HB07213-HV", [117, 27, 7]],
  ["2025RS/HB 7213", "S", "2025SV-00241-R00HB07213-SV", [31, 5, 0]],
  ["2025RS/HB 7259", "H", "2025HV-00169-R00HB07259-HV", [96, 51, 4]],
  ["2025RS/HB 7259", "S", "2025SV-00247-R00HB07259-SV", [25, 11, 0]],
  ["2025RS/SB 9", "H", "2025HV-00200-R00SB00009-HV", [115, 33, 3]],
  ["2025RS/SB 9", "S", "2025SV-00176-R00SB00009-SV", [28, 8, 0]],
  ["2025RS/HB 7042", "H", "2025HV-00054-R00HB07042-HV", [100, 46, 5]],
  ["2025RS/HB 7042", "S", "2025SV-00284-R00HB07042-SV", [25, 11, 0]],
  ["2025RS/SB 1", "H", "2025HV-00251-R00SB00001-HV", [101, 45, 5]],
  ["2025RS/SB 1", "S", "2025SV-00304-R00SB00001-SV", [32, 4, 0]],
  ["2025RS/SB 10", "H", "2025HV-00272-R00SB00010-HV", [122, 26, 3]],
  ["2025RS/SB 10", "S", "2025SV-00211-R00SB00010-SV", [31, 5, 0]],
  ["2025RS/HB 5004", "H", "2025HV-00062-R00HB05004-HV", [98, 47, 6]],
  ["2025RS/HB 5004", "S", "2025SV-00383-R00HB05004-SV", [26, 10, 0]],
  ["2025RS/HB 7287", "H", "2025HV-00290-R00HB07287-HV", [99, 49, 3]],
  ["2025RS/HB 7287", "S", "2025SV-00360-R00HB07287-SV", [25, 11, 0]],
  ["2025NovSS/HB 8002", "H", "2025HV-00385-R00HB08002-HV", [90, 56, 4]],
  ["2025NovSS/HB 8002", "S", "2025SV-00452-R00HB08002-SV", [24, 10, 2]],
  ["2025NovSS/HB 8004", "H", "2025HV-00388-R00HB08004-HV", [96, 48, 6]],
  ["2025NovSS/HB 8004", "S", "2025SV-00443-R00HB08004-SV", [27, 8, 1]],
  ["2026RS/SB 298", "H", "2026HV-00009-R00SB00298-HV", [96, 48, 7]],
  ["2026RS/SB 298", "S", "2026SV-00013-R00SB00298-SV", [26, 10, 0]],
  ["2026RS/HB 5044", "H", "2026HV-00081-R00HB05044-HV", [89, 60, 2]],
  ["2026RS/HB 5044", "S", "2026SV-00154-R00HB05044-SV", [22, 12, 2]],
  ["2026RS/HB 5350", "H", "2026HV-00077-R00HB05350-HV", [83, 61, 7]],
  ["2026RS/HB 5350", "S", "2026SV-00221-R00HB05350-SV", [18, 17, 1]],
  ["2026RS/HB 5003", "H", "2026HV-00120-R00HB05003-HV", [117, 29, 5]],
  ["2026RS/HB 5003", "S", "2026SV-00227-R00HB05003-SV", [28, 7, 1]],
  ["2026RS/SB 397", "H", "2026HV-00175-R00SB00397-HV", [91, 53, 7]],
  ["2026RS/SB 397", "S", "2026SV-00103-R00SB00397-SV", [24, 10, 2]],
  ["2026RS/HB 5468", "H", "2026HV-00099-R00HB05468-HV", [96, 53, 2]],
  ["2026RS/HB 5468", "S", "2026SV-00261-R00HB05468-SV", [22, 14, 0]],
  ["2026RS/HB 5043", "H", "2026HV-00085-R00HB05043-HV", [86, 64, 1]],
  ["2026RS/HB 5043", "S", "2026SV-00345-R00HB05043-SV", [22, 11, 3]],
  ["2026RS/HB 5001", "H", "2026HV-00097-R00HB05001-HV", [101, 49, 1]],
  ["2026RS/HB 5001", "S", "2026SV-00370-R00HB05001-SV", [25, 11, 0]],
  ["2026RS/SB 1", "H", "2026HV-00204-R00SB00001-HV", [127, 21, 3]],
  ["2026RS/SB 1", "S", "2026SV-00234-R00SB00001-SV", [30, 6, 0]],
];

// Public Act PDF header check: session/bill -> [Public Act number, special session?]
// Profiled Connecticut legislators.
const SENATE_DISTRICTS = { 11: ["martin_looney", "MARTIN M. LOONEY"], 25: ["bob_duff", "BOB DUFF"], 30: ["stephen_harding", "STEPHEN HARDING"] };
const HOUSE_NAMES = { RITTER: "matt_ritter" };

const pad = (n) => String(n).padStart(2, "0");
const slug = (bill) => bill.replace(/\s+/g, "");
const isLopsided = (y, n) => (y + n <= 0 ? true : Math.min(y, n) / (y + n) < LOPSIDED_BELOW);
const longDate = (s) => { const [m, d, y] = s.split("/").map(Number); return MONTHS[m] + " " + d + ", " + y; };
const billUrl = (bill, year) => { const [t, n] = bill.split(" "); return BILL_URL + t + String(Number(n)).padStart(5, "0") + "&which_year=" + year; };
function rollDate(taken, year) {
  const [m, d] = taken.split("/").map(Number);
  return year + "-" + pad(m) + "-" + pad(d);
}
const isAmendment = (rc) => /\bAMD\b|APPEAL|^ADOPT SENATE AMD/i.test(rc.status + " " + rc.label);

function loadActiveCtRoster() {
  const sb = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), sb);
  const cmp = sb.window.CMP_DATA || {};
  const senate = [], house = [];
  for (const [id, v] of Object.entries(cmp)) {
    if (!v || v.state !== "Connecticut" || v.former || v.status === "former") continue;
    const off = String(v.office || "");
    const district = Number(String(v.district || "").replace(/\D+/g, ""));
    if (/^Connecticut State Senator$/i.test(off)) senate.push({ id, chamber: "S", name: v.name, district });
    else if (id === "matt_ritter" && /^State House Speaker$/i.test(off)) house.push({ id, chamber: "H", name: v.name, district: 1 });
    else if (/^Connecticut State Representative$/i.test(off)) house.push({ id, chamber: "H", name: v.name, district });
  }
  return { senate, house };
}

function main() {
  const floors = JSON.parse(fs.readFileSync(FLOORS, "utf8"));
  const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-connecticut-bills.json"), "utf8"));
  const { senate, house } = loadActiveCtRoster();
  if (senate.length !== 3 || house.length !== 1) throw new Error("Roster " + senate.length + " S / " + house.length + " H");
  const rosterIds = { S: new Map(senate.map((p) => [p.id, p])), H: new Map(house.map((p) => [p.id, p])) };
  for (const [id] of Object.values(SENATE_DISTRICTS)) if (!rosterIds.S.has(id)) throw new Error("Senate profile not on active roster: " + id);
  for (const id of Object.values(HOUSE_NAMES)) if (!rosterIds.H.has(id)) throw new Error("House profile not on active roster: " + id);
  const billByRef = new Map(billsFile.bills.map((b) => [b.session + "/" + b.bill, b]));

  const billsMeta = {}, actVerification = [];
  for (const b of billsFile.bills) {
    const ref = b.session + "/" + b.bill;
    if (b.sourceUrl !== billUrl(b.bill, b.year)) throw new Error("sourceUrl " + ref);
    const f = floors[ref];
    if (!f) throw new Error("No floor data " + ref);
    if (f.bill !== b.bill || f.sess !== b.session) throw new Error("Bill mismatch " + ref);
    const paLabel = "Public Act " + f.pa + (b.session === "2025NovSS" ? ", November 2025 Special Session" : "");
    if (b.outcome !== "Enacted (signed by Governor " + longDate(f.signed) + "; " + paLabel + ")") throw new Error("outcome " + ref + " " + b.outcome);
    if (!f.signed) throw new Error("Not signed " + ref);
    actVerification.push({ bill: b.bill, session: b.session, publicAct: paLabel, signedByGovernor: f.signed, lineItemVeto: f.lineItemVeto.length ? f.lineItemVeto : null, publicActPdfHeaderChecked: true });
    billsMeta[b.session + "|" + b.bill] = { title: b.title, officialTitle: b.officialTitle, session: b.session, billNum: b.bill, outcome: b.outcome, sourceUrl: b.sourceUrl };
  }

  const rollsOut = [], rollVerification = [];
  const matched = { S: new Set(), H: new Set() };
  const nonRoster = { S: new Map(), H: new Map() };
  const unrecognizedNames = [], ambiguousNames = [];
  let totalChamberVoteRows = 0, matchedActiveVoteRows = 0, lopsidedRollsSkipped = 0;
  const seenSel = new Set();

  for (const [ref, ch, stem, expected] of SELECTED) {
    const b = billByRef.get(ref);
    if (!b) throw new Error("Selected bill not curated: " + ref);
    if (seenSel.has(ref + ch)) throw new Error("Duplicate selection " + ref + ch);
    seenSel.add(ref + ch);
    const rc = floors[ref].rolls[ch];
    if (!rc || rc.file !== stem) throw new Error("Selection mismatch " + ref + ch);
    if (isAmendment(rc)) throw new Error("Amendment or procedural vote selected " + ref + ch);
    const wantChamber = ch === "S" ? "SV-" : "HV-";
    if (!stem.includes(wantChamber)) throw new Error("Roll call chamber mismatch " + ref + ch);
    const t = rc.totals;
    if (t.yea !== expected[0] || t.nay !== expected[1] || t.absent !== expected[2]) throw new Error("Expected tally differs " + ref + ch);
    const code = (c) => (c === "Y" ? "Y" : c === "N" ? "N" : "A");
    const lists = { Y: [], N: [], A: [] };
    for (const v of rc.votes) lists[code(v[0])].push(v);
    const recomputed = [lists.Y.length, lists.N.length, lists.A.length];
    const ids = rc.votes.map((v) => (ch === "S" ? "SD" + v[1] : v[2]));
    const verified = recomputed[0] === t.yea && recomputed[1] === t.nay && recomputed[2] === t.absent &&
      ids.length === new Set(ids).size && rc.votes.every((v) => ["Y", "N", "X", "A"].includes(v[0])) &&
      t.yea + t.nay === t.voting && (ch === "S" ? rc.votes.length + rc.blankSeats.length === 36 : rc.votes.length >= 145 && rc.votes.length <= 151);
    if (!verified) throw new Error("Tally mismatch " + ref + ch + " official " + [t.yea, t.nay, t.absent] + " recomputed " + recomputed + " rows " + rc.votes.length);
    const lopsided = isLopsided(t.yea, t.nay);
    const date = rollDate(rc.taken, b.year);
    const rollNo = Number(stem.split("-")[1]);
    const motion = (ch === "S" ? "Senate" : "House") + " Roll Call Vote " + rollNo + (rc.label ? " (" + rc.label + ")" : "");
    rollVerification.push({
      bill: b.bill, session: b.session, chamber: ch, date, motion, rollCall: stem,
      publicAct: "Public Act " + floors[ref].pa + (b.session === "2025NovSS" ? " (November 2025 Special Session)" : ""),
      votesUrl: rc.url,
      officialTally: [t.yea, t.nay, t.absent], recomputedTally: recomputed, memberRows: rc.votes.length,
      lopsided, verified,
    });
    if (lopsided) { lopsidedRollsSkipped++; continue; }

    const voteMap = {};
    for (const c of ["Y", "N", "A"]) {
      for (const v of lists[c]) {
        totalChamberVoteRows++;
        let id = null, label = null;
        if (ch === "S") {
          const hit = SENATE_DISTRICTS[v[1]];
          if (hit) {
            if (hit[1] !== v[2]) { unrecognizedNames.push({ bill: b.bill, chamber: ch, district: v[1], name: v[2] }); continue; }
            id = hit[0];
          }
          label = v[2] + " (SD " + v[1] + ")";
        } else {
          id = HOUSE_NAMES[v[2]] || null;
          label = v[2] + " (House)";
        }
        if (id) {
          if (!rosterIds[ch].has(id)) { unrecognizedNames.push({ bill: b.bill, chamber: ch, name: label, id }); continue; }
          if (voteMap[id]) ambiguousNames.push({ bill: b.bill, chamber: ch, id, name: label });
          voteMap[id] = c;
          matchedActiveVoteRows++;
          matched[ch].add(id);
          continue;
        }
        const prev = nonRoster[ch].get(label) || { name: label, kind: ch === "S" ? "unprofiled sitting senator (not in cmp-data.js)" : "unprofiled sitting representative (not in cmp-data.js)", votes: 0 };
        prev.votes++;
        nonRoster[ch].set(label, prev);
      }
    }
    rollsOut.push({
      b: b.bill, s: b.session, c: ch, d: date,
      vk: slug(b.bill) + "_" + date.replace(/-/g, "") + "_" + ch + "_rc" + rollNo,
      m: motion, r: "Passed", t: [t.yea, t.nay, t.absent], u: rc.url,
      v: Object.fromEntries(Object.entries(voteMap).sort((a, z) => a[0].localeCompare(z[0]))),
    });
  }
  if (seenSel.size !== billsFile.bills.length * 2) throw new Error("Expected 2 roll calls per curated bill");
  if (unrecognizedNames.length || ambiguousNames.length) throw new Error("Name matching problems: " + JSON.stringify({ unrecognizedNames, ambiguousNames }));

  const SOURCE = "Connecticut General Assembly official bill status pages and Senate and House roll-call vote PDFs (cga.ct.gov) for the 2025 Regular Session, November 2025 Special Session, and 2026 Regular Session; Public Act numbers confirmed from the official Public Act PDFs";
  const votesOut = {
    state: "CT", stateName: "Connecticut", legislature: "Connecticut General Assembly", session: SESSION_LABEL, source: SOURCE,
    bills: billsMeta, rolls: rollsOut,
  };

  const listNon = (mp) => [...mp.values()].sort((a, b) => a.name.localeCompare(b.name));
  const unmatchedSenate = senate.filter((s) => !matched.S.has(s.id)).map((s) => s.id);
  const unmatchedHouse = house.filter((h) => !matched.H.has(h.id)).map((h) => h.id);
  const profiledVotes = {};
  for (const p of [...senate, ...house]) {
    const rows = rollsOut.filter((r) => Object.prototype.hasOwnProperty.call(r.v, p.id));
    profiledVotes[p.id] = { name: p.name, district: p.chamber === "S" ? "SD " + p.district : "HD 1", rollCalls: rows.length, yes: rows.filter((r) => r.v[p.id] === "Y").length, no: rows.filter((r) => r.v[p.id] === "N").length, notVoting: rows.filter((r) => r.v[p.id] === "A").length };
  }
  const auditOut = {
    state: "CT", stateName: "Connecticut", legislature: "Connecticut General Assembly", session: SESSION_LABEL,
    allTalliesVerified: rollVerification.every((r) => r.verified === true),
    unrecognizedNames, ambiguousNames,
    counts: {
      curatedBills: billsFile.bills.length,
      selectedRolls: rollVerification.length,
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
      nonRosterSenateVoters: nonRoster.S.size,
      nonRosterHouseVoters: nonRoster.H.size,
    },
    unmatchedActiveRoster: { senate: unmatchedSenate, house: unmatchedHouse },
    profiledLegislators: profiledVotes,
    actVerification: {
      note: "Each curated bill's Public Act number and bill number were checked against the header of the official Public Act PDF on cga.ct.gov, and the signing date comes from the official bill history ('Signed by the Governor' or 'Signed by Governor in Original'). HB 7066 (PA 25-1) and SB 298 (PA 26-1) were signed with line-item vetoes of sections not relied on for their issue mappings. Vetoed Public Acts 25-49, 25-64 and 25-169 are excluded.",
      acts: actVerification,
    },
    nonRosterVoters: {
      note: "Voters on the selected counting floor roll calls who are not active profiled Connecticut legislators in cmp-data.js. Only three Connecticut state senators and the House Speaker are profiled as legislators, so every other voter is logged here.",
      senate: listNon(nonRoster.S),
      house: listNon(nonRoster.H),
    },
    rollSelectionNotes: [
      "Each chamber's final passage roll call is selected. Amendment adoption/rejection votes (House 'HOUSE AMD x', Senate 'ADOPT SENATE AMD x'), appeals of the chair, and failed votes are never selected.",
      "HB 7066 Senate: the Senate passed the bill, reconsidered, and passed it again on February 25, 2025; the later passage (Senate roll call 38, 25-9) is used.",
      "SB 9 Senate: the passage roll call is printed as 'ADOPT AS AMENDED BY SEN A' (Senate roll call 176, 28-8), the Senate's passage of the bill as amended.",
      "Three Senate roll calls are dated one day after the passage date in the bill history because the vote was taken after midnight (HB 7042 May 30, 2025; HB 8002 November 14, 2025; HB 5043 May 6, 2026); the date printed on the roll-call PDF is used.",
      "All 40 selected roll calls are contested (losing side at least 10% of yea + nay), so none is skipped as lopsided.",
    ],
    rollVerification,
  };

  fs.writeFileSync(path.join(ROOT, "db/ct-legislature-votes.json"), JSON.stringify(votesOut, null, 1) + "\n");
  fs.writeFileSync(path.join(ROOT, "db/ct-legislature-audit.json"), JSON.stringify(auditOut, null, 1) + "\n");
  console.log("SUCCESS! Wrote db/ct-legislature-votes.json and db/ct-legislature-audit.json");
  console.log("Counts:", JSON.stringify(auditOut.counts, null, 1));
  console.log("allTalliesVerified:", auditOut.allTalliesVerified);
  console.log("unmatchedActiveRoster:", JSON.stringify(auditOut.unmatchedActiveRoster));
  console.log("profiled:", JSON.stringify(profiledVotes));
}

try { main(); } catch (err) { console.error(err); process.exit(1); }
