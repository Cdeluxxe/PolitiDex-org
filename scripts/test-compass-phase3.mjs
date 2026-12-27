#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import {
  ALLOWED_GUIDED_WALKTHROUGH_IDS,
  validateStageDirections,
  pageManifestBlock,
  buildThinkingSystemPrompt,
} from "../netlify/lib/stance-guide-agent-core.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log("  ✓ " + name);
  } catch (err) {
    console.error("  ✗ " + name);
    console.error("    " + (err && err.stack ? err.stack : err));
    process.exitCode = 1;
  }
}

function readRel(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

console.log("Compass Phase 3 (Guided Walkthroughs + Education Hub Handoffs) tests:");

const EXPECTED_IDS = [
  "who-reps-me",
  "word-vs-action",
  "read-a-bill",
  "compare-and-align",
  "grab-a-share-card",
  "education-hub-tour",
];

// Extract GUIDED_WALKTHROUGHS literal from compass-overlay.js cleanly
function extractGuidedWalkthroughs(src) {
  const start = src.indexOf("var GUIDED_WALKTHROUGHS = [");
  assert.notEqual(start, -1, "GUIDED_WALKTHROUGHS declaration missing in compass-overlay.js");
  const end = src.indexOf("];", start);
  assert.notEqual(end, -1, "GUIDED_WALKTHROUGHS closing ]; missing in compass-overlay.js");
  const expr = src.slice(start + "var GUIDED_WALKTHROUGHS = ".length, end + 1);
  return vm.runInNewContext("(" + expr + ")");
}

const overlaySrc = readRel("compass-overlay.js");
const overlayCss = readRel("compass-overlay.css");
const academyHtml = readRel("academy.html");
const walkthroughs = extractGuidedWalkthroughs(overlaySrc);

// 1. All 5 walkthrough definitions exist with valid id, title, and non-empty steps
test("compass-overlay.js defines all 6 Guided Walkthroughs with valid metadata", () => {
  assert.equal(walkthroughs.length, 6, "Expected exactly 6 guided walkthroughs");
  const ids = Array.from(walkthroughs, (w) => w.id);
  assert.deepEqual(ids, EXPECTED_IDS);
  for (const w of walkthroughs) {
    assert.ok(typeof w.title === "string" && w.title.trim().length > 0, `Missing title for ${w.id}`);
    assert.ok(Array.isArray(w.steps) && w.steps.length > 0, `Missing steps for ${w.id}`);
    for (const s of w.steps) {
      assert.ok(typeof s.route === "string" && s.route.startsWith("/"), `Invalid step route in ${w.id}`);
      assert.ok(typeof s.target === "string" && s.target.length > 0, `Missing step target in ${w.id}`);
      assert.ok(typeof s.tip === "string" && s.tip.length > 10, `Missing step tip in ${w.id}`);
    }
  }
});

// 2. Every walkthrough step target matches a real data-compass-target hook in the repo
const targetSources = [
  "find.html",
  "word-action.js",
  "stance-tree.js",
  "compact-wva-v3.js",
  "person.html",
  "index.html",
  "bill-detail.js",
  "academy.html",
  "align-page.js",
  "me-desk.js",
];
const allTargetFilesContent = targetSources.map(readRel).join("\n");

test("every walkthrough step references a real data-compass-target hook in templates/renderers", () => {
  for (const w of walkthroughs) {
    for (const s of w.steps) {
      assert.ok(
        allTargetFilesContent.includes('data-compass-target="' + s.target + '"'),
        `Walkthrough ${w.id} references unknown data-compass-target="${s.target}"`
      );
    }
  }
});

// 3. Who Reps Me walkthrough strictly respects the /find + full street address handoff rule
test("who-reps-me walkthrough routes to /find and notes full street address / split ZIPs", () => {
  const wrm = walkthroughs.find((w) => w.id === "who-reps-me");
  assert.ok(wrm);
  assert.equal(wrm.steps[0].route, "/find");
  assert.equal(wrm.steps[0].target, "who-reps-me-search");
  assert.match(wrm.steps[0].tip, /street address/i);
  assert.match(wrm.steps[0].tip, /ZIP/i);
});

// 4. Cross-page sessionStorage resume helpers and start_walkthrough handler exist in compass-overlay.js
test("compass-overlay.js implements cross-page sessionStorage resume & step bar helpers", () => {
  const requiredTokens = [
    "WALKTHROUGH_STATE_KEY = 'pdx_compass_walkthrough_v1'",
    "function readGuidedWalkthroughState()",
    "function writeGuidedWalkthroughState(",
    "function clearGuidedWalkthroughState()",
    "function startGuidedWalkthrough(",
    "function stopGuidedWalkthrough()",
    "function advanceGuidedWalkthrough(",
    "function resumeGuidedWalkthrough()",
    "setTimeout(resumeGuidedWalkthrough,",
    "pdx-co-wt-bar",
    "Step ' + (stepIndex + 1) + ' of ' + wt.steps.length",
  ];
  for (const token of requiredTokens) {
    assert.ok(overlaySrc.includes(token), "Missing in compass-overlay.js: " + token);
  }
});

test("compass-overlay.js handles dirs.start_walkthrough in executeStageDirections", () => {
  assert.ok(overlaySrc.includes("if (dirs.start_walkthrough && s.screenGuide)"));
  assert.ok(overlaySrc.includes("startGuidedWalkthrough(swId)"));
});

test("compass-overlay.js exposes Walkthroughs launcher picker UI and exports Phase 3 API", () => {
  assert.ok(overlaySrc.includes('data-co="walkthroughs"'));
  assert.ok(overlaySrc.includes('data-co="education-hub"'));
  for (const id of EXPECTED_IDS) {
    assert.ok(overlaySrc.includes('data-co-walkthrough="' + id + '"'), "Missing picker button for " + id);
  }
  for (const exp of [
    "GUIDED_WALKTHROUGHS: GUIDED_WALKTHROUGHS",
    "WALKTHROUGH_STATE_KEY: WALKTHROUGH_STATE_KEY",
    "startGuidedWalkthrough: startGuidedWalkthrough",
    "stopGuidedWalkthrough: stopGuidedWalkthrough",
    "advanceGuidedWalkthrough: advanceGuidedWalkthrough",
    "resumeGuidedWalkthrough: resumeGuidedWalkthrough",
    "readGuidedWalkthroughState: readGuidedWalkthroughState",
  ]) {
    assert.ok(overlaySrc.includes(exp), "Missing PDXCompassOverlay export: " + exp);
  }
});

test("compass-overlay.css styles the walkthrough picker and floating step bar", () => {
  for (const sel of [".pdx-co-wt-picker", ".pdx-co-wt-pick-btn", ".pdx-co-wt-bar", ".pdx-co-wt-btn-gold"]) {
    assert.ok(overlayCss.includes(sel), "Missing CSS selector: " + sel);
  }
});

// 5. academy.html has one-tap visual handoff triggers wired to all 5 walkthrough IDs
test("academy.html wires one-tap visual handoff buttons for all 6 walkthrough IDs inside #voter-academy", () => {
  const vaStart = academyHtml.indexOf('id="voter-academy"');
  assert.notEqual(vaStart, -1, "Missing #voter-academy section");
  const vaSlice = academyHtml.slice(vaStart);
  for (const id of EXPECTED_IDS) {
    assert.ok(
      vaSlice.includes('data-compass-walkthrough="' + id + '"'),
      `Missing academy.html handoff button for ${id}`
    );
  }
  assert.ok(vaSlice.includes("startGuidedWalkthrough"), "Missing startGuidedWalkthrough call in academy.html");
  assert.ok(vaSlice.includes("pdx_compass_walkthrough_v1"), "Missing sessionStorage fallback in academy.html");
  assert.ok(academyHtml.includes(".va-compass-handoff"), "Missing .va-compass-handoff styling in academy.html");
});

// 6. Backend validateStageDirections accepts all 6 valid start_walkthrough IDs and rejects invalid/unsafe ones
test("ALLOWED_GUIDED_WALKTHROUGH_IDS exports the exact 6 allowlisted walkthrough IDs", () => {
  assert.deepEqual([...ALLOWED_GUIDED_WALKTHROUGH_IDS], EXPECTED_IDS);
});

test("validateStageDirections accepts all 6 valid start_walkthrough IDs (object and string)", () => {
  for (const id of EXPECTED_IDS) {
    const rObj = validateStageDirections({ start_walkthrough: { id } });
    assert.deepEqual(rObj, { start_walkthrough: { id } });
    const rStr = validateStageDirections({ start_walkthrough: id.toUpperCase() });
    assert.deepEqual(rStr, { start_walkthrough: { id } });
  }
});

test("validateStageDirections rejects invalid, unknown, and unsafe start_walkthrough payloads", () => {
  const badInputs = [
    { start_walkthrough: { id: "unknown-tour" } },
    { start_walkthrough: { id: "<script>alert(1)</script>" } },
    { start_walkthrough: { id: "javascript:alert(1)" } },
    { start_walkthrough: { id: "__proto__" } },
    { start_walkthrough: { id: "" } },
    { start_walkthrough: { id: 123 } },
    { start_walkthrough: ["who-reps-me"] },
    { start_walkthrough: 42 },
    { start_walkthrough: "" },
  ];
  for (const input of badInputs) {
    assert.equal(validateStageDirections(input), null, "Should reject: " + JSON.stringify(input));
  }
});

test("validateStageDirections preserves other valid stage directions when start_walkthrough is invalid", () => {
  const res = validateStageDirections({
    start_walkthrough: { id: "bogus" },
    point_and_teach: { target: "academy-lesson-first", tip: "Open the first lesson." },
  });
  assert.deepEqual(res, {
    point_and_teach: {
      target: "academy-lesson-first",
      tip: "Open the first lesson.",
      allowAutoClick: false,
    },
  });
});

// 7. System prompt & pageManifestBlock include start_walkthrough and Education Hub guidance
test("pageManifestBlock and system prompt document start_walkthrough and Education Hub handoffs", () => {
  const manifestBlock = pageManifestBlock({
    path: "/",
    targets: [{ id: "who-represents-me", label: "Who Reps Me", kind: "button", teachable: true, visible: true }],
  });
  assert.ok(manifestBlock.includes('"start_walkthrough"'));
  for (const id of EXPECTED_IDS) {
    assert.ok(manifestBlock.includes(id), "pageManifestBlock missing walkthrough id: " + id);
  }

  const prompt = buildThinkingSystemPrompt(["taxation"], {}, null, null, null);
  assert.ok(prompt.includes("GUIDED WALKTHROUGHS & EDUCATION HUB HANDOFFS"));
  assert.ok(prompt.includes("/academy"));
  assert.ok(prompt.includes("academy-lesson-first"));
});

console.log(`\nCompass Phase 3 tests: ${passed} passed`);
