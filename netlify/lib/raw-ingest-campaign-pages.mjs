// ─────────────────────────────────────────────────────────────────────────────
// Discovered campaign pages — a log-only raw-ingest lane
// ─────────────────────────────────────────────────────────────────────────────
// The scheduled campaign-site discovery job keeps its finds in Blobs; every
// deploy folds them into db/raw-ingest-discovered-2026-11.json (the campaign-
// pages file the site serves — scripts/fold-campaign-site-discovery.mjs runs
// before functions are bundled, so the copy imported here is that deploy's).
// Each raw-ingest run hands this lane its share of the per-run cap:
//   · CANDIDATES — every politician in that file with a discovered campaign /
//     personal site page (source_class "own_site"), paired with each topic in
//     CAMPAIGN_PAGES_TOPICS (cost of living, healthcare costs). Per pair the
//     page that names the topic in its address wins, then an issues page, then
//     the homepage.
//   · ALREADY INGESTED — a pair is skipped when the lane's own ledger (rotation
//     store, CAMPAIGN_PAGES_LEDGER_KEY) records a raw page for it, or when the
//     raw-ingest store already holds a record under <politician_id>/<topic>/
//     (one bounded `list` per politician, cached in the ledger).
//   · ORDER — politicians with NO prior ingest record anywhere (no raw record,
//     no Locker evidence, nothing in the ledger) first, so the unscored gap is
//     worked down before anyone is topped up.
//   · PULL — the crawler's own pullOne, so each page is stored in the same
//     "raw-ingest" store with the same record shape (source_id "cp-<slug>").
//     Two topics on one URL share one network fetch.
//   · SCORE — the existing scorer runs on each stored page and the candidate
//     is LOGGED only: nothing goes to the Evidence Locker, pdx_stated_positions
//     or any ground-truth file.
// Never throws; a failed URL never stops the others or the run.

import DISCOVERED_FILE from "../../db/raw-ingest-discovered-2026-11.json" with { type: "json" };
import { pullOne, FETCH_TIMEOUT_MS } from "./raw-ingest-core.mjs";
import { scoreRecordCandidates } from "./video-transcripts.mjs";
import { gateForScoring, gateLine } from "./raw-ingest-score-gate.mjs";
import { inScope } from "./raw-ingest-scope.mjs";

export const CAMPAIGN_PAGES_TOPICS = ["cost_living", "healthcare_costs"];
// Slots reserved for this lane out of MAX_SOURCES_PER_RUN (the crawler is
// planned under the cap minus what the lane will use, so the total holds).
export const CAMPAIGN_PAGES_PER_RUN = 6;
// Politicians whose raw-store record is checked per run (one list each).
export const CAMPAIGN_PAGES_CHECKS_PER_RUN = 24;
// A raw-store check is trusted for this long before it is repeated.
export const CAMPAIGN_PAGES_RECHECK_MS = 7 * 24 * 3600_000;
// A failing pair waits this long before it is tried again; after MAX_FAILS
// failures it is left out until the discovery job finds a different page.
export const CAMPAIGN_PAGES_RETRY_MS = 24 * 3600_000;
export const CAMPAIGN_PAGES_MAX_FAILS = 3;
export const CAMPAIGN_PAGES_LEDGER_KEY = "campaign-pages/ledger.json";
export const CAMPAIGN_PAGES_SOURCE_PREFIX = "cp-";

const TOPIC_HINT = {
  cost_living: /afford|cost|econom|inflation|price|tax|wage|job|housing|grocer/,
  healthcare_costs: /health|medic|care|drug|prescri|hospital|insur/,
};
const TOPIC_LABEL = { cost_living: "cost of living", healthcare_costs: "healthcare costs" };

const normUrl = (u) => String(u || "").trim().replace(/#.*$/, "").replace(/\/+$/, "").toLowerCase();
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; } };
const pathOf = (u) => { try { return new URL(u).pathname.toLowerCase(); } catch { return ""; } };

