#!/usr/bin/env node
// test-raw-ingest-first-person.mjs — the widened campaign-pages discovery lane.
// Beyond the campaign-site search, discovery also queries for the politician's
// own first-person material: official site, press releases / statements, floor
// remarks / speeches, posts on their own verified accounts, and third-party
// pages only when they carry a clear attributable direct quote.
// Asserts:
//   · the rules: which addresses count, which are refused, and why;
//   · a discovery run (fake network) returns a MIX of campaign pages and the
//     new first-person source types, every search through the same budget;
//   · the lane pairs each first-person source with the topics, keeps campaign
//     pages exactly as before, and tracks the new sources in their own ledger
//     slots;
//   · a cron run stores each new source as a raw record (cp- source id, same
//     record shape) and scores it without error, through the same Locker
//     writer;
//   · the ground-truth file is unchanged.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const D = await imp('netlify/lib/raw-ingest-discovery.mjs');
const RUN = await imp('netlify/lib/campaign-site-discovery-run.mjs');
const B = await imp('netlify/lib/discovery-search-budget.mjs');
// The discovery job reads the resolver roster WITHOUT its step 5 (so the people
// it considers are the page-less ones): load that first, as the job does.
await RUN.loadResolverRoster();
const cp = await imp('netlify/lib/raw-ingest-campaign-pages.mjs');
const fn = await imp('netlify/functions/raw-ingest-cron.mts');
const gtPath = path.join(root, 'db/stance-ground-truth-talarico-cost-of-living.json');
const gtHash = () => createHash('sha256').update(fs.readFileSync(gtPath)).digest('hex');
const GT_BEFORE = gtHash();

let failures = 0, passed = 0;
const t = async (name, f) => {
  try { await f(); passed++; console.log('  ✓', name); }
  catch (e) { failures++; console.error('  ✗', name, '\n    ', e.stack || e.message); }
};
const quiet = async (f) => {
  const orig = console.log; const lines = [];
  console.log = (...a) => lines.push(a.join(' '));
  try { return { value: await f(), lines }; } finally { console.log = orig; }
};

const PID = 'cait_conley';
const ID = { politician_id: PID, name: 'Cait Conley', office: 'U.S. House Candidate (NY-17)', state: 'NY' };

// ── 1. the rules ────────────────────────────────────────────────────────────
console.log('first-person sources — the rules');
await t('queries: the campaign-site search is unchanged; four first-person queries are added', () => {
  const q = D.firstPersonQueries(ID);
  assert.deepEqual(q.map((x) => x.kind), ['official_site', 'press_release', 'floor_remarks', 'social_post']);
  for (const x of q) assert.match(x.query, /^"Cait Conley" /);
  assert.deepEqual(q.find((x) => x.kind === 'social_post').include_domains, D.SOCIAL_POST_DOMAINS);
  assert.deepEqual(D.firstPersonQueries({ name: 'Elon Musk', office: '', state: '' }), [], 'nothing to check a page against → no query');
});
await t('classify: own words on their own site / office site / own account are first-person', () => {
  const c = (u, o) => D.classifyFirstPerson(u, ID, { accounts: ['x:caitconleyny'], ownHosts: ['caitconley.com'], ...o });
  assert.equal(c('https://conley.house.gov/media/press-releases/statement-on-insulin').first_person_kind, 'press_release');
  assert.equal(c('https://conley.house.gov/media/press-releases/statement-on-insulin').origin, 'gov');
  assert.equal(c('https://conley.house.gov/floor-speeches/remarks-on-the-budget').first_person_kind, 'floor_remarks');
  assert.equal(c('https://conley.house.gov/').first_person_kind, 'official_site');
  assert.equal(c('https://caitconley.com/news/statement-on-tariffs').first_person_kind, 'press_release');
  assert.equal(c('https://caitconley.com/speeches/town-hall').first_person_kind, 'floor_remarks');
  const s = c('https://x.com/CaitConleyNY/status/1234567890');
  assert.equal(s.first_person_kind, 'social_post');
  assert.equal(s.needs_fetch, false);
  assert.equal(c('https://www.hudsonvalleyvoice.org/forum-recap').first_person_kind, 'quoted_transcript');
});
await t('classify: refused — not their account, a profile, an untied government page, their home / issues page', () => {
  const c = (u) => D.classifyFirstPerson(u, ID, { accounts: ['x:caitconleyny'], ownHosts: ['caitconley.com'] });
  assert.match(c('https://x.com/someoneelse/status/1').why, /not an account their verified site or official record links/);
  assert.match(c('https://x.com/CaitConleyNY').why, /account page, not a post/);
  assert.match(c('https://www.instagram.com/p/abc123/').why, /not an account post/);
  assert.match(c('https://www.house.gov/representatives').why, /does not name them/);
  assert.match(c('https://caitconley.com/').why, /already in the campaign-pages lane/);
  assert.match(c('https://caitconley.com/issues').why, /already in the campaign-pages lane/);
  assert.match(c('https://en.wikipedia.org/wiki/Cait_Conley').why, /reference/);
  assert.match(c('https://www.youtube.com/watch?v=abcdefghijk').why, /video lane/);
});
await t('a third-party page needs a clear direct quote attributed to them', () => {
  assert.equal(D.attributedQuote('“We will lower what families pay for prescriptions in the Hudson Valley,” said Cait Conley at the forum.', ID).quote,
    'We will lower what families pay for prescriptions in the Hudson Valley,');
  assert.ok(D.attributedQuote('Conley told the crowd: "Every family here deserves a doctor they can afford to see."', ID)?.quote);
  assert.ok(D.attributedQuote('TRANSCRIPT. MODERATOR: Welcome. CONLEY: Thank you, I am running because families here cannot afford their bills.', ID, { head: 'Forum transcript' })?.transcript);
  assert.equal(D.attributedQuote('Cait Conley attended a forum on healthcare costs and spoke about prescription prices.', ID), null, 'a paraphrase is not a quote');
  assert.equal(D.attributedQuote('“We will lower what families pay for prescriptions in the Hudson Valley,” said her opponent.', ID), null, 'a quote of someone else is not theirs');
});
await t('social accounts come only from their verified site links or official record', () => {
  const facts = D.pageFacts('<a href="https://x.com/CaitConleyNY">X</a><a href="https://www.facebook.com/caitconleyforcongress">FB</a><a href="https://x.com/CaitConleyNY/status/9">post</a>', 'https://caitconley.com/');
  assert.deepEqual(D.socialAccountLinks(facts), ['x:caitconleyny', 'facebook:caitconleyforcongress']);
  assert.deepEqual(D.openStatesSocialAccounts({ ids: { twitter: 'RepX', instagram: 'repx' }, links: [] }).sort(), ['instagram:repx', 'x:repx']);
});

