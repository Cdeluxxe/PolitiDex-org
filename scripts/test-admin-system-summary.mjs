#!/usr/bin/env node
// test-admin-system-summary.mjs — the "System summary" card on /admin.
//   · The summary builder turns fixture status (roster, Locker baseline cache,
//     stance rows, formal-vote ids, campaign-pages ledger + runs, floor-remarks
//     scoring state) into the key totals and quality percentages.
//   · The API serves it only to the curator and survives a failed input.
//   · The card renders the key totals from fixture data, and Refresh reloads
//     them (new fixture → new numbers on screen).
//   · The card sits inside the admin template; the old Utah/Firestore stats are
//     collapsed, not deleted; the admin page is not precached.
//   node scripts/test-admin-system-summary.mjs   (no network, no database)
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const S = await imp('netlify/lib/system-summary.mjs');
const api = await imp('netlify/functions/system-summary-admin.mts');
const auth = await imp('netlify/lib/admin-auth.mjs');
const { BASELINE_CACHE_KEY } = await imp('netlify/lib/evidence-locker-core.mjs');
const { CAMPAIGN_PAGES_LEDGER_KEY } = await imp('netlify/lib/raw-ingest-campaign-pages.mjs');
const { SUGGESTIONS_KEY } = await imp('netlify/lib/raw-ingest-suggestions.mjs');
const { SCORE_STATE_KEY } = await imp('netlify/lib/crec-floor-score.mjs');

let failures = 0, passed = 0;
const t = async (name, fn) => {
  try { await fn(); passed++; console.log('  ✓', name); }
  catch (e) { failures++; console.error('  ✗', name, '\n    ', e.message); }
};
const memStore = (init = {}) => {
  const data = new Map(Object.entries(init));
  return { data, async get(k) { return data.has(k) ? JSON.parse(JSON.stringify(data.get(k))) : null; } };
};

const NOW = new Date('2026-12-01T19:00:00.000Z');
const H = (h) => new Date(NOW.getTime() - h * 3600_000).toISOString();
const roster = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].map((p) => ({ politician_id: p }));
const baseline = {
  computed_at: H(0.25),
  counts: { 'a|cost_living': { strong: 3, weak: 1 }, 'a|healthcare_costs': { strong: 1, weak: 0 }, 'b|cost_living': { strong: 0, weak: 2 }, 'c|guns': { strong: 0, weak: 0 }, 'zz|guns': { strong: 1, weak: 0 } },
  video: { a: { items: 2, topics: {} } },
};
const stances = [
  { politician_id: 'a', n: 2, strong: 2, recent: 1 },
  { politician_id: 'b', n: 1, strong: 0, recent: 0 },
  { politician_id: 'zz', n: 1, strong: 1, recent: 1 },
];
const formalPids = ['a', 'c', 'd', 'e', 'not_on_roster'];
const ledger = { pids: {
  a: { topics: { cost_living: { url: 'https://a.example', at: H(2), locker_at: H(2), locker_written: 2 }, healthcare_costs: { url: 'https://a.example/h', at: H(30), locker_at: H(30), locker_written: 5 } } },
  b: { topics: { cost_living: { url: 'https://b.example', at: H(5) } } },
} };
const cpRuns = [{ at: H(0.05), result: 'ok', list_source: 'blobs', blob_politicians: 7, pages_pulled: 1, locker_writes: 2, errors: [] }];
const crec = { latest: { ranAt: H(1), scored: 20, clear: 6, promoted: 3 }, recentPromoted: [{ promotedAt: H(1) }, { promotedAt: H(3) }, { promotedAt: H(40) }] };

await t('the builder computes roster, Locker, stance, lane and quality totals', () => {
  const s = S.buildSystemSummary({ roster, baseline, stances, formalPids, ledger, cpRuns, crec, now: NOW });
  assert.deepEqual(s.roster, { total: 10, with_stance: 2, with_formal_record: 4, with_locker: 2 });
  assert.equal(s.locker.total, 8); // 4 + 1 + 2 + zz 1 (zero pair skipped)
  assert.equal(s.locker.strong, 5);
  assert.equal(s.locker.by_source.video_or_speech, 2);
  assert.deepEqual({ pairs: s.stances.pairs, strong: s.stances.strong, p24: s.stances.promoted_24h }, { pairs: 4, strong: 3, p24: 2 });
  assert.equal(s.campaign_pages.discovered_politicians, 7);
  assert.equal(s.campaign_pages.pages_pulled_24h, 2);
  assert.equal(s.campaign_pages.locker_written_24h, 2);
  assert.equal(s.floor_remarks.clear, 6);
  assert.equal(s.floor_remarks.no_clear, 14);
  assert.equal(s.floor_remarks.locker_promoted_24h, 2);
  assert.equal(s.quality.pct_with_stance, 20);
  assert.equal(s.quality.pct_with_formal_record, 40);
  assert.deepEqual(s.quality.stale, []);
});

