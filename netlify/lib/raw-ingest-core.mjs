import { REQUESTED_POLITICIANS } from "./raw-ingest-expansion.mjs";
import { describeFetchError, pullProbeFirst } from "./raw-ingest-hosts.mjs";
import { EXTRA_SOURCES, NEW_STATE_LEGISLATORS, SOURCE_CLASSES, NEW_SOCIAL_ROSTER, SOCIAL_SOURCES, OWN_SITE_NEWSROOMS, NEWLY_ELECTED_SOURCES, OFFICIAL_FEEDS, FOCUS_LIST_SOURCES, WY_LEGISLATOR_SOURCES } from "./raw-ingest-source-types.mjs";
import { pullYouTube, pullYouTubeVideo, pullOfficialFeed, isSocial, SOCIAL_CLASSES } from "./raw-ingest-social.mjs";
import { pullSpeechTranscript, VIDEO_SPEECH_SOURCES } from "./raw-ingest-video.mjs";
import { preferWordGaps } from "./raw-ingest-word-gap.mjs";
import POOL_EXPANSION from "../../db/raw-ingest-pool-expansion-2026-11.json" with { type: "json" };
import FULL_ROSTER from "../../db/raw-ingest-full-roster-2026-11.json" with { type: "json" };
import OFFICIAL_CITED from "../../db/raw-ingest-official-cited-2026-11.json" with { type: "json" };
import LEGISLATURE_DIRECTORY from "../../db/raw-ingest-legislature-directory-2026-11.json" with { type: "json" };
import DIRECT_CITED from "../../db/raw-ingest-direct-cited-2026-11.json" with { type: "json" };
import DISCOVERED from "../../db/raw-ingest-discovered-2026-11.json" with { type: "json" };
import OPENSTATES_MEMBER_PAGES from "../../db/raw-ingest-openstates-member-pages-2026-12.json" with { type: "json" };
import STATE_LEG_URL_SEED_BATCH1 from "../../db/raw-ingest-state-leg-url-seed-batch1.json" with { type: "json" };
import STATE_LEG_URL_SEED_BATCH2 from "../../db/raw-ingest-state-leg-url-seed-batch2.json" with { type: "json" };
import STATE_LEG_URL_SEED_BATCH3 from "../../db/raw-ingest-state-leg-url-seed-batch3.json" with { type: "json" };
import STATE_LEG_URL_SEED_BATCH4 from "../../db/raw-ingest-state-leg-url-seed-batch4.json" with { type: "json" };
import STATE_LEG_URL_SEED_ROSTER_CLEANUP from "../../db/raw-ingest-state-leg-url-seed-roster-cleanup.json" with { type: "json" };
import STATE_LEG_URL_SEED_MI_HI from "../../db/raw-ingest-state-leg-url-seed-mi-hi.json" with { type: "json" };
import STATE_LEG_URL_SEED_MAINE_133RD from "../../db/raw-ingest-state-leg-url-seed-maine-133rd.json" with { type: "json" };
import STATE_LEG_URL_SEED_AL from "../../db/raw-ingest-state-leg-url-seed-al.json" with { type: "json" };
import STATE_LEG_URL_SEED_KY from "../../db/raw-ingest-state-leg-url-seed-ky.json" with { type: "json" };
import STATE_LEG_URL_SEED_IA from "../../db/raw-ingest-state-leg-url-seed-ia.json" with { type: "json" };
import STATE_LEG_URL_SEED_FINAL_4 from "../../db/raw-ingest-state-leg-url-seed-final-4.json" with { type: "json" };
import STATE_LEG_URL_SEED_KS from "../../db/raw-ingest-state-leg-url-seed-ks.json" with { type: "json" };
import SHARE_INDEX from "../../db/share-index.json" with { type: "json" };
import PRIORITY_PEOPLE from "../../db/priority-people.json" with { type: "json" };
import ZERO_STANCE_QUEUE from "../../db/zero-stance-queue.json" with { type: "json" };
import MEMBER_MAP from "../../db/vr-member-map.json" with { type: "json" };
import { RETIRED_SOURCES } from "./raw-ingest-retired.mjs";
import { resolveRoster } from "./raw-ingest-resolve.mjs";
import { applyCorrections } from "./raw-ingest-corrections.mjs";

export { OFFICIAL_FEEDS, EXTRA_SOURCES, SOURCE_CLASSES, SOCIAL_SOURCES, SOCIAL_CLASSES, OWN_SITE_NEWSROOMS, isSocial };

// ─────────────────────────────────────────────────────────────────────────────
// raw-ingest-core.mjs — Phase 3 ingestion pipeline, RAW STORE ONLY
// ─────────────────────────────────────────────────────────────────────────────
// Pulls each configured source and stores exactly what came back: body, URL,
// timestamp, source type. It does NOT parse, score, or derive a stance — no
// position, no confidence, no contradiction flags. The ground-truth record in
// db/stance-ground-truth-talarico-cost-of-living.json is the benchmark a later
// phase compares against; this module never reads or writes it.
//
// Pure and dependency-injected (fetch, store, now) so the test suite can invoke
// it without network or a Blobs environment.

export const RAW_STORE_NAME = "raw-ingest";

// Phase 5 source set: 8 real, stable campaign/official pages, 5 politicians,
// 2 topics (cost_living — the ground-truth topic — and healthcare_costs).
// Each source's key is unique: (politician_id, topic) alone when that pair has
// one source, plus a `source_id` slug when a pair has more than one — so every
// source writes its own raw record per run and the original Talarico key
// layout is unchanged. The first entry is the Phase 2 ground-truth source.
export const SOURCES = [
  // ── cost_living ──
  { politician_id: "james_talarico", topic: "cost_living", source_type: "campaign issue page",
    url: "https://jamestalarico.com/issue/taxes-cost-of-living/" },
  { politician_id: "gina_hinojosa", topic: "cost_living", source_type: "campaign priority page",
    url: "https://ginafortexas.com/priority/an-affordable-texas-that-works-for-everyone/" },
  { politician_id: "gina_hinojosa", topic: "cost_living", source_type: "speech (victory remarks transcript)",
    source_id: "victory-remarks",
    url: "https://ginafortexas.com/2026/11/remarks-governor-elect-hinojosa-declares-victory-in-texas-governors-race/" },
  { politician_id: "greg_abbott", topic: "cost_living", source_type: "campaign policy page",
    url: "https://www.gregabbott.com/policy/" },
  { politician_id: "greg_abbott", topic: "cost_living", source_type: "campaign newsletter post",
    source_id: "affordability-agenda",
    url: "https://govgregabbott.substack.com/p/the-path-to-number-one-governor-abbotts" },
  // ── healthcare_costs ──
  { politician_id: "james_talarico", topic: "healthcare_costs", source_type: "campaign issue page",
    url: "https://jamestalarico.com/issue/health-care/" },
  { politician_id: "ken_paxton", topic: "healthcare_costs", source_type: "campaign issues page",
    url: "https://www.kenpaxton.com/issues" },
  { politician_id: "john_cornyn", topic: "healthcare_costs", source_type: "official Senate issue page",
    url: "https://www.cornyn.senate.gov/issues/health-care/" },
];

// Per-run time budget. The cron runs every minute and a scheduled function is
// cut off at 30 s, so a run aims to finish inside RUN_BUDGET_MS. A run makes
// two concurrent fetch passes — the official-pattern/discovery check, then the
// pull — so the two ceilings below add up to well under the budget even if
// every site hangs, leaving room for Blobs writes and scoring. A run that goes
// over the budget logs a "raw-ingest: SLOW RUN" line; if those show up
// regularly, set PDX_RAW_INGEST_MAX_POLITICIANS=8 (or toward 5–6).
export const RUN_BUDGET_MS = 25_000;
// Per-source fetch ceiling for the pull. Sources are pulled concurrently.
export const FETCH_TIMEOUT_MS = 12_000;
// Per-page ceiling for the stable-page (discovery / official pattern) check.
export const DISCOVERY_TIMEOUT_MS = 8_000;

// Hard ceiling on stored body size (bytes of text) — a campaign page is far
// smaller; this only guards against a runaway response.
export const MAX_BODY_CHARS = 2_000_000;

export function rawKey(src, fetchedAt) {
  // e.g. james_talarico/cost_living/2026-11-07T07-00-00-000Z.json
  //      greg_abbott/cost_living/affordability-agenda/2026-11-07T07-00-00-000Z.json
  const ts = fetchedAt.replace(/[:.]/g, "-");
  const parts = [src.politician_id, src.topic, src.source_id].filter(Boolean);
  return `${parts.join("/")}/${ts}.json`;
}

const CHANNEL_ID_RE = /\b(UC[A-Za-z0-9_-]{22})\b/;
/** The politician's verified own YouTube channel ids: roster channel sources plus the video-speech config. */
export function ownYouTubeChannels(pid) {
  const ids = new Set();
  const row = ROSTER.find((r) => r.politician_id === pid);
  for (const s of row?.sources || []) {
    if (s?.source_class !== "youtube") continue;
    const id = s.channel_id || CHANNEL_ID_RE.exec(String(s.url || ""))?.[1];
    if (id) ids.add(id);
  }
  for (const ch of VIDEO_SPEECH_SOURCES?.[pid]?.youtube_channels || []) if (ch?.channel_id) ids.add(ch.channel_id);
  return [...ids];
}
/** The politician's display name from the roster (for the "named in the title" check). */
export function politicianNameOf(pid) {
  return ROSTER.find((r) => r.politician_id === pid)?.name || FULL_ROSTER.find?.((r) => r.politician_id === pid)?.name || "";
}

