// ─────────────────────────────────────────────────────────────────────────────
// Voting Record — authenticated on-demand ingest + verification · Phase 7
// ─────────────────────────────────────────────────────────────────────────────
// The manual counterpart to vr-ingest-cron: an admin/CI endpoint for triggering a
// bulk ingest and for verifying the integrity of the vr_* tables. It is NOT part
// of the public read path (voting-record.mts) — it is gated behind a bearer token
// so only an operator (or the CLI in scripts/vr-ingest.mjs) can call it.
//
// AUTH: every route requires `Authorization: Bearer <VR_INGEST_TOKEN>`. When
// VR_INGEST_TOKEN is unset the endpoint is DISABLED (503) rather than open — the
// same safe-by-default posture as the rest of the feature. The token is a private
// operator secret set in the Netlify environment; it is never returned or logged.
//
// Routes (all under /api/vr-ingest):
//   GET  /verify        integrity report (row counts + source/issue-key checks)
//   GET  /status        the scheduled ingest's progress: per-chamber cursor, the
//                       latest run summary, and recent run history (from Blobs),
//                       plus `health`: the current failure check (failed / missing
//                       runs, stale cursors — netlify/lib/vr-health.ts) and the
//                       latest nightly parity sample (vr-health-cron)
//   POST /reingest      re-run ONE item through the insert-only load (creates what is
//                       missing, never updates an existing row; no cursor is touched)
//        body: { rollcall: "house:119:1:123" }  or  { bill: "H.R. 1234", congress?: 119 }
//        { rollcall: "house:119:2:329", refresh: true } is the REPAIR for a House roll call stored
//        from an incomplete read: it re-reads the roll call live, returns what differs from the
//        stored row, and — only with write: true — updates it (see netlify/lib/vr-reingest.ts).
//   POST /              run an ingest
//        body: { congress?, chamber?: "house"|"senate", limit?, offset?, recent?, classifyIssues? }
//   POST /backfill      run ONE pass of the roll-call backfill (older roll calls the
//                       daily cron never reaches; insert-only, resumable — see
//                       runBackfill in netlify/lib/vr-ingest-run.ts). Works without
//                       VR_BACKFILL_ENABLED: calling it is the explicit opt-in.
//        body: { limit?, targets?: "118:house,119:house", reset?: true (restart the walk) }
//   POST /seed-issues   apply the curated measure→issue mappings (db/vr-issue-seed.json)
//                       onto measures that already exist — no Congress.gov key needed
//
// Automatic mapping proposals (netlify/lib/vr-issue-proposals.ts) — same bearer gate:
//   GET  /proposals                 the review queue
//        ?status=proposed (default) | reviewed | rejected | curated | all, &limit=1..500
//   POST /proposals/:id/review      promote a proposal to a normal mapping
//        body: { issueKey?, supportMeaning ("yea_supports"|"yea_opposes"),
//                rationale?, sourceUrl?, reviewer? }   (weight and isPrimary are retired:
//                every side counts as one full vote; an old weight is checked, not used)
//   POST /proposals/:id/reject      turn a proposal down (kept, so it is not re-proposed)
//        body: { note?, reviewer? }
//   POST /propose-issues            propose for named measures that have no mapping yet
//   POST /reconcile                 vr_member_votes ← pdx_vote_actions ({"dryRun": true} to preview)
//        body: { measureIds: number[] }   (the ingest does this automatically per run)
//        body: { measureIds: number[], autoApprove?: boolean }
// Each proposal carries a 0..100 confidence. Auto-approval is OPT-IN: by default
// every proposal waits in the queue, and a confident one names its machine-suggested
// direction in its rationale, labelled as automatic. Only when asked (autoApprove:
// true here, VR_AUTO_APPROVE=1 for the scheduled ingest) are those at or above 60
// promoted at write time (reviewed_by 'auto', rationale "auto-approved …"). Only rows in status 'proposed' can be reviewed or rejected; curated and reviewed
// mappings are never edited here. Each review/proposal re-packs the affected members.

