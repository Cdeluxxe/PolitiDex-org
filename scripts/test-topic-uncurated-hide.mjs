#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-topic-uncurated-hide.mjs — uncurated auto-tagged bills stay out of a
// topic's list and share card, and stay in the search index
// ─────────────────────────────────────────────────────────────────────────────
// The served /bill-search-index.js is the committed snapshot plus rows the
// scheduled bill job generated (Blobs "bill-pages", merged at the edge). Those
// extra rows are often auto-tagged with many topics and have no curated side
// and no official bill page. They stay in the data and in search. They do not
// appear on /i/<key>, on the topic share card, or in the library's Bills by
// topic list, until they are curated.
//
// A row is shown on a topic when:
//   • a Yea on it has a curated side for THAT topic (s / o / m), or
//   • bill-official.json already holds a page for it (a docs entry, or an
//     effect / plain line).
// The 123 committed bills with no side all have official pages, so they stay
// (including a legitimately Neutral row such as S. 154 on lands_preserve).
// If the official file has not loaded, nothing is hidden.
//
//   node scripts/test-topic-uncurated-hide.mjs
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const R = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const OFFICIAL = JSON.parse(R("bill-official.json"));
const EXTRA = [
  ["118", "H.Amdt. 1080", "An amendment to prohibit funding to finalize a greenhouse-gas disclosure rule.", "failed", "house", ["climate_action", "lands_keep_public"]],
  ["118", "H.R. 615", "Protecting Access for Hunters and Anglers Act of 2023", "failed", "house", ["lands_keep_public"]],
];

