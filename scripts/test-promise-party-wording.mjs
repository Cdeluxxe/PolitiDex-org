#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-promise-party-wording.mjs — live promise title/detail text names no party
// ─────────────────────────────────────────────────────────────────────────────
// Promise titles and details live in Firestore. This deploy rewrites known
// party-labeled strings as a profile document lands in PROFILES (the same
// ingest hook as the portrait correction), and once on the bundled CMP_DATA
// fallback. Verdicts and sources are left alone. This harness is offline: it
// reads firebase-boot.js, checks the rewrite map, and runs the apply function
// against fixture ledgers.
//
//   node scripts/test-promise-party-wording.mjs
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const section = (t) => console.log("   ── " + t);

const BAD = /\b(Republicans?|Democrats?|Democratic|GOP|bipartisan|aisle|against his party|against her party|party lines|same-party|one-party|partisan)\b/i;
const MASSIE_FROM = "Voted against FISA reauthorization and against warrantless data collection provisions. One of few Republicans to break with leadership on this.";
const MASSIE_TO = "Voted against FISA reauthorization and against warrantless data collection provisions. One of few members to break with leadership on this.";

section("firebase-boot.js carries the wording map and applies it on ingest");
const FB = read("firebase-boot.js");
ok(FB.includes("var PDX_PROMISE_WORDING_FIX = {"), "firebase-boot.js has no PDX_PROMISE_WORDING_FIX map");
ok(/return _pdxFixPromiseWording\(obj\);/.test(FB), "_pdxFixPhoto does not apply the wording fix, so a live ledger can still show party labels");
ok(/window\.CMP_DATA/.test(FB) && /_pdxFixPromiseWording\(window\.CMP_DATA/.test(FB), "firebase-boot.js does not rewrite bundled CMP_DATA fallback ledgers");

const fixOpen = FB.indexOf("var PDX_PROMISE_WORDING_FIX = {");
ok(fixOpen !== -1, "could not find the wording map");
const brace = FB.indexOf("{", fixOpen);
// Brace-match the map, ignoring strings, so a '};' inside a rewrite cannot close it early.
let i = brace, depth = 0, q = null;
for (; i < FB.length; i++) {
  const c = FB[i];
  if (q) { if (c === "\\") { i++; continue; } if (c === q) q = null; continue; }
  if (c === '"' || c === "'") { q = c; continue; }
  if (c === "{") depth++;
  else if (c === "}") {
    depth--;
    if (depth === 0) { i++; break; }
  }
}
const mapSrc = FB.slice(brace, i);
let MAP = null;
try { MAP = JSON.parse(mapSrc); } catch (e) { MAP = null; }
ok(MAP && typeof MAP === "object", "PDX_PROMISE_WORDING_FIX is not valid JSON: " + (MAP ? typeof MAP : "parse failed"));

section("every rewrite is a real, party-free change");
const entries = MAP ? Object.entries(MAP) : [];
ok(entries.length >= 180, "the wording map has too few entries (" + entries.length + ") — the harness is stale");
const froms = new Set();
for (const [from, to] of entries) {
  ok(typeof from === "string" && typeof to === "string" && from.length > 0 && to.length > 0, "map entry is not a pair of strings");
  ok(from !== to, "rewrite is a no-op: " + String(from).slice(0, 80));
  ok(!froms.has(from), "duplicate from-string: " + String(from).slice(0, 80));
  froms.add(from);
  ok(!BAD.test(to), "rewrite still names a party or 'bipartisan': " + String(to).slice(0, 100));
}
ok(MAP && MAP[MASSIE_FROM] === MASSIE_TO, "Massie's FISA ledger line is missing or was rewritten differently");

section("the apply function rewrites title and detail only");
mustExtract();
function mustExtract() {
  const start = FB.indexOf("function _pdxFixPromiseText");
  const end = FB.indexOf("window._pdxFixPromiseWording = _pdxFixPromiseWording;", start);
  ok(start > -1 && end > start, "could not extract _pdxFixPromiseWording from firebase-boot.js");
  if (start < 0 || end <= start) return;
  const src = FB.slice(start, end + "window._pdxFixPromiseWording = _pdxFixPromiseWording;".length);
  const ctx = {
    PDX_PROMISE_WORDING_FIX: MAP,
    window: {},
    Object,
  };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  const fix = ctx.window._pdxFixPromiseWording;
  ok(typeof fix === "function", "_pdxFixPromiseWording was not published");
  if (typeof fix !== "function") return;

  const ledger = {
    name: "Thomas Massie",
    party: "Republican",
    promises: [
      {
        title: "Oppose all domestic surveillance expansion",
        detail: MASSIE_FROM,
        verdict: "kept",
        sources: [{ label: "Clerk.house.gov", url: "https://clerk.house.gov/" }],
      },
      {
        title: "Win the Republican nomination for Utah House District 17",
        detail: "A plain detail with no party wording.",
        verdict: "broken",
        sources: [{ label: "Utah LG", url: "https://vote.utah.gov/" }],
      },
    ],
    sections: [
      {
        title: "Deep Dive — Evidence & Source Links",
        promises: [
          {
            title: "Voted against FISA renewal — warrantless surveillance",
            detail: "Voted No on H.R. 7888 (FISA Reauthorization Act 2024). One of 19 House Republicans to oppose. Floor speech cited 4th Amendment concerns. Confirmed Clerk.house.gov vote #178 (Apr 2024).",
            verdict: "kept",
            sources: [{ label: "keep-me", url: "https://example.com" }],
          },
        ],
      },
    ],
  };
  const out = fix(ledger);
  ok(out === ledger, "the apply function did not return the same object");
  ok(ledger.party === "Republican", "the apply function changed the affiliation field");
  ok(ledger.name === "Thomas Massie", "the apply function changed the name field");
  ok(ledger.promises[0].detail === MASSIE_TO, "Massie's promise detail was not rewritten");
  ok(ledger.promises[0].title === "Oppose all domestic surveillance expansion", "an already-clean title was altered");
  ok(ledger.promises[0].verdict === "kept", "a promise verdict was changed");
  ok(ledger.promises[0].sources[0].label === "Clerk.house.gov" && ledger.promises[0].sources[0].url === "https://clerk.house.gov/", "a promise source was changed");
  ok(ledger.promises[1].title === "Win the nomination for Utah House District 17", "a party-labeled title was not rewritten");
  ok(ledger.promises[1].detail === "A plain detail with no party wording.", "an already-clean detail was altered");
  ok(ledger.promises[1].verdict === "broken", "a second verdict was changed");
  ok(ledger.sections[0].promises[0].detail.includes("One of 19 House members to oppose"), "a sections.promises detail was not rewritten");
  ok(!BAD.test(ledger.sections[0].promises[0].detail), "the rewritten deep-dive still names a party");
  ok(ledger.sections[0].promises[0].verdict === "kept", "a sections.promises verdict was changed");
  ok(ledger.sections[0].promises[0].sources[0].label === "keep-me", "a sections.promises source was changed");
  ok(fix(null) == null && fix(undefined) == null, "the apply function does not tolerate a missing profile");
  const untouched = { promises: [{ title: "Read every bill", detail: "Voted no when there was no time to read it.", verdict: "kept" }] };
  const copyTitle = untouched.promises[0].title;
  const copyDetail = untouched.promises[0].detail;
  fix(untouched);
  ok(untouched.promises[0].title === copyTitle && untouched.promises[0].detail === copyDetail, "a clean ledger was rewritten");
}

if (failures.length) {
  console.error("\n✗ test-promise-party-wording: " + failures.length + " failure(s), " + passed + " passed");
  for (const f of failures) console.error("  - " + f);
  process.exit(1);
}
console.log("\n✓ test-promise-party-wording: " + passed + " passed");
