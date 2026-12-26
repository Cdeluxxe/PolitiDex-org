/* ═══════════════════════════════════════════════════════════════════════════
   test-word-action.mjs — the ⚖️ Word vs Action model and its guardrails
   ────────────────────────────────────────────────────────────────────────────
   Word vs Action is now the primary accountability read on every profile: one
   pool of documented word in three weighted tiers, tested against the Official
   Record. That makes it the single place where this app could most easily start
   lying — by inventing a position, by manufacturing a contradiction, by
   publishing a percentage that rests on one vote, or by scoring a stance card
   against the very roll call the card was written from.

   So this file does not check that the module "works". It checks that the five
   rules in its own header hold when the model is EXERCISED, with a real
   sandboxed window and a stubbed Official Record that can be made to say
   anything. Where a rule is a promise about honesty, the test tries to break it.

   Sections:
     1. Load + shape
     2. Tier ladder — weights, order, and the words that stand in for them
     3. Rule 1 — no invented word
     4. Rule 2 — no forced contradictions
     5. Rule 3 — a position is never its own test  (the circularity guard)
     6. Rule 4 — fail closed, in the number AND in the words
     7. Rule 5 — no double counting
     8. Branding → issue key: unambiguous or nothing
     9. Connecting the Dots: word → named actions → outcome
    10. The surfaces: mount, demotion, async re-render, precache
    11. Massie as the reference profile
    12. The hero ring carries the one primary read
    13. "What feeds this score" — the layers name their own role
    14. Mobile-first CSS
   ═══════════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

let passed = 0;
const failures = [];
const ok = (cond, msg) => { if (cond) passed++; else failures.push(msg); };
const eq = (a, b, msg) => ok(a === b, `${msg}\n    expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
// A probe target that has been renamed or removed makes every assertion built on
// it vacuously true. That is a broken harness, not a passing model — exit loudly.
const must = (cond, msg) => {
  if (cond) { passed++; return; }
  console.error(`\n✗ word action: STALE HARNESS — ${msg}\n`);
  process.exit(2);
};

const WA_SRC = read('word-action.js');
const WA_CSS = read('word-action.css');
const PROFILES = read('profiles-full.js');
const CONNECT = read('profile-connect.js');
const CONNECT_CSS = read('profile-connect.css');
const INDEX = read('index.html');
const SW = read('sw.js');

// ═════════════════════════════════════════════════════════════════════════════
// A sandbox that can be told exactly what the record says
// ═════════════════════════════════════════════════════════════════════════════
const VERDICTS = {
  consistent:  { key: 'consistent',  ico: '✓', label: 'Backs it up',                 short: 'Their record backs up what they say.', tone: 'good', color: '#6ee7a0', cls: 'good' },
  contradicts: { key: 'contradicts', ico: '⚠', label: 'Says one thing, does another', short: 'Their record cuts against it.',        tone: 'bad',  color: '#f87171', cls: 'bad' },
  mixed:       { key: 'mixed',       ico: '◑', label: 'Mixed record',                 short: 'Their record cuts both ways.',         tone: 'mid',  color: '#fbbf24', cls: 'mid' },
  limited:     { key: 'limited',     ico: '…', label: 'Limited record',               short: 'Not enough on record yet.',            tone: 'none', color: '#9fb4d4', cls: 'none' },
  no_record:   { key: 'no_record',   ico: '—', label: 'No record',                    short: 'Nothing on record.',                   tone: 'none', color: '#9fb4d4', cls: 'none' },
  no_stance:   { key: 'no_stance',   ico: '—', label: 'No stated position',           short: 'No position on file.',                 tone: 'none', color: '#9fb4d4', cls: 'none' },
  pending:     { key: 'pending',     ico: '⏳', label: 'Loading the record…',          short: 'Loading the record…',                            tone: 'none', color: '#9fb4d4', cls: 'none' }
};

// The 110-key issue vocabulary, lifted from its real definition rather than
// re-declared here, so a keyword change in the app is seen by these tests.
function realIssueMap() {
  const at = read('alignment-tool.js');
  const i = at.indexOf('var ISSUE_MAP = {');
  must(i !== -1, 'alignment-tool.js no longer defines `var ISSUE_MAP = {`');
  const start = at.indexOf('{', i);
  let depth = 0, j = start;
  for (; j < at.length; j++) {
    if (at[j] === '{') depth++;
    else if (at[j] === '}') { depth--; if (!depth) { j++; break; } }
  }
  const map = vm.runInNewContext('(' + at.slice(start, j) + ')');
  must(Object.keys(map).length > 80, 'ISSUE_MAP extraction produced too few keys to be the real map');
  return map;
}
const ISSUE_MAP = realIssueMap();

/**
 * Build a fresh PDXWordAction over a controllable world.
 *   stances: array of curated stance cards (the shape stance-helpers returns)
 *   record:  { issueKey: {score, token, judged} | 'pending' | null }
 *   person:  the roster record (promises / issues / kept / broken / pending)
 */
