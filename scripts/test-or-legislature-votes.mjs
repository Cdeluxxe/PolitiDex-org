#!/usr/bin/env node
// Sequential test suite for Oregon Legislative Assembly voting record
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const orBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-oregon-bills.json"), "utf8"));
const orVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/or-legislature-votes.json"), "utf8"));
const orAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/or-legislature-audit.json"), "utf8"));

const imapSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8"), imapSb);
const CANONICAL_ISSUES = new Set(Object.keys(imapSb.window.ISSUE_MAP || {}));

const cmpSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), cmpSb);
const CMP = cmpSb.window.CMP_DATA || {};
const activeOr = Object.entries(CMP).filter(
  ([id, v]) =>
    v &&
    v.state === "Oregon" &&
    !v.former &&
    v.status !== "former" &&
    !v.candidate &&
    /^(Oregon State Senator|Oregon State Representative|State Senate President|State House Speaker)$/i.test(v.office || "")
);
const ACTIVE_OR_IDS = new Set(activeOr.map(([id]) => id));
const PROFILED = ["bruce_starr", "julie_fahey", "kayse_jama", "rob_wagner"];
const CROSSOVERS = ["christine_drazan", "david_smith"];
const BILL_URL = /^https:\/\/olis\.oregonlegislature\.gov\/liz\/202[56]R1\/Measures\/Overview\/[HS]B\d+$/;
const SESSIONS = new Set(["2025", "2026"]);
const SESSION_LABEL = "2025 Regular Session and 2026 Regular Session";

const tmpOut = path.join(os.tmpdir(), "or-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/or-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const orMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ✓ " + name);
}

console.log("Testing Oregon Legislative Assembly voting record...");

test("vr-oregon-bills.json has 20 curated enacted 2025-2026 Oregon Laws chapters with zero bill weights and canonical issue keys", () => {
  assert.equal(orBills.state, "OR");
  assert.equal(orBills.stateName, "Oregon");
  assert.equal(orBills.legislature, "Oregon Legislative Assembly");
  assert.equal(orBills.session, SESSION_LABEL);
  assert.equal(orBills.bills.length, 20);
  assert.equal(ACTIVE_OR_IDS.size, 4);
  assert.deepEqual([...ACTIVE_OR_IDS].sort(), PROFILED);

  const forbidden = new Set(["weight", "weightLevel", "isPrimary", "primary"]);
  const seenBills = new Set();
  for (const b of orBills.bills) {
    assert.ok(orMod.orMappingOk(b), "orMappingOk failed for " + b.session + " " + b.bill);
    assert.match(b.bill, /^[HS]B \d+$/);
    assert.ok(SESSIONS.has(b.session), "bad session " + b.session);
    assert.equal(b.year, Number(b.session));
    assert.equal(b.billNumber, Number(b.bill.split(" ")[1]));
    assert.match(b.outcome, new RegExp("^Enacted \\(signed by Governor [A-Z][a-z]+ \\d{1,2}, " + b.year + "; " + b.year + " Oregon Laws Chapter \\d+\\)$"));
    assert.match(b.sourceUrl, BILL_URL);
    assert.equal(b.sourceUrl, "https://olis.oregonlegislature.gov/liz/" + b.session + "R1/Measures/Overview/" + b.bill.replace(" ", ""));
    assert.match(b.officialTitle, /^Relating to /);
    const key = b.session + "|" + b.bill;
    assert.ok(!seenBills.has(key), "duplicate bill " + key);
    seenBills.add(key);
    for (const k of Object.keys(b)) assert.ok(!forbidden.has(k), "forbidden bill field " + k);
    assert.ok(b.issues.length >= 1);
    for (const iss of b.issues) {
      assert.deepEqual(Object.keys(iss).sort(), ["issueKey", "rationale", "supportMeaning"]);
      assert.ok(CANONICAL_ISSUES.has(iss.issueKey), "non-canonical issueKey in ISSUE_MAP: " + iss.issueKey);
      assert.ok(/^(yea_supports|yea_opposes)$/.test(iss.supportMeaning));
      assert.ok(iss.rationale.length >= 20);
    }
  }
  assert.ok(!/"(weight|weightLevel|isPrimary)"\s*:/.test(JSON.stringify(orBills)));
  const bySession = {};
  for (const b of orBills.bills) bySession[b.session] = (bySession[b.session] || 0) + 1;
  assert.deepEqual(bySession, { "2025": 10, "2026": 10 });
  assert.equal(orBills.bills.filter((b) => /signed by Governor/.test(b.outcome)).length, 20);
});

