#!/usr/bin/env node
// Sequential test suite for State 38: Alabama Legislature voting record
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const alBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-alabama-bills.json"), "utf8"));
const alVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/al-legislature-votes.json"), "utf8"));
const alAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/al-legislature-audit.json"), "utf8"));

const imapSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8"), imapSb);
const CANONICAL_ISSUES = new Set(Object.keys(imapSb.window.ISSUE_MAP || {}));

const cmpSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), cmpSb);
const activeAl = Object.entries(cmpSb.window.CMP_DATA || {}).filter(
  ([id, v]) =>
    v &&
    v.state === "Alabama" &&
    !v.former &&
    v.status !== "former" &&
    /^(Alabama State Senator|Alabama State Representative)$/i.test(v.office || "")
);
const ACTIVE_AL_IDS = new Set(activeAl.map(([id]) => id));
const ACTIVE_AL_SENATE = activeAl.filter(([id, v]) => /^Alabama State Senator$/i.test(v.office || ""));
const ACTIVE_AL_HOUSE = activeAl.filter(([id, v]) => /^Alabama State Representative$/i.test(v.office || ""));
const BILL_URL = /^https:\/\/alaleg\.gov\/legislation\/[HS]B\d+-(2025RS|2026RS|2026SS1)$/;
const SESSIONS = new Set(["2025RS", "2026RS", "2026SS1"]);

const tmpOut = path.join(os.tmpdir(), "al-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/al-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const alMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ✓ " + name);
}

console.log("Testing Alabama Legislature voting record (State 38)...");

test("vr-alabama-bills.json has 20 curated enacted 2025-2026 Alabama Acts with zero bill weights and canonical issue keys", () => {
  assert.equal(alBills.state, "AL");
  assert.equal(alBills.stateName, "Alabama");
  assert.equal(alBills.legislature, "Alabama Legislature");
  assert.equal(alBills.session, "2025-2026 Regular Sessions and 2026 First Special Session");
  assert.equal(alBills.bills.length, 20);
  assert.equal(ACTIVE_AL_IDS.size, 3);
  assert.equal(ACTIVE_AL_SENATE.length, 3);
  assert.equal(ACTIVE_AL_HOUSE.length, 0);
  assert.deepEqual([...ACTIVE_AL_IDS].sort(), ["bobby_singleton", "garlan_gudger", "steve_livingston"]);

  const forbidden = new Set(["weight", "weightLevel", "isPrimary", "primary"]);
  const seenBills = new Set();
  for (const b of alBills.bills) {
    assert.ok(alMod.alMappingOk(b), "alMappingOk failed for " + b.session + " " + b.bill);
    assert.match(b.bill, /^[HS]B \d+$/);
    assert.ok(SESSIONS.has(b.session), "bad session " + b.session);
    assert.match(b.outcome, /^Enacted \((signed by Governor [A-Z][a-z]+ \d{1,2}, \d{4}|proposed constitutional amendment submitted to voters); Act \d{4}-\d+\)$/);
    assert.match(b.sourceUrl, BILL_URL);
    assert.ok(b.sourceUrl.endsWith("-" + b.session), "sourceUrl session " + b.bill);
    const key = b.session + "|" + b.bill;
    assert.ok(!seenBills.has(key), "duplicate bill " + key);
    seenBills.add(key);
    for (const k of Object.keys(b)) assert.ok(!forbidden.has(k), "forbidden bill field " + k);
    for (const iss of b.issues) {
      assert.deepEqual(Object.keys(iss).sort(), ["issueKey", "rationale", "supportMeaning"]);
      assert.ok(CANONICAL_ISSUES.has(iss.issueKey), "non-canonical issueKey in ISSUE_MAP: " + iss.issueKey);
    }
  }
  assert.ok(!/"(weight|weightLevel|isPrimary)"\s*:/.test(JSON.stringify(alBills)));
  const bySession = {};
  for (const b of alBills.bills) bySession[b.session] = (bySession[b.session] || 0) + 1;
  assert.deepEqual(bySession, { "2025RS": 10, "2026RS": 8, "2026SS1": 2 });
});

