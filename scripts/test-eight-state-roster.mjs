#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────
// test-eight-state-roster.mjs — Arkansas, Delaware, Hawaii, North Dakota,
// New Mexico, Oklahoma, West Virginia and Wyoming: roster only
// ─────────────────────────────────────────────────────────────────────
// cmp-data.js carries an identity-only roster row for every sitting state
// legislator in the eight states that had none
// (db/roster-state-legislators-ar-de-hi-nd-nm-ok-wv-wy-2026-12.json is the record).
//
// WHAT THIS SUITE PROVES:
//   1. THE ROWS MATCH THE RECORD: every record row is in cmp-data.js with the same
//      name, office, state, district and position, `candidate: false`, and nothing
//      else (no party, bio, score or stances); counts per state and chamber are the
//      record's; the ids are unique and state-suffixed.
//   2. THE SIX SEATS ON FILE AS CANDIDATES ARE LEFT EMPTY: no row for Fred Love,
//      Brenton Awa, Cyndi Munson, Mark Tedford, Eric Barlow or Martin Zamora, and
//      each is still on the roster as the candidate row they were.
//   3. NO ROW OUTSIDE THE EIGHT STATES MOVED against the commit this pass was built on.
//   4. THE SEAT RESOLVER NAMES THEM: a seat in every state resolves to its member;
//      North Dakota's House and West Virginia's Senate resolve by position (Seat A /
//      Seat B), 4A and 4B as one-member seats; vacant seats stay blank.
//   5. SAME-NAME PEOPLE KEEP THEIR OWN ID AND NO EXISTING ALIAS WAS LOST: every
//      display-name alias the share index had still resolves to the same record.
//   6. THE PERSON MAP carries every row that has an Open States id and a clean name
//      match, none of the refused initials-only names is guessed, and no other
//      state's mapping moved.
//   7. ROSTER ONLY: none of the eight states is a district-board state, no district
//      page was written for them, no member-page or raw-ingest page row names them,
//      and the new rows add no stance, score or Locker data.
//   8. NO EQUITY LANGUAGE in anything this pass wrote; the worker moved to v635.
//
//   node scripts/test-eight-state-roster.mjs
// ─────────────────────────────────────────────────────────────────────
import { readdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import vm from "node:vm";
import { R, AT, boot } from "./state-leg-harness.mjs";
import { STATE_LEG_BOARD_STATES } from "./gen-district-boards.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); return !!c; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const section = (t) => console.log(`\n   ── ${t}`);
const must = (c, m) => { if (!c) { console.error(`✗ eight-state roster: STALE HARNESS — ${m}`); process.exit(2); } };

// The commit this pass was built on (main at #1336): what it added is measured against it.
const PRE = "09cc6e0c";
const BASE = AT(PRE);
must(BASE("cmp-data.js"), "no git baseline at " + PRE);
const REC = JSON.parse(R("db/roster-state-legislators-ar-de-hi-nd-nm-ok-wv-wy-2026-12.json"));
const load = (src) => { const w = {}; w.window = w; vm.runInContext(src, vm.createContext(w)); return w; };
const W1 = load(R("cmp-data.js")), W0 = load(BASE("cmp-data.js"));
const RO = W1.CMP_DATA, RO0 = W0.CMP_DATA;
const STATES = ["Arkansas", "Delaware", "Hawaii", "North Dakota", "New Mexico", "Oklahoma", "West Virginia", "Wyoming"];
const CODES = ["ar", "de", "hi", "nd", "nm", "ok", "wv", "wy"];
const inEight = (r) => !!r && STATES.includes(String(r.state || "").split(" ·")[0].trim());
const EQUITY = /\bequity\b|\bshareholders?\b|\bdividends?\b|\bcrowdfund/i;

// ═════════════════════════════════════════════════════════════════════
section("1 · every record row is on the roster, identity only");
// ═════════════════════════════════════════════════════════════════════
eq(REC.rows.length, 889, "record rows");
// Nine New Mexico legislators in this historical record left office on
// December 31, 2026. Preserve each former row and verify its successor below.
const NM_DEPARTED_2026 = {
  "joseph_hernandez_nm": "heather_scott_ellison_nm",
  "moya_nm": "rickie_allen_gonzales_nm",
  "matthews_nm": "abby_christine_foster_nm",
  "dow_nm": "david_l_mooney_nm",
  "terrazas_nm": "raul_s_turrieta_nm",
  "mcqueen_nm": "sarah_boses_nm",
  "cullen_nm": "chriselle_verene_martinez_nm",
  "murphy_nm": "stephen_ryan_dodson_nm",
  "mason_nm": "leanne_gandy_nm"
};
for (const pid of Object.keys(NM_DEPARTED_2026)) ok(REC.rows.some((r) => r.pid === pid && r.state === "New Mexico"), pid + ": departed member missing from the New Mexico record");

const ids = new Set();
for (const r of REC.rows) {
  ok(!ids.has(r.pid), `duplicate id ${r.pid}`); ids.add(r.pid);
  ok(/_(ar|de|hi|nd|nm|ok|wv|wy)$/.test(r.pid) || (REC.usesExistingStanceKeyId || []).some((u) => u.pid === r.pid), `${r.pid} is not state-suffixed and is not a declared existing stance-key id`);
  const row = RO[r.pid];
  if (!ok(row, `${r.pid} is not in cmp-data.js`)) continue;
  eq([row.name, row.office, row.state, row.district, row.position == null ? null : row.position, row.candidate],
     [r.name, NM_DEPARTED_2026[r.pid] ? "Former " + r.office : r.office, r.state, r.district, r.position == null ? null : r.position, false], `${r.pid} row`);
  eq(Object.keys(row).filter((k) => !["name", "office", "state", "district", "position", "candidate", "score", "kept", "broken", "pending", "icon", "issues", ...(NM_DEPARTED_2026[r.pid] ? ["termEnd"] : [])].includes(k)), [], `${r.pid} carries a field beyond identity`);
  if (NM_DEPARTED_2026[r.pid]) {
    eq(row.termEnd, "2026-12-31", r.pid + ": term ended December 31, 2026");
    const next = RO[NM_DEPARTED_2026[r.pid]] || {};
    eq([next.office, next.state, next.district, next.candidate, next.termStart],
      [r.office, r.state, r.district, false, "2027-01-01"], r.pid + ": successor holds the same seat from January 1, 2027");
  }
  ok(row.score === null && row.issues.length === 0 && !row.party, `${r.pid} carries a score, stance or party`);
  ok(!(r.pid in RO0), `${r.pid} was already on the roster`);
}
const added = Object.keys(RO).filter((k) => !(k in RO0));
eq(added.length, 889, "rows added to the roster");
eq(added.filter((k) => !ids.has(k)).length, 0, "a row was added that the record does not list");
const COUNTS = { Arkansas: [33, 100], Delaware: [21, 41], Hawaii: [24, 51], "North Dakota": [47, 94], "New Mexico": [42, 66], Oklahoma: [47, 97], "West Virginia": [34, 100], Wyoming: [30, 62] };
for (const s of STATES) {
  const mine = added.map((k) => RO[k]).filter((r) => r.state === s);
  eq([mine.filter((r) => /Senator$/.test(r.office)).length, mine.filter((r) => /Representative$|Delegate$/.test(r.office)).length], COUNTS[s], `${s}: senators / house members added`);
  eq(REC.counts[s].statesenate + REC.counts[s].statehouse, REC.counts[s].total, `${s}: record counts add up`);
}
ok(RO.hall_ar && RO.hall_ar.office === "Arkansas State Representative", "Arkansas House rows read 'State Representative'");
ok(Object.values(RO).some((r) => r.state === "West Virginia" && r.office === "West Virginia State House Delegate"), "West Virginia House rows read 'State House Delegate'");
// the two Arkansas seats the Legislature's own list shows filled, not yet on Open States
for (const p of ["wilson_ar", "kara_armas_ar"]) ok(RO[p] && !REC.rows.find((r) => r.pid === p).openStatesId, `${p} is on the roster without an Open States id`);
eq(REC.vacant, { Arkansas: { statesenate: ["18"], statehouse: [] }, "New Mexico": { statehouse: ["64"] }, Oklahoma: { statesenate: ["24"], statehouse: ["77", "99"] } }, "vacant seats in the record");

// ═════════════════════════════════════════════════════════════════════
section("2 · the six seats on file as candidates are left empty");
// ═════════════════════════════════════════════════════════════════════
const SIX = ["Fred Love", "Brenton Awa", "Cyndi Munson", "Mark Tedford", "Eric Barlow", "Martin Zamora"];
eq(REC.onFileAsCandidate.map((x) => x.name).sort(), SIX.slice().sort(), "record lists the six");
for (const n of SIX) {
  ok(!added.some((k) => RO[k].name.toLowerCase() === n.toLowerCase()), `${n} has a new row`);
  const held = Object.entries(RO0).filter(([, r]) => r.name.toLowerCase() === n.toLowerCase() && /Candidate/.test(r.office));
  ok(held.length >= 1, `${n} is no longer on the roster as a candidate`);
  for (const [k, r] of held) eq(RO[k], r, `${n}'s candidate row (${k}) moved`);
}

// ═════════════════════════════════════════════════════════════════════
section("3 · nothing outside the eight states moved");
// ═════════════════════════════════════════════════════════════════════
const outside = (T) => JSON.stringify(Object.keys(T || {}).filter((k) => !inEight(T[k]) || k in RO0).map((k) => [k, T[k]]));
eq(outside(RO) === outside(RO0), true, "a roster row outside the eight states, or an existing row, changed");
eq(JSON.stringify(W1.CMP_CANDIDACIES) === JSON.stringify(W0.CMP_CANDIDACIES), true, "CMP_CANDIDACIES changed");

// ═════════════════════════════════════════════════════════════════════
section("4 · the seat resolver names them");
// ═════════════════════════════════════════════════════════════════════
const byDistrict = (s, ch, d) => REC.rows.filter((r) => r.state === s && r.chamber === ch && r.district === `District ${d}`);
{
  const w = boot({ state: "Delaware" });
  must(typeof w._pdxStateLegSeat === "function" && typeof w._pdxStateLegPosition === "function", "the resolver did not load");
  const seat = (s, ch, d) => w._pdxStateLegSeat(s, ch, d);
  const pos = (s, ch, d, p) => w._pdxStateLegPosition(s, ch, d, p);
  // one member per seat
  for (const [s, ch, d] of [["Delaware", "statehouse", 1], ["Delaware", "statesenate", 5], ["Hawaii", "statehouse", 12], ["Wyoming", "statesenate", 7], ["Oklahoma", "statehouse", 40], ["New Mexico", "statesenate", 20], ["Arkansas", "statehouse", 30], ["West Virginia", "statehouse", 50]]) {
    const want = byDistrict(s, ch, d);
    if (!ok(want.length === 1, `${s} ${ch} ${d}: record has ${want.length} members`)) continue;
    eq(seat(s, ch, d), want[0].pid, `${s} ${ch} ${d} names its member`);
  }
  // vacant seats stay blank
  eq(seat("Arkansas", "statesenate", 18), null, "Arkansas Senate 18 (vacant) is blank");
  // New Mexico House 64 was vacant in the historical record; Andrea R Reeb
  // took office there on January 1, 2027.
  eq(seat("New Mexico", "statehouse", 64), "andrea_r_reeb_nm", "New Mexico House 64 names its 2027 representative");
  eq([RO.andrea_r_reeb_nm?.name, RO.andrea_r_reeb_nm?.office, RO.andrea_r_reeb_nm?.state, RO.andrea_r_reeb_nm?.district, RO.andrea_r_reeb_nm?.candidate, RO.andrea_r_reeb_nm?.termStart],
    ["Andrea R Reeb", "New Mexico State Representative", "New Mexico", "District 64", false, "2027-01-01"], "New Mexico House 64: the 2027 representative's record");
  eq(seat("Oklahoma", "statehouse", 99), null, "Oklahoma House 99 (vacant) is blank");
  // a seat whose member is on file only as a candidate stays blank
  eq(seat("Wyoming", "statehouse", 18) === null || byDistrict("Wyoming", "statehouse", 18).length === 1, true, "no seat names the wrong person");
  // positions
  eq(w.pdxLegPositions("North Dakota", "statehouse"), 2, "North Dakota House elects by position");
  eq(w.pdxLegPositions("North Dakota", "statesenate"), 0, "North Dakota Senate does not");
  eq(w.pdxLegPositions("West Virginia", "statesenate"), 2, "West Virginia Senate elects by position");
  eq(w.pdxLegPositions("West Virginia", "statehouse"), 0, "West Virginia House does not");
  eq([w.pdxLegPositionLabel("North Dakota", "statehouse", 1), w.pdxLegPositionLabel("North Dakota", "statehouse", 2), w.pdxLegPositionLabel("West Virginia", "statesenate", 2)], ["Seat A", "Seat B", "Seat B"], "position labels");
  // every ND House and WV Senate district: the district alone names nobody, each position its member
  for (const [s, ch] of [["North Dakota", "statehouse"], ["West Virginia", "statesenate"]]) {
    const rows = REC.rows.filter((r) => r.state === s && r.chamber === ch && r.position);
    const dists = [...new Set(rows.map((r) => r.district))];
    eq(dists.length, s === "North Dakota" ? 46 : 17, `${s}: districts with two positions`);
    for (const d of dists) {
      const n = d.replace(/\D/g, "");
      const key = s === "North Dakota" ? w.pdxLegDistrictKey(s, ch, n.padStart(3, "0")) : n;
      const two = rows.filter((r) => r.district === d).sort((a, b) => a.position - b.position);
      eq(two.map((r) => r.position), [1, 2], `${s} ${d}: positions`);
      eq([pos(s, ch, key, 1), pos(s, ch, key, 2)], two.map((r) => r.pid), `${s} ${d}: each position names its member`);
      eq(seat(s, ch, key), null, `${s} ${d}: the district alone names nobody`);
      // surname order
      const sn = (x) => x.name.replace(/\b(Jr|Sr|II|III|IV)\.?$/i, "").trim().split(/\s+/).pop();
      ok(sn(two[0]).localeCompare(sn(two[1])) <= 0, `${s} ${d}: positions are not in surname order`);
    }
  }
  // 4A / 4B are single-member seats
  for (const L of ["4A", "4B"]) {
    const want = byDistrict("North Dakota", "statehouse", L);
    eq(want.length, 1, `North Dakota ${L}: one row`);
    ok(want[0] && want[0].position == null, `North Dakota ${L} carries no position`);
    const key = w.pdxLegDistrictKey("North Dakota", "statehouse", "0" + L);
    eq(w.pdxLegDistrictMembers("North Dakota", "statehouse", key), 1, `North Dakota ${L} elects one member`);
    eq(seat("North Dakota", "statehouse", key), want[0] && want[0].pid, `North Dakota ${L} names its member`);
  }
  // neighbours' tables unchanged: South Dakota and Washington still elect by position, Vermont's counts are intact
  eq([w.pdxLegPositions("South Dakota", "statehouse"), w.pdxLegPositions("Washington", "statehouse"), w.pdxLegPositions("Vermont", "statesenate")], [2, 2, 3], "neighbouring position states");
}

// ═════════════════════════════════════════════════════════════════════
section("5 · same-name people keep their own id; no existing alias was lost");
// ═════════════════════════════════════════════════════════════════════
const SI1 = JSON.parse(R("db/share-index.json")), SI0 = JSON.parse(BASE("db/share-index.json"));
eq(Object.keys(SI1.people).length - Object.keys(SI0.people).length, 889, "share-index people added");
const lostAlias = Object.keys(SI0.personAliases).filter((k) => SI1.personAliases[k] !== SI0.personAliases[k]);
eq(lostAlias, [], "a share-index alias was lost or changed");
for (const k of ["mike_lee", "scott_chew", "mike_smith", "dave_mccormick", "mark_johnson"]) ok(SI1.personAliases[k] === SI0.personAliases[k] && SI1.personAliases[k], `alias ${k} lost`);
for (const x of REC.nameSharedWithAnotherRecord) {
  ok(SI1.people[x.pid] && x.sameDisplayNameAs.length >= 1, `${x.pid}: not on the share index with a note`);
  for (const o of x.sameDisplayNameAs) ok(o.pid !== x.pid && SI1.people[o.pid], `${x.pid} shares an id with ${o.pid}`);
}
eq(REC.nameSharedWithAnotherRecord.length, 16, "same-display-name rows in the record");
for (const f of ["profile-evidence.js", "profile-alias.js"]) {
  const src = R(f), at = src.indexOf("window.PDX_PROFILE_ALIAS = window.PDX_PROFILE_ALIAS || {");
  must(at >= 0, `${f}: no PDX_PROFILE_ALIAS literal`);
  const A = vm.runInNewContext("(" + src.slice(src.indexOf("{", at), src.indexOf("\n    };", at) + 6).replace(/;\s*$/, "") + ")");
  for (const [k, v] of [["mike_lee", "lee"], ["mike_smith", "mike_smith_sheriff"], ["frank_burns", "burns_pa"], ["jason_barrett", "barrett_ms"]]) eq(A[k], v, `${f}: ${k}`);
}

// ═════════════════════════════════════════════════════════════════════
section("6 · the person map");
// ═════════════════════════════════════════════════════════════════════
const PM1 = JSON.parse(R("db/openstates-person-map-2026-12.json")).people, PM0 = JSON.parse(BASE("db/openstates-person-map-2026-12.json")).people;
const withId = REC.rows.filter((r) => r.openStatesId);
const mapped = withId.filter((r) => PM1[r.openStatesId] && PM1[r.openStatesId].pid === r.pid);
eq(withId.length, 887, "rows with an Open States id");
eq(mapped.length, 880, "rows mapped");
eq(withId.filter((r) => !mapped.includes(r)).map((r) => r.pid).sort(), ["akers_wv", "hawk_ar", "larson_wy", "marti_ok", "riggins_wy", "tj_brown_nd", "williams_wy"], "initials-only names are refused, not guessed");
for (const k of Object.keys(PM0)) ok(PM1[k] && PM1[k].pid === PM0[k].pid, `person-map row ${k} moved`);
eq(Object.keys(PM1).length - Object.keys(PM0).length, 880, "person-map rows added");
for (const n of SIX) ok(!Object.values(PM1).some((v) => v.name === n && STATES.includes({ AR: "Arkansas", HI: "Hawaii", OK: "Oklahoma", WY: "Wyoming", NM: "New Mexico" }[v.state] || "")), `${n} is mapped to a seat`);

// ═════════════════════════════════════════════════════════════════════
section("7 · roster only: no boards, no member pages, no stance data");
// ═════════════════════════════════════════════════════════════════════
for (const c of CODES) ok(!STATE_LEG_BOARD_STATES.has(c), `${c} is a district-board state`);
const files = readdirSync(ROOT);
for (const c of CODES) eq(files.filter((f) => new RegExp(`^district-${c}-(hd|sd|ld)-`).test(f)).length, 0, `district pages written for ${c}`);
eq(BASE("netlify.toml") === R("netlify.toml"), true, "netlify.toml changed");
const MP = JSON.parse(R("db/raw-ingest-openstates-member-pages-2026-12.json"));
eq(Object.keys(MP.politicians || {}).filter((k) => ids.has(k)), [], "member pages name a new person");
eq(R("db/raw-ingest-openstates-member-pages-2026-12.json") === BASE("db/raw-ingest-openstates-member-pages-2026-12.json"), true, "member-page file changed");
const FR = JSON.parse(R("db/raw-ingest-full-roster-2026-11.json")).politicians;
const frNew = FR.filter((p) => ids.has(p.politician_id));
eq(frNew.length, 889, "new people in the raw-ingest full roster");
ok(frNew.every((p) => p.tier === undefined || p.tier === 3), "a new person is above tier 3");
ok(frNew.every((p) => !(p.sources || []).length), "a new person carries a page");
for (const f of ["politician-stances.js", "politician-stances-core.js", "netlify/lib/scoring.mjs"]) {
  try { eq(R(f) === BASE(f), true, `${f} changed`); } catch { /* file absent */ }
}

// ═════════════════════════════════════════════════════════════════════
section("8 · no equity language; the worker moved");
// ═════════════════════════════════════════════════════════════════════
const block = R("cmp-data.js").split("// ── Sitting state legislators, Arkansas, Delaware")[1].split("\n// ── 2026 state legislative candidates, Michigan")[0];
ok(!EQUITY.test(block), "equity language in the roster block");
ok(!EQUITY.test(JSON.stringify(REC)), "equity language in the record");
ok(!/utah.first/i.test(block + JSON.stringify(REC)), "Utah-first wording");
const sw = R("sw.js");
ok(/const CACHE_VERSION = 'v635';/.test(sw), "worker is not v635");

console.log(failures.length ? `\n✗ eight-state roster: ${failures.length} failed, ${passed} passed\n` + failures.slice(0, 40).map((f) => "   · " + f).join("\n") : `\n✓ eight-state roster: ${passed} checks passed`);
process.exit(failures.length ? 1 : 0);
