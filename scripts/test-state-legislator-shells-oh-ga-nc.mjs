#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-state-legislator-shells-oh-ga-nc.mjs — sitting Ohio, Georgia and North
// Carolina state legislators, named on the seat card
// ─────────────────────────────────────────────────────────────────────────────
// cmp-data.js carries a thin roster shell — name, office, state, exact district,
// `candidate: false` — for every member the chamber's official roster listed as
// seated on the read date, and db/roster-state-legislators-oh-ga-nc-2026-oct.json
// is the record of what was read, what was vacant, and which seats were left
// empty because the member is already on file under another id or shares a
// display name with another record.
//
// What it pins:
//
//   1. AN OHIO, GEORGIA AND NORTH CAROLINA ADDRESS whose resolved seats have a
//      shell names that person on the card, in both chambers.
//   2. A SEAT WITH NO SHELL (Ohio SD 13 and HD 89, vacant; a member held only as
//      a candidate row; a shared display name) still reads "District N — no
//      member on file yet".
//   3. EVERY SEAT IN ALL SIX CHAMBERS names exactly the record's pid or nobody,
//      and every shell is identity-only and claims the seat it is placed in.
//   4. THE OTHER 47 STATES AND D.C. are identical to HEAD's resolver, and the
//      six earlier states' shells are byte-identical to HEAD's.
//   5. NO EQUITY LANGUAGE, and the shell moved because cmp-data.js did.
//
//   node scripts/test-state-legislator-shells-oh-ga-nc.mjs

import { R, HEAD, withoutWave5Rows, boot, levelOf, band } from "./state-leg-harness.mjs";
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
const must = (c, m) => { if (!c) { console.error(`✗ oh/ga/nc legislator shells: STALE HARNESS — ${m}`); process.exit(2); } };
const EQUITY = /\bequity\b|\bshareholders?\b|\bdividends?\b|\bcrowdfund/i;

const REC = JSON.parse(R("db/roster-state-legislators-oh-ga-nc-2026-oct.json"));
must(REC.rows && REC.rows.length > 500, "the record lists no shells");
const CH = { "State Senate": "statesenate", "State House": "statehouse" };

const at = (state, city, county, cd, sd, hd) => ({ state, city, county, district: cd,
  stateSenateDistrict: sd, stateHouseDistrict: hd, mapSelected: true });

