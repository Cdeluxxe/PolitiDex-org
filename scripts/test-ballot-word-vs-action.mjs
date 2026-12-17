#!/usr/bin/env node
/**
 * test-ballot-word-vs-action.mjs — Variant 2 Word vs Action + Limited record badge on /ballot
 * ─────────────────────────────────────────────────────────────────────────────────────────────
 * Verifies that Your Ballot (/ballot) shows:
 *   1. Publishable candidates (>= 2 tested items): Word vs Action percentage, tested fraction,
 *      verdict label (and few-item disclosure for 2-3 tested items), linking to /p/<pid>#pdxsec-wordaction.
 *   2. Thin-record candidates (1 tested item below the full-read floor): neutral #9fb4d4
 *      "Limited record: based on 1 item" badge with percentage and NO verdict word.
 *   3. Untested candidates (0 tested items) or absent PDXWordAction: omitted cleanly (fail-closed).
 *   4. ballot.html loads /word-action.js without loading compare-hub.js.
 *
 *   node scripts/test-ballot-word-vs-action.mjs
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";
import { buildCorpus } from "./vr-record-corpus.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFileSync(join(ROOT, f), "utf8");

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const has = (s, sub, m) => ok(String(s).includes(sub), `${m} (missing ${JSON.stringify(sub)})`);
const lacks = (s, sub, m) => ok(!String(s).includes(sub), `${m} (unexpected ${JSON.stringify(sub)})`);

// 1. Static shell checks on ballot.html
{
  const html = read("ballot.html").replace(/<!--[\s\S]*?-->/g, "");
  has(html, '<script defer src="/word-action.js"></script>', "ballot.html loads /word-action.js");
  lacks(html, 'src="/compare-hub.js"', "ballot.html does not load compare-hub.js");
  ok(
    html.indexOf('src="/consistency.js"') < html.indexOf('src="/word-action.js"') &&
    html.indexOf('src="/word-action.js"') < html.indexOf('src="/ballot-workspace.js"'),
    "ballot.html loads word-action.js after consistency.js and before ballot-workspace.js"
  );
}

// 2. Boot /ballot workspace with real Maryland U.S. Senate data (van_hollen + alsobrooks)
const FILES = [
  "person-link.js",
  "cmp-data.js",
  "browse-photos.js",
  "voter-hub-location.js",
  "roster-keys.js",
  "seat-field.js",
  "ballot-breakdown.js",
  "politician-stances-core.js",
  "politician-stances-ext.js",
  "state-senate-stances.js",
  "stance-helpers.js",
  "alignment-tool.js",
  "stance-sides.js",
  "pdx-issue-family.js",
  "issue-colors.js",
  "issue-scope.js",
  "formal-index.js",
  "publication-floor.js",
  "acct-spotlight-data.js",
  "voting-record.js",
  "say-vs-do.js",
  "related-issues.js",
  "exec-action-data.js",
  "exec-record.js",
  "exec-record-ui.js",
  "consistency.js",
  "word-action.js",
  "race-sheet.js",
  "ballot-workspace.js",
];

const corpus = buildCorpus(ROOT);

function bootWithMaryland({ withWordAction = true } = {}) {
  const win = makeSandbox();
  const body = { innerHTML: "", className: "", style: {}, querySelector: () => null, querySelectorAll: () => [], appendChild: () => {}, removeAttribute: () => {}, setAttribute: () => {} };
  const host = { id: "ballot-workspace", hidden: false, innerHTML: "", style: {}, querySelector: () => null, querySelectorAll: () => [], removeAttribute: () => {}, setAttribute: () => {} };
  const bwBody = { id: "bw-body", innerHTML: "", style: {}, querySelector: () => null, querySelectorAll: () => [], removeAttribute: () => {}, setAttribute: () => {} };
  const origGetById = win.document.getElementById;
  win.document.getElementById = (id) => {
    if (id === "ballot-workspace") return host;
    if (id === "bw-body") return bwBody;
    return origGetById ? origGetById(id) : null;
  };
  win.document.body = win.document.body || body;
  win.localStorage.setItem("politidex_voter_location", JSON.stringify({
    state: "Maryland", city: "Baltimore", county: "Baltimore City", district: "7", src: "set"
  }));
  const ctx = vm.createContext(win);
  for (const f of FILES) {
    if (!withWordAction && f === "word-action.js") continue;
    vm.runInContext(read(f), ctx, { filename: f });
  }
  win.PROFILES = win.CMP_DATA;
  for (const [pid, recs] of corpus.byMember) {
    try { win.PDXVotingRecord.noteMember(pid, recs); } catch {}
  }
  win._hasUserLocation = true;
  win._currentVoterLocation = { state: "Maryland", city: "Baltimore", county: "Baltimore City", district: "7", src: "set" };
  win.pdxBallotWorkspaceOpen("senate");
  win.PDXBallotWorkspace.sync();
  return { win, html: bwBody.innerHTML };
}

{
  const { win, html } = bootWithMaryland({ withWordAction: true });
  const rVH = win.PDXWordAction.read("van_hollen", win.CMP_DATA.van_hollen);
  const rAA = win.PDXWordAction.read("alsobrooks", win.CMP_DATA.alsobrooks);
  ok(rVH && rVH.publishable === true, "fixture sanity: van_hollen is publishable");
  ok(rAA && rAA.publishable === false && rAA.limited && rAA.limited.n === 1, "fixture sanity: alsobrooks has 1-item limited record");

  // Extract individual <li> rows
  const rowOf = (pid) => {
    const m = html.match(new RegExp(`<li class="bw-person" data-bw-roster="${pid}"[\\s\\S]*?</li>`));
    return m ? m[0] : "";
  };
  const vhRow = rowOf("van_hollen");
  const aaRow = rowOf("alsobrooks");
  ok(vhRow.length > 0, "van_hollen rendered on Maryland Senate desk");
  ok(aaRow.length > 0, "alsobrooks rendered on Maryland Senate desk");

  // Publishable candidate: percentage + tested fraction + verdict + link to #pdxsec-wordaction
  has(vhRow, 'data-bw-wa="full"', "van_hollen carries full Word vs Action chip");
  has(vhRow, `${rVH.pct}%`, "van_hollen chip prints live percentage");
  has(vhRow, `${rVH.coverage.tested} of ${rVH.coverage.scorable} tested`, "van_hollen chip prints tested fraction");
  has(vhRow, rVH.verdict.label, "van_hollen chip prints verdict label");
  has(vhRow, 'href="/p/van_hollen#pdxsec-wordaction"', "van_hollen chip links to profile Word vs Action section");
  if (rVH.few && rVH.few.label) {
    has(vhRow, rVH.few.label, "van_hollen chip includes few-item disclosure");
  }

  // Limited record candidate (1 item): neutral #9fb4d4 badge, percentage, label, NO verdict word
  has(aaRow, 'data-bw-wa="limited"', "alsobrooks carries limited record chip");
  has(aaRow, 'data-pdxwa-limited="1"', "alsobrooks carries data-pdxwa-limited attribute");
  has(aaRow, "pdxwa-cbadge-lim", "alsobrooks chip uses pdxwa-cbadge-lim class");
  has(aaRow, "color:#9fb4d4;", "alsobrooks chip uses neutral #9fb4d4 color");
  has(aaRow, `${rAA.limited.pct}%`, "alsobrooks chip prints limited percentage");
  has(aaRow, "Limited record: based on 1 item", "alsobrooks chip prints exact 1-item Limited record label");
  has(aaRow, 'href="/p/alsobrooks#pdxsec-wordaction"', "alsobrooks chip links to profile Word vs Action section");
  for (const verdictWord of ["Backs it up", "Mixed record", "Often contradicts", "Red flag"]) {
    lacks(aaRow, verdictWord, `alsobrooks limited badge must not carry verdict word "${verdictWord}"`);
  }

  // Synthetic 0-tested candidate stays fail-closed (no badge)
  win.CMP_DATA.__test_zero = { name: "Zero Tested", office: "U.S. Senator", state: "Maryland", status: "candidate" };
  const origField = win.PDXRaceSheet._field;
  win.PDXRaceSheet._field = (key) => [
    ...origField(key),
    { pid: "__test_zero", name: "Zero Tested", office: "U.S. Senator", status: "candidate", incumbent: false }
  ];
  win.pdxBallotWorkspaceOpen("senate");
  win.PDXBallotWorkspace.sync();
  const bwBody2 = win.document.getElementById("bw-body").innerHTML;
  const zeroMatch = bwBody2.match(/<li class="bw-person" data-bw-roster="__test_zero"[\s\S]*?<\/li>/);
  const zeroRow = zeroMatch ? zeroMatch[0] : "";
  ok(zeroRow.length > 0, "0-tested candidate rendered on desk");
  lacks(zeroRow, "bw-person-wa", "0-tested candidate renders no Word vs Action badge (fail-closed)");
  lacks(zeroRow, "Limited record", "0-tested candidate renders no Limited record badge");
}

// 3. Graceful degradation without word-action.js
{
  const { html } = bootWithMaryland({ withWordAction: false });
  has(html, 'data-bw-roster="van_hollen"', "desk still renders candidates when word-action.js is absent");
  lacks(html, "bw-person-wa", "no Word vs Action badge rendered when word-action.js is absent");
}

if (failures.length) {
  console.error(`✖ ${failures.length} failure(s), ${passed} passed\n`);
  for (const f of failures) console.error("  • " + f);
  process.exit(1);
}
console.log(`✓ test-ballot-word-vs-action: ${passed} passed, 0 failed`);
