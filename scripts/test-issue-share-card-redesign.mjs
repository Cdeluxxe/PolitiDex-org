#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-issue-share-card-redesign.mjs — the issue share card (/p/<pid>?issue=<key>)
// ─────────────────────────────────────────────────────────────────────────────
// The issue drawer is also the landing page for a shared issue card. The redesign
// gives it:
//   · the issue's canonical branch colour (PDXIssueColors) on the sheet and the
//     header, plus a canonical branch pill naming the core issue;
//   · navy-and-gold polish: deep navy surface, gold photo ring, wordmark header,
//     and a gold "Share this issue" call to action at the foot;
//   · a visual order set in CSS only (order + grid), so the DOM order the drawer
//     tests read is unchanged;
//   · no party chip (site rule): office and state only.
//
//   node scripts/test-issue-share-card-redesign.mjs
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";
import { buildCorpus } from "./vr-record-corpus.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m}\n      got:  ${JSON.stringify(a)}\n      want: ${JSON.stringify(b)}`);

const win = makeSandbox();
const ctx = vm.createContext(win);
win.PROFILES = win.CMP_DATA;
for (const f of [
  "cmp-data.js", "politician-stances-core.js", "politician-stances-ext.js",
  "state-senate-stances.js", "stance-helpers.js", "issue-map.js",
  "acct-spotlight-data.js", "say-vs-do.js", "exec-action-data.js",
  "exec-record.js", "exec-record-ui.js", "consistency.js", "voting-record.js",
  "word-action.js", "profile-spine.js", "profiles-full.js", "issue-colors.js",
  "related-issues.js", "share-anywhere.js", "pdx-issue-family.js",
]) {
  try { vm.runInContext(R(f), ctx, { filename: f }); } catch (e) { failures.push(`boot ${f}: ${e.message}`); }
}
win.PROFILES = win.CMP_DATA;
const corpus = buildCorpus(ROOT);
for (const [pid, recs] of corpus.byMember) {
  try { win.PDXVotingRecord.noteMember(pid, recs); } catch { /* not a member */ }
}
const CS = win.PDXConsistency;
const IC = win.PDXIssueColors;
ok(CS && typeof CS.gapViewHtml === "function", "PDXConsistency.gapViewHtml is exported");
ok(IC && typeof IC.getIssueColor === "function", "PDXIssueColors is loaded");

const cs = R("consistency.js");
// The stylesheet ensureStyles() injects, as source text.
const cssStart = cs.indexOf("ISSUE SHARE-CARD REDESIGN");
ok(cssStart > 0, "ensureStyles carries the issue share-card redesign block");
const css = cssStart > 0 ? cs.slice(cssStart, cs.indexOf("st.id = 'pdx-consistency-css'", cssStart)) : "";

