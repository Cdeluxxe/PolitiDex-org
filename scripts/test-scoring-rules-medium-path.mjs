#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-scoring-rules-medium-path.mjs — THE THREE APPROVED SCORING RULES
// (Colt, Dec 17, 2026)
// ─────────────────────────────────────────────────────────────────────────────
//   1. MEDIUM PATH (replaces the old 50/50 split). One bill, one chamber, one
//      topic: the point is anchored to the member's LAST final (disposition)
//      vote — a veto override replaces the original passage vote. That vote owns
//      at least half. Other votes fill the other half, substantive amendments
//      first; anything replaced or beyond the cap is excluded with a one-line
//      reason and earns nothing.
//   2. SUBSTANTIVE AMENDMENT LINE. An amendment that changes the bill's core gets
//      its own 0.5 on a separate line; one bill totals at most 1.5 per chamber.
//   3. PRESIDENTIAL VETO. A regular veto is a full-weight (1.0) act on the
//      president's own axis, and it replaces (never stacks with) any other act
//      the president has on file for that bill.
// Cloture stays procedural at the 0.25 factor (PR #1678) — re-checked here.
// No bill weights: nothing here reads weight / weightLevel / primary / isPrimary.
//
//   node scripts/test-scoring-rules-medium-path.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { ENGINE_FILES, makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, m + " — expected " + JSON.stringify(b) + ", got " + JSON.stringify(a));
const near = (a, b, m) => ok(Math.abs(a - b) < 1e-6, m + " — expected " + b + ", got " + a);
const section = (t) => console.log("\n   ── " + t);

const win = makeSandbox(); const ctx = vm.createContext(win);
for (const f of ENGINE_FILES) vm.runInContext(R(f), ctx, { filename: f });
const KEY = "israel_support";
const PROC = ["procedural", "motion", "cloture"];
let rc = 9000;
// day = day of December 2026, so the order of votes is explicit.
function vote(measureId, position, actionType, day, o = {}) {
  rc++;
  return {
    kind: "vote", measureId, congress: 119, rollcallId: rc, number: "H.R. " + measureId,
    chamber: o.chamber || "house", position, actionType,
    action: o.action || ({ passage: "On Passage", concurrence: "On Motion to Concur", veto_override: "On Overriding the Veto",
      amendment: "On the Amendment", motion: "On the Motion to Recommit", cloture: "On the Cloture Motion", procedural: "On Ordering the Previous Question" })[actionType],
    title: o.title || "",
    isProcedural: PROC.includes(actionType), advanceInverted: false,
    isAmendment: actionType === "amendment", parentMeasureId: actionType === "amendment" ? measureId : null,
    substantiveAmendment: o.subst === true ? true : undefined,
    date: "2026-12-" + String(day).padStart(2, "0") + "T12:00:00.000Z",
    issues: [{ issueKey: KEY, supportMeaning: "yea_supports" }],
  };
}
const S = (recs) => win._issueRecordSummary(KEY, "support", recs);
const IX = (recs) => win._recordDirectionIndex(KEY, recs, {});
const rowsOf = (recs) => recs.map((it) => ({ item: it, eff: win._voteEffectiveSupport(it, "yea_supports"), mapping: it.issues[0] }));
const L = (recs) => win._pdxBillPointLines(rowsOf(recs));
const RULES = win._PDX_BILL_RULES;

section("0. the rules are published with the approved numbers");
ok(typeof win._pdxBillPointLines === "function", "_pdxBillPointLines is published");
eq(RULES.anchorMin, 0.5, "the final vote owns at least half");
eq(RULES.basePoint, 1, "one base point per bill per chamber");
eq(RULES.substantiveAmendmentLine, 0.5, "a substantive amendment line is 0.5");
eq(RULES.chamberCap, 1.5, "a bill caps at 1.5 per chamber");
eq(RULES.proceduralFactor, 0.25, "the cloture / procedural factor is still 0.25 (PR #1678)");

