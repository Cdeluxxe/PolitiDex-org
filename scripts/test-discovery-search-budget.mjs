#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// test-discovery-search-budget.mjs — the discovery job's hard search budget
// (netlify/lib/discovery-search-budget.mjs) and how the job uses it.
//
//   · 3,000 a calendar month by default, one counter per UTC month, so a new
//     month starts at 0; the TAVILY_MONTHLY_BUDGET override (1–10,000) and the
//     per-run cap (default 100). Scheduled runs also pace that cap as
//     remaining budget / remaining 6-hour ticks this UTC month.
//   · reserve() counts BEFORE a request, never passes the month's limit or the
//     run cap, even with concurrent callers or two runs at once, and stays
//     false once it has said no.
//   · An exhausted month, or a store that cannot be read, opens with
//     searching stopped and never writes.
//   · The job: no unbounded default, a search goes through reserve(), is sent
//     once, considers only page-less rows unless --include-with-pages, and
//     writes merged, through a rename.
//
//   node scripts/test-discovery-search-budget.mjs
// ═══════════════════════════════════════════════════════════════════════════
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import * as B from "../netlify/lib/discovery-search-budget.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const t = async (name, f) => { await f(); n++; console.log(`  ✓ ${name}`); };

await t("defaults: 3,000 a month (TAVILY_MONTHLY_BUDGET 1–10,000 overrides), 100 a run", () => {
  assert.equal(B.DEFAULT_MONTHLY_SEARCH_BUDGET, 3000);
  assert.equal(B.monthlyLimit({}), 3000);
  assert.equal(B.monthlyLimit({ TAVILY_MONTHLY_BUDGET: "2500" }), 2500);
  assert.equal(B.monthlyLimit({ TAVILY_MONTHLY_BUDGET: " 1 " }), 1);
  assert.equal(B.monthlyLimit({ TAVILY_MONTHLY_BUDGET: "10000" }), 10000);
  for (const bad of ["0", "10001", "-5", "12.5", "lots", "", "1e9"]) assert.equal(B.monthlyLimit({ TAVILY_MONTHLY_BUDGET: bad }), 3000, bad);
  assert.equal(B.monthlyLimit({ PDX_DISCOVERY_MONTHLY_SEARCH_BUDGET: "500" }), 3000, "the old variable is no longer read");
  assert.equal(B.perRunCap([]), 100);
  assert.equal(B.perRunCap(["--max-searches", "250"]), 250);
  assert.equal(B.perRunCap(["--max-searches", "0"]), 0);
  assert.equal(B.perRunCap(["--no-search", "--max-searches", "50"]), 0);
  assert.throws(() => B.perRunCap(["--max-searches", "abc"]));
});

await t("one counter per UTC calendar month", () => {
  assert.equal(B.monthOf(new Date("2026-12-31T23:59:59Z")), "2026-12");
  assert.equal(B.monthOf(new Date("2027-01-01T00:00:00Z")), "2027-01");
  assert.equal(B.budgetKey("2026-12"), "searches/2026-12.json");
});

await t("reserve() counts before the call and stops at the run cap", async () => {
  const store = B.memoryBudgetStore();
  const b = await B.openBudget(store, { month: "2026-12", limit: 3000, runCap: 3 });
  for (let i = 0; i < 3; i++) assert.equal(await b.reserve(), true);
  assert.equal(await b.reserve(), false);
  assert.equal(await b.reserve(), false);
  assert.match(b.status().stopped, /per-run search cap/);
  assert.equal((await B.readBudget(store, { month: "2026-12", limit: 3000 })).used, 3);
});

await t("never past the monthly limit, even with concurrent callers", async () => {
  const store = B.memoryBudgetStore();
  await store.setJSON(B.budgetKey("2026-12"), { used: 2995 });
  const b = await B.openBudget(store, { month: "2026-12", limit: 3000, runCap: 100 });
  const got = await Promise.all(Array.from({ length: 20 }, () => b.reserve()));
  assert.equal(got.filter(Boolean).length, 5);
  assert.equal((await B.readBudget(store, { month: "2026-12", limit: 3000 })).used, 3000);
  assert.match(b.status().stopped, /monthly search budget reached/);
});

