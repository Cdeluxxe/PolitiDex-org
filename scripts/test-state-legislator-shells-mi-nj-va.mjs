#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-state-legislator-shells-mi-nj-va.mjs — sitting Michigan, New Jersey and
// Virginia state legislators, named on the seat card
// ─────────────────────────────────────────────────────────────────────────────
// cmp-data.js carries a thin roster shell — name, office, state, exact district,
// `candidate: false` — for every member the chamber's official roster listed as
// seated on the read date, and db/roster-state-legislators-mi-nj-va-2026-oct.json
// is the record of what was read, what was vacant, and which seats were left
// empty because the member is already on file under another id or shares a
// display name with another record. New Jersey's General Assembly has no rows:
// each district elects two members, and the resolver names nobody for a seat
// two records claim.
//
// What it pins:
//
//   1. A MICHIGAN, NEW JERSEY AND VIRGINIA ADDRESS whose resolved seats have a
//      shell names that person on the card.
//   2. A SEAT WITH NO SHELL (Virginia HD 20, vacant; a New Jersey Assembly seat;
//      a member held only as a candidate row; a shared display name) still
//      reads "District N — no member on file yet".
//   3. EVERY SEAT IN ALL FIVE CHAMBERS names exactly the record's pid or nobody,
//      every shell is identity-only, and no New Jersey Assembly seat is named.
//   4. THE OTHER 47 STATES AND D.C. are identical to HEAD's resolver, and the
//      nine earlier states' shells are byte-identical to HEAD's.
//   5. NO EQUITY LANGUAGE, and the shell moved because cmp-data.js did.
//
//   node scripts/test-state-legislator-shells-mi-nj-va.mjs