section("1a. a veto override replaces the original passage vote (no dilution)");
{
  const pass = vote(185, "yea", "passage", 1), over = vote(185, "nay", "veto_override", 17);
  ok(win._pdxIsDispositionVote(over), "a veto override is a final (disposition) vote");
  const s = S([pass, over]);
  near(s.contradicts, 1, "the override nay is the whole point");
  near(s.consistent, 0, "the earlier passage yea is replaced, not averaged in");
  eq(s.judgedBills, 1, "still one bill");
  eq(s.excludedVotes.length, 1, "the passage vote is listed as excluded");
  ok(/Replaced by a later final vote/.test(s.excludedVotes[0].reason), "…with a one-line reason: " + s.excludedVotes[0].reason);
  eq(s.excludedVotes[0].item, pass, "…and it is the passage vote that was replaced");
  // House override question text files as 'passage' (no "veto" in it) — still the later final vote.
  const hOver = vote(186, "nay", "passage", 17, { action: "On Passage, Objections of the President to the Contrary Notwithstanding" });
  const h = S([vote(186, "yea", "passage", 1), hOver]);
  near(h.contradicts, 1, "a House override (filed as passage) also replaces the first passage vote");
  // Same order reversed in the array: the date decides, not the array position.
  const r = S([over, pass]);
  near(r.contradicts, 1, "the latest vote anchors regardless of array order");
  const ix = IX([pass, over]);
  eq(ix.opposes, 1, "the direction index follows the anchor (opposes)"); eq(ix.advances, 0, "…and does not count the replaced yea");
  ok(/if \(s\.indexOf\("veto"\) !== -1\) return "veto_override";/.test(R("netlify/lib/vr-normalize.ts")), "the classifier still files Senate override questions as veto_override");
}

section("1b. failed suspension attempt then passage: the later passage anchors");
{
  const susp = vote(300, "nay", "passage", 3, { action: "On Motion to Suspend the Rules and Pass" });
  const s = S([susp, vote(300, "yea", "passage", 9)]);
  near(s.consistent, 1, "the later passage vote is the whole point"); near(s.contradicts, 0, "the failed suspension attempt earns nothing");
  eq(s.excludedVotes.length, 1, "the suspension attempt is listed as excluded");
}

section("1b2. a motion to recommit filed as 'passage' is a motion, never the final vote");
{
  const mtr = vote(305, "yea", "passage", 9, { action: "On Motion to Recommit" });
  const mtc = vote(306, "yea", "passage", 9, { action: "On Motion to Commit" });
  ok(!win._pdxIsDispositionVote(mtr), "On Motion to Recommit is not a disposition vote");
  ok(!win._pdxIsDispositionVote(mtc), "On Motion to Commit is not a disposition vote");
  const l = L([vote(305, "nay", "passage", 9), mtr]);
  near(l.shares[0], 0.5, "the real passage vote anchors with its half"); near(l.shares[1], 0.5, "the motion shares the other half");
  eq(l.lines[1].part, "other_half", "…as an other-half vote, not 'replaced'");
}

section("1c. the final vote always owns at least half");
{
  const s = S([vote(310, "nay", "passage", 10), vote(310, "yea", "motion", 4), vote(310, "yea", "motion", 5), vote(310, "yea", "amendment", 6)]);
  near(s.contradicts, 0.5, "final nay holds 0.5 against three other yeas"); near(s.consistent, 0.5, "the three others share the other half");
  const l = L([vote(311, "yea", "passage", 10), vote(311, "nay", "motion", 4), vote(311, "nay", "amendment", 5)]);
  near(l.shares[0], 0.5, "anchor 0.5"); near(l.shares[1], 0.25, "motion 0.25"); near(l.shares[2], 0.25, "ordinary amendment 0.25");
  eq(l.lines[0].part, "final", "the anchor line is 'final'"); eq(l.lines[1].part, "other_half", "others share 'other_half'");
  near(l.total, 1, "an ordinary bill totals exactly 1");
  const lone = L([vote(312, "yea", "passage", 10)]);
  near(lone.shares[0], 1, "a lone final vote is the whole point");
  const np = L([vote(313, "yea", "passage", 10), vote(313, "not_voting", "amendment", 5)]);
  eq(np.lines[1].part, "no_direction", "Not Voting carries no share"); ok(np.lines[1].reason.length > 0, "…and says why");
  near(np.shares[0], 1, "…so the final vote is the whole point");
}

