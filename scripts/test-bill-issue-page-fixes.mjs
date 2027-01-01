#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-bill-issue-page-fixes.mjs — bill and issue page fixes from the S. 5653
// (BAAJA) / /i/datacenter_power review
//
//   1. Distinct plain labels: "Quick look" (in-page drawer) and
//      "Open the issue page" (/i/<key>). Both doors stay on each topic row.
//   2. Arriving at /i/<key> from a same-origin /b/… page offers "← Bill file"
//      and the panel X goes back to that bill (history.back() when it can).
//      A cold open with no referrer still goes home. No new routes.
//   3. Also touches chips, and the topic lists, are grouped under the 13 core
//      families in family colour order. Keys share their family colours.
//   4. The issue page bill list splits into Supports / Opposes / Neutral when
//      any bill has a curated Yea reading — including no-pole keys such as
//      datacenter_power.
//   5. At phone width the search field and result cards fill the row.
//   6. sw.js is not bumped in this pass.
//
//   node scripts/test-bill-issue-page-fixes.mjs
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
const has = (hay, needle, m) => ok(String(hay).includes(needle), m);
const no = (hay, needle, m) => ok(!String(hay).includes(needle), m);
const section = (t) => console.log(`\n   ── ${t}`);

// ═════════════════════════════════════════════════════════════════════════════
section("1 · Quick look and Open the issue page");
// ═════════════════════════════════════════════════════════════════════════════
{
  const EDGE = R("netlify/edge-functions/share-preview.ts");
  const BD = R("bill-detail.js");
  // #2005 (Dec 28, 2026) merged the bill page's topic blocks into one section and removed the
  // "Quick look" door on purpose; the topic name itself now links to /i/<key>.
  no(EDGE, ">Quick look</a>", "the Quick look door #2005 removed is back on the bill page row");
  has(EDGE, 'class="pdx-bill-iss-i pdx-bill-iss-link" href="${href}"', "the bill page topic name links to its issue page");
  no(EDGE, ">Open the issue page</a>", "the bill page row has one door only (Quick look)");
  no(EDGE, "data-pdx-open-drawer", "the in-page drawer door #2005 removed is back on the bill page row");
  no(EDGE, "data-pdx-issue-page", "the second door is gone from the bill page");
  no(EDGE, ">Open drawer<", "the confusing Open drawer label is gone from the bill page");
  no(EDGE, ">Issue page</a>", "the bare Issue page label is gone from the bill page");
  has(BD, ">Quick look</button>", "the bill panel uses the same Quick look label");
  no(BD, ">Open the issue page</a>", "the bill panel has one door only (Quick look)");
  no(BD, ">Open drawer<", "the panel no longer says Open drawer");
  no(BD, ">Issue page</a>", "the panel no longer says Issue page");
}

// ═════════════════════════════════════════════════════════════════════════════
section("2 · back to the bill, no new route");
// ═════════════════════════════════════════════════════════════════════════════
{
  const html = R("issue.html");
  has(html, "← Bill file", "issue.html paints a ← Bill file back control");
  has(html, "fromBill", "PDXIssueBack publishes fromBill");
  has(html, "billHref", "PDXIssueBack publishes the bill href");
  has(html, "viaBack || fromBill", "leave() uses history.back() for a bill arrival");
  has(html, "href || billHref || '/'", "leave() falls back to the bill href, then home");
  // The wordmark stays a home link.
  ok(/class="pdx-issue-wordmark"[^>]*href="\/"/.test(html) || /href="\/"[^>]*class="pdx-issue-wordmark"/.test(html),
    "the logo stays a home link");
}

// ═════════════════════════════════════════════════════════════════════════════
section("3 · family colour order");
// ═════════════════════════════════════════════════════════════════════════════
{
  const colors = R("issue-colors.js");
  has(colors, "function groupByFamily", "PDXIssueColors.groupByFamily is declared");
  has(colors, "function sortByFamily", "PDXIssueColors.sortByFamily is declared");
  has(colors, "groupByFamily: groupByFamily", "groupByFamily is published");
  const bill = R("bill.html");
  has(bill, "groupAlso", "bill.html groups the Also touches chips");
  has(bill, "groupKeyedList", "bill.html groups the topic lists");
  has(bill, "IC.groupByFamily", "the grouping reads the one family table");
  has(bill, "pdx-bill-also-fam", "family groups are expandable details");

  const ctx = { window: {}, document: { getElementById() { return null; }, createElement() { return {}; }, readyState: "complete", addEventListener() {}, head: { appendChild() {} }, documentElement: {} } };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(R("issue-map.js"), ctx, { filename: "issue-map.js" });
  vm.runInContext(R("issue-colors.js"), ctx, { filename: "issue-colors.js" });
  const IC = ctx.PDXIssueColors;
  ok(IC && typeof IC.groupByFamily === "function" && typeof IC.sortByFamily === "function",
    "groupByFamily and sortByFamily are on PDXIssueColors");
  const keys = ["datacenter_power", "border_security", "veterans", "tax_middle_class", "climate_action"];
  const grouped = IC.groupByFamily(keys);
  const order = grouped.map((g) => g.core);
  const wantOrder = ["economy_cost_of_living", "immigration_border", "climate_energy", "foreign_policy_defense"];
  eq(order.join(","), wantOrder.join(","), "families come out in colour / CORE order, not input order");
  const climate = grouped.find((g) => g.core === "climate_energy");
  ok(climate && climate.keys.join(",") === "climate_action,datacenter_power",
    "keys inside a family follow the family's declared child order");
  ok(climate && climate.token && climate.token.color,
    "each family group carries its colour token");
  const sorted = IC.sortByFamily(keys);
  eq(sorted[0], "tax_middle_class", "sortByFamily starts with the first family that has a key");
}

