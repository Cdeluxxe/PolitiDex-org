#!/usr/bin/env node
// Verifies the December 20, 2026 passed bills batch (migration 20270101001056)
// across the generator, official roll-call XMLs, db/bill-docs.json,
// db/vr-issue-seed.json, consistency.js and db/bill-record.json.
// Each topic side counts 1: no ranking/weight fields.
import fs from "node:fs";
import assert from "node:assert/strict";
import { build, rollKind, MIGRATION, DATA } from "./gen-dec20-passed-bills-migration.mjs";
import { parseSenate, parseHouse, tally } from "./gen-close-vote-mappings-migration.mjs";

const sql = fs.readFileSync(MIGRATION, "utf8");
const docs = JSON.parse(fs.readFileSync("db/bill-docs.json", "utf8")).docs;
const seed = JSON.parse(fs.readFileSync("db/vr-issue-seed.json", "utf8")).measures;
const cons = fs.readFileSync("consistency.js", "utf8");
const rec = JSON.parse(fs.readFileSync("db/bill-record.json", "utf8")).records;
const keys = new Set(JSON.parse(fs.readFileSync("db/issue-keys.json", "utf8")).keys);
const RANK = /weight|is_?primary/i;

assert.equal(build().sql, sql, "migration is stale: run node scripts/gen-dec20-passed-bills-migration.mjs");
assert.match(MIGRATION, /20270101001056_/);
assert.ok(!RANK.test(sql), "the migration must not write or mention ranking fields");
assert.ok(!RANK.test(JSON.stringify(DATA)), "the batch data must not carry ranking fields");
assert.ok(/-- pack-generation: derived/.test(sql), "migration declares derived pack-generation step");

let sides = 0, rolls = 0;
for (const M of DATA.measures) {
  const doc = docs["119|" + M.number];
  assert.ok(doc, M.number + " missing from db/bill-docs.json");
  assert.equal(doc.st, "passed_both", M.number + " status should be passed_both");
  assert.ok(rec["119|" + M.number], M.number + " missing from db/bill-record.json");
  const sm = seed.find((x) => x.congress === 119 && x.number === M.number);
  if (M.issues.length) assert.ok(sm, M.number + " missing from db/vr-issue-seed.json");
  for (const s of M.issues) {
    assert.ok(keys.has(s.issueKey), M.number + " unknown issue key " + s.issueKey);
    assert.ok(s.supportMeaning === "yea_supports" || s.supportMeaning === "yea_opposes", M.number + " bad side");
    assert.ok(sm.issues.some((x) => x.issueKey === s.issueKey && x.supportMeaning === s.supportMeaning), M.number + " " + s.issueKey + " not in seed");
    assert.ok(cons.includes("'" + M.number + "|119|" + s.issueKey + "':"), M.number + " " + s.issueKey + " missing _DOS_EFFECT");
    assert.ok((doc.m || []).some((x) => x.k === s.issueKey && x.d === (s.supportMeaning === "yea_supports" ? "s" : "o")), M.number + " " + s.issueKey + " not in bill-docs");
    sides++;
  }
  for (const R of M.rolls) {
    const xml = fs.readFileSync("scripts/fixtures/" + R.chamber + "/" + R.file, "utf8");
    const D = R.chamber === "house" ? parseHouse(xml) : parseSenate(xml);
    const T = tally(D.members);
    assert.deepEqual([T.yea, T.nay], R.expect, R.file + " tally");
    assert.equal(rollKind(R.chamber, D.question), R.actionType, R.file + " question");
    assert.ok(R.decisiveWhy.length >= 24, R.file + " decisiveWhy");
    assert.ok(sql.includes("session = " + R.session + " AND roll_number = " + R.roll + " "), M.number + " roll " + R.roll + " read-back");
    assert.ok(sql.includes('"yea":' + T.yea + ',"nay":' + T.nay), M.number + " roll " + R.roll + " totals");
    rolls++;
  }
}
assert.equal(sides, 5);
assert.equal(rolls, 5);
assert.deepEqual((docs["119|S. 4668"].m || []).map((x) => [x.k, x.d]), [["gov_regulation", "o"]], "S. 4668 is mapped to gov_regulation only, yea_opposes (adds federal rules)");
assert.equal(rollKind("senate", "On Cloture Motion"), null);
assert.equal(rollKind("house", "On Motion to Recommit"), null);
assert.equal(rollKind("senate", "On Passage of the Bill S. 4668"), "passage");
assert.equal(rollKind("senate", "On the Motion (Motion to Concur in the House Amendments to S. 4668)"), "passage");
console.log("✓ test-dec20-passed-bills: 4 measures, " + sides + " topic sides (0 weights), " + rolls + " rolls; all passed_both");
