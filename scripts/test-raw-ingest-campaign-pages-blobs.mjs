#!/usr/bin/env node
// test-raw-ingest-campaign-pages-blobs.mjs — the campaign-pages lane reads its
// list of pages from the discovery Blobs at run time
// (loadCampaignPagesDoc / useCampaignPagesDoc in raw-ingest-campaign-pages.mjs,
// wired into raw-ingest-cron.mts through `discoveryStore`).
// Asserts: the store / key are the ones the discovery job writes; with pages in
// Blobs the lane uses them (a Blobs entry replaces the deploy-time one, a new
// person is picked up with no deploy); a missing, empty, garbage or throwing
// store falls back to the deploy-time file; the per-run cap and the ledger still
// apply; the discovery-match ownership rule sees the same list; the scheduled
// entry point builds the discovery store.
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cp = await import(pathToFileURL(path.join(root, 'netlify/lib/raw-ingest-campaign-pages.mjs')).href);
const own = await import(pathToFileURL(path.join(root, 'netlify/lib/page-ownership.mjs')).href);
const fn = await import(pathToFileURL(path.join(root, 'netlify/functions/raw-ingest-cron.mts')).href);
const FILE = JSON.parse(readFileSync(path.join(root, 'db/raw-ingest-discovered-2026-11.json'), 'utf8'));

let failures = 0;
const t = async (name, f) => {
  try { await f(); console.log('  ✓', name); }
  catch (e) { failures++; console.error('  ✗', name, '\n    ', e.message); }
};
const quiet = async (f) => {
  const orig = console.log; const lines = [];
  console.log = (...a) => lines.push(a.join(' '));
  try { return { value: await f(), lines }; } finally { console.log = orig; }
};
const fakeStore = () => {
  const data = new Map();
  return {
    data,
    async setJSON(k, v) { data.set(k, JSON.parse(JSON.stringify(v))); },
    async get(k) { return data.get(k) ?? null; },
    async list({ prefix = '' } = {}) { return { blobs: [...data.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) }; },
  };
};
const discoveryStoreWith = (doc) => { const s = fakeStore(); if (doc !== undefined) s.data.set(cp.DISCOVERY_RESULTS_KEY, doc); return s; };
const throwingStore = { async get() { throw new Error('blobs down'); } };
const PAGE = '<html><head><title>Issues</title></head><body><h1>Lowering costs</h1><p>I will fight to lower the cost of living for working families and cut prescription drug prices.</p>' + '<p>Filler text about the campaign. </p>'.repeat(10) + '</body></html>';
const fetches = [];
const fakeFetch = async (url) => { fetches.push(url); return { ok: true, status: 200, url, headers: new Map([['content-type', 'text/html']]), text: async () => PAGE, clone() { return this; } }; };
const NOW = () => new Date('2026-12-01T12:00:00.000Z');
const page = (url, kind = 'campaign_site', source_type = "campaign site (the politician's own)") => ({ url, source_class: 'own_site', source_type, source_tier: 1, kind });
const entry = (name, urls) => ({ name, urls, discovered_on: '2026-12-01' });
const results = (politicians) => ({ version: 1, updated_at: '2026-12-01T06:00:00.000Z', politicians, attempted: {}, fec_summary: {}, runs: [] });

// A person already in the deploy-time file (with an own-site page), for the override and fallback.
const [FILE_PID, FILE_ENTRY] = Object.entries(FILE.politicians).find(([, p]) => (p.urls || []).some((u) => u.source_class === 'own_site'));
const FILE_URL = FILE_ENTRY.urls.find((u) => u.source_class === 'own_site').url;
const NEW_PID = 'zz_blobs_only_newperson';
const NEW_URL = 'https://qx-site.example/issues/';

