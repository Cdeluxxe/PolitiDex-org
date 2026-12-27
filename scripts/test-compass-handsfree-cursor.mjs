#!/usr/bin/env node
// Compass Site-Wide Hands-Free Cursor & Action Engine (Phase 1) tests.
// 1. Intent parsing: tour controls, Education Hub controls, politician section
//    and stance deep-links, on-page "click <label>".
// 2. Cross-page handoff serialization / expiry / path matching.
// 3. Safe on-page click filtering and label matching.
// 4. AI cursor_action schema + allowlist (pure + agent core validation).
// 5. Overlay wiring: mirror parity, glide-and-click runner, resume on load,
//    voice/text hooks, stage-direction cursor_action.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as hf from "../netlify/lib/compass-handsfree-cursor.mjs";
import { validateStageDirections } from "../netlify/lib/stance-guide-agent-core.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log("  ✓ " + name); }
  catch (err) { failed++; console.error("  ✗ " + name); console.error("    " + (err && err.stack ? err.stack : err)); process.exitCode = 1; }
}
const P = (t, c) => hf.parseHandsFreeCursorCommand(t, c || {});

console.log("Compass hands-free cursor tests:");

// ── 1. Intent parsing ─────────────────────────────────────────────────────
test("tour controls parse only while a walkthrough is running", () => {
  const on = { walkthroughActive: true };
  for (const s of ["next", "Next step", "next step please", "continue"]) assert.deepEqual(P(s, on), { kind: "tour", op: "next" }, s);
  for (const s of ["back", "previous", "previous step", "go back"]) assert.deepEqual(P(s, on), { kind: "tour", op: "back" }, s);
  assert.equal(P("next"), null);
  assert.equal(P("back"), null);
  assert.deepEqual(P("stop tour"), { kind: "tour", op: "stop" });
  assert.deepEqual(P("end the walkthrough"), { kind: "tour", op: "stop" });
});

test("Education Hub controls parse", () => {
  assert.deepEqual(P("expand all"), { kind: "academy", op: "expand_all" });
  assert.deepEqual(P("Expand all lessons"), { kind: "academy", op: "expand_all" });
  assert.deepEqual(P("collapse all"), { kind: "academy", op: "collapse_all" });
  assert.deepEqual(P("open that lesson", { onAcademy: true }), { kind: "academy", op: "open_lesson" });
  assert.deepEqual(P("click that", { onAcademy: true }), { kind: "academy", op: "open_lesson" });
  assert.deepEqual(P("jump to Track I"), { kind: "academy", op: "track", track: "foundations" });
  assert.deepEqual(P("jump to Track II"), { kind: "academy", op: "track", track: "documents" });
  assert.deepEqual(P("go to track 3"), { kind: "academy", op: "track", track: "money" });
  assert.deepEqual(P("jump to track four"), { kind: "academy", op: "track", track: "rights" });
});

test("politician section deep-links parse", () => {
  assert.deepEqual(P("take me to Word vs Action on Thomas Massie"), { kind: "person_section", person: "thomas massie", section: "word-vs-action" });
  assert.deepEqual(P("Take me to Rand Paul's Word vs Action"), { kind: "person_section", person: "rand paul", section: "word-vs-action" });
  assert.deepEqual(P("show me Trump's executive actions"), { kind: "person_section", person: "trump", section: "executive-actions" });
  assert.deepEqual(P("show me Bernie Sanders' voting record"), { kind: "person_section", person: "bernie sanders", section: "voting-record" });
  assert.deepEqual(P("open Bernie Sanders' stances"), { kind: "person_section", person: "bernie sanders", section: "stances" });
  assert.deepEqual(P("show me the voting record", { onProfile: true }), { kind: "person_section", person: "__current__", section: "voting-record" });
});

