#!/usr/bin/env node
/**
 * test-eye-partial-name-record-phrase.mjs — half-typed names and record phrases
 * ─────────────────────────────────────────────────────────────────────────────
 * On a phone, "massi" (Thomas Massie, one letter short) opened the formal lane
 * on files and bills, with "2026 Farm Bill" above Thomas Massie. And "farm bill"
 * holds "bill", a first name many legislators carry, so it opened on people
 * named Bill with the Farm Bill record below them.
 *
 *   1. "massi" / "massie" put Thomas Massie first in the results.
 *   2. "farm bill" puts the Farm Bill & Farm Programs issue file first, ahead of
 *      every person named Bill.
 *   3. "trum" still puts Donald Trump first.
 *
 *   node scripts/test-eye-partial-name-record-phrase.mjs
 */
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

function stubNode() {
  const set = new Set();
  const n = { id: "", className: "", innerHTML: "", textContent: "", value: "", tagName: "DIV",
    style: { setProperty() {}, removeProperty() {} }, dataset: {}, hidden: false, _attrs: {}, _li: {},
    classList: { add: (c) => set.add(c), remove: (c) => set.delete(c), toggle: (c) => (set.has(c) ? set.delete(c) : set.add(c)), contains: (c) => set.has(c) },
    setAttribute(k, v) { n._attrs[k] = String(v); }, getAttribute(k) { return k in n._attrs ? n._attrs[k] : null; },
    removeAttribute(k) { delete n._attrs[k]; }, focus() {}, blur() {}, scrollIntoView() {}, click() {},
    addEventListener(t, f) { (n._li[t] = n._li[t] || []).push(f); }, removeEventListener() {}, remove() {},
    appendChild: (c) => c, insertBefore: (c) => c, insertAdjacentHTML() {}, querySelector: () => null, querySelectorAll: () => [], closest: () => null,
    contains: () => true, matches: () => false, getBoundingClientRect: () => ({ top: 0, left: 0, width: 320, height: 44, bottom: 44, right: 320 }) };
  return n;
}
const EXTRAS = ["pdx-issue-family.js", "issue-colors.js", "formal-index.js", "bills-index.js", "profile-evidence.js", "person-link.js"];
function boot() {
  const win = makeSandbox();
  const panel = stubNode(), input = stubNode(), eye = stubNode(), clear = stubNode();
  input.tagName = "TEXTAREA";
  const ids = { "pdx-eye-panel": panel, "pdx-eye-input": input, "pdx-eye": eye, "pdx-eye-clear": clear };
  win.document.getElementById = (id) => ids[id] || null;
  win.history = { replaceState() {}, pushState() {} };
  win.matchMedia = () => ({ matches: true, addEventListener() {}, addListener() {} });
  const ctx = vm.createContext(win);
  for (const f of [...ENGINE_FILES, ...EXTRAS]) vm.runInContext(R(f), ctx, { filename: f });
  win.PROFILES = Object.assign({}, win.CMP_DATA);
  win.PDXSpotlight = { list: () => [], registry: {} };
  win.PDXLazyData = { ensure: () => Promise.resolve(true), loaded: () => true, whenReady: (k, cb) => cb() };
  win._issueLabel = (k) => (win.ISSUE_MAP && win.ISSUE_MAP[k] && win.ISSUE_MAP[k].label) || "";
  win.__pdxEyeBillsLive = (win.PDX_BILLS_INDEX || []).slice();
  win._getPhotoUrl = (id) => "/img/" + id + ".jpg";
  vm.runInContext(R("all-seeing-eye.js"), ctx, { filename: "all-seeing-eye.js" });
  return {
    search(q) {
      eye.classList.add("is-open"); input.value = q;
      win.PDXEye.rebuild(); win.PDXEye.render(q);
      const h = panel.innerHTML || "";
      // Result rows only (role=option), in paint order; related-person chips are not rows.
      return [...h.matchAll(/<div class="pdx-eye-res"[^>]*>([\s\S]*?)(?=<div class="pdx-eye-res"|<div class="pdx-eye-cat"|<div class="pdx-eye-hint"|$)/g)].map((m) => {
        const row = m[1];
        const kind = (/data-kind="([^"]*)"/.exec(row) || [])[1] || "";
        const id = (/data-(?:id|key)="([^"]*)"/.exec(row) || [])[1] || "";
        const name = ((/class="pdx-eye-name">([\s\S]*?)<\/span>/.exec(row) || [])[1] || "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").trim();
        return { kind, id, name };
      });
    },
  };
}
const label = (r) => r ? `${r.kind}:${r.id}:${r.name}` : "(none)";

for (const q of ["massi", "massie", "Massi"]) {
  const rows = boot().search(q);
  ok(rows.length > 0 && rows[0].kind === "pol" && rows[0].id === "massie",
    `${JSON.stringify(q)}: Thomas Massie is not result #1 — got ${rows.slice(0, 3).map(label).join(" | ")}`);
  console.log(`   ${JSON.stringify(q)} → ${rows.slice(0, 3).map(label).join(" | ")}`);
}
{
  const rows = boot().search("trum");
  ok(rows.length > 0 && rows[0].id === "trump", `"trum": Donald Trump is not result #1 — got ${rows.slice(0, 3).map(label).join(" | ")}`);
}
for (const q of ["farm bill", "Farm Bill"]) {
  const rows = boot().search(q);
  const farm = rows.findIndex((r) => /farm bill/i.test(r.name) && r.kind !== "pol");
  const bill = rows.findIndex((r) => r.kind === "pol" && /^bill\b/i.test(r.name));
  ok(farm === 0, `${JSON.stringify(q)}: the Farm Bill record is not result #1 — got ${rows.slice(0, 3).map(label).join(" | ")}`);
  ok(bill === -1 || (farm !== -1 && farm < bill),
    `${JSON.stringify(q)}: a person named Bill (${label(rows[bill])}) sits ahead of the Farm Bill record (${farm})`);
  console.log(`   ${JSON.stringify(q)} → ${rows.slice(0, 4).map(label).join(" | ")}${bill === -1 ? "" : `  (first Bill at #${bill + 1})`}`);
}

if (failures.length) {
  console.error(`\n✗ eye partial name / record phrase: ${failures.length} failure(s), ${passed} passed`);
  for (const f of failures) console.error("   ✗ " + f);
  process.exit(1);
}
console.log(`\n✓ eye partial name / record phrase: all ${passed} assertions passed`);
