/* test-gov-contracts-mobile.mjs — the Government Contracts overlay scrolls on a phone,
   /money#wealth-leaderboard holds its landing, and the wealth cards use chips.

   REPORTED: on a phone the "GOVERNMENT CONTRACTS" overlay showed no results and would not
   scroll. Cause: the overlay was a fixed flex column whose ONLY scroller was the result list
   (flex:1; overflow-y:auto) under ~680px of header, notes and stacked dropdowns — on a short
   phone viewport the list got 0–200px, so it looked empty and had nothing to scroll.
   Fix pinned here: the overlay itself is the one scroller, sized by the visible viewport. */
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let passed = 0; const fails = [];
const ok = (c, m) => { if (c) passed++; else fails.push(m); };

const gc = read('gov-contracts.js');
const overlay = /\.gcx-overlay\{([^}]*)\}/.exec(gc)?.[1] || '';
ok(/overflow-y:auto/.test(overlay), 'overlay must own the scroll (overflow-y:auto)');
ok(/height:100vh;height:100dvh/.test(overlay), 'overlay is sized by the visible viewport (100vh then 100dvh)');
ok(/overscroll-behavior:contain/.test(overlay), 'overlay contains its scroll chain');
const list = /\.gcx-list\{([^}]*)\}/.exec(gc)?.[1] || '';
ok(!/overflow/.test(list) && !/flex:1/.test(list), 'the result list must not be a second, squeezable scroller');
const shell = /\.gcx-shell\{([^}]*)\}/.exec(gc)?.[1] || '';
ok(!/height:100%/.test(shell) && !/flex-direction:column/.test(shell), 'the shell must not be a fixed-height flex column');
ok(/\.gcx-bar\{position:sticky;top:0/.test(gc), 'the close button stays reachable (sticky bar)');
ok(/clamp\(2\.5rem,11\.5vw,4rem\)/.test(gc), 'the heading is enlarged');
const iList = gc.indexOf('id="gcx-list"'), iAbout = gc.indexOf('class="gcx-about"');
const iSub = gc.indexOf('Where a large share'), iNote = gc.indexOf('Figures are rounded and approximate');
ok(iList > 0 && iAbout > iList && iSub > iList && iNote > iList, 'both explanatory paragraphs sit AFTER the results');
ok(/id="gcx-active"/.test(gc) && /data-gcx-drop/.test(gc), 'active filters render as removable chips');
ok(/No contract records are loaded right now/.test(gc), 'an honest empty state exists for an empty dataset');
ok(/pointer:coarse/.test(gc), 'no search auto-focus (keyboard) on touch devices');
ok(/document\.body\.style\.overflow = 'hidden'/.test(gc) && /document\.body\.style\.overflow = ''/.test(gc), 'body lock set on open and released on close');

const mr = read('money-room.js');
ok(/'#wealth':\s*'wealth-leaderboard'/.test(mr) && /holdHash\(\);/.test(mr), 'money-room re-seats #wealth-leaderboard (and #wealth) after the page settles');
ok(/behavior: 'instant'/.test(mr), 'the re-seat does not smooth-scroll through the whole page');
ok(/id="wealth-leaderboard"/.test(read('money.html')), 'money.html still has the #wealth-leaderboard section');

const wl = read('wealth-lane.js');
for (const l of ['Before Office', 'Current Net Worth', '$ Change', '% Change']) ok(wl.includes(`wlChip('${l}'`), `${l} renders as a chip`);
ok(/border-radius:999px/.test(/function wlChip[\s\S]*?\n  }/.exec(wl)?.[0] || ''), 'wlChip is a pill');

ok(/id = 'wl-asof'/.test(wl) && /No as-of date is recorded/.test(wl), 'wealth board states honestly that it has no as-of date');

ok(/window\.PDXMoneyDelta/.test(wl) && /deltaTone/.test(wl), 'wealth-lane publishes the shared gain/loss convention');
ok(/pdx-delta-gain/.test(wl) && /pdx-delta-loss/.test(wl), 'change chips wear the gain-green / loss-red classes');
ok(/wlChip\('\$ Change'[^\n]*d\.color/.test(wl) && /wlChip\('% Change'[^\n]*d\.color/.test(wl),
  '$ Change and % Change chips use the direction tone, not the accountability palette');
ok(/getStatusInfo/.test(wl) && /s\.stripe/.test(wl) && /s\.label/.test(wl),
  'accountability stripe and badge still use getStatusInfo (red = concern)');
ok(/class="pdx-wl-hero-delta"/.test(wl) && /pdx-wl-hero-delta[\s\S]*?color:\$\{d\.color\}/.test(wl),
  'the top-right big % uses the gain/loss tone, not the green/yellow/red concern palette');
ok(/dollarChange > 0 \? '▲'/.test(wl) && /dollarChange < 0 \? '▼'/.test(wl) && wl.includes('${arrow ?'),
  'an up arrow sits next to a gain, a down arrow next to a loss, and flat gets no arrow');
ok(!/2\.2rem;line-height:1;color:\$\{s\.color\}/.test(wl),
  'the hero % no longer inherits the concern colour');
ok(/buildSparklineSVG\(p\.sparkHistory, s\.color\)/.test(wl),
  'the trend sparkline still uses the accountability colour');
const appCss = read('app.css');
ok(/--pdx-delta-gain:\s*#3ee08a/.test(appCss) && /--pdx-delta-loss:\s*#ff8080/.test(appCss),
  'app.css declares the shared delta tokens');
ok(/\[data-pdx-delta-on="light"\]/.test(appCss) && /#0f7a45/.test(appCss) && /#b42318/.test(appCss),
  'light-surface delta modifier uses darker ink for contrast');

if (fails.length) { console.log(`✗ gov-contracts-mobile: ${fails.length} failed, ${passed} passed\n` + fails.map(f => '   ✗ ' + f).join('\n')); process.exit(1); }
console.log(`✓ gov-contracts-mobile: all ${passed} assertions passed`);
