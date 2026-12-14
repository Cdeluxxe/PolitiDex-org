#!/usr/bin/env node
// test-record-views.mjs — TWO VIEWS OF ONE LEDGER (approved Dec 13, 2026).
// Every recorded roll call counts at full weight in "How often"; "Compared to
// everyone" is the same index over close votes only (losing side >= 1/10 of
// yea+nay). Nothing is down-weighted, and View 1 is exactly the old index.
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { ENGINE_FILES, makeSandbox } = await import(path.join(ROOT, "scripts/gen-hero-showcase.mjs"));
const win = makeSandbox();
const ctx = vm.createContext(win);
for (const f of ENGINE_FILES) vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.error("FAIL:", m); } };
const eq = (a, b, m) => ok(a === b, m + " (got " + JSON.stringify(a) + ", want " + JSON.stringify(b) + ")");
const K = "housing_build";
let rid = 1;
const vote = (mid, position, yea, nay) => ({
  kind: "vote", measureId: mid, measureType: "bill", number: "H.R. " + mid, title: "Bill " + mid,
  chamber: "house", congress: 119, session: 2, rollNumber: rid, rollcallId: rid++,
  date: "2026-06-0" + (mid % 9 + 1), action: "On Passage", actionType: "passage", position,
  result: "passed", isProcedural: false, advanceInverted: false, isAmendment: false, parentMeasureId: null,
  tally: (yea == null) ? null : { yea, nay }, source: { url: "https://clerk.house.gov/x", label: "Clerk" },
  issues: [{ issueKey: K, weight: 100, supportMeaning: "yea_supports", rationale: "x" }],
});
const A = vote(1, "yea", 417, 3);    // lopsided, with the crowd
const B = vote(2, "nay", 210, 200);  // close
const C = vote(3, "yea", 5, 400);    // lopsided, on the small losing side
const D = vote(4, "yea", null, null); // no tally on file: never called lopsided
const opts = { memberRecordCount: 50, label: "Housing" };
// 1. The bar is one tenth of yea+nay.
eq(win._PDX_LOPSIDED_BELOW, 0.1, "the bar is one tenth of yea+nay");
eq(win._pdxRollLopsided(A), true, "417-3 is lopsided");
eq(win._pdxRollLopsided(B), false, "210-200 is close");
eq(win._pdxRollLopsided(vote(9, "yea", 90, 10)), false, "exactly 10% is close");
eq(win._pdxRollLopsided(vote(9, "yea", 91, 9)), true, "9% is lopsided");
eq(win._pdxRollLopsided(D), false, "no tally is never lopsided");
eq(win._pdxOnSmallLosingSide(C), true, "a yea on a 5-400 roll is the small losing side");
eq(win._pdxOnSmallLosingSide(A), false, "a yea on a 417-3 roll is with the crowd");
// 2. View 1 is the existing index, unchanged.
const recs = [A, B, C, D];
const base = win._recordDirectionIndex(K, recs, opts);
const v = win._pdxRecordViewsOf(K, recs, opts);
eq(JSON.stringify(v.all), JSON.stringify(base), "How often is exactly _recordDirectionIndex over every item");
eq(v.bills, 4, "all four bills count in How often");
eq(v.advancePct, 75, "3 of 4 bills pushed the topic forward");
// 3. View 2 drops only bills whose deciding roll was lopsided.
eq(v.lopsidedBills, 2, "two lopsided bills");
eq(v.closeBills, 2, "the close bill and the no-tally bill stay in Compared to everyone");
eq(v.closeAdvancePct, 50, "one of the two close-view bills advanced");
const con = win._recordDirectionIndexContested(K, recs, opts);
eq(JSON.stringify(con), JSON.stringify(win._recordDirectionIndex(K, [B, D], opts)), "contested index = index over the close items");
eq(v.againstNearlyAll, 1, "one vote against nearly everyone");
ok(Math.abs(v.lopsidedShare - 0.5) < 1e-9, "half the reading comes from lopsided votes");
// 4. Copy.
const html = win._pdxRecordViewsHtml(v, {});
ok(/How often/.test(html) && /Compared to everyone/.test(html), "both toggle labels print");
ok(/data-pdx-rv-pane="close" hidden/.test(html), "the default view is How often");
ok(/Voted against nearly everyone: 1 time/.test(html), "the lone-dissent count prints");
ok(/From close votes: 50%/.test(html), "the bar caption prints the close share");
ok(!/\b(Democrat|Republican|bipartisan|party)\b/i.test(html), "no party words in the copy");
const allLop = win._pdxRecordViewsOf(K, [A, C], opts);
ok(/No close votes yet/.test(win._pdxRecordViewsHtml(allLop, {})), "an all-lopsided record says No close votes yet");
eq(win._pdxRecordViewsHtml(win._pdxRecordViewsOf(K, [B, D], opts), {}), "", "nothing prints where both views are the same record");
ok(!/pdx-rv-tabs/.test(win._pdxRecordViewsHtml(v, { compact: true })), "compact rows carry no buttons");
// 5. A key with no for-or-against pole is never read.
eq(win._pdxRecordViewsOf("foreign_balance", recs, opts), null, "a *_balance key has no views");
console.log("test-record-views: " + passes + " passed, " + fails + " failed");
process.exit(fails ? 1 : 0);