test("orMappingOk rejects non-official URLs, other-style refs and extra issue fields (including weights)", () => {
  const sample = structuredClone(orBills.bills[0]);
  assert.equal(orMod.orMappingOk(sample), true);
  assert.equal(orMod.orMappingOk({ ...sample, sourceUrl: "https://example.com/sb243" }), false);
  assert.equal(orMod.orMappingOk({ ...sample, sourceUrl: "https://apps.legislature.ky.gov/record/25rs/sb243.html" }), false);
  assert.equal(orMod.orMappingOk({ ...sample, sourceUrl: "https://olis.oregonlegislature.gov/liz/2023R1/Measures/Overview/SB243" }), false);
  assert.equal(orMod.orMappingOk({ ...sample, bill: "HF 243" }), false);
  assert.equal(orMod.orMappingOk({ ...sample, issues: [{ ...sample.issues[0], weight: 2 }] }), false);
  assert.equal(orMod.orMappingOk({ ...sample, issues: [{ ...sample.issues[0], isPrimary: true }] }), false);
  assert.equal(orMod.orMappingOk({ ...sample, issues: [] }), false);
  assert.equal(orMod.orVotesUrl(sample.sourceUrl, "x"), sample.sourceUrl);
  assert.equal(orMod.orVotesUrl("https://example.com/vote", sample.sourceUrl), sample.sourceUrl);
});

test("orLopsided enforces strict 10% minority threshold", () => {
  assert.equal(orMod.orLopsided([91, 9, 0]), true);
  assert.equal(orMod.orLopsided([90, 10, 0]), false);
  assert.equal(orMod.orLopsided([27, 3, 0]), false);
  assert.equal(orMod.orLopsided([18, 17, 1]), false);
  assert.equal(orMod.orLopsided([35, 0, 0]), true);
  assert.equal(orMod.orLopsided([0, 0, 0]), true);
});

test("or-legislature-audit.json verifies the 4 active profiled Oregon legislators, official chapters, Governor signatures, and tally reconciliation", () => {
  assert.equal(orAudit.state, "OR");
  assert.equal(orAudit.allTalliesVerified, true);
  assert.deepEqual(orAudit.unrecognizedNames, []);
  assert.deepEqual(orAudit.ambiguousNames, []);
  const c = orAudit.counts;
  assert.equal(c.curatedBills, 20);
  assert.equal(c.enactedByGovernorSignature, 20);
  assert.equal(c.enactedByVetoOverride, 0);
  assert.equal(c.selectedRolls, 40);
  assert.equal(c.countingRolls, 40);
  assert.equal(c.senateRolls, 20);
  assert.equal(c.houseRolls, 20);
  assert.equal(c.lopsidedRollsSkipped, 0);
  assert.equal(c.totalChamberVoteRows, 1797);
  assert.equal(c.memberRowsStored, 1797);
  assert.equal(c.matchedActiveVoteRows, 80);
  assert.equal(c.activeSenateRoster, 3);
  assert.equal(c.matchedActiveSenators, 3);
  assert.equal(c.activeHouseRoster, 1);
  assert.equal(c.matchedActiveHouse, 1);
  assert.equal(c.activeProfiledLegislators, 4);
  assert.equal(c.matchedActiveProfiledLegislators, 4);
  const nonRoster = [...orAudit.nonRosterVoters.senate, ...orAudit.nonRosterVoters.house];
  const nonRosterRows = nonRoster.reduce((a, x) => a + x.votes, 0);
  assert.equal(c.totalChamberVoteRows, c.matchedActiveVoteRows + nonRosterRows);
  assert.ok(!nonRoster.some((x) => /^(Wagner|Jama|Starr|Fahey)$/.test(x.name)), "profiled Oregon legislators must not be logged as unprofiled");
  assert.deepEqual(orAudit.unmatchedActiveRoster.senate, []);
  assert.deepEqual(orAudit.unmatchedActiveRoster.house, []);
  assert.deepEqual(Object.keys(orAudit.profiledLegislators).sort(), PROFILED);
  assert.equal(orAudit.profiledLegislators.rob_wagner.rollCalls, 20);
  assert.equal(orAudit.profiledLegislators.rob_wagner.yes, 20);
  assert.equal(orAudit.profiledLegislators.kayse_jama.yes, 20);
  assert.equal(orAudit.profiledLegislators.julie_fahey.yes, 20);
  assert.equal(orAudit.profiledLegislators.bruce_starr.yes, 2);
  assert.equal(orAudit.profiledLegislators.bruce_starr.no, 16);
  assert.equal(orAudit.profiledLegislators.bruce_starr.notVoting, 2);
  assert.equal(orAudit.actVerification.acts.length, 20);
  for (const a of orAudit.actVerification.acts) {
    const b = orBills.bills.find((x) => x.bill === a.bill && x.session === a.session);
    assert.ok(b && b.outcome.endsWith("; " + a.oregonLawsChapter + ")"), "chapter mismatch " + a.bill);
    assert.equal(a.odataChapterNumber, a.oregonLawsChapter.split("Chapter ")[1]);
    assert.match(a.historyChapterEntry, new RegExp("^Chapter " + a.odataChapterNumber + ", \\(?" + a.session + " Laws"));
    assert.equal(a.vetoed, false);
    assert.equal(a.enactment, "Signed by Governor");
    assert.equal(a.sessionKey, a.session + "R1");
    assert.equal(a.relatingClause, b.officialTitle);
    assert.equal(a.billOverviewUrl, b.sourceUrl);
  }
  assert.equal(orAudit.rollVerification.length, 40);
  assert.ok(
    orAudit.rollVerification.every(
      (r) =>
        r.verified === true &&
        r.lopsided === false &&
        r.printedNamesChecked === true &&
        r.officialTally[0] === r.recomputedTally[0] &&
        r.officialTally[1] === r.recomputedTally[1] &&
        r.officialTally[2] === r.recomputedTally[2] &&
        r.memberRows === r.officialTally[0] + r.officialTally[1] + r.officialTally[2] &&
        (r.chamber === "S" ? r.memberRows === 30 : r.memberRows >= 58 && r.memberRows <= 60) &&
        Math.min(r.officialTally[0], r.officialTally[1]) / (r.officialTally[0] + r.officialTally[1]) >= 0.1 &&
        BILL_URL.test(r.votesUrl) &&
        /Ayes, \d+/.test(r.printedVoteText) &&
        /Passed\.|[Rr]epassed/.test(r.printedMotion) &&
        !/Motion/.test(r.printedMotion)
    )
  );
});

