#!/usr/bin/env node
// Tests for the Arizona State record (57th Legislature, 2nd Regular Session 2026).
// Run: node scripts/test-arizona-state-record.mjs
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import os from "node:os";
import { buildSync } from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const json = (p) => JSON.parse(read(p));

let passed = 0, failed = 0;
function section(name) { console.log("\n── " + name + " ──"); }
function ok(cond, msg) {
  if (cond) { passed++; console.log("  ✓ " + msg); }
  else { failed++; console.error("  ✗ " + msg); }
}
function eq(a, b, msg) {
  const pass = JSON.stringify(a) === JSON.stringify(b);
  if (pass) { passed++; console.log("  ✓ " + msg); }
  else { failed++; console.error("  ✗ " + msg + " (got " + JSON.stringify(a) + ", expected " + JSON.stringify(b) + ")"); }
}

const F = json("db/vr-arizona-bills.json");
const V = json("db/az-legislature-votes.json");
const A = json("db/az-legislature-audit.json");
const IK = json("db/issue-keys.json");
const validKeys = new Set((IK.keys || IK).map((x) => (typeof x === "string" ? x : x.key || x.id)));

const tmpOut = path.join(os.tmpdir(), "az-lib-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/az-legislature-votes.ts")],
  bundle: true, format: "esm", platform: "node", target: "node22", outfile: tmpOut,
});
const L = await import(pathToFileURL(tmpOut).href);
try { fs.unlinkSync(tmpOut); } catch {}

// ── 1. mapping file ──────────────────────────────────────────────────────────
section("1. mapping file");
ok(Array.isArray(F.bills) && F.bills.length >= 35, "at least 35 hand-reviewed mapped bills (" + F.bills.length + ")");
ok(Array.isArray(F._refused) && F._refused.length >= 8, "_refused documents excluded strike-everything/procedural/narrow bills (" + F._refused.length + ")");
const seenBills = new Set();
const banned = /\b(democrat|democratic|republican|gop|liberal|conservative|progressive|left-wing|right-wing|partisan|bipartisan)\b/i;
let allValidKeys = true, allNoWeights = true, allNeutral = true, allMappingOk = true, allOfficialUrl = true, uniqueBills = true;
for (const b of F.bills) {
  if (seenBills.has(b.bill)) uniqueBills = false;
  seenBills.add(b.bill);
  if (!L.azMappingOk(b)) allMappingOk = false;
  if (!/^https:\/\/(?:apps\.|www\.)?azleg\.gov\//.test(b.sourceUrl || "")) allOfficialUrl = false;
  for (const iss of b.issues) {
    if (!validKeys.has(iss.issueKey)) allValidKeys = false;
    const keys = Object.keys(iss);
    if (keys.some((k) => !["issueKey", "supportMeaning", "rationale"].includes(k))) allNoWeights = false;
    if ("weight" in iss || "level" in iss || "isPrimary" in iss || "primary" in iss) allNoWeights = false;
    if (banned.test(iss.rationale || "")) allNeutral = false;
  }
}
ok(uniqueBills, "no duplicate bill refs in db/vr-arizona-bills.json");
ok(allMappingOk, "every bill passes azMappingOk()");
ok(allOfficialUrl, "every bill cites an official azleg.gov URL");
ok(allValidKeys, "every issueKey exists in db/issue-keys.json");
ok(allNoWeights, "zero weights, levels, or primary labels on any mapping row");
ok(allNeutral, "zero party labels or partisan words in rationales");

// ── 2. votes file & roster integrity ─────────────────────────────────────────
section("2. votes file & roster integrity");
ok(Array.isArray(V.rolls) && V.rolls.length >= 80, "official Third Reading roll calls stored (" + V.rolls.length + ")");
let allMappedHaveRoll = true, allTalliesMatch = true, allOfficialDates = true, departedLeak = false;
const departedSuccessorPairs = [
  ["2374", "sears_az"],
  ["2299", "reim_az"],
  ["2321", "allen_az"],
];
for (const b of F.bills) {
  if (!V.rolls.some((r) => r.b === b.bill)) allMappedHaveRoll = false;
}
for (const r of V.rolls) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.d || "")) allOfficialDates = false;
  const depY = (r.departed || []).filter((d) => d.vote === "Y").length;
  const depN = (r.departed || []).filter((d) => d.vote === "N").length;
  const depA = (r.departed || []).filter((d) => d.vote === "A").length;
  const vals = Object.values(r.v || {});
  const y = vals.filter((x) => x === "Y").length + depY;
  const n = vals.filter((x) => x === "N").length + depN;
  const a = vals.filter((x) => x === "A").length + depA;
  if (y !== r.t[0] || n !== r.t[1] || a !== r.t[2]) allTalliesMatch = false;
  const depLids = new Set((r.departed || []).map((d) => String(d.lid)));
  for (const [depLid, sucId] of departedSuccessorPairs) {
    if (depLids.has(depLid) && r.v[sucId]) departedLeak = true;
  }
}
ok(allMappedHaveRoll, "every mapped bill has at least one official Third Reading roll call");
ok(allTalliesMatch, "every roll call's voter map + departed rows exactly equal its official [yes, no, other] tally");
ok(allOfficialDates, "every roll call has an ISO YYYY-MM-DD date");
ok(!departedLeak, "departed 57th-Legislature members never credited to successors (zero leakage)");

