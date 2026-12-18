#!/usr/bin/env node
// Bill page "What's next": Mandate toggles, and attaching the reforms left on
// to a letter (manual and AI) or a post about that bill.
//
//   node scripts/test-bill-mandates-auto-attach.mjs
//
// Part A checks the wiring in the source. Part B drives the real pages in
// headless Chrome when one is installed (CHROME_PATH, google-chrome or
// chromium); with no Chrome it says so and passes on Part A alone.
// No database; network only to a local static server.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn, execSync } from 'node:child_process';

const R = new URL('..', import.meta.url).pathname;
const read = f => fs.readFileSync(R + f, 'utf8');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.error('  ✗ ' + m); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ── A · wiring ──────────────────────────────────────────────────────────────
const loop = read('pdx-loop.js'), ba = read('ballot-actions.js');
const dc = read('district-composer.js'), dv = read('district-voice.js');
ok(loop.includes("var ATTACH_KEY = 'pdx_bill_mandates'"), 'pdx-loop.js saves the bill-page toggles under pdx_bill_mandates');
ok(loop.includes('data-pdx-loop-mandate-toggle'), 'pdx-loop.js renders Mandate toggles on a bill page');
ok(loop.includes('sessionStorage'), 'pdx-loop.js uses sessionStorage (this tab only)');
for (const [f, src] of [['ballot-actions.js', ba], ['district-composer.js', dc], ['district-voice.js', dv]]) {
  ok(src.includes("'pdx_bill_mandates'"), f + ' reads the bill-page toggles');
  ok(src.includes('6 * 60 * 60 * 1000') || src.includes('BILL_MANDATES_MAX_AGE = 21600000;'), f + ' ignores a saved choice older than 6 hours');
}
ok(ba.includes('withBillMandates(d.body, c.billMandates'), 'an AI draft gets the bill and its toggled reforms added');
ok(ba.includes('withBillMandates(draftFor(rep, ref), bm)'), 'the manual template letter gets the bill and its toggled reforms added');
ok(read('pdx-loop.css').includes('.pdx-loop-mtog-btn[aria-pressed="false"]'), 'a reform turned off is styled as off');

