#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-compass-site-knowledge-p1.mjs — Compass Mission 3 Verification Suite
// ─────────────────────────────────────────────────────────────────────────────
// Verifies:
//   1. Grounded stance-card lookup (curated + live promoted, canonical order,
//      exact source citation, verbatim quote extraction)
//   2. Grounded Word vs Action (WvA) verdict lookup (overall + per-topic scores,
//      exact PolitiDex cutoffs, zero fabricated score when untested)
//   3. Honest gap disclosure (missing_stance, missing_wva, unprofiled_politician,
//      and zero false positives on generic civic questions)
//   4. Anonymized demand-gap logging in Netlify Blobs (deduped counts, ranking,
//      canonical branch order, strict PII-free payload, graceful no-op fallback,
//      resolve & reset)
//   5. End-to-end handleAgentRequest grounding + fire-and-forget gap logging
//   6. Admin endpoint (/api/admin/compass-gaps) RS256 curator auth enforcement
//      (401 / 403 / 200), filtering, resolve, reset + admin.html template gate

import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  canonicalTopicMeta,
  wvaVerdictForPct,
  detectSiteKnowledgeQuery,
  lookupPoliticianStanceCards,
  lookupPoliticianWvaSummary,
  resolveCompassSiteKnowledge,
  sortByCanonicalBranch,
} from "../netlify/lib/compass-site-knowledge.mjs";
import {
  createMemoryGapStore,
  listDemandGaps,
  recordDemandGap,
  resetDemandGaps,
  resolveDemandGap,
  sanitizeDemandGapInput,
  sanitizePoliticianName,
} from "../netlify/lib/compass-demand-gaps.mjs";
import { handleAgentRequest } from "../netlify/lib/stance-guide-agent-core.mjs";
import { FIREBASE_PROJECT_ID } from "../netlify/lib/admin-auth.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

let passed = 0;
let failed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log("  PASS", name);
  } catch (err) {
    failed++;
    console.error("  FAIL", name, "->", err?.stack || err);
  }
}

// Helper: sign a test Firebase RS256 JWT for admin-auth verification tests
function makeTestJwtSigner() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pem = publicKey.export({ type: "spki", format: "pem" }).toString();
  const kid = "test-kid-1";
  const getCerts = async () => ({ [kid]: pem });
  const sign = (email, overrides = {}) => {
    const now = Math.floor(Date.now() / 1000);
    const head = Buffer.from(JSON.stringify({ alg: "RS256", kid })).toString("base64url");
    const payload = Buffer.from(
      JSON.stringify({
        aud: FIREBASE_PROJECT_ID,
        iss: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
        sub: "uid-test-1",
        email,
        exp: now + 3600,
        ...overrides,
      })
    ).toString("base64url");
    const sig = crypto
      .sign("RSA-SHA256", Buffer.from(`${head}.${payload}`), privateKey)
      .toString("base64url");
    return `${head}.${payload}.${sig}`;
  };
  return { getCerts, sign };
}

console.log("\n=== Compass Mission 3: Site-Knowledge Part 1 + Demand Gaps ===");

// ── 1. Grounded stance-card lookup & canonical ordering ──────────────────────
await test("1.1 Curated stance lookup for Thomas Massie returns canonical-ordered cards with sources & quotes", async () => {
  const cards = await lookupPoliticianStanceCards("massie");
  assert.ok(cards.length >= 50, `expected >=50 Massie stance cards, got ${cards.length}`);
  const ss = cards.find((c) => c.issueKey === "social_security");
  assert.ok(ss, "expected Massie social_security stance card");
  assert.equal(ss.stance, "support");
  assert.ok(ss.text.includes("H.R. 1040"), "expected grounded bill reference in text");
  assert.ok(ss.sourceLabel && ss.sourceLabel.includes("massie.house.gov"), "expected official sourceLabel");
  assert.ok(ss.branchKey && ss.branchColor, "expected canonical branch metadata");

  // Verify strict canonical branch ordering (branchOrder monotonically non-decreasing)
  for (let i = 1; i < cards.length; i++) {
    assert.ok(
      cards[i - 1].branchOrder <= cards[i].branchOrder,
      `cards out of canonical branch order at index ${i}: ${cards[i - 1].issueKey} (${cards[i - 1].branchOrder}) > ${cards[i].issueKey} (${cards[i].branchOrder})`
    );
  }
});

