#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-state-legislative-lines-ga-mi-nc.mjs — Georgia, Michigan, North Carolina
// ─────────────────────────────────────────────────────────────────────────────
// The TIGERweb legislative list that drew Texas, California, Florida, New York,
// Illinois, Pennsylvania and Ohio now also draws Georgia, Michigan and North
// Carolina: the same 2024 layers (5 upper, 6 lower) — in Michigan, the Senate
// map the sitting senators were elected on rather than the court-ordered 2026
// remap — the same one-state-by-FIPS query, loaded only
// after a geocode has named the state. The resolver names a sitting member
// only from an in-office roster record whose office names a STATE chamber and
// whose own district field names that exact number.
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
//   4. THE EIGHT STATES ALREADY MAPPED ARE UNCHANGED against HEAD's resolver.
//   5. NO EQUITY LANGUAGE in anything this pass painted or changed.
//
//   node scripts/test-state-legislative-lines-ga-mi-nc.mjs

// boot() is the roster without the whole-state passes' shells (see
// state-leg-harness.mjs): this suite pins the lines and the empty-seat rule;
// test-ms-vt-mi-tn-deepen.mjs pins the members now on file.
import { R, HEAD, MAP, sq, driveFinder, bootWithoutWholeStateShells as boot, boot as fullBoot, levelOf, band, tigerUrls, layerOf } from "./state-leg-harness.mjs";

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); return !!c; };
const eq = (a, b, m) => ok(a === b, `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const has = (h, n, m) => ok(String(h).indexOf(n) >= 0, `${m} — "${n}" missing`);
const lacks = (h, n, m) => ok(String(h).indexOf(n) < 0, `${m} — "${n}" present and must not be`);
const section = (t) => console.log(`\n   ── ${t}`);
const must = (c, m) => { if (!c) { console.error(`✗ ga/mi/nc legislative lines: STALE HARNESS — ${m}`); process.exit(2); } };
const EQUITY = /\bequity\b|\bshareholders?\b|\bdividends?\b|\bcrowdfund/i;

// Real points, and the districts TIGERweb's 2024 layers give for them.
const PLACES = [
  { state: "Georgia", fips: "13", city: "Atlanta", county: "Fulton", lat: 33.7490, lng: -84.3880,
    name: "55 Trinity Ave SW, Atlanta, GA 30303", sd: "036", hd: "058", cd: "05" },
  { state: "Michigan", fips: "26", city: "Detroit", county: "Wayne", lat: 42.3314, lng: -83.0458,
    name: "2 Woodward Ave, Detroit, MI 48226", sd: "001", hd: "009", cd: "13" },
  { state: "North Carolina", fips: "37", city: "Raleigh", county: "Wake", lat: 35.7796, lng: -78.6382,
    name: "222 W Hargett St, Raleigh, NC 27601", sd: "014", hd: "038", cd: "02" },
];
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
                  stateHouseDistrict: n(p.hd), stateSenateDistrict: n(p.sd), mapSelected: true };
  const F = await driveFinder({ state: p.state, hit: p, tiger: tigerFor(p), saved });
  F.win.openDistrictMapModal();
  await F.pump();
  eq(F.wire.length, 0, `${p.state}: the finder fetched something on open`);
  eq(F.geojsonLayers.length, 0, `${p.state}: a district layer was built on open`);
  eq(F.chip("house"), "District " + n(p.hd), `${p.state}: the saved lower-chamber district is not seeded`);
  eq(F.chip("senate"), "District " + n(p.sd), `${p.state}: the saved State Senate district is not seeded`);
}

// ═════════════════════════════════════════════════════════════════════════════
section("2 · an address in each state resolves State House and State Senate");
// ═════════════════════════════════════════════════════════════════════════════
for (const p of PLACES) {
  const F = await driveFinder({ state: p.state, hit: { lat: p.lat, lng: p.lng, name: p.name, city: p.city, county: p.county, state: p.state }, tiger: tigerFor(p) });
  eq(F.wire.length, 0, `${p.state}: something was fetched before the search`);
  await F.search(p.name);
  eq(F.chip("house"), "District " + n(p.hd), `${p.state}: the lower-chamber district did not resolve`);
  eq(F.chip("senate"), "District " + n(p.sd), `${p.state}: the State Senate district did not resolve`);
  eq(F.chip("congress"), "District " + n(p.cd), `${p.state}: the U.S. House district stopped resolving`);
  has(F.els["pdx-map-missing"].textContent, "All three districts set", `${p.state}: the bar does not call the answer complete`);
  const loc = F.win._currentVoterLocation;
  eq(loc.state, p.state, `${p.state}: the record is not stamped with the state`);
  eq(loc.stateHouseDistrict, n(p.hd), `${p.state}: the lower-chamber number did not reach the record`);
  eq(loc.stateSenateDistrict, n(p.sd), `${p.state}: the State Senate number did not reach the record`);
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
const [GA, MI, NC] = PLACES;
const NAMED = [
  // [place, senate district, lower district, expected senate pid, expected name, expected lower pid]
  [GA, "22", "58", "harold_jones_ga", null, "park_cannon_ga"],
  [MI, "8", "9", "polehanki_mi", "Dayna Polehanki", null], // HD 9 winner is removed with the four-state pass; full roster checked below
  [NC, "17", "38", "sydney_batch", "Sydney Batch", "abe_jones_nc"],
];
{
  const W = fullBoot(at(MI, "8", "9"));
  eq(levelOf(W, "statehouse").pid, "willie_burton", "Michigan HD 9: the full roster names Willie Burton from January 1, 2027");
  has(band(W), "Willie Burton", "Michigan HD 9: Willie Burton is not on the full roster's card");
}
for (const [p, sd, hd, pid, nm, lpid] of NAMED) {
  const W = boot(at(p, sd, hd));
  must(typeof W._pdxStateLegSeat === "function", "the resolver did not load");
  const reps = W.pdxRepsForMe();
  eq(reps.legislativeMapped, true, `${p.state}: not legislatively mapped`);
  eq(reps.districtsResolvable, false, `${p.state}: districtsResolvable went true — it still gates Utah's curated local offices`);
  const ss = levelOf(W, "statesenate"), sh = levelOf(W, "statehouse");
  eq(ss.district, sd, `${p.state}: the State Senate district did not reach the level`);
  eq(ss.pid, pid, `${p.state}: SD ${sd}'s member on file was not named`);
  eq(sh.district, hd, `${p.state}: the lower-chamber district did not reach the level`);
  eq(sh.pid, lpid, lpid ? `${p.state}: the lower-chamber member on file was not named` : `${p.state}: a lower-chamber member was named for a seat no record claims`);
  ok(ss.mapped && sh.mapped, `${p.state}: a legislative level is not marked mapped`);
  const out = band(W);
  has(out, W.CMP_DATA[pid].name, `${p.state}: the State Senate member is not on the card`);
  if (nm) eq(W.CMP_DATA[pid].name, nm, `${p.state}: fixture name drifted`);
  if (lpid) has(out, W.CMP_DATA[lpid].name, `${p.state}: the lower-chamber member is not on the card`);
  else has(out, `District ${hd} — no member on file yet`, `${p.state}: the unclaimed lower-chamber seat does not say nobody is on file`);
  lacks(out, "only maps state legislative districts in", `${p.state}: the reader is told their lines are not drawn`);
  ok(!EQUITY.test(out.replace(/<[^>]+>/g, " ")), `${p.state}: the card carries equity language`);
}
{
  // A seat nobody claims: Georgia HD 108, whose member is on file only as a 2026
  // candidate row (db/roster-state-legislators-oh-ga-nc-2026-oct.json).
  const W = boot(at(GA, "36", "108"));
  eq(levelOf(W, "statehouse").pid, null, "Georgia HD 108: a member was invented");
  has(band(W), "District 108 — no member on file yet", "Georgia HD 108: the row does not say nobody is on file");
}
{
  // Every seat in all six chambers.
  const W = boot(at(GA, "1", "1"));
  const CHAMBERS = [["Georgia", 56, 180], ["Michigan", 38, 110], ["North Carolina", 50, 120]];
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
        ok(rec && new RegExp("^(SD|HD)?\\s*" + d + "$").test(String(rec.district || "").trim()), `roster: ${pid}'s record does not name ${ch} ${d}`);
        eq(W.pdxSeatClaim(pid, ch, d) === "mismatch", false, `roster: ${pid} seated in ${st} ${ch} ${d}, which its record contradicts`);
      }
    }
  }
  // Georgia's, Michigan's and North Carolina's sitting members are the official-
  // roster shells and the existing records (db/roster-state-legislators-oh-ga-nc-2026-oct.json
  // and db/roster-state-legislators-mi-nj-va-2026-oct.json).
  const onFile = ["db/roster-state-legislators-oh-ga-nc-2026-oct.json", "db/roster-state-legislators-mi-nj-va-2026-oct.json"]
    .flatMap((f) => { const REC = JSON.parse(R(f)); return [...REC.rows, ...REC.alreadyHeld, ...REC.districtSet]; })
    .filter((r) => ["Georgia", "Michigan", "North Carolina"].includes(r.state)).map((r) => r.pid);
  // January 1, 2027: [previous holder, winner], checked against the official
  // November 2026 election results. The October 2026 roster remains the source
  // for every other seat.
  const CHANGED_2027 = {
    "Michigan|statesenate|1": ["geiss_mi", "justin_onwenu"],
    "Michigan|statesenate|2": ["santana_mi", "abbas_alawieh"],
    "Michigan|statesenate|3": ["chang_mi", "john_conyers"],
    "Michigan|statesenate|5": ["polehanki_mi", "koleszar_mi"],
    "Michigan|statesenate|7": ["jeremy_moss", "hoskins_mi"],
    "Michigan|statesenate|8": ["mallory_mcmorrow", "polehanki_mi"],
    "Michigan|statesenate|9": ["webber_mi", "theresa_brooks"],
    "Michigan|statesenate|10": ["wojno_mi", "price_mi"],
    "Michigan|statesenate|13": ["bayer_mi", "sean_carlson"],
    "Michigan|statesenate|15": ["irwin_mi", "felicia_brabec"],
    "Michigan|statesenate|19": ["sean_mccann", "rogers_mi"],
    "Michigan|statesenate|20": ["aric_nesbitt", "chris_moraitis"],
    "Michigan|statesenate|22": ["theis_mi", "mike_murphy"],
    "Michigan|statesenate|23": ["runestad_mi", "steele_mi"],
    "Michigan|statesenate|24": ["johnson_mi", "wozniak_mi"],
    "Michigan|statesenate|25": ["lauwers_mi", "andrew_beeler"],
    "Michigan|statesenate|26": ["daley_mi", "bierlein_mi"],
    "Michigan|statesenate|28": ["singh_mi", "rashida_harrison"],
    "Michigan|statesenate|29": ["winnie_brinks", "abbie_groff_blaszak"],
    "Michigan|statesenate|30": ["huizenga_mi", "glanville_mi"],
    "Michigan|statesenate|31": ["victory_mi", "john_wetzel"],
    "Michigan|statesenate|32": ["bumstead_mi", "rebecca_amidon"],
    "Michigan|statesenate|33": ["rick_outman_mi", "johnsen_mi"],
    "Michigan|statesenate|38": ["mcbroom_mi", "prestin_mi"],
    "Michigan|statehouse|2": ["liberati_mi", "joanna_whaley"],
    "Michigan|statehouse|4": ["whitsett_mi", "regina_ross"],
    "Michigan|statehouse|5": ["weiss_mi", "candace_calloway"],
    "Michigan|statehouse|6": ["price_mi", "melanie_macey"],
    "Michigan|statehouse|8": ["scott_mi", "chris_gilmer_hill"],
    "Michigan|statehouse|9": ["tate_mi", "willie_burton"],
    "Michigan|statehouse|11": ["donavan_mckinney", "kimberly_fisher"],
    "Michigan|statehouse|15": ["byrnes_mi", "jalal_abdallah"],
    "Michigan|statehouse|18": ["hoskins_mi", "kelly_garrett"],
    "Michigan|statehouse|22": ["koleszar_mi", "lisa_mcintyre"],
    "Michigan|statehouse|27": ["linting_mi", "jaime_churches"],
    "Michigan|statehouse|28": ["thompson_mi", "sherry_berecz"],
    "Michigan|statehouse|31": ["miller_mi", "shannon_wayne"],
    "Michigan|statehouse|41": ["rogers_mi", "jen_strebs"],
    "Michigan|statehouse|44": ["frisbie_mi", "jim_haadsma"],
    "Michigan|statehouse|46": ["schmaltz_mi", "jan_maino"],
    "Michigan|statehouse|54": ["steele_mi", "sarah_pounds"],
    "Michigan|statehouse|55": ["tisdel_mi", "alex_hawkins"],
    "Michigan|statehouse|57": ["kuhn_mi", "tom_turner"],
    "Michigan|statehouse|58": ["robinson_mi", "katrina_manetta"],
    "Michigan|statehouse|59": ["wozniak_mi", "sylvia_grot"],
    "Michigan|statehouse|63": ["jay_deboyer", "pamela_hornberger"],
    "Michigan|statehouse|68": ["martin_mi", "matt_schlinker"],
    "Michigan|statehouse|74": ["hope_mi", "harold_pope"],
    "Michigan|statehouse|78": ["johnsen_mi", "brandon_strong"],
    "Michigan|statehouse|80": ["skaggs_mi", "lily_cheng_schulting"],
    "Michigan|statehouse|84": ["glanville_mi", "khristian_silvis"],
    "Michigan|statehouse|86": ["deboer_mi", "joseph_mcclusky"],
    "Michigan|statehouse|89": ["meerman_mi", "joe_moss"],
    "Michigan|statehouse|90": ["posthumus_mi", "lynn_afendoulis"],
    "Michigan|statehouse|97": ["bierlein_mi", "briar_bearss"],
    "Michigan|statehouse|101": ["fox_mi", "jaxon_deur"],
    "Michigan|statehouse|108": ["prestin_mi", "larry_johnson"],
    "Michigan|statehouse|109": ["bohnak_mi", "anna_rink"],
    "North Carolina|statesenate|4": ["newton_nc", "jessica_jess_rivera_nc"],
    "North Carolina|statesenate|7": ["michael_lee_nc", "jessica_bichler"],
    "North Carolina|statesenate|11": ["barnes_nc", "james_d_gailliard_nc"],
    "North Carolina|statesenate|26": ["phil_berger", "sam_page_nc"],
    "North Carolina|statesenate|34": ["measmer_nc", "april_cook_nc"],
    "North Carolina|statehouse|5": ["ward_nc", "sam_davis_nc"],
    "North Carolina|statehouse|7": ["winslow_nc", "mark_speed_nc"],
    "North Carolina|statehouse|9": ["reeder_nc", "claire_kempner_nc"],
    "North Carolina|statehouse|20": ["davis_nc", "tim_merrick_nc"],
    "North Carolina|statehouse|22": ["brisson_nc", "wellie_jackson_nc"],
    "North Carolina|statehouse|23": ["willingham_nc", "patricia_smith_nc"],
    "North Carolina|statehouse|25": ["chesser_nc", "lorenza_wilkins"],
    "North Carolina|statehouse|26": ["white_nc", "lbertrice_solomon_nc"],
    "North Carolina|statehouse|35": ["schietzelt_nc", "evonne_s_hopkins_nc"],
    "North Carolina|statehouse|37": ["pare_nc", "winn_decker"],
    "North Carolina|statehouse|43": ["wheatley_nc", "janene_ackles_nc"],
    "North Carolina|statehouse|51": ["sauls_nc", "april_montgomery_nc"],
    "North Carolina|statehouse|55": ["brody_nc", "clancy_baucom_nc"],
    "North Carolina|statehouse|59": ["branson_nc", "elma_hairston_nc"],
    "North Carolina|statehouse|63": ["ross_nc", "ian_baltutis_nc"],
    "North Carolina|statehouse|64": ["riddell_nc", "levon_barnes_nc"],
    "North Carolina|statehouse|65": ["pyrtle_nc", "seth_woodall_nc"],
    "North Carolina|statehouse|73": ["almond_nc", "thomas_j_monks_nc"],
    "North Carolina|statehouse|74": ["zenger_nc", "amy_taylor_north_nc"],
    "North Carolina|statehouse|75": ["lambeth_nc", "jen_wiles_nc"],
    "North Carolina|statehouse|76": ["warren_nc", "greg_edds_nc"],
    "North Carolina|statehouse|79": ["kidwell_nc", "darren_armstrong_nc"],
    "North Carolina|statehouse|82": ["echevarria_nc", "chris_bishopp_nc"],
    "North Carolina|statehouse|93": ["pickett_nc", "charlie_wallin_nc"],
    "North Carolina|statehouse|99": ["majeed_nc", "veleria_m_levy_nc"],
    "North Carolina|statehouse|105": ["cotham_nc", "ken_mccool"],
    "North Carolina|statehouse|106": ["cunningham_nc", "rodney_sadler_nc"],
    "North Carolina|statehouse|109": ["loftis_nc", "mark_d_carver_nc"],
    "North Carolina|statehouse|110": ["hastings_nc", "caroline_eason_nc"],
    "North Carolina|statehouse|113": [null, "jake_johnson_nc"],
    "North Carolina|statehouse|117": [null, "lynne_russo_nc"],
    "North Carolina|statehouse|118": ["pless_nc", "james_m_jimmy_rogers_nc"],
    "North Carolina|statehouse|119": ["ferguson_nc", "mark_burrows_nc"],
  };
  // These 2027 winners originated as candidates in the Michigan, Mississippi,
  // Vermont and Tennessee pass, which this suite deliberately removes. Check
  // every winner on the full roster, and pin exactly which ones that removal takes out.
  const EXCLUDED_2027 = new Set([
      "justin_onwenu",
      "abbas_alawieh",
      "john_conyers",
      "theresa_brooks",
      "sean_carlson",
      "felicia_brabec",
      "chris_moraitis",
      "mike_murphy",
      "andrew_beeler",
      "rashida_harrison",
      "abbie_groff_blaszak",
      "john_wetzel",
      "rebecca_amidon",
      "joanna_whaley",
      "regina_ross",
      "candace_calloway",
      "melanie_macey",
      "chris_gilmer_hill",
      "willie_burton",
      "kimberly_fisher",
      "jalal_abdallah",
      "kelly_garrett",
      "lisa_mcintyre",
      "jaime_churches",
      "sherry_berecz",
      "shannon_wayne",
      "jen_strebs",
      "jim_haadsma",
      "jan_maino",
      "sarah_pounds",
      "alex_hawkins",
      "tom_turner",
      "katrina_manetta",
      "sylvia_grot",
      "pamela_hornberger",
      "matt_schlinker",
      "harold_pope",
      "brandon_strong",
      "lily_cheng_schulting",
      "khristian_silvis",
      "joseph_mcclusky",
      "joe_moss",
      "lynn_afendoulis",
      "briar_bearss",
      "jaxon_deur",
      "larry_johnson",
      "anna_rink"
  ]);
  const FULL = fullBoot(at(GA, "1", "1"));
  for (const [key, [previous, winner]] of Object.entries(CHANGED_2027)) {
    const [st, ch, district] = key.split("|");
    eq(FULL._pdxStateLegSeat(st, ch, Number(district)), winner, "2027 full-roster holder: " + key);
    eq(FULL.CMP_DATA[winner]?.termStart, "2027-01-01", "2027 term start: " + winner);
    if (EXCLUDED_2027.has(winner)) {
      ok(!W.CMP_DATA[winner], "2027: " + winner + " should be removed with the four-state pass");
      eq(W._pdxStateLegSeat(st, ch, Number(district)) || null, null, "2027 reduced roster: " + key);
    } else {
      eq(W._pdxStateLegSeat(st, ch, Number(district)), winner, "2027 holder: " + key);
    }
    if (previous && W.CMP_DATA[previous]?.termEnd === "2026-12-31") ok(!named.has(previous), "2027: former member " + previous + " is still seated");
  }
  const former2027 = new Set(Object.values(CHANGED_2027).map(([previous]) => previous).filter(Boolean));
  const expected2027 = [...new Set([...onFile.filter((pid) => !former2027.has(pid)), ...Object.entries(CHANGED_2027).filter(([key, pair]) => !EXCLUDED_2027.has(pair[1])).map(([, [, winner]]) => winner)])];
  eq(JSON.stringify([...named].sort()),
    JSON.stringify(expected2027.sort()),
    "roster: the members the lookup can name are not exactly the district-keyed state legislators on file");
  // Leaders whose records name no district, and U.S. House members whose titles
  // say "House", are never placed in a legislative seat.
  for (const p of ["mcclain", "walberg", "foxx", "peters"]) {
    ok(!named.has(p), `roster: ${p} was placed in a legislative seat`);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
section("4 · the eight states already mapped are identical to HEAD's");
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
    { state: "District of Columbia", city: "Washington", county: "District of Columbia", district: "1", stateSenateDistrict: "17", stateHouseDistrict: "33" },
  ];
  must(headVhl, "no git baseline for voter-hub-location.js");
  const pick = (r) => JSON.stringify([r.legislativeMapped, r.districtsResolvable, r.levels.map((l) => [l.key, l.district, l.pid, l.mapped])]);
  for (const loc of LOCS) {
    const now = boot(Object.assign({}, loc)).pdxRepsForMe();
    const was = boot(Object.assign({}, loc), { "voter-hub-location.js": headVhl }).pdxRepsForMe();
    eq(pick(now), pick(was), `${loc.state} ${loc.city}: the resolver's answer changed`);
  }
  const LOC = (st, sd) => LOCS.find((l) => l.state === st && l.stateSenateDistrict === sd);
  for (const [st, sd, pid] of [["Texas", "7", "bettencourt_tx"], ["California", "11", "wiener_ca"], ["Florida", "37", "pizzo_fl"],
                               ["New York", "12", "aber_kawas_ny" /* vacant in 2026; Aber Kawas from January 1, 2027 */], ["Illinois", "4", "kimberly_lightford"],
                               ["Pennsylvania", "33", "doug_mastriano"], ["Ohio", "2", "theresa_gavarone"]]) {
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
  console.error(`\n✗ ga/mi/nc legislative lines: ${failures.length} failed, ${passed} passed`);
  process.exit(1);
}
console.log(`✓ ga/mi/nc legislative lines: ${passed} passed — three more states' lines, one state at a time, a member only where the roster claims the seat`);
