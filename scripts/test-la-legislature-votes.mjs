#!/usr/bin/env node
// Sequential test suite for State 44: Louisiana Legislature voting record
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const laBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-louisiana-bills.json"), "utf8"));
const laVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/la-legislature-votes.json"), "utf8"));
const laAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/la-legislature-audit.json"), "utf8"));

const imapSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8"), imapSb);
const CANONICAL_ISSUES = new Set(Object.keys(imapSb.window.ISSUE_MAP || {}));

const cmpSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), cmpSb);
const CMP = cmpSb.window.CMP_DATA || {};
const activeLa = Object.entries(CMP).filter(
  ([id, v]) =>
    v &&
    v.state === "Louisiana" &&
    !v.former &&
    v.status !== "former" &&
    (/^(Louisiana State Senator|Louisiana State Representative|State Senate President|State House Speaker|Louisiana Senate President|Louisiana House Speaker)$/i.test(v.office || ""))
);
const ACTIVE_LA_IDS = new Set(activeLa.map(([id]) => id));
const BILL_URL = /^https:\/\/legis\.la\.gov\/legis\/BillInfo\.aspx\?i=\d+$/;
const VOTE_URL = /^https:\/\/legis\.la\.gov\/legis\/ViewDocument\.aspx\?d=\d+$/;
const SESSIONS = new Set(["2025", "2026"]);
const SESSION_LABEL = "2025-2026 Term (2025 Regular Session and 2026 Regular Session)";
const PROFILED = ["cameron_henry", "jeremy_stine", "royce_duplessis", "phillip_devillier"];
const CROSSOVER = { "S:Edmonds": "edmonds", "S:Miguez": "blake_miguez", "S:Cathey": "stewart_cathey", "H:Firment": "firment", "H:Echols": "michael_echols" };
// Sitting Louisiana legislators profiled as U.S. House candidates, linked into v (held seat verified on legis.la.gov).
const CROSSOVER_EXPECT = {
  edmonds: { mk: "S:Edmonds", yes: 20, no: 0, notVoting: 0, chamber: "senate", label: "Louisiana Senate", heldOffice: "Louisiana State Senator", heldDistrict: "SD 6", office: "U.S. House Candidate (LA-6)" },
  blake_miguez: { mk: "S:Miguez", yes: 18, no: 0, notVoting: 2, chamber: "senate", label: "Louisiana Senate", heldOffice: "Louisiana State Senator", heldDistrict: "SD 22", office: "U.S. House Candidate (LA-6)" },
  stewart_cathey: { mk: "S:Cathey", yes: 20, no: 0, notVoting: 0, chamber: "senate", label: "Louisiana Senate", heldOffice: "Louisiana State Senator", heldDistrict: "SD 33", office: "U.S. House Candidate (LA-5)" },
  firment: { mk: "H:Firment", yes: 18, no: 0, notVoting: 2, chamber: "house", label: "Louisiana House", heldOffice: "Louisiana State Representative", heldDistrict: "HD 22", office: "U.S. House Candidate (LA-5)" },
  michael_echols: { mk: "H:Echols", yes: 19, no: 0, notVoting: 1, chamber: "house", label: "Louisiana House", heldOffice: "Louisiana State Representative", heldDistrict: "HD 14", office: "U.S. House Candidate (LA-5)" },
};
const LINKED_IDS = [...PROFILED, ...Object.keys(CROSSOVER_EXPECT)];

const tmpOut = path.join(os.tmpdir(), "la-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/la-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const laMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ✓ " + name);
}

console.log("Testing Louisiana Legislature voting record (State 44)...");

