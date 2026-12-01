#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// test-discovery-search-budget.mjs — the discovery job's hard search budget
// (netlify/lib/discovery-search-budget.mjs) and how the job uses it.
//
//   · 2,500 a calendar month by default, one counter per UTC month, so a new
//     month starts at 0; the env override and the per-run cap (default 100).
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

await t("defaults: 2,500 a month, 100 a run", () => {
  assert.equal(B.DEFAULT_MONTHLY_SEARCH_BUDGET, 2500);
  assert.equal(B.monthlyLimit({}), 2500);
  assert.equal(B.monthlyLimit({ PDX_DISCOVERY_MONTHLY_SEARCH_BUDGET: "3000" }), 3000);
  assert.equal(B.monthlyLimit({ PDX_DISCOVERY_MONTHLY_SEARCH_BUDGET: "0" }), 0);
  assert.equal(B.monthlyLimit({ PDX_DISCOVERY_MONTHLY_SEARCH_BUDGET: "lots" }), 2500);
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
  const b = await B.openBudget(store, { month: "2026-12", limit: 2500, runCap: 3 });
  for (let i = 0; i < 3; i++) assert.equal(await b.reserve(), true);
  assert.equal(await b.reserve(), false);
  assert.equal(await b.reserve(), false);
  assert.match(b.status().stopped, /per-run search cap/);
  assert.equal((await B.readBudget(store, { month: "2026-12", limit: 2500 })).used, 3);
});

await t("never past the monthly limit, even with concurrent callers", async () => {
  const store = B.memoryBudgetStore();
  await store.setJSON(B.budgetKey("2026-12"), { used: 2495 });
  const b = await B.openBudget(store, { month: "2026-12", limit: 2500, runCap: 100 });
  const got = await Promise.all(Array.from({ length: 20 }, () => b.reserve()));
  assert.equal(got.filter(Boolean).length, 5);
  assert.equal((await B.readBudget(store, { month: "2026-12", limit: 2500 })).used, 2500);
  assert.match(b.status().stopped, /monthly search budget reached/);
});

await t("two runs at once share the month (conditional writes)", async () => {
  const store = B.memoryBudgetStore();
  await store.setJSON(B.budgetKey("2026-12"), { used: 2490 });
  const a = await B.openBudget(store, { month: "2026-12", limit: 2500, runCap: 100 });
  const c = await B.openBudget(store, { month: "2026-12", limit: 2500, runCap: 100 });
  const got = await Promise.all(Array.from({ length: 30 }, (_, i) => (i % 2 ? a : c).reserve()));
  assert.equal(got.filter(Boolean).length, 10);
  assert.equal((await B.readBudget(store, { month: "2026-12", limit: 2500 })).used, 2500);
});

await t("an exhausted month opens stopped and never writes", async () => {
  const store = B.memoryBudgetStore();
  await store.setJSON(B.budgetKey("2026-12"), { used: 2500 });
  let writes = 0;
  const spy = { getWithMetadata: (k, o) => store.getWithMetadata(k, o), setJSON: (...x) => { writes++; return store.setJSON(...x); } };
  const b = await B.openBudget(spy, { month: "2026-12", limit: 2500, runCap: 100 });
  assert.match(b.status().stopped, /monthly search budget reached \(2500 of 2500/);
  assert.equal(b.status().remaining, 0);
  assert.equal(await b.reserve(), false);
  assert.equal(writes, 0);
});

await t("a new month starts at 0", async () => {
  const store = B.memoryBudgetStore();
  await store.setJSON(B.budgetKey("2026-12"), { used: 2500 });
  const b = await B.openBudget(store, { month: "2027-01", limit: 2500, runCap: 100 });
  assert.equal(b.status().stopped, null);
  assert.equal(b.status().remaining, 2500);
  assert.equal(await b.reserve(), true);
});

await t("fails closed when the store cannot be read or written", async () => {
  const broken = { getWithMetadata: async () => { throw new Error("no token"); }, setJSON: async () => ({ modified: true }) };
  const b = await B.openBudget(broken, { month: "2026-12", limit: 2500, runCap: 100 });
  assert.match(b.status().stopped, /unreadable/);
  assert.equal(await b.reserve(), false);
  const store = B.memoryBudgetStore();
  const ro = { getWithMetadata: (k, o) => store.getWithMetadata(k, o), setJSON: async () => { throw new Error("forbidden"); } };
  const c = await B.openBudget(ro, { month: "2026-12", limit: 2500, runCap: 100 });
  assert.equal(await c.reserve(), false);
  assert.match(c.status().stopped, /unwritable/);
});

await t("the job: capped by default, every search reserved first, sent once", () => {
  const src = fs.readFileSync(path.join(root, "scripts/discover-raw-ingest-sources-2026-11.mjs"), "utf8");
  assert.match(src, /const MAX_SEARCHES = B\.perRunCap\(process\.argv\)/);
  assert.doesNotMatch(src, /--max-searches", Infinity/);
  const calls = src.split("https://api.tavily.com/search").length - 1;
  assert.equal(calls, 1, "one search call site");
  const at = src.indexOf("https://api.tavily.com/search");
  const before = src.slice(Math.max(0, at - 1200), at);
  assert.match(before, /await budget\.reserve\(\)/);
  assert.match(src.slice(at, at + 400), /\{ attempts: 1 \}/);
  assert.match(src, /if \(b0\.stopped\) searchStop = b0\.stopped;\n  if \(!searchStop\) await pool/);
});

await t("the job: only page-less rows unless --include-with-pages; merged, atomic writes", () => {
  const src = fs.readFileSync(path.join(root, "scripts/discover-raw-ingest-sources-2026-11.mjs"), "utf8");
  assert.match(src, /filter\(\(r\) => INCLUDE_WITH_PAGES \|\| !hasDiscoveredPage\(r\.politician_id\)\)/);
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
