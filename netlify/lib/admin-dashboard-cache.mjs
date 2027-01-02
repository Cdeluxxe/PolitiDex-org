import { getStore } from "@netlify/blobs";
import crypto from "node:crypto";

export const ADMIN_CACHE_STORE = "admin-dashboard-cache";
export const ADMIN_CACHE_FRESH_MS = 15 * 60_000;
export const ADMIN_CACHE_WARN_MS = 60 * 60_000;
const LOCK_MS = 10 * 60_000;

export async function withDeadline(promiseOrFn, ms, label = "read") {
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(() => typeof promiseOrFn === "function" ? promiseOrFn() : promiseOrFn),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${label} timed out`)), Math.max(1, ms)); }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function dashboardScope(req, context) {
  const deploy = context?.deploy?.context;
  if (deploy === "production") return "production";
  const host = new URL(req.url).hostname;
  if (!deploy && ["politidex.fyi", "politidex-org.netlify.app", "5940dee3-f4a1-4935-a051-3dd5f992c165.netlify.app"].includes(host)) return "production";
  return host.replace(/[^a-zA-Z0-9.-]/g, "_");
}

const cacheKey = (scope, name) => `v1/${scope}/${name}.json`;

export function openDashboardCache() {
  return getStore({ name: ADMIN_CACHE_STORE, consistency: "strong" });
}

async function parseGet(store, key) {
  let d = await store.get(key, { type: "json" });
  if (typeof d === "string") { try { d = JSON.parse(d); } catch { return null; } }
  return d ?? null;
}

export async function readDashboardCache(store, scope, name) {
  if (!store) return null;
  try {
    const d = await withDeadline(() => parseGet(store, cacheKey(scope, name)), 1200, "dashboard cache");
    if (d && d.v === 1 && typeof d.at === "number" && Number.isFinite(d.at) && Object.hasOwn(d, "value")) return d;
  } catch { /* A cache failure falls back to a live read. */ }
  return null;
}

export async function writeDashboardCache(store, scope, name, value, at = Date.now()) {
  if (!store || typeof store.setJSON !== "function") return;
  try {
    await withDeadline(() => store.setJSON(cacheKey(scope, name), JSON.parse(JSON.stringify({ v: 1, at, value }))), 1500, "dashboard cache write");
  } catch (e) {
    console.log(`admin-dashboard-cache: ${name} not saved — ${e?.message || e}`);
  }
}

/** Ask the background worker to rebuild one group. The server-side ticket keeps
 * direct unauthenticated calls from starting database scans. */
export async function requestDashboardRefresh(req, scope, group, store) {
  if (!store) return false;
  try {
    return await withDeadline(async () => {
      const lockKey = cacheKey(scope, `refresh-${group}`);
      const prior = await parseGet(store, lockKey);
      if (prior && typeof prior.until === "number" && prior.until > Date.now()) return true;
      const ticket = crypto.randomUUID();
      const doc = { ticket, until: Date.now() + LOCK_MS };
      if (prior == null) {
        const r = await store.setJSON(lockKey, doc, { onlyIfNew: true });
        if (r && r.modified === false) return true;
      } else {
        await store.setJSON(lockKey, doc);
      }
      try {
        const origin = new URL(req.url).origin;
        const r = await fetch(`${origin}/.netlify/functions/admin-dashboard-refresh-background`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ group, ticket }),
          signal: AbortSignal.timeout(2500),
        });
        if (r.status !== 202 && !r.ok) throw new Error(`HTTP ${r.status}`);
      } catch (e) {
        await store.setJSON(lockKey, { ticket: null, until: 0 }).catch(() => {});
        throw e;
      }
      return true;
    }, 3500, "dashboard refresh request");
  } catch (e) {
    console.log(`admin-dashboard-cache: refresh request failed — ${e?.message || e}`);
    return false;
  }
}

export async function claimDashboardRefresh(store, scope, group, ticket) {
  if (!["summary", "votes", "health"].includes(group) || typeof ticket !== "string" || !ticket) return false;
  const key = cacheKey(scope, `refresh-${group}`);
  const d = await parseGet(store, key);
  if (!d || d.ticket !== ticket || !(d.until > Date.now()) || d.claimed) return false;
  await store.setJSON(key, { ...d, claimed: true });
  return true;
}

export async function finishDashboardRefresh(store, scope, group, ticket) {
  const key = cacheKey(scope, `refresh-${group}`);
  const d = await parseGet(store, key);
  if (d?.ticket === ticket) await store.setJSON(key, { ticket: null, until: 0 });
}

export function dashboardCache(req, context, notes = [], { readOnly = false } = {}) {
  let store = null;
  try { store = openDashboardCache(); } catch { /* live reads remain available */ }
  return makeDashboardCache({ req, scope: dashboardScope(req, context), store, context, notes, readOnly });
}

export function makeDashboardCache({ req, scope, store, context, notes = [], refresh = requestDashboardRefresh, now = Date.now, readOnly = false }) {
  const requested = {};
  const canDefer = Boolean(context && typeof context.waitUntil === "function");
  const request = (group) => {
    if (!requested[group]) {
      requested[group] = Promise.resolve(refresh(req, scope, group, store)).catch(() => false);
      if (context && typeof context.waitUntil === "function") context.waitUntil(requested[group]);
    }
    return requested[group];
  };

  return {
    store, scope, notes,
    async read(group, name, load, { timeoutMs = 10000 } = {}) {
      const readStarted = Date.now();
      const cached = await readDashboardCache(store, scope, name);
      if (cached) {
        const age = Math.max(0, now() - cached.at);
        if (readOnly) {
          if (age >= ADMIN_CACHE_WARN_MS) notes.push(name + ": showing saved counts from " + Math.round(age / 60000) + " minutes ago");
          return cached.value;
        }
        if (age >= ADMIN_CACHE_FRESH_MS) request(group);
        if (age >= ADMIN_CACHE_WARN_MS) notes.push(`${name}: showing saved counts from ${Math.round(age / 60000)} minutes ago while they refresh`);
        return cached.value;
      }
      // A read-only report falls back to live counts without saving them or
      // starting a background refresh.
      if (readOnly) return await load();
      const started = Date.now();
      const work = Promise.resolve().then(load).then(async (value) => {
        console.log(`admin-dashboard-cache: ${name} computed in ${Date.now() - started} ms`);
        if (value != null && !(value && typeof value === "object" && value.publishPending)) {
          const saving = writeDashboardCache(store, scope, name, value, started);
          if (canDefer) context.waitUntil(saving);
          else await saving;
        }
        return value;
      });
      const timeout = Math.max(1, timeoutMs - (Date.now() - readStarted) - Math.min(250, timeoutMs / 10));
      if (canDefer) context.waitUntil(work.catch(() => {}));
      try {
        return await withDeadline(work, timeout, name);
      } catch (e) {
        request(group);
        throw e;
      }
    },
    async flush() {
      if (canDefer) return;
      const pending = [...Object.values(requested)];
      if (pending.length) await withDeadline(Promise.allSettled(pending), 3500, "dashboard refresh").catch(() => {});
    },
  };
}
