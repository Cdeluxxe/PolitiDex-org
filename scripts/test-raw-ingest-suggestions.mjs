#!/usr/bin/env node
// test-raw-ingest-suggestions.mjs — the raw-ingest suggestions log and its
// curator view: the "Generator suggestions" section of /admin (the standalone
// /admin/suggestions page is gone; that address redirects to /admin#suggestions).
//   · A real run (the scheduled wrapper around the unchanged `run`) that finds a
//     new URL and a cross-topic support/oppose score writes both to the log.
//   · Repeats are not re-suggested; a source that keeps failing is; a scorer key
//     missing from the related-issues map is; each type is capped (oldest dropped), 400 overall.
//   · The API serves the entries newest first only to the curator's verified
//     Firebase token, and the /admin section renders them (filters, counts, a
//     SHIPPED mark on new keys the issue register already carries) beside the
//     coverage-gap panel, mounted only for the curator.
//   · The generated related-issues key list matches related-issues.js.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const sug = await imp('netlify/lib/raw-ingest-suggestions.mjs');
const cron = await imp('netlify/functions/raw-ingest-cron.mts');
const core = await imp('netlify/lib/raw-ingest-core.mjs');
const api = await imp('netlify/functions/raw-ingest-suggestions.mts');
const auth = await imp('netlify/lib/admin-auth.mjs');
const { RELATED_ISSUE_KEYS } = await imp('netlify/lib/related-issue-keys.mjs');
const { relatedIssueKeysFromSource } = await imp('scripts/gen-related-issue-keys.mjs');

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
const page = (status, body) => async (url) => ({ ok: status >= 200 && status < 300, status, url, headers: new Map([['content-type', 'text/html']]), text: async () => body });
const NOW = () => new Date('2026-11-13T16:00:00.000Z');
const CORNYN_URL = 'https://www.cornyn.senate.gov/issues/health-care/';
const MULTI_HTML = '<html><body><h1>Issues</h1>'
  + '<p>In the Senate, he will fight to lower prescription drug costs and cap insulin co-pays.</p>'
  + '<p>We will reduce insurance premiums for Texas families.</p>'
  + '<p>I will secure the border and finish the wall.</p>'
  + '<p>We must end catch and release.</p>'
  + '<p>We will crack down on the cartels.</p>'
  + '<p>I will raise teacher pay and fully fund our public schools.</p></body></html>';

// One run: Cornyn's configured page (carries cross-topic positions) + discovery
// of his known key-issue page (answers as a stable page → "discovery: NEW").
const runOnce = (suggestionsStore, { fetch = page(200, MULTI_HTML), now = NOW } = {}) => quiet(() => cron.scheduled({
  fetch, store: memStore(), lockerStore: memStore(), rotationStore: memStore(), suggestionsStore, now,
  rotate: false, discover: true, sources: core.SOURCES.filter((s) => s.url === CORNYN_URL),
  // These fixtures are Cornyn's pages; the scheduled run's politician allow-list
  // (raw-ingest-scope.mjs) is lifted here so the suggestions log is what is tested.
  scope: [],
}));

await t('a run that finds a new URL and a cross-topic score writes both to the suggestions log', async () => {
  const st = memStore();
  const { value: res, lines } = await runOnce(st);
  assert.equal(res.status, 200, 'the run itself is untouched');
  assert.ok(lines.some((l) => l.startsWith('discovery: NEW ')), 'the run logged a discovery: NEW line');
  const doc = st.data.get(sug.SUGGESTIONS_KEY);
  assert.ok(doc, 'the suggestions document is written');
  const urls = doc.entries.filter((e) => e.type === 'url');
  const scores = doc.entries.filter((e) => e.type === 'score');
  assert.ok(urls.some((e) => e.details.url === 'https://www.cornyn.senate.gov/key-issues/health-care/' && e.details.politician_id === 'john_cornyn'), 'the discovered URL is logged');
  assert.ok(scores.length >= 1, 'a cross-topic score is logged');
  for (const e of [...urls, ...scores]) {
    assert.match(e.ts, /^\d{4}-\d\d-\d\dT/);
    assert.ok(sug.SUGGESTION_TYPES.includes(e.type));
  }
  for (const e of scores) {
    for (const k of ['politician_id', 'topic', 'position', 'confidence', 'url']) assert.ok(k in e.details, `score carries ${k}`);
    assert.ok(['support', 'oppose'].includes(e.details.position));
    assert.notEqual(e.details.topic, 'healthcare_costs', 'cross-topic only (not the page\'s own topic)');
    assert.ok([CORNYN_URL, 'https://www.cornyn.senate.gov/key-issues/health-care/'].includes(e.details.url), 'cites the page it was scored on');
  }
  assert.ok(scores.some((e) => e.details.topic === 'border_security' && e.details.position === 'support'));
  assert.ok(lines.some((l) => l.startsWith('raw-ingest-suggestions: ')), 'one summary line in the function log');
  // The same run again suggests nothing new.
  const before = st.data.get(sug.SUGGESTIONS_KEY).entries.length;
  await runOnce(st);
  assert.equal(st.data.get(sug.SUGGESTIONS_KEY).entries.length, before, 'repeats are not re-suggested every minute');
});

await t('the run is unchanged: same report with or without the suggestions log, and a broken log store never breaks it', async () => {
  const deps = { fetch: page(200, MULTI_HTML), store: memStore(), lockerStore: memStore(), now: NOW, discover: true, sources: core.SOURCES.filter((s) => s.url === CORNYN_URL) };
  const { value: a } = await quiet(() => cron.run({ ...deps, log: () => {} }));
  const broken = { async get() { throw new Error('boom'); }, async setJSON() { throw new Error('boom'); } };
  const { value: b, lines } = await quiet(() => cron.scheduled({ ...deps, store: memStore(), lockerStore: memStore(), rotationStore: memStore(), rotate: false, suggestionsStore: broken, scope: [],
    // The discovered campaign pages lane writes Locker items on the scheduled
    // path; run `a` has no lane, so it is off here too (this test is about the log).
    campaignPages: false }));
  const ra = await a.json(), rb = await b.json();
  assert.equal(a.status, b.status);
  for (const k of ['ok', 'discovered', 'included', 'locker_writes', 'topics']) assert.deepEqual(rb[k], ra[k], `report.${k} unchanged`);
  assert.ok(lines.some((l) => l.startsWith('raw-ingest-suggestions: not written')));
});

await t('a source that keeps failing is logged once per streak; a success resets it', () => {
  let doc = null;
  const fail = { results: [{ ok: false, url: 'https://dead.example.gov/x', error: 'HTTP 404' }] };
  const okr = { results: [{ ok: true, url: 'https://dead.example.gov/x' }] };
  for (let i = 0; i < sug.FAIL_THRESHOLD - 1; i++) doc = sug.foldRun(doc, { report: fail }).doc;
  assert.equal(doc.entries.length, 0, 'not yet a pattern');
  let r = sug.foldRun(doc, { report: fail });
  assert.equal(r.added.length, 1);
  assert.deepEqual([r.added[0].type, r.added[0].details.consecutive_failures, r.added[0].details.last_error], ['fail', sug.FAIL_THRESHOLD, 'HTTP 404']);
  r = sug.foldRun(r.doc, { report: fail });
  assert.equal(r.added.length, 0, 'once per streak');
  doc = sug.foldRun(r.doc, { report: okr }).doc;
  assert.ok(!doc.fails['https://dead.example.gov/x'], 'a success resets the streak');
});

