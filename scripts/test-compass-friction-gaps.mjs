// Compass Friction & Gap Logger tests
import assert from "node:assert/strict";
import {
  classifyCompassFriction,
  recordFrictionEvent,
  listFrictionGaps,
  createMemoryGapStore,
  sanitizeFrictionInput,
  sanitizeTopicPhrase,
  logCompassFriction,
  FRICTION_CATEGORIES,
} from "../netlify/lib/compass-friction-gaps.mjs";
import { handleAgentRequest } from "../netlify/lib/stance-guide-agent-core.mjs";

let passed = 0;
let failed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log("  ✓ " + name);
  } catch (err) {
    failed++;
    console.log("  ✗ " + name + "\n    " + (err && err.stack ? err.stack.split("\n").slice(0, 4).join("\n    ") : err));
  }
}

const model = async () =>
  JSON.stringify({ reply: "Here is a grounded answer about that topic for you.", actions: [] });

async function runTurn(message, extraDeps = {}, body = {}) {
  const store = extraDeps.frictionGapStore || createMemoryGapStore();
  const res = await handleAgentRequest(
    { mode: "turn", message, ...body },
    { issueKeys: ["healthcare", "cannabis_reform"], callThinkingModel: model, env: {}, frictionGapStore: store, demandGapStore: createMemoryGapStore(), ...extraDeps }
  );
  // Logging is fire-and-forget; give it a moment to land.
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 15));
    const dump = store._dump();
    if (Object.keys(dump).length) break;
  }
  const listed = await listFrictionGaps({ store, limit: 50 });
  return { res, store, listed };
}

const cats = (listed) => new Set(listed.items.map((i) => i.category));

console.log("── Compass Friction & Gap Logger");

await test("categories are the five requested", () => {
  assert.deepEqual([...FRICTION_CATEGORIES], [
    "missing_politician",
    "missing_stance_or_evidence",
    "missing_bill_or_action",
    "unmatched_topic",
    "user_idea_or_friction",
  ]);
});

await test("sanitizer drops unknown categories, reasons, and PII-bearing fields", async () => {
  assert.equal(sanitizeFrictionInput({ category: "nope", reason: "missing_stance" }), null);
  assert.equal(sanitizeFrictionInput({ category: "missing_politician", reason: "nope" }), null);
  const clean = sanitizeFrictionInput({
    category: "missing_politician",
    reason: "profile_not_found",
    politician_name: "Jane Doe jane@example.com https://x.com/abc 801-555-1234",
    message: "raw user text",
    ip: "1.2.3.4",
  });
  assert.ok(clean);
  const blob = JSON.stringify(clean);
  assert.ok(!blob.includes("example.com"));
  assert.ok(!blob.includes("https"));
  assert.ok(!blob.includes("555"));
  assert.ok(!("message" in clean) && !("ip" in clean));
  assert.equal(sanitizeTopicPhrase("Data Center Water Use! email me at a@b.com"), "data center water use email me");
});

await test("record increments counts and summary ranks by category", async () => {
  const store = createMemoryGapStore();
  await recordFrictionEvent({ category: "unmatched_topic", reason: "topic_not_in_taxonomy", topic_phrase: "universal basic income" }, { store });
  await recordFrictionEvent({ category: "unmatched_topic", reason: "topic_not_in_taxonomy", topic_phrase: "Universal Basic Income" }, { store });
  await recordFrictionEvent({ category: "missing_politician", reason: "profile_not_found", politician_name: "John Smith" }, { store });
  const listed = await listFrictionGaps({ store });
  assert.equal(listed.totalEvents, 2);
  assert.equal(listed.totalHits, 3);
  assert.equal(listed.byCategory.unmatched_topic.hits, 2);
  assert.equal(listed.byCategory.unmatched_topic.top[0].count, 2);
  assert.equal(listed.byCategory.missing_politician.events, 1);
  const filtered = await listFrictionGaps({ store, category: "missing_politician" });
  assert.equal(filtered.items.length, 1);
  const none = await listFrictionGaps({ store: null });
  assert.equal(none.available, false);
});

await test("store failures never throw", async () => {
  const bad = { get: async () => { throw new Error("down"); }, setJSON: async () => { throw new Error("down"); }, list: async () => { throw new Error("down"); } };
  const r = await recordFrictionEvent({ category: "missing_politician", reason: "profile_not_found", politician_name: "John Smith" }, { store: bad });
  assert.equal(r.recorded, false);
  const l = await listFrictionGaps({ store: bad });
  assert.equal(l.available, false);
  const out = await logCompassFriction({ text: "You should add dark mode", result: {} }, { store: bad });
  assert.ok(Array.isArray(out));
});

await test("missing_politician: entity jump not found", async () => {
  const { listed } = await runTurn("take me to Jane Q Fakename profile");
  assert.ok(cats(listed).has("missing_politician"), JSON.stringify(listed.items));
});

await test("missing_politician: unprofiled stance question", async () => {
  const { listed } = await runTurn("Where does John Smith stand on healthcare?");
  assert.ok(cats(listed).has("missing_politician"), JSON.stringify(listed.items));
});

await test("missing_stance_or_evidence: profiled politician without stance on topic", async () => {
  const { listed } = await runTurn("Where does Thomas Massie stand on healthcare?");
  const hit = listed.items.find((i) => i.category === "missing_stance_or_evidence");
  assert.ok(hit, JSON.stringify(listed.items));
  assert.equal(hit.politician_id, "massie");
});

