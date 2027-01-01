#!/usr/bin/env node
// test-ugc-safety.mjs — the content filter and member blocking that back
// Google Play's user-generated-content rules.
//
//   1. FILTER. Threats, slurs and doxxing are rejected with the plain message;
//      ordinary profanity is masked, including leetspeak, stretched and spaced
//      evasions; ordinary and political words are left alone (Scunthorpe).
//   2. EVERY POSTING ENDPOINT uses the shared filter.
//   3. BLOCKING. The blocks API, the table migration, hiding blocked authors on
//      every read, and refusing replies to someone who blocked you.
//   4. REPORT wording and the two new report reasons are on the clients.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { checkContent, filterFields, REJECT_MESSAGE } from '../netlify/lib/content-filter.mjs';
import { dropBlockedTree, hidesSeatHash, hidesUid } from '../netlify/lib/user-blocks-core.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let passed = 0;
const failures = [];
const ok = (cond, msg) => { if (cond) passed++; else failures.push(msg); };

// 1. Filter behaviour
const rejects = {
  'I will kill you': 'threat',
  "I'm going to shoot you": 'threat',
  'kill yourself': 'threat',
  'you should die': 'threat',
  'I am going to kill him': 'threat',
  'n1gger': 'hate',
  'f a g g o t': 'hate',
  'white power': 'hate',
  'call me at 801-555-0142': 'doxxing',
  'email me bob@example.com': 'doxxing',
  'his SSN is 123-45-6789': 'doxxing',
  'he lives at 42 Oak Lane': 'doxxing',
};
for (const [text, reason] of Object.entries(rejects)) {
  const r = checkContent(text);
  ok(!r.ok && r.action === 'reject' && r.reason === reason, 'should reject (' + reason + '): ' + text + ' got ' + JSON.stringify(r));
}
const masks = {
  'this is shit': 'this is s***',
  'sh1t happens': 's*** happens',
  's h i t': 's******',
  'f.u.c.k this': 'f****** this',
  'fuuuuck': 'f******',
  'f*ck': 'f***',
  '$hit': '$***',
  'What a dumbass proposal': 'What a d****** proposal',
};
for (const [text, want] of Object.entries(masks)) {
  const r = checkContent(text);
  ok(r.ok && r.action === 'mask' && r.text === want, 'should mask: ' + text + ' got ' + JSON.stringify(r.text));
}
const allowed = [
  'Scunthorpe', 'Essex county', 'class act', 'assassin', 'the assassination of JFK',
  'Dick Durbin voted', 'cocktail', 'shiitake', 'kill the bill', 'bass', 'pass the bill',
  'assess the budget', 'H.R. 1 passed 220-215 in 2025', 'Senate vote 51-50', 'The 119th Congress',
  'The budget is 1000000000 dollars', 'kill them with kindness',
  'They threatened to kill him, according to the indictment', 'we should shoot down this amendment',
  'Democrats and Republicans both failed', 'Trump and Biden', 'butter', 'raccoon', 'Pakistan',
];
for (const text of allowed) {
  const r = checkContent(text);
  ok(r.ok && r.action === 'allow' && r.text === text, 'should allow unchanged: ' + text + ' got ' + JSON.stringify(r));
}
ok(REJECT_MESSAGE === "Keep it civil: posts can't include threats, slurs, or personal info.", 'reject message text');
const ff = filterFields({ title: 'A shit title', body: 'fine' });
ok(ff.ok && ff.fields.title === 'A s*** title' && ff.masked, 'filterFields masks each field');
ok(!filterFields({ title: 'ok', body: 'I will kill you' }).ok, 'filterFields rejects if any field is rejected');

// Client mirror agrees with the server on every sample above.
const ctx = { window: {}, document: { readyState: 'loading', addEventListener() {}, getElementById() { return null; } }, location: { pathname: '/' }, setTimeout };
ctx.window.document = ctx.document;
vm.createContext(ctx);
vm.runInContext(read('ugc-safety.js'), ctx);
const mirror = ctx.window.PDXUgcSafety && ctx.window.PDXUgcSafety.checkText;
ok(typeof mirror === 'function', 'client mirror exposes checkText');
if (mirror) {
  for (const text of [...Object.keys(rejects), ...Object.keys(masks), ...allowed]) {
    const s = checkContent(text);
    const want = !s.ok ? 'reject' : s.action;
    ok(mirror(text) === want, 'client mirror disagrees on: ' + text + ' server=' + want + ' client=' + mirror(text));
  }
}