export function campaignPageSourceId(url) {
  let slug = "";
  try { const u = new URL(url); slug = `${u.hostname.replace(/^www\./, "")}${u.pathname}`; } catch { slug = String(url || ""); }
  slug = slug.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");
  return `${CAMPAIGN_PAGES_SOURCE_PREFIX}${slug || "page"}`;
}

export const isCampaignPageSource = (s) => Boolean(s && s.campaign_page);

// The ledger: { pids: { pid: { checked_at?, raw_topics?: [topic…], topics: { topic: { url, at, via } }, fails: { "topic|url": { n, at } } } } }
export function normaliseLedger(doc) {
  const pids = doc && typeof doc === "object" && doc.pids && typeof doc.pids === "object" ? doc.pids : {};
  const out = {};
  for (const [pid, e] of Object.entries(pids)) {
    if (!e || typeof e !== "object") continue;
    out[pid] = {
      ...(e.checked_at ? { checked_at: String(e.checked_at) } : {}),
      raw_topics: Array.isArray(e.raw_topics) ? e.raw_topics.map(String) : [],
      topics: e.topics && typeof e.topics === "object" ? { ...e.topics } : {},
      fails: e.fails && typeof e.fails === "object" ? { ...e.fails } : {},
    };
  }
  return { pids: out };
}

export async function readCampaignPagesLedger(store, log = console.log) {
  if (!store) return normaliseLedger(null);
  try {
    let doc = await store.get(CAMPAIGN_PAGES_LEDGER_KEY, { type: "json" });
    if (typeof doc === "string") { try { doc = JSON.parse(doc); } catch { doc = null; } }
    return normaliseLedger(doc);
  } catch (e) {
    log(`campaign-pages: ledger unreadable — starting empty (${e?.message || e})`);
    return normaliseLedger(null);
  }
}

export async function saveCampaignPagesLedger(store, ledger, { now = () => new Date(), log = console.log } = {}) {
  if (!store) return false;
  try { await store.setJSON(CAMPAIGN_PAGES_LEDGER_KEY, { ...ledger, updated_at: now().toISOString() }); return true; }
  catch (e) { log(`campaign-pages: ledger not saved — ${e?.message || e}`); return false; }
}

