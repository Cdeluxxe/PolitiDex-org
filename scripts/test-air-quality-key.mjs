// Air quality key (Dec 2026): one new topic key (air_quality), key only, no bill mapped.
// Pins the key definition (both ISSUE_MAP copies), family, generated lists, related pairs,
// statement, scorer words, topic page in the sitemap, neutral copy, and that no bill is mapped.
import fs from "node:fs";
import assert from "node:assert/strict";
const R = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const K = "air_quality";
for (const name of ["issue-map.js", "alignment-tool.js"]) {
  const src = R(name);
  const m = src.match(new RegExp("^      " + K + ": \\{ label: '([^']+)', chip: '([^']+)', cat: '([a-z]+)',( parent: '([a-z_]+)',)? stanceKeys: \\[\\]", "m"));
  assert.ok(m, K + " defined in " + name);
  assert.equal(m[1], "🌬️ Air Quality");
  assert.equal(m[3], "enviro");
  assert.equal(m[5] || undefined, undefined, K + " has no parent in " + name);
  assert.ok(!/\b(democrat|republican|bipartisan|equity|utah-first)\b/i.test(m[1] + m[2]), "neutral label and chip");
  assert.ok(/keys: \['climate_action'[^\]]*'air_quality'\]/.test(src), "listed in the climate and energy family in " + name);
  assert.ok(src.includes("SCOPE (air_quality)") && src.includes("POLARITY: 'support' = set, keep or tighten limits on air pollution"), "scope and polarity written in " + name);
}
assert.equal(JSON.parse(R("netlify/lib/issue-core-of.json")).coreOf[K], "climate_energy");
const keysJson = JSON.parse(R("db/issue-keys.json"));
assert.ok((Array.isArray(keysJson) ? keysJson : keysJson.keys).includes(K), "in db/issue-keys.json");
assert.ok(R("netlify/lib/related-issue-keys.mjs").includes('"' + K + '"'), "in related-issue-keys");
assert.ok(R("netlify/lib/stance-topic-vocab.mjs").includes("  " + K + ": { label:"), "has scorer words");
assert.ok(R("issue-scope.js").includes("    " + K + ': "Whether'), "has a statement");
assert.ok(R("sitemap.xml").includes("https://politidex.fyi/i/" + K + "</loc>"), "topic page in sitemap");
const seed = JSON.parse(R("db/vr-issue-seed.json")).measures;
// The key shipped with no bills mapped; the post-reset mapping pass (migration 20270101001043)
// maps exactly these five federal measures on air_quality, one side each, with no weights.
const mapped = seed.filter((m) => (m.issues || []).some((x) => x.issueKey === K));
assert.deepEqual(mapped.map((m) => m.congress + "|" + m.number).sort(), ["119|H.Amdt. 207", "119|H.J.Res. 210", "119|H.J.Res. 213", "119|H.J.Res. 89", "119|H.R. 7567"], "air_quality federal mappings");
for (const m of mapped) for (const x of m.issues) if (x.issueKey === K) assert.ok(!("weight" in x) && !("isPrimary" in x) && !("weightLevel" in x) && !("primary" in x), m.number + " air_quality row carries a ranking field");
console.log("test-air-quality-key: ok");
