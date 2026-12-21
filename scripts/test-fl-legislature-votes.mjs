#!/usr/bin/env node
// Sequential test suite for State 34: Florida Legislature voting record
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const flBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-florida-bills.json"), "utf8"));
const flVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/fl-legislature-votes.json"), "utf8"));
const flAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/fl-legislature-audit.json"), "utf8"));

const imapSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8"), imapSb);
const CANONICAL_ISSUES = new Set(Object.keys(imapSb.window.ISSUE_MAP || {}));

const cmpSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), cmpSb);
const ACTIVE_FL_IDS = new Set(
  Object.entries(cmpSb.window.CMP_DATA || {})
    .filter(([id, v]) =>
      v &&
      v.state === "Florida" &&
      !v.former &&
      v.status !== "former" &&
      (/^(Florida State Senator|Florida State Representative)$/i.test(v.office || "") ||
        (id === "ben_albritton" && /^State Senate President$/i.test(v.office || "")) ||
        (id === "daniel_perez_fl" && /^State House Speaker$/i.test(v.office || "")))
    )
    .map(([id]) => id)
);

const tmpOut = path.join(os.tmpdir(), "fl-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/fl-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const flMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ✓ " + name);
}

console.log("Testing Florida Legislature voting record (State 34)...");

test("vr-florida-bills.json has 34 curated enacted 2025-2026 acts with zero bill weights and canonical issue keys", () => {
  assert.equal(flBills.state, "FL");
  assert.equal(flBills.stateName, "Florida");
  assert.equal(flBills.legislature, "Florida Legislature");
  assert.equal(flBills.bills.length, 34);
  assert.equal(ACTIVE_FL_IDS.size, 155);

  const forbidden = new Set(["weight", "weightLevel", "isPrimary", "primary"]);
  const seenBills = new Set();
  const seenIssues = new Set();
  for (const b of flBills.bills) {
    assert.ok(flMod.flMappingOk(b), "flMappingOk failed for " + b.session + " " + b.bill);
    const key = b.session + "|" + b.bill;
    assert.ok(!seenBills.has(key), "duplicate bill " + key);
    seenBills.add(key);
    for (const k of Object.keys(b)) assert.ok(!forbidden.has(k), "forbidden bill field " + k);
    for (const iss of b.issues) {
      assert.deepEqual(Object.keys(iss).sort(), ["issueKey", "rationale", "supportMeaning"]);
      assert.ok(CANONICAL_ISSUES.has(iss.issueKey), "non-canonical issueKey in ISSUE_MAP: " + iss.issueKey);
      seenIssues.add(iss.issueKey);
    }
  }
  assert.ok(seenIssues.size >= 20, "expected >= 20 canonical issue keys, got " + seenIssues.size);
});

test("flMappingOk rejects non-official URLs and extra issue fields (including weights)", () => {
  const sample = structuredClone(flBills.bills[0]);
  assert.equal(flMod.flMappingOk(sample), true);
  assert.equal(flMod.flMappingOk({ ...sample, sourceUrl: "https://example.com/SB56" }), false);
  assert.equal(flMod.flMappingOk({ ...sample, issues: [{ ...sample.issues[0], weight: 2 }] }), false);
  assert.equal(flMod.flMappingOk({ ...sample, issues: [{ ...sample.issues[0], isPrimary: true }] }), false);
  assert.equal(
    flMod.flVotesUrl("https://www.flsenate.gov/Session/Bill/2025C/2C/Vote/SenateVote_s00002C__004.PDF", sample.sourceUrl),
    "https://www.flsenate.gov/Session/Bill/2025C/2C/Vote/SenateVote_s00002C__004.PDF"
  );
  assert.equal(flMod.flVotesUrl("https://example.com/vote.pdf", sample.sourceUrl), sample.sourceUrl);
});

test("flLopsided enforces strict 10% minority threshold", () => {
  assert.equal(flMod.flLopsided([91, 9, 0]), true);
  assert.equal(flMod.flLopsided([90, 10, 0]), false);
  assert.equal(flMod.flLopsided([29, 19, 1]), false);
  assert.equal(flMod.flLopsided([49, 0, 0]), true);
  assert.equal(flMod.flLopsided([0, 0, 0]), true);
});

test("fl-legislature-audit.json verifies 100% active profiled FL roster (39 Senate + 116 House) and allTalliesVerified", () => {
  assert.equal(flAudit.state, "FL");
  assert.equal(flAudit.allTalliesVerified, true);
  assert.deepEqual(flAudit.unrecognizedNames, []);
  assert.deepEqual(flAudit.ambiguousNames, []);
  assert.equal(flAudit.counts.curatedBills, 34);
  assert.equal(flAudit.counts.countingRolls, 57);
  assert.equal(flAudit.counts.senateRolls, 24);
  assert.equal(flAudit.counts.houseRolls, 33);
  assert.equal(flAudit.counts.lopsidedRollsSkipped, 11);
  assert.equal(flAudit.counts.activeSenateRoster, 39);
  assert.equal(flAudit.counts.matchedActiveSenators, 39);
  assert.equal(flAudit.counts.activeHouseRoster, 116);
  assert.equal(flAudit.counts.matchedActiveHouse, 116);
  assert.deepEqual(flAudit.unmatchedActiveRoster, { senate: [], house: [] });
  assert.equal(flAudit.rollVerification.length, 68);
  assert.ok(flAudit.rollVerification.every((r) => r.verified === true));
  assert.ok(
    flAudit.rollVerification.every(
      (r) =>
        r.officialTally[0] === r.recomputedTally[0] &&
        r.officialTally[1] === r.recomputedTally[1] &&
        r.officialTally[2] === r.recomputedTally[2] &&
        r.officialTally[0] === r.billPageTally[0] &&
        r.officialTally[1] === r.billPageTally[1] &&
        /^https:\/\/www\.flsenate\.gov\/Session\/Bill\//.test(r.votePdfUrl)
    )
  );
});

