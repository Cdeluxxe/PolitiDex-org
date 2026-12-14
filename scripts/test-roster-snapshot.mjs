#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-roster-snapshot.mjs — the daily roster snapshot: what the job writes, and
// the order the browser reads the roster in
// ─────────────────────────────────────────────────────────────────────────────
// BACKGROUND. Firestore bills one read per document. Every first page view read
// the whole `politicians` collection from the browser. A scheduled function now
// reads it once a day (netlify/functions/roster-snapshot-cron.mts, logic in
// netlify/lib/roster-snapshot-core.mjs) and keeps the lightweight index as one
// Blobs file, served at /api/roster-index. firebase-boot.js reads that first.
//
// What this holds:
//   JOB   1. The field list equals the browser's _PDX_LIGHT_FIELDS, and the typed
//            value conversion gives the same plain values as the browser's.
//   JOB   2. The service account is read from JSON or base64; junk is refused.
//   JOB   3. A missing, disabled or unreadable FIREBASE_SERVICE_ACCOUNT logs and
//            exits cleanly: no network call, nothing written.
//   JOB   4. A good run signs a token that verifies, lists every page with the
//            field mask, and writes one blob with the count in its metadata.
//   JOB   5. A failed token, a failed page, an empty answer, or a roster that
//            shrank to under half writes NOTHING (the old snapshot stays).
//   BROWSER 6. A good snapshot means ZERO Firestore requests or SDK reads, fills
//            PROFILES, and saves a pristine copy stamped with the snapshot time.
//   BROWSER 7. Missing / malformed / empty / count-mismatched / too old / failed
//            snapshots are skipped: a fresh saved copy is used, else Firestore.
//   BROWSER 8. The snapshot comes before the saved copy; ?nocache=1 re-fetches it.
//   WIRING  9. The cron is scheduled; the route is /api/roster-index; the route
//            is cached and answers 404 when there is no snapshot.
//
//   node scripts/test-roster-snapshot.mjs
// No database, no network.

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { generateKeyPairSync, createVerify } from "node:crypto";
import vm from "node:vm";
import * as core from "../netlify/lib/roster-snapshot-core.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = readFileSync(join(ROOT, "firebase-boot.js"), "utf8");
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("  ✗ " + m); } };
const eq = (a, b, m) => ok(a === b, `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const deep = (a, b, m) => eq(JSON.stringify(a), JSON.stringify(b), m);
const tick = () => new Promise((r) => setTimeout(r, 15));
const settle = async (n = 10) => { for (let i = 0; i < n; i++) await tick(); };

// ── JOB 1: same fields, same conversion as the browser ─────────────────────
{
  const m = SRC.match(/var _PDX_LIGHT_FIELDS = \[([\s\S]*?)\];/);
  const browserFields = m[1].match(/'([^']+)'/g).map((x) => x.slice(1, -1));
  deep(core.LIGHT_FIELDS, browserFields, "LIGHT_FIELDS equals _PDX_LIGHT_FIELDS, same order");
  const fn = SRC.match(/function _pdxRestVal\(v\) \{[\s\S]*?\n  \}\n/)[0];
  const browserVal = new Function(`${fn}; return _pdxRestVal;`)();
  const sample = { mapValue: { fields: {
    s: { stringValue: "x" }, i: { integerValue: "42" }, big: { integerValue: "notanint" }, d: { doubleValue: 1.5 },
    b: { booleanValue: false }, n: { nullValue: null }, t: { timestampValue: "2026-01-01T00:00:00Z" },
    a: { arrayValue: { values: [{ stringValue: "a" }, { integerValue: "1" }] } }, e: { arrayValue: {} },
    m: { mapValue: { fields: { k: { stringValue: "v" } } } }, em: { mapValue: {} }, r: { referenceValue: "ref" },
  } } };
  deep(core.restVal(sample), browserVal(sample), "typed value conversion matches the browser's");
}

// ── JOB 2: service account parsing ─────────────────────────────────────────
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const PEM = privateKey.export({ type: "pkcs8", format: "pem" });
const SA = { type: "service_account", project_id: "proj-x", client_email: "svc@proj-x.iam.gserviceaccount.com", private_key: PEM };
{
  const j = core.parseServiceAccount(JSON.stringify(SA));
  eq(j && j.client_email, SA.client_email, "JSON parses");
  eq(j && j.project_id, "proj-x", "project id is read from the key");
  const b = core.parseServiceAccount(Buffer.from(JSON.stringify(SA)).toString("base64"));
  eq(b && b.client_email, SA.client_email, "base64 parses");
  const esc = core.parseServiceAccount(JSON.stringify({ ...SA, private_key: PEM.replace(/\n/g, "\\n") }).replace(/\\\\n/g, "\\n"));
  ok(esc && esc.private_key.includes("\n"), "escaped newlines in the key are restored");
  eq(core.parseServiceAccount(JSON.stringify({ ...SA, project_id: undefined })).project_id, core.DEFAULT_PROJECT_ID, "no project_id → the default project");
  for (const bad of ["", "   ", "not json at all", "{}", JSON.stringify({ client_email: "a" }), JSON.stringify({ ...SA, private_key: "nope" }), undefined, null])
    eq(core.parseServiceAccount(bad), null, `junk refused: ${JSON.stringify(bad)}`);
}

// ── JOB 3 + 4 + 5: runs ────────────────────────────────────────────────────
const REST = (id, f = {}) => ({ name: `projects/proj-x/databases/(default)/documents/politicians/${id}`, fields: { name: { stringValue: id.toUpperCase() }, score: { integerValue: "7" }, ...f } });
function fakeStore(prevCount) {
  const st = { sets: [], getMetadata: async () => (prevCount == null ? null : { metadata: { count: prevCount } }), set: async (k, v, o) => { st.sets.push({ k, v, o }); } };
  return st;
}
function fakeFetch({ tokenStatus = 200, tokenBody, pages = [{ documents: [REST("a"), REST("b")] }] } = {}) {
  const calls = { token: [], list: [] };
  let i = 0;
  const f = async (url, init) => {
    if (url === core.TOKEN_URL) {
      calls.token.push(init);
      const body = tokenBody !== undefined ? tokenBody : { access_token: "TOK" };
      const text = typeof body === "string" ? body : JSON.stringify(body);
      return {
        ok: tokenStatus === 200,
        status: tokenStatus,
        json: async () => (typeof body === "string" ? JSON.parse(body) : body),
        text: async () => text,
      };
    }
    calls.list.push({ url, init });
    const p = pages[Math.min(i++, pages.length - 1)];
    if (typeof p === "number") return { ok: false, status: p, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => p };
  };
  return { f, calls };
}
const run = async (o) => {
  const logs = [];
  const r = await core.runSnapshot({ log: (l) => logs.push(l), now: () => new Date("2026-12-05T04:17:00Z"), ...o });
  return { r, logs };
};

// 3: missing / disabled / unreadable env
for (const [label, env, reason] of [["missing", {}, "no-env"], ["blank", { FIREBASE_SERVICE_ACCOUNT: "  " }, "no-env"], ["unreadable", { FIREBASE_SERVICE_ACCOUNT: "garbage" }, "bad-env"], ["disabled", { FIREBASE_SERVICE_ACCOUNT: JSON.stringify(SA), ROSTER_SNAPSHOT_DISABLED: "1" }, "disabled"]]) {
  const ff = fakeFetch(), store = fakeStore();
  const { r, logs } = await run({ env, fetchFn: ff.f, store });
  eq(r.reason, reason, `${label} env: reason`);
  eq(r.wrote, false, `${label} env: nothing written`);
  eq(ff.calls.token.length + ff.calls.list.length, 0, `${label} env: no network call`);
  eq(store.sets.length, 0, `${label} env: store untouched`);
  ok(logs.length === 1, `${label} env: exactly one log line`);
}
{ const { logs } = await run({ env: {}, fetchFn: fakeFetch().f, store: fakeStore() }); ok(/FIREBASE_SERVICE_ACCOUNT/.test(logs[0]), "missing env: the log names the variable"); }

// 4: a good run, two pages
{
  const ff = fakeFetch({ pages: [{ documents: [REST("a"), REST("b", { issues: { arrayValue: { values: [{ stringValue: "tax" }] } } })], nextPageToken: "T2" }, { documents: [REST("c")] }] });
  const store = fakeStore(2);
  const { r } = await run({ env: { FIREBASE_SERVICE_ACCOUNT: Buffer.from(JSON.stringify(SA)).toString("base64") }, fetchFn: ff.f, store });
  eq(r.wrote, true, "good run: written");
  eq(r.count, 3, "good run: count");
  eq(ff.calls.list.length, 2, "good run: both pages listed");
  ok(ff.calls.list[1].url.includes("pageToken=T2"), "good run: second page uses the page token");
  ok(core.LIGHT_FIELDS.every((f) => ff.calls.list[0].url.includes("mask.fieldPaths=" + f)), "good run: every light field is in the mask");
  ok(ff.calls.list[0].url.includes("/projects/proj-x/databases/(default)/documents/politicians?"), "good run: lists the politicians collection of the key's project");
  eq(ff.calls.list[0].init.headers.Authorization, "Bearer TOK", "good run: bearer token sent");
  // the token request carries a JWT that verifies against the public key
  const body = new URLSearchParams(ff.calls.token[0].body);
  eq(body.get("grant_type"), "urn:ietf:params:oauth:grant-type:jwt-bearer", "token request: grant type");
  const [h, c, s] = body.get("assertion").split(".");
  const un = (x) => Buffer.from(x.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  ok(createVerify("RSA-SHA256").update(`${h}.${c}`).verify(publicKey, un(s)), "token request: the assertion signature verifies");
  const header = JSON.parse(un(h).toString());
  eq(header.alg, "RS256", "assertion: RS256 header");
  eq(header.typ, "JWT", "assertion: typ JWT");
  ok(![h, c, s].some((p) => p.includes("=") || p.includes("+") || p.includes("/")), "assertion: base64url with no padding");
  const claims = JSON.parse(un(c).toString());
  eq(claims.iss, SA.client_email, "assertion: issuer");
  eq(claims.scope, "https://www.googleapis.com/auth/datastore", "assertion: scope");
  eq(claims.aud, core.TOKEN_URL, "assertion: audience");
  eq(claims.aud, "https://oauth2.googleapis.com/token", "assertion: audience is the token URL");
  ok(claims.exp - claims.iat <= 3600, "assertion: lives under an hour");
  eq(claims.exp - claims.iat, 3000, "assertion: 50-minute life, under Google's 1-hour cap");
  eq(store.sets.length, 1, "good run: one write");
  eq(store.sets[0].k, "politicians-index.json", "good run: key");
  const snap = JSON.parse(store.sets[0].v);
  eq(snap.v, 1, "snapshot: version"); eq(snap.count, 3, "snapshot: count"); eq(snap.asOf, "2026-12-05T04:17:00.000Z", "snapshot: asOf");
  deep(Object.keys(snap.docs), ["a", "b", "c"], "snapshot: ids");
  deep(snap.docs.b, { name: "B", score: 7, issues: ["tax"] }, "snapshot: a record is plain values");
  eq(store.sets[0].o.metadata.count, 3, "write: count kept in metadata");
  eq(core.ROSTER_STORE, "roster", "store name");
}
// 5: never wipes
{
  const env = { FIREBASE_SERVICE_ACCOUNT: JSON.stringify(SA) };
  let store = fakeStore(2);
  let r = (await run({ env, fetchFn: fakeFetch({ tokenStatus: 401 }).f, store })).r;
  ok(!r.wrote && store.sets.length === 0, "token failure: nothing written");
  store = fakeStore(2);
  r = (await run({ env, fetchFn: fakeFetch({ pages: [{ documents: [REST("a")], nextPageToken: "x" }, 429] }).f, store })).r;
  ok(!r.wrote && store.sets.length === 0, "failure on page 2: nothing written");
  store = fakeStore(2);
  r = (await run({ env, fetchFn: fakeFetch({ pages: [403] }).f, store })).r;
  ok(!r.wrote && store.sets.length === 0, "403 on page 1: nothing written");
  store = fakeStore(2);
  r = (await run({ env, fetchFn: fakeFetch({ pages: [{ documents: [] }] }).f, store })).r;
  ok(!r.wrote && store.sets.length === 0, "empty answer: nothing written");
  store = fakeStore(10);
  r = (await run({ env, fetchFn: fakeFetch({ pages: [{ documents: [REST("a"), REST("b"), REST("c"), REST("d")] }] }).f, store })).r;
  ok(!r.wrote && store.sets.length === 0 && r.reason === "not-believable", "a roster under half the last snapshot: nothing written");
  store = fakeStore(10);
  r = (await run({ env, fetchFn: fakeFetch({ pages: [{ documents: [REST("a"), REST("b"), REST("c"), REST("d"), REST("e")] }] }).f, store })).r;
  ok(r.wrote, "exactly half is still believable");
  store = fakeStore(null);
  r = (await run({ env, fetchFn: fakeFetch().f, store })).r;
  ok(r.wrote, "no previous snapshot: the first run writes");
  store = { ...fakeStore(2), set: async () => { throw new Error("blob down"); } };
  r = (await run({ env, fetchFn: fakeFetch().f, store })).r;
  ok(!r.ok && !r.wrote, "a write failure does not throw out of the run");
}

// 5b: a 400 from the token endpoint includes Google's error fields, never the assertion
{
  const google = { error: "invalid_grant", error_description: "Invalid JWT Signature.", assertion: "eyJhbGciOiJSUzI1Ni.secret.secret" };
  const sa = core.parseServiceAccount(JSON.stringify(SA));
  const fetchFn = async () => ({
    ok: false, status: 400,
    text: async () => JSON.stringify(google),
    json: async () => { throw new Error("should not read the body as a token"); },
  });
  let msg = "";
  try { await core.getAccessToken(fetchFn, sa, 1700000000); } catch (e) { msg = String(e && e.message); }
  eq(msg, "token request failed: HTTP 400 (invalid_grant: Invalid JWT Signature.)", "token 400: Google's error and description are in the message");
  ok(!/eyJ/.test(msg) && !/assertion/.test(msg) && !/secret/.test(msg) && !/BEGIN /.test(msg), "token 400: the message has no assertion or key material");

  let rawMsg = "";
  const rawFetch = async () => ({ ok: false, status: 400, text: async () => "assertion=eyJhbGciOiJSUzI1Ni.aaa.bbb not json" });
  try { await core.getAccessToken(rawFetch, sa, 1700000000); } catch (e) { rawMsg = String(e && e.message); }
  eq(rawMsg, "token request failed: HTTP 400", "token 400 non-JSON: the raw body is not copied into the message");

  const long = "x".repeat(500);
  let longMsg = "";
  const longFetch = async () => ({ ok: false, status: 400, text: async () => JSON.stringify({ error: "invalid_grant", error_description: long }) });
  try { await core.getAccessToken(longFetch, sa, 1700000000); } catch (e) { longMsg = String(e && e.message); }
  ok(longMsg.startsWith("token request failed: HTTP 400 (invalid_grant: ") && longMsg.endsWith(")") && !longMsg.includes(long), "token 400: a long description is truncated");
  eq(longMsg.length, "token request failed: HTTP 400 (invalid_grant: ".length + 200 + 1, "token 400: the description is capped at 200 characters");

  const { logs, r } = await run({
    env: { FIREBASE_SERVICE_ACCOUNT: JSON.stringify(SA) },
    fetchFn: fakeFetch({ tokenStatus: 400, tokenBody: google }).f,
    store: fakeStore(),
  });
  ok(!r.wrote, "token 400 run: nothing written");
  ok(logs.some((l) => l === "roster-snapshot: signing in as svc@proj-x.iam.gserviceaccount.com (project proj-x)."), "token 400 run: the log names the service account and project, not the key");
  ok(logs.some((l) => /FAILED — token request failed: HTTP 400 \(invalid_grant: Invalid JWT Signature\.\)/.test(l)), "token 400 run: the FAILED line includes Google's reason");
  ok(!logs.some((l) => /eyJ|BEGIN |private_key|secret\.secret/.test(l)), "token 400 run: logs contain no assertion or key material");
}

// ── BROWSER ────────────────────────────────────────────────────────────────
function harness({ snapshot = 404, pages = [{ documents: [REST("fs1"), REST("fs2")] }], cacheEntry, search = "", fetchOpts }) {
  const calls = { snap: 0, fetch: 0, docGet: 0, fullGet: 0, put: null, snapInit: null };
  const store = new Map();
  if (cacheEntry) store.set("politicians-lite-v1", cacheEntry);
  const idbReq = (fn) => { const r = {}; setTimeout(() => { r.result = fn(); r.onsuccess && r.onsuccess(); }, 0); return r; };
  const indexedDB = { open() { const r = {}; setTimeout(() => { r.result = { createObjectStore() {}, close() {}, transaction() { const tx = { objectStore: () => ({ get: (k) => idbReq(() => store.get(k)), put: (v, k) => { store.set(k, v); calls.put = v; setTimeout(() => tx.oncomplete && tx.oncomplete(), 0); } }) }; return tx; } }; r.onupgradeneeded && r.onupgradeneeded(); r.onsuccess && r.onsuccess(); }, 0); return r; } };
  const el = () => ({ style: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, setAttribute() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], parentNode: null, innerHTML: "" });
  let pageIdx = 0;
  const ctx = {
    console: { log() {}, warn() {}, error() {} }, JSON, Math, Date, Promise, Set, Map, Object, Array, String, Number, RegExp, Error, TypeError, isFinite,
    setTimeout, clearTimeout, encodeURIComponent, decodeURIComponent, indexedDB,
    fetch: (url, init) => {
      if (String(url) === "/api/roster-index") {
        calls.snap++; calls.snapInit = init;
        if (snapshot instanceof Error) return Promise.reject(snapshot);
        if (typeof snapshot === "number") return Promise.resolve({ ok: false, status: snapshot, json: async () => ({}) });
        if (snapshot === "badjson") return Promise.resolve({ ok: true, status: 200, json: async () => { throw new Error("bad json"); } });
        return Promise.resolve({ ok: true, status: 200, json: async () => snapshot });
      }
      calls.fetch++;
      const p = pages[Math.min(pageIdx++, pages.length - 1)];
      if (typeof p === "number") return Promise.resolve({ ok: false, status: p, json: async () => ({}) });
      return Promise.resolve({ ok: true, status: 200, json: async () => p });
    },
    location: { href: "/", search, hash: "", pathname: "/", origin: "https://politidex.fyi" },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: { readyState: "complete", body: el(), head: el(), createElement: el, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} },
    CMP_DATA: {}, ACCT_ALIAS: {},
    firebase: {
      initializeApp: () => ({}),
      firestore: () => ({ collection: () => ({ doc: () => ({ get: () => { calls.docGet++; return Promise.resolve({ exists: false, data: () => null }); } }), get: () => { calls.fullGet++; return Promise.resolve({ size: 0, forEach() {} }); }, onSnapshot() {} }) }),
      auth: () => ({ currentUser: null, onAuthStateChanged: (cb) => { setTimeout(() => cb({ uid: "u", isAnonymous: true, getIdToken: () => Promise.resolve("tok") }), 0); return () => {}; }, signInAnonymously: () => Promise.reject(new Error("no auth")), signOut: () => Promise.resolve() }),
    },
    _originalAddEventListener() {},
  };
  ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx; ctx.addEventListener = () => {};
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx, { filename: "firebase-boot.js" });
  return { ctx, calls, store };
}
const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1000).toISOString();
const SNAP = (over = {}) => ({ v: 1, asOf: hoursAgo(5), count: 2, docs: { s1: { name: "S1", score: 3 }, s2: { name: "S2" } }, ...over });

// 6: a good snapshot
{
  const snap = SNAP();
  const h = harness({ snapshot: snap });
  await settle(30);
  eq(h.calls.snap, 1, "good snapshot: one snapshot request");
  eq(h.calls.fetch, 0, "good snapshot: zero Firestore requests");
  eq(h.calls.docGet + h.calls.fullGet, 0, "good snapshot: zero SDK reads");
  eq(Object.keys(h.ctx.PROFILES).sort().join(), "s1,s2", "good snapshot: PROFILES filled");
  eq(h.ctx.PROFILES.s1.score, 3, "good snapshot: fields carried over");
  ok(h.ctx.PROFILES.s1.__lite === true, "good snapshot: flagged lite so full documents load on demand");
  eq(h.ctx._pdxRosterState, "done", "good snapshot: roster state done");
  eq(h.ctx._firestoreLoaded, true, "good snapshot: the deferred gate is released");
  ok(h.ctx._pdxIndexIds && h.ctx._pdxIndexIds.s1 && !h.ctx._pdxIndexIds.ghost, "good snapshot: index ids set");
  ok(h.calls.put && h.calls.put.n === 2, "good snapshot: saved in the browser too");
  eq(new Date(h.calls.put.t).toISOString(), snap.asOf, "good snapshot: the saved copy is stamped with the snapshot's own time");
  ok(h.calls.put.docs.s1.__lite === undefined, "good snapshot: the saved copy is pristine");
  // an id the snapshot does not list is not read one by one
  await h.ctx._pdxEnsureFullProfile("ghost");
  eq(h.calls.docGet, 0, "good snapshot: an unlisted id costs no read");
}

// 7: snapshots that are skipped
const goodFs = [{ documents: [REST("fs1"), REST("fs2")] }];
for (const [label, snapshot] of [
  ["404", 404], ["500", 500], ["network error", new Error("offline")], ["bad json", "badjson"],
  ["empty docs", SNAP({ count: 0, docs: {} })], ["count mismatch", SNAP({ count: 5 })], ["wrong version", SNAP({ v: 2 })],
  ["no asOf", SNAP({ asOf: undefined })], ["older than 3 days", SNAP({ asOf: hoursAgo(80) })], ["from the future", SNAP({ asOf: hoursAgo(-72) })],
  ["null body", null],
]) {
  const h = harness({ snapshot, pages: goodFs });
  await settle(30);
  eq(h.calls.fetch, 1, `${label}: falls through to the Firestore read`);
  ok(!!h.ctx.PROFILES.fs1 && !h.ctx.PROFILES.s1, `${label}: Firestore data used, snapshot data not`);
}
// skipped snapshot + fresh saved copy → saved copy, zero Firestore requests
{
  const fresh = { t: Date.now() - 60000, n: 1, docs: { c1: { name: "C1" } } };
  const h = harness({ snapshot: 404, cacheEntry: fresh });
  await settle(30);
  eq(h.calls.fetch, 0, "no snapshot + fresh saved copy: zero Firestore requests");
  ok(!!h.ctx.PROFILES.c1, "no snapshot + fresh saved copy: the saved copy is used");
}
// skipped snapshot + stale saved copy + quota → the stale copy (existing rule), no fallback read
{
  const stale = { t: Date.now() - 5 * 3600 * 1000, n: 1, docs: { c1: { name: "C1" } } };
  const h = harness({ snapshot: 404, cacheEntry: stale, pages: [429] });
  await settle(30);
  ok(!!h.ctx.PROFILES.c1 && h.calls.fullGet === 0, "no snapshot + quota: stale saved copy, no bigger read");
}
// a snapshot that failed after an earlier good visit: the saved copy made from it still works
{
  const first = harness({ snapshot: SNAP() });
  await settle(30);
  const h = harness({ snapshot: 503, cacheEntry: first.calls.put, pages: [429] });
  await settle(30);
  ok(!!h.ctx.PROFILES.s1 && h.calls.fullGet === 0, "snapshot down + quota: the copy saved from the last snapshot is used");
}

// 8: order and nocache
{
  const fresh = { t: Date.now() - 60000, n: 1, docs: { c1: { name: "C1" } } };
  const h = harness({ snapshot: SNAP(), cacheEntry: fresh });
  await settle(30);
  ok(!!h.ctx.PROFILES.s1 && !h.ctx.PROFILES.c1, "snapshot comes before the saved copy");
  const n = harness({ snapshot: SNAP(), search: "?nocache=1" });
  await settle(30);
  eq(n.calls.snapInit && n.calls.snapInit.cache, "reload", "?nocache=1: the snapshot is fetched past the HTTP cache");
  const p = harness({ snapshot: SNAP() });
  await settle(30);
  ok(!p.calls.snapInit || p.calls.snapInit.cache === undefined, "normal view: the snapshot request leaves HTTP caching alone");
}

// 9: wiring
{
  const cron = readFileSync(join(ROOT, "netlify/functions/roster-snapshot-cron.mts"), "utf8");
  const route = readFileSync(join(ROOT, "netlify/functions/roster-index.mts"), "utf8");
  ok(/schedule:\s*"\d+ \d+ \* \* \*"/.test(cron), "cron: scheduled once a day");
  ok(/runSnapshot\(/.test(cron) && /getStore\(ROSTER_STORE\)/.test(cron), "cron: runs the core against the roster store");
  ok(/path:\s*"\/api\/roster-index"/.test(route) && /method:\s*\["GET"\]/.test(route), "route: GET /api/roster-index");
  ok(/type:\s*"stream"/.test(route) && /ROSTER_KEY/.test(route), "route: streams the snapshot blob");
  ok(/s-maxage=3600/.test(route) && /max-age=600/.test(route), "route: cached at the CDN and in the browser");
  ok(/status:\s*404/.test(route) && /no-store/.test(route), "route: 404 (not cached) when there is no snapshot");
  ok(!/firebase-admin/.test(cron + readFileSync(join(ROOT, "netlify/lib/roster-snapshot-core.mjs"), "utf8").replace(/\/\/.*$/gm, "")), "no new package: the job signs its own token");
}

console.log(fail ? `\n✗ roster snapshot: ${fail} failed, ${pass} passed` : `✓ roster snapshot: all ${pass} assertions passed — the job never wipes, and a good snapshot costs the browser zero Firestore reads`);
process.exit(fail ? 1 : 0);
