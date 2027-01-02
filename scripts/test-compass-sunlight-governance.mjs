// ─────────────────────────────────────────────────────────────────────────────
// Tests — Sunlight Governance baked into Compass (Colt, Dec 20 2026)
// ─────────────────────────────────────────────────────────────────────────────
//  1. Every Sunlight Governance route referenced by Compass exists in the repo
//  2. Four founding pillars + effort principle grounded in the Compass brain
//  3. Solution-intent questions resolve to grounded answers with real links
//  4. Compass UI chip renders and routes to /sunlight; speech strips links
//
// Run: node scripts/test-compass-sunlight-governance.mjs

import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import {
  SUNLIGHT_ROUTES,
  detectSunlightSolutionIntent,
  buildSunlightSolutionReply,
} from "../netlify/lib/compass-sunlight-solutions.mjs";
import { buildThinkingSystemPrompt, handleAgentRequest } from "../netlify/lib/stance-guide-agent-core.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(rootDir, p), "utf8");
const req = createRequire(import.meta.url);

let passed = 0;
const failures = [];
function check(name, cond, detail) {
  if (cond) { passed++; console.log("  ✓ " + name); }
  else { failures.push(name + (detail ? " — " + detail : "")); console.log("  ✗ " + name + (detail ? " — " + detail : "")); }
}

