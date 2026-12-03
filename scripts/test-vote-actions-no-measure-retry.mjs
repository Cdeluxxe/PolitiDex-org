#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-vote-actions-no-measure-retry.mjs — no_measure is retried, then given up
// ─────────────────────────────────────────────────────────────────────────────
// Pins the eligibility / backoff helpers and a short run through the late-bill
// path: a House roll listed without a measure is marked no_measure, skipped
// until backoff elapses, retried, resolved once Congress.gov attaches the bill,
// and left final after the window or attempt cap. Per-run retries are capped.
//
//   node scripts/test-vote-actions-no-measure-retry.mjs   (no database, no network)

import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as esbuild from "esbuild";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const section = (t) => console.log(`   ── ${t}`);

const dir = mkdtempSync(join(tmpdir(), "va-nm-"));
const out = join(dir, "core.mjs");
await esbuild.build({
  entryPoints: [join(ROOT, "netlify/lib/vote-actions-core.ts")],
  bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent",
});
const C = await import(pathToFileURL(out).href);

const HOUR = 3_600_000;
const DAY = 86_400_000;
const T0 = new Date("2026-11-15T12:00:00Z");
const entry = (over = {}) => ({ status: "no_measure", attempts: 1, date: "2026-11-14T17:00:00Z", at: T0.toISOString(), firstAt: T0.toISOString(), ...over });

// ── 1. backoff + eligibility (pure) ──────────────────────────────────────────
section("eligibility / backoff");
eq(C.NO_MEASURE_WINDOW_DAYS, 14, "default window is 14 days");
eq(C.NO_MEASURE_MAX_ATTEMPTS, 8, "default cap is 8 attempts");
eq(C.NO_MEASURE_RETRY_PER_RUN, 4, "default per-run retry cap is 4");
eq(C.NO_MEASURE_BACKOFF_HOURS, [1, 3, 6, 12, 24, 48, 72], "backoff hours after attempts 1…7");
eq([1, 2, 3, 4, 5, 6, 7, 8, 0].map((n) => C.noMeasureBackoffMs(n) / HOUR), [1, 3, 6, 12, 24, 48, 72, 72, 1], "backoff hours: 1,3,6,12,24,48,72 then 72; 0 treated as 1");

const fresh = entry();
eq(C.isNoMeasureDue(fresh, T0), false, "just marked: not due yet");
eq(C.isNoMeasureFinal(fresh, T0), false, "just marked: not final");
eq(C.isLedgerFinal(fresh, T0), false, "just marked: ledger is not final");
eq(C.isNoMeasureDue(fresh, new Date(T0.getTime() + 30 * 60 * 1000)), false, "30 minutes later: still in the 1-hour backoff");
eq(C.isNoMeasureDue(fresh, new Date(T0.getTime() + HOUR)), true, "1 hour later: due for retry");
eq(C.isNoMeasureFinal(fresh, new Date(T0.getTime() + HOUR)), false, "1 hour later: still not final");

const after2 = entry({ attempts: 2, at: new Date(T0.getTime() + HOUR).toISOString() });
eq(C.isNoMeasureDue(after2, new Date(T0.getTime() + HOUR + 2 * HOUR)), false, "after attempt 2: 3-hour backoff has not elapsed");
eq(C.isNoMeasureDue(after2, new Date(T0.getTime() + HOUR + 3 * HOUR)), true, "after attempt 2: due at 3 hours");

const pastWindow = entry({ at: new Date(T0.getTime() + 10 * DAY).toISOString() });
eq(C.isNoMeasureFinal(pastWindow, new Date(T0.getTime() + 14 * DAY)), true, "14 days after firstAt: final");
eq(C.isNoMeasureDue(pastWindow, new Date(T0.getTime() + 14 * DAY)), false, "14 days after firstAt: not retried");
eq(C.isLedgerFinal(pastWindow, new Date(T0.getTime() + 14 * DAY)), true, "14 days after firstAt: ledger is final");
eq(C.isNoMeasureFinal(pastWindow, new Date(T0.getTime() + 14 * DAY - 1)), false, "just inside the window: not final yet");

const maxed = entry({ attempts: 8, at: new Date(T0.getTime() + 2 * DAY).toISOString() });
eq(C.isNoMeasureFinal(maxed, new Date(T0.getTime() + 3 * DAY)), true, "8 attempts: final even inside the window");
eq(C.isNoMeasureDue(maxed, new Date(T0.getTime() + 3 * DAY)), false, "8 attempts: not due");

