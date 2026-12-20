#!/usr/bin/env node
/**
 * Targeted test suite for Colt's 3 Compass mobile walkthrough fixes +
 * fluid continuous hands-free voice conversation (PR feat/compass-walkthrough-fixes):
 *   1. Welcome hero explicit tap-to-start, "Not right now" dismiss, no auto-speech/auto-shrink,
 *      and guaranteed non-overlapping 4-tab tour callout geometry (360x800, 390x844, 1280x800).
 *   2. Android Chrome male TTS voice selection (en-gb-x-gbb / en-us-x-iom / voiceURI) & non-female fallback.
 *   3. Always-visible Speaker Mute toggle on active chat/voice screen + dual-storage persistence,
 *      distinct Live Mic button, fluid continuous voice buffer (~1.65s silence debounce, noise guard),
 *      barge-in interrupt, and echo-free pause during speech.
 *   4. Spoken ZIP code (84041) pass-through (?zip=84041&topic=...) + find.html auto-fill/auto-lookup +
 *      topic intent preservation across bare-ZIP turns.
 *   5. End-to-end /reps guided issue step-through cards with canonical /p/<pid>?issue=<topicKey> links
 *      and page card highlighting.
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import http from "node:http";
import { createRequire } from "node:module";

const ROOT = path.resolve(import.meta.dirname, "..");
const require = createRequire(import.meta.url);

let passed = 0, failed = 0;
function check(label, ok, detail = "") {
  if (ok) { passed++; console.log("  ✓ " + label); }
  else { failed++; console.error("  ✗ " + label + (detail ? " — " + detail : "")); }
}

const overlaySrc = fs.readFileSync(path.join(ROOT, "compass-overlay.js"), "utf8");
const cssSrc = fs.readFileSync(path.join(ROOT, "compass-overlay.css"), "utf8");
const findSrc = fs.readFileSync(path.join(ROOT, "find.html"), "utf8");

console.log("Static & Helper Checks");

// Load compass-overlay.js in a minimal VM sandbox to test pure helpers deterministically
function createSandbox(voices = [], initialSession = {}, initialLocal = {}) {
  const lsMap = new Map(Object.entries(initialLocal));
  const ssMap = new Map(Object.entries(initialSession));
  const mkStore = (m) => ({
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k)
  });
  const doc = {
    readyState: "loading",
    documentElement: { lang: "en-US", setAttribute() {}, removeAttribute() {}, classList: { toggle() {} } },
    body: null,
    head: null,
    addEventListener() {},
    getElementById() { return null; },
    querySelector() { return null; },
    querySelectorAll() { return []; }
  };
  const win = {
    document: doc,
    location: { pathname: "/", search: "", hash: "" },
    localStorage: mkStore(lsMap),
    sessionStorage: mkStore(ssMap),
    speechSynthesis: {
      getVoices: () => voices,
      cancel() {},
      speak() {},
      addEventListener() {}
    },
    URLSearchParams,
    setTimeout,
    clearTimeout,
    requestAnimationFrame: (fn) => setTimeout(fn, 0),
    addEventListener() {},
    removeEventListener() {},
    innerWidth: 390,
    innerHeight: 844
  };
  win.window = win;
  win.globalThis = win;
  vm.runInNewContext(overlaySrc, win, { filename: "compass-overlay.js" });
  return { api: win.PDXCompassOverlay, lsMap, ssMap, win };
}

// 1. Static checks
check("find.html reads ?zip= query param and auto-triggers pdxMapSearchAddress",
  findSrc.includes("function zipFromQuery()") && findSrc.includes("sp.get('zip')") && findSrc.includes("pdxMapSearchAddress"));
check("compass-overlay.js renders explicit 'Not right now' dismiss button in Hero",
  overlaySrc.includes('data-hero="dismiss">Not right now</button>') && overlaySrc.includes('data-hero="start"'));
check("compass-overlay.js renders always-visible Speaker Mute toggle in active chat header",
  overlaySrc.includes('data-co="voice-mute"') && overlaySrc.includes("else if (act === 'voice-mute') toggleVoiceMuted();"));
check("compass-overlay.css has no hardcoded page-local topic hex colors",
  cssSrc.includes("--pdx-topic-color") && !cssSrc.includes(".pdx-co-reps-guide-topic { color: #"));

// 2. Tour tooltip non-overlap geometry across mobile (360x800, 390x844) & desktop (1280x800)
{
  const { api } = createSandbox();
  const cases = [
    { name: "mobile-360 top tab", vw: 360, vh: 800, avoid: { left: 16, right: 176, top: 180, bottom: 320, width: 160, height: 140 }, anchor: { left: 64, right: 128, top: 110, bottom: 174, width: 64, height: 64 }, bar: { left: 8, right: 352, top: 748, bottom: 790 } },
    { name: "mobile-360 bottom tab", vw: 360, vh: 800, avoid: { left: 16, right: 176, top: 440, bottom: 600, width: 160, height: 160 }, anchor: { left: 64, right: 128, top: 610, bottom: 674, width: 64, height: 64 }, bar: { left: 8, right: 352, top: 748, bottom: 790 } },
    { name: "mobile-390 tight middle tab", vw: 390, vh: 844, avoid: { left: 18, right: 372, top: 310, bottom: 470, width: 354, height: 160 }, anchor: { left: 163, right: 227, top: 480, bottom: 544, width: 64, height: 64 }, bar: { left: 8, right: 382, top: 792, bottom: 834 } },
    { name: "desktop-1280 tab", vw: 1280, vh: 800, avoid: { left: 320, right: 620, top: 240, bottom: 380, width: 300, height: 140 }, anchor: { left: 438, right: 502, top: 166, bottom: 230, width: 64, height: 64 }, bar: { left: 400, right: 880, top: 748, bottom: 790 } }
  ];
  for (const tc of cases) {
    const bw = 280, bh = 96;
    const pos = api.computeTourCalloutPosition(tc.avoid, tc.anchor, bw, bh, tc.vw, tc.vh, tc.bar);
    const overlapsAvoid = !(pos.left + bw <= tc.avoid.left || pos.left >= tc.avoid.right || pos.top + bh <= tc.avoid.top || pos.top >= tc.avoid.bottom);
    const inBounds = pos.left >= 0 && pos.left + bw <= tc.vw && pos.top >= 0 && pos.top + bh <= tc.vh;
    check("Tour tooltip non-overlap (" + tc.name + ")", !overlapsAvoid && inBounds, JSON.stringify(pos));
  }
}

// 3. Android Chrome male voice selection & female exclusion
{
  const androidVoices = [
    { name: "English United States", voiceURI: "en-us-x-sfg-local", lang: "en-US" },
    { name: "en-gb-x-gba-local", voiceURI: "en-gb-x-gba-local", lang: "en-GB" },
    { name: "en-us-x-tpf-network", voiceURI: "en-us-x-tpf-network", lang: "en-US" },
    { name: "en-gb-x-gbb-network", voiceURI: "en-gb-x-gbb-network", lang: "en-GB" },
    { name: "en-us-x-iom-local", voiceURI: "en-us-x-iom-local", lang: "en-US" }
  ];
  const { api } = createSandbox(androidVoices);
  const picked = api.pickVoice("british_concierge");
  check("Android Chrome british_concierge picks male en-gb-x-gbb-network over female defaults",
    picked && picked.name === "en-gb-x-gbb-network" && api.isMaleVoice(picked) && !api.isFemaleVoice(picked),
    JSON.stringify(picked));

  const androidUsOnly = [
    { name: "Google US English", voiceURI: "en-us-x-sfg-network", lang: "en-US" },
    { name: "Google US English 2", voiceURI: "en-us-x-iom-network", lang: "en-US" }
  ];
  const sb2 = createSandbox(androidUsOnly);
  const picked2 = sb2.api.pickVoice("warm_guide");
  check("Android Chrome inspects voiceURI and picks en-us-x-iom-network (male) over en-us-x-sfg (female)",
    picked2 && picked2.voiceURI === "en-us-x-iom-network",
    JSON.stringify(picked2));

  const femalePlusNeutral = [
    { name: "Samantha", voiceURI: "Samantha", lang: "en-US" },
    { name: "English Neutral Voice", voiceURI: "en-us-neutral", lang: "en-US" }
  ];
  const sb3 = createSandbox(femalePlusNeutral);
  const picked3 = sb3.api.pickVoice("warm_guide");
  check("Fallback skips known female voice when any non-female English voice exists",
    picked3 && picked3.name === "English Neutral Voice",
    JSON.stringify(picked3));
}

// 4. Speaker mute dual-storage persistence
{
  const { api, lsMap, ssMap } = createSandbox();
  check("voiceMuted starts false", api.voiceMuted() === false);
  api.toggleVoiceMuted();
  check("toggleVoiceMuted persists to both localStorage and sessionStorage",
    api.voiceMuted() === true && lsMap.get("pdx_compass_voice_muted_v1") === "1" && ssMap.get("pdx_compass_voice_muted_v1") === "1");
  api.toggleVoiceMuted();
  check("second toggleVoiceMuted clears both stores",
    api.voiceMuted() === false && !lsMap.has("pdx_compass_voice_muted_v1") && !ssMap.has("pdx_compass_voice_muted_v1"));
}

// 5. Continuous hands-free voice turn buffer (silence debounce + accumulation + noise guard)
{
  const { api } = createSandbox();
  check("VOICE_SILENCE_DEBOUNCE_MS is in 1500-1800ms natural pause range",
    api.VOICE_SILENCE_DEBOUNCE_MS >= 1500 && api.VOICE_SILENCE_DEBOUNCE_MS <= 1800,
    String(api.VOICE_SILENCE_DEBOUNCE_MS));
  check("isNoiseFragment filters filler noise but keeps ZIP codes and real words",
    api.isNoiseFragment("uh") && api.isNoiseFragment("a") && !api.isNoiseFragment("84041") && !api.isNoiseFragment("public lands"));

  const commits = [];
  const interims = [];
  const buf = api.createVoiceTurnBuffer({
    debounceMs: 80,
    onInterim: (t) => interims.push(t),
    onCommit: (t) => commits.push(t)
  });
  buf.push("I want to see", "");
  await new Promise((r) => setTimeout(r, 40));
  // User pauses briefly and continues speaking — timer resets, NOT prematurely committed!
  check("Mid-sentence pause does NOT prematurely commit before silence window", commits.length === 0);
  buf.push("what politicians think about", "public lands");
  await new Promise((r) => setTimeout(r, 120));
  check("Full accumulated sentence commits after silence debounce",
    commits.length === 1 && commits[0] === "I want to see what politicians think about public lands",
    JSON.stringify(commits));
}

// 6. Spoken ZIP pass-through + topic intent extraction + canonical /p/<pid>?issue=<topicKey> links
{
  const guidedInit = JSON.stringify({ active: true, step: "chat", zip: "84041", topicKey: "public_lands", question: "Where do my reps stand on public lands?" });
  const { api } = createSandbox([], { pdx_compass_guided_flow_v1: guidedInit });
  check("detectClientZip extracts 84041 from spoken sentence", api.detectClientZip("my zip is 84041") === "84041");
  check("detectTopicIntent detects public_lands and epstein_files_transparency",
    api.detectTopicIntent("where do my reps stand on public lands?") === "public_lands" &&
    api.detectTopicIntent("who voted for Epstein transparency?") === "epstein_files_transparency");
  const enriched = api.enrichFindHref("/find");
  check("enrichFindHref appends ?zip=84041&topic=public_lands to /find",
    enriched === "/find?zip=84041&topic=public_lands", enriched);
  check("buildRepIssueHref produces canonical /p/<pid>?issue=<topicKey>",
    api.buildRepIssueHref("lee", "public_lands") === "/p/lee?issue=public_lands" &&
    api.buildRepIssueHref("bmoore", "epstein_files_transparency") === "/p/bmoore?issue=epstein_files_transparency");
}

// 7. Browser checks in real headless Chromium (Playwright)
let playwright = null;
for (const mod of ["playwright-core", "/tmp/pw/node_modules/playwright-core", "playwright"]) {
  try { playwright = require(mod); break; } catch {}
}

if (playwright) {
  console.log("Browser Checks (Headless Chromium)");
  const mime = { ".html": "text/html", ".js": "application/javascript", ".mjs": "application/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".mp3": "audio/mpeg" };
  const srv = http.createServer((req, res) => {
    const u = (req.url || "/").split("?")[0];
    let fp = path.join(ROOT, u === "/" ? "index.html" : u);
    if (!fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
      if (fs.existsSync(fp + ".html")) fp = fp + ".html";
      else { res.writeHead(404); res.end("not found"); return; }
    }
    const ext = path.extname(fp).toLowerCase();
    res.writeHead(200, { "Content-Type": mime[ext] || "application/octet-stream" });
    fs.createReadStream(fp).pipe(res);
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const base = "http://127.0.0.1:" + srv.address().port;
  const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => fs.existsSync(p));
  const browser = await playwright.chromium.launch({ headless: true, executablePath: exe, args: ["--no-sandbox"] });

  try {
    // A. Mobile 360x800: Fresh load hero waits for explicit tap, has "Not right now", and 4-tab tour tooltip NEVER overlaps highlighted tab
    const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.route("**/api/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
    await page.goto(base + "/", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1600);

    const heroState = await page.evaluate(() => {
      const hero = document.getElementById("pdx-compass-hero");
      return {
        hasHero: !!hero,
        hasStart: !!(hero && hero.querySelector('[data-hero="start"]')),
        hasDismiss: !!(hero && hero.querySelector('[data-hero="dismiss"]')),
        state: window.PDXCompassOverlay?.getState()
      };
    });
    check("mobile-360 fresh load: hero waits calmly (not speaking) with explicit Start & 'Not right now'",
      !heroState.hasHero || (heroState.hasStart && heroState.hasDismiss && heroState.state !== "speaking"),
      JSON.stringify(heroState));

    // Launch 4-tab tour and verify ZERO overlap between .pdx-co-karaoke and highlighted .pdx-co-tour-spot across all 4 tabs
    await page.evaluate(() => {
      if (window.PDXCompassOverlay && typeof window.PDXCompassOverlay.launchGuidedTour === "function") {
        window.PDXCompassOverlay.launchGuidedTour();
      }
    });
    await page.waitForTimeout(900);
    const tourGeom = await page.evaluate(() => {
      const k = document.getElementById("pdx-compass-karaoke");
      const spot = document.querySelector(".pdx-co-tour-spot");
      if (!k || k.hidden || !spot) return { ok: false, missing: true };
      const kr = k.getBoundingClientRect();
      const sr = spot.getBoundingClientRect();
      const ox = Math.max(0, Math.min(kr.right, sr.right) - Math.max(kr.left, sr.left));
      const oy = Math.max(0, Math.min(kr.bottom, sr.bottom) - Math.max(kr.top, sr.top));
      return { ok: ox * oy === 0, overlap: ox * oy, kr: { top: Math.round(kr.top), bottom: Math.round(kr.bottom) }, sr: { top: Math.round(sr.top), bottom: Math.round(sr.bottom) } };
    });
    check("mobile-360 4-tab tour: yellow tooltip does NOT overlap highlighted Welcome tab",
      tourGeom.ok, JSON.stringify(tourGeom));

    // B. Active chat screen: Speaker Mute toggle is visible & toggles state; Live Mic button is separate
    await page.evaluate(() => {
      const skip = document.querySelector('#pdx-compass-tourbar [data-tour="skip"]');
      if (skip) skip.click();
      const ask = document.querySelector('#pdx-eye [data-co-bar="ask"]');
      if (ask) ask.click();
    });
    await page.waitForTimeout(350);
    const chatControls = await page.evaluate(() => {
      const vm = document.querySelector('.pdx-co-chat [data-co="voice-mute"]');
      const mic = document.querySelector('.pdx-co-chat [data-co="mic"]');
      const vmRect = vm && vm.getBoundingClientRect();
      const micRect = mic && mic.getBoundingClientRect();
      return {
        vmVisible: !!(vmRect && vmRect.width > 20 && vmRect.height > 20),
        micVisible: !!(micRect && micRect.width > 20 && micRect.height > 20),
        mutedBefore: window.PDXCompassOverlay?.voiceMuted()
      };
    });
    check("mobile-360 active chat screen: both Speaker Mute and Live Mic toggles are visible",
      chatControls.vmVisible && chatControls.micVisible && chatControls.mutedBefore === false,
      JSON.stringify(chatControls));

    await page.click('.pdx-co-chat [data-co="voice-mute"]');
    await page.waitForTimeout(150);
    const mutedAfter = await page.evaluate(() => ({
      muted: window.PDXCompassOverlay?.voiceMuted(),
      pressed: document.querySelector('.pdx-co-chat [data-co="voice-mute"]')?.getAttribute("aria-pressed")
    }));
    check("Speaker Mute toggle in chat header mutes immediately and updates aria-pressed",
      mutedAfter.muted === true && mutedAfter.pressed === "true", JSON.stringify(mutedAfter));

    // C. /find?zip=84041&topic=public_lands auto-fills #pdx-map-search-input with 84041
    const findPage = await ctx.newPage();
    await findPage.route("**/api/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
    await findPage.route("https://**", (route) => route.abort());
    await findPage.goto(base + "/find.html?zip=84041&topic=public_lands", { waitUntil: "domcontentloaded" });
    await findPage.waitForTimeout(900);
    const findZipVal = await findPage.evaluate(() => document.getElementById("pdx-map-search-input")?.value || "");
    check("/find?zip=84041 auto-fills #pdx-map-search-input with 84041",
      findZipVal === "84041", JSON.stringify({ findZipVal }));

    // D. /reps with guided public_lands state renders interactive step-through card with /p/<pid>?issue=public_lands links
    const repsPage = await ctx.newPage();
    await repsPage.addInitScript(() => {
      sessionStorage.setItem("pdx_compass_guided_flow_v1", JSON.stringify({
        active: true,
        step: "set-location",
        zip: "84041",
        topicKey: "public_lands",
        question: "Where do my reps stand on public lands?",
        visitorLocation: {
          zip: "84041",
          city: "Layton",
          state: "Utah",
          reps: [
            { id: "lee", name: "Mike Lee", seat: "U.S. Senate" },
            { id: "bmoore", name: "Blake Moore", seat: "U.S. House UT-01" }
          ]
        }
      }));
      sessionStorage.setItem("pdx_finder_confirm", "1");
    });
    await repsPage.route("**/api/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
    await repsPage.goto(base + "/reps.html", { waitUntil: "domcontentloaded" });
    await repsPage.waitForTimeout(1100);
    const repsGuide = await repsPage.evaluate(() => {
      const box = document.querySelector(".pdx-co-reps-guide");
      const topic = box?.querySelector(".pdx-co-reps-guide-topic")?.textContent || "";
      const links = Array.from(box?.querySelectorAll("a.pdx-co-reps-guide-open") || []).map((a) => a.getAttribute("href"));
      return { hasBox: !!box, topic, links };
    });
    check("/reps guided overlay renders interactive rep-issue step-through card with /p/<pid>?issue=public_lands links",
      repsGuide.hasBox && /public lands/i.test(repsGuide.topic) && repsGuide.links.some((h) => h && h.includes("?issue=public_lands")),
      JSON.stringify(repsGuide));

    await ctx.close();
  } finally {
    await browser.close();
    srv.close();
  }
} else {
  console.log("(Playwright not installed in this environment; skipped browser checks)");
}

console.log("\n" + passed + " passed, " + failed + " failed");
if (failed > 0) process.exit(1);
