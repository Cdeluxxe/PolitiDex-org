#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// Tests for THE FIVE BOARDS THAT OPENED BESIDE SD-3 — /district/ut-hd-16,
// /district/ut-sd-7, /district/ut-cd-2, /district/ut-hd-15 and /district/ut-sd-6
// ─────────────────────────────────────────────────────────────────────────────
// scripts/test-district-voice-sd3.mjs is the DEEP suite. It reads one board end
// to end — every band, every absence state, every wall — and it stays the file
// that does that, because reading a surface once carefully is worth more than
// reading it six times quickly.
//
// THIS IS THE SIBLING, AND IT ASKS ONE QUESTION SIX TIMES: is each address the
// same contract as SD-3, for its own seat? The five new boards are copies of a
// contract and not a new product, so what needs proving is not that a board
// works — SD-3's suite proves that — but that adding rows to a table did not
// quietly make six pages into one page with six URLs.
//
// HD-15 IS THE FOURTH COPY AND THE SHARPEST ONE. It shares Layton and Davis
// County with HD-16 and SD-7, so every assertion here that a document prints
// ITS OWN seat is doing real work on it: the three Layton boards differ by
// chamber and number and by nothing a template could infer from a place name.
// It is also the seat this suite USED to name as the neighbour with no board;
// that role moved to HD-14, which really has none.
//
// SD-6 IS THE FIFTH COPY, AND THE SENATE TWIN OF THAT PROBLEM. It sits in
// Davis County beside SD-7, and the Davis slate is exactly what once put Jerry
// Stevenson on the SD-7 card. §9 pins it by itself: band 1 is jstevenson on
// District 6, SD-7's band 1 is still Stuart Adams, and a BOARDS row mutated to
// carry SD-7's pid on SD-6 fails the same check the real row passes.
//
// THE FAILURE MODES, EVERY ONE OF WHICH SHIPS LOOKING FINE:
//
//   1. EVERY BOARD PAINTS SD-3. district-board.js resolves ACTIVE from the
//      document, so a document that forgot to declare its seat prints North
//      Ogden's heading, John Johnson's name and Weber County's room under a
//      Layton URL. §3 asserts all six documents declare their seat TWICE, and
//      §4 boots each one and reads the name that came out.
//   2. THE OFFICE LINE IS TIDIED. SD-7's roster row reads "Utah Senate
//      President" because the member who holds Senate District 7 presides over
//      that chamber; HD-16's reads "UT State Representative". A template that
//      composed "State Senator" from the chamber would be editing the record to
//      fit the page. §4 pins each printed office against the roster row AND
//      against its literal, so a roster correction is visible here rather than
//      silently absorbed.
//   3. THE CONGRESSIONAL SEAT GETS A WRITTEN-DOWN NAME. UT-2's holder is a JOIN
//      through voter-hub-location.js's _pdxUsHouseSeat(state, district), and a
//      pid copied into the board table would outlive the next map. §4 boots
//      ut-cd-2 with the real owner present and asserts the join's answer, then
//      boots it WITHOUT the owner and asserts "no member on file" — not a
//      guess, not the previous holder, not a roster scan.
//   4. THE ALLOW-LIST BECOMES A PATTERN. Six rows in four places. A
//      `/district/*` splat, or a `^ut-statehouse-\d+$` in the Function, would
//      open 75 Utah House districts with no document and no room. §1 and §2
//      assert named rows and the absence of any wildcard.
//   5. A COUNT IS INVENTED, OR A ZERO IS DRESSED AS DATA. §5 boots each board
//      against a store holding nothing and asserts three zeroes WITH their
//      provenance, and that the request carried this board's own alias.
//   6. EQUITY LANGUAGE REACHES A PUBLIC BOARD. §7 sweeps all five new
//      documents the way SD-3's suite sweeps the first.
//   7. THE FUNCTION LEARNS TO SELECT A ROW. §8 asserts every statement is an
//      aggregate and that no field a person could be reconstructed from is on
//      the wire.
//   8. THE HUB OFFERS THE EMPTY SENTENCE FOR A SEAT THAT NOW HAS A BOARD. §6
//      paints /voice for a reader in each of the five districts and asserts the
//      card is a door, and that a neighbouring seat's card still is not.
//
// Nine sections:
//
//   1. THE ADDRESSES — three exact 200s each, its own document, no splat.
//   2. THE FOUR ALLOW-LISTS AGREE, and a neighbour is on none of them.
//   3. THE DOCUMENTS — the seat declared twice, root-absolute, precached.
//   4. BAND 1 — the roster's office string, verbatim, and UT-2 is a join.
//   5. BAND 2 — structurally zero, in words, for this board's own seat.
//   6. THE HUB — Open board, not the empty sentence.
//   7. NO EQUITY LANGUAGE.
//   8. THE FUNCTION — aggregates only, and never a person row.
//   9. SD-6 BY ITSELF — Stevenson on District 6, Adams still on 7, and a
//      mutated row that swaps them fails.
//
//   node scripts/test-district-boards.mjs
//
// No database, no network, no browser. Exit code is non-zero on any failure.
// ─────────────────────────────────────────────────────────────────────────────

import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";
import { planBoards, SEAT_KEY_PATH_SEATS } from "./gen-district-boards.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
const there = (f) => existsSync(join(ROOT, f));

const MOD = R("district-board.js");
const DV = R("district-voice.js");
const VR = R("voice-room.js");
const LOC = R("voter-hub-location.js");
const FN = R("netlify/functions/district-board.mts");
const TOML = R("netlify.toml");
const SW = R("sw.js");

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const has = (h, n, m) => ok(String(h).indexOf(n) >= 0, `${m} — "${n}" missing`);
const no = (h, n, m) => ok(String(h).indexOf(n) < 0, `${m} — "${n}" present and must not be`);
const section = (t) => console.log(`\n   ── ${t}`);
function report() {
  if (failures.length) {
    console.log(`\n   ${passed} passed, ${failures.length} failed\n`);
    for (const f of failures) console.log(`   ✗ ${f}`);
    process.exit(1);
  }
  console.log(`\n   ✓ district boards: all ${passed} assertions passed`);
}
const must = (c, m) => { if (!c) { failures.push(`FIXTURE: ${m}`); report(); } else passed++; };

