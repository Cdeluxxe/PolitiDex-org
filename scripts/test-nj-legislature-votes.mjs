#!/usr/bin/env node
// Sequential test suite for State 26: New Jersey Legislature voting record
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ✓ " + name);
}

const njBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-new-jersey-bills.json"), "utf8"));
const njVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/nj-legislature-votes.json"), "utf8"));
const njAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/nj-legislature-audit.json"), "utf8"));
const issueMapSrc = fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8");
const canonicalKeys = new Set([...issueMapSrc.matchAll(/^\s{2,6}([a-z][a-z0-9_]{1,47})\s*:\s*\{/gm)].map((m) => m[1]));

const tmpOut = path.join(os.tmpdir(), "nj-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/nj-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const njMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

console.log("New Jersey Legislature (State 26) voting record tests:");

test("db/vr-new-jersey-bills.json has >= 45 enacted bills, ZERO bill weights, and canonical issue keys", () => {
  assert.ok(Array.isArray(njBills.bills) && njBills.bills.length >= 45);
  const seen = new Set();
  const keys = new Set();
  for (const b of njBills.bills) {
    const sk = (b.session || "") + "|" + b.bill;
    assert.ok(!seen.has(sk), "Duplicate bill: " + sk);
    seen.add(sk);
    assert.equal(njMod.njMappingOk(b), true, "Mapping failed njMappingOk: " + sk);
    for (const iss of b.issues) {
      assert.deepEqual(Object.keys(iss).sort(), ["issueKey", "rationale", "supportMeaning"]);
      assert.ok(canonicalKeys.has(iss.issueKey), "Non-canonical issueKey: " + iss.issueKey);
      assert.equal("weight" in iss, false);
      assert.equal("weightLevel" in iss, false);
      assert.equal("isPrimary" in iss, false);
      assert.equal("primary" in iss, false);
      keys.add(iss.issueKey);
    }
  }
  assert.ok(keys.size >= 30, "Expected >= 30 canonical issue keys, got " + keys.size);
});

test("njMappingOk rejects extra fields (weights) and non-official URLs", () => {
  const sample = structuredClone(njBills.bills[0]);
  assert.equal(njMod.njMappingOk(sample), true);
  sample.issues[0].weight = 2;
  assert.equal(njMod.njMappingOk(sample), false);
  const badUrl = structuredClone(njBills.bills[0]);
  badUrl.sourceUrl = "https://example.com/bill/A1715";
  assert.equal(njMod.njMappingOk(badUrl), false);
});

test("db/nj-legislature-audit.json has allTalliesVerified=true, 0 unrecognized names, and 100% active NJ Senate coverage", () => {
  assert.equal(njAudit.allTalliesVerified, true);
  assert.deepEqual(njAudit.unrecognizedNames, []);
  assert.equal(njAudit.counts.activeSenateRoster, 39);
  assert.equal(njAudit.counts.matchedActiveSenators, 39);
  assert.deepEqual(njAudit.unmatchedActiveRoster.senate, []);
  assert.ok(njAudit.counts.countingRolls === njBills.bills.length * 2, "Expected both Senate and Assembly rolls for every bill");
});

test("njCountingRolls returns all non-lopsided rolls and skips lopsided rolls (<10%)", () => {
  const counting = njMod.njCountingRolls(njVotes, njBills);
  assert.equal(counting.size, njVotes.rolls.length);
  for (const [idx] of counting) {
    const t = njVotes.rolls[idx].t;
    assert.equal(njMod.njLopsided(t), false, "Lopsided roll leaked into counting: " + njVotes.rolls[idx].b);
    assert.equal(njVotes.rolls[idx].c === "S" ? t[0] + t[1] + t[2] === 40 : t[0] + t[1] + t[2] === 80, true, "Unexpected chamber seat count on " + njVotes.rolls[idx].b);
  }
  assert.equal(njMod.njLopsided([38, 2, 0]), true);
  assert.equal(njMod.njLopsided([36, 4, 0]), false);
});

test("njStateRecordFrom returns verified votes for active NJ State Senators (including Scutari, Ruiz, Bucco)", () => {
  for (const id of ["nicholas_scutari", "teresa_ruiz", "anthony_bucco", "amato_nj", "zwicker_nj"]) {
    const rec = njMod.njStateRecordFrom(njVotes, njBills, id);
    assert.ok(rec, "Missing state record for " + id);
    assert.equal(rec.state, "NJ");
    assert.equal(rec.stateName, "New Jersey");
    assert.equal(rec.label, "State record (New Jersey Legislature)");
    assert.ok(rec.total >= 35, "Expected >= 35 votes for " + id + ", got " + rec.total);
    for (const v of rec.votes) {
      assert.equal(v.chamberLabel, "New Jersey Senate");
      assert.ok(v.position === "yea" || v.position === "nay");
      assert.ok(/^https:\/\/www\.njleg\.state\.nj\.us\/bill-search\//.test(v.sourceUrl));
    }
  }
  assert.equal(njMod.njStateRecordFrom(njVotes, njBills, "not_a_nj_legislator"), null);
});

test("Directional polarity checks on key NJ laws (A4071, A3446, S2930, A4702)", () => {
  const byBill = new Map(njBills.bills.map((b) => [b.bill, b]));
  assert.equal(byBill.get("A4071").issues[0].issueKey, "sanctuary_cities");
  assert.equal(byBill.get("A4071").issues[0].supportMeaning, "yea_opposes");
  assert.equal(byBill.get("A3446").issues[0].issueKey, "school_library_books");
  assert.equal(byBill.get("A3446").issues[0].supportMeaning, "yea_opposes");
  assert.equal(byBill.get("S2930").issues[0].issueKey, "gov_transparency");
  assert.equal(byBill.get("S2930").issues[0].supportMeaning, "yea_opposes");
  assert.equal(byBill.get("A4702").issues.find((x) => x.issueKey === "ev_mandates").supportMeaning, "yea_opposes");
});

test("njAttachStateRecordFrom builds full StateVotesPage for NJ legislator and leaves non-NJ untouched", () => {
  const page = njMod.njAttachStateRecordFrom(njVotes, njBills, null, "teresa_ruiz", { page: 1, pageSize: 20 });
  assert.ok(page && page.stateRecord);
  assert.equal(page.kind, "state-legislature-votes");
  assert.equal(page.total, page.stateRecord.total);
  assert.equal(page.items.length, 20);
  assert.equal(page.hasMore, true);
  assert.equal(page.items[0].state, "NJ");
  assert.equal(page.items[0].counted, true);
  assert.ok(page.items[0].countsToward.length >= 1);

  const untouched = { kind: "other", total: 0, items: [] };
  assert.strictEqual(njMod.njAttachStateRecordFrom(njVotes, njBills, untouched, "non_nj_rep", { page: 1, pageSize: 20 }), untouched);
});

console.log("\nPassed " + pass + "/" + pass + " New Jersey Legislature voting record tests.");
