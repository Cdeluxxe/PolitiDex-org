#!/usr/bin/env node
// Sequential test suite for State 25: New Hampshire General Court voting record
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

const nhBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-new-hampshire-bills.json"), "utf8"));
const nhVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/nh-legislature-votes.json"), "utf8"));
const nhAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/nh-legislature-audit.json"), "utf8"));
const issueMapSrc = fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8");
const canonicalKeys = new Set([...issueMapSrc.matchAll(/^\s{2,6}([a-z][a-z0-9_]{1,47})\s*:\s*\{/gm)].map((m) => m[1]));

const tmpOut = path.join(os.tmpdir(), "nh-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/nh-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const nhMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

console.log("New Hampshire General Court (State 25) voting record tests:");

test("db/vr-new-hampshire-bills.json has >= 35 enacted bills, ZERO bill weights, and canonical issue keys", () => {
  assert.ok(Array.isArray(nhBills.bills) && nhBills.bills.length >= 35);
  const seen = new Set();
  for (const b of nhBills.bills) {
    assert.ok(!seen.has(b.bill), "Duplicate bill: " + b.bill);
    seen.add(b.bill);
    assert.equal(nhMod.nhMappingOk(b), true, "Mapping failed nhMappingOk: " + b.bill);
    for (const iss of b.issues) {
      assert.deepEqual(Object.keys(iss).sort(), ["issueKey", "rationale", "supportMeaning"]);
      assert.ok(canonicalKeys.has(iss.issueKey), "Non-canonical issueKey: " + iss.issueKey);
      assert.equal("weight" in iss, false);
      assert.equal("weightLevel" in iss, false);
      assert.equal("isPrimary" in iss, false);
      assert.equal("primary" in iss, false);
    }
  }
});

test("db/nh-legislature-audit.json verifies all tallies with 0 unrecognized names and 100% active NH roster match", () => {
  assert.equal(nhAudit.state, "NH");
  assert.equal(nhAudit.summary.allTalliesVerified, true);
  assert.equal(nhAudit.summary.unrecognizedNames, 0);
  assert.equal(nhAudit.summary.mappedBills, nhBills.bills.length);
  assert.equal(nhAudit.summary.totalRolls, nhVotes.rolls.length);
  assert.equal(nhAudit.rosterMatch.fullDatasetMatchRatePct, 100);
  assert.deepEqual(nhAudit.missingHouseRoster, []);
  assert.deepEqual(nhAudit.missingSenateRoster, []);
});

test("nhCountingRolls counts every non-lopsided roll and skips lopsided rolls", () => {
  const counting = nhMod.nhCountingRolls(nhVotes, nhBills);
  assert.equal(counting.size, nhAudit.summary.countingRolls);
  assert.equal(nhMod.nhLopsided([24, 0, 0]), true);
  assert.equal(nhMod.nhLopsided([23, 1, 0]), true);
  assert.equal(nhMod.nhLopsided([21, 3, 0]), false);
  assert.equal(nhMod.nhLopsided([16, 8, 0]), false);
});

test("nhStateRecordFrom returns verified NH state votes for all 3 active PolitiDex NH State Senators", () => {
  for (const id of ["sharon_carson", "regina_birdsell", "rebecca_perkins_kwoka"]) {
    const rec = nhMod.nhStateRecordFrom(nhVotes, nhBills, id);
    assert.ok(rec, "Expected NH StateRecord for " + id);
    assert.equal(rec.state, "NH");
    assert.equal(rec.stateName, "New Hampshire");
    assert.equal(rec.label, "State record (New Hampshire General Court)");
    assert.ok(rec.total >= 15, "Expected >= 15 Senate votes for " + id + ", got " + rec.total);
    assert.equal(rec.votes.length, rec.total);
    for (const v of rec.votes) {
      assert.equal(v.chamber, "senate");
      assert.equal(v.chamberLabel, "New Hampshire Senate");
      assert.ok(v.sourceUrl.startsWith("https://gc.nh.gov/"));
      assert.ok(v.issues.length >= 1);
    }
  }
  assert.equal(nhMod.nhStateRecordFrom(nhVotes, nhBills, "nonexistent_member_xyz"), null);
});

test("nhAttachStateRecord populates page for NH legislator and leaves non-NH legislator untouched", () => {
  const page = nhMod.nhAttachStateRecord(null, "sharon_carson", { page: 1, pageSize: 25 });
  assert.ok(page && page.stateRecord);
  assert.equal(page.stateRecord.state, "NH");
  assert.equal(page.total, page.stateRecord.total);
  assert.ok(page.items.length > 0);
  assert.equal(page.items[0].state, "NH");
  assert.equal(page.items[0].counted, true);

  const untouched = nhMod.nhAttachStateRecord(null, "not_in_nh", { page: 1, pageSize: 25 });
  assert.equal(untouched, null);
});

test("nhMappingOk rejects non-official URLs and any extra field / bill weight", () => {
  assert.equal(nhMod.nhMappingOk({
    bill: "HB 10",
    sourceUrl: "https://example.com/hb10",
    issues: [{ issueKey: "edu_parental", supportMeaning: "yea_supports", rationale: "Establishes a parental bill of rights in public schools." }],
  }), false);
  assert.equal(nhMod.nhMappingOk({
    bill: "HB 10",
    sourceUrl: "https://gc.nh.gov/bill_status/legacy/bs2016/bill_status.aspx?lsr=42&sy=2025&txtsessionyear=2025",
    issues: [{ issueKey: "edu_parental", supportMeaning: "yea_supports", rationale: "Establishes a parental bill of rights in public schools.", weight: 2 }],
  }), false);
});

test("netlify/functions/voting-record.mts imports and attaches nhAttachStateRecord", () => {
  const vr = fs.readFileSync(path.join(ROOT, "netlify/functions/voting-record.mts"), "utf8");
  assert.ok(vr.includes('import { nhAttachStateRecord } from "../lib/nh-legislature-votes.js";'));
  assert.ok(vr.includes("nhAttachStateRecord("));
});

console.log("\n" + pass + " passed, 0 failed");
