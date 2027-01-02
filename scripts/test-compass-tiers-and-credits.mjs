#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-compass-tiers-and-credits.mjs
// End-to-end offline tests for the 4-tier Compass pricing model, Grand Jury ·
// Ultra membership, non-expiring credit top-off packs, Stripe webhook
// idempotency, site-wide daily spend ceiling, and /me UI "Coming soon" states.
// Run: node scripts/test-compass-tiers-and-credits.mjs
// ─────────────────────────────────────────────────────────────────────────────

import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

import {
  BASE_MEMBERSHIP_LABEL,
  ULTRA_MEMBERSHIP_LABEL,
  ULTRA_MEMBERSHIP_DESCRIPTOR,
  COMPASS_CREDIT_DISCLOSURE,
  COMPASS_CREDIT_PACKS,
  COMPASS_USAGE_TIERS,
  PACK_DAILY_ABUSE_CEILING,
  turnCreditCost,
  turnTierCost,
  normalizeGuestUsage,
  evaluateGuestTaste,
  recordGuestTasteTurn,
  buildGuestCapResponse,
  isCountableGuestQuestion,
} from "../netlify/lib/compass-guest-cap.mjs";

import {
  handleAgentRequest,
  DEFAULT_SITE_DAILY_SPEND_CAP_USD,
  parseSiteDailySpendCapUsd,
  evaluateSiteDailySpend,
} from "../netlify/lib/stance-guide-agent-core.mjs";

import {
  accountHash,
  membershipTier,
  handleMembership,
  handleWebhook,
} from "../netlify/lib/membership-core.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const R = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const ISSUE_KEYS = (() => {
  const raw = JSON.parse(R("db/issue-keys.json"));
  return Array.isArray(raw?.keys) ? raw.keys : raw;
})();

const NOW = new Date("2027-01-15T19:00:00Z"); // noon Mountain
const NEXT_DAY = new Date("2027-01-16T19:00:00Z");
const NEXT_MONTH = new Date("2027-02-02T19:00:00Z");

let passed = 0;
let failed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log("  ✓ " + name);
  } catch (err) {
    failed++;
    console.error("  ✗ " + name);
    console.error("    " + (err && err.stack ? err.stack : err));
  }
}

function signStripe(payload, secret, t = Math.floor(Date.now() / 1000)) {
  const sig = crypto.createHmac("sha256", secret).update(t + "." + payload).digest("hex");
  return "t=" + t + ",v1=" + sig;
}

function modelReply(text = "Here is what the public record shows.") {
  return JSON.stringify({
    reply: text,
    active_topic_key: "tax_policy",
    proposed_stance: null,
    screen_actions: [],
    suggested_topics: [],
  });
}

console.log("Compass 4-tier pricing, Grand Jury · Ultra & credit packs tests:");

await test("tier constants and naming match Colt's specification", () => {
  assert.equal(BASE_MEMBERSHIP_LABEL, "Membership");
  assert.equal(ULTRA_MEMBERSHIP_LABEL, "Grand Jury");
  assert.equal(ULTRA_MEMBERSHIP_DESCRIPTOR, "Grand Jury · Ultra membership");
  assert.equal(COMPASS_CREDIT_DISCLOSURE, "Voice replies use 2 credits, text replies use 1.");
  assert.equal(COMPASS_USAGE_TIERS.guest.daily, 10);
  assert.equal(COMPASS_USAGE_TIERS.guest.monthly, 30);
  assert.equal(COMPASS_USAGE_TIERS.account.daily, 20);
  assert.equal(COMPASS_USAGE_TIERS.account.monthly, 60);
  assert.equal(COMPASS_USAGE_TIERS.member.daily, 25);
  assert.equal(COMPASS_USAGE_TIERS.member.monthly, 100);
  assert.equal(COMPASS_USAGE_TIERS.ultra.daily, 100);
  assert.equal(COMPASS_USAGE_TIERS.ultra.monthly, 700);
  assert.equal(COMPASS_USAGE_TIERS.ultra.unit, "credits");
  assert.equal(PACK_DAILY_ABUSE_CEILING, 200);
  assert.deepEqual(
    Object.values(COMPASS_CREDIT_PACKS).map((p) => [p.id, p.credits, p.priceUsd]),
    [
      ["pack_250", 250, 3.3],
      ["pack_500", 500, 5.5],
      ["pack_1200", 1200, 11],
    ]
  );
});

