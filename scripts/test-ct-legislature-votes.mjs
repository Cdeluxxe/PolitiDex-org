#!/usr/bin/env node
// Sequential test suite for State 40: Connecticut General Assembly voting record
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const ctBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-connecticut-bills.json"), "utf8"));
const ctVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ct-legislature-votes.json"), "utf8"));
const ctAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ct-legislature-audit.json"), "utf8"));

const imapSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8"), imapSb);
const CANONICAL_ISSUES = new Set(Object.keys(imapSb.window.ISSUE_MAP || {}));

const cmpSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), cmpSb);
const activeCt = Object.entries(cmpSb.window.CMP_DATA || {}).filter(
  ([id, v]) =>
    v &&
    v.state === "Connecticut" &&
    !v.former &&
    v.status !== "former" &&
    (/^(Connecticut State Senator|Connecticut State Representative)$/i.test(v.office || "") || (id === "matt_ritter" && /^State House Speaker$/i.test(v.office || "")))
);
const ACTIVE_CT_IDS = new Set(activeCt.map(([id]) => id));
const ACTIVE_CT_SENATE = activeCt.filter(([id, v]) => /^Connecticut State Senator$/i.test(v.office || ""));
const ACTIVE_CT_HOUSE = activeCt.filter(([id, v]) => !/^Connecticut State Senator$/i.test(v.office || ""));
const BILL_URL = /^https:\/\/www\.cga\.ct\.gov\/asp\/cgabillstatus\/cgabillstatus\.asp\?selBillType=Bill&bill_num=[HS]B\d{5}&which_year=202[56]$/;
const VOTE_URL = /^https:\/\/www\.cga\.ct\.gov\/202[56]\/VOTE\/[HS]\/PDF\/202[56][HS]V-\d{5}-R00[HS]B\d{5}-[HS]V\.PDF$/;
const SESSIONS = new Set(["2025RS", "2025NovSS", "2026RS"]);
const SESSION_LABEL = "2025 Regular Session, November 2025 Special Session, and 2026 Regular Session";

const tmpOut = path.join(os.tmpdir(), "ct-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/ct-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const ctMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ✓ " + name);
}

console.log("Testing Connecticut General Assembly voting record (State 40)...");

test("vr-connecticut-bills.json has 20 curated enacted 2025-2026 Connecticut Public Acts with zero bill weights and canonical issue keys", () => {
  assert.equal(ctBills.state, "CT");
  assert.equal(ctBills.stateName, "Connecticut");
  assert.equal(ctBills.legislature, "Connecticut General Assembly");
  assert.equal(ctBills.session, SESSION_LABEL);
  assert.equal(ctBills.bills.length, 20);
  assert.equal(ACTIVE_CT_IDS.size, 4);
  assert.deepEqual([...ACTIVE_CT_IDS].sort(), ["bob_duff", "martin_looney", "matt_ritter", "stephen_harding"]);
  assert.equal(ACTIVE_CT_SENATE.length, 3);
  assert.equal(ACTIVE_CT_HOUSE.length, 1);

  const forbidden = new Set(["weight", "weightLevel", "isPrimary", "primary"]);
  const seenBills = new Set();
  for (const b of ctBills.bills) {
    assert.ok(ctMod.ctMappingOk(b), "ctMappingOk failed for " + b.session + " " + b.bill);
    assert.match(b.bill, /^[HS]B \d+$/);
    assert.ok(SESSIONS.has(b.session), "bad session " + b.session);
    assert.equal(b.year, b.session === "2026RS" ? 2026 : 2025);
    const pa = b.session === "2025NovSS" ? /Public Act 25-\d+, November 2025 Special Session\)$/ : new RegExp("Public Act " + (b.session === "2026RS" ? "26" : "25") + "-\\d+\\)$");
    assert.match(b.outcome, /^Enacted \(signed by Governor [A-Z][a-z]+ \d{1,2}, 202[56]; /);
    assert.match(b.outcome, pa, "outcome PA " + b.bill);
    assert.match(b.sourceUrl, BILL_URL);
    const [t, n] = b.bill.split(" ");
    assert.ok(b.sourceUrl.includes("bill_num=" + t + String(Number(n)).padStart(5, "0") + "&"), "sourceUrl bill " + b.bill);
    assert.ok(b.sourceUrl.endsWith("which_year=" + b.year), "sourceUrl year " + b.bill);
    const key = b.session + "|" + b.bill;
    assert.ok(!seenBills.has(key), "duplicate bill " + key);
    seenBills.add(key);
    for (const k of Object.keys(b)) assert.ok(!forbidden.has(k), "forbidden bill field " + k);
    assert.ok(b.issues.length >= 1);
    for (const iss of b.issues) {
      assert.deepEqual(Object.keys(iss).sort(), ["issueKey", "rationale", "supportMeaning"]);
      assert.ok(CANONICAL_ISSUES.has(iss.issueKey), "non-canonical issueKey in ISSUE_MAP: " + iss.issueKey);
      assert.ok(iss.rationale.length >= 20);
    }
  }
  assert.ok(!/"(weight|weightLevel|isPrimary)"\s*:/.test(JSON.stringify(ctBills)));
  const bySession = {};
  for (const b of ctBills.bills) bySession[b.session] = (bySession[b.session] || 0) + 1;
  assert.deepEqual(bySession, { "2025RS": 9, "2025NovSS": 2, "2026RS": 9 });
  // Vetoed Public Acts are excluded.
  for (const vetoed of ["Public Act 25-49", "Public Act 25-64", "Public Act 25-169"]) assert.ok(!ctBills.bills.some((b) => b.session !== "2025NovSS" && b.outcome.includes(vetoed + ")")), vetoed);
});

