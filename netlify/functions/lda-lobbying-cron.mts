// ─────────────────────────────────────────────────────────────────────────────
// Scheduled LDA lobbying job — the "Lobbying" glance line for every federal member
// ─────────────────────────────────────────────────────────────────────────────
// Every 30 minutes, :08 and :38 (was every 15). Reads the public Lobbying Disclosure Act database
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
// a day or two; after that each record is refreshed about daily (REFRESH_MS)
// by reading only what was posted since the last read. LD-2 reports are filed
// quarterly, so a slower refresh without a key loses nothing.
//
// Idle skip. A Netlify Blobs cursor (rotation store, lda-lobbying-due.json) is
// checked before the database is opened. When nothing is due and the names
// file has not changed, the run logs a skip, writes the usual idle heartbeat,
// and returns. The database module is imported only when work is due (or the
// cursor is missing or unreadable — fail open).
//
// Logging. One OK / FAIL / PENDING line per person read and one summary line.
// A failure writes only the attempt; the last good record stays as it was.
//   LDA_LOBBYING_DISABLED=1   — turn the job off without a deploy
// ─────────────────────────────────────────────────────────────────────────────
import type { Config } from "@netlify/functions";
import namesFile from "../../db/person-lda-names.json" with { type: "json" };
import { runLda, summaryLine, namesSignature, nextWorkAt, shouldSkipDue, LDA_DUE_KEY } from "../lib/lda-core.mjs";
import { switchedEnv } from "../lib/runtime-switches.mjs";
import { recordEngineHeartbeat, openHeartbeatStore, HEARTBEAT_STORE_NAME } from "../lib/engine-heartbeat.mjs";
import { getStore } from "@netlify/blobs";

const names = (namesFile as any).people;

async function dueStore() {
  try { return getStore(HEARTBEAT_STORE_NAME); }
  catch { return null; }
}

async function readDueCursor(store: any) {
  if (!store) return null;
  try { return await store.get(LDA_DUE_KEY, { type: "json" }); }
  catch { return null; }
}

async function writeDueCursor(store: any, cursor: any, log: (l: string) => void) {
  if (!store || typeof store.setJSON !== "function") return;
  try { await store.setJSON(LDA_DUE_KEY, cursor); }
  catch (e: any) { log(`lda-lobbying: due cursor not saved — ${e?.message || e}`); }
}

export default async (): Promise<void> => {
  // env var > /admin engines switch > default (runtime-switches.mjs); read once per run.
  const swEnv = await switchedEnv();
  if (swEnv.LDA_LOBBYING_DISABLED === "1") {
    console.log("lda-lobbying: disabled (LDA_LOBBYING_DISABLED=1) — no-op.");
    return;
  }
  const started = new Date().toISOString();
  const nowMs = Date.now();
  const namesSig = namesSignature(names);
  const store = await dueStore();
  const cursor = await readDueCursor(store);
  if (shouldSkipDue(cursor, { namesSig, nowMs })) {
    // Nothing to read, and the names file is unchanged: do not open the database.
    console.log(`lda-lobbying: nothing due until ${cursor.nextDueAt} — skipping database.`);
    await recordEngineHeartbeat(await openHeartbeatStore(), "lda-lobbying", {
      started, finished: new Date().toISOString(),
      ok: true, error: null,
      counts: { attempted: 0, ok: 0, failed: 0, pending: 0, calls: 0, ms: Date.now() - Date.parse(started) },
      work: false,
    });
    return;
  }
  const { ldaRepo } = await import("../lib/lda-db.js");
  let report: any;
  try {
    report = await runLda({ names, repo: ldaRepo, fetch, apiKey: process.env.LDA_API_KEY || "", log: (l: string) => console.log(l) });
  } catch (e: any) {
    // The queue could not be read (database down). Nothing was written.
    console.log(`lda-lobbying: run aborted — ${e?.message || e}`);
    await recordEngineHeartbeat(await openHeartbeatStore(), "lda-lobbying", { started, finished: new Date().toISOString(), ok: false, error: `run aborted — ${e?.message || e}`, counts: {} });
    return;
  }
  try {
    const state = await ldaRepo.listState();
    await writeDueCursor(store, {
      nextDueAt: new Date(nextWorkAt(Object.keys(names).sort(), state, Date.now())).toISOString(),
      namesSig,
      updatedAt: new Date().toISOString(),
    }, (l) => console.log(l));
  } catch (e: any) {
    console.log(`lda-lobbying: due cursor not saved — ${e?.message || e}`);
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
  schedule: "8,38 * * * *",
};
