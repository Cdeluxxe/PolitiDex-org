#!/usr/bin/env node
/**
 * test-nav-motto.mjs — "POWERED BY THE TRUTH" in the homepage top bar.
 *
 * The phone bar has empty space between the compact PDX mark and the
 * bell / account / menu. The motto fills that gap, and it has to look
 * like BOUND BY TRUTH under the hero wordmark: same condensed caps,
 * same letter-spacing, and the same gold → white → blue fade — no red.
 *
 * The fade is a shared class (.pdx-truth-fade / --pdx-truth-fade) whose
 * stops are the ones the pre-image hero lockup in scripts/logo-pass-fold.mjs
 * already used, so the two cannot drift.
 *
 *   node scripts/test-nav-motto.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.error('  ✗ ' + msg); } };
function must(cond, msg) {
  if (!cond) {
    console.error(`\n  ⚠ STALE TEST: ${msg}\n    Re-read the nav / fade class before trusting a green run.\n`);
    process.exit(2);
  }
}

const HTML = read('index.html');
const CSS = read('app.css');
const FOLD = read('scripts/logo-pass-fold.mjs');

const navStart = HTML.indexOf('<nav id="pdx-topnav"');
must(navStart !== -1, 'the nav lost its id');
const navEnd = HTML.indexOf('</nav>', navStart);
const NAV = HTML.slice(navStart, navEnd);

must(NAV.includes('class="pdx-nav-motto"'), 'the motto box is no longer in #pdx-topnav');
must(/--pdx-truth-fade\s*:/.test(CSS) && /\.pdx-truth-fade\s*\{/.test(CSS),
  'the shared Bound by Truth fade class or variable is gone from app.css');

/* ── 1 · MARKUP: in the bar, between the two groups, decorative ─────────── */
ok(/class="pdx-nav-motto"/.test(NAV), 'the motto lives inside #pdx-topnav');
ok(/aria-hidden="true"/.test(NAV.match(/<div class="pdx-nav-motto"[^>]*>/)[0]),
  'the motto is decorative (aria-hidden)');
ok(/Powered by the Truth/.test(NAV), 'the line is "Powered by the Truth" (CSS uppercases it)');
ok(!/Powdered/i.test(NAV), 'the typo "Powdered" did not sneak in');

const iLeftEnd = NAV.indexOf('<!-- ── RIGHT:');
const iMotto = NAV.indexOf('class="pdx-nav-motto"');
const iBell = NAV.indexOf('id="wc-bell"');
ok(iMotto > 0 && iMotto < iLeftEnd && iBell > iLeftEnd,
  'the motto sits between the left brand group and the right controls');

ok(/class="pdx-truth-fade /.test(NAV) || /class="pdx-truth-fade"/.test(NAV) || /class="[^"]*\bpdx-truth-fade\b/.test(NAV),
  'the motto uses the shared .pdx-truth-fade class, not a one-off colour');
ok(/font-condensed/.test(NAV.slice(iMotto, iMotto + 280)),
  'the motto keeps the condensed face Bound by Truth used');
ok(/uppercase/.test(NAV.slice(iMotto, iMotto + 280)),
  'the motto is uppercase, like BOUND BY TRUTH');

/* Only on this homepage bar — inner pages do not share #pdx-topnav. */
const mottoCount = (HTML.match(/class="pdx-nav-motto"/g) || []).length;
ok(mottoCount === 1, `exactly one motto in index.html (found ${mottoCount})`);

/* ── 2 · FADE: same stops as the historical BOUND BY TRUTH lockup ───────── */
const foldGrad = FOLD.match(/linear-gradient\(90deg,#f5c842,#ffffff,#60a5fa\)/);
must(foldGrad, 'logo-pass-fold.mjs no longer carries the Bound by Truth gradient this test pins against');
const fadeVar = CSS.match(/--pdx-truth-fade\s*:\s*([^;]+);/);
must(fadeVar, '--pdx-truth-fade is not declared');
const fadeVal = fadeVar[1].replace(/\s+/g, '');
ok(fadeVal.includes('linear-gradient(90deg,#f5c842,#ffffff,#60a5fa)'),
  `--pdx-truth-fade is the Bound by Truth gradient (got ${fadeVar[1].trim()})`);
ok(/\.pdx-truth-fade\s*\{[^}]*background:\s*var\(--pdx-truth-fade\)/.test(CSS.replace(/\s+/g, ' ')),
  '.pdx-truth-fade paints with the shared variable, not a copied colour list');
ok(/\.pdx-truth-fade\s*\{[^}]*background-clip:\s*text/.test(CSS.replace(/\s+/g, ' ')),
  '.pdx-truth-fade clips the fade to the glyphs');
ok(!/\.pdx-truth-fade\s*\{[^}]*#c0152a/.test(CSS),
  'the fade class has no crimson/red stop');
ok(!/#pdx-topnav \.pdx-nav-motto[^}]*#c0152a/.test(CSS),
  'the motto rules have no crimson/red either');

/* ── 3 · FIT: one line, yields rather than shoving controls, hides tightly ─ */
const mottoCss = [];
const re = /#pdx-topnav \.pdx-nav-motto[^{]*\{[^}]*\}/g;
let m;
const cssFlat = CSS;
while ((m = re.exec(cssFlat))) mottoCss.push(m[0]);
ok(mottoCss.join(' ').includes('flex: 1 1 0') || /flex:\s*1\s+1\s+0/.test(cssFlat),
  'the motto is a zero-base flex item, so it cannot widen the bar\'s minimum');
ok(/#pdx-topnav \.pdx-nav-motto\s*\{[^}]*min-width:\s*0/.test(cssFlat),
  'min-width: 0 so a tight gap shrinks the motto, not the bell or hamburger');
ok(/#pdx-topnav \.pdx-nav-motto[^}]*white-space:\s*nowrap/.test(cssFlat) ||
   /#pdx-topnav \.pdx-nav-motto > \.pdx-truth-fade\s*\{[^}]*white-space:\s*nowrap/.test(cssFlat),
  'the motto stays on one line');
ok(/letter-spacing:\s*0\.3em/.test(cssFlat.match(/#pdx-topnav \.pdx-nav-motto > \.pdx-truth-fade\s*\{[^}]*\}/)?.[0] || ''),
  'letter-spacing matches the 0.3em Bound by Truth tracking when there is room');

ok(/@media \(max-width:\s*339px\)\s*\{\s*#pdx-topnav \.pdx-nav-motto\s*\{[^}]*visibility:\s*hidden/.test(cssFlat),
  'below about 340px the motto hides rather than wrapping badly');
ok(/@media \(min-width:\s*1024px\)\s*\{\s*#pdx-topnav \.pdx-nav-motto\s*\{[^}]*display:\s*none/.test(cssFlat),
  'the packed desktop bar hides the motto, so the two halves stay a tight seam');
ok(/pointer-events:\s*none/.test(cssFlat.match(/#pdx-topnav \.pdx-nav-motto\s*\{[^}]*\}/)[0]),
  'the motto is not a click target and cannot cover the brand or the bell');

/* The layout test counts HTML class min-w-0 boxes; do not add a fourth. */
const groups = [...NAV.matchAll(/<div class="([^"]*\bmin-w-0\b[^"]*)"/g)];
ok(groups.length === 3,
  `the motto does not add a fourth min-w-0 group (found ${groups.length})`);

if (fail) {
  console.error(`\n✗ nav-motto: ${fail} of ${pass + fail} assertions failed\n`);
  process.exit(1);
}
console.log(`✓ nav-motto: all ${pass} assertions passed`);
