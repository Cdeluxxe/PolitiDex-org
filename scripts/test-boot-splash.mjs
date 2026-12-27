#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-boot-splash.mjs — the boot mark waits, washes red, white and blue like ink, and leaves
// ─────────────────────────────────────────────────────────────────────────────
// The splash is a display-only boot mark. It must never flash on a fast load,
// never trap the page, never lock the body, never invent a color, and never
// hide "Reading the record…" or an error state. The three colors are the
// site's existing red, white and blue, flowing through the mark as soft
// ink-like blobs rather than a straight wipe. The mark is the existing
// header asset.
//
//   node scripts/test-boot-splash.mjs
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");

let passed = 0;
const failures = [];
const ok = (cond, msg) => { if (cond) passed++; else failures.push(msg); };
const must = (cond, msg) => {
  if (cond) { passed++; return; }
  console.error(`\n✗ boot-splash: STALE HARNESS — ${msg}\n`);
  process.exit(2);
};
const section = (t) => console.log("   ── " + t);

const JS = read("boot-splash.js");
const COLORS_SRC = read("issue-colors.js");
const SHELLS = ["index.html", "person.html", "issue.html", "bill.html"];

function extractSnippet(html) {
  const start = html.indexOf("<!--pdx:boot-splash-->");
  const end = html.indexOf("<!--/pdx:boot-splash-->");
  if (start === -1 || end === -1 || end <= start) return null;
  return html.slice(start, end + "<!--/pdx:boot-splash-->".length);
}
function extractScript(snippet) {
  const m = snippet && snippet.match(/<script>\n([\s\S]*)\n  <\/script>/);
  return m ? m[1] + "\n" : null;
}

// ── 1. The four shells carry the same inline copy of boot-splash.js ─────────
section("identical inline copy on the four shells");
const fileJs = JS.endsWith("\n") ? JS : JS + "\n";
must(fileJs.includes("(function ()"), "boot-splash.js is missing its IIFE");
const snippets = {};
for (const name of SHELLS) {
  const html = read(name);
  const snip = extractSnippet(html);
  ok(!!snip, `${name} carries the <!--pdx:boot-splash--> block`);
  const script = extractScript(snip);
  ok(!!script, `${name} wraps boot-splash.js in a <script>`);
  ok(script === fileJs, `${name}'s inline script matches boot-splash.js byte-for-byte`);
  snippets[name] = snip;
}
ok(new Set(SHELLS.map((n) => snippets[n])).size === 1,
  "the four shells do not carry identical splash blocks");

// ── 2. Colors are the site's existing red, white and blue ───────────────────
section("red, white and blue, from the existing brand trio");
const BRAND = ["#c0152a", "#ffffff", "#3b82f6"];
const splashColors = [...JS.matchAll(/'(#[0-9A-Fa-f]{6})'/g)].map((m) => m[1]);
ok(splashColors[0] === BRAND[0] && splashColors.slice(0, 3).join() === BRAND.join(),
  "boot-splash.js COLORS is not the brand red, white and blue, in order: " +
  `splash=${splashColors.slice(0, 3).join(" ")} brand=${BRAND.join(" ")}`);
ok(splashColors.filter((c) => c !== "#0a0f1e").every((c) => BRAND.includes(c)),
  "boot-splash.js introduces a hex that is not the brand trio or the site navy");
ok(/var BG = '#0a0f1e'/.test(JS) && COLORS_SRC.includes("var DARK_BG = '#0a0f1e'"),
  "the splash background is not the site navy from issue-colors.js DARK_BG");
const academy = read("academy.html");
const appCss = read("app.css");
ok(academy.includes("#c0152a") && academy.includes("#3b82f6") && /#fff(?:fff)?/.test(academy),
  "the red/white/blue trio is not already used together on the academy page");
ok(appCss.includes("#c0152a") && appCss.includes("#ffffff") && appCss.includes("#3b82f6"),
  "the red/white/blue trio is not already used together in app.css");
ok(JS.includes("radial-gradient") && JS.includes("pdx-boot-ink") && JS.includes("translate("),
  "the color change is not an ink-like flow of soft radial blobs");
ok(/var CYCLE = 3\.3/.test(JS) && /var COLS = 6/.test(JS),
  "the color cycle is not 3.3s or the flag ripple is not 6 columns");
