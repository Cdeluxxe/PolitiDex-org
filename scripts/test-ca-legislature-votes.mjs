#!/usr/bin/env node
// Sequential test suite for State 35: California Legislature voting record
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const caBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-california-bills.json"), "utf8"));
const caVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ca-legislature-votes.json"), "utf8"));
const caAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ca-legislature-audit.json"), "utf8"));

const imapSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8"), imapSb);
const CANONICAL_ISSUES = new Set(Object.keys(imapSb.window.ISSUE_MAP || {}));

const cmpSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), cmpSb);
const LEADERS = { mike_mcguire: /^State Senate President pro Tem$/i, robert_rivas: /^State Assembly Speaker$/i, heath_flora: /^State Assembly Republican Leader$/i };
const activeCa = Object.entries(cmpSb.window.CMP_DATA || {}).filter(
  ([id, v]) =>
    v &&
    v.state === "California" &&
    !v.former &&
    v.status !== "former" &&
    (/^(California State Senator|California State Assembly Member)$/i.test(v.office || "") || (LEADERS[id] && LEADERS[id].test(v.office || "")))
);
const ACTIVE_CA_IDS = new Set(activeCa.map(([id]) => id));
const ACTIVE_CA_SENATE = activeCa.filter(([id, v]) => /^California State Senator$/i.test(v.office || "") || id === "mike_mcguire").length;
const ACTIVE_CA_ASSEMBLY = activeCa.length - ACTIVE_CA_SENATE;

const tmpOut = path.join(os.tmpdir(), "ca-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/ca-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const caMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ✓ " + name);
}

console.log("Testing California Legislature voting record (State 35)...");

test("vr-california-bills.json has 36 curated enacted 2025-2026 bills with zero bill weights and canonical issue keys", () => {
  assert.equal(caBills.state, "CA");
  assert.equal(caBills.stateName, "California");
  assert.equal(caBills.legislature, "California Legislature");
  assert.equal(caBills.bills.length, 36);
  assert.equal(ACTIVE_CA_IDS.size, 116);
  assert.equal(ACTIVE_CA_SENATE, 39);
  assert.equal(ACTIVE_CA_ASSEMBLY, 77);

  const forbidden = new Set(["weight", "weightLevel", "isPrimary", "primary"]);
  const seenBills = new Set();
  const seenIssues = new Set();
  for (const b of caBills.bills) {
    assert.ok(caMod.caMappingOk(b), "caMappingOk failed for " + b.session + " " + b.bill);
    assert.match(b.bill, /^[AS]B \d+$/);
    assert.match(b.outcome, /^Enacted/);
    const key = b.session + "|" + b.bill;
    assert.ok(!seenBills.has(key), "duplicate bill " + key);
    seenBills.add(key);
    for (const k of Object.keys(b)) assert.ok(!forbidden.has(k), "forbidden bill field " + k);
    for (const iss of b.issues) {
      assert.deepEqual(Object.keys(iss).sort(), ["issueKey", "rationale", "supportMeaning"]);
      assert.ok(CANONICAL_ISSUES.has(iss.issueKey), "non-canonical issueKey in ISSUE_MAP: " + iss.issueKey);
      seenIssues.add(iss.issueKey);
    }
  }
  assert.equal(seenIssues.size, 28);
});

test("caMappingOk rejects non-official URLs, House-style refs and extra issue fields (including weights)", () => {
  const sample = structuredClone(caBills.bills[0]);
  assert.equal(caMod.caMappingOk(sample), true);
  assert.equal(caMod.caMappingOk({ ...sample, sourceUrl: "https://example.com/SB79" }), false);
  assert.equal(caMod.caMappingOk({ ...sample, sourceUrl: "https://www.flsenate.gov/Session/Bill/2025/79" }), false);
  assert.equal(caMod.caMappingOk({ ...sample, bill: "HB 79" }), false);
  assert.equal(caMod.caMappingOk({ ...sample, issues: [{ ...sample.issues[0], weight: 2 }] }), false);
  assert.equal(caMod.caMappingOk({ ...sample, issues: [{ ...sample.issues[0], isPrimary: true }] }), false);
  const votes = "https://leginfo.legislature.ca.gov/faces/billVotesClient.xhtml?bill_id=202520260AB604";
  assert.equal(caMod.caVotesUrl(votes, sample.sourceUrl), votes);
  assert.equal(caMod.caVotesUrl("https://example.com/vote", sample.sourceUrl), sample.sourceUrl);
});

