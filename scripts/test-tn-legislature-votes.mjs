#!/usr/bin/env node
// Sequential test suite for State 37: Tennessee General Assembly voting record
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const tnBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-tennessee-bills.json"), "utf8"));
const tnVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/tn-legislature-votes.json"), "utf8"));
const tnAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/tn-legislature-audit.json"), "utf8"));

const imapSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8"), imapSb);
const CANONICAL_ISSUES = new Set(Object.keys(imapSb.window.ISSUE_MAP || {}));

const cmpSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), cmpSb);
const LEADERS = { randy_mcnally: /^Tennessee State Senator$/i, cameron_sexton: /^State House Speaker$/i };
const activeTn = Object.entries(cmpSb.window.CMP_DATA || {}).filter(
  ([id, v]) =>
    v &&
    v.state === "Tennessee" &&
    !v.former &&
    v.status !== "former" &&
    (/^(Tennessee State Senator|Tennessee State Representative)$/i.test(v.office || "") || (LEADERS[id] && LEADERS[id].test(v.office || "")))
);
const ACTIVE_TN_IDS = new Set(activeTn.map(([id]) => id));
const ACTIVE_TN_SENATE = activeTn.filter(([id, v]) => /^Tennessee State Senator$/i.test(v.office || ""));
const ACTIVE_TN_HOUSE = activeTn.filter(([id]) => !ACTIVE_TN_SENATE.some(([sid]) => sid === id));
const BILL_URL = /^https:\/\/wapp\.capitol\.tn\.gov\/apps\/BillInfo\/Default\?BillNumber=[HS]B\d{4}&ga=114$/;

const tmpOut = path.join(os.tmpdir(), "tn-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/tn-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const tnMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ✓ " + name);
}

console.log("Testing Tennessee General Assembly voting record (State 37)...");

test("vr-tennessee-bills.json has 20 curated enacted 114th GA bills with zero bill weights and canonical issue keys", () => {
  assert.equal(tnBills.state, "TN");
  assert.equal(tnBills.stateName, "Tennessee");
  assert.equal(tnBills.legislature, "Tennessee General Assembly");
  assert.equal(tnBills.session, "114th General Assembly (2025-2026)");
  assert.equal(tnBills.bills.length, 20);
  assert.equal(ACTIVE_TN_IDS.size, 130);
  assert.equal(ACTIVE_TN_SENATE.length, 33);
  assert.equal(ACTIVE_TN_HOUSE.length, 97);

  const forbidden = new Set(["weight", "weightLevel", "isPrimary", "primary"]);
  const seenBills = new Set();
  for (const b of tnBills.bills) {
    assert.ok(tnMod.tnMappingOk(b), "tnMappingOk failed for " + b.session + " " + b.bill);
    assert.match(b.bill, /^[HS]B \d+$/);
    assert.equal(b.session, "114th");
    assert.match(b.outcome, /^Enacted \(signed by Governor .*Public Chapter \d+\)$/);
    assert.match(b.sourceUrl, BILL_URL);
    const key = b.session + "|" + b.bill;
    assert.ok(!seenBills.has(key), "duplicate bill " + key);
    seenBills.add(key);
    for (const k of Object.keys(b)) assert.ok(!forbidden.has(k), "forbidden bill field " + k);
    for (const iss of b.issues) {
      assert.deepEqual(Object.keys(iss).sort(), ["issueKey", "rationale", "supportMeaning"]);
      assert.ok(CANONICAL_ISSUES.has(iss.issueKey), "non-canonical issueKey in ISSUE_MAP: " + iss.issueKey);
    }
  }
  assert.ok(!/"(weight|weightLevel|isPrimary)"\s*:/.test(JSON.stringify(tnBills)));
});

