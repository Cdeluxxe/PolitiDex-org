#!/usr/bin/env node
// test-eye-sitewide.mjs — the All-Seeing Eye loader on profile, issue, Evidence Locker and bill pages.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(join(root, f), 'utf8');
let pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; console.log('  ok   ' + msg); }
  else { fail++; console.log('  FAIL ' + msg); }
}

const pages = ['person.html', 'issue.html', 'evidence.html', 'bill.html'];
const sitewideTag = /<script\b[^>]*\bsrc=["']\/?all-seeing-eye-sitewide\.js["'][^>]*>/i;
const directTag = /<script\b[^>]*\bsrc=["']\/?all-seeing-eye\.js["'][^>]*>/i;

for (const page of pages) {
  const html = read(page);
  const hits = html.match(new RegExp(sitewideTag.source, 'gi')) || [];
  ok(hits.length === 1, page + ' includes all-seeing-eye-sitewide.js exactly once (got ' + hits.length + ')');
  ok(!directTag.test(html), page + ' does not load all-seeing-eye.js directly');
  ok(/<script\b[^>]*\bsrc=["']\/?compass-overlay\.js["'][^>]*>/i.test(html), page + ' still loads compass-overlay.js');
}

const js = read('all-seeing-eye-sitewide.js');
ok(js.includes('On this profile'), 'all-seeing-eye-sitewide.js includes the "On this profile" section');
ok(/data-eyesw-profile/.test(js), 'all-seeing-eye-sitewide.js marks the profile section (data-eyesw-profile)');
ok(js.includes('Ask Compass'), 'all-seeing-eye-sitewide.js includes the "Ask Compass" handoff');
ok(/data-eyesw-ask/.test(js), 'all-seeing-eye-sitewide.js marks the Ask Compass button (data-eyesw-ask)');
ok(/function\s+askCompass\s*\(/.test(js), 'all-seeing-eye-sitewide.js defines the askCompass handoff');

// Strip comments before checking that the top strip is never mounted.
const code = js.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
ok(!code.includes('pdx-compass-topstrip'), 'all-seeing-eye-sitewide.js never mounts #pdx-compass-topstrip (outside comments)');
ok(!/id=["']pdx-compass-topstrip/.test(js), 'all-seeing-eye-sitewide.js markup has no #pdx-compass-topstrip element');
ok(/all-seeing-eye\.js/.test(js), 'all-seeing-eye-sitewide.js lazy-loads all-seeing-eye.js on open');

console.log('\n' + (fail ? 'FAIL' : 'PASS') + ': ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
