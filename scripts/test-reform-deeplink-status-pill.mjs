// Regression: bill page "See proposed reforms" -> /mandate#reform-<card> lands on
// that exact reform, and the passed-both status pill is one clean gold.
// node scripts/test-reform-deeplink-status-pill.mjs
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import os from 'node:os';
const R = new URL('..', import.meta.url).pathname;
const read = f => fs.readFileSync(R + f, 'utf8');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; } else { fail++; console.error('  ✗ ' + m); } };

// 1 · source checks
const lane = read('mandate-lane.js');
const laneCss = read('mandate-lane.css');
ok(/\.card-holo\.pdx-reform-reveal\s*\{\s*content-visibility:\s*visible/.test(laneCss), 'mandate-lane.css lets revealed cards lay out at full size');
ok(/querySelectorAll\('\.card-holo'\)/.test(lane) && /pdx-reform-reveal/.test(lane), 'mandate-lane.js reveals the .card-holo cards above the target');
ok(/addEventListener\('hashchange'/.test(lane), 'mandate-lane.js handles hashchange');
ok(/behavior:\s*'instant'/.test(lane), 'mandate-lane.js jumps instantly instead of a smooth scroll that layout shifts can cut short');
ok(/requestAnimationFrame\(frame\)/.test(lane) && /setTimeout\(correct/.test(lane), 'mandate-lane.js re-checks and corrects the landing during a settle window');
ok(/REFORM_HASH = \/\^#reform-\[a-z0-9\]\+\$\//.test(lane), 'the #reform- hash pattern is unchanged');

const bill = read('bill.html');
ok(/\.pdx-bill-doc > \.pdx-bill-status\[data-pdx-bill-group="passed"\]\[data-pdx-stance\]\s*\{\s*box-shadow:\s*0 0 0 3px #0b1224;\s*\}/.test(bill), 'passed-group status pill drops the stance-direction outer ring');
ok(bill.indexOf('[data-pdx-bill-group="passed"][data-pdx-stance]') > bill.indexOf('.pdx-bill-doc > .pdx-bill-status[data-pdx-stance="neutral"]'), 'the passed-pill override comes after the stance ring rules');
ok(/\.pdx-bill-status\[data-pdx-bill-group="passed"\] \{ color: #fde68a !important; border-color: rgba\(245, 200, 66, 0\.45\)/.test(bill), 'passed-group status pill stays gold');
ok(/\.pdx-bill-history li\[data-pdx-bill-step\]\[data-pdx-stance="support"\] > b \{ color: #bbf7d0; \}/.test(bill), 'timeline stance colours are untouched');

const loop = read('pdx-loop.js');
ok(/class="pdx-loop-mtog-link"[^>]*><span class="pdx-loop-mtog-open">Open<\/span>/.test(loop), 'the reform open link is labelled Open');
ok(/data-pdx-loop-mandate-toggle/.test(loop), 'the reform name stays the on/off toggle');

// 2 · headless Chrome at a phone viewport: direct loads of #reform- links
const chrome = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(c => fs.existsSync(c));
ok(!!chrome, 'a Chrome binary is available');
if (chrome) {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p === '/mandate' || p === '/mandate/') p = '/mandate.html';
    const f = path.join(R, p);
    if (!f.startsWith(R) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end(''); }
    res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const dbg = 9400 + Math.floor(Math.random() * 400);
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'pdx-reform-'));
  const proc = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', `--remote-debugging-port=${dbg}`, `--user-data-dir=${prof}`, 'about:blank'], { stdio: 'ignore' });
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    let page = null;
    for (let i = 0; i < 40 && !page; i++) {
      await sleep(250);
      try { page = (await (await fetch(`http://127.0.0.1:${dbg}/json`)).json()).find(t => t.type === 'page'); } catch {}
    }
    ok(!!page, 'Chrome DevTools is reachable');
    if (page) {
      const ws = new WebSocket(page.webSocketDebuggerUrl);
      await new Promise(r => ws.onopen = r);
      let id = 0; const pend = new Map();
      ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
      const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
      const ev = async expr => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
      await send('Emulation.setDeviceMetricsOverride', { width: 412, height: 915, deviceScaleFactor: 2, mobile: true });
      const state = () => ev(`(()=>{const t=document.getElementById(location.hash.slice(1)); if(!t) return null; const pad=parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0; const r=t.getBoundingClientRect(); return { top: Math.round(r.top), pad: Math.round(pad), visible: r.bottom>0 && r.top<innerHeight, title: (t.getAttribute('data-title')||'') };})()`);
      for (const h of ['reform-prisondrug', 'reform-broadband', 'reform-sunlight']) {
        await send('Page.navigate', { url: 'about:blank' }); await sleep(200);
        await send('Page.navigate', { url: `http://127.0.0.1:${port}/mandate#${h}` });
        await sleep(5000);
        const s = await state();
        ok(s && s.visible && Math.abs(s.top - s.pad) <= 3, `direct /mandate#${h} lands on that card (top ${s && s.top}, pad ${s && s.pad})`);
        if (h === 'reform-prisondrug') ok(s && /decriminalize personal drug possession/.test(s.title), 'the landed card is Decriminalize Personal Drug Possession');
      }
      // hashchange inside the page
      await ev(`location.hash = '#reform-healthcare'`); await sleep(4000);
      const s2 = await state();
      ok(s2 && s2.visible && Math.abs(s2.top - s2.pad) <= 3, `hashchange to #reform-healthcare lands on that card (top ${s2 && s2.top})`);
      ws.close();
    }
  } finally {
    proc.kill('SIGKILL');
    server.close();
    try { fs.rmSync(prof, { recursive: true, force: true }); } catch {}
  }
}

console.log(`reform deep-link + status pill: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