const netlifyToml = read("netlify.toml");
function routeFile(route) {
  const clean = String(route).split("#")[0].split("?")[0].replace(/\/+$/, "") || "/";
  const direct = clean.replace(/^\//, "") + ".html";
  if (fs.existsSync(path.join(rootDir, direct))) return direct;
  const re = new RegExp('from\\s*=\\s*"' + clean.replace(/[.*+?^\${}()|[\]\\\/]/g, "\\$&") + '"\\s*\\n\\s*to\\s*=\\s*"([^"]+)"');
  const m = netlifyToml.match(re);
  if (m && fs.existsSync(path.join(rootDir, m[1].replace(/^\//, "")))) return m[1];
  return null;
}
function linksIn(text) {
  return [...String(text || "").matchAll(/\]\((\/[^)\s]+)\)/g)].map((m) => m[1]);
}
function sunlightRefs(src) {
  return [...new Set([...String(src).matchAll(/["'(\s](\/sunlight(?:[\/-][A-Za-z0-9_-]+)*)(?=["')\s#?])/g)].map((m) => m[1]))];
}

const overlay = read("compass-overlay.js");
const overlayCss = read("compass-overlay.css");
const chatFn = read("netlify/lib/stance-guide-agent-core.mjs");
const lib = read("netlify/lib/compass-sunlight-solutions.mjs");
const core = read("netlify/lib/stance-guide-agent-core.mjs");

console.log("1. Sunlight routes are real");
const expected = ["/sunlight", "/sunlight-pharma", "/sunlight-healthcare", "/sunlight-banking", "/sunlight-concrete", "/sunlight/rocky-mountain-power"];
check("route table lists the six live Sunlight pages", expected.every((r) => Object.values(SUNLIGHT_ROUTES).includes(r)) && Object.values(SUNLIGHT_ROUTES).length === 6);
for (const r of Object.values(SUNLIGHT_ROUTES)) check("route exists: " + r, !!routeFile(r), "no file/redirect");
for (const [label, src] of [["stance-guide-agent-core.mjs", chatFn], ["compass-sunlight-solutions.mjs", lib], ["compass-overlay.js", overlay]]) {
  const refs = sunlightRefs(src.includes("compass-sunlight-solutions.mjs") && label !== "compass-sunlight-solutions.mjs" ? src + "\n" + lib : src);
  check(label + " references Sunlight routes (" + refs.join(", ") + ")", refs.length > 0 && refs.every((r) => !!routeFile(r)), refs.filter((r) => !routeFile(r)).join(", "));
}
check("no invented /sunlight/<ledger> paths", ![chatFn, lib, overlay, core].some((s) => /\/sunlight\/(?!rocky-mountain-power\b)[a-z][a-z0-9-]+/.test(s)));

console.log("2. Pillars + effort principle grounded");
const prompt = buildThinkingSystemPrompt(["healthcare"]);
for (const p of ["Radical transparency", "Cost-anchored fair pricing", "Broad wealth-sharing", "Impact-scaled idea rewards"]) {
  check("system prompt includes pillar: " + p, prompt.includes(p));
}
check("system prompt includes effort principle (effort, showing up, helping the team, not raw output alone)", /Effort & Team Incentive Principle/.test(prompt) && /showing up and helping the team, not raw output alone/.test(prompt));
check("system prompt lists live Sunlight hub + ledgers", expected.every((r) => prompt.includes(r)));
check("system prompt keeps existing Hard Sunlight rules", prompt.includes("HARD SUNLIGHT TRANSPARENCY RULES"));
check("grounding never calls Compass \"AI\"", !/\bAI\b/.test(lib));

console.log("3. Solution intents resolve");
const queries = [
  ["How do we fix drug prices?", "/sunlight-pharma"],
  ["What's the solution for healthcare costs?", "/sunlight-healthcare"],
  ["How do we fix banking?", "/sunlight-banking"],
  ["How do we fix concrete bids and public works?", "/sunlight-concrete"],
  ["How do we fix electric rates?", "/sunlight/rocky-mountain-power"],
  ["What is Sunlight Governance?", "/sunlight"],
];
for (const [q, want] of queries) {
  const reply = buildSunlightSolutionReply(q);
  const links = linksIn(reply);
  check("intent resolves: " + q, !!detectSunlightSolutionIntent(q) && !!reply && links.includes("/sunlight") && links.includes(want) && links.every((l) => !!routeFile(l)), JSON.stringify(links));
  check("  reply carries all four pillars: " + q, !!reply && ["radical transparency", "cost-anchored fair pricing", "broad wealth-sharing", "impact-scaled idea rewards"].every((p) => reply.toLowerCase().includes(p)) && /effort/.test(reply));
}
for (const q of ["I support term limits", "who are my reps", "show me the four tabs", "84041", "Why are insurance premiums so high?", "how do we fix housing costs", "How can we fix corporate greed?", "What can be done about government waste and transparency?", "How do we fix it?"]) {
  check("non-solution question untouched: " + q, detectSunlightSolutionIntent(q) === null);
}

let modelCalls = 0;
const deps = { issueKeys: ["healthcare"], callThinkingModel: async () => { modelCalls++; return JSON.stringify({ reply: "model" }); }, env: {} };
for (const [q] of queries) {
  const res = await handleAgentRequest({ message: q }, deps);
  // Compass fix #3: "What is Sunlight Governance?" now gets the concise answer
  // plus a compact "Open Sunlight Governance" chip (stage_directions.page_nav.chip)
  // instead of the long markdown-linked answer.
  const chip = res && res.stage_directions && res.stage_directions.page_nav && res.stage_directions.page_nav.chip;
  const conciseChip = q === "What is Sunlight Governance?" && !!chip && chip.route === "/sunlight" && chip.label === "Open Sunlight Governance" && /Sunlight Governance/.test(res.reply);
  check("server answers without model call: " + q, res && res.sunlight_solution === true && (linksIn(res.reply).includes("/sunlight") || conciseChip) && res.proposed_stance === null && res.saved === false);
}
check("no model calls for solution questions", modelCalls === 0, String(modelCalls));
const capped = await handleAgentRequest({ message: "How do we fix drug prices?", budget: { spentUsd: 99, turnsUsed: 999 } }, deps);
check("solution answer still works when monthly allowance is used up", capped && capped.sunlight_solution === true);
// Issue statements now open the matching issue page, so use a question that still needs the model.
const normal = await handleAgentRequest({ message: "I would like to think through the pros and cons of various policies" }, deps);
check("ordinary turns still go to the model", modelCalls === 1 && normal && normal.reply === "model", JSON.stringify(normal && normal.reply));
const stop = await handleAgentRequest({ message: "stop" }, deps);
check("stop interrupt still wins", stop && stop.interrupted === true);

check("no unused compass-chat endpoint is shipped", !fs.existsSync(path.join(rootDir, "netlify/functions/compass-chat.mts")));
check("stance-guide-agent core imports the Sunlight grounding", core.includes("./compass-sunlight-solutions.mjs"));

console.log("4. Compass UI chip + speech");
check("chip markup links to /sunlight", /<a class="pdx-co-sunlight-chip" href="\/sunlight"/.test(overlay));
check("chip has ask button wired to sendText", overlay.includes('data-co-sunlight="ask"') && /data-co-sunlight="ask"[\s\S]{0,200}sendText\(/.test(overlay));
check("chip styled in compass-overlay.css with mobile sizing", overlayCss.includes(".pdx-co-sunlight-chip") && /@media \(max-width: 480px\) \{\s*\.pdx-co-sunlight/.test(overlayCss));

// Client helpers via vm (same logic as server)
const sandbox = { window: {}, console };
vm.createContext(sandbox);
const helperSrc = overlay.slice(overlay.indexOf("  var SUNLIGHT_ROUTES = {"), overlay.indexOf("  function sendText(text) {"));
const speechSrc = (overlay.match(/  function formatForSpeech\(text\) \{[\s\S]*?\n  \}/) || [""])[0];
const plainSrc = (overlay.match(/  function plainCompassText\(text\) \{[\s\S]*?\n  \}/) || [""])[0];
vm.runInContext(plainSrc + "\n" + helperSrc + "\n" + speechSrc + "\nthis.api = { SUNLIGHT_ROUTES, detectSunlightSolutionIntent, buildSunlightSolutionReply, formatForSpeech };", sandbox);
const api = sandbox.api;
check("client route table matches server", JSON.stringify(api.SUNLIGHT_ROUTES) === JSON.stringify(SUNLIGHT_ROUTES));
let parity = true;
for (const [q] of queries) if (api.buildSunlightSolutionReply(q) !== buildSunlightSolutionReply(q)) parity = false;
for (const q of ["I support term limits", "who are my reps", "Why are insurance premiums so high?", "how do we fix housing costs", "How can we fix corporate greed?", "How do we fix immigration?", "How do we fix it?"]) if (!!api.detectSunlightSolutionIntent(q) !== !!detectSunlightSolutionIntent(q)) parity = false;
check("client fallback answers match the server answers", parity);
const spoken = api.formatForSpeech(buildSunlightSolutionReply("How do we fix drug prices?") + " See (/sunlight-pharma) or /sunlight/rocky-mountain-power.");
check("formatForSpeech strips Sunlight markdown links, keeps labels", !/\/sunlight/.test(spoken) && !/\]\(/.test(spoken) && spoken.includes("Sunlight Pharma & Drug Pricing") && spoken.includes("Sunlight Governance"), spoken);
check("formatForSpeech speaks Po-lit-e-Dex and strips /p/ links", api.formatForSpeech("See [Mike Lee](/p/lee) on PolitiDex") === "See Mike Lee on Po-lit-e-Dex");

// Browser render check
let chromium = null;
for (const p of ["playwright-core", "/tmp/pw/node_modules/playwright-core", "/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core"]) {
  try { chromium = req(p).chromium; break; } catch (e) {}
}
const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => fs.existsSync(p));
if (!chromium || !exe) {
  console.log("Browser checks skipped (playwright-core or Chrome unavailable)");
} else {
  const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".mp3": "audio/mpeg" };
  const server = http.createServer((rq, rs) => {
    let p = decodeURIComponent(new URL(rq.url, "http://x").pathname);
    if (p.startsWith("/api/") || p.startsWith("/.netlify/")) { rs.writeHead(503); rs.end("{}"); return; }
    const f = routeFile(p) || p.replace(/^\//, "");
    const fp = path.join(rootDir, f);
    if (!f || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { rs.writeHead(404); rs.end("nf"); return; }
    rs.writeHead(200, { "content-type": mime[path.extname(fp)] || "application/octet-stream" });
    rs.end(fs.readFileSync(fp));
  });
  await new Promise((r) => server.listen(0, r));
  const base = "http://127.0.0.1:" + server.address().port;
  const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
  try {
    for (const vp of [{ width: 1280, height: 800, tag: "desktop" }, { width: 390, height: 844, tag: "mobile-390" }]) {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      await page.goto(base + "/sunlight-pharma", { waitUntil: "load" });
      await page.waitForFunction(() => !!window.PDXCompassOverlay, null, { timeout: 8000 }).catch(() => {});
      await page.evaluate(() => { try { localStorage.setItem("pdx_compass_intro_seen_v1", "1"); } catch (e) {} });
      const chip = await page.evaluate(() => {
        const a = document.querySelector("#pdx-compass-overlay .pdx-co-sunlight-chip");
        const ask = document.querySelector('#pdx-compass-overlay [data-co-sunlight="ask"]');
        if (!a) return null;
        const row = a.parentNode.getBoundingClientRect();
        return { href: a.getAttribute("href"), text: a.textContent.trim(), ask: !!ask, rowW: row.width, vw: window.innerWidth };
      });
      check(vp.tag + ": Sunlight chip present in Compass chat, href /sunlight", !!chip && chip.href === "/sunlight" && /Sunlight Governance/.test(chip.text) && chip.ask, JSON.stringify(chip));
      // Ask button → grounded local answer (API is down → fallback) with clickable links
      await page.evaluate(() => {
        const card = document.querySelector("#pdx-compass-overlay .pdx-co-chat");
        if (card) card.hidden = false;
      });
      await page.evaluate(() => { const b = document.querySelector('#pdx-compass-overlay [data-co-sunlight="ask"]'); if (b) b.click(); });
      await page.waitForFunction(() => !!document.querySelector('#pdx-compass-overlay .pdx-co-msg-compass a[data-sunlight-link]'), null, { timeout: 8000 }).catch(() => {});
      const ans = await page.evaluate(() => {
        const links = [...document.querySelectorAll('#pdx-compass-overlay .pdx-co-msg-compass a[data-sunlight-link]')].map((a) => a.getAttribute("href"));
        const log = document.querySelector("#pdx-compass-overlay .pdx-co-log");
        return { links, text: log ? log.textContent : "" };
      });
      check(vp.tag + ": ask chip yields grounded answer with clickable Sunlight links", ans.links.includes("/sunlight") && ans.links.length >= 2, JSON.stringify(ans.links));
      check(vp.tag + ": no raw markdown or /sunlight slug shown as text", !/\]\(\/sunlight/.test(ans.text));
      for (const l of ans.links) check(vp.tag + ": rendered link is a real route " + l, !!routeFile(l));
      check(vp.tag + ": no page errors", errors.length === 0, errors.join(" | "));
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
}

console.log("\n" + passed + " passed, " + failures.length + " failed");
if (failures.length) { for (const f of failures) console.log("  - " + f); process.exit(1); }
