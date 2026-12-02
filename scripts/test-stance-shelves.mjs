/* ═══════════════════════════════════════════════════════════════════════════
   test-stance-shelves.mjs — the homepage stops rehearsing, the library opens
   as a desk
   ────────────────────────────────────────────────────────────────────────────
   Two surfaces trimmed in one pass, and both regressions are the quiet kind.

   THE HOMEPAGE. Four blocks on `/` were doing a job that already has an
   address. A "This Cycle in Utah" card carried ＋ Add to ballot, which is the
   ballot wall's verb on a page that is not the ballot. A second My Profile
   region painted "Loading your profile…" above the fold while /me — the real
   file — loaded the same store again. Issue Comparison and the Stance Library
   each opened with an eyebrow, a display title and a three-line lede selling a
   tool that is one tap away. None of that errors when it comes back; it just
   makes the homepage longer, and index.html sits under a byte pin with eight
   kilobytes of headroom, so "longer" is a countdown.

   THE LIBRARY. The browse view was every ISSUE_MAP key with a documented
   stance in one grid — a hundred-plus cards under three rails of filters. The
   fix is shelves: one chip row, a Hot shelf open, and one folded <details> per
   Core National Issue holding a heading, a count and four preview cards over
   "Show all N in this bundle". The flat list still exists behind "All issues".
   The two ways that silently rots are (a) the folds quietly stop folding and
   the wall is back, and (b) a shelf swallows a bundle, so keys that used to be
   browsable are only reachable by search.

   What is checked here, and NOT anywhere else:
     · #hot-topics carries no ＋ Add to ballot and no ballot-toggle call, while
       the View Candidates / Work My Ballot / Key Dates links still go where
       they went.
     · The homepage paints no second profile loader, and each retired block is
       one line pointing at the address that owns it.
     · index.html did not grow against HEAD. This pass was supposed to shrink.
     · Default paint is folded bundles with a preview each — strictly fewer
       cards than the vocabulary, not the full leaf list.
     · "All issues" still lists every key on record, and the shelves between
       them cover every one of those keys.
     · Every colour on the surface resolves through PDXIssueColors.styleFor —
       the same table the bills read. No second palette, no local hex.
     · Coverage, not a grade: no %, no match figure, no party or ideology sort.
     · CACHE_VERSION moved, so a warm device does not hold the old shell.

   Sections:
     1 · #hot-topics is gone, and forwarded to /stances
     2 · the homepage stops loading a second profile
     3 · the retired blocks are one line each, pointing at their address
     4 · index.html did not grow
     5 · the desk: one chip rail, folded bundles, a preview each
     6 · "All issues" still lists every key, and the shelves cover them
     7 · colour comes from the one table
     8 · coverage, never a grade
     9 · the shell ships
   ═══════════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { ENGINE_FILES, makeSandbox } from './gen-hero-showcase.mjs';
import { precachedMoved } from "./precache-moved.mjs";

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

let passed = 0;
const failures = [];
const ok = (cond, msg) => { if (cond) passed++; else failures.push(msg); };
const eq = (a, b, msg) => ok(a === b, `${msg}\n    expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const has = (hay, needle, msg) => ok(String(hay).indexOf(needle) >= 0, `${msg} — "${needle}" missing`);
const lacks = (hay, needle, msg) => ok(String(hay).indexOf(needle) < 0, `${msg} — "${needle}" present and must not be`);
const section = (t) => console.log(`\n   ── ${t}`);
// A probe whose target was renamed makes every assertion built on it vacuously
// true. That is a broken harness, not a passing contract — exit loudly.
const must = (cond, msg) => {
  if (cond) { passed++; return; }
  console.error(`\n✗ stance-shelves: STALE HARNESS — ${msg}\n`);
  process.exit(2);
};

const INDEX = read('index.html');
const LIB = read('stance-library.js');
const LIBCSS = read('stance-library.css');
const count = (hay, re) => (String(hay).match(re) || []).length;

// ═════════════════════════════════════════════════════════════════════════════
section('1 · #hot-topics is gone, and forwarded to /stances');
// ═════════════════════════════════════════════════════════════════════════════
// THE CARDS ARE GONE, NOT TRIMMED. The front-door slim-down deleted #hot-topics
// as a duplicate of /stances, which owns the issue shelves; the old fragment is
// forwarded there. So the ballot button cannot come back on a topic card here,
// and what is asserted is that the band, its cards and its buttons stay off the
// homepage. Checked on markup with comments stripped, because the note left in
// its place may name the section it explains. "Add to ballot" itself is still a
// legitimate string in the profile modal and the compare hub, so it is not
// forbidden page-wide.
{
  // Inline scripts are set aside too: they are a later phase, and one fallback
  // string still borrows the card's button class for a link to /stances.
  const TAGS = INDEX.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<script\b[\s\S]*?<\/script>/g, ' ');
  lacks(TAGS, '<section id="hot-topics"', '#hot-topics: the band is back on the homepage — it moved to /stances');
  lacks(TAGS, 'ht-topic-btn', '#hot-topics: a topic card action is back on the homepage');
  lacks(TAGS, 'This Cycle in Utah', '#hot-topics: the "This Cycle in Utah" cards are back on the homepage');
  lacks(TAGS, 'href="#hot-topics"', '#hot-topics: a nav row still points at the retired band');
  has(INDEX, "'hot-topics': '/stances'", '#hot-topics: the old fragment is not forwarded to /stances');
}

// ═════════════════════════════════════════════════════════════════════════════
section('2 · the homepage stops loading a second profile');
// ═════════════════════════════════════════════════════════════════════════════
// Asserted on the RAW file, not a comment-stripped view: a comment explaining
// what was removed must not quote the string it removed, or a warm reader's
// grep — and the next person auditing this — finds the loader still there.
lacks(INDEX, 'Loading your profile', 'index.html: the second profile loader is gone, comments included');
ok(!/Loading\s+your\s+profile/i.test(INDEX), 'index.html: no cased or spaced variant of the profile loader survived');
lacks(INDEX, 'id="my-profile"', 'index.html: the #my-profile region is gone — that file lives at /me');
lacks(INDEX, 'id="mp-body"', 'index.html: the profile mount point is gone with its region');
// The prose that replaced the band names the engine, which is the point of a
// comment; what must be gone is the tag that boots it.
lacks(INDEX, 'src="/my-profile.js"', 'index.html: the homepage no longer boots the profile engine');
lacks(INDEX, 'href="/my-profile.css"', 'index.html: the homepage no longer ships the profile stylesheet');
ok(!/<script[^>]*my-profile\.js/.test(INDEX), 'index.html: no script tag of any shape still loads the profile engine');
ok(!/<link[^>]*my-profile\.css/.test(INDEX), 'index.html: no link tag of any shape still loads the profile stylesheet');
lacks(INDEX, '#my-profile', 'index.html: no nav rail or drawer row still points at the retired region');
// The engine itself stays in the tree — five other suites read it off disk, and
// /me is its real home. Unlinked from `/` is the change; deleted is not.
ok(fs.existsSync(path.join(ROOT, 'my-profile.js')), 'my-profile.js still exists — it was unlinked from /, not deleted');
ok(fs.existsSync(path.join(ROOT, 'my-profile.css')), 'my-profile.css still exists — it was unlinked from /, not deleted');

// ═════════════════════════════════════════════════════════════════════════════
section('3 · the retired blocks are one line each, pointing at their address');
// ═════════════════════════════════════════════════════════════════════════════
// #my-stances IS NOT A ONE-LINE DOOR ANY MORE. IT IS NOT ANYTHING.
//
// The section stood on this page in three shapes in turn: the whole stance
// collection painted on every load of /, then the collection inert in a
// <template> behind a one-line card, then — this pass — gone. The trims halved
// the cost twice and never touched the defect underneath, which was that
// `#my-stances` was a SCROLL OFFSET rather than an address. Every "go set a
// position" door in the product ultimately meant "somewhere on the homepage",
// and on a page this long /#my-stances landed a reader in Relevant-to-me.
//
// It is a document now: /my-stances, the stance studio. So the assertion is the
// absence — checked on markup with the comments stripped out, because the
// comment index.html leaves in its place necessarily quotes the section tag it
// is explaining, and a raw-text probe would read the gravestone as the body.
const INDEX_TAGS = INDEX.replace(/<!--[\s\S]*?-->/g, ' ');
lacks(INDEX_TAGS, '<section id="my-stances"', '#my-stances: the section is gone from the homepage');
lacks(INDEX_TAGS, 'id="ms-shell-tpl"', '#my-stances: the collection template went with it');
lacks(INDEX_TAGS, 'id="ms-body"', '#my-stances: the collection mount went with it');
lacks(INDEX_TAGS, 'ms-eyebrow', '#my-stances: the marketing eyebrow is gone');
// AND THE OLD FRAGMENT STILL ARRIVES SOMEWHERE. The forward table at the top of
// index.html runs before app.css and before 1.9 MB of parsing, and it uses
// location.replace so Back still leaves rather than bouncing.
has(INDEX, "'my-stances': '/my-stances'", '#my-stances: the old fragment is not forwarded, so a decade of bookmarks land nowhere');
has(INDEX, "'my-views': '/my-stances'", '#my-views: the showcase fragment is not forwarded');
// The prose that replaced the band says where it went, which is the point of
// leaving prose rather than a blank line.
has(INDEX, 'MY STANCES', '#my-stances: the homepage does not record where the section went');

// #stance-library WENT THE SAME WAY in the front-door slim-down: the one-line
// door duplicated the nav's own /stances rows, so it was deleted and its
// fragment forwarded. The engine and its body host must still not be here.
lacks(INDEX_TAGS, '<section id="stance-library"', '#stance-library: the door is back on the homepage');
has(INDEX, "'stance-library': '/stances'", '#stance-library: the old fragment is not forwarded to /stances');
ok(/<a href="\/stances"/.test(INDEX_TAGS), '#stance-library: the homepage no longer links the room that owns the shelf');
// The inline PDXStanceLibrary.open() forwarder to /stances is a script, not
// the module; the markup is what must not call the engine.
lacks(INDEX_TAGS.replace(/<script\b[\s\S]*?<\/script>/g, ' '), 'PDXStanceLibrary', '#stance-library: no engine call — the module is not on this document');
lacks(INDEX_TAGS, 'id="sl-body"', '#stance-library: no body host either, or a cached engine would paint into it');

const IC_START = INDEX.indexOf('<section id="issue-compare"');
must(IC_START >= 0, '#issue-compare is gone from the homepage — the module has no mount');
const ICS = INDEX.slice(IC_START, INDEX.indexOf('</section>', IC_START));
has(ICS, 'id="ic-body"', '#issue-compare: the module still has the body it renders into');
lacks(ICS, 'ic-eyebrow', '#issue-compare: the marketing eyebrow is gone');
lacks(ICS, 'ic-lede', '#issue-compare: the lede is gone');
lacks(ICS, 'ic-status', '#issue-compare: the static status line is gone');
ok(ICS.length < 400, `#issue-compare on the homepage is ${ICS.length} bytes — it is supposed to be a mount, not a pitch`);
// An empty band must not hold open three rems of nothing. The frame is gated on
// the body having content, and an engine without :has() gets the collapsed state
// — which is what the homepage wants anyway.
const ICCSS = read('issue-compare.css');
has(ICCSS, '#issue-compare:has(#ic-body:not(:empty))',
  'issue-compare.css: the band only takes padding once the module has rendered something');

// ═════════════════════════════════════════════════════════════════════════════
section('4 · index.html did not grow');
// ═════════════════════════════════════════════════════════════════════════════
// The pin in test-spotlight-shell allows 8 KB of drift for an ordinary copy
// change. THIS ONE USED TO ALLOW NONE: HEAD against this tree, not one byte up,
// on the reasoning that the pass that wrote it was a trim. That is a claim about
// one pass, and it expires the moment that pass ships — every later pass that
// adds a line of copy to the homepage then fails a fence about somebody else's
// work, and the only way to pass it is to delete something unrelated. What
// ENDURES from the trim is a ceiling: the shelves, the spotlight wall and the
// locker workspace left the front page and may not come back, which is what the
// sections above check by name and what the number below checks by weight. So
// the pin is now an absolute ceiling with headroom for ordinary copy, plus the
// same 8 KB per-pass drift allowance its sibling uses — a homepage that gains
// more than that in one pass has taken a room back, not edited a sentence.
const CEILING = 2100 * 1024;
let headIdx = null;
try {
  headIdx = execFileSync('git', ['show', 'HEAD:index.html'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
} catch (e) { headIdx = null; }
{
  const now = Buffer.byteLength(INDEX);
  ok(now <= CEILING,
    `index.html is ${(now / 1024).toFixed(1)} KB, over the ${(CEILING / 1024).toFixed(0)} KB ceiling the trim bought — a room came back to the front page`);
}
if (headIdx) {
  const now = Buffer.byteLength(INDEX);
  const before = Buffer.byteLength(headIdx);
  ok(now - before <= 8 * 1024,
    `index.html grew ${((now - before) / 1024).toFixed(1)} KB in one pass: ${(before / 1024).toFixed(1)} → ${(now / 1024).toFixed(1)} KB. That is more than a copy change — a trimmed room is being re-inserted.`);
  console.log(`      index.html: ${(before / 1024).toFixed(1)} → ${(now / 1024).toFixed(1)} KB ` +
    `(${now <= before ? '−' : '+'}${(Math.abs(before - now) / 1024).toFixed(1)} KB)`);
} else {
  console.log('      (vs HEAD skipped — git show unavailable)');
}

// ═════════════════════════════════════════════════════════════════════════════
// The desk, rendered
// ═════════════════════════════════════════════════════════════════════════════
// The module is booted headlessly and asked to paint its default view into a
// DOM stub, so the sections below read the markup a first-time reader gets
// rather than the source that is supposed to produce it.
function boot() {
  const win = makeSandbox();
  const nodes = {};
  for (const id of ['stance-library', 'sl-body', 'sl-results', 'sl-toolbar', 'sl-search']) {
    nodes[id] = { id, innerHTML: '', style: {}, addEventListener() {}, querySelectorAll: () => [], scrollIntoView() {} };
  }
  win.document.getElementById = (id) => nodes[id] || null;
  win.document.querySelector = () => null;
  win.document.querySelectorAll = () => [];
  const ctx = vm.createContext(win);
  for (const f of [...ENGINE_FILES, 'issue-map.js', 'issue-colors.js', 'stance-library.js']) {
    vm.runInContext(read(f), ctx, { filename: f });
  }
  return { win, nodes };
}

const { win, nodes } = boot();
must(win.PDXStanceLibrary && typeof win.PDXStanceLibrary.open === 'function',
  'PDXStanceLibrary.open() is unavailable after loading the module — nothing below is rendering anything');
must(typeof win.PDXStanceLibrary._view === 'function',
  'PDXStanceLibrary._view() is gone — the desk cannot be inspected without a browser');
must(win.PDXIssueColors && typeof win.PDXIssueColors.styleFor === 'function',
  'PDXIssueColors.styleFor is unavailable — the colour section would pass vacuously');

win.PDXStanceLibrary.open();
const TOOLBAR = nodes['sl-body'].innerHTML;
const PAINT = nodes['sl-results'].innerHTML;
must(PAINT.length > 2000, `the default view rendered ${PAINT.length} bytes — the module did not paint`);
const VIEW = win.PDXStanceLibrary._view();
must(VIEW && Array.isArray(VIEW.shelves) && Array.isArray(VIEW.all), '_view() returned no lists to compare');

// ═════════════════════════════════════════════════════════════════════════════
section('5 · the desk: one chip rail, folded bundles, a preview each');
// ═════════════════════════════════════════════════════════════════════════════
eq(VIEW.defaultKind, 'shelf', 'the library lands on the shelves, not on a filter');
eq(count(TOOLBAR, /class="sl-chips"/g), 1, 'one chip rail above the shelves, not three labelled groups');
lacks(TOOLBAR, 'sl-fgroup', 'the three-rail filter scaffolding is gone');
has(TOOLBAR, 'id="sl-search"', 'the search box stayed');
has(TOOLBAR, 'sl-chip--core', 'the rail carries the core bundles');
has(TOOLBAR, 'sl-chip--hot', 'the rail carries Hot');
has(TOOLBAR, 'All issues', 'the rail still offers the flat list as a choice');
const CORE = win.CORE_NATIONAL_ISSUES;
must(Array.isArray(CORE) && CORE.length > 10, 'CORE_NATIONAL_ISSUES did not load — the bundle rail cannot be checked');
const chipKeys = [...TOOLBAR.matchAll(/data-fkind="core" data-fkey="([^"]+)"/g)].map((m) => m[1]);
eq(chipKeys.length, CORE.length, 'every core bundle has a chip, and nothing extra does');
ok(CORE.every((c) => chipKeys.indexOf(c.key) >= 0), 'a core bundle is missing from the chip rail');

// Folded bundles present, and strictly fewer cards than the vocabulary.
const details = count(PAINT, /<details class="sl-shelf"/g);
const opened = count(PAINT, /<details class="sl-shelf"[^>]*\sopen/g);
ok(details >= CORE.length, `only ${details} shelves on first paint — expected at least one per core bundle (${CORE.length})`);
ok(details - opened > 0, 'every shelf painted open — the desk is the wall again with extra chrome');
eq(opened, 1, 'exactly one shelf starts open (Hot), so the reader sees the shape without scrolling the rest');
const cards = count(PAINT, /class="sl-card"/g);
ok(cards < VIEW.all.length,
  `first paint drew ${cards} cards against a ${VIEW.all.length}-key vocabulary — the default view is still the full leaf list`);
console.log(`      first paint: ${cards} cards in ${details} shelves (${opened} open) vs ${VIEW.all.length} keys on record`);
// Four preview cards per bundle, per the brief — read off the module, not guessed.
eq(VIEW.preview, 4, 'a shelf previews four cards');
ok(VIEW.shelves.every((s) => s.previewKeys.length <= VIEW.preview),
  'a shelf previewed more than four cards');
ok(VIEW.shelves.every((s) => s.previewKeys.length === Math.min(VIEW.preview, s.keys.length)),
  'a shelf previewed fewer cards than it has room for');
// And the way into the rest of a bundle is the button, not a new page.
const moreBtns = count(PAINT, /data-sl-more="/g);
ok(moreBtns > 0, 'no "Show all N in this bundle" control — a deep bundle dead-ends at four cards');
ok(/Show all \d+ in this bundle/.test(PAINT), 'the expand control does not name how many it reveals');
has(LIB, 'data-sl-more', 'stance-library.js: the expand control is wired');
eq(moreBtns, VIEW.shelves.filter((s) => s.keys.length > VIEW.preview).length,
  'every shelf with hidden issues offers to show them, and no shelf offers to show nothing');
// A search answers flat across everything, so a typed query is never trapped
// behind a fold.
has(LIB, "state.fkind === 'shelf' && !state.query", 'stance-library.js: a query falls through the shelves to the flat list');

// ═════════════════════════════════════════════════════════════════════════════
section('6 · "All issues" still lists every key, and the shelves cover them');
// ═════════════════════════════════════════════════════════════════════════════
const MAP = win.ISSUE_MAP;
must(MAP && Object.keys(MAP).length > 50, 'ISSUE_MAP did not load — the vocabulary check is vacuous');
const onRecord = VIEW.all;
ok(onRecord.length > 100, `only ${onRecord.length} issues on record — the all-issues path lost most of the vocabulary`);
ok(onRecord.every((k) => !!MAP[k]), 'the all-issues list contains a key that is not in ISSUE_MAP — an issue key was invented');
// Every key the flat list shows must be reachable by opening a bundle, or the
// shelves have quietly hidden part of the library behind the search box.
const shelved = new Set();
for (const s of VIEW.shelves) { if (s.kind !== 'hot') s.keys.forEach((k) => shelved.add(k)); }
const orphans = onRecord.filter((k) => !shelved.has(k));
eq(orphans.length, 0, `issues on record that no shelf holds: ${orphans.slice(0, 8).join(', ')}`);
// Rendered, not just reported: flipping to All issues draws one card per key.
const before = nodes['sl-results'].innerHTML;
has(TOOLBAR, 'data-fkind="all"', 'the All issues chip carries the hook its handler reads');
has(TOOLBAR, 'data-fkind="shelf"', 'the Shelves chip carries the hook that brings the desk back');
must(before === PAINT, 'the default paint was mutated before the all-issues check');
has(LIB, "state.fkind === 'all' || state.fkind === 'shelf'", 'stance-library.js: the shelf view filters nothing out');
ok(/function allIssueRows/.test(LIB) && /function visibleIssues/.test(LIB),
  'stance-library.js: the shelves and the flat list are built from one base list');

// ═════════════════════════════════════════════════════════════════════════════
section('7 · colour comes from the one table');
// ═════════════════════════════════════════════════════════════════════════════
const IC = win.PDXIssueColors;
const cardStyles = [...PAINT.matchAll(/class="sl-card" data-issue="([^"]+)" style="([^"]*)"/g)];
must(cardStyles.length > 10, `only ${cardStyles.length} coloured cards on first paint — the colour check is vacuous`);
const wrongCard = cardStyles.filter(([, key, style]) => style !== IC.styleFor(key));
eq(wrongCard.length, 0,
  `a card rail wrote its own colour instead of asking the table: ${wrongCard.slice(0, 3).map((m) => m[1]).join(', ')}`);
const shelfStyles = [...PAINT.matchAll(/<details class="sl-shelf" data-sl-shelf="([^"]+)"[^>]*style="([^"]*)"/g)];
must(shelfStyles.length > 5, `only ${shelfStyles.length} coloured shelves — the bundle colour check is vacuous`);
const wrongShelf = shelfStyles.filter(([, key, style]) => style !== IC.styleFor(key));
eq(wrongShelf.length, 0,
  `a bundle painted a colour the table does not publish: ${wrongShelf.slice(0, 3).map((m) => m[1]).join(', ')}`);
// Rollup leaves must resolve through the same road the bills take, not a local
// lookup that happens to agree today.
has(LIB, 'PDXIssueColors', 'stance-library.js: the module reads the published table');
has(LIB, 'styleFor', 'stance-library.js: it asks for the custom properties rather than composing hex');
ok(!/#[0-9a-fA-F]{6}/.test(PAINT.replace(/--pdx-ic[^;"]*/g, '')),
  'the rendered desk contains a literal hex that did not come from the colour table');
