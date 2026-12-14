// ─────────────────────────────────────────────────────────────────────────────
// Scheduled AIPAC PAC / United Democracy Project pull — straight from the FEC
// ─────────────────────────────────────────────────────────────────────────────
// Hourly, but it skips while the saved record is under 20 hours old (about one pull a day). Reads the two AIPAC-run committees' own filings from the OpenFEC
// API for the current and previous two-year cycle:
//   C00797670  AIPAC PAC               its gifts to candidate committees
//                                      (Schedule A line 11C) and any independent
//                                      expenditures
//   C00799031  United Democracy Project independent expenditures (Schedule E),
//                                      support / oppose as filed
// and writes ONE record to the Netlify Blobs store `aipac-fec`, key latest.json
// (shape: netlify/lib/aipac-fec-core.mjs buildRecord): every row with its FEC
// links and the as-of time, the rows matched to a PolitiDex profile BY FEC
// CANDIDATE ID ONLY (db/person-fec-ids.json), and the unmatched rows listed.
// /api/person-coverage serves a profile's rows as `aipacFec`; /admin shows the
// run in the Money card. The AIPAC Tracker chip on profiles is unchanged.
//
// Limits. About 25–30 API calls a run (a few pages of 100 per stream), in
// parallel, inside a 24-second budget (scheduled functions get 30).
//
// FAILURE NEVER WIPES. The record is written only when every stream was read
// to its end; an HTTP error, rate limit or cut-off leaves the previous record
// exactly as it was and shows on /admin.
//   AIPAC_FEC_DISABLED=1   — turn the job off without a deploy (also on /admin)
//   FEC_API_KEY            — the same Netlify env var the OpenFEC engine uses
// ─────────────────────────────────────────────────────────────────────────────
import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import idsFile from "../../db/person-fec-ids.json" with { type: "json" };
import { makeGetter } from "../lib/fec-engine-core.mjs";
import { AIPAC_FEC_STORE, AIPAC_FEC_KEY, cyclesFor, pullAipacFec, summaryLine, isRateLimit } from "../lib/aipac-fec-core.mjs";
import { switchedEnv } from "../lib/runtime-switches.mjs";
import { recordEngineHeartbeat, openHeartbeatStore } from "../lib/engine-heartbeat.mjs";

export default async (): Promise<void> => {
  const swEnv = await switchedEnv();
  if (swEnv.AIPAC_FEC_DISABLED === "1") {
    console.log("aipac-fec: disabled (AIPAC_FEC_DISABLED=1) — no-op.");
    return;
  }
  const started = new Date().toISOString();
  const hb = await openHeartbeatStore();
  const fail = async (error: string) => {
    console.log(`aipac-fec: FAILED — ${error} (previous record kept)`);
    await recordEngineHeartbeat(hb, "aipac-fec", { started, finished: new Date().toISOString(), ok: false, error, counts: {} });
  };
  const FRESH_MS = 20 * 3600_000;
  try {
    const prev: any = await getStore(AIPAC_FEC_STORE).get(AIPAC_FEC_KEY, { type: "json" });
    const asOf = prev && typeof prev.asOf === "string" ? Date.parse(prev.asOf) : NaN;
    if (Number.isFinite(asOf) && Date.now() - asOf < FRESH_MS) { console.log("aipac-fec: record is under 20 hours old — skipping."); return; }
  } catch { /* unreadable record: go on and pull */ }
  const apiKey = process.env.FEC_API_KEY || "";
  if (!apiKey) { await fail("FEC_API_KEY is not set in Netlify"); return; }
  try {
    const meter = { calls: 0, remaining: null as number | null };
    const get = makeGetter(fetch, apiKey, meter);
    const record = await pullAipacFec({ get, ids: (idsFile as any).people, cycles: cyclesFor(), meter, log: (l: string) => console.log(l) });
    await getStore(AIPAC_FEC_STORE).setJSON(AIPAC_FEC_KEY, record);
    console.log(`${summaryLine(record)} · ${meter.calls} calls`);
    await recordEngineHeartbeat(hb, "aipac-fec", {
      started, finished: new Date().toISOString(), ok: true, error: null, work: true,
      counts: { rows: record.counts.rows, matched: record.counts.matched, unmatched: record.counts.unmatched, people: record.counts.people, calls: meter.calls },
    });
  } catch (e: any) {
    const msg = String(e?.message || e).slice(0, 300);
    if (isRateLimit(msg)) {
      console.log(`aipac-fec: deferred — ${msg} (previous record kept; retries next hour)`);
      await recordEngineHeartbeat(hb, "aipac-fec", { started, finished: new Date().toISOString(), counts: {}, deferred: msg });
      return;
    }
    await fail(msg);
  }
};

export const config: Config = {
  // Hourly, but a run is skipped while the saved record is under FRESH_HOURS old,
  // so a normal day makes one real pull. A rate-limit stop is "deferred" (retried
  // next hour), not a failure.
  schedule: "37 * * * *",
};
