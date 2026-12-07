/* ═══════════════════════════════════════════════════════════════════════════
   test-align-page.mjs — the Alignment hub at /align, and what moved for it
   ────────────────────────────────────────────────────────────────────────────
   Pins:
     1. /align is a real document: routed, flagged, loads the engine, My Stances,
        the shared board and its own files; in the sitemap.
     2. Stances round-trip: the page writes My Stances (pdx_my_stances_v1) with
        the real my-stances.js, and a tap on the lit button clears it.
     3. Strongest / explore chips keep the fixed family order whatever the
        reader holds.
     4. "Stances to set next" is neutral: it reads keys and coverage only, so
        flipping every side changes nothing.
     5. Closest and least aligned: one score, a coverage floor, never the same
        person on both lists; neutral label, no party words.
     6. Old addresses: #alignment-panel lands on /align (index.html head,
        tracker.html head, pdx-tools.js), and a ?team= slate lands on /ballot
        (netlify.toml, tracker.html head, index.html head), which carries the
        import banner.
   ═══════════════════════════════════════════════════════════════════════════ */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const ALIGN = R("align.html");
const TRACKER = R("tracker.html");
const INDEX = R("index.html");
const BALLOT = R("ballot.html");
const TOML = R("netlify.toml");
const PAGE_JS = R("align-page.js");
const BOARD_JS = R("align-board.js");

function makeDoc() {
  const nodes = [];
  function node(tag) {
    const n = {
      tagName: String(tag || "div").toUpperCase(),
      id: "", className: "", textContent: "", value: "", hidden: false,
      _html: "",
      children: [], parentNode: null, attrs: {},
      style: { setProperty() {}, removeProperty() {} },
      setAttribute(k, v) { this.attrs[k] = String(v); if (k === "id") this.id = String(v); },
      getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
      removeAttribute(k) { delete this.attrs[k]; },
      addEventListener() {}, removeEventListener() {},
      appendChild(c) { c.parentNode = this; this.children.push(c); return c; },
      insertBefore(c) { c.parentNode = this; this.children.push(c); return c; },
      removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c; },
      querySelector() { return null; }, querySelectorAll() { return []; },
      closest() { return null; }, focus() {}, click() {}, remove() {},
      scrollIntoView() {}, insertAdjacentHTML() {},
      classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    };
    // INNERHTML HAS TO MAKE THE IDS FINDABLE. stance-studio.js prints a beat as
    // a STRING declaring <input id="mst-q"> and <div id="mst-hits">, then its
    // typing path looks #mst-hits up by id and repaints only that — which is
    // the whole reason a store event from another tab cannot eat a half-typed
    // word. A flat string property satisfies every markup probe here and
    // quietly makes that path untestable. So a write registers a stub node for
    // every id it declares: no parser, no tree, just the lookup the module
    // needs.
    Object.defineProperty(n, "innerHTML", {
      get() { return this._html; },
      set(v) {
        this._html = String(v == null ? "" : v);
        const re = /\sid="([^"]+)"/g;
        let m;
        while ((m = re.exec(this._html))) {
          if (!nodes.some((x) => x.id === m[1])) {
            const stub = node("div");
            stub.id = m[1];
            stub.parentNode = this;
          }
        }
      },
      enumerable: true, configurable: true,
    });
    nodes.push(n);
    return n;
  }
  const body = node("body");
  const doc = {
    readyState: "complete", cookie: "", body, activeElement: null,
    head: node("head"), documentElement: node("html"),
    createElement: (t) => node(t),
    getElementById: (id) => nodes.find((n) => n.id === id) || null,
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
  };
  doc.__node = node;
  doc.__nodes = nodes;
  return doc;
}

