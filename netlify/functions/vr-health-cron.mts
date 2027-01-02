// ─────────────────────────────────────────────────────────────────────────────
// Voting Record + Executive Record — nightly engine health check
// ─────────────────────────────────────────────────────────────────────────────
// Runs after the daily ingest. Two read-only checks (logic in
// netlify/lib/vr-health.ts + vr-health-run.ts):
//
//   1. FAILURE CHECK — reads what vr-ingest-cron, vr-ingest-backfill and
//      exec-fr-cron left in Blobs and writes vr-config / health/failures: a run
//      that failed or errored, a run that has not happened, or a cursor that has
//      not advanced for more than VR_HEALTH_STALE_HOURS (default 48) while newer
//      items exist upstream. GET /api/vr-ingest/status returns it.
//   2. PARITY SAMPLE — a few random recent House roll calls (VR_PARITY_ROLLCALLS,
//      default 5) and executive orders (VR_PARITY_EXEC_ORDERS, default 2) compared
//      with live Congress.gov / Federal Register records. Mismatches are LOGGED
//      and kept in vr-config / health/parity/*; nothing is corrected. Every raw
//      response is kept in Blobs "vr-parity-raw" for audit (api_key redacted).
//
//   VR_HEALTH_DISABLED=1  turn the job off without a deploy
//   VR_PARITY_DISABLED=1  skip the parity sample only

import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { checkHealth, runParitySample, type JsonStore } from "../lib/vr-health-run.js";
import { dashboardScope, openDashboardCache, requestDashboardRefresh } from "../lib/admin-dashboard-cache.mjs";
import { HEALTH_STORE, PARITY_RAW_STORE } from "../lib/vr-health.js";

const BUDGET_MS = 22_000;

export async function runHealth(background = false): Promise<Response> {
  const started = Date.now();
  if (process.env.VR_HEALTH_DISABLED === "1") {
    return new Response(JSON.stringify({ skipped: "VR_HEALTH_DISABLED=1" }), { status: 200, headers: { "content-type": "application/json" } });
  }
  const open = (name: string): any => {
    try { return getStore(name); } catch (e: any) { console.warn(`vr-health: store ${name} unavailable (${e?.message || e})`); return null; }
  };
  const store = open(HEALTH_STORE) as JsonStore | null;

  const health = await checkHealth({ store, execStateStore: open("exec-fr-state") });
  console.log(`vr-health: ok=${health.ok} errors=${health.errorCount} warnings=${health.warningCount}`);

  let parity: any = { skipped: "VR_PARITY_DISABLED=1" };
  if (process.env.VR_PARITY_DISABLED !== "1") {
    try {
      parity = await runParitySample({
        apiKey: process.env.CONGRESS_GOV_API_KEY || null,
        store,
        rawStore: open(PARITY_RAW_STORE),
        rollcalls: Number(process.env.VR_PARITY_ROLLCALLS ?? 5),
        execOrders: Number(process.env.VR_PARITY_EXEC_ORDERS ?? 2),
        deadline: started + (background ? 5 * 60_000 : BUDGET_MS),
      });
    } catch (e: any) {
      console.error("vr-parity: run failed —", e?.message || e);
      parity = { error: e?.message || String(e) };
    }
  }
  const body = {
    health: { ok: health.ok, errorCount: health.errorCount, warningCount: health.warningCount, failures: health.failures.map((f) => f.id) },
    parity: parity?.kind === "parity"
      ? { checked: parity.checked, matched: parity.matched, mismatched: parity.mismatched, missing: parity.missing, failed: parity.failed, errors: parity.errors }
      : parity,
  };
  return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
};

// Return promptly to the scheduler, which disconnected after 15 seconds and
// started overlapping retries. The background worker completes the whole check.
export default async (req?: Request, context?: any): Promise<Response> => {
  if (process.env.VR_HEALTH_DISABLED === "1") return runHealth();
  try {
    const target = req?.url ? req : new Request(process.env.URL || "https://politidex.fyi");
    const scope = dashboardScope(target, context);
    if (await requestDashboardRefresh(target, scope, "health", openDashboardCache())) {
      return new Response(JSON.stringify({ started: true }), { status: 202, headers: { "content-type": "application/json" } });
    }
  } catch (e: any) {
    console.warn("vr-health: background start failed — " + (e?.message || e));
  }
  return runHealth();
};

// Nightly at 08:23 UTC — after the 07:00 voting-record ingest.
export const config: Config = {
  schedule: "23 8 * * *",
};
