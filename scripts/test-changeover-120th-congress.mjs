#!/usr/bin/env node
// test-changeover-120th-congress.mjs — verifies the Jan. 3, 2027 120th Congress changeover.
import fs from "node:fs";
import assert from "node:assert/strict";

const w = {};
new Function("window", fs.readFileSync("cmp-data.js", "utf8"))(w);
const CMP = w.CMP_DATA;
const vrMap = JSON.parse(fs.readFileSync("db/vr-member-map.json", "utf8"));

// 1. Key spot checks: TX-21, Wyoming, Speaker, IA-01, PA-07, IL-02, KY-04, Utah redistricting
assert.equal(CMP.chip_roy.office, "Former U.S. Representative");
assert.equal(CMP.chip_roy.termEnd, "2027-01-03");
assert.equal(CMP.mark_teixeira.office, "U.S. Representative");
assert.equal(CMP.mark_teixeira.district, "TX-21");
assert.equal(CMP.mark_teixeira.termStart, "2027-01-03");
assert.equal(CMP.mark_teixeira.candidate, false);
assert.equal(vrMap.map["T000492"], "mark_teixeira");

assert.equal(CMP.lummis.office, "Former U.S. Senator");
assert.equal(CMP.lummis.termEnd, "2027-01-03");
assert.equal(CMP.harriet_hageman.office, "U.S. Senator");
assert.equal(CMP.harriet_hageman.state, "Wyoming");
assert.equal(CMP.harriet_hageman.termStart, "2027-01-03");
assert.equal(CMP.chuck_gray.office, "U.S. Representative");
assert.equal(CMP.chuck_gray.district, "WY-AL");

// Speaker title not carried over to Mike Johnson
assert.equal(CMP.mike_johnson.office, "U.S. Representative");
const speakers = Object.entries(CMP).filter(([, p]) => p.office === "Speaker of the U.S. House");
assert.equal(speakers.length, 0, "No Speaker of the U.S. House should be assigned prior to the Jan. 3 floor vote");

// IA-01, PA-07, IL-02, KY-04
assert.equal(CMP.christina_bohannan.office, "U.S. Representative");
assert.equal(CMP.christina_bohannan.district, "IA-01");
assert.equal(CMP.bob_brooks.office, "U.S. Representative");
assert.equal(CMP.bob_brooks.district, "PA-07");
assert.equal(CMP.donna_miller.office, "U.S. Representative");
assert.equal(CMP.donna_miller.district, "IL-02");
assert.equal(CMP.gallrein.office, "U.S. Representative");
assert.equal(CMP.gallrein.district, "KY-04");

// Utah redistricting
assert.equal(CMP.owens.office, "Former U.S. Representative");
assert.equal(CMP.owens.termEnd, "2027-01-03");
assert.equal(CMP.ben_mcadams.office, "U.S. Representative");
assert.equal(CMP.ben_mcadams.district, "UT-1");
assert.equal(CMP.bmoore.district, "UT-2");
assert.equal(CMP.maloy.district, "UT-3");
assert.equal(CMP.kennedy.district, "UT-4");

// 2. Senate: exactly 2 sitting U.S. Senators in every one of the 50 states
const isSen = o => !/^Former /i.test(o) && !/Candidate/i.test(o) && !/State Senat/i.test(o) &&
  (/U\.S\. Senat|Senate Majority|Senate Minority|Senate .*Chair|Senate .*Ranking|Senate .*Vice Chair|Assistant Senate Democratic/i.test(o));
const byState = {};
for (const [id, p] of Object.entries(CMP)) {
  if (p.candidate === true) continue;
  if (p.termEnd && p.termEnd <= "2027-01-03") continue;
  if (!isSen(p.office || "")) continue;
  byState[p.state] = byState[p.state] || [];
  byState[p.state].push(id);
}
assert.equal(Object.keys(byState).length, 50, "Expected 50 states with sitting U.S. Senators");
for (const [st, list] of Object.entries(byState)) {
  assert.equal(list.length, 2, st + " should have 2 sitting U.S. Senators, got " + list.join(", "));
}

// 3. House & Delegates: zero duplicate sitting claims on any district
const isHouse = o => !/^Former /i.test(o) && !/Candidate/i.test(o) && !/State /i.test(o) &&
  (/U\.S\. Representative|Speaker of the U\.S\. House|U\.S\. Delegate|Resident Commissioner|^House .*Chair|^House .*Ranking|^House .*Leader|^House .*Whip|NRCC|DCCC|Congressional .*Caucus/i.test(o));
const byDist = new Map();
for (const [id, p] of Object.entries(CMP)) {
  if (p.candidate === true) continue;
  if (p.termEnd && p.termEnd <= "2027-01-03") continue;
  if (!isHouse(p.office || "")) continue;
  const raw = (p.district || "") + " " + (p.state || "");
  const m = raw.match(/\b([A-Z]{2})-(AL|\d{1,2})\b/);
  if (!m) continue;
  const key = m[1] + "-" + (m[2] === "AL" ? "AL" : String(parseInt(m[2], 10)).padStart(2, "0"));
  if (!byDist.has(key)) byDist.set(key, []);
  byDist.get(key).push(id);
}
for (const [dist, list] of byDist.entries()) {
  assert.equal(list.length, 1, "Duplicate sitting House/Delegate claim on " + dist + ": " + list.join(", "));
}
assert.ok(byDist.size >= 435, "Expected at least 435 seated House/Delegate districts, got " + byDist.size);

console.log("PASS: test-changeover-120th-congress (50x2=100 Senate seats, " + byDist.size + " seated House/Delegate districts, 0 duplicates, TX-21/WY/UT/Speaker verified)");
