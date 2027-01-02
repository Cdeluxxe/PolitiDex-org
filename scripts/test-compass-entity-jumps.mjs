#!/usr/bin/env node
/**
 * Compass politician (/p/<slug>) and bill (/b/<sitting>/<number>) jumps
 * (paired follow-up to the full-site navigation in PR #1882).
 * 1. Entity index matches the repo data (db/share-index.json people, bill-search-index.js rows).
 * 2. Exact politician and bill jumps resolve to verified routes.
 * 3. Ambiguous names/bills clarify without navigating; unknown ones refuse a 404 and point to /reps or the Legislation library.
 * 4. Normal policy Q&A stays with the AI backend.
 * 5. Backend + overlay route validation keeps real bill routes (case, dots, %20) and rejects unsafe or invented routes.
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
const billsMod = await import(path.join(ROOT, "netlify/lib/compass-entity-bills.mjs"));
const site = await import(path.join(ROOT, "netlify/lib/compass-site-map.mjs"));
const core = await import(path.join(ROOT, "netlify/lib/stance-guide-agent-core.mjs"));
const share = JSON.parse(read("db/share-index.json"));
const index = resolver.defaultCompassEntityIndex();

// ── 1. Index vs repo data ──────────────────────────────────────────────────
console.log("Entity index vs repo data");
const peopleCount = Object.keys(share.people || {}).length;
const judgeCount = Object.keys(JSON.parse(read("netlify/lib/compass-judicial-roster.json")).judges || {}).length;
check("indexes every profiled official in db/share-index.json (" + peopleCount + ") plus the judicial roster (" + judgeCount + ")", index.people.length === peopleCount + judgeCount && peopleCount > 9000 && judgeCount > 0, index.people.length + " vs " + (peopleCount + judgeCount));
globalThis.window = {};
(0, eval)(read("bill-search-index.js"));
const searchRows = (globalThis.window.PDX_BILL_SEARCH || []).map((r) => r.slice(0, 3));
check("compass-entity-bills.mjs is identical to bill-search-index.js (" + searchRows.length + " rows)", JSON.stringify(billsMod.COMPASS_BILL_ROWS) === JSON.stringify(searchRows), billsMod.COMPASS_BILL_ROWS.length + " vs " + searchRows.length);
check("indexes every committed bill row (" + searchRows.length + ")", index.bills.length === searchRows.length, String(index.bills.length));
let badRoutes = 0;
for (const b of index.bills) if (site.resolveCompassSiteRoute(b.route) !== b.route) badRoutes++;
check("every indexed bill route passes backend route validation unchanged", badRoutes === 0, String(badRoutes));
let badPeople = 0;
for (const p of index.people) if (site.resolveCompassSiteRoute(p.route) !== p.route) badPeople++;
check("every indexed politician route passes backend route validation unchanged", badPeople === 0, String(badPeople));

// ── 2-4. Resolver + agent core ─────────────────────────────────────────────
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
  return { r, ai: modelCalls > before, route: r?.stage_directions?.navigate?.route || null };
}
const nav = (r) => r?.stage_directions?.navigate?.route || null;

console.log("Exact politician jumps");
for (const [q, want] of [
  ["Take me to Bernie Sanders", "/p/sanders"],
  ["Show me Ro Khanna", "/p/khanna"],
  ["Take me to Sen. Mike Lee", "/p/lee"],
  ["Take me to Mike Lee's profile in Hawaii", "/p/mike_lee_hi"],
  ["Open Mike Lee's profile in Hawaii", "/p/mike_lee_hi"],
  ["Show me Mike Lee's page in Hawaii", "/p/mike_lee_hi"],
  ["Take me to the profile of Mike Lee in Utah", "/p/lee"],
  ["Go to Gov. Gavin Newsom", "/p/gavin_newsom"],
  ["Take me to Bernie Sanders's profile", "/p/sanders"],
]) {
  const a = await ask(q);
  check(JSON.stringify(q) + " -> " + want, a.route === want && !a.ai && a.r.saved === false, JSON.stringify({ route: a.route, ai: a.ai, reply: a.r?.reply }));
}

console.log("Exact bill jumps");
for (const [q, want] of [
  ["Go to H.R. 8035", "/b/118/H.R.%208035"],
  ["hr8035", "/b/118/H.R.%208035"],
  ["HR 8035", "/b/118/H.R.%208035"],
  ["Open S. 5", "/b/119/S.%205"],
  ["H.B. 37", "/b/2025GS/H.B.%2037"],
  ["S.B. 274", "/b/2025GS/S.B.%20274"],
  ["Take me to S.B. 274", "/b/2025GS/S.B.%20274"],
  ["Go to H.R. 1 in the 117th Congress", "/b/117/H.R.%201"],
]) {
  const a = await ask(q);
  check(JSON.stringify(q) + " -> " + want, a.route === want && !a.ai, JSON.stringify({ route: a.route, ai: a.ai, reply: a.r?.reply }));
}

console.log("Ambiguous names and bills clarify without navigating");
for (const [q, kind] of [
  ["Take me to Mike Lee", "person"],
  ["Open Mike Lee's profile", "person"],
  ["Go to H.R. 1", "bill"],
  ["Laken Riley Act", "bill"],
]) {
  const a = await ask(q);
  const ej = a.r?.entity_jump;
  check(JSON.stringify(q) + " asks which one (no navigation)", !a.route && !a.ai && ej && ej.status === "ambiguous" && ej.kind === kind && (ej.matches || []).length >= 2 && /which one/i.test(a.r.reply || ""), JSON.stringify({ route: a.route, ai: a.ai, ej, reply: a.r?.reply }));
}
{
  const a = await ask("Take me to Mike Lee");
  check("Mike Lee clarification names Utah and Hawaii", /Utah/.test(a.r.reply) && /Hawaii/.test(a.r.reply), a.r.reply);
  const b = await ask("Go to H.R. 1");
  check("H.R. 1 clarification names the 119th and 117th Congress", /119th Congress/.test(b.r.reply) && /117th Congress/.test(b.r.reply), b.r.reply);
}

console.log("Unknown politicians and bills refuse a 404");
for (const [q, kind, suggest] of [
  ["Take me to John Fakename", "person", "/reps"],
  ["Open bill S 1234", "bill", "/library?mode=legislation"],
  ["Take me to the Chip Security Act", "bill", "/library?mode=legislation"],
]) {
  const a = await ask(q);
  const ej = a.r?.entity_jump;
  check(JSON.stringify(q) + " does not navigate and suggests " + suggest, !a.route && !a.ai && ej && ej.status === "not_found" && ej.kind === kind && (a.r.reply || "").includes(suggest), JSON.stringify({ route: a.route, ai: a.ai, ej, reply: a.r?.reply }));
}

console.log("Normal policy Q&A stays with the AI backend");
{
  const a = await ask("Take me to where I can set my stances");
  check('"Take me to where I can set my stances" opens Your Stances without the AI backend', !a.ai && a.route === "/my-stances", JSON.stringify({ ai: a.ai, route: a.route, reply: a.r?.reply }));
}
for (const q of [
  "What did Ro Khanna vote on H.R. 8035?",
  "Tell me about the Laken Riley Act",
  "take me to my profile",
  "show me the bills page",
]) {
  const a = await ask(q);
  check(JSON.stringify(q) + " goes to the AI backend", a.ai && !a.r?.entity_jump, JSON.stringify({ ai: a.ai, route: a.route, ej: a.r?.entity_jump }));
}

{
  // A bare politician name opens that profile without spending an AI call (1b282278).
  const a = await ask("Bernie Sanders");
  const ej = a.r?.entity_jump;
  check('"Bernie Sanders" opens his profile without the AI backend',
    !a.ai && a.route === "/p/sanders" && ej && ej.status === "match" && ej.kind === "person",
    JSON.stringify({ ai: a.ai, route: a.route, ej }));
}
{
  // Compare + topic jumps: a politician + issue question now opens that stance row.
  const q = "Where does Bernie Sanders stand on healthcare?";
  const a = await ask(q);
  const reply = String(a.r?.reply || "");
  const answered = a.route === "/p/sanders" && !a.route.includes("?topic=") && Boolean(a.r?.stage_directions?.guided_answer?.steps?.length) && !a.ai && a.r?.direct_answer === true && /Bernie Sanders on health ?care: \S/.test(reply) &&
    /Word vs Action/.test(reply) && /\d+% \(|not yet tested/.test(reply) && /\]\(\/p\/sanders\?topic=healthcare#stances\)/.test(reply);
  check(JSON.stringify(q) + " is answered in chat with his stance, the score and a link to /p/sanders?topic=healthcare#stances", answered, JSON.stringify({ ai: a.ai, route: a.route, reply }));
}
{
  const q = "Show me Bernie Sanders' stance on healthcare";
  const a = await ask(q);
  check(JSON.stringify(q) + " still opens /p/sanders?topic=healthcare#stances", a.route === "/p/sanders?topic=healthcare#stances" && !a.ai, JSON.stringify({ ai: a.ai, route: a.route, ej: a.r?.entity_jump }));
}
{
  const before = modelCalls;
  const r = await core.handleAgentRequest({ mode: "voice", audioBase64: "AAAA", mimeType: "audio/webm" }, { ...deps, callVoiceModel: async () => ({ transcript: "Take me to Bernie Sanders" }) });
  check("spoken 'Take me to Bernie Sanders' jumps to /p/sanders without a thinking-model call", nav(r) === "/p/sanders" && modelCalls === before && r.transcript === "Take me to Bernie Sanders", JSON.stringify(r));
}

console.log("Runtime generated bill pages");
{
  const extraDeps = { ...deps, loadExtraBillRows: async () => [["119", "H.R. 9999", "Generated Test Act"]] };
  const r = await core.handleAgentRequest({ message: "Take me to the Generated Test Act" }, extraDeps);
  check("generated bill page from the bill-pages index is reachable", nav(r) === "/b/119/H.R.%209999", JSON.stringify(r?.stage_directions));
  modelNav = "/b/119/H.R.%209999";
  const m = await core.handleAgentRequest({ message: "hello" }, extraDeps);
  check("model-proposed generated bill route is accepted when the runtime index has it", nav(m) === "/b/119/H.R.%209999", JSON.stringify(m?.stage_directions));
  const f = await core.handleAgentRequest({ message: "Take me to the Generated Test Act" }, { ...deps, loadExtraBillRows: async () => { throw new Error("no blobs"); } });
  check("blob lookup failure falls back to the committed bill index", !nav(f) && f?.entity_jump?.status === "not_found", JSON.stringify(f?.entity_jump));
  modelNav = null;
}

console.log("Model-proposed and unsafe routes");
async function modelRoute(route) {
  modelNav = route;
  const r = await core.handleAgentRequest({ message: "hello there" }, deps);
  modelNav = null;
  return nav(r);
}
for (const [route, want] of [
  ["/p/sanders", "/p/sanders"],
  ["/b/118/H.R.%208035", "/b/118/H.R.%208035"],
  ["/b/118/h.r.%208035", "/b/118/H.R.%208035"],
  ["/b/2025GS/S.B.%20274", "/b/2025GS/S.B.%20274"],
  ["/b/hr1", "/b/hr1"],
  ["/bill/hr1", "/b/hr1"],
  ["/reps", "/reps"],
  ["/p/not_a_real_person", null],
  ["/p/bernie_sanders_fake", null],
  ["/b/118/H.R.%209999", null],
  ["/b/119/H.R.%209999", null],
  ["/b/118/..%2F", null],
  ["/b/../admin", null],
  ["/b/118/H.R.%2F8035", null],
  ["/admin", null],
  ["//evil.com", null],
  ["https://evil.com/p/sanders", null],
  ["javascript:alert(1)", null],
  ["/\\evil.com", null],
]) {
  const got = await modelRoute(route);
  check("model route " + JSON.stringify(route) + " -> " + JSON.stringify(want), got === want, JSON.stringify(got));
}
for (const route of ["/b/118/H.R.%208035", "/b/2025GS/H.B.%2037", "/b/119/H.J.Res.%20131"]) {
  check("backend site map keeps " + route + " exactly", site.resolveCompassSiteRoute(route) === route, String(site.resolveCompassSiteRoute(route)));
}

// ── 5. Overlay (vm) ────────────────────────────────────────────────────────
console.log("Overlay route safety (vm)");
const js = read("compass-overlay.js");
function loadOverlay(pathname = "/") {
  const stubDoc = { readyState: "loading", documentElement: { classList: { toggle() {} }, setAttribute() {}, removeAttribute() {} }, addEventListener() {}, getElementById() { return null; }, querySelector() { return null; } };
  const win = { document: stubDoc, location: { pathname, search: "", hash: "", href: "https://politidex.fyi" + pathname, origin: "https://politidex.fyi" }, addEventListener() {}, CustomEvent: class {}, URL };
  vm.createContext(win);
  vm.runInContext(js, win);
  return win.PDXCompassOverlay;
}
const O = loadOverlay("/about");
for (const route of ["/b/118/H.R.%208035", "/b/2025GS/H.B.%2037", "/b/2025GS/S.B.%20274", "/b/119/S.%205", "/b/119/H.J.Res.%20131", "/p/mike_lee_hi", "/b/hr1"]) {
  check("overlay safe href keeps " + route, O.safeCompassNavHref(route) === route, JSON.stringify(O.safeCompassNavHref(route)));
  check("overlay agrees with backend for " + route, O.resolveCompassSiteRoute(route) === site.resolveCompassSiteRoute(route));
}
for (const bad of ["//evil.com", "https://evil.com", "javascript:alert(1)", "/admin", "/b/../admin", "/b/118/..%2F", "/b/118/%2e%2e", "/b/118/H.R.%2F8035", "/b/118/H.R.%5C8035", "/b/118/a/b/c", "/\\evil.com", "/b/118/H.R. 8035"]) {
  check("overlay refuses " + JSON.stringify(bad), O.safeCompassNavHref(bad) === "", JSON.stringify(O.safeCompassNavHref(bad)));
}

// ── 6. Browser: overlay navigates to real bill routes ───────────────────────
let chromium = null;
for (const p of ["playwright-core", "/tmp/pw/node_modules/playwright-core", "playwright"]) {
  try { chromium = require(p).chromium; break; } catch {}
}
const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => fs.existsSync(p));
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".woff2": "font/woff2", ".mp3": "audio/mpeg" };
async function browserChecks() {
  if (!chromium || !exe) { check("browser checks available (playwright-core + Chrome)", false); return; }
  console.log("Browser checks (bill and profile jumps)");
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
    for (const route of ["/b/118/H.R.%208035", "/b/2025GS/H.B.%2037", "/b/2025GS/S.B.%20274", "/p/mike_lee_hi"]) {
      const { ctx, p } = await fresh("/about");
      const res = await p.evaluate(async (route) => {
        window.PDXCompassOverlay.executeStageDirections({ navigate: { route, label: "" } });
        const pill = Array.from(document.querySelectorAll(".pdx-co-nav-cue a")).map((a) => a.getAttribute("href"));
        await new Promise((r) => setTimeout(r, 1800));
        return { pill, navigated: window.__navigated.slice() };
      }, route);
      check("browser dirs.navigate " + route + " renders the pill and navigates with case, dots and %20 preserved", res.pill.includes(route) && res.navigated.includes(route), JSON.stringify(res));
      await ctx.close();
    }
    for (const bad of ["/b/118/..%2F", "/b/118/H.R.%2F8035", "/admin", "javascript:alert(1)"]) {
      const { ctx, p } = await fresh("/about");
      const res = await p.evaluate(async (route) => {
        window.PDXCompassOverlay.executeStageDirections({ navigate: { route, label: "x" } });
        await new Promise((r) => setTimeout(r, 1600));
        return { pills: document.querySelectorAll(".pdx-co-nav-cue a").length, navigated: window.__navigated.slice() };
      }, bad);
      check("browser refuses " + JSON.stringify(bad), res.pills === 0 && res.navigated.length === 0, JSON.stringify(res));
      await ctx.close();
    }
  } finally {
    await browser.close();
    srv.close();
  }
}
await browserChecks();

console.log("\nIndexed: " + index.people.length + " politicians, " + index.bills.length + " bills");
console.log(passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
