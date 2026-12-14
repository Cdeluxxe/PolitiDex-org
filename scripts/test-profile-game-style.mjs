// Game-style "On this page" recap v2 (display only): Positions as a line beside
// the portrait, Word vs Action on its own scale stage, a circuit board of varied
// parts (Money + Raised, Record + All votes, Flashpoints + Spotlight combined with
// both destinations kept), wires only in the gaps (never over a part's text),
// status lights, meters and level badges read only off the tile's own text (no
// invented or recomputed number), the power-on once per session and never with
// reduced motion, reduced motion keeps the look with no animation, and the tap
// presses + lights the part's wires.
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
const GM = PF.slice(PF.indexOf("  // ── GAME-STYLE RECAP v2"), PF.indexOf("  window._pdxGuideMount = function"));
assert.ok(GM.length > 2000, "game-style block found");
const win = {};
vm.runInNewContext(
  grab(PF, "  function _pdxHyEsc(v) {", "\n  }") + "\n" +
  grab(PF, "  var _PDX_GUIDE = [", "\n  ];") + "\n" +
  grab(PF, "  window._pdxPromiseTally = function", "\n  };") + "\n" +
  grab(PF, "  window._pdxGuideItems = function", "\n  };") + "\n" +
  grab(PF, "  window._pdxGuideHtml = function", "\n  };") + "\n" + GM, { window: win });

const nums = (s) => (String(s).match(/\d+(?:[.,]\d+)*/g) || []);
const visible = (html) => html.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&");
// A Massie-like profile, every value as the chips print it.
const VALS = {
  "pdxsec-activity": { val: "11 tracked", color: "#9fb4d4" },
  "pdxsec-wordaction": { val: "72% · Mixed", color: "#60a5fa", what: "16 of 33 tested" },
  "pdxsec-stated": { val: "45 Stated", color: "#c4b5fd" },
  "pdxsec-stancetree": { val: "64 issues", color: "#8fe0a8" },
  "pdxsec-evidence": { val: "30 Evidence", color: "#f5c842" },
  "pdxsec-official-record": { val: "39 on file", color: "#9fdbd0" },
  "pdxsec-voting": { val: "100 Records" },
  "pdxsec-funding": { val: "$2.9M" },
  "pdxsec-controversies": { val: "1 Flashpoint", color: "#f87171" },
};
const find = (g) => g.chip === "bills" ? { val: "6 sponsored + 9 co-sponsored" }
  : g.chip === "fec" ? { val: "$8.89M raised", what: "federal campaign filings (FEC 2026)" }
  : g.chip === "aipac" ? { val: "Has not accepted funds", what: "AIPAC Tracker · As of Nov 5, 2026" } : (VALS[g.to] || null);
const has = (id) => ["pdx-promise-section", "spotlight-modal-section", "pdxsec-funding"].includes(id);
const promises = [...Array(6)].map(() => ({ verdict: "kept" })).concat([...Array(3)].map(() => ({ verdict: "broken" })), [{}, {}]);
const items = win._pdxGuideItems(has, find, promises);
const html = win._pdxGuideHtml(items, ["Term ends 2027"]);
const pos = win._pdxGmPosLine(items) + win._pdxGmBillsLine(items);

