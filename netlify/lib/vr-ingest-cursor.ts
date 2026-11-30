// ─────────────────────────────────────────────────────────────────────────────
// Voting Record — incremental ingest cursor (pure)
// ─────────────────────────────────────────────────────────────────────────────
// The scheduled ingest used to ask Congress.gov for "40 roll calls" with no
// order and no memory, so every day it re-read the same arbitrary slice and never
// reached a new vote. This module is the memory: a per-chamber CURSOR (the last
// roll call fully handled, ordered by session then roll number — roll numbers are
// monotonic within a session, which a vote date is not guaranteed to be) plus a
// short RETRY list for roll calls that were recorded before their member
// positions were available.
//
//   • First run (no cursor): take the newest `limit` roll calls, oldest first.
//   • Every later run: retries first, then everything after the cursor, oldest
//     first, capped at `limit`. Whatever does not fit is the BACKLOG, and the next
//     run starts there — so a run that stops on its time budget loses nothing.
//   • The cursor only ever moves forward, and only past roll calls that were
//     actually handled. Because the batch is processed in ascending order, the
//     handled set is always a prefix of the new work.
//
// State lives in Blobs (vr-config / ingest-state) — no table, no schema change.
// No database, Blobs or network import here, so the tests run it directly.

export type RollKey = { session: number; roll: number };
export type RetryEntry = RollKey & { attempts: number; reason: string };
export type ChamberCursor = RollKey & { voteDate?: string | null };
export type ChamberState = {
  congress: number;
  cursor: ChamberCursor | null;
  retry: RetryEntry[];
  updatedAt?: string;
};
export type IngestState = { version: 1; chambers: Record<string, ChamberState> };

export const INGEST_STATE_STORE = "vr-config";
export const INGEST_STATE_KEY = "ingest-state";
export const RUN_SUMMARY_KEY = "ingest-runs/latest";
export const RUN_HISTORY_KEY = "ingest-runs/history";
export const RUN_HISTORY_MAX = 30;
// The backfill (netlify/lib/vr-ingest-run.ts runBackfill) keeps its own cursor and
// summary under separate keys in the same store, so it never moves the daily
// incremental cursor above.
export const BACKFILL_STATE_KEY = "backfill-state";
export const BACKFILL_SUMMARY_KEY = "backfill-runs/latest";
export const BACKFILL_HISTORY_KEY = "backfill-runs/history";
// A roll call whose member positions are still missing is retried this many times
// (one per run) before the ingest stops waiting for them; reconcile still fills
// them from pdx_vote_actions later.
export const MAX_RETRY_ATTEMPTS = 3;
export const MAX_RETRY_ENTRIES = 100;

export const rollId = (k: RollKey) => `${k.session}:${k.roll}`;
export const cmpRoll = (a: RollKey, b: RollKey) => a.session - b.session || a.roll - b.roll;

// The (session, roll) of a Congress.gov list row or a normalized RawVote.
export function rollKeyOf(row: any): RollKey | null {
  if (!row) return null;
  const session = Number(row.sessionNumber ?? row.session);
  const roll = Number(row.rollCallNumber ?? row.rollNumber ?? row.roll ?? row.number);
  if (!Number.isInteger(session) || !Number.isInteger(roll) || session < 1 || roll < 1) return null;
  return { session, roll };
}

export function emptyState(): IngestState {
  return { version: 1, chambers: {} };
}

// Accepts whatever came back from Blobs (null, an older shape, garbage) and returns
// a usable state. A cursor for a different Congress is discarded.
export function chamberStateFor(state: IngestState | null | undefined, chamber: string, congress: number): ChamberState | null {
  const c = state && typeof state === "object" ? state.chambers?.[chamber] : null;
  if (!c || c.congress !== congress) return null;
  const cursor = c.cursor && rollKeyOf(c.cursor) ? { ...rollKeyOf(c.cursor)!, voteDate: c.cursor.voteDate ?? null } : null;
  const retry = Array.isArray(c.retry)
    ? c.retry.filter((r) => rollKeyOf(r)).map((r) => ({ ...rollKeyOf(r)!, attempts: Number(r.attempts) || 0, reason: String(r.reason || "") }))
    : [];
  return { congress, cursor, retry, updatedAt: c.updatedAt };
}

export type Plan<T> = {
  mode: "bootstrap" | "resume";
  batch: T[];          // what to process this run, ascending
  retrying: number;    // of the batch, how many are retries
  backlog: number;     // eligible work left for later runs
  newest: RollKey | null; // newest roll call the source listed
};

