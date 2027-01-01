#!/usr/bin/env node
// Tests for the North Dakota State record (69th Regular Session 2025 & Jan 2026 Special Session).
// Run: node scripts/test-north-dakota-state-record.mjs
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

const F = json("db/vr-north-dakota-bills.json");
const V = json("db/nd-legislature-votes.json");
const A = json("db/nd-legislature-audit.json");
const IK = json("db/issue-keys.json");
const validKeys = new Set((IK.keys || IK).map((x) => (typeof x === "string" ? x : x.key || x.id)));

const tmpOut = path.join(os.tmpdir(), "nd-lib-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/nd-legislature-votes.ts")],
  bundle: true, format: "esm", platform: "node", target: "node22", outfile: tmpOut,
});
const L = await import(pathToFileURL(tmpOut).href);
try { fs.unlinkSync(tmpOut); } catch {}

// ── 1. mapping file ──────────────────────────────────────────────────────────
section("1. mapping file");
ok(Array.isArray(F.bills) && F.bills.length >= 35, "at least 35 hand-reviewed mapped bills (" + F.bills.length + ")");
ok(Array.isArray(F._refused) && F._refused.length >= 8, "_refused documents excluded omnibus/ceremonial/unanimous bills (" + F._refused.length + ")");
const seenBills = new Set();
const banned = /\b(democrat|democratic|republican|gop|liberal|conservative|progressive|left-wing|right-wing|partisan|bipartisan)\b/i;
let allValidKeys = true, allNoWeights = true, allNeutral = true, allMappingOk = true, allOfficialUrl = true, uniqueBills = true;
for (const b of F.bills) {
  if (seenBills.has(b.bill)) uniqueBills = false;
  seenBills.add(b.bill);
  if (!L.ndMappingOk(b)) allMappingOk = false;
  if (!/^https:\/\/(?:www\.)?ndlegis\.gov\//.test(b.sourceUrl || "")) allOfficialUrl = false;
  for (const iss of b.issues) {
    if (!validKeys.has(iss.issueKey)) allValidKeys = false;
    const keys = Object.keys(iss);
    if (keys.some((k) => !["issueKey", "supportMeaning", "rationale"].includes(k))) allNoWeights = false;
    if ("weight" in iss || "level" in iss || "isPrimary" in iss) allNoWeights = false;
    if (banned.test(iss.rationale || "")) allNeutral = false;
  }
}
ok(uniqueBills, "no duplicate bill refs in db/vr-north-dakota-bills.json");
ok(allMappingOk, "every bill passes ndMappingOk()");
ok(allOfficialUrl, "every bill cites an official ndlegis.gov URL");
ok(allValidKeys, "every issueKey exists in db/issue-keys.json");
ok(allNoWeights, "zero weights, levels, or primary labels on any mapping row");
ok(allNeutral, "zero party labels or partisan words in rationales");

// ── 2. votes file & roster integrity ─────────────────────────────────────────
section("2. votes file & roster integrity");
ok(Array.isArray(V.rolls) && V.rolls.length >= 60, "official Final Passage roll calls stored (" + V.rolls.length + ")");
let allMappedHaveRoll = true, allTalliesMatch = true, allOfficialDates = true, departedLeak = false;
const postRegularAppointees = ["skroch_nd", "timmons_nd", "mcnally_nd"];
const departedSuccessorPairs = [
  ["liz-conmy", "goldwyn_nd"],
  ["jared-c-hagert", "rustebakke_nd"],
  ["cynthia-schreiber-beck", "skroch_nd"],
  ["jeremy-l-olson", "timmons_nd"],
  ["josh-christy", "tj_brown_nd"],
  ["emily-obrien", "mcnally_nd"],
  ["josh-boschee", "selzler_nd"],
];
const postSpecialAppointees = ["goldwyn_nd", "rustebakke_nd", "selzler_nd"];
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
  // Verify post-regular appointees never received regular-session votes
  if (r.s === "regular" && postRegularAppointees.some((id) => r.v[id])) departedLeak = true;
  // Verify post-Jan-2026 appointees never received any 69th-session votes
  if (postSpecialAppointees.some((id) => r.v[id])) departedLeak = true;
  // Verify no departed member and their successor ever both appear on the same roll call
  const depSlugs = new Set((r.departed || []).map((d) => d.slug));
  for (const [depSlug, sucId] of departedSuccessorPairs) {
    if (depSlugs.has(depSlug) && r.v[sucId]) departedLeak = true;
  }
}
ok(allMappedHaveRoll, "every mapped bill has at least one official Final Passage roll call");
ok(allTalliesMatch, "every roll call's voter map + departed rows exactly equal its official [yes, no, other] tally");
ok(allOfficialDates, "every roll call has an ISO YYYY-MM-DD date");
ok(!departedLeak, "departed 69th-session members never credited to successors (zero leakage across all 7 replacements)");