const win = { PDX_BILL_SEARCH: null };
const sandbox = {
  window: win,
  document: { getElementById() { return null; }, createElement() { return { style: {}, setAttribute() {}, addEventListener() {}, appendChild() {}, innerHTML: "" }; }, addEventListener() {}, body: { appendChild() {}, insertBefore() {} } },
  location: { hash: "", pathname: "/i/climate_action" },
  fetch: async (u) => ({ ok: /bill-official\.json/.test(String(u)), json: async () => OFFICIAL }),
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(R("bill-search-index.js"), sandbox);
const COMMITTED = win.PDX_BILL_SEARCH.slice();
ok(Array.isArray(COMMITTED) && COMMITTED.length === 615, "fixture: the committed search index has 615 bill pages");
win.PDX_BILL_SEARCH = COMMITTED.concat(EXTRA);
const SERVED = win.PDX_BILL_SEARCH;
eq(SERVED.length, 617, "fixture: the served-style index is the snapshot (with H.R. 2317) plus two uncurated rows");
ok(SERVED.some((r) => r[1] === "H.Amdt. 1080"), "fixture: the hidden amendment is still in the served index, so search can find it");
vm.runInContext(R("issue-file.js"), sandbox);
const F = win.PDXIssueFile;
ok(F && typeof F._topicBillsOnFile === "function" && typeof F.topicShareData === "function",
  "PDXIssueFile publishes the filter and the share-card data function");

function ids(rows) { return rows.map((r) => `${r.sitting}|${r.number}`); }
function has(rows, number) { return rows.some((r) => r.number === number); }

// ── the raw tagged list still sees the extra rows; the filter drops them ────
{
  const raw = F._topicRows("climate_action", SERVED);
  ok(has(raw, "H.Amdt. 1080"), "the unfiltered tagged list still includes the auto-tagged amendment");
  ok(raw.length === 16, `climate_action tagged rows include the extra (got ${raw.length})`);
  const kept = F._topicBillsOnFile(raw, OFFICIAL);
  ok(!has(kept, "H.Amdt. 1080"), "the amendment is hidden once official pages are applied");
  eq(kept.length, 15, "climate_action keeps its 15 official / sided bills");
  const sides = { s: 0, o: 0, none: 0 };
  kept.forEach((h) => { if (h.dir === "s" || h.dir === "o") sides[h.dir]++; else sides.none++; });
  eq(sides.s, 4, "climate_action: 4 Supports stay");
  eq(sides.o, 11, "climate_action: 11 Opposes stay");
  eq(sides.none, 0, "climate_action: no uncurated Neutral row remains");
}

// ── a committed no-side bill with an official page stays ────────────────────
{
  const raw = F._topicRows("lands_preserve", SERVED);
  const kept = F._topicBillsOnFile(raw, OFFICIAL);
  ok(has(kept, "S. 154"), "S. 154 (Colorado River Basin, no curated side) stays because it has an official page");
  ok(has(kept, "H.R. 302"), "H.R. 302 (Water Rights Protection Act, no side on this topic) stays");
  ok(has(kept, "H.R. 5371"), "H.R. 5371 (a curated mandate page, no side on this topic) stays");
  eq(kept.length, 8, "lands_preserve keeps its 8 official pages (4 Opposes, 4 Neutral, one of them H.R. 2317)");
  eq(kept.filter((h) => h.dir === "o").length, 4, "lands_preserve: 4 Opposes stay");
  eq(kept.filter((h) => !h.dir).length, 4, "lands_preserve: the 4 official Neutral pages stay");
}

// ── a topic whose only served rows are uncurated goes empty ─────────────────
{
  // H.R. 2317 (official page, no side) is on lands_keep_public in the live data and stays listed; this
  // fixture is the topic as it was before it, so the uncurated extras alone are what is tested.
  const FIX = SERVED.filter((r) => r[1] !== "H.R. 2317");
  const raw = F._topicRows("lands_keep_public", FIX);
  ok(raw.length === 2 && has(raw, "H.Amdt. 1080") && has(raw, "H.R. 615"),
    "lands_keep_public is tagged only on the uncurated extras in this fixture");
  const kept = F._topicBillsOnFile(raw, OFFICIAL);
  eq(kept.length, 0, "lands_keep_public keeps no uncurated row");
  const html = F._topicBills("lands_keep_public", FIX, OFFICIAL);
  ok(/No bill pages on file for this topic yet/.test(html), "an emptied topic prints the empty message");
  ok(!/H\.Amdt\. 1080|H\.R\. 615/.test(html), "the emptied list does not name the hidden bills");
  win.PDXShareLinks = { topicCardButtonHtml: (k) => `<button data-pdx-tcard="${k}"></button>` };
  ok(!/data-pdx-tcard/.test(html), "an emptied topic prints no Share button");
  const climate = F._topicBills("climate_action", SERVED, OFFICIAL);
  ok(/15 bills/.test(climate) && !/H\.Amdt\. 1080/.test(climate),
    "climate_action's heading count is the kept 15, and the amendment is not named");
  ok(/data-pdx-tcard="climate_action"/.test(climate), "a topic that still has bills still prints the Share button");
  win.PDXShareLinks = undefined;
}

// ── cost_living is unchanged: every tagged bill already has a side ──────────
{
  const raw = F._topicRows("cost_living", SERVED);
  const kept = F._topicBillsOnFile(raw, OFFICIAL);
  eq(kept.length, raw.length, "cost_living: every tagged bill is kept");
  eq(kept.length, 9, "cost_living keeps 9 bills");
  ok(kept.every((h) => h.dir === "s"), "cost_living: all 9 are Supports");
}

// ── a bill with a curated side, even if it is not in official, is kept ──────
{
  const sided = { sitting: "118", number: "H.Amdt. 9999", title: "A newly curated amendment", dir: "o" };
  ok(F._topicBillOnFile(sided, OFFICIAL), "a curated side is enough, official page or not");
  ok(!F._topicBillOnFile({ sitting: "118", number: "H.Amdt. 1080", title: "x", dir: "" }, OFFICIAL),
    "no side and no official page is hidden");
  ok(F._topicBillOnFile({ sitting: "119", number: "S. 154", title: "x", dir: "" }, OFFICIAL),
    "no side, but an official page, is kept");
}

// ── without official pages, nothing is hidden ───────────────────────────────
{
  const raw = F._topicRows("climate_action", SERVED);
  eq(F._topicBillsOnFile(raw, null).length, raw.length, "a missing official file does not hide rows");
  ok(/H\.Amdt\. 1080/.test(F._topicBills("climate_action", SERVED)),
    "the list helper, given no official file, still prints the amendment");
}

// ── the share-card data uses the same filter ────────────────────────────────
{
  const data = (key) => new Promise((res) => F.topicShareData(key, res));
  const climate = await data("climate_action");
  ok(climate && Array.isArray(climate.rows), "topicShareData returns rows for climate_action");
  eq(climate.rows.length, 15, "topicShareData hides the uncurated climate amendment");
  ok(!climate.rows.some((r) => r.number === "H.Amdt. 1080"), "the amendment is not on the climate card");
  eq(climate.rows.filter((r) => r.dir === "s").length, 4, "the climate card keeps 4 Supports");
  eq(climate.rows.filter((r) => r.dir === "o").length, 11, "the climate card keeps 11 Opposes");
  const lands = await data("lands_keep_public");
  eq(lands.rows.length, 1, "topicShareData lists only H.R. 2317 (an official page, no side) on lands_keep_public");
  ok(lands.rows.length === 1 && lands.rows[0].number === "H.R. 2317" && !lands.rows[0].dir, "H.R. 2317 is on the lands_keep_public card as Neutral");
  const empty = await data("death_penalty");
  eq(empty.rows.length, 0, "topicShareData leaves a topic with no official page empty");
  const preserve = await data("lands_preserve");
  eq(preserve.rows.length, 8, "topicShareData keeps all 8 official lands_preserve pages (the 7 plus H.R. 2317)");
  ok(preserve.rows.some((r) => r.number === "S. 154" && !r.dir), "S. 154 stays on the lands_preserve card as Neutral");
}

// ── the search index itself is not rewritten ────────────────────────────────
{
  eq(win.PDX_BILL_SEARCH, SERVED, "the filter does not replace the search index");
  eq(win.PDX_BILL_SEARCH.length, 617, "the served index still holds the uncurated rows");
  ok(win.PDX_BILL_SEARCH.some((r) => r[1] === "H.Amdt. 1080" && r[5].indexOf("climate_action") >= 0),
    "search can still find H.Amdt. 1080 under climate_action");
}

// ── source: search, bill pages, sitemap, data files and scoring are untouched
{
  const src = R("issue-file.js") + "\n" + R("digital-library.js");
  ok(/topicBillsOnFile|topicBillOnFile/.test(src), "the filter lives in the topic-list surfaces");
  ok(!/PDX_BILL_SEARCH\s*=/.test(R("issue-file.js").replace(/^\/\/.*$/gm, "")),
    "issue-file.js does not rewrite the search index");
  const sw = /const CACHE_VERSION = 'v(\d+)';/.exec(R("sw.js"));
  ok(sw, "sw.js still has a cache version");
}

if (failures.length) {
  console.log(`\n✗ topic uncurated hide: ${failures.length} failure(s), ${passed} passed`);
  failures.forEach((f) => console.log("   · " + f));
  process.exit(1);
}
console.log(`\n✓ topic uncurated hide: all ${passed} assertions passed`);
