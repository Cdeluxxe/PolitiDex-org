#!/usr/bin/env node
// Sequential test suite for State 32: Georgia General Assembly voting record
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const gaBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-georgia-bills.json"), "utf8"));
const gaVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ga-legislature-votes.json"), "utf8"));
const gaAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ga-legislature-audit.json"), "utf8"));

const imapSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8"), imapSb);
const CANONICAL_ISSUES = new Set(Object.keys(imapSb.window.ISSUE_MAP || {}));

const cmpSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), cmpSb);
const SITTING_CANDIDATE_IDS = new Set([
  "brian_strickland",
  "greg_dolezal",
  "josh_mclaurin",
  "houston_gaines",
  "jasmine_clark",
  "tanya_miller",
  "tim_fleming",
]);
const ACTIVE_GA_IDS = new Set(
  Object.entries(cmpSb.window.CMP_DATA || {})
    .filter(([id, v]) =>
      v.state === "Georgia" &&
      !v.former &&
      (/^(Georgia State Senator|Georgia State Representative|State House Speaker)$/i.test(v.office || "") || SITTING_CANDIDATE_IDS.has(id))
    )
    .map(([id]) => id)
);

const tmpOut = path.join(os.tmpdir(), "ga-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/ga-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const gaMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ✓ " + name);
}

console.log("Testing Georgia General Assembly voting record (State 32)...");

test("vr-georgia-bills.json has 32 curated enacted 2025-2026 acts with zero bill weights and canonical issue keys", () => {
  assert.equal(gaBills.state, "GA");
  assert.equal(gaBills.stateName, "Georgia");
  assert.equal(gaBills.legislature, "Georgia General Assembly");
  assert.equal(gaBills.bills.length, 32);

  const forbidden = new Set(["weight", "weightLevel", "isPrimary", "primary"]);
  const seenBills = new Set();
  const seenIssues = new Set();
  for (const b of gaBills.bills) {
    assert.ok(gaMod.gaMappingOk(b), "gaMappingOk failed for " + b.bill);
    assert.ok(!seenBills.has(b.bill), "duplicate bill " + b.bill);
    seenBills.add(b.bill);
    for (const k of Object.keys(b)) assert.ok(!forbidden.has(k), "forbidden bill field " + k);
    for (const iss of b.issues) {
      assert.deepEqual(Object.keys(iss).sort(), ["issueKey", "rationale", "supportMeaning"]);
      assert.ok(CANONICAL_ISSUES.has(iss.issueKey), "non-canonical issueKey in ISSUE_MAP: " + iss.issueKey);
      seenIssues.add(iss.issueKey);
    }
  }
  assert.ok(seenIssues.size >= 30, "expected >= 30 canonical issue keys, got " + seenIssues.size);
});

test("gaMappingOk rejects non-official URLs and extra issue fields (including weights)", () => {
  const sample = structuredClone(gaBills.bills[0]);
  assert.equal(gaMod.gaMappingOk(sample), true);
  assert.equal(gaMod.gaMappingOk({ ...sample, sourceUrl: "https://example.com/HB111" }), false);
  assert.equal(gaMod.gaMappingOk({ ...sample, issues: [{ ...sample.issues[0], weight: 2 }] }), false);
  assert.equal(gaMod.gaMappingOk({ ...sample, issues: [{ ...sample.issues[0], isPrimary: true }] }), false);
});

test("gaLopsided enforces strict 10% minority threshold", () => {
  assert.equal(gaMod.gaLopsided([91, 9, 0]), true);
  assert.equal(gaMod.gaLopsided([90, 10, 0]), false);
  assert.equal(gaMod.gaLopsided([30, 23, 0]), false);
  assert.equal(gaMod.gaLopsided([50, 0, 0]), true);
  assert.equal(gaMod.gaLopsided([0, 0, 0]), true);
});

test("ga-legislature-audit.json verifies 100% voting-eligible active GA roster (54 Senate + 176 House) and allTalliesVerified", () => {
  assert.equal(gaAudit.state, "GA");
  assert.equal(gaAudit.allTalliesVerified, true);
  assert.deepEqual(gaAudit.unrecognizedNames, []);
  assert.deepEqual(gaAudit.ambiguousNames, []);
  assert.equal(gaAudit.counts.curatedBills, 32);
  assert.equal(gaAudit.counts.countingRolls, 56);
  assert.equal(gaAudit.counts.senateRolls, 26);
  assert.equal(gaAudit.counts.houseRolls, 30);
  assert.equal(gaAudit.counts.lopsidedRollsSkipped, 8);
  assert.equal(gaAudit.counts.activeSenateRoster, 54);
  assert.equal(gaAudit.counts.matchedActiveSenators, 54);
  assert.equal(gaAudit.counts.activeHouseRoster, 176);
  assert.equal(gaAudit.counts.matchedActiveHouse, 176);
  assert.deepEqual(gaAudit.unmatchedActiveRoster, { senate: [], house: [] });
  assert.ok(gaAudit.rollVerification.every((r) => r.verified === true));
});