// 2. Every posting endpoint uses the shared filter
for (const f of ['netlify/functions/community.mts', 'netlify/functions/forum.mts', 'netlify/functions/threads.mts',
  'netlify/functions/district-room.mts', 'netlify/functions/district-voice.mts', 'netlify/functions/mandate-proposals.mts',
  'netlify/lib/district-board-voice-core.mjs', 'netlify/lib/sunlight-voice-core.mjs']) {
  ok(read(f).includes('content-filter.mjs'), f + ' uses the shared content filter');
}

// 3. Blocking
const blocks = read('netlify/functions/blocks.mts');
ok(blocks.includes('"/api/blocks"') && blocks.includes('DELETE'), 'blocks API serves list, block and unblock');
ok(fs.existsSync(path.join(ROOT, 'netlify/database/migrations/20270101001210_pdx_user_blocks.sql')), 'blocks migration exists');
ok(read('db/schema.ts').includes('pdxUserBlocks'), 'schema declares pdx_user_blocks');
for (const f of ['netlify/functions/community.mts', 'netlify/functions/forum.mts', 'netlify/functions/threads.mts',
  'netlify/functions/district-room.mts', 'netlify/functions/district-voice.mts',
  'netlify/functions/district-board-voice.mts', 'netlify/functions/sunlight-voice.mts']) {
  ok(read(f).includes('user-blocks.mjs'), f + ' hides blocked authors');
}
for (const f of ['netlify/functions/community.mts', 'netlify/functions/forum.mts', 'netlify/functions/threads.mts']) {
  ok(read(f).includes('authorBlocksViewer'), f + ' refuses replies to a member who blocked you');
}
const tree = dropBlockedTree(
  [{ id: 1, parentId: null, a: 'x' }, { id: 2, parentId: 1, a: 'y' }, { id: 3, parentId: 2, a: 'z' }, { id: 4, parentId: null, a: 'y' }],
  (r) => r.a === 'x');
ok(tree.map((r) => r.id).join(',') === '4', 'blocked comment hides its nested replies, got ' + tree.map((r) => r.id));
ok(hidesUid({ uids: new Set(['u1']) }, 'u1') && !hidesUid({ uids: new Set(['u1']) }, 'u2'), 'hidesUid');
ok(hidesSeatHash({ seatHashes: new Set(['ut-sd-3|abc']) }, 'ut-sd-3', 'abc'), 'hidesSeatHash');

// 4. Report wording and reasons
ok(read('community-exchange.js').includes('🚩 Report') && !read('community-exchange.js').includes('>🚩 Flag<'), 'community flag reads Report');
ok(!/>🚩 Flag</.test(read('community-forum.js')), 'forum flag reads Report');
ok(read('like-dislike.js').includes("')\">Report</button>"), 'item comment flag reads Report');
for (const f of ['netlify/functions/community.mts', 'netlify/functions/forum.mts', 'netlify/functions/threads.mts']) {
  const s = read(f);
  ok(s.includes('"harassment_or_threat"') && s.includes('"hate_speech"'), f + ' accepts the new report reasons');
}
for (const f of ['community-exchange.js', 'community-forum.js', 'like-dislike.js']) {
  ok(read(f).includes('harassment_or_threat') && read(f).includes('hate_speech'), f + ' offers the new report reasons');
}
ok(read('firebase-boot.js').includes('/ugc-safety.js'), 'firebase-boot loads the safety script');
for (const f of ['community-exchange.js', 'community-forum.js', 'like-dislike.js', 'district-room.js', 'district-composer.js', 'district-voice.js', 'usa-voice.js', 'sunlight-voice.js']) {
  ok(read(f).includes('data-ugc-kind'), f + ' marks content so Block can target it');
}

if (failures.length) {
  console.error('✗ ugc-safety: ' + failures.length + ' failure(s)');
  for (const f of failures) console.error('  - ' + f);
  process.exit(1);
}
console.log('✓ ugc-safety: ' + passed + ' checks passed');
