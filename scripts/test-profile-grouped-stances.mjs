#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// test-profile-grouped-stances.mjs — the stated-positions list filed by topic,
// one-line rows, the find-a-stance field, and one-line pledge evidence.
//
// Display only. Booted in the same sandbox over the real engines that
// test-person-locker-pledge boots. Checks, for James Talarico's file:
//   1. "Stated positions on file" is cut into the tree's own core topics: one
//      button-headed group per topic (aria-expanded, aria-controls), closed by
//      default, with a count and a Support / Oppose / Mixed summary in the
//      same chips the cards wear; the counts add up to the list, the rows are
//      the same rows, and every row is one line until its own toggle opens it.
//   2. Find a specific stance: one field printed in the said-brief (directly
//      above "See all N positions") and in the list head, each row carrying
//      the text it is found by (label, key, tree aliases, topic, own text).
//   3. PDXConsistency.sideChipHtml — one green / red / grey chip spelling.
//   4. "Evidence for their open pledges": each item is a one-line summary
//      (chip, stance it backs, source + date) with the quote behind a
//      "Show evidence" button; the rail takes the stance colour.
//   5. The stylesheet keeps its tokens and its hidden rules.
//
//   node scripts/test-profile-grouped-stances.mjs
// The click / type behaviour is exercised in a real browser by
// scripts/test-profile-stance-find-browser.mjs.
// ═══════════════════════════════════════════════════════════════════════════
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";
import { toSpotlightEntry } from "../netlify/lib/evidence-locker-core.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const failures = [];
let passed = 0;
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const section = (t) => console.log(`\n   ── ${t}`);
const plain = (x) => String(x || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

const html = read("person.html");
const TAGS = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].map((m) => ({ attrs: m[1], body: m[2] }));
const ENGINE = [
  "cmp-data.js", "politician-stances-core.js", "politician-stances-ext.js", "state-senate-stances.js",
  "stance-helpers.js", "alignment-tool.js", "pdx-issue-family.js", "acct-spotlight-data.js", "say-vs-do.js",
  "exec-action-data.js", "exec-record.js", "exec-record-ui.js", "issue-colors.js", "consistency.js",
  "voting-record.js", "word-action.js", "profile-spine.js", "stance-tree.js", "related-issues.js",
  "profile-evidence.js", "profiles-full.js", "gaps.js",
];
const SRC = new Map([...ENGINE, "profile-locker.js"].map((f) => [f, read(f)]));
const quiet = { log() {}, warn() {}, error() {}, info() {}, debug() {} };
const PID = "james_talarico";
const PLEDGES = [
  { title: "Fully fund every public school", detail: "Said he would fully fund public schools.", verdict: "pending", issueKey: "public_schools" },
  { title: "Lower what families pay for care", detail: "Said he would lower health costs.", verdict: "pending", issueKey: "healthcare" },
];

const boot = () => {
  const win = makeSandbox();
  win.console = quiet;
  const sb = vm.createContext(win);
  win.PROFILES = win.CMP_DATA;
  for (const f of ENGINE) {
    vm.runInContext(SRC.get(f), sb, { filename: f });
    if (f === "cmp-data.js") win.CMP_DATA[PID].promises = JSON.parse(JSON.stringify(PLEDGES));
  }
  for (const t of TAGS) {
    if (!/\bsrc\s*=/.test(t.attrs) && /window\.PDXStance\s*=/.test(t.body)) vm.runInContext(t.body, sb, { filename: "person.html PDXStance" });
  }
  vm.runInContext(SRC.get("profile-locker.js"), sb, { filename: "profile-locker.js" });
  win.PROFILES = win.CMP_DATA;
  return win;
};
const raw = (topic, position, extra = {}) => ({
  politician_id: PID, topic, position, confidence: 0.91, source_type: "campaign page",
  excerpt: `Locker excerpt on ${topic}`, attribution: "Source: campaign page",
  link: `https://example.org/${topic}`, date: "2026-11-01", rules_version: "test", ...extra,
});

const win = boot();
const CS = win.PDXConsistency, WA = win.PDXWordAction, T = win.PDXStanceTree;
ok(CS && WA && T && win.PDXProfileLocker, "the engines did not boot");

