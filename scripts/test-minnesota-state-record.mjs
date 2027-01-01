#!/usr/bin/env node
/**
 * Comprehensive verification suite for the Minnesota State Record
 * (94th Minnesota Legislature, 2025–2026):
 *   - db/vr-minnesota-bills.json (hand-reviewed mappings, zero weights, canonical keys, official URLs)
 *   - db/mn-legislature-votes.json (66 official House & Senate floor roll calls, tally integrity, roster integrity)
 *   - db/mn-legislature-audit.json (100% roster match, 100% tally verification)
 *   - netlify/lib/mn-legislature-votes.ts (runtime bundle test via esbuild)
 *   - netlify/functions/voting-record.mts (wired mnAttachStateRecord)
 *
 * Usage: node scripts/test-minnesota-state-record.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-minnesota-bills.json"), "utf8"));
const votes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/mn-legislature-votes.json"), "utf8"));
const audit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/mn-legislature-audit.json"), "utf8"));
const issueMapSrc = fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8");
const canonicalKeys = new Set([...issueMapSrc.matchAll(/^\s*([a-z][a-z0-9_]{1,47})\s*:\s*\{/gm)].map((m) => m[1]));

const rosterSrc = fs.readFileSync(path.join(ROOT, "roster-seats/minnesota.js"), "utf8");
const rosterRows = JSON.parse(rosterSrc.match(/var rows = (\{[\s\S]*?\n  \});/)[1]);
const HOUSE_OFFICES = new Set(["Minnesota State Representative", "State House Speaker"]);
const SENATE_OFFICES = new Set(["Minnesota State Senator", "State Senate Majority Leader"]);
const houseRoster = new Set(Object.entries(rosterRows).filter(([, r]) => r.state === "Minnesota" && HOUSE_OFFICES.has(r.office)).map(([id]) => id));
const senateRoster = new Set(Object.entries(rosterRows).filter(([, r]) => r.state === "Minnesota" && SENATE_OFFICES.has(r.office)).map(([id]) => id));
// Members who left after the recorded rolls keep their own ids on those votes, so a voter
// may also be a Former Minnesota legislator in cmp-data.js (roster-seats lists sitting members only).
const cmpWin = {};
new Function("window", fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"))(cmpWin);
const formerMn = (office) => Object.entries(cmpWin.CMP_DATA).filter(([, p]) => p.state === "Minnesota" && p.office === "Former " + office).map(([id]) => id);
for (const id of formerMn("Minnesota State Representative")) houseRoster.add(id);
for (const id of formerMn("Minnesota State Senator")) senateRoster.add(id);

const FORBIDDEN_FIELDS = ["weight", "weightLevel", "isPrimary", "primary"];
const lopsided = (t) => {
  const y = (t && t[0]) || 0, n = (t && t[1]) || 0;
  return y + n <= 0 || Math.min(y, n) / (y + n) < 0.1;
};

let pass = 0;
function test(name, fn) {
  try {
    fn();
    pass++;
    console.log("  PASS:", name);
  } catch (err) {
    console.error("  FAIL:", name, "\n   ", err.message);
    process.exitCode = 1;
  }
}

console.log("=== Minnesota State Record Tests ===");

test("db/vr-minnesota-bills.json: 33 mapped bills, zero bill weights, canonical issue keys, official URLs", () => {
  assert.equal(bills.bills.length, 33);
  const seenBills = new Set();
  for (const b of bills.bills) {
    assert.match(b.bill, /^(HF|SF) \d+$/, "bad bill ref: " + b.bill);
    assert.ok(!seenBills.has(b.bill), "duplicate bill: " + b.bill);
    seenBills.add(b.bill);
    assert.match(b.sourceUrl, /^https:\/\/(?:www\.)?revisor\.mn\.gov\//, "non-official sourceUrl: " + b.sourceUrl);
    assert.ok(Array.isArray(b.issues) && b.issues.length > 0, "no issues on " + b.bill);
    for (const iss of b.issues) {
      for (const f of FORBIDDEN_FIELDS) assert.ok(!(f in iss), "forbidden field " + f + " on " + b.bill);
      assert.deepEqual(Object.keys(iss).sort(), ["issueKey", "rationale", "supportMeaning"]);
      assert.ok(canonicalKeys.has(iss.issueKey), "non-canonical issueKey: " + iss.issueKey);
      assert.match(iss.supportMeaning, /^(yea_supports|yea_opposes)$/);
      assert.ok(typeof iss.rationale === "string" && iss.rationale.trim().length >= 20);
    }
  }
});

test("db/mn-legislature-votes.json: 66 rolls (33 House + 33 Senate), exact tallies, 100% roster match", () => {
  assert.equal(Object.keys(votes.bills).length, 33);
  assert.equal(votes.rolls.length, 66);
  const matchedH = new Set();
  const matchedS = new Set();
  for (const r of votes.rolls) {
    assert.ok(r.c === "H" || r.c === "S");
    assert.match(r.d, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(r.u, /^https:\/\/(?:www\.)?(?:house\.mn\.gov|mnsenate\.gov|senate\.mn|revisor\.mn\.gov)\//);
    assert.ok(!lopsided(r.t), "lopsided roll included: " + r.b + " " + r.c);
    const allowed = r.c === "H" ? houseRoster : senateRoster;
    let y = 0, n = 0;
    for (const [id, code] of Object.entries(r.v)) {
      assert.ok(allowed.has(id), "voter " + id + " not in MN " + r.c + " roster");
      assert.ok(code === "Y" || code === "N");
      if (code === "Y") y++;
      else n++;
      if (r.c === "H") matchedH.add(id);
      else matchedS.add(id);
    }
    const dep = Array.isArray(r.departed) ? r.departed : [];
    const dy = dep.filter((x) => x.vote === "Y").length;
    const dn = dep.filter((x) => x.vote === "N").length;
    assert.equal(y + dy, r.t[0], "yea tally mismatch on " + r.b + " " + r.c);
    assert.equal(n + dn, r.t[1], "nay tally mismatch on " + r.b + " " + r.c);
  }
  assert.equal(matchedH.size, 134, "expected 134/134 House profiles matched");
  assert.equal(matchedS.size, 67, "expected 67/67 Senate profiles matched");
});

test("db/mn-legislature-audit.json: 100% tally verification and 100% roster match", () => {
  assert.equal(audit.summary.mappedBills, 33);
  assert.equal(audit.summary.totalRolls, 66);
  assert.equal(audit.summary.unrecognizedNames, 0);
  assert.equal(audit.summary.allTalliesVerified, true);
  assert.ok(audit.sample.every((r) => r.tallyVerified && r.unrecognized === 0));
  assert.ok(audit.sample.every((r) => r.tally[0] === r.billPageTally[0] && r.tally[1] === r.billPageTally[1]));
  assert.equal(audit.rosterMatch.fullDatasetMatchRatePct, 100);
  assert.equal(audit.rosterMatch.houseMatchedProfiles, 134);
  assert.equal(audit.rosterMatch.senateMatchedProfiles, 67);
});

test("netlify/functions/voting-record.mts wires mnAttachStateRecord", () => {
  const vrSrc = fs.readFileSync(path.join(ROOT, "netlify/functions/voting-record.mts"), "utf8");
  assert.ok(vrSrc.includes('from "../lib/mn-legislature-votes.js"'));
  assert.ok(vrSrc.includes("mnAttachStateRecord("));
});

// Bundle and runtime-test netlify/lib/mn-legislature-votes.ts
const tmpOut = path.join(os.tmpdir(), "test-mn-lib-" + Date.now() + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/mn-legislature-votes.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: tmpOut,
});
const mod = await import(pathToFileURL(tmpOut).href);
fs.unlinkSync(tmpOut);

test("netlify/lib/mn-legislature-votes.ts runtime: mnMappingOk rejects weights & non-official URLs", () => {
  assert.equal(mod.mnMappingOk(bills.bills[0]), true);
  assert.ok(bills.bills.every((b) => mod.mnMappingOk(b)));
  const badWeight = structuredClone(bills.bills[0]);
  badWeight.issues[0].weight = 2;
  assert.equal(mod.mnMappingOk(badWeight), false);
  const badPrimary = structuredClone(bills.bills[0]);
  badPrimary.issues[0].isPrimary = true;
  assert.equal(mod.mnMappingOk(badPrimary), false);
  const badUrl = { ...bills.bills[0], sourceUrl: "https://example.com/bill" };
  assert.equal(mod.mnMappingOk(badUrl), false);
});

test("netlify/lib/mn-legislature-votes.ts runtime: mnLopsided & mnCountingRolls count all 66 rolls", () => {
  assert.equal(mod.mnLopsided([130, 4, 0]), true);
  assert.equal(mod.mnLopsided([91, 9, 0]), true);
  assert.equal(mod.mnLopsided([90, 10, 0]), false);
  const counting = mod.mnCountingRolls(votes, bills);
  assert.equal(counting.size, 66);
  for (const i of counting.keys()) assert.ok(!lopsided(votes.rolls[i].t));
});

test("netlify/lib/mn-legislature-votes.ts runtime: mnAttachStateRecord builds page for House Speaker, Senate Majority Leader & rank-and-file", () => {
  for (const id of ["lisa_demuth", "erin_murphy", "acomb_mn", "abeler_mn"]) {
    const p = mod.mnAttachStateRecord(null, id, { page: 1, pageSize: 20 });
    assert.ok(p && p.stateRecord && p.stateRecord.state === "MN", "no Minnesota record for " + id);
    assert.equal(p.stateRecord.label, "State record (Minnesota Legislature)");
    assert.deepEqual(p.states, [{ code: "MN", name: "Minnesota" }]);
    assert.ok(p.stateRecord.votes.length >= 25, "expected >=25 counting votes for " + id + ", got " + p.stateRecord.votes.length);
    assert.ok(p.stateRecord.votes.every((v) => v.issues.every((x) => !("weight" in x) && !("isPrimary" in x) && !("weightLevel" in x) && !("primary" in x))));
    assert.ok(p.stateRecord.votes.every((v) => !lopsided([v.tally.yes, v.tally.no])));
    console.log("      " + id + ": " + p.stateRecord.votes.length + " counting votes");
  }
  // Non-Minnesota politician returns null unchanged
  assert.equal(mod.mnAttachStateRecord(null, "matt_hall", { page: 1, pageSize: 20 }), null);
});

if (process.exitCode) process.exit(process.exitCode);
console.log("\n" + pass + " passed, 0 failed");