// Existing production rows have no firstAt; the last check (`at`) is the start.
const oldProd = { status: "no_measure", attempts: 1, date: "2026-01-04T00:00:00Z", at: "2026-10-01T00:00:00Z", note: "On Approving the Journal" };
eq(C.noMeasureFirstAt(oldProd), "2026-10-01T00:00:00Z", "existing row without firstAt falls back to at");
eq(C.isNoMeasureFinal(oldProd, T0), true, "Journal vote last checked weeks ago is already final");
eq(C.isNoMeasureDue(oldProd, T0), false, "old Journal vote is not retried");

const recentProd = { status: "no_measure", attempts: 1, date: "2026-11-15T10:00:00Z", at: new Date(T0.getTime() - 2 * HOUR).toISOString() };
eq(C.isNoMeasureFinal(recentProd, T0), false, "recent existing row (no firstAt) is still in the window");
eq(C.isNoMeasureDue(recentProd, T0), true, "recent existing row is due once its 1-hour backoff has passed");

eq(C.isLedgerFinal({ status: "done", attempts: 1, date: "d", at: T0.toISOString() }, T0), true, "done is final");
eq(C.isLedgerFinal({ status: "parked", attempts: 6, date: "d", at: T0.toISOString() }, T0), true, "parked is final");
eq(C.isLedgerFinal({ status: "unsupported", attempts: 1, date: "d", at: T0.toISOString() }, T0), true, "unsupported is final");
eq(C.isLedgerFinal({ status: "incomplete", attempts: 2, date: "d", at: T0.toISOString() }, T0), false, "incomplete is not final");
eq(C.isLedgerFinal(null, T0), false, "missing entry is not final");
eq(C.isNoMeasureDue({ status: "incomplete", attempts: 2, date: "d", at: T0.toISOString() }, T0), false, "incomplete is not a no_measure retry");

// ── 2. a run: late bill appears on retry ─────────────────────────────────────
section("run: late House bill");

const API = "https://api.congress.gov/v3";
function memRepo() {
  const bills = new Map(), votes = new Map();
  const vk = (r) => [r.jurisdiction, r.chamber, r.congress, r.session, r.rollNumber, r.memberIdScheme, r.memberId].join("|");
  return {
    bills, votes,
    async getBill(k) { return bills.get(k) || null; },
    async upsertBill(b) { bills.set(b.billKey, { ...b }); },
    async upsertVotes(rows) {
      let inserted = 0, revised = 0;
      for (const r of rows) {
        const p = votes.get(vk(r));
        if (!p) inserted++; else if (p.vote !== r.vote) { revised++; r.revisedAt = "now"; }
        votes.set(vk(r), { ...p, ...r });
      }
      return { inserted, revised };
    },
    async retagVotes(k, tags, v) { let n = 0; for (const r of votes.values()) if (r.billKey === k) { r.topicTags = tags; r.taggerVersion = v; n++; } return n; },
    async billsNeedingMeta() { return []; },
    async billsWithStaleTags(v) { return [...bills.values()].filter((b) => b.taggerVersion !== v); },
  };
}

const memberMap = { A000055: "robert_aderholt" };
const member = { bioguideID: "A000055", firstName: "Robert", lastName: "Aderholt", voteCast: "Yea", voteParty: "R", voteState: "AL" };
let attachBill = false;
const memberUrls = [];
const fakeFetch = async (url) => {
  const u = String(url);
  const J = (b) => ({ ok: true, status: 200, json: async () => b, text: async () => JSON.stringify(b) });
  const N = { ok: false, status: 404, json: async () => ({}), text: async () => "" };
  const lateRow = {
    rollCallNumber: 340, sessionNumber: 2, startDate: "2026-11-15T09:00:00-05:00",
    voteQuestion: "On Passage", result: "Passed",
    ...(attachBill ? { legislationType: "HR", legislationNumber: "5267", legislationTitle: "American Franchise Act" } : {}),
  };
  if (u.startsWith(`${API}/house-vote/119?`)) return J({ houseRollCallVotes: [lateRow], pagination: { count: 1 } });
  if (u.startsWith(`${API}/house-vote/119/2/340/members`)) {
    memberUrls.push(u);
    return J({ houseRollCallVoteMemberVotes: { voteQuestion: "On Passage", results: [member] } });
  }
  if (u.startsWith(`${API}/bill/119/hr/5267`)) return J({ bill: { title: "American Franchise Act" } });
  return N;
};

