/* ═══════════════════════════════════════════════════════════════════════════
   test-who-represents-me.mjs — the representative-lookup front door
   ────────────────────────────────────────────────────────────────────────────
   "Who represents me" is the single most useful question this site can answer
   for someone who has never been here, and for a long time the answer lived
   underneath a flow named after something else. The lookup was real, it worked,
   and it was reachable — but only by a visitor who already believed PolitiDex
   could answer the question, and who therefore went to a section called "build
   your voting team" to find out. A first-time visitor had no reason to.

   This file pins the entry-point pass that fixed it. Four things have to stay
   true, and each of them is a way the fix could quietly rot:

     · THE FRONT DOOR EXISTS, ABOVE THE FOLD, IN THE HTML. The cold state is
       static markup — headline, supporting line, the three-step story and the
       primary CTA. An entry point that is painted by a deferred module is
       exactly the kind of thing that stops being an entry point the first time
       the module fails to load. Section 1 reads it out of index.html.

     · IT IS REACHABLE FROM THE CHROME, ON BOTH FORM FACTORS. A homepage band
       only helps someone who is on the homepage and scrolling. Section 2 pins
       the desktop pill and the mobile menu entry, and that both route through
       the one shared action rather than each inventing their own.

     · THERE IS ONE RESOLVER, NOT TWO. The Voter Hub's "who represents you now"
       strip and this new band answer the same question on the same page. A
       homepage that named a different member than the Hub would be worse than
       no homepage entry at all, so both read window.pdxRepsForMe(). Section 4
       drives that resolver; section 5 drives the band against it.

     · TEAM BUILDER IS STILL THERE, AND STILL DEEPER. The brief was to reorder
       the story, not to replace the destination. Section 3 checks the builder
       survived intact and gained a step-① way back, and section 6 checks the
       band never claims a score, a verdict or a party frame — everything it
       says about a record is said on the profile it opens, under that surface's
       existing lane rules.

   Sections:
     1. The front door is in the HTML, above Door 1, cold-state and all
     2. Chrome: the desktop pill, the mobile entry, one shared action
     3. Team Builder survived, and gained a step-① door back
     4. Driven: one resolver, and it never drops a level it could not resolve
     5. Driven: the band paints cold, warm, honestly partial, and non-Utah
     6. No scores, no verdicts, no party framing, and real thumb targets
     7. Statewide coverage, measured against the real shipped roster
   ═══════════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

let passed = 0;
const failures = [];
const ok = (cond, msg) => { if (cond) passed++; else failures.push(msg); };
const eq = (a, b, msg) => ok(a === b, `${msg}\n    expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const has = (hay, needle, msg) => ok(hay.indexOf(needle) !== -1, msg);
const lacks = (hay, needle, msg) => ok(hay.indexOf(needle) === -1, msg);
// A probe whose target was renamed makes every assertion built on it vacuously
// true. That is a broken harness, not a passing contract — exit loudly.
const must = (cond, msg) => {
  if (cond) { passed++; return; }
  console.error(`\n✗ who-represents-me: STALE HARNESS — ${msg}\n`);
  process.exit(2);
};

const HTML = read('index.html');
const WRM = read('who-represents-me.js');
const VHL = read('voter-hub-location.js');

// The copy the brief specified, quoted once so every entry point below is
// checked against the same string rather than against its own paraphrase.
const CTA = '📍 See who represents me';
const LEAD = 'Find the officials with power over you';
// The nav entries carry a DIFFERENT line from the band. The band is already
// headed "SEE WHO REPRESENTS ME", so its lead only has to finish the sentence;
// a nav pill has three words of label and has to sell the whole spine — your
// seats, and the field running for each one — because it is the first click of
// the election path and not only a lookup. Both are checked, neither is assumed
// to be the other.
const NAV_LEAD = 'who holds power over you';

// ═════════════════════════════════════════════════════════════════════════════
// 1 · The front door is in the HTML, above Door 1, cold-state and all
// ═════════════════════════════════════════════════════════════════════════════
const secAt = HTML.indexOf('<section id="who-represents-me"');
must(secAt !== -1, 'index.html no longer contains the #who-represents-me section — everything below is vacuous');
const secEnd = HTML.indexOf('</section>', secAt);
const SEC = HTML.slice(secAt, secEnd);

// Placement is the whole point: a band a visitor has to hunt for is the buried
// path this pass exists to replace. It sits under the hero and above Door 1.
const heroAt = HTML.indexOf('id="hero"');
const doorAt = HTML.indexOf('id="pdx-door-truth"');
must(heroAt !== -1 && doorAt !== -1, 'index.html no longer has both #hero and #pdx-door-truth to position against');
ok(secAt > heroAt,
  'front door: the lookup band is above the hero, which is not a placement anyone designed — it\n' +
  '    belongs in the first content slot beneath it');
// PHASE 2 (homepage slim-down): the band left the front door's scroll and is a
// CLOSED TOOL in the hidden work layer (#pdx-door-work), opened by its nav
// entry's fragment or by pdxShowTool. It is no longer positioned against Door 1;
// what is held instead is that it is still in this document, closed rather than
// deleted, and that every way in still opens it.
const workAt = HTML.indexOf('<div id="pdx-door-work"');
must(workAt !== -1, 'index.html no longer has the #pdx-door-work layer the closed tools live in');
ok(secAt > workAt && secAt > doorAt,
  'front door: the lookup band is no longer inside the #pdx-door-work layer, below Door 1');
has(HTML.slice(secAt, HTML.indexOf('>', secAt)), 'hidden data-pdx-tool-surface="who-represents-me"',
  'front door: the band is not a closed tool surface (hidden + data-pdx-tool-surface) — it would paint\n' +
  '    into the slimmed front door');
has(HTML, "'who-represents-me': 'who-represents-me'",
  'front door: the door script\'s TOOL_OF map no longer opens the band from #who-represents-me');
has(HTML, 'window.pdxShowTool = showTool;',
  'front door: pdxShowTool is no longer exported, so bring() cannot open the band');

// Cold state is static. If the headline or the CTA ever moves into the module,
// a visitor whose deferred script 404s sees an empty band where the entry was.
has(SEC, 'SEE WHO <span class="wrm-accent">REPRESENTS ME</span>',
  'front door: the headline is not in the markup — the band no longer states the service at first paint');
has(SEC, LEAD,
  'front door: the supporting line no longer says what the lookup is for; "see who represents me"\n' +
  '    alone does not tell a cold visitor these are the people with power over them');
has(SEC, 'then see their records',
  'front door: the supporting line dropped the handoff to records, so the band promises a list and\n' +
  '    not accountability — the bridge to Door 1 is the reason this sits where it sits');
// ── THE BAND'S PRIMARY CONTROL IS THE LOCATION SETTER ────────────────────────
// It used to be a "📍 See who represents me" button in the cold row, which
// scrolled to this band and opened a picker — a control whose whole job was to
// go and fetch the thing the reader was already looking at. The setter itself
// now sits at the top of the band, so the button is the setter's own and the
// two copies of it in the cold row are gone. The property this file was
// defending is unchanged and still asserted: the entry point is STATIC markup
// in index.html, so a visitor whose deferred module 404s still has a way in.
has(SEC, 'id="wrm-locbar"',
  'front door: the one location setter is not in the band\'s static markup. A setter painted by a\n' +
  '    deferred module is an entry point that quietly stops existing when that module 404s');
ok(SEC.indexOf('id="wrm-locbar"') < SEC.indexOf('id="wrm-reps"'),
  'front door: the seat list is above the location setter. Location, then seats — a reader who has not\n' +
  '    said where they vote meets an empty list before the one control that can fill it');
has(SEC, '>📍 Set my location<',
  'front door: the setter lost its typed-address door, which is the one that works for a reader who\n' +
  '    refuses geolocation and cannot find their block on a map');
has(SEC, '>🌐 Detect<',
  'front door: the setter lost its Detect door');
has(SEC, '>🗺️ Change on map<',
  'front door: the setter lost its map door');
has(SEC, '>🗺️ Change location<',
  'front door: the setter offers no control once a location IS set, so a reader who moved or mistyped\n' +
  '    has no way back');
ok(!/>\s*📍 See who represents me\s*</.test(SEC),
  'front door: the band carries a second location CTA alongside the setter. One setter — a button that\n' +
  '    scrolls to the control directly above it is how a page ends up with three of them');
has(SEC, 'Free public service',
  'front door: the band no longer says this is a public service, which is the line that stops it\n' +
  '    reading as a ballot toy');
has(SEC, 'No account needed',
  'front door: the band no longer says the lookup is free of a signup, which is the first thing a\n' +
  '    wary visitor assumes it is not');

// The reordered story, stated rather than inferred.
has(SEC, 'Find who represents you', 'front door: step ① is gone from the three-step story');
has(SEC, 'Inspect their records', 'front door: step ② is gone — records are what step ① is FOR');
has(SEC, 'Work your ballot', 'front door: step ③ is gone, so the band no longer bridges into the ballot at all');
ok(SEC.indexOf('Find who represents you') < SEC.indexOf('Inspect their records')
  && SEC.indexOf('Inspect their records') < SEC.indexOf('Work your ballot'),
  'front door: the three steps are out of order — find → inspect → build IS the reorder this pass\n' +
  '    delivered, and any other sequence puts the buried path back');
ok(/Work your ballot<\/strong><em>Optional/.test(SEC),
  'front door: step ③ no longer marks the ballot optional, so the band reads as a funnel into a\n' +
  '    slate builder rather than a lookup service that happens to offer one');

// Coverage honesty in the cold state: name the levels, name which ones resolve
// from a state alone, and name what is not one. The band answers nationally for
// statewide seats and in Utah only for district seats, and a cold visitor is told
// which is which BEFORE they type an address — otherwise "see who represents me"
// promises a full ballot everywhere.
has(SEC, 'U.S. Senate and Governor',
  'front door: the scope note no longer names the statewide seats, which are the ones the band can\n' +
  '    resolve for every state — a visitor outside Utah has no idea it will answer for them at all');
// AND THE TWO DISTRICT STORIES ARE NOW DIFFERENT STORIES, which is the whole
// point of splitting this sentence: the U.S. House is mapped in every state, and
// the two legislative chambers are mapped in Utah alone. A single clause naming
// all three together was true while none of them travelled; it now under-promises
// the federal seat to 49 states and DC, and a visitor told their U.S. House row
// needs lines we do not have will not bother typing an address.
has(SEC, 'U.S. House',
  'front door: the scope note no longer names the federal district seat, so "see who represents\n' +
  '    me" implies every level of government');
has(SEC, 'every state',
  'front door: the scope note no longer says the U.S. House is mapped everywhere, so a visitor\n' +
  '    outside Utah reads the band as a Utah tool and never sets an address');
has(SEC, 'State Senate and State House',
  'front door: the scope note no longer names the two legislative seats, so their blank rows\n' +
  '    outside Utah arrive unannounced');
has(SEC, 'Utah so far',
  'front door: the scope note no longer confines the legislative maps to Utah, so it promises\n' +
  '    two rows it cannot fill anywhere else');
has(SEC, 'district lines',
  'front door: the scope note no longer says the district seats need district lines, so a blank row\n' +
  '    outside Utah reads as missing data rather than an unmapped boundary');
has(SEC, 'we say so where we don',
  'front door: the scope note dropped its admission about local offices — a lookup that silently\n' +
  '    omits a mayor is a completeness claim it cannot back');

// The module that paints the warm state is actually wired up.
has(HTML, '<script src="/who-represents-me.js"',
  'front door: who-represents-me.js is not loaded by index.html, so the band never leaves cold state');
// The tag may precede the section in source order only if it is deferred —
// either way the module runs after the section is parsed.
ok(HTML.indexOf('<script src="/who-represents-me.js"') > secAt ||
   HTML.indexOf('<script src="/who-represents-me.js" defer>') !== -1,
  'front door: the module is loaded before the section it paints into');
has(SEC, 'id="wrm-reps"', 'front door: the host the module paints the resolved reps into is gone');
has(SEC, 'aria-labelledby="wrm-title"', 'front door: the band is an unlabelled region to a screen reader');

// ═════════════════════════════════════════════════════════════════════════════
// 2 · Chrome: the desktop pill, the mobile entry, one shared action
// ═════════════════════════════════════════════════════════════════════════════
// Both form factors were named in the brief. A homepage band alone leaves the
// lookup unreachable from every other page position a visitor might be at.
const navEntries = HTML.match(/<a href="#who-represents-me"[^>]*>[^<]*<\/a>/g) || [];
eq(navEntries.length, 2,
  'chrome: there are not exactly two nav entries for the lookup — the requirement is one in the\n' +
  '    desktop bar and one in the mobile menu');
for (const [i, entry] of navEntries.entries()) {
  const where = i === 0 ? 'desktop pill' : 'mobile menu entry';
  has(entry, 'Who Represents Me', `chrome: the ${where} no longer says what it does`);
  has(entry, 'window.pdxFindMyReps()',
    `chrome: the ${where} does not call the shared action, so it can drift from the homepage CTA\n` +
    '    and land the visitor somewhere the other entry points do not');
  has(entry, 'event.preventDefault()',
    `chrome: the ${where} lets the anchor jump fire alongside the handler, which fights the\n` +
    '    handler\'s own smooth scroll');
  has(entry, NAV_LEAD,
    `chrome: the ${where} has no title explaining the lookup — the label alone is a section name,\n` +
    '    not an offer');
}
// The mobile one has to shut the menu behind it, or the visitor scrolls to a
// band they cannot see under a full-screen overlay.
has(navEntries[1], "getElementById('mobileMenu').classList.add('hidden')",
  'chrome: the mobile entry does not close the menu, so the lookup happens behind the overlay');

// The desktop bar has a documented width limit. Adding a pill without removing
// one is how that bar silently starts wrapping at 1280px.
const navBlock = HTML.slice(HTML.indexOf('THREE PILLS'), HTML.indexOf('THREE PILLS') + 6000);
must(HTML.indexOf('THREE PILLS') !== -1,
  'index.html no longer documents the nav pill structure — the ordering claim below is unanchored');
// Phase 3 nested #voter-hub into the Explore panel on the other side of the bar,
// so it is no longer the thing the lookup pill has to come before. The claim being
// tested is unchanged — the lookup is the FIRST item in the left group — so it is
// now read against the two doors that follow it, which are the only items left.
ok(navBlock.indexOf('#who-represents-me') < navBlock.indexOf('#say-vs-do'),
  'chrome: the lookup pill is no longer first in the desktop bar — the front step comes before Door 1,\n' +
  '    and the bar\'s own comment says so');
// Door 2's pill carries the workspace's own address now (href="/ballot") rather
// than an in-page anchor; the ordering claim is unchanged.
ok(navBlock.indexOf('#say-vs-do') < navBlock.indexOf('"/ballot"'),
  'chrome: Door 1 no longer precedes Door 2 in the left group');

// ═════════════════════════════════════════════════════════════════════════════
// 3 · Team Builder survived, and gained a step-① door back
// ═════════════════════════════════════════════════════════════════════════════
// The brief was explicit: do not replace Team Builder. It stays the deeper step.
// PHASE 2 (homepage slim-down): the visible Voter Hub — the Team Builder
// (#my-politicians), its "start one step earlier" strip (#myteam-findreps) and
// the #start-here banner with it — left the homepage for /ballot, the ballot
// workspace's own document. What is held now: the homepage does not carry a
// second copy of the builder, every old fragment forwards to the workspace,
// and the deeper step is still reachable from the bar under its own name.
lacks(HTML, 'id="my-politicians"',
  'team builder: the builder section is back on the homepage — it lives on /ballot');
lacks(HTML, 'id="myteam-findreps"',
  'team builder: the "start one step earlier" strip is back on the homepage without its builder');
lacks(HTML, 'class="sh-cta-primary',
  'start-here: the deleted start-here banner is back on the homepage');
for (const frag of ['voter-hub', 'my-politicians', 'start-here']) {
  has(HTML, `'${frag}': '/ballot'`,
    `team builder: an old #${frag} link is no longer forwarded to /ballot — a bookmark lands on a homepage without it`);
}
ok((HTML.match(/⭐ Your Ballot/g) || []).length >= 2,
  'team builder: the builder lost its nav entries, so the deeper step became the buried one');
ok((HTML.match(/<a href="\/ballot"/g) || []).length >= 2,
  'team builder: the bar no longer opens the ballot workspace at /ballot');
// The strip it carried is gone, so its retirement hook must be guarded — a
// location change on the homepage must not throw on the missing sync.
has(VHL, "typeof window._myteamFindRepsSync === 'function'",
  'team builder: the location sync calls the retired strip\'s sync unguarded, and the strip is gone');
const BALLOT_DOC = read('ballot.html');
has(BALLOT_DOC, 'ballot-workspace.js',
  'team builder: /ballot no longer loads the workspace the homepage builder was moved into');

// ═════════════════════════════════════════════════════════════════════════════
// 4 · Driven: one resolver, and it never drops a level it could not resolve
// ═════════════════════════════════════════════════════════════════════════════
// voter-hub-location.js is one long IIFE that boots against the live page, so
// the resolver is sliced out and driven directly. The slice starts at the
// statewide-seat helper rather than at pdxRepsForMe itself, because the two U.S.
// Senate rows and the Governor row resolve through it — slicing below it would
// leave every statewide assertion below silently blank and vacuously "honest".
const swFrom = VHL.indexOf('var _pdxStatewideCache = {};');
const resFrom = VHL.indexOf('window.pdxRepsForMe = function ()');
const resTo = VHL.indexOf('window._vhSyncDistrictStrip = function()', resFrom);
must(swFrom !== -1 && swFrom < resFrom,
  'voter-hub-location.js no longer defines the _pdxStatewideCache/_pdxStatewideSeats block above\n' +
  '  pdxRepsForMe — the statewide seats (U.S. Senate, Governor) have no resolver');
must(resFrom !== -1 && resTo > resFrom,
  'voter-hub-location.js no longer defines window.pdxRepsForMe above _vhSyncDistrictStrip — the\n' +
  '  shared-resolver contract this whole pass rests on is gone');
const RESOLVER = VHL.slice(swFrom, resTo);

// THE SECOND RENDERER IS RETIRED, AND THAT IS WHAT IS PINNED NOW.
// This used to require that _vhSyncDistrictStrip CONSUME the resolver rather
// than keep a private copy of the district walk, on the reasoning that two
// surfaces deriving districts separately is the failure mode worth a test. It
// was the right worry and the wrong remedy: sharing a resolver made the two
// renderers agree about NUMBERS while they went on disagreeing about WORDS, and
// the words are where the defect lived — the strip printed "Not resolved yet"
// over a State House seat the district map had already placed, because its copy
// predates who-represents-me.js learning to tell "no district for you" from
// "your district, no member on file".
//
// The stronger form of "do not derive it twice" is "do not render it twice". The
// strip is a stub: it empties any host a cached document still carries and
// forwards to the one owner for the five guarded callers that speak its name.
// So the pins below are the shape of its absence — no roster read, no seat row,
// no compare strip, no second spelling of any gap — plus the one thing it must
// still do.
const STRIPFN = (() => {
  const i = VHL.indexOf('window._vhSyncDistrictStrip = function()');
  must(i > 0,
    'voter-hub-location.js no longer defines _vhSyncDistrictStrip at all. Its five guarded callers —\n' +
    '  race-sheet.js twice, ballot-breakdown.js twice and this file\'s own location reaction — would\n' +
    '  then silently stop reaching the one roster on every location, pick and curated-area change');
  const j = VHL.indexOf('\n  };', i);
  return j < 0 ? VHL.slice(i) : VHL.slice(i, j + 5);
})();
lacks(STRIPFN, 'window.pdxRepsForMe()',
  'resolver: the retired strip reads the seat resolver again, which is how it came to hold a second\n' +
  '    roster in the first place. It has no rows left to fill');
lacks(STRIPFN, 'wrm-seatcompare',
  'resolver: the retired strip paints a Compare / Work-this-seat strip again — those live in the\n' +
  '    upper band and nowhere else');
lacks(STRIPFN, 'Not resolved yet',
  'resolver: the retired strip carries its own "NOT RESOLVED YET" copy again, in a file that is not\n' +
  '    the owner of the three-gap wording');
lacks(STRIPFN, 'Who Represents You Now',
  'resolver: a second "Who Represents You Now" card is back in voter-hub-location.js');
has(STRIPFN, 'PDXWhoRepresentsMe.sync',
  'resolver: the retired strip no longer forwards to the one roster, so a pick or a location change\n' +
  '    arriving through the old hook stops repainting the seat list');
// AND THE HOST IS GONE FROM THE DOCUMENT, not merely unfilled. A mount left in
// the page is a mount something repaints.
lacks(HTML, 'id="vh-district-strip"',
  'index.html carries the second roster\'s mount again — #vh-district-strip is the host the duplicate\n' +
  '    "Who Represents You Now" block was painted into');
has(WRM, 'window.pdxRepsForMe',
  'resolver: the homepage band stopped reading the shared resolver');

// The synthetic roster the driven resolver resolves statewide seats against. Two
// Senate seats and a Governor for Utah, plus the traps a lazy office-string match
// would fall into: a state senator, a lieutenant governor and a governor
// CANDIDATE, none of whom hold the seats being resolved.
const ROSTER_UT = {
  'ut-sen-a': { name: 'Sen Ay', office: 'U.S. Senator', state: 'Utah', party: 'R' },
  'ut-sen-b': { name: 'Sen Bee', office: 'U.S. Senate Majority Whip', state: 'Utah', party: 'R' },
  'ut-gov': { name: 'Gov Gee', office: 'Governor', state: 'Utah', party: 'R' },
  'ut-ltgov': { name: 'Lt Gov', office: 'Lieutenant Governor', state: 'Utah', party: 'R' },
  'ut-govcand': { name: 'Gov Hopeful', office: 'Governor Candidate', state: 'Utah', party: 'D' },
  'ut-statesen': { name: 'State Sen', office: 'Utah State Senator', state: 'UT District 6', party: 'R' },
  'p-house': { name: 'Blake Moore', party: 'R', office: 'U.S. Representative', state: 'Utah · UT-1' },
  'p-sen': { name: 'Todd Weiler', party: 'R', office: 'Utah State Senator', state: 'UT District 23' },
  'p-rep': { name: 'Ray Ward', party: 'R', office: 'Utah State Representative', state: 'UT District 17' },
  'p-old': { name: 'Old Member', party: 'R', office: 'U.S. Representative', state: 'Utah · UT-2' },
};

const mkResolverCtx = (over) => {
  const ctx = {
    console, Math, JSON, String, Array, Object, Number, Boolean, RegExp,
    _hasUserLocation: true,
    _currentVoterLocation: { state: 'Utah', city: 'Bountiful', county: 'Davis', district: '1' },
    CMP_DATA: ROSTER_UT,
    _pdxVoterBallot: () => ({
      districts: { house: '1', senate: '23', lower: '17' },
      byOffice: {
        representative: { incumbentPid: 'p-house' },
        state_senator: { incumbentPid: 'p-sen' },
        state_rep: { incumbentPid: 'p-rep' },
      },
    }),
    keyRacesRelevantData: () => ({ matched: true, label: 'Bountiful, Davis County', byRace: {} }),
    _pdxHouseRedistrict: () => ({ changed: false }),
    ...over,
  };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(RESOLVER, ctx, { filename: 'voter-hub-location.js[pdxRepsForMe]' });
  return ctx;
};

// The level model, stated once. Six seats in two classes: three that resolve from
// the STATE alone (both U.S. Senate seats and the Governor) and three that need
// district lines. Every assertion about ordering, counting and blanking below is
// measured against this list.
const KEYS = 'ussenate1,ussenate2,house,governor,statesenate,statehouse';
const byKey = (reps, k) => reps.levels.filter((l) => l.key === k)[0];

const full = mkResolverCtx().pdxRepsForMe();
eq(full.located, true, 'resolver: a located visitor is reported as unlocated');
eq(full.levels.length, 6,
  'resolver: the level list is not the six seats the band now resolves — two U.S. Senate, U.S. House,\n' +
  '    Governor, State Senate, State House');
eq(full.levels.map((l) => l.key).join(','), KEYS,
  'resolver: the levels are not in the order both surfaces render — federal statewide, federal\n' +
  '    district, then the state seats');
eq(byKey(full, 'house').distLabel, 'U.S. House · District 1',
  'resolver: the district label a visitor reads changed shape');
eq(full.levels.filter((l) => l.resolved).length, 6,
  'resolver: a fully-resolved Utah address did not resolve all six seats — Utah is the one state\n' +
  '    with curated districts AND a full statewide roster, so it is the case that must be complete');
eq(full.area, 'Bountiful, Davis County', 'resolver: the area label a visitor recognises is gone');
eq(full.districtsResolvable, true,
  'resolver: a Utah visitor is reported as having no resolvable districts, which would blank the\n' +
  '    three seats PolitiDex actually maps');

// Statewide rows carry no district and say which state they cover — that label is
// also the only thing telling the two Senate rows apart from each other.
for (const k of ['ussenate1', 'ussenate2', 'governor']) {
  const lv = byKey(full, k);
  eq(lv.statewide, true, `resolver: ${k} is not flagged statewide, so a renderer cannot tell it needs no district`);
  eq(lv.district, null, `resolver: ${k} carries a district number — a statewide seat has no district`);
  ok(lv.distLabel.indexOf('District') === -1,
    `resolver: ${k} prints the word "District" in its heading, which invites a reader to take the\n` +
    '    state name for a district number');
}
eq(byKey(full, 'ussenate1').distLabel, 'U.S. Senate · Utah',
  'resolver: the U.S. Senate row no longer names the state it covers, so the two Senate rows are\n' +
  '    indistinguishable from each other');
eq(byKey(full, 'governor').distLabel, 'Governor · Utah',
  'resolver: the Governor row no longer names the state it covers');
eq(byKey(full, 'governor').pid, 'ut-gov',
  'resolver: Governor resolved to something other than the office holder — "Lieutenant Governor" and\n' +
  '    "Governor Candidate" are in this roster precisely so a loose match shows up here');
eq([byKey(full, 'ussenate1').pid, byKey(full, 'ussenate2').pid].sort().join(','), 'ut-sen-a,ut-sen-b',
  'resolver: the two U.S. Senate rows did not resolve to the state\'s two senators. A sitting senator\n' +
  '    frequently carries a leadership title instead of "U.S. Senator" ("U.S. Senate Majority Whip"\n' +
  '    here), and matching only the plain title drops one of the two');
eq(byKey(full, 'house').statewide, false,
  'resolver: the U.S. House is flagged statewide — it is the federal seat that needs a district');

// The honesty case. A level with no officeholder must survive as an explicit
// unresolved entry, because a list of two reads as complete.
//
// THE THIN THING HERE IS THE BALLOT, NOT THE AREA. This fixture used to pair a
// one-office ballot with `matched: false`, which is a state the app cannot
// actually produce: the curated ballot resolves its area through
// _krCurrentLocationId(), so a ballot with a district in it is by construction a
// ballot for an area that matched. The resolver now says so out loud — it reads
// the curated tables only when an area really matched, because that helper ends
// `_krInferLocation() || 'davis'` and an unmatched reader was being handed Davis
// County's districts and incumbents as their own. So the area matches here (as
// it does in redrawnThin below) and the thinness is where this case always meant
// it to be: one office on the ballot, two seats with nobody in them.
const partial = mkResolverCtx({
  _pdxVoterBallot: () => ({
    districts: { house: '1' },
    byOffice: { representative: { incumbentPid: 'p-house' } },
  }),
  keyRacesRelevantData: () => ({ matched: true, label: 'Bountiful, Davis County', byRace: {} }),
}).pdxRepsForMe();
eq(partial.levels.length, 6,
  'resolver: an unresolved seat was DROPPED from the list — the remaining rows then read as the\n' +
  '    complete answer, which is precisely the fake completeness claim the brief forbids');
eq(partial.levels.filter((l) => l.resolved).length, 4,
  'resolver: the two state legislative seats with no officeholder still report themselves resolved\n' +
  '    (or the statewide seats stopped resolving when the curated ballot went thin)');
eq(byKey(partial, 'statesenate').pid, null, 'resolver: an unresolved level carries a stale pid');

// No location, and the national pseudo-location, both have to be legible to the
// band as "do not paint an answer".
const cold = mkResolverCtx({ _hasUserLocation: false }).pdxRepsForMe();
eq(cold.located, false, 'resolver: a visitor with no location is reported as located');
const nat = mkResolverCtx({ _currentVoterLocation: { state: 'National' } }).pdxRepsForMe();
eq(nat.national, true,
  'resolver: the national pseudo-location is not flagged, so the band would claim a nationwide\n' +
  '    visitor has three specific seats');
eq(nat.levels.filter((l) => l.resolved).length, 0,
  'resolver: the national pseudo-location resolved seats for somebody — "National" is not a state\n' +
  '    and has neither senators nor a governor of its own');

// Redistricting travels with the resolver, so both surfaces say the same thing —
// and what it may not do is give the reader a second answer to "which district am
// I in". The seat row carries the district THIS VOTER'S LOCATION RESOLVED, which
// is the district the Voting Districts strip prints one band away, paired with
// that district's member or with a blank.
//
// WHAT THIS REPLACED, because it was a deliberate rule and not an oversight. The
// resolver used to swap both halves of the House seat to the CURRENT map when the
// bridge reported a redrawn area: "who represents you right now" is the prior
// district until the new map takes effect, so a Layton voter got District 1 and
// UT-1's member. Internally consistent, and two contradictory district numbers on
// one screen — the strip said UT-2, the seat row said District 1 — with a name
// under the second one belonging to a district the reader is not in. On /ballot it
// degraded further: that document holds no record for the current-map member, so
// the swap took the district and dropped the name, printing "District 1 · not
// mapped" over a seat whose District 2 member the page had in memory. `redrawn` is
// still published for a surface that wants to add the current-map context in
// words; it is no longer allowed to change which seat this is.
const redrawn = mkResolverCtx({
  _pdxHouseRedistrict: () => ({
    changed: true,
    currentPid: 'p-old', currentDistrict: '2',
    ballotDistrict: '1', ballotIncumbentPid: 'p-house',
  }),
}).pdxRepsForMe();
eq(redrawn.redrawn, true, 'resolver: a redrawn House seat is no longer flagged to its callers');
eq(byKey(redrawn, 'house').pid, 'p-house',
  'resolver: a redrawn seat names the CURRENT-map member over the district this voter\'s location\n' +
  '    resolved — no UT-1 member on a UT-2 detect');
eq(byKey(redrawn, 'house').distLabel, 'U.S. House · District 1',
  'resolver: the redrawn row prints a district other than the one the location line prints, so one\n' +
  '    document tells the same reader two different House districts');

// And the blank-honest half of the same rule: a redrawn area whose ballot-district
// member we hold no record for leaves the NAME empty and the DISTRICT alone. The
// seat is still the seat this voter votes in; we simply have nobody for it yet.
//
// THE FIXTURE NAMES DISTRICT 4 NOW, AND THE CHANGE IS THE POINT. It used to say
// district 1 with an empty curated ballot, and read as a blank because the only
// lane that could name a Utah member was that ballot. The U.S. House pid is
// district-qualified in Utah too now — _pdxUsHouseSeat, the same lookup the
// other fifty places use — so district 1 is no longer thin at all: this
// roster's p-house holds UT-1 and the seat resolves to him whatever the curated
// tables do or do not carry, which is the correction and not a gap. District 4
// is the case the sentence above is actually about, and the case the 2026 map
// made real: a congressional district this reader has been placed in that the
// 119th-Congress roster holds no member for. The seat keeps the number and
// stays blank, and the row prints "District 4 — no member on file yet" over it.
const redrawnThin = mkResolverCtx({
  _pdxVoterBallot: () => ({ districts: { house: '4' }, byOffice: {} }),
  keyRacesRelevantData: () => ({ matched: true, label: 'Bountiful, Davis County', byRace: {} }),
  _pdxHouseRedistrict: () => ({
    changed: true,
    currentPid: 'p-old', currentDistrict: '2',
    ballotDistrict: '4', ballotIncumbentPid: null,
  }),
}).pdxRepsForMe();
eq(byKey(redrawnThin, 'house').pid, null,
  'resolver: with no record for the ballot district\'s member the row borrowed a member from\n' +
  '    somewhere instead of staying blank');
eq(byKey(redrawnThin, 'house').distLabel, 'U.S. House · District 4',
  'resolver: a blank House seat also lost its district — the reader can no longer see WHICH seat\n' +
  '    we have nobody for');

// AND THE OTHER HALF OF THAT CORRECTION, PINNED ON ITS OWN: a Utah reader whose
// curated ballot names NOBODY for the House still gets the member the roster
// keys to their district. This is the lane that did not exist before — Utah read
// the curated area's incumbent first and had no way to ask "who holds UT-1" —
// and it is the lane that makes the blank above honest rather than incidental.
const utahFromRoster = mkResolverCtx({
  _pdxVoterBallot: () => ({ districts: { house: '1' }, byOffice: {} }),
  keyRacesRelevantData: () => ({ matched: true, label: 'Bountiful, Davis County', byRace: {} }),
}).pdxRepsForMe();
eq(byKey(utahFromRoster, 'house').pid, 'p-house',
  'resolver: a Utah House seat whose curated ballot holds no incumbent stayed blank over a roster\n' +
  '    that keys that exact district — the district-qualified lookup is not being asked');
eq(byKey(utahFromRoster, 'house').distLabel, 'U.S. House · District 1',
  'resolver: the district-qualified Utah lookup changed which district the row is about');

// ── THE UNCURATED UTAH READER, WHOSE SEAT NUMBER IS STILL A SEAT NUMBER ─────
// The curated ballot is gated on a matched AREA, and that gate is right: an
// unmatched reader used to be handed Davis County's slate as their own. But it
// left a reader who had pinned their exact legislative districts in the finder
// with the numbers in their record and "no member on file yet" under them,
// while /voice named the sitting member for the same seat — it asks
// window.pdxSeatedMemberFor, a DISTRICT-keyed table that needs no area. The
// resolver asks it last now, with the district this record resolved, so the two
// surfaces answer HD-68 the same way. Vernal is the real case: Uintah County is
// not a curated area.
const uncurated = mkResolverCtx({
  _currentVoterLocation: {
    state: 'Utah', city: 'Vernal', county: 'Uintah',
    district: '1', stateSenateDistrict: '26', stateHouseDistrict: '68',
  },
  // No area, so no ballot — which is what an uncurated Utah county gets.
  _pdxVoterBallot: () => null,
  keyRacesRelevantData: () => ({ matched: false }),
  pdxSeatedMemberFor: (seat, n) => (seat === 'statehouse' && String(n) === '68' ? 'chew_h68'
    : (seat === 'statesenate' && String(n) === '26' ? 'p-sen' : null)),
}).pdxRepsForMe();
eq(byKey(uncurated, 'statehouse').district, '68',
  'resolver: the finder-pinned State House district did not survive into the level, so the lookup\n' +
  '    below has no seat number to ask about');
eq(byKey(uncurated, 'statehouse').pid, 'chew_h68',
  'resolver: an uncurated Utah reader with a pinned State House district got no member, over a\n' +
  '    district-keyed table that holds one. /voice names that member for the same seat, and two\n' +
  '    answers to "who holds HD-68" is the defect this lane closes');
eq(byKey(uncurated, 'statesenate').pid, 'p-sen',
  'resolver: the State Senate seat does not read the same district-keyed table as the State House,\n' +
  '    so one chamber resolves for this reader and the other does not');
eq(byKey(uncurated, 'statehouse').mapped, true,
  'resolver: Utah\'s legislative seats stopped being reported as mapped, which is a claim about our\n' +
  '    coverage and not about this reader');

// And the table is asked with THE DISTRICT THIS RECORD RESOLVED, never with the
// reader's area or the state: a seat it holds nobody for keeps the honest blank.
const uncuratedGap = mkResolverCtx({
  _currentVoterLocation: {
    state: 'Utah', city: 'Vernal', county: 'Uintah', district: '1', stateHouseDistrict: '68',
  },
  _pdxVoterBallot: () => null,
  keyRacesRelevantData: () => ({ matched: false }),
  pdxSeatedMemberFor: (seat, n) => (String(n) === '17' ? 'p-rep' : null),
}).pdxRepsForMe();
eq(byKey(uncuratedGap, 'statehouse').pid, null,
  'resolver: the district-keyed lookup answered for a district other than the one the reader is in,\n' +
  '    which is how a row names a real member of somebody else\'s seat');
eq(byKey(uncuratedGap, 'statehouse').district, '68',
  'resolver: a blank legislative seat lost its number, so the row can no longer say WHICH seat it\n' +
  '    holds nobody for');

// ═════════════════════════════════════════════════════════════════════════════
// 5 · Driven: the band paints cold, warm, and honestly partial
// ═════════════════════════════════════════════════════════════════════════════
const mkEl = (id) => {
  const attrs = {};
  return {
    id, innerHTML: '', _attrs: attrs,
    setAttribute: (k, v) => { attrs[k] = String(v); },
    removeAttribute: (k) => { delete attrs[k]; },
    getAttribute: (k) => (k in attrs ? attrs[k] : null),
    scrollIntoView() { this._scrolled = true; },
  };
};

// `picker: true` PUTS THE LOCATION FORM ON THE FIXTURE'S DOCUMENT, and that is
// now a meaningful difference rather than a detail. The picker moved to its own
// document, /find, so the band's openers ask the DOM whether the form is here
// before deciding what "open the picker" means: a modal over this page, or a
// navigation to the page that owns it. Both are driven below. The flag is
// removed before the rest of `over` is spread into the sandbox so it cannot
// arrive as a stray global the band could read.
const runBand = (over) => {
  const o = over || {};
  const picker = !!o.picker;
  const rest = { ...o };
  delete rest.picker;
  const sec = mkEl('who-represents-me');
  const host = mkEl('wrm-reps');
  // Deliberately NOT a wrm-locbar: with the form present and the bar absent the
  // band falls back to scrolling the section, which is what the assertions below
  // have always measured.
  const form = picker ? mkEl('change-location-form') : null;
  const timers = [];
  const ctx = {
    console, Math, JSON, String, Array, Object, Number, Boolean, RegExp,
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    document: {
      readyState: 'complete',
      getElementById: (i) => (i === 'who-represents-me' ? sec
        : (i === 'wrm-reps' ? host
        : (i === 'change-location-form' ? form : null))),
      addEventListener: () => {},
    },
    _hasUserLocation: true,
    _pdxPersonById: (pid) => ({
      'p-us1': { name: 'John Curtis', party: 'R', office: 'U.S. Senator' },
      'p-us2': { name: 'Mike Lee', party: 'R', office: 'U.S. Senator' },
      'p-house': { name: 'Blake Moore', party: 'R', office: 'U.S. Representative' },
      'p-gov': { name: 'Spencer Cox', party: 'R', office: 'Governor' },
      'p-sen': { name: 'Todd Weiler', party: 'R', office: 'State Senator' },
      'p-rep': { name: 'Ray Ward', party: 'R', office: 'State Representative' },
    }[pid] || null),
    _getPhotoUrl: () => '/img/x.jpg',
    // Local coverage is an ANSWER from compare-hub's window.pdxLocalSeatsForMe(),
    // not an inference from the state. The default here is a curated area WITH
    // local seats; the cases below override it to the two other states.
    pdxLocalSeatsForMe: () => ({
      resolved: true, ok: true, area: 'Bountiful, Davis County', county: 'Davis County',
      pids: ['loc-a', 'loc-b', 'loc-c'],
    }),
    ...rest,
  };
  // A location the band can READ and ASSIGN. With the picker on another
  // document the CTA is a navigation now, not a modal open, so a context with
  // no location at all would swallow the trip in the band's own try/catch and
  // read as "the tap did nothing" rather than failing honestly.
  const nav = [];
  ctx.location = {
    href: 'https://politidex.fyi/', pathname: '/', search: '', hash: '',
    assign: (u) => { nav.push(String(u)); },
  };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(WRM, ctx, { filename: 'who-represents-me.js' });
  return { ctx, sec, host, form, timers, nav };
};

// Cold: no resolver at all. The band must fall back to the static markup rather
// than paint half an answer.
const noRes = runBand({ pdxRepsForMe: undefined });
eq(noRes.host.innerHTML, '',
  'band: with no resolver present the band still painted something into the reps host — there is no\n' +
  '    valid partial state where a visitor sees rep rows and no way to have got them');
eq(noRes.sec.getAttribute('data-located'), null,
  'band: the band marked itself located without a resolver, which hides the static cold state and\n' +
  '    leaves an empty box where the entry point was');

// Cold: resolver present, no location. Same requirement.
const unloc = runBand({ pdxRepsForMe: () => ({ located: false, levels: [] }) });
eq(unloc.host.innerHTML, '', 'band: an unlocated visitor got rep rows');
eq(unloc.sec.getAttribute('data-located'), null,
  'band: an unlocated visitor lost the cold state, so there is no CTA to set a location with');

// Warm, in Utah: all six seats resolved — two statewide from the state alone,
// three district seats from mapped boundaries, and the Governor.
const SW = (key, label, color, pid) => ({
  key, label, tierLabel: label, color, statewide: true, district: null,
  distLabel: label + ' · Utah', pid, resolved: !!pid,
});
const LEVELS6 = [
  SW('ussenate1', 'U.S. Senate', '#f0abfc', 'p-us1'),
  SW('ussenate2', 'U.S. Senate', '#f0abfc', 'p-us2'),
  { key: 'house', label: 'U.S. House', tierLabel: 'U.S. House of Representatives', color: '#60a5fa', statewide: false, district: '1', distLabel: 'U.S. House · District 1', pid: 'p-house', resolved: true },
  SW('governor', 'Governor', '#fbbf24', 'p-gov'),
  { key: 'statesenate', label: 'State Senate', tierLabel: 'State Senate', color: '#a78bfa', statewide: false, district: '23', distLabel: 'State Senate · District 23', pid: 'p-sen', resolved: true },
  { key: 'statehouse', label: 'State House', tierLabel: 'State House', color: '#2dd4bf', statewide: false, district: '17', distLabel: 'State House · District 17', pid: 'p-rep', resolved: true },
];
const warm = runBand({
  pdxRepsForMe: () => ({ located: true, national: false, state: 'Utah', area: 'Bountiful, Davis County', redrawn: false, districtsResolvable: true, levels: LEVELS6 }),
});
const OUT = warm.host.innerHTML;
must(OUT.length > 0, 'the band painted nothing for a fully-resolved visitor — section 5 is vacuous');
eq(warm.sec.getAttribute('data-located'), '1',
  'band: the band did not mark itself located, so the cold CTA sits on top of the answer');
for (const n of ['John Curtis', 'Mike Lee', 'Blake Moore', 'Spencer Cox', 'Todd Weiler', 'Ray Ward']) {
  has(OUT, n, `band: ${n} is missing from the answer — the band resolved a seat and did not name it`);
}
has(OUT, 'U.S. House · District 1',
  'band: a row no longer states which district it is, so "your representative" is unverifiable');
// Every "U.S. House · District 1" style label the band paints, in order.
const rowLabels = (html) =>
  (html.match(/class="wrm-rowlevel"[^>]*>([^<]*)</g) || []).map((s) => s.slice(s.indexOf('>') + 1, -1));

has(OUT, 'U.S. Senate · Utah',
  'band: a statewide row no longer says which state it is for — a Senate seat is answered from the\n' +
  '    state alone, and saying so is what distinguishes it from a district row that needs boundaries');
const utLabels = rowLabels(OUT);
eq(utLabels.length, 6, 'band: the six rows did not each paint a seat label — the label assertions below are vacuous');
ok(!utLabels.some((l) => /U\.S\. Senate|Governor/.test(l) && /District/.test(l)),
  'band: a statewide row printed a district number — U.S. Senate and Governor are elected statewide\n' +
  '    and have no district, so any number there is invented: ' + JSON.stringify(utLabels));
eq((OUT.match(/See their record ›/g) || []).length, 6,
  'band: not every named official offers the record jump — the bridge from "my reps" to "their\n' +
  '    records" is the point of the band, and a name with no way through is a dead end');
eq((OUT.match(/window\.showProfile\(/g) || []).length, 12,
  'band: the six rows do not each carry BOTH a click and a keydown route into the profile, so\n' +
  '    the record jump is either a label rather than a control, or a control only a mouse can use');
has(OUT, 'Bountiful, Davis County',
  'band: the answer no longer says which area it is for, so a visitor cannot tell it used their address');
has(OUT, '6 of 6 seats resolved',
  'band: the coverage count is gone — it is what makes a partial answer legible as partial');
lacks(OUT, 'wrm-scopenote',
  'band: a visitor whose district seats DID resolve is still told the district seats cannot be\n' +
  '    resolved for them — the two-speed caveat only applies where it is true');

// The next actions, in the order the band promised: records first, team optional.
has(OUT, 'Compare them on an issue', 'band: the post-lookup step into issues is gone');
has(OUT, 'Work your ballot', 'band: the post-lookup bridge into the picks view is gone');
has(OUT, '(optional)',
  'band: working the ballot is no longer marked optional after the lookup, so the band funnels\n' +
  '    rather than offers');
ok(OUT.indexOf('Compare them on an issue') < OUT.indexOf('\u2b50 Work your ballot'),
  'band: the ballot step now precedes the record/issue step in the next actions — the whole reorder\n' +
  '    is that accountability comes before list-building');
has(OUT, 'My local officials',
  'band: the band no longer points at local offices at all, which turns its own scope note into a\n' +
  '    dead end rather than a handoff');
has(OUT, '(3)',
  'band: the local handoff no longer states how many local seats it will open. The count is what\n' +
  '    makes the promise checkable BEFORE the tap rather than after it');
lacks(OUT, 'wrm-localgap',
  'band: a visitor who HAS local seats is told local offices are not mapped for their area — the\n' +
  '    coverage note and the coverage button are mutually exclusive by definition');
has(OUT, 'Change my location',
  'band: there is no way to correct a wrong address from the answer');
has(OUT, "my-politicians",
  'band: the Team Builder bridge does not target the builder section');

// ── AND A PID FROM ANOTHER DISTRICT CANNOT SIT ON A ROW EITHER ──────────────
// A row is headed with a chamber and a number, and it used to name whoever
// `lv.pid` was. Inside Utah the resolver's first source for a legislative pid is
// the curated COUNTY slate, which is a file about an election in a county rather
// than a map of a district: Layton is SD-7, the Davis slate carries Jerry
// Stevenson of SD-6, and the row printed "Jerry Stevenson" under a District 7
// heading while /voice's board door beside it was Stuart Adams's.
//
// The pid now comes from district-voice.js's seatPidFor() — the ONE walk from a
// resolved level to the pid that may sit on its card, driven for real against the
// resolver, the district table and both roster dialects in
// test-voice-sitting-member.mjs section 8. What this asserts is the BAND's half
// of that contract: it asks the walk and prints the walk's answer, and it does
// not print the level's own pid behind the walk's back.
{
  const LV = LEVELS6.map((l) => (l.key === 'statesenate' ? { ...l, pid: 'p-rep' } : l));
  const corrected = runBand({
    pdxRepsForMe: () => ({ located: true, national: false, state: 'Utah', area: 'Bountiful, Davis County', redrawn: false, districtsResolvable: true, levels: LV }),
    PDXVoice: { seatPidFor: (lv) => (lv && lv.key === 'statesenate' ? 'p-sen' : ((lv && lv.pid) || '')) },
  });
  const C = corrected.host.innerHTML;
  must(C.length > 0, 'band: nothing painted for the corrected-pid visitor');
  has(C, 'Todd Weiler',
    'band: the State Senate row does not name the member the shared walk seated for District 23. The\n' +
    '    band reads lv.pid on sight again, which is how a District 6 member came to be printed under a\n' +
    '    District 7 heading');
  // THE SAME PAGE A CORRECT SET OF LEVELS WOULD HAVE PAINTED. Every name appears
  // exactly as often as it does on the warm answer above — the State House member
  // is not also on the senate row, and nobody was printed twice or lost.
  for (const nm of ['Todd Weiler', 'Ray Ward', 'Blake Moore']) {
    eq((C.match(new RegExp(nm, 'g')) || []).length, (OUT.match(new RegExp(nm, 'g')) || []).length,
      `band: ${nm} appears a different number of times than on an answer whose levels were right to\n` +
      '    begin with — the senate row printed the level pid the walk replaced, so one person holds two\n' +
      '    seats on one answer');
  }
  // AND THE WALK IS ASKED FOR EVERY ROW, not only the ones that look wrong.
  const asked = [];
  runBand({
    pdxRepsForMe: () => ({ located: true, national: false, state: 'Utah', area: 'Bountiful, Davis County', redrawn: false, districtsResolvable: true, levels: LEVELS6 }),
    PDXVoice: { seatPidFor: (lv) => { asked.push(lv && lv.key); return (lv && lv.pid) || ''; } },
  });
  // BOTH READERS OF A SEAT PID ASK IT: the six rows, and the six seats on the
  // shareable card — which prints a district label beside a name and would
  // otherwise carry the wrong member into somebody's messages.
  eq(new Set(asked).size, 6,
    'band: the shared walk was not asked for every seat — a seat that skips it is a seat that can still\n' +
    '    name the holder of another district');
  ok(asked.length >= 12,
    'band: one of the two seat-pid readers in this file stopped asking the walk (asked ' + asked.length +
    ' times for 6 seats) — the row and the shareable card must not answer differently');
  // AND A DOCUMENT WITHOUT THE HALLWAY STILL ANSWERS. index.html carries
  // district-voice.js, but a missing module is not a reason to blank a seat.
  const bare = runBand({
    pdxRepsForMe: () => ({ located: true, national: false, state: 'Utah', area: 'Bountiful, Davis County', redrawn: false, districtsResolvable: true, levels: LEVELS6 }),
    PDXVoice: undefined,
  });
  has(bare.host.innerHTML, 'Todd Weiler',
    'band: with no PDXVoice on the document the row blanked instead of falling back to the pid the\n' +
    '    resolver published — a missing hallway is a loading fact, not a vacancy');
  const broken = runBand({
    pdxRepsForMe: () => ({ located: true, national: false, state: 'Utah', area: 'Bountiful, Davis County', redrawn: false, districtsResolvable: true, levels: LEVELS6 }),
    PDXVoice: { seatPidFor: () => { throw new Error('boom'); } },
  });
  has(broken.host.innerHTML, 'Todd Weiler',
    'band: a throwing walk took the whole answer down with it instead of falling back to the\n' +
    '    resolver\'s own pid');
}

// ── ONE PERSON, TWO SPELLINGS, AND THE BAND JOINS THEM THE WAY /voice DOES ──
// The row's display record used to come from window._pdxPersonById alone, which
// reads CMP_DATA and is keyed by the CANONICAL pid. Nothing upstream promises
// one: a seat resolved out of a live PROFILES payload carries whatever document
// id that payload was filed under, and this repo has already ruled on those
// pairs — PDX_PROFILE_ALIAS says `scott_chew` is the retired key of the record
// filed under `chew_h68`, Utah House District 68. So a Vernal reader's State
// House row was painted as resolved, linked correctly, and headed with the raw
// id where the name goes, while /voice printed "Scott Chew" for the same seat
// from the same resolver.
//
// window.pdxRosterRec is the alias-aware join and /voice's personOf() asks it
// first. The band asks it first now too, so the two surfaces name the same
// person for one seat or neither of them does.
const HD68 = [{
  key: 'statehouse', label: 'State House', tierLabel: 'State House', color: '#2dd4bf',
  statewide: false, district: '68', distLabel: 'State House · District 68',
  pid: 'scott_chew', resolved: true,
}];
const aliasReps = () => ({
  located: true, national: false, state: 'Utah', area: 'Vernal, Uintah County',
  redrawn: false, districtsResolvable: true, levels: HD68,
});
const aliased = runBand({
  pdxRepsForMe: aliasReps,
  // The join, as the resolver publishes it: the retired spelling resolves to the
  // record the seat is actually filed under.
  pdxRosterRec: (pid) => (pid === 'scott_chew' || pid === 'chew_h68'
    ? { name: 'Scott Chew', party: 'R', office: 'Utah State Representative' } : null),
  // And the bundled reader that does not know it, which is the real shape of the
  // failure — CMP_DATA holds chew_h68 and has never held scott_chew.
  _pdxPersonById: (pid) => (pid === 'chew_h68'
    ? { name: 'Scott Chew', party: 'R', office: 'Utah State Representative' } : null),
});
has(aliased.host.innerHTML, 'Scott Chew',
  'band: a seat resolved under a retired spelling of a pid does not name the person it resolved.\n' +
  '    /voice names Chew for HD-68 from this same resolver; two surfaces, one seat, two answers');
lacks(aliased.host.innerHTML, '>scott_chew<',
  'band: the row prints the raw pid where the name goes. It is a real id and a real record address,\n' +
  '    which is exactly why printing it reads as a name rather than as a gap');

// AND THE LANE ORDER IS THE ORDER, not a fallback for an empty reply. A record
// that exists but carries no name must not win over the join that has one: that
// is the /voice rule (`named()` before `first`) and a thin row is what a partial
// payload looks like mid-merge.
const thinFirst = runBand({
  pdxRepsForMe: aliasReps,
  pdxRosterRec: (pid) => (pid === 'scott_chew'
    ? { name: 'Scott Chew', party: 'R', office: 'Utah State Representative' } : null),
  _pdxPersonById: () => ({ party: 'R', office: 'Utah State Representative' }),
});
has(thinFirst.host.innerHTML, 'Scott Chew',
  'band: a nameless display record from the bundled reader beat the named one from the roster join,\n' +
  '    so a mid-merge payload can blank a name the page already has');

// And with no named row on the document at all, THE PID IS NOT A LABEL. This
// used to print the id ("a name we have not loaded is a loading problem"), and
// that is how a Camelot reader's State House 14 row came to read "lisonbee_h14".
// The pid is the key: with a warm roster and no named row the seat says no
// member is on file, and while the roster is cold it says the name is loading.
// Neither prints the id where the name goes.
const noJoin = runBand({ pdxRepsForMe: aliasReps, _pdxPersonById: () => null });
lacks(noJoin.host.innerHTML, '>scott_chew<',
  'band: with no named row the seat printed its pid as the member\'s name — the pid is the key, not the label');
has(noJoin.host.innerHTML, 'no member on file',
  'band: with no named row and a warm roster the seat did not say no member is on file');
const noJoinCold = runBand({ pdxRepsForMe: aliasReps, _pdxPersonById: () => null, pdxRosterWarm: () => false });
lacks(noJoinCold.host.innerHTML, '>scott_chew<',
  'band: on a cold roster the seat printed its pid as the member\'s name');
has(noJoinCold.host.innerHTML, 'Loading name',
  'band: on a cold roster the nameless seat claimed an absence instead of a wait');
// AN ID IN THE NAME FIELD IS NOT A NAME EITHER. The resolver's pdxRosterName()
// is the one read of what may be printed for a pid; driven here as it publishes.
const idName = runBand({ pdxRepsForMe: aliasReps,
  _pdxPersonById: () => ({ name: 'scott_chew', party: 'R' }),
  pdxRosterName: (pid, held) => {
    const n = held && held.name ? String(held.name).trim() : '';
    return (n === pid || (/^[a-z0-9_]+$/.test(n) && /[_0-9]/.test(n))) ? '' : n;
  } });
lacks(idName.host.innerHTML, '>scott_chew<',
  'band: a record whose name field holds the pid was printed as a name');

// Honestly partial: one unresolved seat must be STATED. Note what this fixture
// actually is — LEVELS6's State Senate row carries District 23, so dropping its
// pid leaves a seat that IS located and has no member on file. That is the
// district-without-member case, and section 16 below is where its wording is
// pinned; here the concern is only that the gap is stated at all and counted.
const partialBand = runBand({
  pdxRepsForMe: () => ({
    located: true, national: false, state: 'Utah', area: 'Bountiful', redrawn: false, districtsResolvable: true,
    levels: LEVELS6.map((l) => (l.key === 'statesenate' ? { ...l, pid: null, resolved: false } : l)),
  }),
});
const POUT = partialBand.host.innerHTML;
has(POUT, 'no member on file yet',
  'band: an unresolved seat is rendered as nothing at all — the visitor then reads five rows as the\n' +
  '    complete answer, which is a completeness claim the data does not support');
has(POUT, 'State Senate',
  'band: the unresolved row does not even name which seat is missing, so the gap is invisible');
has(POUT, '5 of 6 seats resolved',
  'band: the count does not report the gap, so a partial answer prints as a whole one');
eq((POUT.match(/See their record ›/g) || []).length, 5,
  'band: the unresolved seat offers a record jump to a person who was never resolved');

// ── Outside Utah: statewide seats answered, district seats blank, and said so.
// This is the whole point of the change. A visitor in Columbus is inside the
// product's national coverage for Senate and Governor and outside its district
// coverage entirely, and the band has to render both halves of that truth
// without ever printing a Utah district number under an Ohio city.
const OHIO_LEVELS = [
  { ...SW('ussenate1', 'U.S. Senate', '#f0abfc', 'p-us1'), distLabel: 'U.S. Senate · Ohio' },
  { ...SW('ussenate2', 'U.S. Senate', '#f0abfc', null), distLabel: 'U.S. Senate · Ohio' },
  { key: 'house', label: 'U.S. House', tierLabel: 'U.S. House of Representatives', color: '#60a5fa', statewide: false, district: null, distLabel: 'U.S. House', pid: null, resolved: false },
  { ...SW('governor', 'Governor', '#fbbf24', 'p-gov'), distLabel: 'Governor · Ohio' },
  { key: 'statesenate', label: 'State Senate', tierLabel: 'State Senate', color: '#a78bfa', statewide: false, district: null, distLabel: 'State Senate', pid: null, resolved: false },
  { key: 'statehouse', label: 'State House', tierLabel: 'State House', color: '#2dd4bf', statewide: false, district: null, distLabel: 'State House', pid: null, resolved: false },
];
const oh = runBand({
  pdxRepsForMe: () => ({ located: true, national: false, state: 'Ohio', area: 'Columbus, Franklin County', redrawn: false, districtsResolvable: false, levels: OHIO_LEVELS }),
  // What the real resolver returns for Columbus: located, and no local roster.
  // Verified against compare-hub's own rendered local group.
  pdxLocalSeatsForMe: () => ({ resolved: true, ok: false, area: 'Columbus, Franklin County', county: 'Franklin County', pids: [] }),
});
const OHOUT = oh.host.innerHTML;
must(OHOUT.length > 0, 'the band painted nothing outside Utah — the non-Utah assertions below are vacuous');
const ohLabels = rowLabels(OHOUT);
eq(ohLabels.length, 6, 'band: the Ohio visitor did not get six seat rows — the label assertions below are vacuous');
ok(!ohLabels.some((l) => /District|Utah/.test(l)),
  'band: a visitor outside the district-mapped states was shown a district number or a Utah label.\n' +
  '    Every district label the app holds is Utah geometry, so a number here is another state\'s seat\n' +
  '    printed under this visitor\'s city — the single worst thing this surface can do: ' +
  JSON.stringify(ohLabels));
lacks(OHOUT, '· District',
  'band: a district number reached a non-Utah answer somewhere outside the seat labels');
for (const n of ['Blake Moore', 'Todd Weiler', 'Ray Ward']) {
  lacks(OHOUT, n, `band: ${n} — a Utah district officeholder — was named for an Ohio visitor`);
}
has(OHOUT, 'Spencer Cox',
  'band: the Governor row did not resolve outside Utah, but a governor needs only a state — dropping\n' +
  '    it wastes coverage the roster already has');
has(OHOUT, '2 of 6 seats resolved',
  'band: the count outside Utah does not report over the real level set, so the answer either\n' +
  '    overclaims or hides which seats are blank');
has(OHOUT, 'wrm-scopenote',
  'band: outside the district-mapped states the band leaves three rows blank and says nothing about\n' +
  '    why — an unexplained blank reads as a broken lookup rather than an honest limit');
has(OHOUT, 'someone else',
  'band: the scope note does not say the blanks are deliberate — "we would rather show you nothing\n' +
  '    than someone else\'s district" is the sentence that turns a gap into a promise');
lacks(OHOUT, 'My local officials',
  'band: the band offers a local-officials jump outside its curated coverage, which sends a visitor\n' +
  '    to a page that has nothing for them');
has(OHOUT, 'Local offices aren',
  'band: outside curated local coverage the band drops the handoff and says NOTHING, so a missing\n' +
  '    button reads as "this site has no local layer" rather than "we have not mapped your county".\n' +
  '    The gap has to be stated where the offer would have been');
has(OHOUT, 'Columbus, Franklin County',
  'band: the local-coverage note does not name the area it is missing, which makes it a generic\n' +
  '    apology rather than a checkable statement about this visitor');
has(OHOUT, 'don&rsquo;t represent you',
  'band: the local-coverage note no longer says WHY the gap is left as a gap. "We would rather say so\n' +
  '    than hand you people who do not represent you" is the whole reason this pass exists — the old\n' +
  '    behaviour scrolled the visitor onto the President and Cabinet groups instead');
has(OHOUT, 'No record on file yet',
  'band: the second Ohio Senate seat has no person on file and rendered as nothing — a missing\n' +
  '    statewide seat must read as blank-on-purpose, not be silently dropped from the list');

// Redistricting has to be said, not silently resolved to one of the two answers.
const redrawnBand = runBand({
  pdxRepsForMe: () => ({ located: true, national: false, state: 'Utah', area: 'Bountiful', redrawn: true, districtsResolvable: true, levels: LEVELS6 }),
});
has(redrawnBand.host.innerHTML, 'redrawn',
  'band: a redrawn district is not mentioned, so the visitor is shown a current member with no hint\n' +
  '    that the seat they vote in has changed');

// The shared action: land on the band, and only open the picker when there is
// nothing to show yet. WITH THE PICKER ON THIS DOCUMENT the gesture is two
// steps — bring the band into view, then open over a page the reader has
// actually travelled — because a modal over an unscrolled page leaves them, on
// dismissal, beside a control that looks like it did nothing.
const act = runBand({ picker: true, pdxRepsForMe: () => ({ located: false, levels: [] }), _hasUserLocation: false, openLocationModal: function () { act.ctx._opened = true; } });
must(typeof act.ctx.pdxFindMyReps === 'function', 'window.pdxFindMyReps was not exported — the entry points call nothing');
act.ctx.pdxFindMyReps();
eq(act.sec._scrolled, true,
  'action: the shared action does not bring the band into view, so a nav tap lands the visitor\n' +
  '    nowhere in particular');
const opener = act.timers.filter((t) => t.ms === 260)[0];
must(!!opener, 'the shared action no longer defers the picker open on a document that HOSTS the picker — the assertion below is vacuous');
opener.fn();
eq(act.ctx._opened, true,
  'action: with no location set the picker never opens, so the CTA scrolls to a band that cannot\n' +
  '    answer the question it just asked');

// AND WITH THE PICKER ON /find, THE SECOND STEP IS A NAVIGATION, so the scroll
// becomes the bug it was introduced to fix. Panning 260 ms down to a bar the
// reader is about to leave charges the tap an animation for a surface they never
// see, and the door they asked for opens a quarter-second late. This is the case
// that applies to the real homepage: the location form is not on index.html any
// more, so this is what a nav tap actually does now.
//   THE TRIP IS THE BAND'S OWN NOW, not openLocationModal()'s. It used to call
// the shared opener, which composes the trip as finderHref(here()) — and here()
// on the homepage is '/', so a reader who pressed this button INSIDE the band
// confirmed a district and came back to the top of the hero, thousands of pixels
// from the rows they had just resolved. The band walks to PDXReturn.FINDER and
// deliberately sends NO next, because PDXReturn's own fallback for a confirm
// with no intent is '/#who-represents-me' — the band's own anchor. A next=/
// here would be answered by the front page's arrival chrome instead.
const actAway = runBand({ pdxRepsForMe: () => ({ located: false, levels: [] }), _hasUserLocation: false, openLocationModal: function () { actAway.ctx._opened = true; } });
actAway.ctx.pdxFindMyReps();
eq(actAway.nav.length, 1,
  'action: with the picker on another document the CTA does not travel exactly once, so the tap\n' +
  '    appears to do nothing and the reader presses it again');
ok(/^\/find(?:[?#]|$)/.test(actAway.nav[0] || ''),
  'action: the CTA travels somewhere other than the district finder (' + (actAway.nav[0] || 'nowhere') + ')');
ok((actAway.nav[0] || '').indexOf('next=') < 0,
  'action: the CTA carries a return intent, which overrides the band anchor PDXReturn falls back\n' +
  '    to and lands the reader at the top of the homepage instead of on the rows they resolved');
ok(!actAway.ctx._opened,
  'action: the CTA still calls the shared modal opener as well as travelling, so the reader gets a\n' +
  '    picker flashed over a document they are leaving');
ok(!actAway.timers.some((t) => t.ms === 260),
  'action: the band still queues the 260ms picker-open delay on a document that does not host the\n' +
  '    picker — the delay exists to let a scroll settle, and nothing is being scrolled');
ok(!actAway.sec._scrolled,
  'action: the band scrolls to a location setter that is not on this document before navigating away\n' +
  '    from it');

const actWarm = runBand({
  pdxRepsForMe: () => ({ located: true, national: false, state: 'Utah', area: 'Bountiful', redrawn: false, districtsResolvable: true, levels: LEVELS6 }),
  openLocationModal: function () { actWarm.ctx._opened = true; },
});
actWarm.ctx.pdxFindMyReps();
ok(!actWarm.timers.some((t) => t.ms === 260),
  'action: a visitor who already has a location is shown the location picker again on every tap of\n' +
  '    the nav pill, instead of just being taken to their answer');

// ═════════════════════════════════════════════════════════════════════════════
// 6 · No scores, no verdicts, no party framing, and real thumb targets
// ═════════════════════════════════════════════════════════════════════════════
// This surface makes no claim about anybody's record. Everything it says about
// one is said on the profile it opens, under that surface's existing formal vs
// public lane rules — so there is nothing here to get wrong, and nothing here
// that needs a lane.
const textOf = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
// OHOUT is in the sweep because the non-Utah answer carries copy the Utah answer
// never paints — the scope note explaining the blanks. New copy is exactly where
// a stray "aligned" or "party line" would enter.
const BAND_TEXT = textOf(SEC.slice(SEC.indexOf('</style>'))) + ' ' + textOf(OUT) + ' ' + textOf(POUT) +
  ' ' + textOf(OHOUT);
for (const word of ['% match', 'Direction Match', 'aligned', 'loyalty', 'votes with', 'grade', 'score']) {
  lacks(BAND_TEXT.toLowerCase(), word.toLowerCase(),
    `lane: the lookup band says "${word}" — it is a name-and-district surface that makes no claim\n` +
    '    about a record, and any figure printed here would be one made outside the lane rules the\n' +
    '    profile it links to enforces');
}
// The party letter is an identifier printed beside a name, the way a ballot
// prints it. What must not appear is a frame built ON it.
for (const frame of ['Republicans', 'Democrats', 'party line', 'his party', 'their party', 'party-line']) {
  lacks(BAND_TEXT, frame,
    `lane: the band frames its answer in terms of "${frame}" — the reps a visitor gets are the reps\n` +
    '    they get, and nothing on this surface groups them by party');
}
lacks(WRM, '_recordDirectionIndex',
  'lane: the band reads the record-direction index — it is a lookup surface and must not compute a\n' +
  '    characterisation of anyone');
lacks(WRM, 'consistency',
  'lane: the band reached into the consistency engine, which is a claim it has no business making');

// Mobile was named explicitly in the brief. Every tappable is a real target and
// the CTA row stacks rather than truncating.
const styleAt = SEC.indexOf('<style id="wrm-styles">');
const CSS = SEC.slice(styleAt, SEC.indexOf('</style>', styleAt));
ok(/\.wrm-cta\{[^}]*min-height:\s*4[89]px/.test(CSS.replace(/\s*\n\s*/g, '')),
  'mobile: the primary CTA is under the 48px touch floor — it is the single most important target\n' +
  '    on the page for a first-time visitor');
