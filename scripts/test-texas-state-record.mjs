#!/usr/bin/env node
/**
 * Tests for the Texas State record (89th Texas Legislature, 2025 Regular Session):
 *  - Roster audit (roster-seats/texas.js: 28 sitting Senators + 144 sitting Representatives)
 *  - db/vr-texas-bills.json schema, canonical issue keys, capitol.texas.gov URLs, ZERO weights/levels/primary labels
 *  - db/tx-legislature-votes.json exact tally verification & departed member isolation (0 leakage to successors)
 *  - db/tx-legislature-audit.json 30/30 Tier 2 audit (15 House + 15 Senate, >=90% match, passed: true)
 *  - netlify/lib/tx-legislature-votes.ts runtime (txMappingOk, txLopsided, txCountingRolls, txAttachStateRecord)
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-texas-bills.json"), "utf8"));
const votes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/tx-legislature-votes.json"), "utf8"));
const audit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/tx-legislature-audit.json"), "utf8"));
const issueKeys = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, "db/issue-keys.json"), "utf8")).keys);
const rosterSrc = fs.readFileSync(path.join(ROOT, "roster-seats/texas.js"), "utf8");
const rosterRows = JSON.parse(rosterSrc.match(/var rows = (\{[\s\S]*?\n  \});/)[1]);

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ok  " + name);
}

console.log("Texas State record tests:");

test("roster-seats/texas.js has 28 sitting Senators and 144 sitting Representatives", () => {
  const sen = Object.entries(rosterRows).filter(
    ([, r]) => r.office === "Texas State Senator" || r.office === "State Senator"
  );
  const rep = Object.entries(rosterRows).filter(
    ([, r]) =>
      r.office === "Texas State Representative" ||
      r.office === "State House Speaker" ||
      r.office === "State House Democratic Caucus Chair"
  );
  assert.equal(sen.length, 28);
  assert.equal(rep.length, 144);
  assert.ok(rosterRows.dustin_burrows && rosterRows.dustin_burrows.district === "HD 83");
  assert.ok(rosterRows.gene_wu && rosterRows.gene_wu.district === "HD 137");
  assert.ok(rosterRows.bettencourt_tx && rosterRows.bettencourt_tx.district === "SD 7");
  assert.ok(rosterRows.alvarado_tx && rosterRows.alvarado_tx.district === "SD 6");
  assert.ok(rosterRows.ligon_tx && rosterRows.ligon_tx.district === "SD 4");
  assert.ok(rosterRows.rehmet_tx && rosterRows.rehmet_tx.district === "SD 9");
});

test("db/vr-texas-bills.json has 35-50 bills, documented _refused, canonical keys, and ZERO weights", () => {
  assert.ok(bills.bills.length >= 35 && bills.bills.length <= 50, "expected 35-50 mapped bills, got " + bills.bills.length);
  assert.ok(Array.isArray(bills._refused) && bills._refused.length >= 5, "expected documented _refused bills");
  const allowedFields = new Set(["issueKey", "supportMeaning", "rationale"]);
  const seenBills = new Set();
  for (const b of bills.bills) {
    assert.ok(/^(HB|SB|HJR|SJR)\s+\d+$/.test(b.bill), "bad bill ref: " + b.bill);
    assert.ok(!seenBills.has(b.bill), "duplicate bill: " + b.bill);
    seenBills.add(b.bill);
    assert.ok(/^https:\/\/(?:www\.)?capitol\.texas\.gov\//.test(b.sourceUrl), "sourceUrl must be capitol.texas.gov: " + b.sourceUrl);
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

test("db/tx-legislature-votes.json exact tallies, roster membership, and departed isolation (0 leakage)", () => {
  assert.equal(votes.state, "TX");
  assert.ok(Array.isArray(votes.rolls) && votes.rolls.length === 90, "expected 90 rolls, got " + votes.rolls.length);
  const validIds = new Set(Object.keys(rosterRows));
  let matched = 0,
    departed = 0;
  for (const r of votes.rolls) {
    assert.ok(r.c === "H" || r.c === "S");
    assert.ok(
      /^https:\/\/(?:(?:www\.)?capitol|journals\.(?:house|senate))\.texas\.gov\//.test(r.u),
      "roll url must be official texas.gov: " + r.u
    );
    let y = 0,
      n = 0,
      a = 0;
    for (const [pid, code] of Object.entries(r.v)) {
      assert.ok(validIds.has(pid), "voter ID not in roster-seats/texas.js: " + pid);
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
    assert.deepEqual([y, n, a], r.t, "tally mismatch on " + r.b + " " + r.c + " " + r.d);
    // Departed leakage guards: post-session special election Senators must have 0 votes
    assert.equal(r.v.ligon_tx, undefined, "Brandon Creighton vote leaked to ligon_tx on " + r.b);
    assert.equal(r.v.rehmet_tx, undefined, "Kelly Hancock vote leaked to rehmet_tx on " + r.b);
  }
  const pct = (matched / (matched + departed)) * 100;
  assert.ok(pct >= 90, "full dataset match rate below 90%: " + pct.toFixed(2));
});

test("db/tx-legislature-audit.json passes 30-roll Tier 2 audit (15 House + 15 Senate, >=90% match)", () => {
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
    assert.equal(s.tallyExactMatch, true);
    assert.equal(s.unrecognizedVoters, 0);
  }
});

// Bundle and test netlify/lib/tx-legislature-votes.ts runtime
const tmpOut = path.join(os.tmpdir(), "tx-lib-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/tx-legislature-votes.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: tmpOut,
});
const mod = await import(pathToFileURL(tmpOut).href);
fs.unlinkSync(tmpOut);

test("txMappingOk rejects weights, levels, primary labels, and non-capitol.texas.gov URLs", () => {
  assert.equal(mod.txMappingOk(bills.bills[0]), true);
  assert.equal(mod.txMappingOk({ ...bills.bills[0], sourceUrl: "https://example.com/bill" }), false);
  assert.equal(
    mod.txMappingOk({
      ...bills.bills[0],
      issues: [{ ...bills.bills[0].issues[0], weight: 2 }],
    }),
    false
  );
  assert.equal(
    mod.txMappingOk({
      ...bills.bills[0],
      issues: [{ ...bills.bills[0].issues[0], weightLevel: "high" }],
    }),
    false
  );
  assert.equal(
    mod.txMappingOk({
      ...bills.bills[0],
      issues: [{ ...bills.bills[0].issues[0], isPrimary: true }],
    }),
    false
  );
});

test("txCountingRolls counts all 90 contested rolls and txLopsided flags <10% losing side", () => {
  const counting = mod.txCountingRolls(votes, bills);
  assert.equal(counting.size, 90);
  assert.equal(mod.txLopsided([31, 0, 0]), true);
  assert.equal(mod.txLopsided([29, 2, 0]), true);
  assert.equal(mod.txLopsided([27, 4, 0]), false);
  assert.equal(mod.txLopsided([86, 61, 0]), false);
});

test("txAttachStateRecord attaches State record for sitting TX legislators and isolates post-session successors", () => {
  // House Speaker Dustin Burrows (R, HD 83)
  const burrows = mod.txAttachStateRecord(null, "dustin_burrows", { page: 1, pageSize: 20 });
  assert.ok(burrows && burrows.stateRecord);
  assert.equal(burrows.stateRecord.state, "TX");
  assert.equal(burrows.stateRecord.label, "State record (Texas Legislature)");
  assert.ok(burrows.stateRecord.votes.length >= 1, "expected counting votes for Speaker Burrows");
  assert.equal(burrows.stateRecord.votes[0].chamberLabel, "Texas House");

  // House Democratic Leader Gene Wu (D, HD 137)
  const wu = mod.txAttachStateRecord(null, "gene_wu", { page: 1, pageSize: 20 });
  assert.ok(wu && wu.stateRecord);
  assert.ok(wu.stateRecord.votes.length >= 35, "expected >=35 votes for Leader Wu, got " + wu.stateRecord.votes.length);
  assert.equal(wu.stateRecord.votes[0].chamberLabel, "Texas House");

  // Sen. Paul Bettencourt (R, SD 7)
  const bettencourt = mod.txAttachStateRecord(null, "bettencourt_tx", { page: 1, pageSize: 20 });
  assert.ok(bettencourt && bettencourt.stateRecord);
  assert.ok(bettencourt.stateRecord.votes.length >= 40, "expected >=40 votes for Sen. Bettencourt, got " + bettencourt.stateRecord.votes.length);
  assert.equal(bettencourt.stateRecord.votes[0].chamberLabel, "Texas Senate");

  // Sen. Carol Alvarado (D, SD 6)
  const alvarado = mod.txAttachStateRecord(null, "alvarado_tx", { page: 1, pageSize: 20 });
  assert.ok(alvarado && alvarado.stateRecord);
  assert.ok(alvarado.stateRecord.votes.length >= 40, "expected >=40 votes for Sen. Alvarado, got " + alvarado.stateRecord.votes.length);
  assert.equal(alvarado.stateRecord.votes[0].chamberLabel, "Texas Senate");

  // Post-session special election Senators -> null (zero leaked votes)
  assert.equal(mod.txAttachStateRecord(null, "ligon_tx", { page: 1, pageSize: 20 }), null);
  assert.equal(mod.txAttachStateRecord(null, "rehmet_tx", { page: 1, pageSize: 20 }), null);

  // Non-TX legislator -> unchanged null
  assert.equal(mod.txAttachStateRecord(null, "not_tx_member", { page: 1, pageSize: 20 }), null);
});

console.log("\nAll " + pass + " Texas State record tests passed.");
