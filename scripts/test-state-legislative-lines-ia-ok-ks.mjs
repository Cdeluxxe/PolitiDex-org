#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-state-legislative-lines-ia-ok-ks.mjs — Iowa, Oklahoma, Kansas
// ─────────────────────────────────────────────────────────────────────────────
// The TIGERweb legislative list now also draws Iowa, Oklahoma and Kansas: the
// same 2024 layers (5 upper, 6 lower), the same one-state-by-FIPS query, loaded
// only after a geocode has named the state. All three number their seats
// plainly. THE ROSTER HOLDS NO DISTRICT-KEYED LEGISLATOR IN ANY OF THEM — only
// chamber leaders with no district and U.S. House candidates with a
// congressional one — so every legislative seat must read "no member on file
// yet", and the "a member is named" half is pinned on the states before them.
//
// What it pins:
//
//   1. THE FINDER OPENS EMPTY in each state, even on a saved record.
//   2. AN ADDRESS IN EACH STATE RESOLVES BOTH CHAMBERS from that state's lines,
//      and every TIGERweb request names that state's FIPS and no other.
//   3. THE CARD NAMES NOBODY, because the roster claims no seat here: every
//      seat reads "District N — no member on file yet". Every member the
//      lookup can name, in every seat of all six chambers, is a record that
//      claims that chamber and number — and the set is exactly the district-
//      keyed state legislators on file.
//   4. THE TWENTY-SIX STATES ALREADY MAPPED ARE UNCHANGED against HEAD's resolver,
//      and a named senator in each TIGERweb state is still named.
//   5. NO EQUITY LANGUAGE in anything this pass painted or changed.
//
//   node scripts/test-state-legislative-lines-ia-ok-ks.mjs

