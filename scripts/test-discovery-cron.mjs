#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// test-discovery-cron.mjs — the SCHEDULED campaign-site discovery run
// (netlify/lib/campaign-site-discovery-cron.mjs + …-run.mjs) end to end, on
// the real roster, with in-memory Blobs stores and a fake network:
//
//   · a run with budget left sends searches and stops at the paced cap
//     (remaining / remaining scheduled runs, never above 100), or at what is
//     left of the month when that is less;
//   · an exhausted month logs "budget exhausted, skipping" and makes no
//     network call and no write;
//   · a new UTC month starts at 0, so the next run spends again;
//   · capped, stopped (Tavily 432) and time-limited runs never drop a page,
//     and deferred people are picked up by a later run;
//   · a successful search is never sent twice (shared search cache);
//   · the build fold only adds or refreshes, never removes;
//   · the trigger ticket is single-use; the schedule is every 6 hours.
//
//   node scripts/test-discovery-cron.mjs
// ═══════════════════════════════════════════════════════════════════════════
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import * as B from "../netlify/lib/discovery-search-budget.mjs";
import * as RUN from "../netlify/lib/campaign-site-discovery-run.mjs";
import * as C from "../netlify/lib/campaign-site-discovery-cron.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const COMMITTED = JSON.parse(fs.readFileSync(path.join(root, "db/raw-ingest-discovered-2026-11.json"), "utf8"));
const FTM = fs.readFileSync(path.join(root, "ftm-data.js"), "utf8");
let n = 0;
const t = async (name, f) => { await f(); n++; console.log(`  ✓ ${name}`); };
const ENV = { TAVILY_API_KEY: "test-key" }; // no FEC key: the FEC stage is skipped
const DEC = () => new Date("2026-12-15T06:00:00Z");

/** A fake network: Tavily answers with `tavily(status)`; everything else is a 404. */
function fakeNet({ tavilyStatus = 200 } = {}) {
  const calls = { tavily: 0, other: 0, queries: [] };
  const fetch = async (url, init = {}) => {
    if (String(url).startsWith("https://api.tavily.com/")) {
      calls.tavily++;
      calls.queries.push(JSON.parse(init.body).query);
      if (tavilyStatus !== 200) return { ok: false, status: tavilyStatus, json: async () => ({}) };
      return { ok: true, status: 200, json: async () => ({ results: [] }) };
    }
    calls.other++;
    return { ok: false, status: 404, url, headers: new Map(), arrayBuffer: async () => new ArrayBuffer(0), json: async () => ({}) };
  };
  return { fetch, calls };
}
const memCache = () => { const m = new Map(); return { m, get: async (k) => m.get(k) ?? null, set: async (k, v) => { m.set(k, v); } }; };
const tmpCache = () => fs.mkdtempSync(path.join(os.tmpdir(), "pdx-disc-cron-test-"));
async function scheduled({ budget, results, env = ENV, net = fakeNet(), cache = memCache(), now = DEC, batch = C.CRON_BATCH_ROWS, deadline, bundledDoc = COMMITTED, attemptedSeed = {} } = {}) {
  const lines = [];
  const out = await C.runScheduledDiscovery({ budgetStore: budget, resultsStore: results, searchCache: cache, env, bundledDoc, ftmSrc: FTM,
    log: (m) => lines.push(m), fetch: net.fetch, now, batch, cacheDir: tmpCache(), fecSpacingMs: 0, attemptedSeed, ...(deadline ? { deadline } : {}) });
  return { out, lines, net, cache };
}
const readResults = async (store) => (await store.getWithMetadata(RUN.RESULTS_KEY))?.data;

await t("schedule: every 6 hours; cap 100 a run", () => {
  assert.equal(C.CRON_SCHEDULE, "0 */6 * * *");
  assert.equal(C.CRON_MAX_SEARCHES, 100);
  const fn = fs.readFileSync(path.join(root, "netlify/functions/discover-campaign-sites-cron.mts"), "utf8");
  // Netlify only attaches a cron from a string literal in the config.
  assert.match(fn, /schedule: "0 \*\/6 \* \* \*"/);
  const bg = fs.readFileSync(path.join(root, "netlify/functions/discover-campaign-sites-run.mts"), "utf8");
  assert.match(bg, /background: true/);
  assert.doesNotMatch(bg, /\bschedule\s*:/);
});

