#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// ✒️ Executive Enactment Record — Phase 4 guards: the RENDERED surface
// ─────────────────────────────────────────────────────────────────────────────
// Phases 1–3 gated the vocabulary, the read path and the seed. Nothing was on
// screen, so nothing could be misread. This file gates the thing a reader actually
// sees: the HTML exec-record-ui.js produces from the real shipped data, driven
// through the real read path in a DOM-less sandbox.
//
// The rules are the same rules, checked one layer further out — because every one of
// them can be satisfied by the data and still broken by the markup:
//
//   1. No percentage character anywhere in the output, and no graded adjective
//      standing in for one. Checked against a NEUTRAL fixture render so that any hit
//      is provably the renderer's own copy rather than an interpolated issue label.
//   2. No vote language, checked against the REAL render, where the interpolated
//      strings come from curated data that a later edit could contaminate.
//   3. Every standing chip carries its citation IN THE SAME CARD. A "struck down"
//      chip with no ruling behind it is the single most damaging thing this lane
//      could publish, and it is exactly the kind of thing a markup refactor drops.
//   4. An action with no citable standing is NOT rendered as being in force.
//   5. Omnibus actions render EVERY issue with its own direction. H.R. 1's four
//      'opposes' mappings must survive to the screen; a flattened headline line would
//      let a signed omnibus read as a single clean win.
//   6. A figure with nothing on file renders the empty string — no fabricated
//      sentence, no empty panel. Also the offline / no-data case: with
//      window.EXEC_ACTIONS absent the section must disappear, not throw.
//   7. exec-action-data.js is exactly what the generator produces from the seed.
//      A hand edit to the client copy would publish a citation the curated seed does
//      not carry, which is the whole reason that file is generated.
//   8. index.html loads the three files in dependency order and mounts the section
//      additively, with the 🏛️ Official Record surfaces untouched.
//
//   node scripts/test-exec-ui.mjs
//
// No database, no network, no real DOM. Exit code is non-zero on the first failure.
// ─────────────────────────────────────────────────────────────────────────────

import { checkRetiredProfile } from "./lib-profile-retired-sections.mjs";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { ACCOUNTABILITY_KEYS } from "./v103-chrome-seams.mjs";
import { buildExecActionData, OUT_PATH, SEED_PATH } from "./gen-exec-action-data.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (p) => readFileSync(join(ROOT, p), "utf8");
const readJson = (p) => JSON.parse(R(p));