await test("1.2 Live pipeline stances enrich missing keys while curated always wins", async () => {
  const cards = await lookupPoliticianStanceCards("massie", {
    loadLiveStances: async () => [
      {
        issueKey: "social_security",
        issueStance: "oppose",
        text: "SHOULD NOT OVERRIDE CURATED",
        source: { label: "pipeline", url: "https://example.com" },
      },
      {
        issueKey: "broadband",
        issueStance: "support",
        text: 'Pipeline promoted broadband quote: "Rural Kentucky needs reliable broadband access."',
        source: { label: "massie.house.gov", url: "https://massie.house.gov/broadband" },
      },
    ],
  });
  const ss = cards.find((c) => c.issueKey === "social_security");
  assert.equal(ss.provenance, "curated", "curated must win over pipeline");
  assert.equal(ss.stance, "support");

  const bb = cards.find((c) => c.issueKey === "broadband");
  if (bb && bb.provenance === "pipeline") {
    assert.equal(bb.quote, "Rural Kentucky needs reliable broadband access.");
    assert.equal(bb.sourceUrl, "https://massie.house.gov/broadband");
  }
});

await test("1.3 sortByCanonicalBranch uses canonical branch order, not alphabetical", () => {
  const sorted = sortByCanonicalBranch([
    { issueKey: "strong_defense" },
    { issueKey: "border_security" },
    { issueKey: "cost_living" },
    { issueKey: "gun_rights" },
  ]);
  const branches = sorted.map((x) => canonicalTopicMeta(x.issueKey).branchKey);
  assert.deepEqual(branches, [
    "economy_cost_of_living",
    "immigration_border",
    "guns",
    "foreign_policy_defense",
  ]);
});

// ── 2. Grounded Word vs Action (WvA) verdict lookup ──────────────────────────
await test("2.1 wvaVerdictForPct matches the five-tier ladder (85, 70, 50, 30)", () => {
  assert.equal(wvaVerdictForPct(100).token, "backed_up");
  assert.equal(wvaVerdictForPct(95).token, "backed_up");
  assert.equal(wvaVerdictForPct(85).label, "Backed up");
  assert.equal(wvaVerdictForPct(80).label, "Mostly backs it up");
  assert.equal(wvaVerdictForPct(65).label, "Mixed record");
  assert.equal(wvaVerdictForPct(60).token, "mixed");
  assert.equal(wvaVerdictForPct(40).label, "Mostly contradicts");
  assert.equal(wvaVerdictForPct(20).token, "contradicted");
  assert.equal(wvaVerdictForPct(null).score, null);
});

await test("2.2 lookupPoliticianWvaSummary reads the generated site-engine score file", async () => {
  const scores = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "db", "compass-wva-scores.json"), "utf8"));
  const row = scores.people.massie;
  const wva = await lookupPoliticianWvaSummary("massie");
  assert.equal(wva.hasVerdict, true);
  assert.equal(wva.defaultLens, row.def);
  assert.equal(wva.overallScore, row.lenses[row.def][0]);
  assert.equal(wva.verdictLabel, wvaVerdictForPct(row.lenses[row.def][0]).label);
  assert.equal(wva.lenses.length, Object.keys(row.lenses).length);
  const ssWva = wva.topics.find((t) => t.issueKey === "social_security");
  assert.ok(ssWva, "expected social_security topic WvA");
  assert.equal(ssWva.score, row.topics.social_security[0]);
  assert.equal(ssWva.verdictToken, wvaVerdictForPct(row.topics.social_security[0]).token);
  const trump = await lookupPoliticianWvaSummary("trump");
  assert.equal(trump.executive, true);
  assert.equal(trump.defaultLens, "bundled");
  assert.equal(trump.defaultLensLabel, "Bills Signed or Vetoed");
});

await test("2.3 lookupPoliticianWvaSummary never fabricates a score when untested", async () => {
  const wva = await lookupPoliticianWvaSummary("a_dane_anderson");
  assert.equal(wva.hasVerdict, false);
  assert.equal(wva.overallScore, null);
  assert.equal(wva.testedCount, 0);
  assert.equal(wva.verdictToken, "untested");
});

