#!/usr/bin/env node
// Sequential test suite for State 27: New York State Legislature voting record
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

const nyBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-new-york-bills.json"), "utf8"));
const nyVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ny-legislature-votes.json"), "utf8"));
const nyAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ny-legislature-audit.json"), "utf8"));
const issueMapSrc = fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8");
const canonicalKeys = new Set([...issueMapSrc.matchAll(/^\s{2,6}([a-z][a-z0-9_]{1,47})\s*:\s*\{/gm)].map((m) => m[1]));

const tmpOut = path.join(os.tmpdir(), "ny-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/ny-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const nyMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

console.log("New York State Legislature (State 27) voting record tests:");

test("db/vr-new-york-bills.json has >= 43 enacted bills, ZERO bill weights, and canonical issue keys", () => {
  assert.ok(Array.isArray(nyBills.bills) && nyBills.bills.length >= 43);
  const seen = new Set();
  const keys = new Set();
  for (const b of nyBills.bills) {
    assert.ok(/Enacted 20\d\d-\d\d-\d\d \(Chapter \d+ of 20\d\d\)/.test(b.outcome), "Missing enactment outcome: " + b.bill);
    const sk = (b.session || "") + "|" + b.bill;
    assert.ok(!seen.has(sk), "Duplicate bill: " + sk);
    seen.add(sk);
    assert.equal(nyMod.nyMappingOk(b), true, "Mapping failed nyMappingOk: " + sk);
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
  assert.ok(keys.size >= 15, "Expected >= 15 canonical issue keys, got " + keys.size);
});

test("nyMappingOk rejects extra fields (weights) and non-official URLs", () => {
  const sample = structuredClone(nyBills.bills[0]);
  assert.equal(nyMod.nyMappingOk(sample), true);
  sample.issues[0].weight = 2;
  assert.equal(nyMod.nyMappingOk(sample), false);
  const badUrl = structuredClone(nyBills.bills[0]);
  badUrl.sourceUrl = "https://example.com/bill/A1715";
  assert.equal(nyMod.nyMappingOk(badUrl), false);
});

test("db/ny-legislature-audit.json has allTalliesVerified=true, 0 unrecognized names, and 100% active NY Senate coverage", () => {
  assert.equal(nyAudit.allTalliesVerified, true);
  assert.deepEqual(nyAudit.unrecognizedNames, []);
  assert.equal(nyAudit.counts.activeSenateRoster, 61);
  assert.equal(nyAudit.counts.matchedActiveSenators, 61);
  assert.deepEqual(nyAudit.unmatchedActiveRoster.senate, []);
  assert.equal(nyAudit.counts.activeAssemblyRoster, 148);
  assert.equal(nyAudit.counts.matchedActiveAssembly, 148);
  assert.deepEqual(nyAudit.unmatchedActiveRoster.assembly, []);
  assert.ok(nyAudit.rollVerification.length === nyBills.bills.length * 2);
  for (const x of nyAudit.rollVerification) {
    assert.equal(x.tallyOk, true, "Tally mismatch on " + x.bill + " " + x.chamber);
    assert.equal(x.memberDiffsVsOpenStates, 0, "Member vote diff on " + x.bill + " " + x.chamber);
  }
  assert.ok(nyAudit.counts.countingRolls === nyBills.bills.length * 2, "Expected both Senate and Assembly rolls for every bill");
});

test("nyCountingRolls returns all non-lopsided rolls and skips lopsided rolls (<10%)", () => {
  const counting = nyMod.nyCountingRolls(nyVotes, nyBills);
  assert.equal(counting.size, nyVotes.rolls.length);
  for (const [idx] of counting) {
    const t = nyVotes.rolls[idx].t;
    assert.equal(nyMod.nyLopsided(t), false, "Lopsided roll leaked into counting: " + nyVotes.rolls[idx].b);
    assert.equal(nyVotes.rolls[idx].c === "S" ? t[0] + t[1] + t[2] >= 61 && t[0] + t[1] + t[2] <= 63 : t[0] + t[1] + t[2] === 150, true, "Unexpected chamber seat count on " + nyVotes.rolls[idx].b);
  }
  assert.equal(nyMod.nyLopsided([38, 2, 0]), true);
  assert.equal(nyMod.nyLopsided([36, 4, 0]), false);
});

test("nyStateRecordFrom returns verified votes for active NY senators and Assembly members", () => {
  for (const id of ["stewart_cousins", "ryan_ny", "omara_ny", "ortt_ny"]) {
    const rec = nyMod.nyStateRecordFrom(nyVotes, nyBills, id);
    assert.ok(rec, "Missing state record for " + id);
    assert.equal(rec.state, "NY");
    assert.equal(rec.stateName, "New York");
    assert.equal(rec.label, "State record (New York State Legislature)");
    assert.ok(rec.total >= 35, "Expected >= 35 votes for " + id + ", got " + rec.total);
    for (const v of rec.votes) {
      assert.equal(v.chamberLabel, "New York Senate");
      assert.ok(v.position === "yea" || v.position === "nay");
      assert.ok(/^https:\/\/www\.nysenate\.gov\/legislation\/bills\/2025\//.test(v.sourceUrl), v.sourceUrl);
    }
  }
  for (const id of ["carl_heastie", "ari_brown_ny", "keith_brown_ny", "patrick_carroll_ny", "robert_carroll_ny", "hermelyn_ny"]) {
    const rec = nyMod.nyStateRecordFrom(nyVotes, nyBills, id);
    assert.ok(rec, "Missing state record for " + id);
    assert.ok(rec.total >= 35, "Expected >= 35 votes for " + id + ", got " + rec.total);
    for (const v of rec.votes) {
      assert.equal(v.chamberLabel, "New York Assembly");
      assert.ok(/^https:\/\/nyassembly\.gov\/leg\//.test(v.sourceUrl), v.sourceUrl);
    }
  }
  // The two "Ryan" senators are kept apart: Christopher J. Ryan (ryan_ny) is profiled, Sean Ryan is not.
  assert.ok(nyAudit.nonRosterVoters.senate.every((s) => !/christopher/.test(s)));
  assert.equal(nyMod.nyStateRecordFrom(nyVotes, nyBills, "not_a_ny_legislator"), null);
});

test("Directional polarity checks on key NY laws (S36, S745, A10711, S8417, A1962)", () => {
  const byBill = new Map(nyBills.bills.map((b) => [b.bill, b]));
  assert.equal(byBill.get("S36").issues[0].issueKey, "mifepristone");
  assert.equal(byBill.get("S36").issues[0].supportMeaning, "yea_supports");
  assert.equal(byBill.get("S745").issues[0].issueKey, "gun_rights");
  assert.equal(byBill.get("S745").issues[0].supportMeaning, "yea_supports");
  assert.equal(byBill.get("A10711").issues[0].issueKey, "medical_freedom");
  assert.equal(byBill.get("A10711").issues[0].supportMeaning, "yea_opposes");
  assert.equal(byBill.get("S8417").issues[0].issueKey, "climate_action");
  assert.equal(byBill.get("A1962").issues[0].issueKey, "gun_safety");
});

test("nyAttachStateRecordFrom builds full StateVotesPage for NY legislator and leaves non-NY untouched", () => {
  const page = nyMod.nyAttachStateRecordFrom(nyVotes, nyBills, null, "carl_heastie", { page: 1, pageSize: 20 });
  assert.ok(page && page.stateRecord);
  assert.equal(page.kind, "state-legislature-votes");
  assert.equal(page.total, page.stateRecord.total);
  assert.equal(page.items.length, 20);
  assert.equal(page.hasMore, true);
  assert.equal(page.items[0].state, "NY");
  assert.equal(page.items[0].counted, true);
  assert.ok(page.items[0].countsToward.length >= 1);

  const untouched = { kind: "other", total: 0, items: [] };
  assert.strictEqual(nyMod.nyAttachStateRecordFrom(nyVotes, nyBills, untouched, "non_ny_rep", { page: 1, pageSize: 20 }), untouched);
});

console.log("\nPassed " + pass + "/" + pass + " New York State Legislature voting record tests.");