await test("credit math: text = 1 credit, voice = 2 credits (Ultra & pack turns)", () => {
  assert.equal(turnCreditCost("turn"), 1);
  assert.equal(turnCreditCost("text"), 1);
  assert.equal(turnCreditCost("voice"), 2);
  assert.equal(turnTierCost("member", "turn"), 1);
  assert.equal(turnTierCost("member", "voice"), 1);
  assert.equal(turnTierCost("ultra", "turn"), 1);
  assert.equal(turnTierCost("ultra", "voice"), 2);
});

await test("base member: 25/day and 100/month, cap points to Grand Jury · Ultra & packs", () => {
  const n = normalizeGuestUsage(null, NOW);
  const ok24 = evaluateGuestTaste({ ...n, dayUsed: 24, monthUsed: 50 }, NOW, { ...COMPASS_USAGE_TIERS.member, mode: "turn" });
  assert.equal(ok24.allowed, true);
  assert.equal(ok24.source, "tier");

  const capDay = evaluateGuestTaste({ ...n, dayUsed: 25, monthUsed: 50 }, NOW, { ...COMPASS_USAGE_TIERS.member, mode: "turn" });
  assert.equal(capDay.allowed, false);
  assert.equal(capDay.period, "daily");
  const resp = buildGuestCapResponse(capDay);
  assert.equal(resp.member_capped, true);
  assert.equal(resp.scope, "member");
  assert.ok(resp.reply.includes("Grand Jury · Ultra membership"), resp.reply);
  assert.ok(resp.reply.includes("credit top-off pack"), resp.reply);
  assert.ok(resp.reply.includes(COMPASS_CREDIT_DISCLOSURE), resp.reply);

  const capMo = evaluateGuestTaste({ ...n, dayUsed: 5, monthUsed: 100 }, NOW, { ...COMPASS_USAGE_TIERS.member, mode: "turn" });
  assert.equal(capMo.allowed, false);
  assert.equal(capMo.period, "monthly");
});

await test("Grand Jury · Ultra: 100 credits/day, 700/month, voice spends 2 credits", () => {
  const n = normalizeGuestUsage(null, NOW);
  // 99 credits used today -> text (1) allowed, voice (2) needs 2 so blocked without pack
  const textOk = evaluateGuestTaste({ ...n, dayUsed: 99, monthUsed: 99 }, NOW, { ...COMPASS_USAGE_TIERS.ultra, mode: "turn" });
  assert.equal(textOk.allowed, true);
  assert.equal(textOk.tierCost, 1);

  const voiceBlocked = evaluateGuestTaste({ ...n, dayUsed: 99, monthUsed: 99 }, NOW, { ...COMPASS_USAGE_TIERS.ultra, mode: "voice" });
  assert.equal(voiceBlocked.allowed, false);
  assert.equal(voiceBlocked.period, "daily");
  const resp = buildGuestCapResponse(voiceBlocked);
  assert.equal(resp.ultra_capped, true);
  assert.equal(resp.scope, "ultra");
  assert.ok(resp.reply.includes("Grand Jury · Ultra membership"), resp.reply);
  assert.ok(resp.reply.includes("credit top-off pack"), resp.reply);
  assert.ok(resp.reply.includes(COMPASS_CREDIT_DISCLOSURE), resp.reply);
});

