#!/usr/bin/env node
/**
 * Regression test for Voting Record compaction, Focused/Omnibus bill badges,
 * Issue File bill touch-count badges, and Massie mobile Compass clearance.
 */
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

let passed = 0, failed = 0;
function check(name, fn) {
  try {
    fn();
    console.log('  ok  ', name);
    passed++;
  } catch (err) {
    console.error('  FAIL', name, '—', err && err.message ? err.message : err);
    failed++;
  }
}

const vrSrc = fs.readFileSync(new URL('../voting-record.js', import.meta.url), 'utf8');
const csSrc = fs.readFileSync(new URL('../consistency.js', import.meta.url), 'utf8');
const d1Src = fs.readFileSync(new URL('../door1-workspace.js', import.meta.url), 'utf8');
const d1Css = fs.readFileSync(new URL('../door1-workspace.css', import.meta.url), 'utf8');
const ifSrc = fs.readFileSync(new URL('../issue-file.js', import.meta.url), 'utf8');
const ifCss = fs.readFileSync(new URL('../issue-file.css', import.meta.url), 'utf8');
const pfCss = fs.readFileSync(new URL('../person-file.css', import.meta.url), 'utf8');
const appCss = fs.readFileSync(new URL('../app.css', import.meta.url), 'utf8');

// ── 1. Voting Record non-sticky collapsed filters + quick-jump bar ──────────
check('1a: voting-record.js sets .vr-filters position:static and collapses .vr-controls behind toggle', () => {
  assert.ok(vrSrc.includes('.vr-filters{position:static;'), 'expected .vr-filters position:static');
  assert.ok(vrSrc.includes('data-vr-filters-toggle="1"'), 'expected data-vr-filters-toggle button');
  assert.ok(vrSrc.includes("'<div class=\"vr-controls\"' + (ctlOpen ? '' : ' hidden')"), 'expected .vr-controls hidden when collapsed');
});

check('1b: voting-record.js renders quick-jump bar with Word vs Action, The Tree, and Top', () => {
  assert.ok(vrSrc.includes('class="vr-quickjump"'));
  assert.ok(vrSrc.includes('data-vr-jump="pdxsec-wordaction"'));
  assert.ok(vrSrc.includes('data-vr-jump="pdxsec-stancetree"'));
  assert.ok(vrSrc.includes('data-vr-jump="pdx-top"'));
});

// ── 2. Runtime harness for voting-record.js cardHtml & renderGroups ─────────
function loadVrSandbox() {
  const sandbox = {
    window: {},
    document: {
      getElementById: () => null,
      createElement: () => ({ id: '', textContent: '', setAttribute: () => {}, style: {} }),
      head: { appendChild: () => {} },
      querySelectorAll: () => [],
      addEventListener: () => {},
    },
    console,
    setTimeout,
    clearTimeout,
    CustomEvent: function (t, o) { this.type = t; this.detail = o && o.detail; },
    ISSUE_MAP: {
      taxes: { label: 'Taxes' },
      healthcare: { label: 'Health Care' },
      immigration: { label: 'Immigration' },
      energy: { label: 'Energy' },
      rural_ag: { label: 'Rural & Ag' },
      defense: { label: 'Defense' },
    },
  };
  sandbox.window = sandbox;
  sandbox.window._pdxRecordKey = (it) => [it.measureId || '', it.number || '', it.date || '', it.action || ''].join('|');
  sandbox.window._measureComponentBreakdown = (item, pm, opts) => {
    const issues = (item.issues || []).map((is) => ({
      issueKey: is.issueKey,
      label: (opts && opts.labelFn ? opts.labelFn(is.issueKey) : is.issueKey),
      effect: is.effect || 'advances',
      hasStance: !!(pm && pm[is.issueKey]),
      verdict: pm && pm[is.issueKey] ? 'consistent' : 'no_position',
    }));
    return { isOmnibus: issues.length >= 2, count: issues.length, components: issues };
  };
  sandbox.window._multiIssueSpread = (brk) => ({
    count: brk.count,
    label: brk.count + ' issues',
    detail: brk.count + ' issues',
    stanceBased: false,
    splits: false,
  });
  sandbox.window._voteEffectiveSupport = () => null;
  sandbox.window._stanceVoteVerdict = () => null;
  sandbox.window._polRecordMap = () => ({});
  vm.createContext(sandbox);
  vm.runInContext(vrSrc, sandbox, { filename: 'voting-record.js' });
  return sandbox;
}

const sb = loadVrSandbox();

check('2a: focused bill (1–2 topics) renders Focused badge and not Omnibus', () => {
  const html = sb.window._vrCardHtml({
    measureId: 101,
    number: 'H.R. 42',
    congress: 119,
    title: 'Focused Farm Relief Act',
    date: '2026-03-01',
    position: 'yea',
    action: 'On Passage',
    chamber: 'house',
    issues: [{ issueKey: 'rural_ag' }],
  }, {});
  assert.match(html, /data-pdx-bill-scope="focused"/);
  assert.match(html, /Focused/);
  assert.doesNotMatch(html, /data-pdx-bill-scope="omnibus"/);
});