test("selected roll calls are each chamber's final binding passage vote and keep every member row in members + memberNames", () => {
  const find = (s, b, c) => orVotes.rolls.find((r) => r.s === s && r.b === b && r.c === c);
  for (const [s, b, c, d, t, hid] of [
    ["2025", "SB 243", "S", "2025-06-27", [18, 11, 1], 658287],
    ["2025", "SB 243", "H", "2025-06-25", [33, 10, 17], 657872],
    ["2025", "SB 916", "S", "2025-06-12", [16, 12, 2], 654062],
    ["2025", "SB 916", "H", "2025-06-12", [35, 22, 3], 654118],
    ["2025", "HB 2138", "H", "2025-06-26", [31, 12, 17], 658193],
    ["2025", "SB 605", "S", "2025-06-09", [18, 12, 0], 652705],
    ["2026", "SB 1590", "S", "2026-03-04", [19, 10, 1], 669641],
    ["2026", "HB 4138", "H", "2026-03-06", [34, 18, 8], 670288],
    ["2026", "SB 1594", "S", "2026-03-04", [18, 11, 1], 669642],
    ["2026", "HB 4036", "S", "2026-03-06", [22, 7, 1], 670177],
  ]) {
    const r = find(s, b, c);
    assert.ok(r, s + " " + b + " " + c);
    assert.equal(r.d, d, b);
    assert.deepEqual(r.t, t, b);
    assert.ok(r.vk.endsWith("_" + c + "_mh" + hid), b + " " + r.vk);
    assert.equal(r.r, "Passed", b);
  }
  assert.equal(orVotes.rolls.length, 40);
  assert.ok(orVotes.rolls.every((r) => SESSIONS.has(r.s) && BILL_URL.test(r.u)));
  assert.equal(Object.keys(orVotes.bills).length, 20);
  let stored = 0;
  for (const r of orVotes.rolls) {
    const keys = Object.keys(r.members);
    stored += keys.length;
    if (r.c === "S") assert.equal(keys.length, 30);
    else assert.ok(keys.length >= 58 && keys.length <= 60, "house rows " + keys.length);
    const cnt = (c) => keys.filter((n) => r.members[n] === c).length;
    assert.deepEqual([cnt("Y"), cnt("N"), cnt("A")], r.t, r.b + " " + r.c + " members tally");
    assert.ok(keys.every((n) => ["Y", "N", "A"].includes(r.members[n])));
    assert.ok(keys.every((n) => n.startsWith(r.c + ":") && orVotes.memberNames[n]), "member key without printed name");
    for (const [pid, code] of Object.entries(r.v)) {
      if (CROSSOVERS.includes(pid)) continue; // checked in test-crossover-state-votes.mjs
      assert.ok(ACTIVE_OR_IDS.has(pid), "non-active OR voter ID in roll: " + pid);
      const printed = orAudit.profiledLegislators[pid].matchedRollCallName;
      const key = r.c + ":" + printed.replace(/^(Rep|Sen)\s+(Speaker\s+|President\s+)?/, "");
      assert.equal(r.members[key], code, pid + " v matches members");
    }
  }
  assert.equal(stored, 1797);
  assert.equal(orVotes.memberNames["S:Wagner"], "Sen President Wagner");
  assert.equal(orVotes.memberNames["H:Fahey"], "Rep Speaker Fahey");
  for (const n of ["S:Wagner", "S:Jama", "S:Starr"]) assert.ok(orVotes.rolls.filter((r) => r.c === "S").every((r) => n in r.members));
  assert.ok(orVotes.rolls.filter((r) => r.c === "H").every((r) => "H:Fahey" in r.members));
});

