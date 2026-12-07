#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-bill-title-display.mjs — amendment titles, the cut_spending note, and
// the phone hero lockup
//
//   1. DISPLAY HELPER. When a measure title starts with its own number and
//      names a sponsor, the printed line is
//      "H.Amdt. 232: Rep. Bost's amendment to H.R. 8598" (Sen. for S.Amdt.).
//      A description after a dash is kept. With no sponsor, the duplicated
//      number is dropped. Ordinary bills are unchanged. Data is not rewritten.
//   2. TOPIC SHEET. /i/<key> uses the helper on the bill list, and prints the
//      cut_spending reader note only on that key. The label, chip and scope
//      sentence are left alone.
//   3. PHONE HERO. At max-width 639px the logo/headline lockup is centered
//      and leftover viewport space is not piled above it. The clearance
//      variable is unchanged.
//
//   node scripts/test-bill-title-display.mjs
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
const has = (hay, needle, m) => ok(String(hay).includes(needle), `${m} — missing ${JSON.stringify(needle)}`);
const hasNot = (hay, needle, m) => ok(!String(hay).includes(needle), `${m} — found ${JSON.stringify(needle)}`);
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
    location: { hash: "", pathname: "/i/cut_spending", href: "https://politidex.fyi/i/cut_spending" },
    console,
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  return ctx;
}

const NOTE = "These bills cut or cap federal spending. Whether a cut targets waste is your call.";

// ═════════════════════════════════════════════════════════════════════════════
section("1 · PDXBillTitle helper");
// ═════════════════════════════════════════════════════════════════════════════
{
  const ctx = sandbox();
  vm.runInContext(R("bill-title-display.js"), ctx, { filename: "bill-title-display.js" });
  const T = ctx.PDXBillTitle;
  ok(T && typeof T.title === "function" && typeof T.line === "function",
    "PDXBillTitle.title and .line are published");

  eq(T.line("H.Amdt. 232", "H.Amdt. 232 (Bost) to H.R. 8598"),
    "H.Amdt. 232: Rep. Bost's amendment to H.R. 8598",
    "House amendment with a sponsor, no description");
  eq(T.title("H.Amdt. 232", "H.Amdt. 232 (Bost) to H.R. 8598"),
    "Rep. Bost's amendment to H.R. 8598",
    "title() drops the leading number so a separate number span does not double it");

  eq(T.line("H.Amdt. 232", "H.Amdt. 232 (Boebert) to H.R. 8595 — eliminate funding for the Fulbright Program"),
    "H.Amdt. 232: Rep. Boebert's amendment to H.R. 8595 — eliminate funding for the Fulbright Program",
    "House amendment keeps the description after the dash");

  eq(T.line("S.Amdt. 14", "S.Amdt. 14 (Cornyn) to S. 5"),
    "S.Amdt. 14: Sen. Cornyn's amendment to S. 5",
    "Senate amendment uses Sen.");

  eq(T.line("H.Amdt. 99", "H.Amdt. 99 — Amendment repeals the 2002 and 1991 AUMFs."),
    "H.Amdt. 99: Amendment repeals the 2002 and 1991 AUMFs.",
    "no sponsor in the title: drop the duplicated number, keep the rest");
  eq(T.title("H.Amdt. 99", "H.Amdt. 99 — Amendment repeals the 2002 and 1991 AUMFs."),
    "Amendment repeals the 2002 and 1991 AUMFs.",
    "title() for a no-sponsor amendment is the rest only");

  eq(T.line("H.R. 1", "One Big Beautiful Bill Act"),
    "H.R. 1 — One Big Beautiful Bill Act",
    "an ordinary bill is still number — title");
  eq(T.title("H.R. 1", "One Big Beautiful Bill Act"),
    "One Big Beautiful Bill Act",
    "an ordinary bill title is left alone");

  eq(T.line("S.Amdt. 1354", "Kennedy amendment prohibiting VA reporting of fiduciary determinations to NICS"),
    "S.Amdt. 1354 — Kennedy amendment prohibiting VA reporting of fiduciary determinations to NICS",
    "a title that does not start with the number is left alone");

  eq(T.line("H.Amdt. 232", "H.Amdt. 232"),
    "H.Amdt. 232",
    "title that is only the number stays a single number");
}