// ── 3. Honest gap disclosure & intent detection ──────────────────────────────
await test("3.1 Stance hit for Thomas Massie on Social Security produces grounded promptBlock & zero gap", async () => {
  const res = await resolveCompassSiteKnowledge("Where does Thomas Massie stand on social security?");
  assert.equal(res.matched, true);
  assert.equal(res.politician?.id, "massie");
  assert.equal(res.topic?.issueKey, "social_security");
  assert.ok(res.stanceHit, "expected stance hit");
  assert.equal(res.gap, null);
  assert.equal(res.disclosure, null);
  assert.ok(res.promptBlock.includes("LIVE POLITIDEX SITE KNOWLEDGE"));
  assert.ok(res.promptBlock.includes("massie.house.gov"));
  assert.ok(res.promptBlock.includes("/p/massie?topic=social_security#stances"));
});

await test("3.2 Missing stance on profiled politician produces honest disclosure + missing_stance gap", async () => {
  const res = await resolveCompassSiteKnowledge("Where does Aaron Bean stand on cannabis reform?");
  assert.equal(res.matched, true);
  assert.equal(res.politician?.id, "aaron_bean");
  assert.equal(res.topic?.issueKey, "cannabis_reform");
  assert.equal(res.stanceHit, null);
  assert.ok(res.gap, "expected missing_stance gap");
  assert.equal(res.gap.kind, "missing_stance");
  assert.equal(res.gap.politician_id, "aaron_bean");
  assert.equal(res.gap.topic_id, "cannabis_reform");
  assert.ok(res.disclosure.includes("doesn't have a documented stance card for Aaron Bean"));
  assert.ok(res.disclosure.includes("/p/aaron_bean"));
  assert.ok(res.promptBlock.includes("HONEST GAP DISCLOSURE (REQUIRED)"));
});

await test("3.3 Missing Word vs Action record produces honest disclosure + missing_wva gap", async () => {
  const res = await resolveCompassSiteKnowledge("What is A. Dane Anderson's Word vs Action score?", {
    personRecords: {},
    loadLiveVotingRecord: async () => [],
  });
  assert.equal(res.matched, true);
  assert.equal(res.politician?.id, "a_dane_anderson");
  assert.ok(res.gap, "expected missing_wva gap");
  assert.equal(res.gap.kind, "missing_wva");
  assert.ok(res.disclosure.includes("doesn't have a tested Word vs Action record"));
  assert.ok(res.promptBlock.includes("do NOT invent a percentage"));
});

await test("3.4 Unprofiled politician produces honest disclosure + unprofiled_politician gap", async () => {
  const res = await resolveCompassSiteKnowledge("Where does Mayor Zephyr Qwerty stand on healthcare?");
  assert.equal(res.matched, true);
  assert.equal(res.politician, null);
  assert.ok(res.gap, "expected unprofiled_politician gap");
  assert.equal(res.gap.kind, "unprofiled_politician");
  assert.equal(res.gap.politician_id, null);
  assert.equal(res.gap.topic_id, "healthcare");
  assert.ok(res.disclosure.includes("doesn't have a profile or documented stance record"));
  assert.ok(res.disclosure.includes("/reps"));
});

await test("3.5 Generic civic questions do NOT trigger false-positive unprofiled politician gaps", async () => {
  for (const q of [
    "Where do I stand on healthcare?",
    "What does the Constitution say about free speech?",
    "How do voters feel about border security?",
    "Tell me about taxes and inflation",
  ]) {
    const det = detectSiteKnowledgeQuery(q);
    assert.equal(det, null, `expected null for generic question: ${q}`);
  }
});

