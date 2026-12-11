// Batch 3 (Dec 2026): H.R. 3746 (118), H.R. 7888 (118), S. 2938 (117), H.R. 5376 (117), H.R. 815 (118) section mapping.
// Pins that every scored row in migration 001010 is mirrored in the seed, has an effect line, and is not also
// tag-only; that the migration sorts after 001009; that only rows are added; and the tag-only rulings.
import fs from "node:fs";
import assert from "node:assert/strict";
const R = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const MIG = "20270101001010_vr_batch3_deep_map.sql";
const sql = R("netlify/database/migrations/" + MIG);
const tags = JSON.parse(R("db/bill-topic-tags.json")).bills;
const seed = JSON.parse(R("db/vr-issue-seed.json")).measures;
const cons = R("consistency.js");
assert.ok(MIG > "20270101001009", "sorts after 001009");
const blocks = sql.split(/\n(?=-- (?:H\.R\.|S\.) \d+ · \d+th)/).slice(1);
assert.equal(blocks.length, 5);
const scored = {};
for (const b of blocks) {
  const [, num, cong] = b.match(/^-- ((?:H\.R\.|S\.) \d+) · (\d+)th/);
  const rows = [...b.matchAll(/INSERT INTO vr_measure_issues[\s\S]*?VALUES \(m_id, '([a-z_]+)', 20, false, '(yea_\w+)'/g)].map((m) => [m[1], m[2]]);
  scored[`${cong}|${num}`] = rows;
  assert.equal(new Set(rows.map((r) => r.join("|"))).size, rows.length, `${num}: no duplicate (key, side)`);
  const s = seed.find((m) => m.congress === Number(cong) && m.number === num);
  for (const [k, side] of rows) {
    assert.ok(s.issues.some((i) => i.issueKey === k && i.supportMeaning === side), `${num}: ${k}/${side} mirrored in the seed`);
    assert.ok(cons.includes(`'${num}|${cong}|${k}'`), `${num}: ${k} has an effect line`);
    assert.ok(!(tags[`${cong}|${num}`] || []).some((t) => t.k === k), `${num}: ${k} is scored, not tag-only`);
  }
}
assert.equal(scored["118|H.R. 3746"].length, 3);
assert.equal(scored["118|H.R. 7888"].length, 2);
assert.equal(scored["117|S. 2938"].length, 2);
assert.equal(scored["117|H.R. 5376"].length, 8);
assert.equal(scored["118|H.R. 815"].length, 3);
assert.ok(!scored["118|H.R. 815"].some((r) => r[0] === "usaid_foreign_aid"), "H.R. 815 usaid_foreign_aid stays off (removed earlier by the runbook rule 23 fix-up)");
assert.deepEqual((tags["118|H.R. 3746"] || []).map((t) => t.k), ["snap_benefits"]);
assert.deepEqual((tags["117|S. 2938"] || []).map((t) => t.k), ["health_drug_prices"]);
const body = sql.replace(/^--.*$/gm, "");
assert.ok(!/\b(?:DELETE|UPDATE)\b/.test(body) && !/vr_positions|vr_roll|dd_issue_keys/i.test(body), "only adds rows; no new keys");
assert.ok(!/H\.R\. 9237|S\. 5653/.test(body), "H.R. 9237 and S. 5653 are not in this batch");
// The FISA reform sections sit beside the scored privacy_rights Opposes row as a preview-only provision on the other side.
assert.ok(/'privacy_rights', 'yea_supports'/.test(blocks.find((b) => b.startsWith("-- H.R. 7888"))), "H.R. 7888 privacy_rights reform provision row");
console.log("test-batch3: ok", JSON.stringify(Object.fromEntries(Object.entries(scored).map(([k, v]) => [k, v.length]))));
