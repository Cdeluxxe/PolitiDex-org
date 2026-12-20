#!/usr/bin/env node
// raw-ingest-cron reads the baseline-counts cache only (bounded, stale OK) and
// never runs the whole-Locker scan; the scan lives in the background refresher.
// discover-campaign-sites-cron is paused until PDX_DISCOVERY_ENABLED=1.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(new URL("..", import.meta.url).pathname);
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const core = await imp("netlify/lib/evidence-locker-core.mjs");
const cron = await imp("netlify/functions/raw-ingest-cron.mts");
const bg = await imp("netlify/functions/baseline-counts-refresh-background.mts");
const disc = await imp("netlify/functions/discover-campaign-sites-cron.mts");

let passed = 0, failed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log("  ✓ " + name); } catch (e) { failed++; console.log("  ✗ " + name + "\n    " + (e?.stack || e)); } };
const quiet = async (fn) => { const o = console.log; const lines = []; console.log = (...a) => lines.push(a.join(" ")); try { return { value: await fn(), lines }; } finally { console.log = o; } };

let n = 0;
const memStore = (seed = {}) => {
  const data = new Map(Object.entries(seed));
  const s = { data, lists: 0, gets: 0, hangGet: false,
    async get(k) { s.gets++; if (s.hangGet && k === core.BASELINE_CACHE_KEY) return new Promise(() => {}); return data.has(k) ? JSON.parse(JSON.stringify(data.get(k))) : null; },
    async set(k, v) { data.set(k, v); },
    async setJSON(k, v) { data.set(k, JSON.parse(JSON.stringify(v))); },
    async list() { s.lists++; return { blobs: [...data.keys()].map((key) => ({ key })) }; },
    async delete(k) { data.delete(k); } };
  return s;
};
const putLocker = (ls, pid, topic, strength) => {
  const it = { politician_id: pid, topic, position: "support", confidence: strength === "strong" ? 0.9 : 0.5, strength, link: "https://example.gov/" + pid + "/" + (n++), excerpt: "x" };
  ls.data.set(core.lockerKey(it), it);
};
const NOW_ISO = "2026-12-20T16:00:00.000Z";
const NOW = () => new Date(NOW_ISO);
const cacheDoc = (computed_at, counts = { "a|t1": { strong: 1, weak: 0 } }) => ({ computed_at, counts, video: {} });

await t("fresh cache: returned as cache, no refresh needed", async () => {
  const cs = memStore({ [core.BASELINE_CACHE_KEY]: cacheDoc("2026-12-20T15:50:00.000Z") });
  const r = await core.readBaselineCountsForRun(cs, { now: NOW });
  assert.equal(r.source, "cache"); assert.equal(r.needs_refresh, false);
  assert.deepEqual(r.counts["a|t1"], { strong: 1, weak: 0 });
});

await t("stale cache: stale counts are still returned, refresh needed", async () => {
  const cs = memStore({ [core.BASELINE_CACHE_KEY]: cacheDoc("2026-12-20T10:00:00.000Z") });
  const r = await core.readBaselineCountsForRun(cs, { now: NOW });
  assert.equal(r.source, "stale"); assert.equal(r.needs_refresh, true);
  assert.deepEqual(r.counts["a|t1"], { strong: 1, weak: 0 });
  assert.equal(cs.data.size, 1, "read only, no claim written");
});

await t("missing cache: empty counts, refresh needed", async () => {
  const r = await core.readBaselineCountsForRun(memStore(), { now: NOW });
  assert.equal(r.source, "missing"); assert.deepEqual(r.counts, {}); assert.equal(r.needs_refresh, true);
});

await t("hung cache read: times out at the deadline with empty counts", async () => {
  const cs = memStore(); cs.hangGet = true;
  const t0 = Date.now();
  const r = await core.readBaselineCountsForRun(cs, { now: NOW, timeoutMs: 60 });
  assert.equal(r.source, "timeout"); assert.deepEqual(r.counts, {});
  assert.ok(Date.now() - t0 < 1500, "returns promptly");
  assert.ok(core.BASELINE_CACHE_READ_TIMEOUT_MS <= 5_000 && core.BASELINE_CACHE_READ_TIMEOUT_MS >= 3_000);
});

