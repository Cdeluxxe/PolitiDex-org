#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-vr-mapping-catchup.mjs — unmapped House/Senate bills get mapped on their own
// ─────────────────────────────────────────────────────────────────────────────
// Runs the real catch-up (vr-mapping-catchup.ts), the real proposer
// (vr-issue-proposals.ts) and the real deriver (vr-derive.ts) end to end over
// one in-memory world shaped like vr_measures, vr_measure_issues,
// pdx_action_bills and pdx_vote_actions. Pins:
//   1. a placeholder-title House bill AND a Senate bill get the real title +
//      summary vote-actions stored, and are suggested again
//   2. a ≥ 70 confidence suggestion is auto-approved and the deriver writes its
//      roll call + member votes with no person involved — including a bill with
//      a generic title whose summary alone clearly names one issue
//   3. a < 70 suggestion (a weak summary reading) stays 'proposed' in the review
//      queue and is NOT derived
//   4. a bill with no real title anywhere is flagged (placeholderPending), left
//      untouched, and picked up once vote-actions stores a title
//   5. curated / reviewed / rejected mappings are never touched; a curated title
//      is never overwritten
//   6. the ledger: a bill the suggester finds nothing in is not retried until its
//      text changes; the cap of 25 per run holds
//   7. the threshold: default 70, VR_AUTO_APPROVE_MIN_CONFIDENCE tunes it (50..100),
//      VR_AUTO_APPROVE=0 turns approval off; the deriver follows the same value
//   8. wiring: the cron is scheduled, the deriver still never proposes
//
//   node scripts/test-vr-mapping-catchup.mjs   (no database, no network)
import { mkdtempSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as esbuild from "esbuild";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const section = (t) => console.log(`   ── ${t}`);

const TMP = mkdtempSync(join(tmpdir(), "vr-catchup-test-"));
let n = 0;
async function load(entry) {
  const out = join(TMP, `b${n++}.mjs`);
  await esbuild.build({ entryPoints: [join(ROOT, entry)], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent" });
  return import(pathToFileURL(out).href);
}
const C = await load("netlify/lib/vr-mapping-catchup.ts");
const P = await load("netlify/lib/vr-issue-proposals.ts");
const D = await load("netlify/lib/vr-derive.ts");
const A = await load("netlify/lib/vr-auto-approve.ts");

// ── One in-memory world ──────────────────────────────────────────────────────
const memberMap = { B001: "alice_adams", B002: "bob_baker", B003: "cara_cruz" };
function world() {
  const t = {
    // vr_measures. Scores the confidence suite pins (scripts/test-vr-issue-confidence.mjs):
    // background-checks title + summary → 85; generic title + clear, unambiguous
    // summary → 75; generic title + weak summary → 65.
    measures: [
      { id: 1, congress: 119, chamber: "house", number: "H.R. 8", measureType: "bill", title: "H.R. 8", shortTitle: null, summary: "", externalIds: {}, sourceUrl: "https://www.congress.gov/bill/119/hr/8", lastVote: 9 },
      { id: 2, congress: 119, chamber: "senate", number: "S. 2", measureType: "bill", title: "Roll call 41", shortTitle: null, summary: "", externalIds: {}, sourceUrl: "https://www.congress.gov/bill/119/s/2", lastVote: 8 },
      { id: 3, congress: 119, chamber: "house", number: "H.R. 77", measureType: "bill", title: "H.R. 77", shortTitle: null, summary: "", externalIds: {}, sourceUrl: "https://www.congress.gov/bill/119/hr/77", lastVote: 7 }, // no title anywhere yet
      { id: 4, congress: 119, chamber: "house", number: "H.R. 100", measureType: "bill", title: "Curated Title Kept", shortTitle: null, summary: "curated summary", externalIds: {}, sourceUrl: "https://www.congress.gov/bill/119/hr/100", lastVote: 6 }, // curated mapping
      { id: 5, congress: 119, chamber: "house", number: "H.R. 55", measureType: "bill", title: "To designate the facility of the United States Postal Service as the Jane Doe Post Office", shortTitle: null, summary: "", externalIds: {}, sourceUrl: "https://www.congress.gov/bill/119/hr/55", lastVote: 5 }, // no topic
      { id: 6, congress: 118, chamber: "house", number: "H.R. 9", measureType: "bill", title: "H.R. 9", shortTitle: null, summary: "", externalIds: {}, sourceUrl: "x", lastVote: 10 }, // other Congress
      { id: 7, congress: 119, chamber: "house", number: "H.Amdt. 12", measureType: "amendment", title: "H.Amdt. 12", shortTitle: null, summary: "", externalIds: {}, sourceUrl: "x", lastVote: 11 }, // amendment
      { id: 10, congress: 119, chamber: "house", number: "H.R. 12", measureType: "bill", title: "H.R. 12", shortTitle: null, summary: "", externalIds: {}, sourceUrl: "https://www.congress.gov/bill/119/hr/12", lastVote: 3 }, // summary-only topic
      { id: 8, congress: 119, chamber: "senate", number: "S. 400", measureType: "bill", title: "S. 400", shortTitle: null, summary: "", externalIds: {}, sourceUrl: "x", lastVote: 4 }, // reviewed mapping
    ],
    issues: [
      { id: 1, measureId: 4, issueKey: "gun_safety", reviewStatus: "curated", reviewedBy: null, supportMeaning: "yea_opposes", weight: 100, confidence: null },
      { id: 2, measureId: 8, issueKey: "housing", reviewStatus: "reviewed", reviewedBy: "editor", supportMeaning: "yea_supports", weight: 70, confidence: null },
    ],
    // pdx_action_bills, written by vote-actions-cron
    actionBills: [
      { billKey: "us-119-hr-8", congress: 119, number: "H.R. 8", title: "Bipartisan Background Checks Act of 2025", shortTitle: null, summary: "To require a background check for every firearm sale.", metaSource: "congress_gov" },
      { billKey: "us-119-s-2", congress: 119, number: "S. 2", title: "A bill to amend the Immigration and Nationality Act", shortTitle: null, summary: "Requires an annual report on immigration enforcement.", metaSource: "senate_xml" },
      { billKey: "us-119-hr-12", congress: 119, number: "H.R. 12", title: "To amend title 18, United States Code, and for other purposes", shortTitle: null, summary: "This bill requires a background check for every firearm sale, including private transfers between unlicensed persons.", metaSource: "congress_gov" },
      { billKey: "us-119-hr-77", congress: 119, number: "H.R. 77", title: "H.R. 77", shortTitle: null, summary: "", metaSource: "vote_feed" }, // placeholder too
      { billKey: "us-119-hr-100", congress: 119, number: "H.R. 100", title: "Something Else Entirely", shortTitle: null, summary: "", metaSource: "congress_gov" },
      { billKey: "us-119-s-400", congress: 119, number: "S. 400", title: "A Senate Housing Bill", shortTitle: null, summary: "", metaSource: "congress_gov" },
    ],
    actions: [], rollcalls: [], memberVotes: [], fills: 0, nextIssue: 100,
  };
  const src = (m) => {
    const b = t.actionBills.find((x) => x.congress === m.congress && x.number === m.number);
    return b ? { billKey: b.billKey, title: b.title, shortTitle: b.shortTitle, summary: b.summary, metaSource: b.metaSource } : null;
  };
  const unmapped = (m) => m.congress && ["house", "senate"].includes(m.chamber) && ["bill", "resolution"].includes(m.measureType) && m.number && !t.issues.some((i) => i.measureId === m.id);
  const toRow = (m) => ({ id: m.id, congress: m.congress, chamber: m.chamber, number: m.number, measureType: m.measureType, title: m.title, shortTitle: m.shortTitle, summary: m.summary, externalIds: m.externalIds, source: src(m) });
  const bothPlaceholder = (m) => C.isPlaceholderTitle(m.title, m.number) && C.isPlaceholderTitle(src(m)?.title, m.number);
  const newest = (a, b) => b.lastVote - a.lastVote;

  // The proposer's repository over the same world (mirrors vr-issue-proposals-db.ts).
  const proposalRepo = {
    async loadMeasures(ids) { return t.measures.filter((m) => ids.includes(m.id)).map((m) => ({ id: m.id, measureType: m.measureType, title: m.title, shortTitle: m.shortTitle, summary: m.summary, sourceUrl: m.sourceUrl })); },
    async mappedMeasureIds(ids) { return new Set(t.issues.filter((i) => ids.includes(i.measureId)).map((i) => i.measureId)); },
    async insertProposal(row) {
      if (t.issues.some((i) => i.measureId === row.measureId && i.issueKey === row.issueKey && i.supportMeaning === row.supportMeaning)) return null;
      const id = t.nextIssue++;
      t.issues.push({ id, reviewedAt: null, reviewedBy: null, ...row });
      return id;
    },
    async getMapping(id) { return t.issues.find((i) => i.id === id) ?? null; },
    async findMapping(mid, k) { return t.issues.find((i) => i.measureId === mid && i.issueKey === k) ?? null; },
    async updateMapping(id, expect, set) { const r = t.issues.find((i) => i.id === id && i.reviewStatus === expect); if (!r) return null; Object.assign(r, set); return r; },
    async listMappings({ status, limit }) { return t.issues.filter((i) => !status || i.reviewStatus === status).slice(0, limit); },
    async votersForMeasures(ids) { return ids.flatMap((id) => (id === 1 ? ["alice_adams"] : id === 2 ? ["bob_baker"] : [])); },
    async refreshPacks() { return { written: 0, errors: [] }; },
  };

  // The catch-up's repository (mirrors the SQL in vr-mapping-catchup-db.ts).
  const catchupRepo = {
    async candidates({ congress, limit, ledger }) {
      return t.measures
        .filter((m) => m.congress === congress && unmapped(m) && !bothPlaceholder(m))
        .filter((m) => ledger[String(m.id)] !== C.textSignature({ title: m.title, shortTitle: m.shortTitle, summary: m.summary, sourceTitle: src(m)?.title ?? "" }))
        .sort(newest).slice(0, limit).map(toRow);
    },
    async pendingPlaceholders({ congress, limit }) {
      const all = t.measures.filter((m) => m.congress === congress && unmapped(m) && bothPlaceholder(m)).sort(newest);
      return { total: all.length, rows: all.slice(0, limit).map(toRow) };
    },
    async fillTitle(id, expect, patch) {
      const m = t.measures.find((x) => x.id === id && x.title === expect);
      if (!m) return false;
      Object.assign(m, patch); t.fills++;
      return true;
    },
    async propose(ids, { autoApprove }) {
      const p = await P.proposeForMeasures(proposalRepo, ids, { refreshPacks: false, autoApprove });
      return p;
    },
  };

  // The deriver's repository (mirrors vr-derive-db.ts, incl. confidence).
  const roll = (r) => `${r.chamber}|${r.congress}|${r.session}|${r.rollNumber}`;
  const group = (filter) => {
    const g = new Map();
    for (const a of t.actions) {
      const k = roll(a);
      const e = g.get(k) || { chamber: a.chamber, congress: a.congress, session: a.session, rollNumber: a.rollNumber, billKey: a.billKey, maxUpdated: a.updatedAt, voteDate: a.voteDate };
      g.set(k, e);
    }
    return [...g.values()].filter(filter);
  };
  const hasRc = (r) => t.rollcalls.some((x) => roll(x) === roll(r));
  const deriveRepo = {
    async mappingRows() {
      return t.issues.map((i) => { const m = t.measures.find((x) => x.id === i.measureId); return { measureId: m.id, congress: m.congress, number: m.number, reviewStatus: i.reviewStatus, reviewedBy: i.reviewedBy, confidence: i.confidence ?? null }; });
    },
    async newRolls(keys, limit) { return group((r) => keys.includes(r.billKey) && !hasRc(r)).slice(0, limit); },
    async changedRolls() { return []; },
    async rollRows(r) { return t.actions.filter((a) => roll(a) === roll(r)); },
    async ensureRollcall(rc) { const row = { id: 500 + t.rollcalls.length, ...rc }; t.rollcalls.push(row); return { id: row.id, created: true }; },
    async rollcallId(r) { const ex = t.rollcalls.find((x) => roll(x) === roll(r)); return ex ? ex.id : null; },
    async insertMemberVotes(rows) { for (const r of rows) t.memberVotes.push({ ...r }); return rows.map((r) => r.politicianId); },
  };

  const vote = (billKey, chamber, rollNumber, bioguideId, v) => t.actions.push({
    jurisdiction: "us", chamber, congress: 119, session: 2, rollNumber, voteDate: "2026-11-20T18:00:00Z", billKey,
    question: "On Passage", result: "Passed", sourceUrl: `https://example.gov/vote/${chamber}/${rollNumber}`, sourceLabel: "Clerk",
    bioguideId, memberId: bioguideId, memberIdScheme: "bioguide", party: "R", vote: v, politicianId: memberMap[bioguideId], updatedAt: "2026-11-20 18:00:00+00",
  });
  vote("us-119-hr-8", "house", 301, "B001", "yes");
  vote("us-119-s-2", "senate", 41, "B002", "no");
  vote("us-119-hr-12", "house", 302, "B003", "yes");
  return { t, catchupRepo, deriveRepo };
}

// ═════════════════════════════════════════════════════════════════════════════
section("1. placeholder-title House and Senate bills get their real title and are suggested again");
const W = world();
const curatedBefore = JSON.stringify(W.t.issues.filter((i) => i.id <= 2));
const run1 = await C.runCatchup(W.catchupRepo, { congress: 119, state: { ledger: {} }, autoApprove: A.autoApproveEnabled({}) });
const r1 = run1.report;
const m1 = W.t.measures.find((m) => m.id === 1), m2 = W.t.measures.find((m) => m.id === 2);
eq(m1.title, "Bipartisan Background Checks Act of 2025", "House H.R. 8: real title copied in");
eq(m1.summary, "To require a background check for every firearm sale.", "House H.R. 8: empty summary filled");
eq(m2.title, "A bill to amend the Immigration and Nationality Act", "Senate S. 2: 'Roll call 41' replaced by the real title");
eq(m2.summary, "Requires an annual report on immigration enforcement.", "Senate S. 2: empty summary filled");
const m10 = W.t.measures.find((m) => m.id === 10);
eq(m10.title, "To amend title 18, United States Code, and for other purposes", "House H.R. 12: generic real title copied in");
eq(m1.externalIds.titleSource, "pdx_action_bills", "provenance recorded on the measure");
eq(r1.titlesFilled.map((f) => [f.id, f.chamber]), [[1, "house"], [2, "senate"], [10, "house"]], "run summary lists every filled title");
ok(r1.suggested.includes(1) && r1.suggested.includes(2), "both bills were handed to the suggester");
ok(W.t.issues.some((i) => i.measureId === 1) && W.t.issues.some((i) => i.measureId === 2), "both now carry suggestion rows");
eq(r1.suggested.filter((id) => [6, 7, 4, 8].includes(id)), [], "other Congress, amendments and already-mapped bills are not considered");

section("2. a ≥ 70 suggestion is approved automatically and derived with no person");
const hi = W.t.issues.find((i) => i.measureId === 1);
eq(hi.confidence, 85, "H.R. 8 (title + summary agree) scored 85");
eq([hi.reviewStatus, hi.reviewedBy], ["reviewed", "auto"], "…auto-approved (reviewed by 'auto')");
ok(/^auto-approved/.test(hi.rationale), "…with an 'auto-approved' rationale");
ok(r1.autoApproved >= 1, "run summary counts the auto-approval");
const d1 = await D.runDerive(W.deriveRepo, { memberMap });
ok(W.t.rollcalls.some((r) => r.chamber === "house" && r.rollNumber === 301 && r.measureId === 1), "deriver created the H.R. 8 roll call");
ok(W.t.memberVotes.some((v) => v.politicianId === "alice_adams"), "deriver wrote alice_adams' vote on H.R. 8");
ok(d1.mappedMeasures >= 1 || d1.mappedBillKeys >= 1, "deriver counted the machine mapping as mapped");
// A generic title, but the summary clearly and only describes gun safety.
const sumOnly = W.t.issues.find((i) => i.measureId === 10);
eq(sumOnly && [sumOnly.issueKey, sumOnly.confidence], ["gun_safety", 75], "H.R. 12: strong summary-only match scored 75");
eq(sumOnly && [sumOnly.reviewStatus, sumOnly.reviewedBy], ["reviewed", "auto"], "…auto-approved with no person");
ok(W.t.rollcalls.some((r) => r.chamber === "house" && r.rollNumber === 302 && r.measureId === 10), "deriver created the H.R. 12 roll call");
ok(W.t.memberVotes.some((v) => v.politicianId === "cara_cruz"), "deriver wrote cara_cruz' vote on H.R. 12");

section("3. a < 70 suggestion waits in the review queue and is not derived");
const lo = W.t.issues.find((i) => i.measureId === 2);
eq(lo.confidence, 65, "S. 2 (weak summary reading) scored 65");
eq(lo.reviewStatus, "proposed", "…left 'proposed' for a person");
ok(lo.reviewedBy == null, "…no reviewer recorded");
ok(!W.t.rollcalls.some((r) => r.chamber === "senate" && r.rollNumber === 41), "deriver did not create the S. 2 roll call");
ok(!W.t.memberVotes.some((v) => v.politicianId === "bob_baker"), "…nor bob_baker's vote");
ok(r1.queuedForReview >= 1, "run summary counts it as queued");
// A person reviews it: it then derives like any human mapping.
const rv = await P.reviewProposal({
  getMapping: async (id) => W.t.issues.find((i) => i.id === id) ?? null,
  findMapping: async () => null,
  updateMapping: async (id, expect, set) => { const r = W.t.issues.find((i) => i.id === id && i.reviewStatus === expect); if (!r) return null; Object.assign(r, set); return r; },
  votersForMeasures: async () => ["bob_baker"], refreshPacks: async () => ({ written: 0, errors: [] }),
}, lo.id, { weight: 60, supportMeaning: "yea_supports", reviewedBy: "editor" });
ok(rv && rv.ok === true, "a person can still review the queued suggestion");
await D.runDerive(W.deriveRepo, { memberMap });
ok(W.t.memberVotes.some((v) => v.politicianId === "bob_baker"), "after human review, S. 2 is derived");

section("4. a bill with no real title anywhere is flagged and retried later");
const m3 = W.t.measures.find((m) => m.id === 3);
eq(m3.title, "H.R. 77", "H.R. 77 untouched (vote-actions has no real title either)");
ok(!W.t.issues.some((i) => i.measureId === 3), "…and not suggested on");
ok(r1.placeholderPending.total >= 1 && r1.placeholderPending.sample.some((s) => s.id === 3 && s.number === "H.R. 77"), "flagged in placeholderPending");
W.t.actionBills.find((b) => b.number === "H.R. 77").title = "Secure the Border Act of 2026";
const run2 = await C.runCatchup(W.catchupRepo, { congress: 119, state: run1.state, autoApprove: true });
eq(m3.title, "Secure the Border Act of 2026", "next run: title filled once vote-actions stored it");
ok(run2.report.suggested.includes(3) && W.t.issues.some((i) => i.measureId === 3), "…and suggested on");
ok(!run2.report.placeholderPending.sample.some((s) => s.id === 3), "…and no longer flagged");

section("5. curated and reviewed mappings and titles are never touched");
eq(JSON.stringify(W.t.issues.filter((i) => i.id <= 2)), curatedBefore, "curated + reviewed rows unchanged");
eq(W.t.measures.find((m) => m.id === 4).title, "Curated Title Kept", "a real title is never replaced by the vote-actions one");
eq(W.t.measures.find((m) => m.id === 8).title, "S. 400", "a mapped bill is not even considered for a title fill");
eq(C.titlePatchFor({ id: 9, number: "H.R. 1", title: "One Big Beautiful Bill Act", source: { title: "Other" } }), null, "titlePatchFor: a real title gives no patch");
eq(C.titlePatchFor({ id: 9, number: "H.R. 1", title: "H.R. 1", source: { title: "H.R.1" } }), null, "titlePatchFor: a placeholder source gives no patch");
eq(C.titlePatchFor({ id: 9, number: "H.R. 1", title: "H.R. 1", source: { title: "On Passage" } }), null, "titlePatchFor: a vote question is not a title");
// fillTitle is guarded: if the title moved, nothing is written.
const raceRepo = { ...W.catchupRepo, candidates: async () => [{ id: 1, congress: 119, chamber: "house", number: "H.R. 8", measureType: "bill", title: "H.R. 8", shortTitle: null, summary: "", externalIds: {}, source: { billKey: "k", title: "Late Title", shortTitle: null, summary: "", metaSource: "congress_gov" } }] };
const before = W.t.fills;
await C.runCatchup(raceRepo, { congress: 119, state: { ledger: {} }, autoApprove: true });
eq(W.t.fills, before, "a guarded fill against a title that already moved writes nothing");
eq(m1.title, "Bipartisan Background Checks Act of 2025", "…and the stored title stands");

section("6. the ledger and the per-run cap");
ok(r1.noTopicFound.includes(5), "post-office bill: real title, no topic → ledgered");
ok(run1.state.ledger["5"], "…its signature is in the ledger");
ok(!run2.report.suggested.includes(5), "…and it is not retried while its text is unchanged");
W.t.measures.find((m) => m.id === 5).summary = "Also funds background checks for firearm sales.";
const run3 = await C.runCatchup(W.catchupRepo, { congress: 119, state: run2.state, autoApprove: true });
ok(run3.report.suggested.includes(5), "…but is retried once its text changes");
const big = world();
for (let i = 0; i < 40; i++) big.t.measures.push({ id: 1000 + i, congress: 119, chamber: i % 2 ? "senate" : "house", number: `H.R. ${2000 + i}`, measureType: "bill", title: `A bill about nothing ${i}`, shortTitle: null, summary: "", externalIds: {}, sourceUrl: "x", lastVote: 100 + i });
const capped = await C.runCatchup(big.catchupRepo, { congress: 119, state: { ledger: {} }, autoApprove: true });
eq(capped.report.considered, 25, "at most 25 bills per run");
eq(capped.report.suggested[0], 1039, "newest vote first");
eq(C.CATCHUP_LIMIT, 25, "the default cap is 25");

section("7. the threshold");
const auto0 = (c) => ({ reviewStatus: "reviewed", reviewedBy: "auto", confidence: c });
eq(A.autoApproveMinConfidence({}), 70, "default cutoff is 70");
eq(A.DEFAULT_AUTO_APPROVE_MIN_CONFIDENCE, 70, "the built-in default is 70");
eq(P.AUTO_APPROVE_CUTOFF, 70, "the proposer uses it");
eq(D.isDerivableDirection(auto0(70)), true, "the deriver uses it (auto at 70 counts with no env var)");
eq(A.autoApproveMinConfidence({ VR_AUTO_APPROVE_MIN_CONFIDENCE: "90" }), 90, "VR_AUTO_APPROVE_MIN_CONFIDENCE raises it");
eq(A.autoApproveMinConfidence({ VR_AUTO_APPROVE_MIN_CONFIDENCE: "80" }), 80, "…e.g. back to 80");
eq(A.autoApproveMinConfidence({ VR_AUTO_APPROVE_MIN_CONFIDENCE: "60" }), 60, "…or lowers it");
eq(A.autoApproveMinConfidence({ VR_AUTO_APPROVE_MIN_CONFIDENCE: "30" }), 70, "below the 50 floor → default");
eq(A.autoApproveMinConfidence({ VR_AUTO_APPROVE_MIN_CONFIDENCE: "101" }), 70, "above 100 → default");
eq(A.autoApproveMinConfidence({ VR_AUTO_APPROVE_MIN_CONFIDENCE: "abc" }), 70, "not a number → default");
eq(A.autoApproveEnabled({}), true, "auto-approval is on by default");
eq(A.autoApproveEnabled({ VR_AUTO_APPROVE: "0" }), false, "VR_AUTO_APPROVE=0 turns it off");
eq(P.shouldAutoApprove({ issueKey: "gun_safety", confidence: 69 }), false, "69 is not auto-approved");
eq(P.shouldAutoApprove({ issueKey: "gun_safety", confidence: 70 }), true, "70 is");
eq(P.confidenceBand(70), "high", "70 is labelled high");
const auto = auto0;
ok(D.isDerivableDirection(auto(70)), "deriver: auto at 70 counts");
ok(!D.isDerivableDirection(auto(69)), "deriver: auto at 69 does not");
ok(!D.isDerivableDirection(auto(75), 80), "deriver follows a raised cutoff (75 < 80)");
ok(!D.isDerivableDirection(auto(null)), "deriver: auto with no confidence (older approvals) does not");
ok(D.isDerivableDirection(auto(75), 70), "deriver follows a lowered cutoff");
ok(!D.isDerivableDirection(auto(85), 90), "deriver follows a raised cutoff");
ok(!D.isDerivableDirection({ reviewStatus: "proposed", reviewedBy: null, confidence: 99 }), "deriver: a proposal never counts, whatever its score");
ok(D.isDerivableDirection({ reviewStatus: "curated", reviewedBy: null }) && D.isDerivableDirection({ reviewStatus: "reviewed", reviewedBy: "editor" }), "deriver: human directions still count");
const off = world();
await C.runCatchup(off.catchupRepo, { congress: 119, state: { ledger: {} }, autoApprove: A.autoApproveEnabled({ VR_AUTO_APPROVE: "0" }) });
ok(off.t.issues.filter((i) => i.id >= 100).every((i) => i.reviewStatus === "proposed"), "with VR_AUTO_APPROVE=0 even an 85 waits for a person");

section("8. wiring");
const cron = read("netlify/functions/vr-mapping-catchup-cron.mts");
ok(/schedule:\s*"28,58 \* \* \* \*"/.test(cron), "catch-up cron runs at :28/:58, 5 min after vote-actions (:23) and 3 min before each derive tick (:31/:01)");
ok(!/CONGRESS_GOV_API_KEY/.test(cron.replace(/\/\/.*$/gm, "")), "catch-up needs no API key");
for (const f of ["netlify/lib/vr-derive.ts", "netlify/lib/vr-derive-db.ts", "netlify/functions/vr-derive-cron.mts"]) {
  const s = read(f).replace(/\/\/.*$/gm, "");
  ok(!/proposeIssuesForMeasures|proposeForMeasures|reviewProposal|autoApprove\b/.test(s), `${f} still calls no proposal / approval path`);
}
ok(/confidence: vrMeasureIssues\.confidence/.test(read("netlify/lib/vr-derive-db.ts")), "derive repo reads the stored confidence");
ok(/autoApproveEnabled\(\)/.test(read("netlify/lib/vr-ingest.ts")), "daily ingest uses the shared on-by-default switch");
const dbSrc = read("netlify/lib/vr-mapping-catchup-db.ts").replace(/\/\/.*$/gm, "");
ok(!/insert\(vrMeasureIssues\)|update\(vrMeasureIssues\)|delete\(/.test(dbSrc), "catch-up repo writes no mapping row itself (only via the proposer)");
ok(/eq\(vrMeasures\.title, String\(expectTitle/.test(dbSrc), "title fill is guarded on the placeholder it read");

if (failures.length) {
  console.error(`\n✗ vr-mapping-catchup: ${failures.length} failed, ${passed} passed`);
  for (const f of failures) console.error("  - " + f);
  process.exit(1);
}
console.log(`\n✓ vr-mapping-catchup: all ${passed} checks passed`);