await t("pickBatch skips a fresh attempted entry and retries one older than 90 days", () => {
  const rows = ["a", "b", "c", "d"].map((id) => ({ politician_id: id }));
  const mid = new Date("2026-12-15T06:00:00Z");
  const attempted = { a: "2026-11-18", b: "2026-09-01", c: true };
  const picked = C.pickBatch(attempted, 10, { now: mid })(rows).map((r) => r.politician_id);
  // a is 27 days old (skipped); b is 105 days old (retried); c is undated (skipped as before); d is untouched.
  assert.deepEqual(picked, ["b", "d"]);
  assert.equal(C.isFreshAttempt("2026-11-18", mid), true);
  assert.equal(C.isFreshAttempt("2026-11-18", new Date("2027-02-16T00:00:00Z")), false); // exactly 90 days
  assert.equal(C.isFreshAttempt("2026-11-18", new Date("2027-02-15T23:00:00Z")), true);
  assert.equal(C.isFreshAttempt(undefined, mid), false);
  assert.equal(C.isFreshAttempt("", mid), false);
  assert.equal(C.isFreshAttempt(true, mid), true);
  assert.equal(C.isFreshAttempt("not-a-date", mid), true); // unparseable: keep the skip
  assert.equal(C.ATTEMPTED_RETRY_AFTER_DAYS, 90);
});

await t("the Nov 18 seed loads and pickBatch skips those people until the window expires", () => {
  const seed = JSON.parse(fs.readFileSync(path.join(root, "db/discovery-attempted-nov18.json"), "utf8"));
  assert.equal(seed.run_on, "2026-11-18");
  const pids = Object.keys(seed.attempted);
  assert.equal(pids.length, 1890);
  assert.ok(pids.every((id) => /^[a-z0-9_]+$/.test(id)));
  assert.ok(Object.values(seed.attempted).every((d) => d === "2026-11-18"));
  assert.deepEqual(C.defaultAttemptedSeed(), seed.attempted);
  const mid = new Date("2026-12-15T06:00:00Z");
  const rows = [pids[0], pids[1], "someone_never_searched"].map((id) => ({ politician_id: id }));
  const merged = C.mergeAttempted(seed.attempted, {});
  assert.deepEqual(C.pickBatch(merged, 10, { now: mid })(rows).map((r) => r.politician_id), ["someone_never_searched"]);
  const expired = new Date("2027-02-16T00:00:00Z");
  assert.deepEqual(C.pickBatch(merged, 10, { now: expired })(rows).map((r) => r.politician_id), rows.map((r) => r.politician_id));
  // A later scheduled attempt wins over the seed and stays skipped.
  const live = C.mergeAttempted(seed.attempted, { [pids[0]]: "2027-02-01" });
  assert.deepEqual(C.pickBatch(live, 10, { now: expired })(rows).map((r) => r.politician_id), [pids[1], "someone_never_searched"]);
});

await t("budget left: searches are sent and the run stops at the paced cap", async () => {
  const budget = B.memoryBudgetStore(), results = B.memoryBudgetStore();
  await budget.setJSON(B.budgetKey("2026-12"), { used: 40 });
  const { out, lines, net } = await scheduled({ budget, results });
  // Dec 15 06:00 UTC, 2,960 left, 67 scheduled runs remain → floor(2960/67) = 44.
  assert.match(lines[0], /2960 of 3000 searches left this month \(2026-12, UTC; 40 used\) · TAVILY_API_KEY present: yes · proceeding: yes — this run may send up to 44/);
  assert.equal(lines.filter((l) => /searches left this month/.test(l)).length, 1, "one opening line");
  assert.equal(net.calls.tavily, 44);
  assert.equal((await B.readBudget(budget, { month: "2026-12", limit: 3000 })).used, 84);
  assert.match(out.run.searchStop, /per-run search cap reached \(44\)/);
  const doc = await readResults(results);
  assert.equal(Object.keys(doc.attempted).length, out.run.considered.size - out.run.notSearched.size, "finished people are marked checked");
  assert.ok(Object.keys(doc.attempted).length >= 44);
  assert.ok(out.run.notSearched.size > 0, "the rest are deferred, not marked");
  for (const pid of out.run.notSearched) assert.ok(!doc.attempted[pid]);
  assert.equal(doc.runs.length, 1);
});

await t("budget nearly used mid-month: the paced cap is 1, not the rest of the month", async () => {
  const budget = B.memoryBudgetStore(), results = B.memoryBudgetStore();
  await budget.setJSON(B.budgetKey("2026-12"), { used: 2993 });
  const { out, lines, net } = await scheduled({ budget, results });
  assert.match(lines[0], /7 of 3000 searches left .* proceeding: yes — this run may send up to 1 search/);
  assert.equal(net.calls.tavily, 1);
  assert.equal((await B.readBudget(budget, { month: "2026-12", limit: 3000 })).used, 2994);
  assert.match(out.run.searchStop, /per-run search cap reached \(1\)/);
});

