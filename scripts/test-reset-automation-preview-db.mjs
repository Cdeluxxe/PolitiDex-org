#!/usr/bin/env node
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AUTOMATION_BRANCHES, resetPreviewDatabase } from "./reset-automation-preview-db.mjs";

const branch = "automation/generator-freshness";
const secret = "postgres://private-connection";
function world(opts = {}) {
  const calls = [], logs = [];
  const target = opts.branch || branch;
  let state = opts.absent ? "absent" : "ready";
  let removalPolls = 0, creationPolls = 0;
  const fetchImpl = async (url, init) => {
    const method = init.method || "GET";
    calls.push({ url, method, body: init.body, auth: init.headers.Authorization });
    if (url.endsWith("/database/branches")) {
      if (opts.listStatus) return new Response(secret, { status: opts.listStatus });
      if (opts.malformed) return Response.json({});
      if (state === "removing" && !opts.stuckRemoval && removalPolls++ > 0) state = "absent";
      const shown = state;
      if (state === "creating" && !opts.stuck && creationPolls++ > 0) state = "ready";
      return Response.json({ branches: [
        { branch_id: "production", state: "ready", connection_string: secret },
        ...(shown === "absent" ? [] : [{ branch_id: target, state: shown, connection_string: secret }]),
      ] });
    }
    if (method === "DELETE") {
      if (opts.deleteStatus) return new Response(secret, { status: opts.deleteStatus });
      state = "removing";
      return new Response(null, { status: 204 });
    }
    if (method === "POST") {
      assert.equal(state, "absent", "create only after the old database is gone");
      if (opts.createStatus) return Response.json({ connection_string: secret }, { status: opts.createStatus });
      state = "creating";
      return Response.json({ connection_string: secret }, { status: 201 });
    }
    throw new Error("Unexpected request");
  };
  const run = (extra = {}) => resetPreviewDatabase({
    branch: target, site: "site-id", token: "private-token",
    fetchImpl, sleep: async () => {}, log: (m) => logs.push(m), pollAttempts: 3, ...extra,
  });
  return { calls, logs, run };
}

assert.deepEqual([...AUTOMATION_BRANCHES], [
  "automation/generator-freshness", "automation/mandate-bill-suggestions",
]);

for (const b of ["production", "main", "master", "", undefined, "../production", "automation/other", "automation/money-refresh", "automation/generator-freshness/../production", "Production"]) {
  const calls = [];
  await assert.rejects(resetPreviewDatabase({
    branch: b, site: "site-id", token: "private-token",
    fetchImpl: async () => { calls.push("unexpected"); throw new Error("unexpected"); },
  }), /Refusing to reset/);
  assert.equal(calls.length, 0);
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
  const writes = w.calls.filter((c) => c.method !== "GET");
  assert.equal(writes.length, 2);
  assert.equal(writes[0].method, "DELETE");
  assert.equal(writes[0].url, "https://api.netlify.com/api/v1/sites/site-id/database/branch/" + encodeURIComponent(b));
  assert.equal(writes[1].method, "POST");
  assert.equal(writes[1].url, "https://api.netlify.com/api/v1/sites/site-id/database/branch");
  assert.deepEqual(JSON.parse(writes[1].body), { branch_id: b, parent_branch_id: "production" });
  assert.ok(w.calls.every((c) => c.auth === "Bearer private-token"));
  assert.equal(w.calls.length, 8, "waits for removal and then for the new branch");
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
for (const [opts, pattern] of [
  [{ listStatus: 403 }, /HTTP 403/],
  [{ malformed: true }, /no list/],
  [{ deleteStatus: 401 }, /HTTP 401/],
  [{ deleteStatus: 500 }, /HTTP 500/],
  [{ stuckRemoval: true }, /not removed/],
  [{ createStatus: 200 }, /HTTP 200/],
  [{ createStatus: 500 }, /HTTP 500/],
  [{ stuck: true }, /did not become ready/],
]) {
  const w = world(opts);
  await assert.rejects(w.run(), (e) => {
    assert.match(e.message, pattern);
    assert.ok(!e.message.includes(secret));
    return true;
  });
  if (!opts.createStatus && !opts.stuck) assert.equal(w.calls.filter((c) => c.method === "POST").length, 0);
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
