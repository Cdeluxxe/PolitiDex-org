// ─────────────────────────────────────────────────────────────────────────────
// discovery-search-budget.mjs — the HARD monthly search budget of the offline
// discovery job (scripts/discover-raw-ingest-sources-2026-11.mjs).
// ─────────────────────────────────────────────────────────────────────────────
// The discovery job's search stage costs one paid search-API credit per call.
// One full run once made 2,641 calls, more than twice a month's allowance, so
// every call now has to RESERVE a slot here first:
//
//   · MONTHLY. One counter per calendar month (UTC), stored in Netlify Blobs:
//     store DISCOVERY_BUDGET_STORE, key `searches/<YYYY-MM>.json`. A new month
//     reads a key that does not exist yet, so it starts at 0 by itself: there
//     is no reset job. Old months stay as an audit trail.
//   · HARD. reserve() increments the stored count BEFORE the caller sends the
//     request, with a conditional write (the blob's etag), so two runs at once
//     cannot both take the last slot, and a crash mid-call can only over-count.
//     Once the count reaches the limit, reserve() returns false for the rest of
//     the run and never touches the store again.
//   · FAIL CLOSED. If the store cannot be read or written (no site ID / token,
//     network error, the etag keeps changing), reserve() returns false: an
//     unknown budget is treated as an exhausted one.
//
// The limit is DEFAULT_MONTHLY_SEARCH_BUDGET (3,000, the Tavily account's
// monthly allowance), or the value of TAVILY_MONTHLY_BUDGET when that is a
// whole number from 1 to 10,000. Anything else falls back to 3,000.
// scripts/discovery-search-budget.mjs prints, and can reset, a month's counter.
// Used by the offline job and by the scheduled run
// (netlify/functions/discover-campaign-sites-cron.mts → …-run.mts), which
// share this one counter.
//
// Pure apart from the injected store: openBudget() takes any object with
// getWithMetadata(key, { type: "json" }) and setJSON(key, value, opts)
// returning { modified }, which @netlify/blobs stores and the tests' in-memory
// store both provide.

export const DISCOVERY_BUDGET_STORE = "discovery-search-budget";
export const DEFAULT_MONTHLY_SEARCH_BUDGET = 3000;
export const MAX_MONTHLY_SEARCH_BUDGET = 10000;
export const BUDGET_ENV = "TAVILY_MONTHLY_BUDGET";
export const DEFAULT_MAX_SEARCHES_PER_RUN = 100;
const CAS_TRIES = 8;

/** "YYYY-MM" for a date, in UTC. */
export const monthOf = (d = new Date()) => d.toISOString().slice(0, 7);
export const budgetKey = (month) => `searches/${month}.json`;

/** The monthly limit: TAVILY_MONTHLY_BUDGET when it is a whole number 1–10,000, else 3,000. */
export function monthlyLimit(env = (typeof process !== "undefined" ? process.env : {})) {
  const raw = env?.[BUDGET_ENV];
  if (raw === undefined || raw === null || String(raw).trim() === "") return DEFAULT_MONTHLY_SEARCH_BUDGET;
  const n = Number(String(raw).trim());
  return Number.isInteger(n) && n >= 1 && n <= MAX_MONTHLY_SEARCH_BUDGET ? n : DEFAULT_MONTHLY_SEARCH_BUDGET;
}

/**
 * The one line every run logs first: what is left this month, whether the
 * search key is present, and whether the run goes ahead.
 */
export function startLine({ label = "campaign-site discovery", status, keyPresent, proceed, why = "" }) {
  const left = status ? `${status.remaining} of ${status.limit} searches left this month (${status.month}, UTC; ${status.used} used)` : "searches left this month: unknown (budget store unreadable)";
  return `${label}: ${left} · TAVILY_API_KEY present: ${keyPresent ? "yes" : "no"} · proceeding: ${proceed ? "yes" : "no"}${why ? ` — ${why}` : ""}`;
}

/**
 * The per-run cap from the command line: `--no-search` → 0; `--max-searches N`
 * (a whole number ≥ 0) → N; otherwise DEFAULT_MAX_SEARCHES_PER_RUN. Never
 * Infinity: a run without the flag is capped too.
 */
