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
// links refreshed.
//   EXEC_FR_SINCE=YYYY-MM-DD   first-run start (default 2025-01-20)
//   EXEC_FR_DISABLED=1         turn the job off without a deploy
import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { runExecFrPull, summaryLine } from "../lib/exec-fr-core.mjs";
import { execFrRepo } from "../lib/exec-fr-db.js";

const STATE_STORE = "exec-fr-state";
const STATE_KEY = "cursor-v1";
const RAW_STORE = "exec-fr-raw";
const REFRESH_DAYS = 60;

export default async (): Promise<void> => {
  const startedAt = Date.now();
  if (process.env.EXEC_FR_DISABLED === "1") {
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

  const { report, latestPublication } = await runExecFrPull({
    fetch,
    repo: execFrRepo,
    since,
    rawStore,
    deadline: startedAt + 24_000,
    log: (m: string) => console.log(`exec-fr: ${m}`),
  });
  const next = latestPublication && (!cursor || latestPublication > cursor) ? latestPublication : cursor;
  if (next) {
    try { await state.setJSON(STATE_KEY, { cursor: next, ranAt: new Date().toISOString() }); }
    catch (e: any) { console.log(`exec-fr: cursor not saved — ${e?.message || e}`); }
  }
  console.log(`${summaryLine(report)} since=${since} cursor=${next || "-"} complete=${report.complete}`);
  for (const err of report.errors.slice(0, 10)) console.log(`exec-fr: ERROR ${err}`);
};

export const config: Config = {
  schedule: "41 14 * * *",
};
