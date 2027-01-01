#!/usr/bin/env node
// test-stated-positions-pid.mjs — GET /api/stated-positions?pid= returns the same cards
// for that person as the full list, through the same evidence gate.
//   1. cardsBody on one person's rows gives exactly the cards the full body has for them
//   2. unbackedRows judges each row on its own evidence, so a person's subset gets the
//      same verdicts as the full check
//   3. the endpoint slices ?pid= from the built copy, builds a missing copy's pid from
//      that person's rows with the same gate, and keeps the built copy in Netlify Blobs
//   4. stance-helpers.js asks ?pid= on a person file and the full list elsewhere
//   node scripts/test-stated-positions-pid.mjs
import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import assert from "node:assert/strict";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SP = await import(pathToFileURL(path.join(root, "netlify/lib/stated-positions-core.mjs")).href);
let pass = 0; const fails = [];
async function t(name, fn) { try { await fn(); pass++; console.log(`  ✓ ${name}`); } catch (e) { fails.push(name); console.log(`  ✗ ${name}\n     ${String(e?.message || e)}`); } }

const row = (pid, issueKey, extra = {}) => ({
  politicianId: pid, issueKey, stance: "support", status: "active", provenance: "pipeline",
  text: `We will act on ${issueKey}.`, sourceUrl: `https://example.com/${pid}/${issueKey}`, sourceLabel: "Source: campaign page",
  confidence: "high", strength: "strong", strongCount: 1, weakCount: 0, evidence: [`${pid}/${issueKey}/1.json`], ...extra,
});
const rows = [
  row("trump", "border_wall"), row("trump", "tariffs_growth"), row("trump", "energy_production", { evidence: [] }),
  row("lee", "national_debt"), row("lee", "cut_spending"), row("massie", "audit_fed"),
  row("trump", "withdrawn_key", { status: "withdrawn" }),
];

await t("one person's rows give exactly the cards the full body carries for them", () => {
  const full = SP.cardsBody(rows, {});
  for (const pid of ["trump", "lee", "massie", "nobody"]) {
    const mine = SP.cardsBody(rows.filter((r) => r.politicianId === pid), {});
    assert.deepEqual(mine.cards[pid] || [], full.cards[pid] || [], pid);
    assert.equal(mine.count, (full.cards[pid] || []).length, pid + " count");
  }
  assert.ok(!(full.cards.trump || []).some((c) => c.issueKey === "energy_production"), "a row with no evidence is not served");
});

await t("the evidence check gives a person's subset the same verdicts as the full check", async () => {
  const risky = [
    row("trump", "a", { sourceLabel: "Source: news article", sourceUrl: "https://news.example.org/x" }),
    row("lee", "b", { sourceLabel: "Source: news article", sourceUrl: "https://news.example.org/y" }),
  ];
  const docs = { "trump/a/1.json": { politician_id: "trump", link: "https://news.example.org/x", excerpt: "Someone said something." } };
  const readDoc = async (k) => docs[k] || null;
  const all = await SP.unbackedRows([...rows, ...risky], { readDoc });
  const sub = await SP.unbackedRows([...rows, ...risky].filter((r) => r.politicianId === "trump"), { readDoc });
  const trumpAll = [...all].filter((id) => id.startsWith("trump|")).sort();
  assert.deepEqual([...sub].sort(), trumpAll);
});

await t("endpoint: ?pid= slices the built copy, uses the same gate, stores the copy in Blobs", () => {
  const src = readFileSync(path.join(root, "netlify/functions/stated-positions.mts"), "utf8");
  assert.match(src, /searchParams\.has\("pid"\)/);
  assert.match(src, /out = pids \? slicePids\(full, pids\) : full/);
  assert.match(src, /buildPidBody[\s\S]*unbackedFor\(active, flags, t\)/);
  assert.match(src, /cardsBody\(active, ISSUE_TOPIC_LABELS, \{ hiddenKey, unbacked \}\)/);
  assert.match(src, /SNAPSHOT_STORE_NAME = "stated-positions-built"/);
  assert.match(src, /waitUntil/);
  assert.match(src, /server-timing/);
});

