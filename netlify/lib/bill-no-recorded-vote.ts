// ─────────────────────────────────────────────────────────────────────────────
// bill-no-recorded-vote.ts — the neutral note on a bill file when the official
// record shows a chamber passed it with no recorded vote
// ─────────────────────────────────────────────────────────────────────────────
// DISPLAY ONLY. A chamber can pass a measure by unanimous consent (the Senate,
// and sometimes the House) or by voice vote. Neither one records how any member
// voted, so PolitiDex never credits them to anyone: no roll call, no names, no
// effect on any grade. This file only reads the stage label and action text the
// official record already carries (db/bill-record.json, via bill-docs.json) and
// says which chamber passed the measure that way.
//
// A row counts only when its stage label is exactly "Passed the House" or
// "Passed the Senate" — this measure's own passage. A row about another measure
// (the ledger's "H.R. 2347 — Passed the House"), a committee discharge by
// unanimous consent, or a vote on an amendment does not count. A row whose text
// also names a recorded vote never counts.
//
// bill-detail.js (the bill panel) carries a copy of noRecordedVoteKind between
// its <no-recorded-vote> markers; scripts/test-no-recorded-vote-note.mjs runs
// both over every history row on file and fails if they ever disagree.
// ─────────────────────────────────────────────────────────────────────────────

export type NoRecordedVoteKind = "unanimous_consent" | "voice_vote";
export type NoRecordedVote = { chamber: "house" | "senate"; kind: NoRecordedVoteKind };

// <no-recorded-vote>
export const NO_RECORDED_VOTE_LINE = {
  unanimous_consent: "Passed by unanimous consent \u2014 no recorded vote",
  voice_vote: "Passed by voice vote \u2014 no recorded vote",
};
export const NO_RECORDED_VOTE_WHY =
  "No names are recorded when a chamber passes a measure this way, so it is not counted for or against any member and does not change any grade.";
export function noRecordedVoteKind(stage: string, text: string): NoRecordedVote | null {
  var m = /^Passed the (House|Senate)$/.exec(String(stage || "").trim());
  if (!m) return null;
  var t = String(text || "");
  if (/yea-nay|yeas and nays|recorded vote|record vote|roll no/i.test(t)) return null;
  var kind: NoRecordedVoteKind | "" = /\bby unanimous consent\b/i.test(t) ? "unanimous_consent" : /\bby voice vote\b/i.test(t) ? "voice_vote" : "";
  return kind ? { chamber: m[1] === "House" ? "house" : "senate", kind: kind } : null;
}
// </no-recorded-vote>

// The notes for one bill, in the record's order, one per chamber and kind.
export function noRecordedVoteNotes(rows: { stage: string; text: string }[]): NoRecordedVote[] {
  const out: NoRecordedVote[] = [];
  for (const r of rows || []) {
    const n = noRecordedVoteKind(r && r.stage, r && r.text);
    if (n && !out.some((x) => x.chamber === n.chamber && x.kind === n.kind)) out.push(n);
  }
  return out;
}