export function perRunCap(argv = []) {
  if (argv.includes("--no-search")) return 0;
  const i = argv.indexOf("--max-searches");
  if (i < 0) return DEFAULT_MAX_SEARCHES_PER_RUN;
  const n = Number(argv[i + 1]);
  if (!Number.isInteger(n) || n < 0) throw new Error(`--max-searches needs a whole number ≥ 0 (got ${JSON.stringify(argv[i + 1])})`);
  return n;
}

const usedOf = (doc) => (Number.isFinite(Number(doc?.used)) ? Math.max(0, Math.trunc(Number(doc.used))) : 0);

/** One month's stored counter, or a zero one when the month has none yet. */
export async function readBudget(store, { month = monthOf(), limit = monthlyLimit() } = {}) {
  const got = await store.getWithMetadata(budgetKey(month), { type: "json" });
  const used = usedOf(got?.data);
  return { month, limit, used, remaining: Math.max(0, limit - used), etag: got?.etag ?? null, doc: got?.data ?? null };
}

/**
 * Open this month's budget for one run. Returns:
 *   · status()  — { month, limit, used, remaining, run_cap, run_used, stopped }
 *   · reserve() — Promise<boolean>: true = one slot is now counted and the
 *     caller may send ONE request; false = no slot (run cap, monthly limit, or
 *     an unreadable store), and every later call is false too.
 * Calls are serialised, so concurrent workers in one run never race each other.
 */
export async function openBudget(store, { month = monthOf(), limit = monthlyLimit(), runCap = DEFAULT_MAX_SEARCHES_PER_RUN, run = "", now = () => new Date(), log = () => {} } = {}) {
  let last = { used: 0, remaining: 0 };
  let stopped = null;
  let runUsed = 0;
  try {
    const b = await readBudget(store, { month, limit });
    last = b;
    if (b.remaining <= 0) stopped = `monthly search budget reached (${b.used} of ${limit} in ${month})`;
  } catch (e) {
    stopped = `search budget store unreadable (${String(e?.message || e).slice(0, 120)}) — searching disabled`;
  }
  if (!stopped && runCap <= 0) stopped = "per-run search cap is 0";

  const tryReserve = async () => {
    if (stopped) return false;
    if (runUsed >= runCap) { stopped = `per-run search cap reached (${runCap})`; return false; }
    for (let i = 0; i < CAS_TRIES; i++) {
      let b;
      try { b = await readBudget(store, { month, limit }); } catch (e) { stopped = `search budget store unreadable (${String(e?.message || e).slice(0, 120)})`; return false; }
      last = b;
      if (b.remaining <= 0) { stopped = `monthly search budget reached (${b.used} of ${limit} in ${month})`; return false; }
      const next = { month, limit, used: b.used + 1, updated_at: now().toISOString(), last_run: run || null, first_at: b.doc?.first_at || now().toISOString() };
      let res;
      try {
        res = await store.setJSON(budgetKey(month), next, b.etag ? { onlyIfMatch: b.etag } : { onlyIfNew: true });
      } catch (e) { stopped = `search budget store unwritable (${String(e?.message || e).slice(0, 120)})`; return false; }
      if (res && res.modified === false) continue; // someone else wrote first: read again
      runUsed++;
      last = { used: next.used, remaining: Math.max(0, limit - next.used) };
      return true;
    }
    stopped = "search budget store kept changing under this run — searching stopped";
    log(`search budget: ${stopped}`);
    return false;
  };
  let chain = Promise.resolve();
  const reserve = () => { const p = chain.then(tryReserve); chain = p.catch(() => false); return p; };
  const status = () => ({ month, limit, used: last.used, remaining: last.remaining, run_cap: runCap, run_used: runUsed, stopped });
  return { reserve, status };
}

/** An in-memory store with the same conditional-write contract (tests, dry runs). */
export function memoryBudgetStore() {
  const m = new Map();
  let n = 0;
  return {
    _map: m,
    async getWithMetadata(key) { const v = m.get(key); return v ? { data: JSON.parse(v.body), etag: v.etag, metadata: {} } : null; },
    async setJSON(key, value, opts = {}) {
      const cur = m.get(key);
      if (opts.onlyIfNew && cur) return { modified: false };
      if (opts.onlyIfMatch && (!cur || cur.etag !== opts.onlyIfMatch)) return { modified: false };
      const etag = `"e${++n}"`;
      m.set(key, { body: JSON.stringify(value), etag });
      return { modified: true, etag };
    },
    async delete(key) { m.delete(key); },
  };
}