await t("budget nearly used on the last tick: the run stops at what is left of the month", async () => {
  const budget = B.memoryBudgetStore(), results = B.memoryBudgetStore();
  await budget.setJSON(B.budgetKey("2026-12"), { used: 2993 });
  const { out, lines, net } = await scheduled({ budget, results, now: () => new Date("2026-12-31T18:00:00Z") });
  assert.match(lines[0], /7 of 3000 searches left .* proceeding: yes — this run may send up to 7 search/);
  assert.equal(net.calls.tavily, 7);
  assert.equal((await B.readBudget(budget, { month: "2026-12", limit: 3000 })).used, 3000);
  // The last tick's paced cap equals what's left, so the run stops on the
  // per-run cap after spending the month down to 0.
  assert.match(out.run.searchStop, /per-run search cap reached \(7\)/);
  assert.equal(out.run.budget.remaining, 0);
});

await t("budget exhausted: logs the skip, no network call, no write", async () => {
  const budget = B.memoryBudgetStore(), results = B.memoryBudgetStore();
  await budget.setJSON(B.budgetKey("2026-12"), { used: 3000 });
  let writes = 0;
  const spy = { getWithMetadata: (k, o) => budget.getWithMetadata(k, o), setJSON: (...x) => { writes++; return budget.setJSON(...x); } };
  const rspy = { getWithMetadata: (k, o) => { writes++; return results.getWithMetadata(k, o); }, setJSON: (...x) => { writes++; return results.setJSON(...x); } };
  const { out, lines, net } = await scheduled({ budget: spy, results: rspy });
  assert.match(lines[0], /0 of 3000 searches left .* proceeding: no — budget exhausted, skipping/);
  assert.equal(lines[1], "budget exhausted, skipping");
  assert.equal(out.skipped, "budget exhausted, skipping");
  assert.equal(net.calls.tavily + net.calls.other, 0);
  assert.equal(writes, 0);
  // The scheduler's own decision is the same: it never starts the background run.
  const check = await C.checkBudget(budget, { env: ENV, now: DEC() });
  assert.equal(check.proceed, false);
  assert.equal(check.exhausted, true);
});

await t("no key: logs 'key present: no' and does not run", async () => {
  const budget = B.memoryBudgetStore(), results = B.memoryBudgetStore();
  const { out, lines, net } = await scheduled({ budget, results, env: {} });
  assert.match(lines[0], /3000 of 3000 .* TAVILY_API_KEY present: no · proceeding: no/);
  assert.ok(out.skipped);
  assert.equal(net.calls.tavily + net.calls.other, 0);
});

await t("month rollover: December used up, the first January run spends again", async () => {
  const budget = B.memoryBudgetStore(), results = B.memoryBudgetStore();
  await budget.setJSON(B.budgetKey("2026-12"), { used: 3000 });
  const dec = await scheduled({ budget, results, now: () => new Date("2026-12-31T18:00:00Z") });
  assert.equal(dec.out.skipped, "budget exhausted, skipping");
  const jan = await scheduled({ budget, results, now: () => new Date("2027-01-01T00:00:00Z"), batch: 20 });
  assert.match(jan.lines[0], /3000 of 3000 searches left this month \(2027-01, UTC; 0 used\) .* proceeding: yes/);
  // 20 campaign-site searches (one per row), then the first-person queries
  // (official site, press releases, floor remarks) with what is left of the
  // run, at most RUN.FIRST_PERSON_SEARCHES_PER_RUN.
  const fpQ = (q) => / official (?:.* )?website\b|press release statement|floor remarks speech transcript/.test(q);
  assert.equal(jan.net.calls.queries.filter((q) => !fpQ(q)).length, 20);
  const fpSent = jan.net.calls.queries.filter(fpQ).length;
  assert.ok(fpSent > 0 && fpSent <= RUN.FIRST_PERSON_SEARCHES_PER_RUN, "first-person queries are sent too, inside their per-run share");
  assert.equal(jan.net.calls.tavily, 20 + fpSent);
  assert.equal((await B.readBudget(budget, { month: "2027-01", limit: 3000 })).used, 20 + fpSent, "every first-person query is counted against the same monthly budget");
  assert.equal((await B.readBudget(budget, { month: "2026-12", limit: 3000 })).used, 3000, "December's record is kept");
});

