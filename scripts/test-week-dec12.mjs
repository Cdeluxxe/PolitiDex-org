#!/usr/bin/env node
// test-week-dec12.mjs — this week's bills (migration 20270101001027) stay in step with
// scripts/week-dec12-bills.json, db/vr-issue-seed.json, consistency.js and db/bill-topic-tags.json.
import fs from "node:fs";
import assert from "node:assert/strict";
const D = JSON.parse(fs.readFileSync("scripts/week-dec12-bills.json", "utf8"));
const sql = fs.readFileSync("netlify/database/migrations/20270101001027_vr_week_dec12_bills_votes.sql", "utf8");
const seed = JSON.parse(fs.readFileSync("db/vr-issue-seed.json", "utf8")).measures;
const cons = fs.readFileSync("consistency.js", "utf8");
const tags = JSON.parse(fs.readFileSync("db/bill-topic-tags.json", "utf8")).bills;
const keys = new Set(JSON.parse(fs.readFileSync("db/issue-keys.json", "utf8")).keys);
let n = 0;
for (const M of D.measures) {
  assert.ok(sql.includes("number = '" + M.number + "'"), M.number + " has no block in the migration");
  const s = seed.find((x) => x.congress === 119 && x.number === M.number);
  for (const i of M.issues) {
    assert.ok(keys.has(i.issueKey), "unknown key " + i.issueKey);
    assert.ok([0, 1, 2, 4].includes(i.level), M.number + " " + i.label + ": level must be 0, 1, 2 or 4");
    assert.ok(s && s.issues.some((x) => x.issueKey === i.issueKey && x.supportMeaning === i.supportMeaning && !("weight" in x) && !("isPrimary" in x)), M.number + " " + i.issueKey + " missing from the seed");
    assert.ok(cons.includes("'" + M.number + "|119|" + i.issueKey + "'"), M.number + " " + i.issueKey + " has no effect line");
    assert.ok(!/^datacenter_/.test(i.issueKey), "data center keys belong to batch 2");
    n++;
  }
  for (const k of Object.keys(M.tagOnly || {})) assert.ok((tags["119|" + M.number] || []).some((t) => t.k === k), M.number + " tag " + k + " missing");
  for (const R of M.rolls) assert.ok(sql.includes("roll " + R.roll + " ") && sql.includes("(" + R.expect.join("-") + ")"), M.number + " roll " + R.roll);
}
assert.ok(!sql.includes("'H.R. 5371'"), "H.R. 5371 is left to data center batch 2");
assert.ok(!/roll_number = 35[23]\b/.test(sql), "the H.Res. 1693 rule votes are not stored");
console.log("✓ test-week-dec12: " + D.measures.length + " measures, " + n + " scored sides");