console.log('campaign pages lane — list from the discovery Blobs');
await t('store and key are the ones the discovery job writes', async () => {
  const RUN = await import(pathToFileURL(path.join(root, 'netlify/lib/campaign-site-discovery-run.mjs')).href);
  assert.equal(cp.DISCOVERY_RESULTS_STORE, RUN.RESULTS_STORE);
  assert.equal(cp.DISCOVERY_RESULTS_KEY, RUN.RESULTS_KEY);
});
await t('pages in Blobs are used: a new person is added, a Blobs entry replaces the deploy-time one', async () => {
  const lines = [];
  const r = await cp.loadCampaignPagesDoc(discoveryStoreWith(results({
    [NEW_PID]: entry('New Person', [page(NEW_URL, 'issues_page')]),
    [FILE_PID]: entry('Override', [page('https://override-site.example/')]),
  })), { log: (l) => lines.push(l) });
  assert.equal(r.source, 'blobs');
  assert.equal(r.blob_politicians, 2);
  assert.equal(r.added, 1);
  const c = cp.campaignPageCandidates(r.doc);
  assert.ok(c.some((x) => x.politician_id === NEW_PID && x.url === NEW_URL), 'new Blobs person missing');
  assert.deepEqual([...new Set(c.filter((x) => x.politician_id === FILE_PID).map((x) => x.url))], ['https://override-site.example/']);
  // Everyone else in the deploy-time file is still there.
  const others = Object.keys(FILE.politicians).filter((k) => k !== FILE_PID);
  for (const k of others) assert.ok(r.doc.politicians[k], `dropped ${k}`);
  assert.ok(lines.some((l) => /^campaign-pages: list — discovery Blobs \(2 politician/.test(l)), 'list line missing');
});
for (const [label, store] of [
  ['no store', null],
  ['missing key', discoveryStoreWith(undefined)],
  ['empty list', discoveryStoreWith(results({}))],
  ['only people without pages', discoveryStoreWith(results({ x_y: { urls: [] } }))],
  ['garbage document', discoveryStoreWith('not json')],
  ['a store that throws', throwingStore],
]) {
  await t(`falls back to the deploy-time file: ${label}`, async () => {
    const lines = [];
    const r = await cp.loadCampaignPagesDoc(store, { log: (l) => lines.push(l) });
    assert.equal(r.source, 'deploy_file');
    assert.deepEqual(r.doc, FILE);
    assert.ok(lines.some((l) => /^campaign-pages: list — deploy-time campaign-pages file/.test(l)));
  });
}

console.log('campaign pages lane — cron run');
const runOnce = (o) => quiet(async () => (await fn.run({
  fetch: fakeFetch, now: NOW, sources: [], discover: { max: 4, patterns: [] }, campaignPages: true, ...o,
})).json());
await t('a page found since the deploy is pulled on the next run (no deploy)', async () => {
  fetches.length = 0;
  const store = fakeStore(), rotationStore = fakeStore();
  const { value: report, lines } = await runOnce({ store, rotationStore, scope: [NEW_PID],
    discoveryStore: discoveryStoreWith(results({ [NEW_PID]: entry('New Person', [page(NEW_URL, 'issues_page')]) })) });
  assert.ok(report.campaign_pages.results.some((r) => r.url === NEW_URL), 'Blobs page not pulled');
  assert.ok(fetches.includes(NEW_URL));
  assert.ok(lines.some((l) => /^campaign-pages: list — discovery Blobs/.test(l)));
  assert.ok(rotationStore.data.get(cp.CAMPAIGN_PAGES_LEDGER_KEY)?.pids?.[NEW_PID], 'ledger not saved');
});
await t('the ledger still applies: the next run skips the pairs already pulled', async () => {
  const store = fakeStore(), rotationStore = fakeStore();
  const discoveryStore = discoveryStoreWith(results({ [NEW_PID]: entry('New Person', [page(NEW_URL, 'issues_page')]) }));
  await runOnce({ store, rotationStore, scope: [NEW_PID], discoveryStore });
  fetches.length = 0;
  const { value: report } = await runOnce({ store, rotationStore, scope: [NEW_PID], discoveryStore });
  assert.equal(report.campaign_pages?.results?.length ?? 0, 0, 'pulled again');
  assert.ok(!fetches.includes(NEW_URL));
});
await t('an unreadable Blobs list falls back to the deploy-time file in the run', async () => {
  fetches.length = 0;
  const { value: report, lines } = await runOnce({ store: fakeStore(), rotationStore: fakeStore(), scope: [FILE_PID], discoveryStore: throwingStore });
  assert.ok(report.campaign_pages.results.some((r) => r.url === FILE_URL || r.politician_id === FILE_PID), 'deploy-time page not used');
  assert.ok(lines.some((l) => /^campaign-pages: list — deploy-time campaign-pages file \(discovery Blobs unreadable/.test(l)));
});
await t('a Blobs entry replaces the deploy-time page in the run', async () => {
  fetches.length = 0;
  const url = 'https://override-site.example/issues/';
  const { value: report } = await runOnce({ store: fakeStore(), rotationStore: fakeStore(), scope: [FILE_PID],
    discoveryStore: discoveryStoreWith(results({ [FILE_PID]: entry('Override', [page(url, 'issues_page')]) })) });
  const urls = new Set(report.campaign_pages.results.map((r) => r.url));
  assert.deepEqual([...urls], [url]);
});
await t('the per-run cap holds: at most 6 reserved slots, total inside the cap', async () => {
  const many = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`zz_cap_${i}`, entry(`Cap ${i}`, [page(`https://zz-cap-${i}.example/`)])]));
  const max = 36;
  const { value: report } = await quiet(async () => (await fn.run({
    fetch: fakeFetch, now: NOW, store: fakeStore(), lockerStore: fakeStore(), rotationStore: fakeStore(),
    discover: true, rotate: { max, counts: {} }, hostHealth: { hosts: {} }, campaignPages: true,
    discoveryStore: discoveryStoreWith(results(many)),
  })).json());
  assert.equal(cp.CAMPAIGN_PAGES_PER_RUN, 6);
  assert.ok(report.campaign_pages.reserved_slots > 0 && report.campaign_pages.reserved_slots <= 6, `reserved ${report.campaign_pages.reserved_slots}`);
  const cpUrls = new Set(report.campaign_pages.results.map((r) => r.url));
  assert.ok(report.results.length + cpUrls.size <= max, `over the cap: ${report.results.length} + ${cpUrls.size}`);
});
await t('an explicit `doc` still overrides (the store is not read)', async () => {
  let read = 0;
  const { value: report } = await runOnce({ store: fakeStore(), rotationStore: fakeStore(), scope: ['solo_x'],
    campaignPages: { doc: { politicians: { solo_x: { urls: [page('https://solo-x.example/')] } } } },
    discoveryStore: { async get() { read++; return null; } } });
  assert.equal(read, 0);
  assert.ok(report.campaign_pages.results.some((r) => r.url === 'https://solo-x.example/'));
});