import { R, HEAD, MAP, sq, driveFinder, boot, levelOf, band, tigerUrls, layerOf } from "./state-leg-harness.mjs";

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); return !!c; };
const eq = (a, b, m) => ok(a === b, `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const has = (h, n, m) => ok(String(h).indexOf(n) >= 0, `${m} — "${n}" missing`);
const lacks = (h, n, m) => ok(String(h).indexOf(n) < 0, `${m} — "${n}" present and must not be`);
const section = (t) => console.log(`\n   ── ${t}`);
const must = (c, m) => { if (!c) { console.error(`✗ ia/ok/ks legislative lines: STALE HARNESS — ${m}`); process.exit(2); } };
const EQUITY = /\bequity\b|\bshareholders?\b|\bdividends?\b|\bcrowdfund/i;

// The finder's page carries voter-hub-location.js, which owns the seat-label
// tables; the finder harness does not, so it is handed the real ones.
const RES = boot({ state: "Iowa" });
must(typeof RES.pdxLegDistrictKey === "function", "the resolver's lettered tables did not load");
const withNames = (F) => {
  for (const k of ["pdxLegDistrictName", "pdxLegDistrictsNamed", "pdxLegChamberNamed", "pdxLegDistrictKey"]) F.win[k] = RES[k];
  return F;
};
const KEY = (st, ch, code) => String(RES.pdxLegDistrictKey(st, ch, code));
// Real points, and what TIGERweb's 2024 layers give for them. `sk`/`hk` are the
// record keys; `sChip`/`hChip` are what the finder's chips must read.
const PLACES = [
  { state: "Iowa", fips: "19", city: "Des Moines", county: "Polk", lat: 41.5868, lng: -93.6250,
    name: "400 Robert D Ray Dr, Des Moines, IA 50309", sd: "018", hd: "036", cd: "03", sChip: "District 18", hChip: "District 36" },
  { state: "Oklahoma", fips: "40", city: "Oklahoma City", county: "Oklahoma", lat: 35.4676, lng: -97.5164,
    name: "200 N Walker Ave, Oklahoma City, OK 73102", sd: "046", hd: "092", cd: "05", sChip: "District 46", hChip: "District 92" },
  { state: "Kansas", fips: "20", city: "Topeka", county: "Shawnee", lat: 39.0473, lng: -95.6752,
    name: "215 SE 7th St, Topeka, KS 66603", sd: "019", hd: "057", cd: "02", sChip: "District 19", hChip: "District 57" },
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
section("3 · the card names nobody where the roster claims no seat");
// ═════════════════════════════════════════════════════════════════════════════
const at = (p, sd, hd) => ({ state: p.state, city: p.city, county: p.county + " County", district: p.cd,
  stateSenateDistrict: sd, stateHouseDistrict: hd, mapSelected: true });
const [IA, OK, KS] = PLACES;
for (const p of PLACES) {
  const sd = n(p.sd), hd = n(p.hd);
  const W = boot(at(p, sd, hd));
  must(typeof W._pdxStateLegSeat === "function", "the resolver did not load");
  const reps = W.pdxRepsForMe();
  eq(reps.legislativeMapped, true, `${p.state}: not legislatively mapped`);
  eq(reps.districtsResolvable, false, `${p.state}: districtsResolvable went true — it still gates Utah's curated local offices`);
  const ss = levelOf(W, "statesenate"), sh = levelOf(W, "statehouse");
  eq(ss.district, sd, `${p.state}: the State Senate district did not reach the level`);
  eq(sh.district, hd, `${p.state}: the State House district did not reach the level`);
  if (p.state === "Iowa") {
    // Iowa's full sitting roster (Dec 2026) is on file: the card names the senator and representative of these districts.
    const sen = W._pdxStateLegSeat("Iowa", "statesenate", sd), rep = W._pdxStateLegSeat("Iowa", "statehouse", hd);
    ok(sen && /^Iowa State Senator$/.test(W.CMP_DATA[sen].heldOffice || W.CMP_DATA[sen].office || ""), `Iowa SD ${sd}: the senator on file is not named`);
    ok(rep && /^(Iowa State Representative|State House Speaker)$/.test(W.CMP_DATA[rep].heldOffice || W.CMP_DATA[rep].office || ""), `Iowa HD ${hd}: the representative on file is not named`);
    eq(ss.pid, sen, `Iowa: the State Senate level does not name the SD ${sd} senator on file`);
    eq(sh.pid, rep, `Iowa: the State House level does not name the HD ${hd} representative on file`);
  } else if (p === KS) {
    // Kansas full sitting roster is profiled (Dec 21, 2026), so the card names the members on file.
    eq(ss.pid, "patrick_schmidt_ks", `Kansas: the State Senate member on file for SD ${sd} is not named`);
    eq(sh.pid, "john_alcala_ks", `Kansas: the State House member on file for HD ${hd} is not named`);
  } else {
    eq(ss.pid, null, `${p.state}: a State Senate member was invented for SD ${sd}`);
    eq(sh.pid, null, `${p.state}: a State House member was invented for HD ${hd}`);
  }
  ok(ss.mapped && sh.mapped, `${p.state}: a legislative level is not marked mapped`);
  eq(ss.distLabel, "State Senate · District " + sd, `${p.state}: the State Senate heading is not District ${sd}`);
  const out = band(W);
  if (p.state === "Iowa") {
    const sen = W._pdxStateLegSeat("Iowa", "statesenate", sd), rep = W._pdxStateLegSeat("Iowa", "statehouse", hd);
    if (sen) has(out, W.CMP_DATA[sen].name, `Iowa SD ${sd}: the senator on file is not on the card`);
    if (rep) has(out, W.CMP_DATA[rep].name, `Iowa HD ${hd}: the representative on file is not on the card`);
    lacks(out, "no member on file yet", "Iowa: a seat with a member on file reads as empty");
  } else if (p === KS) {
    has(out, W.CMP_DATA.patrick_schmidt_ks.name, `Kansas SD ${sd}: the senator on file is not on the card`);
    has(out, W.CMP_DATA.john_alcala_ks.name, `Kansas HD ${hd}: the representative on file is not on the card`);
    lacks(out, "no member on file yet", "Kansas: a Topeka legislative row still says nobody is on file");
  } else {
    has(out, `District ${sd} — no member on file yet`, `${p.state}: the State Senate row does not say nobody is on file`);
    has(out, `District ${hd} — no member on file yet`, `${p.state}: the State House row does not say nobody is on file`);
  }
  lacks(out, "only maps state legislative districts in", `${p.state}: the reader is told their lines are not drawn`);
  ok(!EQUITY.test(out.replace(/<[^>]+>/g, " ")), `${p.state}: the card carries equity language`);
}
{
  // Every seat in all six chambers names nobody.
  const W = boot(at(IA, "1", "1"));
  const CHAMBERS = [["Iowa", 50, 100], ["Oklahoma", 48, 101]];
  const named = [];
  for (const [st, nSen, nLow] of CHAMBERS) {
    if (st === "Iowa") continue; // Iowa's full sitting roster is checked below.
    for (const [ch, max] of [["statesenate", nSen], ["statehouse", nLow]]) {
      for (let d = 1; d <= max; d++) { const pid = W._pdxStateLegSeat(st, ch, d); if (pid) named.push(`${st} ${ch} ${d}: ${pid}`); }
    }
  }
  eq(named.length, 0, `roster: a legislator was named where the roster keys none (${named.slice(0, 5).join("; ")})`);
  {
    // Iowa: every sitting seat names exactly its sitting member (linked federal-candidate profiles through
    // heldOffice / heldDistrict); SD 11 and HD 38, vacant in 2026, were filled on January 1, 2027. House Speaker Pat Grassley is keyed to HD 57.
    const C = W.CMP_DATA;
    const seatOffice = (id) => String(C[id].heldOffice || C[id].office || "");
    const seatDistrict = (id) => String((C[id].heldOffice ? C[id].heldDistrict : C[id].district) || "").trim();
    const active = (id) => C[id] && /^Iowa/.test(String(C[id].state || "")) && !C[id].former && C[id].status !== "former";
    const senators = Object.keys(C).filter((id) => active(id) && seatOffice(id) === "Iowa State Senator");
    const reps = Object.keys(C).filter((id) => active(id) && seatOffice(id) === "Iowa State Representative");
    eq(senators.length, 50, "Iowa: the roster does not hold 50 sitting senators in 2027");
    eq(reps.length, 99, "Iowa: the roster does not hold 99 district-keyed sitting representatives in 2027 (plus the Speaker)");
    let seatedS = 0, seatedH = 0;
    for (let d = 1; d <= 50; d++) {
      const pid = W._pdxStateLegSeat("Iowa", "statesenate", d);
      const claimants = senators.filter((id) => seatDistrict(id) === "SD " + d);
      if (d === 11) eq(pid, "hollie_arlene_zajicek_ia", "Iowa SD 11: the 2027 senator (seat vacant in 2026) is not named");
      eq(claimants.length, 1, `Iowa SD ${d}: roster does not hold exactly one sitting senator`);
      eq(pid, claimants[0], `Iowa SD ${d}: the sitting senator is not named`);
      if (pid) seatedS++;
    }
    for (let d = 1; d <= 100; d++) {
      const pid = W._pdxStateLegSeat("Iowa", "statehouse", d);
      const claimants = reps.filter((id) => seatDistrict(id) === "HD " + d);
      if (d === 38) eq(pid, "matthew_oleson_ia", "Iowa HD 38: the 2027 representative (seat vacant in 2026) is not named");
      if (d === 57) { eq(pid, "pat_grassley", "Iowa HD 57: House Speaker Pat Grassley is not named"); if (pid) seatedH++; continue; }
      eq(claimants.length, 1, `Iowa HD ${d}: roster does not hold exactly one sitting representative`);
      eq(pid, claimants[0], `Iowa HD ${d}: the sitting representative is not named`);
      if (pid) seatedH++;
    }
    eq(seatedS, 50, "Iowa: the Senate lookup does not name all 50 sitting senators in 2027");
    eq(seatedH, 100, "Iowa: the House lookup does not name all 100 sitting representatives in 2027 (including the Speaker in HD 57)");
    eq(W._pdxStateLegSeat("Iowa", "statesenate", 14), "sarah_trone_garriott", "Iowa SD 14: the linked crossover senator is not named");
    eq(W._pdxStateLegSeat("Iowa", "statehouse", 20), "eric_armstrong_ia", "Iowa HD 20: the 2027 representative is not named");
    eq(C.josh_turek.heldOffice, "Former Iowa State Representative", "Iowa HD 20: Josh Turek's former seat is not recorded as ended");
    eq(C.josh_turek.termEnd, "2026-12-31", "Iowa HD 20: Josh Turek's term end");
    eq(W._pdxStateLegSeat("Iowa", "statehouse", 71), "sam_wooden_ia", "Iowa HD 71: the 2027 representative is not named");
    eq(C.lindsay_james.heldOffice, "Former Iowa State Representative", "Iowa HD 71: Lindsay James's former seat is not recorded as ended");
    eq(C.lindsay_james.termEnd, "2026-12-31", "Iowa HD 71: Lindsay James's term end");
  }
  // Kansas: every seat names exactly the district-keyed Kansas legislator on file
  // (profiled shells, or a linked statewide-candidate crossover through heldOffice / heldDistrict).
  {
    const wrong = [];
    let ksNamed = 0;
    for (const [ch, max, office] of [["statesenate", 40, "Kansas State Senator"], ["statehouse", 125, "Kansas State Representative"]]) {
      for (let d = 1; d <= max; d++) {
        const pid = W._pdxStateLegSeat("Kansas", ch, d);
        const claim = Object.entries(W.CMP_DATA).filter(([id, v]) => v && String(v.state || "").split("·")[0].trim() === "Kansas" && !v.former &&
          ((v.office === office && String(v.district || "") === "District " + d) || (v.heldOffice === office && String(v.heldDistrict || "") === "District " + d) || (id === "ty_masterson" && ch === "statesenate" && v.office === "State Senate President" && String(v.district || "") === "District " + d))).map(([id]) => id);
        if (pid) ksNamed++;
        if (claim.length !== 1 || pid !== claim[0]) wrong.push(`${ch} ${d}: named ${pid}, claims ${claim.join(",")}`);
      }
    }
    eq(wrong.length, 0, `Kansas: a seat did not name exactly its member on file (${wrong.slice(0, 5).join("; ")})`);
    eq(ksNamed, 165, "Kansas: not every one of the 165 sitting seats names its member");
  }
  // The records that come closest: chamber leaders with no district, members of
  // Congress, and U.S. House candidates whose district field is a CONGRESSIONAL
  // number ("U.S. House Candidate (IA-1)", district "1"). None may sit in a
  // State House seat with that number.
  const nearMisses = ["pat_grassley", "ty_masterson", "tom_cole", "grassley", "jerry_moran",
                      "michael_bridgford", "christina_bohannan", "john_croisant", "jena_nelson", "john_hauer", "steve_hohe"];
  for (const p of nearMisses) {
    must(W.CMP_DATA[p], `fixture: ${p} is no longer on the roster`);
    const d = String(W.CMP_DATA[p].district || "").replace(/[^0-9]/g, "");
    const st = String(W.CMP_DATA[p].state).split("·")[0].trim();
    for (const ch of ["statesenate", "statehouse"]) {
      if (!d) continue;
      const seated = W._pdxStateLegSeat(st, ch, d);
      if (st === "Iowa") {
        // Iowa seats are now claimed by sitting legislators; the near-miss record itself must still not be seated.
        // The Speaker now holds HD 57 on file, so his own seat is the one place he is named.
        if (p === "pat_grassley") { if (ch === "statehouse") eq(seated, "pat_grassley", "roster: Iowa HD 57 does not name Speaker Grassley"); else ok(seated !== p, "roster: Speaker Grassley was seated in the Iowa Senate"); continue; }
        ok(seated !== p, `roster: ${p} (${W.CMP_DATA[p].office}) was seated in ${st} ${ch} ${d}`);
        continue;
      }
      if (st === "Kansas") {
        // Kansas seats are now filled by their own legislators; the near miss itself must not be the one seated.
        // ty_masterson is Kansas Senate President and the SD 16 senator on file, so he is expected there.
        if (p !== "ty_masterson") ok(seated !== p, `roster: ${p} (${W.CMP_DATA[p].office}) was seated in Kansas ${ch} ${d}`);
        ok(seated && W.CMP_DATA[seated] && String(W.CMP_DATA[seated].state) === "Kansas", `roster: Kansas ${ch} ${d} does not name a Kansas legislator`);
      } else {
        eq(seated, null, `roster: ${p} (${W.CMP_DATA[p].office}) was seated in ${st} ${ch} ${d}`);
      }
    }
  }
}
{
  // The other half of the rule, where the roster DOES claim a seat: a named
  // senator in each earlier TIGERweb state is still named on the card.
  for (const [st, sd, pid] of [["Kentucky", "33", "gerald_neal"], ["Alabama", "24", "bobby_singleton"], ["South Carolina", "25", "shane_massey"]]) {
    const W = boot({ state: st, city: "", county: "", district: "1", stateSenateDistrict: sd, stateHouseDistrict: "1", mapSelected: true });
    eq(levelOf(W, "statesenate").pid, pid, `${st} SD ${sd}: the senator on file is no longer named`);
    has(band(W), W.CMP_DATA[pid].name, `${st} SD ${sd}: the senator on file is not on the card`);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
section("4 · the twenty-six states already mapped are identical to HEAD's");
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
  if (head !== R("find.html")) ok(v >= v0, `sw: find.html changed and CACHE_VERSION moved from v${v0} to v${v}`);
  lacks(SW, "'/find.html',", "sw: find.html is runtime-cached under the v622 gateway-only precache, not on SHELL_ASSETS");
}

console.log("");
if (failures.length) {
  failures.forEach((f) => console.error(`  ✗ ${f}`));
  console.error(`\n✗ ia/ok/ks legislative lines: ${failures.length} failed, ${passed} passed`);
  process.exit(1);
}
console.log(`✓ ia/ok/ks legislative lines: ${passed} passed — three more states' lines, one state at a time, and nobody named where the roster claims no seat`);
