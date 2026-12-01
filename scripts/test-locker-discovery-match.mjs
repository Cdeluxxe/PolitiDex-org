#!/usr/bin/env node
// test-locker-discovery-match.mjs — the discovery-match ownership rule for the
// discovered campaign pages lane (page-ownership.mjs discoveryMatch, used by
// evidence-locker-core.mjs lockerDecision / isOwnPage / buildLockerItem and by
// itemOwnership, which the promotion step and locker-rescore read).
// Asserts: a personal-site page the discovery job matched to the politician,
// pulled by the lane (cp- source id), is written to the Locker with the source
// type discovery gave it and a "personal site" citation, is kept by the
// own-evidence filter and is promoted; a page discovery did not match is still
// rejected; any non-cp- source keeps the existing ownership answer; strength
// thresholds and the promotion gate are unchanged; the ground-truth check
// still applies. R8: a clear claim on a discovery-matched personal site scores
// as on a primary source (0.80+); the same claim on an unmatched personal site,
// or under another lane's source id, stays at the lower level; campaign-site
// scoring and every other source's R8 answer are unchanged; a stored weak item
// from a matched page is regraded the same way when served.
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const po = await imp('netlify/lib/page-ownership.mjs');
const lk = await imp('netlify/lib/evidence-locker-core.mjs');
const sp = await imp('netlify/lib/stated-positions-core.mjs');
const vt = await imp('netlify/lib/video-transcripts.mjs');
const fn = await imp('netlify/functions/raw-ingest-cron.mts');
const DISCOVERED = (await import(pathToFileURL(path.join(root, 'db/raw-ingest-discovered-2026-11.json')).href, { with: { type: 'json' } })).default;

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
    async setJSON(k, v) { data.set(k, JSON.parse(JSON.stringify(v))); return { modified: true }; },
    async get(k) { return data.get(k) ?? null; },
    async list({ prefix = '' } = {}) { return { blobs: [...data.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) }; },
  };
};
const NOW = () => new Date('2026-12-01T12:00:00.000Z');

// A real entry from the committed campaign-pages file: a personal site whose
// address does not name the politician and whose source type says neither
// "campaign" nor "official" — rejected by both existing rules.
const PID = 'jomo_williams';
const ENTRY = DISCOVERED.politicians[PID];
const SITE = ENTRY?.urls?.find((u) => u.source_class === 'own_site' && /personal/.test(u.source_type));
const PERSONAL = "the politician's own personal site";

const PAGE = '<html><head><title>Priorities</title></head><body><h1>Lowering costs</h1><p>I will fight to lower the cost of living for working families and cut prescription drug prices.</p>' + '<p>Filler text about the campaign. </p>'.repeat(10) + '</body></html>';
const fetches = [];
const fakeFetch = async (url) => { fetches.push(url); return { ok: true, status: 200, url, headers: new Map([['content-type', 'text/html']]), text: async () => PAGE, clone() { return this; } }; };
const rawFor = (over = {}) => Object.freeze({
  url: SITE.url, final_url: SITE.url, fetched_at: '2026-12-01T12:00:00.000Z', source_type: PERSONAL, politician_id: PID,
  topic: 'cost_living', source_id: 'cp-jmw4congress-com', source_tier: 1, http_status: 200, content_type: 'text/html',
  body_chars: PAGE.length, body: PAGE, key: `${PID}/cost_living/cp-jmw4congress-com/x.json`, ...over,
});
const scoredOf = (raw) => vt.scoreRecordCandidates(raw, { log: () => {} });
const writeAll = async (raw, store = fakeStore()) => {
  const out = [];
  for (const { candidate, raw: r } of scoredOf(raw)) out.push(await lk.maybeWriteLockerItem(candidate, r, { store, log: () => {} }));
  return { out, store };
};

console.log('discovery match — fixture');
await t('the committed file has a personal site the existing rules reject', () => {
  assert.ok(SITE, `no personal site for ${PID}`);
  assert.equal(SITE.source_type, PERSONAL);
  assert.equal(po.pageOwnership({ link: SITE.url, politicianId: PID, sourceType: PERSONAL }).own, false, 'fixture: ownership rule already accepts it');
  assert.equal(lk.isCampaignOrOfficial(PERSONAL, SITE.url), false, 'fixture: campaign-or-official rule already accepts it');
});