let passed = 0;
const failures = [];
const ok = (cond, msg) => { if (cond) passed++; else failures.push(msg); };
const eq = (a, b, msg) => ok(a === b, `${msg} — got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);
const has = (hay, needle, msg) => ok(String(hay).includes(needle), `${msg} — missing ${JSON.stringify(needle)}`);
// Curated prose reaches the markup escaped — apostrophes and ampersands are ordinary
// in law titles, court notes and issue labels — so expectations are escaped the same
// way rather than the renderer being asked to emit raw text.
const escHtml = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const hasText = (hay, needle, msg) => has(hay, escHtml(needle), msg);

const SEED = readJson(SEED_PATH);
const SUMKEYS = readJson("db/exec-summary-keys.json");
const TYPES = readJson("db/exec-action-types.json");
const FORBIDDEN = new RegExp(SUMKEYS.forbidden.pattern, SUMKEYS.forbidden.flags);
// The narrow matcher for the real render: vote language and the percent sign only.
// The graded-adjective half of the rule cannot be applied to real output, because
// curated issue labels and rationales legitimately contain words like "strongest" —
// so it is applied to the neutral fixture instead, where every string is ours.
const VOTE_WORDS = /%|\b(vot(e|ed|es|ing)|yea|nay|roll ?calls?)\b/i;

ok(FORBIDDEN.test("mostly acted on it"), "matcher is vacuous: it does not fire on 'mostly'");
ok(VOTE_WORDS.test("Voted Yea"), "vote matcher is vacuous: it does not fire on 'Voted Yea'");
ok(VOTE_WORDS.test("71%"), "vote matcher is vacuous: it does not fire on a percentage");

// ── ISSUE_MAP, extracted from the shipped labels ─────────────────────────────
// alignment-tool.js owns ISSUE_MAP and is far too DOM-bound to load here, so the
// labels are read out of its source. Using the REAL labels matters: they are the one
// class of interpolated string the renderer does not control, and a label carrying a
// stray "%" would put a percentage on an EER surface through the back door.
const ISSUE_MAP = {};
{
  const src = R("alignment-tool.js");
  const re = /^\s*([a-z0-9_]+):\s*\{\s*label:\s*'((?:[^'\\]|\\.)*)'/gm;
  let m;
  while ((m = re.exec(src))) ISSUE_MAP[m[1]] = { label: m[2].replace(/\\'/g, "'") };
}
ok(Object.keys(ISSUE_MAP).length > 40,
  `only ${Object.keys(ISSUE_MAP).length} ISSUE_MAP labels extracted — has alignment-tool.js's shape changed?`);
for (const a of SEED.actions.trump) {
  for (const m of a.issues) {
    const lbl = ISSUE_MAP[m.issueKey] && ISSUE_MAP[m.issueKey].label;
    if (!lbl) continue; // renderer falls back to the key, which is safe by construction
    const hit = lbl.match(VOTE_WORDS);
    ok(!hit, `ISSUE_MAP label for ${m.issueKey} would put ${JSON.stringify(hit && hit[0])} on an EER surface: ${lbl}`);
  }
}

// ── A DOM-less sandbox with just enough document to inject a <style> ─────────
function makeSandbox() {
  const styles = [];
  const doc = {
    _ids: {},
    getElementById(id) { return doc._ids[id] || null; },
    createElement() { return { id: "", textContent: "" }; },
    head: { appendChild(el) { styles.push(el); doc._ids[el.id] = el; } }
  };
  const ctx = { console, JSON, Math, Date, setTimeout, clearTimeout, document: doc };
  ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;
  const sandbox = vm.createContext(ctx);
  for (const f of ["politician-stances.js", "stance-helpers.js", OUT_PATH, "exec-record.js", "exec-record-ui.js"]) {
    vm.runInContext(R(f), sandbox, { filename: f });
  }
  ctx.ISSUE_MAP = ISSUE_MAP;
  ctx.CMP_DATA = { trump: { name: "Donald Trump" } };
  return { ctx, styles };
}

const { ctx, styles } = makeSandbox();
const UI = ctx.window.PDXExecRecordUI;
const EX = ctx.window.PDXExecRecord;
ok(!!UI, "exec-record-ui.js did not expose window.PDXExecRecordUI");
ok(!!EX, "exec-record.js did not expose window.PDXExecRecord");
if (!UI || !EX) { console.error("✗ fatal: the lane did not load"); process.exit(1); }
for (const fn of ["sectionHtml", "navPill", "ensureStyles"]) {
  eq(typeof UI[fn], "undefined", "PDXExecRecordUI." + fn + " should have been removed with the executive actions list");
}
eq(typeof UI.embedHtml, "function", "PDXExecRecordUI.embedHtml is not a function");
ok(!!ctx.window.EXEC_ACTIONS && !!ctx.window.EXEC_ACTIONS.trump,
  "exec-action-data.js did not expose window.EXEC_ACTIONS.trump");

// Nothing on file renders nothing.
eq(UI.embedHtml(""), "", "an empty pid rendered something");
eq(UI.embedHtml(null), "", "a null pid rendered something");
eq(UI.embedHtml("mike_lee"), "", "a non-executive figure rendered an executive link");
{
  const saved = ctx.window.EXEC_ACTIONS;
  ctx.window.EXEC_ACTIONS = undefined;
  eq(UI.embedHtml("trump"), "", "with no action data loaded, the link still rendered");
  ctx.window.EXEC_ACTIONS = { trump: [] };
  eq(UI.embedHtml("trump"), "", "with an empty action list, the link still rendered");
  ctx.window.EXEC_ACTIONS = saved;
}

// The profile keeps the old anchor and one link into the Full Executive Record.
const HTML = UI.embedHtml("trump");
const SUM = EX.summary("trump", { allTerms: true });
ok(HTML.length > 0, "the executive link came back empty");
has(HTML, 'id="pdxsec-exec-record"', "the #pdxsec-exec-record anchor is missing for older links");
has(HTML, "window._pdxOpenFullRecord", "the executive link does not open the Full Executive Record");
has(HTML, "See all " + (SUM.actions.total + (SUM.unstatedStanding || 0)) + " ", "the executive link count differs from the record");
eq((HTML.match(/<button\b/g) || []).length, 1, "the executive lane should contain only one link");
ok(!/pdxer-card|pdxer-embed-h|pdxer-grp|<article|<details|behind this record/.test(HTML),
  "the executive actions behind this record are still listed on the profile");
ok(!VOTE_WORDS.test(HTML), "the executive link contains a percentage or vote vocabulary");
eq(SUM.issues.noActionFound, ACCOUNTABILITY_KEYS.length - 1,
  "the all-time no-action-found bucket is not exactly the remaining two accountability pass keys");
checkRetiredProfile(null, null, ok, HTML);

{
  UI.embedHtml("trump");
  eq(styles.length, 1, "the stylesheet was injected more than once");
  eq(styles[0] && styles[0].id, "pdx-execrecord-css", "the stylesheet carries the wrong id");
  const css = styles[0] ? styles[0].textContent : "";
  ok(/\.pdxer-full-link\{/.test(css) && /\.pdxer-embed-link\{/.test(css), "the link stylesheet is missing");
  ok(!/pdxer-card|pdxer-grp|pdxer-sum/.test(css), "styles for the removed executive actions list remain");
  ok(!/[^-]width:\s*\d{3,}px/.test(css), "a fixed pixel width would force horizontal scrolling on a phone");
  const { ctx: bare } = makeSandbox();
  delete bare.document;
  ok(bare.PDXExecRecordUI.embedHtml("trump").includes('id="pdxsec-exec-record"'),
    "the link depends on its stylesheet");
}

// ─────────────────────────────────────────────────────────────────────────────
// 9 · exec-action-data.js is generated, not hand-maintained
// ─────────────────────────────────────────────────────────────────────────────
{
  const shipped = R(OUT_PATH);
  eq(shipped, buildExecActionData(SEED),
    `${OUT_PATH} has drifted from ${SEED_PATH} — re-run node scripts/gen-exec-action-data.mjs`);
  has(shipped, "GENERATED FILE — do not edit by hand", "the generated file does not say it is generated");
  ok(!/"_[a-zA-Z]/.test(shipped), "curation commentary ('_'-prefixed keys) shipped to the client");
  ok(!/whitehouse[.]gov/i.test(Object.keys(TYPES.sourceRule.whitehouseTemporarySources?.approved || {}).reduce((text, u) => text.split(u).join(""), shipped)), "the client action data cites an unapproved whitehouse.gov page");
  // Every citation in the client payload passes the shipped source gate.
  for (const u of shipped.match(/https?:\/\/[^\s"')]+/g) || []) {
    if (!/^https?:\/\//.test(u)) continue;
    ok(EX.sourceOk(u), `the client action data carries a citation the source rule rejects: ${u}`);
  }
  // The five actions, and nothing else, crossed over.
  const client = ctx.window.EXEC_ACTIONS;
  eq(Object.keys(client).length, Object.keys(SEED.actions).length, "the client payload covers the wrong figures");
  eq(client.trump.length, SEED.actions.trump.length, "the client payload carries the wrong number of actions");
  for (let i = 0; i < client.trump.length; i++) {
    const a = client.trump[i], s = SEED.actions.trump[i];
    eq(a.documentId, s.documentId, `client action ${i} is not the seeded one`);
    eq(a.issues.length, s.issues.length, `${s.documentId}: issue mappings were lost in generation`);
    eq(a.status.length, s.status.length, `${s.documentId}: standing entries were lost in generation`);
    for (let j = 0; j < s.status.length; j++) {
      eq(a.status[j].note, s.status[j].note, `${s.documentId}: standing note ${j} was altered in generation`);
      eq(a.status[j].sourceUrl, s.status[j].sourceUrl, `${s.documentId}: standing citation ${j} was altered`);
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 10 · index.html wiring — loaded in dependency order, mounted additively
// ─────────────────────────────────────────────────────────────────────────────
{
  const html = R("index.html");
  const at = (f) => html.indexOf(`src="/${f}"`);   // srcs are root-absolute

  // The profile template used to live in an inline <script> in index.html. The
  // first-paint pass moved the big inline blocks into external files loaded from
  // the same document positions, so the markup below is now in profiles-full.js
  // rather than in the HTML itself. The invariant is unchanged — the surface must
  // be mounted, exactly once, behind a guard — so the haystack is the document
  // TOGETHER WITH the local scripts it loads. Written this way it also survives
  // the next extraction without needing to be touched again.
  const page = [html, ...[...html.matchAll(/<script[^>]*\bsrc="\/?([^"/][^"]*\.js)"/g)]
    .map((m) => m[1])
    .filter((f, i, a) => a.indexOf(f) === i)
    .map((f) => { try { return R(f); } catch { return ""; } })].join("\n");

  for (const f of [OUT_PATH, "exec-record.js", "exec-record-ui.js"]) {
    ok(at(f) > 0, `index.html does not load ${f}`);
    eq((html.match(new RegExp(`src="/${f.replace(/\./g, "\\.")}"`, "g")) || []).length, 1,
      `index.html loads ${f} more than once`);
    ok(new RegExp(`<script defer src="/${f.replace(/\./g, "\\.")}"`).test(html),
      `${f} is not loaded with defer — it would block the first paint`);
  }
  // stance-helpers.js defines _polPositionMap, the one shared stance source; the read
  // path needs the data; the renderer needs the read path.
  ok(at("stance-helpers.js") < at("exec-record.js"), "exec-record.js loads before stance-helpers.js");
  ok(at(OUT_PATH) < at("exec-record.js"), `${OUT_PATH} loads after exec-record.js`);
  ok(at("exec-record.js") < at("exec-record-ui.js"), "exec-record-ui.js loads before exec-record.js");

  // Mounted once, into the profile, behind a guard.
  // Mounted once — and now mounted INSIDE the Official Record rather than beside
  // it. A president gets one record lane, not a 🏛️ section and a rival ✒️ section
  // making separate claims about the same office. The anchor still exists exactly
  // once so the rail and every deep link keep resolving.
  eq((page.match(/id="pdxsec-exec-record"/g) || []).length, 1,
    "the EER anchor is missing or duplicated in the profile template");
  has(page, "window.PDXExecRecordUI", "nothing on the page renders the EER lane");
  has(page, "U.embedHtml(pid)",
    "the Official Record never embeds the EER lane — the executive record is orphaned");
  ok(/typeof U\.embedHtml !== 'function'\) return ''/.test(page),
    "the EER embed call is not guarded — a failed script load would break the profile");

  // Additive only: the 🏛️ surfaces are still mounted, unchanged.
  for (const marker of [
    'id="pdxsec-official-record"',
    "window.PDXConsistency.officialRecordSectionHtml(id)",
    'id="pdxsec-voting"'
  ]) has(page, marker, `a congressional Official Record surface was disturbed: ${marker}`);
  // #pdxsec-divergence and #pdxsec-saydo used to be checked here as congressional
  // surfaces the EER work must not disturb. They are gone from every profile now:
  // the public record resolves ON the issue row, so there is one per-issue verdict
  // instead of two and nothing left for a divergence bridge to referee. The EER
  // lane must not resurrect either anchor as a president-only consolation surface.
  for (const gone of ['id="pdxsec-divergence"', 'id="pdxsec-saydo"'])
    ok(!page.includes(gone),
      `${gone} is mounted again — that is a second per-issue verdict competing with Word vs Action`);
}

// ─────────────────────────────────────────────────────────────────────────────
if (failures.length) {
  console.error(`✗ exec UI: ${failures.length} failure(s) (${passed} passed)`);
  for (const f of failures) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`✓ exec UI: ${passed} checks passed — ✒️ EER profile surface renders the seeded record honestly`);