// ── 1 · grouped list ──────────────────────────────────────────────────────
section("1. the stated list is filed by core topic");
const list = WA.statedListHtml(PID) || "";
const total = WA.statedCount(PID);
ok(total >= 10, `fixture: Talarico has a long stated list (got ${total})`);
const rowTags = [...list.matchAll(/<li class="pdxwa-stated-row"[^>]*>/g)].map((m) => m[0]);
ok(rowTags.length === total, `every stated position is still a row (${rowTags.length} of ${total})`);
const groups = [...list.matchAll(/<div class="pdxwa-sg" data-pdxwa-sg="([^"]+)" data-pdxwa-sg-n="(\d+)" data-pdxwa-sg-open="(\d)"[^>]*>/g)];
ok(groups.length >= 3, `the list is cut into topic groups (got ${groups.length})`);
ok(groups.length < rowTags.length, "grouping makes fewer headings than rows");
ok(groups.reduce((n, g) => n + Number(g[2]), 0) === total, "the group counts add up to the stated list");
ok(groups.every((g) => g[3] === "0"), "every group is closed by default");
ok(new RegExp(`data-pdxwa-stated-n="${total}"`).test(list), "the list still publishes its own total");
const topicOrder = T.TOPICS().map((t) => t.key);
const idx = groups.map((g) => topicOrder.indexOf(g[1]));
ok(idx.every((i) => i !== -1) && idx.every((v, i) => i === 0 || idx[i - 1] <= v),
  "the groups run in the topic tree's own taxonomy order");
const btns = [...list.matchAll(/<button type="button" class="pdxwa-sg-btn"[^>]*>/g)].map((m) => m[0]);
ok(btns.length === groups.length, "each group has one header button");
ok(btns.every((b) => /aria-expanded="false"/.test(b) && /aria-controls="pdxwa-sg-[^"]+"/.test(b)),
  "every header button is aria-expanded=false and names the list it controls");
const ids = [...btns.map((b) => /aria-controls="([^"]+)"/.exec(b)[1])];
ok(ids.every((id) => new RegExp(`<ul class="pdxwa-stated-list" id="${id}" hidden>`).test(list)), "each controlled list exists and is hidden");
ok(new Set(ids).size === ids.length, "group ids are unique");
// count + summary per group, in the card chip colours
for (const g of groups) {
  const at = list.indexOf(`data-pdxwa-sg="${g[1]}"`);
  const end = list.indexOf("</ul>", at);
  const chunk = list.slice(at, end);
  const rows = (chunk.match(/<li class="pdxwa-stated-row"/g) || []).length;
  ok(rows === Number(g[2]), `${g[1]}: the count (${g[2]}) is the number of rows (${rows})`);
  const sup = (chunk.match(/data-pdx-stance-side="support"/g) || []).length;
  const opp = (chunk.match(/data-pdx-stance-side="oppose"/g) || []).length;
  const head = chunk.slice(0, chunk.indexOf("<ul"));
  ok(sup ? new RegExp(`pdxwa-said-pat pdxwa-sg-chip is-support">${sup} Support<`).test(head) : !/is-support/.test(head),
    `${g[1]}: the Support chip says ${sup}`);
  ok(opp ? new RegExp(`pdxwa-said-pat pdxwa-sg-chip is-oppose">${opp} Oppose<`).test(head) : !/is-oppose/.test(head),
    `${g[1]}: the Oppose chip says ${opp}`);
}
ok(/is-support/.test(list) && /pdxwa-sg-sum/.test(list), "the summary uses the green support chip");
// one-line rows
ok(rowTags.every((t) => /data-pdxwa-sr-open="0"/.test(t)), "every row starts as one line");
const toggles = [...list.matchAll(/<button type="button" class="pdxwa-sr-toggle"[^>]*>/g)].map((m) => m[0]);
ok(toggles.length === total && toggles.every((b) => /aria-expanded="false"/.test(b) && /aria-label="Show details: [^"]+"/.test(b)),
  "every row has a toggle button that is aria-expanded=false and names the issue");
