#!/usr/bin/env node
// test-close-vote-mappings.mjs — close-vote mappings (migration 20270101001040) stay in step with
// scripts/close-vote-mappings.json, the roll-call XML fixtures, db/vr-issue-seed.json and consistency.js.
// Every topic side is one idea that counts 1: no ranking fields, one side per topic per bill.
// Only decisive rolls are stored (runbook rule 8): no cloture or motion roll.
import fs from "node:fs";
import assert from "node:assert/strict";
import { build, parseSenate, parseHouse, tally, MIGRATION, DATA } from "./gen-close-vote-mappings-migration.mjs";

const sql = fs.readFileSync(MIGRATION, "utf8");
const seed = JSON.parse(fs.readFileSync("db/vr-issue-seed.json", "utf8")).measures;
const cons = fs.readFileSync("consistency.js", "utf8");
const keys = new Set(JSON.parse(fs.readFileSync("db/issue-keys.json", "utf8")).keys);
const RANK = /weight|is_?primary/i;

assert.equal(build().sql, sql, "migration is stale: run node scripts/gen-close-vote-mappings-migration.mjs");
assert.ok(!RANK.test(sql), "the migration must not write or mention ranking fields");
assert.ok(!RANK.test(JSON.stringify(DATA)), "the batch data must not carry ranking fields");
assert.match(MIGRATION, /20270101001040_/);
assert.equal(DATA.measures.length, 9);

const WANT = {
  "H.R. 2913": { ukraine_aid: "yea_supports", ukraine_policy: "yea_supports" },
  "S.J.Res. 199": { child_care: "yea_supports" },
  "S.J.Res. 209": { gov_regulation: "yea_supports", states_federal_power: "yea_opposes" },
  "S.J.Res. 210": { gov_regulation: "yea_supports", states_federal_power: "yea_opposes" },
  "S. 4784": { strong_defense: "yea_supports" },
  "S.J.Res. 198": { medicare: "yea_supports" },
  "S.J.Res. 197": { aca_subsidies: "yea_supports" },
  "Blanche — AG": { tough_on_crime: "yea_supports" },
  "Clayton — DNI": { foreign_balance: "yea_supports" },
};
const SKIP = ["S.J.Res. 187", "S. 4668", "S.J.Res. 221", "S.Res. 852", "S.Res. 932"];
for (const s of SKIP) {
  assert.ok(!DATA.measures.some((m) => m.number === s), s + " was skipped and must not be mapped");
  assert.ok(!sql.includes("'" + s + "'"), s + " was skipped and must not be in the migration");
}

let n = 0, rolls = 0;
const noRoll = [];
for (const M of DATA.measures) {
  assert.ok(WANT[M.number], M.number + " is not an approved measure");
  assert.deepEqual(Object.fromEntries(M.issues.map((i) => [i.issueKey, i.supportMeaning])), WANT[M.number], M.number + " sides");
  assert.ok(sql.includes("number = '" + M.number + "'"), M.number + " has no block in the migration");
  const s = seed.find((x) => x.congress === 119 && x.number === M.number);
  assert.ok(s, M.number + " missing from the seed");
  assert.ok(!RANK.test(JSON.stringify(s)), M.number + ": seed entry carries a ranking field");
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
  // Follow-up migration 20270101001049 files prior_auth_reform on S.J.Res. 198 beside its medicare row.
  const FOLLOW_UP = M.number === "S.J.Res. 198" ? ["prior_auth_reform"] : [];
  for (const k of FOLLOW_UP) assert.ok(s.issues.some((x) => x.issueKey === k && x.supportMeaning === "yea_supports"), M.number + " " + k + " follow-up side missing from the seed");
  assert.equal(s.issues.length, M.issues.length + FOLLOW_UP.length, M.number + ": seed and batch data disagree");
  if (!M.rolls.length) noRoll.push(M.number);
  for (const R of M.rolls) {
    const xml = fs.readFileSync("scripts/fixtures/" + R.chamber + "/" + R.file, "utf8");
    const D = R.chamber === "house" ? parseHouse(xml) : parseSenate(xml);
    const T = tally(D.members);
    assert.deepEqual([T.yea, T.nay], R.expect, M.number + " roll " + R.roll + " tally");
    assert.equal(D.doc, M.pn || M.number, R.file + " is about " + D.doc);
    assert.ok(!/cloture|motion/i.test(D.question), R.file + ": cloture and motion votes stay out");
    assert.ok(["passage", "nomination"].includes(R.actionType), R.file + " action type " + R.actionType);
    assert.ok(/^https:\/\/(www\.senate\.gov\/legislative\/LIS\/roll_call_votes\/|clerk\.house\.gov\/evs\/)/.test(R.sourceUrl), M.number + " roll source");
    assert.ok(sql.includes("session = " + R.session + " AND roll_number = " + R.roll + " "), M.number + " roll " + R.roll + " read-back");
    assert.ok(sql.includes('"yea":' + T.yea + ',"nay":' + T.nay), M.number + " roll " + R.roll + " totals");
    rolls++;
  }
}
assert.ok(!/'cloture'|'motion'/.test(sql), "no cloture or motion roll is stored");
for (const r of [195, 199, 210, 215, 229, 251, 286, 287, 290, 300]) assert.ok(!sql.includes("roll_number = " + r + " "), "Senate roll " + r + " must not be stored");
assert.equal(n, 12);
assert.equal(rolls, 3);
assert.deepEqual(noRoll, ["S.J.Res. 199", "S.J.Res. 209", "S.J.Res. 210", "S. 4784", "S.J.Res. 198", "S.J.Res. 197"]);
console.log("✓ test-close-vote-mappings: " + DATA.measures.length + " measures, " + n + " topic sides, each counts 1; " + rolls + " decisive rolls; " + noRoll.length + " mapped with no roll yet");
