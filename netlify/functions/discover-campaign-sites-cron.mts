// ─────────────────────────────────────────────────────────────────────────────
// Campaign-site discovery — scheduled every 6 hours (00:00, 06:00, 12:00, 18:00 UTC)
// ─────────────────────────────────────────────────────────────────────────────
// Keeps the campaign-site discovery job working through the month's Tavily
// budget (3,000 searches, or TAVILY_MONTHLY_BUDGET) and picks up again when the
// next UTC month starts. Logs one line first: searches left this month, whether
// TAVILY_API_KEY is present, and whether the run goes ahead. When the month is
// used up it logs "budget exhausted, skipping" and stops; Tavily is not called.
// Otherwise it starts the background run (discover-campaign-sites-run), which
// may send up to 100 searches, or a paced share of what is left of the month
// (remaining budget / remaining scheduled runs), whichever is less.
// See netlify/lib/campaign-site-discovery-cron.mjs.
import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { DISCOVERY_BUDGET_STORE } from "../lib/discovery-search-budget.mjs";
import { RESULTS_STORE } from "../lib/campaign-site-discovery-run.mjs";
import { checkBudget, issueTicket, SKIP_LINE } from "../lib/campaign-site-discovery-cron.mjs";
import { switchedEnv } from "../lib/runtime-switches.mjs";

export const DISCOVERY_PAUSE_SWITCH = "PDX_DISCOVERY_CRON_DISABLED";

// PAUSED FOR THE MONTHLY URL-FINDER (TAVILY) CAP — Dec 20, 2026.
// Campaign-site discovery stopped finding sites once the month's Tavily
// searches were used up. While DISCOVERY_PAUSED_FOR_MONTHLY_CAP is true the
// scheduled run (and the /admin "Run now" start, which calls this same entry
// point) logs one line and returns before the budget check, the ticket and
// the background run, so Tavily is never called.
// Re-enable next month, one step: set PDX_DISCOVERY_ENABLED=1 in Netlify
// (environment variables), or set DISCOVERY_PAUSED_FOR_MONTHLY_CAP to false.
export const DISCOVERY_PAUSED_FOR_MONTHLY_CAP = true;
export const DISCOVERY_ENABLE_SWITCH = "PDX_DISCOVERY_ENABLED";

export function discoveryPausedForMonthlyCap(env: Record<string, string | undefined> = process.env as any): boolean {
  return DISCOVERY_PAUSED_FOR_MONTHLY_CAP && env?.[DISCOVERY_ENABLE_SWITCH] !== "1";
}

export default async (): Promise<void> => {
  if (discoveryPausedForMonthlyCap(process.env as any)) {
    console.log(`campaign-site discovery (scheduled): paused until the monthly URL-finder cap resets — skipping, Tavily not called (re-enable: set ${DISCOVERY_ENABLE_SWITCH}=1)`);
    return;
  }
  // env var > /admin engines switch > default (runtime-switches.mjs): the
  // monthly budget (TAVILY_MONTHLY_BUDGET) and the scheduled-run pause.
  const env = await switchedEnv();
  if (env[DISCOVERY_PAUSE_SWITCH] === "1") { console.log(`campaign-site discovery (scheduled): paused from /admin (${DISCOVERY_PAUSE_SWITCH}) — skipping, Tavily not called`); return; }
  const check = await checkBudget(getStore({ name: DISCOVERY_BUDGET_STORE, consistency: "strong" }), { env });
  console.log(check.line);
  if (!check.proceed) { if (check.exhausted) console.log(SKIP_LINE); return; }
  const results = getStore({ name: RESULTS_STORE, consistency: "strong" });
  const ticket = await issueTicket(results);
  const base = process.env.URL || process.env.DEPLOY_PRIME_URL || process.env.DEPLOY_URL;
  if (!base) { console.log("campaign-site discovery (scheduled): no site URL to start the background run"); return; }
  const res = await fetch(new URL("/.netlify/functions/discover-campaign-sites-run", base), { method: "POST", headers: { "x-discovery-ticket": ticket } })
    .catch((e) => ({ status: 0, statusText: String(e?.message || e) }) as Response);
  console.log(`campaign-site discovery (scheduled): background run ${res.status === 202 ? "started" : `did not start (HTTP ${res.status} ${res.statusText || ""})`}`);
};

// The schedule must be a string literal: Netlify reads it statically at deploy
// time and ignores imported constants (the cron is then never attached). Keep
// it equal to CRON_SCHEDULE in netlify/lib/campaign-site-discovery-cron.mjs.
export const config: Config = {
  schedule: "0 */6 * * *",
};