await t("client: a person file asks ?pid= with its id and alias forms; other pages ask the full list", () => {
  const src = readFileSync(path.join(root, "stance-helpers.js"), "utf8");
  assert.match(src, /fetch\(_pipelineUrl\(\)/);
  assert.match(src, /if \(!_isPersonFile\(\)\) return PIPELINE_ENDPOINT;/);
  assert.match(src, /PIPELINE_ENDPOINT \+ '\?pid=' \+ ids\.map\(encodeURIComponent\)\.join\(','\)/);
});


await t("endpoint: cached full, pid, cold pid, pipeline and keys responses preserve supporting evidence", async () => {
  const { build } = await import("esbuild");
  const { createRequire } = await import("node:module");
  const store = new Map();
  let supportReads = 0;
  const support = [
    { politician_id: "roger_williams", issue_key: "china_policy", stance: "support", quote: "Another supporting quote.", source_url: "https://williams.house.gov/support" },
    { politician_id: "tony_wied", issue_key: "econ_smallbiz", stance: "support", quote: "Curated supporting quote.", source_url: "https://wied.house.gov/support" },
  ];
  const makeRows = [
    row("roger_williams", "china_policy", { pipelineLabel: "other" }),
    row("roger_williams", "china_policy", { pipelineLabel: "pipeline_two", sourceUrl: "https://example.com/second" }),
  ];
  const db = { select: () => ({ from: () => ({ where: async () => makeRows }) }) };
  const mocks = {
    "../../db/index.js": { db },
    "../../db/schema.js": { pdxStatedPositions: { status: "status", politicianId: "politicianId" } },
    "@netlify/blobs": { getStore: () => ({
      get: async (k) => store.has(k) ? structuredClone(store.get(k)) : null,
      setJSON: async (k, v) => { store.set(k, structuredClone(v)); },
    }) },
    "../lib/rate-limit.js": { limitPublicRead: async () => null },
    "../lib/public-cdn-cache.mjs": { publicCdnHeaders: () => ({}) },
  };
  const endpoint = path.join(root, "netlify/functions/stated-positions.mts");
  const actualSupport = await import(pathToFileURL(path.join(root, "netlify/lib/pipeline-two-supporting.mjs")).href);
  globalThis.__pdxSupportTest = {
    loadSupportingCandidates: async () => { supportReads++; return support; },
    selectSupporting: (x) => x,
    applySupportingEvidence: actualSupport.applySupportingEvidence,
  };
  const cardBody = (list) => ({
    cards: { roger_williams: list.map((r) => ({
      issueKey: r.issueKey, pos: r.stance, issueStance: r.stance, text: r.text,
      source: { label: r.sourceLabel, url: r.sourceUrl }, pipelineLabel: r.pipelineLabel,
    })) },
    count: list.length, version: 1,
  });
  globalThis.__pdxCoreTest = {
    ...SP, cardsBody: cardBody, unbackedRows: async () => new Set(),
  };
  const exportModule = (ns, names) => names.map((n) => "export const " + n + " = globalThis." + ns + "." + n + ";").join("\n");
  const result = await build({
    entryPoints: [endpoint], bundle: true, write: false, platform: "node", format: "cjs", logLevel: "silent",
    plugins: [{ name: "mock-endpoint-services", setup(b) {
      b.onResolve({ filter: /.*/ }, (args) => {
        if (args.importer !== endpoint) return;
        const known = Object.keys(mocks);
        if (known.includes(args.path)) return { path: args.path, namespace: "mock" };
        if (args.path === "../lib/stated-positions-core.mjs" || args.path === "../lib/pipeline-two-supporting.mjs")
          return { path: args.path, namespace: "mock" };
      });
      b.onLoad({ filter: /.*/, namespace: "mock" }, (args) => {
        if (args.path === "../lib/stated-positions-core.mjs")
          return { contents: exportModule("__pdxCoreTest", ["cardsBody","toCard","keysBody","unbackedRows","rowAtRisk","rowId"]) };
        if (args.path === "../lib/pipeline-two-supporting.mjs")
          return { contents: exportModule("__pdxSupportTest", ["loadSupportingCandidates","selectSupporting","applySupportingEvidence"]) };
        globalThis.__pdxMocks ??= {};
        globalThis.__pdxMocks[args.path] = mocks[args.path];
        return { contents: Object.keys(mocks[args.path]).map((n) =>
          "export const " + n + " = globalThis.__pdxMocks[" + JSON.stringify(args.path) + "][" + JSON.stringify(n) + "];").join("\n") };
      });
    } }],
  });
  const load = () => {
    const module = { exports: {} };
    new Function("require","module","exports",result.outputFiles[0].text)(createRequire(endpoint),module,module.exports);
    return module.exports.default;
  };
  const get = async (handler, q = "") => {
    const pending = [];
    const res = await handler(new Request("https://example.com/api/stated-positions" + q), { waitUntil: (p) => pending.push(p) });
    assert.equal(res.status, 200, q);
    const body = await res.json();
    await Promise.all(pending);
    return body;
  };
  try {
    let h = load();
    const coldPid = await get(h, "?pid=tony_wied");
    assert.equal(coldPid.count, makeRows.length);
    assert.deepEqual(Object.keys(coldPid.supportingEvidence || {}), ["tony_wied"]);

    store.clear(); h = load();
    const full = await get(h);
    assert.equal(full.cards.roger_williams[0].sources.at(-1).excerpt, "Another supporting quote.");
    assert.equal(full.cards.roger_williams[0].text, makeRows[0].text);
    assert.deepEqual(Object.keys(full.supportingEvidence).sort(), ["roger_williams","tony_wied"]);
    const reads = supportReads;

    const fresh = load(); // Read the stored copy, without warm module memory.
    const pid = await get(fresh, "?pid=roger_williams");
    assert.deepEqual(pid.cards.roger_williams, full.cards.roger_williams);
    assert.deepEqual(Object.keys(pid.supportingEvidence), ["roger_williams"]);
    const filtered = await get(fresh, "?pid=roger_williams&pipeline=pipeline_two");
    assert.equal(filtered.cards.roger_williams.length, 1);
    assert.equal(filtered.cards.roger_williams[0].sources.at(-1).excerpt, "Another supporting quote.");
    const other = await get(fresh, "?pipeline=other");
    assert.equal(other.supportingEvidence, undefined);
    assert.equal(other.cards.roger_williams[0].sources, undefined);
    const keys = await get(fresh, "?view=keys");
    assert.equal(keys.supportingEvidence, undefined);
    assert.deepEqual(keys.keys.roger_williams, ["china_policy"]);
    assert.equal((await get(fresh, "?pid=")).supportingEvidence, undefined);
    assert.equal(supportReads, reads);

    // Preview and production share the site-wide Blob store, but not their data.
    store.clear(); h = load();
    makeRows[1].issueKey = "another_issue";
    const callDeploy = async (host, deploy, q = "") => {
      const pending = [];
      const res = await h(new Request("https://" + host + "/api/stated-positions" + q), { deploy, waitUntil: (p) => pending.push(p) });
      assert.equal(res.status, 200);
      const body = await res.json();
      body.testSource = res.headers.get("server-timing");
      body.testCache = res.headers.get("cache-control");
      await Promise.all(pending);
      return body;
    };
    const prod = { id: "prod1", context: "production" };
    const preview = { id: "preview1", context: "deploy-preview" };
    const previewHost = "deploy-preview-2062--politidex-org.netlify.app";
    const previewKey = "deploy-preview/" + previewHost + "/cards-v2";
    const original = makeRows[0].stance;
    makeRows[0].stance = "support";
    await callDeploy("politidex.fyi", prod);
    // Simulate the production cache written before this change.
    delete store.get("cards-v2").fingerprints;
    delete store.get("cards-v2").deployId;
    const prodSaved = structuredClone(store.get("cards-v2"));
    assert.ok(prodSaved);

    makeRows[0].stance = "oppose";
    h = load();
    const cold = await callDeploy(previewHost, preview);
    assert.match(cold.testSource, /reconciled/);
    assert.equal(cold.cards.roger_williams[0].issueStance, "oppose");
    assert.equal(store.get(previewKey).body.cards.roger_williams[0].issueStance, "oppose");
    assert.deepEqual(store.get("cards-v2"), prodSaved);
    assert.match((await callDeploy(previewHost, preview)).testSource, /src;desc="snapshot"/);

    makeRows[0].stance = "mixed";
    const redeployed = await callDeploy(previewHost, { id: "preview2", context: "deploy-preview" });
    assert.match(redeployed.testSource, /reconciled/);
    assert.equal(redeployed.cards.roger_williams[0].issueStance, "mixed");
    assert.deepEqual(store.get("cards-v2"), prodSaved);

    const anotherPreview = await callDeploy("deploy-preview-2063--politidex-org.netlify.app", { id: "anotherPreview", context: "deploy-preview" }, "?pid=roger_williams");
    assert.equal(anotherPreview.cards.roger_williams[0].issueStance, "mixed");
    assert.ok(store.has("deploy-preview/deploy-preview-2063--politidex-org.netlify.app/rebuild-lock"));
    assert.deepEqual(store.get("cards-v2"), prodSaved);

    // A new production deployment immediately serves the existing production copy.
    h = load();
    const nextProd = await callDeploy("politidex.fyi", { id: "prod2", context: "production" });
    assert.match(nextProd.testSource, /snapshot-stale/);
    assert.equal(nextProd.cards.roger_williams[0].issueStance, "support");
    assert.equal(store.get("cards-v2").deployId, "prod2");
    assert.equal(store.get("cards-v2").body.cards.roger_williams[0].issueStance, "mixed");

    h = load();
    const [a, b] = await Promise.all([
      callDeploy("politidex.fyi", { id: "prod2", context: "production" }),
      callDeploy(previewHost, { id: "preview2", context: "deploy-preview" }),
    ]);
    assert.equal(a.cards.roger_williams[0].issueStance, "mixed");
    assert.equal(b.cards.roger_williams[0].issueStance, "mixed");
    makeRows[0].stance = original;
  } finally {
    delete globalThis.__pdxSupportTest;
    delete globalThis.__pdxCoreTest;
    delete globalThis.__pdxMocks;
  }
});



console.log(`${pass} passed, ${fails.length} failed`);
if (fails.length) process.exit(1);
