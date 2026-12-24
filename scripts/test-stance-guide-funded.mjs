// ─────────────────────────────────────────────────────────────────────────────
// Offline Unit Tests — Compass Funded-Scale Conversational Stance Guide
// ─────────────────────────────────────────────────────────────────────────────
// Run: node scripts/test-stance-guide-funded.mjs

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ALLOWED_ACTION_TYPES,
  COMPASS_AI_BUDGET_SHARE,
  COMPASS_ANNUAL_AI_BUDGET_USD,
  COMPASS_MEMBERSHIP_ANNUAL_USD,
  COMPASS_MONTHLY_AI_BUDGET_USD,
  buildThinkingSystemPrompt,
  detectInterruptCommand,
  evaluateMonthlyBudget,
  handleAgentRequest,
  parseModelTurnOutput,
  validateScreenActions,
  validateSuggestedTopics,
} from "../netlify/lib/stance-guide-agent-core.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const issueKeysRaw = JSON.parse(fs.readFileSync(path.join(rootDir, "db/issue-keys.json"), "utf8"));
const ISSUE_KEYS = Array.isArray(issueKeysRaw?.keys) ? issueKeysRaw.keys : issueKeysRaw;

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
}
async function checkAsync(name, fn) {
  await fn();
  passed++;
}

// 1. Canonical issue keys loaded (252)
check("loads full canonical issue catalog", () => {
  assert.ok(ISSUE_KEYS.length >= 250, `Expected >=250 keys, got ${ISSUE_KEYS.length}`);
  assert.ok(ISSUE_KEYS.includes("cost_living"));
  assert.ok(ISSUE_KEYS.includes("health_drug_prices"));
});

// 2. Deterministic stop-and-revert interrupt detection
check("detects stop-and-revert voice/text interrupts instantly", () => {
  assert.equal(detectInterruptCommand("stop").interrupted, true);
  assert.equal(detectInterruptCommand("Hold on!").interrupted, true);
  assert.equal(detectInterruptCommand("undo").interrupted, true);
  assert.equal(detectInterruptCommand("revert").interrupted, true);
  assert.equal(detectInterruptCommand("switch to manual").switchToManual, true);
  assert.equal(detectInterruptCommand("I think we should stop wasting tax dollars").interrupted, false);
});

// 3. Screen-control action validation & Hard Sunlight saved:false invariant (including park_topic)
check("validates screen actions, park_topic, and enforces saved:false on confirm cards", () => {
  assert.ok(ALLOWED_ACTION_TYPES.has("park_topic"));
  const valid = new Set(["cost_living", "health_drug_prices", "national_debt"]);
  const out = validateScreenActions(
    [
      { type: "open_topic", topic_key: "cost_living" },
      { type: "open_topic", topic_key: "invented_fake_topic" },
      { type: "highlight_card", topic_key: "health_drug_prices", card_id: "card-rx" },
      { type: "park_topic", topic_key: "national_debt", reason: "You also mentioned the debt" },
      { type: "park_topic", topic_key: "not_a_real_key", reason: "Should be dropped" },
      { type: "open_confirm_card", topic_key: "cost_living", direction: "support", exact_user_words: "Lower grocery prices", saved: true },
      { type: "auto_save_stance", topic_key: "cost_living" },
      { type: "revert_screen" },
    ],
    valid
  );
  assert.equal(out.length, 5);
  assert.equal(out[0].type, "open_topic");
  assert.equal(out[1].type, "highlight_card");
  assert.equal(out[2].type, "park_topic");
  assert.equal(out[2].topic_key, "national_debt");
  assert.equal(out[3].type, "open_confirm_card");
  assert.equal(out[3].saved, false, "Hard Sunlight invariant: confirm card must never be pre-saved");
  assert.equal(out[4].type, "revert_screen");
});

