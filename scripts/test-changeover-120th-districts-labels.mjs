#!/usr/bin/env node
// Every 120th Congress House district keeps its member regardless of leadership title,
// and profile letterheads name the 120th Congress.
import fs from "node:fs";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { makeSandbox } from "./gen-hero-showcase.mjs";
import { FEDERAL_STATES } from "./gen-district-boards.mjs";

const win = makeSandbox();
const ctx = vm.createContext(win);
for (const f of ["cmp-data.js", "voter-hub-location.js", "seated-member.js"])
  vm.runInContext(fs.readFileSync(f, "utf8"), ctx, { filename: f });
let count = 0;
for (const { code, name, seats } of FEDERAL_STATES) {
  for (let n = 1; n <= seats; n++) {
    assert.ok(win._pdxUsHouseSeat(name, n), code + "-cd-" + n + " has no sitting House member");
    assert.ok(fs.existsSync("district-" + code + "-cd-" + n + ".html"), code + "-cd-" + n + " has no district board");
    count++;
  }
}
for (let n = 1; n <= 4; n++) {
  assert.ok(win._pdxUsHouseSeat("Utah", n), "ut-cd-" + n + " has no sitting House member");
  count++;
}
assert.equal(count, 435);
assert.equal(win._pdxUsHouseSeat("Texas", 37), "casar");
assert.equal(win._pdxUsHouseSeat("New York", 9), "yvette_clarke");
assert.equal(win._pdxUsHouseSeat("Texas", 11), "pfluger");
assert.equal(win._pdxUsHouseSeat("Washington", 1), "delbene");

const base = { name: "Test Member", state: "Texas · TX-37" };
for (const office of ["U.S. Representative", "Congressional Progressive Caucus Chair", "Future Leadership Title", "DCCC Chair"])
  assert.equal(win.pdxIsUsHouseRecord({ ...base, office }), true, office + " should keep its district");
for (const office of ["Former U.S. Representative", "Former Congressional Progressive Caucus Chair", "U.S. House Candidate", "House Leadership Candidate-elect", "Texas State Representative", "U.S. Senator"])
  assert.equal(win.pdxIsUsHouseRecord({ ...base, office }), false, office + " should not take a House district");
assert.equal(win.pdxIsUsHouseRecord({ ...base, office: "Future Leadership Title", candidate: true }), false);
assert.equal(win.pdxIsUsHouseRecord({ name: "Local", office: "Local Committee Chair", state: "Texas", district: "12" }), false);

// Both public Utah tables are generated from the same roster join.
const utah = { 1: "ben_mcadams", 2: "bmoore", 3: "maloy", 4: "kennedy" };
for (const f of ["ballot-breakdown.js", "seated-member.js"]) {
  const text = fs.readFileSync(f, "utf8");
  const m = /var KR_CONGRESSIONAL_INCUMBENTS = (\{[\s\S]*?\n    \});/.exec(text);
  assert.ok(m, f + " has the Utah U.S. House table");
  const table = vm.runInNewContext("(" + m[1] + ")");
  assert.deepEqual(Object.fromEntries(Object.entries(table).map(([n, v]) => [n, v.pid])), utah, f);
  for (let n = 1; n <= 4; n++) assert.equal(table[n].pid, win._pdxUsHouseSeat("Utah", n), f + " UT-" + n);
}
execFileSync(process.execPath, ["scripts/gen-seated-member.mjs", "--check"], { stdio: "inherit" });

const src = fs.readFileSync("profiles-full.js", "utf8");
const a = src.indexOf("const _pdxProfileGoldBand =");
const b = src.indexOf("    const _pdxGoldBandHtml", a);
assert.ok(a >= 0 && b > a, "profile letterhead not found");
const band = vm.runInNewContext(src.slice(a, b) + "; _pdxProfileGoldBand");
for (const id of ["lee", "casar", "yvette_clarke", "pfluger", "delbene", "scalise"]) {
  assert.ok(win.CMP_DATA[id], id + " missing");
  assert.equal(band(win.CMP_DATA[id]).left, "120TH CONGRESS", id + " letterhead");
}
assert.equal(band({ office: "U.S. Senator", state: "Utah" }).left, "120TH CONGRESS");
assert.equal(band({ office: "Utah State Senator", state: "Utah" }).left, "UTAH LEGISLATURE");
assert.ok(fs.readFileSync("share-record-image.js", "utf8").includes(": '120TH CONGRESS';"));
console.log("PASS: 435 House districts and 120th Congress letterheads");
