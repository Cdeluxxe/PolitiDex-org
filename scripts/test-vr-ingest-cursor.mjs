#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-vr-ingest-cursor.mjs — the scheduled ingest keeps up instead of stalling
// ─────────────────────────────────────────────────────────────────────────────
// The cron used to re-read the same arbitrary 40 roll calls every day. This runs
// the REAL cron body (netlify/lib/vr-ingest-run.ts) around the REAL incremental
// ingest (runIncrementalIngest in netlify/lib/vr-ingest.ts, bundled with the
// database stubbed) against a fixture Congress.gov feed in ARBITRARY order, with
// an in-memory Blobs store and a fake clock. Pins:
//   1. first run bootstraps on the NEWEST roll calls (not the API's order)
//   2. a run that hits its time budget stops cleanly and saves its cursor
//   3. the second run continues exactly where the first stopped — no roll call
//      re-read, none skipped — and a third run with nothing new does nothing
//   4. new votes posted later are picked up; a roll call whose member positions
//      were late is retried, then dropped from the retry list once complete
//   5. a partial vote list never advances the cursor; a hung request times out
//   6. a run summary is persisted (latest + history)
//   7. pure helpers: change-only measure / identity patches (updatedAt only on a
//      real change), batched member-vote rows de-duplicated per politician
//
//   node scripts/test-vr-ingest-cursor.mjs   (no database, no network)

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
const dir = mkdtempSync(join(tmpdir(), "vr-cursor-test-"));
const build = async (entry, name) => {
  const out = join(dir, `${name}.mjs`);
  await esbuild.build({ entryPoints: [join(ROOT, entry)], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent", plugins: [stubs] });
  return import(pathToFileURL(out).href);
};
const VR = await build("netlify/lib/vr-ingest.ts", "vr");
const RUN = await build("netlify/lib/vr-ingest-run.ts", "run");
const CUR = await build("netlify/lib/vr-ingest-cursor.ts", "cur");

// ── fixture feed: 12 House roll calls across two sessions, listed out of order ─
const API = "https://api.congress.gov/v3";
const mkRow = (session, roll) => ({
  congress: 119, sessionNumber: session, rollCallNumber: roll,
  startDate: `${session === 1 ? "2025" : "2026"}-03-${String(roll % 28 + 1).padStart(2, "0")}T14:00:00-05:00`,
  legislationType: "HR", legislationNumber: String(1000 + roll), result: "Passed",
  url: `${API}/house-vote/119/${session}/${roll}`,
});
let feed = [[1, 50], [2, 3], [1, 48], [2, 1], [1, 49], [2, 4], [1, 47], [2, 2], [1, 51], [2, 5], [1, 46], [1, 52]].map(([s, r]) => mkRow(s, r));
const lateMembers = new Set(); // rolls whose /members are not posted yet
let hang = null;               // a URL substring that never answers
let failList = false;
let calls = [];
const J = (b) => ({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(b)), headers: { get: () => "application/json" } });
const fakeFetch = (url, init = {}) => {
  const u = String(url);
  calls.push(u);
  if (hang && u.includes(hang)) {
    return new Promise((_, rej) => init.signal?.addEventListener("abort", () => rej(Object.assign(new Error("aborted"), { name: "TimeoutError" }))));
  }
  const list = u.match(/house-vote\/119\?.*offset=(\d+)/);
  if (list) {
    if (failList) return Promise.resolve({ ok: false, status: 503, json: async () => ({}) });
    const off = Number(list[1]);
    // Page size 5 here (the API's is 250) so paging is exercised.
    return Promise.resolve(J({ houseRollCallVotes: feed.slice(off, off + 5), pagination: { count: feed.length } }));
  }
  const m = u.match(/house-vote\/119\/(\d)\/(\d+)\/members/);
  if (m) {
    const roll = `${m[1]}:${m[2]}`;
    const results = lateMembers.has(roll) ? [] : [
      { bioguideID: "A000055", voteCast: "Yea", voteParty: "R", voteState: "AL" },
      { bioguideID: "A000148", voteCast: "Nay", voteParty: "D", voteState: "MA" },
    ];
    return Promise.resolve(J({ houseRollCallVoteMemberVotes: { voteQuestion: "On Passage", results } }));
  }
  return Promise.resolve({ ok: false, status: 404, json: async () => ({}) });
};
// LIST_PAGE is 250 in the module; the fake returns 5 per page and reports the
// true count, so listAllRollcalls must page by rows seen, not by its own limit.

function memStore() {
  const m = new Map();
  return {
    m,
    async get(k) { return m.has(k) ? JSON.parse(JSON.stringify(m.get(k))) : null; },
    async setJSON(k, v) { m.set(k, JSON.parse(JSON.stringify(v))); },
  };
}

// A clock the fake ingest advances: each roll call loaded costs `costMs`.
let clockMs = 0;
const now = () => clockMs;
let costMs = 0;
const loadedRolls = [];
const fakeIngest = async (votes, opts) => {
  const rep = { configured: true, fetched: votes.length, measuresUpserted: 0, rollcallsUpserted: 0, memberVotesUpserted: 0, membersUnmapped: 0,
    issuesSuggested: 0, issuesProposed: 0, issuesAutoApproved: 0, issuesQueuedForReview: 0, measuresProposed: [], proposalKeysRejected: [],
    actionsUpserted: 0, curatedTitlesResolved: 0, curatedMeasuresMatched: 0, curatedIssuesUpserted: 0, packsWritten: 0, skipped: 0, errors: [],
    rollsDone: [], rollsFailed: [], stoppedEarly: false, seedApplied: opts.applyIssueSeed };
  for (const v of votes) {
    if (opts.deadline != null && opts.deadline - now() <= 2500) { rep.stoppedEarly = true; break; }
    clockMs += costMs;
    loadedRolls.push(`${v.session}:${v.rollNumber}`);
    rep.rollcallsUpserted++;
    rep.rollsDone.push(`${v.session}:${v.rollNumber}`);
  }
  return rep;
};
const seedFlags = [];
const ingestFn = (opts) => {
  seedFlags.push(`${opts.chamber}:${opts.applyIssueSeed}`);
  return VR.runIncrementalIngest(opts, {
    fetch: fakeFetch, apiKey: "k", rawStore: null, now, overlay: async (v) => v,
    ingest: fakeIngest, senate: async () => [], fetchTimeoutMs: 50,
  });
};
const store = memStore();
const quiet = { log: console.log, warn: console.warn };
const silence = () => { console.log = () => {}; console.warn = () => {}; };
const restore = () => { console.log = quiet.log; console.warn = quiet.warn; };
const cron = async (extra = {}) => {
  silence();
  try {
    return await RUN.runCron({ store, ingest: ingestFn, reconcile: async () => ({ ok: true }), hasKey: true, congress: 119, limit: 4, budgetMs: 20000, now, log: () => {}, ...extra });
  } finally { restore(); }
};
const cursorOf = () => store.m.get("ingest-state")?.chambers?.house?.cursor;

// ═════════════════════════════════════════════════════════════════════════════
section("1. first run bootstraps on the newest roll calls");
{
  clockMs = 0; costMs = 100; loadedRolls.length = 0; calls = [];
  const s = await cron();
  eq(loadedRolls, ["2:2", "2:3", "2:4", "2:5"], "the newest 4 by (session, roll), oldest first — not the API's arbitrary order");
  eq([cursorOf().session, cursorOf().roll], [2, 5], "cursor saved at the newest handled roll call");
  eq(s.chambers.house.mode, "bootstrap", "summary says bootstrap");
  eq(s.chambers.house.caughtUp, true, "and that the house is caught up");
  eq(calls.filter((u) => u.includes("/members")).length, 4, "member positions fetched only for the batch");
  ok(calls.filter((u) => /house-vote\/119\?/.test(u)).length >= 3, "the whole (paged) list was read");
  eq(seedFlags.splice(0), ["house:true", "senate:false"], "the global curated seed is applied once per run");
}

// ═════════════════════════════════════════════════════════════════════════════
section("2–3. a budget stop saves progress; the next run continues from it");
{
  // Seven new roll calls post: 2:6 … 2:12, listed shuffled.
  feed = [...feed, ...[9, 6, 12, 7, 11, 8, 10].map((r) => mkRow(2, r))];
  clockMs = 0; costMs = 6000; loadedRolls.length = 0;
  // limit 10 > backlog; budget 20 s minus the Senate's 3 s and a 2.5 s reserve
  // leaves room for 3 roll calls at 6 s each.
  const s1 = await cron({ limit: 10 });
  const first = [...loadedRolls];
  eq(first, ["2:6", "2:7", "2:8"], "run 1 handles the oldest new roll calls first, then stops on its budget");
  eq(s1.chambers.house.stoppedEarly, true, "summary records the clean stop");
  eq([cursorOf().session, cursorOf().roll], [2, 8], "cursor moved past exactly what was handled");
  eq(s1.chambers.house.caughtUp, false, "not caught up yet");

  clockMs = 0; costMs = 100; loadedRolls.length = 0;
  const s2 = await cron({ limit: 10 });
  eq(loadedRolls, ["2:9", "2:10", "2:11", "2:12"], "run 2 resumes at the first roll call run 1 did not reach");
  eq([...first, ...loadedRolls].length, new Set([...first, ...loadedRolls]).size, "no roll call loaded twice across the two runs");
  eq([cursorOf().session, cursorOf().roll], [2, 12], "cursor at the newest roll call");
  eq([s2.chambers.house.cursorBefore, s2.chambers.house.cursorAfter], [{ session: 2, roll: 8 }, { session: 2, roll: 12 }], "summary shows cursor before → after");
  eq(s2.chambers.house.caughtUp, true, "caught up");

  loadedRolls.length = 0; calls = [];
  const s3 = await cron({ limit: 10 });
  eq(loadedRolls, [], "run 3 with nothing new re-reads nothing");
  eq(calls.filter((u) => u.includes("/members")).length, 0, "and makes no member fetches");
  eq(s3.chambers.house.batchSize, 0, "empty batch");
}

// ═════════════════════════════════════════════════════════════════════════════
section("2b. a backlog larger than the limit drains across runs");
{
  feed = [...feed, ...[13, 14, 15, 16, 17].map((r) => mkRow(2, r))];
  clockMs = 0; costMs = 100; loadedRolls.length = 0;
  const a = await cron({ limit: 2 });
  eq(loadedRolls.splice(0), ["2:13", "2:14"], "limit 2: first two");
  eq(a.chambers.house.backlog, 3, "backlog reported");
  await cron({ limit: 2 });
  eq(loadedRolls.splice(0), ["2:15", "2:16"], "next two");
  await cron({ limit: 2 });
  eq(loadedRolls.splice(0), ["2:17"], "last one");
}

// ═════════════════════════════════════════════════════════════════════════════
section("4. late member positions are retried, then cleared");
{
  feed = [...feed, mkRow(2, 18), mkRow(2, 19)];
  lateMembers.add("2:18");
  clockMs = 0; loadedRolls.length = 0;
  const a = await cron({ limit: 10 });
  eq(loadedRolls.splice(0), ["2:18", "2:19"], "both recorded");
  eq([cursorOf().roll], [19], "cursor still advances past the late one");
  eq(store.m.get("ingest-state").chambers.house.retry.map((r) => `${r.session}:${r.roll}:${r.attempts}`), ["2:18:1"], "the late roll call is queued for retry");
  eq(a.chambers.house.membersMissing, 1, "summary counts it");

  lateMembers.delete("2:18");
  feed = [...feed, mkRow(2, 20)];
  await cron({ limit: 10 });
  eq(loadedRolls.splice(0), ["2:18", "2:20"], "next run retries it first, then takes the new one");
  eq(store.m.get("ingest-state").chambers.house.retry, [], "retry list cleared once positions arrived");

  // A roll call that never gets positions is dropped after MAX_RETRY_ATTEMPTS.
  feed = [...feed, mkRow(2, 21)];
  lateMembers.add("2:21");
  for (let i = 0; i < CUR.MAX_RETRY_ATTEMPTS + 1; i++) await cron({ limit: 10 });
  eq(store.m.get("ingest-state").chambers.house.retry, [], `given up after ${CUR.MAX_RETRY_ATTEMPTS} attempts`);
  eq(loadedRolls.filter((r) => r === "2:21").length, CUR.MAX_RETRY_ATTEMPTS, "and attempted exactly that many times");
  loadedRolls.length = 0;
  lateMembers.clear();
}

// ═════════════════════════════════════════════════════════════════════════════
section("5. a partial list keeps the cursor; a hung request times out");
{
  const before = JSON.stringify(cursorOf());
  feed = [...feed, mkRow(2, 22)];
  failList = true;
  const s = await cron({ limit: 10 });
  failList = false;
  eq(JSON.stringify(cursorOf()), before, "list failure: cursor untouched");
  ok(s.chambers.house.errors.some((e) => /cursor kept/.test(e)), "the summary says why");
  eq(loadedRolls, [], "nothing loaded from a partial list");

  hang = "/2/22/members";
  const t0 = Date.now();
  const h = await cron({ limit: 10 });
  hang = null;
  ok(Date.now() - t0 < 5000, "a hung members request is abandoned by its timeout");
  eq(loadedRolls.splice(0), ["2:22"], "the roll call is still recorded (positions degrade to none)");
  eq(h.chambers.house.membersMissing, 1, "and queued for a positions retry");
  await cron({ limit: 10 });
  eq(loadedRolls.splice(0), ["2:22"], "next run retries it");
  eq(store.m.get("ingest-state").chambers.house.retry, [], "and clears it");

  hang = "house-vote/119?";
  const l = await cron({ limit: 10 });
  hang = null;
  ok(l.chambers.house.errors.some((e) => /timed out/.test(e) && /cursor kept/.test(e)), "a hung list request times out and keeps the cursor");
}

// ═════════════════════════════════════════════════════════════════════════════
section("6. run summary persisted");
{
  const latest = store.m.get("ingest-runs/latest");
  ok(latest && latest.ranAt && latest.chambers.house && "cursorAfter" in latest.chambers.house, "latest summary carries the per-chamber cursor");
  eq(latest.stateSaved, true, "and says the cursor was saved");
  const hist = store.m.get("ingest-runs/history");
  ok(Array.isArray(hist) && hist.length > 5 && hist.length <= CUR.RUN_HISTORY_MAX, `history kept and capped (${hist.length})`);
  eq(hist[0].ranAt, latest.ranAt, "newest first");

  // An unreadable store must not let a bootstrap overwrite a good cursor.
  const good = JSON.stringify(store.m.get("ingest-state"));
  const flaky = { m: store.m, async get(k) { if (k === "ingest-state") throw new Error("blobs down"); return store.get(k); }, setJSON: store.setJSON };
  silence();
  const s = await RUN.runCron({ store: flaky, ingest: ingestFn, reconcile: async () => ({}), hasKey: true, congress: 119, limit: 4, budgetMs: 20000, now, log: () => {} });
  restore();
  eq(JSON.stringify(store.m.get("ingest-state")), good, "unreadable state → cursor not overwritten");
  eq(s.stateSaved, false, "summary says the cursor was not saved");
  loadedRolls.length = 0;

  // No key: ingest skipped, reconcile still runs, summary still written.
  const s2 = await RUN.runCron({ store, ingest: async () => { throw new Error("should not run"); }, reconcile: async () => ({ reconciled: 1 }), hasKey: false, congress: 119, limit: 4, budgetMs: 20000, now, log: () => {} });
  eq([s2.configured, s2.reconcile.reconciled, Object.keys(s2.chambers).length], [false, 1, 0], "no key → reconcile only");
}

// ═════════════════════════════════════════════════════════════════════════════
section("7. pure helpers: change-only patches + batched member rows");
{
  const ex = { title: "Secure Our Border Act", sourceUrl: "https://x/1", sourceLabel: "Congress.gov" };
  eq(VR.measureUpdatePatch(ex, { title: "H.R. 5000", number: "H.R. 5000", sourceUrl: "https://x/1", sourceLabel: "Congress.gov" }), null, "same measure re-read (provisional title) → no write, updatedAt untouched");
  eq(VR.measureUpdatePatch(ex, { title: "Secure Our Border Act", number: "H.R. 5000", sourceUrl: "https://x/1" }), null, "identical values → no write");
  const p = VR.measureUpdatePatch(ex, { title: "Secure Our Border Act", number: "H.R. 5000", sourceUrl: "https://x/2" });
  ok(p && p.sourceUrl === "https://x/2" && p.updatedAt instanceof Date && !("title" in p), "a real change → patch with updatedAt");
  const p2 = VR.measureUpdatePatch({ title: "Roll call 5", sourceUrl: "https://x/1", sourceLabel: "Congress.gov" }, { title: "Real Title", number: null, sourceUrl: "https://x/1" });
  eq(p2 && p2.title, "Real Title", "a real title replaces a provisional one");

  const row = { title: "Secure Our Border Act", summary: "s", introducedAt: new Date(0), externalIds: { identitySource: "GPO", policyArea: "Immigration" } };
  eq(VR.identityPatch(row, { title: "Secure Our Border Act", summary: "s", introducedAt: "2025-01-01" }, "H.R. 5000", { identitySource: "GPO", policyArea: "X" }), null, "identity already applied → no write (existing provenance wins, nothing new)");
  const ip = VR.identityPatch({ ...row, title: "H.R. 5000" }, { title: "Secure Our Border Act" }, "H.R. 5000", { identitySource: "GPO" });
  ok(ip && ip.title === "Secure Our Border Act" && ip.updatedAt instanceof Date && !ip.externalIds, "provisional title → patch with title + updatedAt only");
  const ip2 = VR.identityPatch(row, { title: "Secure Our Border Act" }, "H.R. 5000", { laws: ["P.L. 1"] });
  ok(ip2 && ip2.externalIds.laws && ip2.externalIds.policyArea === "Immigration", "a new provenance key merges without clobbering");

  const mvs = [
    { bioguideId: "A1", position: "yea" }, { bioguideId: "Z9", position: "nay" },
    { bioguideId: "B2", position: "nay" }, { bioguideId: "A1x", position: "nay" }, { bioguideId: null, position: "yea" },
  ];
  const flags = new Map(mvs.map((m) => [m, null]));
  const { rows, unmapped } = VR.memberVoteRows(7, mvs, { A1: "alice", B2: "bob", A1x: "alice" }, flags);
  eq(rows.map((r) => `${r.politicianId}:${r.position}`), ["bob:nay", "alice:nay"], "one row per politician; the last listing wins");
  eq(unmapped, 2, "unmapped members counted, never guessed");
  ok(rows.every((r) => r.rollcallId === 7), "rows carry the roll call");

  const SRC = readFileSync(join(ROOT, "netlify/lib/vr-ingest.ts"), "utf8");
  const fn = SRC.slice(SRC.indexOf("export async function ingestVotes"), SRC.indexOf("export async function runIngest"));
  ok(/\.values\(chunk\)/.test(fn) && !/for \(const mv of v\.memberVotes\)/.test(fn), "member votes are inserted in batches, not one query per member");
  ok(/setWhere: sql`\$\{vrMemberVotes\.position\} IS DISTINCT FROM excluded\.position/.test(fn), "unchanged member votes are not rewritten");
  ok(/updatedAt: sql`CASE WHEN \$\{vrRollcalls\.result\} IS DISTINCT FROM excluded\.result/.test(fn), "roll call updated_at moves only on a real change");
  ok(!/updatedAt: new Date\(\)/.test(SRC.slice(SRC.indexOf("async function upsertMeasure"), SRC.indexOf("// ── Curated measure identity"))), "upsertMeasure never stamps updatedAt unconditionally");
  const CRON = readFileSync(join(ROOT, "netlify/functions/vr-ingest-cron.mts"), "utf8");
  ok(/runIncrementalIngest/.test(CRON) && !/runIngest\(\{ congress, chamber, limit \}\)/.test(CRON), "the cron runs the cursor-driven ingest, not the fixed slice");
}

rmSync(dir, { recursive: true, force: true });
if (failures.length) {
  console.log(`\n✗ vr-ingest cursor: ${failures.length} failed, ${passed} passed`);
  for (const f of failures) console.log(`   ✗ ${f}`);
  process.exit(1);
}
console.log(`\n✓ vr-ingest cursor: ${passed} checks passed`);
