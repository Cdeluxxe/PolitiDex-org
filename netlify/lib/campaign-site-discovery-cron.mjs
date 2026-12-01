// ─────────────────────────────────────────────────────────────────────────────
// campaign-site-discovery-cron.mjs — the SCHEDULED campaign-site discovery run.
// ─────────────────────────────────────────────────────────────────────────────
// netlify/functions/discover-campaign-sites-cron.mts runs every 6 hours. A
// scheduled function may only run 30 seconds, so it checks the month's budget
// and, when there is something to spend, starts the background function
// netlify/functions/discover-campaign-sites-run.mts (15 minutes), which calls
// the offline job's own logic (campaign-site-discovery-run.mjs) on the next
// batch of page-less people:
//
//   · CAP. Each run may send up to 100 searches, or what is left of the month
//     when that is less (the shared counter in discovery-search-budget.mjs; a
//     slot is reserved before every call).
//   · EXHAUSTED. When nothing is left this month, both functions log
//     "budget exhausted, skipping" and stop before Tavily is called or any row
//     is read. The counter is per UTC month, so on the 1st the next run finds
//     a fresh month at 0 and spends again; there is no reset job.
//   · WHO. Only people with no page (after the committed file and earlier
//     scheduled finds are folded together), next in roster order, skipping
//     people a scheduled run already finished checking (`attempted`). A person
//     deferred by the cap, the budget, a Tavily refusal or the time limit is
//     not marked attempted, so a later run picks them up. Set
//     DISCOVERY_CRON_INCLUDE_WITH_PAGES=1 to re-check people who have a page.
//   · WRITES. One Blobs document (store "discovery-results", key
//     campaign-sites.json): found pages, attempted people, FEC money rows and a
//     log of runs, replaced in one conditional write of the merged document.
//     Only the rows the run considered change; a capped or stopped run never
//     drops a page. The build folds it into db/raw-ingest-discovered-2026-11.json
//     and ftm-data.js (scripts/fold-campaign-site-discovery.mjs), the same files
//     the offline job writes, merged the same way.
//   · TRIGGER. The background function only runs with a single-use ticket the
//     scheduler writes to the results store, so nobody else can start a run.
// ─────────────────────────────────────────────────────────────────────────────
import crypto from "node:crypto";
import * as B from "./discovery-search-budget.mjs";
import * as RUN from "./campaign-site-discovery-run.mjs";

export const CRON_SCHEDULE = "0 */6 * * *";
export const CRON_MAX_SEARCHES = 100;
export const CRON_BATCH_ROWS = 150;
export const CRON_TIME_LIMIT_MS = 12 * 60_000;
export const TICKET_TTL_MS = 10 * 60_000;
export const INCLUDE_WITH_PAGES_ENV = "DISCOVERY_CRON_INCLUDE_WITH_PAGES";
export const LABEL = "campaign-site discovery (scheduled)";
export const SKIP_LINE = "budget exhausted, skipping";
const ticketKey = (id) => `triggers/${id}.json`;

/** Read the month's counter (never writes) and decide whether a run goes ahead. */
export async function checkBudget(budgetStore, { env = process.env, now = new Date() } = {}) {
  const limit = B.monthlyLimit(env);
  const keyPresent = !!env.TAVILY_API_KEY;
  let status = null, why = "";
  try { status = await B.readBudget(budgetStore, { month: B.monthOf(now), limit }); }
  catch (e) { why = `budget store unreadable (${String(e?.message || e).slice(0, 120)})`; }
  const exhausted = !!status && status.remaining <= 0;
  const proceed = !!status && !exhausted && keyPresent;
  if (!why) why = exhausted ? SKIP_LINE : !keyPresent ? "TAVILY_API_KEY not set, skipping" : `this run may send up to ${Math.min(CRON_MAX_SEARCHES, status.remaining)} search(es)`;
  return { status, keyPresent, exhausted, proceed, why, line: B.startLine({ label: LABEL, status, keyPresent, proceed, why }) };
}

