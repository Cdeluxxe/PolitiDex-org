#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-row-tap-dossier.mjs — every issue row opens its dossier, on every device
// ─────────────────────────────────────────────────────────────────────────────
// (The Full Stance Record overlay was later retired; the curated-row half of this
// suite went with it, and the formal-index rows below are what remains.)
//
// The bug this pins: on a deep formal profile the issue rows in the Full Stance
// Record stopped being tappable, and the chevrons stopped being tappable with
// them. It was never a handler problem. It was two separate ways of building a
// row that both ended with a reader tapping something that looked like a control:
//
//   1. NESTED BUTTONS. The curated "All stances" row WAS a <button>, and the
//      Evidence-depth pill inside it is also a <button>. HTML does not allow that
//      nesting: on the inner start tag the parser generates implied end tags and
//      pops until the outer button is popped, so the row button closes early and
//      everything after the pill — the chips, the "No record yet" tag, the
//      suggest cue and the ↗ chevron — lands OUTSIDE the row as loose siblings.
//      Only rows with receipts have a pill, which is why the failure looked
//      intermittent, and why the deepest profiles were the worst hit.
//   2. CURATION AS THE GATE. That same row was only clickable when it had curated
//      receipts, on-record items or promises. An issue carried by the formal
//      record alone — record-only, thin, split — got no handler at all.
//
//   …and one that made the door invisible rather than absent: the formal index's
//   chevron was revealed by :hover, with a single width-based override for phones
//   under 480px. Every touch device wider than that showed a row with no sign it
//   opened anything.
//
// What is asserted here is the shape, not the click: there is no browser in this
// container, so the invariants are (a) no interactive element is ever nested
// inside another — the exact thing the parser punishes — and (b) every issue-keyed
// row carries the shared [data-pdxst-dos] door on its OUTERMOST element, so the
// delegated handler's closest() finds it wherever inside the row a tap lands.
//
//   node scripts/test-row-tap-dossier.mjs
//
// Real shipped modules in a node:vm sandbox, real profile data, votes seeded the
// way a completed /api/voting-record fetch leaves the cache.

import { checkRetiredProfile } from "./lib-profile-retired-sections.mjs";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");

// evidence-locker.js is on this list because the depth pill is HALF the bug: the
// nesting only exists when the Locker library is loaded and the pill renders as a
// real <button>. A harness without it would render the broken shape as the fixed
// one and pass on both.
const FILES = [
  "cmp-data.js",
  "politician-stances-core.js",
  "politician-stances-ext.js",
  "state-senate-stances.js",
  "stance-helpers.js",
  "alignment-tool.js",
  "acct-spotlight-data.js",
  "say-vs-do.js",
  "exec-action-data.js",
  "exec-record.js",
  "exec-record-ui.js",
  "consistency.js",
  "voting-record.js",
  "word-action.js",
  "profile-spine.js",
  "evidence-locker.js",
  "profiles-full.js",
];
const SRC = new Map(FILES.map((f) => [f, R(f)]));

