#!/usr/bin/env node
/**
 * Tests for the West Virginia State record:
 *  - Roster completeness (134 sitting WV legislators: 34 Senate + 100 House of Delegates)
 *  - db/vr-west-virginia-bills.json schema, canonical issue keys, ZERO weights/levels/primary labels
 *  - db/wv-legislature-votes.json tally consistency & departed member isolation (0 leakage)
 *  - db/wv-legislature-audit.json 30/30 Tier 2 audit (15 House + 15 Senate, >=90% match, passed: true)
 *  - netlify/lib/wv-legislature-votes.ts runtime (wvMappingOk, wvCountingRolls, wvAttachStateRecord)
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-west-virginia-bills.json"), "utf8"));
const votes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/wv-legislature-votes.json"), "utf8"));
const audit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/wv-legislature-audit.json"), "utf8"));
const issueKeys = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, "db/issue-keys.json"), "utf8")).keys);
const rosterSrc = fs.readFileSync(path.join(ROOT, "roster-seats/west-virginia.js"), "utf8");
const rosterRows = JSON.parse(rosterSrc.match(/var rows = ({[\s\S]*?});/)[1]);

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ok  " + name);
}

console.log("West Virginia State record tests:");

test("roster-seats/west-virginia.js has 34 Senators and 100 House Delegates (134 sitting)", () => {
  const sen = Object.entries(rosterRows).filter(([, r]) => r.office === "West Virginia State Senator");
  const del = Object.entries(rosterRows).filter(([, r]) => r.office === "West Virginia State House Delegate");
  assert.equal(sen.length, 34);
  assert.equal(del.length, 100);
  assert.ok(rosterRows.randy_smith && rosterRows.randy_smith.district === "District 14");
  assert.ok(rosterRows.hanshaw_wv && rosterRows.hanshaw_wv.district === "District 62");
  assert.ok(rosterRows.barnhart_wv && rosterRows.barnhart_wv.district === "District 3");
  assert.ok(rosterRows.kelly_wv && rosterRows.kelly_wv.district === "District 9");
});

test("db/vr-west-virginia-bills.json has 35-50 bills, documented _refused, canonical keys, and ZERO weights", () => {
  assert.ok(bills.bills.length >= 35 && bills.bills.length <= 50, "expected 35-50 bills, got " + bills.bills.length);
  assert.ok(Array.isArray(bills._refused) && bills._refused.length >= 8, "expected >= 8 _refused");
  const allowedFields = new Set(["issueKey", "supportMeaning", "rationale"]);
  const seenBills = new Set();
  for (const b of bills.bills) {
    assert.ok(!seenBills.has(b.bill), "duplicate bill: " + b.bill);
    seenBills.add(b.bill);
    assert.ok(/^https:\/\/(?:www\.)?wvlegislature\.gov\//.test(b.sourceUrl), "non-wvlegislature URL: " + b.sourceUrl);
    assert.ok(Array.isArray(b.issues) && b.issues.length > 0);
    for (const iss of b.issues) {
      for (const k of Object.keys(iss)) {
        assert.ok(allowedFields.has(k), "disallowed field on issue (no weights/levels/primary): " + k);
      }
      assert.ok(issueKeys.has(iss.issueKey), "non-canonical issueKey: " + iss.issueKey);
      assert.ok(iss.supportMeaning === "yea_supports" || iss.supportMeaning === "yea_opposes");
      assert.ok(typeof iss.rationale === "string" && iss.rationale.trim().length >= 20);
    }
  }
});

test("db/wv-legislature-votes.json matches tallies, has valid pids, and isolates departed members", () => {
  assert.equal(votes.jurisdiction, "WV");
  assert.ok(votes.rolls.length >= 60, "expected >= 60 official rolls");
  const allPids = new Set(Object.keys(rosterRows));
  for (const r of votes.rolls) {
    assert.ok(r.c === "H" || r.c === "S");
    assert.ok(/^202[56]-\d{2}-\d{2}$/.test(r.d), "invalid roll date: " + r.d);
    assert.ok(/^https:\/\/(?:www\.)?wvlegislature\.gov\//.test(r.u));
    const matched = Object.keys(r.v).length;
    const dep = (r.departed || []).length;
    const tallySum = r.t[0] + r.t[1] + r.t[2];
    assert.equal(matched + dep, tallySum, "tally sum mismatch on " + r.b + " " + r.c);
    for (const pid of Object.keys(r.v)) {
      assert.ok(allPids.has(pid), "unknown pid in votes: " + pid);
    }
    // Post-session appointees must NEVER receive departed members' votes
    assert.equal(r.v.stack_wv, undefined, "Flanigan votes must not leak to stack_wv");
    assert.equal(r.v.bennett_wv, undefined, "Kump votes must not leak to bennett_wv");
    assert.equal(r.v.holley_wv, undefined, "Linville votes must not leak to holley_wv");
    assert.equal(r.v.vest_wv, undefined, "Pritt votes must not leak to vest_wv");
    // 2025 David Kelly (HD 8) must NEVER leak to 2026 Betsy Kelly (HD 9, kelly_wv)
    if (r.d.startsWith("2025-")) {
      assert.equal(r.v.kelly_wv, undefined, "2025 David Kelly vote leaked to kelly_wv on " + r.b);
    }
  }
});

test("db/wv-legislature-audit.json passes 30/30 Tier 2 audit (15 H + 15 S, >=90% match)", () => {
  assert.equal(audit.jurisdiction, "WV");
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

const tmpOut = path.join(os.tmpdir(), "wv-lib-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/wv-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const mod = await import(pathToFileURL(tmpOut).href);

test("wvMappingOk rejects weights, primary labels, and non-wvlegislature.gov URLs", () => {
  assert.equal(mod.wvMappingOk(bills.bills[0]), true);
  assert.equal(mod.wvMappingOk({
    ...bills.bills[0],
    issues: [{ ...bills.bills[0].issues[0], weight: 2 }]
  }), false);
  assert.equal(mod.wvMappingOk({
    ...bills.bills[0],
    issues: [{ ...bills.bills[0].issues[0], isPrimary: true }]
  }), false);
  assert.equal(mod.wvMappingOk({
    ...bills.bills[0],
    sourceUrl: "https://example.com/bill"
  }), false);
});

test("wvAttachStateRecord attaches State record for WV Senators, Delegates, and mid-session transitions", () => {
  for (const pid of ["randy_smith", "azinger_wv", "mike_woelfel", "hanshaw_wv", "akers_wv", "hornbuckle_wv"]) {
    const page = mod.wvAttachStateRecord(null, pid, { page: 1, pageSize: 50 });
    assert.ok(page && page.stateRecord, "expected stateRecord for " + pid);
    assert.equal(page.stateRecord.state, "WV");
    assert.equal(page.stateRecord.label, "State record (West Virginia Legislature)");
    assert.ok(page.stateRecord.votes.length >= 15, "expected >=15 counting votes for " + pid + ", got " + page.stateRecord.votes.length);
    for (const v of page.stateRecord.votes) {
      assert.ok(v.position === "yea" || v.position === "nay");
      assert.ok(/^https:\/\/(?:www\.)?wvlegislature\.gov\//.test(v.sourceUrl));
      assert.ok(v.issues.length > 0);
    }
  }
  // Trenton Barnhart (barnhart_wv) served House in 2025 and Senate in 2026
  const barnhart = mod.wvAttachStateRecord(null, "barnhart_wv", { page: 1, pageSize: 50 });
  assert.ok(barnhart && barnhart.stateRecord);
  assert.ok(barnhart.stateRecord.votes.some(v => v.chamber === "house" && v.date.startsWith("2025-")), "expected 2025 House votes for barnhart_wv");
  assert.ok(barnhart.stateRecord.votes.some(v => v.chamber === "senate" && v.date.startsWith("2026-")), "expected 2026 Senate votes for barnhart_wv");

  // Betsy Kelly (kelly_wv) sworn in Feb 19, 2026 -> ONLY 2026 votes, zero 2025 David Kelly votes
  const kelly = mod.wvAttachStateRecord(null, "kelly_wv", { page: 1, pageSize: 50 });
  assert.ok(kelly && kelly.stateRecord && kelly.stateRecord.votes.length > 0);
  assert.ok(kelly.stateRecord.votes.every(v => v.date.startsWith("2026-")), "kelly_wv must only have votes in 2026 (zero 2025 David Kelly leakage)");

  // Post-session appointees with no 2025–2026 votes return null unchanged
  for (const pid of ["stack_wv", "bennett_wv", "holley_wv", "vest_wv"]) {
    assert.equal(mod.wvAttachStateRecord(null, pid, { page: 1, pageSize: 50 }), null);
  }
});

console.log("\nAll " + pass + " West Virginia State record tests passed.");

fs.rmSync(tmpOut, { force: true });
