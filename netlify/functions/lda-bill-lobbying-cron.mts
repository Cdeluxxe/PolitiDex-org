// ─────────────────────────────────────────────────────────────────────────────
// Scheduled LDA bill lobbying job — "Lobbying reports that name this bill"
// ─────────────────────────────────────────────────────────────────────────────
// At :26 and :56. Reads the public Lobbying Disclosure Act database
// (lda.gov/api/v1/filings) for each federal bill and resolution with a page —
// the hand-built pages in db/bill-docs.json and the generated pages the
// vote-actions job keeps in Blobs "bill-pages" — and writes ONE record per bill
// to Blobs "bill-lobbying" under the page's own key (us/<congress>/<number>;
// shape: netlify/lib/lda-bill-core.mjs buildRecord). The /b/ page prints it
// (share-preview.ts billLobbyingBlock) and prints nothing when there is none.
// The person-level LDA job (lda-lobbying-cron.mts) is separate and unchanged.
//
// Limits. Without a key the API allows about 15 requests a minute, so a run
// makes at most 5, about 4 seconds apart, and stops at once on HTTP 429. With
// LDA_API_KEY (free from lda.gov) a run makes up to 25. A long read is saved
// between runs and resumed. Most bills take one request; a bill named in more
// than 40 pages of filings keeps the newest and says the list is partial. The
// first pass over every bill takes a few days without a key. After that each
// record is refreshed every 2 days in the ~7 weeks after a quarter ends (when
// LD-2 reports arrive), weekly otherwise, monthly for a finished Congress.
//
// Writes ONLY Blobs "bill-lobbying". No database, no score, stance, Evidence
// Locker, ground-truth or publish step is read or written.
//   LDA_BILL_LOBBYING_DISABLED=1 — turn the job off without a deploy
// ─────────────────────────────────────────────────────────────────────────────
import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import billDocsFile from "../../db/bill-docs.json" with { type: "json" };
import { runBillLda, summaryLine, sectionBills, docKeyFromPageKey, STORE_NAME } from "../lib/lda-bill-core.mjs";
import { switchedEnv } from "../lib/runtime-switches.mjs";
import { recordEngineHeartbeat, openHeartbeatStore } from "../lib/engine-heartbeat.mjs";
import { BILL_PAGES_STORE, BILL_PAGES_PREFIX } from "../lib/sitemap-bill-pages.ts";

const HAND_BUILT = Object.keys((billDocsFile as any).docs || {});

async function generatedPageKeys(log: (l: string) => void): Promise<string[]> {
  try {
    const res: any = await getStore(BILL_PAGES_STORE).list({ prefix: BILL_PAGES_PREFIX });
    return (res?.blobs || []).map((b: { key: string }) => docKeyFromPageKey(b.key)).filter(Boolean) as string[];
  } catch (e: any) {
    log(`lda-bill-lobbying: generated pages not listed — ${e?.message || e}; hand-built pages only this run`);
    return [];
  }
}

export default async (): Promise<void> => {
  const swEnv = await switchedEnv();
  if (swEnv.LDA_BILL_LOBBYING_DISABLED === "1") {
    console.log("lda-bill-lobbying: disabled (LDA_BILL_LOBBYING_DISABLED=1) — no-op.");
    return;
  }
  const started = new Date().toISOString();
  const log = (l: string) => console.log(l);
  const bills = sectionBills([...HAND_BUILT, ...(await generatedPageKeys(log))]);
  let report: any;
  try {
    report = await runBillLda({ bills, store: getStore(STORE_NAME), fetch, apiKey: process.env.LDA_API_KEY || "", log });
  } catch (e: any) {
    console.log(`lda-bill-lobbying: run aborted — ${e?.message || e}`);
    await recordEngineHeartbeat(await openHeartbeatStore(), "lda-bill-lobbying", { started, finished: new Date().toISOString(), ok: false, error: `run aborted — ${e?.message || e}`, counts: {} });
    return;
  }
  await recordEngineHeartbeat(await openHeartbeatStore(), "lda-bill-lobbying", {
    started, finished: new Date().toISOString(),
    ok: !(report.attempted > 0 && report.ok === 0 && report.pending === 0 && report.failed > 0),
    error: report.errors?.[0] || (report.failed ? `${report.failed} of ${report.attempted} reads failed` : null),
    counts: { bills: report.bills, due: report.due, attempted: report.attempted, ok: report.ok, failed: report.failed, pending: report.pending, calls: report.calls, ms: report.ms },
    work: report.attempted > 0,
  });
  console.log(summaryLine(report));
  for (const err of report.errors.slice(0, 10)) console.log(`lda-bill-lobbying: ERROR ${err}`);
};

export const config: Config = {
  schedule: "26,56 * * * *",
};