test("flCountingRolls returns all 57 counting floor roll calls and every voter ID is an active FL legislator", () => {
  const counting = flMod.flCountingRolls(flVotes, flBills);
  assert.equal(counting.size, 57);
  assert.equal(flVotes.rolls.length, 57);
  for (const [idx] of counting) {
    const r = flVotes.rolls[idx];
    assert.equal(flMod.flLopsided(r.t), false);
    for (const pid of Object.keys(r.v)) {
      assert.ok(ACTIVE_FL_IDS.has(pid), "non-active FL voter ID in roll: " + pid);
    }
  }
  const voters = new Set(flVotes.rolls.flatMap((r) => Object.keys(r.v)));
  assert.equal(voters.size, 155);
});

test("landmark 2025-2026 Florida enacted acts carry expected canonical issue mappings", () => {
  const byBill = new Map(flBills.bills.map((b) => [b.session + "|" + b.bill, b]));
  assert.equal(byBill.get("2025C|SB 2C").issues[0].issueKey, "border_security");
  assert.equal(byBill.get("2025C|SB 4C").issues[0].issueKey, "deportations");
  assert.equal(byBill.get("2025|HB 1219").issues[0].issueKey, "noncompete_agreements");
  assert.equal(byBill.get("2025|HB 1219").issues[0].supportMeaning, "yea_opposes");
  assert.equal(byBill.get("2025|HB 443").issues[0].issueKey, "school_choice");
  assert.equal(byBill.get("2026|SB 484").issues[0].issueKey, "datacenter_water");
  assert.equal(byBill.get("2026|HB 991").issues[0].issueKey, "proof_of_citizenship");
  assert.equal(byBill.get("2026|SB 1134").issues[0].issueKey, "end_dei");
  assert.equal(byBill.get("2026|HB 1217").issues[0].issueKey, "climate_action");
  assert.equal(byBill.get("2026|HB 1217").issues[0].supportMeaning, "yea_opposes");
  assert.equal(byBill.get("2026|SB 1296").issues[0].issueKey, "union_rights");
  assert.equal(byBill.get("2026|SB 1296").issues[0].supportMeaning, "yea_opposes");
  assert.equal(byBill.get("2026F|SB 4F").issues[0].issueKey, "property_tax");
  assert.equal(byBill.get("2026|HB 757").issues[0].issueKey, "school_safety");
  assert.equal(byBill.get("2026|SB 1434").issues[0].issueKey, "housing_build");
});

test("flStateRecordFrom builds accurate StateRecord for FL Senate and House leaders", () => {
  const albrittonRec = flMod.flStateRecordFrom(flVotes, flBills, "ben_albritton");
  assert.ok(albrittonRec && albrittonRec.total >= 20, "expected Senate President Ben Albritton to have >= 20 Senate votes");
  assert.equal(albrittonRec.state, "FL");
  assert.equal(albrittonRec.stateName, "Florida");
  assert.equal(albrittonRec.label, "State record (Florida Legislature)");
  assert.ok(albrittonRec.votes.every((v) => v.chamber === "senate" && v.chamberLabel === "Florida Senate"));
  assert.ok(albrittonRec.votes.every((v) => /^https:\/\/www\.flsenate\.gov\//.test(v.sourceUrl)));

  const perezRec = flMod.flStateRecordFrom(flVotes, flBills, "daniel_perez_fl");
  assert.ok(perezRec && perezRec.total >= 30, "expected House Speaker Daniel Perez to have >= 30 House votes");
  assert.ok(perezRec.votes.every((v) => v.chamber === "house" && v.chamberLabel === "Florida House"));

  const driskellRec = flMod.flStateRecordFrom(flVotes, flBills, "driskell_fl");
  assert.ok(driskellRec && driskellRec.total >= 30, "expected Rep. Fentrice Driskell to have >= 30 House votes");

  const pizzoRec = flMod.flStateRecordFrom(flVotes, flBills, "pizzo_fl");
  assert.ok(pizzoRec && pizzoRec.total >= 20, "expected Sen. Jason Pizzo to have >= 20 Senate votes");
});

test("flAttachStateRecordFrom builds full StateVotesPage for FL legislator and leaves non-FL untouched", () => {
  const page = flMod.flAttachStateRecordFrom(flVotes, flBills, null, "daniel_perez_fl", { page: 1, pageSize: 20 });
  assert.ok(page && page.stateRecord);
  assert.equal(page.kind, "state-legislature-votes");
  assert.equal(page.total, page.stateRecord.total);
  assert.equal(page.items.length, 20);
  assert.equal(page.hasMore, true);
  assert.equal(page.items[0].state, "FL");
  assert.equal(page.items[0].chamberLabel, "Florida House");
  assert.equal(page.items[0].counted, true);
  assert.ok(page.items[0].countsToward.length >= 1);

  const untouched = { kind: "other", total: 0, items: [] };
  assert.strictEqual(flMod.flAttachStateRecordFrom(flVotes, flBills, untouched, "non_fl_rep", { page: 1, pageSize: 20 }), untouched);
});

console.log("\nPassed " + pass + "/" + pass + " Florida Legislature voting record tests.");
