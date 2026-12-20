#!/usr/bin/env node
// Sequential test suite for State 31: Virginia General Assembly voting record
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const vaBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-virginia-bills.json"), "utf8"));
const vaVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/va-legislature-votes.json"), "utf8"));
const vaAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/va-legislature-audit.json"), "utf8"));

const imapSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8"), imapSb);
const CANONICAL_ISSUES = new Set(Object.keys(imapSb.window.ISSUE_MAP || {}));

const cmpSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), cmpSb);
const ACTIVE_VA_IDS = new Set(
  Object.entries(cmpSb.window.CMP_DATA || {})
    .filter(([, v]) => v.state === "Virginia" && /^(Virginia State Senator|Virginia State House Delegate|State House Speaker)$/i.test(v.office || ""))
    .map(([id]) => id)
);

const tmpOut = path.join(os.tmpdir(), "va-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/va-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const vaMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ✓ " + name);
}

console.log("Testing Virginia General Assembly voting record (State 31)...");

test("vr-virginia-bills.json has 34 curated enacted 2026 acts with zero bill weights and canonical issue keys", () => {
  assert.equal(vaBills.state, "VA");
  assert.equal(vaBills.stateName, "Virginia");
  assert.equal(vaBills.legislature, "Virginia General Assembly");
  assert.equal(vaBills.bills.length, 34);

  const forbidden = new Set(["weight", "weightLevel", "isPrimary", "primary"]);
  const seenBills = new Set();
  const seenIssues = new Set();
  for (const b of vaBills.bills) {
    assert.ok(vaMod.vaMappingOk(b), "vaMappingOk failed for " + b.bill);
    assert.ok(!seenBills.has(b.bill), "duplicate bill " + b.bill);
    seenBills.add(b.bill);
    for (const k of Object.keys(b)) assert.ok(!forbidden.has(k), "forbidden bill field " + k);
    for (const iss of b.issues) {
      assert.deepEqual(Object.keys(iss).sort(), ["issueKey", "rationale", "supportMeaning"]);
      assert.ok(CANONICAL_ISSUES.has(iss.issueKey), "non-canonical issueKey in ISSUE_MAP: " + iss.issueKey);
      seenIssues.add(iss.issueKey);
    }
  }
  assert.ok(seenIssues.size >= 25, "expected >= 25 canonical issue keys, got " + seenIssues.size);
});

test("vaMappingOk rejects non-official URLs and extra issue fields (including weights)", () => {
  const sample = structuredClone(vaBills.bills[0]);
  assert.equal(vaMod.vaMappingOk(sample), true);
  assert.equal(vaMod.vaMappingOk({ ...sample, sourceUrl: "https://example.com/HB1" }), false);
  assert.equal(vaMod.vaMappingOk({ ...sample, issues: [{ ...sample.issues[0], weight: 2 }] }), false);
  assert.equal(vaMod.vaMappingOk({ ...sample, issues: [{ ...sample.issues[0], isPrimary: true }] }), false);
});

test("vaLopsided enforces strict 10% minority threshold", () => {
  assert.equal(vaMod.vaLopsided([91, 9, 0]), true);
  assert.equal(vaMod.vaLopsided([90, 10, 0]), false);
  assert.equal(vaMod.vaLopsided([21, 19, 0]), false);
  assert.equal(vaMod.vaLopsided([40, 0, 0]), true);
  assert.equal(vaMod.vaLopsided([0, 0, 0]), true);
});

test("va-legislature-audit.json verifies 100% active VA roster (40 Senate + 99 House) and allTalliesVerified", () => {
  assert.equal(vaAudit.state, "VA");
  assert.equal(vaAudit.allTalliesVerified, true);
  assert.deepEqual(vaAudit.unrecognizedNames, []);
  assert.deepEqual(vaAudit.ambiguousNames, []);
  assert.equal(vaAudit.counts.curatedBills, 34);
  assert.equal(vaAudit.counts.countingRolls, 68);
  assert.equal(vaAudit.counts.senateRolls, 34);
  assert.equal(vaAudit.counts.houseRolls, 34);
  assert.equal(vaAudit.counts.activeSenateRoster, 40);
  assert.equal(vaAudit.counts.matchedActiveSenators, 40);
  assert.equal(vaAudit.counts.activeHouseRoster, 99);
  assert.equal(vaAudit.counts.matchedActiveHouse, 99);
  assert.deepEqual(vaAudit.unmatchedActiveRoster, { senate: [], house: [] });
  assert.ok(vaAudit.rollVerification.every((r) => r.verified === true));
});