ok(/\.wrm-cta2\{[^}]*min-height:\s*4[4-9]px/.test(CSS.replace(/\s*\n\s*/g, '')),
  'mobile: the map CTA is under the 44px touch floor');
ok(/\.wrm-next-btn\{[^}]*min-height:\s*4[4-9]px/.test(CSS.replace(/\s*\n\s*/g, '')),
  'mobile: the post-lookup actions are under the 44px touch floor');
has(CSS, '@media (max-width:600px)',
  'mobile: the band has no phone rules, so the two CTAs sit side by side on a 360px screen');
has(CSS, '.wrm-ctarow{flex-direction:column;}',
  'mobile: the CTA row does not stack on a phone');
has(CSS, 'prefers-reduced-motion',
  'mobile: the band animates unconditionally, unlike the rest of the page chrome');
has(CSS, '.wrm[data-located] .wrm-cold{display:none;}',
  'band: the cold state is not hidden once an answer is painted, so a located visitor reads "set\n' +
  '    your location once" above their own representatives');

// Rows are keyboard-operable, since the whole row is the control.
has(WRM, 'tabindex="0"', 'a11y: the rep rows cannot be reached by keyboard');
has(WRM, 'onkeydown=', 'a11y: the rep rows cannot be activated by keyboard');
has(WRM, "role=\"button\"", 'a11y: the rep rows are divs with a click handler and no role');

