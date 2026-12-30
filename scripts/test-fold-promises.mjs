// The separate pledge tracker is retired (December 2026): no Promises section, tile,
// bar, drawer or statements fold; old promise anchors land on Word vs Action;
// the stored items still feed scoring.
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
t("the retired pledge tracker renders nothing: no statements fold, rows or tally", () => {
  for (const re of [/id="pdxsec-statements"/, /id="wa-stmts"/, /class="pdx-pl-row/, /class="pdx-pl-v"/, /window\._renderFollowThrough = /, /window\.pdxFilterPromises = /, /window\._pdxStatements/, /sec\.type === 'deepdive'/, /window\._pdxPromiseTally = /])
    assert.doesNotMatch(PF, re);
  assert.doesNotMatch(PF, /if \(false/);
});
t("Word vs Action carries no statements fold but still reads the stored items", () => {
  assert.match(WA, /return html \+ statedListHtml\(pid\);/);
  assert.doesNotMatch(WA, /Pledges kept and broken/);
  assert.match(WA, /pledge-tracked/);
});
t("old promise anchors land on Word vs Action", () => {
  const j = PF.slice(PF.indexOf("window._pdxNavJump = function"), PF.indexOf("window._pdxNavJump = function") + 1800);
  for (const id of ["pdxsec-score", "pdx-promise-filter", "pdx-promise-section", "pdxsec-promise-tracker", "promises", "pdxsec-promises"]) assert.ok(j.includes("'" + id + "'"), id);
  assert.match(j, /targetId = 'pdxsec-wordaction'/);
  assert.match(SP, /'pdxsec-statements': 'verdict'/);
});
t("a scale (WORD / ACTION pans) is the big Word vs Action icon; the old swords art is gone and small crossed swords sit by the title", () => {
  assert.match(PF, /_PDX_GM_WEIGH/);
  assert.doesNotMatch(PF, /_PDX_GM_SWORDS\b/);
  assert.doesNotMatch(PF, /_PDX_GM_SCALE\b/);
  assert.match(PF, /'\\u2694\\uFE0F'/, "the small icon is the crossed swords emoji");
});
console.log("\n✓ fold-promises: " + n + " checks passed");
