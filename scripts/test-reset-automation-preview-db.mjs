#!/usr/bin/env node
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AUTOMATION_BRANCHES, resetPreviewDatabase } from "./reset-automation-preview-db.mjs";

const branch = "automation/generator-freshness";
const secret = "postgres://private-connection";
function world(opts = {}) {
  const calls = [], logs = [];
  let polls = 0;
  const fetchImpl = async (url, init) => {
    calls.push({ url, method: init.method || "GET", body: init.body, auth: init.headers.Authorization });
    if (url.endsWith("/database/branches")) {
      if (opts.listStatus) return new Response(secret, { status: opts.listStatus });
      if (opts.malformed) return Response.json({});
      const target = opts.branch || branch;
      const state = polls++ === 0 ? "ready" : (opts.stuck || polls === 2 ? "resetting" : "ready");
      return Response.json({ branches: [
        { branch_id: "production", state: "ready", connection_string: secret },
        ...(opts.absent ? [] : [{ branch_id: target, state, connection_string: secret }]),
      ] });
    }
    return Response.json({ reset: true, connection_string: secret }, { status: opts.resetStatus || 200 });
  };
  const run = (extra = {}) => resetPreviewDatabase({
    branch: opts.branch || branch, site: "site-id", token: "private-token",
    fetchImpl, sleep: async () => {}, log: (m) => logs.push(m), pollAttempts: 3, ...extra,
  });
  return { calls, logs, run };
}

assert.deepEqual([...AUTOMATION_BRANCHES], [
  "automation/generator-freshness", "automation/mandate-bill-suggestions",
  "automation/money-refresh", "automation/most-talked-about", "automation/trending-coverage",
]);

// Only exact allowlisted names can make any request.
for (const b of ["production", "main", "master", "", undefined, "../production", "automation/other", "automation/generator-freshness/../production", "Production"]) {
  const w = world();
  await assert.rejects(resetPreviewDatabase({
    branch: b, site: "site-id", token: "private-token",
    fetchImpl: async () => { w.calls.push("unexpected"); throw new Error("unexpected"); },
  }), /Refusing to reset/);
  assert.equal(w.calls.length, 0);
}

{
  const w = world();
  await assert.rejects(w.run({ token: "" }), /required/);
  await assert.rejects(w.run({ site: "" }), /required/);
  assert.equal(w.calls.length, 0);
}
for (const b of AUTOMATION_BRANCHES) {
  const w = world({ branch: b });
  assert.deepEqual(await w.run(), { status: "reset" });
  const posts = w.calls.filter((c) => c.method === "POST");
  assert.equal(posts.length, 1);
  assert.equal(posts[0].url, "https://api.netlify.com/api/v1/sites/site-id/database/branch/" + encodeURIComponent(b) + "/reset?force=true");
  assert.deepEqual(JSON.parse(posts[0].body), { source_branch_id: "production" });
  assert.equal(posts[0].auth, "Bearer private-token");
  assert.equal(w.calls.length, 4, "waits until the reset branch is ready");
  assert.ok(!w.logs.join("\n").includes(secret) && !w.logs.join("\n").includes("private-token"));
}
{
  const w = world({ absent: true });
  assert.deepEqual(await w.run(), { status: "absent" });
  assert.equal(w.calls.length, 1);
}
{
  const w = world();
  assert.deepEqual(await w.run({ dryRun: true }), { status: "dry-run" });
  assert.equal(w.calls.length, 1);
}
for (const [opts, pattern, count] of [
  [{ listStatus: 403 }, /HTTP 403/, 1],
  [{ malformed: true }, /no list/, 1],
  [{ resetStatus: 401 }, /HTTP 401/, 2],
  [{ resetStatus: 500 }, /HTTP 500/, 2],
  [{ stuck: true }, /did not become ready/, 6],
]) {
  const w = world(opts);
  await assert.rejects(w.run(), (e) => {
    assert.match(e.message, pattern);
    assert.ok(!e.message.includes(secret));
    return true;
  });
  assert.equal(w.calls.length, count);
}

// Fallback for an API router that does not accept encoded slashes.
for (const literalWorks of [true, false]) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, method: init.method || "GET" });
    if (url.endsWith("/database/branches")) return Response.json({ branches: [{ branch_id: branch, state: "ready" }] });
    if (url.includes("%2F")) return Response.json({ message: "not found" }, { status: 404 });
    if (!init.method || init.method === "GET") return new Response(secret, { status: literalWorks ? 200 : 404 });
    return Response.json({ reset: true, connection_string: secret });
  };
  const run = resetPreviewDatabase({ branch, site: "site-id", token: "private-token", fetchImpl, sleep: async () => {}, log: () => {} });
  if (literalWorks) {
    assert.deepEqual(await run, { status: "reset" });
    assert.equal(calls.filter((c) => c.method === "POST").at(-1).url, "https://api.netlify.com/api/v1/sites/site-id/database/branch/automation/generator-freshness/reset?force=true");
  } else {
    await assert.rejects(run, /HTTP 404.*not found/);
    assert.equal(calls.filter((c) => c.method === "POST").length, 1);
  }
}

for (const [file, b] of [
  [".github/workflows/generator-freshness.yml", "automation/generator-freshness"],
  ["scripts/ci/generator-freshness.yml", "automation/generator-freshness"],
  [".github/workflows/mandate-bill-suggestions.yml", "automation/mandate-bill-suggestions"],
]) {
  const wf = readFileSync(new URL("../" + file, import.meta.url), "utf8");
  assert.ok(wf.includes("      BRANCH: " + b + "\n"), file);
  const reset = wf.indexOf('node scripts/reset-automation-preview-db.mjs "$BRANCH"');
  const push = wf.indexOf('git push --force origin "$BRANCH"');
  assert.ok(reset > 0 && push > reset, file + ": reset before push");
  assert.equal(wf.indexOf('git push', push + 1), -1, file + ": only one push");
  const step = wf.slice(wf.lastIndexOf("      - name:", reset), push);
  assert.ok(step.includes("secrets.NETLIFY_SITE_ID") && step.includes("secrets.NETLIFY_AUTH_TOKEN"), file);
  assert.ok(!step.includes("continue-on-error"), file + ": a failed reset stops the push");
  const commit = step.lastIndexOf("git commit");
  assert.ok(commit >= 0, file + ": reset only after committing a change");
}
console.log("test-reset-automation-preview-db: all checks passed");