function build({ stances = [], record = {}, person = {}, items = null } = {}) {
  const win = {};
  // Deferred work and warm listeners are captured rather than dropped, so a test
  // can drive the async path (mount → record warms → re-render) the way a browser
  // would. Nothing runs until a test asks: `flush()` for the setTimeout queue,
  // `warm()` to fire the event the consistency engine dispatches.
  const timers = [];
  const listeners = {};
  const ctx = {
    window: win,
    document: { querySelector: () => null, createElement: () => ({ set innerHTML(_v) {}, querySelector: () => null }) },
    setTimeout: (fn) => { timers.push(fn); return timers.length; },
    console
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  win.addEventListener = (name, fn) => { (listeners[name] = listeners[name] || []).push(fn); };
  win.removeEventListener = (name, fn) => {
    listeners[name] = (listeners[name] || []).filter((f) => f !== fn);
  };

  win.ISSUE_MAP = ISSUE_MAP;
  // The REAL shared Mixed gate, loaded rather than restated. word-action.js asks
  // PDXConsistency for it so the pooled read at the top of a profile and the
  // per-issue rows under it apply one definition of "split"; a hand-written copy in
  // this stub would let the two drift and the harness would never notice. Loading
  // stance-helpers.js here (it needs only window + a stub document, same as
  // test-stance-helpers.mjs) is what keeps that contract honest. It runs first so
  // the stubs below still win on the symbols this file owns.
  vm.runInContext(read('stance-helpers.js'), ctx, { filename: 'stance-helpers.js' });
  must(typeof win._pdxMixedGate === 'function', 'stance-helpers.js no longer publishes the shared Mixed gate');
  const sharedMixedGate = win._pdxMixedGate;

  win._resolveStanceList = () => stances;
  win.PDXConsistency = {
    VERDICTS,
    mixedGate: sharedMixedGate,
    proof: { proofText: (it) => it && it.proof },
    officialRecord: (_pid, key) => {
      const r = record[key];
      if (r === undefined || r === null) return { score: null, token: 'no_record', pending: false };
      if (r === 'pending') return { score: null, token: 'pending', pending: true };
      return {
        score: r.score, token: r.token,
        record: { consistent: r.judged || 0, contradicts: 0 },
        sources: ['votes']
      };
    }
  };
  win._pdxRecordIssueItems = (_pid, key) => (items ? (items[key] || null) : (record[key] && record[key] !== 'pending'
    ? [{ proof: `H.R. 1 · On Passage · Voted Yea (${key})` }, { proof: `H.R. 2 · On Passage · Voted Nay (${key})` }]
    : null));

  vm.runInContext(WA_SRC, ctx, { filename: 'word-action.js' });
  must(!!win.PDXWordAction, 'word-action.js did not define window.PDXWordAction');
  return {
    WA: win.PDXWordAction, win, person, ctx, listeners,
    flush: () => { const q = timers.splice(0); q.forEach((fn) => fn()); return q.length; },
    warm: (detail) => (listeners['pdx-consistency-warm'] || []).slice().forEach((fn) => fn({ detail }))
  };
}

// Convenience stance builders. `quoted` is independent word; `voteNarration` is
// the record describing itself.
const quoted = (issueKey, extra = {}) => ({
  issueKey, topic: 'Topic ' + issueKey, pos: 'support', issueStance: 'support',
  text: `Argues that ${issueKey} matters and says "we have to fix this".`,
  source: { label: 'Interview, 2025', url: 'https://example.org/x' }, ...extra
});
const voteNarration = (issueKey, extra = {}) => ({
  issueKey, topic: 'Topic ' + issueKey, pos: 'support', issueStance: 'support',
  text: 'Voted no on the Example Act (H.R. 99), which would have expanded the program.',
  source: { label: 'House Clerk — Roll Call 123 (2025)' }, ...extra
});

// ═════════════════════════════════════════════════════════════════════════════
// 1. Load + shape
// ═════════════════════════════════════════════════════════════════════════════
{
  const { WA } = build();
  for (const fn of ['wordLedger', 'read', 'issueRead', 'dots', 'brandingIssueKey',
                    'isIndependentWord', 'pledgeAggregate', 'sectionHtml', 'headlineHtml', 'dotsHtml']) {
    must(typeof WA[fn] === 'function', `PDXWordAction.${fn} is missing — the harness cannot exercise the model`);
  }
  ok(/if \(window\.PDXWordAction\) return;/.test(WA_SRC),
    'word-action.js is not idempotent — a second load would redefine the model mid-session');
  eq(WA.FRAME.label, 'Word vs Action', 'the model is not named Word vs Action');
  ok(/Do they stand by what they said\?/.test(WA.FRAME.question),
    'the frame no longer asks the one question this standard is built around');
}

// ═════════════════════════════════════════════════════════════════════════════
// 2. Tier ladder — weights, order, and the words that stand in for them
// ═════════════════════════════════════════════════════════════════════════════
{
  const { WA } = build();
  // Dec 10 2026 (Colt): a tracked promise, a stated position and campaign branding
  // all count the same, 1x. The tiers only say what KIND of word an item is.
  eq(WA.TIER_ORDER.join(','), 'pledge,position,branding',
    'the tier list changed its kinds or its display order');
  eq(WA.TIERS.pledge.weight, 1, 'a tracked promise no longer counts 1x like every other item');
  eq(WA.TIERS.position.weight, 1, 'a stated position no longer counts 1x like every other item');
  eq(WA.TIERS.branding.weight, 1, 'campaign branding no longer counts 1x like every other item');
  ok(WA.TIER_ORDER.every((t) => WA.TIERS[t].weight === WA.TIERS.pledge.weight),
    'the tiers no longer all count the same');
  // Every tier says the same thing in words, so no row reads as ranking one kind of word.
  for (const t of WA.TIER_ORDER) {
    ok(WA.TIERS[t].counts === 'Counts the same',
      `tier "${t}" does not say it counts the same as the others`);
    ok(WA.TIERS[t].gloss && WA.TIERS[t].gloss.length > 20,
      `tier "${t}" has no gloss explaining what that tier of word actually is`);
  }
  // The whole function, not a fixed-length window off the front of it. The window
  // used to be 2600 characters, which silently became a partial read the first time
  // methodHtml grew a paragraph — the disclosure it was checking for was still
  // there, just past the cut, and the failure pointed at the copy rather than at
  // the ruler measuring it.
  const mStart = WA_SRC.indexOf('function methodHtml');
  const mEnd = WA_SRC.indexOf('\n  }\n', mStart);
  const method = WA_SRC.slice(mStart, mEnd > mStart ? mEnd : mStart + 2600);
  must(method.length > 500, 'word-action.js no longer defines methodHtml');
  ok(/counts the same/.test(method) && !/TIERS\.pledge\.weight|TIERS\.branding\.weight/.test(method),
    'the method disclosure does not say every kind of word counts the same');
  ok(!/Counts (most|more|least)|counts more|counts less|lightest|heaviest/.test(method),
    'the method disclosure ranks one kind of word above another');
  ok(/FULL_READ_ITEMS/.test(method),
    'the method disclosure does not state the fail-closed floors it is subject to');
}

// ═════════════════════════════════════════════════════════════════════════════
// 3. Rule 1 — no invented word
// ═════════════════════════════════════════════════════════════════════════════
{
  // An issue with a deep, decisive voting record and NO documented word must
  // produce nothing. Silence is not a position.
  const { WA } = build({
    stances: [],
    record: { gun_rights: { score: 100, token: 'consistent', judged: 9 },
              national_debt: { score: 0, token: 'contradicts', judged: 7 } }
  });
  const r = WA.read('nobody', { name: 'No Word Here' });
  eq(r.items.length, 0, 'the model manufactured word items out of a voting record alone');
  eq(r.pct, null, 'the model published a percentage for someone with no documented word');
  eq(r.token, 'no_stance', 'the model claims a verdict for someone who has said nothing on file');
  eq(WA.headlineHtml('nobody', { name: 'No Word Here' }), '',
    'the section renders an empty frame when there is no word, implying a record should be here');
}
{
  // Word only ever comes from the three curated sources.
  const ledger = WA_SRC.slice(WA_SRC.indexOf('function wordLedger'), WA_SRC.indexOf('function pledgeAggregate'));
  must(ledger.length > 800, 'word-action.js no longer defines wordLedger');
  ok(/p\.promises/.test(ledger), 'the ledger no longer reads tracked pledges');
  ok(/_resolveStanceList/.test(ledger), 'the ledger no longer reads curated stances');
  ok(/p\.keyIssues/.test(ledger) && /p\.issues/.test(ledger),
    'the ledger reads only one of the two roster branding fields — the congressional records use\n' +
    '    `issues` and other tiers use `keyIssues`, so reading one silently drops a whole tier');
  ok(!/officialRecord|memberRecords|_pdxRecordIssue/.test(ledger),
    'the word ledger reads the ACTION side — word must be assembled from curated statements only,\n' +
    '    or the record starts writing the positions it is supposed to be tested against');
}

// ═════════════════════════════════════════════════════════════════════════════
// 4. Rule 2 — no forced contradictions
// ═════════════════════════════════════════════════════════════════════════════
{
  // Every outcome token must be the Official Record's own. Here the record says
  // "consistent" on all three issues; nothing may report otherwise.
  const stances = [quoted('gun_rights'), quoted('national_debt'), quoted('israel_support')];
  const record = {
    gun_rights: { score: 100, token: 'consistent', judged: 3 },
    national_debt: { score: 100, token: 'consistent', judged: 3 },
    israel_support: { score: 100, token: 'consistent', judged: 3 }
  };
  const { WA } = build({ stances, record });
  const r = WA.read('p1', { name: 'All Consistent' });
  eq(r.counts.contradicts, 0, 'the model produced a contradiction the Official Record never reported');
  eq(r.token, 'consistent', 'a wholly consistent record did not read as consistent');
  eq(r.pct, 100, 'a wholly consistent, well-evidenced record did not score 100');

  // …and the mirror: a record that says contradicts must not be softened.
  const { WA: WA2 } = build({
    stances,
    record: {
      gun_rights: { score: 0, token: 'contradicts', judged: 4 },
      national_debt: { score: 0, token: 'contradicts', judged: 4 },
      israel_support: { score: 0, token: 'contradicts', judged: 4 }
    }
  });
  const r2 = WA2.read('p1', { name: 'All Contradicts' });
  eq(r2.token, 'contradicts', 'the model softened a record that contradicts across the board');
  eq(r2.pct, 0, 'a wholly contradicted record did not score 0');

  // The source of the token is structural, not incidental.
  const testOf = WA_SRC.slice(WA_SRC.indexOf('function testOf'), WA_SRC.indexOf('function read('));
  must(testOf.length > 400, 'word-action.js no longer defines testOf');
  ok(/ov\.token === 'contradicts'/.test(testOf),
    'testOf no longer derives its outcome from the Official Record’s own token');
  ok(!/score\s*[<>]=?\s*\d/.test(testOf),
    'testOf classifies outcomes from raw score thresholds of its own — the verdict must come from\n' +
    '    the record engine, or two surfaces can disagree about the same issue');
}
{
  // Untested word is coverage, never a mark against anyone.
  const { WA } = build({
    stances: [quoted('gun_rights'), quoted('national_debt'), quoted('israel_support'), quoted('voter_id')],
    record: { gun_rights: { score: 100, token: 'consistent', judged: 3 } } // the other three: no record
  });
  const r = WA.read('p1', { name: 'Thin' });
  eq(r.counts.contradicts, 0, 'issues with no formal record were counted as contradictions');
  eq(r.coverage.tested, 1, 'the tested count does not match the number of issues the record could judge');
  ok(r.coverage.untested >= 3, 'untested word is not reported as coverage');
}

// ═════════════════════════════════════════════════════════════════════════════
// 5. Rule 3 — a position is never its own test (the circularity guard)
// ═════════════════════════════════════════════════════════════════════════════
{
  const { WA } = build();
  // Vote narration cited to the record is NOT independent word.
  ok(!WA.isIndependentWord('Voted no on the Bipartisan Background Checks Act (H.R. 8), which passed the House 227–203.',
                           { label: 'House Clerk — Roll Call 410 (2022)' }),
    'a stance card that just narrates a roll call, cited to the House Clerk, is being treated as\n' +
    '    independent word — scoring it against that same roll call is a tautology');
  // A quotation is.
  ok(WA.isIndependentWord('Recalls that "in 2013, I was the only one on the floor to object".',
                          { label: 'ogles.house.gov, Feb. 1, 2024' }),
    'a direct quotation is not being recognised as independent word');
  // A stated view is.
  ok(WA.isIndependentWord('A free-trade advocate who calls broad tariffs a tax on American consumers.',
                          { label: 'Congress.gov' }),
    'a stated view is not being recognised as independent word');
  // Vote narration that happens to mention "supports" downstream is still narration.
  ok(!WA.isIndependentWord('Voted no on H.R. 6703, which would expand plans that the bill supports.',
                           { label: 'House Clerk' }),
    'an action-led, record-cited card is escaping the guard because a stated-view verb appears\n' +
    '    later in the sentence — the leading clause is what makes it narration');

  // And the guard has teeth in the read: 5 record-derived cards over a decisive
  // record must NOT produce a score.
  const { WA: WA2 } = build({
    stances: ['gun_rights', 'national_debt', 'voter_id', 'israel_support', 'pro_life'].map(voteNarration),
    record: {
      gun_rights: { score: 100, token: 'consistent', judged: 9 },
      national_debt: { score: 100, token: 'consistent', judged: 9 },
      voter_id: { score: 100, token: 'consistent', judged: 9 },
      israel_support: { score: 100, token: 'consistent', judged: 9 },
      pro_life: { score: 100, token: 'consistent', judged: 9 }
    }
  });
  const r = WA2.read('p1', { name: 'Circular' });
  eq(r.items.length, 5, 'record-derived positions vanished from the ledger — they are real positions');
  eq(r.coverage.scorable, 0, 'record-derived positions are being scored against the record they came from');
  eq(r.coverage.recordDerived, 5, 'the read does not report how much of the word came from the record itself');
  eq(r.pct, null,
    'five stance cards written from the voting record produced a percentage — that is a 100% every\n' +
    '    profile could score, and it would mean nothing');
  ok(/cannot test it|none testable|cannot be its own test|its own test/i.test(WA2.headlineHtml('p1', { name: 'Circular' })),
    'the surface does not explain why positions on file are not being tested');
}

// ═════════════════════════════════════════════════════════════════════════════
// 6. Rule 4 — fail closed, in the number AND in the words
// ═════════════════════════════════════════════════════════════════════════════
{
  const { WA } = build();
  // Dec 11 2026 (Colt): a full read needs 2 tested items, and says so when it rests on only 2 or 3.
  eq(WA.MIN_TESTED_ITEMS, 3, 'the reported item floor constant changed');
  eq(WA.MIN_TESTED_WEIGHT, 4, 'the reported weight floor constant changed');
  eq(WA.FULL_READ_ITEMS, 2, 'a full read no longer needs 2 tested items');
  eq(WA.FULL_READ_WEIGHT, 2, 'the full-read weight floor is not 2');
  eq(WA.EVIDENCE_CAP, 3, 'the evidence multiplier cap changed — one issue can now swamp a whole profile');
}
{
  // One perfect item, ninety judged votes behind it. No number.
  const { WA } = build({
    stances: [quoted('gun_rights')],
    record: { gun_rights: { score: 100, token: 'consistent', judged: 90 } }
  });
  const r = WA.read('p1', { name: 'One Item' });
  eq(r.pct, null, 'a single tested item produced a whole-profile percentage');
  ok(r.token !== 'consistent',
    'a single tested item produced a confident "backs it up" verdict next to a blank percentage —\n' +
    '    the words have to fail closed with the number, or the floor only hides the digits');
  eq(r.outcomeToken, 'consistent', 'the raw outcome is no longer available for surfaces that need it');
  eq(r.publishable, false, 'the read claims to be publishable below the floors');
  // The evidence cap held: 1 item × weight 1 × min(90, 3) = 3, not 90.
  eq(r.testedWeight, 3, 'the evidence multiplier is not capped at EVIDENCE_CAP');
}
{
  // Three branding items clear the item floor but not the weight floor: 3 × 1 = 3 < 4.
  const { WA } = build({
    record: { border_security: { score: 100, token: 'consistent', judged: 1 },
              election_integrity: { score: 100, token: 'consistent', judged: 1 },
              free_speech: { score: 100, token: 'consistent', judged: 1 } }
  });
  const r = WA.read('p1', { name: 'Branding Only', issues: ['Border Security', 'Election Integrity', 'Free Speech'] });
  eq(r.tested.length, 3, 'the three branding items did not all get tested');
  eq(r.testedWeight, 3, 'branding weight is not 1 per item at one judged vote each');
  // Dec 11 2026 (Colt): branding counts the same as every other item, and a full read
  // needs 2 tested items. Three branding items publish, and say they rest on 3.
  eq(r.pct, 100, 'three branding items no longer publish a full read under the 2-item floor');
  ok(r.few && r.few.label === 'Based on only 3 tested items', 'a full read on 3 tested items does not say so');
}
{
  // Clearing both floors publishes.
  const { WA } = build({
    stances: [quoted('gun_rights'), quoted('national_debt'), quoted('israel_support')],
    record: { gun_rights: { score: 100, token: 'consistent', judged: 2 },
              national_debt: { score: 0, token: 'contradicts', judged: 2 },
              israel_support: { score: 50, token: 'mixed', judged: 2 } }
  });
  const r = WA.read('p1', { name: 'Publishable' });
  eq(r.publishable, true, 'a read clearing both floors still refuses to publish');
  eq(r.pct, 50, 'the weighted average is wrong for three equally-evidenced items at 100/0/50');
  // The verdict word follows the printed figure: 50% is under the 65% Mixed cutoff.
  eq(r.token, 'contradicts', 'a 50% read did not read as Contradicted (≥95 backed up · 65–<95 mixed · <65 contradicted)');
}

// ═════════════════════════════════════════════════════════════════════════════
// 7. Rule 5 — no double counting
// ═════════════════════════════════════════════════════════════════════════════
{
  // A stated position and a branding label on the SAME issue: one scored item.
  const { WA } = build({
    stances: [quoted('privacy_rights')],
    record: { privacy_rights: { score: 100, token: 'consistent', judged: 5 } }
  });
  const r = WA.read('p1', { name: 'Overlap', issues: ['Anti-Surveillance'] });
  const scoredOnIssue = r.items.filter((it) => it.issueKey === 'privacy_rights' && it.scored !== false);
  eq(scoredOnIssue.length, 1,
    'one issue carries two scored word items — a person who states a position and campaigns on it\n' +
    '    would be weighted twice for saying one thing');
  eq(r.tested.length, 1, 'the same issue was tested twice');
}
{
  // A RECORD-DERIVED position must not silence independent branding on the same
  // issue: the derived card is not scored, so the branding claim is the only
  // testable word there and has to survive.
  const { WA } = build({
    stances: [voteNarration('privacy_rights')],
    record: { privacy_rights: { score: 100, token: 'consistent', judged: 5 } }
  });
  const r = WA.read('p1', { name: 'Derived + Brand', issues: ['Anti-Surveillance'] });
  eq(r.coverage.scorable, 1,
    'a record-derived stance card suppressed an independent campaign claim on the same issue,\n' +
    '    leaving nothing testable where there was real word');
  eq(r.tested.length, 1, 'the surviving branding claim was not tested');
  eq(r.tiers.branding.tested, 1, 'the tested item was not attributed to the branding tier');
}
{
  // Pledge phrasing no longer raises weight: every stated position weighs the same.
  // Only a hand-entered promise (kind "pledge-tracked") sits in the pledge tier.
  const pledgey = quoted('gun_rights', { text: 'Says plainly: "I will never vote for a gun registry."' });
  const plain = quoted('gun_rights', { text: 'Says plainly: "A gun registry is the wrong approach."' });
  const { WA } = build({ stances: [pledgey], record: { gun_rights: { score: 100, token: 'consistent', judged: 2 } } });
  const led = WA.wordLedger('p1', { name: 'Pledge-worded' });
  eq(led.length, 1, 'a pledge-worded stance was duplicated into two items');
  eq(led[0].tier, 'position', 'a first-person commitment in a sourced quote was promoted out of the position tier');
  eq(led[0].weight, 1, 'a pledge-worded stance did not take the ordinary position weight');
  const { WA: WAp } = build({ stances: [plain], record: { gun_rights: { score: 100, token: 'consistent', judged: 2 } } });
  const ledP = WAp.wordLedger('p1', { name: 'Plain' });
  eq(led[0].weight, ledP[0].weight, 'a pledge-worded stance weighs differently from a plainly worded one');
  eq(led[0].kind, ledP[0].kind, 'a pledge-worded stance is a different kind of item from a plainly worded one');
  ok(!/PLEDGE_RE/.test(WA_SRC), 'word-action.js still carries a pledge-phrasing matcher');
  // Unsourced commitment language is still just a position, never the top tier.
  const { WA: WA2 } = build({ stances: [{ issueKey: 'gun_rights', topic: 'Guns', text: 'I will never vote for a registry.', pos: 'support' }] });
  const led2 = WA2.wordLedger('p1', { name: 'Unsourced' });
  eq(led2[0].tier, 'position', 'an unsourced claim was placed in the top tier');
}

// ═════════════════════════════════════════════════════════════════════════════
// 8. Branding → issue key: unambiguous or nothing
// ═════════════════════════════════════════════════════════════════════════════
{
  const { WA } = build();
  eq(WA.brandingIssueKey('Audit the Fed'), 'audit_spending',
    'the specific keyword ("audit the fed") no longer beats the generic one ("audit") — a label\n' +
    '    that matches several issues loosely and one exactly should resolve to the exact one');
  eq(WA.brandingIssueKey('Anti-Surveillance'), 'privacy_rights',
    'a signature issue that maps cleanly onto one issue key no longer resolves');
  eq(WA.brandingIssueKey('Constitutional Originalism'), null,
    'a label is matching an issue on a partial word ("constitution" inside "constitutional"),\n' +
    '    which is how a fabricated position gets scored');
  eq(WA.brandingIssueKey('Second Amendment'), null,
    'an ambiguous label resolved anyway — "Second Amendment" matches both a rights-leaning and a\n' +
    '    balance-framed issue, and choosing one decides for them which they meant');
  eq(WA.brandingIssueKey('Zqx'), null, 'a meaningless label resolved to an issue');
  // Unmapped branding is reported, never scored.
  const r = WA.read('p1', { name: 'Unmapped', issues: ['Constitutional Originalism', 'Second Amendment'] });
  eq(r.coverage.notIssueLinked, 2, 'unmapped branding is not reported as a coverage gap');
  eq(r.coverage.scorable, 0, 'unmapped branding is being scored despite having no issue to test against');
  eq(r.pct, null, 'unmapped branding produced a percentage');
}

// ═════════════════════════════════════════════════════════════════════════════
// 8b. Branding → issue key: the vocabulary is compiled once, not per call
// ═════════════════════════════════════════════════════════════════════════════
// This answer is a pure function of (label, ISSUE_MAP), and the map is a fixed
// 110-issue / 1265-keyword vocabulary. Compiling one RegExp per keyword per call
// meant 1265 constructions to resolve a single label, and the roster render asks
// once per signature issue per person — measured at 36.5 s of blocked main thread
// on a homepage load, which is what raised Chrome's "Page Unresponsive" dialog.
{
  const { WA } = build();
  const labels = [];
  for (const k of Object.keys(ISSUE_MAP)) {
    for (const kw of (ISSUE_MAP[k].keywords || []).slice(0, 4)) labels.push(kw, kw + ' reform', 'pro-' + kw);
  }
  // Warm the index, then time only the answering.
  labels.forEach((l) => WA.brandingIssueKey(l));
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < 20; i++) labels.forEach((l) => WA.brandingIssueKey(l));
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  const calls = labels.length * 20;
  ok(ms < 150,
    `perf: ${calls} branding lookups took ${ms.toFixed(0)} ms — the vocabulary is being recompiled per call\n` +
    '    (this is the homepage freeze; the budget is generous, the un-memoized version needs ~12 s)');

  // Memoizing must not outlive the vocabulary it was built from. ISSUE_MAP is
  // published by a separate script, so a later or swapped map has to rebuild.
  const swap = build();
  eq(swap.WA.brandingIssueKey('Anti-Surveillance'), 'privacy_rights', 'sanity: the real map answers');
  swap.win.ISSUE_MAP = {
    made_up: { cat: 'x', lean: null, keywords: ['anti-surveillance'] },
  };
  eq(swap.WA.brandingIssueKey('Anti-Surveillance'), 'made_up',
    'the keyword index is cached across a change of ISSUE_MAP, so a swapped vocabulary answers stale');
  ok(swap.WA.brandingIssueKey('Zqx') === null,
    'a meaningless label resolved to an issue after the vocabulary changed');
}

