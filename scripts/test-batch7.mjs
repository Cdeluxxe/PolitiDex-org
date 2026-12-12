// Batch 7 (Dec 2026): H.R. 3898 (119), S. 1383 (119), H.R. 4 (117) section mapping, plus proposed close calls on
// H.R. 3898, H.R. 1808 (117) and S. 1383 in a separate block. Pins that every scored row in migration 001019 is mirrored in
// the seed, has an effect line, and is not also tag-only; that the migration sorts after 001018 and the numbers open PRs
// hold (001016, 001017); that only rows are added; and that no row lands on a no-pole or *_balance key.
import fs from "node:fs";
import assert from "node:assert/strict";
const R = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const MIG = "20270101001019_vr_batch7_deep_map.sql";
const sql = R("netlify/database/migrations/" + MIG);
const tags = JSON.parse(R("db/bill-topic-tags.json")).bills;
const seed = JSON.parse(R("db/vr-issue-seed.json")).measures;
const keys = JSON.parse(R("db/issue-keys.json")).keys;
const cons = R("consistency.js");
const helpers = R("stance-helpers.js");
const noPole = new Set([.../var _RD_NO_POLE = \{([\s\S]*?)\};/.exec(helpers)[1].replace(/\/\/.*$/gm, "").matchAll(/([A-Za-z0-9_]+)\s*:/g)].map((m) => m[1]));
for (const other of ["20270101001018_vr_batch6_deep_map.sql", "20270101001016_vr_key_batch11.sql", "20270101001017_vr_doge_drop_hr3733_hr1321.sql"]) assert.ok(MIG > other, "sorts after " + other);
const blocks = sql.split(/\n(?=-- (?:CLOSE CALL \(APPROVED DEC 11, 2026\) · )?(?:H\.R\.|S\.) \d+ · \d+th)/).slice(1);
assert.equal(blocks.length, 7);
const scored = {};
for (const b of blocks) {
  const [, close, num, cong] = b.match(/^-- (CLOSE CALL \(APPROVED DEC 11, 2026\) · )?((?:H\.R\.|S\.) \d+) · (\d+)th/);
  const rows = [...b.matchAll(/INSERT INTO vr_measure_issues[\s\S]*?VALUES \(m_id, '([a-z_]+)', (\d+), (true|false), '(yea_\w+)'/g)].map((m) => [m[1], m[4], Number(m[2]), m[3] === "true"]);
  scored[(close ? "close|" : "") + cong + "|" + num] = rows;
  const provs = [...b.matchAll(/INSERT INTO vr_measure_provisions[\s\S]*?VALUES \(m_id, '(?:[^']|'')+', '(?:[^']|'')+', '([a-z_]+)', '(yea_\w+)'/g)].map((m) => m[1] + "|" + m[2]);
  const s = seed.filter((m) => m.congress === Number(cong) && m.number === num);
  if (num !== "S. 5653") assert.equal(s.length, 1, num + " once in the seed");
  for (const [k, side] of rows) {
    assert.ok(keys.includes(k), num + ": " + k + " is an existing key");
    assert.ok(!noPole.has(k) && !/_balance$/.test(k), num + ": " + k + " is not a no-pole or balance key");
    assert.ok(provs.includes(k + "|" + side), num + ": " + k + " has a provision row on the same side");
    if (num === "S. 5653") {
      // BAAJA's page and mapping table come from its ledger, not the seed.
      const led = JSON.parse(R("db/bill-standard/119-s-5653.json"));
      assert.ok(led.issues.some((i) => i.issueKey === k && i.supportMeaning === side), "S. 5653: " + k + "/" + side + " is in the ledger, so the bill page shows it");
      assert.equal(s.length, 0, "S. 5653 is not in the seed");
    } else {
      assert.ok(s[0].issues.some((i) => i.issueKey === k && i.supportMeaning === side), num + ": " + k + "/" + side + " mirrored in the seed");
      assert.equal(s[0].issues.filter((i) => i.issueKey === k).length, 1, num + ": " + k + " has one seed row");
    }
    assert.ok(cons.includes("'" + num + "|" + cong + "|" + k + "'"), num + ": " + k + " has an effect line");
    assert.ok(!(tags[cong + "|" + num] || []).some((t) => t.k === k), num + ": " + k + " is scored, not tag-only");
  }
}
const all = Object.entries(scored).flatMap(([b, v]) => v.map((r) => b.replace(/^close\|/, "") + "|" + r[0]));
assert.equal(new Set(all).size, all.length, "one side per topic per bill, clear and close together");
const n = (k) => scored[k].length;
assert.equal(n("119|H.R. 3898"), 2);
assert.equal(n("119|S. 1383"), 1);
assert.equal(n("117|H.R. 4"), 1);
assert.equal(n("close|119|H.R. 3898"), 3);
assert.equal(n("close|117|H.R. 1808"), 1);
assert.equal(n("close|119|S. 1383"), 1);
for (const k of Object.keys(scored)) assert.ok(scored[k].every((r) => r[2] === (k === "119|S. 5653" ? 100 : 20) && r[3] === false), k + ": weight 20 (BAAJA ledger rows: 100), not primary");
assert.deepEqual(scored["119|S. 5653"].map((r) => r[0] + "|" + r[1]), ["nuclear_power|yea_supports"], "BAAJA: nuclear_power Supports");
assert.ok(/Secs\. 1501-1502/.test(blocks.find((b) => /^-- S\. 5653 · 119th/.test(b))), "BAAJA cites Secs. 1501-1502");
assert.ok(/APPROVED BY THE OWNER ON DEC 11, 2026/.test(sql) && !/needs the owner/.test(sql), "close calls marked approved");
const opp = Object.entries(scored).flatMap(([k, v]) => v.filter((r) => r[1] === "yea_opposes").map((r) => k + "|" + r[0])).sort();
assert.deepEqual(opp, ["117|H.R. 4|voter_id", "119|H.R. 3898|water", "close|119|H.R. 3898|pesticide_rules", "close|119|S. 1383|mail_voting"], "the Opposes rows");
const body = sql.replace(/^--.*$/gm, "");
assert.ok(!/\b(?:DELETE|UPDATE)\b/.test(body) && !/vr_positions|vr_rollcalls|vr_member_votes|dd_issue_keys/i.test(body), "only adds rows; no votes, no new keys");
assert.ok(!/INSERT INTO vr_measures\b/.test(body), "no measure is created");
assert.equal((body.match(/number = 'S\. 5653'/g) || []).length, 1, "one BAAJA block");
assert.ok(!/\bequity\b|bipartisan|Utah-first/i.test(sql), "copy rules");
console.log("test-batch7: ok", JSON.stringify(Object.fromEntries(Object.entries(scored).map(([k, v]) => [k, v.length]))));
