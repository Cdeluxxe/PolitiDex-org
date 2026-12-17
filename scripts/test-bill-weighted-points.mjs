#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-bill-weighted-points.mjs — ONE WEIGHTED POINT PER BILL PER ISSUE
// ─────────────────────────────────────────────────────────────────────────────
// Before: every roll call counted as its own act on every issue it mapped to, so a
// bill that took 18 votes (Ossoff's H.R. 1: 17 procedural + 1 passage) counted 18
// times on each issue it touches and drowned out a dozen ordinary one-vote bills.
// Now (stance-helpers.js, "ONE WEIGHTED POINT PER BILL PER ISSUE"):
//   • a bill (congress + parent measure; amendments fold into the bill they amend)
//     is ONE point on each issue it maps to — still once on EVERY issue it touches;
//   • its passage / disposition vote carries 50% of the point and every other vote on
//     the bill splits the other 50% (evenly when there is no disposition vote);
//   • Present / Not Voting carry no share;
//   • a bill counts as 1 toward the judged counts and floors (the split only feeds %);
//   • chair rulings / points of order / conference closings filed as 'passage' are
//     NOT dispositions;
//   • the stance-free direction index folds the same way so its counts match.
//
//   node scripts/test-bill-weighted-points.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { ENGINE_FILES, makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const near = (a, b, m) => ok(Math.abs(a - b) < 1e-6, `${m} — expected ${b}, got ${a}`);
const section = (t) => console.log(`\n   ── ${t}`);

const win = makeSandbox(); const ctx = vm.createContext(win);
for (const f of ENGINE_FILES) vm.runInContext(readFileSync(join(ROOT, f), "utf8"), ctx, { filename: f });
if (typeof win._issueRecordSummary !== "function" || typeof win._recordDirectionIndex !== "function") {
  console.error("✗ the shipped engine did not publish _issueRecordSummary / _recordDirectionIndex"); process.exit(2);
}
const KEY = "israel_support";            // a polable key (not in the no-pole table)
const FLOOR = win._PDX_RD_MEMBER_FLOOR;

let rc = 1000;
// A roll call. kind: 'proc' (motion), 'pass' (passage), 'amend', 'cloture'.
function vote(measureId, position, kind, o = {}) {
  rc++;
  const proc = kind === "proc";
  return {
    kind: "vote", measureId, congress: 119, rollcallId: rc, number: o.number || `H.R. ${measureId}`,
    position, isProcedural: proc, advanceInverted: !!o.inv, isAmendment: kind === "amend",
    parentMeasureId: o.parent || null, chamber: "senate",
    actionType: o.actionType || (kind === "pass" ? "passage" : kind === "amend" ? "amendment" : kind === "cloture" ? "cloture" : "motion"),
    action: o.action || (kind === "pass" ? "On Passage of the Bill" : kind === "proc" ? "On the Motion" : kind === "cloture" ? "On the Cloture Motion" : "On the Amendment"),
    date: o.date || `2025-06-${String(10 + (rc % 15)).padStart(2, "0")}T12:00:00.000Z`,
    issues: o.issues || [{ issueKey: KEY, weight: 100, supportMeaning: o.mean || "yea_supports" }],
  };
}
const S = (stance, recs) => win._issueRecordSummary(KEY, stance, recs);

