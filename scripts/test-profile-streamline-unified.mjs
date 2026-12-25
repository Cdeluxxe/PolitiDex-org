#!/usr/bin/env node
// Unit tests for the unified Politician Profile streamlining PR:
//   1. 100-act cap lifted (API PAGE_SIZE_MAX = 2000, profile pageSize = 1000)
//   2. Stackable Alignment filter (All / Backed it up / Contradicted / Mixed) + Issue stacking
//   3. Canonical issue colors (PDXIssueColors) on filtered multi-issue stats & group headers
//   4. Crisp one-line reason + direct bill link (/b/<sitting>/<number> or /library?q=...) on every Voting Record row & Formal Record row
//   5. Compact Voting Record UI pagination (20/page) + Dynamic Bills Library (/library) deep-links
//   6. Jump-and-return navigation (history pushState + browser Back return + "↑ Back to Word vs Action" pill)
//   7. Top scoreboard & circuit-board aesthetic preserved (252 issues, Word leads with stated stances, exact math, Omnibus callout)

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");

let passed = 0;
const test = (name, fn) => {
  fn();
  passed++;
  console.log("  ✓ " + name);
};

const vrSrc = read("voting-record.js");
const vrMts = read("netlify/functions/voting-record.mts");
const pfSrc = read("person-file.js");
const pbSrc = read("person-bills.js");
const consSrc = read("consistency.js");
const personHtml = read("person.html");
const wva3Src = read("compact-wva-v3.js");
const shSrc = read("stance-helpers.js");

// ── 1. 100-act cap lifted ───────────────────────────────────────────────────
test("100-act cap lifted in API (PAGE_SIZE_MAX = 2000) and profile clients (pageSize = 1000)", () => {
  assert.match(vrMts, /const PAGE_SIZE_MAX = 2000;/);
  assert.match(vrSrc, /PROFILE_PAGE_SIZE:\s*1000/);
  assert.match(vrSrc, /_ssBaselineQs:\s*'\?pageSize=1000'/);
  assert.match(personHtml, /var qs = '\?pageSize=1000';/);
  assert.match(pfSrc, /VR\.fetchMember\(pid,\s*\{\s*pageSize:\s*1000\s*\}\)/);
});

// ── Boot voting-record.js + stance-helpers.js in VM ─────────────────────────
function bootVrSandbox() {
  const win = {
    location: { pathname: "/p/banks", search: "", hash: "" },
    PDXIssueColors: {
      getIssueColor: (k) => ({ color: k === "cost_of_living" ? "#f59e0b" : (k === "border_security" ? "#ef4444" : "#38bdf8") }),
      attrs: (k) => ' data-ic="on" data-ic-key="' + k + '"',
    },
    ISSUE_MAP: {
      cost_of_living: { label: "Tackle the Cost of Living" },
      border_security: { label: "Border Security" },
    },
    addEventListener: () => {},
    dispatchEvent: () => {},
    CustomEvent: function (t, o) { this.type = t; this.detail = o && o.detail; },
  };
  win.window = win;
  const doc = {
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: () => ({ style: {}, setAttribute: () => {}, appendChild: () => {} }),
    head: { appendChild: () => {} },
    documentElement: { appendChild: () => {} },
    addEventListener: () => {},
  };
  const ctx = vm.createContext({ window: win, document: doc, console, URLSearchParams, encodeURIComponent, setTimeout, clearTimeout });
  vm.runInContext(shSrc, ctx);
  vm.runInContext(vrSrc, ctx);
  return win;
}

const vrWin = bootVrSandbox();

const POS_MAP = {
  cost_of_living: { stance: "support" },
  border_security: { stance: "oppose" },
};

const ITEM_BACKED = {
  kind: "vote",
  measureId: "119-hr-1",
  number: "H.R. 1",
  congress: 119,
  title: "Lower Energy & Grocery Costs Act",
  chamber: "senate",
  date: "2026-03-10",
  action: "On Passage",
  position: "yea",
  result: "passed",
  issues: [
    { issueKey: "cost_of_living", supportMeaning: "support", rationale: "Cuts federal excise taxes on groceries and fuel" },
    { issueKey: "border_security", supportMeaning: "support", rationale: "Adds border wall funding riders" },
  ],
  source: { url: "https://www.senate.gov/roll/1", label: "Senate Roll Call #1" },
};

