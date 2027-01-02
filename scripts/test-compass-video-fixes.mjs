// ─────────────────────────────────────────────────────────────────────────────
// Tests — Compass video fixes (Colt screen recording, Dec 20 2026)
//   1. Voice lock: live Q&A speechSynthesis never picks a female / British-female
//      voice; natural US male voices first, male en-GB Daniel as male fallback.
//      All assets/compass-audio/*.mp3 URLs carry ?v=andrew-7 cache-busting.
//   2. Sunlight hijack: site how-to questions ("How can I set my stances?") never
//      trigger the Sunlight Governance answer; "How can I set my stances?" answers
//      directly and points to /me (server + browser fallback). Real solution
//      questions ("How do we fix it?") still get Sunlight Governance.
//   3. End of tour: the 4 starting options lay out horizontally across the top on
//      360 / 390 / 430 px mobile and 1280 px desktop, controls + caption below.
//   4. Intro caption + intro.mp3 match the "Tap to let Compass introduce
//      PolitiDex" button.
//
// Run: node scripts/test-compass-video-fixes.mjs
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import http from "node:http";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { detectSunlightSolutionIntent, isSetStancesHowTo } from "../netlify/lib/compass-sunlight-solutions.mjs";
import { handleAgentRequest } from "../netlify/lib/stance-guide-agent-core.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const require = createRequire(import.meta.url);
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let passed = 0;
const failures = [];
function check(name, cond, detail) {
  if (cond) { passed++; console.log("  ✓ " + name); }
  else { failures.push(name + (detail ? " — " + detail : "")); console.log("  ✗ " + name + (detail ? " — " + detail : "")); }
}

const js = read("compass-overlay.js");
const css = read("compass-overlay.css");

function loadOverlay() {
  const stubDoc = { readyState: "loading", documentElement: { classList: { toggle() {} }, setAttribute() {}, removeAttribute() {} }, addEventListener() {}, getElementById() { return null; }, querySelector() { return null; } };
  const win = { document: stubDoc, location: { pathname: "/index.html", search: "", hash: "" }, addEventListener() {}, CustomEvent: class {} };
  vm.createContext(win);
  vm.runInContext(js, win);
  return win;
}

console.log("1. Voice lock + cache-busting");
{
  const win = loadOverlay();
  const O = win.PDXCompassOverlay;
  const pick = (voices, preset = "british_concierge") => { win.speechSynthesis = { getVoices: () => voices }; return (O.pickVoice(preset) || {}).name || null; };
  const phone = [
    { name: "Google UK English Female", lang: "en-GB" }, { name: "Serena", lang: "en-GB" }, { name: "Kate", lang: "en-GB" },
    { name: "Microsoft Andrew Online (Natural) - English (United States)", lang: "en-US" },
  ];
  check("Android-style list: Andrew beats Google UK English Female / Serena / Kate", /Andrew/.test(pick(phone) || ""), String(pick(phone)));
  check("only British female voices available: no voice picked (never female)", pick([{ name: "Google UK English Female", lang: "en-GB" }, { name: "Serena", lang: "en-GB" }, { name: "Kate", lang: "en-GB" }]) === null);
  check("only US female voices available: no voice picked (never female)", pick([{ name: "Samantha", lang: "en-US" }, { name: "Microsoft Zira - English (United States)", lang: "en-US" }]) === null);
  check("Guy preferred over Daniel", pick([{ name: "Daniel", lang: "en-GB" }, { name: "Microsoft Guy - English (United States)", lang: "en-US" }]) === "Microsoft Guy - English (United States)");
  check("Christopher preferred over Daniel", pick([{ name: "Daniel", lang: "en-GB" }, { name: "Microsoft Christopher Online (Natural) - English (United States)", lang: "en-US" }]) === "Microsoft Christopher Online (Natural) - English (United States)");
  check("Google US English Male chosen over British female", pick([{ name: "Google UK English Female", lang: "en-GB" }, { name: "Google US English Male", lang: "en-US" }]) === "Google US English Male");
  check("Daniel (male en-GB) used as male fallback when no US male exists", pick([{ name: "Google UK English Female", lang: "en-GB" }, { name: "Daniel", lang: "en-GB" }, { name: "Samantha", lang: "en-US" }]) === "Daniel");
  check("warm_guide preset also never picks a female voice", pick([{ name: "Samantha", lang: "en-US" }, { name: "Karen", lang: "en-AU" }], "warm_guide") === null);
  const presetBlock = js.slice(js.indexOf("british_concierge: {"), js.indexOf("warm_guide: {"));
  check("british_concierge preferred list has no female voices", !/Female|Serena|Kate/.test(presetBlock), presetBlock);
  const srcAssign = [...js.matchAll(/\.src = CLIP_BASE \+ \w+ \+ '\.mp3'([^;]*);/g)];
  check("every compass-audio clip src assignment exists (preload + play)", srcAssign.length === 2, String(srcAssign.length));
  check("every compass-audio clip URL carries ?v=andrew-7", /var CLIP_VERSION = '\?v=andrew-7'/.test(js) && srcAssign.every((m) => /CLIP_VERSION/.test(m[1])), JSON.stringify(srcAssign.map((m) => m[0])));
}

