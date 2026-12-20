// ─────────────────────────────────────────────────────────────────────────────
// Tests — Compass first-visit intro, Android audio unlock, prompt Welcome
// ─────────────────────────────────────────────────────────────────────────────
// Covers:
//   1. The "Welcome to PolitiDex" popup appears promptly (no 9 s delay, no long
//      wait on the account check).
//   2. Compass talks first: autoplay attempt on load, synchronous audio unlock
//      inside the first tap anywhere when autoplay is blocked (Android/iOS),
//      and a blocked/failed start stays retryable instead of going silent.
//   3. Big Compass hello (with the "I can click buttons and move around the
//      pages for you" line) → pointer/spotlight tour of the four Welcome
//      directions → shrink to the corner → open-ended question about what is
//      broken in government / issues they care about, to set first stances.
//   4. "Tap to mute" control while speaking, remembered in localStorage.
//
// Run: node scripts/test-compass-intro-audio-welcome.mjs
// Static checks always run. Browser checks run when playwright-core and Chrome
// are available (skipped, not failed, otherwise).

import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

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

const js = read("compass-overlay.js");
const css = read("compass-overlay.css");
const coach = read("first-visit-coach.js");

console.log("Static checks");
const delay = Number((coach.match(/var DELAY_MS = (\d+);/) || [])[1]);
check("Welcome delay is short (<= 1000 ms)", delay > 0 && delay <= 1000, "DELAY_MS=" + delay);
const authCap = Number((coach.match(/var AUTH_WAIT_MAX_MS = (\d+);/) || [])[1]);
check("Welcome never waits long on the account check (<= 2000 ms)", authCap > 0 && authCap <= 2000 && coach.includes("waited < AUTH_WAIT_MAX_MS"), "AUTH_WAIT_MAX_MS=" + authCap);

check("intro speech greets and says Compass can click buttons and move around pages",
  js.includes("Hey, I'm Compass. Welcome to PolitiDex. I'm here to help, and I can even click buttons and move around the pages for you"));
check("big hero intro card with the Compass emblem", js.includes("pdx-co-hero-emblem") && js.includes("Hey, I&rsquo;m Compass. Welcome to PolitiDex.") && css.includes(".pdx-co-hero {"));
check("hero intro shrinks/docks toward the corner orb", js.includes("is-docking") && js.includes("function dockHero"));
check("tour points at the four Welcome directions with the Spatial Agency pointer + spotlight",
  js.includes("data-pdxfc-tile=\"join\"") && js.includes("data-pdxfc-tile=\"voice\"") && js.includes("ensurePointerEl()") && js.includes("pdx-co-spotlight"));
check("corner open-ended question invites issues they care about and first stances, plus the four tabs",
  js.includes("broken in government") && js.includes("first few stances") && js.includes("walk you through these four tabs") && js.includes("pdx-compass-followup"));
check("'Tap to mute' control kept; 'Tap to hear Compass' pill offered when mobile autoplay blocks the intro clip", js.includes("Tap to mute") && js.includes("Tap to hear Compass") && js.includes("showHearCue('hear')"));
check("mute is remembered in localStorage", js.includes("pdx_compass_voice_muted_v1"));
check("audio unlock runs synchronously (speechSynthesis.resume + Audio element + AudioContext.resume)",
  js.includes("function unlockAudioSync") && js.includes("speechSynthesis.resume") && js.includes("new root.Audio(") && js.includes("unlockCtx.resume"));
check("first-tap unlock listens on activation-carrying events (click / touchend / keydown)",
  /doc\.addEventListener\('click', handler, true\)/.test(js) && /doc\.addEventListener\('touchend', handler, true\)/.test(js));
check("a blocked or failed intro start stays retryable (not marked done)",
  js.includes("keep the") && js.includes("intro retryable on the next tap"));
check("silent unlock utterance is not queued over the intro", js.includes("heroSpeechState === 'starting' || heroSpeechState === 'speaking' || heroSpeechState === 'waiting') { speechPrimed = true; return; }"));
check("no paywall / daily-cap logic added to the Compass intro", !/paywall|daily cap|dailyCap/i.test(js.slice(js.indexOf("Compass first-visit intro: big hello"))));

// ── Browser checks ───────────────────────────────────────────────────────────
let chromium = null;
for (const p of ["playwright-core", "/tmp/pw/node_modules/playwright-core", "/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core"]) {
  try { chromium = req(p).chromium; break; } catch (e) {}
}
const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => fs.existsSync(p));