console.log('discovery match — Locker writes');
await t('a personal-site page discovery matched to the person is written with the discovery source type', async () => {
  const { out, store } = await writeAll(rawFor());
  const w = out.find((x) => x.written && x.item.topic === 'cost_living');
  assert.ok(w, `not written: ${out.map((x) => x.reason).join('; ')}`);
  assert.equal(w.item.source_type, PERSONAL);
  assert.equal(w.item.attribution, 'Source: personal site');
  assert.deepEqual(w.item.discovery_match, { url: SITE.url, source_type: PERSONAL, kind: SITE.kind });
  assert.equal(w.item.source_id, 'cp-jmw4congress-com');
  // The discovery match also makes the page a primary source for R8, so a
  // clear claim reaches the stated-position floor (0.80): strong, under the
  // unchanged thresholds.
  assert.equal(w.item.confidence, 0.8);
  assert.equal(w.item.strength, 'strong');
  assert.equal(w.item.stated_position, true);
  assert.equal(w.item.strength, lk.lockerStrength({ position: w.item.position, confidence: w.item.confidence, sources: [{ excerpt: w.item.excerpt }] }).strength);
  assert.ok(store.data.size >= 1);
});
await t('the source type comes from discovery even when the raw record says otherwise', async () => {
  const { out } = await writeAll(rawFor({ source_type: 'campaign site (the politician\'s own)' }));
  const w = out.find((x) => x.written);
  assert.ok(w); assert.equal(w.item.source_type, PERSONAL); assert.equal(w.item.attribution, 'Source: personal site');
});
await t('www., scheme and trailing slash differences still match; a redirect keeps the discovered URL', async () => {
  const host = new URL(SITE.url).hostname.replace(/^www\./, '');
  const m = po.discoveryMatch({ sourceId: 'cp-x', politicianId: PID, urls: [`http://www.${host}`] });
  assert.ok(m && m.url === SITE.url);
  const { out } = await writeAll(rawFor({ final_url: `https://${host}/home/` }));
  const w = out.find((x) => x.written);
  assert.ok(w, 'redirected page not written');
  assert.equal(w.item.discovery_match.url, SITE.url);
  assert.equal(lk.isOwnPage({ politician_id: PID, sources: [{}] }, rawFor({ final_url: `https://${host}/home/` })), true);
});

