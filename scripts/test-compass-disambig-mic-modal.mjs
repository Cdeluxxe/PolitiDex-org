#!/usr/bin/env node
// Compass phone smoke test on Deploy Preview #1966:
//   1. "epstein transparency" asks which bill (H.R. 4405 or H.R. 185) with links.
//   2. "the first one" / "the second one" / "4405" / "185" opens the chosen bill.
//   3. Markdown links to /b/ bill routes (. and %20) render as clickable links.
//   4. One tap on an unmuted mic mutes it.
//   5. Full-screen modal: solid header, page scroll lock, compact top, roomy input, chat border.
//
//   node scripts/test-compass-disambig-mic-modal.mjs
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  resolveCompassEntityNavigation,
  resolveCompassBillChoiceFollowup,
} from "../netlify/lib/compass-entity-resolver.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0, failed = 0;
const check = (label, ok, detail = "") => {
  if (ok) { passed++; console.log("  ✓ " + label); }
  else { failed++; console.error("  ✗ " + label + (detail ? " — " + detail : "")); }
};
const A = "/b/119/H.R.%204405";
const B = "/b/119/H.R.%20185";
const routeOf = (t) => resolveCompassEntityNavigation(t);

console.log("1 · Epstein transparency asks which bill");
let choice = null;
for (const q of ["epstein transparency", "the epstein transparency", "Epstein Transparency", "show me the epstein transparency", "take me to epstein transparency", "open the epstein transparency bill", "epstein transparency please"]) {
  const r = routeOf(q);
  check(JSON.stringify(q) + " asks which bill", !!r && r.entity_jump && r.entity_jump.status === "ambiguous" && r.entity_jump.kind === "bill", r ? r.reply : "null");
  if (r && !choice) choice = r;
  if (r) {
    check(JSON.stringify(q) + " names H.R. 4405 and H.R. 185", r.reply.includes("H.R. 4405") && r.reply.includes("H.R. 185"));
    check(JSON.stringify(q) + " links both bills", r.reply.includes("](" + A + ")") && r.reply.includes("](" + B + ")"));
    check(JSON.stringify(q) + " does not navigate yet", !r.stage_directions);
    check(JSON.stringify(q) + " offers only the two flagship bills", (r.entity_jump.matches || []).join("|") === A + "|" + B, JSON.stringify(r.entity_jump.matches));
  }
}
check("question mentions first and second", !!choice && /first one/.test(choice.reply) && /second one/.test(choice.reply));
check("\"epstein files\" still opens H.R. 4405", routeOf("epstein files")?.stage_directions?.navigate?.route === A);
check("\"epstein files transparency act\" still opens H.R. 4405", routeOf("show me the epstein files transparency act")?.stage_directions?.navigate?.route === A);
check("\"epstein files transparency act ii\" still opens H.R. 185", routeOf("show me the epstein files transparency act ii")?.stage_directions?.navigate?.route === B);
check("\"farm bill\" still opens H.R. 11270", routeOf("farm bill")?.stage_directions?.navigate?.route === "/b/119/H.R.%2011270");
check("\"what is the epstein transparency\" stays a question", routeOf("what is the epstein transparency") === null);

console.log("\n2 · Voice follow-up picks a bill");
const hist = [{ role: "user", content: "epstein transparency" }, { role: "assistant", content: choice ? choice.reply : "" }];
for (const [q, want] of [["the first one", A], ["first", A], ["the first", A], ["one", A], ["4405", A], ["H.R. 4405", A], ["the second one", B], ["second", B], ["two", B], ["185", B], ["H.R. 185", B], ["go with the second one", B]]) {
  const r = resolveCompassBillChoiceFollowup(q, hist);
  check(JSON.stringify(q) + " → " + want, r?.stage_directions?.navigate?.route === want, r ? r.reply : "null");
}
check("\"neither\" cancels without navigating", resolveCompassBillChoiceFollowup("neither", hist)?.stage_directions == null && /won't open/.test(resolveCompassBillChoiceFollowup("neither", hist)?.reply || ""));
check("\"farm bill\" after the question is not treated as a choice", resolveCompassBillChoiceFollowup("farm bill", hist) === null);
check("\"the first one\" with no prior choice is ignored", resolveCompassBillChoiceFollowup("the first one", [{ role: "assistant", content: "Opening H.R. 1." }]) === null);
check("follow-up ignored when a newer reply replaced the choice", resolveCompassBillChoiceFollowup("the first one", [...hist, { role: "user", content: "farm bill" }, { role: "assistant", content: "Opening H.R. 11270." }]) === null);
const core = R("netlify/lib/stance-guide-agent-core.mjs");
// Four history hand-offs: two for typed messages and two for spoken ones, and a
// turn is only one of those. In each turn, the direct-answer path first reads
// the history to step aside when the message answers a pending bill choice.
// If it does not answer, the existing entity-jump path reads the history and
// performs that choice. These are read-only checks: the resolver neither stores
// nor changes history, and a direct answer returns before the entity jump runs.
const historyHandOffs = [
  'directAnswerTurn(effectiveTypedMessage, null, budgetEval, deps, body?.history)',
  'resolveEntityJumpTurn(effectiveTypedMessage, null, budgetEval, deps, body?.history)',
  'directAnswerTurn(effectiveVoiceMessage, transcript, budgetEval, deps, body?.history)',
  'resolveEntityJumpTurn(effectiveVoiceMessage, transcript, budgetEval, deps, body?.history)',
];
check("agent core checks bill-choice follow-ups with chat history", core.includes("resolveCompassBillChoiceFollowup(text, history")
  && (core.match(/deps, body\?\.history\)/g) || []).length === 4
  && historyHandOffs.every((call) => core.split(call).length === 2)
  && /const effectiveTypedMessage = [^;]*\? resolveFollowupPronouns\(body\.message, activeManifest, body\?\.history\)\s*: body\?\.message;/.test(core));