await t("TAVILY_MONTHLY_BUDGET overrides the limit for the scheduled run", async () => {
  const budget = B.memoryBudgetStore(), results = B.memoryBudgetStore();
  await budget.setJSON(B.budgetKey("2026-12"), { used: 495 });
  // Last tick of the month: the run may spend the remaining 5 of the 500 cap.
  const { lines, net } = await scheduled({ budget, results, env: { ...ENV, TAVILY_MONTHLY_BUDGET: "500" }, now: () => new Date("2026-12-31T18:00:00Z") });
  assert.match(lines[0], /5 of 500 searches left/);
  assert.equal(net.calls.tavily, 5);
});

await t("later runs pick up deferred people; a successful search is never sent twice", async () => {
  const budget = B.memoryBudgetStore(), results = B.memoryBudgetStore(), cache = memCache();
  const a = await scheduled({ budget, results, cache, batch: 30, env: { ...ENV, TAVILY_MONTHLY_BUDGET: "10" }, now: () => new Date("2026-12-31T18:00:00Z") });
  assert.equal(a.net.calls.tavily, 10);
  const firstQueries = new Set(a.net.calls.queries);
  // A new month, and the results document says those 10 were checked: the next
  // run goes on to the next people, never repeating a query.
  const b = await scheduled({ budget, results, cache, batch: 30, now: () => new Date("2027-01-02T00:00:00Z") });
  assert.ok(b.net.calls.tavily >= 25, "the next batch is searched");
  assert.equal(b.net.calls.tavily, b.out.run.stats.searches);
  for (const q of b.net.calls.queries) assert.ok(!firstQueries.has(q), `re-sent ${q}`);
  // Even if the checked list were lost, the cache answers: no paid call.
  await results.setJSON(RUN.RESULTS_KEY, RUN.emptyResults());
  const c = await scheduled({ budget, results, cache, batch: 30, now: () => new Date("2027-01-02T06:00:00Z") });
  // Campaign-site searches all come from the cache; a call is only ever a
  // first-person query no earlier run sent (runs a and b hit their caps first).
  const sentBefore = new Set([...a.net.calls.queries, ...b.net.calls.queries]);
  const fpQ = (q) => / official (?:.* )?website\b|press release statement|floor remarks speech transcript/.test(q);
  for (const q of c.net.calls.queries) { assert.ok(fpQ(q), `campaign-site search re-sent: ${q}`); assert.ok(!sentBefore.has(q), `re-sent ${q}`); }
  assert.ok(c.out.run.stats.searches_cached >= 25);
});

await t("Tavily 432 stops the run after one call; nobody is marked and nothing is dropped", async () => {
  const budget = B.memoryBudgetStore(), results = B.memoryBudgetStore();
  const before = { ...RUN.emptyResults(), politicians: { someone_found_earlier: { name: "X", urls: [{ url: "https://example.org/" }], discovered_on: "2026-12-01" } } };
  await results.setJSON(RUN.RESULTS_KEY, before);
  const { out, net } = await scheduled({ budget, results, net: fakeNet({ tavilyStatus: 432 }) });
  assert.ok(net.calls.tavily >= 1 && net.calls.tavily <= 6, "at most the in-flight workers' first calls");
  assert.match(out.run.searchStop, /Tavily stopped the run: HTTP 432/);
  const doc = await readResults(results);
  for (const pid of out.run.notSearched) assert.ok(!doc.attempted[pid], `${pid} marked though never searched`);
  assert.equal(Object.keys(doc.attempted).length, out.run.considered.size - out.run.notSearched.size, "only rows that needed no search (e.g. shared names) are marked");
  assert.deepEqual(doc.politicians, before.politicians);
});

await t("a capped run never drops a page (re-checking people who have one)", async () => {
  const budget = B.memoryBudgetStore(), results = B.memoryBudgetStore();
  await budget.setJSON(B.budgetKey("2026-12"), { used: 2998 });
  const { out } = await scheduled({ budget, results, env: { ...ENV, [C.INCLUDE_WITH_PAGES_ENV]: "1" }, batch: 400 });
  const withPages = out.run.rows.filter((r) => RUN.hasDiscoveredPage(COMMITTED, r.politician_id));
  assert.ok(withPages.length > 0, "the flag brings people with pages back in");
  const doc = await readResults(results);
  const folded = RUN.foldResults(COMMITTED, doc).doc;
  for (const [pid, p] of Object.entries(COMMITTED.politicians)) if (p.urls.length) assert.ok(folded.politicians[pid]?.urls.length, `${pid} lost its page`);
  assert.equal(Object.keys(folded.politicians).length, Object.keys(COMMITTED.politicians).length);
});

