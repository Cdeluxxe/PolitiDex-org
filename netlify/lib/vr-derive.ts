// ─────────────────────────────────────────────────────────────────────────────
// vr-derive — vr_member_votes derived from pdx_vote_actions × vr_measure_issues
// ─────────────────────────────────────────────────────────────────────────────
// The two tables that already exist:
//   pdx_vote_actions   how every member voted on every federal roll call
//                      (vote-actions cron, hourly — the source of truth for a position)
//   vr_measure_issues  which side of a measure means support for an issue
//                      (curated / human-reviewed — the editorial judgement)
//
// A position on a measure only becomes verdict-bearing once it is a
// vr_rollcalls + vr_member_votes row under a measure that has a mapping. Until
// now that happened only through the daily vr-ingest (Congress.gov key
// required) or a hand-written seed migration. This deriver closes the gap: on a
// short schedule it finds every roll call vote-actions holds on an already-mapped
// measure and writes the missing roll call / member-vote rows, so a new vote on a
// mapped bill is on the record within the hour with no migration.
//
// WHAT COUNTS AS MAPPED. A measure qualifies only when at least one of its
// vr_measure_issues rows carries a direction the deriver may act on:
//     review_status 'curated'                                   (migration / seed), or
//     review_status 'reviewed' AND reviewed_by is not 'auto'    (a person reviewed it), or
//     review_status 'reviewed' AND reviewed_by 'auto' AND confidence ≥ the shared
//       auto-approve cutoff (vr-auto-approve.ts: default 70,
//       VR_AUTO_APPROVE_MIN_CONFIDENCE)                         (a high-confidence
//                                                                machine approval)
// A 'proposed' row (the review queue) never qualifies, nor a 'rejected' one, nor
// an automatic approval below the cutoff or with no stored confidence (e.g. one
// made under an older, lower cutoff). The deriver never writes vr_measure_issues
// at all: it does not propose, approve or edit a mapping, so queued proposals
// stay in the review queue exactly as they were.
//
// WHAT IT WRITES — insert-only, never an overwrite:
//   vr_rollcalls     a roll call vote-actions holds on a mapped measure and the vr
//                    side does not have yet. ON CONFLICT DO NOTHING: an existing
//                    roll call (seeded, ingested, migration-repaired) is never
//                    changed — the vr ingest keeps owning repairs.
//   vr_member_votes  every identified, roster-mapped member's cell that is missing
//                    on such a roll call. ON CONFLICT DO NOTHING: a stored cell is
//                    never moved here. Disagreements between a stored cell and
//                    pdx_vote_actions are the reconcile step's job
//                    (vr-vote-source-db.ts), which honours approved corrections.
// A member is attributed only through the bioguide → politician member map, the
// same ladder the ingest and reconcile use. An unresolved Senate LIS id or a
// bioguide the map does not carry is counted and skipped, never guessed.
//
// TWO LANES, ONE CURSOR.
//   new      roll calls on a mapped measure with NO vr_rollcalls row (a new vote,
//            or every old vote of a measure that was just mapped). Newest first.
//            Not cursor-driven: once written a roll call leaves this lane.
//   changed  roll calls that DO have a vr_rollcalls row, ordered by the newest
//            pdx_vote_actions.updated_at on them, after a keyset cursor
//            (updated_at, chamber, congress, session, roll). Catches late-posted
//            members and newly resolved identities. The first run walks the whole
//            history, which backfills every missing cell on mapped measures.
//
// Pure: no database, no Blobs. The drizzle-backed repo is vr-derive-db.ts and
// the schedule is netlify/functions/vr-derive-cron.mts.
import { crossoverFlags, mapActionType } from "./vr-normalize.js";
import { vrMeasureBillKey } from "./vote-actions-core.js";
import { machineMappingMinConfidence, isAutoReviewer } from "./vr-auto-approve.js";
import { memberVotesFromActions, positionOfVote, rollIdentity, type VoteActionRow } from "./vr-vote-source.js";

export const DERIVE_VERSION = "vr-derive-v1";
export { AUTO_REVIEWER } from "./vr-auto-approve.js"; // shared with vr-issue-proposals.ts (tiny module: keeps this bundle small)

// ── Which mappings count ─────────────────────────────────────────────────────
export type MappingRow = {
  measureId: number;
  congress: number | null;
  number: string | null;
  reviewStatus: string | null;
  reviewedBy: string | null;
  confidence?: number | null;
};

// A direction a person set. Everything else — a proposal, a rejection, an
// automatic promotion, an unknown status — is not a human direction.
export function isHumanDirection(r: { reviewStatus: string | null; reviewedBy: string | null }): boolean {
  const s = String(r.reviewStatus ?? "curated");
  if (s === "curated") return true;
  if (s === "reviewed") return !isAutoReviewer(r.reviewedBy);
  return false;
}

