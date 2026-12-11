// ─────────────────────────────────────────────────────────────────────────────
// engine-heartbeat.mjs — a tiny "last run" record for the engines dashboard
// ─────────────────────────────────────────────────────────────────────────────
// Stock trades, lobbying and bill-provisions keep no run log of their own that
// /admin can read, so each writes one small doc at the end of every run:
//   rotation store (raw-ingest-rotation), key  engine-heartbeat/<job>.json
//   { job, last_started, last_finished, ok, counts, error,
//     last_ok_at, last_work_at, consecutive_failures }
// Same pattern as the raw-ingest heartbeat (raw-ingest/heartbeat.json). A run
// Netlify kills never reaches the finish write, so a stale last_finished is the
// signal. Best-effort: a write failure is logged and never fails or slows the
// run. Disabled (switched-off) and lock-held no-op runs write nothing.
// `work` marks a run that actually did something (lobbying runs with nothing
// due are normal and only move last_finished).

/** The rotation store's name (same value as ROTATION_STORE_NAME in raw-ingest-core.mjs; a test keeps them equal). */
export const HEARTBEAT_STORE_NAME = "raw-ingest-rotation";
export const HEARTBEAT_JOBS = ["ptr-trades", "lda-lobbying", "lda-bill-lobbying", "bill-provisions", "state-votes", "aipac-fec"];

export const heartbeatKey = (job) => `engine-heartbeat/${job}.json`;

const iso = (v) => { const t = Date.parse(v || ""); return Number.isFinite(t) ? new Date(t).toISOString() : null; };

export function normaliseEngineHeartbeat(doc) {
  if (!doc || typeof doc !== "object") return null;
  const counts = doc.counts && typeof doc.counts === "object" ? doc.counts : {};
  const nCounts = {};
  for (const [k, v] of Object.entries(counts)) if (Number.isFinite(Number(v))) nCounts[k] = Number(v);
  return {
    job: String(doc.job || ""),
    last_started: iso(doc.last_started),
    last_finished: iso(doc.last_finished),
    ok: doc.ok === false ? false : doc.ok === true ? true : null,
    counts: nCounts,
    error: doc.error ? String(doc.error).slice(0, 300) : null,
    last_ok_at: iso(doc.last_ok_at),
    last_work_at: iso(doc.last_work_at),
    consecutive_failures: Math.max(0, Number(doc.consecutive_failures) || 0),
    deferred: doc.deferred ? String(doc.deferred).slice(0, 300) : null,
  };
}

/** The next doc, from the previous one and a finished run. Pure. */
export function nextHeartbeat(prev, { job, started, finished, ok, counts, error, work, deferred }) {
  const p = normaliseEngineHeartbeat(prev) || { last_ok_at: null, last_work_at: null, consecutive_failures: 0, ok: null };
  const done = iso(finished) || new Date().toISOString();
  // A DEFERRED run (an API rate limit, say) is not a failure: it keeps the last
  // outcome and failure streak as they were and records why it waited.
  if (deferred) {
    // An earlier failure that was itself only a rate limit (before deferral existed) is cleared; any other stays.
    const realFail = p.ok === false && !/rate limit|HTTP 429/i.test(p.error || "");
    return {
      job, last_started: iso(started) || done, last_finished: done, ok: !realFail, counts: counts || {},
      error: realFail ? p.error || null : null, last_ok_at: p.last_ok_at, last_work_at: p.last_work_at,
      consecutive_failures: realFail ? p.consecutive_failures : 0, deferred: String(deferred).slice(0, 300),
    };
  }
  return {
    job,
    last_started: iso(started) || done,
    last_finished: done,
    ok: !!ok,
    counts: counts || {},
    error: ok ? null : String(error || "run did not finish cleanly").slice(0, 300),
    last_ok_at: ok ? done : p.last_ok_at,
    last_work_at: work ? done : p.last_work_at,
    consecutive_failures: ok ? 0 : p.consecutive_failures + 1,
    deferred: null,
  };
}

/** Write the finish record. Never throws; returns the doc written, or null. */
export async function recordEngineHeartbeat(store, job, rec, { log = (l) => console.log(l) } = {}) {
  if (!store || typeof store.setJSON !== "function") return null;
  try {
    let prev = null;
    try { prev = await store.get(heartbeatKey(job), { type: "json" }); } catch { prev = null; }
    const doc = nextHeartbeat(prev, { job, ...rec });
    await store.setJSON(heartbeatKey(job), doc);
    return doc;
  } catch (e) {
    log(`${job}: heartbeat not written — ${e?.message || e}`);
    return null;
  }
}

/** Open the rotation store lazily; null when Blobs is not available. */
export async function openHeartbeatStore() {
  try {
    const { getStore } = await import("@netlify/blobs");
    return getStore(HEARTBEAT_STORE_NAME);
  } catch { return null; }
}
