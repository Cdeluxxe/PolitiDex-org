#!/usr/bin/env node
// test-evidence-paging.mjs — the Evidence Locker's results (grouped by
// politician) are paged ("Show more", 24 at a time) instead of painting every receipt, the category chips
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
// The results are now grouped by politician: one condensed, expandable row per
// politician, paged EL_PAGE groups at a time. Each painted group carries its own
// receipts (hidden until the row is expanded).
ok(/paintedGroups = Math\.min\(groups\.length, _elShowN\);/.test(render) &&
   /results\.innerHTML = groups\.slice\(0, paintedGroups\)\.map\(_polResultGroupHtml\)\.join\(''\);/.test(render),
  "the grouped results do not paint only the first page of politician groups");
ok(/var groups = _polResultGroups\(shown\);/.test(render), "the results are not grouped from the sorted, filtered list");
ok(!/results\.innerHTML = shown\.map\(_cardHtml\)\.join\(''\)/.test(render), "the results still paint every card flat");
ok(/left = groupInfo\.total - groupInfo\.shown;/.test(render), "Show more does not count the remaining politician groups");
ok(/if \(sig !== _elGroupSig\) \{ _elGroupSig = sig; _elOpenGroups = Object\.create\(null\); \}/.test(render),
  "a new filter/search/sort does not reset which politician groups are expanded");
// Grouping helpers: rows carry name, office, party, topic accents and a receipt
// count; receipts live inside each group; a lone / selected politician opens.
ok(/function _polResultGroups\(items\)/.test(EL) && /function _polResultGroupHtml\(g, idx\)/.test(EL), "the politician grouping helpers are missing");
ok(/class="el-pg-row" data-pg-toggle=/.test(EL) && /aria-expanded=/.test(EL), "politician rows are not expandable buttons");
ok(/g\.items\.map\(function \(it\) \{ return _cardHtml\(it\); \}\)/.test(EL), "a politician group does not render its own receipt cards");
ok(/<div class="el-pg-body" id="' \+ bodyId \+ '"' \+ \(open \? '' : ' hidden'\)/.test(EL), "collapsed groups do not hide their receipts");
ok(/if \(_state\.pol && _state\.pol === g\.id\) return true;/.test(EL) && /if \(_elGroupTotal === 1\) return true;/.test(EL),
  "a single selected politician's group is not auto-expanded");
ok(/PDXIssueColors/.test(EL.slice(EL.indexOf("function _polGroupTopicsHtml"), EL.indexOf("function _polResultGroupHtml"))), "group topic accents do not use the canonical PDXIssueColors");
ok(/\[data-pg-toggle\]/.test(EL) && /_togglePolGroup\(pgBtn\)/.test(EL), "tapping a politician row does not toggle its group");
// Politician typeahead replaces the long dropdown while keeping #el-f-pol as the value holder.
ok(/id="el-f-pol"/.test(HTML), "the politician value holder #el-f-pol is missing");
ok(/function _buildPolTypeahead\(\)/.test(EL) && /id="el-f-pol-q"/.test(EL), "the politician typeahead is not built");
ok(/e\.sel\.dispatchEvent\(ev\)/.test(EL), "choosing a politician in the typeahead does not drive the existing filter");
ok(/_syncPolTypeahead\(false\);/.test(render), "the typeahead does not re-sync after Reset filters or deep links");
ok(/data-polta-id=""[^>]*>All legislators/.test(EL), "the typeahead has no All legislators reset option");
ok(/evidence-locker-hero\.webp/.test(R("app-2.css")) && /class="el-hero /.test(HTML), "the vault hero background is not wired");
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
