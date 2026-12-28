// Every claim about painted markup below is about markup this harness painted.

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";
import { buildCorpus } from "./vr-record-corpus.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");

// Load order, as index.html defers them. Everything the ledger reads a fact from
// is here: an assertion made against an unloaded module is an assertion about
// this file's own fallback copy.
const FILES = [
  "cmp-data.js",
  "politician-stances-core.js",
  "politician-stances-ext.js",
  "state-senate-stances.js",
  "stance-helpers.js",
  "alignment-tool.js",
  "pdx-issue-family.js",
  "acct-spotlight-data.js",
  "say-vs-do.js",
  "exec-action-data.js",
  "exec-record.js",
  "exec-record-ui.js",
  "consistency.js",
  "voting-record.js",
  "inventory.js",
  "issue-scope.js",
  "word-action.js",
  "profile-spine.js",
  "issue-colors.js",
  "my-stances.js",
  "person-link.js",
  "bills-index.js",
  "bills.js",
  "bill-detail.js",
  "claim-check.js",
  "issue-view.js",
];
const SRC = FILES.map((f) => [f, R(f)]);
const DESK = R("door1-workspace.js");
const EYE = R("all-seeing-eye.js");
const CSS = R("door1-workspace.css");
const HTML = R("index.html");
const SW = R("sw.js");

// The key the smoke names, and the two Utah rows that have a formal row on it.
const KEY = "lands_preserve";
const ALIASES = ["land preserve", "lands preserve", "lands_preserve", "Protect Public Lands"];