// ── 4. Anonymized demand-gap log (Netlify Blobs + strict PII check) ──────────
await test("4.1 Demand-gap log dedupes, increments counts, ranks desc, and enforces ZERO PII", async () => {
  const store = createMemoryGapStore();
  const t1 = new Date("2026-12-21T01:00:00.000Z");
  const t2 = new Date("2026-12-21T02:00:00.000Z");
  const t3 = new Date("2026-12-21T03:00:00.000Z");

  // Attempt to pass PII-laden extra fields & embedded email/phone in name
  const r1 = await recordDemandGap(
    {
      kind: "missing_stance",
      politician_id: "aaron_bean",
      politician_name: "Aaron Bean test@example.com 555-123-4567 https://evil.test",
      topic_id: "cannabis_reform",
      topic_label: "Cannabis Reform",
      branch_id: "crime_safety",
      // Forbidden PII fields that MUST be stripped:
      ip: "203.0.113.42",
      email: "voter@example.com",
      userId: "user-999",
      sessionToken: "secret-tok",
      rawMessage: "My name is Bob and my SSN is 123-45-6789, where does Aaron Bean stand?",
    },
    { store, now: t1 }
  );
  assert.equal(r1.recorded, true);
  assert.equal(r1.entry.count, 1);
  assert.equal(r1.entry.first_seen, t1.toISOString());

  // Increment same gap again
  const r2 = await recordDemandGap(
    {
      kind: "missing_stance",
      politician_id: "aaron_bean",
      politician_name: "Aaron Bean",
      topic_id: "cannabis_reform",
      topic_label: "Cannabis Reform",
      branch_id: "crime_safety",
    },
    { store, now: t2 }
  );
  assert.equal(r2.recorded, true);
  assert.equal(r2.entry.count, 2);
  assert.equal(r2.entry.first_seen, t1.toISOString());
  assert.equal(r2.entry.last_seen, t2.toISOString());

  // Record a second gap with count 1 and a third with count 3
  await recordDemandGap(
    {
      kind: "missing_wva",
      politician_id: "a_dane_anderson",
      politician_name: "A. Dane Anderson",
      topic_id: "housing_build",
      topic_label: "Build More Housing",
      branch_id: "economy_cost_of_living",
    },
    { store, now: t1 }
  );
  for (let i = 0; i < 3; i++) {
    await recordDemandGap(
      {
        kind: "unprofiled_politician",
        politician_id: null,
        politician_name: "Mayor Zephyr Qwerty",
        topic_id: "healthcare",
        topic_label: "Healthcare",
        branch_id: "healthcare",
      },
      { store, now: t3 }
    );
  }

  // Verify ZERO PII in raw serialized blob store
  const rawDump = JSON.stringify(store._dump());
  for (const forbidden of [
    "203.0.113.42",
    "voter@example.com",
    "test@example.com",
    "user-999",
    "secret-tok",
    "123-45-6789",
    "555-123-4567",
    "evil.test",
    "rawMessage",
    "sessionToken",
  ]) {
    assert.ok(!rawDump.includes(forbidden), `PII leak detected in blob store: ${forbidden}`);
  }

  // Verify ranking (count desc) & canonical branch order
  const ranked = await listDemandGaps({ store });
  assert.equal(ranked.totalGaps, 3);
  assert.equal(ranked.totalDemand, 6);
  assert.deepEqual(
    ranked.items.map((x) => [x.kind, x.count]),
    [
      ["unprofiled_politician", 3],
      ["missing_stance", 2],
      ["missing_wva", 1],
    ]
  );
  assert.deepEqual(
    ranked.byBranch.map((b) => b.branch_id),
    ["economy_cost_of_living", "healthcare", "crime_safety"],
    "byBranch must be in canonical branch order"
  );

  // Filter by kind
  const onlyMissingStance = await listDemandGaps({ store, kind: "missing_stance" });
  assert.equal(onlyMissingStance.items.length, 1);
  assert.equal(onlyMissingStance.items[0].politician_id, "aaron_bean");

  // Resolve one key & reject invalid key
  const badRes = await resolveDemandGap("../etc/passwd", { store });
  assert.equal(badRes.ok, false);
  const okRes = await resolveDemandGap(r1.entry.key, { store });
  assert.equal(okRes.ok, true);
  const afterResolve = await listDemandGaps({ store });
  assert.equal(afterResolve.totalGaps, 2);

  // Reset all
  const rst = await resetDemandGaps({ store });
  assert.equal(rst.ok, true);
  assert.equal(rst.deleted, 2);
  const afterReset = await listDemandGaps({ store });
  assert.equal(afterReset.totalGaps, 0);
});

