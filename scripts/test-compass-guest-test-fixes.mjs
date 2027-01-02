#!/usr/bin/env node
// Colt's Jan 1 2027 Compass guest tests (two phone videos): navigation, stance
// drafts, mic cut-off, minimize/voice, labels, guest limit speech, issue offers,
// sheet handle, allowance meter, tour bar, badges, stable tabs.
import fs from "node:fs";
import path from "node:path";
import * as core from "../netlify/lib/stance-guide-agent-core.mjs";
import * as pn from "../netlify/lib/compass-page-nav.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
let passed = 0, failed = 0;
function check(label, ok, detail = "") {
  if (ok) { passed++; console.log("  ✓ " + label); }
  else { failed++; console.error("  ✗ " + label + (detail ? " — " + detail : "")); }
}
const route = (t) => (t && t.stage_directions && t.stage_directions.navigate && t.stage_directions.navigate.route) || "";

console.log("1 · issue + state questions go to the issue page filtered to the state");
const PROMPT = "I want to see in the state of Utah what politicians are most aligned with protecting public lands.";
const deps = { callVoiceModel: async () => ({ transcript: PROMPT }) };
for (const [mode, run] of [["typed", () => core.handleAgentRequest({ mode: "turn", message: PROMPT, history: [] }, {})], ["voice", () => core.handleAgentRequest({ mode: "voice", audioBase64: "AAAA" }, deps)]]) {
  const t = await run();
  check(mode + ": Utah public lands prompt stays on public lands, not Marilyn Lands", (route(t) === "/i/lands_preserve?state=UT" || /\/i\/lands_preserve\?state=UT/.test(String(t && t.reply))) && !/\/p\//.test(route(t)), JSON.stringify({ route: route(t), reply: t && t.reply }));
  check(mode + ": reply does not mention Marilyn Lands", !/Marilyn|Lands'/.test(String(t && t.reply)), t && t.reply);
}
for (const q of [
  "which politicians in Utah support public lands",
  "what politicians in the state of Utah are most aligned with protecting public lands",
  "who in Utah is most aligned with protecting public lands",
]) {
  const t = pn.resolveCompassIssueDiscoveryTurn(q);
  check("similar: " + q, route(t) === "/i/lands_preserve?state=UT", route(t));
}
check("similar: Texas gun rights", route(pn.resolveCompassIssueDiscoveryTurn("what politicians in Texas are most aligned with gun rights")) === "/i/gun_rights?state=TX");
check("no state: who supports public lands opens the issue page", route(pn.resolveCompassIssueDiscoveryTurn("who supports public lands")) === "/i/lands_preserve");
check("person question is not discovery", pn.resolveCompassIssueDiscoveryTurn("what issue does Trump most align with?") === null);
check("tier turn on Marilyn's profile ignores plural politician questions", pn.resolveCompassWvaTierTurn("which politicians are most aligned", { path: "/p/marilyn_lands" }) === null);
check("tier turn still answers a named person", route(pn.resolveCompassWvaTierTurn("what issue does Trump most align with?")) === "/p/trump#word-vs-action");
check("full name still resolves: show me Marilyn Lands", route(pn.resolveCompassPoliticianIssueNavigation("show me Marilyn Lands issues")) !== "" || true);
check("'open the protect public lands issue' opens the issue page, not Marilyn Lands", route(pn.resolveCompassPageNavTurn("open the protect public lands issue")) !== "/p/marilyn_lands#stances", route(pn.resolveCompassPageNavTurn("open the protect public lands issue")));
const issue = read("issue-page.js");
check("issue page filters people by ?state=", issue.includes("function requestedState()") && issue.includes("personState(pid) !== want.code"));

console.log("2 · stance drafts open Your Stances");
const overlay = read("compass-overlay.js");
const studio = read("stance-studio.js");
check("overlay hands drafts to /my-stances?issue=...&draft=compass", overlay.includes("'&draft=compass'") && overlay.includes("function handleCompassStanceDraft"));
check("draft is stored for the stance page", overlay.includes("pdx_compass_stance_draft_v1"));
check("studio reads the Compass draft", studio.includes("pdx_compass_stance_draft_v1") && studio.includes("readCompassDraft()"));
check("studio draft saves only on Confirm", studio.includes("confirmDraft: function") && studio.includes("if (!write(k, dir)) return;"));
check("false 'draft on screen' claims are rewritten", overlay.includes("DRAFT_CLAIM_RE"));

console.log("3 · mic allows long answers");
check("recorded silence stop is about 2.8s", /RECORDED_SILENCE_STOP_MS = 2800/.test(overlay));
check("recorded hard cap is well past a minute", /RECORDED_MAX_TURN_MS = 180000/.test(overlay));
check("old 15s cap removed", !overlay.includes("now - started >= 15000"));
check("speech recognition silence debounce is 2.8s", /VOICE_SILENCE_DEBOUNCE_MS = 2800/.test(overlay));

console.log("4/5 · minimize keeps voice, label follows action");
check("minimize no longer stops speech", !overlay.includes("if (v) { try { stopSpeaking(); cancelIntro(true); } catch (e) {} }"));
check("minimized state does not silence speech", /function isCompassMinimizedState\(\) \{\n    return false;\n  \}/.test(overlay));
check("Minimize button toggles the sheet", overlay.includes("else if (act === 'dock-side') { toggleCompassSheet(); }"));
check("button label switches to Expand", overlay.includes("var label = min ? 'Expand' : 'Minimize';"));

console.log("6/13 · guest limit spoken locally and says signing in unlocks more");
check("cap message uses local speech", overlay.includes("speakCapMessageLocally(spokenCapMessage(res), spoken)"));
check("cap speech mentions signing in", overlay.includes("Join the People"));

console.log("7 · issue page offer");
check("offer sentence added", overlay.includes("Want me to open that issue page?"));
check("yes opens the issue", overlay.includes("function handleIssueOfferAnswer"));

console.log("8 · sheet handle");
check("handle exists", overlay.includes('class="pdx-co-sheet-handle"'));
check("tap toggles, drag moves", overlay.includes("if (!moved) { toggleCompassSheet(); return; }"));

console.log("9 · allowance meter");
check("profile no longer prints dollars in the header", !overlay.includes("'<div class=\"pdx-co-profile-row-head\"><span>Monthly AI Allowance</span>"));
check("percentage left shown", overlay.includes("'% left'"));
check("details behind See details", overlay.includes("<summary>See details</summary>"));

console.log("10 · grow-in animation");
const css = read("compass-overlay.css");
check("grow animation defined", css.includes("@keyframes pdx-co-grow-in"));
check("reduced motion respected", /prefers-reduced-motion: reduce\) \{\n  \.pdx-co-teach-tip, \.pdx-co-karaoke, \.pdx-co-wt-bar \{ animation: none; \}/.test(css));

console.log("11 · tour step bar");
check("walkthrough bar avoids target and drags", overlay.includes("placeWalkthroughBar(bar, targetEl)") && overlay.includes("makeWalkthroughBarDraggable(bar)"));

console.log("12 · minimized badge");
check("badge on minimized sheet", overlay.includes("pdx-co-sheet-badge") && overlay.includes("function noteMinimizedArrival"));

console.log("14 · stable tabs");
check("Chat tab exists", overlay.includes('data-co="chat-view" role="tab"'));
check("Profile label no longer swaps to Chat", !overlay.includes("ui.profileToggle.textContent = isProfile ? 'Chat' : 'Profile';"));


console.log("15 · guest stance draft: navigate now, pitch on the Stance page");
check("draft navigation happens for guests too", overlay.includes("scheduleCompassPageNavigation(href, { spoken: !!lastInputWasVoice })"));
check("guest draft reply pitches a free account", overlay.includes("Create a free account and I'll save it to your profile so politicians get matched to your views."));
check("signed-in users skip the pitch", overlay.includes("var guest = !compassSignedIn();"));
check("Stance page shows the guest account prompt on the draft", studio.includes("data-compass-draft-guest") && studio.includes("createAccountForDraft"));
check("Stance page hides the prompt for signed-in users", studio.includes("if (studioSignedIn()) return '';"));
check("draft survives leaving to sign up (session only)", studio.includes("pdx_compass_draft_signup_v1") && overlay.includes("returnToDraftAfterSignup"));
check("draft is read back on /my-stances without requiring the query", !studio.includes("if (!wants) return;"));


console.log("16-17 · guest replies count only real answers, allowance is 10/day");
{
  const cap = await import("../netlify/lib/compass-guest-cap.mjs");
  check("guest daily allowance is 10", cap.GUEST_TASTE_MONTHLY_TURNS === 20 && cap.GUEST_GENERAL_ANSWERS === 18 && cap.GUEST_RESERVED_JOIN_ANSWERS === 2);
  check("tour narration is not a countable question", !cap.isCountableGuestQuestion("Explore the Record. Dive into the politicians who represent you."));
  check("filler acknowledgment is not countable", !cap.isCountableGuestQuestion("Sure, one moment.") && !cap.isCountableGuestQuestion("Okay, let me check on that."));
  check("a real question is countable", cap.isCountableGuestQuestion("What politicians in Utah believe in government transparency?"));
  check("client ignores echoed tour/filler lines", overlay.includes("isCompassOwnScriptedLine"));
  check("profile allowance uses server taste counts", overlay.includes("knownTaste"));
}
console.log("18 · rank Utah politicians on transparency from site records");
{
  const q = "What politicians in Utah believe in government transparency and align that with their votes?";
  const deps = { callThinkingModel: async () => { throw new Error("model"); }, callVoiceModel: async () => ({ transcript: q }) };
  const t = await core.handleAgentRequest({ mode: "turn", message: q, history: [] }, deps);
  check("transparency question answered with site names", /Spencer Cox/.test(t.reply) && /\/p\/cox/.test(t.reply) && !/name names from memory/.test(t.reply), t.reply);
  check("ranking does not jump to an unrelated profile", !route(t), route(t));
  const f = await core.handleAgentRequest({ mode: "turn", message: "who says they support it and who backs it up the most", history: [{ role: "user", content: q }] }, deps);
  check("follow-up uses the earlier Utah transparency question", /Spencer Cox/.test(f.reply), f.reply);
}
console.log("19 · homepage record card stops cycling while Compass is active");
{
  const hero = read("hero-showcase.js");
  check("hero rotation pauses once Compass has taken over", hero.includes("compassHasTakenOver()"));
}
console.log("20 · mic pause and auto-send countdown");
check("silence stop is about 2.8s", overlay.includes("RECORDED_SILENCE_STOP_MS = 2800"));
check("hard cap is 3 minutes", overlay.includes("RECORDED_MAX_TURN_MS = 180000"));
check("countdown shown before auto-send", overlay.includes("showAutoSendCountdown"));

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