function boot() {
  const win = {
    console, JSON, Math, Date, String, Number, Boolean, Array, Object, RegExp,
    Error, Promise, Set, Map, URLSearchParams, isFinite,
    encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isNaN,
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    requestAnimationFrame(f) { try { f(); } catch (e) {} return 0; },
  };
  win.window = win; win.self = win;
  win.document = makeDoc();
  win.location = { href: "https://politidex.fyi/align", pathname: "/align", search: "", hash: "", origin: "https://politidex.fyi", replace() {}, assign() {} };
  win.history = { pushState() {}, replaceState() {} };
  const store = {};
  win.localStorage = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
    setItem(k, v) { store[k] = String(v); }, removeItem(k) { delete store[k]; },
    key: (i) => Object.keys(store)[i] || null, get length() { return Object.keys(store).length; },
  };
  win.sessionStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  win.addEventListener = () => {}; win.removeEventListener = () => {}; win.dispatchEvent = () => true;
  win.CustomEvent = function (t, d) { return { type: t, detail: (d && d.detail) || null }; };
  win.__store = store;
  const ctx = vm.createContext(win);
  for (const f of ["issue-map.js", "issue-scope.js", "issue-colors.js", "stance-sides.js", "my-stances.js", "align-page.js", "align-board.js"]) {
    vm.runInContext(R(f), ctx, { filename: f });
  }
  return win;
}

// ── 1 · the document ─────────────────────────────────────────────────────────
ok(/from = "\/align"\s*\n\s*to = "\/align.html"\s*\n\s*status = 200/.test(TOML), "netlify.toml does not rewrite /align to align.html");
ok(/from = "\/align\/"\s*\n\s*to = "\/align.html"/.test(TOML), "netlify.toml does not rewrite /align/");
ok(ALIGN.includes("window.__PDX_ALIGN_DOC = true"), "align.html does not declare its flag");
ok(!ALIGN.includes("__PDX_TRACKER_DOC = true"), "align.html still claims to be the tracker");
ok(ALIGN.includes('<link rel="canonical" href="https://politidex.fyi/align" />'), "align.html canonical is not /align");
for (const s of ["/alignment-tool.js", "/my-stances.js", "/issue-colors.js", "/align-board.js", "/align-page.js", "/align-board.css", "/align-page.css"]) {
  ok(ALIGN.includes(`src="${s}"`) || ALIGN.includes(`href="${s}"`), `align.html does not load ${s}`);
}
const order = ["ap-glance", "ap-reco", "ap-closest", "ap-opposites", "ap-signals", "ap-selector"].map((id) => ALIGN.indexOf(`id="${id}"`));
ok(order.every((i) => i > 0), "align.html is missing a hub section");
ok(order.every((i, n) => n === 0 || i > order[n - 1]), "hub sections are out of order");
for (const h of ['href="/my-stances"', 'href="/ballot"', 'href="/tracker"']) ok(ALIGN.includes(h), `align.html has no ${h} link out`);
ok(R("sitemap.xml").includes("<loc>https://politidex.fyi/align</loc>"), "sitemap.xml does not list /align");
ok(R("scripts/gen-sitemap.mjs").includes('"/align",'), "gen-sitemap.mjs does not list /align");
ok(R("alignment-tool.js").includes("new CustomEvent('pdx-align-refresh')"), "the engine does not announce its refresh");
ok(PAGE_JS.includes("'pdx-align-refresh'") && BOARD_JS.includes("'pdx-align-refresh'"), "the hub or board does not listen for the engine refresh");

// ── 2 · stances round-trip through My Stances ────────────────────────────────
{
  const win = boot();
  const P = win.PDXAlignPage, S = win.PDXStances;
  ok(!!P && !!S, "PDXAlignPage or PDXStances did not load");
  const fams = P.families();
  ok(fams.length >= 10, `families() returned ${fams.length}`);
  const k = fams[0].keys[0];
  P.setPos(k, "oppose");
  eq(S.get(k) && S.get(k).position, "oppose", "setPos did not write My Stances");
  const blob = JSON.parse(win.__store.pdx_my_stances_v1 || "{}");
  eq(blob.items && blob.items[k] && blob.items[k].position, "oppose", "pdx_my_stances_v1 does not hold the stance");
  P.setPri(k, "high");
  eq(S.get(k).priority, "high", "setPri did not set the priority");
  P.setPos(k, "support");
  eq([S.get(k).position, S.get(k).priority], ["support", "high"], "changing sides lost the priority");
  P.setPos(k, "support");
  ok(!S.get(k), "tapping the lit button again did not clear the stance");
  // and the other direction: a stance set elsewhere is what the page reads
  S.set(fams[2].keys[0], "mixed", "low");
  const t = P.tally(S.all());
  eq([t.n, t.mixed], [1, 1], "the page does not read a stance set through My Stances");
}

