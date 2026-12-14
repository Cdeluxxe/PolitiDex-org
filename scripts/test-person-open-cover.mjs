#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-person-open-cover.mjs — opening a person from inside the app shows the
// PDX boot mark, not the plain-text preview or the menu being left
// ─────────────────────────────────────────────────────────────────────────────
// A card or search result goes to /p/<pid>. Until the profile header is drawn
// the reader used to see the edge's plain-text preview (name, bio, "Formal
// record" rows) with the old page's menu behind it. Now boot-splash.js's one
// mark covers that gap: PDXBoot.cover() raises it at once (no 300ms wait),
// person-file.js calls it before each navigation, person.html shows it from its
// first paint, and the profile's first header paint lets it go. The preview text
// stays in the HTML for crawlers and no-JS readers. Display only.
//
//   node scripts/test-person-open-cover.mjs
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

const JS = read("boot-splash.js");
const PF = read("person-file.js");
const FULL = read("profiles-full.js");
const PERSON = read("person.html");

// ── 1. One mark, one copy ───────────────────────────────────────────────────
section("the cover reuses the one splash (no fifth copy)");
ok(/function cover\(\)/.test(JS) && /cover: cover/.test(JS), "boot-splash.js does not expose PDXBoot.cover");
ok(/killT = setTimeout\(ready, HOLD\)/.test(JS) && /var HOLD = 3500/.test(JS), "cover is not capped at HOLD (3.5s)");
ok(/pageshow/.test(JS) && /e\.persisted\) ready\(\)/.test(JS), "a bfcache restore does not clear the mark");
ok(/prefers-reduced-motion:\s*reduce/.test(JS), "the cover does not respect prefers-reduced-motion");
for (const f of ["person-file.js", "profiles-full.js", "app.css"]) {
  ok(!/pdx-boot-splash\{|pdx-boot-col|pdx-boot-ink/.test(read(f)), f + " carries its own splash markup or CSS");
}
ok(!/pdx-boot-splash/.test(PF.replace(/\/\/.*$/gm, "")), "person-file.js builds splash markup instead of calling PDXBoot");

// ── 2. Every in-app way into a person raises it ─────────────────────────────
section("every navigation to /p/ covers the page first");
const fnBody = (name) => {
  const i = PF.indexOf("  function " + name + "(");
  const j = PF.indexOf("\n  }\n", i);
  return PF.slice(i, j);
};
for (const n of ["goToPerson", "goToCard", "hopToPerson"]) {
  const b = fnBody(n);
  const c = b.indexOf("coverNav()");
  const a = b.search(/location\.(assign|replace)\(/);
  ok(c > -1 && a > -1 && c < a, n + " does not call coverNav() before it navigates");
}
ok(/function coverNav\(\) \{\s*try \{ if \(window\.PDXBoot && fn\(window\.PDXBoot\.cover\)\) window\.PDXBoot\.cover\(\); \} catch \(e\) \{\}/.test(PF),
  "coverNav is not a guarded call into PDXBoot.cover");
// The in-place open (a person file hopping to another, or a modal fallback).
const shell = FULL.slice(FULL.indexOf("window._pdxOpenFullModalShell = function"), FULL.indexOf("window._pdxShowModalError = function"));
ok(/PDXBoot\.cover\(\)/.test(shell), "the profile loading shell does not raise the boot mark");
ok(shell.indexOf("PDXBoot.cover()") > shell.indexOf("crawl.style.display !== 'none') return;"),
  "the shell covers before the arrival-header check, which would double up on person.html");
ok(/window\._pdxGuideMount\([^\n]*\n\s*try \{ if \(window\.PDXBoot[^\n]*PDXBoot\.ready\(\)/.test(FULL),
  "the first header paint no longer lets the mark go");
const err = FULL.slice(FULL.indexOf("window._pdxShowModalError = function"), FULL.indexOf("window._pdxShowModalError = function") + 400);
ok(/PDXBoot\.ready\(\)/.test(err), "the error state can sit under the boot mark");

// ── 3. The plain preview stays in the HTML ──────────────────────────────────
section("crawler preview text stays; the mark only covers it");
ok(/data-pdx-boot-hold/.test(PERSON.split("\n")[1] || ""), "person.html lost data-pdx-boot-hold");
ok(!/#pdx-crawl-person\s*\{[^}]*display:\s*none/.test(PERSON) && !/#pdx-crawl-person\s*\{[^}]*visibility:\s*hidden/.test(PERSON),
  "the crawl header is hidden in static CSS, so crawlers and no-JS readers lose it");
ok(/holdShell/.test(JS) && /if \(holdShell\) show\(true\)/.test(JS), "a holding shell does not show the mark at once");

// ── 4. Runtime: a fake page ─────────────────────────────────────────────────
section("runtime: at once, capped, never stacked, reduced motion, fails open");
function makeEnv({ reduced = false, hold = false, bodyless = false } = {}) {
  const timers = []; let id = 1, now = 0; const byId = new Map();
  const mk = (tag) => {
    const n = { tagName: tag, className: "", children: [], parentNode: null, attrs: {}, textContent: "",
      classList: { _n: null, add(c) { if (!this._n.className.split(/\s+/).includes(c)) this._n.className = (this._n.className + " " + c).trim(); },
        remove(c) { this._n.className = this._n.className.split(/\s+/).filter((x) => x && x !== c).join(" "); },
        contains(c) { return this._n.className.split(/\s+/).includes(c); } },
      setAttribute(k, v) { this.attrs[k] = String(v); if (k === "id") { this._id = String(v); byId.set(String(v), this); } },
      getAttribute(k) { return this.attrs[k]; },
      appendChild(c) { c.parentNode = this; this.children.push(c); return c; },
      removeChild(c) { this.children = this.children.filter((x) => x !== c); c.parentNode = null; if (c._id) byId.delete(c._id); return c; },
      addEventListener() {}, hasAttribute(k) { return k === "data-pdx-boot-hold" && hold; } };
    n.classList._n = n;
    Object.defineProperty(n, "id", { get() { return this._id || ""; }, set(v) { this._id = String(v); byId.set(this._id, this); } });
    return n;
  };
  const head = mk("head"), body = mk("body"), html = mk("html");
  const doc = { body: bodyless ? null : body, head, documentElement: html, readyState: "loading",
    getElementById: (i) => byId.get(i) || null, createElement: mk, addEventListener() {} };
  const win = { document: doc, location: { search: "", pathname: "/p/x" },
    matchMedia: (q) => ({ matches: reduced && /reduce/.test(q) }),
    requestAnimationFrame: (f) => { timers.push({ id: id++, fn: f, at: now + 16 }); },
    setTimeout: (f, ms) => { const t = id++; timers.push({ id: t, fn: f, at: now + (ms || 0) }); return t; },
    clearTimeout: (t) => { const i = timers.findIndex((x) => x.id === t); if (i >= 0) timers.splice(i, 1); },
    addEventListener() {} };
  win.window = win;
  vm.runInContext(JS, vm.createContext(win));
  const flush = (to) => { for (let g = 0; g < 300; g++) { const due = timers.filter((x) => x.at <= to).sort((a, b) => a.at - b.at)[0]; if (!due) break; timers.splice(timers.indexOf(due), 1); now = due.at; due.fn(); } now = to; };
  return { win, doc, flush, splash: () => doc.getElementById("pdx-boot-splash") };
}
{
  const e = makeEnv();
  ok(!e.splash(), "a normal shell shows the mark before it is asked to");
  e.flush(1); // a fast cold load: nothing yet
  ok(e.win.PDXBoot.cover() === true, "cover() did not report the mark up");
  const s = e.splash();
  ok(!!s && s.classList.contains("is-on") && s.classList.contains("is-cover"), "cover() is not opaque and above the menu on its first paint");
  ok(s.children[0].children.length === 6, "the animated mark did not build its six columns");
  e.win.PDXBoot.cover();
  ok(e.splash() === s, "a second cover() stacked another mark");
  e.flush(3400);
  ok(!!e.splash() && !e.splash().classList.contains("is-off"), "the cover left before its cap");
  e.flush(3700);
  ok(!e.splash() || e.splash().classList.contains("is-off"), "the cover is still up after ~3.5s (it must fail open)");
  e.flush(4200);
  ok(!e.splash(), "the cover never came down");
  e.win.PDXBoot.cover();
  ok(!!e.splash(), "cover() cannot be raised again after a first one");
  e.win.PDXBoot.ready();
  ok(e.splash().classList.contains("is-off"), "ready() does not fade a cover out");
}
{
  const e = makeEnv({ reduced: true });
  e.win.PDXBoot.cover();
  const s = e.splash();
  ok(!!s && s.children[0].children.length === 0, "reduced motion still builds the animated columns");
}
{
  const e = makeEnv({ hold: true });
  ok(!!e.splash() && e.splash().classList.contains("is-on"), "person.html does not show the mark from its first paint");
  e.flush(3700);
  e.flush(4200);
  ok(!e.splash(), "person.html's mark outlasted its 3.5s hold");
}
{
  const e = makeEnv({ bodyless: true });
  ok(e.win.PDXBoot.cover() === false, "cover() threw or lied when there is no body");
}

if (failures.length) {
  console.error("\n✗ person-open-cover: " + failures.length + " failure(s), " + passed + " passed");
  for (const f of failures) console.error("   · " + f);
  process.exit(1);
}
console.log("\n✓ person-open-cover: all " + passed + " assertions passed — the mark covers the gap between a tap and the profile header");
