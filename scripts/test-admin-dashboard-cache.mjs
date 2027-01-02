#!/usr/bin/env node
// node scripts/test-admin-dashboard-cache.mjs (no network, no database)
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const S = await imp('netlify/lib/system-summary.mjs');
const api = await imp('netlify/functions/system-summary-admin.mts');
const auth = await imp('netlify/lib/admin-auth.mjs');
const memStore = (init = {}) => {
  const data = new Map(Object.entries(init));
  return {
    data,
    async get(k) { return data.has(k) ? JSON.parse(JSON.stringify(data.get(k))) : null; },
    async setJSON(k, v) { data.set(k, JSON.parse(JSON.stringify(v))); return { modified: true }; },
  };
};
const NOW = new Date('2026-12-01T19:00:00.000Z');
const roster = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].map((p) => ({ politician_id: p }));
const stances = [
  { politician_id: 'a', n: 2, strong: 2, recent: 1 },
  { politician_id: 'b', n: 1, strong: 0, recent: 0 },
  { politician_id: 'zz', n: 1, strong: 1, recent: 1 },
];
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const KID = 'test-kid';
const authOpts = { getCerts: async () => ({ [KID]: publicKey.export({ type: 'spki', format: 'pem' }) }) };
const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (claims = {}) => {
  const now = Math.floor(Date.now() / 1000);
  const body = `${enc({ alg: 'RS256', kid: KID, typ: 'JWT' })}.${enc({ aud: auth.FIREBASE_PROJECT_ID, iss: `https://securetoken.google.com/${auth.FIREBASE_PROJECT_ID}`, sub: 'uid1', exp: now + 600, email: auth.ADMIN_EMAILS[0], ...claims })}`;
  return `${body}.${crypto.sign('RSA-SHA256', Buffer.from(body), privateKey).toString('base64url')}`;
};
const deps = (over = {}) => ({
  auth: authOpts, now: () => NOW, roster,
  rotationStore: memStore(),
  suggestionsStore: memStore(),
  crecStore: memStore(),
  stances: async () => stances, formalPids: async () => ['a'], floorTotals: async () => null,
  discoveryBudget: async () => null, ...over,
});

const C = await imp('netlify/lib/admin-dashboard-cache.mjs');
const sug = await imp('netlify/lib/raw-ingest-suggestions.mjs');
const req = new Request('https://politidex.fyi/api/admin/system-summary');
const cacheStore = () => {
  const s = memStore();
  return s;
};

assert.equal(C.dashboardScope(req), 'production');
assert.equal(C.dashboardScope(new Request('https://deploy-preview-1--politidex-org.netlify.app/api')), 'deploy-preview-1--politidex-org.netlify.app');

{
  const store = cacheStore();
  let clock = Date.now(), loads = 0, refreshes = 0;
  const notes = [];
  const cache = C.makeDashboardCache({ req, scope: 'production', store, notes, now: () => clock, refresh: async () => { refreshes++; return true; } });
  const load = async () => ({ n: ++loads });
  assert.deepEqual(await cache.read('summary', 'stated positions', load), { n: 1 });
  assert.deepEqual(await cache.read('summary', 'stated positions', load), { n: 1 });
  assert.equal(loads, 1, 'a fresh cached count avoids the database');
  clock += C.ADMIN_CACHE_FRESH_MS + 1;
  assert.deepEqual(await cache.read('summary', 'stated positions', load), { n: 1 });
  await cache.flush();
  assert.equal(refreshes, 1, 'a stale count is served and refreshed in the background');
  await C.writeDashboardCache(store, 'production', 'stated positions', { n: 3 }, clock);
  assert.deepEqual(await cache.read('summary', 'stated positions', load), { n: 3 });
}