await t("past the time limit no new row starts, and unfinished rows stay unchecked", async () => {
  const budget = B.memoryBudgetStore(), results = B.memoryBudgetStore();
  const { out, net } = await scheduled({ budget, results, deadline: Date.now() - 1 });
  assert.equal(net.calls.tavily, 0);
  assert.equal(out.run.considered.size, out.run.stats.skipped_homonym, "only rows needing no work count as done");
  assert.equal(Object.keys((await readResults(results)).attempted).length, out.run.stats.skipped_homonym);
  assert.equal(out.run.incomplete.size, out.run.rows.length - out.run.stats.skipped_homonym);
});

await t("fold: scheduled finds fill page-less people and never remove a committed page", () => {
  const committed = { run_on: "2026-11-18", politicians: { a: { urls: [{ url: "https://a.example/" }] }, b: { urls: [] } } };
  const results = { politicians: {
    b: { urls: [{ url: "https://b.example/" }], discovered_on: "2026-12-02" },
    c: { urls: [{ url: "https://c.example/" }], discovered_on: "2026-12-02" },
    a: { urls: [{ url: "https://a-old.example/" }], discovered_on: "2026-11-01" },
  } };
  const f = RUN.foldResults(committed, results);
  assert.equal(f.added, 2);
  assert.equal(f.replaced, 0);
  assert.equal(f.doc.politicians.a.urls[0].url, "https://a.example/", "an older scheduled entry never replaces a newer committed one");
  assert.equal(f.doc.politicians.c.urls[0].url, "https://c.example/");
  const none = RUN.foldResults(committed, null);
  assert.deepEqual(none.doc.politicians, committed.politicians);
});

await t("merge: a deferred row keeps its entry; a checked row is replaced", () => {
  const prev = { x: { urls: [1] }, y: { urls: [2] }, z: { urls: [3] } };
  const run = { considered: new Set(["x", "y"]), notSearched: new Set(["x"]), politicians: {} };
  assert.deepEqual(Object.keys(RUN.mergePoliticians(prev, run)), ["x", "z"]);
  const r = RUN.applyRunToResults({ ...RUN.emptyResults(), politicians: prev }, { ...run, runInfo: {} }, { today: "2026-12-01" });
  assert.deepEqual(Object.keys(r.politicians), ["x", "z"]);
  assert.deepEqual(Object.keys(r.attempted), ["y"]);
});

await t("the trigger ticket is single-use and expires", async () => {
  const store = B.memoryBudgetStore();
  const id = await C.issueTicket(store);
  assert.equal(await C.redeemTicket(store, id), true);
  assert.equal(await C.redeemTicket(store, id), false);
  assert.equal(await C.redeemTicket(store, "not-a-ticket"), false);
  const old = await C.issueTicket(store, Date.now() - C.TICKET_TTL_MS - 1);
  assert.equal(await C.redeemTicket(store, old), false);
});

await t("the zip reader extracts the Open States layout without `unzip`", async () => {
  const zlib = await import("node:zlib");
  const files = [["people-main/data/ut/legislature/Jane-Doe.yml", "name: Jane Doe\n"], ["people-main/data/ut/retired/x.yml", "no"], ["people-main/data/ut/executive/Gov.yml", "name: Gov\n"]];
  const parts = [], central = [];
  let off = 0;
  for (const [name, text] of files) {
    const data = zlib.deflateRawSync(Buffer.from(text)), nb = Buffer.from(name);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(text.length, 22); lh.writeUInt16LE(nb.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(8, 10); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(text.length, 24); ch.writeUInt16LE(nb.length, 28); ch.writeUInt32LE(off, 42);
    parts.push(lh, nb, data); central.push(ch, nb); off += 30 + nb.length + data.length;
  }
  const cd = Buffer.concat(central), eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(files.length, 8); eocd.writeUInt16LE(files.length, 10); eocd.writeUInt32LE(cd.length, 12); eocd.writeUInt32LE(off, 16);
  const dir = tmpCache(), zip = path.join(dir, "p.zip");
  fs.writeFileSync(zip, Buffer.concat([...parts, cd, eocd]));
  const PATH = process.env.PATH;
  process.env.PATH = "/nonexistent";
  try { assert.equal(RUN.unpackOpenStates(zip, dir), "js"); } finally { process.env.PATH = PATH; }
  assert.equal(fs.readFileSync(path.join(dir, "people-main/data/ut/legislature/Jane-Doe.yml"), "utf8"), "name: Jane Doe\n");
  assert.ok(fs.existsSync(path.join(dir, "people-main/data/ut/executive/Gov.yml")));
  assert.ok(!fs.existsSync(path.join(dir, "people-main/data/ut/retired")));
});

console.log(`test-discovery-cron: ${n} passed`);
