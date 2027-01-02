// ─────────────────────────────────────────────────────────────────────────────
// Tests — Compass UX & Executive Order answer polish (Colt, Dec 27 2026)
//  1. Minimized Compass shows a working animation while a reply is pending
//  2. A reply that lands while minimized raises an unread badge + pill
//  3. Executive Order questions are answered from the order, not a Sunlight pitch
// Run: node scripts/test-compass-ux-eo-polish.mjs
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  execOrderNumberInText,
  execSlugInPath,
  resolveExecOrderForTurn,
  shouldSkipSunlightForExecOrder,
  loadExecSeedActions,
  buildExecOrderContextLines,
  execStandingLine,
} from "../netlify/lib/compass-exec-order-context.mjs";
import { handleAgentRequest } from "../netlify/lib/stance-guide-agent-core.mjs";
import { detectSunlightSolutionIntent } from "../netlify/lib/compass-sunlight-solutions.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(rootDir, p), "utf8");

let passed = 0;
const failures = [];
function check(name, cond, detail) {
  if (cond) { passed++; console.log("  ✓ " + name); }
  else { failures.push(name + (detail ? " — " + detail : "")); console.log("  ✗ " + name + (detail ? " — " + detail : "")); }
}

const js = read("compass-overlay.js");
const css = read("compass-overlay.css");
const COLT_Q = "I am on executive order 13813 and I want to know how exactly did this help lower medical costs for Americans";

console.log("1. Working animation while minimized");
check("working state attribute is driven by a pending turn + closed drawer + thinking",
  /var working = !!\(compassTurnPending && closed && state === 'thinking'\)/.test(js) &&
  js.includes("ui.root.setAttribute('data-compass-working', working ? 'true' : 'false')"));
