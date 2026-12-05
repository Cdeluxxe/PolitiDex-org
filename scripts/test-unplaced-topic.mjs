#!/usr/bin/env node
// test-unplaced-topic.mjs — the log-only "no good key" check (netlify/lib/unplaced-topic.mjs).
//   1. What it flags and what it leaves alone (own-voice position, no key's words, a real topic).
//   2. PROOF IT CHANGES NOTHING: on a corpus of stored profile text, a video transcript and
//      first-person pages, the scorer's candidates are exactly scoreAllTopics()'s, the page is
//      never mutated, and the only code that names "unplaced" is the check, its one log call and
//      the admin log folder (never the scorer rules, the Locker, a stance store or promotion).
//   Cross-tree before/after (what the PR description reports):
//     node scripts/test-unplaced-topic.mjs --dump > after.txt
//     SCORER_ROOT=/path/to/origin-main-checkout node scripts/test-unplaced-topic.mjs --dump > before.txt
//     diff before.txt after.txt     # empty = the scorer's output is identical on every page
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const here = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const root = process.env.SCORER_ROOT ? path.resolve(process.env.SCORER_ROOT) : here;
const DUMP = process.argv.includes('--dump');
const S = await import(pathToFileURL(path.join(root, 'netlify/lib/stance-score-core.mjs')).href);
const U = DUMP && process.env.SCORER_ROOT ? null : await import(pathToFileURL(path.join(here, 'netlify/lib/unplaced-topic.mjs')).href);

let failures = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; if (!DUMP) console.log('  ✓', name); } catch (e) { failures++; console.error('  ✗', name, '\n    ', e.message); } };
const deepFreeze = (o) => { Object.values(o).forEach((v) => v && typeof v === 'object' && deepFreeze(v)); return Object.freeze(o); };
const sha = (x) => createHash('sha256').update(typeof x === 'string' ? x : JSON.stringify(x)).digest('hex').slice(0, 16);

// ── the corpus ────────────────────────────────────────────────────────────────
const loadChunk = (f) => {
  const txt = readFileSync(path.join(here, f), 'utf8');
  const i = txt.indexOf('var d = ') + 8;
  let depth = 0, j = i, inS = false, esc = false;
  for (; j < txt.length; j++) {
    const c = txt[j];
    if (inS) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inS = false; continue; }
    if (c === '"') inS = true; else if (c === '{') depth++; else if (c === '}' && !--depth) { j++; break; }
  }
  return JSON.parse(txt.slice(i, j));
};
const CORPUS_N = Number(process.env.CORPUS_N) || 400;
const pages = [];
{
  const all = { ...loadChunk('politician-stances-core.js'), ...loadChunk('politician-stances-ext.js') };
  const ids = Object.keys(all).sort();
  const step = Math.max(1, Math.floor(ids.length / CORPUS_N));
  for (let k = 0; k < ids.length && pages.length < CORPUS_N; k += step) {
    const id = ids[k], st = all[id] || [];
    if (!st.length) continue;
    pages.push({ url: `https://example.gov/profile/${id}`, fetched_at: '2026-11-01T00:00:00.000Z', source_type: 'official page', politician_id: id,
      topic: S.hasRulesFor(st[0].issueKey) ? st[0].issueKey : 'cost_living', http_status: 200, content_type: 'text/html',
      body: `<h1>${id}</h1>` + st.map((s) => `<p>${s.text || ''}</p><p>${s.evidence || ''}</p>`).join('\n') });
  }
}
{
  const v = JSON.parse(readFileSync(path.join(here, 'scripts/fixtures/video-G1xkgCCvPvY-transcript.json'), 'utf8'));
  pages.push({ url: 'https://www.youtube.com/watch?v=G1xkgCCvPvY', fetched_at: '2026-11-01T00:00:00.000Z', source_type: 'video', politician_id: 'adelita_grijalva', topic: 'cost_living', body: v.segments.map((s) => s.text).join(' ') });
}
const FIRST_PERSON = [
  'I will fight to lower grocery costs and cut taxes for working families. I oppose any cut to Medicaid. I support secure borders.',
  'I strongly oppose daylight saving time. We should stop changing the clocks twice a year. I will keep fighting to end daylight saving time in Utah.',
  'I introduced legislation to protect the monarch butterfly. I support the Clean Air Act. We believe in lower taxes for families.',
  'I support raising the minimum wage. I oppose cutting Social Security. I will protect public lands.',
];
FIRST_PERSON.forEach((body, i) => pages.push({ url: `https://example.gov/fp/${i}`, fetched_at: '2026-11-01T00:00:00.000Z', source_type: 'official page', politician_id: `fp_${i}`, topic: 'cost_living', body }));

