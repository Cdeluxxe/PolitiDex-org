#!/usr/bin/env node
// test-hr8646-ag.mjs — H.R. 8646 (migration 20270101001037) stays in step with scripts/hr8646-ag-bills.json,
// db/vr-issue-seed.json and consistency.js, and carries only the passage roll.
import fs from "node:fs";
import assert from "node:assert/strict";
import { sides } from "./gen-hr8646-ag-migration.mjs";
const D = JSON.parse(fs.readFileSync("scripts/hr8646-ag-bills.json", "utf8"));
const sql = fs.readFileSync("netlify/database/migrations/20270101001037_vr_hr8646_ag_approps.sql", "utf8");
const seed = JSON.parse(fs.readFileSync("db/vr-issue-seed.json", "utf8")).measures;
const cons = fs.readFileSync("consistency.js", "utf8");
const keys = new Set(JSON.parse(fs.readFileSync("db/issue-keys.json", "utf8")).keys);
const M = D.measures[0];
assert.equal(M.number, "H.R. 8646");
const s = seed.find((x) => x.congress === 119 && x.number === M.number);
assert.ok(s, "H.R. 8646 missing from the seed");
for (const i of M.issues) {
  assert.ok(keys.has(i.issueKey), "unknown key " + i.issueKey);
  for (const f of ["weight", "isPrimary", "level", "levelReason"]) assert.ok(!(f in i), i.label + ": no " + f + " (no weights)");
  assert.ok(sql.includes("'" + i.label.replace(/'/g, "''") + "'"), i.label + " has no provision row");
  assert.ok(!/_balance$/.test(i.issueKey) && !/^datacenter_/.test(i.issueKey), "no balance or data center keys");
}
const g = sides(M.issues);
assert.equal(M.issues.length, 30, "30 separate ideas");
assert.equal(new Set(M.issues.map((i) => i.label)).size, M.issues.length, "labels are unique");
assert.equal(g.length, 15);
for (const x of g) {
  assert.ok(s.issues.some((y) => y.issueKey === x.issueKey && y.supportMeaning === x.supportMeaning && !("weight" in y) && !("isPrimary" in y)), x.issueKey + " " + x.supportMeaning + " missing from the seed");
  assert.ok(sql.includes("issue_key = '" + x.issueKey + "' AND support_meaning = '" + x.supportMeaning + "'"), x.issueKey + " has no issue row");
}
for (const k of new Set(M.issues.map((i) => i.issueKey))) {
  const line = M.effect[k];
  assert.ok(line && line.length <= 140, k + " effect line missing or over 140 chars");
  assert.ok(cons.includes("'H.R. 8646|119|" + k + "'"), k + " has no effect line in consistency.js");
}
for (const k of ["cut_spending", "national_debt", "gov_services", "america_first_fp", "lgbtq_rights", "same_sex_marriage"]) assert.ok(!M.issues.some((i) => i.issueKey === k), k + " stays off (PR close calls)");
assert.ok(sql.includes("roll 205 ") && sql.includes("(213-210)"), "roll 205");
assert.ok(!/roll_number = 204\b/.test(sql) && !sql.includes(", 204,"), "roll 204 (motion to recommit) is not stored");
assert.equal((sql.match(/INSERT INTO vr_rollcalls/g) || []).length, 1, "one roll only");
assert.ok(!/bipartisan|equity|Utah-first/i.test(JSON.stringify(M)), "copy rules");
// No weights ever (owner rule, Dec 13, 2026): no weight, primary, weight level or weight reason is written.
assert.ok(!/weight_level|weight_reason|is_primary|,\s*weight\s*,/i.test(sql.replace(/^--.*$/gm, "")), "the migration writes no weight columns");
assert.equal(s.issues.length, g.length, "the seed carries exactly the sides");
// One idea per row: no row bundles a whole title (each Title III, Title I and Title II program is its own row).
for (const re of [/rental assistance.*voucher/i, /water.*broadband|broadband.*water/i, /research.*extension.*Animal/i, /crop insurance.*dairy/i]) assert.ok(!M.issues.some((i) => re.test(i.text)), "bundled row: " + re);
assert.ok(M.issues.some((i) => i.issueKey === "infrastructure" && /rural water/i.test(i.text)), "rural water is its own idea");
console.log("✓ test-hr8646-ag: " + M.issues.length + " provisions (one per idea, no weights), " + g.length + " sides");
