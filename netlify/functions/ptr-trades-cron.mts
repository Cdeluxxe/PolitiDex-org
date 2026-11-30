// ─────────────────────────────────────────────────────────────────────────────
// Scheduled STOCK Act trades job — "Trades in office" for every federal member
// ─────────────────────────────────────────────────────────────────────────────
// Daily. Reads the House Clerk's PTR filing indexes (2025 onward) and the
// Senate eFD search for every sitting member on db/person-ptr-roster.json,
// reads each periodic transaction report it has not read before, and writes
// ONE record per person to pdx_ptr_trades (shape: netlify/lib/ptr-core.mjs
// buildRecord) — trades since Jan 1, 2025, the 20 most recent, ranges as
// printed. /api/person-coverage serves it as `trades`.
//
// Limits. A scheduled function gets 30 seconds; the run stops starting new
// filings after 22. Read filings are cached by id, so the first runs work
// through the backlog and each later run only reads the day's new filings.
// A person with filings still unread is logged PENDING and left as they were.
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

export default async (): Promise<void> => {
  if (process.env.PTR_TRADES_DISABLED === "1") {
    console.log("ptr-trades: disabled (PTR_TRADES_DISABLED=1) — no-op.");
    return;
  }
  let report: any;
  try {
    report = await runPtr({ roster: (rosterFile as any).people, fetch, repo: ptrRepo, pdfItems, log: (l: string) => console.log(l) });
  } catch (e: any) {
    // The filing cache could not be read (database down). Nothing was written.
    console.log(`ptr-trades: run aborted — ${e?.message || e}`);
    return;
  }
  console.log(summaryLine(report));
  for (const err of report.errors.slice(0, 10)) console.log(`ptr-trades: ERROR ${err}`);
};

export const config: Config = {
  schedule: "@daily",
};