// 4. Debate/Q&A multi-topic weaving: suggested_topics validation & deduping
check("validates and dedupes suggested_topics alongside park_topic actions", () => {
  const valid = new Set(["cost_living", "tariffs_prices", "health_drug_prices"]);
  const direct = validateSuggestedTopics(
    [
      { topic_key: "cost_living", reason: "Active topic should be excluded" },
      { topic_key: "tariffs_prices", reason: "You brought up tariffs" },
      { topic_key: "tariffs_prices", reason: "Duplicate should be dropped" },
      { topic_key: "fake_issue", reason: "Invalid key" },
      "health_drug_prices",
    ],
    valid,
    "cost_living"
  );
  assert.equal(direct.length, 2);
  assert.equal(direct[0].topic_key, "tariffs_prices");
  assert.equal(direct[1].topic_key, "health_drug_prices");

  const parsed = parseModelTurnOutput(
    JSON.stringify({
      reply: "Great question — here are both sides on grocery inflation. I also parked tariffs and drug prices.",
      active_topic_key: "cost_living",
      proposed_stance: null,
      suggested_topics: [{ topic_key: "tariffs_prices", reason: "Mentioned tariffs" }],
      actions: [
        { type: "open_topic", topic_key: "cost_living" },
        { type: "park_topic", topic_key: "health_drug_prices", reason: "Mentioned healthcare costs" },
      ],
    }),
    "Groceries, tariffs, and healthcare are all too expensive.",
    valid
  );
  assert.equal(parsed.suggested_topics.length, 2);
  assert.equal(parsed.suggested_topics[0].topic_key, "tariffs_prices");
  assert.equal(parsed.suggested_topics[1].topic_key, "health_drug_prices");
});

// 5. System prompt includes Compass persona, Hard Sunlight rules, and canonical keys
check("system prompt encodes Compass persona, debate weaving, and Hard Sunlight rules", () => {
  const prompt = buildThinkingSystemPrompt(ISSUE_KEYS);
  assert.ok(prompt.includes("Compass"));
  assert.ok(prompt.includes("HARD SUNLIGHT TRANSPARENCY RULES"));
  assert.ok(prompt.includes("suggested_topics"));
  assert.ok(prompt.includes("park_topic"));
  assert.ok(prompt.includes("cost_living"));
  assert.ok(prompt.includes("term_limits"));
});

// 6. Model JSON parsing rejects malformed output cleanly (triggers manual fallback)
check("parses valid fenced JSON and rejects malformed JSON", () => {
  const valid = new Set(ISSUE_KEYS);
  const parsed = parseModelTurnOutput(
    '```json\n{"reply":"Got it — let us look at cost of living.","active_topic_key":"cost_living","proposed_stance":{"topic_key":"cost_living","direction":"support","exact_user_words":"Groceries are too high","confidence":"high"},"actions":[{"type":"open_topic","topic_key":"cost_living"}]}\n```',
    "Groceries are too high",
    valid
  );
  assert.equal(parsed.mode, "frontier");
  assert.equal(parsed.saved, false);
  assert.equal(parsed.proposed_stance.saved, false);
  assert.equal(parsed.actions.length, 1);

  assert.equal(parseModelTurnOutput("not json at all", "hi", valid), null);
});

// 7. 25% Monthly AI Budget Baseline constants & graceful downgrade (zero lockout)
await checkAsync("enforces locked 25% ($5/yr = ~$0.42/mo) monthly budget cap with graceful manual downgrade", async () => {
  assert.equal(COMPASS_MEMBERSHIP_ANNUAL_USD, 20);
  assert.equal(COMPASS_AI_BUDGET_SHARE, 0.2);
  assert.equal(COMPASS_ANNUAL_AI_BUDGET_USD, 4);
  assert.ok(Math.abs(COMPASS_MONTHLY_AI_BUDGET_USD - 0.3333) < 0.0005);

  const okBudget = evaluateMonthlyBudget({ monthKey: "2026-12", spentUsd: 0.1, turnsUsed: 12, tier: "premium" }, { monthKey: "2026-12", mode: "turn" });
  assert.equal(okBudget.allowed, true);
  assert.equal(okBudget.downgradedToManual, false);

  let paidCalled = false;
  const cappedRes = await handleAgentRequest(
    {
      mode: "turn",
      message: "Let's debate border security and what both sides say",
      budget: { monthKey: "2026-12", spentUsd: 0.416, turnsUsed: 118, tier: "premium" },
    },
    {
      issueKeys: ISSUE_KEYS,
      monthKey: "2026-12",
      callThinkingModel: async () => {
        paidCalled = true;
        return "{}";
      },
    }
  );
  assert.equal(paidCalled, false, "Must NOT call paid model once 25% monthly budget cap is hit");
  assert.equal(cappedRes.mode, "manual");
  assert.equal(cappedRes.fallback_to_manual, true);
  assert.equal(cappedRes.fallback_reason, "monthly_budget_cap_reached");
  assert.equal(cappedRes.saved, false);
  assert.ok(cappedRes.reply.includes("manual mode"));
});

