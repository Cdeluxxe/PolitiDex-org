// ─────────────────────────────────────────────────────────────────────────────
// Evidence Locker baseline counts — out-of-band refresh (background, 15-minute limit)
// ─────────────────────────────────────────────────────────────────────────────
// The per-issue baseline counts ("pid|topic" → { strong, weak }) order the
// raw-ingest rotation and mark filled pairs. Counting them reads EVERY Locker
// item; by Dec 18, 2026 that scan took 47-58 s. It used to run inside
// raw-ingest-cron whenever the cached doc was older than 30 minutes, and that
// run then died at "raw-ingest: step — reading baseline counts (cache)".
//
// raw-ingest-cron now only reads the cached doc (bounded, stale allowed). When
// the doc is stale, missing or slow, it writes a small request doc in the
// rotation store and POSTs here. This function answers 202 at once and, in the
// background, rescans the Locker and saves a fresh cache doc. A background
// claim keeps two refreshes from scanning at the same time; a fresh cache is
// left alone. Nothing else is written.
import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import {
  refreshBaselineCountsInBackground, loadReviewFlags, LOCKER_STORE_NAME, BASELINE_REFRESH_REQUEST_KEY,
} from "../lib/evidence-locker-core.mjs";
import { ROTATION_STORE_NAME } from "../lib/raw-ingest-core.mjs";
import reviewFile from "../../db/evidence-locker-review.json" with { type: "json" };

export async function handle(deps: { lockerStore?: any; rotationStore?: any; log?: (l: string) => void; now?: () => Date; force?: boolean } = {}) {
  const log = deps.log ?? ((l: string) => console.log(l));
  const started = Date.now();
  const lockerStore = deps.lockerStore ?? getStore(LOCKER_STORE_NAME);
  const rotationStore = deps.rotationStore ?? getStore(ROTATION_STORE_NAME);
  let request: any = null;
  try { request = await rotationStore.get(BASELINE_REFRESH_REQUEST_KEY, { type: "json" }); } catch { request = null; }
  log(`baseline-refresh: job start — ${request?.requested_at ? `requested ${request.requested_at} (${request.reason || "?"})` : "no pending request doc"}`);
  const r: any = await refreshBaselineCountsInBackground(lockerStore, rotationStore, {
    flags: loadReviewFlags(reviewFile), log, ...(deps.now ? { now: deps.now } : {}), force: !!deps.force,
  }).catch((e: any) => ({ refreshed: false, why: `error — ${e?.message || e}`, ms: Date.now() - started }));
  log(`baseline-refresh: job finish — ${r.refreshed ? `cache refreshed (${r.pairs} pair(s), scan ${r.ms}ms)` : `skipped: ${r.why}`} · ${Date.now() - started}ms`);
  return r;
}

export default async (): Promise<void> => { await handle(); };

export const config: Config = {
  background: true,
};