test("vr-louisiana-bills.json has 20 curated enacted 2025-2026 Louisiana Acts (10 + 10) with zero bill weights and canonical issue keys", () => {
  assert.equal(laBills.state, "LA");
  assert.equal(laBills.stateName, "Louisiana");
  assert.equal(laBills.legislature, "Louisiana Legislature");
  assert.equal(laBills.session, SESSION_LABEL);
  assert.equal(laBills.bills.length, 20);
  assert.equal(ACTIVE_LA_IDS.size, 4);
  assert.deepEqual([...ACTIVE_LA_IDS].sort(), [...PROFILED].sort());

  const forbidden = new Set(["weight", "weightLevel", "isPrimary", "primary"]);
  const seenBills = new Set();
  for (const b of laBills.bills) {
    assert.ok(laMod.laMappingOk(b), "laMappingOk failed for " + b.session + " " + b.bill);
    assert.match(b.bill, /^[HS]B \d+$/);
    assert.ok(SESSIONS.has(b.session), "bad session " + b.session);
    assert.equal(b.year, Number(b.session));
    assert.equal(b.billNumber, Number(b.bill.split(" ")[1]));
    assert.match(b.outcome, new RegExp("^Enacted \\(signed by Governor [A-Z][a-z]+ \\d{1,2}, " + b.year + "; " + b.year + " Regular Session Act \\d+\\)$"));
    assert.doesNotMatch(b.officialTitle, /Constitutional Amendment/i, "constitutional amendment " + b.bill);
    assert.match(b.sourceUrl, BILL_URL);
    const key = b.session + "|" + b.bill;
    assert.ok(!seenBills.has(key), "duplicate bill " + key);
    seenBills.add(key);
    for (const k of Object.keys(b)) assert.ok(!forbidden.has(k), "forbidden bill field " + k);
    assert.ok(b.issues.length >= 1);
    for (const iss of b.issues) {
      assert.deepEqual(Object.keys(iss).sort(), ["issueKey", "rationale", "supportMeaning"]);
      assert.ok(CANONICAL_ISSUES.has(iss.issueKey), "non-canonical issueKey in ISSUE_MAP: " + iss.issueKey);
      assert.ok(/^(yea_supports|yea_opposes)$/.test(iss.supportMeaning));
      assert.ok(iss.rationale.length >= 20);
    }
  }
  assert.ok(!/"(weight|weightLevel|isPrimary)"\s*:/.test(JSON.stringify(laBills)));
  const bySession = {};
  for (const b of laBills.bills) bySession[b.session] = (bySession[b.session] || 0) + 1;
  assert.deepEqual(bySession, { "2025": 10, "2026": 10 });
  assert.equal(laBills.bills.filter((b) => /signed by Governor/.test(b.outcome)).length, 20);
});

test("laMappingOk rejects non-official URLs, other-style refs and extra issue fields (including weights)", () => {
  const sample = structuredClone(laBills.bills[0]);
  assert.equal(laMod.laMappingOk(sample), true);
  assert.equal(laMod.laMappingOk({ ...sample, sourceUrl: "https://example.com/SB15" }), false);
  assert.equal(laMod.laMappingOk({ ...sample, sourceUrl: "https://www.kslegislature.gov/b2025_26/bills/SB15/" }), false);
  assert.equal(laMod.laMappingOk({ ...sample, sourceUrl: "https://legis.la.gov/legis/BillInfo.aspx?s=25RS&b=SB15" }), false);
  assert.equal(laMod.laMappingOk({ ...sample, bill: "SF 15" }), false);
  assert.equal(laMod.laMappingOk({ ...sample, issues: [{ ...sample.issues[0], weight: 2 }] }), false);
  assert.equal(laMod.laMappingOk({ ...sample, issues: [{ ...sample.issues[0], isPrimary: true }] }), false);
  const votes = "https://legis.la.gov/legis/ViewDocument.aspx?d=1424097";
  assert.equal(laMod.laVotesUrl(votes, sample.sourceUrl), votes);
  assert.equal(laMod.laVotesUrl(sample.sourceUrl, "x"), sample.sourceUrl);
  assert.equal(laMod.laVotesUrl("https://example.com/vote", sample.sourceUrl), sample.sourceUrl);
});

