#!/usr/bin/env node
// test-key-suggester-filter.mjs — the "New issue key" suggester's quality bar
// (netlify/lib/unplaced-topic.mjs). Junk pulled from speech text (dates, counts,
// process words, party words, filler, places, truncated "-ou" stems) is rejected;
// real policy ideas are kept and get a "likely fits under <family> / maybe same
// as <key>" hint. Suggestions only: nothing here adds a key or touches a score.
import assert from 'node:assert/strict';
import * as U from '../netlify/lib/unplaced-topic.mjs';
import * as sug from '../netlify/lib/raw-ingest-suggestions.mjs';
import { ISSUE_TOPIC_VOCAB } from '../netlify/lib/stance-topic-vocab.mjs';
import { PERSON_SURNAMES } from '../netlify/lib/stance-person-names.mjs';

let failures = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('  ✓', name); } catch (e) { failures++; console.error('  ✗', name, '\n    ', e.message); } };

const JUNK = ('back dialogue bipartisan number_bipartisan representative voted_numerou session assembly january second last_week overhaul together ' +
  'first_piece first_piece_together act_thirty_ago act_almost_ago act_stb_effici choice passed carried carried_link helped_pass helped_lead_passage ' +
  'co-sponsored introduction decision emphasize economy colorado confirmation nonpartisan extremely_partisan take_prompt hold_promise_yet ' +
  'after_listening_folk along_counterpart katko_aims_exactly package_seven_last legislative_since_coming numerou disastrou frivolou dangerou').split(' ');
const PLAUSIBLE = ('gun_control hiv_prevention birth_tourism_loophole sexual_assault_survivor continuing_resolution_fund biofuel_registration_epa ' +
  'eeoc_proposed_rule halt_hyper_consolidation federal_checkoff_program frivolous_slapp_lawsuit energy_grid ' +
  'daylight_saving monarch_butterfly right_to_repair ai_jobs').split(' ');

await t(`all ${JUNK.length} junk keys are rejected`, () => {
  for (const k of JUNK) {
    assert.equal(U.isPlausibleNewKey({ suggested_key: k }, { surnames: PERSON_SURNAMES }), false, `kept junk: ${k}`);
    assert.equal(U.shouldProposeNewKey({ suggested_key: k }, { surnames: PERSON_SURNAMES }), false, `proposed junk: ${k}`);
  }
});

await t(`all ${PLAUSIBLE.length} plausible keys are kept`, () => {
  for (const k of PLAUSIBLE) assert.equal(U.isPlausibleNewKey({ suggested_key: k }, { surnames: PERSON_SURNAMES }), true, `dropped: ${k}`);
});

await t('the plural fix keeps "-ous" words whole ("frivolous", not "frivolou")', () => {
  const o = U.objectOf('I oppose frivolous SLAPP lawsuits.');
  assert.deepEqual(o.tokens, ['frivolous', 'slapp', 'lawsuit']);
  assert.deepEqual(U.objectOf('We oppose dangerous chemicals.').tokens, ['dangerous', 'chemical']);
  const f = U.detectUnplaced({}, { sentences: ['I introduced a plan to end frivolous SLAPP lawsuits against reporters.'] });
  assert.ok(!f.some((x) => /ou(_|$)/.test(x.suggested_key)), JSON.stringify(f));
});

await t('surviving keys get a fold-in hint: family, and an existing key when the match is clear', () => {
  const fit = (k) => U.suggestFit({ suggested_key: k }, { vocab: ISSUE_TOPIC_VOCAB });
  assert.deepEqual(fit('gun_control'), { family: 'guns', maybe_key: 'gun_rights', basis: 'existing_key' });
  assert.equal(fit('hiv_prevention').family, 'healthcare');
  assert.equal(fit('birth_tourism_loophole').family, 'immigration_border');
  assert.equal(fit('sexual_assault_survivor').family, 'crime_safety');
  assert.equal(fit('energy_grid').family, 'climate_energy');
  assert.equal(fit('continuing_resolution_fund').family, 'spending_debt_waste');
  assert.equal(fit('monarch_butterfly'), null, 'no clear home → no guess');
  assert.deepEqual(U.suggestFit({ key: 'lake_shore', family: 'climate_energy', nearest_key: 'water' }, { vocab: {} }), { family: 'climate_energy', maybe_key: 'water', basis: 'logged' });
});

await t('the admin API view hides stored junk, adds the hint to a copy, and never rewrites the log', () => {
  const mk = (key) => ({ ts: '2026-12-11T10:00:00Z', type: 'key', details: { key, note: sug.UNPLACED_NOTE, count: 1, people: ['p'], people_count: 1, urls: ['https://x.gov/1'] } });
  const doc = { entries: [...JUNK.map(mk), mk('gun_control'), mk('energy_grid')], seen: {}, fails: {}, updated_at: '2026-12-11T10:00:00Z' };
  const before = JSON.stringify(doc);
  const vis = sug.visibleEntries(doc, { type: 'key', surnames: PERSON_SURNAMES, fitVocab: ISSUE_TOPIC_VOCAB });
  assert.deepEqual(vis.map((e) => e.details.key).sort(), ['energy_grid', 'gun_control']);
  assert.equal(vis.find((e) => e.details.key === 'gun_control').details.fit.family, 'guns');
  assert.equal(JSON.stringify(doc), before, 'stored doc untouched');
  assert.ok(!sug.visibleEntries(doc, { type: 'key' }).some((e) => e.details.fit), 'no hint without the vocabulary');
});

if (failures) { console.error(`${failures} failing`); process.exit(1); }
console.log(`✓ key suggester filter: ${passed} checks pass`);
