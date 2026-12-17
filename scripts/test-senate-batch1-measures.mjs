#!/usr/bin/env node
// test-senate-batch1-measures.mjs — Senate batch 1 (migration 20270101001036) stays in step with
// scripts/senate-batch1-measures.json, the senate.gov XML fixtures, db/vr-issue-seed.json and consistency.js.
// Every topic side is one idea that counts 1: no ranking fields, one side per topic per bill.
import fs from "node:fs";
import assert from "node:assert/strict";
import { build, parseSenate, tally, MIGRATION, DATA } from "./gen-senate-batch1-migration.mjs";

const sql = fs.readFileSync(MIGRATION, "utf8");
const seed = JSON.parse(fs.readFileSync("db/vr-issue-seed.json", "utf8")).measures;
const cons = fs.readFileSync("consistency.js", "utf8");
const keys = new Set(JSON.parse(fs.readFileSync("db/issue-keys.json", "utf8")).keys);
const RANK = /weight|is_?primary/i;

assert.equal(build().sql, sql, "migration is stale: run node scripts/gen-senate-batch1-migration.mjs");
assert.ok(!RANK.test(sql), "the migration must not write or mention ranking fields");
assert.ok(!RANK.test(JSON.stringify(DATA)), "the batch data must not carry ranking fields");
assert.equal(DATA.measures.length, 10);
let n = 0;
for (const M of DATA.measures) {
  assert.ok(sql.includes("number = '" + M.number + "'"), M.number + " has no block in the migration");
  const s = seed.find((x) => x.congress === 119 && x.number === M.number);
  assert.ok(s, M.number + " missing from the seed");
  assert.ok(!RANK.test(JSON.stringify(s)), M.number + ": seed entry carries a ranking field");
  assert.ok(/^https:\/\/www\.congress\.gov\/bill\/119th-congress\//.test(M.congressGovUrl), M.number + " source");
  const seen = new Set();
  for (const i of M.issues) {
    assert.ok(keys.has(i.issueKey), "unknown key " + i.issueKey);
    assert.ok(["yea_supports", "yea_opposes"].includes(i.supportMeaning), M.number + " " + i.issueKey + " side");
    assert.ok(!seen.has(i.issueKey), M.number + ": " + i.issueKey + " is on more than one side");
    seen.add(i.issueKey);
    assert.ok(s.issues.some((x) => x.issueKey === i.issueKey && x.supportMeaning === i.supportMeaning), M.number + " " + i.issueKey + " not in the seed");
    assert.ok(cons.includes("'" + M.number + "|119|" + i.issueKey + "'"), M.number + " " + i.issueKey + " has no effect line");
    assert.ok(typeof M.effect[i.issueKey] === "string" && M.effect[i.issueKey].length > 20, M.number + " " + i.issueKey + " effect text");
    n++;
  }
  // air_quality was added later (migration 20270101001043), after this batch left that side unmapped.
assert.equal(s.issues.filter((x) => x.issueKey !== "air_quality").length, M.issues.length, M.number + ": seed and batch data disagree");
  for (const R of M.rolls) {
    assert.ok(/^https:\/\/www\.senate\.gov\/legislative\/LIS\/roll_call_votes\//.test(R.sourceUrl), M.number + " roll source");
    const D = parseSenate(fs.readFileSync("scripts/fixtures/senate/" + R.file, "utf8"));
    const T = tally(D.members);
    assert.deepEqual([T.yea, T.nay], R.expect, M.number + " roll " + R.roll + " tally");
    assert.equal(D.doc, M.number, R.file + " is about " + D.doc);
    assert.ok(!/cloture|motion to proceed|table/i.test(D.question), R.file + ": procedural votes stay out");
    assert.ok(sql.includes("session = " + R.session + " AND roll_number = " + R.roll + " "), M.number + " roll " + R.roll + " read-back");
    assert.ok(sql.includes('"yea":' + T.yea + ',"nay":' + T.nay), M.number + " roll " + R.roll + " totals");
  }
}
assert.equal(n, 34);
console.log("✓ test-senate-batch1-measures: " + DATA.measures.length + " measures, " + n + " topic sides, each counts 1");