await t("two runs at once share the month (conditional writes)", async () => {
  const store = B.memoryBudgetStore();
  await store.setJSON(B.budgetKey("2026-12"), { used: 2990 });
  const a = await B.openBudget(store, { month: "2026-12", limit: 3000, runCap: 100 });
  const c = await B.openBudget(store, { month: "2026-12", limit: 3000, runCap: 100 });
  const got = await Promise.all(Array.from({ length: 30 }, (_, i) => (i % 2 ? a : c).reserve()));
  assert.equal(got.filter(Boolean).length, 10);
  assert.equal((await B.readBudget(store, { month: "2026-12", limit: 3000 })).used, 3000);
});

await t("an exhausted month opens stopped and never writes", async () => {
  const store = B.memoryBudgetStore();
  await store.setJSON(B.budgetKey("2026-12"), { used: 3000 });
  let writes = 0;
  const spy = { getWithMetadata: (k, o) => store.getWithMetadata(k, o), setJSON: (...x) => { writes++; return store.setJSON(...x); } };
  const b = await B.openBudget(spy, { month: "2026-12", limit: 3000, runCap: 100 });
  assert.match(b.status().stopped, /monthly search budget reached \(3000 of 3000/);
  assert.equal(b.status().remaining, 0);
  assert.equal(await b.reserve(), false);
  assert.equal(writes, 0);
});

await t("a new month starts at 0", async () => {
  const store = B.memoryBudgetStore();
  await store.setJSON(B.budgetKey("2026-12"), { used: 3000 });
  const b = await B.openBudget(store, { month: "2027-01", limit: 3000, runCap: 100 });
  assert.equal(b.status().stopped, null);
  assert.equal(b.status().remaining, 3000);
  assert.equal(await b.reserve(), true);
});

await t("fails closed when the store cannot be read or written", async () => {
  const broken = { getWithMetadata: async () => { throw new Error("no token"); }, setJSON: async () => ({ modified: true }) };
  const b = await B.openBudget(broken, { month: "2026-12", limit: 3000, runCap: 100 });
  assert.match(b.status().stopped, /unreadable/);
  assert.equal(await b.reserve(), false);
  const store = B.memoryBudgetStore();
  const ro = { getWithMetadata: (k, o) => store.getWithMetadata(k, o), setJSON: async () => { throw new Error("forbidden"); } };
  const c = await B.openBudget(ro, { month: "2026-12", limit: 3000, runCap: 100 });
  assert.equal(await c.reserve(), false);
  assert.match(c.status().stopped, /unwritable/);
});

await t("scheduled pacing: remaining ticks this UTC month, including a late start", () => {
  assert.deepEqual(B.SCHEDULED_RUN_HOURS_UTC, [0, 6, 12, 18]);
  assert.equal(B.remainingScheduledRuns(new Date("2026-12-01T00:00:00Z")), 31 * 4);
  assert.equal(B.remainingScheduledRuns(new Date("2026-12-01T00:00:01Z")), 31 * 4 - 1);
  assert.equal(B.remainingScheduledRuns(new Date("2026-12-01T00:00:01Z"), { includeThisRun: true }), 31 * 4);
  assert.equal(B.remainingScheduledRuns(new Date("2026-12-03T18:26:00Z")), 28 * 4, "after the 18:00 UTC run on the 3rd, 28 days remain");
  assert.equal(B.remainingScheduledRuns(new Date("2026-12-15T06:00:00Z")), 3 + 16 * 4);
  assert.equal(B.remainingScheduledRuns(new Date("2026-12-31T18:00:00Z")), 1);
  assert.equal(B.remainingScheduledRuns(new Date("2026-12-31T18:00:01Z")), 0);
  assert.equal(B.remainingScheduledRuns(new Date("2026-12-31T18:00:01Z"), { includeThisRun: true }), 1);
  assert.equal(B.remainingScheduledRuns(new Date("2027-01-01T00:00:00Z")), 31 * 4);
  assert.equal(B.remainingScheduledRuns(new Date("2027-02-01T00:00:00Z")), 28 * 4);
});

await t("scheduled pacing: per-run cap is remaining / remaining runs, floored, at least 1, never above the 100 ceiling", () => {
  const start = new Date("2026-12-01T00:00:00Z");
  assert.equal(B.scheduledRunCap(5000, start, { includeThisRun: true }), 40, "5,000 / 124 runs");
  assert.equal(B.scheduledRunCap(3000, start, { includeThisRun: true }), 24, "3,000 / 124 runs");
  const after3rd = new Date("2026-12-03T18:26:00Z");
  assert.equal(B.scheduledRunCap(4200, after3rd), 37, "4,200 / 112 runs after ~800 used by Dec 3");
  assert.equal(B.projectedScheduledMonthUse(800, 5000, after3rd), 800 + 37 * 112, "month finishes at 4,944");
  assert.equal(B.scheduledExhaustAt(4200, after3rd), null, "paced month does not run out early");
  const mid = new Date("2026-12-15T06:00:00Z");
  assert.equal(B.scheduledRunCap(2960, mid, { includeThisRun: true }), 44, "2,960 / 67 runs");
  assert.equal(B.scheduledRunCap(7, mid, { includeThisRun: true }), 1, "fewer searches than runs: send 1");
  assert.equal(B.scheduledRunCap(0, mid, { includeThisRun: true }), 0);
  assert.equal(B.scheduledRunCap(10_000, new Date("2026-12-31T12:00:00Z"), { includeThisRun: true }), 100, "never above the per-run ceiling");
  assert.equal(B.scheduledRunCap(7, new Date("2026-12-31T18:00:00Z"), { includeThisRun: true }), 7, "last tick may spend what's left");
  // Raising TAVILY_MONTHLY_BUDGET scales the cap (same remaining-runs math).
  assert.equal(B.scheduledRunCap(B.monthlyLimit({ TAVILY_MONTHLY_BUDGET: "5000" }), start, { includeThisRun: true }), 40);
  assert.equal(B.scheduledRunCap(B.monthlyLimit({ TAVILY_MONTHLY_BUDGET: "8000" }), start, { includeThisRun: true }), 64);
});

await t("the job: capped by default, every search reserved first, sent once", () => {
  const cli = fs.readFileSync(path.join(root, "scripts/discover-raw-ingest-sources-2026-11.mjs"), "utf8");
  assert.match(cli, /const MAX_SEARCHES = B\.perRunCap\(process\.argv\)/);
  assert.doesNotMatch(cli, /--max-searches", Infinity/);
  assert.doesNotMatch(cli, /api\.tavily\.com/, "the script searches only through the shared module");
  const src = fs.readFileSync(path.join(root, "netlify/lib/campaign-site-discovery-run.mjs"), "utf8");
  const calls = src.split("https://api.tavily.com/search").length - 1;
  assert.equal(calls, 1, "one search call site");
  const at = src.indexOf("https://api.tavily.com/search");
  const before = src.slice(Math.max(0, at - 1200), at);
  assert.match(before, /await budget\.reserve\(\)/);
  assert.match(src.slice(at, at + 400), /\{ attempts: 1 \}/);
  assert.match(src, /if \(toSearch\.length && !searchOff\) \{\n    await pool/);
});

await t("the job: only page-less rows unless --include-with-pages; merged, atomic writes", () => {
  const lib = fs.readFileSync(path.join(root, "netlify/lib/campaign-site-discovery-run.mjs"), "utf8");
  assert.match(lib, /filter\(\(r\) => INCLUDE_WITH_PAGES \|\| !hasDiscoveredPage\(PREV, r\.politician_id\)\)/);
  assert.doesNotMatch(lib, /writeFileSync\(path\.join\(root|raw-ingest-discovered-2026-11\.json"\)/, "the shared module never writes repo files");
  const src = fs.readFileSync(path.join(root, "scripts/discover-raw-ingest-sources-2026-11.mjs"), "utf8");
  assert.match(src, /RUN\.mergePoliticians\(PREV\.politicians, run\)/);
  assert.doesNotMatch(src, /fs\.writeFileSync\(OUT/);
  assert.doesNotMatch(src, /fs\.writeFileSync\(FTM/);
  assert.match(src, /fs\.renameSync\(tmp, file\)/);
});

await t("the cron and the Locker never read the budget", () => {
  for (const f of ["netlify/functions/raw-ingest-cron.mts", "netlify/lib/raw-ingest-core.mjs", "netlify/lib/evidence-locker-core.mjs", "netlify/lib/stated-positions-core.mjs"]) {
    const p = path.join(root, f);
    if (fs.existsSync(p)) assert.doesNotMatch(fs.readFileSync(p, "utf8"), /discovery-search-budget/, f);
  }
});

console.log(`test-discovery-search-budget: ${n} passed`);
