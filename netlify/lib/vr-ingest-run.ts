// ─────────────────────────────────────────────────────────────────────────────
// Voting Record — one scheduled ingest run (cursor load → ingest → save → summary)
// ─────────────────────────────────────────────────────────────────────────────
// The body of vr-ingest-cron, kept here with its dependencies injected so the
// test can run the cron twice against an in-memory store and check that the
// second run continues where the first stopped.
//
// Order matters for resumability: the cursor is saved right after EACH chamber,
// so even if the platform stops the function later (reconcile, a slow pack
// write), the work already done is never redone.

import {
  BACKFILL_HISTORY_KEY,
  BACKFILL_STATE_KEY,
  BACKFILL_SUMMARY_KEY,
  INGEST_STATE_KEY,
  RUN_HISTORY_KEY,
  RUN_HISTORY_MAX,
  RUN_SUMMARY_KEY,
  chamberStateFor,
  emptyState,
  type ChamberState,
  type IngestState,
  type RollKey,
} from "./vr-ingest-cursor.js";
import type { IncrementalReport } from "./vr-ingest.js";

export type SummaryStore = {
  get(key: string, opts: { type: "json" }): Promise<any>;
  setJSON(key: string, value: unknown): Promise<unknown>;
};

export type CronDeps = {
  store: SummaryStore | null;
  ingest: (
    opts: { congress: number; chamber: string; limit: number; state: ChamberState | null; deadline?: number | null; applyIssueSeed?: boolean },
  ) => Promise<{ report: IncrementalReport; state: ChamberState | null }>;
  reconcile: () => Promise<any>;
  // Optional: repair House roll calls stored without their bill (repairNumberlessHouseVotes).
  // Runs only while the ingest budget has headroom, with its own deadline.
  repair?: (deadline: number) => Promise<any>;
  hasKey: boolean;
  congress: number;
  limit: number;
  budgetMs: number;
  now?: () => number;
  log?: (l: string) => void;
};

// Leave the Senate a few seconds of the budget, and only start reconcile while
// there is still headroom under the platform's 30 s limit.
const SENATE_RESERVE_MS = 3000;
const RECONCILE_GRACE_MS = 5000;
const REPAIR_MIN_HEADROOM_MS = 3000;
const REPAIR_EXTRA_MS = 2000;

export type ChamberSummary = Record<string, unknown>;

export function compactReport(r: IncrementalReport): ChamberSummary {
  return {
    mode: r.mode,
    configured: r.configured,
    listed: r.listed,
    batchSize: r.batchSize,
    retrying: r.retrying,
    processed: (r.rollsDone || []).length,
    failed: (r.rollsFailed || []).length,
    membersMissing: r.membersMissing,
    backlog: r.backlog,
    cursorBefore: r.cursorBefore,
    cursorAfter: r.cursorAfter,
    newestListed: r.newestListed,
    caughtUp: !!(r.cursorAfter && r.newestListed && r.cursorAfter.session === r.newestListed.session && r.cursorAfter.roll === r.newestListed.roll),
    retryPending: r.retryPending,
    gaveUp: r.gaveUp.length,
    measuresUpserted: r.measuresUpserted,
    measuresChanged: r.measuresChanged ?? 0,
    rollcallsUpserted: r.rollcallsUpserted,
    rollcallsChanged: r.rollcallsChanged ?? 0,
    memberVotesUpserted: r.memberVotesUpserted,
    memberVotesChanged: r.memberVotesChanged ?? 0,
    membersUnmapped: r.membersUnmapped,
    actionsUpserted: r.actionsUpserted,
    issuesProposed: r.issuesProposed,
    issuesAutoApproved: r.issuesAutoApproved,
    issuesQueuedForReview: r.issuesQueuedForReview,
    packsWritten: r.packsWritten,
    packsDeferred: r.packsDeferred ?? 0,
    stoppedEarly: !!r.stoppedEarly,
    durationMs: r.durationMs,
    errors: r.errors.slice(0, 10),
  };
}

