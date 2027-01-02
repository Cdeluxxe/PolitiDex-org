#!/usr/bin/env node
/**
 * Tests for the Michigan State record (103rd Michigan Legislature, 2025–2026):
 *  - Roster audit (roster-seats/michigan.js: 38 Senators + 110 House members incl. Speaker & Democratic Leader)
 *  - db/vr-michigan-bills.json schema, canonical issue keys, legislature.mi.gov URLs, ZERO weights/levels/primary labels
 *  - db/mi-legislature-votes.json exact tallies, every voter on the Michigan roster, 0 departed rows
 *  - db/mi-legislature-audit.json 30/30 Tier 2 audit (15 House + 15 Senate, >=90% match, passed: true)
 *  - netlify/lib/mi-legislature-votes.ts runtime (miMappingOk, miLopsided, miCountingRolls, miAttachStateRecord)
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-michigan-bills.json"), "utf8"));
const votes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/mi-legislature-votes.json"), "utf8"));
const audit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/mi-legislature-audit.json"), "utf8"));
const issueKeys = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, "db/issue-keys.json"), "utf8")).keys);
const rosterSrc = fs.readFileSync(path.join(ROOT, "roster-seats/michigan.js"), "utf8");
const rosterRows = JSON.parse(rosterSrc.match(/var rows = (\{[\s\S]*?\n  \});/)[1]);
const HOUSE = ["Michigan State Representative", "State House Speaker", "State House Democratic Leader"];
const SENATE = ["Michigan State Senator", "State Senate Majority Leader"];

let pass = 0;
async function test(name, fn) {
  await fn();
  pass++;
  console.log("  ok  " + name);
}
const lopsided = (t) => Math.min(t[0], t[1]) / (t[0] + t[1]) < 0.1;

console.log("Michigan State record tests:");

await test("roster-seats/michigan.js has 38 Senators and 110 House members (incl. Speaker & Democratic Leader)", async () => {
  const sen = Object.entries(rosterRows).filter(([, r]) => r.state === "Michigan" && SENATE.includes(r.office));
  const rep = Object.entries(rosterRows).filter(([, r]) => r.state === "Michigan" && HOUSE.includes(r.office));
  assert.equal(sen.length, 38);
  assert.equal(rep.length, 110);
  assert.equal(rosterRows.matt_hall.office, "State House Speaker");
  assert.equal(rosterRows.ranjeev_puri.office, "State House Democratic Leader");
  // Jan. 1, 2027 changeover: Winnie Brinks left the Senate when her term ended
  // December 31, 2026, so she is no longer a roster-seats row. Same pid, she is
  // now Michigan's Lieutenant Governor and keeps her former Senate office.
  assert.equal(rosterRows.winnie_brinks, undefined, "Winnie Brinks is no longer a seated Michigan row");
  {
    const sb = {};
    sb.window = sb;
    (await import("node:vm")).runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), sb);
    const wb = sb.window.CMP_DATA.winnie_brinks;
    assert.equal(wb.office, "Lieutenant Governor");
    assert.equal(wb.termStart, "2027-01-01");
    assert.equal(wb.termEnd, undefined);
    assert.equal(wb.district, undefined);
    assert.equal(wb.heldOffice, "Former State Senate Majority Leader");
    assert.equal(wb.heldDistrict, "SD 29");
    assert.equal(sb.window.CMP_DATA.garlin_gilchrist.office, "Secretary of State");
  }
});

await test("db/vr-michigan-bills.json has 45 mapped bills, 5 documented _refused, canonical keys, and ZERO weights", async () => {
  assert.equal(bills.bills.length, 45);
  assert.equal(bills._refused.length, 5);
  const allowedFields = new Set(["issueKey", "supportMeaning", "rationale"]);
  const seen = new Set();
  for (const b of bills.bills) {
    assert.ok(/^(HB|SB) \d+$/.test(b.bill), "bad bill ref: " + b.bill);
    assert.ok(!seen.has(b.bill), "duplicate bill: " + b.bill);
    seen.add(b.bill);
    assert.ok(!bills._refused.some((x) => x.bill === b.bill), "refused bill mapped: " + b.bill);
    assert.ok(/^https:\/\/(?:www\.)?legislature\.mi\.gov\/Bills\/Bill\?ObjectName=\d{4}-(HB|SB)-\d{4}$/.test(b.sourceUrl), "sourceUrl must be legislature.mi.gov: " + b.sourceUrl);
    assert.ok(Array.isArray(b.issues) && b.issues.length > 0, "bill needs issues: " + b.bill);
    for (const iss of b.issues) {
      for (const k of Object.keys(iss)) assert.ok(allowedFields.has(k), "disallowed field (no weights/levels/primary): " + k + " on " + b.bill);
      assert.ok(issueKeys.has(iss.issueKey), "non-canonical issueKey: " + iss.issueKey + " on " + b.bill);
      assert.ok(/^(yea_supports|yea_opposes)$/.test(iss.supportMeaning), "bad supportMeaning on " + b.bill);
      assert.ok(typeof iss.rationale === "string" && iss.rationale.trim().length >= 20, "rationale too short on " + b.bill);
    }
  }
});

await test("no weight / weightLevel / isPrimary / primary field anywhere in Michigan JSON", async () => {
  const banned = new Set(["weight", "weightLevel", "isPrimary", "primary"]);
  const walk = (x, where) => {
    if (Array.isArray(x)) return x.forEach((y) => walk(y, where));
    if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) {
      assert.ok(!banned.has(k), "banned field " + k + " in " + where);
      walk(v, where);
    }
  };
  walk(bills, "vr-michigan-bills");
  walk(votes, "mi-legislature-votes");
  walk(audit, "mi-legislature-audit");
});

await test("db/mi-legislature-votes.json has 90 official roll calls (45 House + 45 Senate) with exact tallies", async () => {
  assert.equal(Object.keys(votes.bills).length, 45);
  assert.equal(votes.rolls.length, 90);
  assert.equal(votes.rolls.filter((r) => r.c === "H").length, 45);
  assert.equal(votes.rolls.filter((r) => r.c === "S").length, 45);
  const valid = {
    H: new Set(Object.entries(rosterRows).filter(([, r]) => r.state === "Michigan" && HOUSE.includes(r.office)).map(([id]) => id)),
    S: new Set(Object.entries(rosterRows).filter(([, r]) => r.state === "Michigan" && SENATE.includes(r.office)).map(([id]) => id)),
  };
  // Jan. 1, 2027 changeover. These rolls are the 2025-2026 session. A voter who
  // has since left (Former, term ended 2026-12-31) or who moved to the other
  // chamber or a statewide executive office is no longer a roster-seats row of
  // this chamber, but did cast these
  // votes. Count them for the chamber they voted in, and nobody else.
  {
    const vm = await import("node:vm");
    const sb = {};
    sb.window = sb;
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), sb);
    const D = sb.window.CMP_DATA;
    const isLeg = (o) => /Michigan State (Senator|Representative)|State House Speaker|State House Democratic Leader|State Senate Majority Leader|State Senate/i.test(o || "");
    const { SEAT_HOLDERS } = await import(pathToFileURL(path.join(ROOT, "netlify/lib/seat-holders.mjs")).href);
    for (const r of votes.rolls) for (const id of Object.keys(r.v)) {
      if (valid[r.c].has(id)) continue;
      const row = D[id];
      if (!row) continue;
      const left = /^Former /.test(row.office || "") && row.termEnd === "2026-12-31" && isLeg(row.office.replace(/^Former /, ""));
      const moved = row.termStart === "2027-01-01" && (valid.H.has(id) || valid.S.has(id));
      // A 2025-2026 legislator who moved to a statewide executive office keeps
      // the votes cast in the chamber recorded as their former held office.
      const held = String(row.heldOffice || "");
      const heldChamber = /^Former /.test(held) && /Senate/i.test(held) ? "S"
        : /^Former /.test(held) && /House/i.test(held) ? "H" : null;
      const toExecutive = row.state === "Michigan" && row.termStart === "2027-01-01"
        && !/^Former /.test(row.office || "") && isLeg(held.replace(/^Former /, ""))
        && heldChamber === r.c;
      // Former Michigan legislators elected to Congress on Jan. 3, 2027 keep
      // the 2025-2026 votes of the state chamber where seat history records them.
      const statePrefix = r.c === "H" ? "mi-statehouse-" : "mi-statesenate-";
      const toCongress = row.termStart === "2027-01-03"
        && String(row.state || "").startsWith("Michigan · MI-")
        && ["U.S. Representative", "U.S. Senator"].includes(row.office)
        && Object.entries(SEAT_HOLDERS).some(([seat, h]) => seat.startsWith(statePrefix)
          && (h.previous || []).some((prev) => prev.pid === id));
      if (left || moved || toExecutive || toCongress) valid[r.c].add(id);
    }
  }
  const perBill = new Map();
  const cast = { H: 0, S: 0 };
  for (const r of votes.rolls) {
    assert.ok(votes.bills[r.b], "roll bill missing from votes.bills: " + r.b);
    assert.ok(r.c === "H" || r.c === "S", "bad chamber");
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(r.d), "bad date: " + r.d);
    assert.ok(/^https:\/\/www\.legislature\.mi\.gov\/documents\/2025-2026\/journal\/(House|Senate)\/htm\/\d{4}-[HS]J-/.test(r.u), "bad journal url: " + r.u);
    assert.ok(r.u.includes("/journal/" + (r.c === "H" ? "House" : "Senate") + "/"), "journal chamber mismatch: " + r.u);
    perBill.set(r.b + "|" + r.c, (perBill.get(r.b + "|" + r.c) || 0) + 1);
    let y = 0, n = 0;
    for (const [id, code] of Object.entries(r.v)) {
      assert.ok(valid[r.c].has(id), "voter id not on Michigan roster: " + id + " (" + r.c + ")");
      if (code === "Y") y++;
      else if (code === "N") n++;
      else assert.fail("bad vote code: " + code);
    }
    assert.equal((r.departed || []).length, 0, "unexpected departed rows on " + r.b);
    assert.equal(y, r.t[0], "Yea tally mismatch on " + r.b + " " + r.c);
    assert.equal(n, r.t[1], "Nay tally mismatch on " + r.b + " " + r.c);
    cast[r.c] += y + n;
  }
  for (const b of bills.bills) for (const c of ["H", "S"]) assert.equal(perBill.get(b.bill + "|" + c), 1, "expected one " + c + " roll for " + b.bill);
  assert.equal(cast.H, 4616);
  assert.equal(cast.S, 1561);
  assert.equal(votes.rolls.filter((r) => lopsided(r.t)).length, 13, "13 one-chamber lopsided rolls are stored but skipped at read");
});

await test("db/mi-legislature-audit.json passes 30/30 Tier 2 official-source audit (>=90% match)", async () => {
  assert.equal(audit.state, "MI");
  assert.equal(audit.summary.passed, true);
  assert.equal(audit.tier2Criteria.passed, true);
  assert.equal(audit.sample.length, 30);
  assert.equal(audit.sample.filter((r) => r.chamber === "House").length, 15);
  assert.equal(audit.sample.filter((r) => r.chamber === "Senate").length, 15);
  assert.ok(audit.sample.every((r) => r.tallyVerified && r.unrecognized === 0));
  assert.ok(audit.sample.every((r) => r.tally[0] === r.billPageTally[0] && r.tally[1] === r.billPageTally[1]));
  assert.equal(audit.rosterMatch.fullDatasetMatchRatePct, 100);
  assert.equal(audit.rosterMatch.houseMatchedProfiles, 110);
  assert.equal(audit.rosterMatch.senateMatchedProfiles, 38);
});

// Bundle and runtime-test netlify/lib/mi-legislature-votes.ts
const tmpOut = path.join(os.tmpdir(), "test-mi-lib-" + Date.now() + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/mi-legislature-votes.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: tmpOut,
});
const mod = await import(pathToFileURL(tmpOut).href);
fs.unlinkSync(tmpOut);

await test("netlify/lib/mi-legislature-votes.ts runtime: miMappingOk rejects weights & non-official URLs", async () => {
  assert.equal(mod.miMappingOk(bills.bills[0]), true);
  assert.ok(bills.bills.every((b) => mod.miMappingOk(b)));
  const badWeight = structuredClone(bills.bills[0]);
  badWeight.issues[0].weight = 2;
  assert.equal(mod.miMappingOk(badWeight), false);
  const badPrimary = structuredClone(bills.bills[0]);
  badPrimary.issues[0].isPrimary = true;
  assert.equal(mod.miMappingOk(badPrimary), false);
  const badUrl = { ...bills.bills[0], sourceUrl: "https://example.com/bill" };
  assert.equal(mod.miMappingOk(badUrl), false);
});

await test("netlify/lib/mi-legislature-votes.ts runtime: miLopsided & miCountingRolls skip the 13 lopsided rolls", async () => {
  assert.equal(mod.miLopsided([105, 0, 5]), true);
  assert.equal(mod.miLopsided([91, 9, 0]), true);
  assert.equal(mod.miLopsided([90, 10, 0]), false);
  const counting = mod.miCountingRolls(votes, bills);
  assert.equal(counting.size, 77);
  for (const i of counting.keys()) assert.ok(!lopsided(votes.rolls[i].t));
});

await test("netlify/lib/mi-legislature-votes.ts runtime: miAttachStateRecord builds page for Speaker, Democratic Leader & Senate Majority Leader", async () => {
  for (const id of ["matt_hall", "ranjeev_puri", "winnie_brinks"]) {
    const p = mod.miAttachStateRecord(null, id, { page: 1, pageSize: 20 });
    assert.ok(p && p.stateRecord && p.stateRecord.state === "MI", "no Michigan record for " + id);
    assert.equal(p.stateRecord.label, "State record (Michigan Legislature)");
    assert.ok(p.stateRecord.votes.length >= 30, "expected >=30 counting votes for " + id + ", got " + p.stateRecord.votes.length);
    assert.ok(p.stateRecord.votes.every((v) => v.issues.every((x) => !("weight" in x) && !("isPrimary" in x) && !("weightLevel" in x) && !("primary" in x))));
    assert.ok(p.stateRecord.votes.every((v) => !lopsided([v.tally.yes, v.tally.no])));
    console.log("      " + id + ": " + p.stateRecord.votes.length + " counting votes");
  }
  // Non-Michigan politician returns null unchanged
  assert.equal(mod.miAttachStateRecord(null, "ryan_fecteau", { page: 1, pageSize: 20 }), null);
});

console.log("\n" + pass + " passed, 0 failed");
