#!/usr/bin/env node
// Compass Phase 4 — welcome opener + guest-taste → Join the People daily/monthly cap
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { handleAgentRequest } from "../netlify/lib/stance-guide-agent-core.mjs";
import {
  GUEST_TASTE_DAILY_TURNS,
  GUEST_TASTE_MONTHLY_TURNS,
  GUEST_CAP_CTA_URL,
  GUEST_CAP_CTA_LABEL,
  evaluateGuestTaste,
  recordGuestTasteTurn,
  normalizeGuestUsage,
  buildGuestCapResponse,
  guestDayKey,
  nextDayReset,
  nextMonthReset,
  guestUsageKey,
  FREE_ACCOUNT_WEEKLY_CREDITS,
  guestWeekKey,
  FREE_ACCOUNT_MONTHLY_TURNS,
  ACCOUNT_CAP_CTA_URL,
  ACCOUNT_CAP_CTA_LABEL,
  COMPASS_USAGE_TIERS,
  accountUsageKey,
} from "../netlify/lib/compass-guest-cap.mjs";
import {
  DEFAULT_SITE_DAILY_SPEND_CAP_USD,
  evaluateSiteDailySpend,
} from "../netlify/lib/stance-guide-agent-core.mjs";
import { accountHash, isMember } from "../netlify/lib/membership-core.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OPENER = "What's on your mind — a bill, an issue, someone in office?";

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
    process.exitCode = 1;
  }
}
const readRel = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const keysRaw = JSON.parse(readRel("db/issue-keys.json"));
const ISSUE_KEYS = (Array.isArray(keysRaw) ? keysRaw : keysRaw.keys || []).map((x) => (typeof x === "string" ? x : x.key));

console.log("Compass Phase 4 (Welcome opener + guest-taste cap) tests:");

// ── 1. Welcome opener ───────────────────────────────────────────────────────
await test("compass-overlay.js welcome question is Colt's exact opener", () => {
  const src = readRel("compass-overlay.js");
  assert.ok(src.includes('var QUESTION = "' + OPENER + '";'));
  assert.ok(src.includes("ui.question.textContent = QUESTION;"));
  assert.ok(src.includes("appendMessage('compass', HELLO + ' ' + QUESTION);"));
});

await test("compass-overlay.js chat input placeholder uses the exact opener", () => {
  const src = readRel("compass-overlay.js");
  // The placeholder lives inside a single-quoted JS string, so the apostrophe is backslash-escaped in source.
  assert.ok(src.includes("placeholder=" + String.fromCharCode(34) + "What" + String.fromCharCode(92) + "'s on your mind — a bill, an issue, someone in office?" + String.fromCharCode(34)));
  assert.ok(!src.includes('placeholder="A bill, an issue, someone in office…"'));
});

