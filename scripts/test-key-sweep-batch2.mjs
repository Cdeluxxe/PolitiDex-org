// Key sweep batch 2 (Dec 2026): ten new topic keys, their sides on bills, and tag-only bills.
// Pins the key definitions (both ISSUE_MAP copies), parents, families, every seeded side, the migration
// rows, the tag-only entries, no roll call / position writes, and neutral copy.
import fs from "node:fs";
import assert from "node:assert/strict";
const R = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const KEYS = {
  offshore_drilling: { parent: "lands_energy", core: "climate_energy" },
  line_item_veto: { core: "checks_and_balances" },
  one_subject_rule: { core: "checks_and_balances" },
  civics_education: { core: "education_parental" },
  ai_content_labels: { parent: "tech_balance", core: "economy_cost_of_living" },
  fisa_surveillance: { core: "civil_rights_culture" },
  building_appliance_efficiency: { parent: "climate_action", core: "climate_energy" },
  daylight_saving_time: { core: "economy_cost_of_living" },
  travel_tourism: { core: "economy_cost_of_living" },
  financial_regulation: { core: "economy_cost_of_living" },
};
const im = R("issue-map.js"), at = R("alignment-tool.js");
const coreOf = JSON.parse(R("netlify/lib/issue-core-of.json")).coreOf;
const keysJson = JSON.parse(R("db/issue-keys.json"));
const keyList = Array.isArray(keysJson) ? keysJson : keysJson.keys;
for (const [k, d] of Object.entries(KEYS)) {
  for (const [name, src] of [["issue-map.js", im], ["alignment-tool.js", at]]) {
    const m = src.match(new RegExp("^      " + k + ": \\{ label: '([^']+)', chip: '([^']+)', cat: '([a-z]+)',( parent: '([a-z_]+)',)? stanceKeys: \\[\\]", "m"));
    assert.ok(m, `${k} defined in ${name}`);
    assert.equal(m[5] || undefined, d.parent, `${k} parent in ${name}`);
    assert.ok(!/\b(democrat|republican|bipartisan|equity|utah-first)\b/i.test(m[1] + m[2]), `${k}: neutral label and chip`);
  }
  assert.equal(coreOf[k], d.core, `${k} family`);
  assert.ok(keyList.includes(k), `${k} in db/issue-keys.json`);
  assert.ok(R("netlify/lib/stance-topic-vocab.mjs").includes(`  ${k}: { label:`), `${k} has scorer words`);
  assert.ok(R("issue-scope.js").includes(`    ${k}: "Whether`), `${k} has a statement`);
}
const seed = JSON.parse(R("db/vr-issue-seed.json")).measures;
const get = (c, n) => seed.find((m) => m.congress === c && m.number === n);
const side = (c, n, k) => { const i = get(c, n)?.issues.filter((x) => x.issueKey === k); assert.equal(i?.length, 1, `${c} ${n} ${k}: exactly one row`); return i[0].supportMeaning; };
const EXPECT = [
  [119, "H.R. 2848", "offshore_drilling", "yea_opposes"], [119, "S. 1445", "offshore_drilling", "yea_opposes"],
  [119, "H.R. 2881", "offshore_drilling", "yea_opposes"], [119, "S. 1486", "offshore_drilling", "yea_opposes"],
  [119, "H.R. 6068", "offshore_drilling", "yea_opposes"],
  [119, "H.R. 1979", "line_item_veto", "yea_supports"], [119, "H.J.Res. 8", "line_item_veto", "yea_supports"],
  [119, "H.R. 4324", "one_subject_rule", "yea_supports"],
  [119, "H.R. 8402", "civics_education", "yea_supports"], [119, "S. 2841", "civics_education", "yea_supports"], [119, "H.R. 10786", "civics_education", "yea_supports"],
  [119, "H.R. 6571", "ai_content_labels", "yea_supports"], [119, "H.R. 9578", "ai_content_labels", "yea_supports"],
  [118, "H.R. 7888", "fisa_surveillance", "yea_supports"], [118, "H.R. 2670", "fisa_surveillance", "yea_supports"],
  [119, "H.R. 4690", "building_appliance_efficiency", "yea_opposes"], [119, "H.R. 4758", "building_appliance_efficiency", "yea_opposes"],
  [119, "H.R. 139", "daylight_saving_time", "yea_supports"],
  [119, "H.R. 8897", "travel_tourism", "yea_supports"], [119, "S. 195", "travel_tourism", "yea_supports"],
  [119, "H.R. 6955", "financial_regulation", "yea_supports"],
];
for (const [c, n, k, s] of EXPECT) assert.equal(side(c, n, k), s, `${c} ${n} ${k}`);
// Batch 3's and earlier rows are untouched: H.R. 7888 keeps privacy_rights Opposes as primary.
assert.equal(get(118, "H.R. 7888").issues.find((i) => i.issueKey === "privacy_rights").supportMeaning, "yea_opposes");
assert.ok(!("isPrimary" in get(118, "H.R. 7888").issues.find((i) => i.issueKey === "privacy_rights")) && !("weight" in get(118, "H.R. 7888").issues.find((i) => i.issueKey === "privacy_rights")), "seed row carries no weight or isPrimary");
// One row per (bill, key) for the new keys: no bill is both sides of a key.
for (const m of seed) { const seen = new Set(); for (const i of m.issues) { if (!(i.issueKey in KEYS)) continue; assert.ok(!seen.has(i.issueKey), `${m.number}: ${i.issueKey} twice`); seen.add(i.issueKey); } }
// Tag-only: H.R. 7128 and H.R. 2478 carry the topic with no side and no row.
const tags = JSON.parse(R("db/bill-topic-tags.json")).bills;
for (const b of ["119|H.R. 7128", "119|H.R. 2478"]) assert.ok(tags[b].some((t) => t.k === "financial_regulation"), b);
for (const n of ["H.R. 7128", "H.R. 2478"]) assert.ok(!get(119, n), `${n} has no seed row`);
// Migration.
const sql = R("netlify/database/migrations/20270101001012_vr_key_sweep_batch2.sql");
const code = sql.replace(/^--.*$/gm, "");
for (const k of Object.keys(KEYS)) assert.ok(code.includes(`('${k}')`), `${k} in dd_issue_keys insert`);
assert.equal((code.match(/INSERT INTO vr_measure_issues/g) || []).length, EXPECT.length, "one issue row per seeded side");
assert.ok(!/vr_positions|vr_rollcalls|vr_roll_calls|vr_sponsorships|DELETE|UPDATE|DROP/i.test(code), "adds rows only: no positions, roll calls, deletes or updates");
assert.ok(!/H\.R\. 7128|H\.R\. 2478/.test(code), "tag-only bills have no row");
// Neutral copy in the new effect lines.
const cons = R("consistency.js");
const i0 = cons.indexOf("// Key sweep batch 2 (Dec 2026)");
assert.ok(i0 > 0, "effect lines present");
const block = cons.slice(i0, i0 + 6000);
assert.ok(!/\b(democrat|republican|bipartisan|equity)\b/i.test(block), "no party labels in effect lines");
console.log("test-key-sweep-batch2: ok");
