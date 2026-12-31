#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// Compass guided navigation while answering — unit & integration tests
// ─────────────────────────────────────────────────────────────────────────────
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import * as core from "../netlify/lib/stance-guide-agent-core.mjs";
import * as ga from "../netlify/lib/compass-guided-answers.mjs";
import * as er from "../netlify/lib/compass-entity-resolver.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log("  ✓ " + name);
}

const deps = {
  issueKeys: [],
  frictionLogging: false,
  callThinkingModel: async () => JSON.stringify({ reply: "Here is the answer." }),
};

console.log("Compass guided navigation tests:");

await test("Ted Cruz AIPAC question navigates to /p/cruz (no ?topic=) and points at section.pdx-afec", async () => {
  const res = await core.handleAgentRequest({ mode: "turn", message: "Has Ted Cruz taken AIPAC money?" }, deps);
  assert.equal(res.direct_answer_kind, "aipac_person");
  assert.equal(res.stage_directions?.navigate?.route, "/p/cruz");
  assert.ok(!res.stage_directions.navigate.route.includes("?topic="));
  const plan = res.stage_directions?.guided_answer;
  assert.ok(plan && plan.route === "/p/cruz");
  assert.ok(plan.steps.length >= 1);
  assert.equal(plan.steps[0].selectors[0], "section.pdx-afec");
  assert.ok(plan.steps[0].waitMs >= 10000, "waits for late-loading money section");
  assert.ok(plan.steps[0].fallbackSelectors.includes("#pdx-money-glance"));
  assert.ok(/\?\s*$/.test(res.reply), "ends with a natural follow-up question");
});

await test("Politician with no AIPAC filings states it plainly and points at closest Money section", async () => {
  const res = await core.handleAgentRequest({ mode: "turn", message: "Has Bernie Sanders taken AIPAC money?" }, deps);
  assert.equal(res.direct_answer_kind, "aipac_person");
  assert.equal(res.stage_directions?.navigate?.route, "/p/sanders");
  const plan = res.stage_directions?.guided_answer;
  assert.ok(plan && plan.steps.length >= 1);
  assert.ok(plan.steps[0].selectors.includes("#pdx-money-glance") || plan.steps[0].selectors.includes("#pdxsec-funding"));
  assert.ok(/no AIPAC/i.test(plan.steps[0].caption));
  assert.ok(plan.steps[0].fallbackSelectors.length >= 1);
});

await test("Legislative stance question navigates to /p/<pid> (no ?topic=) with stance + WvA steps", async () => {
  const res = await core.handleAgentRequest({ mode: "turn", message: "Where does Bernie Sanders stand on healthcare?" }, deps);
  assert.equal(res.direct_answer_kind, "person_stance");
  assert.equal(res.stage_directions?.navigate?.route, "/p/sanders");
  assert.ok(!res.stage_directions.navigate.route.includes("?topic="));
  const plan = res.stage_directions?.guided_answer;
  assert.ok(plan && plan.steps.length >= 2);
  assert.equal(plan.steps[0].section, "stance-topic");
  assert.equal(plan.steps[1].section, "word-vs-action");
  assert.ok(/\?\s*$/.test(res.reply));
});

await test("Executive stance question navigates to /p/trump (no ?topic=) with guided steps", async () => {
  const res = await core.handleAgentRequest({ mode: "turn", message: "Where does Donald Trump stand on tariffs?" }, deps);
  assert.equal(res.direct_answer_kind, "person_stance");
  assert.equal(res.stage_directions?.navigate?.route, "/p/trump");
  assert.ok(!res.stage_directions.navigate.route.includes("?topic="));
  assert.ok(res.stage_directions?.guided_answer?.steps?.length >= 1);
  assert.ok(/\?\s*$/.test(res.reply));
});

await test("Judicial roster resolves Judge Aaron Flater to /p/aaron_flater with no scores and judicial steps", async () => {
  assert.equal(er.verifyCompassDetailRoute("/p/aaron_flater"), "/p/aaron_flater");
  const res = await core.handleAgentRequest({ mode: "turn", message: "Tell me about Judge Aaron Flater" }, deps);
  assert.equal(res.direct_answer_kind, "person_judicial");
  assert.equal(res.stage_directions?.navigate?.route, "/p/aaron_flater");
  assert.ok(/no Word vs Action scores/i.test(res.reply));
  const plan = res.stage_directions?.guided_answer;
  assert.ok(plan && plan.kind === "person_judicial");
  assert.ok(plan.steps[0].selectors.includes("#pdxjf-retention"));
  assert.ok(plan.steps[1].selectors.includes("#pdxjf-jpec"));
  assert.ok(/\?\s*$/.test(res.reply));
});