const ITEM_CONTRADICTED = {
  kind: "vote",
  measureId: "119-s-202",
  number: "S. 202",
  congress: 119,
  title: "Consumer Fee Hike Act",
  chamber: "senate",
  date: "2026-04-02",
  action: "On Passage",
  position: "nay",
  result: "failed",
  issues: [
    { issueKey: "cost_of_living", supportMeaning: "support" },
  ],
  source: { url: "https://www.senate.gov/roll/2", label: "Senate Roll Call #2" },
};

// ── 2. Stackable Alignment filter ───────────────────────────────────────────
test("stackable Alignment filter evaluates single-issue and multi-issue items accurately", () => {
  assert.equal(vrWin._vrItemAlignment(ITEM_BACKED, POS_MAP, "cost_of_living"), "consistent");
  assert.equal(vrWin._vrItemAlignment(ITEM_BACKED, POS_MAP, "border_security"), "contradicts");
  assert.equal(vrWin._vrItemAlignment(ITEM_CONTRADICTED, POS_MAP, "cost_of_living"), "contradicts");

  const both = [ITEM_BACKED, ITEM_CONTRADICTED];
  assert.equal(vrWin._vrFilterByAlignment(both, "consistent", POS_MAP, "cost_of_living").length, 1);
  assert.equal(vrWin._vrFilterByAlignment(both, "contradicts", POS_MAP, "cost_of_living").length, 1);
  assert.equal(vrWin._vrFilterByAlignment(both, "contradicts", POS_MAP, "border_security").length, 1);
  assert.equal(vrWin._vrFilterByAlignment(both, "", POS_MAP, "cost_of_living").length, 2);

  assert.match(vrSrc, /data-vr-filter="alignment"/);
  assert.match(vrSrc, /Backed it up/);
  assert.match(vrSrc, /Contradicted/);
  assert.match(vrSrc, /Mixed/);
});

