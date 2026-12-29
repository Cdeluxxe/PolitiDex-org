#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-state-legislative-lines-il-pa-oh.mjs — Illinois, Pennsylvania and Ohio
// ─────────────────────────────────────────────────────────────────────────────
// The TIGERweb legislative list that drew Texas, California, Florida and New
// York now also draws Illinois, Pennsylvania and Ohio: the same 2024 layers (5
// upper, 6 lower), the same one-state-by-FIPS query, loaded only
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
//      keyed state legislators on file. Illinois's "ZZZ" Lake Michigan polygon
//      is no district.
//   4. THE FIVE STATES ALREADY MAPPED ARE UNCHANGED against HEAD's resolver.
//   5. NO EQUITY LANGUAGE in anything this pass painted or changed.
//
//   node scripts/test-state-legislative-lines-il-pa-oh.mjs

import { R, HEAD, MAP, sq, driveFinder, boot, levelOf, band, tigerUrls, layerOf } from "./state-leg-harness.mjs";

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); return !!c; };
const eq = (a, b, m) => ok(a === b, `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const has = (h, n, m) => ok(String(h).indexOf(n) >= 0, `${m} — "${n}" missing`);
const lacks = (h, n, m) => ok(String(h).indexOf(n) < 0, `${m} — "${n}" present and must not be`);
const section = (t) => console.log(`\n   ── ${t}`);
const must = (c, m) => { if (!c) { console.error(`✗ il/pa/oh legislative lines: STALE HARNESS — ${m}`); process.exit(2); } };
const EQUITY = /\bequity\b|\bshareholders?\b|\bdividends?\b|\bcrowdfund/i;

// Real points, and the districts TIGERweb's 2024 layers give for them.
const PLACES = [
  { state: "Illinois", fips: "17", city: "Chicago", county: "Cook", lat: 41.8837, lng: -87.6324,
    name: "121 N LaSalle St, Chicago, IL 60602", sd: "003", hd: "006", cd: "07" },
  { state: "Pennsylvania", fips: "42", city: "Philadelphia", county: "Philadelphia", lat: 39.9526, lng: -75.1652,
    name: "1400 John F Kennedy Blvd, Philadelphia, PA 19107", sd: "001", hd: "182", cd: "03" },
  { state: "Ohio", fips: "39", city: "Columbus", county: "Franklin", lat: 39.9612, lng: -82.9988,
    name: "90 W Broad St, Columbus, OH 43215", sd: "015", hd: "001", cd: "15" },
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

{
  // A point in Lake Michigan: TIGERweb files the water under "ZZZ", in both
  // the drawn lines and the point answer. That is no district, never district 0.
  const LAKE = { lat: 41.90, lng: -87.50 };
  const zzz = (props) => [sq(LAKE.lng - 0.1, LAKE.lat - 0.1, LAKE.lng + 0.1, LAKE.lat + 0.1, props)];
  const F = await driveFinder({ state: "Illinois",
    hit: { lat: LAKE.lat, lng: LAKE.lng, name: "Lake Michigan", city: "", county: "Cook", state: "Illinois" },
    tiger: { 4: { features: zzz({ CD119: "07" }), point: { CD119: "07" } },
             5: { features: zzz({ SLDU: "ZZZ" }), point: { SLDU: "ZZZ" } },
             6: { features: zzz({ SLDL: "ZZZ" }), point: { SLDL: "ZZZ" } } } });
  await F.search("Lake Michigan");
  eq(F.chip("house"), "Not set", "lake: Illinois's ZZZ water polygon was read as a State House district");
  eq(F.chip("senate"), "Not set", "lake: Illinois's ZZZ water polygon was read as a State Senate district");
  ok(!/District 0\b/.test(F.chip("house") + F.chip("senate")), "lake: a water polygon became district 0");
}

// ═════════════════════════════════════════════════════════════════════════════
section("3 · the card names a member only where the roster claims the seat");
// ═════════════════════════════════════════════════════════════════════════════
const at = (p, sd, hd) => ({ state: p.state, city: p.city, county: p.county + " County", district: p.cd,
  stateSenateDistrict: sd, stateHouseDistrict: hd, mapSelected: true });
const [IL, PA, OH] = PLACES;
const NAMED = [
  // [place, senate district, lower district, expected senate pid, expected name, expected lower pid]
  [IL, "4", "6", "kimberly_lightford", "Kimberly Lightford", "harper_il"],
  [PA, "3", "182", "sharif_street", "Sharif Street", "waxman_pa"],
  [OH, "2", "1", "theresa_gavarone", "Theresa Gavarone", "jarrells_oh"],
];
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
  // Ohio SD 13 was vacant on the Ohio Senate's roster in 2026. Gayle Manning
  // holds it from January 1, 2027.
  const { execFileSync } = await import("node:child_process");
  const before = execFileSync("git", ["show", "d85efd9fd:cmp-data.js"], {
    cwd: new URL("..", import.meta.url), encoding: "utf8", maxBuffer: 1 << 28 });
  const P = boot(at(OH, "13", "1"), { "cmp-data.js": before });
  eq(levelOf(P, "statesenate").pid, null, "Ohio SD 13: a member was invented before 2027");
  has(band(P), "District 13 — no member on file yet", "Ohio SD 13: the row does not say nobody is on file before 2027");
  const W = boot(at(OH, "13", "1"));
  eq(levelOf(W, "statesenate").pid, "manning_oh", "Ohio SD 13: Gayle Manning is the 2027 senator");
  has(band(W), "Gayle Manning", "Ohio SD 13: the 2027 senator is not on the card");
  lacks(band(W), "District 13 — no member on file yet", "Ohio SD 13: the filled seat says nobody is on file");
}
{
  // Every seat in all six chambers.
  const W = boot(at(IL, "1", "1"));
  const CHAMBERS = [["Illinois", 59, 118], ["Pennsylvania", 50, 203], ["Ohio", 33, 99]];
  const named = new Set();
  for (const [st, nSen, nLow] of CHAMBERS) {
    for (const [ch, max] of [["statesenate", nSen], ["statehouse", nLow]]) {
      for (let d = 1; d <= max; d++) {
        const pid = W._pdxStateLegSeat(st, ch, d);
        if (!pid) continue;
        named.add(pid);
        const rec = W.CMP_DATA[pid];
        ok(rec && String(rec.state).indexOf(st) === 0, `roster: ${pid} is not a ${st} record`);
        // A candidate row that still holds a state seat (la_ford: U.S. House
        // Candidate (IL-7), sitting Illinois HD 8 Representative) names that seat
        // in heldOffice / heldDistrict; the seat walk reads those first.
        const seatOffice = rec && (rec.heldOffice || rec.office);
        const seatDistrict = rec && (rec.heldDistrict || rec.district);
        ok(rec && /\bstate\b|\bassembly/i.test(seatOffice), `roster: ${pid}'s office (${seatOffice}) does not name a state chamber`);
        ok(rec && new RegExp("^(SD|HD|District)?\\s*" + d + "$").test(String(seatDistrict || "").trim()), `roster: ${pid}'s record does not name ${ch} ${d}`);
        eq(W.pdxSeatClaim(pid, ch, d) === "mismatch", false, `roster: ${pid} seated in ${st} ${ch} ${d}, which its record contradicts`);
      }
    }
  }
  // Illinois's, Pennsylvania's and Ohio's sitting members are the official-roster
  // shells and the existing records (db/roster-state-legislators-ny-pa-il-2026-oct.json
  // and db/roster-state-legislators-oh-ga-nc-2026-oct.json).
  const onFile = ["db/roster-state-legislators-ny-pa-il-2026-oct.json", "db/roster-state-legislators-oh-ga-nc-2026-oct.json"]
    .flatMap((f) => { const REC = JSON.parse(R(f)); return [...REC.rows, ...REC.alreadyHeld, ...REC.districtSet]; })
    .filter((r) => ["Illinois", "Pennsylvania", "Ohio"].includes(r.state)).map((r) => r.pid);
  // January 1, 2027: [previous holder, winner], checked against the official
  // November 2026 election results. The October 2026 roster remains the source
  // for every other seat.
  const CHANGED_2027 = {
    "Ohio|statesenate|1": ["rob_mccolley", "craig_s_riedel_oh"],
    "Ohio|statesenate|3": ["reynolds_oh", "stacie_a_baker_oh"],
    "Ohio|statesenate|5": ["stephen_huffman_oh", "plummer_oh"],
    "Ohio|statesenate|7": ["wilson_oh", "zac_haines_oh"],
    "Ohio|statesenate|13": [null, "manning_oh"],
    "Ohio|statesenate|15": ["hearcel_craig_oh", "humphrey_oh"],
    "Ohio|statesenate|19": ["brenner_oh", "ryan_rivers_oh"],
    "Ohio|statesenate|23": ["nickie_antonio", "sweeney_oh"],
    "Ohio|statesenate|27": ["roegner_oh", "mike_roberto_oh"],
    "Ohio|statehouse|2": ["humphrey_oh", "charity_martin_king_oh"],
    "Ohio|statehouse|7": ["russo_oh", "ukeme_awakessien_jeter_oh"],
    "Ohio|statehouse|16": ["sweeney_oh", "scott_dimauro_oh"],
    "Ohio|statehouse|17": ["dovilla_oh", "megan_coy"],
    "Ohio|statehouse|18": ["brent_oh", "davida_russell_oh"],
    "Ohio|statehouse|19": ["robinson_oh", "nicole_sigurdson_oh"],
    "Ohio|statehouse|20": ["upchurch_oh", "eugene_miller_oh"],
    "Ohio|statehouse|29": ["abrams_oh", "jonathan_r_bradner_oh"],
    "Ohio|statehouse|31": ["roemer_oh", "j_noah_spinner_oh"],
    "Ohio|statehouse|35": ["demetriou_oh", "samantha_salamon_oh"],
    "Ohio|statehouse|36": ["andrea_white_oh", "rose_lounsbury"],
    "Ohio|statehouse|37": ["young_oh", "tom_herner_oh"],
    "Ohio|statehouse|39": ["plummer_oh", "daquan_neal_oh"],
    "Ohio|statehouse|44": ["williams_oh", "david_j_fournier_oh"],
    "Ohio|statehouse|48": ["oelslager_oh", "christina_m_hagan_oh"],
    "Ohio|statehouse|49": ["jim_thomas_oh", "krista_l_allison_oh"],
    "Ohio|statehouse|52": ["manning_oh", "mike_baker_oh"],
    "Ohio|statehouse|53": ["joseph_miller_oh", "matt_lundy_oh"],
    "Ohio|statehouse|57": ["callender_oh", "jesse_styles_oh"],
    "Ohio|statehouse|58": ["mcnally_oh", "john_a_boccieri_oh"],
    "Ohio|statehouse|60": ["lorenz_oh", "shelby_kimball"],
    "Ohio|statehouse|61": ["lear_oh", "shawn_stevens_oh"],
    "Ohio|statehouse|75": ["ghanbari_oh", "richard_j_rettig_oh"],
    "Ohio|statehouse|81": ["hoops_oh", "patti_rockey_oh"],
    "Ohio|statehouse|86": ["richardson_oh", "ben_weber_oh"],
    "Ohio|statehouse|87": ["mcclain_oh", "jeffrey_a_mcclain_oh"],
    "Ohio|statehouse|89": [null, "caleb_stidham_oh"],
    "Ohio|statehouse|92": [null, "mark_johnson_oh"],
  };
  for (const [key, [previous, winner]] of Object.entries(CHANGED_2027)) {
    const [st, ch, district] = key.split("|");
    eq(W._pdxStateLegSeat(st, ch, Number(district)), winner, "2027 holder: " + key);
    eq(W.CMP_DATA[winner]?.termStart, "2027-01-01", "2027 term start: " + winner);
    if (previous && W.CMP_DATA[previous]?.termEnd === "2026-12-31") ok(!named.has(previous), "2027: former member " + previous + " is still seated");
  }
  const former2027 = new Set(Object.values(CHANGED_2027).map(([previous]) => previous).filter(Boolean));
  const expected2027 = [...new Set([...onFile.filter((pid) => !former2027.has(pid)), ...Object.values(CHANGED_2027).map(([, winner]) => winner)])];
  eq(JSON.stringify([...named].sort()),
    JSON.stringify(expected2027.sort()),
    "roster: the members the lookup can name are not exactly the district-keyed state legislators on file");
  // Leaders whose records name no district, and U.S. House members whose titles
  // say "House", are never placed in a legislative seat.
  for (const p of ["jim_jordan", "mike_bost", "glenn_thompson"]) {
    ok(!named.has(p), `roster: ${p} was placed in a legislative seat`);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
section("4 · the five states already mapped are identical to HEAD's");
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
    { state: "District of Columbia", city: "Washington", county: "District of Columbia", district: "1", stateSenateDistrict: "17", stateHouseDistrict: "33" },
  ];
  must(headVhl, "no git baseline for voter-hub-location.js");
  const pick = (r) => JSON.stringify([r.legislativeMapped, r.districtsResolvable, r.levels.map((l) => [l.key, l.district, l.pid, l.mapped])]);
  for (const loc of LOCS) {
    const now = boot(Object.assign({}, loc)).pdxRepsForMe();
    const was = boot(Object.assign({}, loc), { "voter-hub-location.js": headVhl }).pdxRepsForMe();
    eq(pick(now), pick(was), `${loc.state} ${loc.city}: the resolver's answer changed`);
  }
  const W = boot(LOCS[3]);
  eq(levelOf(W, "statesenate").pid, "bettencourt_tx", "Texas SD 7 stopped naming its member");
  eq(levelOf(boot(LOCS[7]), "statesenate").pid, "wiener_ca", "California SD 11 stopped naming its member");
  eq(levelOf(boot(LOCS[11]), "statesenate").pid, "aber_kawas_ny", "New York SD 12 (vacant in 2026) did not name Aber Kawas from January 1, 2027");
  const O = boot(LOCS[13]);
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
  console.error(`\n✗ il/pa/oh legislative lines: ${failures.length} failed, ${passed} passed`);
  process.exit(1);
}
console.log(`✓ il/pa/oh legislative lines: ${passed} passed — three more states' lines, one state at a time, a member only where the roster claims the seat`);