section("1. THE H.R. 1 SHAPE — 17 procedural + 1 passage is ONE point");
{
  // Ossoff-style: the bill CUTS the issue (yea_opposes); he votes against it on the passage vote and on every
  // motion to commit (a yea on a commit motion blocks the bill → advanceInverted).
  const big = [];
  for (let i = 0; i < 17; i++) big.push(vote(1, "yea", "proc", { inv: true, mean: "yea_opposes" }));
  big.push(vote(1, "nay", "pass", { mean: "yea_opposes" }));
  const other = vote(2, "yea", "pass");                      // one ordinary bill that backs the stance (bill 3 below is the one that cuts against it)
  const withBoth = big.concat([vote(3, "nay", "pass"), other]);
  const s0 = S("support", big);
  eq(s0.total, 18, "18 mapped votes stay on file (total is the 'N votes on file' number)");
  eq(s0.bills, 1, "…but they are 1 bill");
  near(s0.consistent, 1, "all 18 votes lean the same way → exactly 1 consistent point");
  near(s0.contradicts, 0, "no contradicting point");
  eq(s0.judgedBills, 1, "a bill counts as 1 toward the judged headcount");
  // Same bill next to two ordinary one-vote bills (one with, one against): used to be 19:1 = 95%.
  const s1 = S("support", withBoth);
  eq(s1.total, 20, "20 votes on file");
  eq(s1.bills, 3, "3 bills");
  near(s1.consistent, 2, "H.R. 1 + one ordinary bill = 2 consistent points");
  near(s1.contradicts, 1, "one contradicting bill = 1 point");
  eq(Math.round(100 * s1.consistent / (s1.consistent + s1.contradicts)), 67, "the printed % is bills: 2 of 3 = 67% (was 19 of 20 = 95% before the fold)");
  eq(s1.netVerdict, "mixed", "67% is Mixed on the unchanged 95/65 bands");
}

section("2. THE WEIGHTS — passage 50%, the rest split the other 50%");
{
  const one = (recs, st = "support") => S(st, recs);
  // 17 yea procedurals (support the issue) + 1 nay passage (opposes): 0.5 / 0.5
  let r = one([...Array.from({ length: 17 }, () => vote(10, "yea", "proc")), vote(10, "nay", "pass")]);
  near(r.consistent, 0.5, "17 supporting procedurals share 0.5"); near(r.contradicts, 0.5, "the passage vote alone carries 0.5");
  eq(r.judgedBills, 1, "…and it is still one bill toward thresholds");
  // 1 yea passage + (1 yea, 1 nay) others: 0.5 + 0.25 = 0.75 support
  r = one([vote(11, "yea", "pass"), vote(11, "yea", "proc"), vote(11, "nay", "proc")]);
  near(r.consistent, 0.75, "passage 0.5 + one of two others 0.25"); near(r.contradicts, 0.25, "the other 0.25");
  // No disposition vote: plain average. 2 yea + 1 nay → 2/3
  r = one([vote(12, "yea", "cloture"), vote(12, "yea", "proc"), vote(12, "nay", "proc")]);
  near(r.consistent, 2 / 3, "no passage vote → plain average, 2 of 3"); near(r.contradicts, 1 / 3, "1 of 3");
  // Two final votes (passage, then concur): the MEDIUM PATH (Dec 17, 2026) anchors the
  // bill to the LAST final vote, which replaces the earlier one instead of sharing with it.
  r = one([vote(13, "yea", "pass", { date: "2025-06-10T12:00:00.000Z" }), vote(13, "nay", "pass", { actionType: "concurrence", action: "On the Motion to Concur in the House Amendment", date: "2025-06-20T12:00:00.000Z" }), vote(13, "yea", "proc", { date: "2025-06-15T12:00:00.000Z" })]);
  near(r.consistent, 0.5, "the later concur vote anchors the bill; the lone procedural takes the other half"); near(r.contradicts, 0.5, "the concur Nay (the last final vote) carries at least half");
  eq(r.excludedVotes.length, 1, "the earlier passage vote is listed as replaced");
  ok(/Replaced by a later final vote/.test((r.excludedVotes[0] || {}).reason || ""), "…with a one-line reason");
  // Present / Not Voting carry no share
  r = one([vote(14, "yea", "pass"), vote(14, "not_voting", "proc"), vote(14, "present", "proc")]);
  near(r.consistent, 1, "non-directional votes take no share — the passage vote is the whole point");
  r = one([vote(15, "not_voting", "pass"), vote(15, "yea", "proc"), vote(15, "nay", "proc")]);
  near(r.consistent, 0.5, "passage vote with no direction → the rest average evenly (1 of 2)");
  r = one([vote(16, "not_voting", "pass"), vote(16, "present", "proc")]);
  eq(r.judgedBills, 0, "a bill with no directional vote is not judged"); eq(r.bills, 1, "…but it is on file");
  // Votes on an amendment fold into the bill it amends
  r = one([vote(17, "nay", "pass"), vote(1700, "yea", "amend", { parent: 17 }), vote(1701, "yea", "amend", { parent: 17 })]);
  eq(r.bills, 1, "amendment votes (parentMeasureId) are the same bill as the amended bill");
  near(r.consistent, 0.5, "passage Nay 0.5 against; two amendment Yeas share 0.5 for");
  // Different congress = different bill even with the same measure id
  r = one([vote(18, "yea", "pass"), Object.assign(vote(18, "nay", "pass"), { congress: 118 })]);
  eq(r.bills, 2, "congress is part of the bill key");
}