test("laLopsided enforces strict 10% minority threshold", () => {
  assert.equal(laMod.laLopsided([91, 9, 0]), true);
  assert.equal(laMod.laLopsided([90, 10, 0]), false);
  assert.equal(laMod.laLopsided([27, 3, 0]), false);
  assert.equal(laMod.laLopsided([18, 17, 1]), false);
  assert.equal(laMod.laLopsided([35, 0, 0]), true);
  assert.equal(laMod.laLopsided([0, 0, 0]), true);
});

test("la-legislature-audit.json verifies 4/4 active profiled Louisiana legislators, official Act numbers, and allTalliesVerified", () => {
  assert.equal(laAudit.state, "LA");
  assert.equal(laAudit.allTalliesVerified, true);
  assert.deepEqual(laAudit.unrecognizedNames, []);
  assert.deepEqual(laAudit.ambiguousNames, []);
  const c = laAudit.counts;
  assert.equal(c.curatedBills, 20);
  assert.equal(c.enactedByGovernorSignature, 20);
  assert.equal(c.selectedRolls, 40);
  assert.equal(c.countingRolls, 40);
  assert.equal(c.senateRolls, 20);
  assert.equal(c.houseRolls, 20);
  assert.equal(c.lopsidedRollsSkipped, 0);
  assert.equal(c.totalChamberVoteRows, 2875);
  assert.equal(c.memberRowsStored, 2875);
  assert.equal(c.matchedActiveVoteRows, 80);
  assert.equal(c.activeSenateRoster, 3);
  assert.equal(c.matchedActiveSenators, 3);
  assert.equal(c.activeHouseRoster, 1);
  assert.equal(c.matchedActiveHouse, 1);
  assert.equal(c.activeProfiledLegislators, 4);
  assert.equal(c.matchedActiveProfiledLegislators, 4);
  const nonRoster = [...laAudit.nonRosterVoters.senate, ...laAudit.nonRosterVoters.house];
  const nonRosterRows = nonRoster.reduce((a, x) => a + x.votes, 0);
  assert.equal(c.totalChamberVoteRows, c.matchedVoteRowsIncludingLinkedCandidates + nonRosterRows);
  assert.equal(c.linkedCandidateLegislators, 5);
  assert.equal(c.matchedLegislatorsIncludingLinkedCandidates, 9);
  assert.equal(c.matchedVoteRowsIncludingLinkedCandidates, 180);
  assert.ok(!nonRoster.some((x) => x.memberKey === "H:Mr. Speaker" || x.memberKey === "S:Mr. President"), "presiding officers must not be logged as unprofiled");
  assert.deepEqual(laAudit.unmatchedActiveRoster.senate, []);
  assert.deepEqual(laAudit.unmatchedActiveRoster.house, []);
  assert.deepEqual(Object.keys(laAudit.profiledLegislators).sort(), [...PROFILED].sort());
  for (const id of PROFILED) assert.equal(laAudit.profiledLegislators[id].rollCalls, 20, id);
  assert.equal(laAudit.actVerification.acts.length, 20);
  for (const a of laAudit.actVerification.acts) {
    const b = laBills.bills.find((x) => x.bill === a.bill && x.session === a.session);
    assert.ok(b && b.outcome.includes("; " + a.act + ")"), "Act number mismatch " + a.bill);
    assert.equal(a.act, a.session + " Regular Session Act " + a.actNumber);
    assert.equal(a.actDocumentHeaderChecked, true);
    assert.equal(a.approvalListChecked, true);
    assert.match(a.actDocumentUrl, VOTE_URL);
    assert.equal(a.approvalDatesListUrl, "https://legis.la.gov/legis/ActApprovalDates.aspx?sid=" + a.session.slice(2) + "RS");
    assert.equal(a.enactment, "Signed by Governor");
    assert.equal(a.billPageStatus, "Signed by the Governor - Act " + a.actNumber);
    assert.ok(b.outcome.includes("signed by Governor " + a.signedByGovernor + ";"));
  }
  assert.equal(laAudit.rollVerification.length, 40);
  assert.ok(laAudit.rollVerification.every((r) => r.verified === true && r.lopsided === false));
  assert.ok(
    laAudit.rollVerification.every(
      (r) =>
        r.officialTally[0] === r.recomputedTally[0] &&
        r.officialTally[1] === r.recomputedTally[1] &&
        r.officialTally[2] === r.recomputedTally[2] &&
        r.memberRows === r.officialTally[0] + r.officialTally[1] + r.officialTally[2] &&
        (r.chamber === "S" ? r.memberRows >= 38 && r.memberRows <= 39 : r.memberRows >= 104 && r.memberRows <= 105) &&
        Math.min(r.officialTally[0], r.officialTally[1]) / (r.officialTally[0] + r.officialTally[1]) >= 0.1 &&
        VOTE_URL.test(r.votesUrl) &&
        /^(Senate|House) roll call #\d+ \((Passed|Concurred|Conference committee report adopted)\)$/.test(r.motion) &&
        ["passage", "concurrence", "conference"].includes(r.kind)
    )
  );
});