// ═════════════════════════════════════════════════════════════════════════════
// 9. Connecting the Dots: word → named actions → outcome
// ═════════════════════════════════════════════════════════════════════════════
{
  const { WA } = build({
    stances: [quoted('gun_rights'), quoted('national_debt'), quoted('israel_support'), quoted('voter_id')],
    record: {
      gun_rights: { score: 100, token: 'consistent', judged: 3 },
      national_debt: { score: 0, token: 'contradicts', judged: 3 },
      israel_support: { score: 50, token: 'mixed', judged: 3 },
      voter_id: { score: 100, token: 'consistent', judged: 3 }
    }
  });
  const rows = WA.dots('p1', { name: 'Dots' }, { limit: 3 });
  eq(rows.length, 3, 'the dots limit is not honoured');
  // Gap first — that is what a reader came for.
  eq(rows[0].outcome.token, 'contradicts', 'the joined rows do not lead with the gap between word and action');
  eq(rows[1].outcome.token, 'mixed', 'the joined rows are not ordered by how much they need explaining');
  for (const d of rows) {
    ok(d.word && d.word.length > 0, 'a joined row has no "they said" side');
    ok(Array.isArray(d.actions) && d.actions.length > 0, 'a joined row has no named actions');
    ok(/H\.R\. \d/.test(d.actions[0].text),
      'the action side is not NAMING the measure — a bare count is what this card used to do');
    ok(d.verdict && d.verdict.label, 'a joined row has no outcome verdict');
    ok(d.tier && d.tier.label, 'a joined row does not say which tier of word it is testing');
  }
  const html = WA.dotsHtml('p1', { name: 'Dots' }, { limit: 3 });
  ok(/They said/.test(html) && /They did/.test(html) && /pdxwa-dot-out/.test(html),
    'the rendered rows no longer show the said → did → so structure');
  // Only TESTED word can appear — an untestable row would be an empty accusation.
  const { WA: WA2 } = build({ stances: [voteNarration('gun_rights')], record: { gun_rights: { score: 100, token: 'consistent', judged: 3 } } });
  eq(WA2.dots('p1', { name: 'X' }).length, 0, 'a record-derived position is being presented as a joined row');
}
{
  // The card itself leads with the join and demotes the old lens chain.
  ok(/data-pcd-dots/.test(CONNECT), 'the Connecting the Dots card has no container for the joined rows');
  ok(CONNECT.indexOf('data-pcd-dots') < CONNECT.indexOf('pcd-chain-head'),
    'the five-lens navigation chain still comes before the actual word-vs-action join');
  ok(/pcd-chain-head/.test(CONNECT) && /Follow the same five links/.test(CONNECT),
    'the navigation chain is not labelled as navigation, so it still reads as the synthesis');
  // Stronger than "it is labelled": the chain must name the SAME five links as
  // the rows above it, in the same words. A reader meeting one vocabulary in the
  // join and a different one two inches below is the section-rivalry bug itself.
  ok(/1 · They said/.test(CONNECT) && /2 · They did/.test(CONNECT) &&
     /3 · The receipts/.test(CONNECT) && /4 · The issue/.test(CONNECT) && /5 · So/.test(CONNECT),
    'the navigation chain does not name the same five links as the joined rows');
  // The lenses that are not links in the argument (impact, contracting, your
  // stances) had to be demoted, not deleted — depth survives compression.
  ok(/pcd-more/.test(CONNECT) && /Also on this profile/.test(CONNECT),
    'the lenses that are not links in the argument were dropped rather than demoted');
  ok(/pdxsec-impact/.test(CONNECT) && /pdxsec-contracts/.test(CONNECT) && /pdxsec-compare/.test(CONNECT),
    'a demoted lens lost its destination — the chip row must keep every jump target');
  ok(/PDXWordAction/.test(CONNECT) && /dotsHtml/.test(CONNECT),
    'the card builds its own join instead of delegating to the one model');
  ok(/pdx-consistency-warm/.test(CONNECT),
    'the card never re-renders when the voting record warms, so the join stays empty on first open');
  ok(/hasJoin/.test(CONNECT),
    'the card still hides itself on the two-lens rule alone — one joined row IS the synthesis');
  ok(/pcd-dots-wait/.test(CONNECT) && /pcd-dots-wait/.test(CONNECT_CSS),
    'there is no honest waiting/empty state for the join, so "loading" and "nothing to show" look identical');
}

