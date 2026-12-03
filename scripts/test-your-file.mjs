#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-your-file.mjs — the reader's own positions, and nothing outside the map
// ─────────────────────────────────────────────────────────────────────────────
// Alignment and every ballot comparison in this app need one fact the app had
// no honest place to hold: WHERE THE READER STANDS. Two surfaces looked like
// they were asking and neither was — a Forum chip is a thread's topic, and the
// District Room poll is (district × issue), tallied, behind residency. So Your
// file is the third thing, and it is the small one. It lives at /me now — the
// reader's own document — and #your-file is a one-hop redirect to it, which is
// section 6's subject and is asserted as both halves of a contract rather than
// as the panel it used to open.
//
// This file guards the four edges that make it that and not something else:
//
//   1. THE LIST IS THE VOCABULARY, AND NOTHING OUTSIDE IT. The panel used to
//      offer a hard-coded eight, which made every count on it read "n of 8" —
//      and eight is not a universe, it is a starter set. The list is DERIVED
//      now: one row per ISSUE_MAP key, grouped by the shipped issue families so
//      a hundred-odd rows arrive as a dozen collapsed headings instead of a
//      scroll with no bottom, with the original eight kept as a floor. The
//      boundary that used to be "no ninth key" is now "no key the map does not
//      have": a slug outside the vocabulary is not painted and set() /
//      position() / level() refuse it. It is NOT dropped from storage, and
//      section 1 says at length why — the vocabulary is derived per document,
//      the reconciler saves its merge, so discarding an unknown key on the way
//      in would delete an answer another shell legitimately owns.
//   2. SAVE + RELOAD KEEPS THE ANSWERS FOR THAT UID. Signed out, the rows
//      still render, every control is disabled and nothing is written. Signed
//      in, an answer survives a cold boot — and a DIFFERENT account on the same
//      device sees none of it, which is the half that is easy to ship broken:
//      without it the pull reconciler would merge one person's file into the
//      next person's snapshot and push it up under their name.
//   3. THE ALIGNMENT PATH CONSUMES THE ANSWERS. Not "could read them" — the
//      user side resolves through the file FIRST on any key it holds, the
//      answers are projected into the selection the engine actually scores, and
//      flipping an answer moves a real score. Silence is the boundary: an
//      offered row nobody set writes no level, and 'Not sure' is the one answer
//      that puts no side in, because a reader's silence gets the same treatment
//      a candidate's does: dropped, never guessed.
//   4. THE FORUM STORE IS UNTOUCHED. Observed, not asserted about comments:
//      drive the whole feature with an instrumented sandbox and there is no
//      fetch at all, PDXForum is never called, #open-forum is never navigated
//      to, and no dd_poll_answers / dd_threads / forum key is written.
//
//   Plus the wiring the brief names: one address, one control in Door 2's
//   existing action row (no new nav pill), and the copy line exactly — and, since
//   the address became a document, the two presentations of the ONE editor.
//   inline() paints the same two ids into a host on /me, so render(), patchRow(),
//   headHtml(), bodyHtml(), countSentence() and set() are shared by both and a
//   fix to any of them is a fix to both. The overlay is kept as the fallback for
//   a document that answers neither the flag nor the /me rewrite; openPanel()
//   below is the shipped path to it, and every cost assertion in section 7 runs
//   against it unchanged.
//
//   node scripts/test-your-file.mjs

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");

const YF_JS = R("your-file.js");
const YF_CSS = R("your-file.css");
const ALIGN_JS = R("alignment-tool.js");
// Who Represents Me and the Promise Tracker left the homepage document for
// /reps and /tracker; read together, the documents are what index.html was.
const INDEX = R("index.html") + R("reps.html");
const SYNC_FN = R("netlify/functions/pdx-sync.mts");
const SW = R("sw.js");
const WRM_JS = R("who-represents-me.js");
const HUB_JS = R("compare-hub.js");

// Source-level claims are made against code, not prose: every "must not
// contain" below runs on the comment-stripped file.
const strip = (src) =>
  String(src).replace(/\/\*[\s\S]*?\*\//g, " ").replace(/^\s*\/\/.*$/gm, " ");
const YF_CODE = strip(YF_JS);

// The eight the module shipped with, which are now its FLOOR rather than its
// list: whatever the vocabulary derivation returns, these eight are offered, so
// a file answered before the widening still finds its own rows. The brief's
// three draft slugs (education_public / education_choice / taxes_lower) are
// gone — the shipped ISSUE_MAP key is the only name for a row now.
const FLOOR = [
  "lands_preserve", "housing", "housing_build", "gun_rights",
  "public_schools", "school_choice", "energy_production", "lower_taxes",
];
const COPY_LINE =
  "Your positions. Used to compare formal records. Not a vote. Not a district poll.";

// ── The engine files, in load order ─────────────────────────────────────────
// The same set the My Stances suite boots, because the assertion "flipping an
// answer moves a real score" needs the real politician data and the real
// record side-map behind _calcAlignmentScore, not a stand-in for them.
const FILES = [
  "cmp-data.js",
  "politician-stances-core.js",
  "politician-stances-ext.js",
  "state-senate-stances.js",
  "stance-helpers.js",
  "alignment-tool.js",
  "acct-spotlight-data.js",
  "say-vs-do.js",
  "exec-action-data.js",
  "exec-record.js",
  "exec-record-ui.js",
  "consistency.js",
  "voting-record.js",
  "word-action.js",
  "profile-spine.js",
  "issue-colors.js",
  "my-stances.js",
  "your-file.js",
];
const SRC = FILES.map((f) => [f, R(f)]);

// ── A small real DOM ────────────────────────────────────────────────────────
// The shared sandbox returns null from getElementById, which your-file.js
// treats as "there is no page to build in" — the panel would refuse to open and
// none of the painted markup below could be observed.
function makeDom() {
  const win = makeSandbox();
  const nodes = [];
  function node(tag) {
    const n = {
      tagName: String(tag || "div").toUpperCase(),
      id: "", className: "", innerHTML: "", textContent: "", hidden: false,
      children: [], parentNode: null, attrs: {}, disabled: false, scrollTop: 0,
      style: { setProperty(k, v) { this[k] = v; }, removeProperty(k) { delete this[k]; } },
      setAttribute(k, v) { this.attrs[k] = String(v); },
      getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
      removeAttribute(k) { delete this.attrs[k]; },
      addEventListener() {}, removeEventListener() {},
      appendChild(c) { c.parentNode = this; this.children.push(c); return c; },
      insertBefore(c, ref) {
        c.parentNode = this;
        const i = this.children.indexOf(ref);
        if (i < 0) this.children.push(c); else this.children.splice(i, 0, c);
        return c;
      },
      removeChild(c) {
        const i = this.children.indexOf(c);
        if (i >= 0) this.children.splice(i, 1);
        return c;
      },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      closest() { return null; },
      focus() {}, click() {}, remove() {}, scrollIntoView() {},
      insertAdjacentHTML() {},
      classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    };
    nodes.push(n);
    return n;
  }
  const body = node("body");
  const winOn = {};
  const docOn = {};
  const doc = {
    readyState: "complete", cookie: "",
    body, head: node("head"), documentElement: node("html"),
    createElement: (t) => node(t),
    getElementById: (id) => nodes.find((n) => n.id === id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener(t, fn) { if (typeof fn === "function") (docOn[String(t)] = docOn[String(t)] || []).push(fn); },
    removeEventListener() {}, dispatchEvent() { return true; },
  };
  win.document = doc;
  win.__nodes = nodes;
  win.__winOn = winOn;
  win.__docOn = docOn;
  win.addEventListener = (t, fn) => { if (typeof fn === "function") (winOn[String(t)] = winOn[String(t)] || []).push(fn); };
  win.removeEventListener = () => {};
  // Every event this feature dispatches, captured — this is how "the forum was
  // never poked" and "a change is announced once" are both observable.
  win.__events = [];
  win.dispatchEvent = (ev) => { win.__events.push(ev); return true; };
  // EVERY NAVIGATION IS RECORDED, NOT PERFORMED. #your-file is an address that
  // answers with a redirect to /me now, so "did it hop, and did it hop once"
  // has to be observable — a location object with no replace() would have sent
  // the module down its own fallback chain and the assertion would have been
  // about the fallback instead of the contract. assign() is recorded separately
  // because which of the two is used IS the claim: a redirect consumes the
  // entry it arrived on (replace), and a reader who presses Back out of /me
  // must not land on #your-file and be redirected again.
  win.__replaced = [];
  win.__assigned = [];
  win.location = {
    href: "https://politidex.fyi/", pathname: "/", search: "", hash: "",
    origin: "https://politidex.fyi",
    replace(u) { win.__replaced.push(String(u)); },
    assign(u) { win.__assigned.push(String(u)); },
  };
  win.__pushed = [];
  win.history = {
    pushState(s, t, u) { win.__pushed.push(String(u)); const h = String(u).indexOf("#"); win.location.hash = h < 0 ? "" : String(u).slice(h); },
    replaceState() {},
  };
  // No fetch is allowed to succeed silently: every call is recorded AND
  // rejected, so a stray network reach shows up as a URL in this list.
  win.__fetched = [];
  win.fetch = (u, o) => { win.__fetched.push(String(u)); return Promise.reject(new Error("no network in test")); };
  return win;
}

// A uid-namespaced PDXStore faithful to the real one's contract: read/write are
// raw JSON over one backing map, defineCollection / registerSnapshot /
// registerReconciler are recorded, and a write marks its named collection dirty.
function makeStore(backing) {
  const slots = backing || {};
  const st = {
    __slots: slots,
    __collections: {},
    __snapshots: {},
    __reconcilers: {},
    __dirty: {},
    __account: null,
    read(k, d) {
      const raw = Object.prototype.hasOwnProperty.call(slots, k) ? slots[k] : null;
      if (raw == null) return d === undefined ? null : d;
      try { return JSON.parse(raw); } catch (e) { return d === undefined ? null : d; }
    },
    write(k, v, opts) {
      slots[k] = JSON.stringify(v);
      const col = opts && opts.collection;
      if (col && !(opts && opts.dirty === false)) st.__dirty[col] = true;
      return true;
    },
    defineCollection(name, spec) { st.__collections[name] = spec || {}; },
    registerSnapshot(name, fn) { st.__snapshots[name] = fn; },
    registerReconciler(name, fn) { st.__reconcilers[name] = fn; },
    markDirty(name) { st.__dirty[name] = true; },
    isDirty(name) { return !!st.__dirty[name]; },
    getAccount() { return st.__account; },
  };
  return st;
}

// One booted app. `uid` signs a member in (null = signed out); `backing` and
// `store` let a second boot share the first boot's storage, which is what makes
// "save + reload" a reload rather than a re-read.
function boot(opts) {
  const o = opts || {};
  const win = makeDom();
  const store = o.store || makeStore(o.backing || {});
  const raw = o.rawStorage || {};
  win.localStorage = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(raw, k) ? raw[k] : null),
    setItem: (k, v) => { raw[k] = String(v); },
    removeItem: (k) => { delete raw[k]; },
  };
  win.sessionStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  // The address the visitor ARRIVED at, set before a single module is evaluated —
  // which is the only way to observe what a cold /#your-file actually does.
  if (o.hash) {
    win.location.hash = o.hash;
    win.location.href = "https://politidex.fyi/" + o.hash;
  }
  // WHICH DOCUMENT THIS IS, SET BEFORE A MODULE IS EVALUATED. me.html's first
  // inline block declares __PDX_ME_DOC and your-file.js reads it through one
  // accessor; nothing sniffs location.pathname, because /me, /me/ and a preview
  // server's /me.html are three spellings of one document. A boot without this
  // flag is therefore every OTHER document on the site, which is the case the
  // redirect contract is about.
  if (o.meDoc) win.__PDX_ME_DOC = true;
  // The desk, when the test needs to observe what a reveal on /me asks it for.
  // your-file.js holds no copy of which region is which: it calls the desk's
  // goTab and falls back to scrolling its own letterhead.
  if (o.desk) win.PDXMeDesk = o.desk;
  if (o.store !== null) win.PDXStore = store;
  if (o.account !== undefined) store.__account = o.account;
  else if (o.uid) store.__account = o.uid;
  // `captureAuth` hands back every listener the module registers, so the
  // roster warm's signInAnonymously() can be fired at it directly rather than
  // inferred from source.
  win.__authHandlers = [];
  win.auth = {
    currentUser: o.uid ? { uid: o.uid, isAnonymous: false } : null,
    onAuthStateChanged(f) { if (o.captureAuth && typeof f === "function") win.__authHandlers.push(f); },
  };
  // A spy standing exactly where the forum's only client bridge stands. If any
  // part of this feature reaches for it, the call is recorded.
  win.__forumCalls = [];
  win.PDXForum = {
    openForTopic: (t) => { win.__forumCalls.push("openForTopic:" + t); },
    startThreadFor: (t) => { win.__forumCalls.push("startThreadFor:" + t); },
  };
  const ctx = vm.createContext(win);
  win.__loadErrors = [];
  for (const [f, src] of SRC) {
    try { vm.runInContext(src, ctx, { filename: f }); }
    catch (e) { win.__loadErrors.push(`${f}: ${e.message}`); }
  }
  win.PROFILES = win.CMP_DATA;
  win.__store = store;
  win.__raw = raw;
  return win;
}

