#!/usr/bin/env node
// test-new-keys-vote-rows.mjs — vote rows for issue keys batches 1-3, and the four
// side-naming labels.
//
//   1. Every row in 20261223000000_vr_new_keys_mapping.sql is guarded (missing measure →
//      NOTICE, existing pair → no second insert), is not primary, names a key that is in
//      ISSUE_MAP, and carries the pinned direction and weight below. Where the measure is in
//      db/vr-issue-seed.json, the seed row matches.
//   2. The migration only inserts: no UPDATE, DELETE, weight or primary change.
//   3. H.J.Res. 89 (the Omnibus Low NOx waiver, not a zero-emission sales rule) has no
//      ev_mandates row.
//   4. The four batch-3 keys whose "support" side reads backwards from a plain topic name
//      carry labels that say the side, in both ISSUE_MAP copies and the scorer vocabulary.
//
//   node scripts/test-new-keys-vote-rows.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
const MIG = R("netlify/database/migrations/20261223000000_vr_new_keys_mapping.sql");
const SEED = JSON.parse(R("db/vr-issue-seed.json")).measures;
const ctx = { window: {}, console }; vm.createContext(ctx); vm.runInContext(R("issue-map.js"), ctx);
const MAP = ctx.window.ISSUE_MAP;
let passed = 0; const fails = [];
const ok = (c, m) => { if (c) passed++; else fails.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

// [number, congress, key, weight, meaning]
const ROWS = [
  ["H.R. 3746", 118, "debt_ceiling", 100, "yea_supports"],
  ["H.R. 815", 118, "tiktok_ban", 50, "yea_supports"],
  ["H.R. 815", 118, "taiwan_support", 45, "yea_supports"],
  ["H.R. 815", 118, "russia_sanctions", 45, "yea_supports"],
  ["H.R. 22", 119, "proof_of_citizenship", 100, "yea_supports"],
  ["H.R. 8281", 118, "proof_of_citizenship", 100, "yea_supports"],
  ["S. 1383", 119, "proof_of_citizenship", 70, "yea_supports"],
  ["S.Amdt. 5813", 119, "daca_dreamers", 100, "yea_supports"],
  ["H.R. 5408", 119, "union_rights", 100, "yea_supports"],
  ["H.R. 7757", 119, "kids_online_safety", 100, "yea_supports"],
  ["H.J.Res. 88", 119, "ev_mandates", 100, "yea_opposes"],
  ["H.Amdt. 256", 119, "trans_athletes", 100, "yea_opposes"],
  ["H.Amdt. 87", 119, "trans_athletes", 100, "yea_opposes"],
  ["H.R. 1319", 117, "aca_subsidies", 60, "yea_supports"],
  ["H.R. 5376", 117, "aca_subsidies", 70, "yea_supports"],
  ["H.R. 1", 119, "medicaid", 60, "yea_opposes"],
  ["H.R. 8404", 117, "same_sex_marriage", 100, "yea_supports"],
  ["H.R. 3076", 117, "postal_service", 100, "yea_supports"],
  ["H.R. 4346", 117, "chips_manufacturing", 100, "yea_supports"],
  ["H.R. 5376", 117, "irs_funding", 45, "yea_supports"],
  ["H.R. 5376", 117, "insulin_costs", 45, "yea_supports"],
  ["H.R. 5376", 117, "ev_mandates", 45, "yea_supports"],
  ["H.R. 1319", 117, "child_tax_credit", 70, "yea_supports"],
  ["H.R. 1319", 117, "snap_benefits", 45, "yea_supports"],
  ["H.R. 1", 119, "no_tax_on_tips", 60, "yea_supports"],
  ["H.R. 1", 119, "snap_benefits", 50, "yea_opposes"],
  ["H.R. 1", 119, "border_wall", 55, "yea_supports"],
  ["H.R. 1", 119, "ev_mandates", 55, "yea_opposes"],
  ["H.R. 28", 119, "trans_athletes", 100, "yea_opposes"],
  ["H.R. 5214", 119, "bail_reform", 90, "yea_opposes"],
  ["H.R. 2056", 119, "sanctuary_cities", 100, "yea_supports"],
  ["H.R. 2483", 119, "opioid_crisis", 100, "yea_supports"],
  ["S. 2938", 117, "school_safety", 45, "yea_supports"],
  ["H.R. 4", 119, "usaid_foreign_aid", 65, "yea_supports"],
];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
eq((MIG.match(/INSERT INTO vr_measure_issues/g) || []).length, ROWS.length, "migration: one insert per pinned row");
for (const [num, cg, key, w, meaning] of ROWS) {
  ok(!!MAP[key], `${key} is in ISSUE_MAP`);
  const re = new RegExp(`congress = ${cg} AND number = '${esc(num)}'[\\s\\S]*?issue_key = '${key}'\\)[\\s\\S]*?\\(m_[a-z0-9_]+, '${key}', ${w}, false, '${meaning}'`);
  ok(re.test(MIG), `migration: ${num} (${cg}) → ${key} ${meaning} w${w}, guarded, not primary`);
  const m = SEED.find((x) => x.number === num && x.congress === cg);
  if (m) {
    const r = (m.issues || []).find((i) => i.issueKey === key);
    ok(!!r, `seed: ${num} (${cg}) has a ${key} row`);
    if (r) { eq(r.weight, w, `seed: ${num} ${key} weight`); eq(r.supportMeaning, meaning, `seed: ${num} ${key} meaning`); eq(r.isPrimary, false, `seed: ${num} ${key} not primary`); ok(/^https:\/\//.test(r.sourceUrl || ""), `seed: ${num} ${key} has a source`); }
  }
}
ok(!/\bUPDATE\b|\bDELETE\b|is_primary = true|SET weight/.test(MIG), "migration: inserts only");
ok(!/number = 'H\.J\.Res\. 89'/.test(MIG), "migration: no row on H.J.Res. 89");
const hj89 = SEED.find((x) => x.number === "H.J.Res. 89" && x.congress === 119);
ok(!hj89 || !(hj89.issues || []).some((i) => i.issueKey === "ev_mandates"), "seed: H.J.Res. 89 has no ev_mandates row");

const LABELS = { sanctuary_cities: "End Sanctuary Cities", school_library_books: "Let Boards Remove Library Books", corporate_tax_rate: "Raise Corporate Taxes", estate_tax: "Keep the Estate Tax" };
const vocab = R("netlify/lib/stance-topic-vocab.mjs");
for (const f of ["alignment-tool.js", "issue-map.js"]) for (const [k, l] of Object.entries(LABELS)) {
  const row = (R(f).match(new RegExp("\\n\\s*" + k + ":\\s*\\{[^\\n]*")) || [""])[0];
  ok(new RegExp(`label: '\\S+ ${esc(l)}'`).test(row), `${f}: ${k} label says the side ("${l}")`);
}
for (const [k, l] of Object.entries(LABELS)) ok(vocab.includes(`${k}: { label: "${l}"`), `vocab: ${k} label "${l}"`);

if (fails.length) { console.error("✗ new-keys vote rows: " + fails.length + " failed"); fails.forEach((f) => console.error("  • " + f)); process.exit(1); }
console.log(`✓ new-keys vote rows: all ${passed} assertions passed`);