const blank = (m) => String(m).replace(/[^\n]/g, " ");
const htmlBare = (s) => String(s).replace(/<!--[\s\S]*?-->/g, blank);
const styleBare = (s) => String(s).replace(/<style\b[\s\S]*?<\/style>/gi, blank);
const scriptBare = (s) => String(s).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, blank);
const tagBare = (s) => String(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const textOf = (f) => tagBare(scriptBare(styleBare(htmlBare(R(f)))));

// ── THE SIX BOARDS, AS THIS SUITE EXPECTS TO FIND THEM ──────────────────────
// SD-3 is the CONTROL and is carried through every section deliberately: the
// five new boards are its contract, so a change that broke the copies and the
// original in the same way would otherwise pass. Its own deep suite is
// scripts/test-district-voice-sd3.mjs.
//
// `office` is the roster's string and is pinned here as a LITERAL rather than
// read out of cmp-data.js and compared to itself. §4 asserts both directions:
// the roster still says this, and band 1 still prints what the roster says.
const BOARDS = [
  {
    alias: "ut-sd-3", seat: "ut-statesenate-3", doc: "district-ut-sd-3.html",
    chamber: "statesenate", label: "State Senate", district: "3",
    pid: "john_johnson", join: false, control: true,
    heading: "Utah Senate District 3", office: "UT State Senator", member: "John Johnson",
    county: "Weber County", city: "North Ogden",
  },
  {
    alias: "ut-hd-16", seat: "ut-statehouse-16", doc: "district-ut-hd-16.html",
    chamber: "statehouse", label: "State House", district: "16",
    pid: "bob_j_stevenson_ut", join: false,
    heading: "Utah House District 16", office: "Utah State Representative", member: "Bob J Stevenson",
    county: "Davis County", city: "Layton",
  },
  {
    alias: "ut-sd-7", seat: "ut-statesenate-7", doc: "district-ut-sd-7.html",
    chamber: "statesenate", label: "State Senate", district: "7",
    pid: "stephanie_hollist", join: false,
    heading: "Utah Senate District 7", office: "Utah State Senator", member: "Stephanie Hollist",
    county: "Davis County", city: "Layton",
  },
  {
    alias: "ut-cd-2", seat: "ut-house-2", doc: "district-ut-cd-2.html",
    chamber: "house", label: "U.S. House", district: "2",
    // NO PID ON THE ROW THIS SUITE CARRIES EITHER. The expected holder below is
    // what the JOIN answers today, and §4 asks the join rather than asserting
    // the module knows this name.
    pid: "", join: true, joinPid: "maloy",
    heading: "2nd Congressional District", office: "U.S. Representative", member: "Celeste Maloy",
    county: "Washington County", city: "Cedar City",
  },
  {
    // THE FOURTH COPY, APPENDED AND NOT SORTED IN. district-board.js's BOARDS
    // is ordered by the order these boards opened and /voice's hallway prints
    // them in that order, so this row goes last here for the same reason it
    // goes last there. Note the office string: "Utah State Representative",
    // where HD-16's row reads "UT State Representative". Two members of the
    // same chamber, two spellings on the roster, and band 1 prints each as
    // written — which is exactly the tidying §4 exists to catch.
    alias: "ut-hd-15", seat: "ut-statehouse-15", doc: "district-ut-hd-15.html",
    chamber: "statehouse", label: "State House", district: "15",
    pid: "defay_h15", join: false,
    heading: "Utah House District 15", office: "Utah State Representative", member: "Ariel Defay",
    county: "Davis County", city: "Layton",
  },
  {
    // THE FIFTH COPY, APPENDED FOR THE SAME REASON. jstevenson is the roster
    // row cmp-data.js keys to "UT District 6"; the office is "Utah State
    // Senator" as that row spells it — not SD-3's "UT State Senator" and not
    // SD-7's "Utah Senate President". Three senators, three spellings.
    alias: "ut-sd-6", seat: "ut-statesenate-6", doc: "district-ut-sd-6.html",
    chamber: "statesenate", label: "State Senate", district: "6",
    pid: "tamara_tran_kaysville", join: false,
    heading: "Utah Senate District 6", office: "Utah State Senator", member: "Tamara Tran",
    county: "Davis County", city: "Layton",
  },
];
const NEW_BOARDS = BOARDS.filter((b) => !b.control);

// ── AND EVERY SEAT THE GENERATOR OPENED BESIDE THEM ──────────────────────────
// scripts/gen-district-boards.mjs writes one row per roster seat with a sitting
// pid. This suite still reads the SIX hand boards closely; the generated rows
// are read closely by scripts/test-district-boards-generated.mjs. What this
// suite asks of them is only that the allow-lists stay ONE list: the six plus
// exactly the planned rows, in every copy.
const PLANNED = planBoards().boards;
const ALL_SEATS = BOARDS.map((b) => b.seat).concat(PLANNED.map((b) => b.seat)).sort().join(",");
const ALL_ALIASES = BOARDS.map((b) => b.alias).concat(PLANNED.map((b) => b.alias)).sort().join(",");
const ALL_COUNT = BOARDS.length + PLANNED.length;
// THE OFFLINE COPIES ARE UTAH'S. Every other state's U.S. House and U.S. Senate
// boards are network pages by design (scripts/gen-district-boards.mjs says
// why), so sw.js holds the six and Utah's generated boards and no other.
const UT_PLANNED = PLANNED.filter((b) => !b.federal && !b.stateLeg && !b.outsideUtah);
const UT_ALIASES = BOARDS.map((b) => b.alias).concat(UT_PLANNED.map((b) => b.alias)).sort().join(",");
const UT_COUNT = BOARDS.length + UT_PLANNED.length;
// THE NEIGHBOURS ARE SEATS THE ROSTER NAMES NOBODY FOR. Every Senate seat and
// every congressional seat now has a sitting member and so a board; the House
// seats below have no pid, so they have no board, and the out-of-range seats
// (SD-30, UT-5) do not exist at all. HD-17 is still next door to HD-16.
const NEIGHBOURS = ["ut-hd-17", "ut-hd-13", "ut-hd-18", "ut-hd-3", "ut-sd-30", "ut-cd-5"];
must(NEIGHBOURS.every((n) => !PLANNED.some((b) => b.alias === n)),
  "a neighbour this suite relies on has a generated board — move it to a seat with no pid");
must(NEW_BOARDS.length === 5, `this suite expects five new boards, found ${NEW_BOARDS.length}`);

// ═════════════════════════════════════════════════════════════════════════════
// 1 · THE ADDRESSES
// ═════════════════════════════════════════════════════════════════════════════
section("1 · six addresses, three spellings each, and not one wildcard");

// EVERY REDIRECT THE FILE DECLARES, parsed off the source rather than through a
// TOML library, because what is asserted is the shape a human reads in the file.
const RULES = [...TOML.matchAll(/\[\[redirects\]\]\s*\n((?:\s*[a-z_]+\s*=\s*[^\n]+\n)+)/g)]
  .map((m) => {
    const f = (k) => (new RegExp(`^\\s*${k}\\s*=\\s*"?([^"\\n]+)"?`, "m").exec(m[1]) || [, ""])[1].trim();
    return { from: f("from"), to: f("to"), status: f("status") };
  });
must(RULES.length > 20, `netlify.toml parsed to only ${RULES.length} redirects`);

// THE SEAT-KEY PATHS (gen-district-boards.mjs SEAT_KEY_PATH_SEATS): the
// election-day wave's 70 U.S. House boards also answer at /district/<seat>,
// three exact 200 rewrites to the board's own document. They are held to that
// here and set aside, so every other /district/ rule keeps the one-address rule.
const _seatKeyOf = (from) => { const m = /^\/district\/([a-z]{2}-house-[1-9][0-9]*)(?:\/|\.html)?$/.exec(from); return m && SEAT_KEY_PATH_SEATS.has(m[1]) ? m[1] : null; };
const _allDistrictRules = RULES.filter((r) => r.from.indexOf("/district/") === 0);
const seatKeyRules = _allDistrictRules.filter((r) => _seatKeyOf(r.from));
const districtRules = _allDistrictRules.filter((r) => !_seatKeyOf(r.from));
eq(seatKeyRules.length, SEAT_KEY_PATH_SEATS.size * 3, "three seat-key rewrites per declared seat, and no others");
for (const r of seatKeyRules) {
  const seat = _seatKeyOf(r.from);
  eq(r.to, `/district-${seat.replace("-house-", "-cd-")}.html`, `${r.from} rewrites to its board's own document`);
  eq(String(r.status), "200", `${r.from} is a rewrite, not a redirect`);
}

for (const b of BOARDS) {
  const want = [`/district/${b.alias}`, `/district/${b.alias}/`, `/district/${b.alias}.html`];
  for (const from of want) {
    const hit = districtRules.filter((r) => r.from === from);
    eq(hit.length, 1, `${b.alias}: exactly one rewrite for ${from}`);
    if (hit.length === 1) {
      eq(hit[0].to, `/${b.doc}`, `${from} → this board's own document`);
      eq(hit[0].status, "200", `${from} is a rewrite and not a redirect`);
    }
  }
}
// AND NOTHING ELSE UNDER /district/ IS SERVED. The set of from-values is exactly
// the eighteen above: a nineteenth rule would be an address with no document, and
// a splat would be all of them.
eq(districtRules.length, ALL_COUNT * 3,
  `/district/ has exactly ${ALL_COUNT * 3} rules — one document, three spellings, ${ALL_COUNT} boards`);
for (const r of districtRules) {
  ok(r.from.indexOf("*") < 0 && r.from.indexOf(":") < 0,
    `no pattern in a /district/ rule (${r.from})`);
}
// THE ORDER INVARIANT SD-3's SUITE ALREADY KEEPS, restated across six boards:
// first match wins in netlify.toml, so no earlier rule may shadow these.
for (const b of BOARDS) {
  const mine = RULES.findIndex((r) => r.from === `/district/${b.alias}`);
  const shadow = RULES.findIndex((r, i) =>
    i < mine && (r.from === "/*" || (r.from.indexOf("*") >= 0 && r.from.indexOf("/district") === 0)));
  eq(shadow, -1, `${b.alias}: an earlier wildcard rule would answer before this one`);
}

// ═════════════════════════════════════════════════════════════════════════════
// 2 · THE FOUR ALLOW-LISTS
// ═════════════════════════════════════════════════════════════════════════════
section("2 · four lists, six rows each, and a neighbouring seat is on none of them");

// (a) THE CLIENT BOARD TABLE, run rather than read.
const bootBare = (seat) => {
  const win = makeSandbox();
  if (seat) win.__PDX_DISTRICT_BOARD_SEAT = seat;
  const ctx = vm.createContext(win);
  vm.runInContext(MOD, ctx, { filename: "district-board.js" });
  return win;
};
const W = bootBare("");
const B = W.PDXDistrictBoard;
must(B && B.BOARDS, "PDXDistrictBoard did not publish a BOARDS table");

eq(Object.keys(B.BOARD_SEATS).sort().join(","), ALL_SEATS,
  "district-board.js: the allow-list is exactly the six plus the generated seats");
for (const b of BOARDS) {
  const row = B.board(b.alias);
  must(!!row, `district-board.js: board("${b.alias}") answered nothing`);
  eq(row.seat, b.seat, `${b.alias}: the canonical key`);
  eq(row.route, `/district/${b.alias}`, `${b.alias}: the route it prints`);
  eq(B.board(b.seat), row, `${b.alias}: the canonical spelling finds the same row`);
  eq(row.pid, b.pid, `${b.alias}: the pid on the row (a congressional row carries none)`);
}
// THE CONGRESSIONAL ROW NAMES A LOOKUP, NOT A PERSON.
const CD = B.board("ut-cd-2");
ok(CD.usHouse && CD.usHouse.district === 2, "ut-cd-2: the row carries the usHouse lookup");
eq(CD.usHouse.state, "Utah",
  "ut-cd-2: the lookup is given the state NAME — _pdxUsHouseSeat indexes on the roster's own string");

// (b) THE HUB'S ROUTE TABLE.
const dvWin = makeSandbox();
vm.runInContext(DV, vm.createContext(dvWin), { filename: "district-voice.js" });
const V = dvWin.PDXVoice;
must(V && V.BOARD_ROUTES, "district-voice.js did not publish BOARD_ROUTES");
eq(Object.keys(V.BOARD_ROUTES).sort().join(","), ALL_SEATS,
  "district-voice.js: BOARD_ROUTES holds exactly the six plus the generated rows");
for (const b of BOARDS) {
  eq(V.BOARD_ROUTES[b.seat], `/district/${b.alias}`, `BOARD_ROUTES[${b.seat}]`);
  eq(V.boardPath(b.alias), `/district/${b.alias}`, `boardPath("${b.alias}") — the alias spelling`);
  eq(V.boardPath(b.seat), `/district/${b.alias}`, `boardPath("${b.seat}") — the canonical spelling`);
}

// (c) THE FUNCTION'S COPY, read off the source it ships.
const fnSeats = (() => {
  const m = /const BOARD_SEATS: Record<string, 1> = \{([\s\S]*?)\};/.exec(FN);
  must(!!m, "district-board.mts no longer declares BOARD_SEATS in a shape this suite can read");
  return [...m[1].matchAll(/"([a-z0-9_-]+)":\s*1/g)].map((x) => x[1]).sort();
})();
eq(fnSeats.join(","), ALL_SEATS,
  "district-board.mts: BOARD_SEATS is the same seats the client holds");
ok(!/\\d\+|\[0-9\]\+|\.\*/.test((/const BOARD_SEATS[\s\S]*?\};/.exec(FN) || [""])[0]),
  "district-board.mts: the allow-list is rows and not a pattern");

