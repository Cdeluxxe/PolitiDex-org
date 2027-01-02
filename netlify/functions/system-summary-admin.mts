// GET /api/admin/system-summary — the "System summary" card on /admin: a
// compact overview of how much data the generators have produced and how good
// it is (roster coverage, Evidence Locker, promoted stances, the campaign-pages
// lane, floor-remarks scoring), plus lifetime totals derived from the same
// inputs and one aggregate count over crec_floor_remarks. READ-ONLY and deliberately light: it reads the
// small status docs the jobs already keep (the Locker baseline-counts cache,
// the campaign-pages ledger and run summaries, the floor-remarks scoring state)
// plus two grouped counts over indexed columns, a read of the existing
// discovery-search budget, and the raw-ingest finish heartbeat. It never lists the Locker, scores or promotes.
// The writes are cached database counts in Blobs and a tiny coverage snapshot (rotation store key
// system-summary/snapshots.json, last ~7 days of locker / stance politician
// counts) used only to tell if those counts have gone flat — admin metadata,
// not a live candidate store. Bill / roll-call ingest and generator failures
// come from the existing /api/admin/vote-actions and /api/admin/vr-health
// routes, which the card calls alongside this one.
// Gated by the existing curator login (Firebase ID token, requireAdmin).
import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { sql } from "drizzle-orm";
import { requireAdmin } from "../lib/admin-auth.mjs";
import { ROSTER, ROTATION_STORE_NAME, RESOLVER_PEOPLE } from "../lib/raw-ingest-core.mjs";
import { BASELINE_CACHE_KEY } from "../lib/evidence-locker-core.mjs";
import { CAMPAIGN_PAGES_LEDGER_KEY } from "../lib/raw-ingest-campaign-pages.mjs";
import { SUGGESTIONS_KEY, SUGGESTIONS_STORE_NAME, normaliseDoc } from "../lib/raw-ingest-suggestions.mjs";
import { campaignPagesHealth } from "../lib/campaign-pages-health.mjs";
import { SCORE_STATE_STORE, SCORE_STATE_KEY } from "../lib/crec-floor-score.mjs";
import { DISCOVERY_BUDGET_STORE, monthOf, monthlyLimit, readBudget } from "../lib/discovery-search-budget.mjs";
import { stancePromotionEnabled } from "../lib/stated-positions-core.mjs";
import { buildSystemSummary, SYSTEM_SUMMARY_SNAPSHOT_KEY, recordSummarySnapshot } from "../lib/system-summary.mjs";
import { RAW_INGEST_HEARTBEAT_KEY } from "../lib/raw-ingest-heartbeat.mjs";
import { heartbeatKey } from "../lib/engine-heartbeat.mjs";
import { PROVISIONS_STORE_NAME, PROVISIONS_STATE_KEY } from "../lib/bill-provisions-core.ts";
import { readYoutubeUnits, YOUTUBE_SEARCH_GUARD_UNITS } from "../lib/raw-ingest-video.mjs";
import { switchedEnv } from "../lib/runtime-switches.mjs";
import { dashboardCache, withDeadline } from "../lib/admin-dashboard-cache.mjs";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

const rowsOf = (res: any) => (Array.isArray(res) ? res : res?.rows ?? []);

async function dbStances() {
  const { db } = await import("../../db/index.js");
  return rowsOf(await db.execute(sql`
    SELECT politician_id, count(*)::int AS n,
           count(*) FILTER (WHERE strength = 'strong')::int AS strong,
           count(*) FILTER (WHERE promoted_at >= now() - interval '24 hours')::int AS recent,
           max(promoted_at) AS last_promoted_at
      FROM pdx_stated_positions WHERE status = 'active' GROUP BY politician_id`));
}

