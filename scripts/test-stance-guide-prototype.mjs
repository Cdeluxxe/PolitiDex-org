#!/usr/bin/env node
// scripts/test-stance-guide-prototype.mjs
// Guards the conversational stance guide prototype:
//   · loads /shell-chrome.css and the canonical PDXIssueColors + issue vocabulary
//   · topic walk follows canonical branch order (never alphabetical)
//   · every topic key is canonical (db/issue-keys.json + db/issue-core-categories.json)
//   · HARD SUNLIGHT RULE: nothing is saved before an explicit Confirm click
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
let pass = 0, fail = 0;
function ok(cond, msg) { if (cond) { pass++; console.log('  ✓ ' + msg); } else { fail++; console.log('  ✗ ' + msg); } }

const html = read('stance-guide.html');
const js = read('stance-guide.js');
const spike = read('docs/conversational-stance-guide-spike.md');

console.log('── Page wiring');
ok(/<link[^>]+href="\/shell-chrome\.css"/.test(html), 'stance-guide.html links /shell-chrome.css');
ok(/src="\/issue-colors\.js"/.test(html), 'loads canonical issue-colors.js (PDXIssueColors)');
ok(/src="\/issue-map\.js"/.test(html), 'loads issue-map.js (CORE_NATIONAL_ISSUES + coreIssueForKey)');
ok(/src="\/stance-guide\.js"/.test(html), 'loads stance-guide.js');
ok(!/<\\\/script>/.test(html), 'script closing tags are not escaped');
ok(html.includes('class="pdx-sh-bar"'), 'wears the shared shell top bar');
ok(html.includes('Transparency Ledger') && html.includes('id="sg-export"') && html.includes('id="sg-reset"'), 'ledger with Export JSON and Reset');
ok(js.includes('PDXIssueColors.getIssueColor'), 'pills come from PDXIssueColors.getIssueColor');
ok(js.includes('/i/'), 'evidence card links to /i/<key>');
ok(js.includes('Hey, you got an issue with someone? Let\'s talk about it.'), "Colt's opening hook is wired in");
ok(!/fetch\(|XMLHttpRequest|WebSocket/.test(js), 'zero network calls (zero API cost)');
ok(!/pdx_my_stances_v1['"]\s*\)?\s*;?\s*$/m.test(js) && !/setItem\(\s*['"]pdx_my_stances_v1/.test(js), 'does not write the profile stance store');

console.log('── Sunlight copy');
for (const s of ['Confirm Your Stance (Nothing Saved Until You Click)', 'Confirm &amp; Save', 'Flip / Adjust', 'Edit Words', 'Skip']) {
  ok(js.includes(s), 'confirmation card has "' + s.replace('&amp;', '&') + '"');
}

console.log('── Spike doc covers the 4 deliverables');
for (const s of ['Game Map', 'Technical approach', 'Cost estimate', 'fully implemented', 'Hey, you got an issue with someone?', 'Sunlight']) {
  ok(spike.toLowerCase().includes(s.toLowerCase()), 'spike mentions "' + s + '"');
}

// ── Load the real vocabulary + colors + prototype engine in a sandbox ──
const ctx = { console, setTimeout, clearTimeout };
ctx.window = ctx; ctx.globalThis = ctx;
ctx.document = { addEventListener() {}, getElementById() { return null; }, querySelector() { return null; }, createElement() { return { style: {} }; }, head: { appendChild() {} }, documentElement: { style: { setProperty() {} } } };
vm.createContext(ctx);
vm.runInContext(read('issue-map.js'), ctx);
vm.runInContext(read('issue-colors.js'), ctx);
vm.runInContext(js, ctx);
const G = ctx.PDXStanceGuide;

console.log('── Canonical topics, colors, order');
const keys = JSON.parse(read('db/issue-keys.json')).keys;
const catOf = JSON.parse(read('db/issue-core-categories.json')).categoryOf;
const coreOrder = ctx.CORE_NATIONAL_ISSUES.map((c) => c.key);
const topics = G.orderedTopics();
ok(topics.length >= 10, 'at least 10 topics in the walk (' + topics.length + ')');
ok(topics.filter((t) => t.starter).length >= 8 && topics.filter((t) => t.starter).length <= 10, 'starter walk is 8–10 topics');
ok(topics.every((t) => keys.includes(t.key)), 'every topic key is a canonical issue key');
ok(topics.every((t) => catOf[t.key]), 'every topic key has a canonical core branch');
const branches = topics.map((t) => coreOrder.indexOf(catOf[t.key]));
ok(branches.every((b, i) => i === 0 || b >= branches[i - 1]), 'topic walk follows canonical branch order: ' + topics.map((t) => catOf[t.key]).join(' → '));
ok(new Set(topics.filter((t) => t.starter).map((t) => catOf[t.key])).size >= 8, 'starter walk spans at least 8 canonical branches');
const fallback = ctx.PDXIssueColors.FALLBACK;
ok(topics.every((t) => { const c = ctx.PDXIssueColors.getIssueColor(t.key); return c && c.color && (!fallback || c.color !== fallback.color || c.mapped); }), 'every topic resolves to a real PDXIssueColors branch color');
ok(topics.every((t) => ctx.PDXIssueColors.getIssueColor(t.key).key === catOf[t.key]), 'topic colors match their canonical core branch');

console.log('── HARD SUNLIGHT RULE: no save before explicit confirm');
function memStore() { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; }
const store = memStore();
const e = G.createEngine({ storage: store, now: () => '2026-12-19T20:00:00.000Z' });
ok(e.state.phase === 'landing', 'starts on landing');
e.startTopics();
ok(e.state.phase === 'ask', 'topic walk starts asking');
ok(e.confirm() === null && e.state.ledger.length === 0, 'confirm() outside the confirmation card saves nothing');

const typed = 'I support lowering costs, groceries are way too expensive';
const d = e.reply(typed);
ok(d && d.proposed === 'support', 'typed reply yields a draft suggestion (support)');
ok(e.state.phase === 'confirm', 'reply opens the confirmation card');
ok(e.state.ledger.length === 0 && store.getItem(G.LEDGER_KEY) === null, 'reply alone saves NOTHING');
ok(d.words === typed, "draft keeps the user's exact words");

e.adjust();
ok(e.state.ledger.length === 0, 'Flip / Adjust saves nothing');
e.adjust('support');
e.editWords('I support lowering costs');
ok(e.state.ledger.length === 0 && store.getItem(G.LEDGER_KEY) === null, 'Edit Words saves nothing');

const saved = e.confirm();
ok(saved && e.state.ledger.length === 1, 'explicit Confirm & Save writes exactly one stance');
ok(saved.words === 'I support lowering costs' && saved.direction === 'support', 'saved stance keeps the confirmed words and direction');
ok(saved.confirmedBy === 'explicit_user_click' && !!saved.confirmedAt, 'saved stance records explicit confirmation + timestamp');
ok(JSON.parse(store.getItem(G.LEDGER_KEY)).length === 1, 'confirmed stance persisted to the ledger store');
ok(e.state.phase === 'payoff', 'first confirmed stance shows the payoff');
e.continueAfterPayoff();

// chip reply → draft only
const before = e.state.ledger.length;
e.reply('I oppose this', 'oppose');
ok(e.state.ledger.length === before, 'chip reply saves nothing before confirm');
e.skip();
ok(e.state.ledger.length === before, 'Skip saves nothing');

// unclear reply → no guessed direction, cannot confirm until user picks
e.reply('Honestly it is a tough one for my town');
ok(e.state.draft.proposed === null, 'unclear reply proposes no direction (never guesses)');
ok(e.confirm() === null && e.state.ledger.length === before, 'cannot confirm without a chosen direction');
e.adjust('mixed');
ok(e.state.ledger.length === before, 'choosing a direction on the card still saves nothing');
e.confirm();
ok(e.state.ledger.length === before + 1 && e.state.ledger[e.state.ledger.length - 1].direction === 'mixed', 'explicit confirm after choosing saves it');

// person branch never becomes a stance
const e2 = G.createEngine({ storage: memStore() });
e2.startPerson();
e2.submitPerson('Congress trading stocks is corrupt, they should be banned');
ok(e2.state.ledger.length === 0 && e2.state.draft === null, 'naming a frustration never creates or saves a stance');
ok(e2.currentKey() === 'stock_trading_ban', 'frustration text only picks the opening topic');

// parser nuance
ok(G.parseReply("I don't support that").direction === 'oppose', 'negated support reads as oppose (suggestion only)');
ok(G.parseReply('it depends').direction === 'mixed', '"it depends" reads as mixed');

// export + reset
const ex = JSON.parse(e.exportJSON());
ok(Array.isArray(ex.stances) && ex.stances.length === e.state.ledger.length, 'Export JSON contains confirmed stances');
e.reset();
ok(e.state.ledger.length === 0 && e.state.phase === 'landing', 'Reset clears the ledger');

// single write path
const writes = (js.match(/state\.ledger\s*=\s*state\.ledger\.filter/g) || []).length;
ok(writes === 1, 'ledger has exactly one append path (confirm)');

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
