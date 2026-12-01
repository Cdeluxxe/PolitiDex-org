#!/usr/bin/env node
// test-raw-ingest-campaign-pages.mjs — the discovered campaign pages lane
// (netlify/lib/raw-ingest-campaign-pages.mjs, wired into raw-ingest-cron.mts).
// Asserts: candidates come from the campaign-pages file (own-site pages only,
// one per politician + topic, topic-named page first); pairs already ingested
// (ledger or raw store) are skipped and counted; people with no prior ingest
// record go first; the lane stays inside the per-run cap; the hardcoded
// SOURCES are still pulled; pages are stored raw and scored log-only (no
// Locker writes, ground-truth file untouched); the summary line is logged; the
// scheduled entry point turns the lane on.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cp = await import(pathToFileURL(path.join(root, 'netlify/lib/raw-ingest-campaign-pages.mjs')).href);
const core = await import(pathToFileURL(path.join(root, 'netlify/lib/raw-ingest-core.mjs')).href);
const fn = await import(pathToFileURL(path.join(root, 'netlify/functions/raw-ingest-cron.mts')).href);
const gtPath = path.join(root, 'db/stance-ground-truth-talarico-cost-of-living.json');
const gtHash = () => createHash('sha256').update(readFileSync(gtPath)).digest('hex');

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
const PAGE = '<html><head><title>Issues</title></head><body><h1>Lowering costs</h1><p>I will fight to lower the cost of living for working families and cut prescription drug prices.</p>' + '<p>Filler text about the campaign. </p>'.repeat(10) + '</body></html>';
const fetches = [];
const fakeFetch = async (url) => { fetches.push(url); return { ok: true, status: 200, url, headers: new Map([['content-type', 'text/html']]), text: async () => PAGE, clone() { return this; } }; };
const NOW = () => new Date('2026-12-01T12:00:00.000Z');
const page = (url, kind = 'campaign_site') => ({ url, source_class: 'own_site', source_type: "campaign site (the politician's own)", source_tier: 1, kind });
const DOC = { politicians: {
  alice_a: { name: 'Alice A', urls: [page('https://alicea.com/'), page('https://alicea.com/issues/', 'issues_page'), page('https://alicea.com/issues/health-care/', 'issues_page')] },
  bob_b: { name: 'Bob B', urls: [page('https://bobb.com/'), { url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCx', source_class: 'youtube' }] },
  carol_c: { name: 'Carol C', urls: [page('https://carolc.com/')] },
  dave_d: { name: 'Dave D', urls: [{ url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCy', source_class: 'youtube' }] },
} };

console.log('campaign pages lane — candidates');
await t('the committed campaign-pages file yields own-site candidates on both topics', () => {
  const c = cp.campaignPageCandidates();
  assert.ok(c.length > 100, `only ${c.length}`);
  assert.deepEqual([...new Set(c.map((x) => x.topic))].sort(), ['cost_living', 'healthcare_costs']);
  for (const x of c) { assert.ok(x.campaign_page); assert.match(x.source_id, /^cp-/); assert.match(x.url, /^https?:\/\//); }
});
await t('one page per politician + topic; topic-named page, then issues page; channels ignored', () => {
  const c = cp.campaignPageCandidates(DOC);
  assert.equal(c.filter((x) => x.politician_id === 'dave_d').length, 0);
  assert.equal(c.find((x) => x.politician_id === 'alice_a' && x.topic === 'healthcare_costs').url, 'https://alicea.com/issues/health-care/');
  assert.equal(c.find((x) => x.politician_id === 'alice_a' && x.topic === 'cost_living').url, 'https://alicea.com/issues/');
  assert.equal(c.find((x) => x.politician_id === 'bob_b' && x.topic === 'cost_living').url, 'https://bobb.com/');
});

console.log('campaign pages lane — selection');
await t('already-ingested pairs (ledger or raw store) are skipped and counted; no-prior people first', async () => {
  const raw = fakeStore();
  await raw.setJSON('carol_c/cost_living/cp-carolc-com/2026-11-01T00-00-00-000Z.json', {});
  const ledger = cp.normaliseLedger({ pids: { bob_b: { topics: { cost_living: { url: 'https://bobb.com/', at: '2026-11-30T00:00:00Z' } } } } });
  const sel = await cp.selectCampaignPages({ doc: DOC, ledger, rawStore: raw, slots: 10, now: NOW, log: () => {} });
  assert.equal(sel.tally.skipped_ledger, 1);
  assert.equal(sel.tally.skipped_raw_store, 1);
  assert.equal(sel.tally.skipped_ingested, 2);
  assert.deepEqual(sel.picks.map((p) => `${p.politician_id}|${p.topic}`), ['alice_a|cost_living', 'alice_a|healthcare_costs', 'bob_b|healthcare_costs', 'carol_c|healthcare_costs']);
  assert.ok(sel.picks[0].no_prior_record && !sel.picks.find((p) => p.politician_id === 'bob_b').no_prior_record);
});
await t('slots bound distinct URLs; the rest wait; crawler URLs are never taken', async () => {
  const sel = await cp.selectCampaignPages({ doc: DOC, slots: 2, now: NOW, log: () => {}, exclude: ['https://alicea.com/issues'] });
  assert.equal(sel.urls, 2);
  assert.equal(sel.tally.skipped_crawler, 1);
  assert.ok(sel.pending > 0);
  assert.ok(!sel.picks.some((p) => p.url === 'https://alicea.com/issues/'));
});

console.log('campaign pages lane — cron run');
await t('scheduled run: lane pulls inside the cap, keeps SOURCES, logs only, ledger saved', async () => {
  fetches.length = 0;
  const before = gtHash();
  const store = fakeStore(), lockerStore = fakeStore(), rotationStore = fakeStore(), suggestionsStore = fakeStore();
  const max = 12;
  const { value: res, lines } = await quiet(() => fn.run({
    fetch: fakeFetch, store, lockerStore, rotationStore, now: NOW,
    sources: core.SOURCES, discover: { max, patterns: [] },
    campaignPages: { doc: DOC },
  }));
  const report = await res.json();
  const cpUrls = new Set(report.campaign_pages.results.map((r) => r.url));
  assert.ok(report.campaign_pages.added_urls > 0, 'no URLs added');
  assert.ok(report.results.length + cpUrls.size <= max, `over the cap: ${report.results.length} + ${cpUrls.size}`);
  for (const s of core.SOURCES) assert.ok(fetches.includes(s.url), `hardcoded source not pulled: ${s.url}`);
  const cpKeys = [...store.data.keys()].filter((k) => k.split('/')[2]?.startsWith('cp-'));
  assert.ok(cpKeys.length >= report.campaign_pages.pairs, 'raw records missing');
  assert.ok(![...lockerStore.data.values()].some((v) => String(v?.source_id || v?.raw?.source_id || '').startsWith('cp-')), 'lane wrote to the Locker');
  assert.ok(lines.some((l) => /^campaign-pages: \d+ newly discovered URL\(s\) added to this run .* skipped — already ingested/.test(l)), 'summary line missing');
  assert.ok(lines.some((l) => /^campaign-pages: CANDIDATE .* log-only, not written/.test(l)), 'candidate not logged');
  const saved = rotationStore.data.get(cp.CAMPAIGN_PAGES_LEDGER_KEY);
  assert.ok(saved?.pids?.alice_a?.topics?.cost_living, 'ledger not saved');
  assert.equal(gtHash(), before, 'ground-truth file changed');
  void suggestionsStore;
});
await t('rotation run: lane slots are reserved out of the cap', async () => {
  const store = fakeStore(), lockerStore = fakeStore(), rotationStore = fakeStore();
  const max = 10;
  const { value: res, lines } = await quiet(() => fn.run({
    fetch: fakeFetch, store, lockerStore, rotationStore, now: NOW,
    discover: true, rotate: { max, counts: {} }, hostHealth: { hosts: {} },
    campaignPages: { doc: DOC, perRun: 3 },
  }));
  const report = await res.json();
  const cpUrls = new Set(report.campaign_pages.results.map((r) => r.url));
  assert.equal(report.campaign_pages.reserved_slots, 3);
  assert.ok(cpUrls.size >= 3, `lane pulled ${cpUrls.size}`);
  assert.ok(report.results.length + cpUrls.size <= max, `over the cap: ${report.results.length} + ${cpUrls.size}`);
  assert.ok(lines.some((l) => /^campaign-pages: \d+ newly discovered URL/.test(l)));
});
await t('a second run skips what the first ingested', async () => {
  const ledger = cp.normaliseLedger(null);
  const raw = fakeStore();
  await quiet(async () => {
    const s1 = await cp.selectCampaignPages({ doc: DOC, ledger, rawStore: raw, slots: 10, now: NOW, log: () => {} });
    await cp.runCampaignPages({ picks: s1.picks, ledger, fetch: fakeFetch, store: raw, now: NOW, log: () => {} });
  });
  const s2 = await cp.selectCampaignPages({ doc: DOC, ledger, rawStore: raw, slots: 10, now: NOW, log: () => {} });
  assert.equal(s2.picks.length, 0);
  assert.equal(s2.tally.skipped_ingested, s2.tally.candidates);
});
await t('the scheduled entry point turns the lane on', () => {
  const src = readFileSync(path.join(root, 'netlify/functions/raw-ingest-cron.mts'), 'utf8');
  assert.match(src, /campaignPages: true/);
});

if (failures) { console.error(`\n${failures} failure(s)`); process.exit(1); }
console.log('\nall campaign pages lane tests passed');
