#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-state-legislative-lines-ky-al-sc.mjs — Kentucky, Alabama, South Carolina
// ─────────────────────────────────────────────────────────────────────────────
// The TIGERweb legislative list now also draws Kentucky, Alabama and South
// Carolina: the same 2024 layers (5 upper, 6 lower), the same one-state-by-
// FIPS query, loaded only after a geocode has named the state. All three
// number their seats plainly.
//
// What it pins:
//
//   1. THE FINDER OPENS EMPTY in each state, even on a saved record.
//   2. AN ADDRESS IN EACH STATE RESOLVES BOTH CHAMBERS from that state's lines,
//      and every TIGERweb request names that state's FIPS and no other.
//   3. THE CARD NAMES A MEMBER where the roster claims the seat, and reads
//      "District N — no member on file yet" where it does not. Every member the
//      lookup can name, in every seat of all six chambers, is a record that
//      claims that chamber and number — and the set is exactly the district-
//      keyed state legislators on file.
//   4. THE TWENTY-THREE STATES ALREADY MAPPED ARE UNCHANGED against HEAD's resolver.
//   5. NO EQUITY LANGUAGE in anything this pass painted or changed.
//
//   node scripts/test-state-legislative-lines-ky-al-sc.mjs

import { R, HEAD, MAP, sq, driveFinder, boot, levelOf, band, tigerUrls, layerOf } from "./state-leg-harness.mjs";

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); return !!c; };
const eq = (a, b, m) => ok(a === b, `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const has = (h, n, m) => ok(String(h).indexOf(n) >= 0, `${m} — "${n}" missing`);
const lacks = (h, n, m) => ok(String(h).indexOf(n) < 0, `${m} — "${n}" present and must not be`);
const section = (t) => console.log(`\n   ── ${t}`);
const must = (c, m) => { if (!c) { console.error(`✗ ky/al/sc legislative lines: STALE HARNESS — ${m}`); process.exit(2); } };
const EQUITY = /\bequity\b|\bshareholders?\b|\bdividends?\b|\bcrowdfund/i;

// The finder's page carries voter-hub-location.js, which owns the seat-label
// tables; the finder harness does not, so it is handed the real ones.
const RES = boot({ state: "Kentucky" });
must(typeof RES.pdxLegDistrictKey === "function", "the resolver's lettered tables did not load");
const withNames = (F) => {
  for (const k of ["pdxLegDistrictName", "pdxLegDistrictsNamed", "pdxLegChamberNamed", "pdxLegDistrictKey"]) F.win[k] = RES[k];
  return F;
};
const KEY = (st, ch, code) => String(RES.pdxLegDistrictKey(st, ch, code));
// Real points, and what TIGERweb's 2024 layers give for them. `sk`/`hk` are the
// record keys; `sChip`/`hChip` are what the finder's chips must read.
const PLACES = [
  { state: "Kentucky", fips: "21", city: "Louisville", county: "Jefferson", lat: 38.2527, lng: -85.7585,
    name: "527 W Jefferson St, Louisville, KY 40202", sd: "033", hd: "043", cd: "03", sChip: "District 33", hChip: "District 43" },
  { state: "Alabama", fips: "01", city: "Montgomery", county: "Montgomery", lat: 32.3777, lng: -86.3006,
    name: "600 Dexter Ave, Montgomery, AL 36130", sd: "026", hd: "077", cd: "02", sChip: "District 26", hChip: "District 77" },
  { state: "South Carolina", fips: "45", city: "Columbia", county: "Richland", lat: 34.0007, lng: -81.0348,
    name: "1100 Gervais St, Columbia, SC 29201", sd: "026", hd: "072", cd: "06", sChip: "District 26", hChip: "District 72" },
];
for (const p of PLACES) { p.sk = KEY(p.state, "statesenate", p.sd); p.hk = KEY(p.state, "statehouse", p.hd); }
const box = (p, props) => [sq(p.lng - 0.2, p.lat - 0.2, p.lng + 0.2, p.lat + 0.2, props)];
const tigerFor = (p) => ({
  4: { features: box(p, { CD119: p.cd }), point: { CD119: p.cd } },
  5: { features: box(p, { SLDU: p.sd }), point: { SLDU: p.sd } },
  6: { features: box(p, { SLDL: p.hd }), point: { SLDL: p.hd } },
});
const n = (s) => String(parseInt(s, 10));


// ═════════════════════════════════════════════════════════════════════════════
section("1 · the finder opens empty in each state");
// ═════════════════════════════════════════════════════════════════════════════
for (const p of PLACES) {
  const saved = { state: p.state, city: p.city, county: p.county, district: p.cd,
                  stateHouseDistrict: p.hk, stateSenateDistrict: p.sk, mapSelected: true };
  const F = withNames(await driveFinder({ state: p.state, hit: p, tiger: tigerFor(p), saved }));
  F.win.openDistrictMapModal();
  await F.pump();
  eq(F.wire.length, 0, `${p.state}: the finder fetched something on open`);
  eq(F.geojsonLayers.length, 0, `${p.state}: a district layer was built on open`);
  eq(F.chip("house"), p.hChip, `${p.state}: the saved lower-chamber district is not seeded`);
  eq(F.chip("senate"), p.sChip, `${p.state}: the saved State Senate district is not seeded`);
}

// ═════════════════════════════════════════════════════════════════════════════
section("2 · an address in each state resolves State House and State Senate");
// ═════════════════════════════════════════════════════════════════════════════
for (const p of PLACES) {
  const F = withNames(await driveFinder({ state: p.state, hit: { lat: p.lat, lng: p.lng, name: p.name, city: p.city, county: p.county, state: p.state }, tiger: tigerFor(p) }));
  eq(F.wire.length, 0, `${p.state}: something was fetched before the search`);
  await F.search(p.name);
  eq(F.chip("house"), p.hChip, `${p.state}: the lower-chamber district did not resolve`);
  eq(F.chip("senate"), p.sChip, `${p.state}: the State Senate district did not resolve`);
  eq(F.chip("congress"), "District " + n(p.cd), `${p.state}: the U.S. House district stopped resolving`);
  has(F.els["pdx-map-missing"].textContent, "All three districts set", `${p.state}: the bar does not call the answer complete`);
  const loc = F.win._currentVoterLocation;
  eq(loc.state, p.state, `${p.state}: the record is not stamped with the state`);
  eq(loc.stateHouseDistrict, p.hk, `${p.state}: the lower-chamber key did not reach the record`);
  eq(loc.stateSenateDistrict, p.sk, `${p.state}: the State Senate key did not reach the record`);
  if (/[A-Z]$/.test(p.hd)) {
    has(F.els["pdx-map-done"].textContent, "State House · " + p.hChip, `${p.state}: the confirm button does not carry the lettered seat`);
    lacks(F.els["pdx-map-done"].textContent, "State House " + n(p.hd) + " ", `${p.state}: the lettered seat was truncated to its number`);
  }
  const T = tigerUrls(F.wire);
  ok(T.some((u) => layerOf(u) === "5") && T.some((u) => layerOf(u) === "6"), `${p.state}: both legislative layers were not fetched`);
  T.forEach((u) => has(u, `where=STATE%3D%27${p.fips}%27`, `${p.state}: a TIGERweb request is not scoped to ${p.state}`));
  T.forEach((u) => ok(["4", "5", "6"].indexOf(layerOf(u)) >= 0, `${p.state}: an unexpected TIGERweb layer (${layerOf(u)})`));
  const all = F.wire.join("\n");
  lacks(all, "where=1%3D1", `${p.state}: an unscoped (national) query went out`);
  lacks(all, "UtahHouseDistricts", `${p.state}: Utah's State House layer was fetched`);
  lacks(all, "UtahSenateDistricts", `${p.state}: Utah's State Senate layer was fetched`);
}
{
  has(MAP, "var LEG_TIGER_STATES = { 'Texas': 1, 'California': 1, 'Florida': 1, 'New York': 1,\n                             'Illinois': 1, 'Pennsylvania': 1, 'Ohio': 1,\n                             'Georgia': 1, 'Michigan': 1, 'North Carolina': 1,\n                             'Virginia': 1, 'Washington': 1, 'Arizona': 1,\n                             'New Jersey': 1, 'Massachusetts': 1, 'Tennessee': 1,\n                             'Colorado': 1, 'Maryland': 1, 'Minnesota': 1,\n                             'Wisconsin': 1, 'Indiana': 1, 'Missouri': 1,\n                             'Kentucky': 1, 'Alabama': 1, 'South Carolina': 1,\n                             'Iowa': 1, 'Oklahoma': 1, 'Kansas': 1,\n                             'Nevada': 1, 'Nebraska': 1, 'Arkansas': 1,\n                             'Oregon': 1, 'Idaho': 1, 'Montana': 1,\n                             'New Mexico': 1, 'Wyoming': 1,\n                             'Mississippi': 1, 'West Virginia': 1, 'Hawaii': 1,\n                             'Louisiana': 1, 'Maine': 1, 'New Hampshire': 1,\n                             'Connecticut': 1, 'Rhode Island': 1, 'Vermont': 1,\n                             'Delaware': 1, 'North Dakota': 1, 'South Dakota': 1,\n                             'Alaska': 1 };",
    "source: the finder's TIGERweb legislative list is not exactly these four states");
  has(R("voter-hub-location.js"), "var _PDX_LEG_MAPPED = { texas: 1, california: 1, florida: 1, 'new york': 1,\n                         illinois: 1, pennsylvania: 1, ohio: 1,\n                         georgia: 1, michigan: 1, 'north carolina': 1,\n                         virginia: 1, washington: 1, arizona: 1,\n                         'new jersey': 1, massachusetts: 1, tennessee: 1,\n                         colorado: 1, maryland: 1, minnesota: 1,\n                         wisconsin: 1, indiana: 1, missouri: 1,\n                         kentucky: 1, alabama: 1, 'south carolina': 1,\n                         iowa: 1, oklahoma: 1, kansas: 1,\n                         nevada: 1, nebraska: 1, arkansas: 1,\n                         oregon: 1, idaho: 1, montana: 1,\n                         'new mexico': 1, wyoming: 1,\n                         mississippi: 1, 'west virginia': 1, hawaii: 1,\n                         louisiana: 1, maine: 1, 'new hampshire': 1,\n                         connecticut: 1, 'rhode island': 1, vermont: 1,\n                         delaware: 1, 'north dakota': 1, 'south dakota': 1,\n                         alaska: 1 };",
    "source: the resolver's legislative list does not match the finder's");
}