ok(rowTags.every((t) => /data-pdxwa-stated-find="[^"]+"/.test(t)), "every row carries the text it is found by");
// the rows are the rows: same keys as the store lists
const keys = [...list.matchAll(/data-pdxwa-stated="([^"]+)"/g)].map((m) => m[1]);
const stored = CS.statedStances(PID).map((s) => s.key).filter(Boolean);
ok(keys.length === total && keys.every((k) => stored.includes(k)), "no stance was added, dropped or renamed");
ok(/Expand all topics/.test(list) && /data-pdxwa-sg-all="1"/.test(list) && /aria-pressed="false"/.test(list), "an Expand all control sits above the groups");
ok(/data-pdxwa-stated-go="1"/.test(list) && /<a class="pdxwa-stated-go"/.test(list), "the row's issue-file overlay link is unchanged");
ok(/pdxwa-proof/.test(list), "See proof is still on every row");
// find text
const hc = rowTags.find((t) => /data-pdxwa-stated="healthcare"/.test(t));
ok(hc && /data-pdxwa-stated-find="[^"]*health[^"]*"/.test(hc), "a row is found by its issue and topic words");

// ── 2 · find a specific stance ────────────────────────────────────────────
section("2. one find field, above See all and in the list head");
ok(/data-pdxwa-find-bar="list"/.test(list), "the list head carries the find field");
ok(/<input type="search"[^>]*data-pdxwa-find="list"/.test(list) && /maxlength="80"/.test(list), "the field is a search input with a length cap");
ok(/<label class="pdxwa-find-lbl" for="pdxwa-find-list-/.test(list), "the field has a visible label tied to the input");
ok(/role="status" aria-live="polite"/.test(list), "the result line is a polite live region");
ok(/Find a specific stance/.test(plain(list)), "the label reads Find a specific stance");
const set = WA.saidRowSet(PID, win.CMP_DATA[PID]);
let brief = "";
try { brief = WA.saidBriefHtml(PID, win.CMP_DATA[PID], set) || ""; } catch { brief = ""; }
if (brief) {
  const f = brief.indexOf('data-pdxwa-find-bar="brief"'), all = brief.indexOf("pdxwa-said-all");
  ok(f !== -1 && all !== -1 && f < all, "in the said-brief the find field sits directly above See all positions");
  ok(brief.indexOf("</ul>") < f, "…and below the visible stance cards");
} else {
  ok(false, "fixture: the said-brief did not render for Talarico");
}
ok(typeof WA.findStance === "function", "the one search is exported for the pages that drive it");
// A query matching nothing is said, not guessed. (No DOM here: the browser test types.)
ok(/No stated position matches/.test(read("word-action.js")), "an empty result is announced");

// ── 3 · the one chip spelling ────────────────────────────────────────────
section("3. PDXConsistency.sideChipHtml");
ok(typeof CS.sideChipHtml === "function", "sideChipHtml is exported");
ok(/pdxwa-said-pat is-support">Supports</.test(CS.sideChipHtml("support")), "support is the green chip");
ok(/pdxwa-said-pat is-oppose">Opposes</.test(CS.sideChipHtml("oppose")), "oppose is the red chip");
ok(/pdxwa-said-pat is-mixed">Mixed</.test(CS.sideChipHtml("mixed")) && /is-mixed/.test(CS.sideChipHtml("unclear")), "anything else is the grey chip");
ok(!/<img|<script/.test(CS.sideChipHtml("support", "<img src=x>")), "the label is escaped");

// ── 4 · evidence for open pledges ─────────────────────────────────────────
section("4. Evidence for their open pledges, one line each");
const STRONG = toSpotlightEntry(raw("public_schools", "oppose", { excerpt: "Vouchers drain money from public schools.", attribution: "KUT News", link: "https://example.org/kut" }));
const WEAK = toSpotlightEntry(raw("healthcare", "support", { confidence: 0.45, excerpt: "Weak excerpt on healthcare", link: "https://example.org/weak/healthcare", attribution: "Texas Tribune" }));
const r = win.PDXProfileLocker.onBody(JSON.parse(JSON.stringify({ items: { [PID]: [STRONG, WEAK] }, count: 2 })));
ok(r && r.added === 2, "fixture: both Locker items are ingested");
const wa = WA.sectionHtml(PID, win.CMP_DATA[PID]) || "";
const at = wa.indexOf('data-pdxwa-locker-pledges="1"');
ok(at !== -1, "the open-pledges evidence block renders");
const blk = wa.slice(at, wa.indexOf("</div>\n", at) === -1 ? at + 6000 : at + 6000);
const items = [...blk.matchAll(/<div class="pdxwa-line pdxwa-pev"[^>]*>/g)].map((m) => m[0]);
ok(items.length === 2, `each pledge item is one summary (got ${items.length})`);
ok(items.some((t) => /data-pdx-stance-side="oppose"/.test(t)) && items.some((t) => /data-pdx-stance-side="support"/.test(t)),
  "each item carries its stance side for the rail");
ok(items.some((t) => /data-pdx-locker-strength="weak"/.test(t)), "a weak item is still marked weak");
const btn = [...blk.matchAll(/<button type="button" class="pdxwa-pev-btn"[^>]*>/g)].map((m) => m[0]);
ok(btn.length === 2 && btn.every((b) => /aria-expanded="false"/.test(b) && /aria-controls="pdxwa-pev-[^"]+"/.test(b)),
  "each summary is a button, aria-expanded=false, naming the body it opens");
ok(/class="pdxwa-said-pat is-oppose">Opposes</.test(blk) && /class="pdxwa-said-pat is-support">Supports</.test(blk),
  "the summary wears the green / red chip, not plain text");
ok(!/Supports:|Opposes:/.test(plain(blk)), "no plain 'Supports:' text is left");
ok(/Show evidence/.test(blk) && !/Hide evidence/.test(blk), "closed items offer Show evidence");
ok(/class="pdxwa-pev-src">KUT News · Nov 1, 2026</.test(blk), "the summary names the source and date");
const body = (/<div class="pdxwa-pev-body" id="[^"]+" hidden>[\s\S]*?<\/div>/.exec(blk) || [""])[0];
ok(body && /Vouchers drain money|Weak excerpt/.test(body), "the quote is inside the hidden body");
const summary = blk.slice(blk.indexOf('<button type="button" class="pdxwa-pev-btn"'), blk.indexOf("</button>"));
ok(!/Vouchers drain money|Weak excerpt/.test(summary), "the quote is not in the one-line summary");
ok(/<b>Pledge:<\/b> Fully fund every public school/.test(blk), "the body still names the pledge it answers");
ok(/href="https:\/\/example\.org\/kut"[^>]*>KUT News ↗/.test(blk), "the source link is in the body");
ok(/data-pdxwa-find-go="public_schools"/.test(blk) && /View this stance/.test(blk), "the body points back at the stance card it backs");
ok(/Pledge:/.test(plain(blk)) && /Fully fund every public school/.test(plain(blk)), "nothing was dropped");

// ── 5 · stylesheet ───────────────────────────────────────────────────────
section("5. stylesheet");
const CSS = read("word-action.css");
for (const sel of [".pdxwa-stated-list[hidden]", ".pdxwa-sg[hidden]", ".pdxwa-stated-row[hidden]", ".pdxwa-pev-body[hidden]"]) {
  ok(CSS.includes(sel), `${sel} is hidden explicitly (an author display rule would otherwise win)`);
}
ok(/\.pdxwa-locker \.pdxwa-pev\[data-pdx-stance-side="support"\][^}]*#4ade80/.test(CSS), "a Supports item's rail is the support green");
ok(/\.pdxwa-locker \.pdxwa-pev\[data-pdx-stance-side="oppose"\][^}]*#f87171/.test(CSS), "an Opposes item's rail is the oppose red");
ok(/\.pdxwa-find-in\s*\{[^}]*font-size:\s*1rem/.test(CSS), "the field is 16px, so a phone does not zoom on focus");
ok(/\.pdxwa-find-in\s*\{[^}]*min-height:\s*2\.75rem/.test(CSS) && /\.pdxwa-sg-btn\s*\{[^}]*min-height:\s*2\.75rem/.test(CSS), "tap targets are 44px");
ok(/prefers-reduced-motion/.test(CSS), "motion respects the reader's setting");
const code = read("word-action.js") + read("profile-locker.js") + CSS;
ok(!/utah-first|\bequity\b/i.test(code.replace(/EQUITY/g, "")), "no banned wording in the new code");

if (failures.length) {
  console.log(`\n✗ ${failures.length} failed, ${passed} passed\n`);
  for (const f of failures) console.log("  – " + f);
  process.exit(1);
}
console.log(`\n✓ profile grouped stances: ${passed} checks passed`);