console.log('discovery match — still rejected');
await t('a page discovery did not match to this politician is rejected', async () => {
  // Another site entirely, under a cp- id.
  const other = await writeAll(rawFor({ url: 'https://not-their-site.example.com/', final_url: 'https://not-their-site.example.com/' }));
  assert.ok(other.out.length && other.out.every((x) => !x.written), 'unmatched site written');
  assert.ok(other.out.some((x) => /not the politician's own page|not a campaign\/official page/.test(x.reason)));
  // Their discovered site, but filed under someone else.
  const elsewhere = Object.keys(DISCOVERED.politicians).find((p) => p !== PID && !(DISCOVERED.politicians[p].urls || []).some((u) => u.url === SITE.url));
  assert.equal(po.discoveryMatch({ sourceId: 'cp-x', politicianId: elsewhere, urls: [SITE.url] }), null);
  const wrongPid = await writeAll(rawFor({ politician_id: elsewhere }));
  assert.ok(wrongPid.out.every((x) => !x.written), 'another politician got the page');
});
await t('the same matched page outside the campaign-pages lane is rejected as before', async () => {
  for (const sid of [undefined, 'fresh-jmw4congress-com', 'hp-jmw4congress-com', 'jmw4congress-com']) {
    const raw = rawFor({ source_id: sid });
    const { out } = await writeAll(raw);
    assert.ok(out.length && out.every((x) => !x.written), `written with source id ${sid}`);
    assert.equal(lk.isOwnPage({ politician_id: PID, sources: [{}] }, raw), false);
  }
});

console.log('discovery match — other lanes unchanged');
await t('non-cp- ownership answers are identical to the rules alone, across the discovery file', () => {
  let n = 0;
  for (const [pid, p] of Object.entries(DISCOVERED.politicians)) {
    for (const u of p.urls || []) {
      const base = po.pageOwnership({ link: u.url, politicianId: pid, sourceType: u.source_type });
      for (const sid of [undefined, 'fresh-a', 'hp-a', 'video-a']) {
        assert.deepEqual(po.pageOwnership({ link: u.url, politicianId: pid, sourceType: u.source_type, sourceId: sid }), base, `${pid} ${u.url} ${sid}`);
      }
      n++;
    }
  }
  assert.ok(n > 1000, `only ${n}`);
});
await t('a stored item without a cp- id is judged by the rules alone (itemOwnership)', () => {
  const doc = { politician_id: PID, link: SITE.url, source_type: PERSONAL, excerpt: 'x' };
  assert.equal(po.itemOwnership(doc).own, false);
  assert.equal(po.itemOwnership({ ...doc, source_id: 'fresh-a' }).own, false);
  assert.equal(po.itemOwnership({ ...doc, source_id: 'cp-jmw4congress-com' }).own, true);
  assert.equal(po.itemOwnership({ ...doc, source_id: 'cp-jmw4congress-com' }).kind, 'discovery_match');
});
await t('items written before this change keep their citation and source type', async () => {
  // A crawler-path campaign page: same label as before (no discovery tag).
  const raw = Object.freeze({ ...rawFor(), politician_id: 'alice_a', source_id: 'campaign-x', url: 'https://alicea.com/', final_url: 'https://alicea.com/', source_type: "campaign site (the politician's own)" });
  const { out } = await writeAll(raw);
  const w = out.find((x) => x.written);
  assert.ok(w); assert.equal(w.item.attribution, 'Source: campaign page'); assert.ok(!('discovery_match' in w.item));
});

console.log('discovery match — thresholds, ground truth, promotion');
await t('strength thresholds and the promotion gate are unchanged', () => {
  assert.equal(lk.LOCKER_MIN_CONFIDENCE, 0.8);
  assert.equal(lk.LOCKER_WEAK_MIN_CONFIDENCE, 0.3);
  assert.equal(sp.STRONG_MIN, 0.8); assert.equal(sp.WEAK_MIN, 0.3); assert.equal(sp.PROMOTE_WEAK_N, 3);
  const base = { politician_id: PID, topic: 'cost_living', position: 'support' };
  assert.equal(lk.lockerStrength({ ...base, confidence: 0.8 }).strength, 'strong');
  assert.equal(lk.lockerStrength({ ...base, confidence: 0.5 }).strength, 'weak');
  assert.ok(!['strong', 'weak'].includes(lk.lockerStrength({ ...base, confidence: 0.2 }).strength));
});
await t('a matched page still goes through the ground-truth check', async () => {
  const [{ candidate, raw }] = scoredOf(rawFor()).filter((x) => x.candidate.topic === 'cost_living');
  const gt = { politician_id: PID, topic: 'cost_living', position: 'oppose', stance_id: 'test-gt' };
  const d = lk.lockerDecision(candidate, raw, gt);
  assert.equal(d.write, false);
  assert.match(d.reason, /does not match ground truth/);
});
await t('a matched item survives the own-evidence filter and is promoted', async () => {
  const { store } = await writeAll(rawFor());
  const entries = await sp.lockerEntriesFor(store, PID, null);
  assert.ok(entries.some((e) => e.pipeline?.discovery_match?.url === SITE.url), 'item dropped by the own-evidence filter');
  const promos = sp.promoteEntries(entries, { pid: PID });
  assert.ok(promos.cost_living, 'cost_living not promoted');
  assert.equal(promos.cost_living.stance ?? promos.cost_living.position, 'support');
});
await t('a lane run writes the matched personal site and promotes the politician', async () => {
  const rows = new Map(), upserts = [];
  const statedDb = {
    async rowsFor(pid) { return [...(rows.get(pid) || [])]; },
    async upsert(pid, rec) { upserts.push({ pid, issueKey: rec.issueKey, stance: rec.stance }); rows.set(pid, [...(rows.get(pid) || []), { politicianId: pid, issueKey: rec.issueKey, stance: rec.stance, status: 'active', provenance: 'pipeline' }]); },
    async withdraw() {},
  };
  const lockerStore = fakeStore();
  const { value: res } = await quiet(() => fn.run({
    fetch: fakeFetch, store: fakeStore(), lockerStore, rotationStore: fakeStore(), now: NOW,
    sources: [], discover: { max: 4, patterns: [] },
    campaignPages: { doc: { politicians: { [PID]: { ...ENTRY, urls: [SITE] } } } }, statedDb,
  }));
  const report = await res.json();
  const w = report.locker_writes.find((x) => x.lane === 'campaign_pages' && x.politician_id === PID);
  assert.ok(w, 'no lane write for the personal site');
  const item = [...lockerStore.data.values()].find((v) => v.politician_id === PID);
  assert.equal(item.source_type, PERSONAL);
  assert.equal(item.attribution, 'Source: personal site');
  assert.ok(upserts.some((u) => u.pid === PID && u.issueKey === 'cost_living'), 'not promoted');
});

console.log('discovery match — R8 primary source');
const sp8 = await imp('netlify/lib/stance-score-core.mjs');
const costRead = (raw) => scoredOf(raw).find((x) => x.candidate.topic === 'cost_living').candidate;
await t('a clear claim on a discovery-matched personal site scores at the primary-source level (0.80+)', () => {
  const c = costRead(rawFor());
  assert.ok(c.confidence >= 0.8, `confidence ${c.confidence}`);
  assert.equal(c.stated_position, true);
  assert.match(c.confidence_reason, /explicit claim on a primary source \(discovery-matched own site\) reads as a stated position \(R8\)/);
});
await t('the same claim on an unmatched personal site stays at the lower level', () => {
  const unmatched = [
    rawFor({ url: 'https://not-their-site.example.com/', final_url: 'https://not-their-site.example.com/' }), // cp-, URL not discovered
    rawFor({ source_id: 'fresh-jmw4congress-com' }),                                                         // matched URL, other lane
    rawFor({ source_id: undefined }),
    rawFor({ politician_id: 'someone_else' }),                                                               // URL filed under another person
  ];
  for (const raw of unmatched) {
    const c = costRead(raw);
    assert.equal(c.confidence, 0.7, `${raw.source_id} ${raw.url} ${raw.politician_id}`);
    assert.ok(!c.stated_position);
    assert.doesNotMatch(c.confidence_reason, /\(R8\)/);
  }
});
await t('campaign-site scoring is unchanged', () => {
  const camp = "campaign site (the politician's own)";
  for (const raw of [rawFor({ source_type: camp }), rawFor({ source_type: camp, source_id: 'fresh-x', politician_id: 'alice_a', url: 'https://alicea.com/', final_url: 'https://alicea.com/' })]) {
    const c = costRead(raw);
    assert.equal(c.confidence, 0.8);
    assert.equal(c.primary_kind, 'campaign_page');
    assert.match(c.confidence_reason, /explicit claim on a primary source reads as a stated position \(R8\)$/);
  }
});
await t('R8 eligibility is unchanged for every non-cp- source and for unmatched cp- pages', () => {
  const types = ["campaign site (the politician's own)", PERSONAL, 'official House press release', 'news article', 'floor speech', 'newsroom', ''];
  const links = [SITE.url, 'https://www.house.gov/x', 'https://example.com/news'];
  for (const st of types) for (const link of links) for (const sid of [undefined, 'fresh-a', 'hp-a', 'cp-unmatched']) {
    const pid = sid === 'cp-unmatched' ? 'nobody_here' : PID;
    assert.deepEqual(sp8.statedSourceRuleFor({ sourceType: st, link, sourceId: sid, politicianId: pid }), sp8.statedSourceRule(st, link), `${st} ${link} ${sid}`);
  }
  assert.deepEqual(sp8.statedSourceRuleFor({ sourceType: PERSONAL, link: SITE.url, sourceId: 'cp-x', politicianId: PID }), { kind: 'campaign_page', needsSpecific: false, discovery: true });
  assert.equal(sp8.WEIGHTS.statedPositionConfidence, 0.8);
});
await t('a stored weak item from a matched page is regraded to strong when served; others are not', () => {
  const item = { politician_id: PID, topic: 'cost_living', position: 'support', confidence: 0.7, strength: 'weak', source_type: PERSONAL, link: SITE.url,
    excerpt: 'I will fight to lower the cost of living for working families.', confidence_reason: '2 clear medium-weight statement(s) for support; 0 implication(s) for support at medium weight (R6)',
    source_id: 'cp-jmw4congress-com', discovery_match: { url: SITE.url, source_type: PERSONAL, kind: SITE.kind } };
  const up = lk.regradeStatedPosition(item);
  assert.equal(up.confidence, 0.8); assert.equal(up.strength, 'strong'); assert.equal(up.stated_position, true);
  for (const other of [{ ...item, source_id: 'fresh-a', discovery_match: undefined }, { ...item, link: 'https://not-their-site.example.com/', discovery_match: undefined }]) {
    assert.equal(lk.regradeStatedPosition(other), other, 'unmatched item regraded');
  }
});
await t('a matched personal-site item is named as a personal site, not a campaign page', async () => {
  const { store } = await writeAll(rawFor());
  const entries = await sp.lockerEntriesFor(store, PID, null);
  const e = entries.find((x) => x.pipeline?.discovery_match);
  assert.ok(e);
  assert.match(e.facts, /^On Williams's personal site, Williams stated:/);
  assert.doesNotMatch(e.facts, /campaign page/);
  assert.match(e.headline, /\(the politician's own personal site\)$/);
});
await t('a strong matched item promotes a strong stance under the unchanged gate', async () => {
  const { store } = await writeAll(rawFor());
  const promos = sp.promoteEntries(await sp.lockerEntriesFor(store, PID, null), { pid: PID });
  assert.equal(promos.cost_living.stance, 'support');
  assert.equal(promos.cost_living.strength, 'strong');
  assert.equal(promos.cost_living.strongCount, 1);
});

if (failures) { console.error(`\n${failures} failure(s)`); process.exit(1); }
console.log('\nall discovery-match ownership tests passed');