// ═════════════════════════════════════════════════════════════════════════════
// 10. The surfaces: mount, demotion, async re-render, precache
// ═════════════════════════════════════════════════════════════════════════════
{
  // Mounted on its own verdict stage, ahead of the pledge number.
  const mount = PROFILES.indexOf('PDXWordAction.sectionHtml(id, p)');
  must(mount !== -1, 'profiles-full.js no longer mounts PDXWordAction.sectionHtml');
  const score = PROFILES.indexOf('id="pdxsec-score"');
  must(score !== -1, 'profiles-full.js no longer mounts the #pdxsec-score anchor');
  ok(PROFILES.indexOf('PDXWordAction.sectionHtml(id, p)') !== -1 && read('word-action.js').includes('statementsHtml(pid)'),
    'Word vs Action is mounted after the Promise Follow-Through block — the primary read has to\n' +
    '    come first, or the profile still opens on the pledge-only number');
  // It used to open the record stage. It now IS a stage: the primary read is the
  // site's answer, not the header of one system among several. Either way it must
  // not be inside a drawer, which is what the dw: check below is for.
  const verdictStage = PROFILES.lastIndexOf('<!--PDXSP:verdict-->', mount);
  ok(verdictStage !== -1 && PROFILES.lastIndexOf('<!--PDXSP:dw:', mount) < verdictStage,
    'Word vs Action was mounted inside a closed full-record drawer instead of on the verdict stage');
  ok(verdictStage < PROFILES.indexOf('<!--PDXSP:record-->', mount),
    'the verdict stage no longer precedes the record stage — findings must arrive before the apparatus that produced them');
  ok(/pdxsec-wordaction/.test(WA_SRC), 'the section has no stable anchor to jump to');
  ok(/target: 'pdxsec-wordaction'/.test(PROFILES),
    'the quick-jump rail has no Word vs Action pill, so the primary read is not addressable');
  ok(/label: 'Word vs Action'/.test(PROFILES),
    'the rail no longer names the unified read');
  // The pledge lane had a rail pill of its own until this pass. It does not now: a
  // "Promises · 6K · 6B · 2P" entry sitting one pill from the ⚖️ percentage is a second
  // scoreboard in the header strip. The lane is named INSIDE the score, in the feeds
  // panel below, which is where an input to a number belongs.
  ok(!/label: 'Promises'/.test(PROFILES),
    'the rail names the pledge lane as a peer of the read that contains it');
  const railWA = PROFILES.indexOf("label: 'Word vs Action'");
  const railRec = PROFILES.indexOf("target: 'pdxsec-official-record'");
  ok(railWA !== -1 && railRec !== -1 && railWA < railRec,
    'the rail lists the record ahead of the primary read');
  ok(/Checking…|Not enough on file|Untested/.test(PROFILES),
    'the rail pill shows a bare number even when the read has failed closed — the honest state\n' +
    '    has to reach the rail too, or a blank section sits behind a confident pill');
}
{
  // The old Promise Follow-Through presentation: demoted, not degraded.
  const ft = PROFILES.slice(PROFILES.indexOf('window._renderFollowThrough = function'),
                            PROFILES.indexOf('window.pdxFilterPromises = function'));
  must(ft.length > 1500, 'profiles-full.js no longer defines _renderFollowThrough');
  // The block has no big number to label any more: the pledge PERCENTAGE is
  // retired (PolitiDex publishes one integrity rate, and it is this section's).
  // What must survive is the lane's identity and its counts.
  // The lane's identity must survive the demotion — but as what the lane IS, not
  // as the name of the retired 🤝 Promise Receipts product. A drawer eyebrow that
  // re-mints the peer product is the product coming back one label at a time.
  ok(/Pledge ledger/.test(ft), 'the pledge block lost its canonical lane name');
  ok(!/Promise Receipts/.test(ft), 'the pledge block names the retired 🤝 Promise Receipts product again');
  ok(!/%'/.test(ft.replace(/width:\s*100%/g, '')) && !/m\.rate/.test(ft),
    'the pledge block publishes a percentage again — the pledge lane is a tier of this\n' +
    '    score, and a tier with its own rate is a rival score');
  ok(/_pdxPromiseInfo/.test(ft), 'the pledge block lost its ⓘ methodology explainer');
  // The three count chips are now emitted by a shared countChip() helper rather
  // than written out three times, so the jump attribute is built from `kind` and
  // no literal data-jump="kept" survives in the source. Both halves are checked:
  // the helper is still called for each kind, and it still emits the jump hook —
  // otherwise a chip could be present as dead decoration with no filter behind it.
  ok(/data-jump="' \+ kind \+ '"/.test(ft),
    'the pledge block chips no longer carry a data-jump hook, so tapping a count filters\n' +
    '    nothing');
  for (const chip of ['kept', 'broken', 'pending']) {
    ok(new RegExp(`countChip\\('${chip}'`).test(ft), `the pledge block lost its ${chip} filter chip`);
  }
  // …and the helper has to be able to render a NON-interactive chip, because a
  // counts-only record has no itemized list below for a filter to jump to and a
  // chip that filters nothing is a dead button.
  ok(/interactive/.test(ft),
    'the pledge block chips are unconditionally interactive again — on a record with no\n' +
    '    itemized promises[] they become buttons that filter an empty list');
  ok(/m\.kept/.test(ft) && /m\.broken/.test(ft) && /m\.pending/.test(ft),
    'the pledge block lost the kept / broken / pending counts — with the rate retired they\n' +
    '    are the entire finding');
  ok(!/font-size:2\.5rem/.test(ft),
    'the pledge rate is still rendered at hero scale — under one standard it is a supporting\n' +
    '    figure, and two hero numbers on one screen read as two competing scores');
  ok(/Word vs Action/.test(ft),
    'the demoted block never says where its number now sits, so it just looks smaller for no reason');
  ok(/pledge tier/i.test(ft),
    'the demoted block does not identify itself as the pledge tier of the unified read');
  ok(/_pdxNavJump\(\\?'pdxsec-wordaction\\?'\)/.test(ft),
    'the demoted pledge block has no way back to the score it feeds — the primary section lists it\n' +
    '    as an input, so the trip has to work in both directions');
  ok(/pdx-ft-primary/.test(WA_CSS) && /min-height:\s*2\.75rem/.test(
       WA_CSS.slice(WA_CSS.indexOf('.pdx-ft-primary {'), WA_CSS.indexOf('.pdx-ft-primary:hover'))),
    'the pledge block\'s link up to the primary score is unstyled or under 44px tall');
}
{
  // Async honesty: the section renders synchronously and re-renders on warm.
  ok(/pdx-consistency-warm/.test(WA_SRC),
    'the section never re-renders when the voting record warms, so first paint is permanently thin');
  ok(/removeEventListener\('pdx-consistency-warm'/.test(WA_SRC),
    'the warm listener never detaches — every closed profile modal would leak one');
  const bind = WA_SRC.slice(WA_SRC.indexOf('function bind('), WA_SRC.indexOf('function sectionHtml'));
  must(bind.length > 200, 'word-action.js no longer defines bind()');
  ok(/data-pdxwa-body/.test(bind),
    're-render replaces the whole section rather than its body, which would drop the anchor the rail jumps to');
  ok(/min-width/.test(WA_CSS.slice(WA_CSS.indexOf('.pdxwa-num {'), WA_CSS.indexOf('.pdxwa-num-v'))),
    'the number slot has no reserved width, so "Checking…" → "82%" shifts the layout on hydration');
}
{
  // Wiring and precache.
  ok(/<script defer src="\/word-action\.js">/.test(INDEX), 'index.html does not load word-action.js');
  const cssTag = /<link rel="stylesheet" href="\/word-action\.css" media="print" onload="this\.media='all'"/.test(INDEX);
  ok(cssTag, 'word-action.css is not loaded with the non-blocking media="print" swap');
  ok(/<noscript><link rel="stylesheet" href="\/word-action\.css" \/><\/noscript>/.test(INDEX),
    'word-action.css has no <noscript> fallback');
  // Compare the <script> tags themselves — both filenames also appear in the
  // explanatory comments above the stylesheet links, which sit far earlier.
  const tagWA = INDEX.indexOf('<script defer src="/word-action.js">');
  const tagPC = INDEX.indexOf('<script defer src="/profile-connect.js">');
  must(tagPC !== -1, 'index.html no longer loads profile-connect.js with a deferred script tag');
  ok(tagWA < tagPC,
    'profile-connect.js is loaded before the model it renders rows from');
  {
    const shellList = (/const SHELL_ASSETS = \[([\s\S]*?)\n\];/.exec(SW) || [, ''])[1];
    ok(!/'\/word-action\.js'/.test(shellList) && !/'\/word-action\.css'/.test(shellList),
      'the Word vs Action layer is runtime-cached, not on the v622 gateway-only precache');
  }
  const ver = /CACHE_VERSION = 'v(\d+)'/.exec(SW);
  must(ver, 'sw.js no longer declares CACHE_VERSION');
  ok(Number(ver[1]) >= 42,
    `sw.js is at v${ver[1]} — shipping new shell assets without a cache bump leaves them unfetched`);
}

// ═════════════════════════════════════════════════════════════════════════════
// 11. Massie as the reference profile
// ═════════════════════════════════════════════════════════════════════════════
// The mission's worked example, and the clearest case for the product decision:
// he carries a 73% promise headline over 37 counted promises with NOT ONE
// itemized pledge on file, while 30 sourced positions sat at zero weight under
// the old model. Both facts have to survive in the data, or the example stops
// making its point.
{
  const stancesSrc = read('politician-stances-core.js');
  const win = {};
  const ctx = { window: win, document: { querySelector: () => null }, setTimeout: () => 0, console };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(stancesSrc, ctx, { filename: 'politician-stances-core.js' });
  const massie = win.ISSUE_STANCE_DATA && win.ISSUE_STANCE_DATA.massie;
  must(Array.isArray(massie), 'ISSUE_STANCE_DATA.massie is gone — the reference profile has no curated word');
  ok(massie.length >= 25,
    `Massie's curated position count fell to ${massie.length} — the reference case depends on a deep\n` +
    '    stance record the pledge-only model could not see');

  const { WA } = build();
  const independent = massie.filter((s) => WA.isIndependentWord(s.text, s.source));
  ok(independent.length >= 5,
    `only ${independent.length} of Massie's ${massie.length} positions are independent word — the reference\n` +
    '    profile needs enough testable word to clear the fail-closed floors once his record warms');
  ok(independent.length < massie.length,
    'every Massie position now reads as independent word, which means the circularity guard is not\n' +
    '    firing on his many vote-narration cards — check isIndependentWord');

  // His roster record: promise counts, no itemized pledges.
  const cmp = read('cmp-data.js');
  const at = cmp.indexOf('"massie": {');
  must(at !== -1, 'cmp-data.js no longer holds a "massie" record');
  const block = cmp.slice(at, cmp.indexOf('\n },', at));
  ok(/"kept":\s*27/.test(block) && /"broken":\s*8/.test(block),
    'Massie\'s kept/broken counts changed — the worked example quotes them');
  ok(!/"promises":\s*\[/.test(block),
    'Massie now has an itemized promise ledger — good for the data, but the worked example and the\n' +
    '    pledge-aggregate bridge were written around him not having one; update both');
  ok(/"issues":\s*\[/.test(block),
    'Massie lost his signature-issue list, which is the branding tier of the worked example');

  // The aggregate bridge must fire for exactly this shape.
  const agg = WA.pledgeAggregate({ kept: 27, broken: 8, pending: 2 });
  ok(agg && agg.resolved === 35,
    'the pledge-aggregate bridge does not fire for a record with counts but no itemized pledges —\n' +
    '    41 roster records are in that shape, and the pledge tier would read "none on file" beside a\n' +
    '    live promise percentage');
  eq(WA.pledgeAggregate({ kept: 3, broken: 1, promises: [{ title: 'x', verdict: 'kept' }] }), null,
    'the aggregate bridge is firing for a record that HAS itemized pledges, which would double-report them');
}

// ═════════════════════════════════════════════════════════════════════════════
// 12. The hero ring carries the ONE primary read
// ─────────────────────────────────────────────────────────────────────────────
// The ring at the top of a profile used to print the pledge-only percentage, so
// the profile opened on the narrowest number it had and then showed two or three
// wider ones further down. It now renders from this module, which means (a) the
// ring and the section it summarises are one read() on one ledger and cannot
// disagree, and (b) the ring has to inherit the fail-closed behaviour instead of
// borrowing a number from a lane that had enough data.
// ═════════════════════════════════════════════════════════════════════════════
{
  const publishable = () => build({
    stances: [quoted('gun_rights'), quoted('national_debt'), quoted('israel_support')],
    record: { gun_rights: { score: 100, token: 'consistent', judged: 2 },
              national_debt: { score: 0, token: 'contradicts', judged: 2 },
              israel_support: { score: 50, token: 'mixed', judged: 2 } }
  });

  const { WA } = publishable();
  must(typeof WA.heroRead === 'function', 'word-action.js no longer exports heroRead');
  must(typeof WA.heroMount === 'function', 'word-action.js no longer exports heroMount');
  must(typeof WA.heroHtml === 'function', 'word-action.js no longer exports heroHtml');

  const h = WA.heroRead('p1', { name: 'Publishable' });
  eq(h.text, '50%', 'the hero does not print the primary percentage the section publishes');
  eq(h.pct, 50, 'the hero read and the section read disagree on the number');
  eq(h.sub, '3 of 3 tested', 'the hero sub-line does not report the coverage behind the number');
  ok(h.color !== '#9fb4d4', 'a published hero number is drawn in the neutral colour, so the verdict is invisible');
  // One number, one name. The ring said "Kept word" while the section a screen down
  // said "Word vs Action" — two labels for one figure, which a reader with no reason
  // to know they were the same figure met as two integrity products.
  eq(h.caption, 'Word vs Action',
    `the hero caption is "${h.caption}" — it has to be the SAME name the section carries, or the\n` +
    '    header and the section read as two scores');
  ok(!/promise/i.test(h.caption),
    'the hero caption says "Promise" — that word names the pledge TIER inside this score, and reusing\n' +
    '    it for the whole score rebuilds the ambiguity this collapse removed');

  // Fail closed: one tested item is below the floors, so no number — and the ring
  // must not fall back to the pledge rate, which the person record still carries.
  const thin = build({
    stances: [quoted('gun_rights')],
    record: { gun_rights: { score: 100, token: 'consistent', judged: 90 } }
  });
  const ht = thin.WA.heroRead('p1', { name: 'One Item', kept: 27, broken: 8, pending: 2 });
  // LIMITED RECORD (Colt OK'd): one tested item is below the full-read floors, but the
  // result is now shown on the profile, labelled with the exact count and in the
  // neutral colour. It is the tested item's own result, never the pledge rate.
  eq(ht.text, '100%', 'the hero does not show the limited-record result for one tested item');
  eq(ht.limited, true, 'the one-item hero is not marked as a limited record');
  eq(ht.color, '#9fb4d4', 'a limited-record hero is not drawn in the neutral colour');
  eq(ht.sub, 'Limited record: based on 1 item',
    `the hero sub-line "${ht.sub}" does not say it is a limited record and how many items it rests on`);
  const htHtml = thin.WA.heroHtml('p1', { name: 'One Item', kept: 27, broken: 8, pending: 2 });
  ok(htHtml.indexOf('Limited record: based on 1 item') >= 0,
    'a limited-record hero rendered its percentage with no label saying how small the record is');
  ok(!/\b77%/.test(htHtml),
    'a below-floor hero rendered the pledge rate it is supposed to have stopped showing');

  // Warming: the ring says the record is loading, not that there is nothing there.
  // The exact phrase is shared with the Voting Record Highlights placeholder in
  // profiles-full.js — same fetch, both on screen together on a cold open — so this
  // asserts the string, not just the sentiment. See scripts/test-vote-highlights.mjs.
  const warming = build({ stances: [quoted('gun_rights'), quoted('national_debt')],
                          record: { gun_rights: 'pending', national_debt: 'pending' } });
  const hw = warming.WA.heroRead('p1', { name: 'Warming' });
  eq(hw.text, '⏳', 'a warming record shows a dash instead of a waiting mark');
  eq(hw.sub, 'Loading the record…',
     'a warming hero does not use the shared waiting phrase, so a cold profile open shows two voices for\n' +
     '    one fetch (hero vs the highlights placeholder)');

  // No word at all: no primary number exists, so the caller's own honest states
  // are used rather than a zero.
  const none = build();
  eq(none.WA.heroRead('p1', { name: 'Empty' }).word, 0, 'an empty profile reports word on file');
  const trackHtml = none.WA.heroHtml('p1', { name: 'Empty' }, { trackingLabel: 'Tracking 4', trackingNote: 'Early term' });
  ok(/Tracking 4/.test(trackHtml) && /⏳/.test(trackHtml),
    'with no word on file the hero drops the promise tracker\'s own tracking state instead of showing it');
  ok(!/\d+%/.test(none.WA.heroHtml('p1', { name: 'Empty', kept: 9, broken: 1 })),
    'a profile with promise counts but no documented word still printed a percentage in the hero');
  ok(/Monitoring/.test(none.WA.heroHtml('p1', { name: 'Empty' })),
    'with nothing to report the hero has no honest resting state');

  // NO pledge layer in the header at all. Phase 5 demoted the pledge rate to pledge
  // COUNTS in a chip under the ring, on the reasoning that counts cannot rival a
  // percentage. They can: "🤝 27 kept · 8 broken · 2 pending" directly beneath one
  // number is the second thing a reader meets on the profile, and it reads as a
  // second finding about the same person. The pledge lane is the top TIER inside the
  // ring's percentage — named in the feeds panel, ledgered in the drawers.
  //
  // Rendered with a ledger passed anyway, because the option is still accepted for
  // callers' sake: what it must not do is draw anything.
  const ledger = { pledge: { kept: 27, broken: 8, pending: 2 } };
  const chipCtx = publishable();
  const withChip = chipCtx.WA.heroHtml('p1', { name: 'Publishable' }, ledger);
  ok(!/27 kept/.test(withChip) && !/8 broken/.test(withChip) && !/2 pending/.test(withChip),
    'the hero prints the pledge ledger again — promise counts above the fold are a second\n' +
    '    scoreboard, whatever units they are in');
  ok(!/pdxwa-hero-pledge/.test(withChip),
    'the hero pledge chip is back in the header markup');
  eq(new Set(withChip.match(/\d+%/g) || []).size, 1,
    'the hero renders more than one distinct percentage — the ring is the only major number\n' +
    '    in the header, and nothing sits under it');
  ok(!/_pdxNavJump\('pdxsec-score'\)/.test(withChip),
    'the hero jumps into the pledge ledger again — the route to that input is the score\'s own\n' +
    '    feeds panel, not a chip in the letterhead');
  ok(!/27 kept/.test(thin.WA.heroHtml('p1', { name: 'One Item' }, ledger)) &&
     !/27 kept/.test(none.WA.heroHtml('p1', { name: 'Empty' }, ledger)),
    'the thin and no-word heroes print pledge counts — a header with no score to show is the\n' +
    '    last place the pledge tally should stand in for one');

  // The mount: addressable, jumps into the section, and re-renders on warm.
  const live = publishable();
  const mounted = live.WA.heroMount('p1', { name: 'Publishable' });
  ok(/data-pdxwa-hero="/.test(mounted),
    'the mounted hero carries no instance id, so the warm re-render cannot find the node it owns');
  ok(/class="profile-score-stack/.test(mounted),
    'the mounted hero dropped the profile-score-stack class the header layout is built around');
  ok(/_pdxNavJump\('pdxsec-wordaction'\)/.test(mounted),
    'the hero ring does not jump into the Word vs Action section — the one score has to be one tap\n' +
    '    from the working behind it');
  ok(/scrollIntoView/.test(mounted),
    'the hero jump has no fallback for a profile where the shared nav helper has not loaded');
  ok(/aria-label="[^"]*Word vs Action[^"]*"/.test(mounted),
    'the hero ring button has no accessible name saying which score it opens');
  eq(live.listeners['pdx-consistency-warm'], undefined,
    'the hero armed its warm listener during markup generation rather than after mount');
  eq(live.flush(), 1, 'the hero did not defer exactly one bind step to mount time');
  eq((live.listeners['pdx-consistency-warm'] || []).length, 1,
    'the mounted hero does not listen for the record warming, so a ⏳ ring stays ⏳ until reload');
  // Detached node → the listener removes itself. But "no host" has two meanings,
  // and only one of them is a closed modal: bindHero is armed beside markup the
  // caller is still assembling into a bigger template string, so the first event
  // can land before the host is in the document. Unbinding there is permanent
  // deafness on exactly the cold arrival that needed the repaint most. So the
  // subscription survives a pre-mount event, and ends only after the host has
  // been seen once and then gone away.
  live.warm({ pid: 'p1' });
  eq((live.listeners['pdx-consistency-warm'] || []).length, 1,
    'the hero unbound on an event that arrived before its host had landed — a record that warms\n' +
    '    during mount then repaints nothing, for the life of the modal');
  const heroHost = { innerHTML: '', classList: { toggle: () => {} } };
  live.ctx.document.querySelector = () => heroHost;
  live.warm({ pid: 'p1' });
  ok(heroHost.innerHTML.length > 0, 'the hero found its host on warm and painted nothing into it');
  live.ctx.document.querySelector = () => null;
  live.warm({ pid: 'p1' });
  eq((live.listeners['pdx-consistency-warm'] || []).length, 0,
    'the hero warm listener does not detach when its node is gone — every closed modal leaks one');
}

// ═════════════════════════════════════════════════════════════════════════════
// 13. "What feeds this score" — the layers name their own role
// ─────────────────────────────────────────────────────────────────────────────
// The collapse only works if a reader can see that the pledges, the positions,
// the branding and the votes are all inputs to the one number. This panel is the
// sentence that used to be missing, and it has to stay honest about the one layer
// that is NOT an input.
// ═════════════════════════════════════════════════════════════════════════════
{
  const b = build({
    stances: [quoted('gun_rights'), quoted('national_debt'), quoted('israel_support')],
    record: { gun_rights: { score: 100, token: 'consistent', judged: 2 },
              national_debt: { score: 0, token: 'contradicts', judged: 2 },
              israel_support: { score: 50, token: 'mixed', judged: 2 } }
  });
  must(typeof b.WA.feedsHtml === 'function', 'word-action.js no longer exports feedsHtml');
  const person = { name: 'Publishable', kept: 27, broken: 8, pending: 2, issues: ['Border Security'] };
  const html = b.WA.feedsHtml('p1', person);
  ok(/What feeds this score/.test(html), 'the panel lost its heading');
  for (const [label, target] of [
    ['Pledges kept and broken', 'pdxsec-score'],
    ['Stated positions', 'pdxsec-positions'],
    ['Signature issues', 'pdxsec-positions'],
    ['Official Record', 'pdxsec-official-record']
  ]) {
    ok(html.includes(label), `the panel does not list ${label} as an input to the score`);
    ok(html.includes("_pdxNavJump('" + target + "')"),
      `the ${label} row does not jump to #${target}, so the layer is named but not reachable`);
  }
  ok(!/counting 3×|counted 2×|counted 1×|lightest word/.test(html) && (html.match(/counts the same/g) || []).length >= 1,
    'the panel ranks the tiers, or no longer says tracked promises count the same as every other item');
  ok(/35 resolved/.test(html),
    'the pledge row does not report the aggregate for a record with counts but no itemized pledges');
  const cov = b.WA.read('p1', person).coverage;
  ok(html.includes(cov.tested + ' of ' + cov.scorable + ' tested'),
    `the Official Record row does not report the read's own coverage (${cov.tested} of ${cov.scorable}) —\n` +
    '    the row that names the test has to agree with the number it is testing');
  ok(/The test —/.test(html),
    'the Official Record row does not identify itself as the test the word is measured against');

  // Say-vs-Do is GONE as a destination. It used to be listed here as a context
  // feed pointing at #pdxsec-saydo; that section was merged into the per-issue
  // outcomes block inside this same section, so the row now has nowhere to point
  // and must not come back — a feed row aimed at the card the reader is already
  // looking at is a loop, and a link to a missing anchor silently dead-ends.
  ok(!/Say-vs-Do/.test(html),
    'the panel advertises the Say-vs-Do section, which no longer renders anywhere');
  b.win.PDXConsistency.saydoSectionHtml = () => '';
  const withSaydo = b.WA.feedsHtml('p1', person);
  ok(!/Say-vs-Do/.test(withSaydo),
    'the panel names Say-vs-Do even when the (unmounted) exporter is present —\n' +
    '    the row must be gone on the export, not merely on its absence');
  ok(!/pdxsec-saydo/.test(withSaydo),
    'the panel still jumps to #pdxsec-saydo, an anchor no profile mounts');
  ok(/THE "🧾 SAY-VS-DO RECEIPTS → #pdxsec-saydo" ROW IS GONE/.test(WA_SRC),
    'the removed Say-vs-Do feed row has no tombstone — the next reader will re-add it');
  eq((withSaydo.match(/pdxwa-feed-ctx/g) || []).length, 0,
    'a row is marked context-only before the receipt layers load — every listed row here is a real input');
  ok(/only place any of it is pooled/.test(withSaydo),
    'the panel footer no longer states that this is the only surface that pools a percentage');

  // The receipt layer and the issue layer are named as feeds too — that is what
  // stops the Evidence Locker reading as an isolated vault and the Spotlight as
  // a separate feature. Both are CONTEXT: they document the word and the record
  // and they change no number, so they must never be marked as counted inputs.
  ok(!/Evidence Locker/.test(withSaydo) && !/Issue Spotlights/.test(withSaydo),
    'the panel names the Locker or the Spotlights on a build where neither has anything on file —\n' +
    '    a feed row for an empty library is a promise the section cannot keep');
  b.win._pdxLockerItemCount = () => 12;
  b.win.PDXSpotlight = { forPolitician: () => [{ slug: 'a' }, { slug: 'b' }] };
  const withReceipts = b.WA.feedsHtml('p1', person);
  ok(/Evidence Locker/.test(withReceipts) && /12 items/.test(withReceipts),
    'the panel does not list the Evidence Locker with the count its own accessor reports');
  ok(withReceipts.includes("_pdxNavJump('pdxsec-evidence')"),
    'the Evidence Locker row is named but not reachable');
  ok(/Issue Spotlights/.test(withReceipts) && /2 featured/.test(withReceipts),
    'the panel does not list the Issue Spotlights that feature this official');
  ok(withReceipts.includes("_pdxNavJump('spotlight-modal-section')"),
    'the Issue Spotlights row is named but not reachable');
  eq((withReceipts.match(/pdxwa-feed-ctx/g) || []).length, 2,
    'the receipt and issue layers are not all marked context-only — they would read as arithmetic');
  ok(!/%/.test(withReceipts.split('What feeds this score')[1] || ''),
    'a feed row emits a percentage — there is exactly one score on a profile');

  // The panel travels with the section body — inside the apparatus fold now, which
  // is itself assembled into `var body` — so warm re-renders refresh its counts.
  const body = WA_SRC.slice(WA_SRC.indexOf('function apparatusHtml'), WA_SRC.indexOf('function heroRead'));
  ok(/feedsHtml\(pid, p, r\)/.test(body),
    'the section body no longer includes the feeds panel, so its counts freeze at first paint while\n' +
    '    the number above them updates');
  // Fails closed like everything else here.
  eq(build().WA.feedsHtml('p1', null), '', 'feedsHtml throws or invents rows for a missing person record');
}

// ═════════════════════════════════════════════════════════════════════════════
// 14. Mobile-first CSS
// ═════════════════════════════════════════════════════════════════════════════
{
  // Base rules are the small-screen rules; the widening query is the main one.
  ok(/@media \(min-width: 620px\)/.test(WA_CSS),
    'word-action.css has no min-width breakpoint — it is not written mobile-first');
  // Two phone-only narrowings are allowed — the hero ring's sideways layout and the
  // pledge-lane demotion — because both are rearrangements of a layout genuinely
  // shared with the 481-619px range, and both style components this file owns. What
  // is NOT allowed is a general max-width layout pass creeping back in: that would
  // mean the base rules had drifted into being desktop rules again, and app.css is
  // where this codebase keeps broad phone passes. So: allow-list by selector.
  const ALLOWED_NARROW = /^(\.profile-hero-score \.pdxwa-hero\b|\.pdx-ft-)/;
  const narrowBlocks = [];
  for (let i = WA_CSS.indexOf('@media (max-width:'); i !== -1;
       i = WA_CSS.indexOf('@media (max-width:', i + 1)) {
    const open = WA_CSS.indexOf('{', i);
    let depth = 0, end = open;
    for (let j = open; j < WA_CSS.length; j++) {
      if (WA_CSS[j] === '{') depth++;
      else if (WA_CSS[j] === '}' && --depth === 0) { end = j; break; }
    }
    narrowBlocks.push({ at: i, body: WA_CSS.slice(open + 1, end) });
  }
  ok(narrowBlocks.length <= 2,
    `word-action.css has ${narrowBlocks.length} max-width passes — the two allowed exceptions are the hero\n` +
    '    ring layout and the pledge-lane demotion. A third means broad phone layout is being authored here\n' +
    '    instead of in app.css, i.e. the base rules are drifting back to desktop-first');
  narrowBlocks.forEach(({ at, body }) => {
    // Every selector inside must belong to one of the two allowed families.
    const strayed = body
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('}')
      .map((chunk) => chunk.split('{')[0].trim())
      .filter(Boolean)
      .flatMap((sel) => sel.split(',').map((s) => s.trim()))
      .filter((sel) => sel && !ALLOWED_NARROW.test(sel));
    ok(strayed.length === 0,
      'a max-width pass in word-action.css narrows selectors outside the two allowed families\n' +
      `    (hero ring, pledge lane): ${strayed.slice(0, 4).join(' / ')}\n` +
      '    Phone rules for anything else belong in app.css, which is linked after this file.');
    // And they must sit AFTER the widening query, so the mobile-first base below is
    // still the whole base — the checks in this section slice on that boundary.
    ok(at > WA_CSS.indexOf('@media (min-width: 620px)'),
      'a max-width pass sits above the min-width query, so it reads as part of the mobile-first base');
  });
  // The moved rules only work because they out-specify app.css, which is linked
  // LATER (index.html: word-action.css ~1894, app.css ~1954). An equal-specificity
  // rule moved into this file would silently lose. Hero ring: two classes. Pledge
  // lane: !important. Losing either is how the phone hero quietly reverts.
  const heroNarrow = narrowBlocks.map((b) => b.body).join('\n');
  ok(!/(^|\n)\s*\.pdxwa-hero\s*[,{]/.test(heroNarrow),
    'a max-width rule targets .pdxwa-hero on its own (one class), which ties with app.css and loses on\n' +
    '    file order — it must stay scoped as `.profile-hero-score .pdxwa-hero`');
  ok(/\.pdx-ft-block \.pdx-ft-verdict \{[^}]*!important/.test(heroNarrow),
    'the pledge verdict size cap lost its !important, so app.css / mobile-polish.css can out-order it and\n' +
    '    Promise Follow-Through goes back to being the loudest judgement on a phone');
  const mq = WA_CSS.indexOf('@media (min-width: 620px)');
  const base = WA_CSS.slice(0, mq);
  ok(/\.pdxwa-dot-step\s*{[^}]*grid-template-columns/.test(base),
    'the said/did/so rows have no base grid, so they collapse to loose paragraphs on a phone');
  ok(/min-width:\s*0/.test(base),
    'no text cell declares min-width:0 inside its grid track — long quotes and bill names would\n' +
    '    force horizontal overflow on a narrow screen');
  ok(/overflow-wrap:\s*break-word/.test(base),
    'quoted word can overflow: nothing allows a long unbroken string to wrap');
  // Tap targets.
  ok(/min-height:\s*2\.75rem/.test(WA_CSS),
    'the method disclosure has no ≥44px tap target');
  ok(/min-height:\s*2\.75rem/.test(CONNECT_CSS.slice(CONNECT_CSS.indexOf('.pcd-dots-more'))),
    'the "see the full read" control has no ≥44px tap target');
  // Every row of the feeds panel is a real jump control, so every row is a target.
  const feedRule = base.slice(base.indexOf('.pdxwa-feed {'), base.indexOf('.pdxwa-feed-ico'));
  must(feedRule.length > 40, 'word-action.css no longer styles .pdxwa-feed');
  ok(/min-height:\s*2\.75rem/.test(feedRule),
    'the feeds-panel rows are under 44px tall — they are buttons, and a five-row list of small\n' +
    '    targets is the easiest thing to mis-tap on a phone');
  ok(/min-width:\s*0/.test(base.slice(base.indexOf('.pdxwa-feed-main'), base.indexOf('.pdxwa-feeds-foot'))),
    'the feeds row label track has no min-width:0, so a long role line forces horizontal overflow');
  // The demoted pledge rate is a disclosure now, and disclosures get tap targets too.
  ok(/min-height:\s*2\.75rem/.test(base.slice(base.indexOf('.pdx-ft-rate-sum'), base.indexOf('.pdx-ft-rate-b'))),
    'the pledge-rate disclosure summary has no ≥44px tap target');
  // The hero swaps ⏳ → 82% when the record warms. That must not move the page.
  const heroSub = base.slice(base.indexOf('.pdxwa-hero-sub'), base.indexOf('.pdxwa-hero-sub') + 260);
  must(heroSub.length > 40, 'word-action.css no longer styles .pdxwa-hero-sub');
  ok(/min-height/.test(heroSub),
    'the hero sub-line reserves no height, so "Loading the record…" → "7 of 9 tested" shifts the\n' +
    '    whole profile header on hydration');
  // The pledge chip that used to sit under the ring is gone; nothing may restyle it.
  ok(!/pdxwa-hero-pledge/.test(WA_CSS),
    'word-action.css styles .pdxwa-hero-pledge again — the header carries one number and no\n' +
    '    promise chrome under it');
  // The caption inside the ring took the section\'s own name, which is more than twice
  // as long as the "Kept word" it replaced and has to wrap inside an 80px circle.
  const heroCap = base.slice(base.indexOf('.pdxwa-hero-cap {'), base.indexOf('.pdxwa-hero-cap {') + 400);
  must(heroCap.length > 80, 'word-action.css no longer styles .pdxwa-hero-cap');
  ok(/max-width/.test(heroCap) && /line-height/.test(heroCap),
    'the ring caption is not constrained to wrap, so "WORD VS ACTION" runs past the 80px ring it\n' +
    '    is centred in instead of breaking onto two lines');
  // ── The two-scope header has to survive a phone ─────────────────────────────
  // An executive profile prints two figures: the all-time score and the current-term
  // slice under it. What makes that legible is not the numbers — it is the small copy
  // around them: the tag naming which record the big number is over, and the sentence
  // saying the second figure is a slice of it. Both of those were set below 0.5rem in
  // a low-contrast grey, i.e. the text carrying the whole relationship was the least
  // readable text in the panel on the screen most readers use.
  const remOf = (block, prop = 'font-size') => {
    const m = new RegExp(prop + ':\\s*([\\d.]+)rem').exec(block || '');
    return m ? parseFloat(m[1]) : null;
  };
  const cssRule = (name) => {
    const at = base.indexOf(name + ' {');
    return at === -1 ? '' : base.slice(at, base.indexOf('}', at));
  };
  for (const [sel, floor] of [
    ['.pdxwa-num-scope', 0.5],   // "ALL TIME" — which record the headline covers
    ['.pdxwa-slice-k', 0.58],    // "CURRENT TERM (47)"
    ['.pdxwa-slice-n', 0.68],    // how it compares to the score above
    ['.pdxwa-slice-note', 0.66], // that it is contained in that score, and why they differ
  ]) {
    const size = remOf(cssRule(sel));
    must(size !== null, `word-action.css no longer sets a base font-size on ${sel}`);
    ok(size >= floor,
      `${sel} is set at ${size}rem on a phone — below ${floor}rem the copy that explains the\n` +
      '    all-time / current-term relationship reads as chrome rather than as text');
  }
  // …and the slice's own figure stays well under the headline numeral. Secondary is a
  // size relationship as much as a position one: two percentages of comparable weight
  // read as two scores no matter what the labels say.
  const sliceV = remOf(cssRule('.pdxwa-slice-v'));
  const numV = remOf(cssRule('.pdxwa-num-v'));
  must(sliceV !== null && numV !== null,
    'word-action.css no longer sizes the headline numeral or the current-term figure');
  ok(sliceV <= numV / 2,
    `the current-term figure (${sliceV}rem) is more than half the headline numeral (${numV}rem) —\n` +
    '    at that size the slice stops being an annotation and starts reading as a peer score');
  // No fixed pixel heights that would clip wrapped text at small sizes.
  ok(!/\.pdxwa-[a-z-]+\s*{[^}]*\bheight:\s*\d+px/.test(WA_CSS),
    'a Word vs Action element has a hard pixel height — wrapped copy would be clipped on a phone');
  // The colour comes from the shared palette, never hardcoded per verdict.
  ok(/--pdxwa-col/.test(WA_CSS),
    'the stylesheet does not read the verdict colour from a variable, so it can drift from the\n' +
    '    shared consistency palette');
  for (const bad of ['#f87171', '#6ee7a0', '#fbbf24']) {
    ok(!WA_CSS.includes(bad),
      `word-action.css hardcodes the verdict colour ${bad} — it must come from PDXConsistency.VERDICTS`);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// 15. Per-issue consistency outcomes — the merged Say-vs-Do
// ─────────────────────────────────────────────────────────────────────────────
// 🧾 Say-vs-Do was a section with its own head, its own coverage line and its own
// per-issue verdict, over the same issues the Official Record had already judged.
// It now lives here as four outcome buckets over the ONE resolved row verdict.
// The buckets carry the locked outcome names; the VERDICTS labels are untouched,
// because other surfaces (and three other harnesses) still read those.
// ═════════════════════════════════════════════════════════════════════════════
{
  // Driven through a stubbed row model: outcomesHtml is internal, and the point of
  // the merge is that it consumes PDXConsistency.issueRow's output rather than
  // recomputing a verdict of its own.
  const row = (key, token, over = {}) => ({
    pid: 'p1', key, label: 'Issue ' + key, tier: token === 'consistent' ? 1 : 0,
    stance: { label: 'Pledge', key, text: 'said a thing' },
    lane: 'record', tested: true, scored: true,
    actions: { count: 1, lane: 'record', judged: 1 },
    verdict: { token, label: token, cls: 'x', ico: '•', color: '#fff', score: null, basis: 'action' },
    public: { token: 'no_record', count: 0, judged: false },
    evidence: { count: 1, actions: 1, public: 0, total: 1, strength: 'thin', sources: [] },
    ...over
  });
  const withRows = (rows) => {
    const b = build({
      stances: [quoted('gun_rights')],
      record: { gun_rights: { score: 100, token: 'consistent', judged: 2 } }
    });
    b.win.PDXConsistency.issueRows = () => rows;
    b.win.PDXConsistency.rankIssueRows = (rs) => rs;
    return b.WA.headlineHtml('p1', { name: 'Outcomes' });
  };

  const mixedBag = withRows([
    row('a', 'contradicts'), row('b', 'mixed'),
    row('c', 'consistent'), row('d', 'consistent'),
    row('e', 'limited')
  ]);
  ok(/pdxwa-oc\b/.test(mixedBag), 'Word vs Action no longer renders the per-issue outcomes block');
  for (const label of ['Says one thing, does another', 'Mixed', 'Backed it up', 'Not enough record yet']) {
    ok(mixedBag.includes(label), `the outcomes block does not use the locked outcome name "${label}"`);
  }
  ok(/One verdict per issue/.test(mixedBag),
    'the outcomes block does not say that each issue is decided once — the whole reason\n' +
    '    Say-vs-Do stopped being a section is that two surfaces could disagree');
  // Class PREFIX, not substring: an outcome row now carries pdxwa-oc-row plus any
  // friction it has earned (pdxwa-oc-row-x for a contested standing,
  // pdxwa-oc-row-thin for a single-item record), and a bare substring count reads
  // each of those as a second row.
  eq((mixedBag.match(/pdxwa-oc-row[ "]/g) || []).length, 5, 'the outcomes block dropped or duplicated a row');
  // No second percentage. This block reports outcomes, never a rate of its own.
  const ocBlock = mixedBag.slice(mixedBag.indexOf('<div class="pdxwa-oc"'), mixedBag.indexOf('What feeds this score'));
  ok(!/%/.test(ocBlock.replace(/<[^>]+>/g, ' ')),
    'the outcomes block prints a percentage — there is exactly one score on a profile');

  // ── Four buckets, all of them on the face ───────────────────────────────────
  // The block used to be ONE stack: the two sharp buckets open, everything else
  // behind a single "Show N more issues" fold. Two outcomes were therefore only
  // partially revealed — a reader could not tell nine clean issues from three clean
  // and six untested without opening the fold, and a fold is where reading stops.
  // It is now an index: every live bucket gets a counted chip in a switcher, and
  // every bucket is a panel one tap away. Nothing is behind a lid.
  //
  // Scoped to the outcomes block rather than to the whole card: the wa-basis lid
  // folds the tier table further up, so an unscoped slice cuts before this block
  // even starts and every assertion below it passes or fails on the wrong string.
  // Sliced on the index's own opening tag, not on the substring "pdxwa-oc": the
  // shape strip above now carries the index's id in its data-pdxwa-seg-uid
  // attributes (it is a control set aimed at these panels), so a substring slice
  // starts inside the strip and counts its four counts and four bar segments as
  // switcher chips.
  const ocOnly = (h) => {
    const i = h.indexOf('<div class="pdxwa-oc"');
    // Profile trim part 1: the shape strip now follows the index inside the closed
    // 'How we scored this' lid, so the index ends where that lid begins.
    const e = h.indexOf('<div class="pdxwa-how"', i);
    return i === -1 ? '' : h.slice(i, e === -1 ? undefined : e);
  };
  const ocIdx = ocOnly(mixedBag);
  ok(ocIdx.length > 0, 'the outcomes block is missing entirely — every assertion below is vacuous');
  ok(!/PDXSP:lid id="wa-outcomes"/.test(mixedBag),
    'the outcomes block still hides buckets behind a lid — a folded bucket is a bucket\n' +
    '    whose size a reader has to open something to learn, which is the partial reveal this\n' +
    '    index replaced');

  // Every live bucket has a chip, and every chip carries its own count. This is the
  // whole claim of the switcher: the SHAPE of the record is on the face whether or
  // not anything is opened.
  const tabs = ocIdx.match(/data-pdxwa-seg="([a-z_]+)"/g) || [];
  eq(tabs.length, 5, 'the bucket switcher does not offer one chip per live bucket');
  for (const t of ['contradicts', 'mixed', 'consistent', 'limited', 'record']) {
    ok(ocIdx.includes(`data-pdxwa-seg="${t}"`), `the switcher has no chip for the "${t}" bucket`);
  }
  for (const s of ['Contradicted', 'Mixed', 'Backed up', 'Not enough on file', 'Record only']) {
    ok(ocIdx.includes(s), `the switcher does not print the short bucket name "${s}"`);
  }
  eq((ocIdx.match(/data-pdxwa-oc-panel="/g) || []).length, 5,
    'the five buckets are not five distinct panels — one combined stack is what this replaced');
  // Exactly one selected, and it is the sharpest live bucket, never the coverage pile.
  eq((ocIdx.match(/aria-selected="true"/g) || []).length, 1,
    'the switcher has no single selected bucket, or has more than one');
  ok(/data-pdxwa-seg="contradicts" [^>]*aria-selected="true"|aria-selected="true"[^>]*data-pdxwa-seg="contradicts"/
     .test(ocIdx.replace(/\n/g, ' ')) ||
     /class="pdxwa-oc-tab is-on"[^>]*data-pdxwa-seg="contradicts"/.test(ocIdx) ||
     /data-pdxwa-seg="contradicts"[\s\S]{0,200}?aria-selected="true"/.test(ocIdx),
    'the index does not open on the sharpest bucket on file');
  eq((ocIdx.match(/class="pdxwa-oc-grp is-on/g) || []).length, 1,
    'more or fewer than one bucket panel is selected on first paint');

  // The coverage pile is listed, counted and reachable — and never the selection,
  // and never styled as a finding.
  ok(/data-pdxwa-seg="limited"[\s\S]{0,240}?aria-selected="false"/.test(ocIdx),
    'the coverage bucket is selected on a record that has real results — "not enough record\n' +
    '    yet" is the one bucket that is not a finding');
  ok(/pdxwa-oc-tab-2nd/.test(ocIdx) && /pdxwa-oc-grp-2nd/.test(ocIdx),
    'the coverage bucket is not marked secondary, so it draws as loud as the judged results');

  // ...with the fallback: a record with nothing sharp on file still opens on
  // something, and still not on the coverage pile.
  const calm = withRows([row('c', 'consistent'), row('e', 'limited')]);
  ok(/data-pdxwa-seg="consistent"[\s\S]{0,240}?aria-selected="true"/.test(ocOnly(calm)),
    'a figure with no contradictions gets an index that opens on nothing');
  ok(/data-pdxwa-seg="limited"[\s\S]{0,240}?aria-selected="false"/.test(ocOnly(calm)),
    'the coverage bucket is opened on a calm record — it is the one bucket that is not a finding');

  // The denominator survives, in words, once. Without it "3 backed up" is a count
  // of nothing in particular.
  ok(/5 issues in this index/.test(ocIdx) && /4 with a result on the record/.test(ocIdx) &&
     /1 stated but not testable yet/.test(ocIdx),
    'the index does not state its own denominator, so a reader cannot tell what the bucket\n' +
    '    counts are counts OF');

  // ── Every row is the tap target ─────────────────────────────────────────────
  // Not a chevron inside the row, not the issue name only: the button IS the row.
  // And it carries the origin it was tapped from, which is the whole return path.
  eq((ocIdx.match(/<button type="button" class="pdxwa-oc-row/g) || []).length, 5,
    'the issue rows are not buttons — the row is the primary tap target into the dossier');
  eq((ocIdx.match(/data-pdxwa-dos="/g) || []).length, 5,
    'a row does not carry the issue it opens');
  eq((ocIdx.match(/data-pdxwa-dos-origin="pdxwa-oc-/g) || []).length, 5,
    'a row does not carry its own id as the dossier origin, so closing the sheet cannot put\n' +
    '    the reader back on the line they came from');
  ok(/aria-label="Open the issue dossier: Issue a — Contradicted/.test(ocIdx),
    'the row control does not name what it opens, or drops the bucket word from the label');
  // The row also carries the bucket's own word, because on a phone one panel is on
  // screen at a time and a deep link lands with no heading above it.
  ok(/class="pdxwa-oc-cue"/.test(ocIdx), 'the rows carry no result cue of their own');

  // A "not enough record yet" row with nothing stated is coverage, not an outcome.
  const silent = withRows([row('z', 'limited', { stance: { label: null, key: 'z', text: '' } })]);
  ok(!/pdxwa-oc\b/.test(silent),
    'an issue they have never spoken on is listed as a consistency outcome — that pads the\n' +
    '    section with silence and inflates the denominator a reader infers from it');

  // The row line reports where the verdict came from when it was not a formal action.
  const pub = withRows([row('p', 'contradicts', {
    verdict: { token: 'contradicts', label: 'x', cls: 'x', ico: '•', color: '#fff', score: null, basis: 'public_record' },
    public: { token: 'contradicts', count: 3, judged: true },
    evidence: { count: 0, actions: 0, public: 3, total: 3, strength: 'documented', sources: [] }
  })]);
  ok(/public record/.test(pub),
    'a row decided by the public record does not say so — the reader cannot tell which of the\n' +
    '    two inputs resolved it, which is the honesty the merge is supposed to buy');
  // The repeated "N receipts" count was dropped from the outcome row face (Dec 26 2026).
  ok(!/3 receipts/.test(pub), 'the outcome row still prints the repeated receipts count');
}

// ═════════════════════════════════════════════════════════════════════════════
// 15. The basis lid, driven through the REAL spine
// ═════════════════════════════════════════════════════════════════════════════
// The tier table and the coverage sentence are the densest thing between the
// number and the first issue row, and they now fold. Everything about that fold
// is a promise made in a comment string — `<!--PDXSP:lid …-->` — which means a
// typo in the sentinel, a bulk that falls under the 240-char floor, or a stray
// second sentinel inside the region does not throw. It renders the block inline
// and looks exactly like a change that never landed. So the marker is resolved
// here by the actual applyLids(), not asserted against source text.
{
  const SPINE_SRC = read('profile-spine.js');
  // Every issue tested, so the card renders BOTH folds: the apparatus exists on any
  // profile with word on file, but the issue index only exists once there are
  // buckets to index. A build that produces one and not the other would let half
  // of this section pass vacuously.
  const b = build({
    stances: [quoted('gun_rights'), quoted('healthcare'), quoted('immigration')],
    record: {
      gun_rights: { score: 100, token: 'consistent', judged: 2 },
      healthcare: { score: 0, token: 'contradicts', judged: 2 },
      immigration: { score: 50, token: 'mixed', judged: 2 }
    }
  });
  // The index only renders over a row model with buckets in it, so this build gets
  // the same stubbed rows section 15 uses. Without them outcomesHtml returns '' and
  // every index assertion below would pass by rendering nothing at all.
  const ocRow = (key, token) => ({
    pid: 'p1', key, label: 'Issue ' + key, tier: token === 'consistent' ? 1 : 0,
    stance: { label: 'Pledge', key, text: 'said a thing' },
    lane: 'record', tested: true, scored: true,
    actions: { count: 1, lane: 'record', judged: 1 },
    verdict: { token, label: token, cls: 'x', ico: '•', color: '#fff', score: null, basis: 'action' },
    public: { token: 'no_record', count: 0, judged: false },
    evidence: { count: 1, actions: 1, public: 0, total: 1, strength: 'thin', sources: [] }
  });
  b.win.PDXConsistency.issueRows = () => [
    ocRow('gun_rights', 'consistent'), ocRow('healthcare', 'contradicts'), ocRow('immigration', 'mixed')
  ];
  b.win.PDXConsistency.rankIssueRows = (rs) => rs;
  vm.runInContext(SPINE_SRC, b.ctx, { filename: 'profile-spine.js' });
  const SP = b.win.PDXProfileSpine;
  must(SP && typeof SP.applyLids === 'function',
    'profile-spine.js no longer publishes applyLids on window.PDXProfileSpine');

  const raw = b.WA.headlineHtml('p1', { name: 'Basis' });
  must(/PDXSP:lid id="wa-how"/.test(raw), 'headlineHtml no longer emits the wa-how sentinel');
  must(/PDXSP:lid id="wa-index"/.test(raw), 'headlineHtml no longer emits the wa-index sentinel');

  // EXACTLY TWO SENTINELS, AND NEITHER INSIDE THE OTHER. applyLids() leaves any
  // region holding another PDXSP marker fully open — a nested sentinel is the one
  // failure mode of this whole mechanism, and it looks identical to a change that
  // never shipped.
  eq((raw.match(/<!--PDXSP:lid /g) || []).length, 2,
    'the card emits a number of lid sentinels other than the two it owns');
  const idxOpen = raw.indexOf('<!--PDXSP:lid id="wa-index"');
  const idxShut = raw.indexOf('<!--PDXSP:/lid-->', idxOpen);
  const howOpen = raw.indexOf('<!--PDXSP:lid id="wa-how"');
  ok(howOpen > idxShut,
    'the apparatus lid opens inside the index lid — nested markers unfold both regions');

  const out = SP.applyLids(raw);
  ok(!/PDXSP:/.test(out),
    'a PDXSP sentinel survived into the output — it would sit in the page as an HTML\n' +
    '    comment, which is what an unresolved marker looks like from the outside');

  // ── The index: deferred, and out of the default path to the tree ────────────
  ok(!/class="pdxwa-oc"/.test(out) && !/data-pdxwa-oc-panel=/.test(out),
    'the tabbed issue index rendered inline: a second full issue browser is back above\n' +
    '    🌳 All Issues by Topic, which is the duplication this pass removed');
  ok(/id="pdxsp-lid-wa-index"/.test(out) && /toggleDD\('pdxsp-lid-wa-index'\)/.test(out),
    'the index fold does not use the shared toggle contract');
  ok(/data-pdxsp-defer="pdxsp-lid-wa-index"/.test(out) &&
     SP._deferredIds().indexOf('pdxsp-lid-wa-index') !== -1,
    'wa-index is not deferred — it is the largest single block on a profile and holding it\n' +
    '    as a string is the whole reason the tree arrives sooner');
  ok(SP.hasTarget('pdxsp-lid-wa-index'),
    'the spine cannot see the stashed index body, so anything jumping to it concludes the\n' +
    '    content was deleted');

  // ── The apparatus: one control, closed, holding all five blocks ─────────────
  ok(/id="pdxsp-lid-wa-how"/.test(out) && /toggleDD\('pdxsp-lid-wa-how'\)/.test(out),
    'the apparatus fold does not use the shared toggle contract');
  eq((out.match(/aria-expanded="false"/g) || []).length >= 2, true,
    'a Word vs Action lid renders open on arrival');
  ok(!/data-pdxsp-defer="pdxsp-lid-wa-how"/.test(out),
    'wa-how is deferred — gaps.js hydrates its lead rows and resolves .pdxwa-method by query\n' +
    '    on render, and an unmounted body breaks both');
  // Not deferred means the markup IS in the string; what matters is that all of it
  // is INSIDE the collapsed body rather than above it.
  const howAt = out.indexOf('id="pdxsp-lid-wa-how"');
  for (const cls of ['pdxwa-basis-h', 'pdxwa-tiers', 'pdxwa-cov', 'pdxwa-feeds-l', 'pdxwa-method-body']) {
    ok(out.indexOf(cls) > howAt,
      `${cls} renders above the apparatus fold instead of inside it — the point of one control\n` +
      '    is that nothing it holds is in the default read path');
  }
  // And the three disclosures it replaced are gone as disclosures, not as content.
  ok(!/id="pdxsp-lid-wa-basis"/.test(out) && !/id="pdxsp-lid-wa-feeds"/.test(out) &&
     !/<details class="pdxwa-method"/.test(out),
    'a block inside the apparatus still folds itself — three stacked disclosures is the wall\n' +
    '    this pass replaced with one control');

  // The labels name their payloads, per the lid rule. Never "See more".
  const labels = (out.match(/pdxsp-lid-label">([^<]*)</g) || [])
    .map((m) => m.replace(/^pdxsp-lid-label">/, '').replace(/<$/, ''));
  eq(labels.length, 2, 'the card no longer renders exactly two lid labels');
  const howLabel = labels.filter((l) => /How we scored this/.test(l))[0] || '';
  ok(/\d+ of \d+ tested/.test(howLabel),
    `the apparatus label does not state its payload with a count — got ${JSON.stringify(howLabel)}`);
  const idxLabel = labels.filter((l) => /Issues in this score/.test(l))[0] || '';
  ok(/All Issues by Topic/.test(idxLabel),
    'the index label does not name the tree as the full map, so a closed index reads as the\n' +
    `    only browse surface there is — got ${JSON.stringify(idxLabel)}`);

  // Both live inside the body the warm re-render swaps. If either drifted outside,
  // the repaint would drop the fold and the reader would get the dense block back
  // the moment the voting record warmed.
  const bodyAt = out.indexOf('data-pdxwa-body');
  ok(bodyAt !== -1 && bodyAt < out.indexOf('id="pdxsp-lid-wa-index"') &&
     bodyAt < out.indexOf('id="pdxsp-lid-wa-how"'),
    'a lid is outside [data-pdxwa-body] — the warm re-render replaces that subtree, so the\n' +
    '    fold would not survive the record arriving');

  // And they rebuild under reclaim, which is the mode lidify() uses on that repaint.
  const warmOut = SP.applyLids(raw, true);
  ok(/id="pdxsp-lid-wa-how"/.test(warmOut) && /id="pdxsp-lid-wa-index"/.test(warmOut) &&
     !/class="pdxwa-oc"/.test(warmOut),
    'the folds do not survive a reclaim repaint — they open once and then the dense blocks\n' +
    '    come back for the rest of the session');
  const plain = SP.applyLids(raw);
  ok(!/id="pdxsp-lid-wa-how"/.test(plain) && /pdxwa-tiers/.test(plain),
    'a second non-reclaim render claimed the same id — two nodes answering to one control');
}

// ═════════════════════════════════════════════════════════════════════════════
// 17. The number says what it measures, and what it does not claim
// ─────────────────────────────────────────────────────────────────────────────
// A large green percentage is read as a report card. It is not one: it is a
// direction match between stated positions and formal actions, and it is silent
// on approval, on outcomes, and on whether any of it survived. Three surfaces
// carry that now — the metric's name, a two-sentence block under the number, and
// a paragraph in the method drawer — and this section pins all three, because the
// failure they prevent is invisible (nothing breaks when the sentence goes away;
// the card just starts lying by omission again).
// ═════════════════════════════════════════════════════════════════════════════
{
  const b = build({
    stances: [quoted('gun_rights'), quoted('healthcare'), quoted('immigration')],
    record: {
      gun_rights: { score: 100, token: 'consistent', judged: 3 },
      healthcare: { score: 100, token: 'consistent', judged: 2 },
      immigration: { score: 100, token: 'consistent', judged: 2 }
    }
  });
  const card = b.WA.headlineHtml('p1', { name: 'Meaning' });
  const t = card.replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/\s+/g, ' ');

  ok(/class="pdxwa-means"/.test(card),
    'the card no longer says what the percentage measures — the reader who never opens\n' +
    '    a drawer is exactly the reader who reads a large green figure as a general grade');
  ok(/Direction match/.test(card),
    'the metric is not named for what it measures — "stood by their word" reads as a\n' +
    '    verdict on the person, not as a direction match between word and formal record');
  ok(t.includes('pointed the same way as the positions they stated'),
    'the card does not say the number is a direction match');
  // The three readings a percentage invites and this one does not support. Pinned
  // individually: dropping any one of them leaves the sentence looking complete.
  for (const notClaim of ['not an approval rating', 'not an outcome score', 'worked or held up']) {
    ok(t.includes(notClaim), `the card no longer disclaims "${notClaim}" — a high number reclaims that meaning`);
  }
  // Said ABOVE the fold, not inside the method drawer. The drawer says it too, at
  // length, but a disclosure only a curious reader sees is not a disclosure.
  ok(card.indexOf('class="pdxwa-means"') < card.indexOf('pdxwa-method'),
    'the non-claim moved below the method fold — it has to share a screen with the number');
  ok(t.includes('What this is not'),
    'the method drawer no longer explains why a direction match and an outcome come apart');
}

// ═════════════════════════════════════════════════════════════════════════════
// 18. The shape behind the average
// ─────────────────────────────────────────────────────────────────────────────
// One mean stands in for a distribution, and the distributions it hides are not
// equally interesting: 82% off eleven issues that all agree is a different finding
// from 82% off eleven where two flatly contradict. The composition strip is the
// whole fix. It counts issues — never a second percentage, which a reader would
// subtract from the first — and it reads off the SAME buckets the outcomes block
// below it groups by, so the strip can never name a bucket the section lacks.
// ═════════════════════════════════════════════════════════════════════════════
{
  const row = (key, token, over = {}) => ({
    pid: 'p1', key, label: 'Issue ' + key, tier: token === 'consistent' ? 1 : 0,
    stance: { label: 'Pledge', key, text: 'said a thing' },
    lane: 'record', tested: true, scored: true,
    actions: { count: 1, lane: 'record', judged: 1 },
    verdict: { token, label: token, cls: 'x', ico: '•', color: '#fff', score: null, basis: 'action' },
    public: { token: 'no_record', count: 0, judged: false },
    evidence: { count: 4, actions: 4, public: 0, total: 4, strength: 'strong', sources: [] },
    ...over
  });
  const withRows = (rows) => {
    const b = build({
      stances: [quoted('gun_rights')],
      record: { gun_rights: { score: 100, token: 'consistent', judged: 2 } }
    });
    b.win.PDXConsistency.issueRows = () => rows;
    b.win.PDXConsistency.rankIssueRows = (rs) => rs;
    return b.WA.headlineHtml('p1', { name: 'Composition' });
  };
  const strip = (h) => {
    const i = h.indexOf('class="pdxwa-comp"');
    if (i === -1) return '';
    // END AT THE STRIP, NOT AT WHATEVER FOLLOWS IT. This probe used to run to
    // `class="pdxwa-tiers"` — the basis table, which happened to be the next block
    // in the card. When the mobile hierarchy pass moved the issue index between the
    // two, the slice silently grew to cover the index as well, and every assertion
    // below became a claim about both. The "no percentage" check is the one that
    // matters: the index DOES print a per-issue figure by design, so a probe that
    // reaches into it either fails for the wrong reason or passes vacuously.
    // Stop at the first block that can follow the strip, whichever it is.
    const ends = ['class="pdxwa-oc"', 'class="pdxwa-tiers"']
      .map((s) => h.indexOf(s, i)).filter((n) => n !== -1);
    const j = ends.length ? Math.min.apply(null, ends) : -1;
    return h.slice(i, j === -1 ? h.length : j);
  };
  // THE STRIP'S PROSE, WHICH NO LONGER LIVES IN THE STRIP. The tension count, the
  // calm-record line and the score-versus-count clarifier used to close the block.
  // On a phone that put three or four lines of reading between a control and the
  // list it opens, so a tap moved a destination the reader could not see. They are
  // now rendered immediately BELOW the index, where they are read by someone who
  // has already arrived. Every claim below is unchanged; only the probe moved.
  const note = (h) => {
    const i = h.indexOf('class="pdxwa-shapenote"');
    return i === -1 ? '' : h.slice(i);
  };
  const txt = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/\s+/g, ' ');

  // A record that agrees with itself everywhere. The percentage says 100; the strip
  // has to say WHY that is a fact about a small, uniform record.
  const calm = withRows([row('a', 'consistent'), row('b', 'consistent'), row('c', 'consistent')]);
  const calmS = strip(calm);
  ok(calmS, 'the composition strip does not render — the mean stands alone again');
  ok(txt(calmS).includes('3 issues with a verdict'), 'the strip does not say how many issues it counted');
  ok(txt(calmS).includes('3 Backed up'), 'the strip does not count the backed-up bucket');
  ok(txt(note(calm)).includes('No contradictions, no mixed results and no contested standings'),
    'a record with no internal tension is not named as such — "high average, low tension"\n' +
    '    is the shape this strip exists to make visible');
  // NEVER a second percentage. Two rates on one card get subtracted from each other.
  ok(!/%/.test(txt(calmS)), 'the composition strip prints a percentage — it counts issues, it does not score them');
  // And it says out loud that it cannot be reconciled with the number above by
  // arithmetic, because it weighs nothing and the score weighs testability.
  ok(txt(note(calm)).includes('The two do not have to line up'),
    'the strip does not warn that its counts and the weighted score are different arithmetic');
  // …and it closes the OPEN part of the card. It used to sit below the index,
  // because the index was the open block the strip handed straight to; the index is
  // behind a control now, so the note is the last thing read before the two folds
  // and 🌳 All Issues by Topic. Either way it is not furniture between a navigator
  // and something the reader can already see.
  // (Profile trim part 1: now inside the closed 'How we scored this' lid, after the graph.)
  ok(calm.indexOf('class="pdxwa-shapenote"') > calm.indexOf('class="pdxwa-comp"'),
    'the shape note is no longer the paragraph that closes the open findings — it belongs\n' +
    '    between the graph it reads and the first closed control');

  const tense = withRows([
    row('a', 'contradicts'), row('b', 'mixed'), row('c', 'consistent'),
    row('d', 'consistent'), row('e', 'limited')
  ]);
  const tenseS = strip(tense);
  ok(txt(note(tense)).includes('2 of these 5 issues carry tension'),
    'the strip does not count tension against the whole — the one line that stops a\n' +
    '    green bar being read as a clean record');
  ok(txt(tenseS).includes('1 Contradicted'), 'the strip does not count contradictions');
  ok(txt(tenseS).includes('1 Mixed'), 'the strip does not count mixed results');
  // Worst first, same order as the rows and the outcome groups below.
  const iC = txt(tenseS).indexOf('Contradicted'), iB = txt(tenseS).indexOf('Backed up');
  ok(iC !== -1 && iB > iC, 'the strip leads with agreement — the sharpest count comes first');
  // Thin rows are counted as thin even inside a bucket that is not "thin record".
  const thin = withRows([
    row('a', 'consistent', { evidence: { count: 1, actions: 1, public: 0, total: 1, strength: 'thin', sources: [] } }),
    row('b', 'consistent'), row('c', 'consistent')
  ]);
  ok(txt(note(thin)).includes('1 rests on a single sourced item'),
    'a thin row inside the backed-up bucket is invisible — thin evidence must not look\n' +
    '    like a dense still-in-force record just because it agreed');
  ok(/pdxwa-row-thin/.test(thin) && /Thin evidence/.test(thin),
    'the top rows do not mark a single-item record as thin');

  // One issue is not a distribution. Below the floor the strip is the percentage again.
  ok(!strip(withRows([row('a', 'consistent')])),
    'the strip renders for a single issue — one chip under a percentage says nothing new');
}

// ─────────────────────────────────────────────────────────────────────────────
if (failures.length) {
  console.error(`\n✗ word action: ${failures.length} failed, ${passed} passed\n`);
  failures.forEach((f, i) => console.error(`  ${i + 1}. ${f}\n`));
  process.exit(1);
}
console.log(`✓ word action: all ${passed} assertions passed`);