section("1d + 2. substantive amendments: priority, own 0.5 line, 1.5 cap");
{
  // final + motion + one substantive amendment: 0.5 + 0.5 + 0.5 = 1.5
  let l = L([vote(400, "yea", "passage", 10), vote(400, "nay", "motion", 3), vote(400, "nay", "amendment", 4, { subst: true })]);
  near(l.shares[0], 0.5, "final 0.5"); near(l.shares[1], 0.5, "motion fills the other half"); near(l.shares[2], 0.5, "substantive amendment: own 0.5 line");
  eq(l.lines[2].part, "amendment_line", "it is on a separate line"); near(l.total, 1.5, "bill totals 1.5");
  // final + one substantive amendment, nothing else: 1.0 + 0.5
  l = L([vote(401, "yea", "passage", 10), vote(401, "nay", "amendment", 4, { subst: true })]);
  near(l.shares[0], 1, "final keeps the whole base point"); near(l.shares[1], 0.5, "amendment line 0.5"); near(l.total, 1.5, "1.5 total");
  // final + motion + two substantive amendments: substantive amendments take the available half first
  const mot = vote(402, "yea", "motion", 2);
  l = L([vote(402, "yea", "passage", 10), mot, vote(402, "nay", "amendment", 3, { subst: true }), vote(402, "yea", "amendment", 4, { subst: true })]);
  near(l.shares[0], 0.5, "final 0.5");
  near(l.shares[1], 0, "the motion is pushed out"); eq(l.lines[1].part, "excluded", "…and listed as excluded");
  ok(/substantive amendment/.test(l.lines[1].reason), "…because a substantive amendment took the other half: " + l.lines[1].reason);
  near(l.shares[2], 0.5, "first substantive amendment: own line"); near(l.shares[3], 0.5, "second fills the other half");
  near(l.total, 1.5, "capped at 1.5");
  // three substantive amendments: the third is beyond the cap
  l = L([vote(403, "yea", "passage", 10), vote(403, "yea", "amendment", 3, { subst: true }), vote(403, "yea", "amendment", 4, { subst: true }), vote(403, "nay", "amendment", 5, { subst: true })]);
  near(l.total, 1.5, "three substantive amendments still cap at 1.5");
  near(l.shares[3], 0, "the third earns nothing"); eq(l.lines[3].part, "excluded", "…and is excluded");
  ok(/1\.5/.test(l.lines[3].reason), "…with the cap named in its reason: " + l.lines[3].reason);
  // The summary percentage sees the 1.5: final yea 0.5 + subst yea 0.5 + subst yea 0.5 (excluded nay)
  const s = S([vote(404, "yea", "passage", 10), vote(404, "yea", "amendment", 3, { subst: true }), vote(404, "yea", "amendment", 4, { subst: true }), vote(404, "nay", "amendment", 5, { subst: true })]);
  near(s.consistent, 1.5, "summary counts 1.5 consistent"); near(s.contradicts, 0, "the excluded nay counts nothing");
  eq(s.judgedBills, 1, "still one bill toward every floor"); eq(s.excludedVotes.length, 1, "one excluded vote listed");
  // Direction index: side is decided against half the bill's total (0.75 of 1.5)
  const ix = IX([vote(405, "nay", "passage", 10), vote(405, "yea", "amendment", 3, { subst: true }), vote(405, "yea", "amendment", 4, { subst: true })]);
  // final nay 0.5 vs yeas 1.0 of 1.5 → advances
  eq(ix.advances, 1, "direction index: the bill leans by its own 1.5 total"); eq(ix.judged, 1, "…as one act");
}

