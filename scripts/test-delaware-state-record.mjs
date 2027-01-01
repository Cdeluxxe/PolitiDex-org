#!/usr/bin/env node
/**
 * Tests for the Delaware State Record (153rd General Assembly, 2025-2026):
 *  - roster-seats/delaware.js completeness (21 Senate + 41 House = 62 sitting seats)
 *  - db/vr-delaware-bills.json schema, canonical issue keys, ZERO weights/levels/primary labels
 *  - db/de-legislature-votes.json tally consistency & departed member isolation (0 leakage)
 *  - db/de-legislature-audit.json Tier 2 verification criteria (>=90% match, 0 unrecognized)
 *  - netlify/lib/de-legislature-votes.ts runtime (deMappingOk, deCountingRolls, deAttachStateRecord)
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const bills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-delaware-bills.json"), "utf8"));
const votes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/de-legislature-votes.json"), "utf8"));
const audit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/de-legislature-audit.json"), "utf8"));
const issueKeys = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, "db/issue-keys.json"), "utf8")).keys);
const rosterSrc = fs.readFileSync(path.join(ROOT, "roster-seats/delaware.js"), "utf8");

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ✓", name);
}

// Parse roster-seats/delaware.js
const w = {};
new Function("window", rosterSrc)(w);
const roster = w.PDX_SEAT_ROSTER;
const deSen = Object.entries(roster).filter(([, r]) => r.office === "Delaware State Senator");
const deRep = Object.entries(roster).filter(([, r]) => r.office === "Delaware State Representative");
// Members who left after the recorded rolls keep their own ids on those votes, so a voter
// may also be a Former Delaware legislator in cmp-data.js (roster-seats lists sitting members only).
const cmpWin = {};
new Function("window", fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"))(cmpWin);
const formerDe = (office) => Object.entries(cmpWin.CMP_DATA).filter(([, p]) => p.state === "Delaware" && p.office === "Former " + office).map(([id]) => id);
const validPids = new Set([...deSen.map(([id]) => id), ...deRep.map(([id]) => id),
  ...formerDe("Delaware State Senator"), ...formerDe("Delaware State Representative")]);

test("roster-seats/delaware.js has 21 Senators and 41 Representatives (62/62 sitting)", () => {
  assert.equal(deSen.length, 21, "expected 21 DE Senators, got " + deSen.length);
  assert.equal(deRep.length, 41, "expected 41 DE Representatives, got " + deRep.length);
  const senDists = new Set(deSen.map(([, r]) => r.district));
  const repDists = new Set(deRep.map(([, r]) => r.district));
  assert.equal(senDists.size, 21, "expected 21 distinct Senate districts");
  assert.equal(repDists.size, 41, "expected 41 distinct House districts");
});

test("db/vr-delaware-bills.json has 30-45 bills, documented _refused, canonical keys, and ZERO weights", () => {
  assert.ok(Array.isArray(bills.bills), "bills array missing");
  assert.ok(bills.bills.length >= 30 && bills.bills.length <= 45, "expected 30-45 bills, got " + bills.bills.length);
  assert.ok(Array.isArray(bills._refused) && bills._refused.length >= 5, "expected documented _refused entries");
  const seen = new Set();
  for (const b of bills.bills) {
    assert.ok(!seen.has(b.bill), "duplicate bill " + b.bill);
    seen.add(b.bill);
    assert.match(b.sourceUrl, /^https:\/\/legis\.delaware\.gov\/BillDetail\?LegislationId=\d+$/, "official legis.delaware.gov URL required for " + b.bill);
    assert.ok(Array.isArray(b.issues) && b.issues.length > 0, "issues required for " + b.bill);
    for (const iss of b.issues) {
      assert.deepEqual(Object.keys(iss).sort(), ["issueKey", "rationale", "supportMeaning"], "no weights/extra fields allowed on " + b.bill);
      assert.ok(issueKeys.has(iss.issueKey), "non-canonical issueKey " + iss.issueKey + " on " + b.bill);
      assert.ok(iss.supportMeaning === "yea_supports" || iss.supportMeaning === "yea_opposes");
      assert.ok(typeof iss.rationale === "string" && iss.rationale.trim().length >= 20);
    }
  }
});

test("db/de-legislature-votes.json matches tallies, has valid pids, and isolates departed members", () => {
  assert.equal(votes.jurisdiction, "DE");
  assert.ok(votes.rolls.length >= 60, "expected >=60 contested rolls, got " + votes.rolls.length);
  let berryBeforeAug2025 = 0;
  let departedTotal = 0;
  for (const r of votes.rolls) {
    let y = 0, n = 0, o = 0;
    for (const [pid, code] of Object.entries(r.v)) {
      assert.ok(validPids.has(pid), "unknown pid " + pid + " on " + r.b + " " + r.vk);
      if (code === "Y") y++;
      else if (code === "N") n++;
      else o++;
      if (pid === "berry_de" && r.d < "2025-08-05") berryBeforeAug2025++;
    }
    for (const d of (r.departed || [])) {
      departedTotal++;
      if (d.vote === "Y") y++;
      else if (d.vote === "N") n++;
      else o++;
    }
    assert.deepEqual([y, n, o], r.t, "tally mismatch on " + r.b + " " + r.c + " " + r.vk);
    assert.ok(Math.min(y, n) / (y + n) >= 0.1, "lopsided roll slipped into votes: " + r.b + " " + r.c);
  }
  assert.equal(berryBeforeAug2025, 0, "Stell Parker Selby early-2025 votes must never leak into Alonna Berry (berry_de)");
  assert.ok(departedTotal > 0, "expected departed Stell Parker Selby rows isolated in roll.departed");
});

test("db/de-legislature-audit.json passes Tier 2 criteria (>=90% match, 0 unrecognized)", () => {
  assert.equal(audit.jurisdiction, "DE");
  assert.equal(audit.tier2Criteria.passed, true);
  assert.ok(audit.tier2Criteria.rosterMatchRatePct >= 90);
  assert.equal(audit.summary.unrecognizedRows, 0);
  assert.ok(audit.midSessionTransitions2025_2026.length >= 3);
  assert.ok(audit.nov3_2026ElectionTransitions154thGA.senate.length === 3);
  assert.ok(audit.nov3_2026ElectionTransitions154thGA.house.length === 12);
});

const tmpOut = path.join(os.tmpdir(), "de-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/de-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const mod = await import(pathToFileURL(tmpOut).href);

test("deMappingOk rejects weights, primary labels, and non-legis.delaware.gov URLs", () => {
  assert.equal(mod.deMappingOk(bills.bills[0]), true);
  assert.equal(mod.deMappingOk({
    ...bills.bills[0],
    issues: [{ ...bills.bills[0].issues[0], weight: 2 }]
  }), false);
  assert.equal(mod.deMappingOk({
    ...bills.bills[0],
    issues: [{ ...bills.bills[0].issues[0], isPrimary: true }]
  }), false);
  assert.equal(mod.deMappingOk({
    ...bills.bills[0],
    sourceUrl: "https://example.com/bill"
  }), false);
});

test("deAttachStateRecord attaches State record for DE Senators, Representatives, and special-election successor", () => {
  for (const pid of ["bryan_townsend", "gerald_hocker", "cruce_de", "minor_brown_de", "short_de", "berry_de"]) {
    const page = mod.deAttachStateRecord(null, pid, { page: 1, pageSize: 50 });
    assert.ok(page && page.stateRecord, "expected stateRecord for " + pid);
    assert.equal(page.stateRecord.state, "DE");
    assert.equal(page.stateRecord.label, "State record (Delaware General Assembly)");
    assert.ok(page.stateRecord.votes.length >= 25, "expected >=25 counting votes for " + pid + ", got " + page.stateRecord.votes.length);
    for (const v of page.stateRecord.votes) {
      assert.ok(v.position === "yea" || v.position === "nay");
      assert.ok(/^https:\/\/legis\.delaware\.gov\//.test(v.sourceUrl));
      assert.ok(v.issues.length > 0);
    }
  }
  // Verify Alonna Berry (elected Aug 5, 2025) has zero votes before 2025-08-05
  const berryPage = mod.deAttachStateRecord(null, "berry_de", { page: 1, pageSize: 50 });
  assert.ok(berryPage.stateRecord.votes.every((v) => v.date >= "2025-08-05"), "berry_de has pre-election vote");
  // Non-Delaware member returns null unchanged
  assert.equal(mod.deAttachStateRecord(null, "peter_wirth", { page: 1, pageSize: 50 }), null);
});

console.log("\nAll " + pass + " Delaware State record tests passed.");

fs.rmSync(tmpOut, { force: true });
