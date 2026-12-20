#!/usr/bin/env node
// Sequential test suite for State 33: Washington State Legislature voting record
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const waBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-washington-bills.json"), "utf8"));
const waVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/wa-legislature-votes.json"), "utf8"));
const waAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/wa-legislature-audit.json"), "utf8"));

const imapSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8"), imapSb);
const CANONICAL_ISSUES = new Set(Object.keys(imapSb.window.ISSUE_MAP || {}));

const cmpSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), cmpSb);
const ACTIVE_WA_IDS = new Set(
  Object.entries(cmpSb.window.CMP_DATA || {})
    .filter(([, v]) =>
      v &&
      v.state === "Washington" &&
      !v.former &&
      v.status !== "former" &&
      /^(Washington State Senator|Washington State Representative|State House Speaker)$/i.test(v.office || "")
    )
    .map(([id]) => id)
);

const tmpOut = path.join(os.tmpdir(), "wa-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/wa-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const waMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ✓ " + name);
}

console.log("Testing Washington State Legislature voting record (State 33)...");

test("vr-washington-bills.json has 34 curated enacted 2025-2026 acts with zero bill weights and canonical issue keys", () => {
  assert.equal(waBills.state, "WA");
  assert.equal(waBills.stateName, "Washington");
  assert.equal(waBills.legislature, "Washington State Legislature");
  assert.equal(waBills.bills.length, 34);

  const forbidden = new Set(["weight", "weightLevel", "isPrimary", "primary"]);
  const seenBills = new Set();
  const seenIssues = new Set();
  for (const b of waBills.bills) {
    assert.ok(waMod.waMappingOk(b), "waMappingOk failed for " + b.bill);
    assert.ok(!seenBills.has(b.bill), "duplicate bill " + b.bill);
    seenBills.add(b.bill);
    for (const k of Object.keys(b)) assert.ok(!forbidden.has(k), "forbidden bill field " + k);
    for (const iss of b.issues) {
      assert.deepEqual(Object.keys(iss).sort(), ["issueKey", "rationale", "supportMeaning"]);
      assert.ok(CANONICAL_ISSUES.has(iss.issueKey), "non-canonical issueKey in ISSUE_MAP: " + iss.issueKey);
      seenIssues.add(iss.issueKey);
    }
  }
  assert.ok(seenIssues.size >= 35, "expected >= 35 canonical issue keys, got " + seenIssues.size);
});

test("waMappingOk rejects non-official URLs and extra issue fields (including weights)", () => {
  const sample = structuredClone(waBills.bills[0]);
  assert.equal(waMod.waMappingOk(sample), true);
  assert.equal(waMod.waMappingOk({ ...sample, sourceUrl: "https://example.com/HB1052" }), false);
  assert.equal(waMod.waMappingOk({ ...sample, issues: [{ ...sample.issues[0], weight: 2 }] }), false);
  assert.equal(waMod.waMappingOk({ ...sample, issues: [{ ...sample.issues[0], isPrimary: true }] }), false);
});

test("waLopsided enforces strict 10% minority threshold", () => {
  assert.equal(waMod.waLopsided([91, 9, 0]), true);
  assert.equal(waMod.waLopsided([90, 10, 0]), false);
  assert.equal(waMod.waLopsided([29, 19, 1]), false);
  assert.equal(waMod.waLopsided([49, 0, 0]), true);
  assert.equal(waMod.waLopsided([0, 0, 0]), true);
});

test("wa-legislature-audit.json verifies 100% active profiled WA roster (48 Senate + 8 House) and allTalliesVerified", () => {
  assert.equal(waAudit.state, "WA");
  assert.equal(waAudit.allTalliesVerified, true);
  assert.deepEqual(waAudit.unrecognizedNames, []);
  assert.deepEqual(waAudit.ambiguousNames, []);
  assert.equal(waAudit.counts.curatedBills, 34);
  assert.equal(waAudit.counts.countingRolls, 68);
  assert.equal(waAudit.counts.senateRolls, 34);
  assert.equal(waAudit.counts.houseRolls, 34);
  assert.equal(waAudit.counts.lopsidedRollsSkipped, 0);
  assert.equal(waAudit.counts.activeSenateRoster, 48);
  assert.equal(waAudit.counts.matchedActiveSenators, 48);
  assert.equal(waAudit.counts.activeHouseRoster, 8);
  assert.equal(waAudit.counts.matchedActiveHouse, 8);
  assert.deepEqual(waAudit.unmatchedActiveRoster, { senate: [], house: [] });
  assert.ok(waAudit.rollVerification.every((r) => r.verified === true));
});

