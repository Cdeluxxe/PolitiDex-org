#!/usr/bin/env node
// test-admin-engines.mjs — the engines dashboard on /admin.
//   · runtime-switches: env var > admin blob > default; an unreadable store
//     falls back to env / defaults; each wired switch behaves exactly as
//     before when nothing is stored; the promotion kill switch keeps its
//     exact semantics.
//   · /api/admin/engines: curator login required; allow-listed names, values
//     and engines only; env-locked switches refused; change log + undo;
//     acknowledgements; Run now allow-list, paused check and 5-minute limit.
//   · engines-run-now-background: login again, single-use claim, allow-list.
//   · The dashboard's status mapping, banner, gauges and change log.
//   · raw-ingest's scheduled entry point applies the switches from the blob.
//   node scripts/test-admin-engines.mjs   (no network, no database)
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const RS = await imp('netlify/lib/runtime-switches.mjs');
const SP = await imp('netlify/lib/stated-positions-core.mjs');
const B = await imp('netlify/lib/discovery-search-budget.mjs');
const core = await imp('netlify/lib/raw-ingest-core.mjs');
const auth = await imp('netlify/lib/admin-auth.mjs');
const api = await imp('netlify/functions/engines-admin.mts');
const bg = await imp('netlify/functions/engines-run-now-background.mts');

let failures = 0, passed = 0;
const t = async (name, fn) => {
  try { await fn(); passed++; console.log('  ✓', name); }
  catch (e) { failures++; console.error('  ✗', name, '\n    ', e.message); }
};
// In-memory Blobs store with etags (getWithMetadata / setJSON onlyIfMatch / onlyIfNew).
const memStore = (init = null) => {
  let data = init ? JSON.parse(JSON.stringify(init)) : null, etag = init ? 'e1' : null, n = 1;
  return {
    get data() { return data; },
    async get() { return data ? JSON.parse(JSON.stringify(data)) : null; },
    async getWithMetadata() { return data ? { data: JSON.parse(JSON.stringify(data)), etag } : null; },
    async setJSON(k, v, o = {}) {
      if (o.onlyIfMatch && o.onlyIfMatch !== etag) return { modified: false };
      if (o.onlyIfNew && data) return { modified: false };
      data = JSON.parse(JSON.stringify(v)); etag = `e${++n}`; return { modified: true, etag };
    },
  };
};
const broken = { async get() { throw new Error('blobs down'); }, async getWithMetadata() { throw new Error('blobs down'); }, async setJSON() { throw new Error('blobs down'); } };
const docWith = (sw) => ({ switches: Object.fromEntries(Object.entries(sw).map(([k, v]) => [k, { value: v, updated_at: '2026-12-01T00:00:00.000Z' }])) });

// ── precedence ──
await t('precedence: env var set > blob value > default', async () => {
  const doc = docWith({ TAVILY_MONTHLY_BUDGET: '5000', EXEC_FR_DISABLED: '1' });
  assert.equal(B.monthlyLimit(RS.overlayEnv(doc, {})), 5000, 'blob used when env unset');
  assert.equal(B.monthlyLimit(RS.overlayEnv(doc, { TAVILY_MONTHLY_BUDGET: '4000' })), 4000, 'env wins');
  assert.equal(B.monthlyLimit(RS.overlayEnv(null, {})), 3000, 'default');
  const st = RS.switchState(RS.SWITCH_BY_NAME.TAVILY_MONTHLY_BUDGET, doc, { TAVILY_MONTHLY_BUDGET: '4000' });
  assert.equal(st.source, 'env'); assert.equal(st.locked, true); assert.equal(st.number, 4000);
  assert.equal(RS.switchState(RS.SWITCH_BY_NAME.TAVILY_MONTHLY_BUDGET, doc, {}).source, 'blob');
  assert.equal(RS.switchState(RS.SWITCH_BY_NAME.TAVILY_MONTHLY_BUDGET, null, {}).source, 'default');
  assert.equal(RS.overlayEnv(doc, {}).EXEC_FR_DISABLED, '1');
  const r = await RS.readSwitch('EXEC_FR_DISABLED', { env: {}, store: memStore(doc) });
  assert.deepEqual(r, { value: '1', source: 'blob' });
  assert.deepEqual(await RS.readSwitch('EXEC_FR_DISABLED', { env: { EXEC_FR_DISABLED: '0' }, store: memStore(doc) }), { value: '0', source: 'env' });
  assert.deepEqual(await RS.readSwitch('EXEC_FR_DISABLED', { env: {}, store: memStore(null) }), { value: null, source: 'default' });
});

await t('a read failure falls back to env / defaults, logs, never throws', async () => {
  const logs = [];
  const env = await RS.switchedEnv({ env: { STANCE_PROMOTION_ENABLED: 'true', X: 'y' }, store: broken, log: (l) => logs.push(l) });
  assert.equal(env.STANCE_PROMOTION_ENABLED, 'true'); assert.equal(env.X, 'y');
  assert.equal(env.EXEC_FR_DISABLED, undefined);
  assert.ok(logs.some((l) => /switches unreadable/.test(l)));
  const none = await RS.switchedEnv({ env: { A: '1' }, store: null });
  assert.deepEqual(none, { A: '1' });
  assert.deepEqual(await RS.readSwitch('TAVILY_MONTHLY_BUDGET', { env: {}, store: broken, log: () => {} }), { value: null, source: 'default' });
});