// ── 2. a discovery run (fake network) ───────────────────────────────────────
const body = (title, text, links = '') => `<html><head><title>${title}</title></head><body><h1>${title}</h1>${links}<p>${text}</p>${'<p>Cait Conley is running for Congress in New York to represent the Hudson Valley in the U.S. House. </p>'.repeat(6)}</body></html>`;
const WORDS = 'I will fight to lower the cost of living for working families and cut prescription drug prices.';
const PAGES = {
  'https://caitconley.com/': body('Cait Conley for Congress', `Cait Conley for Congress, New York. ${WORDS}`, '<a href="/issues">Issues</a><a href="https://x.com/CaitConleyNY">Follow on X</a>'),
  'https://caitconley.com/issues': body('Issues — Cait Conley for Congress', WORDS),
  'https://conley.house.gov/': body('Congresswoman Cait Conley | Representing New York', WORDS),
  'https://conley.house.gov/media/press-releases/conley-statement-on-insulin-costs': body('Cait Conley statement on insulin costs', `Congresswoman Cait Conley released this statement: ${WORDS}`),
  'https://caitconley.com/speeches/town-hall-remarks': body('Cait Conley remarks at the Newburgh town hall', `Remarks as delivered. ${WORDS}`),
  'https://www.hudsonvalleyvoice.org/forum-recap-healthcare': body('Hudson Valley healthcare forum recap', '“I will fight to lower the cost of living for working families and cut prescription drug prices,” said Cait Conley, the Democratic candidate for Congress in New York.'),
  'https://www.hudsonvalleyvoice.org/forum-recap-paraphrase': body('Another Hudson Valley forum', 'Cait Conley talked about healthcare and costs at length, according to attendees.'),
  'https://x.com/CaitConleyNY/status/1234567890': body('Cait Conley on X', WORDS),
};
const SEARCH = (q, includeDomains) => {
  if (includeDomains) return ['https://x.com/CaitConleyNY/status/1234567890', 'https://x.com/randomperson/status/1'];
  if (/ official .*website/.test(q)) return ['https://conley.house.gov/'];
  if (/press release statement/.test(q)) return ['https://conley.house.gov/media/press-releases/conley-statement-on-insulin-costs', 'https://www.house.gov/representatives'];
  if (/floor remarks speech transcript/.test(q)) return ['https://caitconley.com/speeches/town-hall-remarks', 'https://www.hudsonvalleyvoice.org/forum-recap-healthcare', 'https://www.hudsonvalleyvoice.org/forum-recap-paraphrase'];
  return ['https://caitconley.com/'];
};
const net = { tavily: [], pages: [] };
const fakeFetch = async (url, init = {}) => {
  url = String(url);
  if (url.startsWith('https://api.tavily.com/')) {
    const b = JSON.parse(init.body);
    net.tavily.push(b);
    return { ok: true, status: 200, json: async () => ({ results: SEARCH(b.query, b.include_domains).map((u) => ({ url: u })) }) };
  }
  net.pages.push(url);
  const key = url.replace(/\/$/, '') in PAGES ? url.replace(/\/$/, '') : url;
  const html = PAGES[key] ?? PAGES[url];
  if (!html) return { ok: false, status: 404, url, headers: new Map([['content-type', 'text/html']]), arrayBuffer: async () => new ArrayBuffer(0), text: async () => '', body: null };
  const buf = new TextEncoder().encode(html);
  return { ok: true, status: 200, url, headers: new Map([['content-type', 'text/html; charset=utf-8']]), arrayBuffer: async () => buf.buffer, text: async () => html, clone() { return this; } };
};

