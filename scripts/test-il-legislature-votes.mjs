#!/usr/bin/env node
// Sequential test suite for State 36: Illinois General Assembly voting record
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const ilBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-illinois-bills.json"), "utf8"));
const ilVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/il-legislature-votes.json"), "utf8"));
const ilAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/il-legislature-audit.json"), "utf8"));

const imapSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8"), imapSb);
const CANONICAL_ISSUES = new Set(Object.keys(imapSb.window.ISSUE_MAP || {}));

const cmpSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), cmpSb);
const LEADERS = { don_harmon: /^State Senate President$/i, chris_welch: /^State House Speaker$/i };
const activeIl = Object.entries(cmpSb.window.CMP_DATA || {}).filter(
  ([id, v]) =>
    v &&
    v.state === "Illinois" &&
    !v.former &&
    v.status !== "former" &&
    (/^(Illinois State Senator|Illinois State Representative)$/i.test(v.heldOffice || v.office || "") || (LEADERS[id] && LEADERS[id].test(v.office || "")))
);
const ACTIVE_IL_IDS = new Set(activeIl.map(([id]) => id));
const ACTIVE_IL_SENATE = activeIl.filter(([id, v]) => /^Illinois State Senator$/i.test(v.heldOffice || v.office || "") || id === "don_harmon");
const ACTIVE_IL_HOUSE = activeIl.filter(([id]) => !ACTIVE_IL_SENATE.some(([sid]) => sid === id));
const APPOINTEES = ["doody_il", "heitman_il"];

const tmpOut = path.join(os.tmpdir(), "il-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/il-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const ilMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ✓ " + name);
}

console.log("Testing Illinois General Assembly voting record (State 36)...");

test("vr-illinois-bills.json has 36 curated enacted 104th GA bills with zero bill weights and canonical issue keys", () => {
  assert.equal(ilBills.state, "IL");
  assert.equal(ilBills.stateName, "Illinois");
  assert.equal(ilBills.legislature, "Illinois General Assembly");
  assert.equal(ilBills.bills.length, 36);
  assert.equal(ACTIVE_IL_IDS.size, 177);
  assert.equal(ACTIVE_IL_SENATE.length, 59);
  assert.equal(ACTIVE_IL_HOUSE.length, 118);

  const forbidden = new Set(["weight", "weightLevel", "isPrimary", "primary"]);
  const seenBills = new Set();
  for (const b of ilBills.bills) {
    assert.ok(ilMod.ilMappingOk(b), "ilMappingOk failed for " + b.session + " " + b.bill);
    assert.match(b.bill, /^[HS]B \d+$/);
    assert.match(b.outcome, /^Enacted \(approved by Governor .*Public Act 104-\d{4}\)$/);
    const key = b.session + "|" + b.bill;
    assert.ok(!seenBills.has(key), "duplicate bill " + key);
    seenBills.add(key);
    for (const k of Object.keys(b)) assert.ok(!forbidden.has(k), "forbidden bill field " + k);
    for (const iss of b.issues) {
      assert.deepEqual(Object.keys(iss).sort(), ["issueKey", "rationale", "supportMeaning"]);
      assert.ok(CANONICAL_ISSUES.has(iss.issueKey), "non-canonical issueKey in ISSUE_MAP: " + iss.issueKey);
    }
  }
  assert.ok(!/"(weight|weightLevel|isPrimary)"\s*:/.test(JSON.stringify(ilBills)));
});

test("ilMappingOk rejects non-official URLs, Assembly-style refs and extra issue fields (including weights)", () => {
  const sample = structuredClone(ilBills.bills[0]);
  assert.equal(ilMod.ilMappingOk(sample), true);
  assert.equal(ilMod.ilMappingOk({ ...sample, sourceUrl: "https://example.com/SB8" }), false);
  assert.equal(ilMod.ilMappingOk({ ...sample, sourceUrl: "https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202520260SB8" }), false);
  assert.equal(ilMod.ilMappingOk({ ...sample, bill: "AB 8" }), false);
  assert.equal(ilMod.ilMappingOk({ ...sample, issues: [{ ...sample.issues[0], weight: 2 }] }), false);
  assert.equal(ilMod.ilMappingOk({ ...sample, issues: [{ ...sample.issues[0], isPrimary: true }] }), false);
  const votes = "https://ilga.gov/Documents/legislation/votehistory/104/house/10400HB2546_04082025_004000.pdf";
  assert.equal(ilMod.ilVotesUrl(votes, sample.sourceUrl), votes);
  assert.equal(ilMod.ilVotesUrl("https://example.com/vote.pdf", sample.sourceUrl), sample.sourceUrl);
});

