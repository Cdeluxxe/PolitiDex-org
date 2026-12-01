// GET /api/admin/system-summary — the "System summary" card on /admin: a
// compact overview of how much data the generators have produced and how good
// it is (roster coverage, Evidence Locker, promoted stances, the campaign-pages
// lane, floor-remarks scoring), plus lifetime totals derived from the same
// inputs and one aggregate count over crec_floor_remarks. READ-ONLY and deliberately light: it reads the
// small status docs the jobs already keep (the Locker baseline-counts cache,
// the campaign-pages ledger and run summaries, the floor-remarks scoring state)
// plus two grouped counts over indexed columns. It never lists the Locker,
// scores, promotes or writes. Bill / roll-call ingest and generator failures
// come from the existing /api/admin/vote-actions and /api/admin/vr-health
// routes, which the card calls alongside this one.
// Gated by the existing curator login (Firebase ID token, requireAdmin).
import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { sql } from "drizzle-orm";
import { requireAdmin } from "../lib/admin-auth.mjs";
import { ROSTER, ROTATION_STORE_NAME } from "../lib/raw-ingest-core.mjs";
import { BASELINE_CACHE_KEY } from "../lib/evidence-locker-core.mjs";
import { CAMPAIGN_PAGES_LEDGER_KEY } from "../lib/raw-ingest-campaign-pages.mjs";
import { SUGGESTIONS_KEY, SUGGESTIONS_STORE_NAME, normaliseDoc } from "../lib/raw-ingest-suggestions.mjs";
import { campaignPagesHealth } from "../lib/campaign-pages-health.mjs";
import { SCORE_STATE_STORE, SCORE_STATE_KEY } from "../lib/crec-floor-score.mjs";
import { buildSystemSummary } from "../lib/system-summary.mjs";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

const rowsOf = (res: any) => (Array.isArray(res) ? res : res?.rows ?? []);

async function dbStances() {
  const { db } = await import("../../db/index.js");
  return rowsOf(await db.execute(sql`
    SELECT politician_id, count(*)::int AS n,
           count(*) FILTER (WHERE strength = 'strong')::int AS strong,
           count(*) FILTER (WHERE promoted_at >= now() - interval '24 hours')::int AS recent
      FROM pdx_stated_positions WHERE status = 'active' GROUP BY politician_id`));
}

async function dbFormalPids() {
  const { db } = await import("../../db/index.js");
  return rowsOf(await db.execute(sql`
    SELECT politician_id FROM vr_member_votes
    UNION
    SELECT politician_id FROM pdx_vote_actions WHERE politician_id IS NOT NULL`)).map((r: any) => r.politician_id);
}

// Lifetime floor-remarks totals: one aggregate over the table the pull already fills.
async function dbFloorTotals() {
  const { db } = await import("../../db/index.js");
  const [row] = rowsOf(await db.execute(sql`
    SELECT count(*)::int AS remarks, count(politician_id)::int AS matched,
           count(DISTINCT politician_id)::int AS politicians, count(DISTINCT record_date)::int AS record_days
      FROM crec_floor_remarks`));
  return row ?? null;
}

const readJson = async (store: any, key: string) => {
  let d = await store.get(key, { type: "json" });
  if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = null; } }
  return d ?? null;
};

export type Deps = {
  auth?: any; now?: () => Date; roster?: any[];
  rotationStore?: any; suggestionsStore?: any; crecStore?: any;
  stances?: () => Promise<any[]>; formalPids?: () => Promise<string[]>; floorTotals?: () => Promise<any>;
};

export async function handle(req: Request, deps: Deps = {}): Promise<Response> {
  const who = await requireAdmin(req, deps.auth);
  if (!who.ok) return json(who.status, { error: who.status === 401 ? "sign in required" : "not the curator account" });
  const now = (deps.now ?? (() => new Date()))();
  const notes: string[] = [];
  const safe = async <T>(label: string, fn: () => Promise<T>): Promise<T | null> => {
    try { return await fn(); } catch (e: any) { notes.push(`${label} unavailable — ${e?.message || e}`); return null; }
  };
  const rotation = () => deps.rotationStore ?? getStore(ROTATION_STORE_NAME);
  const [baseline, ledger, sugg, crec, stances, formalPids, floorTotals] = await Promise.all([
    safe("Locker baseline counts", () => readJson(rotation(), BASELINE_CACHE_KEY)),
    safe("campaign-pages ledger", () => readJson(rotation(), CAMPAIGN_PAGES_LEDGER_KEY)),
    safe("raw-ingest run summaries", () => readJson(deps.suggestionsStore ?? getStore(SUGGESTIONS_STORE_NAME), SUGGESTIONS_KEY)),
    safe("floor-remarks scoring state", () => readJson(deps.crecStore ?? getStore(SCORE_STATE_STORE), SCORE_STATE_KEY)),
    safe("stated positions", deps.stances ?? dbStances),
    safe("formal voting record", deps.formalPids ?? dbFormalPids),
    safe("floor-remarks totals", deps.floorTotals ?? dbFloorTotals),
  ]);
  const cpRuns = sugg ? normaliseDoc(sugg).campaign_pages_runs : null;
  const body = buildSystemSummary({
    roster: deps.roster ?? (ROSTER as any[]), baseline, stances, formalPids, ledger, cpRuns,
    cpHealth: cpRuns ? campaignPagesHealth(cpRuns, { now }) : null, crec, floorTotals, now, notes,
  });
  return json(200, body);
}

export default (req: Request) => handle(req);

export const config: Config = {
  path: "/api/admin/system-summary",
  method: ["GET"],
};