const repo = memRepo();
const lines = [];
const runAt = (now, state) => C.runVoteActions({
  fetch: fakeFetch, repo, memberMap, apiKey: "k", state, now: () => now, log: (l) => lines.push(l),
  maxRolls: 12, chambers: ["house"], floorCongress: 119,
});

let { report, state } = await runAt(T0);
const key = "house|119|2|340";
eq(state.ledger[key]?.status, "no_measure", "first look with no bill is no_measure, not done");
eq(state.ledger[key]?.attempts, 1, "first look is attempt 1");
eq(state.ledger[key]?.firstAt, T0.toISOString(), "firstAt is stamped on the first check");
eq(report.noMeasure, 1, "run counts the no_measure roll");
eq(report.noMeasureRetried, 0, "first look is not a retry");
eq(report.votesInserted, 0, "no vote rows until a bill is attached");
eq(memberUrls.length, 1, "one member-list fetch on the first look");
ok(lines.some((l) => /NO MEASURE, RETRY LATER house\|119\|2\|340/.test(l) && /attempt 1/.test(l)), "log says retry later, attempt 1");
eq(report.errors.length, 0, "no_measure is not an error");
ok(report.congresses[0]?.pendingRolls >= 1, "Congress stays pending while the retry window is open");

const mid = new Date(T0.getTime() + 30 * 60 * 1000);
({ report, state } = await runAt(mid, state));
eq(state.ledger[key]?.attempts, 1, "inside the 1-hour backoff the roll is not re-fetched");
eq(memberUrls.length, 1, "no second member-list fetch during backoff");
eq(report.noMeasureRetried, 0, "backoff run reports no retries");
eq(state.ledger[key]?.status, "no_measure", "status stays no_measure during backoff");

// Bill still missing after backoff — second check, still no_measure.
const due = new Date(T0.getTime() + HOUR);
({ report, state } = await runAt(due, state));
eq(state.ledger[key]?.status, "no_measure", "still no bill after backoff: stays no_measure");
eq(state.ledger[key]?.attempts, 2, "retry increments attempts");
eq(state.ledger[key]?.firstAt, T0.toISOString(), "firstAt is preserved across retries");
eq(report.noMeasureRetried, 1, "retry is counted");
eq(report.noMeasureResolved, 0, "unresolved retry is not counted as resolved");
eq(report.votesInserted, 0, "still no vote rows");
eq(memberUrls.length, 2, "retry re-fetches the member list");

// Congress.gov attaches the bill; next due point is 3 hours after attempt 2.
attachBill = true;
const resolvedAt = new Date(due.getTime() + 3 * HOUR);
({ report, state } = await runAt(resolvedAt, state));
eq(state.ledger[key]?.status, "done", "once the bill is attached, the roll is done");
eq(report.noMeasureRetried, 1, "the resolving pass is counted as a retry");
eq(report.noMeasureResolved, 1, "the resolving pass is counted as resolved");
eq(report.done, 1, "resolving pass reports done");
eq(report.votesInserted, 1, "vote rows are written once the bill is known");
eq(repo.bills.has("us-119-hr-5267"), true, "the attached bill is upserted");
ok(!state.ledger[key]?.firstAt, "firstAt is dropped once the roll is done");
ok(C.summaryLine(report).includes("no-measure retried 1 resolved 1"), "summary line names retried / resolved");

// ── 3. window expiry and per-run cap ─────────────────────────────────────────
section("window expiry and per-run cap");

const journalFetch = [];
const journalList = { houseRollCallVotes: [
  { rollCallNumber: 11, sessionNumber: 2, startDate: "2026-01-05T10:00:00Z", voteQuestion: "On Approving the Journal" },
], pagination: { count: 1 } };
const journalNow = new Date("2026-11-15T12:00:00Z");
const journalState = { ledger: {
  "house|119|2|11": { status: "no_measure", attempts: 1, date: "2026-01-05T10:00:00Z", at: "2026-10-01T00:00:00Z", note: "On Approving the Journal" },
}, lis: null, congresses: {}, pages: {} };
const journalRepo = memRepo();
const journalReport = (await C.runVoteActions({
  fetch: async (url) => {
    const u = String(url);
    const J = (b) => ({ ok: true, status: 200, json: async () => b, text: async () => JSON.stringify(b) });
    const N = { ok: false, status: 404, json: async () => ({}), text: async () => "" };
    if (u.startsWith(`${API}/house-vote/119?`)) return J(journalList);
    if (u.includes("/members")) { journalFetch.push(u); return J({ houseRollCallVoteMemberVotes: { voteQuestion: "On Approving the Journal", results: [member] } }); }
    return N;
  },
  repo: journalRepo, memberMap, apiKey: "k", state: journalState, now: () => journalNow, log: () => {},
  maxRolls: 12, chambers: ["house"], floorCongress: 119,
})).report;
eq(journalFetch.length, 0, "an old no_measure Journal vote is not re-fetched");
eq(journalReport.noMeasureRetried, 0, "expired-window row is not a retry");
eq(journalState.ledger["house|119|2|11"].attempts, 1, "expired-window row keeps its existing attempt count");