// ═════════════════════════════════════════════════════════════════════════════
section("2 · topic sheet uses the helper and the cut_spending note");
// ═════════════════════════════════════════════════════════════════════════════
{
  const html = R("issue.html");
  ok(/<script defer src="\/bill-title-display\.js">/.test(html),
    "issue.html loads /bill-title-display.js");

  const ctx = sandbox();
  vm.runInContext(R("bill-title-display.js"), ctx, { filename: "bill-title-display.js" });
  vm.runInContext(R("issue-map.js"), ctx, { filename: "issue-map.js" });
  vm.runInContext(R("issue-scope.js"), ctx, { filename: "issue-scope.js" });
  vm.runInContext(R("issue-page.js"), ctx, { filename: "issue-page.js" });
  const IP = ctx.PDXIssuePage;
  ok(IP && typeof IP.headHtml === "function" && typeof IP.rowHtml === "function",
    "PDXIssuePage is published");
  ok(IP.TOPIC_NOTES && IP.TOPIC_NOTES.cut_spending === NOTE,
    "TOPIC_NOTES.cut_spending is the approved reader note");

  const cutHead = IP.headHtml("cut_spending", null);
  has(cutHead, NOTE, "cut_spending header is missing the reader note");
  has(cutHead, 'class="pdxip-topicnote"', "cut_spending note is not in .pdxip-topicnote");
  const scope = ctx.PDXIssueScope.read("cut_spending");
  ok(scope && scope.inn && !scope.inn.includes("Whether a cut targets waste"),
    "the locked scope sentence was rewritten — it must stay as issue-scope.js wrote it");
  has(cutHead, scope.inn, "cut_spending header dropped the locked scope sentence");
  const map = ctx.ISSUE_MAP.cut_spending;
  ok(map && /Cut Federal Spending/.test(map.label || ""),
    "cut_spending label was changed");
  hasNot(cutHead, "Utah-first", "banned wording in the cut_spending header");

  const otherHead = IP.headHtml("national_debt", null);
  hasNot(otherHead, NOTE, "the cut_spending note leaked onto another topic");

  has(R("issue-file.js"), "pdxif-topicnote", "issue-file.js does not print the reader note on the live /i/ sheet");
  has(R("issue-file.js"), NOTE, "issue-file.js is missing the cut_spending reader note");
  has(R("issue-file.css"), ".pdxif-topicnote", "issue-file.css has no rule for the reader note");

  const row = IP.rowHtml({
    number: "H.Amdt. 232",
    title: "H.Amdt. 232 (Boebert) to H.R. 8595 — eliminate funding for the Fulbright Program",
    sitting: "119",
    subject: true,
    rolls: 1,
    roll: { chamber: "house", date: "2026-07-15", yea: 0, nay: 0, result: "failed" },
    key: "cut_spending"
  });
  // esc() turns a straight apostrophe into &#39; in HTML.
  has(row, "Rep. Boebert&#39;s amendment to H.R. 8595 — eliminate funding for the Fulbright Program",
    "topic sheet title span does not use the rewritten amendment title");
  has(row, "H.Amdt. 232: Rep. Boebert&#39;s amendment to H.R. 8595",
    "topic sheet aria-label does not use the colon form");
  hasNot(row, "H.Amdt. 232 — H.Amdt. 232",
    "topic sheet still doubles the amendment number with an em dash");
  const ttl = /class="pdxip-ttl">([^<]*)</.exec(row);
  ok(ttl && !ttl[1].startsWith("H.Amdt. 232"),
    "the title span still starts with the measure number: " + (ttl && ttl[1]));
}

// ═════════════════════════════════════════════════════════════════════════════
section("3 · other surfaces load the helper; phone hero is centered and trimmed");
// ═════════════════════════════════════════════════════════════════════════════
{
  for (const f of ["index.html", "bill.html", "library.html"]) {
    ok(new RegExp(`<script defer src="/bill-title-display\\.js">`).test(R(f)),
      f + " loads /bill-title-display.js");
  }
  has(R("all-seeing-eye.js"), "PDXBillTitle", "search does not call PDXBillTitle");
  has(R("share-record-image.js"), "PDXBillTitle", "bill lens does not call PDXBillTitle");
  has(R("issue-file.js"), "PDXBillTitle", "issue-file bill list does not call PDXBillTitle");

  const html = R("index.html");
  const css = html.replace(/\/\*[\s\S]*?\*\//g, " ");
  const phoneBlock = /@media\s*\(\s*max-width:\s*639px\s*\)\s*\{([\s\S]*?)\n    \}/.exec(css);
  ok(phoneBlock, "the phone hero media query is no longer recognisable in index.html");
  if (phoneBlock) {
    const block = phoneBlock[1];
    ok(/#hero\s*>\s*\.hero-stack-top\s*\{[^}]*margin-top\s*:\s*0/.test(block),
      "phone hero does not set margin-top: 0 on .hero-stack-top, so leftover space can still pool above the logo");
    ok(/#hero\s*>\s*\.hero-stack-top\s*\{[^}]*text-align\s*:\s*center/.test(block) ||
        /#hero\s*>\s*\.hero-brand\s*\{[^}]*text-align\s*:\s*center/.test(block),
      "phone hero does not center the logo / brand lockup");
  }
  ok(/#hero\s*\{\s*padding-top\s*:\s*var\(\s*--pdx-hero-top\s*\)/.test(css),
    "hero top padding must still read var(--pdx-hero-top)");
  ok(!/@media\s*\(\s*max-width:\s*639px\s*\)[^{]*\{[^}]*#hero\s*\{[^}]*padding-top/.test(phoneBlock[1]),
    "the phone block must not add a second #hero padding-top; clearance stays on --pdx-hero-top");
  // The change must not touch the record card carousel source.
  ok(!R("hero-showcase.js").includes("PDXBillTitle"),
    "hero-showcase.js was edited; this PR should leave the record card carousel alone");
}

if (failures.length) {
  console.error(`\n✗ bill title display — ${failures.length} failure(s):`);
  failures.forEach((f) => console.error("  • " + f));
  process.exit(1);
}
console.log(`\n✓ bill title display — ${passed} assertions passed`);