test("politician stance-on-topic deep-links parse", () => {
  assert.deepEqual(P("open Thomas Massie's stance on gun rights"), { kind: "person_stance", person: "thomas massie", topic: "gun rights" });
  assert.deepEqual(P("take me to Rand Paul on guns"), { kind: "person_stance", person: "rand paul", topic: "guns" });
});

test("on-page label clicks parse, and ordinary questions do not", () => {
  assert.deepEqual(P("click Expand All Lessons"), { kind: "click_label", label: "expand all lessons" });
  assert.deepEqual(P("tap the Voting Record button"), { kind: "click_label", label: "voting record" });
  assert.equal(P("what is healthcare"), null);
  assert.equal(P("why do politicians flip flop"), null);
  assert.equal(P(""), null);
});

// ── 2. Handoff serialization ──────────────────────────────────────────────
test("cross-page handoff round-trips and normalizes the path", () => {
  const now = 1_800_000_000_000;
  const raw = hf.serializeHandsFreeCursorHandoff({ action: "glide_click", path: "/p/massie", section: "word-vs-action" }, now);
  assert.ok(raw);
  const back = hf.deserializeHandsFreeCursorHandoff(raw, "/p/massie", now + 1000);
  assert.equal(back.section, "word-vs-action");
  assert.equal(back.path, "/p/massie");
  assert.equal(back.click, true);
  const acad = hf.serializeHandsFreeCursorHandoff({ path: "/academy.html", academy: "track", track: "money" }, now);
  assert.equal(hf.deserializeHandsFreeCursorHandoff(acad, "/academy", now).track, "money");
});

test("handoff is refused for another page, after expiry, or when tampered", () => {
  const now = 1_800_000_000_000;
  const raw = hf.serializeHandsFreeCursorHandoff({ path: "/p/massie", section: "stances" }, now);
  assert.equal(hf.deserializeHandsFreeCursorHandoff(raw, "/p/lee", now), null);
  assert.equal(hf.deserializeHandsFreeCursorHandoff(raw, "/p/massie", now + hf.HANDSFREE_CURSOR_HANDOFF_TTL_MS + 1), null);
  assert.equal(hf.deserializeHandsFreeCursorHandoff("not json", "/p/massie", now), null);
  assert.equal(hf.deserializeHandsFreeCursorHandoff(JSON.stringify({ v: 1, at: now, path: "/p/massie", selector: "body *" }), "/p/massie", now), null);
  assert.equal(hf.serializeHandsFreeCursorHandoff({ section: "stances" }, now), "", "handoff needs a destination path");
  assert.equal(hf.serializeHandsFreeCursorHandoff({ path: "//evil.com/p/x", section: "stances" }, now), "");
});

// ── 3. Safe click filtering ───────────────────────────────────────────────
const base = { tag: "BUTTON", type: "button", text: "Expand All Lessons", hidden: false };
test("safe visible buttons, summaries, tabs and same-site links are clickable", () => {
  assert.equal(hf.isSafeHandsFreeClickDescriptor(base), true);
  assert.equal(hf.isSafeHandsFreeClickDescriptor({ ...base, tag: "SUMMARY", type: "" }), true);
  assert.equal(hf.isSafeHandsFreeClickDescriptor({ ...base, tag: "DIV", role: "tab", text: "Stances" }), true);
  assert.equal(hf.isSafeHandsFreeClickDescriptor({ ...base, tag: "A", type: "", href: "/library", origin: "https://politidex.fyi", pageOrigin: "https://politidex.fyi" }), true);
  assert.equal(hf.isSafeHandsFreeClickDescriptor({ ...base, tag: "A", type: "", href: "#stances" }), true);
});

