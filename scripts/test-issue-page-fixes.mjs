#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-issue-page-fixes.mjs — /i/<key> fits a phone, has a definition, and
// labels each bill's direction
//
//   1. OVERFLOW. issue.html has no leftover comment text after a closed
//      `-->` (the 764px "═══" leak that widened the layout past 470px).
//   2. DEFINITIONS. Every key in ISSUE_MAP has a written scope sentence
//      (`inn`) or a one-line definition (`def`). The definitions are plain
//      and carry no banned wording. "No definition on file yet." is kept as
//      a fallback and is not printed for any register key.
//   3. DIRECTION LABELS. "All bills that touch this topic" prints a Supports
//      / Opposes / Mixed pill from the existing curated mapping, and prints
//      nothing when the direction is unknown. Display only.
//   4. HOW TO READ THIS PAGE. The badge explainer is a closed <details> at
//      the foot of the measure list, not above the first card.
//   5. sw.js is on v648 or later.
//
//   node scripts/test-issue-page-fixes.mjs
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
const section = (t) => console.log(`\n   ── ${t}`);

function sandbox() {
  const ctx = {
    document: {
      readyState: "complete",
      addEventListener() {},
      getElementById() { return null; },
      createElement() {
        return { style: {}, setAttribute() {}, addEventListener() {}, appendChild() {}, innerHTML: "" };
      },
      head: { appendChild() {} },
      body: { appendChild() {}, insertBefore() {} },
    },
    location: { hash: "", pathname: "/i/datacenter_power", href: "https://politidex.fyi/i/datacenter_power" },
    console,
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  return ctx;
}

// ═════════════════════════════════════════════════════════════════════════════
section("1 · no leftover comment text in issue.html");
// ═════════════════════════════════════════════════════════════════════════════
{
  const html = R("issue.html");
  const body = html.slice(html.indexOf("<body"));
  // A closed comment followed by a line of box-drawing characters (the v648 leak).
  const leak = /-->\s*\n\s*[═─━]{3,}/.test(body);
  ok(!leak, "issue.html body has a leftover ═══ line after a closed comment");
  // Visible body text (comments stripped) must not contain a long unbreakable rule.
  // Box-drawing rules inside <script> and <style> comments are not page text.
  const visible = body.replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[\s\S]*?<\/style>/gi, "");
  ok(!/[═]{8,}/.test(visible), "a long ═ run is still visible in issue.html's body");
  ok(/<script defer src="\/issue-scope\.js">/.test(html) || /src="\/issue-scope\.js"/.test(html),
    "issue.html still loads issue-scope.js");
}

// ═════════════════════════════════════════════════════════════════════════════
section("2 · every issue key has a one-line definition");
// ═════════════════════════════════════════════════════════════════════════════
const ctx = sandbox();
vm.runInContext(R("issue-map.js"), ctx, { filename: "issue-map.js" });
vm.runInContext(R("issue-scope.js"), ctx, { filename: "issue-scope.js" });
const S = ctx.PDXIssueScope;
const MAP = ctx.ISSUE_MAP;
ok(S && typeof S.read === "function", "PDXIssueScope.read is published");
ok(S.DEFS && typeof S.DEFS === "object", "PDXIssueScope.DEFS is published");
eq(S.NO_DEF, "No definition on file yet.", "the fallback wording is unchanged");

const keys = Object.keys(MAP);
ok(keys.length >= 100, `ISSUE_MAP still holds the register (${keys.length})`);
const written = [];
const missing = [];
for (const k of keys) {
  const r = S.read(k);
  ok(!!r, `${k}: not in the register`);
  if (!r) continue;
  const line = (r.inn && String(r.inn).trim()) || (r.def && String(r.def).trim()) || "";
  if (line) written.push(k);
  else missing.push(k);
  const card = S.cardHtml(k) || "";
  if (line) {
    const shown = line.slice(0, 40).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    ok(card.includes(shown) || card.includes(line.slice(0, 40)), `${k}: the ⓘ card does not carry its definition`);
    ok(!card.includes(S.NO_DEF), `${k}: the ⓘ card still says the definition is missing`);
  }
}
eq(missing.length, 0, `keys with no definition: ${missing.join(", ")}`);
console.log(`      ${written.length}/${keys.length} keys have a scope sentence or a one-line definition`);

