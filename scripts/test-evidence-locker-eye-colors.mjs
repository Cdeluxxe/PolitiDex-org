#!/usr/bin/env node
/**
 * Regression test for Video #5 smoke-test fixes:
 *  1. Top bar ticker says "All-Seeing Eye" (not "Compass") in compass-overlay.js & index.html
 *  2. Evidence Locker Category dropdown (#el-f-category) uses canonical 13 Core Topics
 *     in canonical PDXIssueColors order with "core:<key>" values, and _renderTopics()
 *     colors every sub-topic chip via canonical PDXIssueColors.skin()
 *  3. Evidence Locker BY ISSUE cards (_issueCardHtml / _issueGateways) apply canonical
 *     PDXIssueColors branch colors + canonical core topic label, with matching CSS in app-2.css
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

const compassJs = read('compass-overlay.js');
const indexHtml = read('index.html');
const lockerJs = read('evidence-locker.js');
const evidenceHtml = read('evidence.html');
const app2Css = read('app-2.css');

let passed = 0;
function check(cond, msg) {
  assert.ok(cond, msg);
  passed++;
}

// 1. Top bar ticker label
check(
  compassJs.includes('<span class="pdx-co-topstrip-who">All-Seeing Eye</span>'),
  'compass-overlay.js topstrip-who should say All-Seeing Eye'
);
check(
  !compassJs.includes('<span class="pdx-co-topstrip-who">Compass</span>'),
  'compass-overlay.js topstrip-who must not say Compass'
);
check(
  indexHtml.includes('<span class="pdx-co-topstrip-who">All-Seeing Eye</span>'),
  'index.html topstrip-who should say All-Seeing Eye'
);
check(
  !indexHtml.includes('<span class="pdx-co-topstrip-who">Compass</span>'),
  'index.html topstrip-who must not say Compass'
);

// 2. Category dropdown uses canonical 13 core topics in canonical PDXIssueColors order with core:<key> values
const popIdx = lockerJs.indexOf("var catSel = document.getElementById('el-f-category');");
check(popIdx !== -1, 'el-f-category population block exists');
const popSlice = lockerJs.slice(popIdx, popIdx + 1400);
check(popSlice.includes('window.CORE_NATIONAL_ISSUES'), 'el-f-category uses CORE_NATIONAL_ISSUES');
check(popSlice.includes('Ccat.sortByTopic'), 'el-f-category sorts by canonical PDXIssueColors.sortByTopic');
check(popSlice.includes("o.value = 'core:' + c.key;"), 'el-f-category sets core:<key> option values');
check(
  !lockerJs.includes("cat.value = (_state.category && _state.category.indexOf('core:') === 0) ? '' : _state.category"),
  'el-f-category sync no longer clears core:<key> values'
);

// 2b. _renderTopics() colors sub-topic chips via PDXIssueColors.skin
const rtIdx = lockerJs.indexOf('function _renderTopics()');
check(rtIdx !== -1, '_renderTopics exists');
const rtSlice = lockerJs.slice(rtIdx, rtIdx + 3500);
check(rtSlice.includes('C.skin(skinKey)'), '_renderTopics resolves parentSkin via PDXIssueColors.skin');
check(rtSlice.includes('C.skin(k).attr || parentSkin'), '_renderTopics colors each sub-topic chip via PDXIssueColors.skin');
check(evidenceHtml.includes('.el-topic[data-ic="on"]'), 'evidence.html styles .el-topic[data-ic="on"]');
check(
  evidenceHtml.includes('.el-topic--all:not([data-ic="on"])'),
  'evidence.html scopes .el-topic--all gold fallback to :not([data-ic="on"])'
);

// 3. BY ISSUE cards (_issueGateways & _issueCardHtml) use canonical PDXIssueColors & core label
const gwIdx = lockerJs.indexOf('function _issueGateways()');
const icIdx = lockerJs.indexOf('function _issueCardHtml(g)');
check(gwIdx !== -1 && icIdx !== -1, '_issueGateways and _issueCardHtml exist');
const gwSlice = lockerJs.slice(gwIdx, icIdx);
const icSlice = lockerJs.slice(icIdx, icIdx + 1700);
check(gwSlice.includes('window.coreIssueForKey(it.issueKey)'), '_issueGateways resolves canonical core issue');
check(icSlice.includes('window.PDXIssueColors'), '_issueCardHtml reads window.PDXIssueColors');
check(icSlice.includes('window.coreIssueForKey(g.key)'), '_issueCardHtml resolves canonical core topic label');
check(icSlice.includes("C.skin(g.key).attr"), '_issueCardHtml applies PDXIssueColors.skin');
check(icSlice.includes("<button type=\"button\" class=\"el-issue-card\"' + sk +"), '_issueCardHtml injects skin attribute on .el-issue-card');
check(app2Css.includes('.el-issue-card[data-ic="on"]'), 'app-2.css styles .el-issue-card[data-ic="on"]');
check(app2Css.includes('.el-issue-card[data-ic="on"] .el-ig-cat'), 'app-2.css styles .el-issue-card[data-ic="on"] .el-ig-cat pill');

console.log(`✓ evidence-locker-eye-colors: ${passed} assertions passed`);
