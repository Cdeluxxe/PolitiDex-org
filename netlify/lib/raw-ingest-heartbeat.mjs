// ─────────────────────────────────────────────────────────────────────────────
// raw-ingest-heartbeat.mjs — a tiny finish record for the admin stall flag
// ─────────────────────────────────────────────────────────────────────────────
// The raw-ingest cron (every 5 min) writes one small doc in the rotation
// store (RAW_INGEST_HEARTBEAT_KEY) at job start and again when a run actually
// finishes (normal end, hard stop, or deferred work). Netlify killing a frozen
// run never reaches the finish write, so a stale last_finish_at is the direct
// signal that runs are not completing. Existing rotation-state updated_at and
// the campaign-pages run list are not used: the former is written mid-run,
// before the step that recently froze, and the latter only covers one lane.
// Writes are best-effort and never fail the run. Pure helpers below; I/O is
// in writeRawIngestHeartbeat.

/** Rotation-store key for the raw-ingest start / finish heartbeat. */
export const RAW_INGEST_HEARTBEAT_KEY = "raw-ingest/heartbeat.json";
/** Warn when no run has finished in this long (~4 missed 5-minute runs). */
export const HEARTBEAT_STALE_MS = 20 * 60_000;
/** Recent finishes kept on the doc. */
export const HEARTBEAT_RECENT_MAX = 12;
/** Fire the "hard stop or slow" line once at least this many of the recent finishes qualify. */
export const HEARTBEAT_SLOW_MIN = 3;

const OUTCOMES = new Set(["ok", "hard_stop", "deferred", "slow"]);

export function normaliseHeartbeat(doc) {
  if (!doc || typeof doc !== "object") {
    return { last_finish_at: null, last_start_at: null, last_outcome: null, last_duration_ms: null, recent: [] };
  }
  const recent = (Array.isArray(doc.recent) ? doc.recent : [])
    .filter((r) => r && r.at)
    .map((r) => ({
      at: r.at,
      duration_ms: Number.isFinite(Number(r.duration_ms)) ? Number(r.duration_ms) : null,
      outcome: OUTCOMES.has(r.outcome) ? r.outcome : "ok",
    }))
    .slice(-HEARTBEAT_RECENT_MAX);
  return {
    last_finish_at: doc.last_finish_at || null,
    last_start_at: doc.last_start_at || null,
    last_outcome: OUTCOMES.has(doc.last_outcome) ? doc.last_outcome : (doc.last_outcome ? "ok" : null),
    last_duration_ms: Number.isFinite(Number(doc.last_duration_ms)) ? Number(doc.last_duration_ms) : null,
    recent,
  };
}

/** Mark that a run has started. Keeps any previous finish fields. */
export function recordHeartbeatStart(existing, { at } = {}) {
  const d = normaliseHeartbeat(existing);
  if (at) d.last_start_at = at;
  return d;
}

/** Record a completed run (normal finish, hard stop, or deferred). */
export function recordHeartbeatFinish(existing, { at, duration_ms, outcome, started_at } = {}) {
  const d = normaliseHeartbeat(existing);
  if (!at) return d;
  d.last_finish_at = at;
  if (started_at) d.last_start_at = started_at;
  d.last_outcome = OUTCOMES.has(outcome) ? outcome : "ok";
  d.last_duration_ms = Number.isFinite(Number(duration_ms)) ? Number(duration_ms) : null;
  d.recent = [...d.recent, { at, duration_ms: d.last_duration_ms, outcome: d.last_outcome }].slice(-HEARTBEAT_RECENT_MAX);
  return d;
}

/**
 * Classify a finished run from its report. hard_stop wins, then deferred
 * pages or politicians, then a duration over the run budget, else ok.
 */
export function heartbeatOutcome(report, durationMs) {
  if (report && report.hard_stop) return "hard_stop";
  const deferred = Math.max(
    Number(report?.score_gate?.deferred) || 0,
    Number(report?.stated_positions?.deferred) || 0,
  );
  if (deferred > 0) return "deferred";
  const dur = Number.isFinite(Number(durationMs)) ? Number(durationMs) : Number(report?.duration_ms);
  const budget = Number(report?.budget_ms);
  if (Number.isFinite(dur) && Number.isFinite(budget) && dur > budget) return "slow";
  return "ok";
}

function ageLabel(ms) {
  const min = Math.max(1, Math.round(ms / 60_000));
  if (min >= 120) return `${Math.round(min / 60)} h`;
  return `${min} min`;
}

/**
 * Stale lines for quality.stale. Missing / empty heartbeat → no warning
 * (first deploy has not written one yet). A last_start_at with no finish
 * uses the start time as the "no run has finished" reference.
 */
export function rawIngestStallWarnings(heartbeat, nowMs) {
  if (!heartbeat || typeof heartbeat !== "object") return [];
  const d = normaliseHeartbeat(heartbeat);
  const finish = Date.parse(d.last_finish_at || "");
  const start = Date.parse(d.last_start_at || "");
  const hasFinish = Number.isFinite(finish);
  const hasStart = Number.isFinite(start);
  if (!hasFinish && !hasStart) return [];
  const out = [];
  const age = hasFinish ? nowMs - finish : nowMs - start;
  if (Number.isFinite(age) && age > HEARTBEAT_STALE_MS) {
    out.push(`raw-ingest: no run has finished in ${ageLabel(age)} (runs may be timing out)`);
  }
  if (d.recent.length >= HEARTBEAT_SLOW_MIN) {
    const bad = d.recent.filter((r) => r.outcome === "hard_stop" || r.outcome === "slow").length;
    if (bad >= HEARTBEAT_SLOW_MIN) {
      out.push(`raw-ingest: ${bad} of last ${d.recent.length} runs hit the hard stop or were slow`);
    }
  }
  return out;
}

/**
 * Best-effort start or finish write. Swallows every error (unreadable store,
 * missing setJSON, write failure) and returns the doc or null. Never throws.
 */
export async function writeRawIngestHeartbeat(store, kind, payload = {}) {
  if (!store) return null;
  try {
    let existing = null;
    try {
      existing = await store.get(RAW_INGEST_HEARTBEAT_KEY, { type: "json" });
      if (typeof existing === "string") { try { existing = JSON.parse(existing); } catch { existing = null; } }
    } catch { existing = null; }
    const next = kind === "start"
      ? recordHeartbeatStart(existing, payload)
      : recordHeartbeatFinish(existing, payload);
    if (typeof store.setJSON === "function") await store.setJSON(RAW_INGEST_HEARTBEAT_KEY, next);
    return next;
  } catch {
    return null;
  }
}
