#!/usr/bin/env node
/**
 * Compass compare + topic-filtered stance jumps (paired follow-up to the politician tab deep-links, PR #1889).
 * 1. Head-to-head phrasings resolve to /tracker?compare=<pid1>,<pid2>.
 * 2. "<politician> + <issue>" phrasings resolve to /p/<slug>?topic=<issueKey>#stances
 *    (sanders + "abortion" -> pro_choice, which is the abortion row on his file).
 * 3. Multi-match names clarify without navigating and keep the second person / topic.
 * 4. Model-suggested compare/topic routes are verified against the roster and canonical issue keys.
 * 5. Overlay route safety accepts the new routes and refuses unsafe ones.
 * 6. Non-regression: plain jumps, tab deep-links, site requests.
 * 7. Browser: /tracker?compare=lee,sanders opens #compare-overlay; /p/sanders?topic=healthcare#stances
 *    expands the branch and scrolls to the healthcare row; same-page Compass navigation.
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import http from "node:http";
import { createRequire } from "node:module";

const ROOT = path.resolve(import.meta.dirname, "..");
const require = createRequire(import.meta.url);
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
let passed = 0, failed = 0;
function check(label, ok, detail = "") {
  if (ok) { passed++; console.log("  ✓ " + label); }
  else { failed++; console.error("  ✗ " + label + (detail ? " — " + detail : "")); }
}

const resolver = await import(path.join(ROOT, "netlify/lib/compass-entity-resolver.mjs"));
const site = await import(path.join(ROOT, "netlify/lib/compass-site-map.mjs"));
const core = await import(path.join(ROOT, "netlify/lib/stance-guide-agent-core.mjs"));

let modelCalls = 0;
let modelNav = null;
const deps = {
  issueKeys: ["healthcare"],
  callThinkingModel: async () => {
    modelCalls++;
    return JSON.stringify({ reply: "Here is a balanced answer.", stage_directions: modelNav ? { navigate: { route: modelNav, label: "x" } } : undefined });
  },
};
async function ask(q) {
  modelNav = null;
  const before = modelCalls;
  const r = await core.handleAgentRequest({ message: q }, deps);
  return { r, ai: modelCalls > before, route: r?.stage_directions?.navigate?.route || null, reply: r?.reply || "" };
}
const nav = (r) => r?.stage_directions?.navigate?.route || null;
const ejOf = (a) => a.r?.entity_jump || null;

// ── 1. Compare ─────────────────────────────────────────────────────────────
console.log("Head-to-head compare jumps");
for (const [q, want] of [
  ["Compare Bernie Sanders and Rand Paul", "/tracker?compare=sanders,rand_paul"],
  ["compare bernie sanders with rand paul", "/tracker?compare=sanders,rand_paul"],
  ["Bernie Sanders vs Rand Paul", "/tracker?compare=sanders,rand_paul"],
  ["Bernie Sanders versus Rand Paul", "/tracker?compare=sanders,rand_paul"],
  ["Put Ted Cruz and AOC side by side", "/tracker?compare=cruz,aoc"],
  ["head to head: Bernie Sanders and Ted Cruz", "/tracker?compare=sanders,cruz"],
  ["Compass, compare Ted Cruz and Bernie Sanders", "/tracker?compare=cruz,sanders"],
  ["Can you compare Senator Bernie Sanders and Senator Ted Cruz?", "/tracker?compare=sanders,cruz"],
  ["Compare Senator Mike Lee and Bernie Sanders", "/tracker?compare=lee,sanders"],
  ["side by side comparison of Rand Paul and Ted Cruz", "/tracker?compare=rand_paul,cruz"],
]) {
  const a = await ask(q);
  check(JSON.stringify(q) + " -> " + want, a.route === want && !a.ai && ejOf(a)?.kind === "compare", JSON.stringify({ route: a.route, ai: a.ai, ej: ejOf(a), reply: a.reply }));
}
{
  const a = await ask("Compare Mike Lee and Bernie Sanders");
  const ej = ejOf(a);
  const m = ej?.matches || [];
  check("'Compare Mike Lee and Bernie Sanders' asks which Mike Lee and keeps Bernie Sanders in every choice",
    !a.route && !a.ai && ej?.status === "ambiguous" && ej?.kind === "compare" &&
    m.includes("/tracker?compare=lee,sanders") && m.includes("/tracker?compare=mike_lee_hi,sanders") && m.every((x) => x.includes("sanders")),
    JSON.stringify({ route: a.route, ej, reply: a.reply }));
}
{
  const a = await ask("Compare Bernie Sanders and John Fakename");
  check("compare with an unknown person does not navigate", !a.route && ejOf(a)?.status === "not_found" && ejOf(a)?.kind === "compare", JSON.stringify({ route: a.route, ej: ejOf(a) }));
}
for (const q of ["compare two reps", "Let me compare two reps", "Compare the bills"]) {
  const t = resolver.resolveCompassEntityNavigation(q);
  check(JSON.stringify(q) + " is not treated as a head-to-head jump", !t || t.entity_jump?.kind !== "compare", JSON.stringify(t?.entity_jump));
}

// ── 2. Topic-filtered stances ──────────────────────────────────────────────

// Direct answers (Colt, Dec 31 2026): a stance question is answered in chat with
// the documented stance, the Word vs Action score (actual percentage plus its
// five-tier label, or "not yet tested") and a profile link, instead of jumping.
const TIER_RE = /\d+% \((?:Backed up|Mostly backs it up|Mixed record|Mostly contradicts|Says one thing, does another)\)|not yet tested/;
function directAnswerProblem(a, linkRe) {
  const reply = String(a.reply || "");
  if (!a.route || !/^\/p\/[a-z0-9_]+$/.test(a.route)) return "expected guided /p/<pid> route (no ?topic=), got " + a.route;
  if (!a.r?.stage_directions?.guided_answer?.steps?.length) return "missing guided_answer steps";
  if (a.ai) return "fell through to the model";
  if (a.r?.direct_answer !== true) return "not a direct answer";
  if (/^Opening /.test(reply)) return "reply is an opening line";
  if (!/Word vs Action/.test(reply) || !TIER_RE.test(reply)) return "no Word vs Action score";
  const links = [...reply.matchAll(/\]\((\/p\/[^)\s]+)\)/g)].map((m) => m[1]);
  if (!links.length) return "no profile link";
  if (linkRe && !links.some((l) => linkRe.test(l))) return "profile link mismatch: " + links.join(", ");
  return "";
}

console.log("Topic-filtered stance questions are answered in chat");
for (const [q, link] of [
  ["Where does Bernie Sanders stand on healthcare?", /^\/p\/sanders\?topic=healthcare#stances$/],
  ["where does bernie sanders stand on health care", /^\/p\/sanders\?topic=/],
  ["What is Bernie Sanders' position on healthcare?", /^\/p\/sanders\?topic=healthcare#stances$/],
  ["Bernie Sanders stance on healthcare", /^\/p\/sanders\?topic=healthcare#stances$/],
  ["Where does Bernie Sanders stand on abortion?", /^\/p\/sanders\?topic=/],
  ["Where does Ted Cruz stand on abortion?", /^\/p\/cruz\?topic=/],
]) {
  const a = await ask(q);
  const problem = directAnswerProblem(a, link);
  check(JSON.stringify(q) + " is answered in chat with the stance, the score and a profile link", !problem, problem + " " + JSON.stringify({ route: a.route, ai: a.ai, reply: a.reply }));
}
console.log("Topic-filtered stance jumps (commands and bare lookups still navigate)");
for (const [q, want] of [
  ["Show me Bernie Sanders' stance on healthcare", "/p/sanders?topic=healthcare#stances"],
  ["Ted Cruz on gun rights", "/p/cruz?topic=gun_rights#stances"],
  ["Show me Senator Mike Lee's stance on border security", "/p/lee?topic=border_security#stances"],
  ["Take me to Bernie Sanders on abortion", "/p/sanders?topic=pro_choice#stances"],
]) {
  const a = await ask(q);
  check(JSON.stringify(q) + " -> " + want, a.route === want && !a.ai && ejOf(a)?.kind === "person_topic", JSON.stringify({ route: a.route, ai: a.ai, ej: ejOf(a), reply: a.reply }));
}
{
  const t = resolver.resolveCompassTopic("abortion", "sanders");
  check('topic "abortion" for sanders -> pro_choice', t.status === "one" && t.key === "pro_choice", JSON.stringify(t));
  check('topic "abortion" candidates include pro_choice', (t.candidates || []).includes("pro_choice"), JSON.stringify(t));
  const c = resolver.resolveCompassTopic("abortion", "cruz");
  check('topic "abortion" for cruz -> pro_life', c.status === "one" && c.key === "pro_life", JSON.stringify(c));
  const n = resolver.resolveCompassTopic("abortion");
  check('topic "abortion" with no person keeps pro_life', n.status === "one" && n.key === "pro_life", JSON.stringify(n));
  check('topic "healthcare" -> healthcare', resolver.resolveCompassTopic("healthcare").key === "healthcare");
  check('unknown topic -> none', resolver.resolveCompassTopic("a topic nobody tracks").status === "none");
}
{
  const a = await ask("Show me Mike Lee's stance on border security");
  const ej = ejOf(a);
  const m = ej?.matches || [];
  check("'Show me Mike Lee's stance on border security' asks which Mike Lee and keeps the topic",
    !a.route && !a.ai && ej?.status === "ambiguous" && ej?.kind === "person_topic" &&
    m.length >= 2 && m.every((x) => /topic=border_security#stances$/.test(x)) && m.some((x) => x.startsWith("/p/lee?")) && m.some((x) => x.startsWith("/p/mike_lee_hi?")),
    JSON.stringify({ route: a.route, ej, reply: a.reply }));
}
{
  const a = await ask("Where does Bernie Sanders stand on a topic nobody tracks?");
  check("unknown topic stays with the AI backend", a.ai && !ejOf(a), JSON.stringify({ ai: a.ai, route: a.route, ej: ejOf(a) }));
}

// ── 3. Model-suggested routes ──────────────────────────────────────────────
console.log("Model-suggested compare/topic route validation");
async function modelRoute(route) {
  modelNav = route;
  const r = await core.handleAgentRequest({ message: "hello there" }, deps);
  modelNav = null;
  return nav(r);
}
for (const [route, want] of [
  ["/tracker?compare=lee,sanders", "/tracker?compare=lee,sanders"],
  ["/tracker?compare=sanders,rand_paul", "/tracker?compare=sanders,rand_paul"],
  ["/tracker?compare=mike_lee,sanders", "/tracker?compare=lee,sanders"],
  ["/tracker?compare=lee,nobody_here", null],
  ["/tracker?compare=lee", null],
  ["/tracker?compare=lee,lee", null],
  ["/p/sanders?topic=healthcare#stances", "/p/sanders?topic=healthcare#stances"],
  ["/p/sanders?topic=pro_choice#stances", "/p/sanders?topic=pro_choice#stances"],
  ["/p/sanders?topic=healthcare", "/p/sanders?topic=healthcare#stances"],
  ["/p/sanders?topic=not_an_issue#stances", null],
  ["/p/nobody_here?topic=healthcare#stances", null],
  ["/p/sanders?topic=healthcare#money", null],
  ["/p/lee#voting-record", "/p/lee#voting-record"],
  ["/p/sanders", "/p/sanders"],
]) {
  const got = await modelRoute(route);
  check("model route " + JSON.stringify(route) + " -> " + JSON.stringify(want), got === want, JSON.stringify(got));
}
check("backend site map refuses //evil compare", !site.resolveCompassSiteRoute("//evil.com/tracker?compare=lee,sanders"), String(site.resolveCompassSiteRoute("//evil.com/tracker?compare=lee,sanders")));

// ── 4. Non-regression ──────────────────────────────────────────────────────
console.log("Non-regression");
for (const [q, want] of [
  ["Take me to Bernie Sanders", "/p/sanders"],
  ["Show me Ro Khanna", "/p/khanna"],
  ["Go to H.R. 8035", "/b/118/H.R.%208035"],
  ["Open Bernie Sanders' stances", "/p/sanders#stances"],
  ["Show me Senator Mike Lee's voting record", "/p/lee#voting-record"],
  ["Take me to Rand Paul's Word vs Action", "/p/rand_paul#word-vs-action"],
]) {
  const a = await ask(q);
  check("existing jump " + JSON.stringify(q) + " -> " + want, a.route === want && !a.ai, JSON.stringify({ route: a.route, ai: a.ai }));
}
{
  const q = "where does Bernie Sanders stand";
  const a = await ask(q);
  const problem = directAnswerProblem(a, /^\/p\/sanders/);
  check(JSON.stringify(q) + " is answered in chat with his record, the score and a profile link", !problem, problem + " " + JSON.stringify({ route: a.route, ai: a.ai, reply: a.reply }));
}
for (const q of ["How did Senator Mike Lee vote on H.R. 8035?", "What did Ro Khanna vote on H.R. 8035?", "Tell me about the Laken Riley Act"]) {
  const a = await ask(q);
  check(JSON.stringify(q) + " stays with the AI backend", a.ai && !ejOf(a), JSON.stringify({ ai: a.ai, route: a.route, ej: ejOf(a) }));
}
for (const q of ["show me the bills page", "Take me to where I can set my stances", "open the evidence locker"]) {
  const t = resolver.resolveCompassEntityNavigation(q);
  check("site request " + JSON.stringify(q) + " is not a compare/topic jump", !t || !["compare", "person_topic"].includes(t.entity_jump?.kind), JSON.stringify(t?.entity_jump));
}

// ── 5. Overlay (vm) route safety ───────────────────────────────────────────
console.log("Overlay route safety (vm)");
{
  const js = read("compass-overlay.js");
  const stubDoc = { readyState: "loading", documentElement: { classList: { toggle() {} }, setAttribute() {}, removeAttribute() {} }, addEventListener() {}, getElementById() { return null; }, querySelector() { return null; } };
  const win = { document: stubDoc, location: { pathname: "/about", search: "", hash: "", href: "https://politidex.fyi/about", origin: "https://politidex.fyi" }, addEventListener() {}, CustomEvent: class {}, URL };
  vm.createContext(win);
  vm.runInContext(js, win);
  const O = win.PDXCompassOverlay;
  for (const route of ["/tracker?compare=lee,sanders", "/tracker?compare=sanders,rand_paul", "/p/sanders?topic=healthcare#stances", "/p/lee?topic=border_security#stances"]) {
    check("overlay safe href keeps " + route, O.safeCompassNavHref(route) === route, JSON.stringify(O.safeCompassNavHref(route)));
    check("overlay site route keeps " + route, O.resolveCompassSiteRoute(route) === route, JSON.stringify(O.resolveCompassSiteRoute(route)));
    check("backend site map keeps " + route, site.resolveCompassSiteRoute(route) === route, String(site.resolveCompassSiteRoute(route)));
  }
  for (const bad of ["//evil.com/tracker?compare=lee,sanders", "https://evil.com/tracker?compare=lee,sanders", "javascript:alert(1)?compare=lee,sanders", "/p/sanders?topic=<script>#stances", "/tracker?compare=lee,sanders#<x>"]) {
    check("overlay refuses " + JSON.stringify(bad), O.safeCompassNavHref(bad) === "", JSON.stringify(O.safeCompassNavHref(bad)));
  }
  check("overlay has same-page deep-link handling", /compassSamePageDeepLink/.test(js) && /_cmpOpenFromUrl/.test(js) && /_pdxJumpToTopicFromUrl/.test(js));
}
check("compare-table.js reads ?compare=", /get\('compare'\)/.test(read("compare-table.js")) && /window\._cmpOpenFromUrl/.test(read("compare-table.js")));
check("person-file.js reads ?topic= and leaves ?issue= alone", /get\('topic'\)/.test(read("person-file.js")) && /var CARD_PARAM = 'issue';/.test(read("person-file.js")));
check("resolver does not bundle full db/share-stances.json", !/share-stances\.json/.test(read("netlify/lib/compass-entity-resolver.mjs")));

// ── 6. Browser ─────────────────────────────────────────────────────────────
let chromium = null;
for (const p of ["playwright-core", "/tmp/pw/node_modules/playwright-core", "playwright"]) {
  try { chromium = require(p).chromium; break; } catch {}
}
const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => fs.existsSync(p));
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".woff2": "font/woff2", ".mp3": "audio/mpeg" };
const srv = await new Promise((resolve) => {
  const s = http.createServer((rq, rs) => {
    let p = decodeURIComponent((rq.url || "/").split("?")[0]);
    if (p === "/") p = "/index.html";
    let f = path.join(ROOT, p);
    if (p.startsWith("/b/")) f = path.join(ROOT, "bill.html");
    else if (p.startsWith("/p/")) f = path.join(ROOT, "person.html");
    else if (!fs.existsSync(f) && fs.existsSync(f + ".html")) f = f + ".html";
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rs.writeHead(404); rs.end("nope"); return; }
    rs.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" });
    fs.createReadStream(f).pipe(rs);
  });
  s.listen(0, "127.0.0.1", () => resolve(s));
});
const base = "http://127.0.0.1:" + srv.address().port;

async function compareState(p) {
  return p.evaluate(() => {
    const ov = document.getElementById("compare-overlay");
    const cs = ov ? getComputedStyle(ov) : null;
    return {
      exists: !!ov,
      open: !!ov && ov.classList.contains("cmp-open") && cs.display !== "none",
      display: cs ? cs.display : null,
      selected: Array.from(window._cmpSelected || []),
      search: location.search,
      text: ov ? (ov.innerText || "").slice(0, 400) : "",
    };
  });
}
async function topicState(p, key) {
  return p.evaluate((key) => {
    const rows = Array.from(document.querySelectorAll('[data-pdxtree-issue="' + key + '"]'));
    const row = rows.find((r) => !r.closest("[data-pdxtree-flat]")) || rows[0] || null;
    const branch = row ? row.closest("[data-pdxtree-branch]") : null;
    const panel = branch ? branch.querySelector(".pdxtree-panel") : null;
    const rect = row ? row.getBoundingClientRect() : null;
    return {
      pid: window._pdxCurrentProfileId || "",
      rows: rows.length,
      branch: branch ? branch.getAttribute("data-pdxtree-branch") : null,
      branchOpen: branch ? branch.getAttribute("data-pdxtree-open") : null,
      panelHidden: panel ? panel.hasAttribute("hidden") : null,
      visible: !!rect && rect.height > 0 && !row.closest("[hidden]"),
      top: rect ? Math.round(rect.top) : null,
      vh: window.innerHeight,
      highlighted: !!row && row.getAttribute("data-pdx-topic-highlight") === "1",
      search: location.search,
      hash: location.hash,
    };
  }, key);
}

if (!chromium || !exe) {
  check("browser checks available (playwright-core + Chrome)", false);
} else {
  const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
  const newPage = async (u) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const p = await ctx.newPage();
    await p.route("**/.netlify/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
    if (u) await p.goto(base + u, { waitUntil: "load" });
    return { ctx, p };
  };
  try {
    console.log("Browser: compare deep-link opens #compare-overlay");
    {
      const { ctx, p } = await newPage("/tracker?compare=lee,sanders");
      await p.waitForTimeout(9000);
      const s = await compareState(p);
      check("/tracker?compare=lee,sanders selects lee and sanders", s.selected.includes("lee") && s.selected.includes("sanders"), JSON.stringify(s));
      check("/tracker?compare=lee,sanders opens #compare-overlay", s.open, JSON.stringify(s));
      check("#compare-overlay shows both names", /Lee/.test(s.text) && /Sanders/.test(s.text), JSON.stringify(s.text));
      await ctx.close();
    }
    {
      const { ctx, p } = await newPage("/tracker?compare=lee,nobody_here");
      await p.waitForTimeout(6000);
      const s = await compareState(p);
      check("/tracker?compare=lee,nobody_here (one valid id) does not open the overlay", !s.open, JSON.stringify(s));
      await ctx.close();
    }
    {
      const { ctx, p } = await newPage("/tracker");
      await p.waitForTimeout(5000);
      const s = await compareState(p);
      check("/tracker without ?compare leaves the overlay closed", !s.open, JSON.stringify(s));
      await ctx.close();
    }

    console.log("Browser: topic deep-link expands the branch and scrolls to the row");
    for (const [u, key] of [["/p/sanders?topic=healthcare#stances", "healthcare"], ["/p/sanders?topic=pro_choice#stances", "pro_choice"], ["/p/lee?topic=healthcare#stances", "healthcare"]]) {
      const { ctx, p } = await newPage(u);
      await p.waitForTimeout(11000);
      const s = await topicState(p, key);
      check(u + " finds the " + key + " row", !!s.pid && s.rows > 0, JSON.stringify(s));
      check(u + " expands the branch holding " + key, s.branchOpen === "1" && s.panelHidden === false && s.visible, JSON.stringify(s));
      check(u + " scrolls the " + key + " row into view", s.top !== null && s.top > -40 && s.top < s.vh - 20, JSON.stringify(s));
      await ctx.close();
    }
    {
      const { ctx, p } = await newPage("/p/sanders?issue=healthcare");
      await p.waitForTimeout(9000);
      const s = await p.evaluate(() => ({ search: location.search, pid: window._pdxCurrentProfileId || "" }));
      check("/p/sanders?issue=healthcare keeps its ?issue= card address", s.search === "?issue=healthcare" && !!s.pid, JSON.stringify(s));
      await ctx.close();
    }

    console.log("Browser: same-page Compass navigation");
    {
      const { ctx, p } = await newPage("/tracker");
      await p.waitForTimeout(5000);
      await p.evaluate(() => { window.__loads = 1; });
      const ok = await p.evaluate(() => {
        history.pushState(null, "", "/tracker?compare=lee,sanders");
        window.dispatchEvent(new PopStateEvent("popstate"));
        return typeof window._cmpOpenFromUrl === "function";
      });
      await p.waitForTimeout(3000);
      const s = await compareState(p);
      check("same-page /tracker -> ?compare=lee,sanders (popstate) opens #compare-overlay", ok && s.open && s.selected.includes("lee") && s.selected.includes("sanders"), JSON.stringify(s));
      await ctx.close();
    }
    {
      const { ctx, p } = await newPage("/p/sanders");
      await p.waitForTimeout(9000);
      await p.evaluate(() => {
        history.pushState(null, "", "/p/sanders?topic=healthcare#stances");
        window.dispatchEvent(new PopStateEvent("popstate"));
        window.dispatchEvent(new HashChangeEvent("hashchange"));
      });
      await p.waitForTimeout(6000);
      const s = await topicState(p, "healthcare");
      check("same-page /p/sanders -> ?topic=healthcare#stances expands the branch and shows the row", s.branchOpen === "1" && s.visible && s.top !== null && s.top > -40 && s.top < s.vh - 20, JSON.stringify(s));
      await ctx.close();
    }

    console.log("Browser: overlay navigates to compare/topic routes");
    for (const route of ["/tracker?compare=lee,sanders", "/p/sanders?topic=healthcare#stances"]) {
      const { ctx, p } = await newPage("/about");
      await p.waitForFunction(() => !!window.PDXCompassOverlay && typeof window.PDXCompassOverlay.executeStageDirections === "function", null, { timeout: 20000 });
      await p.waitForTimeout(800);
      await p.evaluate(() => {
        window.__navigated = [];
        window.__pdxNavigate = (u) => { window.__navigated.push(u); };
        document.querySelector("#pdx-eye-compass-btn")?.click();
      });
      await p.waitForTimeout(400);
      const res = await p.evaluate(async (route) => {
        window.PDXCompassOverlay.executeStageDirections({ navigate: { route, label: "x" } });
        const pill = Array.from(document.querySelectorAll(".pdx-co-nav-cue a")).map((a) => a.getAttribute("href"));
        await new Promise((r) => setTimeout(r, 1800));
        return { pill, navigated: window.__navigated.slice() };
      }, route);
      check("overlay renders the pill and navigates to " + route, res.pill.includes(route) && res.navigated.includes(route), JSON.stringify(res));
      await ctx.close();
    }
    for (const [start, route, probe] of [["/tracker", "/tracker?compare=lee,sanders", "compare"], ["/p/sanders", "/p/sanders?topic=healthcare#stances", "topic"]]) {
      const { ctx, p } = await newPage(start);
      await p.waitForFunction(() => !!window.PDXCompassOverlay && typeof window.PDXCompassOverlay.executeStageDirections === "function", null, { timeout: 20000 });
      await p.waitForTimeout(probe === "topic" ? 8000 : 4000);
      await p.evaluate(() => {
        window.__navigated = [];
        window.__pdxNavigate = (u) => { window.__navigated.push(u); };
        window.__unloaded = false;
        window.addEventListener("beforeunload", () => { window.__unloaded = true; });
        document.querySelector("#pdx-eye-compass-btn")?.click();
      });
      await p.evaluate((route) => { window.PDXCompassOverlay.executeStageDirections({ navigate: { route, label: "x" } }); }, route);
      // Compass navigates after a short pause so its reply lands first, and on a
      // loaded machine that timer (plus the compare overlay's two-frame cmp-open
      // fade-in) can land well after a fixed 4 s wait. Wait for the settled state
      // instead, bounded, then assert exactly as before.
      await p.waitForFunction(({ route, probe }) => {
        if (location.pathname + location.search + location.hash !== route) return false;
        if (probe === "compare") {
          const ov = document.getElementById("compare-overlay");
          return !!ov && ov.classList.contains("cmp-open") && getComputedStyle(ov).display !== "none";
        }
        const rows = Array.from(document.querySelectorAll('[data-pdxtree-issue="healthcare"]'));
        const row = rows.find((r) => !r.closest("[data-pdxtree-flat]")) || rows[0] || null;
        const branch = row ? row.closest("[data-pdxtree-branch]") : null;
        return !!branch && branch.getAttribute("data-pdxtree-open") === "1";
      }, { route, probe }, { timeout: 20000 }).catch(() => {});
      await p.waitForTimeout(probe === "topic" ? 1500 : 500);
      const url = await p.evaluate(() => location.pathname + location.search + location.hash);
      if (probe === "compare") {
        const s = await compareState(p);
        check("overlay on /tracker opens " + route + " in place", url === route && s.open, JSON.stringify({ url, s }));
      } else {
        const s = await topicState(p, "healthcare");
        check("overlay on /p/sanders opens " + route + " in place", url === route && s.visible && s.branchOpen === "1", JSON.stringify({ url, s }));
      }
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
}
srv.close();

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
