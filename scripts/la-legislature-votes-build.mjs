#!/usr/bin/env node
// Build db/la-legislature-votes.json and db/la-legislature-audit.json from the
// official Louisiana Legislature bill pages (https://legis.la.gov/legis/BillInfo.aspx?i=...),
// the official enrolled Act documents, the official Acts Approval Dates lists
// (https://legis.la.gov/legis/ActApprovalDates.aspx?sid=25RS and sid=26RS) and the
// official House and Senate roll-call vote documents
// (https://legis.la.gov/legis/ViewDocument.aspx?d=...), already downloaded and parsed
// under /workspace/la-state-work/ (floors.json). Nothing is fetched live.
//
// Verification guarantees:
// - Every curated bill in db/vr-louisiana-bills.json is an Act of the 2025 or 2026
//   Regular Session of the Louisiana Legislature signed by the Governor. The Act
//   number and bill number match the enrolled Act document header ("ACT No. N" and
//   "HOUSE/SENATE BILL NO. N"), the bill page status ("Signed by the Governor - Act N"),
//   the bill history ("Signed by the Governor. Becomes Act No. N.") and the official Acts
//   Approval Dates list. Constitutional amendments (sent to the Secretary of State) are
//   excluded.
// - For each curated bill, one final binding floor roll call per chamber is selected:
//   the chamber's last passage vote on the enacted text (final passage, concurrence in
//   the other chamber's amendments, or adoption of the conference committee report).
//   The official YEAS / NAYS / ABSENT totals printed on each roll-call document are
//   recomputed member-by-member from the named member list and asserted to match
//   identically (allTalliesVerified: true), and the printed totals match the bill history.
// - Every member row is stored in the roll's "members" map, keyed by chamber and the
//   name printed on the roll call ("H:Firment", "S:Miguez"). The presiding officers are
//   printed as "Mr. Speaker" and "Mr. President"; the printed name is kept in
//   "memberNames".
// - The active profiled Louisiana state legislators in cmp-data.js are House Speaker
//   Phillip DeVillier (phillip_devillier, printed "Mr. Speaker"), Senate President Cameron
//   Henry (cameron_henry, printed "Mr. President"), Sen. Jeremy Stine (jeremy_stine) and
//   Sen. Royce Duplessis (royce_duplessis). Five sitting legislators profiled as U.S.
//   House candidates (Sens. Rick Edmonds, Blake Miguez, Stewart Cathey Jr.; Reps. Gabe
//   Firment, Michael Echols) are also matched into "v" (linked Dec 21, 2026), so their
//   profiles get the Louisiana State record; their display office stays the candidacy.
// - Lopsided roll calls (losing side under 10% of yea + nay) would be verified and
//   logged but not written as counting rolls.
//
// Usage: node scripts/la-legislature-votes-build.mjs [path/to/floors.json]

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const FLOORS = process.argv[2] || process.env.LA_FLOORS_JSON || "/workspace/la-state-work/floors.json";

const BILL_URL = "https://legis.la.gov/legis/BillInfo.aspx?i=";
const VOTE_URL = "https://legis.la.gov/legis/ViewDocument.aspx?d=";
const LOPSIDED_BELOW = 0.1;
const SESSION_LABEL = "2025-2026 Term (2025 Regular Session and 2026 Regular Session)";
const MONTHS = ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// Profiled Louisiana state legislators: chamber + printed roll-call name -> profile id
const PROFILED = {
  H: { "Mr. Speaker": "phillip_devillier" },
  S: { "Mr. President": "cameron_henry", Stine: "jeremy_stine", Duplessis: "royce_duplessis" },
};
// Sitting Louisiana legislators profiled as U.S. House candidates, linked into "v":
// [profile id, chamber, printed names, profiledAs, heldOffice, heldDistrict]
const CANDIDATES = [
  ["edmonds", "S", ["Edmonds"], "U.S. House Candidate (LA-6)", "Louisiana State Senator", "SD 6"],
  ["blake_miguez", "S", ["Miguez"], "U.S. House Candidate (LA-6)", "Louisiana State Senator", "SD 22"],
  ["stewart_cathey", "S", ["Cathey"], "U.S. House Candidate (LA-5)", "Louisiana State Senator", "SD 33"],
  ["firment", "H", ["Firment"], "U.S. House Candidate (LA-5)", "Louisiana State Representative", "HD 22"],
  ["michael_echols", "H", ["Echols"], "U.S. House Candidate (LA-5)", "Louisiana State Representative", "HD 14"],
];
const CANDIDATE_IDS = new Set(CANDIDATES.map((c) => c[0]));
const CANDIDATE_KEY = {};
for (const [id, ch, printed] of CANDIDATES) for (const p of printed) CANDIDATE_KEY[ch + ":" + p] = id;