await test("Bill answer attaches guided plan pointing at #pdx-bill-doc and votes", async () => {
  const res = await core.handleAgentRequest(
    { mode: "turn", message: "Summarize H.R. 8035 for me" },
    {
      ...deps,
      callThinkingModel: async () => JSON.stringify({
          reply: "H.R. 8035 is the Ukraine Security Supplemental Appropriations Act. See [H.R. 8035](/b/118/H.R.%208035).",
        }),
    }
  );
  assert.equal(res.stage_directions?.navigate?.route, "/b/118/H.R.%208035");
  const plan = res.stage_directions?.guided_answer;
  assert.ok(plan && plan.kind === "bill");
  assert.ok(plan.steps[0].selectors.some((s) => s.includes("#pdx-bill-doc")));
  assert.ok(/\?\s*$/.test(res.reply));
});

await test("Issue answer attaches guided plan pointing at #pdx-issue-file-head and ledger", async () => {
  const res = await core.handleAgentRequest(
    { mode: "turn", message: "Explain the healthcare issue on PolitiDex" },
    {
      ...deps,
      callThinkingModel: async () => JSON.stringify({
          reply: "Here is the Healthcare overview on PolitiDex: [Healthcare Issue File](/i/healthcare).",
        }),
    }
  );
  assert.equal(res.stage_directions?.navigate?.route, "/i/healthcare");
  const plan = res.stage_directions?.guided_answer;
  assert.ok(plan && plan.kind === "issue");
  assert.ok(plan.steps[0].selectors.includes("#pdx-issue-file-head"));
  assert.ok(plan.steps[1].selectors.includes("#pdx-issue-file-ledger"));
});

await test("Evidence Locker answer attaches guided plan pointing at #evidence-locker", async () => {
  const res = await core.handleAgentRequest(
    { mode: "turn", message: "Where are the receipts in the Evidence Locker?" },
    {
      ...deps,
      callThinkingModel: async () => JSON.stringify({
          reply: "Every primary-source receipt is stored in the Evidence Locker.",
        }),
    }
  );
  assert.equal(res.stage_directions?.navigate?.route, "/evidence");
  const plan = res.stage_directions?.guided_answer;
  assert.ok(plan && plan.kind === "evidence");
  assert.ok(plan.steps[0].selectors.includes("#evidence-locker"));
});

await test("Same-page follow-up on /p/cruz keeps pointing at the requested section", async () => {
  const res = await core.handleAgentRequest(
    { mode: "turn", message: "What about his voting record?", page_manifest: { path: "/p/cruz" } },
    {
      ...deps,
      callThinkingModel: async () => JSON.stringify({ reply: "Here is his roll-call voting record on PolitiDex." }),
    }
  );
  const plan = res.stage_directions?.guided_answer;
  assert.ok(plan && plan.route === "/p/cruz");
  assert.equal(plan.steps[0].section, "voting-record");
  assert.ok(plan.steps[0].selectors.includes("#pdxsec-voting"));
});

await test("validateGuidedAnswer strips ?topic= and rejects off-origin or unsafe selectors", async () => {
  assert.equal(ga.stripTopicQueryForGuidedRoute("/p/cruz?topic=immigration#stances"), "/p/cruz");
  assert.equal(ga.validateGuidedAnswer({ route: "https://evil.com/p/cruz", steps: [{ selectors: ["#x"] }] }), null);
  const ok = ga.validateGuidedAnswer({
    route: "/p/cruz?topic=taxes#stances",
    label: "Ted Cruz",
    steps: [{ selectors: ["section.pdx-afec", "javascript:alert(1)"], fallbackSelectors: ["#pdx-money-glance"] }],
  });
  assert.equal(ok.route, "/p/cruz");
  assert.deepEqual(ok.steps[0].selectors, ["section.pdx-afec"]);
});