section("3. THE EXCLUSION LIST — 'passage' rows that are not a disposition");
{
  const real = vote(20, "yea", "pass");
  for (const [label, action] of [["decision of the chair", "On the Decision of the Chair H.R. 20"], ["point of order", "On the Point of Order"], ["conference closing", "On Closing Portions of the Conference"]]) {
    const fake = vote(20, "nay", "pass", { action });       // filed as actionType 'passage', non-procedural
    const r = S("support", [real, fake, vote(20, "yea", "proc")]);
    // dispositions = {real}: real 0.5 (yea), others {fake nay, proc yea} share 0.5 → 0.25 each.
    near(r.consistent, 0.75, `${label}: only the real passage vote takes the 50%`);
    near(r.contradicts, 0.25, `${label}: the mislabeled row is an ordinary vote with a 0.25 share`);
  }
  // If the exclusion were missing both would be dispositions and share 0.5/0.5 → 0.5 + 0.25 = same split? no: check the
  // chair row ALONE on a bill: with no real disposition the point is a plain average, not a 50% passage vote.
  const r = S("support", [vote(21, "nay", "pass", { action: "On the Decision of the Chair H.R. 21" }), vote(21, "yea", "proc"), vote(21, "yea", "proc"), vote(21, "yea", "proc")]);
  near(r.consistent, 0.75, "a chair ruling filed as 'passage' is not a disposition: plain average of 4 votes, 3 of 4 support");
}

section("4. THRESHOLDS — a bill is 1 toward the floors; bands and Mixed rule unchanged");
{
  // One bill, 6 votes, 5 backing and 1 against (Schiff / Alsobrooks S. 1582 shape): ~83–90% in the Mixed band, but it is ONE judged bill,
  // is shown as Mixed with an Early signal tag (the 95/65 bands still apply; it is not hidden as not-enough-record).
  const sixVotes = [vote(30, "yea", "pass"), vote(30, "yea", "cloture"), vote(30, "yea", "cloture"), vote(30, "yea", "proc"), vote(30, "yea", "proc"), vote(30, "nay", "cloture")];
  const r1 = S("support", sixVotes);
  eq(r1.judgedBills, 1, "six votes, one bill");
  near(r1.consistent, 0.5 + 0.5 * 4 / 5, "passage 0.5 + 4 of 5 others (0.4) = 0.9");
  eq(r1.netVerdict, "mixed", "one judged bill in the Mixed band is still Mixed (95/65 bands unchanged) — shown as an early signal, not hidden");
  eq(r1.strengthTag, "Early signal", "…and it carries the Early signal tag");
  // Two bills at the same split: Mixed is allowed (65% ≤ 75% < 95%)
  const r2 = S("support", [vote(31, "yea", "pass"), vote(32, "nay", "pass")]);
  eq(r2.netVerdict, "contradicts", "1 of 2 bills = 50% → contradicts (band < 65)");
  const r3 = S("support", [vote(33, "yea", "pass"), vote(34, "yea", "pass"), vote(35, "yea", "pass"), vote(36, "nay", "pass")]);
  eq(r3.netVerdict, "mixed", "3 of 4 bills = 75% → Mixed");
  const r4 = S("support", [vote(37, "yea", "pass")]);
  eq(r4.netVerdict, "consistent", "a lone passage vote at 100% still resolves (one-sided)");
  // A lone procedural vote keeps its quarter score-weight (evidence units), count and % are unaffected
  const r5 = S("support", [vote(38, "yea", "proc")]);
  near(r5.consistentScore, 25, "a bill resting on procedural votes alone keeps the 0.25 score discount");
  near(r5.consistent, 1, "…but is still one full point in the count and the %");
  // 'mixed' stance: share lands in counts.mixed, no directional count
  const r6 = S("mixed", [vote(39, "yea", "pass"), vote(39, "yea", "proc")]);
  near(r6.mixed, 1, "mixed stance: one bill → one mixed point"); eq(r6.judgedBills, 0, "…and no directional judged count");
}

