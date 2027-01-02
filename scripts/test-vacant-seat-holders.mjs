#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-vacant-seat-holders.mjs — a seat whose holder left office (Former) and
// has no successor seated yet is VACANT, and its old threads stay readable.
//
//   node scripts/test-vacant-seat-holders.mjs
// ─────────────────────────────────────────────────────────────────────────────
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { makeSandbox } from "./gen-hero-showcase.mjs";
import { rollHolders, holderFor, previousFor, threadFor } from "../netlify/lib/general-room-core.mjs";
import { SEAT_HOLDERS } from "../netlify/lib/seat-holders.mjs";
import { COMPOSER_SEATS } from "../netlify/lib/district-board-voice-core.mjs";
import { seatsForPid } from "../netlify/lib/district-letter-core.mjs";
import { rosterHolders, formerPids } from "./gen-seat-holders.mjs";

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, m + " — expected " + JSON.stringify(b) + ", got " + JSON.stringify(a));
const J = (x) => JSON.stringify(x);

// ── 1 · rollHolders ─────────────────────────────────────────────────────────
{
  const prev = {
    a: { pid: "gone_a", name: "Gone A", previous: [] },
    b: { pid: "stays_b", name: "Stays B", previous: [] },
    c: { pid: "gone_c", name: "Gone C", previous: [{ pid: "older_c", name: "Older C" }, { pid: "gone_c", name: "Gone C" }] },
    d: { pid: "old_d", name: "Old D", previous: [] },
  };
  const former = new Set(["gone_a", "gone_c"]);
  const leftOffice = (pid) => former.has(pid);
  const now = { d: { pid: "new_d", name: "New D" } };
  const t = rollHolders(prev, now, { leftOffice });
  eq(J(t.a), J({ pid: null, name: null, previous: [{ pid: "gone_a", name: "Gone A" }] }), "a Former holder with no successor leaves the seat vacant, first in previous");
  eq(J(t.b), J(prev.b), "a seat the roster no longer names whose holder still sits is untouched");
  eq(J(t.c.previous.map((h) => h.pid)), J(["gone_c", "older_c"]), "the departed holder goes to the front of previous, deduped");
  eq(t.c.pid, null, "…and that seat is vacant");
  eq(J(t.d), J({ pid: "new_d", name: "New D", previous: [{ pid: "old_d", name: "Old D" }] }), "a successor still rolls the outgoing holder into previous");
  const again = rollHolders(t, now, { leftOffice });
  eq(J(again), J(t), "rolling a vacant table again changes nothing");
  const plain = rollHolders(prev, now);
  eq(J(plain.a), J(prev.a), "without leftOffice the old behaviour is kept");
  const back = rollHolders(t, { ...now, a: { pid: "succ_a", name: "Succ A" } }, { leftOffice });
  eq(J(back.a), J({ pid: "succ_a", name: "Succ A", previous: [{ pid: "gone_a", name: "Gone A" }] }), "a successor seated later takes the vacant seat, history kept");
  const returns = rollHolders(t, { ...now, a: { pid: "gone_a", name: "Gone A" } }, { leftOffice });
  eq(J(returns.a.previous), J([]), "a holder who returns to the seat is not their own predecessor");

  // ── 2 · reads on a vacant seat ──
  eq(holderFor("a", t), null, "holderFor() is null for a vacant seat");
  eq(J(previousFor("a", t)), J([{ pid: "gone_a", name: "Gone A" }]), "previousFor() still lists the departed holder");
  eq(J(threadFor("a", "", t)), J({ pid: "gone_a", name: "Gone A", current: false }), "threadFor() opens the newest previous thread of a vacant seat, read-only");
  eq(J(threadFor("a", "gone_a", t)), J({ pid: "gone_a", name: "Gone A", current: false }), "…and the departed holder's thread by pid");
  eq(J(threadFor("c", "older_c", t)), J({ pid: "older_c", name: "Older C", current: false }), "…and an older previous holder's thread by pid");
  eq(threadFor("zz", "", t), null, "an unknown seat still has no thread");
  eq(threadFor("e", "", { e: { pid: null, name: null, previous: [] } }), null, "a vacant seat with no history has no thread");
  eq(J(threadFor("d", "", t)), J({ pid: "new_d", name: "New D", current: true }), "a seated seat still opens its sitting member");
}

