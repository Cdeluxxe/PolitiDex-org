#!/usr/bin/env node
// Sequential test suite for State 29: Ohio General Assembly voting record
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const ohBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-ohio-bills.json"), "utf8"));
const ohVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/oh-legislature-votes.json"), "utf8"));
const ohAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/oh-legislature-audit.json"), "utf8"));

const imapSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8"), imapSb);
const CANONICAL_ISSUES = new Set(Object.keys(imapSb.window.ISSUE_MAP || {}));

const cmpSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), cmpSb);
const ACTIVE_OH_IDS = new Set(
  Object.entries(cmpSb.window.CMP_DATA || {})
    .filter(([, v]) => v.state === "Ohio" && /^(Ohio State (Senator|Representative)|State (House Speaker|Senate President))$/i.test(v.office || ""))
    .map(([id]) => id)
);

// Jan. 1, 2027 changeover. These records are the 2025-2026 session, so the roster
// they are checked against is the membership of that session, not the members seated
// on January 1, 2027. Rebuild it from the current roster: drop members whose term began
// 2027-01-01 and who cast no vote in these records (newly elected members), keep those
// who did (sitting legislators who moved seats), and add back the legislators whose
// terms ended 2026-12-31 and whose rows now read "Former ...".
{
  const sessionText = fs.readFileSync(path.join(ROOT, "db/oh-legislature-votes.json"), "utf8") + fs.readFileSync(path.join(ROOT, "db/oh-legislature-audit.json"), "utf8");
  const inSession = (id) => sessionText.includes(JSON.stringify(id));
  const newlyElected = (id) => cmpSb.window.CMP_DATA[id].termStart === "2027-01-01" && !inSession(id);
  for (const id of [...ACTIVE_OH_IDS]) if (newlyElected(id)) ACTIVE_OH_IDS.delete(id);
  for (const [id, v] of Object.entries(cmpSb.window.CMP_DATA || {})) {
    if (v && v.state === "Ohio" && v.termEnd === "2026-12-31" && /^Former (Ohio State (Senator|Representative)|State (House Speaker|Senate President))$/i.test(v.office || "")) ACTIVE_OH_IDS.add(id);
  }
}

const tmpOut = path.join(os.tmpdir(), "oh-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/oh-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const ohMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ✓ " + name);
}

console.log("Ohio General Assembly (State 29) voting record tests:");

test("audit proves allTalliesVerified, 0 unrecognized names, and 100% active OH roster matched", () => {
  assert.equal(ohAudit.state, "OH");
  assert.equal(ohAudit.allTalliesVerified, true);
  assert.deepEqual(ohAudit.unrecognizedNames, []);
  assert.equal(ohAudit.counts.curatedBills, ohBills.bills.length);
  assert.equal(ohAudit.counts.countingRolls, ohVotes.rolls.length);
  assert.equal(ohAudit.counts.activeSenateRoster, 32);
  assert.equal(ohAudit.counts.matchedActiveSenators, 32);
  assert.equal(ohAudit.counts.activeHouseRoster, 97);
  assert.equal(ohAudit.counts.matchedActiveHouse, 97);
  assert.deepEqual(ohAudit.unmatchedActiveRoster.senate, []);
  assert.deepEqual(ohAudit.unmatchedActiveRoster.house, []);
  assert.ok(ohAudit.rollVerification.length === ohVotes.rolls.length);
  for (const rv of ohAudit.rollVerification) {
    assert.equal(rv.verified, true);
    assert.equal(rv.officialYeas, rv.recomputedYeas);
    assert.equal(rv.officialNays, rv.recomputedNays);
  }
});

test("every curated bill has official legislature.ohio.gov URL, canonical issue keys, and ZERO bill weights", () => {
  assert.ok(ohBills.bills.length >= 30);
  const forbidden = ["weight", "weightLevel", "isPrimary", "primary"];
  const seenIssues = new Set();
  for (const b of ohBills.bills) {
    assert.equal(ohMod.ohMappingOk(b), true, "mapping invalid: " + b.bill);
    assert.match(b.sourceUrl, /^https:\/\/www\.legislature\.ohio\.gov\/legislation\/136\/[hs]b\d+$/);
    for (const k of forbidden) assert.equal(k in b, false, "forbidden field " + k + " on " + b.bill);
    for (const iss of b.issues) {
      assert.equal(CANONICAL_ISSUES.has(iss.issueKey), true, "non-canonical issueKey: " + iss.issueKey);
      seenIssues.add(iss.issueKey);
      for (const k of forbidden) assert.equal(k in iss, false, "forbidden issue field " + k + " on " + b.bill);
    }
  }
  assert.ok(seenIssues.size >= 25, "expected >= 25 distinct canonical issue keys, got " + seenIssues.size);
});

