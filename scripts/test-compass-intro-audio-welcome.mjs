// ─────────────────────────────────────────────────────────────────────────────
// Tests — Compass first-visit intro, Android audio unlock, prompt Welcome
// ─────────────────────────────────────────────────────────────────────────────
// Covers:
//   1. The Compass card appears first and alone; answering it opens the
//      "Welcome to PolitiDex" popup promptly (no 9 s delay).
//   2. Audio unlocks on the visitor's tap. A returning visitor who never met
//      Compass gets the card once and can hear the intro there.
//   3. Big Compass hello (with the "I can click buttons and move around the
//      pages for you" line) → pointer/spotlight tour of the four Welcome
//      directions → closing Welcome shows no second Compass greeting.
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
check("tour points at the four Welcome directions with the Compass emblem + spotlight",
  js.includes("data-pdxfc-tile=\"join\"") && js.includes("data-pdxfc-tile=\"voice\"") && js.includes("function moveEmblemNear(target)") &&
  /function tourGo\(i\)[\s\S]*?el\.classList\.add\('pdx-co-tour-spot'\);[\s\S]*?moveEmblemNear\(el\);/.test(js) &&
  js.includes("pdx-co-spotlight"));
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
check("silent unlock utterance is not queued over the intro", /if \(heroSpeechState === 'starting' \|\| heroSpeechState === 'speaking' \|\| heroSpeechState === 'waiting'\) return;\s*try \{ if \(root\.speechSynthesis\.paused[\s\S]{0,200}?var u = new root\.SpeechSynthesisUtterance\(' '\);/.test(js));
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
          setTimeout(() => { self.dispatchEvent(new Event("ended")); }, window.__clipMs || 3000);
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
    const returning = async (ctx) => ctx.addInitScript(() => {
      localStorage.setItem("pdx_coach_seen", JSON.stringify({ v: 3, shows: 1, never: false }));
      localStorage.setItem("pdx_last_visit_at", String(Date.now() - 86400000));
    });

    // 1 + 3: first visit → Compass card alone → tap → Welcome and four-direction tour.
    {
      const { ctx, p } = await mobile(browser, "ok");
      const t0 = Date.now();
      await p.goto(base + "/index.html", { waitUntil: "domcontentloaded", timeout: 60000 });
      await p.waitForSelector("#pdx-compass-hero", { state: "visible", timeout: 15000 });
      const cardMs = Date.now() - t0;
      check("Compass card appears promptly (< 4 s from navigation)", cardMs < 4000, cardMs + " ms");
      await p.waitForTimeout(900);
      let s = await state(p);
      check("big Compass intro is shown with greeting + navigation line", s.hero && /Hey, I’m Compass\. Welcome to PolitiDex\./.test(s.heroText) && /click buttons and move around the pages/.test(s.heroText), JSON.stringify(s.heroText));
      check("Welcome is held back while the Compass card is up", !s.coach, JSON.stringify({ coach: s.coach, hero: s.hero }));
      const t1 = Date.now();
      await p.tap('#pdx-compass-hero [data-hero="start"]');
      await p.waitForSelector("#pdx-first-visit-coach", { state: "visible", timeout: 15000 });
      const welcomeMs = Date.now() - t1;
      check("tapping the card opens Welcome promptly (< 4 s)", welcomeMs < 4000, welcomeMs + " ms");
      s = await state(p);
      check("Compass card is gone when Welcome opens", !s.hero, JSON.stringify({ coach: s.coach, hero: s.hero }));
      const seen = new Set();
      await p.waitForSelector("#pdx-compass-tourbar [data-tour-pill]", { state: "visible", timeout: 10000 });
      for (let i = 0; i < 4; i++) {
        await p.tap('#pdx-compass-tourbar [data-tour-pill="' + i + '"]', { timeout: 5000 });
        await p.waitForTimeout(300);
        const tiles = await p.evaluate(() => [...document.querySelectorAll("#pdx-first-visit-coach .pdx-co-tour-spot")].map((e) => e.getAttribute("data-pdxfc-tile")));
        tiles.forEach((t) => seen.add(t));
      }
      check("tour spotlights all four Welcome directions", ["join", "ballot", "record", "voice"].every((k) => seen.has(k)), [...seen].join(","));
      s = await state(p);
      check("tapping starts the narrated tour audio", s.sp.some((l) => /clip\.start\|tour-/.test(l)), s.sp.join(" ; "));
      check("the tour bar offers a Mute control while the tour speaks",
        await p.evaluate(() => /Mute/.test(document.getElementById("pdx-compass-tourbar")?.textContent || "")), s.cue);
      check("no second Compass greeting or corner question over Welcome", !s.hero && !s.follow, JSON.stringify({ hero: s.hero, follow: s.follow }));
      await p.evaluate(() => document.querySelector("#pdx-first-visit-coach .pdxfc-x")?.click());
      await p.waitForTimeout(2500);
      s = await state(p);
      check("after closing Welcome there is no second Compass greeting", !s.hero && !s.coach && !s.follow && s.mode === "idle", JSON.stringify({ hero: s.hero, coach: s.coach, follow: s.follow, mode: s.mode }));
      await ctx.close();
    }
    {
      // Returning visitor who never met Compass: the card introduces him alone,
      // waits for his tap, and can be muted while it speaks.
      const { ctx, p } = await mobile(browser, "silent");
      await returning(ctx);
      // Keep this clip playing until the test mutes it, even on a slow machine.
      await ctx.addInitScript(() => { window.__clipMs = 60000; });
      await p.goto(base + "/index.html", { waitUntil: "domcontentloaded", timeout: 60000 });
      await p.waitForSelector("#pdx-compass-hero", { state: "visible", timeout: 15000 });
      await p.waitForTimeout(600);
      let s = await state(p);
      check("returning visitor: Compass card waits alone and silently for a tap", s.hero && !s.coach && !s.sp.some((l) => l.includes("clip.start|")), JSON.stringify({ hero: s.hero, coach: s.coach, sp: s.sp }));
      await p.tap('#pdx-compass-hero [data-hero="start"]');
      await p.waitForFunction(() => {
        const c = document.querySelector(".pdx-co-hear");
        return c && !c.hidden && /Tap to mute/.test(c.textContent);
      }, null, { timeout: 15000 });
      s = await state(p);
      check("returning visitor's tap starts the male neural intro.mp3 clip", s.sp.some((l) => l.includes("clip.play|intro.mp3") && l.includes("active=true")) && s.sp.some((l) => l.includes("clip.start|intro.mp3")), s.sp.join(" ; "));
      check("returning visitor hears the intro without Welcome", s.hero && !s.coach, JSON.stringify({ hero: s.hero, coach: s.coach }));
      check("while speaking the corner control reads 'Tap to mute'", /Tap to mute/.test(s.cue), s.cue);
      const before = s.sp.length;
      await p.tap(".pdx-co-hear", { timeout: 10000 });
      await p.waitForFunction(() => localStorage.getItem("pdx_compass_voice_muted_v1") === "1", null, { timeout: 10000 }).catch(() => {});
      await p.waitForTimeout(300);
      s = await state(p);
      const afterMute = s.sp.slice(before);
      check("'Tap to mute' stops Compass immediately and remembers the opt-out", afterMute.some((l) => l.includes("clip.pause")) && !afterMute.some((l) => l.includes("clip.start|")) && s.cue === "" && s.muted === "1", JSON.stringify({ afterMute, cue: s.cue, muted: s.muted }));
      await p.tap('#pdx-compass-hero [data-hero="dismiss"]', { timeout: 10000 });
      await p.waitForTimeout(1500);
      s = await state(p);
      check("after the returning visitor dismisses the intro, no Welcome or second greeting appears", !s.hero && !s.coach && !s.follow, JSON.stringify({ hero: s.hero, coach: s.coach, follow: s.follow }));
      await p.reload({ waitUntil: "domcontentloaded", timeout: 60000 });
      await p.waitForTimeout(1800);
      s = await state(p);
      check("returning visitor who muted Compass gets no repeat intro", !s.hero && !s.coach && !s.sp.some((l) => l.includes("clip.start|")), JSON.stringify({ hero: s.hero, coach: s.coach, sp: s.sp }));
      await ctx.close();
    }

    // 2: blocked autoplay (Android/iOS style). The Compass card waits for the
    // visitor; the visitor's tap unlocks audio and hands off as chosen.
    for (const mode of ["silent", "error"]) {
      for (const target of ["start", "dismiss"]) {
        const { ctx, p } = await mobile(browser, mode);
        await ctx.addInitScript(() => { window.__clipMs = 60000; });
        await p.goto(base + "/index.html", { waitUntil: "domcontentloaded", timeout: 60000 });
        await p.waitForSelector("#pdx-compass-hero", { state: "visible", timeout: 15000 });
        await p.waitForTimeout(1000);
        let s = await state(p);
        const label = await p.locator('#pdx-compass-hero [data-hero="start"]').textContent();
        check(mode + " / " + target + ": blocked autoplay keeps the Compass card ready and alone",
          s.hero && !s.coach && /Tap to let Compass introduce PolitiDex/.test(label || "") &&
          !s.sp.some((l) => l.includes("clip.start|")), JSON.stringify({ hero: s.hero, coach: s.coach, label, sp: s.sp }));
        if (target === "start") {
          await p.tap('#pdx-compass-hero [data-hero="start"]');
          await p.waitForFunction(() => (window.__sp || []).some((l) => l.includes("clip.start|tour-")), null, { timeout: 15000 }).catch(() => {});
          s = await state(p);
          check(mode + ": tapping the Compass card opens Welcome and starts tour audio",
            s.coach && !s.hero && s.sp.some((l) => l.includes("clip.play|tour-") && l.includes("active=true")) &&
            s.sp.some((l) => l.includes("clip.start|tour-")), JSON.stringify({ coach: s.coach, hero: s.hero, sp: s.sp }));
          check(mode + ": tapping does not queue a silent utterance over the audio", !s.sp.some((l) => l.includes("vol=0")), s.sp.join(" ; "));
          const before = s.sp.length;
          await p.tap('#pdx-compass-tourbar [data-tour="mute"]', { timeout: 10000 });
          await p.waitForTimeout(300);
          s = await state(p);
          const pressed = await p.locator('#pdx-compass-tourbar [data-tour="mute"]').getAttribute("aria-pressed");
          check(mode + ": Mute on the tour stops the audio, remembers the choice and keeps Welcome open",
            s.muted === "1" && pressed === "true" && s.sp.slice(before).some((l) => l.includes("clip.pause")) && s.coach && !s.hero,
            JSON.stringify({ muted: s.muted, pressed, after: s.sp.slice(before), coach: s.coach, hero: s.hero }));
        } else {
          await p.tap('#pdx-compass-hero [data-hero="dismiss"]');
          await p.waitForSelector("#pdx-first-visit-coach", { state: "visible", timeout: 10000 });
          await p.waitForTimeout(800);
          s = await state(p);
          check(mode + ": Not right now opens the plain Welcome without starting audio",
            s.coach && !s.hero && !s.follow && !s.sp.some((l) => l.includes("clip.start|")),
            JSON.stringify({ coach: s.coach, hero: s.hero, follow: s.follow, sp: s.sp }));
        }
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