const BANNED = /\b(utah-first|equity)\b/i;
for (const [k, v] of Object.entries(S.DEFS)) {
  ok(typeof v === "string" && v.length >= 20 && v.length <= 220, `${k}: definition length is off (${(v || "").length})`);
  ok(!BANNED.test(v), `${k}: definition carries banned wording`);
  ok(!/\b(yea_supports|lockerDecision|stanceScore|promoteToLive)\b/.test(v), `${k}: definition names scoring internals`);
  ok(keys.includes(k), `${k}: DEFS entry is not in ISSUE_MAP`);
}
ok(Object.keys(S.DEFS).length >= 80, `DEFS covers the keys with no scope sentence (${Object.keys(S.DEFS).length})`);

// The two pages from Colt's videos.
eq(S.read("enviro_balance").def.slice(0, 24), "A middle-ground view on ",
  "Practical Stewardship has a plain definition");
ok(/Who pays for the electricity data centers use/.test(S.read("datacenter_power").def || ""),
  "Data Centers, Power & Ratepayers has a plain definition");

// issue-file letterhead uses the definition, not the blank.
{
  const src = R("issue-file.js");
  ok(/r && r\.def/.test(src) && /is-def/.test(src), "issue-file.js prints a written definition in the letterhead");
  ok(!/NO_DEF/.test(src) || /r\.def/.test(src), "issue-file.js still has a path for the blank");
}

// ═════════════════════════════════════════════════════════════════════════════
section("3 · direction labels on All bills that touch this topic");
// ═════════════════════════════════════════════════════════════════════════════
vm.runInContext(R("bill-search-index.js"), ctx, { filename: "bill-search-index.js" });
vm.runInContext(R("issue-file.js"), ctx, { filename: "issue-file.js" });
const F = ctx.PDXIssueFile;
ok(F && typeof F._topicBills === "function" && typeof F._topicRows === "function",
  "PDXIssueFile publishes the topic-bills helpers");

function dirOf(rows, number) {
  const r = (rows || []).find((x) => x.number === number);
  return r ? r.dir : undefined;
}
function cardOf(html, sitting, number) {
  const href = `/b/${encodeURIComponent(sitting)}/${encodeURIComponent(number)}`.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`<li class="pdxif-bill[^"]*"[^>]*>(?:(?!</li>)[\\s\\S])*href="${href}(?:#[^"]*)?"(?:(?!</li>)[\\s\\S])*</li>`);
  return (html.match(re) || [""])[0];
}

{
  // datacenter_power has a stated side since December 2026. The unrated case is
  // checked on a copy with H.B. 507's direction removed.
  eq(dirOf(F._topicRows("datacenter_power", ctx.PDX_BILL_SEARCH), "H.B. 507"), "s", "H.B. 507's direction on datacenter_power is in the search index");
  const IDX = JSON.parse(JSON.stringify(ctx.PDX_BILL_SEARCH));
  for (const r of IDX) if (r[1] === "H.B. 507" && r[6]) delete r[6].datacenter_power;
  const rows = F._topicRows("datacenter_power", IDX);
  const html = F._topicBills("datacenter_power", IDX);
  ok(rows.length >= 2, "datacenter_power has bill pages");
  eq(dirOf(rows, "S. 5653"), "s", "S. 5653's ledger direction on datacenter_power is in the search index");
  eq(dirOf(rows, "H.B. 507"), "", "H.B. 507 has no curated direction on datacenter_power");
  ok(/data-pdx-dir="supports"[^>]*>Supports<\/span>/.test(html),
    "datacenter_power prints a Supports pill on the bill that has one");
  ok(html.includes("S. 5653") && html.includes("H.B. 507"), "both bills are still linked");
  const li5653 = cardOf(html, "119", "S. 5653");
  const li507 = cardOf(html, "2026GS", "H.B. 507");
  ok(!!li5653 && !!li507, "both bills render as pdxif-bill cards");
  ok(/data-pdx-bill-dir="supports"/.test(li5653) && /class="pdxif-bill is-supports"/.test(li5653),
    "S. 5653's card is tinted Supports");
  // The pill is the first thing on the card, above the title link.
  ok(/data-pdx-dir="supports"[\s\S]*?<a href="\/b\/119\/S\.%205653(?:#[^"]*)?">/.test(li5653),
    "the Supports pill sits above the title on S. 5653");
  ok(!/data-pdx-dir=/.test(li507) && !/data-pdx-bill-dir=/.test(li507) && /class="pdxif-bill"/.test(li507),
    "H.B. 507, with no direction, has no pill and no tint");
  ok(html.includes('title="A yea vote supports this issue"'), "the pill's tip is the mapping's own wording");
}