test("alMappingOk rejects non-official URLs, other-style refs and extra issue fields (including weights)", () => {
  const sample = structuredClone(alBills.bills[0]);
  assert.equal(alMod.alMappingOk(sample), true);
  assert.equal(alMod.alMappingOk({ ...sample, sourceUrl: "https://example.com/HB202" }), false);
  assert.equal(alMod.alMappingOk({ ...sample, sourceUrl: "https://legilist.com/states/alabama/bill/2025RS/hb-202/" }), false);
  assert.equal(alMod.alMappingOk({ ...sample, sourceUrl: "https://wapp.capitol.tn.gov/apps/BillInfo/Default?BillNumber=SB1004&ga=114" }), false);
  assert.equal(alMod.alMappingOk({ ...sample, bill: "AB 202" }), false);
  assert.equal(alMod.alMappingOk({ ...sample, issues: [{ ...sample.issues[0], weight: 2 }] }), false);
  assert.equal(alMod.alMappingOk({ ...sample, issues: [{ ...sample.issues[0], isPrimary: true }] }), false);
  const votes = "https://alaleg.gov/legislation/SB1-2026SS1";
  assert.equal(alMod.alVotesUrl(votes, sample.sourceUrl), votes);
  assert.equal(alMod.alVotesUrl("https://example.com/vote", sample.sourceUrl), sample.sourceUrl);
});

test("alLopsided enforces strict 10% minority threshold", () => {
  assert.equal(alMod.alLopsided([91, 9, 0]), true);
  assert.equal(alMod.alLopsided([90, 10, 0]), false);
  assert.equal(alMod.alLopsided([26, 3, 0]), false);
  assert.equal(alMod.alLopsided([26, 4, 0]), false);
  assert.equal(alMod.alLopsided([101, 0, 0]), true);
  assert.equal(alMod.alLopsided([0, 0, 0]), true);
});

test("al-legislature-audit.json verifies all 3 active profiled AL senators, SOS Act numbers, and allTalliesVerified", () => {
  assert.equal(alAudit.state, "AL");
  assert.equal(alAudit.allTalliesVerified, true);
  assert.deepEqual(alAudit.unrecognizedNames, []);
  assert.deepEqual(alAudit.ambiguousNames, []);
  assert.equal(alAudit.counts.curatedBills, 20);
  assert.equal(alAudit.counts.selectedRolls, 40);
  assert.equal(alAudit.counts.countingRolls, 33);
  assert.equal(alAudit.counts.senateRolls, 20);
  assert.equal(alAudit.counts.houseRolls, 13);
  assert.equal(alAudit.counts.lopsidedRollsSkipped, 7);
  assert.equal(alAudit.counts.activeSenateRoster, 3);
  assert.equal(alAudit.counts.matchedActiveSenators, 3);
  assert.equal(alAudit.counts.activeHouseRoster, 0);
  assert.equal(alAudit.counts.activeProfiledLegislators, 3);
  assert.equal(alAudit.counts.matchedActiveProfiledLegislators, 3);
  const nonRosterRows = [...alAudit.nonRosterVoters.senate, ...alAudit.nonRosterVoters.house].reduce((a, x) => a + x.votes, 0);
  assert.equal(alAudit.counts.totalChamberVoteRows, alAudit.counts.matchedActiveVoteRows + nonRosterRows);
  assert.deepEqual(alAudit.unmatchedActiveRoster.senate, []);
  assert.deepEqual(alAudit.unmatchedActiveRoster.house, []);
  assert.ok(alAudit.nonRosterVoters.senate.every((x) => /^unprofiled sitting senator/.test(x.kind) && x.votes > 0));
  assert.ok(alAudit.nonRosterVoters.house.every((x) => /^unprofiled sitting representative/.test(x.kind) && x.votes > 0));
  assert.ok(alAudit.nonRosterVoters.house.length > 100);
  for (const id of ACTIVE_AL_IDS) {
    const p = alAudit.profiledLegislators[id];
    assert.ok(p && p.rollCalls === 20, "profiled senator missing from audit: " + id);
    assert.equal(p.yes + p.no + p.notVoting, 20);
  }
  assert.equal(alAudit.actVerification.acts.length, 20);
  for (const a of alAudit.actVerification.acts) {
    const b = alBills.bills.find((x) => x.bill === a.bill && x.session === a.session);
    assert.ok(b && b.outcome.endsWith(a.act + ")"), "Act mismatch " + a.bill);
  }
  assert.equal(alAudit.actVerification.acts.find((a) => a.bill === "SB 5").sosSignedByGovernor, "No");
  assert.equal(alAudit.rollVerification.length, 40);
  assert.ok(alAudit.rollVerification.every((r) => r.verified === true));
  const restored = alAudit.rollVerification.filter((r) => r.restoredUnlistedVotes);
  assert.deepEqual(restored.map((r) => r.voteId).sort(), ["vote-hb2-h536", "vote-hb250-h395"]);
  assert.ok(restored.every((r) => r.restoredUnlistedVotes.length === 1 && r.restoredUnlistedVotes[0].name === "Kristin Nelson"));
  assert.ok(
    alAudit.rollVerification.every(
      (r) =>
        r.officialTally[0] === r.recomputedTally[0] &&
        r.officialTally[1] === r.recomputedTally[1] &&
        r.officialTally[2] === r.recomputedTally[2] &&
        r.memberRows === r.officialTally[0] + r.officialTally[1] + r.officialTally[2] &&
        (r.chamber === "S" || r.chamber === "H") &&
        BILL_URL.test(r.votesUrl) &&
        /Third Time and Pass|Concur In and Adopt|Conference Committee Report/i.test(r.motion) &&
        !/Budget Isolation|Table|Cosponsor|Debate/i.test(r.motion)
    )
  );
  const lopsided = alAudit.rollVerification.filter((r) => r.lopsided);
  assert.equal(lopsided.length, 7);
  assert.ok(lopsided.every((r) => r.chamber === "H"));
});

