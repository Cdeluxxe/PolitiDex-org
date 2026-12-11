// Batch 4 (Dec 2026): H.R. 2670 (118), H.R. 5009 (118), H.R. 1968 (119), H.R. 471 (119) section mapping, plus
// H.R. 11235 (119, Stop Insider Trading Act, House passed 296-126). Pins that every scored row in migration 001011
// is mirrored in the seed, has an effect line, and is not also tag-only; that the migration sorts after 001010;
// that only rows are added (H.R. 11235's measure only when missing); and the tag-only rulings.
import fs from "node:fs";
import assert from "node:assert/strict";
const R = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const MIG = "20270101001011_vr_batch4_deep_map.sql";
const sql = R("netlify/database/migrations/" + MIG);
const tags = JSON.parse(R("db/bill-topic-tags.json")).bills;
const seed = JSON.parse(R("db/vr-issue-seed.json")).measures;
const cons = R("consistency.js");
assert.ok(MIG > "20270101001010_vr_batch3_deep_map.sql", "sorts after 001010");
const blocks = sql.split(/\n(?=-- (?:H\.R\.|S\.) \d+ · \d+th)/).slice(1);
assert.equal(blocks.length, 5);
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
assert.equal(n("118|H.R. 2670"), 7);
assert.equal(n("118|H.R. 5009"), 8);
assert.equal(n("119|H.R. 1968"), 2);
assert.equal(n("119|H.R. 471"), 2);
assert.deepEqual(scored["119|H.R. 11235"], [["stock_trading_ban", "yea_supports", 100, true], ["gov_transparency", "yea_supports", 60, false]]);
for (const k of ["118|H.R. 2670", "118|H.R. 5009", "119|H.R. 1968", "119|H.R. 471"]) assert.ok(scored[k].every((r) => r[2] === 20 && r[3] === false), `${k}: weight 20, not primary`);
assert.ok(scored["119|H.R. 471"].some((r) => r[0] === "judicial_check" && r[1] === "yea_opposes"), "H.R. 471 Sec. 121 limits court orders: judicial_check Opposes");
assert.deepEqual((tags["118|H.R. 2670"] || []).map((t) => t.k), ["nato_commitment", "china_policy"]);
assert.deepEqual((tags["119|H.R. 1968"] || []).map((t) => t.k), ["cybersecurity"]);
const body = sql.replace(/^--.*$/gm, "");
assert.ok(!/\b(?:DELETE|UPDATE)\b/.test(body) && !/vr_positions|vr_rollcalls|vr_member_votes|dd_issue_keys/i.test(body), "only adds rows; no votes, no new keys");
assert.equal((body.match(/INSERT INTO vr_measures\b/g) || []).length, 1, "only H.R. 11235 may be created");
assert.ok(/H\.R\. 11235[\s\S]*IF m_id IS NULL THEN\s+INSERT INTO vr_measures/.test(body), "H.R. 11235 is created only when missing");
assert.ok(!/H\.R\. (?:9237|11244)\b/.test(body), "H.R. 9237 (no posted House text) and H.R. 11244 (not passed) are not in this batch");
assert.ok(!/\bequity\b|bipartisan|Utah-first/i.test(body.replace(/diversity, equity, and inclusion/gi, "")), "copy rules");
console.log("test-batch4: ok", JSON.stringify(Object.fromEntries(Object.entries(scored).map(([k, v]) => [k, v.length]))));
