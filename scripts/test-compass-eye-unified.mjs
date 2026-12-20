#!/usr/bin/env node
// Unified Compass + All-Seeing Eye bar verification suite.
// Checks:
//   1. Single unified assistant surface (no duplicate competing Compass + Eye UI when idle).
//   2. Idle slim sticky top strip shows Truth North emblem, Compass's latest line,
//      Ask + Tour triggers, and synced mic/voice mute controls.
//   3. Active tour / pointing mode glides with karaoke bubble and updates the top strip
//      with the latest spoken line upon completion, then hands back to topstrip.
//   4. Mobile (390x844, 412x900) + desktop (1280x800) layout clearance: slim top strip,
//      hero headline clear below .pdx-eye-row, zero horizontal overflow.

import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { createRequire } from "node:module";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const indexHtml = read("index.html");
const overlayJs = read("compass-overlay.js");
const overlayCss = read("compass-overlay.css");

let passed = 0, failed = 0;
function check(name, cond, detail = "") {
  if (cond) { passed++; console.log("  ✓ " + name); }
  else { failed++; console.error("  ✗ " + name + (detail ? " — " + detail : "")); }
}

console.log("Static checks");
check("index.html has Truth North emblem button in #pdx-eye",
  indexHtml.includes('id="pdx-eye-compass-btn"') && indexHtml.includes("/assets/compass-truth-north.png"));
check("index.html has unified Ask, mic-mute, and voice-mute controls in .pdx-eye-field",
  indexHtml.includes('data-co-bar="ask"') && indexHtml.includes('data-co-bar="mic"') && indexHtml.includes('data-co-bar="voice"'));
check("index.html has slim single-line #pdx-compass-topstrip with Tour trigger",
  indexHtml.includes('id="pdx-compass-topstrip"') && indexHtml.includes('id="pdx-compass-topstrip-text"') && indexHtml.includes('data-co-bar="tour"'));
check("compass-overlay.css hides floating corner orb when idle in unified topstrip mode",
  overlayCss.includes('#pdx-compass-overlay[data-unified-eye="true"][data-surface="topstrip"] .pdx-co-orb-wrap'));
check("compass-overlay.js wires syncUnifiedSurface, setTopStripLine, and launchGuidedTour",
  overlayJs.includes("function syncUnifiedSurface()") && overlayJs.includes("function setTopStripLine(") && overlayJs.includes("function launchGuidedTour()"));

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".mp3": "audio/mpeg",
  ".woff2": "font/woff2"
};

function startServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const clean = (req.url || "/").split("?")[0];
      const rel = clean === "/" ? "index.html" : clean.replace(/^\/+/, "");
      const fp = path.join(ROOT, rel);
      if (fp.startsWith(ROOT) && fs.existsSync(fp) && fs.statSync(fp).isFile()) {
        const ext = path.extname(fp).toLowerCase();
        res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
        fs.createReadStream(fp).pipe(res);
      } else {
        res.writeHead(404);
        res.end("not found");
      }
    });
    srv.listen(0, "127.0.0.1", () => resolve({ srv, base: "http://127.0.0.1:" + srv.address().port }));
  });
}

const require = createRequire(import.meta.url);
let playwright = null;
for (const mod of ["playwright-core", "/tmp/pw/node_modules/playwright-core", "playwright"]) {
  try { playwright = require(mod); break; } catch {}
}
if (!playwright) {
  console.error("  ✗ playwright not found");
  process.exit(1);
}

const SHOT = process.env.PDX_SHOTS === "1";
const { srv, base } = await startServer();
const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => fs.existsSync(p));
const browser = await playwright.chromium.launch({ headless: true, executablePath: exe, args: ["--no-sandbox"] });

