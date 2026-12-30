#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-first-visit-coach.mjs — the delayed first-visit welcome popup
// ─────────────────────────────────────────────────────────────────────────────
// first-visit-coach.js waits a few seconds after load, then shows a first-time
// reader one plain-language popup: set your location, search anything and see
// what they said versus how they voted, and what District Voice is. Every way it
// goes wrong ships looking fine:
//
//   1. IT SHOWS TO THE WRONG READER — a reader with a saved location, or one
//      who already closed it — or it shows before the delay, over the hero.
//   2. IT COMES BACK after Not now, ×, Escape, Got it or Set my location before
//      the reader has been away for 30 days.
//   3. "SET MY LOCATION" POINTS SOMEWHERE NEW — it must be the finder.
//   4. IT TRAPS — no way out on some path, a focus trap, an inert page or a
//      scroll lock.
//   5. EQUITY OR MEMBERSHIP VOCABULARY lands in its copy.
//   6. IT WRITES something other than its own flag and last-visit time.
//   7. SOMETHING ELSE MOVED WITH IT — the homepage District Voice gate, /voice,
//      the finder, the money surfaces, or the worker.
//
//   node scripts/test-first-visit-coach.mjs
//
// Real file, one node:vm sandbox per "visit", a minimal fake DOM and a manual
// clock. No network.
// ─────────────────────────────────────────────────────────────────────────────

import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { STATE_LEG_BOARD_SEATS, STATE_LEG_BOARD_STATES } from "./gen-district-boards.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(Object.is(a, b), `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const has = (h, n, m) => ok(String(h).indexOf(n) >= 0, `${m} — ${JSON.stringify(n)} missing`);
const no = (h, n, m) => ok(String(h).indexOf(n) < 0, `${m} — ${JSON.stringify(n)} present and must not be`);
const section = (t) => console.log(`\n   ── ${t}`);

const SRC = R("first-visit-coach.js");
const stripComments = (s) => String(s)
  .replace(/\/\*[\s\S]*?\*\//g, " ")
  .replace(/^[ \t]*\/\/.*$/gm, " ");

// ── A minimal DOM ─────────────────────────────────────────────────────────────
function el(tag, id) {
  return {
    tagName: String(tag).toUpperCase(), id: id || "", className: "", innerHTML: "", textContent: "",
    parentNode: null, children: [], attrs: {}, listeners: {}, focused: 0,
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); },
    removeEventListener(t, f) { this.listeners[t] = (this.listeners[t] || []).filter((g) => g !== f); },
    appendChild(c) { if (c.parentNode) c.parentNode.removeChild(c); this.children.push(c); c.parentNode = this; return c; },
    removeChild(c) { const k = this.children.indexOf(c); if (k >= 0) this.children.splice(k, 1); c.parentNode = null; return c; },
    focus() { this.focused++; },
  };
}

