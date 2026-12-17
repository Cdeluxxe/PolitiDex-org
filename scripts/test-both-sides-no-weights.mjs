#!/usr/bin/env node
// Item 4 (approved audit fix):
//   1. BOTH SIDES EACH COUNT. A yea or nay on a bill filed both ways on a topic counts
//      each side, each separate idea 1 on its side. Checked in every reader:
//      stance-helpers.js (_findIssueMapping sides, the issue-record summary, the
//      record-direction index), voting-record.js alignment, share-record-image.js,
//      receipt-cards.js. Each reader is executed on a fixture.
//   2. H.R. 1 health_rural is filed both ways by migration 20270101001041.
//   3. NO WEIGHTS: db/vr-issue-seed.json rows carry no weight or isPrimary.
// No database, no network. Exit code is non-zero on any failure.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const R = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, m + ' — expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a));

function sandbox() {
  const ctx = { window: {}, console, document: undefined, navigator: {} };
  ctx.window.window = ctx.window;
  ctx.self = ctx.window;
  vm.createContext(ctx);
  return ctx;
}
const ctx = sandbox();
vm.runInContext(R('stance-helpers.js'), ctx);
const w = ctx.window;

const KEY = 'climate_action';
const both = (pos, extra = {}) => ({
  kind: 'vote', position: pos, measureId: 5, congress: 119, number: 'H.R. 7567', actionType: 'passage',
  date: '2026-04-30', ...extra,
  issues: [
    { issueKey: KEY, supportMeaning: 'yea_supports', provisionPoints: 2 },
    { issueKey: KEY, supportMeaning: 'yea_opposes', provisionPoints: 1 },
  ],
});

console.log('\n── stance-helpers.js');
{
  const m = w._pdxIssueMapping(both('yea'), KEY);
  ok(m && m.bothSides === true, '_findIssueMapping marks a key filed both ways');
  eq(m && m.sides && m.sides.length, 2, '_findIssueMapping returns one mapping per side');
  const ry = w._pdxBothSideReads(both('yea'), m);
  eq(JSON.stringify(ry.map((r) => [r.mapping.supportMeaning, r.eff, r.n])), JSON.stringify([['yea_supports', true, 2], ['yea_opposes', false, 1]]), 'yea: supports side supported (2 ideas), opposes side opposed (1 idea)');
  const rn = w._pdxBothSideReads(both('nay'), m);
  eq(JSON.stringify(rn.map((r) => [r.eff, r.n])), JSON.stringify([[false, 2], [true, 1]]), 'nay flips both sides');
  eq(w._pdxBothSideReads(both('present'), m), null, 'present: no direction on either side');
  const one = { ...both('yea'), issues: [{ issueKey: KEY, supportMeaning: 'yea_supports' }] };
  eq(w._pdxBothSideReads(one, w._pdxIssueMapping(one, KEY)), null, 'a one-sided mapping is not a both-sides read');

  let s = w._issueRecordSummary(KEY, 'support', [both('yea')]);
  eq(s.consistent, 2, 'summary, support stance, yea: the supports side (2 ideas) is consistent');
  eq(s.contradicts, 1, 'summary, support stance, yea: the opposes side (1 idea) contradicts');
  s = w._issueRecordSummary(KEY, 'support', [both('nay')]);
  eq(s.consistent, 1, 'summary, support stance, nay: 1 consistent');
  eq(s.contradicts, 2, 'summary, support stance, nay: 2 contradict');
  s = w._issueRecordSummary(KEY, 'oppose', [both('yea')]);
  eq(s.consistent, 1, 'summary, oppose stance, yea: 1 consistent');
  eq(s.contradicts, 2, 'summary, oppose stance, yea: 2 contradict');
  s = w._issueRecordSummary(KEY, 'support', [both('present')]);
  eq(s.consistent + s.contradicts, 0, 'summary, present: nothing judged');
  s = w._issueRecordSummary(KEY, 'support', [both('yea'), both('yea', { actionType: 'cloture', date: '2026-04-28' })]);
  eq(s.consistent, 2, 'summary: two roll calls on one both-sides bill count the bill once (consistent 2)');
  eq(s.contradicts, 1, 'summary: two roll calls on one both-sides bill count the bill once (contradicts 1)');
  const single = { ...both('yea'), issues: [{ issueKey: KEY, supportMeaning: 'yea_supports', provisionPoints: 3 }] };
  s = w._issueRecordSummary(KEY, 'support', [single]);
  eq(s.consistent, 3, 'summary: a one-sided bill is unchanged (3 ideas, consistent)');

  let rd = w._recordDirectionIndex(KEY, [both('yea')]);
  eq(rd.advances, 1, 'record-direction index, yea: counts once on advances');
  eq(rd.opposes, 1, 'record-direction index, yea: counts once on opposes');
  eq(rd.advancePoints, 2, 'record-direction index, yea: advances carries the supports side ideas (2)');
  eq(rd.opposePoints, 1, 'record-direction index, yea: opposes carries the opposes side ideas (1)');
  rd = w._recordDirectionIndex(KEY, [both('nay')]);
  eq(rd.advancePoints, 1, 'record-direction index, nay: advances carries 1');
  eq(rd.opposePoints, 2, 'record-direction index, nay: opposes carries 2');
  rd = w._recordDirectionIndex(KEY, [both('yea'), both('yea', { actionType: 'cloture', date: '2026-04-28' })]);
  eq(rd.advancePoints, 2, 'record-direction index: two roll calls on one bill count once (advances 2)');
  eq(rd.opposePoints, 1, 'record-direction index: two roll calls on one bill count once (opposes 1)');
  rd = w._recordDirectionIndex(KEY, [both('present')]);
  eq(rd.advances + rd.opposes, 0, 'record-direction index, present: no side');
}