// 8. End-to-end voice turn -> thinking turn -> budget updated -> screen actions + interrupt
await checkAsync("handles frontier voice listening + thinking turn + spoken interrupt", async () => {
  let thinkingCalled = false;
  const res = await handleAgentRequest(
    { mode: "voice", audioBase64: "AAAA", mimeType: "audio/webm", budget: { monthKey: "2026-12", spentUsd: 0, turnsUsed: 0, tier: "premium" } },
    {
      issueKeys: ISSUE_KEYS,
      monthKey: "2026-12",
      callVoiceModel: async () => ({ transcript: "I want lower prescription drug prices and less national debt." }),
      callThinkingModel: async ({ userText }) => {
        thinkingCalled = true;
        assert.equal(userText, "I want lower prescription drug prices and less national debt.");
        return JSON.stringify({
          reply: "Opening prescription drug prices, and I parked national debt so we can hit that next.",
          active_topic_key: "health_drug_prices",
          proposed_stance: {
            topic_key: "health_drug_prices",
            direction: "support",
            exact_user_words: userText,
            confidence: "high",
          },
          suggested_topics: [{ topic_key: "national_debt", reason: "You mentioned less national debt" }],
          actions: [
            { type: "open_topic", topic_key: "health_drug_prices" },
            { type: "park_topic", topic_key: "national_debt", reason: "You mentioned less national debt" },
            { type: "open_confirm_card", topic_key: "health_drug_prices", direction: "support", exact_user_words: userText },
          ],
        });
      },
    }
  );
  assert.equal(thinkingCalled, true);
  assert.equal(res.mode, "frontier");
  assert.equal(res.saved, false);
  assert.equal(res.actions.length, 3);
  assert.equal(res.suggested_topics.length, 1);
  assert.equal(res.suggested_topics[0].topic_key, "national_debt");
  assert.equal(res.budget.turnsUsed, 1);
  assert.ok(res.budget.spentUsd > 0);

  // Spoken "revert" must interrupt BEFORE thinking model is called
  let calledAfterInterrupt = false;
  const intrRes = await handleAgentRequest(
    { mode: "voice", audioBase64: "AAAA", mimeType: "audio/webm" },
    {
      issueKeys: ISSUE_KEYS,
      callVoiceModel: async () => ({ transcript: "revert" }),
      callThinkingModel: async () => {
        calledAfterInterrupt = true;
        return "{}";
      },
    }
  );
  assert.equal(calledAfterInterrupt, false);
  assert.equal(intrRes.interrupted, true);
  assert.equal(intrRes.actions[0].type, "revert_screen");
});

// 9. Gateway failure falls back cleanly to manual mode
await checkAsync("falls back to manual mode when gateway throws or returns invalid JSON", async () => {
  const errRes = await handleAgentRequest(
    { mode: "turn", message: "Tell me about border security" },
    {
      issueKeys: ISSUE_KEYS,
      callThinkingModel: async () => {
        throw new Error("gateway_503");
      },
    }
  );
  assert.equal(errRes.mode, "manual");
  assert.equal(errRes.fallback_to_manual, true);
  assert.equal(errRes.saved, false);
});

