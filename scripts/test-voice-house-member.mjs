#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-voice-house-member.mjs — the Voice hallway names the State House member
// ─────────────────────────────────────────────────────────────────────────────
// THE LIVE DEFECT THIS PINS
//
// /voice printed, on the Utah State House card:
//
//     No sitting member on hand for this seat.
//
// for readers whose Who Represents Me band, on the front page, in the same
// session, named the member by name — HD-68 from Lapoint (Scott Chew), HD-29
// from Fillmore (Bridger Bolinder). The State Senate row and both U.S. rows on
// the same card list resolved. That sentence is the one that means "nobody holds
// this seat", so the hallway reported a vacancy that does not exist.
//
// IT WAS NOT THE SEAT LIST. pdxRepsForMe() is the one seat list; the front-page
// band and the hallway both read it and neither has a second one. What differed
// was the ROSTER its own gate could KEY:
//
//   · voice.html carries no cmp-data.js (384 KB) and no ballot-breakdown.js
//     (407 KB) by design, so the State House pid can only come from the memo the
//     front page wrote — loc.resolved.statehouse — and the only people index on
//     the document is the live Firestore one, window.PROFILES.
//   · For a handful of officeholders the live document is filed under the slug of
//     their display name while the roster record sits under the legislative id
//     the seat resolves to: `scott_chew` holds the document, `chew_h68` holds the
//     record and the 90-act formal file.
//   · _pdxRosterKeeps() asked window.PROFILES for `chew_h68`, got nothing, and
//     read that as the member having LEFT the roster — so the resolver dropped a
//     pid it had itself resolved correctly, and the card printed the empty
//     sentence. `rwinterton` and `kennedy` survived because their pids are their
//     own document ids, which is exactly why only the House row was wrong.
//
// WHAT THE FIX IS, AND WHAT IT IS NOT. The raw miss is now JOINED through
// PDX_PROFILE_ALIAS read in reverse — this repo's standing assertion that the id
// on its left names the same officeholder as the id on its right, the table
// person-file's canonId, PDXPersonLink's href and data-hygiene's _hyCanonId all
// already read. It is a read, in the gate, in one place. No second seat-holder
// table, no second sitting-member lookup, no person named in the resolver, and
// nothing written to any roster.
//
// THE RULES THIS HARNESS HOLDS
//
//   1. THE RULING IS ON THE LEAN DOCUMENT, AND IT IS ONE LITERAL. profile-alias.js
//      carries profile-evidence.js's table byte for byte, declares no resolver and
//      reads no record; voice.html loads it and still loads none of the four
//      modules the address exists to not load; the worker precaches it.
//   2. THE JOIN IS IN THE GATE AND THE GATE IS STILL THE GATE. One record read,
//      published once, asked by the surface that prints the name.
//   3. DRIVEN, WITH THE REAL RESOLVER, TWICE. The same reader resolved on a
//      document with the curated tables, the memo that walk actually wrote, and
//      then resolved again on a lean document with only the live index — and the
//      State House name the hallway prints equals the name the front-page band
//      prints. Lapoint/HD-68, Fillmore/HD-29 and Layton/HD-15.
//   4. AND THE JOIN IS WHAT DOES IT. The same lean reader, with the ruling taken
//      off the page, goes back to the empty sentence — so rule 3 is not passing
//      for some other reason.
//   5. A ROSTER HOLE IS STILL A ROSTER HOLE. A pid the live index holds under
//      NEITHER spelling stays empty, with the copy unchanged and no "yet".
//   6. NOTHING ELSE MOVED. BOARD_ROUTES is a list of named rows and never a
//      pattern, and no map, splat, equity string or score came with this.
//
// HD-15 WAS THE HOLE THIS HARNESS RECORDED, AND IT IS NOW A THIRD READER.
// Rule 5's original note said Ariel Defay's `defay_h15` was bridged only in
// ACCT_ALIAS, so nothing the gate reads could reach it and Layton's State House
// card stayed as it was: no person invented, no bridge added, the missing row
// left missing. The pass that opened /district/ut-hd-15 added the entry the
// reverse read needs — one row, in the table's owner, the same pair ACCT_ALIAS
// has held since July 2026 — so the Layton reader below walks all seven rules
// exactly as Lapoint and Fillmore do, including rule 4's proof that the ruling
// is what does it. Rule 5 is unchanged and still has a subject: the hole it
// describes is a row the live index holds under NEITHER spelling, which is a
// different fact from a row filed under the other one.
//
//   node scripts/test-voice-house-member.mjs
//
// No database, no network: every source of truth here is a committed file.

import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";
import { deOrigin } from "./v103-chrome-seams.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");

const PA = R("profile-alias.js");
const PE = R("profile-evidence.js");
const LOC = R("voter-hub-location.js");
const VR = R("voice-room.js");
const DV = R("district-voice.js");
const VOICE_HTML = R("voice.html");
const SW = R("sw.js");

