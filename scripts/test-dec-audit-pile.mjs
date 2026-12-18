#!/usr/bin/env node
// test-dec-audit-pile.mjs — December 2026 audit pile (migration 20270101001046) stays in step
// with scripts/dec-audit-pile.json, the roll-call XML fixtures, db/vr-issue-seed.json,
// consistency.js, db/bill-docs.json and db/bill-record.json. Each topic side counts 1: no ranking fields.
import fs from "node:fs";
import assert from "node:assert/strict";
import { build, rollKind, MIGRATION, DATA } from "./gen-dec-audit-pile-migration.mjs";
import { parseSenate, parseHouse, tally } from "./gen-close-vote-mappings-migration.mjs";

const sql = fs.readFileSync(MIGRATION, "utf8");
const seed = JSON.parse(fs.readFileSync("db/vr-issue-seed.json", "utf8")).measures;
const cons = fs.readFileSync("consistency.js", "utf8");
const docs = JSON.parse(fs.readFileSync("db/bill-docs.json", "utf8")).docs;
const keys = new Set(JSON.parse(fs.readFileSync("db/issue-keys.json", "utf8")).keys);
const RANK = /weight|is_?primary/i;

assert.equal(build().sql, sql, "migration is stale: run node scripts/gen-dec-audit-pile-migration.mjs");
assert.match(MIGRATION, /20270101001046_/);
assert.ok(!RANK.test(sql), "the migration must not write or mention ranking fields");
assert.ok(!RANK.test(JSON.stringify(DATA)), "the batch data must not carry ranking fields");
assert.match(sql, /pack-generation: derived/);

const WANT = {
  "H.R. 4931": { lands_balance: "yea_supports", lands_preserve: "yea_opposes" },
  "H.J.Res. 152": { election_integrity: "yea_supports", proof_of_citizenship: "yea_supports" },
  "H.R. 11236": { stock_trading_ban: "yea_supports", gov_transparency: "yea_supports" },
  "H.R. 11244": { strong_defense: "yea_supports" },
  "H.R. 5267": { econ_smallbiz: "yea_supports", econ_workers: "yea_opposes", union_rights: "yea_opposes" },
  "H.R. 3495": { econ_smallbiz: "yea_supports", econ_workers: "yea_opposes", gig_worker_rights: "yea_opposes" },
  "S. 4395": { financial_regulation: "yea_supports" },
  "S. 3897": { back_police: "yea_supports" },
  "H.R. 11424": { infrastructure: "yea_supports", water_storage: "yea_supports", water: "yea_supports" },
  "H.R. 7273": { tech_innovation: "yea_supports" },
  "H.R. 1144": { tough_on_crime: "yea_supports" },
  "S. 162": { family_support: "yea_supports" },
  "S. 6019": { tough_on_crime: "yea_supports" },
  "H.R. 11373": {},
  "H.R. 7934": {},
};
const ROLLS = {
  "H.R. 4931": [373],
  "H.J.Res. 152": [372],
  "H.R. 11236": [345],
  "H.R. 11244": [366],
  "H.R. 5267": [337],
  "H.R. 3495": [339],
  "S. 4395": [341],
  "S. 3897": [340],
  "H.R. 11424": [368],
  "H.R. 7273": [377],
  "H.R. 1144": [369],
  "S. 162": [334],
  "S. 6019": [375],
  "H.R. 11373": [],
  "H.R. 7934": [],
};
assert.deepEqual(DATA.measures.map((m) => m.number), Object.keys(WANT));

let sides = 0, rolls = 0;
for (const M of DATA.measures) {
  assert.deepEqual(Object.fromEntries(M.issues.map((i) => [i.issueKey, i.supportMeaning])), WANT[M.number], M.number + " sides");
  assert.deepEqual(M.rolls.map((r) => r.roll), ROLLS[M.number], M.number + " rolls");
  assert.ok(sql.includes("number = '" + M.number + "'"), M.number + " has no block in the migration");
  for (const i of M.issues) {
    assert.ok(keys.has(i.issueKey), "unknown key " + i.issueKey);
    const s = seed.find((x) => x.congress === 119 && x.number === M.number);
    assert.ok(s && s.issues.some((x) => x.issueKey === i.issueKey && x.supportMeaning === i.supportMeaning), M.number + " " + i.issueKey + " not in the seed");
    assert.ok(!RANK.test(JSON.stringify(s)), M.number + ": seed entry carries a ranking field");
    assert.ok(cons.includes("'" + M.number + "|119|" + i.issueKey + "'"), M.number + " " + i.issueKey + " has no effect line");
    sides++;
  }
  for (const R of M.rolls) {
    const xml = fs.readFileSync("scripts/fixtures/" + R.chamber + "/" + R.file, "utf8");
    const D = R.chamber === "house" ? parseHouse(xml) : parseSenate(xml);
    const T = tally(D.members);
    assert.deepEqual([T.yea, T.nay], R.expect, M.number + " roll " + R.roll + " tally");
    assert.equal(rollKind(R.chamber, D.question), R.actionType, R.file + " question " + D.question);
    assert.ok(R.decisiveWhy.length >= 24, R.file + " decisiveWhy");
    assert.ok(sql.includes("session = " + R.session + " AND roll_number = " + R.roll + " "), M.number + " roll " + R.roll + " read-back");
    assert.ok(sql.includes('"yea":' + T.yea + ',"nay":' + T.nay), M.number + " roll " + R.roll + " totals");
    rolls++;
  }
}
assert.equal(sides, 22);
assert.equal(rolls, 13);
for (const n of ["H.R. 11373", "H.R. 7934"]) {
  assert.ok(sql.includes("RAISE EXCEPTION '" + n + " is not on file"), n + " missing-measure guard");
  assert.equal(docs["119|" + n].st, "passed_both", n + " page reads passed_both");
}
for (const n of ["H.R. 4931", "H.J.Res. 152", "H.R. 11236", "H.R. 11244"]) {
  assert.ok(docs["119|" + n], n + " missing from bill-docs.json");
}
assert.equal(rollKind("senate", "On Cloture Motion"), null);
assert.equal(rollKind("house", "On Motion to Recommit"), null);
assert.equal(rollKind("house", "On Motion to Suspend the Rules and Pass"), "passage");
console.log("✓ test-dec-audit-pile: 15 measures (4 failed suspension, 9 new recorded-vote, 2 stale-status updates), " + sides + " topic sides, each counts 1; " + rolls + " rolls");
