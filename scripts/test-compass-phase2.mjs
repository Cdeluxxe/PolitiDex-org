#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  sanitizePageManifest,
  pageManifestBlock,
  validateStageDirections,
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

console.log("Compass Phase 2 (Point & Teach) tests:");

// 1. Existing 15 homepage data-compass-target attributes remain intact
test("index.html preserves all 15 existing data-compass-target hooks", () => {
  const html = readRel("index.html");
  const expected = [
    "search-eye",
    "hero-record-card",
    "home-destinations",
    "find-record",
    "issues-stances",
    "evidence-locker",
    "follow-money",
    "bills-library",
    "peoples-mandate",
    "who-represents-me",
    "contact-rep",
    "your-ballot",
    "district-voice",
    "personaldex",
    "say-vs-do",
  ];
  for (const name of expected) {
    assert.ok(
      html.includes('data-compass-target="' + name + '"'),
      "Missing existing index.html target: " + name
    );
  }
});

// 2. All new Phase 2 data-compass-target attributes exist in their files
const targetChecks = [
  ["find.html", "who-reps-me-search"],
  ["word-action.js", "profile-word-vs-action"],
  ["stance-tree.js", "profile-issues-tree"],
  ["compact-wva-v3.js", "profile-evidence"],
  ["person.html", "profile-share"],
  ["index.html", "profile-share"],
  ["bill-detail.js", "bill-timeline"],
  ["bill-detail.js", "bill-votes"],
  ["academy.html", "academy-lessons"],
  ["academy.html", "academy-lesson-first"],
  ["align-page.js", "align-stance-buttons"],
  ["me-desk.js", "me-saved-work"],
];

for (const [file, target] of targetChecks) {
  test(`${file} includes data-compass-target="${target}"`, () => {
    const content = readRel(file);
    assert.ok(
      content.includes('data-compass-target="' + target + '"'),
      `Expected data-compass-target="${target}" in ${file}`
    );
  });
}

// 3. validateStageDirections: point_and_teach valid cases
test("validateStageDirections accepts valid point_and_teach payload", () => {
  const res = validateStageDirections({
    point_and_teach: {
      target: "profile-word-vs-action",
      tip: "Compare what they said against how they actually voted.",
      allowAutoClick: true,
    },
  });
  assert.deepEqual(res, {
    point_and_teach: {
      target: "profile-word-vs-action",
      tip: "Compare what they said against how they actually voted.",
      allowAutoClick: true,
    },
  });
});

test("validateStageDirections accepts #id and .class targets for point_and_teach", () => {
  const r1 = validateStageDirections({
    point_and_teach: { target: "#pdx-map-search-input", tip: "Type your address here." },
  });
  assert.equal(r1.point_and_teach.target, "#pdx-map-search-input");
  assert.equal(r1.point_and_teach.allowAutoClick, false);

  const r2 = validateStageDirections({
    point_and_teach: { target: ".pdxv3-proof", tip: "Open proof sources.", allowAutoClick: 1 },
  });
  assert.equal(r2.point_and_teach.target, ".pdxv3-proof");
  assert.equal(r2.point_and_teach.allowAutoClick, true);
});

test("validateStageDirections caps tip at 220 chars and flattens newlines", () => {
  const longTip = "Line 1\nLine 2 " + "x".repeat(260);
  const res = validateStageDirections({
    point_and_teach: { target: "bill-votes", tip: longTip, allowAutoClick: false },
  });
  assert.equal(res.point_and_teach.tip.length, 220);
  assert.ok(!res.point_and_teach.tip.includes("\n"));
  assert.ok(res.point_and_teach.tip.startsWith("Line 1 Line 2 "));
});

test("validateStageDirections rejects unsafe selectors and viewport anchors in point_and_teach", () => {
  const badTargets = [
    "button[onclick]",
    "div > span",
    "a:nth-child(2)",
    "javascript:alert(1)",
    "<script>alert(1)</script>",
    "target with spaces",
    "top-left",
    "bottom-right",
    "",
    "a".repeat(81),
  ];
  for (const bad of badTargets) {
    const res = validateStageDirections({
      point_and_teach: { target: bad, tip: "Should be rejected", allowAutoClick: true },
    });
    assert.equal(res, null, "Expected unsafe target to be rejected: " + JSON.stringify(bad));
  }
});

// 4. sanitizePageManifest + pageManifestBlock teachable & point_and_teach support
test("sanitizePageManifest preserves teachable flag and pageManifestBlock documents point_and_teach", () => {
  const man = sanitizePageManifest({
    path: "/p/lee",
    title: "Mike Lee",
    viewport: { w: 1280, h: 800 },
    targets: [
      { id: "profile-word-vs-action", label: "Word vs Action", kind: "section", teachable: true, visible: true, rect: { x: 20, y: 120, w: 600, h: 300 } },
      { id: "hero-showcase", label: "Hero", kind: "card", teachable: false, visible: true, rect: { x: 0, y: 0, w: 100, h: 100 } },
    ],
  });
  assert.equal(man.targets[0].teachable, true);
  assert.equal(man.targets[1].teachable, false);
  const block = pageManifestBlock(man);
  assert.ok(block.includes('"point_and_teach"'), "pageManifestBlock should include point_and_teach schema");
  assert.ok(block.includes("teachable"), "pageManifestBlock should mark teachable targets");
});

// 5. compass-overlay.js and compass-overlay.css wiring
test("compass-overlay.js wires point_and_teach, teachable manifest (24 cap), and Do it for me", () => {
  const js = readRel("compass-overlay.js");
  assert.ok(js.includes("function pointAndTeach("), "pointAndTeach function missing");
  assert.ok(js.includes("function clearPointAndTeach("), "clearPointAndTeach function missing");
  assert.ok(js.includes("dirs.point_and_teach"), "executeStageDirections should handle dirs.point_and_teach");
  assert.ok(js.includes("teachable: Boolean(explicitTarget)"), "collectPageManifest should mark teachable targets");
  assert.ok(js.includes("targets.slice(0, 36)"), "collectPageManifest should allow up to 36 targets (raised Dec 31 so lens toggles and tier tabs fit)");
  assert.ok(js.includes("Do it for me"), "Do it for me button missing");
  assert.ok(js.includes("Dismiss"), "Dismiss button missing");
  assert.ok(js.includes("{ once: true }"), "One-time target click listener missing");
  assert.ok(js.includes("pointAndTeach: pointAndTeach"), "pointAndTeach export missing");
});

test("compass-overlay.css defines point_and_teach tooltip styles", () => {
  const css = readRel("compass-overlay.css");
  assert.ok(css.includes(".pdx-co-teach-tip"), ".pdx-co-teach-tip style missing");
  assert.ok(css.includes(".pdx-co-teach-auto"), ".pdx-co-teach-auto style missing");
  assert.ok(css.includes(".pdx-co-teach-dismiss"), ".pdx-co-teach-dismiss style missing");
});

console.log(`\nCompass Phase 2: ${passed} passed`);
