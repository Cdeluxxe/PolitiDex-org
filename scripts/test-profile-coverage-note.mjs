#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────
// test-profile-coverage-note.mjs — "how much record is this read built on?"
// ─────────────────────────────────────────────────────────────────
// profile-coverage-note.js prints one small line under a profile's letterhead:
//   "Based on 42 recorded votes across 9 topics and 6 stated positions."
// It is a sample size. It must never become a grade, so this file pins:
//
//   1. UNIQUE COUNTING. One roll call is one vote (however it is listed), a topic
//      counts once, formal acts that are not votes are not votes.
//   2. ZERO / ONE / MANY read in plain, singular-aware words.
//   3. NOTHING IS SAID ABOUT A FETCH STILL IN FLIGHT. No record yet → no line.
//   4. IT FITS WITH WHAT IS ALREADY THERE. Executive files and files that carry a
//      reviewed "Documentation status" note do not get a second empty-file line.
//   5. IT RENDERS, ESCAPED, WITH A DOOR TO /about#how-we-score, and repaints when
//      the roll-call record lands.
//   6. THE WALLS: no percentage, no ratio, no grade words, no party labels, and it
//      is wired into the profile letterhead and both documents that render one.
//
//   node scripts/test-profile-coverage-note.mjs
// No database, no network, no browser.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, m + '\n    expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a));
const section = (t) => console.log('\n   ── ' + t);

const SRC = read('profile-coverage-note.js');

function world({ records = null, repeats = [], stated = 0, exec = false, emptyNote = false, noVR = false,
  more = false, moreVotes = 0, fetchFails = false } = {}) {
  const listeners = {};
  const host = { innerHTML: '' };
  const win = {
    addEventListener: (n, f) => { (listeners[n] = listeners[n] || []).push(f); },
    removeEventListener: (n, f) => { listeners[n] = (listeners[n] || []).filter((x) => x !== f); },
    __fetches: [],
    CustomEvent: function (n, o) { this.type = n; this.detail = o && o.detail; },
    dispatchEvent: (ev) => { (listeners[ev.type] || []).slice().forEach((f) => f(ev)); },
    PDXVotingRecord: noVR ? undefined : {
      memberRecords: () => win.__records,
      memberRepeats: () => repeats,
      // The memoised baseline read the Voting Record section already holds.
      fetchMember: (pid, o) => {
        win.__fetches.push(pid + ':' + JSON.stringify(o));
        return fetchFails ? Promise.reject(new Error('x'))
          : Promise.resolve({ hasMore: more, summary: { votes: moreVotes } });
      }
    },
    PDXConsistency: {
      profileCounts: () => ({ stated }),
      execActions: { eligible: () => exec }
    },
    PDXFormalIndex: { emptyNote: () => (emptyNote ? { note: 'x' } : null) },
    __records: records
  };
  const doc = {
    head: null,
    querySelector: (s) => (s.indexOf('data-pdxcn=') >= 0 ? host : null)
  };
  const timers = [];
  const ctx = { window: win, document: doc, setTimeout: (f) => { timers.push(f); return 1; } };
  win.window = win;
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  return { win, host, listeners, timers, N: win.PDXCoverageNote };
}
const tick = () => new Promise((r) => setImmediate(r));
// The first read of a landed record starts the (memoised) length check; let it settle.
const prime = async (w, pid = 'p1') => { w.N.read(pid, {}); await tick(); return w; };
const vote = (id, issues = [], extra = {}) => ({ kind: 'vote', rollcallId: id, issues: issues.map((k) => ({ issueKey: k })), ...extra });

