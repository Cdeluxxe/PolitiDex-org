import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
const consistency = readFileSync(new URL("consistency.js", root), "utf8");
const voting = readFileSync(new URL("voting-record.js", root), "utf8");

function fn(src, name) {
  const start = src.indexOf("function " + name + "(");
  assert.notEqual(start, -1, name + " exists");
  const lineStart = src.lastIndexOf("\n", start) + 1;
  const indent = src.slice(lineStart, start);
  const end = src.indexOf("\n" + indent + "}", start);
  assert.notEqual(end, -1, name + " ends");
  return src.slice(start, end + indent.length + 2);
}

const ctx = {
  _dosIsExecRow: d => !!(d && (d.lane === "exec" || d.execRow)),
  _DOS_KIND_ORDER: ["Procedural", "Amendment", "Recommit", "Commit", "Concurrence", "Passage"],
  titleCase: s => s
};
vm.createContext(ctx);
for (const name of ["_dosActKind", "_dosActVote", "_dosCountParts", "_dosFinalKind", "_dosProceduralKind", "_dosVoteSummary", "_dosKindMix", "_dosVoteMix"]) {
  vm.runInContext(fn(consistency, name), ctx);
}
vm.runInContext(fn(voting, "vrVoteStageLabel"), ctx);

ctx._dosItemDir = () => false;
ctx._DOS_NOSIDE = { not_voting: "Did not vote", present: "Present" };
vm.runInContext(fn(consistency, "_dosNoSide"), ctx);

function row(action, actionType, position, rollNumber, extra = {}) {
  const d = { lane: "record", date: "2025-07-01", item: { kind: "vote", action, actionType, position, rollNumber, ...extra } };
  return { d, kind: ctx._dosActKind(d), vote: ctx._dosActVote(d) };
}
const summary = rows => Array.from(ctx._dosVoteSummary(rows, "vote"));

const hr1 = [
  row("On the Decision of the Chair H.R. 1", "passage", "nay", 331),
  ...Array.from({ length: 17 }, (_, i) => row("On the Motion (Wyden Motion to Commit H.R. 1 to the Committee on Finance with Instructions)", "motion", "yea", 332 + i)),
  row("On Passage of the Bill", "passage", "nay", 372)
];
assert.equal(hr1[0].kind.word, "Decision of the Chair");
assert.deepEqual(summary(hr1), [
  "Voted no on final passage",
  "18 procedural votes (17 motions to send back to committee, 1 vote on the chair’s ruling): 17 Yea, 1 Nay"
]);

const mixed = [
  row("On Passage of the Bill", "passage", "yea", 10),
  row("On the Amendment S.Amdt. 8 to S. 5", "amendment", "nay", 9),
  row("On the Point of Order S. 5", "passage", "nay", 11),
  row("On the Motion (Motion to Concur in the House Amendment to S. 5)", "passage", "nay", 12),
  row("On Cloture on the Motion to Proceed S. 5", "cloture", "yea", 8)
];
assert.equal(mixed[2].kind.word, "Point of Order");
assert.equal(mixed[3].kind.word, "Concurrence");
assert.equal(mixed[4].kind.word, "Cloture");
const out = summary(mixed);
assert.match(out[0], /^Voted no on agreeing to the other chamber/);
assert.ok(out.includes("1 earlier final vote: 1 Yea"));
assert.ok(out.includes("1 amendment vote: 1 Nay"));
assert.ok(out.some(x => x.startsWith("2 procedural votes (1 point of order, 1 cloture vote): 1 Yea, 1 Nay")), out.join(" | "));

assert.deepEqual(summary([mixed[1]]), ["1 amendment vote: 1 Nay"]);
assert.deepEqual(summary([row("On Passage", "passage", "not_voting", 1)]), ["Did not vote on final passage"]);
assert.equal(summary([row("On Passage", "passage", "nay", 1), row("On Overriding the Veto", "veto_override", "yea", 2)])[0], "Voted yes on overriding the veto");

const signed = { d: { lane: "exec" }, kind: { word: "Signed law", group: "exec" }, vote: { word: "Signed" } };
assert.deepEqual(summary([signed, signed]), ["2 signed law votes", "2 Signed"]);

for (const [action, expected] of [
  ["On the Decision of the Chair H.R. 1", "Decision of the Chair"],
  ["On the Point of Order S.J.Res. 98", "Point of Order"],
  ["On the Motion (Bennet Motion to Commit H.R. 1 to the Committee on Finance with Instructions)", "Motion to Send Back to Committee"],
  ["On the Motion (Motion to Waive Section 425(a)(2) of the CBA re: H.R. 1)", "Motion to Waive a Rule"],
  ["An unusually long recorded action that must remain complete", "An unusually long recorded action that must remain complete"]
]) assert.equal(ctx.vrVoteStageLabel({ action }), expected);

assert.match(voting, /\.vr-stage-pill\{[^}]*white-space:normal;/);
console.log("Vote summaries: final votes, separate procedural and amendment counts, executive actions, and full labels passed.");
