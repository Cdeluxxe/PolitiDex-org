#!/usr/bin/env node
// test-tag-corrections-batch6.mjs — pins batch 6 of the bill topic audit (Opposes):
//   1. every Supports / Opposes reading added by
//      20270101000200_vr_tagger_batch6_sides.sql reaches db/bill-docs.json, the
//      search index, the migration projection and the db/vr-issue-seed.json mirror;
//   2. no measure it touches has a roll call on file and the migration writes no
//      position, roll call or vote, so no member score moves; S.J.Res. 83 (a roll
//      call) stays out;
//   3. the S.J.Res. 37 econ_trade side on its bill page matches the migration that
//      flipped it (display fix in vr-measure-addresses.mjs); TAGGER_VERSION is v11+.
//   node scripts/test-tag-corrections-batch6.mjs   (no database, no network)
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
const SIDES = [["119", "H.R. 12", "pro_choice", "s"], ["119", "H.R. 12", "pro_life", "o"], ["119", "S. 2150", "pro_choice", "s"], ["119", "S. 2150", "pro_life", "o"], ["119", "H.R. 4611", "pro_choice", "s"], ["119", "H.R. 4611", "pro_life", "o"], ["119", "S. 2377", "pro_choice", "s"], ["119", "S. 2377", "pro_life", "o"], ["119", "H.R. 1232", "union_rights", "o"], ["119", "S. 533", "union_rights", "o"], ["119", "H.R. 6508", "nato_commitment", "o"], ["119", "S. 2174", "nato_commitment", "o"], ["119", "H.J.Res. 218", "electoral_college", "o"], ["119", "S.J.Res. 218", "electoral_college", "o"], ["119", "H.R. 564", "tiktok_ban", "o"], ["119", "S. 153", "tiktok_ban", "o"], ["119", "H.R. 391", "tiktok_ban", "o"], ["119", "S. 103", "tiktok_ban", "o"], ["119", "H.R. 503", "police_reform", "o"], ["119", "S. 122", "police_reform", "o"], ["119", "H.R. 196", "irs_funding", "o"], ["119", "S. 175", "irs_funding", "o"], ["119", "H.R. 374", "irs_funding", "o"], ["119", "H.R. 25", "irs_funding", "o"], ["119", "H.R. 2881", "lands_energy", "o"], ["119", "S. 1486", "lands_energy", "o"], ["119", "H.R. 2848", "lands_energy", "o"], ["119", "S. 1445", "lands_energy", "o"], ["119", "H.R. 6068", "lands_energy", "o"], ["119", "H.R. 718", "lands_keep_public", "s"], ["119", "H.R. 718", "lands_local", "o"], ["119", "H.R. 7608", "deportations", "o"], ["119", "H.R. 8605", "deportations", "o"], ["119", "H.R. 2304", "minimum_wage", "o"], ["119", "H.R. 3499", "minimum_wage", "o"], ["119", "S. 4838", "minimum_wage", "o"], ["119", "H.R. 2010", "nato_commitment", "s"], ["119", "H.R. 10586", "nato_commitment", "s"], ["119", "H.R. 3602", "police_reform", "s"], ["119", "S. 1913", "police_reform", "s"], ["119", "H.R. 7046", "police_reform", "s"], ["119", "S. 3625", "police_reform", "s"], ["119", "H.R. 9528", "public_health_vs_chemical_liability", "s"], ["119", "H.R. 10144", "public_health_vs_chemical_liability", "s"], ["119", "H.R. 9807", "public_health_vs_chemical_liability", "s"], ["119", "S. 2324", "public_health_vs_chemical_liability", "s"], ["119", "S. 1745", "end_dei", "s"], ["119", "H.J.Res. 81", "cartel_strikes", "s"], ["119", "H.R. 5646", "pro_choice", "o"], ["119", "H.R. 5646", "pro_life", "s"], ["119", "H.R. 6305", "immig_legal", "s"], ["119", "H.R. 7961", "immig_legal", "s"]];
const EXISTING = ["H.R. 5646", "H.R. 6305", "H.R. 7961"];
const DOCS = JSON.parse(R("db/bill-docs.json")).docs;
const SQL = R("netlify/database/migrations/20270101000200_vr_tagger_batch6_sides.sql");
const SEED = JSON.parse(R("db/vr-issue-seed.json")).measures;
const BREC = JSON.parse(R("db/bill-record.json")).records;
const sb = { window: {} }; vm.createContext(sb); vm.runInContext(R("bill-search-index.js"), sb);
const ROWS = sb.window.PDX_BILL_SEARCH;
const row = (s, n) => ROWS.find((r) => r[0] === s && r[1] === n);
const pub = new Map(measureAddresses(ROOT).published.map((a) => [`${a.sitting}|${a.number}`, a]));
const VOTES = readdirSync(join(ROOT, "db")).filter((f) => /vote.*seed.*\.json$/.test(f)).map((f) => R("db/" + f)).join("\n");
const CONS = R("consistency.js");
ok(SIDES.filter((x) => x[3] === "s").length === 20, "20 new Supports readings");
ok(SIDES.filter((x) => x[3] === "o").length === 32, "32 new Opposes readings");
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
// S.J.Res. 37: the page shows the flipped side.
const sj = (DOCS["119|S.J.Res. 37"].m || []).find((y) => y.k === "econ_trade");
ok(sj && sj.d === "o", "S.J.Res. 37 econ_trade shows Opposes on the bill page");
const pj = pub.get("119|S.J.Res. 37"); ok(pj && pj.dirs.get("econ_trade") === "yea_opposes", "S.J.Res. 37 projection carries yea_opposes");
const dir = mkdtempSync(join(tmpdir(), "tagfix6-")); const out = join(dir, "core.mjs");
await esbuild.build({ entryPoints: [join(ROOT, "netlify/lib/vote-actions-core.ts")], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent", loader: { ".json": "json" } });
const C = await import(pathToFileURL(out).href);
const ver = Number((/v(\d+)$/.exec(C.TAGGER_VERSION) || [])[1]);
ok(ver >= 11, "TAGGER_VERSION is v11 or later");
if (failures.length) { console.error(failures.join("\n")); console.error(`FAIL ${failures.length} / ${passed + failures.length}`); process.exit(1); }
console.log(`${passed} checks passed`);
