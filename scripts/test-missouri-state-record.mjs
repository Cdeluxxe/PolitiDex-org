#!/usr/bin/env node
/**
 * Comprehensive verification suite for the Missouri State Record
 * (Missouri General Assembly, 103rd GA, 2025–2026 Regular Sessions):
 *   - db/vr-missouri-bills.json (hand-reviewed mappings, canonical keys, official URLs, exact issue schema)
 *   - db/mo-legislature-votes.json (72 official House & Senate floor roll calls, tally integrity, roster integrity)
 *   - db/mo-legislature-audit.json (100% roster match, 100% tally verification)
 *   - netlify/lib/mo-legislature-votes.ts (runtime bundle test via esbuild)
 *   - netlify/functions/voting-record.mts (wired moAttachStateRecord)
 *
 * Usage: node scripts/test-missouri-state-record.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-missouri-bills.json"), "utf8"));
const votes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/mo-legislature-votes.json"), "utf8"));
const audit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/mo-legislature-audit.json"), "utf8"));
const issueMapSrc = fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8");
const canonicalKeys = new Set([...issueMapSrc.matchAll(/^\s*([a-z][a-z0-9_]{1,47})\s*:\s*\{/gm)].map((m) => m[1]));

const rosterSrc = fs.readFileSync(path.join(ROOT, "roster-seats/missouri.js"), "utf8");
const rosterRows = JSON.parse(rosterSrc.match(/var rows = (\{[\s\S]*?\n  \});/)[1]);
const houseRoster = new Set(
  Object.entries(rosterRows)
    .filter(([, r]) => r.state === "Missouri" && (r.office === "Missouri State Representative" || r.office === "State House Speaker"))
    .map(([id]) => id)
);
const senateRoster = new Set(
  Object.entries(rosterRows)
    .filter(([, r]) => r.state === "Missouri" && r.office === "Missouri State Senator")
    .map(([id]) => id)
);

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

test("Missouri roster has 154 active House + 32 active Senate members (186 total)", () => {
  assert.equal(houseRoster.size, 154);
  assert.equal(senateRoster.size, 32);
  assert.ok(houseRoster.has("jon_patterson"), "expected Speaker Jon Patterson on House roster");
});

test("db/vr-missouri-bills.json schema, canonical keys, official URLs, exact 3-field issue rows", () => {
  assert.ok(Array.isArray(bills.bills) && bills.bills.length === 36, "expected 36 enacted bills");
  const seen = new Set();
  const uniqueKeys = new Set();
  for (const b of bills.bills) {
    assert.match(b.bill, /^(HB|SB) \d+$/, "bad bill ref: " + b.bill);
    assert.ok(!seen.has(b.bill), "duplicate bill: " + b.bill);
    seen.add(b.bill);
    assert.match(b.sourceUrl, /^https:\/\/(www\.)?(senate|house)\.mo\.gov\//, "non-official URL: " + b.sourceUrl);
    assert.ok(Array.isArray(b.issues) && b.issues.length > 0, "no issues on " + b.bill);
    for (const iss of b.issues) {
      assert.deepEqual(Object.keys(iss).sort(), ["issueKey", "rationale", "supportMeaning"]);
      assert.ok(canonicalKeys.has(iss.issueKey), "non-canonical issueKey: " + iss.issueKey);
      assert.match(iss.supportMeaning, /^(yea_supports|yea_opposes)$/);
      assert.ok(iss.rationale.trim().length >= 20, "short rationale on " + b.bill);
      uniqueKeys.add(iss.issueKey);
    }
  }
  assert.ok(uniqueKeys.size >= 30, "expected >=30 canonical issue keys, got " + uniqueKeys.size);
});

test("db/mo-legislature-votes.json has 72 rolls (36H + 36S), exact tallies, 100% active roster match", () => {
  assert.equal(votes._meta.state, "MO");
  assert.equal(votes._meta.billCount, 36);
  assert.equal(votes._meta.rollCount, 72);
  assert.equal(votes.rolls.length, 72);

  const seenHouse = new Set();
  const seenSenate = new Set();
  let counting = 0;

  for (const r of votes.rolls) {
    assert.ok(votes.bills[r.b], "roll references unknown bill: " + r.b);
    assert.ok(r.c === "H" || r.c === "S");
    assert.match(r.d, /^202[56]-\d{2}-\d{2}$/, "bad date: " + r.d);
    assert.match(r.u, /^https:\/\/(www\.)?(senate|house|documents\.house)\.mo\.gov\//, "non-official roll URL: " + r.u);
    if (!lopsided(r.t)) counting++;

    let y = 0, n = 0;
    for (const [id, code] of Object.entries(r.v)) {
      if (r.c === "H") {
        assert.ok(houseRoster.has(id), "non-House roster id in House roll: " + id);
        seenHouse.add(id);
      } else {
        assert.ok(senateRoster.has(id), "non-Senate roster id in Senate roll: " + id);
        seenSenate.add(id);
      }
      if (code === "Y") y++;
      else if (code === "N") n++;
    }
    const depY = (r.departed || []).filter((d) => d.vote === "Y").length;
    const depN = (r.departed || []).filter((d) => d.vote === "N").length;
    assert.equal(y + depY, r.t[0], `House/Senate Y tally mismatch on ${r.b} ${r.c}: ${y}+${depY} !== ${r.t[0]}`);
    assert.equal(n + depN, r.t[1], `House/Senate N tally mismatch on ${r.b} ${r.c}: ${n}+${depN} !== ${r.t[1]}`);
  }

  assert.equal(seenHouse.size, 154, "expected 100% House roster match (154/154)");
  assert.equal(seenSenate.size, 32, "expected 100% Senate roster match (32/32)");
  assert.equal(counting, audit.summary.countingRolls);
});

test("db/mo-legislature-audit.json confirms 100% roster match and 0 unrecognized names", () => {
  assert.equal(audit.state, "MO");
  assert.equal(audit.summary.unrecognizedNames, 0);
  assert.equal(audit.summary.allTalliesVerified, true);
  assert.equal(audit.rosterMatch.houseMatchRatePct, 100);
  assert.equal(audit.rosterMatch.senateMatchRatePct, 100);
  assert.equal(audit.rosterMatch.fullDatasetMatchRatePct, 100);
});

const tmpFile = path.join(os.tmpdir(), "mo-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/mo-legislature-votes.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: tmpFile,
});
const moMod = await import(pathToFileURL(tmpFile).href);
fs.rmSync(tmpFile, { force: true });

test("netlify/lib/mo-legislature-votes.ts builds StateRecord for Speaker Jon Patterson (House) and Sen. Jason Bean (Senate)", () => {
  const housePage = moMod.moAttachStateRecord(null, "jon_patterson", { page: 1, pageSize: 50 });
  assert.ok(housePage && housePage.stateRecord, "expected MO House StateRecord for jon_patterson");
  assert.equal(housePage.stateRecord.state, "MO");
  assert.equal(housePage.states[0].code, "MO");
  assert.ok(housePage.stateRecord.votes.length >= 25, "expected >=25 counting House votes for jon_patterson");

  const senatePage = moMod.moAttachStateRecord(null, "bean_mo", { page: 1, pageSize: 50 });
  assert.ok(senatePage && senatePage.stateRecord, "expected MO Senate StateRecord for bean_mo");
  assert.equal(senatePage.stateRecord.state, "MO");
  assert.ok(senatePage.stateRecord.votes.length >= 20, "expected >=20 counting Senate votes for bean_mo");
});

test("netlify/lib/mo-legislature-votes.ts rejects any mapping with extra issue fields", () => {
  assert.equal(moMod.moMappingOk({
    bill: "HB 594",
    sourceUrl: "https://house.mo.gov/bill.aspx?bill=HB594&year=2025&code=R",
    issues: [{ issueKey: "lower_taxes", supportMeaning: "yea_supports", rationale: "Creates a 100% capital gains income tax deduction.", extraScore: 100 }],
  }), false);
  assert.equal(moMod.moMappingOk({
    bill: "HB 594",
    sourceUrl: "https://house.mo.gov/bill.aspx?bill=HB594&year=2025&code=R",
    issues: [{ issueKey: "lower_taxes", supportMeaning: "yea_supports", rationale: "Creates a 100% capital gains income tax deduction.", extraFlag: true }],
  }), false);
});

test("netlify/functions/voting-record.mts imports and attaches moAttachStateRecord", () => {
  const vr = fs.readFileSync(path.join(ROOT, "netlify/functions/voting-record.mts"), "utf8");
  assert.ok(vr.includes('import { moAttachStateRecord } from "../lib/mo-legislature-votes.js";'));
  assert.ok(vr.includes("moAttachStateRecord("));
});

console.log("\n" + pass + " passed, 0 failed");
