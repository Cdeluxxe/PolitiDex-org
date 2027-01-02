// GET /api/admin/vr-health — the `health` section of GET /api/vr-ingest/status,
// for the curator's /admin page. Same data (current failures, recent failure
// onsets, the latest parity sample, last successful run per job), built by the
// same function (healthSection in netlify/lib/vr-health-run.ts) — but gated by the
// EXISTING curator login (Firebase ID token, verified server-side by
// requireAdmin), so the VR_INGEST_TOKEN bearer never reaches a browser.
// Read-only apart from refreshing vr-config / health/failures, exactly as the
// status route does, and requesting a background rerun of an incomplete parity check. Nothing public links to it.
import type { Config } from "@netlify/functions";
import { requireAdmin } from "../lib/admin-auth.mjs";
import { dashboardScope, openDashboardCache, requestDashboardRefresh, withDeadline } from "../lib/admin-dashboard-cache.mjs";
import { healthSection } from "../lib/vr-health-run.js";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export default async (req: Request, context?: any): Promise<Response> => {
  const who = await requireAdmin(req);
  if (!who.ok) return json(who.status, { error: who.status === 401 ? "sign in required" : "not the curator account" });
  try {
    const health: any = await healthSection();
    const parity = health?.parity;
    // Rerun an incomplete nightly check so the warning does not wait until the next night.
    if (parity?.kind === "parity" && parity.stoppedEarly && dashboardScope(req, context) === "production" && process.env.VR_HEALTH_DISABLED !== "1" && process.env.VR_PARITY_DISABLED !== "1") {
      try { await withDeadline(async () => {
        const store = openDashboardCache();
        const scope = dashboardScope(req, context);
        const key = "v1/" + scope + "/health-retry.json";
        const last: any = await store.get(key, { type: "json" });
        if (!last || !(Date.now() - Number(last.at) < 60 * 60_000)) {
          await store.setJSON(key, { at: Date.now() });
          await requestDashboardRefresh(req, scope, "health", store);
        }
      }, 4000, "parity retry"); } catch (e: any) {
        console.warn("vr-health: retry not requested — " + (e?.message || e));
      }
    }
    return json(200, { health });
  } catch (e: any) {
    return json(500, { error: "health unavailable", detail: e?.message || String(e) });
  }
};

export const config: Config = {
  path: "/api/admin/vr-health",
  method: ["GET"],
};
