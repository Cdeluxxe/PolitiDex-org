// ─────────────────────────────────────────────────────────────────────────────
// campaign-site-discovery-run.mjs — ONE run of the campaign-site discovery job
// (the raw-ingest URL resolver's step 5), shared by:
//   · the offline job, scripts/discover-raw-ingest-sources-2026-11.mjs, which
//     writes the results into the committed files (merge + temp-file rename);
//   · the scheduled run, netlify/functions/discover-campaign-sites-run.mts,
//     which merges them into one Netlify Blobs document that the build folds
//     into the same files (scripts/fold-campaign-site-discovery.mjs).
//
// The rules are unchanged from the offline job: every candidate page is
// fetched and verified by netlify/lib/raw-ingest-discovery.mjs (names them in
// full, mentions their office and state, not a party / shared / news / third-
// party site), FEC and Open States records come first, and Tavily is searched
// once per person only when no own site was found. This module never writes a
// file in the repo and never touches the Locker: it returns what it found.
//
// SEARCH BUDGET (discovery-search-budget.mjs): every Tavily call first reserves
// a slot in the shared monthly counter; the run's cap is `maxSearches` and it
// never goes past what is left of the month. A cached search costs nothing and
// reserves nothing; a request is sent once, never retried. 401 / 403 / 429 /
// 432 / 433 from Tavily stop searching for the rest of the run.
//
// FIRST-PERSON sources (step 3c): after the campaign-site search, each row
// considered also gets the first-person queries of raw-ingest-discovery.mjs
// (official site, press releases / statements, floor remarks / speeches, and
// posts on their own social accounts). Same budget, same single search call,
// at most `firstPersonSearches` per run. What they find is checked by
// classifyFirstPerson / verifyFirstPerson and kept in the politician's
// `first_person` list (never in `urls`, so the resolver is unchanged).
//
// The CACHE: page / API fetches are cached in `cacheDir` (OS temp). Successful
// searches are also kept in `searchCache` (a Blobs store) when one is given, so
// a search that succeeded once — offline or scheduled — is never paid for again.
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import vm from "node:vm";
import zlib from "node:zlib";
import { execFileSync } from "node:child_process";
import * as B from "./discovery-search-budget.mjs";
import * as D from "./raw-ingest-discovery.mjs";
import * as R from "./raw-ingest-resolve.mjs";
import * as M from "./fec-money-summary.mjs";
import SHARE_INDEX from "../../db/share-index.json" with { type: "json" };
import OWN_CAMPAIGN_HOSTS from "../../db/own-campaign-hosts.json" with { type: "json" };

export const UA = "PolitiDex raw-ingest discovery (+https://politidex.fyi/crawler)";
export const TAVILY_STOP_STATUSES = [401, 403, 429, 432, 433];
export const SEARCH_CACHE_STORE = "discovery-search-cache";
export const DEFAULT_CACHE_DIR = path.join(os.tmpdir(), "pdx-raw-ingest-discovery-cache");
const EXCLUDE = ["ballotpedia.org", "wikipedia.org", "facebook.com", "x.com", "twitter.com", "instagram.com", "linkedin.com", "tiktok.com", "votesmart.org", "justfacts.votesmart.org", "opensecrets.org", "fec.gov", "followthemoney.org", "govtrack.us", "vote411.org", "ballotready.org", "rocketreach.co", "zoominfo.com"];
const hashKey = (s) => crypto.createHash("sha1").update(s).digest("hex");
export const searchCacheKey = (cacheKey) => `tavily/${hashKey(cacheKey)}.json`;
// First-person queries (step 3c) a run may send or read from cache.
export const FIRST_PERSON_SEARCHES_PER_RUN = 40;

/** The roster the resolver builds WITHOUT step 5 (its page-less rows are step 5's input). */
let _core = null;
export async function loadResolverRoster() {
  if (_core) return _core;
  process.env.PDX_RAW_INGEST_NO_DISCOVERED = "1";
  _core = await import("./raw-ingest-core.mjs");
  return _core;
}

/** Rows that have at least one page in a discovered-sources document. */
export const hasDiscoveredPage = (doc, pid) => (doc?.politicians?.[pid]?.urls || []).length > 0;

/** The hand-verified filing on a profile, read from ftm-data.js with its FEC block emptied. */
export function handFilingsFrom(ftmSrc) {
  const src = M.replaceFecSummaryBlock(ftmSrc, {});
  const at = src.indexOf("    var FTM_DATA = ["), end = src.indexOf("    // Small escapers so the funding UI is safe", at);
  const win = {};
  win.window = win;
  vm.runInContext(src.slice(at, end), vm.createContext(win), { filename: "ftm-data.js#accessors" });
  return (pid) => win._pdxFinanceFiling(pid);
}

/**
 * Every write is a MERGE: rows the run did not consider keep their entry. A
 * considered row is replaced by this run's result, except a row that needed a
 * search and did not get one and found nothing else: it keeps its previous
 * entry, so a capped or stopped run never drops a page.
 */
export function mergePoliticians(prevPoliticians, run) {
  const merged = { ...(prevPoliticians || {}) };
  for (const pid of run.considered) if (!(run.notSearched.has(pid) && !run.politicians[pid])) delete merged[pid];
  Object.assign(merged, run.politicians);
  return Object.fromEntries(Object.keys(merged).sort().map((k) => [k, merged[k]]));
}

export const totalsOf = (pols) => { const all = Object.values(pols).flatMap((p) => p.urls);
  return { politicians: Object.keys(pols).length, urls: all.length, own_site: all.filter((e) => e.source_class === "own_site").length, youtube: all.filter((e) => e.source_class === "youtube").length, direct_statement: all.filter((e) => e.source_class === "direct_statement").length,
    first_person: Object.values(pols).reduce((n, p) => n + (p.first_person || []).length, 0) }; };
/** Does a discovered entry carry anything (campaign pages or first-person sources)? */
const hasFinds = (e) => (e?.urls || []).length > 0 || (e?.first_person || []).length > 0;

// ── The scheduled run's results document (Netlify Blobs) ────────────────────
export const RESULTS_STORE = "discovery-results";
export const RESULTS_KEY = "campaign-sites.json";
export const emptyResults = () => ({ version: 1, updated_at: null, politicians: {}, attempted: {}, fec_summary: {}, runs: [] });

/**
 * The results document after one scheduled run. Same merge as the offline
 * write: only the rows the run considered change; a row deferred by the cap,
 * the budget or a refusal keeps its previous entry and is not marked attempted,
 * so a later run picks it up again. Attached FEC money rows are added.
 */