await t('a scorer key the related-issues map does not name is logged once; mapped keys are not', () => {
  const line = (topic, position = 'support') => `stance-score: cross-topic candidate ${JSON.stringify({ politician_id: 'p', topic, page_topic: 'cost_living', url: 'https://p.example.gov/', position, confidence: 0.6 })}`;
  const own = `stance-score: candidate ${JSON.stringify({ politician_id: 'p', topic: 'brand_new_key', position: 'no clear position' })}`;
  let r = sug.foldRun(null, { lines: [line('border_security', 'no clear position'), own] });
  assert.deepEqual(r.added.map((e) => [e.type, e.details.key]), [['key', 'brand_new_key']], 'only the unmapped key; a no-clear-position score is not a suggestion');
  r = sug.foldRun(r.doc, { lines: [own] });
  assert.equal(r.added.length, 0);
  // A score whose position flips is suggested again, with the previous position.
  r = sug.foldRun(r.doc, { lines: [line('border_security', 'support')] });
  r = sug.foldRun(r.doc, { lines: [line('border_security', 'oppose')] });
  assert.equal(r.added[0].details.previous_position, 'support');
});

const urlLine = (i) => `discovery: NEW p|cost_living https://p.example.gov/${i} (official page) — added to this run's pull list`;
const scoreLine = (pid, topic, position, url = `https://${pid}.example.gov/`) => `stance-score: cross-topic candidate ${JSON.stringify({ politician_id: pid, topic, page_topic: 'cost_living', url, position, confidence: 0.6 })}`;

await t('each type keeps at most its own cap (oldest of that type dropped); overall limit 450', () => {
  assert.deepEqual(sug.TYPE_CAPS, { url: 100, score: 200, key: 100, fail: 50 });
  assert.equal(sug.MAX_ENTRIES, 450);
  let doc = null;
  for (let i = 0; i < sug.TYPE_CAPS.url + 40; i++) {
    doc = sug.foldRun(doc, { lines: [urlLine(i)], now: new Date(Date.UTC(2026, 10, 1, 0, i)) }).doc;
  }
  assert.equal(doc.entries.length, sug.TYPE_CAPS.url, 'url entries stop at their cap');
  assert.equal(doc.entries[0].details.url, 'https://p.example.gov/40', 'the oldest urls were dropped');
  const recent = sug.recentEntries(doc, { limit: 3 });
  assert.deepEqual(recent.map((e) => e.details.url), [0, 1, 2].map((d) => sug.TYPE_CAPS.url + 39 - d).map((i) => `https://p.example.gov/${i}`), 'newest first');
  // A flood of one type never pushes out another.
  doc = sug.foldRun(doc, { lines: [scoreLine('keep', 'climate_action', 'support')], report: {} }).doc;
  for (let i = 0; i < 300; i++) doc = sug.foldRun(doc, { lines: [scoreLine(`p${i}`, 'border_security', 'oppose')] }).doc;
  for (let i = 0; i < 130; i++) doc = sug.foldRun(doc, { lines: [`stance-score: candidate ${JSON.stringify({ politician_id: 'x', topic: `new_key_${i}`, position: 'no clear position' })}`] }).doc;
  for (let i = 0; i < 80; i++) for (let j = 0; j < sug.FAIL_THRESHOLD; j++) doc = sug.foldRun(doc, { report: { results: [{ ok: false, url: `https://dead${i}.example.gov/`, error: 'HTTP 404' }] } }).doc;
  const n = (ty) => doc.entries.filter((e) => e.type === ty).length;
  for (const ty of sug.SUGGESTION_TYPES) assert.equal(n(ty), sug.TYPE_CAPS[ty], `${ty}: ${n(ty)} kept, cap ${sug.TYPE_CAPS[ty]}`);
  assert.equal(n('url'), sug.TYPE_CAPS.url, 'urls survive the score / key / fail floods');
  assert.ok(doc.entries.length <= sug.MAX_ENTRIES);
  assert.ok(!doc.entries.some((e) => e.details.politician_id === 'keep'), 'the oldest score went first');
  // The overall limit drops the oldest across types.
  const mk = (type, i) => ({ ts: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(), type, details: { i } });
  const mixed = Array.from({ length: 12 }, (_, i) => mk(['url', 'score', 'key', 'fail'][i % 4], i));
  const pruned = sug.pruneEntries(mixed, { caps: { url: 2, score: 5, key: 5, fail: 5 }, max: 6 });
  assert.equal(pruned.length, 6);
  assert.deepEqual(pruned.map((e) => e.details.i), [6, 7, 8, 9, 10, 11], 'oldest dropped across all types');
  assert.ok(pruned.filter((e) => e.type === 'url').length <= 2);
});

await t('a score is logged once per politician + topic; again only when the position flips, with the previous position', () => {
  let r = sug.foldRun(null, { lines: [scoreLine('p', 'climate_action', 'support')] });
  assert.equal(r.added.length, 1);
  // Later runs: same pair + position, from the same page or another page — never again.
  for (let i = 0; i < 5; i++) {
    r = sug.foldRun(r.doc, { lines: [scoreLine('p', 'climate_action', 'support'), scoreLine('p', 'climate_action', 'support', `https://p.example.gov/other-${i}`)] });
    assert.equal(r.added.length, 0, `run ${i}: the same score does not reappear`);
  }
  // A cross-topic read from ANOTHER page never rewrites the held stance.
  r = sug.foldRun(r.doc, { lines: [scoreLine('p', 'climate_action', 'oppose', 'https://p.example.gov/new')] });
  assert.equal(r.added.length, 0, 'a conflicting cross-topic page does not rewrite the held stance');
  assert.equal(r.held.length, 1);
  assert.equal(r.doc.seen.score['p|climate_action'].position, 'support');
  // The same page re-read with a new position is a real flip.
  r = sug.foldRun(r.doc, { lines: [scoreLine('p', 'climate_action', 'oppose')] });
  assert.equal(r.added.length, 1, 'a flip on the same page is logged');
  assert.deepEqual([r.added[0].details.position, r.added[0].details.previous_position], ['oppose', 'support']);
  r = sug.foldRun(r.doc, { lines: [scoreLine('p', 'climate_action', 'oppose')] });
  assert.equal(r.added.length, 0, 'the flipped position is not repeated');
  assert.equal(r.doc.entries.filter((e) => e.type === 'score').length, 2);
  // A doc written by the older per-URL dedupe keeps its memory.
  const old = { entries: [], seen: { url: {}, key: {}, score: { 'q|tax_middle_class|https://q.example.gov/a': 'support', 'q|tax_middle_class|https://q.example.gov/b': 'oppose' } } };
  r = sug.foldRun(old, { lines: [scoreLine('q', 'tax_middle_class', 'oppose', 'https://q.example.gov/c')] });
  assert.equal(r.added.length, 0, 'an already-logged pair is not re-logged after the upgrade');
  assert.equal(r.doc.seen.score['q|tax_middle_class'].url, 'https://q.example.gov/c', 'the older stance adopts the agreeing source');
  r = sug.foldRun(r.doc, { lines: [scoreLine('q', 'tax_middle_class', 'support')] });
  assert.equal(r.added.length, 0, 'another cross-topic page does not flip it');
  r = sug.foldRun(r.doc, { lines: [scoreLine('q', 'tax_middle_class', 'support', 'https://q.example.gov/c')] });
  assert.equal(r.added[0].details.previous_position, 'oppose');
});

