#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-dynamic-bills-library.mjs — the Digital Library's Legislation tab is built
// from the canonical /bill-search-index.js catalog and stays compact:
//
//   1. Loading /bill-search-index.js lists every canonical bill (1,023), and the
//      script is actually requested when the index is not already on the page.
//   2. Nickname search: "big beautiful bill" finds H.R. 1 (119th Congress).
//   3. Federal / State, Status and Issue Branch filters narrow the list, and
//      combine with each other.
//   4. 20 bills per page, with Previous / Next paging through the rest.
//   5. Every row links to its own /b/<sitting>/<number> page.
//
//   node scripts/test-dynamic-bills-library.mjs
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const section = (t) => console.log(`\n   ── ${t}`);
const tick = () => new Promise((r) => setTimeout(r, 0));
async function settle(n = 12) { for (let i = 0; i < n; i++) await tick(); }

const FILES = {
  "/bill-search-index.js": "bill-search-index.js",
  "/bills-index.js": "bills-index.js",
};

function boot(o = {}) {
  // o.extraRows: rows appended to /bill-search-index.js as the edge function does
  // for bill pages the scheduled job generated, to prove a new bill shows up.
  const extraRows = Array.isArray(o.extraRows) ? o.extraRows : [];
  const nodes = {};
  const listeners = {};
  const winL = {};
  const stub = (id) => {
    const e = {
      id, innerHTML: "", textContent: "", hidden: false, value: "", style: {}, tagName: "DIV", _cls: new Set(), _l: {},
      classList: {
        add: (c) => e._cls.add(c), remove: (c) => e._cls.delete(c), contains: (c) => e._cls.has(c),
        toggle(c, on) { if (on === undefined) on = !e._cls.has(c); on ? e._cls.add(c) : e._cls.delete(c); return on; },
      },
      appendChild: (k) => { if (k && k.id) nodes[k.id] = k; return k; },
      insertBefore: (k) => { if (k && k.id) nodes[k.id] = k; return k; },
      parentNode: null,
      addEventListener(type, fn) { (e._l[type] = e._l[type] || []).push(fn); },
      removeEventListener() {},
      setAttribute(k, v) { e["_" + k] = v; }, getAttribute: (k) => (e["_" + k] ?? null),
      querySelector: (sel) => stub(id + ">" + sel),
      querySelectorAll: () => [],
      scrollIntoView() {}, closest: () => null, focus() {},
    };
    return e;
  };
  // Only ids that exist in library.html are present up front; the pager and
  // spotlight hosts are created by digital-library.js and register by id.
  const PRESENT = new Set(["digital-library", "dlib-bill-facets", "dlib-grid", "dlib-count", "dlib-empty", "dlib-more",
    "dlib-search", "dlib-search-clear", "dlib-jump", "dlib-head-browse", "dlib-topic-view", "dlib-modes"]);
  const get = (id) => (id === "dlib-css" ? (nodes[id] || null) : PRESENT.has(id) ? (nodes[id] = nodes[id] || stub(id)) : (nodes[id] || null));
  const injected = [];
  const head = stub("head");
  for (const id of PRESENT) { const n = get(id); n.parentNode = stub("parent:" + id); n.parentNode.insertBefore = (k) => { if (k && k.id) nodes[k.id] = k; return k; }; n.parentNode.appendChild = n.parentNode.insertBefore; n.nextSibling = null; }
  head.appendChild = (el) => {
    injected.push(el.src);
    const file = FILES[el.src];
    queueMicrotask(() => {
      if (!file) { if (el.onerror) el.onerror(); return; }
      try {
        vm.runInContext(R(file), ctx, { filename: file });
        if (file === "bill-search-index.js" && extraRows.length && Array.isArray(ctx.PDX_BILL_SEARCH)) ctx.PDX_BILL_SEARCH.push(...extraRows);
      } catch (err) { if (el.onerror) el.onerror(); return; }
      if (el.onload) el.onload();
    });
    return el;
  };
  const ctx = {
    console, Math, JSON, String, Array, Object, Number, Boolean, RegExp, Set, Map, Date, Promise,
    isNaN, parseInt, parseFloat, isFinite, encodeURIComponent, decodeURIComponent, URLSearchParams,
    setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {},
    requestAnimationFrame: (f) => { f(); return 1; },
    queueMicrotask,
    document: {
      readyState: "complete", getElementById: get, querySelector: () => null, querySelectorAll: () => [],
      createElement: (t) => { const e = stub("c:" + t); e.tagName = String(t).toUpperCase(); return e; },
      addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
      dispatchEvent: () => true, head, body: stub("body"), documentElement: stub("html"),
    },
    location: { href: "https://x/library" + (o.search || "") + (o.hash || ""), pathname: "/library", search: o.search || "", hash: o.hash || "", origin: "https://x", assign() {} },
    history: {
      state: null, calls: [],
      replaceState(st, _t, url) {
        this.state = st; this.calls.push(String(url));
        const u = new URL(String(url), "https://x");
        ctx.location.pathname = u.pathname; ctx.location.search = u.search; ctx.location.hash = u.hash;
        ctx.location.href = u.href;
      },
    },
    navigator: { userAgent: "node" },
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
    addEventListener(type, fn) { (winL[type] = winL[type] || []).push(fn); }, removeEventListener() {}, dispatchEvent: () => true,
    CustomEvent: class { constructor(t, o) { this.type = t; Object.assign(this, o || {}); } },
    IntersectionObserver: class { observe() {} unobserve() {} disconnect() {} },
    fetch: async (url) => {
      if (String(url).includes("bill-official.json")) return { ok: true, json: async () => JSON.parse(R("bill-official.json")) };
      return { ok: false, status: 404, json: async () => null };
    },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    PDXSpotlight: { list: () => [{ id: "s1" }], open() {} },
  };
  ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(R("issue-map.js"), ctx, { filename: "issue-map.js" });
  vm.runInContext(R("issue-colors.js"), ctx, { filename: "issue-colors.js" });
  vm.runInContext(R("digital-library.js"), ctx, { filename: "digital-library.js" });
  return { ctx, nodes, injected, winL };
}

