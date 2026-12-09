// The "What's next" loop (pdx-loop.js): the record → the reforms → your rep,
// on topic, bill and profile pages, plus the room links on their bars.
// node scripts/test-loop-strip.mjs
import fs from 'node:fs';
import vm from 'node:vm';
const R = new URL('..', import.meta.url).pathname;
const read = f => fs.readFileSync(R + f, 'utf8');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.error('  ✗ ' + m); } };

// 1 · the shared reform list matches the inline copy the homepage still carries
const inlineOf = src => { const m = src.match(/var MANDATE_ITEMS = \[[\s\S]*?\n    \];/); return m ? m[0] : ''; };
const shared = inlineOf(read('mandate-items.js'));
ok(shared.length > 100, 'mandate-items.js carries the reform list');
for (const f of ['index.html', 'align.html', 'tracker.html']) {
  ok(inlineOf(read(f)) === shared, `${f}'s inline MANDATE_ITEMS matches mandate-items.js (no drift)`);
}

// 2 · every reform anchor exists on /mandate
const ctx = { window: {}, document: { readyState: 'complete', querySelector: () => null, addEventListener() {} } };
ctx.window.document = ctx.document; vm.createContext(ctx);
vm.runInContext(read('mandate-items.js'), ctx);
const items = ctx.window.PDX_MANDATE_ITEMS;
const mandate = read('mandate.html');
for (const m of items) {
  ok(mandate.includes('id="reform-' + m.agendaId.replace(/^agenda-/, '') + '"'), `/mandate has a card for ${m.agendaId}`);
}

// 3 · the strip: three steps, in order, plain words, real links
vm.runInContext(read('pdx-loop.js'), ctx);
const L = ctx.window.PDXLoop;
ok(!!L && typeof L.stripHtml === 'function', 'PDXLoop.stripHtml is exported');
const r = L.reformsForKeys(['term_limits']);
ok(r.length === 1 && r[0].id === 'agenda-termlimits', 'a topic maps to its reform');
ok(L.reformHref('agenda-termlimits') === '/mandate#reform-termlimits', 'a reform links to its card');
const h = L.stripHtml({ kind: 'issue', reforms: r, rooms: true });
const steps = [...h.matchAll(/<h3 class="pdx-loop-h">([^<]+)<\/h3>/g)].map(x => x[1]);
ok(steps.join(' | ') === 'See the record | See proposed reforms | Contact your rep', 'three steps in loop order: ' + steps.join(' | '));
ok(h.includes('href="/mandate#reform-termlimits"'), 'step 2 links the matching reform');
ok(h.includes('href="/mandate"'), 'step 2 always links all reforms');
ok(h.includes('href="/reps"'), 'step 3 links /reps');
ok((h.match(/class="pdx-loop-room"/g) || []).length === 6, 'the room links ride along when the bar is covered');
const none = L.stripHtml({ kind: 'bill', reforms: [] });
ok(none.includes('Browse the reforms') && !none.includes('pdx-loop-room'), 'no match → browse all reforms; no rooms on a bill');
const w = L.stripHtml({ kind: 'person', reforms: [], contact: { pid: 'lee', name: 'Mike Lee' } });
ok(/data-pdx-contact-rep="lee"[^>]*>✉️ Write to Mike Lee</.test(w), 'a sitting official gets a Write to button that opens the composer');
for (const bad of [/bipartisan/i, /utah-first/i, /equity/i, /republican|democrat/i]) {
  ok(!bad.test(h + w + none + read('pdx-loop.js')), `no ${bad} in the strip`);
}

// 4 · wired on the pages
for (const f of ['issue.html', 'person.html', 'bill.html']) {
  const s = read(f);
  ok(s.includes('src="/mandate-items.js"') && s.includes('src="/pdx-loop.js"'), `${f} loads the strip`);
}
const p = read('person.html');
ok(p.includes('src="/ballot-actions.js"') && /name="pdx-act-panel" content="off"/.test(p), 'profiles load the composer with no panel');
ok(/meta\[name="pdx-act-panel"\]\[content="off"\]/.test(read('ballot-actions.js')), 'ballot-actions.js honours the panel opt-out');

// 5 · the room links on the topic, profile, bill and ballot bars
for (const f of ['issue.html', 'person.html', 'bill.html', 'ballot.html']) {
  const s = read(f);
  const nav = (s.match(/<nav class="pdx-loop-nav"[\s\S]*?<\/nav>/) || [''])[0];
  const hrefs = [...nav.matchAll(/href="([^"]+)"/g)].map(x => x[1]).join(' ');
  ok(hrefs === '/reps /#say-vs-do /ballot /mandate /voice /money', `${f} bar carries the six rooms (${hrefs})`);
  ok(s.includes('href="/pdx-loop.css"'), `${f} links pdx-loop.css`);
}

if (fail) { console.error(`✗ loop strip: ${fail} of ${pass + fail} assertions failed`); process.exit(1); }
console.log(`✓ loop strip: all ${pass} assertions passed`);