await test("opener never proactively asks for a ZIP (Who Reps Me rule)", () => {
  assert.ok(!/zip/i.test(OPENER));
  const core = readRel("netlify/lib/stance-guide-agent-core.mjs");
  assert.ok(core.includes("never asks the visitor for a ZIP code"));
  for (const f of ["compass-overlay.js", "netlify/lib/stance-guide-agent-core.mjs", "netlify/functions/stance-guide-agent.mts"]) {
    assert.ok(!/(what('s| is) your zip|share your zip|tell me your zip)/i.test(readRel(f)), f + " asks for a ZIP");
  }
});

// ── 2. Guest taste logic ────────────────────────────────────────────────────
const NOW = new Date("2026-12-24T18:00:00Z");

await test("fresh guest is allowed", () => {
  const ev = evaluateGuestTaste(null, NOW);
  assert.equal(ev.allowed, true);
  assert.equal(ev.capped, false);
  assert.equal(ev.daily.limit, GUEST_TASTE_DAILY_TURNS);
  assert.equal(ev.monthly.limit, GUEST_TASTE_MONTHLY_TURNS);
});

await test("guest is capped after 18 general answers with the join offer (no daily cap)", () => {
  let u = null;
  for (let i = 0; i < 17; i++) u = recordGuestTasteTurn(u, NOW);
  assert.equal(evaluateGuestTaste(u, NOW).allowed, true, "under 18 general answers stays allowed");
  u = recordGuestTasteTurn(u, NOW);
  const ev = evaluateGuestTaste(u, NOW);
  assert.equal(ev.capped, true);
  assert.equal(ev.period, "guest_join");
  assert.equal(ev.resetAt, nextMonthReset(NOW).toISOString());
});

await test("guest pool has no daily reset; monthly count carries to the next day", () => {
  let u = null;
  for (let i = 0; i < 18; i++) u = recordGuestTasteTurn(u, NOW);
  const tomorrow = new Date("2026-12-25T18:00:00Z");
  assert.notEqual(guestDayKey(tomorrow), guestDayKey(NOW));
  const n = normalizeGuestUsage(u, tomorrow);
  assert.equal(n.monthUsed, 18);
  assert.equal(evaluateGuestTaste(u, tomorrow).capped, true);
  assert.equal(evaluateGuestTaste(u, tomorrow, { guestFlow: true }).allowed, true);
});

await test("guest is capped at the monthly limit with monthly reset", () => {
  const u = { dayKey: guestDayKey(NOW), dayUsed: 0, monthKey: "2026-12", monthUsed: GUEST_TASTE_MONTHLY_TURNS };
  const ev = evaluateGuestTaste(u, NOW);
  assert.equal(ev.capped, true);
  assert.equal(ev.period, "monthly");
  assert.equal(ev.limit, GUEST_TASTE_MONTHLY_TURNS);
  assert.equal(ev.resetAt, nextMonthReset(NOW).toISOString());
  const jan = new Date("2027-01-02T18:00:00Z");
  assert.equal(evaluateGuestTaste(u, jan).allowed, true);
});

await test("Mountain-time day boundary (not UTC)", () => {
  // 2026-12-25T05:00Z is still Dec 24 in Denver (MST, UTC-7).
  assert.equal(guestDayKey(new Date("2026-12-25T05:00:00Z")), "2026-12-24");
  assert.equal(nextDayReset(NOW).toISOString(), "2026-12-25T07:00:00.000Z");
  assert.equal(nextMonthReset(NOW).toISOString(), "2027-01-01T07:00:00.000Z");
});

await test("cap payload carries structured metadata and Join the People CTA", () => {
  const u = { dayKey: guestDayKey(NOW), dayUsed: GUEST_TASTE_DAILY_TURNS, monthKey: "2026-12", monthUsed: GUEST_TASTE_DAILY_TURNS };
  const res = buildGuestCapResponse(evaluateGuestTaste(u, NOW));
  assert.equal(res.guest_capped, true);
  assert.equal(res.capped, true);
  assert.equal(res.scope, "guest");
  assert.equal(res.fallback_to_manual, false, "guest cap is not an AI outage");
  assert.equal(res.ctaUrl, "/me.html#pdx-me-membership");
  assert.equal(res.ctaLabel, "Join the People");
  assert.equal(res.guest_cap.ctaLabel, GUEST_CAP_CTA_LABEL);
  assert.equal(res.guest_cap.ctaUrl, GUEST_CAP_CTA_URL);
  assert.ok(res.limit > 0 && res.used >= res.limit && res.resetAt);
  assert.ok(/Join the People/.test(res.reply));
  assert.ok(/guest answers/.test(res.reply));
  assert.ok(!/zip/i.test(res.reply));
});

await test("guest storage key hashes the IP", () => {
  const k = guestUsageKey("203.0.113.9");
  assert.ok(!k.includes("203.0.113.9"));
  assert.equal(k, guestUsageKey("203.0.113.9"));
  assert.notEqual(k, guestUsageKey("203.0.113.10"));
});

// ── 3. Server request flow ──────────────────────────────────────────────────
function makeGate(initial) {
  let usage = initial || null;
  let recorded = 0;
  return {
    get usage() { return usage; },
    usageAfter() { return usage; },
    now: () => NOW,
    async recordTurn() { recorded++; usage = recordGuestTasteTurn(usage, NOW); },
    recorded: () => recorded,
    set: (u) => { usage = u; },
  };
}
const modelReply = async () => JSON.stringify({ reply: "Here is a neutral look at both sides of border security.", active_topic_key: null, suggested_topics: [], actions: [] });
const MSG = "Let's debate border security and what both sides say";

await test("guest under the cap gets a real AI reply and the turn is counted", async () => {
  const gate = makeGate(null);
  let called = false;
  const res = await handleAgentRequest({ mode: "turn", message: MSG }, {
    issueKeys: ISSUE_KEYS, guestGate: gate,
    callThinkingModel: async () => { called = true; return modelReply(); },
  });
  assert.equal(called, true);
  assert.equal(res.mode, "frontier");
  assert.ok(!res.guest_capped);
  assert.equal(gate.recorded(), 1);
  assert.equal(res.guest_taste.scope, "guest");
  assert.equal(res.guest_taste.daily.used, 1);
});

await test("guest at the daily cap gets the Join the People payload, no paid model call", async () => {
  const gate = makeGate({ dayKey: guestDayKey(NOW), dayUsed: GUEST_TASTE_DAILY_TURNS, monthKey: normalizeGuestUsage(null, NOW).monthKey, monthUsed: GUEST_TASTE_DAILY_TURNS });
  let called = false;
  const res = await handleAgentRequest({ mode: "turn", message: MSG }, {
    issueKeys: ISSUE_KEYS, guestGate: gate,
    callThinkingModel: async () => { called = true; return modelReply(); },
  });
  assert.equal(called, false, "capped guest must not spend a paid call");
  assert.equal(res.guest_capped, true);
  assert.equal(res.scope, "guest");
  assert.equal(res.ctaLabel, "Join the People");
  assert.equal(res.ctaUrl, "/me.html#pdx-me-membership");
  assert.equal(gate.recorded(), 0);
});

await test("guest at the monthly cap gets the monthly Join the People payload", async () => {
  const n = normalizeGuestUsage(null, NOW);
  const gate = makeGate({ dayKey: n.dayKey, dayUsed: 0, monthKey: n.monthKey, monthUsed: GUEST_TASTE_MONTHLY_TURNS });
  const res = await handleAgentRequest({ mode: "turn", message: MSG }, { issueKeys: ISSUE_KEYS, guestGate: gate, callThinkingModel: modelReply });
  assert.equal(res.guest_capped, true);
  assert.equal(res.period, "monthly");
});

await test("capped guest voice turn never spends a paid voice call", async () => {
  const n = normalizeGuestUsage(null, NOW);
  const gate = makeGate({ dayKey: n.dayKey, dayUsed: GUEST_TASTE_DAILY_TURNS, monthKey: n.monthKey, monthUsed: GUEST_TASTE_DAILY_TURNS });
  let voice = false;
  const res = await handleAgentRequest({ mode: "voice", audioBase64: "AAAA", mimeType: "audio/webm" }, {
    issueKeys: ISSUE_KEYS, guestGate: gate,
    callVoiceModel: async () => { voice = true; return { transcript: MSG }; },
    callThinkingModel: modelReply,
  });
  assert.equal(voice, false);
  assert.equal(res.guest_capped, true);
});

await test("capped guest can still use free deterministic navigation", async () => {
  const n = normalizeGuestUsage(null, NOW);
  const gate = makeGate({ dayKey: n.dayKey, dayUsed: GUEST_TASTE_DAILY_TURNS, monthKey: n.monthKey, monthUsed: GUEST_TASTE_DAILY_TURNS });
  const res = await handleAgentRequest({ mode: "turn", message: "take me to Lee" }, { issueKeys: ISSUE_KEYS, guestGate: gate, callThinkingModel: modelReply });
  assert.ok(!res.guest_capped, "deterministic nav should not be blocked: " + JSON.stringify(res).slice(0, 200));
  assert.ok(/Mike Lee/.test(res.reply || ""), "deterministic nav reply expected: " + res.reply);
  for (const m of ["who are my reps", "how can I set my stances?", "what is sunlight governance?"]) {
    const r2 = await handleAgentRequest({ mode: "turn", message: m }, { issueKeys: ISSUE_KEYS, guestGate: gate, callThinkingModel: modelReply });
    assert.ok(!r2.guest_capped, m + " should stay free for a capped guest");
  }
  assert.equal(gate.recorded(), 0, "deterministic nav never spends guest taste");
});

await test("signed-in account (no guest gate) is never blocked by the guest cap", async () => {
  let called = false;
  const res = await handleAgentRequest({ mode: "turn", message: MSG }, {
    issueKeys: ISSUE_KEYS,
    callThinkingModel: async () => { called = true; return modelReply(); },
  });
  assert.equal(called, true);
  assert.equal(res.mode, "frontier");
  assert.ok(!res.guest_capped);
  assert.ok(!res.guest_taste);
});

await test("signed-in account past the guest daily/monthly counts still gets AI replies", async () => {
  let called = false;
  const res = await handleAgentRequest({ mode: "turn", message: MSG }, {
    issueKeys: ISSUE_KEYS,
    viewerTier: "member",
    callThinkingModel: async () => { called = true; return modelReply(); },
  });
  assert.equal(called, true);
  assert.equal(res.mode, "frontier");
  assert.ok(!res.guest_capped && !res.guest_taste);
});

await test("site-wide daily spend cap degrades smoothly to manual mode", async () => {
  const res = await handleAgentRequest({ mode: "turn", message: MSG }, {
    issueKeys: ISSUE_KEYS,
    siteSpendGate: { spend: { dayKey: "2027-01-01", spentUsd: 25.0 }, capUsd: 25, now: () => new Date("2027-01-01T18:00:00Z") },
    callThinkingModel: modelReply,
  });
  assert.equal(res.mode, "manual");
  assert.equal(res.fallback_reason, "site_daily_spend_cap_reached");
});

await test("endpoint verifies sign-in server-side and resolves the 4 tiers", () => {
  const fn = readRel("netlify/functions/stance-guide-agent.mts");
  assert.ok(fn.includes('import { verifyUser } from "../../db/firebase-auth.js"'));
  assert.ok(fn.includes("buildUsageGate("));
  assert.ok(fn.includes("viewerTier,"));
  assert.ok(fn.includes("siteSpendGate,"));
  assert.ok(fn.includes('import { accountHash, membershipTier } from "../lib/membership-core.mjs"'));
  assert.ok(fn.includes("voiceMembership"));
  assert.ok(fn.includes("compassCreditPack"));
  assert.ok(fn.includes("!user.isAnonymous"));
  assert.ok(fn.includes("GUEST_USAGE_STORE"));
});

await test("client proves sign-in with a Firebase ID token (even on pages without the SDK)", () => {
  const src = readRel("stance-guide-funded.js");
  assert.ok(src.includes("reqHeaders.Authorization = 'Bearer ' + idToken;"));
  assert.ok(src.includes("firebaseLocalStorageDb"));
  assert.ok(src.includes("securetoken.googleapis.com"));
  assert.ok(src.includes("data.guest_capped"));
});

// ── 4. Frontend card ────────────────────────────────────────────────────────
function fakeEl(tag) {
  const el = {
    tagName: tag, className: "", children: [], attrs: {}, textContent: "", href: "", type: "", listeners: {}, parentNode: null, style: {},
    setAttribute(k, v) { this.attrs[k] = String(v); },
    appendChild(c) { c.parentNode = this; this.children.push(c); return c; },
    removeChild(c) { this.children = this.children.filter((x) => x !== c); c.parentNode = null; return c; },
    addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); },
    click() { (this.listeners.click || []).forEach((f) => f()); },
    querySelectorAll(sel) {
      const attr = sel.replace(/[\[\]]/g, "");
      const out = [];
      const walk = (n) => { for (const c of n.children) { if (c.attrs[attr] !== undefined) out.push(c); walk(c); } };
      walk(this);
      return out;
    },
    querySelector(sel) {
      const attr = sel.replace(/[\[\]]/g, "");
      const walk = (n) => {
        for (const c of n.children) {
          if (c.attrs[attr] !== undefined) return c;
          const d = walk(c);
          if (d) return d;
        }
        return null;
      };
      return walk(this);
    },
    scrollTop: 0, scrollHeight: 0,
  };
  return el;
}

function loadOverlayFns() {
  const src = readRel("compass-overlay.js");
  const start = src.indexOf("  /* ══ Phase 4: guest taste");
  const end = src.indexOf("  function handleResult(res, spoken)");
  assert.ok(start > 0 && end > start, "phase 4 block present before handleResult");
  const log = fakeEl("div");
  const ctx = {
    ui: { log },
    doc: { createElement: fakeEl },
    BASE_MEMBERSHIP_LABEL: "Membership",
    ULTRA_MEMBERSHIP_LABEL: "Grand Jury",
    ULTRA_MEMBERSHIP_DESCRIPTOR: "Grand Jury \u00b7 Ultra membership",
    ULTRA_MEMBERSHIP_FULL: "Grand Jury \u00b7 Ultra membership",
    COMPASS_CREDIT_DISCLOSURE: "Voice replies use 2 credits, text replies use 1.",
  };
  vm.createContext(ctx);
  vm.runInContext(src.slice(start, end) + "\nthis.__api = { isGuestCapResult: isGuestCapResult, renderGuestCapCard: renderGuestCapCard };", ctx);
  return { log, api: ctx.__api };
}

await test("overlay recognizes the guest cap response (and not normal / member replies)", () => {
  const { api } = loadOverlayFns();
  assert.equal(api.isGuestCapResult({ guest_capped: true, scope: "guest" }), true);
  assert.equal(api.isGuestCapResult({ capped: true, scope: "guest" }), true);
  assert.equal(api.isGuestCapResult({ mode: "frontier", reply: "hi" }), false);
  assert.equal(api.isGuestCapResult({ mode: "manual", fallback_to_manual: true, fallback_reason: "monthly_budget_cap_reached" }), false);
});

await test("overlay renders the Join the People card with the CTA link", () => {
  const { log, api } = loadOverlayFns();
  const res = buildGuestCapResponse(evaluateGuestTaste({ dayKey: guestDayKey(NOW), dayUsed: 5, monthKey: "2026-12", monthUsed: 5 }, NOW));
  const card = api.renderGuestCapCard(res);
  assert.ok(card);
  assert.equal(log.children.length, 1);
  assert.ok(card.className.includes("pdx-co-guest-cap"));
  const actions = card.children.find((c) => String(c.className).split(" ").includes("pdx-co-guest-cap-actions"));
  const labels = actions.children.filter((c) => c.tagName === "a").map((c) => c.textContent);
  assert.ok(labels.includes("Join the People — free (14 a week)"), labels.join(" | "));
  assert.ok(labels.includes("Membership — $20/yr (35 a week)"), labels.join(" | "));
  assert.ok(labels.some((t) => /^Grand Jury · Ultra — \$50\/yr \(700 credits a month\)/.test(t)), labels.join(" | "));
  assert.ok(labels.includes("Credit packs"), labels.join(" | "));
  const body = card.children.find((c) => c.className === "pdx-co-guest-cap-body");
  assert.ok(/guest answers/.test(body.textContent), body.textContent);
  // A second cap response replaces the old card instead of stacking.
  api.renderGuestCapCard(res);
  assert.equal(log.children.length, 1);
  // Keep browsing dismisses the card.
  const dismiss = log.children[0].children.find((c) => String(c.className).split(" ").includes("pdx-co-guest-cap-actions")).children.find((c) => c.className === "pdx-co-guest-cap-dismiss" || String(c.className).includes("pdx-co-guest-cap-dismiss"));
  dismiss.click();
  assert.equal(log.children.length, 0);
});

await test("overlay rejects an off-site CTA url", () => {
  const { api } = loadOverlayFns();
  const card = api.renderGuestCapCard({ guest_capped: true, scope: "guest", guest_cap: { ctaUrl: "https://evil.example/x", ctaLabel: "Join the People" } });
  const links = card.children.find((c) => String(c.className).split(" ").includes("pdx-co-guest-cap-actions")).children.filter((c) => c.tagName === "a");
  assert.ok(links.length >= 3);
  for (const cta of links) assert.ok(/^\/(?!\/)/.test(cta.href) && !/evil/.test(cta.href), cta.href);
});

await test("overlay handleResult shows the guest cap card before the manual-fallback branch", () => {
  const src = readRel("compass-overlay.js");
  const h = src.indexOf("  function handleResult(res, spoken)");
  const g = src.indexOf("if (isGuestCapResult(res))", h);
  const m = src.indexOf("if (res.fallback_to_manual || res.mode === 'manual')", h);
  assert.ok(g > h && m > g);
  assert.ok(readRel("compass-overlay.css").includes(".pdx-co-guest-cap {"));
});

await test("full Compass page (/compass.html) offers the Join the People link on a guest cap", () => {
  const src = readRel("compass-app.js");
  assert.ok(src.includes("function appendGuestCapLink(res)"));
  assert.equal((src.match(/appendGuestCapLink\(res\);/g) || []).length, 2);
});

await test("membership CTA target exists on /me", () => {
  assert.ok(readRel("me.html").includes('id="pdx-me-membership"'));
});


// ── 5. 3-tier Compass usage caps (Colt, Dec 24 2026) ─────────────────────────
function makeAccountGate(initial) {
  const g = makeGate(initial);
  g.scope = "account";
  return g;
}
const today = () => normalizeGuestUsage(null, NOW);

await test("tier numbers: guest 20/month (18 general + 2 reserved), free account 14/week 60/month", () => {
  assert.equal(GUEST_TASTE_MONTHLY_TURNS, 20);
  assert.equal(FREE_ACCOUNT_WEEKLY_CREDITS, 14);
  assert.equal(FREE_ACCOUNT_MONTHLY_TURNS, 60);
  assert.equal(COMPASS_USAGE_TIERS.guest.monthly, 20);
  assert.equal(COMPASS_USAGE_TIERS.account.weekly, 14);
  assert.equal(COMPASS_USAGE_TIERS.account.monthly, 60);
});

await test("free account: allowed at 13 this week / 59 this month, capped at 14 this week and 60 this month", () => {
  const n = normalizeGuestUsage(null, NOW);
  const caps = COMPASS_USAGE_TIERS.account;
  const wk = guestWeekKey(NOW);
  const a = evaluateGuestTaste({ ...n, weekKey: wk, weekUsed: 13, monthUsed: 19 }, NOW, caps);
  assert.equal(a.allowed, true);
  assert.equal(a.scope, "account");
  assert.equal(evaluateGuestTaste({ ...n, weekKey: wk, weekUsed: 0, monthUsed: 59 }, NOW, caps).allowed, true);
  const d = evaluateGuestTaste({ ...n, weekKey: wk, weekUsed: 14, monthUsed: 20 }, NOW, caps);
  assert.equal(d.capped, true);
  assert.equal(d.period, "weekly");
  assert.equal(d.limit, 14);
  const m = evaluateGuestTaste({ ...n, dayUsed: 0, monthUsed: 60 }, NOW, caps);
  assert.equal(m.capped, true);
  assert.equal(m.period, "monthly");
  assert.equal(m.limit, 60);
  assert.equal(m.monthly.resetAt, nextMonthReset(NOW).toISOString());
  // A guest at 10 this month is still allowed (20/month, no daily cap); capped after 18 general.
  assert.equal(evaluateGuestTaste({ ...n, dayUsed: 10, monthUsed: 10 }, NOW).allowed, true);
  assert.equal(evaluateGuestTaste({ ...n, monthUsed: 18 }, NOW).capped, true);
});

await test("free account weekly bank resets Monday 00:00 Mountain time", () => {
  // 2026-12-28 is a Monday.
  const before = new Date("2026-12-28T06:59:00Z");
  const after = new Date("2026-12-28T07:00:00Z");
  const stale = { weekKey: "2026-12-21", weekUsed: 14, weekCarry: 0, monthKey: "2026-12", monthUsed: 14 };
  assert.equal(evaluateGuestTaste(stale, before, COMPASS_USAGE_TIERS.account).capped, true);
  assert.equal(evaluateGuestTaste(stale, after, COMPASS_USAGE_TIERS.account).allowed, true);
  const staleMonth = { dayKey: "2026-12-31", dayUsed: 3, monthKey: "2026-12", monthUsed: 60 };
  assert.equal(evaluateGuestTaste(staleMonth, new Date("2027-01-01T06:59:00Z"), COMPASS_USAGE_TIERS.account).capped, true);
  assert.equal(evaluateGuestTaste(staleMonth, new Date("2027-01-01T07:00:00Z"), COMPASS_USAGE_TIERS.account).allowed, true);
});

await test("free account storage key hashes the uid and never collides with a guest IP key", () => {
  const k = accountUsageKey("uid-123");
  assert.ok(k.startsWith("acct-"));
  assert.ok(!k.includes("uid-123"));
  assert.equal(k, accountUsageKey("uid-123"));
  assert.notEqual(k, accountUsageKey("uid-124"));
  assert.notEqual(k, guestUsageKey("uid-123"));
});

await test("free account under the cap gets an AI reply, counted, with account taste metadata", async () => {
  const gate = makeAccountGate(null);
  const res = await handleAgentRequest({ mode: "turn", message: MSG }, {
    issueKeys: ISSUE_KEYS, guestGate: gate, viewerTier: "account", callThinkingModel: modelReply,
  });
  assert.equal(res.mode, "frontier");
  assert.ok(!res.account_capped && !res.guest_capped);
  assert.equal(gate.recorded(), 1);
  assert.equal(res.account_taste.scope, "account");
  assert.equal(res.account_taste.weekly.allowance, 14);
  assert.equal(res.account_taste.monthly.limit, 60);
  assert.ok(!res.guest_taste);
});

await test("free account past the guest limits (10 today) still gets AI replies", async () => {
  const n = today();
  const gate = makeAccountGate({ dayKey: n.dayKey, dayUsed: 10, monthKey: n.monthKey, monthUsed: 31 });
  let called = false;
  const res = await handleAgentRequest({ mode: "turn", message: MSG }, {
    issueKeys: ISSUE_KEYS, guestGate: gate, viewerTier: "account",
    callThinkingModel: async () => { called = true; return modelReply(); },
  });
  assert.equal(called, true);
  assert.equal(res.mode, "frontier");
  assert.ok(!res.account_capped);
});

await test("free account at 14/week gets the Membership payload, no paid model call", async () => {
  const n = today();
  const gate = makeAccountGate({ ...n, weekKey: guestWeekKey(NOW), weekUsed: 14, monthUsed: 14 });
  let called = false;
  const res = await handleAgentRequest({ mode: "turn", message: MSG }, {
    issueKeys: ISSUE_KEYS, guestGate: gate, viewerTier: "account",
    callThinkingModel: async () => { called = true; return modelReply(); },
  });
  assert.equal(called, false);
  assert.equal(res.account_capped, true);
  assert.equal(res.guest_capped, false);
  assert.equal(res.capped, true);
  assert.equal(res.scope, "account");
  assert.equal(res.period, "weekly");
  assert.equal(res.limit, 14);
  assert.equal(res.fallback_to_manual, false);
  assert.equal(res.ctaUrl, ACCOUNT_CAP_CTA_URL);
  assert.equal(res.ctaLabel, ACCOUNT_CAP_CTA_LABEL);
  assert.equal(res.account_cap.ctaUrl, "/me.html#pdx-me-membership");
  assert.ok(/Membership/.test(res.reply));
  assert.equal(gate.recorded(), 0);
});

await test("free account at 60/month gets the monthly Membership payload", async () => {
  const n = today();
  const gate = makeAccountGate({ dayKey: n.dayKey, dayUsed: 0, monthKey: n.monthKey, monthUsed: 60 });
  const res = await handleAgentRequest({ mode: "turn", message: MSG }, {
    issueKeys: ISSUE_KEYS, guestGate: gate, viewerTier: "account", callThinkingModel: modelReply,
  });
  assert.equal(res.account_capped, true);
  assert.equal(res.period, "monthly");
  assert.equal(res.limit, 60);
});

await test("capped free account voice turn never spends a paid voice call", async () => {
  const n = today();
  const gate = makeAccountGate({ ...n, weekKey: guestWeekKey(NOW), weekUsed: 14, monthUsed: 14 });
  let voice = false;
  const res = await handleAgentRequest({ mode: "voice", audioBase64: "AAAA", mimeType: "audio/webm" }, {
    issueKeys: ISSUE_KEYS, guestGate: gate, viewerTier: "account",
    callVoiceModel: async () => { voice = true; return { transcript: MSG }; },
    callThinkingModel: modelReply,
  });
  assert.equal(voice, false);
  assert.equal(res.account_capped, true);
});

await test("capped free account can still use free deterministic navigation", async () => {
  const n = today();
  const gate = makeAccountGate({ dayKey: n.dayKey, dayUsed: 8, monthKey: n.monthKey, monthUsed: 60 });
  const res = await handleAgentRequest({ mode: "turn", message: "take me to Lee" }, { issueKeys: ISSUE_KEYS, guestGate: gate, viewerTier: "account", callThinkingModel: modelReply });
  assert.ok(!res.account_capped && !res.guest_capped, "deterministic nav should not be blocked");
  assert.ok(/Mike Lee/.test(res.reply || ""), "deterministic nav reply expected: " + res.reply);
  for (const m of ["who are my reps", "how can I set my stances?", "what is sunlight governance?"]) {
    const r2 = await handleAgentRequest({ mode: "turn", message: m }, { issueKeys: ISSUE_KEYS, guestGate: gate, viewerTier: "account", callThinkingModel: modelReply });
    assert.ok(!r2.account_capped, m + " should stay free for a capped free account");
  }
  assert.equal(gate.recorded(), 0);
});

await test("guests and free accounts are not locked by the shared per-IP member refill budget", async () => {
  const heavy = { monthKey: new Date().toISOString().slice(0, 7), spentUsd: 5, turnsUsed: 500, tier: "premium" };
  for (const [gate, tier] of [[makeGate(null), "guest"], [makeAccountGate(null), "account"]]) {
    let called = false;
    const res = await handleAgentRequest({ mode: "turn", message: MSG, budget: heavy }, {
      issueKeys: ISSUE_KEYS, guestGate: gate, viewerTier: tier,
      callThinkingModel: async () => { called = true; return modelReply(); },
    });
    assert.equal(called, true, tier + " should reach the model");
    assert.equal(res.mode, "frontier");
  }
});

await test("4-tier Compass allowances + site-wide daily spend ceiling", () => {
  assert.equal(COMPASS_USAGE_TIERS.guest.monthly, 20);
  assert.equal(COMPASS_USAGE_TIERS.account.weekly, 14);
  assert.equal(COMPASS_USAGE_TIERS.account.monthly, 60);
  assert.equal(COMPASS_USAGE_TIERS.member.weekly, 35);
  assert.equal(COMPASS_USAGE_TIERS.member.monthly, 150);
  assert.equal(COMPASS_USAGE_TIERS.ultra.daily, 100);
  assert.equal(COMPASS_USAGE_TIERS.ultra.monthly, 700);
  assert.equal(DEFAULT_SITE_DAILY_SPEND_CAP_USD, 25);
  const d1 = new Date("2027-01-01T18:00:00Z");
  const d2 = new Date("2027-01-02T18:00:00Z");
  const under = evaluateSiteDailySpend({ dayKey: "2027-01-01", spentUsd: 12.5 }, { now: d1, capUsd: 25 });
  assert.equal(under.allowed, true);
  const over = evaluateSiteDailySpend({ dayKey: "2027-01-01", spentUsd: 25.0 }, { now: d1, capUsd: 25 });
  assert.equal(over.allowed, false);
  assert.equal(over.reason, "site_daily_spend_cap_reached");
  const nextDay = evaluateSiteDailySpend({ dayKey: "2027-01-01", spentUsd: 25.0 }, { now: d2, capUsd: 25 });
  assert.equal(nextDay.allowed, true);
});

await test("site-wide daily spend ceiling gracefully degrades to manual mode", async () => {
  let called = false;
  const capped = await handleAgentRequest({ mode: "turn", message: MSG }, {
    issueKeys: ISSUE_KEYS, viewerTier: "member",
    siteSpendGate: {
      spend: { dayKey: "2027-01-01", spentUsd: 25.1 },
      capUsd: 25,
      now: () => new Date("2027-01-01T18:00:00Z"),
    },
    callThinkingModel: async () => { called = true; return modelReply(); },
  });
  assert.equal(called, false);
  assert.equal(capped.mode, "manual");
  assert.equal(capped.fallback_reason, "site_daily_spend_cap_reached");
});

await test("paid member ignores a client-sent free tier (server decides the tier)", async () => {
  const res = await handleAgentRequest({ mode: "turn", message: MSG, tier: "free" }, {
    issueKeys: ISSUE_KEYS, viewerTier: "member",
    guestGate: { scope: "member", usage: null, now: () => NOW, record: async () => {} },
    callThinkingModel: modelReply,
  });
  assert.equal(res.mode, "frontier");
  assert.equal(res.allowance.scope, "member");
});

await test("membership flag: only an active, in-period voice_membership row counts as paid", () => {
  assert.equal(isMember({ status: "active", currentPeriodEnd: null }), true);
  assert.equal(isMember({ status: "active", currentPeriodEnd: new Date(Date.now() + 86400000) }), true);
  assert.equal(isMember({ status: "inactive" }), false);
  assert.equal(isMember(null), false);
  assert.equal(accountHash("uid-123").length, 32);
});

await test("overlay renders the Membership card for a capped free account", () => {
  const { log, api } = loadOverlayFns();
  const n = normalizeGuestUsage(null, NOW);
  const res = buildGuestCapResponse(evaluateGuestTaste({ ...n, weekKey: guestWeekKey(NOW), weekUsed: 14, monthUsed: 14 }, NOW, COMPASS_USAGE_TIERS.account));
  assert.equal(api.isGuestCapResult(res), true);
  assert.equal(api.isGuestCapResult({ account_capped: true, scope: "account" }), true);
  const card = api.renderGuestCapCard(res);
  assert.equal(log.children.length, 1);
  const title = card.children.find((c) => c.className === "pdx-co-guest-cap-title");
  assert.ok(/Membership/.test(title.textContent));
  const body = card.children.find((c) => c.className === "pdx-co-guest-cap-body");
  assert.ok(/free account allowance \(14 credits/.test(body.textContent), body.textContent);
  assert.ok(/Membership \(\$20\/yr\)|Grand Jury/.test(body.textContent), body.textContent);
  const acts = card.children.find((c) => String(c.className).split(" ").includes("pdx-co-guest-cap-actions"));
  const labels = acts.children.filter((c) => c.tagName === "a").map((c) => c.textContent);
  assert.ok(!labels.some((t) => /^Join the People/.test(t)), labels.join(" | "));
  assert.ok(labels.includes("Membership — $20/yr (35 a week)"), labels.join(" | "));
  assert.ok(labels.some((t) => /^Grand Jury · Ultra — \$50\/yr/.test(t)), labels.join(" | "));
  assert.ok(labels.includes("Credit packs"), labels.join(" | "));
});

await test("client passes free-account caps through (no AI-outage fallback) on overlay and /compass.html", () => {
  assert.ok(readRel("stance-guide-funded.js").includes("data.account_capped"));
  assert.ok(readRel("compass-app.js").includes("res.account_capped === true"));
  for (const f of ["stance-guide-funded.js", "compass-overlay.js", "compass-app.js"]) {
    assert.ok(!readRel(f).includes("0.4167"), f + " still shows the old $5/yr monthly budget");
  }
});

console.log("\nPhase 4: " + passed + " passed, " + failed + " failed");
