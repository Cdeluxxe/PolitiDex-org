#!/usr/bin/env node
// Tests for the Nevada State record (83rd Regular Session 2025 & 36th Special Session Nov 2025).
// Run: node scripts/test-nevada-state-record.mjs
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

const F = json("db/vr-nevada-bills.json");
const V = json("db/nv-legislature-votes.json");
const A = json("db/nv-legislature-audit.json");
const IK = json("db/issue-keys.json");
const validKeys = new Set((IK.keys || IK).map((x) => (typeof x === "string" ? x : x.key || x.id)));

const tmpOut = path.join(os.tmpdir(), "nv-lib-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/nv-legislature-votes.ts")],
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
  if (!L.nvMappingOk(b)) allMappingOk = false;
  if (!/^https:\/\/(?:www\.)?leg\.state\.nv\.us\//.test(b.sourceUrl || "")) allOfficialUrl = false;
  for (const iss of b.issues) {
    if (!validKeys.has(iss.issueKey)) allValidKeys = false;
    const keys = Object.keys(iss);
    if (keys.some((k) => !["issueKey", "supportMeaning", "rationale"].includes(k))) allNoWeights = false;
    if ("weight" in iss || "level" in iss || "isPrimary" in iss) allNoWeights = false;
    if (banned.test(iss.rationale || "")) allNeutral = false;
  }
}
ok(uniqueBills, "no duplicate bill refs in db/vr-nevada-bills.json");
ok(allMappingOk, "every bill passes nvMappingOk()");
ok(allOfficialUrl, "every bill cites an official leg.state.nv.us URL");
ok(allValidKeys, "every issueKey exists in db/issue-keys.json");
ok(allNoWeights, "zero weights, levels, or primary labels on any mapping row");
ok(allNeutral, "zero party labels or partisan words in rationales");

// ── 2. votes file & roster integrity ─────────────────────────────────────────
section("2. votes file & roster integrity");
ok(Array.isArray(V.rolls) && V.rolls.length >= 60, "official Final Passage roll calls stored (" + V.rolls.length + ")");
let allMappedHaveRoll = true, allTalliesMatch = true, allOfficialDates = true, departedLeak = false;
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
  // Verify Ken Gray & Toby Yurek (83rd Regular Session) never leaked to Blayne Osborn or Jason Patchett
  if (r.s === "83rd2025" && (r.v.osborn_nv || r.v.patchett_nv)) departedLeak = true;
}
ok(allMappedHaveRoll, "every mapped bill has at least one official Final Passage roll call");
ok(allTalliesMatch, "every roll call's voter map + departed rows exactly equal its official [yes, no, other] tally");
ok(allOfficialDates, "every roll call has an ISO YYYY-MM-DD date");
ok(!departedLeak, "departed 83rd-session members (Ken Gray, Toby Yurek) never credited to successors (osborn_nv, patchett_nv)");

// Verify all 63 sitting Nevada legislators in cmp-data.js get counting State record votes
const sandbox = { window: {} };
vm.runInNewContext(read("cmp-data.js"), sandbox);
const sittingNv = Object.entries(sandbox.window.CMP_DATA)
  .filter(([, p]) => p && p.state === "Nevada" && !p.candidate && (/^(SD|HD)\s*\d+/i.test(p.district || "") || /Senate|Assembly/i.test(p.office || "")))
  .map(([id, p]) => ({ id, name: p.name, district: p.district }));
eq(sittingNv.length, 63, "63 sitting Nevada legislators in cmp-data.js (21 Senate + 42 Assembly)");
const missingRec = sittingNv.filter((p) => !L.nvStateRecordFrom(V, F, p.id));
eq(missingRec.length, 0, "all 63 sitting Nevada legislators receive counting State record votes (including 36th Special successors)");

// ── 3. Tier 2 audit ──────────────────────────────────────────────────────────
section("3. Tier 2 audit");
eq(A.jurisdiction, "NV", "audit jurisdiction is NV");
eq(A.tier2Criteria.sampleSize, 30, "audit sample size is 30 official roll calls");
eq(A.tier2Criteria.tallyExactMatches, "30/30", "30/30 exact tally matches");
ok(A.tier2Criteria.rosterMatchRatePct >= 90, "roster match rate >= 90% (" + A.tier2Criteria.rosterMatchRatePct + "%)");
eq(A.summary.unrecognizedRows, 0, "zero unrecognized voter rows in Tier 2 audit");
eq(A.tier2Criteria.passed, true, "Tier 2 audit passed");