test("selected roll calls are each chamber's final binding enactment vote and keep every member row keyed by chamber and printed name", () => {
  const find = (s, b, c) => laVotes.rolls.find((r) => r.s === s && r.b === b && r.c === c);
  for (const [s, b, c, d, t, rc, kind] of [
    ["2025", "SB 15", "S", "2025-06-10", [28, 9, 2], 883, "Concurred"],
    ["2025", "SB 15", "H", "2025-06-09", [71, 30, 4], 1039, "Passed"],
    ["2025", "HB 575", "H", "2025-06-10", [77, 19, 9], 1141, "Concurred"],
    ["2025", "HB 99", "S", "2025-05-29", [28, 10, 1], 483, "Passed"],
    ["2026", "SB 312", "S", "2026-05-31", [25, 9, 5], 1593, "Conference committee report adopted"],
    ["2026", "SB 312", "H", "2026-05-31", [62, 32, 11], 1798, "Conference committee report adopted"],
    ["2026", "HB 691", "H", "2026-03-31", [74, 29, 2], 236, "Passed"],
    ["2026", "SB 58", "S", "2026-03-23", [28, 7, 3], 87, "Passed"],
  ]) {
    const r = find(s, b, c);
    assert.ok(r, s + " " + b + " " + c);
    assert.equal(r.d, d, b);
    assert.deepEqual(r.t, t, b);
    assert.ok(r.vk.endsWith("_rc" + rc), b + " " + r.vk);
    assert.equal(r.m, (c === "S" ? "Senate" : "House") + " roll call #" + rc + " (" + kind + ")", b);
    assert.equal(r.r, "Passed", b);
  }
  assert.equal(laVotes.rolls.length, 40);
  assert.equal(Object.keys(laVotes.bills).length, 20);
  assert.ok(laVotes.rolls.every((r) => SESSIONS.has(r.s) && VOTE_URL.test(r.u)));
  assert.equal(new Set(laVotes.rolls.map((r) => r.u)).size, 40, "each roll call uses its own official vote document");
  let stored = 0;
  for (const r of laVotes.rolls) {
    const keys = Object.keys(r.members);
    stored += keys.length;
    assert.ok(r.c === "S" ? keys.length >= 38 && keys.length <= 39 : keys.length >= 104 && keys.length <= 105, r.b + " " + r.c);
    const cnt = (c) => keys.filter((n) => r.members[n] === c).length;
    assert.deepEqual([cnt("Y"), cnt("N"), cnt("A")], r.t, r.b + " " + r.c + " members tally");
    assert.ok(keys.every((n) => ["Y", "N", "A"].includes(r.members[n])));
    assert.ok(keys.every((n) => n.startsWith(r.c + ":") && laVotes.memberNames[n] === n.slice(2)), "member key without printed name");
    // v is exactly the profiled legislators' and linked crossover candidates' rows from members
    const expect = {};
    if (r.c === "S") {
      expect.cameron_henry = r.members["S:Mr. President"];
      expect.jeremy_stine = r.members["S:Stine"];
      expect.royce_duplessis = r.members["S:Duplessis"];
      expect.edmonds = r.members["S:Edmonds"];
      expect.blake_miguez = r.members["S:Miguez"];
      expect.stewart_cathey = r.members["S:Cathey"];
    } else {
      expect.phillip_devillier = r.members["H:Mr. Speaker"];
      expect.firment = r.members["H:Firment"];
      expect.michael_echols = r.members["H:Echols"];
    }
    for (const k of Object.keys(expect)) if (expect[k] === undefined) delete expect[k];
    assert.deepEqual(r.v, expect, r.b + " " + r.c + " v");
  }
  assert.equal(stored, 2875);
  assert.equal(laVotes.memberNames["H:Mr. Speaker"], "Mr. Speaker");
  assert.equal(laVotes.memberNames["S:Mr. President"], "Mr. President");
  // Same-surname members of the two chambers stay distinct.
  assert.ok("H:Boudreaux" in laVotes.memberNames && "S:Boudreaux" in laVotes.memberNames);
});

