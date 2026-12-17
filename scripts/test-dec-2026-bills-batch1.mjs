#!/usr/bin/env node
// test-dec-2026-bills-batch1.mjs — December 2026 bills batch 1 (migration 20270101001042) stays in step
// with scripts/dec-2026-bills-batch1.json, the roll-call XML fixtures, db/vr-issue-seed.json,
// consistency.js and db/bill-record.json. Each topic side counts 1: no ranking fields.
import fs from "node:fs";
import assert from "node:assert/strict";
import { build, rollKind, MIGRATION, DATA } from "./gen-dec-2026-bills-batch1-migration.mjs";
import { parseSenate, parseHouse, tally } from "./gen-close-vote-mappings-migration.mjs";

const sql = fs.readFileSync(MIGRATION, "utf8");
const seed = JSON.parse(fs.readFileSync("db/vr-issue-seed.json", "utf8")).measures;
const cons = fs.readFileSync("consistency.js", "utf8");
const docs = JSON.parse(fs.readFileSync("db/bill-docs.json", "utf8")).docs;
const fams = JSON.parse(fs.readFileSync("db/vr-text-families.json", "utf8")).families;
const keys = new Set(JSON.parse(fs.readFileSync("db/issue-keys.json", "utf8")).keys);
const RANK = /weight|is_?primary/i;

assert.equal(build().sql, sql, "migration is stale: run node scripts/gen-dec-2026-bills-batch1-migration.mjs");
assert.match(MIGRATION, /20270101001042_/);
assert.ok(!RANK.test(sql), "the migration must not write or mention ranking fields");
assert.ok(!RANK.test(JSON.stringify(DATA)), "the batch data must not carry ranking fields");
assert.match(sql, /pack-generation: derived/);

const WANT = {
  "H.R. 185": { epstein_files_transparency: "yea_supports", gov_transparency: "yea_supports" },
  "H.R. 9237": {},
  "H.R. 11235": {},
  "H.Res. 1704": { lands_preserve: "yea_supports", lands_energy: "yea_supports" },
};
const ROLLS = { "H.R. 185": [333, 379, 316], "H.R. 9237": [378], "H.R. 11235": [346], "H.Res. 1704": [376] };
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
assert.equal(sides, 4);
assert.equal(rolls, 6);
for (const n of ["H.R. 9237", "H.R. 11235"]) assert.ok(sql.includes("RAISE EXCEPTION '" + n + " is not on file"), n + " missing-measure guard");
assert.ok(sql.includes("SET status = 'enacted'"), "H.R. 185 set to enacted");
assert.ok(/'veto_override'/.test(sql), "override rolls stored as veto_override");
assert.equal(rollKind("senate", "On Cloture Motion"), null);
assert.equal(rollKind("house", "On Motion to Recommit"), null);
assert.equal(rollKind("house", "On Motion to Suspend the Rules and Pass"), "passage");

// H.R. 6703 keeps its December 2025 health mapping; roll 376 is on H.Res. 1704, not on H.R. 6703.
const b6703 = sql.split("-- H.Res. 1704")[0];
assert.ok(!b6703.includes("roll_number = 376 "), "roll 376 must not be attached to H.R. 6703");
assert.deepEqual((docs["119|H.R. 6703"].m || []).map((x) => x.k).sort(), ["health_drug_prices", "healthcare", "healthcare_costs", "healthcare_market", "pro_life"]);

assert.equal(docs["119|H.R. 185"].st, "enacted", "H.R. 185 page reads enacted");
assert.equal(docs["119|H.R. 9237"].st, "passed_both", "H.R. 9237 page reads passed both chambers");
const fam = fams.find((f) => f.id === "epstein-files-act-ii-119");
assert.ok(fam, "Epstein Act II same-text family");
assert.deepEqual(fam.members.map((m) => [m.number, m.counted]), [["H.R. 185", true], ["H.R. 9694", false], ["S. 5005", false]]);
console.log("✓ test-dec-2026-bills-batch1: 4 measures, " + sides + " topic sides, each counts 1; " + rolls + " rolls (H.R. 185 passage + both overrides); H.R. 185 enacted");