// ═════════════════════════════════════════════════════════════════════════════
// Sections 1–3 pin the October 2026 shell records. Run those unchanged
// assertions against the roster before January 1, 2027, then check today's seats.
{
const before2027 = execFileSync("git", ["show", "d85efd9fd:cmp-data.js"], {
  cwd: fileURLToPath(new URL("..", import.meta.url)), encoding: "utf8", maxBuffer: 1 << 28 });
const historicalBoot2026 = (loc, override) => boot(loc, Object.assign({ "cmp-data.js": before2027 }, override || {}));
section("1 · an address in each state names the member of each seat it resolved");
// ═════════════════════════════════════════════════════════════════════════════
// Real places, and the seats TIGERweb's 2024 layers (5, 6) draw them into.
const NAMED = [
  // [location, senate pid, senate name, lower pid, lower name]
  [at("Ohio", "Columbus", "Franklin County", "15", "15", "1"), "hearcel_craig_oh", "Hearcel F. Craig", "jarrells_oh", "Dontavius L. Jarrells"],
  [at("Georgia", "Atlanta", "Fulton County", "5", "36", "58"), "orrock_ga", "Nan Orrock", "park_cannon_ga", "Park Cannon"],
  [at("North Carolina", "Raleigh", "Wake County", "2", "14", "38"), "blue_nc", "Dan Blue", "abe_jones_nc", "Abe Jones"],
];
for (const [loc, sp, sn, lp, ln] of NAMED) {
  const W = historicalBoot2026(Object.assign({}, loc));
  must(typeof W._pdxStateLegSeat === "function", "the resolver did not load");
  const ss = levelOf(W, "statesenate"), sh = levelOf(W, "statehouse");
  eq(ss && ss.pid, sp, `${loc.state}: SD ${loc.stateSenateDistrict} did not name its member`);
  eq(sh && sh.pid, lp, `${loc.state}: lower-chamber ${loc.stateHouseDistrict} did not name its member`);
  eq(W.CMP_DATA[sp].name, sn, `${loc.state}: senate fixture name drifted`);
  eq(W.CMP_DATA[lp].name, ln, `${loc.state}: lower-chamber fixture name drifted`);
  const out = band(W);
  has(out, sn, `${loc.state}: the State Senate member is not on the card`);
  has(out, ln, `${loc.state}: the lower-chamber member is not on the card`);
  lacks(out, `District ${loc.stateSenateDistrict} — no member on file yet`, `${loc.state}: the named State Senate seat still says nobody is on file`);
  lacks(out, `District ${loc.stateHouseDistrict} — no member on file yet`, `${loc.state}: the named lower-chamber seat still says nobody is on file`);
  eq(W.pdxSeatClaim(sp, "statesenate", loc.stateSenateDistrict) === "mismatch", false, `${loc.state}: ${sp} contradicts its seat`);
  eq(W.pdxSeatClaim(lp, "statehouse", loc.stateHouseDistrict) === "mismatch", false, `${loc.state}: ${lp} contradicts its seat`);
}
{
  // Leaders already on file, now carrying the district the official roster gives.
  const O = historicalBoot2026(at("Ohio", "Defiance", "Defiance County", "5", "1", "78"));
  eq(levelOf(O, "statesenate").pid, "rob_mccolley", "Ohio SD 1: the Senate President's existing record is not the one named");
  eq(levelOf(O, "statehouse").pid, "matt_huffman", "Ohio HD 78: the Speaker's existing record is not the one named");
  const N = historicalBoot2026(at("North Carolina", "Eden", "Rockingham County", "6", "26", "87"));
  eq(levelOf(N, "statesenate").pid, "phil_berger", "North Carolina SD 26: the President pro Tem's existing record is not the one named");
  eq(levelOf(N, "statehouse").pid, "destin_hall", "North Carolina HD 87: the Speaker's existing record is not the one named");
  const G = historicalBoot2026(at("Georgia", "Jefferson", "Jackson County", "10", "47", "159"));
  eq(levelOf(G, "statehouse").pid, "jon_burns", "Georgia HD 159: the Speaker's existing record is not the one named");
}

// ═════════════════════════════════════════════════════════════════════════════
section("2 · a seat with no shell still says nobody is on file");
// ═════════════════════════════════════════════════════════════════════════════
{
  // Elyria: SD 13 is vacant on the Ohio Senate's own roster. Sandusky: HD 89 is
  // vacant on the Ohio House's.
  const E = historicalBoot2026(at("Ohio", "Elyria", "Lorain County", "5", "13", "52"));
  eq(levelOf(E, "statesenate").pid, null, "Ohio SD 13 (vacant): a member was named");
  has(band(E), "District 13 — no member on file yet", "Ohio SD 13: the row does not say nobody is on file");
  const S = historicalBoot2026(at("Ohio", "Sandusky", "Erie County", "9", "2", "89"));
  eq(levelOf(S, "statehouse").pid, null, "Ohio HD 89 (vacant): a member was named");
  eq(levelOf(S, "statesenate").pid, "theresa_gavarone", "Ohio SD 2: its existing record stopped naming its member");
  has(band(S), "District 89 — no member on file yet", "Ohio HD 89: the row does not say nobody is on file");
  // A member held only as a candidate row, and a display name another record carries.
  for (const [st, ch, d, why] of [["Georgia", "statehouse", "108", "candidate row only"], ["Georgia", "statehouse", "138", "shared display name"],
                                  ["North Carolina", "statehouse", "113", "shared display name"], ["Ohio", "statehouse", "92", "shared display name"]]) {
    const W = historicalBoot2026(at(st, "", "", "1", "1", d));
    eq(levelOf(W, ch).pid, null, `${st} ${ch} ${d} (${why}): a member was named`);
    has(band(W), `District ${d} — no member on file yet`, `${st} ${ch} ${d}: the row does not say nobody is on file`);
  }
  for (const r of REC.nameSharedWithAnotherRecord) ok(!REC.rows.some((x) => x.name === r.name), `record: ${r.name} has a shell and is also listed as a shared name`);
}

// ═════════════════════════════════════════════════════════════════════════════
section("3 · every seat in all six chambers names the record's pid or nobody");
// ═════════════════════════════════════════════════════════════════════════════
{
  const W = historicalBoot2026(at("Ohio", "Columbus", "Franklin County", "15", "15", "1"));
  const want = {};
  for (const r of [...REC.rows, ...REC.alreadyHeld, ...REC.districtSet]) want[`${r.state}|${CH[r.chamber]}|${r.district}`] = r.pid;
  const vacant = new Set();
  for (const st in REC.vacant) for (const ch in REC.vacant[st]) for (const d of REC.vacant[st][ch]) vacant.add(`${st}|${ch}|${d}`);
  for (const r of REC.onFileAsCandidate) {
    ok(W.CMP_DATA[r.pid] && W.CMP_DATA[r.pid].candidate === true, `record: ${r.pid} is not a candidate row`);
    ok(!want[`${r.state}|${CH[r.chamber]}|${r.district}`], `record: ${r.pid}'s seat was given a shell as well`);
  }
  const SIZE = { Ohio: [33, 99], Georgia: [56, 180], "North Carolina": [50, 120] };
  let named = 0, empty = 0;
  for (const [st, [nSen, nLow]] of Object.entries(SIZE)) {
    for (const [ch, max] of [["statesenate", nSen], ["statehouse", nLow]]) {
      for (let d = 1; d <= max; d++) {
        const key = `${st}|${ch}|${d}`;
        const got = W._pdxStateLegSeat(st, ch, d) || null;
        eq(got, want[key] || null, `seat: ${key}`);
        if (got) named++; else empty++;
        if (vacant.has(key)) eq(got, null, `seat: ${key} is vacant on the official roster and was filled`);
      }
    }
  }
  eq(named + empty, 538, "seat: the six chambers do not add up to 538 seats");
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
}

// January 1, 2027: every seat in these chambers, including the certified winners.
// CHANGED_2027 maps each changed seat to [previous holder, new holder].
section("3b · the January 1, 2027 holders");
{
  const CHANGED_2027 = {
    "North Carolina|statesenate|4": [
      "newton_nc",
      "jessica_jess_rivera_nc"
    ],
    "North Carolina|statesenate|7": [
      "michael_lee_nc",
      "jessica_bichler"
    ],
    "North Carolina|statesenate|11": [
      "barnes_nc",
      "james_d_gailliard_nc"
    ],
    "North Carolina|statesenate|26": [
      "phil_berger",
      "sam_page_nc"
    ],
    "North Carolina|statesenate|34": [
      "measmer_nc",
      "april_cook_nc"
    ],
    "North Carolina|statehouse|5": [
      "ward_nc",
      "sam_davis_nc"
    ],
    "North Carolina|statehouse|7": [
      "winslow_nc",
      "mark_speed_nc"
    ],
    "North Carolina|statehouse|9": [
      "reeder_nc",
      "claire_kempner_nc"
    ],
    "North Carolina|statehouse|20": [
      "davis_nc",
      "tim_merrick_nc"
    ],
    "North Carolina|statehouse|22": [
      "brisson_nc",
      "wellie_jackson_nc"
    ],
    "North Carolina|statehouse|23": [
      "willingham_nc",
      "patricia_smith_nc"
    ],
    "North Carolina|statehouse|25": [
      "chesser_nc",
      "lorenza_wilkins"
    ],
    "North Carolina|statehouse|26": [
      "white_nc",
      "lbertrice_solomon_nc"
    ],
    "North Carolina|statehouse|35": [
      "schietzelt_nc",
      "evonne_s_hopkins_nc"
    ],
    "North Carolina|statehouse|37": [
      "pare_nc",
      "winn_decker"
    ],
    "North Carolina|statehouse|43": [
      "wheatley_nc",
      "janene_ackles_nc"
    ],
    "North Carolina|statehouse|51": [
      "sauls_nc",
      "april_montgomery_nc"
    ],
    "North Carolina|statehouse|55": [
      "brody_nc",
      "clancy_baucom_nc"
    ],
    "North Carolina|statehouse|59": [
      "branson_nc",
      "elma_hairston_nc"
    ],
    "North Carolina|statehouse|63": [
      "ross_nc",
      "ian_baltutis_nc"
    ],
    "North Carolina|statehouse|64": [
      "riddell_nc",
      "levon_barnes_nc"
    ],
    "North Carolina|statehouse|65": [
      "pyrtle_nc",
      "seth_woodall_nc"
    ],
    "North Carolina|statehouse|73": [
      "almond_nc",
      "thomas_j_monks_nc"
    ],
    "North Carolina|statehouse|74": [
      "zenger_nc",
      "amy_taylor_north_nc"
    ],
    "North Carolina|statehouse|75": [
      "lambeth_nc",
      "jen_wiles_nc"
    ],
    "North Carolina|statehouse|76": [
      "warren_nc",
      "greg_edds_nc"
    ],
    "North Carolina|statehouse|79": [
      "kidwell_nc",
      "darren_armstrong_nc"
    ],
    "North Carolina|statehouse|82": [
      "echevarria_nc",
      "chris_bishopp_nc"
    ],
    "North Carolina|statehouse|93": [
      "pickett_nc",
      "charlie_wallin_nc"
    ],
    "North Carolina|statehouse|99": [
      "majeed_nc",
      "veleria_m_levy_nc"
    ],
    "North Carolina|statehouse|105": [
      "cotham_nc",
      "ken_mccool"
    ],
    "North Carolina|statehouse|106": [
      "cunningham_nc",
      "rodney_sadler_nc"
    ],
    "North Carolina|statehouse|109": [
      "loftis_nc",
      "mark_d_carver_nc"
    ],
    "North Carolina|statehouse|110": [
      "hastings_nc",
      "caroline_eason_nc"
    ],
    "North Carolina|statehouse|113": [
      null,
      "jake_johnson_nc"
    ],
    "North Carolina|statehouse|117": [
      null,
      "lynne_russo_nc"
    ],
    "North Carolina|statehouse|118": [
      "pless_nc",
      "james_m_jimmy_rogers_nc"
    ],
    "North Carolina|statehouse|119": [
      "ferguson_nc",
      "mark_burrows_nc"
    ],
    "Ohio|statesenate|1": [
      "rob_mccolley",
      "craig_s_riedel_oh"
    ],
    "Ohio|statesenate|3": [
      "reynolds_oh",
      "stacie_a_baker_oh"
    ],
    "Ohio|statesenate|5": [
      "stephen_huffman_oh",
      "plummer_oh"
    ],
    "Ohio|statesenate|7": [
      "wilson_oh",
      "zac_haines_oh"
    ],
    "Ohio|statesenate|13": [
      null,
      "manning_oh"
    ],
    "Ohio|statesenate|15": [
      "hearcel_craig_oh",
      "humphrey_oh"
    ],
    "Ohio|statesenate|19": [
      "brenner_oh",
      "ryan_rivers_oh"
    ],
    "Ohio|statesenate|23": [
      "nickie_antonio",
      "sweeney_oh"
    ],
    "Ohio|statesenate|27": [
      "roegner_oh",
      "mike_roberto_oh"
    ],
    "Ohio|statehouse|2": [
      "humphrey_oh",
      "charity_martin_king_oh"
    ],
    "Ohio|statehouse|7": [
      "russo_oh",
      "ukeme_awakessien_jeter_oh"
    ],
    "Ohio|statehouse|16": [
      "sweeney_oh",
      "scott_dimauro_oh"
    ],
    "Ohio|statehouse|17": [
      "dovilla_oh",
      "megan_coy"
    ],
    "Ohio|statehouse|18": [
      "brent_oh",
      "davida_russell_oh"
    ],
    "Ohio|statehouse|19": [
      "robinson_oh",
      "nicole_sigurdson_oh"
    ],
    "Ohio|statehouse|20": [
      "upchurch_oh",
      "eugene_miller_oh"
    ],
    "Ohio|statehouse|29": [
      "abrams_oh",
      "jonathan_r_bradner_oh"
    ],
    "Ohio|statehouse|31": [
      "roemer_oh",
      "j_noah_spinner_oh"
    ],
    "Ohio|statehouse|35": [
      "demetriou_oh",
      "samantha_salamon_oh"
    ],
    "Ohio|statehouse|36": [
      "andrea_white_oh",
      "rose_lounsbury"
    ],
    "Ohio|statehouse|37": [
      "young_oh",
      "tom_herner_oh"
    ],
    "Ohio|statehouse|39": [
      "plummer_oh",
      "daquan_neal_oh"
    ],
    "Ohio|statehouse|44": [
      "williams_oh",
      "david_j_fournier_oh"
    ],
    "Ohio|statehouse|48": [
      "oelslager_oh",
      "christina_m_hagan_oh"
    ],
    "Ohio|statehouse|49": [
      "jim_thomas_oh",
      "krista_l_allison_oh"
    ],
    "Ohio|statehouse|52": [
      "manning_oh",
      "mike_baker_oh"
    ],
    "Ohio|statehouse|53": [
      "joseph_miller_oh",
      "matt_lundy_oh"
    ],
    "Ohio|statehouse|57": [
      "callender_oh",
      "jesse_styles_oh"
    ],
    "Ohio|statehouse|58": [
      "mcnally_oh",
      "john_a_boccieri_oh"
    ],
    "Ohio|statehouse|60": [
      "lorenz_oh",
      "shelby_kimball"
    ],
    "Ohio|statehouse|61": [
      "lear_oh",
      "shawn_stevens_oh"
    ],
    "Ohio|statehouse|75": [
      "ghanbari_oh",
      "richard_j_rettig_oh"
    ],
    "Ohio|statehouse|81": [
      "hoops_oh",
      "patti_rockey_oh"
    ],
    "Ohio|statehouse|86": [
      "richardson_oh",
      "ben_weber_oh"
    ],
    "Ohio|statehouse|87": [
      "mcclain_oh",
      "jeffrey_a_mcclain_oh"
    ],
    "Ohio|statehouse|89": [
      null,
      "caleb_stidham_oh"
    ],
    "Ohio|statehouse|92": [
      null,
      "mark_johnson_oh"
    ]
  };
  const CURRENT = boot(at("Ohio", "", "", "1", "1", "1"));
  const want = {};
  for (const r of [...REC.rows, ...REC.alreadyHeld, ...REC.districtSet]) want[r.state + "|" + CH[r.chamber] + "|" + r.district] = r.pid;
  for (const [key, [previous, winner]] of Object.entries(CHANGED_2027)) want[key] = winner;
  const SIZE = { Ohio: [33, 99], Georgia: [56, 180], "North Carolina": [50, 120] };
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
      } else {
        // A member who changed seats must now hold another 2027 seat.
        ok(Object.entries(CHANGED_2027).some(([other, pair]) => other !== key && pair[1] === previous), "2027: " + previous + " left " + key + " without ending the term or moving");
      }
    }
  }
}

}