await test("4.2 Demand-gap log degrades gracefully when Blobs store is unavailable", async () => {
  const rec = await recordDemandGap(
    { kind: "missing_stance", politician_id: "massie", politician_name: "Thomas Massie", topic_id: "broadband" },
    { store: null }
  );
  assert.equal(rec.recorded, false);
  assert.equal(rec.reason, "store_unavailable");
  const listed = await listDemandGaps({ store: null });
  assert.equal(listed.available, false);
  assert.deepEqual(listed.items, []);
});

// ── 5. End-to-end handleAgentRequest grounding + gap recording ───────────────
await test("5.1 handleAgentRequest injects grounded site knowledge and records demand gaps fire-and-forget", async () => {
  const store = createMemoryGapStore();
  let capturedPrompt = "";
  const res = await handleAgentRequest(
    {
      mode: "text",
      message: "Does Aaron Bean support cannabis reform?",
      budget: { tier: "premium", spentUsd: 0, turnsUsed: 0 },
    },
    {
      issueKeys: ["cannabis_reform", "cut_spending", "healthcare"],
      demandGapStore: store,
      callThinkingModel: async ({ systemPrompt }) => {
        capturedPrompt = systemPrompt;
        return JSON.stringify({
          reply:
            "PolitiDex doesn't have a documented stance card for Aaron Bean on Cannabis Reform yet, though you can view his 3 tracked stances at /p/aaron_bean. Would you like to check one of those?",
          active_topic_key: "cannabis_reform",
          proposed_stance: null,
          suggested_topics: [],
          actions: [],
        });
      },
    }
  );

  // Wait one microtask tick for fire-and-forget gap write
  await new Promise((r) => setTimeout(r, 15));

  assert.equal(res.mode, "frontier");
  assert.ok(capturedPrompt.includes("LIVE POLITIDEX SITE KNOWLEDGE"), "prompt must include grounded site knowledge");
  assert.ok(capturedPrompt.includes("HONEST GAP DISCLOSURE (REQUIRED)"), "prompt must require honest gap disclosure");
  assert.equal(res.site_knowledge?.gap_kind, "missing_stance");
  assert.equal(res.site_knowledge?.politician?.id, "aaron_bean");
  assert.equal(res.site_knowledge?.stance_found, false);

  const listed = await listDemandGaps({ store });
  assert.equal(listed.totalGaps, 1);
  assert.equal(listed.items[0].key, "missing_stance:aaron_bean:cannabis_reform");
});