const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".woff2": "font/woff2" };
function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((rq, rs) => {
      let p = decodeURIComponent((rq.url || "/").split("?")[0]);
      if (p === "/") p = "/index.html";
      let f = path.join(rootDir, p);
      if (!fs.existsSync(f) && fs.existsSync(f + ".html")) f = f + ".html";
      if (!f.startsWith(rootDir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rs.writeHead(404); rs.end("nope"); return; }
      rs.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" });
      fs.createReadStream(f).pipe(rs);
    });
    srv.listen(0, "127.0.0.1", () => resolve(srv));
  });
}

// mode: "ok" (speech starts), "silent" (blocked autoplay dropped with no events), "error" (blocked autoplay fires not-allowed)
function speechMock(mode) {
  return (m) => {
    window.__sp = [];
    // Mobile autoplay policy: nothing counts as a gesture until a real tap/click/key.
    window.__gest = false;
    for (const t of ['click', 'touchend', 'keydown']) window.addEventListener(t, () => { window.__gest = true; }, true);
    const L = (s) => window.__sp.push(Math.round(performance.now()) + " " + s);
    const ss = window.speechSynthesis;
    ss.speak = function (u) {
      L("speak|" + u.text.slice(0, 40) + "|vol=" + u.volume + "|active=" + navigator.userActivation.isActive);
      if (m !== "ok" && !window.__gest) {
        if (m === "error") setTimeout(() => u.onerror && u.onerror({ error: "not-allowed" }), 5);
        return;
      }
      setTimeout(() => { L("start|" + u.text.slice(0, 20)); u.onstart && u.onstart({}); }, 20);
      setTimeout(() => { u.onend && u.onend({}); }, 4000);
    };
    ss.cancel = function () { L("cancel"); };
    try {
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        const src = String(this.getAttribute("src") || this.src || "");
        const clip = src.indexOf("/assets/compass-audio/") !== -1;
        L((clip ? "clip.play|" + src.split("/").pop() : "audio.play") + "|active=" + navigator.userActivation.isActive);
        if (clip && m !== "ok" && !window.__gest) {
          // Mobile autoplay policy blocks the clip until a real tap.
          return Promise.reject(new DOMException("play() failed", "NotAllowedError"));
        }
        const self = this;
        if (clip) {
          setTimeout(() => { L("clip.start|" + src.split("/").pop()); self.dispatchEvent(new Event("playing")); }, 20);
          setTimeout(() => { self.dispatchEvent(new Event("ended")); }, 3000);
          return Promise.resolve();
        }
        return play.call(this).catch(() => {});
      };
      HTMLMediaElement.prototype.pause = function () { L("clip.pause"); };
    } catch (e) {}
  };
}

async function mobile(browser, mode) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true });
  await ctx.addInitScript(speechMock(mode), mode);
  const p = await ctx.newPage();
  return { ctx, p };
}
const state = (p) => p.evaluate(() => ({
  coach: !!document.getElementById("pdx-first-visit-coach"),
  hero: !!document.getElementById("pdx-compass-hero"),
  heroText: document.getElementById("pdx-compass-hero")?.textContent || "",
  cue: document.querySelector(".pdx-co-hear") && !document.querySelector(".pdx-co-hear").hidden ? document.querySelector(".pdx-co-hear").textContent.trim() : "",
  follow: document.getElementById("pdx-compass-followup")?.querySelector(".pdx-co-followup-q")?.textContent || "",
  mode: document.getElementById("pdx-compass-overlay")?.getAttribute("data-mode"),
  sp: window.__sp || [],
  muted: localStorage.getItem("pdx_compass_voice_muted_v1"),
}));
const spoke = (sp, frag) => sp.some((l) => l.includes("speak|") && l.includes(frag));
const started = (sp) => sp.filter((l) => l.includes("start|Hey")).length;