await test("unmatched_topic: topic phrase outside taxonomy", async () => {
  const { listed } = await runTurn("Where does Thomas Massie stand on data center water use?");
  const hit = listed.items.find((i) => i.category === "unmatched_topic");
  assert.ok(hit, JSON.stringify(listed.items));
  assert.equal(hit.topic_phrase, "data center water use");
});

await test("unmatched_topic: loose topic question without politician", async () => {
  const evs = await classifyCompassFriction({ text: "What about the lunar mining rights issue?", result: { reply: "ok" } });
  assert.ok(evs.some((e) => e.category === "unmatched_topic"), JSON.stringify(evs));
});

await test("canonical topic is not logged as unmatched", async () => {
  const evs = await classifyCompassFriction({ text: "Where does Thomas Massie stand on border security?", result: { reply: "ok" } });
  assert.ok(!evs.some((e) => e.category === "unmatched_topic"), JSON.stringify(evs));
});

await test("missing_bill_or_action: bill lookup not on file", async () => {
  const { listed } = await runTurn("What is HR 99999 about?");
  const hit = listed.items.find((i) => i.category === "missing_bill_or_action");
  assert.ok(hit, JSON.stringify(listed.items));
  assert.match(String(hit.entity_label), /99999/);
});

await test("missing_bill_or_action: bill jump not found", async () => {
  const { listed } = await runTurn("open the bill file for HR 99998");
  assert.ok(listed.items.some((i) => i.category === "missing_bill_or_action"), JSON.stringify(listed.items));
});

await test("missing_bill_or_action: executive order not on file, known EO not logged", async () => {
  const miss = await classifyCompassFriction({ text: "What does Executive Order 14999 do?", result: { reply: "ok" } });
  assert.ok(miss.some((e) => e.reason === "executive_action_not_found" && e.entity_label === "Executive Order 14999"), JSON.stringify(miss));
  const known = await classifyCompassFriction({ text: "What does Executive Order 14147 do?", result: { reply: "ok" } });
  // 14147 may or may not be seeded; check a definitely seeded one.
  const seeded = await classifyCompassFriction({ text: "What does Executive Order 14418 do?", result: { reply: "ok" } });
  assert.ok(!seeded.some((e) => e.reason === "executive_action_not_found"), JSON.stringify(seeded));
  void known;
});

await test("user_idea_or_friction: feature request and confusion", async () => {
  const a = await runTurn("You should add a dark mode to Compass");
  assert.ok(a.listed.items.some((i) => i.reason === "feature_request"), JSON.stringify(a.listed.items));
  const b = await runTurn("I don't understand what you mean");
  assert.ok(b.listed.items.some((i) => i.reason === "user_confusion"), JSON.stringify(b.listed.items));
});

await test("user_idea_or_friction: fallback when thinking gateway missing", async () => {
  const store = createMemoryGapStore();
  const res = await handleAgentRequest(
    { mode: "turn", message: "Tell me something about the weather in politics today" },
    { issueKeys: [], env: {}, frictionGapStore: store, demandGapStore: createMemoryGapStore() }
  );
  assert.equal(res.fallback_to_manual, true);
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 15));
    if (Object.keys(store._dump()).length) break;
  }
  const listed = await listFrictionGaps({ store });
  assert.ok(listed.items.some((i) => i.reason === "fallback_error"), JSON.stringify(listed.items));
});

await test("logging failure does not change or break the reply", async () => {
  const bad = { get: async () => { throw new Error("down"); }, setJSON: async () => { throw new Error("down"); }, list: async () => { throw new Error("down"); } };
  const ok = await handleAgentRequest({ mode: "turn", message: "Where does John Smith stand on healthcare?" }, { issueKeys: [], callThinkingModel: model, env: {}, frictionGapStore: bad, demandGapStore: createMemoryGapStore() });
  const base = await handleAgentRequest({ mode: "turn", message: "Where does John Smith stand on healthcare?" }, { issueKeys: [], callThinkingModel: model, env: {}, frictionLogging: false, demandGapStore: createMemoryGapStore() });
  assert.equal(ok.reply, base.reply);
  assert.ok(!("friction" in ok));
});

await test("logging does not delay the reply", async () => {
  const slow = {
    get: () => new Promise((r) => setTimeout(() => r(null), 1500)),
    setJSON: () => new Promise((r) => setTimeout(() => r({ modified: true }), 1500)),
    list: async () => ({ blobs: [] }),
  };
  const t0 = Date.now();
  await handleAgentRequest({ mode: "turn", message: "Where does John Smith stand on healthcare?" }, { issueKeys: [], callThinkingModel: model, env: {}, frictionGapStore: slow, demandGapStore: createMemoryGapStore() });
  const elapsed = Date.now() - t0;
  assert.ok(elapsed < 1200, "reply waited on logging: " + elapsed + "ms");
});

await test("stored records contain no raw message text", async () => {
  const { store } = await runTurn("You should add a dark mode to Compass, email me at colt@example.com");
  const blob = JSON.stringify(store._dump());
  assert.ok(!blob.includes("example.com"), blob);
  assert.ok(!blob.includes("dark mode"), blob);
});

await test("admin endpoint requires sign in", async () => {
  const { handle } = await import("../netlify/functions/admin-compass-friction-gaps.mts");
  const store = createMemoryGapStore();
  const unauth = await handle(new Request("https://politidex.fyi/api/admin/compass-friction-gaps"), { store });
  assert.equal(unauth.status, 401);
});

console.log((failed ? "✗" : "✓") + " compass friction gaps: " + passed + " passed, " + failed + " failed");
if (failed) process.exit(1);