// A click whose target answers closest() with the control carrying `attr`.
function click(el, attr, value) {
  const target = {
    closest(sel) {
      const name = sel.replace(/^\[|\]$/g, "");
      return name === attr ? { getAttribute: () => value } : null;
    },
  };
  (el._l.click || []).forEach((fn) => fn({ target, preventDefault() {} }));
}

const rows = (html) => [...String(html || "").matchAll(/<a class="dlib-card dlib-billcard dlib-billrow" href="([^"]*)" data-bill="([^"]*)"/g)]
  .map((m) => ({ href: m[1].replace(/&amp;/g, "&"), id: m[2].replace(/&amp;/g, "&") }));
const totalOf = (pagerHtml) => {
  const m = /of (\d+)<\/span>/.exec(String(pagerHtml || ""));
  return m ? Number(m[1]) : null;
};
const pageInfo = (pagerHtml) => {
  const m = /Page (\d+) of (\d+)/.exec(String(pagerHtml || ""));
  return m ? { page: Number(m[1]), pages: Number(m[2]) } : null;
};

const { ctx, nodes, injected } = boot();
ok(ctx.PDXDigitalLibrary && typeof ctx.PDXDigitalLibrary.focus === "function", "digital-library.js does not publish PDXDigitalLibrary.focus");
ctx.PDXDigitalLibrary.focus({ mode: "legislation" });
await settle();

const grid = () => nodes["dlib-grid"] ? nodes["dlib-grid"].innerHTML : "";
const pager = () => nodes["dlib-bill-pager"] ? nodes["dlib-bill-pager"].innerHTML : "";
const facets = () => nodes["dlib-bill-facets"] ? nodes["dlib-bill-facets"].innerHTML : "";

// Canonical rows, read independently of the library.
const probe = { window: {} };
vm.createContext(probe);
vm.runInContext(R("bill-search-index.js"), probe);
const canon = probe.window.PDX_BILL_SEARCH;
const canonIds = new Set(canon.map((r) => String(r[0]) + "|" + String(r[1])));

section("1 · canonical /bill-search-index.js is the catalog");
ok(injected.includes("/bill-search-index.js"), "the Legislation tab did not load /bill-search-index.js");
// Single source of truth: the served index must hold exactly the bill documents
// in db/bill-docs.json, whatever the count is today (it grows as bills are added).
const docIds = new Set(Object.keys(JSON.parse(R("db/bill-docs.json")).docs));
eq(canonIds.size, docIds.size, "bill-search-index.js and db/bill-docs.json hold different bill counts");
eq([...canonIds].filter((id) => !docIds.has(id)).length, 0, "bill-search-index.js lists a bill that db/bill-docs.json does not have");
eq([...docIds].filter((id) => !canonIds.has(id)).length, 0, "db/bill-docs.json has a bill that bill-search-index.js does not list");
const shownTotal = totalOf(pager()) ?? rows(grid()).length;
eq(shownTotal, canonIds.size, "the Legislation tab does not list every canonical bill");
console.log(`      loaded ${shownTotal} of ${canonIds.size} canonical bills`);