// Seek the next politician through the existing politician_id indexes instead
// of reading every member vote just to list the politicians.
async function dbFormalPids() {
  const { db } = await import("../../db/index.js");
  return rowsOf(await db.execute(sql`
    WITH RECURSIVE vr_ids(politician_id) AS (
      (SELECT politician_id FROM vr_member_votes WHERE politician_id IS NOT NULL ORDER BY politician_id LIMIT 1)
      UNION ALL
      SELECT (SELECT v.politician_id FROM vr_member_votes v
               WHERE v.politician_id > vr_ids.politician_id
               ORDER BY v.politician_id LIMIT 1)
        FROM vr_ids WHERE vr_ids.politician_id IS NOT NULL
    ), action_ids(politician_id) AS (
      (SELECT politician_id FROM pdx_vote_actions WHERE politician_id IS NOT NULL ORDER BY politician_id LIMIT 1)
      UNION ALL
      SELECT (SELECT v.politician_id FROM pdx_vote_actions v
               WHERE v.politician_id > action_ids.politician_id
               ORDER BY v.politician_id LIMIT 1)
        FROM action_ids WHERE action_ids.politician_id IS NOT NULL
    )
    SELECT politician_id FROM vr_ids WHERE politician_id IS NOT NULL
    UNION
    SELECT politician_id FROM action_ids WHERE politician_id IS NOT NULL`)).map((r: any) => r.politician_id);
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

// Run status for Money (FEC, trades, lobbying) and Bill provisions — read-only.
//   FEC     pdx_fec_runs (one row per run)
//   trades / lobbying   max(last_attempt_at) / max(as_of) / failed count over the per-person rows,
//                       plus the engine-heartbeat/<job>.json run records
//   bills   engine-heartbeat/bill-provisions.json and the worker's own state/v1 lastRun
async function dbPersonStats(table: "pdx_ptr_trades" | "pdx_lda_lobbying") {
  const { db } = await import("../../db/index.js");
  const q = table === "pdx_ptr_trades"
    ? sql`SELECT max(last_attempt_at) AS last_attempt_at, max(as_of) AS last_good_at, count(*)::int AS total, count(*) FILTER (WHERE last_status = 'error')::int AS errors FROM pdx_ptr_trades`
    : sql`SELECT max(last_attempt_at) AS last_attempt_at, max(as_of) AS last_good_at, count(*)::int AS total, count(*) FILTER (WHERE last_status = 'error')::int AS errors FROM pdx_lda_lobbying`;
  const [row] = rowsOf(await db.execute(q));
  return row ?? null;
}
async function dbFecRuns() {
  const { db } = await import("../../db/index.js");
  return { runs: rowsOf(await db.execute(sql`SELECT ran_at AS "ranAt", attempted, ok, no_data AS "noData", failed, stopped_by AS "stoppedBy" FROM pdx_fec_runs ORDER BY ran_at DESC LIMIT 20`)) };
}

const readJson = async (store: any, key: string) => {
  let d = await store.get(key, { type: "json" });
  if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = null; } }
  return d ?? null;
};

export type Deps = {
  auth?: any; now?: () => Date; roster?: any[];
  rotationStore?: any; suggestionsStore?: any; crecStore?: any; budgetStore?: any;
  stances?: () => Promise<any[]>; formalPids?: () => Promise<string[]>; floorTotals?: () => Promise<any>;
  people?: Record<string, any>;
  discoveryBudget?: () => Promise<any>; snapshots?: () => Promise<any>; writeSnapshots?: (doc: any) => Promise<void>;
  heartbeat?: () => Promise<any>;
  promotionEnabled?: boolean;
  // Engines dashboard switches: an env-like object (tests), else env var > /admin switch > default.
  switchEnv?: Record<string, string | undefined>; switchStore?: any;
  youtubeUnits?: () => Promise<any>;
  engineJobs?: () => Promise<any>;
  cache?: any;
  sourceTimeoutMs?: number;
};

// The attention report reads the same inputs without recording a snapshot.
// Each input has its own timeout, so one slow query does not hide the others.
export async function readOnlySystemSummary(timeoutMs = 5000, deps: Deps = {}): Promise<any> {
  const res = await buildResponse(deps, timeoutMs);
  return res.json();
}

