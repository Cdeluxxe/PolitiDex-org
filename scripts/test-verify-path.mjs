#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-verify-path.mjs — the way to verify is findable, and the copy matches
// the reader's state
// ─────────────────────────────────────────────────────────────────────────────
//   1. THE WELCOME POPUP ("Pick a direction to start") is for new and signed-out
//      readers. A signed-in account (window.PDXAuth.state === 'in') never gets
//      it, from the timer or from "Show me the next step".
//   2. /me's MEMBERSHIP BOX paints only the lines for the reader's state, from
//      GET /api/membership's own answer: signed out, free unverified, free
//      verified, member. A member and a verified reader never see the $3 offer.
//   3. /me's DISTRICT VOICE CARD says what comes next: no location →
//      "Step 1 … Step 2 …"; a saved location and no check → "Verify where you
//      live" linking to the first board's #prove; verified → says so.
//   4. THE BOARD: #prove scrolls to and marks the Prove button once; a signed-in,
//      unverified reader gets one line above the record linking to it; a verified
//      or signed-out reader gets none. The check itself is unchanged.
//
//   node scripts/test-verify-path.mjs
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const section = (t) => console.log(`\n   ── ${t}`);
const flush = async (n = 14) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
async function run(label, fn) {
  try { await fn(); }
  catch (e) { ok(false, label + " threw: " + ((e && e.message) || e)); }
}

// ═════════════════════════════════════════════════════════════════════════════
section("1 · the welcome popup skips a signed-in account");
// ═════════════════════════════════════════════════════════════════════════════
function coach({ auth, page = "voice", located = false }) {
  const timers = []; let now = 0;
  const kids = [];
  const mk = (tag, id) => ({ tagName: tag, id: id || "", className: "", innerHTML: "", children: [], attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k] ?? null; },
    addEventListener() {}, removeEventListener() {}, focus() {},
    appendChild(c) { kids.push(c); c.parentNode = this; return c; }, removeChild() {} });
  const store = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
  const body = mk("body");
  const assigned = [];
  const document = {
    readyState: "complete", head: mk("head"), body, documentElement: mk("html"), activeElement: null,
    getElementById: (id) => kids.find((k) => k.id === id) || null,
    querySelectorAll: () => [], createElement: (t) => mk(t), addEventListener() {}, removeEventListener() {},
  };
  const win = {
    document, localStorage: store(), sessionStorage: store(), _hasUserLocation: located,
    location: { assign: (u) => assigned.push(u) },
    addEventListener() {}, removeEventListener() {},
    setTimeout: (f, ms) => { timers.push({ f, at: now + (ms || 0), done: false }); return timers.length; },
    clearTimeout: (id) => { if (timers[id - 1]) timers[id - 1].done = true; },
    getComputedStyle: () => ({ display: "block", visibility: "visible", opacity: "1" }),
    innerWidth: 800, innerHeight: 600, console: { info() {}, log() {}, warn() {}, error() {} },
    JSON, Math, Date, String, Number, parseInt, parseFloat,
  };
  if (auth) win.PDXAuth = auth;
  if (page === "voice") win.__PDX_VOICE_DOC = true;
  win.window = win;
  vm.runInContext(R("first-visit-coach.js"), vm.createContext(win), { filename: "first-visit-coach.js" });
  const tick = (ms) => {
    const end = now + ms;
    for (;;) {
      const due = timers.filter((t) => !t.done && t.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      now = due.at; due.done = true; due.f();
    }
    now = end;
  };
  return { win, C: win.PDXCoach, tick, assigned, popup: () => document.getElementById("pdx-first-visit-coach") };
}
await run("welcome popup", async () => {
  const a = coach({ auth: { state: "in", known: true } });
  a.tick(12000);
  ok(!a.popup(), "signed in: the timer does not open the welcome");
  eq(a.C.shouldShow(), false, "signed in: shouldShow() is false");
  ok(typeof a.C.joined === "function", "signed in: joined() is published");
  eq(typeof a.C.joined === "function" && a.C.joined(), true, "signed in: joined()");
  const next = a.C.showNext();
  ok(next && !a.popup(), "signed in, no location: 'Show me the next step' opens no welcome…");
  ok(a.assigned.length === 1 && /find/.test(a.assigned[0]), `…it goes to the location finder (${a.assigned[0]})`);

  const b = coach({ auth: { state: "out", known: true } });
  b.tick(12000);
  ok(!!b.popup(), "signed out: the welcome still opens");
  const c = coach({ auth: null });
  c.tick(12000);
  ok(!!c.popup(), "no auth object on the page: the welcome still opens");

  // Firebase has not answered at 9 s: wait, then decide with the answer.
  const auth = { state: "unknown", known: false };
  const d = coach({ auth });
  d.tick(9100);
  ok(!d.popup(), "account not answered yet: the welcome waits");
  auth.state = "in"; auth.known = true;
  d.tick(4000);
  ok(!d.popup(), "…and does not open once the account turns out to be signed in");
  const e = coach({ auth: { state: "unknown", known: false } });
  e.tick(9100 + 31000);
  ok(!!e.popup(), "an account that never answers does not block the welcome forever");
});

