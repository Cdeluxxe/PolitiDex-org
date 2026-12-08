// Promises folded into Word vs Action (display only): no separate Promises section,
// tile, bar or drawer; the kept / broken / pending items read as "Statements checked
// against the record" inside Word vs Action; old promise anchors land on Word vs
// Action; scoring code is untouched.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log("  ✓ " + name); };
const PF = read("profiles-full.js"), WA = read("word-action.js"), CSS = read("app.css"), SP = read("profile-spine.js");

t("no separate Promises section, title, tile, LED bar or drawer", () => {
  assert.doesNotMatch(PF, /id="pdx-promise-section"/);
  assert.doesNotMatch(PF, /modal-section-title">📊 Promises</);
  assert.doesNotMatch(PF, /name: 'Promises'/);
  assert.doesNotMatch(PF, /\{ id: 'promises', stage: 'drawers'/);
  assert.doesNotMatch(PF, /PDXSP:dw:promises/);
  assert.doesNotMatch(CSS, /\.pdx-gm-k-led|\.pdx-gm-seg/);
});
t("the ledger reads as 'Statements checked against the record', closed by default", () => {
  assert.match(PF, /id="pdxsec-statements"/);
  assert.match(PF, /<!--PDXSP:lid id="wa-stmts" label="Statements checked against the record[^"]*" defer-->/);
  assert.match(PF, /class="pdx-pl-group" style="--pl:\$\{g\.color\};"/);
  assert.match(PF, /class="pdx-pl-v"/, "each row shows its verdict");
  assert.match(CSS, /\.pdxwa-stmts \.pdx-pl-row \{/);
});
t("Word vs Action carries the fold, display only", () => {
  assert.match(WA, /return html \+ statementsHtml\(pid\) \+ statedListHtml\(pid\);/);
  const fn = WA.slice(WA.indexOf("function statementsHtml(pid)"), WA.indexOf("function statementsHtml(pid)") + 300);
  assert.doesNotMatch(fn, /weight|score|pct|read\(/i, "the hand-off reads no scoring");
});
t("old promise anchors land on Word vs Action", () => {
  const j = PF.slice(PF.indexOf("window._pdxNavJump = function"), PF.indexOf("window._pdxNavJump = function") + 1800);
  for (const id of ["pdx-promise-section", "pdxsec-promise-tracker", "promises", "pdxsec-promises"]) assert.ok(j.includes("'" + id + "'"), id);
  assert.match(j, /targetId = 'pdxsec-wordaction'/);
  assert.match(SP, /'pdxsec-statements': 'verdict'/);
});
t("a scale (WORD / ACTION pans) is the big Word vs Action icon; the old swords art is gone and small crossed swords sit by the title", () => {
  assert.match(PF, /_PDX_GM_WEIGH/);
  assert.doesNotMatch(PF, /_PDX_GM_SWORDS\b/);
  assert.doesNotMatch(PF, /_PDX_GM_SCALE\b/);
  assert.match(PF, /'\\u2694\\uFE0F'/, "the small icon is the crossed swords emoji");
});
t("the fold copy names no party and no split", () => {
  const b = PF.slice(PF.indexOf("const statementsHtml ="), PF.indexOf("window._pdxStatements = "));
  assert.doesNotMatch(b, /bipartisan|Republican|Democrat|\bGOP\b|party/i);
});
console.log("\n✓ fold-promises: " + n + " checks passed");
