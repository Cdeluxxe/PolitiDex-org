#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────
// test-vr-mapped-totals.mjs — the whole record's counts, for display lines only
// ─────────────────────────────────────────────────────────────────
// A profile loads one page of 100 records. Counts taken from that page read low for
// any member with a longer record. The API now carries the whole record's counts in
// summary (netlify/lib/vr-mapped-counts.mjs); this file pins:
//
//   1. THE SERVER MATCHES THE BROWSER. For a fixture of 140 records (repeat votes of
//      a same-text family, a committee position replaced by a floor vote, votes with
//      no issue mapping), fullRecordCounts() equals what voting-record.js counts
//      when handed the whole record: mappedVotes, mappedIssues, keptRecords.
//   2. THE PAGE ALONE READS LOW. The first 100 give fewer, which is the bug.
//   3. THE SAME SOURCE DATA. The families the server reads (db/vr-text-families.json)
//      are the ones voting-record.js's generated SAME_TEXT block carries.
//   4. DISPLAY ONLY. _pdxRecordMappedCounts (the coverage floor's and the verdicts'
//      feed) returns the same object before and after the totals are noted; only
//      _pdxRecordMappedDisplayCounts moves, and only when the record runs past one
//      page. Nothing that scores reads the display function.
//   5. THE WIRING. The summary and the offline pack both carry the fields; the three
//      printed lines read the display counts.
//
//   node scripts/test-vr-mapped-totals.mjs        No database, no network, no browser.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { makeSandbox } from './gen-hero-showcase.mjs';
import { fullRecordCounts, keepRecords } from '../netlify/lib/vr-mapped-counts.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + '\n    expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a));
const section = (t) => console.log('\n   ── ' + t);

const VR_SRC = read('voting-record.js');
function browser() {
  const win = makeSandbox();
  const ctx = vm.createContext(win);
  vm.runInContext(VR_SRC, ctx, { filename: 'voting-record.js' });
  return win;
}

// ── fixture: 140 records, newest first ───────────────────────────
let rc = 1000;
const mk = (n, o) => Object.assign({
  kind: 'vote', measureId: 5000 + n, number: 'H.R. ' + (100 + n), title: 'Bill ' + n, position: 'yea',
  rollcallId: rc++, congress: 119, issues: []
}, o || {});
const items = [];
// 100 ordinary recent votes: every 4th has no issue mapping.
for (let i = 0; i < 100; i++) {
  items.push(mk(i, { issues: i % 4 === 3 ? [] : [{ issueKey: 'k' + (i % 7) }] }));
}
// Older: 30 more votes, 25 mapped to NEW issue keys (so the page cannot see them).
for (let i = 100; i < 130; i++) {
  items.push(mk(i, { issues: i % 6 === 5 ? [] : [{ issueKey: 'older' + (i % 9) }, { issueKey: 'k1' }] }));
}
// Same-text family (Iran withdrawal): S.J.Res. 104 counted, 118 and 116 are repeats.
const fam = (num, pos) => mk(900 + Number(num), {
  number: 'S.J.Res. ' + num, measureId: 9000 + Number(num), position: pos,
  issues: [{ issueKey: 'restraint' }, { issueKey: 'war_powers' }]
});
items.push(fam('104', 'yea'), fam('118', 'yea'), fam('116', 'yea'));   // two repeats held
// A committee-stage position on a bill the member also voted on the floor: not counted.
items.push({ kind: 'position', measureId: 5001, number: 'H.R. 101', title: 'Bill 1', issues: [{ issueKey: 'k1' }], position: 'cosponsor', congress: 119 });
// A position on a bill with no floor vote: counted.
items.push({ kind: 'position', measureId: 7777, number: 'H.R. 7777', title: 'Alone', issues: [{ issueKey: 'solo' }], position: 'cosponsor', congress: 119 });
// A repeat that is the member's ONLY record of its position (nay) is kept.
items.push(fam('123', 'nay'));
const TOTAL = items.length;

