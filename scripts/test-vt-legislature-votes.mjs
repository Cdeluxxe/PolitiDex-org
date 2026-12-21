#!/usr/bin/env node
// Sequential test suite for State 48: Vermont General Assembly voting record
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const vtBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-vermont-bills.json"), "utf8"));
const vtVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vt-legislature-votes.json"), "utf8"));
const vtAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vt-legislature-audit.json"), "utf8"));

const imapSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8"), imapSb);
const CANONICAL_ISSUES = new Set(Object.keys(imapSb.window.ISSUE_MAP || {}));

const cmpSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), cmpSb);
const activeVt = Object.entries(cmpSb.window.CMP_DATA || {}).filter(
  ([, v]) =>
    v &&
    v.state === "Vermont" &&
    !v.former &&
    v.status !== "former" &&
    /^(Vermont State Senator|Vermont State Representative|State Senate President|State House Speaker)$/i.test(v.office || "")
);
const ACTIVE_VT_IDS = new Set(activeVt.map(([id]) => id));
const ACTIVE_SENATE_IDS = activeVt.filter(([, v]) => /Senator|Senate/i.test(v.office || "")).map(([id]) => id);
const ACTIVE_HOUSE_IDS = activeVt.filter(([, v]) => /Representative|House/i.test(v.office || "")).map(([id]) => id);

const BILL_URL = /^https:\/\/legislature\.vermont\.gov\/bill\/status\/2026\/(?:[HS]|PR)\.\d+$/;
const VOTE_URL = /^https:\/\/legislature\.vermont\.gov\/bill\/roll-call\/2026\/\d+$/;
const SESSIONS = new Set(["2025", "2026"]);
const SESSION_LABEL = "2025-2026 Biennium (2025 and 2026 Regular Sessions)";

const tmpOut = path.join(os.tmpdir(), "vt-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/vt-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const vtMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ✓ " + name);
}

console.log("Testing Vermont General Assembly voting record (State 48)...");