test("ctMappingOk rejects non-official URLs, other-style refs and extra issue fields (including weights)", () => {
  const sample = structuredClone(ctBills.bills[0]);
  assert.equal(ctMod.ctMappingOk(sample), true);
  assert.equal(ctMod.ctMappingOk({ ...sample, sourceUrl: "https://example.com/HB7066" }), false);
  assert.equal(ctMod.ctMappingOk({ ...sample, sourceUrl: "https://arkleg.state.ar.us/Bills/Detail?id=HB1001&ddBienniumSession=2025%2F2026S1" }), false);
  assert.equal(ctMod.ctMappingOk({ ...sample, bill: "AB 7066" }), false);
  assert.equal(ctMod.ctMappingOk({ ...sample, issues: [{ ...sample.issues[0], weight: 2 }] }), false);
  assert.equal(ctMod.ctMappingOk({ ...sample, issues: [{ ...sample.issues[0], isPrimary: true }] }), false);
  const votes = "https://www.cga.ct.gov/2025/VOTE/S/PDF/2025SV-00038-R00HB07066-SV.PDF";
  assert.equal(ctMod.ctVotesUrl(votes, sample.sourceUrl), votes);
  assert.equal(ctMod.ctVotesUrl(sample.sourceUrl, "x"), sample.sourceUrl);
  assert.equal(ctMod.ctVotesUrl("https://example.com/vote", sample.sourceUrl), sample.sourceUrl);
});

test("ctLopsided enforces strict 10% minority threshold", () => {
  assert.equal(ctMod.ctLopsided([91, 9, 0]), true);
  assert.equal(ctMod.ctLopsided([90, 10, 0]), false);
  assert.equal(ctMod.ctLopsided([27, 3, 0]), false);
  assert.equal(ctMod.ctLopsided([18, 17, 1]), false);
  assert.equal(ctMod.ctLopsided([35, 0, 0]), true);
  assert.equal(ctMod.ctLopsided([0, 0, 0]), true);
});

