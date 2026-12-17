// Batch 9 (Dec 2026): S. 1071 (119th, FY2026 NDAA as enacted, P.L. 119-60) section mapping. Pins that every scored
// row in migration 001029 is mirrored in the seed, has an effect line, is not also tag-only, and has a provision row on
// the same side carrying an approved weight level (1, 2 or 4) and a reason; that no key already on the measure is
// reused; that the migration sorts after 001027; that only rows are added; and that no row lands on a no-pole or
// *_balance key.
import fs from "node:fs";
import assert from "node:assert/strict";
const R = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const MIG = "20270101001029_vr_batch9_deep_map.sql";
const sql = R("netlify/database/migrations/" + MIG);
const tags = JSON.parse(R("db/bill-topic-tags.json")).bills;
const seed = JSON.parse(R("db/vr-issue-seed.json")).measures;
const keys = JSON.parse(R("db/issue-keys.json")).keys;
const cons = R("consistency.js");
const helpers = R("stance-helpers.js");
const noPole = new Set([.../var _RD_NO_POLE = \{([\s\S]*?)\};/.exec(helpers)[1].replace(/\/\/.*$/gm, "").matchAll(/([A-Za-z0-9_]+)\s*:/g)].map((m) => m[1]));
const migs = fs.readdirSync(new URL("../netlify/database/migrations/", import.meta.url));
for (const other of ["20270101001025_vr_batch8_deep_map.sql", "20270101001027_vr_week_dec12_bills_votes.sql"]) assert.ok(MIG > other, "sorts after " + other);
assert.equal(migs.filter((f) => f.startsWith("20270101001029")).length, 1, "001029 is used once");
const rows = [...sql.matchAll(/INSERT INTO vr_measure_issues[\s\S]*?VALUES \(m\.id, '([a-z_]+)', (\d+), (true|false), '(yea_\w+)'/g)].map((m) => [m[1], m[4], Number(m[2]), m[3] === "true"]);
const provs = [...sql.matchAll(/INSERT INTO vr_measure_provisions[\s\S]*?VALUES \(m\.id, '(?:[^']|'')+', '(?:[^']|'')+', '([a-z_]+)', '(yea_\w+)', '[^']+', \d+, (\d+), '((?:[^']|'')+)'\);/g)].map((m) => ({ k: m[1] + "|" + m[2], lv: Number(m[3]), why: m[4] }));
assert.equal(provs.length, rows.length, "one provision row per scored row");
for (const p of provs) {
  assert.ok([1, 2, 4].includes(p.lv), "provision level is minor, standard or major");
  assert.ok(p.why.length > 20, "provision has a weight reason");
}
const s = seed.filter((m) => m.congress === 119 && m.number === "S. 1071");
assert.equal(s.length, 1, "S. 1071 once in the seed");
const before = new Set(["strong_defense", "immig_fentanyl", "guard_authority", "israel_support", "states_federal_power"]);
for (const [k, side, w, prim] of rows) {
  assert.ok(keys.includes(k), k + " is an existing key");
  assert.ok(!before.has(k), k + " is not already on the measure");
  assert.ok(!noPole.has(k) && !/_balance$/.test(k), k + " is not a no-pole or balance key");
  assert.ok(w === 20 && prim === false, k + ": weight 20, not primary");
  assert.ok(provs.some((p) => p.k === k + "|" + side), k + " has a provision row on the same side");
  assert.equal(s[0].issues.filter((i) => i.issueKey === k).length, 1, k + " has one seed row");
  assert.ok(s[0].issues.some((i) => i.issueKey === k && i.supportMeaning === side && !("weight" in i) && !("isPrimary" in i)), k + "/" + side + " mirrored in the seed");
  assert.ok(cons.includes("'S. 1071|119|" + k + "'"), k + " has an effect line");
  assert.ok(!(tags["119|S. 1071"] || []).some((t) => t.k === k), k + " is scored, not tag-only");
}
assert.deepEqual(rows.map((r) => r[0] + "|" + r[1]), [
  "end_dei|yea_supports", "china_policy|yea_supports", "ukraine_aid|yea_supports", "taiwan_support|yea_supports",
  "military_cyber_ai|yea_supports", "military_pay_families|yea_supports", "child_care|yea_supports", "nuclear_power|yea_supports",
]);
assert.deepEqual(provs.map((p) => p.lv), [4, 4, 2, 2, 2, 1, 1, 1], "weight levels");
for (const sec of ["Sec. 901", "Secs. 1262, 1263, 8521", "Sec. 1243", "Secs. 1265, 1266", "Secs. 1533, 1534, 1535", "Sec. 622", "Secs. 586, 641", "Secs. 319, 321"]) assert.ok(sql.includes(sec), "cites " + sec);
const body = sql.replace(/^--.*$/gm, "");
assert.ok(!/\b(?:DELETE|UPDATE)\b/.test(body) && !/vr_positions|vr_rollcalls|vr_member_votes|dd_issue_keys/i.test(body), "only adds rows; no votes, no new keys");
assert.ok(!/INSERT INTO vr_measures\b/.test(body), "no measure is created");
assert.ok(!/\bequity\b|bipartisan|Utah-first|Republican|Democrat/i.test(sql), "copy rules");
assert.ok(!/\bequity\b|bipartisan/i.test(cons.split("batch 9.")[1].split("batch 8.")[0]), "effect-line copy rules");
console.log("test-batch9: ok", rows.length, "rows");
