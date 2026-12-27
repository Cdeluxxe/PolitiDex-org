// Regression test for fix/smoke-final-bundle (Massie UX + preview smoke catches)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { detectCompassEntityNavIntent, resolveCompassEntityNavigation } from '../netlify/lib/compass-entity-resolver.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const readText = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

let passed = 0;
let failed = 0;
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

// ── Item 1: Video #3 (/p/massie profile UX) ────────────────────────────────
const v3Js = readText('compact-wva-v3.js');
const v3Css = readText('compact-wva-v3.css');
const treeJs = readText('stance-tree.js');
const treeCss = readText('stance-tree.css');
const pfJs = readText('person-file.js');

check('Item 1a: compact-wva-v3.js tracks EXPANDED separately and renders collapsed summary row', () => {
  assert.match(v3Js, /var EXPANDED = \{\};/);
  assert.match(v3Js, /class="pdxv3-summary" data-pdxv3-expand="1"/);
  assert.match(v3Js, /<div class="pdxv3-body">/);
  assert.match(v3Js, /function setExpanded\(leaf, expanded\)/);
  assert.match(v3Js, /t\.closest\('\[data-pdxv3-expand\]'\)/);
});

check('Item 1b: compact-wva-v3.css hides .pdxv3-body until .is-expanded is toggled', () => {
  assert.match(v3Css, /\.pdxtree-leaf\.pdxv3-leaf \.pdxv3-body\s*\{\s*display:\s*none;/);
  assert.match(v3Css, /\.pdxtree-leaf\.pdxv3-leaf\.is-expanded \.pdxv3-body\s*\{\s*display:\s*block;/);
  assert.match(v3Css, /\.pdxv3-summary\s*\{/);
  assert.match(v3Css, /\.pdxv3-sum-pct\s*\{/);
});

check('Item 1c: stance-tree.js renders "13 core topics — pick a topic to dive into" header above branches', () => {
  assert.match(treeJs, /13 core topics — pick a topic to dive into/);
  assert.match(treeJs, /class="pdxtree-topics-lead"/);
  assert.match(treeCss, /\.pdxtree-topics-lead\s*\{/);
});

check('Item 1d: person-file.js saves/restores #modal-body.scrollTop and open branches via sessionStorage', () => {
  assert.match(pfJs, /function saveProfileScrollState\(pid\)/);
  assert.match(pfJs, /function restoreProfileScrollState\(pid\)/);
  assert.match(pfJs, /sessionStorage\.setItem\(pfScrollKey\(id\)/);
  assert.match(pfJs, /sessionStorage\.getItem\(pfScrollKey\(id\)\)/);
  assert.match(pfJs, /\[data-pdxtree-branch\]\[data-pdxtree-open="1"\]/);
  assert.match(pfJs, /a\[href\^="\/i\/"\], a\[href\^="\/issue\/"\], \.pdxtree-file/);
  assert.match(pfJs, /window\.addEventListener\('pagehide'/);
  assert.match(pfJs, /window\.addEventListener\('pageshow'/);
});

// ── Item 2: Preview catch (#1962 Fetterman WVA mismatch) ───────────────────
const waJs = readText('word-action.js');

check('Item 2a: word-action.js aligns headlineHtml & heroRead with PDXBranchFair.lensScores(pid)[activeLens]', () => {
  assert.match(waJs, /function activeBillLens\(\)/);
  assert.match(waJs, /function branchFairLens\(pid\)/);
  assert.match(waJs, /BF\.lensScores\(pid\)/);
  assert.match(waJs, /var bfHeadline = branchFairLens\(pid\);/);
  assert.match(waJs, /var bfHero = branchFairLens\(pid\);/);
});

check('Item 2b: word-action.js HERO_REPAINT includes pdx-bill-focus-changed', () => {
  const m = waJs.match(/var HERO_REPAINT = \[[\s\S]*?\];/);
  assert.ok(m, 'HERO_REPAINT array found');
  assert.match(m[0], /'pdx-bill-focus-changed'/);
});

check('Item 2c: word-action.js runtime branchFairLens returns active lens pct and guards absence', () => {
  const sandbox = {
    window: {
      PDXVotingRecord: { billFocusLens: () => 'focused' },
      PDXBranchFair: {
        lensScores: () => ({
          all: { pct: 43, word: 'Mostly contradicts' },
          focused: { pct: 60, word: 'Mixed record' },
          bundled: { pct: 47, word: 'Mostly contradicts' },
        }),
      },
    },
  };
  const helperMatch = waJs.match(/function activeBillLens\(\)[\s\S]*?function branchFairLens\(pid\)[\s\S]*?\n  \}/);
  assert.ok(helperMatch, 'Extracted activeBillLens + branchFairLens');
  const ctx = vm.createContext(sandbox);
  const resFocused = vm.runInContext(helperMatch[0] + '; branchFairLens("fetterman");', ctx);
  assert.equal(resFocused.pct, 60);
  assert.equal(resFocused.lens, 'focused');
  sandbox.window.PDXVotingRecord.billFocusLens = () => 'all';
  const resAll = vm.runInContext('branchFairLens("fetterman");', ctx);
  assert.equal(resAll.pct, 43);
  sandbox.window.PDXVotingRecord.billFocusLens = () => 'bundled';
  const resBundled = vm.runInContext('branchFairLens("fetterman");', ctx);
  assert.equal(resBundled.pct, 47);
  delete sandbox.window.PDXBranchFair;
  const resAbsent = vm.runInContext('branchFairLens("fetterman");', ctx);
  assert.equal(resAbsent, null);
});

// ── Item 3: Preview catch (#1963 Rural Ag Issue File) ──────────────────────
const coJs = readText('compass-overlay.js');
const ifJs = readText('issue-file.js');

check('Item 3a: compass-overlay.js skips/hides #pdx-compass-standalone-strip on Issue File pages', () => {
  assert.match(coJs, /function isIssueFileSurface\(\)/);
  assert.match(coJs, /\/\^\\\/\(i\|issue\)\(\\\/\|\$\)\/\.test\(p\)/);
  assert.match(coJs, /if \(isIssueFileSurface\(\)\) \{\s*var existingWrap = doc\.getElementById\('pdx-compass-standalone-strip'\);/);
  assert.match(coJs, /wrap\.setAttribute\('data-pdx-hidden-issue', '1'\)/);
});

check('Item 3b: issue-file.js repaint() preserves data-d1-lawon, data-d1-stanceon, and .pdxif-body.scrollTop', () => {
  const m = ifJs.match(/function repaint\(\) \{[\s\S]*?\n  \}/);
  assert.ok(m, 'repaint() found');
  assert.match(m[0], /prevLaw = prevSec \? \(prevSec\.getAttribute\('data-d1-lawon'\)/);
  assert.match(m[0], /prevStance = prevSec \? \(prevSec\.getAttribute\('data-d1-stanceon'\)/);
  assert.match(m[0], /nextSec\.setAttribute\('data-d1-lawon', prevLaw\)/);
  assert.match(m[0], /nextSec\.setAttribute\('data-d1-stanceon', prevStance\)/);
  assert.match(m[0], /scroller\.scrollTop = prevScroll/);
});

// ── Item 4: Compass voice intent parsing ───────────────────────────────────
check("Item 4a: detectCompassEntityNavIntent strips \"I want to see Trump's profile\"", () => {
  const intent = detectCompassEntityNavIntent("I want to see Trump's profile");
  assert.ok(intent, 'nav intent detected');
  assert.match(intent.target.toLowerCase(), /trump/);
});

check("Item 4b: resolveCompassEntityNavigation resolves \"I want to see Trump's profile\" to /p/trump", () => {
  const jump = resolveCompassEntityNavigation("I want to see Trump's profile");
  assert.ok(jump && jump.entity_jump, 'jump resolved');
  assert.equal(jump.entity_jump.route, '/p/trump');
  assert.equal(jump.stage_directions.navigate.route, '/p/trump');
});

check("Item 4c: resolveCompassEntityNavigation resolves \"can i look up Thomas Massie's profile\" to /p/massie", () => {
  const jump = resolveCompassEntityNavigation("can i look up Thomas Massie's profile");
  assert.ok(jump && jump.entity_jump, 'jump resolved');
  assert.equal(jump.entity_jump.route, '/p/massie');
  assert.equal(jump.stage_directions.navigate.route, '/p/massie');
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
