#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// Unit tests for the shared small-model helper and the three live-site call
// sites that use it (claim-resolve, community triage, comment triage).
//
//   node scripts/test-small-model.mjs
//
// No network and no model: the helper is imported directly, and the Functions
// are asserted as source so they stay on the shared id and never send the
// request keys Haiku 5.5 rejects.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");

let passed = 0;
const failures = [];
const ok = (cond, msg) => { if (cond) passed++; else failures.push(msg); };

const MODULE = "netlify/lib/small-model.mjs";
ok(existsSync(join(ROOT, MODULE)), "helper: netlify/lib/small-model.mjs exists");

const {
  SMALL_MODEL_ENV,
  SMALL_MODEL_DEFAULT,
  SMALL_MODEL_BANNED_PARAMS,
  smallModel,
  smallModelExtras,
} = await import(join(ROOT, MODULE));

ok(SMALL_MODEL_ENV === "PDX_SMALL_MODEL", "helper: the env var is named PDX_SMALL_MODEL");
ok(SMALL_MODEL_DEFAULT === "claude-haiku-5-5", "helper: default model is claude-haiku-5-5");
ok(
  Array.isArray(SMALL_MODEL_BANNED_PARAMS) &&
    ["temperature", "top_p", "top_k", "budget_tokens"].every((k) =>
      SMALL_MODEL_BANNED_PARAMS.includes(k)
    ),
  "helper: banned params include temperature, top_p, top_k, and budget_tokens"
);

const saved = process.env.PDX_SMALL_MODEL;
function withEnv(value, fn) {
  if (value === undefined) delete process.env.PDX_SMALL_MODEL;
  else process.env.PDX_SMALL_MODEL = value;
  try { return fn(); }
  finally {
    if (saved === undefined) delete process.env.PDX_SMALL_MODEL;
    else process.env.PDX_SMALL_MODEL = saved;
  }
}

ok(withEnv(undefined, () => smallModel()) === "claude-haiku-5-5",
   "helper: unset env falls back to claude-haiku-5-5");
ok(withEnv("", () => smallModel()) === "claude-haiku-5-5",
   "helper: empty env falls back to claude-haiku-5-5");
ok(withEnv("   ", () => smallModel()) === "claude-haiku-5-5",
   "helper: whitespace-only env falls back to claude-haiku-5-5");
ok(withEnv("claude-haiku-4-5", () => smallModel()) === "claude-haiku-4-5",
   "helper: PDX_SMALL_MODEL=claude-haiku-4-5 flips back without code");
ok(withEnv(" claude-haiku-4-5 ", () => smallModel()) === "claude-haiku-4-5",
   "helper: a padded env value is trimmed");

const extras55 = withEnv(undefined, () => smallModelExtras());
ok(extras55 && extras55.output_config && extras55.output_config.effort === "low",
   "helper: default extras set output_config.effort to low");
ok(!("temperature" in extras55) && !("top_p" in extras55) && !("top_k" in extras55) &&
     !("thinking" in extras55) && !("budget_tokens" in extras55),
   "helper: default extras send none of the banned params");
ok(withEnv("claude-haiku-4-5", () => Object.keys(smallModelExtras()).length === 0),
   "helper: Haiku 4.5 extras omit output_config so a flip-back cannot 400");
ok(withEnv("claude-haiku-4-5-20251001", () => Object.keys(smallModelExtras()).length === 0),
   "helper: a dated Haiku 4.5 id also omits output_config");

const SITES = [
  { file: "netlify/functions/claim-resolve.mts", label: "claim-resolve" },
  { file: "netlify/functions/community.mts", label: "community" },
  { file: "netlify/functions/threads.mts", label: "threads" },
];

function createBlocks(src) {
  const blocks = [];
  const needle = "anthropic.messages.create(";
  let from = 0;
  while (true) {
    const start = src.indexOf(needle, from);
    if (start < 0) break;
    const brace = src.indexOf("{", start);
    if (brace < 0) break;
    let depth = 0;
    let i = brace;
    for (; i < src.length; i++) {
      if (src[i] === "{") depth++;
      else if (src[i] === "}") {
        depth--;
        if (depth === 0) { i++; break; }
      }
    }
    blocks.push(src.slice(brace, i));
    from = i;
  }
  return blocks;
}

for (const { file, label } of SITES) {
  ok(existsSync(join(ROOT, file)), `${label}: Function exists`);
  const s = read(file);
  ok(/from "\.\.\/lib\/small-model\.mjs"/.test(s),
     `${label}: imports the shared small-model helper`);
  ok(/smallModel\(\)/.test(s), `${label}: model comes from smallModel()`);
  ok(/smallModelExtras\(\)/.test(s), `${label}: spreads smallModelExtras()`);
  ok(!/claude-haiku-4-5/.test(s), `${label}: does not hard-code Haiku 4.5`);

  const blocks = createBlocks(s);
  ok(blocks.length === 1, `${label}: exactly one messages.create call`);
  const block = blocks[0] || "";
  for (const key of ["temperature", "top_p", "top_k", "budget_tokens"]) {
    const re = new RegExp(`(?:^|\\W)${key}\\s*:`);
    ok(!re.test(block), `${label}: messages.create does not send ${key}`);
  }
  ok(!/\bthinking\s*:/.test(block),
     `${label}: messages.create does not send a thinking config (no manual budget)`);
  ok(!/role:\s*["']assistant["']/.test(block),
     `${label}: messages.create has no assistant prefill`);
  let maxN = null;
  const lit = block.match(/max_tokens:\s*(\d+)/);
  if (lit) maxN = Number(lit[1]);
  else {
    const named = block.match(/max_tokens:\s*([A-Z_][A-Z0-9_]*)/);
    if (named) {
      const def = s.match(new RegExp(`(?:const|let)\\s+${named[1]}\\s*=\\s*(\\d+)`));
      if (def) maxN = Number(def[1]);
    }
  }
  ok(maxN != null && maxN >= 1024,
     `${label}: max_tokens is at least 1024 so a thinking block cannot cut off the JSON`);
  ok(/content\.find\(\s*\(?\s*c\s*\)?\s*=>\s*c\.type\s*===\s*["']text["']\s*\)/.test(s),
     `${label}: reads the answer from a type===text block, not the first content block`);
}

// Sonnet call sites stay on their own ids — this PR does not retarget them.
const SONNET_FILES = [
  "scripts/verify-dirkey-auto.mjs",
  "netlify/lib/bill-provisions-core.ts",
];
for (const file of SONNET_FILES) {
  const s = read(file);
  ok(/claude-sonnet-5-5/.test(s) && !/smallModel\(/.test(s),
     `${file}: Sonnet use is unchanged`);
}

if (failures.length) {
  console.error(`\n✗ small-model: ${failures.length} failed, ${passed} passed`);
  for (const f of failures) console.error("  - " + f);
  process.exit(1);
}
console.log(`\n✓ small-model: ${passed} passed`);
