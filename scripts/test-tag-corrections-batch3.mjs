#!/usr/bin/env node
// test-tag-corrections-batch3.mjs — pins batch 3 of the bill topic audit:
//   1. every curated Supports / Opposes reading added by
//      20261230000000_vr_tagger_batch3_sides.sql reaches db/bill-docs.json and
//      the eye's index (bill-search-index.js) with the same direction;
//   2. *_balance rows are stored but never print a side;
//   3. dropped topic keys are gone from the bill page, and every correction
//      entry is valid; TAGGER_VERSION is v8 or later so stored bills re-tag.
//   node scripts/test-tag-corrections-batch3.mjs   (no database, no network)
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as esbuild from "esbuild";
import { measureAddresses } from "./vr-measure-addresses.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const SIDES = [["119", "H.J.Res. 10", "cut_spending", "s"], ["119", "H.J.Res. 17", "cut_spending", "s"], ["119", "H.J.Res. 139", "cut_spending", "s"], ["119", "S.J.Res. 97", "cut_spending", "s"], ["119", "S. 45", "cut_spending", "s"], ["119", "H.J.Res. 121", "campaign_finance", "s"], ["119", "H.J.Res. 122", "campaign_finance", "s"], ["119", "S.J.Res. 43", "campaign_finance", "s"], ["119", "H.J.Res. 5", "term_limits", "s"], ["119", "H.J.Res. 12", "term_limits", "s"], ["119", "S.J.Res. 1", "term_limits", "s"], ["119", "H.R. 2743", "minimum_wage", "s"], ["119", "H.R. 2743", "econ_workers", "s"], ["119", "S. 1332", "minimum_wage", "s"], ["119", "S. 1332", "econ_workers", "s"], ["119", "H.R. 3554", "lobbying_revolving_door", "s"], ["119", "S. 1850", "lobbying_revolving_door", "s"], ["119", "H.R. 3513", "scotus_ethics", "s"], ["119", "H.R. 3513", "scotus_reform", "s"], ["119", "H.R. 3513", "gov_transparency", "s"], ["119", "H.R. 7692", "scotus_ethics", "s"], ["119", "H.R. 7692", "scotus_reform", "s"], ["119", "H.R. 7692", "gov_transparency", "s"], ["119", "S. 5121", "scotus_ethics", "s"], ["119", "S. 5121", "scotus_reform", "s"], ["119", "S. 5121", "gov_transparency", "s"], ["119", "H.R. 2352", "campaign_finance", "s"], ["119", "S. 4602", "campaign_finance", "s"], ["119", "H.R. 5238", "campaign_finance", "s"], ["119", "S. 128", "voting_access", "o"], ["119", "S. 128", "proof_of_citizenship", "s"], ["119", "S. 128", "election_security", "s"], ["119", "S. 3752", "voting_access", "o"], ["119", "S. 3752", "proof_of_citizenship", "s"], ["119", "S. 3752", "voter_id", "s"], ["119", "S. 3752", "mail_voting", "o"], ["119", "S. 3752", "election_security", "s"], ["119", "H.R. 11143", "voting_access", "o"], ["119", "H.R. 11143", "voter_id", "s"], ["119", "S. 5022", "cannabis_reform", "s"], ["119", "H.R. 5068", "cannabis_reform", "s"], ["119", "H.R. 5068", "justice_reform", "s"], ["119", "H.J.Res. 8", "power_of_purse", "o"], ["119", "H.R. 1180", "power_of_purse", "o"], ["119", "H.R. 5449", "redistricting_gerrymandering", "s"], ["119", "H.R. 158", "redistricting_gerrymandering", "s"], ["119", "H.R. 2069", "gov_transparency", "s"], ["119", "H.R. 7974", "gov_transparency", "s"], ["119", "H.R. 1589", "immigration_reform", "s"], ["119", "H.R. 7221", "institutional_homebuyers", "s"], ["119", "H.R. 154", "voting_access", "s"], ["118", "H.R. 8035", "usaid_foreign_aid", "o"]];
const BALANCE = [["119", "H.J.Res. 10", "gov_balance"], ["119", "H.J.Res. 17", "gov_balance"], ["119", "H.J.Res. 139", "gov_balance"], ["119", "S. 45", "gov_balance"]];
const GONE = {"119|H.J.Res. 121": ["cut_spending", "democracy_balance"], "119|H.J.Res. 122": ["cut_spending", "dev_district_finance"], "119|S.J.Res. 43": ["cut_spending", "democracy_balance"], "119|H.J.Res. 5": ["democracy_balance"], "119|H.J.Res. 12": ["democracy_balance"], "119|S.J.Res. 1": ["democracy_balance"], "119|S. 128": ["gov_regulation", "immigration_reform", "immig_balance", "postal_service"], "119|H.R. 5068": ["econ_trade"], "119|H.R. 1180": ["cut_spending"], "119|H.R. 5449": ["voting_access"], "119|H.R. 158": ["voting_access"], "119|H.R. 2069": ["cut_spending", "congress_oversight"], "119|H.R. 7974": ["lands_keep_public"], "119|H.R. 1589": ["gun_safety", "border_security"], "119|H.R. 7221": ["econ_smallbiz"], "119|H.R. 154": ["gov_regulation"], "119|H.R. 7802": ["justice_reform", "voting_access"], "119|S. 3991": ["justice_reform", "voting_access"], "119|H.R. 251": ["social_security"], "119|H.R. 142": ["national_debt", "judicial_check", "healthcare_market", "tech_innovation", "econ_corp_account"], "119|S. 485": ["tech_innovation", "healthcare_market", "tech_balance"], "119|H.R. 1416": ["congress_oversight", "gov_transparency"], "119|H.R. 10786": ["edu_college_cost"], "119|H.R. 1188": ["tough_on_crime"]};
const DOCS = JSON.parse(R("db/bill-docs.json")).docs;
const SQL = R("netlify/database/migrations/20261230000000_vr_tagger_batch3_sides.sql");
const sb = { window: {} }; vm.createContext(sb); vm.runInContext(R("bill-search-index.js"), sb);
const ROWS = sb.window.PDX_BILL_SEARCH;
const row = (s, n) => ROWS.find((r) => r[0] === s && r[1] === n);
const idx = measureAddresses(ROOT);
const pub = new Map(idx.published.map((a) => [`${a.sitting}|${a.number}`, a]));
ok(SIDES.filter((x) => x[3] === "o").length >= 7, "at least 7 new Opposes readings (four voted-bill rows removed by the fix-up migration)");
for (const [s, n, k, d] of SIDES) {
  const doc = DOCS[`${s}|${n}`]; const x = doc && (doc.m || []).find((y) => y.k === k);
  ok(x && x.d === d, `${s} ${n} ${k}: bill-docs direction is ${d}`);
  const r = row(s, n); ok(r && r[5].includes(k) && r[6] && r[6][k] === d, `${s} ${n} ${k}: search index direction is ${d}`);
  const a = pub.get(`${s}|${n}`); ok(a && a.dirs.get(k) === (d === "s" ? "yea_supports" : "yea_opposes"), `${s} ${n} ${k}: migration projection carries it`);
  ok(SQL.includes(`number = '${n}'`) && SQL.includes(`'${k}'`), `${n} ${k}: block in the migration`);
  if (s === "119") ok(x && x.l && x.l.length <= 140, `${n} ${k}: effect line stored`);
}
for (const [s, n, k] of BALANCE) {
  const x = (DOCS[`${s}|${n}`].m || []).find((y) => y.k === k);
  // gov_balance ("Balance the Budget") now shows its stored yea_supports reading.
  ok(x && x.d === "s", `${n} ${k}: gov_balance listed with its Supports side`);
  const r = row(s, n); ok(r && r[6] && r[6][k] === "s", `${n} ${k}: search index carries the Supports side`);
}
ok(!/INSERT INTO vr_(positions|roll_calls|votes)/i.test(SQL), "no positions or roll calls are added");
for (const [bk, keys] of Object.entries(GONE)) for (const k of keys) ok(!(DOCS[bk].m || []).some((y) => y.k === k), `${bk} no longer lists ${k}`);
const KEYS = new Set(JSON.parse(R("db/issue-keys.json")).keys);
const bills = JSON.parse(R("db/vote-actions-tag-corrections.json")).bills;
for (const [bk, f] of Object.entries(bills)) {
  ok(typeof f.why === "string" && f.why.length > 10, `${bk} needs a reason`);
  for (const k of [...(f.add || []), ...(f.drop || [])]) ok(KEYS.has(k), `${bk}: ${k} is not an issue key`);
  for (const k of f.add || []) ok(!(f.drop || []).includes(k), `${bk}: ${k} both added and dropped`);
}
// Fix-up (20261230000100): four voted-bill rows failed the runbook check and are removed.
const FIX = R("netlify/database/migrations/20261230000100_vr_tagger_batch3_fixups.sql");
const SEEDM = JSON.parse(R("db/vr-issue-seed.json")).measures;
for (const [s, n, k] of [["118", "H.R. 815", "usaid_foreign_aid"], ["117", "H.R. 1319", "cut_spending"], ["117", "H.R. 3684", "cut_spending"], ["117", "H.R. 4346", "cut_spending"]]) {
  const re = new RegExp(`congress = ${s} AND number = '${n.replace(/\./g, "\\.")}'[\\s\\S]*?DELETE FROM vr_measure_issues[\\s\\S]*?issue_key = '${k}'`);
  ok(re.test(FIX), `${s} ${n} ${k}: fix-up migration deletes it`);
  ok(!((DOCS[`${s}|${n}`] || {}).m || []).some((x) => x.k === k), `${s} ${n} ${k}: gone from bill-docs`);
  const a = pub.get(`${s}|${n}`); ok(a && !a.issues.has(k), `${s} ${n} ${k}: gone from the migration projection`);
  const sm = SEEDM.find((m) => String(m.congress) === s && m.number === n); ok(sm && !sm.issues.some((i) => i.issueKey === k), `${s} ${n} ${k}: gone from the seed mirror`);
}
ok(/rule 23/.test(FIX) && /rule 41/.test(FIX), "fix-up migration names the runbook rules");
const dir = mkdtempSync(join(tmpdir(), "tagfix3-")); const out = join(dir, "core.mjs");
await esbuild.build({ entryPoints: [join(ROOT, "netlify/lib/vote-actions-core.ts")], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent", loader: { ".json": "json" } });
const C = await import(pathToFileURL(out).href);
ok(Number(String(C.TAGGER_VERSION).replace(/\D/g, "")) >= 8, "tagger version is v8 or later");
const r1 = C.tagMeasure({ measureType: "bill", title: "Proposing an amendment to the Constitution of the United States relating to contributions and expenditures intended to affect elections.", billKey: "us-119-hjres-121" });
ok(r1.tags.includes("campaign_finance") && !r1.tags.includes("cut_spending"), "H.J.Res. 121 re-tags as campaign_finance, not cut_spending");
const r2 = C.tagMeasure({ measureType: "bill", title: "DISCLOSE Act of 2026", billKey: "us-119-hr-7802" });
ok(r2.tags.includes("campaign_finance") && !r2.tags.includes("justice_reform"), "H.R. 7802 re-tags as campaign_finance");
rmSync(dir, { recursive: true, force: true });
if (failures.length) { for (const f of failures) console.error("✗", f); console.error(`test-tag-corrections-batch3: ${failures.length} failed, ${passed} passed`); process.exit(1); }
console.log(`test-tag-corrections-batch3: ${passed} checks passed`);
