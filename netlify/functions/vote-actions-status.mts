// GET /api/admin/vote-actions — read-only status of the action layer
// (pdx_action_bills / pdx_vote_actions and the cron's last run), for the
// curator only (the existing /admin Firebase login, verified server-side).
// It never scores or changes vote data, and nothing public links to it.
// Rates (no-politician, untagged, procedural, backlog) come from vote-actions-quality.ts.
import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { requireAdmin } from "../lib/admin-auth.mjs";
import { STATE_STORE_NAME, STATE_KEY, normaliseState } from "../lib/vote-actions-core.js";
import { buildStatusBody } from "../lib/vote-actions-quality.js";
import { publishSummary } from "../lib/vote-actions-publish.js";
import { voteActionsStatus } from "../lib/vote-actions-db.js";
import { dashboardCache, withDeadline } from "../lib/admin-dashboard-cache.mjs";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

// Cache the compact publish results, not one statistics row for every bill and roll call.
export async function loadVoteDashboard(publishBudgetMs?: number) {
  const status: any = await voteActionsStatus(publishBudgetMs ? { publishBudgetMs } : {});
  const { publishStats, publishRollStats, ...rest } = status;
  return {
    ...rest,
    publish: publishStats
      ? (publishRollStats ? publishSummary(publishStats, publishRollStats) : publishSummary(publishStats))
      : null,
  };
}

export default async (req: Request, context?: any): Promise<Response> => {
  const who = await requireAdmin(req);
  if (!who.ok) return json(who.status, { error: who.status === 401 ? "sign in required" : "not the curator account" });
  const cache = dashboardCache(req, context);
  const stateP = withDeadline(() => getStore(STATE_STORE_NAME).get(STATE_KEY, { type: "json" }), 4000, "vote-actions state")
    .then((d: any) => normaliseState(d)).catch(() => normaliseState(null));
  let body: any;
  try {
    const { publish, ...status }: any = await withDeadline(() => cache.read("votes", "vote actions", () => loadVoteDashboard(PUBLISH_BUDGET_MS), { timeoutMs: 12_000 }), 14_000, "vote actions");
    const state: any = await stateP;
    const built: any = buildStatusBody({ lastRun: state.lastRun, ledger: state.ledger, status, publish: publishSummary });
    if (publish) built.quality.publish = publish;
    body = { ...built, congresses: state.congresses };
    if (cache.notes.length) body.notes = cache.notes;
  } catch (e: any) {
    // The database read failed or took too long. The cron's last run lives in
    // Blobs, not the database, so the Engines card can still show how the job is doing.
    const state: any = await stateP;
    body = { lastRun: state.lastRun, congresses: state.congresses, statusError: ("database counts unavailable: " + (e?.message || String(e))).slice(0, 300) };
  }
  await cache.flush();
  return json(200, body);
};

// The admin read must finish well inside Netlify's synchronous function limit.
const PUBLISH_BUDGET_MS = 6000;

export const config: Config = {
  path: "/api/admin/vote-actions",
  method: ["GET"],
};
