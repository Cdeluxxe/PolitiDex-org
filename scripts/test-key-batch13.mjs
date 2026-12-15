// Key batch 13 (Dec 2026): one new topic key (grid_reliability) and its sides on bills already on file.
// Pins the key definition (both ISSUE_MAP copies), family, every seeded side, the migration rows,
// no roll call / position writes, bills on the topic page, distinct effect lines, and neutral copy.
import fs from "node:fs";
import assert from "node:assert/strict";
const R = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const K = "grid_reliability";
const im = R("issue-map.js"), at = R("alignment-tool.js");
for (const [name, src] of [["issue-map.js", im], ["alignment-tool.js", at]]) {
  const m = src.match(new RegExp("^      " + K + ": \\{ label: '([^']+)', chip: '([^']+)', cat: '([a-z]+)',( parent: '([a-z_]+)',)? stanceKeys: \\[\\]", "m"));
  assert.ok(m, K + " defined in " + name);
  assert.equal(m[3], "enviro");
  assert.equal(m[5] || undefined, undefined, K + " has no parent in " + name);
  assert.ok(!/\b(democrat|republican|bipartisan|equity|utah-first)\b/i.test(m[1] + m[2]), "neutral label and chip");
  assert.ok(/keys: \['climate_action'[^\]]*'grid_reliability'[^\]]*\]/.test(src), "listed in the climate and energy family in " + name);
}
assert.equal(JSON.parse(R("netlify/lib/issue-core-of.json")).coreOf[K], "climate_energy");
const keysJson = JSON.parse(R("db/issue-keys.json"));
assert.ok((Array.isArray(keysJson) ? keysJson : keysJson.keys).includes(K), "in db/issue-keys.json");
assert.ok(R("netlify/lib/stance-topic-vocab.mjs").includes("  " + K + ": { label:"), "has scorer words");
assert.ok(R("issue-scope.js").includes("    " + K + ': "Whether'), "has a statement");
const BILLS = { "H.R. 1047": "216-206", "H.R. 3616": "225-203", "H.R. 3628": "218-207", "H.R. 3632": "222-202" };
const seed = JSON.parse(R("db/vr-issue-seed.json")).measures;
const get = (n) => seed.find((m) => m.congress === 119 && m.number === n && m.chamber === "house");
const cons = R("consistency.js");
for (const [n, tally] of Object.entries(BILLS)) {
  const rows = (get(n)?.issues || []).filter((x) => x.issueKey === K);
  assert.equal(rows.length, 1, n + ": exactly one row");
  assert.equal(rows[0].supportMeaning, "yea_supports", n);
  assert.equal(rows[0].isPrimary, false, n + " is not primary");
  assert.equal(rows[0].weight, 100, n);
  assert.ok(get(n).issues.some((x) => x.issueKey === "energy_production" && x.isPrimary), n + " keeps its energy_production row");
  const esc = n.replace(/\./g, "\\.");
  const mine = cons.match(new RegExp("'" + esc + "\\|119\\|" + K + "':\\n\\s+'((?:[^'\\\\]|\\\\.)*)'"));
  const other = cons.match(new RegExp("'" + esc + "\\|119\\|energy_production':\\n\\s+'((?:[^'\\\\]|\\\\.)*)'"));
  assert.ok(mine && other, n + " effect lines present");
  assert.notEqual(mine[1], other[1], n + ": its own line, not the energy_production one");
  assert.ok(mine[1].length <= 140 && mine[1].endsWith("the House passed it " + tally + "."), n + " effect line shape");
}
const sql = R("netlify/database/migrations/20270101001030_vr_key_batch13.sql");
assert.ok(sql.includes("('" + K + "')"), "in dd_issue_keys");
for (const n of Object.keys(BILLS)) assert.ok(new RegExp("number = '" + n.replace(/\./g, "\\.") + "'[\\s\\S]*?'" + K + "', 100, false, 'yea_supports'").test(sql), n + " row in migration");
assert.equal((sql.match(/INSERT INTO vr_measure_issues/g) || []).length, 4);
assert.ok(!/vr_positions|vr_roll_calls|vr_votes|UPDATE |DELETE /.test(sql), "insert-only");
const docs = JSON.parse(R("db/bill-docs.json")).docs;
assert.equal(Object.values(docs).filter((d) => (d.m || []).some((x) => x.k === K)).length, 4, "4 unique bills on the topic");
console.log("test-key-batch13: ok");