check("entering thinking marks the turn pending", /if \(target === 'thinking' && changed\) \{ compassTurnPending = true;/.test(js));
check("minimizing while thinking keeps the thinking state", js.includes("!(compassTurnPending && state === 'thinking')) setState('idle')"));
check("working ring element is created on the orb wrap", js.includes("ring.className = 'pdx-co-work-ring'"));
check("accessible working label on the Compass button", js.includes("'Compass is working on your question — open to see the reply'") && js.includes("ui.orb.setAttribute('aria-busy', 'true')"));
check("screen-reader live status announces working", js.includes("'Compass is working on your question.'") && js.includes("st.setAttribute('aria-live', 'polite')"));
check("CSS shows a spinning glowing ring while working", /\[data-compass-working="true"\] \.pdx-co-work-ring \{[^}]*animation: pdxCoWorkRingSpin/.test(css));
check("CSS spins the minimized dock emblem despite the dock's animation:none",
  /\[data-roam-mode="dock"\]\[data-mode="idle"\]\[data-compass-working="true"\] \.pdx-co-orb \{\s*animation: pdxCoWorkSpin[^}]*!important/.test(css) &&
  /\[data-roam-mode="dock"\]\[data-mode="idle"\] \.pdx-co-orb \{[^}]*animation: none !important/.test(css));
check("spin keyframes exist", css.includes("@keyframes pdxCoWorkSpin") && css.includes("@keyframes pdxCoWorkRingSpin"));
check("tucked corner tab also signals working", css.includes(".pdx-co-tuck-tab.is-compass-working"));

console.log("2. Unread reply alert while minimized");
check("reply finishing while drawer closed raises unread", js.includes("if (wasPending && hasReply && (compassDrawerClosed() || compassSheetIsMinimized())) compassUnreadReply = true;"));
check("unread attribute set on overlay", js.includes("ui.root.setAttribute('data-compass-unread', unread ? 'true' : 'false')"));
check("unread badge element created", js.includes("badge.className = 'pdx-co-unread-badge'"));
check("reply pill says 'Compass answered — tap to read' and opens the chat",
  js.includes("pill.textContent = 'Compass answered — tap to read'") && /pill\.addEventListener\('click'[\s\S]{0,300}showChat\(/.test(js));
check("accessible unread label", js.includes("'Compass answered — 1 unread reply, tap to read'"));
{
  const hr = js.slice(js.indexOf("  function handleResult(res, spoken) {"));
  const body = hr.slice(0, hr.indexOf("\n  }\n"));
  const lines = body.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("//"));
  // Every early return, and the final fall-through, must finish the turn immediately before exiting.
  const returnIndexes = lines.flatMap((l, i) => (l.includes("return;") ? [i] : []));
  const earlyExitsFinish = returnIndexes.every((i) => lines[i] === "return;" && lines[i - 1] === "finishCompassTurnForResult(res);");
  const finalFinishes = lines[lines.length - 1] === "finishCompassTurnForResult(res);";
  const exits = returnIndexes.length;
  const finished = (body.match(/finishCompassTurnForResult\(res\);/g) || []).length;
  const emptyStart = body.indexOf("if (!res) {");
  const emptyBlock = emptyStart >= 0 ? body.slice(emptyStart, body.indexOf("return;", emptyStart) + 7) : "";
  const emptyStopsAck = emptyBlock.includes("stopTurnAck();") && emptyBlock.includes("setState('idle');") && /finishCompassTurnForResult\(res\);\s*return;/.test(emptyBlock);
  check("every handleResult exit (including !res) marks the turn finished",
    exits >= 3 && exits + 1 === finished && earlyExitsFinish && finalFinishes && emptyStopsAck,
    "returns=" + exits + " finished=" + finished);
}
check("client navigation reply raises the unread alert", /appendMessage\('compass', nav\.reply\);\n\s*noteCompassClientReply\(nav\.reply\);/.test(js));
check("page-nav fallback reply raises the unread alert", /appendMessage\('compass', fb\.reply\);\n\s*noteCompassClientReply\(fb\.reply\);/.test(js));
check("hands-free reply raises the unread alert", /function handsFreeSay\(reply, spoken\) \{\n\s*appendMessage\('compass', reply\);\n\s*noteCompassClientReply\(reply\);/.test(js));
check("opening the chat clears the unread alert", /ui\.chat\.hidden = false;[\s\S]{0,200}clearCompassUnreadReply\(\)/.test(js));
check("CSS styles unread badge with pulse", css.includes(".pdx-co-unread-badge {") && css.includes("@keyframes pdxCoUnreadPulse"));
check("CSS styles the reply pill", css.includes(".pdx-co-reply-pill {") && css.includes('.pdx-co-reply-pill[hidden]'));
check("reduced motion disables the new animations", /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?data-compass-working="true"[\s\S]*?animation: none/.test(css.slice(css.indexOf("Minimized Compass: working"))) &&
  css.includes('#pdx-compass-overlay.pdx-co-reduced-motion[data-compass-working="true"] .pdx-co-orb'));

console.log("3. Executive Order questions answered from the order");
check("EO number parsed from Colt's question", execOrderNumberInText(COLT_Q) === 13813);
check("EO number parsed from 'EO 14362'", execOrderNumberInText("what does EO 14362 do?") === 14362);
check("no EO number in ordinary text", execOrderNumberInText("how do we fix medical costs?") === null);
check("exec slug from /exec/eo-13813", execSlugInPath("/exec/eo-13813") === "eo-13813");
check("no exec slug on /stances", execSlugInPath("/stances") === null);
check("Colt's question is (still) a Sunlight-shaped question", !!detectSunlightSolutionIntent(COLT_Q));
check("Sunlight canned answer steps aside for Colt's EO question", shouldSkipSunlightForExecOrder(COLT_Q, "/") === true);
check("Sunlight canned answer steps aside on an /exec page", shouldSkipSunlightForExecOrder("how did this lower medical costs?", "/exec/eo-13813") === true);
check("asking about Sunlight itself still gets Sunlight", shouldSkipSunlightForExecOrder("what is Sunlight Governance?", "/exec/eo-13813") === false);
check("ordinary solution question elsewhere unchanged", shouldSkipSunlightForExecOrder("how do we fix medical costs?", "/stances") === false);

const actions = await loadExecSeedActions();
const r1 = resolveExecOrderForTurn(COLT_Q, "/", actions);
check("EO 13813 resolved from the message and found on file", r1 && r1.slug === "eo-13813" && !!r1.action);
const r2 = resolveExecOrderForTurn("what did this do?", "/exec/eo-13813", actions);
check("EO 13813 resolved from the page path", r2 && r2.source === "page" && !!r2.action);
check("EO 13813 standing reports rescinded", /rescinded/.test(execStandingLine(r1.action)));

const ctx = await buildExecOrderContextLines(COLT_Q, "/exec/eo-13813", { loadExecText: async () => null });
const ctxText = ctx.lines.join("\n");
check("context carries the title", ctxText.includes("Promoting Healthcare Choice and Competition Across the United States"));
check("context carries the summary", /Plain-language summary/.test(ctxText) && /association health plans/.test(ctxText));
check("context carries standing", /Standing: rescinded/.test(ctxText));
check("context carries provisions", /Provisions and issue mappings/.test(ctxText) && /Section 1\(a\)/.test(ctxText));
check("context tells Compass to answer directly and not pivot to Sunlight", /Answer the visitor's specific question about this order directly/.test(ctxText) && /Do NOT pivot to Sunlight Governance/.test(ctxText));
const ctxFr = await buildExecOrderContextLines(COLT_Q, "/", { loadExecText: async () => ({ sections: [{ number: "2", heading: "", text: "The Secretary of Labor shall consider proposing regulations." }] }) });
check("Federal Register sections included when available", ctxFr.lines.join("\n").includes("Section 2. The Secretary of Labor shall consider"));

let calls = [];
const deps = {
  issueKeys: ["healthcare"],
  env: {},
  loadExecText: async () => null,
  callThinkingModel: async (args) => { calls.push(args); return JSON.stringify({ reply: "EO 13813 told Labor, Treasury and HHS to widen cheaper plan options." }); },
};
const res = await handleAgentRequest({ message: COLT_Q, pageManifest: { path: "/exec/eo-13813", targets: [] } }, deps);
check("server does not return the canned Sunlight answer for Colt's EO question", res && res.sunlight_solution !== true && calls.length === 1, JSON.stringify(res && res.reply).slice(0, 160));
check("model prompt includes EO 13813 context", calls[0] && /EXECUTIVE ORDER CONTEXT/.test(calls[0].systemPrompt) && calls[0].systemPrompt.includes("Executive Order 13813"));
check("reply notes the EO context", res && res.exec_order_context && res.exec_order_context.slug === "eo-13813" && res.exec_order_context.found === true);

calls = [];
const res2 = await handleAgentRequest({ message: "how did this help lower medical costs?", pageManifest: { path: "/exec/eo-13813", title: "EO", targets: [{ id: "main", label: "Main" }] } }, deps);
check("question on the EO page reaches the model with EO context", calls.length === 1 && /EXECUTIVE ORDER CONTEXT/.test(calls[0].systemPrompt) && res2.sunlight_solution !== true);

calls = [];
const res3 = await handleAgentRequest({ message: "How do we fix medical costs?" }, deps);
check("ordinary solution question still gets the Sunlight answer", res3 && res3.sunlight_solution === true && calls.length === 0);

check("client offline fallback skips Sunlight for EO questions", /if \(isExecOrderQuestion\(text\)\) return null;/.test(js));


console.log("4. One welcome modal at a time + dock controls clear of 'Not right now'");
{
  const vm = await import("node:vm");
  const fn = (name) => {
    const i = js.indexOf("  function " + name + "(");
    if (i < 0) throw new Error("missing function " + name);
    return js.slice(i, js.indexOf("\n  }\n", i) + 4);
  };
  // Run the real coordination functions against a small stand-in for the page.
  const make = (opts = {}) => {
    const log = [];
    const c = {
      ui: { root: { getAttribute: () => opts.chat ? "chat" : "idle", setAttribute() {}, removeAttribute() {} } },
      heroActive: false, heroEl: null, heroLeadWelcome: !!opts.lead, heroNoFollowup: false, heroSkipped: !!opts.skipped,
      coachOpen: !!opts.coach, hold: false, heroSpeechState: "",
      readSettings: () => ({ floating: true, welcome: true, defaultMode: "welcome" }),
      doc: { documentElement: {} },
      welcomeOpen() { return c.coachOpen; },
      welcomeDueNow: () => !opts.notDue,
      markWelcomed() {}, buildHero() { c.heroEl = {}; log.push("hero"); },
      requestAnimationFrame() {}, ensureDockControls() {}, placeDockControls() {}, lockFirstIntroMic() {},
      showFollowup() { log.push("followup"); },
      releaseWelcomeHold() { c.hold = false; log.push("release"); },
      showAskCompassLink() { log.push("ask"); },
      emblemOut: false, guidedAnswerRunning: () => false, returnPointingEmblemHome() { log.push("emblem home"); },
      welcomeExtrasDone: false, userInterruptedCompass: false,
      returningAtLoad: !!opts.lapsed,
      VISIT_KIND: opts.lapsed ? "lapsed" : "first",
      welcomeCard: () => c.coachOpen ? {} : null,
      showWelcomeBack() { log.push("welcome back"); },
    };
    c.root = { PDXCoach: { _open() { c.coachOpen = true; c.overlap = !!c.heroEl; log.push("welcome"); } } };
    vm.createContext(c);
    vm.runInContext(["startHeroIntro", "handOffToWelcome", "dockHero", "welcomeExtras"].map(fn).join("\n"), c);
    c.clearHeroTimers = () => {}; c.clearTourSpots = () => {}; c.syncDockControls = () => {};
    c.placeDockControls = () => {}; c.dockCtlEl = null; c.prefersReducedMotion = () => false;
    return { c, log };
  };
  {
    const { c, log } = make({ coach: true });
    c.startHeroIntro();
    check("Compass hello refuses to open while the main PolitiDex welcome is open", !c.heroActive && log.length === 0, JSON.stringify(log));
  }
  {
    const { c, log } = make({ lead: true });
    c.startHeroIntro();
    c.dockHero(true);
    c.handOffToWelcome();
    check("Compass card closes before it hands off to Welcome",
      JSON.stringify(log) === JSON.stringify(["hero", "release", "welcome"]) && !c.overlap && !c.heroEl, JSON.stringify(log));
    c.coachOpen = false;
    check("closing the first Compass card shows no follow-up greeting", !log.includes("followup"), JSON.stringify(log));
  }
  {
    const { c, log } = make({ notDue: true });
    c.handOffToWelcome();
    check("handoff does not reopen Welcome when it is not due", !c.coachOpen, JSON.stringify(log));
  }
  {
    const { c, log } = make({ lapsed: true });
    c.handOffToWelcome();
    c.welcomeExtras();
    check("lapsed visitor gets Welcome back immediately on handoff, only once",
      JSON.stringify(log) === JSON.stringify(["release", "welcome", "welcome back"]), JSON.stringify(log));
  }
  {
    const { c, log } = make({ skipped: true });
    c.handOffToWelcome();
    check("Not right now opens Welcome with the Ask Compass link", JSON.stringify(log) === JSON.stringify(["release", "welcome", "ask"]), JSON.stringify(log));
  }
  const decision = fn("maybeFirstVisit");
  check("first visit starts the Compass card before Welcome",
    /if \(compassOn && welcomeDue\) doc\.documentElement\.setAttribute\('data-pdx-compass-hold-welcome', 'true'\)/.test(js) &&
    decision.includes("later(leadWithCompassCard, 350)") && fn("leadWithCompassCard").includes("startHeroIntro()"));
  check("no second Compass greeting is queued for when Welcome closes",
    !/function (playIntro|waitForWelcomeDismissal|weaveIntoWelcome|watchWelcomeClose|startIntroIfIdle)\b/.test(js) &&
    decision.includes("if (welcomed()) return;"));
}
check("floating dock mini-controls hidden while the Compass hello is open",
  /var heroShowing = !!\(heroActive && heroEl && !heroEl\.hidden/.test(js) && /!ui.root.hidden && !heroShowing;/.test(js) && !/!inTopStrip && !heroShowing;/.test(js));
check("dock controls re-placed when the Compass hello opens and closes",
  /function dockHero\(immediate\) \{[\s\S]{0,200}placeDockControls\(\)/.test(js) &&
  /ensureDockControls\(\);\s*try \{ placeDockControls\(\); \} catch \(e\) \{\}/.test(js));

console.log("\n" + passed + " passed, " + failures.length + " failed");
if (failures.length) { for (const f of failures) console.log("  ✗ " + f); process.exit(1); }
