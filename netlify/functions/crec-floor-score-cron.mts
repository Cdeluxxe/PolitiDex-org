// ─────────────────────────────────────────────────────────────────────────────
// Congressional Record floor remarks — LOG-ONLY stance scoring pass
// ─────────────────────────────────────────────────────────────────────────────
// Every 20 minutes, offset 10 minutes from the floor-speech ingest
// (crec-floor-cron). Reads remarks stored since its cursor (Blobs
// "crec-floor-score-state"), runs the existing stance scorer on each linked
// remark's raw text, and LOGS the candidates. Logic: netlify/lib/crec-floor-score.mjs.
//
// Writes nothing but its own cursor and latest summary: no stance store, no
// Evidence Locker, no ground-truth file, no change to any stored remark. A
// separate job, so a scoring failure can never block or alter the ingest.
//   CREC_SCORE_DISABLED=1   — turn the pass off without a deploy
import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { runCrecScore, scoreSummaryLine, SCORE_STATE_STORE, SCORE_STATE_KEY } from "../lib/crec-floor-score.mjs";
import { crecScoreRepo } from "../lib/crec-floor-score-db.js";

export default async (): Promise<void> => {
  if (process.env.CREC_SCORE_DISABLED === "1") {
    console.log("crec-score: disabled (CREC_SCORE_DISABLED=1) — no-op.");
    return;
  }
  const store = getStore(SCORE_STATE_STORE);
  let state: any = null;
  try { state = await store.get(SCORE_STATE_KEY, { type: "json" }); }
  catch (e: any) { console.log(`crec-score: state unreadable — starting from the first remark (${e?.message || e})`); }

  const { report, state: next } = await runCrecScore({ repo: crecScoreRepo, state, log: (l: string) => console.log(l) });
  const line = scoreSummaryLine(report);
  console.log(line);
  // Keep the last summary that actually scored something, so the admin note
  // shows the latest real pass rather than an idle "0 scored" check.
  const latest = report.read > 0 || report.errors > 0 ? { ...report, ranAt: new Date().toISOString(), summary: line } : state?.latest || null;
  try { await store.setJSON(SCORE_STATE_KEY, { ...next, latest, checkedAt: new Date().toISOString() }); }
  catch (e: any) { console.log(`crec-score: state not saved — ${e?.message || e}`); }
};

export const config: Config = {
  schedule: "10,30,50 * * * *",
};
