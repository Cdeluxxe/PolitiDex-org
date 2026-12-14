// Pins the owner's Dec 14, 2026 decision: no "rode inside a larger measure" (rider /
// stowaway / package) labels and no on-axis / off-axis ("main category") badges
// anywhere a reader can see them, and none of the code paths that made them.
// Every mapped topic side counts the same, so nothing here ranks, badges or
// discounts one. Run: node scripts/test-no-rider-or-axis-labels.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let fails = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) { fails++; console.log("  ✗ " + m); } };
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");

// 1. Removed names must not exist in the shipped browser code.
const FILES = ["stance-helpers.js", "consistency.js", "door1-workspace.js", "issue-page.js",
  "bill-detail.js", "voting-record.js", "receipt-cards.js", "exec-record.js", "stance-tree.js",
  "issue-file.js"];
const GONE = [
  "_pdxMeasureAxis", "_PDX_AXIS_TIP", "_pdxAxisSummary", "_recordVehicleStats",
  "_pdxRecordVehicleStats", "_rdIsProvision", "_rdVehicleClass", "PDXVehicleFamilies",
  "_rdPackageNote", "vehicleRollup", "vehicleRead", "_vehLine", "_menuKindSay",
  "packageOnly", "packageNote", "data-pdx-axis", "d1-led-btag is-on", "provision_only",
  "axis_unjudged", "d1-stow", "_stowaway",
];
for (const f of FILES) {
  const src = read(f);
  // Ignore comment-only mentions: strip // line comments and /* */ blocks first.
  const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:'"])\/\/[^\n]*/g, "$1");
  for (const n of GONE) ok(!code.includes(n), f + " still has code that uses " + n);
}

// 2. Reader-facing copy must not carry the labels.
const COPY = [
  /rode inside it as a provision/i, /only tested inside larger/i, /Only tested as a provision/i,
  /in (this|the) bill.s main category/i, /outside (its|the (bill|measure).s) main category/i,
  /\bon-axis\b/i, /\boff-axis\b/i, /Rode inside a package/i, /In a package/,
];
for (const f of FILES.concat(["about.html"])) {
  const code = read(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:'"])\/\/[^\n]*/g, "$1");
  for (const re of COPY) ok(!re.test(code), f + " still prints copy matching " + re);
}

// 3. The engine must not publish the removed helpers at runtime.
const win = { addEventListener() {}, document: { addEventListener() {}, createElement() { return {}; } } };
win.window = win;
try { vm.runInNewContext(read("stance-helpers.js"), win, { timeout: 20000 }); } catch (e) { /* browser-only bits may throw after exports */ }
for (const n of ["_pdxMeasureAxis", "_PDX_AXIS_TIP", "_pdxAxisSummary", "_recordVehicleStats",
  "_rdIsProvision", "_rdVehicleClass", "PDXVehicleFamilies", "_PDX_RD_STOWAWAY_AT", "_PDX_RD_NARROW_AT"]) {
  ok(typeof win[n] === "undefined", "stance-helpers.js still publishes window." + n);
}

// 4. The Voting Record list API must not send an on-axis key list.
ok(!/onAxisIssueKeys\s*:/.test(read("netlify/functions/voting-record.mts")),
  "voting-record.mts still sends onAxisIssueKeys");

console.log(fails ? "✗ no rider/axis labels: " + fails + " of " + checks + " checks failed"
  : "✓ no rider/axis labels: all " + checks + " checks passed");
process.exit(fails ? 1 : 0);
