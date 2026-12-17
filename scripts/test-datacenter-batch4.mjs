// Data center batch 4 (Dec 2026, migration 001032). Pins that every scored row in the migration is mirrored in the seed, has an
// effect line of 140 characters or fewer, sits on an existing key with the expected side and weight, is not also tag-only,
// that the only roll call added is House roll 312 on H.R. 9340 (Senate cloture roll 254 stays out, runbook rule 8), and that the
// migration adds no keys, deletes nothing and sorts after 001031.
import fs from "node:fs";
import assert from "node:assert/strict";
const R = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const MIG = "20270101001032_vr_datacenter_keys_batch4.sql";
const sql = R("netlify/database/migrations/" + MIG);
const tags = JSON.parse(R("db/bill-topic-tags.json")).bills;
const seed = JSON.parse(R("db/vr-issue-seed.json")).measures;
const keys = JSON.parse(R("db/issue-keys.json")).keys;
const cons = R("consistency.js");
const migs = fs.readdirSync(new URL("../netlify/database/migrations/", import.meta.url)).filter((f) => /^20270101001\d{3}/.test(f)).sort();
assert.equal(migs.filter((f) => f.startsWith("20270101001032")).length, 1, "one 001032 migration");
for (const other of ["20270101001024", "20270101001027", "20270101001029", "20270101001030", "20270101001031"]) assert.ok(MIG > other, "sorts after " + other);
const blocks = sql.split(/\n(?=-- (?:H\.R\.|S\.) \d+ · 119th · [a-z_]+)/).slice(1);
const scored = {};
for (const b of blocks) {
  const [, num] = b.match(/^-- ((?:H\.R\.|S\.) \d+) · 119th ·/);
  const rows = [...b.matchAll(/INSERT INTO vr_measure_issues[\s\S]*?VALUES \(m_id, '([a-z_]+)', (\d+), (true|false), '(yea_\w+)'/g)].map((m) => [m[1], m[4], Number(m[2])]);
  assert.ok(rows.length > 0, num + ": has rows");
  scored[num] = rows.map((r) => r[0] + "|" + r[1] + "|" + r[2]);
  assert.equal(rows.filter((r) => true).length, new Set(rows.map((r) => r[0])).size, num + ": one row per key");
  for (const [k, side, w] of rows) {
    assert.ok(keys.includes(k), num + ": " + k + " is an existing key");
    assert.ok(w >= 20 && w <= 100, num + ": weight in range");
    const line = new RegExp("'" + num.replace(/\./g, "\\.") + "\\|119\\|" + k + "':\\n\\s+\"([^\"]+)\"").exec(cons);
    assert.ok(line && line[1].length <= 140, num + ": " + k + " has an effect line of 140 characters or fewer");
    assert.ok(!(tags["119|" + num] || []).some((t) => t.k === k), num + ": " + k + " is scored, not tag-only");
    const s = seed.filter((m) => m.congress === 119 && m.number === num);
    assert.equal(s.length, 1, num + " once in the seed");
    assert.equal(s[0].issues.filter((i) => i.issueKey === k && i.supportMeaning === side && !("weight" in i) && !("isPrimary" in i)).length, 1, num + ": " + k + " mirrored in the seed");
  }
}
assert.deepEqual(scored, {
  "H.R. 10950": ["datacenter_water|yea_supports|80", "datacenter_power|yea_supports|60", "gov_transparency|yea_supports|40"],
  "H.R. 9777": ["datacenter_power|yea_supports|100", "datacenter_water|yea_supports|80"],
  "H.R. 6984": ["datacenter_water|yea_supports|70", "datacenter_power|yea_supports|40"],
  "H.R. 7066": ["datacenter_power|yea_supports|70"],
  "H.R. 9419": ["datacenter_power|yea_supports|70", "datacenter_water|yea_supports|40"],
  "H.R. 10570": ["gov_transparency|yea_supports|70"],
  "H.R. 10465": ["datacenter_water|yea_supports|40", "datacenter_growth|yea_opposes|40"],
  "H.R. 10169": ["datacenter_growth|yea_opposes|40"],
  "H.R. 10005": ["datacenter_water|yea_supports|30", "datacenter_power|yea_supports|30"],
  "H.R. 9629": ["datacenter_water|yea_supports|30"],
  "H.R. 11064": ["datacenter_water|yea_supports|30", "datacenter_power|yea_supports|30"],
  "S. 5645": ["datacenter_water|yea_supports|30", "datacenter_power|yea_supports|30"],
  "H.R. 10119": ["datacenter_growth|yea_opposes|30"],
  "H.R. 10976": ["datacenter_growth|yea_opposes|30"],
});
const body = sql.replace(/^--.*$/gm, "");
// roll calls: House roll 312 only
assert.equal([...body.matchAll(/INSERT INTO vr_rollcalls/g)].length, 1, "one roll call");
assert.ok(/'house', 119, 2, 312,/.test(body) && /'passage', 'Passed \(417-3\)'/.test(body) && /"yea":417,"nay":3/.test(body), "roll 312 passage 417-3");
assert.ok(!/\b254\b/.test(body) && !/cloture/i.test(body), "Senate cloture roll 254 is not ingested (rule 8)");
const votes = [...body.matchAll(/\(rc, '([a-z0-9_]+)', '(yea|nay|present|not_voting)'/g)];
assert.equal(votes.length, 431, "431 roster-linked member votes");
assert.equal(new Set(votes.map((v) => v[1])).size, votes.length, "no member twice");
assert.ok(votes.filter((v) => v[2] === "yea").length <= 417 && votes.filter((v) => v[2] === "nay").length <= 3, "rows within the 417-3 totals");
assert.ok(/ON CONFLICT \(chamber, congress, session, roll_number\) DO NOTHING/.test(body) && /ON CONFLICT \(rollcall_id, politician_id\) DO NOTHING/.test(body), "idempotent roll insert");
// H.R. 9340 gets votes only, no new mapping rows
const h9340 = body.slice(body.indexOf("'H.R. 9340'"), body.indexOf("'H.R. 9340'") + 1500);
assert.ok(!/INSERT INTO vr_measure_issues/.test(body.split("DO $$").find((b) => b.includes("number = 'H.R. 9340'"))), "H.R. 9340 mapping row is not re-inserted");
assert.ok(!/\b(?:DELETE|UPDATE)\b/.test(body) && !/vr_positions|dd_issue_keys|CREATE TABLE|ALTER TABLE/i.test(body), "only adds rows; no new keys");
assert.ok(!/\bequity\b|bipartisan|Utah-first|Republican|Democrat/i.test(sql), "copy rules");
assert.ok(!/S\. 5889'/.test(body), "S. 5889 skipped (no text)");
console.log("test-datacenter-batch4: ok", Object.keys(scored).length, "bills,", votes.length, "votes");
