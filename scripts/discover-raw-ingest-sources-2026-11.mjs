#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// discover-raw-ingest-sources-2026-11.mjs — the OFFLINE discovery job for the
// raw-ingest URL resolver's step 5.
//
// For every tier-3 roster row still page-less after steps 1–4, find the
// politician's own campaign / personal site, their own YouTube channel, and
// interviews / statements about them alone, and keep only what passes the
// rules in netlify/lib/raw-ingest-discovery.mjs. Writes
// db/raw-ingest-discovered-2026-11.json: each kept URL with its source type,
// how it was found and every reason it was accepted, plus counts of what was
// refused and why. The roster build reads that committed file; this job is
// never imported by the cron, the planner or the pull path.
//
// SOURCES, in order (an own site or channel always wins over an interview):
//   1. FEC — federal candidates: the candidate's principal campaign
//      committee's own `website` field (api.open.fec.gov, FEC_API_KEY).
//      Matched on office + state (+ House district) + name, exactly one FEC
//      candidate. While that committee is open, its FEC money summary (total
//      receipts, total disbursements, cash on hand, coverage end of the last
//      report) is kept too and written to the FTM_FEC_SUMMARY block of
//      ftm-data.js — only for people with no newer money figure on their
//      profile (netlify/lib/fec-money-summary.mjs).
//   2. Open States — state legislators and statewide officials: the person's
//      current record (github.com/openstates/people, open data). Links that
//      are not legislature / government / social pages are own-site
//      candidates; `ids.youtube` is a channel candidate. Exactly one record.
//   3. Their verified own site — its issues / priorities pages and the
//      YouTube channel it links.
//   4. Tavily search (TAVILY_API_KEY), only for rows with no own site from 1–3,
//      one query per person: own sites, channels, own-channel videos and
//      interview / podcast pages in the results, each checked like the rest.
// Every candidate page is fetched and verified (names them in full, mentions
// their office and state, not parked, not a multi-candidate piece). Rows whose
// name another politician on the site shares are skipped (never resolvable).
//
// Flags: --only pid,pid · --limit N · --no-search · --max-searches N ·
//        --concurrency N (default 6) · --fresh (ignore the fetch cache) ·
//        --seed file.json · --merge · --include-with-pages
//
// WHO IS CONSIDERED. By default only politicians with NO page in the rotation:
// tier-3 rows page-less after steps 1–4 that the committed discovered file does
// not give a page either. Anyone with at least one page is skipped.
// --include-with-pages also re-checks the rows step 5 already serves (the old
// behaviour). Results are always MERGED into the committed file: only the rows
// this run considered are replaced, so a narrowed or budget-capped run never
// drops anybody else's entries. A row that needed a search but was not
// searched (cap or budget) keeps its previous entry.
//
// SEARCH BUDGET (netlify/lib/discovery-search-budget.mjs). Every search-API
// call first reserves a slot in a monthly counter in Netlify Blobs (store
// "discovery-search-budget", key searches/<YYYY-MM>.json, UTC month): a hard
// limit of 3,000 per calendar month (TAVILY_MONTHLY_BUDGET, 1–10,000, overrides
// it). The scheduled run (netlify/functions/discover-campaign-sites-cron.mts)
// spends from the same counter. --max-searches N caps one run and defaults to 100; a run never
// goes past what is left of the month. A cached search costs nothing and
// reserves nothing; a search request is sent once, never retried. When the
// budget or cap is hit, no further search request is sent; the run finishes the
// pages already in hand and writes once. Needs NETLIFY_SITE_ID and
// NETLIFY_AUTH_TOKEN (or NETLIFY_API_TOKEN); without them searching is off
// (fail closed). See scripts/discovery-search-budget.mjs to read or reset it.
//   --seed: { "<pid>": ["<home page>", "<issues page>", …] } — addresses found
//     by a manual web search (when the search API is unavailable). Each is
//     judged exactly like a search result (found_by "search"); the first must
//     verify as their own site before the others are read as its issues pages.
//     A host listed for that person in db/own-campaign-hosts.json (hand-checked
//     as their own campaign site) counts as listed, as an FEC / Open States
//     link would; any other host must still name them.
//   --merge (with --only): write the run's results into the committed file,
//     replacing only the --only politicians' entries; everyone else is kept.
// The fetch / search cache lives in the OS temp directory, never the repo;
// successful searches are also kept in the Blobs store "discovery-search-cache"
// (shared with the scheduled run), so a search is never paid for twice.
// The scheduled run's results (Blobs "discovery-results") are folded into the
// committed file before rows are chosen, so this job sees the same page-less set.
// The logic itself lives in netlify/lib/campaign-site-discovery-run.mjs.
//
//   node scripts/discover-raw-ingest-sources-2026-11.mjs
// ═══════════════════════════════════════════════════════════════════════════
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(root, "db/raw-ingest-discovered-2026-11.json");
const FTM = path.join(root, "ftm-data.js");
const arg = (k, d = null) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const flag = (k) => process.argv.includes(k);
const ONLY = arg("--only") ? new Set(arg("--only").split(",")) : null;
const LIMIT = Number(arg("--limit", 0)) || Infinity;
const B = await import(pathToFileURL(path.join(root, "netlify/lib/discovery-search-budget.mjs")).href);
const RUN = await import(pathToFileURL(path.join(root, "netlify/lib/campaign-site-discovery-run.mjs")).href);
const M = await import(pathToFileURL(path.join(root, "netlify/lib/fec-money-summary.mjs")).href);
const MAX_SEARCHES = B.perRunCap(process.argv);
const INCLUDE_WITH_PAGES = flag("--include-with-pages");
const CONCURRENCY = Number(arg("--concurrency", 6)) || 6;
const SEED = arg("--seed") ? JSON.parse(fs.readFileSync(path.resolve(arg("--seed")), "utf8")) : null;
const MERGE = flag("--merge");