// ═════════════════════════════════════════════════════════════════════════════
section("3 · the card names a member only where the roster claims the seat");
// ═════════════════════════════════════════════════════════════════════════════
const at = (p, sd, hd) => ({ state: p.state, city: p.city, county: p.county + " County", district: p.cd,
  stateSenateDistrict: sd, stateHouseDistrict: hd, mapSelected: true });
const [KY, AL, SC] = PLACES;
const NAMED = [
  // [place, senate key, lower key, expected senate pid, expected name, lower label]
  // The Louisville address's own senator.
  [KY, "33", "43", "gerald_neal", "Gerald Neal", "District 43"],
  [AL, "24", "77", "bobby_singleton", "Bobby Singleton", "District 77"],
  [SC, "25", "72", "shane_massey", "Shane Massey", "District 72"],
];
for (const [p, sd, hd, pid, nm, hl] of NAMED) {
  const W = boot(at(p, sd, hd));
  must(typeof W._pdxStateLegSeat === "function", "the resolver did not load");
  const reps = W.pdxRepsForMe();
  eq(reps.legislativeMapped, true, `${p.state}: not legislatively mapped`);
  eq(reps.districtsResolvable, false, `${p.state}: districtsResolvable went true — it still gates Utah's curated local offices`);
  const ss = levelOf(W, "statesenate"), sh = levelOf(W, "statehouse");
  eq(ss.district, sd, `${p.state}: the State Senate district did not reach the level`);
  eq(ss.pid, pid, `${p.state}: SD ${sd}'s member on file was not named`);
  eq(sh.district, hd, `${p.state}: the lower-chamber district did not reach the level`);
  if (p.state === "Kentucky") {
    // The full sitting Kentucky House roster is on file, so HD 43 names its member.
    eq(sh.pid, "robert_levertis_bell_ky", "Kentucky: HD 43's member from January 1, 2027 was not named");
    eq(W.CMP_DATA.robert_levertis_bell_ky.district, "HD 43", "Kentucky: robert_levertis_bell_ky's record does not name HD 43");
    eq(W.CMP_DATA.stevenson_ky.termEnd, "2026-12-31", "Kentucky: Pamela Stevenson's term ended December 31, 2026");
    eq(W.CMP_DATA.stevenson_ky.district, "HD 43", "Kentucky: stevenson_ky's record does not name HD 43");
  } else if (p.state === "Alabama") {
    // Since the Dec 2026 Alabama full-roster import every Alabama House seat is claimed.
    eq(sh.pid, "tashina_morris", `${p.state}: HD 77's member on file was not named`);
    eq(W.CMP_DATA.tashina_morris && W.CMP_DATA.tashina_morris.name, "TaShina Morris", "Alabama: fixture name drifted");
  } else eq(sh.pid, null, `${p.state}: a lower-chamber member was named for a seat no record claims`);
  ok(ss.mapped && sh.mapped, `${p.state}: a legislative level is not marked mapped`);
  const out = band(W);
  has(out, W.CMP_DATA[pid].name.replace(/'/g, "&#39;"), `${p.state}: the State Senate member is not on the card`);
  if (nm) eq(W.CMP_DATA[pid].name, nm, `${p.state}: fixture name drifted`);
  if (p.state === "Kentucky") has(out, W.CMP_DATA.robert_levertis_bell_ky.name, "Kentucky: the State House member is not on the card");
  else if (p.state === "Alabama") has(out, "TaShina Morris", `${p.state}: the State House member is not on the card`);
  else has(out, `${hl} — no member on file yet`, `${p.state}: the unclaimed lower-chamber seat does not say nobody is on file`);
  eq(sh.distLabel, "State House · " + hl, `${p.state}: the lower-chamber heading is not the seat's label`);
  lacks(out, "only maps state legislative districts in", `${p.state}: the reader is told their lines are not drawn`);
  ok(!EQUITY.test(out.replace(/<[^>]+>/g, " ")), `${p.state}: the card carries equity language`);
}
{
  // The Montgomery address's own SD 26, claimed by Kirk Hatcher since the Dec 2026 Alabama full-roster import.
  const W = boot(at(AL, "26", "77"));
  eq(levelOf(W, "statesenate").pid, "kirk_hatcher", "Alabama SD 26: the member on file was not named");
  has(band(W), "Kirk Hatcher", "Alabama SD 26: the State Senate member is not on the card");
}
// The 137 Alabama legislators added by the Dec 2026 full-roster import (the three already-profiled senators are listed below).
const AL_FULL_ROSTER = Object.entries(boot(at(KY, "1", "1")).CMP_DATA)
  .filter(([id, v]) => v && v.state === "Alabama" && /^(SD|HD) \d+$/.test(String(v.district || "")) &&
    /^Alabama State (Senator|Representative)$/.test(v.office || "") && !["bobby_singleton", "garlan_gudger", "steve_livingston"].includes(id))
  .map(([id]) => id);
eq(AL_FULL_ROSTER.length, 137, "roster: the Alabama full-roster import is not 137 new legislators");
{
  // Every seat in all six chambers.
  const W = boot(at(KY, "1", "1"));
  const CHAMBERS = [["Kentucky", 38, 100], ["Alabama", 35, 105], ["South Carolina", 46, 124]];
  const named = new Set();
  for (const [st, nSen, nLow] of CHAMBERS) {
    for (const [ch, max] of [["statesenate", nSen], ["statehouse", nLow]]) {
      for (let d = 1; d <= max; d++) {
        const pid = W._pdxStateLegSeat(st, ch, d);
        if (!pid) continue;
        named.add(pid);
        const rec = W.CMP_DATA[pid];
        ok(rec && String(rec.state).indexOf(st) === 0, `roster: ${pid} is not a ${st} record`);
        ok(rec && /\bstate\b|\bassembly/i.test(rec.office), `roster: ${pid}'s office (${rec && rec.office}) does not name a state chamber`);
        ok(rec && new RegExp("^(SD|HD|LD)?\\s*" + d + "$").test(String(rec.district || "").trim()), `roster: ${pid}'s record does not name ${ch} ${d}`);
        eq(W.pdxSeatClaim(pid, ch, d) === "mismatch", false, `roster: ${pid} seated in ${st} ${ch} ${d}, which its record contradicts`);
      }
    }
  }
  // January 1, 2027: [previous holder, winner], checked against the official
  // November 2026 election results. The October 2026 roster remains the source
  // for every other seat.
  const CHANGED_2027 = {
    "Kentucky|statesenate|6": ["tichenor_ky", "christian_furman_ky"],
    "Kentucky|statesenate|14": ["higdon_ky", "ben_mudd_ky"],
    "Kentucky|statesenate|36": ["adams_ky", "sarah_cole_mcintosh_ky"],
    "Kentucky|statehouse|13": ["johnson_ky", "d_j_johnson_ky"],
    "Kentucky|statehouse|14": ["scott_lewis_ky", "wes_pate_ky"],
    "Kentucky|statehouse|27": ["tate_ky", "joseph_redmon_ky"],
    "Kentucky|statehouse|28": ["bauman_ky", "almaria_baker_ky"],
    "Kentucky|statehouse|29": ["chris_lewis_ky", "cassie_blausey_ky"],
    "Kentucky|statehouse|30": ["grossberg_ky", "mitra_subedi_ky"],
    "Kentucky|statehouse|31": ["witten_ky", "tim_hall_ky"],
    "Kentucky|statehouse|33": ["jason_nemes_ky", "jennifer_hardin_ky"],
    "Kentucky|statehouse|39": ["lockett_ky", "ryan_stanford_ky"],
    "Kentucky|statehouse|43": ["stevenson_ky", "robert_levertis_bell_ky"],
    "Kentucky|statehouse|44": ["chesterburton_ky", "kenya_wade_ky"],
    "Kentucky|statehouse|48": ["fleming_ky", "suhas_kulkarni_ky"],
    "Kentucky|statehouse|52": ["upchurch_ky", "kevin_g_jones_ky"],
    "Kentucky|statehouse|63": ["banta_ky", "cole_cuzick_ky"],
    "Kentucky|statehouse|65": ["dietz_ky", "aaron_john_currin_ky"],
    "Kentucky|statehouse|70": ["william_lawrence_ky", "mike_fisher_ky"],
    "Kentucky|statehouse|73": ["dotson_ky", "daniel_konstantopoulos_ky"],
    "Kentucky|statehouse|74": ["hale_ky", "david_f_charles_ky"],
    "Kentucky|statehouse|91": ["wesley_ky", "darrell_billings_ky"],
    "Kentucky|statehouse|95": ["laferty_ky", "tanner_hesterberg_ky"],
  };
  for (const [key, [previous, winner]] of Object.entries(CHANGED_2027)) {
    const [st, ch, district] = key.split("|");
    eq(W._pdxStateLegSeat(st, ch, Number(district)), winner, "2027 holder: " + key);
    eq(W.CMP_DATA[winner]?.termStart, "2027-01-01", "2027 term start: " + winner);
    if (previous && W.CMP_DATA[previous]?.termEnd === "2026-12-31") ok(!named.has(previous), "2027: former member " + previous + " is still seated");
  }
  const former2027 = new Set(Object.values(CHANGED_2027).map(([previous]) => previous).filter(Boolean));
  const original2026 = [...AL_FULL_ROSTER, "adams_ky", "armstrong_ky", "aull_ky", "baker_ky", "banta_ky", "bauman_ky", "berg_ky", "bivens_ky", "blanton_ky", "bledsoe_ky", "bojanowski_ky", "boswell_ky", "bowling_ky", "brandon_smith_ky", "branscum_ky", "bratcher_ky", "bray_ky", "bridges_ky", "brown_ky", "burke_ky", "callaway_ky", "calloway_ky", "camuel_ky", "carpenter_ky", "carroll_ky", "chesterburton_ky", "chris_lewis_ky", "clemons_ky", "clines_ky", "decker_ky", "deneen_ky", "derek_lewis_ky", "dietz_ky", "doan_ky", "donworth_ky", "dossett_ky", "dotson_ky", "douglas_ky", "duvall_ky", "elkins_ky", "elliott_ky", "fister_ky", "flannery_ky", "fleming_ky", "freeland_ky", "frommeyer_ky", "fugate_ky", "gentry_ky", "gerald_neal", "gex_williams_ky", "girdler_ky", "givens_ky", "gooch_ky", "gordon_ky", "griffee_ky", "grossberg_ky", "grossl_ky", "hale_ky", "hampton_ky", "hancock_ky", "hart_ky", "heavrin_ky", "herron_ky", "higdon_ky", "hodgson_ky", "holloway_ky", "howell_ky", "huff_ky", "imes_ky", "jackson_ky", "jason_nemes_ky", "johnson_ky", "king_ky", "koch_ky", "kulkarni_ky", "laferty_ky", "lehman_ky", "lockett_ky", "maddox_ky", "madon_ky", "marzian_ky", "massaroni_ky", "max_wise", "mccool_ky", "mcdaniel_ky", "mcpherson_ky", "meade_ky", "michael_meredith_ky", "mike_nemes_ky", "mike_wilson_ky", "miles_ky", "mills_ky", "moore_ky", "moser_ky", "neighbors_ky", "nick_wilson_ky", "nunn_ky", "osborne_ky", "payne_ky", "petrie_ky", "pollock_ky", "proctor_ky", "rabourn_ky", "rawlings_ky", "raymer_ky", "reed_ky", "reggie_thomas_ky", "richardson_ky", "riley_ky", "roarx_ky", "roberts_ky", "rudy_ky", "scott_lewis_ky", "sharp_ky", "stalker_ky", "steve_meredith_ky", "stevenson_ky", "storm_ky", "tate_ky", "thompson_ky", "tichenor_ky", "tipton_ky", "tom_smith_ky", "truett_ky", "upchurch_ky", "wade_williams_ky", "walker_thomas_ky", "watkins_ky", "webb_ky", "wesley_ky", "west_ky", "wheeler_ky", "whitaker_ky", "white_ky", "william_lawrence_ky", "willner_ky", "witten_ky", "bobby_singleton", "garlan_gudger", "margie_bright_matthews", "shane_massey",
      "steve_livingston", "thomas_alexander"];
  const expected2027 = [...new Set([...original2026.filter((pid) => !former2027.has(pid)), ...Object.values(CHANGED_2027).map(([, winner]) => winner)])];
  eq(JSON.stringify([...named].sort()),
    JSON.stringify(expected2027.sort()),
    "roster: the members the lookup can name are not exactly the district-keyed state legislators on file");
  // Leaders whose records name no district, and U.S. House members whose titles
  // say "House", are never placed in a legislative seat.
  for (const p of ["murrell_smith", "robert_stivers", "comer", "guthrie", "rand_paul", "graham", "tim_scott"]) {
    ok(!named.has(p), `roster: ${p} was placed in a legislative seat`);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
section("4 · the twenty-three states already mapped are identical to HEAD's");
// ═════════════════════════════════════════════════════════════════════════════
{
  const headVhl = HEAD("voter-hub-location.js");
  const LOCS = [
    { state: "Utah", city: "Layton", county: "Davis County", district: "2", stateHouseDistrict: "16", stateSenateDistrict: "7", mapSelected: true },
    { state: "Utah", city: "Vernal", county: "Uintah County", district: "3", stateHouseDistrict: "68", stateSenateDistrict: "26", mapSelected: true },
    { state: "Utah", city: "Provo", county: "Utah County", district: "3" },
    { state: "Texas", city: "Houston", county: "Harris County", district: "7", stateSenateDistrict: "7", stateHouseDistrict: "95", mapSelected: true },
    { state: "Texas", city: "Plano", county: "Collin County", district: "3", stateSenateDistrict: "8", stateHouseDistrict: "66", mapSelected: true },
    { state: "Texas", city: "Fort Worth", county: "Tarrant County", district: "12", stateSenateDistrict: "10", stateHouseDistrict: "95", mapSelected: true },
    { state: "Texas", city: "Houston", county: "Harris County", district: "7" },
    { state: "California", city: "San Francisco", county: "San Francisco County", district: "11", stateSenateDistrict: "11", stateHouseDistrict: "17", mapSelected: true },
    { state: "California", city: "San Diego", county: "San Diego County", district: "50", stateSenateDistrict: "40", stateHouseDistrict: "76", mapSelected: true },
    { state: "Florida", city: "Aventura", county: "Miami-Dade County", district: "24", stateSenateDistrict: "37", stateHouseDistrict: "106", mapSelected: true },
    { state: "Florida", city: "Naples", county: "Collier County", district: "19", stateSenateDistrict: "28", stateHouseDistrict: "81", mapSelected: true },
    { state: "New York", city: "Astoria", county: "Queens County", district: "14", stateSenateDistrict: "12", stateHouseDistrict: "36", mapSelected: true },
    { state: "New York", city: "Lockport", county: "Niagara County", district: "24", stateSenateDistrict: "62", stateHouseDistrict: "144", mapSelected: true },
    { state: "Illinois", city: "Chicago", county: "Cook County", district: "7", stateSenateDistrict: "4", stateHouseDistrict: "6", mapSelected: true },
    { state: "Illinois", city: "Chicago", county: "Cook County", district: "7", stateSenateDistrict: "3", stateHouseDistrict: "6", mapSelected: true },
    { state: "Pennsylvania", city: "Philadelphia", county: "Philadelphia County", district: "3", stateSenateDistrict: "3", stateHouseDistrict: "182", mapSelected: true },
    { state: "Pennsylvania", city: "Gettysburg", county: "Adams County", district: "13", stateSenateDistrict: "33", stateHouseDistrict: "91", mapSelected: true },
    { state: "Ohio", city: "Columbus", county: "Franklin County", district: "15", stateSenateDistrict: "15", stateHouseDistrict: "1", mapSelected: true },
    { state: "Ohio", city: "Toledo", county: "Lucas County", district: "9", stateSenateDistrict: "2", stateHouseDistrict: "44", mapSelected: true },
    { state: "Georgia", city: "Atlanta", county: "Fulton County", district: "5", stateSenateDistrict: "36", stateHouseDistrict: "58", mapSelected: true },
    { state: "Georgia", city: "Augusta", county: "Richmond County", district: "12", stateSenateDistrict: "22", stateHouseDistrict: "126", mapSelected: true },
    { state: "Michigan", city: "Royal Oak", county: "Oakland County", district: "11", stateSenateDistrict: "8", stateHouseDistrict: "6", mapSelected: true },
    { state: "Michigan", city: "Detroit", county: "Wayne County", district: "13", stateSenateDistrict: "1", stateHouseDistrict: "9", mapSelected: true },
    { state: "North Carolina", city: "Raleigh", county: "Wake County", district: "2", stateSenateDistrict: "17", stateHouseDistrict: "38", mapSelected: true },
    { state: "North Carolina", city: "Raleigh", county: "Wake County", district: "2", stateSenateDistrict: "14", stateHouseDistrict: "38", mapSelected: true },
    { state: "Virginia", city: "Richmond", county: "Richmond city", district: "4", stateSenateDistrict: "14", stateHouseDistrict: "78", mapSelected: true },
    { state: "Virginia", city: "Woodbridge", county: "Prince William County", district: "7", stateSenateDistrict: "34", stateHouseDistrict: "23", mapSelected: true },
    { state: "Washington", city: "Seattle", county: "King County", district: "7", stateSenateDistrict: "43", stateHouseDistrict: "43", mapSelected: true },
    { state: "Arizona", city: "Phoenix", county: "Maricopa County", district: "3", stateSenateDistrict: "11", stateHouseDistrict: "11", mapSelected: true },
    { state: "Arizona", city: "Tucson", county: "Pima County", district: "7", stateSenateDistrict: "18", stateHouseDistrict: "18", mapSelected: true },
    { state: "New Jersey", city: "Newark", county: "Essex County", district: "10", stateSenateDistrict: "29", stateHouseDistrict: "29", mapSelected: true },
    { state: "Massachusetts", city: "Gloucester", county: "Essex County", district: "6", stateSenateDistrict: "21", stateHouseDistrict: "28", mapSelected: true },
    { state: "Massachusetts", city: "Newton", county: "Middlesex County", district: "4", stateSenateDistrict: "17", stateHouseDistrict: "69", mapSelected: true },
    { state: "Tennessee", city: "Nashville", county: "Davidson County", district: "7", stateSenateDistrict: "21", stateHouseDistrict: "51", mapSelected: true },
    { state: "Tennessee", city: "Memphis", county: "Shelby County", district: "9", stateSenateDistrict: "29", stateHouseDistrict: "90", mapSelected: true },
    { state: "Colorado", city: "Denver", county: "Denver County", district: "1", stateSenateDistrict: "31", stateHouseDistrict: "5", mapSelected: true },
    { state: "Colorado", city: "Alamosa", county: "Alamosa County", district: "3", stateSenateDistrict: "6", stateHouseDistrict: "62", mapSelected: true },
    { state: "Maryland", city: "Annapolis", county: "Anne Arundel County", district: "3", stateSenateDistrict: "30",
      stateHouseDistrict: String(RES.pdxLegDistrictKey("Maryland", "statehouse", "30A")), mapSelected: true },
    { state: "Maryland", city: "Hagerstown", county: "Washington County", district: "6", stateSenateDistrict: "39",
      stateHouseDistrict: String(RES.pdxLegDistrictKey("Maryland", "statehouse", "003")), mapSelected: true },
    { state: "Minnesota", city: "Minneapolis", county: "Hennepin County", district: "5", stateSenateDistrict: "59",
      stateHouseDistrict: String(RES.pdxLegDistrictKey("Minnesota", "statehouse", "59B")), mapSelected: true },
    { state: "Wisconsin", city: "Madison", county: "Dane County", district: "2", stateSenateDistrict: "26", stateHouseDistrict: "76", mapSelected: true },
    { state: "Wisconsin", city: "Madison", county: "Dane County", district: "2", stateSenateDistrict: "27", stateHouseDistrict: "79", mapSelected: true },
    { state: "Indiana", city: "Indianapolis", county: "Marion County", district: "7", stateSenateDistrict: "46", stateHouseDistrict: "97", mapSelected: true },
    { state: "Indiana", city: "Bloomington", county: "Monroe County", district: "9", stateSenateDistrict: "40", stateHouseDistrict: "61", mapSelected: true },
    { state: "Missouri", city: "Jefferson City", county: "Cole County", district: "3", stateSenateDistrict: "6", stateHouseDistrict: "60", mapSelected: true },
    { state: "Missouri", city: "Columbia", county: "Boone County", district: "3", stateSenateDistrict: "18", stateHouseDistrict: "44", mapSelected: true },
    { state: "District of Columbia", city: "Washington", county: "District of Columbia", district: "1", stateSenateDistrict: "17", stateHouseDistrict: "33" },
  ];
  must(headVhl, "no git baseline for voter-hub-location.js");
  const pick = (r) => JSON.stringify([r.legislativeMapped, r.districtsResolvable, r.levels.map((l) => [l.key, l.district, l.pid, l.mapped, l.distLabel, l.districtName || null])]);
  for (const loc of LOCS) {
    const now = boot(Object.assign({}, loc)).pdxRepsForMe();
    const was = boot(Object.assign({}, loc), { "voter-hub-location.js": headVhl }).pdxRepsForMe();
    eq(pick(now), pick(was), `${loc.state} ${loc.city}: the resolver's answer changed`);
  }
  const LOC = (st, sd) => LOCS.find((l) => l.state === st && l.stateSenateDistrict === sd);
  for (const [st, sd, pid] of [["Texas", "7", "bettencourt_tx"], ["California", "11", "wiener_ca"], ["Florida", "37", "pizzo_fl"],
                               ["New York", "12", "aber_kawas_ny" /* vacant in 2026; Aber Kawas from January 1, 2027 */], ["Illinois", "4", "kimberly_lightford"],
                               ["Pennsylvania", "33", "doug_mastriano"], ["Ohio", "2", "theresa_gavarone"],
                               ["Georgia", "22", "harold_jones_ga"], ["Michigan", "8", "polehanki_mi" /* Dayna Polehanki succeeded Mallory McMorrow on January 1, 2027 */], ["North Carolina", "17", "sydney_batch"],
                               ["Virginia", "34", "scott_surovell"], ["Washington", "43", "jamie_pedersen"], ["Arizona", "18", "priya_sundareshan"],
                               ["New Jersey", "29", "teresa_ruiz"], ["Massachusetts", "21", "bruce_tarr"], ["Tennessee", "29", "raumesh_akbari"],
                               ["Colorado", "6", "cleave_simpson"], ["Maryland", "39", "nancy_king"], ["Minnesota", "59", "bobby_joe_champion"],
                               ["Wisconsin", "27", "dianne_hesselbein"], ["Indiana", "40", "shelli_yoder"], ["Missouri", "18", "cindy_olaughlin"]]) {
    eq(levelOf(boot(LOC(st, sd)), "statesenate").pid, pid, `${st} SD ${sd} stopped naming its member`);
  }
  const O = boot(LOC("District of Columbia", "17"));
  eq(levelOf(O, "statehouse").mapped, false, "the District of Columbia's legislative seats claim to be mapped");
}

// ═════════════════════════════════════════════════════════════════════════════
section("5 · no equity language, and the shell moved");
// ═════════════════════════════════════════════════════════════════════════════
{
  const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/^\s*\/\/.*$/gm, " ");
  const head = HEAD("find.html") || "";
  const added = (now, was) => now.split("\n").filter((l) => was.indexOf(l) < 0).join("\n");
  for (const f of ["find.html", "voter-hub-location.js", "who-represents-me.js"]) {
    const was = HEAD(f) || "";
    ok(!EQUITY.test(strip(added(R(f), was))), `${f}: this pass added equity language`);
  }
  ok(head.length > 0, "no git baseline for find.html");
  const SW = R("sw.js");
  const v = Number((SW.match(/const CACHE_VERSION = 'v(\d+)';/) || [])[1]);
  const v0 = Number(((HEAD("sw.js") || "").match(/const CACHE_VERSION = 'v(\d+)';/) || [])[1]);
  if (head !== R("find.html")) ok(v >= v0, `sw: find.html changed and CACHE_VERSION moved from v${v0} to v${v}`);
  lacks(SW, "'/find.html',", "sw: find.html is runtime-cached under the v622 gateway-only precache, not on SHELL_ASSETS");
}

console.log("");
if (failures.length) {
  failures.forEach((f) => console.error(`  ✗ ${f}`));
  console.error(`\n✗ ky/al/sc legislative lines: ${failures.length} failed, ${passed} passed`);
  process.exit(1);
}
console.log(`✓ ky/al/sc legislative lines: ${passed} passed — three more states' lines, one state at a time, a member only where the roster claims the seat`);
