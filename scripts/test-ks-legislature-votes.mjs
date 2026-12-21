#!/usr/bin/env node
// Sequential test suite for State 42: Kansas Legislature voting record
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const ksBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-kansas-bills.json"), "utf8"));
const ksVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ks-legislature-votes.json"), "utf8"));
const ksAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ks-legislature-audit.json"), "utf8"));

const imapSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8"), imapSb);
const CANONICAL_ISSUES = new Set(Object.keys(imapSb.window.ISSUE_MAP || {}));

const cmpSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), cmpSb);
const activeKs = Object.entries(cmpSb.window.CMP_DATA || {}).filter(
  ([id, v]) =>
    v &&
    v.state === "Kansas" &&
    !v.former &&
    v.status !== "former" &&
    (/^(Kansas State Senator|Kansas State Representative|State Senate President|State House Speaker)$/i.test(v.office || ""))
);
const ACTIVE_KS_IDS = new Set(activeKs.map(([id]) => id));
// Sitting Kansas legislators profiled as 2026 statewide candidates, linked through heldOffice / heldDistrict.
const LINKED_KS = {
  cindy_holscher: { heldOffice: "Kansas State Senator", heldDistrict: "District 8", office: "Governor Candidate", slug: "sen_holscher_cindy_1" },
  jeffrey_klemp: { heldOffice: "Kansas State Senator", heldDistrict: "District 5", office: "Lieutenant Governor Candidate", slug: "sen_klemp_jeff_1" },
  pat_proctor: { heldOffice: "Kansas State Representative", heldDistrict: "District 41", office: "Secretary of State Candidate", slug: "rep_proctor_pat_1" },
  kc_ohaebosim: { heldOffice: "Kansas State Representative", heldDistrict: "District 89", office: "Lieutenant Governor Candidate", slug: "rep_ohaebosim_kc_1" },
};
const LINKED_KS_IDS = new Set(Object.keys(LINKED_KS));
const CMP = cmpSb.window.CMP_DATA || {};
// Every current sitting member matched into "v": 161 profiled legislators + 4 linked candidate profiles = 165.
const MATCHED_KS_IDS = new Set([...ACTIVE_KS_IDS, ...LINKED_KS_IDS]);
const BILL_URL = /^https:\/\/www\.kslegislature\.gov\/b2025_26\/bills\/[HS]B\d+\/$/;
const VOTE_URL = /^https:\/\/www\.kslegislature\.gov\/b2025_26\/vote\/\?apn=b2025_26\/year[12]\/(senate|house)\/legislative_days\/day\d{3}_\d{8}\/vote_records\/(vote_)?\d+_[HS]B\d+\.odt$/;
const SESSIONS = new Set(["2025", "2026"]);
const SESSION_LABEL = "2025-2026 Biennium (2025 Regular Session and 2026 Regular Session)";

const tmpOut = path.join(os.tmpdir(), "ks-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/ks-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const ksMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ✓ " + name);
}

console.log("Testing Kansas Legislature voting record (State 42)...");