export function applyRunToResults(results, run, { today, at = new Date().toISOString(), keepRuns = 60 } = {}) {
  const r = { ...emptyResults(), ...(results || {}) };
  const politicians = { ...(r.politicians || {}) };
  const attempted = { ...(r.attempted || {}) };
  for (const pid of run.considered) {
    if (!run.notSearched.has(pid)) attempted[pid] = today;
    if (run.notSearched.has(pid) && !run.politicians[pid]) continue;
    delete politicians[pid];
  }
  for (const [pid, e] of Object.entries(run.politicians)) politicians[pid] = { ...e, discovered_on: today };
  const fec_summary = { ...(r.fec_summary || {}) };
  for (const pid of run.fecMerge?.outcome.attached || []) fec_summary[pid] = run.fecMerge.table[pid];
  const sort = (o) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]));
  return { ...r, version: 1, updated_at: at, politicians: sort(politicians), attempted: sort(attempted), fec_summary: sort(fec_summary), runs: [...(r.runs || []), run.runInfo].slice(-keepRuns) };
}

/** The last day the committed file was written (full run or a merged partial run). */
const committedOn = (doc) => [doc?.run_on, ...(doc?.partial_runs || []).map((p) => p.run_on)].filter(Boolean).sort().at(-1) || "";

/**
 * Fold the scheduled run's results into a committed discovered-sources doc. A
 * scheduled entry fills a person the committed file gives no page, or replaces
 * an entry the committed file last wrote BEFORE the scheduled run found it.
 * Nothing is ever removed. Returns { doc, added, replaced }.
 */
export function foldResults(doc, results) {
  const pols = { ...(doc?.politicians || {}) };
  const since = committedOn(doc);
  let added = 0, replaced = 0;
  for (const [pid, e] of Object.entries(results?.politicians || {})) {
    if (!hasFinds(e)) continue;
    const cur = pols[pid];
    if (!hasFinds(cur)) { pols[pid] = e; added++; }
    else if (e.discovered_on && e.discovered_on > since && JSON.stringify(cur) !== JSON.stringify(e)) { pols[pid] = e; replaced++; }
  }
  const politicians = Object.fromEntries(Object.keys(pols).sort().map((k) => [k, pols[k]]));
  return { doc: { ...(doc || {}), politicians }, added, replaced };
}

/** ftm-data.js with the scheduled run's FEC money rows merged in (newer coverage wins). */
export function foldFecMoney(ftmSrc, fecSummary) {
  const found = Object.entries(fecSummary || {});
  if (!found.length) return { src: ftmSrc, attached: [] };
  const merge = M.mergeFecSummaries(M.readFecSummaryBlock(ftmSrc), new Map(found), handFilingsFrom(ftmSrc));
  return { src: M.replaceFecSummaryBlock(ftmSrc, merge.table), attached: merge.outcome.attached };
}

