// ─────────────────────────────────────────────────────────────────────────────
// Scheduled LDA lobbying job — the "Lobbying" glance line for every federal member
// ─────────────────────────────────────────────────────────────────────────────
// Every minute. Reads the public Lobbying Disclosure Act database
// (lda.gov/api/v1/filings) for each sitting member in db/person-lda-names.json
// and writes ONE record per person to pdx_lda_lobbying (shape:
// netlify/lib/lda-core.mjs buildRecord): the current cycle's LD-2 reports whose
// lobbyists list a covered position naming the member's office, the top
// clients (by reported amount when the filings carry one, else by reports) and
// the issues most often listed. /api/person-coverage serves it as `lobbying`.
//
// Limits. Without a key the API allows about 15 requests a minute, so a run
// makes at most 5, about 4 seconds apart, and stops at once on HTTP 429. With
// LDA_API_KEY (free from lda.gov) a run makes up to 25. A long crawl is saved
// between runs and resumed. The first full pass over all members takes about
// a day; after that each record is refreshed daily by reading only what was
// posted since the last read. Runs with nothing due exit after one query.
//
// Logging. One OK / FAIL / PENDING line per person read and one summary line.
// A failure writes only the attempt; the last good record stays as it was.
//   LDA_LOBBYING_DISABLED=1   — turn the job off without a deploy
// ─────────────────────────────────────────────────────────────────────────────
import type { Config } from "@netlify/functions";
import namesFile from "../../db/person-lda-names.json" with { type: "json" };
import { runLda, summaryLine } from "../lib/lda-core.mjs";
import { ldaRepo } from "../lib/lda-db.js";
import { switchedEnv } from "../lib/runtime-switches.mjs";
import { recordEngineHeartbeat, openHeartbeatStore } from "../lib/engine-heartbeat.mjs";

export default async (): Promise<void> => {
  // env var > /admin engines switch > default (runtime-switches.mjs); read once per run.
  const swEnv = await switchedEnv();
  if (swEnv.LDA_LOBBYING_DISABLED === "1") {
    console.log("lda-lobbying: disabled (LDA_LOBBYING_DISABLED=1) — no-op.");
    return;
  }
  const started = new Date().toISOString();
  let report: any;
  try {
    report = await runLda({ names: (namesFile as any).people, repo: ldaRepo, fetch, apiKey: process.env.LDA_API_KEY || "", log: (l: string) => console.log(l) });
  } catch (e: any) {
    // The queue could not be read (database down). Nothing was written.
    console.log(`lda-lobbying: run aborted — ${e?.message || e}`);
    await recordEngineHeartbeat(await openHeartbeatStore(), "lda-lobbying", { started, finished: new Date().toISOString(), ok: false, error: `run aborted — ${e?.message || e}`, counts: {} });
    return;
  }
  // Run record for /admin (engine-heartbeat/lda-lobbying.json). A run with nothing due
  // (attempted 0) is normal: it still moves last_finished but not last_work_at.
  await recordEngineHeartbeat(await openHeartbeatStore(), "lda-lobbying", {
    started, finished: new Date().toISOString(),
    ok: !(report.attempted > 0 && report.ok === 0 && report.pending === 0 && report.failed > 0),
    error: report.errors?.[0] || (report.failed ? `${report.failed} of ${report.attempted} reads failed` : null),
    counts: { attempted: report.attempted, ok: report.ok, failed: report.failed, pending: report.pending, calls: report.calls, ms: report.ms },
    work: report.attempted > 0,
  });
  if (report.attempted) console.log(summaryLine(report));
  for (const err of report.errors.slice(0, 10)) console.log(`lda-lobbying: ERROR ${err}`);
};

export const config: Config = {
  schedule: "* * * * *",
};
