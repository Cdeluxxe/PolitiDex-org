// Key batch 12 (Dec 2026): two new topic keys and their sides on bills already on file.
// Pins the key definitions (both ISSUE_MAP copies), families, every seeded side, the migration
// rows, no roll call / position writes, bills on each topic page, and neutral copy.
import fs from "node:fs";
import assert from "node:assert/strict";
const R = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const KEYS = {
  balanced_budget_amendment: { core: "spending_debt_waste" },
  health_price_transparency: { core: "healthcare" },
};
const im = R("issue-map.js"), at = R("alignment-tool.js");
const coreOf = JSON.parse(R("netlify/lib/issue-core-of.json")).coreOf;
const keysJson = JSON.parse(R("db/issue-keys.json"));
const keyList = Array.isArray(keysJson) ? keysJson : keysJson.keys;
for (const [k, d] of Object.entries(KEYS)) {
  for (const [name, src] of [["issue-map.js", im], ["alignment-tool.js", at]]) {
    const m = src.match(new RegExp("^      " + k + ": \\{ label: '([^']+)', chip: '([^']+)', cat: '([a-z]+)',( parent: '([a-z_]+)',)? stanceKeys: \\[\\]", "m"));
    assert.ok(m, k + " defined in " + name);
    assert.equal(m[5] || undefined, undefined, k + " has no parent in " + name);
    assert.ok(!/\b(democrat|republican|bipartisan|equity|utah-first)\b/i.test(m[1] + m[2]), k + ": neutral label and chip");
  }
  assert.equal(coreOf[k], d.core, k + " family");
  assert.ok(keyList.includes(k), k + " in db/issue-keys.json");
  assert.ok(R("netlify/lib/stance-topic-vocab.mjs").includes("  " + k + ": { label:"), k + " has scorer words");
  assert.ok(R("issue-scope.js").includes("    " + k + ': "Whether'), k + " has a statement");
}
const seed = JSON.parse(R("db/vr-issue-seed.json")).measures;
const get = (c, n) => seed.find((m) => m.congress === c && m.number === n);
const EXPECT = [
  [119, "H.J.Res. 10", "balanced_budget_amendment"], [119, "H.J.Res. 17", "balanced_budget_amendment"],
  [119, "H.J.Res. 139", "balanced_budget_amendment"], [119, "S.J.Res. 97", "balanced_budget_amendment"],
  [119, "H.R. 267", "health_price_transparency"], [119, "H.R. 5582", "health_price_transparency"],
  [119, "S. 2355", "health_price_transparency"], [119, "H.R. 9393", "health_price_transparency"],
];
for (const [c, n, k] of EXPECT) {
  const rows = (get(c, n)?.issues || []).filter((x) => x.issueKey === k);
  assert.equal(rows.length, 1, n + " " + k + ": exactly one row");
  assert.equal(rows[0].supportMeaning, "yea_supports", n + " " + k);
  assert.ok(!("isPrimary" in rows[0]) && !("weight" in rows[0]), n + " " + k + " carries no weight or isPrimary");
}
// Earlier rows are untouched.
for (const n of ["H.J.Res. 10", "H.J.Res. 17", "H.J.Res. 139", "S.J.Res. 97"]) assert.ok(get(119, n).issues.some((x) => x.issueKey === "cut_spending"), n);
for (const n of ["H.R. 267", "H.R. 5582", "S. 2355", "H.R. 9393"]) assert.ok(get(119, n).issues.some((x) => x.issueKey === "healthcare_market"), n);
const sql = R("netlify/database/migrations/20270101001026_vr_key_batch12.sql");
for (const k of Object.keys(KEYS)) assert.ok(sql.includes("('" + k + "')"), k + " in dd_issue_keys");
for (const [, n, k] of EXPECT) assert.ok(new RegExp("number = '" + n.replace(/\./g, "\\.") + "'[\\s\\S]*?'" + k + "', \\d+, false, 'yea_supports'").test(sql), n + " row in migration");
assert.equal((sql.match(/INSERT INTO vr_measure_issues/g) || []).length, EXPECT.length);
assert.ok(!/vr_positions|vr_roll_calls|vr_votes|UPDATE |DELETE /.test(sql), "insert-only, no position or roll call writes");
const docs = JSON.parse(R("db/bill-docs.json")).docs;
const count = (k) => Object.values(docs).filter((d) => (d.m || []).some((x) => x.k === k)).length;
assert.equal(count("balanced_budget_amendment"), 4);
assert.equal(count("health_price_transparency"), 4);
for (const d of Object.values(docs)) for (const k of Object.keys(KEYS)) { const ds = new Set((d.m || []).filter((x) => x.k === k && x.d).map((x) => x.d)); assert.ok(ds.size <= 1, d.n + " " + k); }
console.log("test-key-batch12: ok");
