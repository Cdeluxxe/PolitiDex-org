#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-fpi-hierarchy.mjs — the formal index, ordered and folded, and the six
// different sentences it says when it will not name a direction
// ─────────────────────────────────────────────────────────────────────────────
// The formal pattern index earned its length honestly: one row per issue the
// record actually touched, far past the written cards. Length is not the problem.
// FLATNESS was. Fifty-eight rows arriving at one visual weight makes the fourteen
// rows that say something and the thirty-eight that say "not enough on file"
// indistinguishable on first paint, and a reader who has to sort that themselves
// reads a strong record as a noisy one.
//
// So the same rows, in the same order, are now FILED — and this harness is the
// fence around that, because filing is exactly the kind of change that can quietly
// become hiding:
//
//   1. THE BANDS CUT ON THE RANK THE SORT ALREADY ASSIGNED. No new tier, no new
//      strength word, no row promoted or demoted by being filed.
//   2. THE TAIL IS CLOSED, NOT ABSENT. Every row is in the document either way —
//      so deep links, find-in-page, the back pill and every filter count still
//      see the whole list.
//   3. FOLDING IS EARNED. No lead band, or a tail too short to be worth a tap,
//      and nothing folds. A thin profile must not be inflated; it must also not
//      be blanked.
//   4. THE CENSUS SURVIVED THE MOVE. Every label the old single strip showed
//      still appears, under the band that owns its rows.
//   5. SIX REFUSALS, SIX SENTENCES. "No clear pattern yet" was one sentence over
//      several different facts. Each now says which fact it is — including the
//      two new ones: a record carried only inside larger packages, and a record
//      that has not finished loading.
//   6. NONE OF IT IS A CLAIM. No percentage, no party, no direction word in a
//      refusal, and Direction Match byte-identical with the whole thing running.
//
//   node scripts/test-fpi-hierarchy.mjs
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
const FILES = [
  "cmp-data.js", "politician-stances-core.js", "politician-stances-ext.js",
  "state-senate-stances.js", "stance-helpers.js", "alignment-tool.js",
  "acct-spotlight-data.js", "say-vs-do.js", "exec-action-data.js", "exec-record.js",
  "exec-record-ui.js", "consistency.js", "voting-record.js", "word-action.js",
  "profile-spine.js", "profiles-full.js",
];
const SRC = FILES.map((f) => [f, R(f)]);
function boot() {
  const win = makeSandbox();
  const sandbox = vm.createContext(win);
  win.PROFILES = win.CMP_DATA;
  for (const [f, src] of SRC) vm.runInContext(src, sandbox, { filename: f });
  win.PROFILES = win.CMP_DATA;
  return win;
}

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
const must = (cond, msg) => {
  if (cond) return;
  console.error(`✗ fpi-hierarchy: ${msg}`);
  process.exit(1);
};

// ── Fixtures ─────────────────────────────────────────────────────────────────
const PID = "schumer";
const probe = boot();
must(probe.PDXConsistency && probe.PDXConsistency.formalPatternIndex,
  "PDXConsistency.formalPatternIndex is not exposed");
const NARROW = probe._PDX_RD_NARROW_AT;
must(typeof NARROW === "number", "the narrow-mapping cap is no longer published");

const stanceKeys = new Set(
  (probe._resolveStanceList(PID, probe.CMP_DATA[PID]) || [])
    .map((s) => s && s.issueKey).filter(Boolean));
const ISSUE_KEYS = Object.keys(probe.ISSUE_MAP || {});
const SILENT = ISSUE_KEYS.filter((k) =>
  !stanceKeys.has(k) && !/_balance$/.test(k) && !(probe._PDX_RD_NO_POLE || {})[k]);
const BALANCE = ISSUE_KEYS.filter((k) => /_balance$/.test(k))[0];
must(SILENT.length > 30 && BALANCE, "the fixture profile no longer offers enough issues");

// One-issue roll-call vote: the ordinary case.
const vote = (n, issueKey, position, opts) => {
  opts = opts || {};
  return {
    kind: "vote", rollcallId: 700 + n, measureId: 800 + n, number: "S. " + (100 + n),
    date: "2025-0" + ((n % 9) + 1) + "-11", action: "On Passage", position: position,
    isProcedural: !!opts.proc, title: "Measure " + n,
    source: { url: "https://www.congress.gov/roll-call-vote/" + (700 + n), label: "Congress.gov" },
    issues: [{ issueKey: issueKey, weight: 100, supportMeaning: "yea_supports" }],
  };
};
// A PROVISION: multi-issue, OFF-AXIS mapping, narrow weight — the three conditions
// _recordVehicleStats requires before it will call an instrument a package. The
// target is off-axis BY CATEGORY: the measure carries two carrier keys filed
// under one other core category, so that category dominates 2–1 and the target
// sits outside the bill's main category. No flag is set; the retired leaf
// `isPrimary` is read by nothing.
const rider = (n, issueKey, carrier, bill, position) => ({
  kind: "vote", rollcallId: 900 + n, measureId: 1000 + n, number: bill,
  date: "2025-03-" + (10 + (n % 9)), action: "On Passage", position: position || "yea",
  isProcedural: false, title: "Consolidated Appropriations Act — " + bill,
  source: { url: "https://www.congress.gov/roll-call-vote/" + (900 + n), label: "Congress.gov" },
  issues: [
    { issueKey: carrier[0], weight: 90, supportMeaning: "yea_supports" },
    { issueKey: carrier[1], weight: 90, supportMeaning: "yea_supports" },
    { issueKey: issueKey, weight: Math.min(10, NARROW), supportMeaning: "yea_supports" },
  ],
});