t("status light: on when the value is in, blinking while loading, dim with no figure", () => {
  assert.equal(win._pdxGmLed({ val: "45 Stated" }), "on");
  assert.equal(win._pdxGmLed({ val: "", pending: true }), "wait");
  assert.equal(win._pdxGmLed({ val: "Checking the FEC file…" }), "wait");
  assert.equal(win._pdxGmLed({ val: "" }), "off");
});
t("level badge keeps the tile text exactly and adds no number", () => {
  for (const v of ["11 tracked", "45 Stated", "100 Records", "1 Flashpoint", "39 on file", "$2.9M", "72% · Mixed", "Has not accepted funds", "3 sponsored + 20 co-sponsored", ""]) {
    const h = win._pdxGmVal(v);
    assert.equal(h.replace(/<[^>]*>/g, ""), v);
  }
  assert.match(win._pdxGmVal("45 Stated"), /^<span class="pdx-gm-lv">45<\/span> Stated$/);
});
t("XP meter width comes from the tile's own text (no Promises bar any more)", () => {
  assert.match(win._pdxGmMeter({ to: "pdxsec-wordaction", val: "72% · Mixed" }), /<i style="width:72%;"><\/i>/);
  assert.equal(win._pdxGmMeter({ to: "pdxsec-wordaction", val: "Mixed" }), "");
  assert.equal(win._pdxGmMeter({ to: "pdx-promise-section", val: "6 kept · 3 broken · 2 pending" }), "", "no segment bar for the retired Promises tile");
});
t("Positions is one line beside the portrait, with the real count, or none", () => {
  assert.match(pos, /PolitiDex has <b>45<\/b> stated positions/);
  assert.match(pos, /data-pdx-guide="pdxsec-stated"/);
  assert.equal(win._pdxGmPosLine([{ to: "pdxsec-stated", val: "1 Stated" }]).includes("stated position<"), true, "singular");
  assert.equal(win._pdxGmPosLine([{ to: "pdxsec-stated", val: "12 Issues" }]), "", "no Stated count → no line");
  assert.equal(win._pdxGmPosLine([{ to: "pdxsec-stated", val: "" }]), "");
  assert.equal(win._pdxGmPosLine([{ to: "pdxsec-stated", val: "0 Stated" }]), "");
  assert.doesNotMatch(html, /data-pdx-guide="pdxsec-stated"/, "Positions is not also on the board");
  const noLine = win._pdxGuideHtml(items.map((g) => g.to === "pdxsec-stated" ? Object.assign({}, g, { val: "12 Issues" }) : g), []);
  assert.match(noLine, /data-pdx-guide="pdxsec-stated"/, "without the line, Positions stays a part");
});
t("Bills is a tappable line beside the portrait, in the chip's own words", () => {
  const bl = win._pdxGmBillsLine(items);
  assert.match(bl, /data-pdx-guide="pdx-sponsored"/);
  assert.match(bl, /<b>Bills<\/b> · 6 sponsored \+ 9 co-sponsored/);
  assert.doesNotMatch(html, /data-pdx-guide="pdx-sponsored"/, "no Bills part on the board");
  const noVal = items.map((g) => g.to === "pdx-sponsored" ? Object.assign({}, g, { val: "" }) : g);
  assert.equal(win._pdxGmBillsLine(noVal), "");
  assert.match(win._pdxGuideHtml(noVal, []), /data-pdx-guide="pdx-sponsored"/, "no figure → Bills stays a part");
  assert.match(PF, /var ph = window\._pdxGmPosLine\(items\) \+ \(typeof window\._pdxGmBillsLine === 'function' \? window\._pdxGmBillsLine\(items\) : ''\);/);
});
t("Word vs Action has its own stage with a scale for WORD and ACTION (small crossed swords beside the title), before the board", () => {
  const s = html.indexOf('class="pdx-gm-stagebox"'), b = html.indexOf("pdx-gm-board");
  assert.ok(s !== -1 && s < b);
  const stage = html.slice(s, b);
  assert.match(stage, /pdx-gm-scale-svg/);
  assert.match(stage, />WORD</); assert.match(stage, />ACTION</);
  assert.match(stage, /\u2694/, "small crossed swords sit beside the title");
  const svg = stage.slice(stage.indexOf("<svg"), stage.indexOf("</svg>"));
  assert.doesNotMatch(svg, /#f87171|#ef4444|#dc2626|#60a5fa|#3b82f6|#2563eb|#a78bfa|#c4b5fd|#93c5fd/i, "scale and labels use neutral steel only, no team colours");
  assert.equal((svg.match(/fill="#cbd9ec">(WORD|ACTION)</g) || []).length, 2, "WORD and ACTION share one colour");
  assert.match(svg, /M22 18H98/, "the scale beam is drawn");
  assert.match(stage, /style="color:#60a5fa;">72% · Mixed</);
  assert.match(stage, /width:72%;/);
  assert.match(stage, /16 of 33 tested/);
  assert.equal((html.match(/data-pdx-guide="pdxsec-wordaction"/g) || []).length, 1);
});
t("combined parts keep both destinations", () => {
  const part = (kind) => { const i = html.indexOf("pdx-gm-k-" + kind); assert.ok(i !== -1, kind); return html.slice(i, html.indexOf("pdx-gm-mod", i + 20) === -1 ? undefined : html.indexOf("pdx-gm-mod", i + 20)); };
  const money = part("psu"), rec = part("ram"), news = part("lamp");
  assert.match(money, /data-pdx-guide="pdxsec-funding"/); assert.match(money, /data-pdx-guide="Raised"/); assert.match(money, /data-pdx-guide="AIPAC Tracker"/);
  assert.match(money, /--gm-c:#4ade80;/, "Funding is green");
  assert.match(CSS, /\.pdx-gm-k-psu \.pdx-gm-sub \.pdx-onpage-v \{ color: #86efac !important; \}/);
  assert.match(money, />\$2\.9M</); assert.match(money, />\$8\.89M raised</);
  assert.match(rec, /data-pdx-guide="pdxsec-official-record"/); assert.match(rec, /data-pdx-guide="pdxsec-voting"/);
  assert.match(news, /data-pdx-guide="pdxsec-controversies"/); assert.match(news, /data-pdx-guide="spotlight-modal-section"/);
  assert.match(news, /<svg viewBox="0 0 48 40"/, "spotlight with a flame icon");
  // every item but Activity is reachable exactly once (board + the two lines)
  const idx = [...(html + pos).matchAll(/data-pdx-guide-i="(\d+)"/g)].map((m) => +m[1]).sort((a, b) => a - b);
  const act = items.findIndex((g) => g.to === "pdxsec-activity");
  assert.ok(act >= 0);
  assert.deepEqual(idx, Array.from(items, (_, i) => i).filter((i) => i !== act));
  assert.doesNotMatch(html, /data-pdx-guide="pdxsec-activity"/, "Activity is left off the board");
  // a lone member is not grouped
  const solo = win._pdxGuideHtml(items.filter((g) => g.name !== "Raised" && g.name !== "AIPAC Tracker"), []);
  assert.doesNotMatch(solo, /pdx-gm-k-psu/);
  assert.match(solo, /data-pdx-guide="pdxsec-funding"/);
});
t("parts vary by section", () => {
  for (const k of ["dip", "cap", "ram", "psu", "lamp"]) assert.match(html, new RegExp("pdx-gm-k-" + k + "\\b"), k);
});
t("Promises tile and LED bar are gone from the recap panel", () => {
  assert.doesNotMatch(html, /pdx-promise-section|Promises|pdx-gm-seg|pdx-gm-k-led/);
  assert.ok(!items.some((g) => g.name === "Promises"));
  assert.doesNotMatch(PF, /name: 'Promises'/);
  assert.doesNotMatch(CSS, /\.pdx-gm-k-led|\.pdx-gm-seg/);
});
t("no invented number anywhere in the panel or the Positions line", () => {
  const allowed = new Set(items.flatMap((g) => [...nums(g.val), ...nums(g.what)]).concat(nums("Term ends 2027")));
  for (const n of nums(visible(html + pos))) assert.ok(allowed.has(n), "number " + n + " is not on any tile");
  assert.doesNotMatch(html + pos, /undefined|NaN/);
});
t("wires sit only in the gaps (no measured overlay)", () => {
  assert.doesNotMatch(PF, /_pdxGmWire|class="pdx-gm-wires"/);
  assert.match(CSS, /\.pdx-gm-th \{ left: 100%; width: var\(--gm-cg\);/, "pair wire spans exactly the column gap");
  assert.match(CSS, /\.pdx-gm-tv \{ top: 100%; height: var\(--gm-rg\);/, "row wire spans exactly the row gap");
  assert.match(CSS, /column-gap: var\(--gm-cg\); row-gap: var\(--gm-rg\);/);
  assert.match(CSS, /\.pdx-gm \.pdx-onpage-a \{[^}]*background-color: #0b1328;/, "parts are opaque");
});
t("power-on once per session, never with reduced motion", () => {
  const mk = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };
  const s = mk();
  assert.equal(win._pdxGmBootOnce(s, false), true);
  assert.equal(win._pdxGmBootOnce(s, false), false);
  assert.equal(win._pdxGmBootOnce(mk(), true), false);
  assert.equal(win._pdxGmBootOnce({ getItem() { throw new Error("x"); } }, false), false);
  assert.match(PF, /if \(window\._pdxGmBootOnce\(ss, _pdxGmReduced\(\)\)\) \{/);
});
t("reduced motion: same look, every animation off, tap jumps at once", () => {
  const rm = CSS.slice(CSS.lastIndexOf("@media (prefers-reduced-motion: reduce) {"));
  assert.ok(CSS.lastIndexOf("Game-style recap v2") < CSS.lastIndexOf("@media (prefers-reduced-motion: reduce) {"));
  const off = rm.slice(0, rm.indexOf("animation: none !important"));
  for (const sel of [".pdx-gm-th::after", ".pdx-gm-tv::after", ".pdx-gm-boot .pdx-gm-mod", ".pdx-gm-boot .pdx-gm-stagebox", ".pdx-gm-boot .pdx-onpage-a::after", '[data-gm-led="wait"] > .pdx-gm-led', ".profile-hero.pdx-gm-hero .profile-hero-photo::before", ".pdx-gm-spark"])
    assert.ok(off.includes(sel), "reduced motion misses " + sel);
  const used = [...CSS.slice(CSS.indexOf("Game-style recap v2")).matchAll(/@keyframes (pdx-gm-[\w-]+)/g)].map((m) => m[1]);
  assert.deepEqual(used.sort(), ["pdx-gm-blink", "pdx-gm-clash", "pdx-gm-on", "pdx-gm-ring", "pdx-gm-run-x", "pdx-gm-run-y", "pdx-gm-scan"]);
  assert.match(PF, /if \(_pdxGmReduced\(\)\) \{ go\(\); return; \}/);
});
t("tap presses the part and lights its wires, then does what the chip did", () => {
  assert.match(PF, /b\.classList\.add\('is-press'\); mod\.classList\.add\('is-press'\);/);
  assert.match(PF, /if \(g\.src && g\.src\.isConnected && typeof g\.src\.click === 'function'\) \{ g\.src\.click\(\); return; \}/);
  assert.match(CSS, /\.pdx-gm-mod\.is-press \.pdx-gm-th, \.pdx-gm-mod\.is-press \.pdx-gm-tv \{/);
  assert.match(PF, /posEl\.addEventListener\('click', onTap\)/, "the Positions line taps through too");
  assert.match(PF, /!\(posEl && posEl\.contains\(tg\)\)/, "repainting the line never loops the observer");
});
t("no party colour or label as meaning", () => {
  assert.doesNotMatch(CSS.slice(CSS.indexOf("Game-style recap v2")), /democrat|republican|party/i);
  assert.doesNotMatch(GM, /party|democrat|republican/i);
});
console.log(`\n✓ profile-game-style: ${passed} checks passed`);