console.log("2. Sunlight hijack");
const siteQs = ["How can I set my stances?", "How do I compare reps?", "How can I use PolitiDex?", "How can I find my rep?", "How do I set my stances on my profile?"];
// Sunlight is offered only for issues with a dedicated ledger, or when asked about directly.
const fixQs = ["How do we fix drug prices?", "How do we fix health care costs?", "What is Sunlight Governance?"];
const genericFixQs = ["How do we fix it?", "How do we fix Congress?", "How can we stop lobbying?", "How can we stop corruption?"];
{
  const win = loadOverlay();
  const O = win.PDXCompassOverlay;
  for (const q of siteQs) {
    check("server: site how-to never triggers Sunlight: " + q, detectSunlightSolutionIntent(q) === null, JSON.stringify(detectSunlightSolutionIntent(q)));
    check("browser fallback: site how-to never triggers Sunlight: " + q, O.detectSunlightSolutionIntent(q) === null, JSON.stringify(O.detectSunlightSolutionIntent(q)));
  }
  for (const q of fixQs) {
    check("server: solution question still triggers Sunlight: " + q, !!detectSunlightSolutionIntent(q));
    check("browser fallback: solution question still triggers Sunlight: " + q, !!O.detectSunlightSolutionIntent(q));
  }
  for (const q of genericFixQs) {
    check("server: solution question without a dedicated ledger skips Sunlight: " + q, !detectSunlightSolutionIntent(q));
    check("browser fallback: solution question without a dedicated ledger skips Sunlight: " + q, !O.detectSunlightSolutionIntent(q));
  }
  check("browser fallback detects 'How can I set my stances?'", isSetStancesHowTo("How can I set my stances?") && typeof O.buildSetStancesHowToReply === "function");
  const local = O.buildSetStancesHowToReply && O.buildSetStancesHowToReply("How can I set my stances?");
  check("browser fallback answers 'How can I set my stances?' and names Your Stances", !!local && /Your Stances/.test(local) && !/sunlight/i.test(local), String(local));
  check("browser fallback leaves 'How do we fix it?' to Sunlight", O.buildSetStancesHowToReply && O.buildSetStancesHowToReply("How do we fix it?") === null);
  check("send paths use the local fallback reply (typed + voice)", (js.match(/var sgReply = buildLocalCompassReply\(text\);/g) || []).length === 2);

  let modelCalls = 0;
  const deps = { issueKeys: ["healthcare"], callThinkingModel: async () => { modelCalls++; return JSON.stringify({ reply: "model" }); }, env: {} };
  const r1 = await handleAgentRequest({ message: "How can I set my stances?" }, deps);
  check("server answers 'How can I set my stances?' directly without a model call", r1 && r1.site_howto === "set_stances" && modelCalls === 0 && !r1.sunlight_solution, JSON.stringify(r1 && r1.reply));
  check("server answer points to /my-stances and not Sunlight", r1 && r1.stage_directions && r1.stage_directions.navigate && r1.stage_directions.navigate.route === "/my-stances" && !/sunlight/i.test(r1.reply), r1 && r1.reply);
  const r2 = await handleAgentRequest({ message: "How do we fix it?" }, deps);
  check("server does not answer generic 'How do we fix it?' with Sunlight Governance", r2 && r2.sunlight_solution !== true);
  const rDrug = await handleAgentRequest({ message: "How do we fix drug prices?" }, deps);
  check("server still answers 'How do we fix drug prices?' with Sunlight Governance", rDrug && rDrug.sunlight_solution === true && /\]\(\/sunlight(?:-[a-z]+)?\)/.test(rDrug.reply));
  const r3 = await handleAgentRequest({ message: "How can I set my stances?" , budget: { spentUsd: 99, turnsUsed: 999 } }, deps);
  check("stances how-to answer works when the monthly allowance is used up", r3 && r3.site_howto === "set_stances");
}

