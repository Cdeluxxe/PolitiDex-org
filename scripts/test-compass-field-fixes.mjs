#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-compass-field-fixes.mjs — verifies the 5 Dec 24, 2026 field-test fixes:
//   1. Suggested-topic chips ([data-co-topic]) navigate / act instead of dying
//   2. Mobile Compass modal: no input auto-focus + flex/dvh/visualViewport scroll
//   3. Minimized Compass stops active TTS immediately & suppresses new playback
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

// 3. Minimized TTS suppression
ok(
  overlayJs.includes("function isCompassMinimizedState()"),
  "Fix 3: compass-overlay.js defines isCompassMinimizedState() helper"
);
ok(
  overlayJs.includes("if (compassDisconnected || isCompassMinimizedState()) { if (cb.onEnd) cb.onEnd(); return; }"),
  "Fix 3: playAndrew refuses to start while minimized"
);
ok(
  overlayJs.includes("if (seq !== andrewSeq || isCompassMinimizedState()) { andrewActive = false; return; }"),
  "Fix 3: playAndrew aborts in-flight audio blob if minimized during fetch"
);
ok(
  overlayJs.includes("if (compassDisconnected || isCompassMinimizedState() || !s.voiceAutoSpeak"),
  "Fix 3: speak() suppresses playback while minimized"
);
ok(
  overlayJs.includes("if (nextMode === 'dock') {\n      stopSpeaking();\n      cancelIntro(true);"),
  "Fix 3: setRoamingMode('dock') immediately stops active speech and intro"
);
ok(
  overlayJs.includes("function markCompassMinimized(v) {\n    if (v) { try { stopSpeaking(); cancelIntro(true); } catch (e) {} }"),
  "Fix 3: markCompassMinimized(true) immediately stops active speech"
);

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