export async function runCron(deps: CronDeps) {
  const now = deps.now || Date.now;
  const log = deps.log || ((l: string) => console.log(l));
  const started = now();
  const deadline = started + Math.max(1000, deps.budgetMs || 20000);

  // Load the cursor. An unreadable store is NOT the same as an empty one: running
  // on an empty state and saving it would overwrite a good cursor with a
  // bootstrap one and skip the backlog. So: run, but do not save state.
  let state: IngestState = emptyState();
  let stateReadable = !!deps.store;
  if (deps.store) {
    try {
      const got = await deps.store.get(INGEST_STATE_KEY, { type: "json" });
      if (got && typeof got === "object" && got.chambers) state = { version: 1, chambers: { ...got.chambers } };
    } catch (e: any) {
      stateReadable = false;
      log(`vr-ingest-cron: ingest-state unreadable — running without saving the cursor (${e?.message || e})`);
    }
  }
  let stateSaved = false;
  const saveState = async () => {
    if (!deps.store || !stateReadable) return;
    try { await deps.store.setJSON(INGEST_STATE_KEY, state); stateSaved = true; }
    catch (e: any) { log(`vr-ingest-cron: could not save ingest-state (${e?.message || e})`); }
  };

  const chambers: Record<string, ChamberSummary> = {};
  if (!deps.hasKey) {
    log("vr-ingest-cron: CONGRESS_GOV_API_KEY not set — ingest skipped; reconciling only.");
  } else {
    let seedApplied = false;
    for (const chamber of ["house", "senate"]) {
      try {
        const { report, state: next } = await deps.ingest({
          congress: deps.congress,
          chamber,
          limit: deps.limit,
          state: chamberStateFor(state, chamber, deps.congress),
          deadline: chamber === "house" ? deadline - SENATE_RESERVE_MS : deadline,
          // The curated identity/issue seed is global; apply it once per run.
          applyIssueSeed: !seedApplied,
        });
        if (report.mode !== "none") seedApplied = true;
        if (next) state.chambers[chamber] = next;
        chambers[chamber] = compactReport(report);
      } catch (e: any) {
        chambers[chamber] = { error: e?.message || String(e) };
      }
      await saveState();
    }
  }

  let repair: any;
  if (deps.repair) {
    if (now() < deadline - REPAIR_MIN_HEADROOM_MS) {
      try { repair = await deps.repair(deadline + REPAIR_EXTRA_MS); }
      catch (e: any) { repair = { error: e?.message || String(e) }; }
    } else repair = { skipped: "time budget reached — next run repairs" };
  }

  let reconcile: any;
  if (now() < deadline + RECONCILE_GRACE_MS) reconcile = await deps.reconcile();
  else reconcile = { skipped: "time budget reached — next run reconciles" };

  const finished = now();
  const summary = {
    ranAt: new Date(started).toISOString(),
    finishedAt: new Date(finished).toISOString(),
    durationMs: finished - started,
    congress: deps.congress,
    limit: deps.limit,
    budgetMs: deps.budgetMs,
    configured: deps.hasKey,
    stateSaved,
    chambers,
    ...(repair !== undefined ? { repair } : {}),
    reconcile,
  };
  if (deps.store) {
    try {
      await deps.store.setJSON(RUN_SUMMARY_KEY, summary);
      let history: any[] = [];
      try {
        const h = await deps.store.get(RUN_HISTORY_KEY, { type: "json" });
        if (Array.isArray(h)) history = h;
      } catch { /* start a fresh history */ }
      await deps.store.setJSON(RUN_HISTORY_KEY, [summary, ...history].slice(0, RUN_HISTORY_MAX));
    } catch (e: any) {
      log(`vr-ingest-cron: could not save run summary (${e?.message || e})`);
    }
  }
  return summary;
}

