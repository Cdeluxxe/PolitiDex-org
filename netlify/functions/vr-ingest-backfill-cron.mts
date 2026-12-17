// ─────────────────────────────────────────────────────────────────────────────
// Voting Record — roll-call BACKFILL (scheduled, OFF by default)
// ─────────────────────────────────────────────────────────────────────────────
// vr-ingest-cron starts from the newest roll calls and only moves forward, so
// older roll calls (the 118th Congress, the start of the 119th) are never
// ingested by it. This job walks them oldest first, by session + roll number,
// using the same cursor / retry / time-budget logic, and only INSERTS what is
// missing — it never updates an existing measure, roll call or member vote. See
// runBackfill in netlify/lib/vr-ingest-run.ts.
//
// Does nothing unless VR_BACKFILL_ENABLED=1. Once every target is complete each
// tick is a cheap no-op; unset the flag at that point. Also configurable:
//   VR_BACKFILL_TARGETS  — default: both chambers from the 118th through the
//                          Congress in session (118 and 119 until Jan. 3, 2027;
//                          then 120 too). See defaultBackfillTargets().
//   VR_BACKFILL_LIMIT    — roll calls per run (default 40)
//   VR_INGEST_BUDGET_MS / VR_INGEST_FETCH_TIMEOUT_MS — shared with the daily cron
//
// Progress: vr-config / backfill-state (cursor per target) and
// backfill-runs/latest + backfill-runs/history (processed, remaining, position).
// GET /api/vr-ingest/status returns them; POST /api/vr-ingest/backfill runs one
// pass on demand without the flag.

import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { runIncrementalIngest } from "../lib/vr-ingest.js";
import { parseBackfillTargets, runBackfill, type BackfillDeps } from "../lib/vr-ingest-run.js";

export default async (): Promise<Response> => {
  if (process.env.VR_BACKFILL_ENABLED !== "1") {
    return new Response(JSON.stringify({ skipped: "VR_BACKFILL_ENABLED is not 1" }), { status: 200, headers: { "content-type": "application/json" } });
  }
  let store: BackfillDeps["store"] = null;
  try { store = getStore("vr-config") as unknown as BackfillDeps["store"]; }
  catch (e: any) { console.warn("vr-ingest-backfill: vr-config store unavailable — progress cannot be saved", e?.message || e); }

  const summary = await runBackfill({
    store,
    ingest: runIncrementalIngest,
    hasKey: !!process.env.CONGRESS_GOV_API_KEY,
    targets: parseBackfillTargets(process.env.VR_BACKFILL_TARGETS),
    limit: Number(process.env.VR_BACKFILL_LIMIT || 40),
    budgetMs: Number(process.env.VR_INGEST_BUDGET_MS || 20000),
    trigger: "cron",
  });
  console.log("vr-ingest-backfill:", JSON.stringify({ processed: summary.processed, remaining: summary.remaining, position: summary.position, done: summary.done }));
  return new Response(JSON.stringify(summary), { status: 200, headers: { "content-type": "application/json" } });
};

// Hourly at :43, skipping 05:00–06:59 UTC (the nightly Congress.gov pulls) and
// clear of the daily 07:39 run. A no-op unless enabled (was every 15 minutes).
export const config: Config = {
  schedule: "43 0-4,7-23 * * *",
};
