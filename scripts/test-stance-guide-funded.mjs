import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  detectInterruptCommand,
  validateScreenActions,
  parseModelTurnOutput,
  handleAgentRequest,
} from "../netlify/lib/stance-guide-agent-core.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

// Load canonical 252 issue keys
const rawKeys = JSON.parse(fs.readFileSync(path.join(rootDir, "db/issue-keys.json"), "utf8"));
const issueKeys = Array.isArray(rawKeys?.keys)
  ? rawKeys.keys.filter((k) => typeof k === "string")
  : Array.isArray(rawKeys)
    ? rawKeys.map((k) => (typeof k === "string" ? k : k?.key)).filter(Boolean)
    : [];

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
}
async function checkAsync(name, fn) {
  await fn();
  passed++;
}

// 1. Canonical keys loaded
check("loads canonical 252 issue keys", () => {
  assert.ok(issueKeys.length >= 250, `expected >=250 keys, got ${issueKeys.length}`);
  assert.ok(issueKeys.includes("border_security"));
  assert.ok(issueKeys.includes("health_drug_prices"));
});

// 2. Deterministic stop-and-revert interrupt detection
check("detects stop/undo/revert/manual interrupt commands", () => {
  assert.equal(detectInterruptCommand("stop").interrupted, true);
  assert.equal(detectInterruptCommand("Hold on!").interrupted, true);
  assert.equal(detectInterruptCommand("undo").interrupted, true);
  assert.equal(detectInterruptCommand("revert").interrupted, true);
  const manual = detectInterruptCommand("switch to manual");
  assert.equal(manual.interrupted, true);
  assert.equal(manual.switchToManual, true);
  assert.equal(detectInterruptCommand("I think we should stop wasteful spending").interrupted, false);
});

// 3. Screen-control action validation allowlist
check("validates allowed actions and drops unknown types/keys", () => {
  const valid = validateScreenActions(
    [
      { type: "open_topic", topic_key: "border_security" },
      { type: "highlight_card", topic_key: "border_security", card_id: "ev-border" },
      { type: "open_confirm_card", topic_key: "border_security", direction: "support", exact_user_words: "Secure the border" },
      { type: "auto_save_stance", topic_key: "border_security" }, // disallowed!
      { type: "open_topic", topic_key: "not_a_real_key" },       // invalid key!
    ],
    issueKeys
  );
  assert.equal(valid.length, 3);
  assert.equal(valid[2].saved, false);
});

// 4. Hard Sunlight invariant on model output parsing
check("parses valid frontier JSON and enforces saved=false", () => {
  const raw = JSON.stringify({
    reply: "Got it — let's pull up prescription drug pricing so you can see both sides.",
    active_topic_key: "health_drug_prices",
    proposed_stance: {
      topic_key: "health_drug_prices",
      direction: "support",
      exact_user_words: "Insulin prices are way too high and should be capped.",
      confidence: "high",
      saved: true, // model tries to claim saved=true -> must be forced false
    },
    actions: [
      { type: "open_topic", topic_key: "health_drug_prices" },
      { type: "show_evidence", topic_key: "health_drug_prices" },
    ],
  });
  const parsed = parseModelTurnOutput(raw, "Insulin prices are way too high.", issueKeys);
  assert.ok(parsed);
  assert.equal(parsed.saved, false);
  assert.equal(parsed.proposed_stance.saved, false);
  assert.equal(parsed.actions.length, 2);
});

// 5. Voice turn -> interrupt short-circuits before thinking model
await checkAsync("voice interrupt short-circuits before calling thinking model", async () => {
  let thinkingCalled = false;
  const res = await handleAgentRequest(
    { mode: "voice", audioBase64: "AAAA", mimeType: "audio/webm" },
    {
      issueKeys,
      callVoiceModel: async () => ({ transcript: "stop" }),
      callThinkingModel: async () => {
        thinkingCalled = true;
        return "{}";
      },
    }
  );
  assert.equal(thinkingCalled, false);
  assert.equal(res.interrupted, true);
  assert.equal(res.actions[0].type, "revert_screen");
});

// 6. Default-to-manual fallback on gateway error or invalid JSON
await checkAsync("falls back cleanly to manual mode on thinking gateway failure", async () => {
  const res = await handleAgentRequest(
    { mode: "turn", message: "What about drug prices?" },
    {
      issueKeys,
      callThinkingModel: async () => {
        throw new Error("gateway_timeout");
      },
    }
  );
  assert.equal(res.mode, "manual");
  assert.equal(res.fallback_to_manual, true);
  assert.match(res.fallback_reason, /thinking_error/);
});

await checkAsync("falls back cleanly to manual mode on malformed model JSON", async () => {
  const res = await handleAgentRequest(
    { mode: "turn", message: "What about drug prices?" },
    {
      issueKeys,
      callThinkingModel: async () => "not valid json at all",
    }
  );
  assert.equal(res.mode, "manual");
  assert.equal(res.fallback_to_manual, true);
  assert.equal(res.fallback_reason, "invalid_model_json");
});

// 7. Client controller checkpoint/revert + manual fallback
await checkAsync("client controller executes actions, reverts on stopAndRevert, and falls back to manual", async () => {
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
        reply: "Opening prescription drug prices.",
        actions: [
          { type: "open_topic", topic_key: "health_drug_prices" },
          { type: "highlight_card", topic_key: "health_drug_prices", card_id: "card-rx" },
          { type: "open_confirm_card", topic_key: "health_drug_prices", direction: "support", exact_user_words: "Cap insulin" },
        ],
      }),
    }),
  });

  await ctrl.sendTurn("Cap insulin prices");
  assert.equal(ctrl.getState().activeTopicKey, "health_drug_prices");
  assert.equal(ctrl.getState().highlightedCardId, "card-rx");
  assert.equal(ctrl.getState().pendingConfirmDraft.saved, false);

  // Stop & revert restores exact pre-turn checkpoint (all null)
  ctrl.stopAndRevert();
  assert.equal(ctrl.getState().activeTopicKey, null);
  assert.equal(ctrl.getState().highlightedCardId, null);
  assert.equal(ctrl.getState().pendingConfirmDraft, null);
  assert.equal(ctrl.getState().status, "interrupted");

  // Manual fallback when backend returns 503
  const ctrlFail = createFundedController({
    fetch: async () => ({ ok: false, status: 503 }),
  });
  const failRes = await ctrlFail.sendTurn("Hello");
  assert.equal(failRes.fallback_to_manual, true);
  assert.equal(ctrlFail.getState().mode, "manual");
});

console.log(`stance-guide-funded: ${passed}/${passed} checks passed`);
