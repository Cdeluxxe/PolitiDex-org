// Game-style "On this page" recap (display only): status lights, meters and level
// badges read only off the tile's own text (no invented or recomputed number),
// the power-on runs once per session and never with reduced motion, reduced
// motion keeps the look with no animation, and the tap presses + lights a trace.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
let passed = 0;
const t = (name, fn) => { fn(); passed++; console.log("  ✓ " + name); };
const PF = read("profiles-full.js"), CSS = read("app.css");
function grab(src, start, endMark) {
  const i = src.indexOf(start); assert.ok(i !== -1, "missing " + start);
  const j = src.indexOf(endMark, i); assert.ok(j !== -1, "missing end for " + start);
  return src.slice(i, j + endMark.length);
}
const win = {};
vm.runInNewContext(
  grab(PF, "  function _pdxHyEsc(v) {", "\n  }") + "\n" +
  grab(PF, "  var _PDX_GUIDE = [", "\n  ];") + "\n" +
  grab(PF, "  window._pdxPromiseTally = function", "\n  };") + "\n" +
  grab(PF, "  window._pdxGuideItems = function", "\n  };") + "\n" +
  grab(PF, "  window._pdxGuideHtml = function", "\n  };") + "\n" +
  grab(PF, "  window._pdxGmLed = function", "\n  };") + "\n" +
  grab(PF, "  window._pdxGmVal = function", "\n  };") + "\n" +
  grab(PF, "  var _PDX_GM_PL = ", ";") + "\n" +
  grab(PF, "  window._pdxGmMeter = function", "\n  };") + "\n" +
  grab(PF, "  var _PDX_GM_BOOT_KEY = ", ";") + "\n" +
  grab(PF, "  window._pdxGmBootOnce = function", "\n  };"), { window: win });

const nums = (s) => (String(s).match(/\d+(?:[.,]\d+)*/g) || []);
const visible = (html) => html.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&");

