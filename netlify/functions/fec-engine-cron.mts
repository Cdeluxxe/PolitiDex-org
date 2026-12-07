// ─────────────────────────────────────────────────────────────────────────────
// Scheduled OpenFEC engine — campaign money for every mapped roster person
// ─────────────────────────────────────────────────────────────────────────────
// Every 10 minutes (:04, :14, …; was every 6). Takes the next RUN_MAX_PEOPLE (8) people off the queue —
// never-pulled first, then the oldest attempt — and pulls the current cycle
// from the OpenFEC API for each: candidate totals, Schedule A committee gifts,
// Schedule E independent expenditures and Schedule B spending categories. Each
// person becomes ONE record in pdx_fec_money (shape: fec-engine-core.mjs
// buildRecord), served as the `fec` field of /api/person-coverage.
//
// Limits. A person costs 5–7 API calls, so a run makes at most ~56 and an hour
// at most ~340 — inside OpenFEC's 1,000 calls/hour per key (shared with the
// daily aipac-fec pull). The run stops
// starting new people after a 20-second budget (scheduled functions get 30)
// or when the key's remaining rate-limit drops below 10. The ~530 mapped
// people cycle through in about 11 hours, so each record refreshes about twice
// a day — FEC posts new filings about daily, so more often re-reads unchanged data.
//
// Logging. One summary line per run plus one line per person (ok / no data /
// FAILED), and one pdx_fec_runs row. A failure writes only the attempt; the
// person's previous good record is left exactly as it was.
//   FEC_ENGINE_DISABLED=1   — turn the job off without a deploy
// ─────────────────────────────────────────────────────────────────────────────
import type { Config } from "@netlify/functions";
import idsFile from "../../db/person-fec-ids.json" with { type: "json" };
import { runEngine, summaryLine } from "../lib/fec-engine-core.mjs";
import { fecEngineRepo } from "../lib/fec-engine-db.js";
import { switchedEnv } from "../lib/runtime-switches.mjs";

export default async (): Promise<void> => {
  // env var > /admin engines switch > default (runtime-switches.mjs); read once per run.
  const swEnv = await switchedEnv();
  if (swEnv.FEC_ENGINE_DISABLED === "1") {
    console.log("fec-engine: disabled (FEC_ENGINE_DISABLED=1) — no-op.");
    return;
  }
  let report: any;
  try {
    report = await runEngine({
      ids: (idsFile as any).people,
      repo: fecEngineRepo,
      fetch,
      apiKey: process.env.FEC_API_KEY || "",
      log: (l: string) => console.log(l),
    });
  } catch (e: any) {
    // The queue itself could not be read (database down). Nothing was written.
    console.log(`fec-engine: run aborted before any pull — ${e?.message || e}`);
    return;
  }
  const line = summaryLine(report);
  console.log(line);
  for (const err of report.errors.slice(0, 10)) console.log(`fec-engine: ERROR ${err}`);
  try { await fecEngineRepo.logRun(report, line); }
  catch (e: any) { console.log(`fec-engine: run log not written — ${e?.message || e}`); }
};

export const config: Config = {
  schedule: "4-59/10 * * * *",
};
