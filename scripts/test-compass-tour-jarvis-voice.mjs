#!/usr/bin/env node
/**
 * PD-597: Compass Jarvis voice, single-word PolitiDex pronunciation, and mobile fixes:
 * 1. Intro -> handoff -> 4-tab tour -> outro play pre-rendered en-US-AndrewNeural MP3s (0 speechSynthesis).
 * 2. Compact dock pop-up has only 2 buttons (Mic mute/unmute + Pause/Resume; no duplicate Talk button).
 *    Muting the mic NEVER stops/cancels Compass while thinking or speaking; Pause pauses Compass.
 * 3. Post-mic AI reply reliably speaks via speechSynthesis (resumes paused synth, avoids cancel+speak race)
 *    and shows readable reply text in the compact glimpse.
 * 4. Expanded chat panel prevents rapid SpeechRecognition restart flashing loops (circuit breaker)
 *    and stops visualViewport scroll thrashing.
 * 5. Voice navigation command ("Take me to where I can set my stances") auto-commits and navigates to /me.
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

const js = read("compass-overlay.js");
console.log("Static checks");
const handoffFn = (js.match(/function speakFirstIntroHandoff\(\) \{[\s\S]*?\n  \}\n/) || [""])[0];
check("handoff plays the pre-rendered male neural clip handoff.mp3", /playClip\('handoff'/.test(handoffFn));
check("handoff does not call speechSynthesis directly (only the clip-failure fallback may)", !/speechSynthesis\.speak/.test(handoffFn));
check("handoff fallback (clip failed) still prefers a male voice and en-US", /function speakFirstIntroHandoffFallback/.test(js) && /speakFirstIntroHandoffFallback[\s\S]*?pickVoice\(/.test(js));
check("handoff clip text keeps visible 'PolitiDex'", /'handoff': "I'm your AI guide for PolitiDex — now you can unmute your mic anytime/.test(js));
for (const k of ["intro", "handoff", "tour-record", "tour-ballot", "tour-people", "tour-district", "tour-outro"]) {
  const f = path.join(ROOT, "assets/compass-audio/" + k + ".mp3");
  const buf = fs.existsSync(f) ? fs.readFileSync(f) : Buffer.alloc(0);
  check("clip " + k + ".mp3 exists and is a valid MP3", buf.length > 4000 && (buf.slice(0, 3).toString() === "ID3" || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)), buf.length + " bytes");
}
check("tour steps still narrate with the male neural clips", /playClip\(key, \{/.test(js) && /tourSpeak\(step\.clip/.test(js));
check("compact dock pill has no duplicate data-dock=\"talk\" button", !js.includes('data-dock="talk"') && js.includes('data-dock="mic"') && js.includes('data-dock="voice"'));
check("Pause/Resume helpers exist and are exported", /function toggleCompassPause/.test(js) && /toggleCompassPause: toggleCompassPause/.test(js));

// vm: pronunciation & navigation intent helpers
{
  const stubDoc = { readyState: "loading", documentElement: { classList: { toggle() {} }, setAttribute() {}, removeAttribute() {} }, addEventListener() {}, getElementById() { return null; }, querySelector() { return null; } };
  const win = { document: stubDoc, location: { pathname: "/about.html", search: "", hash: "" }, addEventListener() {}, CustomEvent: class {} };
  vm.createContext(win);
  vm.runInContext(js, win);
  const f = win.PDXCompassOverlay.formatForSpeech;
  check("pronunciation: 'Welcome to PolitiDex.' is spoken as 'Welcome to Po-lit-e-Dex.'", f("Welcome to PolitiDex.") === "Welcome to Po-lit-e-Dex.", f("Welcome to PolitiDex."));
  check("pronunciation: handoff line is spoken as Po-lit-e-Dex", f("I'm your AI guide for PolitiDex — now you can unmute your mic anytime to talk with me whenever you're ready.") === "I'm your AI guide for Po-lit-e-Dex — now you can unmute your mic anytime to talk with me whenever you're ready.");
  check("pronunciation: every variant is spoken as Colt's pick 'Po-lit-e-Dex'", !/Polla tuh|Politi dex|Politidex/.test(f("PolitiDex and Politidex and Politi Dex")) && f("PolitiDex and Politidex and Politi Dex") === "Po-lit-e-Dex and Po-lit-e-Dex and Po-lit-e-Dex", f("PolitiDex and Politidex and Politi Dex"));
  check("pronunciation: links still stripped", f("See [Mike Lee](/p/lee) on PolitiDex") === "See Mike Lee on Po-lit-e-Dex");
  const male = win.PDXCompassOverlay.pickVoice;
  win.speechSynthesis = { getVoices: () => [{ name: "Google UK English Female", lang: "en-GB" }, { name: "Microsoft Andrew Online (Natural) - English (United States)", lang: "en-US" }] };
  check("voice fallback: Andrew (Jarvis-style US male) beats Google UK English Female", /Andrew/.test((male("british_concierge") || {}).name || ""));

  const nav = win.PDXCompassOverlay.detectClientNavigationIntent;
  const stNav = nav("Take me to where I can set my stances");
  check("navigation intent: 'Take me to where I can set my stances' -> /me", stNav && stNav.route === "/me" && stNav.tile === "join", JSON.stringify(stNav));
  check("navigation intent: non-navigation question returns null", nav("How often does Donald Trump vote on government transparency?") === null);
}

// Browser: real mobile checks (390x844)
let chromium = null;
for (const p of ["playwright-core", "/tmp/pw/node_modules/playwright-core", "playwright"]) {
  try { chromium = require(p).chromium; break; } catch {}
}
const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => fs.existsSync(p));
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".woff2": "font/woff2", ".mp3": "audio/mpeg" };

async function browserChecks() {
  if (!chromium || !exe) { check("browser checks available (playwright-core + Chrome)", false); return; }
  console.log("Browser checks (mobile 390x844)");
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
    // 1. Intro -> handoff -> 4-tab tour -> outro clips + compact dock 2 buttons + Pause/Resume
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript(() => {
      window.__clips = []; window.__spoken = [];
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () { const n = String(this.src || "").split("/").pop().split("?")[0]; if (/\.mp3$/.test(n)) window.__clips.push(n); return play.call(this); };
      const synth = window.speechSynthesis;
      if (synth) { const orig = synth.speak.bind(synth); synth.speak = (u) => { if (String(u.text || "").trim()) window.__spoken.push(String(u.text || "")); return orig(u); }; }
    });
    const p = await ctx.newPage();
    await p.route("**/api/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
    await p.goto(base + "/", { waitUntil: "domcontentloaded" });
    await p.waitForSelector('#pdx-compass-hero [data-hero="start"]', { timeout: 15000 });
    await p.tap('#pdx-compass-hero [data-hero="start"]');
    let st = null;
    for (let i = 0; i < 140; i++) {
      await p.waitForTimeout(500);
      st = await p.evaluate(() => ({
        clips: window.__clips.slice(),
        spoken: window.__spoken.slice(),
        tour: document.getElementById("pdx-compass-overlay").getAttribute("data-compass-tour"),
        dockBtns: Array.from(document.querySelectorAll("#pdx-compass-dockctl button")).map((b) => b.getAttribute("data-dock"))
      }));
      if (st.clips.includes("tour-outro.mp3")) break;
    }
    const seq = st.clips.filter((c, i, a) => a.indexOf(c) === i);
    const iIntro = st.clips.indexOf("intro.mp3"), iHand = st.clips.indexOf("handoff.mp3"), iRec = st.clips.indexOf("tour-record.mp3");
    check("intro plays the male neural intro.mp3", iIntro !== -1, JSON.stringify(st));
    check("handoff after the intro plays handoff.mp3 (same Jarvis voice)", iHand > iIntro && iIntro !== -1, JSON.stringify(st));
    check("handoff is NOT spoken by browser speechSynthesis", !st.spoken.some((t) => /AI guide for/.test(t)), JSON.stringify(st.spoken));
    check("no browser speechSynthesis voice is used anywhere in intro → handoff → tour", st.spoken.length === 0, JSON.stringify(st.spoken));
    check("four-tab tour follows the handoff with the male neural tour clips", iRec > iHand && ["tour-ballot.mp3", "tour-people.mp3", "tour-district.mp3"].every((c) => st.clips.includes(c)), JSON.stringify(seq));
    check("compact dock pop-up has 4 clean controls (mic + end session + playback pause/resume + tuck), no redundant voice mute or duplicate talk button", JSON.stringify(st.dockBtns) === JSON.stringify(["mic", "pause", "playback", "tuck"]), JSON.stringify(st.dockBtns));
    const visible = await p.evaluate(() => document.body.innerText);
    check("visible UI text never shows phonetic respelling", !/Polla tuh|Polituh/i.test(visible));
    await ctx.close();

    // 2. Bugs 2, 3, 4, 5 + Mute vs Pause spec in mobile browser with mocked SpeechRecognition & speechSynthesis
    const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await ctx2.addInitScript(() => {
      window.__recogs = [];
      window.__ttsCalls = [];
      window.__andrewPlays = [];
      const origPlay = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () { if (/^blob:/.test(this.src || "")) { window.__andrewPlays.push(this.src); window.__andrewEl = this; } return origPlay.apply(this, arguments); };
      window.__ttsResumes = 0;
      window.__ttsCancels = 0;
      window.__ttsPauses = 0;
      window.__navigated = [];
      window.__pdxNavigate = (url) => { window.__navigated.push(url); };
      window.__rapidFailMode = false;

      const fakeSynth = {
        speaking: false,
        pending: false,
        paused: true, // simulate Android Chrome leaving synth paused after mic focus
        getVoices() { return [{ name: "Microsoft Andrew Online (Natural) - English (United States)", lang: "en-US" }]; },
        addEventListener() {},
        resume() { this.paused = false; window.__ttsResumes++; },
        pause() { this.paused = true; window.__ttsPauses++; },
        cancel() { this.speaking = false; this.pending = false; window.__ttsCancels++; },
        speak(u) {
          if (!String(u.text || "").trim()) return;
          this.speaking = true;
          window.__ttsCalls.push({ text: String(u.text || ""), pausedAtSpeak: this.paused });
          if (typeof u.onstart === "function") u.onstart();
          setTimeout(() => {
            this.speaking = false;
            if (typeof u.onend === "function") u.onend();
          }, 500);
        }
      };
      Object.defineProperty(window, "speechSynthesis", { value: fakeSynth, configurable: true });
      window.SpeechSynthesisUtterance = function (text) { this.text = text; this.volume = 1; this.rate = 1; this.pitch = 1; };

      window.SpeechRecognition = function () {
        this.start = () => {
          window.__recogs.push(this);
          if (window.__rapidFailMode) {
            setTimeout(() => { if (typeof this.onend === "function") this.onend(); }, 30);
          }
        };
        this.stop = () => { if (typeof this.onend === "function") this.onend(); };
        this.abort = () => {};
        this.emitFinal = (txt) => {
          if (typeof this.onresult === "function") {
            const r = [{ transcript: txt }];
            r.isFinal = true;
            this.onresult({ resultIndex: 0, results: [r] });
          }
          // Mobile Chrome often fires onend right after a final speech result
          if (typeof this.onend === "function") this.onend();
        };
      };
    });
    const p2 = await ctx2.newPage();
    const longTrumpReply = "Donald Trump isn't a member of Congress, so he doesn't cast floor votes like a senator or House representative. Instead, PolitiDex tracks his executive actions, bill signings, vetoes, and public policy stances on government transparency.";
    const andrewTtsCalls = [];
    const andrewMp3 = fs.readFileSync(path.join(ROOT, "assets/compass-audio/handoff.mp3"));
    await p2.route("**/api/**", (r) => {
      // Compass fix #4: live replies are fetched from /api/compass-tts (Andrew neural voice).
      if (/compass-tts/.test(r.request().url())) { andrewTtsCalls.push(decodeURIComponent(r.request().url().split("text=")[1] || "")); return r.fulfill({ status: 200, contentType: "audio/mpeg", body: andrewMp3 }); }
      return r.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ reply: longTrumpReply, mode: "frontier" })
      });
    });
    await p2.goto(base + "/", { waitUntil: "domcontentloaded" });
    await p2.waitForSelector('[data-hero="dismiss"]', { timeout: 15000 });
    await p2.evaluate(() => document.querySelector('[data-hero="dismiss"]').click());
    await p2.waitForTimeout(400);

    // Bug 3: Voice question -> AI reply MUST speak out loud (resumes paused synth) & show readable glimpse
    await p2.evaluate(() => document.querySelector('#pdx-compass-dockctl [data-dock="mic"]').click());
    await p2.waitForTimeout(250);
    await p2.evaluate(() => {
      const r = window.__recogs[window.__recogs.length - 1];
      r.emitFinal("I want to know how often Donald Trump votes on government transparency");
    });
    await p2.waitForTimeout(2100);
    const b3 = await p2.evaluate(() => ({
      ttsCalls: window.__ttsCalls.slice(),
      andrewAudio: window.__andrewPlays.slice(),
      resumes: window.__ttsResumes,
      glimpse: document.getElementById("pdx-compass-glimpse")?.textContent || ""
    }));
    check("Bug 3: post-mic AI reply speaks out loud in Andrew's neural voice via /api/compass-tts", andrewTtsCalls.some((t) => /Donald Trump isn't a member of Congress/.test(t)) && b3.andrewAudio.length >= 1 && b3.ttsCalls.length === 0, JSON.stringify({ andrewTtsCalls, b3 }));
    check("Bug 3: compact reply glimpse is readable (>180 chars, not chopped at 2 lines)", b3.glimpse.length > 180 && /vetoes/.test(b3.glimpse), b3.glimpse);

    // Mute vs Pause spec: muting mic while Compass is speaking MUST NOT stop/cancel Compass; Pause MUST pause it
    const muteVsPause = await p2.evaluate(async () => {
      const api = window.PDXCompassOverlay;
      window.__ttsCancels = 0;
      window.__ttsPauses = 0;
      // Ensure mic starts unmuted
      if (api.micMuted()) api.toggleMicMuted();
      const playsBeforeSpeak = window.__andrewPlays.length;
      api.speak("Compass is speaking a full explanation about government transparency and voting records.");
      const andrewSpeaking = () => Array.from([]).length === 0 && window.__andrewEl ? (!window.__andrewEl.paused && !window.__andrewEl.ended) : false;
      // Wait until the reply is actually playing; an acknowledgement may finish first.
      const speakDeadline = Date.now() + 10000;
      while (Date.now() < speakDeadline && !(api.getState() === "speaking" && (window.speechSynthesis.speaking || (window.__andrewPlays.length > playsBeforeSpeak && andrewSpeaking())))) {
        await new Promise((r) => setTimeout(r, 50));
      }
      const stateBeforeMute = api.getState();
      const speakingBeforeMute = window.speechSynthesis.speaking || andrewSpeaking(); // fix #4: replies play Andrew audio
      // Mute the user's mic while Compass is speaking!
      api.toggleMicMuted();
      const micMutedAfter = api.micMuted();
      const stateAfterMute = api.getState();
      const speakingAfterMute = window.speechSynthesis.speaking || andrewSpeaking();
      const cancelsAfterMute = window.__ttsCancels;
      // Now tap Pause!
      api.toggleCompassPause();
      const pausedAfterPause = api.isCompassPaused();
      const pausesAfterPause = window.__ttsPauses + (window.__andrewEl && window.__andrewEl.paused ? 1 : 0);
      api.toggleCompassPause(); // resume
      return { stateBeforeMute, speakingBeforeMute, micMutedAfter, stateAfterMute, speakingAfterMute, cancelsAfterMute, pausedAfterPause, pausesAfterPause };
    });
    check("Mute vs Pause: muting user mic while Compass is speaking does NOT stop or cancel Compass", muteVsPause.stateBeforeMute === "speaking" && muteVsPause.speakingBeforeMute === true && muteVsPause.micMutedAfter === true && muteVsPause.stateAfterMute === "speaking" && muteVsPause.speakingAfterMute === true && muteVsPause.cancelsAfterMute === 0, JSON.stringify(muteVsPause));
    check("Mute vs Pause: Pause button pauses Compass playback cleanly", muteVsPause.pausedAfterPause === true && muteVsPause.pausesAfterPause >= 1, JSON.stringify(muteVsPause));

    // Bug 4: Expanded chat panel + rapid empty SpeechRecognition onend -> circuit breaker stops flashing loop
    await p2.evaluate(async () => {
      const api = window.PDXCompassOverlay;
      await new Promise((r) => setTimeout(r, 600));
      // Open expanded chat drawer
      document.querySelector('#pdx-eye-compass-btn')?.click();
      await new Promise((r) => setTimeout(r, 150));
      window.__recogs.length = 0;
      window.__rapidFailMode = true;
      // Fix #5/#6 single-tap flow: one mic tap unmutes AND starts listening.
      // (The old setup unmuted first and then tapped again, which now stops it.)
      if (!api.micMuted() && api.voiceLoopActive()) api.toggleMicMuted();
      document.querySelector('[data-co="mic"]')?.click();
    });
    await p2.waitForTimeout(3800);
    const b4 = await p2.evaluate(() => ({
      recogCount: window.__recogs.length,
      voiceLoop: window.PDXCompassOverlay.voiceLoopActive(),
      logText: document.querySelector(".pdx-co-log")?.textContent || ""
    }));
    check("Bug 4: rapid empty SpeechRecognition onend trips circuit breaker (<= 4 starts, stops flashing loop)", b4.recogCount >= 1 && b4.recogCount <= 4 && b4.voiceLoop === false && /Mic paused/i.test(b4.logText), JSON.stringify(b4));

    // Bug 5: Voice navigation command ("Take me to where I can set my stances") auto-commits and navigates to /me
    await p2.evaluate(() => {
      window.__rapidFailMode = false;
      window.__navigated.length = 0;
      if (window.PDXCompassOverlay.micMuted()) window.PDXCompassOverlay.toggleMicMuted();
      document.querySelector('[data-co="mic"]')?.click();
    });
    await p2.waitForTimeout(200);
    await p2.evaluate(() => {
      const r = window.__recogs[window.__recogs.length - 1];
      r.emitFinal("Take me to where I can set my stances");
    });
    await p2.waitForTimeout(3400);
    const b5 = await p2.evaluate(() => ({
      navigated: window.__navigated.slice(),
      logText: document.querySelector(".pdx-co-log")?.textContent || ""
    }));
    check("Bug 5: voice command 'Take me to where I can set my stances' auto-commits and navigates to /me", b5.navigated.includes("/me") && /Join the People/i.test(b5.logText), JSON.stringify(b5));

    await ctx2.close();
  } finally {
    await browser.close();
    srv.close();
  }
}
await browserChecks();
console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