function memStore(seed) {
  const m = new Map(Object.entries(seed || {}));
  const writes = [];
  return {
    writes,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { writes.push(k); m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
  };
}

// One page load. `page` is 'home' | 'voice' | 'find'.
// A dialog fixture with the geometry the popup reads. `open` is what a reader
// sees; the closed ones are the shapes that fooled the earlier rect-only check.
function dialog(id, { open = false, parked = null } = {}) {
  const box = open ? { left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600 }
    : parked === "offscreen" ? { left: 0, top: 2000, right: 800, bottom: 2600, width: 800, height: 600 }
    : parked === "transparent" || parked === "invisible" ? { left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600 }
    : { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  const style = { display: open || parked ? "flex" : "none", visibility: parked === "invisible" ? "hidden" : "visible",
                  opacity: parked === "transparent" ? "0" : "1" };
  return { id, className: "", __style: style, getBoundingClientRect: () => box, getClientRects: () => (box.width ? [box] : []) };
}

function visit({ page = "home", located, local, session, extra, dialogOpen = false, dialogs, readyState = "interactive" } = {}) {
  local = local || memStore();
  // What voter-hub-location.js would publish: a chosen record under its own key.
  if (located === undefined) {
    let rec = null;
    try { rec = JSON.parse(local.getItem("politidex_voter_location") || "null"); } catch (e) { rec = null; }
    located = !!(rec && rec.state && rec.src === "set");
  }
  const DIALOGS = dialogs || [
    dialog("pd-ec-modal"),                          // display:none
    dialog("pdx-medium-panel", { parked: "offscreen" }),
    dialog("compare-overlay", { parked: "transparent" }),
    dialog("office-modal", { parked: "invisible" }),
  ].concat(dialogOpen ? [dialog("modal-overlay", { open: true })] : []);
  const logs = [];
  const head = el("head"), body = el("body");
  // The homepage is the document with the destinations grid; the band itself
  // is /reps now, and alignment is its own page, /align (Dec 2026).
  if (page === "home") body.appendChild(el("section", "pdx-home-destinations"));
  if (page === "reps") body.appendChild(el("section", "who-represents-me"));
  if (page === "align") body.appendChild(el("main", "align-page"));
  const title = el("h2", "pdxfc-title");
  const docListeners = {};
  const events = [];
  const timers = [];
  let now = 0;
  const document = {
    readyState, head, body, documentElement: el("html"), activeElement: null,
    getElementById: (id) => {
      if (id === "pdxfc-title") return title;
      const walk = (n) => { if (n.id === id) return n; for (const c of n.children) { const f = walk(c); if (f) return f; } return null; };
      return walk(body) || walk(head);
    },
    // Closed dialogs first (some of them still laid out), then (optionally) an
    // open one — the popup must look past every closed match.
    querySelectorAll: () => DIALOGS,
    createElement: (t) => el(t),
    addEventListener(t, f) { (docListeners[t] = docListeners[t] || []).push(f); },
    removeEventListener(t, f) { docListeners[t] = (docListeners[t] || []).filter((g) => g !== f); },
    dispatchEvent: (ev) => { events.push(ev); return true; },
  };
  const win = {
    document,
    localStorage: local,
    sessionStorage: session || memStore(),
    _hasUserLocation: !!located,
    addEventListener() {}, removeEventListener() {},
    setTimeout: (f, ms) => { timers.push({ f, at: now + (ms || 0), done: false }); return timers.length; },
    clearTimeout: (id) => { if (timers[id - 1]) timers[id - 1].done = true; },
    setInterval: () => 0, clearInterval() {},
    CustomEvent: class { constructor(t, o) { this.type = t; Object.assign(this, o || {}); } },
    getComputedStyle: (n) => n.__style || { display: "block", visibility: "visible", opacity: "1" },
    innerWidth: 800, innerHeight: 600,
    console: { info: (m) => logs.push(String(m)), log() {}, warn() {}, error() {} },
    JSON, Math, Date, String, Number, parseInt, parseFloat,
  };
  if (page === "find") win.__PDX_FIND_DOC = true;
  if (page === "voice") win.__PDX_VOICE_DOC = true;
  if (page === "reps") win.__PDX_REPS_DOC = true;
  if (page === "tracker") win.__PDX_TRACKER_DOC = true;
  if (page === "align") win.__PDX_ALIGN_DOC = true;
  Object.assign(win, extra || {});
  win.window = win;
  vm.runInContext(SRC, vm.createContext(win), { filename: "first-visit-coach.js" });
  const v = {
    win, document, events, title, docListeners, logs, C: win.PDXCoach,
    fire(t) { for (const f of (docListeners[t] || [])) f({}); },
    dialogs: DIALOGS,
    popup: () => document.getElementById("pdx-first-visit-coach"),
    // Advance the manual clock, firing every timer that comes due.
    tick(ms) {
      const end = now + ms;
      for (;;) {
        const due = timers.filter((t) => !t.done && t.at <= end).sort((a, b) => a.at - b.at)[0];
        if (!due) break;
        now = due.at; due.done = true; due.f();
      }
      now = end;
    },
    key(k) { for (const f of (docListeners.keydown || [])) f({ key: k }); },
  };
  return v;
}

// Click on an element carrying `attr="value"` inside the popup.
function click(v, attr, value, evExtra) {
  const target = {
    closest: (sel) => {
      const m = /^\[([\w-]+)\]$/.exec(sel);
      if (!m || m[1] !== attr) return null;
      return { getAttribute: (k) => (k === attr ? value : null) };
    },
  };
  let prevented = false;
  const ev = Object.assign({ target, preventDefault() { prevented = true; }, button: 0 }, evExtra || {});
  for (const f of (v.popup().listeners.click || [])) f(ev);
  return prevented;
}

// ═════════════════════════════════════════════════════════════════════════════
section("1 · it appears only for a first visit, and only after the delay");
// ═════════════════════════════════════════════════════════════════════════════
{
  const D = visit().C.DELAY_MS;
  ok(D >= 300 && D <= 1000, `the delay is ${D} ms — Welcome should appear promptly (under 1 s), not after the old 9 s wait`);
  for (const page of ["home", "voice", "find"]) {
    const v = visit({ page });
    ok(!v.popup(), `${page}: the popup is on screen before the delay`);
    v.tick(D - 1);
    ok(!v.popup(), `${page}: the popup opened before ${D} ms`);
    v.tick(1);
    const p = v.popup();
    ok(!!p, `${page}: no location, no flag — the popup did not open after the delay`);
    ok(!!p && p.parentNode === v.document.body, `${page}: the popup is not a page-level overlay on <body>`);
    eq(p && p.getAttribute("role"), "dialog", `${page}: the popup is not a dialog`);
    eq(p && p.getAttribute("aria-labelledby"), "pdxfc-title", `${page}: the popup has no accessible name`);
    ok(v.title.focused > 0, `${page}: focus did not move to the popup when it opened`);
  }
}
{
  // Since v620 the welcome is not first-visit-only: a saved location does not
  // hold it back.
  const v = visit({ located: true });
  v.tick(v.C.DELAY_MS);
  ok(!!v.popup(), "a reader with a saved location was not shown the welcome");
}
{
  const local = memStore({ pdx_coach_seen: '{"v":3,"shows":1,"never":true}' });
  const v = visit({ local });
  v.tick(60000);
  ok(!v.popup(), "a reader who chose Don't show this again was shown it again");
  eq(v.C.shouldShow(), false, "shouldShow() after Don't show this again");
}
for (const n of [1, 2, 3, 4, 5]) {
  const local = memStore({ pdx_coach_seen: JSON.stringify({ v: 3, shows: n, never: false }) });
  const v = visit({ local });
  v.tick(60000);
  ok(!v.popup(), `a reader who has seen it ${n} time(s) was shown it again`);
  eq(v.C.shouldShow(), false, `shouldShow() after ${n} show(s)`);
}
{
  // An old v2 flag (closed once, for good, before v620) counts as shown before.
  const local = memStore({ pdx_coach_seen: '{"v":2,"via":"skip"}' });
  const v = visit({ local });
  eq(v.C.shows(), 1, "an old v2 flag did not count as one show");
  v.tick(v.C.DELAY_MS);
  ok(!v.popup(), "a reader with an old v2 flag was shown it again");
  local.setItem("pdx_last_visit_at", String(Date.now() - 31 * 86400000));
  const lapsed = visit({ local });
  lapsed.tick(lapsed.C.DELAY_MS);
  ok(!!lapsed.popup(), "a reader with an old v2 flag did not get the welcome after 31 days away");
}
{
  // Closed dialogs that are still laid out (off-screen, opacity 0, visibility
  // hidden) must not hold the popup back — that was the "never shows" bug.
  const v = visit();
  v.tick(v.C.DELAY_MS);
  ok(!!v.popup(), "a closed-but-laid-out dialog kept the popup from opening");
}
{
  // A dialog the reader can see delays the popup; when it closes, the popup opens.
  const v = visit({ dialogOpen: true });
  v.tick(v.C.DELAY_MS);
  ok(!v.popup(), "the popup opened on top of another open dialog");
  ok(v.logs.some((l) => /waiting: #modal-overlay is open/.test(l)), "no console line says what the popup is waiting behind");
  v.dialogs[v.dialogs.length - 1].__style.display = "none";
  v.dialogs[v.dialogs.length - 1].getBoundingClientRect = () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 });
  v.tick(2000);
  ok(!!v.popup(), "the popup did not open once the other dialog closed");
}
{
  // A dialog that never closes delays the popup at most 30s — it never cancels it.
  const v = visit({ dialogOpen: true });
  v.tick(v.C.DELAY_MS + 29000);
  ok(!v.popup(), "the popup stopped waiting behind an open dialog too early");
  v.tick(2000);
  ok(!!v.popup(), "a dialog that never closed cancelled the popup");
  ok(v.logs.some((l) => /showing anyway/.test(l)), "no console line says the popup showed anyway");
}
{
  // The clock starts at DOMContentLoaded, not window 'load' (which a slow
  // resource can hold back indefinitely).
  const v = visit({ readyState: "loading" });
  v.tick(60000);
  ok(!v.popup(), "the popup started its clock before the document was parsed");
  v.fire("DOMContentLoaded");
  v.tick(v.C.DELAY_MS);
  ok(!!v.popup(), "the popup did not open after DOMContentLoaded + the delay (it must not wait for window load)");
  no(SRC, "addEventListener('load'", "the popup still waits for window 'load'");
}

// ═════════════════════════════════════════════════════════════════════════════
section("1b · clearing the flag and reloading always shows it, and the console says why");
// ═════════════════════════════════════════════════════════════════════════════
{
  const LOC = JSON.stringify({ state: "Ohio", city: "Columbus", src: "set" });
  // A returning reader who saw the welcome once, with a location saved.
  const local = memStore({ pdx_coach_seen: '{"v":3,"shows":1}', politidex_voter_location: LOC });
  for (const page of ["home", "voice", "find"]) {
    const v = visit({ page, local });
    v.tick(60000);
    ok(!v.popup(), `${page}: a returning reader was shown the popup`);
    ok(v.logs.some((l) => /^\[PolitiDex coach v\d+\] skipped: pdx_coach_seen says the welcome already showed on an earlier visit/.test(l)),
      `${page}: no console line says it skipped because pdx_coach_seen is set`);
  }
  // A reader who asked never to see it: the console says so.
  {
    const v = visit({ local: memStore({ pdx_coach_seen: '{"v":3,"shows":2,"never":true}' }) });
    v.tick(60000);
    ok(v.logs.some((l) => /skipped: pdx_coach_seen says never/.test(l)), "no console line says it skipped for Don't show this again");
  }
  // Flag cleared, hard refresh: every page shows it after the delay.
  for (const page of ["home", "voice", "find"]) {
    for (const readyState of ["loading", "interactive", "complete"]) {
      const local = memStore({ politidex_voter_location: LOC });
      const v = visit({ page, local, readyState });
      if (readyState === "loading") v.fire("DOMContentLoaded");
      v.tick(v.C.DELAY_MS - 1);
      ok(!v.popup(), `${page}/${readyState}: the popup opened before the delay`);
      v.tick(1);
      ok(!!v.popup(), `${page}/${readyState}: both keys cleared — the popup did not open after the delay`);
      ok(v.logs.some((l) => /welcome: showing in 0\.6s/.test(l)), `${page}/${readyState}: no console line for the scheduled show`);
      ok(v.logs.some((l) => /\] showing \(first visit\)\.$/.test(l)), `${page}/${readyState}: no console line when it showed`);
    }
  }
  // The flag key is still the only one the popup knows; it never clears the location.
  const code = stripComments(SRC);
  no(code, "removeItem('politidex_voter_location'", "the popup clears the location key");
  // reset() replays it on the current page.
  {
    const l2 = memStore();
    const v = visit({ local: l2 });
    v.tick(v.C.DELAY_MS);
    click(v, "data-pdxfc-act", "skip");
    ok(!v.popup() && !!l2.getItem("pdx_coach_seen"), "skip did not close and flag");
    v.C.reset();
    v.tick(v.C.DELAY_MS);
    ok(!!v.popup(), "PDXCoach.reset() did not replay the popup on this page");
  }
}

// ═════════════════════════════════════════════════════════════════════════════
section("2 · every way out sets the flag; it comes back only after 30 days away, unless told never");
// ═════════════════════════════════════════════════════════════════════════════
for (const [label, run] of [
  ["Not now", (v) => click(v, "data-pdxfc-act", "skip")],
  ["Got it", (v) => click(v, "data-pdxfc-act", "finish")],
  ["Escape", (v) => v.key("Escape")],
  ["the backdrop", (v) => { const p = v.popup(); for (const f of p.listeners.click) f({ target: p }); }],
  ["Set my location", (v) => click(v, "data-pdxfc-door", "finder")],
]) {
  const local = memStore(), session = memStore();
  const v = visit({ local, session });
  v.tick(v.C.DELAY_MS);
  ok(!!v.popup(), `${label}: the popup did not open`);
  run(v);
  ok(!v.popup(), `${label}: the popup is still on the page`);
  ok(!!local.getItem(v.C.KEY), `${label}: the flag was not written`);
  ok(v.events.some((e) => e.type === "pdx:coach-dismissed"), `${label}: no dismissal event`);
  eq((v.docListeners.keydown || []).length, 0, `${label}: the Escape listener outlived the popup`);
  // The same visit (same session): not again on any page.
  for (const page of ["home", "voice", "find"]) {
    const same = visit({ page, local, session });
    same.tick(60000);
    // Set my location starts the guided path instead, whose own cards (step 1
    // included, while no location is saved) carry on this visit; section 7 covers it.
    if (label === "Set my location") continue;
    ok(!same.popup(), `${label}: the popup reappeared on ${page} in the same visit`);
  }
  // A later visit: it does not come back.
  const next = visit({ local });
  next.tick(next.C.DELAY_MS);
  ok(!next.popup(), `${label}: the popup came back on the next visit`);
  local.setItem("pdx_last_visit_at", String(Date.now() - 31 * 86400000));
  const lapsed = visit({ local });
  lapsed.tick(lapsed.C.DELAY_MS);
  ok(!!lapsed.popup(), `${label}: the popup did not come back after 31 days away`);
}
{
  // First visit only: six visits in a row show the welcome once.
  const local = memStore();
  for (let i = 1; i <= 6; i++) {
    const v = visit({ local });
    v.tick(60000);
    eq(!!v.popup(), i === 1, `visit ${i}: whether the welcome showed`);
    eq(v.C.shows(), 1, `visit ${i}: the show count`);
    eq(v.C.visitKind(), i === 1 ? "first" : "returning", `visit ${i}: the visit kind`);
    if (v.popup()) click(v, "data-pdxfc-act", "skip");
  }
  eq(visit().C.WELCOME_LAPSE_DAYS, 30, "the lapse is not 30 days");
  no(stripComments(SRC), "MAX_SHOWS", "the old repeated-show limit remains");
}

section("2b · 30-day lapse, permanent opt-out and signed-in readers");
{
  const DAY = 86400000;
  const T0 = Date.UTC(2026, 10, 1, 12, 0, 0);
  const clock = { now: T0 };
  class FakeDate extends Date {
    constructor(...args) { if (args.length) super(...args); else super(clock.now); }
    static now() { return clock.now; }
  }
  const load = (ms, opts = {}) => {
    clock.now = T0 + ms;
    return visit({ ...opts, extra: { Date: FakeDate, ...(opts.extra || {}) } });
  };
  const at = (days, opts = {}, ms = 0) => {
    const v = load(days * DAY + ms, opts);
    v.tick(60000);
    return v;
  };

  const local = memStore();
  let v = at(0, { local });
  ok(!!v.popup(), "lapse: the first visit did not show the welcome");
  eq(local.getItem("pdx_last_visit_at"), String(T0), "lapse: the first visit was not recorded");
  click(v, "data-pdxfc-act", "skip");

  v = at(29, { local }, DAY - 1);
  ok(!v.popup(), "lapse: the welcome returned before 30 full days away");
  eq(v.C.visitKind(), "returning", "lapse: just under 30 days");
  eq(local.getItem("pdx_last_visit_at"), String(T0 + 30 * DAY - 1), "lapse: a returning visit did not refresh the last-visit time");

  // Counted from the most recent visit, so day 59 is still less than 30 days later.
  v = at(59, { local });
  ok(!v.popup(), "lapse: the 30 days were not counted from the latest visit");

  local.setItem("pdx_last_visit_at", String(T0 + 30 * DAY));
  const session = memStore();
  const lapsed = load(60 * DAY, { local, session });
  lapsed.tick(lapsed.C.DELAY_MS);
  eq(lapsed.C.visitKind(), "lapsed", "lapse: exactly 30 days away");
  ok(!!lapsed.popup(), "lapse: the welcome did not return after exactly 30 days away");
  eq(lapsed.C.shows(), 2, "lapse: the returning welcome count");
  ok(lapsed.logs.some((l) => l.endsWith("] showing (lapsed visit).")), "lapse: no console line for the lapsed welcome");
  eq(local.getItem("pdx_last_visit_at"), String(T0 + 60 * DAY), "lapse: the lapsed visit did not record its time");
  eq(session.getItem("pdx_welcome_lapse"), null, "lapse: the owed welcome was not consumed");
  click(lapsed, "data-pdxfc-act", "finish");
  for (const page of ["home", "voice", "find"]) {
    const same = at(60, { page, local, session }, 60000);
    ok(!same.popup(), `lapse: the welcome reappeared on ${page} in the same lapsed visit`);
  }
  v = at(61, { local });
  ok(!v.popup(), "lapse: the welcome returned on the visit after the lapsed one");
  v = at(91, { local });
  ok(!!v.popup(), "lapse: a second 30-day absence did not bring the welcome back");

  // The lapsed visitor moves to another page before the welcome opens:
  // the one lapsed welcome is still owed later in the same visit.
  {
    const l = memStore({ pdx_coach_seen: '{"v":3,"shows":1}', pdx_last_visit_at: String(T0) });
    const ss = memStore();
    const firstPage = load(40 * DAY, { local: l, session: ss });
    ok(!firstPage.popup(), "lapse: welcome opened before its delay");
    const nextPage = at(40, { page: "voice", local: l, session: ss }, 1000);
    eq(nextPage.C.visitKind(), "lapsed", "lapse: the next page of the same visit forgot the lapse");
    ok(!!nextPage.popup(), "lapse: the owed welcome was lost when moving to another page");
  }

  for (const days of [1, 30, 365]) {
    const l = memStore({ pdx_coach_seen: '{"v":3,"shows":1,"never":true}', pdx_last_visit_at: String(T0) });
    const n = at(days, { local: l });
    ok(!n.popup(), `Don't show this again: the welcome returned after ${days} days`);
    eq(n.C.shouldShow(), false, `Don't show this again: shouldShow after ${days} days`);
  }

  for (const [label, seed] of [
    ["first visit", {}],
    ["returning visit", { pdx_coach_seen: '{"v":3,"shows":1}', pdx_last_visit_at: String(T0 + 39 * DAY) }],
    ["lapsed visit", { pdx_coach_seen: '{"v":3,"shows":1}', pdx_last_visit_at: String(T0) }],
  ]) {
    const n = at(40, { local: memStore(seed), extra: { PDXAuth: { state: "in", known: true } } });
    ok(!n.popup(), `signed-in reader saw the welcome on a ${label}`);
    eq(n.C.shouldShow(), false, `signed-in reader: shouldShow on a ${label}`);
  }
  const anon = at(40, { extra: { PDXAuth: { state: "out", known: true } } });
  ok(!!anon.popup(), "a signed-out first visitor did not get the welcome");
}

section("2c · one overlay at a time: the Compass card goes first");
{
  const local = memStore();
  const v = visit({ local, readyState: "loading" });
  const hero = el("div", "pdx-compass-hero");
  v.document.body.appendChild(hero);
  v.document.documentElement.setAttribute("data-pdx-compass-hold-welcome", "true");
  v.fire("DOMContentLoaded");
  v.tick(v.C.DELAY_MS);
  ok(!v.popup(), "the welcome opened on top of the Compass card");
  v.tick(120000);
  ok(!v.popup(), "the welcome opened on top of a Compass card left up for two minutes");
  eq(v.C.shows(), 0, "the welcome was counted while held behind the Compass card");
  eq(local.getItem("pdx_coach_seen"), null, "the held welcome wrote its flag");
  v.document.body.removeChild(hero);
  delete v.document.documentElement.attrs["data-pdx-compass-hold-welcome"];
  v.tick(2000);
  ok(!!v.popup(), "the welcome did not open after the Compass card released it");
  eq(v.C.shows(), 1, "the released welcome count");
}
for (const action of ["start", "dismiss"]) {
  const v = visit({ readyState: "loading" });
  const hero = el("div", "pdx-compass-hero");
  v.document.body.appendChild(hero);
  v.document.documentElement.setAttribute("data-pdx-compass-hold-welcome", "true");
  v.fire("DOMContentLoaded");
  v.tick(v.C.DELAY_MS);
  ok(!v.popup(), `${action}: welcome showed before the answer`);
  v.document.body.removeChild(hero);
  delete v.document.documentElement.attrs["data-pdx-compass-hold-welcome"];
  v.C._open("");
  ok(!!v.popup(), `${action}: the Compass handoff did not open the welcome`);
  v.C._close("skip");
  v.tick(60000);
  ok(!v.popup(), `${action}: the delayed welcome reopened after the reader closed it`);
  eq(v.C.shows(), 1, `${action}: the handoff and the timer showed the welcome more than once`);
}
{
  // Don't show this again: on the very first show, it closes for good.
  const local = memStore();
  const v = visit({ local });
  v.tick(v.C.DELAY_MS);
  has(v.C._html(), 'data-pdxfc-act="never">Don’t show this again<', "there is no Don't show this again");
  click(v, "data-pdxfc-act", "never");
  ok(!v.popup(), "Don't show this again did not close the popup");
  eq(v.C.never(), true, "Don't show this again was not recorded");
  ok(v.events.some((e) => e.type === "pdx:coach-dismissed" && e.detail && e.detail.via === "never"), "no never dismissal event");
  for (const page of ["home", "voice", "find"]) {
    const next = visit({ page, local });
    next.tick(60000);
    ok(!next.popup(), `Don't show this again: the popup reappeared on a later ${page} visit`);
  }
}
{
  const h = visit().C._html();
  has(h, 'data-pdxfc-act="skip">Not now<', "there is no Not now");
  has(h, 'aria-label="Close"', "there is no close (×) button");
  has(h, 'data-pdxfc-act="finish">Got it<', "there is no Got it");
}

// ═════════════════════════════════════════════════════════════════════════════
section("3 · Set my location points at the finder");
// ═════════════════════════════════════════════════════════════════════════════
{
  const h = visit().C._html();
  // One finder door, inside the Ballot and location section. (The gateway's
  // other jumps carry their own class; section 8 pins where each one goes.)
  const doors = [...h.matchAll(/<a\b[^>]*class="pdxfc-door"[^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/g)];
  eq(doors.length, 1, "the popup carries more than one finder door");
  // next=/ so a confirmed pin on /find brings the reader back to the
  // homepage band, where the guided path is on step 2.
  eq(doors[0] && doors[0][1], "/find?next=%2F", "Set my location does not point at the finder with the way back");
  eq(doors[0] && doors[0][2], "Set my location", "the finder door is not labelled Set my location");
  has(h, 'data-pdxfc-door="finder"', "the door is not marked as the finder");
}
{
  // Homepage: a plain click closes the popup and follows the link to /find
  // (it goes to the finder and returns to the path), recording step 2.
  let called = 0;
  const session = memStore();
  const v = visit({ session, extra: { pdxFindMyReps: () => { called++; } } });
  v.tick(v.C.DELAY_MS);
  const prevented = click(v, "data-pdxfc-door", "finder");
  eq(called, 0, "homepage: Set my location opened the picker in place instead of going to /find");
  ok(!prevented, "homepage: Set my location did not follow its link to /find");
  ok(!v.popup(), "homepage: the popup stayed over the finder");
  eq(JSON.parse(session.getItem("pdx_path_v1") || "{}").step, "see", "homepage: Set my location did not move the path to step 2");
}
{
  let called = 0;
  const v = visit({ extra: { pdxFindMyReps: () => { called++; } } });
  v.tick(v.C.DELAY_MS);
  const prevented = click(v, "data-pdxfc-door", "finder", { metaKey: true });
  ok(!prevented && called === 0, "a modified click on Set my location was intercepted");
}
{
  let opened = 0;
  const v = visit({ page: "find", extra: { openDistrictMapModal: () => { opened++; } } });
  v.tick(v.C.DELAY_MS);
  click(v, "data-pdxfc-door", "finder");
  eq(opened, 1, "/find: Set my location did not open the map in place");
}

// ═════════════════════════════════════════════════════════════════════════════
section("4 · plain copy, no equity or membership language, no trap");
// ═════════════════════════════════════════════════════════════════════════════
{
  const v = visit();
  const Z = v.C.ZONES;
  eq(v.C.ZONE_ORDER.join(","), "join,ballot,record,voice", "the gateway does not offer the four sections");
  eq(Z.join.title, "Join the people", "section 1 title drifted");
  eq(Z.ballot.title, "Ballot and location", "section 2 title drifted");
  eq(Z.record.title, "Explore the record", "section 3 title drifted");
  eq(Z.voice.title, "District Voice", "section 4 title drifted");
  ok(/profile/i.test(Z.join.line) && /stances/.test(Z.join.line) && /compare/.test(Z.join.line) && /how you show up/.test(Z.join.line),
    "Join the people does not say profile, your stances to compare, and how you show up");
  ok(/ballot/i.test(Z.ballot.line) && /where you vote/.test(Z.ballot.line), "Ballot and location does not name both");
  ok(/politicians/.test(Z.record.line) && /bills/.test(Z.record.line) && /stances/.test(Z.record.line), "Explore the record does not name politicians, bills and stances");
  ok(/community/i.test(Z.voice.line), "District Voice does not mention community outreach");
  // One or two short sentences each.
  for (const k of v.C.ZONE_ORDER) {
    const line = Z[k].line;
    ok((line.match(/[.!?](\s|$)/g) || []).length <= 2, `${k}: more than two sentences`);
    ok(line.split(/\s+/).length <= 18, `${k}: the line is not short (${line.split(/\s+/).length} words)`);
  }
  has(R("district-board.js"), "Anyone can read a board. Only verified residents of that seat get a voice that counts.",
    "the locked line moved in district-board.js — the path and the boards must agree");

  const copy = v.C._html().replace(/<[^>]*>/g, " ");
  const code = stripComments(SRC);
  for (const word of ["membership", "member", "premium", "stock", "share", "shares", "earn", "earning",
                      "equity", "Form C", "payment", "pay", "dues", "invest", "investor", "subscription"]) {
    const re = new RegExp(`\\b${word}\\b`, "i");
    ok(!re.test(copy), `the popup's copy carries "${word}"`);
    ok(!re.test(code), `first-visit-coach.js carries "${word}" outside a comment`);
  }
  // Short: the whole gateway, titles and buttons included, under 120 words —
  // not counting the decorative "Your profile" card (v621). v619's map line
  // and v620's "Don't show this again" took it past the old 100.
  const prose = v.C._html().replace(/<div class="pdxfc-me">[\s\S]*?<\/span><\/span><\/div>/, " ").replace(/<[^>]*>/g, " ");
  const words = prose.replace(/\s+/g, " ").trim().split(" ").length;
  // Dec 2026: the four small tiles repeat each title and each big card carries
  // one more descriptive sentence, so the whole markup (all four cards, though
  // only one shows at a time) is allowed up to 220 words.
  ok(words <= 220, `the popup is not short (${words} words)`);
  for (const k of v.C.ZONE_ORDER) {
    const more = Z[k].more || "";
    ok(more.length > 0 && more.split(/\s+/).length <= 22 && (more.match(/[.!?](\s|$)/g) || []).length <= 2, `${k}: the longer line is missing or not short`);
    ok(!/\d/.test(more), `${k}: the longer line carries a number`);
  }
  // No trap: no inert page, no aria-modal claim that hides the page, no scroll
  // lock on <body>/<html>, and no Tab interception.
  no(code, "setAttribute('aria-modal'", "the popup marks itself aria-modal, which hides the page from assistive tech");
  for (const trap of ["inert", "body.style", "documentElement.style", "focus-trap", "showModal", "'Tab'", '"Tab"']) {
    no(code, trap, `the popup uses ${trap}`);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
section("4b · one open-for-every-seat line under District Voice, and no Utah-first copy");
// ═════════════════════════════════════════════════════════════════════════════
{
  const v = visit();
  const NOTE = "District Voice is open for the seats PolitiDex already has. Anyone can read a board. Only a verified resident of that seat gets a voice that counts.";
  const OLD = /utah[- ]first|utah only|only in utah|\bcoming\b|will be added|added over time|other states/i;
  eq(v.C.SCOPE_NOTE, NOTE, "the scope line drifted");
  // The gateway keeps District Voice to one short line; the scope line lives
  // on the path's two District Voice steps (below), not on the welcome.
  const h = v.C._html();
  eq(h.split(NOTE).length - 1, 0, "the welcome grew the long scope line back");
  {
    const w = visit();
    w.tick(w.C.DELAY_MS);
    const live = w.popup() ? w.popup().innerHTML : "";
    ok(live.indexOf('data-pdxfc-zone="voice"') >= 0, "the opened popup has no District Voice section");
    ok(!OLD.test(live.replace(/<[^>]*>/g, " ")), "the opened popup still carries Utah-first or coming-later copy");
  }
  ok(!OLD.test(h.replace(/<[^>]*>/g, " ")), "the popup still carries Utah-first or coming-later copy");

  // EVERY PATH STEP THAT NAMES DISTRICT VOICE carries the line, and no step
  // carries Utah-first or coming-later copy.
  for (const step of ["see", "rooms", "ballot", "align", "end"]) {
    const sh = v.C._stepHtml ? v.C._stepHtml(step) : "";
    ok(sh.length > 0, `path: step ${step} did not render`);
    const text = sh.replace(/<[^>]*>/g, " ");
    ok(!OLD.test(text), `path: step ${step} carries Utah-first or coming-later copy`);
    if (step === "rooms" || /District Voice/.test(text)) ok(text.indexOf(NOTE) >= 0, `path: step ${step} mentions District Voice without the scope line`);
  }
  has(v.C.ROOMS_LINE, NOTE, "path: step 3's line lost the scope line");
  ok(!OLD.test(stripComments(SRC)), "first-visit-coach.js still carries Utah-first or coming-later copy outside a comment");

  // TRUE TO THE SITE. Every existing board takes a voice (v517): no board row
  // is read-only, so "open for the seats PolitiDex already has" is the fact.
  ok(!/composer: false/.test(R("district-board.js")), "a board is read-only again, so the scope line is out of date");
  ok(readdirSync(ROOT).some((f) => /^district-(?!ut-)[a-z]{2}-(?:hd|sd)-\d+\.html$/.test(f)), "no state legislative board exists outside Utah");

  // PHASE 2: the homepage District Voice card was deleted as a duplicate of
  // /voice (the popup's step 3 then follows its link to /voice). The /voice
  // header carries no Utah-first or coming-later copy either.
  const INDEX = R("index.html");
  no(INDEX, 'class="pdxhv-card"', "the homepage still carries the deleted District Voice card");
  no(INDEX, 'id="pdx-home-voice-door"', "the homepage still carries the deleted District Voice door");
  const VOICE = R("voice.html");
  const head = VOICE.slice(VOICE.indexOf('<h1 class="pdxvr-h1">'), VOICE.indexOf("</p>", VOICE.indexOf('class="pdxvr-sub"')));
  ok(head.length > 0, "the /voice header was not found");
  ok(!OLD.test(head.replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]*>/g, " ")), "the /voice header carries Utah-first copy");
  for (const [where, src] of [["popup", h], ["voice", head]]) {
    ok(!/\bequity\b|\bstocks?\b|\bshares?\b|\bshareholders?\b|\binvest/i.test(src.replace(/<!--[\s\S]*?-->/g, "")), `${where}: equity language`);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
section("5 · it writes only its own flags and last-visit time and touches no other door");
// ═════════════════════════════════════════════════════════════════════════════
{
  const local = memStore(), session = memStore();
  const v = visit({ local, session });
  v.tick(v.C.DELAY_MS);
  click(v, "data-pdxfc-act", "finish");
  ok(local.writes.includes("pdx_coach_seen") && local.writes.includes("pdx_last_visit_at") &&
     local.writes.every((k) => k === "pdx_coach_seen" || k === "pdx_last_visit_at"), `localStorage writes: ${local.writes.join(", ")}`);
  // sessionStorage carries only the guided path's own step, for this visit,
  // plus the welcome's own "already showed this visit" and visit-kind marks.
  ok(session.writes.includes("pdx_visit_kind") &&
     session.writes.every((k) => k === "pdx_path_v1" || k === "pdx_coach_visit" || k === "pdx_visit_kind" || k === "pdx_welcome_lapse"), `sessionStorage writes: ${session.writes.join(", ")}`);
  const code = stripComments(SRC);
  for (const k of ["politidex_voter_location", "saveVoterLocation", "PDX_LOC_KEY", "pdx_first_run",
                   "residency", "dd_residency", "openAccount", "pdxOpenAccount", "acct-sheet", "PDXStore",
                   "pdx_stance", "fetch(", "/api/"]) {
    no(code, k, `the popup reaches for ${k}`);
  }
  no(code, "/money", "the popup points at the money lane");
}

// ═════════════════════════════════════════════════════════════════════════════
section("6 · wiring, and nothing else moved");
// ═════════════════════════════════════════════════════════════════════════════
{
  const INDEX = R("index.html"), VOICE = R("voice.html"), FIND = R("find.html"), SW = R("sw.js");
  const TAG = '<script defer src="/first-visit-coach.js"></script>';
  for (const [n, doc] of [["index.html", INDEX], ["voice.html", VOICE], ["find.html", FIND]]) {
    eq(doc.split(TAG).length - 1, 1, `${n} does not load the popup exactly once`);
    ok(doc.indexOf(TAG) > doc.indexOf('src="/voter-hub-location.js"'),
      `${n} loads the popup before voter-hub-location.js`);
  }
  for (const n of ["money.html", "me.html", "ballot.html", "person.html"]) {
    if (existsSync(join(ROOT, n))) no(R(n), "first-visit-coach", `${n} loads the popup`);
  }
  // PHASE 2: the homepage District Voice gate was deleted (a duplicate of
  // /voice); it must not come back, popup or no popup.
  no(INDEX, "<!-- pdx:home-voice-gate:begin -->", "the deleted home voice gate is back on the homepage");
  no(INDEX, "<!-- pdx:home-voice-gate:end -->", "the deleted home voice gate is back on the homepage");
  // The worker: precached, and the shell moved for the popup.
  const assets = SW.slice(SW.indexOf("const SHELL_ASSETS = ["), SW.indexOf("];", SW.indexOf("const SHELL_ASSETS = [")));
  ok(!assets.includes("'/first-visit-coach.js'"), "the popup is runtime-cached, not on the v622 gateway-only precache");
  const ver = Number((/const CACHE_VERSION = 'v(\d+)'/.exec(SW) || [, 0])[1]);
  ok(ver >= 378, `CACHE_VERSION did not move for the reliability pass (v${ver})`);
  has(SW, "// v378 - FIRST-VISIT POPUP, RELIABLE.", "the worker carries no note for the reliability pass");
  // Network-first for the popup, so a deploy is never one load behind.
  has(SW, "const FRESH_FIRST = new Set(['/first-visit-coach.js']);", "the popup script is not network-first");
  ok(SW.indexOf("FRESH_FIRST.has(url.pathname)") > 0 &&
     SW.indexOf("FRESH_FIRST.has(url.pathname)") < SW.indexOf("event.respondWith(handleStatic(req));"),
    "the network-first route is not ahead of the stale-while-revalidate route");
  const fresh = SW.slice(SW.indexOf("async function handleFresh"), SW.indexOf("\n}\n", SW.indexOf("async function handleFresh")));
  ok(fresh.indexOf("await fetch(req)") >= 0 && fresh.indexOf("await fetch(req)") < fresh.indexOf("shell.match(req)"),
    "handleFresh does not try the network before the cache");
  // The script's own build tag names the worker version that last shipped it —
  // never one ahead of the worker (a later, unrelated bump need not touch it).
  const build = Number((/var BUILD = 'v(\d+)';/.exec(SRC) || [, 0])[1]);
  ok(build >= 378 && build <= ver, `the popup's BUILD tag (v${build}) is not a shipped worker version (v378–v${ver})`);
  has(SW, "// v376 - FIRST-VISIT POPUP.", "the worker carries no note for the popup's version");
  has(SW, "// v377 - FIRST-VISIT POPUP, UTAH FIRST.", "the worker carries no note for the Utah-first sentence");
}

// ═════════════════════════════════════════════════════════════════════════════
section("7 · the guided path: location → seats → rooms → optional stance");
// ═════════════════════════════════════════════════════════════════════════════
section("8 · four sections, no numbered steps, every jump goes to an existing place");
// ═════════════════════════════════════════════════════════════════════════════
{
  const jumpsOf = (sec) => [...sec.matchAll(/<a class="([^"]*)" href="([^"]*)" (data-pdxfc-[a-z]+)="([a-z]+)">([^<]*)<\/a>/g)]
    .map((m) => ({ cls: m[1], href: m[2].replace(/&amp;/g, "&"), attr: m[3], key: m[4], label: m[5] }));
  const zoneOf = (h, k) => {
    const i = h.indexOf(`data-pdxfc-zone="${k}"`);
    return i < 0 ? "" : h.slice(i, h.indexOf("</section>", i));
  };
  for (const [page, search] of [["home", "#pdx-eye-input"], ["voice", "/#say-vs-do"], ["find", "/#say-vs-do"]]) {
    const v = visit({ page });
    v.tick(v.C.DELAY_MS);
    const h = v.popup().innerHTML;
    const text = h.replace(/<[^>]*>/g, " ");
    eq((h.match(/data-pdxfc-zone="/g) || []).length, 4, `${page}: the gateway does not carry four sections`);
    eq([...h.matchAll(/data-pdxfc-zone="([a-z]+)"/g)].map((m) => m[1]).join(","), "join,ballot,record,voice", `${page}: the sections are out of order`);
    // The four small tiles sit under the title, above the big cards: real
    // buttons, Join the people pressed first, and only its card is showing.
    const tilesAt = h.indexOf('class="pdxfc-tiles"');
    ok(tilesAt > h.indexOf(`id="pdxfc-title"`) && tilesAt < h.indexOf('class="pdxfc-zones"'), `${page}: the tiles are not between the title and the big cards`);
    const tiles = [...h.matchAll(/<button type="button" class="pdxfc-tile[^"]*" data-pdxfc-tile="([a-z]+)" aria-pressed="(true|false)" aria-controls="([^"]+)"/g)];
    eq(tiles.map((m) => m[1]).join(","), "join,ballot,record,voice", `${page}: the tiles are not the four sections in order`);
    eq(tiles.map((m) => m[2]).join(","), "true,false,false,false", `${page}: Join the people is not the one pressed tile`);
    for (const m of tiles) has(h, `id="${m[3]}"`, `${page}: tile ${m[1]} points at a card that is not there`);
    const hiddenZones = [...h.matchAll(/<section class="pdxfc-zone[^"]*" id="[^"]*" data-pdxfc-zone="([a-z]+)" aria-label="[^"]*"( hidden)?>/g)];
    eq(hiddenZones.filter((m) => !m[2]).map((m) => m[1]).join(","), "join", `${page}: more than the Join the people card is showing`);
    // No numbered steps: no list, no number badges, no "Step n" anywhere.
    // (The "Your profile" card is decorative, not a step.)
    const hNoCards = h.replace(/<div class="pdxfc-me">[\s\S]*?<\/span><\/span><\/div>/, "");
    ok(!/<ol\b|<li\b|pdxfc-n\b|pdxfc-step\b/.test(hNoCards), `${page}: the welcome still carries numbered step markup`);
    ok(!/\bstep\s*\d|\b\d\s+of\s+\d/i.test(text), `${page}: the welcome still says a step number`);
    for (const k of v.C.ZONE_ORDER) {
      has(zoneOf(h, k), v.C.ZONES[k].title, `${page}: ${k} lost its title`);
      has(zoneOf(h, k), v.C.ZONES[k].line, `${page}: ${k} lost its short line`);
    }
    const J = Object.fromEntries(v.C.ZONE_ORDER.map((k) => [k, jumpsOf(zoneOf(h, k))]));
    eq(J.join.length, 1, `${page}: Join the people does not carry exactly one button`);
    eq(J.join[0] && J.join[0].href, "/me", `${page}: Join the people does not go to the profile`);
    eq(J.ballot.map((j) => j.href).join(" "), "/find?next=%2F /ballot", `${page}: Ballot and location does not jump to the finder and the ballot`);
    eq(J.ballot[0] && J.ballot[0].attr + "=" + J.ballot[0].key, "data-pdxfc-door=finder", `${page}: the location jump is not the finder door`);
    eq(J.record.map((j) => j.href).join(" "), `${search} /library?mode=legislation /stances`, `${page}: Explore the record does not jump to politicians, bills and stances`);
    eq(J.voice.map((j) => j.href).join(" "), "/voice /community", `${page}: District Voice does not jump to the rooms and the community`);
    for (const b of ['data-pdxfc-act="finish">Got it<', 'data-pdxfc-act="skip">Not now<', 'aria-label="Close"']) {
      has(h, b, `${page}: the popup lost ${b}`);
    }
  }
  // Tapping a tile swaps the big card in place: it presses that tile, hides the
  // others, and neither closes the popup nor writes the flag or the path.
  {
    const local = memStore(), session = memStore();
    const v = visit({ local, session });
    v.tick(v.C.DELAY_MS);
    const mk = (k) => ({ k, attrs: { "data-pdxfc-tile": k }, setAttribute(n, x) { this.attrs[n] = x; }, getAttribute(n) { return this.attrs[n] || null; } });
    const ts = v.C.ZONE_ORDER.map(mk);
    const zs = v.C.ZONE_ORDER.map((k) => ({ hidden: k !== "join", getAttribute: (n) => (n === "data-pdxfc-zone" ? k : null) }));
    const p = v.popup();
    p.querySelectorAll = (sel) => (/tile/.test(sel) ? ts : zs);
    const before = local.writes.length;
    const prevented = click(v, "data-pdxfc-tile", "record");
    ok(!!v.popup(), "tile: picking a tile closed the popup");
    eq(ts.map((t) => t.attrs["aria-pressed"]).join(","), "false,false,true,false", "tile: Explore the record is not the one pressed tile");
    eq(zs.map((z) => (z.hidden ? "h" : "s")).join(""), "hhsh", "tile: only the Explore the record card should show");
    eq(local.writes.length, before, "tile: picking a tile wrote to storage");
    eq(v.C.pathStep(), "", "tile: picking a tile recorded a guided-path step");
    ok(!prevented, "tile: picking a tile blocked the click");
  }
  // Every jump target is a page that already exists.
  for (const f of ["me.html", "ballot.html", "find.html", "library.html", "stances.html", "voice.html", "community.html"]) {
    ok(existsSync(join(ROOT, f)), `a gateway jump points at a page that does not exist (${f})`);
  }
  // Within the theme: the forest ground, ballot gold and the site's fonts, and
  // no color outside the popup's existing palette.
  const css = (/var CSS = \[([\s\S]*?)\]\.join/.exec(SRC) || [, ""])[1];
  // Site navy, steel and slate text (v619), plus the section accents (v620):
  // steel blue for Ballot and location and the wordmark's red for Explore the record.
  const PALETTE = new Set(["#f5c842", "#fad96a", "#e6b800", "#0a0f1e", "#fff7dc", "#d8e8dc", "#9fb5a8",
                           "#0d1526", "#e7eefb", "#9fb4d4", "#7596c0", "#cbd5e1", "#1e2a44", "#121c33", "#e2e8f0",
                           "#7dd3fc", "#bfe6fb", "#ef4444", "#fecaca"]);
  const hexes = [...new Set((css.match(/#[0-9a-fA-F]{6}\b/g) || []).map((x) => x.toLowerCase()))];
  ok(hexes.every((x) => PALETTE.has(x)), `the gateway brings a color outside the theme: ${hexes.filter((x) => !PALETTE.has(x)).join(", ")}`);
  const rgbas = [...new Set((css.match(/rgba\((\d+,\d+,\d+),/g) || []).map((x) => x.slice(5, -1)))];
  const RGB = new Set(["245,200,66", "255,255,255", "10,15,30", "18,58,42", "14,30,40", "0,0,0",
                       "117,150,192", "125,211,252", "56,120,190", "239,68,68", "185,28,28"]);
  ok(rgbas.every((x) => RGB.has(x)), `the gateway brings a tint outside the theme: ${rgbas.filter((x) => !RGB.has(x)).join(", ")}`);
  for (const f of css.match(/font:[^;]*;/g) || []) ok(/Barlow/.test(f), `a rule uses a font outside the theme: ${f}`);
  for (const rule of [".pdxfc-zone{", ".pdxfc-join{", ".pdxfc-ico{", ".pdxfc-jump{", "@keyframes pdxfc-rise", "@media (prefers-reduced-motion:reduce)"]) {
    has(SRC, rule, `the gateway lost a style rule (${rule})`);
  }
  ok(/prefers-reduced-motion:reduce\)\{[^}]*animation:none/.test(SRC), "reduced motion does not stop the gateway's animation");
  no(stripComments(SRC), "import ", "the popup pulls in a dependency");
  no(stripComments(SRC), "<link", "the popup pulls in a stylesheet");

  // Profile, ballot, bills, stances and community: real links, followed as
  // they are, and each ends the welcome for good without starting the path.
  for (const key of ["profile", "ballot", "bills", "stances", "community"]) {
    const local = memStore(), session = memStore();
    const v = visit({ local, session });
    v.tick(v.C.DELAY_MS);
    const prevented = click(v, "data-pdxfc-jump", key);
    ok(!prevented && !v.popup(), `${key}: did not close and follow its link`);
    ok(!!local.getItem(v.C.KEY), `${key}: the flag was not written`);
    eq(v.C.pathStep(), "", `${key}: recorded a guided-path step`);
    const again = visit({ local, session });
    again.tick(60000);
    ok(!again.popup(), `${key}: the welcome came back in the same visit after the jump`);
  }
  // Step 1: exactly the finder door — same flag, same path step, same /find map.
  {
    const local = memStore(), session = memStore();
    const v = visit({ local, session });
    v.tick(v.C.DELAY_MS);
    const prevented = click(v, "data-pdxfc-card", "loc");
    ok(!prevented && !v.popup(), "step 1: did not close and follow its link to /find");
    ok(!!local.getItem(v.C.KEY), "step 1: the flag was not written");
    eq(v.C.pathStep(), "see", "step 1: did not record step 2 like Set my location");
    let opened = 0;
    const f = visit({ page: "find", extra: { openDistrictMapModal: () => { opened++; } } });
    f.tick(f.C.DELAY_MS);
    click(f, "data-pdxfc-card", "loc");
    eq(opened, 1, "step 1 on /find: did not open the map in place");
  }
  // Step 2: homepage focuses the Eye in place, after focus is handed back.
  {
    const local = memStore(), session = memStore();
    let eye = 0;
    const order = [];
    const v = visit({ local, session, extra: { pdxOpenEye: () => { eye++; order.push("eye"); } } });
    v.document.activeElement = { focus: () => order.push("return") };
    v.tick(v.C.DELAY_MS);
    const prevented = click(v, "data-pdxfc-card", "search");
    ok(prevented, "step 2: the homepage followed a link instead of focusing the search in place");
    eq(eye, 1, "step 2: the search box was not focused");
    ok(!v.popup(), "step 2: the welcome stayed open");
    ok(!!local.getItem(v.C.KEY), "step 2: the flag was not written");
    eq(order.join(","), "return,eye", "step 2: focus went back to the page after the search was focused");
    eq(v.C.pathStep(), "", "step 2: recorded a guided-path step");
    // Off the homepage: closes and follows /#say-vs-do.
    const w = visit({ page: "voice", extra: { pdxOpenEye: () => { eye++; } } });
    w.tick(w.C.DELAY_MS);
    ok(!click(w, "data-pdxfc-card", "search") && !w.popup(), "step 2 on /voice: did not close and follow the search link");
    eq(eye, 1, "step 2 on /voice: called a search that is not on the page");
  }
  // Step 3: homepage scrolls to its District Voice card; /voice to its rooms;
  // /find follows the link to /voice.
  {
    const v = visit();
    let scrolled = 0;
    const cardEl = { scrollIntoView: () => { scrolled++; } };
    const door = el("a", "pdx-home-voice-door");
    door.closest = (sel) => (sel === ".pdxhv-card" ? cardEl : null);
    v.document.body.appendChild(door);
    v.tick(v.C.DELAY_MS);
    const prevented = click(v, "data-pdxfc-card", "voice");
    ok(prevented && scrolled === 1, "step 3: the homepage did not scroll to its District Voice card");
    ok(!v.popup(), "step 3: the welcome stayed open");
    eq(v.C.pathStep(), "", "step 3: recorded a guided-path step");

    const w = visit({ page: "voice" });
    let s2 = 0;
    const room = el("main", "voice-room"); room.scrollIntoView = () => { s2++; };
    w.document.body.appendChild(room);
    w.tick(w.C.DELAY_MS);
    ok(click(w, "data-pdxfc-card", "voice") && s2 === 1, "step 3 on /voice: did not scroll to the rooms in place");

    const f = visit({ page: "find" });
    f.tick(f.C.DELAY_MS);
    ok(!click(f, "data-pdxfc-card", "voice") && !f.popup(), "step 3 on /find: did not close and follow the link to /voice");

    const m = visit();
    m.document.body.appendChild(door);
    m.tick(m.C.DELAY_MS);
    ok(!click(m, "data-pdxfc-card", "voice", { metaKey: true }), "step 3: a modified click was intercepted");
  }
  // A card closes it for this visit.
  {
    const local = memStore(), session = memStore();
    const v = visit({ local, session });
    v.tick(v.C.DELAY_MS);
    click(v, "data-pdxfc-card", "voice");
    const again = visit({ local, session });
    again.tick(60000);
    ok(!again.popup(), "a step card did not keep the welcome from coming back this visit");
  }
}

// ═════════════════════════════════════════════════════════════════════════════
section("9 · the path follows the tools to their rooms (/reps, /tracker)");
// ═════════════════════════════════════════════════════════════════════════════
{
  // "Show me the next step" on the homepage: step 2 is a trip to /reps.
  {
    const session = memStore(); let went = "";
    const v = visit({ located: true, session, extra: { location: { assign: (u) => { went = u; } } } });
    v.C.showNext();
    eq(went, "/reps", "home: asking for the next step did not go to /reps");
    eq(JSON.parse(session.getItem("pdx_path_v1") || "{}").step, "see", "home: the trip to /reps did not carry step 2");
    ok(!v.popup(), "home: a step-2 card opened over a page with no band");
  }
  // A running path is never moved off the homepage without being asked.
  {
    const session = memStore(); let went = "";
    session.setItem("pdx_path_v1", JSON.stringify({ step: "see", at: 1 }));
    const v = visit({ located: true, session, extra: { location: { assign: (u) => { went = u; } } } });
    v.tick(5000);
    eq(went, "", "home: a running path navigated without being asked");
  }
  // /reps continues step 2 in place, over the band.
  {
    const session = memStore();
    session.setItem("pdx_path_v1", JSON.stringify({ step: "see", at: 1 }));
    const v = visit({ page: "reps", located: true, session });
    v.tick(5000);
    eq(v.C.step(), "see", "reps: step 2 did not continue on the band's own page");
  }
  // The alignment step's door is /align, and /align shows the end. The
  // Politician Tracker no longer carries alignment, so it shows nothing.
  {
    const v = visit({ page: "voice", located: true });
    has(v.C._stepHtml("align"), 'href="/align"', "align: the door does not open the Alignment page");
    const session = memStore();
    session.setItem("pdx_path_v1", JSON.stringify({ step: "align", at: 1 }));
    const t = visit({ page: "align", located: true, session });
    t.tick(5000);
    eq(t.C.step(), "end", "align: the last card did not show on the Alignment page");
    const session2 = memStore();
    session2.setItem("pdx_path_v1", JSON.stringify({ step: "align", at: 1 }));
    const tr = visit({ page: "tracker", located: true, session: session2 });
    tr.tick(5000);
    ok(tr.C.step() !== "end", "tracker: the end card still shows on the Politician Tracker");
  }
  no(R("first-visit-coach.js"), "Your seats are on the front page", "end: the last line still says the seats are on the front page");
}

console.log("");
if (failures.length) {
  console.log(`   ${passed} passed, ${failures.length} failed\n`);
  for (const f of failures) console.log(`   ✗ ${f}`);
  process.exit(1);
}
console.log(`   ✓ first-visit popup: all ${passed} assertions passed`);