// ═════════════════════════════════════════════════════════════════════════════
section("2 · /me membership box: only the lines for the reader's state");
// ═════════════════════════════════════════════════════════════════════════════
async function memBox(answer) {
  const nodes = {};
  const mkEl = () => ({ innerHTML: "", addEventListener() {} });
  nodes["pdx-me-membership-act"] = mkEl();
  nodes["pdx-me-verify-act"] = mkEl();
  const events = [];
  const win = {
    console, JSON, String, Number, Boolean, Array, Object, RegExp, Error, Math, Date, Promise, URLSearchParams,
    setTimeout() { return 0; }, clearTimeout() {},
    location: { search: "", assign() {} },
    CustomEvent: class { constructor(t) { this.type = t; } },
    dispatchEvent(e) { events.push(e.type); return true; },
    document: { readyState: "complete", addEventListener() {}, getElementById: (id) => nodes[id] || null },
    PDXAuth: { known: true },
    auth: answer.signedIn ? { currentUser: { isAnonymous: false, getIdToken: () => Promise.resolve("t") }, onAuthStateChanged() {} } : { currentUser: null, onAuthStateChanged() {} },
    async fetch() { return { ok: true, status: 200, json: async () => answer }; },
  };
  win.window = win;
  const ctx = vm.createContext(win);
  vm.runInContext("var auth = window.auth;", ctx);
  vm.runInContext(R("me-membership.js"), ctx, { filename: "me-membership.js" });
  await flush();
  const M = win.PDXMembership || {};
  return { act: nodes["pdx-me-membership-act"].innerHTML, v: nodes["pdx-me-verify-act"].innerHTML, events, state: typeof M.state === "function" ? M.state() : {}, hasState: typeof M.state === "function" };
}
const plain = (h) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
await run("membership box", async () => {
  const out = await memBox({ signedIn: false });
  ok(/Sign in to become a member/.test(out.act), "signed out: the sign-in line");
  ok(!/\$3|Pay|daily cap is off|<button/.test(out.act + out.v), "signed out: no offer, no active line, no button");

  const free = await memBox({ signedIn: true, member: false, verified: false, verifyTries: 0, verifyCheckout: true });
  ok(/\$20 a year removes the cap/.test(plain(free.act)) && /<button[^>]*data-pdxmm-join/.test(free.act), "free unverified: the $20 line and the join button");
  ok(!/You are a member|daily cap is off/.test(free.act + free.v), "free unverified: no member line");
  ok(/pay \$3 once/i.test(free.v) && /data-pdxmm-verify="1"/.test(free.v), "free unverified: the $3 offer and its button");
  ok(!/Your ID and address check is done/.test(free.act + free.v), "free unverified: not told the check is done");

  const ver = await memBox({ signedIn: true, member: false, verified: true, verifyTries: 0, verifyCheckout: true });
  ok(/Your ID and address check is done\./.test(ver.v), "free verified: the done line");
  ok(!/\$3|Pay \$3|data-pdxmm-verify=/.test(ver.act + ver.v), "free verified: no $3 offer");
  ok(/\$20 a year removes the cap/.test(plain(ver.act)), "free verified: still offered the year");

  for (const verified of [false, true]) {
    const mem = await memBox({ signedIn: true, member: true, verified, verifyTries: 0, verifyCheckout: true });
    ok(/You are a member\. The daily cap is off/.test(mem.act), `member (verified=${verified}): the active line`);
    ok(!/\$3|\$20|Not ready for the year|data-pdxmm-join|data-pdxmm-verify=/.test(mem.act + mem.v), `member (verified=${verified}): no $3 offer, no join button`);
  }
  const memU = await memBox({ signedIn: true, member: true, verified: false });
  ok(/Verify where you live/.test(memU.act), "member, not verified: pointed at the verify step");
  ok(out.hasState && out.events.includes("pdx-membership-change") && free.state.signedIn && free.state.verified === false && ver.state.verified === true,
    "the desk is told, and state() answers the verified flag");
  const copy = R("me-membership.js") + R("me.html");
  ok(!/daily cap is off[^'"]*\$3/.test(copy), "no static copy mixes the member line with the $3 offer");
  const me = R("me.html");
  const block = (/<!-- pdx:me-membership:begin[\s\S]*?<!-- pdx:me-membership:end -->/.exec(me) || [""])[0];
  // Dec 17 presentation: the approved Free vs Membership table itself names
  // "$20/year" and "$3 once, 3 tries"; the buttons still come only from the script.
  const staticNoTable = block.replace(/<!--[\s\S]*?-->/g, "").replace(/<table[\s\S]*?<\/table>/, "")
    .replace("Membership is $20 a year and lifts the daily caps on District Voice tools.", "");
  ok(!/\$3|\$20|Not ready for the year/.test(staticNoTable), "me.html's static block carries no price copy outside the approved intro and table");
});

// ═════════════════════════════════════════════════════════════════════════════
section("3 · /me District Voice card: Step 1 / Step 2, then Verify where you live");
// ═════════════════════════════════════════════════════════════════════════════
function desk({ uid, loc, levels, member }) {
  const nodes = [];
  const node = (tag) => { const n = { tagName: tag, id: "", className: "", innerHTML: "", children: [], attrs: {}, parentNode: null,
    style: { setProperty() {}, removeProperty() {} }, setAttribute(k, v) { this.attrs[k] = v; if (k === "id") this.id = v; },
    getAttribute(k) { return this.attrs[k] ?? null; }, removeAttribute() {}, addEventListener() {}, removeEventListener() {},
    appendChild(c) { this.children.push(c); c.parentNode = this; return c; }, insertBefore(c) { this.children.push(c); return c; }, removeChild() {},
    querySelector() { return null; }, querySelectorAll() { return []; }, closest() { return null; }, focus() {}, scrollIntoView() {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } } }; nodes.push(n); return n; };
  const body = node("body");
  const doc = { readyState: "complete", body, head: node("head"), documentElement: node("html"), createElement: node,
    getElementById: (id) => nodes.find((n) => n.id === id) || null, querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; } };
  const mount = node("main"); mount.id = "me-desk"; body.appendChild(mount);
  const listeners = {};
  const win = { console, JSON, Math, Date, String, Number, Boolean, Array, Object, RegExp, Error, Promise, encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isNaN,
    setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame(f) { f(); return 0; }, document: doc, __PDX_ME_DOC: true,
    location: { href: "https://politidex.fyi/me", pathname: "/me", search: "", hash: "", origin: "https://politidex.fyi", replace() {}, assign() {} },
    history: { pushState() {}, replaceState() {} }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    addEventListener(t, f) { (listeners[t] = listeners[t] || []).push(f); }, removeEventListener() {}, dispatchEvent() { return true; },
    auth: { currentUser: uid ? { uid, isAnonymous: false, email: "v@example.org" } : null, onAuthStateChanged() {} },
    TEAM_POSITIONS: [], _currentVoterLocation: loc || { state: "", city: "", county: "", district: "" }, _hasUserLocation: !!(loc && loc.state),
    pdxRepsForMe: () => ({ located: !!loc, state: (loc && loc.state) || "", county: (loc && loc.county) || "", levels: levels || [] }),
    PDXReturn: { finderHref: (n) => "/?next=" + encodeURIComponent(n || "/voice") + "#who-represents-me" }, PROFILES: {}, ISSUE_MAP: {} };
  win.window = win; win.self = win;
  const ctx = vm.createContext(win);
  vm.runInContext(R("district-voice.js"), ctx, { filename: "district-voice.js" });
  vm.runInContext(R("me-desk.js"), ctx, { filename: "me-desk.js" });
  const slot = () => (/<section class="me-region pdxhv-card" id="me-voice"[\s\S]*?<\/section>/.exec(String(mount.innerHTML)) || [""])[0];
  const setMember = (m) => { win.PDXMembership = { state: () => m }; for (const f of listeners["pdx-membership-change"] || []) f(); };
  return { win, slot, setMember, listeners, render: () => win.PDXMeDesk && win.PDXMeDesk.render && win.PDXMeDesk.render() };
}
await run("district voice card", async () => {
  const none = desk({ uid: "u1" });
  const s1 = none.slot();
  ok(/Step 1: set your location\. Step 2: verify you live there\./.test(s1), "no saved location: Step 1 / Step 2 line");
  ok(/Set my location/.test(s1) && !/Verify where you live/.test(s1), "…with Set my location and no verify button yet");
  ok(/me-voiceall|American Room/.test(s1), "…and the all-America room link is still there");
  ok((none.listeners["pdx-membership-change"] || []).length > 0, "the desk repaints when the membership answer lands");

  const levels = [{ key: "statehouse", label: "State House", district: "16" }, { key: "statesenate", label: "State Senate", district: "3" }];
  const loc = { state: "Utah", city: "Layton", county: "Davis", district: "16" };
  const placed = desk({ uid: "u2", loc, levels });
  ok(/Seats on file/.test(placed.slot()), "saved location: the seats are listed");
  ok(!/Verify where you live/.test(placed.slot()), "…and no verify button before the answer is known (no guess)");
  placed.setMember({ known: true, signedIn: true, member: false, verified: false, tries: 0 });
  placed.win.PDXMeDesk && placed.win.PDXMeDesk.render && placed.win.PDXMeDesk.render();
  await flush();
  const href = /<a class="pdxhv-door" data-me-verify="1" href="([^"]+)">Verify where you live<\/a>/.exec(placed.slot());
  ok(!!href, "saved location, not verified: a 'Verify where you live' link");
  ok(href && /^\/district\/[a-z0-9-]+#prove$/.test(href[1]), `…to the first board's prove step (${href && href[1]})`);
  ok(/Open District Voice/.test(placed.slot()) && placed.slot().lastIndexOf("Open District Voice") > placed.slot().indexOf("Verify where you live"), "…and the gold door is still the last control");
  placed.setMember({ known: true, signedIn: true, member: true, verified: false, tries: 0 });
  placed.win.PDXMeDesk.render();
  ok(/Verify where you live/.test(placed.slot()), "a member without a check gets the same link");
  placed.setMember({ known: true, signedIn: true, member: false, verified: true, tries: 0 });
  placed.win.PDXMeDesk.render();
  ok(/You are verified\. Your ID and address check is done\./.test(placed.slot()) && !/Verify where you live/.test(placed.slot()), "verified: says so, no button");
});

