// ─────────────────────────────────────────────────────────────────────────────
// Tests — Compass male neural voice clips + live interactive 4-tab tour
// ─────────────────────────────────────────────────────────────────────────────
// Covers:
//   1. Pre-rendered male neural MP3 clips (intro + 4 tour stops + outro) exist and are valid.
//   2. Dynamic chat replies prefer natural male English voices over female ones.
//   3. "Show me the four tabs" is intercepted client-side (never opens chat / never hits the AI).
//   4. Interactive tour state machine: Welcome stays open, emblem glides to each tile in
//      Colt's order (Record → Ballot → Join the People → District Voice), matching clip per
//      stop, karaoke caption, Step/Next/Skip bar, tile tap jumps, outro returns to corner.
//   5. Corner dock mic-mute + voice-mute controls; tighter corner question bubble.
//   6. Mobile autoplay blocked → tap-to-start welcome ("Tap to let Compass introduce PolitiDex") → first tap plays intro.mp3 once.
//
// Run: node scripts/test-compass-male-voice-tour.mjs

import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import vm from "node:vm";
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

console.log("Static checks");
const CLIPS = {
  "intro": "Hey, I'm Compass — welcome to PolitiDex. Tap to let Compass introduce PolitiDex and I'll walk you through the four places to start, or ask me anything.",
  "tour-record": "Explore the Record. Dive into the politicians who represent you, brush up on the bills, and see the legislation and laws that actually govern you.",
  "tour-ballot": "Ballot and Location. Want to know who represents you? Click here to pull up your exact ballot and compare your reps side by side.",
  "tour-people": "Over here is Join the People. Set your own stances on the issues that matter — the more stances you add, the clearer it becomes which reps actually align with your views and have your best interest.",
  "tour-district": "District Voice — where verified constituents speak up, organize locally, and reach their representatives directly.",
  "tour-outro": "That's the tour."
};
let total = 0;
for (const [k, text] of Object.entries(CLIPS)) {
  const f = path.join(rootDir, "assets/compass-audio/" + k + ".mp3");
  const ok = fs.existsSync(f);
  const buf = ok ? fs.readFileSync(f) : Buffer.alloc(0);
  total += buf.length;
  const mp3 = buf.length > 4000 && (buf.slice(0, 3).toString() === "ID3" || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0));
  const sizeCap = (k === "intro" ? 80 : 64) * 1024;
  check("clip " + k + ".mp3 exists, is a valid MP3 and compact (<= " + (sizeCap / 1024) + " KB)", ok && mp3 && buf.length <= sizeCap, buf.length + " bytes");
  check("clip " + k + " script text is wired", js.includes(text));
}
check("all clips together stay small (< 320 KB)", total < 320 * 1024, total + " bytes");
check("tour order is Record → Ballot → Join the People → District Voice",
  /var TOUR_STEPS = \[\s*\{ tile: 'record', clip: 'tour-record'[\s\S]*?\{ tile: 'ballot', clip: 'tour-ballot'[\s\S]*?\{ tile: 'join', clip: 'tour-people'[\s\S]*?\{ tile: 'voice', clip: 'tour-district'/.test(js));
check("tour targets the live Welcome tiles (#pdx-first-visit-coach [data-pdxfc-tile=…])",
  js.includes("#pdx-first-visit-coach [data-pdxfc-tile=\""));
check("'Show me the four tabs' button starts the client-side tour", /kind === 'tour'\) \{\s*\/\/ Client-side only[\s\S]{0,200}startTour\(\)/.test(js) && !js.includes("ui.input.value = 'Walk me through the four tabs'"));
check("typed four-tabs requests are intercepted before the AI", js.includes("if (isFourTabsRequest(text) && welcomeOpen() && startTour())"));
check("corner question bubble tightened (hugs content)", /\.pdx-co-followup \{\s*width: max-content;/.test(css));
check("karaoke bubble highlights words from audio playback position", js.includes("clipEl.currentTime / d") && css.includes(".pdx-co-kw.is-now"));
check("corner dock has mic-mute and voice-mute buttons", js.includes('data-dock="mic"') && js.includes('data-dock="voice"'));
check("auto-advance ~0.6 s after each clip", /tourAdvanceTimer = setTimeout\(function \(\) \{[\s\S]{0,400}\}, 600\);/.test(js));

// vm: voice picker + request matcher
{
  const stubDoc = { readyState: "loading", documentElement: { classList: { toggle() {} }, setAttribute() {}, removeAttribute() {} }, addEventListener() {}, getElementById() { return null; }, querySelector() { return null; } };
  const win = { document: stubDoc, location: { pathname: "/about.html", search: "", hash: "" }, addEventListener() {}, CustomEvent: class {} };
  vm.createContext(win);
  vm.runInContext(js, win);
  const O = win.PDXCompassOverlay;
  win.speechSynthesis = { getVoices: () => [{ name: "Google UK English Female", lang: "en-GB" }, { name: "Google UK English Male", lang: "en-GB" }] };
  check("male voice: Google UK English Male beats Google UK English Female", (O.pickVoice("british_concierge") || {}).name === "Google UK English Male");
  win.speechSynthesis = { getVoices: () => [{ name: "Samantha", lang: "en-US" }, { name: "Microsoft David - English (United States)", lang: "en-US" }] };
  check("male voice: Microsoft David beats Samantha for Warm Guide", (O.pickVoice("warm_guide") || {}).name === "Microsoft David - English (United States)");
  win.speechSynthesis = { getVoices: () => [{ name: "Karen", lang: "en-AU" }, { name: "Microsoft Andrew Online (Natural) - English (United States)", lang: "en-US" }, { name: "Microsoft Guy - English (United States)", lang: "en-US" }] };
  check("male voice: natural/neural Andrew preferred", /Andrew/.test((O.pickVoice("british_concierge") || {}).name || ""), (O.pickVoice("british_concierge") || {}).name);
  win.speechSynthesis = { getVoices: () => [{ name: "Daniel", lang: "en-GB" }, { name: "Samantha", lang: "en-US" }] };
  check("male voice: Daniel (male en-GB) still chosen when no US male exists", (O.pickVoice("british_concierge") || {}).name === "Daniel");
  win.speechSynthesis = { getVoices: () => [{ name: "Daniel", lang: "en-GB" }, { name: "Microsoft Guy - English (United States)", lang: "en-US" }, { name: "Samantha", lang: "en-US" }] };
  check("male voice: US male Guy preferred over Daniel", (O.pickVoice("british_concierge") || {}).name === "Microsoft Guy - English (United States)");
  win.speechSynthesis = { getVoices: () => [{ name: "Samantha", lang: "en-US" }, { name: "Google UK English Female", lang: "en-GB" }, { name: "Serena", lang: "en-GB" }, { name: "Kate", lang: "en-GB" }] };
  check("female-only voices: never picks a female voice (returns null, utterance stays en-US)", O.pickVoice("british_concierge") === null, JSON.stringify(O.pickVoice("british_concierge")));
  check("Text-only never picks a voice", O.pickVoice("text_only") === null);
  check("isFourTabsRequest matches 'Show me the four tabs' / 'Walk me through the four tabs'",
    O.isFourTabsRequest("Show me the four tabs") && O.isFourTabsRequest("Walk me through the four tabs") && O.isFourTabsRequest("show me the 4 tabs please"));
  check("isFourTabsRequest ignores unrelated questions", !O.isFourTabsRequest("Who is my senator?") && !O.isFourTabsRequest("What are the four branches?"));
}

// ── Browser checks ───────────────────────────────────────────────────────────
let chromium = null;
for (const p of ["playwright-core", "/tmp/pw/node_modules/playwright-core", "/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core"]) {
  try { chromium = req(p).chromium; break; } catch (e) {}
}
const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => fs.existsSync(p));
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".woff2": "font/woff2", ".mp3": "audio/mpeg" };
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

async function browserChecks() {
  if (!chromium || !exe) { console.log("Browser checks skipped (playwright-core or Chrome unavailable)"); return; }
  console.log("Browser checks");
  const srv = await serve();
  const base = "http://127.0.0.1:" + srv.address().port;
  const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
  const logClips = () => {
    window.__clips = [];
    window.__ai = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { window.__clips.push(String(this.src || "").split("/").pop().split("?")[0]); return play.call(this); };
    const of = window.fetch;
    window.fetch = function (u, o) { const s = String(u && u.url || u); if (/stance-guide-agent|compass/.test(s) && o && o.method === "POST") window.__ai.push(s + " " + String(o.body || "").slice(0, 120)); return of.apply(this, arguments); };
  };
  const snap = (p) => p.evaluate(() => ({
    tour: document.documentElement.getAttribute("data-pdx-compass-tour"),
    step: (() => { const b = document.getElementById("pdx-compass-tourbar"); if (!b || b.hidden) return null; if (b.getAttribute("data-complete") === "true") return "Tour complete"; const on = b.querySelector(".pdx-co-tourpill.is-on"); return on ? on.textContent.trim() : b.querySelector(".pdx-co-tourbar-step").textContent; })(),
    spot: document.querySelector(".pdx-co-tour-spot")?.getAttribute("data-pdxfc-tile") || null,
    chatOpen: !document.querySelector(".pdx-co-chat")?.hidden,
    coach: !!document.getElementById("pdx-first-visit-coach") && getComputedStyle(document.getElementById("pdx-first-visit-coach")).display !== "none",
    clips: window.__clips.filter((c) => /\.mp3$/.test(c)),
    ai: window.__ai,
    docked: document.getElementById("pdx-compass-overlay").getAttribute("data-docked"),
    karaokeShown: (() => { const k = document.getElementById("pdx-compass-karaoke"); return !!k && !k.hidden; })(),
    karaokeWords: document.querySelectorAll("#pdx-compass-karaoke .pdx-co-kw").length,
    karaokeLit: document.querySelectorAll("#pdx-compass-karaoke .pdx-co-kw.is-said, #pdx-compass-karaoke .pdx-co-kw.is-now").length
  }));
  const openFollowup = async (p) => {
    await p.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
    await p.waitForSelector('#pdx-compass-hero [data-hero="dismiss"]', { timeout: 10000 });
    await p.click('#pdx-compass-hero [data-hero="dismiss"]');
    await p.waitForSelector("#pdx-compass-followup", { timeout: 15000 });
    await p.waitForTimeout(400);
  };
  try {
    for (const vp of [{ width: 390, height: 844, mobile: true }, { width: 1280, height: 900, mobile: false }]) {
      const tag = vp.mobile ? "mobile" : "desktop";
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.mobile, hasTouch: vp.mobile });
      await ctx.addInitScript(logClips);
      const p = await ctx.newPage();
      await openFollowup(p);
      const fb = await p.evaluate(() => {
        const f = document.getElementById("pdx-compass-followup");
        const r = f.getBoundingClientRect();
        const q = f.querySelector(".pdx-co-followup-q").getBoundingClientRect();
        const a = f.querySelector(".pdx-co-followup-actions").getBoundingClientRect();
        return { h: Math.round(r.height), gap: Math.round(a.top - q.bottom), tiles: [...document.querySelectorAll("#pdx-first-visit-coach [data-pdxfc-tile]")].map((t) => t.getAttribute("data-pdxfc-tile")) };
      });
      check(tag + ": corner question bubble is compact (gap text→buttons <= 10px)", fb.gap <= 10, JSON.stringify(fb));
      check(tag + ": Welcome modal has the four tiles", ["join", "ballot", "record", "voice"].every((k) => fb.tiles.includes(k)), fb.tiles.join(","));
      const dock = await p.evaluate(() => {
        const d = document.getElementById("pdx-compass-dockctl");
        return d && !d.hidden ? [...d.querySelectorAll("[data-dock]")].map((b) => b.getAttribute("data-dock") + ":" + b.getAttribute("aria-label")) : null;
      });
      check(tag + ": corner dock shows 2 buttons (mic + voice/pause, no duplicate talk)", !!dock && dock.length === 2 && /^mic:/.test(dock[0]) && /^voice:/.test(dock[1]), JSON.stringify(dock));

      if (vp.mobile) await p.tap('[data-followup="tour"]'); else await p.click('[data-followup="tour"]');
      await p.waitForTimeout(1500);
      let s = await snap(p);
      check(tag + ": 'Show me the four tabs' keeps Welcome open and never opens the chat drawer", s.tour === "active" && s.coach && !s.chatOpen, JSON.stringify(s));
      check(tag + ": tour request is not sent to the AI", s.ai.length === 0, JSON.stringify(s.ai));
      check(tag + ": open-direction pill 'Explore the Record' is active and plays tour-record.mp3", /^Explore the Record$/i.test(s.step || "") && s.spot === "record" && s.clips.includes("tour-record.mp3"), JSON.stringify(s));
      check(tag + ": karaoke caption bubble shows the spoken words", s.karaokeShown && s.karaokeWords > 10, JSON.stringify(s));
      const lit1 = s.karaokeLit;
      await p.waitForTimeout(2500);
      s = await snap(p);
      check(tag + ": karaoke highlight advances with playback", s.karaokeLit > lit1, lit1 + " → " + s.karaokeLit);
      const overlap = await p.evaluate(() => {
        const t = document.querySelector(".pdx-co-tour-spot").getBoundingClientRect();
        const o = document.querySelector(".pdx-co-orb").getBoundingClientRect();
        const k = document.getElementById("pdx-compass-karaoke").getBoundingClientRect();
        const hit = (a, b) => !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom);
        return { orb: hit(t, o), karaoke: hit(t, k) };
      });
      check(tag + ": emblem and caption do not cover the highlighted tile", !overlap.orb && !overlap.karaoke, JSON.stringify(overlap));

      // auto-advance through the remaining stops
      const order = [];
      let jumped = false;
      for (let i = 0; i < 60; i++) {
        s = await snap(p);
        if (s.spot && order[order.length - 1] !== s.spot) order.push(s.spot);
        if (/Tour complete/.test(s.step || "") || !s.tour) break;
        // Once the tour has auto-advanced on to Ballot, tap the District Voice tile to jump ahead.
        // (Waiting for Ballot keeps the Record → Ballot part of the auto-advance order observable;
        // the Andrew tour-record clip runs ~8.6 s, so a fixed early tick would jump before Ballot.)
        if (!jumped && order.includes("ballot")) {
          jumped = true;
          // tap a tile directly → jump to that stop
          const sel = '#pdx-first-visit-coach [data-pdxfc-tile="voice"]';
          if (vp.mobile) await p.tap(sel); else await p.click(sel);
          await p.waitForTimeout(700);
          const j = await snap(p);
          check(tag + ": tapping a Welcome tile during the tour jumps straight to that stop", j.spot === "voice" && j.coach, JSON.stringify(j));
          // voice mute from the corner dock silences audio but keeps the visual tour
          await p.click('#pdx-compass-dockctl [data-dock="voice"]');
          await p.waitForTimeout(300);
          const m = await p.evaluate(() => ({ paused: window.PDXCompassOverlay.isCompassPaused(), tour: document.documentElement.getAttribute("data-pdx-compass-tour"), pressed: document.querySelector('#pdx-compass-dockctl [data-dock="voice"]').getAttribute("aria-pressed") }));
          check(tag + ": corner pause button pauses Compass while the tour stays open", m.paused === true && m.tour === "active" && m.pressed === "true", JSON.stringify(m));
          // First welcome leaves the mic muted by default (stored '1'); the unlocked mic button toggles it.
          const micState = () => p.evaluate(() => ({ stored: localStorage.getItem("pdx_compass_mic_muted_v1"), muted: window.PDXCompassOverlay.micMuted(), pressed: document.querySelector('#pdx-compass-dockctl [data-dock="mic"]').getAttribute("aria-pressed"), locked: document.querySelector('#pdx-compass-dockctl [data-dock="mic"]').getAttribute("aria-disabled") === "true" }));
          const m0 = await micState();
          await p.click('#pdx-compass-dockctl [data-dock="mic"]');
          const m1 = await micState();
          await p.click('#pdx-compass-dockctl [data-dock="mic"]');
          const m2 = await micState();
          check(tag + ": corner mic-mute toggles and is remembered", !m0.locked && m0.muted === true && m0.stored === "1" && m1.muted === false && m1.stored !== "1" && m1.pressed === "false" && m2.muted === true && m2.stored === "1" && m2.pressed === "true", JSON.stringify({ before: m0, afterFirstClick: m1, afterSecondClick: m2 }));

          await p.click('#pdx-compass-dockctl [data-dock="voice"]'); // unmute again
          await p.waitForTimeout(300);
        }
        await p.waitForTimeout(1000);
      }
      check(tag + ": tour visits Record → Ballot → … → District Voice", order[0] === "record" && order.includes("ballot") && order[order.length - 1] === "voice", order.join(" → "));
      s = await snap(p);
      check(tag + ": outro clip plays and Compass glides back to the corner", s.clips.includes("tour-outro.mp3") && !s.docked, JSON.stringify(s));
      await p.waitForFunction(() => !document.documentElement.getAttribute("data-pdx-compass-tour"), null, { timeout: 12000 }).catch(() => {});
      s = await snap(p);
      check(tag + ": tour ends cleanly with Welcome still open and chat closed", !s.tour && s.coach && !s.chatOpen, JSON.stringify(s));
      check(tag + ": each stop played its own male-voice clip", ["tour-record.mp3", "tour-ballot.mp3", "tour-district.mp3", "tour-outro.mp3"].every((c) => s.clips.includes(c)), s.clips.join(","));
      await ctx.close();
    }

    // Skip ends the tour right away.
    {
      const ctx = await browser.newContext({ viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true });
      await ctx.addInitScript(logClips);
      const p = await ctx.newPage();
      await openFollowup(p);
      await p.tap('[data-followup="tour"]');
      await p.waitForTimeout(1200);
      await p.tap('#pdx-compass-tourbar [data-tour="next"]');
      await p.waitForTimeout(900);
      let s = await snap(p);
      check("mobile: Next advances to the 'Ballot & Location' direction pill", /^Ballot & Location$/i.test(s.step || "") && s.spot === "ballot", JSON.stringify(s));
      await p.tap('#pdx-compass-tourbar [data-tour="skip"]');
      await p.waitForTimeout(900);
      s = await snap(p);
      check("mobile: Skip ends the tour, Welcome stays open, chat stays closed", !s.tour && s.coach && !s.chatOpen && !s.docked, JSON.stringify(s));
      await ctx.close();
    }
  } finally {
    await browser.close();
  }

  // Mobile autoplay blocked → tap to hear.
  {
    const b2 = await chromium.launch({ executablePath: exe, args: ["--no-sandbox", "--autoplay-policy=document-user-activation-required"] });
    try {
      const ctx = await b2.newContext({ viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true });
      await ctx.addInitScript(logClips);
      await ctx.addInitScript(() => {
        // Emulate the mobile autoplay policy: clips reject until a real tap/click/key.
        window.__gest = false;
        for (const t of ["click", "touchend", "keydown"]) window.addEventListener(t, () => { window.__gest = true; }, true);
        const play = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function () {
          if (!window.__gest && String(this.src || "").includes("/assets/compass-audio/")) return Promise.reject(new DOMException("play() failed", "NotAllowedError"));
          return play.call(this);
        };
      });
      const p = await ctx.newPage();
      await p.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
      await p.waitForSelector("#pdx-compass-hero", { timeout: 15000 });
      await p.waitForFunction(() => { const c = document.querySelector(".pdx-co-hear"); return c && !c.hidden; }, null, { timeout: 8000 }).catch(() => {});
      // Tap-to-start welcome (intentional since the video-feedback polish): the intro never autoplays,
      // so on a blocked-autoplay mobile browser the hero waits on its own "Tap to let Compass introduce PolitiDex" button.
      const cue = await p.evaluate(() => {
        const b = document.querySelector('#pdx-compass-hero [data-hero="start"]');
        const shown = !!b && !b.hidden && getComputedStyle(b).display !== "none" && b.getBoundingClientRect().width > 0;
        const pill = document.querySelector(".pdx-co-hear");
        return { start: shown ? b.textContent.trim() : "", pill: pill && !pill.hidden ? pill.textContent.trim() : "", introPlays: window.__clips.filter((c) => c === "intro.mp3").length };
      });
      check("blocked autoplay: welcome waits on 'Tap to let Compass introduce PolitiDex' and intro has not played", /Tap to let Compass introduce PolitiDex/.test(cue.start) && cue.introPlays === 0, JSON.stringify(cue));
      await p.tap('#pdx-compass-hero [data-hero="start"]');
      await p.waitForTimeout(1500);
      const clips = await p.evaluate(() => window.__clips.filter((c) => c === "intro.mp3").length);
      const playing = await p.evaluate(() => { const c = document.querySelector(".pdx-co-hear"); return c && !c.hidden ? c.textContent.trim() : ""; });
      check("blocked autoplay: first tap plays the intro clip", clips === 1 && /Tap to mute/.test(playing), clips + " / " + playing);
      await ctx.close();
    } finally { await b2.close(); srv.close(); }
  }
}

await browserChecks();
console.log("\n" + passed + " passed, " + failures.length + " failed");
if (failures.length) { for (const f of failures) console.log("  FAIL: " + f); process.exit(1); }