section("2b. what counts as a substantive amendment");
{
  const sub = win._pdxIsSubstantiveAmendment;
  ok(sub(vote(410, "yea", "amendment", 1, { subst: true })), "a curated substantiveAmendment flag counts");
  ok(sub(vote(411, "yea", "amendment", 1, { title: "Amendment in the nature of a substitute" })), "an amendment in the nature of a substitute counts on its face");
  ok(!sub(vote(412, "yea", "amendment", 1)), "an ordinary amendment does not");
  ok(!sub(Object.assign(vote(413, "yea", "amendment", 1, { title: "Amendment in the nature of a substitute" }), { substantiveAmendment: false })), "a curator can mark a substitute as not substantive");
  ok(!sub(vote(414, "yea", "motion", 1, { subst: true })), "a motion is never a substantive amendment");
  ok(!sub(Object.assign(vote(415, "yea", "amendment", 1, { subst: true }), { isProcedural: true })), "a procedural vote is never a substantive amendment");
}

section("1e. one member, one chamber: a duplicate cell under the other chamber never doubles a bill");
{
  const s = S([vote(420, "yea", "passage", 5, { chamber: "house" }), vote(420, "yea", "passage", 5, { chamber: "senate" })]);
  eq(s.judgedBills, 1, "the same final vote filed under both chambers is still one bill for this member");
  near(s.consistent + s.contradicts, 1, "…worth one point, not two");
}

section("cloture 0.25 procedural factor preserved (PR #1678)");
{
  const c = S([vote(430, "yea", "cloture", 5)]), p = S([vote(431, "yea", "passage", 5)]);
  eq(c.judgedBills, 1, "a cloture-only bill is still judged");
  near(c.consistentScore, p.consistentScore * 0.25, "cloture-only bill counts at 0.25");
  const w = S([vote(432, "nay", "passage", 10), vote(432, "yea", "cloture", 5)]);
  near(w.contradicts, 0.5, "with a final vote on file, the final vote holds its half");
  near(w.consistent, 0.5, "and cloture sits in the other half, like a motion");
  near(w.consistentScore + w.contradictScore, p.consistentScore, "a final vote lifts the bill off the 0.25 factor");
  ok(!win._pdxIsDispositionVote(vote(433, "yea", "cloture", 5)), "cloture is never the anchor");
  // No final vote, cloture + substantive amendment: split + amendment line, and no 0.25 (not all procedural)
  const l = L([vote(434, "yea", "cloture", 5), vote(434, "yea", "amendment", 6, { subst: true })]);
  near(l.shares[0], 0.5, "no final vote: cloture shares the base point"); near(l.shares[1], 1, "the substantive amendment: its share + its own 0.5 line");
  near(l.total, 1.5, "still capped at 1.5");
}

