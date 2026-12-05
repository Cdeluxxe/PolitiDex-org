#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-issue-topic-bills.mjs — /i/<key> lists every bill page tagged with
// that issue, including mandate bills
// ─────────────────────────────────────────────────────────────────────────────
// The issue file's formal measure list is bills-index plus acts on the key, so
// it undercounts bill pages that live only in the snapshot (the mandate bills
// among them). The sibling #pdx-issue-bills block, filled from
// bill-search-index.js, is the complete list a bill page's
// "All bills on <Topic> (N) →" row jumps to.
//
// What must stay true:
//
//   1. The list for a key is exactly the bill-search / bill-docs rows tagged
//      with that key, including mandate bills such as H.R. 8469 on veterans.
//   2. Each row links to /b/<sitting>/<number>. The heading is "All bills that
//      touch this topic" and the count matches. A long list folds after 12.
//   3. The block is a sibling of the ledger host, not inside it — the builder's
//      string stays untouched.
//   4. No score, no direction.
//
//   node scripts/test-issue-topic-bills.mjs
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const R = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const DOCS = JSON.parse(R("db/bill-docs.json")).docs;
const SRC = R("issue-file.js");
const CSS = R("issue-file.css");
const unescape = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const plain = (h) => unescape(String(h).replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const SCORE = /\d\s?%|\bscore\b|\bgrade\b|\bverdict\b|\bdirection\b|Direction Match/i;

function expected(key) {
  const hits = [];
  for (const d of Object.values(DOCS)) {
    if ((d.m || []).some((x) => x && x.k === key)) hits.push({ sitting: d.s, number: d.n, title: d.t || "" });
  }
  hits.sort((a, b) => b.sitting.localeCompare(a.sitting) || a.number.localeCompare(b.number));
  return hits;
}

const window = { PDX_BILL_SEARCH: null };
const sandbox = {
  window,
  document: {
    getElementById() { return null; },
    createElement() { return { style: {}, setAttribute() {}, addEventListener() {}, appendChild() {}, innerHTML: "" }; },
    addEventListener() {},
    body: { appendChild() {}, insertBefore() {} },
  },
  location: { hash: "", pathname: "/i/veterans" },
};
sandbox.window = sandbox.window;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(R("bill-search-index.js"), sandbox, { filename: "bill-search-index.js" });
ok(Array.isArray(sandbox.window.PDX_BILL_SEARCH) && sandbox.window.PDX_BILL_SEARCH.length > 100,
  "bill-search-index.js published PDX_BILL_SEARCH");
vm.runInContext(SRC, sandbox, { filename: "issue-file.js" });
const F = sandbox.window.PDXIssueFile;
ok(F && typeof F._topicBills === "function" && typeof F._topicRows === "function",
  "PDXIssueFile publishes the topic-bills helpers");
eq(F.ID_TOPIC_BILLS, "pdx-issue-bills", "the host id is the bill-page anchor");
ok(F.ID_TOPIC_BILLS !== F.ID_LEDGER, "the topic host is not the ledger host");

// ── the list is the snapshot, including mandate bills ───────────────────────
for (const key of ["veterans", "voting_access", "lands_preserve", "strong_defense"]) {
  const want = expected(key);
  ok(want.length >= 1, `fixture: ${key} has bill pages`);
  const rows = F._topicRows(key, sandbox.window.PDX_BILL_SEARCH);
  eq(rows.length, want.length, `${key}: row count matches bill-docs / bill-search`);
  eq(rows.map((r) => `${r.sitting}|${r.number}`).join("\n"),
    want.map((r) => `${r.sitting}|${r.number}`).join("\n"),
    `${key}: the listed bills are the snapshot's, in the same order`);
  const html = F._topicBills(key, sandbox.window.PDX_BILL_SEARCH);
  ok(html.includes("All bills that touch this topic"), `${key}: heading matches`);
  ok(html.includes(`id="pdx-issue-bills"`) === false, `${key}: the helper does not reprint the host id (the host element already has it)`);
  ok(new RegExp(`<span class="pdxif-topics-n">${want.length} bill`).test(html),
    `${key}: the heading count is ${want.length}`);
  for (const h of want) {
    const href = `/b/${encodeURIComponent(h.sitting)}/${encodeURIComponent(h.number)}`;
    ok(html.includes(`href="${href}"`), `${key}: ${h.sitting}|${h.number} links to ${href}`);
    ok(html.includes(h.number.replace(/&/g, "&amp;")), `${key}: names ${h.number}`);
  }
  // Fold is per Supports / Opposes / Neutral section (or the whole list if ungrouped).
  const sects = [...html.matchAll(/data-pdx-topic-group="(\w+)"[\s\S]*?<span class="pdxif-topics-n">(\d+)<\/span>/g)];
  if (sects.length) {
    let anyFold = false;
    for (const [, id, nStr] of sects) {
      const n = Number(nStr);
      if (n > 12) {
        anyFold = true;
        ok(html.includes(`Show all ${n} bills`), `${key}: ${id} folds after 12 with a show-all`);
      }
    }
    if (!anyFold) ok(!/<details>/.test(html), `${key}: no section is long enough to fold`);
  } else if (want.length > 12) {
    ok(/<details>/.test(html) && html.includes(`Show all ${want.length} bills`),
      `${key}: a long list folds after 12 with a show-all`);
  } else {
    ok(!/<details>/.test(html), `${key}: a short list is open`);
  }
  ok(!SCORE.test(plain(html)), `${key}: the list prints no score or direction`);
}

ok(F._topicBills("veterans", sandbox.window.PDX_BILL_SEARCH).includes("H.R. 8469"),
  "veterans lists the mandate VA spending bill");
ok(F._topicBills("veterans", sandbox.window.PDX_BILL_SEARCH).includes("H.R. 5371"),
  "veterans lists the mandate continuing-appropriations bill");

const empty = F._topicBills("zz_not_an_issue_key", sandbox.window.PDX_BILL_SEARCH);
ok(/No bill pages on file for this topic yet/.test(empty),
  "an unknown key says there are no bill pages, rather than inventing some");
ok(!/href="\/b\//.test(empty), "an unknown key links no bill");

// ── the block is a sibling of the ledger, not inside the builder string ─────
ok(/body\.appendChild\(head\); body\.appendChild\(led\); body\.appendChild\(topics\)/.test(SRC),
  "the topic host is appended as a sibling of the ledger, not inside it");
ok(/host\.innerHTML = body/.test(SRC) && !/ID_LEDGER[\s\S]{0,200}topicBillsHtml/.test(SRC),
  "the ledger host still receives only the builder's string");
ok(/#pdx-issue-bills/.test(CSS) && /\.pdxif-topics/.test(CSS),
  "issue-file.css styles the topic-bills block");

if (failures.length) {
  console.error(`✗ issue topic bills: ${passed} checks passed, ${failures.length} failed`);
  for (const f of failures) console.error("   ✗ " + f);
  process.exit(1);
}
console.log(`✓ issue topic bills: ${passed} checks passed`);