// Blobs: the monthly counter, the shared search cache and the scheduled run's
// results. Without NETLIFY_SITE_ID + a token there is no counter, so searching
// is off (fail closed); the rest of the run still works.
const siteID = process.env.NETLIFY_SITE_ID || process.env.SITE_ID;
const token = process.env.NETLIFY_AUTH_TOKEN || process.env.NETLIFY_API_TOKEN;
let budgetStore = null, searchCache = null, results = null;
if (siteID && token) {
  const { getStore } = await import("@netlify/blobs");
  budgetStore = getStore({ name: B.DISCOVERY_BUDGET_STORE, siteID, token, consistency: "strong" });
  const sc = getStore({ name: RUN.SEARCH_CACHE_STORE, siteID, token });
  searchCache = { get: (k) => sc.get(k, { type: "json" }), set: (k, v) => sc.setJSON(k, v) };
  try { results = await getStore({ name: RUN.RESULTS_STORE, siteID, token, consistency: "strong" }).get(RUN.RESULTS_KEY, { type: "json" }); }
  catch (e) { console.error(`scheduled-run results unreadable (${String(e?.message || e).slice(0, 120)}) — using the committed file alone`); }
}

const committed = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : { politicians: {} };
const folded = RUN.foldResults(committed, results);
if (folded.added || folded.replaced) console.error(`scheduled-run results: ${folded.added} added, ${folded.replaced} replaced before choosing rows`);
const PREV = folded.doc;
const ftmBase = fs.readFileSync(FTM, "utf8");
const ftmSrc = RUN.foldFecMoney(ftmBase, results?.fec_summary).src;

const run = await RUN.runCampaignSiteDiscovery({
  prevDoc: PREV, ftmSrc, only: ONLY, limit: LIMIT, maxSearches: MAX_SEARCHES, includeWithPages: INCLUDE_WITH_PAGES,
  concurrency: CONCURRENCY, seed: SEED, budgetStore, searchCache, fresh: flag("--fresh"),
  label: "campaign-site discovery (offline)", run: `discover-raw-ingest ${new Date().toISOString()}`,
});
const { politicians, refusedSample, fecMerge, runInfo, skippedWithPages } = run;
const doc = {
  _note: "Sources DISCOVERED for the raw-ingest URL resolver's step 5 (netlify/lib/raw-ingest-resolve.mjs resolveDiscovered) by the offline job scripts/discover-raw-ingest-sources-2026-11.mjs, under the rules in netlify/lib/raw-ingest-discovery.mjs. Only tier-3 rows page-less after steps 1–4 were searched. Each URL carries its source type, how it was found (`found_by`: fec / open_states / own_site / search) and `accepted_because` (every check it passed). `refused` counts what was turned down and why; `refused_sample` lists some. The roster build reads this file; the cron never searches or fetches for it. Re-run the job to refresh; never edited by hand.",
  version: (await import(pathToFileURL(path.join(root, "netlify/lib/raw-ingest-discovery.mjs")).href)).DISCOVERY_VERSION,
  run_on: runInfo.run_on,
  summary: run.summary,
  refused: run.refused,
  refused_sample: refusedSample,
  politicians,
};
// Every write is a MERGE into the committed file (RUN.mergePoliticians): rows
// this run did not consider keep their entry, and a row that needed a search
// and did not get one keeps its previous entry, so a capped run never drops
// anything. Files are written once, at the end, through a temp file and a
// rename, so an interrupted run leaves the committed files as they were.
const writeAtomic = (file, text) => { const tmp = `${file}.tmp-${process.pid}`; fs.writeFileSync(tmp, text); fs.renameSync(tmp, file); };
if (MERGE && ONLY) {
  // Partial run merged into the committed file: only the --only politicians'
  // entries are replaced; the rest of the file (and its full-run summary) stays.
  const sorted = RUN.mergePoliticians(PREV.politicians, run);
  const out = { ...PREV, summary: { ...PREV.summary, ...RUN.totalsOf(sorted) }, partial_runs: [...(PREV.partial_runs || []), runInfo], politicians: sorted };
  writeAtomic(OUT, JSON.stringify(out, null, 1) + "\n");
  console.log(JSON.stringify({ run: runInfo, politicians, refused_sample: refusedSample }, null, 1));
  console.log(`merged ${Object.keys(politicians).length} politician(s) into ${path.relative(root, OUT)}`);
} else if (ONLY || LIMIT !== Infinity) {
  console.log(JSON.stringify({ summary: doc.summary, run: runInfo, politicians, refused: doc.refused, refused_sample: refusedSample.slice(0, 120), ...(fecMerge ? { fec_money: { ...fecMerge.outcome, rows: Object.fromEntries(fecMerge.outcome.attached.map((p) => [p, fecMerge.table[p]])) } } : {}) }, null, 1));
  console.log("(--only / --limit: nothing written)");
} else {
  const sorted = RUN.mergePoliticians(PREV.politicians, run);
  const out = { ...doc, summary: { ...doc.summary, ...(INCLUDE_WITH_PAGES ? { include_with_pages: true } : { skipped_with_pages: skippedWithPages }), ...RUN.totalsOf(sorted) }, politicians: sorted };
  writeAtomic(OUT, JSON.stringify(out, null, 1) + "\n");
  if (fecMerge || ftmSrc !== ftmBase) writeAtomic(FTM, fecMerge ? M.replaceFecSummaryBlock(ftmSrc, fecMerge.table) : ftmSrc);
  console.log(`discovered: ${JSON.stringify(out.summary)} → ${path.relative(root, OUT)}`);
}
