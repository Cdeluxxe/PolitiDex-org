#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// discovery-search-budget.mjs — read or reset the discovery job's monthly
// search budget (netlify/lib/discovery-search-budget.mjs).
//
//   node scripts/discovery-search-budget.mjs                  # this month
//   node scripts/discovery-search-budget.mjs --month 2026-12  # another month
//   node scripts/discovery-search-budget.mjs --reset --month 2026-12 --yes
//   node scripts/discovery-search-budget.mjs --set-used 40 --month 2026-12 --yes
//
// --reset deletes the month's counter, so it starts at 0 again. --set-used
// records N searches already used, for example to match the provider's own
// usage figure. Both write only with --yes and an explicit --month. The limit
// itself is not stored: it is 2,500, or PDX_DISCOVERY_MONTHLY_SEARCH_BUDGET.
// Needs NETLIFY_SITE_ID and NETLIFY_AUTH_TOKEN (or NETLIFY_API_TOKEN).
// ═══════════════════════════════════════════════════════════════════════════
import { getStore } from "@netlify/blobs";
import * as B from "../netlify/lib/discovery-search-budget.mjs";

const arg = (k, d = null) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const flag = (k) => process.argv.includes(k);
const month = arg("--month") || B.monthOf();
if (!/^\d{4}-\d{2}$/.test(month)) { console.error(`--month must be YYYY-MM (got ${month})`); process.exit(2); }
const siteID = process.env.NETLIFY_SITE_ID || process.env.SITE_ID;
const token = process.env.NETLIFY_AUTH_TOKEN || process.env.NETLIFY_API_TOKEN;
if (!siteID || !token) { console.error("NETLIFY_SITE_ID and NETLIFY_AUTH_TOKEN (or NETLIFY_API_TOKEN) are needed"); process.exit(2); }
const store = getStore({ name: B.DISCOVERY_BUDGET_STORE, siteID, token, consistency: "strong" });

const writing = flag("--reset") || arg("--set-used") !== null;
if (writing) {
  if (!flag("--yes") || !arg("--month")) { console.error("--reset / --set-used need an explicit --month and --yes"); process.exit(2); }
  if (flag("--reset")) {
    await store.delete(B.budgetKey(month));
    console.log(`reset: ${month} counter deleted (starts at 0)`);
  } else {
    const n = Number(arg("--set-used"));
    if (!Number.isInteger(n) || n < 0) { console.error("--set-used needs a whole number ≥ 0"); process.exit(2); }
    const cur = await B.readBudget(store, { month });
    await store.setJSON(B.budgetKey(month), { ...(cur.doc || {}), month, limit: B.monthlyLimit(), used: n, updated_at: new Date().toISOString(), last_run: "set by scripts/discovery-search-budget.mjs" });
    console.log(`set: ${month} used = ${n}`);
  }
}
const b = await B.readBudget(store, { month });
console.log(JSON.stringify({ store: B.DISCOVERY_BUDGET_STORE, key: B.budgetKey(month), month, limit: b.limit, used: b.used, remaining: b.remaining, per_run_default: B.DEFAULT_MAX_SEARCHES_PER_RUN, updated_at: b.doc?.updated_at || null, last_run: b.doc?.last_run || null }, null, 1));
