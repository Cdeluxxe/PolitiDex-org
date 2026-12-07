// Person page guide + cleanup (display only): the "On this page" guide and its
// Promises link, the short Official Record and bills lists, the plain Spotlight /
// Flashpoints intros, the refreshed promise ledger, the boot-mark hold on /p/,
// no party labels on person pages or homepage people cards, the deduped seat
// line, US spelling, and the Stance pill's own spacing rules.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
let passed = 0;
const J = (x) => JSON.parse(JSON.stringify(x));
const t = (name, fn) => { fn(); passed++; console.log("  ✓ " + name); };

const PF = read("profiles-full.js"), CS = read("consistency.js"), PB = read("person-bills.js");
const WA = read("word-action.js"), CT = read("controversies.js"), CSS = read("app.css");
const BS = read("boot-splash.js"), PERSON = read("person.html");

function grab(src, start, endMark) {
  const i = src.indexOf(start); assert.ok(i !== -1, "missing " + start);
  const j = src.indexOf(endMark, i); assert.ok(j !== -1, "missing end for " + start);
  return src.slice(i, j + endMark.length);
}
const win = {};
vm.runInNewContext(grab(PF, "  window._pdxSeatParts = function", "\n  };") + "\n" +
  grab(PF, "  window._pdxOfficeBar = function", "\n  };") + "\n" +
  grab(PF, "  var _PDX_GUIDE = [", "\n  ];") + "\n" +
  grab(PF, "  function _pdxHyEsc(v) {", "\n  }") + "\n" +
  grab(PF, "  window._pdxPromiseTally = function", "\n  };") + "\n" +
  grab(PF, "  window._pdxGuideItems = function", "\n  };") + "\n" +
  grab(PF, "  window._pdxGuideHtml = function", "\n  };"), { window: win });

