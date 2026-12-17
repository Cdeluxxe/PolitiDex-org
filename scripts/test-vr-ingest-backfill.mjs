#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-vr-ingest-backfill.mjs — the older-roll-call backfill resumes cleanly
// ─────────────────────────────────────────────────────────────────────────────
// Runs the REAL backfill body (runBackfill in netlify/lib/vr-ingest-run.ts) around
// the REAL incremental ingest in backfill mode (runIncrementalIngest, bundled with
// the database stubbed) against a fixture Congress.gov feed listed in ARBITRARY
// order, with an in-memory vr-config store and a fake clock. Pins:
//   1. it starts from a known older roll call (a saved cursor), walks oldest first
//      by (session, roll), stops on its time budget, and the next run resumes —
//      every missing roll call loaded exactly once, none skipped
//   2. roll calls already stored with member votes are skipped without a fetch
//   3. the load is insert-only and never runs the curated seed
//   4. targets go in order (118 House → 118 Senate → 119 House); for the daily
//      cron's Congress it stops at the daily cursor, which it never modifies
//   5. progress (processed / remaining / position) is written to vr-config
//   6. the daily planner is unchanged; the insert path never updates a row
//
//   node scripts/test-vr-ingest-backfill.mjs   (no database, no network)

import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as esbuild from "esbuild";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const section = (t) => console.log(`\n── ${t}`);

