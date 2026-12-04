#!/usr/bin/env node
// test-eye-bill-acronym.mjs — an exact acronym still finds a bill after the
// live list arrives without that acronym in its title.
//
//   node scripts/test-eye-bill-acronym.mjs
//
// S. 5653's Voting Record title is "Bipartisan American Affordability and
// Jobs Act of 2026". The acronym "BAAJA" is a separate ledger field, written
// onto the bill-page index as "(BAAJA)". The live list is first in the eye's
// bill pools, so a later page-index row used to be skipped and "baaja" found
// nothing. The eye must fold the later row's search words into the live
// entry so "baaja", "BAAJA", "baaj" and the full title all find the page.
//
// The search panel also must not close on blur while the field still has
// text — a phone blur is not a dismiss.

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { ENGINE_FILES, makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const has = (hay, needle, m) =>
  ok(String(hay).indexOf(needle) >= 0, `${m} — missing ${JSON.stringify(needle)}`);
const section = (t) => console.log(`\n   ── ${t}`);
const must = (c, m) => { if (c) return; console.error(`✗ eye bill acronym: STALE HARNESS — ${m}`); process.exit(2); };

const PAGE = "/b/119/S.%205653";
const NUM = "S. 5653";
const SHORT = "Bipartisan American Affordability and Jobs Act of 2026";
const INDEX_TITLE = SHORT + " (BAAJA)";

function stubNode() {
  const set = new Set();
  const n = {
    id: "", className: "", innerHTML: "", textContent: "", value: "", tagName: "DIV",
    style: { setProperty() {}, removeProperty() {} }, dataset: {}, hidden: false, _attrs: {}, _li: {},
    classList: {
      add: (c) => set.add(c), remove: (c) => set.delete(c), contains: (c) => set.has(c),
      toggle: (c, on) => (on === undefined ? (set.has(c) ? set.delete(c) : set.add(c)) : (on ? set.add(c) : set.delete(c))),
    },
    setAttribute(k, v) { n._attrs[k] = String(v); }, getAttribute(k) { return k in n._attrs ? n._attrs[k] : null; },
    removeAttribute(k) { delete n._attrs[k]; },
    focus() {}, blur() {}, scrollIntoView() {}, click() {},
    addEventListener(t, f) { (n._li[t] = n._li[t] || []).push(f); }, removeEventListener() {}, remove() {},
    appendChild: (c) => c, insertBefore: (c) => c, insertAdjacentHTML() {},
    querySelector: () => null, querySelectorAll: () => [], closest: () => null, contains: () => true, matches: () => false,
    getBoundingClientRect: () => ({ top: 0, left: 0, width: 360, height: 400, bottom: 400, right: 360 }),
  };
  return n;
}

function bootEye({ live, rows }) {
  const w = makeSandbox();
  const panel = stubNode(), input = stubNode(), eye = stubNode(), clear = stubNode();
  input.tagName = "TEXTAREA";
  const ids = { "pdx-eye-panel": panel, "pdx-eye-input": input, "pdx-eye": eye, "pdx-eye-clear": clear };
  w.document.getElementById = (id) => ids[id] || null;
  w.history = { replaceState() {}, pushState() {} };
  const store = {};
  w.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  w.addEventListener = () => {};
  const ctx = vm.createContext(w);
  for (const f of [...ENGINE_FILES, "pdx-issue-family.js", "issue-colors.js"]) vm.runInContext(R(f), ctx, { filename: f });
  w.PROFILES = w.CMP_DATA;
  w.PDXLazyData = { ensure: () => Promise.resolve(true), loaded: () => true, whenReady: (k, cb) => cb() };
  w.PDX_BILLS_INDEX = [];
  w._issueLabel = (k) => (w.ISSUE_MAP && w.ISSUE_MAP[k] && w.ISSUE_MAP[k].label) || "";
  w.PDXSaved = { list: () => [], has: () => false };
  w.PDXBills = { open: () => true };
  if (live) w.__pdxEyeBillsLive = live;
  w.PDX_BILL_SEARCH = rows || [];
  vm.runInContext(R("all-seeing-eye.js"), ctx, { filename: "all-seeing-eye.js" });
  must(w.PDXEye && typeof w.PDXEye.render === "function", "PDXEye.render is unavailable");
  w.PDXEye.rebuild();
  eye.classList.add("is-open");
  return (q) => { input.value = q; w.PDXEye.render(q); return panel.innerHTML || ""; };
}

const hrefs = (html) => [...String(html).matchAll(/<a role="option" class="pdx-eye-item pdx-eye-item--bill"[^>]*href="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));
const finds = (html) => hrefs(html).includes(PAGE);

const pageRows = [
  ["119", NUM, INDEX_TITLE, "pending", "senate", ["cost_living"]],
];
const liveBare = [{
  sitting: "119", congress: 119, number: NUM, title: SHORT, shortTitle: SHORT,
  status: "pending", chamber: "senate", issueKeys: ["cost_living"], isOmnibus: true,
}];

section("1 · live list without the acronym, page index with (BAAJA)");
{
  const search = bootEye({ live: liveBare, rows: pageRows });
  for (const q of ["baaja", "BAAJA", "baaj", "S. 5653", "American Affordability", SHORT]) {
    const html = search(q);
    ok(finds(html), `live+page: "${q}" finds ${NUM}`);
    console.log(`      "${q}" → ${finds(html) ? "found" : "MISSING"}`);
  }
  const html = search("baaja");
  ok(/BAAJA/i.test(html), "the visible row still carries the acronym BAAJA");
}

section("2 · live list alone, without the acronym, still cannot invent it");
{
  const search = bootEye({ live: liveBare, rows: [] });
  ok(!finds(search("baaja")), "without the page-index short name, \"baaja\" finds nothing");
  ok(finds(search("S. 5653")), "the live row is still findable by bill number");
  ok(finds(search("American Affordability")), "the live row is still findable by its official title");
}

section("3 · a live acronym field is indexed even without a page-index row");
{
  const liveWith = [{ ...liveBare[0], acronym: "BAAJA" }];
  const search = bootEye({ live: liveWith, rows: [] });
  ok(finds(search("baaja")), "b.acronym on the live row is enough for \"baaja\"");
}

section("4 · the panel does not close on blur while the field has text");
{
  const src = R("all-seeing-eye.js");
  has(src, "Keep the panel open while the field still has a query",
    "the blur handler documents the keep-open rule");
  ok(/if\s*\(\s*!String\(input\.value[^)]*\)\.trim\(\)\s*&&\s*!eye\.matches\(':hover'\)\)\s*close\(\)/.test(src)
    || /if\s*\(\s*!String\(input\.value \|\| ''\)\.trim\(\)\s*&&\s*!eye\.matches\(':hover'\)\)\s*close\(\)/.test(src),
    "close() on blur runs only when the field is empty");
  ok(!/setTimeout\(function \(\) \{ if \(!eye\.contains\(document\.activeElement\)\) \{ eye\.classList\.remove\('is-focus'\); if \(!eye\.matches\(':hover'\)\) close\(\); \} \}, 120\);/.test(src),
    "the old blur-always-closes-when-not-hovered handler is gone");
}

if (failures.length) {
  console.log(`\n✗ ${failures.length} failed, ${passed} passed\n`);
  for (const f of failures) console.log("  - " + f);
  process.exit(1);
}
console.log(`\n✓ ${passed} passed`);