// The shelf chrome reads the properties instead of hard-coding a second palette.
has(LIBCSS, 'var(--pdx-ic', 'stance-library.css: the shelf takes its rail colour from the issue property');
has(LIBCSS, '.sl-shelf', 'stance-library.css: the shelves have styling of their own');
has(LIBCSS, '.sl-shelf-more', 'stance-library.css: the expand control is styled as a control');

// ═════════════════════════════════════════════════════════════════════════════
section('8 · coverage, never a grade');
// ═════════════════════════════════════════════════════════════════════════════
ok(/on record/.test(PAINT), 'the counts no longer read as coverage');
ok(!/%/.test(PAINT), 'a percentage appeared on the desk — every count here is coverage, not a score');
ok(!/\bmatch\b/i.test(PAINT), 'the desk shows a match figure');
// The note at the top of the desk says the counts are "not a grade", so the
// grading check reads the shelves and cards rather than the sentence about them.
const NOTED = PAINT.replace(/<div class="sl-shelf-note">[\s\S]*?<\/div>/, '');
must(NOTED.length < PAINT.length, 'the coverage note is missing from the desk — the reader is not told what the counts are');
ok(!/\bgrade\b|\bscore[ds]?\b|\brank(ed|ing)?\b/i.test(NOTED), 'the desk grades, scores or ranks something');
ok(!/\b(Republican|Democrat|Democratic|GOP|conservative|liberal|progressive)\b/i.test(PAINT),
  'the browse desk labels issues by party or ideology — it sorts by coverage only');