section("5. WHAT MUST NOT FOLD");
{
  // Non-vote acts (co-sponsorships etc.) with the same measure id are separate acts; a record with no measureId stands alone.
  const pos = (id) => ({ kind: "position", measureId: 40, rollcallId: null, position: "cosponsor", supports: true, actionType: "cosponsor", number: "H.R. 40", date: "2025-01-01T00:00:00.000Z", issues: [{ issueKey: KEY, weight: 100, supportMeaning: "yea_supports" }], id });
  const r = S("support", [pos(1), pos(2)]);
  eq(r.bills, 2, "kind:'position' records are never folded");
  const nomid = [Object.assign(vote(0, "yea", "pass"), { measureId: null }), Object.assign(vote(0, "yea", "pass"), { measureId: null })];
  eq(S("support", nomid).bills, 2, "votes with no measureId stand alone");
  // Both sides of one key on one bill: no direction, as before
  const both = vote(41, "yea", "pass", { issues: [{ issueKey: KEY, weight: 100, supportMeaning: "yea_supports" }, { issueKey: KEY, weight: 100, supportMeaning: "yea_opposes" }] });
  eq(S("support", [both]).judgedBills, 0, "a bill mapped to both sides of the key is no direction");
  // A bill counts on EVERY issue it touches
  const multi = [1, 2, 3].map((i) => vote(50, "yea", "proc", { issues: [{ issueKey: "healthcare", supportMeaning: "yea_supports" }, { issueKey: "lower_taxes", supportMeaning: "yea_supports" }] }));
  eq(win._issueRecordSummary("healthcare", "support", multi).bills, 1, "a multi-issue bill is a point on the first issue…");
  eq(win._issueRecordSummary("lower_taxes", "support", multi).bills, 1, "…and a point on the second");
}