// boot() is the roster without the Mississippi, Vermont, Michigan and Tennessee
// pass (see state-leg-harness.mjs), which seated the members this record held
// only as a candidacy; test-ms-vt-mi-tn-deepen.mjs pins them in their seats.
import { R, HEAD, withoutWave5Rows, bootWithoutMsVtMiTnShells as boot, boot as fullBoot, withoutMsVtMiTnShells, levelOf, band } from "./state-leg-harness.mjs";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); return !!c; };
const eq = (a, b, m) => ok(a === b, `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const has = (h, n, m) => ok(String(h).indexOf(n) >= 0, `${m} — "${n}" missing`);
const lacks = (h, n, m) => ok(String(h).indexOf(n) < 0, `${m} — "${n}" present and must not be`);
const section = (t) => console.log(`\n   ── ${t}`);
const must = (c, m) => { if (!c) { console.error(`✗ mi/nj/va legislator shells: STALE HARNESS — ${m}`); process.exit(2); } };
const EQUITY = /\bequity\b|\bshareholders?\b|\bdividends?\b|\bcrowdfund/i;

const REC = JSON.parse(R("db/roster-state-legislators-mi-nj-va-2026-oct.json"));
must(REC.rows && REC.rows.length > 300, "the record lists no shells");
must(HEAD("cmp-data.js"), "no git baseline for cmp-data.js");
const CH = { "State Senate": "statesenate", "State House": "statehouse" };

const at = (state, city, county, cd, sd, hd) => ({ state, city, county, district: cd,
  stateSenateDistrict: sd, stateHouseDistrict: hd, mapSelected: true });
const noMember = (d) => `District ${d} — no member on file yet`;

// ═════════════════════════════════════════════════════════════════════════════
// Sections 1–3 pin the October 2026 shell records. Run those unchanged
// assertions against the roster before January 1, 2027, then check today's seats.
{
const before2027 = execFileSync("git", ["show", "d85efd9fd:cmp-data.js"], {
  cwd: fileURLToPath(new URL("..", import.meta.url)), encoding: "utf8", maxBuffer: 1 << 28 });
const oldReduced = withoutMsVtMiTnShells(before2027);
const historicalBoot2026 = (loc, override) => boot(loc, Object.assign({ "cmp-data.js": oldReduced }, override || {}));
section("1 · an address in each state names the member of each seat it resolved");
// ═════════════════════════════════════════════════════════════════════════════
// Real places, and the seats TIGERweb's 2024 layers (5, 6) draw them into.
const NAMED = [
  // [location, senate pid, senate name, lower pid or null, lower name]
  [at("Michigan", "Lansing", "Ingham County", "7", "21", "77"), "anthony_mi", "Sarah E Anthony", "dievendorf_mi", "Emily Dievendorf"],
  [at("Virginia", "Richmond", "Richmond city", "4", "14", "78"), "bagby_va", "Lamont Bagby", "carr_va", "Betsy B. Carr"],
  [at("New Jersey", "Trenton", "Mercer County", "12", "15", "15"), "turner_nj", "Shirley K. Turner", null, null],
];
for (const [loc, sp, sn, lp, ln] of NAMED) {
  const W = historicalBoot2026(Object.assign({}, loc));
  must(typeof W._pdxStateLegSeat === "function", "the resolver did not load");
  const ss = levelOf(W, "statesenate"), sh = levelOf(W, "statehouse");
  eq(ss && ss.pid, sp, `${loc.state}: SD ${loc.stateSenateDistrict} did not name its member`);
  eq(W.CMP_DATA[sp].name, sn, `${loc.state}: senate fixture name drifted`);
  const out = band(W);
  has(out, sn, `${loc.state}: the State Senate member is not on the card`);
  // New Jersey's Senate and Assembly seats share their number, and the Assembly
  // row says nobody is on file; that line must appear once, not twice.
  const empties = out.split(noMember(loc.stateSenateDistrict)).length - 1;
  eq(empties, lp || loc.stateSenateDistrict !== loc.stateHouseDistrict ? 0 : 1, `${loc.state}: the named State Senate seat still says nobody is on file`);
  eq(W.pdxSeatClaim(sp, "statesenate", loc.stateSenateDistrict) === "mismatch", false, `${loc.state}: ${sp} contradicts its seat`);
  if (lp) {
    eq(sh && sh.pid, lp, `${loc.state}: lower-chamber ${loc.stateHouseDistrict} did not name its member`);
    eq(W.CMP_DATA[lp].name, ln, `${loc.state}: lower-chamber fixture name drifted`);
    has(out, ln, `${loc.state}: the lower-chamber member is not on the card`);
    lacks(out, noMember(loc.stateHouseDistrict), `${loc.state}: the named lower-chamber seat still says nobody is on file`);
    eq(W.pdxSeatClaim(lp, "statehouse", loc.stateHouseDistrict) === "mismatch", false, `${loc.state}: ${lp} contradicts its seat`);
  }
}
{
  // Leaders already on file, now carrying the district the official roster gives.
  const M = historicalBoot2026(at("Michigan", "Grand Rapids", "Kent County", "3", "29", "42"));
  eq(levelOf(M, "statesenate").pid, "winnie_brinks", "Michigan SD 29: the Majority Leader's existing record is not the one named");
  eq(levelOf(M, "statehouse").pid, "matt_hall", "Michigan HD 42: the Speaker's existing record is not the one named");
  const N = historicalBoot2026(at("New Jersey", "Linden", "Union County", "7", "22", "22"));
  eq(levelOf(N, "statesenate").pid, "nicholas_scutari", "New Jersey SD 22: the Senate President's existing record is not the one named");
  const V = historicalBoot2026(at("Virginia", "Portsmouth", "Portsmouth city", "3", "18", "88"));
  eq(levelOf(V, "statehouse").pid, "don_scott", "Virginia HD 88: the Speaker's existing record is not the one named");
  eq(levelOf(V, "statesenate").pid, "louise_lucas", "Virginia SD 18: its existing record stopped naming its member");
}

// ═════════════════════════════════════════════════════════════════════════════
section("2 · a seat with no shell still says nobody is on file");
// ═════════════════════════════════════════════════════════════════════════════
{
  // Trenton: Assembly District 15 elects two members, and no row claims it.
  const T = historicalBoot2026(at("New Jersey", "Trenton", "Mercer County", "12", "15", "15"));
  eq(levelOf(T, "statehouse").pid, null, "New Jersey Assembly 15: a member was named");
  has(band(T), noMember(15), "New Jersey Assembly 15: the row does not say nobody is on file");
  // Manassas: HD 20 is vacant on the House of Delegates' own roster.
  const V = historicalBoot2026(at("Virginia", "Manassas", "Manassas city", "10", "30", "20"));
  eq(levelOf(V, "statehouse").pid, null, "Virginia HD 20 (vacant): a member was named");
  eq(levelOf(V, "statesenate").pid, "roem_va", "Virginia SD 30: its member was not named");
  has(band(V), noMember(20), "Virginia HD 20: the row does not say nobody is on file");
  // A member held only as a candidate row, and a display name another record carries.
  for (const [st, ch, d, why] of [["Michigan", "statesenate", "19", "candidate row only"], ["Michigan", "statehouse", "11", "candidate row only"],
                                  ["New Jersey", "statesenate", "17", "shared display name"]]) {
    const W = historicalBoot2026(at(st, "", "", "1", ch === "statesenate" ? d : "1", ch === "statehouse" ? d : "1"));
    eq(levelOf(W, ch).pid, null, `${st} ${ch} ${d} (${why}): a member was named`);
    has(band(W), noMember(d), `${st} ${ch} ${d}: the row does not say nobody is on file`);
  }
  for (const r of REC.nameSharedWithAnotherRecord) ok(!REC.rows.some((x) => x.name === r.name), `record: ${r.name} has a shell and is also listed as a shared name`);
}

// ═════════════════════════════════════════════════════════════════════════════
section("3 · every seat in all five chambers names the record's pid or nobody");
// ═════════════════════════════════════════════════════════════════════════════
{
  const W = historicalBoot2026(at("Michigan", "Lansing", "Ingham County", "7", "21", "77"));
  const want = {};
  for (const r of [...REC.rows, ...REC.alreadyHeld, ...REC.districtSet]) want[`${r.state}|${CH[r.chamber]}|${r.district}`] = r.pid;
  const vacant = new Set();
  for (const st in REC.vacant) for (const ch in REC.vacant[st]) for (const d of REC.vacant[st][ch]) vacant.add(`${st}|${ch}|${d}`);
  for (const r of REC.onFileAsCandidate) {
    ok(W.CMP_DATA[r.pid] && W.CMP_DATA[r.pid].candidate === true, `record: ${r.pid} is not a candidate row`);
    ok(!want[`${r.state}|${CH[r.chamber]}|${r.district}`], `record: ${r.pid}'s seat was given a shell as well`);
  }
  const SIZE = { Michigan: [38, 110], "New Jersey": [40, 40], Virginia: [40, 100] };
  let named = 0, empty = 0;
  for (const [st, [nSen, nLow]] of Object.entries(SIZE)) {
    for (const [ch, max] of [["statesenate", nSen], ["statehouse", nLow]]) {
      for (let d = 1; d <= max; d++) {
        const key = `${st}|${ch}|${d}`;
        const got = W._pdxStateLegSeat(st, ch, d) || null;
        eq(got, want[key] || null, `seat: ${key}`);
        if (got) named++; else empty++;
        if (vacant.has(key)) eq(got, null, `seat: ${key} is vacant on the official roster and was filled`);
        if (st === "New Jersey" && ch === "statehouse") eq(got, null, `seat: New Jersey Assembly ${d} named somebody`);
      }
    }
  }
  eq(named + empty, 368, "seat: the five chambers and New Jersey's Assembly do not add up to 368 seats");
  eq(named, REC.rows.length + REC.alreadyHeld.length + REC.districtSet.length, "seat: named seats do not match the record");
  const KEYS = JSON.stringify(["name", "office", "state", "district", "candidate", "score", "kept", "broken", "pending", "icon", "issues"]);
  for (const r of REC.rows) {
    const rec = W.CMP_DATA[r.pid];
    if (!ok(rec, `shell: ${r.pid} is not in cmp-data.js`)) continue;
    eq(JSON.stringify(Object.keys(rec)), KEYS, `shell: ${r.pid} carries more than identity`);
    eq(rec.candidate, false, `shell: ${r.pid} is not marked in office`);
    eq(rec.state, r.state, `shell: ${r.pid}'s state`);
    eq(rec.name, r.name, `shell: ${r.pid}'s name`);
    ok(/\bstate\b/i.test(rec.office) && rec.office.indexOf(r.state) === 0, `shell: ${r.pid}'s office (${rec.office}) does not name its state chamber`);
    eq(String(rec.district).replace(/[^0-9]/g, ""), String(r.district), `shell: ${r.pid}'s district`);
    eq(rec.score, null, `shell: ${r.pid} carries a score`);
    eq(rec.issues.length, 0, `shell: ${r.pid} carries issues`);
  }
  ok(!REC.rows.some((r) => r.state === "New Jersey" && r.chamber === "State House"), "record: a New Jersey Assembly shell was added");
}

