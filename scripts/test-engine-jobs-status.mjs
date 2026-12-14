#!/usr/bin/env node
// test-engine-jobs-status.mjs — run status for Money (FEC, trades, lobbying) and Bill provisions.
//   · engine-heartbeat: finish record, carry-forward of last_ok_at / failures, never throws
//   · system-summary.mjs: green / yellow / red from the FEC run log, the per-person columns
//     and the heartbeats; lobbying's "nothing due" runs are normal
//   · the dashboard cards show those statuses (and respect the job switches)
//   · the jobs write their heartbeat on finish and on abort; no extra routes
//   node scripts/test-engine-jobs-status.mjs   (no network, no database)
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const HB = await imp('netlify/lib/engine-heartbeat.mjs');
const S = await imp('netlify/lib/system-summary.mjs');
const core = await imp('netlify/lib/raw-ingest-core.mjs');
const src = (p) => readFileSync(path.join(root, p), 'utf8');

let failures = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('  ✓', name); } catch (e) { failures++; console.error('  ✗', name, '\n    ', e.message); } };
const NOW = new Date('2026-12-02T20:00:00.000Z');
const ago = (min) => new Date(NOW.getTime() - min * 60_000).toISOString();
const memStore = () => { const m = new Map(); return { m, async get(k) { return m.has(k) ? JSON.parse(JSON.stringify(m.get(k))) : null; }, async setJSON(k, v) { m.set(k, JSON.parse(JSON.stringify(v))); } }; };

await t('heartbeat: key, store name, finish record, carry-forward', async () => {
  assert.equal(HB.HEARTBEAT_STORE_NAME, core.ROTATION_STORE_NAME);
  assert.equal(HB.heartbeatKey('ptr-trades'), 'engine-heartbeat/ptr-trades.json');
  const st = memStore();
  let d = await HB.recordEngineHeartbeat(st, 'ptr-trades', { started: ago(2), finished: ago(1), ok: true, counts: { checked: 5, failed: 0 }, work: true });
  assert.equal(d.ok, true); assert.equal(d.last_ok_at, ago(1)); assert.equal(d.last_work_at, ago(1)); assert.equal(d.consecutive_failures, 0);
  d = await HB.recordEngineHeartbeat(st, 'ptr-trades', { started: ago(1), finished: NOW.toISOString(), ok: false, error: 'boom', counts: {} });
  assert.equal(d.ok, false); assert.equal(d.error, 'boom'); assert.equal(d.last_ok_at, ago(1), 'last good run kept'); assert.equal(d.consecutive_failures, 1);
  d = await HB.recordEngineHeartbeat(st, 'ptr-trades', { finished: NOW.toISOString(), ok: false, error: 'boom2' });
  assert.equal(d.consecutive_failures, 2);
  assert.deepEqual([...st.m.keys()], ['engine-heartbeat/ptr-trades.json']);
  // idle run does not move last_work_at
  d = await HB.recordEngineHeartbeat(st, 'ptr-trades', { finished: NOW.toISOString(), ok: true, work: false });
  assert.equal(d.last_work_at, ago(1)); assert.equal(d.consecutive_failures, 0);
  // a broken or missing store never throws
  const logs = [];
  assert.equal(await HB.recordEngineHeartbeat({ get: async () => { throw new Error('down'); }, setJSON: async () => { throw new Error('down'); } }, 'x', { ok: true }, { log: (l) => logs.push(l) }), null);
  assert.ok(/heartbeat not written/.test(logs[0]));
  assert.equal(await HB.recordEngineHeartbeat(null, 'x', { ok: true }), null);
});

