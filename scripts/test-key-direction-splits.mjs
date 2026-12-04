#!/usr/bin/env node
// test-key-direction-splits.mjs — Ukraine aid by direction, econ_trade one way
//
//   1. ukraine_aid carries its own rows: H.R. 8035 and H.R. 815 yea_supports,
//      H.Amdt. 252 yea_opposes — in the migration, and (where the measure is in
//      the seed) in db/vr-issue-seed.json with the same meaning and weight.
//   2. econ_trade reads one way: no seed row that ends or challenges tariffs
//      reads yea_supports; S.J.Res. 37 and Oregon v. Trump are flipped in the
//      migration, and tariffs_authority keeps both at yea_supports.
//   3. ukraine_aid declares no parent (ukraine_policy has no pole); tariffs_growth
//      and tariffs_china sit under econ_trade in both ISSUE_MAP copies.
//
//   node scripts/test-key-direction-splits.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
const MIG = R("netlify/database/migrations/20261222000000_vr_key_direction_splits.sql");
const SEED = JSON.parse(R("db/vr-issue-seed.json")).measures;
let passed = 0; const fails = [];
const ok = (c, m) => { if (c) passed++; else fails.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const seedRow = (num, cg, key) => { const m = SEED.find((x) => x.number === num && x.congress === cg); return m && (m.issues || []).find((i) => i.issueKey === key); };

// 1 · Ukraine aid by direction
const UA = [["H.R. 8035", 118, "yea_supports", 100], ["H.R. 815", 118, "yea_supports", 60], ["H.Amdt. 252", 119, "yea_opposes", 100]];
for (const [num, cg, meaning, w] of UA) {
  const re = new RegExp(`number = '${num.replace(/\./g, "\\.")}'[\\s\\S]*?\\(m_id, 'ukraine_aid', ${w}, false, '${meaning}'`);
  ok(re.test(MIG), `migration: ${num} → ukraine_aid ${meaning} w${w}`);
  const r = seedRow(num, cg, "ukraine_aid");
  if (num !== "H.Amdt. 252") { ok(!!r, `seed: ${num} has a ukraine_aid row`); if (r) { eq(r.supportMeaning, meaning, `seed: ${num} meaning`); eq(r.weight, w, `seed: ${num} weight`); eq(r.isPrimary, false, `seed: ${num} is not primary`); } }
}
ok(/NOT EXISTS \(SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'ukraine_aid'\)/.test(MIG), "migration: ukraine_aid inserts are guarded");
eq((MIG.match(/'ukraine_policy'/g) || []).length, 0, "migration: ukraine_policy rows untouched");

// 2 · econ_trade one way
const sj = seedRow("S.J.Res. 37", 119, "econ_trade");
eq(sj && sj.supportMeaning, "yea_opposes", "seed: S.J.Res. 37 econ_trade reads yea_opposes");
eq((seedRow("S.J.Res. 37", 119, "tariffs_authority") || {}).supportMeaning, "yea_supports", "seed: S.J.Res. 37 tariffs_authority unchanged");
ok(/SET support_meaning = 'yea_opposes'[\s\S]*?issue_key = 'econ_trade'[\s\S]*?number = 'S\.J\.Res\. 37'/.test(MIG), "migration: S.J.Res. 37 econ_trade flipped");
ok(/SET support_meaning = 'yea_opposes'[\s\S]*?issue_key = 'econ_trade'[\s\S]*?number = 'Oregon v\. Trump \(1:25-cv-00077\)'/.test(MIG), "migration: Oregon v. Trump econ_trade flipped");
ok(!/issue_key = 'tariffs_authority'/.test(MIG), "migration: tariffs_authority untouched");
ok(!/is_primary = true|SET weight/.test(MIG), "migration: no weight or primary change");
const ending = /terminat\w* the national emergency declared to impose duties|challenge to IEEPA tariffs/i;
SEED.forEach((m) => { const r = (m.issues || []).find((i) => i.issueKey === "econ_trade"); if (r && ending.test(JSON.stringify(m))) eq(r.supportMeaning, "yea_opposes", `seed: ${m.number} ends tariffs, so econ_trade reads yea_opposes`); });

// 3 · parents, in both copies
for (const f of ["alignment-tool.js", "issue-map.js"]) {
  const row = (k) => (R(f).match(new RegExp("\\n\\s*" + k + ":\\s*\\{[^\\n]*")) || [""])[0];
  ok(/parent: 'econ_trade'/.test(row("tariffs_growth")), `${f}: tariffs_growth → econ_trade`);
  ok(/parent: 'econ_trade'/.test(row("tariffs_china")), `${f}: tariffs_china → econ_trade`);
  ok(!/parent:/.test(row("ukraine_aid")), `${f}: ukraine_aid declares no parent`);
  ok(!/parent:/.test(row("econ_trade")), `${f}: econ_trade has no parent (one level)`);
}

if (fails.length) { console.error("✗ key direction splits: " + fails.length + " failed"); fails.forEach((f) => console.error("  • " + f)); process.exit(1); }
console.log(`✓ key direction splits: all ${passed} assertions passed`);