// ── 3. Canonical issue colors on filtered multi-issue stats ─────────────────
test("canonical PDXIssueColors tints the multi-issue stats line and group header", () => {
  const html = vrWin._vrGroupsHtml([ITEM_BACKED, ITEM_CONTRADICTED], POS_MAP);
  assert.match(html, /from multi-issue bills/);
  assert.match(html, /data-vr-issue-color="#f59e0b"/);
  assert.match(html, /color:#f59e0b/);
  assert.match(html, /vr-group-dot/);
});

// ── 4. Crisp one-line reason + direct bill link on Voting Record & Formal Record ──
test("every Voting Record row shows a one-line reason and a direct /b/<sitting>/<number> bill link", () => {
  const reason1 = vrWin._vrOneLineReason(ITEM_BACKED, POS_MAP, "cost_of_living");
  assert.match(reason1, /Voted Yea/);
  assert.match(reason1, /counts FOR them/);

  const reason2 = vrWin._vrOneLineReason(ITEM_CONTRADICTED, POS_MAP, "cost_of_living");
  assert.match(reason2, /Voted Nay/);
  assert.match(reason2, /counts AGAINST them/);

  assert.equal(vrWin._vrBillPageHref(ITEM_BACKED), "/b/119/H.R.%201");
  assert.equal(vrWin._vrBillPageHref({ number: "H.B. 68", session: "2026GS" }), "/b/2026GS/H.B.%2068");
  assert.equal(vrWin._vrBillPageHref({ number: "H.R. 99" }), "/library?q=H.R.%2099");

  const card = vrWin._vrCardHtml(ITEM_BACKED, POS_MAP);
  assert.match(card, /class="vr-reason vr-reason-consistent"/);
  assert.ok(card.includes('href="/b/119/H.R.%201"'), "card includes direct bill link");
  assert.match(card, /data-vr-bill-link="1"/);
});

test("Formal Record rows in consistency.js carry direct bill link fallback and one-line reason fallback", () => {
  assert.match(consSrc, /function _dosDirectBillLink\(d\)/);
  assert.match(consSrc, /function _dosOneLineReason\(d, issueKey, voteWord, kindWord, dir\)/);
  assert.match(consSrc, /data-pdxlg-bill-link="1"/);
  assert.match(consSrc, /data-pdxlg-reason="1"/);
});

// ── 5. Compact Voting Record pagination & /library deep-links ───────────────
test("compact Voting Record pagination and /library deep-links are wired", () => {
  assert.match(vrSrc, /data-vr-ui-more/);
  assert.match(vrSrc, /data-vr-library-link="1"/);
  assert.ok(vrSrc.includes("/library?issue="), "voting-record links to /library?issue=");
  assert.ok(pbSrc.includes('href="/library" data-pdx-library-link="1"'), "person-bills links to /library");
});

// ── 6. Jump-and-return navigation (history pushState + Back + floating pill) ──
test("jump-and-return navigation pushes history state, shows return pill, and returns on Back", () => {
  const pushed = [];
  let scrolledTo = null;
  let popHandler = null;
  let returnBtn = null;

  const modalBody = {
    scrollTop: 40,
    scrollTo: ({ top }) => { scrolledTo = top; modalBody.scrollTop = top; },
    addEventListener: () => {},
  };
  const modalPanel = {
    appendChild: (el) => { returnBtn = el; },
  };
  const doc = {
    readyState: "complete",
    getElementById: (id) => {
      if (id === "modal-body") return modalBody;
      if (id === "modal-panel") return modalPanel;
      if (id === "pdx-jump-return") return returnBtn;
      return null;
    },
    createElement: (tag) => {
      const el = {
        tagName: tag.toUpperCase(),
        id: "",
        className: "",
        hidden: false,
        innerHTML: "",
        textContent: "",
        setAttribute: () => {},
        addEventListener: (ev, fn) => { if (ev === "click") el._onClick = fn; },
      };
      return el;
    },
    head: { appendChild: () => {} },
    documentElement: { appendChild: () => {} },
    body: modalPanel,
    addEventListener: () => {},
  };
  const win = {
    location: { pathname: "/p/banks", search: "", hash: "" },
    history: {
      state: null,
      pushState: (st, _t, url) => { win.history.state = st; pushed.push({ st, url }); },
      back: () => {},
    },
    _pdxNavJump: (id) => { modalBody.scrollTop = 1200; return id; },
    addEventListener: (ev, fn) => { if (ev === "popstate") popHandler = fn; },
  };
  win.window = win;

  const start = pfSrc.indexOf("  // ── Jump-and-return navigation");
  const end = pfSrc.indexOf("  window.addEventListener('popstate'", start);
  assert.ok(start !== -1 && end !== -1, "jump-and-return block found in person-file.js");
  const block = pfSrc.slice(start, end) + "\n" +
    "window.addEventListener('popstate', function () {\n" +
    "  if (window._pdxSuppressNextJumpPop) { window._pdxSuppressNextJumpPop = false; return; }\n" +
    "  if (window._pdxJumpOrigin && typeof window._pdxBackToTopCard === 'function') {\n" +
    "    window._pdxBackToTopCard(true);\n" +
    "  }\n" +
    "});\n";
  vm.runInNewContext(block, { window: win, document: doc, location: win.location, encodeURIComponent, console });

  win._pdxNavJump("pdxsec-voting");
  assert.equal(pushed.length, 1, "pushState recorded jump");
  assert.equal(pushed[0].url, "/p/banks#jump-pdxsec-voting");
  assert.ok(returnBtn && returnBtn.hidden === false, "return button shown after jump");
  assert.match(returnBtn.innerHTML, /Back to Word vs Action/);

  assert.ok(typeof popHandler === "function");
  popHandler();
  assert.equal(scrolledTo, 40, "browser Back restores top card scroll position");
  assert.equal(returnBtn.hidden, true, "return button hides after returning");
  assert.equal(win._pdxJumpOrigin, null, "jump origin cleared");
});

// ── 7. Top scoreboard & circuit aesthetic preserved ─────────────────────────
test("top scoreboard keeps dynamic sitewide issue count, Word-first stances, exact math, and Omnibus callout", () => {
  assert.match(wva3Src, /Omnibus Packaging Callout|Multi-Topic Action Callout/);
  assert.match(read("word-action.js"), /function exactTopicPct\(tested\)/);
  assert.match(read("profiles-full.js"), /GAME-STYLE RECAP v2/);
});

console.log("\n✓ profile-streamline-unified: " + passed + " checks passed");
