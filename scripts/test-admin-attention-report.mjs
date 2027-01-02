#!/usr/bin/env node
// Admin attention report: authentication, partial results, read-only data access,
// pagination, shared dashboard alerts and the copy button. No network or database.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import vm from "node:vm";
import { PgDialect } from "drizzle-orm/pg-core";
import { handle, createRateLimiter } from "../netlify/functions/attention-report-admin.mts";
import { loadDashboard, readPipelineQueue, defaultSources } from "../netlify/lib/attention-report.mts";
import { readOnlySystemSummary, handle as summaryHandle } from "../netlify/functions/system-summary-admin.mts";
import { FIREBASE_PROJECT_ID, ADMIN_EMAILS } from "../netlify/lib/admin-auth.mjs";
import * as C from "../netlify/lib/admin-dashboard-cache.mjs";

const root = new URL("../", import.meta.url);
const read = (f) => fs.readFileSync(new URL(f, root), "utf8");
const TOKEN = "test-only-attention-report-token-0123456789";
const ENV = { COMPASS_FRICTION_READ_TOKEN: TOKEN };
const NOW = new Date("2027-01-01T20:00:00.000Z");
const dialect = new PgDialect();

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log("  ✓ " + name); }
  catch (e) { failed++; console.error("  ✗ " + name + "\n" + (e.stack || e)); }
}

const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const auth = { getCerts: async () => ({ k1: publicKey.export({ type: "spki", format: "pem" }) }) };
function firebase(email = ADMIN_EMAILS[0]) {
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const body = enc({ alg: "RS256", kid: "k1" }) + "." + enc({
    aud: FIREBASE_PROJECT_ID, iss: "https://securetoken.google.com/" + FIREBASE_PROJECT_ID,
    sub: "uid1", exp: Math.floor(Date.now() / 1000) + 600, email,
  });
  return body + "." + crypto.sign("RSA-SHA256", Buffer.from(body), privateKey).toString("base64url");
}

function fixture() {
  const health = {
    checkedAt: NOW.toISOString(), ok: true, errorCount: 0, warningCount: 0, failures: [],
    lastSuccessfulRuns: {}, recentFailures: [],
    parity: { kind: "parity", checked: 2, matched: 2, mismatched: 0, missing: 0, failed: 0, stoppedEarly: true, results: [], errors: [] },
  };
  return {
    summary: {
      roster: { total: 12, with_stance: 8 }, locker: { total: 20 }, stances: { pairs: 10, promoted_24h: 2 },
      quality: { pct_with_stance: 67, stale: ["Some generator has not run recently"] },
    },
    health,
    engines: { switches: [], engines: [] },
    votes: { lastRun: { at: NOW.toISOString(), errors: [] } },
    floor: { runs: [], scoring: null },
    suggestions: { total: 3, by_type: { url: 2, fail: 1 }, failing_count: 1, failing: [{ id: "https://example.org/bad", reason: "HTTP 503" }] },
    campaign: { health: { tone: "green", label: "Idle", reasons: [] } },
    compass: { total_gaps: 4, total_demand: 9, by_kind: { missing_stance: 9 }, by_branch: [] },
    pipeline: {
      counts: [{ decision: "review", review_status: "pending", source_lane: "govinfo_hearing", n: 1 }],
      by_status: { review: 1 }, by_review_status: { pending: 1 }, by_lane: { govinfo_hearing: 1 },
      pending_total: 1, limit: 100, offset: 0, returned: 1, next_offset: null,
      items: [{
        id: 7, politician_id: "person-a", issue_key: "spending", direction: "oppose", lane: "govinfo_hearing",
        source_title: "Hearing transcript", source_url: "https://example.org/hearing", source_date: "2026-12-01",
        quote: "I oppose these cuts.", reasons: ["conflicts with an existing card"],
        conflicting_cards: [{ quote: "These cuts are needed.", direction: "support" }], existing_card: null,
      }],
    },
  };
}

function sourceMap(data = fixture(), calls = []) {
  return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, async (...args) => { calls.push({ k, args }); return v; }]));
}

function request(query = "", token = TOKEN, method = "GET", extra = {}) {
  const headers = { ...extra };
  if (token != null) headers.authorization = "Bearer " + token;
  return new Request("https://politidex.fyi/api/admin/attention-report" + query, { method, headers });
}
function call(query = "", token = TOKEN, deps = {}, method = "GET") {
  return handle(request(query, token, method), {
    env: ENV, auth, sources: sourceMap(), now: () => NOW, limiter: createRateLimiter(), ...deps,
  });
}

