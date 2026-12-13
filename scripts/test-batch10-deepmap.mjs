// Batch 10 (Dec 2026): H.R. 6703 Sec. 202 pro_life, H.R. 2483 Sec. 108 cybersecurity, S. 1582 Secs. 4(g), 16(c)
// financial_regulation. Pins that migration 001033 adds exactly those three scored rows, each with a provision row on
// the same side carrying an approved weight level (1, 2 or 4) and a reason; that each has a distinct effect line;
// that no key already on the measure is reused; that the migration sorts after 001031; that only rows are added;
// and that no row lands on a no-pole or *_balance key.
import fs from "node:fs";
import assert from "node:assert/strict";
const R = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const MIG = "20270101001033_vr_batch10_deep_map.sql";
const sql = R("netlify/database/migrations/" + MIG);
const tags = JSON.parse(R("db/bill-topic-tags.json")).bills;
const seed = JSON.parse(R("db/vr-issue-seed.json")).measures;
const keys = JSON.parse(R("db/issue-keys.json")).keys;
const cons = R("consistency.js");
const helpers = R("stance-helpers.js");
const noPole = new Set([.../var _RD_NO_POLE = \{([\s\S]*?)\};/.exec(helpers)[1].replace(/\/\/.*$/gm, "").matchAll(/([A-Za-z0-9_]+)\s*:/g)].map((m) => m[1]));
const migs = fs.readdirSync(new URL("../netlify/database/migrations/", import.meta.url));
for (const other of ["20270101001029_vr_batch9_deep_map.sql", "20270101001030_vr_key_batch13.sql", "20270101001031_vr_datacenter_keys_batch3.sql"]) assert.ok(MIG > other, "sorts after " + other);
assert.equal(migs.filter((f) => f.startsWith("20270101001033")).length, 1, "001033 is used once");

const blocks = sql.split(/^-- (?=(?:H\.R\.|S\.) \d+ · )/m).slice(1).map((b) => ({ bill: b.split(" · ")[0], text: b }));
assert.deepEqual(blocks.map((b) => b.bill), ["H.R. 6703", "H.R. 2483", "S. 1582"], "three bills, in order");
const rows = [];
const provs = [];
for (const b of blocks) {
  for (const m of b.text.matchAll(/INSERT INTO vr_measure_issues[\s\S]*?VALUES \(m\.id, '([a-z_]+)', (\d+), (true|false), '(yea_\w+)'/g)) rows.push({ bill: b.bill, k: m[1], w: Number(m[2]), prim: m[3] === "true", side: m[4] });
  for (const m of b.text.matchAll(/INSERT INTO vr_measure_provisions[\s\S]*?VALUES \(m\.id, '(?:[^']|'')+', '(?:[^']|'')+', '([a-z_]+)', '(yea_\w+)', '[^']+', \d+, (\d+), '((?:[^']|'')+)'\);/g)) provs.push({ bill: b.bill, k: m[1], side: m[2], lv: Number(m[3]), why: m[4] });
}
assert.equal(rows.length, 3, "exactly three scored rows");
assert.equal(provs.length, 3, "one provision row per scored row");
assert.deepEqual(rows.map((r) => r.bill + "|" + r.k + "|" + r.side), ["H.R. 6703|pro_life|yea_supports", "H.R. 2483|cybersecurity|yea_supports", "S. 1582|financial_regulation|yea_supports"]);
assert.deepEqual(provs.map((p) => p.lv), [2, 1, 2], "weight levels: standard, minor, standard");
for (const p of provs) assert.ok(p.why.length > 20, "provision has a weight reason");

const already = {
  "H.R. 6703": ["healthcare", "healthcare_market", "health_drug_prices", "healthcare_costs"],
  "H.R. 2483": ["healthcare", "family_support", "health_mental", "opioid_crisis", "immig_fentanyl"],
  "S. 1582": ["crypto_cbdc", "tech_innovation", "tech_balance", "states_federal_power"],
};
const lines = [];
for (const r of rows) {
  assert.ok(keys.includes(r.k), r.k + " is an existing key");
  assert.ok(!already[r.bill].includes(r.k), r.bill + " " + r.k + " is not already on the measure");
  assert.ok(!noPole.has(r.k) && !/_balance$/.test(r.k), r.k + " is not a no-pole or balance key");
  assert.ok(r.w === 20 && r.prim === false, r.k + ": weight 20, not primary");
  assert.ok(provs.some((p) => p.bill === r.bill && p.k === r.k && p.side === r.side), r.k + " has a provision row on the same side");
  const key = "'" + r.bill + "|119|" + r.k + "'";
  const at = cons.indexOf(key + ":");
  assert.ok(at >= 0, key + " has an effect line");
  const line = /:\s*\n\s*(['"])(.*?)\1,/.exec(cons.slice(at + key.length))[2];
  lines.push(line);
  // No other effect line for the same bill may repeat this line's text.
  const others = [...cons.matchAll(new RegExp("'" + r.bill.replace(/\./g, "\\.") + "\\|119\\|[a-z_]+':\\s*\\n\\s*['\"](.*?)['\"],", "g"))].map((m) => m[1]);
  assert.equal(others.filter((o) => o === line).length, 1, key + " effect line is not duplicated on another key of the same bill");
  assert.ok(!(tags["119|" + r.bill] || []).some((t) => t.k === r.k), r.k + " is scored, not tag-only");
  for (const s of seed.filter((m) => m.congress === 119 && m.number === r.bill)) {
    assert.ok(s.issues.some((i) => i.issueKey === r.k && i.supportMeaning === r.side), r.bill + " is in the seed, so " + r.k + " must be mirrored");
  }
}
assert.equal(new Set(lines).size, 3, "three distinct effect lines");
for (const sec of ["Sec. 202", "Sec. 108", "Secs. 4(g), 16(c)"]) assert.ok(sql.includes(sec), "cites " + sec);
const body = sql.replace(/^--.*$/gm, "");
assert.ok(!/\b(?:DELETE|UPDATE)\b/.test(body) && !/vr_positions|vr_rollcalls|vr_member_votes|dd_issue_keys/i.test(body), "only adds rows; no votes, no new keys");
assert.ok(!/INSERT INTO vr_measures\b/.test(body), "no measure is created");
assert.ok(!/\bequity\b|bipartisan|Utah-first|Republican|Democrat/i.test(sql), "copy rules");
assert.ok(!/\bequity\b|bipartisan|Utah-first/i.test(lines.join(" ")), "effect-line copy rules");
assert.ok(!sql.includes("S. 2403") && !sql.includes("H.R. 3076"), "close calls not added");
console.log("test-batch10-deepmap: ok", rows.length, "rows");