test("ct-legislature-audit.json verifies all 4 active profiled CT legislators, official Public Act numbers, and allTalliesVerified", () => {
  assert.equal(ctAudit.state, "CT");
  assert.equal(ctAudit.allTalliesVerified, true);
  assert.deepEqual(ctAudit.unrecognizedNames, []);
  assert.deepEqual(ctAudit.ambiguousNames, []);
  assert.equal(ctAudit.counts.curatedBills, 20);
  assert.equal(ctAudit.counts.selectedRolls, 40);
  assert.equal(ctAudit.counts.countingRolls, 40);
  assert.equal(ctAudit.counts.senateRolls, 20);
  assert.equal(ctAudit.counts.houseRolls, 20);
  assert.equal(ctAudit.counts.lopsidedRollsSkipped, 0);
  assert.equal(ctAudit.counts.matchedActiveVoteRows, 80);
  assert.equal(ctAudit.counts.activeSenateRoster, 3);
  assert.equal(ctAudit.counts.matchedActiveSenators, 3);
  assert.equal(ctAudit.counts.activeHouseRoster, 1);
  assert.equal(ctAudit.counts.matchedActiveHouse, 1);
  assert.equal(ctAudit.counts.activeProfiledLegislators, 4);
  assert.equal(ctAudit.counts.matchedActiveProfiledLegislators, 4);
  const nonRosterRows = [...ctAudit.nonRosterVoters.senate, ...ctAudit.nonRosterVoters.house].reduce((a, x) => a + x.votes, 0);
  assert.equal(ctAudit.counts.totalChamberVoteRows, ctAudit.counts.matchedActiveVoteRows + nonRosterRows);
  assert.deepEqual(ctAudit.unmatchedActiveRoster.senate, []);
  assert.deepEqual(ctAudit.unmatchedActiveRoster.house, []);
  assert.deepEqual(Object.keys(ctAudit.profiledLegislators).sort(), ["bob_duff", "martin_looney", "matt_ritter", "stephen_harding"]);
  for (const p of Object.values(ctAudit.profiledLegislators)) assert.equal(p.rollCalls, 20);
  assert.equal(ctAudit.profiledLegislators.stephen_harding.notVoting, 1);
  assert.ok(!ctAudit.nonRosterVoters.senate.some((x) => /\(SD (11|25|30)\)/.test(x.name)), "profiled senators must not be logged as unprofiled");
  assert.ok(!ctAudit.nonRosterVoters.house.some((x) => /^RITTER /.test(x.name)), "Speaker Ritter must not be logged as unprofiled");
  assert.equal(ctAudit.actVerification.acts.length, 20);
  for (const a of ctAudit.actVerification.acts) {
    const b = ctBills.bills.find((x) => x.bill === a.bill && x.session === a.session);
    assert.ok(b && b.outcome.includes("; " + a.publicAct + ")"), "Public Act mismatch " + a.bill);
    assert.equal(a.publicActPdfHeaderChecked, true);
  }
  assert.deepEqual(ctAudit.actVerification.acts.filter((a) => a.lineItemVeto).map((a) => a.session + "|" + a.bill).sort(), ["2025RS|HB 7066", "2026RS|SB 298"]);
  assert.equal(ctAudit.rollVerification.length, 40);
  assert.ok(ctAudit.rollVerification.every((r) => r.verified === true && r.lopsided === false));
  assert.ok(
    ctAudit.rollVerification.every(
      (r) =>
        r.officialTally[0] === r.recomputedTally[0] &&
        r.officialTally[1] === r.recomputedTally[1] &&
        r.officialTally[2] === r.recomputedTally[2] &&
        r.memberRows === r.officialTally[0] + r.officialTally[1] + r.officialTally[2] &&
        (r.chamber === "S" ? r.memberRows >= 33 && r.memberRows <= 36 : r.memberRows >= 145 && r.memberRows <= 151) &&
        (r.chamber === "S" || r.chamber === "H") &&
        Math.min(r.officialTally[0], r.officialTally[1]) / (r.officialTally[0] + r.officialTally[1]) >= 0.1 &&
        VOTE_URL.test(r.votesUrl) &&
        r.votesUrl.includes("/VOTE/" + r.chamber + "/PDF/") &&
        /^(Senate|House) Roll Call Vote \d+/.test(r.motion) &&
        !/\bAMD\b|APPEAL/i.test(r.motion)
    )
  );
});

