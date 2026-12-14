// ─────────────────────────────────────────────────────────────────────────────
// Scheduled STOCK Act trades job — "Trades in office" for every federal member
// ─────────────────────────────────────────────────────────────────────────────
// Every 2 hours at :18 (was hourly). Reads the House Clerk's PTR filing indexes (2025 onward) and the
// Senate eFD search for every sitting member on db/person-ptr-roster.json,
// reads each periodic transaction report it has not read before, and writes
// ONE record per person to pdx_ptr_trades (shape: netlify/lib/ptr-core.mjs
// buildRecord) — trades since Jan 1, 2025, the 20 most recent, ranges as
// printed. /api/person-coverage serves it as `trades`.
//
// Limits. A scheduled function gets 30 seconds; the run stops starting new
// filings after 22, gives a read under way 3 more (every request has a
// deadline), then writes all records in a few batched statements. Read
// filings are cached by id, so the first runs work through the backlog
// (~1,060 electronic filings since Jan 2025, most of them in one run) and
// each later run only reads new filings. Every 2 hours, not daily, so a new
// filing (members have 30–45 days to file) shows within about 2 hours and a
// throttled eFD session is picked up again the same morning, not the next day. A person with filings still unread is logged PENDING and left as
// they were.
//
// Logging. One OK / FAIL / PENDING line per person and one summary line.
// A failed source or filing writes only the attempt; the last good record
// stays exactly as it was.
//   PTR_TRADES_DISABLED=1   — turn the job off without a deploy
// ─────────────────────────────────────────────────────────────────────────────
import type { Config } from "@netlify/functions";
import rosterFile from "../../db/person-ptr-roster.json" with { type: "json" };
import { runPtr, summaryLine } from "../lib/ptr-core.mjs";
import { pdfItems } from "../lib/ptr-pdf.mjs";
import { ptrRepo } from "../lib/ptr-db.js";
import { switchedEnv } from "../lib/runtime-switches.mjs";
import { recordEngineHeartbeat, openHeartbeatStore } from "../lib/engine-heartbeat.mjs";

export default async (): Promise<void> => {
  // env var > /admin engines switch > default (runtime-switches.mjs); read once per run.
  const swEnv = await switchedEnv();
  if (swEnv.PTR_TRADES_DISABLED === "1") {
    console.log("ptr-trades: disabled (PTR_TRADES_DISABLED=1) — no-op.");
    return;
  }
  const started = new Date().toISOString();
  let report: any;
  try {
    report = await runPtr({ roster: (rosterFile as any).people, fetch, repo: ptrRepo, pdfItems, log: (l: string) => console.log(l) });
  } catch (e: any) {
    // The filing cache could not be read (database down). Nothing was written.
    console.log(`ptr-trades: run aborted — ${e?.message || e}`);
    await recordEngineHeartbeat(await openHeartbeatStore(), "ptr-trades", { started, finished: new Date().toISOString(), ok: false, error: `run aborted — ${e?.message || e}`, counts: {} });
    return;
  }
  console.log(summaryLine(report));
  // Run record for /admin (engine-heartbeat/ptr-trades.json); best-effort, never fails the run.
  await recordEngineHeartbeat(await openHeartbeatStore(), "ptr-trades", {
    started, finished: new Date().toISOString(),
    ok: !(report.checked > 0 && report.ok === 0 && report.failed > 0),
    error: report.errors?.[0] || (report.failed ? `${report.failed} of ${report.checked} people failed` : null),
    counts: { checked: report.checked, ok: report.ok, failed: report.failed, pending: report.pending, trades: report.trades, filingsRead: report.filingsRead, ms: report.ms },
    work: report.checked > 0,
  });
  for (const err of report.errors.slice(0, 10)) console.log(`ptr-trades: ERROR ${err}`);
};

export const config: Config = {
  schedule: "18 */2 * * *",
};
