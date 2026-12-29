#!/usr/bin/env node
// Sequential test suite for Maryland General Assembly voting record
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const mdBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-maryland-bills.json"), "utf8"));
const mdVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/md-legislature-votes.json"), "utf8"));
const mdAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/md-legislature-audit.json"), "utf8"));

const imapSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8"), imapSb);
const CANONICAL_ISSUES = new Set(Object.keys(imapSb.window.ISSUE_MAP || {}));

const cmpSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), cmpSb);
const CMP = cmpSb.window.CMP_DATA || {};
const activeMd = Object.entries(CMP).filter(
  ([id, v]) =>
    v &&
    v.state === "Maryland" &&
    !v.former &&
    v.status !== "former" &&
    /^(Maryland State Senator|Maryland State Delegate|State Senate President|State House Speaker)$/i.test(v.office || "")
);
const ACTIVE_MD_IDS = new Set(activeMd.map(([id]) => id));
const PROFILED = ["bill_ferguson", "nancy_king", "steve_hershey"];
const BILL_URL = /^https:\/\/mgaleg\.maryland\.gov\/mgawebsite\/Legislation\/Details\/[hs]b\d{4}\?ys=202[56]RS$/;
const VOTE_URL = /^https:\/\/mgaleg\.maryland\.gov\/202[56]RS\/votes\/(senate|house)\/\d{4}\.pdf$/;
const CHAPTER_URL = /^https:\/\/mgaleg\.maryland\.gov\/202[56]RS\/Chapters_noln\/CH_\d+_[hs]b\d{4}[te]\.pdf$/;
const SESSIONS = new Set(["2025", "2026"]);
const SESSION_LABEL = "2025 Regular Session and 2026 Regular Session";
const TOTAL_ROWS = 3758;
const billCode = (bill) => { const [c, n] = bill.split(" "); return c.toLowerCase() + String(n).padStart(4, "0"); };

const tmpOut = path.join(os.tmpdir(), "md-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/md-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const mdMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ✓ " + name);
}

console.log("Testing Maryland General Assembly voting record...");

