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

console.log(`${pass} passed, ${fails.length} failed`);
if (fails.length) process.exit(1);