const run = (raw) => { const lines = []; const returned = S.logCandidateStances(raw, { log: (l) => lines.push(l) }); return { returned, lines }; };

if (DUMP) {
  // One digest line per page: the scorer's returned candidates + every log line that is not an "unplaced" line.
  for (const raw of pages) {
    const { returned, lines } = run(raw);
    console.log(`${raw.url} ${sha(returned)} ${sha(lines.filter((l) => !l.startsWith('stance-score: unplaced ')))} lines=${lines.filter((l) => !l.startsWith('stance-score: unplaced ')).length}`);
  }
  process.exit(0);
}

// ── 1. what it flags ──────────────────────────────────────────────────────────
const flagged = (body, topic = 'cost_living') => { const lines = []; S.logCandidateStances({ url: 'https://x.gov/p', fetched_at: '2026-11-01T00:00:00.000Z', source_type: 'official page', politician_id: 'p', topic, body }, { log: (l) => lines.push(l) });
  return lines.filter((l) => l.startsWith('stance-score: unplaced ')).map((l) => JSON.parse(l.slice('stance-score: unplaced '.length))); };

await t('objectOf reads the noun phrase after an own-voice position verb, and skips bill names and generic objects', () => {
  const o = (s) => U.objectOf(s);
  assert.deepEqual(o('I strongly oppose daylight saving time.').tokens, ['daylight', 'saving']);
  assert.deepEqual(o('We will fight to end the penny.').tokens, ['penny']);
  assert.deepEqual(o('I introduced legislation to protect the monarch butterfly.').tokens, ['monarch', 'butterfly']);
  assert.deepEqual(o('We oppose ranked-choice voting in our elections.').tokens, ['ranked-choice', 'voting']);
  assert.equal(o('I support the Clean Air Act.'), null, 'a bill name is not a topic');
  assert.equal(o('I support this.'), null);
  assert.equal(o('I support our families.'), null, 'a generic object is not a topic');
  assert.equal(o('The senator supports daylight saving time.'), null, 'third person is not their own position');
});

await t('a topic no key covers is flagged with a suggested key, family and the page it came from', () => {
  const f = flagged(FIRST_PERSON[1]);
  assert.equal(f.length, 1);
  assert.deepEqual([f[0].suggested_key, f[0].sentences, f[0].politician_id, f[0].url, f[0].page_topic], ['daylight_saving', 2, 'p', 'https://x.gov/p', 'cost_living']);
  assert.equal(f[0].family, 'economy_cost_of_living');
  assert.equal(f[0].family_basis, 'page_topic', 'no close key, so the family is the page topic: a weaker guess, labelled as such');
  assert.equal(f[0].parent, null);
});

await t('a clear nearest key gives the family and a parent', () => {
  const f = flagged('I support rural broadband expansion for ranchers. We will keep working on rural broadband expansion in every county.', 'cost_living');
  // broadband is already a key, so this page is placed, not new:
  assert.deepEqual(f, [], 'a sentence a key already covers is never "unplaced"');
  const near = U.nearestKey(['public', 'land', 'preserv'], { lands_preserve: { label: 'Protect Public Lands', pos: 'Protect public lands & wild places for future generations', terms: 'public lands?' }, water: { label: 'Water', pos: 'Conserve water', terms: 'water' } });
  assert.deepEqual([near.key, near.overlap >= 2], ['lands_preserve', true]);
});

await t('what it leaves alone: placed topics, one weak sentence, questions, third person, bill names', () => {
  assert.deepEqual(flagged(FIRST_PERSON[0]), [], 'cost, taxes, Medicaid, borders are all keys');
  assert.deepEqual(flagged('I oppose the penny.'), [], 'one sentence with a feeling verb is not enough');
  assert.equal(flagged('I introduced legislation to protect the monarch butterfly.').length, 1, 'one sentence with a strong act (introduced) is');
  assert.deepEqual(flagged('Why do I oppose daylight saving time? I oppose daylight saving time?'), [], 'questions are skipped');
  assert.deepEqual(flagged('Senator Smith supports daylight saving time. Senator Smith opposes daylight saving time reform.'), []);
  assert.deepEqual(flagged('I support the Clean Air Act. We support the Safe Roads Bill.'), []);
});


