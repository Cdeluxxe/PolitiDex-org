#!/usr/bin/env node
// test-tag-corrections-batch2.mjs — pins the second batch of reviewed topic-key
// corrections (db/vote-actions-tag-corrections.json): the big spending and
// defense bills, the group of one-topic bills that name more topics, and
// multi-topic bills carrying a key their official summary does not support.
//   node scripts/test-tag-corrections-batch2.mjs   (no database, no network)
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as esbuild from "esbuild";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = mkdtempSync(join(tmpdir(), "tagfix2-"));
const out = join(dir, "core.mjs");
await esbuild.build({ entryPoints: [join(ROOT, "netlify/lib/vote-actions-core.ts")], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent", loader: { ".json": "json" } });
const C = await import(pathToFileURL(out).href);
const KEYS = new Set(JSON.parse(readFileSync(join(ROOT, "db/issue-keys.json"), "utf8")).keys);
let passed = 0;
const ok = (c, m) => { if (!c) { console.error("FAIL:", m); rmSync(dir, { recursive: true, force: true }); process.exit(1); } passed++; };

// bill key -> { title, now: keys that must be tagged, gone: keys that must not be }
const PIN = {
  "us-118-hr-4366": { title: "Consolidated Appropriations Act, 2024", now: ["snap_benefits", "veterans", "pro_life", "nato_commitment", "russia_sanctions", "medicaid", "opioid_crisis"], gone: [] },
  "us-118-hr-4665": { title: "Department of State, Foreign Operations, and Related Programs Appropriations Act, 2024", now: ["usaid_foreign_aid", "israel_military_aid", "taiwan_support", "religious_liberty"], gone: [] },
  "us-119-hr-3944": { title: "Military Construction, Veterans Affairs, and Related Agencies Appropriations Act, 2026", now: ["veterans", "rural_ag", "food_drug_safety"], gone: [] },
  "us-117-hr-7776": { title: "James M. Inhofe National Defense Authorization Act for Fiscal Year 2023", now: ["taiwan_support", "ukraine_aid", "israel_military_aid", "nato_commitment", "cybersecurity", "water"], gone: [] },
  "us-117-hr-5323": { title: "Iron Dome Supplemental Appropriations Act, 2022", now: ["israel_military_aid"], gone: [] },
  "us-119-hr-1528": { title: "America Works Act of 2025", now: ["snap_benefits"], gone: [] },
  "us-119-hr-3668": { title: "Improving Interagency Coordination for Pipeline Reviews Act", now: ["energy_production"], gone: [] },
  "us-118-hr-3334": { title: "STOP CCP Act", now: ["china_policy"], gone: ["tariffs_china"] },
  "us-118-hr-1103": { title: "Hong Kong Economic and Trade Office (HKETO) Certification Act", now: ["china_policy"], gone: ["tariffs_china"] },
  "us-118-hr-2766": { title: "Uyghur Policy Act of 2023", now: ["china_policy"], gone: ["tariffs_china"] },
  "us-118-hr-3935": { title: "FAA Reauthorization Act of 2024", now: [], gone: ["tobacco_nicotine"] },
  "us-118-hr-4531": { title: "Support for Patients and Communities Reauthorization Act", now: ["opioid_crisis"], gone: ["tobacco_nicotine"] },
  "us-119-s-1096": { title: "Preserve Access to Affordable Generics and Biosimilars Act", now: [], gone: ["tariffs_growth"] },
};
for (const [bk, p] of Object.entries(PIN)) {
  const r = C.tagMeasure({ measureType: "bill", title: p.title, billKey: bk });
  for (const k of p.now) { ok(r.tags.includes(k), `${bk} must carry ${k}`); ok(!/_balance$/.test(k), `${bk}: ${k} is a balance key and takes no side`); }
  for (const k of p.gone) ok(!r.tags.includes(k), `${bk} must not carry ${k}`);
}

// Whole file: every entry has a reason, real keys, no balance adds, no adds on procedural
// resolutions, and nothing is both added and dropped.
const bills = JSON.parse(readFileSync(join(ROOT, "db/vote-actions-tag-corrections.json"), "utf8")).bills;
ok(Object.keys(bills).length >= 130, "batch-2 entries are present");
for (const [bk, f] of Object.entries(bills)) {
  ok(/^us-\d+-(hr|s|hjres|sjres|hres|sres|hconres|sconres|hamdt|samdt)-\d+$/.test(bk), `${bk}: bad bill key`);
  ok(typeof f.why === "string" && f.why.length > 10, `${bk} needs a reason`);
  for (const k of [...(f.add || []), ...(f.drop || [])]) ok(KEYS.has(k), `${bk}: ${k} is not an issue key`);
  for (const k of f.add || []) ok(!(f.drop || []).includes(k), `${bk}: ${k} is both added and dropped`);
  if (/^us-\d+-(hres|sres)-/.test(bk)) ok(!(f.add || []).length, `${bk}: procedural resolutions get no added topics`);
}
ok(Number(String(C.TAGGER_VERSION).replace(/\D/g, "")) >= 7, "tagger version is v7 or later so stored bills re-tag with batch 2");
console.log(`test-tag-corrections-batch2: ${passed} checks passed`);
rmSync(dir, { recursive: true, force: true });