// ─────────────────────────────────────────────────────────────────────────────
// BACKFILL — walk older roll calls the daily cron will never reach
// ─────────────────────────────────────────────────────────────────────────────
// The daily cron bootstraps on the newest roll calls and only moves forward, so
// everything before its first window (the 118th Congress, the start of the 119th)
// is never ingested. runBackfill walks those, per target (congress + chamber), in
// order and oldest first by (session, roll number), with the SAME cursor, retry
// and time-budget machinery as the daily run — but:
//   • its cursor lives under its own key (vr-config / backfill-state), so the daily
//     cursor is never read for planning and never written;
//   • the load is insert-only: missing measures, roll calls and member votes are
//     created; nothing that exists is updated;
//   • roll calls already stored with member votes are skipped without a fetch;
//   • for the Congress the daily cron is on, it stops at the daily cursor
//     (inclusive) — everything after that is the daily cron's job.
// Targets are taken one at a time: the next target starts only once the current
// one has nothing left, so progress is always "everything before the position".
//
// Off by default: the scheduled function needs VR_BACKFILL_ENABLED=1, and the
// bearer-gated POST /api/vr-ingest/backfill runs one pass on demand.

export type BackfillTarget = { congress: number; chamber: "house" | "senate" };
export const DEFAULT_BACKFILL_TARGETS = "118:house,118:senate,119:house,119:senate";

// ── WHICH CONGRESS IS IN SESSION ────────────────────────────────────────────
// A new Congress starts at noon Eastern on Jan. 3 of an odd year (Jan. 3,
// 2027 → the 120th). Noon EST is 17:00 UTC, so a moment before 17:00 UTC on
// Jan. 3 still belongs to the outgoing Congress. Same rule as
// vote-actions-core.ts congressForDate(), to the hour.
export function currentCongress(now: Date = new Date()): number {
  const y = now.getUTCFullYear();
  const beforeStart = now.getUTCMonth() === 0 &&
    (now.getUTCDate() < 3 || (now.getUTCDate() === 3 && now.getUTCHours() < 17));
  const yy = beforeStart ? y - 1 : y;
  return Math.floor((yy - 1789) / 2) + 1;
}
// The Congress the scheduled jobs pull: VR_INGEST_CONGRESS when it is set to a
// Congress number, else the one in session. This used to default to a fixed
// 119, which would have kept the daily ingest on the 119th after Jan. 3, 2027.
export function ingestCongress(envValue: string | null | undefined, now: Date = new Date()): number {
  const n = Number(String(envValue ?? "").trim());
  return Number.isInteger(n) && n >= 80 && n <= 200 ? n : currentCongress(now);
}
// The default backfill targets: both chambers from the 118th through the
// Congress in session. Until Jan. 3, 2027 that is exactly
// DEFAULT_BACKFILL_TARGETS; after it the 120th is added (insert-only, like
// every target), so the tail of a finished Congress is never left behind.
export function defaultBackfillTargets(now: Date = new Date()): string {
  const out: string[] = [];
  for (let c = 118; c <= Math.max(119, currentCongress(now)); c++) out.push(`${c}:house`, `${c}:senate`);
  return out.join(",");
}
export const targetId = (t: BackfillTarget) => `${t.congress}:${t.chamber}`;

// "118:house,118:senate,119:house" → targets, de-duplicated, ordered oldest
// Congress first (House before Senate within a Congress).
export function parseBackfillTargets(spec: string | null | undefined, now: Date = new Date()): BackfillTarget[] {
  const out = new Map<string, BackfillTarget>();
  for (const part of String(spec || defaultBackfillTargets(now)).split(",")) {
    const m = part.trim().toLowerCase().match(/^(\d{2,3})\s*:\s*(house|senate)$/);
    if (!m) continue;
    const t: BackfillTarget = { congress: Number(m[1]), chamber: m[2] as "house" | "senate" };
    out.set(targetId(t), t);
  }
  return [...out.values()].sort((a, b) => a.congress - b.congress || (a.chamber === b.chamber ? 0 : a.chamber === "house" ? -1 : 1));
}