section("6. THE STANCE-FREE DIRECTION COUNTS FOLD THE SAME WAY");
{
  const idx = (recs) => win._recordDirectionIndex(KEY, recs, { memberRecordCount: FLOOR + 50 });
  // H.R. 1 shape (17 procedural cut against the issue + passage against) plus 4 ordinary one-vote bills: 3 advance, 1 opposes.
  const hr1 = [];
  for (let i = 0; i < 17; i++) hr1.push(vote(60, "yea", "proc", { inv: true, mean: "yea_opposes" }));
  hr1.push(vote(60, "nay", "pass", { mean: "yea_opposes" }));
  const recs = hr1.concat([vote(61, "yea", "pass"), vote(62, "yea", "pass"), vote(63, "yea", "pass"), vote(64, "yea", "pass")]);
  const i1 = idx(recs);
  eq(i1.total, 22, "total is still every mapped act on file");
  eq(i1.judged, 5, "judged = bills: H.R. 1 is 1, plus 4 ordinary bills (was 22)");
  eq(i1.advances + i1.opposes, i1.judged, "advances + opposes = judged");
  eq(i1.folded, 17, "17 roll calls folded into H.R. 1's single act");
  // direction of H.R. 1: yea_opposes + nay/inverted yea → (nay on yea_opposes) eff true → advances the issue
  eq(i1.advances, 5, "H.R. 1 leans the issue's way (counts once) and so do the 4 ordinary bills");
  eq(i1.opposes, 0, "no bill leans the other way");
  // Passage Yea (advances) vs 17 procedural Nays (oppose): 0.5 / 0.5 tie → the disposition vote settles it
  const tie = [vote(70, "yea", "pass")].concat(Array.from({ length: 17 }, () => vote(70, "nay", "proc")));
  const i2 = idx(tie.concat([vote(71, "nay", "pass"), vote(72, "nay", "pass"), vote(73, "nay", "pass")]));
  eq(i2.judged, 4, "tie fixture: 4 bills");
  eq(i2.advances, 1, "an exact 50/50 bill is called by its passage vote (advances)");
  eq(i2.opposes, 3, "the three one-vote Nay bills oppose");
  // majority wins: passage Yea + 2 Yea others + 1 Nay other → 0.5 + 0.25 = 0.75 → advances
  const maj = [vote(80, "yea", "pass"), vote(80, "yea", "proc"), vote(80, "nay", "proc")];
  eq(idx(maj.concat([vote(81, "yea", "pass"), vote(82, "yea", "pass"), vote(83, "yea", "pass")])).advances, 4, "a 75% bill counts on the advancing side");
  // Non-floor acts are untouched (separate acts, not folded)
  const cos = (n) => ({ kind: "position", measureId: 90 + n, position: "cosponsor", supports: true, actionType: "cosponsor", number: `H.R. ${90 + n}`, date: "2025-01-01T00:00:00.000Z", issues: [{ issueKey: KEY, weight: 100, supportMeaning: "yea_supports" }] });
  const i3 = idx([cos(1), cos(2), cos(3)]);
  eq(i3.folded, 0, "co-sponsorships fold nothing");
  eq(i3.judged, 3, "each non-floor act still counts as one");
  // The inventory sentence: "13 of 18" style — a deep one-way record says bills, and the numbers match the scorer's bills
  const sc = S("support", recs);
  eq(sc.judgedBills, i1.judged, "the scorer's judged bills equal the direction index's judged bills");
}

section("7. COPY FOLLOWS THE COUNTABLE — bills, not votes, once votes are folded");
{
  const hr1 = [];
  for (let i = 0; i < 17; i++) hr1.push(vote(95, "yea", "proc", { inv: true, mean: "yea_opposes" }));
  hr1.push(vote(95, "nay", "pass", { mean: "yea_opposes" }));
  const recs = hr1.concat([vote(96, "yea", "pass"), vote(97, "yea", "pass"), vote(98, "nay", "pass"), vote(99, "yea", "pass")]);
  const idx = win._recordDirectionIndex(KEY, recs, { memberRecordCount: FLOOR + 50 });
  ok(/recorded bills/.test(idx.summary || ""), "index summary names bills once votes were folded: " + idx.summary);
  ok(!/recorded votes/.test(idx.summary || ""), "…and does not say votes");
  const sum = S("support", recs);
  const comp = win._recordComposition(sum, null);
  ok(/judged bills? sits?|judged bills sit/.test(comp.detail), "composition names bills: " + comp.detail);
  eq(comp.unjudged, 0, "unjudged = bills on file with no direction (0), not votes minus bills");
  // An unfolded record keeps the vote wording
  const plain = [vote(101, "yea", "pass"), vote(102, "yea", "pass"), vote(103, "yea", "pass"), vote(104, "nay", "pass")];
  ok(/recorded votes/.test(win._recordDirectionIndex(KEY, plain, { memberRecordCount: FLOOR + 50 }).summary || ""), "one-vote bills keep 'votes' wording");
}