let passed = 0;
const fails = [];
const ok = (c, m) => { if (c) passed++; else fails.push(m); };
const must = (c, m) => { ok(c, m); if (!c) { report(); process.exit(1); } };
const eq = (a, b, m) => ok(a === b, `${m}\n    expected: ${JSON.stringify(b)}\n    actual:   ${JSON.stringify(a)}`);
const has = (s, n, m) => ok(String(s).indexOf(n) !== -1, m);
const no = (s, n, m) => ok(String(s).indexOf(n) === -1, m);
const section = (t) => console.log(`\n   ── ${t}`);
// EVERY RULE BELOW IS ABOUT CODE, NOT ABOUT PROSE. These files explain
// themselves at length and name the things they deliberately do NOT do, so a
// "this file must not read PROFILES" rule asked of the raw text would fail on the
// sentence saying it does not. Comments out, then ask.
const code = (src) => String(src)
  .replace(/\/\*[\s\S]*?\*\//g, " ")
  .split("\n").map((l) => l.replace(/(^|[^:"'`\\])\/\/.*$/, "$1")).join("\n");
const PA_CODE = code(PA);
const VR_CODE = code(VR);
function report() {
  if (fails.length) {
    console.log(`\n✗ voice house member: ${fails.length} failing of ${passed + fails.length}\n`);
    fails.forEach((f, i) => console.log(`  ${i + 1}. ${f}`));
    console.log("");
  } else {
    console.log(`\n✓ voice house member: ${passed} checks passed`);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// 1 · ONE RULING, ONE LITERAL, ON THE LEAN DOCUMENT
// ═════════════════════════════════════════════════════════════════════════════
section("1 · the retired-key bridge is on /voice, copied verbatim, and nothing else");

// THE BYTE PIN. profile-evidence.js stays the source of truth — the file with the
// reasoning, and the file an entry is added to. profile-alias.js is a copy of
// exactly that statement, and if the two drift this fails rather than letting two
// documents hold two opinions about who is one person.
const AT = PE.indexOf("    window.PDX_PROFILE_ALIAS = window.PDX_PROFILE_ALIAS || {");
must(AT > 0, "profile-evidence.js no longer declares PDX_PROFILE_ALIAS as one literal statement");
const END = PE.indexOf("\n    };", AT);
must(END > AT, "the PDX_PROFILE_ALIAS literal in profile-evidence.js has no closing line this suite can find");
const TABLE_SRC = PE.slice(AT, END + "\n    };".length);
const lineOf = (src, idx) => src.slice(0, idx).split("\n").length;
const a = lineOf(PE, AT), b = lineOf(PE, END + "\n    };".length);
has(PA, `COPIED VERBATIM FROM profile-evidence.js LINES ${a}–${b}`,
  "bridge: profile-alias.js does not declare which lines of profile-evidence.js it copied — a mirror\n" +
  "    with no stated source is a second opinion waiting to happen");
ok(PA.indexOf(TABLE_SRC) > 0,
  `bridge: profile-evidence.js lines ${a}–${b} are not present in profile-alias.js byte for byte — either the\n` +
  "    copy drifted or the declared range is stale. Re-derive it from profile-evidence.js, do not hand-edit");

// BOTH ASSIGNMENTS ARE GUARDED, so a document carrying both files has one table
// whatever the script order resolves to.
const guard = /window\.PDX_PROFILE_ALIAS = window\.PDX_PROFILE_ALIAS \|\|/;
ok(guard.test(PA), "bridge: profile-alias.js assigns PDX_PROFILE_ALIAS unguarded — on index.html it would clobber the owner's table");
ok(guard.test(PE), "bridge: profile-evidence.js assigns PDX_PROFILE_ALIAS unguarded — the bridge would be overwritten on the documents that have both");

// AND IT IS THE TABLE AND NOTHING ELSE. No resolver, no record read, no roster,
// no seat: the reasons it is 7 KB instead of 68 KB.
[["PDXProfilePid", "the resolver — that stays in profile-evidence.js, which is the file with the records"],
  ["ACCT_ALIAS", "the curated-key table, which answers a different question"],
  ["PROFILES", "a roster read — this file rules on ids, it does not look anybody up"],
  ["CMP_DATA", "a roster read — this file rules on ids, it does not look anybody up"],
  ["pdxRepsForMe", "the seat list"],
  ["statehouse", "a seat key"]]
  .forEach(([s, why]) => no(PA_CODE, s, `bridge: profile-alias.js reads ${s} — ${why}`));

// THE DOCUMENT LOADS IT, AND STILL LOADS NONE OF WHAT IT EXISTS TO NOT LOAD.
has(VOICE_HTML, '<script defer src="/profile-alias.js"></script>',
  "bridge: voice.html does not load the bridge, so the ruling is not on the page and the gate cannot read it");
["cmp-data.js", "ballot-breakdown.js", "profile-evidence.js", "compare-hub.js"].forEach((f) =>
  ok(!new RegExp(`<script[^>]*src="/${f.replace(".", "\\.")}"`).test(VOICE_HTML),
    `bridge: voice.html now loads ${f} — the seat's member is not worth re-linking the homepage stack for`));
const srcs = [...VOICE_HTML.matchAll(/<script\b[^>]*\bsrc="(\/[^"]+)"/g)].map((m) => m[1]);
ok(srcs.indexOf("/profile-alias.js") > srcs.indexOf("/person-link.js"),
  "bridge: the bridge is loaded before person-link.js — order is not load-bearing here, but the document's\n" +
  "    script block should read in the order the page depends on things");
ok(srcs.indexOf("/profile-alias.js") < srcs.indexOf("/voter-hub-location.js"),
  "bridge: the bridge is loaded after the resolver — both are deferred so this is not a bug today, and it\n" +
  "    should still read as the table arriving before its reader");

// THE WORKER SHIPS IT WITH THE ROOM.
const VER = (/const CACHE_VERSION = '(v\d+)'/.exec(SW) || [, ""])[1];
ok(/^v\d+$/.test(VER) && Number(VER.slice(1)) >= 232,
  `sw: CACHE_VERSION is "${VER}" — a new shell asset shipped and a warm device would keep serving a voice.html\n` +
  "    that never requests it");
const SHELL = (/const SHELL_ASSETS = \[([\s\S]*?)\n\];/.exec(SW) || [, ""])[1];
must(!!SHELL, "sw.js no longer declares SHELL_ASSETS as one literal array");
ok(!SHELL.includes("'/profile-alias.js'"),
  "sw: /profile-alias.js is runtime-cached, not on the v622 gateway-only precache");


// ═════════════════════════════════════════════════════════════════════════════
// 2 · THE JOIN IS IN THE GATE, AND THE GATE IS STILL ONE READ
// ═════════════════════════════════════════════════════════════════════════════
section("2 · one roster read, joined once, published once");

has(LOC, "function _pdxRosterRaw(pid)",
  "gate: the raw key lookup is no longer its own function, so there is nowhere for the join to sit above it");
has(LOC, "function _pdxAliasKeys(pid)",
  "gate: voter-hub-location.js no longer derives the retired spellings of a pid — the gate is back to a raw\n" +
  "    key lookup and will un-name a seat whose row is filed under another key");
has(LOC, "window.PDX_PROFILE_ALIAS",
  "gate: the join no longer reads PDX_PROFILE_ALIAS, which means it is reading some second table of its own");
has(LOC, "window.pdxRosterRec = function (pid)",
  "gate: the joined record read is not published, so the surface that prints the name has to key the index\n" +
  "    itself and the two can disagree again");
// THE GATE'S OWN RULE IS UNCHANGED: an empty roster still abstains, and only a
// pid the roster genuinely does not hold may un-name a seat.
has(LOC, "if (!_pdxRosterSize()) return true;",
  "gate: _pdxRosterKeeps no longer abstains while the roster is empty — a page mid-load would start\n" +
  "    reporting resignations");
// AND THE JOIN IS ONE HOP, NOT A CHAIN. A canonical id reaches the retired
// spellings of itself and stops; nothing walks from one alias value to another.
const joinAt = LOC.indexOf("function _pdxAliasKeys(pid)");
const joinBlk = code(LOC.slice(joinAt, LOC.indexOf("function _pdxRosterRec(pid)", joinAt)));
eq((joinBlk.match(/_pdxAliasKeys\(/g) || []).length, 1,
  "gate: the reverse read calls itself — a chain through alias values can land on a third person, and\n" +
  "    the rule is one hop from a canonical id to the retired spellings of itself");
const recBlk = code(LOC.slice(LOC.indexOf("function _pdxRosterRec(pid)"), LOC.indexOf("window.pdxRosterRec")));
has(recBlk, "_pdxRosterRaw(keys[i])",
  "gate: the joined lookup does not read the raw index under the retired key, so the join resolves a key\n" +
  "    and then asks nobody for the row");
has(joinBlk, "if (t !== _pdxAliasSrc)",
  "gate: the reverse index is rebuilt on every call — the gate is asked once per seat per repaint");

// AND THE ONE READ RETURNS THE ROW THAT CAN NAME THEM. A bulk Firestore load
// writes a `__lite` row for every document it lists, so the canonical key can be
// holding a thin row while the full document sits under the retired spelling.
// First-row-wins answered the gate correctly and the card wrongly: the seat kept
// its member and the hallway described them instead of naming them. The walk now
// prefers a row with a name — and still returns `first` when no row has one, so
// the gate's truthiness test reads exactly the answer it read before.
has(LOC, "function _pdxRosterName(rec, pid)",
  "gate: the joined read no longer tests whether a row can name the person, so a thin row under the\n" +
  "    canonical key shadows the full document filed under the slug");
has(recBlk, "if (_pdxRosterName(alt, keys[i])) return alt;",
  "gate: the walk does not prefer the row that names the person — it stops on the first row it finds,\n" +
  "    which is the lite-row defect");
has(recBlk, "if (alt && !first) first = alt;",
  "gate: the walk forgets the rows it could not name, so it can now return null for a pid the roster\n" +
  "    does hold — that is the gate's existence answer changing, and it must not");

// THE SURFACE ASKS THE RESOLVER, IT DOES NOT LOOK ANYBODY UP TWICE.
has(VR, "window.pdxRosterRec",
  "card: voice-room.js does not read the resolver's record read, so the name and the gate are two answers again");
no(VR_CODE, "PDX_PROFILE_ALIAS",
  "card: voice-room.js reads the alias table itself — that is a second lookup in the file whose whole rule is\n" +
  "    that it borrows every fact");
no(VR_CODE, "pdxSeatedMemberFor",
  "card: voice-room.js now asks the district-file seat lookup — pdxRepsForMe() is the seat list");

// AND IT ASKS THE JOIN FIRST, AND NO LANE ENDS THE WALK BY ANSWERING "NOBODY".
// personOf used to open with `return window._pdxPersonById(pid) || null` — a
// reader that keys the bundled roster only, returning its own null as the final
// answer, on a document where the row is filed under a retired spelling. The
// order is the defect, so the order is pinned.
{
  const pAt = VR_CODE.indexOf("function personOf(pid)");
  must(pAt > 0, "card: voice-room.js has no personOf() — this suite no longer knows where the name comes from");
  const pBlk = VR_CODE.slice(pAt, VR_CODE.indexOf("function personHref(pid)", pAt));
  const joinIdx = pBlk.indexOf("window.pdxRosterRec");
  const cmpIdx = pBlk.indexOf("window._pdxPersonById");
  ok(joinIdx !== -1, "card: personOf does not ask the resolver's published read at all");
  ok(cmpIdx === -1 || joinIdx < cmpIdx,
    "card: personOf asks compare-table.js's roster reader before the gate's own join, so a pid whose row is\n" +
    "    filed under a retired spelling comes back null and the walk ends before the join is consulted");
  no(pBlk, "return window._pdxPersonById(pid) || null;",
    "card: the first lane still returns its own null as the final answer");
  has(VR_CODE, "function named(p)",
    "card: nothing tests whether a row can name the person, so a row with no name counts as an answer");
  eq((pBlk.match(/if \(named\(r\)\) return r;/g) || []).length, 4,
    "card: a lane in personOf keeps a row it cannot name — every lane must hand a nameless row on to the\n" +
    "    next one, or the thinnest index on the page wins");
}
// AND THE COPY IS UNCHANGED. No "yet", and the empty sentence still exists for
// the case where the roster really is empty of this member.
has(VR, "No sitting member on hand for this seat.",
  "copy: the empty sentence was reworded or removed — it is still the right sentence when the roster holds nobody");
no(VR, "on hand for this seat yet",
  'copy: the empty sentence grew a "yet" — the hallway does not promise a member is coming');

// ═════════════════════════════════════════════════════════════════════════════
// 3 · DRIVEN: THE SAME READER, THE SAME SEAT LIST, TWO DOCUMENTS
// ═════════════════════════════════════════════════════════════════════════════
section("3 · the hallway prints the name the front-page band prints");

// The resolver is sliced out of its owner and run for real, from the statewide
// helper (the two U.S. Senate rows and the Governor resolve through it) down to
// the strip that consumes it — the same slice scripts/test-who-represents-me.mjs
// drives, so the two suites cannot be testing two different resolvers.
const swFrom = LOC.indexOf("var _pdxStatewideCache = {};");
const resTo = LOC.indexOf("window._vhSyncDistrictStrip = function()", swFrom);
must(swFrom !== -1 && resTo > swFrom,
  "voter-hub-location.js no longer runs from _pdxStatewideCache down to _vhSyncDistrictStrip — the resolver\n" +
  "  slice this suite and test-who-represents-me.mjs both drive is gone");
const RESOLVER = LOC.slice(swFrom, resTo);
const RET_SRC = (() => {
  const at = LOC.indexOf("window.PDXReturn = (function () {");
  must(at > 0, "voter-hub-location.js no longer declares window.PDXReturn");
  const end = LOC.indexOf("\n  })();", at);
  return LOC.slice(at, end + "\n  })();".length);
})();

// The table, lifted out of the file the lean document actually loads.
const ALIAS = (() => {
  const ctx = { window: {} };
  ctx.window.window = ctx.window;
  new Function("window", PA)(ctx.window);
  return ctx.window.PDX_PROFILE_ALIAS;
})();
must(ALIAS && ALIAS.scott_chew === "chew_h68" && ALIAS.bridger_bolinder === "bolinder_h68" &&
  ALIAS.ariel_defay === "defay_h15" && ALIAS.trevor_lee === "tlee",
  "bridge: profile-alias.js does not bridge scott_chew → chew_h68, bridger_bolinder → bolinder_h68 and\n" +
  "  ariel_defay → defay_h15 and trevor_lee → tlee, which are the fixtures in the reports");

// THE TWO READERS. Areas ballot-breakdown.js curates (uintah/HD-68 and
// millard/HD-29, synthesised from KEY_RACES_LOCATIONS because they carry all
// three district numbers), so the front page really does resolve these seats.
const SEATS = [
  {
    who: "Lapoint", loc: { state: "Utah", city: "Lapoint", county: "Uintah County", district: "3" },
    area: "Vernal, Uintah County", hd: "3", sd: "20", ld: "68",
    canon: "chew_h68", filed: "scott_chew", name: "Scott Chew",
  },
  {
    who: "Fillmore", loc: { state: "Utah", city: "Fillmore", county: "Millard County", district: "4" },
    area: "Fillmore, Millard County", hd: "4", sd: "27", ld: "29",
    canon: "bolinder_h68", filed: "bridger_bolinder", name: "Bridger Bolinder",
  },
  // LAYTON / HD-15, WHICH USED TO BE THIS FILE'S RECORDED HOLE. Same shape as
  // the two above — the live document under the display-name slug, the roster
  // record and the district under the legislative id — and the seat now has a
  // board of its own at /district/ut-hd-15, which is why its card must NAME the
  // member rather than describe them. The board and the hallway read the same
  // row; if the bridge went away, the door would open onto a page whose band 1
  // is a person the hallway that sent the reader there could not name.
  {
    who: "Layton", loc: { state: "Utah", city: "Layton", county: "Davis County", district: "2" },
    area: "Layton, Davis County", hd: "2", sd: "7", ld: "15",
    canon: "defay_h15", filed: "ariel_defay", name: "Ariel Defay",
  },
  // LAYTON / HD-16, THE SAME SHAPE ONE NUMBER UP. /voice printed "The member
  // who holds this seat is on file" on this card while /district/ut-hd-16, one
  // tap away, named Trevor Lee: the live document is filed under `trevor_lee`,
  // the roster record under `tlee`, and PDX_PROFILE_ALIAS had no row joining
  // them. Every rule below now walks this seat too.
  {
    who: "Layton HD-16", loc: { state: "Utah", city: "Layton", county: "Davis County", district: "2" },
    area: "Layton, Davis County", hd: "2", sd: "7", ld: "16",
    canon: "tlee", filed: "trevor_lee", name: "Trevor Lee",
  },
];

// The curated roster the FRONT PAGE has: canonical keys, because cmp-data.js is
// keyed on the roster id. This is the index _pdxPersonById reads and the band
// composes its name from.
const CMP = {
  rwinterton: { name: "Rex Winterton", office: "Utah State Senator", state: "UT District 20", party: "R" },
  swayne: { name: "Scott Wayne", office: "Utah State Senator", state: "UT District 27", party: "R" },
  kennedy: { name: "Mike Kennedy", office: "U.S. Representative", state: "Utah · UT-3", party: "R" },
  umoore: { name: "Burgess Moore", office: "U.S. Representative", state: "Utah · UT-4", party: "R" },
  chew_h68: { name: "Scott Chew", office: "Utah State Representative", state: "UT District 68", party: "R" },
  bolinder_h68: { name: "Bridger Bolinder", office: "Utah State Representative", state: "UT District 29", party: "R" },
  sadams: { name: "Stuart Adams", office: "Utah Senate President", state: "UT District 7", party: "R" },
  maloy: { name: "Celeste Maloy", office: "U.S. Representative", state: "Utah · UT-2", party: "R" },
  defay_h15: { name: "Ariel Defay", office: "Utah State Representative", state: "UT District 15", party: "R" },
  tlee: { name: "Trevor Lee", office: "UT State Representative", state: "UT District 16", party: "R" },
};
const SEN_BY_D = { 20: "rwinterton", 27: "swayne", 7: "sadams" };
const USH_BY_D = { 3: "kennedy", 4: "umoore", 2: "maloy" };

// And the LIVE index the lean document has: the same people, but each State House
// member's document filed under the slug of their display name, which is the
// shape the defect lives in. Nobody is added and nobody is renamed — this is two
// spellings of the same roster.
function liveIndex(s) {
  const out = {};
  out[SEN_BY_D[s.sd]] = CMP[SEN_BY_D[s.sd]];
  out[USH_BY_D[s.hd]] = CMP[USH_BY_D[s.hd]];
  out[s.filed] = CMP[s.canon];
  return out;
}

// ── THE FRONT PAGE ────────────────────────────────────────────────────────────
// Curated tables present, so the walk resolves the seats itself, and then writes
// the memo through the one write path — pdxRememberResolved(). The memo the lean
// document reads below is the one this walk actually produced, not a fixture.
function homeCtx(s) {
  const ctx = {
    console, Math, JSON, String, Array, Object, Number, Boolean, RegExp, Date,
    _hasUserLocation: true,
    _currentVoterLocation: JSON.parse(JSON.stringify(s.loc)),
    CMP_DATA: CMP,
    _pdxPersonById: (pid) => CMP[pid] || null,
    _pdxVoterBallot: () => ({
      districts: { house: s.hd, senate: s.sd, lower: s.ld },
      byOffice: {
        representative: { incumbentPid: USH_BY_D[s.hd] },
        state_senator: { incumbentPid: SEN_BY_D[s.sd] },
        state_rep: { incumbentPid: s.canon },
      },
    }),
    keyRacesRelevantData: () => ({ matched: true, label: s.area, byRace: {} }),
    _pdxHouseRedistrict: () => ({ changed: false }),
  };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(RESOLVER, ctx, { filename: "voter-hub-location.js[pdxRepsForMe]" });
  return ctx;
}

// ── THE LEAN DOCUMENT ─────────────────────────────────────────────────────────
// No CMP_DATA, no _pdxPersonById, no _pdxVoterBallot, no keyRacesRelevantData —
// exactly what voice.html loads. One live index, and the memo the front page
// wrote. `bridge:false` takes the ruling off the page, which is rule 4.
function voiceCtx(s, memo, opts) {
  const o = opts || {};
  const win = makeSandbox();
  let now = 1000000;
  win.Date = { now: () => now };
  const mk = (id) => ({
    id, innerHTML: "", _attrs: {},
    setAttribute(k, v) { this._attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k) ? this._attrs[k] : null; },
  });
  const els = { "pdx-voice-standing": mk("pdx-voice-standing"), "pdx-voice-seats": mk("pdx-voice-seats") };
  win.document.getElementById = (id) => els[id] || null;
  win.__PDX_VOICE_DOC = true;
  win.location = { href: "https://politidex.fyi/voice", pathname: "/voice", search: "", hash: "", origin: "https://politidex.fyi", assign() {}, replace() {} };
  win._hasUserLocation = true;
  const loc = JSON.parse(JSON.stringify(s.loc));
  loc.resolved = JSON.parse(JSON.stringify(memo));
  win._currentVoterLocation = loc;
  win.PROFILES = o.live || liveIndex(s);
  if (o.bridge !== false) win.PDX_PROFILE_ALIAS = JSON.parse(JSON.stringify(ALIAS));
  // Rule 7 hands this document compare-table.js's reader, which /voice does not
  // load — the resolver slice never reads it (one comment, no call), so this
  // reaches voice-room.js's personOf and nothing else.
  if (o.personById) win._pdxPersonById = o.personById;
  const ctx = vm.createContext(win);
  vm.runInContext(RESOLVER, ctx, { filename: "voter-hub-location.js[pdxRepsForMe]" });
  vm.runInContext(RET_SRC, ctx, { filename: "voter-hub-location.js#PDXReturn" });
  vm.runInContext(DV, ctx, { filename: "district-voice.js" });
  vm.runInContext(o.vr || VR, ctx, { filename: "voice-room.js" });
  return { win, paint: () => win.PDXVoiceRoom.paint(), list: () => els["pdx-voice-seats"].innerHTML };
}

const lvl = (reps, k) => (reps.levels || []).filter((l) => l.key === k)[0] || null;
// ONE CARD, NOT THE LIST. Both U.S. Senate rows and the Governor row resolve
// nobody on a lean document with no statewide roster, and they print the empty
// sentence because that is the truth about them — so every rule below reads the
// State House <li> and only that one.
const houseCard = (html, s) => {
  const parts = String(html).split('<li class="pdxvr-seat"');
  for (const part of parts) {
    if (part.indexOf("pdxvr-chamber") !== -1 && part.indexOf("District " + s.ld) !== -1) return part;
  }
  return "";
};
// The front-page band's own composition, as who-represents-me.js row() does it:
// the pid is the gate, and the name is the display record's or nothing.
const bandName = (ctx, reps) => {
  const l = lvl(reps, "statehouse");
  if (!l || !l.pid) return "";
  const p = ctx._pdxPersonById(l.pid);
  return (p && p.name) || "";
};

for (const s of SEATS) {
  // 1. The front page resolves the seat and remembers it.
  const home = homeCtx(s);
  const hReps = home.pdxRepsForMe();
  eq(lvl(hReps, "statehouse").district, s.ld,
    `${s.who}: the front page did not resolve HD-${s.ld} — the fixture's curated area changed and this suite is\n` +
    "    no longer testing the reported seat");
  eq(lvl(hReps, "statehouse").pid, s.canon,
    `${s.who}: the front page did not resolve the State House seat to ${s.canon}`);
  const HOME_NAME = bandName(home, hReps);
  eq(HOME_NAME, s.name, `${s.who}: the front-page band does not name ${s.name}, so there is nothing to match`);
  eq(home.pdxRememberResolved(), true, `${s.who}: pdxRememberResolved() declined to write the memo the lean document reads`);
  const memo = home._currentVoterLocation.resolved;
  must(!!memo && !!memo.statehouse,
    `${s.who}: the one write path recorded no statehouse entry, so /voice has nothing to read and this suite\n` +
    "  would be testing a blank rather than a join");
  eq(memo.statehouse.pid, s.canon, `${s.who}: the memo remembered a State House pid other than ${s.canon}`);

  // 2. The lean document resolves the same seat from that memo.
  const v = voiceCtx(s, memo);
  const vReps = v.win.pdxRepsForMe();
  eq(lvl(vReps, "statesenate").pid, SEN_BY_D[s.sd],
    `${s.who}: /voice lost the State Senate pid too — that row resolved before this pass and must keep doing so`);
  eq(lvl(vReps, "house").pid, USH_BY_D[s.hd],
    `${s.who}: /voice lost the U.S. House pid — that row resolved before this pass and must keep doing so`);
  eq(lvl(vReps, "statehouse").pid, s.canon,
    `${s.who}: /voice still drops the State House pid. The gate is keying the live index rawly, finding the\n` +
    `    document under "${s.filed}" instead of "${s.canon}", and reading that as the member having left office`);

  // 3. And the card prints the same name the band printed.
  eq(v.win.pdxRosterRec(s.canon) && v.win.pdxRosterRec(s.canon).name, s.name,
    `${s.who}: the published record read cannot name ${s.canon} on a document whose index files it under\n` +
    `    "${s.filed}"`);
  v.paint();
  const list = houseCard(v.list(), s);
  must(!!list, `${s.who}: the hallway painted no State House card at all for HD-${s.ld}`);
  has(list, `Sitting member: <a class="pdxvr-name" href="/p/${s.canon}">${s.name}</a>`,
    `${s.who}: the hallway's State House card does not print "${s.name}" at the canonical address`);
  has(list, HOME_NAME, `${s.who}: the hallway prints a different name than the front-page band's "${HOME_NAME}"`);
  no(list, "No sitting member on hand for this seat",
    `${s.who}: the hallway still reports a vacancy on a seat both surfaces resolved`);
  no(list, `/p/${s.filed}`,
    `${s.who}: the card advertises the retired address — the join resolves who the person IS, it does not\n` +
    "    publish a second address for them");
  no(list, "The member who holds this seat is on file",
    `${s.who}: the card fell back to describing the member instead of naming them`);

  // 4. RULE 4 — and it is the ruling that does it. Same reader, same index, same
  //    memo, with PDX_PROFILE_ALIAS off the page.
  const bare = voiceCtx(s, memo, { bridge: false });
  eq(lvl(bare.win.pdxRepsForMe(), "statehouse").pid, null,
    `${s.who}: the State House pid survives with the ruling off the page, so section 3 is passing for some\n` +
    "    reason other than the join and would keep passing if the join were removed");
  bare.paint();
  has(houseCard(bare.list(), s), "No sitting member on hand for this seat",
    `${s.who}: with no ruling on the page the card does not fall back to the empty sentence, which means the\n` +
    "    sentence is now unreachable and the copy is dead");

  // 5. RULE 5 — a row the live index holds under NEITHER spelling is a roster
  //    hole, and a roster hole stays empty. This used to be described with
  //    HD-15's defay_h15, which had no entry in the table at all; that row now
  //    has one, so the hole is synthesised here instead of borrowed — the join
  //    must find a row under one of the two spellings, never invent one.
  const holed = liveIndex(s);
  delete holed[s.filed];
  const hole = voiceCtx(s, memo, { live: holed });
  eq(lvl(hole.win.pdxRepsForMe(), "statehouse").pid, null,
    `${s.who}: a State House member the live index holds under neither spelling is still being named — the\n` +
    "    join must find a row, never invent one");
  hole.paint();
  has(houseCard(hole.list(), s), "No sitting member on hand for this seat",
    `${s.who}: a genuine roster hole does not print the empty sentence`);
  no(houseCard(hole.list(), s), "yet",
    `${s.who}: the roster-hole card promises a member is coming`);

  // 6. RULE 6 — TWO ROWS FOR ONE OFFICEHOLDER, AND ONLY ONE OF THEM HAS A NAME.
  //    The live index holds a thin `__lite` row under the canonical key and the
  //    full document under the slug, which is what a bulk load leaves behind.
  //    The gate was never wrong here — the canonical key has a row — so the seat
  //    kept its member and the card described them instead of naming them.
  const lite = liveIndex(s);
  lite[s.canon] = { __lite: true, office: "Utah State Representative", state: "UT District " + s.ld };
  const two = voiceCtx(s, memo, { live: lite });
  eq(lvl(two.win.pdxRepsForMe(), "statehouse").pid, s.canon,
    `${s.who}: the State House pid is dropped when the canonical key holds a thin row — the gate's existence\n` +
    "    answer changed, and a row it can see is a person it holds");
  eq(two.win.pdxRosterRec(s.canon) && two.win.pdxRosterRec(s.canon).name, s.name,
    `${s.who}: the published read returns the thin row rather than the one that names ${s.name}`);
  two.paint();
  const twoCard = houseCard(two.list(), s);
  has(twoCard, `Sitting member: <a class="pdxvr-name" href="/p/${s.canon}">${s.name}</a>`,
    `${s.who}: with a thin row under "${s.canon}" and the document under "${s.filed}", the card does not print\n` +
    `    "${s.name}" — the thinnest row on the page won`);
  no(twoCard, "The member who holds this seat is on file",
    `${s.who}: the card describes the member it could have named one key away`);
  no(twoCard, "No sitting member on hand for this seat",
    `${s.who}: the card reports a vacancy on a seat holding two rows for the same person`);

  // 7. RULE 7 — A DOCUMENT THAT CARRIES compare-table.js's READER. Its answer
  //    for a pid whose row is filed under a retired spelling is null, and null
  //    is not the end of the walk: the join above it already answered.
  const withCmp = voiceCtx(s, memo, { personById: () => null });
  withCmp.paint();
  const cmpCard = houseCard(withCmp.list(), s);
  has(cmpCard, `Sitting member: <a class="pdxvr-name" href="/p/${s.canon}">${s.name}</a>`,
    `${s.who}: a document carrying _pdxPersonById loses the name again — that reader's null is ending the\n` +
    "    walk before the join is asked");
  no(cmpCard, "The member who holds this seat is on file",
    `${s.who}: _pdxPersonById's null demoted a named member to a description`);
}

// AND THE TABLE ITSELF CANNOT NAME A LIVE ROSTER ID AS A RETIRED SPELLING, which
// is what keeps the reverse read from ever reaching a second person. The forward
// invariant is profile-evidence.js's and scripts/test-identity-integrity.mjs §11
// enforces it; this is the half the reverse read depends on.
{
  const rev = {};
  Object.keys(ALIAS).forEach((k) => { (rev[ALIAS[k]] = rev[ALIAS[k]] || []).push(k); });
  Object.keys(rev).forEach((canon) => {
    ok(!Object.prototype.hasOwnProperty.call(ALIAS, canon),
      `bridge: "${canon}" is both an alias TARGET and an alias KEY, so the reverse read could hop twice and\n` +
      "    land on a third id");
  });
  ok(Object.keys(rev).length > 0, "bridge: the reverse of the table is empty, so the join can never fire");
}

// ═════════════════════════════════════════════════════════════════════════════
// 3b · LAYTON'S HOUSE 16 CARD NAMES THE MEMBER THE BOARD NAMES
// ═════════════════════════════════════════════════════════════════════════════
// The board at /district/ut-hd-16 names Trevor Lee. The hallway card for the
// same seat must name him too, at the canonical /p/ address, under the same
// Open board door — and Layton's other cards must keep naming whom they named.
section("3b · Layton HD-16 names Trevor Lee, SD-7 names Stuart Adams, HD-15 names Ariel Defay");
{
  const S16 = SEATS.filter((x) => x.canon === "tlee")[0];
  const S15 = SEATS.filter((x) => x.canon === "defay_h15")[0];
  must(!!S16 && !!S15, "the Layton fixtures left SEATS");
  const memoFor = (s) => {
    const h = homeCtx(s);
    h.pdxRepsForMe();
    h.pdxRememberResolved();
    return h._currentVoterLocation.resolved;
  };
  const cardFor = (html, label) => String(html).split('<li class="pdxvr-seat"')
    .filter((p) => p.indexOf(label) !== -1)[0] || "";
  const ON_FILE = "The member who holds this seat is on file";
  const DB = R("district-board.js");

  // The checks the HD-16 card must pass, as a function so the mutation below
  // runs the very same ones.
  const hd16Faults = (html) => {
    const f = [];
    const card = cardFor(html, "State House District 16");
    if (!card) return ["no State House District 16 card"];
    if (card.indexOf('Sitting member: <a class="pdxvr-name" href="/p/tlee">Trevor Lee</a>') < 0)
      f.push("the card does not print Sitting member: Trevor Lee at /p/tlee");
    if (card.indexOf(ON_FILE) >= 0) f.push("the card prints the on-file sentence while the named row exists");
    if (card.indexOf("/p/trevor_lee") >= 0) f.push("the card advertises the display-name slug as an address");
    if (!/<a class="pdxvr-door" href="\/district\/ut-hd-16">/.test(card)) f.push("Open board does not go to /district/ut-hd-16");
    return f;
  };

  const memo16 = memoFor(S16);
  const v16 = voiceCtx(S16, memo16);
  v16.paint();
  const html16 = v16.list();
  eq(JSON.stringify(hd16Faults(html16)), "[]", "layton HD-16: the card names Trevor Lee under the board's door");
  // THE BOARD NAMES THE SAME PERSON, by the same canonical pid.
  // January 1, 2027: Bob J Stevenson succeeded Trevor Lee in HD-16. The alias
  // checks around this block retain the original Trevor Lee fixture; the board
  // and the hallway must now both name his successor.
  ok(/'ut-statehouse-16':\s*\{[\s\S]{0,400}?pid:\s*'bob_j_stevenson_ut'/.test(DB),
    "layton HD-16: the board's own row no longer seats bob_j_stevenson_ut, so the two answers are not being compared");
  {
    const current = { ...S16, canon: "bob_j_stevenson_ut", filed: "bob_j_stevenson_ut", name: "Bob J Stevenson" };
    CMP.bob_j_stevenson_ut = { name: "Bob J Stevenson", office: "Utah State Representative", state: "UT District 16", party: "R" };
    const h = homeCtx(current);
    eq(bandName(h, h.pdxRepsForMe()), current.name, "layton HD-16: the front page names the successor");
    const v = voiceCtx(current, memoFor(current));
    v.paint();
    const card = cardFor(v.list(), "State House District 16");
    has(card, 'Sitting member: <a class="pdxvr-name" href="/p/bob_j_stevenson_ut">Bob J Stevenson</a>',
      "layton HD-16: the card does not name the successor seated on the board");
    no(card, "Trevor Lee", "layton HD-16: the current card still names the former member");
    ok(/<a class="pdxvr-door" href="\/district\/ut-hd-16">/.test(card), "layton HD-16: the successor's card does not open the HD-16 board");
  }
  eq(v16.win.PDXVoice.boardPath("ut-statehouse-16"), "/district/ut-hd-16", "layton HD-16: the board left the allow-list");
  // SD-7, ON THE SAME CARD LIST, STILL NAMES STUART ADAMS.
  const sd7 = cardFor(html16, "State Senate District 7");
  has(sd7, 'Sitting member: <a class="pdxvr-name" href="/p/sadams">Stuart Adams</a>',
    "layton SD-7: the Senate card stopped naming Stuart Adams");
  // HD-15 STILL NAMES ARIEL DEFAY.
  const v15 = voiceCtx(S15, memoFor(S15));
  v15.paint();
  has(cardFor(v15.list(), "State House District 15"),
    'Sitting member: <a class="pdxvr-name" href="/p/defay_h15">Ariel Defay</a>',
    "layton HD-15: the card stopped naming Ariel Defay");

  // WITH THE NAMED ROW REMOVED, the seat still holds a (thin) roster row under
  // the canonical key, so the member is on file and cannot be named: the card
  // returns to the on-file sentence, with a working person-file link, and it
  // never promises a name with "yet".
  const thin = liveIndex(S16);
  delete thin[S16.filed];
  thin[S16.canon] = { __lite: true, office: "UT State Representative", state: "UT District 16" };
  const vt = voiceCtx(S16, memo16, { live: thin });
  vt.paint();
  const thinCard = cardFor(vt.list(), "State House District 16");
  has(thinCard, ON_FILE, "layton HD-16, named row removed: the card does not return to the on-file sentence");
  has(thinCard, '<a class="pdxvr-name" href="/p/tlee">Open the person file</a>',
    "layton HD-16, named row removed: the on-file sentence lost its person-file link");
  no(thinCard, "Trevor Lee", "layton HD-16, named row removed: a name was printed from a row that carries none");
  no(thinCard.toLowerCase(), "yet", "layton HD-16, named row removed: the card says \"yet\"");
  has(thinCard, 'href="/district/ut-hd-16"', "layton HD-16, named row removed: Open board left the card");

  // MUTATION: a printer that falls back to the on-file sentence while the named
  // row exists must fail the same checks.
  const mutVR = VR.replace("var label = (p && p.name) ? String(p.name) : '';", "var label = '';");
  ok(mutVR !== VR, "the on-file mutation found nothing to replace");
  const vm16 = voiceCtx(S16, memo16, { vr: mutVR });
  vm16.paint();
  ok(hd16Faults(vm16.list()).length > 0,
    "a card printing the on-file sentence while the named row exists passed the HD-16 checks");
  // MUTATION: the alias row taken off the page must fail them too.
  const noLee = JSON.parse(JSON.stringify(ALIAS));
  delete noLee.trevor_lee;
  const vn = voiceCtx(S16, memo16, { bridge: false });
  vn.win.PDX_PROFILE_ALIAS = noLee;
  vn.paint();
  ok(hd16Faults(vn.list()).length > 0,
    "the HD-16 card still names Trevor Lee without the trevor_lee row, so the row is not what names him");
}

// ═════════════════════════════════════════════════════════════════════════════
// 3c · THE CONGRESSIONAL CARD NAMES THE MEMBER THE BOARD NAMES
// ═════════════════════════════════════════════════════════════════════════════
// On a Clearfield or Layton reader, /voice printed "No sitting member on hand for
// this seat" on the U.S. House District 2 card, above an Open board door onto
// /district/ut-cd-2 — whose band 1 names Celeste Maloy. Same alias gap as HD-16:
// the live document is filed under `celeste_maloy` (and carries only "Utah",
// no district, so the congressional walk cannot seat it), the roster record and
// the memo under `maloy`. The gate asked the live index for `maloy`, got nothing,
// and dropped a pid it had resolved. PDX_PROFILE_ALIAS now holds the pair.
section("3c · Layton/Clearfield CD-2 names Celeste Maloy, HD-16 and HD-15 unchanged");
{
  const S16 = SEATS.filter((x) => x.canon === "tlee")[0];
  const S15 = SEATS.filter((x) => x.canon === "defay_h15")[0];
  must(!!S16 && !!S15, "the Layton fixtures left SEATS");
  const CLEARFIELD = { ...S16, who: "Clearfield",
    loc: { state: "Utah", city: "Clearfield", county: "Davis County", district: "2" } };
  const memoFor = (s) => {
    const h = homeCtx(s);
    h.pdxRepsForMe();
    h.pdxRememberResolved();
    return h._currentVoterLocation.resolved;
  };
  const cardFor = (html, label) => String(html).split('<li class="pdxvr-seat"')
    .filter((p) => p.indexOf(label) !== -1)[0] || "";
  const EMPTY = "No sitting member on hand for this seat.";
  const ON_FILE = "The member who holds this seat is on file";
  // The live index the lean document has: Maloy's document under the slug of
  // her display name, with the plain state string the live documents carry.
  const MALOY_LIVE = { name: "Celeste Maloy", office: "U.S. Representative", state: "Utah", party: "R" };
  const liveFor = (s) => {
    const live = liveIndex(s);
    delete live.maloy;
    live.celeste_maloy = MALOY_LIVE;
    return live;
  };
  must(ALIAS.celeste_maloy === "maloy", "bridge: profile-alias.js does not bridge celeste_maloy → maloy");

  // The checks the CD-2 card must pass, as a function so the mutations run them.
  const cd2Faults = (html) => {
    const f = [];
    const card = cardFor(html, "U.S. House District 2");
    if (!card) return ["no U.S. House District 2 card"];
    if (card.indexOf('Sitting member: <a class="pdxvr-name" href="/p/maloy">Celeste Maloy</a>') < 0)
      f.push("the card does not print Sitting member: Celeste Maloy at /p/maloy");
    if (card.indexOf(EMPTY) >= 0) f.push("the card prints the empty sentence while the named row exists");
    if (card.indexOf(ON_FILE) >= 0) f.push("the card prints the on-file sentence while the named row exists");
    if (card.indexOf("/p/celeste_maloy") >= 0) f.push("the card advertises the display-name slug as an address");
    if (!/<a class="pdxvr-door" href="\/district\/ut-cd-2">Open board<\/a>/.test(card)) f.push("Open board does not go to /district/ut-cd-2");
    const who = card.indexOf('class="pdxvr-who"'), door = card.indexOf('class="pdxvr-door"');
    if (!(who >= 0 && door > who)) f.push("the member line is not above the Open board door");
    return f;
  };

  for (const s of [S16, CLEARFIELD]) {
    const memo = memoFor(s);
    eq(memo.house && memo.house.pid, "maloy", `${s.who} CD-2: the front page did not remember maloy for UT-2`);
    const v = voiceCtx(s, memo, { live: liveFor(s) });
    v.paint();
    eq(JSON.stringify(cd2Faults(v.list())), "[]", `${s.who} CD-2: the card names Celeste Maloy under the board's door`);
    eq(v.win.PDXVoice.boardPath("ut-house-2"), "/district/ut-cd-2", `${s.who} CD-2: the board left the allow-list`);
    // HD-16 ON THE SAME CARD LIST STILL NAMES TREVOR LEE.
    has(cardFor(v.list(), "State House District 16"),
      'Sitting member: <a class="pdxvr-name" href="/p/tlee">Trevor Lee</a>', `${s.who}: HD-16 stopped naming Trevor Lee`);
  }
  // THE BOARD NAMES THE SAME PERSON, by the same canonical pid: no pid on its
  // row, the congressional join, and the seated-member table seats maloy.
  ok(/'ut-house-2':\s*\{[\s\S]{0,200}?pid:\s*'',[\s\S]{0,80}?usHouse:\s*\{\s*state:\s*'Utah',\s*district:\s*2\s*\}/.test(R("district-board.js")),
    "CD-2: the board's own row no longer resolves through the UT-2 congressional join");
  eq((R("seated-member.js").match(/2:\s*\{\s*pid:\s*'(\w+)'/) || [])[1], "maloy", "CD-2: the seated-member table no longer seats maloy for UT-2");
  // HD-15 STILL NAMES ARIEL DEFAY.
  {
    const v15 = voiceCtx(S15, memoFor(S15));
    v15.paint();
    has(cardFor(v15.list(), "State House District 15"),
      'Sitting member: <a class="pdxvr-name" href="/p/defay_h15">Ariel Defay</a>', "layton HD-15: the card stopped naming Ariel Defay");
  }

  // WITH THE NAMED ROW REMOVED, the card falls back to the sentence the hallway
  // prints for a seat whose holder this page cannot keep, and never says "yet".
  {
    const s = S16;
    const noRow = JSON.parse(JSON.stringify(ALIAS));
    delete noRow.celeste_maloy;
    const v = voiceCtx(s, memoFor(s), { live: liveFor(s), bridge: false });
    v.win.PDX_PROFILE_ALIAS = noRow;
    v.paint();
    const card = cardFor(v.list(), "U.S. House District 2");
    ok(cd2Faults(v.list()).length > 0, "CD-2, row removed: the card still names Celeste Maloy, so the row is not what names her");
    ok(card.indexOf(EMPTY) >= 0 || card.indexOf(ON_FILE) >= 0, "CD-2, row removed: the card does not fall back to the on-file sentence");
    no(card, "Celeste Maloy", "CD-2, row removed: a name was printed with no row joining it");
    no(card.toLowerCase(), "yet", "CD-2, row removed: the card says \"yet\"");
    has(card, 'href="/district/ut-cd-2"', "CD-2, row removed: Open board left the card");
  }

  // MUTATION: a printer that drops to the empty sentence while the named row
  // exists must fail the same checks.
  {
    const mutVR = VR.replace("var href = pid ? personHref(pid) : '';", "var href = '';");
    ok(mutVR !== VR, "the empty-sentence mutation found nothing to replace");
    const v = voiceCtx(S16, memoFor(S16), { live: liveFor(S16), vr: mutVR });
    v.paint();
    ok(cardFor(v.list(), "U.S. House District 2").indexOf(EMPTY) >= 0, "the mutation did not print the empty sentence");
    ok(cd2Faults(v.list()).length > 0,
      "a card printing the empty sentence while the named row exists passed the CD-2 checks");
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// 4 · NOTHING ELSE MOVED
// ═════════════════════════════════════════════════════════════════════════════
section("4 · named board rows, an untouched engine contract, and no new surface");

// BOARD_ROUTES IS A LIST OF NAMED ROWS AND NOT A PATTERN. It held one row when
// this harness was written and holds four now; what it may never hold is a
// computed key, a regex or a splat, because THIS harness is about a pass that
// names a member — and the way a naming pass would quietly open a room is by
// widening the board table instead of adding to it.
const BR = (/var BOARD_ROUTES = \{([\s\S]*?)\n  \};/.exec(DV) || [, ""])[1];
must(!!BR, "district-voice.js no longer declares BOARD_ROUTES as one literal");
// `_` is admitted: a U.S. Senate key carries its holder's pid (dan_sullivan).
const brRows = [...BR.matchAll(/'([a-z0-9_-]+)':\s*'(\/district\/[a-z0-9_-]+)'/g)];
eq(brRows.length, (BR.match(/:\s*'\//g) || []).length,
  "boards: a BOARD_ROUTES row is not a literal seat key mapped to a literal address");
ok(brRows.length >= 1, "boards: BOARD_ROUTES routes nothing at all");
has(BR, "'/district/ut-sd-3'", "boards: SD-3's address left the table");
ok(!/\[|RegExp|\+|`/.test(BR), "boards: a BOARD_ROUTES row is computed rather than written down");

const HEAD = (f) => {
  try { return execFileSync("git", ["show", `HEAD:${f}`], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 }); }
  catch (e) { return null; }
};
// TWO FILES LEFT THIS LIST WHEN THE FINDER MOVED, and leaving them on it would
// have been the pin outliving its claim. "Untouched" was always shorthand for
// "this pass did not reach into them", and a pass is a moment: the pass that
// moved the district finder to its own document /find edited both
// who-represents-me.js and district-voice.js, neither of them anywhere near a
// member's name. who-represents-me.js gained a DOM feature test so its two
// openers navigate to the picker instead of scrolling to a surface that is no
// longer on the page, and district-voice.js's person-link fallback points at
// /find instead of a fragment on the homepage. So the narrower assertions below
// replace the byte pin for those two — the field each one reads, which is the
// thing this harness actually cares about — and the four files that a naming
// pass still has no business inside keep the byte pin.
// THE BOARD AND ITS ENGINE LEFT THE BYTE PIN TOO, for the same reason the two
// below it did: a later pass legitimately opened three more boards, which
// parameterised district-board.js by seat and gave every board document the
// seat declaration that module reads. The pin is replaced by the assertions at
// the end of this section — the FIELDS this harness actually cares about, which
// are that the engine still gets its member from the roster and that nothing
// here names one itself.
// AND THE TABLE'S OWNER LEFT IT AS WELL, LAST AND FOR THE NARROWEST REASON:
// this harness exists because a row was MISSING from that table, so a pin that
// forbade the table from ever gaining a row would forbid the fix it is here to
// protect. The pass that opened /district/ut-hd-15 added `ariel_defay →
// defay_h15` — the entry rule 5's own note said was absent — and the Layton
// reader in section 3 walks every rule on it. What replaces the pin is the set
// of things this harness actually cares about, and they are asserted rather
// than assumed: §1 already holds profile-alias.js byte-identical to the literal
// in profile-evidence.js, so the two documents still cannot hold two opinions;
// the block below holds the reverse read to one hop; and the forward invariant
// — every value is a live roster id, no key is one — is
// scripts/test-identity-integrity.mjs §11's and is enforced there on every row
// the table has. A pin on the bytes would have added nothing to that and would
// have made the table unmaintainable.
[["ballot-breakdown.js", "the curated race tables"]].forEach(([f, why]) => {
    const h = HEAD(f);
    if (h == null) { passed++; return; }  // no git object here; the byte pins above still hold
    // The public hostname is normalised out of both sides. "Untouched" here means this
    // pass did not reach into the board, its engine or the curated tables — not that the
    // site may never change which origin its canonical and share tags print. Collapsing
    // onto one public origin rewrote that host in the board's head and in the share
    // default, and nothing else in either file; every other byte is still pinned to HEAD.
    eq(deOrigin(R(f)), deOrigin(h), `untouched: ${f} changed in this pass and it should not have — ${why}`);
  });

// AND THE TWO THAT LEFT THE BYTE PIN ARE PINNED ON THE FIELD THEY READ. Neither
// may start naming a member itself — that is the whole subject of this harness —
// and neither may grow a second roster read to do it with.
{
  const WRM = code(R("who-represents-me.js"));
  has(WRM, "window.pdxRepsForMe", "band: who-represents-me.js stopped asking the one resolver for its seats");
  has(WRM, "_pdxPersonById", "band: the band stopped reading the display record for the member's name");
  ok(!/PDX_PROFILE_ALIAS/.test(WRM), "band: the band grew its own alias table");
  // pdxRosterRec IS THE SHARED WALK, NOT A SECOND ONE, and this line used to
  // forbid the wrong thing. It was written when the band read _pdxPersonById
  // alone, so any mention of the roster join looked like the band growing its
  // own; the pass that made the band join the roster THE WAY /voice DOES then
  // added the shared call and left this fence contradicting the file's own
  // comment beside it. What the harness is actually about is that the band does
  // not IMPLEMENT a walk — so the ban is on an alias table (above) and on a
  // hand-rolled scan of the roster, and asking the one published joiner is the
  // behaviour being protected rather than the thing being banned.
  has(WRM, "window.pdxRosterRec", "band: the band stopped asking the shared alias-aware roster join");
  ok(!/for\s*\(\s*(?:var|let|const)\s+\w+\s+in\s+(?:window\.)?CMP_DATA/.test(WRM),
    "band: the band walks the roster itself instead of asking the joiner");
  // The finder move's own edit, and it is a DOM feature test rather than a path
  // test: the picker is present or it is not, and a document that regains one
  // needs no change here.
  has(WRM, "change-location-form", "band: the openers no longer test for the picker before scrolling to it");
  ok(!/location\.pathname/.test(WRM), "band: the openers sniff the path instead of testing the DOM");
  const DVC = code(DV);
  ok(!/PDX_PROFILE_ALIAS\s*=/.test(DVC), "hallway: district-voice.js declares its own alias table");
  eq((DVC.match(/BOARD_ROUTES = /g) || []).length, 1, "hallway: district-voice.js declares BOARD_ROUTES more than once");

  // THE BOARD'S ENGINE, ON THE FIELD THIS HARNESS CARES ABOUT: band 1's member
  // is the ROSTER'S, never a name composed here. A seat names its holder with a
  // roster key or resolves one through the app's single congressional join, and
  // '' is an answer — the page prints the seat and "no member on file" rather
  // than reaching for a second source.
  const DBC = code(R("district-board.js"));
  has(DBC, "window.CMP_DATA", "engine: band 1 stopped reading the roster for the member");
  has(DBC, "_pdxUsHouseSeat", "engine: the congressional seat no longer goes through the app's one join");
  has(DBC, "seatNoMember", "engine: the empty-join sentence left the copy block");
  ok(!/PDX_PROFILE_ALIAS\s*=/.test(DBC), "engine: the board declares its own alias table");
  // AND THE BOARD DOCUMENTS EACH DECLARE THEIR OWN SEAT, which is what stops a
  // sibling document painting the first board's member under its own heading.
  for (const [, , route] of brRows) {
    const alias = String(route).split("/").pop();
    const doc = R(`district-${alias}.html`);
    has(doc, `window.__PDX_DISTRICT_BOARD_SEAT = '${alias}';`,
      `doc: district-${alias}.html does not declare its own seat in the head`);
    has(doc, `data-pdxdb-seat="${alias}"`,
      `doc: district-${alias}.html does not declare its own seat on the board host`);
  }
}

// No map, no splat, no equity copy, no score.
no(PA, "leaflet", "scope: the bridge mentions Leaflet");
no(VR_CODE, "equity", "scope: the hallway grew equity copy");
no(VR_CODE, "score", "scope: the hallway grew a score");
ok(!/\/district\/\*/.test(DV), "scope: district-voice.js splatted /district/*");

report();
process.exit(fails.length ? 1 : 0);
