// ─────────────────────────────────────────────────────────────────────────────
// Discovered campaign pages — a raw-ingest lane into the Evidence Locker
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
//   · FIRST-PERSON SOURCES — the discovery job also keeps, per politician, a
//     `first_person` list: their official site, press releases / statements,
//     floor remarks / speeches, posts on their own verified accounts, and
//     third-party pages that carry a clear direct quote of them (see
//     raw-ingest-discovery.mjs). Each one is paired with every topic (two
//     topics on one URL still share one fetch and one slot) and goes through
//     the same pull, raw store, scorer and Locker writer as a campaign page.
//     Its ledger slot is "<topic>@<source_id>", so it never stands in for (or
//     is blocked by) the campaign page of that topic. A politician with only
//     first-person sources is in the lane too.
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
//   · SCORE + LOCKER — the existing scorer runs on each stored page, and when
//     the caller hands in `writeLocker` (the raw-ingest cron passes the main
//     crawler's own Locker writer, maybeWriteLockerItem, with the same review
//     flags and ground truth) every candidate goes through it: same excerpt,
//     source type, tier, citation and strength rules (strong ≥ 0.80, weak
//     0.30–0.79, mention below). The cron adds each write to the run's Locker
//     writes, so the politician is in that run's promotion step. Without
//     `writeLocker` the lane is log-only, as it was. The ground-truth file is
//     never written.
//   · LEDGER — a pair is recorded as ingested once its page is stored AND (with
//     the writer on) read through the Locker writer (`locker_at`). A page that
//     lands after the hard stop is stored but not scored, so it is NOT
//     recorded and a later run pulls it again.
//   · REPLAY (one time) — pairs recorded while the lane was log-only carry no
//     `locker_at`. replayCampaignPages reads their stored raw records back
//     (no network fetch), scores them and sends them through the same writer,
//     up to CAMPAIGN_PAGES_REPLAY_PER_RUN per run. When none are left the
//     ledger gets `replay.done_at` and the pass is skipped from then on; the
//     normal ledger skip applies to every pair.
// Never throws; a failed URL never stops the others or the run.

import DISCOVERED_FILE from "../../db/raw-ingest-discovered-2026-11.json" with { type: "json" };
import { pullOne, FETCH_TIMEOUT_MS } from "./raw-ingest-core.mjs";
import { scoreRecordCandidates } from "./video-transcripts.mjs";
import { gateForScoring, gateLine } from "./raw-ingest-score-gate.mjs";
import { inScope } from "./raw-ingest-scope.mjs";
import { setRuntimeDiscovered } from "./page-ownership.mjs";

export const CAMPAIGN_PAGES_TOPICS = ["cost_living", "healthcare_costs"];
// Slots reserved for this lane out of MAX_SOURCES_PER_RUN (the crawler is
// planned under the cap minus what the lane will use, so the total holds).
export const CAMPAIGN_PAGES_PER_RUN = 6;
// Politicians whose raw-store record is checked per run (one list each).
export const CAMPAIGN_PAGES_CHECKS_PER_RUN = 24;
// Ceiling on each raw-store list in pass 2, so a hung Blobs list cannot
// block the rest of the ingest run. Timed-out pids are treated as not
// ingested this run (same as a failed list) and retried later.
export const CAMPAIGN_PAGES_RAW_CHECK_TIMEOUT_MS = 2_500;
// A raw-store check is trusted for this long before it is repeated.
export const CAMPAIGN_PAGES_RECHECK_MS = 7 * 24 * 3600_000;
// A failing pair waits this long before it is tried again; after MAX_FAILS
// failures it is left out until the discovery job finds a different page.
export const CAMPAIGN_PAGES_RETRY_MS = 24 * 3600_000;
export const CAMPAIGN_PAGES_MAX_FAILS = 3;
export const CAMPAIGN_PAGES_LEDGER_KEY = "campaign-pages/ledger.json";
// One-time replay of pairs stored while the lane was log-only: stored raw
// records read back per run (no fetch), and the version the done marker carries.
export const CAMPAIGN_PAGES_REPLAY_PER_RUN = 12;
export const CAMPAIGN_PAGES_REPLAY_VERSION = 1;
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
  const replay = doc && typeof doc === "object" && doc.replay && typeof doc.replay === "object" ? { ...doc.replay } : null;
  for (const [pid, e] of Object.entries(pids)) {
    if (!e || typeof e !== "object") continue;
    out[pid] = {
      ...(e.checked_at ? { checked_at: String(e.checked_at) } : {}),
      raw_topics: Array.isArray(e.raw_topics) ? e.raw_topics.map(String) : [],
      topics: e.topics && typeof e.topics === "object" ? { ...e.topics } : {},
      fails: e.fails && typeof e.fails === "object" ? { ...e.fails } : {},
    };
  }
  return { pids: out, ...(replay ? { replay } : {}) };
}