test("vr-kansas-bills.json has 20 curated enacted 2025-2026 Kansas Acts with zero bill weights and canonical issue keys", () => {
  assert.equal(ksBills.state, "KS");
  assert.equal(ksBills.stateName, "Kansas");
  assert.equal(ksBills.legislature, "Kansas Legislature");
  assert.equal(ksBills.session, SESSION_LABEL);
  assert.equal(ksBills.bills.length, 20);
  assert.equal(ACTIVE_KS_IDS.size, 161);
  assert.ok(ACTIVE_KS_IDS.has("ty_masterson"));
  assert.equal(activeKs.filter(([, v]) => /Senator|Senate President/.test(v.office)).length, 38);
  assert.equal(activeKs.filter(([, v]) => /Representative/.test(v.office)).length, 123);
  for (const [id, e] of Object.entries(LINKED_KS)) {
    assert.equal(CMP[id].heldOffice, e.heldOffice, id);
    assert.equal(CMP[id].heldDistrict, e.heldDistrict, id);
    assert.equal(CMP[id].office, e.office, id);
    assert.equal(CMP[id].candidate, true, id);
    assert.ok(!ACTIVE_KS_IDS.has(id), id);
    const dup = activeKs.filter(([, v]) => String(v.district || "") === e.heldDistrict && (/Senator/.test(v.office) === /Senator/.test(e.heldOffice)));
    assert.equal(dup.length, 0, "duplicate profile for " + id + ": " + dup.map(([d]) => d));
  }

  const forbidden = new Set(["weight", "weightLevel", "isPrimary", "primary"]);
  const seenBills = new Set();
  for (const b of ksBills.bills) {
    assert.ok(ksMod.ksMappingOk(b), "ksMappingOk failed for " + b.session + " " + b.bill);
    assert.match(b.bill, /^[HS]B \d+$/);
    assert.ok(SESSIONS.has(b.session), "bad session " + b.session);
    assert.equal(b.year, Number(b.session));
    assert.equal(b.billNumber, Number(b.bill.split(" ")[1]));
    assert.match(b.outcome, new RegExp("^Enacted \\((signed by Governor|Governor's veto overridden by the Legislature) [A-Z][a-z]+ \\d{1,2}, " + b.year + "; " + b.year + " Session Laws of Kansas chapter \\d+\\)$"));
    assert.match(b.sourceUrl, BILL_URL);
    assert.ok(b.sourceUrl.endsWith("/bills/" + b.bill.replace(" ", "") + "/"), "sourceUrl bill " + b.bill);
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
  assert.ok(!/"(weight|weightLevel|isPrimary)"\s*:/.test(JSON.stringify(ksBills)));
  const bySession = {};
  for (const b of ksBills.bills) bySession[b.session] = (bySession[b.session] || 0) + 1;
  assert.deepEqual(bySession, { "2025": 10, "2026": 10 });
  assert.equal(ksBills.bills.filter((b) => /veto overridden/.test(b.outcome)).length, 15);
  assert.equal(ksBills.bills.filter((b) => /signed by Governor/.test(b.outcome)).length, 5);
  // SB 79 (2025), whose veto the House sustained, is not an enacted Act.
  assert.ok(!ksBills.bills.some((b) => b.bill === "SB 79"));
});

test("ksMappingOk rejects non-official URLs, other-style refs and extra issue fields (including weights)", () => {
  const sample = structuredClone(ksBills.bills[0]);
  assert.equal(ksMod.ksMappingOk(sample), true);
  assert.equal(ksMod.ksMappingOk({ ...sample, sourceUrl: "https://example.com/SB63" }), false);
  assert.equal(ksMod.ksMappingOk({ ...sample, sourceUrl: "https://www.legis.iowa.gov/legislation/billTracking/billHistory?billName=SF%20418&ga=91" }), false);
  assert.equal(ksMod.ksMappingOk({ ...sample, bill: "SF 63" }), false);
  assert.equal(ksMod.ksMappingOk({ ...sample, issues: [{ ...sample.issues[0], weight: 2 }] }), false);
  assert.equal(ksMod.ksMappingOk({ ...sample, issues: [{ ...sample.issues[0], isPrimary: true }] }), false);
  const votes = "https://www.kslegislature.gov/b2025_26/vote/?apn=b2025_26/year1/senate/legislative_days/day025_20250218/vote_records/vote_40_SB63.odt";
  assert.equal(ksMod.ksVotesUrl(votes, sample.sourceUrl), votes);
  assert.equal(ksMod.ksVotesUrl(sample.sourceUrl, "x"), sample.sourceUrl);
  assert.equal(ksMod.ksVotesUrl("https://example.com/vote", sample.sourceUrl), sample.sourceUrl);
});

test("ksLopsided enforces strict 10% minority threshold", () => {
  assert.equal(ksMod.ksLopsided([91, 9, 0]), true);
  assert.equal(ksMod.ksLopsided([90, 10, 0]), false);
  assert.equal(ksMod.ksLopsided([27, 3, 0]), false);
  assert.equal(ksMod.ksLopsided([18, 17, 1]), false);
  assert.equal(ksMod.ksLopsided([35, 0, 0]), true);
  assert.equal(ksMod.ksLopsided([0, 0, 0]), true);
});

test("ks-legislature-audit.json verifies the active profiled Kansas legislator, official Session Laws chapters, veto overrides, and allTalliesVerified", () => {
  assert.equal(ksAudit.state, "KS");
  assert.equal(ksAudit.allTalliesVerified, true);
  assert.deepEqual(ksAudit.unrecognizedNames, []);
  assert.deepEqual(ksAudit.ambiguousNames, []);
  assert.equal(ksAudit.counts.curatedBills, 20);
  assert.equal(ksAudit.counts.enactedByGovernorSignature, 5);
  assert.equal(ksAudit.counts.enactedByVetoOverride, 15);
  assert.equal(ksAudit.counts.selectedRolls, 40);
  assert.equal(ksAudit.counts.countingRolls, 40);
  assert.equal(ksAudit.counts.senateRolls, 20);
  assert.equal(ksAudit.counts.houseRolls, 20);
  assert.equal(ksAudit.counts.lopsidedRollsSkipped, 0);
  assert.equal(ksAudit.counts.totalChamberVoteRows, 3300);
  assert.equal(ksAudit.counts.memberRowsStored, 3300);
  assert.equal(ksAudit.counts.matchedActiveVoteRows, 3136);
  assert.equal(ksAudit.counts.activeSenateRoster, 38);
  assert.equal(ksAudit.counts.matchedActiveSenators, 38);
  assert.equal(ksAudit.counts.activeHouseRoster, 123);
  assert.equal(ksAudit.counts.matchedActiveHouse, 123);
  assert.equal(ksAudit.counts.activeProfiledLegislators, 161);
  assert.equal(ksAudit.counts.matchedActiveProfiledLegislators, 161);
  assert.equal(ksAudit.counts.linkedCandidateProfiles, 4);
  assert.equal(ksAudit.counts.linkedCandidateVoteRows, 80);
  assert.equal(ksAudit.counts.matchedVoteRowsIncludingLinkedCandidates, 3216);
  const nonRoster = [...ksAudit.nonRosterVoters.senate, ...ksAudit.nonRosterVoters.house];
  const nonRosterRows = nonRoster.reduce((a, x) => a + x.votes, 0);
  assert.equal(ksAudit.counts.totalChamberVoteRows, ksAudit.counts.matchedActiveVoteRows + ksAudit.counts.linkedCandidateVoteRows + nonRosterRows);
  assert.ok(!nonRoster.some((x) => /Masterson/.test(x.name)), "Senate President Masterson must not be logged as unprofiled");
  assert.equal(nonRoster.length, 8, "only the 8 departed member slugs stay unmatched");
  assert.equal(nonRosterRows, 84);
  assert.deepEqual(ksAudit.unmatchedActiveRoster.senate, []);
  assert.deepEqual(ksAudit.unmatchedActiveRoster.house, []);
  assert.equal(Object.keys(ksAudit.profiledLegislators).length, 161);
  assert.deepEqual(new Set(Object.keys(ksAudit.profiledLegislators)), ACTIVE_KS_IDS);
  assert.equal(ksAudit.profiledLegislators.ty_masterson.rollCalls, 20);
  assert.equal(ksAudit.profiledLegislators.ty_masterson.yes, 20);
  assert.equal(ksAudit.actVerification.acts.length, 20);
  for (const a of ksAudit.actVerification.acts) {
    const b = ksBills.bills.find((x) => x.bill === a.bill && x.session === a.session);
    assert.ok(b && b.outcome.includes("; " + a.sessionLawsChapter + ")"), "Session Laws chapter mismatch " + a.bill);
    assert.equal(a.sessionLawsHeaderChecked, true);
    assert.match(a.sessionLawsUrl, new RegExp("^https://www\\.sos\\.ks\\.gov/publications/sessionlaws/" + a.session + "/Chapter-\\d+-[HS]B-\\d+\\.html$"));
    if (/veto overridden/.test(b.outcome)) {
      assert.equal(a.enactment, "Governor's veto overridden");
      assert.equal(a.overrideCertified.length, 2);
      assert.ok(a.vetoedByGovernor && a.governorVetoMessageUrl);
      assert.equal(a.signedByGovernor, null);
    } else {
      assert.equal(a.enactment, "Signed by Governor");
      assert.ok(b.outcome.includes("signed by Governor " + a.signedByGovernor + ";"));
    }
  }
  assert.equal(ksAudit.rollVerification.length, 40);
  assert.ok(ksAudit.rollVerification.every((r) => r.verified === true && r.lopsided === false));
  assert.ok(
    ksAudit.rollVerification.every(
      (r) =>
        r.officialTally[0] === r.recomputedTally[0] &&
        r.officialTally[1] === r.recomputedTally[1] &&
        r.officialTally[2] === r.recomputedTally[2] &&
        r.memberRows === r.officialTally[0] + r.officialTally[1] + r.officialTally[2] &&
        (r.chamber === "S" ? r.memberRows === 40 : r.memberRows === 125) &&
        Math.min(r.officialTally[0], r.officialTally[1]) / (r.officialTally[0] + r.officialTally[1]) >= 0.1 &&
        VOTE_URL.test(r.votesUrl) &&
        r.votesUrl.includes(r.chamber === "S" ? "/senate/" : "/house/") &&
        /^(Senate|House) roll call #\d+ \((Veto override prevailed|Passed|Concurred|Conference committee report adopted)\)$/.test(r.motion) &&
        (r.kind !== "override" || r.officialTally[0] >= (r.chamber === "S" ? 27 : 84))
    )
  );
});

test("selected roll calls are each chamber's final binding enactment vote and keep every member row keyed by official legislator slug", () => {
  const find = (s, b, c) => ksVotes.rolls.find((r) => r.s === s && r.b === b && r.c === c);
  for (const [s, b, c, d, t, rc, override] of [
    ["2025", "SB 63", "S", "2025-02-18", [31, 9, 0], 40, true],
    ["2025", "SB 63", "H", "2025-02-18", [85, 34, 6], 78, true],
    ["2025", "SB 6", "S", "2025-03-17", [30, 10, 0], 137, false],
    ["2025", "HB 2054", "H", "2025-03-27", [72, 52, 1], 367, false],
    ["2026", "HB 2183", "S", "2025-03-27", [30, 10, 0], 302, false],
    ["2026", "HB 2183", "H", "2026-01-22", [83, 39, 3], 12, false],
    ["2026", "SB 244", "S", "2026-02-17", [31, 9, 0], 53, true],
    ["2026", "SB 244", "H", "2026-02-18", [87, 37, 1], 132, true],
    ["2026", "SB 391", "H", "2026-04-10", [85, 38, 2], 431, true],
  ]) {
    const r = find(s, b, c);
    assert.ok(r, s + " " + b + " " + c);
    assert.equal(r.d, d, b);
    assert.deepEqual(r.t, t, b);
    assert.ok(r.vk.endsWith("_rc" + rc), b + " " + r.vk);
    assert.equal(r.r, override ? "Veto override prevailed" : "Passed", b);
  }
  assert.equal(ksVotes.rolls.length, 40);
  assert.ok(ksVotes.rolls.every((r) => SESSIONS.has(r.s) && VOTE_URL.test(r.u) && r.u.includes(r.c === "S" ? "/senate/" : "/house/")));
  assert.equal(Object.keys(ksVotes.bills).length, 20);
  let stored = 0;
  for (const r of ksVotes.rolls) {
    const slugs = Object.keys(r.members);
    stored += slugs.length;
    assert.equal(slugs.length, r.c === "S" ? 40 : 125);
    const cnt = (c) => slugs.filter((n) => r.members[n] === c).length;
    assert.deepEqual([cnt("Y"), cnt("N"), cnt("A")], r.t, r.b + " " + r.c + " members tally");
    assert.ok(slugs.every((n) => ["Y", "N", "A"].includes(r.members[n])));
    assert.ok(slugs.every((n) => n.startsWith(r.c === "S" ? "sen_" : "rep_") && ksVotes.memberNames[n]), "slug without printed name");
  }
  assert.equal(stored, 3300);
  // The two 2025 senators both printed as "Sen. J. Claeys" stay distinct by slug.
  assert.equal(ksVotes.memberNames.sen_claeys_jr_1, "Sen. J. Claeys");
  assert.equal(ksVotes.memberNames.sen_claeys_joseph_1, "Sen. Claeys");
  const sb63s = find("2025", "SB 63", "S");
  assert.ok("sen_claeys_jr_1" in sb63s.members && "sen_claeys_joseph_1" in sb63s.members);
  // Candidate crossover profiles are kept in members and linked into v through heldOffice / heldDistrict.
  assert.ok(ksVotes.rolls.filter((r) => r.c === "S").every((r) => "sen_holscher_cindy_1" in r.members && "sen_klemp_jeff_1" in r.members));
  assert.ok(ksVotes.rolls.filter((r) => r.c === "H").every((r) => "rep_proctor_pat_1" in r.members && "rep_ohaebosim_kc_1" in r.members));
  assert.deepEqual(ksAudit.candidateProfilesOnRollCalls.map((x) => x.id).sort(), ["cindy_holscher", "jeffrey_klemp", "kc_ohaebosim", "pat_proctor"]);
  assert.ok(ksAudit.candidateProfilesOnRollCalls.every((x) => x.rollCalls === 20 && x.linkedVoteRows === 20));
  for (const [id, e] of Object.entries(LINKED_KS)) {
    const ch = e.slug.startsWith("sen_") ? "S" : "H";
    assert.ok(ksVotes.rolls.filter((r) => r.c === ch).every((r) => r.v[id] === r.members[e.slug]), id + " linked vote equals stored member row");
  }
});

test("ksCountingRolls returns all 40 counting floor roll calls, all contested, and every voter ID is an active Kansas legislator", () => {
  const counting = ksMod.ksCountingRolls(ksVotes, ksBills);
  assert.equal(counting.size, 40);
  for (const [idx] of counting) {
    const r = ksVotes.rolls[idx];
    assert.equal(ksMod.ksLopsided(r.t), false);
    assert.ok(Object.values(r.v).every((c) => c === "Y" || c === "N" || c === "A"));
    for (const pid of Object.keys(r.v)) assert.ok(MATCHED_KS_IDS.has(pid), "non-active KS voter ID in roll: " + pid);
  }
  const voters = new Set(ksVotes.rolls.flatMap((r) => Object.keys(r.v)));
  assert.equal(voters.size, 165);
  assert.deepEqual(voters, MATCHED_KS_IDS);
  assert.ok(ksVotes.rolls.filter((r) => r.v.ty_masterson).every((r) => r.c === "S" && r.v.ty_masterson === r.members.sen_masterson_ty_1));
});

test("ksStateRecordFrom builds accurate StateRecord for Senate President Ty Masterson", () => {
  const rec = ksMod.ksStateRecordFrom(ksVotes, ksBills, "ty_masterson");
  assert.ok(rec && rec.total === 20, "expected Senate President Ty Masterson to have 20 Senate Yes/No votes");
  assert.equal(rec.state, "KS");
  assert.equal(rec.stateName, "Kansas");
  assert.equal(rec.label, "State record (Kansas Legislature)");
  assert.ok(rec.votes.every((v) => v.chamber === "senate" && v.chamberLabel === "Kansas Senate"));
  assert.ok(rec.votes.every((v) => v.position === "yea"));
  assert.ok(rec.votes.every((v) => VOTE_URL.test(v.sourceUrl) && BILL_URL.test(v.digestUrl)));
  assert.ok(rec.votes.every((v) => v.key.startsWith("KS-")));
  for (const [id, e] of Object.entries(LINKED_KS)) {
    const rec2 = ksMod.ksStateRecordFrom(ksVotes, ksBills, id);
    const yn = ksVotes.rolls.filter((r) => (r.v[id] === "Y" || r.v[id] === "N")).length;
    assert.ok(rec2 && rec2.total === yn && yn > 0, id + " linked State record");
    const label = /Senator/.test(e.heldOffice) ? "Kansas Senate" : "Kansas House";
    assert.ok(rec2.votes.every((v) => v.chamberLabel === label), id + " chamber");
  }
  assert.equal(ksMod.ksStateRecordFrom(ksVotes, ksBills, "chris_welch"), null);
});

test("ksAttachStateRecordFrom builds full StateVotesPage for the Kansas Senate President and leaves non-KS untouched", () => {
  const page = ksMod.ksAttachStateRecordFrom(ksVotes, ksBills, null, "ty_masterson", { page: 1, pageSize: 20 });
  assert.ok(page && page.stateRecord);
  assert.equal(page.kind, "state-legislature-votes");
  assert.equal(page.total, page.stateRecord.total);
  assert.equal(page.items.length, Math.min(20, page.total));
  assert.equal(page.items[0].state, "KS");
  assert.equal(page.items[0].chamberLabel, "Kansas Senate");
  assert.equal(page.items[0].counted, true);
  assert.ok(page.items[0].countsToward.length >= 1);

  const untouched = { kind: "other", total: 0, items: [] };
  assert.strictEqual(ksMod.ksAttachStateRecordFrom(ksVotes, ksBills, untouched, "chris_welch", { page: 1, pageSize: 20 }), untouched);
});

test("voting-record function wires the Kansas State record directly outside the newest state", () => {
  const fn = fs.readFileSync(path.join(ROOT, "netlify/functions/voting-record.mts"), "utf8");
  assert.match(fn, /import \{ ksAttachStateRecord \} from "\.\.\/lib\/ks-legislature-votes\.js";/);
  const start = fn.indexOf("wyStateVotesPage(", fn.indexOf("async function getMemberStateVotes"));
  const end = fn.indexOf("return new Response", start);
  const seg = fn.slice(start, end).replace(/\/\/[^\n]*/g, "").replace(/"(?:[^"\\]|\\.)*"/g, '""');
  let depth = 0;
  for (const ch of seg) { if (ch === "(") depth++; else if (ch === ")") depth--; assert.ok(depth >= 0); }
  assert.equal(depth, 0, "state-votes chain parentheses are balanced");
  assert.match(seg.trim(), /politicianId, params\);$/);
  const calls = [...seg.matchAll(/(\w+AttachStateRecord|\w+StateVotesPage)\(/g)].map((m) => m[1]);
  const attaches = calls.filter((c) => c !== "wyStateVotesPage");
  const ki = attaches.indexOf("ksAttachStateRecord");
  assert.ok(ki >= 0, "ksAttachStateRecord is in the state-votes chain");
  assert.equal(attaches.filter((c) => c === "ksAttachStateRecord").length, 1);
  assert.ok(["ctAttachStateRecord", "iaAttachStateRecord"].includes(attaches[ki + 1]), "Kansas wraps the newest state directly: " + attaches[ki + 1]);
});

console.log("\nPassed " + pass + "/" + pass + " Kansas Legislature voting record tests.");
