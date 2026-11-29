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
  INGEST_STATE_KEY,
  RUN_HISTORY_KEY,
  RUN_HISTORY_MAX,
  RUN_SUMMARY_KEY,
  chamberStateFor,
  emptyState,
  type ChamberState,
  type IngestState,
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
