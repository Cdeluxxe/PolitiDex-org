// Batch 2 (Dec 2026): H.R. 3633, H.R. 6644, H.R. 6955, H.R. 7757 section mapping. Pins that every scored row in
// migration 001007 is mirrored in the seed, has an effect line, and is not also tag-only; that the migration sorts
// after batch 1B (001006); that only rows are added; and the tag-only ruling (H.R. 7757 opioid_crisis, a report).
import fs from "node:fs";
import assert from "node:assert/strict";
const R = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const MIG = "20270101001007_vr_batch2_deep_map.sql";
const sql = R("netlify/database/migrations/" + MIG);
const tags = JSON.parse(R("db/bill-topic-tags.json")).bills;
const seed = JSON.parse(R("db/vr-issue-seed.json")).measures;
const cons = R("consistency.js");
assert.ok(MIG > "20270101001006", "sorts after batch 1B");
const blocks = sql.split(/\n(?=-- H\.R\. \d+ · 119th)/).slice(1);
assert.equal(blocks.length, 4);
const scored = {};
for (const b of blocks) {
  const num = b.match(/^-- (H\.R\. \d+)/)[1];
  const rows = [...b.matchAll(/INSERT INTO vr_measure_issues[\s\S]*?VALUES \(m_id, '([a-z_]+)', 20, false, '(yea_\w+)'/g)].map((m) => [m[1], m[2]]);
  scored[num] = rows;
  assert.equal(new Set(rows.map((r) => r.join("|"))).size, rows.length, `${num}: no duplicate (key, side)`);
  const s = seed.find((m) => m.congress === 119 && m.number === num);
  for (const [k, side] of rows) {
    assert.ok(s.issues.some((i) => i.issueKey === k && i.supportMeaning === side), `${num}: ${k}/${side} mirrored in the seed`);
    assert.ok(cons.includes(`'${num}|119|${k}'`), `${num}: ${k} has an effect line`);
    assert.ok(!(tags["119|" + num] || []).some((t) => t.k === k), `${num}: ${k} is scored, not tag-only`);
  }
}
assert.deepEqual(scored["H.R. 3633"], [["states_federal_power", "yea_opposes"]]);
assert.equal(scored["H.R. 6644"].length, 6);
assert.deepEqual(scored["H.R. 6955"], [["congress_oversight", "yea_supports"]]);
assert.deepEqual(scored["H.R. 7757"], [["ai_regulation", "yea_supports"]]);
assert.deepEqual((tags["119|H.R. 7757"] || []).map((t) => t.k), ["opioid_crisis"]);
assert.ok(!/H\.R\. 9237/.test(sql.replace(/^--.*$/gm, "")), "H.R. 9237 is not mapped (engrossed text not on GovInfo)");
const body = sql.replace(/^--.*$/gm, "");
assert.ok(!/DELETE|UPDATE |vr_positions|vr_roll|dd_issue_keys/i.test(body), "only adds rows; no new keys");
assert.ok(/Minor-level effect/.test(sql));
console.log("test-batch2: ok", JSON.stringify(Object.fromEntries(Object.entries(scored).map(([k, v]) => [k, v.length]))));