/** A single-use ticket for the background run. */
export async function issueTicket(resultsStore, now = Date.now()) {
  const id = crypto.randomUUID();
  await resultsStore.setJSON(ticketKey(id), { created_at: now });
  return id;
}
/** True once for a fresh ticket; it is deleted either way. */
export async function redeemTicket(resultsStore, id, now = Date.now()) {
  if (!/^[0-9a-f-]{36}$/.test(String(id || ""))) return false;
  const got = await resultsStore.getWithMetadata(ticketKey(id), { type: "json" }).catch(() => null);
  if (!got?.data) return false;
  await resultsStore.delete(ticketKey(id)).catch(() => {});
  return now - Number(got.data.created_at || 0) < TICKET_TTL_MS;
}

/** The next batch: page-less rows a scheduled run has not finished checking. */
export const pickBatch = (attempted, size = CRON_BATCH_ROWS) => (rows) => rows.filter((r) => !attempted?.[r.politician_id]).slice(0, size);

async function readResults(store) {
  const got = await store.getWithMetadata(RUN.RESULTS_KEY, { type: "json" });
  return { results: got?.data || RUN.emptyResults(), etag: got?.etag || null };
}

/**
 * One scheduled run (the background function's body). `bundledDoc` and
 * `ftmSrc` are the deployed copies of the committed files.
 */
export async function runScheduledDiscovery({ budgetStore, resultsStore, searchCache = null, env = process.env, bundledDoc, ftmSrc, log = console.log,
  fetch = globalThis.fetch, now = () => new Date(), deadline = Date.now() + CRON_TIME_LIMIT_MS, batch = CRON_BATCH_ROWS, cacheDir, fecSpacingMs, runFn = RUN.runCampaignSiteDiscovery }) {
  const check = await checkBudget(budgetStore, { env, now: now() });
  log(check.line);
  if (!check.proceed) { if (check.exhausted) log(SKIP_LINE); return { skipped: check.why, check }; }

  const { results } = await readResults(resultsStore);
  const prev = RUN.foldResults(bundledDoc, results).doc;
  const ftm = ftmSrc ? RUN.foldFecMoney(ftmSrc, results.fec_summary).src : null;
  const includeWithPages = /^(1|true|yes)$/i.test(String(env[INCLUDE_WITH_PAGES_ENV] || ""));
  const today = now().toISOString().slice(0, 10);
  const run = await runFn({ prevDoc: prev, ftmSrc: ftm, pick: pickBatch(results.attempted, batch), maxSearches: CRON_MAX_SEARCHES, includeWithPages,
    budgetStore, searchCache, env, fetch, deadline, month: B.monthOf(now()), label: LABEL, run: `discover-campaign-sites-cron ${now().toISOString()}`, log, today, cacheDir, fecSpacingMs, logStart: false });
  if (!run.rows.length) { log(`${LABEL}: every page-less person has already been checked — nothing to do`); return { skipped: "nothing left to check", run }; }

  // Conditional write of the merged document; on a conflict, re-read and merge again.
  for (let i = 0; i < 6; i++) {
    const cur = await readResults(resultsStore);
    const next = RUN.applyRunToResults(cur.results, run, { today, at: now().toISOString() });
    const res = await resultsStore.setJSON(RUN.RESULTS_KEY, next, cur.etag ? { onlyIfMatch: cur.etag } : { onlyIfNew: true });
    if (res?.modified !== false) {
      log(`${LABEL}: ${run.rows.length} considered, ${run.stats.searches} search(es) sent, ${run.stats.searches_cached || 0} cached, ${Object.keys(run.politicians).length} with pages found, ${run.notSearched.size} deferred · ${run.budget.remaining} left this month${run.searchStop ? ` · stopped: ${run.searchStop}` : ""} · results: ${Object.keys(next.politicians).length} people with pages, ${Object.keys(next.attempted).length} checked`);
      return { run, results: next };
    }
  }
  log(`${LABEL}: results document kept changing — this run's results were not written`);
  return { run, conflict: true };
}