section("3. presidential regular veto: full weight on the president's own axis");
{
  const exec = (cls, day, o = {}) => ({
    kind: "position", supports: true, advanceInverted: cls === "vetoed_law", isProcedural: false,
    execAction: true, actionClass: cls, documentId: o.doc || "H.R. 185", measureNumber: o.num === undefined ? "H.R. 185" : o.num,
    congress: o.congress === undefined ? 119 : o.congress, date: "2026-12-" + String(day).padStart(2, "0"),
    issues: [{ issueKey: KEY, supportMeaning: "yea_supports" }],
  });
  ok(win._pdxIsExecVeto(exec("vetoed_law", 16)), "a vetoed_law exec item is a veto");
  ok(!win._pdxIsExecVeto(exec("signed_law", 16)), "a signed law is not");
  const veto = exec("vetoed_law", 16);
  const s = S([veto]), p = S([vote(440, "nay", "passage", 5)]);
  near(s.contradicts, 1, "the veto is a full 1.0 against a bill whose yea supports the issue");
  near(s.contradictScore, p.contradictScore, "full weight: the same as a member's lone final nay, not the 0.25 factor");
  eq(s.judgedBills, 1, "one act");
  // Replaces, never stacks with, another act on the same bill.
  const signed = exec("signed_law", 10);
  const r = S([signed, veto]);
  near(r.contradicts, 1, "the veto stands alone"); near(r.consistent, 0, "the other act on that bill earns nothing");
  eq(r.judgedBills, 1, "one bill, not two");
  eq(r.excludedVotes.length, 1, "the replaced act is listed");
  ok(/Replaced by the veto/.test(r.excludedVotes[0].reason), "…with a one-line reason: " + r.excludedVotes[0].reason);
  // A different bill (or another congress) is untouched.
  const other = S([veto, exec("signed_law", 10, { num: "H.R. 1", doc: "Public Law 119-21" })]);
  eq(other.judgedBills, 2, "a signed law on another bill still counts on its own");
  const twoSigned = S([exec("signed_law", 3, { num: "H.R. 1" }), exec("signed_law", 4, { num: "H.R. 1", congress: 115 })]);
  eq(twoSigned.judgedBills, 2, "without a veto nothing folds (two H.R. 1s in different congresses)");
  const sameSigned = S([exec("signed_law", 3, { num: "H.R. 2" }), exec("signed_law", 4, { num: "H.R. 2" })]);
  eq(sameSigned.judgedBills, 2, "without a veto, exec acts keep their old one-act-each count");
  // Its own axis: the veto never folds into Congress's votes on the bill.
  const mix = S([veto, vote(185, "yea", "passage", 1), vote(185, "yea", "veto_override", 17)]);
  eq(mix.judgedBills, 2, "the president's veto and a member's votes are separate axes");
  // The presidential adapter is what produces these fields.
  const cons = R("consistency.js");
  ok(/advanceInverted: !!_EXEC_BLOCKS\[a\.actionClass\]/.test(cons), "the exec adapter still marks a veto as blocking the measure");
  ok(/execAction: true,/.test(cons) && /measureNumber: a\.measureNumber \|\| ''/.test(cons), "the exec adapter still carries execAction and measureNumber");
  ok(/var _EXEC_BLOCKS = \{ vetoed_law: true \};/.test(cons), "vetoed_law is the only blocking class");
}

section("no weights");
{
  const src = R("stance-helpers.js");
  const a = src.indexOf("function _billPointLines"), b = src.indexOf("function _billShares");
  ok(a > 0 && b > a, "found the medium-path block");
  const block = src.slice(a, b);
  ok(!/\.weight\b|weightLevel|isPrimary|\.primary\b/.test(block), "the medium path reads no weight, weightLevel, primary or isPrimary");
  // Changing a mapping's weight moves nothing.
  const a1 = vote(450, "yea", "passage", 10), a2 = vote(450, "nay", "amendment", 3, { subst: true });
  const base = S([a1, a2]);
  const heavy = [a1, a2].map((it) => Object.assign({}, it, { issues: [{ issueKey: KEY, supportMeaning: "yea_supports", weight: 900, isPrimary: true, weightLevel: "high" }] }));
  const h = S(heavy);
  near(h.consistent, base.consistent, "weight / isPrimary / weightLevel on a mapping change nothing (consistent)");
  near(h.contradicts, base.contradicts, "…(contradicts)");
}

console.log("\n" + (failures.length ? "✗" : "✓") + " test-scoring-rules-medium-path: " + passed + " passed, " + failures.length + " failed");
for (const f of failures) console.log("   ✗ " + f);
process.exit(failures.length ? 1 : 0);