await t('stored values that are not valid for the switch are ignored', () => {
  const doc = docWith({ TAVILY_MONTHLY_BUDGET: '99999', PDX_RAW_INGEST_MAX_POLITICIANS: '20', EXEC_FR_DISABLED: 'yes', STANCE_PROMOTION_ENABLED: 'maybe' });
  const env = RS.overlayEnv(doc, {});
  for (const k of ['TAVILY_MONTHLY_BUDGET', 'PDX_RAW_INGEST_MAX_POLITICIANS', 'EXEC_FR_DISABLED', 'STANCE_PROMOTION_ENABLED']) assert.equal(env[k], undefined, k);
});

// ── wired switches: unchanged when unset ──
await t('each wired switch behaves as before when nothing is stored', () => {
  const envs = [{}, { PDX_RAW_INGEST_MAX_POLITICIANS: '8' }, { PDX_RAW_INGEST_MAX_POLITICIANS: '30' }, { PDX_RAW_INGEST_MAX_POLITICIANS: 'x' }, { PDX_RAW_INGEST_NO_ZERO_EVIDENCE_FIRST: '1' }, { PDX_RAW_INGEST_NO_ZERO_EVIDENCE_FIRST: '' },
    { TAVILY_MONTHLY_BUDGET: '5000' }, { TAVILY_MONTHLY_BUDGET: '0' }, { EXEC_FR_DISABLED: '1' }, { EXEC_FR_DISABLED: 'true' }, { VOTE_ACTIONS_DISABLED: '1' }];
  for (const env of envs) {
    const o = RS.overlayEnv({}, env);
    assert.deepEqual(o, env, 'overlay of an empty doc is the env itself');
    assert.equal(core.politiciansPerRunFromEnv(o), core.politiciansPerRunFromEnv(env));
    assert.equal(core.zeroEvidenceFirstFromEnv(o), !(env.PDX_RAW_INGEST_NO_ZERO_EVIDENCE_FIRST));
    assert.equal(B.monthlyLimit(o), B.monthlyLimit(env));
    for (const n of ['EXEC_FR_DISABLED', 'VOTE_ACTIONS_DISABLED', 'CREC_FLOOR_DISABLED']) assert.equal(o[n] === '1', env[n] === '1');
    // The dashboard shows the same number the planner uses.
    assert.equal(RS.switchState(RS.SWITCH_BY_NAME.PDX_RAW_INGEST_MAX_POLITICIANS, {}, env).number, core.politiciansPerRunFromEnv(env), JSON.stringify(env));
  }
  // Load-time constants match the runtime forms for this process's env.
  assert.equal(core.politiciansPerRunFromEnv(process.env), core.MAX_POLITICIANS_PER_RUN);
  assert.equal(core.zeroEvidencePerRunFor(core.MAX_POLITICIANS_PER_RUN), core.ZERO_EVIDENCE_PER_RUN);
  assert.equal(core.zeroEvidenceFirstFromEnv(process.env), core.ZERO_EVIDENCE_FIRST_APPLIED);
  assert.equal(core.zeroEvidencePerRunFor(8), 3);
  // Every cron with an on/off flag reads it through the switches.
  const wired = { 'exec-fr-cron': ['EXEC_FR_DISABLED'], 'vote-actions-cron': ['VOTE_ACTIONS_DISABLED'], 'crec-floor-cron': ['CREC_FLOOR_DISABLED'], 'crec-floor-score-cron': ['CREC_SCORE_DISABLED', 'CREC_PROMOTE_DISABLED'],
    'vr-derive-cron': ['VR_DERIVE_DISABLED'], 'vr-mapping-catchup-cron': ['VR_CATCHUP_DISABLED'], 'vr-ingest-cron': ['VR_RECONCILE_DISABLED'], 'fec-engine-cron': ['FEC_ENGINE_DISABLED'],
    'ptr-trades-cron': ['PTR_TRADES_DISABLED'], 'lda-lobbying-cron': ['LDA_LOBBYING_DISABLED'], 'lda-bill-lobbying-cron': ['LDA_BILL_LOBBYING_DISABLED'], 'aipac-fec-cron': ['AIPAC_FEC_DISABLED'], 'bill-provisions': ['BILL_PROVISIONS_DISABLED'] };
  for (const [f, names] of Object.entries(wired)) {
    const src = readFileSync(path.join(root, `netlify/functions/${f}.mts`), 'utf8');
    assert.ok(src.includes('await switchedEnv()'), `${f} reads the switches`);
    for (const nm of names) { assert.ok(src.includes(`swEnv.${nm} === "1"`), `${f}: ${nm}`); assert.ok(!src.includes(`process.env.${nm} ===`), `${f}: ${nm} still env only`); assert.ok(RS.SWITCH_BY_NAME[nm], `${nm} on the dashboard`); }
  }
  const disc = readFileSync(path.join(root, 'netlify/functions/discover-campaign-sites-cron.mts'), 'utf8');
  assert.ok(disc.includes('consistency: "strong" }), { env });'), 'the scheduler checks the switched budget');
});

