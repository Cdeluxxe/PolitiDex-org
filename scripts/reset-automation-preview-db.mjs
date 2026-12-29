#!/usr/bin/env node
// Refresh only a fixed-name automation preview's Netlify database branch.
// Netlify keeps that database for the lifetime of the Git branch name, so every
// later run would otherwise replay migrations against an old copy of production.
// The documented reset endpoint returned HTTP 404 for these branches, so remove
// the disposable preview database and create a new one from production.
// https://docs.netlify.com/build/data-and-storage/netlify-database/api/
//
//   node scripts/reset-automation-preview-db.mjs <branch> [--dry-run]
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

export const AUTOMATION_BRANCHES = Object.freeze([
  "automation/generator-freshness",
  "automation/mandate-bill-suggestions",
]);

export async function resetPreviewDatabase({
  branch, site, token, fetchImpl = fetch, sleep = delay, log = console.log,
  dryRun = false, pollAttempts = 30,
} = {}) {
  if (!AUTOMATION_BRANCHES.includes(branch)) throw new Error("Refusing to reset a database that is not a known automation preview: " + String(branch));
  if (!site || !token) throw new Error("NETLIFY_SITE_ID and NETLIFY_AUTH_TOKEN are required to refresh the preview database.");
  const base = "https://api.netlify.com/api/v1/sites/" + encodeURIComponent(site) + "/database";
  const headers = { Authorization: "Bearer " + token, Accept: "application/json" };

  const list = async () => {
    const r = await fetchImpl(base + "/branches", { headers, signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error("Listing Netlify database branches failed (HTTP " + r.status + ").");
    const body = await r.json();
    if (!Array.isArray(body?.branches)) throw new Error("Netlify returned no list of database branches.");
    return body.branches.find((b) => b.branch_id === branch) || null;
  };

  const current = await list();
  if (!current) {
    log("No preview database exists for " + branch + "; Netlify will create one from production.");
    return { status: "absent" };
  }
  if (dryRun) {
    log("Would reset the preview database for " + branch + " from production.");
    return { status: "dry-run" };
  }

  const removed = await fetchImpl(base + "/branch/" + encodeURIComponent(branch), {
    method: "DELETE", headers, signal: AbortSignal.timeout(60000),
  });
  await removed.body?.cancel();
  if (!removed.ok) throw new Error("Removing the old preview database for " + branch + " failed (HTTP " + removed.status + "). Clear only this preview database in Netlify and re-run.");

  let gone = false;
  for (let i = 0; i <= pollAttempts; i++) {
    if (!(await list())) { gone = true; break; }
    if (i < pollAttempts) await sleep(2000);
  }
  if (!gone) throw new Error("The old preview database for " + branch + " was not removed in time.");

  // Create returns 200 if a branch already exists. Only 201 means a new copy.
  const created = await fetchImpl(base + "/branch", {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ branch_id: branch, parent_branch_id: "production" }),
    signal: AbortSignal.timeout(60000),
  });
  // The response contains a connection string. Never log or retain it.
  await created.body?.cancel();
  if (created.status !== 201) throw new Error("Creating a fresh preview database for " + branch + " failed (HTTP " + created.status + ").");

  for (let i = 0; i <= pollAttempts; i++) {
    const b = await list();
    if (b?.state === "ready") {
      log("Refreshed the preview database for " + branch + " from production.");
      return { status: "reset" };
    }
    if (i < pollAttempts) await sleep(2000);
  }
  throw new Error("The preview database for " + branch + " did not become ready after its reset.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const branch = process.argv[2];
  const dryRun = process.argv.includes("--dry-run");
  resetPreviewDatabase({
    branch, dryRun,
    site: process.env.NETLIFY_SITE_ID,
    token: process.env.NETLIFY_AUTH_TOKEN,
  }).catch((e) => { console.error(e.message); process.exitCode = 1; });
}