test("members + memberNames keep both crossover candidates (david_smith, and christine_drazan in the 2025 House and 2026 Senate)", () => {
  for (const id of CROSSOVERS) {
    assert.ok(CMP[id] && CMP[id].state === "Oregon" && /Candidate/.test(CMP[id].office), id + " is an Oregon candidate profile");
    assert.equal(orVotes.rolls.filter((r) => id in r.v).length, 20, id + " is linked into v");
  }
  const cross = orAudit.candidateProfilesOnRollCalls;
  assert.deepEqual(cross.map((c) => c.id).sort(), CROSSOVERS);
  const smith = cross.find((c) => c.id === "david_smith");
  assert.deepEqual(smith.sittingSeats.map((s) => s.session + " " + s.district), ["2025 SD 1", "2026 SD 1"]);
  assert.deepEqual(smith.storedVotes.map((s) => [s.session, s.rows]), [["2025", 10], ["2026", 10]]);
  const drazan = cross.find((c) => c.id === "christine_drazan");
  assert.deepEqual(drazan.sittingSeats.map((s) => s.session + " " + s.chamber + " " + s.district), ["2025 H HD 51", "2026 S SD 26"]);
  assert.deepEqual(drazan.storedVotes.map((s) => [s.session, s.memberKey, s.rows]), [["2025", "H:Drazan", 10], ["2026", "S:Drazan", 10]]);
  assert.equal(orVotes.memberNames["S:Smith DB"], "Sen Smith DB");
  assert.equal(orVotes.memberNames["H:Drazan"], "Rep Drazan");
  assert.equal(orVotes.memberNames["S:Drazan"], "Sen Drazan");
  assert.ok(orVotes.rolls.filter((r) => r.c === "S").every((r) => "S:Smith DB" in r.members));
  assert.ok(orVotes.rolls.filter((r) => r.c === "H" && r.s === "2025").every((r) => "H:Drazan" in r.members));
  assert.ok(orVotes.rolls.filter((r) => r.c === "S" && r.s === "2026").every((r) => "S:Drazan" in r.members));
  // Spot check against the printed OLIS history vote text.
  const hb2586H = orVotes.rolls.find((r) => r.s === "2025" && r.b === "HB 2586" && r.c === "H");
  assert.equal(hb2586H.members["H:Drazan"], "N");
});

test("orCountingRolls returns all 40 counting floor roll calls, all contested, and every voter ID is an active Oregon legislator", () => {
  const counting = orMod.orCountingRolls(orVotes, orBills);
  assert.equal(counting.size, 40);
  for (const [idx] of counting) {
    const r = orVotes.rolls[idx];
    assert.equal(orMod.orLopsided(r.t), false);
    assert.ok(Object.values(r.v).every((c) => c === "Y" || c === "N" || c === "A"));
    for (const pid of Object.keys(r.v)) assert.ok(ACTIVE_OR_IDS.has(pid) || CROSSOVERS.includes(pid), "non-active OR voter ID in roll: " + pid);
  }
  const voters = new Set(orVotes.rolls.flatMap((r) => Object.keys(r.v)));
  assert.deepEqual([...voters].sort(), [...CROSSOVERS, ...PROFILED].sort());
  assert.equal(orVotes.rolls.reduce((a, r) => a + Object.keys(r.v).length, 0), 120);
});

