#!/usr/bin/env node
// test-evidence-paging.mjs — the Evidence Locker's flat grid is paged ("Show
// more", 24 at a time) instead of painting every receipt, the category chips
// still lead the room, and nothing about matching or order moved.
//   node scripts/test-evidence-paging.mjs
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const EL = R("evidence-locker.js"), HTML = R("evidence.html");
const render = EL.slice(EL.indexOf("    function _render() {"), EL.indexOf("    // ── Discovery layer"));

ok(/var EL_PAGE = 24;/.test(EL), "the page size is not 24");
ok(/if \(sig !== _elViewSig\) \{ _elViewSig = sig; _elShowN = EL_PAGE; \}/.test(render), "a new filter/search/sort does not start over at the first page");
ok(/painted = Math\.min\(shown\.length, _elShowN\);\s*results\.innerHTML = shown\.slice\(0, painted\)\.map\(_cardHtml\)\.join\(''\);/.test(render),
  "the flat grid does not paint only the first page of the sorted list");
ok(!/results\.innerHTML = shown\.map\(_cardHtml\)\.join\(''\)/.test(render), "the flat grid still paints every card");
ok(/var shown = _sortItems\(_items\.filter\(_matches\)\);/.test(render), "matching or sorting changed — paging must only slice the same list");
ok(/results\.innerHTML = _polGroupedHtml\(shown, _state\.pol\);/.test(render), "the single-politician file is paged too — it should stay whole");
ok(/b\.addEventListener\('click', function \(\) \{ _elShowN \+= EL_PAGE; _render\(\); \}\);/.test(EL), "Show more does not add one page");
ok(/<div id="el-results" class="el-grid"><\/div>\s*<!--[^>]*-->\s*<div class="el-more-wrap"><button type="button" id="el-more" class="el-more" hidden><\/button><\/div>/.test(HTML), "the Show more button is not right under the grid");
ok(/more\.hidden = left <= 0;/.test(render), "Show more is not hidden when everything is painted");
ok(/'Show more \(' \+ Math\.min\(EL_PAGE, left\) \+ ' of ' \+ left \+ ' left\)'/.test(render), "Show more does not say how many are left");
ok(/\.el-more\{/.test(HTML) && /\.el-more\[hidden\]\{display:none;\}/.test(HTML), "evidence.html has no Show more style");
ok(/_guarded\('the receipt grid', _render\)/.test(EL), "the receipt grid render is no longer guarded");
// Topic first: the category chips sit above the featured lane and the toolbar.
const qc = HTML.indexOf('id="el-quickcats"'), sc = HTML.indexOf('id="el-showcase"'), tb = HTML.indexOf('id="el-toolbar"'), rs = HTML.indexOf('id="el-results"');
ok(qc > 0 && qc < sc && sc < tb && tb < rs, "Explore by Category no longer leads the All Evidence view");
ok(/_state\.category = \(_state\.category === k\) \? '' : k;/.test(EL), "a category chip no longer filters the grid");
// No locker logic in the paging block.
const block = EL.slice(EL.indexOf("    // ── Paging the flat grid"), EL.indexOf("    function _render() {"));
ok(!/strength|_score|promot|admit|_build\(/i.test(block.replace(/^\s*\/\/.*$/gm, "")), "the paging block reaches into locker logic");
ok(!/Digital Library/.test(HTML), "evidence.html still calls itself the Digital Library");
ok(HTML.includes("The Public Record · State, federal and 2026 candidates"), "the Evidence Locker eyebrow is missing");
ok(!/Utah(?:&rsquo;s|&amp;)|Utah's sitting legislators first|Utah & Federal/.test(HTML), "the Evidence Locker headline still gives Utah priority");

if (failures.length) { console.log(`✗ evidence paging: ${failures.length} failure(s), ${passed} passed`); failures.forEach((f) => console.log("   · " + f)); process.exit(1); }
console.log(`✓ evidence paging: all ${passed} assertions passed`);
