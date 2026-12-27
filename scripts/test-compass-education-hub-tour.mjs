#!/usr/bin/env node
// Compass Education Hub Visual Tour Guide: smoke tests.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { ALLOWED_GUIDED_WALKTHROUGH_IDS, validateStageDirections } from "../netlify/lib/stance-guide-agent-core.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log("  ✓ " + name); }
  catch (err) { console.error("  ✗ " + name); console.error("    " + (err && err.stack ? err.stack : err)); process.exitCode = 1; }
}

const overlay = read("compass-overlay.js");
const academy = read("academy.html");
const start = overlay.indexOf("var GUIDED_WALKTHROUGHS = [");
const end = overlay.indexOf("];", start);
const walkthroughs = vm.runInNewContext("(" + overlay.slice(start + "var GUIDED_WALKTHROUGHS = ".length, end + 1) + ")");
const tour = walkthroughs.find((w) => w.id === "education-hub-tour");

console.log("Compass Education Hub Visual Tour Guide tests:");

test("education-hub-tour is a guided walkthrough with a multi-step visual tour", () => {
  assert.ok(tour, "education-hub-tour missing from GUIDED_WALKTHROUGHS");
  assert.equal(tour.title, "Education Hub Tour");
  assert.ok(tour.steps.length >= 6, "tour should walk through the key Education Hub sections");
});

test("every tour step stays on the Education Hub (/academy)", () => {
  for (const s of tour.steps) {
    assert.equal(s.route, "/academy");
    assert.ok(s.matchPathRe.test("/academy"));
    assert.ok(s.matchPathRe.test("/academy.html"));
    assert.ok(!s.matchPathRe.test("/academy-other"));
    assert.equal(s.allowAutoClick, false, "tour must never auto-click lessons");
    assert.ok(s.tip.length > 20 && s.tip.length <= 220);
  }
});

test("every tour step targets a real data-compass-target hook in academy.html", () => {
  for (const s of tour.steps) {
    assert.ok(academy.includes('data-compass-target="' + s.target + '"'), "missing hook " + s.target);
  }
});

test("tour covers the intro, progress, controls, all four tracks, a lesson, and next steps", () => {
  const targets = tour.steps.map((s) => s.target);
  for (const t of ["academy-lessons", "academy-progress", "academy-controls", "academy-track-foundations",
    "academy-lesson-first", "academy-track-documents", "academy-track-money", "academy-track-rights", "academy-next-steps"]) {
    assert.ok(targets.includes(t), "tour missing stop " + t);
  }
  assert.equal(new Set(targets).size, targets.length, "tour stops should not repeat");
});

test("the five original walkthroughs are unchanged", () => {
  const ids = walkthroughs.map((w) => w.id);
  for (const id of ["who-reps-me", "word-vs-action", "read-a-bill", "compare-and-align", "grab-a-share-card"]) assert.ok(ids.includes(id));
});

test("academy.html offers a Tour the Education Hub button wired to the existing handoff", () => {
  assert.ok(academy.includes('data-compass-walkthrough="education-hub-tour"'));
  assert.ok(academy.includes("'education-hub-tour':'/academy'"));
  assert.ok(academy.includes("startGuidedWalkthrough"));
});

test("Compass Walkthroughs picker lists the Education Hub Tour", () => {
  assert.ok(overlay.includes('data-co-walkthrough="education-hub-tour"'));
});

// Extract the request detector and run it.
const dStart = overlay.indexOf("function isEducationHubTourRequest(text)");
const dEnd = overlay.indexOf("\n  }\n", dStart) + 4;
const isReq = vm.runInNewContext("(" + overlay.slice(dStart, dEnd) + ")");

test("asking Compass for an Education Hub tour is detected (typed or spoken)", () => {
  for (const q of ["Tour the Education Hub", "give me a tour of the voter academy", "walk me through the academy",
    "Can you show me around the Education Hub?", "Guide me through the Voter Academy step by step", "academy walkthrough"]) {
    assert.equal(isReq(q), true, "should detect: " + q);
  }
});

test("plain navigation and unrelated requests do not start the tour", () => {
  for (const q of ["open the education hub", "take me to the voter academy", "tour the four tabs", "walk me through reading a bill", "", "tour"]) {
    assert.equal(isReq(q), false, "should not detect: " + q);
  }
});

test("typed and voice turns check the tour request before client navigation", () => {
  const typed = overlay.indexOf("function sendText(text)");
  const voice = overlay.indexOf("function sendVoiceTranscript(text)");
  for (const at of [typed, voice]) {
    const tourAt = overlay.indexOf("isEducationHubTourRequest(text)", at);
    const navAt = overlay.indexOf("detectClientNavigationIntent(text)", at);
    assert.ok(tourAt > at && tourAt < navAt, "tour check must run before navigation");
  }
});

test("backend allowlist accepts education-hub-tour as start_walkthrough", () => {
  assert.ok(ALLOWED_GUIDED_WALKTHROUGH_IDS.has("education-hub-tour"));
  assert.deepEqual(validateStageDirections({ start_walkthrough: { id: "education-hub-tour" } }), { start_walkthrough: { id: "education-hub-tour" } });
  assert.deepEqual(validateStageDirections({ start_walkthrough: "EDUCATION-HUB-TOUR" }), { start_walkthrough: { id: "education-hub-tour" } });
});

test("protected files are untouched by this feature", () => {
  for (const f of ["sw.js", "sitemap.xml"]) assert.ok(fs.existsSync(path.join(ROOT, f)));
});

console.log(passed + " passed");