// Verify all 89 sitting Arizona legislators in cmp-data.js (30 Senate + 59 House incl. alexander_kolodin)
const sandbox = { window: {} };
vm.runInNewContext(read("cmp-data.js"), sandbox);
const sittingAz = Object.entries(sandbox.window.CMP_DATA)
  .filter(([id, p]) => {
    if (!p || p.state !== "Arizona") return false;
    if (id === "alexander_kolodin") return true;
    return !p.candidate && /State Senator|State Senate President|State Representative/i.test(p.office || "");
  })
  .map(([id, p]) => ({ id, name: p.name, district: p.district, office: p.office }));
eq(sittingAz.length, 89, "89 sitting Arizona legislators in cmp-data.js (30 Senate + 59 House)");
const missingRec = sittingAz.filter((p) => !L.azStateRecordFrom(V, F, p.id)).map((p) => p.id).sort();
eq(missingRec, [], "all 89 sitting Arizona legislators receive counting State record votes");
const sittingIdSet = new Set(sittingAz.map((p) => p.id));
let allVoterIdsValid = true;
for (const r of V.rolls) for (const id of Object.keys(r.v || {})) if (!sittingIdSet.has(id)) allVoterIdsValid = false;
ok(allVoterIdsValid, "every voter ID in db/az-legislature-votes.json is a verified sitting AZ legislator in cmp-data.js");

// ── 3. Tier 2 audit ──────────────────────────────────────────────────────────
section("3. Tier 2 audit");
eq(A.jurisdiction, "AZ", "audit jurisdiction is AZ");
eq(A.tier2Criteria.sampleSize, 30, "audit sample size is 30 official roll calls");
eq(A.tier2Criteria.houseSampleSize, 15, "audit includes 15 House Third Reading roll calls");
eq(A.tier2Criteria.senateSampleSize, 15, "audit includes 15 Senate Third Reading roll calls");
eq(A.tier2Criteria.tallyExactMatches, "30/30", "30/30 exact tally matches");
ok(A.tier2Criteria.rosterMatchRatePct >= 90, "roster match rate >= 90% (" + A.tier2Criteria.rosterMatchRatePct + "%)");
eq(A.summary.unrecognizedRows, 0, "zero unrecognized voter rows in Tier 2 audit");
eq(A.tier2Criteria.passed, true, "Tier 2 audit passed");

// ── 4. counting rules ────────────────────────────────────────────────────────
section("4. counting rules");
ok(!L.azMappingOk({ bill: "SB 1012", sourceUrl: "https://apps.azleg.gov/x", issues: [{ issueKey: "gun_rights", supportMeaning: "yea_supports", rationale: "Valid length rationale here.", weight: 50 }] }), "azMappingOk rejects any row with weight");
ok(!L.azMappingOk({ bill: "SB 1012", sourceUrl: "https://example.com/bill", issues: [{ issueKey: "gun_rights", supportMeaning: "yea_supports", rationale: "Valid length rationale here." }] }), "azMappingOk rejects non-official sourceUrl");
ok(L.azLopsided([60, 0, 0]) && L.azLopsided([56, 3, 1]) && L.azLopsided([28, 2, 0]), "azLopsided skips unanimous and <10% losing-side votes");
ok(!L.azLopsided([32, 25, 3]) && !L.azLopsided([16, 12, 2]) && !L.azLopsided([31, 23, 6]), "azLopsided keeps >=10% contested votes");
const counting = L.azCountingRolls(V, F);
const perBillChamber = new Set();
let onePerChamber = true, noneLopsided = true;
for (const i of counting.keys()) {
  const r = V.rolls[i];
  const k = r.b + "|" + r.c;
  if (perBillChamber.has(k)) onePerChamber = false;
  perBillChamber.add(k);
  if (L.azLopsided(r.t)) noneLopsided = false;
}
ok(onePerChamber, "azCountingRolls keeps at most one counting vote per bill per chamber");
ok(noneLopsided, "azCountingRolls never admits a lopsided (<10%) roll call");
ok(counting.size >= 80, "substantial counting roll calls across House & Senate (" + counting.size + ")");