t("seat line says the district once", () => {
  assert.deepEqual(J(win._pdxSeatParts("Kentucky's 4th Congressional District (KY-04)", "Kentucky · KY-04")),
    ["Kentucky's 4th Congressional District (KY-04)"]);
  assert.deepEqual(J(win._pdxSeatParts("At-large", "Wyoming")), ["At-large", "Wyoming"]);
  assert.deepEqual(J(win._pdxSeatParts("", "Utah")), ["Utah"]);
});
t("On this page is one recap panel: chip values and plain words, with no Promises tile", () => {
  const vals = {
    "pdxsec-wordaction": { val: "94% · Mixed", color: "#60a5fa", what: "8 of 9 tested" },
    "pdxsec-stated": { val: "9 Stated" },
  };
  const find = (g) => g.chip === "aipac" ? { val: "$77,628 accepted", what: "AIPAC Tracker · As of Nov 5, 2026" }
    : g.chip === "bills" ? { val: "3 sponsored + 20 co-sponsored" } : (vals[g.to] || null);
  const has = (id) => id === "pdxsec-funding" || id === "pdx-promise-section" || id === "spotlight-modal-section";   // the old id is ignored now
  const promises = [{ verdict: "kept" }, { verdict: "kept" }, { verdict: "broken" }, {}];
  const items = J(win._pdxGuideItems(has, find, promises));
  const names = items.map((g) => g.name);
  assert.deepEqual(names, ["Word vs Action", "Positions", "Bills", "Money", "AIPAC Tracker", "Spotlight"]);
  const wva = items[0];
  assert.equal(wva.val, "94% · Mixed"); assert.equal(wva.color, "#60a5fa"); assert.equal(wva.what, "8 of 9 tested");
  assert.equal(items.find((g) => g.name === "Money").val, "", "a section with no chip value shows only plain words");
  assert.ok(!items.find((g) => g.name === "Promises"), "no separate Promises tile any more");
  assert.equal(win._pdxPromiseTally([]), "");
  const html = win._pdxGuideHtml(items, ["Term ends 2027"]);
  assert.match(html, /On this page/);
  assert.match(html, /class="pdx-onpage-fact">Term ends 2027</);
  assert.match(html, /style="color:#60a5fa;">94% · Mixed</);
  assert.doesNotMatch(html, /pdx-promise-section|Promises/, "the recap links nowhere near a Promises section");
  assert.doesNotMatch(html, /undefined/, "every tile must show its name, never undefined");
  for (const g of items) assert.ok(html.includes(">" + g.name + "</span>") || html.includes(" " + g.name + "</span>"), "missing name: " + g.name);
  assert.equal(win._pdxGuideHtml(items.slice(0, 1)), "", "one tile is not a guide");
  // Every spec has a name, an icon and plain words — nothing renders as undefined.
  const all = J(win._pdxGuideItems(() => true, () => null, []));
  assert.ok(all.length >= 10);
  assert.doesNotMatch(win._pdxGuideHtml(all), /undefined/);
});
t("tiles mirror the chips (no recompute) and the chip stack hides only once the panel mounts", () => {
  assert.match(PF, /if \(g\.src && g\.src\.isConnected && typeof g\.src\.click === 'function'\) \{ g\.src\.click\(\); return; \}/);
  assert.match(PF, /if \(b\.getAttribute\('data-pdxnav-pending'\)\) val = '';/);
  assert.match(PF, /heroEl\.classList\.add\('pdx-hybrid-on'\)/);
  assert.match(CSS, /\.profile-hero\.pdx-hybrid-on #pdx-profile-nav,/);
  assert.match(CSS, /\.pdx-hybrid \.pdx-onpage-row \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); \}/);
  assert.match(PF, /<nav id="pdx-profile-nav" class="pdx-pnav"/, "the chip row stays in the DOM for its repaints");
});
t("sticky office bar drops a repeated state when a seat code is enough", () => {
  assert.equal(win._pdxOfficeBar("U.S. Representative", "Kentucky's 4th Congressional District (KY-04)", "Kentucky · KY-04"),
    "U.S. Representative · KY-04");
  assert.equal(win._pdxOfficeBar("U.S. Senator", "", "Kentucky"), "U.S. Senator · Kentucky");
  assert.equal(win._pdxOfficeBar("Governor", "", "Utah"), "Governor · Utah");
});
t("guide mounts in the letterhead and the separate Promises section and drawer are gone", () => {
  assert.match(PF, /window\._pdxGuideMount\(_mc, /);
  assert.doesNotMatch(PF, /<div class="modal-section-title">📊 Promises<\/div>/);
  assert.doesNotMatch(PF, /id="pdx-promise-section"/);
  assert.doesNotMatch(PF, /\{ id: 'promises', stage: 'drawers'/);
  assert.match(CSS, /\.profile-hero-id > \.pdx-onpage \{ grid-column: 1 \/ -1; grid-row: 9; \}/);
});
t("Official Record opens on at most 5 rows; the rest stay under the lid", () => {
  assert.match(CS, /var OR_LEAD_MAX = 5;/);
  assert.match(CS, /leadGrp\.rowArr\.slice\(OR_LEAD_MAX\)/);
});
t("bills list shows 5 and a Show N more bills button", () => {
  const w = { ISSUE_MAP: {} };
  const doc = { getElementById: () => null, createElement: () => ({}), head: { appendChild() {} } };
  vm.runInNewContext(PB, { window: w, document: doc, fetch: () => Promise.reject(new Error("x")), console, setTimeout, clearTimeout });
  const B = w.PDXPersonBills; assert.equal(B.SHOW_FIRST, 5);
  const rows = Array.from({ length: 8 }, (_, i) => ({ s: "119", n: "H.R. " + (i + 1), t: "T", st: "x", g: i < 6 ? "passed" : "failed", sl: "Passed", r: "s", a: null, k: [] }));
  const h = B.html(rows);
  assert.equal((h.match(/<li data-pdx-sponsored-row/g) || []).length, 8, "every row is still in the markup");
  assert.equal((h.match(/<li data-pdx-sponsored-row[^>]*hidden/g) || []).length, 1);
  assert.match(h, /data-pdx-sponsored-group="failed" hidden data-pdx-spb-extra/);
  assert.match(h, />Show 3 more bills</);
  assert.match(h, /data-passed="6"/);
  assert.doesNotMatch(B.html(rows.slice(0, 5)), /pdx-spb-more/);
});
t("Spotlight and Flashpoints open with one plain line", () => {
  assert.match(PF, /<b>What this is:<\/b> the moments when/);
  assert.match(PF, /function _slIntro\(\) \{\n\s*return '';/);
  assert.doesNotMatch(PF, /The integrity read — public statements, conduct and rhetoric vs\. reality/);
  assert.match(CT, /<b>What this is:<\/b> the /);
});
t("statements ledger (inside Word vs Action) uses the card look and keeps its counts", () => {
  assert.match(PF, /class="pdx-pl-group" style="--pl:\$\{g\.color\};"/);
  assert.match(PF, /<span class="pdx-pl-n">\$\{rows\.length\}<\/span>/);
  assert.match(CSS, /\.pdxwa-stmts \.pdx-pl-row \{/);
});
t("boot mark holds on /p/ until the header is ready, capped", () => {
  assert.match(BS, /var HOLD = 3500;/);
  assert.match(BS, /hasAttribute\('data-pdx-boot-hold'\)/);
  assert.match(PERSON, /<html [^>]*data-pdx-boot-hold>/);
  assert.match(PF, /window\.PDXBoot\.ready\(\)/);
  assert.match(BS, /prefers-reduced-motion/);
});
t("no party labels on person pages or homepage people cards", () => {
  assert.doesNotMatch(PF, /<span class="profile-party">/);
  assert.doesNotMatch(read("hero-showcase.js"), /'<span class="pdx-hs-party"/);
  assert.doesNotMatch(read("hero-receipt.js"), /'<span class="pdx-hr-party"/);
  assert.doesNotMatch(read("index.html"), /partyLabel\(r\.party\)\]/);
  assert.doesNotMatch(CS, /'<span class="pdxgap-party"/);
});
t("US spelling in the copy and the Stance pill has its own rules", () => {
  assert.doesNotMatch(WA.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n'), /enough to characterise/);
  assert.match(WA, /sh\.characterised \+ '<\/b> deep enough to characterize/);
  assert.match(CSS, /\.pdxis-stance-k \{ margin-right/);
});
console.log(`\n✓ person-page-guide: ${passed} checks passed`);
