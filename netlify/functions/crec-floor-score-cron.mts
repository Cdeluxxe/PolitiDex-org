// ─────────────────────────────────────────────────────────────────────────────
// Congressional Record floor remarks — stance scoring + Evidence Locker promotion
// ─────────────────────────────────────────────────────────────────────────────
// Every 30 minutes, :16 and :46, 10 minutes after the floor-speech ingest
// (crec-floor-cron, :06/:36), off raw-ingest's 5-minute marks (both write the Locker). Reads remarks stored since its cursor (Blobs
// "crec-floor-score-state"), runs the existing stance scorer on each linked
// remark's raw text and logs the candidates (netlify/lib/crec-floor-score.mjs).
//
// Clear candidates are then promoted into the Evidence Locker through the same
// writer and thresholds as campaign-page candidates (crec-floor-promote.mjs).
// The locked ground-truth index and the review-flags file are read only; no
// ground-truth file is written and no stored remark is changed. A separate job,
// so a scoring or promotion failure can never block or alter the ingest.
//   CREC_SCORE_DISABLED=1    — turn the whole pass off without a deploy
//   CREC_PROMOTE_DISABLED=1  — score and log only (no Locker writes)
import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { runCrecScore, scoreSummaryLine, SCORE_STATE_STORE, SCORE_STATE_KEY } from "../lib/crec-floor-score.mjs";
import { makePromoter } from "../lib/crec-floor-promote.mjs";
import { crecScoreRepo } from "../lib/crec-floor-score-db.js";
import { loadReviewFlags, LOCKER_STORE_NAME } from "../lib/evidence-locker-core.mjs";
import { LOCKED_GROUND_TRUTH_INDEX } from "../lib/locked-ground-truth.mjs";
import reviewFile from "../../db/evidence-locker-review.json" with { type: "json" };
import { switchedEnv } from "../lib/runtime-switches.mjs";

// Recently promoted items kept for the admin card's "wrong read" flag list.
const RECENT_PROMOTED_MAX = 40;

export default async (): Promise<void> => {
  // env var > /admin engines switch > default (runtime-switches.mjs); read once per run.
  const swEnv = await switchedEnv();
  if (swEnv.CREC_SCORE_DISABLED === "1") {
    console.log("crec-score: disabled (CREC_SCORE_DISABLED=1) — no-op.");
    return;
  }
  const store = getStore(SCORE_STATE_STORE);
  let state: any = null;
  try { state = await store.get(SCORE_STATE_KEY, { type: "json" }); }
  catch (e: any) { console.log(`crec-score: state unreadable — starting from the first remark (${e?.message || e})`); }

  let promote: any = null;
  if (swEnv.CREC_PROMOTE_DISABLED === "1") console.log("crec-promote: disabled (CREC_PROMOTE_DISABLED=1) — scoring is log only this run.");
  else {
    try {
      promote = makePromoter({ store: getStore(LOCKER_STORE_NAME), gt: LOCKED_GROUND_TRUTH_INDEX, flags: loadReviewFlags(reviewFile), log: (l: string) => console.log(l) });
    } catch (e: any) { console.log(`crec-promote: unavailable this run — ${e?.message || e}; scoring is log only`); }
  }

  const { report, state: next } = await runCrecScore({ repo: crecScoreRepo, state, promote, log: (l: string) => console.log(l) });
  const line = scoreSummaryLine(report);
  console.log(line);
  const { promotedItems, ...counts } = report;
  // Keep the last summary that actually scored something, so the admin note
  // shows the latest real pass rather than an idle "0 scored" check.
  const latest = report.read > 0 || report.errors > 0 ? { ...counts, ranAt: new Date().toISOString(), summary: line } : state?.latest || null;
  const recentPromoted = [...[...(promotedItems || [])].reverse().map((p: any) => ({ ...p, promotedAt: new Date().toISOString() })), ...(state?.recentPromoted || [])].slice(0, RECENT_PROMOTED_MAX);
  try { await store.setJSON(SCORE_STATE_KEY, { ...next, latest, recentPromoted, checkedAt: new Date().toISOString() }); }
  catch (e: any) { console.log(`crec-score: state not saved — ${e?.message || e}`); }
};

export const config: Config = {
  schedule: "16,46 * * * *",
};
