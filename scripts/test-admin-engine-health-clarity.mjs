#!/usr/bin/env node
// test-admin-engine-health-clarity.mjs — /admin engine cards and Engine Health say which job they cover.
//   · Bill & vote actions: a run with errors shows the error TEXT (first 5, "+N more"), the roll-call
//     breakdown (done / retrying / parked / no bill / unsupported), and says it is not the voting-record ingest.
//   · System summary: the "Vote-actions ingest: N error(s)" line carries the first error and the job scope.
//   · Engine Health: "No errors" names the jobs it covers; the parity pills always add up to "checked"
//     (matched + mismatched + missing + read errors, "other" if anything is left).
//   node scripts/test-admin-engine-health-clarity.mjs   (no network, no database)
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = (f) => readFileSync(path.join(root, f), 'utf8');
let failures = 0, passed = 0;
const t = async (name, fn) => {
  try { await fn(); passed++; console.log('  ✓', name); }
  catch (e) { failures++; console.error('  ✗', name, '\n    ', e.message); }
};
const NOW = Date.parse('2026-12-03T17:00:00Z');
const ERRS = ['house-119-2-331: HTTP 500 from congress.gov', 'page hr-119-5267: timed out', 'bills 119: fetch failed', 'a4', 'a5', 'a6 <script>x</script>', 'a7'];
const lastRun = { at: new Date(NOW - 20 * 60000).toISOString(), done: 0, votesInserted: 0, processed: 9, incomplete: 2, parked: 1, noMeasure: 6, unsupported: 0, errors: ERRS.slice(0, 3) };
const va = { lastRun, bills: { bills: 2097 }, votes: { roll_calls: 3116 } };

const box = { innerHTML: '', addEventListener() {}, querySelector() { return null; } };
const sandbox = { window: {}, console, document: { getElementById: (id) => (id === 'engines-dash' ? box : null) }, auth: null, fetch: async () => ({ ok: true, json: async () => ({}) }) };
vm.runInNewContext(src('admin-engines.js'), sandbox);
vm.runInNewContext(src('admin-system-summary.js'), sandbox);
const eng = sandbox.window.pdxEngines, sys = sandbox.window.pdxSystemSummary;
const vaCard = (v) => eng.cards({ voteActions: v }, NOW).find((c) => c.key === 'vote-actions');

await t('vote-actions card with errors: error text, breakdown, and job scope are on the card', () => {
  const c = vaCard(va);
  assert.equal(c.tone, 'yellow');
  assert.match(c.status, /The last run had 3 error\(s\)/);
  assert.match(c.status, /not the voting-record ingest/);
  assert.equal(JSON.stringify(c.details.items), JSON.stringify(ERRS.slice(0, 3)));
  assert.equal(c.details.more, 0);
  assert.match(c.notes[0], /9 roll call\(s\): 0 done, 2 retrying, 1 parked, 6 with no bill attached/);
  assert.equal(JSON.stringify(c.numbers.map((x) => [x.label, x.value])), JSON.stringify([['Bills tracked', '2,097'], ['Roll calls', '3,116'], ['Votes added last run', '0']]));
});

await t('vote-actions card: lists at most 5 errors, counts the rest, clips long text, escapes HTML', () => {
  const c = vaCard({ ...va, lastRun: { ...lastRun, errors: [...ERRS, 'x'.repeat(500)] } });
  assert.equal(c.details.items.length, 5);
  assert.equal(c.details.more, 3);
  const long = vaCard({ ...va, lastRun: { ...lastRun, errors: ['y'.repeat(500)] } });
  assert.equal(long.details.items[0].length, 240);
  const html = eng.render({ voteActions: { ...va, lastRun: { ...lastRun, errors: ERRS } } }, NOW);
  assert.ok(html.includes('What the errors say'));
  assert.ok(html.includes('house-119-2-331: HTTP 500 from congress.gov'));
  assert.ok(html.includes('+ 2 more in the Netlify log for vote-actions-cron'));
  assert.ok(html.includes('a6 &lt;script&gt;x&lt;/script&gt;') === false, 'only first 5 shown');
  const esc = eng.render({ voteActions: { ...va, lastRun: { ...lastRun, errors: ['<img onerror=1>'] } } }, NOW);
  assert.ok(!esc.includes('<img onerror=1>') && esc.includes('&lt;img onerror=1&gt;'));
});