section("8. DIRECTION CHIPS START AT 1 BILL, WITH AN HONEST STRENGTH TAG");
{
  const idx = (recs) => win._recordDirectionIndex(KEY, recs, { memberRecordCount: FLOOR + 50 });
  // One passage vote: a signal, not "not enough yet"
  const one = idx([vote(200, "yea", "pass")]);
  eq(one.token, "record_uniform_thin", "1 bill is a thin signal, not a refusal");
  eq(one.lead, "advances", "the direction comes from the weighted point");
  eq(one.strengthTag, "Early signal", "1 bill is tagged Early signal");
  eq(one.judged, 1, "judged is 1 bill");
  // 2–3 bills, all one way
  const two = idx([vote(201, "yea", "pass"), vote(202, "yea", "pass")]);
  eq(two.strengthTag, "Light record", "2 bills are tagged Light record");
  eq(two.lead, "advances", "2 one-way bills still have a direction");
  const three = idx([vote(203, "yea", "pass"), vote(204, "yea", "pass"), vote(205, "nay", "pass")]);
  // 2 of 3 = 67% < 75% dominance → split
  eq(three.token === "record_split" || three.token === "record_split_deep", true, "2–1 in 3 bills is a split: " + three.token);
  eq(three.strengthTag, "Light record", "3 bills are tagged Light record");
  eq(three.lead, null, "a split has no lead");
  // 4+ bills, one way: full pattern, no tag
  const four = idx([vote(206, "yea", "pass"), vote(207, "yea", "pass"), vote(208, "yea", "pass"), vote(209, "yea", "pass")]);
  eq(four.token, "record_direction", "4 one-way bills are a full pattern");
  eq(four.strengthTag, "", "4+ bills carry no strength tag");
  eq(four.lead, "advances", "4 bills still take their direction from the weighted points");
  // 50/50 on one bill is settled by passage (already in §6); confirm the tag is Early signal
  const tie = idx([vote(210, "yea", "pass")].concat(Array.from({ length: 17 }, () => vote(210, "nay", "proc"))));
  eq(tie.lead, "advances", "an exact 50/50 bill is still called by its passage vote");
  eq(tie.strengthTag, "Early signal", "…and that one bill is an early signal");
  // One co-sponsorship is still too light to lean
  const cos = { kind: "position", measureId: 211, position: "cosponsor", supports: true, actionType: "cosponsor", number: "H.R. 211", date: "2025-01-01T00:00:00.000Z", issues: [{ issueKey: KEY, weight: 100, supportMeaning: "yea_supports" }] };
  const iCos = idx([cos]);
  eq(iCos.token, "record_thin", "a single co-sponsorship is still not a lean (not a vote)");
}

section("9. DRAWER TALLY MATCHES THE CHIP (one point per bill)");
{
  ok(typeof win._pdxBillPointAdvances === "function", "_pdxBillPointAdvances is published for the drawer");
  const hr1 = [];
  for (let i = 0; i < 17; i++) hr1.push(vote(220, "yea", "proc", { inv: true, mean: "yea_opposes" }));
  hr1.push(vote(220, "nay", "pass", { mean: "yea_opposes" }));
  const recs = hr1.concat([vote(221, "yea", "pass"), vote(222, "yea", "pass"), vote(223, "nay", "pass")]);
  const rows = recs.map((it) => ({ item: it, eff: win._voteEffectiveSupport(it, (it.issues[0] || {}).supportMeaning) }));
  // Group the way the drawer does
  const groups = new Map();
  recs.forEach((it, i) => {
    const gk = win._pdxBillFoldKey(it) || ("s|" + i);
    if (!groups.has(gk)) groups.set(gk, []);
    groups.get(gk).push({ item: it, eff: win._voteEffectiveSupport(it, (it.issues[0] || {}).supportMeaning) });
  });
  let adv = 0, opp = 0;
  for (const bunch of groups.values()) {
    const side = win._pdxBillPointAdvances(bunch);
    if (side === true) adv++; else if (side === false) opp++;
  }
  const i9 = win._recordDirectionIndex(KEY, recs, { memberRecordCount: FLOOR + 50 });
  eq(adv, i9.advances, "drawer advances equal the chip's advances");
  eq(opp, i9.opposes, "drawer opposes equal the chip's opposes");
  eq(adv + opp, 4, "18 roll calls on 4 bills → 4 points");
}

if (failures.length) { console.error(`\n✗ ${failures.length} failed (${passed} passed)`); failures.forEach((f) => console.error("  - " + f)); process.exit(1); }
console.log(`\n✓ bill-weighted points: ${passed} checks passed`);
