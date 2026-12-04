#!/usr/bin/env node
// test-issue-parent-fallback.mjs — scores plan, phase 2 (Colt approved: parent-only matching).
//   A specific key may name ONE parent in ISSUE_MAP. A stance on it tests against its own votes
//   first; only with NO votes of its own does it test against votes filed under that parent key.
//   Never the whole family, never a parent's parent, never on top of its own votes, never with
//   no stance. A key with no parent behaves exactly as before.
//   node scripts/test-issue-parent-fallback.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
const FILES = ["cmp-data.js","politician-stances-core.js","politician-stances-ext.js","state-senate-stances.js","stance-helpers.js","alignment-tool.js","pdx-issue-family.js","acct-spotlight-data.js","say-vs-do.js","exec-action-data.js","exec-record.js","issue-colors.js","consistency.js","voting-record.js","word-action.js"];
function boot() { const win = makeSandbox(); const ctx = vm.createContext(win); win.PROFILES = win.CMP_DATA; for (const f of FILES) vm.runInContext(R(f), ctx, { filename: f }); return win; }
let passed = 0; const fails = [];
const ok = (c, m) => { if (c) passed++; else fails.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const must = (c, m) => { if (c) { passed++; return; } console.error("✗ parent fallback: " + m); process.exit(2); };

const W = boot();
const PID = "barrasso";
must(W.CMP_DATA[PID], "fixture profile missing");
const vote = (n, key, pos, meaning) => ({ kind: "vote", rollcallId: 900 + n, measureId: 1900 + n, number: "H.R. " + (500 + n), date: "2025-0" + ((n % 9) + 1) + "-11", action: "On Passage", position: pos, isProcedural: false, title: "Measure " + n, source: { url: "https://www.congress.gov/roll-call-vote/" + (900 + n), label: "Congress.gov" }, issues: [{ issueKey: key, weight: 100, isPrimary: true, supportMeaning: meaning || "yea_supports" }] });

// 1 · the declared parent
const CHILD = "great_salt_lake", PARENT = "water";
eq(W.ISSUE_MAP[CHILD].parent, PARENT, "great_salt_lake declares water as its parent");
const parents = Object.keys(W.ISSUE_MAP).filter((k) => W.ISSUE_MAP[k].parent);
eq(parents.join(","), CHILD, "only great_salt_lake declares a parent for now");
parents.forEach((k) => {
  const par = W.ISSUE_MAP[k].parent;
  ok(!!W.ISSUE_MAP[par], `${k}: the parent is a real key`);
  ok(par !== k, `${k}: not its own parent`);
  ok(!W.ISSUE_MAP[par].parent, `${k}: the parent has no parent (one level only)`);
  const a = W.coreIssueForKey(k), b = W.coreIssueForKey(par);
  ok(a && b && a.key === b.key, `${k}: parent sits in the same core family`);
});
// both copies of the register agree
const rowOf = (f) => (R(f).match(/great_salt_lake:\s*\{[^\n]*/) || [""])[0];
eq(rowOf("alignment-tool.js"), rowOf("issue-map.js"), "alignment-tool.js and issue-map.js carry the same great_salt_lake row");
eq(W._pdxIssueParentOf(CHILD), PARENT, "_pdxIssueParentOf reads it");
eq(W._pdxIssueParentOf(PARENT), "", "a key with no parent reads ''");

// helper: give the member a stance on `key` and a record
function setup(stanceKey, side, items) {
  const w = boot();
  const orig = w._polPositionMap;
  w._polPositionMap = (id, p) => { const m = Object.assign({}, orig(id, p) || {}); if (id === PID) m[stanceKey] = { stance: side }; return m; };
  w.PDXVotingRecord.noteMember(PID, items);
  return w;
}
const sum = (w, k) => w._pdxRecordIssueSummary(PID, k);

// 2 · borrows the parent's votes when it has none of its own
{
  const w = setup(CHILD, "support", [vote(1, PARENT, "yea"), vote(2, PARENT, "yea"), vote(3, PARENT, "nay")]);
  const s = sum(w, CHILD);
  must(!!s, "a stance with no votes of its own tests against the parent's votes");
  eq(s.total, 3, "all three parent votes are read");
  eq(s.consistent, 2, "two yeas back a Supports stance");
  eq(s.contradicts, 1, "one nay cuts against it");
  const items = w._pdxRecordIssueItems(PID, CHILD) || [];
  eq(items.length, 3, "the proof-line items follow the same fallback");
  // each vote keeps its own 'what a yes means' tag
  const w2 = setup(CHILD, "support", [vote(4, PARENT, "yea", "yea_opposes")]);
  eq(sum(w2, CHILD).contradicts, 1, "a borrowed vote keeps its own meaning (yea that opposes cuts against Supports)");
}
// 3 · own votes win, and the parent's are NOT added on top
{
  const w = setup(CHILD, "support", [vote(1, CHILD, "yea"), vote(2, PARENT, "nay"), vote(3, PARENT, "nay"), vote(4, PARENT, "nay")]);
  const s = sum(w, CHILD);
  eq(s.total, 1, "own votes only — the parent's three are not borrowed");
  eq(s.consistent, 1, "…and the own yea backs the stance");
}
// 4 · no stance, no borrowing
{
  const w = boot(); w.PDXVotingRecord.noteMember(PID, [vote(1, PARENT, "yea")]);
  const orig = w._polPositionMap; w._polPositionMap = (id, p) => { const m = Object.assign({}, orig(id, p) || {}); delete m[CHILD]; return m; };
  eq(sum(w, CHILD), null, "no stance on the child: nothing is read from the parent");
}
// 5 · no whole-family fallback: a sibling's votes are not borrowed
{
  const SIB = "climate_action";
  eq(W.coreIssueForKey(SIB).key, W.coreIssueForKey(CHILD).key, "fixture: climate_action is a sibling in the same family");
  const w = setup(CHILD, "support", [vote(1, SIB, "yea"), vote(2, SIB, "yea"), vote(3, SIB, "yea")]);
  eq(sum(w, CHILD), null, "sibling votes in the same family are NOT borrowed");
}
// 6 · a key with no parent is untouched: no votes, no summary
{
  const w = setup("climate_action", "support", [vote(1, PARENT, "yea")]);
  eq(sum(w, "climate_action"), null, "a key with no parent never borrows");
  eq(w._pdxRecordIssueItems(PID, "climate_action").length, 0, "…and its proof-line items stay empty");
}
// 7 · floors and formula untouched
eq(W.PDXWordAction.MIN_TESTED_ITEMS, 3, "MIN_TESTED_ITEMS is still 3");
eq(W.PDXWordAction.MIN_TESTED_WEIGHT, 4, "MIN_TESTED_WEIGHT is still 4");
eq(W.PDXWordAction.directionPct({ consistent: 2, mixed: 1 }, 4), 63, "pooled formula is still round(100 × (backed + ½ mixed) ÷ tested)");
// (The before/after score-snap over the whole roster lives with the PR notes; this file does not read box paths.)

if (fails.length) { console.error("✗ parent fallback: " + fails.length + " failed"); fails.forEach((f) => console.error("  • " + f)); process.exit(1); }
console.log(`✓ parent fallback: all ${passed} assertions passed — parent-only, own votes win, no family fallback`);