// ── A tiny zip reader, for when there is no `unzip` binary (Netlify Functions) ──
function readZipEntries(buf, want) {
  const sig = (o) => buf.readUInt32LE(o);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 70_000); i--) if (sig(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("zip: no end-of-central-directory record");
  let count = buf.readUInt16LE(eocd + 10), cd = buf.readUInt32LE(eocd + 16);
  if (count === 0xffff || cd === 0xffffffff) {
    const loc = eocd - 20;
    if (loc < 0 || sig(loc) !== 0x07064b50) throw new Error("zip: zip64 locator missing");
    const z = Number(buf.readBigUInt64LE(loc + 8));
    if (sig(z) !== 0x06064b50) throw new Error("zip: zip64 record missing");
    count = Number(buf.readBigUInt64LE(z + 32));
    cd = Number(buf.readBigUInt64LE(z + 48));
  }
  const out = [];
  for (let i = 0, o = cd; i < count; i++) {
    if (sig(o) !== 0x02014b50) throw new Error("zip: bad central directory entry");
    const method = buf.readUInt16LE(o + 10);
    let comp = buf.readUInt32LE(o + 20), size = buf.readUInt32LE(o + 24), local = buf.readUInt32LE(o + 42);
    const nl = buf.readUInt16LE(o + 28), el = buf.readUInt16LE(o + 30), cl = buf.readUInt16LE(o + 32);
    const name = buf.toString("utf8", o + 46, o + 46 + nl);
    if (size === 0xffffffff || comp === 0xffffffff || local === 0xffffffff) {
      for (let e = o + 46 + nl; e < o + 46 + nl + el;) {
        const id = buf.readUInt16LE(e), len = buf.readUInt16LE(e + 2);
        if (id === 0x0001) { let p = e + 4; if (size === 0xffffffff) { size = Number(buf.readBigUInt64LE(p)); p += 8; } if (comp === 0xffffffff) { comp = Number(buf.readBigUInt64LE(p)); p += 8; } if (local === 0xffffffff) local = Number(buf.readBigUInt64LE(p)); }
        e += 4 + len;
      }
    }
    o += 46 + nl + el + cl;
    if (!want(name)) continue;
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const data = buf.subarray(start, start + comp);
    out.push({ name, text: (method === 8 ? zlib.inflateRawSync(data) : data).toString("utf8") });
  }
  return out;
}
const OPEN_STATES_ENTRY = /^people-main\/data\/[^/]+\/(?:legislature|executive)\/[^/]+\.yml$/;
/** Unpack the Open States people archive into `dir` (the `unzip` binary when present). */
export function unpackOpenStates(zip, dir) {
  try { execFileSync("unzip", ["-q", "-o", zip, "people-main/data/*/legislature/*", "people-main/data/*/executive/*", "-d", dir], { stdio: "pipe" }); return "unzip"; }
  catch (e) { if (e?.code !== "ENOENT") throw e; }
  for (const { name, text } of readZipEntries(fs.readFileSync(zip), (n) => OPEN_STATES_ENTRY.test(n))) {
    const file = path.join(dir, ...name.split("/"));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
  return "js";
}

/**
 * One discovery run. Options:
 *   prevDoc          the discovered-sources doc this run merges into (decides who is page-less)
 *   ftmSrc           ftm-data.js text (FEC money merge); null → no money merge
 *   only             Set of pids · limit N · pick(rows) → rows (the scheduled run's batch)
 *   includeWithPages also re-check rows that already have a page
 *   maxSearches      the per-run cap (never past what is left of the month)
 *   budgetStore      the monthly counter's store; null → searching off (fail closed)
 *   searchCache      { get(key), set(key, value) } for successful searches; optional
 *   seed, ownHosts, concurrency, env, fetch, cacheDir, fresh, deadline (ms epoch),
 *   log, label, run (label written with each reserved slot), today,
 *   logStart (false when the caller already logged the opening budget line)
 * Returns what was found plus the sets the merge needs; writes nothing.
 */
export async function runCampaignSiteDiscovery(o = {}) {
  const env = o.env || process.env;
  const log = o.log || ((m) => console.error(m));
  const fetchImpl = o.fetch || globalThis.fetch;
  const label = o.label || "campaign-site discovery";
  const PREV = o.prevDoc || { politicians: {} };
  const ONLY = o.only || null;
  const LIMIT = o.limit || Infinity;
  const MAX_SEARCHES = o.maxSearches ?? B.DEFAULT_MAX_SEARCHES_PER_RUN;
  const INCLUDE_WITH_PAGES = !!o.includeWithPages;
  const CONCURRENCY = o.concurrency || 6;
  const SEED = o.seed || null;
  const OWN_HOSTS = o.ownHosts || OWN_CAMPAIGN_HOSTS.hosts || {};
  const deadline = o.deadline ?? Infinity;
  const FP_SEARCHES = Math.max(0, o.firstPersonSearches ?? FIRST_PERSON_SEARCHES_PER_RUN);
  const today = o.today || new Date().toISOString().slice(0, 10);
  const CACHE = o.cacheDir || DEFAULT_CACHE_DIR;
  const keyPresent = !!env.TAVILY_API_KEY;
  fs.mkdirSync(CACHE, { recursive: true });
  if (o.fresh) for (const f of fs.readdirSync(CACHE)) fs.rmSync(path.join(CACHE, f), { force: true });

  // ── the monthly budget, read first: the run's opening line ────────────────
  const budget = o.budgetStore
    ? await B.openBudget(o.budgetStore, { limit: B.monthlyLimit(env), runCap: MAX_SEARCHES, run: o.run || `${label} ${new Date().toISOString()}`, log, ...(o.month ? { month: o.month } : {}) })
    : await B.openBudget({ getWithMetadata: async () => { throw new Error("no budget store (NETLIFY_SITE_ID / NETLIFY_AUTH_TOKEN not set)"); }, setJSON: async () => ({ modified: false }) }, { limit: B.monthlyLimit(env), runCap: MAX_SEARCHES });
  const b0 = budget.status();
  const searchOff = !keyPresent ? "TAVILY_API_KEY not set" : MAX_SEARCHES <= 0 ? "searching turned off for this run (--no-search / --max-searches 0)" : b0.stopped;
  const readable = !/unreadable/.test(b0.stopped || "");
  if (o.logStart !== false) log(B.startLine({ label, status: readable ? b0 : null, keyPresent, proceed: !searchOff,
    why: searchOff ? `no search will be sent: ${searchOff}` : `this run may send up to ${Math.min(MAX_SEARCHES, b0.remaining)} search(es)` }));

  const core = await loadResolverRoster();
  const PEOPLE = core.RESOLVER_PEOPLE;
  const ALIAS = SHARE_INDEX.personAliases || {};
  const canon = (p) => ALIAS[p] || p;
  const ownHostFor = (pid, url) => { let h = ""; try { h = new URL(url).hostname.replace(/^www\./, ""); } catch {} return (OWN_HOSTS[pid] || []).some((x) => x.host === h); };

  // Everyone on the site, for name conflicts (and other-politician checks in titles).
  const allNames = new Map();
  for (const [pid, v] of Object.entries(PEOPLE)) if (v?.n) allNames.set(pid, v.n);
  for (const r of core.ROSTER) if (r.name && !allNames.has(r.politician_id)) allNames.set(r.politician_id, r.name);
  const byLast = new Map();
  for (const [pid, n] of allNames) { const t = R.nameTokens(n); if (t.length >= 2) (byLast.get(t.at(-1)) || byLast.set(t.at(-1), []).get(t.at(-1))).push([pid, n]); }
  const homonymOf = (pid, name) => { const t = R.nameTokens(name); return (byLast.get(t.at(-1)) || []).find(([p, n]) => canon(p) !== canon(pid) && R.sameName(n, name))?.[0] || null; };
  const OTHERS = [...allNames].map(([pid, n]) => ({ pid, re: D.fullNameRe(n) })).filter((x) => x.re);

  // WHO IS CONSIDERED: tier-3 rows page-less after steps 1–4 that the doc does
  // not give a page either (unless includeWithPages).
  const unresolved = core.RESOLUTION.unresolved.map((u) => core.ROSTER.find((r) => r.politician_id === u.politician_id))
    .filter((r) => r && Number(r.tier) === 3 && (!ONLY || ONLY.has(r.politician_id)));
  const skippedWithPages = INCLUDE_WITH_PAGES ? 0 : unresolved.filter((r) => hasDiscoveredPage(PREV, r.politician_id)).length;
  let candidates = unresolved.filter((r) => INCLUDE_WITH_PAGES || !hasDiscoveredPage(PREV, r.politician_id));
  const pageLess = candidates.length;
  if (o.pick) candidates = o.pick(candidates);
  const rows = candidates.slice(0, LIMIT);
  log(`discovery: ${rows.length} row(s) to consider${INCLUDE_WITH_PAGES ? " (include-with-pages)" : ` — ${skippedWithPages} skipped because they already have a page`}${o.pick ? ` (batch of ${pageLess} eligible)` : ""}`);
  const ids = new Map(rows.map((r) => [r.politician_id, R.identityOf(r.politician_id, PEOPLE[r.politician_id] || { n: r.name, o: r.office, s: r.state_listed || r.state })]));

  // ── fetching (cached) ─────────────────────────────────────────────────────
  const isSearch = (k) => k.startsWith("json tavily ");
  const remote = new Map();
  const remoteGet = async (k) => {
    if (!o.searchCache || !isSearch(k)) return null;
    if (!remote.has(k)) { let v = null; try { v = await o.searchCache.get(searchCacheKey(k)); } catch {} remote.set(k, v || null); }
    return remote.get(k);
  };
  const fileOf = (k) => path.join(CACHE, `${hashKey(k)}.json`);
  const isCached = async (k) => fs.existsSync(fileOf(k)) || !!(await remoteGet(k));
  const cached = async (k, f) => {
    const file = fileOf(k);
    if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
    const r = await remoteGet(k);
    if (r) { fs.writeFileSync(file, JSON.stringify(r)); return r; }
    const v = await f();
    if (v && !v.transient) {
      fs.writeFileSync(file, JSON.stringify(v));
      if (o.searchCache && isSearch(k)) { try { await o.searchCache.set(searchCacheKey(k), v); } catch (e) { log(`search cache write failed: ${String(e?.message || e).slice(0, 120)}`); } }
    }
    return v;
  };
  async function getPage(url) {
    return cached(`page ${url}`, async () => {
      try {
        const res = await fetchImpl(url, { redirect: "follow", headers: { "user-agent": UA, accept: "text/html,*/*", "accept-language": "en-US,en" }, signal: AbortSignal.timeout(15_000) });
        const ct = res.headers.get("content-type") || "";
        let html = "";
        if (/html/i.test(ct)) { const buf = Buffer.from(await res.arrayBuffer()); html = buf.subarray(0, 1_500_000).toString("utf8"); } else await res.body?.cancel?.();
        return { url, final_url: res.url || url, status: res.status, content_type: ct, html };
      } catch (e) { return { url, final_url: url, status: 0, content_type: "", html: "", error: String(e?.message || e).slice(0, 120), transient: true }; }
    });
  }
  // The FEC key allows about 60 requests a minute: FEC calls are spaced out one
  // at a time, and a 429 waits out the window instead of giving up after seconds.
  let fecNext = 0;
  const fecSpacing = o.fecSpacingMs ?? 1100;
  const fecSlot = async () => { const now = Date.now(), at = Math.max(now, fecNext); fecNext = at + fecSpacing; if (at > now) await new Promise((r) => setTimeout(r, at - now)); };
  async function getJson(url, init = {}, key = url, { attempts = null } = {}) {
    return cached(`json ${key}`, async () => {
      const fec = /^https:\/\/api\.open\.fec\.gov\//.test(url);
      const tries = attempts ?? (fec ? 8 : 4);
      for (let attempt = 0; attempt < tries; attempt++) {
        if (fec) await fecSlot();
        const res = await fetchImpl(url, { ...init, headers: { accept: "application/json", ...(init.headers || {}) }, signal: AbortSignal.timeout(30_000) }).catch((e) => ({ ok: false, status: 0, e }));
        if (res.ok) return res.json();
        if ((res.status === 429 || res.status === 0 || res.status >= 500) && attempt + 1 < tries) { await new Promise((r) => setTimeout(r, fec && res.status === 429 ? 65_000 : 2000 * (attempt + 1))); continue; }
        return { transient: true, error: `HTTP ${res.status}`, status: res.status };
      }
      return { transient: true, error: "gave up after retries" };
    });
  }
  async function pool(items, n, f) { let i = 0; await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const x = items[i++]; await f(x); } })); }
  // Past the deadline no new row is started; a row left unfinished is not
  // "considered", so its previous entry stays and a later run picks it up.
  const incomplete = new Set();
  const late = (pid) => { if (Date.now() < deadline) return false; incomplete.add(pid); return true; };

  // ── bookkeeping ───────────────────────────────────────────────────────────
  const found = new Map();     // pid → [accepted entries]
  const refused = new Map();   // why (generalised) → count
  const refusedSample = [];
  const tried = new Map();     // pid → Set(url) already judged
  const refuse = (pid, url, why, via) => {
    const k = why.replace(/https?:\/\/\S+/g, "<url>").replace(/"[^"]*"/g, '"…"').replace(/\([^)]*\)/g, "(…)").replace(/\b[a-z0-9.-]+\.[a-z]{2,}\b/g, "<host>");
    refused.set(k, (refused.get(k) || 0) + 1);
    if (refusedSample.length < 400) refusedSample.push({ politician_id: pid, url, found_by: via, why });
  };
  const accept = (pid, entry) => {
    const list = found.get(pid) || found.set(pid, []).get(pid);
    if (list.some((e) => R.normUrl(e.url) === R.normUrl(entry.url))) return;
    list.push(entry);
  };
  const hasOwn = (pid) => (found.get(pid) || []).some((e) => e.source_class === "own_site");
  // Their own social accounts ("x:handle"), from their verified own site and
  // their Open States record — the only accounts a social post is taken from.
  const socialAccounts = new Map();
  const addAccounts = (pid, list) => { const s = socialAccounts.get(pid) || socialAccounts.set(pid, new Set()).get(pid); for (const a of list || []) s.add(a); };

  /** Judge one candidate web page (own site or interview). */
  async function judgePage(pid, url, via, extra = {}) {
    const id = ids.get(pid);
    const seen = tried.get(pid) || tried.set(pid, new Set()).get(pid);
    if (seen.has(R.normUrl(url))) return null;
    seen.add(R.normUrl(url));
    const cand = D.classifyCandidate(url, id, { listed: !!extra.listed });
    if (!cand.ok) { refuse(pid, url, cand.why, via); return null; }
    if (cand.source_class === "youtube" || cand.source_class === "youtube_video") return judgeYouTube(pid, url, cand, via, extra);
    const res = await getPage(url);
    const facts = D.pageFacts(res.html, res.final_url || url);
    const v = D.verifyPage(facts, res, id, cand, { others: OTHERS, via });
    if (!v.ok) { refuse(pid, url, v.why, via); return null; }
    const finalUrl = res.final_url || url;
    // A site that presents itself as a campaign ("… for Congress", "Elect …") is
    // their campaign site, whatever its host.
    if (cand.source_class === "own_site" && cand.kind === "personal" && D.campaignPage(facts)) cand.kind = "campaign";
    const type = cand.source_class === "own_site" ? D.DISCOVERY_CLASSES.own_site.type[cand.kind] : D.DISCOVERY_CLASSES[cand.source_class].type;
    const entry = { url: finalUrl, source_class: cand.source_class, source_type: type, source_tier: D.DISCOVERY_CLASSES[cand.source_class].tier,
      kind: extra.kind || (cand.source_class === "own_site" ? `${cand.kind}_site` : "interview"), found_by: via, ...(extra.detail ? { found_detail: extra.detail } : {}),
      accepted_because: [...(extra.because || []), ...v.reasons], checked: { status: res.status, title: (facts.title || facts.og_title || "").slice(0, 140), fetched_on: today } };
    accept(pid, entry);
    if (entry.source_class === "own_site") addAccounts(pid, D.socialAccountLinks(facts));
    return { entry, facts };
  }

  /** Judge a YouTube channel or video: only the politician's own channel is kept. */
  async function judgeYouTube(pid, url, cand, via, extra = {}) {
    const id = ids.get(pid);
    let channelUrl;
    const because = [...(extra.because || [])];
    if (cand.source_class === "youtube_video") {
      // YouTube's oEmbed record names the uploader and links its channel page.
      const oq = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${cand.video_id}`)}`;
      const ob = await getJson(oq, { headers: { "user-agent": UA } }, oq);
      if (!/^https:\/\/www\.youtube\.com\/(?:@|channel\/|c\/|user\/)/.test(String(ob?.author_url || ""))) { refuse(pid, url, "video uploader unreadable", via); return null; }
      channelUrl = ob.author_url;
      because.push(`video ${cand.video_id} was uploaded by "${ob.author_name}" (${ob.author_url})`);
    } else channelUrl = `https://www.youtube.com/${cand.channel_ref}`;
    const res = await getPage(channelUrl);
    const f = D.pageFacts(res.html, res.final_url);
    const v = D.verifyChannel(f, res, id, { others: OTHERS, via });
    if (!v.ok) { refuse(pid, url, v.why, via); return null; }
    const entry = { url: `https://www.youtube.com/feeds/videos.xml?channel_id=${v.channel_id}`, channel_id: v.channel_id, channel_url: `https://www.youtube.com/channel/${v.channel_id}`,
      source_class: "youtube", source_type: D.DISCOVERY_CLASSES.youtube.type, source_tier: D.DISCOVERY_CLASSES.youtube.tier, kind: "own_channel", found_by: via,
      ...(extra.detail ? { found_detail: extra.detail } : {}), accepted_because: [...because, ...v.reasons], checked: { status: res.status, title: (f.og_title || f.title || "").slice(0, 140), fetched_on: today } };
    accept(pid, entry);
    return { entry };
  }

  /** From a verified own site: its issues pages and the channel it links. */
  async function expandOwnSite(pid, home) {
    for (const u of D.issueLinks(home.facts, home.entry.url)) {
      await judgePage(pid, u, home.entry.found_by, { listed: ["fec", "open_states"].includes(home.entry.found_by), kind: "issues_page", detail: `linked from ${home.entry.url}`, because: [`issues page linked from their verified site ${R.hostOf(home.entry.url)}`] });
    }
    for (const u of D.youtubeLinks(home.facts).slice(0, 2)) {
      const cand = D.classifyCandidate(u, ids.get(pid));
      if (cand.ok) await judgeYouTube(pid, u, cand, "own_site", { detail: `linked from ${home.entry.url}`, because: [`channel linked from their verified site ${R.hostOf(home.entry.url)}`] });
    }
  }

  // ── 1. FEC ────────────────────────────────────────────────────────────────
  const stats = { rows: rows.length, skipped_homonym: 0, fec_candidates_read: 0, fec_matched: 0, fec_money_summaries: 0, open_states_records: 0, open_states_matched: 0, searches: 0, search_errors: 0 };
  const live = rows.filter((r) => { const id = ids.get(r.politician_id); if (!id) return false; if (homonymOf(r.politician_id, id.name)) { stats.skipped_homonym++; refuse(r.politician_id, "", "another politician on the site shares this name", "roster"); return false; } return true; });
  const federal = live.filter((r) => M.isFederalOffice(ids.get(r.politician_id).office));
  const fecMoney = new Map(); // pid → the FEC money summary of their principal committee
  let fecRan = false;
  if (federal.length && env.FEC_API_KEY) {
    fecRan = true;
    const fecList = [];
    for (const office of ["H", "S"]) {
      for (let page = 1; page < 200; page++) {
        const q = `https://api.open.fec.gov/v1/candidates/?election_year=2026&office=${office}&per_page=100&page=${page}&sort=name`;
        const j = await getJson(`${q}&api_key=${env.FEC_API_KEY}`, {}, q);
        if (!j?.results) { log(`FEC: ${q} — ${j?.error || "no results"}`); break; }
        fecList.push(...j.results);
        if (page >= (j.pagination?.pages || 0)) break;
      }
    }
    stats.fec_candidates_read = fecList.length;
    await pool(federal, 3, async (r) => {
      const pid = r.politician_id, id = ids.get(pid);
      if (late(pid)) return;
      const office = /Senat/i.test(id.office) ? "S" : "H";
      const dist = /\b[A-Z]{2}-(\d{1,2}|AL)\b/.exec(id.office)?.[1];
      const hits = fecList.filter((c) => c.office === office && c.state === id.state && R.sameName(D.fecName(c.name), id.name)
        && (office === "S" || !dist || dist === "AL" ? true : Number(c.district) === Number(dist)));
      if (hits.length !== 1) { refuse(pid, "", hits.length ? `${hits.length} FEC candidates match` : "no FEC candidate matches", "fec"); return; }
      const cand = hits[0];
      stats.fec_matched++;
      const cq = `https://api.open.fec.gov/v1/candidate/${cand.candidate_id}/committees/?designation=P&per_page=5`;
      const cj = await getJson(`${cq}&api_key=${env.FEC_API_KEY}`, {}, cq);
      const sums = [];
      for (const pc of (cj?.results || []).slice(0, 2)) {
        const q = `https://api.open.fec.gov/v1/committee/${pc.committee_id}/`;
        const j = await getJson(`${q}?api_key=${env.FEC_API_KEY}`, {}, q);
        // The committee's money summary: the FEC's totals for this same committee,
        // latest cycle first, read alongside the committee record.
        const tq = `https://api.open.fec.gov/v1/committee/${pc.committee_id}/totals/?sort=-cycle&per_page=1`;
        const tj = await getJson(`${tq}&api_key=${env.FEC_API_KEY}`, {}, tq);
        sums.push(M.fecMoneySummary({ ...(j?.results?.[0] || {}), ...(tj?.results?.[0] || {}) }, { committeeId: pc.committee_id, candidateId: cand.candidate_id }));
        const web = D.websiteUrl(j?.results?.[0]?.website);
        if (!web) continue;
        const got = await judgePage(pid, web, "fec", { listed: true, detail: `FEC candidate ${cand.candidate_id}, committee ${pc.committee_id}`,
          because: [`website listed in the FEC filing of ${cand.name}'s principal campaign committee ${pc.committee_id} (candidate ${cand.candidate_id})`] });
        if (got?.entry.source_class === "own_site") await expandOwnSite(pid, got);
      }
      const best = M.latestSummary(sums);
      if (best) { fecMoney.set(pid, { ...best, name: id.name, office: id.office }); stats.fec_money_summaries++; }
    });
  } else if (federal.length) log("FEC_API_KEY not set — FEC stage skipped");
  const fecMerge = fecRan && o.ftmSrc ? M.mergeFecSummaries(M.readFecSummaryBlock(o.ftmSrc), new Map([...fecMoney].filter(([pid]) => !incomplete.has(pid))), handFilingsFrom(o.ftmSrc)) : null;
  if (fecMerge) Object.assign(stats, { fec_money_attached: fecMerge.outcome.attached.length, fec_money_kept_existing: fecMerge.outcome.kept_existing.length });

  // ── 2. Open States ────────────────────────────────────────────────────────
  const stateRows = live.filter((r) => { const id = ids.get(r.politician_id); return id.state && (id.state_legislator || id.statewide) && !incomplete.has(r.politician_id); });
  if (stateRows.length && Date.now() < deadline) {
    // Downloaded into its own fresh directory and only read as text.
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pdx-openstates-"));
    try {
      const zip = path.join(dir, "people.zip");
      const res = await fetchImpl("https://github.com/openstates/people/archive/refs/heads/main.zip", { headers: { "user-agent": UA }, signal: AbortSignal.timeout(120_000) });
      if (!res.ok) throw new Error(`Open States archive HTTP ${res.status}`);
      fs.writeFileSync(zip, Buffer.from(await res.arrayBuffer()));
      unpackOpenStates(zip, dir);
      fs.rmSync(zip, { force: true });
      const data = path.join(dir, "people-main", "data");
      const people = [];
      for (const st of fs.readdirSync(data)) for (const sub of ["legislature", "executive"]) {
        const d = path.join(data, st, sub);
        if (!fs.existsSync(d)) continue;
        for (const f of fs.readdirSync(d)) if (f.endsWith(".yml")) people.push({ ...D.readOpenStatesPerson(fs.readFileSync(path.join(d, f), "utf8")), state: st.toUpperCase(), sub });
      }
      stats.open_states_records = people.length;
      await pool(stateRows, CONCURRENCY, async (r) => {
        const pid = r.politician_id, id = ids.get(pid);
        if (late(pid)) return;
        const ch = R.legislativeChamber(id.office);
        const current = (p) => p.roles.some((x) => !x.end_date && (ch ? (x.type === "upper") === (ch === "senate") && /upper|lower|legislature/.test(x.type) : p.sub === "executive"));
        const hits = people.filter((p) => p.state === id.state && (R.sameName(p.name, id.name) || p.other_names.some((on) => R.sameName(on.name, id.name))) && current(p));
        if (hits.length !== 1) { refuse(pid, "", hits.length ? `${hits.length} Open States records match` : "no current Open States record matches", "open_states"); return; }
        stats.open_states_matched++;
        const p = hits[0];
        addAccounts(pid, D.openStatesSocialAccounts(p));
        for (const l of p.links.slice(0, 6)) {
          if (!l.url) continue;
          const cand = D.classifyCandidate(l.url, id, { listed: true });
          if (!cand.ok || cand.source_class !== "own_site") { if (!cand.ok && !/government|legislature/.test(cand.why)) refuse(pid, l.url, cand.why, "open_states"); continue; }
          const got = await judgePage(pid, l.url, "open_states", { listed: true, detail: p.id, because: [`listed as a link on their Open States record ${p.id}`] });
          if (got?.entry.source_class === "own_site") await expandOwnSite(pid, got);
        }
        if (p.ids.youtube) {
          const ref = /^UC[A-Za-z0-9_-]{22}$/.test(p.ids.youtube) ? `channel/${p.ids.youtube}` : `@${p.ids.youtube.replace(/^@/, "")}`;
          await judgeYouTube(pid, `https://www.youtube.com/${ref}`, { ok: true, source_class: "youtube", channel_ref: ref }, "open_states", { detail: p.id, because: [`YouTube account listed on their Open States record ${p.id}`] });
        }
      });
    } catch (e) { log(`Open States stage failed: ${e.message}`); }
    finally { fs.rmSync(dir, { recursive: true, force: true }); }
  } else if (stateRows.length) for (const r of stateRows) incomplete.add(r.politician_id);

  // ── 3. Tavily search, for rows with no own site yet ───────────────────────
  const officePhrase = (id) => String(id.office).replace(/\bCandidate\b/gi, "").replace(/[()]/g, " ").replace(/\s+/g, " ").trim();
  let searchStop = searchOff && keyPresent && MAX_SEARCHES > 0 ? searchOff : null;
  const toSearch = live.filter((r) => !hasOwn(r.politician_id) && !incomplete.has(r.politician_id));
  const searched = new Set();    // got a search result this run (sent or cached)
  /**
   * The one Tavily call. A cached search costs nothing; anything else needs a
   * budget slot first. → the response, or null (no slot, error, stop status).
   * `includeDomains` (the social-post query) replaces the exclusion list.
   */
  async function tavily(query, { includeDomains = null } = {}) {
    const key = includeDomains ? `tavily ${query} [${includeDomains.join(",")}]` : `tavily ${query}`;
    if (!(await isCached(`json ${key}`))) {
      if (!(await budget.reserve())) { searchStop ||= budget.status().stopped || "search budget reached"; return null; }
      stats.searches++;
    } else stats.searches_cached = (stats.searches_cached || 0) + 1;
    const body = includeDomains ? { query, max_results: 10, search_depth: "basic", include_domains: includeDomains } : { query, max_results: 10, search_depth: "basic", exclude_domains: EXCLUDE };
    // One attempt only: a retry would be a second paid call.
    const j = await getJson("https://api.tavily.com/search", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${env.TAVILY_API_KEY}` },
      body: JSON.stringify(body) }, key, { attempts: 1 });
    if (!j?.results) {
      stats.search_errors++;
      if (TAVILY_STOP_STATUSES.includes(j?.status)) searchStop = `Tavily stopped the run: ${j.error}`;
      return null;
    }
    return j;
  }
  if (toSearch.length && !searchOff) {
    await pool(toSearch, CONCURRENCY, async (r) => {
      const pid = r.politician_id, id = ids.get(pid);
      if (searchStop) return;
      if (late(pid)) return;
      const stateName = Object.entries(R.STATES).find(([, c]) => c === id.state)?.[0] || "";
      const query = `"${id.name.replace(/["“”]/g, "")}" ${officePhrase(id)} ${stateName.replace(/\b[a-z]/g, (c) => c.toUpperCase())}`.trim();
      const j = await tavily(query);
      if (!j) return;
      searched.add(pid);
      for (const x of j.results.slice(0, 10)) {
        if ((found.get(pid) || []).length >= D.MAX_DISCOVERED_PER_POLITICIAN + 1) break;
        const got = await judgePage(pid, x.url, "search", { detail: `Tavily: ${query}`, because: [`found by searching "${query}"`] });
        if (got?.entry.source_class === "own_site" && got.entry.kind !== "issues_page") await expandOwnSite(pid, got);
      }
    });
  } else if (toSearch.length) log(`search stage skipped: ${searchOff}`);
  // Needed a search and did not get a result (cap, budget, refusal, no key,
  // deadline): their previous entry, if any, is kept by the merge.
  const notSearched = new Set(toSearch.map((r) => r.politician_id).filter((pid) => !searched.has(pid)));
  if (searchStop) log(`search stopped: ${searchStop} — ${notSearched.size} row(s) left for a later run`);
  const b1 = budget.status();
  if (readable) stats.search_budget = { month: b1.month, limit: b1.limit, used: b1.used, remaining: b1.remaining, run_cap: b1.run_cap, run_used: b1.run_used };
  if (notSearched.size) stats.search_deferred = notSearched.size;
  if (incomplete.size) stats.deadline_deferred = incomplete.size;

  // ── 3b. Seeded addresses (--seed), from a manual web search ──────────────
  if (SEED) {
    stats.seeded = 0;
    for (const r of live) {
      const pid = r.politician_id, urls = SEED[pid];
      if (!Array.isArray(urls) || !urls.length) continue;
      stats.seeded++;
      const [home, ...rest] = urls;
      const listed = ownHostFor(pid, home);
      const because = [`found by a manual web search for their campaign site (${today})`, ...(listed ? [`${R.hostOf(home)} is confirmed as their own campaign site in db/own-campaign-hosts.json`] : [])];
      const got = await judgePage(pid, home, "search", { listed, detail: `manual web search, ${today}`, because });
      if (!got || got.entry.source_class !== "own_site") continue;
      for (const u of rest) {
        if (R.hostOf(u) !== R.hostOf(got.entry.url)) { refuse(pid, u, "a seeded page on another host than their verified site", "search"); continue; }
        await judgePage(pid, u, "search", { listed: true, kind: "issues_page", detail: `seeded issues page on ${R.hostOf(got.entry.url)}`, because: [`issues page on their verified site ${R.hostOf(got.entry.url)}`] });
      }
      if (!rest.length) await expandOwnSite(pid, got);
    }
  }

  // ── 3c. First-person sources (official site, press releases, floor
  //        remarks / speeches, posts on their own accounts, quoted pages) ──
  const fpFound = new Map();   // pid → [accepted first-person entries]
  const fpTried = new Map();
  stats.first_person_searches = 0;
  const ownHostsOf = (pid) => [...new Set([
    ...(found.get(pid) || []).filter((e) => e.source_class === "own_site").map((e) => R.hostOf(e.url)),
    ...(PREV.politicians?.[pid]?.urls || []).filter((e) => e.source_class === "own_site").map((e) => R.hostOf(e.url)),
    ...(OWN_HOSTS[pid] || []).map((x) => x.host),
  ].filter(Boolean))];
  async function judgeFirstPerson(pid, url, q) {
    const id = ids.get(pid);
    const seen = fpTried.get(pid) || fpTried.set(pid, new Set()).get(pid);
    if (seen.has(R.normUrl(url))) return null;
    seen.add(R.normUrl(url));
    const ctx = { accounts: [...(socialAccounts.get(pid) || [])], ownHosts: ownHostsOf(pid), others: OTHERS };
    const cand = D.classifyFirstPerson(url, id, ctx);
    if (!cand.ok) { refuse(pid, url, cand.why, "first_person"); return null; }
    let finalUrl = url, reasons, quote = null, checked = { fetched_on: today };
    if (cand.needs_fetch) {
      const res = await getPage(url);
      const facts = D.pageFacts(res.html, res.final_url || url);
      const v = D.verifyFirstPerson(facts, res, id, cand, ctx);
      if (!v.ok) { refuse(pid, url, v.why, "first_person"); return null; }
      finalUrl = res.final_url || url;
      reasons = v.reasons;
      quote = v.quote || null;
      checked = { status: res.status, title: (facts.title || facts.og_title || "").slice(0, 140), fetched_on: today };
    } else reasons = [`a post on their own account ${cand.handle}, which their verified site or official record links`];
    const t = D.firstPersonType(cand.first_person_kind, cand.origin);
    const entry = { url: finalUrl, source_class: "first_person", first_person_kind: cand.first_person_kind, origin: cand.origin, source_type: t.type, source_tier: t.tier,
      kind: cand.first_person_kind, found_by: "search", found_detail: `Tavily (${q.kind}): ${q.query}`,
      accepted_because: [`found by the ${q.kind.replace(/_/g, " ")} query "${q.query}"`, ...reasons], ...(quote ? { quote: quote.slice(0, 300) } : {}), checked };
    const list = fpFound.get(pid) || fpFound.set(pid, []).get(pid);
    if (!list.some((e) => R.normUrl(e.url) === R.normUrl(entry.url))) list.push(entry);
    return entry;
  }
  const fpRows = live.filter((r) => !incomplete.has(r.politician_id));
  if (fpRows.length && !searchOff && FP_SEARCHES > 0) {
    let fpUsed = 0;
    await pool(fpRows, CONCURRENCY, async (r) => {
      const pid = r.politician_id, id = ids.get(pid);
      for (const q of D.firstPersonQueries(id)) {
        // Past the deadline nothing new starts; what the row already has stays.
        if (searchStop || Date.now() >= deadline || fpUsed >= FP_SEARCHES) return;
        // Without an account their own site or record links, a social search
        // could only find posts that cannot be tied to them.
        if (q.include_domains && !socialAccounts.get(pid)?.size) continue;
        fpUsed++;
        const j = await tavily(q.query, { includeDomains: q.include_domains || null });
        if (!j) continue;
        stats.first_person_searches++;
        for (const x of j.results.slice(0, 10)) {
          if ((fpFound.get(pid) || []).length >= D.MAX_FIRST_PERSON_PER_POLITICIAN * 2) break;
          await judgeFirstPerson(pid, x.url, q);
        }
      }
    });
  } else if (fpRows.length && FP_SEARCHES > 0 && searchOff) log(`first-person search stage skipped: ${searchOff}`);
  // The budget as the run leaves it (both search stages).
  const bEnd = budget.status();
  if (readable) stats.search_budget = { month: bEnd.month, limit: bEnd.limit, used: bEnd.used, remaining: bEnd.remaining, run_cap: bEnd.run_cap, run_used: bEnd.run_used };

  // ── assemble: uniqueness, preference, cap ─────────────────────────────────
  for (const pid of incomplete) found.delete(pid);
  const urlOwners = new Map(), hostOwners = new Map();
  for (const [pid, list] of found) for (const e of list) {
    (urlOwners.get(R.normUrl(e.url)) || urlOwners.set(R.normUrl(e.url), new Set()).get(R.normUrl(e.url))).add(pid);
    if (e.source_class === "own_site") (hostOwners.get(R.hostOf(e.url)) || hostOwners.set(R.hostOf(e.url), new Set()).get(R.hostOf(e.url))).add(pid);
  }
  const politicians = {};
  for (const pid of [...found.keys()].sort()) {
    const id = ids.get(pid);
    const ok = found.get(pid).filter((e) => {
      if (urlOwners.get(R.normUrl(e.url)).size > 1) { refuse(pid, e.url, "found for more than one politician", e.found_by); return false; }
      if (e.source_class === "own_site" && hostOwners.get(R.hostOf(e.url)).size > 1) { refuse(pid, e.url, "host found for more than one politician", e.found_by); return false; }
      return true;
    });
    // One own site per person. Several own-site hosts are a conflict (one may be
    // an opponent's look-alike): an official record (FEC filing, Open States)
    // settles it; search alone never does.
    const ownHosts = [...new Set(ok.filter((e) => e.source_class === "own_site").map((e) => R.hostOf(e.url)))];
    if (ownHosts.length > 1) {
      const official = [...new Set(ok.filter((e) => e.source_class === "own_site" && ["fec", "open_states"].includes(e.found_by)).map((e) => R.hostOf(e.url)))];
      const keep = official.length === 1 ? official[0] : null;
      for (let i = ok.length - 1; i >= 0; i--) {
        const e = ok[i];
        if (e.source_class !== "own_site" || R.hostOf(e.url) === keep) continue;
        refuse(pid, e.url, keep ? `another own site (${keep}) is the one their official record lists` : `more than one site claims to be theirs (${ownHosts.join(", ")})`, e.found_by);
        ok.splice(i, 1);
      }
      // A channel linked only from a refused site goes with it.
      for (let i = ok.length - 1; i >= 0; i--) if (ok[i].found_by === "own_site" && !ok.some((e) => e.source_class === "own_site" && ok[i].found_detail?.includes(R.hostOf(e.url)))) ok.splice(i, 1);
    }
    // An own site or channel is preferred: interviews only fill what is left.
    ok.sort((a, b) => D.DISCOVERY_ORDER.indexOf(a.source_class) - D.DISCOVERY_ORDER.indexOf(b.source_class) || (a.kind === "issues_page") - (b.kind === "issues_page"));
    // At most two pages of their own site (the home page first, then an issues
    // page), so their channel still fits under the cap.
    const rank = (e) => (e.kind === "issues_page" ? 1 : /^https?:\/\/[^/]+\/?$/.test(e.url) ? 0 : 2);
    const own = ok.filter((e) => e.source_class === "own_site").sort((a, b) => rank(a) - rank(b)).slice(0, 2);
    const kept = [...own, ...ok.filter((e) => e.source_class !== "own_site")].slice(0, D.MAX_DISCOVERED_PER_POLITICIAN);
    if (kept.length) politicians[pid] = { name: id.name, office: id.office, state: id.state, urls: kept };
  }

  // First-person entries: never a URL already in their `urls`, never a URL
  // found for two people; one of each kind first (own words first), then fill.
  const fpOwners = new Map();
  for (const [pid, list] of fpFound) for (const e of list) (fpOwners.get(R.normUrl(e.url)) || fpOwners.set(R.normUrl(e.url), new Set()).get(R.normUrl(e.url))).add(pid);
  for (const pid of [...fpFound.keys()].sort()) {
    if (incomplete.has(pid)) continue;
    const id = ids.get(pid);
    const taken = new Set((politicians[pid]?.urls || []).map((e) => R.normUrl(e.url)));
    const ok = fpFound.get(pid).filter((e) => {
      if (taken.has(R.normUrl(e.url))) return false;
      if (fpOwners.get(R.normUrl(e.url)).size > 1 || urlOwners.has(R.normUrl(e.url))) { refuse(pid, e.url, "found for more than one politician", "first_person"); return false; }
      return true;
    }).sort((a, b) => D.FIRST_PERSON_ORDER.indexOf(a.first_person_kind) - D.FIRST_PERSON_ORDER.indexOf(b.first_person_kind));
    const kept = [];
    for (const k of D.FIRST_PERSON_ORDER) { const e = ok.find((x) => x.first_person_kind === k); if (e) kept.push(e); }
    for (const e of ok) if (!kept.includes(e)) kept.push(e);
    const fp = kept.slice(0, D.MAX_FIRST_PERSON_PER_POLITICIAN);
    if (!fp.length) continue;
    politicians[pid] = { ...(politicians[pid] || { name: id.name, office: id.office, state: id.state, urls: [] }), first_person: fp };
  }
  for (const k of Object.keys(politicians).sort()) { const v = politicians[k]; delete politicians[k]; politicians[k] = v; }

  const count = (f) => Object.values(politicians).reduce((n, p) => n + p.urls.filter(f).length, 0);
  const fpCount = Object.values(politicians).reduce((n, p) => n + (p.first_person || []).length, 0);
  const summary = { ...stats, ...(searchStop ? { search_stopped: searchStop } : {}), politicians: Object.keys(politicians).length,
    urls: count(() => true), own_site: count((e) => e.source_class === "own_site"), youtube: count((e) => e.source_class === "youtube"), direct_statement: count((e) => e.source_class === "direct_statement"), first_person: fpCount };
  const considered = new Set(rows.map((r) => r.politician_id).filter((pid) => !incomplete.has(pid)));
  const runInfo = { run_on: today, ...(ONLY ? { only: ONLY.size } : {}), rows: stats.rows, ...(INCLUDE_WITH_PAGES ? { include_with_pages: true } : { skipped_with_pages: skippedWithPages }), ...(SEED ? { seeded: stats.seeded || 0 } : {}),
    searches: stats.searches, ...(stats.searches_cached ? { searches_cached: stats.searches_cached } : {}), ...(stats.search_deferred ? { search_deferred: stats.search_deferred } : {}), ...(incomplete.size ? { deadline_deferred: incomplete.size } : {}), ...(searchStop ? { search_stopped: searchStop } : {}),
    ...(stats.search_budget ? { search_budget: stats.search_budget } : {}), ...(stats.first_person_searches ? { first_person_searches: stats.first_person_searches } : {}), politicians: Object.keys(politicians).length, urls: count(() => true), ...(fpCount ? { first_person: fpCount } : {}) };
  return { rows, pageLess, skippedWithPages, considered, notSearched, incomplete, politicians, stats, summary, refused: Object.fromEntries([...refused].sort((a, b) => b[1] - a[1])), refusedSample, searchStop, fecMerge, runInfo, budget: bEnd, keyPresent };
}