test("selected roll calls follow the verified later concurrence and conference committee report choices", () => {
  const find = (s, b, c) => alVotes.rolls.find((r) => r.s === s && r.b === b && r.c === c);
  for (const [b, d, t] of [["HB 445", "2025-05-06", [60, 27, 16]], ["HB 8", "2025-05-06", [52, 43, 8]]]) {
    const r = find("2025RS", b, "H");
    assert.equal(r.d, d, b);
    assert.deepEqual(r.t, t, b);
    assert.match(r.m, /Concur In and Adopt/, b);
  }
  assert.equal(find("2025RS", "HB 202", "H").d, "2025-05-14");
  assert.match(find("2025RS", "HB 202", "H").m, /Concur In and Adopt/);
  // Lopsided House roll calls are not written as counting rolls.
  for (const [s, b] of [["2025RS", "SB 63"], ["2026RS", "HB 580"], ["2026RS", "HB 250"], ["2026RS", "SB 199"], ["2025RS", "HB 357"], ["2025RS", "HB 165"], ["2025RS", "HB 141"]]) {
    assert.equal(find(s, b, "H"), undefined, s + " " + b + " House should be skipped as lopsided");
    const sr = find(s, b, "S");
    assert.ok(sr && !alMod.alLopsided(sr.t), s + " " + b + " Senate should count");
  }
  assert.equal(alVotes.rolls.length, 33);
  assert.ok(alVotes.rolls.every((r) => !/Budget Isolation|Table|Cosponsor|Debate/i.test(r.m || "")));
  assert.ok(alVotes.rolls.every((r) => SESSIONS.has(r.s) && r.r === "Passed"));
});

test("alCountingRolls returns all 33 counting floor roll calls, all contested, and every voter ID is an active AL senator", () => {
  const counting = alMod.alCountingRolls(alVotes, alBills);
  assert.equal(counting.size, 33);
  assert.equal(alVotes.rolls.length, 33);
  assert.equal(alVotes.rolls.filter((r) => r.c === "S").length, 20);
  assert.equal(alVotes.rolls.filter((r) => r.c === "H").length, 13);
  for (const [idx] of counting) {
    const r = alVotes.rolls[idx];
    assert.equal(alMod.alLopsided(r.t), false);
    const vals = Object.values(r.v);
    assert.ok(vals.every((c) => c === "Y" || c === "N" || c === "A"));
    for (const pid of Object.keys(r.v)) assert.ok(ACTIVE_AL_IDS.has(pid), "non-active AL voter ID in roll: " + pid);
    if (Object.keys(r.v).length) assert.equal(r.c, "S", "only Senate rolls can carry profiled AL voters");
  }
  const voters = new Set(alVotes.rolls.flatMap((r) => Object.keys(r.v)));
  assert.deepEqual([...voters].sort(), ["bobby_singleton", "garlan_gudger", "steve_livingston"]);
});