// ═════════════════════════════════════════════════════════════════════════════
section("4 · the other 47 states and D.C. are identical to HEAD's");
// ═════════════════════════════════════════════════════════════════════════════
{
  const headData = HEAD("cmp-data.js");
  must(headData, "no git baseline for cmp-data.js");
  const STATES = ["Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado", "Connecticut", "Delaware", "Florida",
    "Hawaii", "Idaho", "Illinois", "Indiana", "Iowa", "Kansas", "Kentucky", "Louisiana", "Maine", "Maryland", "Massachusetts",
    "Michigan", "Minnesota", "Mississippi", "Missouri", "Montana", "Nebraska", "Nevada", "New Hampshire", "New Jersey",
    "New Mexico", "New York", "North Dakota", "Oklahoma", "Oregon", "Pennsylvania", "Rhode Island", "South Carolina",
    "South Dakota", "Tennessee", "Texas", "Utah", "Vermont", "Virginia", "Washington", "West Virginia", "Wisconsin", "Wyoming",
    "District of Columbia"];
  eq(STATES.length, 48, "fixture: not 47 states and D.C.");
  // Michigan, New Jersey and Virginia moved in their own later pass
  // (test-state-legislator-shells-mi-nj-va.mjs holds them), so they are set aside here.
  const LATER = new Set(["Michigan", "New Jersey", "Virginia", "Washington", "Arizona", "Massachusetts", "Tennessee", "Indiana", "Missouri", "Wisconsin", "Minnesota", "Colorado", "Nevada"]);
  for (let i = STATES.length - 1; i >= 0; i--) if (LATER.has(STATES[i])) STATES.splice(i, 1);
  eq(STATES.length, 35, "fixture: the later passes' states are not all on the list");
  const now = boot(at("Utah", "Layton", "Davis County", "2", "7", "16"));
  const was = boot(at("Utah", "Layton", "Davis County", "2", "7", "16"), { "cmp-data.js": headData });
  const ctx = (src) => { const w = {}; w.window = w; vm.createContext(w); vm.runInContext(src, w); return w.CMP_DATA; };
  // The fifth newly elected wave's declared block is its own suite's product.
  const A = ctx(withoutWave5Rows(R("cmp-data.js"))), B = ctx(withoutWave5Rows(headData));
  const OURS = /^(Ohio|Georgia|North Carolina|Michigan|New Jersey|Virginia|Washington|Arizona|Massachusetts|Tennessee|Indiana|Missouri|Wisconsin|Minnesota|Colorado|Nevada)\b/;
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
  // The six earlier states' shells: each block itself, and its record, byte for byte.
  for (const [banner, file] of [
    ["// ── Sitting state legislators, California, Texas and Florida — roster shells (Oct 2026)", "db/roster-state-legislators-ca-tx-fl-2026-oct.json"],
    ["// ── Sitting state legislators, New York, Pennsylvania and Illinois — roster shells (Oct 2026)", "db/roster-state-legislators-ny-pa-il-2026-oct.json"],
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
  ok(!EQUITY.test(R("db/roster-state-legislators-oh-ga-nc-2026-oct.json")), "record: carries equity language");
  const v = Number((R("sw.js").match(/const CACHE_VERSION = 'v(\d+)';/) || [])[1]);
  const v0 = Number(((HEAD("sw.js") || "").match(/const CACHE_VERSION = 'v(\d+)';/) || [])[1]);
  ok(!R("sw.js").includes("'/cmp-data.js',"), "sw: cmp-data.js is runtime-cached, not on the v622 gateway-only precache");
  if (R("cmp-data.js") !== HEAD("cmp-data.js")) ok(v === v0 + 1, `sw: cmp-data.js changed and CACHE_VERSION moved from v${v0} to v${v}`);
}

console.log("");
if (failures.length) {
  failures.slice(0, 60).forEach((f) => console.error(`  ✗ ${f}`));
  console.error(`\n✗ oh/ga/nc legislator shells: ${failures.length} failed, ${passed} passed`);
  process.exit(1);
}
console.log(`✓ oh/ga/nc legislator shells: ${passed} passed — a sitting member only where the official roster seats them, every other state unchanged`);