await t('cross-topic thrash: two issue pages scored onto one topic do not flip it back and forth (Doggett social_security)', () => {
  const ECON = 'https://doggett.house.gov/issues/growing-our-economy-0', HEALTH = 'https://doggett.house.gov/issues/healthcare-0';
  const cross = (page_topic, url, position) => `stance-score: cross-topic candidate ${JSON.stringify({ politician_id: 'lloyd_doggett', topic: 'social_security', page_topic, url, position, confidence: 0.8 })}`;
  let r = sug.foldRun(null, { lines: [cross('cost_living', ECON, 'oppose')] });
  assert.equal(r.added.length, 1);
  for (let i = 0; i < 10; i++) {
    r = sug.foldRun(r.doc, { lines: [cross('healthcare_costs', HEALTH, 'support')] });
    assert.equal(r.added.length, 0, `minute ${i}: the healthcare page does not rewrite it`);
    r = sug.foldRun(r.doc, { lines: [cross('cost_living', ECON, 'oppose')] });
    assert.equal(r.added.length, 0, `minute ${i}: nothing to re-log`);
  }
  assert.equal(r.doc.entries.filter((e) => e.type === 'score').length, 1, 'one record, no flip-flop');
  assert.equal(r.doc.seen.score['lloyd_doggett|social_security'].url, ECON);
  // An on-topic read (a page filed under the topic) outranks the cross-topic one, silently …
  const own = (url, position, confidence = 0.85) => `stance-score: candidate ${JSON.stringify({ politician_id: 'lloyd_doggett', topic: 'social_security', url, position, confidence })}`;
  r = sug.foldRun(r.doc, { lines: [own('https://doggett.house.gov/issues/social-security', 'support')] });
  assert.equal(r.added.length, 0);
  assert.deepEqual([r.doc.seen.score['lloyd_doggett|social_security'].position, r.doc.seen.score['lloyd_doggett|social_security'].on_topic], ['support', true]);
  // … and no cross-topic read rewrites it afterwards, not even the earlier page.
  r = sug.foldRun(r.doc, { lines: [cross('cost_living', ECON, 'oppose')] });
  assert.equal(r.added.length, 0);
  assert.equal(r.doc.seen.score['lloyd_doggett|social_security'].position, 'support');
  // A weaker on-topic page does not rewrite a stronger one.
  r = sug.foldRun(r.doc, { lines: [own('https://doggett.house.gov/other', 'oppose', 0.7)] });
  assert.equal(r.doc.seen.score['lloyd_doggett|social_security'].position, 'support');
  assert.equal(sug.shouldReplaceStance(null, { url: 'x' }), true);
});

await t('a url is logged once, never again', () => {
  let doc = sug.foldRun(null, { lines: [urlLine('once')] }).doc;
  for (let i = 0; i < sug.TYPE_CAPS.url + 10; i++) doc = sug.foldRun(doc, { lines: [urlLine(i)] }).doc;
  // Pruned from the visible log, but still remembered.
  assert.ok(!doc.entries.some((e) => e.details.url === 'https://p.example.gov/once'));
  const r = sug.foldRun(doc, { lines: [urlLine('once'), urlLine('ONCE'.toLowerCase())] });
  assert.equal(r.added.length, 0);
});

await t('the generated related-issues key list matches related-issues.js', () => {
  assert.deepEqual(RELATED_ISSUE_KEYS, relatedIssueKeysFromSource(readFileSync(path.join(root, 'related-issues.js'), 'utf8')), 'run node scripts/gen-related-issue-keys.mjs');
});

// ── The curator view ──
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const PEM = publicKey.export({ type: 'spki', format: 'pem' });
const KID = 'test-kid';
const authOpts = { getCerts: async () => ({ [KID]: PEM }) };
const token = (claims = {}) => {
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const body = `${enc({ alg: 'RS256', kid: KID, typ: 'JWT' })}.${enc({ aud: auth.FIREBASE_PROJECT_ID, iss: `https://securetoken.google.com/${auth.FIREBASE_PROJECT_ID}`, sub: 'uid1', exp: now + 600, email: 'Cdeluxxe@gmail.com', ...claims })}`;
  return `${body}.${crypto.sign('RSA-SHA256', Buffer.from(body), privateKey).toString('base64url')}`;
};
const call = (tok, qs = '') => api.handle(new Request(`https://politidex.fyi/api/admin/raw-ingest-suggestions${qs}`, { headers: tok ? { authorization: `Bearer ${tok}` } : {} }), { store: SHARED, auth: authOpts });
const SHARED = memStore();

await t('the API serves the entries newest first, only to the curator account', async () => {
  await runOnce(SHARED);
  assert.equal((await call(null)).status, 401, 'no token');
  assert.equal((await call('a.b.c')).status, 401, 'bad token');
  assert.equal((await call(token({ exp: 1 }))).status, 401, 'expired token');
  assert.equal((await call(token({ email: 'someone@example.com' }))).status, 403, 'another account');
  const forged = token().split('.'); forged[1] = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(forged[1], 'base64url')), email: 'cdeluxxe@gmail.com', sub: 'x' })).toString('base64url');
  assert.equal((await call(forged.join('.'))).status, 401, 'a tampered token fails the signature');
  const res = await call(token());
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const body = await res.json();
  assert.ok(body.entries.length >= 2);
  const ts = body.entries.map((e) => e.ts);
  assert.deepEqual(ts, [...ts].sort().reverse(), 'newest first');
  assert.ok(body.entries.some((e) => e.type === 'url') && body.entries.some((e) => e.type === 'score'));
  const onlyScores = await (await call(token(), '?type=score')).json();
  assert.ok(onlyScores.entries.length && onlyScores.entries.every((e) => e.type === 'score'));
});

// A tiny DOM for the /admin section script. `mounted: false` is a signed-out
// document: the gate never cloned the template, so none of the section's ids exist.
const makeDom = (mounted = true) => {
  const els = {};
  const BUTTONS = [];
  const el = (id) => (els[id] ||= { id, innerHTML: '', textContent: '', hidden: false, attrs: {}, listeners: {},
    setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; },
    addEventListener(t, f) { this.listeners[t] = f; },
    querySelectorAll() { return BUTTONS; } });
  for (const f of ['', 'url', 'score', 'key', 'fail']) { const b = el(`btn-${f || 'all'}`); b.attrs['data-filter'] = f; BUTTONS.push(b); }
  const appended = [];
  const document = { readyState: 'complete', addEventListener() {},
    getElementById: (id) => (mounted || id.startsWith('btn-') ? (mounted ? el(id) : null) : null),
    createElement: () => ({}), head: { appendChild(s) { appended.push(s); if (appended.hook) appended.hook(s); } } };
  return { els, document, appended };
};
const jsonRes = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const COVERAGE = (await imp('netlify/lib/raw-ingest-coverage.mjs')).coverageGaps({
  roster: [{ politician_id: 'a_one', name: 'A One', tier: 1 }, { politician_id: 'b_two', name: 'B Two', tier: 2 }],
  counts: { 'a_one|housing': { strong: 4 } }, frontier: { b_two: [{ topic: 'water' }] }, topics: ['housing', 'water'],
  now: new Date('2026-11-13T16:00:00.000Z') });
const runSection = async ({ user, mounted = true, fetchImpl, register } = {}) => {
  const dom = makeDom(mounted); const fetched = [];
  const ctx = {
    document: dom.document,
    auth: { currentUser: user || null },
    fetch: async (url, opts) => {
      fetched.push({ url, opts });
      if (fetchImpl) return fetchImpl(url, opts);
      const tok = (opts.headers.authorization || '').slice(7);
      return url === '/api/admin/raw-ingest-coverage' ? jsonRes(200, COVERAGE) : call(tok);
    },
    Promise, Date, Array, String, Number, JSON, isNaN, console, Object,
  };
  if (register) ctx.ISSUE_MAP = register;
  ctx.window = ctx;
  dom.appended.hook = (s) => { if (s.onload) { ctx.ISSUE_MAP = { israel_offensive_arms: { label: '🚀 Offensive Arms Sales to Israel' } }; s.onload(); } };
  vm.runInNewContext(readFileSync(path.join(root, 'admin-suggestions.js'), 'utf8'), ctx);
  for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r));
  return { ...dom, fetched, ctx };
};
const curator = () => ({ email: 'cdeluxxe@gmail.com', getIdToken: async () => token() });

