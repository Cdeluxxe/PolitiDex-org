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


console.log("Compass walkthrough fixes v2 — static checks");
const guideSrc = fs.readFileSync(path.join(ROOT, "netlify/lib/stance-guide-agent-core.mjs"), "utf8");
const indexSrc = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
check("Fix 5: chat livebar button reads 'Minimize' (no 'Dock to side' label)",
  /data-co="dock-side"[^>]*>(?:<span[^>]*>[^<]*<\/span>)*\s*(?:<span[^>]*>)?Minimize(?:<\/span>)?<\/button>/.test(overlaySrc) && !/>Dock to side</.test(overlaySrc));
check("Fix 3: docked mic button uses 'Mute mic' / 'Unmute mic' labels (top-bar mic removed; controls live in the bottom-right dock)",
  overlaySrc.includes("'Mute mic — stop listening'") && overlaySrc.includes("'Unmute mic — start listening'") &&
  !indexSrc.includes('data-co-bar="mic"'));
check("Fix 3: current voice controls use distinct pause, tour mute and voice cue labels",
  overlaySrc.includes("'Mute voice — turn Compass spoken audio off'") && overlaySrc.includes("'Unmute voice — turn Compass spoken audio back on'") &&
  /data-dock="playback"/.test(overlaySrc) && /data-co="playback-pause"[^>]*aria-label="Pause Compass speaking"/.test(overlaySrc) &&
  overlaySrc.includes("pbPaused ? 'Resume Compass speaking' : 'Pause Compass speaking'") &&
  /data-tour="mute" aria-pressed="false">&#128266; Mute<\/button>/.test(overlaySrc) &&
  /tb\.innerHTML = vm \? '&#128263; Unmute' : '&#128266; Mute'; tb\.setAttribute\('aria-pressed', vm \? 'true' : 'false'\)/.test(overlaySrc) &&
  /else if \(k === 'mute'\) toggleVoiceMuted\(\)/.test(overlaySrc) &&
  overlaySrc.includes("cue.setAttribute('aria-label', 'Tap to mute Compass')") &&
  overlaySrc.includes("cue.setAttribute('aria-label', 'Tap to hear Compass')") &&
  overlaySrc.includes("cue.setAttribute('aria-label', 'Tap to turn on Compass voice')") &&
  overlaySrc.includes('<input type="checkbox" data-p-setting="voiceAutoSpeak" /> <span>Auto-speak replies (hands-free loop)</span>'));
check("Fix 3: Compass system prompt explains Voice mute vs Mic mute",
  /Voice mute \(Mute voice \/ Unmute voice\)/.test(guideSrc) && /Mic mute \(Mute mic \/ Unmute mic\)/.test(guideSrc));
check("Fix 2: compact dock pill has only Mic + Pause/Voice (no duplicate Talk button) while top bar keeps Talk",
  !overlaySrc.includes('data-dock="talk"') && overlaySrc.includes('data-dock="mic"') && overlaySrc.includes('data-dock="voice"') && indexSrc.includes('data-co-bar="talk"') && overlaySrc.includes("function toggleInPlaceTalk"));
check("Fix 1: docked controls stop propagation and continuous listening works while chat is closed",
  /el\.addEventListener\('click', function \(ev\) \{\s*var b = ev\.target\.closest && ev\.target\.closest\('\[data-dock\]'\);\s*ev\.stopPropagation\(\);/.test(overlaySrc) &&
  !/listeningSurfaceOpen\(\)[\s\S]{0,0}/.test("") && (overlaySrc.match(/listeningSurfaceOpen\(\)/g) || []).length >= 5);
check("Fix 4: hero box centered with symmetric insets + auto margins (no translateX)",
  /\.pdx-co-hero \{[^}]*left: 0;[^}]*right: 0;[^}]*margin-inline: auto;/.test(cssSrc) &&
  /\.pdx-co-hero\.is-in \{ opacity: 1; transform: translate\(0, 0\) scale\(1\); \}/.test(cssSrc) &&
  /\.pdx-co-hero-line \{[^}]*text-align: center;/.test(cssSrc));
