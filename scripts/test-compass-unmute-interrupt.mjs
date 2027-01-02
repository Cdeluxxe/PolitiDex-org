#!/usr/bin/env node
// Unmuting Compass interrupts the greeting, guided tour, or spoken reply and starts listening.
// Run: node scripts/test-compass-unmute-interrupt.mjs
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
  args: ["--no-sandbox", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"]
});
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const cases = [
  { name: "Android Chrome dock during tour", target: "dock", phase: "tour", android: true },
  { name: "Android Chrome modal during tour", target: "modal", phase: "tour", android: true },
  { name: "Android Chrome greeting card", target: "hero", phase: "greeting", android: true },
  { name: "Android Chrome modal during greeting", target: "modal", phase: "greeting", android: true },
  { name: "Capacitor Android dock during tour", target: "dock", phase: "tour", android: true, native: true },
  { name: "Desktop speech recognition during tour", target: "dock", phase: "tour", android: false },
  { name: "Android Chrome permission denied", target: "dock", phase: "tour", android: true, deny: true }
].filter(c => !process.env.TEST_CASE || c.name.includes(process.env.TEST_CASE));

async function runCase(c) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    serviceWorkers: "block", permissions: ["microphone"],
    ...(c.android ? { userAgent: ANDROID } : {})
  });
  const uploads = [];
  try {
    await ctx.addInitScript((opts) => {
      window.__mic = { calls: 0, streams: [], recognition: 0, gesture: null };
      window.__media = [];
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        if (!window.__media.includes(this)) window.__media.push(this);
        return play.apply(this, arguments);
      };
      const md = navigator.mediaDevices;
      if (md && md.getUserMedia) {
        const original = md.getUserMedia.bind(md);
        md.getUserMedia = function (constraints) {
          window.__mic.calls++;
          window.__mic.gesture = !!(navigator.userActivation && navigator.userActivation.isActive);
          if (opts.deny) return Promise.reject(new DOMException("Permission denied", "NotAllowedError"));
          return original(constraints).then(s => { window.__mic.streams.push(s); return s; });
        };
      }
      if (opts.native) {
        window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: {} };
      }
      class FakeSR {
        start() { window.__mic.recognition++; setTimeout(() => { if (this.onstart) this.onstart({}); }, 0); }
        stop() {}
        abort() {}
      }
      window.SpeechRecognition = FakeSR;
      window.webkitSpeechRecognition = FakeSR;
    }, c);
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.route("**/api/**", async route => {
      const req = route.request();
      if (req.url().includes("/api/stance-guide-agent")) {
        try {
          const body = JSON.parse(req.postData() || "{}");
          if (body.mode === "voice") uploads.push({ bytes: (body.audioBase64 || "").length, mimeType: body.mimeType });
        } catch {}
        return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ transcript: "Hello Compass", reply: "Hello." }) });
      }
      if (!process.env.BASE_URL) return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
      return route.fallback();
    });
    await page.goto(base + "/", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.locator("#pdx-compass-hero").waitFor({ state: "visible", timeout: 15000 });
    const state = () => page.evaluate(() => {
      const A = window.PDXCompassOverlay;
      const root = document.getElementById("pdx-compass-overlay");
      return {
        muted: A.micMuted(), loop: A.voiceLoopActive(), state: A.getState(),
        introLocked: A.firstIntroLocked(), tour: root.getAttribute("data-compass-tour"),
        hero: !!document.getElementById("pdx-compass-hero"),
        calls: window.__mic.calls, gesture: window.__mic.gesture,
        liveTracks: window.__mic.streams.reduce((n, s) => n + s.getAudioTracks().filter(t => t.readyState === "live").length, 0),
        recognition: window.__mic.recognition,
        playing: window.__media.filter(a => !a.paused && a.src && !/^data:/.test(a.src)).map(a => a.src.split("/").pop().slice(0, 80)),
        chatLabel: document.querySelector(".pdx-co-chat-mic")?.getAttribute("aria-label")
      };
    });
    const initial = await state();
    check(c.name + ": starts muted without requesting permission", initial.muted && initial.calls === 0, initial);

    if (c.phase === "tour") {
      await page.locator('[data-hero="start"]').tap();
      await page.waitForFunction(() => document.getElementById("pdx-compass-overlay")?.getAttribute("data-compass-tour") === "active", null, { timeout: 15000 });
      await page.waitForTimeout(700);
    } else {
      await page.locator('[data-hero="dismiss"]').tap();
      await page.evaluate(() => {
        if (window.PDXCoach && window.PDXCoach._close) window.PDXCoach._close();
      });
      await page.waitForTimeout(300);
      await page.evaluate(() => window.PDXCompassOverlay.replayIntro());
      await page.locator("#pdx-compass-hero").waitFor({ state: "visible", timeout: 5000 });
      await page.locator('#pdx-compass-hero [data-hero="start"]').tap();
      await page.waitForTimeout(800);
    }

    if (c.target === "modal") {
      // Keep the active tour/greeting while displaying the chat drawer: this
      // reproduces a chat modal showing the old locked microphone state.
      await page.evaluate(() => {
        const root = document.getElementById("pdx-compass-overlay");
        const chat = document.querySelector(".pdx-co-chat");
        chat.hidden = false;
        const welcome = document.querySelector(".pdx-co-welcome");
        if (welcome) welcome.hidden = true;
        root.setAttribute("data-mode", "chat");
        window.PDXCompassOverlay.syncUnifiedSurface();
      });
      await page.waitForTimeout(150);
    }

    const before = await state();
    const selector = c.target === "dock" ? '#pdx-compass-dockctl [data-dock="mic"]' :
      c.target === "modal" ? ".pdx-co-chat-mic" : '#pdx-compass-hero [data-hero="mic"]';
    const button = page.locator(selector);
    if (c.target === "modal" && !(await button.isVisible())) {
      await button.evaluate(el => el.click());
    } else {
      await button.tap({ timeout: 10000 });
    }
    await page.waitForTimeout(1200);
    const after = await state();

    if (c.deny) {
      check(c.name + ": requests permission and remains muted after denial", after.calls === 1 && after.muted && after.liveTracks === 0, after);
      const text = await page.evaluate(() => document.body.innerText);
      check(c.name + ": shows a permission message", /Microphone permission was not granted/.test(text), after);
    } else {
      check(c.name + ": unmutes and listens", !after.muted && after.state === "listening" &&
        (c.android ? after.calls === 1 && after.liveTracks > 0 : after.loop && after.recognition > 0), { before, after });
      if (c.android && c.target !== "modal") check(c.name + ": requests microphone during the tap", after.gesture === true, after);
      check(c.name + ": stops the tour and greeting", after.tour !== "active" && !after.hero && !after.introLocked, { before, after });
      await page.waitForTimeout(1200);
      const later = await state();
      check(c.name + ": stays listening and Compass stays quiet", !later.muted && later.state === "listening" && later.tour !== "active" && later.playing.length === 0, later);

      if (process.env.SCREENSHOT_DIR && c.name === "Android Chrome dock during tour") {
        fs.mkdirSync(process.env.SCREENSHOT_DIR, { recursive: true });
        await page.screenshot({ path: path.join(process.env.SCREENSHOT_DIR, "compass-unmuted-390.png") });
      }
      const stopButton = c.target === "hero" ? page.locator('#pdx-compass-dockctl [data-dock="mic"]') : button;
      if (await stopButton.isVisible()) await stopButton.tap();
      else await stopButton.evaluate(el => el.click());
      await page.waitForTimeout(1200);
      const stopped = await state();
      check(c.name + ": second tap stops the microphone", stopped.muted && stopped.liveTracks === 0, stopped);
      if (c.android) check(c.name + ": sends recorded audio to Compass", uploads.length === 1 && uploads[0].bytes > 0, uploads);
      else check(c.name + ": stops speech recognition loop", !stopped.loop, stopped);
    }
    const relevant = errors.filter(e => !/Missing or insufficient permissions/.test(e));
    check(c.name + ": no unexpected page errors", relevant.length === 0, relevant);
  } catch (e) {
    check(c.name + ": completed", false, e.message);
  } finally {
    await ctx.close();
  }
}

try {
  for (let i = 0; i < cases.length; i += 3) {
    await Promise.all(cases.slice(i, i + 3).map(runCase));
  }
} finally {
  await browser.close();
  if (srv) await new Promise(r => srv.close(r));
}
console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