test("ilLopsided enforces strict 10% minority threshold", () => {
  assert.equal(ilMod.ilLopsided([91, 9, 0]), true);
  assert.equal(ilMod.ilLopsided([90, 10, 0]), false);
  assert.equal(ilMod.ilLopsided([45, 9, 0]), false);
  assert.equal(ilMod.ilLopsided([106, 0, 0]), true);
  assert.equal(ilMod.ilLopsided([0, 0, 0]), true);
});

test("il-legislature-audit.json verifies 175/177 active profiled IL roster (59 Senate + 116 House), 2 post-session appointees, and allTalliesVerified", () => {
  assert.equal(ilAudit.state, "IL");
  assert.equal(ilAudit.allTalliesVerified, true);
  assert.deepEqual(ilAudit.unrecognizedNames, []);
  assert.deepEqual(ilAudit.ambiguousNames, []);
  assert.equal(ilAudit.counts.curatedBills, 36);
  assert.equal(ilAudit.counts.countingRolls, 72);
  assert.equal(ilAudit.counts.senateRolls, 36);
  assert.equal(ilAudit.counts.houseRolls, 36);
  assert.equal(ilAudit.counts.lopsidedRollsSkipped, 0);
  assert.equal(ilAudit.counts.activeSenateRoster, 59);
  assert.equal(ilAudit.counts.matchedActiveSenators, 59);
  assert.equal(ilAudit.counts.activeHouseRoster, 118);
  assert.equal(ilAudit.counts.matchedActiveHouse, 116);
  assert.equal(ilAudit.counts.activeProfiledLegislators, 177);
  assert.equal(ilAudit.counts.matchedActiveProfiledLegislators, 175);
  assert.deepEqual(ilAudit.unmatchedActiveRoster.senate, []);
  assert.deepEqual([...ilAudit.unmatchedActiveRoster.house].sort(), [...APPOINTEES].sort());
  assert.deepEqual(ilAudit.postSessionAppointees.members.map((m) => m.id).sort(), [...APPOINTEES].sort());
  assert.ok(ilAudit.postSessionAppointees.members.every((m) => m.votesInThisSet === 0));
  assert.equal(ilAudit.chamberChange.id, "jacobs_il");
  assert.equal(ilAudit.chamberChange.houseVoteRows, 36);
  assert.deepEqual(ilAudit.nonRosterVoters.senate.map((x) => x.name), ["Dale Fowler (SD 59)"]);
  assert.deepEqual(ilAudit.nonRosterVoters.house.map((x) => x.name), [
    "Harry Benton (HD 97)",
    "Martin Moylan (HD 55)",
    "Terra Costa Howard (HD 42)",
  ]);
  assert.ok(!JSON.stringify(ilAudit.nonRosterVoters).includes("Ford"), "La Shawn K. Ford is no longer a non-roster voter");
  assert.equal(ilAudit.rollVerification.length, 72);
  assert.ok(ilAudit.rollVerification.every((r) => r.verified === true));
  assert.ok(
    ilAudit.rollVerification.every(
      (r) =>
        r.officialTally[0] === r.recomputedTally[0] &&
        r.officialTally[1] === r.recomputedTally[1] &&
        r.officialTally[2] === r.recomputedTally[2] &&
        r.memberRows === (r.chamber === "S" ? 59 : 118) &&
        (r.chamber === "S" || r.chamber === "H") &&
        Math.min(r.officialTally[0], r.officialTally[1]) / (r.officialTally[0] + r.officialTally[1]) >= 0.1 &&
        /^https:\/\/ilga\.gov\/Documents\/legislation\/votehistory\/104\/(house|senate)\//.test(r.votesUrl)
    )
  );
});

