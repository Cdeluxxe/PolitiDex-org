#!/usr/bin/env node
// test-admin-campaign-pages-health.mjs — the campaign-pages lane card in the
// Engine Health block on /admin.
//   · A fixture of cron status (the run's log lines + report) boils down to the
//     list source, last-run time, result, pages pulled, Locker writes and
//     stances promoted; the card renders each of them.
//   · Blobs + pulls / idle → green; deploy-time fallback → yellow; a failed
//     run, no readable list, a lane error or a stale record → red.
//   · The real scheduled wrapper stores the summary in the suggestions doc.
//   · The API serves it only to the curator; the card sits inside the admin
//     template; the admin page is not precached by the service worker.
//   node scripts/test-admin-campaign-pages-health.mjs   (no network, no database)
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const H = await imp('netlify/lib/campaign-pages-health.mjs');
const sug = await imp('netlify/lib/raw-ingest-suggestions.mjs');
const api = await imp('netlify/functions/campaign-pages-health-admin.mts');
const auth = await imp('netlify/lib/admin-auth.mjs');
const cron = await imp('netlify/functions/raw-ingest-cron.mts');
const core = await imp('netlify/lib/raw-ingest-core.mjs');

let failures = 0, passed = 0;
const t = async (name, fn) => {
  try { await fn(); passed++; console.log('  ✓', name); }
  catch (e) { failures++; console.error('  ✗', name, '\n    ', e.message); }
};
const quiet = async (fn) => {
  const orig = console.log; const lines = [];
  console.log = (...a) => lines.push(a.join(' '));
  try { return { value: await fn(), lines }; } finally { console.log = orig; }
};
const memStore = () => {
  const data = new Map();
  return { data,
    async get(k) { return data.has(k) ? JSON.parse(JSON.stringify(data.get(k))) : null; },
    async setJSON(k, v) { data.set(k, JSON.parse(JSON.stringify(v))); } };
};

// The browser card, loaded the way the admin page loads it (classic script).
const sandbox = { window: {}, console };
vm.runInNewContext(readFileSync(path.join(root, 'admin-campaign-pages-health.js'), 'utf8'), sandbox);
const card = sandbox.window.pdxCampaignPagesHealth;

const NOW = new Date('2026-12-01T19:00:00.000Z');
const BLOBS_LINE = 'campaign-pages: list — discovery Blobs (7 politician(s) from Blobs, 3 not in the deploy-time file; results updated 2026-12-01T18:00:00.000Z)';
const FILE_LINE = 'campaign-pages: list — deploy-time campaign-pages file (discovery Blobs list missing)';
const okReport = {
  ok: true,
  results: [{ ok: true, url: 'https://a.example/x' }],
  campaign_pages: { pairs: 3, pending: 2, locker_writes: 2, results: [
    { ok: true, politician_id: 'jane_doe', topic: 'cost_living', key: 'k1', locker_writes: [{}, {}] },
    { ok: true, politician_id: 'john_roe', topic: 'healthcare_costs', key: 'k2', locker_writes: [] },
    { ok: false, politician_id: 'sam_poe', topic: 'cost_living', error: 'HTTP 404' },
  ] },
  locker_writes: [
    { key: 'l1', politician_id: 'jane_doe', topic: 'cost_living', lane: 'campaign_pages' },
    { key: 'l2', politician_id: 'jane_doe', topic: 'healthcare_costs', lane: 'campaign_pages' },
    { key: 'l3', politician_id: 'other_one', topic: 'immigration' },
  ],
  stated_positions: { checked: 4, deferred: 0, moved: [
    { politician_id: 'jane_doe', promoted: [{ issue_key: 'cost_living' }], withdrawn: [] },
    { politician_id: 'other_one', promoted: [{ issue_key: 'immigration' }, { issue_key: 'x' }], withdrawn: [] },
  ] },
};

await t('a fixture of cron status → list source, last run, result, pulls, Locker writes, promoted stances', () => {
  const s = H.campaignPagesRunStatus({ lines: ['raw-ingest: job start — x', BLOBS_LINE], report: okReport, now: NOW });
  assert.equal(s.at, NOW.toISOString());
  assert.equal(s.result, 'ok');
  assert.equal(s.list_source, 'blobs');
  assert.equal(s.blob_politicians, 7);
  assert.equal(s.blob_only_politicians, 3);
  assert.equal(s.pages_pulled, 2);
  assert.equal(s.pages_failed, 1);
  assert.equal(s.locker_writes, 2);
  assert.equal(s.stances_promoted, 1, 'only the lane\'s politicians count');
  assert.equal(s.recompute_triggered, true);
  assert.equal(s.pending, 2);
});

await t('run result mirrors the HTTP split: ok / partial / failed', () => {
  assert.equal(H.campaignPagesRunStatus({ report: { ok: false, results: [{ ok: true }, { ok: false }] } }).result, 'partial');
  assert.equal(H.campaignPagesRunStatus({ report: { ok: false, results: [{ ok: false }] } }).result, 'failed');
  assert.equal(H.campaignPagesRunStatus({ report: null }).result, 'failed');
});