await test("pack spending order: untouched while tier allowance remains; spends after daily OR monthly cap up to 200/day ceiling", () => {
  const n = normalizeGuestUsage(null, NOW);
  // Tier allowance remaining -> pack NOT used
  const under = evaluateGuestTaste({ ...n, dayUsed: 10, monthUsed: 10 }, NOW, { ...COMPASS_USAGE_TIERS.member, mode: "turn", packCredits: 250 });
  assert.equal(under.allowed, true);
  assert.equal(under.source, "tier");

  // Daily cap hit on Base Membership -> spills into pack (text = 1, voice = 2)
  const overDayText = evaluateGuestTaste({ ...n, dayUsed: 25, monthUsed: 25 }, NOW, { ...COMPASS_USAGE_TIERS.member, mode: "turn", packCredits: 250 });
  assert.equal(overDayText.allowed, true);
  assert.equal(overDayText.source, "pack");
  assert.equal(overDayText.creditCost, 1);

  const overDayVoice = evaluateGuestTaste({ ...n, dayUsed: 25, monthUsed: 25 }, NOW, { ...COMPASS_USAGE_TIERS.member, mode: "voice", packCredits: 250 });
  assert.equal(overDayVoice.allowed, true);
  assert.equal(overDayVoice.source, "pack");
  assert.equal(overDayVoice.creditCost, 2);

  // Monthly cap hit on Free Account -> spills into pack
  const overMo = evaluateGuestTaste({ ...n, dayUsed: 0, monthUsed: 60 }, NOW, { ...COMPASS_USAGE_TIERS.account, mode: "turn", packCredits: 5 });
  assert.equal(overMo.allowed, true);
  assert.equal(overMo.source, "pack");

  // Pack balance too low for voice (1 credit left, voice costs 2)
  const lowPackVoice = evaluateGuestTaste({ ...n, dayUsed: 25, monthUsed: 25 }, NOW, { ...COMPASS_USAGE_TIERS.member, mode: "voice", packCredits: 1 });
  assert.equal(lowPackVoice.allowed, false);

  // Daily pack abuse ceiling (200 pack credits/day)
  const atCeiling = evaluateGuestTaste({ ...n, dayUsed: 25, monthUsed: 25, packDayUsed: 200 }, NOW, { ...COMPASS_USAGE_TIERS.member, mode: "turn", packCredits: 1000 });
  assert.equal(atCeiling.allowed, false);
  assert.equal(atCeiling.period, "pack_daily_ceiling");

  // Next Mountain day resets packDayUsed, pack credits still available (never expire)
  const nextDay = evaluateGuestTaste({ ...n, dayUsed: 25, monthUsed: 100, packDayUsed: 200 }, NEXT_DAY, { ...COMPASS_USAGE_TIERS.member, mode: "turn", packCredits: 1000 });
  assert.equal(nextDay.allowed, true);
  assert.equal(nextDay.source, "pack");

  // Next month resets both dayUsed and monthUsed -> back on tier allowance first
  const nextMo = evaluateGuestTaste({ ...n, dayUsed: 25, monthUsed: 100, packDayUsed: 200 }, NEXT_MONTH, { ...COMPASS_USAGE_TIERS.member, mode: "turn", packCredits: 1000 });
  assert.equal(nextMo.allowed, true);
  assert.equal(nextMo.source, "tier");

  // Guests cannot spend pack credits
  const guestPack = evaluateGuestTaste({ ...n, dayUsed: 10, monthUsed: 10 }, NOW, { ...COMPASS_USAGE_TIERS.guest, mode: "turn", packCredits: 250 });
  assert.equal(guestPack.allowed, false);
});

await test("handleAgentRequest spends pack credits ONLY after tier cap and records voice = 2 credits", async () => {
  let packBalance = 10;
  let usage = { ...normalizeGuestUsage(null, NOW), dayUsed: 25, monthUsed: 25, packDayUsed: 0 };
  const recorded = [];

  const res = await handleAgentRequest(
    { mode: "voice", audioBase64: "AAAA", mimeType: "audio/webm" },
    {
      issueKeys: ISSUE_KEYS,
      viewerTier: "member",
      guestGate: {
        scope: "member",
        usage,
        packCredits: () => packBalance,
        now: () => NOW,
        usageAfter: () => usage,
        recordTurn: async ({ source, cost }) => {
          recorded.push({ source, cost });
          if (source === "pack") packBalance -= cost;
          usage = recordGuestTasteTurn(usage, NOW, { source, cost });
        },
      },
      callVoiceModel: async () => ({ transcript: "Let's debate border security and what both sides say." }),
      callThinkingModel: async () => modelReply("The federal debt has grown across both parties."),
    }
  );
  assert.equal(res.mode, "frontier");
  assert.deepEqual(recorded, [{ source: "pack", cost: 2 }]);
  assert.equal(packBalance, 8);
  assert.equal(usage.packDayUsed, 2);
  assert.equal(usage.dayUsed, 25); // tier count untouched when spending pack
  assert.equal(res.allowance.packCredits, 8);
  assert.equal(res.allowance.spentFrom, "pack");
});