// January 1, 2027: every seat in these chambers, including the certified winners.
// CHANGED_2027 maps each changed seat to [previous holder, new holder].
section("3b · the January 1, 2027 holders");
{
  const CHANGED_2027 = {
    "Michigan|statesenate|1": [
      "geiss_mi",
      "justin_onwenu"
    ],
    "Michigan|statesenate|2": [
      "santana_mi",
      "abbas_alawieh"
    ],
    "Michigan|statesenate|3": [
      "chang_mi",
      "john_conyers"
    ],
    "Michigan|statesenate|5": [
      "polehanki_mi",
      "koleszar_mi"
    ],
    "Michigan|statesenate|7": [
      "jeremy_moss",
      "hoskins_mi"
    ],
    "Michigan|statesenate|8": [
      "mallory_mcmorrow",
      "polehanki_mi"
    ],
    "Michigan|statesenate|9": [
      "webber_mi",
      "theresa_brooks"
    ],
    "Michigan|statesenate|10": [
      "wojno_mi",
      "price_mi"
    ],
    "Michigan|statesenate|13": [
      "bayer_mi",
      "sean_carlson"
    ],
    "Michigan|statesenate|15": [
      "irwin_mi",
      "felicia_brabec"
    ],
    "Michigan|statesenate|19": [
      "sean_mccann",
      "rogers_mi"
    ],
    "Michigan|statesenate|20": [
      "aric_nesbitt",
      "chris_moraitis"
    ],
    "Michigan|statesenate|22": [
      "theis_mi",
      "mike_murphy"
    ],
    "Michigan|statesenate|23": [
      "runestad_mi",
      "steele_mi"
    ],
    "Michigan|statesenate|24": [
      "johnson_mi",
      "wozniak_mi"
    ],
    "Michigan|statesenate|25": [
      "lauwers_mi",
      "andrew_beeler"
    ],
    "Michigan|statesenate|26": [
      "daley_mi",
      "bierlein_mi"
    ],
    "Michigan|statesenate|28": [
      "singh_mi",
      "rashida_harrison"
    ],
    "Michigan|statesenate|29": [
      "winnie_brinks",
      "abbie_groff_blaszak"
    ],
    "Michigan|statesenate|30": [
      "huizenga_mi",
      "glanville_mi"
    ],
    "Michigan|statesenate|31": [
      "victory_mi",
      "john_wetzel"
    ],
    "Michigan|statesenate|32": [
      "bumstead_mi",
      "rebecca_amidon"
    ],
    "Michigan|statesenate|33": [
      "rick_outman_mi",
      "johnsen_mi"
    ],
    "Michigan|statesenate|38": [
      "mcbroom_mi",
      "prestin_mi"
    ],
    "Michigan|statehouse|2": [
      "liberati_mi",
      "joanna_whaley"
    ],
    "Michigan|statehouse|4": [
      "whitsett_mi",
      "regina_ross"
    ],
    "Michigan|statehouse|5": [
      "weiss_mi",
      "candace_calloway"
    ],
    "Michigan|statehouse|6": [
      "price_mi",
      "melanie_macey"
    ],
    "Michigan|statehouse|8": [
      "scott_mi",
      "chris_gilmer_hill"
    ],
    "Michigan|statehouse|9": [
      "tate_mi",
      "willie_burton"
    ],
    "Michigan|statehouse|11": [
      "donavan_mckinney",
      "kimberly_fisher"
    ],
    "Michigan|statehouse|15": [
      "byrnes_mi",
      "jalal_abdallah"
    ],
    "Michigan|statehouse|18": [
      "hoskins_mi",
      "kelly_garrett"
    ],
    "Michigan|statehouse|22": [
      "koleszar_mi",
      "lisa_mcintyre"
    ],
    "Michigan|statehouse|27": [
      "linting_mi",
      "jaime_churches"
    ],
    "Michigan|statehouse|28": [
      "thompson_mi",
      "sherry_berecz"
    ],
    "Michigan|statehouse|31": [
      "miller_mi",
      "shannon_wayne"
    ],
    "Michigan|statehouse|41": [
      "rogers_mi",
      "jen_strebs"
    ],
    "Michigan|statehouse|44": [
      "frisbie_mi",
      "jim_haadsma"
    ],
    "Michigan|statehouse|46": [
      "schmaltz_mi",
      "jan_maino"
    ],
    "Michigan|statehouse|54": [
      "steele_mi",
      "sarah_pounds"
    ],
    "Michigan|statehouse|55": [
      "tisdel_mi",
      "alex_hawkins"
    ],
    "Michigan|statehouse|57": [
      "kuhn_mi",
      "tom_turner"
    ],
    "Michigan|statehouse|58": [
      "robinson_mi",
      "katrina_manetta"
    ],
    "Michigan|statehouse|59": [
      "wozniak_mi",
      "sylvia_grot"
    ],
    "Michigan|statehouse|63": [
      "jay_deboyer",
      "pamela_hornberger"
    ],
    "Michigan|statehouse|68": [
      "martin_mi",
      "matt_schlinker"
    ],
    "Michigan|statehouse|74": [
      "hope_mi",
      "harold_pope"
    ],
    "Michigan|statehouse|78": [
      "johnsen_mi",
      "brandon_strong"
    ],
    "Michigan|statehouse|80": [
      "skaggs_mi",
      "lily_cheng_schulting"
    ],
    "Michigan|statehouse|84": [
      "glanville_mi",
      "khristian_silvis"
    ],
    "Michigan|statehouse|86": [
      "deboer_mi",
      "joseph_mcclusky"
    ],
    "Michigan|statehouse|89": [
      "meerman_mi",
      "joe_moss"
    ],
    "Michigan|statehouse|90": [
      "posthumus_mi",
      "lynn_afendoulis"
    ],
    "Michigan|statehouse|97": [
      "bierlein_mi",
      "briar_bearss"
    ],
    "Michigan|statehouse|101": [
      "fox_mi",
      "jaxon_deur"
    ],
    "Michigan|statehouse|108": [
      "prestin_mi",
      "larry_johnson"
    ],
    "Michigan|statehouse|109": [
      "bohnak_mi",
      "anna_rink"
    ]
  };
  const CURRENT = fullBoot(at("Michigan", "", "", "1", "1", "1"));
  const want = {};
  for (const r of [...REC.rows, ...REC.alreadyHeld, ...REC.districtSet]) want[r.state + "|" + CH[r.chamber] + "|" + r.district] = r.pid;
  for (const [key, [previous, winner]] of Object.entries(CHANGED_2027)) want[key] = winner;
  const SIZE = { Michigan: [38, 110], "New Jersey": [40, 40], Virginia: [40, 100] };
  for (const [st, [nSen, nLow]] of Object.entries(SIZE)) {
    for (const [ch, max] of [["statesenate", nSen], ["statehouse", nLow]]) {
      for (let d = 1; d <= max; d++) {
        const key = st + "|" + ch + "|" + d;
        const got = CURRENT._pdxStateLegSeat(st, ch, d) || null;
        eq(got, want[key] || null, "2027 seat: " + key);
      }
    }
  }
  for (const [key, [previous, winner]] of Object.entries(CHANGED_2027)) {
    const [st, ch, d] = key.split("|");
    const rec = CURRENT.CMP_DATA[winner];
    if (!ok(rec, "2027: " + winner + " is not on the roster")) continue;
    eq(rec.termStart, "2027-01-01", "2027: " + winner + " term start");
    eq(rec.candidate, false, "2027: " + winner + " is still a candidate");
    ok(!/^Former /.test(rec.office), "2027: " + winner + " is marked former");
    eq(CURRENT.pdxSeatClaim(winner, ch, d) === "mismatch", false, "2027: " + winner + " contradicts " + key);
    if (previous) {
      const old = CURRENT.CMP_DATA[previous];
      if (old.termEnd === "2026-12-31") {
        eq(CURRENT._pdxStateLegSeat(st, ch, d) === previous, false, "2027: former member " + previous + " still holds " + key);
      } else if (previous === "winnie_brinks" && key === "Michigan|statesenate|29") {
        // Winnie Brinks left SD 29 for Lieutenant Governor on Jan. 1, 2027.
        eq(old.office, "Lieutenant Governor", "2027: Winnie Brinks moved to Lieutenant Governor");
        eq(old.state, "Michigan", "2027: Winnie Brinks Lieutenant Governor state");
        eq(old.termStart, "2027-01-01", "2027: Winnie Brinks Lieutenant Governor start");
        eq(old.heldOffice, "Former State Senate Majority Leader", "2027: Winnie Brinks keeps her Senate history");
        eq(old.heldDistrict, "SD 29", "2027: Winnie Brinks keeps her former Senate district");
        eq(CURRENT._pdxStateLegSeat(st, ch, d) === previous, false, "2027: mover " + previous + " still holds " + key);
      } else if (["jeremy_moss", "sean_mccann", "donavan_mckinney"].includes(previous) && st === "Michigan") {
        // These former Michigan legislators moved to the U.S. House on Jan. 3, 2027.
        const federal = {
          jeremy_moss: ["Michigan|statesenate|7", "MI-11"],
          sean_mccann: ["Michigan|statesenate|19", "MI-04"],
          donavan_mckinney: ["Michigan|statehouse|11", "MI-13"]
        }[previous];
        eq(key, federal[0], "2027: " + previous + " former state seat");
        eq(old.office, "U.S. Representative", "2027: " + previous + " moved to Congress");
        eq(old.district, federal[1], "2027: " + previous + " congressional district");
        eq(old.termStart, "2027-01-03", "2027: " + previous + " congressional start");
        eq(CURRENT._pdxStateLegSeat(st, ch, d) === previous, false, "2027: mover " + previous + " still holds " + key);
      } else {
        // A member who changed seats must now hold another 2027 seat.
        ok(Object.entries(CHANGED_2027).some(([other, pair]) => other !== key && pair[1] === previous), "2027: " + previous + " left " + key + " without ending the term or moving");
      }
    }
  }
}

