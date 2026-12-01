// GET /api/admin/campaign-pages-health — the raw-ingest cron's campaign-pages
// lane health for the Engine Health block on /admin: the last few runs' list
// source (discovery Blobs or the deploy-time fallback), result, pages pulled,
// Locker writes and stances promoted, plus a green / yellow / red indicator.
// Read-only: the summaries are what the cron's suggestions step already stores
// in the "raw-ingest-suggestions" Blobs doc after every run
// (campaign-pages-health.mjs). Gated by the existing curator login
// (Firebase ID token, verified server-side by requireAdmin).
import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { requireAdmin } from "../lib/admin-auth.mjs";
import { SUGGESTIONS_KEY, SUGGESTIONS_STORE_NAME, normaliseDoc } from "../lib/raw-ingest-suggestions.mjs";
import { campaignPagesHealth, RAW_INGEST_LOGS_URL, CAMPAIGN_PAGES_STALE_MS } from "../lib/campaign-pages-health.mjs";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export async function handle(req: Request, deps: { store?: any; auth?: any; now?: () => Date } = {}): Promise<Response> {
  const who = await requireAdmin(req, deps.auth);
  if (!who.ok) return json(who.status, { error: who.status === 401 ? "sign in required" : "not the curator account" });
  let doc: any = null;
  try { doc = await (deps.store ?? getStore(SUGGESTIONS_STORE_NAME)).get(SUGGESTIONS_KEY, { type: "json" }); }
  catch (e: any) { return json(500, { error: `raw-ingest status unreadable: ${e?.message || e}`, logs_url: RAW_INGEST_LOGS_URL }); }
  const runs = normaliseDoc(doc).campaign_pages_runs;
  const now = (deps.now ?? (() => new Date()))();
  return json(200, { checked_at: now.toISOString(), stale_after_ms: CAMPAIGN_PAGES_STALE_MS, health: campaignPagesHealth(runs, { now }), runs, logs_url: RAW_INGEST_LOGS_URL });
}

export default (req: Request) => handle(req);

export const config: Config = {
  path: "/api/admin/campaign-pages-health",
  method: ["GET"],
};