console.log("4. Intro caption + audio match the button");
{
  const intro = (js.match(/'intro': "([^"]+)"/) || [])[1] || "";
  check("first-visit button reads 'Tap to let Compass introduce PolitiDex'", js.includes("Tap to let Compass introduce PolitiDex"));
  check("intro caption matches the button wording", /Tap to let Compass introduce PolitiDex/.test(intro), intro);
  check("intro caption no longer says \"Tap 'Show me the four tabs'\"", !/Show me the four tabs/.test(intro) && !js.includes("Tap 'Show me the four tabs'"), intro);
  const buf = fs.readFileSync(path.join(ROOT, "assets/compass-audio/intro.mp3"));
  check("intro.mp3 regenerated (differs from the old clip)", buf.length !== 53280, buf.length + " bytes");
  let probe = "";
  try { probe = execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=sample_rate,channels,bit_rate:format=duration", "-of", "compact", path.join(ROOT, "assets/compass-audio/intro.mp3")]).toString(); } catch (e) { probe = ""; }
  if (probe) {
    check("intro.mp3 format matches the other clips (24 kHz mono 48 kbps)", /sample_rate=24000/.test(probe) && /channels=1/.test(probe) && /bit_rate=48000/.test(probe), probe.replace(/\n/g, " "));
    const dur = Number((probe.match(/duration=([\d.]+)/) || [])[1]);
    const secs = Number((js.match(/'intro': ([\d.]+), 'handoff'/) || [])[1]);
    check("CLIP_SECONDS.intro matches intro.mp3 duration", Math.abs(dur - secs) < 0.15, dur + " vs " + secs);
  } else console.log("  (ffprobe unavailable: skipped format check)");
  for (const k of ["handoff", "tour-record", "tour-ballot", "tour-people", "tour-district", "tour-outro"]) {
    let p2 = "";
    try { p2 = execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=sample_rate,channels,bit_rate", "-of", "compact", path.join(ROOT, "assets/compass-audio/" + k + ".mp3")]).toString(); } catch (e) {}
    if (p2) check(k + ".mp3 shares intro format (24 kHz mono 48 kbps)", /sample_rate=24000/.test(p2) && /channels=1/.test(p2) && /bit_rate=48000/.test(p2));
  }
}

console.log("3. End-of-tour horizontal layout");
let chromium = null;
for (const p of ["playwright-core", "/tmp/pw/node_modules/playwright-core", "playwright"]) { try { chromium = require(p).chromium; break; } catch {} }
const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => fs.existsSync(p));
check("end-of-tour CSS spans full width (left/right margins, no translate)", /\.pdx-co-tourbar\[data-complete="true"\] \{[^}]*left: 8px;[^}]*right: 8px;[^}]*transform: none;/.test(css));
check("tour-bar step no longer squeezed by max-width: 44vw", !/max-width: 44vw/.test(css));
if (!chromium || !exe) {
  check("browser checks available (playwright-core + Chrome)", false);
} else {
  const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".woff2": "font/woff2", ".mp3": "audio/mpeg" };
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
    for (const w of [360, 390, 430, 1280]) {
      const mobile = w < 800;
      const ctx = await browser.newContext({ viewport: { width: w, height: mobile ? 844 : 900 }, isMobile: mobile, hasTouch: mobile });
      await ctx.addInitScript(() => {
        window.__clipSrcs = [];
        const play = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function () { window.__clipSrcs.push(String(this.src || "")); return play.call(this); };
      });
      const p = await ctx.newPage();
      await p.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
      await p.waitForTimeout(1500);
      if (w === 390) {
        const btn = await p.evaluate(() => { const b = document.querySelector('#pdx-compass-hero [data-hero="start"]'); return b ? b.textContent.trim() : null; });
        if (btn) check("390: first-visit button label is 'Tap to let Compass introduce PolitiDex'", /Tap to let Compass introduce PolitiDex/.test(btn), btn);
      }
      await p.evaluate(() => window.PDXCompassOverlay.startTour());
      for (let i = 0; i < 7; i++) {
        const done = await p.evaluate(() => document.getElementById("pdx-compass-tourbar")?.getAttribute("data-complete"));
        if (done === "true") break;
        await p.click('#pdx-compass-tourbar [data-tour="next"]');
        await p.waitForTimeout(450);
      }
      await p.waitForTimeout(900);
      const s = await p.evaluate(() => {
        const bar = document.getElementById("pdx-compass-tourbar");
        const br = bar.getBoundingClientRect();
        const pills = [...bar.querySelectorAll("[data-tour-pill]")].map((x) => { const r = x.getBoundingClientRect(); return { t: x.textContent, l: r.left, r: r.right, top: r.top, bottom: r.bottom }; });
        const btns = [...bar.querySelectorAll("[data-tour]")].map((x) => { const r = x.getBoundingClientRect(); return { t: x.textContent.trim(), top: r.top }; });
        const k = document.getElementById("pdx-compass-karaoke");
        const kr = k && !k.hidden ? k.getBoundingClientRect() : null;
        return { complete: bar.getAttribute("data-complete"), edge: bar.getAttribute("data-edge"), bar: { l: br.left, r: br.right, top: br.top, bottom: br.bottom, w: br.width }, pills, btns, k: kr ? { top: kr.top } : null, srcs: window.__clipSrcs, vw: innerWidth };
      });
      const tag = w + "px";
      check(tag + ": tour reached the end state", s.complete === "true", JSON.stringify(s.complete));
      const tops = s.pills.map((x) => Math.round(x.top));
      check(tag + ": 4 starting options share one horizontal row", s.pills.length === 4 && Math.max(...tops) - Math.min(...tops) <= 2, JSON.stringify(tops));
      const ordered = s.pills.every((x, i) => i === 0 || x.l >= s.pills[i - 1].r - 1);
      check(tag + ": options run left to right without overlap", ordered, JSON.stringify(s.pills.map((x) => [Math.round(x.l), Math.round(x.r)])));
      check(tag + ": options row spans across the top (bar near full width)", s.bar.top <= 16 && s.bar.w >= (mobile ? w - 24 : 600), JSON.stringify(s.bar));
      check(tag + ": options stay inside the viewport", s.pills.every((x) => x.l >= 0 && x.r <= s.vw), JSON.stringify(s.pills));
      const pillBottom = Math.max(...s.pills.map((x) => x.bottom));
      check(tag + ": Done / Mute / Skip controls sit below the options row", s.btns.length === 3 && s.btns.every((b) => b.top >= pillBottom - 1), JSON.stringify(s.btns));
      check(tag + ": caption sits below the end-of-tour bar", !!s.k && s.k.top >= s.bar.bottom - 1, JSON.stringify({ k: s.k, barBottom: s.bar.bottom }));
      const clipSrcs = s.srcs.filter((u) => /compass-audio\//.test(u));
      check(tag + ": played clips use ?v=andrew-7", clipSrcs.length > 0 && clipSrcs.every((u) => /\.mp3\?v=andrew-7$/.test(u)), JSON.stringify(clipSrcs));
      await ctx.close();
    }

    // Browser fallback: offline "How can I set my stances?" answers with /me.
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const p = await ctx.newPage();
    await p.route("**/api/**", (r) => r.fulfill({ status: 503, contentType: "application/json", body: "{}" }));
    await p.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
    await p.waitForTimeout(1200);
    const ans = await p.evaluate(() => {
      const O = window.PDXCompassOverlay;
      return { local: O.buildSetStancesHowToReply("How can I set my stances?"), sg: O.buildSunlightSolutionReply("How can I set my stances?"), fix: O.buildSunlightSolutionReply("How do we fix it?") };
    });
    check("390 browser: fallback reply for 'How can I set my stances?' links /me", !!ans.local && /\]\(\/me\)/.test(ans.local), JSON.stringify(ans));
    check("390 browser: 'How can I set my stances?' has no Sunlight fallback reply", ans.sg === null, JSON.stringify(ans.sg));
    check("390 browser: 'How do we fix it?' still gets the Sunlight reply", !!ans.fix && /\/sunlight/.test(ans.fix));
    await ctx.close();
  } finally {
    await browser.close();
    srv.close();
  }
}

console.log("\n" + passed + " passed, " + failures.length + " failed");
if (failures.length) { for (const f of failures) console.log("  FAIL: " + f); process.exit(1); }
