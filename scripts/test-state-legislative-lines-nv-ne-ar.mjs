#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-state-legislative-lines-nv-ne-ar.mjs — Nevada, Nebraska, Arkansas
// ─────────────────────────────────────────────────────────────────────────────
// The TIGERweb legislative list now also draws Nevada, Nebraska and Arkansas:
// the same 2024 layers (5 upper, 6 lower), the same one-state-by-FIPS query,
// loaded only after a geocode has named the state. NEBRASKA'S LEGISLATURE HAS
// ONE CHAMBER (49 senators): TIGERweb holds no lower-chamber districts for it,
// so its State House seat is left off entirely — no chip, no toggle, no layer
// request, no saved number, no card row — and its card counts five seats.
//
// What it pins:
//
//   1. THE FINDER OPENS EMPTY in each state, even on a saved record.
//   2. AN ADDRESS IN EACH STATE RESOLVES BOTH CHAMBERS from that state's lines,
//      and every TIGERweb request names that state's FIPS and no other.
//   3. THE CARD NAMES A MEMBER where the roster claims the seat (Nevada's two
//      senators) and reads "District N — no member on file yet" where it does
//      not. Nebraska has no State House row and counts five seats.
//   4. THE TWENTY-NINE STATES ALREADY MAPPED ARE UNCHANGED against HEAD's resolver,
//      and a named senator in each TIGERweb state is still named.
//   5. NO EQUITY LANGUAGE in anything this pass painted or changed.
//
//   node scripts/test-state-legislative-lines-nv-ne-ar.mjs