console.log('campaign pages lane — ownership sees the same list');
await t('a page only in Blobs is discovery-matched; the deploy-time file again after a fallback', async () => {
  const url = 'https://qx-unrelated-host.example/issues/';
  const sid = cp.campaignPageSourceId(url);
  const args = { sourceId: sid, politicianId: FILE_PID, link: url, sourceType: 'personal site' };
  await cp.useCampaignPagesDoc(throwingStore, { log: () => {} });
  assert.equal(own.pageOwnership(args).own, false, 'unrelated host should not be own under the deploy-time file');
  await cp.useCampaignPagesDoc(discoveryStoreWith(results({ [FILE_PID]: entry('Override', [page(url, 'issues_page', "personal site (the politician's own)")]) })), { log: () => {} });
  assert.ok(own.discoveryMatch({ sourceId: sid, politicianId: FILE_PID, urls: [url] }), 'no match with the Blobs list');
  assert.equal(own.pageOwnership(args).kind, 'discovery_match');
  await cp.useCampaignPagesDoc(throwingStore, { log: () => {} });
  assert.equal(own.discoveryMatch({ sourceId: sid, politicianId: FILE_PID, urls: [url] }), null);
  assert.ok(own.discoveryMatch({ sourceId: cp.campaignPageSourceId(FILE_URL), politicianId: FILE_PID, urls: [FILE_URL] }), 'deploy-time match lost');
});

console.log('campaign pages lane — scheduled entry point');
await t('production stores include the discovery results store', () => {
  const src = readFileSync(path.join(root, 'netlify/functions/raw-ingest-cron.mts'), 'utf8');
  assert.match(src, /discoveryStore: getStore\(\{ name: DISCOVERY_RESULTS_STORE/);
  assert.match(src, /campaignPages: true/);
});

if (failures) { console.error(`\n${failures} failure(s)`); process.exit(1); }
console.log('\nall passed');
