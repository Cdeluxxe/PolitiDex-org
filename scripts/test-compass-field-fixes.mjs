#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-compass-field-fixes.mjs — verifies the 5 Dec 24, 2026 field-test fixes:
//   1. Suggested-topic chips ([data-co-topic]) navigate / act instead of dying
//   2. Mobile Compass modal: no input auto-focus + flex/dvh/visualViewport scroll
//   3. Minimized Compass keeps speaking; speech stops on Stop voice, a new prompt or close
//   4. Specific-bill deep-linking ("show us the big beautiful bill", OBBB, etc.)
//   5. Bills Library internal /b/ routing for card clicks & "View full record →"
//
//   node scripts/test-compass-field-fixes.mjs
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { resolveCompassEntityNavigation, resolveCompassBillTitle } from "../netlify/lib/compass-entity-resolver.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");

let passed = 0;
const failures = [];
const ok = (cond, msg) => { if (cond) passed++; else failures.push(msg); };
const eq = (a, b, msg) => ok(a === b, `${msg} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);

const overlayJs = R("compass-overlay.js");
const overlayCss = R("compass-overlay.css");
const billsJs = R("bills.js");
const dlibJs = R("digital-library.js");

// 1. Suggested-topic chips wiring
ok(
  overlayJs.includes("var topicHref = safeCompassNavHref('/i/' + encodeURIComponent(topic));"),
  "Fix 1: [data-co-topic] chip resolves canonical /i/<topic> route via safeCompassNavHref"
);
ok(
  overlayJs.includes("collapseCompassPanelForPageNav();\n          goToCompassHref(topicHref);"),
  "Fix 1: [data-co-topic] chip collapses Compass panel and navigates to topic page"
);
ok(
  overlayJs.includes("sendText('Tell me about ' + topicLabel(topic));"),
  "Fix 1: [data-co-topic] chip falls back to sendText() instead of doing nothing"
);

// 2. Mobile no-autofocus + flex/dvh/visualViewport scrolling
ok(
  overlayJs.includes("if (opts.focus && !isMobileLayout())"),
  "Fix 2: showChat skips auto-focus on mobile/touch viewports so iOS keyboard does not cover modal"
);
ok(
  overlayJs.includes("Math.max(220, Math.round(vv.height - chrome - 16))"),
  "Fix 2: syncDrawerToViewport clamps visualViewport max-height safely"
);
ok(
  overlayCss.includes(".pdx-co-chat-body") &&
    overlayCss.includes("flex: 1 1 auto;") &&
    overlayCss.includes("min-height: 0;") &&
    overlayCss.includes("-webkit-overflow-scrolling: touch;") &&
    overlayCss.includes("overscroll-behavior: contain;"),
  "Fix 2: compass-overlay.css sets flex scrolling + iOS momentum scroll + overscroll-behavior on chat body & log"
);
ok(
  overlayCss.includes("max-height: min(76dvh, var(--pdx-co-vv-max, 76dvh));"),
  "Fix 2: compass-overlay.css constrains mobile chat drawer to dvh / visualViewport"
);

// 3. Speech continues across minimize and expand (Colt, Jan 1 2027).
//    It stops on Stop voice, a new prompt, or closing Compass.
{
  const { parse } = await import("acorn");
  const ast = parse(overlayJs, { ecmaVersion: "latest", sourceType: "script" });
  const defs = new Map();
  (function walk(n) {
    if (!n || typeof n !== "object") return;
    if (n.type === "FunctionDeclaration" && n.id && !defs.has(n.id.name)) defs.set(n.id.name, overlayJs.slice(n.start, n.end));
    for (const k of Object.keys(n)) {
      const v = n[k];
      if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === "object" && typeof v.type === "string") walk(v);
    }
  })(ast);

  const used = [
    "isCompassMinimizedState", "markCompassMinimized", "compassMinimized", "setRoamingMode",
    "setCompassSheetMinimized", "toggleCompassSheet", "sitBack",
    "stopSpeaking", "stopAndrew", "stopCompassSpeechForUser", "isStopVoiceCommand",
    "playAndrew", "stopVoiceAndMute", "stopCompassGuide",
  ];
  for (const name of used) ok(defs.has(name), "Fix 3: compass-overlay.js defines " + name + "()");

  function makeEnv() {
    const store = new Map();
    const audio = { pauses: 0, pause() { this.pauses++; }, src: "" };
    const env = {};
    const noop = function () {};
    const classList = { toggle: noop, add: noop, remove: noop, contains: () => false };
    Object.assign(env, {
      console, Promise, Array, String, Math, Date, JSON, setTimeout: () => 0, clearTimeout: noop, clearInterval: noop,
      URL: { createObjectURL: () => "blob:test", revokeObjectURL: noop },
      root: { fetch: noop, speechSynthesis: { speaking: true, pending: false, cancel() { this.speaking = false; } } },
      ui: {
        root: { hidden: false, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k] || null; }, querySelectorAll: () => [], querySelector: () => null },
        chat: { hidden: false, classList }, welcome: { hidden: true }, orb: { setAttribute: noop }, input: { value: "" },
      },
      MINIMIZED_KEY: "min",
      ss: () => ({ getItem: (k) => store.get(k) || null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) }),
      settings: { roamingMode: "roam" },
      compassSheetMinimized: false, compassDisconnected: false,
      speakSeq: 0, queuedSpeechGeneration: 0, andrewSeq: 0, andrewActive: false, andrewEl: audio, andrewUrl: null,
      pendingSynthGesture: null, activeUtterance: null, speakDelayTimer: null, speakResumeTimer: null,
      state: "speaking",
      micMuted: () => true, voiceMuted: () => false,
      ensureAndrewEl: () => audio,
      formatForSpeech: (t) => t, splitAndrewText: (t) => [t],
    });
    env.readSettings = () => env.settings;
    env.writeSettings = (p) => Object.assign(env.settings, p);
    // Any helper not under test is a harmless no-op.
    const ctx = new Proxy(env, {
      has(t, k) { return k in t || (typeof k === "string" && /^[A-Za-z_$][\w$]*$/.test(k)); },
      get(t, k) {
        if (k === Symbol.unscopables) return undefined;
        if (k in t) return t[k];
        if (typeof k === "string" && k in globalThis) return globalThis[k];
        return noop;
      },
      set(t, k, v) { t[k] = v; return true; },
    });
    vm.createContext(ctx);
    const code = used.filter((n) => defs.has(n)).map((n) => defs.get(n)).join("\n");
    vm.runInContext(code, ctx);
    env.pending = null;
    env.fetchAndrewChunk = () => new Promise((resolve) => { env.pending = resolve; });
    return { env, audio, run: (c) => vm.runInContext(c, ctx) };
  }

  const tick = () => new Promise((r) => setImmediate(r));
  {
    const { env, audio, run } = makeEnv();
    let cb = { ended: 0 };
    run("playAndrew")("Hello", { onEnd() { cb.ended++; }, onFail() { cb.failed = true; } });
    ok(env.andrewActive, "Fix 3: playAndrew starts a reply");
    const initialPauses = audio.pauses;
    run("toggleCompassSheet()");
    ok(env.compassSheetMinimized, "Fix 3: sheet minimizes");

    ok(run("compassMinimized()"), "Fix 3: minimized state is recorded");
    run("toggleCompassSheet()");
    ok(!env.compassSheetMinimized && !run("compassMinimized()"), "Fix 3: sheet expands again");
    run("toggleCompassSheet()");
    run("sitBack(); setRoamingMode('dock')");
    ok(env.andrewActive && audio.pauses === initialPauses && cb.ended === 0, "Fix 3: minimizing and expanding keep active speech going");
    ok(!run("isCompassMinimizedState()"), "Fix 3: minimized Compass does not suppress speech");
    // Resolve the in-flight audio after collapsing: it must still reach playback.
    const before = audio.src;
    env.pending({});
    await tick();
    ok(audio.src !== before && cb.ended === 0, "Fix 3: audio that finishes loading while minimized still plays");

    run("stopVoiceAndMute()");
    ok(!env.andrewActive && audio.pauses > initialPauses, "Fix 3: Stop voice stops speech");

    env.ui.chat.hidden = false;
    run("playAndrew")("Second", {});
    ok(env.andrewActive, "Fix 3: a reply can start while minimized");
    const stale = env.pending;
    run("setRoamingMode('roam'); markCompassMinimized(false)");
    ok(env.andrewActive, "Fix 3: returning to full-screen keeps speech going");
    run("stopCompassGuide()");
    ok(!env.andrewActive, "Fix 3: closing Compass stops speech");
    audio.src = "";
    stale({});
    await tick();
    eq(audio.src, "", "Fix 3: a reply stopped while loading never starts later");
  }

  // Extract the beginning of each prompt handler: it must stop the old reply
  // before processing the new prompt.
  for (const name of ["sendText", "sendVoiceTranscript"]) {
    const { env, run } = makeEnv();
    let reached = 0;
    env.isNoiseFragment = () => false;
    env.isCompassOwnScriptedLine = () => false;
    env.handleIssueOfferAnswer = () => { reached++; return true; };
    run(defs.get(name));
    env.andrewActive = true;
    run(name)("", false);
    ok(env.andrewActive, "Fix 3: " + name + " with empty text does not stop speech");
    run(name)("What is this bill?", false);
    ok(!env.andrewActive && reached === 1, "Fix 3: " + name + " new prompt stops the previous speech");
    env.andrewActive = true;
    reached = 0;
    run(name)("Stop voice.", false);
    ok(!env.andrewActive && reached === 0, "Fix 3: " + name + " handles the Stop voice command");
  }

  const closeLine = overlayJs.split("\n").find((l) => l.includes("act === 'browse' || act === 'quiet'"));
  for (const act of ["quiet", "browse"]) {
    const { env, run } = makeEnv();
    env.act = act;
    env.andrewActive = true;
    run("if (false) {}\n" + closeLine);
    ok(!env.andrewActive && env.ui.chat.hidden, "Fix 3: " + act + " closes Compass and stops speech");
  }
  ok(
    overlayJs.includes("if (compassDisconnected || isCompassMinimizedState() || !s.voiceAutoSpeak"),
    "Fix 3: speak() still suppresses playback when Compass is disconnected"
  );
}

// 4. Compass specific-bill deep-linking
const billQueries = [
  "show me the big beautiful bill",
  "show us the big beautiful bill",
  "can you show us the big beautiful bill",
  "take us to the big beautiful bill",
  "open the big beautiful bill",
  "One Big Beautiful Bill Act",
  "big beautiful bill",
  "OBBB",
  "OBBBA",
  "show us One Big Beautiful Bill Act",
];
for (const q of billQueries) {
  const turn = resolveCompassEntityNavigation(q);
  eq(
    turn && turn.stage_directions && turn.stage_directions.navigate && turn.stage_directions.navigate.route,
    "/b/119/H.R.%201",
    `Fix 4: "${q}" deep-links straight to /b/119/H.R.%201`
  );
}
const nick = resolveCompassBillTitle("big beautiful bill");
eq(nick.status, "one", "Fix 4: resolveCompassBillTitle('big beautiful bill') returns single match");
eq(nick.bill && nick.bill.route, "/b/119/H.R.%201", "Fix 4: nickname resolves to /b/119/H.R.%201");

// 5. Bills Library internal /b/ routing (bills.js + digital-library.js)
{
  const assigned = [];
  const opened = [];
  const ctx = {
    document: {
      createElement() { return { src: "", onload: null, onerror: null }; },
      head: { appendChild() {} },
      documentElement: { appendChild() {} },
      dispatchEvent() {},
    },
    CustomEvent: function (name, init) { this.name = name; this.detail = init && init.detail; },
    location: { assign(u) { assigned.push(u); }, href: "" },
    open(u, t, f) { opened.push({ u, t, f }); },
    fetch: async () => ({ ok: false }),
    PDX_BILLS_INDEX: [
      {
        id: 1,
        congress: 119,
        number: "H.R. 1",
        title: "One Big Beautiful Bill Act",
        source: { url: "https://www.congress.gov/bill/119th-congress/house-bill/1" }
      }
    ],
    console,
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInNewContext(billsJs, ctx);

  eq(
    ctx.PDXBills.billUrl(ctx.PDX_BILLS_INDEX[0]),
    "/b/119/H.R.%201",
    "Fix 5: PDXBills.billUrl builds canonical internal /b/119/H.R.%201 URL"
  );
  ctx.PDXBills.open(1);
  eq(assigned.length, 1, "Fix 5: PDXBills.open(1) navigates internally when PDXBillDetail is absent");
  eq(assigned[0], "/b/119/H.R.%201", "Fix 5: PDXBills.open(1) navigates to /b/119/H.R.%201");
  eq(opened.length, 0, "Fix 5: PDXBills.open(1) does NOT kick user to congress.gov");
}

ok(
  dlibJs.includes('data-bill-href="') &&
    dlibJs.includes('<a class="dlib-bill-open" href="') &&
    dlibJs.includes('target="_blank" rel="noopener noreferrer" data-ext>Official source ↗</a>'),
  "Fix 5: digital-library.js renders internal /b/ link on View full record + card and secondary target=_blank external link"
);
ok(
  dlibJs.includes("[data-follow],[data-issue],[data-expand],[data-open],[data-ext]"),
  "Fix 5: digital-library.js excludes [data-ext] from triggering card click"
);

if (failures.length) {
  console.error(`FAIL (${passed} passed, ${failures.length} failed):`);
  for (const f of failures) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`PASS: ${passed} / ${passed} assertions passed.`);