import { R, HEAD, MAP, sq, driveFinder, bootWithoutWholeStateShells as boot, levelOf, band, tigerUrls, layerOf } from "./state-leg-harness.mjs";
// boot() is the roster without the whole-state passes' shells (see state-leg-harness.mjs):
// this suite pins the lines and the empty-seat rule; test-six-state-deepen.mjs and
// test-four-state-deepen.mjs pin the members now on file.
import vm from "node:vm";

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); return !!c; };
const eq = (a, b, m) => ok(a === b, `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const has = (h, n, m) => ok(String(h).indexOf(n) >= 0, `${m} — "${n}" missing`);
const lacks = (h, n, m) => ok(String(h).indexOf(n) < 0, `${m} — "${n}" present and must not be`);
const section = (t) => console.log(`\n   ── ${t}`);
const must = (c, m) => { if (!c) { console.error(`✗ nv/ne/ar legislative lines: STALE HARNESS — ${m}`); process.exit(2); } };
const EQUITY = /\bequity\b|\bshareholders?\b|\bdividends?\b|\bcrowdfund/i;

// The finder's page carries voter-hub-location.js, which owns the seat-label
// tables; the finder harness does not, so it is handed the real ones.
const RES = boot({ state: "Nevada" });
must(typeof RES.pdxLegDistrictKey === "function", "the resolver's lettered tables did not load");
const withNames = (F) => {
  for (const k of ["pdxLegDistrictName", "pdxLegDistrictsNamed", "pdxLegChamberNamed", "pdxLegDistrictKey"]) F.win[k] = RES[k];
  return F;
};
const KEY = (st, ch, code) => String(RES.pdxLegDistrictKey(st, ch, code));
// Real points, and what TIGERweb's 2024 layers give for them. `sk`/`hk` are the
// record keys; `sChip`/`hChip` are what the finder's chips must read.
const PLACES = [
  { state: "Nevada", fips: "32", city: "Las Vegas", county: "Clark", lat: 36.1699, lng: -115.1398,
    name: "495 S Main St, Las Vegas, NV 89101", sd: "002", hd: "011", cd: "01", sChip: "District 2", hChip: "District 11" },
  // One chamber: no lower district at all.
  { state: "Nebraska", fips: "31", city: "Lincoln", county: "Lancaster", lat: 40.8081, lng: -96.6997,
    name: "1445 K St, Lincoln, NE 68508", sd: "028", hd: null, cd: "01", sChip: "District 28", hChip: null },
  { state: "Arkansas", fips: "05", city: "Little Rock", county: "Pulaski", lat: 34.7465, lng: -92.2896,
    name: "500 Woodlane St, Little Rock, AR 72201", sd: "014", hd: "074", cd: "02", sChip: "District 14", hChip: "District 74" },
];
for (const p of PLACES) { p.sk = KEY(p.state, "statesenate", p.sd); p.hk = p.hd ? KEY(p.state, "statehouse", p.hd) : ""; }
const box = (p, props) => [sq(p.lng - 0.2, p.lat - 0.2, p.lng + 0.2, p.lat + 0.2, props)];
const tigerFor = (p) => ({
  4: { features: box(p, { CD119: p.cd }), point: { CD119: p.cd } },
  5: { features: box(p, { SLDU: p.sd }), point: { SLDU: p.sd } },
  // Nebraska's lower layer is empty, exactly as TIGERweb answers it.
  6: p.hd ? { features: box(p, { SLDL: p.hd }), point: { SLDL: p.hd } } : { features: [] },
});
const n = (s) => String(parseInt(s, 10));


// ═════════════════════════════════════════════════════════════════════════════
section("1 · the finder opens empty in each state");
// ═════════════════════════════════════════════════════════════════════════════
for (const p of PLACES) {
  const saved = { state: p.state, city: p.city, county: p.county, district: p.cd,
                  stateHouseDistrict: p.hd ? p.hk : "", stateSenateDistrict: p.sk, mapSelected: true };
  const F = withNames(await driveFinder({ state: p.state, hit: p, tiger: tigerFor(p), saved }));
  F.win.openDistrictMapModal();
  await F.pump();
  eq(F.wire.length, 0, `${p.state}: the finder fetched something on open`);
  eq(F.geojsonLayers.length, 0, `${p.state}: a district layer was built on open`);
  eq(F.chip("senate"), p.sChip, `${p.state}: the saved State Senate district is not seeded`);
  if (p.hd) eq(F.chip("house"), p.hChip, `${p.state}: the saved lower-chamber district is not seeded`);
  else {
    eq(F.els["pdx-sel-house"].style.display, "none", `${p.state}: a State House chip is shown for a one-chamber Legislature`);
    eq(F.els["pdx-layer-house"].style.display, "none", `${p.state}: a State House toggle is offered for a one-chamber Legislature`);
    eq(F.els["pdx-sel-senate"].style.display, "", `${p.state}: the State Senate chip is hidden`);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
section("2 · an address in each state resolves its legislative seats");
// ═════════════════════════════════════════════════════════════════════════════
for (const p of PLACES) {
  const F = withNames(await driveFinder({ state: p.state, hit: { lat: p.lat, lng: p.lng, name: p.name, city: p.city, county: p.county, state: p.state }, tiger: tigerFor(p) }));
  eq(F.wire.length, 0, `${p.state}: something was fetched before the search`);
  await F.search(p.name);
  eq(F.chip("senate"), p.sChip, `${p.state}: the State Senate district did not resolve`);
  eq(F.chip("congress"), "District " + n(p.cd), `${p.state}: the U.S. House district stopped resolving`);
  const loc = F.win._currentVoterLocation;
  eq(loc.state, p.state, `${p.state}: the record is not stamped with the state`);
  eq(loc.stateSenateDistrict, p.sk, `${p.state}: the State Senate key did not reach the record`);
  const T = tigerUrls(F.wire);
  if (p.hd) {
    eq(F.chip("house"), p.hChip, `${p.state}: the lower-chamber district did not resolve`);
    has(F.els["pdx-map-missing"].textContent, "All three districts set", `${p.state}: the bar does not call the answer complete`);
    eq(loc.stateHouseDistrict, p.hk, `${p.state}: the lower-chamber key did not reach the record`);
    ok(T.some((u) => layerOf(u) === "5") && T.some((u) => layerOf(u) === "6"), `${p.state}: both legislative layers were not fetched`);
  } else {
    // ONE CHAMBER: two seats, both set, and the lower layer never asked for.
    has(F.els["pdx-map-missing"].textContent, "Your 2 districts are set", `${p.state}: the bar does not call a two-seat answer complete`);
    lacks(F.els["pdx-map-missing"].textContent, "State House", `${p.state}: the bar names a State House seat`);
    eq(F.els["pdx-map-done"].disabled, false, `${p.state}: a complete one-chamber answer cannot be committed`);
    lacks(F.els["pdx-map-done"].textContent, "State House", `${p.state}: the confirm button names a State House seat`);
    eq(loc.stateHouseDistrict, "", `${p.state}: a State House number was saved for a one-chamber Legislature`);
    ok(T.some((u) => layerOf(u) === "5"), `${p.state}: the State Senate layer was not fetched`);
    ok(!T.some((u) => layerOf(u) === "6"), `${p.state}: the lower-chamber layer was asked for a state that has none`);
    F.win.pdxMapSetLayer("house");
    await F.pump();
    ok(!tigerUrls(F.wire).some((u) => layerOf(u) === "6"), `${p.state}: pdxMapSetLayer('house') reached a lower layer`);
  }
  T.forEach((u) => has(u, `where=STATE%3D%27${p.fips}%27`, `${p.state}: a TIGERweb request is not scoped to ${p.state}`));
  T.forEach((u) => ok(["4", "5", "6"].indexOf(layerOf(u)) >= 0, `${p.state}: an unexpected TIGERweb layer (${layerOf(u)})`));
  const all = F.wire.join("\n");
  lacks(all, "where=1%3D1", `${p.state}: an unscoped (national) query went out`);
  lacks(all, "UtahHouseDistricts", `${p.state}: Utah's State House layer was fetched`);
  lacks(all, "UtahSenateDistricts", `${p.state}: Utah's State Senate layer was fetched`);
}
{
  has(MAP, "var LEG_UNICAMERAL = { 'Nebraska': 1 };", "source: Nebraska is not the one one-chamber state in the finder");
  has(R("voter-hub-location.js"), "var _PDX_LEG_UNICAMERAL = { nebraska: 1 };", "source: Nebraska is not the one one-chamber state in the resolver");
}

