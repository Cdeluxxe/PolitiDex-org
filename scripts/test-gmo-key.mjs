// GMO key (Dec 2026): the new key gmo_rules and its three sides.
// Pins the key definition (both ISSUE_MAP copies, no parent), family, the seeded sides, the migration rows,
// no roll call / position writes, and neutral copy.
// Close calls for Colt's OK (also in the migration and PR body): (1) H.R. 7567 Sec. 10201(b) scored Opposes
// though narrow; (2) H.R. 7567 Secs. 10006 and 10213 left unscored (lab organisms, coordinating office);
// (3) weight 20 for one provision in a large bill; (4) grade impact is information only.
import fs from "node:fs";
import assert from "node:assert/strict";
const R = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const K = "gmo_rules";
for (const [name, src] of [["issue-map.js", R("issue-map.js")], ["alignment-tool.js", R("alignment-tool.js")]]) {
  const m = src.match(new RegExp("^      " + K + ": \\{ label: '([^']+)', chip: '([^']+)', cat: '([a-z]+)',( parent: '([a-z_]+)',)? stanceKeys: \\[\\]", "m"));
  assert.ok(m, K + " defined in " + name);
  assert.equal(m[1], "🧬 GMO Labeling & Safety Rules");
  assert.equal(m[3], "health");
  assert.equal(m[5], undefined, "no parent in " + name);
  assert.ok(!/\b(democrat|republican|bipartisan|equity|utah-first)\b/i.test(m[1] + m[2]), "neutral label and chip");
  assert.ok(/keys: \['healthcare_market'[^\]]*'gmo_rules'\]/.test(src), "listed in the health family in " + name);
}
assert.equal(JSON.parse(R("netlify/lib/issue-core-of.json")).coreOf[K], "healthcare");
const kj = JSON.parse(R("db/issue-keys.json"));
assert.ok((Array.isArray(kj) ? kj : kj.keys).includes(K), "in db/issue-keys.json");
assert.ok(R("netlify/lib/stance-topic-vocab.mjs").includes("  " + K + ": { label:"), "has scorer words");
assert.ok(R("issue-scope.js").includes("    " + K + ': "Whether'), "has a statement");
const seed = JSON.parse(R("db/vr-issue-seed.json")).measures;
const side = (c, n) => { const i = seed.find((m) => m.congress === c && m.number === n)?.issues.filter((x) => x.issueKey === K); assert.equal(i?.length, 1, n + ": exactly one row"); assert.ok(!("weight" in i[0]) && !("isPrimary" in i[0]), n + ": seed row carries no weight or isPrimary"); return i[0].supportMeaning; };
const EXPECT = [[119, "H.R. 5371", "yea_supports"], [118, "H.R. 4366", "yea_supports"], [119, "H.R. 7567", "yea_opposes"]];
for (const [c, n, s] of EXPECT) assert.equal(side(c, n), s, n);
assert.ok(seed.find((m) => m.number === "H.R. 7567" && m.congress === 119).issues.some((x) => x.issueKey === "farm_programs"), "H.R. 7567 keeps its farm_programs row");
const sql = R("netlify/database/migrations/20270101001022_vr_gmo_key.sql");
assert.ok(sql.includes("('" + K + "')"), "in dd_issue_keys");
for (const [c, n, s] of EXPECT) assert.ok(new RegExp("number = '" + n.replace(/\./g, "\\.") + "'[\\s\\S]*?'" + K + "', 20, false, '" + s + "'").test(sql), n + " row in migration");
assert.equal((sql.match(/INSERT INTO vr_measure_issues/g) || []).length, 3);
assert.ok(!/vr_positions|vr_roll_calls|vr_votes/.test(sql.replace(/^--.*$/gm, "")), "no position or roll call writes");
assert.ok(/close calls? for colt's ok/i.test(sql), "close calls are flagged in the migration");
const docs = JSON.parse(R("db/bill-docs.json")).docs;
const on = Object.values(docs).filter((d) => (d.m || []).some((x) => x.k === K));
// H.R. 5371 is a mandate-bill page whose roll calls the fiscal-enforcement pass declined (no admitted roll call, no
// migration-held measure), so only H.R. 4366 and H.R. 7567 show on the topic page today; its row is in the migration and
// is skipped with a NOTICE until the measure is on file.
assert.equal(on.length, 2, "two bills on the topic page");
for (const d of on) { const ds = new Set(d.m.filter((x) => x.k === K && x.d).map((x) => x.d)); assert.ok(ds.size <= 1, d.n); }
console.log("test-gmo-key: ok");