await t("background refresh: rescans the Locker and saves a fresh doc; skips when fresh or claimed", async () => {
  const ls = memStore(); const cs = memStore({ [core.BASELINE_CACHE_KEY]: cacheDoc("2026-12-20T10:00:00.000Z"), [core.BASELINE_REFRESH_REQUEST_KEY]: { requested_at: NOW_ISO } });
  putLocker(ls, "a", "t1", "strong"); putLocker(ls, "a", "t1", "strong");
  const r = await core.refreshBaselineCountsInBackground(ls, cs, { log: () => {}, now: NOW });
  assert.equal(r.refreshed, true);
  const doc = cs.data.get(core.BASELINE_CACHE_KEY);
  assert.equal(doc.computed_at, NOW_ISO); assert.deepEqual(doc.counts["a|t1"], { strong: 2, weak: 0 });
  assert.ok(!doc.background_refreshing_until);
  assert.ok(!cs.data.has(core.BASELINE_REFRESH_REQUEST_KEY), "request cleared");
  const again = await core.refreshBaselineCountsInBackground(ls, cs, { log: () => {}, now: NOW });
  assert.equal(again.refreshed, false); assert.equal(again.why, "cache still fresh");
  cs.data.set(core.BASELINE_CACHE_KEY, { ...cacheDoc("2026-12-20T10:00:00.000Z"), background_refreshing_until: NOW().getTime() + 60_000 });
  const claimed = await core.refreshBaselineCountsInBackground(ls, cs, { log: () => {}, now: NOW });
  assert.equal(claimed.why, "another background refresh is running");
});

await t("background function handler refreshes a stale cache", async () => {
  const ls = memStore(); const cs = memStore({ [core.BASELINE_CACHE_KEY]: cacheDoc("2026-12-20T10:00:00.000Z") });
  putLocker(ls, "b", "t2", "weak");
  const { value } = await quiet(() => bg.handle({ lockerStore: ls, rotationStore: cs, now: NOW }));
  assert.equal(value.refreshed, true);
  assert.deepEqual(cs.data.get(core.BASELINE_CACHE_KEY).counts["b|t2"], { strong: 0, weak: 1 });
  const src = readFileSync(path.join(root, "netlify/functions/baseline-counts-refresh-background.mts"), "utf8");
  assert.match(src, /background: true/); assert.doesNotMatch(src, /schedule:/);
});

// ── the scheduled raw-ingest run ──
const fakeFetch = async () => new Response("<html><body>nothing here</body></html>", { status: 200, headers: { "content-type": "text/html" } });
async function runScheduled(rotationSeed, tweak = {}) {
  const rotationStore = memStore(rotationSeed);
  const lockerStore = memStore();
  putLocker(lockerStore, "a", "t1", "strong");
  const calls = [];
  const { value, lines } = await quiet(() => cron.scheduled({
    fetch: fakeFetch, store: memStore(), lockerStore, rotationStore, transcriptStore: memStore(),
    suggestionsStore: memStore(), statedDb: null, now: NOW, triggerTranscriber: async () => {}, curatedStances: {},
    triggerBaselineRefresh: async (reason) => { calls.push(reason); },
    ...tweak,
  }));
  return { rep: await value.json(), lines, rotationStore, lockerStore, calls };
}

await t("scheduled run, fresh cache: uses it, never lists the Locker for counts, asks for no refresh", async () => {
  const { rep, lines, lockerStore, calls } = await runScheduled({ [core.BASELINE_CACHE_KEY]: cacheDoc(new Date(Date.now() - 60_000).toISOString()) });
  assert.ok(lines.some((l) => /evidence-locker: baseline counts — cache /.test(l)), lines.filter((l) => /baseline/.test(l)).join(" | "));
  assert.equal(lockerStore.lists, 0, "no whole-Locker scan");
  assert.equal(rep.baseline_refresh_needed, undefined);
  assert.deepEqual(calls, []);
  assert.ok(!rep.baseline_refreshed);
});