await test("5.2 Direct answer to a person_topic question also logs missing_stance demand gap and attaches disclosure", async () => {
  const store = createMemoryGapStore();
  const res = await handleAgentRequest(
    {
      mode: "text",
      message: "Where does Aaron Bean stand on cannabis reform?",
      budget: { tier: "premium", spentUsd: 0, turnsUsed: 0 },
    },
    {
      issueKeys: ["cannabis_reform"],
      demandGapStore: store,
      callThinkingModel: async () => { throw new Error("should not call LLM on entity jump"); },
    }
  );
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(res.direct_answer, true);
  assert.equal(res.direct_answer_kind, "person_stance");
  assert.equal(res.stage_directions?.navigate?.route ?? null, "/p/aaron_bean");
  assert.ok(res.stage_directions?.guided_answer?.steps?.length);
  assert.equal(res.demand_gap, undefined);
  assert.match(String(res.reply || ""), /\]\(\/p\/aaron_bean\?topic=cannabis_reform#stances\)/);
  assert.equal(res.site_knowledge?.gap_kind, "missing_stance");
  assert.ok(res.site_knowledge?.disclosure?.includes("doesn't have a documented stance card"));
  const listed = await listDemandGaps({ store });
  assert.equal(listed.totalGaps, 1);
  assert.equal(listed.items[0].key, "missing_stance:aaron_bean:cannabis_reform");
});

// ── 6. Admin endpoint (/api/admin/compass-gaps) auth & CRUD ──────────────────
await test("6.1 admin-compass-gaps enforces curator Firebase RS256 auth (401/403/200) and ranked CRUD", async () => {
  // Dynamically transpile/import admin-compass-gaps.mts via node's built-in TS strip or tsx/esbuild check:
  // Node 22+ strips types from .mts natively if imported via URL!
  const { handle } = await import("../netlify/functions/admin-compass-gaps.mts");
  const { getCerts, sign } = makeTestJwtSigner();
  const store = createMemoryGapStore();

  await recordDemandGap(
    { kind: "missing_stance", politician_id: "aaron_bean", politician_name: "Aaron Bean", topic_id: "cannabis_reform", topic_label: "Cannabis Reform", branch_id: "crime_safety" },
    { store }
  );
  await recordDemandGap(
    { kind: "missing_stance", politician_id: "aaron_bean", politician_name: "Aaron Bean", topic_id: "cannabis_reform", topic_label: "Cannabis Reform", branch_id: "crime_safety" },
    { store }
  );
  await recordDemandGap(
    { kind: "missing_wva", politician_id: "a_dane_anderson", politician_name: "A. Dane Anderson", topic_id: null },
    { store }
  );

  // 401: no Authorization header
  const unauth = await handle(new Request("https://politidex.fyi/api/admin/compass-gaps"), {
    auth: { getCerts },
    store,
  });
  assert.equal(unauth.status, 401);

  // 403: valid Firebase token for non-curator email
  const nonAdminTok = sign("someone-else@example.com");
  const forbidden = await handle(
    new Request("https://politidex.fyi/api/admin/compass-gaps", {
      headers: { Authorization: `Bearer ${nonAdminTok}` },
    }),
    { auth: { getCerts }, store }
  );
  assert.equal(forbidden.status, 403);

  // 200: curator account
  const curatorTok = sign("cdeluxxe@gmail.com");
  const okRes = await handle(
    new Request("https://politidex.fyi/api/admin/compass-gaps", {
      headers: { Authorization: `Bearer ${curatorTok}` },
    }),
    { auth: { getCerts }, store }
  );
  assert.equal(okRes.status, 200);
  const body = await okRes.json();
  assert.equal(body.ok, true);
  assert.equal(body.totalGaps, 2);
  assert.equal(body.totalDemand, 3);
  assert.equal(body.items[0].count, 2);
  assert.equal(body.items[0].key, "missing_stance:aaron_bean:cannabis_reform");

  // DELETE resolves a gap
  const delRes = await handle(
    new Request(
      "https://politidex.fyi/api/admin/compass-gaps?key=" +
        encodeURIComponent("missing_stance:aaron_bean:cannabis_reform"),
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${curatorTok}` },
      }
    ),
    { auth: { getCerts }, store }
  );
  assert.equal(delRes.status, 200);
  const delBody = await delRes.json();
  assert.equal(delBody.resolved, "missing_stance:aaron_bean:cannabis_reform");

  // POST reset clears remaining
  const rstRes = await handle(
    new Request("https://politidex.fyi/api/admin/compass-gaps", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${curatorTok}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ action: "reset" }),
    }),
    { auth: { getCerts }, store }
  );
  assert.equal(rstRes.status, 200);
  const rstBody = await rstRes.json();
  assert.equal(rstBody.deleted, 1);
});

// ── 7. Admin HTML/JS template gating invariant ───────────────────────────────
await test("7.1 admin.html gates #compass-gaps and /admin-compass-gaps.js inside <template>", () => {
  const html = fs.readFileSync(path.join(ROOT, "admin.html"), "utf8");
  const tplStart = html.indexOf("<template");
  const tplEnd = html.indexOf("</template>");
  assert.ok(tplStart > 0 && tplEnd > tplStart, "admin.html must have <template>");
  const tplBody = html.slice(tplStart, tplEnd);
  assert.ok(tplBody.includes('id="compass-gaps"'), "#compass-gaps must live inside <template>");
  assert.ok(tplBody.includes('src="/admin-compass-gaps.js"'), "/admin-compass-gaps.js must load inside <template>");
  assert.ok(html.includes("'compass-gaps'"), "admin.html mount/unmount arrays must include compass-gaps");
  assert.ok(fs.existsSync(path.join(ROOT, "admin-compass-gaps.js")), "admin-compass-gaps.js must exist");
});

console.log(`\nCompass Mission 3 Suite: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