test("tnMappingOk rejects non-official URLs, Assembly-style refs and extra issue fields (including weights)", () => {
  const sample = structuredClone(tnBills.bills[0]);
  assert.equal(tnMod.tnMappingOk(sample), true);
  assert.equal(tnMod.tnMappingOk({ ...sample, sourceUrl: "https://example.com/SB1004" }), false);
  assert.equal(tnMod.tnMappingOk({ ...sample, sourceUrl: "https://www.ilga.gov/Legislation/BillStatus?DocNum=8&GAID=18&DocTypeID=SB&LegId=157098&SessionID=114" }), false);
  assert.equal(tnMod.tnMappingOk({ ...sample, bill: "AB 1004" }), false);
  assert.equal(tnMod.tnMappingOk({ ...sample, issues: [{ ...sample.issues[0], weight: 2 }] }), false);
  assert.equal(tnMod.tnMappingOk({ ...sample, issues: [{ ...sample.issues[0], isPrimary: true }] }), false);
  const votes = "https://wapp.capitol.tn.gov/apps/BillInfo/Default?BillNumber=HB2018&ga=114";
  assert.equal(tnMod.tnVotesUrl(votes, sample.sourceUrl), votes);
  assert.equal(tnMod.tnVotesUrl("https://example.com/vote", sample.sourceUrl), sample.sourceUrl);
});

test("tnLopsided enforces strict 10% minority threshold", () => {
  assert.equal(tnMod.tnLopsided([91, 9, 0]), true);
  assert.equal(tnMod.tnLopsided([90, 10, 0]), false);
  assert.equal(tnMod.tnLopsided([27, 3, 0]), false);
  assert.equal(tnMod.tnLopsided([29, 0, 0]), true);
  assert.equal(tnMod.tnLopsided([0, 0, 0]), true);
});

test("tn-legislature-audit.json verifies all 130 active profiled TN legislators (33 Senate + 97 House), 3 former-member voters, and allTalliesVerified", () => {
  assert.equal(tnAudit.state, "TN");
  assert.equal(tnAudit.allTalliesVerified, true);
  assert.deepEqual(tnAudit.unrecognizedNames, []);
  assert.deepEqual(tnAudit.ambiguousNames, []);
  assert.equal(tnAudit.counts.curatedBills, 20);
  assert.equal(tnAudit.counts.countingRolls, 40);
  assert.equal(tnAudit.counts.senateRolls, 20);
  assert.equal(tnAudit.counts.houseRolls, 20);
  assert.equal(tnAudit.counts.lopsidedRollsSkipped, 0);
  assert.equal(tnAudit.counts.activeSenateRoster, 33);
  assert.equal(tnAudit.counts.matchedActiveSenators, 33);
  assert.equal(tnAudit.counts.activeHouseRoster, 97);
  assert.equal(tnAudit.counts.matchedActiveHouse, 97);
  assert.equal(tnAudit.counts.activeProfiledLegislators, 130);
  assert.equal(tnAudit.counts.matchedActiveProfiledLegislators, 130);
  assert.equal(tnAudit.counts.totalChamberVoteRows, tnAudit.counts.matchedActiveVoteRows + tnAudit.nonRosterVoters.house.reduce((a, x) => a + x.votes, 0));
  assert.deepEqual(tnAudit.unmatchedActiveRoster.senate, []);
  assert.deepEqual(tnAudit.unmatchedActiveRoster.house, []);
  assert.deepEqual(tnAudit.unprofiledSeats.seats.map((s) => s.seat), ["HD 31", "HD 84"]);
  assert.equal(tnAudit.lankfordSuccession.id, "lankford_tn");
  assert.ok(tnAudit.lankfordSuccession.voteRows > 0);
  assert.deepEqual(tnAudit.nonRosterVoters.senate, []);
  assert.deepEqual(tnAudit.nonRosterVoters.house.map((x) => x.name), [
    "Jeff Burkhart (HD 75)",
    "Joe Towns Jr. (HD 84)",
    "Ron Travis (HD 31)",
  ]);
  assert.ok(tnAudit.nonRosterVoters.house.every((x) => /^former-member voter/.test(x.kind) && x.votes > 0));
  assert.equal(tnAudit.rollVerification.length, 40);
  assert.ok(tnAudit.rollVerification.every((r) => r.verified === true));
  assert.ok(
    tnAudit.rollVerification.every(
      (r) =>
        r.officialTally[0] === r.recomputedTally[0] &&
        r.officialTally[1] === r.recomputedTally[1] &&
        r.officialTally[2] === r.recomputedTally[2] &&
        r.memberRows === r.officialTally[0] + r.officialTally[1] + r.officialTally[2] &&
        (r.chamber === "S" || r.chamber === "H") &&
        Math.min(r.officialTally[0], r.officialTally[1]) / (r.officialTally[0] + r.officialTally[1]) >= 0.1 &&
        BILL_URL.test(r.votesUrl) &&
        !/PREVIOUS QUESTION|MOTION TO CONSIDER|LAY ON THE TABLE|REREFER/i.test(r.motion)
    )
  );
});