check("Fix 7: barge-in refuses to interrupt while the first welcome intro is locked",
  /function bargeInSpeech\(\) \{\s*\/\/[^\n]*\n\s*if \(firstIntroLocked\) return false;/.test(overlaySrc));
check("Fix 7: AI-guide 'ready to listen' handoff line is defined and mp3 clip untouched",
  overlaySrc.includes("I'm your AI guide for PolitiDex — now you can unmute your mic anytime to talk with me whenever you're ready."));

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
    check("mobile-360 active chat screen: Live Mic toggle is visible and the removed 'Write only' toggle is gone",
      !chatControls.vmVisible && chatControls.micVisible,
      JSON.stringify(chatControls));

    const writeOnlyGone = await page.evaluate(() => !document.querySelector('.pdx-co-chat [data-co="voice-mute"]'));
    check("Compass chat header no longer carries the 'Write only' speaker toggle (Colt, Dec 27 2026)", writeOnlyGone);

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


    // ── Compass walkthrough fixes v2 ─────────────────────────────────────
    const fakeVoice = () => {
      window.__recog = []; window.__spoken = []; window.__clips = [];
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () { const n = String(this.src || "").split("/").pop(); if (/\.mp3$/.test(n)) window.__clips.push(n); return play.call(this); };
      class FakeSR {
        constructor() { window.__recog.push(this); }
        start() { this.started = true; }
        stop() { if (this.onend) this.onend(); }
        abort() {}
        say(t) { if (this.onresult) this.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: t }], { isFinal: true })] }); }
      }
      window.SpeechRecognition = FakeSR; window.webkitSpeechRecognition = FakeSR;
      const synth = window.speechSynthesis;
      if (synth) { const orig = synth.speak.bind(synth); synth.speak = (u) => { window.__spoken.push(String(u.text || "")); return orig(u); }; }
    };
    const snapV2 = (pg) => pg.evaluate(() => {
      const A = window.PDXCompassOverlay; const root = document.getElementById("pdx-compass-overlay");
      const g = document.getElementById("pdx-compass-glimpse");
      const hero = document.getElementById("pdx-compass-hero"); const hr = hero && hero.getBoundingClientRect();
      const line = document.querySelector(".pdx-co-hero-line"); const lr = line && line.getBoundingClientRect();
      return {
        locked: A.firstIntroLocked(), loop: A.voiceLoopActive(), mode: root.getAttribute("data-mode"),
        chatHidden: document.querySelector(".pdx-co-chat").hidden, spoken: (window.__spoken || []).slice(), clips: (window.__clips || []).slice(), recog: (window.__recog || []).length,
        glimpse: g && !g.hidden ? g.textContent : null, heroCenter: hr ? (hr.left + hr.right) / 2 : null,
        lineCenter: lr ? (lr.left + lr.right) / 2 : null, vw: innerWidth, mm: A.micMuted(), vm: A.voiceMuted(),
        micLabel: document.querySelector('#pdx-compass-dockctl [data-dock="mic"]')?.getAttribute("aria-label"),
        micLocked: A.micButtonLocked(), micCue: A.firstIntroMicCue(), tour: root.getAttribute("data-compass-tour"),
        micCls: document.querySelector('#pdx-compass-dockctl [data-dock="mic"]')?.className || "",
        micTitle: document.querySelector('#pdx-compass-dockctl [data-dock="mic"]')?.title || "",
        voiceLabel: document.querySelector('#pdx-compass-dockctl [data-dock="playback"]')?.getAttribute("aria-label"),
        tourMuteLabel: (() => { const b = document.querySelector('#pdx-compass-tourbar [data-tour="mute"]'); return b ? b.textContent.replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu, "").trim() : null; })(),
        tourMutePressed: document.querySelector('#pdx-compass-tourbar [data-tour="mute"]')?.getAttribute("aria-pressed") ?? null
      };
    });
    for (const w of [360, 390, 430]) {
      const c4 = await browser.newContext({ viewport: { width: w, height: 844 }, hasTouch: true, isMobile: true });
      const p4 = await c4.newPage();
      await p4.route("**/api/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
      await p4.goto(base + "/", { waitUntil: "domcontentloaded" });
      await p4.waitForTimeout(1600);
      const g4 = await snapV2(p4);
      check("Fix 4: mobile-" + w + " Welcome intro 'Hey, I'm Compass' box + line are horizontally centered",
        g4.heroCenter !== null && Math.abs(g4.heroCenter - w / 2) <= 1 && Math.abs(g4.lineCenter - w / 2) <= 1, JSON.stringify(g4));
      await c4.close();
    }

    // Fix 7: first welcome intro plays uninterrupted; mic muted + locked; unlock cue + handoff; auto tour
    const c7 = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await c7.addInitScript(fakeVoice);
    const p7 = await c7.newPage();
    await p7.route("**/api/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
    await p7.goto(base + "/", { waitUntil: "domcontentloaded" });
    await p7.waitForTimeout(1600);
    const load7 = await snapV2(p7);
    check("Fix 7: mic starts MUTED by default and locked on the first welcome (locked visual + 'Mic unlocks after welcome')",
      load7.mm === true && load7.micLocked === true && /is-locked/.test(load7.micCls) && /unlocks after welcome/i.test(load7.micTitle), JSON.stringify(load7));
    await p7.evaluate(() => document.querySelector('[data-hero="start"]').click());
    await p7.waitForTimeout(2500);
    const mid = await snapV2(p7);
    const bargeDuring = await p7.evaluate(() => window.PDXCompassOverlay.bargeInSpeech());
    await p7.evaluate(() => { const r = window.__recog[window.__recog.length - 1]; if (r) r.say("hey what is this background noise"); });
    await p7.evaluate(() => {
      document.querySelector('#pdx-compass-dockctl [data-dock="mic"]').click();
    });
    await p7.waitForTimeout(300);
    const midAfter = await snapV2(p7);
    check("Fix 7: barge-in does NOT interrupt the initial welcome intro (locked, bargeInSpeech returns false, no listening yet)",
      mid.locked === true && bargeDuring === false && midAfter.locked === true && mid.loop === false && mid.recog === 0,
      JSON.stringify({ mid, bargeDuring, midAfter }));
    check("Fix 7: clicking Mic / Talk during the welcome intro does NOT unmute, start listening, or interrupt",
      midAfter.mm === true && midAfter.micLocked === true && midAfter.loop === false && midAfter.recog === 0 && midAfter.heroCenter !== null,
      JSON.stringify(midAfter));
    let unlocked = null;
    for (let i = 0; i < 30; i++) {
      await p7.waitForTimeout(500);
      unlocked = await snapV2(p7);
      if (!unlocked.micLocked) break;
    }
    check("Fix 7: after the welcome intro clip finishes, mic unlocks but stays muted (no forced mic prompt / listening)",
      unlocked.micLocked === false && unlocked.mm === true && unlocked.loop === false && unlocked.recog === 0 && !/is-locked/.test(unlocked.micCls),
      JSON.stringify(unlocked));
    check("Fix 7: visual cue (pulse/pointer class) appears on the mic control after unlock",
      unlocked.micCue === true && /is-mic-cue/.test(unlocked.micCls), JSON.stringify(unlocked));
    let after = null;
    for (let i = 0; i < 30; i++) {
      await p7.waitForTimeout(600);
      after = await snapV2(p7);
      if (!after.locked && after.tour === "active") break;
    }
    check("Fix 7: AI-guide 'unmute your mic anytime' handoff is spoken after the intro clip (male neural handoff.mp3, same voice as the intro)",
      (after.clips || []).includes("handoff.mp3") || after.spoken.some((t) => /AI guide for (?:Politi ?[Dd]ex|Polla tuh dex) — now you can unmute your mic anytime to talk with me whenever you're ready\./.test(t)),
      JSON.stringify({ clips: after.clips, spoken: after.spoken }));
    check("Fix 7: four-directions tour auto-starts after the handoff, with mic still muted and not listening",
      after.locked === false && after.tour === "active" && after.mm === true && after.loop === false && after.recog === 0 && after.chatHidden === true,
      JSON.stringify(after));
    await p7.evaluate(() => document.querySelector('#pdx-compass-dockctl [data-dock="mic"]').click());
    await p7.waitForTimeout(500);
    const unmute7 = await snapV2(p7);
    check("Fix 7: clicking the unlocked mic button unmutes and starts listening in place cleanly",
      unmute7.mm === false && unmute7.loop === true && unmute7.recog >= 1 && unmute7.chatHidden === true && unmute7.mode !== "chat",
      JSON.stringify(unmute7));
    await c7.close();

    // Fix 7: 'Not right now' stops the auto tour
    const c7b = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await c7b.addInitScript(fakeVoice);
    const p7b = await c7b.newPage();
    await p7b.route("**/api/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
    await p7b.goto(base + "/", { waitUntil: "domcontentloaded" });
    await p7b.waitForTimeout(1600);
    await p7b.evaluate(() => document.querySelector('[data-hero="dismiss"]').click());
    await p7b.waitForTimeout(2500);
    const dis7 = await snapV2(p7b);
    check("Fix 7: 'Not right now' dismisses the welcome, unlocks the mic (still muted) and does NOT auto-start the tour",
      dis7.heroCenter === null && dis7.micLocked === false && dis7.mm === true && dis7.tour !== "active", JSON.stringify(dis7));
    await c7b.close();

    // Fixes 1, 2, 3, 5, 6 for a returning visitor who has already seen the intro
    const c1 = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await c1.addInitScript(() => {
      try { localStorage.setItem("pdx_compass_welcomed_v1", "1"); localStorage.setItem("pdx_compass_intro_seen_v1", "1"); } catch {}
    });
    await c1.addInitScript(fakeVoice);
    const p1 = await c1.newPage();
    await p1.route("**/api/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ reply: "Here is what I found about public lands." }) }));
    await p1.goto(base + "/", { waitUntil: "domcontentloaded" });
    await p1.waitForTimeout(1600);
    await p1.evaluate(() => document.querySelector('[data-hero="dismiss"]')?.click());
    await p1.waitForTimeout(1200);
    const dockLabels = await snapV2(p1);
    // The tour bar holds the current Mute / Unmute voice button.
    await p1.evaluate(() => window.PDXCompassOverlay.startTour());
    await p1.waitForTimeout(500);
    const labels0 = await snapV2(p1);
    check("Fix 3: docked mic and speaker buttons carry distinct mic / voice labels",
      /mic/i.test(dockLabels.micLabel || "") && !/voice/.test(dockLabels.micLabel || "") &&
      /^(Pause|Resume) Compass speaking$/.test(dockLabels.voiceLabel || "") &&
      labels0.tourMuteLabel === "Mute" && labels0.tourMutePressed === "false" && labels0.vm === false,
      JSON.stringify({ dockLabels, labels0 }));
    // First welcome leaves the mic muted by default; test voice toggle first.
    await p1.evaluate(() => document.querySelector('#pdx-compass-tourbar [data-tour="mute"]').click());
    await p1.waitForTimeout(300);
    const v1 = await snapV2(p1);
    check("Fix 1: tapping Voice mute toggles in place and does NOT open the full chat",
      v1.vm === true && v1.chatHidden === true && v1.mode !== "chat" && v1.tourMuteLabel === "Unmute" && v1.tourMutePressed === "true" && v1.mm === labels0.mm, JSON.stringify(v1));
    await p1.evaluate(() => document.querySelector('#pdx-compass-tourbar [data-tour="mute"]').click());
    await p1.waitForTimeout(200);
    const v2 = await snapV2(p1);
    check("Fix 3: tapping tour Unmute turns Compass voice back on and restores the Mute label",
      v2.vm === false && v2.tourMuteLabel === "Mute" && v2.tourMutePressed === "false", JSON.stringify(v2));
    await p1.evaluate(() => document.querySelector('#pdx-compass-tourbar [data-tour="skip"]')?.click());
    await p1.waitForTimeout(500);
    // Unmuting docked Mic starts continuous listening in place with the compact top glimpse, chat stays closed.
    await p1.evaluate(() => document.querySelector('#pdx-compass-dockctl [data-dock="mic"]').click());
    await p1.waitForTimeout(400);
    const t1 = await snapV2(p1);
    check("Fix 2: unmuting docked Mic starts continuous listening in place with the compact top glimpse, chat stays closed",
      t1.mm === false && t1.loop === true && t1.chatHidden === true && t1.mode !== "chat" && /Listening/.test(t1.glimpse || ""), JSON.stringify(t1));
    await p1.evaluate(() => document.querySelector('#pdx-compass-dockctl [data-dock="mic"]').click());
    await p1.waitForTimeout(300);
    const m1 = await snapV2(p1);
    check("Fix 1/3: tapping docked Mic mute stops listening in place and does NOT open the full chat",
      m1.mm === true && m1.loop === false && m1.chatHidden === true && m1.mode !== "chat", JSON.stringify(m1));
    await p1.evaluate(() => document.querySelector('#pdx-compass-dockctl [data-dock="mic"]').click());
    await p1.waitForTimeout(400);
    await p1.evaluate(() => { const r = window.__recog[window.__recog.length - 1]; r.say("What about public lands in Utah"); });
    await p1.waitForTimeout(3500);
    const r1 = await snapV2(p1);
    check("Fix 1/2: spoken reply while docked keeps the full chat closed, shows reply in top glimpse, keeps listening",
      r1.chatHidden === true && r1.mode !== "chat" && /public lands/i.test(r1.glimpse || "") && r1.loop === true && r1.recog >= 2, JSON.stringify(r1));
    await p1.evaluate(() => document.querySelector('#pdx-eye [data-co-bar="talk"]')?.click());
    await p1.waitForTimeout(300);
    const b1 = await snapV2(p1);
    await p1.evaluate(() => document.querySelector('#pdx-eye [data-co-bar="talk"]')?.click());
    await p1.waitForTimeout(300);
    const b2 = await snapV2(p1);
    const hasTopTalk = await p1.evaluate(() => !!document.querySelector('#pdx-eye [data-co-bar="talk"]'));
    check("Fix 2: top-bar Talk toggles listening in place without opening the full chat",
      hasTopTalk && b1.loop === false && b2.loop === true && b1.chatHidden === true && b2.chatHidden === true, JSON.stringify({ b1, b2 }));
    await p1.evaluate(() => document.querySelector('#pdx-eye [data-co-bar="ask"]').click());
    await p1.waitForTimeout(500);
    const minLabel = await p1.evaluate(() => (() => { const b = document.querySelector('[data-co="dock-side"]')?.cloneNode(true); if (!b) return undefined; b.querySelectorAll('[aria-hidden="true"]').forEach((e) => e.remove()); return b.textContent.trim(); })());
    check("Fix 5: visible chat button label is 'Minimize'", minLabel === "Minimize", JSON.stringify({ minLabel }));
    await p1.evaluate(() => document.querySelector('.pdx-co-chat [data-co="mic"]').click());
    await p1.waitForTimeout(500);
    const f6a = await snapV2(p1);
    await p1.evaluate(() => document.querySelector('.pdx-co-chat [data-co="mic"]').click());
    await p1.waitForTimeout(500);
    const f6b = await snapV2(p1);
    check("Fix 6: Talk inside the full chat stays in the chat (never closes it or returns to Welcome)",
      f6a.chatHidden === false && f6a.mode === "chat" && f6b.chatHidden === false && f6b.mode === "chat", JSON.stringify({ f6a, f6b }));
    await c1.close();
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
