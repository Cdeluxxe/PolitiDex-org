// ─────────────────────────────────────────────────────────────────────────────
// raw-ingest-lease.mjs — a short, self-expiring Blobs lease for raw-ingest-cron
// ─────────────────────────────────────────────────────────────────────────────
// Netlify's scheduler sometimes starts raw-ingest-cron two or three times in
// one 5-minute slot, about 15–16 s apart, when a run takes longer than ~15 s
// (every invocation is logged as HTTP 499 at 15 s). With no guard the copies
// ran side by side: in the 24 h to Dec 20, 2026 8:50 PM MT, 40% of the page
// fetches in triple slots were repeats, and copies overwrote each other's
// rotation state.
//
// The lease is one small doc in the rotation store (RAW_INGEST_LEASE_KEY):
//   { holder, acquired_at, expires_at, released }
//   · acquire: if another holder has an unreleased lease whose expires_at is
//     still in the future, the caller skips. Otherwise the caller writes its
//     own lease with a conditional write (onlyIfNew when no doc exists,
//     onlyIfMatch on the etag otherwise), so two copies racing for the same
//     free lease cannot both win. The write is read back to confirm.
//   · release: only when the doc still names this holder. A run that was
//     killed never releases; its lease simply expires after LEASE_TTL_MS.
//   · LEASE_TTL_MS is 90 s: longer than the 60 s scheduled-function limit, so a
//     live run never loses its lease, and shorter than the 5-minute schedule,
//     so a killed run never blocks the next slot.
// Best-effort: if the store cannot be read or written, acquire reports
// "unavailable" and the caller runs without a lease (never crashes).
import crypto from "node:crypto";

export const RAW_INGEST_LEASE_KEY = "raw-ingest/lease.json";
export const LEASE_TTL_MS = 90_000;
const CAS_TRIES = 4;

const ms = (v) => { const n = Date.parse(v); return Number.isFinite(n) ? n : null; };

/** True when `doc` is an unreleased lease held by someone and not yet expired at `nowMs`. */
export function leaseActive(doc, nowMs) {
  if (!doc || typeof doc !== "object" || doc.released || !doc.holder) return false;
  const exp = ms(doc.expires_at);
  return exp != null && exp > nowMs;
}

async function readLease(store) {
  if (typeof store.getWithMetadata === "function") {
    const r = await store.getWithMetadata(RAW_INGEST_LEASE_KEY, { type: "json", consistency: "strong" });
    let data = r?.data ?? null;
    if (typeof data === "string") { try { data = JSON.parse(data); } catch { data = null; } }
    return { doc: data, etag: r?.etag ?? null, conditional: true };
  }
  let data = await store.get(RAW_INGEST_LEASE_KEY, { type: "json" });
  if (typeof data === "string") { try { data = JSON.parse(data); } catch { data = null; } }
  return { doc: data ?? null, etag: null, conditional: false };
}

/**
 * Try to take the lease for `holder`.
 * Returns { status: "acquired" | "held" | "unavailable", holder?, expires_at?, took_over?, reason? }.
 */
export async function acquireRawIngestLease(store, { holder = crypto.randomUUID(), now = () => Date.now(), ttlMs = LEASE_TTL_MS } = {}) {
  if (!store || typeof store.get !== "function" || typeof store.setJSON !== "function") {
    return { status: "unavailable", reason: "no lease store" };
  }
  for (let i = 0; i < CAS_TRIES; i++) {
    let cur;
    try { cur = await readLease(store); }
    catch (e) { return { status: "unavailable", reason: `lease unreadable (${String(e?.message || e).slice(0, 120)})` }; }
    const at = now();
    if (leaseActive(cur.doc, at) && cur.doc.holder !== holder) {
      return { status: "held", holder: cur.doc.holder, acquired_at: cur.doc.acquired_at || null, expires_at: cur.doc.expires_at };
    }
    const tookOver = !!(cur.doc && cur.doc.holder && !cur.doc.released && !leaseActive(cur.doc, at));
    const next = {
      holder,
      acquired_at: new Date(at).toISOString(),
      expires_at: new Date(at + ttlMs).toISOString(),
      released: false,
    };
    const opts = cur.conditional ? (cur.etag ? { onlyIfMatch: cur.etag } : (cur.doc ? undefined : { onlyIfNew: true })) : undefined;
    let res;
    try { res = opts ? await store.setJSON(RAW_INGEST_LEASE_KEY, next, opts) : await store.setJSON(RAW_INGEST_LEASE_KEY, next); }
    catch (e) { return { status: "unavailable", reason: `lease unwritable (${String(e?.message || e).slice(0, 120)})` }; }
    if (res && res.modified === false) continue; // another invocation wrote first: read again
    // Read back: on a store without conditional writes, the last writer wins,
    // so confirm this holder is the one stored before proceeding.
    try {
      const back = await readLease(store);
      if (back.doc && back.doc.holder && back.doc.holder !== holder && leaseActive(back.doc, now())) {
        return { status: "held", holder: back.doc.holder, acquired_at: back.doc.acquired_at || null, expires_at: back.doc.expires_at };
      }
    } catch { /* the write succeeded; a failed read-back does not undo it */ }
    return { status: "acquired", holder, expires_at: next.expires_at, took_over: tookOver, previous_holder: tookOver ? cur.doc.holder : null };
  }
  // The doc kept changing under us: someone else is writing it, so treat as held.
  return { status: "held", holder: "another invocation", acquired_at: null, expires_at: null, reason: "lease kept changing" };
}

/**
 * Release the lease only if `holder` still owns it. Returns true when released.
 */
export async function releaseRawIngestLease(store, holder, { now = () => Date.now() } = {}) {
  if (!store || !holder) return false;
  try {
    const cur = await readLease(store);
    if (!cur.doc || cur.doc.holder !== holder || cur.doc.released) return false;
    const next = { ...cur.doc, released: true, released_at: new Date(now()).toISOString() };
    const opts = cur.conditional && cur.etag ? { onlyIfMatch: cur.etag } : undefined;
    const res = opts ? await store.setJSON(RAW_INGEST_LEASE_KEY, next, opts) : await store.setJSON(RAW_INGEST_LEASE_KEY, next);
    return !(res && res.modified === false);
  } catch {
    return false; // left to expire on its own
  }
}

/** One log line for an invocation that skipped because another holds the lease. */
export function leaseSkipLine(lease) {
  const since = lease?.acquired_at ? `, acquired ${lease.acquired_at}` : "";
  const until = lease?.expires_at ? ` until ${lease.expires_at}` : "";
  return `[raw-ingest-cron] skipping overlapping invocation — lease held by ${lease?.holder || "another invocation"}${since}${until}`;
}
