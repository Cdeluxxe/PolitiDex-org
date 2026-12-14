// ─────────────────────────────────────────────────────────────────────────────
// Locker re-score — scheduled cron (re-runs on every RULES_VERSION bump; now phase9-v3)
// ─────────────────────────────────────────────────────────────────────────────
// Re-reads Evidence Locker items written under an older stance-scorer rules
// version against the page they came from, keeps the new read when it differs
// (or retires an item whose page no longer reads a position on its topic), and
// recomputes each touched politician's promoted stances. All of the logic is in
// netlify/lib/locker-rescore.mjs; this file wires the production stores, the
// stated-positions database adapter and the persisted cursor.
//
// The phase9-v2 catch-up (a stored phase9-v2 cursor that resumed by position was
// not trusted) applies to phase9-v2 only — see CATCH_UP in the library. Under
// phase9-v3 (polarity, R19) a fresh ordinary pass re-scores every older-rule item.
//
// Every 5 minutes (:02, :07, … — between raw-ingest's :00/:05 runs, which also
// write the Locker), ~20 s of work per run, resumable. Was every minute; a pass
// only starts on a RULES_VERSION bump, and between bumps every run is a no-op.
// See SCHEDULES.md. When the pass is complete the
// run is a no-op until the next RULES_VERSION bump starts a fresh pass. Each run
// logs "locker-rescore: …" lines (one per changed item) and a closing summary;
// the summary is also stored with the cursor for audit.

import type { Config } from "@netlify/functions";
import { switchedEnv } from "../lib/runtime-switches.mjs";
import { getStore } from "@netlify/blobs";
import { rescoreStep, rescoreSummaryLine, RESCORE_STATE_KEY, RETIRED_STORE_NAME } from "../lib/locker-rescore.mjs";
import { loadReviewFlags, LOCKER_STORE_NAME } from "../lib/evidence-locker-core.mjs";
import { lockerEntriesFor, syncPolitician, stancePromotionEnabled, sideRatio, sideRatioText, STANCE_PROMOTION_ENV } from "../lib/stated-positions-core.mjs";
import { RAW_STORE_NAME, ROTATION_STORE_NAME } from "../lib/raw-ingest-core.mjs";
// Every locked ground-truth label (not only Talarico | cost of living): a clear
// read that contradicts one is never written to the Locker.
import { LOCKED_GROUND_TRUTH_INDEX as groundTruth } from "../lib/locked-ground-truth.mjs";
import reviewFile from "../../db/evidence-locker-review.json" with { type: "json" };

export const RUN_BUDGET_MS = 20_000;

export default async (): Promise<Response> => {
  const log = (l: string) => console.log(l);
  const started = Date.now();
  log(`locker-rescore: job start — ${new Date(started).toISOString()}`);
  const lockerStore = getStore(LOCKER_STORE_NAME);
  const rawStore = getStore(RAW_STORE_NAME);
  const stateStore = getStore(ROTATION_STORE_NAME);
  const retiredStore = getStore(RETIRED_STORE_NAME);
  const flags = loadReviewFlags(reviewFile);
  const state = await stateStore.get(RESCORE_STATE_KEY, { type: "json" }).catch(() => null);
  if (state?.complete) {
    // Finished under the current rules: rescoreStep returns at once unless the rules moved.
    const next = await rescoreStep(state, { lockerStore, rawStore, retiredStore, flags, gt: groundTruth, budgetMs: 0, log });
    if (next.complete) {
      log(`locker-rescore: job finish — pass already complete under ${next.rules_version}, 0 item(s) to re-score (${Date.now() - started}ms)`);
      return Response.json({ complete: true, rules_version: next.rules_version });
    }
  }
  let db: any = null;
  try {
    const [{ db: client }, { pdxStatedPositions }, orm, { dbAdapter }] = await Promise.all([
      import("../../db/index.js"), import("../../db/schema.js"), import("drizzle-orm"), import("../lib/stated-positions-core.mjs"),
    ]);
    db = dbAdapter(client, pdxStatedPositions, orm);
  } catch (e: any) {
    log(`locker-rescore: database unavailable — items are re-scored, promotions recompute on a later run (${e?.message || e})`);
  }
  // Kill switch: with STANCE_PROMOTION_ENABLED not "true", promotions are computed and
  // logged but no new stance is written to the live store (see syncPolitician).
  // env var > /admin switch (runtime-switches.mjs) > default; same parser.
  const promotionEnabled = stancePromotionEnabled(await switchedEnv({ log }));
  if (!promotionEnabled) log(`locker-rescore: stance promotion is OFF (${STANCE_PROMOTION_ENV} is not "true") — candidates are logged, no new stance is written to the live store`);
  const promoted: any[] = [];
  const sync = db ? async (pid: string) => {
    const r: any = await syncPolitician(pid, await lockerEntriesFor(lockerStore, pid, flags), { db, log, promotionEnabled });
    promoted.push(...(r.upserts || []), ...(r.skipped || []));
  } : null;
  const next = await rescoreStep(state, {
    lockerStore, rawStore, retiredStore, flags, gt: groundTruth, budgetMs: RUN_BUDGET_MS, log,
    // Without the database, politicians are queued so their stances recompute later.
    sync: sync ?? (async () => { throw new Error("database unavailable"); }),
    // Catch-up pass only: politicians with a live card but no Locker items are recomputed too.
    livePids: db ? () => db.activePoliticians() : undefined,
  }).catch((e: any) => { log(`locker-rescore: ERROR — ${e?.message || e}`); return state; });
  const line = rescoreSummaryLine(next);
  log(line);
  if (promoted.length) log(`locker-rescore: promotion candidates this run (${promotionEnabled ? "written" : "NOT written — kill switch"}) — ${sideRatioText(sideRatio(promoted))}`);
  try { await stateStore.setJSON(RESCORE_STATE_KEY, { ...next, summary: line }); }
  catch (e: any) { log(`locker-rescore: cursor not saved — ${e?.message || e}`); }
  log(`locker-rescore: job finish — ${next?.complete ? "pass complete" : "pass continues next run"} · politician cursor ${next?.pid_index ?? "?"} (${Date.now() - started}ms)`);
  return Response.json({ complete: next.complete, pid_index: next.pid_index, tallies: next.tallies });
};

export const config: Config = {
  schedule: "2-59/5 * * * *",
};