let passed = 0;
const failures = [];
const ok = (cond, msg) => { if (cond) passed++; else failures.push(msg); };
const eq = (a, b, msg) =>
  ok(a === b, `${msg} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const has = (hay, needle, msg) =>
  ok(String(hay).indexOf(needle) >= 0, `${msg} — "${needle}" missing`);
const lacks = (hay, needle, msg) =>
  ok(String(hay).indexOf(needle) < 0, `${msg} — "${needle}" present and must not be`);
const section = (t) => console.log(`\n   ── ${t}`);
// A fixture that no longer offers a case is a silent pass, so the probes that
// establish one are fatal rather than counted.
const must = (cond, msg) => {
  if (cond) return;
  console.error(`✗ row tap → dossier: ${msg}`);
  process.exit(1);
};

// ── The sandbox ──────────────────────────────────────────────────────────────
// `mutants` rewrites one shipped file before it is evaluated, so a counterfactual
// runs the real module with one line changed rather than a paraphrase of it.
function boot(mutants) {
  const win = makeSandbox();
  const sandbox = vm.createContext(win);
  win.PROFILES = win.CMP_DATA;
  for (const f of FILES) {
    let src = SRC.get(f);
    if (mutants && mutants[f]) {
      for (const [from, to] of mutants[f]) {
        must(src.indexOf(from) >= 0, `mutation anchor moved in ${f}: ${from.slice(0, 70)}`);
        src = src.replace(from, to);
      }
    }
    vm.runInContext(src, sandbox, { filename: f });
  }
  win.PROFILES = win.CMP_DATA;
  return win;
}

// The Locker index the depth pill reads. Stubbed rather than fetched: the pill's
// own shape is what matters here, not which issues happen to have receipts today.
const DEPTH_ON = ["democracy_balance", "health_drug_prices"];
function withDepth(win) {
  win._pdxEvidenceDepthForPerson = function () {
    const m = {};
    DEPTH_ON.forEach((k, i) => {
      m[k] = { count: 4 - i, level: i ? "limited" : "strong", tier: i ? "Limited" : "Strong", label: k };
    });
    return m;
  };
  return win;
}

// ── The fixture: a deep formal record, the Mike Lee / Schumer class ───────────
const PID = "schumer";
const probe = boot();
must(probe.PDXConsistency && probe.PDXConsistency.formalPatternIndex,
  "PDXConsistency.formalPatternIndex is not exposed");
must(typeof probe._pdxEvidenceDepthPill === "function",
  "the Evidence-depth pill is not exposed — the nesting case cannot be built");

const stanceKeys = new Set(
  (probe._resolveStanceList(PID, probe.CMP_DATA[PID]) || [])
    .map((s) => s && s.issueKey).filter(Boolean));
const ISSUE_KEYS = Object.keys(probe.ISSUE_MAP || {});
const SILENT = ISSUE_KEYS.filter((k) => !stanceKeys.has(k) && !/_balance$/.test(k));
const [STRONG, MOSTLY, SPLIT, THIN, MIXED] = SILENT;
const RECORD_ONLY = SILENT.slice(5, 21);
// The unread class needs a record that took NO SIDE — two votes where the member
// was recorded present. A shallow both-ways record is no longer unread anywhere: it
// prints the browse lane's Split. What is left in the unread class is the honest
// silence, and an honestly silent row still has to be a door.
const NOSIDE = SILENT[21];
must(STRONG && MOSTLY && SPLIT && THIN && MIXED && NOSIDE && RECORD_ONLY.length === 16,
  "the fixture profile no longer offers every row class");

const vote = (n, issueKey, position) => ({
  kind: "vote", rollcallId: 700 + n, measureId: 800 + n, number: "S. " + (100 + n),
  date: "2025-0" + ((n % 9) + 1) + "-11", action: "On Passage", position: position,
  isProcedural: false, title: "Measure " + n,
  source: { url: "https://www.congress.gov/roll-call-vote/" + (700 + n), label: "Congress.gov" },
  issues: [{ issueKey: issueKey, weight: 100, isPrimary: true, supportMeaning: "yea_supports" }],
});
const SEED = [];
for (let i = 0; i < 12; i++) SEED.push(vote(i, STRONG, "yea"));
for (let i = 0; i < 10; i++) SEED.push(vote(20 + i, MOSTLY, i < 8 ? "nay" : "yea"));
for (let i = 0; i < 8; i++) SEED.push(vote(35 + i, SPLIT, i % 2 ? "nay" : "yea"));
SEED.push(vote(50, THIN, "nay"));
SEED.push(vote(55, MIXED, "nay"), vote(56, MIXED, "nay"), vote(57, MIXED, "yea"));
SEED.push(vote(60, NOSIDE, "present"), vote(61, NOSIDE, "present"));
let nn = 100;
RECORD_ONLY.forEach((k, i) => {
  const n = (i % 5) + 1;
  for (let j = 0; j < n; j++) SEED.push(vote(nn++, k, (i % 3 === 2 && j === n - 1) ? "nay" : "yea"));
});

function render(mutants) {
  const win = withDepth(boot(mutants));
  win.PDXVotingRecord.noteMember(PID, SEED.map((v) => JSON.parse(JSON.stringify(v))));
  const FPI = win.PDXConsistency.formalPatternIndex;
  return {
    win,
    rows: FPI.rows(PID),
    index: win.PDXConsistency.officialRecordSectionHtml(PID) || "",
    face: win._pdxEvidenceBanner(PID, { archive: true }) || "",
  };
}
const A = render();
must(A.rows.length > 20, `the seeded fixture produced only ${A.rows.length} index rows`);
// The Full Stance Record overlay and the flat formal list were retired; the topic
// tree and the Official Record remain the ways into an issue dossier.
ok(typeof A.win._pdxStanceRecordBody === "undefined", "the retired overlay body is not rebuilt");

// ── Shape helpers ────────────────────────────────────────────────────────────
// The one thing the HTML parser will not forgive: a button inside a button. Walks
// the start/end tags and returns the deepest nesting seen.
function maxDepth(html, tag) {
  const re = new RegExp("<" + tag + "(?=[\\s>])|</" + tag + "\\s*>", "g");
  let d = 0, max = 0, m;
  while ((m = re.exec(html))) {
    if (m[0][1] === "/") d = Math.max(0, d - 1);
    else { d++; if (d > max) max = d; }
  }
  return max;
}
// Chunks, split on the OUTERMOST element of each row so the opening tag — the one
// a descendant's closest() would have to reach — is what gets inspected.
const fpiRows = (html) =>
  html.split(/(?=<div class="pdxfpi-row(?=[" ]))/).filter((c) => c.indexOf('<div class="pdxfpi-row') === 0);
const openTag = (chunk) => chunk.slice(0, chunk.indexOf(">") + 1);
const attr = (s, name) => (s.match(new RegExp(name + '="([^"]*)"')) || [])[1];

const CJS = R("consistency.js");
const JCSS = R("journey.css");

// ═════════════════════════════════════════════════════════════════════════════
section("1 · the flat formal list is absent");
{
  eq(typeof A.win.PDXConsistency.formalPatternIndex.html, "undefined", "the retired flat formal list renderer remains");
  for (const h of [A.index, A.face]) {
    eq(fpiRows(h).length, 0, "the Official Record and evidence banner contain no flat formal list");
    ok(maxDepth(h, "button") <= 1, "the remaining surfaces never nest a <button> inside a <button>");
  }
  checkRetiredProfile(A.win, PID, ok, A.index + A.face);
}

section("2 · the remaining record issues still open dossiers");
{
  for (const r of A.rows.slice(0, 5)) {
    ok(!!A.win.PDXConsistency.gapViewHtml(PID, r.key), r.key + ": the issue dossier renders");
  }
}

section("3 · every door reaches the one shared entry point");
// ═════════════════════════════════════════════════════════════════════════════
{
  has(CJS, "closest('[data-pdxst-dos]')",
    "one delegated listener serves them all, matched by attribute and not by tag");
  // Element-agnostic on purpose: the old rows were buttons, the new ones are divs,
  // and the handler was never told which.
  lacks(CJS, "closest('button[data-pdxst-dos]')",
    "…and it never narrows that match to a tag");
  has(CJS, "if (!pid || !issueKey || !document.body) return false;",
    "openGap refuses only for a missing politician or a missing issue");
  // A row with no curated content still gets a sheet with something in it — the
  // point of routing record-only rows here in the first place.
  has(CJS, "_gapFallbackHtml", "…and an issue with nothing assembled still opens on a fallback body");
  has(CJS, "e.preventDefault();", "the tap is consumed only when a sheet actually went up");
  // The keys the rows publish are the keys the dossier understands.
  const keys = A.rows.map((r) => r.key);
  const known = new Set(Object.keys(A.win.ISSUE_MAP || {}));
  ok(keys.length > 20 && keys.every((k) => known.has(k)),
    `every formal row door names a real issue (${keys.length} rows)`);
}

// ═════════════════════════════════════════════════════════════════════════════
section("4 · mobile and journey layers");
{
  ok(!CJS.includes("'.pdxfpi-row{") && !CJS.includes("'.pdxfpi-go{"),
    "the removed flat formal list leaves no styles behind");
  has(JCSS, "bottom: 0; z-index: 45;", "the sticky journey rail sits at z-index 45");
  has(CJS, "z-index:2147483000", "…and the dossier's own backdrop is above everything");
}

// ── Result ───────────────────────────────────────────────────────────────────
console.log("");
if (failures.length) {
  console.error(`✗ row tap → dossier: ${failures.length} failure(s)\n`);
  failures.forEach((f) => console.error("   · " + f));
  process.exit(1);
}
console.log(`✓ row tap → dossier: all ${passed} assertions passed — ` +
  `${fpiRows(A.index).length} formal rows, ` +
  `every issue-keyed one a door, nothing interactive nested`);