// ── REACHING THE OVERLAY, WHICH IS THE FALLBACK PRESENTATION NOW ────────────
// open() on a document that is not /me is a REDIRECT: it hops to /me and
// returns false, and the overlay is never built. Section 6 asserts both halves
// of that contract directly. The overlay code itself is kept, deliberately, for
// a document that answers neither the flag nor the /me rewrite — an older
// shell, a stale service-worker entry — and it is reached through the same
// door, once the one-redirect-per-document latch has been spent.
//
// So this is not a trick to get at dead code: it is the shipped path to the
// shipped fallback. The first open() performs the hop (the sandbox records it
// rather than navigating, so the document survives to be asserted about); the
// second finds the latch closed and builds the panel exactly as it always did.
// Every cost assertion in section 7 is therefore still about the real overlay.
//
// A cold boot at #your-file has already spent the latch inside arrive(), so
// this is idempotent either way.
function openPanel(w) {
  w.PDXYourFile.open();
  w.PDXYourFile.open();
  return w.PDXYourFile;
}

let passed = 0;
const failures = [];
const ok = (cond, msg) => { if (cond) passed++; else failures.push(msg); };
const eq = (a, b, msg) =>
  ok(a === b, `${msg} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const has = (hay, needle, msg) =>
  ok(String(hay).indexOf(needle) >= 0, `${msg} — "${needle}" missing`);
const lacks = (hay, needle, msg) =>
  ok(String(hay).indexOf(needle) < 0, `${msg} — "${needle}" present and must not be`);
const section = (t) => console.log(`\n   ── ${t}`);
const must = (cond, msg) => {
  if (cond) return;
  console.error(`✗ your-file: ${msg}`);
  process.exit(1);
};

const probe = boot({ uid: "u_probe" });
must(probe.PDXYourFile, `window.PDXYourFile is not exposed — boot errors: ${probe.__loadErrors.join(" | ")}`);
const YF = probe.PDXYourFile;
must(typeof YF.set === "function" && typeof YF.level === "function",
  "PDXYourFile is missing set()/level()");
must(probe.ISSUE_MAP && Object.keys(probe.ISSUE_MAP).length > 40,
  `ISSUE_MAP did not load — boot errors: ${probe.__loadErrors.join(" | ")}`);
must(typeof probe._calcAlignmentScore === "function",
  "_calcAlignmentScore is not exposed — the alignment path cannot be observed");
must(probe._alignIssues && typeof probe._alignIntensity === "object",
  "the engine's selection/intensity state is not exposed — the projection cannot be observed");

// THE READER'S SIDE, AS THE TWO SCORING LANES WILL RESOLVE IT.
// Both lanes read `_alignMigrateLevel(_alignIntensity[key] || ALIGN_DEFAULT_LEVEL)`
// over the picked set, and this pass did not change either line. Your file gets
// consumed by pushing its answers THROUGH the tool's own public entry points
// (alignSetIntensity / alignToggleIssue), so what the lanes read IS the engine's
// own state — there is no second resolver that could drift out of step with the
// first, and no engine lane to keep in step with a module that loads after it.
const sideOf = (win, k) => (win._alignIssues && win._alignIssues.has(k))
  ? (win._alignIntensity[k] || win.ALIGN_DEFAULT_LEVEL || "support")
  : null;

const rowsOf = (html) => (String(html).match(/data-pdxyf-row="([^"]+)"/g) || []).map((m) => m.slice(16, -1));
const answeredMap = (win) => win.PDXYourFile.answers();

// HOW WIDE THE SETTER IS, ASKED ONCE. Every count below that used to be a
// literal 8 (rows painted, controls disabled, options offered, sides projected)
// is arithmetic on this instead, because the list is derived from ISSUE_MAP at
// first use and the suite must move with it rather than pin it.
const N_ISSUES = YF.KEYS.length;
const N_OPTS = N_ISSUES * 4;

// ═════════════════════════════════════════════════════════════════════════════
section("1 · the list is the vocabulary, and nothing outside it");
// ═════════════════════════════════════════════════════════════════════════════
{
  // THE DENOMINATOR IS THE VOCABULARY. Not a starter octet: the count a reader
  // sees on /me reads "n of N" where N is how many keys this setter offers, and
  // N is derived from ISSUE_MAP at first use rather than typed. So the contract
  // is an EQUALITY against the shipped vocabulary, plus the explicit "and it is
  // not eight" that the widening exists to make true.
  const MAP = probe.ISSUE_MAP;
  const VOCAB = Object.keys(MAP);
  must(VOCAB.length > 100, `ISSUE_MAP is ${VOCAB.length} keys — the fixture lost the vocabulary`);
  eq(YF.KEYS.length, VOCAB.length, "the offered list is not the whole issue vocabulary");
  ok(YF.KEYS.length !== 8, "the offered list is still eight keys long — the denominator never widened");
  VOCAB.forEach((k) => {
    ok(YF.offers(k), `ISSUE_MAP key "${k}" is not offered — the setter is narrower than the count`);
  });

  // THE SHIPPED EIGHT ARE A FLOOR, NOT A CEILING. They still exist, still
  // first-class, so a reader who answered them before the widening finds their
  // own rows where they left them.
  FLOOR.forEach((k) => {
    ok(YF.offers(k), `the shipped floor key "${k}" stopped being offered`);
    ok(YF.KEYS.indexOf(k) >= 0, `the shipped floor key "${k}" is not in the key list`);
  });

  // Shipped vocabulary: every offered key is a real ISSUE_MAP key with a label,
  // so a row here and the same issue anywhere else are the same issue.
  YF.KEYS.forEach((k) => {
    ok(!!MAP[k], `offered key "${k}" is not in ISSUE_MAP — the file invented a slug`);
    ok(!!(MAP[k] && MAP[k].label), `offered key "${k}" has no shipped label to print`);
  });
  // The ask IS the shipped slug now — the brief's three renamed rows were the
  // only place the two ever differed, and those names never existed in the map.
  YF.ISSUES.forEach((r) => {
    eq(r.ask, r.key, `row "${r.key}" still carries a separate ask slug`);
  });
  ["education_public", "education_choice", "taxes_lower"].forEach((a) => {
    ok(!MAP[a], `"${a}" exists in ISSUE_MAP after all — the mapping table is stale`);
    ok(!YF.offers(a), `the brief's draft slug "${a}" is offered as a key of its own`);
  });

  // The painted panel: a row per issue, four options each.
  const w = boot({ uid: "u1" });
  const html = w.PDXYourFile.bodyHtml();
  must(html.length > 400, `the panel painted nothing — boot errors: ${w.__loadErrors.join(" | ")}`);
  const rows = rowsOf(html);
  eq(rows.length, VOCAB.length, "the panel does not paint one row per issue");
  eq(rows.slice().sort().join(","), VOCAB.slice().sort().join(","),
    "the painted rows are not the issue vocabulary");
  eq((html.match(/data-pdxyf-set="/g) || []).length, VOCAB.length * 4,
    "expected four options on every row");
  ["Support", "Oppose", "Mixed", "Not sure"].forEach((lb) => {
    has(html, ">" + lb + "<", `the "${lb}" option is not painted`);
  });
  // The shipped label, not one this file wrote.
  has(html, MAP.lands_preserve.label, "the row does not print the shipped chip label");

  // A HUNDRED-ODD ROWS IS A FORM NOBODY FINISHES IF IT IS PAINTED FLAT. The
  // widening is only shippable because the rows arrive grouped by the issue
  // families the rest of the app already uses, collapsed, with one open — so
  // the first screen is a dozen headings rather than a scroll with no bottom.
  const famOpens = (html.match(/data-pdxyf-fam="/g) || []).length;
  ok(famOpens >= 10, `the panel paints ${famOpens} families — the vocabulary arrived flat`);
  eq((html.match(/<details class="pdxyf-fam" open/g) || []).length, 1,
    "an unanswered panel should open exactly one family");
  eq(YF.GROUPS.length, famOpens, "the painted families are not the module's own groups");
  const grouped = {};
  YF.GROUPS.forEach((g) => g.rows.forEach((r) => { grouped[r.key] = 1; }));
  VOCAB.forEach((k) => ok(!!grouped[k], `issue "${k}" is offered but belongs to no family`));

  // AND THE LIST IS DERIVED, NOT TYPED. The inverse of what this section used
  // to assert: the module must read the shipped vocabulary and the shipped
  // families, because that is what makes the denominator one source instead of
  // a literal that drifts.
  ["CORE_NATIONAL_ISSUES", "Object.keys(map)"].forEach((needle) => {
    has(YF_CODE, needle, "your-file.js no longer derives its list from the issue vocabulary");
  });

  // set() refuses a key outside the vocabulary, and the accessors refuse to
  // answer for one.
  const foreign = "not_an_issue_key";
  ok(!MAP[foreign], "the fixture's foreign slug is a real issue after all");
  eq(w.PDXYourFile.set(foreign, "support"), false, "set() accepted a key outside the vocabulary");
  eq(w.PDXYourFile.position(foreign), null, "position() answered for a key outside the vocabulary");
  eq(w.PDXYourFile.level(foreign), null, "level() answered for a key outside the vocabulary");
  eq(Object.keys(answeredMap(w)).length, 0, "a refused write still stored something");
  // …and an invalid position, on a real key.
  eq(w.PDXYourFile.set("housing", "abstain"), false, "set() accepted a fifth position");
  eq(w.PDXYourFile.set("housing", ""), false, "set() accepted an empty position");

  // THE CROSS-DEVICE DOOR, AND WHY IT IS A SHAPE GATE NOW. The vocabulary is
  // derived per document, so a shell whose ISSUE_MAP is wider than this one's
  // legitimately owns answers this one cannot show. Dropping them on the way in
  // would be a delete, because the reconciler saves its merge — so storage keeps
  // any well-formed slug and the REFUSAL lives where it matters: the key is not
  // painted, answered() does not count it, and position() will not answer for
  // it. A malformed key is still dropped outright.
  const rec = w.__store.__reconcilers.yourFile;
  must(typeof rec === "function", "no 'yourFile' reconciler was registered — a pull cannot land");
  const poisoned = { version: 1, updatedAt: 9, answers: {} };
  poisoned.answers.lands_preserve = { position: "support", updatedAt: 9 };
  poisoned.answers[foreign] = { position: "oppose", updatedAt: 9 };
  poisoned.answers.__proto__x = { position: "support", updatedAt: 9 };
  rec(poisoned, { dirty: false });
  const after = answeredMap(w);
  eq(after.lands_preserve.position, "support", "the legal answer did not survive the pull");
  ok(!after.__proto__x, "a malformed key got past the shape gate");
  eq(w.PDXYourFile.answered().length, 1, "the count read an answer outside this shell's vocabulary");
  eq(w.PDXYourFile.position(foreign), null, `the foreign key "${foreign}" became answerable after a pull`);
  ok(String(w.PDXYourFile.bodyHtml()).indexOf('data-pdxyf-row="' + foreign + '"') < 0,
    `the foreign key "${foreign}" was painted as a row after a pull`);
  eq(rowsOf(w.PDXYourFile.bodyHtml()).length, VOCAB.length, "the panel changed width after a pull");
}

// ═════════════════════════════════════════════════════════════════════════════
section("2 · save + reload keeps the answers for that uid");
// ═════════════════════════════════════════════════════════════════════════════
{
  // ── Signed out: the rows still show, nothing saves, and it says why.
  const out = boot({ uid: null });
  const outHtml = out.PDXYourFile.bodyHtml();
  eq(rowsOf(outHtml).length, N_ISSUES, "a signed-out reader is not offered the whole vocabulary");
  has(outHtml, "Sign in to keep your PersonalDex.", 'the signed-out panel is missing "Sign in to keep your PersonalDex."');
  eq((outHtml.match(/disabled aria-disabled="true"/g) || []).length, N_OPTS,
    `signed out, all ${N_OPTS} controls should be disabled`);
  eq(out.PDXYourFile.set("housing", "support"), false, "a signed-out write was accepted");
  eq(Object.keys(answeredMap(out)).length, 0, "a signed-out write persisted something");
  eq(Object.keys(out.__store.__slots).length, 0, "a signed-out session wrote to the store");
  eq(out.__store.isDirty("yourFile"), false, "a signed-out session marked the collection for a push");

  // ── Signed in: a run of answers, all of them stored, and the collection is
  // queued for the push that carries them to the uid's own snapshot row.
  const backing = {};
  const w = boot({ uid: "u_alice", backing });
  const PLAN = {
    lands_preserve: "support", housing: "mixed", housing_build: "support",
    gun_rights: "oppose", public_schools: "support", school_choice: "oppose",
    energy_production: "mixed", lower_taxes: "unsure",
  };
  Object.keys(PLAN).forEach((k) => {
    ok(w.PDXYourFile.set(k, PLAN[k]) === true, `set(${k}) was refused while signed in`);
  });
  eq(w.PDXYourFile.answered().length, Object.keys(PLAN).length, "not every answer in the plan was recorded");
  eq(w.__store.isDirty("yourFile"), true, "the answers were never queued for a push");
  has(Object.keys(w.__store.__collections).join(","), "yourFile",
    "the 'yourFile' collection was never declared");
  const snap = w.__store.__snapshots.yourFile;
  must(typeof snap === "function", "no 'yourFile' snapshot provider — nothing can be pushed");
  eq(Object.keys(snap().answers).length, Object.keys(PLAN).length,
    "the pushed snapshot does not carry the answers");

  // One answer per issue: re-answering REPLACES, it does not accumulate.
  w.PDXYourFile.set("gun_rights", "support");
  eq(w.PDXYourFile.position("gun_rights"), "support", "re-answering did not replace the answer");
  eq(w.PDXYourFile.answered().length, 8, "re-answering added a row");

  // The key it wrote is this account's, and the guest key stayed empty.
  const keys = Object.keys(backing);
  eq(keys.length, 1, `expected exactly one storage key, got ${JSON.stringify(keys)}`);
  has(keys[0], "u_alice", "the stored key is not namespaced to the signed-in uid");
  ok(!Object.prototype.hasOwnProperty.call(backing, YF.KEY),
    "a signed-in answer was written to the shared guest key");

  // ── THE RELOAD. A cold boot over the same storage, same uid: the answers are
  // still there, all of them, unchanged.
  const w2 = boot({ uid: "u_alice", backing });
  eq(w2.PDXYourFile.answered().length, 8, "a reload lost the answers");
  Object.keys(PLAN).forEach((k) => {
    const want = k === "gun_rights" ? "support" : PLAN[k];
    eq(w2.PDXYourFile.position(k), want, `a reload changed the answer for ${k}`);
  });
  eq(rowsOf(w2.PDXYourFile.bodyHtml()).filter((k) => k).length, N_ISSUES,
    "the reloaded panel is not the whole vocabulary");
  eq((w2.PDXYourFile.bodyHtml().match(/aria-pressed="true"/g) || []).length, 8,
    "the reloaded panel does not show the saved answers as pressed");
  eq(w2.__store.isDirty("yourFile"), false, "a plain reload marked the collection dirty");

  // ── …FOR THAT UID. A different account on the same device sees none of it,
  // and cannot push it back up under their own name.
  const bob = boot({ uid: "u_bob", backing });
  eq(bob.PDXYourFile.answered().length, 0, "a second account on this device can read the first's file");
  eq(Object.keys(bob.__store.__snapshots.yourFile().answers).length, 0,
    "the second account's push would carry the first account's answers");
  bob.PDXYourFile.set("housing", "oppose");
  eq(bob.PDXYourFile.position("housing"), "oppose", "the second account cannot answer");
  eq(Object.keys(backing).length, 2, "the two accounts are sharing one storage key");

  // Signing back in restores the first account's file — the outgoing one was
  // isolated, never cleared.
  const back = boot({ uid: "u_alice", backing });
  eq(back.PDXYourFile.answered().length, 8, "signing back in did not restore the file");
  eq(back.PDXYourFile.position("housing"), "mixed", "the other account's answer bled through");

  // The live account switch, not just a cold boot with a different uid.
  const sw = boot({ uid: "u_alice", backing });
  eq(sw.PDXYourFile.answered().length, 8, "the switch fixture did not start with the file");
  sw.PDXYourFile.setAccount("u_bob");
  eq(sw.PDXYourFile.answered().length, 1, "an account switch did not repoint the file");
  sw.PDXYourFile.setAccount(null);
  eq(sw.PDXYourFile.answered().length, 0, "signing out did not fall back to the empty guest file");
}

// ═════════════════════════════════════════════════════════════════════════════
section("3 · the alignment path consumes the answers");
// ═════════════════════════════════════════════════════════════════════════════
{
  const w = boot({ uid: "u_align" });
  const LEVELS = w.ALIGN_LEVELS || ["strongly_support", "support", "neutral", "oppose", "strongly_oppose"];

  // The read-first hop, per answer. Support and Oppose are sides; Mixed is the
  // engine's neutral; 'Not sure' is NOT a level, which is what keeps a reader's
  // own silence out of the match instead of guessed at.
  w.PDXYourFile.set("lands_preserve", "support");
  eq(sideOf(w, "lands_preserve"), "support", "a Support answer is not read as a support level");
  w.PDXYourFile.set("lands_preserve", "oppose");
  eq(sideOf(w, "lands_preserve"), "oppose", "an Oppose answer is not read as an oppose level");
  w.PDXYourFile.set("lands_preserve", "mixed");
  eq(sideOf(w, "lands_preserve"), "neutral", "a Mixed answer is not read as neutral");
  w.PDXYourFile.set("lands_preserve", "unsure");
  eq(sideOf(w, "lands_preserve"), null, "'Not sure' put a side into the match");
  ok(LEVELS.indexOf("unsure") < 0, "'unsure' became an alignment level");

  // IT ANSWERS ONLY WHERE THE READER ANSWERED. The offered list is the whole
  // issue vocabulary now, so "not one of the eight" is no longer the boundary —
  // SILENCE is. Every key the reader has not set falls through to the signature
  // exactly as before this file existed, and an offered-but-blank row writes no
  // level of its own. That is the half the widening could have broken: 121 rows
  // that each seeded a neutral would hand the engine a full selection nobody
  // filled in.
  const unanswered = YF.KEYS.filter((k) => !w.PDXYourFile.position(k));
  ok(unanswered.length > 100,
    `only ${unanswered.length} of ${N_ISSUES} keys are unanswered — the fixture answered too much`);
  unanswered.forEach((k) => {
    ok(sideOf(w, k) === null, `the file answered for "${k}", which the reader never set`);
    ok(!(k in w._alignIntensity), `the file wrote a level for "${k}", which the reader never set`);
  });

  // PRECEDENCE: the file is read FIRST — it REPLACES whatever the signature was
  // holding for one of its eight, rather than losing a tie to it. Seed a
  // contradicting level (and its membership, the way the tool itself would) and
  // then answer the file: the answer is what the lanes resolve.
  w.alignSetIntensity("gun_rights", "strongly_support");
  eq(sideOf(w, "gun_rights"), "strongly_support", "the seeded signature level did not take");
  w.PDXYourFile.set("gun_rights", "oppose");
  eq(sideOf(w, "gun_rights"), "oppose", "the signature overrode Your file on one of the eight");

  // The same precedence on the path that matters across devices: a signature
  // pulled from another device is a full REPLACEMENT of the selection, so it can
  // arrive holding a stale level for one of the eight — or none at all. adopt()
  // is what puts the reader's own answers back on top.
  w.alignSetIntensity("gun_rights", "strongly_support");
  eq(sideOf(w, "gun_rights"), "strongly_support", "the stale level did not take");
  w.PDXYourFile.adopt();
  eq(sideOf(w, "gun_rights"), "oppose", "adopt() did not restore the file's own side over a stale one");

  // PROJECTION: the engine only scores issues the reader has PICKED, and a
  // dozen surfaces gate their match readout on that set being non-empty — so a
  // sided answer has to land in it, through the tool's own entry point.
  const fresh = boot({ uid: "u_proj" });
  eq(fresh._alignIssues.size, 0, "the selection did not start empty");
  eq(fresh._calcAlignmentScore("curtis"), null, "an empty selection should score nothing");
  fresh.PDXYourFile.set("lands_preserve", "support");
  fresh.PDXYourFile.set("energy_production", "oppose");
  ok(fresh._alignIssues.has("lands_preserve"), "a sided answer was not projected into the selection");
  ok(fresh._alignIssues.has("energy_production"), "the second sided answer was not projected");
  eq(fresh._alignIssues.size, 2, "projection added something that was not answered");
  // 'Not sure' withdraws the side this file put there, rather than leaving a
  // stale one behind.
  fresh.PDXYourFile.set("energy_production", "unsure");
  ok(!fresh._alignIssues.has("energy_production"), "'Not sure' left its old side in the selection");
  eq(fresh._alignIssues.size, 1, "'Not sure' removed more than its own issue");

  // A COLD BOOT ADOPTS THEM. The alignment read has the reader's sides without
  // the panel ever being opened on this device — which is the whole point of a
  // file that other surfaces compare against.
  const cold = boot({ uid: "u_proj2", backing: (() => {
    const b = {};
    const seed = boot({ uid: "u_proj2", backing: b });
    seed.PDXYourFile.set("lands_preserve", "support");
    seed.PDXYourFile.set("gun_rights", "oppose");
    return b;
  })() });
  // Adoption happens AT PARSE, not on a timer. This assertion used to read
  // `size === 0` here and only expect the sides after an explicit adopt() call —
  // which passed because the sandbox's setTimeout is a no-op and the module's
  // arrival was queued on one. That was the same defect that stopped a cold
  // /#your-file from opening, so the contract is now the strict one: by the time
  // this module has been evaluated, the reader's sides are in the selection.
  eq(cold._alignIssues.size, 2, "a cold boot did not adopt the file's sides at parse");
  eq(sideOf(cold, "gun_rights"), "oppose", "the adopted side is not the file's side");
  // And calling it again changes nothing — projectOne compares before it writes.
  cold.PDXYourFile.adopt();
  eq(cold._alignIssues.size, 2, "a second adopt() widened the selection");
  eq(sideOf(cold, "gun_rights"), "oppose", "a second adopt() moved the adopted side");

  // AND IT MOVES A REAL SCORE. Same politician, same selection, one answer
  // flipped: the number the engine returns has to change, or "reads these
  // these" is decoration.
  const scored = boot({ uid: "u_score" });
  const PIDS = Object.keys(scored.CMP_DATA || {});
  must(PIDS.length > 0, "CMP_DATA is empty — no politician to score against");
  let moved = 0, sameCount = 0;
  const CHECK = ["lands_preserve", "gun_rights", "lower_taxes", "energy_production"];
  CHECK.forEach((key) => {
    const a = boot({ uid: "u_s_a" });
    a.PDXYourFile.set(key, "support");
    const b = boot({ uid: "u_s_b" });
    b.PDXYourFile.set(key, "oppose");
    PIDS.forEach((pid) => {
      const sa = a._calcAlignmentScore(pid);
      const sb = b._calcAlignmentScore(pid);
      if (sa == null || sb == null) return;
      if (sa !== sb) moved++; else sameCount++;
    });
  });
  ok(moved > 0, `flipping an answer never moved a score (${moved} moved / ${sameCount} identical)`);
  ok(moved > sameCount / 4, `flipping an answer barely reached the score (${moved} moved / ${sameCount} identical)`);

  // The breakdown lane reads the same resolved side, so the number and the
  // explanation of the number cannot disagree.
  const bd = boot({ uid: "u_bd" });
  bd.PDXYourFile.set("lands_preserve", "oppose");
  // The first pid the engine will actually score — a candidate with no signal on
  // the answered issue scores null in both lanes, which would make this vacuous.
  const scorable = PIDS.filter((pid) => bd._calcAlignmentScore(pid) != null);
  ok(scorable.length > 0, "no politician scores against an answered file");
  const brk = bd._calcAlignmentBreakdown(scorable[0]);
  ok(brk && typeof brk === "object", "the breakdown lane returned nothing for an answered file");
  // Both lanes are looking at the same answer, so they cannot disagree about it:
  // the breakdown's own per-issue row has to report the FILE's level, not the
  // signature default the engine would otherwise have used.
  const brkRow = (brk && brk.issues ? brk.issues : []).filter((r) => r && r.key === "lands_preserve")[0];
  ok(!!brkRow, "the breakdown does not name the issue the file answered");
  eq(brkRow && brkRow.intensity, "oppose",
    "the breakdown row reports a different user side than Your file holds");
  // AND THE TWO LANES WERE NOT TOUCHED TO GET ANY OF THIS. Both still resolve the
  // user side the way HEAD does; the file reaches them through the selection they
  // already read. That is what keeps this pass out of the pinned half of the
  // alignment engine (see AT_SEAMS in scripts/v103-chrome-seams.mjs) — and it is
  // also why the two lanes cannot disagree with each other about an answer.
  eq((strip(ALIGN_JS).match(/var _userIntensity = _alignMigrateLevel\(_alignIntensity\[issueKey\] \|\| ALIGN_DEFAULT_LEVEL\);/g) || []).length, 2,
    "a scoring lane's user-side resolution was rewritten — the projection is supposed to make that unnecessary");

  // Read-only in that direction: the alignment tool never writes the file.
  const AC = strip(ALIGN_JS);
  ["PDXYourFile.set", "PDXYourFile.setAccount"].forEach((n) => {
    lacks(AC, n, "alignment-tool.js writes into Your file");
  });
}

// ═════════════════════════════════════════════════════════════════════════════
section("4 · the Forum store is untouched");
// ═════════════════════════════════════════════════════════════════════════════
{
  // OBSERVED. Drive the whole feature — open, answer a run of rows, re-answer,
  // withdraw, take a pull, close — and then look at what left the module.
  const w = boot({ uid: "u_quiet" });
  openPanel(w);
  YF.KEYS.forEach((k, i) => w.PDXYourFile.set(k, ["support", "oppose", "mixed", "unsure"][i % 4]));
  w.PDXYourFile.set("housing", "oppose");
  w.__store.__reconcilers.yourFile({ version: 1, updatedAt: 1, answers: { housing: { position: "support", updatedAt: 1 } } }, { dirty: true });
  w.PDXYourFile.close();

  eq(w.__fetched.length, 0, `the feature made ${w.__fetched.length} network call(s): ${w.__fetched.join(", ")}`);
  eq(w.__forumCalls.length, 0, `the feature called PDXForum: ${w.__forumCalls.join(", ")}`);
  const hashes = w.__pushed.filter((u) => u.indexOf("#") >= 0).map((u) => u.slice(u.indexOf("#")));
  hashes.forEach((h) => eq(h, "#your-file", `the feature navigated to "${h}"`));
  ok(w.__pushed.length > 0, "the overlay never stamped its address");
  eq(w.location.hash, "", "closing the file did not put the address back");

  // The only storage this feature owns is its own key.
  Object.keys(w.__store.__slots).forEach((k) => {
    ok(k.indexOf(YF.KEY) === 0, `the feature wrote a foreign storage key: "${k}"`);
  });
  // (Other modules in the sandbox use raw localStorage; what matters is that
  // THIS feature's data went through the store, so it can be pushed at all.)
  Object.keys(w.__raw).forEach((k) => {
    ok(k.indexOf(YF.KEY) < 0, `the feature bypassed PDXStore to write raw localStorage: "${k}"`);
  });
  // And the only collection it dirtied is its own.
  eq(Object.keys(w.__store.__dirty).join(","), "yourFile",
    "the feature marked a collection other than its own for a push");
  // Every event it fired is its own.
  w.__events.forEach((ev) => {
    ok(String(ev && ev.type).indexOf("pdx-your-file") === 0,
      `the feature dispatched a foreign event: "${ev && ev.type}"`);
  });

  // AND AT SOURCE. There is no POST in the file at all, and none of the forum,
  // room or poll vocabulary.
  ["fetch(", "XMLHttpRequest", "sendBeacon", "/api/", "PDXForum", "open-forum",
   "dd_poll_answers", "dd_threads", "dd_replies", "PDXDistrictRoom", "pdx_forum",
   "startThreadFor", "openForTopic", "residency"].forEach((needle) => {
    lacks(YF_CODE, needle, "your-file.js reaches for the forum / room / poll layer");
  });
  // Nor any of the things the brief ruled out.
  ["stripe", "Stripe", "grant", "Grant", "pack", "party", "myMatch", "my_match"].forEach((needle) => {
    lacks(YF_CODE, needle, "your-file.js reaches into ruled-out territory");
  });

  // The server half is an allow-list widening and nothing more: one collection
  // added, no new table, no new endpoint.
  has(SYNC_FN, '"yourFile"', "the sync function does not allow the 'yourFile' collection");
  ["saved", "team", "evidence", "impact", "stances"].forEach((c) => {
    has(SYNC_FN, `"${c}"`, `the sync function dropped the '${c}' collection`);
  });
  lacks(SYNC_FN, "dd_poll_answers, ", "the sync function started writing poll answers");
  eq((SYNC_FN.match(/CREATE TABLE/gi) || []).length, 0, "the sync function grew a table");
}

// ═════════════════════════════════════════════════════════════════════════════
section("5 · one address, one control in Door 2, and the copy");
// ═════════════════════════════════════════════════════════════════════════════
{
  // ONE ADDRESS, and it is documented in the module that owns it.
  eq(YF.HASH, "#your-file", "the overlay does not own #your-file");
  has(YF_JS, "#your-file", "the module does not document its address");
  lacks(YF_CODE, "#open-forum", "the module knows the forum's address");

  // THE COPY, exactly.
  eq(YF.COPY.line, COPY_LINE, "the panel's one line is not the copy the brief specifies");
  has(boot({ uid: "u_copy" }).PDXYourFile.bodyHtml() + boot({ uid: null }).PDXYourFile.bodyHtml(),
    "Sign in to keep your PersonalDex.", "the signed-out line is not painted");
  const head = boot({ uid: "u_copy2" });
  openPanel(head);
  const panel = head.__nodes.find((n) => n.id === "pdx-your-file-head");
  ok(panel && String(panel.innerHTML).indexOf(COPY_LINE) >= 0,
    "the copy line is not painted on the panel");

  // THE PAGE LOADS IT — script and stylesheet both.
  has(INDEX, 'src="/your-file.js"', "index.html does not load your-file.js");
  has(INDEX, 'href="/your-file.css"', "index.html does not load your-file.css");
  // After the engine, because the projection calls into it.
  ok(INDEX.indexOf('src="/alignment-tool.js"') < INDEX.indexOf('src="/your-file.js"'),
    "your-file.js loads before the alignment engine it projects into");

  // DOOR 2: ONE control, in the action row that was already there. Comments are
  // stripped first: the markup carries one such control, and the note next to it
  // that explains why is not a second one.
  const INDEX_TAGS = INDEX.replace(/<!--[\s\S]*?-->/g, " ");
  const wrm = INDEX_TAGS.slice(INDEX_TAGS.indexOf('id="who-represents-me"'));
  // THE BAND, BOUNDED BY ITS OWN </section>, NOT BY A CHARACTER COUNT. The
  // window used to be a fixed 20,000 and then 34,000 characters — a cheap way of
  // saying "in the door, not somewhere else on a 2 MB page". Each time the band
  // grew (a location setter above the row, then its inline scripts) the row slid
  // past the edge and the window reported a missing control that was right
  // there. The section's own close tag is the actual boundary of the door.
  const wrmEnd = wrm.indexOf("</section>");
  const wrmBlock = wrm.slice(0, wrmEnd > 0 ? wrmEnd : 60000);
  // THE CONTROL IS AN ADDRESS NOW, AND data-pdxyf-open IS GONE FROM THE PAGE.
  // It used to be counted here: exactly one <a href="#your-file"
  // data-pdxyf-open="1">, an overlay opened on whatever document the reader was
  // standing on. The file is a document at /me, so the same control in the same
  // row is a plain link to it and the hook is not in the served markup at all.
  //
  // THE COUNT IS ZERO ON PURPOSE, and it is a mechanical claim rather than
  // tidiness: on a non-/me document your-file.js answers that hook by
  // redirecting and returning false — deliberately not claiming the click — so
  // an anchor still carrying it would fire the module's location.replace AND
  // its own href. Two navigations for one tap, and a Back that lands nowhere
  // the reader was.
  eq((INDEX_TAGS.match(/data-pdxyf-open/g) || []).length, 0,
    "a control in the served markup still carries data-pdxyf-open on top of a real href — that is two " +
    "navigations for one tap");
  has(wrmBlock, 'href="/me"', "the Your file control is not in the Who Represents Me door");
  has(wrmBlock, "Your file", 'the control is not labelled "Your file"');
  // In the existing row, not a new one: it sits in the same .wrm-ctarow it was
  // added to.
  //
  // AND THAT ROW IS DOWN TO THIS ONE CONTROL, WHICH IS THE POINT AND NOT A LOSS.
  // It used to hold "See who represents me" and "Find it on the map" beside the
  // file link, and both of those were location controls: buttons whose job was
  // to scroll to this band and open a picker, sitting inside the band they
  // scrolled to. The one location setter is now at the top of this same section,
  // so the two of them were controls that went and fetched the thing the reader
  // was already looking at. What this pin defends is that the file link is in
  // the band's own action row rather than promoted to a nav pill, so it is
  // stated that way: the row exists, the link is in it, and the location
  // controls that used to share it are gone from the whole band rather than
  // moved somewhere else in it.
  const row = wrmBlock.slice(wrmBlock.indexOf('class="wrm-ctarow"'));
  const rowEnd = row.indexOf("</div>");
  ok(rowEnd > 0, "the .wrm-ctarow action row has left the band, so the file control has no row to be in");
  has(row.slice(0, rowEnd), 'href="/me"', "the control was not put in the existing action row");
  lacks(wrmBlock, "See who represents me",
    "a 'see who represents me' control is back inside the band it scrolls to — one setter means the band " +
    "offers the setter, not a button that goes and finds it");
  lacks(wrmBlock, "Find it on the map",
    "a second map control is back in the band's action row, beside the setter that already offers one");
  // STILL NOT A NAV PILL. The mobile drawer does carry one /me entry — but it is
  // the entry that used to read "🎯 My Stances" and point at #my-stances, a
  // scroll to a homepage region that was the file's SECOND editor. Repointing an
  // entry that was already there is the opposite of adding a pill, and the way
  // this stays honest is the count: exactly one, and no #my-stances link left in
  // the drawer to drift away from it.
  // The probe ends at the hero. It used to end at the lookup band, which sat
  // right under the hero; since PHASE 2 the band is a closed tool further down,
  // and the hero now carries its own destinations grid (<nav
  // id="pdx-home-destinations">, whose "Your File" door is a hero card, not a
  // bar entry) — reading past the hero would count that card as a nav pill.
  must(INDEX_TAGS.indexOf('<section id="hero"') > 0, "index.html no longer has the #hero section the nav probe ends at");
  const nav = INDEX_TAGS.slice(0, INDEX_TAGS.indexOf('<section id="hero"'));
  const navBlob = nav.slice(Math.max(0, nav.length - 400000)).match(/<nav[\s\S]*?<\/nav>/g)?.join(" ") || "";
  ok(navBlob.length > 1000, "the nav probe matched nothing");
  lacks(navBlob, "data-pdxyf-open", "the overlay hook was added to the nav");
  // TWO ENTRIES, AND BOTH WERE ALREADY THERE. The count was one when the mobile
  // drawer's "🎯 My Stances" row was repointed; the later pass that moved My
  // Saved off the homepage repointed a SECOND already-existing row — the
  // desktop rooms menu's "My Saved Evidence", now "My Workspace" — to the same
  // address, because the panel it used to open no longer ships. That is still a
  // repointing and not a pill: what this guard is actually for is the PRIMARY
  // BAR, which must gain nothing, and a stray #my-stances left behind to drift
  // away from whichever row now owns the file. Both are asserted below, so the
  // count here is a ceiling on rooms rows rather than the claim itself.
  const navMe = (navBlob.match(/href="\/me"/g) || []).length;
  ok(navMe >= 1 && navMe <= 2,
    `the nav carries ${navMe} entries for the reader's file — more than the two repointed rooms rows is the pill this forbids`);
  lacks(navBlob, 'href="#my-stances"',
    "the nav still points at the homepage stance region, which is the second editor this pass removes");
  // A real anchor, so it can be copied and middle-clicked — and now bookmarked,
  // which a hash on a 2.24 MB homepage never was.
  has(wrmBlock, 'href="/me"', "the control is not a real link to the address");

  // THE SHELL WAS INVALIDATED. /alignment-tool.js and / are precached, and both
  // changed, so a stale shell would serve the old engine against the new file.
  const ver = (SW.match(/CACHE_VERSION\s*=\s*'(v\d+)'/) || [])[1];
  ok(ver && Number(ver.slice(1)) >= 162, `the service worker cache version was not bumped (${ver})`);
  lacks(SW.match(/SHELL_ASSETS[\s\S]{0,4000}/)?.[0] || "", "/your-file.js",
    "your-file.js was precached into the shell");

  // NOT A SCORECARD, AND NOT A METER. No verdict palette on the reader's own
  // positions: a reader's position cannot come out right or wrong.
  ["#16a34a", "#22c55e", "#dc2626", "#ef4444", "#15803d", "#b91c1c"].forEach((hex) => {
    lacks(YF_CSS, hex, "the verdict palette is used on the reader's own positions");
  });
  ["grade", "score", "rank", "percentile", "0-100"].forEach((n) => {
    lacks(strip(YF_CSS).toLowerCase(), n, "the panel carries scorecard vocabulary");
  });
  lacks(YF_CODE, "Math.round(", "the panel computes a number");
}

// ─────────────────────────────────────────────────────────────────────────────
// 6 · THE ADDRESS ANSWERS, AND IT ANSWERS ONCE
// ─────────────────────────────────────────────────────────────────────────────
// The bug this section exists to keep fixed: #your-file was reachable and the
// module was on the page, but https://politidex.fyi/#your-file painted the
// homepage. The arrival was a setTimeout(0) plus a 'load' listener, and a
// macrotask runs AFTER every DOMContentLoaded handler on the document — so on
// this homepage the hash had to survive a queue of other people's arrival code
// before this file ever looked at it.
//
// THE ADDRESS IS A DOCUMENT NOW, and the fix above is what made that possible to
// do without breaking the links already out in the world. A hash cannot be
// bookmarked onto a 2.24 MB homepage honestly, cannot be linked to a friend as
// "where I keep my positions", and Back out of it meant "the front page,
// roughly where you were". /me is the file's address; #your-file is a redirect
// to it; and the same account had a SECOND door ("My Views") that scrolled to a
// different region of the same homepage, which is the drift this closes.
//
// So there are TWO documents and the arrival has two answers, and BOTH halves
// are asserted here rather than inferred from source text:
//
//   ON ANY OTHER DOCUMENT  it hops to /me and opens nothing. Exactly one
//     location.replace — not assign, because a redirect must consume the entry
//     it arrived on: with assign, one Back would land on #your-file and be
//     redirected again, and a reader pressing Back could not leave.
//   ON /me (__PDX_ME_DOC)  it is not a redirect at all. The rows are
//     region b of that page, so the hash is a region and the answer is to
//     reveal it — through the desk's own goTab, so Back still returns to what
//     the reader was reading.
//
// Every assertion below runs in a sandbox whose setTimeout is a NO-OP and whose
// 'load' event never fires. That is the point: if the address answers here, it
// answered while the module was being parsed, waiting on nothing.
section("6 · the address answers once, and the visible controls reach it");
{
  // ── COLD LOAD ON EVERY OTHER DOCUMENT: ONE HOP, NO PANEL ──────────────────
  const cold = boot({ uid: "u_cold", hash: "#your-file" });
  must(cold.PDXYourFile, "PDXYourFile missing on the cold arrival boot");
  ok(!cold.PDXYourFile.isOpen(),
    "a cold visit to /#your-file opened the overlay instead of going to the file's own address");
  ok(!cold.document.getElementById("pdx-your-file"),
    "the arrival built the overlay on a document that is not /me — the redirect must open nothing");
  eq(cold.__replaced.join(","), "/me",
    `a cold /#your-file did not perform exactly one replace to /me (replaced: ${cold.__replaced.join(",")})`);
  eq(cold.__assigned.length, 0,
    "the redirect pushed a history entry instead of consuming the one it arrived on — Back would land on " +
    "#your-file and redirect again, and the reader could not leave");
  eq(cold.PDXYourFile.isMeDoc(), false, "the module thinks a plain document is /me");

  // AND ONCE PER DOCUMENT, NOT ONCE PER GESTURE. Both entry points can fire for
  // one intent — the hash lands AND a captured click resolves — and two
  // replace() calls in one task is two redirects for one tap. The latch makes it
  // one for the lifetime of the document, which is all a redirect ever needs.
  (cold.__docOn["DOMContentLoaded"] || []).forEach((f) => f({ type: "DOMContentLoaded" }));
  (cold.__winOn["load"] || []).forEach((f) => f({ type: "load" }));
  eq(cold.__replaced.length, 1,
    `DOMContentLoaded / load turned one arrival into ${cold.__replaced.length} redirects`);

  // ── AND ON /me IT IS NOT A REDIRECT ──────────────────────────────────────
  {
    const asked = [];
    const me = boot({
      uid: "u_me", hash: "#your-file", meDoc: true,
      desk: { goTab: (t) => { asked.push(String(t)); return true; } },
    });
    eq(me.PDXYourFile.isMeDoc(), true, "the flag me.html sets is not what the module reads");
    eq(me.__replaced.length + me.__assigned.length, 0,
      "the file's own document redirected to itself — /me#your-file is a region on this page, not a hop");
    ok(!me.document.getElementById("pdx-your-file"),
      "/me built the overlay as well as the inline rows — that is two editors of one list");
    eq(asked.join(","), "positions",
      `the arrival on /me did not ask the desk for its positions region (asked: ${asked.join(",")})`);
    // The desk owns how a region is landed on. This module must not hold a
    // second copy of that knowledge: no hash write, no pushState of its own.
    eq(me.__pushed.length, 0, "your-file.js pushed its own history entry on /me instead of asking the desk");

    // THE SAME EDITOR, PAINTED INTO THE DESK'S HOST. Same two ids, so render(),
    // patchRow(), headHtml(), bodyHtml(), countSentence() and set() all address
    // it unchanged — one editor, two presentations.
    const host = me.document.createElement("div");
    host.id = "me-positions-host";
    eq(me.PDXYourFile.inline(host), true, "the editor refused a usable host on /me");
    eq(me.PDXYourFile.isInline(), true, "inline() painted but does not report itself mounted");
    ok(!!me.document.getElementById("pdx-your-file-head"), "the inline editor has no letterhead");
    ok(!!me.document.getElementById("pdx-your-file-scroll"), "the inline editor has no body");
    eq((me.PDXYourFile.bodyHtml().match(/data-pdxyf-set/g) || []).length, N_OPTS,
      "the inline editor does not offer every row with four options");
    // And the overlay is still not there. /me has one editor on it.
    ok(!me.document.getElementById("pdx-your-file"),
      "mounting the inline editor also built the overlay");
    eq(me.PDXYourFile.inline(host), true, "a second inline() call on the same host failed");
    eq(me.__nodes.filter((n) => n.id === "pdx-your-file-head").length, 1,
      "a second inline() built a second letterhead");
  }

  // ── THE OVERLAY FALLBACK STILL WORKS ─────────────────────────────────────
  // The panel is not dead code: a document that answers neither the flag nor the
  // /me rewrite — an older shell, a stale service-worker entry — still gets the
  // editor rather than a control that does nothing. openPanel() reaches it by
  // the shipped path (see its note): the redirect is spent, so open() builds.
  openPanel(cold);
  ok(cold.PDXYourFile.isOpen(), "with the redirect spent, open() did not fall through to the overlay");
  const panel = cold.document.getElementById("pdx-your-file");
  ok(!!panel, "the overlay fallback was never built");
  eq(panel && panel.hidden, false, "the overlay was built but left hidden");
  eq(panel && panel.style.display, "flex", "the overlay was built but not displayed");
  // The rows are painted on the opening, not after some later beat.
  eq((cold.PDXYourFile.bodyHtml().match(/data-pdxyf-set/g) || []).length, N_OPTS,
    "the panel did not paint every row with four options");
  // Arriving twice must not build a second overlay.
  (cold.__docOn["DOMContentLoaded"] || []).forEach((f) => f({ type: "DOMContentLoaded" }));
  (cold.__winOn["load"] || []).forEach((f) => f({ type: "load" }));
  ok(cold.PDXYourFile.isOpen(), "the panel closed itself on DOMContentLoaded / load");
  eq(cold.__nodes.filter((n) => n.id === "pdx-your-file").length, 1,
    "a second arrival built a second overlay");

  // NOTHING WAS WAITED ON. A cold arrival must not have reached the network, and
  // it must not depend on the roster being resolved.
  eq(cold.__fetched.length, 0, `the arrival caused a network call: ${cold.__fetched.join(", ")}`);
  eq(cold.__forumCalls.length, 0, "the arrival poked the forum");
  const ARRIVAL = strip(YF_JS).slice(strip(YF_JS).indexOf("function arrive"));
  ["pdxLocalSeatsForMe", "PDXWhoRepresentsMe", "pdxFindMyReps", "CMP_DATA", "roster"].forEach((n) => {
    lacks(ARRIVAL, n, "the arrival waits on the roster");
  });

  // ── SIGNED OUT, THE ROWS STILL SHOW ──────────────────────────────────────
  // On /me, because that is where a signed-out reader now meets them: the
  // honest sign-in line and the rows disabled, not a blank page and not a
  // fake set of answers.
  const out = boot({ hash: "#your-file", meDoc: true });
  const outHost = out.document.createElement("div");
  outHost.id = "me-positions-host-out";
  eq(out.PDXYourFile.inline(outHost), true, "a signed-out reader on /me gets no editor at all");
  const outBody = out.PDXYourFile.bodyHtml();
  eq((outBody.match(/data-pdxyf-set/g) || []).length, N_OPTS,
    "signed out, the issues are not all offered");
  has(outBody, "disabled", "signed out, the controls are not disabled");
  has(outBody, "Sign in to keep your PersonalDex.", "signed out, the panel does not say what is missing");

  // ── CLOSE RESTORES THE PREVIOUS HASH ─────────────────────────────────────
  // Still the fallback's contract, and it still holds: arriving cold there IS no
  // previous hash, so closing must leave the address bare rather than invent one.
  cold.PDXYourFile.close();
  ok(!cold.PDXYourFile.isOpen(), "close() left the panel open");
  eq(cold.location.hash, "", "closing a cold arrival did not clear the address");

  // ── AN IN-APP HASHCHANGE IS A REDIRECT TOO ───────────────────────────────
  // The reader was somewhere else and the address became #your-file — a link in
  // body copy, a restored tab, an anchor whose click this module never saw. One
  // hop, no panel; the hash listener and the boot share the one arrival function
  // and therefore share the one answer.
  const inapp = boot({ uid: "u_inapp", hash: "#say-vs-do" });
  ok(!inapp.PDXYourFile.isOpen(), "the panel opened at an address it does not own");
  eq(inapp.__replaced.length, 0, "an address the module does not own caused a redirect");
  inapp.location.hash = "#your-file";
  inapp.location.href = "https://politidex.fyi/#your-file";
  (inapp.__winOn["hashchange"] || []).forEach((f) => f({
    type: "hashchange",
    oldURL: "https://politidex.fyi/#say-vs-do",
    newURL: "https://politidex.fyi/#your-file",
  }));
  eq(inapp.__replaced.join(","), "/me", "an in-app hashchange to #your-file did not go to the file's address");
  ok(!inapp.PDXYourFile.isOpen(), "an in-app hashchange built the overlay instead of hopping");

  // AND THE FALLBACK STILL RESTORES WHERE THEY WERE. With the hop spent, the
  // panel opens — and closing it puts the reader back at the address they came
  // from, read off the hashchange's oldURL rather than guessed.
  openPanel(inapp);
  ok(inapp.PDXYourFile.isOpen(), "the overlay fallback did not open after the hop was spent");
  inapp.PDXYourFile.close();
  ok(!inapp.PDXYourFile.isOpen(), "close() left the panel open after an in-app open");
  eq(inapp.location.hash, "#say-vs-do", "close() did not restore the previous hash");

  // ONE open path, used by both. The hash listener must not carry its own.
  const WIRE = strip(YF_JS);
  eq((WIRE.match(/\barrive\(\)/g) || []).length >= 4, true,
    "the hash events and the boot do not share one arrival function");

  // ── TWO VISIBLE CONTROLS ─────────────────────────────────────────────────
  // Who Represents Me. The band's cold CTA row already had one, but
  // `.wrm[data-located] .wrm-cold` hides that whole block the moment a location
  // resolves — so the RESOLVED action row is the one a returning visitor sees,
  // and it is the row that had no control at all.
  has(INDEX, ".wrm[data-located] .wrm-cold{display:none;}",
    "the cold block is no longer location-gated — re-check where the control belongs");
  const NEXT = WRM_JS.slice(WRM_JS.indexOf("function nextActions"));
  const nextEnd = NEXT.indexOf("\n  //");
  const nextBody = NEXT.slice(0, nextEnd > 0 ? nextEnd : 4000);
  has(nextBody, "yourFileButton", "the resolved action row has no Your file control");
  has(WRM_JS, 'href="/me"', "the resolved control is not a real link to the file's own address");
  // Stripped, because the note next to the control explaining WHY the hook is
  // gone names the hook, and a comment is not a control.
  lacks(strip(WRM_JS), "data-pdxyf-open",
    "the resolved control still carries the overlay hook on top of its /me href — the module answers that hook " +
    "with a redirect and returns false, so the anchor would navigate twice for one tap");
  has(WRM_JS, "Your file", 'the resolved control is not labelled "Your file"');
  // It joined the row it belongs in, and displaced nothing.
  has(nextBody, "Compare them on an issue", "the action row lost a control");
  has(nextBody, "Work your ballot", "the action row lost a control");
  has(nextBody, "localButton(cov)", "the action row lost My local officials");

  // THE SIGNED-IN ACCOUNT CHIP: ONE DOOR PER WIDTH, ONE ROOM. The history is
  // worth keeping because this count went down on purpose. The menu carried two
  // labels reaching two surfaces — "Your file" as <a href="#your-file"> (an
  // overlay on the current document) and "My Views" as a button calling
  // PDXStances.openViews() (a scroll to a homepage region). Repointing both at
  // /me made four controls across two widths for one address, and "My Views" a
  // second name for a room that already had one. So the hover panel went, and
  // the chip the reader was already clicking became the door: the avatar, their
  // name and "My Account", as a single anchor, at each width. Two is now the
  // claim — one per width, no panel, and no second name for the same room.
  // Log Out moved onto the desk (region a); the mobile sheet keeps its existing
  // Logout row, which is overflow that predates this and not the chip.
  // Bounded to the function itself (its closing brace at the four-space indent
  // it is declared at): the file goes on past it, and a comment further down
  // that quotes the chip's <a href="/me"> is not the signed-out branch.
  const NAV_FN = HUB_JS.slice(HUB_JS.indexOf("function updateNavAuth"));
  const navFnEnd = NAV_FN.indexOf("\n    }\n");
  const SIGNED_IN = NAV_FN.slice(0, navFnEnd > 0 ? navFnEnd : NAV_FN.length);
  const signedOutAt = SIGNED_IN.indexOf("} else {");
  const signedInBranch = SIGNED_IN.slice(0, signedOutAt > 0 ? signedOutAt : 8000);
  eq((signedInBranch.match(/href="\/me"/g) || []).length, 2,
    "the account chip is not exactly one door onto /me at each of the two widths");
  has(signedInBranch, "My Account", "the account chip no longer names the room it opens");
  lacks(strip(signedInBranch), "My Views",
    "the account chip carries a \"My Views\" label again — it was never a destination of its own, and two names " +
    "for one room teach the reader there are two rooms");
  lacks(signedInBranch, "group-hover",
    "the account chip has a hover panel again, which is the four-doors-one-room menu returning");
  lacks(signedInBranch, "data-pdxyf-open",
    "an account-menu door still carries the overlay hook on top of its /me href — two navigations for one tap");
  lacks(signedInBranch, "PDXStances.openViews",
    "an account-menu door still opens the homepage stance region, which is the second editor this pass removes");
  // Signed out there is no account menu to put it in, and it must not appear as
  // a sign-in teaser.
  const signedOutBranch = SIGNED_IN.slice(signedOutAt > 0 ? signedOutAt : SIGNED_IN.length);
  lacks(signedOutBranch, "#your-file", "the signed-out nav advertises Your file");
  lacks(signedOutBranch, 'href="/me"', "the signed-out nav advertises the reader's file");

  // ── THE COPY IS UNCHANGED ────────────────────────────────────────────────
  // In BOTH presentations, because it is the same headHtml(): the line that has
  // to stay on screen while a reader answers does not become optional because
  // the editor is on a page instead of under an overlay.
  has(YF_JS, COPY_LINE, "the panel's one line of copy changed");
  has(out.PDXYourFile.COPY.line, COPY_LINE, "the painted copy line changed");
  eq(out.PDXYourFile.ISSUES.length, N_ISSUES, "the two presentations do not offer the same list");
  const outHead = out.document.getElementById("pdx-your-file-head");
  has(String(outHead && outHead.innerHTML), COPY_LINE,
    "the inline editor's letterhead dropped the one line of copy");
}

// ═════════════════════════════════════════════════════════════════════════════
section("7 · a tap costs one row, and it costs it in the same frame");
// ═════════════════════════════════════════════════════════════════════════════
// THE REPORT: a phone could not finish the list. Every tap was doing far more
// than the four things a tap is for, and this section pins the list.
//
// THE EXTRA CALLERS THAT WERE ON THE TAP PATH, by name:
//
//   1. projectOne() → window.alignSetIntensity() → _alignSave()
//      + _alignRefreshAll() + _alignPulse(). _alignRefreshAll is the ceiling —
//      sixteen document-wide repaints per call: _alignSyncAllChips,
//      _alignUpdateStatus, _alignRenderProfile, _alignUpdateFab,
//      _alignSyncBrowseChips, syncRelevantAlignmentUI, renderRelevantToMe,
//      _mypolBuildGrid, chubFilter, _potentialBuildGrid, filterDirectory,
//      myteamBrowseFilter, _buildCmpTable, _updateCmpFloat, renderKeyRaces,
//      _pdxRaceSheetRefresh. N taps were N homepage rebuilds.
//   2. Those render paths kick _alignQueueConsistWarm →
//      PDXVotingRecord.fetchCompare — a vote-pack request, opened by a pick.
//   3. adopt() at cold boot multiplied the same fan-out by every saved answer.
//   4. auth.onAuthStateChanged → adopt(); render(). The roster warm's
//      signInAnonymously() fires this, so the background warm was remounting
//      every row of an open panel to paint the identical thing.
//
// What is left is the list the brief allows: four aria-pressed flips, the count
// text, and the persist. Everything else is deferred or gone.
{
  const w = boot({ uid: "u_tap" });
  const YFW = w.PDXYourFile;

  // ── set() DOES NOT CALL render() ─────────────────────────────────────────
  // Observed, not inferred. render() rewrites .pdxyf-head and .pdxyf-body's
  // innerHTML; patchRow() touches four buttons and one text node. So a pick
  // must not move the body's innerHTML at all.
  openPanel(w);
  const bodyEl = w.document.getElementById("pdx-your-file-scroll");
  const headEl = w.document.getElementById("pdx-your-file-head");
  ok(!!bodyEl && !!headEl, "the panel opened without a head and a body to patch");
  // The count sentence lives inside the letterhead's innerHTML, which this
  // sandbox's DOM does not parse into nodes — so stand a real node where
  // patchRow looks for it, and the in-place count update becomes observable.
  const countEl = w.document.createElement("span");
  countEl.id = "pdx-your-file-count";
  let bodyWrites = 0, headWrites = 0;
  let bodyHTML = bodyEl.innerHTML, headHTML = headEl.innerHTML;
  Object.defineProperty(bodyEl, "innerHTML", {
    get() { return bodyHTML; },
    set(v) { bodyWrites++; bodyHTML = v; },
    configurable: true,
  });
  Object.defineProperty(headEl, "innerHTML", {
    get() { return headHTML; },
    set(v) { headWrites++; headHTML = v; },
    configurable: true,
  });
  // A real row under the finger, so patchRow does not fall back to render().
  const btnFor = (key, pos) => ({
    getAttribute: (a) => (a === "data-pdxyf-set" ? key + "|" + pos : null),
    setAttribute(a, v) { this["_" + a] = v; },
    classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, contains(c) { return this._s.has(c); } },
  });
  const rowFor = (key) => ({
    _key: key,
    _btns: ["support", "oppose", "mixed", "unsure"].map((p) => btnFor(key, p)),
    classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, contains(c) { return this._s.has(c); } },
    querySelectorAll() { return this._btns; },
  });
  const rows = {};
  YFW.KEYS.forEach((k) => { rows[k] = rowFor(k); });
  bodyEl.querySelector = (sel) => {
    const m = /data-pdxyf-row="([^"]+)"/.exec(String(sel));
    return m ? rows[m[1]] || null : null;
  };

  const fetchedBefore = w.__fetched.length;
  YFW.set("lands_preserve", "support");
  eq(bodyWrites, 0, "a pick rewrote .pdxyf-body's innerHTML — set() called render()");
  eq(headWrites, 0, "a pick rewrote .pdxyf-head's innerHTML — set() called render()");

  // ── A RUN OF ROWS, STILL ZERO REMOUNTS ───────────────────────────────────
  // This is the smoke test's shape: tap eight in a row without lifting.
  const seq = [
    ["housing", "oppose"], ["housing_build", "support"], ["gun_rights", "mixed"],
    ["public_schools", "support"], ["school_choice", "oppose"],
    ["energy_production", "support"], ["lower_taxes", "unsure"],
  ];
  seq.forEach(([k, p]) => YFW.set(k, p));
  eq(bodyWrites, 0, `answering a run of rows remounted the list ${bodyWrites} time(s)`);
  eq(headWrites, 0, `answering a run of rows rewrote the letterhead ${headWrites} time(s)`);
  eq(Object.keys(YFW.answers()).length, 8, "eight taps did not produce eight answers");
  eq(YFW.answered().length, 8, `the count does not read 8 of ${N_ISSUES} after eight taps`);
  eq(countEl.textContent.indexOf("8") >= 0, true,
    "the count sentence was not updated by the in-place patch");

  // ── THE ROW FLIPPED IN THE SAME CALL ─────────────────────────────────────
  // aria-pressed on exactly the chosen option, set synchronously — not on a
  // timer, not on a frame. The brief: "the row must flip in the same frame as
  // the tap."
  const pressed = rows["gun_rights"]._btns.map((b) => b["_aria-pressed"]);
  eq(pressed.join(","), "false,false,true,false", "the row's four controls did not flip to the picked option");
  eq(rows["gun_rights"].classList.contains("pdxyf-flash"), true, "the picked row was not flashed");

  // ── NO FETCH WAS KICKED WITH THE PICK ────────────────────────────────────
  // A run of picks, zero requests. The sandbox records AND rejects every fetch, so
  // a stray reach shows up here as a URL.
  eq(w.__fetched.length, fetchedBefore,
    `a pick opened ${w.__fetched.length - fetchedBefore} request(s): ${w.__fetched.slice(fetchedBefore).join(", ")}`);
  eq(w.__fetched.length, 0, `answering the rows reached the network: ${w.__fetched.join(", ")}`);

  // ── AND NO /api/votes WORK ───────────────────────────────────────────────
  // The vote pack is the expensive one and it used to be warmed by the render
  // paths _alignRefreshAll runs. Nothing on the pick path may name it.
  const YFC = strip(YF_JS);
  ["/api/votes", "PDXVotingRecord", "fetchCompare", "_alignQueueConsistWarm", "votes-api"].forEach((n) => {
    lacks(YFC, n, `your-file.js names ${JSON.stringify(n)} — a pick must not touch the votes API`);
  });
  // Observed too: a spy where the warmer stands, driven through every pick the
  // setter offers.
  {
    const v = boot({ uid: "u_votes" });
    const seen = [];
    v.PDXVotingRecord = { fetchCompare: (...a) => { seen.push(a); return Promise.reject(new Error("no network")); } };
    v._alignQueueConsistWarm = (...a) => { seen.push(["warm", ...a]); };
    openPanel(v);
    v.PDXYourFile.KEYS.forEach((k, i) => v.PDXYourFile.set(k, i % 2 ? "oppose" : "support"));
    eq(seen.length, 0, `${N_ISSUES} picks kicked ${seen.length} vote-pack call(s)`);
    eq(v.__fetched.length, 0, `${N_ISSUES} picks reached the network: ${v.__fetched.join(", ")}`);
  }

  // ── THE SIXTEEN REPAINTS ARE HELD WHILE THE PANEL IS UP ──────────────────
  // Your File owns ONE panel, and every surface _alignRefreshAll repaints is
  // behind it. The state still lands synchronously — the projection assertions
  // in section 3 are the proof of that, and they run on this same path — but
  // the paint is coalesced onto alignRefreshSoon and held until the panel
  // closes, so a whole vocabulary of picks costs one refresh instead of one each.
  {
    const h = boot({ uid: "u_hold" });
    // _alignRefreshAll is a closure, so it cannot be wrapped from outside. It
    // is counted through one of the sixteen surfaces it repaints
    // unconditionally off window — which is a truer probe anyway: this counts
    // the repaints actually reaching the homepage.
    let refreshes = 0;
    h.renderKeyRaces = function () { refreshes++; };
    ok(typeof h.alignRefreshHold === "function", "the engine exposes no paint hold for a full-screen panel");
    ok(typeof h.alignRefreshSoon === "function", "the engine exposes no coalesced refresh");
    openPanel(h);
    h.PDXYourFile.KEYS.forEach((k, i) => h.PDXYourFile.set(k, i % 2 ? "oppose" : "support"));
    eq(refreshes, 0, `${N_ISSUES} picks ran _alignRefreshAll ${refreshes} time(s) behind a full-screen panel`);
    // The state is there anyway — deferred paint, not deferred truth.
    eq(h._alignIssues.size, N_ISSUES, "the picks did not reach the selection while the paint was held");
    // Closing pays it back, once. The sandbox's setTimeout is a no-op and there
    // is no rAF, so alignRefreshSoon falls through to running inline — which is
    // exactly the "no scheduler at all" branch.
    h.PDXYourFile.close();
    eq(refreshes, 1, `closing the panel ran _alignRefreshAll ${refreshes} time(s) — a run of picks owes exactly one`);
    // AND THE HOLD BALANCES. open() is reachable twice without a close between
    // (the hash lands, then a control is tapped), and a second hold against one
    // release would park every repaint on the site for the rest of the session.
    h.PDXYourFile.open();
    h.PDXYourFile.open();
    h.PDXYourFile.set("housing", "mixed");
    eq(refreshes, 1, "a pick repainted while the panel was up");
    h.PDXYourFile.close();
    eq(refreshes, 2, `a double open() leaked the paint hold — the release paid back ${refreshes - 1} of 2`);
    h.alignSetIntensity("healthcare", "oppose");
    eq(refreshes, 3, "the engine never repainted again after the panel closed — the hold leaked");
  }

  // AND THE ENGINE'S DOORS DID NOT MOVE TO ARRANGE ANY OF THAT. The hold lives
  // entirely inside alignment-tool.js — two guards and the lane that holds them
  // — so no entry point gained a parameter and no caller anywhere can opt out
  // of a refresh by passing something. This is also what keeps the file inside
  // the byte pin nine wave suites hold it to (scripts/v103-chrome-seams.mjs).
  ok(/window\.alignSetIntensity = function\(issue, level\) \{/.test(ALIGN_JS),
    "alignSetIntensity's signature moved — the hold must not be a parameter on the engine's doors");
  ok(/window\.alignToggleIssue = function\(issueKey\) \{/.test(ALIGN_JS),
    "alignToggleIssue's signature moved — the hold must not be a parameter on the engine's doors");
  lacks(ALIGN_JS, "opts.defer", "alignment-tool.js grew a per-call defer flag — the hold is the only lane");
  ok(/function _alignRefreshAll\(\) \{\n[^}]*if \(_refreshHeld\) \{ _refreshWanted = true; return; \}/.test(ALIGN_JS),
    "the refresh guard is not the first statement of _alignRefreshAll");
  ok(/function _alignPulse\(issue\) \{[\s\S]{0,600}?if \(_refreshHeld\) return;[\s\S]{0,40}?\n      document\.querySelectorAll/.test(ALIGN_JS),
    "the pulse guard is not in front of _alignPulse's forced layout");

  // The engine's own callers are untouched: a chip tapped in the Alignment Tool
  // itself still repaints eagerly, because there is no panel over those
  // surfaces and the reader is looking at them.
  {
    const e = boot({ uid: "u_eager" });
    let refreshes = 0;
    e.renderKeyRaces = function () { refreshes++; };
    e.alignSetIntensity("healthcare", "oppose");
    eq(refreshes, 1, "a direct alignSetIntensity call stopped repainting — the tool's own chips would go stale");
    e.alignToggleIssue("healthcare");
    eq(refreshes, 2, "a direct alignToggleIssue call stopped repainting");
  }

  // ── THE ROSTER WARM DOES NOT REMOUNT THE PANEL ───────────────────────────
  // firebase-boot's directory warm calls auth.signInAnonymously() to read the
  // index, which fires onAuthStateChanged. An anonymous session is not a member
  // (user() refuses one), so nothing about the panel changes — and the listener
  // now compares the uid signature before repainting.
  {
    // OBSERVED. Boot with an auth object that hands its listener back, open the
    // panel, then fire the callback the way signInAnonymously() does: an
    // anonymous session, then the same anonymous session again. Neither is a
    // member, so neither may remount the list.
    const r = boot({ uid: null, captureAuth: true });
    // Several modules listen on auth; only the one your-file.js registered is
    // under test. It is identified by source, so this cannot silently start
    // testing somebody else's listener.
    const handlers = (r.__authHandlers || []).filter((f) => /_authSig/.test(String(f)));
    eq(handlers.length, 1, `your-file.js registered ${handlers.length} auth listeners — expected exactly one`);
    openPanel(r);
    const rBody = r.document.getElementById("pdx-your-file-scroll");
    let rWrites = 0, rHTML = rBody.innerHTML;
    Object.defineProperty(rBody, "innerHTML", {
      get() { return rHTML; },
      set(v) { rWrites++; rHTML = v; },
      configurable: true,
    });
    r.auth.currentUser = { uid: "anon_abc", isAnonymous: true };
    handlers.forEach((f) => { try { f(r.auth.currentUser); } catch (e) {} });
    eq(rWrites, 0, "the roster warm's anonymous session remounted the rows of the open panel");
    handlers.forEach((f) => { try { f(r.auth.currentUser); } catch (e) {} });
    eq(rWrites, 0, "a repeat of the same session remounted the panel");

    // A REAL SIGN-IN STILL REPAINTS. That is the case this listener exists for:
    // 32 controls go from disabled to live, so the list genuinely does change.
    r.auth.currentUser = { uid: "u_real", isAnonymous: false };
    handlers.forEach((f) => { try { f(r.auth.currentUser); } catch (e) {} });
    eq(rWrites, 1, `a real sign-in repainted the panel ${rWrites} time(s) — it must repaint exactly once`);
    handlers.forEach((f) => { try { f(r.auth.currentUser); } catch (e) {} });
    eq(rWrites, 1, "the same signed-in session repainted the panel a second time");

    has(strip(YF_JS), "if (sig === _authSig) return;",
      "the auth listener does not compare the identity signature before repainting");
    has(strip(YF_JS), "if (_open) render();",
      "the auth listener repaints a panel that is not even open");
    ok(!/onAuthStateChanged\(function \(\) \{ adopt\(\); render\(\); \}\)/.test(strip(YF_JS)),
      "the unguarded adopt(); render(); auth listener is still in place");
  }

  // ── THE FOUR MARKS ───────────────────────────────────────────────────────
  // "Measure then cut." PDXPerf.mark is first-write-wins, so the per-set marks
  // carry their own issue key — otherwise taps two through eight would be
  // silently folded onto tap one and the waterfall would report the panel as
  // instant however slow it was.
  {
    const m = boot({ uid: "u_marks" });
    const laid = [];
    m.PDXPerf = { marks: {}, order: [], mark(n) { if (this.marks[n] !== undefined) return; this.marks[n] = laid.length; laid.push(n); } };
    openPanel(m);
    m.PDXYourFile.set("housing", "support");
    m.PDXYourFile.set("gun_rights", "oppose");
    has(laid.join(" "), "yf-open", "opening the panel laid no mark");
    has(laid.join(" "), "yf-rows-painted", "the first paint of the rows laid no mark");
    has(laid.join(" "), "yf-set-housing-in", "a pick laid no start mark");
    has(laid.join(" "), "yf-set-housing-out", "a pick laid no end mark");
    has(laid.join(" "), "yf-set-gun_rights-in", "the second pick was folded onto the first mark");
    ok(laid.indexOf("yf-set-housing-in") < laid.indexOf("yf-set-housing-out"),
      "the pick's end mark was laid before its start mark");
    eq(laid.filter((n) => n === "yf-rows-painted").length, 1, "the first-paint mark was laid more than once");
  }

  // ── open() OWNS ONE PANEL ────────────────────────────────────────────────
  // It builds its own overlay, paints its own rows, locks the body and stamps
  // the hash. It does not rebuild Door 2 and it does not rebuild the homepage.
  {
    const OPEN = strip(YF_JS).slice(strip(YF_JS).indexOf("function open()"));
    const openBody = OPEN.slice(0, OPEN.indexOf("\n  function hide()"));
    ["renderHomepage", "buildDoor", "_door2", "renderDoor", "_alignRefreshAll()",
     "filterDirectory", "_mypolBuildGrid", "renderKeyRaces", "location.reload"].forEach((n) => {
      lacks(openBody, n, `open() reaches for ${JSON.stringify(n)} — Your File owns one panel`);
    });
    has(openBody, "holdAlign(true)", "open() does not hold the alignment repaint while the panel covers it");
  }

  // ── PERSIST IS ASYNC, AND IT IS NOT ON THE TAP PATH ──────────────────────
  // save() writes localStorage and calls PDXStore.write, which marks the
  // collection dirty; the only listener on that is the 1500 ms debounced
  // auto-push. Nothing in the chain is awaited, and the answer is readable the
  // instant set() returns.
  eq(w.__store.isDirty("yourFile"), true, "a pick did not mark the collection dirty for the debounced push");
  eq(YFW.position("gun_rights"), "mixed", "the answer was not readable the moment set() returned");
  // set()'s own body, from its signature to its matching two-space brace. The
  // comment stripper collapses comment lines, so the brace is the boundary.
  const SETSRC = (() => {
    const c = strip(YF_JS);
    const at = c.indexOf("function set(issueKey, pos)");
    return c.slice(at, c.indexOf("\n  }", at) + 4);
  })();
  ok(SETSRC.indexOf("return true;") > 0 && SETSRC.length < 1200,
    `the set() slice did not resolve to one function body (${SETSRC.length} chars)`);
  lacks(SETSRC, "render()", "set() calls render()");
  lacks(SETSRC, "await", "set() awaits something on the tap path");
  lacks(SETSRC, ".then(", "set() chains a promise on the tap path");
  lacks(SETSRC, "fetch", "set() reaches the network");
  lacks(SETSRC, "roster", "set() waits on the roster");
  has(SETSRC, "patchRow(issueKey)", "set() no longer patches the one row");
  has(SETSRC, "projectOne(issueKey, pos)", "set() no longer projects the answer into the signature");
  // The projection is wrapped in the engine's paint hold, so the state lands on
  // this line and the sixteen repaints do not. A set() that projects OUTSIDE the
  // hold is the regression this pass exists to prevent.
  has(SETSRC, "holdAlign(true)", "set() projects outside the paint hold — the sixteen repaints are back on the tap path");
  ok(/holdAlign\(true\);[\s\S]*projectOne\(issueKey, pos\)[\s\S]*holdAlign\(false\)/.test(SETSRC),
    "set() takes the paint hold but does not project inside it");
}

// ═════════════════════════════════════════════════════════════════════════════
if (failures.length) {
  console.error(`\n✗ your-file: ${failures.length} failure(s), ${passed} passed\n`);
  failures.forEach((f) => console.error("   · " + f));
  process.exit(1);
}
console.log(`\n✓ your-file: ${passed} assertions passed — the vocabulary is the list, saved per uid, consumed by the alignment path, forum untouched\n`);
