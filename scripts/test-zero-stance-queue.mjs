#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-zero-stance-queue.mjs — verifies the shared zero-stance queue manifest
// (db/zero-stance-queue.json) and Tier 0 zero-card priority in raw-ingest-core.
// Offline; no network.
//
//   node scripts/test-zero-stance-queue.mjs
// ─────────────────────────────────────────────────────────────────────────────
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { GENERATORS } from "./generators.mjs";
import { PRIORITY_STATES, REMAINING_LIVE_STATES, LIVE_STATES, buildZeroStanceQueue, serialiseQueue } from "./gen-zero-stance-queue.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const log = console.log; console.log = () => {};
const core = await import(pathToFileURL(join(ROOT, "netlify/lib/raw-ingest-core.mjs")).href);
console.log = log;

let passed = 0, failures = 0;
const t = async (name, body) => {
  try { await body(); passed++; console.log("  ✓", name); }
  catch (e) { failures++; console.error("  ✗", name, "\n    ", e.message); }
};

const doc = JSON.parse(readFileSync(join(ROOT, "db/zero-stance-queue.json"), "utf8"));

await t("manifest: committed db/zero-stance-queue.json matches live generator output (--check)", () => {
  const rebuilt = buildZeroStanceQueue({ root: ROOT });
  assert.equal(readFileSync(join(ROOT, "db/zero-stance-queue.json"), "utf8"), serialiseQueue(rebuilt));
  const r = spawnSync(process.execPath, [join(ROOT, "scripts/gen-zero-stance-queue.mjs"), "--check"], { cwd: ROOT, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr || r.stdout);
});

await t("manifest: registered in scripts/generators.mjs ahead of raw-ingest builders", () => {
  const names = GENERATORS.map((g) => g.script);
  const idx = names.indexOf("gen-zero-stance-queue.mjs");
  const poolIdx = names.indexOf("build-raw-ingest-pool-expansion-2026-11.mjs");
  assert.ok(idx >= 0, "gen-zero-stance-queue.mjs is registered");
  assert.ok(idx < poolIdx, "runs before raw-ingest rotation builders");
});

await t("manifest: counts, priority states (MT, ND, NM, SD, AZ, WY), and ordering are valid and duplicate-free", () => {
  assert.deepEqual(doc.priority_states, ["MT", "ND", "NM", "SD", "AZ", "WY"]);
  assert.deepEqual(doc.live_states, [...PRIORITY_STATES, ...REMAINING_LIVE_STATES]);
  assert.equal(doc.live_states.length, 11);
  assert.equal(doc.summary.house, doc.house.length);
  assert.equal(doc.summary.state_legislators, doc.state_legislators.length);
  assert.equal(doc.summary.total, doc.queue.length);
  assert.equal(doc.summary.total, doc.house.length + doc.state_legislators.length);
  assert.equal(new Set(doc.queue).size, doc.queue.length, "no duplicate politician_ids in queue");
  assert.ok(doc.house.length > 0, "contains zero-stance sitting House members");
  assert.ok(doc.state_legislators.length > 0, "contains zero-stance 11-state legislators");

  // Queue order: all House members first, then priority 6 states, then remaining 5 states.
  assert.deepEqual(doc.queue.slice(0, doc.house.length), doc.house.map((r) => r.politician_id));
  const stateOrder = doc.state_legislators.map((r) => LIVE_STATES.indexOf(r.state));
  for (let i = 1; i < stateOrder.length; i++) {
    assert.ok(stateOrder[i] >= stateOrder[i - 1], `state order non-decreasing at index ${i}`);
  }
  const firstNonPrio = doc.state_legislators.findIndex((r) => !r.priority_state);
  const lastPrio = doc.state_legislators.map((r) => r.priority_state).lastIndexOf(true);
  assert.ok(lastPrio < firstNonPrio, "all 6 priority states precede the remaining 5 live states");
});

await t("POOL_VERSION bumped to pool-2026-12-v3 and resets prior v2 rotation state to a fresh cycle", () => {
  assert.equal(core.POOL_VERSION, "pool-2026-12-v3");
  const prev = core.rotationStateForPool({ cycle: 9, done: ["aoc", "cox"], pool_version: "pool-2026-11-v2" });
  assert.equal(prev.reset, true);
  assert.equal(prev.from, "pool-2026-11-v2");
  assert.deepEqual(prev.state, { cycle: 10, done: [] });
});

await t("ROSTER: Tier 0 applied to manifest targets with rosterSummary reporting tier 0", () => {
  assert.equal(core.TIER0_APPLIED, true);
  assert.equal(core.ZERO_STANCE_TIER, 0);
  const rs = core.rosterSummary(core.ROSTER, {});
  assert.ok(rs.tiers[0] > 0, "rosterSummary counts tier 0");
  const qSet = new Set(doc.queue);
  const tier0Rows = core.ROSTER.filter((r) => qSet.has(r.politician_id));
  assert.equal(tier0Rows.length, rs.tiers[0], "rosterSummary tier 0 count matches manifest targets in ROSTER");
  for (const r of tier0Rows) {
    assert.ok(core.TIER0_RANK.has(r.politician_id), `${r.politician_id} has manifest rank`);
  }
});

await t("planRun fresh cycle: selects Tier 0 zero-card lawmakers first in manifest order, respecting all caps", () => {
  const plan = core.planRun({}, { counts: {} });
  assert.equal(plan.tier0.enabled, true);
  assert.ok(plan.tier0.pending_before > 0, "plannable Tier 0 lawmakers exist");
  assert.ok(plan.politicians.length > 0 && plan.politicians.length <= core.MAX_POLITICIANS_PER_RUN);
  assert.ok(plan.size <= core.MAX_SOURCES_PER_RUN, `sources ${plan.size} <= ${core.MAX_SOURCES_PER_RUN}`);
  assert.equal(plan.tier0.planned.length, plan.politicians.length, "every politician in first rotation is Tier 0");

  // Exact queue rank order preserved
  const ranks = plan.politicians.map((pid) => core.TIER0_RANK.get(pid));
  for (let i = 1; i < ranks.length; i++) {
    assert.ok(ranks[i] > ranks[i - 1], `rank strictly increases: ${ranks[i - 1]} -> ${ranks[i]}`);
  }
  // Per-politician cap holds
  for (const pid of plan.politicians) {
    const n = [...plan.sources, ...plan.patterns].filter((s) => s.politician_id === pid).length;
    assert.ok(n <= core.MAX_SOURCES_PER_POLITICIAN, `${pid} pages ${n} <= ${core.MAX_SOURCES_PER_POLITICIAN}`);
  }

  // Run 2 advances without repeating Run 1's politicians
  const plan2 = core.planRun(plan.state, { counts: {} });
  assert.equal(plan2.tier0.planned.length, plan2.politicians.length);
  const firstSet = new Set(plan.politicians);
  for (const pid of plan2.politicians) assert.ok(!firstSet.has(pid), `${pid} not repeated in run 2`);
});

await t("synthetic roster: Tier 0 drains first, then Tiers 1-3 follow without starvation", () => {
  const row = (id, tier, rank) => ({
    politician_id: id, tier, ...(rank !== undefined ? { zero_stance_rank: rank } : {}),
    sources: [{ politician_id: id, url: `https://example.gov/${id}`, topic: "cost_living", name: id }],
  });
  const roster = [row("t1_a", 1), row("t2_a", 2), row("t0_b", 0, 5), row("t0_a", 0, 1), row("t3_a", 3)];
  const p1 = core.planRun({}, { roster, counts: {}, maxPoliticians: 2, focusList: ["t1_a", "t2_a"], priorityPerRun: 0, zeroEvidencePerRun: 0 });
  assert.deepEqual(p1.politicians, ["t0_a", "t0_b"], "Tier 0 goes ahead of focusList and Tier 1 in rank order");
  const p2 = core.planRun(p1.state, { roster, counts: {}, maxPoliticians: 3, focusList: ["t1_a", "t2_a"], priorityPerRun: 0, zeroEvidencePerRun: 0 });
  assert.deepEqual(p2.politicians, ["t1_a", "t2_a", "t3_a"], "Tiers 1-3 proceed cleanly once Tier 0 is done");
});

await t("kill switch: PDX_RAW_INGEST_NO_TIER0=1 disables Tier 0 at load", () => {
  assert.equal(core.tier0FromEnv({}), true);
  assert.equal(core.tier0FromEnv({ PDX_RAW_INGEST_NO_TIER0: "1" }), false);
  const r = spawnSync(process.execPath, [
    "--input-type=module", "-e",
    `const l=console.log;console.log=()=>{};const c=await import(${JSON.stringify(pathToFileURL(join(ROOT, "netlify/lib/raw-ingest-core.mjs")).href)});console.log=l;console.log(JSON.stringify([c.TIER0_APPLIED, c.planRun({}, { counts: {} }).tier0.planned.length]))`
  ], { env: { ...process.env, PDX_RAW_INGEST_NO_TIER0: "1" }, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim().split("\n").pop(), "[false,0]");
});

console.log(`\n${failures ? "✗" : "✓"} zero-stance queue & tier 0: ${passed} passed, ${failures} failed`);
if (failures) process.exit(1);