// ── Every reader, executed on one fixture with a bill filed both ways ────────
// Loads the real reader files in a vm sandbox and reads their public output.
// stance-helpers.js: _issueRecordSummary and _recordDirectionIndex.
// voting-record.js: window._alignmentVotesAdapter (reads _alignmentOfRecord).
// share-record-image.js: PDXShareRecordImage.topicVotes.
// receipt-cards.js: PDXReceiptCards.recordDirectionCandidates (citation pool).
console.log('\n── every reader executed');
{
  const KEY2 = 'health_rural';
  const noopEl = () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    setAttribute() {}, getAttribute: () => null, appendChild() {}, removeChild() {}, querySelector: () => null,
    querySelectorAll: () => [], addEventListener() {}, removeEventListener() {}, focus() {}, closest: () => null,
    insertAdjacentHTML() {}, remove() {} });
  function bootReaders(files) {
    const c = { console, location: { hash: '', origin: 'https://politidex.fyi', pathname: '/' }, navigator: {},
      setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0,
      JSON, Math, Date, Promise, encodeURIComponent, decodeURIComponent,
      document: { readyState: 'complete', head: noopEl(), body: noopEl(), documentElement: noopEl(), createElement: noopEl,
        getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} } };
    c.window = c; c.self = c; c.addEventListener = () => {};
    c.ISSUE_MAP = { health_rural: { label: 'Rural Health' }, energy_production: { label: 'Energy Production' } };
    c.PROFILES = { rep: { name: 'Rep. Fixture', office: 'U.S. House', state: 'UT', party: 'R' } };
    vm.createContext(c);
    for (const f of files) vm.runInContext(R(f), c, { filename: f });
    return c;
  }
  const mk = (id, pos, issues, o = {}) => ({
    kind: 'vote', measureId: id, congress: 119, session: 1, rollNumber: 100 + id, measureType: 'bill',
    number: 'H.R. ' + id, title: 'Act ' + id, chamber: 'house', result: 'Passed',
    date: '2026-0' + ((id % 8) + 1) + '-10', action: 'On Passage', actionType: 'passage', position: pos,
    isProcedural: false, source: { url: 'https://www.congress.gov/bill/119th-congress/house-bill/' + id, label: 'Congress.gov' },
    issues, ...o,
  });
  // H.R. 1 filed both ways on health_rural: Sec. 71401 supports (1 idea), Secs. 71115-16 oppose (1 idea).
  const HR1_BOTH = [
    { issueKey: KEY2, supportMeaning: 'yea_supports', provisionPoints: 1 },
    { issueKey: KEY2, supportMeaning: 'yea_opposes', provisionPoints: 1 },
  ];
  const hr1Yea = mk(1, 'yea', HR1_BOTH, { date: '2026-12-01' });
  const hr1Nay = mk(1, 'nay', HR1_BOTH, { date: '2026-12-01' });

  // stance-helpers.js
  {
    const c = bootReaders(['stance-helpers.js']);
    const s = c._issueRecordSummary(KEY2, 'support', [hr1Yea]);
    eq(s.consistent, 1, 'stance-helpers summary: yea on H.R. 1 counts 1 support');
    eq(s.contradicts, 1, 'stance-helpers summary: yea on H.R. 1 counts 1 oppose');
    const rd = c._recordDirectionIndex(KEY2, [hr1Yea]);
    eq(rd.advances, 1, 'stance-helpers record-direction: H.R. 1 counts once on advances');
    eq(rd.opposes, 1, 'stance-helpers record-direction: H.R. 1 counts once on opposes');
  }

  // voting-record.js — a both-sides key next to a one-sided key that advances.
  // Counted on both sides, the vote reads 'partial'; dropped, it would read 'kept'.
  {
    const c = bootReaders(['stance-helpers.js', 'consistency.js', 'say-vs-do.js', 'voting-record.js']);
    const mixedKeys = mk(20, 'yea', [...HR1_BOTH, { issueKey: 'energy_production', supportMeaning: 'yea_supports' }]);
    const oneSided = mk(21, 'yea', [{ issueKey: 'energy_production', supportMeaning: 'yea_supports' }]);
    const store = [mixedKeys, oneSided, hr1Nay];
    c.PDXVotingRecord.memberRecords = (p) => (p === 'rep' ? store : null);
    const out = c._alignmentVotesAdapter('rep');
    const by = (b) => (out.find((x) => x.bill === b) || {}).alignment;
    eq(by('H.R. 20'), 'partial', 'voting-record alignment: a both-sides key counts on both sides, so the vote is partial');
    eq(by('H.R. 21'), 'kept', 'voting-record alignment: a one-sided advancing key is unchanged (kept)');
    eq(by('H.R. 1'), 'partial', 'voting-record alignment: a nay on a both-sides-only bill reads partial');
  }

  // share-record-image.js — the both-sides bill is listed once on each verdict side.
  {
    const c = bootReaders(['stance-helpers.js', 'share-record-image.js']);
    const one = mk(2, 'yea', [{ issueKey: KEY2, supportMeaning: 'yea_supports' }]);
    const tv = c.PDXShareRecordImage.topicVotes({ issueKey: KEY2, issueStance: 'support' }, [hr1Yea, one]);
    const rows = (tv && tv.rows) || [];
    const has = (id, v) => rows.some((r) => r.ident === id && r.verdict === v);
    ok(has('H.R. 1', 'consistent'), 'share-record-image topicVotes: H.R. 1 listed on Backs it up');
    ok(has('H.R. 1', 'contradicts'), 'share-record-image topicVotes: H.R. 1 listed on Contradicts');
    eq(tv && tv.votes, 3, 'share-record-image topicVotes: H.R. 1 counts one vote on each side (3 with the one-sided bill)');
    const tn = c.PDXShareRecordImage.topicVotes({ issueKey: KEY2, issueStance: 'support' }, [hr1Nay]);
    const rn = (tn && tn.rows) || [];
    ok(rn.some((r) => r.ident === 'H.R. 1' && r.verdict === 'consistent') && rn.some((r) => r.ident === 'H.R. 1' && r.verdict === 'contradicts'),
      'share-record-image topicVotes: a nay on H.R. 1 is also listed on both sides');
  }

  // receipt-cards.js — the both-sides bill is citable on both sides.
  {
    const c = bootReaders(['stance-helpers.js', 'consistency.js', 'say-vs-do.js', 'voting-record.js', 'receipt-cards.js']);
    const recs = [];
    for (let i = 2; i <= 7; i++) recs.push(mk(i, 'yea', [{ issueKey: KEY2, supportMeaning: 'yea_supports' }]));
    recs.push(hr1Yea);
    c.PDXVotingRecord.memberRecords = (p) => (p === 'rep' ? recs : null);
    c.PDXVotingRecord.fetchMember = () => Promise.resolve({ items: recs });
    c.PDXVotingRecord.noteMember = () => {};
    const cand = c.PDXReceiptCards.recordDirectionCandidates('rep').find((k) => k.issueKey === KEY2);
    ok(!!cand, 'receipt-cards: a record-direction candidate exists for health_rural');
    eq(cand && cand.idx.advances, 7, 'receipt-cards: index counts H.R. 1 on advances (6 one-sided + 1)');
    eq(cand && cand.idx.opposes, 1, 'receipt-cards: index counts H.R. 1 on opposes');
    const other = cand && cand.other && cand.other.item;
    eq(other && other.number, 'H.R. 1', 'receipt-cards: H.R. 1 is citable as the cut-against-it example');
    const lead = cand && cand.lead && cand.lead.item;
    eq(lead && lead.number, 'H.R. 1', 'receipt-cards: H.R. 1 is citable as the advanced-it example');
  }
}