// ═════════════════════════════════════════════════════════════════
section('1. Unique counting');
{
  const { N } = world();
  eq(JSON.stringify(N.countRecord([], [])), '{"votes":0,"topics":0}', 'empty record counts zero');
  eq(JSON.stringify(N.countRecord(null, null)), '{"votes":0,"topics":0}', 'null record counts zero, no throw');
  const recs = [
    vote(1, ['taxes', 'taxes', 'jobs']),          // same topic listed twice on one bill
    vote(2, ['taxes']),                            // second vote, same topic
    vote(1, ['taxes']),                            // same roll call listed again
    { kind: 'position', measureId: 9, issues: [{ issueKey: 'guns' }] }, // a formal act, not a vote
    vote(3, [])                                    // a vote not sorted into a topic yet
  ];
  const c = N.countRecord(recs, []);
  eq(c.votes, 3, 'three unique roll calls');
  eq(c.topics, 2, 'topics counted once each (taxes, jobs); a formal act adds none');
  const c2 = N.countRecord(recs, [vote(2, ['taxes']), vote(4, ['health'])]);
  eq(c2.votes, 4, 'repeat votes held out of the record add only roll calls not already counted');
  eq(c2.topics, 3, 'and their topics');
  // No rollcallId: fall back to the roll-call tuple, then measure+date+action.
  const t1 = { kind: 'vote', congress: 119, chamber: 'house', session: 1, rollNumber: 44, issues: [] };
  eq(N.countRecord([t1, { ...t1 }], []).votes, 1, 'same roll-call tuple counts once');
  const m1 = { kind: 'vote', measureId: 7, date: '2026-01-02', action: 'passage', issues: [] };
  eq(N.countRecord([m1, { ...m1 }, { ...m1, date: '2026-02-02' }], []).votes, 2, 'same measure+date+action counts once');
  eq(N.countRecord([{ kind: 'vote' }, { kind: 'vote' }], []).votes, 2, 'two rows with nothing to identify them are two, never merged into a guess');
  eq(N.countRecord([vote('a', ['x']), null, undefined], []).votes, 1, 'holes in the list are skipped');
}

// ═════════════════════════════════════════════════════════════════
section('2. Wording: zero, one, many');
{
  const say = async (o) => { const w = await prime(world(o)); return w.N.text(w.N.read('p1', {})); };
  const many = Array.from({ length: 42 }, (_, i) => vote(i + 1, ['t' + (i % 9)]));
  eq(await say({ records: many, stated: 6 }), 'Based on 42 recorded votes across 9 topics and 6 stated positions.', 'many / many');
  eq(await say({ records: [vote(1, ['a']), vote(2, ['a']), vote(3, ['a'])], stated: 1 }), 'Based on 3 recorded votes on 1 topic and 1 stated position.', 'one topic, one position singular');
  eq(await say({ records: [vote(1, ['a'])], stated: 4 }), 'Based on 1 recorded vote on 1 topic and 4 stated positions. Too few votes to show a pattern yet.', 'one vote');
  eq(await say({ records: [vote(1, ['a']), vote(2, ['b'])], stated: 0 }), 'Based on 2 recorded votes across 2 topics. No stated positions on file yet. Too few votes to show a pattern yet.', 'two votes, no statements');
  eq(await say({ records: many, stated: 0 }), 'Based on 42 recorded votes across 9 topics. No stated positions on file yet.', 'votes only');
  eq(await say({ records: [vote(1, [])], stated: 0 }), 'Based on 1 recorded vote. No stated positions on file yet. Too few votes to show a pattern yet.', 'a vote with no topic yet drops the topic clause');
  eq(await say({ records: [], stated: 7 }), 'Based on 7 stated positions. No recorded votes on file yet.', 'statements only');
  eq(await say({ records: [], stated: 1 }), 'Based on 1 stated position. No recorded votes on file yet.', 'one statement only');
  eq(await say({ records: [], stated: 0 }), 'Not enough on file yet: no recorded votes or stated positions.', 'nothing on file');
}