await test("Client overlay reuses existing helpers and handles persistence, late load, missing element & reduced motion", async () => {
  const js = read("compass-overlay.js");
  assert.ok(js.includes("GUIDED_ANSWER_KEY = 'pdx_compass_guided_answer_v1'"));
  assert.ok(js.includes("setTimeout(resumeGuidedAnswer, 320);"));
  assert.ok(js.includes("collapseCompassPanelForPageNav()"));
  assert.ok(js.includes("dismissBlockingWelcomeForPageNav()"));
  assert.ok(js.includes("handsFreeResolveElement("));
  assert.ok(js.includes("handsFreeOpenAncestors("));
  assert.ok(js.includes("pointEmblemAt(el)"), "the Compass emblem itself is the pointer");
  assert.ok(!js.includes("pdx-co-pointer"), "no separate pointer element in the overlay script");
  assert.ok(js.includes("dockBeside(el)"));
  assert.ok(js.includes("aimNeedleAt(el)"));
  assert.ok(js.includes("MutationObserver"));
  assert.ok(js.includes("prefersReducedMotion()"));
  const css = read("compass-overlay.css");
  assert.ok(css.includes("Compass emblem is the cursor"));
  assert.ok(!css.includes("pdx-co-pointer"), "no separate pointer styles");
});


await test("Bill votes step targets roll-call and status blocks, not source links", async () => {
  const plan = ga.buildBillGuidedPlan({ route: "/b/118/H.R.%208035", label: "H.R. 8035" });
  const step = plan.steps.find((s) => s.id === "bill_votes");
  assert.equal(step.selectors[0], "#pdx-bill-doc li.pdx-bill-rolls-r");
  assert.ok(step.selectors.includes("#pdx-bill-doc ol.pdx-bill-hx-main"));
  assert.ok(![...step.selectors, ...step.fallbackSelectors].some((s) => s.includes("data-pdx-bill-record")));
  const valid = ga.validateGuidedAnswer(plan);
  assert.deepEqual(valid.steps[1].selectors, step.selectors);
});

await test("Offline fallback recognizes plain issue questions without taking over conversation", async () => {
  const down = { ...deps, callThinkingModel: async () => { throw new Error("down"); } };
  for (const q of ["Explain healthcare on PolitiDex", "tell me about healthcare", "Can you explain healthcare?", "Explain the healthcare issue on PolitiDex"]) {
    const r = await core.handleAgentRequest({ mode: "turn", message: q }, down);
    assert.equal(r.fallback_to_manual, false, q);
    assert.equal(r.stage_directions?.navigate?.route, "/i/healthcare", q);
    // Some phrasings already open the issue page before the AI is called.
    if (q !== "tell me about healthcare") assert.equal(r.stage_directions?.guided_answer?.kind, "issue", q);
    assert.equal((await ga.buildOfflineBillOrIssueTurn(q))?.offline_guided, "issue", q);
  }
  for (const q of ["How are you?", "Tell me about yourself", "I have an issue with healthcare", "Healthcare is important to me", "Tell me about the weather", "Tell me a joke about taxes", "Tell me about Ted Cruz on healthcare"]) {
    assert.equal(await ga.buildOfflineBillOrIssueTurn(q), null, q);
  }
  const bill = await core.handleAgentRequest({ mode: "turn", message: "Summarize H.R. 8035 for me" }, down);
  assert.equal(bill.stage_directions?.navigate?.route, "/b/118/H.R.%208035");
});

