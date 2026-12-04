// ─────────────────────────────────────────────────────────────────────────────
// raw-ingest-hosts.mjs — why a fetch failed, and which hosts to stop trying
// ─────────────────────────────────────────────────────────────────────────────
// 1. CLASSIFY. undici reports every network-level failure as the same
//    TypeError("fetch failed"); the real reason sits on `.cause` (often nested).
//    classifyFetchError() turns any pull / discovery error into one class:
//      dns · timeout · refused · reset · tls · network   (network level)
//      http_403 · http_429 · http_5xx                    (the host said no)
//      http_404 · http_4xx · empty                       (this page only)
//      local_fd                                           (our side: EMFILE)
//    plus a short detail ("ENOTFOUND: getaddrinfo ENOTFOUND x.gov"), so a log
//    line says "fetch failed (dns: …)" instead of a bare "fetch failed".
//
// 2. HOST HEALTH (per rotation cycle). HOST_LEVEL classes count against the
//    page's host. A host with HOST_SKIP_FAILS such failures this cycle and no
//    success is skipped for the rest of the cycle: its pages, official
//    patterns and frontier pages are left out of the pull list before any slot
//    is spent on them. The doc (HOST_HEALTH_KEY in the rotation store) resets
//    when the cycle changes. Page-level failures (404, empty body) never count,
//    and neither does a RUN-SIDE OUTAGE — every fetch of a run failing at the
//    network level across several hosts — which points at the function itself,
//    not at the sites.
//
// 3. PROBE (inside one run). Pages on one host are pulled probe-first: the
//    first page goes alone and the rest follow (a few at a time) only if it did
//    not fail at host level, so a dead host costs one fetch, not six. A host
//    that fails at host level on any page is skipped for the rest of the run.
//
// 4. COOLDOWN (across cycles). A host that keeps failing at host level is not
//    hit every run: after COOLDOWN_403_STREAK consecutive runs ending in 403/429,
//    or COOLDOWN_ANY_STREAK consecutive runs failing at host level for any
//    reason (and no success between), it cools down for COOLDOWN_BASE_DAYS,
//    doubling each time it fails again after coming back, up to
//    COOLDOWN_MAX_DAYS. The first try after a cooldown is a probation: one more
//    host-level failure starts the next, longer cooldown at once. Any success
//    clears the host. The state lives in the same host-health doc (`cooldowns`)
//    and, unlike `hosts`, survives the cycle change. A run-side outage and
//    page-level failures (404, empty body) never count. A feed URL on a host
//    has its own key (healthKey), so an HTML page being blocked does not skip
//    that host's feed.
//
// Pure apart from the injected store.

export const HOST_HEALTH_KEY = "host-health.json";
export const HOST_HEALTH_VERSION = "host-health-v1";
export const HOST_SKIP_FAILS = 2;
export const OUTAGE_MIN_FAILS = 4;
export const OUTAGE_MIN_HOSTS = 3;
export const COOLDOWN_403_STREAK = 3;
export const COOLDOWN_ANY_STREAK = 4;
export const COOLDOWN_BASE_DAYS = 3;
export const COOLDOWN_MAX_DAYS = 30;
export const HOST_LEVEL = new Set(["dns", "timeout", "refused", "reset", "tls", "network", "http_403", "http_429", "http_5xx"]);
const NETWORK_LEVEL = new Set(["dns", "timeout", "refused", "reset", "tls", "network", "local_fd"]);

export const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; } };

const FEED_PATH = /(?:\/feed\/?|\/rss(?:\/|\.xml)?(?:feeds\/?)?|\.rss|rss\.xml|\/feeds\/videos\.xml)$/i;
/** Health key of a URL: its host, plus "~feed" for a feed URL (blocked pages do not cool the feed). */
export const healthKey = (u) => {
  const h = hostOf(u);
  if (!h) return "";
  try { return FEED_PATH.test(new URL(u).pathname) ? `${h}~feed` : h; } catch { return h; }
};