// ═════════════════════════════════════════════════════════════════════════════
section("3 · the card names a member only where the roster claims the seat");
// ═════════════════════════════════════════════════════════════════════════════
const at = (p, sd, hd) => ({ state: p.state, city: p.city, county: p.county + " County", district: p.cd,
  stateSenateDistrict: sd, stateHouseDistrict: hd, mapSelected: true });
const [NV, NE, AR] = PLACES;
{
  // Nevada: the two senators on file, and an unclaimed Assembly seat.
  for (const [sd, pid] of [["8", "marilyn_dondero_loop"], ["17", "robin_titus"]]) {
    const W = boot(at(NV, sd, "11"));
    const ss = levelOf(W, "statesenate"), sh = levelOf(W, "statehouse");
    eq(W.pdxRepsForMe().legislativeMapped, true, "Nevada: not legislatively mapped");
    eq(ss.pid, pid, `Nevada SD ${sd}: the senator on file is not named`);
    eq(sh.pid, null, "Nevada AD 11: a member was invented");
    const out = band(W);
    has(out, W.CMP_DATA[pid].name, `Nevada SD ${sd}: the senator is not on the card`);
    has(out, "District 11 — no member on file yet", "Nevada AD 11: the row does not say nobody is on file");
    lacks(out, "only maps state legislative districts in", "Nevada: the reader is told their lines are not drawn");
    ok(!EQUITY.test(out.replace(/<[^>]+>/g, " ")), "Nevada: the card carries equity language");
  }
  // The Las Vegas address's own SD 2: nobody on file.
  const W = boot(at(NV, "2", "11"));
  eq(levelOf(W, "statesenate").pid, null, "Nevada SD 2: a member was invented");
  has(band(W), "District 2 — no member on file yet", "Nevada SD 2: the row does not say nobody is on file");
}
{
  // Nebraska: a State Senate row, no State House row, five seats on the card —
  // even when a stale State House number is still in the record.
  for (const hd of ["", "36"]) {
    const W = boot(at(NE, "28", hd));
    const reps = W.pdxRepsForMe();
    eq(reps.legislativeMapped, true, "Nebraska: not legislatively mapped");
    eq(reps.levels.length, 5, `Nebraska: the card does not count five seats (${reps.levels.map((l) => l.key).join(",")})`);
    eq(levelOf(W, "statehouse"), null, "Nebraska: a State House row was published");
    const ss = levelOf(W, "statesenate");
    eq(ss.district, "28", "Nebraska: the State Senate district did not reach the level");
    eq(ss.pid, null, "Nebraska SD 28: a senator was invented");
    eq(W.pdxSeatHolders("statehouse").levels.length, 0, "Nebraska: pdxSeatHolders found a State House seat");
    const out = band(W), vis = out.replace(/<[^>]+>/g, " ");
    lacks(vis, "State House", "Nebraska: the card mentions a State House seat");
    has(out, "District 28 — no member on file yet", "Nebraska SD 28: the row does not say nobody is on file");
    ok(/\d of 5 seats resolved/.test(vis), `Nebraska: the card does not count 5 seats (${(vis.match(/\d+ of \d+ seats resolved/) || [])[0]})`);
    const card = W.PDXWhoRepresentsMe.card && W.PDXWhoRepresentsMe.card();
    if (card) lacks(card.text, "State House", "Nebraska: the share card mentions a State House seat");
  }
  // /me drops its State House line for a one-chamber Legislature.
  has(R("me-desk.js"), "if (!oneChamber) {", "/me: the State House line is not dropped for a one-chamber Legislature");
  eq(boot({ state: "Nebraska" }).pdxLegUnicameral("Nebraska"), true, "Nebraska is not one-chamber");
  eq(boot({ state: "Nebraska" }).pdxLegUnicameral("Arkansas"), false, "Arkansas is treated as one-chamber");
}
{
  // Arkansas: nobody on file in either chamber.
  const W = boot(at(AR, "14", "74"));
  eq(levelOf(W, "statesenate").pid, null, "Arkansas SD 14: a member was invented");
  eq(levelOf(W, "statehouse").pid, null, "Arkansas HD 74: a member was invented");
  const out = band(W);
  has(out, "District 14 — no member on file yet", "Arkansas SD 14: the row does not say nobody is on file");
  has(out, "District 74 — no member on file yet", "Arkansas HD 74: the row does not say nobody is on file");
  eq(W.pdxRepsForMe().levels.length, 6, "Arkansas: the card does not count six seats");
}
{
  // Every seat in every chamber these states have.
  const W = boot(at(NV, "1", "1"));
  const CHAMBERS = [["Nevada", 21, 42], ["Nebraska", 49, 0], ["Arkansas", 35, 100]];
  const named = new Set();
  for (const [st, nSen, nLow] of CHAMBERS) {
    for (const [ch, max] of [["statesenate", nSen], ["statehouse", nLow]]) {
      for (let d = 1; d <= max; d++) {
        const pid = W._pdxStateLegSeat(st, ch, d);
        if (!pid) continue;
        named.add(pid);
        const rec = W.CMP_DATA[pid];
        ok(rec && String(rec.state).indexOf(st) === 0, `roster: ${pid} is not a ${st} record`);
        ok(rec && new RegExp("^(SD|HD|LD)?\\s*" + d + "$").test(String(rec.district || "").trim()), `roster: ${pid}'s record does not name ${ch} ${d}`);
      }
    }
  }
  // The sitting Nevada members in the contested 2026 races, read off nv-ballot-2026.js.
  const nvRaceMembers = (() => {
    const w = {}; w.window = w; vm.runInContext(R("nv-ballot-2026.js"), vm.createContext(w));
    return w.PDXNvBallot.RACES.flatMap((r) => r.field.filter((c) => c.pid).map((c) => c.pid));
  })();
  eq(JSON.stringify([...named].sort()), JSON.stringify([...new Set(["marilyn_dondero_loop", "robin_titus", ...nvRaceMembers])].sort()),
    "roster: the members the lookup can name are not exactly the district-keyed state legislators on file");
  for (const p of ["nicole_cannizzaro", "cotton", "boozman", "french_hill"]) ok(!named.has(p), `roster: ${p} was placed in a legislative seat`);
}