{
  const html = F._topicBills("enviro_balance", ctx.PDX_BILL_SEARCH);
  const rows = F._topicRows("enviro_balance", ctx.PDX_BILL_SEARCH);
  ok(rows.some((r) => r.number === "S. 5653" && r.dir === "s"),
    "S. 5653's ledger direction on enviro_balance is in the search index");
  const li5653 = cardOf(html, "119", "S. 5653");
  ok(/data-pdx-dir="supports"[\s\S]*?<a href="\/b\/119\/S\.%205653(?:#[^"]*)?">/.test(li5653),
    "enviro_balance still shows the mapping pill above the title, even though it is a *_balance key");
  const unknown = rows.filter((r) => !r.dir);
  ok(unknown.length >= 1, "enviro_balance has at least one bill with no direction");
  for (const r of unknown) {
    const li = cardOf(html, r.sitting, r.number);
    ok(!!li, `${r.number} on enviro_balance still renders as a card`);
    ok(!/data-pdx-dir=/.test(li) && !/data-pdx-bill-dir=/.test(li) && !/is-supports|is-opposes|is-mixed/.test(li),
      `${r.number} on enviro_balance has no direction and must have no pill or tint`);
  }
}

{
  // A key with many rated bills still lists every bill, and a pill only where rated.
  const html = F._topicBills("veterans", ctx.PDX_BILL_SEARCH);
  const rows = F._topicRows("veterans", ctx.PDX_BILL_SEARCH);
  const rated = rows.filter((r) => r.dir === "s" || r.dir === "o" || r.dir === "m");
  const pillN = (html.match(/data-pdx-dir="/g) || []).length;
  eq(pillN, rated.length, "veterans: one pill per rated bill, none for the unrated");
  ok(html.includes("H.R. 8469"), "veterans still lists the mandate VA bill");
}

ok(/\.pdxif-dir/.test(R("issue-file.css")) && /\.pdxif-dir\.is-supports/.test(R("issue-file.css")),
  "issue-file.css styles the Supports / Opposes pills");
ok(/\.pdxif-bill\.is-supports/.test(R("issue-file.css")) && /\.pdxif-bill\.is-opposes/.test(R("issue-file.css")) && /\.pdxif-bill\.is-mixed/.test(R("issue-file.css")),
  "issue-file.css tints Supports green, Opposes red and Mixed amber");
ok(!/\b(lockerDecision|stanceScore|promoteToLive)\b/.test(R("issue-file.js")),
  "issue-file.js still does not touch locker or scoring logic");

// ═════════════════════════════════════════════════════════════════════════════
section("4 · How to read this page is folded at the bottom");
// ═════════════════════════════════════════════════════════════════════════════
{
  const src = R("door1-workspace.js");
  ok(/<details class="d1-led-how"/.test(src) && /How to read this page/.test(src),
    "door1-workspace.js has a closed How to read this page fold");
  const howAt = src.indexOf('<details class="d1-led-how"');
  const headAt = src.indexOf(">Bills on this topic</h2>");
  const bandsAt = src.lastIndexOf("measureBands(led.measures).map", howAt);
  ok(howAt > 0 && headAt > 0 && howAt > headAt, "the fold sits after the Bills on this topic heading");
  ok(bandsAt > 0 && howAt > bandsAt, "the fold sits after the measure bands, not above the first card");
  ok(/every measure above is in/.test(src), "the explainer now refers to the list above it");
  ok(!/d1-led-bnote">On-axis means[\s\S]{0,400}measureBands\(led\.measures\)/.test(src),
    "the On-axis explainer is no longer printed above the measure bands");
  ok(/\.d1-led-how/.test(R("door1-workspace.css")), "door1-workspace.css styles the fold");
}

// ═════════════════════════════════════════════════════════════════════════════
section("5 · cache bump");
// ═════════════════════════════════════════════════════════════════════════════
{
  const sw = R("sw.js");
  const ver = /const CACHE_VERSION = 'v(\d+)'/.exec(sw);
  ok(sw.includes("// v648 -") && ver && Number(ver[1]) >= 648, "sw.js logs the v648 bump and is on v648 or later");
}

if (failures.length) {
  console.error(`\n✗ issue page fixes: ${failures.length} failure(s), ${passed} passed`);
  for (const f of failures.slice(0, 40)) console.error("   · " + f);
  process.exit(1);
}
console.log(`\n✓ issue page fixes: /i/<key> fits, every key has a definition, and bills carry their mapping pill — ${passed} checks passed`);