test("destructive, submit, external, new-tab, hidden and Compass-owned controls are refused", () => {
  assert.equal(hf.isSafeHandsFreeClickDescriptor({ ...base, text: "Delete account" }), false);
  assert.equal(hf.isSafeHandsFreeClickDescriptor({ ...base, text: "Save my stances" }), false);
  assert.equal(hf.isSafeHandsFreeClickDescriptor({ ...base, ariaLabel: "Sign out" }), false);
  assert.equal(hf.isSafeHandsFreeClickDescriptor({ ...base, type: "submit" }), false);
  assert.equal(hf.isSafeHandsFreeClickDescriptor({ ...base, inForm: true, type: "" }), false);
  assert.equal(hf.isSafeHandsFreeClickDescriptor({ ...base, tag: "A", href: "https://x.com/foo", origin: "https://x.com", pageOrigin: "https://politidex.fyi" }), false);
  assert.equal(hf.isSafeHandsFreeClickDescriptor({ ...base, tag: "A", href: "/x", target: "_blank" }), false);
  assert.equal(hf.isSafeHandsFreeClickDescriptor({ ...base, tag: "A", href: "javascript:alert(1)" }), false);
  assert.equal(hf.isSafeHandsFreeClickDescriptor({ ...base, tag: "A", href: "/file.pdf", download: true }), false);
  assert.equal(hf.isSafeHandsFreeClickDescriptor({ ...base, hidden: true }), false);
  assert.equal(hf.isSafeHandsFreeClickDescriptor({ ...base, disabled: true }), false);
  assert.equal(hf.isSafeHandsFreeClickDescriptor({ ...base, inCompass: true }), false);
  assert.equal(hf.isSafeHandsFreeClickDescriptor(null), false);
});

test("label matching prefers exact, then prefix, then whole-word containment", () => {
  assert.equal(hf.handsFreeLabelMatchScore("▾ Expand All Lessons", "expand all lessons"), 3);
  assert.equal(hf.handsFreeLabelMatchScore("Voting Record details", "voting record"), 2);
  assert.equal(hf.handsFreeLabelMatchScore("Open the Voting Record now", "voting record"), 1);
  assert.equal(hf.handsFreeLabelMatchScore("Stances", "money"), 0);
});

// ── 4. AI cursor_action ───────────────────────────────────────────────────
test("cursor_action allowlist accepts structured glide_click specs", () => {
  assert.deepEqual(hf.validateCursorAction({ type: "glide_click", path: "/p/massie", section: "word-vs-action" }),
    { action: "glide_click", path: "/p/massie", section: "word-vs-action", click: true, type: "glide_click" });
  assert.equal(hf.validateCursorAction({ path: "/academy", academy: "track", track: "rights" }).track, "rights");
  assert.equal(hf.validateCursorAction({ selector: '[data-compass-target="profile-word-vs-action"]' }).selector, '[data-compass-target="profile-word-vs-action"]');
  assert.equal(hf.validateCursorAction({ label: "Expand All Lessons", click: false }).click, false);
});

test("cursor_action allowlist rejects unsafe or unknown shapes", () => {
  assert.equal(hf.validateCursorAction({ type: "submit", label: "x" }), null);
  assert.equal(hf.validateCursorAction({ type: "glide_click" }), null, "needs a target");
  assert.equal(hf.validateCursorAction({ selector: "body script" }), null);
  assert.equal(hf.validateCursorAction({ selector: "[onclick]" }), null);
  assert.equal(hf.validateCursorAction({ path: "https://evil.example/", label: "x" }), null);
  assert.equal(hf.validateCursorAction({ path: "//evil.example/", label: "x" }), null);
  assert.equal(hf.validateCursorAction({ section: "delete-account" }), null);
  assert.equal(hf.validateCursorAction({ label: "x", onclick: "alert(1)" }), null);
  assert.equal(hf.validateCursorAction({ academy: "track" }), null, "track op needs a track");
  assert.equal(hf.validateCursorAction({ label: "javascript:alert(1)" }), null);
  assert.equal(hf.validateCursorAction([{ label: "x" }]), null);
});

