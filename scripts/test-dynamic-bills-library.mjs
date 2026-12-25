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

function boot() {
  const nodes = {};
  const listeners = {};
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
      try { vm.runInContext(R(file), ctx, { filename: file }); } catch (err) { if (el.onerror) el.onerror(); return; }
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
    location: { href: "https://x/library", pathname: "/library", search: "", hash: "", origin: "https://x", assign() {} },
    navigator: { userAgent: "node" },
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
    addEventListener() {}, removeEventListener() {}, dispatchEvent: () => true,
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
  return { ctx, nodes, injected };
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
eq(canon.length, 1023, "bill-search-index.js no longer holds 1,023 bills");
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

if (failures.length) {
  console.error(`\n✗ dynamic bills library: ${failures.length} failure(s), ${passed} passed`);
  for (const f of failures.slice(0, 40)) console.error("   · " + f);
  process.exit(1);
}
console.log(`\n✓ dynamic bills library: canonical catalog, nickname search, filters, 20-per-page paging and /b/ links — ${passed} checks passed`);
