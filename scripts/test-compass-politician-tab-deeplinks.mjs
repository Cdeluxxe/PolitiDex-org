#!/usr/bin/env node
/**
 * Compass politician tab deep-links (paired follow-up to the entity jumps in PR #1885).
 * 1. "<politician> + <profile section>" requests resolve to /p/<slug>#<section>.
 * 2. Multi-match names clarify without navigating and keep the section in the choices.
 * 3. Model-suggested /p/<slug>#<section> routes are verified against the roster and known sections.
 * 4. Non-regression: issue/bill questions, plain politician and bill jumps, site how-to, Sunlight.
 * 5. person-file.js: section hash, ?tab=, and same-page hash-change activation (browser).
 * 6. Overlay accepts and navigates to /p/<slug>#<section> (browser).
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

// ── 1. Tab deep-links ──────────────────────────────────────────────────────
console.log("Politician tab deep-links");
const CASES = [
  // voting record
  ["Show me Senator Mike Lee's voting record", "/p/lee#voting-record"],
  ["Take me to Sen. Mike Lee's voting record", "/p/lee#voting-record"],
  ["Show me Senator Mike Lee's voting history", "/p/lee#voting-record"],
  ["Show me Bernie Sanders's voting record", "/p/sanders#voting-record"],
  ["Senator Mike Lee votes", "/p/lee#voting-record"],
  ["Mike Lee votes in Hawaii", "/p/mike_lee_hi#voting-record"],
  ["how did Senator Mike Lee vote", "/p/lee#voting-record"],
  ["Show me Gavin Newsom's voting record", "/p/gavin_newsom#voting-record"],
  ["Show me Ted Cruz's roll call votes", "/p/cruz#voting-record"],
  // word vs action
  ["Take me to Rand Paul's Word vs Action", "/p/rand_paul#word-vs-action"],
  ["Rand Paul word versus action", "/p/rand_paul#word-vs-action"],
  ["take me to rand paul word verses action", "/p/rand_paul#word-vs-action"],
  ["rand paul wva", "/p/rand_paul#word-vs-action"],
  ["Rand Paul W.V.A.", "/p/rand_paul#word-vs-action"],
  ["open rand paul's word vs. action", "/p/rand_paul#word-vs-action"],
  // stances
  ["Open Bernie Sanders' stances", "/p/sanders#stances"],
  ["pull up Bernie Sanders' positions", "/p/sanders#stances"],
  ["Compass, show me Bernie Sanders stances", "/p/sanders#stances"],
  // bills
  ["Show me Ted Cruz's bills", "/p/cruz#bills"],
  ["Ted Cruz sponsored bills", "/p/cruz#bills"],
  // money
  ["Show me Ted Cruz's donors", "/p/cruz#money"],
  ["can you show me Ted Cruz's donors?", "/p/cruz#money"],
  ["Ted Cruz funding", "/p/cruz#money"],
  ["Ted Cruz campaign finance", "/p/cruz#money"],
  // evidence
  ["Ted Cruz evidence", "/p/cruz#evidence"],
  ["show me Ted Cruz's receipts", "/p/cruz#evidence"],
  // overview
  ["Ted Cruz overview", "/p/cruz#overview"],
  ["Bernie Sanders' overview", "/p/sanders#overview"],
  ["Show me Bernie Sanders bio", "/p/sanders#overview"],
];
for (const [q, want] of CASES) {
  const a = await ask(q);
  check(JSON.stringify(q) + " -> " + want, a.route === want && !a.ai && a.r?.entity_jump?.kind === "person_tab", JSON.stringify({ route: a.route, ai: a.ai, reply: a.reply }));
}
{
  const a = await ask("Take me to Rand Paul's Word vs Action");
  check("\"take me\" reply says \"Taking you to Rand Paul's Word vs. Action.\"", a.reply === "Taking you to Rand Paul's Word vs. Action.", a.reply);
  const b = await ask("Show me Senator Mike Lee's voting record");
  check("\"show me\" reply says \"Opening Mike Lee's voting record.\"", b.reply === "Opening Mike Lee's voting record.", b.reply);
  const c = await ask("Open Bernie Sanders' stances");
  check("name ending in s uses Sanders' possessive", c.reply === "Opening Bernie Sanders' stances.", c.reply);
}
{
  const before = modelCalls;
  const r = await core.handleAgentRequest({ mode: "voice", audioBase64: "AAAA", mimeType: "audio/webm" }, { ...deps, callVoiceModel: async () => ({ transcript: "Show me Ted Cruz's voting record" }) });
  check("spoken 'Show me Ted Cruz's voting record' jumps to /p/cruz#voting-record without a thinking-model call", nav(r) === "/p/cruz#voting-record" && modelCalls === before, JSON.stringify(r?.stage_directions));
}
for (const route of ["/p/lee#voting-record", "/p/rand_paul#word-vs-action", "/p/sanders#stances", "/p/cruz#bills", "/p/cruz#money", "/p/cruz#evidence", "/p/cruz#overview"]) {
  check("backend site map keeps " + route, site.resolveCompassSiteRoute(route) === route, String(site.resolveCompassSiteRoute(route)));
}

// ── 2. Ambiguity and unknown people ────────────────────────────────────────
console.log("Multi-match clarification keeps the section");
for (const [q, tab] of [
  ["Show me Mike Lee's voting record", "voting-record"],
  ["Mike Lee votes", "voting-record"],
  ["Open Mike Lee's stances", "stances"],
]) {
  const a = await ask(q);
  const ej = a.r?.entity_jump;
  const m = ej?.matches || [];
  check(JSON.stringify(q) + " asks which Mike Lee and keeps #" + tab, !a.route && !a.ai && ej?.status === "ambiguous" && ej?.kind === "person_tab" && m.includes("/p/lee#" + tab) && m.includes("/p/mike_lee_hi#" + tab) && /whose/i.test(a.reply), JSON.stringify({ route: a.route, ej, reply: a.reply }));
}
{
  const a = await ask("Show me John Fakename's voting record");
  check("unknown person with a section does not navigate and suggests /reps", !a.route && a.r?.entity_jump?.status === "not_found" && a.reply.includes("/reps"), JSON.stringify({ route: a.route, reply: a.reply }));
}

// ── 3. Model-suggested routes ──────────────────────────────────────────────
console.log("Model-suggested /p/<slug>#<section> validation");
async function modelRoute(route) {
  modelNav = route;
  const r = await core.handleAgentRequest({ message: "hello there" }, deps);
  modelNav = null;
  return nav(r);
}
for (const [route, want] of [
  ["/p/lee#voting-record", "/p/lee#voting-record"],
  ["/p/sanders#stances", "/p/sanders#stances"],
  ["/p/rand_paul#word-vs-action", "/p/rand_paul#word-vs-action"],
  ["/p/cruz#bills", "/p/cruz#bills"],
  ["/p/cruz#money", "/p/cruz#money"],
  ["/p/cruz#evidence", "/p/cruz#evidence"],
  ["/p/cruz#overview", "/p/cruz#overview"],
  ["/p/cruz#wva", "/p/cruz#wva"],
  ["/p/cruz#donors", "/p/cruz#donors"],
  ["/p/lee#votes", "/p/lee#votes"],
  ["/p/sanders#positions", "/p/sanders#positions"],
  ["/p/cruz#funding", "/p/cruz#funding"],
  ["/p/lee#verdict", "/p/lee#verdict"],
  ["/p/sanders", "/p/sanders"],
  ["/p/not_a_real_person#stances", null],
  ["/p/lee#bogus", null],
  ["/p/lee#../admin", null],
]) {
  const got = await modelRoute(route);
  check("model route " + JSON.stringify(route) + " -> " + JSON.stringify(want), got === want, JSON.stringify(got));
}

// ── 4. Non-regression ──────────────────────────────────────────────────────
console.log("Non-regression");
for (const q of [
  "What did Ro Khanna vote on H.R. 8035?",
  "How did Senator Mike Lee vote on H.R. 8035?",
  "Show me Ted Cruz's voting record on immigration",
  "Tell me about the Laken Riley Act",
]) {
  const a = await ask(q);
  check(JSON.stringify(q) + " stays with the AI backend", a.ai && !a.r?.entity_jump, JSON.stringify({ ai: a.ai, route: a.route, ej: a.r?.entity_jump }));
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
  const answered = a.route === "/p/sanders" && Boolean(a.r?.stage_directions?.guided_answer?.steps?.length) && !a.ai && a.r?.direct_answer === true && /Bernie Sanders on health ?care: \S/.test(reply) &&
    /Word vs Action/.test(reply) && /\d+% \(|not yet tested/.test(reply) && /\]\(\/p\/sanders\?topic=healthcare#stances\)/.test(reply);
  check(JSON.stringify(q) + " is answered in chat with his stance, the score and a link to /p/sanders?topic=healthcare#stances", answered, JSON.stringify({ ai: a.ai, route: a.route, reply }));
}
// Stance and word-vs-action questions are answered in chat (stance, score, profile link).
for (const [q, link] of [
  ["does Rand Paul keep his word", /^\/p\/rand_paul/],
  ["where does Bernie Sanders stand", /^\/p\/sanders/],
  ["Bernie Sanders positions", /^\/p\/sanders/],
  ["Trump issues", /^\/p\/trump/],
]) {
  const a = await ask(q);
  const reply = String(a.reply || "");
  const links = [...reply.matchAll(/\]\((\/p\/[^)\s]+)\)/g)].map((m) => m[1]);
  const answered = /^\/p\/[a-z0-9_]+$/.test(a.route || "") && Boolean(a.r?.stage_directions?.guided_answer?.steps?.length) && !a.ai && a.r?.direct_answer === true && /Word vs Action/.test(reply) &&
    (/\d+% \(/.test(reply) || /not yet tested/.test(reply)) && links.some((l) => link.test(l));
  check(JSON.stringify(q) + " is answered in chat with the record, the score and a profile link", answered, JSON.stringify({ ai: a.ai, route: a.route, reply }));
}
for (const [q, want] of [
  ["show me Trump issues", "/p/trump#stances"],
  ["Open Bernie Sanders' stances", "/p/sanders#stances"],
]) {
  const a = await ask(q);
  check("command " + JSON.stringify(q) + " still navigates to " + want, a.route === want && !a.ai, JSON.stringify({ ai: a.ai, route: a.route, reply: a.reply }));
}
for (const [q, want] of [
  ["Take me to Bernie Sanders", "/p/sanders"],
  ["Show me Ro Khanna", "/p/khanna"],
  ["Take me to Sen. Mike Lee", "/p/lee"],
  ["Show me Mike Lee's page in Hawaii", "/p/mike_lee_hi"],
  ["Go to H.R. 8035", "/b/118/H.R.%208035"],
  ["hr8035", "/b/118/H.R.%208035"],
  ["S.B. 274", "/b/2025GS/S.B.%20274"],
]) {
  const a = await ask(q);
  check("plain jump " + JSON.stringify(q) + " -> " + want, a.route === want && !a.ai, JSON.stringify({ route: a.route, ai: a.ai, reply: a.reply }));
}
{
  const a = await ask("Take me to Mike Lee");
  check("plain 'Take me to Mike Lee' still asks which one", !a.route && a.r?.entity_jump?.status === "ambiguous" && a.r?.entity_jump?.kind === "person", JSON.stringify(a.r?.entity_jump));
}
for (const q of ["Take me to where I can set my stances", "How can I set my stances?", "take me to my profile", "show me the bills page", "show me the money page", "open the evidence locker", "show me follow the money", "show me stances", "show me voting records"]) {
  const t = resolver.resolveCompassEntityNavigation(q);
  check("site request " + JSON.stringify(q) + " is not treated as a politician tab jump", !t || t.entity_jump?.kind !== "person_tab", JSON.stringify(t?.entity_jump));
}
for (const q of ["How do we fix it?", "How do we fix Congress?", "What is Sunlight Governance?", "How do we fix lobbying and corruption?"]) {
  const a = await ask(q);
  check("Sunlight question " + JSON.stringify(q) + " is not a politician tab jump", a.r?.entity_jump?.kind !== "person_tab" && !/^\/p\//.test(a.route || ""), JSON.stringify({ route: a.route, ej: a.r?.entity_jump }));
}

// ── Overlay (vm) route safety ──────────────────────────────────────────────
console.log("Overlay route safety (vm)");
{
  const js = read("compass-overlay.js");
  const stubDoc = { readyState: "loading", documentElement: { classList: { toggle() {} }, setAttribute() {}, removeAttribute() {} }, addEventListener() {}, getElementById() { return null; }, querySelector() { return null; } };
  const win = { document: stubDoc, location: { pathname: "/about", search: "", hash: "", href: "https://politidex.fyi/about", origin: "https://politidex.fyi" }, addEventListener() {}, CustomEvent: class {}, URL };
  vm.createContext(win);
  vm.runInContext(js, win);
  const O = win.PDXCompassOverlay;
  for (const route of ["/p/lee#voting-record", "/p/rand_paul#word-vs-action", "/p/sanders#stances", "/p/cruz#bills", "/p/cruz#money"]) {
    check("overlay safe href keeps " + route, O.safeCompassNavHref(route) === route, JSON.stringify(O.safeCompassNavHref(route)));
  }
  for (const bad of ["/p/lee#<script>", "//evil.com/p/lee#stances", "javascript:alert(1)#stances"]) {
    check("overlay refuses " + JSON.stringify(bad), O.safeCompassNavHref(bad) === "", JSON.stringify(O.safeCompassNavHref(bad)));
  }
}

// ── 5-6. Browser ───────────────────────────────────────────────────────────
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

// Which section anchors count as "landed" for each deep-link.
const LANDED = {
  "voting-record": ["pdxsec-voting", "pdxsec-state-votes", "pdxsec-official-record"],
  "word-vs-action": ["pdxsec-wordaction"],
  stances: ["pdxsec-stancetree", "pdxsec-stances", "pdxsec-stated"],
  bills: ["pdx-sponsored", "pdxsec-official-record"],
  money: ["pdxsec-funding"],
  evidence: ["pdxsec-evidence"],
};
async function landedState(p) {
  return p.evaluate((LANDED) => {
    const body = document.getElementById("modal-body");
    const tops = {};
    for (const ids of Object.values(LANDED)) for (const id of ids) { const el = document.getElementById(id); if (el) tops[id] = Math.round(el.getBoundingClientRect().top); }
    return { scroll: body ? Math.round(body.scrollTop) : null, tops, hash: location.hash, search: location.search, pid: window._pdxCurrentProfileId || "" };
  }, LANDED);
}
function isLanded(state, tab) {
  if (tab === "overview") return state.scroll !== null && state.scroll < 50;
  return (LANDED[tab] || []).some((id) => state.tops[id] !== undefined && state.tops[id] > -20 && state.tops[id] < 260);
}

if (!chromium || !exe) {
  check("browser checks available (playwright-core + Chrome)", false);
} else {
  const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
  try {
    console.log("person-file.js section activation on load");
    async function openPage(u) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      const p = await ctx.newPage();
      await p.route("**/.netlify/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
      await p.goto(base + u, { waitUntil: "load" });
      await p.waitForTimeout(9000);
      return { ctx, p };
    }
    for (const [u, tab] of [
      ["/p/lee#voting-record", "voting-record"],
      ["/p/lee#votes", "voting-record"],
      ["/p/lee#word-vs-action", "word-vs-action"],
      ["/p/lee#wva", "word-vs-action"],
      ["/p/lee#verdict", "word-vs-action"],
      ["/p/lee#stances", "stances"],
      ["/p/lee#positions", "stances"],
      ["/p/lee#bills", "bills"],
      ["/p/lee#money", "money"],
      ["/p/lee#donors", "money"],
      ["/p/lee#funding", "money"],
      ["/p/lee#evidence", "evidence"],
      ["/p/lee#overview", "overview"],
      ["/p/lee?tab=voting-record", "voting-record"],
      ["/p/lee?tab=stances", "stances"],
      ["/p/lee?tab=donors", "money"],
      ["/p/mike_lee_hi#voting-record", "voting-record"],
      ["/p/cruz#bills", "bills"],
      ["/p/sanders#word-vs-action", "word-vs-action"],
    ]) {
      const { ctx, p } = await openPage(u);
      const s = await landedState(p);
      check(u + " lands on " + tab, !!s.pid && isLanded(s, tab), JSON.stringify(s));
      await ctx.close();
    }
    for (const u of ["/p/lee", "/p/lee#bogus", "/p/lee?tab=bogus"]) {
      const { ctx, p } = await openPage(u);
      const s = await landedState(p);
      check(u + " opens at the top of the file", !!s.pid && s.scroll !== null && s.scroll < 50, JSON.stringify(s));
      await ctx.close();
    }

    console.log("Same-page hash change on an open file");
    {
      const { ctx, p } = await openPage("/p/lee");
      for (const [h, tab] of [["#voting-record", "voting-record"], ["#stances", "stances"], ["#word-vs-action", "word-vs-action"], ["#money", "money"], ["#overview", "overview"]]) {
        await p.evaluate((h) => { location.assign(h); }, h);
        await p.waitForTimeout(3500);
        const s = await landedState(p);
        check("/p/lee then " + h + " (same document) lands on " + tab, s.hash === h && isLanded(s, tab), JSON.stringify(s));
      }
      await ctx.close();
    }

    console.log("Overlay navigates to politician tab routes");
    for (const route of ["/p/lee#voting-record", "/p/sanders#stances", "/p/rand_paul#word-vs-action"]) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      const p = await ctx.newPage();
      await p.goto(base + "/about", { waitUntil: "domcontentloaded" });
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
  } finally {
    await browser.close();
  }
}
srv.close();

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