await t('the /admin section shows the entries when mounted for the curator, newest first, with every filter and a count on each', async () => {
  const { els, fetched } = await runSection({ user: curator() });
  assert.equal(fetched[0].url, '/api/admin/raw-ingest-suggestions');
  assert.match(fetched[0].opts.headers.authorization, /^Bearer /, 'sends the Firebase ID token');
  // Default view is grouped; "Show every raw entry" gives one row per log entry.
  assert.ok(els['sg-list'].innerHTML.includes('data-group="politician"'), 'new URLs / scores group by politician by default');
  els['sg-raw'].listeners.change({ currentTarget: { checked: true } });
  const html = els['sg-list'].innerHTML;
  assert.ok(html.includes('data-type="url"') && html.includes('data-type="score"'), 'both entry types listed');
  assert.ok(html.includes('https://www.cornyn.senate.gov/key-issues/health-care/'), 'the discovered URL is shown');
  assert.ok(/john_cornyn<\/b> · border_security · <span class="sg-pos-support">support<\/span>/.test(html), 'the cross-topic score is shown');
  const kept = SHARED.data.get(sug.SUGGESTIONS_KEY).entries;
  assert.equal((html.match(/<li /g) || []).length, kept.length);
  assert.ok(/<time>/.test(html), 'timestamps are shown');
  assert.equal(els['sg-filters'].hidden, false);
  assert.match(els['sg-meta'].textContent, /newest first/);
  assert.match(els['btn-all'].textContent, new RegExp(`^All · ${kept.length}$`), 'the All count');
  for (const ty of ['url', 'score', 'key', 'fail']) assert.match(els[`btn-${ty}`].textContent, new RegExp(` · ${kept.filter((e) => e.type === ty).length}`), `the ${ty} count`);
  // The filter narrows the list, and the pressed state follows it.
  els['btn-score'].listeners.click({ currentTarget: els['btn-score'] });
  assert.ok(!els['sg-list'].innerHTML.includes('data-type="url"'));
  assert.equal(els['btn-score'].attrs['aria-pressed'], 'true');
  assert.equal(els['btn-all'].attrs['aria-pressed'], 'false');
  els['btn-fail'].listeners.click({ currentTarget: els['btn-fail'] });
  assert.match(els['sg-note'].textContent, /No entries of this type/);
});

await t('every entry type renders its details (url, score with its flip, key, failing source)', async () => {
  const { ctx } = await runSection({ user: curator() });
  const r = ctx.PDXAdminSuggestions.renderEntry;
  const url = r({ ts: '2026-11-13T00:00:00Z', type: 'url', details: { politician_id: 'p1', topic: 'housing', source_type: 'campaign', url: 'https://x.test/a' } });
  assert.ok(url.includes('p1') && url.includes('housing') && url.includes('campaign') && url.includes('href="https://x.test/a"'));
  const sc = r({ ts: '2026-11-13T00:00:00Z', type: 'score', details: { politician_id: 'p1', topic: 'water', position: 'oppose', confidence: 0.8, page_topic: 'housing', previous_position: 'support', url: 'https://x.test/b' } });
  assert.ok(sc.includes('sg-pos-oppose') && sc.includes('from a housing page') && sc.includes('was support') && sc.includes('0.8'));
  const fl = r({ ts: '2026-11-13T00:00:00Z', type: 'fail', details: { consecutive_failures: 4, first_failed_at: '2026-11-12T00:00:00Z', last_error: 'HTTP 404', url: 'https://x.test/c' } });
  assert.ok(fl.includes('<b>4</b> failed pulls in a row') && fl.includes('HTTP 404') && fl.includes('href="https://x.test/c"'));
  const key = r({ ts: '2026-11-13T00:00:00Z', type: 'key', details: { key: 'k1', note: 'a note' } });
  assert.ok(key.includes('k1') && key.includes('a note'));
  assert.ok(!key.includes('sg-badge'), 'no shipped mark until the register has loaded');
});

await t('a new key is marked SHIPPED when the issue register already has it, and "not in register" when it does not', async () => {
  const entries = [
    { ts: '2026-11-13T03:00:00Z', type: 'key', details: { key: 'housing', note: 'used by the scorer but not in the related-issues map' } },
    { ts: '2026-11-13T02:00:00Z', type: 'key', details: { key: 'brand_new_topic', note: 'used by the scorer but not in the related-issues map' } },
    { ts: '2026-11-13T01:00:00Z', type: 'url', details: { politician_id: 'p', topic: 't', source_type: 's', url: 'https://x.test/u' } },
  ];
  const fetchImpl = async (url) => (url === '/api/admin/raw-ingest-coverage' ? jsonRes(200, COVERAGE) : jsonRes(200, { updated_at: null, total: 3, max: 400, entries }));
  const { els, appended } = await runSection({ user: curator(), fetchImpl, register: { housing: { label: '🏠 Housing Affordability' } } });
  assert.equal(appended.length, 0, 'the register is already on the page, so issue-map.js is not fetched again');
  els['btn-key'].listeners.click({ currentTarget: els['btn-key'] });
  const html = els['sg-list'].innerHTML;
  assert.match(html, /housing<\/b><span class="sg-badge" data-shipped="yes">Shipped<\/span>/);
  assert.match(html, /brand_new_topic<\/b><span class="sg-badge" data-shipped="no">Not in register<\/span>/);
  assert.ok(html.includes('In the issue register as “Housing Affordability”'));
  assert.match(els['btn-key'].textContent, /New keys · 2 \(1 shipped\)/);
});

await t('with no register on the page, issue-map.js is fetched once (admin only) and the marks appear after it loads', async () => {
  const entries = [{ ts: '2026-11-13T03:00:00Z', type: 'key', details: { key: 'israel_offensive_arms', note: 'n' } }];
  const fetchImpl = async (url) => (url === '/api/admin/raw-ingest-coverage' ? jsonRes(200, COVERAGE) : jsonRes(200, { updated_at: null, total: 1, max: 400, entries }));
  const { els, appended } = await runSection({ user: curator(), fetchImpl });
  assert.equal(appended.length, 1, 'one script injected, not one per view');
  assert.equal(appended[0].src, '/issue-map.js');
  assert.match(els['sg-list'].innerHTML, /data-shipped="yes">Shipped/);
  // A section with no key entries never pulls the 160 KB register for the log alone.
  const none = await runSection({ user: curator(), fetchImpl: async (url) => (url === '/api/admin/raw-ingest-coverage' ? jsonRes(500, {}) : jsonRes(200, { entries: [{ ts: '2026-11-13T03:00:00Z', type: 'url', details: { url: 'https://x.test' } }] })) });
  assert.equal(none.appended.length, 0);
});


// Entries shaped like the live failing log: several pages on one host, "host skipped" echoes.
const FAIL = (n, url, err, run, extra = {}) => ({ ts: `2026-12-03T${String(20 - n).padStart(2, '0')}:00:00Z`, type: 'fail', details: { url, consecutive_failures: run, first_failed_at: '2026-12-01T10:00:00Z', last_error: err, ...extra } });
const ECHO = (host, cls) => `host skipped — ${host} failed (${cls}) earlier in this run`;
const FAILING = [
  FAIL(1, 'https://www.king.senate.gov/issues/health', 'HTTP 403 (http_403)', 6),
  FAIL(2, 'https://www.king.senate.gov/issues/energy', ECHO('king.senate.gov', 'http_403'), 3),
  FAIL(3, 'https://www.king.senate.gov/issues/taxes', 'HTTP 403 (http_403)', 5),
  FAIL(4, 'https://www.murray.senate.gov/issues/housing', 'fetch failed (dns: ENOTFOUND: getaddrinfo ENOTFOUND www.murray.senate.gov)', 4),
  FAIL(5, 'https://murray.senate.gov/issues/water', ECHO('murray.senate.gov', 'dns'), 3),
  FAIL(6, 'https://dancoxforgovernor.com/issues', 'The operation was aborted due to timeout (timeout: no response before the fetch deadline)', 3),
  FAIL(7, 'https://old.example.test/page', 'HTTP 404', 3),
];
await t('Failing groups by host: one row per host with the latest error, page count, reason type, and "host skipped" echoes folded in', async () => {
  const fetchImpl = async (url) => (url === '/api/admin/raw-ingest-coverage' ? jsonRes(200, COVERAGE) : jsonRes(200, { updated_at: '2026-12-03T21:00:00Z', total: 7, max: 400, entries: FAILING }));
  const { els, ctx } = await runSection({ user: curator(), fetchImpl });
  els['btn-fail'].listeners.click({ currentTarget: els['btn-fail'] });
  const html = els['sg-list'].innerHTML;
  const rows = html.match(/<li class="sg-item"[^>]*data-group="host"/g) || [];
  assert.equal(rows.length, 4, 'king, murray, dancoxforgovernor, old.example → four host rows from seven entries');
  assert.match(els['btn-fail'].textContent, /^Failing · 7 · 4 hosts$/);
  const king = html.slice(html.indexOf('data-host="king.senate.gov"'), html.indexOf('data-host="murray.senate.gov"'));
  assert.ok(king.includes('data-reason="http_403">403 blocked'), 'reason type');
  assert.ok(king.includes('3 pages failing') && king.includes('up to <b>6</b> failed pulls in a row'), 'page count and longest streak');
  assert.ok(king.includes('1 “host skipped” echo folded in'), 'the echo is folded in, not a row of its own');
  assert.ok(king.includes('Latest: HTTP 403 (http_403)'), 'the latest REAL error is shown, not the echo');
  const murray = html.slice(html.indexOf('data-host="murray.senate.gov"'), html.indexOf('data-host="dancoxforgovernor.com"'));
  assert.ok(murray.includes('data-reason="dns">DNS: host not found') && murray.includes('2 pages failing'), 'www. and bare host are one host');
  assert.ok(html.includes('data-reason="timeout">timeout') && html.includes('data-reason="http_404">404 not found'));
  assert.ok(!/<li class="sg-item"[^>]*>(?:(?!<\/li>).)*Latest: host skipped/s.test(html), 'no row leads with an echo when a real error exists');
  // Raw view keeps every entry.
  els['sg-raw'].listeners.change({ currentTarget: { checked: true } });
  assert.equal((els['sg-list'].innerHTML.match(/<li class="sg-item"/g) || []).length, 7);
  // Only echoes for a host → its row still shows the reason from the echo.
  const rows2 = ctx.PDXAdminSuggestions.buildRows([FAIL(1, 'https://only-echo.test/a', ECHO('only-echo.test', 'http_5xx'), 3)], false);
  assert.equal(rows2[0].kind, 'failcard');
  assert.equal(JSON.stringify(rows2[0].groups[0].classes), '["http_5xx"]');
});