await t('vote-actions card: no errors → no details block, still green when fresh', () => {
  const c = vaCard({ ...va, lastRun: { ...lastRun, errors: [] } });
  assert.equal(c.tone, 'green');
  assert.equal(c.details, null);
  assert.ok(!eng.render({ voteActions: { ...va, lastRun: { ...lastRun, errors: [] } } }, NOW).includes('data-eng-details'));
});

await t('system summary: the vote-actions line names the job and shows the first error', () => {
  const items = sys.problems({ summary: { quality: {} }, voteActions: va });
  const line = items.find((x) => /Vote-actions ingest/.test(x.text));
  assert.ok(line, 'line present');
  assert.match(line.text, /separate from the voting-record ingest/);
  assert.match(line.text, /3 error\(s\) in the last run\. First: house-119-2-331: HTTP 500/);
});

// ── Engine Health (admin-vr-health.js) ──
function mountHealth(h) {
  const els = {};
  const el = (id) => (els[id] ||= { id, innerHTML: '', textContent: '', addEventListener() {} });
  const sb = { document: { getElementById: el }, auth: { currentUser: { getIdToken: async () => 'tok' } }, console,
    fetch: async () => ({ ok: true, status: 200, json: async () => ({ health: h }) }) };
  vm.runInNewContext(src('admin-vr-health.js'), sb);
  return new Promise((r) => setTimeout(() => r(els), 20));
}
const parity = (o) => ({ kind: 'parity', ranAt: '2026-12-02T23:00:00Z', checked: 7, matched: 0, mismatched: 1, missing: 2, failed: 4, stoppedEarly: false, errors: [], results: [], ...o });
const pillNums = (html) => [...html.matchAll(/(\d+) (matched|mismatched|missing|read errors|other)</g)].map((m) => [m[2], +m[1]]);

await t('Engine Health: "No errors" is scoped to the jobs it covers', async () => {
  const els = await mountHealth({ ok: true, checkedAt: '2026-12-03T16:53:48Z', failures: [], lastSuccessfulRuns: {}, parity: parity({}) });
  assert.match(els['vrh-meta'].textContent, /^✓ No errors in the voting-record ingest or executive-action jobs · checked /);
});

await t('Engine Health parity: pills always show every bucket and add up to "checked"', async () => {
  const els = await mountHealth({ ok: true, failures: [], lastSuccessfulRuns: {}, parity: parity({}) });
  const html = els['vrh-parity-counts'].innerHTML;
  const nums = pillNums(html);
  assert.deepEqual(nums, [['matched', 0], ['mismatched', 1], ['missing', 2], ['read errors', 4]]);
  assert.equal(nums.reduce((a, [, n]) => a + n, 0), 7);
  assert.match(html, /7 item\(s\) checked \(7 accounted for above\)/);
  assert.ok(html.includes('separate from the hourly Bill &amp; vote actions job'));
});

await t('Engine Health parity: zero buckets still render; an unexplained remainder shows as "other"; early stop is said', async () => {
  let html = (await mountHealth({ ok: true, failures: [], lastSuccessfulRuns: {}, parity: parity({ checked: 5, matched: 5, mismatched: 0, missing: 0, failed: 0 }) }))['vrh-parity-counts'].innerHTML;
  assert.deepEqual(pillNums(html), [['matched', 5], ['mismatched', 0], ['missing', 0], ['read errors', 0]]);
  html = (await mountHealth({ ok: true, failures: [], lastSuccessfulRuns: {}, parity: parity({ checked: 7, matched: 1, mismatched: 1, missing: 0, failed: 0, stoppedEarly: true }) }))['vrh-parity-counts'].innerHTML;
  assert.deepEqual(pillNums(html).at(-1), ['other', 5]);
  assert.match(html, /Stopped early/);
});

await t('no banned wording in the touched UI files', () => {
  const all = ['admin-engines.js', 'admin-system-summary.js', 'admin-vr-health.js'].map(src).join('\n');
  assert.ok(!/Utah-first|equity/i.test(all));
});

console.log(failures ? `\n✗ engine health clarity: ${failures} failed, ${passed} passed` : `\n✓ engine health clarity: ${passed} passed, 0 failed`);
process.exit(failures ? 1 : 0);