const fecRun = (min, o = {}) => ({ ranAt: ago(min), attempted: 8, ok: 7, noData: 1, failed: 0, stoppedBy: null, ...o });
const hb = (o = {}) => ({ job: 'j', last_started: ago(1), last_finished: ago(1), ok: true, counts: { checked: 5, ok: 5, failed: 0 }, error: null, last_ok_at: ago(1), last_work_at: ago(1), consecutive_failures: 0, ...o });
const db = (o = {}) => ({ last_attempt_at: ago(5), last_good_at: ago(30), total: 500, errors: 0, ...o });
const jobs = (o = {}) => S.engineJobsStatus({ fec: { runs: [fecRun(3)] }, ptr: { hb: hb(), db: db() }, lda: { hb: hb({ counts: { attempted: 0, ok: 0, failed: 0, pending: 0 } }), db: db() }, bills: { hb: hb({ counts: { pages: 40, withSection: 38, generated: 0, failed: 0, pending: 0 } }), last_run: null }, ...o }, NOW.getTime());
const part = (j, k) => j.money.parts.find((p) => p.key === k);

await t('FEC: green when recent and clean; yellow when stale or partly failed; red when all failed or long stopped', () => {
  assert.equal(part(jobs(), 'fec').tone, 'green');
  assert.equal(part(jobs({ fec: { runs: [fecRun(25)] } }), 'fec').tone, 'yellow'); // 10-min schedule: yellow after 20 min
  assert.equal(part(jobs({ fec: { runs: [fecRun(90)] } }), 'fec').tone, 'red');
  assert.equal(part(jobs({ fec: { runs: [fecRun(3, { failed: 2, ok: 5 })] } }), 'fec').tone, 'yellow');
  const all = part(jobs({ fec: { runs: [fecRun(3, { ok: 0, noData: 0, failed: 8 })] } }), 'fec');
  assert.equal(all.tone, 'red'); assert.match(all.status, /Every pull/);
  assert.equal(part(jobs({ fec: { runs: [] } }), 'fec').tone, 'none');
  assert.equal(part(jobs({ fec: null }), 'fec').tone, 'none');
  const g = part(jobs({ fec: { runs: [fecRun(3, { ok: 0, noData: 0, failed: 8 }), fecRun(9)] } }), 'fec');
  assert.equal(g.last_good_at, ago(9), 'last good run found in the log');
});

await t('trades: stale / failed / mostly failing → yellow or red; per-person last good shown', () => {
  assert.equal(part(jobs(), 'ptr').tone, 'green');
  assert.equal(part(jobs(), 'ptr').last_good_at, ago(30));
  assert.equal(part(jobs({ ptr: { hb: hb({ last_finished: ago(300) }), db: db() } }), 'ptr').tone, 'yellow'); // > 2 × 120 min
  assert.equal(part(jobs({ ptr: { hb: hb({ last_finished: ago(800) }), db: db() } }), 'ptr').tone, 'red'); // > 6 × 120 min
  const f = part(jobs({ ptr: { hb: hb({ ok: false, error: 'run aborted — db down', consecutive_failures: 1 }), db: db() } }), 'ptr');
  assert.equal(f.tone, 'yellow'); assert.match(f.status, /db down/);
  assert.equal(part(jobs({ ptr: { hb: hb({ ok: false, error: 'x', consecutive_failures: 3 }), db: db() } }), 'ptr').tone, 'red');
  assert.equal(part(jobs({ ptr: { hb: hb({ counts: { checked: 10, ok: 3, failed: 7 } }), db: db() } }), 'ptr').tone, 'yellow');
  assert.equal(part(jobs({ ptr: { hb: hb(), db: db({ errors: 200 }) } }), 'ptr').tone, 'yellow'); // 40 % of people failed their last read
  // before the first run record: judged by the last read of anyone
  assert.equal(part(jobs({ ptr: { hb: null, db: db({ last_attempt_at: ago(20) }) } }), 'ptr').tone, 'green');
  assert.equal(part(jobs({ ptr: { hb: null, db: db({ last_attempt_at: ago(400) }) } }), 'ptr').tone, 'yellow');
  assert.equal(part(jobs({ ptr: null }), 'ptr').tone, 'none');
});