/** { cls, detail } for a fetch / pull error (an Error, or a message string). */
export function classifyFetchError(e) {
  const msg = typeof e === "string" ? e : (e?.message || String(e));
  const http = /^HTTP (\d{3})\b/.exec(msg);
  if (http) {
    const s = Number(http[1]);
    const cls = s === 403 ? "http_403" : s === 429 ? "http_429" : s >= 500 ? "http_5xx" : (s === 404 || s === 410) ? "http_404" : "http_4xx";
    return { cls, detail: msg };
  }
  if (msg === "empty body") return { cls: "empty", detail: msg };
  if (e?.name === "TimeoutError" || /aborted due to timeout/i.test(msg)) return { cls: "timeout", detail: "no response before the fetch deadline" };
  const codes = [];
  let first = "";
  for (let c = typeof e === "object" ? e?.cause : null, d = 0; c && d < 5; c = c.cause, d++) {
    if (c.code) codes.push(String(c.code));
    if (c.name === "ConnectTimeoutError") codes.push("UND_ERR_CONNECT_TIMEOUT");
    if (!first && c.message) first = String(c.message);
  }
  const all = `${codes.join(" ")} ${first}`;
  let cls = "network";
  if (/\bE[MN]FILE\b/.test(all)) cls = "local_fd";
  else if (/ENOTFOUND|EAI_AGAIN|EAI_FAIL|EAI_NONAME/.test(all)) cls = "dns";
  else if (/CONNECT_TIMEOUT|ETIMEDOUT|HEADERS_TIMEOUT|BODY_TIMEOUT|timed? ?out/i.test(all)) cls = "timeout";
  else if (/ECONNREFUSED/.test(all)) cls = "refused";
  else if (/ECONNRESET|EPIPE|UND_ERR_SOCKET|UND_ERR_CLOSED|other side closed|socket hang up/i.test(all)) cls = "reset";
  else if (/CERT|SSL|TLS|UNABLE_TO_VERIFY|SELF_SIGNED|DEPTH_ZERO|HOSTNAME|ALTNAME/i.test(all)) cls = "tls";
  const detail = [codes[0], first].filter(Boolean).join(": ").slice(0, 160) || "no cause given";
  return { cls, detail };
}

/** "fetch failed (dns: ENOTFOUND: getaddrinfo …)" — the message with its class. */
export function describeFetchError(e) {
  const msg = typeof e === "string" ? e : (e?.message || String(e));
  const { cls, detail } = classifyFetchError(e);
  return { cls, error: detail && detail !== msg ? `${msg} (${cls}: ${detail})` : `${msg} (${cls})` };
}

export function normaliseHostHealth(doc, cycle) {
  let d = doc;
  if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = null; } }
  const cooldowns = d && typeof d === "object" && d.cooldowns && typeof d.cooldowns === "object" ? { ...d.cooldowns } : {};
  if (!d || typeof d !== "object" || d.cycle !== cycle || typeof d.hosts !== "object") return { cycle, hosts: {}, cooldowns };
  return { cycle, hosts: { ...d.hosts }, cooldowns };
}

export async function readHostHealth(store, cycle, log = console.log) {
  if (!store) return normaliseHostHealth(null, cycle);
  try { return normaliseHostHealth(await store.get(HOST_HEALTH_KEY, { type: "json" }), cycle); }
  catch (e) { log(`raw-ingest: host health unreadable — starting clean (${e?.message || e})`); return normaliseHostHealth(null, cycle); }
}

export async function saveHostHealth(store, health, { now = new Date(), log = console.log } = {}) {
  if (!store) return false;
  try { await store.setJSON(HOST_HEALTH_KEY, { version: HOST_HEALTH_VERSION, updated_at: now.toISOString(), ...health }); return true; }
  catch (e) { log(`raw-ingest: host health not saved — ${e?.message || e}`); return false; }
}

/** Hosts cooling down now → Map(key → { until, strikes, cls, last_error }). */
export function coolingHosts(health, now = new Date()) {
  const t = new Date(now).getTime();
  const out = new Map();
  for (const [h, c] of Object.entries(health?.cooldowns || {})) if (c?.until && new Date(c.until).getTime() > t) out.set(h, c);
  return out;
}