// ═════════════════════════════════════════════════════════════════════════════
// 7 · Statewide seats, measured against the REAL roster
// ═════════════════════════════════════════════════════════════════════════════
// Sections 4 and 5 drive the resolver against a synthetic roster, which proves the
// logic and proves nothing about coverage. The claim this pass makes to a visitor
// in Columbus is a claim about the SHIPPED data: that their two Senate seats and
// their Governor can be answered from their state alone. So the real cmp-data.js
// roster is loaded and every state is asked.
//
// The classifier is the fragile part, and it is fragile in one direction. Sitting
// senators are routinely filed under a leadership or committee title rather than
// "U.S. Senator" — the Majority Leader, the President pro tempore, the Assistant
// Democratic Leader — so a matcher that looks for the plain office silently drops
// one of a state's two seats and the band renders a blank next to a person the
// roster has had all along. That is a coverage regression no assertion about
// synthetic data can catch, which is why the counts below are measured here.
const STATES = [
  'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut',
  'Delaware', 'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois', 'Indiana', 'Iowa',
  'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland', 'Massachusetts', 'Michigan',
  'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire',
  'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio',
  'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina', 'South Dakota',
  'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington', 'West Virginia',
  'Wisconsin', 'Wyoming',
];

const realCtx = (() => {
  const ctx = { console, Math, JSON, String, Array, Object, Number, Boolean, RegExp };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('cmp-data.js'), ctx, { filename: 'cmp-data.js' });
  vm.runInContext(RESOLVER, ctx, { filename: 'voter-hub-location.js[statewide]' });
  return ctx;
})();
must(realCtx.CMP_DATA && Object.keys(realCtx.CMP_DATA).length > 400,
  'the real roster did not load — every coverage number in section 7 would be measured against nothing');