test("orStateRecordFrom builds accurate State records for all 4 profiled Oregon legislators and nothing for others", () => {
  for (const [pid, total, chamber] of [["rob_wagner", 20, "senate"], ["kayse_jama", 20, "senate"], ["bruce_starr", 18, "senate"], ["julie_fahey", 20, "house"]]) {
    const rec = orMod.orStateRecordFrom(orVotes, orBills, pid);
    assert.ok(rec && rec.total === total, pid + " expected " + total + " Yes/No votes, got " + (rec && rec.total));
    assert.equal(rec.state, "OR");
    assert.equal(rec.label, "State record (Oregon Legislative Assembly)");
    assert.ok(rec.votes.every((v) => v.chamber === chamber));
    assert.ok(rec.votes.every((v) => v.position === "yea" || v.position === "nay"));
    assert.ok(rec.votes.every((v) => BILL_URL.test(v.sourceUrl)));
    assert.ok(rec.votes.every((v) => v.issues.length >= 1 && v.issues.every((i) => CANONICAL_ISSUES.has(i.issueKey))));
    assert.ok(rec.votes.every((v) => /^Enacted \(signed by Governor /.test(v.outcome)));
  }
  const starr = orMod.orStateRecordFrom(orVotes, orBills, "bruce_starr");
  assert.equal(starr.votes.filter((v) => v.position === "nay").length, 16);
  for (const pid of ["tina_kotek", "merkley", "wyden", "robert_stivers", "andy_beshear", "chris_welch", "nobody_here"]) {
    assert.equal(orMod.orStateRecordFrom(orVotes, orBills, pid), null, pid + " should have no Oregon State record");
  }
});

test("orAttachStateRecordFrom builds full StateVotesPage for Oregon legislators and leaves non-OR untouched", () => {
  const page = orMod.orAttachStateRecordFrom(orVotes, orBills, null, "julie_fahey", { page: 1, pageSize: 20 });
  assert.ok(page && page.stateRecord);
  assert.equal(page.kind, "state-legislature-votes");
  assert.equal(page.total, page.stateRecord.total);
  assert.equal(page.items.length, Math.min(20, page.total));
  assert.equal(page.items[0].state, "OR");
  assert.equal(page.items[0].chamberLabel, "Oregon House");
  assert.equal(page.items[0].counted, true);
  assert.ok(page.items[0].countsToward.length >= 1);
  const sen = orMod.orAttachStateRecordFrom(orVotes, orBills, null, "kayse_jama", { page: 1, pageSize: 5 });
  assert.equal(sen.items[0].chamberLabel, "Oregon Senate");

  const untouched = { kind: "other", total: 0, items: [] };
  for (const pid of ["robert_stivers", "chris_welch"]) {
    assert.strictEqual(orMod.orAttachStateRecordFrom(orVotes, orBills, untouched, pid, { page: 1, pageSize: 20 }), untouched);
  }
  assert.equal(orMod.orAttachStateRecordFrom(orVotes, orBills, null, "tina_kotek", { page: 1, pageSize: 20 }), null);
});

test("voting-record function wires the Oregon State record directly outside the previous outermost state record", () => {
  const fn = fs.readFileSync(path.join(ROOT, "netlify/functions/voting-record.mts"), "utf8");
  assert.match(fn, /import \{ orAttachStateRecord \} from "\.\.\/lib\/or-legislature-votes\.js";/);
  const start = fn.indexOf("async function getMemberStateVotes");
  const end = fn.indexOf("return new Response", start);
  const seg = fn.slice(start, end).replace(/\/\/[^\n]*/g, "").replace(/"(?:[^"\\]|\\.)*"/g, '""');
  let depth = 0;
  for (const ch of seg) { if (ch === "(") depth++; else if (ch === ")") depth--; assert.ok(depth >= 0); }
  assert.equal(depth, 0, "state-votes chain parentheses are balanced");
  assert.match(seg.trim(), /politicianId, params\);$/);
  const calls = [...seg.matchAll(/(\w+AttachStateRecord|\w+StateVotesPage)\(/g)].map((m) => m[1]);
  assert.equal(calls.filter((c) => c === "orAttachStateRecord").length, 1);
  const attachesAll = calls.filter((c) => c !== "wyStateVotesPage"); assert.equal(attachesAll[0], "orAttachStateRecord", "Oregon is the outermost wrapper: " + attachesAll[0]); assert.equal(attachesAll[1], "hiAttachStateRecord", "Oregon wraps the previous outermost wrapper (Hawaii) directly");
  assert.equal((fn.match(/politicianId, params\),\n\s*politicianId, params\);/g) || []).length, 1);
});

console.log("\nPassed " + pass + "/" + pass + " Oregon Legislative Assembly voting record tests.");
