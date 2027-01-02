#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-home-voice-gate.mjs — the homepage's one door into District Voice
// ─────────────────────────────────────────────────────────────────────────────
// /voice has been its own document for a while and the front page named it in
// exactly two places, both of them nav rows: the desktop nav menu and the mobile
// sheet. A stranger who never opens a nav menu had no way to learn that the
// rooms for their own seats exist, so the lane with the narrowest audience had
// the most hidden door in the product. One card in the hero fixes that, and
// every way a card like this goes wrong ships looking fine:
//
//   1. IT POINTS AT THE FINDER. /#who-represents-me SETS a location and then
//      leaves the reader standing on the front page holding an answer they did
//      not ask for — the exact bug `next=` was added to fix, and /voice's own
//      empty state already carries the finder door with the intent attached.
//      A card that points at the finder re-opens it from the homepage.
//   2. IT POINTS AT A SEAT. /district/ut-sd-3 is Weber County SD-3's board. A
//      stranger handed that address has been told they live somewhere they may
//      not, and that exclusivity IS the product.
//   3. IT ONLY WORKS WITH JAVASCRIPT. A button with a click handler, an
//      href="#", or a label painted by a module cannot be middle-clicked,
//      copied, crawled, or followed with scripting off.
//   4. THE HREF BECOMES STATEFUL. A card that rewrites its own destination once
//      a location resolves has two addresses, and one of them is wrong the
//      moment the resolver disagrees with the page.
//   5. THE FAT RESOLVER ARRIVES. pdxRepsForMe() called on the homepage to
//      PREVIEW five seats pulls the whole location resolver onto index.html's
//      critical path to render a label that has two possible values.
//   6. EQUITY VOCABULARY, OR "YET". A share, a unit, a due, a percentage or a
//      freeze on this card is a different product wearing this one's URL; and a
//      seat with no board is not a seat waiting for one.
//   7. THE CARD WRITES. A location key, a stance store or a team slate touched
//      by a label swap is a store with two owners.
//   8. SOMETHING ELSE MOVED WITH IT. The nav rows, Johnson's own board control,
//      the one-row allow-list, the FD tables, or the record engines.
//
// Eight sections, one per failure mode, plus the worker.
//
//   node scripts/test-home-voice-gate.mjs
//
// Real files, real modules, one node:vm sandbox. No database, no network, no
// browser. Exit code is non-zero on any failure.
// ─────────────────────────────────────────────────────────────────────────────

import { existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(Object.is(a, b), `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const has = (h, n, m) => ok(String(h).indexOf(n) >= 0, `${m} — ${JSON.stringify(n)} missing`);
const no = (h, n, m) => ok(String(h).indexOf(n) < 0, `${m} — ${JSON.stringify(n)} present and must not be`);
const section = (t) => console.log(`\n   ── ${t}`);
function report() {
  console.log("");
  if (failures.length) {
    console.log(`   ${passed} passed, ${failures.length} failed\n`);
    for (const f of failures) console.log(`   ✗ ${f}`);
    process.exit(1);
  }
  console.log(`   ✓ home voice gate: all ${passed} assertions passed`);
}
// A probe whose target was renamed away is stale, not passing.
const must = (c, m) => { if (!c) { console.error(`✗ home voice gate: STALE HARNESS — ${m}`); process.exit(2); } };

const INDEX = R("index.html");
const DV = R("district-voice.js");
const DB = R("district-board.js");
const PF = R("person-file.js");
const SW = R("sw.js");

const stripComments = (s) => String(s)
  .replace(/<!--[\s\S]*?-->/g, " ")
  .replace(/\/\*[\s\S]*?\*\//g, " ")
  .replace(/^[ \t]*\/\/.*$/gm, " ");
const textOf = (html) => String(html).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

// ═════════════════════════════════════════════════════════════════════════════
section("1–4 · PHASE 2: the card left the homepage; /voice carries its words");
// ═════════════════════════════════════════════════════════════════════════════
// The homepage was slimmed to a front door, and the District Voice card was
// deleted as a duplicate of /voice (the nav rows below still name the room).
// Sections 1–4 pinned that card's markup, copy, script and writes; with the
// card gone the claim they leave behind is ABSENCE — no markers, no door, no
// card class and no label script left on Home — and the count sentence the
// card carried now lives on /voice itself, where section 6 counts it.
const VOICE = R("voice.html");
{
  const MARKUP = stripComments(INDEX);
  no(INDEX, "<!-- pdx:home-voice-gate:begin -->", "the deleted home voice gate is back on index.html");
  no(INDEX, "<!-- pdx:home-voice-gate:end -->", "the deleted home voice gate is back on index.html");
  no(MARKUP, "pdxhv-", "index.html still carries the deleted card's pdxhv- markup or rules");
  no(MARKUP, 'id="pdx-home-voice-door"', "index.html still carries the deleted card's door");
  no(MARKUP, "__pdxhvWrapped", "index.html still carries the deleted card's label script");
  has(VOICE, '<main id="voice-room">', "/voice no longer carries its rooms");
}
// THE COUNT SENTENCE, sliced from /voice's own coverage paragraph.
const COVER = (/<p class="pdxvr-cover" data-pdxvr-cover="1">[\s\S]*?<\/p>/.exec(VOICE) || [""])[0];
must(COVER.length > 40, "voice.html no longer carries its pdxvr-cover coverage sentence");
const CARD_TEXT = textOf(COVER);
const NOTE = "Twenty-five hundred twenty-three seats have a board on file today. Every other seat says the room is not open.";
has(CARD_TEXT, NOTE, "copy: /voice's coverage sentence is not the one true sentence about the allow-list");

// ═════════════════════════════════════════════════════════════════════════════
section("5 · the nav rows did not move");
// ═════════════════════════════════════════════════════════════════════════════

// THE ROWS, FOUND BY THEIR OWN TEXT, the same way test-voice-hub.mjs finds them:
// the desktop menu nests two spans and an emoji, the mobile sheet is text.
//
// Swept against a comment-stripped copy, because index.html's prose explains its
// own chrome: a CSS comment in the hero's sheet contains the words "fixed <nav>
// carrying TWO stacked rows", and a sweep that reads that as an open tag runs to
// the next real </nav> a hundred kilobytes later and "finds" the whole document.
const PROSE_FREE = stripComments(INDEX);
{
  const rows = [...PROSE_FREE.matchAll(/<a\b[^>]*>(?:(?!<\/a>)[\s\S])*?District Voice(?:(?!<\/a>)[\s\S])*?<\/a>/g)]
    .map((m) => m[0]);
  // The destinations grid's District Voice tile folded into the Talk door.
  // Chrome still has two "District Voice" rows: the desktop Door 2 menu and
  // the mobile Your Vote tile. The Talk tile's label is "Talk", so it is not
  // counted here.
  eq(rows.filter((r) => /^<a class="pdxdest"/.test(r)).length, 0,
    "index.html's destinations grid still carries a separate District Voice tile");
  eq(rows.length, 2,
    `index.html carries ${rows.length} "District Voice" anchors — the desktop menu and the mobile sheet, now that the ` +
    "destinations tile is the Talk door");
  for (const row of rows) {
    const href = (/href="([^"]*)"/.exec(row) || [, ""])[1];
    eq(href, "/voice", `nav: a District Voice row points at ${JSON.stringify(href)}`);
    ok(/^<a\b/.test(row), "nav: a District Voice row is not an anchor");
  }
  // NO THIRD NAV ROW. The card is a card; the chrome carries the rows it should.
  const navs = [...PROSE_FREE.matchAll(/<nav\b[^>]*>[\s\S]*?<\/nav>/g)].join(" ");
  must(navs.length > 500, "no <nav> element could be read out of index.html");
  no(navs, "pdxhv-", "nav: the gate's card leaked into a nav element");
  no(navs, "/district/", "nav: a nav row links to one seat's board");
  no(navs, "/d/ut-", "nav: a nav row links to one seat's file");
}
// AND THE ADDRESS THE CARD AND THE ROWS SHARE IS SERVED AT 200, not hopped.
{
  const TOML = R("netlify.toml");
  const rules = [...TOML.matchAll(/^\[\[redirects\]\]\s*\n((?:^[ \t]{2}\S.*\n)+)/gm)].map((m) => {
    const body = m[1];
    const g = (k) => (new RegExp(`^[ \\t]{2}${k}\\s*=\\s*"?([^"\\n]*?)"?\\s*$`, "m").exec(body) || [, ""])[1];
    return { from: g("from"), to: g("to"), status: g("status") };
  });
  const voice = rules.filter((r) => /^\/voice\/?$/.test(r.from));
  eq(voice.length, 2, "rewrite: /voice and /voice/ are not both spelled out");
  for (const r of voice) {
    eq(r.to, "/voice.html", `rewrite: ${r.from} does not answer with the hub`);
    eq(r.status, "200", `rewrite: ${r.from} hops instead of answering`);
  }
  ok(!rules.some((r) => /^\/district\/\*/.test(r.from)),
    "rewrite: /district/* is splatted — an allow-list of named boards must not answer for every slug typed");
}