{
  const store = cacheStore();
  let release;
  let refreshes = 0;
  const cache = C.makeDashboardCache({ req, scope: 'production', store, refresh: async () => { refreshes++; return true; } });
  const slow = new Promise((r) => { release = r; });
  await assert.rejects(cache.read('summary', 'formal voting record', () => slow, { timeoutMs: 30 }), /timed out/);
  assert.equal(refreshes, 1, 'a timed-out cold read starts a background refresh');
  release(['a']);
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual((await C.readDashboardCache(store, 'production', 'formal voting record')).value, ['a'], 'a late result is still saved');
  const partial = await cache.read('votes', 'vote actions', async () => ({ publishPending: true }));
  assert.equal(partial.publishPending, true);
  assert.equal(await C.readDashboardCache(store, 'production', 'vote actions'), null, 'incomplete publish counts are not cached');
}

{
  const snapshots = memStore({ [S.SYSTEM_SUMMARY_SNAPSHOT_KEY]: { samples: [{ at: NOW.toISOString(), locker_politicians: 1, stance_politicians: 1 }] } });
  let writes = 0;
  const res = await api.handle(new Request('https://politidex.fyi/api/admin/system-summary', { headers: { authorization: 'Bearer ' + token() } }), deps({
    sourceTimeoutMs: 40,
    engineJobs: async () => null,
    switchEnv: {},
    rotationStore: snapshots,
    suggestionsStore: memStore(),
    formalPids: () => new Promise(() => {}),
    snapshots: () => new Promise(() => {}),
    writeSnapshots: async () => { writes++; },
  }));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.stances, 'other sources still produce a summary');
  assert.ok(body.notes.some((n) => /formal voting record unavailable.*timed out/.test(n)), JSON.stringify(body.notes));
  assert.equal(writes, 0, 'a timed-out history read does not overwrite the history');
}

{
  const store = cacheStore();
  const original = globalThis.fetch;
  let sent;
  globalThis.fetch = async (url, init) => { sent = { url: String(url), body: JSON.parse(init.body) }; return new Response(null, { status: 202 }); };
  try {
    assert.equal(await C.requestDashboardRefresh(req, 'production', 'summary', store), true);
    assert.equal(sent.url, 'https://politidex.fyi/.netlify/functions/admin-dashboard-refresh-background');
    assert.equal(await C.claimDashboardRefresh(store, 'production', 'summary', 'wrong'), false);
    assert.equal(await C.claimDashboardRefresh(store, 'production', 'summary', sent.body.ticket), true);
    assert.equal(await C.claimDashboardRefresh(store, 'production', 'summary', sent.body.ticket), false, 'ticket is single-use');
    await C.finishDashboardRefresh(store, 'production', 'summary', sent.body.ticket);
  } finally { globalThis.fetch = original; }
}

{
  const bad = { ok: false, url: 'https://dead.example/x', error: 'HTTP 404', error_class: 'http_404' };
  const skip = { ok: false, url: 'https://dead.example/y', host_skipped: true, error_class: 'host_skipped', error: 'host skipped — dead.example failed (timeout) earlier in this run' };
  let doc = null;
  for (let i = 0; i < 4; i++) doc = sug.foldRun(doc, { report: { results: [bad, skip] } }).doc;
  assert.deepEqual(sug.visibleEntries(doc).filter((e) => e.type === 'fail').map((e) => e.details.url), ['https://dead.example/x']);
  assert.equal(doc.entries[0].details.consecutive_failures, 4, 'an existing failure shows its current streak');
  doc.entries.push({ ts: NOW.toISOString(), type: 'fail', details: { url: 'https://old.example/z', last_error: 'HTTP 403' } });
  assert.equal(sug.visibleEntries(doc).filter((e) => e.type === 'fail').length, 1, 'a previously recovered source is hidden');
  doc = sug.foldRun(doc, { report: { results: [{ ok: true, url: bad.url }] } }).doc;
  assert.equal(doc.entries.filter((e) => e.type === 'fail').filter((e) => e.details.url === bad.url).length, 0, 'a successful pull clears the failure');

  let outage = null;
  const results = ['a', 'b', 'c', 'd'].map((h) => ({ ok: false, url: 'https://' + h + '.example/', error: 'timeout', error_class: 'timeout' }));
  for (let i = 0; i < 3; i++) outage = sug.foldRun(outage, { report: { results } }).doc;
  assert.equal(Object.keys(outage.fails).length, 0, 'a run-side outage does not penalize sources');
}
console.log('✓ admin dashboard cache, partial timeouts and suggestion failures');
