#!/usr/bin/env node
// Sequential test suite for State 39: Arkansas General Assembly voting record
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const arBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-arkansas-bills.json"), "utf8"));
const arVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ar-legislature-votes.json"), "utf8"));
const arAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ar-legislature-audit.json"), "utf8"));

const imapSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8"), imapSb);
const CANONICAL_ISSUES = new Set(Object.keys(imapSb.window.ISSUE_MAP || {}));

const cmpSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), cmpSb);
const activeAr = Object.entries(cmpSb.window.CMP_DATA || {}).filter(
  ([id, v]) =>
    v &&
    v.state === "Arkansas" &&
    !v.former &&
    v.status !== "former" &&
    /^(Arkansas State Senator|Arkansas State Representative)$/i.test(v.office || "")
);
const ACTIVE_AR_IDS = new Set(activeAr.map(([id]) => id));
const ACTIVE_AR_SENATE = activeAr.filter(([id, v]) => /^Arkansas State Senator$/i.test(v.office || ""));
const ACTIVE_AR_HOUSE = activeAr.filter(([id, v]) => /^Arkansas State Representative$/i.test(v.office || ""));
const BILL_URL = /^https:\/\/arkleg\.state\.ar\.us\/Bills\/Detail\?id=[HS]B\d+&ddBienniumSession=2025%2F(2025R|2026S1)$/;
const VOTE_URL = /^https:\/\/arkleg\.state\.ar\.us\/Bills\/Votes\?id=[HS]B\d+&rcs=\d+&chamber=(Senate|House)&ddBienniumSession=2025%2F(2025R|2026S1)$/;
const SESSIONS = new Set(["2025R", "2026S1"]);
const SESSION_LABEL = "95th General Assembly (2025 Regular Session and 2026 First Extraordinary Session)";

const tmpOut = path.join(os.tmpdir(), "ar-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/ar-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const arMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ✓ " + name);
}

console.log("Testing Arkansas General Assembly voting record (State 39)...");

test("vr-arkansas-bills.json has 20 curated enacted 95th GA Arkansas Acts with zero bill weights and canonical issue keys", () => {
  assert.equal(arBills.state, "AR");
  assert.equal(arBills.stateName, "Arkansas");
  assert.equal(arBills.legislature, "Arkansas General Assembly");
  assert.equal(arBills.session, SESSION_LABEL);
  assert.equal(arBills.bills.length, 20);
  assert.equal(ACTIVE_AR_IDS.size, 133);
  assert.equal(ACTIVE_AR_SENATE.length, 33);
  assert.equal(ACTIVE_AR_HOUSE.length, 100);

  const forbidden = new Set(["weight", "weightLevel", "isPrimary", "primary"]);
  const seenBills = new Set();
  for (const b of arBills.bills) {
    assert.ok(arMod.arMappingOk(b), "arMappingOk failed for " + b.session + " " + b.bill);
    assert.match(b.bill, /^[HS]B \d+$/);
    assert.ok(SESSIONS.has(b.session), "bad session " + b.session);
    assert.equal(b.year, b.session === "2025R" ? 2025 : 2026);
    if (b.session === "2025R") assert.match(b.outcome, /^Enacted \(signed by Governor [A-Z][a-z]+ \d{1,2}, 2025; Act \d+ of 2025\)$/);
    else assert.match(b.outcome, /^Enacted \(signed by Governor [A-Z][a-z]+ \d{1,2}, 2026; Act \d+ of 2026, First Extraordinary Session\)$/);
    assert.match(b.sourceUrl, BILL_URL);
    assert.ok(b.sourceUrl.endsWith("2025%2F" + b.session), "sourceUrl session " + b.bill);
    assert.ok(b.sourceUrl.includes("id=" + b.bill.replace(/\s+/g, "") + "&"), "sourceUrl bill " + b.bill);
    const key = b.session + "|" + b.bill;
    assert.ok(!seenBills.has(key), "duplicate bill " + key);
    seenBills.add(key);
    for (const k of Object.keys(b)) assert.ok(!forbidden.has(k), "forbidden bill field " + k);
    for (const iss of b.issues) {
      assert.deepEqual(Object.keys(iss).sort(), ["issueKey", "rationale", "supportMeaning"]);
      assert.ok(CANONICAL_ISSUES.has(iss.issueKey), "non-canonical issueKey in ISSUE_MAP: " + iss.issueKey);
    }
  }
  assert.ok(!/"(weight|weightLevel|isPrimary)"\s*:/.test(JSON.stringify(arBills)));
  const bySession = {};
  for (const b of arBills.bills) bySession[b.session] = (bySession[b.session] || 0) + 1;
  assert.deepEqual(bySession, { "2026S1": 1, "2025R": 19 });
});