test("vr-maryland-bills.json has 20 curated enacted 2025-2026 Maryland Chapters with zero bill weights and canonical issue keys", () => {
  assert.equal(mdBills.state, "MD");
  assert.equal(mdBills.stateName, "Maryland");
  assert.equal(mdBills.legislature, "Maryland General Assembly");
  assert.equal(mdBills.session, SESSION_LABEL);
  assert.equal(mdBills.bills.length, 20);
  assert.equal(ACTIVE_MD_IDS.size, 3);
  assert.deepEqual([...ACTIVE_MD_IDS].sort(), PROFILED);

  const forbidden = new Set(["weight", "weightLevel", "isPrimary", "primary"]);
  const seenBills = new Set();
  for (const b of mdBills.bills) {
    assert.ok(mdMod.mdMappingOk(b), "mdMappingOk failed for " + b.session + " " + b.bill);
    assert.match(b.bill, /^[HS]B \d+$/);
    assert.ok(SESSIONS.has(b.session), "bad session " + b.session);
    assert.equal(b.year, Number(b.session));
    assert.equal(b.billNumber, Number(b.bill.split(" ")[1]));
    assert.match(b.outcome, new RegExp("^Enacted \\((approved by the Governor|Governor's veto overridden by the General Assembly|became law without the Governor's signature under Article II, Section 17\\(c\\) of the Maryland Constitution) [A-Z][a-z]+ \\d{1,2}, " + b.year + "; " + b.year + " Laws of Maryland Chapter \\d+\\)$"));
    assert.match(b.sourceUrl, BILL_URL);
    assert.ok(b.sourceUrl.endsWith("/" + billCode(b.bill) + "?ys=" + b.session + "RS"), "sourceUrl bill " + b.bill);
    assert.match(b.officialTitle, /^AN ACT concerning /);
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
  assert.ok(!/"(weight|weightLevel|isPrimary)"\s*:/.test(JSON.stringify(mdBills)));
  const bySession = {};
  for (const b of mdBills.bills) bySession[b.session] = (bySession[b.session] || 0) + 1;
  assert.deepEqual(bySession, { "2025": 10, "2026": 10 });
  assert.equal(mdBills.bills.filter((b) => /veto overridden/.test(b.outcome)).length, 1);
  assert.equal(mdBills.bills.filter((b) => /became law without/.test(b.outcome)).length, 1);
  assert.equal(mdBills.bills.filter((b) => /approved by the Governor/.test(b.outcome)).length, 18);
  const expected = {
    "2025|SB 848": ["pro_choice"], "2025|HB 424": ["health_drug_prices"], "2025|HB 853": ["justice_reform"],
    "2025|HB 1222": ["sanctuary_cities"], "2025|HB 1503": ["paid_leave"], "2025|HB 765": ["medical_debt"],
    "2025|SB 931": ["climate_action"], "2025|HB 1082": ["aca_subsidies"], "2025|SB 120": ["climate_action"],
    "2025|HB 619": ["lower_taxes", "cannabis_reform"], "2026|SB 245": ["sanctuary_cities"], "2026|SB 334": ["gun_safety"],
    "2026|HB 1530": ["immigrant_benefits"], "2026|SB 791": ["sanctuary_cities"], "2026|HB 862": ["union_rights"],
    "2026|HB 115": ["voting_access"], "2026|HB 1076": ["contraception_access"], "2026|SB 141": ["ai_deepfakes_elections"],
    "2026|HB 548": ["housing_build", "permitting_reform"], "2026|HB 372": ["pro_choice"],
  };
  for (const b of mdBills.bills) assert.deepEqual(b.issues.map((i) => i.issueKey), expected[b.session + "|" + b.bill], "issue keys " + b.bill);
});

test("mdMappingOk rejects non-official URLs, other-style refs and extra issue fields (including weights)", () => {
  const sample = structuredClone(mdBills.bills[0]);
  assert.equal(mdMod.mdMappingOk(sample), true);
  assert.equal(mdMod.mdMappingOk({ ...sample, sourceUrl: "https://example.com/sb848" }), false);
  assert.equal(mdMod.mdMappingOk({ ...sample, sourceUrl: "https://apps.legislature.ky.gov/record/25rs/hb4.html" }), false);
  assert.equal(mdMod.mdMappingOk({ ...sample, sourceUrl: "https://mgaleg.maryland.gov/mgawebsite/Legislation/Details/sb0848?ys=2024RS" }), false);
  assert.equal(mdMod.mdMappingOk({ ...sample, bill: "HF 4" }), false);
  assert.equal(mdMod.mdMappingOk({ ...sample, issues: [{ ...sample.issues[0], weight: 2 }] }), false);
  assert.equal(mdMod.mdMappingOk({ ...sample, issues: [{ ...sample.issues[0], isPrimary: true }] }), false);
  assert.equal(mdMod.mdMappingOk({ ...sample, issues: [] }), false);
  const votes = "https://mgaleg.maryland.gov/2026RS/votes/senate/1393.pdf";
  assert.equal(mdMod.mdVotesUrl(votes, sample.sourceUrl), votes);
  assert.equal(mdMod.mdVotesUrl(sample.sourceUrl, "x"), sample.sourceUrl);
  assert.equal(mdMod.mdVotesUrl("https://example.com/vote", sample.sourceUrl), sample.sourceUrl);
});

test("mdLopsided enforces strict 10% minority threshold", () => {
  assert.equal(mdMod.mdLopsided([91, 9, 0]), true);
  assert.equal(mdMod.mdLopsided([90, 10, 0]), false);
  assert.equal(mdMod.mdLopsided([28, 4, 15]), false);
  assert.equal(mdMod.mdLopsided([18, 17, 1]), false);
  assert.equal(mdMod.mdLopsided([35, 0, 0]), true);
  assert.equal(mdMod.mdLopsided([0, 0, 0]), true);
});

test("md-legislature-audit.json verifies the 3 active profiled Maryland senators, official Chapters, enactment notes, and allTalliesVerified", () => {
  assert.equal(mdAudit.state, "MD");
  assert.equal(mdAudit.allTalliesVerified, true);
  assert.deepEqual(mdAudit.unrecognizedNames, []);
  assert.deepEqual(mdAudit.ambiguousNames, []);
  const c = mdAudit.counts;
  assert.equal(c.curatedBills, 20);
  assert.equal(c.enactedByGovernorApproval, 18);
  assert.equal(c.enactedByVetoOverride, 1);
  assert.equal(c.enactedWithoutGovernorSignature, 1);
  assert.equal(c.selectedRolls, 40);
  assert.equal(c.countingRolls, 40);
  assert.equal(c.senateRolls, 20);
  assert.equal(c.houseRolls, 20);
  assert.equal(c.lopsidedRollsSkipped, 0);
  assert.equal(c.totalChamberVoteRows, TOTAL_ROWS);
  assert.equal(c.memberRowsStored, TOTAL_ROWS);
  assert.equal(c.matchedActiveVoteRows, 60);
  assert.equal(c.activeSenateRoster, 3);
  assert.equal(c.matchedActiveSenators, 3);
  assert.equal(c.activeHouseRoster, 0);
  assert.equal(c.matchedActiveHouse, 0);
  assert.equal(c.activeProfiledLegislators, 3);
  assert.equal(c.matchedActiveProfiledLegislators, 3);
  const nonRoster = [...mdAudit.nonRosterVoters.senate, ...mdAudit.nonRosterVoters.house];
  const nonRosterRows = nonRoster.reduce((a, x) => a + x.votes, 0);
  assert.equal(c.totalChamberVoteRows, c.matchedActiveVoteRows + nonRosterRows);
  assert.ok(!mdAudit.nonRosterVoters.senate.some((x) => /^(Ferguson|King|Hershey|Mr\. President)$/.test(x.name)), "profiled Maryland senators must not be logged as unprofiled");
  assert.deepEqual(mdAudit.unmatchedActiveRoster.senate, []);
  assert.deepEqual(mdAudit.unmatchedActiveRoster.house, []);
  assert.deepEqual(Object.keys(mdAudit.profiledLegislators).sort(), PROFILED);
  assert.equal(mdAudit.profiledLegislators.bill_ferguson.rollCalls, 20);
  assert.equal(mdAudit.profiledLegislators.bill_ferguson.yes, 20);
  assert.equal(mdAudit.profiledLegislators.nancy_king.yes, 19);
  assert.equal(mdAudit.profiledLegislators.nancy_king.notVoting, 1);
  assert.equal(mdAudit.profiledLegislators.steve_hershey.no, 20);
  assert.equal(mdAudit.actVerification.acts.length, 20);
  for (const a of mdAudit.actVerification.acts) {
    const b = mdBills.bills.find((x) => x.bill === a.bill && x.session === a.session);
    assert.ok(b && b.outcome.includes("; " + a.chapter + ")"), "Chapter mismatch " + a.bill);
    assert.equal(a.chapterHeaderChecked, true);
    assert.match(a.chapterUrl, CHAPTER_URL);
    assert.ok(a.chapterUrl.includes("/" + a.session + "RS/"));
    assert.ok(a.chapterUrl.includes("/CH_" + a.chapter.split("Chapter ")[1] + "_" + billCode(a.bill)));
    assert.ok(a.historyStatus.includes("Chapter " + a.chapter.split("Chapter ")[1]));
    if (/veto overridden/.test(b.outcome)) {
      assert.equal(a.enactment, "Governor's veto overridden");
      assert.match(a.chapterEnactmentNote, /^Gubernatorial Veto Override, /);
      assert.equal(a.overrideDatesInHistory.length, 2);
      assert.ok(a.vetoedByGovernor);
    } else if (/without/.test(b.outcome)) {
      assert.equal(a.enactment, "Became law without the Governor's signature (Article II, Section 17(c))");
      assert.match(a.chapterEnactmentNote, /^Enacted under Article II, § 17\(c\) of the Maryland Constitution, /);
    } else {
      assert.equal(a.enactment, "Approved by the Governor");
      assert.ok(b.outcome.includes("approved by the Governor " + a.chapterEnactmentNote.replace("Approved by the Governor, ", "").replace(/\.$/, "") + ";"));
    }
  }
  assert.equal(mdAudit.rollVerification.length, 40);
  assert.ok(mdAudit.rollVerification.every((r) => r.verified === true && r.lopsided === false && r.historyTallyChecked === true));
  assert.ok(
    mdAudit.rollVerification.every(
      (r) =>
        r.officialTally[0] === r.recomputedTally[0] &&
        r.officialTally[1] === r.recomputedTally[1] &&
        r.officialTally[2] === r.recomputedTally[2] &&
        r.historyTally[0] === r.officialTally[0] &&
        r.historyTally[1] === r.officialTally[1] &&
        r.memberRows === r.officialTally[0] + r.officialTally[1] + r.officialTally[2] &&
        (r.chamber === "S" ? r.memberRows === 47 : r.memberRows === 139 || r.memberRows === 141) &&
        Math.min(r.officialTally[0], r.officialTally[1]) / (r.officialTally[0] + r.officialTally[1]) >= 0.1 &&
        VOTE_URL.test(r.votesUrl) &&
        r.votesUrl.includes("/" + r.session + "RS/votes/" + (r.chamber === "S" ? "senate" : "house") + "/") &&
        /^(Senate|House) roll call #\d+ \((Veto override, 2026 Special Session|Third Readings? Passed.*)\)$/.test(r.motion) &&
        (r.kind !== "override" || r.officialTally[0] >= (r.chamber === "S" ? 29 : 85))
    )
  );
  // crossover candidate: stored, reported and linked
  assert.equal(mdAudit.candidateProfilesOnRollCalls.length, 1);
  const bo = mdAudit.candidateProfilesOnRollCalls[0];
  assert.equal(bo.id, "adrian_boafo");
  assert.equal(bo.memberKey, "H:Boafo");
  assert.equal(bo.storedRollCalls, 20);
  assert.equal(bo.linked, true);
  assert.equal(CMP.adrian_boafo.office, "U.S. House Candidate (MD-5)");
  assert.equal(CMP.adrian_boafo.heldOffice, "Maryland State Delegate", "Boafo linked");
});

test("selected roll calls are each chamber's final binding enactment vote and keep every member row in members", () => {
  const find = (s, b, c) => mdVotes.rolls.find((r) => r.s === s && r.b === b && r.c === c);
  for (const [s, b, c, d, t, seq, override] of [
    ["2025", "SB 848", "S", "2025-03-17", [29, 15, 3], 635, false],
    ["2025", "SB 848", "H", "2025-03-31", [98, 33, 10], 964, false],
    ["2025", "HB 424", "H", "2025-04-07", [100, 38, 3], 1319, false],
    ["2025", "HB 619", "H", "2025-02-27", [110, 23, 6], 239, false],
    ["2026", "SB 245", "S", "2026-02-03", [32, 12, 3], 60, false],
    ["2026", "SB 791", "H", "2026-04-11", [92, 37, 12], 1470, false],
    ["2026", "HB 862", "S", "2026-08-03", [33, 11, 3], 1393, true],
    ["2026", "HB 862", "H", "2026-08-03", [99, 30, 12], 1727, true],
    ["2026", "SB 141", "S", "2026-04-13", [28, 4, 15], 1338, false],
    ["2026", "HB 548", "H", "2026-04-11", [110, 18, 13], 1423, false],
  ]) {
    const r = find(s, b, c);
    assert.ok(r, s + " " + b + " " + c);
    assert.equal(r.d, d, b);
    assert.deepEqual(r.t, t, b);
    assert.ok(r.vk.endsWith("_seq" + seq), b + " " + r.vk);
    assert.equal(r.r, override ? "Veto override prevailed" : "Passed", b);
  }
  assert.equal(mdVotes.rolls.length, 40);
  assert.ok(mdVotes.rolls.every((r) => SESSIONS.has(r.s) && VOTE_URL.test(r.u) && r.u.includes("/" + r.s + "RS/votes/" + (r.c === "S" ? "senate" : "house") + "/")));
  assert.equal(Object.keys(mdVotes.bills).length, 20);
  let stored = 0;
  for (const r of mdVotes.rolls) {
    const keys = Object.keys(r.members);
    stored += keys.length;
    if (r.c === "S") assert.equal(keys.length, 47);
    else assert.ok(keys.length === 139 || keys.length === 141, "house rows " + keys.length);
    const cnt = (c) => keys.filter((n) => r.members[n] === c).length;
    assert.deepEqual([cnt("Y"), cnt("N"), cnt("A")], r.t, r.b + " " + r.c + " members tally");
    assert.ok(keys.every((n) => ["Y", "N", "A"].includes(r.members[n])));
    assert.ok(keys.every((n) => n.startsWith(r.c + ":") && mdVotes.memberNames[n] && !n.includes("*")), "member key without printed name");
    for (const [pid, code] of Object.entries(r.v)) {
      if (pid === "adrian_boafo") { assert.equal(r.members["H:Boafo"], code); continue; }
      assert.ok(ACTIVE_MD_IDS.has(pid), "non-active MD voter ID in roll: " + pid);
      assert.equal(r.c, "S");
      const printed = mdAudit.profiledLegislators[pid].matchedRollCallName;
      assert.equal(r.members["S:" + printed], code, pid + " v matches members");
    }
  }
  assert.equal(stored, TOTAL_ROWS);
  // Printed-name variants are normalized to one key, with printed names kept in memberNames.
  assert.equal(mdVotes.memberNames["S:Ferguson"], "Mr. President");
  assert.equal(mdVotes.memberNames["H:Jones, A."], "Jones, A. / Speaker");
  assert.equal(mdVotes.memberNames["H:Pena-Melnyk"], "Pena-Melnyk / Speaker");
  assert.equal(mdVotes.memberNames["H:Lewis, R."], "Lewis / Lewis, R.");
  assert.equal(mdVotes.memberNames["S:Jackson, C."], "Jackson / Jackson, C.");
  assert.ok(mdVotes.rolls.every((r) => !("S:Mr. President" in r.members) && !("H:Speaker" in r.members) && !("H:Lewis" in r.members) && !("S:Jackson" in r.members)));
  for (const r of mdVotes.rolls.filter((r) => r.c === "H")) {
    if (r.s === "2025") assert.ok("H:Jones, A." in r.members && "H:Pena-Melnyk" in r.members, "2025 Speaker Jones and Delegate Pena-Melnyk");
    else assert.ok("H:Pena-Melnyk" in r.members && "H:Jones, A." in r.members, "2026 Speaker Pena-Melnyk and Delegate Jones");
    assert.ok("H:Boafo" in r.members, "Delegate Adrian Boafo stored on every House roll");
  }
  // Profiled senators' rows are stored in members for all 20 Senate roll calls.
  for (const n of ["Ferguson", "King", "Hershey"]) assert.ok(mdVotes.rolls.filter((r) => r.c === "S").every((r) => "S:" + n in r.members));
});

test("mdCountingRolls returns all 40 counting floor roll calls, all contested, and every voter ID is an active Maryland legislator", () => {
  const counting = mdMod.mdCountingRolls(mdVotes, mdBills);
  assert.equal(counting.size, 40);
  for (const [idx] of counting) {
    const r = mdVotes.rolls[idx];
    assert.equal(mdMod.mdLopsided(r.t), false);
    assert.ok(Object.values(r.v).every((c) => c === "Y" || c === "N" || c === "A"));
    for (const pid of Object.keys(r.v)) assert.ok(ACTIVE_MD_IDS.has(pid) || pid === "adrian_boafo", "non-active MD voter ID in roll: " + pid);
  }
  const voters = new Set(mdVotes.rolls.flatMap((r) => Object.keys(r.v)));
  assert.deepEqual([...voters].sort(), ["adrian_boafo", ...PROFILED].sort());
  assert.equal(mdVotes.rolls.reduce((a, r) => a + Object.keys(r.v).length, 0), 80);
});

test("mdStateRecordFrom builds accurate State records for all 3 profiled Maryland senators and nothing for others", () => {
  for (const [pid, total] of [["bill_ferguson", 20], ["nancy_king", 19], ["steve_hershey", 20]]) {
    const rec = mdMod.mdStateRecordFrom(mdVotes, mdBills, pid);
    assert.ok(rec && rec.total === total, pid + " expected " + total + " Yes/No votes, got " + (rec && rec.total));
    assert.equal(rec.state, "MD");
    assert.equal(rec.stateName, "Maryland");
    assert.equal(rec.label, "State record (Maryland General Assembly)");
    assert.ok(rec.votes.every((v) => v.chamber === "senate" && v.chamberLabel === "Maryland Senate"));
    assert.ok(rec.votes.every((v) => VOTE_URL.test(v.sourceUrl) && BILL_URL.test(v.digestUrl)));
    assert.ok(rec.votes.every((v) => v.key.startsWith("MD-")));
    assert.ok(rec.votes.every((v) => v.issues.length >= 1 && v.issues.every((i) => CANONICAL_ISSUES.has(i.issueKey))));
  }
  assert.ok(mdMod.mdStateRecordFrom(mdVotes, mdBills, "bill_ferguson").votes.every((v) => v.position === "yea"));
  assert.ok(mdMod.mdStateRecordFrom(mdVotes, mdBills, "steve_hershey").votes.every((v) => v.position === "nay"));
  assert.ok(mdMod.mdStateRecordFrom(mdVotes, mdBills, "adrian_boafo"), "linked crossover candidate gets a State record");
  assert.equal(mdMod.mdStateRecordFrom(mdVotes, mdBills, "wes_moore"), null);
  assert.equal(mdMod.mdStateRecordFrom(mdVotes, mdBills, "robert_stivers"), null);
  assert.equal(mdMod.mdStateRecordFrom(mdVotes, mdBills, "andy_beshear"), null);
});

test("mdAttachStateRecordFrom builds full StateVotesPage for Maryland senators and leaves non-MD untouched", () => {
  const page = mdMod.mdAttachStateRecordFrom(mdVotes, mdBills, null, "nancy_king", { page: 1, pageSize: 20 });
  assert.ok(page && page.stateRecord);
  assert.equal(page.kind, "state-legislature-votes");
  assert.equal(page.total, page.stateRecord.total);
  assert.equal(page.items.length, Math.min(20, page.total));
  assert.equal(page.items[0].state, "MD");
  assert.equal(page.items[0].chamberLabel, "Maryland Senate");
  assert.equal(page.items[0].counted, true);
  assert.ok(page.items[0].countsToward.length >= 1);

  const untouched = { kind: "other", total: 0, items: [] };
  assert.strictEqual(mdMod.mdAttachStateRecordFrom(mdVotes, mdBills, untouched, "robert_stivers", { page: 1, pageSize: 20 }), untouched);
  assert.notStrictEqual(mdMod.mdAttachStateRecordFrom(mdVotes, mdBills, untouched, "adrian_boafo", { page: 1, pageSize: 20 }), untouched);
  assert.equal(mdMod.mdAttachStateRecordFrom(mdVotes, mdBills, null, "wes_moore", { page: 1, pageSize: 20 }), null);
});

test("voting-record function wires the Maryland State record directly outside Kentucky", () => {
  const fn = fs.readFileSync(path.join(ROOT, "netlify/functions/voting-record.mts"), "utf8");
  assert.match(fn, /import \{ mdAttachStateRecord \} from "\.\.\/lib\/md-legislature-votes\.js";/);
  assert.match(fn, /mdAttachStateRecord\(\s*(\/\/[^\n]*\n\s*)*(ky|la)AttachStateRecord\(/);
  const start = fn.indexOf("wyStateVotesPage(", fn.indexOf("async function getMemberStateVotes"));
  const end = fn.indexOf("return new Response", start);
  const seg = fn.slice(start, end).replace(/\/\/[^\n]*/g, "").replace(/"(?:[^"\\]|\\.)*"/g, '""');
  let depth = 0;
  for (const ch of seg) { if (ch === "(") depth++; else if (ch === ")") depth--; assert.ok(depth >= 0); }
  assert.equal(depth, 0, "state-votes chain parentheses are balanced");
  assert.match(seg.trim(), /politicianId, params\);$/);
  const calls = [...seg.matchAll(/(\w+AttachStateRecord|\w+StateVotesPage)\(/g)].map((m) => m[1]);
  const attaches = calls.filter((c) => c !== "wyStateVotesPage");
  const mi = attaches.indexOf("mdAttachStateRecord");
  assert.ok(mi >= 0, "mdAttachStateRecord is in the state-votes chain");
  assert.equal(attaches[mi + 1], "kyAttachStateRecord", "Maryland wraps Kentucky directly: " + attaches[mi + 1]);
  assert.equal(attaches.filter((c) => c === "mdAttachStateRecord").length, 1);
});

console.log("\nPassed " + pass + "/" + pass + " Maryland General Assembly voting record tests.");