/** Hosts skipped for the rest of this cycle, or cooling down → Map(key → { fails, cls, last_error, cooling?, until? }). */
export function skippedHosts(health, now = new Date()) {
  const out = new Map();
  for (const [h, x] of Object.entries(health?.hosts || {})) if ((x.fails || 0) >= HOST_SKIP_FAILS && !(x.ok > 0)) out.set(h, x);
  for (const [h, c] of coolingHosts(health, now)) out.set(h, { fails: 0, cls: c.cls, last_error: c.last_error, cooling: true, until: c.until, strikes: c.strikes });
  return out;
}

/** Cooldowns for the admin Failing tab: [{ host, until, strikes, cls, last_error, active }], longest first. */
export function cooldownSummary(health, now = new Date()) {
  const t = new Date(now).getTime();
  return Object.entries(health?.cooldowns || {}).filter(([, c]) => c?.until)
    .map(([host, c]) => ({ host, until: c.until, strikes: c.strikes || 0, cls: c.cls || null, last_error: c.last_error || null, active: new Date(c.until).getTime() > t }))
    .sort((a, b) => String(b.until).localeCompare(String(a.until)));
}

/**
 * Drop sources whose host is skipped this cycle. `protect` = normalised URLs
 * never dropped. Returns { kept, dropped }.
 */
export function filterSkippedHosts(sources, skip, { protect = new Set(), norm = (u) => u } = {}) {
  const kept = [], dropped = [];
  for (const s of sources || []) {
    if (skip.has(healthKey(s.url)) && !protect.has(norm(s.url))) dropped.push(s); else kept.push(s);
  }
  return { kept, dropped };
}

/** Is this run a run-side outage (every fetch failed at the network level, across hosts)? */
export function isRunOutage(results) {
  const tried = (results || []).filter((r) => !r.host_skipped);
  if (!tried.length || tried.some((r) => r.ok)) return false;
  const net = tried.filter((r) => NETWORK_LEVEL.has(r.error_class));
  return net.length >= OUTAGE_MIN_FAILS && net.length === tried.length && new Set(net.map((r) => hostOf(r.url))).size >= OUTAGE_MIN_HOSTS;
}

/** Fold one run's results into the cycle's host health. Returns { outage, newlySkipped }. */
export function recordHostResults(health, results, { at = new Date().toISOString() } = {}) {
  const outage = isRunOutage(results);
  const now = new Date(at);
  const before = new Set(skippedHosts(health, now).keys());
  health.cooldowns ||= {};
  const run = new Map(); // key → { ok, fail } this run
  for (const r of results || []) {
    if (r.host_skipped || r.youtube) continue;
    const h = healthKey(r.url);
    if (!h) continue;
    const x = (health.hosts[h] ||= { fails: 0, ok: 0 });
    const a = run.get(h) || run.set(h, { ok: false, fail: null }).get(h);
    if (r.ok) { x.ok = (x.ok || 0) + 1; a.ok = true; continue; }
    if (outage || !HOST_LEVEL.has(r.error_class)) continue;
    x.fails = (x.fails || 0) + 1; x.cls = r.error_class; x.last_error = r.error; x.last_failed_at = at;
    a.fail ||= { cls: r.error_class, error: r.error };
  }
  // Cooldowns: one count per host per run.
  const newlyCooled = [];
  for (const [h, a] of run) {
    if (a.ok) { delete health.cooldowns[h]; continue; }
    if (!a.fail) continue;
    const c = (health.cooldowns[h] ||= { streak: 0, streak_403: 0, strikes: 0 });
    c.streak = (c.streak || 0) + 1;
    c.streak_403 = a.fail.cls === "http_403" || a.fail.cls === "http_429" ? (c.streak_403 || 0) + 1 : 0;
    c.cls = a.fail.cls; c.last_error = a.fail.error; c.last_failed_at = at;
    const trigger = (c.strikes || 0) > 0 || c.streak_403 >= COOLDOWN_403_STREAK || c.streak >= COOLDOWN_ANY_STREAK;
    if (!trigger) continue;
    c.strikes = (c.strikes || 0) + 1;
    const days = Math.min(COOLDOWN_MAX_DAYS, COOLDOWN_BASE_DAYS * 2 ** (c.strikes - 1));
    c.days = days;
    c.until = new Date(now.getTime() + days * 86400000).toISOString();
    c.streak = 0; c.streak_403 = 0;
    newlyCooled.push(h);
  }
  const newlySkipped = [...skippedHosts(health, now).keys()].filter((h) => !before.has(h));
  return { outage, newlySkipped, newlyCooled };
}