await t('green: Blobs used with pulls, or idle-but-healthy', () => {
  const runs = [H.campaignPagesRunStatus({ lines: [BLOBS_LINE], report: okReport, now: NOW })];
  assert.equal(H.campaignPagesHealth(runs, { now: NOW }).tone, 'green');
  const idle = [H.campaignPagesRunStatus({ lines: [BLOBS_LINE], report: { ok: true, results: [], campaign_pages: { pairs: 0, results: [], locker_writes: 0, pending: 0 } }, now: NOW })];
  const h = H.campaignPagesHealth(idle, { now: NOW });
  assert.deepEqual([h.tone, h.label], ['green', 'Idle · healthy']);
});

await t('yellow: fell back to the deploy-time file', () => {
  const runs = [H.campaignPagesRunStatus({ lines: [FILE_LINE], report: okReport, now: NOW })];
  const h = H.campaignPagesHealth(runs, { now: NOW });
  assert.equal(h.tone, 'yellow');
  assert.match(h.reasons[0], /discovery Blobs list missing/);
  assert.equal(runs[0].list_source, 'deploy_file');
  assert.equal(runs[0].blob_politicians, 0);
});

await t('red: failed run, no readable list, lane error, stale record, nothing recorded', () => {
  const failed = H.campaignPagesRunStatus({ lines: [BLOBS_LINE], report: { ok: false, results: [{ ok: false }] }, now: NOW });
  assert.deepEqual([H.campaignPagesHealth([failed], { now: NOW }).tone, H.campaignPagesHealth([failed], { now: NOW }).label], ['red', 'Run failed']);
  const noList = H.campaignPagesRunStatus({ lines: [], report: okReport, now: NOW });
  assert.deepEqual([H.campaignPagesHealth([noList], { now: NOW }).tone, H.campaignPagesHealth([noList], { now: NOW }).label], ['red', 'No list readable']);
  const laneErr = H.campaignPagesRunStatus({ lines: [BLOBS_LINE, 'campaign-pages: selection failed — boom; the lane is skipped this run'], report: okReport, now: NOW });
  assert.equal(H.campaignPagesHealth([laneErr], { now: NOW }).tone, 'red');
  const old = H.campaignPagesRunStatus({ lines: [BLOBS_LINE], report: okReport, now: new Date(NOW.getTime() - 2 * 3600_000) });
  assert.equal(H.campaignPagesHealth([old], { now: NOW }).tone, 'red');
  assert.equal(H.campaignPagesHealth([], { now: NOW }).tone, 'red');
});

await t('the card renders list source, last run time, pull count and Locker write count', () => {
  const runs = [H.campaignPagesRunStatus({ lines: [BLOBS_LINE], report: okReport, now: NOW })];
  const html = card.render({ health: H.campaignPagesHealth(runs, { now: NOW }), runs, logs_url: H.RAW_INGEST_LOGS_URL }, NOW.getTime());
  const cell = (k) => (html.match(new RegExp(`data-cp="${k}">([\\s\\S]*?)</div></div>`)) || [])[1] || '';
  assert.match(html, /data-cp="indicator" data-tone="green"/);
  assert.match(cell('list-source'), /Discovery Blobs · 7 politician\(s\) from Blobs/);
  assert.match(cell('last-run'), new RegExp(`datetime="${NOW.toISOString()}"`));
  assert.match(cell('last-run'), /just now/);
  assert.match(cell('last-run'), />ok</);
  assert.match(cell('pages-pulled'), /^<div[^>]*>[^<]*<\/div><div[^>]*>2 /);
  assert.match(cell('locker-writes'), />2$/);
  assert.match(cell('stances'), /1 promoted/);
  assert.ok(html.includes(H.RAW_INGEST_LOGS_URL), 'links to the raw function logs');
});

await t('the card shows the yellow / red indicator for fallback and failure', () => {
  const fb = [H.campaignPagesRunStatus({ lines: [FILE_LINE], report: okReport, now: NOW })];
  const y = card.render({ health: H.campaignPagesHealth(fb, { now: NOW }), runs: fb }, NOW.getTime());
  assert.match(y, /data-tone="yellow"/);
  assert.match(y, /Deploy-time file \(fallback\)/);
  const bad = [H.campaignPagesRunStatus({ lines: [], report: { ok: false, results: [] }, now: NOW })];
  const r = card.render({ health: H.campaignPagesHealth(bad, { now: NOW }), runs: bad }, NOW.getTime());
  assert.match(r, /data-tone="red"/);
  assert.match(r, />failed</);
  assert.match(card.render({}, NOW.getTime()), /data-tone="red"/);
  assert.ok(!card.render({ health: { tone: 'green', label: '<b>x</b>', reasons: [] }, runs: [] }).includes('<b>x</b>'), 'escapes');
});

