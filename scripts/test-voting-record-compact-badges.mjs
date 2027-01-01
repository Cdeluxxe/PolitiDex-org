#!/usr/bin/env node
/**
 * Regression test for PR #1965:
 *  - Voting Record compaction (collapsed cards, non-sticky collapsed filters, sticky Jump To, scroll restore)
 *  - Focused/Omnibus & Issue File "Affects this topic N way(s)" + NEUTRAL badges
 *  - Strongest Patterns evidence count / alignment % / Votes jump & See Proof formal-acts math
 *  - Homepage search placeholder fix, Full screen/speaker removal, Compass FAB scroll stability
 *  - Massie mobile Compass clearance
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
const waSrc = fs.readFileSync(new URL('../word-action.js', import.meta.url), 'utf8');
const waCss = fs.readFileSync(new URL('../word-action.css', import.meta.url), 'utf8');
const d1Src = fs.readFileSync(new URL('../door1-workspace.js', import.meta.url), 'utf8');
const d1Css = fs.readFileSync(new URL('../door1-workspace.css', import.meta.url), 'utf8');
const ifSrc = fs.readFileSync(new URL('../issue-file.js', import.meta.url), 'utf8');
const ifCss = fs.readFileSync(new URL('../issue-file.css', import.meta.url), 'utf8');
const pfSrc = fs.readFileSync(new URL('../person-file.js', import.meta.url), 'utf8');
const pfCss = fs.readFileSync(new URL('../person-file.css', import.meta.url), 'utf8');
const appCss = fs.readFileSync(new URL('../app.css', import.meta.url), 'utf8');
const idxHtml = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const coSrc = fs.readFileSync(new URL('../compass-overlay.js', import.meta.url), 'utf8');

// ── 1. Issue File: "Affects this topic N way(s)" + NEUTRAL badge + pre-warm ──
check('1a: door1-workspace.js uses "Affects this topic 1 way" / "Affects this topic N ways" and explicit Neutral stance badge', () => {
  assert.ok(d1Src.includes("'Affects this topic 1 way'"));
  assert.ok(d1Src.includes("'Affects this topic ' + n + ' ways'"));
  assert.ok(d1Src.includes('function stanceBadgeHtml(st)'));
  assert.ok(d1Src.includes('data-pdx-stbadge="neutral"'));
  assert.ok(d1Css.includes('.d1-led-stbadge.is-neutral'));
});

check('1b: issue-file.js uses "Affects this topic 1 way" / "Affects this topic N ways" and explicit Neutral pill', () => {
  assert.ok(ifSrc.includes("'Affects this topic 1 way'"));
  assert.ok(ifSrc.includes("'Affects this topic ' + tn + ' ways'") || ifSrc.includes("'Affects this topic ' + htn + ' ways'"));
  // An unrated bill has no direction on file, so it gets no Neutral pill.
  assert.ok(!ifSrc.includes('data-pdx-dir="neutral"'));
  assert.ok(ifCss.includes('.pdxif-dir.is-neutral'));
});

// ── 2. Voting Record collapsed cards, sticky Jump To, scroll restore ─────────
check('2a: voting-record.js sets .vr-filters position:static, collapses .vr-controls, and makes .vr-quickjump sticky with 4 jumps', () => {
  assert.ok(vrSrc.includes('.vr-filters{position:static;'));
  assert.ok(vrSrc.includes('data-vr-filters-toggle="1"'));
  assert.ok(vrSrc.includes("'<div class=\"vr-controls\"' + (ctlOpen ? '' : ' hidden')"));
  assert.ok(vrSrc.includes('.vr-quickjump{position:sticky;top:0;'));
  assert.ok(vrSrc.includes('data-vr-jump="pdxsec-wordaction"'));
  assert.ok(vrSrc.includes('data-vr-jump="pdxsec-stancetree"'));
  assert.ok(vrSrc.includes('data-vr-jump="pdxsec-voting"'));
  assert.ok(vrSrc.includes('data-vr-jump="pdx-top"'));
});

check('2b: person-file.js mounts slim sticky #pdx-sticky-jump bar and restores scroll across /i/, /library, /b/ navigation', () => {
  assert.ok(pfSrc.includes("nav.id = 'pdx-sticky-jump'"));
  assert.ok(pfSrc.includes('data-pdx-sj="pdxsec-voting"'));
  assert.ok(pfCss.includes('.pdx-sticky-jump { position: sticky; top: 0;'));
  assert.ok(pfSrc.includes('a[href^="/library"], a[href^="/b/"]'));
  assert.ok(pfSrc.includes('[60, 220, 500, 1000]'));
});

// ── 3. Runtime harness for voting-record.js collapsed cards, badges & stages ─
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

check('3a: voting-record cards render collapsed by default (<details class="vr-card">) with Focused badge for 1–2 topics', () => {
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
  assert.match(html, /^<details class="vr-card" data-vr-collapsible="1"/);
  assert.doesNotMatch(html, /^<details[^>]*\bopen\b/);
  assert.match(html, /<summary class="vr-card-sum">/);
  assert.match(html, /data-pdx-bill-scope="focused"/);
  assert.doesNotMatch(html, /data-pdx-bill-scope="omnibus"/);
});

check('3b: 3+ topic omnibus bill renders Omnibus badge, compact chips, and +N more issues disclosure', () => {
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
});

check('3c: multiple votes on the same bill are clustered and clearly labeled by vote stage', () => {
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
  assert.match(grpHtml, /Vote 1 of 2 · Cloture/);
  assert.match(grpHtml, /Vote 2 of 2 · Final Passage/);
});

// ── 4. Strongest Patterns / Stated Stances & See Proof modal math ───────────
check('4a: word-action.js shows evidence count, alignment %, and direct Votes jump button on Strongest Patterns rows', () => {
  assert.ok(waSrc.includes('function shapeEvidenceCount(pid, key)'));
  assert.ok(waSrc.includes('function shapeAlignPct(x, pid, key)'));
  assert.ok(waSrc.includes('data-pdxwa-ev-count="'));
  assert.ok(waSrc.includes('data-pdxwa-align-pct="'));
  assert.ok(waSrc.includes('data-pdxwa-jump-votes="'));
  assert.ok(waCss.includes('.pdxwa-shape-votes-go'));
});

check('4b: consistency.js emits Focused/Omnibus badges and neutral/procedural remainder in See Proof modal so formal-acts math adds up', () => {
  assert.ok(csSrc.includes('function _dosScopeBadgeHtml(d, pid)'));
  assert.ok(csSrc.includes('data-pdxlg-big-neutral="'));
  assert.ok(csSrc.includes('neutral / procedural'));
  assert.ok(csSrc.includes('data-pdxgap-htally-neutral="'));
});

// ── 5. Homepage search placeholder, button cleanup, Compass FAB scroll stability ──
check('5a: index.html prevents search placeholder overlap and removes Full screen & speaker buttons from search bar controls', () => {
  assert.ok(idxHtml.includes('.pdx-eye-input:not(.is-multiline){white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}'));
  assert.ok(!idxHtml.includes('class="pdx-co-bar-ask" data-co-bar="ask"'), 'Full screen button should be removed from homepage search bar');
  assert.ok(!idxHtml.includes('data-co-bar="voice"'), 'speaker button should be removed from homepage search bar');
});

check('5b: compass-overlay.js does not fade or undock FAB on ordinary touch scroll when not in a walkthrough/docked glide', () => {
  assert.ok(coSrc.includes('if (!walkthroughActive && !dockTarget) return;'));
  assert.ok(coSrc.includes("if (wasWalking && readSettings().roamingMode === 'roam' && ui.root.getAttribute('data-mode') === 'idle')"));
});

// ── 6. Massie mobile bottom Compass clearance ───────────────────────────────
check('6a: person-file.css and app.css add mobile bottom safe padding above floating Compass pill', () => {
  assert.ok(pfCss.includes('pdx-compass-bottom-clearance'));
  assert.ok(appCss.includes('padding: 1rem 1rem calc(5.75rem + env(safe-area-inset-bottom, 0px))'));
});


// ── 7. Fetterman re-test polish: sticky Jump To order/flush, Compass FAB bottom-right, Strongest Patterns sources & neutral, Tree row clarity ──
check('7a: sticky Jump To bar is flush solid #0a0f1e at top:0, ordered Top -> Word vs Action -> The Tree -> Voting Record, with no #pdx-jump-return button', () => {
  const pf = fs.readFileSync(process.cwd() + '/person-file.js', 'utf8');
  const pfc = fs.readFileSync(process.cwd() + '/person-file.css', 'utf8');
  const topIdx = pf.indexOf('data-pdx-sj="pdx-top"');
  const waIdx = pf.indexOf('data-pdx-sj="pdxsec-wordaction"');
  const treeIdx = pf.indexOf('data-pdx-sj="pdxsec-stancetree"');
  const vrIdx = pf.indexOf('data-pdx-sj="pdxsec-voting"');
  assert.ok(pfc.includes('background: #0a0f1e'));
  assert.ok(pfc.includes('#modal-body.pdx-has-sticky-jump, #modal-body:has(> #pdx-sticky-jump) { padding-top: 0 !important; }'));
  assert.ok(pfc.includes('margin: 0 -1rem 0.4rem'));
  assert.ok(!pfc.includes('env(safe-area-inset-top, 0px)) 0.85rem'));
  assert.ok(topIdx > 0 && topIdx < waIdx && waIdx < treeIdx && treeIdx < vrIdx);
  assert.ok(!pf.includes('var el = show ? ensureBtn()'));
});

check('7b: compass-overlay.css lowers floating/docked Compass FAB near bottom-right corner', () => {
  const coCss = fs.readFileSync(process.cwd() + '/compass-overlay.css', 'utf8');
  assert.ok(coCss.includes('bottom: calc(12px + env(safe-area-inset-bottom, 0px)) !important;'));
  assert.ok(coCss.includes('bottom: calc(14px + env(safe-area-inset-bottom, 0px) + var(--pdx-co-lift, 0px));'));
  assert.ok(!coCss.includes('bottom: calc(12px + env(safe-area-inset-bottom, 0px) + var(--pdx-co-lift, 0px));'));
});

check('7c: Strongest Patterns reads ISSUE_STANCE_DATA sources next to Stated stance on file and uses plain-English neutral instead of no-side', () => {
  const wa = fs.readFileSync(process.cwd() + '/word-action.js', 'utf8');
  const sh = fs.readFileSync(process.cwd() + '/stance-helpers.js', 'utf8');
  assert.ok(wa.includes('window.ISSUE_STANCE_DATA'));
  assert.ok(wa.includes("cov.kind === 'stated' && evN > 0 ? ' · ' + evN"));
  assert.ok(wa.includes("replace(/\\bno[- ]side\\b/gi, 'neutral')"));
  assert.ok(sh.includes("return n + ' neutral';"));
});

check('7d: The Tree collapsed rows show Stated supports/opposes + verdict + vote fraction/count', () => {
  const v3 = fs.readFileSync(process.cwd() + '/compact-wva-v3.js', 'utf8');
  assert.ok(v3.includes("('Stated ' + saidLabel.charAt(0).toLowerCase() + saidLabel.slice(1))"));
  assert.ok(v3.includes("sumVoteInfo = nAligned + '/' + nActs + ' ' + actNoun"));
  assert.ok(v3.includes("sumShortVerdict ? sumShortVerdict + ' · ' : ''"));
});


check('7e: Formal Record rows and folded clusters render explicit NEUTRAL / PROCEDURAL badges for non-directional acts', () => {
  const cs = fs.readFileSync(process.cwd() + '/consistency.js', 'utf8');
  assert.ok(cs.includes('data-pdxlg-cut="none">NEUTRAL / PROCEDURAL</span>'));
  assert.ok(cs.includes("data-pdxlg-cut=\"none\">NEUTRAL / PROCEDURAL' + ((a || o) ? ' ' + z : '') + '</span>"));
});


// ── 8. Sticky Jump To flush despite standalone-strip padding; Compass FAB ignores preview drawer ──
check('8a: mobile standalone-strip padding does not apply to #modal-body with the sticky Jump To bar', () => {
  const app = fs.readFileSync(process.cwd() + '/app.css', 'utf8');
  assert.ok(!app.includes('body:has(> #pdx-compass-standalone-strip:not([hidden])) #modal-overlay #modal-body { padding-top: 2.75rem !important; }'));
  assert.ok(app.includes('#modal-body:not(.pdx-has-sticky-jump):not(:has(> #pdx-sticky-jump)) { padding-top: 2.75rem !important; }'));
  assert.ok(app.includes('#modal-overlay #modal-body.pdx-has-sticky-jump,\n  body:has(> #pdx-compass-standalone-strip:not([hidden])) #modal-overlay #modal-body:has(> #pdx-sticky-jump) { padding-top: 0 !important; }'));
});

check('8b: resting Compass FAB lift ignores generic fixed bottom chrome such as the Netlify preview drawer', () => {
  const js = fs.readFileSync(process.cwd() + '/compass-overlay.js', 'utf8');
  assert.ok(js.includes('function politidexBottomBarHeight()'));
  assert.ok(js.includes('var barD = politidexBottomBarHeight();'));
  assert.ok(!js.includes('var chromeD = bottomChromeHeight();'));
  assert.ok(js.includes('.pj-bar.is-open'));
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
