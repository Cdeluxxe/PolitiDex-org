#!/usr/bin/env node
// test-tag-corrections-wrong-keys.mjs — pins the reviewed wrong-key corrections
// (db/vote-actions-tag-corrections.json) found by the single-topic bill audit.
// Bundles netlify/lib/vote-actions-core.ts and runs tagMeasure for each bill.
//   node scripts/test-tag-corrections-wrong-keys.mjs   (no database, no network)
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as esbuild from "esbuild";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = mkdtempSync(join(tmpdir(), "tagfix-"));
const out = join(dir, "core.mjs");
await esbuild.build({ entryPoints: [join(ROOT, "netlify/lib/vote-actions-core.ts")], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent", loader: { ".json": "json" } });
const C = await import(pathToFileURL(out).href);
const KEYS = new Set(JSON.parse(readFileSync(join(ROOT, "db/issue-keys.json"), "utf8")).keys);
let passed = 0;
const ok = (c, m) => { if (!c) { console.error("FAIL:", m); process.exitCode = 1; rmSync(dir, { recursive: true, force: true }); process.exit(1); } passed++; };

// Pinned: bill key -> { gone: keys that must no longer be tagged, now: keys that must be tagged }
const PIN = {
  "us-118-hr-2560": { title: "Sea Turtle Rescue Assistance and Rehabilitation Act of 2023", gone: ["sound_money"], now: ["lands_preserve"] },
  "us-118-hr-7213": { title: "Autism CARES Act of 2024", gone: ["privacy_rights"], now: ["healthcare"] },
  "us-118-hr-6960": { title: "Emergency Medical Services for Children Reauthorization Act of 2024", gone: ["edu_college_cost"], now: ["healthcare"] },
  "us-118-hr-3843": { title: "Action for Dental Health Act of 2023", gone: ["edu_college_cost"], now: ["healthcare"] },
  "us-118-hr-2365": { title: "National Plan to End Parkinson's Act", gone: ["congress_oversight"], now: ["healthcare"] },
  "us-118-hr-4581": { title: "Maternal and Child Health Stillbirth Prevention Act of 2024", gone: ["pro_choice"], now: ["healthcare"] },
  "us-119-hr-4646": { title: "Whistleblower Protection Act of 2025", gone: ["housing"], now: ["gov_transparency"] },
  "us-119-hr-8464": { title: "Stopping Fraudulent Payments Act", gone: ["school_choice"], now: ["gov_waste"] },
  "us-118-hr-8314": { title: "No Foreign Election Interference Act", gone: ["lower_taxes"], now: ["foreign_election_interference"] },
  "us-119-hr-3424": { title: "SPACE Act of 2025", gone: ["housing"], now: [] },
  "us-119-hr-1013": { title: "Retirement Fairness for Charities and Educational Institutions Act of 2025", gone: ["social_security"], now: ["retirement_savings"] },
  "us-119-hr-154": { title: "Election Day Act", gone: ["gov_regulation"], now: ["voting_access"] },
  "us-118-hr-533": { title: "Promoting a Resolution to the Tibet-China Dispute Act", gone: ["tariffs_china"], now: ["china_policy"] },
  "us-119-hr-7221": { title: "Stopping Wall Street From Competing With Main Street Homebuyers Act", gone: ["econ_smallbiz"], now: ["institutional_homebuyers"] },
  "us-119-hr-5070": { title: "Federal Police Camera and Accountability Act", gone: ["back_police"], now: ["police_reform"] },
  "us-119-s-2885": { title: "Redistricting Reform Act of 2025", gone: ["democracy_balance"], now: ["redistricting_gerrymandering"] },
  "us-119-hr-1908": { title: "End Congressional Stock Trading Act", gone: [], now: ["stock_trading_ban"] },
  "us-119-hr-9657": { title: "Protecting American Homes from Hedge Funds Act", gone: [], now: ["institutional_homebuyers"] },
  "us-119-sres-690": { title: "An executive resolution authorizing the en bloc consideration in Executive Session of certain nominations on the Executive Calendar.", gone: ["back_police"], now: [] },
};
for (const [bk, p] of Object.entries(PIN)) {
  const r = C.tagMeasure({ measureType: bk.includes("res") ? "resolution" : "bill", title: p.title, billKey: bk });
  for (const k of p.gone) ok(!r.tags.includes(k), `${bk} must not carry ${k}`);
  for (const k of p.now) { ok(r.tags.includes(k), `${bk} must carry ${k}`); ok(!/_balance$/.test(k), `${bk}: ${k} is a balance key and takes no side`); }
}

// Every entry in the corrections file: has a reason, keys are real topic keys,
// never an add on a procedural rule / en bloc resolution.
const bills = JSON.parse(readFileSync(join(ROOT, "db/vote-actions-tag-corrections.json"), "utf8")).bills;
for (const [bk, f] of Object.entries(bills)) {
  ok(typeof f.why === "string" && f.why.length > 10, `${bk} needs a reason`);
  for (const k of [...(f.add || []), ...(f.drop || [])]) ok(KEYS.has(k), `${bk}: ${k} is not an issue key`);
  if (/^us-\d+-(hres|sres)-/.test(bk)) ok(!(f.add || []).length, `${bk}: procedural resolutions get no added topics`);
}
ok(Number(String(C.TAGGER_VERSION).replace(/\D/g, "")) >= 6, "tagger version is at least v6 so stored bills re-tag");
console.log(`test-tag-corrections-wrong-keys: ${passed} checks passed`);
rmSync(dir, { recursive: true, force: true });