await t('missing inputs come back null, and old Locker counts are flagged stale', () => {
  const s = S.buildSystemSummary({ roster, baseline: { ...baseline, computed_at: H(5) }, now: NOW });
  assert.equal(s.stances, null);
  assert.equal(s.roster.with_stance, null);
  assert.equal(s.roster.with_formal_record, null);
  assert.equal(s.campaign_pages, null);
  assert.ok(s.quality.stale.some((x) => /Locker counts are 5 h old/.test(x)));
});

// ── API ──
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const KID = 'k1';
const authOpts = { getCerts: async () => ({ [KID]: publicKey.export({ type: 'spki', format: 'pem' }) }) };
const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (claims = {}) => {
  const now = Math.floor(Date.now() / 1000);
  const body = `${enc({ alg: 'RS256', kid: KID, typ: 'JWT' })}.${enc({ aud: auth.FIREBASE_PROJECT_ID, iss: `https://securetoken.google.com/${auth.FIREBASE_PROJECT_ID}`, sub: 'uid1', exp: now + 600, email: auth.ADMIN_EMAILS[0], ...claims })}`;
  return `${body}.${crypto.sign('RSA-SHA256', Buffer.from(body), privateKey).toString('base64url')}`;
};
const deps = (over = {}) => ({
  auth: authOpts, now: () => NOW, roster,
  rotationStore: memStore({ [BASELINE_CACHE_KEY]: baseline, [CAMPAIGN_PAGES_LEDGER_KEY]: ledger }),
  suggestionsStore: memStore({ [SUGGESTIONS_KEY]: { campaign_pages_runs: cpRuns } }),
  crecStore: memStore({ [SCORE_STATE_KEY]: crec }),
  stances: async () => stances, formalPids: async () => formalPids, ...over,
});
const call = (tok, d = deps()) => api.handle(new Request('https://politidex.fyi/api/admin/system-summary', { headers: tok ? { authorization: `Bearer ${tok}` } : {} }), d);

await t('the API is curator-only and serves the summary', async () => {
  assert.equal((await call(null)).status, 401);
  assert.equal((await call(token({ email: 'someone@example.com' }))).status, 403);
  const res = await call(token());
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const b = await res.json();
  assert.equal(b.roster.total, 10);
  assert.equal(b.locker.total, 8);
  assert.equal(b.quality.campaign_pages_health.tone, 'green');
});

await t('a failed database read leaves the rest of the summary standing', async () => {
  const b = await (await call(token(), deps({ stances: async () => { throw new Error('db down'); } }))).json();
  assert.equal(b.stances, null);
  assert.equal(b.locker.total, 8);
  assert.ok(b.notes.some((n) => /stated positions unavailable — db down/.test(n)));
});

// ── The browser card ──
const fakeEl = () => ({ innerHTML: '', textContent: '', handlers: {}, addEventListener(ev, fn) { this.handlers[ev] = fn; } });
function mountCard(responses) {
  const els = { 'sys-summary': fakeEl(), 'sys-summary-meta': fakeEl(), 'sys-summary-refresh': fakeEl() };
  const calls = [];
  const sandbox = {
    window: {}, console,
    document: { getElementById: (id) => els[id] || null },
    auth: { currentUser: { getIdToken: async () => 'tok' } },
    fetch: async (url, init) => {
      calls.push({ url, auth: init?.headers?.authorization });
      const r = responses.current[url];
      if (!r) return { ok: false, status: 500, json: async () => ({}) };
      return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(r)) };
    },
  };
  vm.runInNewContext(readFileSync(path.join(root, 'admin-system-summary.js'), 'utf8'), sandbox);
  return { els, calls, card: sandbox.window.pdxSystemSummary };
}
const valueOf = (html, key) => {
  const i = html.indexOf(`data-sys="${key}"`);
  assert.ok(i >= 0, `no ${key} tile`);
  const m = html.slice(i).match(/data-sys-value>([^<]*)</);
  return m && m[1];
};
const summary = S.buildSystemSummary({ roster, baseline, stances, formalPids, ledger, cpRuns, crec, now: NOW });
const voteActions = { lastRun: { at: H(0.5), done: 12, votesInserted: 4350, errors: [] }, bills: { bills: 812, tagged: 700 }, votes: { roll_calls: 1460, newest_vote: '2026-11-30' } };
const vrHealth = { health: { ok: false, failures: [{ job: 'vr-ingest-cron' }], lastSuccessfulRuns: {} } };