const originalFetch = globalThis.fetch;
globalThis.fetch = async () => { throw new Error("network disabled in test"); };

try {
  await test("requires the curator login or the read-only token", async () => {
    const calls = [];
    const deps = { sources: sourceMap(fixture(), calls) };
    assert.equal((await call("", null, deps)).status, 401);
    assert.equal((await call("", "wrong-token", deps)).status, 401);
    assert.equal((await call("", firebase("someone@example.com"), deps)).status, 403);
    assert.equal(calls.length, 0, "unauthorized requests must not read data");
    const ok = await call("", TOKEN, deps);
    assert.equal(ok.status, 200);
    assert.match(ok.headers.get("cache-control"), /no-store/);
    assert.equal((await call("", firebase())).status, 200);
    assert.equal((await call("", TOKEN, { env: {} })).status, 401);
    assert.equal((await call("", "short", { env: { COMPASS_FRICTION_READ_TOKEN: "short" } })).status, 401);
    assert.equal((await call("?token=" + TOKEN, null)).status, 401);
  });

  await test("returns JSON and markdown with every dashboard alert and report section", async () => {
    const data = fixture();
    const res = await call("", TOKEN, { sources: sourceMap(data) });
    const body = await res.json();
    const dash = loadDashboard();
    const expected = dash.pdxAdminAlerts.collect({
      engines: {
        summary: data.summary, voteActions: data.votes, vrHealth: { health: data.health },
        crec: data.floor, engines: data.engines,
      },
      health: data.health, campaign: data.campaign,
    });
    assert.deepEqual(body.alerts.map((a) => a.key), Array.from(expected, (a) => a.key));
    assert.ok(body.alerts.some((a) => a.key === "parity-incomplete"));
    assert.ok(body.engines.length > 0);
    assert.equal(body.pipeline_two.items[0].id, 7);
    assert.equal(body.compass_demand_gaps.total_gaps, 4);
    assert.equal(body.generator_suggestions.failing[0].reason, "HTTP 503");

    const mdRes = await call("?format=md");
    assert.equal(mdRes.status, 200);
    assert.match(mdRes.headers.get("content-type"), /text\/markdown/);
    assert.equal(mdRes.headers.get("x-report-alerts"), String(body.alerts.length));
    const md = await mdRes.text();
    for (const text of [
      "## Needs attention", "## Engine status and health", "## System summary",
      "## Official-records verification", "## Generator Suggestions", "## Compass demand gaps",
      "## Pipeline Two review queue", "https://example.org/bad", "HTTP 503",
      "I oppose these cuts.", "These cuts are needed.", "conflicts with an existing card",
    ]) assert.ok(md.includes(text), "markdown missing " + text);
    assert.ok(!md.includes(TOKEN));
  });

  await test("a timed-out or failing source becomes an error line while other sources return", async () => {
    let lateReject;
    const sources = sourceMap();
    sources.summary = () => new Promise((_, reject) => { lateReject = reject; });
    sources.compass = () => { throw new Error("compass store offline"); };
    const started = Date.now();
    const res = await call("?format=md", TOKEN, { sources, timeoutMs: 40 });
    assert.equal(res.status, 200);
    assert.ok(Date.now() - started < 2000);
    const md = await res.text();
    assert.match(md, /Error — summary: summary timed out after 40 ms/);
    assert.match(md, /Error — compass: compass store offline/);
    assert.ok(md.includes("I oppose these cuts."));
    assert.ok(md.includes("The dashboard could not load engine status"));
    lateReject(new Error("late failure"));
    await new Promise((r) => setTimeout(r, 10));

    const j = await (await call("", TOKEN, { sources: { ...sourceMap(), health: async () => { throw new Error("health offline"); } } })).json();
    assert.equal(j.partial, true);
    assert.equal(j.health, null);
    assert.deepEqual(j.errors, [{ source: "health", error: "health offline" }]);
  });

  await test("validates and passes pagination", async () => {
    const calls = [];
    const res = await call("?limit=25&offset=50", TOKEN, { sources: sourceMap(fixture(), calls) });
    assert.equal(res.status, 200);
    assert.deepEqual(calls.find((c) => c.k === "pipeline").args[1], { limit: 25, offset: 50 });
    for (const q of ["?limit=0", "?limit=501", "?limit=abc", "?offset=-1", "?offset=1.5", "?format=xml"]) {
      assert.equal((await call(q)).status, 400, q);
    }
  });

  await test("rate-limits requests and resets after the window", async () => {
    const limiter = createRateLimiter();
    let now = NOW.getTime();
    const deps = { limiter, now: () => new Date(now) };
    for (let i = 0; i < 30; i++) assert.equal((await call("", TOKEN, deps)).status, 200);
    const blocked = await call("", TOKEN, deps);
    assert.equal(blocked.status, 429);
    assert.ok(Number(blocked.headers.get("retry-after")) > 0);
    now += 60_001;
    assert.equal((await call("", TOKEN, deps)).status, 200);

    const guesses = createRateLimiter();
    for (let i = 0; i < 60; i++) assert.equal((await call("", "wrong", { limiter: guesses })).status, 401);
    assert.equal((await call("", "wrong", { limiter: guesses })).status, 429);
  });

  function memoryStore(initial = {}) {
    const data = new Map(Object.entries(initial));
    const writes = [];
    return {
      data, writes,
      async get(k) { return data.has(k) ? structuredClone(data.get(k)) : null; },
      async getWithMetadata(k) { return data.has(k) ? { data: structuredClone(data.get(k)), etag: "1" } : null; },
      async setJSON(k, v) { writes.push(["setJSON", k]); data.set(k, v); },
      async set(k, v) { writes.push(["set", k]); data.set(k, v); },
      async delete(k) { writes.push(["delete", k]); data.delete(k); },
    };
  }

  await test("rejects every write method without reading or changing data", async () => {
    const calls = [];
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
      const ops = await call("", TOKEN, { sources: sourceMap(fixture(), calls) }, method);
      assert.ok([401, 405].includes(ops.status), method + " ops " + ops.status);
      const curator = await call("", firebase(), { sources: sourceMap(fixture(), calls) }, method);
      assert.equal(curator.status, 405, method);
    }
    assert.equal(calls.length, 0);
  });

  await test("system summary used by the report never writes snapshots and times out individual inputs", async () => {
    const store = memoryStore();
    const writeSnapshots = async () => { store.writes.push(["writeSnapshots"]); };
    const deps = {
      auth, now: () => NOW, roster: [{ politician_id: "a" }], people: {}, switchEnv: {},
      rotationStore: store, suggestionsStore: store, crecStore: store, budgetStore: store,
      stances: async () => [{ politician_id: "a", n: 2, strong: 1, recent: 1 }],
      formalPids: async () => ["a"], floorTotals: async () => null,
      discoveryBudget: async () => null, snapshots: async () => null, writeSnapshots,
      heartbeat: async () => null, youtubeUnits: async () => null, engineJobs: async () => null,
    };
    const summary = await readOnlySystemSummary(100, deps);
    assert.equal(summary.roster.total, 1);
    assert.deepEqual(store.writes, []);

    // The existing dashboard still records its snapshot; the report alone is read-only.
    await summaryHandle(request("", firebase()), deps);
    assert.deepEqual(store.writes, [["writeSnapshots"]]);

    const partial = await readOnlySystemSummary(40, { ...deps, formalPids: () => new Promise(() => {}) });
    assert.equal(partial.roster.total, 1);
    assert.equal(partial.stances.pairs, 2);
    assert.ok(partial.notes.some((n) => /formal voting record unavailable — timed out/.test(n)), JSON.stringify(partial.notes));
    assert.equal(store.writes.length, 1);
  });

  await test("attention report summary uses precomputed counts without writing or refreshing", async () => {
    const store = memoryStore();
    const cacheStore = memoryStore();
    let clock = Date.now(), refreshes = 0;
    const visited = [];
    const deps = {
      auth, now: () => NOW, roster: [{ politician_id: "a" }], people: {}, switchEnv: {},
      rotationStore: store, suggestionsStore: store, crecStore: store, budgetStore: store,
      stances: async () => { visited.push("stances"); return [{ politician_id: "a", n: 1, strong: 1, recent: 0 }]; },
      formalPids: async () => { visited.push("formal"); return ["a"]; },
      floorTotals: async () => { visited.push("floor"); return null; },
      discoveryBudget: async () => null, snapshots: async () => null,
      writeSnapshots: async () => { store.writes.push(["writeSnapshots"]); },
      heartbeat: async () => null, youtubeUnits: async () => null, engineJobs: async () => null,
    };
    await C.writeDashboardCache(cacheStore, "production", "stated positions", [{ politician_id: "a", n: 7, strong: 3, recent: 1 }], clock);
    await C.writeDashboardCache(cacheStore, "production", "formal voting record", ["a"], clock);
    await C.writeDashboardCache(cacheStore, "production", "floor-remarks totals", { total: 10 }, clock);
    cacheStore.writes.length = 0;
    const run = () => readOnlySystemSummary(100, {
      ...deps,
      cache: C.makeDashboardCache({ req: request(""), scope: "production", store: cacheStore, readOnly: true, now: () => clock, refresh: async () => { refreshes++; } }),
    });
    const cached = await run();
    assert.equal(cached.stances.pairs, 7);
    assert.deepEqual(visited, [], "precomputed counts avoid database reads");

    clock += C.ADMIN_CACHE_WARN_MS + 1;
    const stale = await run();
    assert.equal(stale.stances.pairs, 7);
    assert.ok(stale.notes.some((n) => /stated positions: showing saved counts/.test(n)), JSON.stringify(stale.notes));
    assert.deepEqual(visited, []);

    cacheStore.data.clear();
    const missing = await run();
    assert.equal(missing.stances.pairs, 1);
    assert.deepEqual([...visited].sort(), ["floor", "formal", "stances"], "a cache miss reads the live counts");
    assert.equal(refreshes, 0);
    assert.deepEqual(cacheStore.writes, []);
    assert.equal(cacheStore.data.size, 0);
    assert.deepEqual(store.writes, []);
  });

  function queueDb() {
    const rows = [
      {
        id: 3, politician_id: "person-a", issue_key: "spending", stance: "oppose", source_lane: "govinfo_hearing",
        title: "Hearing", source_label: "GovInfo", source_url: "https://example.org/3", source_date: "2026-12-01",
        quote: "I oppose these cuts.", reasons: ["direction conflict"], decision: "review", review_status: "pending",
        confidence: 0.9, conflict: null, existing_stance: "support", existing_quote: "These cuts are needed.",
        existing_status: "active", existing_url: "https://example.org/old", existing_label: "Old source",
      },
      {
        id: 2, politician_id: "person-b", issue_key: "energy", stance: "support", source_lane: "youtube",
        title: null, source_label: "Video", source_url: "https://example.org/2", source_date: "2026-11-30",
        quote: "We need more energy.", reasons: ["unclear speaker"], decision: "review", review_status: "pending",
        confidence: 0.5, conflict: null,
      },
      {
        id: 1, politician_id: "person-c", issue_key: "energy", stance: "oppose", source_lane: "x",
        title: null, source_label: "X", source_url: "https://example.org/1", source_date: "2026-11-29",
        quote: "Stop this project.", reasons: [], decision: "attached", review_status: "approved",
        confidence: 0.5, conflict: null,
      },
    ];
    const queries = [];
    return {
      queries,
      async execute(q) {
        const { sql, params } = dialect.sqlToQuery(q);
        queries.push(sql);
        assert.match(sql.trim(), /^SELECT\b/i, "queue must only read");
        if (/GROUP BY 1, 2, 3/.test(sql)) {
          return rows.map((r) => ({ decision: r.decision, review_status: r.review_status, source_lane: r.source_lane, n: 1 }));
        }
        if (/ORDER BY i\.id$/.test(sql.trim())) return rows.filter((r) => r.decision === "attached");
        if (/i\.id IN/.test(sql)) return rows.filter((r) => params.includes(r.id));
        return rows;
      },
    };
  }

  await test("queue pagination returns pending items and conflicting cards using only SELECT queries", async () => {
    const db = queueDb();
    const first = await readPipelineQueue(db, { limit: 1, offset: 0 });
    assert.equal(first.pending_total, 3);
    assert.equal(first.items.length, 1);
    assert.equal(first.next_offset, 1);
    assert.deepEqual(first.items[0], {
      id: 3, politician_id: "person-a", issue_key: "spending", direction: "oppose", lane: "govinfo_hearing",
      source_title: "Hearing", source_url: "https://example.org/3", source_date: "2026-12-01",
      quote: "I oppose these cuts.", reasons: ["direction conflict"],
      conflicting_cards: [{
        kind: "pipeline", quote: "These cuts are needed.", direction: "support",
        source_title: "Old source", source_url: "https://example.org/old", source_date: null,
      }],
      existing_card: null,
    });
    const rest = await readPipelineQueue(db, { limit: 10, offset: 1 });
    assert.deepEqual(rest.items.map((i) => i.id), [2, 1]);
    assert.equal(rest.next_offset, null);
    assert.ok(rest.items[1].reasons.includes("the existing card no longer agrees with this direction"));
    assert.deepEqual(rest.items[0].conflicting_cards, []);
    assert.equal(first.by_status.review, 3);

  });

  await test("health check can evaluate current health without saving it", async () => {
    const { build } = await import("esbuild");
    const bundled = await build({
      entryPoints: [new URL("netlify/lib/vr-health-run.ts", root).pathname],
      bundle: true, platform: "node", format: "cjs", write: false, logLevel: "silent",
      packages: "external",
      plugins: [{
        name: "stub-db",
        setup(b) {
          b.onResolve({ filter: /db\/index(\.js)?$|vr-ingest(\.js)?$/ }, (args) => ({ path: args.path, namespace: "stub" }));
          b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({
            contents: "export const db = {}; export function buildHouseRawVote() {} export async function loadMemberMap() { return {}; }",
            loader: "js",
          }));
        },
      }],
    });
    const { createRequire } = await import("node:module");
    const mod = { exports: {} };
    const require = createRequire(import.meta.url);
    new Function("require", "module", "exports", bundled.outputFiles[0].text)(require, mod, mod.exports);
    // The health runner reads switches from Blob storage; run without a Blob context.
    const store = memoryStore();
    const exec = memoryStore();
    const deps = { store, execStateStore: exec, now: () => NOW.getTime() };
    const h = await mod.exports.healthSection({ ...deps, write: false });
    assert.ok(Array.isArray(h.failures));
    assert.deepEqual(store.writes, []);
    assert.deepEqual(exec.writes, []);
    await mod.exports.healthSection(deps);
    assert.ok(store.writes.length > 0, "existing health reads still save their result");
  });

  await test("dashboard copies the markdown report and shows the counts", async () => {
    const elements = {};
    const listeners = {};
    for (const id of ["pipeline-two", "admin-alerts-body", "admin-alerts-title", "admin-copy-report", "admin-report-status", "admin-report-counts", "admin-report-fallback"]) {
      elements[id] = { id, textContent: "", innerHTML: "", hidden: false, disabled: false };
    }
    let copied = "";
    const requests = [];
    const window = {
      document: {
        documentElement: { classList: { contains: () => false } },
        getElementById: (id) => elements[id] || null,
        querySelector: () => null, querySelectorAll: () => [],
        addEventListener: (name, fn) => { (listeners[name] ||= []).push(fn); },
      },
      location: { hash: "" },
      localStorage: { getItem: () => null, setItem() {} },
      setTimeout, addEventListener() {},
      firebase: { auth: () => ({ currentUser: { getIdToken: async () => "curator-token" } }) },
      navigator: { clipboard: { writeText: async (text) => { copied = text; } } },
      fetch: async (url, opts) => {
        requests.push({ url, opts });
        const second = requests.length > 1;
        return new Response(second ? "second page" : "# report", {
          headers: {
            "x-report-alerts": "2", "x-report-pending": "3", "x-report-returned": second ? "1" : "2",
            ...(second ? {} : { "x-report-next-offset": "2" }),
          },
        });
      },
    };
    window.window = window;
    vm.createContext(window);
    // Reverse order is possible because cloned admin scripts load asynchronously.
    vm.runInContext(read("admin-layout.js"), window);
    window.pdxAdminLayout.init();
    vm.runInContext(read("admin-alerts.js"), window);
    const target = { closest: (sel) => sel === "#admin-copy-report" ? elements["admin-copy-report"] : null, parentElement: null };
    for (const fn of listeners.click) fn({ target });
    for (let i = 0; i < 50 && !elements["admin-report-status"].textContent.includes("copied"); i++) {
      await new Promise((r) => setTimeout(r, 10));
    }
    assert.equal(copied, "# report\nsecond page");
    assert.equal(elements["admin-report-status"].textContent, "Report copied.");
    assert.equal(elements["admin-report-counts"].textContent, "2 alerts, 3 of 3 pending review items");
    assert.equal(requests[0].opts.headers.authorization, "Bearer curator-token");
    assert.match(requests[0].url, /^\/api\/admin\/attention-report\?format=md/);
    assert.equal(elements["admin-copy-report"].disabled, false);

    const html = read("admin.html");
    const section = html.slice(html.indexOf('<section id="admin-alerts"'), html.indexOf('<div id="admin-alerts-body"'));
    assert.ok(section.includes('id="admin-copy-report"'));
    assert.ok(html.indexOf('src="/admin-alerts.js"') > html.indexOf('<template id="pdx-admin-tools"'));
    assert.deepEqual(Object.keys(defaultSources()).sort(), ["campaign", "compass", "engines", "floor", "health", "pipeline", "suggestions", "summary", "votes"]);
  });
} finally {
  globalThis.fetch = originalFetch;
}

console.log(`${failed ? "✗" : "✓"} admin attention report: ${passed} passed, ${failed} failed`);
if (failed) process.exitCode = 1;