// ── 3 · fixed chip order ─────────────────────────────────────────────────────
{
  const fams = [{ key: "a", label: "A", keys: ["a1", "a2"] }, { key: "b", label: "B", keys: ["b1"] }, { key: "c", label: "C", keys: ["c1", "c2"] }, { key: "d", label: "D", keys: ["d1"] }];
  const P = boot().PDXAlignPage;
  const r1 = P.familyAreas(fams, ["c1", "c2", "a1"]);
  eq(r1.strongest.map((x) => x.key), ["a", "c"], "strongest areas are not in family order");
  eq(r1.strongest.map((x) => x.n), [1, 2], "strongest counts are wrong");
  eq(r1.explore.map((x) => x.key), ["b", "d"], "areas to explore are not in family order");
  const r2 = P.familyAreas(fams, ["a1", "c1", "c2"].reverse());
  eq(r2, r1, "the order of the reader's stances moved the chips");
  const real = P.families();
  const r3 = P.familyAreas(real, real.slice().reverse().map((f) => f.keys[0]));
  eq(r3.strongest.map((x) => x.key), real.map((f) => f.key).filter((k) => r3.strongest.some((s) => s.key === k)), "real families do not keep their order");
}

// ── 4 · neutral recommendations ──────────────────────────────────────────────
{
  const P = boot().PDXAlignPage;
  const fams = [{ key: "a", keys: ["a1", "a2"] }, { key: "b", keys: ["b1", "b2"] }, { key: "c", keys: ["c1"] }];
  const cov = { a1: 5, a2: 9, b1: 7, b2: 7, c1: 0 };
  const r = P.recommend(fams, ["a2"], cov, 4);
  eq(r.map((x) => x.k), ["b1", "a1"], "recommend did not take the most-covered unset topic per family (ties by key)");
  ok(!r.some((x) => x.k === "c1"), "a topic nobody is on record for was recommended");
  ok(!/position|support|oppose|party/.test(P.recommend.toString().replace(/\/\/.*$/gm, "")), "recommend reads a side or a party");
}

