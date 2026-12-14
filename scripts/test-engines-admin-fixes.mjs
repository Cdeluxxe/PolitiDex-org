#!/usr/bin/env node
// test-engines-admin-fixes.mjs — Engines page fixes (Dec 11): rate-limit deferral for the AIPAC
// pull, onsets that resolve after a later success, parity result normalization, the vote-actions
// card's reason + a real Refresh button.   node scripts/test-engines-admin-fixes.mjs
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import * as HB from "../netlify/lib/engine-heartbeat.mjs";
import * as AC from "../netlify/lib/aipac-fec-core.mjs";
import { engineJobsStatus } from "../netlify/lib/system-summary.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
let failures = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log("  ✓", name); } catch (e) { failures++; console.error("  ✗", name, "\n    ", e.message); } };

const tmp = mkdtempSync(join(tmpdir(), "eng-fix-"));
await build({ entryPoints: [join(root, "netlify/lib/vr-health.ts")], bundle: true, format: "esm", platform: "node", outfile: join(tmp, "vh.mjs"), logLevel: "silent", external: ["@netlify/*", "drizzle-orm*", "pg"] });
const VH = await import(pathToFileURL(join(tmp, "vh.mjs")).href);
rmSync(tmp, { recursive: true, force: true });

await t("a rate limit is recognised, and a deferred heartbeat is not a failure", () => {
  assert.equal(AC.isRateLimit("rate limit (7 left)"), true);
  assert.equal(AC.isRateLimit("OpenFEC /schedules/schedule_a/ HTTP 429"), true);
  assert.equal(AC.isRateLimit("OpenFEC /x HTTP 500"), false);
  const failed1 = HB.nextHeartbeat(null, { job: "aipac-fec", ok: false, error: "rate limit (7 left)" });
  const failed2 = HB.nextHeartbeat(failed1, { job: "aipac-fec", ok: false, error: "rate limit (7 left)" });
  assert.equal(failed2.consecutive_failures, 2);
  const d = HB.nextHeartbeat(failed2, { job: "aipac-fec", deferred: "rate limit (7 left)" });
  assert.equal(d.ok, true); assert.equal(d.consecutive_failures, 0); assert.equal(d.deferred, "rate limit (7 left)");
  const real = HB.nextHeartbeat(HB.nextHeartbeat(null, { job: "j", ok: false, error: "HTTP 500" }), { job: "j", deferred: "rate limit (3 left)" });
  assert.equal(real.ok, false, "a real earlier failure is not hidden by a later deferral");
  assert.equal(real.consecutive_failures, 1);
  const good = HB.nextHeartbeat(d, { job: "aipac-fec", ok: true, counts: {} });
  assert.equal(good.deferred, null);
});

await t("the Money card part shows a deferral as waiting (green), not failed; very old good data turns it yellow", () => {
  const now = Date.parse("2026-12-11T20:00:00Z");
  const mk = (okAt) => HB.nextHeartbeat({ job: "aipac-fec", ok: true, last_ok_at: okAt, last_finished: "2026-12-11T18:00:00Z", consecutive_failures: 0 }, { job: "aipac-fec", finished: "2026-12-11T19:37:00Z", deferred: "rate limit (7 left)" });
  const part = (hb) => engineJobsStatus({ aipac: { hb }, fec: null, ptr: null, lda: null }, now);
  const a = part(mk("2026-12-11T05:00:00Z")), p = (a.money ? a.money.parts : a.parts || []).find((x) => x.key === "aipac");
  assert.ok(p, "aipac part exists");
  assert.equal(p.tone, "green"); assert.match(p.status, /Waiting on a rate limit/);
  const old = (part(mk("2026-12-08T05:00:00Z")).money.parts).find((x) => x.key === "aipac");
  assert.equal(old.tone, "yellow");
});

