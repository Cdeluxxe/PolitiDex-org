// ─────────────────────────────────────────────────────────────────────────────
// Voting Record — mapping catch-up for unmapped House + Senate bills (:28 and :58)
// ─────────────────────────────────────────────────────────────────────────────
// Each run takes up to 25 House and Senate bills of the current Congress that have
// no issue mapping, newest vote first. It replaces a placeholder title ("H.R. 4758",
// "Roll call 310") with the real title + summary vote-actions-cron already
// stored, and re-runs the existing suggester. A suggestion at or above the
// shared cutoff (default 70) is approved automatically; below it, it waits in the
// review queue (GET /api/vr-ingest/proposals). Logic: netlify/lib/vr-mapping-catchup.ts.
//
// Why its own job: vr-derive-cron deliberately never proposes or approves (its
// tests pin that), and vr-ingest-cron spends its 30 s on the ingest + reconcile.
// This runs three minutes before each derive tick (:28/:58, derive at :31/:01),
// and :28 is five minutes after vote-actions (:23) stores new roll calls, so a
// bill approved here has its member votes derived at once. See SCHEDULES.md.
//
// Needs no API key — it reads only what the ingest and vote-actions stored.
// State (Blobs "vr-config"):
//   catchup-state          { ledger, pendingPacks } — bills already tried with
//                          the same text (skipped until it changes), and members
//                          whose offline pack still needs rewriting
//   catchup-runs/latest    the last run's summary, incl. placeholderPending —
//                          the bills still waiting on a real title
// Configuration:
//   VR_CATCHUP_DISABLED=1          turn the job off without a deploy
//   VR_CATCHUP_LIMIT               bills per run (default 25)
//   VR_CATCHUP_BUDGET_MS           time budget (default 22000)
//   VR_INGEST_CONGRESS             the current Congress (default 119)
//   VR_AUTO_APPROVE=0              keep every suggestion in the review queue
//   VR_AUTO_APPROVE_MIN_CONFIDENCE the auto-approve cutoff (default 70, 50..100)
import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { runCatchup, CATCHUP_LIMIT } from "../lib/vr-mapping-catchup.js";
import { catchupRepo } from "../lib/vr-mapping-catchup-db.js";
import { autoApproveEnabled, autoApproveMinConfidence } from "../lib/vr-auto-approve.js";
import { drainPacks, mergePending } from "../lib/vr-derive.js";
import { resetMappingVersionMemo, writeMemberPack } from "../lib/vr-pack.js";
import { switchedEnv } from "../lib/runtime-switches.mjs";
import { ingestCongress } from "../lib/vr-ingest-run.js";

const STATE_KEY = "catchup-state";
const SUMMARY_KEY = "catchup-runs/latest";
const PACK_SHARE_MS = 8000;

export default async (): Promise<Response> => {
  const started = Date.now();
  // env var > /admin engines switch > default (runtime-switches.mjs); read once per run.
  const swEnv = await switchedEnv();
  if (swEnv.VR_CATCHUP_DISABLED === "1") {
    console.log("vr-mapping-catchup-cron: disabled (VR_CATCHUP_DISABLED=1) — no-op.");
    return new Response(JSON.stringify({ skipped: "VR_CATCHUP_DISABLED=1" }), { status: 200 });
  }
  const deadline = started + Math.max(5000, Number(process.env.VR_CATCHUP_BUDGET_MS || 22000));

  // An unreadable state is not an empty one: the run goes ahead but saves nothing.
  let store: any = null;
  let stateReadable = false;
  let state: { ledger: Record<string, string>; pendingPacks: string[] } = { ledger: {}, pendingPacks: [] };
  try {
    store = getStore("vr-config");
    const got: any = await store.get(STATE_KEY, { type: "json" });
    if (got && typeof got === "object") {
      state = {
        ledger: got.ledger && typeof got.ledger === "object" ? got.ledger : {},
        pendingPacks: Array.isArray(got.pendingPacks) ? got.pendingPacks : [],
      };
    }
    stateReadable = true;
  } catch (e: any) {
    console.warn(`vr-mapping-catchup-cron: state unreadable — running without saving (${e?.message || e})`);
  }

  const autoApprove = autoApproveEnabled();
  const { report, state: next } = await runCatchup(catchupRepo, {
    congress: ingestCongress(process.env.VR_INGEST_CONGRESS),
    limit: Number(process.env.VR_CATCHUP_LIMIT || CATCHUP_LIMIT),
    state: { ledger: state.ledger },
    autoApprove,
    deadline: deadline - PACK_SHARE_MS,
  });

  let pending = mergePending(state.pendingPacks, report.affectedMembers);
  const save = async () => {
    if (!store || !stateReadable) return;
    try { await store.setJSON(STATE_KEY, { ledger: next.ledger, pendingPacks: pending, savedAt: new Date().toISOString() }); }
    catch (e: any) { console.warn(`vr-mapping-catchup-cron: could not save state (${e?.message || e})`); }
  };
  await save();

  // The mapping version moved for every bill proposed on: re-read it before packing.
  if (pending.length) resetMappingVersionMemo();
  const packs = await drainPacks(pending, (pid) => writeMemberPack(pid), { deadline });
  pending = packs.remaining;
  await save();

  const summary = {
    ranAt: new Date(started).toISOString(),
    durationMs: Date.now() - started,
    autoApprove,
    autoApproveMinConfidence: autoApproveMinConfidence(),
    ...report,
    affectedMembers: report.affectedMembers.length,
    packsWritten: packs.written,
    packsPending: pending.length,
    errors: [...report.errors, ...packs.errors].slice(0, 20),
  };
  if (store) {
    try { await store.setJSON(SUMMARY_KEY, summary); } catch { /* best effort */ }
  }
  console.log("vr-mapping-catchup-cron:", JSON.stringify(summary));
  return new Response(JSON.stringify(summary), { status: 200, headers: { "content-type": "application/json" } });
};

// Three minutes before each vr-derive-cron tick (*/15).
export const config: Config = {
  schedule: "28,58 * * * *",
};
