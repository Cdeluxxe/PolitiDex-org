#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-roster-read-budget.mjs — the roster index is cached, and a quota answer
// never turns into a bigger read
// ─────────────────────────────────────────────────────────────────────────────
// THE LIVE DEFECT THIS PINS
//
// Production Firestore answered 429 "Quota exceeded" (Spark plan: 50K reads a
// day, Colt's console showed 120K). Firestore bills one read per document
// returned, whatever the field mask says. firebase-boot.js read the whole
// politicians collection on every page view of every page that loads it, kept
// nothing between views, and when that read failed fell back to reading the
// whole collection again through the SDK — a bigger read in answer to "out of
// reads". It also asked for every roster id one by one, billing a read for each
// id that has no document.
//
// What this holds:
//   1. A cached index inside its window means a page view makes ZERO Firestore
//      requests, and paints the same PROFILES the live read would.
//   2. A live read fills the cache; the cache holds the pristine record.
//   3. HTTP 429 (or 5xx, or a failure half way through the pages) does NOT call
//      the full-collection fallback. A saved copy is used if there is one;
//      otherwise the roster pill reads "error". A 403 still falls back.
//   4. After a quota answer, no per-document read is made.
//   5. An id the complete index does not list is not read one by one, and takes
//      the same "not found" exit (marked full) a read would have reached.
//   6. ?nocache=1 skips the cache.
//
//   node scripts/test-roster-read-budget.mjs
// No database, no network.

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = readFileSync(join(ROOT, "firebase-boot.js"), "utf8");
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("  ✗ " + m); } };
const eq = (a, b, m) => ok(a === b, `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const tick = () => new Promise((r) => setTimeout(r, 15));
const settle = async (n = 10) => { for (let i = 0; i < n; i++) await tick(); };

const REST = (id, extra = {}) => ({ name: `projects/p/databases/(default)/documents/politicians/${id}`,
  fields: Object.assign({ name: { stringValue: id.toUpperCase() }, score: { integerValue: "7" } }, extra) });

function harness({ pages, cacheEntry, search = "", docsInDb = {}, snapshot = 404 }) {
  const calls = { snap: 0, fetch: 0, docGet: 0, fullGet: 0, put: null };
  const store = new Map();
  if (cacheEntry) store.set("politicians-lite-v1", cacheEntry);
  const idbReq = (fn) => { const r = {}; setTimeout(() => { r.result = fn(); r.onsuccess && r.onsuccess(); }, 0); return r; };
  const indexedDB = {
    open() {
      const r = {};
      setTimeout(() => {
        r.result = {
          createObjectStore() {}, close() {},
          transaction() {
            const tx = { objectStore: () => ({
              get: (k) => idbReq(() => store.get(k)),
              put: (v, k) => { store.set(k, v); calls.put = v; setTimeout(() => tx.oncomplete && tx.oncomplete(), 0); },
            }) };
            return tx;
          },
        };
        r.onupgradeneeded && r.onupgradeneeded();
        r.onsuccess && r.onsuccess();
      }, 0);
      return r;
    },
  };
  const el = () => ({ style: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, setAttribute() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], parentNode: null, innerHTML: "" });
  let pageIdx = 0;
  const ctx = {
    console: { log() {}, warn() {}, error() {} }, JSON, Math, Date, Promise, Set, Map, Object, Array, String, Number, RegExp, Error, TypeError,
    setTimeout, clearTimeout, encodeURIComponent, decodeURIComponent, indexedDB,
    fetch: (url) => {
      // The daily snapshot (/api/roster-index) is not a Firestore request: this
      // file's cases run with none on offer (404), the snapshot path has its own
      // file, scripts/test-roster-snapshot.mjs.
      if (String(url).indexOf("/api/roster-index") !== -1) {
        calls.snap++;
        if (typeof snapshot === "number") return Promise.resolve({ ok: false, status: snapshot, json: async () => ({}) });
        return Promise.resolve({ ok: true, status: 200, json: async () => snapshot });
      }
      calls.fetch++;
      const p = pages[Math.min(pageIdx++, pages.length - 1)];
      if (p instanceof Error) return Promise.reject(p);
      if (typeof p === "number") return Promise.resolve({ ok: false, status: p, json: async () => ({}) });
      return Promise.resolve({ ok: true, status: 200, json: async () => p });
    },
    location: { href: "/", search, hash: "", pathname: "/", origin: "https://politidex.fyi" },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: { readyState: "complete", body: el(), head: el(), createElement: el, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} },
    CMP_DATA: {}, ACCT_ALIAS: {},
    firebase: {
      initializeApp: () => ({}),
      firestore: () => ({ collection: () => ({
        doc: (id) => ({ get: () => { calls.docGet++; const d = docsInDb[id]; return Promise.resolve({ exists: !!d, data: () => d }); } }),
        get: () => { calls.fullGet++; return Promise.resolve({ size: 0, forEach() {} }); },
        onSnapshot() {},
      }) }),
      auth: () => ({ currentUser: null, onAuthStateChanged: (cb) => { setTimeout(() => cb({ uid: 'u', isAnonymous: true, getIdToken: () => Promise.resolve('tok') }), 0); return () => {}; }, signInAnonymously: () => Promise.reject(new Error("no auth")), signOut: () => Promise.resolve() }),
    },
    _originalAddEventListener() {},
  };
  ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx; ctx.addEventListener = () => {};
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx, { filename: "firebase-boot.js" });
  return { ctx, calls, store };
}

const LIVE = { documents: [REST("a"), REST("b")] };

// 1 + 2: live read fills the cache; a second view inside the window reads nothing.
{
  const h1 = harness({ pages: [LIVE] });
  await settle(30);
  eq(h1.calls.fetch, 1, "first view: one REST page");
  eq(Object.keys(h1.ctx.PROFILES).sort().join(), "a,b", "first view: PROFILES filled");
  ok(h1.calls.put && h1.calls.put.n === 2, "first view: cache written with the count");
  ok(h1.calls.put && h1.calls.put.docs.a && h1.calls.put.docs.a.__lite === undefined, "cache holds the pristine record (no __lite flag)");
  const h2 = harness({ pages: [LIVE], cacheEntry: h1.calls.put });
  await settle(30);
  eq(h2.calls.fetch, 0, "second view inside the window: zero Firestore requests");
  eq(h2.calls.fullGet + h2.calls.docGet, 0, "second view: zero SDK reads");
  eq(Object.keys(h2.ctx.PROFILES).sort().join(), "a,b", "second view: same PROFILES");
  eq(h2.ctx.PROFILES.a.name, "A", "second view: same fields");
  ok(h2.ctx.PROFILES.a.__lite === true, "second view: still flagged lite so full documents load on demand");
  eq(h2.ctx._pdxRosterState, "done", "second view: roster state done");
}

// 1b: an aged cache is not used while the server answers.
{
  const old = { t: Date.now() - 2 * 3600 * 1000, n: 1, docs: { z: { name: "Z" } } };
  const h = harness({ pages: [LIVE], cacheEntry: old });
  await settle(30);
  eq(h.calls.fetch, 1, "aged cache: live read happens");
  ok(!h.ctx.PROFILES.z && !!h.ctx.PROFILES.a, "aged cache: live data wins");
}

// 3: 429 with a saved copy → saved copy, no full-collection read.
{
  const old = { t: Date.now() - 2 * 3600 * 1000, n: 1, docs: { z: { name: "Z" } } };
  const h = harness({ pages: [429], cacheEntry: old });
  await settle(30);
  eq(h.calls.fullGet, 0, "429 + saved copy: no full-collection fallback");
  ok(!!h.ctx.PROFILES.z, "429 + saved copy: the saved roster is used");
  eq(h.ctx._pdxRosterState, "done", "429 + saved copy: roster state done");
  eq(h.ctx._pdxQuotaHit, true, "429: quota flag set");
}
// 429 with no saved copy → error pill state, still no fallback, deferred gate released.
{
  const h = harness({ pages: [429] });
  await settle(30);
  eq(h.calls.fullGet, 0, "429 + nothing saved: no full-collection fallback");
  eq(h.ctx._pdxRosterState, "error", "429 + nothing saved: the roster error line shows");
  eq(h.ctx._firestoreLoaded, true, "429 + nothing saved: the page is released, not left hanging");
}
// 5xx and a failure half way through → no fallback.
{
  const h = harness({ pages: [503] });
  await settle(30);
  eq(h.calls.fullGet, 0, "503: no full-collection fallback");
  const h2 = harness({ pages: [{ documents: [REST("a")], nextPageToken: "t" }, 429] });
  await settle(30);
  eq(h2.calls.fullGet, 0, "failure after page 1: no full-collection fallback (those reads were already billed)");
  eq(h2.ctx._pdxRosterState, "error", "failure after page 1: error line");
}
// 403 still falls back (the case the fallback was written for).
{
  const h = harness({ pages: [403] });
  await settle(30);
  eq(h.calls.fullGet, 1, "403: the SDK fallback still runs");
}

// 4: after a quota answer no per-document read is made.
{
  const h = harness({ pages: [429] });
  await settle(30);
  const r = await h.ctx._pdxEnsureFullProfile("anyone");
  eq(h.calls.docGet, 0, "after 429: no per-document read");
  eq(r, null, "after 429: resolves with what is in hand");
}

// 5: ids the complete index does not list are not read; listed ones are.
{
  const h = harness({ pages: [LIVE], docsInDb: { a: { name: "A full", spotlight: [1] } } });
  await settle(30);
  let epoch = 0; h.ctx.PDXDataChanged = () => { epoch++; };
  await h.ctx._pdxEnsureFullProfile("ghost");
  eq(h.calls.docGet, 0, "unlisted id: no read");
  ok(h.ctx._pdxFullIds.has("ghost"), "unlisted id: marked full, same as the not-found exit");
  eq(epoch, 1, "unlisted id: the derivation epoch still moves, same as the not-found exit");
  const full = await h.ctx._pdxEnsureFullProfile("a");
  eq(h.calls.docGet, 1, "listed id: exactly one read");
  eq(full.name, "A full", "listed id: the full document merges in");
  ok(!full.__lite, "listed id: no longer lite");
}

// 6: ?nocache=1
{
  const fresh = { t: Date.now(), n: 1, docs: { z: { name: "Z" } } };
  const h = harness({ pages: [LIVE], cacheEntry: fresh, search: "?nocache=1" });
  await settle(30);
  eq(h.calls.fetch, 1, "?nocache=1: reads live");
  ok(!!h.ctx.PROFILES.a && !h.ctx.PROFILES.z, "?nocache=1: live data");
}

console.log(fail ? `\n✗ roster read budget: ${fail} failed, ${pass} passed` : `✓ roster read budget: all ${pass} assertions passed — a cached index costs zero reads, and a quota answer is never answered with a bigger read`);
process.exit(fail ? 1 : 0);