// ═════════════════════════════════════════════════════════════════
section('3. Quiet when it cannot be honest');
{
  let w = await prime(world({ records: null, stated: 5 }));
  eq(w.N.html('p1', {}), '', 'record still in flight → no line (never "no votes" about an unfinished fetch)');
  eq(w.win.__fetches.length, 0, 'and no request is started for a record that has not landed');
  w = await prime(world({ records: null, stated: 5, noVR: true }));
  eq(w.N.html('p1', {}), '', 'no voting-record module → no line');
  w = await prime(world({ records: [vote(1, ['a'])], stated: 5, exec: true }));
  eq(w.N.html('p1', {}), '', 'executive file → its own volume line speaks, not this one');
  w = await prime(world({ records: [], stated: 0, emptyNote: true }));
  eq(w.N.html('p1', {}), '', 'a reviewed Documentation status note already says why the file is empty');
  w = await prime(world({ records: [], stated: 3, emptyNote: true }));
  ok(w.N.html('p1', {}).indexOf('Based on 3 stated positions') >= 0, 'a reviewed empty note does not hide a stated-positions count');
  w = await prime(world({ records: [vote(1, ['a'])], stated: 0 }));
  eq(w.N.html('', {}), '', 'no pid → no line');
  // Before the length check has answered, nothing is said (a page is not the record).
  w = world({ records: [vote(1, ['a'])], stated: 2 });
  eq(w.N.html('p1', {}), '', 'first read, length check still in flight → no line');
  await tick();
  ok(w.N.html('p1', {}).indexOf('Based on 1 recorded vote') >= 0, 'and the line arrives once it has answered');
  eq(w.win.__fetches.length, 1, 'exactly one length check per person');
  eq(w.win.__fetches[0], 'p1:{"pageSize":100}', 'it asks for the baseline page the Voting Record section already holds (same query)');
  w.N.html('p1', {}); w.N.html('p1', {});
  eq(w.win.__fetches.length, 1, 'repaints do not ask again');
}

// ═════════════════════════════════════════════════════════════════
section('3b. A record longer than the one page the profile loads');
{
  const page = Array.from({ length: 100 }, (_, i) => vote(i + 1, ['t' + (i % 30)]));
  let w = await prime(world({ records: page, stated: 19, more: true, moreVotes: 221 }));
  eq(w.N.text(w.N.read('p1', {})), 'Based on 221 recorded votes and 19 stated positions.',
    'prints the true total from the response, not the page size, and leaves the topic clause out');
  w = await prime(world({ records: page, stated: 0, more: true, moreVotes: 221 }));
  eq(w.N.text(w.N.read('p1', {})), 'Based on 221 recorded votes. No stated positions on file yet.', 'long record, no statements');
  w = await prime(world({ records: page, stated: 3, more: true, moreVotes: 0 }));
  eq(w.N.html('p1', {}), '', 'a longer record with no stated total says nothing rather than print the page');
  w = await prime(world({ records: page, stated: 3, more: false, moreVotes: 0 }));
  eq(w.N.text(w.N.read('p1', {})), 'Based on 100 recorded votes across 30 topics and 3 stated positions.', 'a whole record (no more pages) keeps its topic count');
  w = await prime(world({ records: page.slice(0, 4), stated: 1, fetchFails: true }));
  eq(w.N.text(w.N.read('p1', {})), 'Based on 4 recorded votes across 4 topics and 1 stated position.', 'if the length check fails the record in hand is counted as it stands');
}