console.log('first-person sources — discovery run');
let run = null;
await t('discovery returns a mix of campaign pages and the new first-person source types', async () => {
  const budgetStore = B.memoryBudgetStore();
  run = await RUN.runCampaignSiteDiscovery({ only: new Set([PID]), includeWithPages: true, env: { TAVILY_API_KEY: 'test-key' }, fetch: fakeFetch,
    budgetStore, month: '2026-12', maxSearches: 20, cacheDir: fs.mkdtempSync(path.join(os.tmpdir(), 'pdx-fp-test-')), log: process.env.DBG ? console.error : () => {}, logStart: false, today: '2026-12-01' });
  if (process.env.DBG) console.error(JSON.stringify({ refused: run.refusedSample, stats: run.stats, rows: run.rows.length, found: run.politicians }, null, 1));
  const e = run.politicians[PID];
  assert.ok(e, 'nothing found');
  assert.ok(e.urls.some((u) => u.source_class === 'own_site'), 'campaign page kept as before');
  assert.ok(e.urls.every((u) => u.source_class !== 'first_person'), 'first-person sources never enter `urls`');
  const kinds = e.first_person.map((f) => f.first_person_kind).sort();
  assert.deepEqual(kinds, ['floor_remarks', 'official_site', 'press_release', 'quoted_transcript', 'social_post']);
  for (const f of e.first_person) {
    assert.equal(f.source_class, 'first_person');
    assert.ok(f.source_type && f.source_tier && f.accepted_because.length >= 2, `${f.url}: reviewable`);
  }
  const third = e.first_person.find((f) => f.first_person_kind === 'quoted_transcript');
  assert.equal(third.url, 'https://www.hudsonvalleyvoice.org/forum-recap-healthcare');
  assert.match(third.quote, /lower the cost of living/);
  assert.ok(!e.first_person.some((f) => /paraphrase|randomperson|house\.gov\/representatives/.test(f.url)), 'unquoted / untied pages refused');
  assert.equal(run.summary.first_person, 5);
  // Every query went through the one budgeted search call.
  assert.equal(net.tavily.length, run.stats.searches);
  assert.equal(run.budget.used, net.tavily.length);
  assert.equal(net.tavily.length, 5, 'campaign-site search + four first-person queries');
});
await t('the fold and the lane list carry first-person sources without touching campaign pages', async () => {
  const folded = RUN.foldResults({ politicians: {} }, { politicians: { [PID]: { ...run.politicians[PID], discovered_on: '2026-12-01' } } });
  assert.equal(folded.added, 1);
  const onlyFp = RUN.foldResults({ politicians: {} }, { politicians: { x_y: { name: 'X Y', urls: [], first_person: run.politicians[PID].first_person } } });
  assert.equal(onlyFp.added, 1, 'a politician with first-person sources only is folded in');
});