export async function readCampaignPagesLedger(store, log = console.log) {
  if (!store) return normaliseLedger(null);
  try {
    let doc = await store.get(CAMPAIGN_PAGES_LEDGER_KEY, { type: "json" });
    if (typeof doc === "string") { try { doc = JSON.parse(doc); } catch { doc = null; } }
    return normaliseLedger(doc);
  } catch (e) {
    log(`campaign-pages: ledger unreadable — starting empty (${e?.message || e})`);
    // Flagged so the one-time replay never marks itself done on an empty
    // stand-in for a ledger it could not read.
    return { ...normaliseLedger(null), unreadable: true };
  }
}

export async function saveCampaignPagesLedger(store, ledger, { now = () => new Date(), log = console.log } = {}) {
  if (!store) return false;
  const { unreadable, ...doc } = ledger || {};
  try { await store.setJSON(CAMPAIGN_PAGES_LEDGER_KEY, { ...doc, updated_at: now().toISOString() }); return true; }
  catch (e) { log(`campaign-pages: ledger not saved — ${e?.message || e}`); return false; }
}

// ── The list of pages, read from the discovery Blobs at run time ──
// The scheduled discovery job (campaign-site-discovery-run.mjs) keeps its
// merged results in this store/key (same names; a test pins them). Each run
// reads it so a page found since the last deploy is eligible on the next run.
export const DISCOVERY_RESULTS_STORE = "discovery-results";
export const DISCOVERY_RESULTS_KEY = "campaign-sites.json";
const hasPages = (e) => (Array.isArray(e?.urls) && e.urls.length > 0) || (Array.isArray(e?.first_person) && e.first_person.length > 0);

/**
 * The campaign-pages doc for this run. With a readable Blobs list that holds at
 * least one politician with pages, every politician in it uses the Blobs entry
 * (it replaces the deploy-time one); people only in the deploy-time file keep
 * that entry, so nobody drops out of the lane. A missing, empty or unreadable
 * Blobs list → the deploy-time file, unchanged. Never throws.
 */
export async function loadCampaignPagesDoc(store, { fallback = DISCOVERED_FILE, log = console.log } = {}) {
  const deployFile = (reason) => {
    log(`campaign-pages: list — deploy-time campaign-pages file (${reason})`);
    return { doc: fallback, source: "deploy_file", reason, blob_politicians: 0 };
  };
  if (!store) return deployFile("no discovery store");
  let results;
  try { results = await store.get(DISCOVERY_RESULTS_KEY, { type: "json" }); }
  catch (e) { return deployFile(`discovery Blobs unreadable: ${String(e?.message || e).slice(0, 160)}`); }
  if (!results) return deployFile("discovery Blobs list missing");
  if (typeof results !== "object" || !results.politicians || typeof results.politicians !== "object") return deployFile("discovery Blobs list unreadable");
  const fromBlobs = Object.entries(results.politicians).filter(([, e]) => hasPages(e));
  if (!fromBlobs.length) return deployFile("discovery Blobs list empty");
  const pols = { ...(fallback?.politicians || {}) };
  let added = 0;
  for (const [pid, e] of fromBlobs) { if (!hasPages(pols[pid])) added++; pols[pid] = e; }
  const doc = { ...(fallback || {}), politicians: pols, runtime_list: { source: "blobs", results_updated_at: results.updated_at || null } };
  log(`campaign-pages: list — discovery Blobs (${fromBlobs.length} politician(s) from Blobs, ${added} not in the deploy-time file; results updated ${results.updated_at || "?"})`);
  return { doc, source: "blobs", blob_politicians: fromBlobs.length, added };
}

