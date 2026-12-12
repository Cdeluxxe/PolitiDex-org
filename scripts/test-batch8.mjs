// Batch 8 (Dec 2026): H.R. 4776 (119), H.R. 2377 (117), H.R. 7910 (117) section mapping. Pins that every scored row in
// migration 001025 is mirrored in the seed, has an effect line, is not also tag-only, and has a provision row on the same
// side carrying an approved weight level (1, 2 or 4) and a reason; that the migration sorts after 001023 and stays out of
// 001024 (data center batch 2); that only rows are added; and that no row lands on a no-pole or *_balance key.
import fs from "node:fs";
import assert from "node:assert/strict";
const R = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const MIG = "20270101001025_vr_batch8_deep_map.sql";
const sql = R("netlify/database/migrations/" + MIG);
const tags = JSON.parse(R("db/bill-topic-tags.json")).bills;
const seed = JSON.parse(R("db/vr-issue-seed.json")).measures;
const keys = JSON.parse(R("db/issue-keys.json")).keys;
const cons = R("consistency.js");
const helpers = R("stance-helpers.js");
const noPole = new Set([.../var _RD_NO_POLE = \{([\s\S]*?)\};/.exec(helpers)[1].replace(/\/\/.*$/gm, "").matchAll(/([A-Za-z0-9_]+)\s*:/g)].map((m) => m[1]));
for (const other of ["20270101001019_vr_batch7_deep_map.sql", "20270101001023_vr_datacenter_keys.sql", "20270101001024"]) assert.ok(MIG > other, "sorts after " + other);
assert.ok(!MIG.startsWith("20270101001024"), "not the number data center batch 2 holds");
const blocks = sql.split(/\n(?=-- (?:H\.R\.|S\.) \d+ · \d+th)/).slice(1);
assert.equal(blocks.length, 3);
const scored = {};
for (const b of blocks) {
  const [, num, cong] = b.match(/^-- ((?:H\.R\.|S\.) \d+) · (\d+)th/);
  const rows = [...b.matchAll(/INSERT INTO vr_measure_issues[\s\S]*?VALUES \(m_id, '([a-z_]+)', (\d+), (true|false), '(yea_\w+)'/g)].map((m) => [m[1], m[4], Number(m[2]), m[3] === "true"]);
  scored[cong + "|" + num] = rows;
  const provs = [...b.matchAll(/INSERT INTO vr_measure_provisions[\s\S]*?VALUES \(m_id, '(?:[^']|'')+', '(?:[^']|'')+', '([a-z_]+)', '(yea_\w+)', '[^']+', \d+, (\d+), '((?:[^']|'')+)'\);/g)].map((m) => ({ k: m[1] + "|" + m[2], lv: Number(m[3]), why: m[4] }));
  assert.equal(provs.length, rows.length, num + ": one provision row per scored row");
  for (const p of provs) {
    assert.ok([1, 2, 4].includes(p.lv), num + ": provision level is minor, standard or major");
    assert.ok(p.why.length > 20, num + ": provision has a weight reason");
  }
  const s = seed.filter((m) => m.congress === Number(cong) && m.number === num);
  assert.equal(s.length, 1, num + " once in the seed");
  for (const [k, side] of rows) {
    assert.ok(keys.includes(k), num + ": " + k + " is an existing key");
    assert.ok(!noPole.has(k) && !/_balance$/.test(k), num + ": " + k + " is not a no-pole or balance key");
    assert.ok(provs.some((p) => p.k === k + "|" + side), num + ": " + k + " has a provision row on the same side");
    assert.ok(s[0].issues.some((i) => i.issueKey === k && i.supportMeaning === side), num + ": " + k + "/" + side + " mirrored in the seed");
    assert.equal(s[0].issues.filter((i) => i.issueKey === k).length, 1, num + ": " + k + " has one seed row");
    assert.ok(cons.includes("'" + num + "|" + cong + "|" + k + "'"), num + ": " + k + " has an effect line");
    assert.ok(!(tags[cong + "|" + num] || []).some((t) => t.k === k), num + ": " + k + " is scored, not tag-only");
  }
}
assert.deepEqual(Object.fromEntries(Object.entries(scored).map(([k, v]) => [k, v.map((r) => r[0] + "|" + r[1])])), {
  "119|H.R. 4776": ["judicial_check|yea_opposes"],
  "117|H.R. 2377": ["gun_rights|yea_opposes"],
  "117|H.R. 7910": ["tough_on_crime|yea_supports"],
});
for (const k of Object.keys(scored)) assert.ok(scored[k].every((r) => r[2] === 20 && r[3] === false), k + ": weight 20, not primary");
assert.ok(/Sec\. 3 \(new NEPA Sec\. 110B\)/.test(sql) && /Secs\. 2, 3/.test(sql) && /Title II, Secs\. 201, 203/.test(sql), "sections cited");
const body = sql.replace(/^--.*$/gm, "");
assert.ok(!/\b(?:DELETE|UPDATE)\b/.test(body) && !/vr_positions|vr_rollcalls|vr_member_votes|dd_issue_keys/i.test(body), "only adds rows; no votes, no new keys");
assert.ok(!/INSERT INTO vr_measures\b/.test(body), "no measure is created");
assert.ok(!/\bequity\b|bipartisan|Utah-first|Republican|Democrat/i.test(sql), "copy rules");
console.log("test-batch8: ok", JSON.stringify(Object.fromEntries(Object.entries(scored).map(([k, v]) => [k, v.length]))));