// ── 3. the lane ─────────────────────────────────────────────────────────────
console.log('first-person sources — campaign-pages lane');
const DOC = () => ({ politicians: { [PID]: run.politicians[PID] } });
await t('candidates: campaign pages as before, plus each first-person source on every topic', () => {
  const c = cp.campaignPageCandidates(DOC());
  const camp = c.filter((x) => !x.first_person);
  assert.equal(camp.length, cp.CAMPAIGN_PAGES_TOPICS.length, 'one campaign page per topic, unchanged');
  const withoutFp = cp.campaignPageCandidates({ politicians: { [PID]: { ...run.politicians[PID], first_person: [] } } });
  assert.deepEqual(camp, withoutFp, 'campaign-page candidates identical with or without first-person sources');
  const mix = cp.candidateMix(c);
  for (const k of ['campaign_page', 'press_release', 'floor_remarks', 'official_site', 'social_post', 'quoted_transcript']) assert.ok(mix[k] > 0, `no ${k} in the mix`);
  for (const x of c.filter((y) => y.first_person)) {
    assert.match(x.source_id, /^cp-/);
    assert.equal(x.ledger_topic, `${x.topic}@${x.source_id}`);
    assert.ok(x.campaign_page);
  }
});
await t('selection: a first-person slot is not blocked by the campaign page of its topic, and vice versa', async () => {
  const camp = cp.campaignPageCandidates(DOC()).find((x) => !x.first_person && x.topic === 'cost_living');
  const ledger = cp.normaliseLedger({ pids: { [PID]: { raw_topics: ['cost_living'], topics: { cost_living: { url: camp.url, at: '2026-11-30T00:00:00Z' } } } } });
  const sel = await cp.selectCampaignPages({ doc: DOC(), ledger, slots: 20, now: () => new Date('2026-12-01T12:00:00Z'), log: () => {} });
  assert.ok(!sel.picks.some((p) => !p.first_person && p.topic === 'cost_living'), 'campaign page still skipped as ingested');
  assert.ok(sel.picks.some((p) => p.first_person && p.topic === 'cost_living'), 'first-person sources on that topic still picked');
  assert.ok(sel.tally.mix.press_release > 0);
});

await t('cron run: every new source is stored raw and scored without error; ground truth unchanged', async () => {
  const fakeStore = () => { const data = new Map(); return { data, async setJSON(k, v) { data.set(k, JSON.parse(JSON.stringify(v))); }, async get(k) { return data.get(k) ?? null; }, async list({ prefix = '' } = {}) { return { blobs: [...data.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) }; } }; };
  const store = fakeStore(), lockerStore = fakeStore(), rotationStore = fakeStore();
  const { value: res, lines } = await quiet(() => fn.run({ fetch: fakeFetch, store, lockerStore, rotationStore, now: () => new Date('2026-12-01T12:00:00.000Z'),
    sources: [], discover: { max: 30, patterns: [] }, campaignPages: { doc: DOC(), perRun: 20 } }));
  const report = await res.json();
  const fp = run.politicians[PID].first_person;
  for (const f of fp) {
    const sid = cp.campaignPageSourceId(f.url);
    const keys = [...store.data.keys()].filter((k) => k.split('/')[2] === sid);
    assert.equal(keys.length, cp.CAMPAIGN_PAGES_TOPICS.length, `${f.first_person_kind} ${f.url}: raw record per topic`);
    for (const k of keys) {
      const rec = store.data.get(k);
      assert.equal(rec.url, f.url);
      assert.equal(rec.source_type, f.source_type);
      assert.equal(rec.source_id, sid);
      assert.ok(rec.body.length > 0 && rec.fetched_at && rec.http_status === 200, 'same raw record shape as a campaign page');
    }
    assert.ok(lines.some((l) => l.startsWith(`campaign-pages: OK ${PID}|`) && l.includes(f.url)), `${f.url}: not stored/scored`);
  }
  assert.ok(!lines.some((l) => /hook error|writer error|pass failed/.test(l)), `errors: ${lines.filter((l) => /error|failed/.test(l)).join(' | ')}`);
  assert.ok(lines.some((l) => /^campaign-pages: CANDIDATE cait_conley\|\w+\|cp-conley-house-gov-media/.test(l)), 'press release scored');
  // The Locker writer decides, as for any page: a third-party page is never written as their own page.
  const third = cp.campaignPageSourceId(fp.find((f) => f.first_person_kind === 'quoted_transcript').url);
  assert.ok(!report.locker_writes.some((w) => String(w.key).includes(third)), 'third-party page written to the Locker as their own page');
  assert.ok(report.locker_writes.some((w) => w.lane === 'campaign_pages' && String(w.key || '').length), 'own first-person pages reach the Locker through the same writer');
  const ledger = rotationStore.data.get(cp.CAMPAIGN_PAGES_LEDGER_KEY);
  assert.ok(Object.keys(ledger.pids[PID].topics).some((k) => /@cp-/.test(k)), 'first-person ledger slots saved');
  assert.ok(lines.some((l) => /^campaign-pages: .* first-person sources: /.test(l)), 'summary line names the first-person mix');
  assert.equal(gtHash(), GT_BEFORE, 'ground-truth file changed');
});

await t('ground-truth file is unchanged by the whole suite', () => assert.equal(gtHash(), GT_BEFORE));

if (failures) { console.error(`\n${failures} failing, ${passed} passed`); process.exit(1); }
console.log(`\ntest-raw-ingest-first-person: ${passed} passed`);
