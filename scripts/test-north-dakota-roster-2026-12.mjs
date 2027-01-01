// North Dakota's 70th Legislative Assembly, audited for every district on January 1, 2027.
// Run: node scripts/test-north-dakota-roster-2026-12.mjs
import assert from "node:assert/strict";
import vm from "node:vm";
import { R, boot } from "./state-leg-harness.mjs";

const A = JSON.parse(R("db/roster-north-dakota-2026-12.json"));
const load = (f) => {
  const w = {}; w.window = w;
  vm.runInNewContext(R(f), w);
  return w;
};
const RO = {};
Object.assign(RO, load("cmp-data.js").CMP_DATA);
const seats = load("roster-seats/north-dakota.js").PDX_SEAT_ROSTER;
const share = JSON.parse(R("db/share-index.json"));
const offices = { senate: "North Dakota State Senator", house: "North Dakota State Representative" };
const st = "North Dakota";
const w = boot({ state: st });
const keyFor = (ch, district) => {
  const n = district.replace("District ", "");
  return w.pdxLegDistrictKey(st, ch, Number(n) > 0 ? String(Number(n)).padStart(3, "0") : "0" + n);
};
let checks = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };

eq(A.generalTermStart, "2026-12-01");
eq(A.seats.length, 141);
for (let n = 1; n <= 47; n++) {
  const inDistrict = A.seats.filter(s => parseInt(s.district.replace("District ", ""), 10) === n);
  eq(inDistrict.filter(s => s.chamber === "senate").length, 1, "Senate district " + n);
  eq(inDistrict.filter(s => s.chamber === "house").length, 2, "House district " + n);
}
eq(A.seats.filter(s => s.chamber === "house" && ["District 4A", "District 4B"].includes(s.district)).map(s => s.district).sort(), ["District 4A", "District 4B"]);

const filled = A.seats.filter(s => s.pid);
eq(filled.filter(s => s.chamber === "senate").length, 47);
eq(filled.filter(s => s.chamber === "house").length, 93);
eq(new Set(filled.map(s => s.pid)).size, filled.length, "one seat per sitting member");

for (const [chamber, office] of Object.entries(offices)) {
  const ch = chamber === "senate" ? "statesenate" : "statehouse";
  const expected = filled.filter(s => s.chamber === chamber).map(s => s.pid).sort();
  eq(Object.keys(RO).filter(k => RO[k].office === office).sort(), expected, office + " roster");
  eq(Object.keys(seats).filter(k => seats[k].office === office).sort(), expected, office + " seat file");
  for (const s of A.seats.filter(x => x.chamber === chamber)) {
    const key = keyFor(ch, s.district);
    const got = s.position ? w._pdxStateLegPosition(st, ch, key, s.position) : w._pdxStateLegSeat(st, ch, key);
    eq(got || null, s.pid, chamber + " " + s.district + " position " + (s.position || "-"));
    if (!s.pid) continue;
    const row = RO[s.pid];
    eq([row.name, row.office, row.state, row.district, row.position || null], [s.name, office, st, s.district, s.position || null], s.pid);
    eq(row.candidate, false, s.pid + " candidate");
    eq(row.termEnd, undefined, s.pid + " sitting member has no end date");
    eq(share.people[s.pid]?.n, s.name, s.pid + " share index");
    if (s.status === "added" || s.status === "switched") {
      eq(row.termStart, s.pid === "collado_nd" ? "2026-12-29" : "2026-12-01", s.pid + " start");
      eq(row.party, s.party, s.pid + " party");
    }
  }
}

for (const d of A.departed) {
  eq(RO[d.pid]?.office, "Former " + d.office, d.pid + " former");
  eq(RO[d.pid]?.termEnd, d.termEnd, d.pid + " end");
  eq(Boolean(seats[d.pid]), false, d.pid + " former seat removed");
  if (d.successor) {
    const next = RO[d.successor];
    eq([next.office, next.district], [d.office, d.district], d.pid + " successor");
    eq(d.termEnd, "2026-11-30", d.pid + " ends the day before the successor starts");
  }
}
for (const [pid, end] of Object.entries({ hendrix_nd: "2026-12-13", tj_brown_nd: "2026-11-30", tveit_nd: "2026-11-30", kasper_nd: "2027-01-01" })) {
  eq([RO[pid].office, RO[pid].termEnd, Boolean(seats[pid])], ["Former North Dakota State Representative", end, false], pid);
}
eq(A.seats.filter(s => !s.pid).map(s => [s.chamber, s.district, s.position, s.previousPid]), [["house", "District 46", 1, "kasper_nd"]]);
console.log("North Dakota roster: " + checks + " checks passed across 47 districts");