async function browserChecks() {
  if (!chromium || !exe) { console.log("Browser checks skipped (playwright-core or Chrome unavailable)"); return; }
  console.log("Browser checks");
  const srv = await serve();
  const base = "http://127.0.0.1:" + srv.address().port;
  const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
  try {
    // 1 + 3 + 4: autoplay allowed → prompt Welcome, big intro talks by itself, tour, dock, question, mute.
    {
      const { ctx, p } = await mobile(browser, "ok");
      const t0 = Date.now();
      await p.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
      await p.waitForSelector("#pdx-first-visit-coach", { timeout: 15000 });
      const welcomeMs = Date.now() - t0;
      check("Welcome popup appears promptly (< 4 s from navigation)", welcomeMs < 4000, welcomeMs + " ms");
      await p.waitForSelector("#pdx-compass-hero", { timeout: 8000 });
      await p.waitForTimeout(900);
      let s = await state(p);
      check("big Compass intro is shown with greeting + navigation line", s.hero && /Hey, I’m Compass\. Welcome to PolitiDex\./.test(s.heroText) && /click buttons and move around the pages/.test(s.heroText), JSON.stringify(s.heroText));
      check("Compass starts talking by itself (male neural intro.mp3 clip) when autoplay is allowed", s.sp.some((l) => l.includes("clip.start|intro.mp3")), s.sp.join(" ; "));
      check("while speaking the corner control reads 'Tap to mute'", /Tap to mute/.test(s.cue), s.cue);
      const seen = new Set();
      for (let i = 0; i < 16; i++) {
        const tiles = await p.evaluate(() => [...document.querySelectorAll("#pdx-first-visit-coach .pdx-co-spotlight")].map((e) => e.getAttribute("data-pdxfc-tile")));
        tiles.forEach((t) => seen.add(t));
        await p.waitForTimeout(300);
      }
      check("tour spotlights all four Welcome directions", ["join", "ballot", "record", "voice"].every((k) => seen.has(k)), [...seen].join(","));
      await p.waitForFunction(() => !document.getElementById("pdx-compass-hero"), null, { timeout: 15000 });
      await p.waitForSelector("#pdx-compass-followup", { timeout: 5000 });
      s = await state(p);
      check("after docking, the corner asks the open-ended stances question", /broken in government/.test(s.follow) && /first few stances/.test(s.follow) && /four tabs/.test(s.follow), s.follow);
      const near = await p.evaluate(() => {
        const f = document.getElementById("pdx-compass-followup").getBoundingClientRect();
        const o = document.querySelector(".pdx-co-orb").getBoundingClientRect();
        return { gap: Math.round(o.top - f.bottom), right: Math.round(window.innerWidth - f.right) };
      });
      check("the question sits right by the corner Compass", near.gap >= -4 && near.gap < 80 && near.right < 60, JSON.stringify(near));
      await ctx.close();
    }
    {
      const { ctx, p } = await mobile(browser, "ok");
      await p.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
      await p.waitForSelector(".pdx-co-hear", { timeout: 15000 });
      await p.waitForTimeout(600);
      await p.tap(".pdx-co-hear");
      await p.waitForTimeout(300);
      const s = await state(p);
      check("'Tap to mute' stops Compass immediately and remembers the opt-out", s.sp.some((l) => l.includes("clip.pause")) && s.cue === "" && s.muted === "1", JSON.stringify({ sp: s.sp, cue: s.cue, muted: s.muted }));
      await ctx.close();
    }
    // 2: autoplay blocked (Android/iOS style) — first tap anywhere starts speech synchronously.
    for (const mode of ["silent", "error"]) {
      for (const target of ["welcome", "orb", "cue"]) {
        const { ctx, p } = await mobile(browser, mode);
        await p.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
        await p.waitForSelector("#pdx-compass-hero", { timeout: 15000 });
        await p.waitForFunction(() => { const c = document.querySelector('.pdx-co-hear'); return c && !c.hidden; }, null, { timeout: 6000 }).catch(() => {});
        let s = await state(p);
        check(mode + ": blocked autoplay leaves intro retryable (no silent give-up)", !s.sp.some((l) => l.includes("clip.start|intro.mp3")) && /Tap to hear Compass/.test(s.cue), JSON.stringify({ sp: s.sp, cue: s.cue }));
        if (target === "welcome") await p.touchscreen.tap(200, 700);
        else if (target === "orb") await p.touchscreen.tap(324, 783);
        else await p.tap(".pdx-co-hear");
        await p.waitForTimeout(500);
        s = await state(p);
        const idx = s.sp.findIndex((l, i) => i > 0 && l.includes("speak|Hey"));
        const retry = s.sp.find((l) => l.includes("clip.play|intro.mp3") && l.includes("active=true"));
        check(mode + ": first tap on " + target + " starts Compass talking", s.sp.some((l) => l.includes("clip.start|intro.mp3")) && !!retry, JSON.stringify(s.sp));
        if (target === "orb") check(mode + ": orb tap does not queue a silent utterance over the intro", !s.sp.some((l) => l.includes("vol=0")), s.sp.join(" ; "));
        void idx;
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
    srv.close();
  }
}

await browserChecks();
console.log("\n" + passed + " passed, " + failures.length + " failed");
if (failures.length) { for (const f of failures) console.log("  FAIL: " + f); process.exit(1); }
