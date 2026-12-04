#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-library-legislation.mjs — the Digital Library's Legislation tab lists
// bills by default, with honest counts and exclusive All/phase chips.
//
//   1. bills.js loads /bills-index.js itself when pdx-lazy-data.js is absent,
//      so /library (which omits that loader) is never left with an empty
//      fallback.
//   2. list() falling back, and listAll() walking every page, so chip counts
//      are not taken off a single 100-row page.
//   3. digital-library.js does not treat an empty array as a finished load
//      while the live list is still out, and does not publish "No legislation
//      matches" in that window.
//   4. The Enacted chip has no permanent ✅, and All is exclusive.
//   5. sw.js is on v653 or later.
//
//   node scripts/test-library-legislation.mjs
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
const has = (s, n, m) => ok(String(s).includes(n), m);
const section = (t) => console.log(`\n   ── ${t}`);

function bootBills(opts) {
  const scripts = [];
  const head = { appendChild(el) { scripts.push(el); if (el && el.onload) queueMicrotask(() => el.onload()); } };
  const ctx = {
    document: { createElement(tag) { return { tag, src: "", onload: null, onerror: null }; }, head, documentElement: head },
    fetch: opts.fetch || (async () => { throw new Error("no fetch"); }),
    console,
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(R("bills.js"), ctx);
  return { ctx, scripts };
}

section("1 · bills.js loads the inline index without pdx-lazy-data.js");
{
  const html = R("library.html");
  ok(!/pdx-lazy-data\.js/.test(html) || /NO pdx-lazy-data\.js/.test(html),
    "library.html comment about omitting the lazy loader drifted");
  has(html, 'src="/bills.js"', "library.html no longer loads bills.js");
  ok(!/src="\/bills-index\.js"/.test(html),
    "library.html now ships bills-index.js itself — bills.js should still be the one that loads it");

  const { ctx, scripts } = bootBills({ fetch: async () => ({ ok: false, json: async () => null }) });
  eq(typeof ctx.PDXBills.ensureIndex, "function", "PDXBills.ensureIndex is missing");
  eq(typeof ctx.PDXBills.listAll, "function", "PDXBills.listAll is missing");
  let idx = null;
  await ctx.PDXBills.ensureIndex().then((v) => { idx = v; });
  // onload fires before the script body would — we simulate the file arriving
  eq(scripts.length, 1, "ensureIndex did not inject a script when the lazy loader was absent");
  eq(scripts[0].src, "/bills-index.js", `ensureIndex injected ${scripts[0] && scripts[0].src} instead of /bills-index.js`);
  ok(Array.isArray(idx), "ensureIndex did not resolve to an array");
}

section("2 · listAll walks every page, and a failed live fetch falls back to the index");
{
  const index = [{ number: "H.R. 1", status: "enacted", congress: 119 }];
  const pages = {
    1: { items: [{ number: "H.R. 10", status: "pending" }], total: 3, totalPages: 3, hasMore: true, page: 1 },
    2: { items: [{ number: "S. 2", status: "enacted" }], total: 3, totalPages: 3, hasMore: true, page: 2 },
    3: { items: [{ number: "H.R. 3", status: "failed" }], total: 3, totalPages: 3, hasMore: false, page: 3 },
  };
  const seen = [];
  const { ctx } = bootBills({
    fetch: async (url) => {
      const u = String(url);
      seen.push(u);
      const m = /page=(\d+)/.exec(u);
      const p = m ? Number(m[1]) : 1;
      return { ok: true, json: async () => pages[p] };
    }
  });
  ctx.PDX_BILLS_INDEX = index;
  const all = await ctx.PDXBills.listAll({ sort: "recent" });
  eq(all.items.map((b) => b.number).join(","), "H.R. 10,S. 2,H.R. 3",
    "listAll did not concatenate every page in order");
  eq(all.items.length, 3, "listAll dropped a page");
  ok(seen.length >= 3, `listAll only fetched ${seen.length} page(s)`);

  const { ctx: ctx2 } = bootBills({
    fetch: async () => ({ ok: false, status: 429, json: async () => ({ error: "rate" }) })
  });
  ctx2.PDX_BILLS_INDEX = index;
  const fb = await ctx2.PDXBills.list({ pageSize: 100, sort: "recent" });
  eq((fb.items || []).map((b) => b.number).join(","), "H.R. 1",
    "a failed live list did not fall back to the inline index");
}

section("3 · the tab does not paint the empty-filter message while a load is out");
{
  const js = R("digital-library.js");
  has(js, "listAll", "loadBills no longer asks listAll for the full catalog");
  has(js, "ensureIndex()", "loadBills no longer waits on the inline index");
  has(js, "!_bills.length && _billsLoading",
    "applyBills no longer keeps the skeleton up while a load is out and the list is still empty");
  ok(!/if \(!bills\) \{ _bills = _bills \|\| \[\];/.test(js),
    "loadBills still publishes an empty array when PDXBills is missing, which paints the empty-filter message");
}

section("4 · All is exclusive, and Enacted does not carry a permanent checkmark");
{
  const js = R("digital-library.js");
  ok(!/jump\('enacted', '✅ Enacted'/.test(js), "the Enacted chip still has a permanent ✅, so it looks selected next to All");
  has(js, "jump('enacted', 'Enacted'", "the Enacted chip is no longer a plain Enacted label");
  has(js, "aria-pressed", "the phase chips are not exposed as pressed/unpressed");
  has(js, "jk === 'all'", "clicking All no longer has a handler");
  has(js, "_billFilters.phase = ''", "All does not clear the phase");
  has(js, "_billFilters.followed = false", "All does not clear Followed");
  const isAll = "var isAll = !_billFilters.phase && !_billFilters.followed;";
  has(js, isAll, "All is not computed as 'no phase and not followed'");
}

section("5 · cache bump");
{
  const sw = R("sw.js");
  const ver = /const CACHE_VERSION = 'v(\d+)'/.exec(sw);
  ok(sw.includes("// v653 -") && ver && Number(ver[1]) >= 653, "sw.js logs the v653 bump and is on v653 or later");
}

if (failures.length) {
  console.error(`\n✗ library legislation: ${failures.length} failure(s), ${passed} passed`);
  for (const f of failures.slice(0, 40)) console.error("   · " + f);
  process.exit(1);
}
console.log(`\n✓ library legislation: default view has a fallback index, full-catalog counts, exclusive All, and no fake Enacted check — ${passed} checks passed`);