// ═════════════════════════════════════════════════════════════════════════════
section("4 · the board: #prove scrolls to the Prove button; one line near the top");
// ═════════════════════════════════════════════════════════════════════════════
async function board({ signedIn, verified = false, hash = "" }) {
  const seat = "ut-hd-16";
  const inserted = [];
  const scrolled = [];
  const proveEl = { scrollIntoView: (o) => scrolled.push(o), querySelector: () => ({ focus() {} }) };
  const host = { innerHTML: "", attrs: { "data-pdxdc-seat": seat }, setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] ?? null; },
    querySelector(sel) { return sel === "[data-pdxdc-prove]" && /data-pdxdc-prove="1"/.test(this.innerHTML) ? proveEl : null; }, querySelectorAll() { return []; } };
  const top = { id: "pdxdc-topline", className: "", innerHTML: "", attrs: {}, parentNode: null, setAttribute(k, v) { this.attrs[k] = v; },
    querySelector() { return { addEventListener() {} }; } };
  const boardEl = { parentNode: { insertBefore(n) { inserted.push(n); n.parentNode = this; top.__in = true; }, removeChild() { top.__in = false; } } };
  const win = {
    console, JSON, String, Number, Boolean, Array, Object, RegExp, Error, Math, Date, Promise, URL, encodeURIComponent, decodeURIComponent, parseInt, isNaN,
    setTimeout() { return 0; }, clearTimeout() {},
    location: { pathname: `/district/${seat}`, search: "", hash, origin: "https://politidex.fyi", assign() {} },
    document: { readyState: "complete", addEventListener() {},
      createElement() { return top; },
      getElementById(id) { return id === "pdx-district-composer" ? host : id === "pdx-district-board" ? boardEl : id === "pdxdc-topline" ? (top.__in ? top : null) : null; } },
    auth: { currentUser: signedIn ? { isAnonymous: false, getIdToken: () => Promise.resolve("t") } : null, onAuthStateChanged() {} },
    async fetch(url) {
      const u = String(url);
      if (u.startsWith("/api/membership")) return { ok: true, status: 200, json: async () => ({ signedIn: !!signedIn, member: false }) };
      if (u.startsWith("/api/district-board-voice")) {
        const voice = verified ? { canPost: true, reason: "ok", line: "" } : { canPost: false, reason: signedIn ? "unverified" : "signed_out", line: "Only verified residents of this seat get a voice that counts." };
        return { ok: true, status: 200, json: async () => ({ posts: [], voice }) };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    },
  };
  win.window = win;
  vm.runInContext(R("district-composer.js"), vm.createContext(win), { filename: "district-composer.js" });
  await flush();
  return { host, top, inserted, scrolled };
}
await run("board prove step", async () => {
  const a = await board({ signedIn: true, hash: "#prove" });
  ok(a.inserted.length === 1 && /prove you live here/.test(a.top.innerHTML) && /href="#prove"/.test(a.top.innerHTML), "signed in, unverified: one line above the record linking to #prove");
  ok(a.scrolled.length === 1, "#prove in the address: the button's block is scrolled to once");
  ok(/data-pdxdc-hit="1"/.test(a.host.innerHTML), "…and marked");
  ok(/Prove you live here/.test(a.host.innerHTML) && /data-pdxdc-prove-btn="1"/.test(a.host.innerHTML), "…the Prove button itself is unchanged");

  const b = await board({ signedIn: true });
  ok(b.inserted.length === 1 && b.scrolled.length === 0 && !/data-pdxdc-hit/.test(b.host.innerHTML), "no #prove: the line shows, nothing scrolls or is marked");
  const c = await board({ signedIn: true, verified: true, hash: "#prove" });
  ok(c.inserted.length === 0 && c.scrolled.length === 0, "verified: no line, no scroll");
  const d = await board({ signedIn: false, hash: "#prove" });
  ok(d.inserted.length === 0 && d.scrolled.length === 0, "signed out: no line, no scroll");

  // The payment and gate logic did not move.
  const comp = R("district-composer.js");
  ok(/body: JSON\.stringify\(\{ seat: _seat, seats: resolvedSeats\(\) \}\)/.test(comp), "prove() still POSTs { seat, seats } to /api/residency-verify");
  ok(/function canProve\(\) \{\s*return !!\(_read && _read\.voice && _read\.voice\.reason === 'unverified' && !canPost\(\) && tokenUser\(\)\);/.test(comp), "canProve() is unchanged");
});

console.log(`\n${failures.length ? "✗" : "✓"} verify path: ${passed} passed, ${failures.length} failed`);
if (failures.length) { failures.forEach((f) => console.log("   ✗ " + f)); process.exit(1); }
