#!/usr/bin/env node
// test-raw-ingest-campaign-pages.mjs — the discovered campaign pages lane
// (netlify/lib/raw-ingest-campaign-pages.mjs, wired into raw-ingest-cron.mts).
// Asserts: candidates come from the campaign-pages file (own-site pages only,
// one per politician + topic, topic-named page first); pairs already ingested
// (ledger or raw store) are skipped and counted; people with no prior ingest
// record go first; the lane stays inside the per-run cap; the hardcoded
// SOURCES are still pulled; pages are stored raw, scored and written to the
// Evidence Locker through the crawler's own writer (same item fields as a
// crawler page), the politician is in that run's promotion; pages stored while
// the lane was log-only are replayed once and then skipped; thresholds and
// the promotion gate are unchanged; the ground-truth file is untouched; the
// summary line is logged; the scheduled entry point turns the lane on.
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
await t('scheduled run: lane pulls inside the cap, keeps SOURCES, writes the Locker, ledger saved', async () => {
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
  const laneWrites = report.locker_writes.filter((w) => w.lane === 'campaign_pages');
  assert.ok(laneWrites.length > 0, 'lane wrote nothing to the Locker');
  for (const w of laneWrites) assert.ok(lockerStore.data.has(w.key.replace(/^evidence-locker\//, '')) || lockerStore.data.has(w.key), `Locker item missing: ${w.key}`);
  assert.equal(report.campaign_pages.locker_writes, laneWrites.length);
  assert.ok(lines.some((l) => /^campaign-pages: \d+ newly discovered URL\(s\) added to this run .* skipped — already ingested/.test(l)), 'summary line missing');
  assert.ok(lines.some((l) => /^campaign-pages: CANDIDATE .* Locker item written \((strong|weak|mention)\)/.test(l)), 'candidate write not logged');
  const saved = rotationStore.data.get(cp.CAMPAIGN_PAGES_LEDGER_KEY);
  assert.ok(saved?.pids?.alice_a?.topics?.cost_living, 'ledger not saved');
  assert.ok(saved.pids.alice_a.topics.cost_living.locker_at, 'ledger pair not marked as read through the Locker');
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
console.log('campaign pages lane — Evidence Locker + promotion');
const ONE = { politicians: { alice_a: { name: 'Alice A', urls: [page('https://alicea.com/issues/', 'issues_page')] } } };
const fakeStatedDb = () => {
  const rows = new Map(), calls = { rowsFor: [], upsert: [], withdraw: [] };
  return {
    rows, calls,
    async rowsFor(pid) { calls.rowsFor.push(pid); return [...(rows.get(pid) || [])]; },
    async upsert(pid, rec) { calls.upsert.push({ pid, issueKey: rec.issueKey, stance: rec.stance, strength: rec.strength }); const l = (rows.get(pid) || []).filter((r) => r.issueKey !== rec.issueKey); l.push({ politicianId: pid, issueKey: rec.issueKey, stance: rec.stance, status: 'active', provenance: 'pipeline' }); rows.set(pid, l); },
    async withdraw(pid, keys) { calls.withdraw.push({ pid, keys }); },
  };
};
const itemsOf = (st) => [...st.data.entries()].filter(([k]) => !k.startsWith('_')).map(([, v]) => v).filter((v) => v && v.politician_id);
await t('a campaign-pages source produces a Locker item with the same fields the main crawler writes', async () => {
  // Same page, same politician: once through the crawler (a configured
  // source), once through the lane. Every field the crawler's item carries is
  // on the lane's, with the same values apart from the source id / date fields.
  const crawlerLocker = fakeStore(), laneLocker = fakeStore();
  await quiet(() => fn.run({
    fetch: fakeFetch, store: fakeStore(), lockerStore: crawlerLocker, rotationStore: fakeStore(), now: NOW,
    sources: [{ politician_id: 'alice_a', topic: 'cost_living', url: 'https://alicea.com/issues/', source_type: "campaign site (the politician's own)", source_tier: 1, source_id: 'cp-alicea-com-issues' }],
    discover: { max: 4, patterns: [] },
  }));
  await quiet(() => fn.run({
    fetch: fakeFetch, store: fakeStore(), lockerStore: laneLocker, rotationStore: fakeStore(), now: NOW,
    sources: [], discover: { max: 4, patterns: [] }, campaignPages: { doc: ONE },
  }));
  const pick = (st) => itemsOf(st).find((v) => v.topic === 'cost_living');
  const a = pick(crawlerLocker), b = pick(laneLocker);
  assert.ok(a, 'crawler wrote no item'); assert.ok(b, 'lane wrote no item');
  assert.deepEqual(Object.keys(b).sort(), Object.keys(a).sort());
  for (const f of ['politician_id', 'topic', 'position', 'confidence', 'strength', 'source_type', 'source_tier', 'link', 'excerpt', 'attribution', 'rules_version']) {
    assert.deepEqual(b[f], a[f], `field ${f} differs`);
  }
  for (const f of ['excerpt', 'source_type', 'strength', 'link', 'attribution']) assert.ok(b[f], `lane item has no ${f}`);
});
await t('a politician with a new Locker write from the lane is in that run’s promotion', async () => {
  const statedDb = fakeStatedDb();
  const { value: res } = await quiet(() => fn.run({
    fetch: fakeFetch, store: fakeStore(), lockerStore: fakeStore(), rotationStore: fakeStore(), now: NOW,
    sources: [], discover: { max: 4, patterns: [] }, campaignPages: { doc: ONE }, statedDb,
  }));
  const report = await res.json();
  assert.ok(report.locker_writes.some((w) => w.lane === 'campaign_pages' && w.politician_id === 'alice_a'), 'no lane write');
  assert.ok(statedDb.calls.rowsFor.includes('alice_a'), 'alice_a not recomputed');
  assert.ok(report.stated_positions.checked >= 1);
  assert.ok(statedDb.calls.upsert.some((u) => u.pid === 'alice_a' && u.issueKey === 'cost_living' && u.stance === 'support'), 'strong lane item not promoted');
});
await t('without a Locker store the lane stays log-only', async () => {
  const sel = await cp.selectCampaignPages({ doc: ONE, slots: 2, now: NOW, log: () => {} });
  const lines = [];
  const r = await cp.runCampaignPages({ picks: sel.picks, ledger: sel.ledger, fetch: fakeFetch, store: fakeStore(), now: NOW, log: (l) => lines.push(l) });
  assert.ok(r.results.every((x) => !('locker_writes' in x)));
  assert.ok(lines.some((l) => /CANDIDATE .* log-only, not written/.test(l)));
  assert.ok(!sel.ledger.pids.alice_a.topics.cost_living.locker_at);
});

console.log('campaign pages lane — one-time replay');
await t('pages stored while log-only are replayed once, then skipped on later runs', async () => {
  // A ledger + raw store as the log-only lane left them: the pair is marked
  // done, its raw record is stored, nothing is in the Locker.
  const store = fakeStore(), rotationStore = fakeStore(), lockerStore = fakeStore();
  const old = cp.normaliseLedger(null);
  await quiet(async () => {
    const s0 = await cp.selectCampaignPages({ doc: ONE, ledger: old, rawStore: store, slots: 2, now: NOW, log: () => {} });
    await cp.runCampaignPages({ picks: s0.picks, ledger: old, fetch: fakeFetch, store, now: NOW, log: () => {} });
  });
  assert.equal(cp.replayPending(old).length, 2, 'fixture: two log-only pairs');
  await rotationStore.setJSON(cp.CAMPAIGN_PAGES_LEDGER_KEY, old);
  const before = gtHash();
  fetches.length = 0;
  const statedDb = fakeStatedDb();
  const go = () => quiet(async () => (await fn.run({ fetch: fakeFetch, store, lockerStore, rotationStore, now: NOW, sources: [], discover: { max: 4, patterns: [] }, campaignPages: { doc: ONE }, statedDb })).json());
  const { value: r1, lines: l1 } = await go();
  assert.equal(fetches.length, 0, 'replay fetched the network');
  assert.equal(r1.campaign_pages.replay.replayed.length, 2);
  assert.ok(r1.campaign_pages.replay.done);
  const replayWrites = r1.locker_writes.filter((w) => w.lane === 'campaign_pages_replay');
  assert.ok(replayWrites.length >= 1, 'replay wrote nothing');
  assert.ok(itemsOf(lockerStore).some((v) => v.politician_id === 'alice_a'));
  assert.ok(statedDb.calls.rowsFor.includes('alice_a'), 'replayed politician not promoted');
  assert.ok(l1.some((l) => /^campaign-pages: replay — 2 stored page\(s\) .* replay complete/.test(l)), 'replay line missing');
  const saved = rotationStore.data.get(cp.CAMPAIGN_PAGES_LEDGER_KEY);
  assert.ok(saved.replay?.done_at, 'replay marker not saved');
  assert.ok(saved.pids.alice_a.topics.cost_living.locker_at && saved.pids.alice_a.topics.healthcare_costs.locker_at);
  // Second run: the marker short-circuits the replay; the ledger skip applies.
  const reads = [];
  const origGet = store.get; store.get = async (k, o) => { reads.push(k); return origGet.call(store, k, o); };
  const { value: r2 } = await go();
  store.get = origGet;
  assert.ok(!r2.campaign_pages.replay, 'replay ran again');
  assert.equal(reads.length, 0, 'raw records read back again');
  assert.equal(r2.campaign_pages.pairs, 0);
  assert.equal(r2.campaign_pages.skipped_already_ingested, 2);
  assert.equal(r2.locker_writes.length, 0);
  assert.equal(gtHash(), before, 'ground-truth file changed');
});
await t('replay is bounded per run and a missing raw record clears the pair for a fresh pull', async () => {
  const ledger = cp.normaliseLedger({ pids: {
    p1: { topics: { cost_living: { url: 'https://p1.com/', at: '2026-11-30T00:00:00Z', key: 'p1/cost_living/cp-p1-com/x.json' } } },
    p2: { topics: { cost_living: { url: 'https://p2.com/', at: '2026-11-30T00:00:00Z', key: 'p2/cost_living/cp-p2-com/x.json' } } },
  } });
  const store = fakeStore();
  await store.setJSON('p1/cost_living/cp-p1-com/x.json', { url: 'https://p1.com/', final_url: 'https://p1.com/', politician_id: 'p1', topic: 'cost_living', source_id: 'cp-p1-com', source_type: "campaign site (the politician's own)", body: PAGE, body_chars: PAGE.length, fetched_at: '2026-11-30T00:00:00Z' });
  const seen = [];
  const writeLocker = async (c) => { seen.push(c.politician_id); return { written: false, reason: 'test' }; };
  const r1 = await cp.replayCampaignPages({ ledger, store, writeLocker, now: NOW, log: () => {}, max: 1 });
  assert.equal(r1.replayed.length, 1); assert.equal(r1.pending, 1); assert.ok(!r1.done && !ledger.replay);
  const r2 = await cp.replayCampaignPages({ ledger, store, writeLocker, now: NOW, log: () => {}, max: 1 });
  assert.equal(r2.missing, 1); assert.ok(r2.done && ledger.replay.done_at);
  assert.ok(!ledger.pids.p2.topics.cost_living, 'missing record not cleared');
  assert.ok(seen.includes('p1'));
  const r3 = await cp.replayCampaignPages({ ledger, store, writeLocker, now: NOW, log: () => {} });
  assert.ok(r3.already_done);
});
await t('an unreadable ledger never marks the replay done', async () => {
  const bad = { async get() { throw new Error('boom'); } };
  const ledger = await cp.readCampaignPagesLedger(bad, () => {});
  const r = await cp.replayCampaignPages({ ledger, store: fakeStore(), writeLocker: async () => ({ written: false }), now: NOW, log: () => {} });
  assert.ok(!r.done && !ledger.replay);
  const st = fakeStore();
  await cp.saveCampaignPagesLedger(st, ledger, { now: NOW, log: () => {} });
  assert.ok(!('unreadable' in st.data.get(cp.CAMPAIGN_PAGES_LEDGER_KEY)));
});

console.log('campaign pages lane — sort performance');
await t('no-prior people still go first, and the comparator order is unchanged', async () => {
  const doc = { politicians: {
    zed_z: { name: 'Zed', urls: [page('https://zed.test/')], first_person: [{ url: 'https://zed.test/press', source_type: 'press release', first_person_kind: 'press_release' }] },
    amy_a: { name: 'Amy', urls: [page('https://amy.test/')], first_person: [{ url: 'https://amy.test/press', source_type: 'press release', first_person_kind: 'press_release' }] },
    bob_b: { name: 'Bob', urls: [page('https://bob.test/')] },
    cathy_c: { name: 'Cathy', urls: [page('https://cathy.test/')] },
  } };
  const counts = { 'bob_b|cost_living': { strong: 1, weak: 0, mention: 0 } };
  const ledger = cp.normaliseLedger({ pids: { cathy_c: { topics: { cost_living: { url: 'https://cathy.test/', at: '2026-11-30T00:00:00Z' } }, raw_topics: [] } } });
  const sel = await cp.selectCampaignPages({ doc, counts, ledger, slots: 50, now: NOW, log: () => {} });
  const noPriorOf = (pid) => pid === 'amy_a' || pid === 'zed_z';
  const expected = cp.campaignPageCandidates(doc).filter((c) => !(c.politician_id === 'cathy_c' && c.topic === 'cost_living' && !c.first_person))
    .sort((a, b) => (noPriorOf(b.politician_id) - noPriorOf(a.politician_id)) || a.politician_id.localeCompare(b.politician_id) || (!!a.first_person - !!b.first_person) || cp.CAMPAIGN_PAGES_TOPICS.indexOf(a.topic) - cp.CAMPAIGN_PAGES_TOPICS.indexOf(b.topic));
  // Distinct URLs in that order (two topics on one URL share a slot / one pick group).
  assert.deepEqual(sel.picks.map((p) => [p.politician_id, p.topic, !!p.first_person, !!p.no_prior_record]),
    expected.map((c) => [c.politician_id, c.topic, !!c.first_person, noPriorOf(c.politician_id)]),
    'picks stay in no-prior first, then id, then campaign page before first-person, then topic order');
  assert.equal(sel.picks[0].politician_id, 'amy_a');
  assert.ok(sel.picks[0].no_prior_record && !sel.picks[0].first_person);
});
await t('a large counts map and ~150 politicians finish well under a second', async () => {
  const counts = {};
  let n = 0;
  const topics = ['cost_living', 'healthcare_costs', 'housing', 'gun_safety', 'immigration', 'education', 'environment'];
  for (let i = 0; n < 10457; i++) {
    const pid = `pol_${String(i).padStart(4, '0')}`;
    for (const t of topics) {
      if (n >= 10457) break;
      counts[`${pid}|${t}`] = { strong: n % 5 === 0 ? 1 : 0, weak: n % 3 === 0 ? 1 : 0, mention: 0 };
      n++;
    }
  }
  const politicians = {};
  for (let i = 0; i < 152; i++) {
    const pid = i < 80 ? `pol_${String(i).padStart(4, '0')}` : `new_${String(i).padStart(4, '0')}`;
    politicians[pid] = {
      name: `Person ${i}`,
      urls: [page(`https://example-${i}.test/`)],
      first_person: [
        { url: `https://example-${i}.test/press`, source_type: 'press release', first_person_kind: 'press_release' },
        { url: `https://legislature.example/${i}`, source_type: 'official site', first_person_kind: 'official_site' },
      ],
    };
  }
  const t0 = Date.now();
  const sel = await cp.selectCampaignPages({ doc: { politicians }, counts, slots: 6, now: NOW, log: () => {} });
  const ms = Date.now() - t0;
  assert.ok(ms < 1000, `selectCampaignPages took ${ms}ms with 10,457 counts and 152 politicians`);
  assert.equal(sel.tally.politicians, 152);
  assert.ok(sel.tally.candidates >= 152 * 2);
  assert.ok(sel.picks.length > 0 && sel.picks.every((p) => p.no_prior_record), 'the first slots still go to people with no Locker evidence');
});
await t('a hung raw-store list times out and selection continues', async () => {
  const raw = { async list() { return new Promise(() => {}); } };
  const t0 = Date.now();
  const sel = await cp.selectCampaignPages({ doc: DOC, rawStore: raw, slots: 4, now: NOW, log: () => {}, rawCheckTimeoutMs: 40 });
  const ms = Date.now() - t0;
  assert.ok(ms < 1000, `hung list blocked selection for ${ms}ms`);
  assert.ok(sel.tally.check_errors >= 1, 'the timed-out check is counted as an error');
  assert.ok(sel.picks.length > 0, 'picks are still returned');
});

console.log('campaign pages lane — thresholds unchanged');
await t('strong / weak thresholds and the promotion gate are unchanged', async () => {
  const lk = await import(pathToFileURL(path.join(root, 'netlify/lib/evidence-locker-core.mjs')).href);
  const sp = await import(pathToFileURL(path.join(root, 'netlify/lib/stated-positions-core.mjs')).href);
  assert.equal(lk.LOCKER_MIN_CONFIDENCE, 0.8);
  assert.equal(lk.LOCKER_WEAK_MIN_CONFIDENCE, 0.3);
  assert.equal(sp.STRONG_MIN, 0.8); assert.equal(sp.WEAK_MIN, 0.3); assert.equal(sp.PROMOTE_WEAK_N, 3);
  const base = { politician_id: 'x', topic: 'cost_living', position: 'support', takes_clear_position: true };
  assert.equal(lk.lockerStrength({ ...base, confidence: 0.8 }).strength, 'strong');
  assert.equal(lk.lockerStrength({ ...base, confidence: 0.79 }).strength, 'weak');
  assert.equal(lk.lockerStrength({ ...base, confidence: 0.3 }).strength, 'weak');
  assert.ok(!['strong', 'weak'].includes(lk.lockerStrength({ ...base, confidence: 0.29 }).strength), 'below 0.30 must not be strong or weak');
});

await t('the scheduled entry point turns the lane on', () => {
  const src = readFileSync(path.join(root, 'netlify/functions/raw-ingest-cron.mts'), 'utf8');
  assert.match(src, /campaignPages: true/);
});

if (failures) { console.error(`\n${failures} failure(s)`); process.exit(1); }
console.log('\nall campaign pages lane tests passed');
