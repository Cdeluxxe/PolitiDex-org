#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-said-stance-colors-evidence.mjs — stance cards: source label, colour,
// one evidence item
// ─────────────────────────────────────────────────────────────────────────────
// On a person file with no formal term (and on Word vs Action's stated list),
// each stance card must:
//   1. Never print "Source: Source:" — a label that already starts with
//      "Source:" is normalised at read and at render, without rewriting stored
//      card data.
//   2. Colour the SUPPORTS chip and left rail green, OPPOSES red, using the
//      site's existing tokens (#4ade80 / #f87171). Mixed stays grey. The SAID
//      tag and the Supports / Opposes wording stay; the formal-record chip is
//      not borrowed.
//   3. Show one evidence item already on file: a short quote, the source name
//      and date, a "View source" link, and a link to the issue file. Hide the
//      block when there is no evidence.
//
//   node scripts/test-said-stance-colors-evidence.mjs
//
// No DB, no network, no DOM beyond gen-hero-showcase.mjs's shared stub.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m}\n    expected ${JSON.stringify(b)}\n    got      ${JSON.stringify(a)}`);
const has = (h, n, m) => ok(String(h == null ? "" : h).includes(n), `${m}\n    missing ${JSON.stringify(n)}`);
const hasNot = (h, n, m) => ok(!String(h == null ? "" : h).includes(n), `${m}\n    should not contain ${JSON.stringify(n)}`);
const section = (t) => console.log(`\n   ── ${t}`);
const plain = (x) => String(x || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

const FILES = [
  "cmp-data.js", "politician-stances-core.js", "politician-stances-ext.js",
  "state-senate-stances.js", "stance-helpers.js", "issue-map.js",
  "acct-spotlight-data.js", "say-vs-do.js", "exec-action-data.js",
  "exec-record.js", "exec-record-ui.js", "consistency.js", "voting-record.js",
  "word-action.js", "profile-spine.js", "issue-colors.js", "related-issues.js",
  "profile-locker.js", "stance-tree.js", "pdx-issue-family.js",
];

function boot() {
  const win = makeSandbox();
  const ctx = vm.createContext(win);
  win.PROFILES = win.CMP_DATA;
  win.__err = [];
  // Empty formal lane so a candidate file can lead with the SAID brief.
  const rec = {};
  win.PDXVotingRecord = {
    memberRecords: (pid) => rec[pid] || [],
    fetchMember: () => {},
    noteMember: (pid, rows) => { rec[pid] = rows; },
  };
  for (const f of FILES) {
    try { vm.runInContext(R(f), ctx, { filename: f }); }
    catch (e) { win.__err.push(`${f}: ${e.message}`); }
  }
  win.PROFILES = win.CMP_DATA;
  const VR = win.PDXVotingRecord || {};
  const note = typeof VR.noteMember === "function" ? VR.noteMember.bind(VR) : (pid, rows) => { rec[pid] = rows; };
  VR.fetchMember = () => {};
  VR.noteMember = (pid, rows) => { rec[pid] = rows; note(pid, rows); };
  VR.memberRecords = (pid) => rec[pid] || [];
  win.PDXVotingRecord = VR;
  return win;
}

const win = boot();
if (win.__err.length) failures.push(`boot: ${win.__err.join(" | ")}`);
const CS = win.PDXConsistency, WA = win.PDXWordAction;
ok(CS && WA, "consistency.js or word-action.js did not load");
ok(typeof CS.sourceLabelOf === "function" && typeof CS.statedStanceEvidence === "function",
  "the source-label helper or the evidence preview is not exported");

const PID = "card_probe";
const CAMP = "https://example.com/campaign/schools";
const QUOTE = "He'll keep public money in public schools.";
win.CMP_DATA = win.CMP_DATA || {};
win.CMP_DATA[PID] = { id: PID, name: "Card Probe", office: "Candidate" };
win.PROFILES = win.CMP_DATA;
win.ISSUE_STANCE_DATA = win.ISSUE_STANCE_DATA || {};
win.ISSUE_STANCE_DATA[PID] = [
  {
    topic: "Public Schools", icon: "🍎", pos: "support", issueKey: "public_schools", issueStance: "support",
    text: "Campaigns on funding public schools.",
    source: { label: "Source: campaign page", url: CAMP },
    sources: [{
      type: "campaign issue page", label: "Source: campaign page", date: "2026-10-12",
      link: CAMP, excerpt: QUOTE, weight: "strong"
    }]
  },
  {
    topic: "School Choice", icon: "🎓", pos: "oppose", issueKey: "school_choice", issueStance: "oppose",
    text: "Opposes private-school vouchers.",
    source: { label: "Texas Tribune", url: "https://www.texastribune.org/vouchers-example/" },
    sources: [{
      type: "news article", label: "Texas Tribune", date: "2026-01-16",
      link: "https://www.texastribune.org/vouchers-example/",
      excerpt: "Led the fight against private-school vouchers.", weight: "strong"
    }]
  }
];

section("1. a leading Source: on the label is not printed twice");
eq(CS.sourceLabelOf("Source: campaign page"), "campaign page",
  "sourceLabelOf does not strip a single leading Source:");
eq(CS.sourceLabelOf("Source: Source: campaign page"), "campaign page",
  "sourceLabelOf does not collapse a doubled Source:");
eq(CS.sourceLabelOf("Texas Tribune"), "Texas Tribune",
  "sourceLabelOf rewrites a clean label");
const schools = CS.statedStance(PID, "public_schools");
ok(schools && schools.side === "support", "fixture: public_schools stance did not resolve");
eq(schools && schools.note, "Source: campaign page",
  `the store note is “${schools && schools.note}”, not a single Source: prefix`);
hasNot(schools && schools.note, "Source: Source:", "the store note itself doubled Source:");
const noteHtml = CS.statedStanceNoteHtml(schools);
hasNot(plain(noteHtml), "Source: Source:", "the rendered note prints Source: twice");
has(plain(noteHtml), "Source: campaign page", "the rendered note lost the campaign page source");
has(plain(noteHtml), "Curated stance", "the rendered note lost the curated signal");
// Render-time defence: a stale doubled note still prints once.
const stale = Object.assign({}, schools, { note: "Source: Source: campaign page" });
hasNot(plain(CS.statedStanceNoteHtml(stale)), "Source: Source:",
  "a doubled note is not cleaned at render time");

section("2. chips and rails take the support / oppose colours");
const set = WA.saidRowSet(PID);
const brief = WA.saidBriefHtml(PID, win.CMP_DATA[PID], set);
has(brief, "pdxwa-said-pat is-support", "the SUPPORTS chip is not marked is-support");
has(brief, "pdxwa-said-pat is-oppose", "the OPPOSES chip is not marked is-oppose");
has(brief, 'data-pdx-stance-side="support"', "the support row has no stance-side attribute for the rail");
has(brief, 'data-pdx-stance-side="oppose"', "the oppose row has no stance-side attribute for the rail");
has(plain(brief), "Supports", "the support label is missing");
has(plain(brief), "Opposes", "the oppose label is missing");
hasNot(brief, "pdxst-pat", "a SAID row borrowed the formal-record chip");
hasNot(brief, "RECORD", "a SAID row is labelled RECORD");
hasNot(brief, "PATTERN", "a SAID row is labelled PATTERN");
const CSS = R("word-action.css");
ok(/\.pdxwa-said-pat\.is-support\s*\{[^}]*#4ade80/.test(CSS),
  "the support chip does not use the #4ade80 token");
ok(/\.pdxwa-said-pat\.is-oppose\s*\{[^}]*#f87171/.test(CSS),
  "the oppose chip does not use the #f87171 token");
// The rail is the TOPIC colour, not the stance colour: no stance-side rule paints
// a rail, and the [data-ic] rules carry var(--pdx-ic). The chips above keep the side.
ok(!/\.pdxwa-(?:shape-row\.pdxwa-said-row|stated-row)(?:\[data-ic\])?\[data-pdx-stance-side="(?:support|oppose|mixed)"\][^{]*\{[^}]*border-left/.test(CSS),
  "a stance-side rule still paints the card's left rail instead of the topic colour");
ok(/\.pdxwa-shape-row\[data-ic\]\s*\{[^}]*border-left:\s*4px solid var\(--pdx-ic\)/.test(CSS),
  "the said card's rail is not the topic colour");
ok(/\.pdxwa-stated-row\[data-ic\]\s*\{[^}]*border-left:\s*4px solid var\(--pdx-ic\)/.test(CSS),
  "the stated row's rail is not the topic colour");
ok(/\.pdxwa-sg\[data-ic\]\s*\{[^}]*border-left:\s*4px solid var\(--pdx-ic\)/.test(CSS),
  "the topic group header does not wear its topic colour");
// Formal-record brief rows keep the issue-colour rail.
ok(/\.pdxwa-shape-row\[data-ic\]\s*\{[^}]*var\(--pdx-ic\)/.test(CSS),
  "the formal-record brief row rail no longer uses the issue colour");

section("3. one evidence item, with a source link and an issue file link");
const ev = CS.statedStanceEvidence(PID, schools);
ok(ev && ev.url === CAMP, `no evidence preview for the campaign card (got ${JSON.stringify(ev)})`);
eq(ev && ev.label, "campaign page", `the evidence label is “${ev && ev.label}”, not a stripped Source:`);
has(ev && ev.summary, "public money in public schools", "the evidence preview lost the quote");
eq(ev && ev.date, "2026-10-12", `the evidence date is “${ev && ev.date}”`);
has(brief, "pdxwa-said-ev", "the SAID brief has no evidence block");
has(brief, "View source", "the evidence block has no View source link");
has(brief, CAMP, "the evidence block does not link the campaign page");
has(brief, "Issue file", "the evidence block has no issue-file link");
has(brief, "Oct 12, 2026", "the evidence block does not show the source date");
has(plain(brief), "keep public money in public schools", "the evidence block lost the quote");
hasNot(plain(brief), "Source: Source:", "the brief prints Source: twice");
// Hide when there is nothing to show.
ok(!CS.statedStanceEvidence(PID, { key: "healthcare", side: "support", source: "curated" }),
  "an issue with no sources still produced an evidence preview");

section("4. the retired Word vs Action stated list: its stances now read from the tree leaves");
eq(WA.statedListHtml(PID) || "", "", "the retired stated list still prints");
const skeys = WA.statedKeys(PID);
ok(skeys.length > 0, "the stated positions are still counted");
const TREE = win.PDXStanceTree;
const th = TREE ? TREE.html(PID, { uid: "c" }) : "";
ok(th.length > 0, "fixture: the tree renders for this person");
const saidSides = [...th.matchAll(/data-pdxtree-said="(support|oppose|mixed|none)"/g)].map((m) => m[1]);
ok(saidSides.includes("support"), "a tree leaf carries the support side");
has(th, "pdxtree-said s-support", "the tree leaf Said chip for support is marked s-support");
if (saidSides.includes("oppose")) has(th, "pdxtree-said s-oppose", "the tree leaf Said chip for oppose is marked s-oppose");
const leafOf = (k) => (th.match(new RegExp('<div class="pdxtree-leaf[^"]*"[^>]*data-pdxtree-issue="' + k + '"[^>]*>')) || [""])[0];
ok(skeys.every((k) => /data-pdxtree-said="(support|oppose|mixed)"/.test(leafOf(k))), "every stated position's leaf carries its stated side");
// The wording and source open from the leaf's drawer, which reads the same evidence (section 3).
ok(/data-pdxtree-dos="/.test(th), "each leaf still opens the issue drawer that shows the quote and its source");
hasNot(plain(th), "Source: Source:", "the tree prints Source: twice");

section("5. James Talarico's healthcare card does not double Source:");
const JT = "james_talarico";
ok(win.CMP_DATA && win.CMP_DATA[JT], "fixture: James Talarico is not in the roster");
const hc = CS.statedStance(JT, "healthcare");
ok(hc && hc.side === "support", "Talarico's healthcare stance did not resolve");
hasNot(hc && hc.note, "Source: Source:", `Talarico healthcare note doubled Source: (“${hc && hc.note}”)`);
const jtSet = WA.saidRowSet(JT);
const jtBrief = WA.saidBriefHtml(JT, win.CMP_DATA[JT], jtSet);
hasNot(plain(jtBrief), "Source: Source:", "Talarico's SAID brief prints Source: twice");
if (jtBrief) {
  has(jtBrief, "pdxwa-said-pat is-support", "Talarico's brief has no support-coloured chip");
  has(jtBrief, "View source", "Talarico's brief has no evidence source link");
}

if (failures.length) {
  console.log(`\n✗ ${failures.length} failed, ${passed} passed\n`);
  for (const f of failures) console.log("  – " + f);
  process.exit(1);
}
console.log(`\n✓ ${passed} passed`);