ok(/pdx-boot-truth\{[^}]*opacity:1;transform:none/.test(JS),
  "the TRUTH label is not pinned steady with opacity:1 and transform:none");
ok(JS.includes("pdx-boot-ripple") && JS.includes("pdx-boot-col") && JS.includes("clip-path"),
  "the splash is missing the per-column flag ripple");
ok(JS.includes("translateY(-16%)") && JS.includes("pdx-boot-sheen"),
  "the flag ripple is too subtle or is missing the traveling sheen");
// Path must visit the P, the tight gold columns, the D, the X, then the blue bars —
// not flood in from a corner.
ok(JS.includes("[22, 40, 0.32, 0]") && JS.includes("[36, 68, 0.34, 0.32]") &&
   JS.includes("[52, 50, 0.42, 0.50]") && JS.includes("[80, 54, 0.45, 0.72]") &&
   JS.includes("[62, 80, 0.40, 0.91]"),
  "the ink path no longer traces the P, D, X and the packed columns");
ok(!/feTurbulence|feDisplacementMap|filter:\s*blur\(/.test(JS),
  "the splash uses an SVG or CSS blur filter, which is heavier than the blob fallback");

// ── 3. Existing mark, existing timers, no new route, no sw bump ─────────────
section("existing mark, timers, no new route, no sw bump");
ok(JS.includes("/assets/pdx-mark-header.png"),
  "the splash does not use the existing /assets/pdx-mark-header.png mark");
ok(/var DELAY = 300/.test(JS), "DELAY is not 300ms");
ok(/var LIMIT = 8000/.test(JS), "LIMIT is not 8000ms");
ok(/prefers-reduced-motion:\s*reduce/.test(JS),
  "the splash does not consult prefers-reduced-motion");
ok(/pointer-events:\s*none/.test(JS), "the overlay can capture taps");
ok(!/document\.(body|documentElement)\.style\.(overflow|position)/.test(JS),
  "the splash writes overflow or position onto html or body");
// overflow:hidden is allowed only on the visually-hidden status text.
const overflowHits = [...JS.matchAll(/overflow:\s*hidden/g)];
ok(overflowHits.length === 1 && JS.includes("pdx-boot-sr") &&
   /pdx-boot-sr\{[^}]*overflow:\s*hidden/.test(JS),
  "overflow:hidden appears somewhere other than the visually-hidden status text");
ok(!/from = "\/boot/.test(read("netlify.toml")),
  "a new /boot route was added; the splash must not invent a route");
{
  const swDiff = execFileSync("git", ["diff", "--", "sw.js"], { cwd: ROOT, encoding: "utf8" });
  ok(!swDiff.trim(), "sw.js was modified — this pass must not bump the service worker");
}

// ── 4. pdx-stability.js stays the first script FILE on the three shells ─────
section("pdx-stability.js remains the first script FILE");
for (const name of ["index.html", "person.html", "issue.html"]) {
  const html = read(name);
  const headEnd = html.search(/<\/head\s*>/i);
  const afterHead = headEnd === -1 ? html : html.slice(headEnd);
  const bodyStart = afterHead.search(/<body\b[^>]*>/i);
  const body = bodyStart === -1 ? "" : afterHead.slice(afterHead.indexOf(">", bodyStart) + 1);
  const srcs = [...body.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)/g)].map((m) => m[1]);
  ok(srcs[0] === "/pdx-stability.js",
    `${name}'s first script FILE is ${srcs[0]}, not /pdx-stability.js`);
}

// ── 5. The splash does not wrap or swallow the issue-file busy state ────────
section("does not hide Reading the record… or bill/person pending copy");
const issueFile = read("issue-file.js");
ok(issueFile.includes("Reading the record on this key"),
  "issue-file.js no longer carries the 'Reading the record on this key…' busy copy");