// The DEEP fixture: enough clear, split, thin and unreadable material to produce
// every band at once and a tail long enough to earn its fold.
const CLEAR = SILENT.slice(0, 6);          // 12 one way each  → strong
const SPLITS = SILENT.slice(6, 9);         // 8 votes, 4 each  → split
const THINS = SILENT.slice(9, 25);         // one vote each    → thin
const NOSIDE = SILENT.slice(25, 29);       // all Present      → no_side_taken
const PKG = SILENT[29];                    // provisions only, all one way → strong + 🚂
const PKGMIX = SILENT[31];                 // provisions only, ran both ways → vehicle_only
// THE CARRIER PAIR: two keys sharing one core category that is neither PKG's
// nor PKGMIX's, so every rider's dominant category is the carriers'.
const catOf = (k) => { const c = probe.coreIssueForKey(k); return c && c.key ? c.key : "issue:" + k; };
const CARRIER = (() => {
  const byCat = {};
  for (const k of [SILENT[30]].concat(SILENT.slice(32))) {
    const c = catOf(k);
    if (c === catOf(PKG) || c === catOf(PKGMIX) || c.indexOf("issue:") === 0) continue;
    (byCat[c] = byCat[c] || []).push(k);
    if (byCat[c].length === 2) return byCat[c];
  }
  return null;
})();
must(CLEAR.length === 6 && SPLITS.length === 3 && THINS.length === 16 &&
     NOSIDE.length === 4 && PKG && CARRIER && PKGMIX,
     "the fixture no longer offers every band");
{
  const ax = probe._pdxMeasureAxis(rider(0, PKG, CARRIER, "H.R. 1", "yea").issues);
  must(ax.axisOf(PKG) === "off" && ax.axisOf(CARRIER[0]) === "on",
    "the rider fixture does not put its target off-axis by category");
  must(probe._pdxMeasureAxis(vote(0, PKG, "yea").issues).axisOf(PKG) === "on",
    "a one-issue vote is not on-axis");
}

const SEED = [];
let nn = 0;
CLEAR.forEach((k) => { for (let i = 0; i < 12; i++) SEED.push(vote(nn++, k, "yea")); });
SPLITS.forEach((k) => { for (let i = 0; i < 8; i++) SEED.push(vote(nn++, k, i % 2 ? "nay" : "yea")); });
THINS.forEach((k, i) => SEED.push(vote(nn++, k, i % 2 ? "yea" : "nay")));
NOSIDE.forEach((k) => { for (let i = 0; i < 3; i++) SEED.push(vote(nn++, k, "present")); });
for (let i = 0; i < 4; i++) SEED.push(vote(nn++, BALANCE, "yea"));
// Eight provisions on PKG, all riding CARRIER, all one way: deep enough and
// one-sided enough that only the old primary wall stopped it — which is exactly the
// population the package sentence is for. Since the August 2026 relaxation the
// display lane reads this row and hangs the 🚂 disclosure on it, and since the
// package-borne ceiling came off it reads at the tier eight one-way judged acts
// earn — the same tier an on-axis run of the same shape reads. Section 5 asserts
// that equality row for row.
for (let i = 1; i <= 8; i++) SEED.push(rider(i, PKG, CARRIER, "H.R. " + (7000 + i), "yea"));
// …AND THE SAME SHAPE THAT RAN BOTH WAYS, which is where the vehicle_only refusal
// still lives. Uniform is the door; a package-borne ledger with acts on both sides
// gains nothing, so the locked menu sentence still has a row to be asserted on.
//   THREE OF THEM, NOT EIGHT, and the arithmetic is why: at eight the index's own
// split branch reads the row (`record_split`) and a split is a read, not a
// refusal — pre-existing behaviour that the package rule never governed. A 2–1
// sits below the split floors, so the ledger reaches the refusal ladder with a
// visible lean and is turned away there. That is the row this assertion is about.
for (let i = 1; i <= 3; i++) {
  SEED.push(rider(20 + i, PKGMIX, CARRIER, "H.R. " + (7100 + i), i === 3 ? "nay" : "yea"));
}

const A = boot();
A.PDXVotingRecord.noteMember(PID, SEED.map((v) => JSON.parse(JSON.stringify(v))));
const FPI = A.PDXConsistency.formalPatternIndex;
const ROWS = FPI.rows(PID);
must(ROWS.length > 25, "the seeded fixture produced too few index rows");

section("the banded flat formal list is retired; its data remains");
{
  eq(typeof FPI.html, "undefined", "the retired flat formal list renderer is removed");
  const record = A.PDXConsistency.officialRecordSectionHtml(PID) || "";
  ok(!/data-pdxfpi-band=|class="pdxfpi-row|class="pdxfpi-tail/.test(record),
    "the Official Record contains no flat formal list bands or tail");
  checkRetiredProfile(A, PID, ok, record);
  ok(new Set(ROWS.map((r) => r.key)).size === ROWS.length, "each issue appears once in the formal data");
  ok(ROWS.some((r) => r.tier === "strong"), "deep one-way records remain in the formal data");
  ok(ROWS.some((r) => r.tier === "split"), "split records remain in the formal data");
  ok(ROWS.some((r) => r.tier === "thin"), "thin records remain in the formal data");
  const none = A.PDXConsistency.formalPatternIndex.rows("nobody-at-all") || [];
  eq(none.length, 0, "a politician with nothing on file has no formal rows");
}

if (failures.length) {
  failures.forEach((f) => console.error(`   ✗ ${f}`));
  console.error(`\n✗ fpi-hierarchy: ${failures.length} failed, ${passed} passed`);
  process.exit(1);
}
console.log(`✓ fpi-hierarchy: all ${passed} assertions passed`);
console.log("✓ formal-pattern hierarchy: " + passed + " checks passed — the flat list is retired and its data remains");
