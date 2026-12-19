#!/usr/bin/env node
/**
 * Tests for the Rhode Island State record:
 *  - Roster completeness (112 sitting RI legislators: 38 Senate + 74 House; HD 31 vacant)
 *  - db/vr-rhode-island-bills.json schema, canonical issue keys, ZERO weights/levels/primary labels
 *  - db/ri-legislature-votes.json tally consistency, presiding-officer accuracy & departed isolation
 *  - db/ri-legislature-audit.json Tier 2 audit (83/83 exact tallies, >=90% match, 0 unrecognized, passed: true)
 *  - netlify/lib/ri-legislature-votes.ts runtime (riMappingOk, riCountingRolls, riAttachStateRecord)
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-rhode-island-bills.json"), "utf8"));
const votes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ri-legislature-votes.json"), "utf8"));
const audit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ri-legislature-audit.json"), "utf8"));
const issueKeys = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, "db/issue-keys.json"), "utf8")).keys);
const rosterSrc = fs.readFileSync(path.join(ROOT, "roster-seats/rhode-island.js"), "utf8");
const rosterRows = JSON.parse(rosterSrc.match(/var rows = (\{[\s\S]*?\});/)[1]);

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ok  " + name);
}

console.log("Rhode Island State record tests:");

test("roster-seats/rhode-island.js has 38 Senators and 74 sitting Representatives (HD 31 vacant)", () => {
  const sen = Object.entries(rosterRows).filter(([, r]) => r.office === "Rhode Island State Senator");
  const rep = Object.entries(rosterRows).filter(([, r]) => r.office === "Rhode Island State Representative");
  assert.equal(sen.length, 38);
  assert.equal(rep.length, 74);
  assert.ok(rosterRows.famiglietti_ri && rosterRows.famiglietti_ri.district === "SD 4");
  assert.ok(rosterRows.lawson_ri && rosterRows.lawson_ri.district === "SD 14");
  assert.ok(rosterRows.jessica_de_la_cruz && rosterRows.jessica_de_la_cruz.district === "SD 23");
  assert.ok(rosterRows.blazejewski_ri && rosterRows.blazejewski_ri.district === "HD 2");
  assert.ok(rosterRows.shekarchi_ri && rosterRows.shekarchi_ri.district === "HD 23");
  assert.equal(rep.some(([, r]) => r.district === "HD 31"), false, "HD 31 should remain vacant");
});

test("db/vr-rhode-island-bills.json has 35-45 bills, documented _refused, canonical keys, and ZERO weights", () => {
  assert.ok(bills.bills.length >= 35 && bills.bills.length <= 45, "expected 35-45 mapped bills, got " + bills.bills.length);
  assert.ok(Array.isArray(bills._refused) && bills._refused.length >= 5, "expected documented _refused bills");
  const allowedFields = new Set(["issueKey", "supportMeaning", "rationale"]);
  const seenBills = new Set();
  for (const b of bills.bills) {
    assert.ok(/^202[56]-(H|S)\s+\d+$/.test(b.bill), "bad bill ref: " + b.bill);
    assert.ok(!seenBills.has(b.bill), "duplicate bill: " + b.bill);
    seenBills.add(b.bill);
    assert.ok(/^https:\/\/(?:www\.|webserver\.|votes\.|status\.)?rilegislature\.gov\//.test(b.sourceUrl), "sourceUrl must be rilegislature.gov: " + b.sourceUrl);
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

test("db/ri-legislature-votes.json matches tallies 100%, has valid pids, and isolates departed members", () => {
  assert.equal(votes.jurisdiction, "RI");
  assert.ok(votes.rolls.length >= 60, "expected >= 60 official rolls");
  const allPids = new Set(Object.keys(rosterRows));
  for (const r of votes.rolls) {
    assert.ok(r.c === "H" || r.c === "S");
    assert.ok(/^https:\/\/votes\.rilegislature\.gov\//.test(r.u));
    const matched = Object.keys(r.v).length;
    const dep = (r.departed || []).length;
    const tallySum = r.t[0] + r.t[1] + r.t[2];
    assert.equal(matched + dep, tallySum, "tally sum mismatch on " + r.b + " " + r.c);
    const yCount = Object.values(r.v).filter((x) => x === "Y").length + (r.departed || []).filter((d) => d.vote === "Y").length;
    const nCount = Object.values(r.v).filter((x) => x === "N").length + (r.departed || []).filter((d) => d.vote === "N").length;
    assert.equal(yCount, r.t[0], "yea tally mismatch on " + r.b + " " + r.c);
    assert.equal(nCount, r.t[1], "nay tally mismatch on " + r.b + " " + r.c);
    for (const pid of Object.keys(r.v)) {
      assert.ok(allPids.has(pid), "unknown pid in votes: " + pid);
    }
    // Ruggerio (SD 4, died Apr 21, 2025) must NEVER leak into Famiglietti (elected Aug 2025) on 2025 votes
    if (r.c === "S" && r.d < "2025-08-05") {
      assert.equal(r.v.famiglietti_ri, undefined, "Ruggerio 2025 votes must not leak to famiglietti_ri on " + r.b);
    }
  }
});

test("db/ri-legislature-audit.json passes Tier 2 audit (exact tallies, >=90% match, 0 unrecognized)", () => {
  assert.equal(audit.jurisdiction, "RI");
  assert.equal(audit.tier2Criteria.finalPassageOnly, true);
  assert.equal(audit.tier2Criteria.tallyExactMatches, audit.tier2Criteria.sampleSize + "/" + audit.tier2Criteria.sampleSize);
  assert.ok(audit.tier2Criteria.rosterMatchRatePct >= 90);
  assert.equal(audit.tier2Criteria.passed, true);
  assert.equal(audit.summary.unrecognizedRows, 0);
});

const tmpOut = path.join(os.tmpdir(), "ri-lib-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/ri-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const mod = await import(pathToFileURL(tmpOut).href);

test("riMappingOk rejects weights, primary labels, and non-rilegislature.gov URLs", () => {
  assert.equal(mod.riMappingOk(bills.bills[0]), true);
  assert.equal(mod.riMappingOk({
    ...bills.bills[0],
    issues: [{ ...bills.bills[0].issues[0], weight: 2 }]
  }), false);
  assert.equal(mod.riMappingOk({
    ...bills.bills[0],
    issues: [{ ...bills.bills[0].issues[0], isPrimary: true }]
  }), false);
  assert.equal(mod.riMappingOk({
    ...bills.bills[0],
    sourceUrl: "https://example.com/bill"
  }), false);
});

test("riAttachStateRecord attaches State record for RI Senators, Representatives, and mid-session SD 4 replacement", () => {
  for (const pid of ["lawson_ri", "jessica_de_la_cruz", "blazejewski_ri", "shekarchi_ri", "chippendale_ri", "abney_ri"]) {
    const page = mod.riAttachStateRecord(null, pid, { page: 1, pageSize: 50 });
    assert.ok(page && page.stateRecord, "expected stateRecord for " + pid);
    assert.equal(page.stateRecord.state, "RI");
    assert.equal(page.stateRecord.label, "State record (Rhode Island General Assembly)");
    const minV = pid === "shekarchi_ri" ? 15 : 25;
    assert.ok(page.stateRecord.votes.length >= minV, "expected >=" + minV + " counting votes for " + pid + ", got " + page.stateRecord.votes.length);
    for (const v of page.stateRecord.votes) {
      assert.ok(v.position === "yea" || v.position === "nay");
      assert.ok(/^https:\/\/votes\.rilegislature\.gov\//.test(v.sourceUrl));
      assert.ok(v.issues.length > 0);
    }
  }
  // Mid-session SD 4 replacement Stefano Famiglietti (seated after Aug 2025 special election) gets 2026 votes only
  const famPage = mod.riAttachStateRecord(null, "famiglietti_ri", { page: 1, pageSize: 50 });
  assert.ok(famPage && famPage.stateRecord, "expected stateRecord for famiglietti_ri");
  assert.ok(famPage.stateRecord.votes.length >= 10, "expected >=10 2026 counting votes for famiglietti_ri");
  assert.ok(famPage.stateRecord.votes.every((v) => v.date >= "2026-01-01"), "famiglietti_ri must only have 2026 votes");
  // Non-RI member returns null unchanged
  assert.equal(mod.riAttachStateRecord(null, "peter_wirth", { page: 1, pageSize: 50 }), null);
});

console.log("\nAll " + pass + " Rhode Island State record tests passed.");

fs.rmSync(tmpOut, { force: true });