test("every roll call is non-lopsided (>= 10% minority), verified, and has only active OH voter IDs", () => {
  assert.ok(ohVotes.rolls.length >= 50);
  for (const r of ohVotes.rolls) {
    assert.equal(ohMod.ohLopsided(r.t), false, "lopsided roll included: " + r.b + " " + r.c);
    assert.match(r.u, /^https:\/\/www\.legislature\.ohio\.gov\/legislation\/136\/[hs]b\d+\/votes$/);
    for (const [id, code] of Object.entries(r.v)) {
      assert.equal(ACTIVE_OH_IDS.has(id), true, "non-active OH voter ID: " + id);
      assert.ok(code === "Y" || code === "N", "unexpected vote code: " + code);
    }
  }
});

test("ohCountingRolls matches all stored counting rolls and excludes lopsided rolls", () => {
  const counting = ohMod.ohCountingRolls(ohVotes, ohBills);
  assert.equal(counting.size, ohVotes.rolls.length);
  assert.equal(ohMod.ohLopsided([33, 0, 0]), true);
  assert.equal(ohMod.ohLopsided([23, 10, 0]), false);
});

test("landmark Ohio 136th GA bills have expected canonical issues and directions", () => {
  const byBill = new Map(ohBills.bills.map((b) => [b.bill, b]));
  assert.equal(byBill.get("SB1").issues[0].issueKey, "end_dei");
  assert.equal(byBill.get("SB1").issues[1].issueKey, "union_rights");
  assert.equal(byBill.get("SB1").issues[1].supportMeaning, "yea_opposes");
  assert.equal(byBill.get("SB56").issues[0].issueKey, "cannabis_reform");
  assert.equal(byBill.get("SB56").issues[0].supportMeaning, "yea_opposes");
  assert.equal(byBill.get("SB63").issues[0].issueKey, "ranked_choice_voting");
  assert.equal(byBill.get("SB63").issues[0].supportMeaning, "yea_opposes");
  assert.equal(byBill.get("SB214").issues[0].issueKey, "gun_rights");
  assert.equal(byBill.get("SB293").issues[1].issueKey, "mail_voting");
  assert.equal(byBill.get("SB293").issues[1].supportMeaning, "yea_opposes");
  assert.equal(byBill.get("HB96").issues[0].issueKey, "lower_taxes");
  assert.equal(byBill.get("HB96").issues[1].issueKey, "school_choice");
  assert.equal(byBill.get("HB324").issues[0].issueKey, "mifepristone");
  assert.equal(byBill.get("HB324").issues[0].supportMeaning, "yea_opposes");
});

test("ohStateRecordFrom builds accurate StateRecord for Ohio Senate President and House Speaker", () => {
  const senRec = ohMod.ohStateRecordFrom(ohVotes, ohBills, "rob_mccolley");
  assert.ok(senRec && senRec.total >= 15, "expected Rob McColley to have >= 15 Senate votes");
  assert.equal(senRec.state, "OH");
  assert.equal(senRec.stateName, "Ohio");
  assert.equal(senRec.label, "State record (Ohio General Assembly)");

  const houseRec = ohMod.ohStateRecordFrom(ohVotes, ohBills, "matt_huffman");
  assert.ok(houseRec && houseRec.total >= 25, "expected Matt Huffman to have >= 25 House votes");
  assert.equal(houseRec.votes[0].chamber, "house");
});

test("ohAttachStateRecordFrom builds full StateVotesPage for OH legislator and leaves non-OH untouched", () => {
  const page = ohMod.ohAttachStateRecordFrom(ohVotes, ohBills, null, "matt_huffman", { page: 1, pageSize: 20 });
  assert.ok(page && page.stateRecord);
  assert.equal(page.kind, "state-legislature-votes");
  assert.equal(page.total, page.stateRecord.total);
  assert.equal(page.items.length, 20);
  assert.equal(page.hasMore, true);
  assert.equal(page.items[0].state, "OH");
  assert.equal(page.items[0].counted, true);
  assert.ok(page.items[0].countsToward.length >= 1);

  const untouched = { kind: "other", total: 0, items: [] };
  assert.strictEqual(ohMod.ohAttachStateRecordFrom(ohVotes, ohBills, untouched, "non_oh_rep", { page: 1, pageSize: 20 }), untouched);
});

console.log("\nPassed " + pass + "/" + pass + " Ohio General Assembly voting record tests.");