// ── 1 · canonical branch pill + branch colour, on real drawers ──────────────
const CASES = [
  ["merkley", "epstein_files_transparency"],
  ["lee", "lands_preserve"],
  ["cox", "water"],
  ["sanders", "healthcare"],
  ["cruz", "border_security"],
  ["warren", "healthcare"],
];
let rendered = 0;
for (const [pid, key] of CASES) {
  const h = (CS && CS.gapViewHtml(pid, key)) || "";
  const tag = `${pid}/${key}`;
  if (!h) { failures.push(`${tag}: drawer did not render`); continue; }
  rendered++;
  const tok = IC.getIssueColor(key);
  const pill = /<span class="pdxgap-branch([^"]*)" data-pdxgap-branch="([^"]*)"([^>]*)>([\s\S]*?)<\/span><\/span>/.exec(h);
  ok(!!pill, `${tag}: canonical branch pill is missing`);
  if (pill) {
    eq(pill[2], tok.key || "other", `${tag}: branch pill names the canonical core issue`);
    ok(pill[4].includes(String(tok.label).replace(/&/g, "&amp;")), `${tag}: branch pill prints the canonical branch label`);
    ok(pill[3].includes(`--pdx-ic:${tok.color};`), `${tag}: branch pill carries the canonical branch colour`);
    if (tok.mapped) ok(/\bpdxc-ic\b/.test(pill[1]), `${tag}: mapped branch pill turns the issue-colour skin on`);
    const titleAt = h.search(/class="pdxgap-title/);
    ok(h.indexOf("pdxgap-branch") < titleAt, `${tag}: branch pill sits with the issue title`);
  }
  // The sheet's colour rides in on the trailing scoped skin.
  const skin = /<style data-pdxgap-isc-skin="1">#pdxc-gap-back \.pdxgap-sheet\{([^<]*)\}<\/style>$/.exec(h);
  ok(!!skin, `${tag}: the sheet skin is appended at the end of the card`);
  if (skin) {
    ok(skin[1].includes(`--pdx-ic:${tok.color};`), `${tag}: sheet skin carries --pdx-ic for the branch`);
    ok(skin[1].includes(`--pdx-ic-wash:${tok.wash};`), `${tag}: sheet skin carries --pdx-ic-wash for the branch`);
  }
  // DOM anchors the drawer tests depend on are unchanged.
  ok(h.indexOf('<div class="pdxgap-h pdxgap-h2">') === 0, `${tag}: the card still opens on the header`);
  const hrow = h.indexOf('data-pdxgap-sec="header"');
  const id = h.indexOf('<div class="pdxgap-id">');
  ok(hrow >= 0 && id > hrow, `${tag}: identity strip still follows the header row`);
  ok(h.includes('class="pdxgap-brand"'), `${tag}: PolitiDex wordmark header is present`);
  // Site rule: no party chip.
  ok(!/pdxgap-party/.test(h), `${tag}: no party chip on the card`);
  // Gold share CTA at the foot.
  const foot = /<div class="pdxgap-sharefoot" data-pdxgap-share="text">([\s\S]*?)<\/div>/.exec(h);
  ok(!!foot && /pdxgap-sharecta/.test(foot[1]), `${tag}: foot share is the gold call-to-action button`);
  ok(!!foot && /Share this issue/.test(foot[1]), `${tag}: foot share reads "Share this issue"`);
  ok(h.lastIndexOf('data-pdxgap-share="text"') > h.lastIndexOf('class="pdxgap-foot"'), `${tag}: share CTA stays at the bottom`);
}
ok(rendered >= 4, `only ${rendered} drawers rendered`);

// Epstein Files Transparency sits in Transparency & Ethics, whose colour is #A3E635.
{
  const h = CS.gapViewHtml("merkley", "epstein_files_transparency") || "";
  ok(/data-pdxgap-branch="transparency_ethics"/.test(h), "epstein_files_transparency: branch is Transparency & Ethics");
  ok(/data-pdxgap-isc-skin="1">[^<]*--pdx-ic:#A3E635;/.test(h), "epstein_files_transparency: sheet takes the #A3E635 Transparency & Ethics colour");
}

// ── 2 · navy-and-gold styling, branch accent, CSS-only visual order ─────────
ok(/#pdxc-gap-back \.pdxgap-sheet\{[\s\S]{0,400}?linear-gradient\(180deg,#0d1730/.test(css), "sheet has the deep navy gradient surface");
ok(/#pdxc-gap-back \.pdxgap-sheet\{[\s\S]{0,400}?border:1px solid var\(--pdx-ic/.test(css), "sheet has the canonical branch accent border");
ok(/#pdxc-gap-back \.pdxgap-sheet\{[\s\S]{0,400}?var\(--pdx-ic-wash/.test(css), "sheet has the subtle branch tint");
ok(/\.pdxgap-sheet \.pdxgap-face\{[\s\S]{0,400}?#d4af37/.test(css), "politician photo has the gold ring");
ok(/\.pdxgap-sheet \.pdxgap-branch\{[\s\S]{0,400}?var\(--pdx-ic/.test(css), "branch pill is styled in the branch colour");
ok(/\.pdxgap-sheet \.pdxsa-share-btn\.pdxgap-sharecta\{[\s\S]{0,400}?#d4af37/.test(css), "share CTA is the gold button");
ok(/\.pdxgap-sheet \.pdxsa-share-btn\.pdxgap-sharecta\{[\s\S]{0,400}?width:100%/.test(css), "share CTA is prominent (full width)");
ok(/\.pdxgap-sheet \.pdxgap-body\{display:grid/.test(css), "card body is a CSS grid for the visual flow");
ok(/\.pdxgap-h2>\.pdxgap-hrow,\.pdxgap-sheet \.pdxgap-hrow>\.pdxgap-hmeta\{display:contents;\}/.test(css),
  "header wrappers are unwrapped with display:contents so CSS can reorder without DOM changes");
const ord = (re) => { const m = re.exec(css); return m ? Number(m[1]) : NaN; };
const oBrand = ord(/\.pdxgap-h2>\.pdxgap-brand\{order:(\d+)/);
const oId = ord(/\.pdxgap-h2>\.pdxgap-id\{order:(\d+)/);
const oBranch = ord(/\.pdxgap-sheet \.pdxgap-branch\{order:(\d+)/);
const oTitle = ord(/\.pdxgap-hrow>\.pdxgap-title,[^{]*\{order:(\d+)/);
const oVerdict = ord(/\.pdxgap-hmeta>\*:not\(\.pdxgap-stance\):not\(\.pdxgap-cov\)\{order:(\d+)/);
const oTally = ord(/\.pdxgap-h2>\.pdxgap-htally\{order:(\d+)/);
const oStance = ord(/\.pdxgap-hmeta>\.pdxgap-stance\{order:(\d+)/);
const oQp = ord(/\.pdxgap-body>\.pdxgap-qp\{order:(\d+)/);
const oRec = ord(/\.pdxgap-body>\[data-pdxgap-sec="record"\]\{order:(\d+)/);
const oShare = ord(/\.pdxgap-sheet \.pdxgap-sharefoot\{order:(\d+)/);
const oSentence = ord(/\.pdxgap-body>\[data-pdxgap-sec="sentence"\]\{order:(\d+)/);
ok(oBrand < oId && oId < oBranch && oBranch <= oTitle,
  `hero order is wordmark → identity → branch pill → issue (got ${[oBrand, oId, oBranch, oTitle]})`);
// Dec 28, 2026 (Colt): state the issue, then right underneath what they say, then Words vs. action.
ok(oTitle < oSentence && oSentence < oStance && oStance < oVerdict && oVerdict <= oTally,
  `reading order is issue → issue sentence → stated stance → Words vs. action verdict → voting cue (got ${[oTitle, oSentence, oStance, oVerdict, oTally]})`);
ok(oStance === oQp, `stated stance is paired with Quick proof (got stance ${oStance}, qp ${oQp})`);
ok(/\.pdxgap-hmeta>\.pdxgap-stance\{order:\d+;grid-column:1;/.test(css) && /\.pdxgap-body>\.pdxgap-qp\{order:\d+;grid-column:2;/.test(css),
  "stated stance sits in column 1 beside Quick proof in column 2");
ok(oQp < oRec && oRec < oShare, `formal record / measures follow the stance + proof pair, share last (got ${[oQp, oRec, oShare]})`);
ok(!/pdxgap-party\{[\s\S]{0,400}?display:(inline|flex)/.test(css), "redesign does not reintroduce a party chip");

// ── 3 · source guards ──────────────────────────────────────────────────────
ok(/No party chip \(site rule\)/.test(cs), "_gapSubHtml still documents the no-party-chip site rule");
ok(/_gapBranchPillHtml\(issueKey, pid, lbl\) \+\s*\n\s*_issueTitleHtml\(/.test(cs), "branch pill is rendered directly before the issue title");

if (failures.length) {
  console.error(`✗ issue share-card redesign: ${failures.length} failure(s), ${passed} passed`);
  for (const f of failures.slice(0, 40)) console.error("  - " + f);
  process.exit(1);
}
console.log(`✓ issue share-card redesign: ${passed} checks passed`);