test("selected roll calls are each chamber's final passage vote", () => {
  const find = (s, b, c) => ctVotes.rolls.find((r) => r.s === s && r.b === b && r.c === c);
  for (const [s, b, c, d, t, rc] of [
    ["2025RS", "HB 7066", "S", "2025-02-25", [25, 9, 1], 38],
    ["2025RS", "HB 7066", "H", "2025-02-24", [94, 49, 7], 27],
    ["2025RS", "SB 9", "S", "2025-05-15", [28, 8, 0], 176],
    ["2025RS", "HB 7042", "S", "2025-05-30", [25, 11, 0], 284],
    ["2025NovSS", "HB 8002", "S", "2025-11-14", [24, 10, 2], 452],
    ["2026RS", "HB 5350", "S", "2026-04-30", [18, 17, 1], 221],
    ["2026RS", "HB 5001", "S", "2026-05-06", [25, 11, 0], 370],
    ["2026RS", "HB 5043", "H", "2026-04-22", [86, 64, 1], 85],
  ]) {
    const r = find(s, b, c);
    assert.ok(r, s + " " + b + " " + c);
    assert.equal(r.d, d, b);
    assert.deepEqual(r.t, t, b);
    assert.ok(r.vk.endsWith("_rc" + rc), b + " " + r.vk);
  }
  assert.match(find("2025RS", "SB 9", "S").m, /ADOPT AS AMENDED BY SEN A/);
  assert.equal(ctVotes.rolls.length, 40);
  assert.ok(ctVotes.rolls.every((r) => !/\bAMD\b|APPEAL/i.test(r.m || "")));
  assert.ok(ctVotes.rolls.every((r) => SESSIONS.has(r.s) && r.r === "Passed" && VOTE_URL.test(r.u)));
  assert.equal(Object.keys(ctVotes.bills).length, 20);
});

test("ctCountingRolls returns all 40 counting floor roll calls, all contested, and every voter ID is an active CT legislator", () => {
  const counting = ctMod.ctCountingRolls(ctVotes, ctBills);
  assert.equal(counting.size, 40);
  assert.equal(ctVotes.rolls.length, 40);
  for (const [idx] of counting) {
    const r = ctVotes.rolls[idx];
    assert.equal(ctMod.ctLopsided(r.t), false);
    const vals = Object.values(r.v);
    assert.ok(vals.every((c) => c === "Y" || c === "N" || c === "A"));
    for (const pid of Object.keys(r.v)) assert.ok(ACTIVE_CT_IDS.has(pid), "non-active CT voter ID in roll: " + pid);
  }
  const voters = new Set(ctVotes.rolls.flatMap((r) => Object.keys(r.v)));
  assert.equal(voters.size, 4);
  assert.equal(ctVotes.rolls.reduce((a, r) => a + Object.keys(r.v).length, 0), 80);
  for (const id of ACTIVE_CT_IDS) assert.ok(voters.has(id), "active profiled CT legislator missing: " + id);
  assert.ok(ctVotes.rolls.filter((r) => r.v.matt_ritter).every((r) => r.c === "H"));
  for (const id of ["martin_looney", "bob_duff", "stephen_harding"]) assert.ok(ctVotes.rolls.filter((r) => r.v[id]).every((r) => r.c === "S"));
});

