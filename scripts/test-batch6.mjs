// Batch 6 (Dec 2026): S. 3373 (117), H.R. 1319 (117), H.R. 1 (117) section mapping. Pins that every scored row in migration 001018
// is mirrored in the seed, has an effect line, and is not also tag-only; that the migration sorts after 001015 and the
// numbers open PRs hold (001016, 001017); that only rows are added; and that no row lands on a no-pole or *_balance key.
import fs from "node:fs";
import assert from "node:assert/strict";
const R = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const MIG = "20270101001018_vr_batch6_deep_map.sql";
const sql = R("netlify/database/migrations/" + MIG);
const tags = JSON.parse(R("db/bill-topic-tags.json")).bills;
const seed = JSON.parse(R("db/vr-issue-seed.json")).measures;
const keys = JSON.parse(R("db/issue-keys.json")).keys;
const cons = R("consistency.js");
const helpers = R("stance-helpers.js");
const noPole = new Set([.../var _RD_NO_POLE = \{([\s\S]*?)\};/.exec(helpers)[1].replace(/\/\/.*$/gm, "").matchAll(/([A-Za-z0-9_]+)\s*:/g)].map((m) => m[1]));
for (const other of ["20270101001015_vr_batch5_deep_map.sql", "20270101001016_vr_key_batch11.sql", "20270101001017_vr_doge_drop_hr3733_hr1321.sql"]) assert.ok(MIG > other, "sorts after " + other);
const blocks = sql.split(/\n(?=-- (?:H\.R\.|S\.) \d+ · \d+th)/).slice(1);
assert.equal(blocks.length, 3);
const scored = {};
for (const b of blocks) {
  const [, num, cong] = b.match(/^-- ((?:H\.R\.|S\.) \d+) · (\d+)th/);
  const rows = [...b.matchAll(/INSERT INTO vr_measure_issues[\s\S]*?VALUES \(m_id, '([a-z_]+)', (\d+), (true|false), '(yea_\w+)'/g)].map((m) => [m[1], m[4], Number(m[2]), m[3] === "true"]);
  scored[cong + "|" + num] = rows;
  assert.equal(new Set(rows.map((r) => r[0])).size, rows.length, num + ": one side per topic");
  const provs = [...b.matchAll(/INSERT INTO vr_measure_provisions[\s\S]*?VALUES \(m_id, '(?:[^']|'')+', '(?:[^']|'')+', '([a-z_]+)', '(yea_\w+)'/g)].map((m) => m[1] + "|" + m[2]);
  const s = seed.filter((m) => m.congress === Number(cong) && m.number === num);
  assert.equal(s.length, 1, num + " once in the seed");
  for (const [k, side] of rows) {
    assert.ok(keys.includes(k), num + ": " + k + " is an existing key");
    assert.ok(!noPole.has(k) && !/_balance$/.test(k), num + ": " + k + " is not a no-pole or balance key");
    assert.ok(provs.includes(k + "|" + side), num + ": " + k + " has a provision row on the same side");
    assert.ok(s[0].issues.some((i) => i.issueKey === k && i.supportMeaning === side), num + ": " + k + "/" + side + " mirrored in the seed");
    assert.equal(s[0].issues.filter((i) => i.issueKey === k).length, 1, num + ": " + k + " has one seed row");
    assert.ok(cons.includes("'" + num + "|" + cong + "|" + k + "'"), num + ": " + k + " has an effect line");
    assert.ok(!(tags[cong + "|" + num] || []).some((t) => t.k === k), num + ": " + k + " is scored, not tag-only");
  }
}
const n = (k) => scored[k].length;
assert.equal(n("117|S. 3373"), 1);
assert.equal(n("117|H.R. 1319"), 13);
assert.equal(n("117|H.R. 1"), 7);
for (const k of Object.keys(scored)) assert.ok(scored[k].every((r) => r[2] === 20 && r[3] === false), k + ": weight 20, not primary");
const opp = Object.entries(scored).flatMap(([k, v]) => v.filter((r) => r[1] === "yea_opposes").map((r) => k + "|" + r[0])).sort();
assert.deepEqual(opp, ["117|H.R. 1319|usaid_foreign_aid", "117|H.R. 1|voter_id"], "the two Opposes rows");
const body = sql.replace(/^--.*$/gm, "");
assert.ok(!/\b(?:DELETE|UPDATE)\b/.test(body) && !/vr_positions|vr_rollcalls|vr_member_votes|dd_issue_keys/i.test(body), "only adds rows; no votes, no new keys");
assert.ok(!/INSERT INTO vr_measures\b/.test(body), "no measure is created");
assert.ok(!/congress = 119/.test(body), "117th bills only (not the 119th H.R. 1)");
assert.ok(!/\bequity\b|bipartisan|Utah-first/i.test(body), "copy rules");
console.log("test-batch6: ok", JSON.stringify(Object.fromEntries(Object.entries(scored).map(([k, v]) => [k, v.length]))));