// A machine approval the deriver trusts: 'reviewed' by 'auto' with a stored
// confidence at or above the shared cutoff. No confidence → not trusted.
export function isTrustedAutoDirection(
  r: { reviewStatus: string | null; reviewedBy: string | null; confidence?: number | null },
  minConfidence: number = machineMappingMinConfidence()
): boolean {
  if (String(r.reviewStatus ?? "") !== "reviewed" || !isAutoReviewer(r.reviewedBy)) return false;
  const c = r.confidence == null ? NaN : Number(r.confidence);
  return Number.isFinite(c) && c >= minConfidence;
}

// The rows the deriver acts on: a human direction or a trusted machine one.
export function isDerivableDirection(
  r: { reviewStatus: string | null; reviewedBy: string | null; confidence?: number | null },
  minConfidence: number = machineMappingMinConfidence()
): boolean {
  return isHumanDirection(r) || isTrustedAutoDirection(r, minConfidence);
}

// bill_key → vr measure id for every measure with a derivable direction. A bill
// key two vr_measures rows claim is AMBIGUOUS: a new roll call on it is not
// attached to either (never guess which), though cells on an existing roll call
// are still filled — that roll call already names its measure.
export function mappedBillKeys(
  rows: MappingRow[],
  minConfidence: number = machineMappingMinConfidence()
): { byKey: Map<string, number>; ambiguous: string[] } {
  const claims = new Map<string, Set<number>>();
  for (const r of rows) {
    if (!isDerivableDirection(r, minConfidence)) continue;
    const key = vrMeasureBillKey({ congress: r.congress, number: r.number });
    if (!key) continue;
    (claims.get(key) || claims.set(key, new Set()).get(key)!).add(Number(r.measureId));
  }
  const byKey = new Map<string, number>();
  const ambiguous: string[] = [];
  for (const [k, ids] of claims) {
    if (ids.size === 1) byKey.set(k, [...ids][0]);
    else ambiguous.push(k);
  }
  return { byKey, ambiguous: ambiguous.sort() };
}

// ── Roll calls ───────────────────────────────────────────────────────────────
export type RollRef = {
  chamber: string; congress: number; session: number; rollNumber: number;
  billKey: string;
  // max(pdx_vote_actions.updated_at) over the roll call, as Postgres text — kept
  // as text so the cursor round-trips at full (microsecond) precision.
  maxUpdated: string;
};
export type DeriveCursor = { updatedAt: string; chamber: string; congress: number; session: number; rollNumber: number };

export type ActionRow = VoteActionRow & {
  billKey: string; voteDate: string | Date; question: string | null; result: string | null;
  sourceUrl: string | null; sourceLabel: string | null; voteKind?: string | null;
};

export type RollcallInsert = {
  measureId: number; chamber: string; congress: number; session: number; rollNumber: number;
  voteDate: Date; question: string | null; actionType: string; result: string | null;
  requiredMajority: string; totals: Record<string, number>; sourceUrl: string; sourceLabel: string;
};

// The vr_rollcalls row for one roll call, from its pdx_vote_actions rows. The
// tally counts every row (identified or not): it is the chamber's count, not the
// roster's. Null when there is no citable source — the verifiability gate.
export function planRollcall(measureId: number, rows: ActionRow[]): RollcallInsert | null {
  if (!rows.length) return null;
  const first = rows[0];
  const pick = <T>(f: (r: ActionRow) => T | null | undefined): T | null => {
    for (const r of rows) { const v = f(r); if (v != null && String(v).trim() !== "") return v; }
    return null;
  };
  const sourceUrl = pick((r) => r.sourceUrl);
  if (!sourceUrl) return null;
  const question = pick((r) => (r.question ? String(r.question).trim() : null));
  const totals: Record<string, number> = { yea: 0, nay: 0, present: 0, notVoting: 0 };
  for (const r of rows) {
    const p = positionOfVote(r.vote);
    if (p === "yea") totals.yea++;
    else if (p === "nay") totals.nay++;
    else if (p === "present") totals.present++;
    else if (p === "not_voting") totals.notVoting++;
  }
  return {
    measureId,
    chamber: first.chamber,
    congress: Number(first.congress),
    session: Number(first.session),
    rollNumber: Number(first.rollNumber),
    voteDate: new Date(first.voteDate as any),
    question,
    actionType: mapActionType(question || ""),
    result: pick((r) => r.result),
    requiredMajority: "simple",
    totals,
    sourceUrl,
    sourceLabel: pick((r) => r.sourceLabel) || (first.chamber === "senate" ? "U.S. Senate" : "Clerk of the House"),
  };
}