// ═════════════════════════════════════════════════════════════════════════════
section("6 · the allow-listed boards, and the person-file control is untouched");
// ═════════════════════════════════════════════════════════════════════════════

// THE ALLOW-LIST IS A TABLE OF NAMED ROWS, read out of its owner by booting it.
// It was one row when one board had opened; it is four now, and the fence is not
// the number — it is that the card's sentence COUNTS THE TABLE. A card that says
// "one seat" while four rows ship is a page understating the site to the reader
// it is trying to place, and that is the failure this block exists to catch.
{
  const win = makeSandbox();
  win.window = win;
  win.document = Object.assign({}, win.document, { getElementById: () => null });
  vm.runInContext(DV, vm.createContext(win), { filename: "district-voice.js" });
  const V = win.PDXVoice;
  must(!!V && V.BOARD_ROUTES, "district-voice.js no longer publishes BOARD_ROUTES");
  const rows = Object.keys(V.BOARD_ROUTES);
  ok(rows.length >= 1, "allow-list: no board is routed at all");
  eq(V.BOARD_ROUTES["ut-statesenate-3"], "/district/ut-sd-3",
    "allow-list: SD-3's row does not name its board");
  // EVERY ROW IS A DOOR THAT OPENS. A routed alias with no document behind it is
  // a card promising a room that 404s, which is worse than the empty sentence.
  for (const k of rows) {
    const route = String(V.BOARD_ROUTES[k]);
    ok(/^\/district\/[a-z]{2}-(?:(?:hd|sd|cd)-[1-9][0-9]*|(?:hd|sd)-[1-9][0-9]*-p[1-9]|gov|us-senate-[a-z][a-z0-9_]*)$/.test(route),
      `allow-list: ${k} routes to ${JSON.stringify(route)}, which is not a board address`);
    const doc = `district-${route.split("/").pop()}.html`;
    ok(existsSync(join(ROOT, doc)), `allow-list: ${k} routes at ${route} with no ${doc} behind it`);
    ok(new RegExp(`\\[\\[redirects\\]\\]\\s*\\n\\s*from = "${route}"\\n\\s*to = "${doc.replace(/^/, "/")}"\\n\\s*status = 200`).test(R("netlify.toml")),
      `allow-list: ${route} has no exact 200 rewrite onto /${doc} in netlify.toml`);
  }
  // AND THE CARD'S THIRD SENTENCE IS A COUNT OF THAT TABLE, not a description
  // somebody remembered to update. The number is spelled as a word, so the
  // assertion reads the word back. Section 2 bans a digit on the card face, so
  // a count past nine is spelled too ("Eighty-eight", "Five hundred twenty-four"),
  // never printed as a figure.
  const ONES = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
    "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen",
    "eighteen", "nineteen"];
  const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
  const under100 = (n) => n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? "-" + ONES[n % 10] : "");
  const spell = (n) => n < 100 ? under100(n)
    // Past a thousand the count is spelled in hundreds ("Twelve hundred
    // seventy-three", "Twenty-four hundred twenty-four"), as the card writes it.
    : n < 10000 ? under100(Math.floor(n / 100)) + " hundred" + (n % 100 ? " " + under100(n % 100) : "")
    : String(n);
  const spelled = spell(rows.length);
  const seatWord = rows.length === 0 ? spelled : spelled[0].toUpperCase() + spelled.slice(1);
  const verb = rows.length === 1 ? "seat has" : "seats have";
  has(CARD_TEXT, `${seatWord} ${verb} a board on file today`,
    `copy: /voice's allow-list sentence does not count the ${rows.length} rows BOARD_ROUTES actually holds`);
  eq(typeof V.COPY, "object", "the owner no longer publishes its COPY block");
  has(String(V.COPY.boardWhy || ""), "this room is not open",
    "copy: the card promises a sentence the hub does not print");
}
// THE PERSON-FILE CONTROL, AT EACH BOARD'S OWN ADDRESS. The homepage card points
// at /voice; the person file's board control points at the board of whichever
// seat that person holds — and the kicker and the route both come off the BOARDS
// row rather than being written into the function, which is what lets one
// control serve four boards without a branch per seat.
{
  has(DB, "'ut-statesenate-3': {", "district-board.js's BOARDS table lost SD-3's row");
  has(DB, "route: '/district/ut-sd-3'", "district-board.js's SD-3 route moved");
  has(DB, "pid: 'john_johnson'", "district-board.js's SD-3 pid moved");
  has(DB, "kick: 'District 3 board'", "district-board.js's SD-3 control lost its label");
  const fnSrc = (/function personLinkHtml\(pid\) \{[\s\S]*?\n  \}/.exec(DB) || [""])[0];
  must(fnSrc.length > 80, "district-board.js's personLinkHtml could not be located");
  has(fnSrc, "href=", "the board control is not an anchor");
  has(fnSrc, "b.kick", "the board control no longer takes its label from the board row");
  has(fnSrc, "b.route", "the board control no longer takes its address from the board row");
  ok(!/href="#"/.test(fnSrc), "the board control is a dead hash");
  no(fnSrc, "closeModal", "the board control dismisses the file instead of going somewhere");
  // AND THE PERSON FILE STILL HOLDS NO ALLOW-LIST OF ITS OWN.
  no(stripComments(PF), "'/district/", "person-file.js composes a board address itself");
  has(PF, "window.PDXDistrictBoard", "person-file.js no longer asks the board's owner for the control");
}

