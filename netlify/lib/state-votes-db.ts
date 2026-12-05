// Reads for the profile's "State legislature votes" block (state-votes-read.ts).
// READ ONLY. STATE ROWS ONLY: every pdx_vote_actions read here filters
// jurisdiction <> 'us' — the mirror of vote-actions-db.ts, whose federal reads
// all filter jurisdiction = 'us'. Nothing here writes, scores or maps a vote.
import { and, desc, eq, isNull, ne, or, ilike } from "drizzle-orm";
import { getStore } from "@netlify/blobs";
import { db } from "../../db/index.js";
import { pdxVoteActions, vrMeasures, vrMemberVotes, vrRollcalls } from "../../db/schema.js";
import type { CuratedRoll, ReadDeps, StateVoteRow } from "./state-votes-read.js";

export async function stateVoteRowsFor(politicianId: string, cap: number): Promise<StateVoteRow[]> {
  return (await db.select({
    id: pdxVoteActions.id, jurisdiction: pdxVoteActions.jurisdiction, chamber: pdxVoteActions.chamber,
    voteDate: pdxVoteActions.voteDate, billKey: pdxVoteActions.billKey, measureNumber: pdxVoteActions.measureNumber,
    vote: pdxVoteActions.vote, voteRaw: pdxVoteActions.voteRaw, question: pdxVoteActions.question,
    result: pdxVoteActions.result, sourceUrl: pdxVoteActions.sourceUrl, sourceLabel: pdxVoteActions.sourceLabel,
    rawRef: pdxVoteActions.rawRef, ingestedAt: pdxVoteActions.ingestedAt,
  }).from(pdxVoteActions)
    .where(and(eq(pdxVoteActions.politicianId, politicianId), ne(pdxVoteActions.jurisdiction, "us")))
    .orderBy(desc(pdxVoteActions.voteDate), desc(pdxVoteActions.id))
    .limit(cap)) as StateVoteRow[];
}

/** The member's curated state floor roll calls in vr_* (Utah: chamber 'utah house' / 'utah senate'). */
export async function curatedStateRollsFor(politicianId: string): Promise<CuratedRoll[]> {
  return (await db.select({ chamber: vrRollcalls.chamber, number: vrMeasures.number, voteDate: vrRollcalls.voteDate })
    .from(vrMemberVotes)
    .innerJoin(vrRollcalls, eq(vrMemberVotes.rollcallId, vrRollcalls.id))
    .innerJoin(vrMeasures, eq(vrRollcalls.measureId, vrMeasures.id))
    .where(and(
      eq(vrMemberVotes.politicianId, politicianId),
      isNull(vrRollcalls.congress),
      or(ilike(vrRollcalls.chamber, "% house"), ilike(vrRollcalls.chamber, "% senate")),
    ))
    .limit(5000)) as CuratedRoll[];
}

// Raw payloads are immutable once written (the key carries the fetch time), so a
// small per-instance memo is safe.
// Same store name as RAW_STATE_VOTES_STORE_NAME in vote-actions-states.ts (kept
// literal so the voting-record function does not bundle the whole lane; the
// test pins the two together).
export const RAW_STORE = "raw-state-votes";
const RAW_MEMO = new Map<string, any>();
const RAW_MEMO_MAX = 500;
let rawStore: any = null;
export async function rawStateVote(ref: string): Promise<any | null> {
  if (RAW_MEMO.has(ref)) return RAW_MEMO.get(ref);
  if (!rawStore) rawStore = getStore(RAW_STORE);
  const v = await rawStore.get(ref, { type: "json" });
  if (RAW_MEMO.size >= RAW_MEMO_MAX) RAW_MEMO.delete(RAW_MEMO.keys().next().value as string);
  RAW_MEMO.set(ref, v ?? null);
  return v ?? null;
}

export const stateVotesDeps: ReadDeps = {
  loadRows: stateVoteRowsFor,
  loadCurated: curatedStateRollsFor,
  loadRaw: rawStateVote,
};
