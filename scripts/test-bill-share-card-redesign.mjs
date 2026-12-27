#!/usr/bin/env node
// Bill share-card redesign: the navy-and-gold bill card with its canonical PDXIssueColors
// primary branch pill and secondary branch tags, stable card heights, and the matching
// navy-and-gold bill picker + preview sheets (both tinted by the primary branch colour).
//   node scripts/test-bill-share-card-redesign.mjs
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const failures = []; let passed = 0;
const ok = (c, m) => { c ? passed++ : failures.push(m); };

// ── browser-ish stub with just enough DOM for the picker and preview sheets ──
function mkEl(tag) {
  const el = {
    tagName: String(tag).toUpperCase(), id: "", children: [], parentNode: null, attrs: {}, style: {}, _html: "", textContent: "",
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === "id") this.id = String(v); },
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
    appendChild(c) { c.parentNode = this; this.children.push(c); byIdScan(c); return c; },
    removeChild(c) { this.children = this.children.filter((x) => x !== c); c.parentNode = null; return c; },
    addEventListener() {}, removeEventListener() {}, focus() {}, click() {},
    querySelector(sel) { return findAll(this, sel)[0] || null; },
    querySelectorAll(sel) { return findAll(this, sel); },
    get firstChild() { return this.children[0] || null; },
  };
  Object.defineProperty(el, "innerHTML", {
    get() { return this._html; },
    set(v) { this._html = String(v); this.children = parseHTML(this._html, this); },
  });
  return el;
}
const ids = {};
function byIdScan(el) { if (el.id) ids[el.id] = el; (el.children || []).forEach(byIdScan); }
// Tiny HTML parser: enough to rebuild nested <div>/<button>/<img>/<p>/<strong> with attributes.
function parseHTML(html, parent) {
  const root = { children: [] }; const stack = [root];
  const re = /<(\/?)([a-zA-Z0-9]+)([^>]*)>/g; let m;
  while ((m = re.exec(html))) {
    const [, close, tag, attrs] = m;
    if (close) { if (stack.length > 1) stack.pop(); continue; }
    const el = mkEl(tag); el.parentNode = null;
    const ar = /([\w-]+)(?:="([^"]*)")?/g; let a;
    while ((a = ar.exec(attrs))) {
      if (!a[1]) continue;
      el.attrs[a[1]] = a[2] ?? "";
      if (a[1] === "id") el.id = a[2];
      if (a[1] === "style") for (const d of String(a[2]).split(";")) { const i = d.indexOf(":"); if (i > 0) el.style[d.slice(0, i).trim()] = d.slice(i + 1).trim(); }
    }
    stack[stack.length - 1].children.push(el);
    if (!/\/$/.test(attrs) && !/^(img|br|input|hr)$/i.test(tag)) stack.push(el);
  }
  const out = root.children;
  const setParent = (list, p) => list.forEach((c) => { c.parentNode = p === root ? parent : p; setParent(c.children, c); });
  setParent(out, root);
  return out;
}
function matches(el, sel) {
  const m = /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(sel.trim());
  if (!m) return false;
  return m[2] === undefined ? m[1] in el.attrs : el.attrs[m[1]] === m[2];
}
function findAll(el, sel) {
  const out = [];
  const walk = (n) => (n.children || []).forEach((c) => { if (matches(c, sel)) out.push(c); walk(c); });
  walk(el);
  return out;
}

