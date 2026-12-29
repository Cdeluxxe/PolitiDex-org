#!/usr/bin/env node
// Refresh only a fixed-name automation preview's Netlify database branch.
// Netlify keeps that database for the lifetime of the Git branch name, so every
// later run would otherwise replay migrations against an old copy of production.
// Reset re-forks the preview from production; the API refuses to reset production.
//
//   node scripts/reset-automation-preview-db.mjs <branch> [--dry-run]
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

export const AUTOMATION_BRANCHES = Object.freeze([
  "automation/generator-freshness",
  "automation/mandate-bill-suggestions",
  "automation/money-refresh",
  "automation/most-talked-about",
  "automation/trending-coverage",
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

  const reset = (path) => fetchImpl(base + "/branch/" + path + "/reset?force=true", {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ source_branch_id: "production" }),
    signal: AbortSignal.timeout(60000),
  });
  let r = await reset(encodeURIComponent(branch));
  if (r.status === 404 && branch.includes("/")) {
    // Some routers do not match an encoded slash. Only retry with literal
    // slashes when a read-only lookup shows that this form finds the branch.
    const literal = branch.split("/").map(encodeURIComponent).join("/");
    const probe = await fetchImpl(base + "/branch/" + literal + "?role=netlifydb_readonly", {
      headers, signal: AbortSignal.timeout(30000),
    });
    await probe.body?.cancel();
    if (probe.ok) {
      await r.body?.cancel();
      r = await reset(literal);
    }
  }
  // The response contains a connection string. Never log or retain it.
  if (!r.ok) {
    let detail = "";
    try {
      const body = await r.json();
      const message = typeof body?.message === "string" ? body.message : typeof body?.error === "string" ? body.error : "";
      detail = message.replace(/postgres(?:ql)?:\/\/\S+/gi, "[redacted]").replaceAll(token, "[redacted]").slice(0, 300);
    } catch { /* No JSON error message. */ }
    throw new Error("Resetting the preview database for " + branch + " failed (HTTP " + r.status + ")." + (detail ? " " + detail : "") + " Clear only this preview database in Netlify and re-run.");
  }
  await r.body?.cancel();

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
