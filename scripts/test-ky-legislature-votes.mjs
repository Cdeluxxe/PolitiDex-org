#!/usr/bin/env node
// Sequential test suite for State 43: Kentucky General Assembly voting record
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const kyBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-kentucky-bills.json"), "utf8"));
const kyVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ky-legislature-votes.json"), "utf8"));
const kyAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ky-legislature-audit.json"), "utf8"));

const imapSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8"), imapSb);
const CANONICAL_ISSUES = new Set(Object.keys(imapSb.window.ISSUE_MAP || {}));

const cmpSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), cmpSb);
const activeKy = Object.entries(cmpSb.window.CMP_DATA || {}).filter(
  ([id, v]) =>
    v &&
    v.state === "Kentucky" &&
    !v.former &&
    v.status !== "former" &&
    /^(Kentucky State Senator|Kentucky State Representative|State Senate President|State House Speaker)$/i.test(v.office || "")
);
const ACTIVE_KY_IDS = new Set(activeKy.map(([id]) => id));
const PROFILED = ["gerald_neal", "max_wise", "robert_stivers"];
const BILL_URL = /^https:\/\/apps\.legislature\.ky\.gov\/record\/2[56]rs\/[hs]b\d+\.html$/;
const VOTE_URL = /^https:\/\/apps\.legislature\.ky\.gov\/record\/2[56]rs\/[hs]b\d+\/vote_history\.pdf$/;
const ACTS_URL = /^https:\/\/apps\.legislature\.ky\.gov\/law\/acts\/2[56]RS\/documents\/\d{4}\.pdf$/;
const SESSIONS = new Set(["2025", "2026"]);
const SESSION_LABEL = "2025 Regular Session and 2026 Regular Session";

const tmpOut = path.join(os.tmpdir(), "ky-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/ky-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const kyMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ✓ " + name);
}

console.log("Testing Kentucky General Assembly voting record (State 43)...");

