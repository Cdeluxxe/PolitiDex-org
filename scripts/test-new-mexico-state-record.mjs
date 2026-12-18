#!/usr/bin/env node
/**
 * Tests for the New Mexico State record:
 *  - Roster completeness (111 sitting NM legislators: 42 Senate + 69 House; HD 64 vacant)
 *  - db/vr-new-mexico-bills.json schema, canonical issue keys, ZERO weights/levels/primary labels
 *  - db/nm-legislature-votes.json tally consistency & departed member isolation (0 leakage)
 *  - db/nm-legislature-audit.json 30/30 Tier 2 audit (15 House + 15 Senate, >=90% match, passed: true)
 *  - netlify/lib/nm-legislature-votes.ts runtime (nmMappingOk, nmCountingRolls, nmAttachStateRecord)
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-new-mexico-bills.json"), "utf8"));
const votes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/nm-legislature-votes.json"), "utf8"));
const audit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/nm-legislature-audit.json"), "utf8"));
const issueKeys = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, "db/issue-keys.json"), "utf8")).keys);
const rosterSrc = fs.readFileSync(path.join(ROOT, "roster-seats/new-mexico.js"), "utf8");
const rosterRows = JSON.parse(rosterSrc.match(/var rows = (\{[\s\S]*?\});/)[1]);

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ok  " + name);
}

console.log("New Mexico State record tests:");

test("roster-seats/new-mexico.js has 42 Senators and 69 sitting Representatives (HD 64 vacant)", () => {
  const sen = Object.entries(rosterRows).filter(([, r]) => r.office === "New Mexico State Senator");
  const rep = Object.entries(rosterRows).filter(([, r]) => r.office === "New Mexico State Representative");
  assert.equal(sen.length, 42);
  assert.equal(rep.length, 69);
  assert.ok(rosterRows.lori_martinez_nm && rosterRows.lori_martinez_nm.district === "District 37");
  assert.ok(rosterRows.yolanda_jaramillo_nm && rosterRows.yolanda_jaramillo_nm.district === "District 41");
  assert.ok(rosterRows.zamora_nm && rosterRows.zamora_nm.district === "District 63");
  assert.equal(rep.some(([, r]) => r.district === "District 64"), false, "HD 64 should remain vacant");
});

test("db/vr-new-mexico-bills.json has 35-50 bills, documented _refused, canonical keys, and ZERO weights", () => {
  assert.ok(bills.bills.length >= 35 && bills.bills.length <= 50, "expected 35-50 mapped bills, got " + bills.bills.length);
  assert.ok(Array.isArray(bills._refused) && bills._refused.length >= 5, "expected documented _refused bills");
  const allowedFields = new Set(["issueKey", "supportMeaning", "rationale"]);
  const seenBills = new Set();
  for (const b of bills.bills) {
    assert.ok(/^(HB|SB|HJR|SJR)\s+\d+$/.test(b.bill), "bad bill ref: " + b.bill);
    assert.ok(!seenBills.has(b.bill), "duplicate bill: " + b.bill);
    seenBills.add(b.bill);
    assert.ok(/^https:\/\/(?:www\.)?nmlegis\.gov\//.test(b.sourceUrl), "sourceUrl must be nmlegis.gov: " + b.sourceUrl);
    assert.ok(Array.isArray(b.issues) && b.issues.length > 0, "bill needs issues: " + b.bill);
    for (const iss of b.issues) {
      for (const k of Object.keys(iss)) {
        assert.ok(allowedFields.has(k), "disallowed field (no weights/levels/primary): " + k + " on " + b.bill);
      }
      assert.ok(issueKeys.has(iss.issueKey), "non-canonical issueKey: " + iss.issueKey);
      assert.ok(iss.supportMeaning === "yea_supports" || iss.supportMeaning === "yea_opposes");
      assert.ok(typeof iss.rationale === "string" && iss.rationale.trim().length >= 20);
    }
  }
});

test("db/nm-legislature-votes.json matches tallies, has valid pids, and isolates departed members", () => {
  assert.equal(votes.jurisdiction, "NM");
  assert.ok(votes.rolls.length >= 60, "expected >= 60 official rolls");
  const allPids = new Set(Object.keys(rosterRows));
  for (const r of votes.rolls) {
    assert.ok(r.c === "H" || r.c === "S");
    assert.ok(/^https:\/\/(?:www\.)?nmlegis\.gov\//.test(r.u));
    const matched = Object.keys(r.v).length;
    const dep = (r.departed || []).length;
    const tallySum = r.t[0] + r.t[1] + r.t[2];
    assert.equal(matched + dep, tallySum, "tally sum mismatch on " + r.b + " " + r.c);
    for (const pid of Object.keys(r.v)) {
      assert.ok(allPids.has(pid), "unknown pid in votes: " + pid);
    }
    // Departed members must NEVER leak to post-session appointees Lori Martinez (HD 37) or Yolanda Jaramillo (HD 41)
    assert.equal(r.v.lori_martinez_nm, undefined, "Ferrary votes must not leak to lori_martinez_nm");
    assert.equal(r.v.yolanda_jaramillo_nm, undefined, "Herrera votes must not leak to yolanda_jaramillo_nm");
  }
});

test("db/nm-legislature-audit.json passes 30/30 Tier 2 audit (15 H + 15 S, >=90% match)", () => {
  assert.equal(audit.jurisdiction, "NM");
  assert.equal(audit.tier2Criteria.sampleSize, 30);
  assert.equal(audit.tier2Criteria.houseSampleSize, 15);
  assert.equal(audit.tier2Criteria.senateSampleSize, 15);
  assert.equal(audit.tier2Criteria.finalPassageOnly, true);
  assert.equal(audit.tier2Criteria.tallyExactMatches, "30/30");
  assert.ok(audit.tier2Criteria.rosterMatchRatePct >= 90);
  assert.equal(audit.tier2Criteria.passed, true);
  assert.equal(audit.summary.unrecognizedRows, 0);
  assert.equal(audit.sample.length, 30);
});

const tmpOut = path.join(os.tmpdir(), "nm-lib-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/nm-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const mod = await import(pathToFileURL(tmpOut).href);

test("nmMappingOk rejects weights, primary labels, and non-nmlegis.gov URLs", () => {
  assert.equal(mod.nmMappingOk(bills.bills[0]), true);
  assert.equal(mod.nmMappingOk({
    ...bills.bills[0],
    issues: [{ ...bills.bills[0].issues[0], weight: 2 }]
  }), false);
  assert.equal(mod.nmMappingOk({
    ...bills.bills[0],
    issues: [{ ...bills.bills[0].issues[0], isPrimary: true }]
  }), false);
  assert.equal(mod.nmMappingOk({
    ...bills.bills[0],
    sourceUrl: "https://example.com/bill"
  }), false);
});

test("nmAttachStateRecord attaches State record for NM Senators and Representatives", () => {
  for (const pid of ["peter_wirth", "mimi_stewart", "javier_martinez_nm", "zamora_nm"]) {
    const page = mod.nmAttachStateRecord(null, pid, { page: 1, pageSize: 50 });
    assert.ok(page && page.stateRecord, "expected stateRecord for " + pid);
    assert.equal(page.stateRecord.state, "NM");
    assert.equal(page.stateRecord.label, "State record (New Mexico Legislature)");
    assert.ok(page.stateRecord.votes.length >= 25, "expected >=25 counting votes for " + pid + ", got " + page.stateRecord.votes.length);
    for (const v of page.stateRecord.votes) {
      assert.ok(v.position === "yea" || v.position === "nay");
      assert.ok(/^https:\/\/(?:www\.)?nmlegis\.gov\//.test(v.sourceUrl));
      assert.ok(v.issues.length > 0);
    }
  }
  // Post-session appointees with no Feb 2026 votes return null unchanged
  assert.equal(mod.nmAttachStateRecord(null, "lori_martinez_nm", { page: 1, pageSize: 50 }), null);
  assert.equal(mod.nmAttachStateRecord(null, "yolanda_jaramillo_nm", { page: 1, pageSize: 50 }), null);
});

console.log("\nAll " + pass + " New Mexico State record tests passed.");

fs.rmSync(tmpOut, { force: true });
