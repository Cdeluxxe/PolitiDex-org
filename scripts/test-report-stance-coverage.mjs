#!/usr/bin/env node
// test-report-stance-coverage.mjs — the read-only coverage-ceiling report (no network, no database).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const R = await import("./report-stance-coverage.mjs");
let passed = 0, failures = 0;
const t = (n, f) => { try { f(); passed++; console.log("  ✓", n); } catch (e) { failures++; console.error("  ✗", n, "\n    ", e.message); } };

t("office categories", () => {
  assert.equal(R.officeCategory("Texas State Senator"), "state_legislator");
  assert.equal(R.officeCategory("U.S. Representative"), "congress");
  assert.equal(R.officeCategory("U.S. House Candidate (MT-1)"), "candidate_federal_or_gov");
  assert.equal(R.officeCategory("Utah State Senate Candidate (District 18)"), "candidate_state_local");
  assert.equal(R.officeCategory("Governor"), "statewide_exec");
});
t("unresolved buckets", () => {
  assert.deepEqual(R.unresolvedBucket("no sitting federal office on the site roster; legislature directory: no GA legislature directory"), { bucket: "no_legislature_directory", state: "GA" });
  assert.equal(R.unresolvedBucket("x; legislature directory: no CA house member named Buffy Wicks").bucket, "chamber_not_in_directory");
  assert.equal(R.unresolvedBucket("no sitting federal office on the site roster").bucket, "no_resolver_step_applies");
});
t("report: ceiling, curated and pipeline union", () => {
  const roster = [
    { politician_id: "a", sources: [{ url: "x" }] }, { politician_id: "b", sources: [], official: { url: "o" } },
    { politician_id: "c", sources: [] }, { politician_id: "d", sources: [] },
  ];
  const r = R.coverageReport({ roster, curated: new Set(["c", "zz"]), offices: { a: { o: "U.S. Senator" } }, unresolved: [{ why: "no ME legislature directory" }], pipeline: new Set(["a"]) });
  assert.equal(r.denominator, 4); assert.equal(r.plannable, 2); assert.equal(r.pct_plannable_ceiling, 50);
  assert.equal(r.curated_on_roster, 1); assert.equal(r.curated_sourceless, 1);
  assert.deepEqual(r.pipeline, { with_stance: 1, pct_with_stance: 25, plannable_without_stance: 1, curated_or_pipeline: 2, pct_curated_or_pipeline: 50 });
  assert.equal(r.no_directory_by_state.ME, 1);
});
t("CLI runs on the committed repo data (read-only)", () => {
  const out = JSON.parse(execFileSync(process.execPath, [path.join(root, "scripts/report-stance-coverage.mjs"), "--json"], { encoding: "utf8" }));
  assert.ok(out.denominator > 1000 && out.plannable > 0 && out.plannable < out.denominator);
});
console.log(`\n${passed} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