test("waCountingRolls returns all 68 counting floor roll calls and every voter ID is an active WA legislator", () => {
  const counting = waMod.waCountingRolls(waVotes, waBills);
  assert.equal(counting.size, 68);
  for (const [idx] of counting) {
    const r = waVotes.rolls[idx];
    assert.equal(waMod.waLopsided(r.t), false);
    for (const pid of Object.keys(r.v)) {
      assert.ok(ACTIVE_WA_IDS.has(pid), "non-active WA voter ID in roll: " + pid);
    }
  }
});

test("landmark 2025-2026 Washington enacted acts carry expected canonical issue mappings", () => {
  const byBill = new Map(waBills.bills.map((b) => [b.bill, b]));
  assert.equal(byBill.get("HB 1163").issues[0].issueKey, "gun_safety");
  assert.equal(byBill.get("HB 1163").issues[1].issueKey, "gun_rights");
  assert.equal(byBill.get("HB 1163").issues[1].supportMeaning, "yea_opposes");
  assert.equal(byBill.get("HB 1217").issues[0].issueKey, "housing_support");
  assert.equal(byBill.get("HB 1213").issues[0].issueKey, "paid_leave");
  assert.equal(byBill.get("HB 1155").issues[0].issueKey, "noncompete_agreements");
  assert.equal(byBill.get("HB 1232").issues[0].issueKey, "private_prisons");
  assert.equal(byBill.get("HB 1232").issues[0].supportMeaning, "yea_opposes");
  assert.equal(byBill.get("HB 1440").issues[0].issueKey, "civil_asset_forfeiture");
  assert.equal(byBill.get("HB 1440").issues[0].supportMeaning, "yea_opposes");
  assert.equal(byBill.get("HB 2225").issues[0].issueKey, "ai_regulation");
  assert.equal(byBill.get("SB 5041").issues[0].issueKey, "union_rights");
  assert.equal(byBill.get("SB 5917").issues[0].issueKey, "mifepristone");
  assert.equal(byBill.get("SB 6231").issues[0].issueKey, "datacenter_growth");
  assert.equal(byBill.get("SB 6231").issues[0].supportMeaning, "yea_opposes");
  assert.equal(byBill.get("SB 6346").issues[0].issueKey, "wealth_inequality_tax_fairness");
  assert.equal(byBill.get("SB 6346").issues[1].issueKey, "lower_taxes");
  assert.equal(byBill.get("SB 6346").issues[1].supportMeaning, "yea_opposes");
});

test("waStateRecordFrom builds accurate StateRecord for WA Senate and House leaders", () => {
  const pedersenRec = waMod.waStateRecordFrom(waVotes, waBills, "jamie_pedersen");
  assert.ok(pedersenRec && pedersenRec.total >= 30, "expected Sen. Majority Leader Jamie Pedersen to have >= 30 Senate votes");
  assert.equal(pedersenRec.state, "WA");
  assert.equal(pedersenRec.stateName, "Washington");
  assert.equal(pedersenRec.label, "State record (Washington State Legislature)");
  assert.equal(pedersenRec.votes[0].chamber, "senate");
  assert.equal(pedersenRec.votes[0].chamberLabel, "Washington Senate");

  const jinkinsRec = waMod.waStateRecordFrom(waVotes, waBills, "laurie_jinkins");
  assert.ok(jinkinsRec && jinkinsRec.total >= 30, "expected Speaker Laurie Jinkins to have >= 30 House votes");
  assert.equal(jinkinsRec.votes[0].chamber, "house");
  assert.equal(jinkinsRec.votes[0].chamberLabel, "Washington House");

  const shaversRec = waMod.waStateRecordFrom(waVotes, waBills, "shavers_wa");
  assert.ok(shaversRec && shaversRec.total >= 30, "expected Rep. Clyde Shavers to have >= 30 House votes");
});

test("waAttachStateRecordFrom builds full StateVotesPage for WA legislator and leaves non-WA untouched", () => {
  const page = waMod.waAttachStateRecordFrom(waVotes, waBills, null, "jamie_pedersen", { page: 1, pageSize: 20 });
  assert.ok(page && page.stateRecord);
  assert.equal(page.kind, "state-legislature-votes");
  assert.equal(page.total, page.stateRecord.total);
  assert.equal(page.items.length, 20);
  assert.equal(page.hasMore, true);
  assert.equal(page.items[0].state, "WA");
  assert.equal(page.items[0].chamberLabel, "Washington Senate");
  assert.equal(page.items[0].counted, true);
  assert.ok(page.items[0].countsToward.length >= 1);

  const untouched = { kind: "other", total: 0, items: [] };
  assert.strictEqual(waMod.waAttachStateRecordFrom(waVotes, waBills, untouched, "non_wa_rep", { page: 1, pageSize: 20 }), untouched);
});

console.log("\nPassed " + pass + "/" + pass + " Washington State Legislature voting record tests.");