/** Load this run's list and point the discovery-match rule at it too. */
export async function useCampaignPagesDoc(store, opts = {}) {
  const r = await loadCampaignPagesDoc(store, opts);
  setRuntimeDiscovered(r.source === "blobs" ? r.doc : null);
  return r;
}

// The ledger slot a candidate is recorded under: its topic for a campaign
// page, "<topic>@<source_id>" for a first-person source.
export const ledgerTopicOf = (c) => c?.ledger_topic || c?.topic;

// One page per politician + topic from the campaign-pages file, then each
// first-person source of theirs paired with every topic.
export function campaignPageCandidates(doc = DISCOVERED_FILE, { topics = CAMPAIGN_PAGES_TOPICS } = {}) {
  const people = doc && typeof doc === "object" && doc.politicians && typeof doc.politicians === "object" ? doc.politicians : {};
  const out = [];
  for (const [pid, p] of Object.entries(people)) {
    const pages = (Array.isArray(p?.urls) ? p.urls : []).filter((u) => u && u.source_class === "own_site" && /^https?:\/\//i.test(String(u.url || "")));
    if (pages.length) for (const topic of topics) {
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
    const own = new Set(pages.map((u) => normUrl(u.url)));
    const fp = (Array.isArray(p?.first_person) ? p.first_person : []).filter((u) => u && /^https?:\/\//i.test(String(u.url || "")) && u.source_type && !own.has(normUrl(u.url)));
    for (const f of fp) {
      const source_id = campaignPageSourceId(f.url);
      for (const topic of topics) {
        out.push({
          politician_id: pid,
          topic,
          url: f.url,
          source_type: f.source_type,
          source_tier: Number(f.source_tier) || 1,
          source_id,
          campaign_page: true,
          first_person: true,
          first_person_kind: f.first_person_kind || f.kind || "first_person",
          ledger_topic: `${topic}@${source_id}`,
          ...(p?.name ? { name: p.name } : {}),
        });
      }
    }
  }
  return out;
}

/** How many candidates of each kind ("campaign_page", "press_release", …). */
export function candidateMix(candidates = []) {
  const mix = {};
  for (const c of candidates) { const k = c.first_person ? c.first_person_kind : "campaign_page"; mix[k] = (mix[k] || 0) + 1; }
  return mix;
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
  const tally = { mix: candidateMix(all), candidates: all.length, politicians: new Set(all.map((c) => c.politician_id)).size, skipped_ingested: 0, skipped_ledger: 0, skipped_raw_store: 0, skipped_crawler: 0, skipped_host: 0, skipped_failing: 0, checked: 0, check_errors: 0 };
  // Pids with any Locker evidence, built once. The sort used to call
  // Object.entries(counts).some(...) on every comparison, which froze the
  // cron once the campaign-pages list reached ~150 people (~10k count keys).
  const lockerPids = new Set();
  for (const [k, c] of Object.entries(counts)) {
    const i = k.indexOf("|");
    if (i <= 0) continue;
    if (((c?.strong || 0) + (c?.weak || 0) + (c?.mention || 0)) > 0) lockerPids.add(k.slice(0, i));
  }
  const entry = (pid) => (ledger.pids[pid] ||= { raw_topics: [], topics: {}, fails: {} });
  const ingested = (c) => {
    const e = ledger.pids[c.politician_id];
    if (!e) return null;
    if (e.topics[ledgerTopicOf(c)]) return "ledger";
    // The raw-store topic check stands for the campaign page of that topic; a
    // first-person source is a different page and is tracked by its own slot.
    if (!c.first_person && e.raw_topics.includes(c.topic)) return "raw_store";
    return null;
  };
  const noPriorValue = (pid) => {
    const e = ledger.pids[pid];
    return !lockerPids.has(pid) && !(e && (Object.keys(e.topics).length || e.raw_topics.length));
  };
  // Rebuild after a pass that may have updated ledger.raw_topics.
  const priorCache = () => {
    const m = new Map();
    return (pid) => { if (!m.has(pid)) m.set(pid, noPriorValue(pid)); return m.get(pid); };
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
  let noPrior = priorCache();
  const order = (list) => {
    noPrior = priorCache();
    return [...list].sort((a, b) => (noPrior(b.politician_id) - noPrior(a.politician_id)) || a.politician_id.localeCompare(b.politician_id) || (!!a.first_person - !!b.first_person) || CAMPAIGN_PAGES_TOPICS.indexOf(a.topic) - CAMPAIGN_PAGES_TOPICS.indexOf(b.topic));
  };
  open = order(open);

  // Pass 2: confirm against the raw store, front of the queue first, bounded.
  if (deps.rawStore && typeof deps.rawStore.list === "function" && slots > 0) {
    const toCheck = [];
    for (const c of open) {
      if (toCheck.length >= (deps.checks ?? CAMPAIGN_PAGES_CHECKS_PER_RUN)) break;
      if (stale(c.politician_id) && !toCheck.includes(c.politician_id)) toCheck.push(c.politician_id);
    }
    const checkMs = Number.isFinite(Number(deps.rawCheckTimeoutMs)) ? Number(deps.rawCheckTimeoutMs) : CAMPAIGN_PAGES_RAW_CHECK_TIMEOUT_MS;
    await Promise.all(toCheck.map(async (pid) => {
      let timer;
      try {
        const topics = await Promise.race([
          rawTopicsFor(deps.rawStore, pid),
          new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`timed out after ${checkMs}ms`)), checkMs); }),
        ]);
        const e = entry(pid);
        e.raw_topics = topics;
        e.checked_at = now.toISOString();
        tally.checked++;
      } catch (err) {
        tally.check_errors++;
        log(`campaign-pages: raw-store check failed for ${pid} — ${err?.message || err} (treated as not ingested this run)`);
      } finally { clearTimeout(timer); }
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

// Score one stored page and, with a writer, send every candidate through it.
// The scorer log lines are prefixed so nothing that reads "stance-score: …"
// lines mistakes them for crawler finds. Returns { candidates, writes }.
async function scoreAndWrite(stored, rec, { writeLocker, log, tag = "" }) {
  const scored = scoreRecordCandidates(rec, { log: (l) => log(`campaign-pages: ${l}`) });
  const candidates = [], writes = [];
  if (writeLocker && !scored.length) log(`campaign-pages: evidence-locker: SKIP ${stored.politician_id}|${stored.topic}|${stored.source_id} — no scored candidate${tag}`);
  for (const { candidate: c, raw } of scored) {
    candidates.push({ topic: c.topic, position: c.position, confidence: c.confidence, takes_clear_position: !!c.takes_clear_position });
    if (!writeLocker) {
      log(`campaign-pages: CANDIDATE ${stored.politician_id}|${c.topic}|${stored.source_id} — ${c.position} (confidence ${c.confidence}) · log-only, not written`);
      continue;
    }
    let w;
    try { w = await writeLocker(c, raw); }
    catch (err) { w = { written: false, reason: `writer error: ${err?.message || err}` }; }
    log(`campaign-pages: CANDIDATE ${stored.politician_id}|${c.topic}|${stored.source_id} — ${c.position} (confidence ${c.confidence}) · ${w?.written ? `Locker item written (${w.item?.strength})` : `not written: ${w?.reason || "not written"}`}${tag}`);
    if (w?.written) writes.push({ key: w.key, politician_id: c.politician_id, topic: c.topic, strength: w.item?.strength, confidence: w.item?.confidence });
  }
  return { candidates, writes };
}

// Ledger pairs stored while the lane was log-only (a raw key, no locker_at).
export function replayPending(ledger) {
  const out = [];
  for (const [pid, e] of Object.entries(ledger?.pids || {})) {
    for (const [topic, t] of Object.entries(e?.topics || {})) {
      if (t && t.key && !t.locker_at) out.push({ politician_id: pid, topic, key: t.key, url: t.url });
    }
  }
  return out.sort((a, b) => a.politician_id.localeCompare(b.politician_id) || a.topic.localeCompare(b.topic));
}

// One-time replay (see header). Mutates `ledger`. Never throws.
//   deps.ledger / store (the "raw-ingest" store) / writeLocker / log / now
//   deps.deadline — epoch ms: nothing is started after it.
//   deps.max — records per run (CAMPAIGN_PAGES_REPLAY_PER_RUN).
// Returns { done, already_done?, pending, replayed: [{ politician_id, topic, key, candidates, locker_writes }], missing, writes }.
export async function replayCampaignPages(deps = {}) {
  const log = deps.log ?? console.log;
  const ledger = deps.ledger;
  const nowFn = deps.now ?? (() => new Date());
  const writeLocker = typeof deps.writeLocker === "function" ? deps.writeLocker : null;
  const out = { done: false, pending: 0, replayed: [], missing: 0, writes: [] };
  if (!ledger || !writeLocker || !deps.store) return out;
  if (ledger.replay?.done_at) return { ...out, done: true, already_done: true };
  const pending = replayPending(ledger);
  const max = Math.max(0, deps.max ?? CAMPAIGN_PAGES_REPLAY_PER_RUN);
  for (const p of pending.slice(0, max)) {
    if (deps.deadline && Date.now() >= deps.deadline) break;
    const e = ledger.pids[p.politician_id];
    let rec = null;
    try {
      rec = await deps.store.get(p.key, { type: "json" });
      if (typeof rec === "string") rec = JSON.parse(rec);
    } catch (err) {
      log(`campaign-pages: replay — ${p.politician_id}|${p.topic} raw record ${p.key} unreadable (${err?.message || err}); left for a later run`);
      continue;
    }
    if (!rec || typeof rec !== "object" || !rec.body) {
      // Nothing to replay: forget the pair so the lane pulls the page again.
      delete e.topics[p.topic];
      out.missing++;
      log(`campaign-pages: replay — ${p.politician_id}|${p.topic} raw record ${p.key} not found; pair cleared, the lane pulls the page again`);
      continue;
    }
    const stored = Object.freeze({ ...rec, key: p.key });
    const g = gateForScoring(stored);
    const gl = gateLine("campaign-pages: replay: stance-score", stored, g);
    if (gl) log(gl);
    const s = g.skip ? { candidates: [], writes: [] } : await scoreAndWrite(stored, g.rec, { writeLocker, log, tag: " · replay" });
    const at = nowFn().toISOString();
    e.topics[p.topic] = { ...e.topics[p.topic], locker_at: at, locker_written: s.writes.length, replayed_at: at };
    out.replayed.push({ politician_id: p.politician_id, topic: p.topic, key: p.key, candidates: s.candidates.length, locker_writes: s.writes.length });
    out.writes.push(...s.writes);
  }
  out.pending = replayPending(ledger).length;
  if (!out.pending && !ledger.unreadable) {
    ledger.replay = { version: CAMPAIGN_PAGES_REPLAY_VERSION, done_at: nowFn().toISOString() };
    out.done = true;
  }
  return out;
}

export const campaignPagesReplayLine = (r) => r.already_done
  ? "campaign-pages: replay — already complete, skipped"
  : `campaign-pages: replay — ${r.replayed.length} stored page(s) from the log-only period read back through the Locker writer this run, ${r.writes.length} Locker item(s) written${r.missing ? `, ${r.missing} raw record(s) missing (pairs cleared for a fresh pull)` : ""} · ${r.pending} left${r.done ? " · replay complete, marker set; skipped from now on" : ""}`;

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
  const writeLocker = typeof deps.writeLocker === "function" ? deps.writeLocker : null;
  const landed = [];
  const pullCp = async (src) => {
    const base = { politician_id: src.politician_id, topic: src.topic, url: src.url, no_prior_record: !!src.no_prior_record, ...(src.first_person ? { first_person_kind: src.first_person_kind } : {}) };
    const candidates = [];
    const writes = [];
    let deferred = false;
    let scoredThrough = false;
    const onRecord = async (stored) => {
      if (deadline && Date.now() >= deadline) { deferred = true; log(`campaign-pages: stance-score: DEFERRED ${stored.politician_id}|${stored.topic}|${stored.source_id} — landed after the run's hard stop; raw page stored, not scored`); return; }
      const g = gateForScoring(stored);
      const gl = gateLine("campaign-pages: stance-score", stored, g);
      if (gl) log(gl);
      if (g.skip) { scoredThrough = true; return; }
      const s = await scoreAndWrite(stored, g.rec, { writeLocker, log });
      candidates.push(...s.candidates);
      writes.push(...s.writes);
      scoredThrough = true;
    };
    let r;
    try { r = await pullOne(src, { fetch: fetchFn, store: deps.store, now: nowFn, onRecord, log }); }
    catch (e) { r = { ok: false, url: src.url, error: String(e?.message || e), error_class: "other" }; }
    const e = (ledger.pids[src.politician_id] ||= { raw_topics: [], topics: {}, fails: {} });
    const fk = `${src.topic}|${normUrl(src.url)}`;
    if (r.ok && writeLocker && deferred) {
      // Stored after the hard stop, never scored: not recorded, pulled again later.
      delete e.fails[fk];
      log(`campaign-pages: OK ${src.politician_id}|${src.topic} ${src.url} → ${r.key} (${r.body_chars} chars) · not scored (hard stop) — not recorded as ingested, pulled again on a later run`);
    } else if (r.ok) {
      const at = nowFn().toISOString();
      e.topics[ledgerTopicOf(src)] = { url: src.url, at, key: r.key, ...(src.first_person ? { first_person_kind: src.first_person_kind } : {}), ...(writeLocker && scoredThrough ? { locker_at: at, locker_written: writes.length } : {}) };
      delete e.fails[fk];
      log(`campaign-pages: OK ${src.politician_id}|${src.topic} ${src.url} → ${r.key} (${r.body_chars} chars) · ${candidates.length} candidate(s) ${writeLocker ? `scored, ${writes.length} Locker item(s) written` : "logged"}${src.no_prior_record ? " · first ingest record for this politician" : ""}`);
    } else {
      const prev = e.fails[fk];
      e.fails[fk] = { n: (prev?.n || 0) + 1, at: nowFn().toISOString(), error: String(r.error || "").slice(0, 200) };
      log(`campaign-pages: FAIL ${src.politician_id}|${src.topic} ${src.url} — ${r.error}; retried after ${Math.round(CAMPAIGN_PAGES_RETRY_MS / 3600_000)} h (attempt ${e.fails[fk].n} of ${CAMPAIGN_PAGES_MAX_FAILS})`);
    }
    const out = { ...base, ok: !!r.ok, ...(r.key ? { key: r.key } : {}), ...(r.ok ? {} : { error: r.error, error_class: r.error_class || "other" }), ...(deferred ? { deferred: true } : {}), candidates, ...(writeLocker ? { locker_writes: writes } : {}) };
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
  const locker = (run?.results || []).some((r) => Array.isArray(r.locker_writes));
  const lw = (run?.results || []).reduce((n, r) => n + (r.locker_writes?.length || 0), 0);
  const fpPicked = (sel.picks || []).filter((p) => p.first_person).length;
  const fpMix = Object.entries(t.mix || {}).filter(([k]) => k !== "campaign_page");
  const fpNote = fpMix.length ? ` · first-person sources: ${fpMix.map(([k, n]) => `${n} ${k.replace(/_/g, " ")}`).join(", ")} candidate pair(s), ${fpPicked} picked this run` : "";
  const candNote = locker ? `${cands} candidate(s) scored, ${lw} Locker item(s) written (promoted with this run's stance recompute)` : `${cands} candidate(s) logged (log-only: no Locker, stated-position or ground-truth writes)`;
  return `campaign-pages: ${sel.urls} newly discovered URL(s) added to this run (${sel.picks.length} politician + topic pair(s): ${CAMPAIGN_PAGES_TOPICS.map((x) => TOPIC_LABEL[x] || x).join(", ")}) · ${t.skipped_ingested} skipped — already ingested (${t.skipped_ledger} in the lane ledger, ${t.skipped_raw_store} found in the raw store) · ${ok.length} stored, ${failed} failed, ${firsts} politician(s) got their first ingest record · ${candNote} · ${sel.pending} pair(s) waiting for a later run · other skips: ${t.skipped_crawler} pulled by the crawler this run, ${t.skipped_host} on a skipped host, ${t.skipped_failing} failing · ${t.checked} raw-store check(s)${t.check_errors ? `, ${t.check_errors} failed` : ""} · ${t.candidates} candidate pair(s) across ${t.politicians} politician(s) in the campaign-pages file${fpNote}`;
};
