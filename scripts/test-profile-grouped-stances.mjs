#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// test-profile-grouped-stances.mjs — the stated positions filed by topic on the
// tree (the old stated-positions list is retired), the find-a-stance field, and
// one-line pledge evidence.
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
const eq0 = (a, b, m) => ok(a === b, `${m} (got ${JSON.stringify(a)})`);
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

// ── 1 · the one list: 🌳 All Issues by Topic ──────────────────────────────
// The "✒️ Stated positions on file" list (groups, fold, rows) is retired. Its intent
// — every stated position is listed, filed by core topic, with its side and its
// way to the proof — is now checked against the tree's branches and leaves.
section("1. the stated positions are filed by core topic on the tree");
eq0(WA.statedListHtml(PID), "", "the retired stated list prints nothing");
const total = WA.statedCount(PID);
ok(total >= 10, `fixture: Talarico has a long stated list (got ${total})`);
const keys = WA.statedKeys(PID);
const stored = CS.statedStances(PID).map((s) => s.key).filter(Boolean);
ok(keys.length === total && keys.every((k) => stored.includes(k)), "no stance was added, dropped or renamed");
const topicOrder = T.TOPICS().map((t) => t.key);
const treeHtml = T.html(PID, { uid: "g" });
const branches = [...treeHtml.matchAll(/data-pdxtree-branch="([^"]*)"/g)].map((m) => m[1]);
ok(branches.length >= 3 && branches.length < total, `the tree cuts the stances into topic branches (got ${branches.length})`);
const bi = branches.map((k) => (topicOrder.indexOf(k) === -1 ? 1e6 : topicOrder.indexOf(k)));
ok(bi.every((v, i) => i === 0 || bi[i - 1] <= v), "the branches run in the topic tree's own taxonomy order");
ok(!/pdxwa-sg|pdxsec-stated" data-pdxwa|Read each stated position in full/.test(treeHtml), "no copy of the retired list is in the tree");
const leafTags = [...treeHtml.matchAll(/<div class="pdxtree-leaf[^"]*"[^>]*data-pdxtree-issue="([^"]+)"[^>]*data-pdxtree-said="([^"]+)"[^>]*>/g)];
const bySide = {};
for (const k of keys) {
  const lf = leafTags.find((m) => m[1] === k);
  ok(!!lf, `${k}: the stated position has a leaf on the tree`);
  const st = CS.statedStance(PID, k);
  if (lf && st) ok(lf[2] === st.side, `${k}: the leaf carries the stated side (${st.side})`);
  if (st) bySide[st.side] = (bySide[st.side] || 0) + 1;
}
ok(/data-pdxtree-dos="/.test(treeHtml) && /pdxtree-file/.test(treeHtml), "each leaf still opens the issue drawer (proof) and has its issue-file link");
// the branch face always prints Support / Oppose / Mixed, zeros included
const faces = [...treeHtml.matchAll(/<span class="pdxtree-bside"[^>]*>([\s\S]*?)<\/span><span class="pdxtree-bsumbit/g)].map((m) => m[1]);
ok(faces.length === branches.length && faces.every((f) => /Support[\s\S]*Oppose[\s\S]*Mixed/.test(f)), "every topic row lists Support, Oppose and Mixed, zeros included");
const sum = (side, word) => faces.reduce((n, f) => n + Number((new RegExp(`is-${side}[^"]*">(\\d+) ${word}<`).exec(f) || [0, 0])[1]), 0);
ok(sum("support", "Support") === (bySide.support || 0) && sum("oppose", "Oppose") === (bySide.oppose || 0), "the topic-row split adds up to the stated positions by side");
ok(/pdxtree-sidechip is-support/.test(treeHtml), "the summary uses the green support chip");
// the waiting line and the word-only note moved onto the tree
const note = WA.statedNoteHtml(PID);
ok(/data-pdxtree-pending="\d+"/.test(note) && /Word only/.test(note), "the waiting line and the word-only note come from statedNoteHtml");
ok(/data-pdxtree-pending|Word only/.test(treeHtml), "…and print with the tree's notes");
// the legacy anchor lands on the tree
const sec = T.sectionHtml(PID) || "";
ok(/id="pdxsec-stated"/.test(sec) && /id="pdxsec-stancetree"/.test(sec), "#pdxsec-stated is an alias anchor on the tree");
// find text
const hay = WA.stanceFindText(PID, "healthcare");
ok(/health/.test(hay), "a stance is found by its issue and topic words");

// ── 2 · find a specific stance ────────────────────────────────────────────
section("2. one find field: in the brief, the header magnifier, and the tree");
const set = WA.saidRowSet(PID, win.CMP_DATA[PID]);
let brief = "";
try { brief = WA.saidBriefHtml(PID, win.CMP_DATA[PID], set) || ""; } catch { brief = ""; }
if (brief) {
  ok(/<input type="search"[^>]*data-pdxwa-find="brief"/.test(brief) && /maxlength="80"/.test(brief), "the brief's field is a search input with a length cap");
  ok(/<label class="pdxwa-find-lbl" for="pdxwa-find-brief-/.test(brief), "the field has a visible label tied to the input");
  ok(/role="status" aria-live="polite"/.test(brief), "the result line is a polite live region");
  ok(/Find a specific stance/.test(plain(brief)), "the label reads Find a specific stance");
  const f = brief.indexOf('data-pdxwa-find-bar="brief"'), all = brief.indexOf("pdxwa-said-all");
  ok(f !== -1 && all !== -1 && f < all, "in the said-brief the find field sits directly above See all positions");
  ok(brief.indexOf("</ul>") < f, "…and below the visible stance cards");
} else {
  ok(false, "fixture: the said-brief did not render for Talarico");
}
ok(typeof WA.findStance === "function", "the one search is exported for the pages that drive it");
ok(/No stated position matches/.test(read("word-action.js")), "an empty result is announced");
// The tree's "Find a topic" now also reads a stance's own wording.
const kk = keys.find((k) => { const st = CS.statedStance(PID, k); return st && String(st.text || "").length > 40; });
const st0 = kk && CS.statedStance(PID, kk);
const label0 = ((win.ISSUE_MAP || {})[kk] || {}).label || kk;
const word = st0 && String(st0.text).toLowerCase().match(/[a-z]{8,}/g).find((w) => !label0.toLowerCase().includes(w) && !String(kk).includes(w));
ok(!!word, "fixture: a stance has a word its label does not carry");
if (word) {
  const narrowed = T.html(PID, { uid: "q", query: word });
  ok(new RegExp(`data-pdxtree-issue="${kk}"`).test(narrowed), `Find a topic "${word}" finds ${kk} by its wording`);
  ok((narrowed.match(/data-pdxtree-issue=/g) || []).length < (treeHtml.match(/data-pdxtree-issue=/g) || []).length, "…and narrows the tree");
}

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
for (const sel of [".pdxwa-pev-body[hidden]"]) {
  ok(CSS.includes(sel), `${sel} is hidden explicitly (an author display rule would otherwise win)`);
}
ok(/\.pdxwa-locker \.pdxwa-pev\[data-pdx-stance-side="support"\][^}]*#4ade80/.test(CSS), "a Supports item's rail is the support green");
ok(/\.pdxwa-locker \.pdxwa-pev\[data-pdx-stance-side="oppose"\][^}]*#f87171/.test(CSS), "an Opposes item's rail is the oppose red");
ok(/\.pdxwa-find-in\s*\{[^}]*font-size:\s*1rem/.test(CSS), "the field is 16px, so a phone does not zoom on focus");
ok(/\.pdxwa-find-in\s*\{[^}]*min-height:\s*2\.75rem/.test(CSS), "the find field tap target is 44px");
ok(/prefers-reduced-motion/.test(CSS), "motion respects the reader's setting");
const code = read("word-action.js") + read("profile-locker.js") + CSS;
ok(!/utah-first|\bequity\b/i.test(code.replace(/EQUITY/g, "")), "no banned wording in the new code");

if (failures.length) {
  console.log(`\n✗ ${failures.length} failed, ${passed} passed\n`);
  for (const f of failures) console.log("  – " + f);
  process.exit(1);
}
console.log(`\n✓ profile grouped stances: ${passed} checks passed`);
