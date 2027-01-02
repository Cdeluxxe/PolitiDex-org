// Rebuilds the admin dashboard's database counts outside the request (15-minute
// background limit). Started by the scheduled job or an authenticated admin read;
// each start needs the one-use ticket that the server wrote to Blobs.
import type { Config } from "@netlify/functions";
import {
  claimDashboardRefresh, dashboardScope, finishDashboardRefresh, openDashboardCache, writeDashboardCache,
} from "../lib/admin-dashboard-cache.mjs";

export default async (req: Request, context?: any): Promise<void> => {
  if (req.method !== "POST") return;
  let input: any;
  try { input = await req.json(); } catch { return; }
  const { group, ticket } = input || {};
  const scope = dashboardScope(req, context);
  const store = openDashboardCache();
  if (!(await claimDashboardRefresh(store, scope, group, ticket))) return;
  try {
    if (group === "health") {
      const response = await (await import("./vr-health-cron.mts")).runHealth(true);
      console.log("admin-dashboard-refresh: health " + await response.text());
      return;
    }
    const loaders: Record<string, () => Promise<any>> = group === "summary"
      ? (await import("./system-summary-admin.mts")).summaryCountLoaders
      : { "vote actions": async () => (await import("./vote-actions-status.mts")).loadVoteDashboard() };
    await Promise.all(Object.entries(loaders).map(async ([name, load]) => {
      const started = Date.now();
      try {
        const value = await load();
        if (value != null && !value?.publishPending) await writeDashboardCache(store, scope, name, value, started);
        console.log("admin-dashboard-refresh: " + name + " " + (Date.now() - started) + " ms");
      } catch (e: any) {
        console.log("admin-dashboard-refresh: " + name + " failed — " + (e?.message || e));
      }
    }));
  } finally {
    await finishDashboardRefresh(store, scope, group, ticket);
  }
};

export const config: Config = { background: true };