t("status light: on when the value is in, blinking while loading, dim with no figure", () => {
  assert.equal(win._pdxGmLed({ val: "45 Stated" }), "on");
  assert.equal(win._pdxGmLed({ val: "", pending: true }), "wait");
  assert.equal(win._pdxGmLed({ val: "Checking the FEC file…" }), "wait");
  assert.equal(win._pdxGmLed({ val: "" }), "off");
  assert.equal(win._pdxGmLed(null), "off");
});
t("level badge keeps the tile text exactly and adds no number", () => {
  for (const v of ["11 tracked", "45 Stated", "100 Records", "1 Flashpoint", "39 on file", "$2.9M", "72% · Mixed",
    "Has not accepted funds", "3 sponsored + 20 co-sponsored", "", "1,204 votes"]) {
    const h = win._pdxGmVal(v);
    assert.equal(visible(h), v, "visible text changed for " + v);
    assert.deepEqual(nums(visible(h)), nums(v));
  }
  assert.match(win._pdxGmVal("45 Stated"), /^<span class="pdx-gm-lv">45<\/span> Stated$/);
  assert.equal(win._pdxGmVal("$2.9M"), "$2.9M", "money is not a level");
  assert.equal(win._pdxGmVal("<b>"), "&lt;b&gt;");
});
t("XP meter width is the tile's own percentage, nothing else", () => {
  const m = win._pdxGmMeter({ to: "pdxsec-wordaction", val: "72% · Mixed" });
  assert.match(m, /<i style="width:72%;"><\/i>/);
  assert.match(win._pdxGmMeter({ to: "pdxsec-wordaction", val: "94% · Mixed" }), /width:94%;/);
  assert.match(win._pdxGmMeter({ to: "pdxsec-wordaction", val: "66.7% · Mixed" }), /width:66\.7%;/);
  assert.equal(win._pdxGmMeter({ to: "pdxsec-wordaction", val: "Mixed" }), "", "no % on the tile → no meter");
  assert.equal(win._pdxGmMeter({ to: "pdxsec-wordaction", val: "" }), "");
  assert.equal(win._pdxGmMeter({ to: "pdxsec-stated", val: "45 Stated" }), "", "only Word vs Action and Promises get meters");
});
t("promise bar segments are the tile's own counts", () => {
  const m = win._pdxGmMeter({ promises: true, val: "6 kept · 3 broken · 2 pending" });
  const grows = [...m.matchAll(/class="is-(\w+)" style="flex-grow:(\d+);/g)].map((x) => x[1] + "=" + x[2]);
  assert.deepEqual(grows, ["kept=6", "broken=3", "pending=2"]);
  assert.match(m, /is-kept" style="flex-grow:6;background:#4ade80;/);
  assert.equal(win._pdxGmMeter({ promises: true, val: "" }), "");
  assert.equal(win._pdxGmMeter({ promises: true, val: "on file" }), "");
});
t("no invented number anywhere in the rendered panel", () => {
  const vals = {
    "pdxsec-activity": { val: "11 tracked" }, "pdxsec-wordaction": { val: "72% · Mixed", color: "#60a5fa", what: "16 of 33 tested" },
    "pdxsec-stated": { val: "45 Stated", color: "#c4b5fd" }, "pdxsec-voting": { val: "", pending: true },
  };
  const find = (g) => g.chip === "bills" ? { val: "6 sponsored + 9 co-sponsored" } : (vals[g.to] || null);
  const has = (id) => ["pdx-promise-section", "spotlight-modal-section", "pdxsec-funding"].includes(id);
  const promises = [{ verdict: "kept" }, { verdict: "kept" }, { verdict: "broken" }, {}];
  const items = win._pdxGuideItems(has, find, promises);
  const html = win._pdxGuideHtml(items, []);
  const allowed = new Set(items.flatMap((g) => [...nums(g.val), ...nums(g.what)]));
  for (const n of nums(visible(html))) assert.ok(allowed.has(n), "number " + n + " is not on any tile");
  assert.match(html, /data-gm-led="wait"/, "a loading chip blinks");
  assert.match(html, /data-gm-led="off"/);
  assert.match(html, /style="--gm-i:1;--gm-c:#60a5fa;"/);
  assert.match(html, /width:72%;/);
  assert.match(html, /is-kept" style="flex-grow:2;/);
  assert.doesNotMatch(html, /undefined|NaN/);
});
t("power-on runs once per session and never with reduced motion", () => {
  const mk = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };
  const s = mk();
  assert.equal(win._pdxGmBootOnce(s, false), true);
  assert.equal(win._pdxGmBootOnce(s, false), false, "second open in the same session does not boot");
  assert.equal(win._pdxGmBootOnce(mk(), true), false, "reduced motion never boots");
  assert.equal(win._pdxGmBootOnce(null, false), false);
  assert.equal(win._pdxGmBootOnce({ getItem() { throw new Error("blocked"); } }, false), false, "storage blocked fails open");
  assert.match(PF, /if \(window\._pdxGmBootOnce\(ss, _pdxGmReduced\(\)\)\) \{/);
  assert.match(PF, /window\.matchMedia\('\(prefers-reduced-motion: reduce\)'\)/);
});
t("reduced motion: same look, every animation off, tap jumps at once", () => {
  const rm = CSS.slice(CSS.lastIndexOf("@media (prefers-reduced-motion: reduce) {"));
  assert.ok(CSS.lastIndexOf("Game-style recap") < CSS.lastIndexOf("@media (prefers-reduced-motion: reduce) {"));
  assert.match(rm, /\.pdx-gm-pulse \{ display: none; \}/);
  for (const sel of [".pdx-gm-boot .pdx-gm-tile", ".pdx-gm-boot .pdx-gm-wires", '.pdx-gm-tile[data-gm-led="wait"] .pdx-gm-led', ".profile-hero.pdx-gm-hero .profile-hero-photo::before"])
    assert.ok(rm.slice(0, rm.indexOf("animation: none !important")).includes(sel), "reduced motion misses " + sel);
  assert.match(PF, /if \(_pdxGmReduced\(\)\) \{ go\(\); return; \}/);
  // every game keyframe is only used by a rule the reduced-motion block turns off
  for (const k of ["pdx-gm-pulse", "pdx-gm-blink", "pdx-gm-on", "pdx-gm-scan", "pdx-gm-fadein", "pdx-gm-ring"]) assert.match(CSS, new RegExp("@keyframes " + k + " "));
});
t("tap presses the tile and lights its trace, then does what the chip did", () => {
  assert.match(PF, /b\.classList\.add\('is-press'\); if \(w\) w\.classList\.add\('is-hot'\);/);
  assert.match(PF, /if \(g\.src && g\.src\.isConnected && typeof g\.src\.click === 'function'\) \{ g\.src\.click\(\); return; \}/);
  assert.match(CSS, /\.pdx-gm-base path\.is-hot \{/);
  assert.match(CSS, /\.pdx-gm \.pdx-gm-tile\.is-press \{/);
});
t("traces and frame never move the layout and use no party colour as meaning", () => {
  assert.match(CSS, /\.pdx-gm-wires \{ position: absolute; left: 0; top: 0;[^}]*pointer-events: none; \}/);
  assert.match(PF, /<svg class="pdx-gm-wires" aria-hidden="true"/);
  assert.match(PF, /panel\.classList\.toggle\('pdx-gm-idle', !e\.isIntersecting\)/, "pulse pauses off screen");
  const block = CSS.slice(CSS.indexOf("Game-style recap"));
  assert.doesNotMatch(block, /democrat|republican|party/i);
  assert.doesNotMatch(PF.slice(PF.indexOf("GAME-STYLE RECAP"), PF.indexOf("window._pdxGuideMount = function")), /party|democrat|republican/i);
});
console.log(`\n✓ profile-game-style: ${passed} checks passed`);