test("selected roll calls follow the verified later concurrence and conference committee report choices", () => {
  const find = (b, c) => tnVotes.rolls.find((r) => r.b === b && r.c === c);
  const s449 = find("SB 449", "S");
  assert.equal(s449.d, "2025-04-14");
  assert.deepEqual(s449.t, [27, 3, 0]);
  assert.match(s449.m, /Concur House Amendment # 4/);
  for (const [b, d, t] of [["HB 2018", "2026-04-16", [76, 18, 0]], ["HB 2532", "2026-04-16", [63, 28, 1]], ["HB 2502", "2026-04-22", [70, 19, 2]]]) {
    const r = find(b, "H");
    assert.equal(r.d, d, b);
    assert.deepEqual(r.t, t, b);
    assert.match(r.m, /CONCUR IN SENATE AMENDMENT/, b);
  }
  assert.match(find("SB 218", "S").m, /Concur House Amendment # 3/);
  assert.equal(find("SB 218", "S").d, "2026-03-12");
  assert.match(find("SB 1788", "S").m, /Concur House Amendment # 2/);
  for (const b of ["HB 1707", "SB 468"]) for (const c of ["H", "S"]) assert.match(find(b, c).m, /CONFERENCE COMMITTEE REPORT/i, b + c);
  assert.ok(tnVotes.rolls.every((r) => !/PREVIOUS QUESTION|MOTION TO CONSIDER|LAY ON THE TABLE|REREFER/i.test(r.m || "")));
  assert.ok(tnVotes.rolls.every((r) => r.s === "114th" && r.r === "Passed"));
});

test("tnCountingRolls returns all 40 counting floor roll calls, all contested, and every voter ID is an active TN legislator", () => {
  const counting = tnMod.tnCountingRolls(tnVotes, tnBills);
  assert.equal(counting.size, 40);
  assert.equal(tnVotes.rolls.length, 40);
  assert.equal(tnVotes.rolls.filter((r) => r.c === "S").length, 20);
  assert.equal(tnVotes.rolls.filter((r) => r.c === "H").length, 20);
  for (const [idx] of counting) {
    const r = tnVotes.rolls[idx];
    assert.equal(tnMod.tnLopsided(r.t), false);
    const vals = Object.values(r.v);
    assert.ok(vals.every((c) => c === "Y" || c === "N" || c === "A"));
    for (const pid of Object.keys(r.v)) assert.ok(ACTIVE_TN_IDS.has(pid), "non-active TN voter ID in roll: " + pid);
    const yes = vals.filter((c) => c === "Y").length, no = vals.filter((c) => c === "N").length;
    assert.ok(yes <= r.t[0] && no <= r.t[1]);
  }
  const voters = new Set(tnVotes.rolls.flatMap((r) => Object.keys(r.v)));
  assert.equal(voters.size, 130);
  for (const id of ACTIVE_TN_IDS) assert.ok(voters.has(id), "active profiled TN legislator missing: " + id);
  assert.ok(tnVotes.rolls.filter((r) => r.v.randy_mcnally).every((r) => r.c === "S"));
  assert.ok(tnVotes.rolls.filter((r) => r.v.cameron_sexton).every((r) => r.c === "H"));
  // Lankford (HD 75) only voted in 2026, after succeeding Jeff Burkhart.
  const lank = tnVotes.rolls.filter((r) => r.v.lankford_tn);
  assert.ok(lank.length > 0 && lank.every((r) => r.c === "H" && r.d >= "2026-01-13"));
});

test("tnStateRecordFrom builds accurate StateRecord for Tennessee senators, representatives and leaders", () => {
  const mcnally = tnMod.tnStateRecordFrom(tnVotes, tnBills, "randy_mcnally");
  assert.ok(mcnally && mcnally.total >= 15, "expected Lt. Gov. Randy McNally to have >= 15 Senate Yes/No votes");
  assert.equal(mcnally.state, "TN");
  assert.equal(mcnally.stateName, "Tennessee");
  assert.equal(mcnally.label, "State record (Tennessee General Assembly)");
  assert.ok(mcnally.votes.every((v) => v.chamber === "senate" && v.chamberLabel === "Tennessee Senate"));
  assert.ok(mcnally.votes.every((v) => BILL_URL.test(v.sourceUrl)));
  assert.ok(mcnally.votes.every((v) => v.position === "yea" || v.position === "nay"));

  const lowe = tnMod.tnStateRecordFrom(tnVotes, tnBills, "lowe_tn");
  assert.ok(lowe && lowe.total >= 15, "expected Sen. Adam Lowe to have >= 15 Senate Yes/No votes");

  const sexton = tnMod.tnStateRecordFrom(tnVotes, tnBills, "cameron_sexton");
  assert.ok(sexton && sexton.total >= 15, "expected House Speaker Cameron Sexton to have >= 15 House Yes/No votes");
  assert.ok(sexton.votes.every((v) => v.chamber === "house" && v.chamberLabel === "Tennessee House"));

  const pearson = tnMod.tnStateRecordFrom(tnVotes, tnBills, "justin_pearson");
  assert.ok(pearson && pearson.total >= 10, "expected Rep. Justin J. Pearson to have >= 10 House Yes/No votes");
});

test("tnAttachStateRecordFrom builds full StateVotesPage for TN legislator and leaves non-TN untouched", () => {
  const page = tnMod.tnAttachStateRecordFrom(tnVotes, tnBills, null, "cameron_sexton", { page: 1, pageSize: 20 });
  assert.ok(page && page.stateRecord);
  assert.equal(page.kind, "state-legislature-votes");
  assert.equal(page.total, page.stateRecord.total);
  assert.equal(page.items.length, Math.min(20, page.total));
  assert.equal(page.items[0].state, "TN");
  assert.equal(page.items[0].chamberLabel, "Tennessee House");
  assert.equal(page.items[0].counted, true);
  assert.ok(page.items[0].countsToward.length >= 1);

  const untouched = { kind: "other", total: 0, items: [] };
  assert.strictEqual(tnMod.tnAttachStateRecordFrom(tnVotes, tnBills, untouched, "chris_welch", { page: 1, pageSize: 20 }), untouched);
});

test("voting-record function wires the Tennessee State record as the outermost wrapper after Illinois", () => {
  const fn = fs.readFileSync(path.join(ROOT, "netlify/functions/voting-record.mts"), "utf8");
  assert.match(fn, /import \{ tnAttachStateRecord \} from "\.\.\/lib\/tn-legislature-votes\.js";/);
  assert.match(fn, /tnAttachStateRecord\(\s*(\/\/[^\n]*\n\s*)*ilAttachStateRecord\(/);
  // Balanced parentheses across the chain (ignoring comments and strings), and the
  // outermost Tennessee call closes with politicianId, params);
  const start = fn.indexOf("wyStateVotesPage(", fn.indexOf("async function getMemberStateVotes"));
  const end = fn.indexOf("return new Response", start);
  const seg = fn.slice(start, end).replace(/\/\/[^\n]*/g, "").replace(/"(?:[^"\\]|\\.)*"/g, '""');
  let depth = 0;
  for (const ch of seg) { if (ch === "(") depth++; else if (ch === ")") depth--; assert.ok(depth >= 0); }
  assert.equal(depth, 0, "state-votes chain parentheses are balanced");
  assert.match(seg.trim(), /politicianId, params\);$/);
  assert.ok(seg.indexOf("tnAttachStateRecord") < seg.indexOf("ilAttachStateRecord"));
});

console.log("\nPassed " + pass + "/" + pass + " Tennessee General Assembly voting record tests.");