export type TargetProgress = {
  complete: boolean;
  processedTotal: number;
  rollcallsInserted: number;
  memberVotesInserted: number;
  remaining: number | null;
  alreadyPresent: number | null;
  ceiling: RollKey | null;
  runs: number;
  lastRunAt: string | null;
  lastError: string | null;
};
export type BackfillState = {
  version: 1;
  chambers: Record<string, ChamberState>; // keyed by targetId
  progress: Record<string, TargetProgress>;
};

export type BackfillDeps = {
  store: SummaryStore | null;
  ingest: (opts: {
    congress: number; chamber: string; limit: number; state: ChamberState | null;
    deadline?: number | null; applyIssueSeed?: boolean; backfill: { ceiling: RollKey | null };
  }) => Promise<{ report: IncrementalReport; state: ChamberState | null }>;
  hasKey: boolean;
  targets: BackfillTarget[];
  limit: number;
  budgetMs: number;
  trigger: "cron" | "endpoint" | "test";
  reset?: boolean;
  now?: () => number;
  log?: (l: string) => void;
};

// Don't start a target with less than this left; it could not list and load anything.
const BACKFILL_MIN_START_MS = 4000;

const emptyProgress = (): TargetProgress => ({
  complete: false, processedTotal: 0, rollcallsInserted: 0, memberVotesInserted: 0,
  remaining: null, alreadyPresent: null, ceiling: null, runs: 0, lastRunAt: null, lastError: null,
});