test("the 5 sitting Louisiana legislators profiled as U.S. House candidates are linked into v with all 20 of their chamber rows, and unprofiled legislators stay in members only", () => {
  for (const [mk, id] of Object.entries(CROSSOVER)) {
    const ch = mk[0];
    const rows = laVotes.rolls.filter((r) => r.c === ch);
    assert.equal(rows.length, 20);
    assert.ok(rows.every((r) => mk in r.members), mk + " missing from a roll");
    assert.ok(CMP[id] && CMP[id].candidate === true && /Candidate/.test(CMP[id].office), id + " is no longer a candidate-only profile");
    assert.ok(!ACTIVE_LA_IDS.has(id));
    assert.ok(rows.every((r) => r.v[id] === r.members[mk]), id + " must be linked into v with the same code as members");
    const e = CROSSOVER_EXPECT[id];
    assert.equal(CMP[id].office, e.office, id + " display office keeps the candidacy");
    assert.equal(CMP[id].heldOffice, e.heldOffice, id);
    assert.equal(CMP[id].heldDistrict, e.heldDistrict, id);
    const codes = rows.map((r) => r.v[id]);
    assert.deepEqual([codes.filter((c) => c === "Y").length, codes.filter((c) => c === "N").length, codes.filter((c) => c === "A").length], [e.yes, e.no, e.notVoting], id);
  }
  const cands = laAudit.candidateProfilesOnRollCalls;
  assert.deepEqual(cands.map((x) => x.id).sort(), Object.values(CROSSOVER).sort());
  assert.ok(cands.every((x) => x.rollCalls === 20 && x.linkedInV === true));
  for (const x of cands) {
    const e = CROSSOVER_EXPECT[x.id];
    assert.deepEqual([x.yes, x.no, x.notVoting], [e.yes, e.no, e.notVoting], x.id);
    assert.equal(x.heldOffice, e.heldOffice, x.id);
    assert.equal(x.heldDistrict, e.heldDistrict, x.id);
  }
  // Every stored member key is named, and unprofiled members keep their rows.
  for (const r of laVotes.rolls) for (const k of Object.keys(r.members)) assert.ok(laVotes.memberNames[k]);
});