export function planBatch<T>(
  items: T[],
  keyOf: (t: T) => RollKey | null,
  state: ChamberState | null,
  // fromOldest: with no cursor yet, start at the OLDEST roll call instead of the
  // newest `limit` (the backfill walks history; the daily ingest never sets this).
  opts: { limit: number; fromOldest?: boolean }
): Plan<T> {
  const limit = Math.max(1, Math.floor(opts.limit || 1));
  // One entry per roll call (a source can list the same one twice), ascending.
  const byId = new Map<string, { key: RollKey; item: T }>();
  for (const item of items) {
    const key = keyOf(item);
    if (key) byId.set(rollId(key), { key, item });
  }
  const sorted = [...byId.values()].sort((a, b) => cmpRoll(a.key, b.key));
  const newest = sorted.length ? sorted[sorted.length - 1].key : null;

  if (!state?.cursor && !opts.fromOldest) {
    const window = sorted.slice(-limit);
    return { mode: "bootstrap", batch: window.map((e) => e.item), retrying: 0, backlog: 0, newest };
  }
  const cursor = state?.cursor ?? null;
  const retryIds = new Set((state?.retry || []).filter((r) => r.attempts < MAX_RETRY_ATTEMPTS).map(rollId));
  const retries = cursor ? sorted.filter((e) => retryIds.has(rollId(e.key)) && cmpRoll(e.key, cursor) <= 0) : [];
  const fresh = cursor ? sorted.filter((e) => cmpRoll(e.key, cursor) > 0) : sorted;
  const eligible = [...retries, ...fresh];
  const batch = eligible.slice(0, limit);
  return {
    mode: "resume",
    batch: batch.map((e) => e.item),
    retrying: Math.min(retries.length, batch.length),
    backlog: eligible.length - batch.length,
    newest,
  };
}

// The run's outcome per roll call: `done` were recorded completely; `incomplete`
// were recorded (or attempted) but should be looked at again — no member
// positions yet, or an error. Anything in the batch that is in neither list was
// not reached (time budget) and stays ahead of the cursor.
export type BatchOutcome = {
  done: Array<RollKey & { voteDate?: string | null }>;
  incomplete: Array<RollKey & { reason: string; voteDate?: string | null }>;
};

export function advanceState(
  prev: ChamberState | null,
  congress: number,
  outcome: BatchOutcome,
  now: Date = new Date()
): { state: ChamberState; gaveUp: RetryEntry[] } {
  let cursor: ChamberCursor | null = prev?.cursor ? { ...prev.cursor } : null;
  for (const k of [...outcome.done, ...outcome.incomplete]) {
    if (!cursor || cmpRoll(k, cursor) > 0) cursor = { session: k.session, roll: k.roll, voteDate: k.voteDate ?? null };
  }
  const retry = new Map<string, RetryEntry>();
  for (const r of prev?.retry || []) retry.set(rollId(r), { ...r });
  for (const k of outcome.done) retry.delete(rollId(k));
  for (const k of outcome.incomplete) {
    const was = retry.get(rollId(k));
    retry.set(rollId(k), { session: k.session, roll: k.roll, attempts: (was?.attempts || 0) + 1, reason: k.reason });
  }
  const gaveUp: RetryEntry[] = [];
  const kept: RetryEntry[] = [];
  for (const r of retry.values()) (r.attempts >= MAX_RETRY_ATTEMPTS ? gaveUp : kept).push(r);
  kept.sort(cmpRoll);
  return {
    state: { congress, cursor, retry: kept.slice(-MAX_RETRY_ENTRIES), updatedAt: now.toISOString() },
    gaveUp,
  };
}

// A deadline-aware clock: `left()` is the ms remaining, `expired(reserve)` is true
// once fewer than `reserve` ms remain.
export function budget(deadline: number | null | undefined, now: () => number = Date.now) {
  return {
    deadline: deadline ?? null,
    left: () => (deadline == null ? Infinity : deadline - now()),
    expired: (reserveMs = 0) => deadline != null && deadline - now() <= reserveMs,
  };
}

// fetch with a hard timeout. A hung upstream used to hold the whole run until the
// platform killed it — and a killed run saves no progress. Now each request gives
// up on its own and the run carries on (or stops cleanly at its budget).
export function fetchWithTimeout(fetchImpl: typeof fetch, timeoutMs: number): typeof fetch {
  return (async (input: any, init: any = {}) => {
    // An explicit (ref'd) timer rather than AbortSignal.timeout(), whose timer is
    // unref'd and so never fires if the hung request is the only pending work.
    const ctrl = new AbortController();
    const timer = setTimeout(
      () => ctrl.abort(Object.assign(new Error(`request timed out after ${timeoutMs} ms`), { name: "TimeoutError" })),
      Math.max(1, timeoutMs)
    );
    const signal = init.signal ? AbortSignal.any([init.signal, ctrl.signal]) : ctrl.signal;
    try {
      return await fetchImpl(input, { ...init, signal });
    } finally {
      clearTimeout(timer);
    }
  }) as typeof fetch;
}
