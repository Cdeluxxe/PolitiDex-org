// Tests for the Hawaii State Legislature State record (33rd Legislature, 2025-2026)
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { pathToFileURL } from "node:url";
import * as esbuild from "esbuild";

const ROOT = process.cwd();
const tmpOut = path.join(os.tmpdir(), "pdx-hi-state-record-" + process.pid + ".mjs");

await esbuild.build({
  entryPoints: [path.join(ROOT, "netlify/lib/hi-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
  logLevel: "silent",
});

const mod = await import(pathToFileURL(tmpOut).href);
const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-hawaii-bills.json"), "utf8"));
const votesFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/hi-legislature-votes.json"), "utf8"));
const auditFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/hi-legislature-audit.json"), "utf8"));
const issueKeysFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/issue-keys.json"), "utf8"));
const rosterCode = fs.readFileSync(path.join(ROOT, "roster-seats/hawaii.js"), "utf8");

const validKeys = new Set(issueKeysFile.keys || []);
const rosterMatch = rosterCode.match(/var rows = (\{[\s\S]*?\n  \});/);
assert.ok(rosterMatch, "roster-seats/hawaii.js rows found");
const rosterRows = JSON.parse(rosterMatch[1]);

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ok  " + name);
}

console.log("Hawaii State record tests:");

const sharePeople = JSON.parse(fs.readFileSync(path.join(ROOT, "db/share-index.json"), "utf8")).people || {};
const formerHi = (pid) => /^Former Hawaii State /.test(sharePeople[pid]?.o || "");

// Final-4 cleanup: belatti_hi (HD-26) and cochran_hi (HD-14) left office Nov 3, 2026 and are Former,
// so roster-seats/hawaii.js lists 49 sitting House members; their successors are not on the roster yet.
test("roster-seats/hawaii.js covers the sitting seats (25 Senate + 49 House, including SD-23 Brenton Awa)", () => {
  const sen = Object.entries(rosterRows).filter(([, r]) => r.office === "Hawaii State Senator");
  const house = Object.entries(rosterRows).filter(([, r]) => r.office === "Hawaii State Representative");
  assert.equal(sen.length, 25, "expected 25 Hawaii State Senators");
  assert.equal(house.length, 49, "expected 49 sitting Hawaii State Representatives");
  assert.equal("belatti_hi" in rosterRows || "cochran_hi" in rosterRows, false, "departed belatti_hi / cochran_hi are not sitting seat rows");
  assert.ok(rosterRows.awa_hi, "SD-23 awa_hi present");
  assert.equal(rosterRows.awa_hi.name, "Brenton Awa");
  assert.equal(rosterRows.awa_hi.district, "District 23");
});

test("vr-hawaii-bills.json has >=35 bills, official capitol.hawaii.gov URLs, canonical keys, and ZERO weights/isPrimary", () => {
  assert.ok(Array.isArray(billsFile.bills) && billsFile.bills.length >= 35, "expected >=35 mapped bills");
  assert.ok(Array.isArray(billsFile._refused) && billsFile._refused.length >= 5, "expected documented _refused bills");
  const allowed = new Set(["issueKey", "supportMeaning", "rationale"]);
  const seen = new Set();
  for (const m of billsFile.bills) {
    assert.ok(!seen.has(m.bill), "duplicate bill: " + m.bill);
    seen.add(m.bill);
    assert.ok(mod.hiMappingOk(m), "hiMappingOk failed for " + m.bill);
    assert.match(m.sourceUrl, /^https:\/\/(?:www\.)?capitol\.hawaii\.gov\//);
    for (const iss of m.issues) {
      assert.ok(validKeys.has(iss.issueKey), "non-canonical issueKey: " + iss.issueKey);
      for (const k of Object.keys(iss)) {
        assert.ok(allowed.has(k), "disallowed field on issue: " + k);
      }
      assert.equal("weight" in iss, false);
      assert.equal("weightLevel" in iss, false);
      assert.equal("isPrimary" in iss, false);
    }
  }
});

test("hiMappingOk rejects weights, weightLevel, isPrimary, and non-capitol.hawaii.gov URLs", () => {
  const sample = structuredClone(billsFile.bills[0]);
  assert.equal(mod.hiMappingOk(sample), true);

  const withWeight = structuredClone(sample);
  withWeight.issues[0].weight = 2;
  assert.equal(mod.hiMappingOk(withWeight), false);

  const withPrimary = structuredClone(sample);
  withPrimary.issues[0].isPrimary = true;
  assert.equal(mod.hiMappingOk(withPrimary), false);

  const badUrl = structuredClone(sample);
  badUrl.sourceUrl = "https://legiscan.com/HI/bill/SB3125/2026";
  assert.equal(mod.hiMappingOk(badUrl), false);
});

test("hi-legislature-votes.json tallies match exact voter rows and every voter pid is in roster-seats/hawaii.js or a Former Hawaii legislator", () => {
  assert.ok(Array.isArray(votesFile.rolls) && votesFile.rolls.length >= 50);
  const counting = mod.hiCountingRolls(votesFile, billsFile);
  assert.ok(counting.size >= 45, "expected >=45 counting rolls, got " + counting.size);

  for (const r of votesFile.rolls) {
    assert.match(r.u, /^https:\/\/(?:www\.)?capitol\.hawaii\.gov\//);
    let y = 0, n = 0, a = 0;
    for (const [pid, code] of Object.entries(r.v)) {
      assert.ok(rosterRows[pid] || formerHi(pid), "unknown voter pid in roll " + r.b + ": " + pid);
      if (code === "Y") y++;
      else if (code === "N") n++;
      else if (code === "A") a++;
      else assert.fail("invalid vote code: " + code);
    }
    for (const d of r.departed || []) {
      if (d.vote === "Y") y++;
      else if (d.vote === "N") n++;
      else if (d.vote === "A") a++;
    }
    assert.deepEqual([y, n, a], r.t, "tally mismatch on " + r.b + " " + r.c + " " + r.d);
  }
});

test("mid-session departures are isolated and never leak to successors", () => {
  // Danielle Bass (SD-18, appointed Aug 9, 2026 after 2026 session) -> 0 votes -> null
  assert.equal(mod.hiAttachStateRecord(null, "bass_hi", { page: 1, pageSize: 50 }), null);

  // Joe Gedeon (HD-18, assumed May 28, 2025 after 2025 session) -> 2026 House votes only
  const gedeon = mod.hiStateRecordFrom(votesFile, billsFile, "gedeon_hi");
  assert.ok(gedeon && gedeon.votes.length >= 15, "expected >=15 2026 House votes for gedeon_hi");
  assert.ok(gedeon.votes.every((v) => v.date >= "2026-01-01"), "gedeon_hi must not have 2025 votes");

  // Cov Ratcliffe (HD-28, assumed Apr 14, 2026) -> only votes on/after 2026-04-14
  const ratcliffe = mod.hiStateRecordFrom(votesFile, billsFile, "ratcliffe_hi");
  assert.ok(ratcliffe && ratcliffe.votes.length >= 10, "expected >=10 post-Apr-14 House votes for ratcliffe_hi");
  assert.ok(ratcliffe.votes.every((v) => v.date >= "2026-04-14"), "ratcliffe_hi must not have pre-2026-04-14 votes");

  // Daisy Hartsfield (HD-36, assumed Jan 21, 2026) -> 2026 House votes only
  const hartsfield = mod.hiStateRecordFrom(votesFile, billsFile, "hartsfield_hi");
  assert.ok(hartsfield && hartsfield.votes.length >= 15, "expected >=15 2026 House votes for hartsfield_hi");
  assert.ok(hartsfield.votes.every((v) => v.date >= "2026-01-21"), "hartsfield_hi must not have 2025 votes");

  // Rachele Lamosao (HD-36 in 2025, SD-19 in 2026) -> 2025 House + 2026 Senate, zero 2025 Senate
  const lamosao = mod.hiStateRecordFrom(votesFile, billsFile, "lamosao_hi");
  assert.ok(lamosao && lamosao.votes.length >= 15, "expected >=15 combined votes for lamosao_hi");
  assert.ok(lamosao.votes.some((v) => v.chamber === "house" && v.date < "2025-12-03"), "lamosao_hi has 2025 House votes");
  assert.ok(lamosao.votes.some((v) => v.chamber === "senate" && v.date >= "2026-01-01"), "lamosao_hi has 2026 Senate votes");
  assert.ok(!lamosao.votes.some((v) => v.chamber === "senate" && v.date < "2025-12-03"), "lamosao_hi must not have 2025 Senate votes");
});

test("hiAttachStateRecord builds valid stateRecord pages for sitting House and Senate members (including SD-23 awa_hi)", () => {
  for (const [pid, minVotes] of [["nakamura_hi", 30], ["alcos_hi", 30], ["garcia_hi", 30], ["awa_hi", 15], ["kouchi_hi", 15], ["decorte_hi", 15]]) {
    const page = mod.hiAttachStateRecord(null, pid, { page: 1, pageSize: 50 });
    assert.ok(page && page.stateRecord, "expected stateRecord for " + pid);
    assert.equal(page.stateRecord.state, "HI");
    assert.equal(page.stateRecord.label, "State record (Hawaii State Legislature)");
    assert.ok(page.stateRecord.votes.length >= minVotes, "expected >=" + minVotes + " counting votes for " + pid + ", got " + page.stateRecord.votes.length);
    for (const v of page.stateRecord.votes) {
      assert.ok(v.position === "yea" || v.position === "nay");
      assert.match(v.sourceUrl, /^https:\/\/(?:www\.)?capitol\.hawaii\.gov\//);
      assert.ok(v.issues.length > 0);
    }
  }
});

test("hi-legislature-audit.json meets Tier 2 criteria (>=90% match rate, 0 unrecognized, exact tallies)", () => {
  assert.equal(auditFile.jurisdiction, "HI");
  assert.equal(auditFile.tier2Criteria.passed, true);
  assert.ok(auditFile.tier2Criteria.rosterMatchRatePct >= 90);
  assert.equal(auditFile.summary.unrecognizedRows, 0);
  assert.equal(auditFile.rosterAudit.seatsAfterAudit.total, 76);
});

console.log("\nAll " + pass + " Hawaii State record tests passed.");
fs.rmSync(tmpOut, { force: true });
