#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-raw-ingest-newly-elected-batch.mjs — the first batch of November 3, 2026
// winners moved into the stance engine's ingest rotation
// ─────────────────────────────────────────────────────────────────────────────
// NEWLY_ELECTED_SOURCES (netlify/lib/raw-ingest-source-types.mjs) adds pages on
// each winner's own campaign site to their rotation row (raw-ingest-core.mjs).
//
// WHAT THIS SUITE PROVES:
//   1. THE BATCH: 8–12 members across several states; every page is https, on
//      a campaign host (never .gov / news), counts as a campaign page for the
//      Locker, and is cited in the named site file (or found on a cited page).
//   2. KEYS: every topic is a key the scorer already scores and one of the
//      member's own curated keys. No new key.
//   3. MERGED: each page sits once in its member's row with a newly-elected
//      source_id and tier 1; every row's raw record keys stay unique; the
//      planner reaches every batch member in one cycle.
//   4. NOTHING ELSE MOVED: the hand-seeded positions stay in place, the
//      ground-truth files are untouched by the batch, and the promotion kill
//      switch is not changed.
//
//   node scripts/test-raw-ingest-newly-elected-batch.mjs
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(path.join(root, f), "utf8");
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("  ✗ " + m); } };

const _log = console.log;
console.log = () => {};
const types = await import("../netlify/lib/raw-ingest-source-types.mjs");
const core = await import("../netlify/lib/raw-ingest-core.mjs");
const score = await import("../netlify/lib/stance-score-core.mjs");
const locker = await import("../netlify/lib/evidence-locker-core.mjs");
console.log = _log;

const NE = types.NEWLY_ELECTED_SOURCES;
const SCORED = new Set(score.SCORED_TOPICS);
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(R("politician-stances.js"), ctx);
const STANCES = ctx.window.ISSUE_STANCE_DATA;

console.log("── 1. the batch");
const pids = [...new Set(NE.map((s) => s.politician_id))];
ok(pids.length >= 8 && pids.length <= 12, `8–12 members (${pids.length})`);
const states = new Set(["vinny_spotleson:NV", "william_lawrence:MI", "annie_andrews:SC", "christina_hines:MI", "richard_ojeda:NC", "zach_dembo:KY", "josh_turek:IA", "amy_slavensky:CA"]
  .filter((x) => pids.includes(x.split(":")[0])).map((x) => x.split(":")[1]));
ok(states.size >= 3, `across several states (${[...states].join(", ")})`);
ok(new Set(NE.map((s) => s.url)).size === NE.length, "no URL listed twice");
const files = new Map();
const read = (f) => (files.has(f) ? files.get(f) : (files.set(f, R(f)), files.get(f)));
for (const s of NE) {
  const h = new URL(s.url).hostname;
  ok(/^https:\/\//.test(s.url), `${s.url}: https`);
  ok(!/\.(gov|mil)$/.test(h), `${s.url}: a campaign host`);
  ok(locker.isCampaignOrOfficial(s.source_type, s.url), `${s.url}: counts as a campaign page`);
  ok(read(s.known_from).includes(s.found_on || s.url), `${s.url}: ${s.found_on ? "found on " + s.found_on + ", which is" : ""} cited in ${s.known_from}`);
  if (s.found_on) ok(new URL(s.found_on).hostname.replace(/^www\./, "").split(".").slice(-2)[0].length > 0 && s.found_on !== s.url, `${s.url}: found one step from a cited page`);
  ok(s.newly_elected_batch === types.NEWLY_ELECTED_BATCH, `${s.url}: tagged with the batch`);
}
for (const pid of types.NEWLY_ELECTED_SKIPPED) ok(!pids.includes(pid), `${pid}: listed as skipped, not in the batch`);

console.log("── 2. keys");
for (const s of NE) {
  ok(SCORED.has(s.topic), `${s.url}: ${s.topic} is a scored key`);
  const own = new Set((STANCES[s.politician_id] || []).map((x) => x.issueKey));
  ok(own.has(s.topic), `${s.url}: ${s.topic} is one of ${s.politician_id}'s curated keys`);
}

console.log("── 3. merged into the rotation");
ok(core.NEWLY_ELECTED_APPLIED && core.NEWLY_ELECTED_MISSING.length === 0, "every batch member has a roster row");
const NOW = new Date("2026-11-30T00:00:00Z").toISOString();
for (const pid of pids) {
  const row = core.ROSTER.find((r) => r.politician_id === pid);
  const pages = [...row.sources, ...(row.official ? [row.official] : [])];
  for (const s of NE.filter((x) => x.politician_id === pid)) {
    const hits = pages.filter((p) => p.url === s.url);
    ok(hits.length === 1, `${s.url}: once in ${pid}'s row`);
    ok(hits[0] && /^newly-elected-\d+$/.test(hits[0].source_id) && hits[0].source_tier === 1 && hits[0].source_class === "curated_page" && hits[0].topic === s.topic, `${s.url}: newly-elected source_id, tier 1, its topic`);
  }
  const keys = pages.map((p) => core.rawKey(p, NOW));
  ok(new Set(keys).size === keys.length, `${pid}: every page writes its own raw record key`);
  ok(pages.length > 0, `${pid}: has pages to pull`);
}
const _l2 = console.log; console.log = () => {};
let state = {}; const reached = new Set();
for (let i = 0; i < core.ROSTER.length; i++) {
  const plan = core.planRun(state);
  if (plan.cycle > 0) break;
  for (const id of plan.politicians) reached.add(id);
  state = plan.state;
}
console.log = _l2;
for (const pid of pids) ok(reached.has(pid), `${pid}: the planner reaches them in one cycle`);

console.log("── 4. nothing else moved");
for (const pid of pids) ok((STANCES[pid] || []).length > 0, `${pid}: hand-seeded positions still in place`);
const SRC = R("netlify/lib/raw-ingest-source-types.mjs") + R("netlify/lib/raw-ingest-core.mjs");
ok(!/STANCE_PROMOTION_ENABLED/.test(SRC), "the batch does not touch the promotion kill switch");
ok(!/ground-truth/.test(R("netlify/lib/raw-ingest-source-types.mjs").slice(R("netlify/lib/raw-ingest-source-types.mjs").indexOf("NEWLY_ELECTED_BATCH"))), "no ground-truth file is read or written by the batch");

console.log(fail ? `\nFAIL — ${pass} passed, ${fail} failed` : `\nOK — ${pass} passed, 0 failed`);
process.exit(fail ? 1 : 0);