// ── 4. counting rules ────────────────────────────────────────────────────────
section("4. counting rules");
ok(!L.nvMappingOk({ bill: "AB 15", sourceUrl: "https://leg.state.nv.us/x", issues: [{ issueKey: "audit_spending", supportMeaning: "yea_supports", rationale: "Valid length rationale here.", weight: 50 }] }), "nvMappingOk rejects any row with weight");
ok(!L.nvMappingOk({ bill: "AB 15", sourceUrl: "https://example.com/bill", issues: [{ issueKey: "audit_spending", supportMeaning: "yea_supports", rationale: "Valid length rationale here." }] }), "nvMappingOk rejects non-official sourceUrl");
ok(L.nvLopsided([42, 0, 0]) && L.nvLopsided([40, 2, 0]) && L.nvLopsided([19, 1, 0]), "nvLopsided skips unanimous and <10% losing-side votes");
ok(!L.nvLopsided([36, 6, 0]) && !L.nvLopsided([18, 2, 0]) && !L.nvLopsided([22, 20, 0]), "nvLopsided keeps >=10% contested votes");
const counting = L.nvCountingRolls(V, F);
const perBillChamber = new Set();
let onePerChamber = true, noneLopsided = true;
for (const i of counting.keys()) {
  const r = V.rolls[i];
  const k = r.b + "|" + r.c;
  if (perBillChamber.has(k)) onePerChamber = false;
  perBillChamber.add(k);
  if (L.nvLopsided(r.t)) noneLopsided = false;
}
ok(onePerChamber, "nvCountingRolls keeps at most one counting vote per bill per chamber");
ok(noneLopsided, "nvCountingRolls never admits a lopsided (<10%) roll call");
ok(counting.size >= 60, "substantial counting roll calls across Assembly & Senate (" + counting.size + ")");

// ── 5. record & attachment ───────────────────────────────────────────────────
section("5. record & attachment");
const senRec = L.nvStateRecordFrom(V, F, "nicole_cannizzaro");
const asmRec = L.nvStateRecordFrom(V, F, "yeager_nv");
const osbornRec = L.nvStateRecordFrom(V, F, "osborn_nv");
ok(senRec && senRec.state === "NV" && senRec.votes.length >= 25, "Senate member gets NV State record (" + (senRec?.votes.length || 0) + " votes)");
eq(senRec.votes[0].chamberLabel, "Nevada Senate", "Senate chamberLabel is 'Nevada Senate'");
ok(asmRec && asmRec.state === "NV" && asmRec.votes.length >= 25, "Assembly member gets NV State record (" + (asmRec?.votes.length || 0) + " votes)");
eq(asmRec.votes[0].chamberLabel, "Nevada Assembly", "Assembly chamberLabel is 'Nevada Assembly'");
ok(osbornRec && osbornRec.votes.length >= 4 && osbornRec.votes.every((v) => v.billRef.includes("36th Sp.")), "Blayne Osborn (osborn_nv) gets 36th Special Session votes only (" + (osbornRec?.votes.length || 0) + " votes)");

const firstVote = asmRec.votes[0];
const page = {
  politicianId: "yeager_nv", kind: "state-legislature-votes", total: 1, hiddenAsCurated: 0, capped: false,
  page: 1, pageSize: 10, hasMore: false, states: [{ code: "NV", name: "Nevada" }],
  source: "Open States", issue: null, topics: {},
  items: [{
    key: "os-1", state: "NV", stateName: "Nevada", chamber: firstVote.chamber, chamberLabel: firstVote.chamberLabel,
    bill: firstVote.bill, title: firstVote.title, motion: "Passage", date: firstVote.date,
    vote: firstVote.position === "yea" ? "yes" : "no", voteWord: firstVote.voteWord,
    result: "Passed", resultLabel: "Passed", tally: firstVote.tally, sourceUrl: firstVote.sourceUrl,
    sourceName: "Open States", billKey: "nv-x", subjects: [], topics: [],
  }],
  through: firstVote.date, asOf: null,
};
const attached = L.nvAttachStateRecordFrom(V, F, page, "yeager_nv", { page: 1, pageSize: 10 });
ok(attached.stateRecord && attached.items[0].counted === true && attached.items[0].countsToward.length > 0, "existing Open States row on a counting vote is marked counted with its topic keys");
const empty = L.nvAttachStateRecordFrom(V, F, { ...page, total: 0, items: [] }, "yeager_nv", { page: 1, pageSize: 10 });
ok(empty.total > 0 && empty.items.every((x) => x.counted) && empty.stateRecord, "no Open States rows yet -> page built from official votes");
eq(L.nvAttachStateRecordFrom(V, F, page, "nobody", { page: 1, pageSize: 10 }), page, "a member with no Nevada record gets the page unchanged");

// ── 6. wiring ────────────────────────────────────────────────────────────────
section("6. wiring");
const fn = read("netlify/functions/voting-record.mts");
ok(/nvAttachStateRecord\(\s*neAttachStateRecord\(\s*sdAttachStateRecord\(\s*mtAttachStateRecord\(\s*coAttachStateRecord\(\s*idAttachStateRecord\(await readStateVotes/.test(fn), "voting-record.mts adds the Nevada record right after the Nebraska record");
const vr = read("voting-record.js");
ok(!/only Wyoming floor votes/.test(vr) && /srInfoHtml\(r\.stateName\)/.test(vr), "the State record note names the member's own state");

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