test("caLopsided enforces strict 10% minority threshold", () => {
  assert.equal(caMod.caLopsided([91, 9, 0]), true);
  assert.equal(caMod.caLopsided([90, 10, 0]), false);
  assert.equal(caMod.caLopsided([29, 19, 1]), false);
  assert.equal(caMod.caLopsided([49, 0, 0]), true);
  assert.equal(caMod.caLopsided([0, 0, 0]), true);
});

test("ca-legislature-audit.json verifies 100% active profiled CA roster (39 Senate + 77 Assembly) and allTalliesVerified", () => {
  assert.equal(caAudit.state, "CA");
  assert.equal(caAudit.allTalliesVerified, true);
  assert.deepEqual(caAudit.unrecognizedNames, []);
  assert.deepEqual(caAudit.ambiguousNames, []);
  assert.equal(caAudit.counts.curatedBills, 36);
  assert.equal(caAudit.counts.countingRolls, 72);
  assert.equal(caAudit.counts.senateRolls, 36);
  assert.equal(caAudit.counts.assemblyRolls, 36);
  assert.equal(caAudit.counts.lopsidedRollsSkipped, 0);
  assert.equal(caAudit.counts.activeSenateRoster, 39);
  assert.equal(caAudit.counts.matchedActiveSenators, 39);
  assert.equal(caAudit.counts.activeAssemblyRoster, 77);
  assert.equal(caAudit.counts.matchedActiveAssembly, 77);
  assert.deepEqual(caAudit.unmatchedActiveRoster, { senate: [], assembly: [] });
  assert.deepEqual(caAudit.nonRosterVoters.senate.map((x) => x.name), ["Wahab (SD 10)"]);
  assert.deepEqual(caAudit.nonRosterVoters.assembly.map((x) => x.name), ["Gallagher (AD 3)", "Garcia (AD 50)", "Irwin (AD 42)"]);
  assert.ok(caAudit.vacancies.seats.some((v) => v.bill === "AB 604" && v.seat === "AD 63" && v.date === "2025-08-21"));
  assert.equal(caAudit.rollVerification.length, 72);
  assert.ok(caAudit.rollVerification.every((r) => r.verified === true));
  assert.ok(
    caAudit.rollVerification.every(
      (r) =>
        r.officialTally[0] === r.recomputedTally[0] &&
        r.officialTally[1] === r.recomputedTally[1] &&
        r.officialTally[2] === r.recomputedTally[2] &&
        (r.chamber === "S" || r.chamber === "A") &&
        /^https:\/\/leginfo\.legislature\.ca\.gov\/faces\/billVotesClient\.xhtml\?bill_id=202520260[AS]B\d+$/.test(r.votesUrl)
    )
  );
});

test("caCountingRolls returns all 72 counting floor roll calls, all contested, and every voter ID is an active CA legislator", () => {
  const counting = caMod.caCountingRolls(caVotes, caBills);
  assert.equal(counting.size, 72);
  assert.equal(caVotes.rolls.length, 72);
  for (const [idx] of counting) {
    const r = caVotes.rolls[idx];
    assert.equal(caMod.caLopsided(r.t), false);
    assert.ok(r.c === "A" || r.c === "S");
    const vals = Object.values(r.v);
    assert.ok(vals.every((c) => c === "Y" || c === "N" || c === "A"));
    for (const pid of Object.keys(r.v)) assert.ok(ACTIVE_CA_IDS.has(pid), "non-active CA voter ID in roll: " + pid);
  }
  const voters = new Set(caVotes.rolls.flatMap((r) => Object.keys(r.v)));
  assert.equal(voters.size, 116);
  for (const id of ACTIVE_CA_IDS) assert.ok(voters.has(id), "active profiled CA legislator missing: " + id);
});