await t('junk quote leftovers are rejected, and real policy topics still pass', () => {
  const junk = [
    { suggested_key: 'donald_trump', sample: 'I have voted for Donald Trump all three times' },
    { suggested_key: 'discharging', sample: 'I voted against discharging S.' },
    { suggested_key: 'better_uphold', sample: "That's why I introduced a bill to better uphold free and fair elections" },
    { suggested_key: 'clean_version', sample: 'Today, with my colleague Curt Clawson from the state of Florida and others, we have introduced the clean version, with no riders, of the Senate plan' },
    { suggested_key: 'piece_aviation_impacted', sample: 'I have also introduced several pieces of legislation to support aviation impacted communities' },
    { suggested_key: 'sharice_david_ho_chunk', sample: 'This bill, which I introduced with Representative Sharice Davids of the Ho-Chunk Nation, will establish a commission' },
    { suggested_key: 'strengthen_education_system', sample: 'I have introduced several pieces of legislation to strengthen our education system:' },
  ];
  for (const row of junk) {
    assert.equal(U.isPlausibleNewKey(row), false, `should reject ${row.suggested_key}`);
    assert.equal(U.shouldProposeNewKey(row), false, `should not propose ${row.suggested_key}`);
  }
  assert.equal(U.isPlausibleNewKey({ suggested_key: 'right_to_repair', sample: 'I support the right to repair so people can fix their own devices' }), true);
  assert.equal(U.isPlausibleNewKey({ suggested_key: 'ai_jobs', sample: 'I support rules so AI and jobs stay in balance for workers' }), true);
  assert.equal(U.isPlausibleNewKey({ suggested_key: 'daylight_saving', sample: 'I strongly oppose daylight saving time.' }), true);
  assert.equal(U.isPlausibleNewKey({ suggested_key: 'monarch_butterfly', sample: 'I introduced legislation to protect the monarch butterfly.' }), true);
  assert.equal(U.fitsExistingKey('better uphold free and fair elections'), 'election_integrity');
  assert.equal(U.fitsExistingKey('strengthen our education system'), 'public_schools');
  assert.equal(U.fitsExistingKey('support aviation impacted communities'), 'infrastructure');
});

await t('detectUnplaced does not log the junk quote leftovers as new keys', () => {
  const pages = [
    'I have voted for Donald Trump all three times in 2016, 2020, and 2024.',
    'I voted against discharging S. 1234 on the floor last week.',
    "That's why I introduced a bill to better uphold free and fair elections because every American should be able to vote.",
    'Today we have introduced the clean version, with no riders, of the Senate plan for the border.',
    'I have also introduced several pieces of legislation to support aviation impacted communities near the airport.',
    'This bill, which I introduced with Representative Sharice Davids of the Ho-Chunk Nation, will establish a commission to formally investigate.',
    'I have introduced several pieces of legislation to strengthen our education system in every district.',
  ];
  for (const body of pages) {
    const f = flagged(body);
    const keys = f.map((x) => x.suggested_key);
    assert.ok(!keys.some((k) => /trump|discharging|uphold|clean_version|piece_aviation|sharice|strengthen_education/.test(k)), `flagged junk on: ${body}\n${JSON.stringify(keys)}`);
  }
  assert.equal(flagged('I introduced legislation to protect the monarch butterfly.')[0]?.suggested_key, 'monarch_butterfly');
  assert.equal(flagged(FIRST_PERSON[1])[0]?.suggested_key, 'daylight_saving');
});

await t('at most 2 suggestions per page, most repeated first', () => {
  const body = 'I oppose daylight saving time. I oppose daylight saving time clocks. I support ranked-choice voting. We support ranked-choice voting reform. I back bat conservation. We oppose penny production. We oppose penny production costs. I oppose penny production.';
  const f = flagged(body);
  assert.ok(f.length <= U.MAX_PER_PAGE);
  assert.ok(f.every((x, i) => !i || f[i - 1].sentences >= x.sentences));
});