// (d) AND A NEIGHBOUR IS ON NONE OF THEM. HD-17 is next door to HD-16, HD-13
// and HD-18 sit in Davis County beside the Layton boards, and not one of them
// has a document, a room or a reader, because the roster names nobody sitting
// in them. This is the whole reason the list is a list. HD-14, SD-4, SD-5,
// SD-8, UT-1 and UT-3 used to be on this line and came off it the day the
// generator opened them; a pass that opens a board has to move the
// counter-example to a seat that still has none, or this sweep stops testing
// anything.
for (const near of NEIGHBOURS) {
  eq(B.board(near), null, `district-board.js: ${near} has no board`);
  eq(V.boardPath(near), "", `district-voice.js: ${near} gets no route`);
  ok(fnSeats.indexOf(near) < 0, `district-board.mts: ${near} is not on the server's list`);
  ok(!there(`district-${near}.html`), `…and ${near} has no document on disk either`);
}
// THE SPLAT IS ASSERTED ABSENT FROM THE RULES AND NOT FROM THE FILE. The
// comment block above those eighteen rules explains at length why /district/* is
// the wrong shape here, so a substring sweep of the bytes would fail on the
// paragraph that keeps the wall.
ok(!RULES.some((r) => r.from.indexOf("/district") === 0 && r.from.indexOf("*") >= 0),
  "netlify.toml: no /district/ splat rule");
ok(!/from\s*=\s*"\/district\/[^"]*\*/.test(TOML), "netlify.toml: …by any spelling");

// ═════════════════════════════════════════════════════════════════════════════
// 3 · THE DOCUMENTS
// ═════════════════════════════════════════════════════════════════════════════
section("3 · each document says which seat it is, twice, and never infers it");