// The four-state pass is removed by this suite's original harness. Every
// changed Michigan seat must still show its expected winner, or nobody where
// that winner came from the removed pass.
{
  const REDUCED = boot(at("Michigan", "", "", "1", "1", "1"));
  const EXCLUDED = new Set(["Michigan|statesenate|1", "Michigan|statesenate|2", "Michigan|statesenate|3", "Michigan|statesenate|9", "Michigan|statesenate|13", "Michigan|statesenate|15", "Michigan|statesenate|20", "Michigan|statesenate|22", "Michigan|statesenate|25", "Michigan|statesenate|28", "Michigan|statesenate|29", "Michigan|statesenate|31", "Michigan|statesenate|32", "Michigan|statehouse|2", "Michigan|statehouse|4", "Michigan|statehouse|5", "Michigan|statehouse|6", "Michigan|statehouse|8", "Michigan|statehouse|9", "Michigan|statehouse|11", "Michigan|statehouse|15", "Michigan|statehouse|18", "Michigan|statehouse|22", "Michigan|statehouse|27", "Michigan|statehouse|28", "Michigan|statehouse|31", "Michigan|statehouse|41", "Michigan|statehouse|44", "Michigan|statehouse|46", "Michigan|statehouse|54", "Michigan|statehouse|55", "Michigan|statehouse|57", "Michigan|statehouse|58", "Michigan|statehouse|59", "Michigan|statehouse|63", "Michigan|statehouse|68", "Michigan|statehouse|74", "Michigan|statehouse|78", "Michigan|statehouse|80", "Michigan|statehouse|84", "Michigan|statehouse|86", "Michigan|statehouse|89", "Michigan|statehouse|90", "Michigan|statehouse|97", "Michigan|statehouse|101", "Michigan|statehouse|108", "Michigan|statehouse|109"]);
  const CHANGED = {"Michigan|statesenate|1": "justin_onwenu", "Michigan|statesenate|2": "abbas_alawieh", "Michigan|statesenate|3": "john_conyers", "Michigan|statesenate|5": "koleszar_mi", "Michigan|statesenate|7": "hoskins_mi", "Michigan|statesenate|8": "polehanki_mi", "Michigan|statesenate|9": "theresa_brooks", "Michigan|statesenate|10": "price_mi", "Michigan|statesenate|13": "sean_carlson", "Michigan|statesenate|15": "felicia_brabec", "Michigan|statesenate|19": "rogers_mi", "Michigan|statesenate|20": "chris_moraitis", "Michigan|statesenate|22": "mike_murphy", "Michigan|statesenate|23": "steele_mi", "Michigan|statesenate|24": "wozniak_mi", "Michigan|statesenate|25": "andrew_beeler", "Michigan|statesenate|26": "bierlein_mi", "Michigan|statesenate|28": "rashida_harrison", "Michigan|statesenate|29": "abbie_groff_blaszak", "Michigan|statesenate|30": "glanville_mi", "Michigan|statesenate|31": "john_wetzel", "Michigan|statesenate|32": "rebecca_amidon", "Michigan|statesenate|33": "johnsen_mi", "Michigan|statesenate|38": "prestin_mi", "Michigan|statehouse|2": "joanna_whaley", "Michigan|statehouse|4": "regina_ross", "Michigan|statehouse|5": "candace_calloway", "Michigan|statehouse|6": "melanie_macey", "Michigan|statehouse|8": "chris_gilmer_hill", "Michigan|statehouse|9": "willie_burton", "Michigan|statehouse|11": "kimberly_fisher", "Michigan|statehouse|15": "jalal_abdallah", "Michigan|statehouse|18": "kelly_garrett", "Michigan|statehouse|22": "lisa_mcintyre", "Michigan|statehouse|27": "jaime_churches", "Michigan|statehouse|28": "sherry_berecz", "Michigan|statehouse|31": "shannon_wayne", "Michigan|statehouse|41": "jen_strebs", "Michigan|statehouse|44": "jim_haadsma", "Michigan|statehouse|46": "jan_maino", "Michigan|statehouse|54": "sarah_pounds", "Michigan|statehouse|55": "alex_hawkins", "Michigan|statehouse|57": "tom_turner", "Michigan|statehouse|58": "katrina_manetta", "Michigan|statehouse|59": "sylvia_grot", "Michigan|statehouse|63": "pamela_hornberger", "Michigan|statehouse|68": "matt_schlinker", "Michigan|statehouse|74": "harold_pope", "Michigan|statehouse|78": "brandon_strong", "Michigan|statehouse|80": "lily_cheng_schulting", "Michigan|statehouse|84": "khristian_silvis", "Michigan|statehouse|86": "joseph_mcclusky", "Michigan|statehouse|89": "joe_moss", "Michigan|statehouse|90": "lynn_afendoulis", "Michigan|statehouse|97": "briar_bearss", "Michigan|statehouse|101": "jaxon_deur", "Michigan|statehouse|108": "larry_johnson", "Michigan|statehouse|109": "anna_rink"};
  for (const [key, winner] of Object.entries(CHANGED)) {
    const [st, ch, d] = key.split("|");
    eq(REDUCED._pdxStateLegSeat(st, ch, Number(d)) || null, EXCLUDED.has(key) ? null : winner, "2027 reduced roster: " + key);
  }
}

}