await t("scheduled run, stale cache: uses the stale counts, keeps pulling, asks the background refresher", async () => {
  const { rep, lines, lockerStore, rotationStore, calls } = await runScheduled({ [core.BASELINE_CACHE_KEY]: cacheDoc("2026-12-01T00:00:00.000Z") });
  assert.ok(lines.some((l) => /evidence-locker: baseline counts — stale /.test(l)));
  assert.ok(lines.some((l) => /baseline counts stale — using the stale cached counts and continuing/.test(l)));
  assert.equal(lockerStore.lists, 0, "no whole-Locker scan inside raw-ingest");
  assert.ok(!lines.some((l) => /stops before pulling/.test(l)), "never a refresh-only run");
  assert.ok(lines.some((l) => l.startsWith("raw-ingest: roster —")), "planning continues");
  assert.equal(rep.baseline_refresh_needed, "stale");
  assert.deepEqual(calls, ["stale"]);
  assert.equal(rotationStore.data.get(core.BASELINE_CACHE_KEY).computed_at, "2026-12-01T00:00:00.000Z", "raw-ingest does not rewrite the cache doc");
});

await t("scheduled run, missing cache: empty counts, keeps going, asks for a refresh", async () => {
  const { rep, lines, lockerStore, calls } = await runScheduled({});
  assert.ok(lines.some((l) => /evidence-locker: baseline counts — missing /.test(l)));
  assert.equal(lockerStore.lists, 0);
  assert.ok(lines.some((l) => l.startsWith("raw-ingest: roster —")));
  assert.equal(rep.baseline_refresh_needed, "missing");
  assert.deepEqual(calls, ["missing"]);
});

await t("scheduled run, hung cache read: times out quickly, keeps going, asks for a refresh", async () => {
  const rotationStore = memStore(); rotationStore.hangGet = true;
  const lockerStore = memStore();
  const calls = [];
  const t0 = Date.now();
  const { value, lines } = await quiet(() => cron.scheduled({
    fetch: fakeFetch, store: memStore(), lockerStore, rotationStore, transcriptStore: memStore(),
    suggestionsStore: memStore(), statedDb: null, now: NOW, triggerTranscriber: async () => {}, curatedStances: {},
    triggerBaselineRefresh: async (reason) => { calls.push(reason); },
  }));
  const rep = await value.json();
  assert.ok(lines.some((l) => /evidence-locker: baseline counts — timeout /.test(l)), lines.filter((l) => /baseline/.test(l)).join(" | "));
  assert.equal(lockerStore.lists, 0);
  assert.equal(rep.baseline_refresh_needed, "timeout");
  assert.deepEqual(calls, ["timeout"]);
  assert.ok(Date.now() - t0 < core.BASELINE_CACHE_READ_TIMEOUT_MS + 25_000);
});

await t("a failing refresh trigger never changes the run", async () => {
  const { rep, lines } = await runScheduled({}, { triggerBaselineRefresh: async () => { throw new Error("net down"); } });
  assert.ok(lines.some((l) => /baseline-refresh: not requested — net down/.test(l)));
  assert.ok(rep && typeof rep === "object");
});

await t("source: raw-ingest-cron no longer calls cachedBaselineCounts", async () => {
  const src = readFileSync(path.join(root, "netlify/functions/raw-ingest-cron.mts"), "utf8");
  assert.doesNotMatch(src, /await cachedBaselineCounts/);
});

// ── discovery pause ──
await t("discovery is paused by default; PDX_DISCOVERY_ENABLED=1 re-enables it", async () => {
  assert.equal(disc.DISCOVERY_PAUSED_FOR_MONTHLY_CAP, true);
  assert.equal(disc.discoveryPausedForMonthlyCap({}), true);
  assert.equal(disc.discoveryPausedForMonthlyCap({ PDX_DISCOVERY_ENABLED: "0" }), true);
  assert.equal(disc.discoveryPausedForMonthlyCap({ PDX_DISCOVERY_ENABLED: "1" }), false);
});

await t("paused scheduled discovery returns before any store or network call", async () => {
  const saved = process.env.PDX_DISCOVERY_ENABLED; delete process.env.PDX_DISCOVERY_ENABLED;
  const of = globalThis.fetch; let fetched = 0;
  globalThis.fetch = async () => { fetched++; return new Response("", { status: 202 }); };
  try {
    const { lines } = await quiet(() => disc.default());
    assert.ok(lines.some((l) => /paused until the monthly URL-finder cap resets/.test(l)), lines.join(" | "));
    assert.equal(fetched, 0);
  } finally { globalThis.fetch = of; if (saved !== undefined) process.env.PDX_DISCOVERY_ENABLED = saved; }
});

console.log(failed ? "✗ raw-ingest baseline out-of-band: " + failed + " failed, " + passed + " passed" : "✓ raw-ingest baseline out-of-band: " + passed + " passed, 0 failed");
if (failed) process.exit(1);