console.log("Browser checks");
try {
  const viewports = [
    { label: "mobile-390", width: 390, height: 844, isMobile: true, hasTouch: true },
    { label: "mobile-412", width: 412, height: 900, isMobile: true, hasTouch: true },
    { label: "desktop-1280", width: 1280, height: 800, isMobile: false, hasTouch: false }
  ];

  for (const vp of viewports) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, hasTouch: vp.hasTouch });
    await ctx.addInitScript(() => {
      localStorage.setItem("pdx_coach_seen", JSON.stringify({ v: 3, shows: 0, never: true }));
      localStorage.setItem("pdx_compass_intro_seen_v1", "1");
    });
    const p = await ctx.newPage();
    await p.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
    await p.waitForTimeout(900);

    const idle = await p.evaluate(() => {
      const ov = document.getElementById("pdx-compass-overlay");
      const orbWrap = ov && ov.querySelector(".pdx-co-orb-wrap");
      const dock = document.getElementById("pdx-compass-dockctl");
      const strip = document.getElementById("pdx-compass-topstrip");
      const txt = document.getElementById("pdx-compass-topstrip-text");
      const embImg = document.querySelector("#pdx-eye-compass-btn img");
      const eyeRow = document.querySelector(".pdx-eye-row");
      const heroH1 = document.querySelector("#hero h1");
      const sr = strip ? strip.getBoundingClientRect() : null;
      const er = eyeRow ? eyeRow.getBoundingClientRect() : null;
      const hr = heroH1 ? heroH1.getBoundingClientRect() : null;
      const or = orbWrap ? orbWrap.getBoundingClientRect() : null;
      return {
        unified: ov?.getAttribute("data-unified-eye"),
        surface: ov?.getAttribute("data-surface"),
        orbDisplay: orbWrap ? getComputedStyle(orbWrap).display : "none",
        orbW: or ? or.width : 0,
        dockHidden: !dock || dock.hidden || getComputedStyle(dock).display === "none",
        stripVisible: !!strip && !strip.hidden && !!sr && sr.width > 100 && sr.height > 14,
        stripH: sr ? Math.round(sr.height) : 0,
        stripText: txt ? txt.textContent.trim() : "",
        embLoaded: !!embImg && embImg.complete && embImg.naturalWidth > 0,
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
        eyeBottom: er ? Math.round(er.bottom) : 0,
        heroTop: hr ? Math.round(hr.top) : 0,
        heroGap: (er && hr) ? Math.round(hr.top - er.bottom) : -999
      };
    });

    check(vp.label + ": unified idle mode docks in topstrip with zero duplicate floating orb",
      idle.unified === "true" && idle.surface === "topstrip" && idle.orbDisplay === "none" && idle.orbW === 0 && idle.dockHidden,
      JSON.stringify(idle));
    check(vp.label + ": slim sticky top strip is single-line (<= 28px), shows caption & Truth North emblem",
      idle.stripVisible && idle.stripH <= 28 && idle.stripText.length > 10 && idle.embLoaded,
      JSON.stringify(idle));
    check(vp.label + ": zero horizontal overflow and hero headline clears .pdx-eye-row (>= 24px)",
      idle.overflowX <= 1 && idle.heroGap >= 24,
      JSON.stringify({ overflowX: idle.overflowX, eyeBottom: idle.eyeBottom, heroTop: idle.heroTop, heroGap: idle.heroGap }));

    if (SHOT && (vp.label === "mobile-390" || vp.label === "desktop-1280")) {
      await p.evaluate(() => { const sp = document.getElementById("pdx-boot-splash") || document.querySelector(".pdx-splash, #splash"); if (sp) sp.remove(); });
      await p.waitForTimeout(300);
      await p.screenshot({ path: "/tmp/compass-eye-unified-" + vp.label + "-idle.png" });
    }

    // Mute controls sync from top strip
    await p.click('#pdx-eye [data-co-bar="voice"]');
    await p.click('#pdx-eye [data-co-bar="mic"]');
    const muted = await p.evaluate(() => ({
      vBar: document.querySelector('#pdx-eye [data-co-bar="voice"]')?.getAttribute("aria-pressed"),
      mBar: document.querySelector('#pdx-eye [data-co-bar="mic"]')?.getAttribute("aria-pressed"),
      vDock: document.querySelector('#pdx-compass-dockctl [data-dock="voice"]')?.getAttribute("aria-pressed"),
      mDock: document.querySelector('#pdx-compass-dockctl [data-dock="mic"]')?.getAttribute("aria-pressed"),
      vLS: localStorage.getItem("pdx_compass_voice_muted_v1"),
      mLS: localStorage.getItem("pdx_compass_mic_muted_v1")
    }));
    check(vp.label + ": top strip mic & voice mute buttons toggle, persist, and sync with dock",
      muted.vBar === "true" && muted.mBar === "true" && muted.vDock === "true" && muted.mDock === "true" && muted.vLS === "1" && muted.mLS === "1",
      JSON.stringify(muted));
    await p.click('#pdx-eye [data-co-bar="voice"]');
    await p.click('#pdx-eye [data-co-bar="mic"]');

    // Ask button opens unified Compass drawer, updates top strip line, and Sit Back returns to topstrip
    await p.click('#pdx-eye [data-co-bar="ask"]');
    await p.waitForTimeout(300);
    const chatOpen = await p.evaluate(() => ({
      mode: document.getElementById("pdx-compass-overlay")?.getAttribute("data-mode"),
      surface: document.getElementById("pdx-compass-overlay")?.getAttribute("data-surface"),
      chatVisible: !document.querySelector(".pdx-co-chat")?.hidden,
      line: window.PDXCompassOverlay.getTopStripLine()
    }));
    check(vp.label + ": Ask trigger opens unified Compass drawer and updates top strip line",
      chatOpen.mode === "chat" && chatOpen.surface === "active" && chatOpen.chatVisible && /Compass|mind/i.test(chatOpen.line),
      JSON.stringify(chatOpen));

    await p.click('.pdx-co-chat [data-co="quiet"]');
    await p.waitForTimeout(300);
    const backIdle = await p.evaluate(() => ({
      mode: document.getElementById("pdx-compass-overlay")?.getAttribute("data-mode"),
      surface: document.getElementById("pdx-compass-overlay")?.getAttribute("data-surface"),
      orbDisplay: getComputedStyle(document.querySelector(".pdx-co-orb-wrap")).display
    }));
    check(vp.label + ": closing drawer returns cleanly to topstrip idle surface",
      backIdle.mode === "idle" && backIdle.surface === "topstrip" && backIdle.orbDisplay === "none",
      JSON.stringify(backIdle));

    // All-Seeing Eye search field remains interactive
    await p.click("#pdx-eye-input");
    await p.fill("#pdx-eye-input", "H.R. 1");
    await p.waitForTimeout(150);
    const eyeSearch = await p.evaluate(() => ({
      focused: document.getElementById("pdx-eye")?.classList.contains("is-focus"),
      val: document.getElementById("pdx-eye-input")?.value
    }));
    check(vp.label + ": All-Seeing Eye search input still focuses and accepts queries",
      eyeSearch.focused && eyeSearch.val === "H.R. 1", JSON.stringify(eyeSearch));
    await p.fill("#pdx-eye-input", "");
    await p.evaluate(() => document.getElementById("pdx-eye-input")?.blur());

    // Guided tour launched from top strip -> active gliding mode with karaoke bubble -> returns cleanly to topstrip
    if (vp.label === "mobile-390" || vp.label === "desktop-1280") {
      await p.click('#pdx-eye [data-co-bar="tour"]');
      await p.waitForTimeout(900);
      const tourState = await p.evaluate(() => {
        const ov = document.getElementById("pdx-compass-overlay");
        const orbWrap = ov && ov.querySelector(".pdx-co-orb-wrap");
        const k = document.getElementById("pdx-compass-karaoke");
        const dock = document.getElementById("pdx-compass-dockctl");
        return {
          tourAttr: document.documentElement.getAttribute("data-pdx-compass-tour"),
          surface: ov?.getAttribute("data-surface"),
          orbVisible: !!orbWrap && getComputedStyle(orbWrap).display !== "none" && orbWrap.getBoundingClientRect().width > 30,
          karaokeVisible: !!k && !k.hidden && (k.textContent || "").includes("Explore the Record"),
          dockVisible: !!dock && !dock.hidden,
          topLine: window.PDXCompassOverlay.getTopStripLine()
        };
      });
      check(vp.label + ": Tour trigger activates gliding emblem + karaoke bubble + live top strip line",
        tourState.tourAttr === "active" && tourState.surface === "active" && tourState.orbVisible && tourState.karaokeVisible && tourState.dockVisible && tourState.topLine.includes("Explore the Record"),
        JSON.stringify(tourState));

      if (SHOT && vp.label === "mobile-390") {
        await p.screenshot({ path: "/tmp/compass-eye-unified-mobile-tour.png" });
      }

      // Skip tour and dismiss Welcome -> returns to unified topstrip with latest spoken line
      await p.click('#pdx-compass-tourbar [data-tour="skip"]');
      await p.waitForTimeout(300);
      await p.evaluate(() => {
        const closeBtn = document.querySelector('#pdx-first-visit-coach [data-pdxfc-close], #pdx-first-visit-coach .pdxfc-close, #pdx-first-visit-coach button[aria-label*="Close"]');
        if (closeBtn) closeBtn.click();
        else { const m = document.getElementById("pdx-first-visit-coach"); if (m) m.remove(); }
      });
      await p.waitForTimeout(600);
      const afterTour = await p.evaluate(() => ({
        tourAttr: document.documentElement.getAttribute("data-pdx-compass-tour"),
        surface: document.getElementById("pdx-compass-overlay")?.getAttribute("data-surface"),
        orbDisplay: getComputedStyle(document.querySelector(".pdx-co-orb-wrap")).display,
        dockHidden: document.getElementById("pdx-compass-dockctl")?.hidden !== false,
        topLine: window.PDXCompassOverlay.getTopStripLine()
      }));
      check(vp.label + ": finishing tour + closing Welcome hands back to unified topstrip with latest line",
        !afterTour.tourAttr && afterTour.surface === "topstrip" && afterTour.orbDisplay === "none" && afterTour.dockHidden && afterTour.topLine.includes("Explore the Record"),
        JSON.stringify(afterTour));
    }

    await ctx.close();
  }
} finally {
  await browser.close();
  srv.close();
}

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
