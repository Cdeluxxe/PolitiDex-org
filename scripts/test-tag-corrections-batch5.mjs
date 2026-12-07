#!/usr/bin/env node
// test-tag-corrections-batch5.mjs — pins batch 5 of the bill topic audit:
//   1. every Supports / Opposes reading added by
//      20270101000100_vr_tagger_batch5_sides.sql reaches db/bill-docs.json, the
//      search index, the migration projection and the db/vr-issue-seed.json mirror;
//   2. no measure it touches has a roll call on file and the migration writes no
//      position, roll call or vote, so no member score moves; S.Res. 526's only
//      roll (cloture, 99-0) stays out under runbook rule 8, and its line says the
//      final adoption was a voice vote;
//   3. the topic fixes are applied; every moved bill is in both record files;
//      TAGGER_VERSION is v10 or later.
//   node scripts/test-tag-corrections-batch5.mjs   (no database, no network)
import { readFileSync, readdirSync, mkdtempSync, rmSync } from "node:fs";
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
const SIDES = [["119", "H.R. 1908", "stock_trading_ban", "s"], ["119", "H.R. 1908", "gov_transparency", "s"], ["119", "H.R. 4890", "stock_trading_ban", "s"], ["119", "H.R. 4890", "gov_transparency", "s"], ["119", "S. 1498", "stock_trading_ban", "s"], ["119", "S. 1498", "gov_transparency", "s"], ["119", "H.R. 24", "audit_spending", "s"], ["119", "H.R. 24", "gov_transparency", "s"], ["119", "S. 2327", "audit_spending", "s"], ["119", "S. 2327", "gov_transparency", "s"], ["119", "H.R. 7555", "audit_spending", "s"], ["119", "S. 5185", "audit_spending", "s"], ["119", "S. 5185", "cut_spending", "s"], ["119", "S. 485", "gov_regulation", "s"], ["119", "H.R. 3375", "health_drug_prices", "s"], ["119", "H.R. 3546", "health_drug_prices", "s"], ["119", "H.R. 267", "healthcare_market", "s"], ["119", "H.R. 5582", "healthcare_market", "s"], ["119", "S. 2355", "healthcare_market", "s"], ["119", "H.R. 9393", "healthcare_market", "s"], ["119", "H.R. 9519", "social_security", "s"], ["119", "H.R. 9519", "gov_services", "s"], ["119", "H.R. 833", "school_choice", "s"], ["119", "H.R. 3519", "school_choice", "s"], ["119", "H.R. 6860", "edu_parental", "s"], ["119", "H.R. 1416", "edu_parental", "s"], ["119", "H.R. 1416", "privacy_rights", "s"], ["119", "H.R. 3089", "paid_leave", "s"], ["119", "H.R. 7802", "campaign_finance", "s"], ["119", "H.R. 7802", "foreign_election_interference", "s"], ["119", "H.R. 7802", "gov_transparency", "s"], ["119", "S. 3991", "campaign_finance", "s"], ["119", "S. 3991", "foreign_election_interference", "s"], ["119", "S. 3991", "gov_transparency", "s"], ["119", "S. 154", "water", "s"], ["119", "H.R. 3125", "broadband", "s"], ["119", "H.R. 3125", "rural_ag", "s"], ["119", "H.R. 8147", "broadband", "s"], ["119", "H.R. 8147", "rural_ag", "s"], ["119", "S. 2809", "gov_transparency", "s"], ["119", "S.Res. 526", "congress_pay", "s"]];
const GONE = {"119|H.R. 267": ["healthcare", "health_drug_prices", "gov_transparency"], "119|H.R. 5582": ["healthcare"], "119|S. 2355": ["healthcare"], "119|H.R. 9393": ["healthcare"], "119|S. 154": ["lands_preserve"], "119|S. 1096": ["tariffs_growth"]};
const ADDS = {"119|H.R. 1908": ["stock_trading_ban"], "119|H.R. 4890": ["stock_trading_ban"], "119|S. 1498": ["stock_trading_ban"], "119|H.R. 5582": ["healthcare_market"], "119|S. 2355": ["healthcare_market"], "119|H.R. 9393": ["healthcare_market"]};
const DOCS = JSON.parse(R("db/bill-docs.json")).docs;
const SQL1 = R("netlify/database/migrations/20270101000100_vr_tagger_batch5_sides.sql");
const SQL2 = R("netlify/database/migrations/20270101000101_vr_tagger_batch5_congress_pay.sql");
const SQL = SQL1 + "\n" + SQL2;
const SEED = JSON.parse(R("db/vr-issue-seed.json")).measures;
const BREC = JSON.parse(R("db/bill-record.json")).records;
const MREC = JSON.parse(R("db/mandate-bill-record.json")).records;
const sb = { window: {} }; vm.createContext(sb); vm.runInContext(R("bill-search-index.js"), sb);
const ROWS = sb.window.PDX_BILL_SEARCH;
const row = (s, n) => ROWS.find((r) => r[0] === s && r[1] === n);
const pub = new Map(measureAddresses(ROOT).published.map((a) => [`${a.sitting}|${a.number}`, a]));
const VOTES = readdirSync(join(ROOT, "db")).filter((f) => /vote.*seed.*\.json$/.test(f)).map((f) => R("db/" + f)).join("\n");
ok(SIDES.filter((x) => x[3] === "s").length === 41, "41 new Supports readings");
ok(SIDES.filter((x) => x[3] === "o").length === 0, "0 new Opposes readings");
for (const [s, n, k, d] of SIDES) {
  const doc = DOCS[`${s}|${n}`]; const x = doc && (doc.m || []).find((y) => y.k === k);
  ok(x && x.d === d, `${n} ${k}: bill-docs direction is ${d}`);
  ok(x && x.l && x.l.length <= 140, `${n} ${k}: bill page carries its effect line`);
  const r = row(s, n); ok(r && r[5].includes(k) && r[6] && r[6][k] === d, `${n} ${k}: search index direction is ${d}`);
  const a = pub.get(`${s}|${n}`); ok(a && a.dirs.get(k) === (d === "s" ? "yea_supports" : "yea_opposes"), `${n} ${k}: migration projection carries it`);
  ok(new RegExp(`number = '${n.replace(/\./g, "\\.")}'[\\s\\S]*?issue_key = '${k}'`).test(SQL), `${n} ${k}: block in the migration`);
  const m = SEED.find((y) => String(y.congress) === s && y.number === n); const i = m && m.issues.find((y) => y.issueKey === k);
  ok(i && i.supportMeaning === (d === "s" ? "yea_supports" : "yea_opposes") && /^https:\/\/www\.govinfo\.gov\//.test(i.sourceUrl), `${n} ${k}: seed mirror row sourced to GovInfo`);
  ok(i && /^(CRS summary|Official title):/.test(i.rationale), `${n} ${k}: reason rests on the official title or CRS summary`);
  ok(!VOTES.includes(`"${n}"`), `${n}: no roll call on file, so no member score moves`);
  ok(BREC[`${s}|${n}`], `${n}: official record copied into db/bill-record.json`);
  // Every topic the page lists has a side (no leftover Neutral on a moved bill).
  ok(doc && (doc.m || []).every((y) => y.d), `${n}: every topic on the page has a side`);
}
ok(!/INSERT INTO vr_(positions|roll_calls|votes)/i.test(SQL), "no positions or roll calls are added");
ok(!/\b(Democrat|Republican|bipartisan)/i.test(SQL), "no party labels in the migration");
// S.Res. 526
const sres = DOCS["119|S.Res. 526"];
ok(sres && sres.st === "adopted" && sres.rs === "https://www.congress.gov/bill/119th-congress/senate-resolution/526", "S.Res. 526: page is adopted and links Congress.gov");
ok(sres && (sres.m || []).length === 1 && sres.m[0].k === "congress_pay" && /voice vote/.test(sres.m[0].l), "S.Res. 526: on congress_pay only (not government_shutdowns), with a line saying it was adopted by voice vote");
ok(!(DOCS["119|S.Res. 526"].m || []).some((y) => y.k === "government_shutdowns"), "S.Res. 526: no longer on government_shutdowns");
ok(/DELETE FROM vr_measure_issues[\s\S]*issue_key = 'government_shutdowns'/.test(SQL2) && !/INSERT INTO vr_(positions|roll_calls|votes)/i.test(SQL2), "follow-up migration retracts the government_shutdowns row and writes no positions or roll calls");
const s45 = DOCS["119|S. 45"]; const s45k = (s45.m || []).map((y) => y.k + ":" + y.d);
ok(s45k.includes("congress_pay:s") && s45k.includes("cut_spending:s"), "S. 45: congress_pay Supports added, cut_spending Supports kept");
const s45m = SEED.find((y) => String(y.congress) === "119" && y.number === "S. 45");
ok(s45m.issues.some((i) => i.issueKey === "congress_pay" && i.weight === 45 && !i.isPrimary && i.supportMeaning === "yea_supports" && /^CRS summary:/.test(i.rationale)) && s45m.issues.some((i) => i.issueKey === "cut_spending" && i.isPrimary), "S. 45: congress_pay is a weight-45 secondary and cut_spending stays primary");
const cp = Object.entries(DOCS).filter(([, d]) => (d.m || []).some((y) => y.k === "congress_pay")).map(([k]) => k);
ok(["119|S.Res. 526", "119|S. 45", "119|H.R. 5891", "119|H.R. 1973", "119|S. 88", "119|S. 86"].every((k) => cp.includes(k)), "congress_pay topic has its bills mapped (Share image shows)");
ok(/Resolution agreed to in Senate without amendment by Voice Vote/.test(JSON.stringify(BREC["119|S.Res. 526"])), "S.Res. 526: record keeps the voice-vote action");
ok(!/vote_119_2_00119|Record Vote Number: 119/.test(VOTES), "S.Res. 526: the cloture roll is not ingested (rule 8)");
ok(!MREC["119|S.Res. 526"], "S.Res. 526 is not a mandate-card bill");
for (const [bk, keys] of Object.entries(GONE)) for (const k of keys) ok(!(DOCS[bk].m || []).some((y) => y.k === k), `${bk} no longer lists ${k}`);
for (const [bk, keys] of Object.entries(ADDS)) for (const k of keys) ok((DOCS[bk].m || []).some((y) => y.k === k), `${bk} now lists ${k}`);
const bills = JSON.parse(R("db/vote-actions-tag-corrections.json")).bills;
for (const bk of ["us-119-hr-1908", "us-119-hr-4890", "us-119-s-1498", "us-119-hr-267", "us-119-hr-5582", "us-119-s-2355", "us-119-hr-9393", "us-119-s-154", "us-119-s-1096"]) ok(bills[bk] && /Batch 5/.test(bills[bk].why), `${bk} carries a batch 5 correction`);
const dir = mkdtempSync(join(tmpdir(), "tagfix5-")); const out = join(dir, "core.mjs");
await esbuild.build({ entryPoints: [join(ROOT, "netlify/lib/vote-actions-core.ts")], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent", loader: { ".json": "json" } });
const C = await import(pathToFileURL(out).href);
ok(Number(String(C.TAGGER_VERSION).replace(/\D/g, "")) >= 10, "tagger version is v10 or later");
rmSync(dir, { recursive: true, force: true });
if (failures.length) { for (const f of failures) console.error("✗", f); console.error(`test-tag-corrections-batch5: ${failures.length} failed, ${passed} passed`); process.exit(1); }
console.log(`test-tag-corrections-batch5: ${passed} checks passed`);