// ── 2. proof it changes nothing ───────────────────────────────────────────────
await t(`the scorer's returned candidates are exactly scoreAllTopics()'s on all ${pages.length} corpus pages, and no page is mutated`, () => {
  let withUnplaced = 0, candidates = 0;
  for (const raw of pages) {
    const frozen = deepFreeze(structuredClone(raw)); // a mutation would throw in strict mode
    const before = JSON.stringify(frozen);
    const { returned, lines } = run(frozen);
    const ref = S.scoreAllTopics(frozen);
    assert.deepEqual(JSON.parse(JSON.stringify(returned)), JSON.parse(JSON.stringify(ref)), `candidates differ on ${raw.url}`);
    assert.equal(JSON.stringify(frozen), before, `page mutated: ${raw.url}`);
    if (lines.some((l) => l.startsWith('stance-score: unplaced '))) withUnplaced++;
    candidates += returned.length;
  }
  assert.ok(candidates > 100, `the corpus must exercise the scorer (${candidates} candidates)`);
  assert.ok(withUnplaced >= 1, 'and the check must fire at least once so the comparison is meaningful');
});

await t('the check cannot throw into the scorer: a broken page or vocabulary returns nothing', () => {
  assert.deepEqual(S.logUnplaced(null), []);
  assert.deepEqual(S.logUnplaced({ body: 42 }), []);
  assert.deepEqual(U.detectUnplaced({}, { sentences: [null, undefined, 5] }), [], 'odd sentences are skipped');
});

await t('a log function that throws does not change what the scorer returns', () => {
  const raw = pages[0];
  const quiet = S.logCandidateStances(raw, { log() {} });
  let n = 0;
  const loud = S.logCandidateStances(raw, { log(l) { if (String(l).startsWith('stance-score: unplaced ')) { n++; throw new Error('log sink down'); } } });
  assert.deepEqual(JSON.parse(JSON.stringify(loud)), JSON.parse(JSON.stringify(quiet)));
});

await t('only the check, its one log call and the admin log folder mention "unplaced": nothing in the scorer rules, Locker, stance stores or promotion', () => {
  const dirs = ['netlify/lib', 'netlify/functions'];
  const hits = [];
  for (const d of dirs) for (const f of readdirSync(path.join(here, d))) {
    if (!/\.(mjs|mts|ts|js)$/.test(f)) continue;
    if (/unplaced/i.test(readFileSync(path.join(here, d, f), 'utf8'))) hits.push(`${d}/${f}`);
  }
  assert.deepEqual(hits.sort(), ['netlify/lib/raw-ingest-suggestions.mjs', 'netlify/lib/stance-score-core.mjs', 'netlify/lib/unplaced-topic.mjs']);
  const core = readFileSync(path.join(here, 'netlify/lib/stance-score-core.mjs'), 'utf8');
  const uses = core.split('\n').filter((l) => /unplaced|logUnplaced|detectUnplaced/i.test(l) && !/^\s*(\/\/|\*|\/\*)/.test(l));
  assert.ok(uses.every((l) => /import \{ detectUnplaced|logUnplaced\(raw, \{ log \}\);|export function logUnplaced|detectUnplaced\(raw|stance-score: unplaced|UNPLACED_MENTION_RES|const found = detectUnplaced|return found|for \(const u of found\)/.test(l)), `unexpected use in the scorer:\n${uses.join('\n')}`);
  const lib = readFileSync(path.join(here, 'netlify/lib/unplaced-topic.mjs'), 'utf8');
  const imports = [...lib.matchAll(/^import .* from "([^"]+)"/gm)].map((m) => m[1]);
  assert.deepEqual(imports, ['../../db/issue-core-categories.json'], 'the check imports only the static key → family table (no store, no scorer, no Locker)');
  const core2 = [...core.matchAll(/^import .* from "([^"]+)"/gm)].map((m) => m[1]);
  assert.ok(!core2.some((i) => /db\//.test(i)), 'the scorer itself still imports nothing from db/');
});

if (failures) { console.error(`${failures} failing`); process.exit(1); }
console.log(`✓ unplaced topic: ${passed} checks pass (${pages.length} corpus pages)`);