export async function pullOne(src, { fetch, store, now = () => new Date(), onRecord, log, transcriptStore = null }) {
  // A channel video with a cached transcript is scored like a page; the rest
  // stay unscored mentions and are queued for the background transcriber.
  if (src.source_class === "youtube") return pullYouTube(src, { fetch, store, now, onRecord, log: log ?? console.log, storeName: RAW_STORE_NAME, transcriptStore });
  // A cited video from the politician's own channel (tier 2): with a cached
  // transcript, one page-shaped raw record that IS scored like any page.
  if (src.source_class === "official_feed") return pullOfficialFeed(src, { fetch, store, now, onRecord, log: log ?? console.log, storeName: RAW_STORE_NAME });
  // Any uploader channel is allowed; a channel other than the politician's own
  // or an institutional one requires the title and transcript to identify the politician.
  if (src.source_class === "youtube_video") return pullYouTubeVideo(src, { fetch, store, now, onRecord, log: log ?? console.log, storeName: RAW_STORE_NAME, transcriptStore, ownChannels: [...ownYouTubeChannels(src.politician_id), ...(/^UC[A-Za-z0-9_-]{22}$/.test(String(src.own_channel_id || "")) ? [src.own_channel_id] : [])], politicianName: politicianNameOf(src.politician_id) });
  // A floor speech / hearing transcript (raw-ingest-video.mjs): only the
  // member's own speaking turns become the record body, then the same hook.
  if (src.source_class === "floor_speech" || src.source_class === "hearing_transcript") return pullSpeechTranscript(src, { fetch, store, now, onRecord, log: log ?? console.log, storeName: RAW_STORE_NAME });
  const fetchedAt = now().toISOString();
  try {
    const res = await fetch(src.url, {
      headers: { "user-agent": "PolitiDex raw-ingest (+https://politidex.fyi/crawler)", accept: "text/html,*/*" },
      redirect: "follow",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    const body = (await res.text()).slice(0, MAX_BODY_CHARS);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (!body.trim()) throw new Error("empty body");
    const record = {
      url: src.url,
      final_url: res.url || src.url,
      fetched_at: fetchedAt,
      source_type: src.source_type,
      politician_id: src.politician_id,
      topic: src.topic,
      ...(src.source_id ? { source_id: src.source_id } : {}),
      ...(src.source_tier ? { source_tier: sourceTierOf(src) } : {}),
      http_status: res.status,
      content_type: res.headers?.get?.("content-type") || null,
      body_chars: body.length,
      body,
    };
    const key = rawKey(src, fetchedAt);
    await store.setJSON(key, record);
    console.log(`raw-ingest: OK ${src.url} → ${RAW_STORE_NAME}/${key} (${body.length} chars, HTTP ${res.status})`);
    // Optional post-store hook (Phase 5: log-only candidate scoring). It runs
    // only after the record is safely stored, gets a frozen copy, and its
    // errors are contained here — it can never undo a store or stop the run.
    if (onRecord) {
      try { await onRecord(Object.freeze({ ...record, key })); }
      catch (e) { console.log(`raw-ingest: hook error for ${key} — ${e?.message || e}`); }
    }
    return { ok: true, key, url: src.url, fetched_at: fetchedAt, body_chars: body.length };
  } catch (e) {
    // "fetch failed" alone says nothing: the class + cause (dns, timeout,
    // reset, tls, 403, 429 …) go into the log line and the result.
    const { cls, error } = describeFetchError(e);
    console.log(`raw-ingest: FAIL ${src.url} at ${fetchedAt} — ${error}`);
    return { ok: false, url: src.url, fetched_at: fetchedAt, error, error_class: cls };
  }
}

// ── Phase 6: simple discovery ────────────────────────────────────────────────
// One additional known URL pattern per politician already in SOURCES — their
// issues/priorities index or an official newsroom page. Each run checks every
// pattern once; a page that answers as a stable page (see isStablePage) and is
// not already in the pull list is added to THAT run's pull list only (nothing
// is persisted), until the run reaches MAX_SOURCES_PER_RUN. Each discovered
// page keeps the politician's existing topic and carries a `source_id` so its
// raw record key never collides with the configured source's key.
// Per-run caps (the cron runs every minute):
//   · MAX_POLITICIANS_PER_RUN — whole politicians the planner takes per run
//     (12 by default, up from 8; a full rotation drops from about 68 h to
//     about 45 h). Set PDX_RAW_INGEST_MAX_POLITICIANS=8 in the site
//     environment to revert without a code change, or 5–6 if runs run slow.
//     Read at load, like the other PDX_RAW_INGEST_* switches. Values are
//     clamped to 1–12, so the cap can only be lowered.
//   · MAX_SOURCES_PER_POLITICIAN — pages + official pattern pulled for one
//     politician in one run (raised from 2–3). Unchanged.
//   · MAX_SOURCES_PER_RUN — total pulled sources per run (raised from 11).
//     Unchanged at 36. Soft budget (25 s) and hard stop (36 s) are unchanged.
export const MAX_POLITICIANS_PER_RUN_DEFAULT = 12;
export const MAX_POLITICIANS_PER_RUN_REVERT = 8;
export function politiciansPerRunFromEnv(env = typeof process !== "undefined" ? process.env : undefined) {
  const raw = env?.PDX_RAW_INGEST_MAX_POLITICIANS;
  if (raw == null || String(raw).trim() === "") return MAX_POLITICIANS_PER_RUN_DEFAULT;
  const n = Number.parseInt(String(raw), 10);
  if (!Number.isFinite(n) || n < 1) return MAX_POLITICIANS_PER_RUN_DEFAULT;
  return Math.min(MAX_POLITICIANS_PER_RUN_DEFAULT, Math.trunc(n));
}
export const MAX_POLITICIANS_PER_RUN = politiciansPerRunFromEnv();
export const MAX_SOURCES_PER_POLITICIAN = 6;
export const MAX_SOURCES_PER_RUN = 36;

export const DISCOVERY_PATTERNS = [
  { politician_id: "james_talarico", topic: "cost_living", source_type: "campaign issues index",
    source_id: "discovered-issues-index", url: "https://jamestalarico.com/issues/" },
  { politician_id: "gina_hinojosa", topic: "cost_living", source_type: "campaign priorities index",
    source_id: "discovered-priorities-index", url: "https://ginafortexas.com/priorities/" },
  { politician_id: "greg_abbott", topic: "cost_living", source_type: "official newsroom index",
    source_id: "discovered-newsroom", url: "https://gov.texas.gov/news" },
  { politician_id: "ken_paxton", topic: "healthcare_costs", source_type: "official newsroom index",
    source_id: "discovered-newsroom", url: "https://www.texasattorneygeneral.gov/news/releases" },
  { politician_id: "john_cornyn", topic: "healthcare_costs", source_type: "official Senate key-issue page",
    source_id: "discovered-key-issue", url: "https://www.cornyn.senate.gov/key-issues/health-care/" },
];

export const MIN_STABLE_BODY_CHARS = 200;

const normUrl = (u) => {
// Montana's Legislator Explorer keeps the member id after "#" (https://legislators.legmt.gov/#/legislator/<id>),
// so for that host only, a "#/legislator/<digits>" route stays part of the normalized URL (final-4 tier-3 cleanup).
const montanaExplorerHash = (x) => (x.hostname.toLowerCase().replace(/^www\d?\./, "") === "legislators.legmt.gov" && /^#\/legislator\/\d{1,6}$/.test(x.hash) ? x.hash : "");
  try { const x = new URL(u); const mt = montanaExplorerHash(x); x.hash = ""; return (x.origin + x.pathname.replace(/\/+$/, "") + x.search + mt).toLowerCase(); }
  catch { return String(u || "").toLowerCase(); }
};

/**
 * A stable page: HTTP 2xx, HTML (when a content type is given), a real body,
 * and it did not redirect off-host or to the site's home page.
 */
export function isStablePage(requestedUrl, res, body) {
  if (!res?.ok) return { ok: false, why: `HTTP ${res?.status}` };
  const ct = res.headers?.get?.("content-type") || "";
  if (ct && !/html/i.test(ct)) return { ok: false, why: `not HTML (${ct})` };
  if (String(body || "").trim().length < MIN_STABLE_BODY_CHARS) return { ok: false, why: "body too small" };
  try {
    const want = new URL(requestedUrl), got = new URL(res.url || requestedUrl);
    if (got.hostname.replace(/^www\./, "") !== want.hostname.replace(/^www\./, "")) return { ok: false, why: `redirected off-host to ${got.hostname}` };
    if (want.pathname.replace(/\/+$/, "") && !got.pathname.replace(/\/+$/, "")) return { ok: false, why: "redirected to home page" };
  } catch { return { ok: false, why: "bad URL" }; }
  return { ok: true, why: "stable" };
}

/**
 * Check each pattern whose politician is in `sources`; return the pull list
 * extended with every new stable page, never exceeding `max` entries.
 * Never throws. Logs one "discovery:" line per pattern plus a summary.
 */
// `onBody(pattern, res, body)` (optional) receives each stable page's body so
// the fresh-page harvest (raw-ingest-fresh.mjs) can read its links without a
// second fetch; its errors never affect discovery.
export async function discoverSources(sources, { fetch, log = console.log, patterns = DISCOVERY_PATTERNS, max = MAX_SOURCES_PER_RUN, restrict = true, onBody = null } = {}) {
  const known = new Set(sources.map((s) => normUrl(s.url)));
  const pols = new Set(sources.map((s) => s.politician_id));
  // `restrict: false` (the rotation planner) checks every pattern it was given:
  // a politician whose only page this run is their official pattern still counts.
  const eligible = restrict ? patterns.filter((p) => pols.has(p.politician_id)) : patterns;
  const checks = await Promise.all(eligible.map(async (p) => {
    if (known.has(normUrl(p.url))) return { p, ok: false, why: "already in pull list" };
    try {
      const res = await fetch(p.url, {
        headers: { "user-agent": "PolitiDex raw-ingest (+https://politidex.fyi/crawler)", accept: "text/html,*/*" },
        redirect: "follow",
        signal: AbortSignal.timeout(DISCOVERY_TIMEOUT_MS),
      });
      const body = await res.text();
      const stable = isStablePage(p.url, res, body);
      if (stable.ok && onBody) { try { onBody(p, res, body); } catch {} }
      return { p, ...stable };
    } catch (e) {
      return { p, ok: false, why: describeFetchError(e).error };
    }
  }));
  const out = [...sources];
  const added = [];
  for (const c of checks) {
    if (!c.ok) { log(`discovery: SKIP ${c.p.politician_id} ${c.p.url} — ${c.why}`); continue; }
    if (out.length >= max) { log(`discovery: CAP ${c.p.politician_id} ${c.p.url} — stable, but the run is at ${max} sources`); continue; }
    known.add(normUrl(c.p.url));
    out.push(c.p);
    added.push(c.p);
    log(`discovery: NEW ${c.p.politician_id}|${c.p.topic} ${c.p.url} (${c.p.source_type}${c.p.official_kind ? " · " + (OFFICIAL_KINDS[c.p.official_kind] || c.p.official_kind) : ""}) — added to this run's pull list`);
  }
  log(`discovery: ${added.length} new URL(s) added — ${out.length} source(s) this run (cap ${max})`);
  return { sources: out, added };
}

export async function runRawIngest(deps, sources = SOURCES) {
  // Concurrent; pullOne never throws, so one failed source cannot block the rest.
  // Results (and the summary) keep source order.
  // `probeHosts` (the cron): pages on one host go probe-first, so a host that is
  // down costs one fetch (raw-ingest-hosts.mjs pullProbeFirst).
  // `onResult(result, src)` (optional) hears each pull as it finishes, so a
  // caller that stops waiting early (the cron's hard stop) knows what landed.
  const pull = async (src) => {
    const r = await pullOne(src, deps);
    if (deps.onResult) { try { deps.onResult(r, src); } catch { /* a listener never stops a pull */ } }
    return r;
  };
  // `shouldStart()` (optional, probe-first only): false → no new pull begins
  // (the cron's hard stop). `failedHosts` (optional Map) collects the hosts
  // skipped for the rest of the run. A host-skipped page is reported through
  // `onResult` too, so the caller knows it is settled, not in flight.
  const all = deps.probeHosts
    ? await pullProbeFirst(sources, pull, {
      log: deps.log ?? console.log,
      ...(deps.shouldStart ? { shouldStart: deps.shouldStart } : {}),
      ...(deps.failedHosts ? { failedHosts: deps.failedHosts } : {}),
      onSkip: deps.onResult ? (r, src) => deps.onResult(r, src) : null,
    })
    : await Promise.all(sources.map(pull));
  // A page the hard stop kept from starting has no result: left for a later run.
  const notStarted = all.filter((r) => !r).length;
  const results = all.filter(Boolean);
  const failed = results.filter((r) => !r.ok).length;
  const skipped = results.filter((r) => r.host_skipped).length;
  const classes = {};
  for (const r of results) if (!r.ok && !r.host_skipped) classes[r.error_class || "other"] = (classes[r.error_class || "other"] || 0) + 1;
  console.log(`raw-ingest: run complete — ${results.length - failed} ok, ${failed} failed`);
  if (failed) console.log(`raw-ingest: failures by class — ${Object.entries(classes).map(([c, n]) => `${c} ×${n}`).join(", ") || "none"}${skipped ? ` · ${skipped} page(s) skipped (host failed earlier in this run)` : ""}`);
  if (notStarted) console.log(`raw-ingest: ${notStarted} page(s) not started — the run's hard stop came first; left for a later run`);
  return { ok: failed === 0 && !notStarted, results, ...(notStarted ? { not_started: notStarted } : {}) };
}

// ── Roster rotation + official sources ──────────────────────────────────────
// The fixed five above stay the configured core. ROSTER widens the pool: each
// entry is one politician, the topic pages to pull for them, and ONE official
// government pattern (state legislature member/news page, a member's House or
// Senate newsroom — the Congress pattern — or a governor/agency newsroom).
//
// PRIORITY. `has_board` = the politician is the sitting holder of a seat with a
// district board (SEAT_HOLDERS); `has_stances` = at least one stated position
// on file (ISSUE_STANCE_DATA). Tier 1 = a sitting member with a board AND
// several (≥ SEVERAL_STANCES) stated positions; tier 2 = a board or stated
// positions; tier 3 = the rest of the previous 13-politician roster, kept so
// nobody already rotating drops out, plus every other politician on the site
// roster (the full-roster rows below, `full_roster: true`).
//
// BASELINE (per issue). A politician + issue is FILLED once the Locker holds
// 1 strong item or 3 weak items for it (any mix of the same weight; mentions
// count for nothing). The planner stops chasing a filled issue: that
// politician's pages on it are left out of the pull list. A politician whose
// every page is on a filled issue drops to the "deprioritised" band — behind
// everyone with an open issue, and in only one rotation cycle out of
// DEPRIORITISED_EVERY_CYCLES. Anything new a run happens to find on a filled
// issue is still stored by the Locker writer as usual.
//
// ROTATION. planRun(state) works in cycles. Each cycle visits every eligible
// politician once, in priority order (band, then tier, then roster order),
// taking whole politicians (their pages + their official pattern) while the run
// stays within MAX_SOURCES_PER_RUN. `state` ({ cycle, done }) lives in
// its own tiny Blobs store (ROTATION_STORE_NAME); a missing or unreadable
// state — or the older `{ cursor }` doc — starts a fresh cycle.
//
// Congress.gov member pages answer automated fetches with HTTP 403, so they
// fail the stable-page check; the member's own House/Senate newsroom is the
// Congress pattern used here.
export const ROTATION_STORE_NAME = "raw-ingest-rotation";
export const ROTATION_KEY = "cursor.json"; // holds the rotation state (name kept so the old doc is replaced in place)

const bySrc = (pid) => SOURCES.filter((s) => s.politician_id === pid);

export const OFFICIAL_KINDS = {
  state_legislature: "state legislature page",
  congress: "Congress member newsroom",
  executive: "governor/agency newsroom",
};

export const ROSTER = [
  // ── Tier 1 · board + stated positions ──
  { politician_id: "greg_abbott", tier: 1, has_board: true, has_stances: true,
    sources: bySrc("greg_abbott"),
    official: { politician_id: "greg_abbott", topic: "cost_living", source_type: "official governor newsroom",
      official_kind: "executive", source_id: "official-newsroom", url: "https://gov.texas.gov/news" } },
  { politician_id: "john_cornyn", tier: 1, has_board: true, has_stances: true,
    sources: bySrc("john_cornyn"),
    official: { politician_id: "john_cornyn", topic: "healthcare_costs", source_type: "official Senate key-issue page",
      official_kind: "congress", source_id: "official-key-issue", url: "https://www.cornyn.senate.gov/key-issues/health-care/" } },
  { politician_id: "chip_roy", tier: 1, has_board: true, has_stances: true,
    sources: [{ politician_id: "chip_roy", topic: "healthcare_costs", source_type: "official House issue page",
      url: "https://roy.house.gov/issues/health" }],
    official: { politician_id: "chip_roy", topic: "healthcare_costs", source_type: "official House newsroom",
      official_kind: "congress", source_id: "official-newsroom", url: "https://roy.house.gov/media/press-releases" } },
  { politician_id: "crockett", tier: 1, has_board: true, has_stances: true,
    sources: [
      { politician_id: "crockett", topic: "cost_living", source_type: "official House issue page",
        url: "https://crockett.house.gov/issues/economy-jobs-housing" },
      { politician_id: "crockett", topic: "healthcare_costs", source_type: "official House issue page",
        url: "https://crockett.house.gov/issues/health" },
    ],
    official: { politician_id: "crockett", topic: "cost_living", source_type: "official House newsroom",
      official_kind: "congress", source_id: "official-newsroom", url: "https://crockett.house.gov/media/press-releases" } },
  { politician_id: "aoc", tier: 1, has_board: true, has_stances: true,
    sources: [
      { politician_id: "aoc", topic: "healthcare_costs", source_type: "official House issue page",
        url: "https://ocasio-cortez.house.gov/legislation/healthcare" },
      { politician_id: "aoc", topic: "cost_living", source_type: "official House issue page",
        url: "https://ocasio-cortez.house.gov/legislation/economy" },
    ],
    official: { politician_id: "aoc", topic: "cost_living", source_type: "official House newsroom",
      official_kind: "congress", source_id: "official-newsroom", url: "https://ocasio-cortez.house.gov/media/press-releases" } },
  { politician_id: "maloy", tier: 1, has_board: true, has_stances: true,
    sources: [{ politician_id: "maloy", topic: "cost_living", source_type: "official House issue page",
      url: "https://maloy.house.gov/issues/issue/?IssueID=14891" }],
    official: { politician_id: "maloy", topic: "cost_living", source_type: "official House newsroom",
      official_kind: "congress", source_id: "official-newsroom", url: "https://maloy.house.gov/news/documentquery.aspx?DocumentTypeID=27" } },
  { politician_id: "cox", tier: 1, has_board: true, has_stances: true,
    sources: [],
    official: { politician_id: "cox", topic: "cost_living", source_type: "official governor newsroom",
      official_kind: "executive", source_id: "official-newsroom", url: "https://governor.utah.gov/news/" } },
  // ── Tier 2 · board or stated positions ──
  { politician_id: "james_talarico", tier: 2, has_board: false, has_stances: true,
    sources: bySrc("james_talarico"),
    official: { politician_id: "james_talarico", topic: "cost_living", source_type: "official state legislature member page",
      official_kind: "state_legislature", source_id: "official-legislature", url: "https://house.texas.gov/members/50" } },
  { politician_id: "ken_paxton", tier: 2, has_board: false, has_stances: true,
    sources: bySrc("ken_paxton"),
    official: { politician_id: "ken_paxton", topic: "healthcare_costs", source_type: "official agency newsroom",
      official_kind: "executive", source_id: "official-newsroom", url: "https://www.texasattorneygeneral.gov/news/releases" } },
  { politician_id: "lloyd_doggett", tier: 2, has_board: true, has_stances: false,
    sources: [
      { politician_id: "lloyd_doggett", topic: "healthcare_costs", source_type: "official House issue page",
        url: "https://doggett.house.gov/issues/healthcare-0" },
      { politician_id: "lloyd_doggett", topic: "cost_living", source_type: "official House issue page",
        url: "https://doggett.house.gov/issues/growing-our-economy-0" },
    ],
    official: { politician_id: "lloyd_doggett", topic: "cost_living", source_type: "official House newsroom",
      official_kind: "congress", source_id: "official-newsroom", url: "https://doggett.house.gov/media/press-releases" } },
  { politician_id: "casar", tier: 2, has_board: false, has_stances: true,
    sources: [{ politician_id: "casar", topic: "healthcare_costs", source_type: "official House issue page",
      url: "https://casar.house.gov/issues/health-care" }],
    official: { politician_id: "casar", topic: "healthcare_costs", source_type: "official House newsroom",
      official_kind: "congress", source_id: "official-newsroom", url: "https://casar.house.gov/media/press-releases" } },
  { politician_id: "dan_patrick", tier: 2, has_board: false, has_stances: true,
    sources: [],
    official: { politician_id: "dan_patrick", topic: "cost_living", source_type: "official lieutenant governor newsroom",
      official_kind: "executive", source_id: "official-newsroom", url: "https://www.ltgov.texas.gov/news/" } },
  // ── Expansion · tier 1 · sitting House members with a board + several stated positions ──
  { politician_id: "bmoore", tier: 1, has_board: true, has_stances: true,
    sources: [{ politician_id: "bmoore", topic: "cost_living", source_type: "official House issues index",
      url: "https://blakemoore.house.gov/issues" }],
    official: { politician_id: "bmoore", topic: "cost_living", source_type: "official House newsroom",
      official_kind: "congress", source_id: "official-newsroom", url: "https://blakemoore.house.gov/media/press-releases" } },
  { politician_id: "kennedy", tier: 1, has_board: true, has_stances: true,
    sources: [{ politician_id: "kennedy", topic: "cost_living", source_type: "official House issue page",
      url: "https://mikekennedy.house.gov/issues/economy" }],
    official: { politician_id: "kennedy", topic: "cost_living", source_type: "official House newsroom",
      official_kind: "congress", source_id: "official-newsroom", url: "https://mikekennedy.house.gov/media/press-releases" } },
  { politician_id: "boebert", tier: 1, has_board: true, has_stances: true,
    sources: [{ politician_id: "boebert", topic: "cost_living", source_type: "official House issue page",
      url: "https://boebert.house.gov/issues/economy-and-jobs" }],
    official: { politician_id: "boebert", topic: "cost_living", source_type: "official House newsroom",
      official_kind: "congress", source_id: "official-newsroom", url: "https://boebert.house.gov/media/press-releases" } },
  { politician_id: "tom_cole", tier: 1, has_board: true, has_stances: true,
    sources: [
      { politician_id: "tom_cole", topic: "cost_living", source_type: "official House issue page",
        url: "https://cole.house.gov/issues/economy" },
      { politician_id: "tom_cole", topic: "healthcare_costs", source_type: "official House issue page",
        url: "https://cole.house.gov/issues/healthcare" },
    ],
    official: { politician_id: "tom_cole", topic: "cost_living", source_type: "official House newsroom",
      official_kind: "congress", source_id: "official-newsroom", url: "https://cole.house.gov/media-center/press-releases" } },
  { politician_id: "scalise", tier: 1, has_board: true, has_stances: true,
    sources: [],
    official: { politician_id: "scalise", topic: "cost_living", source_type: "official House newsroom",
      official_kind: "congress", source_id: "official-newsroom", url: "https://scalise.house.gov/media/press-releases" } },
  { politician_id: "mike_johnson", tier: 1, has_board: true, has_stances: true,
    sources: [{ politician_id: "mike_johnson", topic: "cost_living", source_type: "official House issues index",
      url: "https://mikejohnson.house.gov/issues/" }],
    official: { politician_id: "mike_johnson", topic: "cost_living", source_type: "official House newsroom",
      official_kind: "congress", source_id: "official-newsroom", url: "https://mikejohnson.house.gov/news/documentquery.aspx?DocumentTypeID=27" } },
  { politician_id: "jim_jordan", tier: 1, has_board: true, has_stances: true,
    sources: [
      { politician_id: "jim_jordan", topic: "healthcare_costs", source_type: "official House issue page",
        url: "https://jordan.house.gov/issues/healthcare" },
      { politician_id: "jim_jordan", topic: "cost_living", source_type: "official House issue page",
        url: "https://jordan.house.gov/issues/budget-and-fiscal-issues" },
    ],
    official: { politician_id: "jim_jordan", topic: "cost_living", source_type: "official House newsroom",
      official_kind: "congress", source_id: "official-newsroom", url: "https://jordan.house.gov/media/press-releases" } },
  { politician_id: "khanna", tier: 1, has_board: true, has_stances: true,
    sources: [
      { politician_id: "khanna", topic: "cost_living", source_type: "official House issue page",
        url: "https://khanna.house.gov/issues/economy" },
      { politician_id: "khanna", topic: "healthcare_costs", source_type: "official House issue page",
        url: "https://khanna.house.gov/issues/health" },
    ],
    official: { politician_id: "khanna", topic: "cost_living", source_type: "official House newsroom",
      official_kind: "congress", source_id: "official-newsroom", url: "https://khanna.house.gov/media/press-releases" } },
  { politician_id: "jayapal", tier: 1, has_board: true, has_stances: true,
    sources: [
      { politician_id: "jayapal", topic: "cost_living", source_type: "official House issue page",
        url: "https://jayapal.house.gov/issue/jobs-labor-economy/" },
      { politician_id: "jayapal", topic: "healthcare_costs", source_type: "official House issue page",
        url: "https://jayapal.house.gov/issue/health-care/" },
    ],
    official: { politician_id: "jayapal", topic: "cost_living", source_type: "official House newsroom",
      official_kind: "congress", source_id: "official-newsroom", url: "https://jayapal.house.gov/category/press-releases/" } },
  // ── Expansion · tier 2 · board, fewer stated positions on file ──
  { politician_id: "dan_crenshaw", tier: 2, has_board: true, has_stances: true,
    sources: [{ politician_id: "dan_crenshaw", topic: "cost_living", source_type: "official House issues index",
      url: "https://crenshaw.house.gov/issues-legislation" }],
    official: { politician_id: "dan_crenshaw", topic: "cost_living", source_type: "official House newsroom",
      official_kind: "congress", source_id: "official-newsroom", url: "https://crenshaw.house.gov/press-releases" } },
  { politician_id: "brian_babin", tier: 2, has_board: true, has_stances: true,
    sources: [
      { politician_id: "brian_babin", topic: "healthcare_costs", source_type: "official House issue page",
        url: "https://babin.house.gov/issues/issue/?IssueID=14899" },
      { politician_id: "brian_babin", topic: "cost_living", source_type: "official House issue page",
        url: "https://babin.house.gov/issues/issue/?IssueID=14890" },
    ],
    official: { politician_id: "brian_babin", topic: "cost_living", source_type: "official House newsroom",
      official_kind: "congress", source_id: "official-newsroom", url: "https://babin.house.gov/news/documentquery.aspx?DocumentTypeID=27" } },
  { politician_id: "roger_williams", tier: 2, has_board: true, has_stances: true,
    sources: [
      { politician_id: "roger_williams", topic: "cost_living", source_type: "official House issue page",
        url: "https://williams.house.gov/issues/economy" },
      { politician_id: "roger_williams", topic: "healthcare_costs", source_type: "official House issue page",
        url: "https://williams.house.gov/issues/healthcare" },
    ],
    official: { politician_id: "roger_williams", topic: "cost_living", source_type: "official House newsroom",
      official_kind: "congress", source_id: "official-newsroom", url: "https://williams.house.gov/media-center/press-releases" } },
  // ── Tier 3 · the rest of the previous 13 (no board, no stated positions) ──
  { politician_id: "gina_hinojosa", tier: 3, has_board: false, has_stances: false,
    sources: bySrc("gina_hinojosa"),
    official: { politician_id: "gina_hinojosa", topic: "cost_living", source_type: "official state legislature member page",
      official_kind: "state_legislature", source_id: "official-legislature", url: "https://house.texas.gov/members/49" } },
];

// Keep existing topic pages and official patterns, then add the requested people.
// A homepage is a raw capture under the existing topic key, not a stance claim.
for (const person of REQUESTED_POLITICIANS) {
  let row = ROSTER.find((r) => r.politician_id === person.politician_id);
  if (!row) {
    const { page, note, ...identity } = person;
    row = { ...identity, sources: [], ...(note ? { note } : {}) };
    ROSTER.push(row);
  } else {
    row.name = person.name;
  }
  if (person.page && ![...row.sources, row.official].some((s) => s?.url.replace(/\/$/, "") === person.page.url.replace(/\/$/, ""))) {
    row.sources.push({ politician_id: row.politician_id, topic: "cost_living",
      source_id: "known-homepage", source_type: person.page.source_type, url: person.page.url });
  }
}

// Extra source types (raw-ingest-source-types.mjs): the member's own press
// releases and issue sections, Congress.gov member/lead-author pages, state
// legislature member pages, governor/statewide releases and more campaign
// Issues/Priorities sub-pages. Each joins its politician's row as one more topic
// page (a URL already in the row is skipped; a new state legislator's member
// page becomes their official pattern instead), tagged with `source_class` and a
// `source_id` so its raw record key never collides with an existing page.
for (const person of NEW_STATE_LEGISLATORS) {
  if (!ROSTER.some((r) => r.politician_id === person.politician_id)) ROSTER.push({ ...person, sources: [] });
}
for (const extra of EXTRA_SOURCES) {
  const row = ROSTER.find((r) => r.politician_id === extra.politician_id);
  if (!row) continue;
  if ([...row.sources, row.official].some((s) => s && normUrl(s.url) === normUrl(extra.url))) continue;
  // A state legislator new to the rotation: their legislature member page is
  // their official pattern (the same slot every other roster row has).
  if (!row.official && extra.source_class === "state_legislature") {
    row.official = { politician_id: row.politician_id, topic: extra.topic, source_type: extra.source_type,
      official_kind: "state_legislature", source_class: extra.source_class, source_id: "official-legislature", url: extra.url };
    continue;
  }
  const prefix = extra.source_class.replace(/_/g, "-");
  const n = row.sources.filter((s) => s.topic === extra.topic && String(s.source_id || "").startsWith(prefix + "-")).length + 1;
  row.sources.push({ politician_id: row.politician_id, topic: extra.topic, source_type: extra.source_type,
    source_class: extra.source_class, source_id: `${prefix}-${n}`, url: extra.url });
}

// Official social sources (YouTube): new rows first, then each channel joins its
// politician's row as a low-priority page (planRun fills social last).
for (const person of NEW_SOCIAL_ROSTER) {
  if (ROSTER.some((r) => r.politician_id === person.politician_id)) continue;
  const { known_from, ...official } = person.official;
  ROSTER.push({ ...person, sources: [], official });
}
for (const social of SOCIAL_SOURCES) {
  const row = ROSTER.find((r) => r.politician_id === social.politician_id);
  if (!row || row.sources.some((s) => normUrl(s.url) === normUrl(social.url))) continue;
  row.sources.push({ politician_id: row.politician_id, topic: social.topic, source_type: social.source_type,
    source_class: social.source_class, source_id: social.source_id, url: social.url, channel_id: social.channel_id });
}

// Pool expansion (db/raw-ingest-pool-expansion-2026-11.json, built by
// scripts/build-raw-ingest-pool-expansion-2026-11.mjs): more politicians —
// the newly elected state legislators first (tier 2), then everyone else with
// curated stated positions not rotating yet (tier 3) — and more issue pairs per
// page (`issue_pairs`: the other curated keys a page backs). A page stays open
// while any of its pairs is unfilled (pageTopics); filled pairs keep the
// existing deprioritisation. Every URL is a first-party page already cited for
// that politician. The build script reads the roster without it.
//
// EVIDENCE TIER (pool v2). Every pool page carries `source_tier`: 1 = the
// first-party pages above (and every page configured outside the pool — an
// untagged page reads as tier 1); 2 = official government sources (Congress.gov
// member / measure pages, the politician's own office or committee pages on
// other government hosts) and videos from the politician's own YouTube channel.
// `extra_sources` adds tier-2 pages to politicians already rotating. The tier
// rides onto the raw record and the Locker item; scoring is the same for both.
export const POOL_VERSION = POOL_EXPANSION.pool_version || "pool-2026-11-v1";
export const SOURCE_TIERS = { 1: "first-party campaign / official page", 2: "official government source or own YouTube channel" };
/** Evidence tier of a source or raw record: 2 when tagged so, else 1. */
export const sourceTierOf = (s) => (Number(s?.source_tier) === 2 ? 2 : 1);
export const POOL_EXPANSION_APPLIED = !(typeof process !== "undefined" && process.env?.PDX_RAW_INGEST_NO_POOL_EXPANSION);
if (POOL_EXPANSION_APPLIED) {
  for (const person of POOL_EXPANSION.politicians || []) {
    if (ROSTER.some((r) => r.politician_id === person.politician_id)) continue;
    ROSTER.push({ ...person, sources: person.sources.map((x) => ({ ...x })) });
  }
  for (const [pid, list] of Object.entries(POOL_EXPANSION.extra_sources || {})) {
    const row = ROSTER.find((r) => r.politician_id === pid);
    if (!row) continue;
    for (const x of list) {
      if ([...row.sources, row.official].some((s) => s && (normUrl(s.url) === normUrl(x.url) || (x.source_id && s.source_id === x.source_id && s.topic === x.topic)))) continue;
      row.sources.push({ ...x });
    }
  }
  for (const r of ROSTER) {
    const byUrl = POOL_EXPANSION.issue_pairs?.[r.politician_id] || {};
    const person = POOL_EXPANSION.person_pairs?.[r.politician_id] || [];
    for (const s of [...r.sources, ...(r.official ? [r.official] : [])]) {
      const extra = [...(s.issue_pairs || []), ...(byUrl[normUrl(s.url)] || []), ...person]
        .filter((k, i, a) => k !== s.topic && a.indexOf(k) === i);
      if (extra.length) s.issue_pairs = extra;
    }
  }
}

// Full roster (db/raw-ingest-full-roster-2026-11.json, built by
// scripts/build-raw-ingest-full-roster-2026-11.mjs): every politician on the
// PolitiDex roster who is not rotating yet joins as TIER 3, after everyone
// above — so every politician on the site is eligible for page discovery and
// stance scoring while tier 1, then tier 2, are still planned first. Rows
// already present keep their tier and pages untouched. These rows carry no
// pages (no URL is guessed): the planner skips a row with nothing to pull, as
// it always has, until a page for that politician is configured. Caps,
// discovery limits, scoring and the Locker are unchanged. Applied only with the
// pool expansion; the build scripts read the roster without it.
// The same file also adds the SITTING HOLDER of every legislative seat with a
// district board who was not rotating yet (`board_seat`, tier 3, no pages),
// so the URL resolvers below can reach them.
export const FULL_ROSTER_APPLIED = POOL_EXPANSION_APPLIED && !(typeof process !== "undefined" && process.env?.PDX_RAW_INGEST_NO_FULL_ROSTER);
export const FULL_ROSTER_TIER = 3;
if (FULL_ROSTER_APPLIED) {
  const have = new Set(ROSTER.map((r) => r.politician_id));
  for (const person of FULL_ROSTER.politicians || []) {
    if (have.has(person.politician_id)) continue;
    ROSTER.push({ ...person, tier: FULL_ROSTER_TIER, full_roster: true, sources: [] });
    have.add(person.politician_id);
  }
}

// Own-site newsroom indexes (OWN_SITE_NEWSROOMS, raw-ingest-source-types.mjs):
// each listed member's own press-release / news index joins their row, flagged
// `priority_newsroom` (see isPriorityNewsroom / planRun). A URL the row already
// carries is flagged in place instead of being added twice. Applied after the
// pool expansion and full roster so every listed member's row exists.
export const OWN_SITE_NEWSROOMS_APPLIED = !(typeof process !== "undefined" && process.env?.PDX_RAW_INGEST_NO_OWN_NEWSROOMS);
export const OWN_SITE_NEWSROOMS_MISSING = [];
if (OWN_SITE_NEWSROOMS_APPLIED) {
  for (const nr of OWN_SITE_NEWSROOMS) {
    const row = ROSTER.find((r) => r.politician_id === nr.politician_id);
    if (!row) { OWN_SITE_NEWSROOMS_MISSING.push(nr.politician_id); continue; }
    const { known_from, ...page } = nr;
    const have = (row.sources || []).find((s) => normUrl(s.url) === normUrl(page.url));
    if (have) { have.priority_newsroom = true; continue; }
    (row.sources ||= []).push({ ...page });
  }
}

// Newly elected (November 3, 2026), first batch (NEWLY_ELECTED_SOURCES,
// raw-ingest-source-types.mjs): pages on each winner's own campaign site the
// rotation was not pulling yet. Each joins its member's row as one more
// tier-1 curated page with its own source_id, so its raw record key never collides;
// a URL the row already has is skipped. Applied after the pool expansion and
// full roster (every listed member's row exists by then) and before URL
// resolution (a row that now has pages is left alone by the resolver).
// Like the full roster, it rides on the pool expansion: the pool build script
// reads the roster without either.
export const NEWLY_ELECTED_APPLIED = POOL_EXPANSION_APPLIED && !(typeof process !== "undefined" && process.env?.PDX_RAW_INGEST_NO_NEWLY_ELECTED);
export const NEWLY_ELECTED_MISSING = [];
if (NEWLY_ELECTED_APPLIED) {
  for (const ne of NEWLY_ELECTED_SOURCES) {
    const row = ROSTER.find((r) => r.politician_id === ne.politician_id);
    if (!row) { NEWLY_ELECTED_MISSING.push(ne.politician_id); continue; }
    row.sources ||= [];
    if ([...row.sources, row.official].some((x) => x && normUrl(x.url) === normUrl(ne.url))) continue;
    const n = row.sources.filter((x) => String(x.source_id || "").startsWith("newly-elected-")).length + 1;
    // Same class as the pool's curated pages: a page cited for curated keys.
    row.sources.push({ politician_id: row.politician_id, topic: ne.topic, source_type: ne.source_type,
      source_class: "curated_page", source_id: `newly-elected-${n}`, source_tier: 1, newly_elected_batch: ne.newly_elected_batch, url: ne.url });
  }
}

// Focus list pages (FOCUS_LIST_SOURCES, raw-ingest-source-types.mjs): one official
// office or campaign page for each focus-list member who had none, so the planner
// can reach them. Same shape as the newly-elected pages (tier 1, own source_id);
// a URL the row already has is skipped. PDX_RAW_INGEST_NO_FOCUS_SOURCES=1 leaves
// them out.
export const FOCUS_SOURCES_APPLIED = POOL_EXPANSION_APPLIED && !(typeof process !== "undefined" && process.env?.PDX_RAW_INGEST_NO_FOCUS_SOURCES);
export const FOCUS_SOURCES_MISSING = [];
if (FOCUS_SOURCES_APPLIED) {
  for (const fs of FOCUS_LIST_SOURCES) {
    const row = ROSTER.find((r) => r.politician_id === fs.politician_id);
    if (!row) { FOCUS_SOURCES_MISSING.push(fs.politician_id); continue; }
    row.sources ||= [];
    if ([...row.sources, row.official].some((x) => x && normUrl(x.url) === normUrl(fs.url))) continue;
    if (fs.source_class === "youtube") { // an official channel feed: the social class, as SOCIAL_SOURCES rows are
      row.sources.push({ politician_id: row.politician_id, topic: fs.topic, source_type: fs.source_type,
        source_class: "youtube", source_id: "youtube-channel", url: fs.url, channel_id: fs.channel_id });
      continue;
    }
    if (fs.source_class === "official_feed") { // the member's own RSS feed, read the way OFFICIAL_FEEDS rows are
      row.sources.push({ politician_id: row.politician_id, topic: fs.topic, source_type: fs.source_type,
        source_class: "official_feed", source_id: "official-feed", url: fs.url });
      continue;
    }
    const n = row.sources.filter((x) => String(x.source_id || "").startsWith("focus-list-")).length + 1;
    row.sources.push({ politician_id: row.politician_id, topic: fs.topic, source_type: fs.source_type,
      source_class: "curated_page", source_id: `focus-list-${n}`, source_tier: 1, url: fs.url });
  }
}

// Wyoming legislator pages (WY_LEGISLATOR_SOURCES, raw-ingest-source-types.mjs):
// the official wyoleg.gov member page for each of the 93 legislators in
// db/wy-legislature-votes.json, plus first-party campaign pages that loaded and
// clearly belong to them. Same shape as the focus-list pages (tier 1, own
// source_id); a URL the row already has is skipped.
// PDX_RAW_INGEST_NO_WY_SOURCES=1 leaves them out.
export const WY_SOURCES_APPLIED = FULL_ROSTER_APPLIED && !(typeof process !== "undefined" && process.env?.PDX_RAW_INGEST_NO_WY_SOURCES);
export const WY_SOURCES_MISSING = [];
if (WY_SOURCES_APPLIED) {
  for (const ws of WY_LEGISLATOR_SOURCES) {
    const row = ROSTER.find((r) => r.politician_id === ws.politician_id);
    if (!row) { WY_SOURCES_MISSING.push(ws.politician_id); continue; }
    row.sources ||= [];
    if ([...row.sources, row.official].some((x) => x && normUrl(x.url) === normUrl(ws.url))) continue;
    const n = row.sources.filter((x) => String(x.source_id || "").startsWith("wy-legislator-")).length + 1;
    const sourceClass = ws.source_class || "curated_page";
    row.sources.push({ politician_id: row.politician_id, topic: ws.topic, source_type: ws.source_type,
      source_class: sourceClass, source_id: `wy-legislator-${n}`, source_tier: 1, url: ws.url });
  }
}

// Official URL resolution (raw-ingest-resolve.mjs): a TIER-3 row with no pages
// (or only weak ones) gets official pages the engine resolves itself from data
// the repo already trusts — first its Congress.gov member page (name + state +
// chamber against db/vr-member-map.json, one clean match only), else pages
// already cited for it on the site that are clearly its own official or
// campaign page (db/raw-ingest-official-cited-2026-11.json). No URL is fetched,
// searched for or guessed; no clean match → the row keeps no pages and is
// skipped as before. Rows that already have pages, and every tier-1 / tier-2
// row, are untouched. Once attached, a resolved page is an ordinary page to the
// planner, the pull path, the scorer and the Locker (none of which read the
// resolver). RESOLUTION is the report ("raw-ingest: url resolution …").
// Step 3 — rows still page-less after the two steps above: a sitting state
// legislator matched (state + chamber + surname + first name, one member only)
// against the legislature's own member directory
// (db/raw-ingest-legislature-directory-2026-11.json; Utah today) gets that
// member's page on the legislature's site. PDX_RAW_INGEST_NO_LEGISLATURE_DIRECTORY
// builds the roster without step 3.
// Step 4 — rows still page-less after steps 1–3: a page already cited for that
// one politician that is their own campaign / personal site, a caucus page
// naming them, their own YouTube channel or video, or an interview / statement
// naming them (db/raw-ingest-direct-cited-2026-11.json), on a single clean
// match only. PDX_RAW_INGEST_NO_DIRECT_SOURCES builds the roster without step 4.
// Step 5 — rows still page-less after steps 1–4: sources the OFFLINE discovery
// job (scripts/discover-raw-ingest-sources-2026-11.mjs) found, verified and
// committed with their reasons (db/raw-ingest-discovered-2026-11.json). This
// module only reads that file: no search, no discovery fetch, here or in the
// cron. PDX_RAW_INGEST_NO_DISCOVERED builds the roster without step 5.
// Identity the resolvers match on: the site roster (share-index), plus — for
// the board-seat holders the full roster adds (`board_seat`), who have no
// share-index entry — the office and state text of their site record, carried
// on the row. A share-index entry always wins.
export const RESOLVER_PEOPLE = { ...(SHARE_INDEX.people || {}) };
for (const r of ROSTER) {
  if (!r.board_seat || RESOLVER_PEOPLE[r.politician_id]) continue;
  RESOLVER_PEOPLE[r.politician_id] = { n: r.name, o: r.office, s: r.state_listed || r.state };
}
export const DISCOVERED_APPLIED = !(typeof process !== "undefined" && process.env?.PDX_RAW_INGEST_NO_DISCOVERED);
export const DIRECT_SOURCES_APPLIED = !(typeof process !== "undefined" && process.env?.PDX_RAW_INGEST_NO_DIRECT_SOURCES);
export const LEGISLATURE_DIRECTORY_APPLIED = !(typeof process !== "undefined" && process.env?.PDX_RAW_INGEST_NO_LEGISLATURE_DIRECTORY);
// Step 6 (Open States member pages) — set PDX_RAW_INGEST_NO_OPENSTATES=1 in the site environment to turn it off (no code change).
export const OPENSTATES_APPLIED = !(typeof process !== "undefined" && process.env?.PDX_RAW_INGEST_NO_OPENSTATES);
// State-legislator URL seed, batch 1 (ND, OK, NM, DE, ID): official member pages for sitting tier-3 legislators
// who joined the roster after the Open States file was built. Merged UNDER that file, so an existing row always wins.
// Batch 2 (WV, AZ, MN Senate, IN Senate, MO, NV) is spread last, so batch 1 and Open States rows always win.
// Batch 3 (NH, plus the dotted-initials rows akers_wv, mesnard_az, shope_az) is spread last, so batch 2, batch 1 and Open States rows always win.
// Batch 4 (the 10 verified scattered gaps in AK, TX, DE, ID, MO, NM, IN, NY) is spread last, after the Open States file, so it also
// overrides the stale Open States ID house row for galaviz_id (now an Idaho State Senator) with their senate member page.
// Michigan + Hawaii (batch 6, MI 60 + HI 38) is spread after the roster-cleanup seed, so batch 5, batch 4, batch 3, batch 2, batch 1 and Open States rows always win.
// Maine 133rd roster cleanup (15 chamber moves) is spread last, after the Michigan + Hawaii seed, and clears the stale 132nd Senate
// /DistrictN entries of departed senators so the new senators' district pages are not rejected as listed for more than one row.
// Alabama full-roster seed (alaleg.gov member pages for sitting Alabama legislators) is spread after the Maine 133rd seed
// Iowa full roster (144 newly profiled sitting legislators, official legis.iowa.gov member pages) is spread after the Alabama seed,
// and right before the final-4 seed, which stays last.
// Kentucky full sitting roster (135 newly profiled legislators) is spread after the Alabama full-roster seed and before the final-4 seed,
// so the final-4 seed stays last.
// Set PDX_STATE_LEG_URL_SEED_DISABLED=1 in the site environment to leave the seed out (no code change).
export const STATE_LEG_URL_SEED_APPLIED = !(typeof process !== "undefined" && process.env?.PDX_STATE_LEG_URL_SEED_DISABLED);
export const OPENSTATES_WITH_STATE_LEG_SEED = STATE_LEG_URL_SEED_APPLIED
  ? { ...OPENSTATES_MEMBER_PAGES, politicians: { ...(STATE_LEG_URL_SEED_BATCH1.politicians || {}), ...(OPENSTATES_MEMBER_PAGES.politicians || {}), ...(STATE_LEG_URL_SEED_BATCH2.politicians || {}), ...(STATE_LEG_URL_SEED_BATCH3.politicians || {}), ...(STATE_LEG_URL_SEED_BATCH4.politicians || {}), ...(STATE_LEG_URL_SEED_ROSTER_CLEANUP.politicians || {}), ...(STATE_LEG_URL_SEED_MI_HI.politicians || {}), ...(STATE_LEG_URL_SEED_MAINE_133RD.politicians || {}), ...(STATE_LEG_URL_SEED_AL.politicians || {}), ...(STATE_LEG_URL_SEED_KS.politicians || {}), ...(STATE_LEG_URL_SEED_KY.politicians || {}), ...(STATE_LEG_URL_SEED_IA.politicians || {}), ...(STATE_LEG_URL_SEED_FINAL_4.politicians || {}) } }
  : OPENSTATES_MEMBER_PAGES;
export const URL_RESOLUTION_APPLIED = FULL_ROSTER_APPLIED && !(typeof process !== "undefined" && process.env?.PDX_RAW_INGEST_NO_RESOLVE);
export const RESOLUTION = URL_RESOLUTION_APPLIED
  ? resolveRoster(ROSTER, {
    people: RESOLVER_PEOPLE,
    aliases: SHARE_INDEX.personAliases || {},
    members: MEMBER_MAP.members || [],
    cited: OFFICIAL_CITED,
    retired: RETIRED_SOURCES.map((s) => s.url),
    ...(LEGISLATURE_DIRECTORY_APPLIED ? { legislature: LEGISLATURE_DIRECTORY } : {}),
    ...(DIRECT_SOURCES_APPLIED ? { direct: DIRECT_CITED } : {}),
    ...(DISCOVERED_APPLIED ? { discovered: DISCOVERED } : {}),
    ...(OPENSTATES_APPLIED ? { openstates: OPENSTATES_WITH_STATE_LEG_SEED } : {}),
  })
  : null;

// Known-bad URLs fixed or dropped (raw-ingest-corrections.mjs), then the
// official press-release feeds (OFFICIAL_FEEDS): both after URL resolution, so
// a tier-3 row that only has a feed is not mistaken for one that has pages.
export const URL_CORRECTIONS_APPLIED = applyCorrections(ROSTER, normUrl);
export const OFFICIAL_FEEDS_MISSING = [];
for (const f of OFFICIAL_FEEDS) {
  const row = ROSTER.find((r) => r.politician_id === f.politician_id);
  if (!row) { OFFICIAL_FEEDS_MISSING.push(f.politician_id); continue; }
  const { found_on, ...page } = f;
  // A tier-3 row from the full roster takes its feed only once URL resolution has given it a page, so a row that resolution leaves page-less stays page-less.
  if (row.full_roster && !(row.sources || []).some((s) => s.resolved_by)) continue;
  if ([...(row.sources || []), row.official].some((s) => s && normUrl(s.url) === normUrl(page.url))) continue;
  (row.sources ||= []).push(page);
}

// Retired sources (raw-ingest-retired.mjs): a URL removed from the rotation on
// 2026-11-14 after 3+ failed pulls in a row is never put back by a later source
// list. The focus-list pages had re-attached https://www.michigan.gov/whitmer/news
// (source_id focus-list-1). Drop any attached page on the retired list, after
// every source list has been applied. The official pattern slot is left alone.
export const RETIRED_READDED_DROPPED = [];
{
  const retired = new Set(RETIRED_SOURCES.map((s) => normUrl(s.url)));
  for (const row of ROSTER) {
    if (!row.sources?.length) continue;
    const keep = row.sources.filter((s) => !retired.has(normUrl(s.url)));
    if (keep.length === row.sources.length) continue;
    for (const s of row.sources) if (retired.has(normUrl(s.url))) RETIRED_READDED_DROPPED.push({ politician_id: row.politician_id, url: s.url, source_id: s.source_id });
    row.sources = keep;
  }
}

// Tier 0 ("zero-card priority", db/zero-stance-queue.json): sitting U.S. House
// members and sitting state legislators across the 11 live states (MT, ND, NM,
// SD, AZ, WY prioritized first) who have 0 curated stance cards go at the front
// of every ingest rotation, ahead of Tiers 1-3 and ahead of lawmakers who
// already have stated positions. Disable with PDX_RAW_INGEST_NO_TIER0=1.
export const ZERO_STANCE_TIER = 0;
export function zeroStanceQueuePids(doc = ZERO_STANCE_QUEUE) {
  const out = [];
  const seen = new Set();
  for (const p of doc?.queue || []) {
    const id = typeof p === "string" ? p : p?.politician_id;
    if (typeof id === "string" && id && !seen.has(id)) { seen.add(id); out.push(id); }
  }
  return out;
}
export const ZERO_STANCE_QUEUE_PIDS = zeroStanceQueuePids();
export const tier0FromEnv = (env) => !(env && env.PDX_RAW_INGEST_NO_TIER0);
export const TIER0_APPLIED = POOL_EXPANSION_APPLIED && tier0FromEnv(typeof process !== "undefined" ? process.env : undefined);
export const TIER0_RANK = new Map(ZERO_STANCE_QUEUE_PIDS.map((pid, idx) => [pid, idx]));

// The 13 politicians the rotation covered before the roster-priority pass.
// Generated flags and tiers follow current seats and stance cards.
if (POOL_EXPANSION_APPLIED) {
  const flags = new Map(Object.entries(POOL_EXPANSION.stance_flags || {}));
  const tiers = new Map(Object.entries(POOL_EXPANSION.roster_tiers || {}));
  const boards = new Map(Object.entries(POOL_EXPANSION.board_flags || {}));
  for (let i = 0; i < ROSTER.length; i++) {
    const r = ROSTER[i];
    const has = flags.has(r.politician_id) ? flags.get(r.politician_id) : r.has_stances;
    const tier = !r.full_roster && tiers.has(r.politician_id) ? tiers.get(r.politician_id) : r.tier;
    const board = boards.has(r.politician_id) ? boards.get(r.politician_id) : r.has_board;
    // Do not mutate the imported source modules' objects.
    if (r.has_stances !== has || r.tier !== tier || r.has_board !== board) ROSTER[i] = { ...r, has_stances: has, has_board: board, tier };
  }
}

export const PREVIOUS_ROSTER = [
  "greg_abbott", "john_cornyn", "chip_roy", "crockett", "aoc", "maloy", "cox",
  "james_talarico", "ken_paxton", "lloyd_doggett", "casar", "dan_patrick", "gina_hinojosa",
];

export const ORIGINAL_FIVE = ["james_talarico", "gina_hinojosa", "greg_abbott", "ken_paxton", "john_cornyn"];

/** Roster in tier order: tier first (Tier 0 in manifest queue order), then roster order (stable). */
export function rotationOrder(roster = ROSTER) {
  return roster
    .map((r, i) => ({ r, i }))
    .sort((a, b) => {
      if (a.r.tier !== b.r.tier) return a.r.tier - b.r.tier;
      if (a.r.tier === ZERO_STANCE_TIER) {
        const ra = Number.isFinite(a.r.zero_stance_rank) ? a.r.zero_stance_rank : Infinity;
        const rb = Number.isFinite(b.r.zero_stance_rank) ? b.r.zero_stance_rank : Infinity;
        if (ra !== rb) return ra - rb;
      }
      return a.i - b.i;
    })
    .map((x) => x.r);
}

// ── Per-issue baseline ──────────────────────────────────────────────────────
export const SEVERAL_STANCES = 5;            // "several stated positions" for tier 1
export const BASELINE_STRONG = 1;            // 1 strong item fills a politician + issue …
export const BASELINE_WEAK = 3;              // … or 3 weak items (any mix of the same weight)
export const DEPRIORITISED_EVERY_CYCLES = 3; // fully-filled politicians join 1 cycle in 3

export const pairKey = (pid, topic) => `${pid}|${topic}`;

/** Weight of a pair in thirds of the baseline (strong = 3, weak = 1, mention = 0). */
export function pairWeight(c) {
  const strong = Number(c?.strong) || 0, weak = Number(c?.weak) || 0;
  return strong * (BASELINE_WEAK / BASELINE_STRONG) + weak;
}

/** Has this politician + issue reached the baseline? `counts` maps pairKey → { strong, weak }. */
export function isFilled(counts, pid, topic) {
  return pairWeight(counts?.[pairKey(pid, topic)]) >= BASELINE_WEAK;
}

/**
 * One roster row split by the per-issue baseline: `open` = its pages (and its
 * official pattern) whose politician + issue is not filled yet; `filled` = the
 * rest. A row with nothing open is deprioritised (band 1).
 */
export const pageTopics = (s) => [s.topic, ...(s.issue_pairs || [])];
/** Is every politician + issue pair this page works on filled? */
export const pageFilled = (counts, pid, s) => !isPriorityNewsroom(s) && pageTopics(s).every((t) => isFilled(counts, pid, t));

// ── Priority newsrooms (OWN_SITE_NEWSROOMS) ──────────────────────────────────
// A member's own newsroom index keeps changing, so it is never "filled" by the
// baseline (pageFilled). While a member holding one has NO Locker evidence at
// all (no strong or weak item on any issue), they are a priority politician:
// planRun fills up to PRIORITY_NEWSROOMS_PER_RUN of its politician slots from
// them first, in their own lap (`priority_done` in the rotation state), before
// the normal rotation takes the rest. A lap of 16 members takes 8 runs (~40
// minutes at the 5-minute schedule). Once a member has any evidence they drop
// back to the normal rotation, newsroom page included.
export const PRIORITY_NEWSROOMS_PER_RUN = 2;
export const isPriorityNewsroom = (s) => Boolean(s && s.priority_newsroom);
export function hasAnyEvidence(counts, pid) {
  const pre = `${pid}|`;
  for (const [k, c] of Object.entries(counts || {})) if (k.startsWith(pre) && pairWeight(c) > 0) return true;
  return false;
}
/** Roster ids holding a priority newsroom page whose politician has no Locker evidence yet. */
export function priorityNewsroomPids(roster = ROSTER, counts = {}) {
  return roster.filter((r) => (r.sources || []).some(isPriorityNewsroom) && !hasAnyEvidence(counts, r.politician_id)).map((r) => r.politician_id);
}

// ── Zero-evidence lane (E3) ──────────────────────────────────────────────────
// A politician needs ONE published stance to count in "roster with a stance",
// yet the rotation reaches people in tier, then roster order — so someone who
// has a plannable source but no Locker evidence at all waits for their turn
// like everyone else (about 45 h per cycle at 12 politicians per run, or about
// 68 h at 8). The lane reserves up to ZERO_EVIDENCE_PER_RUN of each run's
// politician slots (the total cap is unchanged) for the next not-yet-checked-
// this-cycle politicians with a plannable source and no evidence on any issue.
// The reserve scales with the politician cap — floor of 3/8 of the cap, so 4
// of 12 by default and the original 3 of 8 when the cap is reverted. It
// includes the priority-newsroom picks above, which keep their own lap: the
// lane only adds slots up to the reserved count. Unused reserved slots fall
// back to the normal order, and the rest of each run is the normal rotation,
// so a politician with evidence is still planned once per cycle. Planner only:
// no scoring, storage, Locker, ground-truth or syncPolitician change. Turn it
// off with PDX_RAW_INGEST_NO_ZERO_EVIDENCE_FIRST=1 in the site environment.
export const ZERO_EVIDENCE_PER_RUN = Math.max(1, Math.floor((MAX_POLITICIANS_PER_RUN * 3) / 8));
export const ZERO_EVIDENCE_FIRST_APPLIED = !(typeof process !== "undefined" && process.env?.PDX_RAW_INGEST_NO_ZERO_EVIDENCE_FIRST);
// Runtime forms of the two constants above, for the engines dashboard
// (runtime-switches.mjs): the same tests applied to an env-like object that
// may carry a switch value from /admin. Same results as the load-time
// constants for the same env.
export const zeroEvidencePerRunFor = (maxPoliticians) => Math.max(1, Math.floor((maxPoliticians * 3) / 8));
export const zeroEvidenceFirstFromEnv = (env) => !(env && env.PDX_RAW_INGEST_NO_ZERO_EVIDENCE_FIRST);

// ── Focus lane (db/priority-people.json) ─────────────────────────────────────
// A FIXED, hand-curated set list (group A: 200 people with a profile and a
// federal voting record; group B: 100 high-profile people with no record yet),
// picked once by scripts/pick-priority-people.mjs. Until the full roster's
// baseline is built, planRun reserves most of each run's politician slots for
// the people on that list, in the list's own lap (`focus_done` in the rotation
// state, like `priority_done`): list order, each person once per lap, then the
// lap starts over. The reserve is 7 of 12 slots (floor of 7/12 of the cap, so 4
// of 8 when the cap is reverted). It is NOT exclusive: the zero-evidence lane
// keeps up to its own 4, and at least one slot a run is left to the normal
// rotation (with the zero-evidence lane still reaching people outside the list),
// so the rest of the roster keeps moving. Same pull rules as everyone else —
// same per-issue baseline, caps, host health, scorer, Locker writer. Planner
// only: nothing here touches scoring, the Locker, promotion or publishing.
// Off with PDX_RAW_INGEST_NO_FOCUS_LIST=1 in the site environment (read at load,
// like the other PDX_RAW_INGEST_* switches); the planner then behaves exactly as
// it did before the lane existed.
export function focusListPids(doc = PRIORITY_PEOPLE) {
  const out = [];
  const seen = new Set();
  // Group T (trending, written by scripts/gen-trending-coverage.mjs --queue) is read first; absent or empty, nothing changes.
  for (const g of ["T", "A", "B"]) {
    for (const p of doc?.groups?.[g]?.people || []) {
      const id = typeof p === "string" ? p : p?.pid;
      if (typeof id === "string" && id && !seen.has(id)) { seen.add(id); out.push(id); }
    }
  }
  return out;
}
export const FOCUS_LIST = focusListPids();
export const focusPerRunFor = (maxPoliticians) => Math.max(1, Math.floor((maxPoliticians * 7) / 12));
export const FOCUS_PER_RUN = focusPerRunFor(MAX_POLITICIANS_PER_RUN);
export const focusListFromEnv = (env) => !(env && env.PDX_RAW_INGEST_NO_FOCUS_LIST);
export const FOCUS_LIST_APPLIED = focusListFromEnv(typeof process !== "undefined" ? process.env : undefined);
/** Set of politician ids with any Locker evidence (strong or weak) on any issue — one pass over `counts`. */
export function pidsWithEvidence(counts = {}) {
  const out = new Set();
  for (const [k, c] of Object.entries(counts || {})) {
    if (pairWeight(c) <= 0) continue;
    const i = k.indexOf("|");
    if (i > 0) out.add(k.slice(0, i));
  }
  return out;
}

export function splitByBaseline(r, counts = {}) {
  const all = [...(r.sources || []).map((s) => ({ s, official: false })), ...(r.official ? [{ s: r.official, official: true }] : [])];
  const open = all.filter((x) => !pageFilled(counts, r.politician_id, x.s));
  const filled = all.filter((x) => pageFilled(counts, r.politician_id, x.s));
  return { open, filled, band: open.length ? 0 : 1 };
}

/**
 * Roster in priority order: politicians with an unfilled issue first, then
 * fully-filled ones; within each band by tier, then roster order.
 */
export function priorityOrder(roster = ROSTER, counts = {}) {
  return rotationOrder(roster)
    .map((r, i) => ({ r, i, ...splitByBaseline(r, counts) }))
    .sort((a, b) => (a.band - b.band) || (a.i - b.i))
    .map(({ i, ...x }) => x);
}

/**
 * The stored rotation state, moved on to a FRESH CYCLE when it was planned
 * under another pool version (POOL_VERSION) — so a pool that gains sources (v2:
 * tier-2 official government + own YouTube pages) is reached by the very next
 * runs instead of after the old cycle drains. Returns { state, reset, from }.
 * A doc with no pool_version predates versioning and counts as v1.
 */
export function rotationStateForPool(doc, poolVersion = POOL_VERSION) {
  const st = normaliseRotationState(doc);
  const from = doc && typeof doc === "object" ? (doc.pool_version || "pool-2026-11-v1") : null;
  if (!doc || typeof doc !== "object" || from === poolVersion) return { state: st, reset: false, from };
  return { state: { cycle: st.cycle + 1, done: [] }, reset: true, from };
}

/** A rotation state from whatever was stored (older `{ cursor }` docs start fresh). */
export function normaliseRotationState(doc) {
  const cycle = Number(doc?.cycle);
  return {
    cycle: Number.isFinite(cycle) && cycle >= 0 ? Math.trunc(cycle) : 0,
    done: Array.isArray(doc?.done) ? doc.done.map(String) : [],
    ...(Array.isArray(doc?.priority_done) ? { priority_done: doc.priority_done.map(String) } : {}),
    ...(Array.isArray(doc?.focus_done) ? { focus_done: doc.focus_done.map(String) } : {}),
  };
}

/**
 * One politician's pages in pull order for this run. Pages without a
 * `source_class` (the original topic pages) come first; then the extra source
 * classes, Congress.gov last (it often refuses automated fetches). When the
 * extras do not all fit in the slots left under the per-politician cap, the
 * window moves on by one cycle each time, so every extra page is pulled in turn
 * while the cap holds.
 */
export function orderPagesForRun(pages, cap, cycle = 0) {
  const base = pages.filter((s) => !s.source_class);
  const rest = [
    ...pages.filter((s) => s.source_class && s.source_class !== "congress_gov"),
    ...pages.filter((s) => s.source_class === "congress_gov"),
  ];
  const free = Math.max(0, cap - base.length);
  if (!free || rest.length <= free) return [...base, ...rest];
  const off = (Math.max(0, Math.trunc(cycle)) * free) % rest.length;
  return [...base, ...rest.slice(off), ...rest.slice(0, off)];
}

/**
 * The pull list for one run. Works through the current cycle's eligible
 * politicians not yet checked this cycle, in priority order, taking whole
 * politicians while the total stays ≤ `max`. For a politician with an unfilled
 * issue only the pages on unfilled issues are pulled (filled issues are not
 * chased); a politician whose every issue is filled is eligible only in one
 * cycle out of `every`, and then everything of theirs is pulled. When a cycle
 * has nobody left the next one starts.
 * `counts` maps pairKey(pid, topic) → { strong, weak } from the Locker.
 * `wordGaps` (optional, raw-ingest-word-gap.mjs) orders each politician's
 * pages so Word vs Action gap issues are pulled first; omitted → unchanged.
 * Returns { sources, patterns, politicians, deprioritised, skipped, cycle,
 * remaining_in_cycle, state, size }; `state` is what to persist for next run.
 * Never returns more than `max` sources even after every pattern is added.
 */
export function planRun(state = {}, { roster = ROSTER, max = MAX_SOURCES_PER_RUN, counts = {}, every = DEPRIORITISED_EVERY_CYCLES, maxPoliticians = MAX_POLITICIANS_PER_RUN, perPolitician = MAX_SOURCES_PER_POLITICIAN, wordGaps = null, priorityPerRun = PRIORITY_NEWSROOMS_PER_RUN, zeroEvidencePerRun = ZERO_EVIDENCE_FIRST_APPLIED ? ZERO_EVIDENCE_PER_RUN : 0, focusList = FOCUS_LIST_APPLIED ? FOCUS_LIST : [], focusPerRun = focusPerRunFor(maxPoliticians), tier0List = TIER0_APPLIED ? ZERO_STANCE_QUEUE_PIDS : [], tier0First = TIER0_APPLIED } = {}) {
  const st = normaliseRotationState(state);
  const ids = new Set(roster.map((r) => r.politician_id));
  const order = priorityOrder(roster, counts).filter((x) => x.open.length || x.filled.length);
  const eligibleIn = (cycle) => order.filter((x) => x.band === 0 || cycle % Math.max(1, every) === 0);
  let cycle = st.cycle;
  let done = new Set(st.done.filter((p) => ids.has(p)));
  let pending = eligibleIn(cycle).filter((x) => !done.has(x.r.politician_id));
  for (let guard = 0; !pending.length && order.length && guard <= Math.max(1, every); guard++) {
    cycle += 1; done = new Set();
    pending = eligibleIn(cycle);
  }
  // Priority newsroom lane (see priorityNewsroomPids): up to `priorityPerRun`
  // zero-evidence members with an own-site newsroom go first, in their own lap,
  // whether or not the normal cycle has reached them yet.
  const prioIds = priorityNewsroomPids(roster, counts).filter((p) => ids.has(p));
  const prioSet = new Set(prioIds);
  let prioDone = new Set((st.priority_done || []).filter((p) => prioSet.has(p)));
  let prioPicks = [];
  if (prioIds.length && priorityPerRun > 0) {
    if (prioIds.every((p) => prioDone.has(p))) prioDone = new Set();
    const want = prioIds.filter((p) => !prioDone.has(p)).slice(0, priorityPerRun);
    prioPicks = want.map((p) => order.find((x) => x.r.politician_id === p)).filter(Boolean);
    const picked = new Set(prioPicks.map((x) => x.r.politician_id));
    pending = [...prioPicks, ...pending.filter((x) => !picked.has(x.r.politician_id))];
  }
  // Focus lane (see FOCUS_LIST): up to `focusPerRun` slots go to the next people
  // on the fixed list not yet planned this lap, after any priority-newsroom picks
  // (which count toward it when they are on the list). Only people with an open
  // issue are picked — a fully filled person stays on the baseline's rule.
  let focusPicks = [];
  const focusSet = new Set(focusList.filter((p) => ids.has(p)));
  const focusEntries = [];
  if (focusSet.size) {
    const byPid = new Map(order.map((x) => [x.r.politician_id, x]));
    for (const p of focusList) { const x = byPid.get(p); if (x && x.band === 0 && focusSet.has(p) && !focusEntries.includes(x)) focusEntries.push(x); }
  }
  const focusIds = new Set(focusEntries.map((x) => x.r.politician_id));
  let focusDone = new Set((st.focus_done || []).filter((p) => focusIds.has(p)));
  if (focusEntries.length) {
    if (focusEntries.every((x) => focusDone.has(x.r.politician_id))) focusDone = new Set();
    const have = prioPicks.filter((x) => focusIds.has(x.r.politician_id)).length;
    const want = Math.max(0, Math.min(Math.trunc(focusPerRun) || 0, Math.max(1, maxPoliticians)) - have);
    const taken = new Set(prioPicks.map((x) => x.r.politician_id));
    focusPicks = focusEntries.filter((x) => !taken.has(x.r.politician_id) && !focusDone.has(x.r.politician_id)).slice(0, want);
    if (focusPicks.length) {
      const fset = new Set(focusPicks.map((x) => x.r.politician_id));
      pending = [...pending.filter((x) => taken.has(x.r.politician_id)), ...focusPicks, ...pending.filter((x) => !taken.has(x.r.politician_id) && !fset.has(x.r.politician_id))];
    }
  }
  // Zero-evidence lane (see ZERO_EVIDENCE_PER_RUN): tops the reserved slots up to
  // `zeroEvidencePerRun` (newsroom and focus picks with no evidence count toward
  // it) with the next pending politicians who have a plannable source and no
  // Locker evidence at all.
  let zeroPicks = [];
  const lanePicks = [...prioPicks, ...focusPicks];
  const withEvidence = pidsWithEvidence(counts);
  const laneNoEvidence = focusPicks.filter((x) => !withEvidence.has(x.r.politician_id)).length;
  const zeroWant = Math.min(Math.max(0, Math.trunc(zeroEvidencePerRun) || 0), Math.max(1, maxPoliticians)) - prioPicks.length - laneNoEvidence;
  if (zeroWant > 0) {
    const taken = new Set(lanePicks.map((x) => x.r.politician_id));
    zeroPicks = pending.filter((x) => !taken.has(x.r.politician_id) && x.band === 0 && !withEvidence.has(x.r.politician_id)).slice(0, zeroWant);
    if (zeroPicks.length) {
      const zset = new Set(zeroPicks.map((x) => x.r.politician_id));
      pending = [...pending.filter((x) => taken.has(x.r.politician_id)), ...zeroPicks, ...pending.filter((x) => !taken.has(x.r.politician_id) && !zset.has(x.r.politician_id))];
    }
  }
  const zeroSet = new Set(zeroPicks.map((x) => x.r.politician_id));
  // Tier 0 ("zero-card priority"): pending zero-stance House members and
  // 11-live-state legislators (from db/zero-stance-queue.json or explicit
  // tier === 0 rows, band === 0) go at the very front of every ingest rotation,
  // ahead of lawmakers who already have stated positions.
  let tier0Picks = [];
  if (tier0First) {
    const rankOf = new Map((tier0List || []).map((pid, idx) => [pid, idx]));
    tier0Picks = pending
      .filter((x) => x.band === 0 && (x.r.tier === ZERO_STANCE_TIER || rankOf.has(x.r.politician_id)))
      .map((x, i) => ({ x, i, rank: rankOf.has(x.r.politician_id) ? rankOf.get(x.r.politician_id) : (Number.isFinite(x.r.zero_stance_rank) ? x.r.zero_stance_rank : 1e9 + i) }))
      .sort((a, b) => (a.rank - b.rank) || (a.i - b.i))
      .map((o) => o.x);
  }
  const tier0Set = new Set(tier0Picks.map((x) => x.r.politician_id));
  if (tier0Picks.length) {
    pending = [...tier0Picks, ...pending.filter((x) => !tier0Set.has(x.r.politician_id))];
  }
  const sources = [], patterns = [], politicians = [], deprioritised = [], skipped = [];
  const seen = new Set();
  const planned = [];
  let used = 0;
  for (const x of pending) {
    const { r } = x;
    const take = x.band === 0 ? x.open : x.filled;
    if (politicians.length >= Math.max(1, maxPoliticians)) break;
    const offRow = take.find((y) => y.official);
    const per = Math.max(1, perPolitician);
    // Per-politician cap: the official pattern keeps its slot, pages fill the rest.
    const pageCap = offRow ? per - 1 : per;
    // Word vs Action gaps (raw-ingest-word-gap.mjs): pages on an issue with a
    // formal record but no stated position go first; pages only on issues that
    // already have one go last. Stable, so the rotation order breaks ties.
    // A priority newsroom index always keeps its slot (it is where the member's
    // new releases are harvested from).
    const ordered = preferWordGaps(orderPagesForRun(take.filter((y) => !y.official && !isSocial(y.s) && !seen.has(normUrl(y.s.url))).map((y) => y.s), pageCap, cycle), wordGaps);
    const pages = [...ordered.filter(isPriorityNewsroom), ...ordered.filter((s) => !isPriorityNewsroom(s))].slice(0, Math.max(0, pageCap));
    const off = offRow && per >= 1 && !seen.has(normUrl(offRow.s.url)) && !pages.some((s) => normUrl(s.url) === normUrl(offRow.s.url)) ? offRow.s : null;
    const cost = pages.length + (off ? 1 : 0);
    if (cost && used + cost > max) {
      if (politicians.length) break; // priority order: never skip ahead to someone smaller
      // A single politician larger than the cap: take what fits.
      const fit = pages.slice(0, Math.max(0, max - (off ? 1 : 0)));
      fit.forEach((s) => { sources.push(s); seen.add(normUrl(s.url)); });
      if (off && fit.length < max) { patterns.push(off); seen.add(normUrl(off.url)); }
      used = max;
    } else {
      pages.forEach((s) => { sources.push(s); seen.add(normUrl(s.url)); });
      if (off) { patterns.push(off); seen.add(normUrl(off.url)); }
      used += cost;
    }
    politicians.push(r.politician_id);
    if (prioSet.has(r.politician_id)) prioDone.add(r.politician_id);
    if (focusIds.has(r.politician_id)) focusDone.add(r.politician_id);
    planned.push({ pid: r.politician_id, take });
    if (x.band === 1) deprioritised.push(r.politician_id);
    else for (const y of x.filled) skipped.push({ politician_id: r.politician_id, topic: y.s.topic, url: y.s.url });
    done.add(r.politician_id);
    if (used >= max) break;
  }
  // Social fill: official social channels are lower priority than every
  // official / campaign page, so they only take slots left over after the whole
  // plan above — within each politician's cap and the run cap.
  const per = Math.max(1, perPolitician);
  for (const { pid, take } of planned) {
    let have = [...sources, ...patterns].filter((s) => s.politician_id === pid).length;
    for (const y of take) {
      if (used >= max || have >= per) break;
      if (!isSocial(y.s) || seen.has(normUrl(y.s.url))) continue;
      sources.push(y.s); seen.add(normUrl(y.s.url)); used++; have++;
    }
  }
  const classes = {};
  for (const src of [...sources, ...patterns]) { const k = src.source_class || "existing"; classes[k] = (classes[k] || 0) + 1; }
  return {
    sources, patterns, politicians, deprioritised, skipped, cycle, classes,
    remaining_in_cycle: pending.filter((x) => !done.has(x.r.politician_id)).map((x) => x.r.politician_id),
    priority: { pids: prioIds, planned: politicians.filter((p) => prioSet.has(p)), remaining_in_lap: prioIds.filter((p) => !prioDone.has(p)) },
    zero_evidence: { per_run: zeroEvidencePerRun, picked: zeroPicks.map((x) => x.r.politician_id), planned: politicians.filter((p) => zeroSet.has(p)) },
    focus: { per_run: focusEntries.length ? focusPerRun : 0, list: focusList.length, plannable: focusEntries.length, picked: focusPicks.map((x) => x.r.politician_id), planned: politicians.filter((p) => focusIds.has(p)), remaining_in_lap: focusEntries.filter((x) => !focusDone.has(x.r.politician_id)).length },
    tier0: { enabled: Boolean(tier0First), pending_before: tier0Picks.length, planned: politicians.filter((p) => tier0Set.has(p)), remaining_in_cycle: tier0Picks.filter((x) => !done.has(x.r.politician_id)).length },
    state: { cycle, done: [...done], ...(prioIds.length || st.priority_done ? { priority_done: [...prioDone] } : {}), ...(focusEntries.length || st.focus_done ? { focus_done: [...focusDone] } : {}) },
    size: sources.length + patterns.length,
  };
}

/** Roster summary for the run log: size, tiers, and the filled politician + issue pairs. */
export function rosterSummary(roster = ROSTER, counts = {}, { tier0List = TIER0_APPLIED ? ZERO_STANCE_QUEUE_PIDS : [] } = {}) {
  const tier0Set = new Set(tier0List || []);
  const tiers = {};
  for (const r of roster) {
    const t = (r.tier === ZERO_STANCE_TIER || tier0Set.has(r.politician_id)) ? ZERO_STANCE_TIER : r.tier;
    tiers[t] = (tiers[t] || 0) + 1;
  }
  const ids = new Set(roster.map((r) => r.politician_id));
  const reached = Object.entries(counts || {})
    .map(([k, c]) => { const [politician_id, topic] = k.split("|"); return { politician_id, topic, strong: Number(c?.strong) || 0, weak: Number(c?.weak) || 0 }; })
    .filter((x) => ids.has(x.politician_id) && x.topic && pairWeight(x) >= BASELINE_WEAK)
    .sort((a, b) => a.politician_id.localeCompare(b.politician_id) || a.topic.localeCompare(b.topic));
  return { size: roster.length, tiers, reached };
}

/** One short baseline-progress line (lists up to `limit` pairs). */
export function baselineLine(roster = ROSTER, counts = {}, { limit = 30 } = {}) {
  const { reached } = rosterSummary(roster, counts);
  const pols = new Set(reached.map((x) => x.politician_id)).size;
  const shown = reached.slice(0, limit).map((x) => `${x.politician_id}|${x.topic} (${x.strong}s/${x.weak}w)`);
  const more = reached.length > limit ? `, +${reached.length - limit} more` : "";
  return `raw-ingest: baseline progress — ${reached.length} politician + issue pair(s) filled across ${pols} politician(s) (${BASELINE_STRONG} strong or ${BASELINE_WEAK} weak): ${shown.length ? shown.join(", ") + more : "none yet"}`;
}

/** "campaign" | "official" | "other" for one source (for the run log). */
export function sourceKind(src) {
  const st = String(src?.source_type || "");
  if (/\bofficial\b/i.test(st)) return "official";
  try { if (/\.(gov|mil)$/i.test(new URL(src.url).hostname)) return "official"; } catch {}
  if (/\bcampaign\b/i.test(st)) return "campaign";
  return "other";
}

/** One summary line: who and which source types were included in this run. */
export function runPlanLine(sources) {
  const pols = [...new Set(sources.map((s) => s.politician_id))];
  const kinds = {}, types = {}, classes = {}, tiers = {};
  for (const s of sources) {
    const t = `tier ${sourceTierOf(s)}`;
    tiers[t] = (tiers[t] || 0) + 1;
    const k = sourceKind(s);
    kinds[k] = (kinds[k] || 0) + 1;
    types[s.source_type] = (types[s.source_type] || 0) + 1;
    const c = s.source_class || "existing";
    classes[c] = (classes[c] || 0) + 1;
  }
  return { politicians: pols, kinds, source_types: types, source_classes: classes, source_tiers: tiers, count: sources.length };
}
