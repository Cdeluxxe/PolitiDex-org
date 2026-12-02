// ─────────────────────────────────────────────────────────────────────────────
// Campaign-site discovery — the background run (up to 15 minutes)
// ─────────────────────────────────────────────────────────────────────────────
// Started only by discover-campaign-sites-cron with a single-use ticket. Runs
// the discovery job's own logic (netlify/lib/campaign-site-discovery-run.mjs:
// the same identity, content and ownership checks, the same reserve-before-call
// budget, the same search cache) on the next batch of people with no page,
// capped at 100 searches or what is left of the month. Results are merged into
// the "discovery-results" Blobs document, which the build folds into the
// committed discovered-sources file and ftm-data.js. Rechecks the budget first:
// an exhausted month logs "budget exhausted, skipping" and stops.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import DISCOVERED from "../../db/raw-ingest-discovered-2026-11.json" with { type: "json" };
import { DISCOVERY_BUDGET_STORE } from "../lib/discovery-search-budget.mjs";
import { RESULTS_STORE, SEARCH_CACHE_STORE } from "../lib/campaign-site-discovery-run.mjs";
import { redeemTicket, runScheduledDiscovery } from "../lib/campaign-site-discovery-cron.mjs";
import { switchedEnv } from "../lib/runtime-switches.mjs";

function readFtm(): string | null {
  const starts = [process.env.LAMBDA_TASK_ROOT, process.cwd()].filter(Boolean) as string[];
  for (const s of starts) {
    let d = s;
    for (let i = 0; i < 7; i++) {
      const f = path.join(d, "ftm-data.js");
      if (fs.existsSync(f)) return fs.readFileSync(f, "utf8");
      const up = path.dirname(d);
      if (up === d) break;
      d = up;
    }
  }
  return null;
}

export default async (req: Request): Promise<void> => {
  const started = Date.now();
  const results = getStore({ name: RESULTS_STORE, consistency: "strong" });
  if (!(await redeemTicket(results, req.headers.get("x-discovery-ticket")))) { console.log("campaign-site discovery (scheduled): no valid ticket — not started"); return; }
  const cache = getStore({ name: SEARCH_CACHE_STORE });
  const ftmSrc = readFtm();
  if (!ftmSrc) console.log("campaign-site discovery (scheduled): ftm-data.js not bundled — FEC money not merged this run");
  try {
    await runScheduledDiscovery({
      // The same budget the scheduler checked (env var > /admin switch > 3,000).
      env: await switchedEnv(),
      budgetStore: getStore({ name: DISCOVERY_BUDGET_STORE, consistency: "strong" }),
      resultsStore: results,
      searchCache: { get: (k: string) => cache.get(k, { type: "json" }), set: (k: string, v: unknown) => cache.setJSON(k, v) },
      bundledDoc: DISCOVERED,
      ftmSrc,
      deadline: started + 12 * 60_000,
      cacheDir: path.join(os.tmpdir(), "pdx-raw-ingest-discovery-cache"),
    });
  } catch (e) {
    console.log(`campaign-site discovery (scheduled): run failed, nothing written — ${String((e as Error)?.stack || e).slice(0, 600)}`);
  }
};

export const config: Config = {
  background: true,
};