// ═════════════════════════════════════════════════════════════════════════════
section("7 · the money lane and the FD tables are unchanged");
// ═════════════════════════════════════════════════════════════════════════════

// (The card these walls were swept against left the homepage in PHASE 2.)
// THE FD TABLES, PINNED BY ROW COUNT, so a backfill smuggled in beside this pass
// fails here. Lifted to its terminating semicolon and evaluated as DATA, so no
// money code is booted by the test that asserts the money code was not touched.
{
  const FIN = R("pdx-finance.js");
  const lift = (decl) => {
    const a = FIN.indexOf(decl);
    must(a > 0, `pdx-finance.js no longer declares ${decl.trim()}`);
    const b = FIN.indexOf(";", a + decl.length);
    must(b > a, `could not find the end of ${decl.trim()}`);
    return FIN.slice(a + decl.length, b);
  };
  const docs = vm.runInNewContext("(" + lift("var PDX_FD_DOCUMENTS = ") + ")");
  const dis = vm.runInNewContext("(" + lift("var PDX_FD_DISCLOSURES = ") + ")");
  // Four rows when this pass shipped; the v352 disclosure-timeline pass added
  // five House Clerk rows (jeffries, scalise, jim_jordan, aoc, mike_johnson) and
  // the v355 pass added trump's OGE row, each on purpose and recorded in its
  // changelog entry and FINANCE_INTEGRITY.md.
  eq(Object.keys(docs).length, 10, "the FD document table no longer holds its ten rows");
  eq(Object.keys(dis).length, 0, "the FD disclosure table is no longer empty");
}

// (Section 8 booted the homepage card beside the record engines to prove it
// left them byte-identical. The card left the homepage in PHASE 2, so there is
// nothing left on Home to boot beside them.)

// ═════════════════════════════════════════════════════════════════════════════
section("9 · one version bump, and the entry says what it cost");
// ═════════════════════════════════════════════════════════════════════════════

