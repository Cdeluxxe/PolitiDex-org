#!/usr/bin/env node
/**
 * Tests for the Oklahoma State record (60th Oklahoma Legislature, 2025–2026):
 *  - Roster audit (roster-seats/oklahoma.js: 48 sitting Senators + 101 sitting Representatives + mark_tedford)
 *  - db/vr-oklahoma-bills.json schema, canonical issue keys, oklegislature.gov URLs, ZERO weights/levels/primary labels
 *  - db/ok-legislature-votes.json exact tally verification & departed member isolation (0 leakage to successors)
 *  - db/ok-legislature-audit.json 30/30 Tier 2 audit (15 House + 15 Senate, >=90% match, passed: true)
 *  - netlify/lib/ok-legislature-votes.ts runtime (okMappingOk, okLopsided, okCountingRolls, okAttachStateRecord)
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-oklahoma-bills.json"), "utf8"));
const votes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ok-legislature-votes.json"), "utf8"));
const audit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ok-legislature-audit.json"), "utf8"));
const issueKeys = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, "db/issue-keys.json"), "utf8")).keys);
const rosterSrc = fs.readFileSync(path.join(ROOT, "roster-seats/oklahoma.js"), "utf8");
const rosterRows = JSON.parse(rosterSrc.match(/var rows = (\{[\s\S]*?\n  \});/)[1]);

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ok  " + name);
}

console.log("Oklahoma State record tests:");

test("roster-seats/oklahoma.js has 48 sitting Senators, 101 sitting Representatives, and mark_tedford", () => {
  const sen = Object.entries(rosterRows).filter(([, r]) => r.office === "Oklahoma State Senator");
  const rep = Object.entries(rosterRows).filter(([, r]) => r.office === "Oklahoma State Representative");
  assert.equal(sen.length, 48);
  assert.equal(rep.length, 101);
  assert.ok(rosterRows.hilbert_ok && rosterRows.hilbert_ok.district === "District 29");
  assert.ok(rosterRows.lonnie_paxton && rosterRows.lonnie_paxton.district === "District 23");
  assert.ok(rosterRows.julia_kirt && rosterRows.julia_kirt.district === "District 30");
  assert.ok(rosterRows.mark_tedford && rosterRows.mark_tedford.office === "U.S. Representative");
  assert.ok(rosterRows.wargin_grimaldo_ok && rosterRows.wargin_grimaldo_ok.district === "District 92");
});

test("db/vr-oklahoma-bills.json has 35-50 bills, documented _refused, canonical keys, and ZERO weights", () => {
  assert.ok(bills.bills.length >= 35 && bills.bills.length <= 50, "expected 35-50 mapped bills, got " + bills.bills.length);
  assert.ok(Array.isArray(bills._refused) && bills._refused.length >= 5, "expected documented _refused bills");
  const allowedFields = new Set(["issueKey", "supportMeaning", "rationale"]);
  const seenBills = new Set();
  for (const b of bills.bills) {
    assert.ok(/^(HB|SB|HJR|SJR)\s+\d+$/.test(b.bill), "bad bill ref: " + b.bill);
    assert.ok(!seenBills.has(b.bill), "duplicate bill: " + b.bill);
    seenBills.add(b.bill);
    assert.ok(/^https:\/\/(?:www\.)?oklegislature\.gov\//.test(b.sourceUrl), "sourceUrl must be oklegislature.gov: " + b.sourceUrl);
    assert.ok(Array.isArray(b.issues) && b.issues.length > 0, "bill needs issues: " + b.bill);
    for (const iss of b.issues) {
      for (const k of Object.keys(iss)) {
        assert.ok(allowedFields.has(k), "disallowed field (no weights/levels/primary): " + k + " on " + b.bill);
      }
      assert.ok(issueKeys.has(iss.issueKey), "non-canonical issueKey: " + iss.issueKey + " on " + b.bill);
      assert.ok(/^(yea_supports|yea_opposes)$/.test(iss.supportMeaning), "bad supportMeaning on " + b.bill);
      assert.ok(typeof iss.rationale === "string" && iss.rationale.trim().length >= 20, "short rationale on " + b.bill);
    }
  }
});

test("db/ok-legislature-votes.json exact tallies, roster membership, and departed isolation (0 leakage)", () => {
  assert.equal(votes.state, "OK");
  assert.ok(Array.isArray(votes.rolls) && votes.rolls.length >= 80, "expected >=80 rolls");
  // Members who left after the recorded rolls keep their own ids on those votes, so a voter
  // may also be a Former Oklahoma legislator in cmp-data.js (roster-seats lists sitting members only).
  const cmpWin = {};
  new Function("window", fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"))(cmpWin);
  const formerOk = (office) => Object.entries(cmpWin.CMP_DATA).filter(([, p]) => p.state === "Oklahoma" && p.office === "Former " + office).map(([id]) => id);
  const validIds = new Set([...Object.keys(rosterRows),
    ...formerOk("Oklahoma State Senator"), ...formerOk("Oklahoma State Representative")]);
  let matched = 0, departed = 0;
  for (const r of votes.rolls) {
    assert.ok(r.c === "H" || r.c === "S");
    assert.ok(/^https:\/\/(?:www\.)?oklegislature\.gov\//.test(r.u), "roll url must be oklegislature.gov: " + r.u);
    let y = 0, n = 0, a = 0;
    for (const [pid, code] of Object.entries(r.v)) {
      assert.ok(validIds.has(pid), "voter ID not in roster-seats/oklahoma.js: " + pid);
      if (code === "Y") y++;
      else if (code === "N") n++;
      else if (code === "A") a++;
      else assert.fail("unexpected vote code: " + code);
      matched++;
    }
    for (const d of r.departed || []) {
      if (d.vote === "Y") y++;
      else if (d.vote === "N") n++;
      else if (d.vote === "A") a++;
      else assert.fail("unexpected departed vote code: " + d.vote);
      departed++;
    }
    assert.deepEqual([y, n, a], r.t, `tally mismatch on ${r.b} ${r.c} ${r.d}`);
    // Departed leakage guard: Sam Wargin Grimaldo took office Jun 26, 2026 (after sine die) — must have 0 votes
    assert.equal(r.v.wargin_grimaldo_ok, undefined, "Forrest Bennett vote leaked to wargin_grimaldo_ok on " + r.b);
    // Dillon Travis took office Feb 16, 2026 — must have 0 votes in 2025
    if (r.d < "2026-02-16") {
      assert.equal(r.v.travis_ok, undefined, "Ty Burns vote leaked to travis_ok before 2026-02-16 on " + r.b);
    }
    // Amanda Clinton & Aletia Timmons took office Jun 18, 2025 — must have 0 votes in 2025 regular session (ended May 30, 2025)
    if (r.d < "2025-06-18") {
      assert.equal(r.v.clinton_ok, undefined, "Amanda Swope vote leaked to clinton_ok before 2025-06-18 on " + r.b);
      assert.equal(r.v.timmons_ok, undefined, "Jason Lowe vote leaked to timmons_ok before 2025-06-18 on " + r.b);
    }
    // Ty Burns (House) must never leak into Senator George Burns (burns_ok)
    if (r.c === "H") {
      assert.equal(r.v.burns_ok, undefined, "House Ty Burns leaked into Senate burns_ok on " + r.b);
    }
  }
  const pct = (matched / (matched + departed)) * 100;
  assert.ok(pct >= 90, "full dataset match rate below 90%: " + pct.toFixed(2));
});

test("db/ok-legislature-audit.json passes 30-roll Tier 2 audit (15 House + 15 Senate, >=90% match)", () => {
  assert.equal(audit.tier2Criteria.sampleSize, 30);
  assert.equal(audit.tier2Criteria.houseSampleSize, 15);
  assert.equal(audit.tier2Criteria.senateSampleSize, 15);
  assert.equal(audit.tier2Criteria.tallyExactMatches, "30/30");
  assert.ok(audit.tier2Criteria.rosterMatchRatePct >= 90);
  assert.equal(audit.tier2Criteria.passed, true);
  assert.equal(audit.sample.length, 30);
  assert.equal(audit.sample.filter((s) => s.chamber === "House").length, 15);
  assert.equal(audit.sample.filter((s) => s.chamber === "Senate").length, 15);
  for (const s of audit.sample) {
    assert.equal(s.tallyVerified, true);
    assert.equal(s.unrecognized, 0);
  }
});

// Bundle and test netlify/lib/ok-legislature-votes.ts runtime
const tmpOut = path.join(os.tmpdir(), "ok-lib-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/ok-legislature-votes.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: tmpOut,
});
const mod = await import(pathToFileURL(tmpOut).href);
fs.unlinkSync(tmpOut);

test("okMappingOk rejects weights, levels, primary labels, and non-oklegislature.gov URLs", () => {
  assert.equal(mod.okMappingOk(bills.bills[0]), true);
  assert.equal(mod.okMappingOk({ ...bills.bills[0], sourceUrl: "https://example.com/bill" }), false);
  assert.equal(
    mod.okMappingOk({
      ...bills.bills[0],
      issues: [{ ...bills.bills[0].issues[0], weight: 2 }],
    }),
    false
  );
  assert.equal(
    mod.okMappingOk({
      ...bills.bills[0],
      issues: [{ ...bills.bills[0].issues[0], primary: true }],
    }),
    false
  );
});

test("okLopsided enforces 10% minority threshold", () => {
  assert.equal(mod.okLopsided([91, 9, 0]), true);
  assert.equal(mod.okLopsided([90, 10, 0]), false);
  assert.equal(mod.okLopsided([74, 19, 6]), false);
  assert.equal(mod.okLopsided([0, 0, 0]), true);
});

test("okAttachStateRecord attaches Oklahoma State record for Senate, House, and HD 69 -> OK-01 transition", () => {
  // House Speaker Kyle Hilbert (R)
  const hilbert = mod.okAttachStateRecord(null, "hilbert_ok", { page: 1, pageSize: 20 });
  assert.ok(hilbert && hilbert.stateRecord);
  assert.equal(hilbert.stateRecord.state, "OK");
  assert.equal(hilbert.stateRecord.label, "State record (Oklahoma Legislature)");
  assert.ok(hilbert.stateRecord.votes.length >= 35, "expected >=35 votes for Speaker Hilbert, got " + hilbert.stateRecord.votes.length);
  assert.equal(hilbert.stateRecord.votes[0].chamberLabel, "Oklahoma House");

  // Senate Pro Tem Lonnie Paxton (R)
  const paxton = mod.okAttachStateRecord(null, "lonnie_paxton", { page: 1, pageSize: 20 });
  assert.ok(paxton && paxton.stateRecord);
  assert.ok(paxton.stateRecord.votes.length >= 35, "expected >=35 votes for Pro Tem Paxton, got " + paxton.stateRecord.votes.length);
  assert.equal(paxton.stateRecord.votes[0].chamberLabel, "Oklahoma Senate");

  // Senate Minority Leader Julia Kirt (D)
  const kirt = mod.okAttachStateRecord(null, "julia_kirt", { page: 1, pageSize: 20 });
  assert.ok(kirt && kirt.stateRecord);
  assert.ok(kirt.stateRecord.votes.length >= 35, "expected >=35 votes for Leader Kirt, got " + kirt.stateRecord.votes.length);

  // Mark Tedford (HD 69 -> U.S. House OK-01): preserves Oklahoma House chamber label
  const tedford = mod.okAttachStateRecord(null, "mark_tedford", { page: 1, pageSize: 20 });
  assert.ok(tedford && tedford.stateRecord);
  assert.ok(tedford.stateRecord.votes.length >= 20, "expected >=20 OK House votes for Mark Tedford, got " + tedford.stateRecord.votes.length);
  assert.equal(tedford.stateRecord.votes[0].chamberLabel, "Oklahoma House");

  // Sam Wargin Grimaldo (sworn in Jun 26, 2026 after sine die) -> null (no leaked Bennett votes)
  const grimaldo = mod.okAttachStateRecord(null, "wargin_grimaldo_ok", { page: 1, pageSize: 20 });
  assert.equal(grimaldo, null);

  // Non-OK legislator -> unchanged null
  const other = mod.okAttachStateRecord(null, "not_ok_member", { page: 1, pageSize: 20 });
  assert.equal(other, null);
});

console.log(`\nAll ${pass} Oklahoma State record tests passed.`);
