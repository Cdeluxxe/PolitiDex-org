// ─────────────────────────────────────────────────────────────────────────────
// ✒️ Executive Enactment Record — scheduled Federal Register pull
// ─────────────────────────────────────────────────────────────────────────────
// Daily at 14:41 UTC (the register publishes on weekday mornings, Eastern). Pulls
// presidential documents (type PRESDOCU) of subtype executive order and
// proclamation from federalregister.gov/api/v1/documents and DRAFTS them into the
// review queue (vr_exec_action_drafts / vr_exec_action_links).
// Logic: netlify/lib/exec-fr-core.mjs. Review: /api/exec-fr (exec-fr-review.mts).
//
// NOTHING IS PUBLISHED HERE. The live record (vr_measures / vr_positions /
// vr_exec_action_status) is written only when a curator approves a draft or
// applies a revocation link. Hand-seeded instruments are recognised by number and
// filed as `on_file`; their rows are never touched.
//
// Cursor (Blobs "exec-fr-state", key "cursor-v1"): the latest publication date
// fully processed. Each run starts at the EARLIER of that cursor and 60 days ago,
// so the register's disposition notes — often added days after publication, and
// the place a later revocation first shows up — are re-read and the drafts and
// links refreshed. Catch-up from a stale cursor is bounded per run (document cap,
// a 20s stop, 2.5s per request) so the function can save the cursor and finish
// well under the 30s limit of a scheduled function. Raw text is fetched only for documents published on
// or after that 60-day refresh date; older documents use the register's notes.
//   EXEC_FR_SINCE=YYYY-MM-DD   first-run start (default 2025-01-20)
//   EXEC_FR_DISABLED=1         turn the job off without a deploy
import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { runExecFrPull, summaryLine } from "../lib/exec-fr-core.mjs";
import { execFrRepo } from "../lib/exec-fr-db.js";
import { checkHealth, recordRun } from "../lib/vr-health-run.js";
import { HEALTH_STORE } from "../lib/vr-health.js";
import { switchedEnv } from "../lib/runtime-switches.mjs";

const STATE_STORE = "exec-fr-state";
const STATE_KEY = "cursor-v1";
const RAW_STORE = "exec-fr-raw";
const REFRESH_DAYS = 60;

// Failure visibility (vr-config / health/runs/exec-fr-cron + health/failures, see
// netlify/lib/vr-health.ts). Bookkeeping around the pull only — it never changes
// what the pull reads or writes, and a failure here is logged and ignored.
async function recordHealth(rec: { at: string; ok: boolean; error?: string | null; errors?: string[]; complete?: boolean; cursorBefore?: string | null; cursorAfter?: string | null }) {
  try {
    const store = getStore(HEALTH_STORE) as any;
    await recordRun(store, { job: "exec-fr-cron", ...rec });
    await checkHealth({ store, execStateStore: getStore(STATE_STORE) as any });
  } catch (e: any) {
    console.log(`exec-fr: health record not saved — ${e?.message || e}`);
  }
}

export default async (): Promise<void> => {
  try {
    await run();
  } catch (e: any) {
    await recordHealth({ at: new Date().toISOString(), ok: false, error: e?.message || String(e) });
    throw e;
  }
};

async function run(): Promise<void> {
  const startedAt = Date.now();
  // env var > /admin engines switch > default (runtime-switches.mjs); read once per run.
  const swEnv = await switchedEnv();
  if (swEnv.EXEC_FR_DISABLED === "1") {
    console.log("exec-fr: disabled (EXEC_FR_DISABLED=1) — no-op.");
    return;
  }
  const state = getStore(STATE_STORE);
  let cursor: string | null = null;
  try { cursor = ((await state.get(STATE_KEY, { type: "json" })) as any)?.cursor || null; }
  catch (e: any) { console.log(`exec-fr: cursor unreadable — starting fresh (${e?.message || e})`); }
  const initial = /^\d{4}-\d{2}-\d{2}$/.test(process.env.EXEC_FR_SINCE || "") ? process.env.EXEC_FR_SINCE! : "2025-01-20";
  const refreshFrom = new Date(Date.now() - REFRESH_DAYS * 86400_000).toISOString().slice(0, 10);
  const from = cursor || initial;
  const since = from < refreshFrom ? from : refreshFrom;

  let rawStore: any = null;
  try { rawStore = getStore(RAW_STORE); }
  catch (e: any) { console.log(`exec-fr: raw store unavailable — drafts only (${e?.message || e})`); }

  // Stop starting new documents at 20s so a last in-flight request (2.5s cap)
  // and the cursor / health writes still finish well under the 30s limit.
  const { report, latestPublication } = await runExecFrPull({
    fetch,
    repo: execFrRepo,
    since,
    rawStore,
    deadline: startedAt + 20_000,
    fetchTextSince: refreshFrom,
    log: (m: string) => console.log(`exec-fr: ${m}`),
  });
  const next = latestPublication && (!cursor || latestPublication > cursor) ? latestPublication : cursor;
  if (next) {
    try { await state.setJSON(STATE_KEY, { cursor: next, ranAt: new Date().toISOString() }); }
    catch (e: any) { console.log(`exec-fr: cursor not saved — ${e?.message || e}`); }
  }
  console.log(`${summaryLine(report)} since=${since} cursor=${next || "-"} complete=${report.complete}`);
  for (const err of report.errors.slice(0, 10)) console.log(`exec-fr: ERROR ${err}`);
  await recordHealth({
    at: new Date().toISOString(), ok: true, errors: report.errors.slice(0, 10), complete: !!report.complete,
    cursorBefore: cursor, cursorAfter: next || null,
  });
}

export const config: Config = {
  schedule: "41 14 * * *",
};