test("alStateRecordFrom builds accurate StateRecord for the three profiled Alabama senators", () => {
  for (const id of ["bobby_singleton", "garlan_gudger", "steve_livingston"]) {
    const rec = alMod.alStateRecordFrom(alVotes, alBills, id);
    assert.ok(rec && rec.total >= 15, "expected " + id + " to have >= 15 Senate Yes/No votes");
    assert.equal(rec.state, "AL");
    assert.equal(rec.stateName, "Alabama");
    assert.equal(rec.label, "State record (Alabama Legislature)");
    assert.ok(rec.votes.every((v) => v.chamber === "senate" && v.chamberLabel === "Alabama Senate"));
    assert.ok(rec.votes.every((v) => BILL_URL.test(v.sourceUrl)));
    assert.ok(rec.votes.every((v) => v.position === "yea" || v.position === "nay"));
    assert.ok(rec.votes.every((v) => v.key.startsWith("AL-")));
  }
  const singleton = alMod.alStateRecordFrom(alVotes, alBills, "bobby_singleton");
  assert.ok(singleton.votes.some((v) => v.position === "nay"), "Sen. Singleton cast No votes in this set");
  assert.equal(alMod.alStateRecordFrom(alVotes, alBills, "chris_welch"), null);
});

test("alAttachStateRecordFrom builds full StateVotesPage for AL senator and leaves non-AL untouched", () => {
  const page = alMod.alAttachStateRecordFrom(alVotes, alBills, null, "garlan_gudger", { page: 1, pageSize: 20 });
  assert.ok(page && page.stateRecord);
  assert.equal(page.kind, "state-legislature-votes");
  assert.equal(page.total, page.stateRecord.total);
  assert.equal(page.items.length, Math.min(20, page.total));
  assert.equal(page.items[0].state, "AL");
  assert.equal(page.items[0].chamberLabel, "Alabama Senate");
  assert.equal(page.items[0].counted, true);
  assert.ok(page.items[0].countsToward.length >= 1);

  const untouched = { kind: "other", total: 0, items: [] };
  assert.strictEqual(alMod.alAttachStateRecordFrom(alVotes, alBills, untouched, "chris_welch", { page: 1, pageSize: 20 }), untouched);
});

test("voting-record function wires the Alabama State record as the outermost wrapper directly around Tennessee", () => {
  const fn = fs.readFileSync(path.join(ROOT, "netlify/functions/voting-record.mts"), "utf8");
  assert.match(fn, /import \{ alAttachStateRecord \} from "\.\.\/lib\/al-legislature-votes\.js";/);
  // Balanced parentheses across the chain (ignoring comments and strings), and the
  // chain closes with politicianId, params);
  const start = fn.indexOf("wyStateVotesPage(", fn.indexOf("async function getMemberStateVotes"));
  const end = fn.indexOf("return new Response", start);
  const seg = fn.slice(start, end).replace(/\/\/[^\n]*/g, "").replace(/"(?:[^"\\]|\\.)*"/g, '""');
  let depth = 0;
  for (const ch of seg) { if (ch === "(") depth++; else if (ch === ")") depth--; assert.ok(depth >= 0); }
  assert.equal(depth, 0, "state-votes chain parentheses are balanced");
  assert.match(seg.trim(), /politicianId, params\);$/);
  const calls = [...seg.matchAll(/(\w+AttachStateRecord|\w+StateVotesPage)\(/g)].map((m) => m[1]);
  // Alabama wraps the previous outermost state (Tennessee) directly.
  assert.match(fn, /alAttachStateRecord\(\s*(\/\/[^\n]*\n\s*)*tnAttachStateRecord\(/);
  const ai = calls.indexOf("alAttachStateRecord"), ti = calls.indexOf("tnAttachStateRecord");
  assert.ok(ai >= 0 && ti === ai + 1, "alAttachStateRecord directly wraps tnAttachStateRecord: " + calls.slice(Math.max(0, ai - 1), ai + 3));
  assert.ok(calls.indexOf("tnAttachStateRecord") < calls.indexOf("ilAttachStateRecord"));
});

console.log("\nPassed " + pass + "/" + pass + " Alabama Legislature voting record tests.");
