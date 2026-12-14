// Batch 1A (Dec 2026): H.R. 8800 and S. 2296 section mapping. Pins that the tag-only topics
// (SAVE America Act and the culture riders on H.R. 8800; weak rows) write NO scored row, and that
// every scored row in migration 001002 is mirrored in the seed and has an effect line.
import fs from "node:fs";
import assert from "node:assert/strict";
const R = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const sql = R("netlify/database/migrations/20270101001002_vr_batch1a_ndaa_deep_map.sql");
const keys = JSON.parse(R("db/issue-keys.json")).keys;
for (const k of ["military_pay_families", "nuclear_weapons", "military_cyber_ai"]) {
  assert.ok(keys.includes(k), k + " is in the register");
  assert.ok(sql.includes(`('${k}')`), k + " is added to dd_issue_keys");
}
const tags = JSON.parse(R("db/bill-topic-tags.json")).bills;
const seed = JSON.parse(R("db/vr-issue-seed.json")).measures;
const blocks = sql.split(/\n(?=-- (?:H\.R\.|S\.) \d+ · 119th)/).slice(1);
assert.equal(blocks.length, 2);
const scored = {};
for (const b of blocks) {
  const num = b.match(/^-- ((?:H\.R\.|S\.) \d+)/)[1];
  scored[num] = [...b.matchAll(/INSERT INTO vr_measure_issues[\s\S]*?VALUES \(m_id, '([a-z_]+)'/g)].map((m) => m[1]);
  for (const t of tags["119|" + num] || []) assert.ok(!scored[num].includes(t.k), `${num}: tag-only ${t.k} has no scored row`);
  const s = seed.find((m) => m.congress === 119 && m.number === num);
  for (const k of scored[num]) {
    assert.ok(s.issues.some((i) => i.issueKey === k), `${num}: ${k} mirrored in the seed`);
    assert.ok(R("consistency.js").includes(`'${num}|119|${k}'`), `${num}: ${k} has an effect line`);
  }
}
// Owner rule (Dec 9, 2026): a clear side plus a cited section is scored. SAVE America and the riders are scored.
for (const k of ["proof_of_citizenship", "voter_id", "lgbtq_rights", "trans_athletes", "gun_rights", "union_rights"]) {
  assert.ok(scored["H.R. 8800"].includes(k), `H.R. 8800: ${k} is scored`);
  assert.ok(!(tags["119|H.R. 8800"] || []).some((t) => t.k === k), `H.R. 8800: ${k} is not tag-only`);
}
assert.ok(scored["S. 2296"].includes("military_pay_families"), "S. 2296: pay floor (Sec. 601) is scored");
// Only incidental, no-side mentions stay tag-only.
assert.deepEqual((tags["119|H.R. 8800"] || []).map((t) => t.k), ["ukraine_policy"]);
assert.ok(!tags["119|S. 2296"]);
assert.ok(!scored["H.R. 8800"].includes("ukraine_aid") && !scored["H.R. 8800"].includes("ukraine_policy"), "no Ukraine scoring on H.R. 8800");
assert.ok(!/H\.R\. 3838|S\. 1071/.test(sql.replace(/^--.*$/gm, "")), "H.R. 3838 and S. 1071 untouched");
console.log("test-batch1a-ndaa: ok", JSON.stringify(Object.fromEntries(Object.entries(scored).map(([k, v]) => [k, v.length]))));