// One page per politician + topic from the campaign-pages file.
export function campaignPageCandidates(doc = DISCOVERED_FILE, { topics = CAMPAIGN_PAGES_TOPICS } = {}) {
  const people = doc && typeof doc === "object" && doc.politicians && typeof doc.politicians === "object" ? doc.politicians : {};
  const out = [];
  for (const [pid, p] of Object.entries(people)) {
    const pages = (Array.isArray(p?.urls) ? p.urls : []).filter((u) => u && u.source_class === "own_site" && /^https?:\/\//i.test(String(u.url || "")));
    if (!pages.length) continue;
    for (const topic of topics) {
      const hint = TOPIC_HINT[topic];
      const rank = (u) => (hint && hint.test(pathOf(u.url)) ? 0 : u.kind === "issues_page" ? 1 : u.kind === "campaign_site" ? 2 : 3);
      const best = [...pages].sort((a, b) => rank(a) - rank(b))[0];
      out.push({
        politician_id: pid,
        topic,
        url: best.url,
        source_type: best.source_type || "campaign site (the politician's own)",
        source_tier: Number(best.source_tier) || 1,
        source_id: campaignPageSourceId(best.url),
        campaign_page: true,
        ...(p?.name ? { name: p.name } : {}),
      });
    }
  }
  return out;
}

// Topics the raw store already holds a record for, per politician (one list).
async function rawTopicsFor(store, pid) {
  const res = await store.list({ prefix: `${pid}/`, directories: true });
  const topics = new Set();
  for (const d of res?.directories || []) { const t = String(d).split("/")[1]; if (t) topics.add(t); }
  for (const b of res?.blobs || []) { const t = String(b?.key || "").split("/")[1]; if (t && !t.endsWith(".json")) topics.add(t); }
  return [...topics];
}

// Choose this run's pairs. Mutates `ledger` with fresh raw-store checks.
//   deps.rawStore — the "raw-ingest" store (list); omitted → ledger only.
//   deps.counts — Locker baseline counts ("pid|topic" → {strong, weak}).
//   deps.exclude — URLs the crawler pulls this run (never pulled twice).
//   deps.skipHosts — hosts the crawler skips this cycle.
//   deps.slots — distinct URLs this lane may add.
export async function selectCampaignPages(deps = {}) {
  const log = deps.log ?? console.log;
  const now = (deps.now ?? (() => new Date()))();
  const ledger = deps.ledger ?? normaliseLedger(null);
  const counts = deps.counts || {};
  const exclude = new Set([...(deps.exclude || [])].map(normUrl));
  const skipHosts = new Set(deps.skipHosts || []);
  const slots = Math.max(0, Number(deps.slots) || 0);
  const all = (deps.candidates ?? campaignPageCandidates(deps.doc ?? DISCOVERED_FILE, { topics: deps.topics ?? CAMPAIGN_PAGES_TOPICS }))
    .filter((c) => inScope(deps.scope ?? null, c.politician_id));
  const tally = { candidates: all.length, politicians: new Set(all.map((c) => c.politician_id)).size, skipped_ingested: 0, skipped_ledger: 0, skipped_raw_store: 0, skipped_crawler: 0, skipped_host: 0, skipped_failing: 0, checked: 0, check_errors: 0 };
  const hasLocker = (pid) => Object.entries(counts).some(([k, c]) => k.startsWith(`${pid}|`) && ((c?.strong || 0) + (c?.weak || 0) + (c?.mention || 0)) > 0);
  const entry = (pid) => (ledger.pids[pid] ||= { raw_topics: [], topics: {}, fails: {} });
  const ingested = (c) => {
    const e = ledger.pids[c.politician_id];
    if (!e) return null;
    if (e.topics[c.topic]) return "ledger";
    if (e.raw_topics.includes(c.topic)) return "raw_store";
    return null;
  };
  const noPrior = (pid) => {
    const e = ledger.pids[pid];
    return !hasLocker(pid) && !(e && (Object.keys(e.topics).length || e.raw_topics.length));
  };
  const failing = (c) => {
    const f = ledger.pids[c.politician_id]?.fails?.[`${c.topic}|${normUrl(c.url)}`];
    if (!f) return false;
    return f.n >= CAMPAIGN_PAGES_MAX_FAILS || now.getTime() - Date.parse(f.at) < CAMPAIGN_PAGES_RETRY_MS;
  };
  const stale = (pid) => { const e = ledger.pids[pid]; return !e?.checked_at || now.getTime() - Date.parse(e.checked_at) > CAMPAIGN_PAGES_RECHECK_MS; };
  const countSkip = (why) => { tally.skipped_ingested++; if (why === "ledger") tally.skipped_ledger++; else tally.skipped_raw_store++; };

  // Pass 1: everything the ledger already answers.
  let open = [];
  for (const c of all) {
    const why = ingested(c);
    if (why) { countSkip(why); continue; }
    open.push(c);
  }
  // Prefer politicians with no prior ingest record; stable by id otherwise.
  const order = (list) => [...list].sort((a, b) => (noPrior(b.politician_id) - noPrior(a.politician_id)) || a.politician_id.localeCompare(b.politician_id) || CAMPAIGN_PAGES_TOPICS.indexOf(a.topic) - CAMPAIGN_PAGES_TOPICS.indexOf(b.topic));
  open = order(open);

  // Pass 2: confirm against the raw store, front of the queue first, bounded.
  if (deps.rawStore && typeof deps.rawStore.list === "function" && slots > 0) {
    const toCheck = [];
    for (const c of open) {
      if (toCheck.length >= (deps.checks ?? CAMPAIGN_PAGES_CHECKS_PER_RUN)) break;
      if (stale(c.politician_id) && !toCheck.includes(c.politician_id)) toCheck.push(c.politician_id);
    }
    await Promise.all(toCheck.map(async (pid) => {
      try {
        const topics = await rawTopicsFor(deps.rawStore, pid);
        const e = entry(pid);
        e.raw_topics = topics;
        e.checked_at = now.toISOString();
        tally.checked++;
      } catch (err) {
        tally.check_errors++;
        log(`campaign-pages: raw-store check failed for ${pid} — ${err?.message || err} (treated as not ingested this run)`);
      }
    }));
    const kept = [];
    for (const c of open) {
      const why = ingested(c);
      if (why) { countSkip(why); continue; }
      kept.push(c);
    }
    open = order(kept);
  }

  // Pass 3: fill the slots (distinct URLs), two topics on one URL share a slot.
  const picks = [];
  const urls = new Set();
  let pending = 0;
  for (const c of open) {
    if (exclude.has(normUrl(c.url))) { tally.skipped_crawler++; continue; }
    if (skipHosts.has(hostOf(c.url))) { tally.skipped_host++; continue; }
    if (failing(c)) { tally.skipped_failing++; continue; }
    const u = normUrl(c.url);
    if (!urls.has(u) && urls.size >= slots) { pending++; continue; }
    urls.add(u);
    picks.push({ ...c, no_prior_record: noPrior(c.politician_id) });
  }
  return { picks, urls: urls.size, pending, tally, ledger };
}

// Fetch with a per-URL ceiling; the same URL in one run is fetched once.
function sharedFetch(fetchFn, { timeoutMs, deadline }) {
  const memo = new Map();
  return (url, init = {}) => {
    const k = normUrl(url);
    if (!memo.has(k)) {
      const ms = Math.max(1, Math.min(timeoutMs, deadline ? deadline - Date.now() : timeoutMs));
      const t = AbortSignal.timeout(ms);
      memo.set(k, fetchFn(url, { ...init, signal: t }));
    }
    return memo.get(k).then((r) => (typeof r?.clone === "function" ? r.clone() : r));
  };
}

// Pull the picked pairs. Never throws.
//   deps.fetch / store / now / log — as for pullOne.
//   deps.deadline — epoch ms (the run's hard stop): no scoring after it, and
//     whatever has not landed by then is left for a later run.
export async function runCampaignPages(deps = {}) {
  const log = deps.log ?? console.log;
  const picks = deps.picks || [];
  const ledger = deps.ledger ?? normaliseLedger(null);
  const nowFn = deps.now ?? (() => new Date());
  const deadline = deps.deadline ?? null;
  const fetchFn = sharedFetch(deps.fetch ?? globalThis.fetch, { timeoutMs: deps.timeoutMs ?? FETCH_TIMEOUT_MS, deadline });
  const landed = [];
  const pullCp = async (src) => {
    const base = { politician_id: src.politician_id, topic: src.topic, url: src.url, no_prior_record: !!src.no_prior_record };
    const candidates = [];
    let deferred = false;
    const onRecord = async (stored) => {
      if (deadline && Date.now() >= deadline) { deferred = true; log(`campaign-pages: stance-score: DEFERRED ${stored.politician_id}|${stored.topic}|${stored.source_id} — landed after the run's hard stop; raw page stored, not scored`); return; }
      const g = gateForScoring(stored);
      const gl = gateLine("campaign-pages: stance-score", stored, g);
      if (gl) log(gl);
      if (g.skip) return;
      // Prefixed so nothing that reads "stance-score: …" lines mistakes them for crawler finds.
      const scored = scoreRecordCandidates(g.rec, { log: (l) => log(`campaign-pages: ${l}`) });
      for (const { candidate: c } of scored) {
        candidates.push({ topic: c.topic, position: c.position, confidence: c.confidence, takes_clear_position: !!c.takes_clear_position });
        log(`campaign-pages: CANDIDATE ${stored.politician_id}|${c.topic}|${stored.source_id} — ${c.position} (confidence ${c.confidence}) · log-only, not written`);
      }
    };
    let r;
    try { r = await pullOne(src, { fetch: fetchFn, store: deps.store, now: nowFn, onRecord, log }); }
    catch (e) { r = { ok: false, url: src.url, error: String(e?.message || e), error_class: "other" }; }
    const e = (ledger.pids[src.politician_id] ||= { raw_topics: [], topics: {}, fails: {} });
    const fk = `${src.topic}|${normUrl(src.url)}`;
    if (r.ok) {
      e.topics[src.topic] = { url: src.url, at: nowFn().toISOString(), key: r.key };
      delete e.fails[fk];
      log(`campaign-pages: OK ${src.politician_id}|${src.topic} ${src.url} → ${r.key} (${r.body_chars} chars) · ${candidates.length} candidate(s) logged${src.no_prior_record ? " · first ingest record for this politician" : ""}`);
    } else {
      const prev = e.fails[fk];
      e.fails[fk] = { n: (prev?.n || 0) + 1, at: nowFn().toISOString(), error: String(r.error || "").slice(0, 200) };
      log(`campaign-pages: FAIL ${src.politician_id}|${src.topic} ${src.url} — ${r.error}; retried after ${Math.round(CAMPAIGN_PAGES_RETRY_MS / 3600_000)} h (attempt ${e.fails[fk].n} of ${CAMPAIGN_PAGES_MAX_FAILS})`);
    }
    const out = { ...base, ok: !!r.ok, ...(r.key ? { key: r.key } : {}), ...(r.ok ? {} : { error: r.error, error_class: r.error_class || "other" }), ...(deferred ? { deferred: true } : {}), candidates };
    landed.push(out);
    return out;
  };
  const all = Promise.all(picks.map((s) => pullCp(s).catch((e) => ({ politician_id: s.politician_id, topic: s.topic, url: s.url, ok: false, error: String(e?.message || e), candidates: [] }))));
  all.catch(() => {});
  let timer;
  const stop = deadline ? new Promise((res) => { timer = setTimeout(() => res(null), Math.max(0, deadline - Date.now())); }) : null;
  const done = stop ? await Promise.race([all, stop]) : await all;
  clearTimeout(timer);
  const results = done || [...landed];
  const pendingAtStop = done ? 0 : picks.length - results.length;
  if (!done) log(`campaign-pages: HARD STOP — ${pendingAtStop} page(s) still in flight are left for a later run (not recorded as ingested)`);
  return { results, pending_at_stop: pendingAtStop, ledger };
}

export const campaignPagesLine = (sel, run) => {
  const t = sel.tally;
  const ok = (run?.results || []).filter((r) => r.ok);
  const failed = (run?.results || []).filter((r) => !r.ok).length;
  const firsts = new Set(ok.filter((r) => r.no_prior_record).map((r) => r.politician_id)).size;
  const cands = (run?.results || []).reduce((n, r) => n + (r.candidates?.length || 0), 0);
  return `campaign-pages: ${sel.urls} newly discovered URL(s) added to this run (${sel.picks.length} politician + topic pair(s): ${CAMPAIGN_PAGES_TOPICS.map((x) => TOPIC_LABEL[x] || x).join(", ")}) · ${t.skipped_ingested} skipped — already ingested (${t.skipped_ledger} in the lane ledger, ${t.skipped_raw_store} found in the raw store) · ${ok.length} stored, ${failed} failed, ${firsts} politician(s) got their first ingest record · ${cands} candidate(s) logged (log-only: no Locker, stated-position or ground-truth writes) · ${sel.pending} pair(s) waiting for a later run · other skips: ${t.skipped_crawler} pulled by the crawler this run, ${t.skipped_host} on a skipped host, ${t.skipped_failing} failing · ${t.checked} raw-store check(s)${t.check_errors ? `, ${t.check_errors} failed` : ""} · ${t.candidates} candidate pair(s) across ${t.politicians} politician(s) in the campaign-pages file`;
};