await t('the card renders the key totals from fixture data', () => {
  const { card } = mountCard({ current: {} });
  const html = card.render({ summary, voteActions, vrHealth }, NOW.getTime());
  assert.equal(valueOf(html, 'roster-total'), '10');
  assert.equal(valueOf(html, 'roster-stance'), '2');
  assert.equal(valueOf(html, 'roster-formal'), '4');
  assert.equal(valueOf(html, 'roster-locker'), '2');
  assert.equal(valueOf(html, 'locker-total'), '8');
  assert.equal(valueOf(html, 'locker-24h'), '4'); // 2 campaign pages + 2 floor remarks
  assert.equal(valueOf(html, 'stance-pairs'), '4');
  assert.equal(valueOf(html, 'stance-24h'), '2');
  assert.equal(valueOf(html, 'stance-clear'), '6');
  assert.equal(valueOf(html, 'stance-noclear'), '14');
  assert.equal(valueOf(html, 'cp-discovered'), '7');
  assert.equal(valueOf(html, 'cp-pulled'), '2');
  assert.equal(valueOf(html, 'vr-bills'), '812');
  assert.equal(valueOf(html, 'vr-rollcalls'), '1,460');
  assert.equal(valueOf(html, 'pct-stance'), '20%');
  assert.equal(valueOf(html, 'pct-formal'), '40%');
  assert.ok(/1 current voting-record \/ executive-action failure/.test(html), 'failure not surfaced');
  assert.ok(html.includes('href="#vr-health"'), 'no Engine Health link');
});

await t('an empty or partial load degrades instead of throwing', () => {
  const { card } = mountCard({ current: {} });
  assert.ok(card.render({}).includes('No summary loaded'));
  const html = card.render({ summary: S.buildSystemSummary({ roster, now: NOW }), voteActionsError: 'HTTP 500', vrHealthError: 'HTTP 500' }, NOW.getTime());
  assert.equal(valueOf(html, 'roster-total'), '10');
  assert.ok(html.includes('Engine health unavailable'));
});

// ── Engines status indicator ──
const okVr = { health: { ok: true, failures: [], lastSuccessfulRuns: { 'vr-ingest-cron': { lastSuccessAt: H(3), lastRunAt: H(3) } } } };
const okCrec = { runs: [{ ranAt: H(0.2), errors: [], remarks_stored: 12 }, { ranAt: H(0.5), errors: [], remarks_stored: 0 }], scoring: { ranAt: H(0.1), scored: 12, clear: 4, errors: 0, promoteErrors: 0 } };
const greenData = () => JSON.parse(JSON.stringify({ summary: S.buildSystemSummary({ roster, cpRuns, now: NOW, cpHealth: { tone: 'green', label: 'Pulling from Blobs', reasons: [] } }), vrHealth: okVr, crec: okCrec }));
const engineTone = (es, key) => es.engines.find((e) => e.key === key).tone;
const es = (d) => mountCard({ current: {} }).card.engineStatus(d, NOW.getTime());

await t('engines indicator: green when all four had a recent success', () => {
  const r = es(greenData());
  assert.equal(r.tone, 'green');
  assert.equal(r.label, 'All engines running');
  assert.equal(r.engines.map((e) => e.key).join(','), 'campaign,vr,floor,scoring');
  assert.ok(r.engines.every((e) => e.tone === 'green'));
});

await t('engines indicator: yellow when one is stale, partial or missing a recent success', () => {
  let d = greenData(); d.summary.quality.campaign_pages_health = { tone: 'yellow', label: 'Deploy-time fallback', reasons: ['fell back'] };
  assert.equal(es(d).tone, 'yellow'); assert.equal(engineTone(es(d), 'campaign'), 'yellow');
  d = greenData(); d.vrHealth.health.lastSuccessfulRuns['vr-ingest-cron'].lastRunAt = H(1);
  assert.equal(es(d).tone, 'yellow'); assert.equal(engineTone(es(d), 'vr'), 'yellow');
  d = greenData(); d.vrHealth.health.failures = [{ job: 'vr-ingest-cron', kind: 'run_missing', severity: 'error', since: H(40), message: 'late' }];
  assert.equal(engineTone(es(d), 'vr'), 'yellow');
  d = greenData(); d.crec.runs[0].ranAt = H(2); d.crec.runs[1].ranAt = H(2.3);
  assert.equal(engineTone(es(d), 'floor'), 'yellow');
  d = greenData(); d.crec.runs[0].errors = ['granule 404'];
  assert.equal(engineTone(es(d), 'floor'), 'yellow');
  d = greenData(); d.crec.scoring.ranAt = H(3);
  assert.equal(engineTone(es(d), 'scoring'), 'yellow'); // remarks stored after the last pass
  d = greenData(); delete d.crec;
  assert.equal(es(d).tone, 'yellow'); // unreadable status is not a failure
  assert.match(es(d).label, /2 engine\(s\) need a look/);
});