must(typeof realCtx._pdxStatewideSeats === 'function',
  'window._pdxStatewideSeats is not exported — section 7 is vacuous');

const SW_BY_STATE = {};
STATES.forEach((s) => { SW_BY_STATE[s] = realCtx._pdxStatewideSeats(s); });

// Governors: one state, one governor, no exceptions. This is the seat with the
// least room for ambiguity, so a miss here means the matcher broke, not the data.
const govMissing = STATES.filter((s) => !SW_BY_STATE[s].governor);
eq(govMissing.length, 0,
  'coverage: a state resolved no Governor from the shipped roster. Every state has exactly one and\n' +
  '    the roster holds all fifty, so a blank Governor row is the matcher failing, not a gap: ' +
  JSON.stringify(govMissing));

// Senators: at least one everywhere, and both in the overwhelming majority. The
// floor is deliberately below the measured 48 so a single roster edit does not
// fail the suite, and deliberately well above the 42 a title-blind matcher yields.
const senZero = STATES.filter((s) => SW_BY_STATE[s].senators.length === 0);
eq(senZero.length, 0,
  'coverage: a state resolved no U.S. Senator at all. Statewide seats are the entire national promise\n' +
  '    of this band — a state with neither senator has nothing resolved and reads as uncovered: ' +
  JSON.stringify(senZero));
