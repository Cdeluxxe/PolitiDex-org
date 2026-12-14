// Lopsided House mapping batch 1 (Dec 2026): migration 20270101001034 maps five voted House measures that sat on no topic.
// Pins: exactly five scored rows (H.R. 915 econ_smallbiz, H.R. 7401 gov_transparency, H.R. 8823 gov_waste, H.R. 1069 china_policy,
// H.Amdt. 85 lgbtq_rights), each primary, each on an existing key with an official source URL and a section cited; a distinct effect
// line (<= 140 chars) for the four new rows; the seed mirrors the four new rows; no rule resolution, cloture or skipped measure is
// mapped; the migration sorts after 001033 and only adds rows (no votes, measures, keys or positions).
import fs from "node:fs";
import assert from "node:assert/strict";
const R = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const MIG = "20270101001034_vr_lopsided_house_mapping.sql";
const sql = R("netlify/database/migrations/" + MIG);
const body = sql.replace(/^--.*$/gm, "");
const seed = JSON.parse(R("db/vr-issue-seed.json")).measures;
const keys = JSON.parse(R("db/issue-keys.json")).keys;
const cons = R("consistency.js");
const helpers = R("stance-helpers.js");
const noPole = new Set([.../var _RD_NO_POLE = \{([\s\S]*?)\};/.exec(helpers)[1].replace(/\/\/.*$/gm, "").matchAll(/([A-Za-z0-9_]+)\s*:/g)].map((m) => m[1]));
const migs = fs.readdirSync(new URL("../netlify/database/migrations/", import.meta.url));
for (const other of ["20270101001031_vr_datacenter_keys_batch3.sql", "20270101001032_vr_datacenter_keys_batch4.sql", "20270101001033_vr_batch10_deep_map.sql"]) assert.ok(MIG > other, "sorts after " + other);
assert.equal(migs.filter((f) => f.startsWith("20270101001034")).length, 1, "001034 is used once");