// 10. Client controller: screen actions, parked topics, revert on stopAndRevert, and manual fallback
await checkAsync("client controller executes actions, weaves parked topics, reverts on stopAndRevert, and falls back to manual", async () => {
  const clientCode = fs.readFileSync(path.join(rootDir, "stance-guide-funded.js"), "utf8");
  const sandbox = {};
  new Function("window", "globalThis", clientCode)(sandbox, sandbox);
  const { createFundedController } = sandbox.PDXStanceGuideFunded;

  const applied = [];
  const ctrl = createFundedController({
    onScreenAction: (a) => applied.push(a),
    fetch: async () => ({
      ok: true,
      json: async () => ({
        mode: "frontier",
        interrupted: false,
        fallback_to_manual: false,
        reply: "Opening prescription drug prices and parking national debt.",
        suggested_topics: [{ topic_key: "national_debt", reason: "You also raised debt" }],
        budget: { monthKey: "2026-12", spentUsd: 0.0035, budgetUsd: 0.4167, turnsUsed: 1, turnCap: 120, percentUsed: 1 },
        actions: [
          { type: "open_topic", topic_key: "health_drug_prices" },
          { type: "show_evidence", topic_key: "health_drug_prices" },
          { type: "highlight_card", topic_key: "health_drug_prices", card_id: "card-rx" },
          { type: "park_topic", topic_key: "national_debt", reason: "You also raised debt" },
          { type: "open_confirm_card", topic_key: "health_drug_prices", direction: "support", exact_user_words: "Cap insulin" },
        ],
      }),
    }),
  });

  await ctrl.sendTurn("Cap insulin prices and cut the national debt");
  assert.equal(ctrl.getState().activeTopicKey, "health_drug_prices");
  assert.equal(ctrl.getState().evidenceTopicKey, "health_drug_prices");
  assert.equal(ctrl.getState().highlightedCardId, "card-rx");
  assert.equal(ctrl.getState().pendingConfirmDraft.saved, false);
  assert.equal(ctrl.getState().parkedTopics.length, 1);
  assert.equal(ctrl.getState().parkedTopics[0].topic_key, "national_debt");
  assert.equal(ctrl.getState().budget.turnsUsed, 1);

  // Stop & revert restores exact pre-turn checkpoint (including parked topics & evidence)
  ctrl.stopAndRevert();
  assert.equal(ctrl.getState().activeTopicKey, null);
  assert.equal(ctrl.getState().evidenceTopicKey, null);
  assert.equal(ctrl.getState().highlightedCardId, null);
  assert.equal(ctrl.getState().pendingConfirmDraft, null);
  assert.equal(ctrl.getState().parkedTopics.length, 0);
  assert.equal(ctrl.getState().status, "interrupted");

  // Manual fallback when backend returns 503
  const ctrlFail = createFundedController({
    fetch: async () => ({ ok: false, status: 503 }),
  });
  const failRes = await ctrlFail.sendTurn("Hello");
  assert.equal(failRes.fallback_to_manual, true);
  assert.equal(ctrlFail.getState().mode, "manual");
});

// 11. Reusable Compass Pop-Up component contract
check("compass-popup.js exposes friendly person-silhouette avatar, greeting, and dismiss API", () => {
  const popupCode = fs.readFileSync(path.join(rootDir, "compass-popup.js"), "utf8");
  const sandbox = {};
  new Function("window", "globalThis", popupCode)(sandbox, sandbox);
  const popup = sandbox.PDXCompassPopup;
  assert.ok(popup, "window.PDXCompassPopup should be defined");
  assert.ok(popup.DEFAULT_GREETING.includes("Compass"));
  assert.ok(popup.PERSON_SILHOUETTE_SVG.includes("<svg"));
  assert.equal(typeof popup.mount, "function");
  assert.equal(typeof popup.show, "function");
  assert.equal(typeof popup.dismiss, "function");
});

// 12. Live /compass.html + /compass-app.js + /compass.css static guardrails
check("compass.html and compass-app.js honor noindex, shell-chrome, canonical colors/order, Escape revert, and Hard Sunlight gate", () => {
  const html = fs.readFileSync(path.join(rootDir, "compass.html"), "utf8");
  const app = fs.readFileSync(path.join(rootDir, "compass-app.js"), "utf8");
  const css = fs.readFileSync(path.join(rootDir, "compass.css"), "utf8");

  assert.ok(html.includes('name="robots" content="noindex, nofollow"'), "Must be noindex for preview");
  assert.ok(html.includes('href="/shell-chrome.css"'), "Must use /shell-chrome.css");
  assert.ok(html.includes('src="/issue-map.js"'), "Must load /issue-map.js");
  assert.ok(html.includes('src="/issue-colors.js"'), "Must load /issue-colors.js");
  assert.ok(html.includes('src="/stance-guide-funded.js"'), "Must load /stance-guide-funded.js");
  assert.ok(html.includes('src="/compass-popup.js"'), "Must load /compass-popup.js");
  assert.ok(html.includes("Nothing Saved Until You Click"), "Must display Hard Sunlight confirmation gate");
  assert.ok(html.includes("Export JSON"), "Must provide Transparency Ledger JSON export");

  assert.ok(app.includes("CORE_NATIONAL_ISSUES"), "Must iterate canonical CORE_NATIONAL_ISSUES order");
  assert.ok(app.includes("PDXIssueColors"), "Must use PDXIssueColors for canonical branch colors");
  assert.ok(app.includes("Escape"), "Must bind Escape hotkey to Stop & Revert");
  assert.ok(app.includes("MediaRecorder"), "Must wire MediaRecorder voice input");
  assert.ok(css.includes('[data-ic="on"]'), "CSS must hook PDXIssueColors [data-ic=on] vars");
});

console.log(`stance-guide-funded: ${passed}/${passed} checks passed`);