// ═════════════════════════════════════════════════════════════════════════════
section("4 · the other 47 states and D.C. are identical to HEAD's");
// ═════════════════════════════════════════════════════════════════════════════
{
  const headData = HEAD("cmp-data.js");
  const STATES = ["Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado", "Connecticut", "Delaware", "Florida",
    "Georgia", "Hawaii", "Idaho", "Illinois", "Indiana", "Iowa", "Kansas", "Kentucky", "Louisiana", "Maine", "Maryland",
    "Massachusetts", "Minnesota", "Mississippi", "Missouri", "Montana", "Nebraska", "Nevada", "New Hampshire",
    "New Mexico", "New York", "North Carolina", "North Dakota", "Ohio", "Oklahoma", "Oregon", "Pennsylvania", "Rhode Island",
    "South Carolina", "South Dakota", "Tennessee", "Texas", "Utah", "Vermont", "Washington", "West Virginia", "Wisconsin",
    "Wyoming", "District of Columbia"];
  eq(STATES.length, 48, "fixture: not 47 states and D.C.");
  // Washington, Arizona and Massachusetts moved in their own later pass
  // (test-state-legislator-shells-wa-az-ma.mjs holds them), so they are set aside here.
  const LATER = new Set(["Washington", "Arizona", "Massachusetts", "Tennessee", "Indiana", "Missouri", "Wisconsin", "Minnesota", "Colorado", "Nevada"]);
  for (let i = STATES.length - 1; i >= 0; i--) if (LATER.has(STATES[i])) STATES.splice(i, 1);
  eq(STATES.length, 38, "fixture: the later passes' states are not all on the list");
  const now = boot(at("Utah", "Layton", "Davis County", "2", "7", "16"));
  const was = boot(at("Utah", "Layton", "Davis County", "2", "7", "16"), { "cmp-data.js": withoutMsVtMiTnShells(headData) });
  const ctx = (src) => { const w = {}; w.window = w; vm.createContext(w); vm.runInContext(src, w); return w.CMP_DATA; };
  // The fifth newly elected wave's declared block is its own suite's product.
  const A = ctx(withoutWave5Rows(R("cmp-data.js"))), B = ctx(withoutWave5Rows(headData));
  const OURS = /^(Michigan|New Jersey|Virginia|Washington|Arizona|Massachusetts|Tennessee|Indiana|Missouri|Wisconsin|Minnesota|Colorado|Nevada)\b/;
  const outside = (T) => Object.keys(T).filter((k) => !OURS.test(String(T[k].state || ""))).sort();
  eq(JSON.stringify(outside(A)), JSON.stringify(outside(B)), "roster: rows outside the three states were added or removed");
  for (const k of outside(B)) if (JSON.stringify(A[k]) !== JSON.stringify(B[k])) ok(false, `roster: ${k} changed`);
  const pick = (r) => JSON.stringify([r.legislativeMapped, r.levels.map((l) => [l.key, l.district, l.pid, l.mapped])]);
  for (const st of STATES) {
    for (const d of ["1", "2", "7", "16", "26", "40"]) {
      const loc = { state: st, city: "", county: "", district: "1", stateSenateDistrict: d, stateHouseDistrict: d, mapSelected: true };
      now._currentVoterLocation = Object.assign({}, loc);
      was._currentVoterLocation = Object.assign({}, loc);
      eq(pick(now.pdxRepsForMe()), pick(was.pdxRepsForMe()), `${st} seat ${d}: the resolver's answer changed`);
    }
  }
  // The nine earlier states' shells: each block itself, and its record, byte for byte.
  for (const [banner, file] of [
    ["// ── Sitting state legislators, California, Texas and Florida — roster shells (Oct 2026)", "db/roster-state-legislators-ca-tx-fl-2026-oct.json"],
    ["// ── Sitting state legislators, New York, Pennsylvania and Illinois — roster shells (Oct 2026)", "db/roster-state-legislators-ny-pa-il-2026-oct.json"],
    ["// ── Sitting state legislators, Ohio, Georgia and North Carolina — roster shells (Oct 2026)", "db/roster-state-legislators-oh-ga-nc-2026-oct.json"],
  ]) {
    const block = (s) => { const i = s.indexOf(banner); return i < 0 ? null : s.slice(i, s.indexOf("\n// ── ", i + banner.length)); };
    ok(block(headData) !== null, `fixture: HEAD carries no block for ${file}`);
    eq(block(R("cmp-data.js")), block(headData), `roster: the shells in ${file} moved`);
    eq(R(file), HEAD(file), `record: ${file} moved`);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
section("5 · no equity language, and the shell moved");
// ═════════════════════════════════════════════════════════════════════════════
{
  const added = (now, was) => now.split("\n").filter((l) => was.indexOf(l) < 0).join("\n");
  for (const f of ["cmp-data.js", "sw.js"]) {
    ok(!EQUITY.test(added(R(f), HEAD(f) || "")), `${f}: this pass added equity language`);
  }
  ok(!EQUITY.test(R("db/roster-state-legislators-mi-nj-va-2026-oct.json")), "record: carries equity language");
  const v = Number((R("sw.js").match(/const CACHE_VERSION = 'v(\d+)';/) || [])[1]);
  const v0 = Number(((HEAD("sw.js") || "").match(/const CACHE_VERSION = 'v(\d+)';/) || [])[1]);
  ok(!R("sw.js").includes("'/cmp-data.js',"), "sw: cmp-data.js is runtime-cached, not on the v622 gateway-only precache");
  if (R("cmp-data.js") !== HEAD("cmp-data.js")) ok(v === v0 + 1, `sw: cmp-data.js changed and CACHE_VERSION moved from v${v0} to v${v}`);
}

console.log("");
if (failures.length) {
  failures.slice(0, 60).forEach((f) => console.error(`  ✗ ${f}`));
  console.error(`\n✗ mi/nj/va legislator shells: ${failures.length} failed, ${passed} passed`);
  process.exit(1);
}
console.log(`✓ mi/nj/va legislator shells: ${passed} passed — a sitting member only where the official roster seats them, every other state unchanged`);