// ═════════════════════════════════════════════════════════════════
section('1. Server totals = the browser\'s count of the whole record');
{
  const win = browser();
  win.PDXVotingRecord.noteMember('fx', items);
  const mc = win._pdxRecordMappedCounts('fx');
  const srv = fullRecordCounts(items);
  ok(TOTAL > 100, 'the fixture runs past one page');
  eq(srv.mappedVotes, mc.votes, 'mappedVotes = browser votes');
  eq(srv.mappedIssues, mc.issues, 'mappedIssues = browser issues');
  eq(srv.keptRecords, mc.total, 'keptRecords = browser total');
  eq(keepRecords(items).length, win.PDXVotingRecord.memberRecords('fx').length, 'the same records are kept');
  eq(TOTAL - srv.keptRecords, win.PDXVotingRecord.memberRepeats('fx').length, 'the same repeats are held out');
  ok(win.PDXVotingRecord.memberRepeats('fx').length === 2, 'the fixture holds two repeats (116 and 118) and keeps the lone nay');
  ok(mc.supersededActs === 1, 'the fixture has one replaced committee act');
  ok(srv.mappedVotes > 0 && srv.mappedIssues > 7, 'the fixture counts real figures');
}

// ═════════════════════════════════════════════════════════════════
section('2. The page alone reads low (the bug)');
{
  const win = browser();
  win.PDXVotingRecord.noteMember('fx', items.slice(0, 100));
  const page = win._pdxRecordMappedCounts('fx');
  const srv = fullRecordCounts(items);
  ok(page.votes < srv.mappedVotes, 'first page has fewer mapped votes (' + page.votes + ' < ' + srv.mappedVotes + ')');
  ok(page.issues < srv.mappedIssues, 'first page has fewer issues');
  ok(page.total < srv.keptRecords, 'first page has fewer records');
}

// ═════════════════════════════════════════════════════════════════
section('3. Same source data as the browser\'s SAME_TEXT block');
{
  const m = /var SAME_TEXT = (\{.*\});/.exec(VR_SRC);
  ok(!!m, 'SAME_TEXT block found');
  const st = JSON.parse(m[1]);
  const dbf = JSON.parse(read('db/vr-text-families.json')).families;
  const want = {};
  for (const f of dbf) for (const x of f.members) want[x.congress + '|' + x.number] = !!x.counted;
  const have = {};
  for (const f of Object.values(st.families)) for (const x of f.members) have[x.key] = !!x.counted;
  eq(have, want, 'families and counted flags in voting-record.js = db/vr-text-families.json');
  eq(Object.keys(st.byMeasure).sort(), Object.keys(want).sort(), 'byMeasure keys = family members');
}

// ═════════════════════════════════════════════════════════════════
section('4. Display only: the scoring feed does not move');
{
  const win = browser();
  const VR = win.PDXVotingRecord;
  VR.noteMember('fx', items.slice(0, 100));
  const before = JSON.stringify(win._pdxRecordMappedCounts('fx'));
  const disp0 = win._pdxRecordMappedDisplayCounts('fx');
  eq(JSON.stringify(disp0), before, 'no totals noted: display counts = loaded counts');
  const srv = fullRecordCounts(items);
  const page = { hasMore: true, summary: Object.assign({ votes: 135 }, srv) };
  VR._noteTotals('fx', true, page, false);
  eq(JSON.stringify(win._pdxRecordMappedCounts('fx')), before, '_pdxRecordMappedCounts is identical after totals are noted');
  const d = win._pdxRecordMappedDisplayCounts('fx');
  eq([d.votes, d.issues, d.total], [srv.mappedVotes, srv.mappedIssues, srv.keptRecords], 'display counts show the whole record');
  // Not a baseline read, a single page, or an old payload with no totals: nothing is stored.
  VR._noteTotals('a', false, page, false);
  VR._noteTotals('b', true, { hasMore: false, summary: page.summary }, false);
  VR._noteTotals('c', true, { hasMore: true, summary: { votes: 9 } }, false);
  ok(!VR._totals.a && !VR._totals.b && !VR._totals.c, 'filtered, single-page and field-less payloads store nothing');
  // An offline pack never replaces a live answer.
  VR._noteTotals('fx', true, { hasMore: true, summary: { mappedVotes: 1, mappedIssues: 1, keptRecords: 1 } }, true);
  eq(VR._totals.fx.mappedVotes, srv.mappedVotes, 'a pack does not overwrite live totals');
  VR.clearCache();
  ok(!VR._totals.fx, 'clearCache drops the totals');
  // Display never goes below what is held.
  VR.noteMember('fx', items);
  VR._noteTotals('fx', true, { hasMore: true, summary: { mappedVotes: 1, mappedIssues: 1, keptRecords: 1 } }, false);
  eq(win._pdxRecordMappedDisplayCounts('fx').votes, win._pdxRecordMappedCounts('fx').votes, 'display counts never read below the loaded record');
}
{
  // The feed into the coverage floor and verdicts is still the loaded count.
  const dir = /window\._pdxRecordDirection = function[\s\S]*?\n  \};/.exec(VR_SRC)[0];
  const views = /window\._pdxRecordViews = function[\s\S]*?\n  \};/.exec(VR_SRC)[0];
  ok(/_pdxRecordMappedCounts\(pid\)/.test(dir) && /memberRecordCount: counts \? counts\.votes : null/.test(dir), '_pdxRecordDirection still feeds memberRecordCount from _pdxRecordMappedCounts');
  ok(/_pdxRecordMappedCounts\(pid\)/.test(views) && /memberRecordCount: counts \? counts\.votes : null/.test(views), '_pdxRecordViews still feeds memberRecordCount from _pdxRecordMappedCounts');
  ok(!/DisplayCounts/.test(dir + views), 'neither scoring feed reads the display counts');
  // Only the four printed lines (and the definition) mention the display function.
  const users = fs.readdirSync(ROOT).filter((f) => f.endsWith('.js') && f !== 'sw.js')
    .filter((f) => read(f).includes('_pdxRecordMappedDisplayCounts')).sort();
  eq(users, ['consistency.js', 'profile-card.js', 'voting-record.js', 'word-action.js'], 'only the four printing files read the display counts');
}

