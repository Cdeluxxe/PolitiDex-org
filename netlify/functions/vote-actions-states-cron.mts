// ─────────────────────────────────────────────────────────────────────────────
// State legislature roll calls (Open States) — scheduled, every 20 minutes (:13/:33/:53)
// ─────────────────────────────────────────────────────────────────────────────
// The state lane of the action layer: netlify/lib/vote-actions-states.ts reads
// floor roll calls from the Open States API v3 and writes raw member votes into
// pdx_vote_actions (jurisdiction = the state code) through the same repo upsert
// as the federal vote-actions cron. Nothing public shows them yet: no
// pdx_action_bills row is written for a state bill, so the publish gate holds
// them, and every federal reader filters jurisdiction = 'us'.
//
// OFF BY DEFAULT. Runs only when the engines-dashboard switch
// PDX_STATE_VOTES_ENABLED is on ("1"; or the same Netlify env var) AND the
// Netlify env var OPENSTATES_API_KEY is set (free key:
// https://open.pluralpolicy.com/accounts/profile/). Off → a logged no-op that
// writes nothing. On without a key → no request is sent; the run record says so.
//
// Also configurable:
//   PDX_STATE_VOTES_DAILY_REQUESTS  dashboard switch, requests per UTC day (default 200; free keys allow 250)
//   PDX_STATE_VOTES_STATES          Netlify env only: "ga,pa,ny" to work only those states (default all 50)
//
// Writes: pdx_vote_actions rows; Blobs "state-votes" (cursor + daily request
// ledger, strong consistency, conditional writes); Blobs "raw-state-votes"
// (each roll call's unmodified Open States payload, the row's raw_ref); and the
// engine-heartbeat/state-votes.json run record the /admin dashboard reads.
import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { voteActionsRepo } from "../lib/vote-actions-db.js";
import {
  runStatesLane, STATES_STORE_NAME, STATES_DOC_KEY, RAW_STATE_VOTES_STORE_NAME, statesFromEnv, dailyLimitFromEnv, lanePids, dayKey,
} from "../lib/vote-actions-states.js";
import { recordEngineHeartbeat, openHeartbeatStore } from "../lib/engine-heartbeat.mjs";
import { switchedEnv } from "../lib/runtime-switches.mjs";
import personMapFile from "../../db/openstates-person-map-2026-12.json" with { type: "json" };

export default async (): Promise<void> => {
  const started = new Date().toISOString();
  const env = await switchedEnv();
  if (env.PDX_STATE_VOTES_ENABLED !== "1") {
    console.log("vote-actions-states: off (PDX_STATE_VOTES_ENABLED is not on) — no-op.");
    return;
  }
  const apiKey = process.env.OPENSTATES_API_KEY || null;
  const store = getStore({ name: STATES_STORE_NAME, consistency: "strong" });
  let rawStore: any = null;
  try { rawStore = getStore(RAW_STATE_VOTES_STORE_NAME); }
  catch (e: any) { console.log(`vote-actions-states: raw store unavailable — rows only this run (${e?.message || e})`); }

  let summary: any = null, doc: any = null, err: string | null = null;
  try {
    ({ summary, doc } = await runStatesLane({
      apiKey,
      fetch,
      docs: {
        async load() {
          const r: any = await store.getWithMetadata(STATES_DOC_KEY, { type: "json" });
          return { doc: r ? r.data : null, etag: r ? r.etag || null : null };
        },
        async save(d, etag) {
          const w: any = await store.setJSON(STATES_DOC_KEY, d, etag ? { onlyIfMatch: etag } : { onlyIfNew: true });
          if (w && w.modified === false) return { ok: false, etag };
          return { ok: true, etag: w?.etag ?? null };
        },
      },
      upsertVotes: (rows) => voteActionsRepo.upsertVotes(rows),
      rawStore,
      personMap: (personMapFile as any).people || {},
      states: statesFromEnv(process.env.PDX_STATE_VOTES_STATES),
      dailyLimit: dailyLimitFromEnv(env.PDX_STATE_VOTES_DAILY_REQUESTS),
    }));
  } catch (e: any) {
    err = String(e?.message || e);
    console.log(`vote-actions-states: run failed — ${err}`);
  }
  const noKey = !apiKey;
  const ok = !err && !noKey && !!summary && !summary.errors.length;
  await recordEngineHeartbeat(await openHeartbeatStore(), "state-votes", {
    started, finished: new Date().toISOString(), ok,
    error: err || (noKey ? "OPENSTATES_API_KEY is not set in Netlify" : summary?.errors?.[0] || null),
    work: !!summary && summary.rolls > 0,
    counts: {
      requests: summary?.requests ?? 0, rolls: summary?.rolls ?? 0, rows: summary?.rows ?? 0, inserted: summary?.inserted ?? 0,
      // Requests spent TODAY (UTC day, when Open States resets): a ledger still
      // on yesterday's date means none spent today yet.
      mapped_rows: summary?.mapped_rows ?? 0, budget_used: doc && doc.budget?.day === dayKey(new Date()) ? doc.budget.used : 0,
      budget_limit: dailyLimitFromEnv(env.PDX_STATE_VOTES_DAILY_REQUESTS),
      states_visited: doc ? Object.keys(doc.states).length : 0, legislators_found: doc ? lanePids(doc).length : 0,
      no_key: noKey ? 1 : 0,
    },
  });
};

// Every 20 minutes (was 10): 72 runs × 3 requests = 216 a day, enough for the
// 200-a-day default budget (free keys allow 250). Off by default, so most runs
// are a logged no-op.
export const config: Config = {
  schedule: "13,33,53 * * * *",
};
