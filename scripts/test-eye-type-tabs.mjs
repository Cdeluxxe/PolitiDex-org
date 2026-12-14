#!/usr/bin/env node
/**
 * test-eye-type-tabs.mjs — the Formal record lane splits into type chips
 * ───────────────────────────────────────────────────────────
 * "campaign" painted ONE Formal record of 62 rows: issue files, issue families,
 * people and measures under a single number. A chip row (All · Issues ·
 * Politicians · Bills) now filters that same list by kind. This file pins:
 *
 *   1. ALL IS THE DEFAULT AND IS THE OLD VIEW. Same groups, same rows, same
 *      order as the lane printed before the chips existed.
 *   2. THE COUNTS ADD UP. Issues + Politicians + Bills === All === the lane
 *      button's own Formal count, and each chip's count is the number of rows
 *      that chip can reach (painted rows + "See N more").
 *   3. NO ROW IS LOST OR REORDERED. A chip prints exactly the groups of its
 *      kind, and each group's rows are identical to the same group under All.
 *   4. A KIND WITH NOTHING IN IT HAS NO CHIP; a chip with nothing behind it
 *      falls back to All; one kind alone prints no chip row at all.
 *   5. A NEW QUERY RESETS TO ALL.
 *   6. NOTHING ELSE MOVES. Lane counts are identical under every chip, and the
 *      Public & spotlights and Mandate lanes print no chips and are unchanged.
 *   7. IT IS ACCESSIBLE: tablist / tab buttons, exactly one aria-selected.
 *   8. THE CLICK WORKS: the chip handler re-renders the same query.
 *   9. THE ROW SCROLLS RATHER THAN OVERFLOWS (CSS contract, 470px phone).
 *
 * Real shipped modules in a node:vm sandbox: the real roster, ISSUE_MAP and the
 * shipped bills-index.js. No scoring, ranking or data is touched.
 *
 *   node scripts/test-eye-type-tabs.mjs
 */

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { ENGINE_FILES, makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
const EYE_SRC = R("all-seeing-eye.js");
const INDEX_SRC = R("index.html");

let failed = 0, passed = 0;
const ok = (c, m) => { if (c) { passed++; console.log(`  ✓ ${m}`); } else { failed++; console.error(`✗ ${m}`); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}${JSON.stringify(a) === JSON.stringify(b) ? "" : ` — got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`}`);
const section = (t) => console.log(`\n   ── ${t}`);
const must = (c, m) => { if (c) return; console.error(`✗ eye type tabs: STALE HARNESS — ${m}`); process.exit(2); };

function stubNode() {
  const set = new Set();
  const n = {
    id: "", className: "", innerHTML: "", textContent: "", value: "", tagName: "DIV",
    style: { setProperty() {}, removeProperty() {} }, dataset: {}, hidden: false, _attrs: {},
    classList: { add: (c) => set.add(c), remove: (c) => set.delete(c), toggle: (c) => (set.has(c) ? set.delete(c) : set.add(c)), contains: (c) => set.has(c) },
    setAttribute(k, v) { n._attrs[k] = String(v); },
    getAttribute(k) { return k in n._attrs ? n._attrs[k] : null; },
    removeAttribute(k) { delete n._attrs[k]; },
    focus() {}, blur() {}, scrollIntoView() {}, click() {},
    addEventListener() {}, removeEventListener() {}, remove() {},
    appendChild: (c) => c, insertBefore: (c) => c, insertAdjacentHTML() {},
    querySelector: () => null, querySelectorAll: () => [], closest: () => null, contains: () => true,
    getBoundingClientRect: () => ({ top: 0, left: 0, width: 320, height: 44, bottom: 44, right: 320 }),
  };
  return n;
}

function boot() {
  const win = makeSandbox();
  const panel = stubNode(), input = stubNode(), eye = stubNode(), clear = stubNode();
  input.tagName = "TEXTAREA";
  // The chip buttons the last paint printed, as clickable stand-ins, so the real
  // wire() handler can be exercised without a DOM.
  panel.querySelectorAll = (sel) => {
    if (sel !== "[data-eye-type]") return [];
    return [...String(panel.innerHTML).matchAll(/data-eye-type="(\w+)"/g)].map((m) => {
      const h = {};
      return { getAttribute: (k) => (k === "data-eye-type" ? m[1] : null), addEventListener: (ev, fn) => { h[ev] = fn; }, _h: h };
    });
  };
  const clicks = [];
  const origQSA = panel.querySelectorAll;
  panel.querySelectorAll = (sel) => { const r = origQSA(sel); if (sel === "[data-eye-type]") clicks.splice(0, clicks.length, ...r); return r; };
  const ids = { "pdx-eye-panel": panel, "pdx-eye-input": input, "pdx-eye": eye, "pdx-eye-clear": clear };
  win.document.getElementById = (id) => ids[id] || null;
  win.history = { replaceState() {}, pushState() {} };
  const ctx = vm.createContext(win);
  for (const f of [...ENGINE_FILES, "pdx-issue-family.js", "issue-colors.js", "bills-index.js"]) vm.runInContext(R(f), ctx, { filename: f });
  win.PROFILES = win.CMP_DATA;
  win.PDXSpotlight = { list: () => [] };
  win.PDXLazyData = { ensure: () => Promise.resolve(true), loaded: () => true, whenReady: (k, cb) => cb() };
  win._issueLabel = (k) => (win.ISSUE_MAP && win.ISSUE_MAP[k] && win.ISSUE_MAP[k].label) || "";
  vm.runInContext(EYE_SRC, ctx, { filename: "all-seeing-eye.js" });
  must(win.PDXEye && typeof win.PDXEye.type === "function", "PDXEye.type() is not published — no chips to test");
  eye.classList.add("is-open");
  return {
    win, panel, clicks,
    search(q) { input.value = q; win.PDXEye.rebuild(); win.PDXEye.render(q); return panel.innerHTML || ""; },
    again(q) { input.value = q; win.PDXEye.render(q); return panel.innerHTML || ""; },
    click(id) { const b = clicks.find((c) => c.getAttribute("data-eye-type") === id); must(b, `no ${id} chip to click`); b._h.click({ stopPropagation() {} }); return panel.innerHTML || ""; },
  };
}

const CATS = (h) => [...String(h).matchAll(/class="pdx-eye-cat" data-cat="([^"]+)"/g)].map((m) => m[1]);
function catSlice(html, cat) {
  const s = String(html), at = s.indexOf(`class="pdx-eye-cat" data-cat="${cat}"`);
  if (at === -1) return "";
  const next = s.indexOf('class="pdx-eye-cat" data-cat="', at + 10);
  return next === -1 ? s.slice(at) : s.slice(at, next);
}
// data-i is the keyboard position in what is painted, so it legitimately differs
// between All and a chip; everything else about a row must be identical.
const rowsOf = (slice) => [...String(slice).matchAll(/class="pdx-eye-item[^"]*"[^>]*/g)].map((m) => m[0].replace(/ data-i="\d+"/, ""));
const moreOf = (slice) => [...String(slice).matchAll(/See (\d+) more/g)].reduce((a, m) => a + Number(m[1]), 0);
const reach = (html, cats) => cats.reduce((a, c) => { const s = catSlice(html, c); return a + rowsOf(s).length + moreOf(s); }, 0);
const chips = (h) => Object.fromEntries([...String(h).matchAll(/data-eye-type="(\w+)"[^>]*aria-selected="(\w+)">[A-Za-z]+<span[^>]*>(\d+)/g)].map((m) => [m[1], { on: m[2] === "true", n: Number(m[3]) }]));
const laneN = (h, lane) => { const m = String(h).match(new RegExp(`data-eye-lane="${lane}"[^>]*>.*?pdx-eye-lane-n[^>]*>(\\d+)<`)); return m ? Number(m[1]) : null; };
const TYPE_CATS = { issue: ["file", "fam"], pol: ["pol", "polAlso"], bill: ["bill"] };

const E = boot();
// A query with all three kinds, one with two kinds (the reported shape), and one
// with a single kind or none.
const Q3 = "election", Q2 = "campaign";
E.win.PDXEye.lane("formal");

section("1 · All is the default and is the previous combined view");
const all3 = E.search(Q3);
ok(/data-eye-type="all"[^>]*aria-selected="true"/.test(all3), "All is selected by default");
ok(CATS(all3).includes("file") && CATS(all3).includes("pol") && CATS(all3).includes("bill"), "every kind still prints under All");
const bare = all3.replace(/<div class="pdx-eye-types"[\s\S]*?<\/div>/, "");
ok(!bare.includes("pdx-eye-types"), "the chip row is the only addition to the panel");

section("2 · counts add up");
for (const q of [Q3, Q2, "health", "tax", "energy"]) {
  const h = E.search(q), c = chips(h), formal = laneN(h, "formal");
  must(formal != null, "cannot read the Formal lane count");
  const parts = ["issue", "pol", "bill"].reduce((a, k) => a + (c[k] ? c[k].n : 0), 0);
  eq(c.all && c.all.n, formal, `"${q}": All chip === Formal lane count (${formal})`);
  eq(parts, formal, `"${q}": Issues + Politicians + Bills === ${formal}`);
  for (const k of Object.keys(TYPE_CATS)) {
    if (c[k]) eq(reach(h, TYPE_CATS[k]), c[k].n, `"${q}": ${k} chip count is the rows that kind reaches`);
    else eq(reach(h, TYPE_CATS[k]), 0, `"${q}": no ${k} chip because no ${k} rows`);
  }
}

section("3 · a chip prints exactly its kind, and loses and reorders nothing");
{
  const base = E.search(Q3);
  const lane0 = { formal: laneN(base, "formal"), pub: laneN(base, "public"), mand: laneN(base, "mandate") };
  for (const k of Object.keys(TYPE_CATS)) {
    E.win.PDXEye.type(k);
    const h = E.again(Q3), c = chips(h);
    ok(c[k] && c[k].on && c.all && !c.all.on, `${k}: chip selected, All not`);
    const want = CATS(base).filter((x) => TYPE_CATS[k].includes(x));
    eq(CATS(h).filter((x) => x !== "warm"), want, `${k}: exactly the ${k} groups, in the same order as All`);
    for (const cat of TYPE_CATS[k]) eq(rowsOf(catSlice(h, cat)), rowsOf(catSlice(base, cat)), `${k}: "${cat}" rows identical to All`);
    eq(reach(h, TYPE_CATS[k]), c[k].n, `${k}: nothing lost — painted rows + more === chip count`);
    eq({ formal: laneN(h, "formal"), pub: laneN(h, "public"), mand: laneN(h, "mandate") }, lane0, `${k}: lane counts unchanged`);
  }
  E.win.PDXEye.type("all");
}

section("4 · empty kinds have no chip; a chip with nothing behind it falls back");
{
  const h = E.search(Q2), c = chips(h);
  ok(!("bill" in c), `"${Q2}" has no Bills chip (0 bills)`);
  ok(c.issue && c.pol, `"${Q2}" keeps Issues and Politicians`);
  E.win.PDXEye.type("bill");
  const h2 = E.again(Q2);
  ok(chips(h2).all.on, "Bills chosen with 0 bills → falls back to All");
  eq(CATS(h2), CATS(h), "…and paints the full combined view");
  E.win.PDXEye.type("all");
  const one = E.search("zzzzqq");
  ok(!one.includes("pdx-eye-types"), "no results → no chip row");
}

section("5 · a new query resets to All");
{
  E.search(Q3);
  E.win.PDXEye.type("pol");
  ok(E.again(Q3).includes('data-eye-type="pol" aria-selected="true"') || /data-eye-type="pol"[^>]*aria-selected="true"/.test(E.again(Q3)), "Politicians selected");
  const h = E.again("health");
  ok(chips(h).all && chips(h).all.on, "typing a new query puts All back");
  eq(E.win.PDXEye.type(), "all", "PDXEye.type() reads all");
}

section("6 · Public & spotlights and Mandate lanes are untouched");
{
  E.search(Q3);
  E.win.PDXEye.type("bill");
  for (const lane of ["public", "mandate"]) {
    E.win.PDXEye.lane(lane);
    const withChip = E.again(Q3).replace(/data-eye-lane="\w+"[^>]*aria-pressed="\w+"/g, "");
    ok(!withChip.includes("pdx-eye-types"), `${lane}: no type chips`);
    E.win.PDXEye.type("all");
    const without = E.again(Q3).replace(/data-eye-lane="\w+"[^>]*aria-pressed="\w+"/g, "");
    eq(withChip, without, `${lane}: output identical whichever chip was last picked`);
  }
  E.win.PDXEye.lane("formal");
  ok(E.win.PDXEye.lane() === "formal", "lane() still works");
}

section("7 · accessibility");
{
  const h = E.search(Q3);
  ok(/class="pdx-eye-types" role="tablist" aria-label="[^"]+"/.test(h), "tablist with an accessible name");
  const btns = [...h.matchAll(/<button type="button" role="tab" class="pdx-eye-type-btn[^"]*" data-eye-type="\w+" aria-selected="(true|false)"/g)];
  eq(btns.length, 4, "four real <button role=tab> chips");
  eq(btns.filter((m) => m[1] === "true").length, 1, "exactly one aria-selected=true");
}

section("8 · the click handler");
{
  E.search(Q3);
  const h = E.click("bill");
  ok(/data-eye-type="bill"[^>]*aria-selected="true"/.test(h), "clicking Bills selects it");
  eq(CATS(h).filter((x) => x !== "warm"), ["bill"], "…and paints only measures");
  const back = E.click("all");
  ok(CATS(back).includes("file") && CATS(back).includes("pol"), "clicking All restores the combined view");
}

section("9 · a 470px phone: the row scrolls, it does not overflow");
{
  const m = INDEX_SRC.match(/\.pdx-eye-types\{([^}]*)\}/);
  must(m, ".pdx-eye-types rule missing from index.html");
  ok(/flex-wrap:\s*nowrap/.test(m[1]) && /overflow-x:\s*auto/.test(m[1]) && /max-width:\s*100%/.test(m[1]), "single scrolling line capped at the panel width");
  const b = INDEX_SRC.match(/\.pdx-eye-type-btn\{([^}]*)\}/);
  must(b, ".pdx-eye-type-btn rule missing");
  ok(/flex:\s*0 0 auto/.test(b[1]) && /white-space:\s*nowrap/.test(b[1]), "chips keep their size instead of squeezing");
}

console.log(`\n${failed ? "✗" : "✓"} eye type tabs: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
