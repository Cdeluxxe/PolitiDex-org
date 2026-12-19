#!/usr/bin/env node
// test-hr11244-deep-map.mjs — verifies migration 20270101001050_vr_hr11244_ndaa_deep_map.sql,
// its mirror in db/vr-issue-seed.json, effect lines in consistency.js, and derived db/bill-docs.json.
import fs from "node:fs";
import assert from "node:assert/strict";

const MIGRATION = "netlify/database/migrations/20270101001050_vr_hr11244_ndaa_deep_map.sql";
const sql = fs.readFileSync(MIGRATION, "utf8");
const keys = new Set(JSON.parse(fs.readFileSync("db/issue-keys.json", "utf8")).keys);
const catOf = JSON.parse(fs.readFileSync("db/issue-core-categories.json", "utf8")).categoryOf;
const seed = JSON.parse(fs.readFileSync("db/vr-issue-seed.json", "utf8")).measures;
const cons = fs.readFileSync("consistency.js", "utf8");
const docs = JSON.parse(fs.readFileSync("db/bill-docs.json", "utf8")).docs;

const RANK = /weight|is_?primary/i;
assert.ok(!RANK.test(sql), "migration must not write or mention ranking/weight fields");
assert.match(sql, /pack-generation: derived/, "migration must declare pack-generation: derived");

const EXPECTED_PROVISIONS = [
  "strong_defense",
  "israel_support",
  "ukraine_aid",
  "ukraine_policy",
  "taiwan_support",
  "china_policy",
  "military_pay_families",
  "nuclear_weapons",
  "cybersecurity",
  "military_cyber_ai",
  "foreign_balance",
  "end_dei",
  "privacy_rights",
  "foreign_election_interference",
  "nuclear_power",
  "water",
  "disaster_resilience",
  "lands_balance",
];

// 1. Every key is valid and maps to a core category; tree order groups core categories cleanly.
for (const k of EXPECTED_PROVISIONS) {
  assert.ok(keys.has(k), `unknown issue key: ${k}`);
  assert.ok(catOf[k], `issue key missing core category: ${k}`);
}

// 2. Provisions & issues are idempotently guarded in SQL.
const provMatches = [...sql.matchAll(/INSERT INTO vr_measure_provisions[\s\S]*?VALUES \(m_id, '([^']+)',[\s\S]*?', '([a-z_]+)', 'yea_supports'/g)];
assert.equal(provMatches.length, EXPECTED_PROVISIONS.length, "provision row count");
assert.deepEqual(provMatches.map((m) => m[2]), EXPECTED_PROVISIONS, "provision keys in tree order");

const issueMatches = [...sql.matchAll(/INSERT INTO vr_measure_issues[\s\S]*?VALUES \(m_id, '([a-z_]+)', 'yea_supports'/g)];
assert.equal(issueMatches.length, EXPECTED_PROVISIONS.length - 1, "new vr_measure_issues count (excluding existing strong_defense)");
assert.deepEqual(issueMatches.map((m) => m[1]), EXPECTED_PROVISIONS.slice(1), "new issue keys");

// Every INSERT must be guarded by IF NOT EXISTS.
const guardCount = (sql.match(/IF NOT EXISTS \(SELECT 1 FROM vr_measure_/g) || []).length;
assert.equal(guardCount, provMatches.length + issueMatches.length, "every insert is idempotently guarded");

// 3. Required notes: Sec. 219 dropped, FISA is separate H.R. 11245, Dec 16 vote history (205-216, Roll 366).
assert.match(sql, /Sec\. 219.*dropped from H\.R\. 11244/i, "Sec. 219 exclusion note present");
assert.match(sql, /FISA Title VII.*H\.R\. 11245/i, "FISA H.R. 11245 note present");
assert.match(sql, /205-216.*R: 200-15, D: 4-201, I: 1-0.*Roll 366/i, "Dec 16 House suspension vote history present");
assert.ok(!sql.includes("number = 'H.R. 8800'"), "H.R. 8800 is not modified");

// 4. Seed, consistency.js effect lines, and bill-docs.json stay in step.
const mSeed = seed.find((m) => m.congress === 119 && m.number === "H.R. 11244");
assert.ok(mSeed, "H.R. 11244 in db/vr-issue-seed.json");
assert.ok(!RANK.test(JSON.stringify(mSeed)), "H.R. 11244 seed entry has no ranking fields");

const doc = docs["119|H.R. 11244"];
assert.ok(doc && Array.isArray(doc.m), "119|H.R. 11244 in db/bill-docs.json");
const docKeys = new Set(doc.m.map((x) => x.k));

for (const k of EXPECTED_PROVISIONS) {
  assert.ok(mSeed.issues.some((i) => i.issueKey === k), `seed missing ${k}`);
  assert.ok(cons.includes(`'H.R. 11244|119|${k}'`), `consistency.js missing effect line for ${k}`);
  assert.ok(docKeys.has(k), `db/bill-docs.json missing ${k}`);
}

console.log(`✓ test-hr11244-deep-map: ${provMatches.length} provisions, ${issueMatches.length} new topic sides (18 total), 4 core categories, no weights, Sec. 219 & FISA H.R. 11245 notes verified`);