// Verify the current 70th Assembly roster and preserve the 69th Assembly's historical voters.
const sandbox = { window: {} };
vm.runInNewContext(read("cmp-data.js"), sandbox);
const allNd = Object.entries(sandbox.window.CMP_DATA)
  .filter(([, p]) => p && p.state === "North Dakota" && !p.candidate && /State Senator|State Representative/i.test(p.office || ""))
  .map(([id, p]) => ({ id, name: p.name, district: p.district, office: p.office }));
const sittingNd = allNd.filter((p) => !/^Former /.test(p.office));
eq(sittingNd.length, 140, "140 sitting North Dakota legislators in cmp-data.js (47 Senate + 93 House; House District 46 has one vacancy)");
const audit = JSON.parse(read("db/roster-north-dakota-2026-12.json"));
const newcomers = audit.seats.filter((s) => s.status === "added").map((s) => s.pid);
const missingRec = sittingNd.filter((p) => !L.ndStateRecordFrom(V, F, p.id)).map((p) => p.id).sort();
eq(missingRec, [...postSpecialAppointees.filter((id) => sittingNd.some((p) => p.id === id)), ...newcomers].sort(), "current ND legislators retain their 69th-session votes; 2 remaining post-Jan-2026 appointees and new members have none");
const allNdIdSet = new Set(allNd.map((p) => p.id));
const newcomerSet = new Set(newcomers);
let allVoterIdsValid = true;
for (const r of V.rolls) for (const id of Object.keys(r.v || {})) if (!allNdIdSet.has(id) || newcomerSet.has(id)) allVoterIdsValid = false;
ok(allVoterIdsValid, "every historical voter ID belongs to a current or former ND legislator, never a successor who joined in the 70th Assembly");

// ── 3. Tier 2 audit ──────────────────────────────────────────────────────────
section("3. Tier 2 audit");
eq(A.jurisdiction, "ND", "audit jurisdiction is ND");
eq(A.tier2Criteria.sampleSize, 30, "audit sample size is 30 official roll calls");
eq(A.tier2Criteria.houseSampleSize, 15, "audit includes 15 House Final Passage roll calls");
eq(A.tier2Criteria.senateSampleSize, 15, "audit includes 15 Senate Final Passage roll calls");
eq(A.tier2Criteria.tallyExactMatches, "30/30", "30/30 exact tally matches");
ok(A.tier2Criteria.rosterMatchRatePct >= 90, "roster match rate >= 90% (" + A.tier2Criteria.rosterMatchRatePct + "%)");
eq(A.summary.unrecognizedRows, 0, "zero unrecognized voter rows in Tier 2 audit");
eq(A.tier2Criteria.passed, true, "Tier 2 audit passed");

// ── 4. counting rules ────────────────────────────────────────────────────────
section("4. counting rules");
ok(!L.ndMappingOk({ bill: "HB 1540", sourceUrl: "https://ndlegis.gov/x", issues: [{ issueKey: "school_choice", supportMeaning: "yea_supports", rationale: "Valid length rationale here.", weight: 50 }] }), "ndMappingOk rejects any row with weight");
ok(!L.ndMappingOk({ bill: "HB 1540", sourceUrl: "https://example.com/bill", issues: [{ issueKey: "school_choice", supportMeaning: "yea_supports", rationale: "Valid length rationale here." }] }), "ndMappingOk rejects non-official sourceUrl");
ok(L.ndLopsided([94, 0, 0]) && L.ndLopsided([86, 4, 4]) && L.ndLopsided([45, 2, 0]), "ndLopsided skips unanimous and <10% losing-side votes");
ok(!L.ndLopsided([75, 16, 3]) && !L.ndLopsided([40, 6, 1]) && !L.ndLopsided([49, 43, 2]), "ndLopsided keeps >=10% contested votes");
const counting = L.ndCountingRolls(V, F);
const perBillChamber = new Set();
let onePerChamber = true, noneLopsided = true;
for (const i of counting.keys()) {
  const r = V.rolls[i];
  const k = r.b + "|" + r.c;
  if (perBillChamber.has(k)) onePerChamber = false;
  perBillChamber.add(k);
  if (L.ndLopsided(r.t)) noneLopsided = false;
}
ok(onePerChamber, "ndCountingRolls keeps at most one counting vote per bill per chamber");
ok(noneLopsided, "ndCountingRolls never admits a lopsided (<10%) roll call");
ok(counting.size >= 55, "substantial counting roll calls across House & Senate (" + counting.size + ")");

