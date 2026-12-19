#!/usr/bin/env node
/**
 * Tests for the Alaska State record (34th Legislature, 2025–2026):
 *  - Roster completeness (60 sitting AK legislators: 40 House + 20 Senate, 0 vacant)
 *  - db/vr-alaska-bills.json schema, official akleg.gov URLs, canonical issue keys, ZERO weights/primary labels
 *  - db/ak-legislature-votes.json tally consistency & departed member isolation (Hughes, Shower: 0 leakage)
 *  - Mid-session transitions (Burke->Frier, Rauscher HD29->SD O, Tilton HD26->SD M, D.Nelson vs G.Nelson)
 *  - netlify/lib/ak-legislature-votes.ts runtime (akMappingOk, akLopsided, akCountingRolls, akAttachStateRecord)
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const akBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-alaska-bills.json"), "utf8"));
const akVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ak-legislature-votes.json"), "utf8"));
const akAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ak-legislature-audit.json"), "utf8"));
const issueKeysRaw = JSON.parse(fs.readFileSync(path.join(ROOT, "db/issue-keys.json"), "utf8"));
const validKeys = new Set(Array.isArray(issueKeysRaw) ? issueKeysRaw : (issueKeysRaw.keys || Object.keys(issueKeysRaw)));
const rosterSrc = fs.readFileSync(path.join(ROOT, "roster-seats/alaska.js"), "utf8");

const tmpOut = path.join(os.tmpdir(), "ak-state-record-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/ak-legislature-votes.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: tmpOut,
});
const mod = await import(pathToFileURL(tmpOut).href);

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log("  ok  " + name);
}

console.log("Alaska State record tests:");

test("vr-alaska-bills.json has >= 40 bills, all pass akMappingOk, valid issueKeys, and ZERO weights", () => {
  assert.ok(akBills.bills.length >= 40, "Expected >= 40 mapped bills, got " + akBills.bills.length);
  assert.ok(Array.isArray(akBills._refused) && akBills._refused.length >= 5, "Expected documented _refused list");
  const seen = new Set();
  for (const b of akBills.bills) {
    assert.ok(!seen.has(b.bill), "Duplicate bill: " + b.bill);
    seen.add(b.bill);
    assert.equal(mod.akMappingOk(b), true, "Mapping failed akMappingOk: " + b.bill);
    assert.match(b.sourceUrl, /^https:\/\/www\.akleg\.gov\/basis\/Bill\/Detail\/34\?Root=/);
    for (const iss of b.issues) {
      assert.ok(validKeys.has(iss.issueKey), "Invalid issueKey: " + iss.issueKey + " on " + b.bill);
      assert.deepEqual(Object.keys(iss).sort(), ["issueKey", "rationale", "supportMeaning"]);
      assert.equal("weight" in iss, false, "Weight forbidden");
      assert.equal("isPrimary" in iss, false, "isPrimary forbidden");
    }
  }
});

test("akMappingOk rejects weights, primary labels, and non-akleg.gov URLs", () => {
  const sample = structuredClone(akBills.bills[0]);
  assert.equal(mod.akMappingOk(sample), true);
  assert.equal(mod.akMappingOk({ ...sample, sourceUrl: "https://example.com/hb13" }), false);
  assert.equal(mod.akMappingOk({ ...sample, issues: [{ ...sample.issues[0], weight: 2 }] }), false);
  assert.equal(mod.akMappingOk({ ...sample, issues: [{ ...sample.issues[0], isPrimary: true }] }), false);
});

test("akLopsided enforces 10% minority threshold", () => {
  assert.equal(mod.AK_LOPSIDED_BELOW, 0.1);
  assert.equal(mod.akLopsided([20, 0, 0]), true);
  assert.equal(mod.akLopsided([19, 1, 0]), true);
  assert.equal(mod.akLopsided([18, 2, 0]), false);
  assert.equal(mod.akLopsided([36, 3, 1]), true);
  assert.equal(mod.akLopsided([35, 4, 1]), false);
});

test("all 60 sitting Alaska legislators in roster-seats/alaska.js have counting votes", () => {
  const matches = [...rosterSrc.matchAll(/"([^"]+)":\s*(\{[^}]+\})/g)];
  const akLegIds = [];
  for (const [, id, jsonStr] of matches) {
    const obj = JSON.parse(jsonStr);
    if (/Alaska State (Representative|Senator)/.test(obj.office || "")) akLegIds.push(id);
  }
  assert.equal(akLegIds.length, 60, "Expected 60 AK legislators on roster");
  for (const id of akLegIds) {
    const rec = mod.akStateRecordFrom(akVotes, akBills, id);
    assert.ok(rec && rec.votes.length >= 1, "Expected counting votes for " + id);
    assert.equal(rec.state, "AK");
    assert.equal(rec.stateName, "Alaska");
    assert.equal(rec.source, mod.AK_SOURCE);
  }
  assert.equal(akAudit.seats.total, 60);
  assert.equal(akAudit.rosterMatch.membersWithCountingVotes, 60);
});

test("every roll call has valid akleg.gov URL, exact tally, and departed Senators isolated", () => {
  const counting = mod.akCountingRolls(akVotes, akBills);
  assert.ok(counting.size >= 60, "Expected >= 60 counting roll calls, got " + counting.size);
  let departedCount = 0;
  for (const r of akVotes.rolls) {
    assert.match(r.u || "", /^https:\/\/www\.akleg\.gov\/basis\/Journal\/Pages\/34/);
    const yCount = Object.values(r.v).filter((c) => c === "Y").length + (r.departed || []).filter((d) => d.vote === "Y").length;
    const nCount = Object.values(r.v).filter((c) => c === "N").length + (r.departed || []).filter((d) => d.vote === "N").length;
    assert.equal(yCount, r.t[0], "Yeas mismatch on " + r.b + " " + r.c + " " + r.d);
    assert.equal(nCount, r.t[1], "Nays mismatch on " + r.b + " " + r.c + " " + r.d);
    if (r.departed) {
      for (const d of r.departed) {
        assert.ok(["Hughes", "Shower"].includes(d.name), "Unexpected departed name: " + d.name);
        departedCount++;
      }
    }
  }
  assert.ok(departedCount > 0, "Expected departed Senate votes (Hughes/Shower) to be isolated");
});

test("mid-session transitions and Nelson disambiguation work accurately", () => {
  const frier = mod.akStateRecordFrom(akVotes, akBills, "frier_ak");
  assert.ok(frier.votes.some((v) => v.date.startsWith("2025-")), "Expected 2025 (Burke) votes for frier_ak");
  assert.ok(frier.votes.some((v) => v.date.startsWith("2026-")), "Expected 2026 (Frier) votes for frier_ak");

  const rauscher = mod.akStateRecordFrom(akVotes, akBills, "rauscher_ak");
  assert.ok(rauscher.votes.some((v) => v.chamber === "house"), "Expected House votes for rauscher_ak");
  assert.ok(rauscher.votes.some((v) => v.chamber === "senate"), "Expected Senate votes for rauscher_ak");

  const tilton = mod.akStateRecordFrom(akVotes, akBills, "tilton_ak");
  assert.ok(tilton.votes.some((v) => v.chamber === "house"), "Expected House votes for tilton_ak");
  assert.ok(tilton.votes.some((v) => v.chamber === "senate"), "Expected Senate votes for tilton_ak");

  const dNelson = mod.akStateRecordFrom(akVotes, akBills, "nelson_ak");
  const gNelson = mod.akStateRecordFrom(akVotes, akBills, "garret_nelson_ak");
  assert.ok(dNelson.votes.some((v) => v.date.startsWith("2025-")), "David Nelson should have 2025 votes");
  assert.ok(dNelson.votes.some((v) => v.date.startsWith("2026-")), "David Nelson should have 2026 votes");
  assert.ok(gNelson.votes.every((v) => v.date.startsWith("2026-")), "Garret Nelson should only have 2026 votes");
});

test("akAttachStateRecord builds page when empty and marks counting rows on existing page", () => {
  const built = mod.akAttachStateRecord(null, "allard_ak", { page: 1, pageSize: 20 });
  assert.ok(built && built.stateRecord && built.stateRecord.state === "AK");
  assert.ok(built.items.length > 0 && built.items[0].counted === true);

  const nonAk = mod.akAttachStateRecord(null, "not_an_alaska_member", { page: 1, pageSize: 20 });
  assert.equal(nonAk, null);

  const p2 = mod.akAttachStateRecordFrom(akVotes, akBills, { ...built, stateRecord: undefined }, "allard_ak", { page: 2, pageSize: 20 });
  assert.equal(p2.stateRecord, undefined);
});

console.log("\nAll " + passed + " Alaska State record tests passed.");
fs.rmSync(tmpOut, { force: true });