const pad = (n) => String(n).padStart(2, "0");
const isLopsided = (y, n) => (y + n <= 0 ? true : Math.min(y, n) / (y + n) < LOPSIDED_BELOW);
const KIND = { passage: "Passed", concurrence: "Concurred", conference: "Conference committee report adopted" };
const HEADER_OK = {
  passage: /FINAL PASSAGE/,
  concurrence: /CONCUR|RETURNED (FROM HOUSE )?WITH( HOUSE)? AMENDMENTS/,
  conference: /CONFERENCE C(OMMITTEE|MTE) REPORT/,
};

function yn(a) {
  const m = a.match(/yeas (\d+),? (?:and )?nays (\d+)/) || a.match(/(\d+) yeas,? and (\d+) nays/);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

function loadRoster() {
  const sb = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), sb);
  const cmp = sb.window.CMP_DATA || {};
  const senate = [], house = [];
  for (const [id, v] of Object.entries(cmp)) {
    if (!v || v.state !== "Louisiana" || v.former || v.status === "former") continue;
    const off = String(v.office || "");
    if (/^(Louisiana State Senator|State Senate President|Louisiana Senate President)$/i.test(off)) senate.push({ id, chamber: "S", name: v.name, district: String(v.district || "") });
    else if (/^(Louisiana State Representative|State House Speaker|Louisiana House Speaker)$/i.test(off)) house.push({ id, chamber: "H", name: v.name, district: String(v.district || "") });
  }
  return { senate, house, cmp };
}

// Determine each chamber's final binding action from the bill history (chronological).
function finalActions(hist) {
  const chrono = [...hist].reverse();
  const out = {};
  for (const ch of ["H", "S"]) {
    let last = null;
    for (const h of chrono) {
      if (h[1] !== ch) continue;
      const a = h[3];
      if (/failed|rejected|consideration after|not having received/i.test(a)) continue;
      if (yn(a) && /final passage|Finally passed|concurred in|Conference Committee Report was adopted|adopted by a vote|passed by a vote|returned to the (House|Senate)/i.test(a)) last = h;
    }
    out[ch] = last;
  }
  return out;
}

function kindOf(action) {
  if (/Conference Committee Report/i.test(action)) return "conference";
  if (/concurred in/i.test(action) || /Amendments proposed by the (House|Senate) read and concurred/i.test(action)) return "concurrence";
  return "passage";
}

