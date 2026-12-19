#!/usr/bin/env node
/**
 * Tests for the Indiana State record (124th Indiana General Assembly, 2025–2026):
 *  - Roster audit (roster-seats/indiana.js: 49 sitting Senators + 96 sitting House members incl. Speaker)
 *  - db/vr-indiana-bills.json schema, canonical issue keys, iga.in.gov URLs, ZERO weights/levels/primary labels
 *  - db/in-legislature-votes.json exact tally verification & departed member isolation (0 leakage to successors)
 *  - db/in-legislature-audit.json 30/30 Tier 2 audit (15 House + 15 Senate, >=90% match, passed: true)
 *  - netlify/lib/in-legislature-votes.ts runtime (inMappingOk, inLopsided, inCountingRolls, inAttachStateRecord)
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-indiana-bills.json"), "utf8"));
const votes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/in-legislature-votes.json"), "utf8"));
const audit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/in-legislature-audit.json"), "utf8"));
const issueKeys = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, "db/issue-keys.json"), "utf8")).keys);
const rosterSrc = fs.readFileSync(path.join(ROOT, "roster-seats/indiana.js"), "utf8");
const rosterRows = JSON.parse(rosterSrc.match(/var rows = (\{[\s\S]*?\n  \});/)[1]);

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ok  " + name);
}

console.log("Indiana State record tests:");

test("roster-seats/indiana.js has 49 sitting Senators and 96 sitting House members (incl. Speaker)", () => {
  const sen = Object.entries(rosterRows).filter(([, r]) => r.office === "Indiana State Senator");
  const rep = Object.entries(rosterRows).filter(([, r]) => r.office === "Indiana State Representative" || r.office === "State House Speaker");
  assert.equal(sen.length, 49);
  assert.equal(rep.length, 96);
  assert.ok(rosterRows.todd_huston && rosterRows.todd_huston.office === "State House Speaker");
  assert.ok(rosterRows.rodric_bray && rosterRows.rodric_bray.district === "SD 37");
  assert.ok(rosterRows.novak_in && rosterRows.novak_in.district === "HD 9");
  assert.ok(rosterRows.mckinley_in && rosterRows.mckinley_in.district === "SD 17");
});

test("db/vr-indiana-bills.json has 35-50 bills, documented _refused, canonical keys, and ZERO weights", () => {
  assert.ok(bills.bills.length >= 35 && bills.bills.length <= 50, "expected 35-50 mapped bills, got " + bills.bills.length);
  assert.ok(Array.isArray(bills._refused) && bills._refused.length >= 5, "expected documented _refused bills");
  const allowedFields = new Set(["issueKey", "supportMeaning", "rationale"]);
  const seenBills = new Set();
  for (const b of bills.bills) {
    assert.ok(/^(HB|SB|HJR|SJR)\s+\d+$/.test(b.bill), "bad bill ref: " + b.bill);
    assert.ok(!seenBills.has(b.bill), "duplicate bill: " + b.bill);
    seenBills.add(b.bill);
    assert.ok(/^https:\/\/(?:www\.)?iga\.in\.gov\//.test(b.sourceUrl), "sourceUrl must be iga.in.gov: " + b.sourceUrl);
    assert.ok(Array.isArray(b.issues) && b.issues.length > 0, "bill needs issues: " + b.bill);
    for (const iss of b.issues) {
      for (const k of Object.keys(iss)) {
        assert.ok(allowedFields.has(k), "disallowed field (no weights/levels/primary): " + k + " on " + b.bill);
      }
      assert.ok(issueKeys.has(iss.issueKey), "non-canonical issueKey: " + iss.issueKey + " on " + b.bill);
      assert.ok(/^(yea_supports|yea_opposes)$/.test(iss.supportMeaning), "bad supportMeaning on " + b.bill);
      assert.ok(typeof iss.rationale === "string" && iss.rationale.trim().length >= 20, "rationale too short on " + b.bill);
    }
  }
});

test("db/in-legislature-votes.json matches all mapped bills, exact tallies, and isolates departed members", () => {
  assert.equal(Object.keys(votes.bills).length, bills.bills.length);
  assert.equal(votes.rolls.length, bills.bills.length * 2);
  const validIds = new Set(
    Object.entries(rosterRows)
      .filter(([, r]) => ["Indiana State Senator", "Indiana State Representative", "State House Speaker"].includes(r.office))
      .map(([id]) => id)
  );
  for (const r of votes.rolls) {
    assert.ok(votes.bills[r.b], "roll bill missing from votes.bills: " + r.b);
    assert.ok(r.c === "H" || r.c === "S", "bad chamber: " + r.c);
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(r.d), "bad date: " + r.d);
    assert.ok(/^https:\/\/iga\.in\.gov\/pdf-documents\//.test(r.u), "bad roll pdf url: " + r.u);
    let y = 0, n = 0, a = 0;
    for (const [id, code] of Object.entries(r.v)) {
      assert.ok(validIds.has(id), "voter id not on Indiana roster: " + id);
      if (code === "Y") y++;
      else if (code === "N") n++;
      else if (code === "A") a++;
      else assert.fail("bad vote code: " + code);
    }
    for (const dep of r.departed || []) {
      if (dep.vote === "Y") y++;
      else if (dep.vote === "N") n++;
      else if (dep.vote === "A") a++;
    }
    assert.equal(y, r.t[0], "Yea tally mismatch on " + r.b + " " + r.c);
    assert.equal(n, r.t[1], "Nay tally mismatch on " + r.b + " " + r.c);
    assert.equal(a, r.t[2], "Other tally mismatch on " + r.b + " " + r.c);
    // Verify 2025 rolls never leak departed Pat Boy -> novak_in or Andy Zay -> mckinley_in
    if (r.s === "2025") {
      assert.equal(r.v.novak_in, undefined, "2025 House vote leaked to novak_in on " + r.b);
      assert.equal(r.v.mckinley_in, undefined, "2025 Senate vote leaked to mckinley_in on " + r.b);
    }
  }
});

test("db/in-legislature-audit.json passes 30/30 Tier 2 official-source audit (>=90% match)", () => {
  assert.equal(audit.state, "IN");
  assert.equal(audit.summary.passed, true);
  assert.equal(audit.tier2Criteria.passed, true);
  assert.equal(audit.sample.length, 30);
  assert.equal(audit.sample.filter((r) => r.chamber === "House").length, 15);
  assert.equal(audit.sample.filter((r) => r.chamber === "Senate").length, 15);
  assert.ok(audit.sample.every((r) => r.tallyVerified && r.unrecognized === 0));
  assert.ok(audit.rosterMatch.fullDatasetMatchRatePct >= 90);
});

// Bundle and runtime-test netlify/lib/in-legislature-votes.ts
const tmpOut = path.join(os.tmpdir(), "test-in-lib-" + Date.now() + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/in-legislature-votes.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: tmpOut,
});
const mod = await import(pathToFileURL(tmpOut).href);
fs.unlinkSync(tmpOut);

test("netlify/lib/in-legislature-votes.ts runtime: inMappingOk rejects weights & non-official URLs", () => {
  assert.equal(mod.inMappingOk(bills.bills[0]), true);
  const badWeight = structuredClone(bills.bills[0]);
  badWeight.issues[0].weight = 2;
  assert.equal(mod.inMappingOk(badWeight), false);
  const badPrimary = structuredClone(bills.bills[0]);
  badPrimary.issues[0].isPrimary = true;
  assert.equal(mod.inMappingOk(badPrimary), false);
  const badUrl = { ...bills.bills[0], sourceUrl: "https://example.com/bill" };
  assert.equal(mod.inMappingOk(badUrl), false);
});

test("netlify/lib/in-legislature-votes.ts runtime: inLopsided & inCountingRolls", () => {
  assert.equal(mod.inLopsided([94, 0, 6]), true);
  assert.equal(mod.inLopsided([91, 9, 0]), true);
  assert.equal(mod.inLopsided([90, 10, 0]), false);
  const counting = mod.inCountingRolls(votes, bills);
  assert.equal(counting.size, bills.bills.length * 2);
});

test("netlify/lib/in-legislature-votes.ts runtime: inAttachStateRecord builds page for House Speaker & Senate Pro Tem", () => {
  const sp = mod.inAttachStateRecord(null, "todd_huston", { page: 1, pageSize: 20 });
  assert.ok(sp && sp.stateRecord && sp.stateRecord.state === "IN");
  assert.ok(sp.stateRecord.votes.length >= 10, "expected >=10 votes for Speaker Huston, got " + sp.stateRecord.votes.length);
  const rep = mod.inAttachStateRecord(null, "abbott_in", { page: 1, pageSize: 20 });
  assert.ok(rep && rep.stateRecord && rep.stateRecord.votes.length >= 35, "expected >=35 votes for Rep. Abbott, got " + rep?.stateRecord?.votes?.length);
  const bray = mod.inAttachStateRecord(null, "rodric_bray", { page: 1, pageSize: 20 });
  assert.ok(bray && bray.stateRecord && bray.stateRecord.state === "IN");
  assert.ok(bray.stateRecord.votes.length >= 30, "expected >=30 votes for Sen. Bray, got " + bray.stateRecord.votes.length);
  // Non-Indiana politician returns null unchanged
  assert.equal(mod.inAttachStateRecord(null, "hilbert_ok", { page: 1, pageSize: 20 }), null);
});

console.log("\n" + pass + " passed, 0 failed");