test("agent core validates stage_directions.cursor_action and verifies paths", () => {
  const ok = validateStageDirections({ cursor_action: { type: "glide_click", path: "/p/massie", section: "word-vs-action" } });
  assert.ok(ok && ok.cursor_action, "valid cursor_action kept");
  assert.equal(ok.cursor_action.section, "word-vs-action");
  assert.equal(ok.cursor_action.path, "/p/massie");
  const acad = validateStageDirections({ cursor_action: { type: "glide_click", path: "/academy", academy: "expand_all" } });
  assert.equal(acad.cursor_action.academy, "expand_all");
  const bad = validateStageDirections({ cursor_action: { type: "glide_click", path: "https://evil.example", label: "Go" } });
  assert.ok(!bad || !bad.cursor_action, "off-site path dropped");
  const unknown = validateStageDirections({ cursor_action: { type: "glide_click", path: "/p/not_a_real_person_zzz", section: "stances" } });
  assert.ok(!unknown || !unknown.cursor_action, "unknown politician path dropped");
  const sel = validateStageDirections({ cursor_action: { selector: "div > *" } });
  assert.ok(!sel || !sel.cursor_action, "arbitrary selector dropped");
});

test("agent core prompt documents cursor_action", () => {
  const core = read("netlify/lib/stance-guide-agent-core.mjs");
  assert.ok(core.includes("HANDS-FREE CURSOR ACTIONS"));
  assert.ok(core.includes('"cursor_action"'));
  assert.ok(core.includes("parsed.cursor_action"), "top-level cursor_action accepted");
});

// ── 5. Overlay wiring ─────────────────────────────────────────────────────
const overlay = read("compass-overlay.js");
test("overlay mirror of the shared pure logic is identical", () => {
  const blk = (s) => { const L = s.split("\n"); const b = L.findIndex((l) => l.trim() === "// HANDSFREE-CURSOR-PURE-BEGIN"); const e = L.findIndex((l) => l.trim() === "// HANDSFREE-CURSOR-PURE-END"); return L.slice(b, e + 1).join("\n"); };
  assert.ok(overlay.includes("// HANDSFREE-CURSOR-PURE-BEGIN"));
  assert.equal(blk(overlay), blk(read("netlify/lib/compass-handsfree-cursor.mjs")));
});

test("overlay has the glide-and-click runner built on dockBeside / aimNeedleAt", () => {
  const i = overlay.indexOf("function glideAndClickTarget(");
  assert.ok(i > 0);
  const body = overlay.slice(i, i + 4000);
  for (const needle of ["scrollIntoView", "dockBeside(el)", "aimNeedleAt(el)", "handsFreeSpotlight(el)", "handsFreePulse(el)", "handsFreeActivate(el, spec)"]) assert.ok(body.includes(needle), needle);
  assert.ok(read("compass-overlay.css").includes(".pdx-co-cursor-click"));
});

test("cross-page handoff is stored in sessionStorage and resumed on page load", () => {
  assert.ok(overlay.includes("ss().setItem(HANDSFREE_CURSOR_HANDOFF_KEY, packed)"));
  assert.ok(overlay.includes("setTimeout(resumeHandsFreeCursor, 650);"));
  assert.ok(overlay.includes("function resumeHandsFreeCursor("));
});

test("voice and text entry points route hands-free commands first", () => {
  const st = overlay.indexOf("function sendText(text)");
  const sv = overlay.indexOf("function sendVoiceTranscript(text)");
  assert.ok(overlay.slice(st, st + 400).includes("tryHandsFreeCursorCommand(text, false)"));
  assert.ok(overlay.slice(sv, sv + 500).includes("tryHandsFreeCursorCommand(text, true)"));
  assert.ok(overlay.includes("if (dirs.cursor_action && executeCursorAction(dirs.cursor_action)) return true;"));
});

test("protected files are not part of this feature", () => {
  for (const f of ["sw.js", "sitemap.xml"]) assert.ok(fs.existsSync(path.join(ROOT, f)));
});

console.log("\n" + passed + " passed, " + failed + " failed");