check('2b: 3+ topic omnibus bill renders Omnibus badge, compact wrapping chips, and +N more issues disclosure', () => {
  const html = sb.window._vrCardHtml({
    measureId: 202,
    number: 'H.R. 9001',
    congress: 119,
    title: 'Bipartisan American Affordability and Jobs Act of 2026',
    date: '2026-04-10',
    position: 'yea',
    action: 'On Passage',
    chamber: 'senate',
    issues: [
      { issueKey: 'taxes' },
      { issueKey: 'healthcare' },
      { issueKey: 'immigration' },
      { issueKey: 'energy' },
      { issueKey: 'rural_ag' },
      { issueKey: 'defense' },
    ],
  }, { taxes: { stance: 'support' } });
  assert.match(html, /data-pdx-bill-scope="omnibus"/);
  assert.match(html, /Omnibus · 6 topics/);
  assert.match(html, /class="vr-omni-more"/);
  assert.match(html, /\+2 more issues/);
  assert.doesNotMatch(html, /this vote advances it/);
});

check('2c: multiple votes on the same bill are clustered and clearly labeled by vote stage', () => {
  const items = [
    {
      measureId: 301,
      number: 'S. 555',
      congress: 119,
      title: 'Border & Budget Package',
      date: '2026-11-10',
      position: 'yea',
      action: 'On Cloture on the Motion to Proceed',
      chamber: 'senate',
      issues: [{ issueKey: 'immigration' }],
    },
    {
      measureId: 302,
      number: 'S. 555',
      congress: 119,
      title: 'Border & Budget Package',
      date: '2026-11-19',
      position: 'nay',
      action: 'On Passage of the Bill',
      chamber: 'senate',
      issues: [{ issueKey: 'immigration' }],
    },
  ];
  const grpHtml = sb.window._vrGroupsHtml(items, {});
  assert.match(grpHtml, /class="vr-bill-cluster"/);
  assert.match(grpHtml, /2 votes on S\. 555/);
  assert.match(grpHtml, /Distinct roll-call stages/);
  assert.match(grpHtml, /data-vr-stage="1\/2"/);
  assert.match(grpHtml, /Vote 1 of 2 · Cloture/);
  assert.match(grpHtml, /data-vr-stage="2\/2"/);
  assert.match(grpHtml, /Vote 2 of 2 · Final Passage/);
});

// ── 3. Formal Record bill cards in consistency.js ───────────────────────────
check('3a: consistency.js emits Focused vs Omnibus/Multi-action badge in Formal Record bill cards', () => {
  assert.ok(csSrc.includes('function _dosScopeBadgeHtml(d, pid)'));
  assert.ok(csSrc.includes('data-pdx-bill-scope="focused"'));
  assert.ok(csSrc.includes('data-pdx-bill-scope="omnibus"'));
  assert.ok(csSrc.includes('_dosScopeBadgeHtml(d, pid)'));
  assert.ok(csSrc.includes('.pdxdos-scope-badge.is-focused'));
  assert.ok(csSrc.includes('.pdxdos-scope-badge.is-omnibus'));
});

// ── 4. Issue File bill touch-count badges ───────────────────────────────────
check('4a: door1-workspace.js renders and refreshes data-pdx-touch-badge (1 way / N ways)', () => {
  assert.ok(d1Src.includes('function topicTouchCount(official, id, key)'));
  assert.ok(d1Src.includes('function fillMeasureTouches(official)'));
  assert.ok(d1Src.includes('data-pdx-touch-badge="'));
  assert.ok(d1Src.includes("'1 way'"));
  assert.ok(d1Src.includes("' ways'"));
  assert.ok(d1Css.includes('.d1-led-touch {'));
  assert.ok(d1Css.includes('.d1-led-touch.is-multi {'));
});

check('4b: issue-file.js renders and refreshes .pdxif-touch badge on All bills list', () => {
  assert.ok(ifSrc.includes('class="pdxif-touch'));
  assert.ok(ifSrc.includes('data-pdx-touch-badge="'));
  assert.ok(ifCss.includes('.pdxif-touch {'));
  assert.ok(ifCss.includes('.pdxif-touch.is-multi {'));
});

// ── 5. Massie mobile bottom Compass clearance ───────────────────────────────
check('5a: person-file.css and app.css add mobile bottom safe padding above floating Compass pill', () => {
  assert.ok(pfCss.includes('pdx-compass-bottom-clearance'));
  assert.ok(pfCss.includes('padding-bottom: calc(5.75rem + env(safe-area-inset-bottom, 0px))'));
  assert.ok(appCss.includes('padding: 1rem 1rem calc(5.75rem + env(safe-area-inset-bottom, 0px))'));
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