await t('engines indicator: red when one is failing or has no recorded run', () => {
  let d = greenData(); d.summary.quality.campaign_pages_health = { tone: 'red', label: 'Run failed', reasons: ['the last run failed'] };
  assert.equal(es(d).tone, 'red'); assert.equal(engineTone(es(d), 'campaign'), 'red');
  d = greenData(); d.vrHealth.health.failures = [{ job: 'vr-ingest-cron', kind: 'run_failed', severity: 'error', message: 'threw' }];
  assert.equal(engineTone(es(d), 'vr'), 'red');
  d = greenData(); d.vrHealth.health.lastSuccessfulRuns = {};
  assert.equal(engineTone(es(d), 'vr'), 'red');
  d = greenData(); d.crec.runs = [];
  assert.equal(engineTone(es(d), 'floor'), 'red');
  d = greenData(); d.crec.scoring = null;
  assert.equal(engineTone(es(d), 'scoring'), 'red');
  d = greenData(); d.crec.scoring = { ranAt: H(0.1), scored: 0, errors: 3 };
  assert.equal(engineTone(es(d), 'scoring'), 'red');
  // red outranks yellow
  d.summary.quality.campaign_pages_health = { tone: 'yellow', label: 'x', reasons: [] };
  assert.equal(es(d).tone, 'red'); assert.match(es(d).label, /1 engine\(s\) failing/);
});

await t('the indicator renders at the top of the card with its tone', () => {
  const { card } = mountCard({ current: {} });
  const html = card.render(greenData(), NOW.getTime());
  const at = html.indexOf('data-sys="engines"');
  assert.ok(at >= 0 && at < html.indexOf('data-sys="roster-total"'), 'indicator is not above the totals');
  assert.ok(html.includes('data-sys="engines" data-tone="green"'));
  assert.equal(valueOf(html, 'engines'), 'All engines running');
  const d = greenData(); d.crec.runs = [];
  assert.ok(card.render(d, NOW.getTime()).includes('data-sys="engines" data-tone="red"'));
});

await t('it loads on mount and Refresh updates the displayed numbers', async () => {
  const responses = { current: { [api.config.path]: summary, '/api/admin/vote-actions': voteActions, '/api/admin/vr-health': vrHealth, '/api/admin/crec-floor': okCrec } };
  const { els, calls, card } = mountCard(responses);
  await card.load(); // the mount-time load is in flight too; this settles it
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(valueOf(els['sys-summary'].innerHTML, 'roster-total'), '10');
  assert.ok(calls.every((c) => c.auth === 'Bearer tok'));
  assert.deepEqual([...new Set(calls.map((c) => c.url))].sort(), ['/api/admin/crec-floor', '/api/admin/system-summary', '/api/admin/vote-actions', '/api/admin/vr-health']);
  // New data on the server, then the button.
  const bigger = S.buildSystemSummary({ roster: [...roster, { politician_id: 'k' }, { politician_id: 'l' }], baseline, stances, formalPids, ledger, cpRuns, crec, now: NOW });
  responses.current[api.config.path] = bigger;
  const before = calls.length;
  els['sys-summary-refresh'].handlers.click();
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(calls.length > before, 'Refresh did not fetch');
  assert.equal(valueOf(els['sys-summary'].innerHTML, 'roster-total'), '12');
  assert.ok(/^Updated /.test(els['sys-summary-meta'].textContent));
  assert.ok(els['sys-summary'].innerHTML.includes('data-sys="engines"'), 'indicator missing after a load');
});

await t('the card is inside the admin template; old Utah stats are collapsed; no precache', () => {
  const html = readFileSync(path.join(root, 'admin.html'), 'utf8');
  const tpl = html.indexOf('<template id="pdx-admin-tools">'), end = html.indexOf('</template>', tpl);
  const box = html.indexOf('id="sys-summary"'), src = html.indexOf('src="/admin-system-summary.js"');
  assert.ok(tpl > 0 && box > tpl && box < end && src > tpl && src < end, 'card or script outside the admin template');
  const det = html.indexOf('<details id="legacy-utah-stats"'), detEnd = html.indexOf('</details>', det);
  assert.ok(det > box, 'the summary is not above the legacy stats');
  for (const id of ['stats-utah-total', 'stats-total-all', 'stats-cat-federal-bar', 'stats-refresh-btn']) {
    const i = html.indexOf(`id="${id}"`);
    assert.ok(i > det && i < detEnd, `${id} is not inside the collapsed legacy block`);
  }
  const sw = readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.ok(!sw.includes('admin-system-summary.js') && !/['"]\/admin(\.html)?['"]/.test(sw));
  assert.equal(api.config.path, '/api/admin/system-summary');
});

console.log(`\n${failures ? '✗' : '✓'} admin system summary: ${passed} passed, ${failures} failed`);
if (failures) process.exit(1);