await t('lobbying: "nothing due" runs are normal; a dead job is still caught', () => {
  const idle = part(jobs(), 'lda');
  assert.equal(idle.tone, 'green'); assert.match(idle.status, /nothing due \(normal\)/);
  assert.equal(part(jobs({ lda: { hb: hb({ counts: { attempted: 0 }, last_finished: ago(61) }), db: db({ last_attempt_at: ago(600) }) } }), 'lda').tone, 'yellow'); // 30-min schedule: yellow after 60 min
  assert.equal(part(jobs({ lda: { hb: hb({ counts: { attempted: 0 }, last_finished: ago(300) }), db: db() } }), 'lda').tone, 'red');
  assert.equal(part(jobs({ lda: { hb: null, db: db({ last_attempt_at: ago(600) }) } }), 'lda').tone, 'green'); // db-only: daily refresh, 10 h is fine
  assert.equal(part(jobs({ lda: { hb: null, db: db({ last_attempt_at: ago(60 * 50) }) } }), 'lda').tone, 'yellow');
  assert.equal(part(jobs({ lda: { hb: hb({ counts: { attempted: 5, ok: 1, failed: 4, pending: 0 } }), db: db() } }), 'lda').tone, 'yellow');
});

await t('bill provisions: heartbeat or the worker\'s own lastRun; stale, failed and queued', () => {
  assert.equal(jobs().bills.tone, 'green');
  assert.match(jobs().bills.status, /38 of 40 pages/);
  assert.equal(jobs({ bills: { hb: hb({ last_finished: ago(150) }), last_run: null } }).bills.tone, 'yellow');
  assert.equal(jobs({ bills: { hb: hb({ last_finished: ago(400) }), last_run: null } }).bills.tone, 'red');
  assert.equal(jobs({ bills: { hb: hb({ ok: false, error: 'run failed — x', consecutive_failures: 1 }), last_run: null } }).bills.tone, 'yellow');
  assert.equal(jobs({ bills: { hb: hb({ counts: { pages: 40, withSection: 30, failed: 3, pending: 5 } }), last_run: null } }).bills.tone, 'yellow');
  const fallback = jobs({ bills: { hb: null, last_run: { at: ago(10), pages: 40, withSection: 40, generated: 0, failed: 0, pending: 0 } } }).bills;
  assert.equal(fallback.tone, 'green'); assert.equal(fallback.last_run_at, ago(10));
  assert.equal(jobs({ bills: { hb: null, last_run: { at: ago(150), failed: 0 } } }).bills.tone, 'yellow');
  assert.equal(jobs({ bills: null }).bills.tone, 'none');
  assert.equal(S.engineJobsStatus(null, NOW.getTime()), null);
});

await t('the summary carries engine_jobs; buildSystemSummary without it is unchanged', () => {
  const s = S.buildSystemSummary({ roster: [], now: NOW, engineJobs: { fec: { runs: [fecRun(3)] } } });
  assert.equal(s.engine_jobs.money.parts[0].tone, 'green');
  assert.equal(S.buildSystemSummary({ roster: [], now: NOW }).engine_jobs, null);
});

// ── dashboard cards ──
const loadEngines = () => { const sb = { window: {}, console }; vm.runInNewContext(src('admin-engines.js'), sb); return sb.window.pdxEngines; };
const sw = (on) => ({ switches: [{ name: 'FEC_ENGINE_DISABLED', on: on.fec !== false, label: 'FEC' }, { name: 'PTR_TRADES_DISABLED', on: on.ptr !== false, label: 'Trades' }, { name: 'LDA_LOBBYING_DISABLED', on: on.lda !== false, label: 'Lobbying' }, { name: 'AIPAC_FEC_DISABLED', on: on.aipac !== false, label: 'AIPAC' }, { name: 'BILL_PROVISIONS_DISABLED', on: on.bills !== false, label: 'Bills' }], engines: [{ key: 'money', label: 'Money', switches: ['FEC_ENGINE_DISABLED', 'PTR_TRADES_DISABLED', 'LDA_LOBBYING_DISABLED', 'AIPAC_FEC_DISABLED'] }, { key: 'bills', label: 'Bill provisions', switches: ['BILL_PROVISIONS_DISABLED'] }] });
const cardOf = (summary, key, on = {}) => loadEngines().cards({ summary, engines: sw(on) }, NOW.getTime()).find((c) => c.key === key);
const summaryWith = (j) => JSON.parse(JSON.stringify({ engine_jobs: j }));