// ═════════════════════════════════════════════════════════════════════════════
section("4 · the twenty-nine states already mapped are identical to HEAD's");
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
    { state: "Kentucky", city: "Louisville", county: "Jefferson County", district: "3", stateSenateDistrict: "33", stateHouseDistrict: "43", mapSelected: true },
    { state: "Alabama", city: "Montgomery", county: "Montgomery County", district: "2", stateSenateDistrict: "26", stateHouseDistrict: "77", mapSelected: true },
    { state: "Alabama", city: "Birmingham", county: "Jefferson County", district: "7", stateSenateDistrict: "24", stateHouseDistrict: "54", mapSelected: true },
    { state: "South Carolina", city: "Columbia", county: "Richland County", district: "6", stateSenateDistrict: "26", stateHouseDistrict: "72", mapSelected: true },
    { state: "South Carolina", city: "Georgetown", county: "Georgetown County", district: "7", stateSenateDistrict: "25", stateHouseDistrict: "103", mapSelected: true },
    { state: "Iowa", city: "Des Moines", county: "Polk County", district: "3", stateSenateDistrict: "18", stateHouseDistrict: "36", mapSelected: true },
    { state: "Oklahoma", city: "Oklahoma City", county: "Oklahoma County", district: "5", stateSenateDistrict: "46", stateHouseDistrict: "92", mapSelected: true },
    { state: "Kansas", city: "Topeka", county: "Shawnee County", district: "2", stateSenateDistrict: "19", stateHouseDistrict: "57", mapSelected: true },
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
                               ["Wisconsin", "27", "dianne_hesselbein"], ["Indiana", "40", "shelli_yoder"], ["Missouri", "18", "cindy_olaughlin"],
                               ["Kentucky", "33", "gerald_neal"], ["Alabama", "24", "bobby_singleton"], ["South Carolina", "25", "shane_massey"]]) {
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
  if (head !== R("find.html")) ok(v === v0 + 1, `sw: find.html changed and CACHE_VERSION moved from v${v0} to v${v}`);
  lacks(SW, "'/find.html',", "sw: find.html is runtime-cached, not on the v622 gateway-only precache");
}

console.log("");
if (failures.length) {
  failures.forEach((f) => console.error(`  ✗ ${f}`));
  console.error(`\n✗ nv/ne/ar legislative lines: ${failures.length} failed, ${passed} passed`);
  process.exit(1);
}
console.log(`✓ nv/ne/ar legislative lines: ${passed} passed — three more states' lines, one state at a time, and no State House where there is none`);
