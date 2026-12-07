// ─────────────────────────────────────────────────────────────────────────────
// Voting Record — derive member votes on mapped measures (:01 and :31)
// ─────────────────────────────────────────────────────────────────────────────
// Joins pdx_vote_actions (how every member voted, written at :23 by
// vote-actions-cron) with vr_measure_issues (which side of a measure supports an
// issue) and writes the missing vr_rollcalls / vr_member_votes rows for every
// measure that already has a human-set mapping. A new roll call on a mapped bill
// is therefore verdict-bearing within the hour of vote-actions storing it, with
// no seed migration. Logic and guarantees: netlify/lib/vr-derive.ts.
//
// It never writes vr_measure_issues: machine-proposed mappings stay in review,
// and a measure whose only mapping is a proposal (or an automatic promotion) is
// not derived.
//
// Needs no API key — it only reads what vote-actions already stored.
// State (Blobs "vr-config"):
//   derive-state         { cursor, pendingPacks } — the changed-lane cursor and the
//                        members whose offline pack still needs rewriting
//   derive-runs/latest   the last run's summary
// Configuration:
//   VR_DERIVE_DISABLED=1   turn the job off without a deploy
//   VR_DERIVE_LIMIT        roll calls per lane per run (default 60)
//   VR_DERIVE_BUDGET_MS    time budget for a run (default 22000; the platform stops
//                          a scheduled function at 30 s)
import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { drainPacks, mergePending, runDerive, DEFAULT_ROLL_LIMIT, type DeriveCursor } from "../lib/vr-derive.js";
import { deriveRepo } from "../lib/vr-derive-db.js";
import { loadMemberMap } from "../lib/vr-ingest.js";
import { writeMemberPack } from "../lib/vr-pack.js";
import { switchedEnv } from "../lib/runtime-switches.mjs";

const DERIVE_STATE_KEY = "derive-state";
const DERIVE_SUMMARY_KEY = "derive-runs/latest";
// Leave this much of the budget for the pack rewrites after the roll calls.
const PACK_SHARE_MS = 8000;

export default async (): Promise<Response> => {
  const started = Date.now();
  // env var > /admin engines switch > default (runtime-switches.mjs); read once per run.
  const swEnv = await switchedEnv();
  if (swEnv.VR_DERIVE_DISABLED === "1") {
    console.log("vr-derive-cron: disabled (VR_DERIVE_DISABLED=1) — no-op.");
    return new Response(JSON.stringify({ skipped: "VR_DERIVE_DISABLED=1" }), { status: 200 });
  }
  const budgetMs = Math.max(5000, Number(process.env.VR_DERIVE_BUDGET_MS || 22000));
  const deadline = started + budgetMs;

  // An unreadable state is not an empty one: saving over it would reset the
  // cursor and drop the pack queue, so the run goes ahead but saves nothing.
  let store: any = null;
  let stateReadable = false;
  let state: { cursor: DeriveCursor | null; pendingPacks: string[] } = { cursor: null, pendingPacks: [] };
  try {
    store = getStore("vr-config");
    const got: any = await store.get(DERIVE_STATE_KEY, { type: "json" });
    if (got && typeof got === "object") state = { cursor: got.cursor || null, pendingPacks: Array.isArray(got.pendingPacks) ? got.pendingPacks : [] };
    stateReadable = true;
  } catch (e: any) {
    console.warn(`vr-derive-cron: derive-state unreadable — running without saving (${e?.message || e})`);
  }

  const report = await runDerive(deriveRepo, {
    memberMap: await loadMemberMap(),
    cursor: state.cursor,
    limit: Number(process.env.VR_DERIVE_LIMIT || DEFAULT_ROLL_LIMIT),
    deadline: deadline - PACK_SHARE_MS,
    log: (l) => console.log(l),
  });

  // Save the cursor before the pack writes, so a run stopped mid-pack keeps its progress.
  let pending = mergePending(state.pendingPacks, report.affectedMembers);
  const save = async () => {
    if (!store || !stateReadable) return;
    try { await store.setJSON(DERIVE_STATE_KEY, { cursor: report.cursorAfter, pendingPacks: pending, savedAt: new Date().toISOString() }); }
    catch (e: any) { console.warn(`vr-derive-cron: could not save derive-state (${e?.message || e})`); }
  };
  await save();

  const packs = await drainPacks(pending, (pid) => writeMemberPack(pid), { deadline });
  pending = packs.remaining;
  await save();

  const summary = {
    ranAt: new Date(started).toISOString(),
    durationMs: Date.now() - started,
    ...report,
    affectedMembers: report.affectedMembers.length,
    skipped: report.skipped.slice(0, 20),
    packsWritten: packs.written,
    packsPending: pending.length,
    errors: [...report.errors, ...packs.errors].slice(0, 20),
  };
  if (store) {
    try { await store.setJSON(DERIVE_SUMMARY_KEY, summary); } catch { /* summary is best-effort */ }
  }
  console.log("vr-derive-cron:", JSON.stringify(summary));
  return new Response(JSON.stringify(summary), { status: 200, headers: { "content-type": "application/json" } });
};

// Twice an hour, :01 and :31 (was every 15 min): vote-actions stores roll calls
// at :23, the mapping catch-up runs at :28 and :58, and this runs 3 minutes
// after each — a new roll call is on the voting record within ~8 minutes, and
// a mapping that arrives with a deploy within half an hour. See SCHEDULES.md.
export const config: Config = {
  schedule: "1,31 * * * *",
};
