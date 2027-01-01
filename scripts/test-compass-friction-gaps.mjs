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
  buildUserSubmission,
  sanitizeSubmittedLabel,
  sanitizePagePath,
  sanitizeSourceUrl,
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

await test("categories are the five automatic ones plus user_submitted", () => {
  assert.deepEqual([...FRICTION_CATEGORIES], [
    "missing_politician",
    "missing_stance_or_evidence",
    "missing_bill_or_action",
    "unmatched_topic",
    "user_idea_or_friction",
    "user_submitted",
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
  // Massie has immigration-branch cards, which Compass now uses instead of a gap,
  // so this uses Aaron Bean on guns: he has no card on the guns branch.
  const { listed } = await runTurn("Where does Aaron Bean stand on guns?");
  const hit = listed.items.find((i) => i.category === "missing_stance_or_evidence");
  assert.ok(hit, JSON.stringify(listed.items));
  assert.equal(hit.politician_id, "aaron_bean");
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


await test("user_submitted sanitizer strips PII and keeps a short label", () => {
  const clean = buildUserSubmission({
    kind: "gap",
    label: "Missing H.R. 1234 vote email me at colt@example.com https://evil.test/x @someone 801-555-1234",
    page: "/p/massie?email=colt@example.com#x",
    source_url: "https://www.politidex.fyi/bills/hr-1234?utm=1",
    message: "raw user text should not be stored",
    ip: "1.2.3.4",
  });
  assert.ok(clean, "expected a clean submission");
  assert.equal(clean.category, "user_submitted");
  assert.equal(clean.reason, "submitted_gap");
  assert.equal(clean.page, "/p/massie");
  assert.equal(clean.source_url, "https://politidex.fyi/bills/hr-1234");
  const blob = JSON.stringify(clean);
  assert.ok(!blob.includes("example.com"), blob);
  assert.ok(!blob.includes("evil.test"), blob);
  assert.ok(!blob.includes("555"), blob);
  assert.ok(!blob.includes("someone"), blob);
  assert.ok(!blob.includes("raw user text"), blob);
  assert.ok(!("message" in clean) && !("ip" in clean));
  assert.match(clean.submitted_label, /Missing H\.R\. 1234 vote/);
});

await test("user_submitted rejects bad kinds, empty labels, and foreign source URLs", () => {
  assert.equal(buildUserSubmission({ kind: "nope", label: "missing bill" }), null);
  assert.equal(buildUserSubmission({ kind: "idea", label: "me@example.com" }), null);
  assert.equal(buildUserSubmission(null), null);
  assert.equal(sanitizeSubmittedLabel("!!"), null);
  assert.equal(sanitizePagePath("https://evil.test/p/massie"), "/p/massie");
  assert.equal(sanitizePagePath("/../secret"), null);
  assert.equal(sanitizeSourceUrl("https://evil.test/phish"), null);
  assert.equal(sanitizeSourceUrl("javascript:alert(1)"), null);
  assert.equal(sanitizeSourceUrl("/i/healthcare"), "/i/healthcare");
  const dropped = buildUserSubmission({ kind: "error", label: "broken share card", source_url: "https://evil.test/x" });
  assert.ok(dropped);
  assert.equal(dropped.source_url, null);
  const trap = buildUserSubmission({ kind: "gap", label: "missing bill", website: "http://spam.test" });
  assert.equal(trap.honeypot, true);
});

await test("submitted reasons cannot be written under automatic categories", () => {
  assert.equal(sanitizeFrictionInput({ category: "user_idea_or_friction", reason: "submitted_gap", detail: "feature_request" }), null);
  assert.equal(sanitizeFrictionInput({ category: "user_submitted", reason: "feature_request", submitted_label: "dark mode" }), null);
});

await test("user_submitted records rank in the admin summary", async () => {
  const store = createMemoryGapStore();
  const a = buildUserSubmission({ kind: "gap", label: "missing water rights", page: "/i/water" });
  const b = buildUserSubmission({ kind: "idea", label: "dark mode", page: "/compass" });
  await recordFrictionEvent(a, { store });
  await recordFrictionEvent(a, { store });
  await recordFrictionEvent(b, { store });
  await recordFrictionEvent({ category: "missing_politician", reason: "profile_not_found", politician_name: "John Smith" }, { store });
  const listed = await listFrictionGaps({ store, category: "user_submitted" });
  assert.equal(listed.byCategory.user_submitted.events, 2);
  assert.equal(listed.byCategory.user_submitted.hits, 3);
  assert.equal(listed.items[0].submitted_label, "missing water rights");
  assert.equal(listed.items[0].count, 2);
  assert.equal(listed.items[0].page, "/i/water");
  assert.equal(listed.byCategory.missing_politician.events, 1);
});

await test("public submit endpoint stores sanitized reports and rate limits", async () => {
  const { handle, resetSubmitRateLimits } = await import("../netlify/functions/compass-gap-submit.mts");
  resetSubmitRateLimits();
  const store = createMemoryGapStore();
  const post = (body, ip = "203.0.113.9") =>
    handle(
      new Request("https://politidex.fyi/api/compass-gap-submit", {
        method: "POST",
        headers: { "content-type": "application/json", "x-nf-client-connection-ip": ip },
        body: JSON.stringify(body),
      }),
      { store }
    );

  const ok = await post({ kind: "unanswered", label: "did not find my reps", page: "/find", message: "full raw question" });
  assert.equal(ok.status, 200);
  const okBody = await ok.json();
  assert.equal(okBody.recorded, true);
  const dump = JSON.stringify(store._dump());
  assert.ok(dump.includes("user_submitted"), dump);
  assert.ok(dump.includes("submitted_unanswered"), dump);
  assert.ok(!dump.includes("full raw question"), dump);
  assert.ok(!dump.includes("203.0.113.9"), dump);

  const bad = await post({ kind: "gap", label: "" });
  assert.equal(bad.status, 400);

  const trap = await post({ kind: "gap", label: "spam label here", website: "bot" });
  assert.equal(trap.status, 200);
  assert.equal((await trap.json()).recorded, false);

  const method = await handle(new Request("https://politidex.fyi/api/compass-gap-submit"), { store });
  assert.equal(method.status, 405);

  resetSubmitRateLimits();
  let last = null;
  for (let i = 0; i < 7; i++) last = await post({ kind: "idea", label: "idea number " + i }, "198.51.100.4");
  assert.equal(last.status, 429);

  const broken = {
    get: async () => { throw new Error("down"); },
    setJSON: async () => { throw new Error("down"); },
    list: async () => { throw new Error("down"); },
  };
  resetSubmitRateLimits();
  const down = await handle(
    new Request("https://politidex.fyi/api/compass-gap-submit", {
      method: "POST",
      headers: { "content-type": "application/json", "x-nf-client-connection-ip": "198.51.100.8" },
      body: JSON.stringify({ kind: "error", label: "share card failed" }),
    }),
    { store: broken }
  );
  assert.equal(down.status, 202);
  assert.equal((await down.json()).ok, true);
});

await test("overlay exposes the public gap submission control", async () => {
  const fs = await import("node:fs");
  const src = fs.readFileSync(new URL("../compass-overlay.js", import.meta.url), "utf8");
  assert.ok(src.includes('data-co="gap-open"'));
  assert.ok(src.includes("/api/compass-gap-submit"));
  assert.ok(src.includes("pdx-co-gap-form"));
  assert.ok(src.includes('value="missing_politician"'));
  assert.ok(src.includes('value="wrong_stance"'));
  assert.ok(src.includes('value="broken_link"'));
  assert.ok(src.includes('value="feature_idea"'));
  assert.ok(src.includes("Didn&apos;t find what you needed?"));
});

await test("public form kinds map to user_submitted reasons", () => {
  const cases = [
    ["missing_politician", "submitted_missing_politician"],
    ["wrong_stance", "submitted_wrong_stance"],
    ["broken_link", "submitted_broken_link"],
    ["feature_idea", "submitted_idea"],
  ];
  for (const [kind, reason] of cases) {
    const clean = buildUserSubmission({ kind, label: "sample report label", page: "/p/massie" });
    assert.ok(clean, kind);
    assert.equal(clean.category, "user_submitted");
    assert.equal(clean.reason, reason);
    assert.equal(clean.page, "/p/massie");
  }
});
// ── Read-only token for GET /api/admin/compass-friction-gaps ──
{
  const crypto = await import("node:crypto");
  const mod = await import("../netlify/functions/admin-compass-friction-gaps.mts");
  const { handle } = mod;
  const URL_ = "https://politidex.fyi/api/admin/compass-friction-gaps";
  const READ = "read-only-test-token-0123456789abcdef";
  const envOn = { COMPASS_FRICTION_READ_TOKEN: READ };

  const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  const KID = "test-kid";
  const auth = await import("../netlify/lib/admin-auth.mjs");
  const authOpts = { getCerts: async () => ({ [KID]: publicKey.export({ type: "spki", format: "pem" }) }) };
  const fbToken = (claims = {}) => {
    const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const now = Math.floor(Date.now() / 1000);
    const body = `${enc({ alg: "RS256", kid: KID, typ: "JWT" })}.${enc({ aud: auth.FIREBASE_PROJECT_ID, iss: `https://securetoken.google.com/${auth.FIREBASE_PROJECT_ID}`, sub: "uid1", exp: now + 600, email: auth.ADMIN_EMAILS[0], ...claims })}`;
    return `${body}.${crypto.sign("RSA-SHA256", Buffer.from(body), privateKey).toString("base64url")}`;
  };
  const call = (method, headers, deps = {}) =>
    handle(new Request(URL_ + (method === "DELETE" ? "?key=nope" : ""), { method, headers }), {
      store: createMemoryGapStore(),
      auth: authOpts,
      env: envOn,
      ...deps,
    });

  await test("read-only token: valid Bearer on GET succeeds when env is set", async () => {
    const res = await call("GET", { authorization: `Bearer ${READ}` });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
  });

  await test("read-only token: valid X-Compass-Read-Token on GET succeeds", async () => {
    const res = await call("GET", { "x-compass-read-token": READ });
    assert.equal(res.status, 200);
  });

  await test("read-only token: env value is trimmed before comparing", async () => {
    const res = await call("GET", { authorization: `Bearer ${READ}` }, { env: { COMPASS_FRICTION_READ_TOKEN: `  ${READ}  \n` } });
    assert.equal(res.status, 200);
  });

  await test("read-only token: reads process.env when no env dep is passed", async () => {
    const prev = process.env.COMPASS_FRICTION_READ_TOKEN;
    try {
      process.env.COMPASS_FRICTION_READ_TOKEN = READ;
      const ok = await handle(new Request(URL_, { headers: { authorization: `Bearer ${READ}` } }), { store: createMemoryGapStore(), auth: authOpts });
      assert.equal(ok.status, 200);
      const bad = await handle(new Request(URL_, { headers: { authorization: "Bearer wrong-token-wrong-token-wrong" } }), { store: createMemoryGapStore(), auth: authOpts });
      assert.equal(bad.status, 401);
    } finally {
      if (prev === undefined) delete process.env.COMPASS_FRICTION_READ_TOKEN;
      else process.env.COMPASS_FRICTION_READ_TOKEN = prev;
    }
  });

  await test("read-only token: wrong, short, longer, or empty token on GET is rejected with 401", async () => {
    for (const t of ["wrong-token-wrong-token-wrong-xx", READ.slice(0, -1), READ + "x", READ.toUpperCase(), ""]) {
      const res = await call("GET", { authorization: `Bearer ${t}` });
      assert.equal(res.status, 401, JSON.stringify(t));
      const res2 = await call("GET", { "x-compass-read-token": t || " " });
      assert.equal(res2.status, 401, "alt " + JSON.stringify(t));
    }
    const none = await call("GET", {});
    assert.equal(none.status, 401);
  });

  await test("read-only token: unset, blank, or short COMPASS_FRICTION_READ_TOKEN never grants access", async () => {
    const short = "short-token-123";
    for (const env of [{}, { COMPASS_FRICTION_READ_TOKEN: "" }, { COMPASS_FRICTION_READ_TOKEN: "   " }, { COMPASS_FRICTION_READ_TOKEN: short }, { COMPASS_FRICTION_READ_TOKEN: "  " + "x".repeat(23) + "  " }]) {
      for (const presented of [short, "", "x".repeat(23), READ]) {
        const res = await call("GET", { authorization: `Bearer ${presented}` }, { env });
        assert.equal(res.status, 401, JSON.stringify({ env, presented }));
        const res2 = await call("GET", { "x-compass-read-token": presented || "x" }, { env });
        assert.equal(res2.status, 401, "alt " + JSON.stringify({ env, presented }));
      }
    }
    // Exactly 24 chars is allowed.
    const exact = "y".repeat(24);
    const ok = await call("GET", { authorization: `Bearer ${exact}` }, { env: { COMPASS_FRICTION_READ_TOKEN: exact } });
    assert.equal(ok.status, 200);
  });

  await test("read-only token: non-GET requests with the valid read-only token are rejected", async () => {
    for (const method of ["DELETE", "POST", "PATCH", "PUT"]) {
      const res = await call(method, { authorization: `Bearer ${READ}` });
      assert.equal(res.status, 401, method);
      const res2 = await call(method, { "x-compass-read-token": READ });
      assert.equal(res2.status, 401, "alt " + method);
      assert.equal(mod.hasReadOnlyToken(new Request(URL_, { method, headers: { authorization: `Bearer ${READ}` } }), envOn), false, method);
    }
  });

  await test("read-only token: Firebase curator auth stays intact", async () => {
    // Curator GET and DELETE still work, with or without the read token configured.
    for (const env of [envOn, {}]) {
      const g = await call("GET", { authorization: `Bearer ${fbToken()}` }, { env });
      assert.equal(g.status, 200);
      const d = await call("DELETE", { authorization: `Bearer ${fbToken()}` }, { env });
      assert.notEqual(d.status, 401);
      assert.notEqual(d.status, 403);
    }
    // Signed-in non-curator is still 403, even when presenting the read token in the alt header on DELETE.
    const other = await call("GET", { authorization: `Bearer ${fbToken({ email: "someone@example.com" })}` });
    assert.equal(other.status, 403);
    const otherDel = await call("DELETE", { authorization: `Bearer ${fbToken({ email: "someone@example.com" })}`, "x-compass-read-token": READ });
    assert.equal(otherDel.status, 403);
    // Expired curator token is still 401.
    const expired = await call("GET", { authorization: `Bearer ${fbToken({ exp: Math.floor(Date.now() / 1000) - 10 })}` });
    assert.equal(expired.status, 401);
    // Curator DELETE with only the read token is rejected.
    const del = await call("DELETE", { authorization: `Bearer ${READ}` });
    assert.equal(del.status, 401);
    // A wrong read token alongside a valid curator Bearer still works on GET.
    const mixed = await call("GET", { authorization: `Bearer ${fbToken()}`, "x-compass-read-token": "nope" });
    assert.equal(mixed.status, 200);
  });
}

console.log((failed ? "✗" : "✓") + " compass friction gaps: " + passed + " passed, " + failed + " failed");
if (failed) process.exit(1);