test("selected roll calls follow the verified HB 1312, HB 3564 and HB 2546 choices", () => {
  const find = (b, c) => ilVotes.rolls.find((r) => r.b === b && r.c === c);
  const h1312 = find("HB 1312", "H");
  assert.equal(h1312.d, "2025-10-30");
  assert.deepEqual(h1312.t, [75, 32, 0]);
  assert.match(h1312.m, /Concurrence in Senate Amendments 1, 2, and 5/);
  assert.ok(!/SUSPEND/i.test(h1312.m));
  const h3564 = find("HB 3564", "H");
  assert.equal(h3564.d, "2026-04-08");
  assert.deepEqual(h3564.t, [64, 40, 0]);
  const h2546 = find("HB 2546", "H");
  assert.equal(h2546.d, "2025-04-08");
  assert.deepEqual(h2546.t, [74, 40, 0]);
  const byBill = new Map(ilBills.bills.map((b) => [b.bill, b]));
  assert.match(byBill.get("HB 1312").title, /Bivens/);
  assert.match(byBill.get("HB 3564").title, /move-in fee/);
  assert.ok(ilVotes.rolls.every((r) => !/SUSPEND|Motion/i.test(r.m || "")));
});

test("ilCountingRolls returns all 72 counting floor roll calls, all contested, and every voter ID is an active IL legislator", () => {
  const counting = ilMod.ilCountingRolls(ilVotes, ilBills);
  assert.equal(counting.size, 72);
  assert.equal(ilVotes.rolls.length, 72);
  assert.equal(ilVotes.rolls.filter((r) => r.c === "S").length, 36);
  assert.equal(ilVotes.rolls.filter((r) => r.c === "H").length, 36);
  for (const [idx] of counting) {
    const r = ilVotes.rolls[idx];
    assert.equal(ilMod.ilLopsided(r.t), false);
    assert.ok(r.c === "H" || r.c === "S");
    const vals = Object.values(r.v);
    assert.ok(vals.every((c) => c === "Y" || c === "N" || c === "A"));
    for (const pid of Object.keys(r.v)) assert.ok(ACTIVE_IL_IDS.has(pid), "non-active IL voter ID in roll: " + pid);
  }
  const voters = new Set(ilVotes.rolls.flatMap((r) => Object.keys(r.v)));
  assert.equal(voters.size, 175);
  for (const id of ACTIVE_IL_IDS) {
    if (APPOINTEES.includes(id)) assert.ok(!voters.has(id), "post-session appointee must have no votes: " + id);
    else assert.ok(voters.has(id), "active profiled IL legislator missing: " + id);
  }
  // Senate rolls never list Paul Jacobs (SD 59 was held by Dale Fowler); his votes are his 36 House roll calls.
  const jacobs = ilVotes.rolls.filter((r) => r.v.jacobs_il);
  assert.equal(jacobs.length, 36);
  assert.ok(jacobs.every((r) => r.c === "H"));
});

