#!/usr/bin/env node
/**
 * Tests for the Maine State record (132nd Maine Legislature, 2025–2026):
 *  - Roster audit (cmp-data.js 132nd roster incl. Former rows: 35 Senators + 151 House members incl. Speaker)
 *  - db/vr-maine-bills.json schema, canonical issue keys, legislature.maine.gov URLs, ZERO weights/levels/primary labels
 *  - db/me-legislature-votes.json exact tally verification & departed member isolation (0 leakage to successors)
 *  - db/me-legislature-audit.json 30/30 Tier 2 audit (15 House + 15 Senate, >=90% match, passed: true)
 *  - netlify/lib/me-legislature-votes.ts runtime (meMappingOk, meLopsided, meCountingRolls, meAttachStateRecord)
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-maine-bills.json"), "utf8"));
const votes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/me-legislature-votes.json"), "utf8"));
const audit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/me-legislature-audit.json"), "utf8"));
const issueKeys = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, "db/issue-keys.json"), "utf8")).keys);
// The 132nd Maine Legislature (2025-2026) roster: read from cmp-data.js, which keeps every 132nd member
// (departed members stay as "Former ..." rows, chamber moves keep their row). roster-seats/maine.js only
// holds the sitting seats, which since the 133rd seated are the 133rd Legislature's.
const cmpSrc = fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8");
const rosterRows = {};
for (const m of cmpSrc.matchAll(/\n "([^"]+)": \{\n([\s\S]*?)\n \},/g)) {
  const body = m[2];
  if (!/"state": "Maine"/.test(body)) continue;
  const office = (body.match(/"office": "([^"]*)"/) || [])[1] || "";
  const base = office.replace(/^Former /, "");
  if (!["Maine State Senator", "Maine State Representative", "State House Speaker"].includes(base)) continue;
  const district = (body.match(/"district": "([^"]*)"/) || [])[1];
  const name = (body.match(/"name": "([^"]*)"/) || [])[1];
  // A member who moved chamber is listed in the chamber they served in during the 132nd.
  const movedToSenate = /^SD /.test(district || "") && ["daigle_me","perkins_me","caruso_me","faulkingham_me","roeder_me","matlack_me","mason_me","pomerleau_me","warren_me","sayre_me","meyer_me"].includes(m[1]);
  const movedToHouse = /^HD /.test(district || "") && ["bernard_me","guerin_me","black_me","timberlake_me"].includes(m[1]);
  rosterRows[m[1]] = { name, office: movedToSenate ? "Maine State Representative" : movedToHouse ? "Maine State Senator" : base, district };
}

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ok  " + name);
}

console.log("Maine State record tests:");

test("cmp-data.js 132nd Maine roster (incl. Former rows) has 35 Senators and 151 House members (incl. Speaker)", () => {
  const sen = Object.entries(rosterRows).filter(([, r]) => r.office === "Maine State Senator");
  const rep = Object.entries(rosterRows).filter(([, r]) => r.office === "Maine State Representative" || r.office === "State House Speaker");
  assert.equal(sen.length, 35);
  assert.equal(rep.length, 151);
  assert.ok(rosterRows.ryan_fecteau && rosterRows.ryan_fecteau.office === "State House Speaker");
  assert.ok(rosterRows.mattie_daughtry && rosterRows.mattie_daughtry.district === "SD 23");
  assert.ok(rosterRows.harriman_me && rosterRows.harriman_me.district === "HD 94");
  assert.ok(rosterRows.theriault_me && rosterRows.theriault_me.district === "HD 29");
});

test("db/vr-maine-bills.json has 35-50 bills, documented _refused, canonical keys, and ZERO weights", () => {
  assert.ok(bills.bills.length >= 35 && bills.bills.length <= 50, "expected 35-50 mapped bills, got " + bills.bills.length);
  assert.ok(Array.isArray(bills._refused) && bills._refused.length >= 5, "expected documented _refused bills");
  assert.equal(bills.bills.length, 45);
  const allowedFields = new Set(["issueKey", "supportMeaning", "rationale"]);
  const seenBills = new Set();
  for (const b of bills.bills) {
    assert.ok(/^LD \d+$/.test(b.bill), "bad bill ref: " + b.bill);
    assert.ok(!seenBills.has(b.bill), "duplicate bill: " + b.bill);
    seenBills.add(b.bill);
    assert.ok(/^https:\/\/(?:www\.)?legislature\.maine\.gov\/LawMakerWeb\//.test(b.sourceUrl), "sourceUrl must be legislature.maine.gov/LawMakerWeb: " + b.sourceUrl);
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

test("db/me-legislature-votes.json matches all mapped bills, exact tallies, and isolates departed members", () => {
  assert.equal(Object.keys(votes.bills).length, bills.bills.length);
  assert.equal(votes.rolls.length, bills.bills.length * 2);
  assert.equal(votes.rolls.filter((r) => r.c === "H").length, 45);
  assert.equal(votes.rolls.filter((r) => r.c === "S").length, 45);
  const validIds = new Set(
    Object.entries(rosterRows)
      .filter(([, r]) => ["Maine State Senator", "Maine State Representative", "State House Speaker"].includes(r.office))
      .map(([id]) => id)
  );
  const departedNames = new Set();
  for (const r of votes.rolls) {
    assert.ok(votes.bills[r.b], "roll bill missing from votes.bills: " + r.b);
    assert.ok(r.c === "H" || r.c === "S", "bad chamber: " + r.c);
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(r.d), "bad date: " + r.d);
    assert.ok(/^https:\/\/legislature\.maine\.gov\/LawMakerWeb\/rollcall\.asp\?ID=\d+&chamber=(House|Senate)&serialnumber=\d+$/.test(r.u), "bad roll url: " + r.u);
    assert.ok(r.u.includes("chamber=" + (r.c === "H" ? "House" : "Senate")), "roll url chamber mismatch: " + r.u);
    let y = 0, n = 0, a = 0;
    for (const [id, code] of Object.entries(r.v)) {
      assert.ok(validIds.has(id), "voter id not on Maine roster: " + id);
      if (code === "Y") y++;
      else if (code === "N") n++;
      else if (code === "A") a++;
      else assert.fail("bad vote code: " + code);
    }
    for (const dep of r.departed || []) {
      departedNames.add(dep.name);
      assert.equal(r.c, "H", "departed member outside House on " + r.b);
      if (dep.vote === "Y") y++;
      else if (dep.vote === "N") n++;
      else if (dep.vote === "A") a++;
    }
    assert.equal(y, r.t[0], "Yea tally mismatch on " + r.b + " " + r.c);
    assert.equal(n, r.t[1], "Nay tally mismatch on " + r.b + " " + r.c);
    assert.equal(a, r.t[2], "Other tally mismatch on " + r.b + " " + r.c);
    // Contested: losing side at least 10% of yes + no
    assert.ok(Math.min(r.t[0], r.t[1]) / (r.t[0] + r.t[1]) >= 0.1, "lopsided roll counted: " + r.b + " " + r.c);
  }
  assert.deepEqual([...departedNames].sort(), ["CLOUTIER of Lewiston", "JAVNER of Chester"]);
});

test("departed House members never leak to their successors; shared surnames disambiguated by town", () => {
  const withDep = votes.rolls.filter((r) => (r.departed || []).length);
  assert.ok(withDep.length >= 30, "expected departed rows on 2025 House rolls");
  for (const r of withDep) {
    assert.equal(r.s, "2025");
    if (r.departed.some((d) => d.name === "CLOUTIER of Lewiston")) assert.equal(r.v.harriman_me, undefined, "Cloutier vote leaked to harriman_me on " + r.b);
    if (r.departed.some((d) => d.name === "JAVNER of Chester")) assert.equal(r.v.theriault_me, undefined, "Javner vote leaked to theriault_me on " + r.b);
  }
  for (const id of ["boyer_me", "michelle_boyer_me", "jim_white_me", "white_me", "wood_me", "steve_wood_me", "ryan_fecteau", "mattie_daughtry"]) {
    assert.ok(votes.rolls.some((r) => id in r.v), "expected votes for " + id);
  }
});

test("db/me-legislature-audit.json passes 30/30 Tier 2 official-source audit (>=90% match)", () => {
  assert.equal(audit.state, "ME");
  assert.equal(audit.summary.passed, true);
  assert.equal(audit.tier2Criteria.passed, true);
  assert.equal(audit.sample.length, 30);
  assert.equal(audit.sample.filter((r) => r.chamber === "House").length, 15);
  assert.equal(audit.sample.filter((r) => r.chamber === "Senate").length, 15);
  assert.ok(audit.sample.every((r) => r.tallyVerified && r.unrecognized === 0));
  assert.ok(audit.rosterMatch.fullDatasetMatchRatePct >= 90);
  assert.equal(audit.rosterMatch.rollCallNamesMatched, 185);
  assert.equal(audit.rosterMatch.rollCallNamesSeen, 187);
});

// Bundle and runtime-test netlify/lib/me-legislature-votes.ts
const tmpOut = path.join(os.tmpdir(), "test-me-lib-" + Date.now() + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/me-legislature-votes.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: tmpOut,
});
const mod = await import(pathToFileURL(tmpOut).href);
fs.unlinkSync(tmpOut);

test("netlify/lib/me-legislature-votes.ts runtime: meMappingOk rejects weights & non-official URLs", () => {
  assert.equal(mod.meMappingOk(bills.bills[0]), true);
  const badWeight = structuredClone(bills.bills[0]);
  badWeight.issues[0].weight = 2;
  assert.equal(mod.meMappingOk(badWeight), false);
  const badPrimary = structuredClone(bills.bills[0]);
  badPrimary.issues[0].isPrimary = true;
  assert.equal(mod.meMappingOk(badPrimary), false);
  const badUrl = { ...bills.bills[0], sourceUrl: "https://example.com/bill" };
  assert.equal(mod.meMappingOk(badUrl), false);
});

test("netlify/lib/me-legislature-votes.ts runtime: meLopsided & meCountingRolls", () => {
  assert.equal(mod.meLopsided([94, 0, 6]), true);
  assert.equal(mod.meLopsided([91, 9, 0]), true);
  assert.equal(mod.meLopsided([90, 10, 0]), false);
  const counting = mod.meCountingRolls(votes, bills);
  assert.equal(counting.size, bills.bills.length * 2);
});

test("netlify/lib/me-legislature-votes.ts runtime: meAttachStateRecord builds page for House Speaker & Senate President", () => {
  const sp = mod.meAttachStateRecord(null, "ryan_fecteau", { page: 1, pageSize: 20 });
  assert.ok(sp && sp.stateRecord && sp.stateRecord.state === "ME");
  assert.ok(sp.stateRecord.label === "State record (Maine Legislature)");
  assert.ok(sp.stateRecord.votes.length >= 40, "expected >=40 votes for Speaker Fecteau, got " + sp.stateRecord.votes.length);
  const sen = mod.meAttachStateRecord(null, "mattie_daughtry", { page: 1, pageSize: 20 });
  assert.ok(sen && sen.stateRecord && sen.stateRecord.state === "ME");
  assert.ok(sen.stateRecord.votes.length >= 40, "expected >=40 votes for Senate President Daughtry, got " + sen?.stateRecord?.votes?.length);
  const boyer = mod.meAttachStateRecord(null, "michelle_boyer_me", { page: 1, pageSize: 50 });
  assert.ok(boyer && boyer.stateRecord && boyer.stateRecord.votes.length >= 40);
  assert.ok(sp.stateRecord.votes.every((v) => v.issues.every((x) => !("weight" in x) && !("isPrimary" in x))));
  // Non-Maine politician returns null unchanged
  assert.equal(mod.meAttachStateRecord(null, "todd_huston", { page: 1, pageSize: 20 }), null);
});

console.log("\n" + pass + " passed, 0 failed");
