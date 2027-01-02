#!/usr/bin/env node
// Mobile replies remain audible with restricted autoplay.
// Run: node scripts/test-compass-mobile-audio.mjs
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { createRequire } from "node:module";

const ROOT = path.resolve(import.meta.dirname, "..");
const require = createRequire(import.meta.url);
let playwright = null;
for (const mod of ["playwright-core", "playwright", "/tmp/pw-tools/node_modules/playwright-core", "/tmp/pd730/node_modules/playwright-core"]) {
  try { playwright = require(mod); break; } catch {}
}
if (!playwright) {
  console.log("Skipped: playwright-core not installed");
  process.exit(0);
}
let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log("  ✓ " + name); }
  else { failed++; console.error("  ✗ " + name + (detail === undefined ? "" : " — " + JSON.stringify(detail))); }
}
const MIME = { ".html": "text/html; charset=utf-8", ".js": "application/javascript", ".mjs": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".mp3": "audio/mpeg", ".woff2": "font/woff2" };
let srv = null;
let base = process.env.BASE_URL ? process.env.BASE_URL.replace(/\/$/, "") : "";
if (!base) {
  srv = http.createServer((req, res) => {
    const clean = decodeURIComponent((req.url || "/").split("?")[0]);
    let fp = path.join(ROOT, clean === "/" ? "index.html" : clean.replace(/^\/+/, ""));
    if (!fp.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
    if (!fs.existsSync(fp) && fs.existsSync(fp + ".html")) fp += ".html";
    if (!fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": MIME[path.extname(fp)] || "application/octet-stream" });
    fs.createReadStream(fp).pipe(res);
  });
  await new Promise(r => srv.listen(0, "127.0.0.1", r));
  base = "http://127.0.0.1:" + srv.address().port;
}
const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find(p => fs.existsSync(p));
const browser = await playwright.chromium.launch({
  ...(exe ? { executablePath: exe } : {}),
  args: ["--no-sandbox", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=document-user-activation-required"]
});
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

const LONG = "Congress writes laws and approves federal spending for the country. " +
  "The House and Senate both need to pass a bill before it goes to the president. " +
  "You can open a politician's profile to compare their statements with their votes and other actions.";
const cases = [
  { name: "typed reply and long chunks", kind: "text", long: true },
  { name: "voice reply after muting microphone", kind: "voice" },
  { name: "transient TTS failure", kind: "text", fail: "once" },
  { name: "TTS unavailable browser fallback", kind: "text", fail: "always" },
  { name: "speaker explicitly muted", kind: "text", muted: true },
  { name: "blocked reply resumes on next tap", kind: "text", blocked: true }
].filter(c => !process.env.TEST_CASE || c.name.includes(process.env.TEST_CASE));

async function runCase(c) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    serviceWorkers: "block", permissions: ["microphone"], userAgent: ANDROID
  });
  const tts = [];
  const errors = [];
  try {
    await ctx.addInitScript((opts) => {
      window.__audio = [];
      window.__plays = [];
      window.__synth = [];
      window.__webAudio = 0;
      if (window.AudioBufferSourceNode) {
        const start = AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start = function (...args) {
          if (this.buffer && this.buffer.duration > 0.2) window.__webAudio++;
          return start.apply(this, args);
        };
      }
      const armed = new WeakSet();
      let blockedOnce = false;
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        const a = this;
        if (!window.__audio.includes(a)) window.__audio.push(a);
        const active = !!(navigator.userActivation && navigator.userActivation.isActive);
        if (active) armed.add(a);
        const reply = a.src.startsWith("blob:");
        const entry = { reply, silent: a.src.startsWith("data:"), active, armed: armed.has(a), t: performance.now() };
        window.__plays.push(entry);
        if (reply && opts.blocked && !blockedOnce) {
          blockedOnce = true;
          return Promise.reject(new DOMException("Autoplay blocked", "NotAllowedError"));
        }
        if (reply && !armed.has(a)) {
          entry.error = "element was not unlocked";
          return Promise.reject(new DOMException("Element was not unlocked", "NotAllowedError"));
        }
        const p = play.apply(a, arguments);
        if (p) p.catch(e => { entry.error = e.name; });
        if (a.src.includes("/acks/")) a.playbackRate = 4;
        return p;
      };
      if (rootSpeech()) {
        const synth = window.speechSynthesis;
        const original = synth.speak.bind(synth);
        Object.defineProperty(synth, "getVoices", { configurable: true, value: () => [
          { name: "Google US English", voiceURI: "Google US English", lang: "en-US", localService: true, default: true }
        ] });
        const RealUtterance = window.SpeechSynthesisUtterance;
        window.SpeechSynthesisUtterance = function (text) {
          const u = new RealUtterance(text);
          let voice = null;
          Object.defineProperty(u, "voice", { configurable: true, get: () => voice, set: v => { voice = v; } });
          return u;
        };
        synth.speak = function (u) {
          if (!u.text.trim()) return original(u);
          window.__synth.push({ text: u.text, volume: u.volume, voice: u.voice && u.voice.name });
          setTimeout(() => {
            if (u.onstart) u.onstart({});
            if (u.onend) u.onend({});
          }, 30);
        };
      }
      function rootSpeech() { return !!window.speechSynthesis; }
    }, c);
    const page = await ctx.newPage();
    page.on("pageerror", e => { if (!/Missing or insufficient permissions/.test(e.message)) errors.push(e.message); });
    await page.route("**/api/**", async route => {
      const req = route.request();
      const u = new URL(req.url());
      if (u.pathname === "/api/stance-guide-agent") {
        await new Promise(r => setTimeout(r, 600));
        return route.fulfill({ status: 200, contentType: "application/json",
          body: JSON.stringify({ transcript: "What does Congress do?", reply: c.long ? LONG : "Congress writes laws and approves federal spending." }) });
      }
      if (u.pathname === "/api/compass-tts") {
        const item = { text: u.searchParams.get("text"), status: null };
        tts.push(item);
        if (c.fail === "always" || (c.fail === "once" && tts.length === 1)) {
          item.status = 502;
          return route.fulfill({ status: 502, contentType: "text/plain", body: "tts unavailable" });
        }
        if (process.env.LIVE_TTS && process.env.BASE_URL) {
          const response = await route.fetch({ timeout: 30000 });
          item.status = response.status();
          item.type = response.headers()["content-type"];
          return route.fulfill({ response });
        }
        item.status = 200;
        return route.fulfill({ status: 200, contentType: "audio/mpeg",
          body: fs.readFileSync(path.join(ROOT, "assets/compass-audio/acks/hi-1.mp3")) });
      }
      if (!process.env.BASE_URL || req.method() !== "GET") {
        return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
      }
      return route.fallback();
    });

    await page.goto(base + "/", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.locator("#pdx-compass-hero").waitFor({ state: "visible", timeout: 15000 });
    if (c.kind === "voice") {
      await page.locator('[data-hero="start"]').tap();
      await page.waitForFunction(() => document.getElementById("pdx-compass-overlay")?.getAttribute("data-compass-tour") === "active", null, { timeout: 15000 });
      await page.waitForTimeout(600);
      const mic = page.locator('#pdx-compass-dockctl [data-dock="mic"]');
      await mic.tap();
      await page.waitForFunction(() => !window.PDXCompassOverlay.micMuted() && window.PDXCompassOverlay.getState() === "listening", null, { timeout: 10000 });
      await page.waitForTimeout(1100);
      await mic.tap();
    } else {
      await page.locator('[data-hero="dismiss"]').tap();
      await page.evaluate((muted) => {
        const root = document.getElementById("pdx-compass-overlay");
        const chat = document.querySelector(".pdx-co-chat");
        chat.hidden = false;
        const welcome = document.querySelector(".pdx-co-welcome");
        if (welcome) welcome.hidden = true;
        root.setAttribute("data-mode", "chat");
        window.PDXCompassOverlay.syncUnifiedSurface();
        if (muted && !window.PDXCompassOverlay.voiceMuted()) window.PDXCompassOverlay.toggleVoiceMuted();
      }, !!c.muted);
      await page.locator("#pdx-co-input").fill("What does Congress do?");
      await page.locator('.pdx-co-form button[type="submit"]').tap();
    }

    const snapshot = () => page.evaluate(() => ({
      micMuted: window.PDXCompassOverlay.micMuted(),
      voiceMuted: window.PDXCompassOverlay.voiceMuted(),
      state: window.PDXCompassOverlay.getState(),
      replies: window.__audio.filter(a => a.src.startsWith("blob:")).map(a => ({
        paused: a.paused, time: a.currentTime, muted: a.muted, volume: a.volume, ended: a.ended
      })),
      plays: window.__plays,
      synth: window.__synth
    }));

    if (c.blocked) {
      await page.waitForFunction(() => window.__plays.some(p => p.reply), null, { timeout: 20000 });
      await page.waitForFunction(() => window.__webAudio > 0 || window.__audio.some(a => a.src.startsWith("blob:") && !a.paused && a.currentTime > 0.1), null, { timeout: 2500 }).catch(() => {});
      if (await page.evaluate(() => window.__webAudio === 0)) {
        await page.evaluate(() => document.body.click());
      }
      await page.waitForFunction(() => window.__webAudio > 0 || window.__audio.some(a => a.src.startsWith("blob:") && !a.paused && a.currentTime > 0.1), null, { timeout: 15000 });
      const recovered = await page.evaluate(() => ({ web: window.__webAudio, media: window.__audio.some(a => a.src.startsWith("blob:") && !a.paused && !a.muted && a.volume === 1 && a.currentTime > 0), mic: window.PDXCompassOverlay.micMuted() }));
      check(c.name + ": blocked media recovers through audible fallback", recovered.mic && (recovered.web > 0 || recovered.media), recovered);
    } else if (c.muted) {
      await page.waitForFunction(() => document.querySelector(".pdx-co-chat")?.innerText.includes("Congress writes laws"), null, { timeout: 15000 });
      await page.waitForTimeout(1200);
      const st = await snapshot();
      check(c.name + ": respects the separate speaker mute", st.voiceMuted && st.micMuted && tts.length === 0 && st.replies.length === 0 && st.synth.length === 0, { st, tts });
    } else if (c.fail === "always") {
      await page.waitForFunction(() => window.__synth.length > 0, null, { timeout: 20000 });
      const st = await snapshot();
      check(c.name + ": retries TTS and speaks with an available voice", tts.length === 2 && st.synth.some(u => /Congress writes laws/.test(u.text) && u.volume !== 0), { st, tts });
    } else {
      if (c.blocked) {
        await page.waitForFunction(() => window.__plays.some(p => p.reply), null, { timeout: 20000 });
        await page.waitForTimeout(300);
        // A normal tap on the page resumes the blocked reply.
        await page.evaluate(() => document.body.click());
      }
      await page.waitForFunction(() => window.__audio.some(a => a.src.startsWith("blob:") && !a.paused && a.currentTime > 0.1), null, { timeout: 25000 });
      const st = await snapshot();
      check(c.name + ": reply audio plays audibly with microphone muted",
        st.micMuted && !st.voiceMuted && st.replies.some(a => !a.paused && a.time > 0 && !a.muted && a.volume === 1), { st, tts });
      if (!c.blocked) {
        check(c.name + ": tap unlocks audio during the gesture", st.plays.some(p => p.silent && p.active), st.plays);
      }
      if (c.fail === "once") check(c.name + ": recovers after retry", tts.length === 2 && tts[1].status === 200, tts);
      if (c.long) {
        check(c.name + ": splits long reply into shorter requests", tts.length >= 2 && tts.every(t => t.text.length <= 180), tts);
        await page.evaluate(() => {
          window.__ended = 0;
          window.__audio.forEach(a => a.addEventListener("ended", () => { if (a.src.startsWith("blob:")) window.__ended++; }));
        });
        await page.waitForFunction((n) => window.__plays.filter(p => p.reply).length >= n &&
          window.__audio.some(a => a.src.startsWith("blob:") && a.ended), tts.length, { timeout: 45000 });
        const end = await snapshot();
        check(c.name + ": plays every chunk in sequence", end.plays.filter(p => p.reply).length === tts.length, end);
      }
    }
    if (process.env.LIVE_TTS) console.log("  live TTS:", JSON.stringify(tts));
    check(c.name + ": no unexpected page errors", errors.length === 0, errors);
  } catch (e) {
    let detail = null;
    try {
      const page = ctx.pages()[0];
      detail = await page.evaluate(() => ({ state: window.PDXCompassOverlay?.getState(), plays: window.__plays, synth: window.__synth }));
    } catch {}
    check(c.name + ": completed", false, { error: e.message.split("\n")[0], detail, tts, errors });
  } finally {
    await ctx.close();
  }
}
try {
  for (let i = 0; i < cases.length; i += 3) await Promise.all(cases.slice(i, i + 3).map(runCase));
} finally {
  await browser.close();
  if (srv) await new Promise(r => srv.close(r));
}
console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