await t('the suggestions doc keeps the last few run summaries, newest first', () => {
  let doc = null;
  for (let i = 0; i < H.CAMPAIGN_PAGES_RUNS_KEPT + 3; i++) doc = sug.foldRun(doc, { lines: [BLOBS_LINE], report: okReport, now: new Date(NOW.getTime() + i * 60_000) }).doc;
  assert.equal(doc.campaign_pages_runs.length, H.CAMPAIGN_PAGES_RUNS_KEPT);
  assert.ok(doc.campaign_pages_runs[0].at > doc.campaign_pages_runs[1].at);
  assert.deepEqual(sug.normaliseDoc(JSON.parse(JSON.stringify(doc))).campaign_pages_runs, doc.campaign_pages_runs, 'survives a save / reload');
  assert.deepEqual(sug.normaliseDoc({ entries: [] }).campaign_pages_runs, [], 'an older doc starts empty');
});

await t('a real scheduled run stores its lane summary (no discovery store → deploy-time fallback)', async () => {
  const st = memStore();
  const CORNYN_URL = 'https://www.cornyn.senate.gov/issues/health-care/';
  const fetch = async (url) => ({ ok: true, status: 200, url, headers: new Map([['content-type', 'text/html']]), text: async () => '<html><body><p>I will lower prescription drug costs.</p></body></html>' });
  const { value: res } = await quiet(() => cron.scheduled({
    fetch, store: memStore(), lockerStore: memStore(), rotationStore: memStore(), suggestionsStore: st, now: () => NOW,
    rotate: false, discover: false, sources: core.SOURCES.filter((s) => s.url === CORNYN_URL), scope: [],
  }));
  assert.equal(res.status, 200);
  const runs = st.data.get(sug.SUGGESTIONS_KEY).campaign_pages_runs;
  assert.equal(runs.length, 1);
  assert.deepEqual([runs[0].result, runs[0].list_source, runs[0].lane_ran], ['ok', 'deploy_file', true]);
  assert.equal(H.campaignPagesHealth(runs, { now: NOW }).tone, 'yellow');
});

// ── The API ──
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const KID = 'test-kid';
const authOpts = { getCerts: async () => ({ [KID]: publicKey.export({ type: 'spki', format: 'pem' }) }) };
const token = (claims = {}) => {
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const body = `${enc({ alg: 'RS256', kid: KID, typ: 'JWT' })}.${enc({ aud: auth.FIREBASE_PROJECT_ID, iss: `https://securetoken.google.com/${auth.FIREBASE_PROJECT_ID}`, sub: 'uid1', exp: now + 600, email: auth.ADMIN_EMAILS[0], ...claims })}`;
  return `${body}.${crypto.sign('RSA-SHA256', Buffer.from(body), privateKey).toString('base64url')}`;
};

await t('the API serves the runs + indicator only to the curator account', async () => {
  const store = memStore();
  store.data.set(sug.SUGGESTIONS_KEY, sug.foldRun(null, { lines: [BLOBS_LINE], report: okReport, now: NOW }).doc);
  const call = (tok) => api.handle(new Request('https://politidex.fyi/api/admin/campaign-pages-health', { headers: tok ? { authorization: `Bearer ${tok}` } : {} }), { store, auth: authOpts, now: () => NOW });
  assert.equal((await call(null)).status, 401);
  assert.equal((await call(token({ email: 'someone@example.com' }))).status, 403);
  const res = await call(token());
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const body = await res.json();
  assert.equal(body.health.tone, 'green');
  assert.equal(body.runs[0].pages_pulled, 2);
  assert.equal(body.logs_url, H.RAW_INGEST_LOGS_URL);
  const empty = await api.handle(new Request('https://x/api/admin/campaign-pages-health', { headers: { authorization: `Bearer ${token()}` } }), { store: memStore(), auth: authOpts, now: () => NOW });
  assert.equal((await empty.json()).health.tone, 'red', 'nothing recorded yet');
});

await t('the card and its script are inside the admin template; the admin page is not precached', () => {
  const html = readFileSync(path.join(root, 'admin.html'), 'utf8');
  const tpl = html.indexOf('<template id="pdx-admin-tools">'), end = html.indexOf('</template>', tpl);
  const box = html.indexOf('id="cp-health"'), src = html.indexOf('src="/admin-campaign-pages-health.js"');
  assert.ok(tpl > 0 && box > tpl && box < end && src > box && src < end);
  const sw = readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.ok(!sw.includes('admin-campaign-pages-health.js') && !/['"]\/admin(\.html)?['"]/.test(sw));
  const js = readFileSync(path.join(root, 'admin-campaign-pages-health.js'), 'utf8');
  assert.ok(js.includes("'/api/admin/campaign-pages-health'"));
});

console.log(`\n${failures ? '✗' : '✓'} admin campaign-pages health: ${passed} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
