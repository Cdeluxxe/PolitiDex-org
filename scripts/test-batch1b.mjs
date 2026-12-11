// Batch 1B (Dec 2026): H.R. 7148, H.R. 7567, H.R. 8595, H.R. 3838 section mapping. Pins that every scored row in
// migration 001006 is mirrored in the seed, has an effect line, and is not also tag-only; that a split topic has
// one row per side; and the owner's rulings (flag rule, usaid, iran unscored; 7567 pesticide removed rows not re-added).
import fs from "node:fs";
import assert from "node:assert/strict";
const R = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const sql = R("netlify/database/migrations/20270101001006_vr_batch1b_deep_map.sql");
const tags = JSON.parse(R("db/bill-topic-tags.json")).bills;
const seed = JSON.parse(R("db/vr-issue-seed.json")).measures;
const cons = R("consistency.js");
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
const sides = (n, k) => scored[n].filter((r) => r[0] === k).map((r) => r[1]).sort();
assert.deepEqual(sides("H.R. 7567", "climate_action"), ["yea_opposes", "yea_supports"]);
assert.deepEqual(sides("H.R. 7567", "pesticide_rules"), ["yea_opposes", "yea_supports"]);
assert.deepEqual(sides("H.R. 7567", "cannabis_reform"), ["yea_opposes"]);
assert.deepEqual(sides("H.R. 8595", "pandemic_preparedness"), ["yea_opposes", "yea_supports"]);
for (const n of ["H.R. 7148", "H.R. 7567", "H.R. 3838", "H.R. 8595"]) assert.ok(!tags["119|" + n], `${n} has no tag-only topics`);
// Owner ruling (Dec 10, 2026): H.R. 8595 Secs. 7047(a) and 7048(j) are scored Supports on russia_sanctions (no longer tag-only).
// H.R. 7148 has Sec. 7047(a) but not the Sec. 7048(j) multilateral procurement bar, so it gets no russia_sanctions row.
assert.deepEqual(sides("H.R. 8595", "russia_sanctions"), ["yea_supports"]);
assert.deepEqual(sides("H.R. 7148", "russia_sanctions"), []);
assert.deepEqual(sides("H.R. 8595", "ukraine_policy"), ["yea_supports"]);
assert.deepEqual(sides("H.R. 7148", "ukraine_policy"), ["yea_supports"]);
for (const k of ["usaid_foreign_aid", "iran_policy"]) for (const n of Object.keys(scored)) assert.ok(!scored[n].some((r) => r[0] === k), `${n}: ${k} not scored`);
const body = sql.replace(/^--.*$/gm, "");
assert.ok(!/7067\(a\)/.test(body), "Sec. 7067(a) flag rule is not scored");
assert.ok(!/10205|10206|10207/.test(body), "the removed H.R. 7567 pesticide sections are not added");
assert.ok(!/Sec\. 4102/.test(body), "7567 SNAP row cites Sec. 4111 only");
assert.ok(!/Sec\. 1622/.test(body), "3838 Sec. 1622 is not cited");
assert.ok(/Minor-level effect/.test(sql) && scored["H.R. 7148"].some((r) => r[0] === "free_speech") && scored["H.R. 3838"].some((r) => r[0] === "gun_rights"));
assert.ok(!/DELETE|UPDATE |vr_positions|vr_roll/i.test(body), "only adds rows");
console.log("test-batch1b: ok", JSON.stringify(Object.fromEntries(Object.entries(scored).map(([k, v]) => [k, v.length]))));