export type MemberVoteInsert = { rollcallId: number; politicianId: string; position: string; isParty: string | null };

// The vr_member_votes cells for one roll call: identified + roster-mapped
// members only, one per politician, party-crossover flag over the full list.
export function planMemberVotes(
  rollcallId: number, rows: ActionRow[], memberMap: Record<string, string>,
): { rows: MemberVoteInsert[]; unmapped: number; unidentified: number } {
  const { memberVotes, unidentified } = memberVotesFromActions(rows);
  const flags = crossoverFlags(memberVotes);
  const byPid = new Map<string, MemberVoteInsert>();
  let unmapped = 0;
  for (const mv of memberVotes) {
    const pid = mv.bioguideId ? memberMap[mv.bioguideId] : null;
    if (!pid) { unmapped++; continue; }
    if (byPid.has(pid)) continue; // two bioguides folded onto one pid: the first listing wins
    byPid.set(pid, { rollcallId, politicianId: pid, position: mv.position, isParty: flags.get(mv) ?? null });
  }
  return { rows: [...byPid.values()], unmapped, unidentified };
}

// ── The run ──────────────────────────────────────────────────────────────────
export type DeriveRepo = {
  // Every federal measure's mapping rows (measure id, congress, number, status, reviewer).
  mappingRows(): Promise<MappingRow[]>;
  // Lane "new": roll calls on these bill keys with no vr_rollcalls row, newest first.
  newRolls(billKeys: string[], limit: number): Promise<RollRef[]>;
  // Lane "changed": roll calls on these bill keys WITH a vr_rollcalls row, after the cursor.
  changedRolls(billKeys: string[], cursor: DeriveCursor | null, limit: number): Promise<RollRef[]>;
  // Every pdx_vote_actions row of one roll call.
  rollRows(roll: RollRef): Promise<ActionRow[]>;
  // Insert the roll call unless it exists; either way return the stored row's id.
  ensureRollcall(row: RollcallInsert): Promise<{ id: number; created: boolean }>;
  // The vr_rollcalls id for a roll call, or null.
  rollcallId(roll: RollRef): Promise<number | null>;
  // Insert-only (ON CONFLICT DO NOTHING); returns the politician ids actually inserted.
  insertMemberVotes(rows: MemberVoteInsert[]): Promise<string[]>;
};

export type DeriveReport = {
  version: string;
  mappedMeasures: number;
  mappedBillKeys: number;
  ambiguousBillKeys: string[];
  newRolls: number;
  changedRolls: number;
  rollcallsCreated: number;
  memberVotesInserted: number;
  membersUnmapped: number;
  membersUnidentified: number;
  skipped: Array<{ roll: string; reason: string }>;
  affectedMembers: string[];
  cursorBefore: DeriveCursor | null;
  cursorAfter: DeriveCursor | null;
  stoppedEarly: boolean;
  errors: string[];
};

export const DEFAULT_ROLL_LIMIT = 60;