await t('digest: all failing hosts fold into ONE "Sites having trouble" card with host, error type, pages and cooldown', async () => {
  const fetchImpl = async (url) => (url === '/api/admin/raw-ingest-coverage' ? jsonRes(200, COVERAGE) : jsonRes(200, { updated_at: '2026-12-03T21:00:00Z', total: 7, max: 400, entries: FAILING }));
  const { els } = await runSection({ user: curator(), fetchImpl });
  els['btn-fail'].listeners.click({ currentTarget: els['btn-fail'] });
  const html = els['sg-list'].innerHTML;
  assert.equal((html.match(/data-group="sites"/g) || []).length, 1, 'one card');
  assert.match(html, /Sites having trouble/);
  assert.match(html, /<b>4<\/b> sites · <b>/);
  assert.equal((html.match(/data-host-line="/g) || []).length, 4, 'one compact line per host');
  assert.match(html, /data-host-line="king\.senate\.gov"><b>king\.senate\.gov<\/b> <span class="sg-badge" data-reason="http_403">403 blocked<\/span>[^]*?3 pages failing/);
});

await t('digest: cross-topic scores fold into one collapsible card per day, with counts; New keys get one compact list in All', async () => {
  const sc = (i, day, pid, pos) => ({ ts: day + 'T15:00:00', type: 'score', details: { politician_id: pid, topic: 't' + i, position: pos, confidence: 'high', url: 'https://x.gov/' + i } });
  const entries = [sc(1, '2026-12-11', 'a', 'support'), sc(2, '2026-12-11', 'a', 'oppose'), sc(3, '2026-12-11', 'b', 'support'), sc(4, '2026-12-10', 'c', 'support'),
    { ts: '2026-12-11T10:00:00', type: 'key', details: { key: 'gun_control', count: 3, people: ['p'], people_count: 1, urls: [], fit: { family: 'guns', maybe_key: 'gun_rights', basis: 'existing_key' } } },
    { ts: '2026-12-11T09:00:00', type: 'key', details: { key: 'energy_grid', count: 1, people: ['p'], people_count: 1, urls: [] } }];
  const fetchImpl = async (url) => (url === '/api/admin/raw-ingest-coverage' ? jsonRes(200, COVERAGE) : jsonRes(200, { updated_at: null, total: 6, max: 450, entries }));
  const { els } = await runSection({ user: curator(), fetchImpl });
  const html = els['sg-list'].innerHTML;
  assert.equal((html.match(/data-group="day"/g) || []).length, 2, 'two days, two digests');
  assert.match(html, /data-day="2026-12-11"[^]*?<b>3<\/b> reads · <b>2<\/b> politicians · <span class="sg-pos-support">2 support<\/span> · <span class="sg-pos-oppose">1 oppose/);
  assert.match(html, /<details class="sg-more" data-digest="score">/);
  assert.equal((html.match(/data-group="keys"/g) || []).length, 1, 'one compact key list');
  assert.match(html, /data-key-line="gun_control">[^]*?3 pages[^]*?fits under Gun Rights &amp; Gun Control \/ maybe same as gun_rights/);
  els['btn-key'].listeners.click({ currentTarget: els['btn-key'] });
  assert.match(els['sg-list'].innerHTML, /<summary>Draft key/, 'the New keys filter still has the full rows');
});

await t('failInfo reads the reason from the error text, including older entries with no class tag', async () => {
  const { ctx } = await runSection({ user: curator() });
  const f = ctx.PDXAdminSuggestions.failInfo;
  assert.equal(f('HTTP 403 (http_403)', 'https://a.test/x').cls, 'http_403');
  assert.equal(f('HTTP 503', 'https://a.test/x').cls, 'http_5xx');
  assert.equal(f('HTTP 410', 'https://a.test/x').cls, 'http_404');
  assert.equal(f('fetch failed (dns: ENOTFOUND)', 'https://a.test/x').cls, 'dns');
  assert.equal(f('fetch failed (network)', 'https://a.test/x').cls, 'network');
  assert.equal(f('empty body', 'https://a.test/x').cls, 'empty');
  assert.deepEqual({ ...f(ECHO('www.B.test', 'tls'), 'https://b.test/x') }, { cls: 'tls', echo: true, host: 'b.test' });
  assert.equal(f('', 'https://www.a.test/x').host, 'a.test');
});

await t('New URLs and Scores group by politician when there are two or more; a lone entry stays a plain row', async () => {
  const U = (m, pid, topic, url) => ({ ts: `2026-12-03T10:${String(m).padStart(2, '0')}:00Z`, type: 'url', details: { politician_id: pid, topic, source_type: 'campaign', url } });
  const S = (m, pid, topic, position, extra = {}) => ({ ts: `2026-12-03T09:${String(m).padStart(2, '0')}:00Z`, type: 'score', details: { politician_id: pid, topic, position, confidence: 0.8, url: `https://x.test/${m}`, ...extra } });
  const entries = [U(9, 'ann', 'housing', 'https://a.test/1'), U(8, 'ann', 'water', 'https://a.test/2'), U(7, 'bob', 'housing', 'https://b.test/1'),
    S(9, 'ann', 'water', 'support'), S(8, 'ann', 'tax_middle_class', 'oppose', { page_topic: 'housing', previous_position: 'support' }), S(7, 'cat', 'water', 'support')];
  const fetchImpl = async (url) => (url === '/api/admin/raw-ingest-coverage' ? jsonRes(200, COVERAGE) : jsonRes(200, { updated_at: null, total: 6, max: 400, entries }));
  const { els } = await runSection({ user: curator(), fetchImpl });
  const html = els['sg-list'].innerHTML;
  assert.equal((html.match(/data-group="politician"/g) || []).length, 2, 'ann URLs + ann scores');
  assert.ok(html.includes('<b>ann</b> · 2 new URLs') && html.includes('topics: housing, water'));
  assert.ok(html.includes('<b>ann</b> · 2 cross-topic reads') && html.includes('1 support') && html.includes('1 oppose'));
  assert.ok(html.includes('from a housing page · was support'), 'details survive inside the group');
  assert.ok(html.includes('data-type="url"') && html.includes('b.test/1') && html.includes('<b>cat</b>'), 'lone entries stay plain');
  els['sg-raw'].listeners.change({ currentTarget: { checked: true } });
  assert.ok(!els['sg-list'].innerHTML.includes('data-group='), 'raw view is ungrouped');
  assert.equal((els['sg-list'].innerHTML.match(/<li class="sg-item"/g) || []).length, 6);
});

await t('an empty New keys tab says why, in plain words, with when the last run was', async () => {
  const entries = [{ ts: '2026-12-03T10:00:00Z', type: 'url', details: { politician_id: 'p', topic: 't', source_type: 's', url: 'https://x.test/u' } }];
  const fetchImpl = async (url) => (url === '/api/admin/raw-ingest-coverage' ? jsonRes(200, COVERAGE) : jsonRes(200, { updated_at: '2026-12-03T21:00:00Z', total: 1, max: 400, entries }));
  const { els } = await runSection({ user: curator(), fetchImpl, register: { a: { label: 'A' }, b: { label: 'B' } } });
  els['btn-key'].listeners.click({ currentTarget: els['btn-key'] });
  const n = els['sg-note'].textContent;
  assert.match(n, /^No new keys proposed yet\./);
  assert.match(n, /takes a position on something no issue key covers/);
  assert.match(n, /Nothing found yet; the register has 2 keys · last run /);
  assert.match(n, /ISSUE_KEYS\.md/);
  assert.match(n, /this log holds 1 entry, oldest /);
  assert.equal(els['sg-note'].hidden, false);
  els['btn-fail'].listeners.click({ currentTarget: els['btn-fail'] });
  assert.match(els['sg-note'].textContent, /^No entries of this type/);
});

await t('the coverage-gaps panel reads /api/admin/raw-ingest-coverage and shows totals, thresholds and all three lists', async () => {
  const { els, fetched } = await runSection({ user: curator() });
  const hit = fetched.find((f) => f.url === '/api/admin/raw-ingest-coverage');
  assert.ok(hit, 'the existing coverage endpoint is called');
  assert.match(hit.opts.headers.authorization, /^Bearer /);
  const html = els['cg-body'].innerHTML;
  assert.ok(html.includes('data-cg-list="topics"') && html.includes('data-cg-list="politicians"') && html.includes('data-cg-list="frontier"'));
  assert.ok(html.includes('<b>water</b>') && html.includes('B Two') && !html.includes('A One'), 'topic rows, and only the thin politician (A One has 4 strong items)');
  assert.ok(html.includes(`under ${COVERAGE.thresholds.min_politicians_per_topic} politicians`), 'the threshold is stated');
  assert.ok(html.includes('data-cg="Roster"'), 'totals are shown');
  assert.match(els['cg-meta'].textContent, /^Generated /);
  assert.ok(!/<script|onerror/i.test(html));
});

await t('one panel failing does not take the other down; errors read as plain sentences', async () => {
  const a = await runSection({ user: curator(), fetchImpl: async (url) => (url === '/api/admin/raw-ingest-coverage' ? jsonRes(500, {}) : call(token())) });
  assert.match(a.els['cg-body'].innerHTML, /Could not load the coverage gaps \(HTTP 500\)/);
  assert.ok(a.els['sg-list'].innerHTML.includes('data-type="url"'), 'the log still shows');
  const b = await runSection({ user: curator(), fetchImpl: async (url) => (url === '/api/admin/raw-ingest-coverage' ? jsonRes(200, COVERAGE) : jsonRes(500, {})) });
  assert.match(b.els['sg-note'].textContent, /Could not load the suggestions log \(HTTP 500\)/);
  assert.ok(b.els['cg-body'].innerHTML.includes('data-cg-list="topics"'), 'the gaps still show');
});

await t('a signed-out document and a non-curator get nothing: no fetch from an unmounted section, 403 from the server', async () => {
  const guest = await runSection({ user: null, mounted: false });
  assert.equal(guest.fetched.length, 0, 'an unmounted section fetches nothing');
  assert.equal(guest.els['sg-list'], undefined);
  const noUser = await runSection({ user: null });
  assert.equal(noUser.fetched.length, 0);
  assert.match(noUser.els['sg-note'].textContent, /Sign in as the curator/);
  const other = await runSection({ user: { email: 'x@example.com', getIdToken: async () => token({ email: 'x@example.com' }) }, fetchImpl: async (url, opts) => jsonRes(403, { error: 'not the curator account' }) });
  assert.match(other.els['sg-note'].textContent, /curator account only/);
  assert.match(other.els['cg-body'].innerHTML, /curator account only/);
  assert.equal((await call(token({ email: 'x@example.com' }))).status, 403);
  // Entry text is escaped.
  const li = other.ctx.PDXAdminSuggestions.renderEntry({ ts: '2026-11-13T00:00:00Z', type: 'key', details: { key: '<img src=x onerror=alert(1)>', note: 'n' } });
  assert.ok(!li.includes('<img'), 'markup in an entry is escaped');
  assert.ok(!other.ctx.PDXAdminSuggestions.renderCoverage({ topics_under_politicians: [{ topic: '<img src=x>', politicians: 0 }] }).includes('<img'), 'markup in a coverage row is escaped');
});

await t('the page is folded into /admin: no standalone page, a 301 to /admin#suggestions, same gate, not precached', () => {
  const toml = readFileSync(path.join(root, 'netlify.toml'), 'utf8');
  const admin = readFileSync(path.join(root, 'admin.html'), 'utf8');
  assert.ok(!existsSync(path.join(root, 'admin-suggestions.html')), 'admin-suggestions.html is removed');
  assert.match(toml, /from = "\/admin\/suggestions"\s*\n\s*to = "\/admin#suggestions"\s*\n\s*status = 301/);
  assert.match(toml, /from = "\/admin-suggestions\.html"\s*\n\s*to = "\/admin#suggestions"\s*\n\s*status = 301/);
  assert.ok(!/to = "\/admin-suggestions\.html"/.test(toml), 'nothing serves the old page any more');
  assert.match(toml, /for = "\/admin\/suggestions"\s*\n\s*\[headers\.values\]\s*\n\s*X-Robots-Tag = "noindex, nofollow"/);
  const tplOpen = admin.indexOf('<template id="pdx-admin-tools">'), tplClose = admin.indexOf('</template>', tplOpen);
  const at = admin.indexOf('<section id="suggestions"');
  assert.ok(at > tplOpen && at < tplClose, 'the section is inside the gated template');
  assert.ok(at > admin.indexOf('<section id="vr-health"') && at < admin.indexOf('<section id="politician-manager"'), 'after Engine Health');
  assert.ok(admin.indexOf('src="/admin-suggestions.js"') > at && admin.indexOf('src="/admin-suggestions.js"') < tplClose, 'its controller is inside the template too');
  assert.ok(!/<script[^>]*admin-suggestions/.test(admin.slice(0, tplOpen)), 'the controller is not loaded outside the template');
  assert.ok(!readFileSync(path.join(root, 'admin-suggestions.js'), 'utf8').includes('ADMIN_EMAILS'), 'the allow-list still has exactly one owner, admin.html');
  const sw = readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.ok(!sw.includes('admin-suggestions'), 'not in the service worker');
  assert.match(readFileSync(path.join(root, 'netlify/functions/raw-ingest-suggestions.mts'), 'utf8'), /path: "\/api\/admin\/raw-ingest-suggestions"/);
  assert.match(readFileSync(path.join(root, 'netlify/functions/raw-ingest-coverage.mts'), 'utf8'), /path: "\/api\/admin\/raw-ingest-coverage"/);
});

await t('host cooldowns: the API lists only the hosts cooling down now, and a missing host-health doc just means no chips', async () => {
  const hh = { cycle: 1, hosts: {}, cooldowns: { 'a.gov': { until: new Date(Date.now() + 86400000).toISOString(), strikes: 2, cls: 'http_403', last_error: 'HTTP 403' }, 'old.gov': { until: '2020-01-01T00:00:00Z', strikes: 1 } } };
  const get = (rot) => api.handle(new Request('https://politidex.fyi/api/admin/raw-ingest-suggestions', { headers: { authorization: `Bearer ${token()}` } }), { store: SHARED, auth: authOpts, rotationStore: rot }).then((r) => r.json());
  const ok = await get({ get: async () => hh });
  assert.deepEqual(ok.host_cooldowns.map((c) => c.host), ['a.gov']);
  assert.equal(ok.host_cooldowns[0].strikes, 2);
  assert.deepEqual((await get({ get: async () => { throw new Error('blob down'); } })).host_cooldowns, []);
  assert.deepEqual((await get({ get: async () => null })).host_cooldowns, []);
});

await t('host cooldowns: a Failing host row shows a "cooling down until" chip, only for hosts the API named', () => {
  const S = global.window?.PDXAdminSuggestions || null;
  const src = readFileSync(path.join(root, 'admin-suggestions.js'), 'utf8');
  assert.match(src, /cooling down until/); assert.match(src, /data-cooldown/);
  assert.match(readFileSync(path.join(root, 'admin.html'), 'utf8'), /sg-badge\[data-cooldown\]/);
});


// ── "no good key" signal: the unplaced line → one ranked entry per suggested key ──
const unplacedLine = (pid, key, url, extra = {}) => `stance-score: unplaced ${JSON.stringify({ politician_id: pid, url, page_topic: 'cost_living', suggested_key: key, family: 'climate_energy', family_basis: 'nearest_key', nearest_key: 'water', parent: 'water', sentences: 2, cue: 'oppose', sample: 'I oppose draining the lake.', ...extra })}`;

await t('an unplaced line becomes ONE key entry per suggested key: pages, people, 3 example urls, family and parent', () => {
  let r = sug.foldRun(null, { lines: [unplacedLine('a', 'lake_levels', 'https://a.example.gov/1')], now: new Date('2026-12-04T10:00:00Z') });
  assert.equal(r.added.length, 1);
  assert.equal(r.added[0].type, 'key');
  const d = r.added[0].details;
  assert.deepEqual([d.key, d.count, d.people_count, d.family, d.parent, d.nearest_key], ['lake_levels', 1, 1, 'climate_energy', 'water', 'water']);
  r = sug.foldRun(r.doc, { lines: [unplacedLine('a', 'lake_levels', 'https://a.example.gov/2'), unplacedLine('b', 'lake_levels', 'https://b.example.gov/1'),
    unplacedLine('c', 'lake_levels', 'https://c.example.gov/1'), unplacedLine('d', 'lake_levels', 'https://d.example.gov/1')], now: new Date('2026-12-04T11:00:00Z') });
  assert.equal(r.added.length, 0, 'an update is not a new entry');
  const keys = r.doc.entries.filter((e) => e.type === 'key');
  assert.equal(keys.length, 1, 'still one row for the key');
  const k = keys[0].details;
  assert.deepEqual([k.count, k.people_count, k.people], [5, 4, ['a', 'b', 'c', 'd']]);
  assert.equal(k.urls.length, sug.MAX_EXAMPLE_URLS, 'at most 3 example urls');
  assert.deepEqual([k.first_ts, k.last_ts, keys[0].ts], ['2026-12-04T10:00:00.000Z', '2026-12-04T11:00:00.000Z', '2026-12-04T11:00:00.000Z']);
});

await t('a page is counted once per suggested key, so the crawler re-reading it does not inflate the count', () => {
  const line = unplacedLine('a', 'lake_levels', 'https://a.example.gov/1');
  let r = sug.foldRun(null, { lines: [line, line] });
  for (let i = 0; i < 5; i++) r = sug.foldRun(r.doc, { lines: [line] });
  assert.equal(r.doc.entries.find((e) => e.type === 'key').details.count, 1);
  const other = sug.foldRun(r.doc, { lines: [unplacedLine('a', 'lake_levels', 'HTTPS://A.example.gov/1')] });
  assert.equal(other.doc.entries.find((e) => e.type === 'key').details.count, 1, 'url case does not matter');
  const two = sug.foldRun(r.doc, { lines: [unplacedLine('a', 'other_topic', 'https://a.example.gov/1')] });
  assert.equal(two.doc.entries.filter((e) => e.type === 'key').length, 2, 'the same page can back two different suggested keys');
});

await t('an unplaced line is not a suggestion when the key is already in the register, or when it is malformed', () => {
  const placed = sug.foldRun(null, { lines: [unplacedLine('a', 'housing', 'https://a.example.gov/1')] });
  assert.equal(placed.added.length, 0, 'housing is a key the related-issues map already names');
  const bad = [
    'stance-score: unplaced {not json}', 'stance-score: unplaced {"politician_id":"a","url":"u","suggested_key":"Bad Key!"}',
    'stance-score: unplaced {"url":"u","suggested_key":"fine_key"}', 'stance-score: unplaced {"politician_id":"a","suggested_key":"fine_key"}',
  ];
  assert.equal(sug.foldRun(null, { lines: bad }).added.length, 0);
  assert.deepEqual(sug.parseRunLines(bad).unplaced, []);
});

await t('unplaced lines never touch the url / score / fail logic, and parseRunLines still reads the others as before', () => {
  const lines = [urlLine(1), scoreLine('p', 'climate_action', 'support'), unplacedLine('a', 'lake_levels', 'https://a.example.gov/1')];
  const r = sug.foldRun(null, { lines });
  assert.deepEqual(r.added.map((e) => e.type).sort(), ['key', 'score', 'url']);
  const parsed = sug.parseRunLines(lines);
  assert.equal(parsed.urls.length, 1); assert.equal(parsed.scores.length, 1); assert.equal(parsed.unplaced.length, 1);
});

await t('the key cap (100) keeps the most recently seen suggestions; a repeat moves a key to the front', () => {
  let doc = null;
  for (let i = 0; i < 120; i++) doc = sug.foldRun(doc, { lines: [unplacedLine('p', `topic_${String(i).padStart(3, '0')}`, `https://p.example.gov/${i}`)], now: new Date(Date.UTC(2026, 11, 1, 0, i)) }).doc;
  assert.equal(doc.entries.filter((e) => e.type === 'key').length, sug.TYPE_CAPS.key);
  assert.ok(!doc.entries.some((e) => e.details.key === 'topic_000'), 'the oldest was dropped');
  doc = sug.foldRun(doc, { lines: [unplacedLine('q', 'topic_050', 'https://q.example.gov/1')], now: new Date(Date.UTC(2026, 11, 2)) }).doc;
  assert.equal(doc.entries[doc.entries.length - 1].details.key, 'topic_050');
  assert.equal(doc.entries[doc.entries.length - 1].details.count, 2);
});

await t('the memory of counted pages is capped and an older doc without it loads clean', () => {
  const old = { entries: [], seen: { url: {}, key: {}, score: {} } };
  const d = sug.normaliseDoc(old);
  assert.deepEqual(d.seen.unplaced, {});
  assert.deepEqual(Object.keys(sug.emptyDoc().seen).sort(), ['key', 'score', 'unplaced', 'url']);
  assert.ok(sug.MAX_SEEN_UNPLACED <= 5000);
});

await t('admin: New keys is ranked by pages, shows family / parent / people / examples / SHIPPED and a Draft key checklist', async () => {
  const mk = (key, count, people, extra = {}) => ({ ts: '2026-12-04T10:00:00Z', type: 'key', details: { key, note: 'n', family: 'climate_energy', family_basis: 'nearest_key', parent: 'water', nearest_key: 'water', count, people: Array.from({ length: people }, (_, i) => `pol_${i}`), people_count: people, urls: ['https://a.example.gov/1', 'https://b.example.gov/2'], sample: 'I oppose draining the lake.', first_ts: '2026-12-01T00:00:00Z', last_ts: '2026-12-04T10:00:00Z', ...extra } });
  const entries = [mk('rare_topic', 1, 1, { parent: null, family_basis: 'page_topic' }), mk('housing', 4, 2), mk('lake_levels', 9, 5), { ts: '2026-12-04T09:00:00Z', type: 'key', details: { key: 'old_style_key', note: 'used by the scorer but not in the related-issues map' } }];
  const fetchImpl = async (url) => (url === '/api/admin/raw-ingest-coverage' ? jsonRes(200, COVERAGE) : jsonRes(200, { updated_at: null, total: 4, max: 450, entries }));
  const { els } = await runSection({ user: curator(), fetchImpl, register: { housing: { label: '🏠 Housing Affordability' } } });
  els['btn-key'].listeners.click({ currentTarget: els['btn-key'] });
  const html = els['sg-list'].innerHTML;
  const order = ['lake_levels', 'housing', 'rare_topic', 'old_style_key'].map((k) => html.indexOf(`<b>${k}</b>`));
  assert.ok(order.every((n) => n >= 0) && order.every((n, i) => !i || n > order[i - 1]), `ranked most pages first, older-style entries last: ${order}`);
  assert.match(html, /<b>9<\/b> pages · <b>5<\/b> politicians/);
  assert.match(html, /Suggested family: <b>Climate, Energy &amp; Land<\/b> · parent: <b>water<\/b>/);
  assert.match(html, /data-recurs="yes">Recurring/, '3+ people is marked recurring');
  assert.equal((html.match(/data-recurs="yes"/g) || []).length, 1, 'only the 5-person key recurs; the 2-person and 1-person ones do not');
  assert.match(html, /housing<\/b><span class="sg-badge" data-shipped="yes">Shipped/, 'the SHIPPED mark still works on a suggested key');
  assert.match(html, /rare_topic<\/b><span class="sg-badge" data-shipped="no">Not in register/);
  assert.match(html, /<summary>People \(5\)<\/summary>/);
  assert.match(html, /<summary>Example pages \(2\)<\/summary>/);
  assert.match(html, /e\.g\. “I oppose draining the lake\.”/);
  assert.match(html, /<summary>Draft key<\/summary>/, 'a recurring key has a plain Draft key summary');
  assert.match(html, /<summary>Draft key \(not yet recurring\)<\/summary>/);
  assert.match(html, /re-tag already-mapped bills/, 'the checklist names the bill backfill');
  assert.match(html, /rules-version bump, which needs the owner/, 'and the Locker re-read rule');
  assert.match(html, /\(parent:\)|<code>parent:<\/code>/);
  assert.match(html, /href="https:\/\/github\.com\/Cdeluxxe\/PolitiDex-org\/blob\/main\/ISSUE_KEYS\.md"/);
  assert.match(html, /From the page topic, a weaker guess|from the page topic, a weaker guess/);
  assert.match(html, /old_style_key<\/b>/, 'an older-style key entry (no count) still renders');
  assert.match(els['btn-key'].textContent, /New keys · 4 \(1 shipped\)/);
  els['sg-raw'].listeners.change({ currentTarget: { checked: true } });
  assert.ok(els['sg-list'].innerHTML.indexOf('<b>rare_topic</b>') < els['sg-list'].innerHTML.indexOf('<b>lake_levels</b>'), 'the raw view keeps log order (not ranked)');
});

await t('admin: markup in a suggested key, sample, people, family or url is escaped, and only http(s) urls become links', async () => {
  const { ctx } = await runSection({ user: curator(), fetchImpl: async (url) => jsonRes(url === '/api/admin/raw-ingest-coverage' ? 500 : 200, { entries: [] }) });
  const li = ctx.PDXAdminSuggestions.renderEntry({ ts: '2026-12-04T00:00:00Z', type: 'key', details: { key: '<img src=x onerror=1>', count: 2, people: ['<b>p'], people_count: 1,
    urls: ['javascript:alert(1)', '<img src=y>'], sample: '<script>x</script>', family: '<i>', parent: '<u>', nearest_key: '<s>' } });
  for (const bad of ['<img', '<script', '<b>p', '<u>', '<s>']) assert.ok(!li.includes(bad), `${bad} is escaped`);
  assert.ok(!li.includes('href="javascript:'), 'javascript: is not linked');
});

await t('admin: a suggested key shows the fold-in hint "Likely fits under <family> / maybe same as <key>"', async () => {
  const { ctx } = await runSection({ user: curator(), fetchImpl: async (url) => jsonRes(url === '/api/admin/raw-ingest-coverage' ? 500 : 200, { entries: [] }) });
  const li = ctx.PDXAdminSuggestions.renderEntry({ ts: '2026-12-11T00:00:00Z', type: 'key', details: { key: 'gun_control', count: 2, people: ['p'], people_count: 1, urls: [], fit: { family: 'guns', maybe_key: 'gun_rights', basis: 'existing_key' } } });
  assert.match(li, /Likely fits under <b>Gun Rights &amp; Gun Control<\/b> \/ maybe same as <b>gun_rights<\/b>/);
  const famOnly = ctx.PDXAdminSuggestions.renderEntry({ ts: '2026-12-11T00:00:00Z', type: 'key', details: { key: 'hiv_prevention', count: 1, people: ['p'], people_count: 1, urls: [], fit: { family: 'healthcare', maybe_key: null, basis: 'word_hint' } } });
  assert.match(famOnly, /Likely fits under <b>Healthcare Costs &amp; Access<\/b><\/div>/);
});

await t('junk New-key rows (person names, procedural leftovers, verb-led fragments) are hidden in the admin log, and real topics stay', () => {
  const mk = (key, sample) => ({ ts: '2026-12-04T23:31:00Z', type: 'key', details: { key, note: sug.UNPLACED_NOTE, sample, count: 1, people: ['p'], people_count: 1, urls: ['https://x.gov/1'] } });
  const junk = [
    mk('donald_trump', 'I have voted for Donald Trump all three times'),
    mk('discharging', 'I voted against discharging S.'),
    mk('better_uphold', 'I introduced a bill to better uphold free and fair elections'),
    mk('clean_version', 'we have introduced the clean version, with no riders, of the Senate plan'),
    mk('piece_aviation_impacted', 'I have also introduced several pieces of legislation to support aviation impacted communities'),
    mk('sharice_david_ho_chunk', 'This bill, which I introduced with Representative Sharice Davids of the Ho-Chunk Nation, will establish a commission'),
    mk('strengthen_education_system', 'I have introduced several pieces of legislation to strengthen our education system'),
  ];
  const real = [
    mk('daylight_saving', 'I strongly oppose daylight saving time.'),
    mk('monarch_butterfly', 'I introduced legislation to protect the monarch butterfly.'),
    mk('right_to_repair', 'I support the right to repair so people can fix their own devices'),
    mk('ai_jobs', 'I support rules so AI and jobs stay in balance for workers'),
  ];
  const scorerGap = { ts: '2026-12-04T23:31:00Z', type: 'key', details: { key: 'some_real_key', note: 'used by the scorer but not in the related-issues map' } };
  const url = { ts: '2026-12-04T23:31:00Z', type: 'url', details: { url: 'https://x.gov/n' } };
  const doc = { entries: [...junk, ...real, scorerGap, url], seen: {}, fails: {}, updated_at: '2026-12-04T23:31:00Z' };
  for (const e of junk) assert.equal(sug.isJunkKeyEntry(e), true, e.details.key);
  for (const e of real) assert.equal(sug.isJunkKeyEntry(e), false, e.details.key);
  assert.equal(sug.isJunkKeyEntry(scorerGap), false);
  const vis = sug.visibleEntries(doc, { type: 'key' });
  assert.deepEqual(vis.map((e) => e.details.key).sort(), ['ai_jobs', 'daylight_saving', 'monarch_butterfly', 'right_to_repair', 'some_real_key']);
  assert.equal(sug.visibleEntries(doc).some((e) => e.type === 'url'), true, 'url rows are not filtered');
});

if (failures) { console.error(`${failures} failing`); process.exit(1); }
console.log(`✓ raw-ingest suggestions: ${passed} checks pass`);
