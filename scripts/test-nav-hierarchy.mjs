#!/usr/bin/env node
/**
 * test-nav-hierarchy.mjs — the chrome tells a stranger there are TWO doors.
 *
 * test-top-nav-layout.mjs answers "where does each control sit". test-top-nav-weight
 * answers "how loudly does it speak". This file answers the question that comes
 * before either: HOW MANY THINGS IS THIS, and does the bar's answer match the
 * product's?
 *
 * THE MENTAL MODEL, stated once so the assertions have something to be measured
 * against. There are two doors and a router:
 *
 *   DOOR 1 — inspect a person, a claim, an issue, a record. Truth and receipts.
 *   DOOR 2 — build my ballot choices. The workspace.
 *   SEARCH — not a door. A router into a person, a claim → receipt, an issue, a
 *            bill, or my people.
 *
 * And one thing that is neither: 🏛️ WHO REPRESENTS ME is the FRONT STEP into
 * Door 2, and a path into person files. A step, not a door.
 *
 * WHAT WAS WRONG. The desktop bar's left group carried six items — three pills
 * and three ballot text links — where three of the six (Voter Hub, Your Ballot,
 * Local Issues) are VIEWS of the same ballot workspace that ⭐ Your Ballot
 * already opens. door2-spine.js says so in the product itself: it paints a
 * "this is a view of that workspace" header onto each of them. Four top-level
 * slots for one workspace is how a two-door product reads as a ten-module one.
 * The front step, meanwhile, was painted at full door weight — filled, glowing,
 * indistinguishable from the two doors beside it — so the bar's own answer to
 * "how many things is this" was, at a glance, six.
 *
 * WHAT THIS FILE HOLDS:
 *
 *   1. The primary list, desktop: exactly three items, in one order, and the
 *      first of them is a step rather than a door.
 *   2. The secondary list: the demoted views are nested, reachable, and quiet.
 *   3. The drawer mirrors the same hierarchy, with the same primary three.
 *   4. No third door in COPY — in the chrome, and on the homepage.
 *   5. The bar did not become a sitemap: no new top-level pills, no new gateways.
 *   6. Phase 0 labels stand, and the homepage claims no completeness.
 *
 * Source-level only: no browser, no network.
 */
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(new URL('.', import.meta.url).pathname, '..');
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.error('  ✗ ' + m); } };
const eq = (a, b, m) => ok(a === b, `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const must = (c, m) => {
  if (c) return;
  console.error(`\n  ⚠ STALE TEST: ${m}\n    The source this file reasons about has moved. Re-read it before trusting a green run.\n`);
  process.exit(2);
};
const section = t => console.log(`\n  ── ${t}`);

/* Two readings of the same document, used deliberately:
     VISIBLE — comments and <style> stripped. Every claim about what a READER is
       told runs on this, because the reasoning in this codebase lives in comments
       and a "no third door" grep that a comment can satisfy tests the prose.
     HTML — raw. Used only for structure and for the two landmark comments that
       are supposed to survive. */
const VISIBLE = HTML.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ');

const navAt = HTML.indexOf('<nav id="pdx-topnav"');
must(navAt > 0, 'the top nav lost its id');
const NAV = HTML.slice(navAt, HTML.indexOf('</nav>', navAt));
const eyeAt = NAV.indexOf('pdx-eye-row');
must(eyeAt > 0, 'the Eye row is gone; the toolbar slice has no end');
const ROW = NAV.slice(0, eyeAt);
const drawerAt = NAV.indexOf('id="mobileMenu"');
must(drawerAt > 0, 'the mobile drawer is gone from the nav');
const DRAWER = NAV.slice(drawerAt);

/* The left group is the primary list. It ends at ✊ Mandate, which is the first
   control painted in the right-hand half — the same seam test-top-nav-layout.mjs
   measures the overlap across.

   THE SEAM IS AN ADDRESS NOW, NOT A FRAGMENT. The three-room split gave the
   People's Mandate its own document, so this button navigates to /mandate
   instead of jumping to #agenda on the front page. Only the href moved: the
   button is the same button, in the same seat, still the first control of the
   right-hand half, and every assertion below about what is LEFT of it is
   unchanged. Pinning the old fragment here would have demanded the lane move
   back into index.html. */
const seamAt = ROW.indexOf('<a href="/mandate"');
must(seamAt > 0, 'the ✊ Mandate button is gone; the left-group slice has no end');
const LEFT = ROW.slice(0, seamAt);
/* #hero is the 🏠 brand lockup — a home link and the document's own logo, not an
   entry in the primary list. Excluded by name so the list below is the three
   things a reader is being asked to choose between. */
const isNavItem = href => href !== '#hero';

/* ═══════════════════════════════════════════════════════════════════════════
   1 · THE PRIMARY LIST — three items, one order, one of them a step
   ═══════════════════════════════════════════════════════════════════════════ */
section('1 · desktop primary: front step, Door 1, Door 2 — and nothing else');

/* Door 2's address is a PATH, not a hash. The fourth split gave the ballot
   workspace its own document, so the third item in the primary list is a real
   navigation to /ballot rather than an in-page jump. The matcher has to accept
   both forms or the list reads as two items and every order assertion below it
   goes vacuous. */
const leftHrefs = [...LEFT.matchAll(/<a href="((?:#|\/)[\w/-]*)"/g)].map(m => m[1])
  .filter(isNavItem).filter(h => h !== '/');
/* The front step names the band's own document (/reps) since the three tools
   left the front page; the order is the same argument. */
eq(leftHrefs.join(' → '), '/reps → #say-vs-do → /ballot',
  'the left group is exactly the front step, then Door 1, then Door 2, in that order');

/* The ORDER is the argument, not decoration. The front step comes first because a
   stranger's first question is "who are my people", and it feeds Door 2. Door 1
   precedes Door 2 because the record is what a ballot choice is made OF. */
ok(leftHrefs.indexOf('/reps') === 0, 'the front step is read first');
ok(leftHrefs.indexOf('#say-vs-do') < leftHrefs.indexOf('/ballot'),
  'and the record comes before the ballot built out of it');

/* Rank, expressed as paint. Two doors are filled; the step is outlined. Asserted
   from both directions so "quieter" can never silently become "gone". */
const step = (LEFT.match(/<a href="\/reps"[\s\S]*?<\/a>/) || [])[0] || '';
must(step, 'the front step is gone from the primary list');
ok(!/linear-gradient|box-shadow/.test(step), 'the front step wears no door paint — no fill, no glow');
ok(/border:1\.5px solid/.test(step) && /px-3 py-1\.5/.test(step),
  'but keeps a visible outline and full pill geometry — a step you can still see and hit');
for (const door of ['#say-vs-do', '/ballot']) {
  const d = (LEFT.match(new RegExp('<a href="' + door + '"[\\s\\S]*?</a>')) || [])[0] || '';
  must(d, `${door} is gone from the primary list`);
  ok(/linear-gradient/.test(d), `${door} is filled — it is a door`);
  ok(/box-shadow:0 0 16px/.test(d), `and glows at rest`);
}

/* ═══════════════════════════════════════════════════════════════════════════
   2 · THE SECONDARY LIST — nested, reachable, quiet
   ═══════════════════════════════════════════════════════════════════════════ */
section('2 · the Explore panel is grouped problem → solution → action, duplicates removed');

/* '#your-ballot' is no longer on this list, and its absence is the point. It was
   a view of the ballot workspace WHEN the workspace was a band on this page. The
   fourth split made Door 2 its own document at /ballot, so that row's address
   became the same address as the primary Door 2 entry — one label, one href,
   twice in one menu. A demoted duplicate of the door is not a nested view; it is
   the second product this pass exists to remove. What is left on this list are
   the two surfaces that are still surfaces on this page.
   The front-door slim-down then moved both off this page too: the Voter Hub is
   /ballot and Local Issues is /stances. The rows keep their labels and their
   rank; they are matched by href AND label, because /ballot is also the Door 2
   pill and a bare href match would find the pill. */
/* THE LOOP (Loop nav 4/7). The Explore panel and the drawer are grouped the way
   the site's argument runs: see the problem (the record), see the solution (the
   People's Mandate), take action (who represents you, your ballot, writing to
   your rep). Rows that only repeated another row's address under a second label
   were removed rather than nested: Local Issues and Hot Topics both opened
   /stances beside "Issues & Stances", Government Contracts opened /money beside
   "Follow the Money", and "Say vs. Do" repeated the Find the Record pill. */
const rowOf = (src, href, label) => (src.match(new RegExp(
  '<a href="' + href + '"(?:(?!</a>)[\\s\\S])*?' + label + '[\\s\\S]*?</a>')) || [])[0] || '';
const DEMOTED = [['#voter-hub', '/ballot', 'Voter Hub']];
for (const [old, href, label] of DEMOTED) {
  ok(!LEFT.includes('href="' + old + '"'), `${old} is no longer a top-level item in the bar`);
  ok(!rowOf(LEFT, href, label), `${label} is no longer a top-level item in the bar`);
  ok(!HTML.includes('href="' + old + '"'), `nothing links ${old} any more — that section left the page for ${href}`);
}
ok(!HTML.includes('href="#local-issues"'), 'nothing links #local-issues any more');
const HD = '<div class="pdx-navmenu__hd">Take action</div>';
const hdAt = ROW.indexOf(HD);
ok(hdAt > 0, 'the Explore panel has a "Take action" group');
must(hdAt > 0, 'the Take action group heading is missing — the nesting assertions below cannot run');
const GROUP = ROW.slice(hdAt, ROW.indexOf('pdx-navmenu__sep', hdAt));
for (const [, href, label] of DEMOTED) {
  const row = rowOf(GROUP, href, label);
  ok(!!row, `${href} (${label}) is still reachable, as a row in that group`);
  ok(/pdx-navmenu__item/.test(row), `${href} is a menu item at menu rank`);
  ok(!/box-shadow|linear-gradient/.test(row), `${href} carries no door paint at its new rank`);
}
ok(!!rowOf(GROUP, '#pdx-take-action', 'Contact Your Rep'), 'Take action carries the Contact Your Rep row');
/* The action group is FIRST in the panel: a visitor who came for their ballot
   should not have to read past the archive to find it. */
const problemHd = ROW.indexOf('<div class="pdx-navmenu__hd">See the problem</div>');
const solutionHd = ROW.indexOf('<div class="pdx-navmenu__hd">See the solution</div>');
ok(problemHd > hdAt, 'the Take action group is listed ahead of the record rows');
ok(solutionHd > problemHd, 'and See the solution follows See the problem');
const SOL = ROW.slice(solutionHd, ROW.indexOf('</a>', solutionHd) + 4);
ok(!!rowOf(SOL, '/mandate', "People's Mandate"), "See the solution opens the People's Mandate");
ok(!/Explore &amp; Discover<\/div>/.test(ROW), 'the old "Explore & Discover" group heading is gone');
for (const [href, label] of [['/stances', 'Local Issues'], ['/stances', 'Hot Topics'],
                             ['/money', 'Government Contracts'], ['#say-vs-do', 'Say vs. Do']]) {
  ok(!rowOf(NAV.slice(0, drawerAt), href, label), `the duplicate "${label}" row is gone from the desktop menus`);
}
eq((NAV.slice(0, drawerAt).match(/<a href="\/stances"/g) || []).length, 1,
  'the desktop menus open /stances from one row, "Issues & Stances"');

/* The demoted rows must not have quietly become a fourth pill somewhere else. */
const PILL = 'font-condensed font-700 text-xs tracking-widest uppercase px-3 py-1.5 rounded-lg';
eq((ROW.match(new RegExp(PILL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length, 3,
  'the row still carries exactly three pill-weight controls');

/* ═══════════════════════════════════════════════════════════════════════════
   3 · THE DRAWER MIRRORS THE SAME LOOP
   ═══════════════════════════════════════════════════════════════════════════ */
section('3 · the mobile drawer tells the same story, in the same order');

const labels = [...DRAWER.matchAll(/<div class="mnav-group-label">([^<]+)<\/div>/g)].map(m => m[1].trim());
ok(labels.length >= 2, `the drawer is grouped (${labels.length} headings)`);
ok(/^Pick Your Path$/i.test(labels[0]),
  `the drawer's FIRST heading is "Pick Your Path" (got "${labels[0]}")`);

/* The primary group: three lanes in loop order. See the problem (bills, the eye,
   the evidence locker), See the solution (the People's Mandate), Take action
   (reps, contact your rep, ballot). The bills tile carries a query
   (?mode=legislation), which this href pattern skips. */
const g1From = DRAWER.indexOf(`<div class="mnav-group-label">${labels[0]}</div>`);
const g1To = DRAWER.indexOf('<div class="mnav-group-label">', g1From + 10);
const G1 = DRAWER.slice(g1From, g1To);
const g1Hrefs = [...G1.matchAll(/<a href="((?:#|\/)[\w/-]*)"/g)].map(m => m[1]).filter(h => h !== '/');
eq(g1Hrefs.join(' → '), '#say-vs-do → /evidence → /mandate → /reps → #pdx-take-action → /ballot',
  'the drawer\'s primary group runs problem → solution → action');
ok(G1.includes('href="/library?mode=legislation"'), 'and the problem lane opens with the bills');
eq((G1.match(/class="mnav-lane /g) || []).length, 3, 'the primary group is exactly three lanes');
eq([...G1.matchAll(/<div class="mnav-lane-head">([^<]+)<\/div>/g)].map(m => m[1]).join(' / '),
  'See the problem / See the solution / Take action', 'the lanes are named for the loop');
eq(labels.filter(l => /^Pick Your Path$/i.test(l)).length, 1, 'and there is only one primary group');

/* Duplicates are gone from the drawer, and Mandate moved up out of the footer. */
for (const [href, label] of [['/ballot', 'Voter Hub'], ['/stances', 'Local Issues'], ['/stances', 'Hot Topics'],
                             ['#say-vs-do', 'Say vs. Do'], ['/money', 'Contracts &amp; Spending']]) {
  ok(!rowOf(DRAWER, href, label), `the duplicate "${label}" tile is gone from the drawer`);
}
eq((DRAWER.match(/<a href="\/evidence"/g) || []).length, 1, 'the drawer opens the Evidence Locker from one tile');
const FOOT = DRAWER.slice(DRAWER.indexOf('<div class="mnav-footer">'));
ok(!FOOT.includes('href="/mandate"'), 'the Mandate link left the drawer footer for the solution lane');
ok(g1Hrefs.length === 6, `the primary group is small: ${g1Hrefs.length} path-only hrefs + bills`);

/* ═══════════════════════════════════════════════════════════════════════════
   4 · NO THIRD DOOR, IN ANY COPY A READER SEES
   ═══════════════════════════════════════════════════════════════════════════ */
section('4 · no third door — and the front step never claims to be one');

for (const bad of [/three doors/i, /third door/i, /\bdoor 3\b/i,
                   /the record door/i, /the ballot door/i, /the lookup door/i]) {
  ok(!bad.test(VISIBLE), `no visible copy invents a third door (${bad})`);
}
/* Search is a router, not a door. */
for (const bad of [/search door/i, /door.{0,12}search/i]) {
  ok(!bad.test(VISIBLE), `search is not framed as a door (${bad})`);
}
/* The front step's own title attribute describes a lookup, not a destination. */
const stepTitle = (step.match(/title="([^"]*)"/) || [])[1] || '';
ok(stepTitle.length > 10, 'the front step explains itself on hover');
ok(!/\bdoor\b/i.test(stepTitle), 'and does not call itself a door');

/* The landmark comments that carry the rule are still there — this is the record
   of WHY the bar is shaped this way, and it must not be lost to a reflow. */
ok(/TWO DOORS, ONE FRONT STEP/.test(HTML),
  'the row\'s anchor comment still states the rule it is built on');
ok(/THREE PILLS/.test(HTML),
  'and still records that three pills were never three doors — the count that used to mislead');

/* ═══════════════════════════════════════════════════════════════════════════
   5 · THE BAR IS NOT A SITEMAP
   ═══════════════════════════════════════════════════════════════════════════ */
section('5 · no new top-level pills, no new gateways, nothing grew');

eq((ROW.match(/class="pdx-navmenu"/g) || []).length, 3, 'still three gateway menus, not four');
eq((ROW.match(/class="nav-link clr-voter/g) || []).length, 0,
  'no loose ballot text links left in the row');
eq((ROW.match(/nav-mandate-btn/g) || []).length, 1, 'still one Mandate button — Mandate stays a side lane');
/* Total count of top-level interactive things in the row, as a ceiling. Six: three
   pills, three gateway triggers. Plus Mandate, the bell and the account cluster,
   which are chrome rather than product surfaces and are counted separately above. */
const gateways = [...ROW.matchAll(/<a[^>]*class="pdx-navmenu__btn/g)].length;
eq(gateways, 3, 'three gateway triggers');
eq(leftHrefs.length + gateways, 6,
  'six top-level product entries in the bar, down from nine — and none of them added');

/* Finance and Mandate are side lanes: neither may appear in the primary list. */
for (const bad of ['#follow-the-money', '#mandate', '#peoples-mandate']) {
  ok(!LEFT.includes('href="' + bad + '"'), `${bad} is not in the primary list — it is a side lane`);
}

/* ═══════════════════════════════════════════════════════════════════════════
   6 · PHASE 0 LABELS, AND NO COMPLETENESS CLAIM ON THE HOMEPAGE
   ═══════════════════════════════════════════════════════════════════════════ */
section('6 · the labels stand, and the homepage promises nothing it cannot show');

ok(/👁️ Find the Record<\/a>/.test(HTML), 'Door 1 is still labelled "Find the Record"');
eq((HTML.match(/👁️ Find the Record<\/a>/g) || []).length, 1,
  'in the bar; the drawer\'s eye tile sits in The Record lane as "Politicians"');
ok(/<a href="#say-vs-do" title="Find the Record[^"]*"[^>]*>👁️ Politicians<\/a>/.test(DRAWER),
  'and the drawer\'s eye tile still opens the eye, its tooltip still says Find the Record');
ok(!/Check a Claim<\/a>/.test(VISIBLE),
  'the retired "Check a Claim" label — which named a verdict the eye does not deliver — stays retired');
// Door 2's own name. It used to read "My Voting Team", which named a loyalty
// the picks do not carry — these are ballot picks, so the door says so. Two
// occurrences, the bar and the drawer, the same shape as Door 1 above.
ok(/⭐ Your Ballot<\/a>/.test(VISIBLE), 'Door 2 is still labelled "Your Ballot"');
eq((VISIBLE.match(/⭐ Your Ballot<\/a>/g) || []).length, 2,
  'in both the bar and the drawer, and nowhere else');
ok(!/My Voting Team<\/a>/.test(VISIBLE),
  'the retired "My Voting Team" label — which called a ballot a team — stays retired');

/* The hero is the first thing a stranger reads, and it may not promise coverage
   the record does not have. These are the exact shapes the welcome copy was
   corrected for; the homepage must not reintroduce them. */
const heroAt = HTML.indexOf('<section id="hero"');
must(heroAt > 0, 'the hero section is gone');
const HERO_VISIBLE = VISIBLE.slice(VISIBLE.indexOf('<section id="hero"'),
  VISIBLE.indexOf('</section>', VISIBLE.indexOf('<section id="hero"')))
  .replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
for (const bad of [
  /every politician[^.]{0,60}\b(gets?|has|earns?|receives?)\b/i,
  /all \d{2,} (members|politicians|lawmakers)/i,
  /\bcomplete\b[^.]{0,20}\brecord\b/i,
  /every (vote|bill|record) (ever|we|is) (tracked|covered)/i,
  /100% of/i,
  /\bfully? (tracked|covered|documented)\b/i,
]) {
  ok(!bad.test(HERO_VISIBLE), `the hero claims no completeness (${bad})`);
}
/* And it names no metric ahead of the record. */
for (const bad of [/Accountability Score/i, /Integrity Score/i, /Truth Score/i]) {
  ok(!bad.test(HERO_VISIBLE), `the hero invents no second score (${bad})`);
}

console.log('');
if (fail) {
  console.error(`✗ nav hierarchy: ${fail} of ${pass + fail} assertions failed\n`);
  process.exit(1);
}
console.log(`✓ nav hierarchy: all ${pass} assertions passed — two doors plus a front step, the menus ` +
            `grouped problem → solution → action, the drawer mirrors the bar, no third door in any copy\n`);
