#!/usr/bin/env node
// test-admin-dashboard-layout.mjs — review queue first, plain-language alerts,
// and persisted collapsible sections on /admin. No network or database.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => readFileSync(path.join(root, f), 'utf8');
const html = read('admin.html');
const markup = html.replace(/<!--[\s\S]*?-->/g, '');
let passed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { console.error('  ✗ ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }
}

function page(storage = new Map(), options = {}) {
  const elements = {}, listeners = {}, timers = [];
  function el(tag = 'div', attrs = {}, parent = null) {
    const e = {
      tagName: tag.toUpperCase(), attrs: { ...attrs }, parentElement: parent,
      textContent: '', innerHTML: '', hidden: false, open: false, scrolled: 0,
      classList: { add() {}, remove() {} },
      getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
      hasAttribute(k) { return k in this.attrs; },
      setAttribute(k, v) { this.attrs[k] = String(v); },
      querySelector() { return null; }, querySelectorAll() { return []; },
      closest(sel) {
        for (let p = this; p; p = p.parentElement) {
          if (sel === 'summary' && p.tagName === 'SUMMARY') return p;
          if (sel === 'a[href^="#"]' && p.tagName === 'A' && (p.attrs.href || '').startsWith('#')) return p;
          if (sel === '#' + p.attrs.id) return p;
        }
        return null;
      },
      scrollIntoView() { this.scrolled++; }, focus() {}
    };
    if (attrs.id) elements[attrs.id] = e;
    return e;
  }
  const main = el('main', { id: 'admin-room' });
  el('section', { id: 'pipeline-two' }, main);
  el('div', { id: 'admin-alerts-body' }, main);
  el('h2', { id: 'admin-alerts-title' }, main);
  const folds = [];
  for (const key of ['engines', 'summary', 'health', 'suggestions', 'compass', 'politicians']) {
    const f = el('details', { id: 'admin-fold-' + key, 'data-admin-fold': key }, main);
    const s = el('summary', {}, f);
    f.querySelector = sel => sel === 'summary' ? s : null;
    folds.push(f);
    el('span', { 'data-admin-summary': key }, s).key = key;
  }
  el('article', { id: 'engine-money' }, folds[0]);
  el('div', { id: 'vrh-parity' }, folds[2]);
  const document = { documentElement: { classList: { contains: c => !!options.auto && c === "pdx-admin" } },
    getElementById(id) { return elements[id] || null; },
    querySelectorAll(sel) { return sel.includes('[data-admin-fold]') ? folds : []; },
    querySelector(sel) { return null; },
    addEventListener(name, fn) { (listeners[name] ||= []).push(fn); }
  };
  const cards = [];
  const window = {
    document, location: { hash: options.hash || '' },
    localStorage: {
      getItem(k) { if (options.blockStorage) throw new Error('blocked'); return storage.has(k) ? storage.get(k) : null; },
      setItem(k, v) { if (options.blockStorage) throw new Error('blocked'); storage.set(k, String(v)); }
    },
    setTimeout(fn, ms) { if (ms <= 30) timers.push(fn); return timers.length; },
    addEventListener() {},
    pdxEngines: { cards: () => cards }
  };
  window.window = window;
  vm.runInNewContext(read('admin-alerts.js'), window);
  vm.runInNewContext(read('admin-layout.js'), window);
  const layout = window.pdxAdminLayout;
  function flush() { while (timers.length) timers.shift()(); }
  function click(target) {
    const ev = { target, prevented: false, preventDefault() { this.prevented = true; } };
    (listeners.click || []).forEach(fn => fn(ev));
    if (target.tagName === 'SUMMARY' && target.parentElement.tagName === 'DETAILS') target.parentElement.open = !target.parentElement.open;
    return ev;
  }
  function load(list, health = { failures: [], lastSuccessfulRuns: {}, parity: { kind: 'parity', checked: 2, matched: 2, mismatched: 0, results: [] } }) {
    cards.splice(0, cards.length, ...list);
    layout.report('engines', { summary: { roster: { total: 10 }, quality: { stale: [] } }, vrHealth: { health } });
    layout.report('health', health);
    flush();
  }
  return { elements, folds, layout, flush, click, load, el, main, storage };
}

await test('review queue is first inside the admin gate, followed by alerts and collapsed sections', () => {
  const start = markup.indexOf('<template id="pdx-admin-tools">');
  const end = markup.indexOf('</template>', start);
  const tpl = markup.slice(start, end);
  const sections = [...tpl.matchAll(/<section id="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(sections, ['pipeline-two', 'admin-alerts', 'system-summary-section', 'vr-health', 'suggestions', 'compass-gaps', 'politician-manager']);
  assert.match(tpl, /<h2[^>]*>Pipeline Two Review Queue<\/h2>\s*<span id="pipeline-two-count"/);
  const folds = [...tpl.matchAll(/<details class="adm-fold"[^>]*>/g)];
  assert.deepEqual(folds.map(m => m[0].match(/data-admin-fold="([^"]+)"/)[1]), ['engines', 'summary', 'health', 'suggestions', 'compass', 'politicians']);
  for (const m of folds) {
    assert.doesNotMatch(m[0], /\sopen(?:\s|>|=)/);
    assert.match(tpl.slice(m.index, m.index + 600), /<summary>[\s\S]*data-admin-summary=/);
  }
  assert.ok(markup.includes('src="/admin-layout.js"'));
  assert.ok(!markup.slice(0, start).includes('/admin-layout.js'), 'layout script loads only for the admin');
  assert.equal((html.match(/var (?:sectionIds|ids) = \[[^\]]*'admin-alerts'/g) || []).length, 2);
});

await test('sections start closed and remember open and closed choices', () => {
  const storage = new Map();
  let p = page(storage);
  p.layout.init();
  assert.ok(p.folds.every(f => !f.open));
  p.click(p.folds[1].querySelector('summary'));
  assert.equal(p.folds[1].open, true);
  p = page(storage);
  p.layout.init();
  assert.equal(p.folds[1].open, true);
  assert.equal(p.folds[0].open, false);
  p.click(p.folds[1].querySelector('summary'));
  p = page(storage);
  p.layout.init();
  assert.equal(p.folds[1].open, false);
});

await test('blocked or corrupt storage does not prevent opening sections', () => {
  for (const p of [page(new Map(), { blockStorage: true }), page(new Map([['pdx-admin-sections-v1', '{bad']]))]) {
    p.layout.init();
    p.click(p.folds[0].querySelector('summary'));
    assert.equal(p.folds[0].open, true);
  }
});

await test('alerts describe only problems in plain language and open their details', () => {
  const p = page();
  p.layout.init();
  assert.doesNotMatch(p.elements['admin-alerts-body'].innerHTML, /All engines healthy/);
  const health = {
    failures: [], lastSuccessfulRuns: {},
    parity: { kind: 'parity', checked: 5, matched: 1, mismatched: 4, results: [1, 2, 3, 4].map(i => ({ kind: 'rollcall', item: 'house:119:2:' + i, status: 'mismatch' })) }
  };
  p.load([
    { key: 'money', label: 'Money', tone: 'yellow', status: 'Stock trades: 426 of 526 reads failed', moneyProblems: [{ key: 'ptr', label: 'Stock trades', tone: 'yellow', status: '426 of 526 reads failed in the last run.' }] },
    { key: 'stances', label: 'Stances', tone: 'green', status: 'Publishing' },
    { key: 'video', label: 'Video', tone: 'off', status: 'Switched off' }
  ], health);
  const out = p.elements['admin-alerts-body'].innerHTML;
  assert.match(out, /Stock trades aren’t updating \(426 of 526 reads failed\)/);
  assert.match(out, /4 House roll calls don’t match Congress\.gov’s record/);
  assert.doesNotMatch(out, /Stances|Video|All engines healthy/);
  assert.equal(p.layout.alerts().length, 2);
  for (const id of ['engine-money', 'vrh-parity']) {
    assert.ok(out.includes('href="#' + id + '"'));
    const link = p.el('a', { href: '#' + id }, p.main);
    assert.equal(p.click(link).prevented, true);
    assert.equal(p.elements[id].parentElement.open, true);
    assert.equal(p.elements[id].scrolled, 1);
  }
});

await test('current failures and load errors are alerts; resolved history is not', () => {
  const p = page();
  p.layout.init();
  p.load([{ key: 'voting-record', label: 'Voting record', tone: 'red', status: 'failed' }], {
    failures: [{ job: 'vr-ingest-cron', kind: 'run_failed', severity: 'error', message: '<script>' }],
    recentFailures: [{ job: 'exec-fr-cron', resolved: true }],
    lastSuccessfulRuns: {}
  });
  let out = p.elements['admin-alerts-body'].innerHTML;
  assert.match(out, /Voting records aren’t updating normally \(1 current problem\)/);
  assert.equal(p.layout.alerts().length, 1);
  p.layout.report('summaryError', '<img src=x>');
  p.flush();
  out = p.elements['admin-alerts-body'].innerHTML;
  assert.match(out, /&lt;img src=x&gt;/);
  assert.doesNotMatch(out, /<img/);
});

await test('healthy dashboard shows one healthy line', () => {
  const p = page();
  p.layout.init();
  p.load([{ key: 'stances', label: 'Stances', tone: 'green', status: 'Publishing' }], {
    failures: [], recentFailures: [{ job: 'vr-ingest-cron', resolved: true }], lastSuccessfulRuns: {},
    parity: { kind: 'parity', checked: 1, matched: 1, mismatched: 0, results: [] }
  });
  const out = p.elements['admin-alerts-body'].innerHTML;
  assert.match(out, /All engines healthy/);
  assert.doesNotMatch(out, /adm-alert-list/);
  assert.equal((out.match(/<p /g) || []).length, 1);
});

await test('old suggestions bookmark opens the suggestions section', () => {
  const p = page(new Map(), { hash: '#admin-fold-suggestions' });
  p.layout.init();
  assert.equal(p.elements['admin-fold-suggestions'].open, true);
  assert.equal(p.elements['admin-fold-suggestions'].scrolled, 1);
});

await test('layout restores saved sections when its script loads after the gate', () => {
  const p = page(new Map([['pdx-admin-sections-v1', '{"health":true}']]), { auto: true });
  assert.equal(p.layout.ready(), true);
  assert.equal(p.elements['admin-fold-health'].open, true);
  assert.equal(p.elements['admin-fold-engines'].open, false);
});

await test('review header counts all pending cards, including when another filter is open', async () => {
  const count = { textContent: '' };
  const body = {
    innerHTML: '', handlers: {},
    addEventListener(n, fn) { this.handlers[n] = fn; },
    querySelectorAll() { return []; }
  };
  const document = {
    readyState: 'complete',
    getElementById(id) { return id === 'pipeline-two-body' ? body : id === 'pipeline-two-count' ? count : null; }
  };
  const window = { firebase: { auth: () => ({ currentUser: { getIdToken: async () => 'mock' } }) } };
  const response = {
    counts: [
      { decision: 'review', review_status: 'pending', source_lane: 'youtube', n: 210 },
      { decision: 'review', review_status: 'pending', source_lane: 'speech', n: 5 },
      { decision: 'review', review_status: 'approved', source_lane: 'speech', n: 8 },
      { decision: 'published', review_status: 'pending', source_lane: 'speech', n: 9 }
    ],
    rows: []
  };
  vm.runInNewContext(read('admin-pipeline-two.js'), {
    window, document, setTimeout() {}, encodeURIComponent, console,
    localStorage: { getItem() { return null; }, setItem() {} },
    fetch: async () => ({ ok: true, json: async () => response })
  });
  await window.PDXPipelineTwoAdminLoad();
  assert.equal(count.textContent, '215 pending');
  body.handlers.change({ target: { value: 'speech', matches: () => true } });
  await window.PDXPipelineTwoAdminLoad();
  assert.equal(count.textContent, '5 pending');
  const button = { dataset: { p2Decision: 'published' } };
  await body.handlers.click({ target: { closest: () => button } });
  await window.PDXPipelineTwoAdminLoad();
  assert.equal(count.textContent, '5 pending');
});

await test('raw parity differences are rendered inside closed disclosures', () => {
  const js = read('admin-vr-health.js');
  assert.match(js, /<details class="adm-raw"><summary>/);
  assert.doesNotMatch(js, /<details class="adm-raw"[^>]*\sopen/);
});

console.log((process.exitCode ? '✗' : '✓') + ' admin dashboard layout: ' + passed + ' passed');