test("vaCountingRolls returns all 68 counting floor roll calls and every voter ID is an active VA legislator", () => {
  const counting = vaMod.vaCountingRolls(vaVotes, vaBills);
  assert.equal(counting.size, 68);
  for (const [idx] of counting) {
    const r = vaVotes.rolls[idx];
    assert.equal(vaMod.vaLopsided(r.t), false);
    for (const pid of Object.keys(r.v)) {
      assert.ok(ACTIVE_VA_IDS.has(pid), "non-active VA voter ID in roll: " + pid);
    }
  }
});

test("landmark 2026 Virginia enacted acts carry expected canonical issue mappings", () => {
  const byBill = new Map(vaBills.bills.map((b) => [b.bill, b]));
  assert.equal(byBill.get("HB1").issues[0].issueKey, "minimum_wage");
  assert.equal(byBill.get("HB5").issues[0].issueKey, "paid_leave");
  assert.equal(byBill.get("HB217").issues[0].issueKey, "gun_safety");
  assert.equal(byBill.get("HB217").issues[1].issueKey, "gun_rights");
  assert.equal(byBill.get("HB217").issues[1].supportMeaning, "yea_opposes");
  assert.equal(byBill.get("HB397").issues[0].issueKey, "climate_action");
  assert.equal(byBill.get("HB496").issues[0].issueKey, "datacenter_water");
  assert.equal(byBill.get("HB781").issues[0].issueKey, "pro_choice");
  assert.equal(byBill.get("HB1441").issues[0].issueKey, "sanctuary_cities");
  assert.equal(byBill.get("SB181").issues[0].issueKey, "property_tax");
});

test("vaStateRecordFrom builds accurate StateRecord for VA Senate and House of Delegates leaders", () => {
  const lucasRec = vaMod.vaStateRecordFrom(vaVotes, vaBills, "louise_lucas");
  assert.ok(lucasRec && lucasRec.total >= 25, "expected Louise Lucas to have >= 25 Senate votes");
  assert.equal(lucasRec.state, "VA");
  assert.equal(lucasRec.stateName, "Virginia");
  assert.equal(lucasRec.label, "State record (Virginia General Assembly)");
  assert.equal(lucasRec.votes[0].chamber, "senate");
  assert.equal(lucasRec.votes[0].chamberLabel, "Virginia Senate");

  const surovellRec = vaMod.vaStateRecordFrom(vaVotes, vaBills, "scott_surovell");
  assert.ok(surovellRec && surovellRec.total >= 25, "expected Scott Surovell to have >= 25 Senate votes");

  const mcdougleRec = vaMod.vaStateRecordFrom(vaVotes, vaBills, "ryan_mcdougle");
  assert.ok(mcdougleRec && mcdougleRec.total >= 25, "expected Ryan McDougle to have >= 25 Senate votes");

  const scottRec = vaMod.vaStateRecordFrom(vaVotes, vaBills, "don_scott");
  assert.ok(scottRec && scottRec.total >= 25, "expected Speaker Don Scott to have >= 25 House votes");
  assert.equal(scottRec.votes[0].chamber, "house");
  assert.equal(scottRec.votes[0].chamberLabel, "Virginia House of Delegates");

  const riceRec = vaMod.vaStateRecordFrom(vaVotes, vaBills, "rice_va");
  assert.ok(riceRec && riceRec.total >= 1, "expected Delegate Andrew Rice to have >= 1 House vote");
});

test("vaAttachStateRecordFrom builds full StateVotesPage for VA legislator and leaves non-VA untouched", () => {
  const page = vaMod.vaAttachStateRecordFrom(vaVotes, vaBills, null, "don_scott", { page: 1, pageSize: 20 });
  assert.ok(page && page.stateRecord);
  assert.equal(page.kind, "state-legislature-votes");
  assert.equal(page.total, page.stateRecord.total);
  assert.equal(page.items.length, 20);
  assert.equal(page.hasMore, true);
  assert.equal(page.items[0].state, "VA");
  assert.equal(page.items[0].chamberLabel, "Virginia House of Delegates");
  assert.equal(page.items[0].counted, true);
  assert.ok(page.items[0].countsToward.length >= 1);

  const untouched = { kind: "other", total: 0, items: [] };
  assert.strictEqual(vaMod.vaAttachStateRecordFrom(vaVotes, vaBills, untouched, "non_va_rep", { page: 1, pageSize: 20 }), untouched);
});

console.log("\nPassed " + pass + "/" + pass + " Virginia General Assembly voting record tests.");
