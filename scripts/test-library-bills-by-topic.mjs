#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-library-bills-by-topic.mjs — /library opens on Legislation, and a picked
// topic lists its bills grouped by the curated direction already on file.
//
//   1. Legislation is the first tab and the default on the /library document
//      only; the archive stays the default anywhere else, and ?mode=library
//      still reaches it.
//   2. The topic picker offers issue-register keys that bill pages touch.
//   3. A picked topic groups Supports / Opposes / Mixed from r[6] of
//      bill-search-index.js, then a plain "Not yet rated" group; cards link /b/,
//      the topic links /i/<key>. Tinted classes only where a direction exists.
//   4. Display only: the block never writes a direction or touches scoring.
//   5. sw.js is on v655 or later.
//
//   node scripts/test-library-bills-by-topic.mjs
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const has = (s, n, m) => ok(String(s).includes(n), m);
const section = (t) => console.log(`\n   ── ${t}`);

const SRC = R("digital-library.js");

section("1 · Legislation first, and the default on /library");
{
  const modes = SRC.match(/var modes = \[([^\]]+)\]/);
  ok(!!modes, "the mode list moved");
  ok(modes && modes[1].indexOf("'legislation'") < modes[1].indexOf("'library'"), "Legislation is not the first tab");
  ok(/mode: \(function \(\) \{ try \{ return window\.__PDX_LIBRARY_DOC \? 'legislation' : 'library'; \}/.test(SRC),
    "the default mode is not Legislation-on-/library, archive elsewhere");
  ok(/if \(_state\.mode === 'legislation'\) setMode\('legislation'\);\s*else applyBrowse\(\);\s*_built = true;/.test(SRC),
    "render() does not paint the Legislation chrome when it is the default");
  has(R("library.html"), "window.__PDX_LIBRARY_DOC = true", "library.html no longer flags itself as the library document");
  has(R("library.html"), "if (out && out.mode !== 'legislation') out.mode = 'library';",
    "the address seam no longer maps ?mode=library (or an archive filter) to the archive");
}

// Pull the Bills-by-topic block out of the IIFE and run it with small stubs.
const from = SRC.indexOf("  // ── Bills by topic");
const to = SRC.indexOf("  function billIsFollowed(b) {");
ok(from > 0 && to > from, "the Bills-by-topic block moved");
const BLOCK = SRC.slice(from, to);

function boot(rows, issueMap) {
  const ctx = {
    window: {}, console,
    document: { getElementById() { return null; }, createElement() { return {}; }, head: { appendChild() {} } },
  };
  ctx.window.PDX_BILL_SEARCH = rows;
  ctx.window.ISSUE_MAP = issueMap;
  vm.createContext(ctx);
  const pre = `
    var esc = function (s) { return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); };
    var escAttr = esc;
    var G = function (n) { return window[n]; };
    var issueLabel = function (k) { return String(k); };
    var billChamberLabel = function (c) { return c === 'house' ? 'House' : c === 'senate' ? 'Senate' : c; };
    var billStatusLabel = function (s) { return s; };
    var _state = { mode: 'legislation' };
    var renderBillFacets = function () {};
  `;
  vm.runInContext(pre + BLOCK + `
    this.__t = { topicBills: topicBills, topicChoices: topicChoices, topicGroupHtml: topicGroupHtml,
      topicCardHtml: topicCardHtml, topicPickHtml: topicPickHtml, setRows: function (r) { _topicRows = r; },
      setOfficial: function (d) { _topicOfficial = d; } };`, ctx);
  ctx.__t.setRows(rows);
  return ctx.__t;
}

const ROWS = [
  ["119", "H.R. 10", "Alpha Act", "introduced", "house", ["gun_safety", "housing"], { gun_safety: "s" }],
  ["118", "S. 5", "Beta Act", "failed", "senate", ["gun_safety"], { gun_safety: "o" }],
  ["119", "H.R. 11", "Gamma Act", "enacted", "house", ["gun_safety"], { gun_safety: "m" }],
  ["119", "H.R. 12", "Delta Act", "introduced", "house", ["gun_safety"]],
  ["2025GS", "H.B. 1", "State Bill", "failed", "house", ["gun_safety", "not_in_register"], {}],
];
const MAP = { gun_safety: { label: "Gun Safety" }, housing: { label: "Housing" } };

section("2 · the picker offers register topics that bills touch");
{
  const t = boot(ROWS, MAP);
  const ch = t.topicChoices();
  eq(ch.map((c) => c.k).join(","), "gun_safety,housing", "topic list is not register keys with bills, sorted by label");
  eq(ch[0].n, 5, "topic count is not the number of bill pages that touch it");
  const pick = t.topicPickHtml();
  has(pick, 'data-topic-pick', "the picker select is missing");
  has(pick, ">Gun Safety (5)</option>", "the picker does not show the register label and count");
  ok(!/not_in_register/.test(pick), "a key outside the issue register is offered");
}

section("3 · grouped by curated direction, linked to /b/ and /i/");
{
  const t = boot(ROWS, MAP);
  const list = t.topicBills("gun_safety");
  eq(list.length, 5, "not every bill touching the topic is listed");
  const dirs = {}; list.forEach((b) => { dirs[b.number] = b.dir; });
  eq(dirs["H.R. 10"], "s", "a Supports reading was not carried from r[6]");
  eq(dirs["S. 5"], "o", "an Opposes reading was not carried from r[6]");
  eq(dirs["H.R. 11"], "m", "a Mixed reading was not carried");
  eq(dirs["H.R. 12"], "", "a bill with no r[6] got a direction");
  eq(dirs["H.B. 1"], "", "a bill with an empty r[6] got a direction");
  const sup = t.topicGroupHtml("s", list.filter((b) => b.dir === "s"));
  has(sup, 'data-topic-group="supports"', "Supports group is not marked");
  has(sup, 'class="dlib-tbill is-supports"', "a Supports card is not tinted");
  has(sup, 'href="/b/119/H.R.%2010"', "a card does not link its /b/ page");
  const opp = t.topicGroupHtml("o", list.filter((b) => b.dir === "o"));
  has(opp, 'class="dlib-tbill is-opposes"', "an Opposes card is not tinted");
  const un = t.topicGroupHtml("", list.filter((b) => !b.dir));
  has(un, 'data-topic-group="unrated"', "the neutral group is not marked");
  has(un, "Not yet rated", "the neutral group is not labelled Not yet rated");
  ok(!/is-supports|is-opposes|is-mixed|dlib-tdir/.test(un), "an unrated card carries a tint or a pill");
  has(t.topicCardHtml(list.find((b) => b.number === "H.B. 1")), "2025GS · House", "a state sitting is printed as a Congress");
  ok(!/2025GSth/.test(t.topicCardHtml(list.find((b) => b.number === "H.B. 1"))), "a state sitting is printed as a Congress");
  has(t.topicCardHtml(list.find((b) => b.number === "S. 5")), "118th Congress", "a federal sitting is not printed as its Congress");
  has(BLOCK, "<h3><a href=\"/i/' + encodeURIComponent(k) + '\">", "the topic heading does not link /i/<key>");
  has(BLOCK, "var TOPIC_GROUP_ORDER = ['s', 'o', 'm', ''];", "groups are not ordered Supports, Opposes, Mixed, Not yet rated");
  // Folding: a long group shows 12 and folds the rest.
  const many = Array.from({ length: 15 }, (_, i) => ({ sitting: "119", number: "H.R. " + (100 + i), title: "", status: "", chamber: "house", dir: "s" }));
  const g = t.topicGroupHtml("s", many);
  eq((g.match(/<li class="dlib-tbill/g) || []).length, 15, "folded cards are dropped instead of tucked away");
  has(g, "Show all 15", "a long group is not folded");
}

section("4 · display only");
{
  ok(!/PDX_BILL_SEARCH\s*=[^=]|\[6\]\s*=[^=]|\.dir\s*=[^=]/.test(BLOCK), "the block writes a direction or the index");
  ok(!/score|promot|locker/i.test(BLOCK.replace(/^\s*\/\/.*$/gm, "")), "the block reaches for scoring, promotion or the locker");
  ok(!/XMLHttpRequest|localStorage\.setItem/.test(BLOCK), "the block makes a network write or persists state");
  ok(/fetch\('\/bill-official\.json'/.test(BLOCK), "the official bill pages are not read from bill-official.json");
  ok(!/fetch\((?!['"]\/bill-official\.json['"])/.test(BLOCK), "the block fetches something other than the official bill pages");
}

section("5 · uncurated auto-tagged rows stay out of the topic list, not out of the index");
{
  const t = boot(ROWS.concat([
    ["118", "H.Amdt. 1080", "An uncurated climate amendment", "failed", "house", ["gun_safety", "climate_action"]],
  ]), Object.assign({ climate_action: { label: "Climate Action" } }, MAP));
  eq(t.topicBills("gun_safety").length, 6, "without official pages loaded, the uncurated amendment is already hidden");
  t.setOfficial({ docs: { "119|H.R. 10": {}, "118|S. 5": {}, "119|H.R. 11": {}, "119|H.R. 12": {}, "2025GS|H.B. 1": {} } });
  const list = t.topicBills("gun_safety");
  eq(list.length, 5, "an official-file bill was dropped, or an uncurated amendment was kept");
  ok(!list.some((b) => b.number === "H.Amdt. 1080"), "an uncurated amendment with no official page is still listed");
  ok(list.some((b) => b.number === "H.R. 12" && b.dir === ""), "a no-side bill that has an official page was hidden");
  const ch = t.topicChoices();
  eq(ch.find((c) => c.k === "gun_safety").n, 5, "the picker count still includes the uncurated amendment");
  eq((ch.find((c) => c.k === "climate_action") || {}).n, undefined, "a topic that only has an uncurated bill is still offered");
}

section("6 · sw bump");
{
  const m = R("sw.js").match(/const CACHE_VERSION = 'v(\d+)';/);
  ok(m && Number(m[1]) >= 655, "sw.js is not on v655 or later");
}

if (failures.length) {
  console.log(`\n✗ library bills by topic: ${failures.length} failure(s), ${passed} passed`);
  failures.forEach((f) => console.log("   · " + f));
  process.exit(1);
}
console.log(`\n✓ library bills by topic: all ${passed} assertions passed`);