// ── 5. record & attachment ───────────────────────────────────────────────────
section("5. record & attachment");
const senRec = L.ndStateRecordFrom(V, F, "brad_bekkedahl");
const houseRec = L.ndStateRecordFrom(V, F, "bert_anderson_nd");
const skrochRec = L.ndStateRecordFrom(V, F, "skroch_nd");
const goldwynRec = L.ndStateRecordFrom(V, F, "goldwyn_nd");
ok(senRec && senRec.state === "ND" && senRec.votes.length >= 20, "Senate member gets ND State record (" + (senRec?.votes.length || 0) + " votes)");
eq(senRec.votes[0].chamberLabel, "North Dakota Senate", "Senate chamberLabel is 'North Dakota Senate'");
ok(houseRec && houseRec.state === "ND" && houseRec.votes.length >= 30, "House member gets ND State record (" + (houseRec?.votes.length || 0) + " votes)");
eq(houseRec.votes[0].chamberLabel, "North Dakota House", "House chamberLabel is 'North Dakota House'");
ok(skrochRec && skrochRec.votes.length >= 3 && skrochRec.votes.every((v) => v.billRef.includes("Jan 2026 Sp.")), "Kathy Skroch (skroch_nd) gets Jan 2026 Special Session votes only (" + (skrochRec?.votes.length || 0) + " votes)");
eq(goldwynRec, null, "Adam Goldwyn (post-Jan-2026 appointee) has no 69th-session State record votes");

const firstVote = houseRec.votes[0];
const page = {
  politicianId: "bert_anderson_nd", kind: "state-legislature-votes", total: 1, hiddenAsCurated: 0, capped: false,
  page: 1, pageSize: 10, hasMore: false, states: [{ code: "ND", name: "North Dakota" }],
  source: "Open States", issue: null, topics: {},
  items: [{
    key: "os-1", state: "ND", stateName: "North Dakota", chamber: firstVote.chamber, chamberLabel: firstVote.chamberLabel,
    bill: firstVote.bill, title: firstVote.title, motion: "Passage", date: firstVote.date,
    vote: firstVote.position === "yea" ? "yes" : "no", voteWord: firstVote.voteWord,
    result: "Passed", resultLabel: "Passed", tally: firstVote.tally, sourceUrl: firstVote.sourceUrl,
    sourceName: "Open States", billKey: "nd-x", subjects: [], topics: [],
  }],
  through: firstVote.date, asOf: null,
};
const attached = L.ndAttachStateRecordFrom(V, F, page, "bert_anderson_nd", { page: 1, pageSize: 10 });
ok(attached.stateRecord && attached.items[0].counted === true && attached.items[0].countsToward.length > 0, "existing Open States row on a counting vote is marked counted with its topic keys");
const empty = L.ndAttachStateRecordFrom(V, F, { ...page, total: 0, items: [] }, "bert_anderson_nd", { page: 1, pageSize: 10 });
ok(empty.total > 0 && empty.items.every((x) => x.counted) && empty.stateRecord, "no Open States rows yet -> page built from official votes");
eq(L.ndAttachStateRecordFrom(V, F, page, "nobody", { page: 1, pageSize: 10 }), page, "a member with no North Dakota record gets the page unchanged");

// ── 6. wiring ────────────────────────────────────────────────────────────────
section("6. wiring");
const fn = read("netlify/functions/voting-record.mts");
ok(/ndAttachStateRecord\(\s*nvAttachStateRecord\(\s*neAttachStateRecord\(\s*sdAttachStateRecord\(\s*mtAttachStateRecord\(\s*coAttachStateRecord\(\s*idAttachStateRecord\(await readStateVotes/.test(fn), "voting-record.mts adds the North Dakota record right after the Nevada record");
const vr = read("voting-record.js");
ok(!/only Wyoming floor votes/.test(vr) && /srInfoHtml\(r\.stateName\)/.test(vr), "the State record note names the member's own state");

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