const stubs = {
  name: "stubs",
  setup(b) {
    b.onResolve({ filter: /db\/index\.js$/ }, () => ({ path: "db", namespace: "stub" }));
    b.onResolve({ filter: /^@netlify\/blobs$/ }, () => ({ path: "blobs", namespace: "stub" }));
    b.onLoad({ filter: /.*/, namespace: "stub" }, (a) => ({
      contents: a.path === "db" ? "export const db = new Proxy({}, { get() { throw new Error('db used in test'); } });"
        : "export const getStore = () => { throw new Error('blobs used in test'); };",
      loader: "js",
    }));
  },
};
const dir = mkdtempSync(join(tmpdir(), "vr-backfill-test-"));
const build = async (entry, name) => {
  const out = join(dir, `${name}.mjs`);
  await esbuild.build({ entryPoints: [join(ROOT, entry)], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent", plugins: [stubs] });
  return import(pathToFileURL(out).href);
};
const VR = await build("netlify/lib/vr-ingest.ts", "vr");
const RUN = await build("netlify/lib/vr-ingest-run.ts", "run");
const CUR = await build("netlify/lib/vr-ingest-cursor.ts", "cur");

// ── fixtures ──────────────────────────────────────────────────────────────────
const API = "https://api.congress.gov/v3";
const mkRow = (congress, session, roll) => ({
  congress, sessionNumber: session, rollCallNumber: roll,
  startDate: `${congress === 118 ? 2023 + session - 1 : 2025 + session - 1}-04-${String(roll % 28 + 1).padStart(2, "0")}T14:00:00-05:00`,
  legislationType: "HR", legislationNumber: String(2000 + roll), result: "Passed",
  url: `${API}/house-vote/${congress}/${session}/${roll}`,
});
const shuffle = (pairs, c) => pairs.map(([s, r]) => mkRow(c, s, r));
// 118th: session 1 rolls 1..8, session 2 rolls 1..4 — listed out of order.
const feeds = {
  118: shuffle([[2, 3], [1, 7], [1, 2], [2, 1], [1, 5], [1, 8], [1, 1], [2, 4], [1, 4], [1, 6], [2, 2], [1, 3]], 118),
  // 119th: session 1 rolls 1..6, session 2 rolls 1..3.
  119: shuffle([[1, 4], [2, 3], [1, 1], [1, 6], [2, 1], [1, 2], [1, 5], [2, 2], [1, 3]], 119),
};
// Already in vr_rollcalls (with member votes): must be skipped, never re-fetched.
const stored = { "118:house": new Map([["1:6", 430]]), "119:house": new Map([["1:2", 431], ["1:5", 0]]) };

let calls = [];
const J = (b) => ({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(b)), headers: { get: () => "application/json" } });
const fakeFetch = (url) => {
  const u = String(url);
  calls.push(u);
  const list = u.match(/house-vote\/(\d+)\?.*offset=(\d+)/);
  if (list) {
    const f = feeds[list[1]] || [];
    const off = Number(list[2]);
    return Promise.resolve(J({ houseRollCallVotes: f.slice(off, off + 5), pagination: { count: f.length } }));
  }
  const m = u.match(/house-vote\/(\d+)\/(\d)\/(\d+)\/members/);
  if (m) {
    return Promise.resolve(J({ houseRollCallVoteMemberVotes: { voteQuestion: "On Passage", results: [
      { bioguideID: "A000055", voteCast: "Yea", voteParty: "R", voteState: "AL" },
      { bioguideID: "A000148", voteCast: "Nay", voteParty: "D", voteState: "MA" },
    ] } }));
  }
  return Promise.resolve({ ok: false, status: 404, json: async () => ({}) });
};
function memStore() {
  const m = new Map();
  return {
    m,
    async get(k) { return m.has(k) ? JSON.parse(JSON.stringify(m.get(k))) : null; },
    async setJSON(k, v) { m.set(k, JSON.parse(JSON.stringify(v))); },
  };
}

let clockMs = 0;
const now = () => clockMs;
let costMs = 0;
const loaded = [];      // "congress:chamber:session:roll" in load order
const ingestOpts = [];
const fakeIngest = async (votes, opts) => {
  ingestOpts.push({ insertOnly: opts.insertOnly, applyIssueSeed: opts.applyIssueSeed });
  const rep = { configured: true, fetched: votes.length, measuresUpserted: 0, rollcallsUpserted: 0, memberVotesUpserted: 0, membersUnmapped: 0,
    issuesSuggested: 0, issuesProposed: 0, issuesAutoApproved: 0, issuesQueuedForReview: 0, measuresProposed: [], proposalKeysRejected: [],
    actionsUpserted: 0, curatedTitlesResolved: 0, curatedMeasuresMatched: 0, curatedIssuesUpserted: 0, packsWritten: 0, skipped: 0, errors: [],
    rollsDone: [], rollsFailed: [], stoppedEarly: false, rollcallsInserted: 0, memberVotesInserted: 0 };
  for (const v of votes) {
    if (opts.deadline != null && opts.deadline - now() <= 2500) { rep.stoppedEarly = true; break; }
    clockMs += costMs;
    loaded.push(`${v.congress}:${v.chamber}:${v.session}:${v.rollNumber}`);
    rep.rollcallsInserted++;
    rep.memberVotesInserted += v.memberVotes.length;
    rep.rollsDone.push(`${v.session}:${v.rollNumber}`);
  }
  return rep;
};
const senateVotes = { 118: [], 119: [] };
const ingestFn = (opts) => VR.runIncrementalIngest(opts, {
  fetch: fakeFetch, apiKey: "k", rawStore: null, now, overlay: async (v) => v, ingest: fakeIngest,
  senate: async () => senateVotes[opts.congress] || [], fetchTimeoutMs: 50,
  existing: async (congress, chamber) => stored[`${congress}:${chamber}`] || new Map(),
});
const store = memStore();
const TARGETS = RUN.parseBackfillTargets("119:house,118:senate,118:house");
const quiet = { log: console.log, warn: console.warn };
const backfill = async (extra = {}) => {
  console.log = () => {}; console.warn = () => {};
  try {
    return await RUN.runBackfill({ store, ingest: ingestFn, hasKey: true, targets: TARGETS, limit: 40, budgetMs: 20000, trigger: "test", now, log: () => {}, ...extra });
  } finally { console.log = quiet.log; console.warn = quiet.warn; }
};
const bfCursor = (id) => store.m.get("backfill-state")?.chambers?.[id]?.cursor;

// The daily cron's state: it bootstrapped the 119th House at 2:1 and is moving forward.
const DAILY = { version: 1, chambers: { house: { congress: 119, cursor: { session: 2, roll: 1, voteDate: null }, retry: [], updatedAt: "2026-11-01T00:00:00Z" } } };
store.m.set("ingest-state", JSON.parse(JSON.stringify(DAILY)));

// ═════════════════════════════════════════════════════════════════════════════
section("targets parse into oldest-first order");
eq(TARGETS.map(RUN.targetId), ["118:house", "118:senate", "119:house"], "sorted by Congress, House before Senate");
eq(RUN.parseBackfillTargets("", new Date("2026-12-16T12:00:00Z")).map(RUN.targetId), ["118:house", "118:senate", "119:house", "119:senate"], "default targets");
// JANUARY HANDOFF: the Congress in session moves at noon Eastern on Jan. 3, 2027.
eq(RUN.currentCongress(new Date("2026-12-16T12:00:00Z")), 119, "Dec. 2026 is the 119th");
eq(RUN.currentCongress(new Date("2027-01-03T16:59:00Z")), 119, "Jan. 3, 2027 before noon Eastern is still the 119th");
eq(RUN.currentCongress(new Date("2027-01-03T17:00:00Z")), 120, "Jan. 3, 2027 at noon Eastern is the 120th");
eq(RUN.currentCongress(new Date("2028-06-01T00:00:00Z")), 120, "mid-2028 is the 120th");
eq(RUN.currentCongress(new Date("2029-01-04T00:00:00Z")), 121, "Jan. 4, 2029 is the 121st");
eq(RUN.ingestCongress("", new Date("2027-02-01T00:00:00Z")), 120, "no VR_INGEST_CONGRESS → the Congress in session");
eq(RUN.ingestCongress(undefined, new Date("2026-12-16T00:00:00Z")), 119, "…which is 119 today");
eq(RUN.ingestCongress("119", new Date("2027-02-01T00:00:00Z")), 119, "VR_INGEST_CONGRESS set → it wins");
eq(RUN.ingestCongress("bogus", new Date("2027-02-01T00:00:00Z")), 120, "a junk VR_INGEST_CONGRESS is ignored");
eq(RUN.parseBackfillTargets("", new Date("2027-01-04T00:00:00Z")).map(RUN.targetId), ["118:house", "118:senate", "119:house", "119:senate", "120:house", "120:senate"], "after Jan. 3, 2027 the default targets add the 120th");
{
  // No scheduled job pins the 119th any more.
  const { readFileSync } = await import("node:fs");
  for (const f of ["netlify/functions/vr-ingest-cron.mts", "netlify/functions/vr-mapping-catchup-cron.mts", "netlify/functions/vr-ingest.mts"]) {
    const src = readFileSync(new URL("../" + f, import.meta.url), "utf8");
    ok(!/VR_INGEST_CONGRESS \|\| 119/.test(src), `${f}: no fixed 119 default`);
  }
}
eq(RUN.parseBackfillTargets("bogus, 119:house ,119:house").map(RUN.targetId), ["119:house"], "junk dropped, duplicates collapsed");

// ═════════════════════════════════════════════════════════════════════════════
section("1. starts at a known older roll call, stops mid-way, resumes");
{
  // A known starting point: an operator (or an earlier pass) left the 118th House
  // cursor at session 1, roll 3 — everything up to it is already done.
  store.m.set("backfill-state", { version: 1, chambers: { "118:house": { congress: 118, cursor: { session: 1, roll: 3 }, retry: [] } }, progress: {} });

  // 6 s per roll call: a 20 s budget with the 2.5 s reserve fits 3.
  clockMs = 0; costMs = 6000; loaded.length = 0; calls = [];
  const s1 = await backfill();
  const first = [...loaded];
  eq(first, ["118:house:1:4", "118:house:1:5", "118:house:1:7"], "run 1: oldest first after the cursor, 1:6 (already stored) skipped");
  eq(calls.filter((u) => /\/1\/[1236]\/members/.test(u) && u.includes("/118/")).length, 0, "no fetch for rolls at/before the cursor or already stored");
  eq([bfCursor("118:house").session, bfCursor("118:house").roll], [1, 7], "cursor saved past exactly what was loaded");
  eq(s1.runs["118:house"].stoppedEarly, true, "the summary records the budget stop");
  eq(s1.processed, 3, "processed this run");
  eq(s1.remaining, 5, "remaining: 1:8 and 2:1–2:4");
  eq(s1.position, { target: "118:house", cursor: { session: 1, roll: 7 }, remaining: 5 }, "current position");
  eq(s1.done, false, "not done");
  ok(!s1.runs["118:senate"] && !s1.runs["119:house"], "later targets not started while 118 House has work left");

  clockMs = 0; costMs = 100; loaded.length = 0;
  const s2 = await backfill();
  const second = loaded.filter((r) => r.startsWith("118:house"));
  eq(second, ["118:house:1:8", "118:house:2:1", "118:house:2:2", "118:house:2:3", "118:house:2:4"], "run 2 resumes at the first roll call run 1 did not reach");
  const all = [...first, ...second];
  eq(all.length, new Set(all).size, "no roll call loaded twice across runs");
  eq(all.map((r) => r.split(":").slice(2).join(":")).sort(), ["1:4", "1:5", "1:7", "1:8", "2:1", "2:2", "2:3", "2:4"], "every missing roll call after the start loaded — none skipped");
  eq(s2.targets.find((t) => t.target === "118:house").complete, true, "118 House complete");
  eq(s2.targets.find((t) => t.target === "118:house").processedTotal, 8, "cumulative processed count");

  // 118 Senate had nothing → complete; then 119 House ran in the same pass.
  eq(s2.targets.find((t) => t.target === "118:senate").complete, true, "an empty target completes and the walk moves on");
  const s119 = loaded.filter((r) => r.startsWith("119:house"));
  eq(s119, ["119:house:1:1", "119:house:1:3", "119:house:1:4", "119:house:1:5", "119:house:1:6", "119:house:2:1"],
    "119 House: from the oldest, skips 1:2 (stored with votes), refills 1:5 (stored with none), stops at the daily cursor 2:1");
  ok(!loaded.includes("119:house:2:2") && !loaded.includes("119:house:2:3"), "nothing after the daily cursor — that is the daily cron's job");
  eq(store.m.get("ingest-state"), DAILY, "the daily cursor is never modified");
  eq(s2.done, true, "all targets done");
  eq(s2.position, null, "no position left");
  eq(s2.remaining, 0, "nothing remaining");
}

// ═════════════════════════════════════════════════════════════════════════════
section("2. a finished backfill is a no-op; reset restarts it");
{
  loaded.length = 0; calls = [];
  const s = await backfill();
  eq([loaded.length, calls.length, s.processed, s.done], [0, 0, 0, true], "nothing fetched, nothing loaded");
  clockMs = 0; costMs = 100;
  const r = await backfill({ reset: true, targets: RUN.parseBackfillTargets("118:house") });
  eq(loaded, ["118:house:1:1", "118:house:1:2", "118:house:1:3", "118:house:1:4", "118:house:1:5", "118:house:1:7", "118:house:1:8", "118:house:2:1", "118:house:2:2", "118:house:2:3", "118:house:2:4"],
    "reset with no cursor starts at the very oldest roll call (not the newest window)");
  eq(r.reset, true, "summary records the reset");
}

// ═════════════════════════════════════════════════════════════════════════════
section("3. insert-only, no curated seed");
ok(ingestOpts.length > 0 && ingestOpts.every((o) => o.insertOnly === true && o.applyIssueSeed === false), "every backfill load is insert-only with the seed off");

// ═════════════════════════════════════════════════════════════════════════════
section("4. summaries + safety");
{
  const latest = store.m.get("backfill-runs/latest");
  ok(latest && latest.kind === "backfill" && "processed" in latest && "remaining" in latest && "position" in latest, "latest summary written to vr-config");
  ok(Array.isArray(store.m.get("backfill-runs/history")) && store.m.get("backfill-runs/history").length >= 3, "history kept");
  ok(!store.m.has("ingest-runs/latest"), "the daily run summary is not touched");

  const good = JSON.stringify(store.m.get("backfill-state"));
  const flaky = { m: store.m, async get(k) { if (k === "backfill-state") throw new Error("blobs down"); return store.get(k); }, setJSON: store.setJSON };
  const s = await backfill({ store: flaky });
  eq(JSON.stringify(store.m.get("backfill-state")), good, "unreadable state → progress not overwritten");
  eq(s.stateSaved, false, "and the summary says so");

  const nk = await backfill({ hasKey: false, reset: true, store: memStore() });
  eq(nk.runs["118:house"], { skipped: "CONGRESS_GOV_API_KEY not set" }, "no key → House targets skipped, not marked complete");
  eq(nk.targets.find((t) => t.target === "118:house").complete, false, "still pending");
}

// ═════════════════════════════════════════════════════════════════════════════
section("5. daily planner unchanged; the insert path never updates");
{
  const items = [{ k: { session: 1, roll: 1 } }, { k: { session: 1, roll: 2 } }, { k: { session: 1, roll: 3 } }];
  eq(CUR.planBatch(items, (i) => i.k, null, { limit: 2 }).batch.map((i) => i.k.roll), [2, 3], "no cursor, default → newest window (daily bootstrap)");
  eq(CUR.planBatch(items, (i) => i.k, null, { limit: 2, fromOldest: true }).batch.map((i) => i.k.roll), [1, 2], "no cursor, fromOldest → oldest first");

  const SRC = readFileSync(join(ROOT, "netlify/lib/vr-ingest.ts"), "utf8");
  const fn = SRC.slice(SRC.indexOf("async function insertMissingVote"), SRC.indexOf("export async function existingRollcallCounts"));
  ok(fn.length > 200 && !/\.update\(|onConflictDoUpdate/.test(fn), "insertMissingVote has no UPDATE and no upsert");
  eq((fn.match(/onConflictDoNothing/g) || []).length, 2, "roll calls and member votes are ON CONFLICT DO NOTHING");
  const CRON = readFileSync(join(ROOT, "netlify/functions/vr-ingest-cron.mts"), "utf8");
  ok(!/backfill/i.test(CRON.slice(CRON.indexOf("export default"))), "the daily cron never passes backfill");
  const BF = readFileSync(join(ROOT, "netlify/functions/vr-ingest-backfill-cron.mts"), "utf8");
  ok(/process\.env\.VR_BACKFILL_ENABLED !== "1"/.test(BF), "the scheduled backfill is off unless VR_BACKFILL_ENABLED=1");
}

rmSync(dir, { recursive: true, force: true });
if (failures.length) {
  console.log(`\n✗ vr-ingest backfill: ${failures.length} failed, ${passed} passed`);
  for (const f of failures) console.log(`   ✗ ${f}`);
  process.exit(1);
}
console.log(`\n✓ vr-ingest backfill: ${passed} checks passed`);