section("5 · rows link to /b/<sitting>/<number>");
{
  const all = [];
  const first = pageInfo(pager());
  const pages = first ? first.pages : 1;
  for (let p = 1; p <= pages; p++) {
    if (p > 1) click(nodes["dlib-bill-pager"], "data-page", String(p));
    all.push(...rows(grid()));
  }
  eq(all.length, canonIds.size, "paging through every page did not show every canonical bill exactly once");
  const ids = all.map((r) => r.id);
  eq(new Set(ids).size, ids.length, "a bill appears more than once across the pages");
  const missing = [...canonIds].filter((id) => !ids.includes(id));
  eq(missing.length, 0, `canonical bills missing from the library: ${missing.slice(0, 5).join(", ")}`);
  const bad = all.filter((r) => {
    const [sit, num] = r.id.split("|");
    return r.href !== "/b/" + encodeURIComponent(sit) + "/" + encodeURIComponent(num);
  });
  eq(bad.length, 0, `rows not linking to /b/<sitting>/<number>: ${bad.slice(0, 3).map((b) => b.id + " -> " + b.href).join(", ")}`);
  ok(all.some((r) => /^\/b\/2025GS\//.test(r.href)), "no Utah state bill links to its /b/2025GS/ page");
  ok(all.some((r) => /^\/b\/119\//.test(r.href)), "no 119th Congress bill links to its /b/119/ page");
  // back to page 1
  click(nodes["dlib-bill-pager"], "data-page", "1");
}

section("4 · 20 bills per page");
{
  const p1 = rows(grid());
  eq(p1.length, 20, "page 1 does not show exactly 20 bills");
  const info = pageInfo(pager());
  ok(info && info.page === 1, "the pager does not start on page 1");
  eq(info && info.pages, Math.ceil(canonIds.size / 20), "the pager page count is not ceil(total / 20)");
  ok(/1–20 of /.test(pager()), "the pager does not say it is showing 1–20");
  ok(/data-page="0"[^>]*disabled/.test(pager()), "Previous is not disabled on page 1");
  click(nodes["dlib-bill-pager"], "data-page", "2");
  const p2 = rows(grid());
  eq(p2.length, 20, "page 2 does not show exactly 20 bills");
  eq(pageInfo(pager()).page, 2, "Next did not move to page 2");
  ok(p2.every((r) => !p1.some((q) => q.id === r.id)), "page 2 repeats bills from page 1");
  click(nodes["dlib-bill-pager"], "data-page", "1");
  eq(rows(grid()).map((r) => r.id).join(","), p1.map((r) => r.id).join(","), "Previous did not return to the same page 1");
  const last = Math.ceil(canonIds.size / 20);
  click(nodes["dlib-bill-pager"], "data-page", String(last));
  eq(rows(grid()).length, canonIds.size - (last - 1) * 20, "the last page does not hold the remainder");
  ok(new RegExp('data-page="' + (last + 1) + '"[^>]*disabled').test(pager()), "Next is not disabled on the last page");
  click(nodes["dlib-bill-pager"], "data-page", "1");
}

section("2 · nickname search");
{
  ctx.PDXDigitalLibrary.search("big beautiful bill");
  await settle(4);
  const hits = rows(grid());
  ok(hits.length >= 1, "'big beautiful bill' found no bills");
  ok(hits.some((r) => r.id === "119|H.R. 1"), `'big beautiful bill' did not find 119 H.R. 1 (got ${hits.map((h) => h.id).join(", ")})`);
  const hr1 = hits.find((r) => r.id === "119|H.R. 1");
  eq(hr1 && hr1.href, "/b/119/H.R.%201", "the H.R. 1 result does not link to /b/119/H.R.%201");
  ok(!hits.some((r) => r.id === "117|H.R. 1"), "'big beautiful bill' matched the 117th Congress H.R. 1 (For the People Act)");
  ctx.PDXDigitalLibrary.search("");
  await settle(4);
  eq(totalOf(pager()), canonIds.size, "clearing the search did not restore the full catalog");
}

const isState = (sit) => /^\d{4}[A-Z]{2}$/.test(sit);
const ENACTED = new Set(["enacted", "adopted", "confirmed"]);
const FAILED = new Set(["failed", "vetoed"]);
const bucket = (s) => (ENACTED.has(s) ? "enacted" : FAILED.has(s) ? "failed" : "active");
const byId = new Map(canon.map((r) => [String(r[0]) + "|" + String(r[1]), r]));

async function collectAll() {
  const out = [];
  const info = pageInfo(pager());
  const pages = info ? info.pages : 1;
  for (let p = 1; p <= pages; p++) {
    if (p > 1) click(nodes["dlib-bill-pager"], "data-page", String(p));
    out.push(...rows(grid()));
  }
  if (pages > 1) click(nodes["dlib-bill-pager"], "data-page", "1");
  return out;
}
const reset = () => {
  const f = facets();
  if (/data-jurisdiction="federal"[^>]*aria-pressed="true"|data-jurisdiction="state"[^>]*aria-pressed="true"/.test(f)) click(nodes["dlib-bill-facets"], "data-jurisdiction", "all");
};

section("3 · Federal / State, Status and Issue Branch filters");
{
  ok(/data-jurisdiction="federal"/.test(facets()) && /data-jurisdiction="state"/.test(facets()), "the Federal / State control is missing");
  ok(/data-status-bucket="enacted"/.test(facets()), "the Status control is missing");
  const branches = [...facets().matchAll(/data-branch="([a-z_]+)"/g)].map((m) => m[1]);
  ok(branches.length >= 2, "the Issue Branch shelf is missing");

  const wantFed = canon.filter((r) => !isState(String(r[0]))).length;
  const wantState = canon.filter((r) => isState(String(r[0]))).length;
  click(nodes["dlib-bill-facets"], "data-jurisdiction", "federal");
  let got = await collectAll();
  eq(got.length, wantFed, "Federal does not list exactly the federal bills");
  ok(got.every((r) => !isState(r.id.split("|")[0])), "Federal includes a state bill");
  click(nodes["dlib-bill-facets"], "data-jurisdiction", "state");
  got = await collectAll();
  eq(got.length, wantState, "State does not list exactly the state bills");
  ok(got.every((r) => isState(r.id.split("|")[0])), "State includes a federal bill");
  ok(wantFed > 0 && wantState > 0, "the catalog has no federal or no state bills to filter");
  click(nodes["dlib-bill-facets"], "data-jurisdiction", "all");
  eq((await collectAll()).length, canonIds.size, "All did not restore the full catalog after Federal / State");

  for (const b of ["enacted", "active", "failed"]) {
    click(nodes["dlib-bill-facets"], "data-status-bucket", b);
    got = await collectAll();
    const want = canon.filter((r) => bucket(String(r[3])) === b).length;
    eq(got.length, want, `Status ${b} count is wrong`);
    ok(got.every((r) => bucket(String(byId.get(r.id)[3])) === b), `Status ${b} includes a bill in another status`);
    click(nodes["dlib-bill-facets"], "data-status-bucket", b); // toggle off
  }
  eq((await collectAll()).length, canonIds.size, "clearing Status did not restore the full catalog");

  const IC = ctx.PDXIssueColors;
  const branchOf = (k) => { try { return IC.coreKeyFor(k) || ""; } catch (e) { return ""; } };
  const inBranch = (r, br) => (Array.isArray(r[5]) ? r[5] : []).some((k) => branchOf(k) === br);
  for (const br of branches.slice(0, 3)) {
    click(nodes["dlib-bill-facets"], "data-branch", br);
    got = await collectAll();
    const want = canon.filter((r) => inBranch(r, br)).length;
    ok(got.length > 0 && got.length < canonIds.size, `Issue Branch ${br} did not narrow the list (got ${got.length})`);
    eq(got.length, want, `Issue Branch ${br} count is wrong`);
    ok(got.every((r) => inBranch(byId.get(r.id), br)), `Issue Branch ${br} includes a bill that does not touch it`);
    click(nodes["dlib-bill-facets"], "data-branch", br);
  }
  eq((await collectAll()).length, canonIds.size, "clearing the Issue Branch did not restore the full catalog");

  // Combined: State + Enacted + first branch.
  const br = branches[0];
  click(nodes["dlib-bill-facets"], "data-jurisdiction", "state");
  click(nodes["dlib-bill-facets"], "data-status-bucket", "enacted");
  click(nodes["dlib-bill-facets"], "data-branch", br);
  got = await collectAll();
  const want = canon.filter((r) => isState(String(r[0])) && bucket(String(r[3])) === "enacted" && inBranch(r, br)).length;
  eq(got.length, want, "State + Enacted + Issue Branch combined count is wrong");
  ok(got.every((r) => isState(r.id.split("|")[0]) && bucket(String(byId.get(r.id)[3])) === "enacted" && inBranch(byId.get(r.id), br)),
    "the combined filter let a bill through that fails one of the three");
  ok(rows(grid()).length <= 20, "a filtered page shows more than 20 bills");
}


// ── 6 · alphabetical, branch-colored custom "Bills by topic" picker ──────────
section("6 · Bills by topic: custom picker, alphabetical, canonical branch colors");
const topicView = () => String(nodes["dlib-topic-view"] ? nodes["dlib-topic-view"].innerHTML : "");
const dec = (t) => String(t).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const sortKey = (label) => dec(label).trim().replace(/^[0-9#*]\uFE0F?\u20E3\s*/u, "").replace(/^[^\p{L}\p{N}(]+/u, "").trim();
{
  const tv = topicView();
  ok(/<button[^>]*id="dlib-topic-pick-btn"[^>]*aria-haspopup="listbox"/.test(tv), "the custom topic picker button is missing");
  ok(/<ul[^>]*id="dlib-topic-pick-list"[^>]*role="listbox"/.test(tv), "the custom topic listbox is missing");
  ok(/data-topic-pick/.test(tv) && /id="dlib-topic-pick"/.test(tv), "the native topic select hook (id / data-topic-pick) was dropped");
  ok(/class="dlib-topicpick-native"/.test(tv), "the native topic select is not hidden behind the custom picker");
  const opts = [...tv.matchAll(/<li role="option"[^>]*data-topic-option="([^"]+)"([^>]*)>([\s\S]*?)<\/li>/g)]
    .map((m) => ({ k: m[1], attrs: m[2], body: m[3] })).filter((o) => o.k);
  ok(opts.length > 20, `the custom picker lists too few topics (${opts.length})`);
  const labels = opts.map((o) => {
    const m = /<span class="dlib-tp-label">([\s\S]*?)<\/span>/.exec(o.body);
    return m ? m[1] : "";
  });
  const keys = labels.map(sortKey);
  eq(keys.join("|"), keys.slice().sort((a, b) => a.localeCompare(b)).join("|"), "the custom topic picker is not alphabetical");
  ok(keys.some((k) => /^One Subject/i.test(k)), "the keycap-emoji topic (One Subject Per Bill) is missing from the picker");
  const IC = ctx.PDXIssueColors;
  const colorOf = (o) => ((/--pdx-ic:(#[0-9A-Fa-f]{3,8})/.exec(o.attrs) || [])[1] || "").toLowerCase();
  const wrongColor = opts.filter((o) => colorOf(o) !== String(IC.getIssueColor(o.k).color).toLowerCase());
  eq(wrongColor.length, 0, `topic options without their canonical branch color: ${wrongColor.slice(0, 4).map((o) => o.k).join(", ")}`);
  ok(new Set(opts.map(colorOf)).size >= 5, "topic options do not show a range of branch colors");
  eq(opts.filter((o) => !/class="dlib-tp-dot"/.test(o.body)).length, 0, "topic options are missing the canonical-color dot");
  const withEmoji = opts.filter((o) => /class="dlib-tp-emoji"/.test(o.body));
  ok(withEmoji.length >= opts.length * 0.9, `most topic options should show their emoji (${withEmoji.length} of ${opts.length})`);
  const nativeCounts = new Map([...tv.matchAll(/<option value="([^"]+)"[^>]*>[\s\S]*?\((\d+)\)<\/option>/g)].map((m) => [m[1], Number(m[2])]));
  const badCount = opts.filter((o) => {
    const m = /<span class="dlib-tp-n">\((\d+)\)<\/span>/.exec(o.body);
    return !m || Number(m[1]) !== nativeCounts.get(o.k);
  });
  eq(badCount.length, 0, `topic options with a missing or wrong bill count: ${badCount.slice(0, 4).map((o) => o.k).join(", ")}`);
  ok(/\.dlib-tp-label\{[^}]*var\(--pdx-ic-ink/.test(R("digital-library.js")), "topic labels are not painted with the canonical branch ink color");

  const pick = opts.find((o) => o.k === "housing_support") || opts[0];
  const tvNode = nodes["dlib-topic-view"];
  const target = { closest(sel) { return sel === "[data-topic-option]" ? { getAttribute: () => pick.k } : null; } };
  (tvNode._l.click || []).forEach((fn) => fn({ target, preventDefault() {} }));
  await settle(6);
  const after = topicView();
  ok(new RegExp('data-topic-option="' + pick.k + '"[^>]*aria-selected="true"').test(after), "clicking a custom topic option did not select it");
  ok(/data-topic-clear/.test(after), "picking a topic from the custom list did not open that topic's bills");
  ok(new RegExp("(^|[?&])topic=" + pick.k + "(&|$)").test(ctx.location.search), `the picked topic is not saved in the URL (${ctx.location.search})`);
  const clearT = { closest(sel) { return sel === "[data-topic-clear]" ? { getAttribute: () => "" } : null; } };
  (tvNode._l.click || []).forEach((fn) => fn({ target: clearT, preventDefault() {} }));
  await settle(4);
  ok(!/(^|[?&])topic=/.test(ctx.location.search), "clearing the topic left it in the URL");
}


// ── 7 · branch sub-issue list ────────────────────────────────────────────
section("7 · All topics tree: core topic expands its sub-issues");
function change(el, attr, value) {
  const target = { value, closest(sel) { return sel === "[" + attr + "]" ? target : null; } };
  (el._l.change || []).forEach((fn) => fn({ target }));
}
const branchOn = (f) => (/class="dlib-branch is-on" data-branch="([a-z_]+)"/.exec(f) || [])[1] || "";
const subSelect = (f) => (/<div class="dlib-subissue dlib-subtree"[\s\S]*?<\/div>\s*<\/div>/.exec(f) || [""])[0];
const subOpts = (f) => [...subSelect(f).matchAll(/<button type="button" class="dlib-subpill([^"]*)" data-subpick="([^"]+)"[^>]*>([\s\S]*?) <span class="dlib-branch-n">(\d+)<\/span><\/button>/g)].map((m) => ({ k: m[2], sel: /is-on/.test(m[1]), label: m[3], n: Number(m[4]) })).filter((o) => o.k);
const touches = (r, k) => (Array.isArray(r[5]) ? r[5] : []).includes(k);
const branchOf = (k) => ctx.PDXIssueColors.coreKeyFor(k) || "";
const branchHit = (r, br) => (Array.isArray(r[5]) ? r[5] : []).some((k) => branchOf(k) === br);
{
  const on0 = branchOn(facets());
  if (on0) click(nodes["dlib-bill-facets"], "data-branch", on0);
  if (/data-jurisdiction="(federal|state)"[^>]*aria-pressed="true"/.test(facets())) click(nodes["dlib-bill-facets"], "data-jurisdiction", "all");
  const sbOn = /data-status-bucket="(enacted|active|failed)"[^>]*aria-pressed="true"/.exec(facets());
  if (sbOn) click(nodes["dlib-bill-facets"], "data-status-bucket", sbOn[1]);
  eq((await collectAll()).length, canonIds.size, "could not get back to the unfiltered catalog before the sub-issue checks");
  ok(!/data-subissue/.test(facets()), "the sub-issue list shows before any core topic is picked");
  ok(!/Browse by issue/.test(facets()), "the duplicate Browse by issue shelf is still rendered");
  eq((facets().match(/class="dlib-branches[ "]/g) || []).length, 1, "there is not exactly one topic tree of core topic pills");
  ok(/<span class="dlib-branches-lb">All topics<\/span>/.test(facets()), "the topic tree is not labeled All topics");
  ok(facets().indexOf("dlib-fbar") < facets().indexOf("dlib-tree"), "the All topics tree is not below the filter bar");
  {
    const core = [...facets().matchAll(/<button type="button" class="dlib-branch" data-branch="([a-z_]+)"[^>]*style="([^"]*)"/g)];
    ok(core.length >= 10, `the All topics tree shows too few core topics (${core.length})`);
    const bad = core.filter((m) => {
      const c = (/--pdx-ic:(#[0-9A-Fa-f]{3,8})/.exec(m[2]) || [])[1] || "";
      return c.toLowerCase() !== String(ctx.PDXIssueColors.getIssueColor(m[1]).color).toLowerCase();
    });
    eq(bad.length, 0, "a core topic pill is missing its canonical branch color");
  }
  const branches = [...facets().matchAll(/data-branch="([a-z_]+)"/g)].map((m) => m[1]);
  const br = branches.includes("spending_debt_waste") ? "spending_debt_waste" : branches[0];
  const other = branches.find((b) => b !== br);
  click(nodes["dlib-bill-facets"], "data-branch", br);
  const f = facets();
  ok(/data-subissue/.test(f), "clicking a branch pill did not reveal the sub-issue list");
  ok(f.indexOf("dlib-branches-row") < f.indexOf("data-subissue"), "the sub-issue list is not underneath the branch pills");
  const wrap = /<div class="dlib-subissue[^"]*"[^>]*>/.exec(f);
  const wantColor = String(ctx.PDXIssueColors.getIssueColor(br).color).toLowerCase();
  ok(wrap && wrap[0].toLowerCase().includes("--pdx-ic:" + wantColor), "the sub-issue list is not styled in the branch's canonical color");
  const allOpt = /<button type="button" class="dlib-subpill([^"]*)" data-subpick=""[^>]*>(All [^<]*?) <span class="dlib-branch-n">(\d+)<\/span>/.exec(subSelect(f));
  ok(allOpt && /^All .+ issues$/.test(dec(allOpt[2])), `the sub-issue list does not start with "All <Branch> issues (N)" (${allOpt && allOpt[2]})`);
  ok(allOpt && /is-on/.test(allOpt[1]), "All <Branch> issues is not the active choice when the core topic opens");
  const branchTotal = (await collectAll()).length;
  eq(branchTotal, canon.filter((r) => branchHit(r, br)).length, "the branch itself lists the wrong bills");
  eq(allOpt && Number(allOpt[3]), branchTotal, "the All <Branch> issues count is not the branch's bill count");
  const subs = subOpts(f);
  ok(subs.length >= 2, `the sub-issue list lists too few issues (${subs.length})`);
  ok(subs.every((s) => branchOf(s.k) === br), "the sub-issue list lists an issue from another branch");
  const subKeys = subs.map((s) => sortKey(s.label));
  eq(subKeys.join("|"), subKeys.slice().sort((a, b) => a.localeCompare(b)).join("|"), "sub-issues are not alphabetical");
  ok(subs.every((s) => /^[^A-Za-z0-9(]|[0-9#*]\uFE0F?\u20E3/.test(dec(s.label))), "a sub-issue option is missing its emoji");
  for (const s of subs) eq(s.n, canon.filter((r) => touches(r, s.k)).length, `sub-issue ${s.k} count is wrong`);
  const expectKeys = new Set();
  canon.filter((r) => branchHit(r, br)).forEach((r) => (r[5] || []).forEach((k) => { if (branchOf(k) === br && ctx.ISSUE_MAP[k]) expectKeys.add(k); }));
  eq(subs.map((s) => s.k).sort().join(","), [...expectKeys].sort().join(","), "the sub-issue list does not list every specific issue in the branch that has bills");

  const sub = subs.slice().sort((a, b) => b.n - a.n)[0];
  click(nodes["dlib-bill-facets"], "data-subpick", sub.k);
  let got = await collectAll();
  eq(got.length, canon.filter((r) => touches(r, sub.k)).length, `picking sub-issue ${sub.k} did not narrow to the bills touching it`);
  ok(got.every((r) => touches(byId.get(r.id), sub.k)), "the sub-issue filter let through a bill that does not touch it");
  eq(branchOn(facets()), br, "picking a sub-issue did not keep the parent branch active");
  ok(subOpts(facets()).some((s) => s.k === sub.k && s.sel), "the picked sub-issue is not shown as selected");
  ok(new RegExp("(^|[?&])sub=" + sub.k + "(&|$)").test(ctx.location.search) && new RegExp("(^|[?&])branch=" + br + "(&|$)").test(ctx.location.search),
    `branch + sub-issue are not saved in the URL (${ctx.location.search})`);

  click(nodes["dlib-bill-facets"], "data-subpick", "");
  eq((await collectAll()).length, branchTotal, "choosing All <Branch> issues did not return to the broad branch");
  eq(branchOn(facets()), br, "choosing All <Branch> issues dropped the parent branch");

  click(nodes["dlib-bill-facets"], "data-subpick", sub.k);
  click(nodes["dlib-bill-facets"], "data-branch", other);
  eq(branchOn(facets()), other, "switching branch did not activate the other branch");
  const subs2 = subOpts(facets());
  ok(!subs2.some((s) => s.sel), "switching branch did not clear the sub-issue");
  ok(!/(^|[?&])sub=/.test(ctx.location.search), "switching branch left the old sub-issue in the URL");
  ok(subs2.length > 0 && subs2.every((s) => branchOf(s.k) === other), "the sub-issue list did not switch to the new branch's issues");
  eq((await collectAll()).length, canon.filter((r) => branchHit(r, other)).length, "after switching branch the list is not the new branch's bills");

  click(nodes["dlib-bill-facets"], "data-subpick", subs2[0].k);
  ok((await collectAll()).every((r) => touches(byId.get(r.id), subs2[0].k)), "the second branch's sub-issue did not narrow correctly");
  click(nodes["dlib-bill-facets"], "data-branch", other);
  ok(!/data-subissue/.test(facets()), "clearing the branch left the sub-issue list on screen");
  eq((await collectAll()).length, canonIds.size, "clearing the branch did not restore the full catalog");
  ok(!/(^|[?&])(branch|sub)=/.test(ctx.location.search), `clearing the branch left branch/sub in the URL (${ctx.location.search})`);
}


// ── 8 · Back-button URL persistence ──────────────────────────────────────────
section("8 · filter state in the URL, restored on load / popstate / pageshow");
{
  ok(ctx.history.calls.length > 0, "filter changes never called history.replaceState");
  const brs = [...facets().matchAll(/data-branch="([a-z_]+)"/g)].map((m) => m[1]);
  const br = brs.includes("spending_debt_waste") ? "spending_debt_waste" : brs[0];
  click(nodes["dlib-bill-facets"], "data-branch", br);
  const branchTotal = canon.filter((r) => branchHit(r, br)).length;
  const paged = branchTotal > 20;
  if (paged) click(nodes["dlib-bill-pager"], "data-page", "2");
  const live = ctx.location.search;
  ok(new RegExp("(^|[?&])branch=" + br + "(&|$)").test(live), `branch missing from URL (${live})`);
  if (paged) ok(/(^|[?&])page=2(&|$)/.test(live), `page 2 missing from URL (${live})`);
  click(nodes["dlib-bill-facets"], "data-jurisdiction", "federal");
  ok(/(^|[?&])jur=federal(&|$)/.test(ctx.location.search), `jurisdiction missing from URL (${ctx.location.search})`);
  ok(!/(^|[?&])page=/.test(ctx.location.search), "changing a filter did not reset the saved page to 1");
  click(nodes["dlib-bill-facets"], "data-jurisdiction", "all");

  // Fresh load of a saved address (what Back does when the page reloads).
  const saved = "?branch=" + br + (paged ? "&page=2" : "");
  const b2 = boot({ search: saved, hash: "#legislation" });
  b2.ctx.PDXDigitalLibrary.focus({ mode: "legislation" });
  await settle(16);
  const f2 = () => String(b2.nodes["dlib-bill-facets"].innerHTML);
  const g2 = () => String(b2.nodes["dlib-grid"].innerHTML);
  const p2 = () => String(b2.nodes["dlib-bill-pager"] ? b2.nodes["dlib-bill-pager"].innerHTML : "");
  eq(branchOn(f2()), br, "loading a saved URL did not restore the branch");
  eq(totalOf(p2()) ?? rows(g2()).length, branchTotal, "the restored branch lists the wrong bills");
  if (paged) eq(pageInfo(p2()) && pageInfo(p2()).page, 2, "loading a saved URL did not restore page 2");
  ok(b2.ctx.location.search.includes("branch=" + br), `restoring rewrote the saved URL (${b2.ctx.location.search})`);
  if (paged) ok(/page=2/.test(b2.ctx.location.search), `restoring dropped the page from the URL (${b2.ctx.location.search})`);
  eq(b2.ctx.location.hash, "#legislation", "restoring dropped the #legislation hash");
  ok((b2.winL.popstate || []).length > 0 && (b2.winL.pageshow || []).length > 0, "popstate / pageshow listeners are not registered");

  // Saved sub-issue + search.
  const sub = subOpts(f2()).slice().sort((a, b) => b.n - a.n)[0];
  const b3 = boot({ search: "?branch=" + br + "&sub=" + sub.k + "&bq=act" });
  b3.ctx.PDXDigitalLibrary.focus({ mode: "legislation" });
  await settle(16);
  const f3 = String(b3.nodes["dlib-bill-facets"].innerHTML);
  eq(branchOn(f3), br, "loading a saved URL did not restore the branch alongside a sub-issue");
  ok(subOpts(f3).some((s) => s.k === sub.k && s.sel), "loading a saved URL did not restore the sub-issue");
  eq(b3.nodes["dlib-search"].value, "act", "loading a saved URL did not restore the search box text");
  const subIds = [];
  {
    const pg = pageInfo(String(b3.nodes["dlib-bill-pager"] ? b3.nodes["dlib-bill-pager"].innerHTML : ""));
    const pages = pg ? pg.pages : 1;
    for (let p = 1; p <= pages; p++) {
      if (p > 1) click(b3.nodes["dlib-bill-pager"], "data-page", String(p));
      subIds.push(...rows(String(b3.nodes["dlib-grid"].innerHTML)));
    }
  }
  ok(subIds.length > 0 && subIds.every((r) => touches(byId.get(r.id), sub.k)), "the restored sub-issue + search view includes a bill outside the sub-issue");
  ok(subIds.length < canon.filter((r) => touches(r, sub.k)).length || subIds.length === canon.filter((r) => touches(r, sub.k)).length, "restored sub-issue count is impossible");

  // Saved topic (Bills by topic picker).
  const b4 = boot({ search: "?topic=housing_support" });
  b4.ctx.PDXDigitalLibrary.focus({ mode: "legislation" });
  await settle(16);
  ok(/data-topic-option="housing_support"[^>]*aria-selected="true"/.test(String(b4.nodes["dlib-topic-view"].innerHTML)), "loading a saved URL did not restore the Bills by topic pick");

  // popstate to a different saved address.
  b2.ctx.location.search = "?jur=state";
  (b2.winL.popstate || []).forEach((fn) => fn({}));
  await settle(4);
  ok(/data-jurisdiction="state"[^>]*aria-pressed="true"/.test(f2()), "popstate did not restore the State jurisdiction");
  eq(branchOn(f2()), "", "popstate to a URL without a branch kept the old branch");
  eq(totalOf(p2()) ?? rows(g2()).length, canon.filter((r) => isState(String(r[0]))).length, "popstate restore of State lists the wrong bills");

  // popstate back to the bare address clears filters.
  b2.ctx.location.search = "";
  (b2.winL.popstate || []).forEach((fn) => fn({}));
  await settle(4);
  eq(totalOf(p2()) ?? rows(g2()).length, canonIds.size, "popstate to the bare URL did not clear the filters");

  // pageshow from bfcache re-reads the address.
  b2.ctx.location.search = "?branch=" + br + "&sb=enacted";
  (b2.winL.pageshow || []).forEach((fn) => fn({ persisted: true }));
  await settle(4);
  eq(branchOn(f2()), br, "pageshow (bfcache) did not restore the branch from the URL");
  eq(totalOf(p2()) ?? rows(g2()).length, canon.filter((r) => branchHit(r, br) && bucket(String(r[3])) === "enacted").length, "pageshow restore of branch + Enacted lists the wrong bills");

  // Session + chamber + status are carried too.
  const b5 = boot({ search: "?session=119&chamber=senate" });
  b5.ctx.PDXDigitalLibrary.focus({ mode: "legislation" });
  await settle(16);
  const p5 = String(b5.nodes["dlib-bill-pager"] ? b5.nodes["dlib-bill-pager"].innerHTML : "");
  const want5 = canon.filter((r) => String(r[0]) === "119" && String(r[4]) === "senate").length;
  ok(want5 > 0, "no 119th Senate bills to check session/chamber restore");
  eq(totalOf(p5) ?? rows(String(b5.nodes["dlib-grid"].innerHTML)).length, want5, "loading a saved URL did not restore session + chamber");

  const lib = R("library.html");
  ok(!/history\.replaceState\(null, '', location\.pathname\);/.test(lib), "library.html still strips the whole query string after arrival");
  ok(/KEYS\.forEach\(function \(k\) \{ keep\.delete\(k\); \}\)/.test(lib), "library.html does not keep non-arrival query params");
}


// ── 9 · polish: brighter hero + engraved title, wrapped pills, 4-card spotlight ─
section("9 · hero header, wrapped topic pills, 4-card spotlight");
{
  const src = R("digital-library.js");
  ok(/<span>✨ Moving Through Congress &amp; Recently Added<\/span>/.test(src), "the spotlight heading is not 'Moving Through Congress & Recently Added'");
  ok(!/Active &amp; Recently Added/.test(src), "the old 'Active & Recently Added' heading is still present");
}
{
  const lib = R("library.html");
  ok(/Cinzel\+Decorative/.test(lib), "the Cinzel Decorative display font is not loaded");
  ok(/h1\.dlib-title\.dlib-title-engraved \{[^}]*Cinzel Decorative/.test(lib), "THE LIBRARY heading is not set in the engraved display font");
  ok(/<h1 class="dlib-title dlib-title-engraved">/.test(lib), "the heading markup does not use the engraved style");
  ok(/library-hero\.webp/.test(lib), "the law-library hero image is missing");
  const scrim = /\.dlib-head::before \{([\s\S]*?)\n    \}/.exec(lib);
  const alphas = scrim ? [...scrim[1].matchAll(/rgba\(11,17,32,([0-9.]+)\)/g)].map((m) => Number(m[1])) : [];
  ok(alphas.length > 0 && alphas[0] <= 0.4, `the hero scrim is still too dark at the top (${alphas[0]})`);

  const src = R("digital-library.js");
  ok(!/\.dlib-branches-row\{flex-wrap:nowrap/.test(src), "the core topic pills still scroll sideways on mobile");
  ok(!/overflow-x:auto/.test((/@media \(max-width:640px\)\{[^']*/.exec(src) || [""])[0]), "a mobile rule still scrolls the topic pills sideways");
  ok(/\.dlib-branches-row,\.dlib-subtree-row\{flex-wrap:wrap/.test(src), "the mobile rule does not wrap core and sub-issue pills");
  ok(/\.dlib-branches-row\{display:flex;flex-wrap:wrap/.test(src), "the core topic pill row is not a wrapping layout");
  ok(/\.dlib-subtree-row\{display:flex;flex-wrap:wrap/.test(src), "the sub-issue pill row is not a wrapping layout");

  // The injected stylesheet must close every block, or later rules (spotlight cards,
  // hidden native topic select, custom picker) only apply inside an open media query.
  const cssStart = src.indexOf("var css =");
  const cssEnd = src.indexOf("var st = document.createElement", cssStart);
  const cssSrc = cssStart >= 0 && cssEnd > cssStart ? src.slice(cssStart, cssEnd) : "";
  let cssText = "";
  try { cssText = cssSrc ? Function(cssSrc + "\nreturn css;")() : ""; } catch (e) { cssText = ""; }
  ok(cssText.includes(".dlib-spot-card{"), "could not read the injected library stylesheet");
  eq((cssText.match(/\{/g) || []).length, (cssText.match(/\}/g) || []).length, "the injected library stylesheet leaves a block unclosed");
  ok((lib.match(/class="dlib-filigree dlib-filigree-(tl|tr|bl|br)"/g) || []).length === 4, "the hero is missing its four gold filigree corners");
  ok(/<h1 class="dlib-title dlib-title-engraved"><span class="dlib-title-row">[\s\S]*?The <span class="dlib-dropcap">L<\/span>egal <span class="dlib-dropcap">L<\/span>ibrary/.test(lib), "the heading is not The Legal Library with both matching L drop caps");

  // Fresh boot: earlier sections leave filters on, and the spotlight hides while filtering.
  const fresh = boot();
  fresh.ctx.PDXDigitalLibrary.focus({ mode: "legislation" });
  await settle(16);
  const spot = String(fresh.nodes["dlib-bill-spotlight"] ? fresh.nodes["dlib-bill-spotlight"].innerHTML : "");
  const cards = [...spot.matchAll(/data-bill="([^"]*)" data-bill-href="[^"]*" data-spot-kind="(recent|active)"/g)].map((m) => ({ id: m[1].replace(/&amp;/g, "&"), kind: m[2] }));
  eq(cards.length, 4, "the spotlight does not show exactly 4 cards");
  eq(cards.filter((c) => c.kind === "recent").length, 2, "the spotlight does not have exactly 2 Recently Added cards");
  eq(cards.filter((c) => c.kind === "active").length, 2, "the spotlight does not have exactly 2 Active cards");
  eq(new Set(cards.map((c) => c.id)).size, cards.length, "a bill appears twice in the spotlight");
  eq(cards.map((c) => c.kind).join(","), "recent,recent,active,active", "the spotlight is not 2 Recently Added followed by 2 Active");
  eq((spot.match(/dlib-spot-badge-recent">Recently Added</g) || []).length, 2, "the Recently Added badges are missing");
  eq((spot.match(/dlib-spot-badge-active">Moving through Congress</g) || []).length, 2, "the Moving through Congress badges are missing");
  // Recently Added = the 2 newest by introduction date, read independently.
  const official = JSON.parse(R("bill-official.json"));
  const dateOf = (id) => { const d = official.docs && official.docs[id]; return d && d.o && d.o[1] ? Date.parse(d.o[1]) : NaN; };
  const dated = [...canonIds].map((id) => ({ id, t: dateOf(id) })).filter((x) => !isNaN(x.t)).sort((a, b) => b.t - a.t);
  const newestDate = dated.length ? dated[0].t : NaN;
  const recentIds = cards.filter((c) => c.kind === "recent").map((c) => c.id);
  ok(recentIds.every((id) => !isNaN(dateOf(id))), "a Recently Added card has no introduction date");
  const secondDate = dated.length > 1 ? dated[1].t : newestDate;
  ok(recentIds.every((id) => dateOf(id) >= secondDate), `Recently Added cards are not the newest bills (${recentIds.map((id) => id + " " + new Date(dateOf(id)).toISOString().slice(0, 10)).join(", ")})`);
  for (const c of cards.filter((c) => c.kind === "active")) {
    eq(bucket(String(byId.get(c.id)[3])), "active", `Active spotlight card ${c.id} is not an active bill`);
  }
}

section("10 · a newly added bill appears with no manual sync");
{
  const extra = [
    ["119", "H.R. 99901", "Test Generated Bill Page Act of 2026", "pending", "house", ["gov_transparency"]],
    ["2026GS", "H.B. 99902", "Test Generated Utah Bill", "enacted", "house", []],
  ];
  const b = boot({ extraRows: extra });
  b.ctx.PDXDigitalLibrary.focus({ mode: "legislation" });
  await settle(16);
  const g = () => b.nodes["dlib-grid"] ? b.nodes["dlib-grid"].innerHTML : "";
  const pg = () => b.nodes["dlib-bill-pager"] ? b.nodes["dlib-bill-pager"].innerHTML : "";
  const total = totalOf(pg()) ?? rows(g()).length;
  eq(total, canonIds.size + extra.length, "a bill added to /bill-search-index.js did not appear in the Library");
  const seen = new Map();
  const info = pageInfo(pg());
  const pages = info ? info.pages : 1;
  for (let p = 1; p <= pages; p++) {
    if (p > 1) click(b.nodes["dlib-bill-pager"], "data-page", String(p));
    for (const r of rows(g())) seen.set(r.id, r.href);
  }
  for (const e of extra) {
    const id = e[0] + "|" + e[1];
    ok(seen.has(id), "new bill " + id + " is missing from the Library");
    eq(seen.get(id), "/b/" + e[0] + "/" + encodeURIComponent(e[1]), "new bill " + id + " does not link to its own /b/ page");
  }
  eq(seen.size, canonIds.size + extra.length, "paging did not show every canonical bill plus the new ones exactly once");
}

if (failures.length) {
  console.error(`\n✗ dynamic bills library: ${failures.length} failure(s), ${passed} passed`);
  for (const f of failures.slice(0, 40)) console.error("   · " + f);
  process.exit(1);
}
console.log(`\n✓ dynamic bills library: canonical catalog, nickname search, filters, 20-per-page paging, /b/ links, colored topic picker, branch sub-issues and URL restore — ${passed} checks passed`);