test("HD 8 Rep. La Shawn K. Ford (la_ford, on file as his IL-7 candidacy row) has his 36 House roll calls", () => {
  const rec = cmpSb.window.CMP_DATA.la_ford;
  assert.equal(rec.office, "U.S. House Candidate (IL-7)", "display office keeps his IL-7 candidacy");
  assert.equal(rec.candidate, true);
  assert.equal(rec.heldOffice, "Illinois State Representative");
  assert.equal(rec.heldDistrict, "HD 8");
  assert.ok(ACTIVE_IL_IDS.has("la_ford"));
  assert.ok(ACTIVE_IL_HOUSE.some(([id]) => id === "la_ford"));
  const rolls = ilVotes.rolls.filter((r) => Object.prototype.hasOwnProperty.call(r.v, "la_ford"));
  assert.equal(rolls.length, 36);
  assert.ok(rolls.every((r) => r.c === "H"), "Ford's votes are House roll calls");
  assert.ok(rolls.every((r) => /^https:\/\/ilga\.gov\/Documents\/legislation\/votehistory\/104\/house\//.test(r.u)));
  const codes = rolls.map((r) => r.v.la_ford);
  assert.equal(codes.filter((c) => c === "Y").length, 28);
  assert.equal(codes.filter((c) => c === "A").length, 8);
  assert.equal(codes.filter((c) => c === "N").length, 0);
  // The State record lists his Yes/No votes (28 Yea, 0 Nay); the 8 absent rows are not listed.
  const state = ilMod.ilStateRecordFrom(ilVotes, ilBills, "la_ford");
  assert.ok(state);
  assert.equal(state.total, 28);
  assert.equal(state.votes.length, 28);
  assert.ok(state.votes.every((v) => v.chamber === "house" && v.position === "yea"));
  const page = ilMod.ilAttachStateRecordFrom(ilVotes, ilBills, null, "la_ford", { page: 1, pageSize: 20 });
  assert.ok(page && page.stateRecord);
  assert.equal(page.stateRecord.total, 28);
  assert.equal(page.total, 28);
});

test("post-session appointees Scott Doody and Jessica Dixon Heitman honestly have 0 votes", () => {
  for (const id of APPOINTEES) {
    assert.ok(ACTIVE_IL_IDS.has(id));
    assert.equal(ilVotes.rolls.filter((r) => Object.prototype.hasOwnProperty.call(r.v, id)).length, 0);
    assert.equal(ilMod.ilStateRecordFrom(ilVotes, ilBills, id), null);
    const page = { kind: "other", total: 0, items: [] };
    assert.strictEqual(ilMod.ilAttachStateRecordFrom(ilVotes, ilBills, page, id, { page: 1, pageSize: 20 }), page);
  }
});

test("ilStateRecordFrom builds accurate StateRecord for Illinois senators, representatives and Paul Jacobs", () => {
  const harmon = ilMod.ilStateRecordFrom(ilVotes, ilBills, "don_harmon");
  assert.ok(harmon && harmon.total >= 30, "expected Senate President Don Harmon to have >= 30 Senate Yes/No votes");
  assert.equal(harmon.state, "IL");
  assert.equal(harmon.stateName, "Illinois");
  assert.equal(harmon.label, "State record (Illinois General Assembly)");
  assert.ok(harmon.votes.every((v) => v.chamber === "senate" && v.chamberLabel === "Illinois Senate"));
  assert.ok(harmon.votes.every((v) => /^https:\/\/ilga\.gov\//.test(v.sourceUrl)));
  assert.ok(harmon.votes.every((v) => v.position === "yea" || v.position === "nay"));

  const hills = ilMod.ilStateRecordFrom(ilVotes, ilBills, "hills_il");
  assert.ok(hills && hills.total >= 30, "expected Sen. Darby A. Hills to have >= 30 Senate Yes/No votes");

  const welch = ilMod.ilStateRecordFrom(ilVotes, ilBills, "chris_welch");
  assert.ok(welch && welch.total >= 30, "expected House Speaker Chris Welch to have >= 30 House Yes/No votes");
  assert.ok(welch.votes.every((v) => v.chamber === "house" && v.chamberLabel === "Illinois House"));

  const jacobs = ilMod.ilStateRecordFrom(ilVotes, ilBills, "jacobs_il");
  assert.ok(jacobs && jacobs.total >= 30, "expected Paul Jacobs to have >= 30 House Yes/No votes from his HD 118 service");
  assert.ok(jacobs.votes.every((v) => v.chamber === "house"));
});

test("ilAttachStateRecordFrom builds full StateVotesPage for IL legislator and leaves non-IL untouched", () => {
  const page = ilMod.ilAttachStateRecordFrom(ilVotes, ilBills, null, "chris_welch", { page: 1, pageSize: 20 });
  assert.ok(page && page.stateRecord);
  assert.equal(page.kind, "state-legislature-votes");
  assert.equal(page.total, page.stateRecord.total);
  assert.equal(page.items.length, 20);
  assert.equal(page.hasMore, true);
  assert.equal(page.items[0].state, "IL");
  assert.equal(page.items[0].chamberLabel, "Illinois House");
  assert.equal(page.items[0].counted, true);
  assert.ok(page.items[0].countsToward.length >= 1);

  const untouched = { kind: "other", total: 0, items: [] };
  assert.strictEqual(ilMod.ilAttachStateRecordFrom(ilVotes, ilBills, untouched, "non_il_rep", { page: 1, pageSize: 20 }), untouched);
});

test("voting-record function wires the Illinois State record after California", () => {
  const fn = fs.readFileSync(path.join(ROOT, "netlify/functions/voting-record.mts"), "utf8");
  assert.match(fn, /import \{ ilAttachStateRecord \} from "\.\.\/lib\/il-legislature-votes\.js";/);
  assert.match(fn, /ilAttachStateRecord\(\s*(\/\/[^\n]*\n\s*)*caAttachStateRecord\(/);
});

console.log("\nPassed " + pass + "/" + pass + " Illinois General Assembly voting record tests.");
