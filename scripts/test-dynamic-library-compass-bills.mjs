#!/usr/bin/env node
// test-dynamic-library-compass-bills.mjs — Dec 24, 2026 follow-ups:
//   1. Dynamic Bills Library single source of truth: library.html loads
//      digital-library.js, the Legislation catalog is /bill-search-index.js
//      (db/bill-docs.json's bill pages, plus generated pages appended at the
//      edge), and compass-entity-bills.mjs mirrors the same index.
//   2. Compass specific-bill deep-linking by common name / nickname:
//      "the big beautiful bill", "farm bill", "epstein files", etc. open that
//      bill's /b/<sitting>/<number> page instead of the general Bills Library.
//
//   node scripts/test-dynamic-library-compass-bills.mjs
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0, failed = 0;
const check = (label, ok, detail = "") => {
  if (ok) { passed++; console.log("  ✓ " + label); }
  else { failed++; console.error("  ✗ " + label + (detail ? " — " + detail : "")); }
};

const probe = { window: {} };
vm.createContext(probe);
vm.runInContext(R("bill-search-index.js"), probe);
const canon = probe.window.PDX_BILL_SEARCH;
const canonIds = new Set(canon.map((r) => String(r[0]) + "|" + String(r[1])));
const docIds = new Set(Object.keys(JSON.parse(R("db/bill-docs.json")).docs));

console.log("1 · Dynamic Bills Library single source of truth");
const lib = R("library.html");
check("library.html loads /digital-library.js", /<script[^>]+src="\/digital-library\.js"/.test(lib));
const dl = R("digital-library.js");
check("digital-library.js loads the canonical /bill-search-index.js", dl.includes('loadScriptOnce(\'/bill-search-index.js\''));
check("digital-library.js treats the canonical index as the catalog", /_billCatalogSource = 'canonical'/.test(dl));
check("bill-search-index.js holds every db/bill-docs.json bill (" + docIds.size + ")", canonIds.size === docIds.size && [...docIds].every((id) => canonIds.has(id)), canonIds.size + " vs " + docIds.size);
const edge = R("netlify/edge-functions/bill-search-index-client.ts");
check("the edge appends generated bill pages to /bill-search-index.js", edge.includes('path: "/bill-search-index.js"') && edge.includes("mergeSearchIndex"));
const billsMod = await import(join(ROOT, "netlify/lib/compass-entity-bills.mjs"));
const compassIds = new Set(billsMod.COMPASS_BILL_ROWS.map((r) => String(r[0]) + "|" + String(r[1])));
check("Compass bill index mirrors the canonical index (" + canonIds.size + ")", compassIds.size === canonIds.size && [...canonIds].every((id) => compassIds.has(id)), compassIds.size + " vs " + canonIds.size);

console.log("\n2 · Compass specific-bill deep-linking by nickname");
const resolver = await import(join(ROOT, "netlify/lib/compass-entity-resolver.mjs"));
const routeOf = (q) => {
  const r = resolver.resolveCompassEntityNavigation(q);
  const nav = r && r.stage_directions && r.stage_directions.navigate;
  return nav ? nav.route : null;
};
const BBB = "/b/119/H.R.%201";
const FARM = "/b/119/H.R.%2011270";
const EPSTEIN = "/b/119/H.R.%204405";
const cases = [
  ["show me the big beautiful bill", BBB],
  ["show us the big beautiful bill", BBB],
  ["the big beautiful bill", BBB],
  ["take me to the One Big Beautiful Bill Act", BBB],
  ["OBBBA", BBB],
  ["show me the megabill", BBB],
  ["show me the farm bill", FARM],
  ["show us the farm bill", FARM],
  ["farm bill", FARM],
  ["the farm bill", FARM],
  ["take me to the farm bill", FARM],
  ["pull up the farm bill", FARM],
  ["open the farm bill please", FARM],
  ["show me the 2026 farm bill", FARM],
  ["show me the house farm bill", FARM],
  ["show me the Farm, Food, and National Security Act of 2026", FARM],
  ["show me the epstein files", EPSTEIN],
  ["epstein files", EPSTEIN],
  ["the epstein files", EPSTEIN],
  ["show us the epstein files", EPSTEIN],
  ["pull up the epstein files bill", EPSTEIN],
  ["show me the epstein files transparency act", EPSTEIN],
  ["show me the epstein files transparency act ii", "/b/119/H.R.%20185"],
  ["show me the infrastructure bill", "/b/117/H.R.%203684"],
  ["show me the chips act", "/b/117/H.R.%204346"],
  ["inflation reduction act", "/b/117/H.R.%205376"],
  ["show me the inflation reduction act of 2022", "/b/117/H.R.%205376"],
];
for (const [q, want] of cases) {
  const got = routeOf(q);
  check(JSON.stringify(q) + " → " + want, got === want, "got " + got);
}

console.log("\n3 · Nicknames never land on the general Bills Library, and nearby names stay right");
for (const [q] of cases) {
  const got = routeOf(q);
  check(JSON.stringify(q) + " does not route to /library", !(got && got.startsWith("/library")), String(got));
}
check("\"show me the FARM Act\" still opens S. 179 FARM Act", routeOf("show me the FARM Act") === "/b/119/S.%20179", String(routeOf("show me the FARM Act")));
check("\"show me H.R. 7567\" still opens the earlier House Farm Bill", routeOf("show me H.R. 7567") === "/b/119/H.R.%207567", String(routeOf("show me H.R. 7567")));
check("\"show me H.R. 11270\" opens H.R. 11270", routeOf("show me H.R. 11270") === FARM, String(routeOf("show me H.R. 11270")));
check("\"take me to ira hansen\" still opens Ira Hansen's profile", routeOf("take me to ira hansen") === "/p/ira_hansen_nv", String(routeOf("take me to ira hansen")));
check("\"show me the bills library\" is not hijacked into a bill page", !(routeOf("show me the bills library") || "").startsWith("/b/"), String(routeOf("show me the bills library")));
for (const q of ["what is the farm bill", "where is the farm bill", "what is in the epstein files"]) {
  const got = routeOf(q);
  check(JSON.stringify(q) + " stays a question (no forced navigation)", got === null, String(got));
}
// Every nickname target must be a real bill page.
const src = R("netlify/lib/compass-entity-resolver.mjs");
const block = src.slice(src.indexOf("const BILL_NICKNAMES = {"), src.indexOf("};", src.indexOf("const BILL_NICKNAMES = {")));
const targets = [...block.matchAll(/sitting: "([^"]+)", number: "([^"]+)"/g)].map((m) => m[1] + "|" + m[2]);
check("every nickname points at a committed bill page (" + targets.length + " entries)", targets.length > 6 && targets.every((id) => canonIds.has(id)), targets.filter((id) => !canonIds.has(id)).join(", "));

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