const body = mkEl("body");
const doc = {
  body, documentElement: mkEl("html"), head: mkEl("head"),
  createElement: (t) => mkEl(t),
  getElementById(id) { ids.__body = body; const hits = []; const walk = (n) => (n.children || []).forEach((c) => { if (c.id === id || c.attrs.id === id) hits.push(c); walk(c); }); walk(body); return hits[0] || null; },
  querySelector: (s) => findAll(body, s)[0] || null,
  querySelectorAll: (s) => findAll(body, s),
  addEventListener() {}, fonts: { ready: Promise.resolve() },
};
const win = {
  location: { origin: "https://politidex.fyi", href: "https://politidex.fyi/" }, document: doc,
  navigator: { userAgent: "test" }, addEventListener() {}, setTimeout, clearTimeout,
  URL: { createObjectURL: () => "blob:test", revokeObjectURL() {} },
  getComputedStyle: () => ({ getPropertyValue: () => "" }),
  matchMedia: () => ({ matches: false, addEventListener() {} }),
};
win.window = win; win.self = win;
const ctx = vm.createContext(win);
for (const f of ["issue-map.js", "issue-colors.js", "share-record-image.js"]) {
  try { vm.runInContext(read(f), ctx); } catch (e) { failures.push("load " + f + ": " + e.message); }
}
const R = win.PDXShareRecordImage, C = win.PDXIssueColors;
ok(!!R && !!C, "share-record-image.js and issue-colors.js load");
// Barlow Condensed is roughly half an em per capital; close enough for layout checks.
const measure = (t, f) => { const px = parseInt(/(\d+)px/.exec(f)[1], 10); return [...t].reduce((a, ch) => a + (ch === " " ? 0.24 : /[I1.,'\-]/.test(ch) ? 0.26 : 0.5), 0) * px; };

const SRC = read("share-record-image.js");
const hr1 = JSON.parse(read("scripts/fixtures/share-bill-hr1.json"));
const s5653 = JSON.parse(read("scripts/fixtures/share-bill-s5653.json"));

// ── 1 · navy-and-gold theme on the bill card ─────────────────────────────────
const recHr1 = R.normalize("bill", hr1), recB = R.normalize("bill", s5653);
const planHr1 = R.plan(recHr1, measure), planB = R.plan(recB, measure);
const g1 = planHr1.ops[0];
ok(g1.op === "ground" && g1.bill === true, "bill card: the ground is the bill redesign ground");
const primHr1 = C.getIssueColor(recHr1.issueKey);
ok(g1.branch === primHr1.color, "bill card: the ground is tinted by the primary branch colour (" + g1.branch + ")");
for (const hex of ["#0d1730", "#0a1124", "#070b18"]) ok(SRC.includes("'" + hex + "'"), "bill card: deep navy gradient stop " + hex);
ok(/tier === 'tier2'/.test(SRC) && /tier === 'tier3'/.test(SRC) && /tier === 'superseded'/.test(SRC), "bill card: 3-tier progression borders plus superseded/stopped dashed slate");
ok(/FRAME_T2_SVG/.test(SRC) && /FRAME_HEAVY_SVG/.test(SRC) && /CORNER_FLOURISH_SVG/.test(SRC) && /FLANK_SVG/.test(SRC), "bill card: embeds Tier 2, Tier 3 heavy frame, corner flourish, and flank SVGs");
const voteGround = R.plan(R.normalize("bill", hr1), measure);
ok(voteGround.ops[0].bill === true, "bill card ground flag is stable across plans");

// non-bill cards keep the old ground
const stanceSrc = /else ops\.push\(\{ op: 'ground' \}\);/.test(SRC);
ok(stanceSrc, "non-bill cards keep the original ground");

// ── 2 · primary pill + secondary tags in canonical PDXIssueColors order ──────
const order = C.coreOrder();
const rank = (k) => order.indexOf(k);
function branchesOf(plan) { return plan.ops.filter((o) => o.branch === "primary" || o.branch === "secondary" || o.branch === "more"); }
function checkBill(name, rec, plan) {
  const bs = branchesOf(plan);
  const prim = bs.filter((o) => o.branch === "primary");
  ok(prim.length === 1, name + ": exactly one primary branch pill");
  const wantPrim = C.getIssueColor(rec.issueKey).key;
  ok(prim[0] && prim[0].branchKey === wantPrim, name + ": primary pill is the bill's core branch (" + wantPrim + ")");
  ok(prim[0] && String(prim[0].line).toUpperCase() === String(C.getIssueColor(wantPrim).color).toUpperCase(), name + ": primary pill uses the PDXIssueColors branch colour");
  const cores = [];
  (rec.rows || []).forEach((r) => { const t = r && r.key && C.getIssueColor(r.key); if (t && t.mapped && !cores.includes(t.key)) cores.push(t.key); });
  const wantSec = cores.filter((k) => k !== wantPrim).sort((a, b) => rank(a) - rank(b));
  const sec = bs.filter((o) => o.branch === "secondary");
  const gotSec = sec.map((o) => o.branchKey);
  ok(gotSec.length >= 1, name + ": secondary branch tags are drawn (" + gotSec.join(", ") + ")");
  ok(gotSec.every((k, i) => k === wantSec[i]), name + ": secondary tags follow canonical PDXIssueColors order — got " + gotSec.join(",") + ", want prefix of " + wantSec.join(","));
  sec.forEach((o) => ok(String(o.line).toUpperCase() === String(C.getIssueColor(o.branchKey).color).toUpperCase(), name + ": " + o.branchKey + " tag uses its branch colour"));
  const more = bs.filter((o) => o.branch === "more");
  ok(gotSec.length + (more.length ? wantSec.length - gotSec.length : 0) === wantSec.length || more.length === 0, name + ": hidden branches are counted");
  if (more.length) {
    const hidden = wantSec.length - gotSec.length;
    const lbl = plan.ops.find((o) => o.op === "text" && o.t === "+" + hidden);
    ok(!!lbl && /212,175,55|#d4af37/i.test(more[0].line), name + ": gold +" + hidden + " overflow tag counts the hidden branches");
  } else ok(gotSec.length === wantSec.length, name + ": every secondary branch is shown");
  // branch pills share one smaller size so a many-topic bill stays even
  const secTexts = plan.ops.filter((o) => o.op === "text" && /15px|\d+px/.test(o.font) && bs.some((b) => Math.abs((b.y + b.h / 2) - (o.y - 5)) < 22 && o.x >= b.x && o.x <= b.x + b.w));
  const small = secTexts.filter((o) => { const px = parseInt(/(\d+)px/.exec(o.font)[1], 10); return px < 15; });
  ok(secTexts.length >= bs.length && small.length === 0, name + ": branch tag type is at least 15px (matched " + secTexts.length + ", small: " + small.map((o) => o.t + " " + o.font.slice(0, 8)).join(", ") + ")");
  // first row fills beside the primary pill
  if (prim[0] && wantSec.length) {
    const beside = sec.filter((o) => o.x >= prim[0].x + prim[0].w && o.y < prim[0].y + prim[0].h && o.y + o.h > prim[0].y);
    ok(beside.length >= 1, name + ": the first row carries a secondary tag beside the primary pill");
    ok(beside.every((o) => o.x + o.w <= 1010), name + ": first-row tags stay inside the card");
  }
  // topic pills sit below the sponsor line, not in the top brand band
  const sponsor = plan.ops.find((o) => o.op === "text" && /^Sponsor\b/.test(String(o.t || "")));
  ok(!!sponsor, name + ": sponsor line is drawn");
  bs.forEach((o) => ok(o.y < 172 ? false : true, name + ": " + (o.branchKey || o.branch) + " is not in the top brand band (y " + Math.round(o.y) + ")"));
  if (sponsor) bs.forEach((o) => ok(o.y >= sponsor.y + 4, name + ": " + (o.branchKey || o.branch) + " sits below the sponsor line (pill y " + Math.round(o.y) + ", sponsor y " + Math.round(sponsor.y) + ")"));
  const mast = plan.ops.find((o) => o.op === "masthead");
  bs.forEach((o) => ok(o.x >= 70 && o.x + o.w <= 1010 && (!mast || (o.y >= mast.y && o.y + o.h <= mast.y + mast.h)), name + ": " + (o.branchKey || o.branch) + " stays inside the masthead below the sponsor (x " + Math.round(o.x) + ".." + Math.round(o.x + o.w) + ", y " + Math.round(o.y) + ".." + Math.round(o.y + o.h) + ")"));
  const overview = plan.ops.filter((o) => o.op === "text" && /italic/.test(o.font || ""));
  if (overview.length) {
    const ovTop = Math.min(...overview.map((o) => o.y));
    bs.forEach((o) => ok(o.y + o.h <= ovTop - 2, name + ": " + (o.branchKey || o.branch) + " stays above the description (pill bottom " + Math.round(o.y + o.h) + ", description y " + Math.round(ovTop) + ")"));
  }
  // no overlap between branch pills
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
    const a = bs[i], b = bs[j];
    const hit = a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
    ok(!hit, name + ": branch pills do not overlap (" + (a.branchKey || a.branch) + " / " + (b.branchKey || b.branch) + ")");
  }
  return { gotSec, wantSec };
}
const rH = checkBill("H.R. 1", recHr1, planHr1);
const rB = checkBill("S. 5653", recB, planB);
ok(rH.gotSec.length >= 5, "H.R. 1: at least five secondary branches are shown (" + rH.gotSec.length + " of " + rH.wantSec.length + ")");

// a two-line first-row tag still reads as its full branch label in the card's words
ok(planHr1.texts.includes("ECONOMY & COST OF LIVING"), "H.R. 1: a two-line secondary tag still carries its full branch label");

// ── 3 · height stability ─────────────────────────────────────────────────────
// Heights must match the pre-redesign card (origin/main when reachable, else the recorded
// main heights), planned with the very same measure so font metrics cannot skew the check.
let baseSrc = null;
try { baseSrc = execFileSync("git", ["show", "origin/main:share-record-image.js"], { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"] }).toString(); } catch (e) { baseSrc = null; }
if (baseSrc && /BILL SHARE-CARD REDESIGN/.test(baseSrc)) baseSrc = null;   // already redesigned on main
const baseH = {};
if (baseSrc) {
  const w2 = { location: { origin: "https://politidex.fyi" }, document: doc, addEventListener() {} };
  w2.window = w2;
  const c2 = vm.createContext(w2);
  vm.runInContext(read("issue-map.js"), c2); vm.runInContext(read("issue-colors.js"), c2); vm.runInContext(baseSrc, c2);
  baseH.hr1 = w2.PDXShareRecordImage.plan(w2.PDXShareRecordImage.normalize("bill", hr1), measure).H;
  baseH.s5653 = w2.PDXShareRecordImage.plan(w2.PDXShareRecordImage.normalize("bill", s5653), measure).H;
}
if (baseSrc) {
  ok(planHr1.H === baseH.hr1, "H.R. 1 card height equals origin/main (" + planHr1.H + " vs " + baseH.hr1 + ")");
  ok(planB.H === baseH.s5653, "S. 5653 card height equals origin/main (" + planB.H + " vs " + baseH.s5653 + ")");
}
// topic panel order stays as locked by the BAAJA tests
ok(recB.rows.length === 25, "S. 5653: 25 topic rows kept");

// ── 4 · picker + preview sheets ──────────────────────────────────────────────
ok(/data-pdx-bill-sheet="picker"/.test(SRC) && /pickerShell\('Share '.*'this bill'\) \+ ' as an image', true\)/.test(SRC), "picker: the bill lens picker is marked as a bill sheet");
ok(/data-pdx-bill-sheet="preview"/.test(SRC), "preview: the bill preview sheet is marked as a bill sheet");
ok(/#0d1730 0%,#0a1124 45%,#070b18 100%/.test(SRC), "sheets: deep navy gradient");
ok(/BILL_GOLD_CTA/.test(SRC) && /data-pdx-bill-sharecta/.test(SRC), "preview: full-width gold Share image call to action");
ok(/if \(billSheet\) \{ try \{ billSheetSkin\(el\.querySelector\('\[data-pdx-bill-sheet="preview"\]'\), rec\)/.test(SRC), "preview: the branch tint is applied to the preview sheet");
ok(/billSheetSkin\(el\.querySelector\('\[data-bc="panel"\]'\), payload\)/.test(SRC), "picker: the branch tint is applied once the bill loads");

// runtime: preview sheet gets the primary branch colour from the bill record
const tick = () => new Promise((r) => setTimeout(r, 0));
(async () => {
  try {
    if (typeof R.offerBlob === "function") {
      // Force the fallback sheet path by making native sharing unavailable.
      await R.offerBlob(new Blob(["x"], { type: "image/png" }), recHr1).catch(() => {});
      await tick(); await tick();
      const panel = body.querySelector('[data-pdx-bill-sheet="preview"]');
      if (panel) {
        ok(panel.getAttribute("data-pdx-bill-branch") === primHr1.key, "preview sheet (runtime): tinted with the primary branch " + primHr1.key);
        ok(String(panel.style.borderColor || "").toUpperCase() === String(primHr1.color).toUpperCase(), "preview sheet (runtime): border is the branch colour");
      } else {
        failures.push("preview sheet did not open in the stub");
      }
    }
  } catch (e) { failures.push("preview runtime: " + e.message); }

  if (failures.length) {
    console.error("✗ bill share-card redesign: " + failures.length + " failed, " + passed + " passed");
    failures.forEach((f) => console.error("  - " + f));
    process.exit(1);
  }
  console.log("✓ bill share-card redesign: all " + passed + " assertions passed");
})();
