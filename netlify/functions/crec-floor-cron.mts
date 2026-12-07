// ─────────────────────────────────────────────────────────────────────────────
// Congressional Record floor-speech engine — scheduled pull (v1: ingest only)
// ─────────────────────────────────────────────────────────────────────────────
// Every 30 minutes, :06 and :36 (was every 20). The Record posts once a day,
// the morning after a session day. Finds the most recent daily Congressional Record issue on
// govinfo (CREC), reads its House + Senate floor granules, splits each into
// speaker turns and stores every turn as its own row in crec_floor_remarks
// (speaker, date, chamber, raw text, source URL). Speakers are linked to the
// roster only through GPO's bioguide IDs + the roster member map; anything
// unclear is stored unlinked. Logic: netlify/lib/crec-floor-core.mjs.
//
// A day is worked off over as many runs as it needs inside each run's time
// budget (cursor in Blobs "crec-floor-state"); once complete, later runs are a
// single cheap "anything newer?" check. Every run logs one summary line and
// writes one crec_pull_runs row, which the curator sees on /admin.
//
// No scoring, no stances, no contradiction flags, no Evidence Locker or public
// page is touched.
//   CREC_FLOOR_DISABLED=1   — turn the job off without a deploy
import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { runCrecFloor, summaryLine, STATE_STORE_NAME, STATE_KEY } from "../lib/crec-floor-core.mjs";
import { crecFloorRepo } from "../lib/crec-floor-db.js";
import { loadMemberMap } from "../lib/vr-ingest.js";
import { switchedEnv } from "../lib/runtime-switches.mjs";

export default async (): Promise<void> => {
  // env var > /admin engines switch > default (runtime-switches.mjs); read once per run.
  const swEnv = await switchedEnv();
  if (swEnv.CREC_FLOOR_DISABLED === "1") {
    console.log("crec-floor: disabled (CREC_FLOOR_DISABLED=1) — no-op.");
    return;
  }
  const store = getStore(STATE_STORE_NAME);
  let state: any = null;
  try { state = await store.get(STATE_KEY, { type: "json" }); }
  catch (e: any) { console.log(`crec-floor: state unreadable — starting fresh (${e?.message || e})`); }

  const { report, state: next } = await runCrecFloor({
    fetch,
    apiKey: process.env.GOVINFO_API_KEY || process.env.CONGRESS_GOV_API_KEY || "",
    repo: crecFloorRepo,
    state,
    memberMap: await loadMemberMap(),
    log: (l: string) => console.log(l),
  });
  // Every run saves when it checked and how it went (even when nothing is new),
  // so /admin can say "checked N min ago, nothing new" on a quiet or recess day.
  const saved = {
    ...(next ?? state ?? {}),
    checkedAt: report.checkedAt || new Date().toISOString(),
    lastCheck: { ok: report.errors.length === 0, upToDate: !!report.upToDate, errors: report.errors.length },
  };
  try { await store.setJSON(STATE_KEY, saved); }
  catch (e: any) { console.log(`crec-floor: state not saved — ${e?.message || e}`); }
  const line = summaryLine(report);
  console.log(line);
  for (const err of report.errors.slice(0, 10)) console.log(`crec-floor: ERROR ${err}`);
  // Up-to-date checks are not logged as rows, so the admin list shows real pulls.
  if (!report.upToDate) {
    try { await crecFloorRepo.logRun(report, line); }
    catch (e: any) { console.log(`crec-floor: run log not written — ${e?.message || e}`); }
  }
};

export const config: Config = {
  schedule: "6,36 * * * *",
};
