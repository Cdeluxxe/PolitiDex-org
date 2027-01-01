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
//   VR_INGEST_CONGRESS     — optional; which Congress to pull (default: the one
//                            in session, so Jan. 3, 2027 moves it to the 120th
//                            by itself; see ingestCongress in vr-ingest-run.ts)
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
//   VR_AUTO_APPROVE=0      — turn automatic approval off (default ON: a proposal
//                            at or above VR_AUTO_APPROVE_MIN_CONFIDENCE, default
//                            70, is approved as 'auto'; below it waits for a human)
//
// RECONCILE (no key needed). After the ingest, vr_member_votes rows that
// disagree with pdx_vote_actions (the vote-actions cron's table, the source
// of truth for how a member voted) are corrected to match it, and the affected
// members' packs are refreshed. Cells with an approved correction overlay are
// left alone. See netlify/lib/vr-vote-source.ts.
//
// HEALTH. After each run (or when it throws) a run record is written to
// vr-config / health/runs/vr-ingest-cron and health/failures is refreshed (see
// netlify/lib/vr-health.ts). This is bookkeeping only; the ingest is unchanged.

import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { repairNumberlessHouseVotes, runIncrementalIngest } from "../lib/vr-ingest.js";
import { reconcileAndRefresh } from "../lib/vr-reconcile.js";
import { ingestCongress, runCron, type CronDeps } from "../lib/vr-ingest-run.js";
import { checkHealth, recordRun } from "../lib/vr-health-run.js";
import { switchedEnv } from "../lib/runtime-switches.mjs";

async function reconcile(): Promise<any> {
  // env var > /admin engines switch > default (runtime-switches.mjs); read once per run.
  const swEnv = await switchedEnv();
  if (swEnv.VR_RECONCILE_DISABLED === "1") return { skipped: "VR_RECONCILE_DISABLED=1" };
  try {
    const r = await reconcileAndRefresh({ limit: Number(process.env.VR_RECONCILE_LIMIT || 200) });
    return { rollcalls: r.rollcalls, compared: r.compared, updated: r.updated, protectedByCorrection: r.protectedByCorrection, packsWritten: r.packsWritten, skipped: r.skipped, mappedCatchup: r.mappedCatchup && ("error" in r.mappedCatchup ? r.mappedCatchup : { rollcalls: r.mappedCatchup.rollcalls, inserted: r.mappedCatchup.inserted, totalsUpdated: r.mappedCatchup.totalsUpdated, rolls: r.mappedCatchup.rolls.slice(0, 20), errors: r.mappedCatchup.errors.slice(0, 10) }), errors: r.errors.slice(0, 10) };
  } catch (e: any) {
    return { error: e?.message || String(e) };
  }
}

// House roll calls stored without their bill (number NULL, titled by the vote
// question) get it from the Clerk's roll-call XML, a few per run, newest first.
// `checked` remembers roll calls whose Clerk record names no bill (quorum calls,
// Journal votes) so they are not re-fetched every run. Idempotent; see
// repairNumberlessHouseVotes in vr-ingest.ts. VR_REPAIR_DISABLED=1 turns it off.
const REPAIR_STATE_KEY = "numberless-repair-state";
function repairer(store: CronDeps["store"]) {
  return async (deadline: number) => {
    if (process.env.VR_REPAIR_DISABLED === "1") return { skipped: "VR_REPAIR_DISABLED=1" };
    const congress = ingestCongress(process.env.VR_INGEST_CONGRESS);
    let checked: string[] = [];
    if (store) {
      try {
        const s = await store.get(REPAIR_STATE_KEY, { type: "json" });
        if (s && s.congress === congress && Array.isArray(s.checked)) checked = s.checked;
      } catch { /* start fresh */ }
    }
    const r = await repairNumberlessHouseVotes({ congress, limit: Number(process.env.VR_REPAIR_LIMIT || 12), deadline, checked });
    if (store) {
      try { await store.setJSON(REPAIR_STATE_KEY, { congress, checked: r.checked.slice(-2000) }); }
      catch (e: any) { console.warn("vr-ingest-cron: could not save repair state", e?.message || e); }
    }
    return { ...r.report, errors: r.report.errors.slice(0, 10) };
  };
}

export default async (): Promise<Response> => {
  let store: CronDeps["store"] = null;
  try { store = getStore("vr-config") as unknown as CronDeps["store"]; }
  catch (e: any) { console.warn("vr-ingest-cron: vr-config store unavailable — cursor cannot be saved", e?.message || e); }

  let summary: Awaited<ReturnType<typeof runCron>>;
  try {
    summary = await runCron({
      store,
      ingest: runIncrementalIngest,
      reconcile,
      repair: repairer(store),
      hasKey: !!process.env.CONGRESS_GOV_API_KEY,
      congress: ingestCongress(process.env.VR_INGEST_CONGRESS),
      limit: Number(process.env.VR_INGEST_LIMIT || 40),
      budgetMs: Number(process.env.VR_INGEST_BUDGET_MS || 20000),
    });
  } catch (e: any) {
    // Failure visibility only: record the throw, refresh health/failures, rethrow.
    await recordRun(store as any, { job: "vr-ingest-cron", at: new Date().toISOString(), ok: false, error: e?.message || String(e) });
    try { await checkHealth({ store: store as any }); } catch { /* best effort */ }
    throw e;
  }
  console.log("vr-ingest-cron:", JSON.stringify(summary));
  // Failure visibility (vr-config / health/*): never affects the run above.
  await recordRun(store as any, { job: "vr-ingest-cron", at: summary.finishedAt, ok: true });
  try { await checkHealth({ store: store as any }); } catch (e: any) { console.warn("vr-ingest-cron: health check failed", e?.message || e); }
  return new Response(JSON.stringify(summary), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
};

// Daily at 07:39 UTC — after the previous day's roll calls have posted, after
// the nightly Congress.gov pulls (05:00–06:56 UTC) and after vote-actions'
// 07:23 run, so the reconcile compares against the newest vote rows.
export const config: Config = {
  schedule: "39 7 * * *",
};