test("vr-kentucky-bills.json has 20 curated enacted 2025-2026 Kentucky Acts with zero bill weights and canonical issue keys", () => {
  assert.equal(kyBills.state, "KY");
  assert.equal(kyBills.stateName, "Kentucky");
  assert.equal(kyBills.legislature, "Kentucky General Assembly");
  assert.equal(kyBills.session, SESSION_LABEL);
  assert.equal(kyBills.bills.length, 20);
  assert.equal(ACTIVE_KY_IDS.size, 3);
  assert.deepEqual([...ACTIVE_KY_IDS].sort(), PROFILED);

  const forbidden = new Set(["weight", "weightLevel", "isPrimary", "primary"]);
  const seenBills = new Set();
  for (const b of kyBills.bills) {
    assert.ok(kyMod.kyMappingOk(b), "kyMappingOk failed for " + b.session + " " + b.bill);
    assert.match(b.bill, /^[HS]B \d+$/);
    assert.ok(SESSIONS.has(b.session), "bad session " + b.session);
    assert.equal(b.year, Number(b.session));
    assert.equal(b.billNumber, Number(b.bill.split(" ")[1]));
    assert.match(b.outcome, new RegExp("^Enacted \\((signed by Governor|Governor's veto overridden by the General Assembly|became law without Governor's signature) [A-Z][a-z]+ \\d{1,2}, " + b.year + "; " + b.year + " Acts Chapter \\d+\\)$"));
    assert.match(b.sourceUrl, BILL_URL);
    assert.ok(b.sourceUrl.endsWith("/" + b.session.slice(2) + "rs/" + b.bill.replace(" ", "").toLowerCase() + ".html"), "sourceUrl bill " + b.bill);
    assert.match(b.officialTitle, /^AN ACT /);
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
  assert.ok(!/"(weight|weightLevel|isPrimary)"\s*:/.test(JSON.stringify(kyBills)));
  const bySession = {};
  for (const b of kyBills.bills) bySession[b.session] = (bySession[b.session] || 0) + 1;
  assert.deepEqual(bySession, { "2025": 10, "2026": 10 });
  assert.equal(kyBills.bills.filter((b) => /veto overridden/.test(b.outcome)).length, 14);
  assert.equal(kyBills.bills.filter((b) => /became law without/.test(b.outcome)).length, 5);
  assert.equal(kyBills.bills.filter((b) => /signed by Governor/.test(b.outcome)).length, 1);
  // HB 424 (2025, public university faculty employment) has no accurate canonical issue key, so it is not curated.
  assert.ok(!kyBills.bills.some((b) => b.session === "2025" && b.bill === "HB 424"));
  assert.ok(kyBills.bills.some((b) => b.session === "2025" && b.bill === "HB 137"));
});

test("kyMappingOk rejects non-official URLs, other-style refs and extra issue fields (including weights)", () => {
  const sample = structuredClone(kyBills.bills[0]);
  assert.equal(kyMod.kyMappingOk(sample), true);
  assert.equal(kyMod.kyMappingOk({ ...sample, sourceUrl: "https://example.com/hb4" }), false);
  assert.equal(kyMod.kyMappingOk({ ...sample, sourceUrl: "https://www.kslegislature.gov/b2025_26/bills/SB63/" }), false);
  assert.equal(kyMod.kyMappingOk({ ...sample, sourceUrl: "https://apps.legislature.ky.gov/record/24rs/hb4.html" }), false);
  assert.equal(kyMod.kyMappingOk({ ...sample, bill: "HF 4" }), false);
  assert.equal(kyMod.kyMappingOk({ ...sample, issues: [{ ...sample.issues[0], weight: 2 }] }), false);
  assert.equal(kyMod.kyMappingOk({ ...sample, issues: [{ ...sample.issues[0], isPrimary: true }] }), false);
  assert.equal(kyMod.kyMappingOk({ ...sample, issues: [] }), false);
  const votes = "https://apps.legislature.ky.gov/record/26rs/hb1/vote_history.pdf";
  assert.equal(kyMod.kyVotesUrl(votes, sample.sourceUrl), votes);
  assert.equal(kyMod.kyVotesUrl(sample.sourceUrl, "x"), sample.sourceUrl);
  assert.equal(kyMod.kyVotesUrl("https://example.com/vote", sample.sourceUrl), sample.sourceUrl);
});

test("kyLopsided enforces strict 10% minority threshold", () => {
  assert.equal(kyMod.kyLopsided([91, 9, 0]), true);
  assert.equal(kyMod.kyLopsided([90, 10, 0]), false);
  assert.equal(kyMod.kyLopsided([27, 3, 0]), false);
  assert.equal(kyMod.kyLopsided([18, 17, 1]), false);
  assert.equal(kyMod.kyLopsided([35, 0, 0]), true);
  assert.equal(kyMod.kyLopsided([0, 0, 0]), true);
});

test("ky-legislature-audit.json verifies the 3 active profiled Kentucky senators, official Acts chapters, enactment notes, and allTalliesVerified", () => {
  assert.equal(kyAudit.state, "KY");
  assert.equal(kyAudit.allTalliesVerified, true);
  assert.deepEqual(kyAudit.unrecognizedNames, []);
  assert.deepEqual(kyAudit.ambiguousNames, []);
  const c = kyAudit.counts;
  assert.equal(c.curatedBills, 20);
  assert.equal(c.enactedByGovernorSignature, 1);
  assert.equal(c.enactedByVetoOverride, 14);
  assert.equal(c.enactedWithoutGovernorSignature, 5);
  assert.equal(c.selectedRolls, 40);
  assert.equal(c.countingRolls, 40);
  assert.equal(c.senateRolls, 20);
  assert.equal(c.houseRolls, 20);
  assert.equal(c.lopsidedRollsSkipped, 0);
  assert.equal(c.totalChamberVoteRows, 2760);
  assert.equal(c.memberRowsStored, 2760);
  assert.equal(c.matchedActiveVoteRows, 60);
  assert.equal(c.activeSenateRoster, 3);
  assert.equal(c.matchedActiveSenators, 3);
  assert.equal(c.activeHouseRoster, 0);
  assert.equal(c.matchedActiveHouse, 0);
  assert.equal(c.activeProfiledLegislators, 3);
  assert.equal(c.matchedActiveProfiledLegislators, 3);
  const nonRoster = [...kyAudit.nonRosterVoters.senate, ...kyAudit.nonRosterVoters.house];
  const nonRosterRows = nonRoster.reduce((a, x) => a + x.votes, 0);
  assert.equal(c.totalChamberVoteRows, c.matchedActiveVoteRows + nonRosterRows);
  assert.ok(!nonRoster.some((x) => /^(Stivers|Wise|Neal)$/.test(x.name)), "profiled Kentucky senators must not be logged as unprofiled");
  assert.deepEqual(kyAudit.unmatchedActiveRoster.senate, []);
  assert.deepEqual(kyAudit.unmatchedActiveRoster.house, []);
  assert.deepEqual(Object.keys(kyAudit.profiledLegislators).sort(), PROFILED);
  assert.equal(kyAudit.profiledLegislators.robert_stivers.rollCalls, 20);
  assert.equal(kyAudit.profiledLegislators.robert_stivers.yes, 19);
  assert.equal(kyAudit.profiledLegislators.robert_stivers.notVoting, 1);
  assert.equal(kyAudit.profiledLegislators.max_wise.yes, 20);
  assert.equal(kyAudit.profiledLegislators.gerald_neal.no, 20);
  assert.equal(kyAudit.actVerification.acts.length, 20);
  for (const a of kyAudit.actVerification.acts) {
    const b = kyBills.bills.find((x) => x.bill === a.bill && x.session === a.session);
    assert.ok(b && b.outcome.includes("; " + a.actsChapter + ")"), "Acts chapter mismatch " + a.bill);
    assert.equal(a.actsHeaderChecked, true);
    assert.match(a.actsChapterUrl, ACTS_URL);
    assert.ok(a.actsChapterUrl.includes("/" + a.session.slice(2) + "RS/"));
    assert.ok(a.lastAction.includes("Acts Ch. " + a.actsChapter.split("Chapter ")[1] + ")"));
    if (/veto overridden/.test(b.outcome)) {
      assert.equal(a.enactment, "Governor's veto overridden");
      assert.match(a.actsEnactmentNote, /^Veto Overridden /);
      assert.equal(a.overrideDatesInHistory.length, 2);
      assert.ok(a.vetoedByGovernor && a.governorVetoMessageUrl && a.governorVetoMessageUrl.endsWith("/veto.pdf"));
    } else if (/without/.test(b.outcome)) {
      assert.equal(a.enactment, "Became law without Governor's signature");
      assert.match(a.actsEnactmentNote, /^Became law without Governor's signature /);
    } else {
      assert.equal(a.enactment, "Signed by Governor");
      assert.ok(b.outcome.includes("signed by Governor " + a.actsEnactmentNote.replace("Signed by Governor ", "").replace(/\.$/, "") + ";"));
    }
  }
  assert.equal(kyAudit.rollVerification.length, 40);
  assert.ok(kyAudit.rollVerification.every((r) => r.verified === true && r.lopsided === false && r.historyTallyChecked === true));
  assert.ok(
    kyAudit.rollVerification.every(
      (r) =>
        r.officialTally[0] === r.recomputedTally[0] &&
        r.officialTally[1] === r.recomputedTally[1] &&
        r.officialTally[2] === r.recomputedTally[2] &&
        r.memberRows === r.officialTally[0] + r.officialTally[1] + r.officialTally[2] &&
        (r.chamber === "S" ? r.memberRows === 38 : r.memberRows === 100) &&
        Math.min(r.officialTally[0], r.officialTally[1]) / (r.officialTally[0] + r.officialTally[1]) >= 0.1 &&
        VOTE_URL.test(r.votesUrl) &&
        r.votesUrl.includes("/" + r.session.slice(2) + "rs/" + r.bill.replace(" ", "").toLowerCase() + "/") &&
        /^(Senate|House) roll call #\d+ \((Veto override|.+)\)$/.test(r.motion) &&
        (r.kind !== "override" || r.officialTally[0] >= (r.chamber === "S" ? 20 : 51))
    )
  );
});

test("selected roll calls are each chamber's final binding enactment vote and keep every member row in members", () => {
  const find = (s, b, c) => kyVotes.rolls.find((r) => r.s === s && r.b === b && r.c === c);
  for (const [s, b, c, d, t, rc, override] of [
    ["2025", "HB 4", "S", "2025-03-27", [32, 6, 0], 3664, true],
    ["2025", "HB 4", "H", "2025-03-27", [79, 19, 2], 330, true],
    ["2025", "HB 137", "S", "2025-03-12", [31, 6, 1], 3491, false],
    ["2025", "HB 137", "H", "2025-02-19", [73, 16, 11], 32, false],
    ["2025", "HB 45", "S", "2025-03-11", [29, 6, 3], 3467, false],
    ["2025", "SB 2", "H", "2025-03-14", [73, 12, 15], 309, false],
    ["2026", "HB 1", "H", "2026-03-16", [77, 14, 9], 255, true],
    ["2026", "HB 1", "S", "2026-03-17", [31, 5, 2], 3943, true],
    ["2026", "SB 199", "S", "2026-03-31", [24, 12, 2], 4084, true],
    ["2026", "SB 199", "H", "2026-04-01", [56, 32, 12], 409, true],
    ["2026", "SB 8", "S", "2026-04-01", [32, 5, 1], 4142, false],
  ]) {
    const r = find(s, b, c);
    assert.ok(r, s + " " + b + " " + c);
    assert.equal(r.d, d, b);
    assert.deepEqual(r.t, t, b);
    assert.ok(r.vk.endsWith((c === "S" ? "_rsn" : "_rcs") + rc), b + " " + r.vk);
    assert.equal(r.r, override ? "Veto override prevailed" : "Passed", b);
  }
  assert.equal(kyVotes.rolls.length, 40);
  assert.ok(kyVotes.rolls.every((r) => SESSIONS.has(r.s) && VOTE_URL.test(r.u)));
  assert.equal(Object.keys(kyVotes.bills).length, 20);
  let stored = 0;
  for (const r of kyVotes.rolls) {
    const keys = Object.keys(r.members);
    stored += keys.length;
    assert.equal(keys.length, r.c === "S" ? 38 : 100);
    const cnt = (c) => keys.filter((n) => r.members[n] === c).length;
    assert.deepEqual([cnt("Y"), cnt("N"), cnt("A")], r.t, r.b + " " + r.c + " members tally");
    assert.ok(keys.every((n) => ["Y", "N", "A"].includes(r.members[n])));
    assert.ok(keys.every((n) => n.startsWith(r.c + ":") && kyVotes.memberNames[n]), "member key without printed name");
    for (const [pid, code] of Object.entries(r.v)) {
      assert.ok(ACTIVE_KY_IDS.has(pid), "non-active KY voter ID in roll: " + pid);
      assert.equal(r.c, "S");
      const printed = kyAudit.profiledLegislators[pid].matchedRollCallName;
      assert.equal(r.members["S:" + printed], code, pid + " v matches members");
    }
  }
  assert.equal(stored, 2760);
  // Printed-name variants of the same House member are normalized to one key.
  assert.equal(kyVotes.memberNames["H:Lewis C"], "Lewis / Lewis C");
  assert.ok(kyVotes.rolls.every((r) => r.c !== "H" || (!("H:Lewis" in r.members) && "H:Lewis C" in r.members)));
  // Profiled senators' rows are stored in members for all 20 Senate roll calls.
  for (const n of ["Stivers", "Wise", "Neal"]) assert.ok(kyVotes.rolls.filter((r) => r.c === "S").every((r) => "S:" + n in r.members));
});

test("kyCountingRolls returns all 40 counting floor roll calls, all contested, and every voter ID is an active Kentucky legislator", () => {
  const counting = kyMod.kyCountingRolls(kyVotes, kyBills);
  assert.equal(counting.size, 40);
  for (const [idx] of counting) {
    const r = kyVotes.rolls[idx];
    assert.equal(kyMod.kyLopsided(r.t), false);
    assert.ok(Object.values(r.v).every((c) => c === "Y" || c === "N" || c === "A"));
    for (const pid of Object.keys(r.v)) assert.ok(ACTIVE_KY_IDS.has(pid), "non-active KY voter ID in roll: " + pid);
  }
  const voters = new Set(kyVotes.rolls.flatMap((r) => Object.keys(r.v)));
  assert.deepEqual([...voters].sort(), PROFILED);
  assert.equal(kyVotes.rolls.reduce((a, r) => a + Object.keys(r.v).length, 0), 60);
});

test("kyStateRecordFrom builds accurate State records for all 3 profiled Kentucky senators and nothing for others", () => {
  for (const [pid, total] of [["robert_stivers", 19], ["max_wise", 20], ["gerald_neal", 20]]) {
    const rec = kyMod.kyStateRecordFrom(kyVotes, kyBills, pid);
    assert.ok(rec && rec.total === total, pid + " expected " + total + " Yes/No votes, got " + (rec && rec.total));
    assert.equal(rec.state, "KY");
    assert.equal(rec.stateName, "Kentucky");
    assert.equal(rec.label, "State record (Kentucky General Assembly)");
    assert.ok(rec.votes.every((v) => v.chamber === "senate" && v.chamberLabel === "Kentucky Senate"));
    assert.ok(rec.votes.every((v) => VOTE_URL.test(v.sourceUrl) && BILL_URL.test(v.digestUrl)));
    assert.ok(rec.votes.every((v) => v.key.startsWith("KY-")));
    assert.ok(rec.votes.every((v) => v.issues.length >= 1 && v.issues.every((i) => CANONICAL_ISSUES.has(i.issueKey))));
  }
  assert.ok(kyMod.kyStateRecordFrom(kyVotes, kyBills, "robert_stivers").votes.every((v) => v.position === "yea"));
  assert.ok(kyMod.kyStateRecordFrom(kyVotes, kyBills, "gerald_neal").votes.every((v) => v.position === "nay"));
  assert.equal(kyMod.kyStateRecordFrom(kyVotes, kyBills, "andy_beshear"), null);
  assert.equal(kyMod.kyStateRecordFrom(kyVotes, kyBills, "ty_masterson"), null);
  assert.equal(kyMod.kyStateRecordFrom(kyVotes, kyBills, "chris_welch"), null);
});

test("kyAttachStateRecordFrom builds full StateVotesPage for Kentucky senators and leaves non-KY untouched", () => {
  const page = kyMod.kyAttachStateRecordFrom(kyVotes, kyBills, null, "max_wise", { page: 1, pageSize: 20 });
  assert.ok(page && page.stateRecord);
  assert.equal(page.kind, "state-legislature-votes");
  assert.equal(page.total, page.stateRecord.total);
  assert.equal(page.items.length, Math.min(20, page.total));
  assert.equal(page.items[0].state, "KY");
  assert.equal(page.items[0].chamberLabel, "Kentucky Senate");
  assert.equal(page.items[0].counted, true);
  assert.ok(page.items[0].countsToward.length >= 1);

  const untouched = { kind: "other", total: 0, items: [] };
  assert.strictEqual(kyMod.kyAttachStateRecordFrom(kyVotes, kyBills, untouched, "chris_welch", { page: 1, pageSize: 20 }), untouched);
  assert.strictEqual(kyMod.kyAttachStateRecordFrom(kyVotes, kyBills, untouched, "ty_masterson", { page: 1, pageSize: 20 }), untouched);
  assert.equal(kyMod.kyAttachStateRecordFrom(kyVotes, kyBills, null, "andy_beshear", { page: 1, pageSize: 20 }), null);
});

test("voting-record function wires the Kentucky State record directly outside Kansas", () => {
  const fn = fs.readFileSync(path.join(ROOT, "netlify/functions/voting-record.mts"), "utf8");
  assert.match(fn, /import \{ kyAttachStateRecord \} from "\.\.\/lib\/ky-legislature-votes\.js";/);
  assert.match(fn, /kyAttachStateRecord\(\s*(\/\/[^\n]*\n\s*)*ksAttachStateRecord\(/);
  const start = fn.indexOf("wyStateVotesPage(", fn.indexOf("async function getMemberStateVotes"));
  const end = fn.indexOf("return new Response", start);
  const seg = fn.slice(start, end).replace(/\/\/[^\n]*/g, "").replace(/"(?:[^"\\]|\\.)*"/g, '""');
  let depth = 0;
  for (const ch of seg) { if (ch === "(") depth++; else if (ch === ")") depth--; assert.ok(depth >= 0); }
  assert.equal(depth, 0, "state-votes chain parentheses are balanced");
  assert.match(seg.trim(), /politicianId, params\);$/);
  const calls = [...seg.matchAll(/(\w+AttachStateRecord|\w+StateVotesPage)\(/g)].map((m) => m[1]);
  const attaches = calls.filter((c) => c !== "wyStateVotesPage");
  const ki = attaches.indexOf("kyAttachStateRecord");
  assert.ok(ki >= 0, "kyAttachStateRecord is in the state-votes chain");
  assert.equal(attaches.filter((c) => c === "kyAttachStateRecord").length, 1);
  assert.equal(attaches[ki + 1], "ksAttachStateRecord", "Kentucky wraps Kansas directly: " + attaches[ki + 1]);
});

console.log("\nPassed " + pass + "/" + pass + " Kentucky General Assembly voting record tests.");
