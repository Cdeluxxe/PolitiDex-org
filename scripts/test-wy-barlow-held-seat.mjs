#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-wy-barlow-held-seat.mjs — Eric Barlow stays Governor-elect, and is the
// sitting Wyoming SD23 senator until Jan 4, 2027; pearson_wy is Laura Taliaferro
// ─────────────────────────────────────────────────────────────────────────────
//   node scripts/test-wy-barlow-held-seat.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; console.log(`  ✓ ${m}`); } else { failed++; console.log(`  ✗ ${m}`); } };
const eq = (a, b, m) => { const same = JSON.stringify(a) === JSON.stringify(b); ok(same, same ? m : `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };

const win = makeSandbox();
const ctx = vm.createContext(win);
for (const f of ["cmp-data.js", "voter-hub-location.js"]) {
  vm.runInContext(R(f), ctx, { filename: f });
}

const D = win.CMP_DATA;
eq(D.eric_barlow.office, "Governor-elect", "display office stays Governor-elect");
eq(D.eric_barlow.candidate, true, "candidate stays true so the Governor seat is not taken early");
eq(D.eric_barlow.heldOffice, "Wyoming State Senator", "heldOffice names the Senate seat he holds today");
eq(D.eric_barlow.district, "District 23", "held seat is District 23");
eq(D.eric_barlow.state, "Wyoming", "Wyoming");

eq(win._pdxStateLegSeat("Wyoming", "statesenate", 23), "eric_barlow", "SD23 resolves to eric_barlow");
eq(win._pdxStateLegSeat("Wyoming", "statesenate", "23"), "eric_barlow", "SD23 also resolves from the string '23'");
eq(win._pdxStateLegSeat("Wyoming", "statehouse", 23), "storer_wy", "HD23 is still Liz Storer, a different chamber");

const claim = win.pdxSeatClaim("eric_barlow", "statesenate", 23);
ok(claim !== "mismatch", `pdxSeatClaim does not hide Barlow from SD23 (got ${JSON.stringify(claim)})`);

const wy = win._pdxStatewideSeats("Wyoming");
eq(wy.governor, "mark_gordon", "Wyoming's sitting governor is still Mark Gordon");
ok(!wy.ambiguous, "Wyoming statewide seats are not ambiguous");
ok(wy.governor !== "eric_barlow", "Governor-elect is not seated as Governor");

// Exactly one sitting senator in SD23: walk the roster the same way the index does.
const seated = Object.keys(D).filter((pid) => {
  const r = D[pid];
  if (!r || !/^wyoming$/i.test(r.state || "")) return false;
  const office = r.heldOffice || r.office || "";
  const dist = String(r.heldDistrict || r.district || "");
  return /Wyoming State Senator/i.test(office) && /\b23\b/.test(dist);
});
eq(seated, ["eric_barlow"], "exactly one cmp-data row claims SD23 as a sitting senator");

eq(D.pearson_wy.name, "Laura Taliaferro", "pearson_wy display name is Laura Taliaferro");
eq(D.pearson_wy.office, "Wyoming State Senator", "pid and office stay the same");
eq(D.pearson_wy.district, "District 14", "SD14 is unchanged");

// The generated seat file agrees, and only Barlow sits in Senate 23.
const seats = {};
const sw = { window: { PDX_SEAT_ROSTER: seats, PDX_SEAT_ROSTER_STATES: {}, _pdxSeatRosterLanded() {} } };
sw.window = Object.assign(sw.window, sw);
vm.runInNewContext(R("roster-seats/wyoming.js"), { window: sw.window });
eq(seats.eric_barlow && seats.eric_barlow.office, "Wyoming State Senator", "wyoming.js lists Barlow as the sitting senator");
eq(seats.eric_barlow.district, "District 23", "wyoming.js seats him in District 23");
eq(seats.pearson_wy.name, "Laura Taliaferro", "wyoming.js uses the official Taliaferro name");
eq(seats.mark_gordon.office, "Governor", "wyoming.js still lists Mark Gordon as Governor");
const sd23 = Object.entries(seats).filter(([, r]) => r.office === "Wyoming State Senator" && /District 23/.test(r.district || ""));
eq(sd23.map(([pid]) => pid), ["eric_barlow"], "wyoming.js has exactly one sitting SD23 senator");

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
