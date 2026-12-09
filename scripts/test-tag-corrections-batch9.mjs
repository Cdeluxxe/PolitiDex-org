#!/usr/bin/env node
// test-tag-corrections-batch9.mjs — pins batch 9 of the bill topic audit (the batch 8 close calls):
//   1. every Supports / Opposes reading added by
//      20270101000700_vr_tagger_batch9_sides.sql reaches db/bill-docs.json, the
//      search index, the migration projection and the db/vr-issue-seed.json mirror;
//   2. no measure it touches has a roll call on file and the migration writes no
//      position, roll call or vote, so no member score moves;
//   3. the new doge key sits under gov_waste, is allow-listed for letters and boards,
//      and the DOGE bills stay off gov_waste; the held-back close calls stay out.
//   node scripts/test-tag-corrections-batch9.mjs   (no database, no network)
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
const SIDES = [["119", "H.R. 2601", "doge", "o"], ["119", "H.R. 1535", "doge", "o"], ["119", "H.R. 1847", "doge", "s"], ["119", "H.R. 3072", "doge", "s"], ["119", "H.R. 2006", "doge", "s"], ["119", "S. 4216", "ai_regulation", "s"], ["119", "H.R. 8031", "ai_regulation", "s"], ["119", "S. 3557", "ai_regulation", "s"], ["119", "H.R. 10974", "border_wall", "o"], ["119", "H.R. 10974", "deportations", "o"], ["119", "H.R. 10974", "border_security", "o"], ["119", "S. 440", "dc_statehood", "o"], ["119", "H.R. 1089", "dc_statehood", "o"]];
const EXISTING = [];
const DOCS = JSON.parse(R("db/bill-docs.json")).docs;
const SQL = R("netlify/database/migrations/20270101000700_vr_tagger_batch9_sides.sql");
const SEED = JSON.parse(R("db/vr-issue-seed.json")).measures;
const BREC = JSON.parse(R("db/bill-record.json")).records;
const sb = { window: {} }; vm.createContext(sb); vm.runInContext(R("bill-search-index.js"), sb);
const ROWS = sb.window.PDX_BILL_SEARCH;
const row = (s, n) => ROWS.find((r) => r[0] === s && r[1] === n);
const pub = new Map(measureAddresses(ROOT).published.map((a) => [`${a.sitting}|${a.number}`, a]));
const VOTES = readdirSync(join(ROOT, "db")).filter((f) => /vote.*seed.*\.json$/.test(f)).map((f) => R("db/" + f)).join("\n");
const CONS = R("consistency.js");
ok(SIDES.filter((x) => x[3] === "s").length === 6, "6 new Supports readings");
ok(SIDES.filter((x) => x[3] === "o").length === 7, "7 new Opposes readings");
const NUMS = new Set(SIDES.map((x) => x[1])); ok(NUMS.size === 11, "11 new measures");
// The doge key: its own key under gov_waste (owner asked for it, Dec 8 2026).
const KEYS = JSON.parse(R("db/issue-keys.json")).keys; ok(KEYS.includes("doge"), "doge is in db/issue-keys.json");
const W = { window: {} }; vm.createContext(W); vm.runInContext(R("issue-map.js"), W);
ok(W.window.ISSUE_MAP && W.window.ISSUE_MAP.doge && W.window.ISSUE_MAP.doge.parent === "gov_waste", "doge is a child of gov_waste in ISSUE_MAP");
ok(/doge: \{ label: '[^']+Department of Government Efficiency \(DOGE\)'/.test(R("alignment-tool.js")), "doge row is in alignment-tool.js");
ok(/\n    doge: "/.test(R("issue-scope.js")), "doge has a scope line");
ok(/VALUES \('doge'\)\s*ON CONFLICT \("issue_key"\) DO NOTHING/.test(SQL), "doge is added to dd_issue_keys");
ok(JSON.parse(R("db/issue-core-categories.json")).categories?.doge === "spending_debt_waste" || R("db/issue-core-categories.json").includes('"doge": "spending_debt_waste"'), "doge files under spending, debt and waste");
for (const n of ["H.R. 2601", "H.R. 1535", "H.R. 1847", "H.R. 3072", "H.R. 2006"]) { const doc = DOCS["119|" + n]; ok(doc && !(doc.m || []).some((y) => y.k === "gov_waste" || y.k === "audit_spending"), `${n}: not on gov_waste or audit_spending`); }
// Held back for the owner: H.R. 191 (title collision), nuclear waste, Iran AUMF, marijuana 280E, housing aid; skipped by design.
for (const n of ["H.R. 191", "H.R. 6665", "H.R. 10143", "H.J.Res. 176", "S. 471", "H.R. 1447", "H.R. 10225", "H.R. 3660", "H.R. 1311"]) ok(!SIDES.some((x) => x[1] === n) && !SQL.includes(`number = '${n}'`), `${n}: held back, not in this batch`);
for (const n of ["H.R. 142", "H.R. 4418", "S. 1244", "H.R. 8734", "H.R. 6305", "H.R. 7961"]) ok(!SIDES.some((x) => x[1] === n), `${n}: still open with the owner, not in this batch`);
for (const [s, n, k, d] of SIDES) {
  const doc = DOCS[`${s}|${n}`]; const x = doc && (doc.m || []).find((y) => y.k === k);
  ok(x && x.d === d, `${n} ${k}: bill-docs direction is ${d}`);
  if (!EXISTING.includes(n)) ok(x && x.l && x.l.length <= 140, `${n} ${k}: bill page carries its effect line`);
  const r = row(s, n); ok(r && r[5].includes(k) && r[6] && r[6][k] === d, `${n} ${k}: search index direction is ${d}`);
  const a = pub.get(`${s}|${n}`); ok(a && a.dirs.get(k) === (d === "s" ? "yea_supports" : "yea_opposes"), `${n} ${k}: migration projection carries it`);
  ok(SQL.includes(`number = '${n}'`) && SQL.includes(`'${k}'`), `${n} ${k}: block in the migration`);
  const m = SEED.find((y) => String(y.congress) === s && y.number === n); const i = m && m.issues.find((y) => y.issueKey === k);
  ok(i && i.supportMeaning === (d === "s" ? "yea_supports" : "yea_opposes") && /^https:\/\/www\.govinfo\.gov\//.test(i.sourceUrl), `${n} ${k}: seed mirror row sourced to GovInfo`);
  ok(i && /^(CRS summary|Official title|Introduced text):/.test(i.rationale), `${n} ${k}: reason rests on the official title or CRS summary`);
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
const dir = mkdtempSync(join(tmpdir(), "tagfix9-")); const out = join(dir, "core.mjs");
await esbuild.build({ entryPoints: [join(ROOT, "netlify/lib/vote-actions-core.ts")], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent", loader: { ".json": "json" } });
const C = await import(pathToFileURL(out).href);
const ver = Number((/v(\d+)$/.exec(C.TAGGER_VERSION) || [])[1]);
ok(ver >= 14, "TAGGER_VERSION is v14 or later");
if (failures.length) { console.error(failures.join("\n")); console.error(`FAIL ${failures.length} / ${passed + failures.length}`); process.exit(1); }
console.log(`${passed} checks passed`);