const senBoth = STATES.filter((s) => SW_BY_STATE[s].senators.length === 2).length;
ok(senBoth >= 45,
  'coverage: only ' + senBoth + ' of 50 states resolve BOTH Senate seats, down from 48. The usual cause\n' +
  '    is a matcher that wants the literal office "U.S. Senator" and so drops every senator filed under\n' +
  '    a leadership or committee title — the second seat then renders blank beside a record we hold');

// The exact regression above, named. Each of these is a sitting senator whose
// office string is a title, not the seat.
for (const [pid, state] of [['thune', 'South Dakota'], ['grassley', 'Iowa'], ['lujan', 'New Mexico'], ['wyden', 'Oregon'], ['heinrich', 'New Mexico']]) {
  must(!!realCtx.CMP_DATA[pid], `the roster no longer holds ${pid} — this leadership-title assertion is vacuous`);
  ok(SW_BY_STATE[state].senators.indexOf(pid) !== -1,
    `coverage: ${realCtx.CMP_DATA[pid].name} did not resolve as a ${state} Senate seat. Their office reads\n` +
    `    "${realCtx.CMP_DATA[pid].office}" — a leadership title, not the seat — and matching the seat name\n` +
    '    alone is exactly how a sitting senator becomes a blank row');
}

// No seat is claimed twice. A pid resolving as two states' senator would mean a
// visitor in one state is shown a person who represents another — the leak, in a
// different door.
const claims = {};
STATES.forEach((s) => {
  SW_BY_STATE[s].senators.concat(SW_BY_STATE[s].governor || []).forEach((pid) => {
    (claims[pid] = claims[pid] || []).push(s);
  });
});
const doubled = Object.keys(claims).filter((p) => claims[p].length > 1);
eq(doubled.length, 0,
  'coverage: a person resolved as the statewide officeholder of more than one state, which means one\n' +
  '    of those visitors is being shown somebody else\'s senator: ' +
  JSON.stringify(doubled.map((p) => p + '→' + claims[p].join('/'))));