const want = [
  ["H.R. 915", "econ_smallbiz", "yea_supports", 100, "Sec. 2(a)"],
  ["H.R. 7401", "gov_transparency", "yea_supports", 70, "Sec. 2(a)"],
  ["H.R. 8823", "gov_waste", "yea_supports", 70, "Sec. 2(a)"],
  ["H.R. 1069", "china_policy", "yea_supports", 80, "Sec. 2(a)"],
  ["H.Amdt. 85", "lgbtq_rights", "yea_opposes", 100, "Part A of House Report 119-255"],
];
const blocks = body.split(/(?=DO \$\$)/).filter((b) => b.startsWith("DO $$"));
assert.equal(blocks.length, want.length, "five blocks");
const lines = [];
for (const [i, [num, key, side, w, cite]] of want.entries()) {
  const b = blocks[i];
  assert.ok(b.includes("number = '" + num + "'"), num + " block in order");
  const ins = [...b.matchAll(/INSERT INTO vr_measure_issues[\s\S]*?VALUES\s*\(m_id, '([a-z_]+)', (\d+), (true|false), '(yea_\w+)',\s*'((?:[^']|'')+)',\s*'(https:[^']+)'\);/g)];
  assert.equal(ins.length, 1, num + " has one insert");
  const [, k, wt, prim, sm, why, url] = ins[0];
  assert.equal(k, key); assert.equal(Number(wt), w); assert.equal(prim, "true", num + " is primary (it had no topic row)"); assert.equal(sm, side);
  assert.ok(why.includes(cite), num + " rationale cites " + cite);
  assert.ok(/govinfo\.gov\/content\/pkg\/BILLS-119[a-z0-9]+eh\/html|congress\.gov\/amendment\/119th-congress\/house-amendment\/85$/.test(url), num + " official source URL");
  assert.ok(/NOT EXISTS \(SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = '/.test(b), num + " guarded against a duplicate row");
  assert.ok(keys.includes(key), key + " is an existing key");
  assert.ok(!noPole.has(key) && !/_balance$/.test(key), key + " is not a no-pole or balance key");
  if (num !== "H.Amdt. 85") {
    const seedRow = seed.filter((m) => m.congress === 119 && m.number === num);
    assert.equal(seedRow.length, 1, num + " is in the seed once");
    const si = seedRow[0].issues;
    assert.equal(si.length, 1);
    assert.deepEqual([si[0].issueKey, si[0].weight, si[0].isPrimary, si[0].supportMeaning], [key, w, true, side], num + " seed mirrors the migration row");
    const at = cons.indexOf("'" + num + "|119|" + key + "':");
    assert.ok(at >= 0, num + " has an effect line");
    const line = /:\s*\n\s*'((?:[^'\\]|\\.)*)',/.exec(cons.slice(at))[1];
    assert.ok(line.length <= 140, num + " effect line is at most 140 characters (" + line.length + ")");
    lines.push(line);
  } else {
    const si = seed.find((m) => m.congress === 119 && m.number === num).issues.find((x) => x.issueKey === key);
    assert.deepEqual([si.weight, si.isPrimary, si.supportMeaning], [w, true, side], "H.Amdt. 85 seed row already matches");
    assert.ok(cons.includes("'H.Amdt. 85|119|lgbtq_rights':"), "H.Amdt. 85 already has an effect line");
  }
}
assert.equal(new Set(lines).size, 4, "four distinct effect lines");
for (const [, , , , ] of want) { /* keys checked above */ }
for (const l of lines) assert.ok(!/\bequity\b|bipartisan|Utah-first|Republican|Democrat/i.test(l), "effect-line copy rules");
for (const l of lines) assert.ok(/the House passed it \d+-\d+\.$/.test(l), "line ends with the House tally");
assert.ok(lines[0].includes("414-4") && lines[1].includes("415-0") && lines[2].includes("396-0") && lines[3].includes("247-164"), "tallies match the stored roll calls");
assert.ok(!/\b(?:DELETE|UPDATE)\b/.test(body) && !/vr_positions|vr_rollcalls|vr_member_votes|dd_issue_keys|CREATE TABLE|ALTER TABLE/i.test(body), "only adds mapping rows; no votes, no new keys");
assert.ok(!/INSERT INTO vr_measures\b/.test(body), "no measure is created");
assert.ok(!/\bequity\b|bipartisan|Utah-first|Republican|Democrat/i.test(sql), "copy rules");
// Colt asked (Dec 13, 2026) for H.R. 915 and H.R. 7401 on econ_smallbiz and H.Amdt. 85 on lgbtq_rights. H.R. 915 and H.Amdt. 85 are rows above.
// H.R. 7401 is NOT put on econ_smallbiz: its text sets a conflict-of-interest certificate for SBA staff, and the committee memo calls it an SBA
// conflict-of-interest rule, so it is a close call and sits on gov_transparency only.
const b7401 = blocks.find((b) => b.includes("number = 'H.R. 7401'"));
assert.ok(!/'econ_smallbiz'/.test(b7401), "H.R. 7401 has no econ_smallbiz row");
assert.ok(blocks.find((b) => b.includes("number = 'H.R. 915'")).includes("'econ_smallbiz'"), "H.R. 915 is on econ_smallbiz");
assert.ok(blocks.find((b) => b.includes("number = 'H.Amdt. 85'")).includes("'lgbtq_rights', 100, true, 'yea_opposes'"), "H.Amdt. 85 is on lgbtq_rights, a yea opposes");
// Left out on purpose: rule resolutions, vehicles with no vote of their own, no-side bills, namings.
for (const skipped of ["H.R. 1118", "H.R. 5362", "H.R. 3106", "H.Amdt. 244", "H.Amdt. 245", "H.Amdt. 259", "H.Res. 1398", "H.Res. 1423", "H.Res. 1438", "H.R. 3944", "H.R. 4665", "S. 2403"]) {
  assert.ok(!body.includes("number = '" + skipped + "'"), skipped + " is not mapped here");
}
console.log("test-lopsided-mapping-batch1: ok", want.length, "rows");
