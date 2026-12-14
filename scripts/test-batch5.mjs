// Batch 5 (Dec 2026): S. 1605 (117), H.R. 7776 (117), H.R. 4346 (117), H.R. 3684 (117) section mapping. Pins that every scored row in migration 001015
// is mirrored in the seed, has an effect line, and is not also tag-only; that the migration sorts after 001010;
// that only rows are added; and the tag-only rulings.
import fs from "node:fs";
import assert from "node:assert/strict";
const R = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const MIG = "20270101001015_vr_batch5_deep_map.sql";
const sql = R("netlify/database/migrations/" + MIG);
const tags = JSON.parse(R("db/bill-topic-tags.json")).bills;
const seed = JSON.parse(R("db/vr-issue-seed.json")).measures;
const cons = R("consistency.js");
assert.ok(MIG > "20270101001012_vr_key_sweep_batch2.sql" && MIG > "20270101001013_vr_doge_four_tag_only.sql", "sorts after 001012 and 001013");
const blocks = sql.split(/\n(?=-- (?:H\.R\.|S\.) \d+ · \d+th)/).slice(1);
assert.equal(blocks.length, 4);
const scored = {};
for (const b of blocks) {
  const [, num, cong] = b.match(/^-- ((?:H\.R\.|S\.) \d+) · (\d+)th/);
  const rows = [...b.matchAll(/INSERT INTO vr_measure_issues[\s\S]*?VALUES \(m_id, '([a-z_]+)', (\d+), (true|false), '(yea_\w+)'/g)].map((m) => [m[1], m[4], Number(m[2]), m[3] === "true"]);
  scored[`${cong}|${num}`] = rows;
  assert.equal(new Set(rows.map((r) => r[0])).size, rows.length, `${num}: one side per topic`);
  const provs = [...b.matchAll(/INSERT INTO vr_measure_provisions[\s\S]*?VALUES \(m_id, '(?:[^']|'')+', '(?:[^']|'')+', '([a-z_]+)', '(yea_\w+)'/g)].map((m) => m[1] + "|" + m[2]);
  const s = seed.find((m) => m.congress === Number(cong) && m.number === num);
  assert.ok(s, `${num} in the seed`);
  for (const [k, side] of rows) {
    assert.ok(provs.includes(k + "|" + side), `${num}: ${k} has a provision row on the same side`);
    assert.ok(s.issues.some((i) => i.issueKey === k && i.supportMeaning === side), `${num}: ${k}/${side} mirrored in the seed`);
    assert.ok(!s.issues.some((i) => i.issueKey === k && i.supportMeaning !== side), `${num}: ${k} has only one side in the seed`);
    assert.ok(cons.includes(`'${num}|${cong}|${k}'`), `${num}: ${k} has an effect line`);
    assert.ok(!(tags[`${cong}|${num}`] || []).some((t) => t.k === k), `${num}: ${k} is scored, not tag-only`);
  }
}
const n = (k) => scored[k].length;
assert.equal(n("117|S. 1605"), 4);
assert.equal(n("117|H.R. 7776"), 5);
assert.equal(n("117|H.R. 4346"), 2);
assert.equal(n("117|H.R. 3684"), 4);
for (const k of Object.keys(scored)) assert.ok(scored[k].every((r) => r[2] === 20 && r[3] === false && r[1] === "yea_supports"), `${k}: weight 20, not primary, Supports`);
assert.ok(scored["117|H.R. 7776"].some((r) => r[0] === "medical_freedom"), "H.R. 7776 Sec. 525 ends the troop COVID-19 vaccine mandate: medical_freedom Supports");
for (const k of Object.keys(scored)) assert.ok(!tags[k], `${k}: no tag-only entries in this batch`);
const body = sql.replace(/^--.*$/gm, "");
assert.ok(!/\b(?:DELETE|UPDATE)\b/.test(body) && !/vr_positions|vr_rollcalls|vr_member_votes|dd_issue_keys/i.test(body), "only adds rows; no votes, no new keys");
assert.ok(!/INSERT INTO vr_measures\b/.test(body), "no measure is created");
assert.ok(!/H\.R\. (?:11235|11244|1145|3026|3733|1321)\b/.test(body), "bills handled in other PRs are not here");
assert.ok(!/\bequity\b|bipartisan|Utah-first/i.test(body), "copy rules");
console.log("test-batch5: ok", JSON.stringify(Object.fromEntries(Object.entries(scored).map(([k, v]) => [k, v.length]))));