// ── 5. record & attachment ───────────────────────────────────────────────────
section("5. record & attachment");
const senRec = L.azStateRecordFrom(V, F, "warren_petersen");
const houseRec = L.azStateRecordFrom(V, F, "montenegro_az");
const kolodinRec = L.azStateRecordFrom(V, F, "alexander_kolodin");
const allenRec = L.azStateRecordFrom(V, F, "allen_az");
const reimRec = L.azStateRecordFrom(V, F, "reim_az");
ok(senRec && senRec.state === "AZ" && senRec.votes.length >= 30, "Senate member gets AZ State record (" + (senRec?.votes.length || 0) + " votes)");
eq(senRec.votes[0].chamberLabel, "Arizona Senate", "Senate chamberLabel is 'Arizona Senate'");
ok(houseRec && houseRec.state === "AZ" && houseRec.votes.length >= 30, "House member gets AZ State record (" + (houseRec?.votes.length || 0) + " votes)");
eq(houseRec.votes[0].chamberLabel, "Arizona House", "House chamberLabel is 'Arizona House'");
ok(kolodinRec && kolodinRec.votes.length >= 20, "Alexander Kolodin (alexander_kolodin) receives House State record votes (" + (kolodinRec?.votes.length || 0) + " votes)");
ok(allenRec && allenRec.votes.length >= 10 && allenRec.votes.every((v) => v.date >= "2026-04-17"), "Sylvia Allen (allen_az) receives only post-appointment votes (" + (allenRec?.votes.length || 0) + " votes)");
ok(reimRec && reimRec.votes.length >= 15 && reimRec.votes.every((v) => v.date >= "2026-03-02"), "Cody Reim (reim_az) receives only post-appointment votes (" + (reimRec?.votes.length || 0) + " votes)");

const firstVote = houseRec.votes[0];
const page = {
  politicianId: "montenegro_az", kind: "state-legislature-votes", total: 1, hiddenAsCurated: 0, capped: false,
  page: 1, pageSize: 10, hasMore: false, states: [{ code: "AZ", name: "Arizona" }],
  source: "Open States", issue: null, topics: {},
  items: [{
    key: "os-1", state: "AZ", stateName: "Arizona", chamber: firstVote.chamber, chamberLabel: firstVote.chamberLabel,
    bill: firstVote.bill, title: firstVote.title, motion: "Third Reading", date: firstVote.date,
    vote: firstVote.position === "yea" ? "yes" : "no", voteWord: firstVote.voteWord,
    result: "Passed", resultLabel: "Passed", tally: firstVote.tally, sourceUrl: firstVote.sourceUrl,
    sourceName: "Open States", billKey: "az-x", subjects: [], topics: [],
  }],
  through: firstVote.date, asOf: null,
};
const attached = L.azAttachStateRecordFrom(V, F, page, "montenegro_az", { page: 1, pageSize: 10 });
ok(attached.stateRecord && attached.items[0].counted === true && attached.items[0].countsToward.length > 0, "existing Open States row on a counting vote is marked counted with its topic keys");
const empty = L.azAttachStateRecordFrom(V, F, { ...page, total: 0, items: [] }, "montenegro_az", { page: 1, pageSize: 10 });
ok(empty.total > 0 && empty.items.every((x) => x.counted) && empty.stateRecord, "no Open States rows yet -> page built from official votes");
eq(L.azAttachStateRecordFrom(V, F, page, "nobody", { page: 1, pageSize: 10 }), page, "a member with no Arizona record gets the page unchanged");

// ── 6. wiring ────────────────────────────────────────────────────────────────
section("6. wiring");
const fn = read("netlify/functions/voting-record.mts");
ok(/azAttachStateRecord\(\s*ndAttachStateRecord\(\s*nvAttachStateRecord\(\s*neAttachStateRecord\(\s*sdAttachStateRecord\(\s*mtAttachStateRecord\(\s*coAttachStateRecord\(\s*idAttachStateRecord\(await readStateVotes/.test(fn), "voting-record.mts adds the Arizona record right after the North Dakota record");
const vr = read("voting-record.js");
ok(!/only Wyoming floor votes/.test(vr) && /srInfoHtml\(r\.stateName\)/.test(vr), "the State record note names the member's own state");

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