// Nobody resolved as a U.S. Senate seat may be a STATE legislator. This is the
// reject-first half of the classifier: "Senate" appears in both offices, and only
// the rejections keep a state senator out of a federal row.
const senOffices = [];
STATES.forEach((s) => SW_BY_STATE[s].senators.forEach((pid) => {
  senOffices.push([pid, String((realCtx.CMP_DATA[pid] || {}).office || '')]);
}));
must(senOffices.length > 90, 'fewer than 90 senators resolved — the office-shape assertion below is vacuous');
const badSen = senOffices.filter(([, o]) => /\bstate\s+senat/i.test(o) || /\bformer\b/i.test(o));
eq(badSen.length, 0,
  'coverage: a state legislator or a former member resolved into a U.S. Senate row. Both office\n' +
  '    strings contain the word "Senate", so the federal match only holds because it rules the state\n' +
  '    seats out first: ' + JSON.stringify(badSen));

// Partial Senate coverage WAS a real state of the shipped data, and the resolver's job
// there is to answer what it has and blank the rest — never pad to two, never call one
// seat ambiguous. It is no longer a real state of the shipped data: federal roster wave
// R2 admitted Mississippi's Hyde-Smith and Ohio's Husted, the last two states resolving
// a single seat, so every state now resolves both.
//
// This harness used to hard-stop here and say so, with the instruction to delete the
// assertions below rather than let them pass on nothing. Deleting them would retire the
// behaviour instead of the vacuous measurement, and the behaviour is one roster gap away
// from mattering again — a resignation, a death, a state whose first senator we admit.
// So the shipped-data count is asserted as the good news it is, and the behaviour is
// DRIVEN, against a one-seat roster built from real office strings lifted out of
// cmp-data.js. That way the synthetic case cannot drift away from the shape the shipped
// data would actually take, which is the failure mode of a hand-written fixture.
const onlyOne = STATES.filter((s) => SW_BY_STATE[s].senators.length === 1);
eq(onlyOne.length, 0,
  'coverage: a state resolves exactly one U.S. Senate seat. That is not a failure by itself — the\n' +
  '    resolver is required (just below) to answer the seat it has — but it is a coverage gap the\n' +
  '    roster closed, and it reopening is worth reading in a diff: ' + JSON.stringify(onlyOne));
{
  // One senator and one governor, both real records, filed under whatever office strings
  // the shipped roster actually gives them.
  const donor = 'Wyoming';
  const keepSen = SW_BY_STATE[donor].senators[0];
  const gov = SW_BY_STATE[donor].governor;
  must(!!keepSen && !!gov && SW_BY_STATE[donor].senators.length === 2,
    `${donor} no longer resolves two senators and a governor, so the one-seat case below is built\n` +
    '    from nothing — pick another donor state');
  const ctx = { console, Math, JSON, String, Array, Object, Number, Boolean, RegExp };
  ctx.CMP_DATA = { [keepSen]: realCtx.CMP_DATA[keepSen], [gov]: realCtx.CMP_DATA[gov] };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(RESOLVER, ctx, { filename: 'voter-hub-location.js[statewide:one-seat]' });
  const one = ctx._pdxStatewideSeats(donor);
  eq(one.senators.length, 1,
    'coverage: a state holding one senator did not resolve exactly one — padding to two invents a\n' +
    '    seat and dropping to zero throws away the seat we have: ' + JSON.stringify(one.senators));
  eq(one.senators[0], keepSen, 'coverage: the one resolved Senate seat is not the senator on file');
  eq(one.ambiguous, false,
    'coverage: a state holding one senator came back ambiguous, which throws away the seat it does\n' +
    '    have — ambiguity is having too MANY claimants, not too few');
  ok(!!one.governor,
    'coverage: the Governor was lost along with the second senator — the seats resolve independently');
}

