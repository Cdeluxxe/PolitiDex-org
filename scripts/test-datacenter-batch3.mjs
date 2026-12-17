// Data center batch 3 (Dec 2026, migration 001031). Pins that every scored row in the migration is mirrored in the seed
// (federal bills), has an effect line of 140 characters or fewer, sits on an existing key with the expected side, is not also
// tag-only, and that the migration only adds rows (no votes, no new keys) and sorts after 001027.
import fs from "node:fs";
import assert from "node:assert/strict";
const R = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const MIG = "20270101001031_vr_datacenter_keys_batch3.sql";
const sql = R("netlify/database/migrations/" + MIG);
const tags = JSON.parse(R("db/bill-topic-tags.json")).bills;
const seed = JSON.parse(R("db/vr-issue-seed.json")).measures;
const keys = JSON.parse(R("db/issue-keys.json")).keys;
const cons = R("consistency.js");
const migs = fs.readdirSync(new URL("../netlify/database/migrations/", import.meta.url)).filter((f) => /^20270101001\d{3}/.test(f)).sort();
assert.equal(migs.filter((f) => f.startsWith("20270101001031")).length, 1, "one 001031 migration");
for (const other of ["20270101001024", "20270101001027", "20270101001029"]) assert.ok(MIG > other, "sorts after " + other);
const blocks = sql.split(/\n(?=-- (?:H\.R\.|S\.|S\.B\.) \d+ · )/).slice(1);
const scored = {};
for (const b of blocks) {
  const [, num, sess] = b.match(/^-- ((?:H\.R\.|S\.|S\.B\.) \d+) · (\w+?)(?:th)? ·/);
  const rows = [...b.matchAll(/INSERT INTO vr_measure_issues[\s\S]*?VALUES \((?:m_id|m\.id), '([a-z_]+)', (\d+), (true|false), '(yea_\w+)'/g)].map((m) => [m[1], m[4], Number(m[2])]);
  assert.ok(rows.length > 0, num + ": has rows");
  const ck = sess === "119" ? "119" : sess;
  scored[ck + "|" + num] = rows.map((r) => r[0] + "|" + r[1] + "|" + r[2]);
  for (const [k, side, w] of rows) {
    assert.ok(keys.includes(k), num + ": " + k + " is an existing key");
    assert.ok(w >= 20 && w <= 100, num + ": weight in range");
    const line = new RegExp("'" + num.replace(/\./g, "\\.") + "\\|" + ck + "\\|" + k + "':\\n\\s+\"([^\"]+)\"").exec(cons);
    assert.ok(line && line[1].length <= 140, num + ": " + k + " has an effect line of 140 characters or fewer");
    assert.ok(!(tags[ck + "|" + num] || []).some((t) => t.k === k), num + ": " + k + " is scored, not tag-only");
    if (ck === "119") {
      const s = seed.filter((m) => m.congress === 119 && m.number === num);
      assert.equal(s.length, 1, num + " once in the seed");
      assert.equal(s[0].issues.filter((i) => i.issueKey === k && i.supportMeaning === side && !("weight" in i) && !("isPrimary" in i)).length, 1, num + ": " + k + " mirrored in the seed");
    }
  }
}
assert.deepEqual(scored, {
  "119|H.R. 9340": ["datacenter_power|yea_supports|70"],
  "119|H.R. 8033": ["datacenter_power|yea_supports|100"],
  "119|H.R. 8241": ["datacenter_power|yea_supports|100", "datacenter_growth|yea_opposes|40"],
  "119|H.R. 8488": ["gov_transparency|yea_supports|60"],
  "119|H.R. 10004": ["datacenter_water|yea_supports|60"],
  "119|S. 4506": ["datacenter_water|yea_supports|40"],
  "119|H.R. 10321": ["datacenter_water|yea_supports|30", "datacenter_power|yea_supports|30"],
  "119|H.R. 7858": ["datacenter_water|yea_supports|30", "datacenter_power|yea_supports|30"],
  "119|H.R. 5227": ["datacenter_power|yea_supports|30"],
  "119|H.R. 11175": ["gov_transparency|yea_supports|50"],
  "119|S. 5054": ["gov_transparency|yea_supports|40"],
  "119|S. 3852": ["gov_transparency|yea_supports|50"],
  "119|S. 1071": ["datacenter_water|yea_supports|20", "datacenter_power|yea_supports|20"],
  "119|S. 2296": ["datacenter_water|yea_supports|20", "datacenter_power|yea_supports|20"],
  "2026GS|S.B. 318": ["gov_transparency|yea_supports|70"],
});
const body = sql.replace(/^--.*$/gm, "");
assert.ok(!/\b(?:DELETE|UPDATE)\b/.test(body) && !/vr_positions|vr_rollcalls|vr_member_votes|dd_issue_keys/i.test(body), "only adds rows; no votes, no new keys");
assert.ok(!/\bequity\b|bipartisan|Utah-first|Republican|Democrat/i.test(sql), "copy rules");
assert.ok(!/S\. 5889'/.test(body), "S. 5889 skipped (no text)");
console.log("test-datacenter-batch3: ok", Object.keys(scored).length, "bills");
