// GET /api/admin/vr-health — the `health` section of GET /api/vr-ingest/status,
// for the curator's /admin page. Same data (current failures, recent failure
// onsets, the latest parity sample, last successful run per job), built by the
// same function (healthSection in netlify/lib/vr-health-run.ts) — but gated by the
// EXISTING curator login (Firebase ID token, verified server-side by
// requireAdmin), so the VR_INGEST_TOKEN bearer never reaches a browser.
// Read-only apart from refreshing vr-config / health/failures, exactly as the
// status route does. Nothing public links to it.
import type { Config } from "@netlify/functions";
import { requireAdmin } from "../lib/admin-auth.mjs";
import { healthSection } from "../lib/vr-health-run.js";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export default async (req: Request): Promise<Response> => {
  const who = await requireAdmin(req);
  if (!who.ok) return json(who.status, { error: who.status === 401 ? "sign in required" : "not the curator account" });
  try {
    return json(200, { health: await healthSection() });
  } catch (e: any) {
    return json(500, { error: "health unavailable", detail: e?.message || String(e) });
  }
};

export const config: Config = {
  path: "/api/admin/vr-health",
  method: ["GET"],
};