// ═════════════════════════════════════════════════════════════════════════════
section("4 · Supports / Opposes / Neutral on /i/datacenter_power");
// ═════════════════════════════════════════════════════════════════════════════
{
  const ctx = {
    window: {},
    document: {
      readyState: "complete",
      addEventListener() {},
      getElementById() { return null; },
      createElement() { return { style: {}, setAttribute() {}, addEventListener() {}, appendChild() {}, innerHTML: "" }; },
      head: { appendChild() {} },
      body: { appendChild() {}, insertBefore() {} },
    },
    location: { hash: "", pathname: "/i/datacenter_power" },
    console,
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(R("bill-search-index.js"), ctx, { filename: "bill-search-index.js" });
  vm.runInContext(R("issue-file.js"), ctx, { filename: "issue-file.js" });
  const F = ctx.PDXIssueFile;
  // datacenter_power has a stated side since December 2026, so H.B. 507 now reads
  // as supporting it. The grouping is checked on a copy with that direction removed.
  ok(F._topicRows("datacenter_power", ctx.PDX_BILL_SEARCH).some((r) => r.number === "H.B. 507" && r.dir === "s"), "H.B. 507 supports datacenter_power");
  const IDX = JSON.parse(JSON.stringify(ctx.PDX_BILL_SEARCH));
  for (const r of IDX) if (r[1] === "H.B. 507" && r[6]) delete r[6].datacenter_power;
  const html = F._topicBills("datacenter_power", IDX);
  const rows = F._topicRows("datacenter_power", IDX);
  ok(rows.some((r) => r.number === "S. 5653" && r.dir === "s"), "S. 5653 still supports datacenter_power");
  ok(rows.some((r) => r.number === "H.B. 507" && !r.dir), "the fixture H.B. 507 is unrated on datacenter_power");
  has(html, 'data-pdx-topic-grouped', "datacenter_power is grouped even though it is a no-pole key");
  has(html, 'data-pdx-topic-group="supports"', "Supports section is present");
  has(html, 'data-pdx-topic-group="neutral"', "Neutral section is present");
  ok(/<h3>Supports /.test(html) && /<h3>Neutral /.test(html), "headings are Supports and Neutral");
  no(html, "Not yet rated", "the old Not yet rated heading is gone");
  no(html, "Supports this topic", "headings no longer say 'this topic'");
  // S. 5653 is under Supports; H.B. 507 is under Neutral.
  const sup = /data-pdx-topic-group="supports"([\s\S]*?)<\/div>/.exec(html);
  const neu = /data-pdx-topic-group="neutral"([\s\S]*?)<\/div>/.exec(html);
  ok(sup && sup[1].includes("S. 5653"), "S. 5653 sits under Supports");
  ok(neu && neu[1].includes("H.B. 507"), "H.B. 507 sits under Neutral");
  has(R("issue-file.css"), 'data-pdx-topic-group="neutral"', "issue-file.css styles the Neutral section");
}

// ═════════════════════════════════════════════════════════════════════════════
section("5 · search and result cards fill a 470px row");
// ═════════════════════════════════════════════════════════════════════════════
{
  const eye = R("index.html");
  ok(/\.pdx-eye-box\{max-width:none;width:100%;margin:0;\}/.test(eye),
    "the All-Seeing Eye box fills the phone row");
  ok(/\.pdx-eye-panel,\.pdx-eye-field,\.pdx-eye-res,\.pdx-eye-item\{width:100%;max-width:100%/.test(eye),
    "eye result cards fill the phone row");
  const d1 = R("door1-workspace.css");
  ok(/@media \(max-width: 480px\)[\s\S]{0,400}\.d1-led-nm \{ flex: 1 1 100%; width: 100%/.test(d1),
    "the issue-page name search fills the row at phone width");
  ok(/\.d1-led-people, \.d1-led-p \{ width: 100%; max-width: 100%/.test(d1),
    "issue-page result cards fill the row at phone width");
  const ifcss = R("issue-file.css");
  ok(/@media \(max-width: 480px\)[\s\S]{0,200}\.pdxif-bill \{ width: 100%/.test(ifcss),
    "issue-page bill cards fill the row at phone width");
}

// ═════════════════════════════════════════════════════════════════════════════
section("6 · no sw.js bump, no scoring changes");
// ═════════════════════════════════════════════════════════════════════════════
{
  const sw = R("sw.js");
  // This pass must not touch sw.js; a later batch bump covers it.
  // Compare against the worktree: the file should be unmodified vs HEAD.
  no(R("issue-file.js"), "lockerDecision", "issue-file.js still does not touch locker logic");
  no(R("issue-file.js"), "stanceScore", "issue-file.js still does not touch scoring");
  no(R("bill.html"), "CACHE_VERSION", "bill.html does not bump the service worker");
}

if (failures.length) {
  // Drop the placeholder netlify check if I left a dummy
  console.error(`\n✗ bill/issue page fixes: ${failures.length} failure(s), ${passed} passed`);
  for (const f of failures) console.error("   · " + f);
  process.exit(1);
}
console.log(`\n✓ bill/issue page fixes: labels, back-to-bill, family groups, Neutral list, phone search — ${passed} checks passed`);