import type { Config } from "@netlify/functions";
import { applyCuratedIssueSeed, runIncrementalIngest, runIngest, verify } from "../lib/vr-ingest.js";
import { ingestCongress, parseBackfillTargets, runBackfill } from "../lib/vr-ingest-run.js";
import {
  listProposalQueue,
  proposeIssuesForMeasures,
  rejectIssueProposal,
  reviewIssueProposal,
} from "../lib/vr-issue-proposals-db.js";
import { REVIEW_STATUSES } from "../lib/vr-review-status.js";
import { getStore } from "@netlify/blobs";
import {
  BACKFILL_STATE_KEY,
  BACKFILL_SUMMARY_KEY,
  INGEST_STATE_KEY,
  INGEST_STATE_STORE,
  RUN_HISTORY_KEY,
  RUN_SUMMARY_KEY,
} from "../lib/vr-ingest-cursor.js";
import { healthSection } from "../lib/vr-health-run.js";
import { parseRollcallRef, reingestBill, reingestRollcall } from "../lib/vr-reingest.js";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

// Bearer-token gate. Returns null when authorized, or a Response to short-circuit.
function guard(req: Request): Response | null {
  const token = process.env.VR_INGEST_TOKEN;
  if (!token) return json({ error: "Ingest disabled: VR_INGEST_TOKEN not configured" }, 503);
  const header = req.headers.get("authorization") || "";
  const m = header.match(/^Bearer\s+(.+)$/i);
  if (!m || m[1] !== token) return json({ error: "Unauthorized" }, 401);
  return null;
}

