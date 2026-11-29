// ─────────────────────────────────────────────────────────────────────────────
// Voting Record — scheduled ingest cron · Phase 7
// ─────────────────────────────────────────────────────────────────────────────
// Runs on a schedule and pulls the latest roll calls from Congress.gov into the
// vr_* tables — including each affected measure's legislative-action timeline
// (vr_measure_actions) — then refreshes the affected members' offline packs. It lives
// entirely OFF the read path: the UI serves the curated seed regardless, and this
// job simply layers more records on over time.
//
// SAFE BY DEFAULT: with no CONGRESS_GOV_API_KEY set it is a clean no-op (logs and
// returns), exactly like pdx-digest-cron when no mail provider is configured — so
// the deploy is green and no secret is ever hard-coded. Configure these to enable:
//   CONGRESS_GOV_API_KEY   — a Congress.gov API key (https://api.congress.gov)
//   VR_INGEST_CONGRESS     — optional; which Congress to pull (default 119)
//   VR_RECONCILE_LIMIT     — optional; roll calls reconciled per run (default 200)
//   VR_RECONCILE_DISABLED=1 — skip the reconcile step
//
// INCREMENTAL, NOT A SLICE. The Congress.gov vote list has no documented order, so
// the old "40 roll calls per chamber" re-read the same arbitrary 40 every day and
// never reached a new vote. Each chamber now keeps a CURSOR in Blobs
// (vr-config / ingest-state): the first run takes the newest VR_INGEST_LIMIT roll
// calls; every later run takes what is after the cursor (plus a few retries for
// roll calls whose member positions had not posted yet), oldest first. See
// netlify/lib/vr-ingest-cursor.ts.
//
// TIME BUDGET. Scheduled functions are stopped at 30 s, and a killed run saves no
// progress. Every request has a timeout (VR_INGEST_FETCH_TIMEOUT_MS, default
// 8000) and the run has a budget (VR_INGEST_BUDGET_MS, default 20000): when it
// runs out the ingest stops taking roll calls, saves the cursor past what it
// finished, and the next run resumes from there.
//
// RUN SUMMARY. Each run writes vr-config / ingest-runs/latest (and appends to
// ingest-runs/history, last 30): cursor before/after, backlog, what changed, what
// was deferred, errors. GET /api/vr-ingest/status returns it (bearer-gated).
//
// Also configurable:
//   VR_INGEST_LIMIT        — roll calls per chamber per run (default 40)
//   VR_AUTO_APPROVE=1      — let confident issue proposals auto-approve (default
//                            off: they wait for a human, labelled as automatic)
//
// RECONCILE (no key needed). After the ingest, vr_member_votes rows that
// disagree with pdx_vote_actions (the vote-actions cron's table, the source
// of truth for how a member voted) are corrected to match it, and the affected
// members' packs are refreshed. Cells with an approved correction overlay are
// left alone. See netlify/lib/vr-vote-source.ts.

import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { runIncrementalIngest } from "../lib/vr-ingest.js";
import { reconcileAndRefresh } from "../lib/vr-reconcile.js";
import { runCron, type CronDeps } from "../lib/vr-ingest-run.js";

async function reconcile(): Promise<any> {
  if (process.env.VR_RECONCILE_DISABLED === "1") return { skipped: "VR_RECONCILE_DISABLED=1" };
  try {
    const r = await reconcileAndRefresh({ limit: Number(process.env.VR_RECONCILE_LIMIT || 200) });
    return { rollcalls: r.rollcalls, compared: r.compared, updated: r.updated, protectedByCorrection: r.protectedByCorrection, packsWritten: r.packsWritten, skipped: r.skipped, errors: r.errors.slice(0, 10) };
  } catch (e: any) {
    return { error: e?.message || String(e) };
  }
}

export default async (): Promise<Response> => {
  let store: CronDeps["store"] = null;
  try { store = getStore("vr-config") as unknown as CronDeps["store"]; }
  catch (e: any) { console.warn("vr-ingest-cron: vr-config store unavailable — cursor cannot be saved", e?.message || e); }

  const summary = await runCron({
    store,
    ingest: runIncrementalIngest,
    reconcile,
    hasKey: !!process.env.CONGRESS_GOV_API_KEY,
    congress: Number(process.env.VR_INGEST_CONGRESS || 119),
    limit: Number(process.env.VR_INGEST_LIMIT || 40),
    budgetMs: Number(process.env.VR_INGEST_BUDGET_MS || 20000),
  });
  console.log("vr-ingest-cron:", JSON.stringify(summary));
  return new Response(JSON.stringify(summary), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
};

// Daily at 07:00 UTC — after the previous day's roll calls have posted.
export const config: Config = {
  schedule: "0 7 * * *",
};