// ── B · the real pages in headless Chrome ───────────────────────────────────
function chromePath() {
  const c = [process.env.CHROME_PATH, 'google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'].filter(Boolean);
  for (const x of c) {
    if (x.includes('/')) { if (fs.existsSync(x)) return x; continue; }
    try { return execSync('command -v ' + x, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch {}
  }
  return '';
}
const CHROME = chromePath();
if (!CHROME) {
  console.log('  (no Chrome found: browser checks skipped)');
} else {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
  const fixture = read('scripts/fixtures/bill-mandates-auto-attach-bill.html');
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let body = null, type = 'text/html';
    if (/^\/b\/\d+\//.test(p)) body = fixture;
    else if (p === '/reps') body = read('reps.html');
    else if (p.startsWith('/district/')) body = read('district-ut-hd-16.html');
    else if (p.startsWith('/api/') || p.startsWith('/.netlify/')) { res.writeHead(404, { 'content-type': 'application/json' }); res.end('{}'); return; }
    else {
      const rel = p.replace(/^\//, '').replace(/\.[0-9a-f]{10}(\.[a-z0-9]+)$/, '$1');
      const f = path.join(R, rel);
      if (fs.existsSync(f) && fs.statSync(f).isFile()) { body = fs.readFileSync(f); type = types[path.extname(f)] || 'application/octet-stream'; }
    }
    if (body == null) { res.writeHead(404); res.end('nf'); return; }
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
    res.end(body);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const dbg = 9400 + Math.floor(Math.random() * 400);
  const profile = '/tmp/pdx-bm-test-' + dbg;
  const ch = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--remote-debugging-port=' + dbg, '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { await fetch('http://127.0.0.1:' + dbg + '/json/version'); break; } catch { await sleep(250); } }

  async function openTab(initScript) {
    const t = await (await fetch('http://127.0.0.1:' + dbg + '/json/new?about:blank', { method: 'PUT' })).json();
    const ws = new WebSocket(t.webSocketDebuggerUrl);
    await new Promise(r => ws.onopen = r);
    let id = 0; const pend = new Map();
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
    const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    await send('Page.enable');
    if (initScript) await send('Page.addScriptToEvaluateOnNewDocument', { source: initScript });
    return {
      async goto(u) { await send('Page.navigate', { url: base + u }); await sleep(300); },
      async eval(expr) {
        const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
        if (r.result && r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 300));
        return r.result && r.result.result ? r.result.result.value : undefined;
      },
      async close() { ws.close(); await fetch('http://127.0.0.1:' + dbg + '/json/close/' + t.id); }
    };
  }
  const seed = (mandates, ageMs = 0) => JSON.stringify({ bill: '119/H.R. 4', congress: 119, number: 'H.R. 4', mandates, at: Date.now() - ageMs });
  const LINEITEM = { id: 'agenda-lineitem', name: 'Line-Item Veto', issueKey: 'gov_waste' };
  const FOREIGN = { id: 'agenda-foreignaid', name: 'Audit All Foreign Aid', issueKey: 'audit_spending' };
  const BUDGET = { id: 'agenda-budget', name: 'Balanced Budget Amendment', issueKey: 'gov_balance' };
  const LINE = "I'm writing about H.R. 4. The People\u2019s Mandate reform";
  const setSeed = (tab, s) => tab.eval(s == null ? "sessionStorage.removeItem('pdx_bill_mandates')" : "sessionStorage.setItem('pdx_bill_mandates', " + JSON.stringify(s) + ")");
  const HOUR7 = 7 * 60 * 60 * 1000;

  try {
    // B1 · bill page toggles and sessionStorage
    {
      const t = await openTab();
      await t.goto('/reps'); await sleep(800); await setSeed(t, null);
      await t.goto('/b/119/H.R.%204'); await sleep(5000);
      const toggles = "JSON.stringify([...document.querySelectorAll('[data-pdx-loop-mandate-toggle]')].map(b => [b.getAttribute('data-pdx-loop-mandate-toggle'), b.getAttribute('aria-pressed')]))";
      const saved = async () => JSON.parse(await t.eval("sessionStorage.getItem('pdx_bill_mandates') || 'null'"));
      let tg = JSON.parse(await t.eval(toggles));
      ok(tg.length === 2 && tg.every(x => x[1] === 'true'), 'bill page: every Mandate reform starts toggled on (' + JSON.stringify(tg) + ')');
      let ss = await saved();
      ok(ss && ss.number === 'H.R. 4' && ss.mandates.length === 2, 'bill page: the toggled reforms are saved for this bill');
      ok(ss && ss.mandates.every(m => m.name && 'issueKey' in m), 'bill page: each saved reform carries its name and topic');
      await t.eval("document.querySelector('[data-pdx-loop-mandate-toggle=agenda-foreignaid]').click()"); await sleep(600);
      tg = JSON.parse(await t.eval(toggles));
      ss = await saved();
      ok(tg.some(x => x[0] === 'agenda-foreignaid' && x[1] === 'false'), 'bill page: tapping a reform turns it off');
      ok(ss.mandates.length === 1 && !ss.mandates.some(m => m.id === 'agenda-foreignaid'), 'bill page: a reform turned off is left out of the saved list');
      await t.goto('/reps'); await sleep(3000);
      await t.goto('/b/119/H.R.%204'); await sleep(5000);
      tg = JSON.parse(await t.eval(toggles));
      ok(tg.some(x => x[0] === 'agenda-foreignaid' && x[1] === 'false'), 'bill page: coming back in the same tab keeps a reform off (' + JSON.stringify(tg) + ')');
      // foreignaid is already off; turn off the one still on
      for (const id of ['agenda-lineitem']) { await t.eval("document.querySelector('[data-pdx-loop-mandate-toggle=" + id + "]').click()"); await sleep(500); }
      ss = await saved();
      ok(ss.mandates.length === 0, 'bill page: turning every reform off saves an empty list');
      await t.close();
    }

    // B2 · manual letter on /reps
    {
      const t = await openTab();
      const run = async (s) => {
        await t.goto('/reps'); await sleep(800); await setSeed(t, s);
        await t.goto('/reps'); await sleep(4500);
        await t.eval("window.PDXActions.contact('lee')"); await sleep(1000);
        return {
          msg: await t.eval("(document.getElementById('pdx-act-message') || {}).value || ''"),
          chips: JSON.parse(await t.eval("JSON.stringify([...document.querySelectorAll('[data-act-ref]')].map(c => c.textContent + (c.classList.contains('is-on') ? '*' : '')))"))
        };
      };
      let r = await run(seed([LINEITEM, FOREIGN]));
      ok(r.msg.includes(LINE + 's I\u2019m including from that bill: Line-Item Veto and Audit All Foreign Aid.'), 'manual letter: the bill and both toggled reforms are attached');
      ok(r.chips.some(c => /Line-Item Veto\*$/.test(c)), 'manual letter: the matching topic is picked without a manual click (' + r.chips + ')');
      ok(r.msg.indexOf(LINE) > 0 && r.msg.indexOf(LINE) < r.msg.indexOf('Thank you for your time'), 'manual letter: the added line sits before the close');
      r = await run(seed([LINEITEM, BUDGET]));
      ok(r.msg.includes('Line-Item Veto and Balanced Budget Amendment.') && !r.msg.includes('Audit All Foreign Aid'), 'manual letter: a reform turned off is not attached');
      r = await run(seed([]));
      ok(!r.msg.includes('People\u2019s Mandate reform') && r.chips.length === 0, 'manual letter: with every reform off, the letter is unchanged');
      r = await run(null);
      ok(!r.msg.includes('People\u2019s Mandate reform') && r.chips.length === 0, 'manual letter: with no bill page visited, the letter is unchanged');
      r = await run(seed([LINEITEM], HOUR7));
      ok(!r.msg.includes('People\u2019s Mandate reform'), 'manual letter: a choice older than 6 hours is ignored');
      await t.close();
    }

    // B3 · AI letter on /reps (/api/district-letter stubbed inside the page)
    {
      const stub = [
        "window.__posts = [];",
        "(function(){ var f = window.fetch; window.fetch = function(u, o){ var s = String(u && u.url || u);",
        "  if (s.indexOf('/api/district-letter') >= 0) {",
        "    var m = (o && o.method) || 'GET';",
        "    var J = function (x) { return Promise.resolve(new Response(JSON.stringify(x), { status: 200, headers: { 'content-type': 'application/json' } })); };",
        "    if (m === 'GET') return J({ ai: true, note: '' });",
        "    var b = JSON.parse((o && o.body) || '{}'); window.__posts.push(b);",
        "    return J({ ai: true, subject: 'AI subject', body: 'Dear Senator,\\n\\nAI draft body.\\n\\nThank you.', facts: [] });",
        "  }",
        "  return f.apply(this, arguments); }; })();"
      ].join('\n');
      const t = await openTab(stub);
      const run = async (s) => {
        await t.goto('/reps'); await sleep(800); await setSeed(t, s);
        await t.goto('/reps'); await sleep(4500);
        await t.eval("window.auth = { currentUser: { isAnonymous: false, getIdToken: function () { return Promise.resolve('t'); } } }; window.__posts = []; window.PDXActions.contact('lee')");
        await sleep(1200);
        const before = await t.eval("!!document.querySelector('[data-act-ai=draft]')");
        await t.eval("(function(){ var b = document.querySelector('[data-act-ai=draft]'); if (b) b.click(); })()");
        await sleep(1200);
        return { before, msg: await t.eval("(document.getElementById('pdx-act-message') || {}).value || ''"), posts: JSON.parse(await t.eval("JSON.stringify(window.__posts)")) };
      };
      let r = await run(seed([FOREIGN, BUDGET]));
      ok(r.before, 'AI letter: AI help is offered straight away, with no manual topic click');
      ok(r.posts.length === 1 && r.posts[0].issueKey === 'audit_spending', 'AI letter: the draft is asked for on the first toggled reform topic (' + JSON.stringify(r.posts) + ')');
      ok(r.msg.startsWith('Dear Senator,\n\nAI draft body.') && r.msg.includes(LINE + 's I\u2019m including from that bill: Audit All Foreign Aid and Balanced Budget Amendment.'), 'AI letter: the AI draft comes back with the bill and toggled reforms attached');
      r = await run(seed([BUDGET]));
      ok(r.posts.length === 1 && r.posts[0].issueKey === 'gov_balance' && r.msg.includes('bill: Balanced Budget Amendment.') && !r.msg.includes('Audit All Foreign Aid'), 'AI letter: a reform turned off is not attached and its topic is not used');
      r = await run(seed([]));
      ok(!r.before && !r.msg.includes('People\u2019s Mandate reform'), 'AI letter: with every reform off, nothing is attached and no topic is picked');
      r = await run(null);
      ok(!r.msg.includes('People\u2019s Mandate reform'), 'AI letter: with no bill page visited, nothing is attached');
      await t.close();
    }

    // B4 · district board post box (district-composer.js)
    {
      const t = await openTab();
      const run = async (s) => {
        await t.goto('/district/ut-hd-16'); await sleep(800); await setSeed(t, s);
        await t.goto('/district/ut-hd-16'); await sleep(5000);
        return JSON.parse(await t.eval("JSON.stringify({ body: (document.getElementById('pdxdc-body') || {}).value, issue: (document.getElementById('pdxdc-issue') || {}).value })"));
      };
      let r = await run(seed([LINEITEM, FOREIGN]));
      ok(r.body === 'About H.R. 4: Line-Item Veto and Audit All Foreign Aid.', 'board post: the empty box starts with the bill and toggled reforms (' + r.body + ')');
      ok(r.issue === 'gov_waste', 'board post: the matching topic is picked (' + r.issue + ')');
      r = await run(seed([BUDGET]));
      ok(r.body === 'About H.R. 4: Balanced Budget Amendment.' && r.issue === 'gov_balance', 'board post: only the reforms left on are used');
      r = await run(seed([]));
      ok(r.body === '' && r.issue === '', 'board post: with every reform off, the box stays empty');
      r = await run(null);
      ok(r.body === '' && r.issue === '', 'board post: with no bill page visited, the box stays empty');
      r = await run(seed([LINEITEM], HOUR7));
      ok(r.body === '', 'board post: a choice older than 6 hours is ignored');
      await t.close();
    }

    // B5 · District Voice take box (district-voice.js), mounted for its one shipped seat
    {
      const stub = [
        "(function(){ var f = window.fetch; window.fetch = function(u, o){ var s = String(u && u.url || u);",
        "  if (s.indexOf('/api/district-voice') >= 0 && (!o || !o.method || o.method === 'GET')) return Promise.resolve(new Response(JSON.stringify({ voice: { canPost: true }, takes: [], poll: { issueKey: 'gov_balance' } }), { status: 200, headers: { 'content-type': 'application/json' } }));",
        "  return f.apply(this, arguments); }; })();"
      ].join('\n');
      const t = await openTab(stub);
      const box = async () => JSON.parse(await t.eval("JSON.stringify({ body: (document.getElementById('pdxv-body') || {}).value, issue: (document.getElementById('pdxv-issue') || {}).value })"));
      const run = async (s) => {
        await t.goto('/district/ut-hd-16'); await sleep(800); await setSeed(t, s);
        await t.goto('/district/ut-hd-16'); await sleep(4000);
        await t.eval("(function(){ var d = document.createElement('div'); d.id = 'pdx-bm-voice'; document.body.appendChild(d); window.PDXVoice.mount('ut-statehouse-68', 'pdx-bm-voice', ['gov_waste']); })()");
        await sleep(2000);
        return box();
      };
      let r = await run(seed([LINEITEM, BUDGET]));
      ok(r.body === 'About H.R. 4: Line-Item Veto and Balanced Budget Amendment.', 'Voice post: the empty box starts with the bill and toggled reforms (' + r.body + ')');
      ok(r.issue === 'gov_waste', 'Voice post: the matching topic is picked (' + r.issue + ')');
      ok(r.body.length > 0 && r.body.length <= 280, 'Voice post: the line stays under 280 characters');
      await t.eval("(function(){ var x = document.getElementById('pdxv-body'); x.value = 'My own words'; x.dispatchEvent(new Event('input', { bubbles: true })); window.PDXVoice.mount('ut-statehouse-68', 'pdx-bm-voice', ['gov_waste']); })()");
      await sleep(1500);
      r = await box();
      ok(r.body === 'My own words', "Voice post: a reader's own edit is kept when the box repaints (" + r.body + ')');
      r = await run(seed([]));
      ok(r.body === '' && r.issue === 'gov_balance', 'Voice post: with every reform off, the box stays as before');
      r = await run(null);
      ok(r.body === '' && r.issue === 'gov_balance', 'Voice post: with no bill page visited, the box stays as before');
      await t.close();
    }
  } catch (e) {
    fail++; console.error('  ✗ browser checks crashed: ' + (e && e.stack || e));
  } finally {
    ch.kill();
    server.close();
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
  }
}

if (fail) { console.error('✗ bill mandates auto-attach: ' + fail + ' of ' + (pass + fail) + ' assertions failed'); process.exit(1); }
console.log('✓ bill mandates auto-attach: all ' + pass + ' assertions passed');