test("gaCountingRolls returns all 56 counting floor roll calls and every voter ID is an active GA legislator", () => {
  const counting = gaMod.gaCountingRolls(gaVotes, gaBills);
  assert.equal(counting.size, 56);
  for (const [idx] of counting) {
    const r = gaVotes.rolls[idx];
    assert.equal(gaMod.gaLopsided(r.t), false);
    for (const pid of Object.keys(r.v)) {
      assert.ok(ACTIVE_GA_IDS.has(pid), "non-active GA voter ID in roll: " + pid);
    }
  }
});

test("landmark 2025-2026 Georgia enacted acts carry expected canonical issue mappings", () => {
  const byBill = new Map(gaBills.bills.map((b) => [b.bill, b]));
  assert.equal(byBill.get("HB111").issues[0].issueKey, "lower_taxes");
  assert.equal(byBill.get("HB268").issues[0].issueKey, "school_safety");
  assert.equal(byBill.get("HB328").issues[0].issueKey, "school_choice");
  assert.equal(byBill.get("HB358").issues[0].issueKey, "foreign_farmland_ownership");
  assert.equal(byBill.get("HB1247").issues[0].issueKey, "gov_regulation");
  assert.equal(byBill.get("HB1247").issues[0].supportMeaning, "yea_opposes");
  assert.equal(byBill.get("SB1").issues[0].issueKey, "trans_athletes");
  assert.equal(byBill.get("SB36").issues[0].issueKey, "religious_liberty");
  assert.equal(byBill.get("SB68").issues[0].issueKey, "econ_growth");
  assert.equal(byBill.get("SB144").issues[0].issueKey, "public_health_vs_chemical_liability");
  assert.equal(byBill.get("SB144").issues[0].supportMeaning, "yea_opposes");
  assert.equal(byBill.get("SB220").issues[0].issueKey, "cannabis_reform");
});

test("gaStateRecordFrom builds accurate StateRecord for GA Senate and House leaders", () => {
  const walkerRec = gaMod.gaStateRecordFrom(gaVotes, gaBills, "larry_walker_ga");
  assert.ok(walkerRec && walkerRec.total >= 20, "expected Larry Walker III to have >= 20 Senate votes");
  assert.equal(walkerRec.state, "GA");
  assert.equal(walkerRec.stateName, "Georgia");
  assert.equal(walkerRec.label, "State record (Georgia General Assembly)");
  assert.equal(walkerRec.votes[0].chamber, "senate");
  assert.equal(walkerRec.votes[0].chamberLabel, "Georgia Senate");

  const jonesRec = gaMod.gaStateRecordFrom(gaVotes, gaBills, "harold_jones_ga");
  assert.ok(jonesRec && jonesRec.total >= 20, "expected Harold Jones II to have >= 20 Senate votes");

  const stricklandRec = gaMod.gaStateRecordFrom(gaVotes, gaBills, "brian_strickland");
  assert.ok(stricklandRec && stricklandRec.total >= 20, "expected Brian Strickland to have >= 20 Senate votes");

  const adesanyaRec = gaMod.gaStateRecordFrom(gaVotes, gaBills, "adesanya_ga");
  assert.ok(adesanyaRec && adesanyaRec.total >= 20, "expected Rep. Solomon Adesanya to have >= 20 House votes");
  assert.equal(adesanyaRec.votes[0].chamber, "house");
  assert.equal(adesanyaRec.votes[0].chamberLabel, "Georgia House");

  const gainesRec = gaMod.gaStateRecordFrom(gaVotes, gaBills, "houston_gaines");
  assert.ok(gainesRec && gainesRec.total >= 20, "expected Houston Gaines to have >= 20 House votes");
});

test("gaAttachStateRecordFrom builds full StateVotesPage for GA legislator and leaves non-GA untouched", () => {
  const page = gaMod.gaAttachStateRecordFrom(gaVotes, gaBills, null, "larry_walker_ga", { page: 1, pageSize: 20 });
  assert.ok(page && page.stateRecord);
  assert.equal(page.kind, "state-legislature-votes");
  assert.equal(page.total, page.stateRecord.total);
  assert.equal(page.items.length, 20);
  assert.equal(page.hasMore, true);
  assert.equal(page.items[0].state, "GA");
  assert.equal(page.items[0].chamberLabel, "Georgia Senate");
  assert.equal(page.items[0].counted, true);
  assert.ok(page.items[0].countsToward.length >= 1);

  const untouched = { kind: "other", total: 0, items: [] };
  assert.strictEqual(gaMod.gaAttachStateRecordFrom(gaVotes, gaBills, untouched, "non_ga_rep", { page: 1, pageSize: 20 }), untouched);
});

console.log("\nPassed " + pass + "/" + pass + " Georgia General Assembly voting record tests.");
