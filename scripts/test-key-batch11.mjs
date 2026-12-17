// Key batch 11 (Dec 2026): four new topic keys, their sides on bills, and tag-only bills.
// Pins the key definitions (both ISSUE_MAP copies), parents, families, every seeded side, the migration
// rows, the tag-only entries, no roll call / position writes, and neutral copy.
import fs from "node:fs";
import assert from "node:assert/strict";
const R = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const KEYS = {
  disability_services: { core: "healthcare" },
  cancer_screening: { core: "healthcare" },
  tribal_water_rights: { parent: "tribal_consultation", core: "climate_energy" },
  illegal_fishing: { core: "climate_energy" },
};
const im = R("issue-map.js"), at = R("alignment-tool.js");
const coreOf = JSON.parse(R("netlify/lib/issue-core-of.json")).coreOf;
const keysJson = JSON.parse(R("db/issue-keys.json"));
const keyList = Array.isArray(keysJson) ? keysJson : keysJson.keys;
for (const [k, d] of Object.entries(KEYS)) {
  for (const [name, src] of [["issue-map.js", im], ["alignment-tool.js", at]]) {
    const m = src.match(new RegExp("^      " + k + ": \\{ label: '([^']+)', chip: '([^']+)', cat: '([a-z]+)',( parent: '([a-z_]+)',)? stanceKeys: \\[\\]", "m"));
    assert.ok(m, k + " defined in " + name);
    assert.equal(m[5] || undefined, d.parent, k + " parent in " + name);
    assert.ok(!/\b(democrat|republican|bipartisan|equity|utah-first)\b/i.test(m[1] + m[2]), k + ": neutral label and chip");
  }
  assert.equal(coreOf[k], d.core, k + " family");
  assert.ok(keyList.includes(k), k + " in db/issue-keys.json");
  assert.ok(R("netlify/lib/stance-topic-vocab.mjs").includes("  " + k + ": { label:"), k + " has scorer words");
  assert.ok(R("issue-scope.js").includes("    " + k + ': "Whether'), k + " has a statement");
}
const seed = JSON.parse(R("db/vr-issue-seed.json")).measures;
const get = (c, n) => seed.find((m) => m.congress === c && m.number === n);
const side = (c, n, k) => { const i = get(c, n)?.issues.filter((x) => x.issueKey === k); assert.equal(i?.length, 1, c + " " + n + " " + k + ": exactly one row"); return i[0].supportMeaning; };
const EXPECT = [
  [119, "H.R. 8884", "disability_services", "yea_supports"],
  [119, "H.R. 4541", "cancer_screening", "yea_supports"],
  [119, "S. 240", "tribal_water_rights", "yea_supports"],
  [119, "S. 4890", "tribal_water_rights", "yea_supports"],
  [119, "S. 283", "illegal_fishing", "yea_supports"],
];
for (const [c, n, k, s] of EXPECT) assert.equal(side(c, n, k), s, c + " " + n + " " + k);
// Earlier rows are untouched: H.R. 8884 keeps social_security as primary, H.R. 2304 keeps minimum_wage.
assert.ok(get(119, "H.R. 8884").issues.some((x) => x.issueKey === "social_security"));
// No weights: the seed carries no weight or isPrimary.
assert.ok(get(119, "H.R. 8884").issues.every((x) => !("weight" in x) && !("isPrimary" in x)), "seed rows carry no weight or isPrimary");
assert.ok(get(119, "H.R. 2304").issues.every((x) => x.issueKey !== "disability_services"), "H.R. 2304 is tag-only");
// Migration: one row per seeded side, keys registered, no roll call or position writes.
const sql = R("netlify/database/migrations/20270101001020_vr_key_batch11.sql");
for (const k of Object.keys(KEYS)) assert.ok(sql.includes("('" + k + "')"), k + " in dd_issue_keys");
for (const [, n, k, s] of EXPECT) assert.ok(new RegExp("number = '" + n.replace(/\./g, "\\.") + "'[\\s\\S]*?'" + k + "', \\d+, [^,]+, '" + s + "'").test(sql), n + " row in migration");
assert.equal((sql.match(/INSERT INTO vr_measure_issues/g) || []).length, EXPECT.length);
assert.ok(!/vr_positions|vr_roll_calls|vr_votes/.test(sql), "no position or roll call writes");
// Tag-only entries.
const tags = JSON.parse(R("db/bill-topic-tags.json")).bills;
for (const b of ["119|H.R. 2304", "2023GS|H.B. 105", "2024GS|H.B. 137", "2025GS|H.B. 310"]) assert.ok(tags[b].some((t) => t.k === "disability_services"), b);
// Every new key has bills on its topic page (bill-docs), so its share card shows.
const docs = JSON.parse(R("db/bill-docs.json")).docs;
const count = (k) => Object.values(docs).filter((d) => (d.m || []).some((x) => x.k === k)).length;
assert.equal(count("disability_services"), 5);
assert.equal(count("cancer_screening"), 1);
assert.equal(count("tribal_water_rights"), 2);
assert.equal(count("illegal_fishing"), 1);
// No bill is on both sides of a new key.
for (const d of Object.values(docs)) for (const k of Object.keys(KEYS)) { const ds = new Set((d.m || []).filter((x) => x.k === k && x.d).map((x) => x.d)); assert.ok(ds.size <= 1, d.n + " " + k); }
console.log("test-key-batch11: ok");