// ── 3 · the generated table ─────────────────────────────────────────────────
{
  const win = makeSandbox();
  const ctx = vm.createContext(win);
  vm.runInContext(readFileSync("cmp-data.js", "utf8"), ctx, { filename: "cmp-data.js" });
  const RO = win.CMP_DATA || {};
  const now = rosterHolders();
  const former = formerPids();
  const vacant = Object.entries(SEAT_HOLDERS).filter(([, h]) => !h.pid);
  const byState = {};
  for (const [seat, h] of vacant) {
    const st = seat.slice(0, 2);
    const kind = /-state(?:house|senate)-/.test(seat) ? "state" : "federal";
    byState[kind] = (byState[kind] || 0) + 1;
    byState[st + " " + kind] = (byState[st + " " + kind] || 0) + 1;
    ok(h.name === null, seat + ": a vacant seat has no name");
    ok(!now[seat], seat + ": a vacant seat has no sitting member in the roster");
    ok(!COMPOSER_SEATS[seat], seat + ": a vacant seat has no composer board");
    ok(Array.isArray(h.previous) && h.previous.length > 0, seat + ": a vacant seat keeps its previous holders");
    const last = h.previous[0];
    ok(last && former.has(last.pid), seat + ": the newest previous holder left office (Former)");
    eq(holderFor(seat), null, seat + ": holderFor() is null");
    const th = threadFor(seat, last && last.pid);
    ok(th && th.pid === last.pid && th.current === false, seat + ": the departed holder's thread stays readable");
    for (const p of h.previous) ok(seatsForPid(p.pid).every((k) => k !== seat), seat + ": District Letters never ties " + p.pid + " to the vacant seat");
  }
  eq(byState.state, 62, "62 former state seats are vacant");
  eq(byState["me state"], 55, "…55 in Maine");
  eq(byState["nv state"], 6, "…6 in Nevada");
  eq(byState["mn state"], 1, "…1 in Minnesota");
  // Jan. 3, 2027: CA-34 and CO-4 gained new members. Old senator-specific boards
  // become historical when those senators leave. TX-37 is held by Greg Casar,
  // whose leadership title does not change his district seat.
  eq(byState.federal, 20, "20 former federal seats are vacant");
  for (const s of ["oh-us-senate-jon_husted", "ok-us-senate-alan_armstrong", "sc-us-senate-graham"]) ok(SEAT_HOLDERS[s] && SEAT_HOLDERS[s].pid === null, s + " is vacant");
  for (const [s, pid] of [["ca-house-34", "angela_torres"], ["co-house-4", "eileen_laubacher"], ["tx-house-37", "casar"]]) ok(SEAT_HOLDERS[s] && SEAT_HOLDERS[s].pid === pid, s + " has its Jan. 3, 2027 member");
  const stillFormer = Object.entries(SEAT_HOLDERS).filter(([, h]) => h.pid && former.has(h.pid)).map(([s]) => s);
  eq(J(stillFormer), J([]), "no Former lawmaker is an active holder");
  for (const s of Object.keys(COMPOSER_SEATS)) ok(!!(SEAT_HOLDERS[s] && SEAT_HOLDERS[s].pid && RO[SEAT_HOLDERS[s].pid]), s + " names a sitting holder");
  let check = "";
  try { check = execFileSync("node", ["scripts/gen-seat-holders.mjs", "--check"], { encoding: "utf8" }); } catch (e) { check = String(e.stderr || e); }
  ok(/up to date/.test(check), "gen-seat-holders.mjs --check is clean");
  console.log("vacant seats:", J(byState));
}

if (failures.length) {
  console.error("\n   ✗ vacant seat holders: " + failures.length + " failed, " + passed + " passed");
  for (const f of failures.slice(0, 40)) console.error("     - " + f);
  process.exit(1);
}
console.log("\n   ✓ vacant seat holders: all " + passed + " assertions passed");