await test("AIPAC banner and speech end each list item with a period", async () => {
  const vm = await import("node:vm");
  const r = await core.handleAgentRequest({ mode: "turn", message: "Has Ted Cruz taken AIPAC money?" }, deps);
  const js = read("compass-overlay.js");
  const extract = (name) => {
    const a = js.indexOf("  function " + name + "(");
    assert.ok(a >= 0, name);
    const b = js.indexOf("\n  }\n", a);
    return js.slice(a, b + 4);
  };
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(extract("plainCompassText") + extract("formatForSpeech"), ctx);
  for (const out of [ctx.plainCompassText(r.reply), ctx.formatForSpeech(r.reply)]) {
    assert.match(out, /NORPAC\. No United Democracy Project/);
    assert.doesNotMatch(out, /https?:|\]\(|•/);
  }
  assert.match(r.reply, /\[FEC candidate filings\]\(https:\/\//);
  assert.equal(ctx.plainCompassText("Items:\nFirst item\nSecond item"), "Items: First item. Second item");
});

await test("Every guided helper called by the overlay is defined", async () => {
  const js = read("compass-overlay.js");
  const calls = js.split("(").slice(0, -1).map(s => (s.match(/guided[A-Z][A-Za-z0-9_]*$/) || [""])[0]).filter(Boolean);
  for (const name of new Set(calls)) {
    assert.ok(js.includes("function " + name) || js.includes(name + " ="), name);
  }
});


await test("Other PolitiDex pages get a guided plan that points at the page's main content", async () => {
  for (const [route, label] of [["/money", "Follow the Money"], ["/courts", "Utah Courts"], ["/vote/118/house/2/700", "Roll Call Vote"]]) {
    const plan = ga.buildPageGuidedPlan({ route, label });
    assert.ok(plan && plan.kind === "page", route);
    assert.ok(plan.steps[0].selectors.some((x) => /h1|money-head/.test(x)), route);
    const valid = ga.validateGuidedAnswer(plan);
    assert.ok(valid && valid.route === route, route);
  }
  const res = ga.attachCompassGuidedAnswer(
    { reply: "Here is who funds your representatives: [Follow the Money](/money).", stage_directions: { navigate: { route: "/money", label: "Follow the Money" } } },
    { text: "Show me who funds my representatives" }
  );
  assert.equal(res.stage_directions?.guided_answer?.route, "/money");
  assert.equal(res.stage_directions?.guided_answer?.kind, "page");
  const home = ga.attachCompassGuidedAnswer(
    { reply: "Here is the homepage: [PolitiDex Home](/).", stage_directions: { navigate: { route: "/", label: "PolitiDex Home" } } },
    { text: "Take me home" }
  );
  assert.ok(!home.stage_directions?.guided_answer, "homepage keeps its plain navigation");
});

await test("Emblem pins to target edges, moves target to target, and floats home after 7s idle", async () => {
  const vm = await import("node:vm");
  const js = read("compass-overlay.js");
  const a = js.indexOf("  var EMBLEM_IDLE_RETURN_MS = 7000;");
  const b = js.indexOf("  function isSafeWalkthroughTapTarget(el) {", a);
  assert.ok(a > 0 && b > a, "emblem cursor block present");
  const src = js.slice(a, b);

  // Minimal fake DOM: rects keyed by element name.
  const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
  function makeEnv({ vw = 1280, vh = 800, reduced = false, avoid = [] } = {}) {
    const timers = [];
    let now = 0;
    const wrap = { style: {}, getBoundingClientRect: () => wrapRect };
    let wrapRect = rect(vw - 72, vh - 80, 60, 60);
    const orb = { getBoundingClientRect: () => wrapRect };
    const attrs = {};
    const rootEl = {
      getAttribute: (k) => (k in attrs ? attrs[k] : null),
      setAttribute: (k, v) => { attrs[k] = String(v); },
      removeAttribute: (k) => { delete attrs[k]; },
      contains: () => false,
      classList: { add() {}, remove() {} },
    };
    const listeners = [];
    const ctx = {
      console,
      requestAnimationFrame: (f) => { f(); return 1; },
      ui: { root: rootEl, orbWrap: wrap, orb, rose: { style: { setProperty() {} } } },
      doc: {
        contains: () => true,
        querySelectorAll: (sel) => avoid.filter((x) => x.sel === sel).map((x) => ({ hidden: false, getBoundingClientRect: () => x.r })),
        addEventListener: (t, f) => listeners.push([t, f]),
      },
      root: {
        innerWidth: vw, innerHeight: vh,
        getComputedStyle: () => ({ display: "block", visibility: "visible" }),
        requestAnimationFrame: (f) => { f(); return 1; },
        addEventListener: (t, f) => listeners.push([t, f]),
        pageYOffset: 0,
      },
      introActive: false,
      dockTarget: null,
      dockScrollY: 0,
      programmaticScrollUntil: 0,
      stopGuidedPointTracking: null, guidedPointSeq: 0, guidedAnswerUserScrolledAt: 0,
      prefersReducedMotion: () => reduced,
      aimNeedleAt() {},
      setNeedle() {},
      clearFocusEasing() {},
      setTimeout: (f, ms) => { timers.push({ f, at: now + (ms || 0) }); return timers.length; },
      clearTimeout: (id) => { if (id && timers[id - 1]) timers[id - 1].f = null; },
    };
    vm.createContext(ctx);
    vm.runInContext(src + "\nthis.api = { pointEmblemAt, returnPointingEmblemHome, scheduleEmblemIdleReturn, emblemPointPosition, bindEmblemActivity, EMBLEM_IDLE_RETURN_MS, isOut: () => emblemOut, setDismissed: (v) => { emblemDismissed = v; } };", ctx);
    const advance = (ms) => {
      now += ms;
      for (const t of timers) if (t.f && t.at <= now) { const f = t.f; t.f = null; f(); }
    };
    const pos = () => [parseFloat(wrap.style.left), parseFloat(wrap.style.top)];
    const setWrap = (r) => { wrapRect = r; };
    return { ctx, api: ctx.api, advance, pos, wrap, attrs, listeners, setWrap };
  }
  const overlaps = (p, size, t) => !(p[0] + size <= t.left || p[0] >= t.right || p[1] + size <= t.top || p[1] >= t.bottom);

  // Desktop: emblem is pinned to the right edge of the target.
  {
    const env = makeEnv();
    const target = { getBoundingClientRect: () => rect(300, 300, 600, 160) };
    assert.equal(env.api.pointEmblemAt(target), true);
    const p = env.pos();
    assert.ok(p[0] < 900 && p[0] + 60 > 900 && p[0] > 860, "emblem straddles the right border on desktop: " + p);
    assert.equal(env.attrs["data-compass-pointing"], "true");

    // Moves on to the next target as the answer moves through its points.
    const next = { getBoundingClientRect: () => rect(300, 520, 600, 120) };
    env.api.pointEmblemAt(next);
    const q = env.pos();
    assert.ok(q[0] < 900 && q[0] + 60 > 900 && q[1] + 60 > 520 && q[1] < 640, "emblem is pinned to the second target");
    assert.notDeepEqual(q, p, "emblem moved to the next target");

    // Idle return: still out before 7s, home after.
    env.api.scheduleEmblemIdleReturn();
    env.advance(6900);
    assert.equal(env.api.isOut(), true, "stays out until the idle timeout");
    env.advance(200);
    assert.equal(env.api.isOut(), false, "returns after 7s idle");
    env.advance(800);
    assert.equal(env.wrap.style.left, "", "inline position cleared so it rests in its minimized spot");
    assert.equal(env.attrs["data-docked"], undefined);
    assert.equal(env.api.EMBLEM_IDLE_RETURN_MS, 7000);
  }

  // Mobile 390px: emblem sits on the top-right corner.
  {
    const env = makeEnv({ vw: 390, vh: 844 });
    const t = rect(16, 300, 358, 300);
    env.api.pointEmblemAt({ getBoundingClientRect: () => t });
    const p = env.pos();
    assert.ok(p[1] < t.top && p[1] + 60 > t.top, "mobile emblem sits on the top border: " + p);
    assert.ok(p[0] < t.right && p[0] + 60 > t.right, "mobile emblem sits on the right corner: " + p);
    assert.ok(p[0] >= 0 && p[0] + 40 <= 390, "mobile emblem stays inside the viewport");

    const desktopEnv = makeEnv();
    const panelRect = rect(159, 32, 952, 736);
    const panel = { hidden: false, getBoundingClientRect: () => panelRect };
    const files = rect(368, 369, 718, 165);
    const pinned = desktopEnv.api.emblemPointPosition(files, 1280, 800, { closest: (sel) => sel.includes("#modal-panel") ? panel : null });
    assert.ok(pinned.left >= panelRect.left && pinned.left + 60 <= panelRect.right, "emblem stays inside the profile panel: " + JSON.stringify(pinned));
    assert.ok(pinned.left < files.right && pinned.left + 60 > files.right, "emblem touches the highlighted border");
  }

  // Answer banner at the top is avoided.
  {
    const env = makeEnv({ vw: 390, vh: 844, avoid: [{ sel: ".pdx-co-glimpse", r: rect(8, 0, 374, 150) }] });
    const t = rect(16, 120, 358, 200);
    env.api.pointEmblemAt({ getBoundingClientRect: () => t });
    const p = env.pos();
    assert.ok(p[1] >= 150, "emblem stays below the answer banner: " + p);
  }

  // Reduced motion: jumps (no transition) instead of gliding.
  {
    const env = makeEnv({ reduced: true });
    env.api.pointEmblemAt({ getBoundingClientRect: () => rect(300, 300, 600, 160) });
    assert.equal(env.wrap.style.transition, "none");
  }

  // Visitor scroll / tap / typing sends it home right away.
  {
    const env = makeEnv();
    env.api.pointEmblemAt({ getBoundingClientRect: () => rect(300, 300, 600, 160) });
    const wheel = env.listeners.find(([t]) => t === "wheel");
    assert.ok(wheel, "wheel listener bound");
    wheel[1]({});
    assert.equal(env.api.isOut(), false, "user scroll returns the emblem home");
    // After the visitor takes over, it does not fly out again until a new answer.
    assert.equal(env.api.pointEmblemAt({ getBoundingClientRect: () => rect(300, 300, 600, 160) }), false);
    env.api.setDismissed(false);
    assert.equal(env.api.pointEmblemAt({ getBoundingClientRect: () => rect(300, 300, 600, 160) }), true, "a new answer flies out again");
    const tap = env.listeners.find(([t]) => t === "pointerdown");
    tap[1]({ target: { nodeType: 1 } });
    assert.equal(env.api.isOut(), false, "user tap returns the emblem home");
    env.api.setDismissed(false);
    env.api.pointEmblemAt({ getBoundingClientRect: () => rect(300, 300, 600, 160) });
    const key = env.listeners.find(([t]) => t === "keydown");
    key[1]({ key: "a" });
    assert.equal(env.api.isOut(), false, "typing returns the emblem home");
  }

});


await test("Full guided answer returns home after idle and stays home despite layout tracking", async () => {
  const vm = await import("node:vm");
  const js = read("compass-overlay.js");
  const slice = (start, end) => {
    const a = js.indexOf(start), b = js.indexOf(end, a + start.length);
    assert.ok(a >= 0 && b > a, start);
    return js.slice(a, b);
  };
  const fn = (name) => {
    const a = js.indexOf("  function " + name + "(");
    assert.ok(a >= 0, name);
    return js.slice(a, js.indexOf("\n  }\n", a) + 4);
  };
  const source = [
    slice("  var EMBLEM_IDLE_RETURN_MS = 7000;", "  function isSafeWalkthroughTapTarget(el) {"),
    slice("  var GUIDED_ANSWER_KEY =", "  function executeGuidedAnswer("),
    fn("undock"), fn("clearHighlight"), fn("highlightTarget"), fn("dockBeside"),
  ].join("\n");

  function env() {
    let now = 100000;
    let seq = 0;
    const timers = new Map();
    const listeners = [];
    const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
    const classes = () => {
      const set = new Set();
      return { add: (...x) => x.forEach(v => set.add(v)), remove: (...x) => x.forEach(v => set.delete(v)), contains: x => set.has(x), toggle() {} };
    };
    const element = (r) => ({
      style: {}, attributes: {}, classList: classes(), nodeType: 1, hidden: false, parentNode: null,
      getBoundingClientRect: () => r, offsetWidth: r.width, offsetHeight: r.height,
      setAttribute(k, v) { this.attributes[k] = String(v); },
      getAttribute(k) { return k in this.attributes ? this.attributes[k] : null; },
      removeAttribute(k) { delete this.attributes[k]; },
      contains() { return false; },
      scrollIntoView() {},
      addEventListener(t, f) { listeners.push({ owner: "element", t, f }); },
      removeEventListener() {},
    });
    const target = element(rect(300, 300, 600, 160));
    const target2 = element(rect(300, 480, 600, 120));
    const wrap = element(rect(1200, 700, 60, 60));
    const orb = element(rect(1200, 700, 60, 60));
    const rootEl = element(rect(1200, 700, 60, 60));
    const body = element(rect(0, 0, 1280, 800));
    const record = (owner) => ({
      addEventListener(t, f) { listeners.push({ owner, t, f }); },
      removeEventListener(t, f) { for (let i = listeners.length - 1; i >= 0; i--) if (listeners[i].owner === owner && listeners[i].t === t && listeners[i].f === f) listeners.splice(i, 1); },
    });
    let selected = target;
    const doc = {
      ...record("doc"), body, documentElement: element(rect(0, 0, 1280, 800)),
      contains: () => true,
      querySelectorAll: () => [],
      querySelector: () => selected,
      createElement: () => element(rect(0, 0, 100, 20)),
      getElementById: () => null,
    };
    body.appendChild = () => {};
    const addTimer = (f, ms = 0) => { const id = ++seq; timers.set(id, { f, at: now + Number(ms || 0) }); return id; };
    const root = {
      ...record("root"), innerWidth: 1280, innerHeight: 800, pageYOffset: 0,
      getComputedStyle: () => ({ display: "block", visibility: "visible", overflowY: "visible" }),
      requestAnimationFrame: f => addTimer(f, 16),
      cancelAnimationFrame: id => timers.delete(id),
      scrollTo() {},
    };
    class FakeDate extends Date { static now() { return now; } }
    FakeDate.now = () => now;
    const noop = () => {};
    const ctx = {
      console, doc, root, Date: FakeDate,
      ui: { root: rootEl, orbWrap: wrap, orb },
      setTimeout: addTimer, clearTimeout: id => timers.delete(id),
      requestAnimationFrame: root.requestAnimationFrame,
      introActive: false, dockTarget: null, dockScrollY: 0, programmaticScrollUntil: 0,
      highlightEl: null, pillEl: null, pillTarget: null,
      prefersReducedMotion: () => false,
      readSettings: () => ({ roamingMode: "roam" }),
      visible: el => !!el,
      handsFreeOpenAncestors: noop, dismissBlockingWelcomeForPageNav: noop, collapseCompassPanelForPageNav: noop,
      voiceMuted: () => true, setTopStripLine: noop, setGlimpse: noop, speak: noop, afterSpokenReply: noop,
      aimNeedleAt: noop, setNeedle: noop, clearFocusEasing: noop, triggerScaleFocusEasing: noop,
      clearPointAndTeach: noop, lookAtElement: noop, blinkEye: noop, placePill: noop,
      describeTarget: () => "Record",
    };
    vm.createContext(ctx);
    vm.runInContext(source + "\nthis.api={runGuidedAnswerPlan,isOut:()=>emblemOut};", ctx);
    const advance = (ms) => {
      const end = now + ms;
      for (let guard = 0; guard < 10000; guard++) {
        let next = null;
        for (const [id, t] of timers) if (t.at <= end && (!next || t.at < next[1].at)) next = [id, t];
        if (!next) break;
        now = Math.max(now, next[1].at);
        timers.delete(next[0]);
        next[1].f();
      }
      now = end;
    };
    const fire = (t, ev = {}) => { for (const l of [...listeners]) if (l.t === t && listeners.includes(l)) l.f(ev); };
    const start = () => {
      selected = target;
      ctx.api.runGuidedAnswerPlan({ steps: [{ id: "one", label: "Record", selectors: ["#record"], caption: "Here is the record." }], followup: "Want to see more?" }, "Here is the record.", false);
    };
    return { ctx, advance, fire, start, wrap, rootEl, target2, select: e => { selected = e; } };
  }

  for (const action of ["idle", "wheel", "pointerdown", "keydown"]) {
    const e = env();
    e.start();
    e.advance(500);
    assert.equal(e.ctx.api.isOut(), true, action + ": emblem flies out");
    if (action === "idle") {
      e.advance(2800);
      assert.equal(e.rootEl.getAttribute("data-compass-guided"), "done");
      assert.equal(e.ctx.api.isOut(), true, "remains beside target right after the answer");
      e.advance(5000);
      assert.equal(e.ctx.api.isOut(), true, "does not return before the idle timeout");
      e.advance(4000);
    } else {
      e.fire(action, action === "keydown" ? { key: "a" } : { target: e.target2 });
      e.advance(1000);
    }
    assert.equal(e.ctx.api.isOut(), false, action + ": emblem returns home");
    e.fire("scroll", { target: e.ctx.doc });
    e.fire("resize");
    e.advance(10000);
    assert.equal(e.ctx.api.isOut(), false, action + ": tracking must not launch the emblem again");
    assert.equal(e.rootEl.getAttribute("data-docked"), null, action + ": dock attributes cleared");
    assert.equal(e.rootEl.getAttribute("data-compass-pointing"), null);
    assert.equal(e.wrap.style.left, "");

    e.start();
    e.advance(500);
    assert.equal(e.ctx.api.isOut(), true, action + ": a new answer flies out again");
  }
});

console.log("\n" + passed + " passed, 0 failed");