export async function handle(req: Request, deps: Deps = {}): Promise<Response> {
  const who = await requireAdmin(req, deps.auth);
  if (!who.ok) return json(who.status, { error: who.status === 401 ? "sign in required" : "not the curator account" });
  return buildResponse(deps);
}

async function buildResponse(deps: Deps, readOnlyTimeoutMs?: number): Promise<Response> {
  const readOnly = readOnlyTimeoutMs !== undefined;
  const now = (deps.now ?? (() => new Date()))();
  const notes: string[] = [];
  const started = Date.now();
  let closed = false;
  const failed = new Set<string>();
  const note = (l: string) => { if (!closed) notes.push(l); };
  const remaining = () => Math.max(1, (readOnlyTimeoutMs ?? deps.sourceTimeoutMs ?? 12_000) - (Date.now() - started));
  const safe = async <T>(label: string, fn: () => Promise<T>): Promise<T | null> => {
    try { return await withDeadline(fn, remaining(), label); }
    catch (e: any) {
      failed.add(label);
      note(label + " unavailable — " + (readOnly && e?.message === label + " timed out" ? "timed out after " + readOnlyTimeoutMs + " ms" : (e?.message || e)));
      return null;
    }
  };
  const rotation = () => deps.rotationStore ?? getStore(ROTATION_STORE_NAME);
  const counts = <T,>(name: string, override: (() => Promise<T>) | undefined, fn: () => Promise<T>) => (): Promise<T> => { const load = override ?? fn; return deps.cache && (readOnly || !override) ? deps.cache.read("summary", name, load, { timeoutMs: remaining() }) : load(); };
  const enginePromise = safe("engine run status", async () => {
    if (deps.engineJobs) return deps.engineJobs();
    const hb = (job: string) => readOnly ? safe(`engine ${job} heartbeat`, () => readJson(rotation(), heartbeatKey(job))) : readJson(rotation(), heartbeatKey(job)).catch(() => null);
    const part = async <T>(label: string, fn: () => Promise<T>) => safe(label, fn);
    const [fec, ptrDb, ldaDb, ptrHb, ldaHb, billHb, billState, stateVotesHb, aipacHb] = await Promise.all([
      part("FEC runs", dbFecRuns), part("stock trades", () => dbPersonStats("pdx_ptr_trades")), part("lobbying", () => dbPersonStats("pdx_lda_lobbying")),
      hb("ptr-trades"), hb("lda-lobbying"), hb("bill-provisions"),
      part(readOnly ? "bill provisions state" : "bill provisions", () => readJson(getStore(PROVISIONS_STORE_NAME), PROVISIONS_STATE_KEY)),
      hb("state-votes"), hb("aipac-fec"),
    ]);
    return {
      fec,
      ptr: ptrDb || ptrHb ? { db: ptrDb, hb: ptrHb } : null,
      lda: ldaDb || ldaHb ? { db: ldaDb, hb: ldaHb } : null,
      aipac: aipacHb ? { hb: aipacHb } : null,
      bills: billHb || billState ? { hb: billHb, last_run: (billState as any)?.lastRun ?? null } : null,
      // Whether the key is set — a boolean only; the key never leaves this function.
      stateVotes: { hb: stateVotesHb, has_key: !!process.env.OPENSTATES_API_KEY },
    };
  });
  const env: any = deps.switchEnv ?? (await safe("engine switches", () => switchedEnv({ ...(deps.switchStore !== undefined ? { store: deps.switchStore } : {}), log: note }))) ?? { ...process.env };
  const [baseline, ledger, sugg, crec, stances, formalPids, floorTotals, discoveryBudget, snapshots, heartbeat, youtubeUnits] = await Promise.all([
    safe("Locker baseline counts", () => readJson(rotation(), BASELINE_CACHE_KEY)),
    safe("campaign-pages ledger", () => readJson(rotation(), CAMPAIGN_PAGES_LEDGER_KEY)),
    safe("raw-ingest run summaries", () => readJson(deps.suggestionsStore ?? getStore(SUGGESTIONS_STORE_NAME), SUGGESTIONS_KEY)),
    safe("floor-remarks scoring state", () => readJson(deps.crecStore ?? getStore(SCORE_STATE_STORE), SCORE_STATE_KEY)),
    safe("stated positions", counts("stated positions", deps.stances, dbStances)),
    safe("formal voting record", counts("formal voting record", deps.formalPids, dbFormalPids)),
    safe("floor-remarks totals", counts("floor-remarks totals", deps.floorTotals, dbFloorTotals)),
    safe("discovery search budget", () => deps.discoveryBudget
      ? deps.discoveryBudget()
      : readBudget(deps.budgetStore ?? getStore(DISCOVERY_BUDGET_STORE), { month: monthOf(now), limit: monthlyLimit(env) })),
    safe("system-summary snapshots", () => deps.snapshots ? deps.snapshots() : readJson(rotation(), SYSTEM_SUMMARY_SNAPSHOT_KEY)),
    safe("raw-ingest heartbeat", () => deps.heartbeat ? deps.heartbeat() : readJson(rotation(), RAW_INGEST_HEARTBEAT_KEY)),
    safe("YouTube units today", () => deps.youtubeUnits ? deps.youtubeUnits() : readYoutubeUnits(rotation(), now)),
  ]);
  const engineJobs = await enginePromise;
  const promotionEnabled = deps.promotionEnabled ?? stancePromotionEnabled(env);
  const cpRuns = sugg ? normaliseDoc(sugg).campaign_pages_runs : null;
  const body = buildSystemSummary({
    roster: deps.roster ?? (ROSTER as any[]),
    people: deps.people ?? RESOLVER_PEOPLE,
    baseline, stances, formalPids, ledger, cpRuns,
    cpHealth: cpRuns ? campaignPagesHealth(cpRuns, { now }) : null, crec, floorTotals,
    snapshots, discoveryBudget, promotionEnabled, heartbeat, engineJobs, now, notes,
    youtubeUnits, youtubeGuard: YOUTUBE_SEARCH_GUARD_UNITS,
  });
  // Best-effort admin metadata only: a coverage snapshot so the next load can
  // tell if Locker / stance politician counts have gone flat. Never writes
  // candidates, Locker entries, or stance rows.
  const snap = recordSummarySnapshot(snapshots, {
    at: now.toISOString(),
    locker_politicians: body.locker ? body.locker.politicians : null,
    stance_politicians: body.stances ? body.stances.politicians : null,
  }, { now });
  // A failed read must not replace the saved coverage history.
  if (snap.changed && !readOnly && !failed.has("system-summary snapshots")) {
    await safe("system-summary snapshot write", async () => {
      if (deps.writeSnapshots) return deps.writeSnapshots({ samples: snap.samples });
      const store = rotation();
      if (typeof store.setJSON !== "function") return;
      await store.setJSON(SYSTEM_SUMMARY_SNAPSHOT_KEY, { samples: snap.samples });
    });
  }
  if (deps.cache) {
    if (!readOnly) await deps.cache.flush();
    const cacheNotes = deps.cache.notes || [];
    if (cacheNotes.length) body.notes = [...notes, ...cacheNotes];
    if (!readOnly) console.log("system-summary: " + (Date.now() - started) + " ms; unavailable=" + failed.size);
  }
  const response = json(200, body);
  closed = true;
  return response;
}

export default (req: Request, context?: any) => handle(req, { cache: dashboardCache(req, context) });

export const summaryCountLoaders: Record<string, () => Promise<any>> = {
  "stated positions": dbStances,
  "formal voting record": dbFormalPids,
  "floor-remarks totals": dbFloorTotals,
};

export const config: Config = {
  path: "/api/admin/system-summary",
  method: ["GET"],
};