function main() {
  const floors = JSON.parse(fs.readFileSync(FLOORS, "utf8"));
  const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-louisiana-bills.json"), "utf8"));
  const { senate, house, cmp } = loadRoster();
  if (senate.length !== 3 || house.length !== 1) throw new Error("Roster " + senate.length + " S / " + house.length + " H");
  const rosterIds = { S: new Set(senate.map((p) => p.id)), H: new Set(house.map((p) => p.id)) };
  for (const [n, id] of Object.entries(PROFILED.S)) if (!rosterIds.S.has(id)) throw new Error("Senate profile not on active roster: " + id);
  for (const [n, id] of Object.entries(PROFILED.H)) if (!rosterIds.H.has(id)) throw new Error("House profile not on active roster: " + id);
  for (const [id, ch, , profiledAs, heldOffice, heldDistrict] of CANDIDATES) {
    const v = cmp[id];
    if (!v || v.state !== "Louisiana" || !v.candidate || v.office !== profiledAs) throw new Error("Candidate profile changed: " + id);
    if (v.heldOffice !== heldOffice || v.heldDistrict !== heldDistrict) throw new Error("Candidate heldOffice/heldDistrict missing: " + id);
    if (rosterIds[ch].has(id)) throw new Error("Candidate also active legislator: " + id);
  }

  const billsMeta = {}, actVerification = [];
  const bySessionBill = new Map();
  for (const b of billsFile.bills) bySessionBill.set(b.session + "|" + b.bill, b);
  const keyOf = new Map();
  for (const [k, f] of Object.entries(floors)) {
    const year = String(2000 + Number(f.session.slice(0, 2)));
    const bref = f.bill.slice(0, 2) + " " + Number(f.bill.slice(2));
    keyOf.set(year + "|" + bref, k);
  }

  for (const b of billsFile.bills) {
    const k = keyOf.get(b.session + "|" + b.bill);
    if (!k) throw new Error("No floor data " + b.session + " " + b.bill);
    const f = floors[k];
    const year = Number(b.session);
    if (b.year !== year || f.session !== String(year).slice(2) + "RS") throw new Error("Session mismatch " + k);
    if (b.sourceUrl !== BILL_URL + f.i) throw new Error("sourceUrl " + k);
    const m = f.status.match(/^Signed by the Governor - Act (\d+)$/);
    if (!m) throw new Error("Not signed by Governor: " + k + " " + f.status);
    const act = Number(m[1]);
    const signed = f.hist.filter((h) => /Signed by the Governor\. Becomes Act No\. \d+\./.test(h[3]));
    if (signed.length !== 1 || Number(signed[0][3].match(/Act No\. (\d+)/)[1]) !== act) throw new Error("History signature mismatch " + k);
    if (f.hist.some((h) => /vetoed by|Vetoed by/i.test(h[3]))) throw new Error("Veto in history " + k);
    const ap = f.approval[0][1].trim().split(/\s+/);
    if (Number(ap[1]) !== act || ap[2] !== f.bill) throw new Error("Approval list mismatch " + k);
    const [am, ad, ay] = ap[0].split("/").map(Number);
    const [hm, hd] = signed[0][0].split("/").map(Number);
    if (am !== hm || ad !== hd || 2000 + ay !== year) throw new Error("Approval date mismatch " + k);
    const head = f.act.head.join(" ");
    const chWord = f.bill[0] === "S" ? "SENATE" : "HOUSE";
    if (!head.includes("ACT No. " + act) || !head.includes(chWord + " BILL NO. " + b.billNumber) || !head.includes(year + " Regular Session")) throw new Error("Act document header mismatch " + k + " " + head);
    if (!/ENROLLED/.test(head)) throw new Error("Act not enrolled " + k);
    const outcome = "Enacted (signed by Governor " + MONTHS[am] + " " + ad + ", " + year + "; " + year + " Regular Session Act " + act + ")";
    if (b.outcome !== outcome) throw new Error("outcome " + k + " " + b.outcome + " vs " + outcome);
    if (b.officialTitle !== f.title.replace(/\s+/g, " ").trim()) throw new Error("officialTitle " + k);
    actVerification.push({
      bill: b.bill, session: b.session, act: year + " Regular Session Act " + act, actNumber: act,
      actDocumentUrl: f.act.url, actDocumentHeaderChecked: true,
      approvalDatesListUrl: "https://legis.la.gov/legis/ActApprovalDates.aspx?sid=" + f.session,
      approvalListChecked: true,
      enactment: "Signed by Governor",
      signedByGovernor: MONTHS[am] + " " + ad + ", " + year,
      billPageStatus: f.status,
    });
    billsMeta[b.session + "|" + b.bill] = { title: b.title, officialTitle: b.officialTitle, session: b.session, billNum: b.bill, outcome: b.outcome, sourceUrl: b.sourceUrl };
  }
  if (billsFile.bills.length !== Object.keys(floors).length) throw new Error("Curated bill count differs from floor data");

  const rollsOut = [], rollVerification = [];
  const matched = { S: new Set(), H: new Set() };
  const nonRoster = { S: new Map(), H: new Map() };
  const memberNames = {};
  const unrecognizedNames = [], ambiguousNames = [];
  let totalChamberVoteRows = 0, matchedActiveVoteRows = 0, lopsidedRollsSkipped = 0;

  for (const b of billsFile.bills) {
    const k = keyOf.get(b.session + "|" + b.bill);
    const f = floors[k];
    const finals = finalActions(f.hist);
    for (const ch of ["S", "H"]) {
      const rc = f.rolls[ch];
      if (!rc || rc.chamber !== ch) throw new Error("Missing roll " + k + ch);
      const fa = finals[ch];
      if (!fa) throw new Error("No final action " + k + ch);
      const kind = kindOf(fa[3]);
      if (rc.kind !== kind) throw new Error("Kind mismatch " + k + ch + " " + rc.kind + " vs " + kind + " " + fa[3]);
      if (!HEADER_OK[kind].test(rc.header)) throw new Error("Roll header does not show " + kind + " " + k + ch + " " + rc.header);
      const year = Number(b.session);
      if (rc.session !== year + " Regular Session") throw new Error("Roll session mismatch " + k + ch);
      const billLabel = b.bill.replace(" ", " ");
      if (!rc.header.includes(billLabel + " BY")) throw new Error("Roll header bill mismatch " + k + ch + " " + rc.header);
      const [rm, rd, ry] = rc.date.split("/").map(Number);
      const date = ry + "-" + pad(rm) + "-" + pad(rd);
      const [fm, fd] = fa[0].split("/").map(Number);
      if (rm !== fm || rd !== fd) throw new Error("Roll date differs from history " + k + ch + " " + rc.date + " vs " + fa[0]);
      const histTally = yn(fa[3]);
      const t = rc.totals;
      if (histTally[0] !== t.Y || histTally[1] !== t.N) throw new Error("History tally differs from roll " + k + ch);
      const lists = { Y: [], N: [], A: [] };
      for (const [code, name] of rc.rows) {
        if (!["Y", "N", "A"].includes(code) || !name) throw new Error("Bad row " + k + ch);
        lists[code].push(name);
      }
      const recomputed = [lists.Y.length, lists.N.length, lists.A.length];
      const names = rc.rows.map((r) => r[1]);
      const verified = recomputed[0] === t.Y && recomputed[1] === t.N && recomputed[2] === t.A && names.length === new Set(names).size && rc.ok === true &&
        (ch === "S" ? names.length >= 38 && names.length <= 39 : names.length >= 104 && names.length <= 105);
      if (!verified) throw new Error("Tally mismatch " + k + ch + " printed " + [t.Y, t.N, t.A] + " recomputed " + recomputed + " rows " + names.length);
      const lopsided = isLopsided(t.Y, t.N);
      const chamberName = ch === "S" ? "Senate" : "House";
      const motion = chamberName + " roll call #" + rc.seq + " (" + KIND[kind] + ")";
      rollVerification.push({
        bill: b.bill, session: b.session, chamber: ch, date, motion, sequence: Number(rc.seq), kind,
        historyAction: fa[3], act: b.year + " Regular Session Act " + Number(f.status.match(/Act (\d+)$/)[1]),
        votesUrl: VOTE_URL + rc.doc,
        officialTally: [t.Y, t.N, t.A], recomputedTally: recomputed, memberRows: names.length,
        lopsided, verified,
      });
      if (lopsided) { lopsidedRollsSkipped++; continue; }

      const voteMap = {}, members = {};
      for (const code of ["Y", "N", "A"]) {
        for (const printed of lists[code]) {
          const mk = ch + ":" + printed;
          members[mk] = code;
          memberNames[mk] = printed;
          totalChamberVoteRows++;
          const pid = PROFILED[ch][printed] || CANDIDATE_KEY[mk];
          if (pid) {
            if (!rosterIds[ch].has(pid) && !CANDIDATES.some((c) => c[0] === pid && c[1] === ch)) { unrecognizedNames.push({ bill: b.bill, chamber: ch, name: printed, id: pid }); continue; }
            if (voteMap[pid]) ambiguousNames.push({ bill: b.bill, chamber: ch, id: pid, name: printed });
            voteMap[pid] = code;
            if (!CANDIDATE_IDS.has(pid)) matchedActiveVoteRows++;
            if (!CANDIDATE_IDS.has(pid)) matched[ch].add(pid);
            continue;
          }
          const prev = nonRoster[ch].get(mk) || { name: printed, memberKey: mk, kind: ch === "S" ? "unprofiled sitting senator (not an active profiled Louisiana state legislator in cmp-data.js)" : "unprofiled sitting representative (not an active profiled Louisiana state legislator in cmp-data.js)", votes: 0 };
          prev.votes++;
          nonRoster[ch].set(mk, prev);
        }
      }
      rollsOut.push({
        b: b.bill, s: b.session, c: ch, d: date,
        vk: b.bill.replace(/\s+/g, "") + "_" + date.replace(/-/g, "") + "_" + ch + "_rc" + rc.seq,
        m: motion, r: "Passed", t: [t.Y, t.N, t.A], u: VOTE_URL + rc.doc,
        v: Object.fromEntries(Object.entries(voteMap).sort((a, z) => a[0].localeCompare(z[0]))),
        members: Object.fromEntries(Object.entries(members).sort((a, z) => a[0].localeCompare(z[0]))),
      });
    }
  }
  if (rollVerification.length !== billsFile.bills.length * 2) throw new Error("Expected 2 roll calls per curated bill");
  if (unrecognizedNames.length || ambiguousNames.length) throw new Error("Name matching problems: " + JSON.stringify({ unrecognizedNames, ambiguousNames }));

  const SOURCE = "Louisiana Legislature official bill pages with legislative history, enrolled Act documents and House and Senate roll-call vote documents (legis.la.gov) for the 2025 and 2026 Regular Sessions; Act numbers and approval dates cross-checked against the official legis.la.gov Acts Approval Dates lists";
  const votesOut = {
    state: "LA", stateName: "Louisiana", legislature: "Louisiana Legislature", session: SESSION_LABEL, source: SOURCE,
    bills: billsMeta, rolls: rollsOut,
    memberNames: Object.fromEntries(Object.entries(memberNames).sort((a, z) => a[0].localeCompare(z[0]))),
  };

  const listNon = (mp) => [...mp.values()].sort((a, b) => a.name.localeCompare(b.name) || a.memberKey.localeCompare(b.memberKey));
  const unmatchedSenate = senate.filter((s) => !matched.S.has(s.id)).map((s) => s.id);
  const unmatchedHouse = house.filter((h) => !matched.H.has(h.id)).map((h) => h.id);
  const profiledVotes = {};
  for (const p of [...senate, ...house]) {
    const rows = rollsOut.filter((r) => Object.prototype.hasOwnProperty.call(r.v, p.id));
    profiledVotes[p.id] = { name: p.name, district: p.district || (p.id === "phillip_devillier" ? "House Speaker" : ""), rollCalls: rows.length, yes: rows.filter((r) => r.v[p.id] === "Y").length, no: rows.filter((r) => r.v[p.id] === "N").length, notVoting: rows.filter((r) => r.v[p.id] === "A").length };
  }
  const memberRowsStored = rollsOut.reduce((a, r) => a + Object.keys(r.members).length, 0);
  const cand = ([id, ch, printed, profiledAs, heldOffice, heldDistrict]) => {
    const keys = printed.map((p) => ch + ":" + p);
    const rows = rollsOut.filter((r) => r.c === ch && keys.some((kk) => Object.prototype.hasOwnProperty.call(r.members, kk)));
    const code = (r) => { const kk = keys.find((x) => Object.prototype.hasOwnProperty.call(r.members, x)); return r.members[kk]; };
    const linked = rollsOut.filter((r) => Object.prototype.hasOwnProperty.call(r.v, id));
    return { id, name: cmp[id].name, chamber: ch, memberKeys: keys, profiledAs, heldOffice, heldDistrict, linkedInV: linked.length === rows.length && linked.every((r) => r.v[id] === code(r)), rollCalls: rows.length, yes: rows.filter((r) => code(r) === "Y").length, no: rows.filter((r) => code(r) === "N").length, notVoting: rows.filter((r) => code(r) === "A").length };
  };
  const auditOut = {
    state: "LA", stateName: "Louisiana", legislature: "Louisiana Legislature", session: SESSION_LABEL,
    allTalliesVerified: rollVerification.every((r) => r.verified === true),
    unrecognizedNames, ambiguousNames,
    counts: {
      curatedBills: billsFile.bills.length,
      enactedByGovernorSignature: billsFile.bills.filter((b) => /signed by Governor/.test(b.outcome)).length,
      enactedWithoutSignature: billsFile.bills.filter((b) => /without the Governor's signature/.test(b.outcome)).length,
      selectedRolls: rollVerification.length,
      countingRolls: rollsOut.length,
      senateRolls: rollsOut.filter((r) => r.c === "S").length,
      houseRolls: rollsOut.filter((r) => r.c === "H").length,
      lopsidedRollsSkipped,
      totalChamberVoteRows,
      memberRowsStored,
      matchedActiveVoteRows,
      activeSenateRoster: senate.length,
      matchedActiveSenators: matched.S.size,
      activeHouseRoster: house.length,
      matchedActiveHouse: matched.H.size,
      activeProfiledLegislators: senate.length + house.length,
      matchedActiveProfiledLegislators: matched.S.size + matched.H.size,
      linkedCandidateLegislators: CANDIDATES.filter((c) => rollsOut.some((r) => Object.prototype.hasOwnProperty.call(r.v, c[0]))).length,
      matchedLegislatorsIncludingLinkedCandidates: matched.S.size + matched.H.size + CANDIDATES.filter((c) => rollsOut.some((r) => Object.prototype.hasOwnProperty.call(r.v, c[0]))).length,
      matchedVoteRowsIncludingLinkedCandidates: rollsOut.reduce((a, r) => a + Object.keys(r.v).length, 0),
      nonRosterSenateVoters: nonRoster.S.size,
      nonRosterHouseVoters: nonRoster.H.size,
    },
    unmatchedActiveRoster: { senate: unmatchedSenate, house: unmatchedHouse },
    profiledLegislators: profiledVotes,
    actVerification: {
      note: "Each curated bill's Act number and bill number were checked against the header of the official enrolled Act document on legis.la.gov ('ACT No. N', 'HOUSE/SENATE BILL NO. N', session). The bill page status reads 'Signed by the Governor - Act N', the bill history records 'Signed by the Governor. Becomes Act No. N.', and the official legis.la.gov Acts Approval Dates list shows the same Act number, bill and approval date. No curated Act is a constitutional amendment, and none was vetoed.",
      acts: actVerification,
    },
    fullChamberRows: {
      note: "Every member row printed on each selected official roll-call document is stored in the roll's 'members' map in db/la-legislature-votes.json (chamber prefix plus printed roll-call name -> Y/N/A), with the printed name kept in the top-level 'memberNames' map. The chamber prefix keeps same-surname members of the two chambers distinct (for example H:Boudreaux and S:Boudreaux). The presiding officers are printed as 'Mr. Speaker' (House Speaker Phillip DeVillier) and 'Mr. President' (Senate President Cameron Henry). Active profiled Louisiana legislators and the five sitting legislators profiled as U.S. House candidates are copied into 'v'. When more Louisiana legislators are profiled, their rows can be matched from 'members' without re-downloading. Note: in 2025 roll calls Rep. Chance Henry is printed as 'Henry'; in 2026, after Rep. Dana Henry joined, he is printed as 'Henry, C.' (Dana Henry as 'Henry, D.').",
    },
    candidateProfilesOnRollCalls: CANDIDATES.map((c) => ({ ...cand(c), note: "Sitting Louisiana " + (c[1] === "S" ? "senator" : "representative") + " profiled as a U.S. House candidate; linked into 'v' so the profile gets the Louisiana State record (heldOffice / heldDistrict name the seat held today). His rows are also stored in 'members'." })),
    nonRosterVoters: { senate: listNon(nonRoster.S), house: listNon(nonRoster.H) },
    rollSelectionNotes: [
      "For each Act, each chamber's last passage vote on the enacted text is selected: final passage when the bill was returned without changes, the originating chamber's concurrence in the other chamber's amendments, or adoption of the conference committee report (SB 312, 2026).",
      "All selected roll calls are contested (losing side at least 10% of yea + nay), so none is skipped as lopsided.",
      "All 20 curated Acts were signed by the Governor. The 2025 and 2026 Regular Sessions produced no full veto overrides; only line-item vetoes of appropriation bills appear.",
    ],
    rollVerification,
  };

  fs.writeFileSync(path.join(ROOT, "db/la-legislature-votes.json"), JSON.stringify(votesOut, null, 1) + "\n");
  fs.writeFileSync(path.join(ROOT, "db/la-legislature-audit.json"), JSON.stringify(auditOut, null, 1) + "\n");
  console.log("SUCCESS! Wrote db/la-legislature-votes.json and db/la-legislature-audit.json");
  console.log("Counts:", JSON.stringify(auditOut.counts, null, 1));
  console.log("allTalliesVerified:", auditOut.allTalliesVerified);
  console.log("unmatchedActiveRoster:", JSON.stringify(auditOut.unmatchedActiveRoster));
  console.log("profiled:", JSON.stringify(profiledVotes));
  console.log("candidates:", JSON.stringify(auditOut.candidateProfilesOnRollCalls));
}

try { main(); } catch (err) { console.error(err); process.exit(1); }