// Five due no_measure rolls; only two may be retried this run.
const capNow = new Date("2026-11-15T12:00:00Z");
const capAt = new Date(capNow.getTime() - 2 * HOUR).toISOString();
const capLedger = {};
const capRows = [];
for (let n = 101; n <= 105; n++) {
  capLedger[`house|119|2|${n}`] = { status: "no_measure", attempts: 1, date: `2026-11-14T0${n - 100}:00:00Z`, at: capAt, firstAt: capAt, note: "On Passage" };
  capRows.push({ rollCallNumber: n, sessionNumber: 2, startDate: `2026-11-14T0${n - 100}:00:00Z`, voteQuestion: "On Passage" });
}
const capFetches = [];
const capRepo = memRepo();
const capRun = await C.runVoteActions({
  fetch: async (url) => {
    const u = String(url);
    const J = (b) => ({ ok: true, status: 200, json: async () => b, text: async () => JSON.stringify(b) });
    const N = { ok: false, status: 404, json: async () => ({}), text: async () => "" };
    if (u.startsWith(`${API}/house-vote/119?`)) return J({ houseRollCallVotes: capRows, pagination: { count: 5 } });
    const m = u.match(/\/house-vote\/119\/2\/(\d+)\/members/);
    if (m) { capFetches.push(Number(m[1])); return J({ houseRollCallVoteMemberVotes: { voteQuestion: "On Passage", results: [member] } }); }
    return N;
  },
  repo: capRepo, memberMap, apiKey: "k", state: { ledger: capLedger, lis: null, congresses: {}, pages: {} },
  now: () => capNow, log: () => {}, maxRolls: 12, chambers: ["house"], floorCongress: 119,
  noMeasureRetryPerRun: 2,
});
eq(capFetches.length, 2, "per-run cap limits no_measure retries to 2");
eq(capRun.report.noMeasureRetried, 2, "report counts only the capped retries");
eq(capFetches.slice().sort((a, b) => b - a), [105, 104], "the newest due retries are taken first");
eq(["house|119|2|103", "house|119|2|102", "house|119|2|101"].map((k) => capLedger[k].attempts), [1, 1, 1], "rolls past the cap keep attempt 1");
eq(capRun.report.congresses[0].pendingRolls, 5, "uncapped due rolls plus still-no-bill retries stay pending");

// Errors from a retry still land on lastRun / report.errors (processRoll path).
const errNow = new Date("2026-11-15T12:00:00Z");
const errAt = new Date(errNow.getTime() - 2 * HOUR).toISOString();
const errState = { ledger: {
  "house|119|2|340": { status: "no_measure", attempts: 1, date: "2026-11-15T09:00:00-05:00", at: errAt, firstAt: errAt },
}, lis: null, congresses: {}, pages: {} };
const errRepo = memRepo();
errRepo.getBill = async () => { throw new Error("db timeout"); };
attachBill = true;
const errRun = await C.runVoteActions({
  fetch: fakeFetch, repo: errRepo, memberMap, apiKey: "k", state: errState, now: () => errNow, log: () => {},
  maxRolls: 12, chambers: ["house"], floorCongress: 119,
});
ok(errRun.report.errors.some((e) => e.startsWith("house|119|2|340: db timeout")), "a retry that fails still reports to errors");
eq(errRun.report.noMeasureRetried, 1, "a failed resolving pass still counts as a retry");
eq(errState.ledger["house|119|2|340"].status, "incomplete", "a processing error on retry leaves the roll incomplete, not no_measure");

rmSync(dir, { recursive: true, force: true });
if (failures.length) {
  console.log(`\n✗ ${failures.length} failed, ${passed} passed`);
  for (const f of failures) console.log("  ✗ " + f);
  process.exit(1);
}
console.log(`\n✓ vote-actions no_measure retry: ${passed} checks passed`);
