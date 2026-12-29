#!/usr/bin/env node
// test-wva-parent-borrow-lens.mjs — parent-topic borrowing is decided on the full record.
// A specific key borrows its parent's actions only when the person has NO actions of
// its own on that key anywhere in the record. Before, the check ran on the lens-filtered
// list, so a Focused or Multi-Topic subgroup could borrow parent actions that the All
// view, which saw the key's own action, did not count.
//   node scripts/test-wva-parent-borrow-lens.mjs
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

const PID = "barrasso";
const CHILD = "border_wall", PARENT = "border_security";
const vote = (n, keys, pos = "yea") => ({ kind: "vote", rollcallId: 900 + n, measureId: 1900 + n, number: "H.R. " + (500 + n), date: "2025-0" + ((n % 9) + 1) + "-11", action: "On Passage", position: pos, isProcedural: false, title: "Measure " + n, source: { url: "https://www.congress.gov/roll-call-vote/" + (900 + n), label: "Congress.gov" }, issues: keys.map((k) => ({ issueKey: k, weight: 100, isPrimary: true, supportMeaning: "yea_supports" })) });
function setup(items) {
  const w = boot();
  const orig = w._polPositionMap;
  w._polPositionMap = (id, p) => { const m = Object.assign({}, orig(id, p) || {}); if (id === PID) m[CHILD] = { stance: "support" }; return m; };
  w.PDXVotingRecord.noteMember(PID, items);
  return w;
}
const inLens = (w, lens, fn) => w.PDXVotingRecord.withBillFocusLens(lens, fn);
const sumIn = (w, lens) => inLens(w, lens, () => w._pdxRecordIssueSummary(PID, CHILD));
const itemsIn = (w, lens) => inLens(w, lens, () => (w._pdxRecordIssueItems(PID, CHILD) || []).length);

eq(boot().ISSUE_MAP[CHILD].parent, PARENT, "border_wall declares border_security as its parent");

// 1 · the child has its own action, but only in the Multi-Topic group (4 topics).
//     Focused must NOT borrow the parent's Focused actions.
{
  const w = setup([
    vote(1, [CHILD, "deportations", "immig_legal", "immig_workers"]), // own, multi-topic (4 topics)
    vote(2, [PARENT]), vote(3, [PARENT]), vote(4, [PARENT], "nay"), // parent, focused
  ]);
  const all = sumIn(w, "all");
  eq(all && all.total, 1, "All reads the child's own action only");
  const foc = sumIn(w, "focused");
  ok(!foc || foc.total === 0, `Focused does not borrow parent actions when the child has its own elsewhere (got ${foc && foc.total})`);
  eq(itemsIn(w, "focused"), 0, "Focused proof-line items do not borrow either");
  const bun = sumIn(w, "bundled");
  eq(bun && bun.total, 1, "Multi-Topic reads the child's own action");
}

// 2 · the child has its own action only in Focused: Multi-Topic must not borrow.
{
  const w = setup([
    vote(1, [CHILD]),
    vote(2, [PARENT, "deportations", "immig_legal", "immig_workers"]), vote(3, [PARENT, "deportations", "immig_legal", "immig_workers"]),
  ]);
  const bun = sumIn(w, "bundled");
  ok(!bun || bun.total === 0, `Multi-Topic does not borrow parent actions when the child has its own elsewhere (got ${bun && bun.total})`);
  eq(sumIn(w, "focused").total, 1, "Focused reads the child's own action");
  eq(sumIn(w, "all").total, 1, "All reads the child's own action");
}

// 3 · the child has no own action anywhere: every lens still borrows its own slice of the parent.
{
  const w = setup([
    vote(2, [PARENT]), vote(3, [PARENT]),
    vote(4, [PARENT, "deportations", "immig_legal", "immig_workers"]),
  ]);
  eq((sumIn(w, "all") || {}).total, 3, "All borrows all three parent actions");
  eq((sumIn(w, "focused") || {}).total, 2, "Focused borrows the two focused parent actions");
  eq((sumIn(w, "bundled") || {}).total, 1, "Multi-Topic borrows the one bundled parent action");
  eq(itemsIn(w, "focused"), 2, "Focused items follow the same borrow");
}

if (fails.length) { console.error(`✗ parent borrow lens: ${fails.length} failed\n  • ` + fails.join("\n  • ")); process.exit(1); }
console.log(`✓ parent borrow lens: ${passed} checks passed`);