export async function runDerive(repo: DeriveRepo, opts: {
  memberMap: Record<string, string>;
  cursor?: DeriveCursor | null;
  limit?: number;               // roll calls per lane per run
  deadline?: number | null;     // epoch ms; stop taking roll calls past it
  now?: () => number;
  log?: (l: string) => void;
}): Promise<DeriveReport> {
  const now = opts.now || Date.now;
  const log = opts.log || (() => {});
  const limit = Math.min(Math.max(Number(opts.limit) || DEFAULT_ROLL_LIMIT, 1), 500);
  const expired = () => opts.deadline != null && now() >= opts.deadline;
  const report: DeriveReport = {
    version: DERIVE_VERSION, mappedMeasures: 0, mappedBillKeys: 0, ambiguousBillKeys: [],
    newRolls: 0, changedRolls: 0, rollcallsCreated: 0, memberVotesInserted: 0,
    membersUnmapped: 0, membersUnidentified: 0, skipped: [], affectedMembers: [],
    cursorBefore: opts.cursor || null, cursorAfter: opts.cursor || null, stoppedEarly: false, errors: [],
  };
  const affected = new Set<string>();

  const mapping = await repo.mappingRows();
  const { byKey, ambiguous } = mappedBillKeys(mapping);
  report.mappedMeasures = new Set([...byKey.values()]).size;
  report.mappedBillKeys = byKey.size;
  report.ambiguousBillKeys = ambiguous;
  if (!byKey.size && !ambiguous.length) { log("vr-derive: no measure has a human-set mapping — nothing to derive"); return report; }

  const fill = async (rcId: number, rows: ActionRow[]) => {
    const plan = planMemberVotes(rcId, rows, opts.memberMap);
    report.membersUnmapped += plan.unmapped;
    report.membersUnidentified += plan.unidentified;
    if (!plan.rows.length) return;
    const inserted = await repo.insertMemberVotes(plan.rows);
    report.memberVotesInserted += inserted.length;
    for (const pid of inserted) affected.add(pid);
  };
  const idOf = (r: RollRef) => rollIdentity(r.chamber, r.congress, r.session, r.rollNumber);

  // Lane "new" — a roll call the vr side does not have, on an unambiguous mapped measure.
  // Ambiguous keys are listed too, so the skip shows up in the report.
  const handled = new Set<string>();
  const fresh = await repo.newRolls([...byKey.keys(), ...ambiguous], limit);
  for (const r of fresh) {
    if (expired()) { report.stoppedEarly = true; break; }
    report.newRolls++;
    try {
      const measureId = byKey.get(r.billKey);
      if (!measureId) { report.skipped.push({ roll: idOf(r), reason: `bill key ${r.billKey} not uniquely mapped` }); continue; }
      const rows = await repo.rollRows(r);
      const rc = planRollcall(measureId, rows);
      if (!rc) { report.skipped.push({ roll: idOf(r), reason: "no vote rows or no source url" }); continue; }
      const { id, created } = await repo.ensureRollcall(rc);
      if (created) report.rollcallsCreated++;
      await fill(id, rows);
      handled.add(idOf(r));
      log(`vr-derive: ${idOf(r)} (${r.billKey} → measure ${measureId}) ${created ? "roll call created" : "roll call existed"}`);
    } catch (e: any) {
      report.errors.push(`new ${idOf(r)}: ${String(e?.message || e).slice(0, 200)}`);
    }
  }

  // Lane "changed" — missing cells on a roll call the vr side has. The cursor
  // only moves past a roll call that finished; an error stops the lane so the
  // same roll call is retried first next run.
  if (!expired()) {
    const changed = await repo.changedRolls([...byKey.keys(), ...ambiguous], opts.cursor || null, limit);
    for (const r of changed) {
      if (expired()) { report.stoppedEarly = true; break; }
      report.changedRolls++;
      try {
        // A roll call the new lane just wrote is complete; only the cursor moves.
        const rcId = handled.has(idOf(r)) ? null : await repo.rollcallId(r);
        if (rcId != null) await fill(rcId, await repo.rollRows(r));
        report.cursorAfter = { updatedAt: r.maxUpdated, chamber: r.chamber, congress: Number(r.congress), session: Number(r.session), rollNumber: Number(r.rollNumber) };
      } catch (e: any) {
        report.errors.push(`changed ${idOf(r)}: ${String(e?.message || e).slice(0, 200)}`);
        break;
      }
    }
  } else {
    report.stoppedEarly = true;
  }

  report.affectedMembers = [...affected].sort();
  log(`vr-derive: ${report.mappedBillKeys} mapped bill key(s); ${report.newRolls} new + ${report.changedRolls} changed roll call(s); ${report.rollcallsCreated} roll call(s) created, ${report.memberVotesInserted} member vote(s) inserted, ${report.membersUnmapped} unmapped, ${report.membersUnidentified} unidentified, ${report.errors.length} error(s)`);
  return report;
}

// ── Pack refresh queue ───────────────────────────────────────────────────────
// A member's offline pack is keyed by the MAPPING version, which a new member
// vote does not move — so without a rewrite the pack would keep serving the old
// record until its TTL. Members whose cells were inserted are queued; the cron
// writes as many as its budget allows and carries the rest to the next run.
export const PENDING_PACKS_MAX = 5000;
export function mergePending(prev: unknown, add: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of [...(Array.isArray(prev) ? prev : []), ...add]) {
    const s = String(p || "");
    if (s && !seen.has(s)) { seen.add(s); out.push(s); }
  }
  return out.slice(0, PENDING_PACKS_MAX);
}

export async function drainPacks(
  pending: string[],
  write: (pid: string) => Promise<unknown>,
  opts: { deadline?: number | null; now?: () => number; concurrency?: number } = {},
): Promise<{ written: number; remaining: string[]; errors: string[] }> {
  const now = opts.now || Date.now;
  const queue = [...pending];
  const remaining: string[] = [];
  const errors: string[] = [];
  let written = 0;
  const worker = async () => {
    for (;;) {
      const pid = queue.shift();
      if (pid === undefined) return;
      if (opts.deadline != null && now() >= opts.deadline) { remaining.push(pid); continue; }
      try { await write(pid); written++; }
      catch (e: any) { errors.push(`pack ${pid}: ${String(e?.message || e).slice(0, 160)}`); remaining.push(pid); }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, opts.concurrency || 6) }, worker));
  return { written, remaining, errors };
}