test("arMappingOk rejects non-official URLs, other-style refs and extra issue fields (including weights)", () => {
  const sample = structuredClone(arBills.bills[0]);
  assert.equal(arMod.arMappingOk(sample), true);
  assert.equal(arMod.arMappingOk({ ...sample, sourceUrl: "https://example.com/HB1001" }), false);
  assert.equal(arMod.arMappingOk({ ...sample, sourceUrl: "https://legilist.com/states/arkansas/" }), false);
  assert.equal(arMod.arMappingOk({ ...sample, sourceUrl: "https://alaleg.gov/legislation/HB202-2025RS" }), false);
  assert.equal(arMod.arMappingOk({ ...sample, bill: "AB 1001" }), false);
  assert.equal(arMod.arMappingOk({ ...sample, issues: [{ ...sample.issues[0], weight: 2 }] }), false);
  assert.equal(arMod.arMappingOk({ ...sample, issues: [{ ...sample.issues[0], isPrimary: true }] }), false);
  const votes = "https://arkleg.state.ar.us/Bills/Votes?id=SB591&rcs=1108&chamber=Senate&ddBienniumSession=2025%2F2025R";
  assert.equal(arMod.arVotesUrl(votes, sample.sourceUrl), votes);
  assert.equal(arMod.arVotesUrl(sample.sourceUrl, "x"), sample.sourceUrl);
  assert.equal(arMod.arVotesUrl("https://example.com/vote", sample.sourceUrl), sample.sourceUrl);
});

test("arLopsided enforces strict 10% minority threshold", () => {
  assert.equal(arMod.arLopsided([91, 9, 0]), true);
  assert.equal(arMod.arLopsided([90, 10, 0]), false);
  assert.equal(arMod.arLopsided([27, 3, 0]), false);
  assert.equal(arMod.arLopsided([27, 4, 0]), false);
  assert.equal(arMod.arLopsided([35, 0, 0]), true);
  assert.equal(arMod.arLopsided([0, 0, 0]), true);
});

test("ar-legislature-audit.json verifies 130 of 133 active profiled AR legislators, official Act numbers, and allTalliesVerified", () => {
  assert.equal(arAudit.state, "AR");
  assert.equal(arAudit.allTalliesVerified, true);
  assert.deepEqual(arAudit.unrecognizedNames, []);
  assert.deepEqual(arAudit.ambiguousNames, []);
  assert.equal(arAudit.counts.curatedBills, 20);
  assert.equal(arAudit.counts.selectedRolls, 40);
  assert.equal(arAudit.counts.countingRolls, 40);
  assert.equal(arAudit.counts.senateRolls, 20);
  assert.equal(arAudit.counts.houseRolls, 20);
  assert.equal(arAudit.counts.lopsidedRollsSkipped, 0);
  assert.equal(arAudit.counts.totalChamberVoteRows, 2699);
  assert.equal(arAudit.counts.matchedActiveVoteRows, 2562);
  assert.equal(arAudit.counts.activeSenateRoster, 33);
  assert.equal(arAudit.counts.matchedActiveSenators, 32);
  assert.equal(arAudit.counts.activeHouseRoster, 100);
  assert.equal(arAudit.counts.matchedActiveHouse, 98);
  assert.equal(arAudit.counts.activeProfiledLegislators, 133);
  assert.equal(arAudit.counts.matchedActiveProfiledLegislators, 130);
  const nonRosterRows = [...arAudit.nonRosterVoters.senate, ...arAudit.nonRosterVoters.house].reduce((a, x) => a + x.votes, 0);
  assert.equal(nonRosterRows, 137);
  assert.equal(arAudit.counts.totalChamberVoteRows, arAudit.counts.matchedActiveVoteRows + nonRosterRows);
  assert.deepEqual(arAudit.unmatchedActiveRoster.senate, ["wilson_ar"]);
  assert.deepEqual([...arAudit.unmatchedActiveRoster.house].sort(), ["kara_armas_ar", "teeter_ar"]);
  assert.deepEqual(arAudit.nonRosterVoters.senate.map((x) => x.name), [
    "Ben Gilmore (SD 1)", "Fredrick J. Love (SD 15)", "Gary Stubblefield (SD 26)", "Jonathan Dismang (SD 18)",
  ]);
  assert.deepEqual(arAudit.nonRosterVoters.house.map((x) => x.name), [
    "Austin McCollum (HD 8)", "Carlton Wing (HD 70)", "Stan Berry (HD 44)",
  ]);
  assert.deepEqual(arAudit.unprofiledSeats.seats.map((s) => s.seat), ["SD 15", "SD 18"]);
  assert.equal(arAudit.actVerification.acts.length, 20);
  for (const a of arAudit.actVerification.acts) {
    const b = arBills.bills.find((x) => x.bill === a.bill && x.session === a.session);
    assert.ok(b && b.outcome.includes("; " + a.act + " of "), "Act mismatch " + a.bill);
  }
  assert.equal(arAudit.rollVerification.length, 40);
  assert.ok(arAudit.rollVerification.every((r) => r.verified === true && r.lopsided === false));
  assert.ok(
    arAudit.rollVerification.every(
      (r) =>
        r.officialTallyTriple[0] === r.recomputedTally[0] &&
        r.officialTallyTriple[1] === r.recomputedTally[1] &&
        r.officialTallyTriple[2] === r.recomputedTally[2] &&
        r.officialTallyTriple[2] === r.officialTally.nonVoting + r.officialTally.present + r.officialTally.excused &&
        r.memberRows === r.officialTallyTriple[0] + r.officialTallyTriple[1] + r.officialTallyTriple[2] &&
        (r.chamber === "S" ? r.memberRows === 35 : r.memberRows >= 99 && r.memberRows <= 100) &&
        (r.chamber === "S" || r.chamber === "H") &&
        Math.min(r.officialTallyTriple[0], r.officialTallyTriple[1]) / (r.officialTallyTriple[0] + r.officialTallyTriple[1]) >= 0.1 &&
        VOTE_URL.test(r.votesUrl) &&
        r.votesUrl.includes("chamber=" + (r.chamber === "S" ? "Senate" : "House")) &&
        /^Read the third time and passed/.test(r.motion) &&
        !/EMERGENCY CLAUSE|EXPUNG|RECONSIDER/i.test(r.motion)
    )
  );
});