await test("non-countable scripted/filler lines never count against any tier", () => {
  assert.equal(isCountableGuestQuestion("Explore the Record. Dive into the politicians."), false);
  assert.equal(isCountableGuestQuestion("Sure, one moment."), false);
  assert.equal(isCountableGuestQuestion("Who voted for the water conservation bill?"), true);
});

await test("site-wide daily spend ceiling defaults to $25, reads env override, and degrades to manual mode", async () => {
  assert.equal(DEFAULT_SITE_DAILY_SPEND_CAP_USD, 25);
  assert.equal(parseSiteDailySpendCapUsd(undefined), 25);
  assert.equal(parseSiteDailySpendCapUsd("40"), 40);
  const evOk = evaluateSiteDailySpend({ dayKey: "2027-01-15", spentUsd: 10 }, { now: NOW, capUsd: 25 });
  assert.equal(evOk.allowed, true);
  const evOver = evaluateSiteDailySpend({ dayKey: "2027-01-15", spentUsd: 25 }, { now: NOW, capUsd: 25 });
  assert.equal(evOver.allowed, false);
  assert.equal(evOver.reason, "site_daily_spend_cap_reached");

  let modelCalled = false;
  const res = await handleAgentRequest(
    { mode: "turn", message: "Let's debate border security and what both sides say." },
    {
      issueKeys: ISSUE_KEYS,
      viewerTier: "ultra",
      siteSpendGate: { spend: { dayKey: "2027-01-15", spentUsd: 25.01 }, capUsd: 25, now: () => NOW },
      callThinkingModel: async () => { modelCalled = true; return modelReply(); },
    }
  );
  assert.equal(modelCalled, false);
  assert.equal(res.mode, "manual");
  assert.equal(res.fallback_reason, "site_daily_spend_cap_reached");
});

await test("membershipTier resolves account, member, and ultra from voice_membership row", () => {
  assert.equal(membershipTier(null), "account");
  assert.equal(membershipTier({ status: "inactive", tier: "ultra" }), "account");
  assert.equal(membershipTier({ status: "active", tier: "member", currentPeriodEnd: null }), "member");
  assert.equal(membershipTier({ status: "active", tier: "ultra", currentPeriodEnd: null }), "ultra");
  assert.equal(membershipTier({ status: "active", tier: "ultra", currentPeriodEnd: new Date(Date.now() - 48 * 3600 * 1000) }), "account");
});