export async function runBackfill(deps: BackfillDeps) {
  const now = deps.now || Date.now;
  const log = deps.log || ((l: string) => console.log(l));
  const started = now();
  const deadline = started + Math.max(1000, deps.budgetMs || 20000);

  // Same rule as the daily run: an unreadable state is not an empty one — run, but
  // never save over it (that would restart the walk from the oldest roll call).
  let state: BackfillState = { version: 1, chambers: {}, progress: {} };
  let stateReadable = !!deps.store;
  let daily: IngestState = emptyState();
  if (deps.store) {
    try {
      const got = deps.reset ? null : await deps.store.get(BACKFILL_STATE_KEY, { type: "json" });
      if (got && typeof got === "object") {
        state = { version: 1, chambers: { ...(got.chambers || {}) }, progress: { ...(got.progress || {}) } };
      }
    } catch (e: any) {
      stateReadable = false;
      log(`vr-ingest-backfill: backfill-state unreadable — running without saving progress (${e?.message || e})`);
    }
    try {
      const d = await deps.store.get(INGEST_STATE_KEY, { type: "json" });
      if (d && typeof d === "object" && d.chambers) daily = { version: 1, chambers: { ...d.chambers } };
    } catch { /* no ceiling: insert-only makes overlap with the daily window harmless */ }
  }
  let stateSaved = false;
  const saveState = async () => {
    if (!deps.store || !stateReadable) return;
    try { await deps.store.setJSON(BACKFILL_STATE_KEY, state); stateSaved = true; }
    catch (e: any) { log(`vr-ingest-backfill: could not save backfill-state (${e?.message || e})`); }
  };

  const runs: Record<string, ChamberSummary> = {};
  let processed = 0, rollcallsInserted = 0, memberVotesInserted = 0;
  for (const t of deps.targets) {
    const id = targetId(t);
    const prog: TargetProgress = { ...emptyProgress(), ...(state.progress[id] || {}) };
    if (prog.complete) continue;
    if (deadline - now() < BACKFILL_MIN_START_MS) break;
    if (t.chamber === "house" && !deps.hasKey) {
      runs[id] = { skipped: "CONGRESS_GOV_API_KEY not set" };
      continue; // a Senate target can still make progress without the key
    }
    // Daily cursor for this Congress = where the daily cron took over.
    const dailyCursor = chamberStateFor(daily, t.chamber, t.congress)?.cursor || null;
    const ceiling = dailyCursor ? { session: dailyCursor.session, roll: dailyCursor.roll } : null;
    let ran = false;
    try {
      const { report, state: next } = await deps.ingest({
        congress: t.congress, chamber: t.chamber, limit: deps.limit,
        state: chamberStateFor(state as unknown as IngestState, id, t.congress),
        deadline, applyIssueSeed: false, backfill: { ceiling },
      });
      ran = true;
      if (next) state.chambers[id] = next;
      const done = (report.rollsDone || []).length;
      processed += done;
      rollcallsInserted += report.rollcallsInserted || 0;
      memberVotesInserted += report.memberVotesInserted || 0;
      prog.processedTotal += done;
      prog.rollcallsInserted += report.rollcallsInserted || 0;
      prog.memberVotesInserted += report.memberVotesInserted || 0;
      prog.remaining = report.remaining ?? prog.remaining;
      prog.alreadyPresent = report.alreadyPresent ?? prog.alreadyPresent;
      prog.ceiling = ceiling;
      prog.lastError = report.errors[0] || null;
      // Done when the plan had nothing left ahead of the cursor and no roll call is
      // waiting on a positions retry. (A failed list returns no `remaining`.)
      prog.complete = report.remaining === 0 && (next?.retry.length || 0) === 0;
      runs[id] = {
        ...compactReport(report),
        remaining: report.remaining ?? null,
        alreadyPresent: report.alreadyPresent ?? null,
        rollcallsInserted: report.rollcallsInserted || 0,
        memberVotesInserted: report.memberVotesInserted || 0,
        ceiling,
      };
    } catch (e: any) {
      prog.lastError = e?.message || String(e);
      runs[id] = { error: prog.lastError };
    }
    prog.runs++;
    prog.lastRunAt = new Date(now()).toISOString();
    state.progress[id] = prog;
    await saveState();
    // Strict order: never start the next target while this one has work left.
    if (!ran || !prog.complete) break;
  }

  const targets = deps.targets.map((t) => {
    const id = targetId(t);
    const p = state.progress[id] || emptyProgress();
    const c = state.chambers[id]?.cursor;
    return {
      target: id, complete: p.complete, cursor: c ? { session: c.session, roll: c.roll } : null,
      processedTotal: p.processedTotal, rollcallsInserted: p.rollcallsInserted, memberVotesInserted: p.memberVotesInserted,
      remaining: p.remaining, alreadyPresent: p.alreadyPresent, retryPending: state.chambers[id]?.retry?.length || 0,
      ceiling: p.ceiling, runs: p.runs, lastRunAt: p.lastRunAt, lastError: p.lastError,
    };
  });
  const current = targets.find((t) => !t.complete) || null;
  const finished = now();
  const summary = {
    kind: "backfill",
    ranAt: new Date(started).toISOString(),
    finishedAt: new Date(finished).toISOString(),
    durationMs: finished - started,
    trigger: deps.trigger,
    reset: !!deps.reset,
    configured: deps.hasKey,
    limit: deps.limit,
    budgetMs: deps.budgetMs,
    stateSaved,
    // This run.
    processed,
    rollcallsInserted,
    memberVotesInserted,
    // Overall.
    processedTotal: targets.reduce((n, t) => n + t.processedTotal, 0),
    remaining: current ? current.remaining : 0,
    position: current ? { target: current.target, cursor: current.cursor, remaining: current.remaining } : null,
    done: !current,
    targets,
    runs,
  };
  if (deps.store) {
    try {
      await deps.store.setJSON(BACKFILL_SUMMARY_KEY, summary);
      let history: any[] = [];
      try {
        const h = await deps.store.get(BACKFILL_HISTORY_KEY, { type: "json" });
        if (Array.isArray(h)) history = h;
      } catch { /* start a fresh history */ }
      await deps.store.setJSON(BACKFILL_HISTORY_KEY, [summary, ...history].slice(0, RUN_HISTORY_MAX));
    } catch (e: any) {
      log(`vr-ingest-backfill: could not save run summary (${e?.message || e})`);
    }
  }
  return summary;
}
