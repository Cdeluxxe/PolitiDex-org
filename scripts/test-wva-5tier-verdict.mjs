#!/usr/bin/env node
// test-wva-5tier-verdict.mjs — Five-tier overall Word vs Action headline verdict
// (Colt, Dec 26, 2026):
//   85–100  Backed up                    (green)
//   70–84   Mostly backs it up           (soft green)
//   50–69   Mixed record                 (gold)
//   30–49   Mostly contradicts           (orange-red)
//    0–29   Says one thing, does another (red)
// Display only: the three-way _pdxMatchBand token and per-issue cutoffs stay put.
//
// Run: node scripts/test-wva-5tier-verdict.mjs

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const R = (p) => readFileSync(join(ROOT, p), "utf8");

let pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; console.log("  ✓ " + msg); }
  else { fail++; console.error("  ✗ " + msg); }
}
function eq(a, b, msg) {
  const same = JSON.stringify(a) === JSON.stringify(b);
  if (same) { pass++; console.log("  ✓ " + msg); }
  else { fail++; console.error("  ✗ " + msg + " — got " + JSON.stringify(a) + ", expected " + JSON.stringify(b)); }
}

const ctx = { window: {}, console };
ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;
ctx.document = { addEventListener() {}, getElementById() { return null; }, querySelector() { return null; }, querySelectorAll() { return []; } };
try { vm.runInNewContext(R("stance-helpers.js"), ctx, { filename: "stance-helpers.js" }); } catch (e) { console.log("  (stance-helpers load note: " + e.message + ")"); }
const HV = ctx._pdxHeadlineVerdict;
const HD = ctx._pdxHeadlineDescriptor;

console.log("\n── 1 · Boundaries of the five-tier ladder ──");
ok(typeof HV === "function", "window._pdxHeadlineVerdict is exported");
ok(typeof HD === "function", "window._pdxHeadlineDescriptor is exported");
const cases = [
  [100, "backed_up", "Backed up"], [85, "backed_up", "Backed up"],
  [84.9, "backed_up", "Backed up"],  // rounded to 85 first, like the printed whole number [84, "mostly_backed", "Mostly backs it up"], [70, "mostly_backed", "Mostly backs it up"],
  [69.4, "mixed", "Mixed record"], [69, "mixed", "Mixed record"], [50, "mixed", "Mixed record"],
  [49.4, "mostly_contradicts", "Mostly contradicts"], [49, "mostly_contradicts", "Mostly contradicts"], [30, "mostly_contradicts", "Mostly contradicts"],
  [29.4, "contradicted", "Says one thing, does another"], [29, "contradicted", "Says one thing, does another"], [0, "contradicted", "Says one thing, does another"],
];
if (typeof HV === "function") {
  for (const [pct, tier, label] of cases) {
    const h = HV(pct) || {};
    eq([h.tier, h.label], [tier, label], pct + "% -> " + label);
  }
  // Rounded first so the word agrees with the whole-number percentage beside it.
  eq((HV(84.5) || {}).tier, "backed_up", "84.5% rounds to 85 -> Backed up");
  eq((HV(69.5) || {}).tier, "mostly_backed", "69.5% rounds to 70 -> Mostly backs it up");
  eq((HV(49.5) || {}).tier, "mixed", "49.5% rounds to 50 -> Mixed record");
  eq((HV(29.5) || {}).tier, "mostly_contradicts", "29.5% rounds to 30 -> Mostly contradicts");
  eq(HV(null), null, "null pct -> no headline verdict");
  eq(HV(undefined), null, "undefined pct -> no headline verdict");
  eq(HV(NaN), null, "NaN pct -> no headline verdict");
  const tones = [95, 75, 60, 40, 10].map((p) => (HV(p) || {}).tone);
  eq(tones, ["good", "good-soft", "warn", "bad-soft", "bad"], "each tier carries its own tone");
  const colors = [95, 75, 60, 40, 10].map((p) => (HV(p) || {}).color);
  eq(new Set(colors).size, 5, "each tier carries its own colour");
}

console.log("\n── 2 · Descriptor overlay keeps the three-way token ──");
if (typeof HD === "function") {
  const mixedV = { key: "mixed", token: "mixed", cls: "mixed", ico: "◑", label: "Mixed record", short: "Their record cuts both ways on this.", tone: "warn", color: "#93c5fd" };
  const d = HD(mixedV, 78);
  eq(d.label, "Mostly backs it up", "78% mixed-token read prints Mostly backs it up");
  eq([d.key, d.cls], ["mixed", "mixed"], "key / cls stay the three-way token");
  ok(d.short !== mixedV.short && /mostly backs/i.test(d.short), "short line follows the Mostly backs it up tier");
  eq(mixedV.label, "Mixed record", "source descriptor is not mutated");
  eq(HD(mixedV, 91).label, "Backed up", "91% prints Backed up");
  eq(HD(mixedV, 40).label, "Mostly contradicts", "40% prints Mostly contradicts");
  eq(HD(mixedV, 20).label, "Says one thing, does another", "20% prints Says one thing, does another");
  eq(HD(mixedV, null), mixedV, "no pct -> descriptor unchanged");
}

console.log("\n── 3 · Three-way match band and per-issue cutoffs untouched ──");
if (typeof ctx._pdxMatchBand === "function") {
  eq([95, 94, 65, 64].map(ctx._pdxMatchBand), ["consistent", "mixed", "mixed", "contradicts"], "_pdxMatchBand still 95 / 65");
}

console.log("\n── 4 · Surfaces wired to the ladder ──");
const wa = R("word-action.js");
ok(/publishable && pct !== null && verdict && typeof window\._pdxHeadlineDescriptor === 'function'/.test(wa), "word-action.js read() lays the five-tier word over a published verdict");
const bf = R("wva-branch-fair.js");
ok(/_pdxHeadlineVerdict/.test(bf), "wva-branch-fair.js lens words use the five-tier ladder");
const cv = R("compact-wva-v3.js");
ok(/mostly contradict/.test(cv) && /mostly back/.test(cv) && /goodsoft/.test(cv) && /badsoft/.test(cv), "compact-wva-v3.js header tones the two middle tiers");
ok(/r >= 85\) return 'good'/.test(cv) && /r >= 70\) return 'goodsoft'/.test(cv) && /r >= 50\) return 'mid'/.test(cv) && /r >= 30\) return 'badsoft'/.test(cv), "compact-wva-v3.js no-word fallback bands on 85 / 70 / 50 / 30");
const sr = R("share-record-image.js");
ok(/mostly contradict/.test(sr) && /mostly back/.test(sr), "share-record-image.js tones the two middle tiers");
ok(/rp >= 85/.test(sr) && /rp >= 70/.test(sr) && /rp >= 50/.test(sr) && /rp >= 30/.test(sr), "share-record-image.js no-label fallback bands on 85 / 70 / 50 / 30");
ok(/_pdxHeadlineVerdict/.test(R("profiles-full.js")), "profiles-full.js nav chip uses the five-tier ladder");
ok(/_pdxHeadlineVerdict/.test(R("voting-record.js")), "voting-record.js state record headline uses the five-tier ladder");

console.log("\n" + (fail ? "✗" : "✓") + " wva 5-tier verdict: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