test("ctStateRecordFrom builds accurate StateRecord for Connecticut senators and the House Speaker", () => {
  const looney = ctMod.ctStateRecordFrom(ctVotes, ctBills, "martin_looney");
  assert.ok(looney && looney.total === 20, "expected Sen. Martin Looney to have 20 Senate Yes/No votes");
  assert.equal(looney.state, "CT");
  assert.equal(looney.stateName, "Connecticut");
  assert.equal(looney.label, "State record (Connecticut General Assembly)");
  assert.ok(looney.votes.every((v) => v.chamber === "senate" && v.chamberLabel === "Connecticut Senate"));
  const harding = ctMod.ctStateRecordFrom(ctVotes, ctBills, "stephen_harding");
  assert.ok(harding && harding.total === 19 && harding.votes.filter((v) => v.position === "nay").length === 18);
  const ritter = ctMod.ctStateRecordFrom(ctVotes, ctBills, "matt_ritter");
  assert.ok(ritter && ritter.total === 20, "expected House Speaker Matt Ritter to have 20 House Yes/No votes");
  assert.ok(ritter.votes.every((v) => v.chamber === "house" && v.chamberLabel === "Connecticut House"));
  for (const rec of [looney, harding, ritter]) {
    assert.ok(rec.votes.every((v) => VOTE_URL.test(v.sourceUrl) && BILL_URL.test(v.digestUrl)));
    assert.ok(rec.votes.every((v) => v.position === "yea" || v.position === "nay"));
    assert.ok(rec.votes.every((v) => v.key.startsWith("CT-")));
  }
  assert.equal(ctMod.ctStateRecordFrom(ctVotes, ctBills, "ryan_fazio"), null);
  assert.equal(ctMod.ctStateRecordFrom(ctVotes, ctBills, "chris_welch"), null);
});

test("ctAttachStateRecordFrom builds full StateVotesPage for CT legislator and leaves non-CT untouched", () => {
  const page = ctMod.ctAttachStateRecordFrom(ctVotes, ctBills, null, "matt_ritter", { page: 1, pageSize: 20 });
  assert.ok(page && page.stateRecord);
  assert.equal(page.kind, "state-legislature-votes");
  assert.equal(page.total, page.stateRecord.total);
  assert.equal(page.items.length, Math.min(20, page.total));
  assert.equal(page.items[0].state, "CT");
  assert.equal(page.items[0].chamberLabel, "Connecticut House");
  assert.equal(page.items[0].counted, true);
  assert.ok(page.items[0].countsToward.length >= 1);

  const untouched = { kind: "other", total: 0, items: [] };
  assert.strictEqual(ctMod.ctAttachStateRecordFrom(ctVotes, ctBills, untouched, "chris_welch", { page: 1, pageSize: 20 }), untouched);
});

test("voting-record function wires the Connecticut State record directly outside Arkansas", () => {
  const fn = fs.readFileSync(path.join(ROOT, "netlify/functions/voting-record.mts"), "utf8");
  assert.match(fn, /import \{ ctAttachStateRecord \} from "\.\.\/lib\/ct-legislature-votes\.js";/);
  assert.match(fn, /ctAttachStateRecord\(\s*(\/\/[^\n]*\n\s*)*arAttachStateRecord\(/);
  const start = fn.indexOf("wyStateVotesPage(", fn.indexOf("async function getMemberStateVotes"));
  const end = fn.indexOf("return new Response", start);
  const seg = fn.slice(start, end).replace(/\/\/[^\n]*/g, "").replace(/"(?:[^"\\]|\\.)*"/g, '""');
  let depth = 0;
  for (const ch of seg) { if (ch === "(") depth++; else if (ch === ")") depth--; assert.ok(depth >= 0); }
  assert.equal(depth, 0, "state-votes chain parentheses are balanced");
  assert.match(seg.trim(), /politicianId, params\);$/);
  const calls = [...seg.matchAll(/(\w+AttachStateRecord|\w+StateVotesPage)\(/g)].map((m) => m[1]);
  const attaches = calls.filter((c) => c !== "wyStateVotesPage");
  const ci = attaches.indexOf("ctAttachStateRecord");
  assert.ok(ci >= 0, "ctAttachStateRecord is in the state-votes chain");
  assert.equal(attaches.filter((c) => c === "ctAttachStateRecord").length, 1);
  assert.equal(attaches[ci + 1], "arAttachStateRecord", "Connecticut wraps Arkansas directly: " + attaches[ci + 1]);
});

console.log("\nPassed " + pass + "/" + pass + " Connecticut General Assembly voting record tests.");