test("landmark 2025-2026 California enacted bills carry expected canonical issue mappings", () => {
  const byBill = new Map(caBills.bills.map((b) => [b.bill, b]));
  assert.equal(byBill.get("SB 79").issues[0].issueKey, "housing_build");
  assert.equal(byBill.get("AB 692").issues[0].issueKey, "noncompete_agreements");
  assert.equal(byBill.get("AB 1340").issues[0].issueKey, "gig_worker_rights");
  assert.equal(byBill.get("SB 53").issues[0].issueKey, "ai_regulation");
  assert.equal(byBill.get("AB 604").issues[0].issueKey, "democracy_balance");
  assert.equal(byBill.get("AB 604").issues[0].supportMeaning, "yea_opposes");
  assert.equal(byBill.get("SB 122").issues[0].supportMeaning, "yea_opposes");
  assert.equal(byBill.get("AB 2469").issues[0].issueKey, "datacenter_water");
});

test("caStateRecordFrom builds accurate StateRecord for CA Senate and Assembly leaders", () => {
  const mcguire = caMod.caStateRecordFrom(caVotes, caBills, "mike_mcguire");
  assert.ok(mcguire && mcguire.total >= 30, "expected President pro Tem Mike McGuire to have >= 30 Senate votes");
  assert.equal(mcguire.state, "CA");
  assert.equal(mcguire.stateName, "California");
  assert.equal(mcguire.label, "State record (California Legislature)");
  assert.ok(mcguire.votes.every((v) => v.chamber === "senate" && v.chamberLabel === "California Senate"));
  assert.ok(mcguire.votes.every((v) => /^https:\/\/leginfo\.legislature\.ca\.gov\//.test(v.sourceUrl)));
  assert.ok(mcguire.votes.every((v) => v.position === "yea" || v.position === "nay"));

  const rivas = caMod.caStateRecordFrom(caVotes, caBills, "robert_rivas");
  assert.ok(rivas && rivas.total >= 30, "expected Assembly Speaker Robert Rivas to have >= 30 Assembly votes");
  assert.ok(rivas.votes.every((v) => v.chamber === "house" && v.chamberLabel === "California Assembly"));

  const flora = caMod.caStateRecordFrom(caVotes, caBills, "heath_flora");
  assert.ok(flora && flora.total >= 20, "expected Assembly Republican Leader Heath Flora to have >= 20 Assembly Yes/No votes (12 of his 36 Assembly roll calls are abstain/absent)");
  assert.ok(flora.votes.every((v) => v.chamberLabel === "California Assembly"));

  const wiener = caMod.caStateRecordFrom(caVotes, caBills, "wiener_ca");
  assert.ok(wiener && wiener.total >= 30, "expected Sen. Scott Wiener to have >= 30 Senate votes");
});

test("caAttachStateRecordFrom builds full StateVotesPage for CA legislator and leaves non-CA untouched", () => {
  const page = caMod.caAttachStateRecordFrom(caVotes, caBills, null, "robert_rivas", { page: 1, pageSize: 20 });
  assert.ok(page && page.stateRecord);
  assert.equal(page.kind, "state-legislature-votes");
  assert.equal(page.total, page.stateRecord.total);
  assert.equal(page.items.length, 20);
  assert.equal(page.hasMore, true);
  assert.equal(page.items[0].state, "CA");
  assert.equal(page.items[0].chamberLabel, "California Assembly");
  assert.equal(page.items[0].counted, true);
  assert.ok(page.items[0].countsToward.length >= 1);

  const untouched = { kind: "other", total: 0, items: [] };
  assert.strictEqual(caMod.caAttachStateRecordFrom(caVotes, caBills, untouched, "non_ca_rep", { page: 1, pageSize: 20 }), untouched);
});

test("voting-record function wires the California State record after Florida", () => {
  const fn = fs.readFileSync(path.join(ROOT, "netlify/functions/voting-record.mts"), "utf8");
  assert.match(fn, /import \{ caAttachStateRecord \} from "\.\.\/lib\/ca-legislature-votes\.js";/);
  assert.match(fn, /caAttachStateRecord\(\s*(\/\/[^\n]*\n\s*)*flAttachStateRecord\(/);
});

console.log("\nPassed " + pass + "/" + pass + " California Legislature voting record tests.");