for (const b of BOARDS) {
  must(there(b.doc), `${b.doc} is not on disk`);
  const doc = R(b.doc);
  const text = textOf(b.doc);

  // THE SEAT, DECLARED TWICE. A sync flag in the head (read at module load, so
  // the scalar exports answer for this board) and the host's own attribute
  // (read by mount(), so the paint cannot resolve to another seat).
  has(doc, `window.__PDX_DISTRICT_BOARD_SEAT = '${b.alias}'`,
    `${b.doc}: the head declares this board's seat`);
  has(doc, `id="pdx-district-board" data-pdxdb-seat="${b.alias}"`,
    `${b.doc}: the host declares it too`);
  eq((doc.match(/__PDX_DISTRICT_BOARD_SEAT\s*=/g) || []).length, 1,
    `${b.doc}: the seat is declared once in the head, not twice with two answers`);
  // AND NO OTHER BOARD'S ALIAS IS DECLARED ON IT.
  for (const other of BOARDS) {
    if (other.alias === b.alias) continue;
    no(doc, `data-pdxdb-seat="${other.alias}"`, `${b.doc}: does not host ${other.alias}`);
    no(doc, `__PDX_DISTRICT_BOARD_SEAT = '${other.alias}'`, `${b.doc}: does not declare ${other.alias}`);
  }

  has(doc, "window.__PDX_DISTRICT_BOARD_DOC = true", `${b.doc}: the board-document flag`);
  has(doc, 'data-pdxdb-boot="waiting"', `${b.doc}: the host boots as waiting, not as a number`);
  has(doc, `<link rel="canonical" href="https://politidex.fyi/district/${b.alias}"`,
    `${b.doc}: canonical is its own address`);
  has(text, b.heading, `${b.doc}: the heading names this seat`);

  // ROOT-ABSOLUTE ONLY. /district/<alias>/ is served 200, so a bare src would
  // resolve under it, the rewrite would answer with this document, and the
  // browser would parse HTML as JavaScript.
  for (const u of [...doc.matchAll(/\b(?:src|href)="([^"]*)"/g)].map((m) => m[1])) {
    ok(/^(?:https?:|\/|#|mailto:|data:)/.test(u), `${b.doc}: "${u}" is not root-absolute`);
  }

  // NO HEADCOUNT IN THE SERVED MARKUP. Band 2's figures arrive from the
  // Function or they do not arrive; a number in the file is a number that is
  // true for nobody.
  const invented = [...text.matchAll(/\b(\d+)\s+(verified|residents?|neighbours?|neighbors?|people|participants)\b/gi)]
    .map((m) => m[0]);
  eq(invented.length, 0, `${b.doc}: no headcount in the served copy — found ${JSON.stringify(invented)}`);

  // THE SHELL KNOWS THIS DOCUMENT BY NAME.
  has(SW, `'/${b.doc}'`, `sw.js: ${b.doc} is precached`);
  has(SW, `'${b.alias}': '/${b.doc}'`, `sw.js: the offline branch maps /district/${b.alias} to its own document`);
}
// AND THE OFFLINE BRANCH ASKS THE MAP RATHER THAN THE FIRST BOARD. The single
// shell.match('/district-ut-sd-3.html') this replaced would have served Weber
// County's heading under every one of the six addresses.
has(SW, "const boardFile = districtBoardDoc(url && url.pathname);",
  "sw.js: the offline board response is resolved per path");
ok(!/shell\.match\(["']\/district-ut-sd-3\.html["']\)/.test(SW),
  "sw.js: no branch answers a district nav with SD-3's document unconditionally");

// AND THE MAP IS RUN, NOT READ. The two assertions above are substring checks
// over the source; this one evaluates districtBoardDoc() and DISTRICT_BOARD_NAV_RE
// out of sw.js and asks every spelling of every address what it would be handed
// with no network. The failure it exists to catch is the one a substring check
// cannot see: a path that matches the nav regex, misses the document map, and
// falls through to whichever board answered first.
{
  const slice = SW.slice(SW.indexOf("const DISTRICT_BOARD_NAV_RE ="),
    SW.indexOf("\n}", SW.indexOf("function districtBoardDoc(")) + 2);
  must(slice.indexOf("function districtBoardDoc(") > 0,
    "sw.js: the offline board map and its lookup are no longer one adjacent block");
  const off = vm.runInNewContext(
    slice + "\n;({ re: DISTRICT_BOARD_NAV_RE, docs: DISTRICT_BOARD_DOCS, doc: districtBoardDoc })");

  eq(Object.keys(off.docs).sort().join(","), UT_ALIASES,
    "sw.js: DISTRICT_BOARD_DOCS is not exactly the six plus Utah's generated aliases");
  eq(new Set(Object.values(off.docs)).size, UT_COUNT,
    "sw.js: two board addresses point at one document offline — one of them would print the other's seat");

  for (const b of BOARDS) {
    for (const spelling of [`/district/${b.alias}`, `/district/${b.alias}/`, `/district/${b.alias}.html`]) {
      ok(off.re.test(spelling), `sw.js: ${spelling} is not recognised as a board nav`);
      eq(off.doc(spelling), `/${b.doc}`, `sw.js: ${spelling} offline is not its own document`);
      // AND IT IS EMPHATICALLY NOT ANOTHER BOARD'S. SD-3 is the default and
      // HD-16 is one number from HD-15, so those are the two wrong answers a
      // reader would believe.
      for (const other of BOARDS) {
        if (other.alias === b.alias) continue;
        ok(off.doc(spelling) !== `/${other.doc}`,
          `sw.js: ${spelling} offline would serve ${other.doc}`);
      }
    }
  }
  // A NEIGHBOUR GETS NO DOCUMENT AND NO MATCH, so it cannot fall through to one.
  for (const near of NEIGHBOURS) {
    ok(!off.re.test(`/district/${near}`), `sw.js: /district/${near} matches the board nav regex`);
    eq(off.doc(`/district/${near}`), "", `sw.js: /district/${near} resolves a board document`);
  }
  ok(!/\[a-z\]\{2\}-\(\?:hd\|sd\|cd\)/.test(
    (/const DISTRICT_BOARD_NAV_RE =[\s\S]*?;/.exec(SW) || [""])[0]),
    "sw.js: the nav regex became a pattern over every district in the state");
}

// THE MODULE IS ONE MODULE. Six boards, no second implementation.
for (const f of ["district-board-hd16.js", "district-board-sd7.js", "district-board-cd2.js",
                 "district-board-hd15.js", "district-board-sd6.js", "district-board-2.js"]) {
  ok(!there(f), `there is no forked board implementation (${f})`);
}

// ═════════════════════════════════════════════════════════════════════════════
// 4 · BAND 1
// ═════════════════════════════════════════════════════════════════════════════
section("4 · band 1 prints the roster's own office string, and UT-2 is a join");

// THE ROSTER, RUN ONCE. It is the source band 1 reads and the source this suite
// compares against, so a roster edit shows up as a failure here rather than as a
// page quietly agreeing with itself.
const ROSTER = (() => {
  const win = makeSandbox();
  vm.runInContext(R("cmp-data.js"), vm.createContext(win), { filename: "cmp-data.js" });
  return win.CMP_DATA;
})();
must(ROSTER && Object.keys(ROSTER).length > 100, "cmp-data.js did not produce a roster");

// One board, booted with the files that document ships, and band 1 asked
// directly. `withJoin` decides whether voter-hub-location.js — the one owner of
// "who holds this congressional district" — is present, which is the difference
// between /district/ut-cd-2 in a browser and the same page with that script
// removed.
function band1(b, withJoin) {
  const win = makeSandbox();
  win.__PDX_DISTRICT_BOARD_SEAT = b.alias;
  const ctx = vm.createContext(win);
  const files = ["cmp-data.js", "issue-map.js"];
  if (withJoin) files.push("voter-hub-location.js");
  files.push("district-board.js");
  for (const f of files) vm.runInContext(R(f), ctx, { filename: f });
  const M = win.PDXDistrictBoard;
  must(M && typeof M.seatHtml === "function", `${b.alias}: the module did not publish seatHtml`);
  return { win, M, html: M.seatHtml() };
}

for (const b of BOARDS) {
  // A STATE BOARD IS BOOTED THE WAY ITS DOCUMENT BOOTS: without the location
  // module, which those three documents do not load and do not need.
  const withJoin = b.join;
  const { M, html } = band1(b, withJoin);
  const pid = b.join ? b.joinPid : b.pid;

  eq(M.SEAT, b.seat, `${b.alias}: the module resolved this document's seat`);
  eq(M.ALIAS, b.alias, `${b.alias}: …and its alias`);
  eq(M.ROUTE, `/district/${b.alias}`, `${b.alias}: …and its route`);
  eq(M.PID, pid, `${b.alias}: the holder the module answers`);

  const row = ROSTER[pid];
  must(row && row.name, `${b.alias}: the roster has no row for ${pid}`);
  // THE PIN, BOTH WAYS. The roster still spells the office this way…
  eq(row.office, b.office, `${b.alias}: the roster's office string for ${pid}`);
  eq(row.name, b.member, `${b.alias}: the roster's name for ${pid}`);
  // …and band 1 prints it as spelled, composing nothing.
  has(html, 'data-pdxdb-band="seat"', `${b.alias}: band 1 declares itself`);
  has(html, `<p class="pdxdb-seat-office">${b.office}</p>`,
    `${b.alias}: the office line is the roster's string, verbatim`);
  has(html, row.name, `${b.alias}: band 1 names the sitting member`);
  has(html, `href="/p/${pid}"`, `${b.alias}: …linked to their person file`);
  // NO SCORECARD. A district page that printed a member's record would be a
  // person page with a place's title.
  no(html, "data-party", `${b.alias}: band 1 prints no party`);
  ok(!/\b(score|kept|broken|pending)\b/i.test(html), `${b.alias}: band 1 prints no record figures`);
  ok(html.length < 1200, `${b.alias}: band 1 is a seat, not a dossier (${html.length} chars)`);
}

// THE CHAMBER IS NOT CONFUSED, IN EITHER DIRECTION. A state seat whose page
// called itself congressional would be wrong about which body makes the laws on
// its own table; the congressional one must not call itself a state seat.
for (const b of BOARDS) {
  const text = textOf(b.doc);
  const { html } = band1(b, b.join);
  const FEDERAL = /\b(Congress|Congressional|Congressman|Congresswoman|U\.S\. Senator|U\.S\. Representative|House of Representatives)\b/;
  if (b.join) {
    ok(FEDERAL.test(text), `${b.doc}: a congressional district says so`);
    ok(!/\bState (Senate|House|Senator|Representative)\b/.test(html),
      "ut-cd-2: band 1 does not call a federal seat a state one");
  } else {
    ok(!FEDERAL.test(text), `${b.doc}: a state seat's copy uses no federal word`);
    ok(!FEDERAL.test(html), `${b.alias}: …and neither does band 1`);
  }
}

// ── THE JOIN, AND THE SENTENCE WHEN IT IS EMPTY ─────────────────────────────
{
  // The owner is asked directly, with the arguments the board row carries.
  const { win } = band1(BOARDS[3], true);
  must(typeof win._pdxUsHouseSeat === "function",
    "voter-hub-location.js did not publish _pdxUsHouseSeat on the cd-2 boot");
  eq(win._pdxUsHouseSeat("Utah", 2), "maloy", "_pdxUsHouseSeat('Utah', 2) is the holder band 1 printed");
  // THE MODULE NEVER WRITES THAT NAME DOWN. This is the assertion that keeps the
  // congressional board honest across a redistricting.
  // (Quoted: HD-52's generated row carries 'cory_maloy_h52', a different
  // person's pid that merely contains the substring.)
  no(MOD, "'maloy'", "district-board.js does not carry a congressional pid");
  ok(!/\bmaloy\b/.test(MOD.replace(/cory_maloy_h52/g, "")), "…by any spelling");
  for (const b of BOARDS) no(R(b.doc), "maloy", `${b.doc} does not carry a congressional pid either`);
}
{
  // THE OWNER ABSENT — which is also a cold roster and a genuinely empty join,
  // and all three print the same sentence. NOT a guess, not a roster scan, not
  // the previous holder.
  const { M, html } = band1(BOARDS[3], false);
  eq(M.PID, "", "ut-cd-2 without the lookup: the module answers no holder");
  has(html, 'data-pdxdb-seat-state="nobody"', "ut-cd-2 without the lookup: band 1 says the state out loud");
  has(html, "No member on file for this seat.", "ut-cd-2 without the lookup: the honest sentence");
  ok(!/href="\/p\//.test(html), "…and no person link to nowhere");
  for (const name of ["Maloy", "Celeste", "Owens", "Curtis", "Stewart"]) {
    no(html, name, `ut-cd-2 without the lookup: band 1 does not guess "${name}"`);
  }
  // AND THE DOCUMENT LOADS THAT OWNER, so the browser case is the join and not
  // this fallback. The other composer boards resolve their holder from a roster
  // key; they load the location module only for the hallway's seat resolver
  // behind "Prove you live here" (one residency check covers every composer
  // seat the saved location names), and never print a "you are in" line — the
  // sweep below holds that. A board with no composer loads no location module.
  const loads = (f, u) => [...R(f).matchAll(/\bsrc="([^"]*)"/g)].some((m) => m[1].indexOf(u) >= 0);
  ok(loads("district-ut-cd-2.html", "/voter-hub-location.js"),
    "district-ut-cd-2.html loads the owner of the congressional join");
  for (const b of BOARDS) {
    if (b.join) continue;
    const composer = loads(b.doc, "/district-composer.js");
    ok(composer ? loads(b.doc, "/district-voice.js") : !loads(b.doc, "/voter-hub-location.js"),
      composer ? `${b.doc}: the location module is here only with the hallway resolver for the proof button`
               : `${b.doc}: no location module on a roster-keyed board`);
  }
  // NO PERSONAL LOCATION LINE ANYWHERE. "You are in HD-16" is a claim about a
  // stranger, and this pass did not seed residency.
  for (const b of BOARDS) {
    const text = textOf(b.doc);
    for (const p of ["You are in", "your district", "Your district", "you live in"]) {
      no(text, p, `${b.doc}: no personal residency claim ("${p}")`);
    }
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// 5 · BAND 2
// ═════════════════════════════════════════════════════════════════════════════
section("5 · who is in the room: three zeroes, their provenance, and this seat's alias");

function hostEl() {
  const el = {
    innerHTML: "", _attrs: {},
    setAttribute(k, v) { this._attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k) ? this._attrs[k] : null; },
    appendChild() {},
  };
  return el;
}
const flush = (n = 12) => {
  let p = Promise.resolve();
  for (let i = 0; i < n; i++) p = p.then(() => new Promise((r) => setTimeout(r, 0)));
  return p;
};

// THE EMPTY ROOM, WHICH IS THE TRUE STATE OF ALL SIX BOARDS TODAY. Nothing has
// been filed in any of them, and the page's job is to say that in words rather
// than to print 0 and let a reader decide what it meant.
const EMPTY = (seat) => ({
  seat,
  counts: { verified: 0, stance: 0, participants: 0 },
  stores: { verified: true, stance: false, participants: true },
  rooms: [],
});

for (const b of BOARDS) {
  const win = makeSandbox();
  win.__PDX_DISTRICT_BOARD_SEAT = b.alias;
  const ctx = vm.createContext(win);
  const urls = [];
  win.fetch = (url) => {
    urls.push(String(url));
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(EMPTY(b.seat)) });
  };
  win.PDXStances = { all: () => [], count: () => 0 };
  win.PDXYourFile = { answered: () => [], position: () => null };
  win.PDXVotingRecord = { fetchMember: () => Promise.resolve({ items: [], summary: {} }) };
  for (const f of ["cmp-data.js", "issue-map.js", "issue-colors.js", "stance-sides.js"]) {
    vm.runInContext(R(f), ctx, { filename: f });
  }
  vm.runInContext(MOD, ctx, { filename: "district-board.js" });

  const M = win.PDXDistrictBoard;
  const el = hostEl();
  el.setAttribute("data-pdxdb-seat", b.alias);
  ok(M.mount(el) === true, `${b.alias}: the board mounts on its own host`);

  // THE REQUEST CARRIES THIS BOARD'S ALIAS AND NO OTHER. This is the assertion
  // that catches six pages sharing one seat.
  const counted = urls.filter((u) => u.indexOf("/api/district-board") === 0);
  eq(counted.length, 1, `${b.alias}: exactly one count request`);
  eq(counted[0], `/api/district-board?seat=${b.alias}`, `${b.alias}: …for this seat`);
  ok(urls.every((u) => u.indexOf("http") !== 0), `${b.alias}: nothing is fetched cross-origin`);

  const band = M.roomHtml("ok", EMPTY(b.seat));
  has(band, 'data-pdxdb-band="room"', `${b.alias}: band 2 declares itself`);
  // THREE ZEROES, EACH WITH ITS NOUN. Not a bare 0, not a dash, not a blank.
  eq((band.match(/data-pdxdb-count="0"/g) || []).length, 3,
    `${b.alias}: three counts, all structurally zero`);
  eq((band.match(/0 people/g) || []).length, 3, `${b.alias}: …each printed as a sentence`);
  // AND THE PROVENANCE. The stance row has no store at all and says so; the
  // other two have open stores holding nobody, which is a different fact.
  eq((band.match(/data-pdxdb-store="absent"/g) || []).length, 1,
    `${b.alias}: one figure has no store behind it`);
  eq((band.match(/data-pdxdb-store="present"/g) || []).length, 2,
    `${b.alias}: …and two are open stores holding nobody`);
  has(band, "on hand", `${b.alias}: the absence line is the money lane's grammar`);
  ok(!/\byet\b/i.test(tagBare(band)), `${b.alias}: band 2 promises no record that may not come`);
  ok(!/\d\s*%/.test(band), `${b.alias}: no proportion, so no majority`);

  // A READ THAT FAILED IS THE THIRD ANSWER AND IS NEVER A ZERO.
  const unread = M.roomHtml("unread", null);
  ok(!/data-pdxdb-count="0"/.test(unread), `${b.alias}: a failed read prints no zero`);
  has(unread, "could not read", `${b.alias}: …it says it could not read the room`);
}

// ═════════════════════════════════════════════════════════════════════════════
// 6 · THE HUB
// ═════════════════════════════════════════════════════════════════════════════
section("6 · /voice offers a door for these five seats and still refuses the neighbours");

// THE RETURN HELPER, SLICED OUT OF ITS OWNER, exactly as test-voice-hub.mjs
// does: voice-room.js asks it for the finder's return intent, and the module
// that owns it is 255 KB of location picker.
const RET_SRC = (() => {
  const at = LOC.indexOf("window.PDXReturn = (function () {");
  must(at > 0, "voter-hub-location.js no longer declares window.PDXReturn");
  const end = LOC.indexOf("\n  })();", at);
  must(end > at, "the PDXReturn IIFE has no closing line this suite can find");
  return LOC.slice(at, end + "\n  })();".length);
})();

// The hub painted for real: district-voice.js and voice-room.js booted together
// in the order voice.html loads them, against a saved location that resolves the
// levels a reader in this district would have.
function hub(levels, loc, people) {
  const win = makeSandbox();
  let now = 1000000;
  win.Date = { now: () => now };
  const mk = (id) => ({
    id, innerHTML: "", _attrs: {},
    setAttribute(k, v) { this._attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k) ? this._attrs[k] : null; },
  });
  const els = {
    "pdx-voice-standing": mk("pdx-voice-standing"),
    "pdx-voice-seats": mk("pdx-voice-seats"),
  };
  win.document.getElementById = (id) => els[id] || null;
  win.__PDX_VOICE_DOC = true;
  win.location = {
    href: "https://politidex.fyi/voice", pathname: "/voice", search: "", hash: "",
    origin: "https://politidex.fyi", assign() {}, replace() {},
  };
  win._hasUserLocation = true;
  win._currentVoterLocation = loc;
  win.pdxRepsForMe = () => ({ located: true, state: loc.state, county: loc.county, levels });
  win.PROFILES = {};
  win.CMP_DATA = {};
  win._pdxPersonById = (pid) => (people && people[pid]) || null;
  const ctx = vm.createContext(win);
  let err = null;
  try {
    vm.runInContext(RET_SRC, ctx, { filename: "voter-hub-location.js#PDXReturn" });
    vm.runInContext(DV, ctx, { filename: "district-voice.js" });
    vm.runInContext(VR, ctx, { filename: "voice-room.js" });
  } catch (e) { err = e; }
  now += 20000;
  let state = "";
  try { state = win.PDXVoiceRoom.paint(); } catch (e) { err = err || e; }
  return { win, err, state, list: els["pdx-voice-seats"].innerHTML };
}
const level = (b) => ({
  key: b.chamber, seat: b.chamber, label: b.label, statewide: false,
  district: b.district, pid: b.join ? b.joinPid : b.pid, resolved: true,
});

// THE EMPTY SENTENCE, read off the module that owns it so the assertion cannot
// drift from the copy.
const NONE = V.COPY && V.COPY.boardNone;
must(typeof NONE === "string" && NONE.length > 10,
  "district-voice.js publishes no boardNone sentence for this suite to look for");

for (const b of NEW_BOARDS) {
  const pid = b.join ? b.joinPid : b.pid;
  const h = hub([level(b)], { state: "Utah", city: b.city, county: b.county },
    { [pid]: { name: b.member, pid } });
  ok(!h.err, `${b.alias}: the hub boots (${h.err ? h.err.message : "ok"})`);
  has(h.list, `href="/district/${b.alias}"`, `${b.alias}: the card carries a door to this board`);
  has(h.list, "Open board", `${b.alias}: …and the door reads "Open board"`);
  has(h.list, 'data-pdxvr-board="on"', `${b.alias}: …and the card says it has one`);
  no(h.list, NONE, `${b.alias}: the card is not the empty sentence`);
  has(h.list, b.member, `${b.alias}: the card still names the sitting member`);
  // NO COUNT IN THE HALLWAY. A hallway says which rooms exist and nothing about
  // how busy they are.
  ok(!/\b\d+\s+(people|person|neighbours|neighbors|residents)\b/i.test(tagBare(h.list)),
    `${b.alias}: the hub card prints no headcount`);
}

// AND THE NEIGHBOUR STILL GETS WORDS. HD-17 is not HD-16, and that exclusivity
// IS the product: a reader handed the next district's board is handed a room
// they cannot speak in. This subject used to be HD-15, then HD-14; both have
// documents now, and a seat that has one cannot prove anything about a seat
// that does not. HD-17 has no sitting pid on the roster, so the generator
// skipped it and it has no row anywhere.
{
  const near = {
    key: "statehouse", seat: "statehouse", label: "State House", statewide: false,
    district: "17", pid: "", resolved: true,
  };
  const h = hub([near], { state: "Utah", city: "Farmington", county: "Davis County" }, {});
  ok(!h.err, `hd-17: the hub boots (${h.err ? h.err.message : "ok"})`);
  has(h.list, NONE, "hd-17: a seat with no board gets the empty sentence");
  has(h.list, 'data-pdxvr-board="off"', "hd-17: …and the card says it has no door");
  no(h.list, "Open board", "hd-17: …and no door labelled as one");
  for (const b of BOARDS) {
    no(h.list, `/district/${b.alias}`, `hd-17: no board address is offered (${b.alias})`);
  }
  ok(!/\byet\b/i.test(tagBare(h.list)), "hd-17: a seat with no board is not a seat waiting for one");
}

// ALL SIX SEATS IN ONE READER'S HALLWAY, which is not a real location but is
// the arithmetic: six doors, six addresses, no address printed twice. The two
// Layton House seats are both in here on purpose — HD-15 and HD-16 are one
// number apart and each must print its own address exactly once.
{
  const h = hub(BOARDS.map(level), { state: "Utah", city: "Layton", county: "Davis County" },
    Object.fromEntries(BOARDS.map((b) => {
      const pid = b.join ? b.joinPid : b.pid;
      return [pid, { name: b.member, pid }];
    })));
  ok(!h.err, `all six: the hub boots (${h.err ? h.err.message : "ok"})`);
  eq((h.list.match(/class="pdxvr-door"/g) || []).length, BOARDS.length, "all six: six doors");
  for (const b of BOARDS) {
    // One door per board, and its seat line (v381) links the same board once.
    eq((h.list.match(new RegExp(`class="pdxvr-door" href="/district/${b.alias}"`, "g")) || []).length, 1,
      `all six: ${b.alias} is offered exactly once`);
    eq((h.list.match(new RegExp(`href="/district/${b.alias}"`, "g")) || []).length, 2,
      `all six: ${b.alias}'s door and seat line are not the only two links to it`);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// 7 · NO EQUITY LANGUAGE
// ═════════════════════════════════════════════════════════════════════════════
section("7 · a public board does not read like a place to buy into");

// THE SPECIFIED SWEEP, over the raw bytes of each new document: a comment ships
// to the reader too, so "we sell nothing here" in a banner is still the
// vocabulary appearing on the page.
const BANNED_LITERAL = /share[s]|stock[s]|unit[s]|Reg CF|20%|freeze|dues/gi;
for (const b of NEW_BOARDS) {
  const hits = [...R(b.doc).matchAll(BANNED_LITERAL)].map((m) => m[0]);
  eq(hits.length, 0, `${b.doc}: zero matches for the equity sweep — found ${JSON.stringify(hits)}`);
}
// AND THE WIDER VOCABULARY, over what a reader actually sees.
const BANNED_WORDS = /\b(shares?|stocks?|units?|dues|freeze|frozen|equity|equities|dividend|investor|investment|valuation|pro rata|cap table|subscription agreement|accredited)\b/gi;
for (const b of NEW_BOARDS) {
  const hits = [...textOf(b.doc).matchAll(BANNED_WORDS)].map((m) => m[0]);
  eq(hits.length, 0, `${b.doc} (visible text): no equity vocabulary — found ${JSON.stringify(hits)}`);
}
for (const b of NEW_BOARDS) {
  const text = textOf(b.doc);
  ok(!/\d\s*%/.test(text), `${b.doc}: no percentage in the visible copy`);
  ok(!/\byet\b/i.test(text), `${b.doc}: the visible copy never says "yet"`);
  // NO COMPOSER, NO PROCESSOR, NO IDENTITY VENDOR. All three are still out.
  for (const v of ["stripe", "veriff", "persona", "plaid", "onfido", "jumio"]) {
    ok(!new RegExp("\\b" + v + "\\b", "i").test(R(b.doc)), `${b.doc}: no ${v}`);
  }
  for (const p of ["the district supports", "the district opposes", "majority of residents",
                   "most residents", "district favors", "district favours"]) {
    ok(!new RegExp(p, "i").test(R(b.doc)), `${b.doc}: no claim that "${p}…"`);
  }
  // AND NO DIRECTION MATCH ON A BOARD. It is a person-file instrument.
  for (const u of [...R(b.doc).matchAll(/\bsrc="([^"]*)"/g)].map((m) => m[1])) {
    ok(u.indexOf("direction-match") < 0, `${b.doc}: no Direction Match on a board (${u})`);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// 8 · THE FUNCTION
// ═════════════════════════════════════════════════════════════════════════════
section("8 · the endpoint still aggregates, and still cannot return a person");

// EVERY STATEMENT IS AN AGGREGATE. Not one select in this file names a column
// that is not a count or an issue key, so a client cannot reconstruct a person
// from what it is handed even by accident.
// Band 2's voice union (one hash column per branch, consumed only by
// countDistinct) is checked on its own terms in
// test-district-board-composer.mjs and cut out here, so every OTHER select is
// held to this rule.
const VOICE_UNION = (FN.match(/const voicePeople = db[\s\S]*?\.as\("voice_people"\);/) || [""])[0];
ok(!VOICE_UNION || /select\(\{ v: countDistinct\(voicePeople\.h\) \}\)/.test(FN),
  "the voice union is only ever aggregated");
const selects = [...FN.replace(VOICE_UNION, "").matchAll(/\.select\(\{([\s\S]*?)\}\)/g)].map((m) => m[1]);
must(selects.length >= 8, `district-board.mts: found only ${selects.length} selects`);
for (const s of selects) {
  has(s, "countDistinct(", "every select is a COUNT DISTINCT and not a row read");
  const keys = [...s.matchAll(/([A-Za-z_$][\w$]*)\s*:/g)].map((m) => m[1]);
  ok(keys.every((k) => k === "v" || k === "issueKey"),
    `the only fields selected are counts and issue keys — found ${JSON.stringify(keys)}`);
}
// NO ROW READ AT ALL, by any other spelling.
for (const spelling of [".limit(", "selectDistinct", "select()", ".findFirst", ".findMany"]) {
  no(FN, spelling, `district-board.mts: no row read (${spelling})`);
}
// AND THE BODY IS FOUR FIELDS. Whatever else changes, nothing a person is
// identified by may be added to it.
const BODY = (/return json\(\{[\s\S]*?\n    \}\);/.exec(FN) || [""])[0];
must(BODY.length > 100, "the success response could not be located in district-board.mts");
for (const leak of ["authorHash", "author_hash", "userId", "user_id", "pid", "email", "name",
                    "address", "county", "createdAt", "body"]) {
  ok(!new RegExp(`(?:^|[\\s{,])${leak}\\s*:`).test(BODY),
    `district-board.mts: the response body carries no ${leak}`);
}
for (const k of ["seat", "counts", "stores", "rooms"]) {
  has(BODY, k, `district-board.mts: the response still carries ${k}`);
}
// IT IS READ-ONLY AND GET-ONLY. A read-only surface should be served by a
// Function that could not write if it were asked to.
has(FN, 'req.method.toUpperCase() !== "GET"', "district-board.mts: GET only");
for (const w of [".insert(", ".update(", ".delete(", "db.execute("]) {
  no(FN, w, `district-board.mts: no write (${w})`);
}
// AND AN OFF-LIST SEAT IS A 404 AND NEVER A ROW OF ZEROES. "Nobody is here" and
// "there is no here" are different sentences.
has(FN, 'code: "no_seat" }, 404', "district-board.mts: an off-list seat is 404");
has(FN, 'code: "unread" }, 503', "district-board.mts: a failed read is 503 and not a zero");
// THE SIX ALIASES ALL NORMALIZE TO THEIR CANONICAL KEY BEFORE THE QUERY, so
// Postgres only ever sees one spelling of a seat.
{
  const src = (/const SEAT_KEY_RE[\s\S]*?\n}\n/.exec(FN) || [""])[0]
    .replace(/:\s*Record<string, string>/g, "").replace(/:\s*unknown/g, "").replace(/:\s*string/g, "");
  must(src.indexOf("normalizeSeatKey") > 0, "district-board.mts: normalizeSeatKey could not be lifted");
  const fnNorm = new Function(`${src}; return normalizeSeatKey;`)();
  for (const b of BOARDS) {
    eq(fnNorm(b.alias), b.seat, `district-board.mts: ${b.alias} normalizes to ${b.seat}`);
    eq(fnNorm(b.seat), b.seat, `district-board.mts: ${b.seat} is already canonical`);
    eq(fnNorm(b.alias.toUpperCase()), b.seat, `district-board.mts: a shouted ${b.alias} is the same seat`);
  }
  eq(fnNorm("ut-xx-2"), "", "district-board.mts: an unknown chamber is not a seat");
  eq(fnNorm("ut-hd-0"), "", "district-board.mts: district 0 is not a seat");
}

// ═════════════════════════════════════════════════════════════════════════════
// 9 · SD-6 BY ITSELF
// ═════════════════════════════════════════════════════════════════════════════
// Jan. 1, 2027 changeover: the expectations below name the members seated on that date.
section("9 · SD-6 is Tamara Tran on District 6, and SD-7 is still Stephanie Hollist");

const SD6 = BOARDS.filter((b) => b.alias === "ut-sd-6")[0];
const SD7 = BOARDS.filter((b) => b.alias === "ut-sd-7")[0];
must(SD6 && SD7, "the SD-6 and SD-7 rows are both in this suite's table");

// THE ONE CHECK, WRITTEN ONCE, AND RUN AGAINST THE REAL ROW AND A MUTATED ONE.
// It answers a list of reasons band 1 is wrong for SD-6; an empty list is a
// pass. Nothing in it is specific to the source it is handed, so the mutation
// below proves the check can fail rather than proving a string is present.
function sd6Band1Faults(modSrc) {
  const win = makeSandbox();
  win.__PDX_DISTRICT_BOARD_SEAT = "ut-sd-6";
  const ctx = vm.createContext(win);
  for (const f of ["cmp-data.js", "issue-map.js"]) vm.runInContext(R(f), ctx, { filename: f });
  vm.runInContext(modSrc, ctx, { filename: "district-board.js" });
  const M = win.PDXDistrictBoard;
  const html = M.seatHtml();
  const row = ROSTER[M.PID] || {};
  const faults = [];
  if (M.SEAT !== "ut-statesenate-6") faults.push(`seat ${M.SEAT}`);
  if (M.PID !== "tamara_tran_kaysville") faults.push(`pid ${M.PID}`);
  if (!/\bDistrict 6\b/.test(String(row.state || ""))) faults.push(`roster row says ${JSON.stringify(row.state)}`);
  if (html.indexOf('href="/p/tamara_tran_kaysville"') < 0) faults.push("no link to /p/tamara_tran_kaysville");
  if (html.indexOf("Tamara Tran") < 0) faults.push("Tamara Tran is not named");
  if (html.indexOf(`<p class="pdxdb-seat-office">${ROSTER.tamara_tran_kaysville.office}</p>`) < 0) faults.push("office is not the roster's");
  for (const t of ["Stephanie Hollist", "/p/stephanie_hollist", "Senate President"]) if (html.indexOf(t) >= 0) faults.push(`SD-7's ${t} is on it`);
  return faults;
}

// (a) THE REAL ROW PASSES.
{
  const faults = sd6Band1Faults(MOD);
  eq(faults.join("; "), "", "sd-6: band 1 is tamara_tran_kaysville on District 6, as the roster spells it");
  // AND THE PID IS THE ROSTER'S OWN, NOT ONE THIS PASS MADE UP. seated-member.js
  // is the lifted district table /voice reads, and it already names this pid
  // for senate district 6.
  has(R("seated-member.js"), "6:'tamara_tran_kaysville'", "sd-6: the district table names the same pid for SD-6");
  eq(ROSTER.tamara_tran_kaysville.state, "UT District 6", "sd-6: the roster row's own district line");
  for (const [pid, office] of [["tlee", "Former UT State Representative"], ["sadams", "Former Utah Senate President"], ["jstevenson", "Former Utah State Senator"]]) {
    eq(ROSTER[pid].office, office, pid + ": former holder after the January 1, 2027 changeover");
    eq(ROSTER[pid].termEnd, "2026-12-31", pid + ": term ended December 31, 2026");
  }
}

// (b) THE MUTATION: SD-7's PID ON THE SD-6 ROW FAILS. If this ever passes, the
// check above is not reading the row it claims to.
{
  const rowAt = MOD.indexOf("'ut-statesenate-6': {");
  must(rowAt > 0, "sd-6: district-board.js has no SD-6 row to mutate");
  const pidAt = MOD.indexOf("pid: 'tamara_tran_kaysville'", rowAt);
  must(pidAt > rowAt && pidAt - rowAt < 200, "sd-6: the SD-6 row's pid could not be located");
  const mutated = MOD.slice(0, pidAt) + "pid: 'stephanie_hollist'" + MOD.slice(pidAt + "pid: 'tamara_tran_kaysville'".length);
  const faults = sd6Band1Faults(mutated);
  ok(faults.length > 0, "sd-6 mutation: SD-7's pid on the SD-6 row was not caught");
  ok(faults.some((f) => f.indexOf("pid stephanie_hollist") === 0), "sd-6 mutation: …and the pid is what was caught");
  ok(faults.some((f) => f.indexOf("Stephanie Hollist") >= 0), "sd-6 mutation: …and Hollist's name on SD-6 was caught");
}

// (c) SD-7 IS UNTOUCHED BY THIS ROW. Adams on 7, and Stevenson nowhere on it.
{
  const { M, html } = band1(SD7, false);
  eq(M.PID, "stephanie_hollist", "sd-7: band 1 still reads stephanie_hollist");
  has(html, "Stephanie Hollist", "sd-7: band 1 still names Stephanie Hollist");
  no(html, "Tamara Tran", "sd-7: Stevenson is not on SD-7's band 1");
  no(html, "/p/tamara_tran_kaysville", "sd-7: …or linked from it");
  no(R(SD7.doc), "tamara_tran_kaysville", "sd-7: the SD-7 document does not name Stevenson's pid");
  no(R(SD6.doc), "sadams", "sd-6: the SD-6 document does not name Adams's pid");
}

// (d) THE DOCUMENT: the seat twice, canonical on the bare path, the location
// module only beside the hallway resolver the composer's proof button reads,
// and the counts structurally zero — not one integer in the reader-visible
// copy outside the composer's cap sentence. The served composer is the locked
// one: a disabled box and no form.
{
  const doc = R(SD6.doc);
  eq((doc.match(/ut-sd-6/g) || []).length >= 2, true, "sd-6: the alias appears at least twice");
  has(doc, "window.__PDX_DISTRICT_BOARD_SEAT = 'ut-sd-6'", "sd-6: the head declares the seat");
  has(doc, 'data-pdxdb-seat="ut-sd-6"', "sd-6: the host declares the seat");
  has(doc, '<link rel="canonical" href="https://politidex.fyi/district/ut-sd-6" />', "sd-6: canonical is the bare path");
  const srcs = [...doc.matchAll(/\bsrc="([^"]*)"/g)].map((m) => m[1]);
  ok(srcs.indexOf("/voter-hub-location.js") >= 0 && srcs.indexOf("/district-voice.js") > srcs.indexOf("/voter-hub-location.js") &&
     srcs.indexOf("/district-composer.js") > srcs.indexOf("/district-voice.js"),
    "sd-6: voter-hub-location.js is here only with the hallway resolver, before the composer");
  const CAP = "Verified residents get one comment and five poll votes a month on this seat. A $20 yearly membership removes the monthly cap.";
  ok(!/\d/.test(textOf(SD6.doc).replace(/District 6/g, "").replace(CAP, "")),
    "sd-6: the only digit a reader sees is the district number — no count in the markup");
  const block = (doc.match(/<div id="pdx-district-composer"[\s\S]*?<\/section>/) || [""])[0];
  ok(/<textarea[^>]*\bdisabled\b/.test(block), "sd-6: the served composer box is disabled");
  for (const t of ["<form", 'type="submit"', "contenteditable"]) {
    no(doc, t, `sd-6: no live composer in the markup (${t})`);
  }
}

// (e) THE NEIGHBOURS SHIPPED AS THEY WERE. Their documents are byte-identical
// to the last commit; a pass that opened SD-6 had no business inside any of
// them. Skipped (not failed) where there is no git object to compare against.
{
  const headOf = (f) => {
    try {
      return execFileSync("git", ["show", `HEAD:${f}`], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 26 });
    } catch (e) { return null; }
  };
  for (const b of BOARDS) {
    if (b.alias === "ut-sd-6") continue;
    // SD-3 took its composer host in a later pass (scripts/test-district-board-
    // composer.mjs pins it, and pins that no OTHER board has one), so it is no
    // longer a document this SD-6 check owns.
    if (b.alias === "ut-sd-3") { passed++; continue; }
    const h = headOf(b.doc);
    if (h == null) { passed++; continue; }
    // Every board later took the one PDXReturn tag its sign-in doors need
    // (scripts/test-board-signin-return.mjs pins it). That block is the only
    // change a neighbour is allowed; anything else still fails here.
    const RET_TAG = /  <!-- THE RETURN INTENT\. PDXReturn[\s\S]*?<script defer src="\/pdx-return\.js"><\/script>\n/;
    // The Layton cluster later took SD-3's composer (host, module tag, styles
    // and one head note — scripts/test-district-board-composer.mjs pins them).
    // Those blocks are stripped here too; anything else still fails.
    const COMPOSER_BLOCKS = [
      /    \/\* THE COMPOSER — [\s\S]*?(?=    \/\* Band 1 \*\/)/,
      /  <!-- THIS BOARD'S COMPOSER\.[\s\S]*?<script defer src="\/district-composer\.js"><\/script>\n/,
      /\n    <!-- THE COMPOSER'S HOST\.[\s\S]*?data-pdxdc-seat=[\s\S]*?<\/section>\n      <\/div>\n    <\/div>\n/,
      /       · (?:NO WORKING COMPOSER, AND NO FAKE ONE\. Posting is not built\.\n|ONE COMPOSER, AND IT IS OFF UNTIL THE SERVER OPENS IT — [\s\S]*?No fake composer either\.\n)/,
    ];
    // Every board's noscript studio link later took its own `next`
    // (scripts/test-board-stance-return.mjs pins it). Normalised here; the
    // address must still name this board and no other.
    const STUDIO_DOOR = new RegExp(`<a href="/my-stances\\?next=%2Fdistrict%2F${b.alias}">`, "g");
    // The top bar's pills later carried a full and a one-word label (shell
    // pass v291). Folded back to the full label; every other byte stays pinned.
    const BAR_LABEL = /<span class="pdx-sh-full">([^<]*)<\/span><span class="pdx-sh-short">[^<]*<\/span>/g;
    // Every board later took band 1's face: the person file's portrait map and
    // alias table, one note above them, and the roster tag's note reworded
    // (scripts/test-district-board-face.mjs pins them). Stripped here too.
    // (Re-pointed in the one-portrait pass: the block is now one tag, the roster
    // field's reader roster-portrait.js, in place of the map and the alias table.)
    // Both forms are stripped, so a tree on either side of that pass compares.
    const FACE_TAGS = /  <!-- Band 1's face: [\s\S]*?(?:<script defer src="\/roster-portrait\.js"><\/script>\n|<script defer src="\/browse-photos\.js"><\/script>\n  <script defer src="\/profile-alias\.js"><\/script>\n)/;
    const ROSTER_NOTE = /  <!-- Band 1's roster row\. Read for three fields and its mark, nothing else\. -->\n/;
    const ROSTER_WAS = "  <!-- Band 1's only source. Read for three fields on one row and nothing else. -->\n";
    const strip = (t) => COMPOSER_BLOCKS.reduce((x, re) => x.replace(re, ""),
      t.replace(RET_TAG, "").replace(FACE_TAGS, "").replace(ROSTER_NOTE, ROSTER_WAS)
        .replace(STUDIO_DOOR, '<a href="/my-stances">').replace(BAR_LABEL, "$1")
        // Every board's "Who Represents Me" later named the band's own document
        // (/reps) instead of the homepage fragment, when the three tools left
        // the front page (scripts/test-tools-split.mjs pins it). Normalised.
        .replace(/href="\/reps"/g, 'href="/#who-represents-me"'));
    ok(strip(h) === strip(R(b.doc)), `neighbours: ${b.doc} changed in this pass and should not have`);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
await flush(4);
report();
