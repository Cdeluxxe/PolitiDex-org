#!/usr/bin/env node
// test-bill-mapping-unmapped-dec2026.mjs — Unmapped bills + Senate / December 2026
// batch (migration 20270101001045) stays in step with its JSON spec, roll-call XML
// fixtures, db/vr-issue-seed.json, consistency.js, and db/bill-docs.json.
// Each separate idea counts 1 on its topic: no ranking fields.
import fs from "node:fs";
import assert from "node:assert/strict";
import { build, rollKind, MIGRATION, DATA } from "./gen-bill-mapping-unmapped-dec2026-migration.mjs";
import { parseSenate, parseHouse, tally } from "./gen-close-vote-mappings-migration.mjs";

const sql = fs.readFileSync(MIGRATION, "utf8");
const seed = JSON.parse(fs.readFileSync("db/vr-issue-seed.json", "utf8")).measures;
const cons = fs.readFileSync("consistency.js", "utf8");
const docs = JSON.parse(fs.readFileSync("db/bill-docs.json", "utf8")).docs;
const keys = new Set(JSON.parse(fs.readFileSync("db/issue-keys.json", "utf8")).keys);
const RANK = /weight|is_?primary/i;

assert.equal(build().sql, sql, "migration is stale: run node scripts/gen-bill-mapping-unmapped-dec2026-migration.mjs");
assert.match(MIGRATION, /20270101001045_/);
assert.ok(!RANK.test(sql), "the migration must not write or mention ranking fields");
assert.ok(!RANK.test(JSON.stringify(DATA)), "the batch data must not carry ranking fields");
assert.match(sql, /pack-generation: derived/);

assert.equal(DATA.measures.length, 20, "expected 20 measures in batch");

let sides = 0, rolls = 0;
for (const M of DATA.measures) {
  const cong = M.congress || 119;
  assert.ok(sql.includes("number = '" + M.number + "'"), M.number + " has no block in the migration");
  const docKey = cong + "|" + M.number;
  assert.ok(docs[docKey], docKey + " missing from db/bill-docs.json");
  const docKeys = new Set((docs[docKey].m || []).map((x) => x.k));

  for (const i of M.issues) {
    assert.ok(keys.has(i.issueKey), "unknown key " + i.issueKey);
    // Retracted later by 20270101001053: H.R. 3106 (119th) -> infrastructure. The
    // bill orders a DHS preparedness exercise; it funds no roads or bridges.
    if (cong === 119 && M.number === "H.R. 3106" && i.issueKey === "infrastructure") {
      const s = seed.find((x) => x.congress === cong && x.chamber === M.chamber && x.number === M.number);
      assert.ok(s && !s.issues.some((x) => x.issueKey === "infrastructure"), "H.R. 3106 infrastructure was retracted and must stay out of the seed");
      assert.ok(!docKeys.has("infrastructure"), "H.R. 3106 infrastructure was retracted and must stay out of db/bill-docs.json");
      sides++;
      continue;
    }
    const s = seed.find((x) => x.congress === cong && x.chamber === M.chamber && x.number === M.number);
    assert.ok(s && s.issues.some((x) => x.issueKey === i.issueKey && x.supportMeaning === i.supportMeaning), M.number + " " + i.issueKey + " not in the seed");
    assert.ok(!RANK.test(JSON.stringify(s)), M.number + ": seed entry carries a ranking field");
    assert.ok(cons.includes("'" + M.number + "|" + cong + "|" + i.issueKey + "'"), M.number + " " + i.issueKey + " has no effect line");
    assert.ok(docKeys.has(i.issueKey), docKey + " missing " + i.issueKey + " in db/bill-docs.json");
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

assert.equal(sides, 38, "expected 38 topic sides");
assert.equal(rolls, 7, "expected 7 roll calls");

// Verify H.R. 7852 specifically has all 3 expected topics mapped
assert.deepEqual(
  (docs["119|H.R. 7852"].m || []).map((x) => x.k).sort(),
  ["congress_accountability", "lobbying_revolving_door", "stock_trading_ban"]
);

// Verify procedural / ceremonial rejections
assert.equal(rollKind("senate", "On Cloture Motion"), null);
assert.equal(rollKind("house", "On Motion to Recommit"), null);
assert.equal(rollKind("house", "On Motion to Suspend the Rules and Pass"), "passage");
assert.equal(rollKind("senate", "On Passage of the Bill H.R. 5334"), "passage");

console.log("✓ test-bill-mapping-unmapped-dec2026: 20 measures, " + sides + " topic sides (no weights), " + rolls + " roll calls");