test("selected roll calls follow the verified later third reading choices", () => {
  const find = (s, b, c) => arVotes.rolls.find((r) => r.s === s && r.b === b && r.c === c);
  for (const [s, b, c, d, t, rcs] of [
    ["2025R", "SB 3", "S", "2025-02-12", [24, 6, 5], "180"],
    ["2025R", "SB 207", "S", "2025-02-26", [25, 9, 1], "339"],
    ["2025R", "SB 437", "S", "2025-04-16", [18, 14, 3], "1347"],
    ["2025R", "SB 591", "S", "2025-04-09", [29, 6, 0], "1108"],
    ["2025R", "HB 1365", "H", "2025-04-03", [60, 24, 16], "944"],
    ["2026S1", "HB 1001", "H", "2026-05-05", [79, 17, 3], "1695"],
    ["2026S1", "HB 1001", "S", "2026-05-06", [27, 6, 2], "1637"],
  ]) {
    const r = find(s, b, c);
    assert.ok(r, s + " " + b + " " + c);
    assert.equal(r.d, d, b);
    assert.deepEqual(r.t, t, b);
    assert.ok(r.vk.endsWith("_rcs" + rcs), b + " " + r.vk);
  }
  assert.equal(arVotes.rolls.length, 40);
  assert.ok(arVotes.rolls.every((r) => /^Read the third time and passed/.test(r.m || "")));
  assert.ok(arVotes.rolls.every((r) => SESSIONS.has(r.s) && r.r === "Passed" && VOTE_URL.test(r.u)));
  assert.equal(Object.keys(arVotes.bills).length, 20);
});

test("arCountingRolls returns all 40 counting floor roll calls, all contested, and every voter ID is an active AR legislator", () => {
  const counting = arMod.arCountingRolls(arVotes, arBills);
  assert.equal(counting.size, 40);
  assert.equal(arVotes.rolls.length, 40);
  for (const [idx] of counting) {
    const r = arVotes.rolls[idx];
    assert.equal(arMod.arLopsided(r.t), false);
    const vals = Object.values(r.v);
    assert.ok(vals.every((c) => c === "Y" || c === "N" || c === "A"));
    for (const pid of Object.keys(r.v)) assert.ok(ACTIVE_AR_IDS.has(pid), "non-active AR voter ID in roll: " + pid);
    const yes = vals.filter((c) => c === "Y").length, no = vals.filter((c) => c === "N").length;
    assert.ok(yes <= r.t[0] && no <= r.t[1]);
  }
  const voters = new Set(arVotes.rolls.flatMap((r) => Object.keys(r.v)));
  assert.equal(voters.size, 130);
  assert.equal(arVotes.rolls.reduce((a, r) => a + Object.keys(r.v).length, 0), 2562);
  for (const id of ACTIVE_AR_IDS) if (!["wilson_ar", "kara_armas_ar", "teeter_ar"].includes(id)) assert.ok(voters.has(id), "active profiled AR legislator missing: " + id);
  assert.ok(arVotes.rolls.filter((r) => r.v.holladay_ar).every((r) => r.c === "H" && r.s === "2026S1"));
  assert.ok(arVotes.rolls.filter((r) => r.v.simon_ar).every((r) => r.c === "S"));
});

