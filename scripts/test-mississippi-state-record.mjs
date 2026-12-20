#!/usr/bin/env node
/**
 * Comprehensive verification suite for the Mississippi State Record
 * (Mississippi Legislature, 2025–2026 Regular Sessions):
 *   - db/vr-mississippi-bills.json (hand-reviewed mappings, zero weights, canonical keys, official URLs)
 *   - db/ms-legislature-votes.json (66 official House & Senate floor roll calls, tally integrity, roster integrity)
 *   - db/ms-legislature-audit.json (100% roster match, 100% tally verification)
 *   - netlify/lib/ms-legislature-votes.ts (runtime bundle test via esbuild)
 *   - netlify/functions/voting-record.mts (wired msAttachStateRecord)
 *
 * Usage: node scripts/test-mississippi-state-record.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-mississippi-bills.json"), "utf8"));
const votes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ms-legislature-votes.json"), "utf8"));
const audit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ms-legislature-audit.json"), "utf8"));
const issueMapSrc = fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8");
const canonicalKeys = new Set([...issueMapSrc.matchAll(/^\s*([a-z][a-z0-9_]{1,47})\s*:\s*\{/gm)].map((m) => m[1]));

const rosterSrc = fs.readFileSync(path.join(ROOT, "roster-seats/mississippi.js"), "utf8");
const rosterRows = JSON.parse(rosterSrc.match(/var rows = (\{[\s\S]*?\n  \});/)[1]);
const houseRoster = new Set(Object.entries(rosterRows).filter(([, r]) => r.state === "Mississippi" && r.office === "Mississippi State Representative").map(([id]) => id));
const senateRoster = new Set(Object.entries(rosterRows).filter(([, r]) => r.state === "Mississippi" && r.office === "Mississippi State Senator").map(([id]) => id));

const FORBIDDEN_FIELDS = ["weight", "weightLevel", "isPrimary", "primary"];
const lopsided = (t) => {
  const y = t[0] || 0, n = t[1] || 0;
  return y + n <= 0 || Math.min(y, n) / (y + n) < 0.1;
};

let pass = 0;
const test = (name, fn) => {
  fn();
  pass++;
  console.log("  ok  " + name);
};

test("Mississippi roster has 120 active House + 51 active Senate members", () => {
  assert.equal(houseRoster.size, 120);
  assert.equal(senateRoster.size, 51);
});

test("db/vr-mississippi-bills.json schema, canonical keys, official URLs, ZERO weights", () => {
  assert.ok(Array.isArray(bills.bills) && bills.bills.length === 33, "expected 33 enacted bills");
  const seen = new Set();
  const uniqueKeys = new Set();
  for (const b of bills.bills) {
    assert.match(b.bill, /^(HB|SB) \d+$/, "bad bill ref: " + b.bill);
    assert.ok(!seen.has(b.bill), "duplicate bill: " + b.bill);
    seen.add(b.bill);
    assert.match(b.sourceUrl, /^https:\/\/billstatus\.ls\.state\.ms\.us\//, "non-official URL: " + b.sourceUrl);
    assert.ok(Array.isArray(b.issues) && b.issues.length > 0, "no issues on " + b.bill);
    for (const iss of b.issues) {
      for (const f of FORBIDDEN_FIELDS) assert.ok(!(f in iss), "forbidden field " + f + " on " + b.bill);
      assert.deepEqual(Object.keys(iss).sort(), ["issueKey", "rationale", "supportMeaning"]);
      assert.ok(canonicalKeys.has(iss.issueKey), "non-canonical issueKey: " + iss.issueKey);
      assert.match(iss.supportMeaning, /^(yea_supports|yea_opposes)$/);
      assert.ok(iss.rationale.trim().length >= 20, "short rationale on " + b.bill);
      uniqueKeys.add(iss.issueKey);
    }
  }
  assert.ok(uniqueKeys.size >= 25, "expected diverse canonical issue coverage, got " + uniqueKeys.size);
});

test("db/ms-legislature-votes.json has 66 rolls (33H + 33S), exact tallies, 100% active roster match", () => {
  assert.equal(votes._meta.state, "MS");
  assert.equal(votes._meta.billCount, 33);
  assert.equal(votes._meta.rollCount, 66);
  assert.equal(votes.rolls.length, 66);

  const seenHouse = new Set();
  const seenSenate = new Set();
  let counting = 0;

  for (const r of votes.rolls) {
    assert.ok(votes.bills[r.b], "roll references unknown bill: " + r.b);
    assert.ok(r.c === "H" || r.c === "S");
    assert.match(r.d, /^202[56]-\d{2}-\d{2}$/, "bad date: " + r.d);
    assert.match(r.u, /^https:\/\/billstatus\.ls\.state\.ms\.us\//, "non-official roll URL: " + r.u);
    if (!lopsided(r.t)) counting++;

    let y = 0, n = 0;
    const allowed = r.c === "H" ? houseRoster : senateRoster;
    for (const [pid, code] of Object.entries(r.v)) {
      assert.ok(allowed.has(pid), "voter " + pid + " not on active MS " + r.c + " roster");
      assert.ok(code === "Y" || code === "N" || code === "A");
      if (code === "Y") y++;
      if (code === "N") n++;
      if (r.c === "H") seenHouse.add(pid);
      else seenSenate.add(pid);
    }
    for (const dep of r.departed || []) {
      if (dep.vote === "Y") y++;
      if (dep.vote === "N") n++;
    }
    assert.equal(y, r.t[0], "Yeas mismatch on " + r.b + " " + r.c + ": " + y + " vs " + r.t[0]);
    assert.equal(n, r.t[1], "Nays mismatch on " + r.b + " " + r.c + ": " + n + " vs " + r.t[1]);
  }

  assert.equal(seenHouse.size, houseRoster.size, "expected 100% House roster coverage");
  assert.equal(seenSenate.size, senateRoster.size, "expected 100% Senate roster coverage");
  assert.equal(counting, 59, "expected 59 counting contested rolls");
});

test("db/ms-legislature-audit.json confirms 100% roster match and 0 unrecognized names", () => {
  assert.equal(audit.state, "MS");
  assert.equal(audit.summary.mappedBills, 33);
  assert.equal(audit.summary.totalRolls, 66);
  assert.equal(audit.summary.unrecognizedNames, 0);
  assert.equal(audit.summary.allTalliesVerified, true);
  assert.equal(audit.rosterMatch.houseMatchRatePct, 100);
  assert.equal(audit.rosterMatch.senateMatchRatePct, 100);
  assert.equal(audit.rosterMatch.fullDatasetMatchRatePct, 100);
});

const tmpOut = path.join(os.tmpdir(), "test-ms-lib-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/ms-legislature-votes.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: tmpOut,
});
const msMod = await import(pathToFileURL(tmpOut).href);
fs.unlinkSync(tmpOut);

test("netlify/lib/ms-legislature-votes.ts builds StateRecord for Speaker Jason White (House) and Sen. Josh Harkins (Senate)", () => {
  const housePage = msMod.msAttachStateRecord(null, "white_ms", { page: 1, pageSize: 50 });
  assert.ok(housePage && housePage.stateRecord, "expected MS House StateRecord for white_ms");
  assert.equal(housePage.stateRecord.state, "MS");
  assert.equal(housePage.states[0].code, "MS");
  assert.ok(housePage.stateRecord.votes.length >= 25, "expected >=25 counting House votes for white_ms");

  const senatePage = msMod.msAttachStateRecord(null, "harkins_ms", { page: 1, pageSize: 50 });
  assert.ok(senatePage && senatePage.stateRecord, "expected MS Senate StateRecord for harkins_ms");
  assert.equal(senatePage.stateRecord.state, "MS");
  assert.ok(senatePage.stateRecord.votes.length >= 25, "expected >=25 counting Senate votes for harkins_ms");
});

test("netlify/lib/ms-legislature-votes.ts rejects any mapping with forbidden weight/primary fields", () => {
  assert.equal(msMod.msMappingOk({
    bill: "HB 1",
    sourceUrl: "https://billstatus.ls.state.ms.us/2025/pdf/history/HB/HB0001.xml",
    issues: [{ issueKey: "lower_taxes", supportMeaning: "yea_supports", rationale: "Cuts state individual income tax rates.", weight: 100 }],
  }), false);
  assert.equal(msMod.msMappingOk({
    bill: "HB 1",
    sourceUrl: "https://billstatus.ls.state.ms.us/2025/pdf/history/HB/HB0001.xml",
    issues: [{ issueKey: "lower_taxes", supportMeaning: "yea_supports", rationale: "Cuts state individual income tax rates.", isPrimary: true }],
  }), false);
});

test("netlify/functions/voting-record.mts imports and attaches msAttachStateRecord", () => {
  const vr = fs.readFileSync(path.join(ROOT, "netlify/functions/voting-record.mts"), "utf8");
  assert.ok(vr.includes('import { msAttachStateRecord } from "../lib/ms-legislature-votes.js";'));
  assert.ok(vr.includes("msAttachStateRecord("));
});

console.log("\n" + pass + " passed, 0 failed");