// ═════════════════════════════════════════════════════════════════
section('5. The wiring');
{
  const api = read('netlify/functions/voting-record.mts');
  const pack = read('netlify/lib/vr-pack.ts');
  ok(/\.\.\.fullRecordCounts\(all\)/.test(api), 'the live summary spreads fullRecordCounts(all), counted before paging');
  ok(/\.\.\.fullRecordCounts\(items\)/.test(pack), 'the offline pack summary carries them, counted before its cap');
  ok(/_noteTotals\(id, qs === PDXVotingRecord\._ssBaselineQs, data, false\)/.test(VR_SRC), 'a live baseline read notes the totals');
  ok(/_noteTotals\(id, true, data, true\)/.test(VR_SRC), 'a pack read notes them without replacing a live one');
  ok(/navPillCount[\s\S]*?_pdxRecordMappedDisplayCounts/.test(VR_SRC), 'the Votes pill reads the display counts');
  ok(/_pdxRecordMappedDisplayCounts\(pid\)/.test(read('consistency.js')), 'the Official Record line reads the display counts');
  ok(/_pdxRecordMappedDisplayCounts/.test(read('word-action.js')), 'the letterhead depth line reads the display counts');
  ok(/function voteCoverage[\s\S]*?_pdxRecordMappedDisplayCounts\(pid\)[\s\S]*?\n  \}/.test(read('profile-card.js')), 'the profile card coverage line reads the display counts');
}

// ═════════════════════════════════════════════════════════════════
section('6. The profile card\'s coverage line');
{
  const card = /  function voteCoverage\(pid\) \{[\s\S]*?\n  \}/.exec(read('profile-card.js'))[0];
  function cardWin(page, totals) {
    const win = browser();
    if (page) win.PDXVotingRecord.noteMember('fx', page);
    if (totals) win.PDXVotingRecord._noteTotals('fx', true, { hasMore: true, summary: totals }, false);
    const ctx = vm.createContext({ window: win });
    vm.runInContext(card + '\nthis.voteCoverage = voteCoverage;', ctx);
    return { win, ctx };
  }
  const srv = fullRecordCounts(items);
  const a = cardWin(items.slice(0, 100), null);
  const before = JSON.stringify(a.win._pdxRecordMappedCounts('fx'));
  eq(a.ctx.voteCoverage('fx').votes, a.win._pdxRecordMappedCounts('fx').votes, 'no totals (record fits one page, or old payload): the loaded count, as before');
  const b = cardWin(items.slice(0, 100), srv);
  eq([b.ctx.voteCoverage('fx').votes, b.ctx.voteCoverage('fx').issues], [srv.mappedVotes, srv.mappedIssues], 'past one page: the card prints the whole record');
  eq(JSON.stringify(b.win._pdxRecordMappedCounts('fx')), before, '_pdxRecordMappedCounts (the scoring feed) is unchanged by it');
  const c = cardWin(null, null);
  ok(c.ctx.voteCoverage('fx') === null, 'record not landed: still null');
}
console.log('\n   ' + passed + ' passed, ' + failures.length + ' failed');
if (failures.length) { failures.forEach((f) => console.log('   ✗ ' + f)); process.exit(1); }