// ═════════════════════════════════════════════════════════════════
section('4. Renders, links, repaints');
{
  const w = await prime(world({ records: [vote(1, ['a']), vote(2, ['b']), vote(3, ['b'])], stated: 2 }));
  const h = w.N.html('p1', {});
  ok(h.indexOf('class="pdxcn"') >= 0, 'one .pdxcn paragraph');
  ok(h.indexOf('Based on 3 recorded votes across 2 topics and 2 stated positions.') >= 0, 'the sentence is in the markup');
  ok(h.indexOf('href="/about#how-we-score"') >= 0, 'a "What this means" door to /about#how-we-score');
  ok(h.indexOf('title="') >= 0, 'a tooltip says what the line counts');
  eq((h.match(/<p /g) || []).length, 1, 'exactly one paragraph');
  const wx = await prime(world({ records: [vote(1, ['a'])], stated: 0 }), '<b>"x"');
  const html = wx.N.html('<b>"x"', {});
  ok(html.length > 0, 'an odd pid still renders');
  ok(html.indexOf('<b>') < 0, 'a pid is escaped in the markup');

  // Mount: empty host first, filled when the record lands, same pid only.
  const m = await prime(world({ records: null, stated: 2 }));
  const host = m.N.mount('p1', {});
  ok(/^<div class="pdxcn-host" data-pdxcn="cn-p1-1"><\/div>$/.test(host), 'cold mount is an empty host (takes no room)');
  m.timers.forEach((f) => f());
  ok((m.listeners['pdx-consistency-warm'] || []).length === 1 && (m.listeners['pdx-record-noted'] || []).length === 1 &&
    (m.listeners['pdx-coverage-note-ready'] || []).length === 1, 'binds the warm seams and its own ready event');
  m.win.__records = [vote(1, ['a']), vote(2, ['a']), vote(3, ['a'])];
  m.listeners['pdx-record-noted'][0]({ detail: { pid: 'someone_else' } });
  eq(m.host.innerHTML, '', "another person's arrival does not repaint this host");
  m.listeners['pdx-record-noted'][0]({ detail: { pid: 'p1' } });
  eq(m.host.innerHTML, '', 'the record has landed but the length check has not answered yet → still empty');
  await tick();
  ok(m.host.innerHTML.indexOf('Based on 3 recorded votes on 1 topic and 2 stated positions.') >= 0, 'repaints (via its own ready event) once the length check answers');
  // alias: the cache key (canon) may differ from the id the page used
  m.host.innerHTML = '';
  m.listeners['pdx-record-noted'][0]({ detail: { pid: 'other_alias', canon: 'p1' } });
  ok(m.host.innerHTML.length > 0, 'an arrival announced under the canonical id still repaints');
}

// ═════════════════════════════════════════════════════════════════
section('5. Walls: a count, never a grade');
{
  const code = SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  ok(!/%/.test(code.replace(/'%/g, '')), 'no percent sign in the module (comments aside)');
  ok(!/\b(grade|score[sd]?|rank|tier|bipartisan|equity|utah-first|republican|democrat|liberal|conservative)\b/i.test(
    (function () { const w = world({ records: [vote(1, ['a'])], stated: 1 }); return w.N.text({ answered: true, votes: 1, topics: 1, statements: 1 }) + ' ' + w.N.TIP; })().replace(/This is a count of what we hold, not a score\./, '')
  ), 'no grade, party or banned words in the copy');
  ok(!/\bPDXWordAction\.(read|figure)\b|testedOf/.test(code), 'does not read or recompute the Word vs Action figure');
  ok(!/fetch\(|XMLHttpRequest/.test(code), 'no new request');
}

// ═════════════════════════════════════════════════════════════════
section('6. Wiring');
{
  const pf = read('profiles-full.js');
  ok(pf.indexOf('window.PDXCoverageNote.mount(id, p)') >= 0, 'profiles-full.js mounts the line under the letterhead');
  const i = pf.indexOf('window.PDXCoverageNote.mount(id, p)');
  const hero = pf.indexOf('<div class="profile-hero-score-lbl">');
  ok(hero > 0 && i > hero, 'the line sits after the letterhead score block');
  eq((pf.match(/PDXCoverageNote\.mount\(/g) || []).length, 1, 'mounted once');
  for (const f of ['person.html', 'index.html']) {
    const h = read(f);
    ok(h.indexOf('<script defer src="/profile-coverage-note.js"><\/script>') >= 0, f + ' loads the module (deferred)');
    ok(h.indexOf('/profile-coverage-note.js') > h.indexOf('/profile-spine.js'), f + ' loads it after profile-spine.js');
  }
}

if (failures.length) {
  console.error('\n✗ profile coverage note: ' + failures.length + ' failed, ' + passed + ' passed\n');
  failures.forEach((f) => console.error('  - ' + f));
  process.exit(1);
}
console.log('\n✓ profile coverage note: ' + passed + ' checks passed');
