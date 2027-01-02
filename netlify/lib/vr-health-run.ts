// ─────────────────────────────────────────────────────────────────────────────
// Voting Record + Executive Record — health runner (parity sample, failure check)
// ─────────────────────────────────────────────────────────────────────────────
// The impure half of vr-health.ts. Every dependency is injectable so
// scripts/test-vr-health-parity.mjs runs it with fixtures, no network, no database.
//
// PARITY SAMPLE (runParitySample): picks a few random recent House roll calls and
// a couple of executive orders from the vr_* tables, reads the same items live
// (Congress.gov house-vote detail + members; Federal Register document JSON),
// keeps every raw response in Blobs "vr-parity-raw" (api_key redacted), compares,
// logs each mismatch and writes a summary to vr-config / health/parity/*.
// READ-ONLY on the database: it never corrects anything.
//
// Senate roll calls are not sampled: Congress.gov has no Senate vote resource
// (see vr-senate-source.ts), so there is no live Congress.gov record to compare.
//
// FAILURE CHECK (checkHealth): reads the jobs' Blobs state, runs evaluateHealth,
// and writes the result to vr-config / health/failures (plus each new failure's
// onset to health/failure-log). GET /api/vr-ingest/status returns it.

import { and, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { getStore } from "@netlify/blobs";
import { db } from "../../db/index.js";
import { vrMeasures, vrMemberVotes, vrRollcalls } from "../../db/schema.js";
import { buildHouseRawVote, loadMemberMap } from "./vr-ingest.js";
import { fetchWithTimeout, RUN_HISTORY_KEY, RUN_SUMMARY_KEY, BACKFILL_SUMMARY_KEY } from "./vr-ingest-cursor.js";
import { FR_FIELDS } from "./exec-fr-core.mjs";
import {
  HEALTH_FAILURES_KEY,
  HEALTH_FAILURE_LOG_KEY,
  HEALTH_FAILURE_LOG_MAX,
  HEALTH_STORE,
  PARITY_HISTORY_KEY,
  PARITY_HISTORY_MAX,
  PARITY_LATEST_KEY,
  compareExecOrder,
  compareRollcall,
  evaluateHealth,
  frDocumentNumberOf,
  healthRunKey,
  lastSuccessfulRuns,
  markResolvedOnsets,
  mismatchLine,
  nextRunRecord,
  pickSample,
  redactUrl,
  rollcallItemId,
  type FailureRecord,
  type ParityResult,
  type RunRecord,
  type StoredExec,
  type StoredRollcall,
} from "./vr-health.js";
import { switchedEnv } from "./runtime-switches.mjs";

export const CONGRESS_API_BASE = "https://api.congress.gov/v3";
// exec-fr-cron's own cursor (read-only here).
export const EXEC_FR_STATE_STORE = "exec-fr-state";
export const EXEC_FR_STATE_KEY = "cursor-v1";
export const FR_DOC_BASE = "https://www.federalregister.gov/api/v1/documents";

export type JsonStore = {
  get(key: string, opts: { type: "json" }): Promise<any>;
  setJSON(key: string, value: unknown): Promise<unknown>;
};

// ── Database loaders (read-only) ─────────────────────────────────────────────
const RECENT_POOL = 100;

export async function dbSampleRollcalls(n: number, random: () => number = Math.random): Promise<StoredRollcall[]> {
  if (n <= 0) return [];
  const pool = await db
    .select({
      id: vrRollcalls.id, chamber: vrRollcalls.chamber, congress: vrRollcalls.congress, session: vrRollcalls.session,
      rollNumber: vrRollcalls.rollNumber, voteDate: vrRollcalls.voteDate, question: vrRollcalls.question,
      result: vrRollcalls.result, totals: vrRollcalls.totals, measureNumber: vrMeasures.number,
    })
    .from(vrRollcalls)
    .innerJoin(vrMeasures, eq(vrMeasures.id, vrRollcalls.measureId))
    .where(and(eq(vrRollcalls.chamber, "house"), isNotNull(vrRollcalls.congress), isNotNull(vrRollcalls.session), isNotNull(vrRollcalls.rollNumber)))
    .orderBy(desc(vrRollcalls.voteDate))
    .limit(RECENT_POOL);
  const picked = pickSample(pool, n, random);
  if (!picked.length) return [];
  const votes = await db
    .select({ rollcallId: vrMemberVotes.rollcallId, pid: vrMemberVotes.politicianId, position: vrMemberVotes.position })
    .from(vrMemberVotes)
    .where(inArray(vrMemberVotes.rollcallId, picked.map((p) => p.id)));
  return picked.map((p) => ({
    id: p.id, chamber: p.chamber, congress: Number(p.congress), session: Number(p.session), rollNumber: Number(p.rollNumber),
    voteDate: new Date(p.voteDate as any).toISOString(), question: p.question ?? null, result: p.result ?? null,
    totals: (p.totals as Record<string, number>) || {}, measureNumber: p.measureNumber ?? null,
    memberVotes: Object.fromEntries(votes.filter((v) => v.rollcallId === p.id).map((v) => [v.pid, v.position])),
  }));
}

// One stored House roll call by its natural key, in the shape compareRollcall reads.
// Read-only. Used by the re-ingest's refresh dry run to print what differs before
// anything is written. measureNumber is null for a numberless measure (and for a
// roll call whose measure was created before Congress.gov published the bill number).
export async function dbLoadRollcall(k: { chamber: string; congress: number; session: number; roll: number }): Promise<StoredRollcall | null> {
  const [p] = await db
    .select({
      id: vrRollcalls.id, chamber: vrRollcalls.chamber, congress: vrRollcalls.congress, session: vrRollcalls.session,
      rollNumber: vrRollcalls.rollNumber, voteDate: vrRollcalls.voteDate, question: vrRollcalls.question,
      result: vrRollcalls.result, totals: vrRollcalls.totals, measureNumber: vrMeasures.number,
    })
    .from(vrRollcalls)
    .leftJoin(vrMeasures, eq(vrMeasures.id, vrRollcalls.measureId))
    .where(and(
      eq(vrRollcalls.chamber, k.chamber), eq(vrRollcalls.congress, k.congress),
      eq(vrRollcalls.session, k.session), eq(vrRollcalls.rollNumber, k.roll),
    ))
    .limit(1);
  if (!p) return null;
  const votes = await db
    .select({ pid: vrMemberVotes.politicianId, position: vrMemberVotes.position })
    .from(vrMemberVotes)
    .where(eq(vrMemberVotes.rollcallId, p.id));
  return {
    id: p.id, chamber: p.chamber, congress: Number(p.congress), session: Number(p.session), rollNumber: Number(p.rollNumber),
    voteDate: new Date(p.voteDate as any).toISOString(), question: p.question ?? null, result: p.result ?? null,
    totals: (p.totals as Record<string, number>) || {}, measureNumber: p.measureNumber ?? null,
    memberVotes: Object.fromEntries(votes.map((v) => [v.pid, v.position])),
  };
}

export async function dbSampleExecOrders(n: number, random: () => number = Math.random): Promise<StoredExec[]> {
  if (n <= 0) return [];
  const pool = await db
    .select({
      id: vrMeasures.id, measureType: vrMeasures.measureType, number: vrMeasures.number, title: vrMeasures.title,
      introducedAt: vrMeasures.introducedAt, sourceUrl: vrMeasures.sourceUrl, externalIds: vrMeasures.externalIds,
    })
    .from(vrMeasures)
    .where(and(eq(vrMeasures.measureType, "executive_order"), eq(vrMeasures.chamber, "executive")))
    .orderBy(sql`${vrMeasures.introducedAt} desc nulls last`)
    .limit(RECENT_POOL);
  const rows: StoredExec[] = pool.map((p) => ({
    id: p.id, measureType: p.measureType, number: p.number ?? null, title: p.title,
    introducedAt: p.introducedAt ? new Date(p.introducedAt as any).toISOString() : null,
    sourceUrl: p.sourceUrl, externalIds: (p.externalIds as Record<string, string>) || {},
  }));
  // Only instruments whose register document can be identified can be compared.
  return pickSample(rows.filter((r) => frDocumentNumberOf(r)), n, random);
}

// ── Live reads (each raw response is kept) ───────────────────────────────────
type RawCapture = { url: string; status: number | null; fetchedAt: string; body: string | null; error?: string };

async function capture(fetchImpl: typeof fetch, url: string, now: () => number): Promise<{ raw: RawCapture; json: any }> {
  const fetchedAt = new Date(now()).toISOString();
  try {
    const res = await fetchImpl(url, { headers: { accept: "application/json" } });
    const body = await res.text();
    let json: any = null;
    if (res.ok) { try { json = JSON.parse(body); } catch { json = null; } }
    return { raw: { url: redactUrl(url), status: res.status, fetchedAt, body }, json };
  } catch (e: any) {
    return { raw: { url: redactUrl(url), status: null, fetchedAt, body: null, error: e?.name === "TimeoutError" ? "timed out" : e?.message || String(e) }, json: null };
  }
}

// The same two Congress.gov resources the ingest reads for a House roll call,
// built into a RawVote by the ingest's own buildHouseRawVote.
export async function fetchLiveHouseRollcall(
  k: { congress: number; session: number; rollNumber: number },
  deps: { fetch: typeof fetch; apiKey: string; now?: () => number },
) {
  const now = deps.now || Date.now;
  const base = `${CONGRESS_API_BASE}/house-vote/${k.congress}/${k.session}/${k.rollNumber}`;
  const q = `?format=json&api_key=${encodeURIComponent(deps.apiKey)}`;
  const [detail, members] = await Promise.all([
    capture(deps.fetch, `${base}${q}`, now),
    capture(deps.fetch, `${base}/members${q}`, now),
  ]);
  const d = detail.json?.houseRollCallVote || detail.json?.vote || null;
  const container = members.json?.houseRollCallVoteMemberVotes || null;
  let live = null;
  if (d || container) {
    // The list row the daily ingest starts from carries the API URL as `url`; the
    // detail resource may not, so supply the same URL.
    const row = { congress: k.congress, sessionNumber: k.session, rollCallNumber: k.rollNumber, ...(d || {}), url: d?.url || base };
    live = buildHouseRawVote(row, container, "house");
  }
  return { live, raws: [detail.raw, members.raw] };
}

export async function fetchLiveFrDocument(documentNumber: string, deps: { fetch: typeof fetch; now?: () => number }) {
  const u = new URL(`${FR_DOC_BASE}/${encodeURIComponent(documentNumber)}.json`);
  for (const f of FR_FIELDS as string[]) u.searchParams.append("fields[]", f);
  const r = await capture(deps.fetch, u.toString(), deps.now || Date.now);
  return { doc: r.json && typeof r.json === "object" && r.json.document_number ? r.json : null, raws: [r.raw] };
}

// ── The parity run ───────────────────────────────────────────────────────────
export type ParityDeps = {
  fetch?: typeof fetch;
  apiKey: string | null;
  store: JsonStore | null;                                  // vr-config
  rawStore: { setJSON(key: string, value: unknown): Promise<unknown> } | null; // vr-parity-raw
  memberMap?: Record<string, string>;
  sampleRollcalls?: (n: number) => Promise<StoredRollcall[]>;
  sampleExecOrders?: (n: number) => Promise<StoredExec[]>;
  rollcalls?: number;
  execOrders?: number;
  deadline?: number | null;
  fetchTimeoutMs?: number;
  now?: () => number;
  log?: (l: string) => void;
  warn?: (l: string) => void;
};

export async function runParitySample(deps: ParityDeps) {
  const now = deps.now || Date.now;
  const log = deps.log || ((l: string) => console.log(l));
  const warn = deps.warn || ((l: string) => console.warn(l));
  const started = now();
  const runId = new Date(started).toISOString().replace(/[:.]/g, "-");
  const fetchImpl = fetchWithTimeout(deps.fetch || ((...a: Parameters<typeof fetch>) => fetch(...a)), deps.fetchTimeoutMs ?? 8000);
  const expired = () => deps.deadline != null && now() >= deps.deadline;
  const results: ParityResult[] = [];
  const errors: string[] = [];
  let stoppedEarly = false;

  const keepRaw = async (key: string, value: unknown): Promise<string | null> => {
    if (!deps.rawStore) return null;
    try { await deps.rawStore.setJSON(key, value); return key; }
    catch (e: any) { errors.push(`raw store write ${key}: ${e?.message || e}`); return null; }
  };

  // Both lanes and the sampled items run concurrently; the saved results keep
  // their original order (House roll calls, then executive orders).
  const rollResults: ParityResult[] = [];
  const rollResultsRun = async () => {
    // Roll calls (House, Congress.gov).
    const nRoll = Math.max(0, deps.rollcalls ?? 5);
    if (nRoll && !deps.apiKey) {
      errors.push("CONGRESS_GOV_API_KEY not configured — roll calls not sampled");
    } else if (nRoll) {
      let stored: StoredRollcall[] = [];
      try { stored = await (deps.sampleRollcalls || dbSampleRollcalls)(nRoll); }
      catch (e: any) { errors.push(`roll-call sample: ${e?.message || e}`); }
      const memberMap = deps.memberMap || (stored.length ? await loadMemberMap() : {});
      const collected: (ParityResult | undefined)[] = new Array(stored.length);
      let next = 0;
      const worker = async () => {
        while (next < stored.length) {
          const index = next++;
          const s = stored[index];
          if (expired()) { stoppedEarly = true; return; }
          const item = rollcallItemId(s);
          try {
            const { live, raws } = await fetchLiveHouseRollcall(s, { fetch: fetchImpl, apiKey: deps.apiKey!, now });
            const rawRef = await keepRaw(`${runId}/rollcall/house-${s.congress}-${s.session}-${s.rollNumber}.json`, {
              kind: "rollcall", item, runId, stored: s, responses: raws,
            });
            const failed = raws.find((r) => r.status == null || r.status >= 400);
            const r = compareRollcall(s, live, memberMap);
            collected[index] = { ...r, rawRef, ...(failed && !live ? { status: "error", note: `live read failed: ${failed.error || `HTTP ${failed.status}`}` } : {}) };
          } catch (e: any) {
            collected[index] = { kind: "rollcall", item, status: "error", mismatches: [], note: e?.message || String(e) };
          }
        }
      };
      await Promise.all(Array.from({ length: Math.min(4, stored.length) }, () => worker()));
      for (const r of collected) if (r) rollResults.push(r);
    }
  };
  const execResults: ParityResult[] = [];
  const execResultsRun = async () => {
    // Executive orders (Federal Register — no key needed).
    const nExec = Math.max(0, deps.execOrders ?? 2);
    if (nExec) {
      let stored: StoredExec[] = [];
      try { stored = await (deps.sampleExecOrders || dbSampleExecOrders)(nExec); }
      catch (e: any) { errors.push(`executive-order sample: ${e?.message || e}`); }
      const collected: (ParityResult | undefined)[] = new Array(stored.length);
      let next = 0;
      const worker = async () => {
        while (next < stored.length) {
          const index = next++;
          const s = stored[index];
          if (expired()) { stoppedEarly = true; return; }
          const docNo = frDocumentNumberOf(s)!;
          try {
            const { doc, raws } = await fetchLiveFrDocument(docNo, { fetch: fetchImpl, now });
            const rawRef = await keepRaw(`${runId}/exec/${docNo}-m${s.id}.json`, { kind: "exec", item: s.number, runId, stored: s, responses: raws });
            const r = compareExecOrder(s, doc);
            const failed = raws[0];
            collected[index] = { ...r, rawRef, ...(!doc && (failed.status == null || failed.status >= 400) ? { status: "error", note: `live read failed: ${failed.error || `HTTP ${failed.status}`}` } : {}) };
          } catch (e: any) {
            collected[index] = { kind: "exec", item: String(s.number || s.id), status: "error", mismatches: [], note: e?.message || String(e) };
          }
        }
      };
      await Promise.all(Array.from({ length: Math.min(4, stored.length) }, () => worker()));
      for (const r of collected) if (r) execResults.push(r);
    }
  };
  await Promise.all([rollResultsRun(), execResultsRun()]);
  results.push(...rollResults, ...execResults);

  for (const r of results) {
    if (r.status === "mismatch") warn(mismatchLine(r));
    else if (r.status !== "match") warn(`vr-parity: ${r.status.toUpperCase()} ${r.kind} ${r.item}${r.note ? ` — ${r.note}` : ""}`);
  }
  const count = (s: string) => results.filter((r) => r.status === s).length;
  const finished = now();
  const summary = {
    kind: "parity",
    runId,
    ranAt: new Date(started).toISOString(),
    finishedAt: new Date(finished).toISOString(),
    durationMs: finished - started,
    checked: results.length,
    matched: count("match"),
    mismatched: count("mismatch"),
    missing: count("missing_live") + count("missing_stored"),
    failed: count("error"),
    stoppedEarly,
    rawStore: deps.rawStore ? "vr-parity-raw" : null,
    results,
    errors,
  };
  log(`vr-parity: checked=${summary.checked} matched=${summary.matched} mismatched=${summary.mismatched} missing=${summary.missing} errors=${summary.failed + errors.length}`);
  if (deps.store) {
    try {
      await deps.store.setJSON(PARITY_LATEST_KEY, summary);
      let history: any[] = [];
      try { const h = await deps.store.get(PARITY_HISTORY_KEY, { type: "json" }); if (Array.isArray(h)) history = h; } catch { /* fresh */ }
      // History keeps the counts and the mismatches only; the full detail is in latest + the raw store.
      const brief = { ...summary, results: results.filter((r) => r.status !== "match") };
      await deps.store.setJSON(PARITY_HISTORY_KEY, [brief, ...history].slice(0, PARITY_HISTORY_MAX));
    } catch (e: any) {
      warn(`vr-parity: could not save the parity summary (${e?.message || e})`);
    }
  }
  return summary;
}

// ── Run records + the failure check ──────────────────────────────────────────

// Called by the cron wrappers after each run (or when one throws).
export async function recordRun(store: JsonStore | null, rec: Omit<RunRecord, "lastAdvancedAt">): Promise<RunRecord | null> {
  if (!store) return null;
  try {
    let prev: RunRecord | null = null;
    try { prev = await store.get(healthRunKey(rec.job), { type: "json" }); } catch { prev = null; }
    const next = nextRunRecord(prev && typeof prev === "object" ? prev : null, rec);
    await store.setJSON(healthRunKey(rec.job), next);
    return next;
  } catch (e: any) {
    console.warn(`vr-health: could not record the ${rec.job} run (${e?.message || e})`);
    return null;
  }
}

export type HealthCheckDeps = {
  store: JsonStore | null;            // vr-config
  execStateStore?: JsonStore | null;  // exec-fr-state (opened from Blobs when omitted)
  now?: () => number;
  env?: Record<string, string | undefined>;
  write?: boolean;
};

export async function checkHealth(deps: HealthCheckDeps) {
  const now = (deps.now || Date.now)();
  // EXEC_FR_DISABLED etc. may be set from the /admin engines switches (runtime-switches.mjs).
  const env = deps.env || await switchedEnv({ log: () => {} });
  const get = async (s: JsonStore | null | undefined, key: string) => {
    if (!s) return null;
    try { return await s.get(key, { type: "json" }); } catch { return null; }
  };
  let execStateStore = deps.execStateStore;
  if (execStateStore === undefined) {
    try { execStateStore = getStore(EXEC_FR_STATE_STORE) as unknown as JsonStore; } catch { execStateStore = null; }
  }
  const [latest, history, vrRun, backfillLatest, execRun, execCursor, previous] = await Promise.all([
    get(deps.store, RUN_SUMMARY_KEY),
    get(deps.store, RUN_HISTORY_KEY),
    get(deps.store, healthRunKey("vr-ingest-cron")),
    get(deps.store, BACKFILL_SUMMARY_KEY),
    get(deps.store, healthRunKey("exec-fr-cron")),
    get(execStateStore, EXEC_FR_STATE_KEY),
    get(deps.store, HEALTH_FAILURES_KEY),
  ]);
  const prevFailures: FailureRecord[] = Array.isArray(previous?.failures) ? previous.failures : [];
  const failures = evaluateHealth({
    now,
    staleHours: Number(env.VR_HEALTH_STALE_HOURS) || undefined,
    missedRunHours: Number(env.VR_HEALTH_MISSED_RUN_HOURS) || undefined,
    previous: prevFailures,
    vr: { latest, history: Array.isArray(history) ? history : [], run: vrRun },
    backfill: { enabled: env.VR_BACKFILL_ENABLED === "1", latest: backfillLatest },
    exec: { disabled: env.EXEC_FR_DISABLED === "1", run: execRun, cursor: execCursor },
  });
  const record = {
    checkedAt: new Date(now).toISOString(),
    ok: !failures.some((f) => f.severity === "error"),
    errorCount: failures.filter((f) => f.severity === "error").length,
    warningCount: failures.filter((f) => f.severity === "warning").length,
    failures,
  };
  if (deps.write !== false && deps.store) {
    try {
      await deps.store.setJSON(HEALTH_FAILURES_KEY, record);
      const known = new Set(prevFailures.map((f) => f.id));
      const onsets = failures.filter((f) => !known.has(f.id));
      if (onsets.length) {
        for (const f of onsets) console.warn(`vr-health: FAILURE ${f.id} — ${f.message}`);
        let log: any[] = [];
        try { const l = await deps.store.get(HEALTH_FAILURE_LOG_KEY, { type: "json" }); if (Array.isArray(l)) log = l; } catch { /* fresh */ }
        await deps.store.setJSON(HEALTH_FAILURE_LOG_KEY, [...onsets, ...log].slice(0, HEALTH_FAILURE_LOG_MAX));
      }
    } catch (e: any) {
      console.warn(`vr-health: could not save the failure record (${e?.message || e})`);
    }
  }
  return record;
}

// ── The health section (status endpoint + admin page) ────────────────────────
// One builder for both readers: GET /api/vr-ingest/status (bearer) and
// GET /api/admin/vr-health (the curator's Firebase login). Re-evaluates the
// failure check so the answer is current between nightly runs.
export async function healthSection(deps: { store?: JsonStore | null; execStateStore?: JsonStore | null; now?: () => number; write?: boolean } = {}) {
  let store = deps.store;
  if (store === undefined) {
    try { store = getStore(HEALTH_STORE) as unknown as JsonStore; } catch { store = null; }
  }
  let execStateStore = deps.execStateStore;
  if (execStateStore === undefined) {
    try { execStateStore = getStore(EXEC_FR_STATE_STORE) as unknown as JsonStore; } catch { execStateStore = null; }
  }
  const get = async (s: JsonStore | null | undefined, key: string) => {
    if (!s) return null;
    try { return await s.get(key, { type: "json" }); } catch { return null; }
  };
  let check: any;
  try { check = await checkHealth({ store: store ?? null, execStateStore, now: deps.now, write: deps.write }); }
  catch (e: any) { check = { error: `health check failed: ${e?.message || e}` }; }
  const [failureLog, parity, vrLatest, vrHistory, vrRun, execRun, execCursor] = await Promise.all([
    get(store, HEALTH_FAILURE_LOG_KEY),
    get(store, PARITY_LATEST_KEY),
    get(store, RUN_SUMMARY_KEY),
    get(store, RUN_HISTORY_KEY),
    get(store, healthRunKey("vr-ingest-cron")),
    get(store, healthRunKey("exec-fr-cron")),
    get(execStateStore, EXEC_FR_STATE_KEY),
  ]);
  const runs = lastSuccessfulRuns({ vrLatest, vrHistory, vrRun, execRun, execCursor });
  return {
    ...check,
    recentFailures: markResolvedOnsets(failureLog, runs, Array.isArray(check?.failures) ? check.failures.map((f: any) => f.id) : []).slice(0, 10),
    parity: parity ?? null,
    lastSuccessfulRuns: runs,
  };
}