console.log('\n── H.R. 1 health_rural migration');
{
  const f = 'netlify/database/migrations/20270101001041_vr_hr1_health_rural_both_sides.sql';
  ok(fs.existsSync(path.join(ROOT, f)), 'migration 20270101001041 exists');
  const sql = fs.existsSync(path.join(ROOT, f)) ? R(f) : '';
  ok(/'health_rural', 'yea_supports'/.test(sql), 'health_rural filed yea_supports (Sec. 71401)');
  ok(/'health_rural', 'yea_opposes'/.test(sql), 'health_rural filed yea_opposes (Secs. 71115-16)');
  ok(!/\bweight\b|is_primary/.test(sql.replace(/--.*$/gm, '')), 'the migration sets no weight or primary');
}

console.log('\n── no weights in the seed');
{
  const seed = JSON.parse(R('db/vr-issue-seed.json'));
  let bad = 0, rows = 0;
  for (const m of seed.measures) for (const i of m.issues || []) { rows++; if ('weight' in i || 'isPrimary' in i) bad++; }
  ok(rows > 0, 'seed has rows');
  eq(bad, 0, 'no seed row carries weight or isPrimary');
  ok(fs.existsSync(path.join(ROOT, 'db/vr-provision-weights.json')), 'db/vr-provision-weights.json is kept (generators and tests read it)');
}

console.log('\n' + (failures.length ? '✗' : '✓') + ' both sides / no weights: ' + passed + ' passed, ' + failures.length + ' failed');
for (const f of failures) console.log('  ✗ ' + f);
process.exit(failures.length ? 1 : 0);