// RUN-LEVEL HOST SKIP. Inside one run, a host that fails at host level
// (timeout, reset, 5xx, 403, 429 …) on ANY page — its probe page or a later
// one — is skipped for the rest of that run: its pages not yet started are
// left out instead of each waiting out its own fetch timeout. After the probe,
// a host's remaining pages go at most HOST_RUN_CONCURRENCY at a time, so a
// host that starts failing midway stops costing fetches at once. Applies to
// every host (govinfo.gov, clerk.house.gov and any other); the cross-run host
// health above is unchanged and never counts these skipped pages.
export const HOST_RUN_CONCURRENCY = 3;

/**
 * Pull `sources` with `pull(src)` (never throws), probe-first per host: the
 * first page of each host goes alone, the rest (≤ HOST_RUN_CONCURRENCY at a
 * time) once it did not fail at host level. Once any page on a host fails at
 * host level, the host's pages not yet started get
 * { ok: false, host_skipped: true, error_class: "host_skipped" }.
 * `shouldStart()` (optional; the cron's hard stop): when it returns false, no
 * new pull begins — those pages get no result (left for a later run).
 * `onSkip(result, src)` (optional) hears each host-skipped page.
 * `failedHosts` (optional Map host → { cls, error, url, skipped }) is filled
 * in for the caller's run summary. Results keep source order.
 */
export async function pullProbeFirst(sources, pull, { log = console.log, shouldStart = () => true, onSkip = null, failedHosts = new Map(), concurrency = HOST_RUN_CONCURRENCY } = {}) {
  const results = new Array(sources.length);
  const groups = new Map();
  sources.forEach((s, i) => {
    // YouTube sources (channel feeds, cited own-channel videos) never probe each other.
    const key = /^youtube/.test(s.source_class || "") ? `#yt${i}` : (healthKey(s.url) || `#${i}`);
    (groups.get(key) || groups.set(key, []).get(key)).push(i);
  });
  const skip = (host, i) => {
    const f = failedHosts.get(host);
    f.skipped++;
    results[i] = { ok: false, url: sources[i].url, host_skipped: true, error_class: "host_skipped", error: `host skipped — ${host} failed (${f.cls}) earlier in this run` };
    if (onSkip) { try { onSkip(results[i], sources[i]); } catch { /* a listener never stops the pull */ } }
  };
  const pullAt = async (host, i) => {
    const r = await pull(sources[i]);
    results[i] = r;
    if (!r.ok && HOST_LEVEL.has(r.error_class) && !host.startsWith("#") && !failedHosts.has(host)) {
      failedHosts.set(host, { cls: r.error_class, error: r.error, url: sources[i].url, skipped: 0 });
    }
    return r;
  };
  await Promise.all([...groups.entries()].map(async ([host, idx]) => {
    const [first, ...rest] = idx;
    if (!shouldStart()) return;
    await pullAt(host, first);
    if (!rest.length) return;
    if (failedHosts.has(host)) {
      log(`raw-ingest: HOST-SKIP (this run) ${host} — first page failed (${failedHosts.get(host).cls}); ${rest.length} more page(s) on it left out of this run`);
      for (const i of rest) skip(host, i);
      return;
    }
    let next = 0;
    const lane = async () => {
      while (next < rest.length) {
        const i = rest[next++];
        if (failedHosts.has(host)) {
          const left = [i, ...rest.slice(next)];
          next = rest.length;
          const f = failedHosts.get(host);
          log(`raw-ingest: HOST-SKIP (this run) ${host} — a page failed (${f.cls}: ${f.url}); ${left.length} more page(s) on it left out of this run`);
          for (const j of left) skip(host, j);
          return;
        }
        if (!shouldStart()) { next = rest.length; return; }
        await pullAt(host, i);
      }
    };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(concurrency, rest.length)) }, lane));
  }));
  return results;
}