test("arStateRecordFrom builds accurate StateRecord for Arkansas senators and representatives", () => {
  const hester = arMod.arStateRecordFrom(arVotes, arBills, "bart_hester");
  assert.ok(hester && hester.total >= 15, "expected Senate President Bart Hester to have >= 15 Senate Yes/No votes");
  assert.equal(hester.state, "AR");
  assert.equal(hester.stateName, "Arkansas");
  assert.equal(hester.label, "State record (Arkansas General Assembly)");
  assert.ok(hester.votes.every((v) => v.chamber === "senate" && v.chamberLabel === "Arkansas Senate"));
  const leding = arMod.arStateRecordFrom(arVotes, arBills, "greg_leding");
  assert.ok(leding && leding.total >= 15 && leding.votes.some((v) => v.position === "nay"));
  const shepherd = arMod.arStateRecordFrom(arVotes, arBills, "shepherd_ar");
  assert.ok(shepherd && shepherd.total >= 15, "expected Rep. Matthew Shepherd to have >= 15 House Yes/No votes");
  assert.ok(shepherd.votes.every((v) => v.chamber === "house" && v.chamberLabel === "Arkansas House"));
  for (const rec of [hester, leding, shepherd]) {
    assert.ok(rec.votes.every((v) => VOTE_URL.test(v.sourceUrl) && BILL_URL.test(v.digestUrl)));
    assert.ok(rec.votes.every((v) => v.position === "yea" || v.position === "nay"));
    assert.ok(rec.votes.every((v) => v.key.startsWith("AR-")));
  }
  assert.equal(arMod.arStateRecordFrom(arVotes, arBills, "wilson_ar"), null);
  assert.equal(arMod.arStateRecordFrom(arVotes, arBills, "chris_welch"), null);
});

test("arAttachStateRecordFrom builds full StateVotesPage for AR legislator and leaves non-AR untouched", () => {
  const page = arMod.arAttachStateRecordFrom(arVotes, arBills, null, "shepherd_ar", { page: 1, pageSize: 20 });
  assert.ok(page && page.stateRecord);
  assert.equal(page.kind, "state-legislature-votes");
  assert.equal(page.total, page.stateRecord.total);
  assert.equal(page.items.length, Math.min(20, page.total));
  assert.equal(page.items[0].state, "AR");
  assert.equal(page.items[0].chamberLabel, "Arkansas House");
  assert.equal(page.items[0].counted, true);
  assert.ok(page.items[0].countsToward.length >= 1);

  const untouched = { kind: "other", total: 0, items: [] };
  assert.strictEqual(arMod.arAttachStateRecordFrom(arVotes, arBills, untouched, "chris_welch", { page: 1, pageSize: 20 }), untouched);
});

test("voting-record function wires the Arkansas State record as the outermost wrapper", () => {
  const fn = fs.readFileSync(path.join(ROOT, "netlify/functions/voting-record.mts"), "utf8");
  assert.match(fn, /import \{ arAttachStateRecord \} from "\.\.\/lib\/ar-legislature-votes\.js";/);
  const start = fn.indexOf("wyStateVotesPage(", fn.indexOf("async function getMemberStateVotes"));
  const end = fn.indexOf("return new Response", start);
  const seg = fn.slice(start, end).replace(/\/\/[^\n]*/g, "").replace(/"(?:[^"\\]|\\.)*"/g, '""');
  let depth = 0;
  for (const ch of seg) { if (ch === "(") depth++; else if (ch === ")") depth--; assert.ok(depth >= 0); }
  assert.equal(depth, 0, "state-votes chain parentheses are balanced");
  assert.match(seg.trim(), /politicianId, params\);$/);
  const calls = [...seg.matchAll(/(\w+AttachStateRecord|\w+StateVotesPage)\(/g)].map((m) => m[1]);
  assert.equal(calls.filter((c) => c === "arAttachStateRecord").length, 1);
  const ai = calls.indexOf("arAttachStateRecord");
  const inner = calls[ai + 1];
  assert.ok(inner === "tnAttachStateRecord" || inner === "alAttachStateRecord", "Arkansas wraps Tennessee or Alabama directly: " + inner);
});

console.log("\nPassed " + pass + "/" + pass + " Arkansas General Assembly voting record tests.");