{
  const VER = (/const CACHE_VERSION = '(v\d+)';/.exec(SW) || [, ""])[1];
  ok(/^v\d+$/.test(VER), `sw: CACHE_VERSION does not read as one version literal (got "${VER}")`);
  ok(Number(VER.slice(1)) >= 229, `sw: CACHE_VERSION is ${VER} — index.html changed and the shell was not re-issued`);
  eq((SW.match(/const CACHE_VERSION = /g) || []).length, 1, "sw: the worker declares its version more than once");

  // THE ENTRY THIS PASS FILED IS v229, PINNED rather than read off the live
  // constant. A changelog entry is a historical record: the claims this pass
  // made belong to the version it shipped in, forever, and asking whatever is
  // live to re-make them turns every later bump into a failure of this suite.
  const PIN = "v229";
  const at = SW.indexOf(`// ${PIN} - `);
  ok(at > 0, `sw: there is no ${PIN} changelog entry`);
  const nextHead = SW.slice(at + 1).match(/\n\/\/ v\d+ - /);
  const constAt = SW.indexOf("const CACHE_VERSION");
  const LOG = at > 0 ? SW.slice(at, Math.min(nextHead ? at + 1 + nextHead.index : constAt, constAt)) : "";
  ok(LOG.length > 200, `sw: the ${PIN} entry is too short to be naming anything (${LOG.length} chars)`);
  ok(LOG.split("\n").length <= 48,
    `sw: the ${PIN} entry is ${LOG.split("\n").length} lines — the worker ships whole on every deploy`);
  // Read as one line, so a claim broken across two comment lines still matches.
  const FLAT = LOG.replace(/\s*\n\/\/\s*/g, " ").replace(/\s+/g, " ");
  ok(/district voice/i.test(FLAT), `sw: the ${PIN} entry does not say which lane got a door`);
  ok(/\/voice/.test(FLAT), `sw: the ${PIN} entry does not name the address the card points at`);
  ok(/no equity copy/i.test(FLAT), `sw: the ${PIN} entry does not say there is no equity copy`);
  ok(/no location key/i.test(FLAT) || /not migrated/i.test(FLAT),
    `sw: the ${PIN} entry does not say the saved location key was left alone`);
  ok(/MIGRATION COST: none/i.test(FLAT), `sw: the ${PIN} entry does not state a migration cost of none`);
  ok(/index\.html/.test(FLAT), `sw: the ${PIN} entry does not name the shell that changed`);
  ok(/byte-identical/i.test(FLAT), `sw: the ${PIN} entry does not say the record engines did not move`);
  // AND IT IS THE NEWEST ENTRY, filed under the constant it explains rather than
  // above an older heading.
  eq((LOG.match(/\n\/\/ v\d+ - /g) || []).length, 0,
    `sw: another version heading sits inside the ${PIN} entry`);
  const prev = SW.indexOf("// v228 - ");
  ok(prev > 0 && prev < at, `sw: the ${PIN} entry is filed above v228 rather than after it`);
}
// AND THE SHELL STILL PRECACHES THE FRONT PAGE AND THE HUB, or the card ships on
// a warm device pointing at a document that device cannot open offline.
{
  const a = SW.indexOf("const SHELL_ASSETS = [");
  must(a > 0, "sw.js no longer declares SHELL_ASSETS");
  const list = SW.slice(a, SW.indexOf("\n];", a)).replace(/\/\*[\s\S]*?\*\//g, " ").replace(/^[ \t]*\/\/.*$/gm, " ");
  has(list, "'/'", "precache: / is not in SHELL_ASSETS");
  // v622: the precache is the gateway shell only; the room's files are runtime-cached on first use.
  for (const f of ["/voice.html", "/voice-room.js", "/district-voice.js"]) {
    ok(!list.includes(`'${f}'`), `precache: ${f} is runtime-cached, not on the v622 gateway-only precache`);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
section("10 · mutations: the fences above actually bite");
// ═════════════════════════════════════════════════════════════════════════════

// THE TWO FAILURES THE BRIEF NAMES, re-run against a mutated copy of the gate.
// A fence that passes a door pointed at "/" or a five hundred twenty-fifth seat invented in
// the count is decoration, so each mutant must trip the same check the real
// card passes above.
{
  const win = makeSandbox();
  win.window = win;
  win.document = Object.assign({}, win.document, { getElementById: () => null });
  vm.runInContext(DV, vm.createContext(win), { filename: "district-voice.js" });
  const N = Object.keys(win.PDXVoice.BOARD_ROUTES).length;
  const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
  const ONES = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven",
    "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
  const under100 = (n) => n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? "-" + ONES[n % 10] : "");
  const spellLow = (n) => n < 100 ? under100(n)
    : under100(Math.floor(n / 100)) + " hundred" + (n % 100 ? " " + under100(n % 100) : "");
  const spellCap = (n) => { const w = spellLow(n); return w[0].toUpperCase() + w.slice(1); };
  must(N >= 20 && N < 9999, `BOARD_ROUTES holds ${N} rows; the mutation speller covers 20–9998`);
  const countOk = (cover) => textOf(cover).indexOf(`${spellCap(N)} seats have a board on file today`) >= 0;
  ok(countOk(COVER), "mutation: /voice's real sentence fails its own count check");
  const plusOne = COVER.replace(`${spellCap(N)} seats`, `${spellCap(N + 1)} seats`);
  ok(plusOne !== COVER && !countOk(plusOne), `mutation: an invented seat (${spellCap(N + 1)}) passes the count check`);
}

report();