// Over-claiming is the other failure. Three senators on file for one state means
// the roster disagrees with itself, and there is no honest way to pick two.
const overClaimed = STATES.filter((s) => SW_BY_STATE[s].senators.length > 2);
eq(overClaimed.length, 0,
  'coverage: a state resolved more than two U.S. Senate seats, which is not a thing that exists — the\n' +
  '    matcher is catching somebody it should not: ' + JSON.stringify(overClaimed));
const ambiguousStates = STATES.filter((s) => SW_BY_STATE[s].ambiguous);
eq(ambiguousStates.length, 0,
  'coverage: a state came back ambiguous, so its statewide rows render blank for every visitor there.\n' +
  '    That is the right behaviour for contradictory data and the wrong state for shipped data to be\n' +
  '    in: ' + JSON.stringify(ambiguousStates));

// A state name is the ONLY key. Anything that is not one resolves to nothing,
// which is what keeps a stray district label or a pseudo-location from matching.
for (const k of ['', 'National', 'District 2', 'UT-1', 'Franklin County', 'Davis']) {
  const r = realCtx._pdxStatewideSeats(k);
  ok(r.senators.length === 0 && !r.governor,
    `resolver: _pdxStatewideSeats(${JSON.stringify(k)}) resolved a seat. Only a plain state name is a\n` +
    '    valid key — matching anything looser is how a district label becomes a statewide answer');
}
// The normalisation that makes the above safe cuts the other way too: the roster's
// own state fields are dirty ("Utah · UT-1", "UT District 6"), so the leading state
// name is all that is ever compared. A key that reduces to a state still matches.
eq(JSON.stringify(realCtx._pdxStatewideSeats('Ohio · OH-3')), JSON.stringify(SW_BY_STATE.Ohio),
  'resolver: a state field with a district suffix no longer reduces to its state, which would drop\n' +
  '    every officeholder the roster files as "Utah · UT-1" out of their own statewide lookup');