await test("Stripe webhook verifies signature, writes ultra tier & idempotent credit packs, rejects bad sig", async () => {
  const secret = "whsec_test_compass_123";
  const subState = new Map();
  const packs = new Map(); // checkout_id -> row
  const nowSec = Math.floor(NOW.getTime() / 1000);

  const baseDeps = {
    now: () => NOW,
    config: () => ({
      secretKey: "sk_test_123",
      webhookSecret: secret,
      priceId: "price_member_20",
      ultraPriceId: "price_ultra_50",
      creditPriceIds: { pack_250: "price_p250", pack_500: "price_p500", pack_1200: "price_p1200" },
    }),
    async findMembership(h) { return subState.get(h) || null; },
    async writeMembership(row) { subState.set(row.accountHash, row); },
    async grantCompassCredits(row) {
      if (packs.has(row.checkoutId)) return false;
      packs.set(row.checkoutId, row);
      return true;
    },
    async listLineItems(sessionId) {
      if (sessionId === "cs_pack_500") return { ok: true, data: { data: [{ price: { id: "price_p500" }, quantity: 1 }] } };
      return { ok: true, data: { data: [] } };
    },
  };

  // 1) Invalid signature rejected
  const badPayload = JSON.stringify({ id: "evt_bad", type: "checkout.session.completed", data: { object: {} } });
  const badRes = await handleWebhook(
    new Request("https://politidex.org/api/membership-webhook", {
      method: "POST",
      headers: { "stripe-signature": "t=" + nowSec + ",v1=deadbeef" },
      body: badPayload,
    }),
    baseDeps
  );
  assert.equal(badRes.status, 400);

  // 2) Valid credit pack webhook grants 500 credits once; replay is idempotent on checkout_id
  const acct = accountHash("uid-colt-test");
  const packEvt = JSON.stringify({
    id: "evt_pack_1",
    type: "checkout.session.completed",
    created: nowSec,
    data: {
      object: {
        id: "cs_pack_500",
        mode: "payment",
        payment_status: "paid",
        client_reference_id: acct,
        metadata: { account: acct, purpose: "compass_credits", pack: "pack_500" },
      },
    },
  });
  const sig1 = signStripe(packEvt, secret, nowSec);
  const ok1 = await handleWebhook(
    new Request("https://politidex.org/api/membership-webhook", {
      method: "POST",
      headers: { "stripe-signature": sig1 },
      body: packEvt,
    }),
    baseDeps
  );
  assert.equal(ok1.status, 200);
  assert.equal(packs.size, 1);
  assert.equal(packs.get("cs_pack_500").credits, 500);
  assert.equal(packs.get("cs_pack_500").accountHash, acct);

  // Replay same checkout_id -> idempotent, still 1 row / 500 credits
  const ok2 = await handleWebhook(
    new Request("https://politidex.org/api/membership-webhook", {
      method: "POST",
      headers: { "stripe-signature": sig1 },
      body: packEvt,
    }),
    baseDeps
  );
  assert.equal(ok2.status, 200);
  assert.equal(packs.size, 1);

  // 3) Valid Grand Jury · Ultra subscription sets tier = 'ultra'
  const ultraEvt = JSON.stringify({
    id: "evt_ultra_1",
    type: "customer.subscription.created",
    created: nowSec,
    data: {
      object: {
        id: "sub_ultra_1",
        customer: "cus_ultra_1",
        status: "active",
        current_period_end: nowSec + 86400 * 365,
        metadata: { account: acct },
        items: { data: [{ price: { id: "price_ultra_50" } }] },
      },
    },
  });
  const uRes = await handleWebhook(
    new Request("https://politidex.org/api/membership-webhook", {
      method: "POST",
      headers: { "stripe-signature": signStripe(ultraEvt, secret, nowSec) },
      body: ultraEvt,
    }),
    baseDeps
  );
  assert.equal(uRes.status, 200);
  assert.equal(subState.get(acct).tier, "ultra");
  assert.equal(subState.get(acct).status, "active");
});

await test("POST /api/membership handles ultra & credit_pack checkout and 503 when env var missing", async () => {
  const calls = [];
  const deps = {
    verifyUser: async () => ({ uid: "u-1" }),
    findMembership: async () => null,
    findCompassCredits: async () => 250,
    findVerifyState: async () => ({ verified: false, tries: 0 }),
    origin: () => "https://politidex.org",
    config: () => ({
      secretKey: "sk_test_123",
      priceId: "price_member_20",
      ultraPriceId: "price_ultra_50",
      creditPriceIds: { pack_250: "price_p250", pack_500: "", pack_1200: "" },
    }),
    createCheckout: async (params) => {
      calls.push(params);
      return { ok: true, data: { id: "cs_test", url: "https://checkout.stripe.com/c/pay/cs_test" } };
    },
  };

  // GET returns tier, compassCredits, ultraCheckout, packCheckout
  const gRes = await handleMembership(new Request("https://politidex.org/api/membership", { headers: { authorization: "Bearer t" } }), deps);
  const g = await gRes.json();
  assert.equal(g.tier, "account");
  assert.equal(g.compassCredits, 250);
  assert.equal(g.ultraCheckout, true);
  assert.deepEqual(g.packCheckout, { pack_250: true, pack_500: false, pack_1200: false });

  // POST ultra -> Stripe Checkout URL
  const uRes = await handleMembership(
    new Request("https://politidex.org/api/membership", {
      method: "POST",
      headers: { authorization: "Bearer t", "content-type": "application/json" },
      body: JSON.stringify({ kind: "ultra" }),
    }),
    deps
  );
  assert.equal(uRes.status, 200);
  assert.equal((await uRes.json()).url, "https://checkout.stripe.com/c/pay/cs_test");

  // POST pack_250 -> Stripe Checkout URL with compass_credits metadata
  const pOk = await handleMembership(
    new Request("https://politidex.org/api/membership", {
      method: "POST",
      headers: { authorization: "Bearer t", "content-type": "application/json" },
      body: JSON.stringify({ kind: "credit_pack", pack: "pack_250" }),
    }),
    deps
  );
  assert.equal(pOk.status, 200);
  assert.equal(calls[calls.length - 1]["metadata[purpose]"], "compass_credits");
  assert.equal(calls[calls.length - 1]["metadata[pack]"], "pack_250");

  // POST pack_500 (missing env var) -> 503
  const pMissing = await handleMembership(
    new Request("https://politidex.org/api/membership", {
      method: "POST",
      headers: { authorization: "Bearer t", "content-type": "application/json" },
      body: JSON.stringify({ kind: "credit_pack", pack: "pack_500" }),
    }),
    deps
  );
  assert.equal(pMissing.status, 503);
});

