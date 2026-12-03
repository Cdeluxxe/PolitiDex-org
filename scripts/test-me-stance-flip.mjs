#!/usr/bin/env node
// test-me-stance-flip.mjs — /me Your Positions cards flip in place, and
// suggested issues write through the same PDXStances path the studio uses.
//
// No new storage keys. "Not sure" on a set card removes the record; on a
// suggestion it writes nothing and hides the card for this visit.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

let passed = 0;
const failures = [];
const ok = (cond, msg) => { if (cond) passed++; else failures.push(msg); };
const eq = (a, b, msg) => ok(a === b, `${msg}\n    expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const has = (hay, needle, msg) => ok(String(hay).indexOf(needle) >= 0, `${msg} — ${JSON.stringify(needle)} missing`);
const lacks = (hay, needle, msg) => ok(String(hay).indexOf(needle) < 0, `${msg} — found ${JSON.stringify(needle)}`);
const must = (cond, msg) => {
  if (cond) { passed++; return; }
  console.error(`\n✗ me-stance-flip: STALE HARNESS — ${msg}\n`);
  process.exit(2);
};
const section = (t) => console.log(`\n  ── ${t}`);

const MAP_JS = read("issue-map.js");
const IC_JS = read("issue-colors.js");
const SIDES_JS = read("stance-sides.js");
const YF_JS = read("your-file.js");
const DESK_JS = read("me-desk.js");

function makeDoc() {
  const listeners = {};
  const nodes = [];
  function node(tag) {
    const n = {
      tagName: String(tag || "DIV").toUpperCase(),
      id: "", className: "", _html: "", children: [], parentNode: null, style: {},
      getAttribute(k) { return k === "id" ? this.id : (this._attrs && this._attrs[k]) || null; },
      setAttribute(k, v) { this._attrs = this._attrs || {}; this._attrs[k] = String(v); if (k === "id") this.id = String(v); },
      appendChild(c) { c.parentNode = this; this.children.push(c); nodes.push(c); return c; },
      addEventListener() {}, removeEventListener() {},
      focus() {},
      closest() { return null; },
    };
    Object.defineProperty(n, "innerHTML", {
      get() { return this._html; },
      set(v) { this._html = String(v == null ? "" : v); },
      enumerable: true, configurable: true,
    });
    nodes.push(n);
    return n;
  }
  const body = node("body");
  const doc = {
    readyState: "complete", cookie: "", body,
    head: node("head"), documentElement: node("html"),
    createElement: (t) => node(t),
    getElementById: (id) => nodes.find((n) => n.id === id) || null,
    querySelector(sel) {
      const m = String(sel).match(/^\[data-me-pos="([^"]+)"\]\[data-me-side="([^"]+)"\]$/);
      if (!m) return null;
      const mount = nodes.find((n) => n.id === "me-desk");
      const html = mount ? mount.innerHTML : "";
      const re = new RegExp('data-me-pos="' + m[1] + '" data-me-side="' + m[2] + '"');
      return re.test(html) ? { focus() {} } : null;
    },
    querySelectorAll: () => [],
    addEventListener(type, fn) {
      (listeners[type] || (listeners[type] = [])).push(fn);
    },
    removeEventListener(type, fn) {
      const a = listeners[type];
      if (!a) return;
      const i = a.indexOf(fn);
      if (i >= 0) a.splice(i, 1);
    },
    dispatchEvent(ev) {
      (listeners[ev && ev.type] || []).forEach((fn) => { try { fn(ev); } catch (e) {} });
      return true;
    },
    __listeners: listeners,
    __node: node,
    __nodes: nodes,
  };
  return doc;
}

function boot(opts) {
  const o = opts || {};
  const queued = [];
  const win = {
    console, JSON, Math, Date, String, Number, Boolean, Array, Object, RegExp,
    Error, Promise, encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isNaN,
    setTimeout(fn) { queued.push(fn); return queued.length; },
    clearTimeout() {},
    requestAnimationFrame(f) { try { f(); } catch (e) {} return 0; },
    pageYOffset: 0,
    scrollTo() {},
  };
  win.window = win;
  win.self = win;
  win.document = makeDoc();
  win.__PDX_ME_DOC = true;
  win.CustomEvent = function (type, init) { this.type = type; this.detail = init && init.detail; };
  const evs = {};
  win.addEventListener = (type, fn) => { (evs[type] || (evs[type] = [])).push(fn); };
  win.removeEventListener = () => {};
  win.dispatchEvent = (ev) => {
    (evs[ev && ev.type] || []).forEach((fn) => { try { fn(ev); } catch (e) {} });
    return true;
  };
  const mount = win.document.__node("main");
  mount.id = "me-desk";
  win.document.body.appendChild(mount);
  win.location = {
    href: "https://politidex.fyi/me", pathname: "/me", search: "", hash: "",
    origin: "https://politidex.fyi", replace() {}, assign() {},
  };
  win.history = { pushState() {}, replaceState() {} };
  const store = {};
  win.localStorage = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
    setItem(k, v) { store[k] = String(v); },
    removeItem(k) { delete store[k]; },
    key(i) { return Object.keys(store)[i] || null; },
    get length() { return Object.keys(store).length; },
  };
  win.__store = store;
  win.sessionStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  win.auth = {
    currentUser: { uid: "u_flip", isAnonymous: false, email: "colt@example.org", displayName: "Colt" },
    onAuthStateChanged() {},
  };
  win.TEAM_POSITIONS = [
    { key: "senate", label: "U.S. Senate", icon: "🏛" },
    { key: "house", label: "U.S. House", icon: "🏛" },
  ];
  win._hasUserLocation = true;
  win._currentVoterLocation = { state: "Utah", city: "Kaysville", county: "Davis County", district: "2" };
  win.pdxRepsForMe = () => ({ located: true, state: "Utah", county: "Davis County", levels: [] });

  const items = {};
  (o.stances || []).forEach((s) => {
    items[s.key] = { issueKey: s.key, position: s.pos, priority: s.pri || "medium", updatedAt: 1700000000000 };
  });
  win.PDXStances = {
    all() { return Object.keys(items).map((k) => items[k]); },
    get(k) { return items[k] || null; },
    set(k, pos, pri) {
      if (pos !== "support" && pos !== "oppose" && pos !== "mixed") return null;
      items[k] = { issueKey: k, position: pos, priority: pri || (items[k] && items[k].priority) || "medium", updatedAt: Date.now() };
      try { win.dispatchEvent(new win.CustomEvent("pdx-stances-change", { detail: { source: "edit" } })); } catch (e) {}
      return items[k];
    },
    remove(k) {
      delete items[k];
      try { win.dispatchEvent(new win.CustomEvent("pdx-stances-change", { detail: { source: "edit" } })); } catch (e) {}
    },
    _items: items,
  };

  const ctx = vm.createContext(win);
  win.__err = null;
  try {
    vm.runInContext(MAP_JS, ctx, { filename: "issue-map.js" });
    vm.runInContext(IC_JS, ctx, { filename: "issue-colors.js" });
    vm.runInContext(SIDES_JS, ctx, { filename: "stance-sides.js" });
    vm.runInContext(YF_JS, ctx, { filename: "your-file.js" });
    vm.runInContext(DESK_JS, ctx, { filename: "me-desk.js" });
  } catch (e) { win.__err = e; }
  win.__mount = mount;
  win.__flush = function flush() {
    const q = queued.splice(0);
    q.forEach((fn) => { try { fn(); } catch (e) { win.__err = e; } });
  };
  win.__html = () => String(mount.innerHTML || "");
  win.__region = (id) => {
    const h = win.__html();
    const re = new RegExp('<section[^>]*id="' + id + '"[\\s\\S]*?</section>');
    const m = re.exec(h);
    return m ? m[0] : "";
  };
  win.__click = (key, side) => {
    const btn = {
      getAttribute(n) {
        if (n === "data-me-pos") return key;
        if (n === "data-me-side") return side;
        return "";
      },
      closest(sel) {
        if (sel === "[data-me-pos]") return btn;
        return null;
      },
    };
    const ev = {
      target: btn,
      defaultPrevented: false,
      preventDefault() { this.defaultPrevented = true; },
      metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, button: 0,
    };
    win.document.dispatchEvent(Object.assign(ev, { type: "click" }));
    // the listener is on 'click'; dispatchEvent uses ev.type
    win.__flush();
  };
  return win;
}

function cardOf(html, key) {
  const re = new RegExp('<li class="me-pchip me-pcard[\\s\\S]*?data-me-pos="' + key + '"[\\s\\S]*?</li>');
  // a card contains several buttons; the first data-me-pos is inside the card.
  const all = html.match(/<li class="me-pchip me-pcard[\s\S]*?<\/li>/g) || [];
  return all.find((c) => c.indexOf('data-me-pos="' + key + '"') >= 0) || "";
}
function suggOf(html, key) {
  const all = html.match(/<li class="me-pcard me-pcard--sugg"[\s\S]*?<\/li>/g) || [];
  return all.find((c) => c.indexOf('data-me-pos="' + key + '"') >= 0) || "";
}
function pressed(card, side) {
  const re = new RegExp('data-me-side="' + side + '" aria-pressed="(true|false)"');
  const m = re.exec(card);
  return m ? m[1] : null;
}

section("1 · a set card flips Support → Oppose through PDXStances.set");
{
  const w = boot({ stances: [{ key: "housing", pos: "support" }, { key: "gun_rights", pos: "oppose", pri: "high" }] });
  must(!w.__err, "desk failed to boot: " + (w.__err && w.__err.message));
  must(w.PDXMeDesk, "PDXMeDesk was not published");
  const r = w.__region("me-positions");
  must(r.length > 200, "Your positions region did not paint");
  has(r, "2 of ", "the progress nudge / count is missing with two positions set");
  has(r, " issues set", "the 'N of M issues set' sentence is missing");
  const housing = cardOf(r, "housing");
  must(housing.length > 0, "the housing card is missing");
  lacks(housing, "me-pcard--sugg", "a set card was classed as a suggestion");
  eq(pressed(housing, "support"), "true", "Support is not pressed on a Support card");
  eq(pressed(housing, "oppose"), "false", "Oppose is pressed on a Support card");
  has(housing, 'data-side="support"', "the set card does not carry data-side=support");
  has(r, "Add another", "suggested issues heading is missing when some positions are set");

  const beforeKeys = Object.keys(w.__store).slice();
  w.__click("housing", "oppose");
  eq((w.PDXStances.get("housing") || {}).position, "oppose", "PDXStances.set was not called (or did not keep oppose)");
  eq((w.PDXStances.get("gun_rights") || {}).position, "oppose", "flipping housing disturbed the other stance");
  const r2 = w.__region("me-positions");
  const housing2 = cardOf(r2, "housing");
  must(housing2.length > 0, "the housing card vanished after the flip");
  eq(pressed(housing2, "oppose"), "true", "Oppose is not pressed after the flip");
  eq(pressed(housing2, "support"), "false", "Support stayed pressed after flipping to Oppose");
  has(housing2, 'data-side="oppose"', "the card's data-side did not follow the new side");
  const newKeys = Object.keys(w.__store).filter((k) => beforeKeys.indexOf(k) < 0);
  ok(newKeys.length === 0, "the flip wrote a new storage key: " + newKeys.join(", "));
}

section("2 · Not sure on a set card removes the record (no 'unsure' value written)");
{
  const w = boot({ stances: [{ key: "housing", pos: "support" }, { key: "public_schools", pos: "mixed" }] });
  must(!w.__err, "desk failed to boot: " + (w.__err && w.__err.message));
  w.__click("housing", "unsure");
  eq(w.PDXStances.get("housing"), null, "Not sure left a housing record in the store");
  ok(!w.PDXStances._items.housing, "Not sure wrote an 'unsure' value instead of removing the key");
  eq((w.PDXStances.get("public_schools") || {}).position, "mixed", "removing housing disturbed the other stance");
  const r = w.__region("me-positions");
  eq(cardOf(r, "housing"), "", "the removed housing card is still in the set-card list");
  has(r, "1 of ", "the count did not drop to one after a removal");
}

section("3 · suggested issues are real unset keys, with Support / Oppose / Not sure");
{
  const w = boot({ stances: [{ key: "housing", pos: "support" }] });
  const r = w.__region("me-positions");
  const suggs = r.match(/<li class="me-pcard me-pcard--sugg"[\s\S]*?<\/li>/g) || [];
  eq(suggs.length, 3, "the desk did not offer three suggested issues");
  suggs.forEach((c, i) => {
    has(c, 'data-me-side="support"', "suggestion " + i + " has no Support button");
    has(c, 'data-me-side="oppose"', "suggestion " + i + " has no Oppose button");
    has(c, 'data-me-side="unsure"', "suggestion " + i + " has no Not sure button");
    lacks(c, 'data-me-side="mixed"', "suggestion " + i + " offers Mixed (the studio does not, on a first ask)");
    lacks(c, 'aria-pressed="true"', "suggestion " + i + " marks a side as already pressed");
    lacks(c, 'data-me-pos="housing"', "housing, already set, was suggested again");
  });
  const keys = suggs.map((c) => (/data-me-pos="([^"]+)"/.exec(c) || [])[1]);
  ok(keys.every((k) => k && w.ISSUE_MAP[k]), "a suggestion is not a real ISSUE_MAP key: " + keys.join(", "));
  ok(new Set(keys).size === keys.length, "a suggested issue was repeated");
}

section("4 · a suggestion Support button writes through PDXStances.set and becomes a set card");
{
  const w = boot({ stances: [{ key: "housing", pos: "support" }] });
  const r = w.__region("me-positions");
  const first = (r.match(/<li class="me-pcard me-pcard--sugg"[\s\S]*?<\/li>/g) || [])[0] || "";
  const key = (/data-me-pos="([^"]+)"/.exec(first) || [])[1];
  must(!!key, "could not read a suggested issue key");
  eq(w.PDXStances.get(key), null, "the suggested issue was already in the store");
  const beforeKeys = Object.keys(w.__store).slice();
  w.__click(key, "support");
  eq((w.PDXStances.get(key) || {}).position, "support", "tapping Support on a suggestion did not write the stance");
  const r2 = w.__region("me-positions");
  const setCard = cardOf(r2, key);
  must(setCard.length > 0, "the answered suggestion did not move into the set-card list");
  lacks(setCard, "me-pcard--sugg", "the answered suggestion stayed classed as a suggestion");
  eq(pressed(setCard, "support"), "true", "Support is not pressed on the new set card");
  eq(suggOf(r2, key), "", "the same issue is still in the suggestion row");
  has(r2, "2 of ", "the count did not rise after adding a suggestion");
  const newKeys = Object.keys(w.__store).filter((k) => beforeKeys.indexOf(k) < 0);
  ok(newKeys.length === 0, "accepting a suggestion wrote a new storage key: " + newKeys.join(", "));
}

section("5 · Not sure on a suggestion writes nothing and skips the card");
{
  const w = boot({ stances: [{ key: "housing", pos: "support" }] });
  const r = w.__region("me-positions");
  const first = (r.match(/<li class="me-pcard me-pcard--sugg"[\s\S]*?<\/li>/g) || [])[0] || "";
  const key = (/data-me-pos="([^"]+)"/.exec(first) || [])[1];
  must(!!key, "could not read a suggested issue key");
  w.__click(key, "unsure");
  eq(w.PDXStances.get(key), null, "Not sure on a suggestion wrote a record");
  const r2 = w.__region("me-positions");
  eq(suggOf(r2, key), "", "the skipped suggestion is still on the page");
  has(r2, "1 of ", "skipping a suggestion changed the set count");
  const suggs = r2.match(/<li class="me-pcard me-pcard--sugg"[\s\S]*?<\/li>/g) || [];
  ok(suggs.length >= 1, "skipping a suggestion left no replacements");
  ok(suggs.every((c) => c.indexOf('data-me-pos="' + key + '"') < 0), "the skipped key came back in the replacement row");
}

section("6 · the empty state is a blank slate, plus suggestions that can take the first answer");
{
  const w = boot({ stances: [] });
  must(!w.__err, "empty desk failed to boot: " + (w.__err && w.__err.message));
  const r = w.__region("me-positions");
  has(r, "blank slate", "the fun empty state is missing");
  has(r, "Nothing on file yet", "the honest empty sentence is missing");
  lacks(r, "me-pchip me-pcard\"", "a set card was painted for a reader with nothing on file");
  const suggs = r.match(/<li class="me-pcard me-pcard--sugg"[\s\S]*?<\/li>/g) || [];
  ok(suggs.length === 3, "the empty desk did not offer three suggested issues (got " + suggs.length + ")");
  has(r, "Start with one of these", "the empty-state suggestion heading is missing");
  has(r, 'data-me-setall="1"', "the Set all issues door is missing");
  const key = (/data-me-pos="([^"]+)"/.exec(suggs[0] || "") || [])[1];
  must(!!key, "empty-state suggestion had no key");
  w.__click(key, "oppose");
  eq((w.PDXStances.get(key) || {}).position, "oppose", "the first answer from the empty state was not saved");
  const r2 = w.__region("me-positions");
  lacks(r2, "blank slate", "the empty state stayed after the first answer");
  const setCard = cardOf(r2, key);
  has(setCard, 'data-side="oppose"', "the first answer did not become a set card");
  has(r2, "1 of ", "the count did not appear after the first answer");
}

if (failures.length) {
  console.log("\n✗ me-stance-flip: " + failures.length + " failure(s), " + passed + " passed\n");
  failures.forEach((f) => console.log("  · " + f));
  process.exit(1);
}
console.log("\n✓ me-stance-flip: set cards flip, suggestions write, Not sure is honest — " + passed + " assertions passed");
