#!/usr/bin/env node
// Sequential test suite for State 28: North Carolina General Assembly voting record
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

const ncBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-north-carolina-bills.json"), "utf8"));
const ncVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/nc-legislature-votes.json"), "utf8"));
const ncAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/nc-legislature-audit.json"), "utf8"));
const issueMapSrc = fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8");
const canonicalKeys = new Set([...issueMapSrc.matchAll(/^\s{2,6}([a-z][a-z0-9_]{1,47})\s*:\s*\{/gm)].map((m) => m[1]));

const tmpOut = path.join(os.tmpdir(), "nc-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/nc-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const ncMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

console.log("North Carolina General Assembly (State 28) voting record tests:");

test("db/vr-north-carolina-bills.json has >= 30 enacted laws, ZERO bill weights, and canonical issue keys", () => {
  assert.ok(Array.isArray(ncBills.bills) && ncBills.bills.length >= 30);
  const seen = new Set();
  const keys = new Set();
  for (const b of ncBills.bills) {
    assert.ok(/Enacted 20\d\d-\d\d-\d\d \(SL 20\d\d-\d+(?:, veto overridden)?\)/.test(b.outcome), "Missing enactment outcome: " + b.bill);
    const sk = (b.session || "") + "|" + b.bill;
    assert.ok(!seen.has(sk), "Duplicate bill: " + sk);
    seen.add(sk);
    assert.equal(ncMod.ncMappingOk(b), true, "Mapping failed ncMappingOk: " + sk);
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
  assert.ok(keys.size >= 20, "Expected >= 20 canonical issue keys, got " + keys.size);
});

test("ncMappingOk rejects extra fields (weights) and non-official URLs", () => {
  const sample = structuredClone(ncBills.bills[0]);
  assert.equal(ncMod.ncMappingOk(sample), true);
  sample.issues[0].weight = 2;
  assert.equal(ncMod.ncMappingOk(sample), false);
  const badUrl = structuredClone(ncBills.bills[0]);
  badUrl.sourceUrl = "https://example.com/bill/S558";
  assert.equal(ncMod.ncMappingOk(badUrl), false);
});

test("db/nc-legislature-audit.json has allTalliesVerified=true, 0 unrecognized names, and full House + 49/50 Senate coverage", () => {
  assert.equal(ncAudit.allTalliesVerified, true);
  assert.deepEqual(ncAudit.unrecognizedNames, []);
  assert.equal(ncAudit.counts.activeSenateRoster, 50);
  assert.equal(ncAudit.counts.matchedActiveSenators, 49);
  assert.equal(ncAudit.counts.activeHouseRoster, 118);
  assert.equal(ncAudit.counts.matchedActiveHouse, 118);
  assert.deepEqual(ncAudit.unmatchedActiveRoster.house, []);
  assert.equal(ncAudit.rollVerification.length, ncVotes.rolls.length);
  for (const x of ncAudit.rollVerification) {
    assert.equal(x.tallyOk, true, "Tally mismatch on " + x.bill + " " + x.chamber);
    assert.ok(/^https:\/\/www\.ncleg\.gov\/Legislation\/Votes\/RollCallVoteTranscript\/2025\/[HS]\/\d+$/.test(x.sourceUrl));
  }
});

test("ncCountingRolls returns all non-lopsided rolls and skips lopsided rolls (<10%)", () => {
  const counting = ncMod.ncCountingRolls(ncVotes, ncBills);
  assert.equal(counting.size, ncVotes.rolls.length);
  for (const [idx] of counting) {
    const t = ncVotes.rolls[idx].t;
    assert.equal(ncMod.ncLopsided(t), false, "Lopsided roll leaked into counting: " + ncVotes.rolls[idx].b);
    const total = t[0] + t[1] + t[2];
    assert.equal(ncVotes.rolls[idx].c === "S" ? total >= 45 && total <= 50 : total >= 115 && total <= 120, true, "Unexpected chamber seat count on " + ncVotes.rolls[idx].b);
  }
  assert.equal(ncMod.ncLopsided([46, 4, 0]), true);
  assert.equal(ncMod.ncLopsided([45, 5, 0]), false);
});

test("ncStateRecordFrom returns verified votes for active NC Senators and Representatives", () => {
  for (const id of ["phil_berger", "britt_nc", "craven_nc", "lowe_nc"]) {
    const rec = ncMod.ncStateRecordFrom(ncVotes, ncBills, id);
    assert.ok(rec, "Missing state record for " + id);
    assert.equal(rec.state, "NC");
    assert.equal(rec.stateName, "North Carolina");
    assert.equal(rec.label, "State record (North Carolina General Assembly)");
    assert.ok(rec.total >= 20, "Expected >= 20 votes for " + id + ", got " + rec.total);
    for (const v of rec.votes) {
      assert.equal(v.chamberLabel, "North Carolina Senate");
      assert.ok(v.position === "yea" || v.position === "nay");
      assert.ok(/^https:\/\/www\.ncleg\.gov\/Legislation\/Votes\/RollCallVoteTranscript\/2025\/S\/\d+$/.test(v.sourceUrl), v.sourceUrl);
    }
  }
  for (const id of ["destin_hall", "quick_nc", "pare_nc", "phd_nc", "haefen_nc", "terry_brown_nc"]) {
    const rec = ncMod.ncStateRecordFrom(ncVotes, ncBills, id);
    assert.ok(rec, "Missing state record for " + id);
    assert.equal(rec.state, "NC");
    assert.ok(rec.total >= 20, "Expected >= 20 votes for " + id + ", got " + rec.total);
    for (const v of rec.votes) {
      assert.equal(v.chamberLabel, "North Carolina House");
      assert.ok(v.position === "yea" || v.position === "nay");
      assert.ok(/^https:\/\/www\.ncleg\.gov\/Legislation\/Votes\/RollCallVoteTranscript\/2025\/H\/\d+$/.test(v.sourceUrl), v.sourceUrl);
    }
  }
  assert.equal(ncMod.ncStateRecordFrom(ncVotes, ncBills, "not_a_nc_legislator"), null);
});

test("Directional polarity checks on key NC laws (S558, S153, S266, H307, H193, H805, S1080)", () => {
  const byBill = new Map(ncBills.bills.map((b) => [b.bill, b]));
  assert.equal(byBill.get("S558").issues[0].issueKey, "end_dei");
  assert.equal(byBill.get("S558").issues[0].supportMeaning, "yea_supports");
  assert.equal(byBill.get("S153").issues[0].issueKey, "border_security");
  assert.equal(byBill.get("S153").issues[1].supportMeaning, "yea_opposes");
  assert.equal(byBill.get("S266").issues[0].issueKey, "climate_action");
  assert.equal(byBill.get("S266").issues[0].supportMeaning, "yea_opposes");
  assert.equal(byBill.get("H307").issues[0].issueKey, "tough_on_crime");
  assert.equal(byBill.get("H307").issues[1].issueKey, "bail_reform");
  assert.equal(byBill.get("H307").issues[1].supportMeaning, "yea_opposes");
  assert.equal(byBill.get("H193").issues[0].issueKey, "gun_rights");
  assert.equal(byBill.get("H805").issues[0].issueKey, "lgbtq_rights");
  assert.equal(byBill.get("H805").issues[0].supportMeaning, "yea_opposes");
  assert.equal(byBill.get("S1080").issues[0].issueKey, "lower_taxes");
});

test("ncAttachStateRecordFrom builds full StateVotesPage for NC legislator and leaves non-NC untouched", () => {
  const page = ncMod.ncAttachStateRecordFrom(ncVotes, ncBills, null, "destin_hall", { page: 1, pageSize: 20 });
  assert.ok(page && page.stateRecord);
  assert.equal(page.kind, "state-legislature-votes");
  assert.equal(page.total, page.stateRecord.total);
  assert.equal(page.items.length, 20);
  assert.equal(page.hasMore, true);
  assert.equal(page.items[0].state, "NC");
  assert.equal(page.items[0].counted, true);
  assert.ok(page.items[0].countsToward.length >= 1);

  const untouched = { kind: "other", total: 0, items: [] };
  assert.strictEqual(ncMod.ncAttachStateRecordFrom(ncVotes, ncBills, untouched, "non_nc_rep", { page: 1, pageSize: 20 }), untouched);
});

console.log("\nPassed " + pass + "/" + pass + " North Carolina General Assembly voting record tests.");
