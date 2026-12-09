#!/usr/bin/env node
// test-tag-corrections-batch7.mjs — pins batch 7 of the bill topic audit (Opposes):
//   1. every Supports / Opposes reading added by
//      20270101000400_vr_tagger_batch7_sides.sql reaches db/bill-docs.json, the
//      search index, the migration projection and the db/vr-issue-seed.json mirror;
//   2. no measure it touches has a roll call on file and the migration writes no
//      position, roll call or vote, so no member score moves; S.J.Res. 83 (a roll
//      call) stays out;
//   node scripts/test-tag-corrections-batch7.mjs   (no database, no network)
import { readFileSync, readdirSync, mkdtempSync } from "node:fs";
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
const SIDES = [["119", "H.R. 9854", "birthright_citizenship", "o"], ["119", "S. 333", "climate_action", "o"], ["119", "S. 333", "cut_spending", "s"], ["119", "S. 914", "federal_workforce_cuts", "o"], ["119", "S. 515", "power_of_purse", "o"], ["119", "H.R. 10332", "section_230", "o"], ["119", "S. 1628", "safety_net_work_requirements", "o"], ["119", "S. 1628", "snap_benefits", "s"], ["119", "H.J.Res. 33", "broadband", "o"], ["119", "S. 83", "death_penalty", "s"], ["119", "S. 83", "tough_on_crime", "s"], ["119", "S. 3104", "death_penalty", "s"], ["119", "H.R. 8766", "death_penalty", "s"], ["119", "H.R. 8766", "immig_fentanyl", "s"], ["119", "H.R. 7702", "death_penalty", "s"], ["119", "S. 256", "pardon_power", "s"], ["119", "S. 5212", "pardon_power", "s"], ["119", "H.J.Res. 13", "pardon_power", "s"], ["119", "H.J.Res. 135", "pardon_power", "s"], ["119", "S. 4622", "medical_debt", "s"], ["119", "S. 5017", "paid_leave", "s"], ["119", "H.J.Res. 94", "term_limits", "s"], ["119", "S. 3028", "foreign_election_interference", "s"], ["119", "S. 5747", "pandemic_preparedness", "s"], ["119", "H.R. 1745", "institutional_homebuyers", "s"], ["119", "S. 3930", "institutional_homebuyers", "s"], ["119", "H.R. 8623", "ai_regulation", "s"], ["119", "H.R. 3460", "ai_regulation", "s"], ["119", "H.R. 3388", "stock_trading_ban", "s"], ["119", "H.R. 3388", "gov_transparency", "s"], ["119", "S. 1814", "scotus_ethics", "s"], ["119", "S. 1814", "scotus_reform", "s"], ["119", "S. 1814", "gov_transparency", "s"], ["119", "S. 3914", "scotus_ethics", "s"], ["119", "S. 3914", "scotus_reform", "s"], ["119", "S. 3914", "gov_transparency", "s"], ["119", "H.R. 2111", "tobacco_nicotine", "o"], ["119", "S. 3922", "tobacco_nicotine", "o"], ["119", "H.R. 1980", "pandemic_preparedness", "s"], ["119", "S. 1631", "mifepristone", "o"], ["119", "S. 1631", "pro_choice", "o"], ["119", "S. 1631", "pro_life", "s"]];
const EXISTING = [];
const DOCS = JSON.parse(R("db/bill-docs.json")).docs;
const SQL = R("netlify/database/migrations/20270101000400_vr_tagger_batch7_sides.sql") + "\n" + R("netlify/database/migrations/20270101000401_vr_tagger_batch7_more_sides.sql");
const SEED = JSON.parse(R("db/vr-issue-seed.json")).measures;
const BREC = JSON.parse(R("db/bill-record.json")).records;
const sb = { window: {} }; vm.createContext(sb); vm.runInContext(R("bill-search-index.js"), sb);
const ROWS = sb.window.PDX_BILL_SEARCH;
const row = (s, n) => ROWS.find((r) => r[0] === s && r[1] === n);
const pub = new Map(measureAddresses(ROOT).published.map((a) => [`${a.sitting}|${a.number}`, a]));
const VOTES = readdirSync(join(ROOT, "db")).filter((f) => /vote.*seed.*\.json$/.test(f)).map((f) => R("db/" + f)).join("\n");
const CONS = R("consistency.js");
ok(SIDES.filter((x) => x[3] === "s").length === 31, "31 new Supports readings");
ok(SIDES.filter((x) => x[3] === "o").length === 11, "11 new Opposes readings");
const NUMS = new Set(SIDES.map((x) => x[1])); ok(NUMS.size === 31, "31 new measures");
for (const n of ["H.R. 7909", "S. 5700"]) ok(!SIDES.some((x) => x[1] === n), `${n} gets no side in batch 7 (batch 8 adds its Medicare and Healthcare Supports)`);
// H.R. 7909 and S. 5700: "title XVIII of the Social Security Act" is Medicare, not Social Security.
{
  const CORR = JSON.parse(R("db/vote-actions-tag-corrections.json")).bills;
  const MREC = JSON.parse(R("db/mandate-bill-record.json")).records;
  for (const [n, ck, keep] of [["H.R. 7909", "us-119-hr-7909", ["medicare", "healthcare"]], ["S. 5700", "us-119-s-5700", ["medicare"]]]) {
    ok(CORR[ck] && CORR[ck].drop.length === 1 && CORR[ck].drop[0] === "social_security", `${n}: tagger correction drops social_security`);
    const keys = ((MREC["119|" + n] || {}).m || []).map((y) => y.k);
    ok(!keys.includes("social_security") && keep.every((k) => keys.includes(k)), `${n}: record drops social_security and keeps ${keep.join(" and ")}`);
    const doc = DOCS["119|" + n]; const dk = doc ? (doc.m || []).map((y) => y.k) : [];
    ok(doc && !dk.includes("social_security") && keep.every((k) => dk.includes(k)), `${n}: bill page lists no social_security, keeps ${keep.join(" and ")}`);
    ok(doc && (doc.m || []).every((y) => !y.d || (y.d === "s" && ["medicare", "healthcare"].includes(y.k))), `${n}: no side except the batch 8 Medicare and Healthcare Supports`);
  }
}
for (const [s, n, k, d] of SIDES) {
  const doc = DOCS[`${s}|${n}`]; const x = doc && (doc.m || []).find((y) => y.k === k);
  ok(x && x.d === d, `${n} ${k}: bill-docs direction is ${d}`);
  if (!EXISTING.includes(n)) ok(x && x.l && x.l.length <= 140, `${n} ${k}: bill page carries its effect line`);
  const r = row(s, n); ok(r && r[5].includes(k) && r[6] && r[6][k] === d, `${n} ${k}: search index direction is ${d}`);
  const a = pub.get(`${s}|${n}`); ok(a && a.dirs.get(k) === (d === "s" ? "yea_supports" : "yea_opposes"), `${n} ${k}: migration projection carries it`);
  ok(SQL.includes(`number = '${n}'`) && SQL.includes(`'${k}'`), `${n} ${k}: block in the migration`);
  const m = SEED.find((y) => String(y.congress) === s && y.number === n); const i = m && m.issues.find((y) => y.issueKey === k);
  ok(i && i.supportMeaning === (d === "s" ? "yea_supports" : "yea_opposes") && /^https:\/\/www\.govinfo\.gov\//.test(i.sourceUrl), `${n} ${k}: seed mirror row sourced to GovInfo`);
  ok(i && /^(CRS summary|Official title):/.test(i.rationale), `${n} ${k}: reason rests on the official title or CRS summary`);
  if (!EXISTING.includes(n)) ok(i && (i.isPrimary ? i.weight === 100 : i.weight === 60), `${n} ${k}: new-measure weights are 100 primary / 60 secondary`);
  else ok(i && i.weight === 45 && !i.isPrimary, `${n} ${k}: on-file bill gets a weight-45 secondary row`);
  ok(!VOTES.includes(`"${n}"`), `${n}: no roll call on file, so no member score moves`);
  ok(BREC[`${s}|${n}`], `${n}: official record in db/bill-record.json`);
  ok(doc && (doc.m || []).every((y) => y.d), `${n}: every topic on the page has a side`);
  if (!EXISTING.includes(n)) ok(CONS.includes(`'${n}|${s}|${k}':`), `${n} ${k}: effect line in consistency.js`);
}
ok(!/INSERT INTO vr_(positions|roll_calls|votes)/i.test(SQL), "no positions or roll calls are added");
ok(!/\b(Democrat|Republican|bipartisan)/i.test(SQL), "no party labels in the migration");
ok(!/S\.J\.Res\. 83/.test(SQL.split("\n").filter((l) => !l.startsWith("--")).join("\n")), "S.J.Res. 83 (a roll call) is not mapped here");
// Every Opposes topic now has an opposing bill.
for (const k of new Set(SIDES.filter((x) => x[3] === "o").map((x) => x[2]))) ok(Object.values(DOCS).some((d) => (d.m || []).some((y) => y.k === k && y.d === "o")), `${k} has an Opposes bill`);
const dir = mkdtempSync(join(tmpdir(), "tagfix7-")); const out = join(dir, "core.mjs");
await esbuild.build({ entryPoints: [join(ROOT, "netlify/lib/vote-actions-core.ts")], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent", loader: { ".json": "json" } });
const C = await import(pathToFileURL(out).href);
const ver = Number((/v(\d+)$/.exec(C.TAGGER_VERSION) || [])[1]);
ok(ver >= 12, "TAGGER_VERSION is v12 or later");
if (failures.length) { console.error(failures.join("\n")); console.error(`FAIL ${failures.length} / ${passed + failures.length}`); process.exit(1); }
console.log(`${passed} checks passed`);
