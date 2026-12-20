#!/usr/bin/env node
// Sequential test suite for State 30: Pennsylvania General Assembly voting record
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const paBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-pennsylvania-bills.json"), "utf8"));
const paVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/pa-legislature-votes.json"), "utf8"));
const paAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/pa-legislature-audit.json"), "utf8"));

const imapSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8"), imapSb);
const CANONICAL_ISSUES = new Set(Object.keys(imapSb.window.ISSUE_MAP || {}));

const cmpSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), cmpSb);
const ACTIVE_PA_IDS = new Set(
  Object.entries(cmpSb.window.CMP_DATA || {})
    .filter(([, v]) => v.state === "Pennsylvania" && /^(Pennsylvania State (Senator|Representative)|State Senate President pro Tempore|State Senate Democratic Leader|State House Speaker)$/i.test(v.office || ""))
    .map(([id]) => id)
);

const tmpOut = path.join(os.tmpdir(), "pa-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/pa-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const paMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ✓ " + name);
}

console.log("Pennsylvania General Assembly (State 30) voting record tests:");

test("audit proves allTalliesVerified, 0 unrecognized or ambiguous names, and 100% active PA roster matched", () => {
  assert.equal(paAudit.state, "PA");
  assert.equal(paAudit.allTalliesVerified, true);
  assert.deepEqual(paAudit.unrecognizedNames, []);
  assert.deepEqual(paAudit.ambiguousNames, []);
  assert.equal(paAudit.counts.curatedBills, 31);
  assert.equal(paAudit.counts.curatedBills, paBills.bills.length);
  assert.equal(paAudit.counts.countingRolls, paVotes.rolls.length);
  assert.equal(paAudit.counts.countingRolls + paAudit.counts.lopsidedRollsSkipped, 62);
  assert.equal(paAudit.counts.activeSenateRoster, 50);
  assert.equal(paAudit.counts.matchedActiveSenators, 50);
  assert.equal(paAudit.counts.activeHouseRoster, 203);
  assert.equal(paAudit.counts.matchedActiveHouse, 203);
  assert.equal(ACTIVE_PA_IDS.size, 253);
  assert.equal(ACTIVE_PA_IDS.has("glenn_thompson"), false);
  assert.deepEqual(paAudit.unmatchedActiveRoster.senate, []);
  assert.deepEqual(paAudit.unmatchedActiveRoster.house, []);
  assert.equal(paAudit.rollVerification.length, 62);
  for (const rv of paAudit.rollVerification) {
    assert.equal(rv.verified, true);
    assert.equal(rv.officialYeas, rv.recomputedYeas);
    assert.equal(rv.officialNays, rv.recomputedNays);
  }
});

test("latest passing floor roll calls use Senate concurrence and reconsideration votes", () => {
  const pick = (bill, ch) => paAudit.rollVerification.find((r) => r.bill === bill && r.chamber === ch);
  for (const [bill, rc] of [["SB95", 183], ["SB315", 268], ["SB375", 369], ["SB1260", 601], ["SB1334", 602], ["SB1014", 603]]) {
    assert.equal(pick(bill, "S").rcNum, rc, bill + " Senate should use concurrence rc " + rc);
    assert.match(pick(bill, "S").action, /concur/i);
  }
  assert.equal(pick("HB1359", "S").rcNum, 279);
  assert.match(pick("HB1359", "S").label, /reconsidered/i);
  assert.equal(pick("HB2299", "S").rcNum, 596);
  assert.match(pick("HB2299", "S").label, /reconsideration/i);
});

test("every curated bill has official palegis.us URL, canonical issue keys, and ZERO bill weights", () => {
  assert.equal(paBills.bills.length, 31);
  const forbidden = ["weight", "weightLevel", "isPrimary", "primary"];
  const seenIssues = new Set();
  for (const b of paBills.bills) {
    assert.equal(paMod.paMappingOk(b), true, "mapping invalid: " + b.bill);
    assert.match(b.sourceUrl, /^https:\/\/www\.palegis\.us\/legislation\/bills\/2025\/[hs]b\d+$/);
    for (const k of forbidden) assert.equal(k in b, false, "forbidden field " + k + " on " + b.bill);
    for (const iss of b.issues) {
      assert.equal(CANONICAL_ISSUES.has(iss.issueKey), true, "non-canonical issueKey: " + iss.issueKey);
      seenIssues.add(iss.issueKey);
      for (const k of forbidden) assert.equal(k in iss, false, "forbidden issue field " + k + " on " + b.bill);
    }
  }
  for (const k of forbidden) {
    assert.equal(new RegExp('"' + k + '"').test(fs.readFileSync(path.join(ROOT, "db/vr-pennsylvania-bills.json"), "utf8")), false);
  }
  assert.ok(seenIssues.size >= 25, "expected >= 25 distinct canonical issue keys, got " + seenIssues.size);
});