console.log("\n3 · Clickable /b/ links in chat");
const overlay = R("compass-overlay.js");
const mdBlock = overlay.slice(overlay.indexOf("function appendPlainLinkedText"), overlay.indexOf("function appendBareLinkedText"));
check("markdown link check accepts canonical bill routes", mdBlock.includes("canonicalCompassBillFileRoute(href)"));
check("bill links get the bill-link class", mdBlock.includes("pdx-co-bill-link"));

console.log("\n4 · Mic mute on one tap, including buffered speech");
const micFn = overlay.slice(overlay.indexOf("function toggleMicMuted()"), overlay.indexOf("function ensureGlimpse"));
check("buffered speech is submitted before the mic is muted", micFn.includes("voiceTurnBuf.hasPending()") && micFn.includes("flushNow") && micFn.indexOf("flushNow") < micFn.indexOf("setMicMuted(true)", micFn.indexOf("if (!micMuted() && voiceLoop)")));
check("flush happens before the listening loop is stopped", micFn.indexOf("flushNow") < micFn.indexOf("stopVoiceLoop"));
check("an unmuted listening mic still mutes in that same tap", /if \(!micMuted\(\) && voiceLoop\) \{[\s\S]*?setMicMuted\(true\);/.test(micFn));
check("with no buffered speech the tap still mutes", micFn.includes("setMicMuted(true)"));
check("open chat shows an idle microphone as muted and the next tap starts listening", overlay.includes("var cmm = micMuted() || (!voiceLoop && !recorderActive());") && micFn.includes("if (micMuted() || !voiceLoop)") && !micFn.includes("if (!micMuted() && !voiceLoop && ui && ui.chat"));

console.log("\n5 · Full-screen modal layout");
const css = R("compass-overlay.css");
const tail = css.slice(css.indexOf("Compass full-screen modal: solid header"));
check("header has a solid background", /pdx-co-card-head \{[^}]*background: #0B1628;/.test(tail));
check("header sits above the chat log", /pdx-co-card-head \{[^}]*z-index: 5;/.test(tail));
check("header stays on one row", /pdx-co-card-head \{[^}]*flex-wrap: nowrap;/.test(tail));
check("chat log has a visible border", /pdx-co-log \{[^}]*border: 1\.5px solid/.test(tail));
check("chat log contains overscroll", /pdx-co-log \{[^}]*overscroll-behavior: contain;/.test(tail));
check("input gets more room", /pdx-co-input \{[^}]*min-height: 4\.6rem;/.test(tail));
check("page scroll lock styles exist", css.includes("body.pdx-co-modal-scroll-lock"));
check("overlay locks page scroll while the chat is open", overlay.includes("function syncPageScrollLock") && overlay.includes("syncPageScrollLock();"));

console.log("\n6 · Post-dismissal question bubble");
check("follow-up close button is pinned out of normal flow", /\.pdx-co-followup-x \{[^}]*position: absolute !important;/.test(css));
check("follow-up close button tap target is at least 40px", /\.pdx-co-followup-x \{[^}]*min-height: 40px !important;/.test(css) && /\.pdx-co-followup-x \{[^}]*width: 40px;/.test(css));


console.log("\n7 · Let's see Thomas Massie's page");
for (const q of ["Let's see Thomas Massie's page", "Let’s see Thomas Massie’s page", "Take me to Thomas Massie's page", "Let's see Donald Trump's page"]) {
  const r = routeOf(q);
  const want = /trump/i.test(q) ? "/p/trump" : "/p/massie";
  check(JSON.stringify(q) + " opens " + want, r?.stage_directions?.navigate?.route === want, r ? r.reply : "null");
}

console.log("\n8 · Stop voice submits buffered speech and mutes");
const stopFn = overlay.slice(overlay.indexOf("function stopVoiceAndMute()"), overlay.indexOf("function toggleMicMuted()"));
check("Stop voice button calls stopVoiceAndMute", overlay.includes("act === 'voice-stop') stopVoiceAndMute();"));
check("Stop voice submits buffered speech before muting", stopFn.includes("flushNow") && stopFn.indexOf("flushNow") < stopFn.indexOf("setMicMuted(true)"));
check("Stop voice mutes the mic", stopFn.includes("setMicMuted(true)"));

console.log("\n9 · Full overlay closes after navigation");
check("navigation without a page-nav hint still collapses the overlay", overlay.includes("Routes such as /me are real navigations") && overlay.includes("collapseCompassPanelForPageNav();"));

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
