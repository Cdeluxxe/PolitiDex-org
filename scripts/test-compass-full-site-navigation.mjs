#!/usr/bin/env node
/**
 * Compass full-site navigation (follow-up to PR #1880).
 * 1. Every route in the PolitiDex site map resolves to a real page or redirect in the repo (0 dead routes).
 * 2. Backend prompt includes the full site map; navigate validation accepts verified same-origin
 *    routes only and maps legacy aliases (/bills, /education, /learn, /compare).
 * 3. Frontend dirs.navigate triggers safe same-origin cross-page navigation, keeps the fallback
 *    link pill, and refuses off-origin / javascript: / /admin / unknown paths.
 * 4. Client voice navigation intents cover the major sections and do not misfire on normal questions.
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

const site = await import(path.join(ROOT, "netlify/lib/compass-site-map.mjs"));
const core = await import(path.join(ROOT, "netlify/lib/stance-guide-agent-core.mjs"));

// ── 1. Site map routes resolve in the repo ─────────────────────────────────
console.log("Site map routes vs repo pages/redirects");
const toml = read("netlify.toml");
const rules = [];
for (const block of toml.split(/\[\[redirects\]\]/).slice(1)) {
  const from = (block.match(/^\s*from\s*=\s*"([^"]+)"/m) || [])[1];
  const to = (block.match(/^\s*to\s*=\s*"([^"]+)"/m) || [])[1];
  const status = Number((block.match(/^\s*status\s*=\s*(\d+)/m) || [])[1] || 301);
  const query = /^\s*query\s*=/m.test(block);
  if (from && to) rules.push({ from, to, status, query });
}
function targetExists(to) {
  const clean = to.split(/[?#]/)[0];
  if (clean.startsWith("/api/")) return true;
  const f = clean === "/" ? "index.html" : clean.replace(/^\//, "");
  return fs.existsSync(path.join(ROOT, f)) || fs.existsSync(path.join(ROOT, f + ".html"));
}
function repoResolves(route) {
  const p = route.split(/[?#]/)[0];
  for (const r of rules) {
    if (r.query) continue; // conditional rules (e.g. /tracker?team=) do not apply to bare paths
    let m = null;
    if (r.from === p || r.from === p + "/") m = true;
    else if (r.from.endsWith("/*")) {
      const pre = r.from.slice(0, -1);
      if (p.startsWith(pre) && p.length > pre.length) m = true;
    }
    if (m) {
      if (r.status >= 300 && r.status < 400) return repoResolves(r.to.replace(":splat", ""));
      return targetExists(r.to);
    }
  }
  if (p === "/") return fs.existsSync(path.join(ROOT, "index.html"));
  return fs.existsSync(path.join(ROOT, p.replace(/^\//, "") + ".html"));
}
check("site map has 30 routes", site.COMPASS_SITE_MAP.length === 30, String(site.COMPASS_SITE_MAP.length));
let dead = [];
for (const e of site.COMPASS_SITE_MAP) {
  const ok = repoResolves(e.route) && fs.existsSync(path.join(ROOT, e.page));
  if (!ok) dead.push(e.route);
  check("route " + e.route + " (" + e.label + ") resolves to " + e.page, ok);
}
check("0 dead routes in the site map", dead.length === 0, dead.join(", "));
for (const d of ["/p/bmoore", "/b/hr1", "/i/healthcare", "/ballot/fl", "/ballot/ut-amendment-a"]) check("detail route " + d + " resolves in repo", repoResolves(d));
// /compare.html is now a committed page; Compass still maps /compare to /tracker (alias checks below).
check("/compare.html is a committed page", repoResolves("/compare"));
for (const d of ["/education", "/learn", "/bills", "/bill/hr1", "/ballot/ut"]) check("brief/legacy path " + d + " is NOT a live repo page (handled only as alias or rejected)", !repoResolves(d));
const sitemapSrc = read("sitemap.xml");
for (const e of site.COMPASS_SITE_MAP.filter((x) => x.route.startsWith("/sunlight"))) {
  check("Sunlight route " + e.route + " is listed in sitemap.xml or is the pretty /sunlight hub", sitemapSrc.includes(e.route + "<") || e.route === "/sunlight");
}

// ── 2. Backend prompt + validation ─────────────────────────────────────────
console.log("Backend prompt and navigate validation");
const prompt = core.buildThinkingSystemPrompt(["healthcare"], null, null, null);
check("system prompt includes POLITIDEX SITE MAP", prompt.includes("POLITIDEX SITE MAP"));
for (const e of site.COMPASS_SITE_MAP) check("prompt lists " + e.route, prompt.includes("- " + e.route + " — "));
check("prompt tells Compass to return navigate with a spoken confirmation", /NAVIGATION REQUESTS/.test(prompt) && /stage_directions/.test(prompt) && /spoken confirmation/.test(prompt));
check("prompt keeps HARD SUNLIGHT rules and never-saved contract", prompt.includes("HARD SUNLIGHT TRANSPARENCY RULES") && /Confirm & Save/.test(prompt));
check("stance-guide-agent.mts documents the site map", read("netlify/functions/stance-guide-agent.mts").includes("compass-site-map.mjs"));
const navOf = (route, label) => core.validateStageDirections({ navigate: label ? { route, label } : { route } });
for (const e of site.COMPASS_SITE_MAP) {
  const v = navOf(e.route);
  check("backend accepts " + e.route, v && v.navigate && v.navigate.route === e.route && !!v.navigate.label, JSON.stringify(v));
}
const aliases = { "/bills": "/library?mode=legislation", "/education": "/academy", "/learn": "/academy", "/compare": "/tracker", "/compass.html": "/compass", "/bill/hr1": "/b/hr1" };
for (const [a, b] of Object.entries(aliases)) {
  const v = navOf(a);
  check("backend alias " + a + " -> " + b, v && v.navigate && v.navigate.route === b, JSON.stringify(v));
}
for (const bad of ["//evil.com", "https://evil.com", "http://evil.com/me", "javascript:alert(1)", "/\\evil.com", "/admin", "/nope", "/sunlight/other", "/ballot/ut", "/p/a/b", "\\\\evil.com", "/me\n//evil.com"]) {
  const v = navOf(bad);
  check("backend rejects unsafe/unknown route " + JSON.stringify(bad), !v || !v.navigate, JSON.stringify(v));
}
check("backend still allows bare on-page target ids", (navOf("ballot-tab") || {}).navigate?.route === "ballot-tab");
const openTab = core.validateStageDirections({ open_tab: { route: "/voice", label: "District Voice" } });
check("backend open_tab alias validates /voice", openTab && openTab.navigate && openTab.navigate.route === "/voice", JSON.stringify(openTab));
check("backend core source never writes stances (saved: false invariant kept)", /saved: false/.test(read("netlify/lib/stance-guide-agent-core.mjs")));

// ── 3./4. Frontend helpers in vm ────────────────────────────────────────────
console.log("Frontend helpers (vm)");
const js = read("compass-overlay.js");
function loadOverlay(pathname = "/") {
  const stubDoc = { readyState: "loading", documentElement: { classList: { toggle() {} }, setAttribute() {}, removeAttribute() {} }, addEventListener() {}, getElementById() { return null; }, querySelector() { return null; } };
  const win = { document: stubDoc, location: { pathname, search: "", hash: "", href: "https://politidex.fyi" + pathname, origin: "https://politidex.fyi" }, addEventListener() {}, CustomEvent: class {}, URL };
  vm.createContext(win);
  vm.runInContext(js, win);
  return win.PDXCompassOverlay;
}
const O = loadOverlay("/");
check("client site map matches backend site map exactly", JSON.stringify(O.COMPASS_SITE_MAP.map((e) => [e.key, e.route, e.label])) === JSON.stringify(site.COMPASS_SITE_MAP.map((e) => [e.key, e.route, e.label])));
check("client aliases match backend aliases", JSON.stringify(O.COMPASS_ROUTE_ALIASES) === JSON.stringify(site.COMPASS_ROUTE_ALIASES));
for (const e of site.COMPASS_SITE_MAP) check("client safe href for " + e.route, O.safeCompassNavHref(e.route) === e.route, O.safeCompassNavHref(e.route));
for (const [a, b] of Object.entries(aliases)) check("client alias " + a + " -> " + b, O.safeCompassNavHref(a) === b, O.safeCompassNavHref(a));
for (const bad of ["//evil.com", "https://evil.com", "javascript:alert(1)", "/\\evil.com", "/admin", "/nope", "/sunlight/other", "/ballot/ut", "data:text/html,x", "/p/a/b"]) {
  check("client refuses " + JSON.stringify(bad), O.safeCompassNavHref(bad) === "", O.safeCompassNavHref(bad));
}

const nav = O.detectClientNavigationIntent;
const intents = {
  "Take me to where I can set my stances": "/me",
  "take me to my profile": "/me",
  "open District Voice": "/voice",
  "show me the bills page": "/library?mode=legislation",
  "take me to Sunlight pharma": "/sunlight-pharma",
  "open Sunlight Healthcare": "/sunlight-healthcare",
  "take me to sunlight banking": "/sunlight-banking",
  "open sunlight concrete": "/sunlight-concrete",
  "take me to the rocky mountain power rate case": "/sunlight/rocky-mountain-power",
  "take me to Sunlight Governance": "/sunlight",
  "let me compare two reps": "/tracker",
  "open my ballot": "/ballot",
  "open the ballot workshop": "/ballot",
  "open the education hub": "/academy",
  "take me to alignment": "/align",
  "take me to find my reps": "/find",
  "show me the library": "/library",
  "open the full compass page": "/compass",
  "take me home": "/",
  "go to say vs do": "/#say-vs-do",
  "open the evidence locker": "/evidence",
  "take me to follow the money": "/money",
};
for (const [q, r] of Object.entries(intents)) {
  const got = nav(q);
  check("voice intent: " + JSON.stringify(q) + " -> " + r, got && got.route === r && !!got.reply, JSON.stringify(got));
}
const stNav = nav("Take me to where I can set my stances");
check("voice intent keeps tile 'join' for set my stances", stNav && stNav.tile === "join");
for (const q of [
  "How often does Donald Trump vote on government transparency?",
  "show me how the bills work",
  "what is district voice",
  "how do we fix drug prices?",
  "show me what sunlight pharma says about drug prices",
  "tell me about the ballot",
  "who represents me on healthcare?",
  "Where does my senator stand on drug prices?",
  "Can you explain the alignment between votes and promises?",
  "I want to compare what he said and what he did",
  "open question why do bills take so long",
]) check("normal question stays with AI backend: " + JSON.stringify(q), nav(q) === null, JSON.stringify(nav(q)));

// ── 3b. Browser: real cross-page navigation ────────────────────────────────
let chromium = null;
for (const p of ["playwright-core", "/tmp/pw/node_modules/playwright-core", "playwright"]) {
  try { chromium = require(p).chromium; break; } catch {}
}
const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => fs.existsSync(p));
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".woff2": "font/woff2", ".mp3": "audio/mpeg" };

async function browserChecks() {
  if (!chromium || !exe) { check("browser checks available (playwright-core + Chrome)", false); return; }
  console.log("Browser checks (cross-page navigation)");
  const srv = await new Promise((resolve) => {
    const s = http.createServer((rq, rs) => {
      let p = decodeURIComponent((rq.url || "/").split("?")[0]);
      if (p === "/") p = "/index.html";
      let f = path.join(ROOT, p);
      if (!fs.existsSync(f) && fs.existsSync(f + ".html")) f = f + ".html";
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rs.writeHead(404); rs.end("nope"); return; }
      rs.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" });
      fs.createReadStream(f).pipe(rs);
    });
    s.listen(0, "127.0.0.1", () => resolve(s));
  });
  const base = "http://127.0.0.1:" + srv.address().port;
  const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
  try {
    async function fresh(startPath) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      const p = await ctx.newPage();
      await p.route("**/api/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
      await p.goto(base + startPath, { waitUntil: "domcontentloaded" });
      await p.waitForFunction(() => !!window.PDXCompassOverlay && typeof window.PDXCompassOverlay.executeStageDirections === "function", null, { timeout: 20000 });
      await p.waitForTimeout(800);
      await p.evaluate(() => {
        window.__navigated = [];
        window.__pdxNavigate = (u) => { window.__navigated.push(u); };
        document.querySelector('#pdx-eye-compass-btn')?.click();
      });
      await p.waitForTimeout(400);
      return { ctx, p };
    }
    const cases = [
      ["/", "/voice", "/voice"],
      ["/about", "/sunlight-pharma", "/sunlight-pharma"],
      ["/about", "/library?mode=legislation", "/library?mode=legislation"],
      ["/about", "/bills", "/library?mode=legislation"],
      ["/about", "/tracker", "/tracker"],
      ["/about", "/academy", "/academy"],
      ["/about", "/compass", "/compass"],
      ["/about", "/p/bmoore", "/p/bmoore"],
    ];
    for (const [start, route, expect] of cases) {
      const { ctx, p } = await fresh(start);
      const res = await p.evaluate(async (route) => {
        window.PDXCompassOverlay.executeStageDirections({ navigate: { route, label: "" } });
        const pill = Array.from(document.querySelectorAll(".pdx-co-nav-cue a")).map((a) => a.getAttribute("href"));
        await new Promise((r) => setTimeout(r, 1800));
        return { pill, navigated: window.__navigated.slice() };
      }, route);
      check("dirs.navigate " + route + " from " + start + " renders fallback pill and navigates to " + expect, res.pill.includes(expect) && res.navigated.includes(expect), JSON.stringify(res));
      await ctx.close();
    }
    for (const bad of ["//evil.com", "https://evil.com", "javascript:alert(1)", "/admin", "/nope", "/\\evil.com"]) {
      const { ctx, p } = await fresh("/about");
      const res = await p.evaluate(async (route) => {
        window.PDXCompassOverlay.executeStageDirections({ navigate: { route, label: "x" } });
        await new Promise((r) => setTimeout(r, 1600));
        return { pills: document.querySelectorAll(".pdx-co-nav-cue a").length, navigated: window.__navigated.slice(), href: location.href };
      }, bad);
      check("dirs.navigate refuses " + JSON.stringify(bad) + " (no pill, no navigation)", res.pills === 0 && res.navigated.length === 0 && res.href.startsWith(base), JSON.stringify(res));
      await ctx.close();
    }
    // Same page: already on /voice? no. Use /about -> /about should not reload.
    {
      const { ctx, p } = await fresh("/about");
      const res = await p.evaluate(async () => {
        window.PDXCompassOverlay.executeStageDirections({ navigate: { route: "/about", label: "About" } });
        await new Promise((r) => setTimeout(r, 1600));
        return { navigated: window.__navigated.slice() };
      });
      check("dirs.navigate to the current page does not reload it", res.navigated.length === 0, JSON.stringify(res));
      await ctx.close();
    }
    // Typed client intent for a cross-page section goes through sendText path via input submit.
    {
      const { ctx, p } = await fresh("/about");
      const res = await p.evaluate(async () => {
        const input = document.querySelector('#pdx-compass-overlay input[type="text"], #pdx-compass-overlay textarea');
        if (!input) return { missing: true };
        input.value = "open District Voice";
        input.dispatchEvent(new Event("input", { bubbles: true }));
        const form = input.closest("form");
        if (form) form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
        else input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
        await new Promise((r) => setTimeout(r, 1500));
        return { navigated: window.__navigated.slice(), log: document.querySelector(".pdx-co-log")?.textContent || "" };
      });
      check("typed 'open District Voice' navigates to /voice", !res.missing && res.navigated.includes("/voice"), JSON.stringify(res));
      await ctx.close();
    }
    // Arrival: landing on the destination does not bounce or loop.
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const p = await ctx.newPage();
      await p.route("**/api/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
      let loads = 0;
      p.on("framenavigated", (f) => { if (f === p.mainFrame()) loads++; });
      await p.goto(base + "/voice", { waitUntil: "domcontentloaded" });
      await p.waitForTimeout(3000);
      const href = p.url();
      check("arrival on /voice stays put (no navigation loop)", loads === 1 && new URL(href).pathname === "/voice", loads + " " + href);
      await ctx.close();
    }
  } finally {
    await browser.close();
    srv.close();
  }
}
await browserChecks();
console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
