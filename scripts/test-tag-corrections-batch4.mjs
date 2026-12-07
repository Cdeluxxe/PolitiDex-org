#!/usr/bin/env node
// test-tag-corrections-batch4.mjs — pins batch 4 of the bill topic audit:
//   1. every Supports / Opposes reading added by
//      20270101000000_vr_tagger_batch4_sides.sql reaches db/bill-docs.json, the
//      search index, the migration projection and the db/vr-issue-seed.json mirror
//      with the same direction, as a weight-45 secondary;
//   2. every measure it touches has no roll call on file, so no member score moves,
//      and the migration writes no position, roll call or vote;
//   3. the topic fixes are gone from the bill page; TAGGER_VERSION is v9 or later.
//   node scripts/test-tag-corrections-batch4.mjs   (no database, no network)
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
const SIDES = [["119", "H.R. 1301", "wealth_inequality_tax_fairness", "o"], ["119", "S. 587", "wealth_inequality_tax_fairness", "o"], ["119", "H.R. 5427", "lower_taxes", "o"], ["119", "S. 2845", "lower_taxes", "o"], ["119", "H.R. 5298", "lower_taxes", "o"], ["119", "S. 2818", "lower_taxes", "o"], ["119", "H.R. 6937", "immig_legal", "o"], ["119", "H.R. 8443", "immig_legal", "o"], ["119", "S. 5097", "immig_legal", "o"], ["119", "H.R. 9421", "pro_choice", "o"], ["119", "H.R. 7902", "pro_choice", "o"], ["119", "S. 4066", "pro_choice", "o"], ["119", "H.R. 1059", "medicaid", "o"], ["119", "S. 447", "medicaid", "o"], ["119", "H.R. 1279", "medicaid", "o"], ["119", "H.R. 1528", "snap_benefits", "o"], ["119", "H.R. 3565", "israel_support", "o"], ["119", "H.R. 1589", "daca_dreamers", "s"], ["119", "H.R. 7522", "snap_benefits", "s"], ["119", "H.R. 11194", "medicaid", "s"], ["119", "H.R. 8940", "justice_reform", "s"], ["119", "S. 4608", "justice_reform", "s"], ["119", "H.R. 378", "tough_on_crime", "s"], ["119", "H.R. 3764", "immig_fentanyl", "s"], ["119", "H.R. 1229", "israel_support", "s"], ["119", "S. 554", "israel_support", "s"], ["119", "H.R. 8707", "restraint", "s"], ["119", "S. 2087", "restraint", "s"]];
const GONE = {"119|H.R. 4324": ["power_of_purse"], "119|H.R. 5582": ["gov_regulation"], "119|S. 2355": ["gov_regulation"]};
const DOCS = JSON.parse(R("db/bill-docs.json")).docs;
const SQL = R("netlify/database/migrations/20270101000000_vr_tagger_batch4_sides.sql");
const SEED = JSON.parse(R("db/vr-issue-seed.json")).measures;
const sb = { window: {} }; vm.createContext(sb); vm.runInContext(R("bill-search-index.js"), sb);
const ROWS = sb.window.PDX_BILL_SEARCH;
const row = (s, n) => ROWS.find((r) => r[0] === s && r[1] === n);
const pub = new Map(measureAddresses(ROOT).published.map((a) => [`${a.sitting}|${a.number}`, a]));
const VOTES = readdirSync(join(ROOT, "db")).filter((f) => /vote.*seed.*\.json$/.test(f)).map((f) => R("db/" + f)).join("\n");
ok(SIDES.filter((x) => x[3] === "o").length === 17, "17 new Opposes readings");
ok(SIDES.filter((x) => x[3] === "s").length === 11, "11 new Supports readings");
for (const [s, n, k, d] of SIDES) {
  const doc = DOCS[`${s}|${n}`]; const x = doc && (doc.m || []).find((y) => y.k === k);
  ok(x && x.d === d, `${s} ${n} ${k}: bill-docs direction is ${d}`);
  const r = row(s, n); ok(r && r[5].includes(k) && r[6] && r[6][k] === d, `${s} ${n} ${k}: search index direction is ${d}`);
  const a = pub.get(`${s}|${n}`); ok(a && a.dirs.get(k) === (d === "s" ? "yea_supports" : "yea_opposes"), `${s} ${n} ${k}: migration projection carries it`);
  ok(new RegExp(`number = '${n.replace(/\./g, "\\.")}'[\\s\\S]*?issue_key = '${k}'`).test(SQL), `${n} ${k}: block in the migration`);
  const m = SEED.find((y) => String(y.congress) === s && y.number === n); const i = m && m.issues.find((y) => y.issueKey === k);
  ok(i && i.weight === 45 && i.isPrimary === false && i.supportMeaning === (d === "s" ? "yea_supports" : "yea_opposes") && /^https:\/\/www\.govinfo\.gov\//.test(i.sourceUrl), `${n} ${k}: seed mirror row is a weight-45 secondary sourced to GovInfo`);
  ok(i && /^(CRS summary|Official title):/.test(i.rationale), `${n} ${k}: reason rests on the official title or CRS summary`);
  ok(!VOTES.includes(`"${n}"`), `${n}: no roll call on file, so no member score moves`);
}
ok(!/INSERT INTO vr_(positions|roll_calls|votes)/i.test(SQL), "no positions or roll calls are added");
const NOTE_SQL = R("netlify/database/migrations/20270101000002_vr_batch4_tax_note_wording.sql");
const TAX_NOTES = {
  "H.R. 5427": "Official title: ends tax-deferral loopholes and changes over 30 tax provisions so billionaires pay more income tax. These bills raise taxes, the opposite of a cut.",
  "S. 2845": "Official title: ends tax-deferral loopholes and changes over 30 tax provisions so billionaires pay more income tax. These bills raise taxes, the opposite of a cut.",
  "H.R. 5298": "Official title: raises the corporate tax rate on companies whose top pay is more than 50 times median worker pay. These bills raise taxes, the opposite of a cut.",
  "S. 2818": "Official title: raises the corporate tax rate on companies whose top pay is more than 50 times median worker pay. These bills raise taxes, the opposite of a cut.",
};
for (const [n, note] of Object.entries(TAX_NOTES)) {
  const m = SEED.find((y) => String(y.congress) === "119" && y.number === n);
  const i = m && m.issues.find((y) => y.issueKey === "lower_taxes");
  ok(i && i.rationale === note, `${n} lower_taxes: seed note uses the approved wording`);
  ok(NOTE_SQL.includes(note), `${n} lower_taxes: follow-up migration writes the approved note`);
}
ok(!/this key cuts income taxes/.test(JSON.stringify(SEED)), "seed no longer says 'this key cuts income taxes'");
ok(!/INSERT INTO vr_(positions|roll_calls|votes)/i.test(NOTE_SQL), "follow-up migration writes no positions or roll calls");
ok(!/SET\s+(weight|is_primary|support_meaning)\s*=/i.test(NOTE_SQL)
  && (NOTE_SQL.match(/\bSET\s+rationale\s*=/g) || []).length === 4,
  "follow-up migration changes only the four note texts");
ok(!/\b(Democrat|Republican|bipartisan)/i.test(SQL), "no party labels in the migration");
for (const [bk, keys] of Object.entries(GONE)) for (const k of keys) ok(!(DOCS[bk].m || []).some((y) => y.k === k), `${bk} no longer lists ${k}`);
const bills = JSON.parse(R("db/vote-actions-tag-corrections.json")).bills;
for (const bk of ["us-119-hr-4324", "us-119-hr-5582", "us-119-s-2355"]) ok(bills[bk] && /Batch 4/.test(bills[bk].why), `${bk} carries a batch 4 correction`);
const dir = mkdtempSync(join(tmpdir(), "tagfix4-")); const out = join(dir, "core.mjs");
await esbuild.build({ entryPoints: [join(ROOT, "netlify/lib/vote-actions-core.ts")], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent", loader: { ".json": "json" } });
const C = await import(pathToFileURL(out).href);
ok(Number(String(C.TAGGER_VERSION).replace(/\D/g, "")) >= 9, "tagger version is v9 or later");
rmSync(dir, { recursive: true, force: true });
if (failures.length) { for (const f of failures) console.error("✗", f); console.error(`test-tag-corrections-batch4: ${failures.length} failed, ${passed} passed`); process.exit(1); }
console.log(`test-tag-corrections-batch4: ${passed} checks passed`);