// ═══════════════════════════════════════════════════════════════════════════
// 8 · LOCAL COVERAGE HAS THREE STATES, AND NONE OF THEM ROUTES ANYWHERE ELSE
// ═══════════════════════════════════════════════════════════════════════════
// The bug this section exists to keep fixed: the local handoff used to be gated
// on reps.districtsResolvable, which is a STATE-wide flag. Local rosters are
// curated county by county, so the button appeared in areas that had none, and
// window.jumpToRelevantAccordion('local') then found no local group to open and
// scrolled to #relevant-section — whose first two groups are President and
// Cabinet, added before any state check. A visitor asking for their mayor landed
// on a slate of national figures, every one of them real and none of them theirs.
//
// The gate is now an answer, not an inference, and it has three outcomes. Each
// one must produce exactly one of: a counted button, a stated gap, or silence.
// What none of them may produce is a button that cannot be honoured.
const localCase = (cov) => runBand({
  pdxRepsForMe: () => ({
    located: true, national: false, state: 'Utah', area: 'Bountiful, Davis County',
    redrawn: false, districtsResolvable: true, levels: LEVELS6,
  }),
  pdxLocalSeatsForMe: cov === undefined ? undefined : () => cov,
}).host.innerHTML;

// resolved + seats → a button that states its own count.
const covYes = localCase({ resolved: true, ok: true, area: 'Bountiful, Davis County', county: 'Davis County', pids: ['a', 'b'] });
has(covYes, 'My local officials',
  'coverage: a visitor WITH local seats is not offered them, so real coverage goes unused');
has(covYes, '(2)',
  'coverage: the handoff does not state how many seats it opens — an uncounted promise is the shape\n' +
  '    the old districtsResolvable gate had, and it is what broke');
lacks(covYes, 'wrm-localgap',
  'coverage: a visitor with local seats is ALSO told local offices are not mapped for their area');

// resolved + none → the gap is stated, and there is no route out of it.
const covNo = localCase({ resolved: true, ok: false, area: 'Ogden, Weber County', county: 'Weber County', pids: [] });
lacks(covNo, 'My local officials',
  'coverage: the handoff is still offered in an area with zero local seats. This is the exact\n' +
  '    condition that dumped visitors onto the President/Cabinet groups');
lacks(covNo, "jumpToRelevantAccordion('local')",
  'coverage: an area with no local seats still wires the local jump somewhere in its markup. The\n' +
  '    guard inside jumpToRelevantAccordion is a backstop, not a licence to keep firing it');
has(covNo, 'Ogden, Weber County',
  'coverage: the gap note does not name the area it is missing');
has(covNo, 'Local offices aren',
  'coverage: an area with no local seats says nothing at all about it — silence here reads as "no\n' +
  '    local layer exists" rather than "your county is not mapped yet"');

// unresolved (no location, or compare-hub not loaded) → claim nothing either way.
// Silence is correct here and ONLY here: we do not know, so we neither offer nor
// deny. Printing the gap note would assert a gap we have not established.
for (const [label, cov] of [
  ['no location', { resolved: false, ok: false, area: '', county: '', pids: [] }],
  ['resolver absent', undefined],
]) {
  const OUTU = localCase(cov);
  lacks(OUTU, 'My local officials',
    `coverage (${label}): the handoff is offered without an answer behind it. An absent resolver must\n` +
    '    never read as permission — that is precisely how a button outruns its coverage');
  lacks(OUTU, 'wrm-localgap',
    `coverage (${label}): the band asserts local offices are unmapped for this area without having\n` +
    '    resolved whether they are. Not knowing and knowing-there-is-nothing are different claims');
  has(OUTU, 'Compare them on an issue',
    `coverage (${label}): the rest of the next-step row vanished along with the local handoff — one\n` +
    '    unresolved question must not take the working steps down with it');
}


// ═════════════════════════════════════════════════════════════════════════════
// 16 · A DISTRICT WITHOUT A MEMBER IS NOT AN UNRESOLVED AREA
// ═════════════════════════════════════════════════════════════════════════════
// THE REPORT'S SECOND HALF. "Who-Reps-Me shows 3/6: Gov + two Senators. House 4
// number is in the record; Senate and CD are empty; House 4 has no roster
// person." The 3/6 was honest. What was not honest was the House 4 row: the band
// printed "State House · District 4" as its label and, two lines below it, "Not
// resolved for your area yet" as its headline. Two statements about the same
// seat, and the louder one was false — it told a reader whose district had been
// located perfectly well to go and fix their location.
//
// There are THREE kinds of gap on this band, not two:
//
//   ① a STATEWIDE seat with no record        → "No record on file yet"
//   ② a district LOCATED with no member      → "District N — no member on file yet"
//   ③ a district seat that could not be placed → "Not resolved for your area yet"
//
// Only ③ is the visitor's to act on. ① and ② are ours, and saying so is the
// difference between a gap a reader can trust and a gap that reads as their
// mistake. Each of the three is driven below, against the real module.

// ── ② THE REPORT'S OWN ROW: HOUSE 4, LOCATED, NOBODY ON FILE ────────────────
const NOMEM = runBand({
  pdxRepsForMe: () => ({
    located: true, national: false, state: 'Utah', area: 'Bountiful', redrawn: false, districtsResolvable: true,
    levels: LEVELS6.map((l) => (l.key === 'statehouse'
      ? { ...l, district: '4', distLabel: 'State House · District 4', pid: null, resolved: false }
      : l)),
  }),
}).host.innerHTML;
must(NOMEM.length > 0, 'the band painted nothing for the located-no-member fixture — section 16 is vacuous');
has(NOMEM, 'District 4 — no member on file yet',
  'gap ②: a district the app LOCATED renders without saying so. This is the report: House 4 is in\n' +
  '    the record, the label prints District 4, and the headline has to agree with it');
lacks(NOMEM, 'Not resolved for your area yet',
  'gap ②: a located district is still being called an unresolved area — the exact conflation the\n' +
  '    report found. It blames the visitor for a hole in our roster and sends them back to the\n' +
  '    location picker to fix something that is already correct');
lacks(NOMEM, 'guess at your seat',
  'gap ②: the sub-line still says we would rather not guess at the seat, when the seat is known.\n' +
  '    The thing we do not hold is the person in it');
has(NOMEM, 'nothing to fix on your end',
  'gap ②: the row does not tell the visitor the gap is ours, so the only reading left is that their\n' +
  '    location is wrong');
has(NOMEM, 'wrm-row--nomember',
  'gap ②: the located-no-member row carries no class of its own, so it cannot be styled apart from\n' +
  '    a row that genuinely failed to resolve');
has(NOMEM, '5 of 6 seats resolved',
  'gap ②: the seat count stopped reporting the gap. A located district with no member is still an\n' +
  '    unresolved seat — the fix is to name the gap accurately, not to claim it away');
has(NOMEM, '1 district located, member not on file',
  'gap ②: the headline count does not distinguish the located gap, so a reader who sees 5 of 6 has\n' +
  '    no way to know the missing one is not theirs to fix');
has(NOMEM, 'wrm-resultlocated',
  'gap ②: the located-gap clause in the count is unstyled, so it reads as part of the resolved tally');

// ── ③ GENUINELY UNPLACED: THE OLD WORDING IS STILL THE RIGHT WORDING ────────
// Same seat, same missing member, district dropped. Nothing about the fix may
// soften this case: here the visitor's location really is the thing to correct.
const UNPLACED = runBand({
  pdxRepsForMe: () => ({
    located: true, national: false, state: 'Utah', area: 'Bountiful', redrawn: false, districtsResolvable: true,
    levels: LEVELS6.map((l) => (l.key === 'statehouse'
      ? { ...l, district: null, distLabel: 'State House', pid: null, resolved: false }
      : l)),
  }),
}).host.innerHTML;
has(UNPLACED, 'Not resolved for your area yet',
  'gap ③: a seat that could not be placed at all no longer says so — the fix for gap ② swallowed\n' +
  '    the one case where the visitor\'s own location IS the thing to correct');
lacks(UNPLACED, 'no member on file yet',
  'gap ③: an unplaced seat claims its district was located. There is no district number to show,\n' +
  '    so this is a promise the row cannot keep');
lacks(UNPLACED, 'wrm-row--nomember',
  'gap ③: an unplaced seat is wearing the located-gap class, which is how the two collapse back\n' +
  '    into one undifferentiated "unresolved"');
lacks(UNPLACED, 'wrm-resultlocated',
  'gap ③: the headline counts a located gap that does not exist');
lacks(UNPLACED, 'district located, member not on file',
  'gap ③: the headline claims a district was located when none was');

{
  // Scoped to the row's own avatar: the band's "Change my location" button also
  // carries a pin, so an unscoped search for one would pass no matter what the
  // row renders.
  const av = (html) => {
    const a = html.indexOf('wrm-avatar--empty');
    return a < 0 ? '' : html.slice(a, html.indexOf('</span>', a));
  };
  has(av(NOMEM), '📍',
    'gap ②: the located-no-member row wears the same empty-institution avatar as an unplaced seat');
  has(av(UNPLACED), '🏛',
    'gap ③: an unplaced seat wears the located pin, which claims a position on the map it does not have');
}

// ── ① A STATEWIDE SEAT WITH NO RECORD IS A THIRD THING AGAIN ────────────────
// A Governor or a Senator needs no district, so neither wording above applies:
// there is nothing to locate and nothing to place. It must not pick up a
// district number, and it must not be counted as a located gap.
const SWGAP = runBand({
  pdxRepsForMe: () => ({
    located: true, national: false, state: 'Utah', area: 'Bountiful', redrawn: false, districtsResolvable: true,
    levels: LEVELS6.map((l) => (l.key === 'governor' ? { ...l, pid: null, resolved: false } : l)),
  }),
}).host.innerHTML;
has(SWGAP, 'No record on file yet',
  'gap ①: a statewide seat with no record borrowed one of the district wordings — it has no\n' +
  '    district to be located or unplaced, so both of them are false for it');
lacks(SWGAP, 'no member on file yet',
  'gap ①: a statewide gap claims a district was located. A Governor does not have one');
lacks(SWGAP, 'Not resolved for your area yet',
  'gap ①: a statewide gap blames the visitor\'s area for a hole in the roster');
lacks(SWGAP, 'wrm-resultlocated',
  'gap ①: a statewide gap is counted as a located district');

// ── The count is a count, so it has to agree with itself in the plural ──────
const TWOGAP = runBand({
  pdxRepsForMe: () => ({
    located: true, national: false, state: 'Utah', area: 'Bountiful', redrawn: false, districtsResolvable: true,
    levels: LEVELS6.map((l) => (l.key === 'statehouse' || l.key === 'statesenate'
      ? { ...l, pid: null, resolved: false } : l)),
  }),
}).host.innerHTML;
has(TWOGAP, '2 districts located, members not on file',
  'gap ②: two located gaps do not pluralise, so the clause reads as a template rather than a count');
has(TWOGAP, '4 of 6 seats resolved',
  'gap ②: the resolved tally no longer agrees with the level set it was given');

// ── The two new classes have to exist in the stylesheet that renders them ───
has(HTML, '.wrm-row--nomember{',
  'gap ②: index.html has no rule for the located-no-member row, so the class the band emits styles\n' +
  '    nothing and a located gap still renders as dimmed-out failure');
has(HTML, '.wrm-resultlocated{',
  'gap ②: index.html has no rule for the located-gap clause in the headline count');
{
  const nm = HTML.slice(HTML.indexOf('.wrm-row--nomember{'), HTML.indexOf('}', HTML.indexOf('.wrm-row--nomember{')));
  has(nm, 'opacity:1',
    'gap ②: the located-no-member row inherits the unresolved row\'s dimming. A gap that is ours to\n' +
    '    fill should not look like the visitor\'s answer failed');
}


if (failures.length) {
  console.error(`\n✗ who represents me: ${failures.length} failure(s)`);
  failures.forEach((f) => console.error('  · ' + f));
  process.exit(1);
}
console.log(`✓ who represents me: all ${passed} assertions passed — 3 entry points, 1 resolver, 6 seats in two classes, gaps stated not dropped in three kinds, local coverage answered not inferred`);