let passed = 0;
const failures = [];
const ok = (cond, msg) => { if (cond) passed++; else failures.push(msg); };
const eq = (a, b, msg) =>
  ok(a === b, `${msg} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const has = (hay, needle, msg) =>
  ok(String(hay).indexOf(needle) >= 0, `${msg} — "${needle}" missing`);
const no = (hay, needle, msg) =>
  ok(String(hay).indexOf(needle) < 0, `${msg} — "${needle}" present and must not be`);
const section = (t) => console.log(`\n   ── ${t}`);
// The modules' own escaping, so a core label with an ampersand in it (Climate,
// Energy & Land) is matched against the markup rather than asserted around.
const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// A probe that finds nothing fails loudly, rather than turning this file into a
// very fast, very green no-op.
const must = (cond, msg) => {
  if (cond) return;
  console.error(`✗ issue record ledger: STALE PROBE — ${msg}`);
  process.exit(2);
};

const corpus = buildCorpus(ROOT);
must(corpus && corpus.byMember && corpus.byMember.size > 100,
  "the record corpus did not load enough members to sweep");

// ── A mini-DOM ───────────────────────────────────────────────────────────────
// querySelectorAll returns nothing here on purpose: this file asserts against
// painted HTML strings, which is what a reader actually receives.
const SURFACES = ["hero-receipt", "say-vs-do", "issue-front-door", "hr1-showcase"];
const EYE_IDS = ["pdx-eye-input", "pdx-eye-panel", "pdx-eye", "pdx-eye-clear"];

function miniDom(win) {
  const byId = {};
  const mk = (id) => {
    const node = {
      id: id || "", className: "", innerHTML: "", textContent: "", value: "",
      style: {}, dataset: {}, children: [], hidden: false, attrs: {},
      firstChild: null,
      classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
      setAttribute(k, v) { this.attrs[k] = String(v); },
      getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
      removeAttribute(k) { delete this.attrs[k]; },
      addEventListener() {}, removeEventListener() {},
      appendChild(c) { this.children.push(c); c.parentNode = this; if (c && c.id) byId[c.id] = c; return c; },
      insertBefore(c) { this.children.unshift(c); c.parentNode = this; if (c && c.id) byId[c.id] = c; return c; },
      removeChild() {}, insertAdjacentHTML() {}, remove() {}, focus() {}, click() {},
      scrollIntoView() {}, querySelector() { return null; }, querySelectorAll() { return []; },
    };
    if (id) byId[id] = node;
    return node;
  };
  win.document.createElement = () => mk("");
  win.document.getElementById = (id) => byId[id] || null;
  win.document.body = mk("body");
  win.document.body.appendChild = function (c) { if (c && c.id) byId[c.id] = c; return c; };
  SURFACES.forEach(mk);
  EYE_IDS.forEach(mk);
  mk("pdx-door1-workspace");
  mk("pdx-d1-body");
  win.__mk = mk;
  return byId;
}

// ── THE ONE THING THIS HARNESS STANDS IN FOR ─────────────────────────────────
// /api/voting-record is not reachable from a test, and two different shipped
// reads go through it. Both are stubbed from the SAME corpus, so the seam this
// pass had to close is reproduced rather than papered over:
//
//   · fetchIssueRecords(keys) is how the issue lane DISCOVERS a field. It returns
//     one issue's slice and deliberately never warms PDXVotingRecord._records,
//     because an issue slice must not be mistaken for a whole record.
//   · fetchCompare(pids) is how the ledger then warms those people's FULL records,
//     which is what the formal-pattern index reads. Here the corpus is already
//     seeded through noteMember, so this resolves empty and the rows are warm from
//     the start — the ordering of the two reads is what section 1 checks.
//
// Every key asked for is recorded, because "did selecting this key ask for THIS
// key" is one of the things that was broken.
function stubReads(win) {
  win.__askedIssue = [];
  win.__askedCompare = [];
  win.PDXVotingRecord.fetchIssueRecords = function (keys) {
    const ks = (keys || []).slice();
    win.__askedIssue.push(ks.join(","));
    const byPid = {};
    for (const [pid] of corpus.byMember) {
      let items = [];
      for (const k of ks) {
        let part = [];
        try { part = win._pdxRecordIssueItems(pid, k) || []; } catch { part = []; }
        items = items.concat(part);
      }
      if (items.length) byPid[pid] = items;
    }
    return Promise.resolve({ byPid, truncated: false });
  };
  win.PDXVotingRecord.fetchCompare = function (pids) {
    win.__askedCompare.push((pids || []).join(","));
    return Promise.resolve({ byPid: {} });
  };
}

function boot(opts) {
  opts = opts || {};
  const win = makeSandbox();
  const sess = opts.session || {};
  win.sessionStorage = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(sess, k) ? sess[k] : null),
    setItem: (k, v) => { sess[k] = String(v); },
    removeItem: (k) => { delete sess[k]; },
  };
  win.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  win.auth = { currentUser: null };
  win.addEventListener = () => {};
  const byId = miniDom(win);
  const ctx = vm.createContext(win);
  win.PROFILES = win.CMP_DATA;
  win.__loadErrors = [];
  for (const [f, src] of SRC) {
    try { vm.runInContext(src, ctx, { filename: f }); }
    catch (e) { win.__loadErrors.push(`${f}: ${e.message}`); }
  }
  win.PROFILES = win.CMP_DATA;
  // The record corpus, seeded the way a completed /api/voting-record read leaves
  // it, so every count this pane prints is a count over real rows.
  for (const [pid, recs] of corpus.byMember) {
    try { win.PDXVotingRecord.noteMember(pid, recs); } catch { /* not a member surface */ }
  }
  stubReads(win);
  win.__routed = [];
  win.pdxDoorWork = (id) => { win.__routed.push("work:" + id); return true; };
  win.pdxDoor = (mode) => { win.__routed.push("door:" + mode); return true; };
  if (!opts.withoutDesk) vm.runInContext(DESK, ctx, { filename: "door1-workspace.js" });
  if (opts.withEye) {
    win._issueLabel = (k) => (win.ISSUE_MAP[k] && win.ISSUE_MAP[k].label) || "";
    vm.runInContext(EYE, ctx, { filename: "all-seeing-eye.js" });
  }
  win.__ctx = ctx;
  win.__byId = byId;
  return win;
}

const paint = (w) => {
  w.PDXDoor1.sync();
  const h = w.document.getElementById("pdx-d1-body");
  return h ? String(h.innerHTML) : "";
};
const tick = () => new Promise((r) => setTimeout(r, 0));

// The field the issue lane discovers is warmed asynchronously; opening a key and
// then letting the microtask queue drain is exactly the sequence a reader causes.
async function openKey(w, key) {
  w.pdxDoor1Open("issue");
  w.pdxDoor1Issue(key);
  await tick(); await tick();
  w.pdxDoor1Issue(key);
  return paint(w);
}

// ─────────────────────────────────────────────────────────────────────────────
// test-your-reps-issue-lists.mjs — the visitor's own reps lead each issue list
// ─────────────────────────────────────────────────────────────────────────────
// Pins PDXYourReps (stance-helpers.js) and its two consumers:
//   • /i/<topic> ledger bands in door1-workspace.js
//   • /stances Supported / Opposed / Mixed groups in stance-library.js
//
//   1. The reader: saved Home Team / ballot picks, the location's resolved memo
//      (only while its sig matches), state + district matching, aliases, and
//      "nothing saved" / auto-detected location answering nobody.
//   2. Matching reps sort to the top of each band / group, and the existing
//      order is kept within reps and within everyone else.
//   3. The "Your Rep" badge is rendered only on matching rows.
//   4. With no saved reps or location, order and markup are unchanged.
//
//   node scripts/test-your-reps-issue-lists.mjs


// ═════════════════════════════════════════════════════════════════════════════
section("1 · the reader");
{
  const mk = (seed) => {
    const store = Object.assign({}, seed || {});
    const win = { localStorage: { getItem: (k) => (k in store ? store[k] : null) } };
    win.window = win;
    const ctx = vm.createContext(win);
    vm.runInContext(R("cmp-data.js"), ctx);
    vm.runInContext(R("stance-helpers.js"), ctx);
    return win.PDXYourReps;
  };
  const J = (o) => JSON.stringify(o);
  let Y = mk();
  ok(Y && typeof Y.isRep === "function", "stance-helpers.js publishes PDXYourReps");
  eq(Y.hasAny(), false, "nothing saved: hasAny");
  eq(Y.isRep("maloy"), false, "nothing saved: nobody is a rep");
  eq(Y.badge("maloy"), "", "nothing saved: no badge");
  const arr = [{ pid: "a" }, { pid: "maloy" }];
  ok(Y.prioritize(arr, (x) => x.pid) === arr, "nothing saved: prioritize returns the same array");

  Y = mk({ politidex_voter_location: J({ state: "Utah" }) });
  eq(Y.hasAny(), false, "an auto-detected bare state is not a chosen location");

  const ut = { state: "Utah", city: "Layton", county: "Davis County", district: "2", src: "set" };
  Y = mk({ politidex_voter_location: J(Object.assign({}, ut, { resolved: { sig: "utah|layton|davis county|2", house: { d: "2", pid: "maloy" }, statesenate: { d: "6", pid: "jstevenson" }, statehouse: { d: "15", pid: "defay_h15" } } })) });
  for (const p of ["maloy", "lee", "curtis", "cox", "jstevenson", "defay_h15"]) ok(Y.isRep(p), `Utah Layton HD? ${p} is a rep`);
  for (const p of ["bmoore", "owens", "trump", "aoc"]) ok(!Y.isRep(p), `${p} is not a Utah District 2 rep`);
  ok(Y.badge("maloy").indexOf(">Your Rep<") >= 0, "badge text is Your Rep");
  eq(Y.badge("bmoore"), "", "no badge for a non-rep");

  // Alias: saved under the display-name slug, listed under the roster id.
  Y = mk({ politidex_home_base: J({ slots: { house: "celeste_maloy", sen: "mike_lee" } }) });
  ok(Y.isRep("maloy"), "home base pick saved as celeste_maloy matches roster id maloy");
  ok(Y.isRep("lee"), "home base pick saved as mike_lee matches roster id lee");
  ok(!Y.isRep("curtis"), "unsaved curtis is not a rep from home base alone");

  Y = mk({ politidex_my_team: J({ representative: "bmoore", senator1: "curtis" }) });
  ok(Y.isRep("bmoore") && Y.isRep("curtis"), "ballot picks in politidex_my_team are reps");
  ok(!Y.isRep("maloy"), "maloy not picked");

  // Stale memo ignored.
  Y = mk({ politidex_voter_location: J(Object.assign({}, ut, { resolved: { sig: "ohio|columbus||3", house: { d: "3", pid: "bmoore" } } })) });
  ok(!Y.isRep("bmoore"), "a resolved memo signed for another place is ignored");
  ok(Y.isRep("maloy"), "district match still finds the District 2 member without a memo");

  // Another state, district formats.
  Y = mk({ politidex_voter_location: J({ state: "KY", district: "4", src: "set" }) });
  ok(Y.isRep("massie"), "KY-04 stored as state abbreviation matches Massie");

  // Office strings decorated with a leading emoji (as /i/* serves them).
  {
    const store = { politidex_voter_location: J(ut) };
    const win = { localStorage: { getItem: (k) => (k in store ? store[k] : null) } };
    win.window = win;
    const ctx = vm.createContext(win);
    vm.runInContext(R("cmp-data.js"), ctx);
    vm.runInContext(R("stance-helpers.js"), ctx);
    win.CMP_DATA.cox.office = "🦅 Governor";
    win.CMP_DATA.lee.office = "🏛 U.S. Senator";
    win.CMP_DATA.maloy.office = "🏛 U.S. Representative";
    ok(win.PDXYourReps.isRep("cox"), "emoji-prefixed Governor office still counts as the visitor's governor");
    ok(win.PDXYourReps.isRep("lee"), "emoji-prefixed U.S. Senator office still counts");
    ok(win.PDXYourReps.isRep("maloy"), "emoji-prefixed U.S. Representative office still counts");
  }

  Y = mk({ politidex_voter_location: J({ state: "Texas", stateHouseDistrict: "", src: "set" }) });
}

// ═════════════════════════════════════════════════════════════════════════════
section("2 · /i/<topic> ledger bands");
const tick2 = () => new Promise((r) => setTimeout(r, 0));
async function ledger(seed) {
  const w = boot();
  const store = Object.assign({}, seed || {});
  w.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem() {}, removeItem() {} };
  if (w.pdxDoor1Open) w.pdxDoor1Open("issue");
  if (w.pdxDoor1Issue) { w.pdxDoor1Issue(KEY); await tick2(); await tick2(); }
  const led = w.PDXDoor1._ledger(null, KEY);
  return { led, html: w.PDXDoor1.issueProfile(KEY), Y: w.PDXYourReps };
}
const UT = { politidex_voter_location: JSON.stringify({ state: "Utah", city: "Layton", county: "Davis County", district: "2", src: "set", resolved: { sig: "utah|layton|davis county|2", house: { d: "2", pid: "maloy" }, statesenate: { d: "6", pid: "jstevenson" }, statehouse: { d: "15", pid: "defay_h15" } } }) };
const base = await ledger({});
const mine = await ledger(UT);
ok(base.led && base.led.people > 20, "baseline ledger has rows");
eq((base.html.match(/pdx-your-rep/g) || []).length, 0, "no saved reps: no badge on the ledger");
let movedBands = 0;
for (const b of base.led.bands) {
  const a = b.rows.map((r) => r.pid);
  const m = mine.led.bands.find((x) => x.id === b.id).rows.map((r) => r.pid);
  eq(m.length, a.length, `${b.id}: same rows`);
  eq(m.slice().sort().join(","), a.slice().sort().join(","), `${b.id}: same set of people`);
  const isR = (p) => mine.Y.isRep(p);
  const reps = a.filter(isR), rest = a.filter((p) => !isR(p));
  eq(m.join(","), reps.concat(rest).join(","), `${b.id}: reps first, original order kept within reps and within the rest`);
  if (reps.length && rest.length && a.indexOf(reps[0]) > 0) movedBands++;
  // badges: every matching row in this band carries one, no other row does
  const bandHtml = mine.html;
  void bandHtml;
}
ok(movedBands >= 1, `at least one band had a rep below the top that moved up (moved ${movedBands})`);
{
  // Badge check row by row in the painted markup.
  const rows = mine.html.split('<li class="d1-led-p"').slice(1);
  let badged = 0, wrong = 0;
  for (const row of rows) {
    const idm = row.match(/data-pdxst-pid="([^"]+)"/);
    const pid = idm ? idm[1] : "";
    const hasBadge = row.indexOf('data-pdx-your-rep="1"') >= 0;
    if (hasBadge) badged++;
    if (hasBadge !== mine.Y.isRep(pid)) wrong++;
  }
  ok(rows.length > 20, "ledger rows painted");
  ok(badged > 0, `badges painted for reps (${badged})`);
  eq(wrong, 0, "badge appears exactly on matching rows");
  const baseRows = base.html.split('<li class="d1-led-p"').slice(1);
  eq(baseRows.filter((r) => r.indexOf("Your Rep") >= 0).length, 0, "no saved reps: no Your Rep text");
  // Without saved reps the painted order equals the ledger's own order.
  const painted = baseRows.map((r) => (r.match(/data-pdxst-pid="([^"]+)"/) || [])[1]);
  const flat = [];
  base.led.bands.forEach((b) => b.rows.forEach((r) => flat.push(r.pid)));
  eq(painted.join(","), flat.join(","), "no saved reps: painted order is the ledger order");
}

// ═════════════════════════════════════════════════════════════════════════════
section("3 · /stances Supported / Opposed / Mixed groups");
function lib(seed) {
  const store = Object.assign({}, seed || {});
  const win = makeSandbox();
  win.window = win;
  win.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem() {}, removeItem() {} };
  const ctx = vm.createContext(win);
  for (const f of ["cmp-data.js", "politician-stances-core.js", "politician-stances-ext.js", "state-senate-stances.js",
    "stance-helpers.js", "issue-map.js", "issue-colors.js", "stance-library.js"]) {
    try { vm.runInContext(R(f), ctx, { filename: f }); } catch (e) { failures.push(`load ${f}: ${e.message}`); }
  }
  win.PROFILES = win.PROFILES || win.CMP_DATA;
  return win;
}
function groups(html) {
  const out = {};
  const parts = html.split(/<section class="sl-sec [^"]*" id="sl-sec-/).slice(1);
  for (const p of parts) {
    const key = p.slice(0, p.indexOf('"'));
    const cards = p.split('<div class="sl-pol"').slice(1).map((c) => ({
      name: (c.match(/<div class="sl-pol-name">([^<]*)</) || [])[1] || "",
      badge: c.indexOf('data-pdx-your-rep="1"') >= 0,
      find: (c.match(/data-sl-find="([^"]*)"/) || [])[1] || ""
    }));
    out[key] = cards;
  }
  return out;
}
{
  const L0 = lib({});
  // Pick an issue where at least one Utah rep has a card.
  const keys = Object.keys(L0.ISSUE_MAP || {});
  let chosen = null;
  for (const k of ["border_security"].concat(keys)) {
    const h = L0.PDXStanceLibrary._detailHtml(k);
    if (h && /Maloy|Mike Lee|John Curtis|Spencer Cox|Blake Moore/.test(h)) { chosen = k; break; }
  }
  ok(!!chosen, "found a /stances issue with a Utah member on record");
  if (chosen) {
    const h0 = L0.PDXStanceLibrary._detailHtml(chosen);
    const L1 = lib(UT);
    const h1 = L1.PDXStanceLibrary._detailHtml(chosen);
    const g0 = groups(h0), g1 = groups(h1);
    eq((h0.match(/pdx-your-rep/g) || []).length, 0, "no saved reps: no badge on /stances");
    let checked = 0, moved = 0;
    for (const key of Object.keys(g0)) {
      const a = g0[key], b = g1[key];
      eq(b.length, a.length, `${chosen}/${key}: same cards`);
      const rep = (c) => /maloy|mike lee|john curtis|spencer cox|jerry stevenson|ariel defay/i.test(c.name);
      const reps = a.filter(rep), rest = a.filter((c) => !rep(c));
      eq(b.map((c) => c.name).join("|"), reps.concat(rest).map((c) => c.name).join("|"),
        `${chosen}/${key}: reps first, original order kept within reps and within the rest`);
      b.forEach((c) => ok(c.badge === rep(c), `${chosen}/${key}: badge on ${c.name} iff it is a rep`));
      a.forEach((c) => ok(!c.badge, `${chosen}/${key}: no badge without saved reps`));
      if (reps.length) checked++;
      if (reps.length && rest.length && !rep(a[0])) moved++;
    }
    ok(checked >= 1, `at least one group holds a Utah rep (${checked})`);
    console.log(`      issue ${chosen}: ${moved} group(s) where a rep moved up`);
    eq(h0, lib({}).PDXStanceLibrary._detailHtml(chosen), "no saved reps: detail markup is deterministic");
  }
}

// ═════════════════════════════════════════════════════════════════════════════
section("4 · styling");
ok(R("door1-workspace.css").indexOf(".pdx-your-rep") >= 0, "door1-workspace.css styles the badge");
ok(R("stance-library.css").indexOf(".pdx-your-rep") >= 0, "stance-library.css styles the badge");


// ═════════════════════════════════════════════════════════════════════════════
section("5 · band sort leads with the side the band is named for");
{
  const share = (r, side) => { const d = (r.adv || 0) + (r.opp || 0); return d ? (r[side] || 0) / d : 0; };
  const cmpTail = (a, b) => {
    if (a.judged !== b.judged) return b.judged - a.judged;
    if (a.held !== b.held) return b.held - a.held;
    return String(a.name || "").localeCompare(String(b.name || ""));
  };
  const cmpSide = (side) => (a, b) => {
    if ((a[side] || 0) !== (b[side] || 0)) return (b[side] || 0) - (a[side] || 0);
    if (share(a, side) !== share(b, side)) return share(b, side) - share(a, side);
    return cmpTail(a, b);
  };
  let sawInversion = 0;
  for (const key of [KEY, "border_security"]) {
    let led = base.led;
    if (key !== KEY) {
      const w = boot();
      if (w.pdxDoor1Open) w.pdxDoor1Open("issue");
      if (w.pdxDoor1Issue) { w.pdxDoor1Issue(key); await tick2(); await tick2(); }
      led = w.PDXDoor1._ledger(null, key);
    }
    for (const band of led.bands) {
      const side = band.id === "advanced" ? "adv" : band.id === "against" ? "opp" : "";
      const rows = band.rows;
      ok(rows.every((r) => Number.isFinite(r.adv) && Number.isFinite(r.opp)), key + "/" + band.id + ": rows carry advanced and against counts");
      for (let i = 1; i < rows.length; i++) {
        const a = rows[i - 1], b = rows[i];
        const c = side ? cmpSide(side)(a, b) : cmpTail(a, b);
        ok(c <= 0, key + "/" + band.id + ": " + a.name + " [" + a.tally + "] before " + b.name + " [" + b.tally + "] breaks the band order");
      }
      if (side) {
        const old = rows.slice().sort(cmpTail);
        for (let i = 1; i < old.length; i++) if ((old[i - 1][side] || 0) < (old[i][side] || 0)) sawInversion++;
      }
    }
  }
  ok(sawInversion > 0, "corpus exercises the case where judged/held order buried a stronger side count");
  for (const band of mine.led.bands) {
    const b0 = base.led.bands.find((x) => x.id === band.id);
    const isR = (r) => mine.Y.isRep(r.pid);
    const rest = band.rows.filter((r) => !isR(r)).map((r) => r.pid);
    eq(rest.join(","), b0.rows.filter((r) => !isR(r)).map((r) => r.pid).join(","), band.id + ": non-reps keep the band order under rep priority");
    const firstNon = band.rows.findIndex((r) => !isR(r));
    ok(firstNon < 0 || band.rows.slice(firstNon).every((r) => !isR(r)), band.id + ": reps are contiguous at the top");
  }
}

// ═════════════════════════════════════════════════════════════════════════════
section("6 · 15-row cap with Show all / Show fewer");
{
  const D = R("door1-workspace.js"), S = R("stance-library.js");
  ok(/var PAGE = 15;/.test(D), "/i/ bands default to 15 rows");
  ok(/var POL_PAGE = 15;/.test(S), "/stances groups default to 15 cards");
  ok(D.indexOf("'Show all ' + match") >= 0 && D.indexOf("'Show fewer'") >= 0, "/i/ toggle reads Show all N (matching count) and Show fewer");
  ok(S.indexOf("'Show all ' + matched") >= 0 && S.indexOf("'Show fewer'") >= 0, "/stances toggle reads Show all N (matching count) and Show fewer");
  ok(D.indexOf("Show 15 more") < 0, "/i/ no longer pages 15 at a time");
  ok(S.indexOf("' remaining)") < 0, "/stances no longer pages 15 at a time");
  ok(/cur > PAGE \? PAGE : 1000000/.test(D), "/i/ tap expands the whole band, next tap folds to 15");
  ok(/cur > POL_PAGE \? POL_PAGE : 1000000/.test(S), "/stances tap expands the whole group, next tap folds to 15");
  ok(/more\.hidden = match <= PAGE && !expanded/.test(D), "/i/ no toggle when 15 or fewer match");
  ok(/more\.hidden = matched <= POL_PAGE && !expanded/.test(S), "/stances no toggle when 15 or fewer match");
  const resets = (D.match(/setAttribute\('data-d1-pgshown', String\(PAGE\)\)/g) || []).length;
  ok(resets >= 2, "/i/ search and state filters reset the fold to 15 (" + resets + ")");
  ok(/if \(resetPages\) sec\.setAttribute\('data-sl-shown', String\(POL_PAGE\)\)/.test(S), "/stances quick filter resets the fold to 15");
  ok(base.html.indexOf("d1-led-pg") >= 0, "ledger paints the band pager");
  ok(R("door1-workspace.css").indexOf("d1-pg-off") >= 0, "folded rows hidden by d1-pg-off");
}


// section 7 placeholder
section("7 · compact row subtitle prints each seat once");
{
  const w = boot();
  const C = w.PDXCompactOffice;
  ok(typeof C === "function", "stance-helpers.js exposes PDXCompactOffice");
  const cases = [
    ["U.S. Representative · Colorado's 4th Congressional District (CO-04) · Colorado · CO-04 (Eastern Plains)", "U.S. Representative · CO-04 · Colorado", "Boebert"],
    ["U.S. Representative · District 2 (Southwestern Utah & part of Salt Lake County) · Utah", "U.S. Representative · UT-02 · Utah", "Maloy"],
    ["U.S. Representative — Pennsylvania (PA-10) · PA-10 · Pennsylvania", "U.S. Representative · PA-10 · Pennsylvania", "Perry"],
    ["U.S. Representative — Oklahoma (2nd District) · Oklahoma — 2nd District · Oklahoma", "U.S. Representative · OK-02 · Oklahoma", "Brecheen"],
    ["U.S. Senator · Utah", "U.S. Senator · Utah", "senator"],
    ["U.S. Senator (Independent) · Maine", "U.S. Senator (Independent) · Maine", "independent senator keeps party note"],
    ["House Freedom Caucus Chair · MD-1 · Maryland", "House Freedom Caucus Chair · MD-01 · Maryland", "leadership title kept"],
    ["House Majority Leader · LA-1 · Louisiana", "House Majority Leader · LA-01 · Louisiana", "majority leader kept"],
    ["U.S. Representative · Utah · District 2", "U.S. Representative · UT-02 · Utah", "bundle dialect state · District N"],
    ["U.S. Representative · Alaska · At-Large", "U.S. Representative · AK-AL · Alaska", "at-large"],
    ["Governor · Utah", "Governor · Utah", "governor"],
    ["Utah State Representative · UT District 52 (Lehi, Utah County) · Utah", "Utah State Representative · District 52 · Utah", "state rep drops area description"],
    ["Vermont State Senator · Washington · Vermont", "Vermont State Senator · Washington · Vermont", "district named like a state is kept"],
    ["Summit County Council (Chair) · Utah", "Summit County Council (Chair) · Utah", "local office untouched"],
    ["42nd President · U.S.", "42nd President · U.S.", "president untouched"],
  ];
  for (const [inp, want, label] of cases) eq(C(inp), want, label + ": " + JSON.stringify(inp));
  const subs = [...base.html.matchAll(/<span class="d1-led-o"[^>]*>([^<]*)<\/span>/g)].map((m) => m[1]);
  ok(subs.length > 20, "ledger rows paint subtitles (" + subs.length + ")");
  let dup = 0, paren = 0;
  for (const t of subs) {
    const parts = t.split(" · ").map((x) => x.trim().toLowerCase());
    if (new Set(parts).size !== parts.length) dup++;
    if (/\((?!(independent|republican|democrat))/i.test(t)) paren++;
  }
  eq(dup, 0, "no painted subtitle repeats a part");
  eq(paren, 0, "no painted subtitle carries a parenthetical description: " + subs.filter((t) => /\((?!(independent|republican|democrat))/i.test(t)).join(" | "));
  ok(R("door1-workspace.js").indexOf("compactOffice(r.office)") >= 0, "ledger row renders the compact subtitle");
  ok(R("stance-library.js").indexOf("PDXCompactOffice") >= 0, "/stances cards use the same compact subtitle");
  ok(/\.d1-led-o \{[^}]*white-space: nowrap;[^}]*text-overflow: ellipsis;/.test(R("door1-workspace.css")), "ledger subtitle stays on one line with ellipsis");
  ok(/\.d1-led-hd \{ flex-wrap: nowrap;/.test(R("door1-workspace.css")), "name, badge and subtitle share one line on desktop");
  ok(/\.sl-pol-office \{[^}]*white-space: nowrap;/.test(R("stance-library.css")), "/stances office line stays on one line");
  ok(R("door1-workspace.js").indexOf("stateOfOffice(r.office)") >= 0, "state filter attribute still reads the raw office");
}


// ═════════════════════════════════════════════════════════════════════════════
section("8 · candidate and nominee subtitles print the race and state once");
{
  const C = boot().PDXCompactOffice;
  const cases = [
    ["U.S. Senate — 2026 Republican Nominee (Georgia) · Georgia — U.S. Senate · Georgia", "2026 U.S. Senate Nominee · Georgia", "Mike Collins"],
    ["U.S. Senate — 2026 Republican Candidate (Texas) · Texas — U.S. Senate · Texas", "2026 U.S. Senate Candidate · Texas", "John Cornyn"],
    ["U.S. Senate — 2026 Democratic Nominee (Ohio Special Election) · Ohio — U.S. Senate (Special) · Ohio", "2026 U.S. Senate Nominee · Ohio", "Sherrod Brown"],
    ["U.S. Senate — 2026 Democratic Nominee (Texas) · Texas — U.S. Senate · Texas", "2026 U.S. Senate Nominee · Texas", "Senate nominee Texas"],
    ["U.S. Senate Candidate · Tennessee", "U.S. Senate Candidate · Tennessee", "plain Senate candidate unchanged"],
    ["Former U.S. Senate Candidate · Utah", "Former U.S. Senate Candidate · Utah", "former Senate candidate keeps Former"],
    ["U.S. House — 2026 Democratic Nominee (Oklahoma 2nd District) · Oklahoma — 2nd District · Oklahoma", "2026 U.S. House Nominee · OK-02 · Oklahoma", "House nominee"],
    ["U.S. House — 2026 Democratic Nominee (Pennsylvania PA-07) · PA-07 · Pennsylvania", "2026 U.S. House Nominee · PA-07 · Pennsylvania", "House nominee with code"],
    ["U.S. House Candidate (TX-03) · 3 · Texas", "U.S. House Candidate · TX-03 · Texas", "House candidate unchanged"],
    ["Utah State Senate — 2026 Candidate (Senate District 19) · Senate District 19 · Utah", "2026 Utah State Senate Candidate · District 19 · Utah", "Utah Senate candidate"],
    ["Utah House of Representatives — 2026 Candidate (House District 61) · House District 61 (Utah County) · Utah", "2026 Utah State House Candidate · District 61 · Utah", "Utah House candidate"],
    ["Vermont State Senate Candidate (District Washington) · Washington · Vermont", "Vermont State Senate Candidate · District Washington · Vermont", "Vermont named district kept"],
    ["Davis County Commissioner (candidate, Utah House District 16) · 16 · Utah", "Davis County Commissioner (candidate, Utah House District 16) · 16 · Utah", "sitting commissioner not relabeled"],
  ];
  for (const [inp, want, label] of cases) eq(C(inp), want, label + ": " + JSON.stringify(inp) + " => " + JSON.stringify(C(inp)));
  for (const [inp] of cases) {
    const out = C(inp);
    const parts = out.split(" · ").map((x) => x.trim().toLowerCase());
    ok(new Set(parts).size === parts.length, "no repeated part: " + out);
    ok(!/—/.test(out) || !/nominee|candidate/i.test(inp) || /commissioner/i.test(inp), "no dash-joined repeat: " + out);
  }
}

console.log(`\n${failures.length ? "✗" : "✓"} your reps issue lists: ${failures.length} failure(s), ${passed} passed`);
for (const f of failures) console.log("   · " + f);
process.exit(failures.length ? 1 : 0);
