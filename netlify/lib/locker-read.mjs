// ─────────────────────────────────────────────────────────────────────────────
// locker-read.mjs — bounded Blobs reads for the Evidence Locker
// ─────────────────────────────────────────────────────────────────────────────
// Every Locker item is its own blob. Reading them all with one Promise.all opens
// one HTTPS socket per key at once; past ~1,000 items that exhausts the
// function's file descriptors (a Lambda allows 1,024), and for the rest of the
// invocation EVERY new connection — the raw-ingest pull, discovery and the
// Netlify Database driver — fails instantly with "fetch failed" (EMFILE, or
// ENOTFOUND because DNS cannot open a socket either). Reads go through a pool of
// LOCKER_READ_CONCURRENCY instead; the same documents come back in the same
// order, so nothing downstream (scoring, promotion) sees a difference.

export const LOCKER_READ_CONCURRENCY = 24;

/** `fn` over `items`, at most `limit` at a time; results keep input order. */
export async function mapLimit(items, limit, fn) {
  const list = [...(items || [])];
  const out = new Array(list.length);
  let next = 0;
  const worker = async () => {
    while (next < list.length) { const i = next++; out[i] = await fn(list[i], i); }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(Math.trunc(limit) || 1, list.length)) }, worker));
  return out;
}

/** [{ key, doc }] for `keys` (doc null when unreadable), LOCKER_READ_CONCURRENCY at a time. */
export function readLockerDocs(store, keys, { concurrency = LOCKER_READ_CONCURRENCY } = {}) {
  return mapLimit(keys, concurrency, async (key) => ({ key, doc: await store.get(key, { type: "json" }).catch(() => null) }));
}

// ── Time-boxed whole-store read ──────────────────────────────────────────────
// The whole Locker has grown past 30,000 blobs: listing and reading every one
// takes far longer than a function (or the CDN) will wait, so the unfiltered
// GET /api/evidence-locker/items returned a 504. With a `deadlineAt` (epoch ms)
// the read stops picking up new keys when time is up and the items already read
// are served, marked partial. Same documents, same order and same shape as
// readLockerDocs for whatever was read; nothing is scored or filtered here.

/** Key list for the whole store; stops following list pages past `deadlineAt`. Returns { keys, complete }. */
export async function listKeysBefore(store, deadlineAt) {
  const keys = [];
  const pages = await store.list({ paginate: true });
  // A store whose list() has no paging (a test double) returns { blobs } at once.
  if (pages && Array.isArray(pages.blobs)) return { keys: pages.blobs.map((b) => b.key), complete: true };
  for await (const page of pages) {
    for (const b of page.blobs || []) keys.push(b.key);
    if (Date.now() >= deadlineAt) return { keys, complete: false };
  }
  return { keys, complete: true };
}

/** Read order that spreads a partial read across politicians (first path segment): one key from each in turn. */
export function interleaveByPolitician(keys) {
  const groups = new Map();
  for (const k of keys) {
    const g = String(k).split("/")[0];
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(k);
  }
  const lists = [...groups.values()];
  const out = [];
  for (let i = 0; out.length < keys.length; i++) for (const l of lists) if (i < l.length) out.push(l[i]);
  return out;
}

/**
 * [{ key, doc }] for as many of `keys` as are read before `deadlineAt`, in the
 * ORIGINAL key order. Reads are spread across politicians so a cut-off read is
 * not just the first letters of the alphabet. Returns { docs, complete }.
 */
export async function readLockerDocsBefore(store, keys, deadlineAt, { concurrency = LOCKER_READ_CONCURRENCY } = {}) {
  const order = new Map(keys.map((k, i) => [k, i]));
  const done = [];
  const list = interleaveByPolitician(keys);
  let next = 0;
  const worker = async () => {
    while (next < list.length && Date.now() < deadlineAt) {
      const key = list[next++];
      done.push({ key, doc: await store.get(key, { type: "json" }).catch(() => null) });
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(Math.trunc(concurrency) || 1, list.length)) }, worker));
  done.sort((a, b) => order.get(a.key) - order.get(b.key));
  return { docs: done, complete: done.length === keys.length };
}