export default async (req: Request): Promise<Response> => {
  const denied = guard(req);
  if (denied) return denied;

  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api\/vr-ingest/, "").replace(/\/+$/, "");
  const method = req.method.toUpperCase();

  try {
    if (method === "GET" && (path === "/verify" || path === "")) {
      return json(await verify());
    }

    if (method === "GET" && path === "/status") {
      const store = getStore(INGEST_STATE_STORE);
      const [state, latest, history, backfillState, backfillLatest] = await Promise.all([
        store.get(INGEST_STATE_KEY, { type: "json" }),
        store.get(RUN_SUMMARY_KEY, { type: "json" }),
        store.get(RUN_HISTORY_KEY, { type: "json" }),
        store.get(BACKFILL_STATE_KEY, { type: "json" }),
        store.get(BACKFILL_SUMMARY_KEY, { type: "json" }),
      ]);
      // Current failures, recent onsets, latest parity sample, last successful runs.
      const health = await healthSection({ store: store as any });
      const limit = Math.min(Math.max(Number(url.searchParams.get("history")) || 10, 0), 30);
      return json({
        state: state ?? null, latest: latest ?? null, history: Array.isArray(history) ? history.slice(0, limit) : [],
        backfill: { enabled: process.env.VR_BACKFILL_ENABLED === "1", state: backfillState ?? null, latest: backfillLatest ?? null },
        health,
      });
    }

    if (method === "POST" && path === "/reingest") {
      let body: any = {};
      try { body = await req.json(); } catch { body = {}; }
      const hasRoll = body.rollcall != null && String(body.rollcall).trim() !== "";
      const hasBill = body.bill != null && String(body.bill).trim() !== "";
      if (hasRoll === hasBill) return json({ error: "send exactly one of rollcall (\"house:119:1:123\") or bill (\"H.R. 1234\")" }, 400);
      if ((body.refresh != null || body.write != null) && !hasRoll) return json({ error: "refresh / write apply to a rollcall only" }, 400);
      const deadline = Date.now() + Number(process.env.VR_INGEST_BUDGET_MS || 20000);
      if (hasRoll) {
        const ref = parseRollcallRef(body.rollcall);
        if (!ref) return json({ error: "rollcall must look like \"house:119:1:123\" (chamber:congress:session:roll)" }, 400);
        if (body.refresh === true) {
          return json({ ran: true, insertOnly: false, ...(await reingestRollcall(ref, { deadline, refresh: true, write: body.write === true })) });
        }
        return json({ ran: true, insertOnly: true, ...(await reingestRollcall(ref, { deadline })) });
      }
      const congress = (Number(body.congress) || ingestCongress(process.env.VR_INGEST_CONGRESS));
      if (!Number.isInteger(congress) || congress < 80 || congress > 200) return json({ error: "congress must be a Congress number, e.g. 119" }, 400);
      const result = await reingestBill({ bill: String(body.bill), congress }, { deadline });
      if (result.ok === false) return json({ error: result.error }, result.status);
      return json({ ran: true, insertOnly: true, ...result });
    }

    if (method === "POST" && path === "/backfill") {
      let body: any = {};
      try { body = await req.json(); } catch { body = {}; }
      const targets = parseBackfillTargets(typeof body.targets === "string" ? body.targets : process.env.VR_BACKFILL_TARGETS);
      if (!targets.length) return json({ error: "targets must look like \"118:house,118:senate\"" }, 400);
      const summary = await runBackfill({
        store: getStore(INGEST_STATE_STORE) as any,
        ingest: runIncrementalIngest,
        hasKey: !!process.env.CONGRESS_GOV_API_KEY,
        targets,
        limit: Math.min(Math.max(Number(body.limit) || Number(process.env.VR_BACKFILL_LIMIT) || 40, 1), 250),
        budgetMs: Number(process.env.VR_INGEST_BUDGET_MS || 20000),
        trigger: "endpoint",
        reset: body.reset === true,
      });
      return json({ ran: true, summary });
    }

    if (method === "POST" && path === "/seed-issues") {
      return json({ ran: true, seed: await applyCuratedIssueSeed() });
    }

    if (method === "GET" && path === "/proposals") {
      const statusParam = (url.searchParams.get("status") || "proposed").toLowerCase();
      if (statusParam !== "all" && !REVIEW_STATUSES.has(statusParam)) {
        return json({ error: "status must be proposed, reviewed, rejected, curated or all" }, 400);
      }
      const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || 100, 1), 500);
      const items = await listProposalQueue(statusParam === "all" ? null : statusParam, limit);
      return json({ status: statusParam, count: items.length, items });
    }

    const reviewMatch = path.match(/^\/proposals\/(\d+)\/(review|reject)$/);
    if (method === "POST" && reviewMatch) {
      let body: any = {};
      try { body = await req.json(); } catch { body = {}; }
      const id = Number(reviewMatch[1]);
      const result = reviewMatch[2] === "review"
        ? await reviewIssueProposal(id, body)
        : await rejectIssueProposal(id, body);
      if (result.ok === false) return json({ error: result.error }, result.status);
      return json({ ok: true, row: result.row, packsWritten: result.packsWritten, errors: result.errors });
    }

    if (method === "POST" && path === "/propose-issues") {
      let body: any = {};
      try { body = await req.json(); } catch { body = {}; }
      const ids = Array.isArray(body.measureIds)
        ? body.measureIds.map(Number).filter((n: number) => Number.isInteger(n) && n > 0)
        : [];
      if (!ids.length) return json({ error: "measureIds must be a non-empty array of measure ids" }, 400);
      if (ids.length > 500) return json({ error: "at most 500 measureIds per call" }, 400);
      return json({ ran: true, proposals: await proposeIssuesForMeasures(ids, { autoApprove: body.autoApprove === true }) });
    }

    // Bring vr_member_votes into line with pdx_vote_actions (the source of truth
    // for member positions). {"dryRun": true} lists what would change, writes nothing.
    if (method === "POST" && path === "/reconcile") {
      let body: any = {};
      try { body = await req.json(); } catch { body = {}; }
      const dryRun = body.dryRun === true;
      // Loaded on demand: the reconcile path is the only route that needs it.
      const { reconcileAndRefresh } = await import("../lib/vr-reconcile.js");
      const report = await reconcileAndRefresh({ limit: Number(body.limit) || 200, write: !dryRun });
      return json({ ran: true, dryRun, report });
    }

    if (method === "POST" && (path === "" || path === "/run")) {
      let body: any = {};
      try { body = await req.json(); } catch { body = {}; }
      const congress = (Number(body.congress) || ingestCongress(process.env.VR_INGEST_CONGRESS));
      const chamber = String(body.chamber || "house").toLowerCase();
      if (chamber !== "house" && chamber !== "senate") return json({ error: "chamber must be house or senate" }, 400);
      const limit = Math.min(Math.max(Number(body.limit) || 40, 1), 250);
      // `offset` pages the source list; `recent: true` date-sorts it first (the
      // Congress.gov vote list has no documented order, so without this a repeat run
      // re-fetches the same arbitrary slice). Both default off — existing callers and
      // the scheduled ingest behave exactly as before.
      const offset = Math.max(Number(body.offset) || 0, 0);
      const recent = body.recent === true;
      const classifyIssues = body.classifyIssues === true;
      const report = await runIngest({ congress, chamber, limit, offset, recent, classifyIssues });
      return json({ ran: true, congress, chamber, limit, offset, recent, classifyIssues, report });
    }

    return json({ error: "Not found" }, 404);
  } catch (e: any) {
    console.error("vr-ingest error:", e);
    return json({ error: "Server error", detail: e?.message || String(e) }, 500);
  }
};

export const config: Config = {
  path: ["/api/vr-ingest", "/api/vr-ingest/*"],
};