// ── 5 · closest and least aligned ────────────────────────────────────────────
{
  const P = boot().PDXAlignPage;
  const good = { covered: 3, total: 4, pending: false };
  ok(P.enoughCoverage(good), "3 of 4 should be enough coverage");
  ok(!P.enoughCoverage({ covered: 1, total: 4, pending: false }), "1 of 4 should not be enough coverage");
  ok(!P.enoughCoverage({ covered: 4, total: 4, pending: true }), "a record still loading should not be listed");
  ok(!P.enoughCoverage({ covered: 1, total: 3, pending: false }), "1 of 3 should not be enough coverage");
  ok(!P.enoughCoverage({ covered: 0, total: 0 }), "no issues should not be listed");
  const E = (pid, s, cov) => ({ pid, s, cov: cov || good });
  const entries = [E("p1", 90), E("p2", 80), E("p3", 70), E("p4", 40), E("p5", 20), E("p6", 10), E("thin", 0, { covered: 1, total: 4 }), E("nos", null)];
  const r = P.rankLists(entries, 3);
  eq(r.closest.map((x) => x.pid), ["p1", "p2", "p3"], "closest is not the top three by score");
  eq(r.opposites.map((x) => x.pid), ["p6", "p5", "p4"], "least aligned is not the bottom three by score");
  ok(!r.opposites.some((x) => x.pid === "thin"), "a thin record made the least-aligned list");
  eq(r.eligible, 6, "eligible count is wrong");
  const small = P.rankLists([E("x", 50), E("y", 40)], 3);
  ok(!small.opposites.some((o) => small.closest.some((c) => c.pid === o.pid)), "one person is on both lists");
  ok(ALIGN.includes("Least aligned with you"), "the second list is not labeled neutrally");
  const visible = (ALIGN.slice(ALIGN.indexOf('<main id="align-page"'), ALIGN.indexOf("</main>", ALIGN.indexOf('<main id="align-page"'))) + PAGE_JS).replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
  ok(!/\b(Democrat|Republican|Independent|GOP|bipartisan|polar opposite)\b/i.test(visible), "the hub prints a party word or a loaded label");
  ok(/function party\(\)\s*\{\s*return \{\s*l:\s*''/.test(BOARD_JS.replace(/\n/g, " ")) || BOARD_JS.includes("{l:'',"), "the board prints party labels again");
}

// ── 6 · old addresses ───────────────────────────────────────────────────────
function runHead(html, marker, loc) {
  const at = html.indexOf(marker);
  const s = html.lastIndexOf("<script>", at) + 8, e = html.indexOf("</script>", at);
  const code = html.slice(s, e);
  const calls = [];
  const win = { location: Object.assign({ search: "", hash: "", pathname: "/", replace(u) { calls.push(u); }, assign(u) { calls.push(u); } }, loc), addEventListener() {}, console };
  win.window = win;
  try { vm.runInContext(code, vm.createContext(win)); } catch (e) { calls.push("THREW " + e.message); }
  return calls;
}
{
  eq(runHead(TRACKER, "var ALIGN = {", { search: "?team=abc123", pathname: "/tracker" }), ["/ballot?team=abc123"], "tracker.html does not forward ?team= to /ballot");
  eq(runHead(TRACKER, "var ALIGN = {", { hash: "#alignment-panel", pathname: "/tracker" }), ["/align"], "tracker.html does not forward #alignment-panel to /align");
  eq(runHead(TRACKER, "var ALIGN = {", { hash: "#myteam-browse-panel", pathname: "/tracker" }), [], "tracker.html moved a fragment it still owns");
  eq(runHead(TRACKER, "var ALIGN = {", { pathname: "/tracker" }), [], "tracker.html moved a plain visit");
  const ix = runHead(INDEX, "function forwardTeam()", { search: "?team=zz9", pathname: "/" });
  eq(ix, ["/ballot?team=zz9"], "index.html does not forward /?team= to /ballot");
  const ixh = runHead(INDEX, "function forwardTeam()", { hash: "#alignment-panel", pathname: "/" });
  ok(ixh.length === 1 && /^\/align(#|$)/.test(ixh[0]), `index.html does not forward #alignment-panel to /align (got ${JSON.stringify(ixh)})`);
  ok(/'alignment-panel': '\/align'/.test(R("pdx-tools.js")), "pdx-tools.js does not map alignment-panel to /align");
  ok(/'myteam-import-banner': '\/ballot'/.test(R("pdx-tools.js")), "pdx-tools.js does not map the import banner to /ballot");
  // netlify: the ?team= rule wins before the /tracker rewrite
  const q = TOML.indexOf('to = "/ballot?team=:team"'), rw = TOML.indexOf('to = "/tracker.html"');
  ok(q > 0 && rw > q, "netlify.toml's /tracker?team= forward is missing or after the rewrite");
  ok(/from = "\/tracker"\s*\n\s*to = "\/ballot\?team=:team"\s*\n\s*status = 30[12]\s*\n\s*force = true\s*\n\s*query = \{team = ":team"\}/.test(TOML), "the /tracker?team= rule is not a forced, query-matched redirect");
  // the ballot carries the banner ballot-breakdown.js fills
  for (const id of ["myteam-import-banner", "myteam-import-title", "myteam-import-sub", "myteam-import-load", "myteam-import-merge"]) {
    ok(BALLOT.includes(`'${id}'`) || BALLOT.includes(`id="${id}"`), `ballot.html has no #${id}`);
  }
  ok(BALLOT.includes("/ballot-breakdown.js"), "ballot.html does not load the importer");
  ok(R("share-links.js").includes("origin() + '/ballot?team='"), "share links still point at /tracker");
  ok(R("ballot-breakdown.js").includes("location.origin + '/ballot?team='"), "the fallback share link still points at /tracker");
  // nav
  ok((INDEX.match(/href="\/align"[^>]*>[\s\S]{0,200}?Alignment Tool/g) || []).length >= 2, "the homepage nav does not send Alignment Tool to /align (desktop and mobile)");
  ok(!INDEX.includes("/tracker#alignment-panel"), "index.html still links /tracker#alignment-panel");
}


// ── 7 · office titles drop a trailing party-state tag, display only ────────
{
  const win = boot();
  const P = win.PDXAlignPage, B = win.PDXAlignBoard;
  ok(!!P && typeof P.cleanOffice === "function", "PDXAlignPage.cleanOffice is missing");
  ok(!!B && typeof B.cleanOffice === "function", "PDXAlignBoard.cleanOffice is missing");
  const cases = [
    ["U.S. House Minority Leader (D-NY)", "U.S. House Minority Leader"],
    ["U.S. Senator (R-TX)", "U.S. Senator"],
    ["U.S. Senator (I)", "U.S. Senator"],
    ["Governor (D)", "Governor"],
    ["U.S. Senator — Ohio (Appointed 2025)", "U.S. Senator — Ohio (Appointed 2025)"],
    ["Representative (FL)", "Representative (FL)"],
    ["Governor (Utah)", "Governor (Utah)"],
    ["President", "President"],
    ["Mayor (D)  ", "Mayor"],
    ["Leader (D-NY) of the House", "Leader (D-NY) of the House"],
    ["", ""],
    [null, ""],
  ];
  for (const [inS, want] of cases) {
    eq(P.cleanOffice(inS), want, `align-page cleanOffice(${JSON.stringify(inS)})`);
    eq(B.cleanOffice(inS), want, `align-board cleanOffice(${JSON.stringify(inS)})`);
  }
  // The paint paths actually call it (not a dead export).
  ok(PAGE_JS.includes("esc(cleanOffice(d.office))"), "the hub person row does not clean the office title");
  ok((BOARD_JS.match(/office=cleanOffice\(d\.office\)/g) || []).length >= 2, "the board rows do not clean the office title");
}


// ── 8 · the Alignment purple accent, and stance button colours ──────────────
{
  const toolCss = R("alignment-tool.css");
  const pageCss = R("align-page.css");
  const defs = toolCss.match(/--pdx-align:\s*#[0-9a-fA-F]+/g) || [];
  eq(defs.length, 1, "the Alignment accent is not defined exactly once in alignment-tool.css");
  ok(toolCss.includes(":root") && toolCss.includes("--pdx-align:"), "alignment-tool.css does not declare --pdx-align on :root");
  ok(!pageCss.includes("--pdx-align:"), "align-page.css redeclares --pdx-align instead of using the one token");
  for (const [sel, why] of [
    [".ap-eyebrow", "the /align eyebrow"],
    [".ap-card", "the /align cards"],
    [".ap-h2", "the /align section headers"],
    [".ap-btn-primary", "the primary buttons"],
    [".ap-mode .align-mode-seg.is-on", "the match-on toggle"],
    [".ap-link-align", "the Manage in My Stances chip"],
  ]) {
    ok(pageCss.includes(sel) && (pageCss.includes("var(--pdx-align") || sel.includes("ap-link-align") && pageCss.includes("var(--pdx-align")),
      `${why} does not use the --pdx-align accent`);
  }
  ok(ALIGN.includes('class="ap-link ap-link-align"') && ALIGN.includes("/my-stances"),
    "Manage in My Stances is not marked as an Alignment entry chip");
  const ix = R("index.html");
  ok((ix.match(/pdx-align-entry/g) || []).length >= 3, "homepage Alignment entry points are not marked pdx-align-entry");
  ok(/href="\/align"[^>]*pdx-align-entry|pdx-align-entry[^>]*href="\/align"/.test(ix),
    "the homepage Alignment Tool link is not a pdx-align-entry");
  // Stance buttons: unselected sides use the same colours as the glance bar.
  ok(pageCss.includes(".ap-meter-s{background:#4fd6b3;}") || pageCss.includes(".ap-meter-s{background:#4fd6b3}"),
    "the glance bar's support colour is not the expected teal");
  for (const [cls, col] of [[".ap-pos-support", "#4fd6b3"], [".ap-pos-oppose", "#ff9d84"], [".ap-pos-mixed", "#f3cb5c"]]) {
    ok(pageCss.includes(cls + "{") && pageCss.includes(col), `${cls} is not coloured ${col} when unselected`);
    ok(pageCss.includes(cls + ".is-on") && pageCss.includes(col), `${cls} selected state is missing or off-palette`);
  }
  // Topic chips still carry their own family colour, not the accent.
  ok(pageCss.includes("var(--ap-c") && pageCss.includes(".ap-fchip"),
    "topic chips no longer use the family colour token");
}

if (failures.length) {
  console.error(`\n✗ align page: ${failures.length} failure(s), ${passed} passed`);
  for (const f of failures) console.error("   · " + f);
  process.exit(1);
}
console.log(`\n✓ align page: ${passed} checks passed`);