ok(!/(?:textContent|innerHTML)\s*=\s*['"`][^'"`]*Reading the record/.test(JS),
  "the splash rewrites or swallows the 'Reading the record…' copy");
ok(!/getElementById\(['"]pdx-issue|querySelector\([^)]*Reading/.test(JS),
  "the splash reaches into the issue file or searches for the busy state");
const bill = read("bill.html");
ok(bill.includes("data-pdx-bill-pending") && bill.includes("<!--pdx:bill-doc-->"),
  "bill.html lost its pending seam — the splash must not disturb pdx:bill-doc");
const splashInBill = bill.indexOf("<!--pdx:boot-splash-->");
const seamInBill = bill.indexOf("<!--pdx:bill-doc-->");
ok(splashInBill !== -1 && seamInBill !== -1 && splashInBill < seamInBill,
  "on bill.html the splash block must sit before the bill-doc seam, not inside it");

// ── 6. Behaviour: delay, fade, safety timeout, reduced motion, no body lock ─
section("runtime: no flash, fade on ready, 8s safety, reduced motion");

function makeDom(opts = {}) {
  const reduced = !!opts.reduced;
  const search = opts.search || "";
  const readyState = opts.readyState || "loading";
  const timers = [];
  const rafs = [];
  let now = 0;
  let id = 1;
  const nodesById = new Map();
  const bodyChildren = [];
  const headChildren = [];

  function record(el) {
    if (el.id) nodesById.set(el.id, el);
    return el;
  }

  function el(tag) {
    const node = {
      tagName: String(tag).toUpperCase(),
      _id: "",
      className: "",
      src: "",
      alt: "",
      width: 0,
      height: 0,
      decoding: "",
      textContent: "",
      parentNode: null,
      children: [],
      attrs: {},
      classList: {
        _n: null,
        add(c) { const n = this._n; n.className = (n.className + " " + c).trim(); },
        remove(c) { const n = this._n; n.className = n.className.split(/\s+/).filter((x) => x && x !== c).join(" "); },
        contains(c) { return this._n.className.split(/\s+/).includes(c); },
      },
      setAttribute(k, v) {
        this.attrs[k] = String(v);
        if (k === "id") this.id = v;
      },
      getAttribute(k) { return k === "id" ? this.id : this.attrs[k]; },
      appendChild(child) { child.parentNode = this; this.children.push(child); if (this === body) bodyChildren.push(child); if (this === head) headChildren.push(child); return child; },
      removeChild(child) {
        this.children = this.children.filter((c) => c !== child);
        child.parentNode = null;
        if (child.id) nodesById.delete(child.id);
        if (this === body) {
          const i = bodyChildren.indexOf(child);
          if (i >= 0) bodyChildren.splice(i, 1);
        }
        if (this === head) {
          const i = headChildren.indexOf(child);
          if (i >= 0) headChildren.splice(i, 1);
        }
        return child;
      },
      addEventListener() {},
    };
    node.classList._n = node;
    Object.defineProperty(node, "id", {
      get() { return this._id; },
      set(v) {
        if (this._id) nodesById.delete(this._id);
        this._id = String(v || "");
        this.attrs.id = this._id;
        if (this._id) nodesById.set(this._id, this);
      },
      enumerable: true,
    });
    return record(node);
  }

  const head = el("head");
  const body = el("body");
  const documentElement = el("html");
  body.style = {};
  documentElement.style = {};

  const docListeners = {};
  const winListeners = {};

  const document = {
    body,
    head,
    documentElement,
    readyState,
    getElementById(id) { return nodesById.get(id) || null; },
    createElement(tag) { return el(tag); },
    addEventListener(type, fn, _opts) {
      (docListeners[type] || (docListeners[type] = [])).push(fn);
    },
  };

  const windowObj = {
    PDXBoot: undefined,
    PDXPerf: { marks: {}, mark(name) { if (this.marks[name] === undefined) this.marks[name] = now; } },
    location: { search, pathname: "/", href: "https://politidex.fyi/" + search },
    matchMedia(q) { return { matches: reduced && /prefers-reduced-motion:\s*reduce/.test(q) }; },
    requestAnimationFrame(fn) { const t = id++; rafs.push({ id: t, fn, at: now + 16 }); return t; },
    setTimeout(fn, ms) { const t = id++; timers.push({ id: t, fn, at: now + (ms || 0), kind: "t" }); return t; },
    clearTimeout(t) { const i = timers.findIndex((x) => x.id === t); if (i >= 0) timers.splice(i, 1); },
    addEventListener(type, fn) { (winListeners[type] || (winListeners[type] = [])).push(fn); },
    document,
  };
  windowObj.window = windowObj;

  function flushTo(ms) {
    const target = ms;
    let guard = 0;
    while (guard++ < 400) {
      const events = [];
      for (const x of rafs) if (x.at <= target) events.push({ kind: "r", at: x.at, ref: x });
      for (const x of timers) if (x.at <= target) events.push({ kind: "t", at: x.at, ref: x });
      if (!events.length) break;
      events.sort((a, b) => a.at - b.at || (a.kind === "r" ? -1 : 1));
      const ev = events[0];
      now = ev.at;
      if (ev.kind === "t") {
        const i = timers.indexOf(ev.ref);
        if (i >= 0) timers.splice(i, 1);
        ev.ref.fn();
      } else {
        const i = rafs.indexOf(ev.ref);
        if (i >= 0) rafs.splice(i, 1);
        ev.ref.fn();
      }
    }
    now = Math.max(now, target);
  }

  function fireReady() {
    document.readyState = "interactive";
    for (const fn of (docListeners.DOMContentLoaded || [])) fn();
  }

  return { windowObj, document, body, flushTo, fireReady, bodyChildren, headChildren, get now() { return now; } };
}

function boot(opts) {
  const env = makeDom(opts);
  const ctx = vm.createContext(env.windowObj);
  vm.runInContext(JS, ctx, { filename: "boot-splash.js" });
  return { env, ctx, PDXBoot: env.windowObj.PDXBoot };
}

{
  const { env, PDXBoot } = boot();
  ok(!!PDXBoot && typeof PDXBoot.ready === "function", "PDXBoot.ready is published");
  ok(Array.isArray(PDXBoot.colors) && PDXBoot.colors.join() === BRAND.join(),
    "PDXBoot.colors is not the brand red, white and blue");
  env.flushTo(299);
  ok(!env.document.getElementById("pdx-boot-splash"),
    "the splash painted before 300ms — that is a flash on a fast load");
  env.flushTo(300);
  const el = env.document.getElementById("pdx-boot-splash");
  ok(!!el, "the splash did not appear at 300ms on a still-loading page");
  env.flushTo(332);
  ok(el && el.classList.contains("is-on"), "the splash did not take the is-on class after two frames");
  ok(el && el.attrs["role"] === "status", "the splash is not a polite status region");
  const css = env.document.getElementById("pdx-boot-splash-css");
  ok(!!css && /pointer-events:\s*none/.test(css.textContent),
    "injected CSS is missing pointer-events: none");
  ok(!!css && /pdx-boot-ink-w/.test(css.textContent) && /pdx-boot-ink-b/.test(css.textContent) &&
     /pdx-boot-ink-r/.test(css.textContent) && /pdx-boot-ripple/.test(css.textContent),
    "injected CSS is missing the ink layers or the flag ripple");
  ok(!!css && /radial-gradient\(ellipse/.test(css.textContent) &&
     /@keyframes pdx-boot-ink-w/.test(css.textContent) &&
     /transform:translate\(/.test(css.textContent),
    "injected CSS is missing the soft ink-blob motion");
  ok(!!css && /pdx-boot-fill 3\.3s/.test(css.textContent) &&
     /pdx-boot-ink-w 3\.3s/.test(css.textContent) &&
     /pdx-boot-ink-b 3\.3s/.test(css.textContent) &&
     /pdx-boot-ink-r 3\.3s/.test(css.textContent) &&
     !/pdx-boot-(?:fill|ink-[wbr]) (?:6s|3s)/.test(css.textContent),
    "the color cycle is not the 3.3s timing");
  ok(!!css && /@keyframes pdx-boot-ripple/.test(css.textContent) &&
     /translateY\(-16%\)/.test(css.textContent) &&
     /clip-path:inset/.test(css.textContent) &&
     /@keyframes pdx-boot-sheen/.test(css.textContent),
    "injected CSS is missing the visible per-column flag ripple or sheen");
  ok(!!css && !/@keyframes pdx-boot-colors/.test(css.textContent) &&
     !/@keyframes pdx-boot-wave/.test(css.textContent),
    "the color motion still uses the old wipe or the too-subtle wrapper wave");
  for (const c of BRAND) {
    ok(css && css.textContent.includes(c), `injected CSS is missing brand color ${c}`);
  }
  const markKids = el && el.children.find((c) => c.className === "pdx-boot-mark");
  const cols = (markKids && markKids.children.filter((c) => c.className === "pdx-boot-col")) || [];
  ok(cols.length === 6, `the animated mark has ${cols.length} ripple columns, not 6`);
  ok(cols.every((col, i) => col.attrs["data-c"] === String(i)),
    "the ripple columns are missing data-c clip indexes");
  ok(cols.every((col) => ["w", "b", "r"].every((k) =>
      col.children.some((c) => String(c.className).includes("pdx-boot-ink-" + k)))),
    "each ripple column is missing the three ink blob layers");
  ok(!!css && css.textContent.includes("/assets/pdx-mark-header.png"),
    "injected CSS does not mask with the existing header mark");
  ok(!env.body.style.overflow && !env.document.documentElement.style.overflow,
    "showing the splash set overflow on html or body");
  // Ready at first paint: DOMContentLoaded + two frames fades it out.
  env.fireReady();
  env.flushTo(env.now + 64);
  ok(el && el.classList.contains("is-off"), "ready() did not fade the splash out");
  env.flushTo(env.now + 400);
  ok(!env.document.getElementById("pdx-boot-splash"),
    "the splash node was not removed after the fade");
  ok(!env.document.getElementById("pdx-boot-splash-css"),
    "the injected stylesheet was left behind after the fade");
}

{
  // A page that is already parsed never flashes a splash.
  const { env } = boot({ readyState: "complete" });
  env.flushTo(400);
  ok(!env.document.getElementById("pdx-boot-splash"),
    "a document that was already complete still painted the splash");
}

{
  // Safety timeout: if ready never fires, the splash is gone at 8s.
  const { env } = boot();
  env.flushTo(300);
  ok(!!env.document.getElementById("pdx-boot-splash"), "safety setup: splash should be up at 300ms");
  env.flushTo(8000);
  env.flushTo(env.now + 400);
  ok(!env.document.getElementById("pdx-boot-splash"),
    "the 8s safety timeout left the splash on the page — a hung Firestore read would trap the reader");
}

{
  // prefers-reduced-motion: still red-white-blue wash on the real mark, no motion.
  const { env } = boot({ reduced: true });
  env.flushTo(332);
  const el = env.document.getElementById("pdx-boot-splash");
  ok(!!el, "reduced-motion did not show the static mark");
  const mark = el && el.children.find((c) => c.className === "pdx-boot-mark");
  ok(!!mark && mark.tagName === "SPAN",
    "reduced-motion did not use the masked mark for the still wash");
  ok(el && !el.children.some((c) => c.tagName === "IMG"),
    "reduced-motion still used a static img instead of the still wash");
  ok(mark && !mark.children.some((c) => String(c.className).includes("pdx-boot-ink")) &&
     !mark.children.some((c) => String(c.className).includes("pdx-boot-col")),
    "reduced-motion still built the animated ink or ripple columns");
  const css = env.document.getElementById("pdx-boot-splash-css");
  ok(css && /linear-gradient\(125deg/.test(css.textContent) &&
     css.textContent.includes("/assets/pdx-mark-header.png"),
    "reduced-motion is missing the still red-white-blue wash on the header mark");
  ok(css && !/animation:/.test(css.textContent) && !/pdx-boot-ink-w/.test(css.textContent) &&
     !/pdx-boot-ripple/.test(css.textContent) && !/pdx-boot-sheen/.test(css.textContent),
    "reduced-motion still attached the ink motion, ripple or sheen");
  for (const c of BRAND) {
    ok(css && css.textContent.includes(c), `reduced-motion CSS is missing brand color ${c}`);
  }
}

{
  // Demo mode (?pdx-boot=1) shows immediately and is still killed by the 8s cap.
  const { env, PDXBoot } = boot({ search: "?pdx-boot=1" });
  env.flushTo(0);
  ok(!!env.document.getElementById("pdx-boot-splash"),
    "demo mode did not show the splash immediately");
  env.fireReady();
  env.flushTo(env.now + 64);
  ok(!!env.document.getElementById("pdx-boot-splash"),
    "demo mode dismissed on DOMContentLoaded, so it cannot be captured");
  ok(typeof PDXBoot.ready === "function", "demo mode still exposes ready()");
}

if (failures.length) {
  console.error("\n✗ boot-splash: " + failures.length + " failed:\n  - " + failures.join("\n  - ") + "\n");
  process.exit(1);
}
console.log(`\n✓ boot-splash: all ${passed} assertions passed — the mark waits 300ms, washes red, white and blue like ink in water, and always leaves\n`);