test("laCountingRolls returns all 40 counting floor roll calls, all contested, and every voter ID is one of the 9 linked Louisiana legislators", () => {
  const counting = laMod.laCountingRolls(laVotes, laBills);
  assert.equal(counting.size, 40);
  for (const [idx] of counting) {
    const r = laVotes.rolls[idx];
    assert.equal(laMod.laLopsided(r.t), false);
    assert.ok(Object.values(r.v).every((c) => c === "Y" || c === "N" || c === "A"));
    for (const pid of Object.keys(r.v)) assert.ok(LINKED_IDS.includes(pid), "unexpected LA voter ID in roll: " + pid);
  }
  const voters = new Set(laVotes.rolls.flatMap((r) => Object.keys(r.v)));
  assert.deepEqual([...voters].sort(), [...LINKED_IDS].sort());
  assert.equal(voters.size, 9);
  assert.equal(laVotes.rolls.reduce((a, r) => a + Object.keys(r.v).length, 0), 180);
});

test("laStateRecordFrom builds accurate State records for all 9 linked Louisiana legislators (4 profiled + 5 sitting legislators profiled as U.S. House candidates) and nothing for others", () => {
  const expect = {
    cameron_henry: { yes: 20, no: 0, chamber: "senate", label: "Louisiana Senate" },
    jeremy_stine: { yes: 20, no: 0, chamber: "senate", label: "Louisiana Senate" },
    royce_duplessis: { yes: 1, no: 17, chamber: "senate", label: "Louisiana Senate" },
    phillip_devillier: { yes: 14, no: 0, chamber: "house", label: "Louisiana House" },
  };
  for (const [id, e] of Object.entries(expect)) {
    const rec = laMod.laStateRecordFrom(laVotes, laBills, id);
    assert.ok(rec, id);
    assert.equal(rec.total, e.yes + e.no, id);
    assert.equal(rec.votes.filter((v) => v.position === "yea").length, e.yes, id);
    assert.equal(rec.votes.filter((v) => v.position === "nay").length, e.no, id);
    assert.equal(rec.state, "LA");
    assert.equal(rec.stateName, "Louisiana");
    assert.equal(rec.label, "State record (Louisiana Legislature)");
    assert.ok(rec.votes.every((v) => v.chamber === e.chamber && v.chamberLabel === e.label), id);
    assert.ok(rec.votes.every((v) => VOTE_URL.test(v.sourceUrl) && BILL_URL.test(v.digestUrl)), id);
    assert.ok(rec.votes.every((v) => v.key.startsWith("LA-")), id);
    assert.ok(rec.votes.every((v) => /^Enacted \(signed by Governor /.test(v.outcome)), id);
    assert.ok(rec.votes.every((v) => v.issues.length >= 1 && v.issues.every((i) => CANONICAL_ISSUES.has(i.issueKey))), id);
  }
  for (const [id, e] of Object.entries(CROSSOVER_EXPECT)) {
    const rec = laMod.laStateRecordFrom(laVotes, laBills, id);
    assert.ok(rec, id);
    assert.equal(rec.total, e.yes + e.no, id);
    assert.equal(rec.votes.filter((v) => v.position === "yea").length, e.yes, id);
    assert.equal(rec.votes.filter((v) => v.position === "nay").length, e.no, id);
    assert.equal(rec.state, "LA");
    assert.equal(rec.label, "State record (Louisiana Legislature)");
    assert.ok(rec.votes.every((v) => v.chamber === e.chamber && v.chamberLabel === e.label), id);
    assert.ok(rec.votes.every((v) => VOTE_URL.test(v.sourceUrl) && BILL_URL.test(v.digestUrl)), id);
    assert.ok(rec.votes.every((v) => v.issues.length >= 1 && v.issues.every((i) => CANONICAL_ISSUES.has(i.issueKey))), id);
  }
  for (const id of ["jeff_landry", "mike_johnson", "ty_masterson", "chris_welch"]) {
    assert.equal(laMod.laStateRecordFrom(laVotes, laBills, id), null, id);
  }
});

test("laAttachStateRecordFrom builds full StateVotesPage for Louisiana legislators and leaves non-LA untouched", () => {
  const page = laMod.laAttachStateRecordFrom(laVotes, laBills, null, "royce_duplessis", { page: 1, pageSize: 20 });
  assert.ok(page && page.stateRecord);
  assert.equal(page.kind, "state-legislature-votes");
  assert.equal(page.total, page.stateRecord.total);
  assert.equal(page.total, 18);
  assert.equal(page.items.length, Math.min(20, page.total));
  assert.equal(page.items[0].state, "LA");
  assert.equal(page.items[0].chamberLabel, "Louisiana Senate");
  assert.equal(page.items[0].counted, true);
  assert.ok(page.items[0].countsToward.length >= 1);
  assert.deepEqual(page.states, [{ code: "LA", name: "Louisiana" }]);

  const hp = laMod.laAttachStateRecordFrom(laVotes, laBills, null, "phillip_devillier", { page: 1, pageSize: 20 });
  assert.equal(hp.total, 14);
  assert.equal(hp.items[0].chamberLabel, "Louisiana House");

  const untouched = { kind: "other", total: 0, items: [] };
  for (const [id, e] of Object.entries(CROSSOVER_EXPECT)) {
    const cp = laMod.laAttachStateRecordFrom(laVotes, laBills, null, id, { page: 1, pageSize: 20 });
    assert.ok(cp && cp.stateRecord, id + " gets the Louisiana State record");
    assert.equal(cp.politicianId, id);
    assert.equal(cp.kind, "state-legislature-votes");
    assert.equal(cp.stateRecord.state, "LA");
    assert.equal(cp.total, e.yes + e.no, id);
    assert.equal(cp.stateRecord.total, e.yes + e.no, id);
    assert.ok(cp.items.every((it) => it.state === "LA" && it.chamberLabel === e.label), id);
    // An existing page for the same candidate keeps its own fields and gains the State record.
    const existing = { kind: "state-votes", politicianId: id, total: 0, items: [] };
    const merged = laMod.laAttachStateRecordFrom(laVotes, laBills, existing, id, { page: 1, pageSize: 20 });
    assert.equal(merged.stateRecord.total, e.yes + e.no, id);
  }
  for (const id of ["chris_welch", "ty_masterson", "misti_cordell"]) {
    assert.strictEqual(laMod.laAttachStateRecordFrom(laVotes, laBills, untouched, id, { page: 1, pageSize: 20 }), untouched, id);
  }
  assert.equal(laMod.laAttachStateRecord(null, "mike_johnson", { page: 1, pageSize: 20 }), null);
});

test("voting-record function wires the Louisiana State record exactly once in the state-votes chain", () => {
  const fn = fs.readFileSync(path.join(ROOT, "netlify/functions/voting-record.mts"), "utf8");
  assert.match(fn, /import \{ laAttachStateRecord \} from "\.\.\/lib\/la-legislature-votes\.js";/);
  const start = fn.indexOf("wyStateVotesPage(", fn.indexOf("async function getMemberStateVotes"));
  const end = fn.indexOf("return new Response", start);
  const seg = fn.slice(start, end).replace(/\/\/[^\n]*/g, "").replace(/"(?:[^"\\]|\\.)*"/g, '""');
  let depth = 0;
  for (const ch of seg) { if (ch === "(") depth++; else if (ch === ")") depth--; assert.ok(depth >= 0); }
  assert.equal(depth, 0, "state-votes chain parentheses are balanced");
  assert.match(seg.trim(), /politicianId, params\);$/);
  const calls = [...seg.matchAll(/(\w+AttachStateRecord|\w+StateVotesPage)\(/g)].map((m) => m[1]);
  const attaches = calls.filter((c) => c !== "wyStateVotesPage");
  const li = attaches.indexOf("laAttachStateRecord");
  assert.ok(li >= 0, "laAttachStateRecord is in the state-votes chain");
  assert.equal(attaches.filter((c) => c === "laAttachStateRecord").length, 1);
  // Later states were added to the chain afterwards, so this checks that the state is wired
  // exactly once inside the balanced chain, not where it sits in the order.
});

console.log("\nPassed " + pass + "/" + pass + " Louisiana Legislature voting record tests.");