test("every roll call is non-lopsided (>= 10% minority), verified, and has only active PA voter IDs", () => {
  assert.ok(paVotes.rolls.length >= 40);
  for (const r of paVotes.rolls) {
    assert.equal(paMod.paLopsided(r.t), false, "lopsided roll included: " + r.b + " " + r.c);
    assert.match(r.u, /^https:\/\/www\.palegis\.us\/(senate|house)\/roll-calls\/summary\?sessYr=2025&sessInd=0&rcNum=\d+$/);
    assert.equal(r.u.includes(r.c === "S" ? "/senate/" : "/house/"), true, "roll URL chamber mismatch: " + r.u);
    for (const [id, code] of Object.entries(r.v)) {
      assert.equal(ACTIVE_PA_IDS.has(id), true, "non-active PA voter ID: " + id);
      assert.ok(code === "Y" || code === "N", "unexpected vote code: " + code);
    }
  }
});

test("paCountingRolls matches all stored counting rolls and excludes lopsided rolls", () => {
  const counting = paMod.paCountingRolls(paVotes, paBills);
  assert.equal(counting.size, paVotes.rolls.length);
  assert.equal(paMod.paLopsided([50, 0, 0]), true);
  assert.equal(paMod.paLopsided([36, 14, 0]), false);
});

test("landmark Pennsylvania 2025-2026 acts have expected canonical issues and directions", () => {
  const byBill = new Map(paBills.bills.map((b) => [b.bill, b]));
  assert.equal(byBill.get("SB95").issues[0].issueKey, "opioid_crisis");
  assert.equal(byBill.get("HB1431").issues[0].issueKey, "rural_ag");
  assert.equal(byBill.get("HB416").issues[2].issueKey, "housing_support");
  assert.equal(byBill.get("HB1425").issues[0].issueKey, "tobacco_nicotine");
  assert.equal(byBill.get("SB806").issues[0].issueKey, "ai_content_labels");
  assert.equal(byBill.get("SB908").issues[0].issueKey, "econ_workers");
  assert.equal(byBill.get("SB922").issues[1].issueKey, "gov_regulation");
  assert.equal(byBill.get("SB922").issues[1].supportMeaning, "yea_opposes");
  assert.equal(byBill.get("SB1150").issues[0].issueKey, "gov_transparency");
  assert.equal(byBill.get("SB1014").issues[1].issueKey, "kids_online_safety");
  assert.equal(byBill.has("SB467"), false);
  assert.equal(byBill.has("HB2559"), false);
});

test("paStateRecordFrom builds accurate StateRecord for PA Senate and House leaders", () => {
  const senRec = paMod.paStateRecordFrom(paVotes, paBills, "kim_ward");
  assert.ok(senRec && senRec.total >= 15, "expected Kim Ward to have >= 15 Senate votes");
  assert.equal(senRec.state, "PA");
  assert.equal(senRec.stateName, "Pennsylvania");
  assert.equal(senRec.label, "State record (Pennsylvania General Assembly)");
  const costaRec = paMod.paStateRecordFrom(paVotes, paBills, "jay_costa");
  assert.ok(costaRec && costaRec.total >= 15, "expected Jay Costa to have >= 15 Senate votes");

  const houseRec = paMod.paStateRecordFrom(paVotes, paBills, "joanna_mcclinton");
  assert.ok(houseRec && houseRec.total >= 20, "expected Joanna McClinton to have >= 20 House votes");
  assert.equal(houseRec.votes[0].chamber, "house");
});

test("paAttachStateRecordFrom builds full StateVotesPage for PA legislator and leaves non-PA untouched", () => {
  const page = paMod.paAttachStateRecordFrom(paVotes, paBills, null, "joanna_mcclinton", { page: 1, pageSize: 20 });
  assert.ok(page && page.stateRecord);
  assert.equal(page.kind, "state-legislature-votes");
  assert.equal(page.total, page.stateRecord.total);
  assert.equal(page.items.length, 20);
  assert.equal(page.hasMore, true);
  assert.equal(page.items[0].state, "PA");
  assert.equal(page.items[0].counted, true);
  assert.ok(page.items[0].countsToward.length >= 1);

  const untouched = { kind: "other", total: 0, items: [] };
  assert.strictEqual(paMod.paAttachStateRecordFrom(paVotes, paBills, untouched, "non_pa_rep", { page: 1, pageSize: 20 }), untouched);
});

console.log("\nPassed " + pass + "/" + pass + " Pennsylvania General Assembly voting record tests.");