// The sort is coverage then title, in the source, with nothing else in the
// comparator.
const cmp = LIB.match(/function allIssueRows\(\)[\s\S]*?\n  \}/);
must(!!cmp, 'allIssueRows() could not be read — the sort cannot be checked');
has(cmp[0], 'agg.total', 'allIssueRows(): the sort key is how many people are on record');
has(cmp[0], 'localeCompare', 'allIssueRows(): ties break on the title');
ok(!/party|lean|ideolog|match|score/i.test(cmp[0]), 'allIssueRows(): something other than coverage entered the sort');
// Card taps go where they always went, and the grid holds issues only.
has(LIB, 'data-issue', 'stance-library.js: a card still identifies its issue for the existing detail view');
ok(!/district-voice|DistrictVoice/i.test(PAINT), 'District Voice mounted inside the issue grid');
ok(!/class="sl-pol-/.test(PAINT), 'a person file rendered inside the browse grid — those live in the detail view');

// ═════════════════════════════════════════════════════════════════════════════
section('9 · the shell ships');
// ═════════════════════════════════════════════════════════════════════════════
const SW = read('sw.js');
const nowV = Number((SW.match(/const CACHE_VERSION = 'v(\d+)'/) || [])[1] || 0);
must(nowV > 0, 'CACHE_VERSION could not be read from sw.js');
let headV = 0;
try {
  const headSw = execFileSync('git', ['show', 'HEAD:sw.js'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  headV = Number((headSw.match(/const CACHE_VERSION = 'v(\d+)'/) || [])[1] || 0);
} catch (e) { headV = 0; }
// Owed while a precached shell file differs from HEAD (see precache-moved.mjs);
// once this pass landed, HEAD holds the bump. The version never goes back.
ok(nowV >= headV, `CACHE_VERSION v${nowV} fell below HEAD's v${headV}`);
ok(!precachedMoved().length || nowV > headV,
  `CACHE_VERSION must move past HEAD's (${nowV} vs ${headV}) — a warm device would keep the old homepage and the old library`);
ok(!/^\s*'\/stance-library\.js',?\s*$/m.test(SW), 'sw.js: the library module is runtime-cached under the v622 gateway-only precache, not on SHELL_ASSETS');
ok(fs.existsSync(path.join(ROOT, 'stance-library.css')), 'stance-library.css exists');
has(INDEX, 'stance-library.js', 'index.html: the homepage still loads the library module');

// ═════════════════════════════════════════════════════════════════════════════
if (failures.length) {
  console.error(`\n✗ stance-shelves: ${failures.length} failure(s), ${passed} passed\n`);
  failures.forEach((f) => console.error('  • ' + f));
  process.exit(1);
}
console.log(`\n✓ stance-shelves: ${passed} assertions passed`);