await t('cards: Money and Bill provisions show real colors and text instead of "No status yet"', () => {
  let c = cardOf(summaryWith(jobs()), 'money');
  assert.equal(c.tone, 'green'); assert.match(c.status, /Running fine/); assert.ok(c.notes.some((n) => /last good data/.test(n)));
  c = cardOf(summaryWith(jobs({ fec: { runs: [fecRun(90)] } })), 'money');
  assert.equal(c.tone, 'red'); assert.match(c.status, /Campaign finance \(FEC\): Pulls look stopped/); assert.ok(c.todo);
  c = cardOf(summaryWith(jobs({ ptr: { hb: hb({ last_finished: ago(300) }), db: db() } })), 'money');
  assert.equal(c.tone, 'yellow'); assert.match(c.status, /Stock trades/);
  const b = cardOf(summaryWith(jobs()), 'bills');
  assert.equal(b.tone, 'green'); assert.match(b.status, /Running fine/); assert.ok(b.last_run_at);
  assert.equal(cardOf(summaryWith(jobs({ bills: { hb: hb({ last_finished: ago(150) }), last_run: null } })), 'bills').tone, 'yellow');
  assert.equal(cardOf({}, 'money').tone, 'none');
  assert.equal(cardOf(summaryWith(jobs({ fec: null, ptr: null, lda: null })), 'money').tone, 'none');
});

await t('cards: a switched-off job is not judged; all four off → switched off', () => {
  const stale = jobs({ fec: { runs: [fecRun(600)] } });
  assert.equal(cardOf(summaryWith(stale), 'money').tone, 'red');
  assert.equal(cardOf(summaryWith(stale), 'money', { fec: false }).tone, 'green');
  assert.equal(cardOf(summaryWith(stale), 'money', { fec: false, ptr: false, lda: false, aipac: false }).tone, 'off');
});

await t('wiring: jobs write a heartbeat on finish and on abort; handler reads them; no new routes or migrations', () => {
  for (const [f, job] of [['ptr-trades-cron', 'ptr-trades'], ['lda-lobbying-cron', 'lda-lobbying'], ['bill-provisions', 'bill-provisions']]) {
    const s = src(`netlify/functions/${f}.mts`);
    assert.ok(new RegExp(`recordEngineHeartbeat\\([^\\n]*"${job}"|beat\\(`).test(s), `${f} has no heartbeat write`);
    assert.ok((s.match(/ok: false/g) || []).length >= 1, `${f} does not record a failure`);
  }
  assert.ok(/work: report\.attempted > 0/.test(src('netlify/functions/lda-lobbying-cron.mts')), 'lobbying idle runs not marked');
  const h = src('netlify/functions/system-summary-admin.mts');
  for (const k of ['pdx_fec_runs', 'pdx_ptr_trades', 'pdx_lda_lobbying', 'heartbeatKey', 'PROVISIONS_STATE_KEY']) assert.ok(h.includes(k), `handler does not read ${k}`);
  assert.ok(!/INSERT|UPDATE |DELETE/i.test(h.slice(h.indexOf('async function dbPersonStats'), h.indexOf('const readJson'))), 'the new reads must be read-only');
  assert.ok(!/Utah-first|equity/i.test(src('netlify/lib/engine-heartbeat.mjs') + src('netlify/lib/system-summary.mjs') + src('admin-engines.js')));
});

console.log(`\n${failures ? '✗' : '✓'} engine jobs status: ${passed} passed, ${failures} failed`);
if (failures) process.exit(1);