test("vr-vermont-bills.json has 20 curated 2025-2026 Vermont bills with zero bill weights and canonical issue keys", () => {
  assert.equal(vtBills.state, "VT");
  assert.equal(vtBills.stateName, "Vermont");
  assert.equal(vtBills.legislature, "Vermont General Assembly");
  assert.equal(vtBills.session, SESSION_LABEL);
  assert.equal(vtBills.bills.length, 20);
  assert.equal(ACTIVE_SENATE_IDS.length, 30);
  assert.equal(ACTIVE_HOUSE_IDS.length, 150);
  assert.equal(ACTIVE_VT_IDS.size, 180);

  const forbidden = new Set(["weight", "weightLevel", "isPrimary", "primary"]);
  const seenBills = new Set();
  for (const b of vtBills.bills) {
    assert.ok(vtMod.vtMappingOk(b), "vtMappingOk failed for " + b.session + " " + b.bill);
    assert.match(b.bill, /^(?:[HS]|PR)\.\d+$/);
    assert.ok(SESSIONS.has(b.session), "bad session " + b.session);
    assert.equal(b.year, Number(b.session));
    assert.equal(b.billNumber, Number(b.bill.split(".")[1]));
    assert.match(b.sourceUrl, BILL_URL);
    assert.ok(b.sourceUrl.endsWith("/" + b.bill), "sourceUrl mismatch " + b.bill);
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
  assert.ok(!/"(weight|weightLevel|isPrimary)"\s*:/.test(JSON.stringify(vtBills)));
  const bySession = {};
  for (const b of vtBills.bills) bySession[b.session] = (bySession[b.session] || 0) + 1;
  assert.deepEqual(bySession, { "2025": 10, "2026": 10 });
});

test("vtMappingOk rejects non-official URLs, bad bill refs, and extra issue fields (including weights)", () => {
  const sample = structuredClone(vtBills.bills[0]);
  assert.equal(vtMod.vtMappingOk(sample), true);
  assert.equal(vtMod.vtMappingOk({ ...sample, sourceUrl: "https://example.com/H.454" }), false);
  assert.equal(vtMod.vtMappingOk({ ...sample, sourceUrl: "https://legislature.vermont.gov/bill/status/2024/H.454" }), false);
  assert.equal(vtMod.vtMappingOk({ ...sample, bill: "HB 454" }), false);
  assert.equal(vtMod.vtMappingOk({ ...sample, issues: [{ ...sample.issues[0], weight: 2 }] }), false);
  assert.equal(vtMod.vtMappingOk({ ...sample, issues: [{ ...sample.issues[0], isPrimary: true }] }), false);
  assert.equal(vtMod.vtMappingOk({ ...sample, issues: [] }), false);
  const rcUrl = "https://legislature.vermont.gov/bill/roll-call/2026/80";
  assert.equal(vtMod.vtVotesUrl(rcUrl, sample.sourceUrl), rcUrl);
  assert.equal(vtMod.vtVotesUrl(sample.sourceUrl, "x"), sample.sourceUrl);
  assert.equal(vtMod.vtVotesUrl("https://example.com/vote", sample.sourceUrl), sample.sourceUrl);
});

test("vtLopsided enforces strict 10% minority threshold", () => {
  assert.equal(vtMod.vtLopsided([28, 2, 0]), true);
  assert.equal(vtMod.vtLopsided([27, 3, 0]), false);
  assert.equal(vtMod.vtLopsided([133, 9, 7]), true);
  assert.equal(vtMod.vtLopsided([125, 15, 9]), false);
  assert.equal(vtMod.vtLopsided([29, 0, 1]), true);
  assert.equal(vtMod.vtLopsided([0, 0, 0]), true);
});

test("vt-legislature-audit.json verifies 180/180 active VT legislators, 31/31 verified roll calls, 26 counting + 5 lopsided skipped", () => {
  assert.equal(vtAudit.state, "VT");
  assert.equal(vtAudit.allTalliesVerified, true);
  assert.deepEqual(vtAudit.unrecognizedNames, []);
  assert.deepEqual(vtAudit.ambiguousNames, []);
  assert.deepEqual(vtAudit.unmatchedActiveRoster, { senate: [], house: [] });
  const c = vtAudit.counts;
  assert.equal(c.curatedBills, 20);
  assert.equal(c.selectedRolls, 31);
  assert.equal(c.countingRolls, 26);
  assert.equal(c.senateRolls, 9);
  assert.equal(c.houseRolls, 17);
  assert.equal(c.lopsidedRollsSkipped, 5);
  assert.equal(c.activeSenateRoster, 30);
  assert.equal(c.matchedActiveSenators, 30);
  assert.equal(c.activeHouseRoster, 150);
  assert.equal(c.matchedActiveHouse, 150);
  assert.equal(c.activeProfiledLegislators, 180);
  assert.equal(c.matchedActiveProfiledLegislators, 180);
  assert.equal(c.memberRowsStored, c.totalChamberVoteRows);
  assert.ok(c.memberRowsStored >= 2800);
  assert.equal(vtAudit.rollVerification.length, 31);
  assert.equal(vtAudit.rollVerification.filter((r) => r.lopsided).length, 5);
  assert.equal(vtAudit.rollVerification.filter((r) => !r.lopsided).length, 26);
  for (const rv of vtAudit.rollVerification) {
    assert.equal(rv.verified, true);
    assert.deepEqual(rv.officialTally, rv.recomputedTally);
    assert.match(rv.votesUrl, VOTE_URL);
  }
});

test("vt-legislature-votes.json stores all 26 counting contested roll calls with full members + memberNames", () => {
  assert.equal(vtVotes.state, "VT");
  assert.equal(vtVotes.rolls.length, 26);
  assert.ok(Object.keys(vtVotes.memberNames).length >= 189);
  for (const r of vtVotes.rolls) {
    assert.match(r.u, VOTE_URL);
    assert.equal(vtMod.vtLopsided(r.t), false, "lopsided roll in counting rolls: " + r.vk);
    const mKeys = Object.keys(r.members || {});
    assert.ok(mKeys.length >= (r.c === "S" ? 29 : 148), "thin member rows on " + r.vk + ": " + mKeys.length);
    for (const mk of mKeys) {
      assert.ok(vtVotes.memberNames[mk], "missing memberNames entry for " + mk);
      assert.match(r.members[mk], /^[YNA]$/);
    }
    for (const pid of Object.keys(r.v)) {
      assert.ok(ACTIVE_VT_IDS.has(pid), "non-active VT id in v: " + pid);
    }
    const y = Object.values(r.members).filter((x) => x === "Y").length;
    const n = Object.values(r.members).filter((x) => x === "N").length;
    const a = Object.values(r.members).filter((x) => x === "A").length;
    assert.deepEqual([y, n, a], r.t, "members tally mismatch on " + r.vk);
  }
});

test("vtStateRecordFor returns verified records for active Vermont Senators and Representatives", () => {
  // Check Senate President Pro Tem Phil Baruth, Kesha Ram Hinsdale, Randy Brock, and House members
  for (const id of ["kesha_ram_hinsdale", "brock_vt", "beck_vt"]) {
    assert.ok(ACTIVE_VT_IDS.has(id), "expected active VT senator " + id);
    const rec = vtMod.vtStateRecordFor(id);
    assert.ok(rec, "missing stateRecord for " + id);
    assert.equal(rec.state, "VT");
    assert.equal(rec.stateName, "Vermont");
    assert.equal(rec.label, "State record (Vermont General Assembly)");
    assert.ok(rec.votes.length >= 7, id + " expected >=7 senate votes, got " + rec.votes.length);
    for (const v of rec.votes) {
      assert.equal(v.chamber, "senate");
      assert.match(v.sourceUrl, VOTE_URL);
      assert.match(v.digestUrl, BILL_URL);
    }
  }
  for (const [id, minVotes] of [["arsenault_vt", 12], ["jim_casey_vt", 12], ["kase_long_vt", 5], ["corcoran_vt", 12]]) {
    assert.ok(ACTIVE_VT_IDS.has(id), "expected active VT rep " + id);
    const rec = vtMod.vtStateRecordFor(id);
    assert.ok(rec, "missing stateRecord for " + id);
    assert.equal(rec.state, "VT");
    assert.ok(rec.votes.length >= minVotes, id + " expected >=" + minVotes + " house votes, got " + rec.votes.length);
    for (const v of rec.votes) {
      assert.equal(v.chamber, "house");
      assert.match(v.sourceUrl, VOTE_URL);
    }
  }
});

test("vtAttachStateRecord builds a standalone page for Vermont legislators and leaves non-VT profiles untouched", () => {
  const attached = vtMod.vtAttachStateRecord(null, "kesha_ram_hinsdale", { page: 1, pageSize: 25 });
  assert.ok(attached);
  assert.equal(attached.kind, "state-legislature-votes");
  assert.equal(attached.states[0].code, "VT");
  assert.ok(attached.stateRecord);
  assert.equal(attached.items.length, attached.stateRecord.votes.length);

  // Non-VT and federal VT negative cases
  const sentinel = { politicianId: "sanders", total: 0, items: [] };
  assert.strictEqual(vtMod.vtAttachStateRecord(sentinel, "sanders", { page: 1, pageSize: 25 }), sentinel);
  assert.strictEqual(vtMod.vtAttachStateRecord(sentinel, "phil_scott", { page: 1, pageSize: 25 }), sentinel);
  assert.strictEqual(vtMod.vtAttachStateRecord(sentinel, "becca_balint", { page: 1, pageSize: 25 }), sentinel);
  assert.strictEqual(vtMod.vtAttachStateRecord(sentinel, "robert_stivers", { page: 1, pageSize: 25 }), sentinel);
  assert.equal(vtMod.vtStateRecordFor("sanders"), null);
  assert.equal(vtMod.vtStateRecordFor("welch"), null);
  assert.equal(vtMod.vtStateRecordFor("phil_scott"), null);
  assert.equal(vtMod.vtStateRecordFor("chris_brown"), null);
});

console.log("\nAll " + pass + " Vermont General Assembly voting record tests passed.");