await test("/me renders Coming soon disabled buttons when Stripe price env vars are absent & never writes balances", async () => {
  const act = { innerHTML: "", addEventListener() {} };
  const cact = { innerHTML: "", addEventListener() {} };
  const nodes = { "pdx-me-membership-act": act, "pdx-me-compass-packs-act": cact };
  const win = {
    console, JSON, String, Number, Boolean, Array, Object, RegExp, Error, Math, Date, Promise, URLSearchParams,
    setTimeout() { return 0; }, clearTimeout() {},
    location: { search: "", assign() {} },
    document: { readyState: "complete", addEventListener() {}, getElementById(id) { return nodes[id] || null; } },
    PDXAuth: { known: true },
    auth: { currentUser: { isAnonymous: false, getIdToken: () => Promise.resolve("tok") }, onAuthStateChanged() {} },
    async fetch() {
      return {
        ok: true, status: 200,
        json: async () => ({
          signedIn: true, member: true, tier: "member", compassCredits: 120,
          ultraCheckout: false,
          packCheckout: { pack_250: false, pack_500: false, pack_1200: false },
          verified: true, verifyTries: 0, verifyCheckout: false,
        }),
      };
    },
  };
  win.window = win;
  const ctx = vm.createContext(win);
  vm.runInContext("var auth = window.auth;", ctx);
  vm.runInContext(R("me-membership.js"), ctx, { filename: "me-membership.js" });
  for (let i = 0; i < 12; i++) await new Promise((r) => setImmediate(r));

  assert.ok(cact.innerHTML.includes("Account credit balance:</strong> 120 credits"), cact.innerHTML);
  assert.ok(cact.innerHTML.includes("Voice replies use 2 credits, text replies use 1."), cact.innerHTML);
  assert.ok(cact.innerHTML.includes("Grand Jury · Ultra membership ($50/yr) — Coming soon"), cact.innerHTML);
  assert.equal((cact.innerHTML.match(/data-pdxmm-pack-soon="/g) || []).length, 3);
  assert.ok(!R("me-membership.js").includes("compass_credit_pack"), "browser never writes credit table");
});

await test("no dead $4/yr dollar-budget code left in runtime files", () => {
  for (const f of [
    "netlify/lib/stance-guide-agent-core.mjs",
    "netlify/functions/stance-guide-agent.mts",
    "compass-overlay.js",
    "stance-guide-funded.js",
    "compass-app.js",
    "compass.html",
  ]) {
    const src = R(f);
    assert.ok(!src.includes("COMPASS_ANNUAL_AI_BUDGET_USD"), f + " still has COMPASS_ANNUAL_AI_BUDGET_USD");
    assert.ok(!src.includes("evaluateMonthlyBudget"), f + " still has evaluateMonthlyBudget");
    assert.ok(!src.includes("ipMonthlyUsage"), f + " still has ipMonthlyUsage");
    assert.ok(!src.includes("$4/yr"), f + " still mentions $4/yr");
    assert.ok(!src.includes("$0.33/mo"), f + " still mentions $0.33/mo");
  }
});

console.log("\nCompass tiers & credits: " + passed + " passed, " + failed + " failed");
if (failed > 0) process.exit(1);