await t("the AIPAC cron runs hourly, skips while the record is under 20 hours old, and defers on a rate limit", () => {
  const src = readFileSync(join(root, "netlify/functions/aipac-fec-cron.mts"), "utf8");
  assert.match(src, /schedule: "37 \* \* \* \*"/);
  assert.match(src, /20 \* 3600_000/);
  assert.match(src, /isRateLimit\(msg\)/);
  assert.match(src, /deferred: msg/);
});

await t("parity: Agreed_to equals Agreed to; real mismatches stay reported", () => {
  const base = { id: 1, chamber: "house", congress: 119, session: 2, rollNumber: 5, question: "On Passage", voteDate: "2026-12-01", measureNumber: "H.R. 1", result: "Agreed_to", totals: {}, memberVotes: [] };
  const live = { chamber: "house", congress: 119, session: 2, roll: 5, question: "On Passage", voteDate: "2026-12-01", measure: { number: "H.R. 1" }, result: "Agreed to", memberVotes: [] };
  const ok = VH.compareRollcall(base, live, {});
  assert.ok(!ok.mismatches.some((m) => m.field === "result"), JSON.stringify(ok.mismatches));
  const bad = VH.compareRollcall(base, { ...live, result: "Failed" }, {});
  assert.ok(bad.mismatches.some((m) => m.field === "result"));
  const nul = VH.compareRollcall(base, { ...live, measure: null }, {});
  assert.ok(nul.mismatches.some((m) => m.field === "measureNumber"), "measureNumber null still reported");
});

await t("onsets: a later successful run resolves an old onset; a still-active failure stays", () => {
  const log = [
    { id: "exec-fr-cron:error", job: "exec-fr-cron", detectedAt: "2026-11-30T14:41:00Z", firstDetectedAt: "2026-11-30T14:41:00Z", message: "HTTP 400" },
    { id: "vr-ingest-cron:missing", job: "vr-ingest-cron", detectedAt: "2026-11-29T10:00:00Z", message: "run missing" },
    { id: "exec-fr-cron:stale", job: "exec-fr-cron", detectedAt: "2026-12-11T10:00:00Z", message: "later than success" },
  ];
  const runs = { "exec-fr-cron": { lastSuccessAt: "2026-12-11T14:41:00Z" }, "vr-ingest-cron": { lastSuccessAt: "2026-12-11T07:39:00Z" } };
  const out = VH.markResolvedOnsets(log, runs, []);
  assert.deepEqual(out.map((f) => !!f.resolved), [true, true, false].map((x, i) => i === 2 ? true : x), "exec 12/11 10:00 is before the 14:41 success too");
  const active = VH.markResolvedOnsets(log, runs, ["exec-fr-cron:error"]);
  assert.equal(!!active[0].resolved, false);
  assert.deepEqual(log.map((f) => f.resolved), [undefined, undefined, undefined], "stored log not mutated");
  assert.equal(VH.markResolvedOnsets(null, runs).length, 0);
});

await t("vote-actions card says why it is unavailable, points to a real Refresh button, and notes a skipped publish read", async () => {
  const src = readFileSync(join(root, "admin-engines.js"), "utf8");
  const ctx = { window: {} }; new Function("window", src)(ctx.window);
  const E = ctx.window.pdxEngines;
  const c = E.cards({ summary: null, voteActions: null, voteActionsError: "HTTP 504" }, Date.now()).find((x) => x.key === "vote-actions");
  assert.match(c.status, /Status unavailable\. The status read failed \(HTTP 504\)/);
  assert.match(c.todo, /Refresh at the top of the Engines box/);
  assert.match(readFileSync(join(root, "admin.html"), "utf8"), /id="engines-refresh"/);
  const p = E.cards({ voteActions: { lastRun: { at: new Date().toISOString() }, bills: { bills: 1 }, votes: {}, publishPending: true } }, Date.now()).find((x) => x.key === "vote-actions");
  assert.ok(p.notes.some((n) => /Publish-gate counts were skipped/.test(n)));
});

if (failures) { console.error(`${failures} failing`); process.exit(1); }
console.log(`✓ engines admin fixes: ${passed} checks pass`);