await t('promotion kill switch: identical semantics, plus the stored switch', () => {
  for (const v of [undefined, null, 'true', 'false', 'TRUE', '1', '', '0']) {
    const env = v === undefined ? {} : { STANCE_PROMOTION_ENABLED: v };
    assert.equal(SP.stancePromotionEnabled(RS.overlayEnv({}, env)), SP.stancePromotionEnabled(env), String(v));
    assert.equal(RS.switchState(RS.SWITCH_BY_NAME.STANCE_PROMOTION_ENABLED, {}, env).on, SP.stancePromotionEnabled(env), `dashboard shows ${v}`);
  }
  assert.equal(SP.stancePromotionEnabled(RS.overlayEnv(docWith({ STANCE_PROMOTION_ENABLED: 'false' }), {})), false);
  assert.equal(SP.stancePromotionEnabled(RS.overlayEnv(docWith({ STANCE_PROMOTION_ENABLED: 'true' }), {})), true);
  assert.equal(SP.stancePromotionEnabled(RS.overlayEnv(docWith({ STANCE_PROMOTION_ENABLED: 'false' }), { STANCE_PROMOTION_ENABLED: 'true' })), true, 'env wins');
  for (const f of ['locker-rescore-cron', 'video-transcribe', 'raw-ingest-cron']) {
    const src = readFileSync(path.join(root, `netlify/functions/${f}.mts`), 'utf8');
    assert.ok(/stancePromotionEnabled\((await switchedEnv|env)/.test(src), `${f} uses the switched env`);
  }
});

await t('validation allow-list', () => {
  assert.equal(RS.validateChange('NOPE', '1').ok, false);
  assert.equal(RS.validateChange('TAVILY_API_KEY', 'x').ok, false, 'secrets are not switches');
  assert.deepEqual(RS.validateChange('EXEC_FR_DISABLED', '1'), { ok: true, value: '1' });
  assert.equal(RS.validateChange('EXEC_FR_DISABLED', '0').ok, false);
  assert.deepEqual(RS.validateChange('EXEC_FR_DISABLED', null), { ok: true, value: null });
  assert.equal(RS.validateChange('STANCE_PROMOTION_ENABLED', 'false').value, 'false');
  assert.equal(RS.validateChange('STANCE_PROMOTION_ENABLED', 'off').ok, false);
  assert.equal(RS.validateChange('PDX_RAW_INGEST_MAX_POLITICIANS', 8).value, '8');
  for (const bad of ['0', '13', '8.5', '-1', 'abc', true]) assert.equal(RS.validateChange('PDX_RAW_INGEST_MAX_POLITICIANS', bad).ok, false, String(bad));
  assert.equal(RS.validateChange('TAVILY_MONTHLY_BUDGET', '10000').value, '10000');
  assert.equal(RS.validateChange('TAVILY_MONTHLY_BUDGET', '10001').ok, false);
  assert.equal(RS.validateChange('TAVILY_MONTHLY_BUDGET', ' 05000 ').value, '5000');
});

await t('next scheduled run from the cron expression', () => {
  const now = new Date('2026-12-02T23:05:30Z');
  assert.equal(RS.nextCronRun('*/5 * * * *', now), '2026-12-02T23:10:00.000Z');
  assert.equal(RS.nextCronRun('41 14 * * *', now), '2026-12-03T14:41:00.000Z');
  assert.equal(RS.nextCronRun('0 */6 * * *', now), '2026-12-03T00:00:00.000Z');
  assert.equal(RS.nextCronRun('10,30,50 * * * *', now), '2026-12-02T23:10:00.000Z');
  assert.equal(RS.nextCronRun(null, now), null);
  assert.equal(RS.nextCronRun('0 0 1 * *', now), null, 'unsupported → null');
});

// ── the endpoint ──
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const KID = 'k1';
const authOpts = { getCerts: async () => ({ [KID]: publicKey.export({ type: 'spki', format: 'pem' }) }) };
const token = (claims = {}) => {
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const body = `${enc({ alg: 'RS256', kid: KID, typ: 'JWT' })}.${enc({ aud: auth.FIREBASE_PROJECT_ID, iss: `https://securetoken.google.com/${auth.FIREBASE_PROJECT_ID}`, sub: 'u', exp: now + 600, email: auth.ADMIN_EMAILS[0], ...claims })}`;
  return `${body}.${crypto.sign('RSA-SHA256', Buffer.from(body), privateKey).toString('base64url')}`;
};
const NOW = new Date('2026-12-02T23:00:00.000Z');
const req = (method, body, tok = token()) => new Request('https://politidex.fyi/api/admin/engines', { method, headers: { ...(tok ? { authorization: `Bearer ${tok}` } : {}), 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
const mk = (over = {}) => {
  const store = over.store ?? memStore();
  const logs = [], starts = [];
  let clock = over.now ?? NOW;
  const deps = { auth: authOpts, store, env: over.env ?? {}, now: () => clock, log: (l) => logs.push(l), startRun: async (e) => { starts.push(e); return { ok: true, status: 202 }; } };
  return { store, logs, starts, deps, call: (m, b, tok) => api.handle(req(m, b, tok), deps), tick: (ms) => { clock = new Date(clock.getTime() + ms); } };
};

await t('unauthenticated or non-curator requests are rejected (GET and POST), and nothing is written', async () => {
  const h = mk();
  assert.equal((await h.call('GET', null, null)).status, 401);
  assert.equal((await h.call('POST', { action: 'set', name: 'EXEC_FR_DISABLED', value: '1' }, null)).status, 401);
  assert.equal((await h.call('POST', { action: 'set', name: 'EXEC_FR_DISABLED', value: '1' }, 'not.a.token')).status, 401);
  assert.equal((await h.call('POST', { action: 'set', name: 'EXEC_FR_DISABLED', value: '1' }, token({ email: 'someone@example.com' }))).status, 403);
  assert.equal((await h.call('POST', { action: 'run', engine: 'exec-fr' }, null)).status, 401);
  assert.equal(h.store.data, null, 'no write');
  assert.equal(h.starts.length, 0);
});

await t('GET lists every switch with value, source, allowed values and description — no secrets', async () => {
  const h = mk({ env: { TAVILY_MONTHLY_BUDGET: '5000', TAVILY_API_KEY: 'tvly-SECRET', STANCE_PROMOTION_ENABLED: 'true' }, store: memStore(docWith({ EXEC_FR_DISABLED: '1' })) });
  const res = await h.call('GET');
  assert.equal(res.status, 200);
  const text = await res.clone().text();
  assert.ok(!text.includes('tvly-SECRET'), 'secret not exposed');
  const b = await res.json();
  const by = Object.fromEntries(b.switches.map((s) => [s.name, s]));
  assert.equal(by.TAVILY_MONTHLY_BUDGET.source, 'env'); assert.equal(by.TAVILY_MONTHLY_BUDGET.locked, true); assert.equal(by.TAVILY_MONTHLY_BUDGET.number, 5000);
  assert.deepEqual(by.TAVILY_MONTHLY_BUDGET.choices, [3000, 5000]);
  assert.equal(by.EXEC_FR_DISABLED.source, 'blob'); assert.equal(by.EXEC_FR_DISABLED.on, false);
  assert.equal(by.PDX_RAW_INGEST_MAX_POLITICIANS.source, 'default'); assert.equal(by.PDX_RAW_INGEST_MAX_POLITICIANS.number, 12);
  assert.ok(by.STANCE_PROMOTION_ENABLED.help.length > 20);
  const ex = b.engines.find((e) => e.key === 'exec-fr');
  assert.equal(ex.next_run_at, '2026-12-03T14:41:00.000Z');
  assert.equal(ex.run_now.available, true); assert.equal(ex.run_now.paused, true);
  assert.equal(b.engines.find((e) => e.key === 'raw-ingest').run_now.available, false, 'no Run now for raw-ingest (it promotes)');
  assert.equal(b.engines.find((e) => e.key === 'stances').run_now.available, false);
});

await t('POST set / clear: validated, logged with old/new/time, takes effect, undo restores', async () => {
  const h = mk();
  let r = await h.call('POST', { action: 'set', name: 'PDX_RAW_INGEST_MAX_POLITICIANS', value: '8' });
  assert.equal(r.status, 200);
  let b = await r.json();
  assert.equal(b.entry.old_effective, '12'); assert.equal(b.entry.new_effective, '8'); assert.equal(b.entry.by, auth.ADMIN_EMAILS[0]); assert.equal(b.entry.at, NOW.toISOString());
  assert.equal(core.politiciansPerRunFromEnv(RS.overlayEnv(h.store.data, {})), 8, 'next run uses 8');
  assert.ok(h.logs.some((l) => /switch PDX_RAW_INGEST_MAX_POLITICIANS 12 → 8/.test(l)));
  r = await h.call('POST', { action: 'set', name: 'STANCE_PROMOTION_ENABLED', value: 'false' });
  assert.equal(SP.stancePromotionEnabled(RS.overlayEnv(h.store.data, {})), false);
  // Undo = set the old value through the same endpoint (old null → clear).
  b = await r.json();
  assert.equal(b.log[0].name, 'STANCE_PROMOTION_ENABLED'); assert.equal(b.log[0].old, null);
  r = await h.call('POST', { action: 'clear', name: 'STANCE_PROMOTION_ENABLED' });
  assert.equal(r.status, 200);
  assert.equal(SP.stancePromotionEnabled(RS.overlayEnv(h.store.data, {})), true);
  assert.equal(h.store.data.switches.STANCE_PROMOTION_ENABLED, undefined);
  assert.equal(h.store.data.log.length, 3);
});

await t('POST rejects unknown names, bad values, unknown actions and env-locked switches', async () => {
  const h = mk({ env: { TAVILY_MONTHLY_BUDGET: '5000' } });
  assert.equal((await h.call('POST', { action: 'set', name: 'TAVILY_API_KEY', value: 'x' })).status, 400);
  assert.equal((await h.call('POST', { action: 'set', name: 'PDX_RAW_INGEST_MAX_POLITICIANS', value: '40' })).status, 400);
  assert.equal((await h.call('POST', { action: 'set', name: 'EXEC_FR_DISABLED', value: 'true' })).status, 400);
  assert.equal((await h.call('POST', { action: 'delete', name: 'EXEC_FR_DISABLED' })).status, 400);
  assert.equal((await h.call('POST', { action: 'ack', engine: 'nope' })).status, 400);
  const locked = await h.call('POST', { action: 'set', name: 'TAVILY_MONTHLY_BUDGET', value: '3000' });
  assert.equal(locked.status, 409);
  assert.match((await locked.json()).error, /Netlify/);
  assert.equal(h.store.data, null, 'nothing written');
  assert.equal((await api.handle(new Request('https://x/api/admin/engines', { method: 'POST', headers: { authorization: `Bearer ${token()}` }, body: 'not json' }), h.deps)).status, 400);
});

await t('acknowledge hides a warning for 24 h; unack shows it again', async () => {
  const h = mk();
  let b = await (await h.call('POST', { action: 'ack', engine: 'raw-ingest' })).json();
  assert.equal(b.engines.find((e) => e.key === 'raw-ingest').ack.until, '2026-12-03T23:00:00.000Z');
  h.tick(25 * 3600_000);
  b = await (await h.call('GET')).json();
  assert.equal(b.engines.find((e) => e.key === 'raw-ingest').ack, null, 'expired after 24 h');
  b = await (await h.call('POST', { action: 'ack', engine: 'video' })).json();
  b = await (await h.call('POST', { action: 'unack', engine: 'video' })).json();
  assert.equal(b.engines.find((e) => e.key === 'video').ack, null);
});

await t('Run now: allow-listed engines only, refused when switched off, 1 per engine per 5 min', async () => {
  const h = mk();
  assert.equal((await h.call('POST', { action: 'run', engine: 'raw-ingest' })).status, 400);
  assert.equal((await h.call('POST', { action: 'run', engine: 'stances' })).status, 400);
  assert.equal((await h.call('POST', { action: 'run', engine: 'locker' })).status, 400);
  let r = await h.call('POST', { action: 'run', engine: 'exec-fr' });
  assert.equal(r.status, 202);
  assert.deepEqual(h.starts, ['exec-fr']);
  r = await h.call('POST', { action: 'run', engine: 'exec-fr' });
  assert.equal(r.status, 429, 'second start inside 5 min');
  assert.equal(h.starts.length, 1);
  assert.equal((await h.call('POST', { action: 'run', engine: 'floor' })).status, 202, 'per engine');
  h.tick(5 * 60_000 + 1000);
  assert.equal((await h.call('POST', { action: 'run', engine: 'exec-fr' })).status, 202, 'allowed again after 5 min');
  await h.call('POST', { action: 'set', name: 'PDX_DISCOVERY_CRON_DISABLED', value: '1' });
  r = await h.call('POST', { action: 'run', engine: 'discovery' });
  assert.equal(r.status, 409, 'paused engine');
  const off = mk({ env: { EXEC_FR_DISABLED: '1' } });
  assert.equal((await off.call('POST', { action: 'run', engine: 'exec-fr' })).status, 409, 'paused by env');
  assert.deepEqual(Object.keys(RS.RUN_NOW).sort(), ['discovery', 'exec-fr', 'floor', 'health']);
});

await t('background runner: curator only, needs the fresh recorded start, single use', async () => {
  const store = memStore();
  const ran = [];
  const runners = { 'exec-fr': async () => { ran.push('exec-fr'); } };
  const call = (body, tok = token()) => bg.handle(new Request('https://x/.netlify/functions/engines-run-now-background', { method: 'POST', headers: tok ? { authorization: `Bearer ${tok}` } : {}, body: JSON.stringify(body) }), { auth: authOpts, store, runners, now: () => NOW, log: () => {} });
  assert.equal((await call({ engine: 'exec-fr' }, null)).reason, 'auth');
  assert.equal((await call({ engine: 'exec-fr' })).reason, 'claim', 'no recorded start → nothing runs');
  assert.equal((await call({ engine: 'raw-ingest' })).reason, 'engine');
  await RS.updateSwitchDoc(store, (d) => ({ doc: RS.recordRunNow(d, { engine: 'exec-fr', by: 'x', at: NOW.toISOString() }) }));
  assert.equal((await call({ engine: 'exec-fr' })).ok, true);
  assert.deepEqual(ran, ['exec-fr']);
  assert.equal((await call({ engine: 'exec-fr' })).reason, 'claim', 'single use');
  assert.equal(store.data.runs['exec-fr'].result, 'finished');
  assert.deepEqual(Object.keys(bg.RUNNERS).sort(), Object.keys(RS.RUN_NOW).sort());
});

await t('concurrent flips do not overwrite each other (etag)', async () => {
  const store = memStore();
  await Promise.all([
    RS.updateSwitchDoc(store, (d) => RS.applyChange(d, { name: 'EXEC_FR_DISABLED', value: '1', at: NOW.toISOString() })),
    RS.updateSwitchDoc(store, (d) => RS.applyChange(d, { name: 'VOTE_ACTIONS_DISABLED', value: '1', at: NOW.toISOString() })),
  ]);
  assert.equal(store.data.switches.EXEC_FR_DISABLED.value, '1');
  assert.equal(store.data.switches.VOTE_ACTIONS_DISABLED.value, '1');
});

// ── the dashboard (browser) ──
const S = await imp('netlify/lib/system-summary.mjs');
const fakeEl = () => ({ innerHTML: '', textContent: '', handlers: {}, addEventListener(ev, fn) { this.handlers[ev] = fn; }, querySelector() { return null; } });
function mountDash() {
  const els = { 'engines-dash': fakeEl() };
  const posts = [];
  const sandbox = { window: {}, console, document: { getElementById: (id) => els[id] || null }, confirm: () => true,
    auth: { currentUser: { getIdToken: async () => 'tok' } },
    fetch: async (url, init) => { posts.push({ url, body: JSON.parse(init.body), auth: init.headers.authorization }); return { ok: true, status: 200, json: async () => ({}) }; } };
  vm.runInNewContext(readFileSync(path.join(root, 'admin-engines.js'), 'utf8'), sandbox);
  return { els, posts, dash: sandbox.window.pdxEngines };
}
const nowMs = NOW.getTime();
const M = (m) => new Date(nowMs - m * 60_000).toISOString();
const engBody = (doc = {}, env = {}) => api.dashboardBody(RS.normaliseDoc(doc), env, NOW);
const baseSummary = (over = {}) => ({ ...S.buildSystemSummary({ roster: [{ politician_id: 'a' }], now: NOW,
  heartbeat: { last_finish_at: M(3), last_start_at: M(4), recent: [{ at: M(8), duration_ms: 20000 }, { at: M(3), duration_ms: 22000 }] },
  discoveryBudget: { month: '2026-12', limit: 5000, used: 100, remaining: 4900 }, youtubeUnits: { day: '2026-12-02', units: 1200 }, youtubeGuard: 6000, promotionEnabled: true,
  stances: [{ politician_id: 'a', n: 2, strong: 1, recent: 1, last_promoted_at: M(30) }], ...over }) });
const card = (list, k) => list.find((c) => c.key === k);

await t('status mapping: healthy raw-ingest is green with last / next run and numbers', () => {
  const { dash } = mountDash();
  const list = dash.cards({ summary: baseSummary(), engines: engBody() }, nowMs);
  const raw = card(list, 'raw-ingest');
  assert.equal(raw.tone, 'green');
  assert.match(raw.status, /Running fine — last finished 3 min ago/);
  assert.equal(raw.last_run_at, M(3));
  assert.equal(raw.next_run_at, '2026-12-02T23:05:00.000Z');
  assert.ok(raw.numbers.some((x) => x.label === 'Average run' && x.value === '21 s'));
  assert.deepEqual(raw.spark.values, [20, 22]);
  assert.equal(raw.switches.length, 2);
  const disc = card(list, 'discovery');
  assert.equal(disc.tone, 'green'); assert.equal(disc.gauges[0].used, 100); assert.equal(disc.gauges[0].limit, 5000);
  assert.equal(card(list, 'video').gauges[0].limit, 6000);
  assert.equal(dash.banner(list.filter((c) => ['raw-ingest', 'discovery', 'video', 'stances'].includes(c.key))).label, 'All good — every engine is running');
});

await t('status mapping: frozen runs → red with "drop to 8"; slow → yellow; already at 8 → tell dev', () => {
  const { dash } = mountDash();
  const frozen = baseSummary({ heartbeat: { last_finish_at: M(45), last_start_at: M(2), recent: [] } });
  let raw = card(dash.cards({ summary: frozen, engines: engBody() }, nowMs), 'raw-ingest');
  assert.equal(raw.tone, 'red');
  assert.match(raw.status, /Runs are timing out/);
  assert.match(raw.todo, /Politicians per run" to 8/);
  raw = card(dash.cards({ summary: frozen, engines: engBody(docWith({ PDX_RAW_INGEST_MAX_POLITICIANS: '8' })) }, nowMs), 'raw-ingest');
  assert.match(raw.todo, /already at 8/);
  const slow = baseSummary({ heartbeat: { last_finish_at: M(3), recent: [1, 2, 3].map((i) => ({ at: M(i * 5), duration_ms: 40000, outcome: 'hard_stop' })) } });
  raw = card(dash.cards({ summary: slow, engines: engBody() }, nowMs), 'raw-ingest');
  assert.equal(raw.tone, 'yellow');
  assert.match(raw.status, /running long/);
});

await t('status mapping: switched off → gray "Switched off"; exhausted budget → red; YouTube guard → yellow', () => {
  const { dash } = mountDash();
  const list = dash.cards({ summary: baseSummary({ promotionEnabled: false, discoveryBudget: { month: '2026-12', limit: 3000, used: 3000, remaining: 0 }, youtubeUnits: { units: 6100 } }),
    engines: engBody(docWith({ STANCE_PROMOTION_ENABLED: 'false', EXEC_FR_DISABLED: '1' })) }, nowMs);
  assert.equal(card(list, 'stances').tone, 'off');
  assert.match(card(list, 'stances').status, /Switched off from this page — new stances are worked out and logged/);
  assert.equal(card(list, 'discovery').tone, 'red');
  assert.match(card(list, 'discovery').todo, /5,000/);
  assert.equal(card(list, 'video').tone, 'yellow');
  assert.equal(card(list, 'exec-fr').tone, 'off');
  const locked = dash.cards({ summary: baseSummary(), engines: engBody({}, { EXEC_FR_DISABLED: '1' }) }, nowMs);
  assert.match(card(locked, 'exec-fr').status, /by a Netlify setting/);
});

await t('YouTube card: an overshoot that predates the safe counter says so; a normal full day does not', () => {
  const { dash } = mountDash();
  const over = dash.cards({ summary: baseSummary({ youtubeUnits: { day: '2026-12-02', units: 6800, pre_ledger: 6800 } }), engines: engBody({}) }, nowMs);
  assert.equal(card(over, 'video').tone, 'yellow');
  assert.match(card(over, 'video').status, /800 over the 6,000 guard — 6,800 of today's units were counted before the safe counter existed/);
  const full = dash.cards({ summary: baseSummary({ youtubeUnits: { day: '2026-12-03', units: 6000 } }), engines: engBody({}) }, nowMs);
  assert.equal(card(full, 'video').tone, 'yellow');
  assert.doesNotMatch(card(full, 'video').status, /over the|before the safe counter/);
  const live = dash.cards({ summary: baseSummary({ youtubeUnits: { day: '2026-12-03', units: 6100 } }), engines: engBody({}) }, nowMs);
  assert.match(card(live, 'video').status, /100 over the 6,000 guard\./, 'an overshoot with no pre-ledger units is shown plainly');
});

await t('banner counts warnings, jumps to them, and skips acknowledged ones', () => {
  const { dash } = mountDash();
  const frozen = baseSummary({ heartbeat: { last_finish_at: M(45), recent: [] } });
  let list = dash.cards({ summary: frozen, engines: engBody() }, nowMs);
  let b = dash.banner(list);
  assert.equal(b.tone, 'red');
  assert.ok(b.need.some((x) => x.key === 'raw-ingest'));
  assert.match(b.label, /engines? needs? a look/);
  const html = dash.render({ summary: frozen, engines: engBody() }, nowMs);
  assert.ok(html.includes('href="#engine-raw-ingest"'), 'banner jump link');
  assert.ok(html.includes('id="engine-raw-ingest"'));
  const acked = engBody({ acks: { 'raw-ingest': { until: new Date(nowMs + 3600_000).toISOString(), by: 'x' } } });
  list = dash.cards({ summary: frozen, engines: acked }, nowMs);
  assert.equal(card(list, 'raw-ingest').acked, true);
  assert.ok(!dash.banner(list).need.some((x) => x.key === 'raw-ingest'));
});

await t('rendering: switches next to the light, locked note, gauges colored, change log with Undo', () => {
  const { dash } = mountDash();
  const doc = RS.applyChange({}, { name: 'PDX_RAW_INGEST_MAX_POLITICIANS', value: '8', by: 'cdeluxxe@gmail.com', at: M(10) }).doc;
  const html = dash.render({ summary: baseSummary({ discoveryBudget: { month: '2026-12', limit: 3000, used: 2900, remaining: 100 } }), engines: engBody(doc, { TAVILY_MONTHLY_BUDGET: '3000' }) }, nowMs);
  const rawCard = html.slice(html.indexOf('id="engine-raw-ingest"'), html.indexOf('</article>', html.indexOf('id="engine-raw-ingest"')));
  assert.ok(rawCard.includes('data-eng-switch="PDX_RAW_INGEST_MAX_POLITICIANS"'), 'switch inside the card');
  assert.ok(rawCard.includes('role="switch"'), 'toggle inside the card');
  assert.ok(html.includes('Locked by a Netlify setting (<code>TAVILY_MONTHLY_BUDGET</code>)'));
  assert.ok(html.includes('data-eng-gauge="searches" data-tone="red"'));
  assert.ok(html.includes('data-eng-gauge="units" data-tone="green"'));
  assert.ok(html.includes('data-eng-undo="PDX_RAW_INGEST_MAX_POLITICIANS" data-value=""'), 'undo back to default');
  assert.ok(html.includes('▶ Run now'));
  assert.ok(!/Utah-first|equity/i.test(readFileSync(path.join(root, 'admin-engines.js'), 'utf8') + readFileSync(path.join(root, 'netlify/lib/runtime-switches.mjs'), 'utf8')));
});

await t('clicks: turning off asks first and posts the right value; undo posts the old value', async () => {
  const { dash, posts, els } = mountDash();
  const doc = RS.applyChange({}, { name: 'TAVILY_MONTHLY_BUDGET', value: '5000', at: M(10) }).doc;
  dash.mount({ summary: baseSummary(), engines: engBody(doc) });
  assert.ok(els['engines-dash'].innerHTML.includes('data-engine-card="raw-ingest"'));
  const btn = (attrs) => ({ target: { closest: () => ({ disabled: false, getAttribute: (k) => attrs[k] ?? null }) } });
  dash._onClick(btn({ 'data-eng-toggle': 'EXEC_FR_DISABLED' }));
  dash._onClick(btn({ 'data-eng-toggle': 'STANCE_PROMOTION_ENABLED' }));
  dash._onClick(btn({ 'data-eng-undo': 'TAVILY_MONTHLY_BUDGET', 'data-value': '' }));
  dash._onClick(btn({ 'data-eng-set': 'PDX_RAW_INGEST_MAX_POLITICIANS', 'data-value': '8' }));
  dash._onClick(btn({ 'data-eng-run': 'exec-fr' }));
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(posts.map((p) => p.body), [
    { action: 'set', name: 'EXEC_FR_DISABLED', value: '1' },
    { action: 'set', name: 'STANCE_PROMOTION_ENABLED', value: 'false' },
    { action: 'clear', name: 'TAVILY_MONTHLY_BUDGET' },
    { action: 'set', name: 'PDX_RAW_INGEST_MAX_POLITICIANS', value: '8' },
    { action: 'run', engine: 'exec-fr' },
  ]);
  assert.ok(posts.every((p) => p.url === '/api/admin/engines' && p.auth === 'Bearer tok'));
  // Declining the confirm sends nothing.
  const sb = mountDash();
  sb.dash.mount({ summary: baseSummary(), engines: engBody() });
  const vmCtx = { window: {}, console, document: { getElementById: () => fakeEl() }, confirm: () => false, auth: { currentUser: { getIdToken: async () => 'tok' } }, fetch: async () => { throw new Error('should not post'); } };
  vm.runInNewContext(readFileSync(path.join(root, 'admin-engines.js'), 'utf8'), vmCtx);
  vmCtx.window.pdxEngines.mount({ summary: baseSummary(), engines: engBody() });
  vmCtx.window.pdxEngines._onClick(btn({ 'data-eng-toggle': 'EXEC_FR_DISABLED' }));
});

await t('the dashboard is mounted above the System summary in the admin template', () => {
  const html = readFileSync(path.join(root, 'admin.html'), 'utf8');
  const tpl = html.indexOf('<template id="pdx-admin-tools">'), end = html.indexOf('</template>', tpl);
  const a = html.indexOf('id="engines-dash"'), b = html.indexOf('id="sys-summary"');
  assert.ok(a > 0 && a < b, 'engines above the summary');
  if (tpl >= 0) assert.ok(a > tpl && a < end, 'inside the curator-only template');
  assert.ok(html.indexOf('<script src="/admin-engines.js">') < html.indexOf('<script src="/admin-system-summary.js">'));
});

// ── raw-ingest applies the blob switches ──
await t('raw-ingest scheduled run: blob switches apply; an empty blob changes nothing', async () => {
  const cron = await imp('netlify/functions/raw-ingest-cron.mts');
  const roster = core.ROSTER.filter((r) => (r.sources || []).length).slice(0, 30);
  const mem = () => { const d = new Map(); return { async get(k) { return d.has(k) ? d.get(k) : null; }, async getWithMetadata(k) { return d.has(k) ? { data: d.get(k), etag: 'x' } : null; }, async setJSON(k, v) { d.set(k, JSON.parse(JSON.stringify(v))); return { modified: true }; }, async set(k, v) { d.set(k, v); return { modified: true }; }, async list() { return { blobs: [] }; }, async delete() {} }; };
  const go = async (switchStore) => {
    const logs = [];
    const orig = console.log; console.log = (l) => logs.push(String(l));
    try {
      const res = await cron.scheduled({ fetch: async (u) => ({ ok: false, status: 404, url: String(u), headers: new Map(), text: async () => '' }),
        store: mem(), lockerStore: mem(), rotationStore: mem(), transcriptStore: mem(), suggestionsStore: mem(), statedDb: null, now: () => NOW,
        triggerTranscriber: async () => {}, curatedStances: {}, rotate: { roster, counts: {} }, highProfile: false, campaignPages: false, discover: false,
        ...(switchStore !== undefined ? { switchStore, switchEnv: {} } : {}) });
      return { rep: await res.json(), logs };
    } finally { console.log = orig; }
  };
  const base = await go(undefined);
  const empty = await go(memStore(null));
  assert.deepEqual(empty.rep.plan.politicians, base.rep.plan.politicians, 'empty blob → same plan');
  const eight = await go(memStore(docWith({ PDX_RAW_INGEST_MAX_POLITICIANS: '8', PDX_VIDEO_DISCOVERY_DISABLED: '1' })));
  assert.ok(eight.rep.plan.politicians.length <= 8, `planned ${eight.rep.plan.politicians.length}`);
  assert.ok(base.rep.plan.politicians.length > 8, `baseline planned ${base.rep.plan.politicians.length}`);
  assert.ok(eight.logs.some((l) => /planner: 8 politician cap/.test(l)));
  assert.ok(eight.logs.some((l) => /video discovery is paused/.test(l)));
  assert.equal(eight.rep.video_speech, undefined);
});

console.log(failures ? `\n✗ admin engines: ${failures} failed, ${passed} passed` : `\n✓ admin engines: ${passed} passed, 0 failed`);
process.exit(failures ? 1 : 0);
