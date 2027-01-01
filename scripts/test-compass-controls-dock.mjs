#!/usr/bin/env node
// Compass controls dock + All-Seeing Eye separation (Colt, Dec 27 2026):
//  - No mic / Compass mode buttons in the top All-Seeing Eye bar.
//  - The Eye caption strip is search-only: no Compass trigger, no Tour / Full screen,
//    and it never mirrors Compass greetings or captions.
//  - The sitewide Eye offers no "Ask Compass" handoff.
//  - Mic, connect, and tuck live in the bottom-right dock, including while idle,
//    and the dock never jumps to the top-right while the chat drawer is open.
//  - Compass modal header: "Write only" removed; "Walkthroughs" renamed "Tutorial",
//    hidden after 3 visits or once the guided tour is finished or skipped.
// Run: node scripts/test-compass-controls-dock.mjs
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { createRequire } from "node:module";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let passed = 0, failed = 0;
function check(name, cond, detail = "") {
  if (cond) { passed++; console.log("  ✓ " + name); }
  else { failed++; console.error("  ✗ " + name + (detail ? " — " + detail : "")); }
}

const indexHtml = read("index.html");
const sitewide = read("all-seeing-eye-sitewide.js");
const overlayJs = read("compass-overlay.js");

console.log("Static checks");
const eyeStart = indexHtml.indexOf('id="pdx-eye"');
const eyeEnd = indexHtml.indexOf("<!-- Mobile menu -->", eyeStart);
const eyeMarkup = indexHtml.slice(eyeStart, eyeEnd > eyeStart ? eyeEnd : eyeStart + 6000);
check("homepage All-Seeing Eye bar has no mic button", !eyeMarkup.includes('data-co-bar="mic"'));
check("homepage All-Seeing Eye bar has no Compass controls group", !eyeMarkup.includes("pdx-co-bar-controls"));
check("homepage Eye caption strip has no Compass triggers (ask / tour / Full screen / Tour)",
  !eyeMarkup.includes('data-co-bar="tour"') && !eyeMarkup.includes('>Tour</button>'));
check("homepage Eye search field, clear button, and caption strip remain",
  eyeMarkup.includes('id="pdx-eye-input"') && eyeMarkup.includes('id="pdx-eye-clear"') && eyeMarkup.includes('id="pdx-compass-topstrip"'));
check("homepage Eye caption does not invite Compass", !eyeMarkup.includes("ask Compass anything"));
check("sitewide Eye overlay markup has no Compass bar controls", !sitewide.includes("pdx-co-bar-controls") && !sitewide.includes('data-co-bar=' + String.fromCharCode(92) + '"mic'));
check("sitewide Eye no longer injects the Ask Compass handoff button", !sitewide.includes("btn.className = 'pdx-eyesw-ask'"));
check("standalone Compass strip has no Full screen / Tour buttons",
  !overlayJs.includes('data-co-bar="tour" aria-label="Guided tour of PolitiDex"') && !overlayJs.includes(">Full screen</button>"));
check("Eye caption strip ignores Compass lines", overlayJs.includes("text = EYE_STRIP_LINE;") && overlayJs.includes("el.hidden = false; // captions stay with Compass"));
check("bottom-right dock still builds mic, connect, and tuck controls",
  overlayJs.includes('class="pdx-co-dockbtn" data-dock="mic"') && overlayJs.includes('data-dock="pause"') && overlayJs.includes('data-dock="tuck"'));
check("dock mic tap still toggles the mic", /if \(kind === 'mic'\) toggleMicMuted\(\);/.test(overlayJs));
check("dock controls are no longer hidden while Compass idles on the unified top strip",
  !/!inTopStrip && !heroShowing;/.test(overlayJs) && /!ui\.root\.hidden && !heroShowing;/.test(overlayJs));
check("dock controls still hide while the Compass hello is open and when tucked",
  /var heroShowing = !!\(heroActive && heroEl && !heroEl\.hidden/.test(overlayJs) &&
  /if \(isCompassTucked\(\)\) \{\s*dockCtlEl\.hidden = true;/.test(overlayJs));
check("dock parks at the bottom-right corner when the orb is hidden (chat open)",
  /var orbHidden = !r \|\| !r\.width \|\| !r\.height;/.test(overlayJs) && /if \(away \|\| orbHidden\) \{/.test(overlayJs));
check("Compass modal header no longer has the Write only button", !overlayJs.includes("pdx-co-write-only\" data-co"));
check("Walkthroughs button is renamed Tutorial",
  overlayJs.includes('aria-label="Tutorial">Tutorial</button>') && !overlayJs.includes(">Walkthroughs</button>"));
check("Tutorial hides after more than 3 visits or once the tour is done/skipped",
  /return tutorialVisitCount\(\) > 3;/.test(overlayJs) && /TUTORIAL_DONE_KEY/.test(overlayJs) &&
  /function endTour\(skip\) \{\s*if \(!tourActive\) return;\s*try \{ markTutorialDone\(\); \}/.test(overlayJs));

const require = createRequire(import.meta.url);
let playwright = null;
for (const mod of ["playwright-core", "/tmp/pd730/node_modules/playwright-core", "playwright"]) {
  try { playwright = require(mod); break; } catch {}
}

if (!playwright) {
  console.log("Browser checks skipped (playwright-core not installed)");
} else {
  const MIME = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".mjs": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".mp3": "audio/mpeg", ".woff2": "font/woff2" };
  const srv = await new Promise((resolve) => {
    const s = http.createServer((req, res) => {
      const clean = (req.url || "/").split("?")[0];
      const rel = clean === "/" ? "index.html" : clean.replace(/^\/+/, "");
      const fp = path.join(ROOT, rel);
      if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { "content-type": MIME[path.extname(fp)] || "application/octet-stream" });
      fs.createReadStream(fp).pipe(res);
    });
    s.listen(0, "127.0.0.1", () => resolve(s));
  });
  const base = "http://127.0.0.1:" + srv.address().port;
  const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => fs.existsSync(p));
  const browser = await playwright.chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ["--no-sandbox", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
  const visible = (el) => !!el && !el.hidden && getComputedStyle(el).display !== "none" && el.getBoundingClientRect().width > 0;
  try {
    for (const vp of [{ label: "mobile-390", width: 390, height: 844, mobile: true }, { label: "desktop-1280", width: 1280, height: 800, mobile: false }]) {
      console.log("Browser checks " + vp.label);
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.mobile, hasTouch: vp.mobile, permissions: ["microphone"] });
      await ctx.addInitScript(() => {
        localStorage.setItem("pdx_coach_seen", JSON.stringify({ v: 3, shows: 0, never: true }));
        localStorage.setItem("pdx_compass_intro_seen_v1", "1");
      });
      const p = await ctx.newPage();
      await p.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
      await p.waitForTimeout(3000);
      const gb = await p.$("text=GOT IT");
      if (gb && await gb.isVisible().catch(() => false)) { await gb.click().catch(() => {}); await p.waitForTimeout(1200); }

      const idle = await p.evaluate(() => {
        const vis = (el) => !!el && !el.hidden && getComputedStyle(el).display !== "none" && el.getBoundingClientRect().width > 0;
        const eye = document.getElementById("pdx-eye");
        const dock = document.getElementById("pdx-compass-dockctl");
        const orb = document.querySelector("#pdx-compass-overlay .pdx-co-orb-wrap");
        const dr = dock && dock.getBoundingClientRect();
        const or = orb && orb.getBoundingClientRect();
        return {
          topMic: !!eye.querySelector('[data-co-bar="mic"]'),
          visibleTriggers: [...eye.querySelectorAll("[data-co-bar]")].filter(vis).length,
          stripButtons: document.querySelectorAll("#pdx-compass-topstrip button").length,
          stripText: document.getElementById("pdx-compass-topstrip-text")?.textContent || "",
          dockVisible: vis(dock),
          dockBtns: dock ? [...dock.querySelectorAll("[data-dock]")].map((b) => b.getAttribute("data-dock")) : [],
          dockRight: dr ? Math.round(dr.right) : 0,
          orbLeft: or ? Math.round(or.left) : 0,
          orbVisible: vis(orb),
          vw: window.innerWidth,
          vh: window.innerHeight,
          overflowX: document.documentElement.scrollWidth - window.innerWidth
        };
      });
      check(vp.label + ": idle top Eye bar shows no mic or Compass trigger buttons",
        !idle.topMic && idle.visibleTriggers === 0 && idle.stripButtons === 0, JSON.stringify(idle));
      check(vp.label + ": Eye caption strip is search-only", /Search the record/.test(idle.stripText) && !/Compass/.test(idle.stripText), idle.stripText);
      check(vp.label + ": idle bottom-right dock shows mic, connect, and tuck beside the corner Compass",
        idle.dockVisible && idle.orbVisible && ["mic", "pause", "tuck"].every((k) => idle.dockBtns.includes(k)) && idle.dockRight <= idle.orbLeft + 2 && idle.orbLeft > idle.vw / 2,
        JSON.stringify(idle));
      check(vp.label + ": no horizontal overflow", idle.overflowX <= 1, JSON.stringify(idle));

      await p.click("#pdx-compass-topstrip .pdx-co-topstrip-line", { force: true }).catch(() => {});
      await p.waitForTimeout(700);
      const afterStrip = await p.evaluate(() => document.getElementById("pdx-compass-overlay")?.getAttribute("data-mode"));
      check(vp.label + ": clicking the Eye caption strip does not open Compass", afterStrip !== "chat", String(afterStrip));

      const micState = () => p.evaluate(() => {
        const m = document.querySelector('#pdx-compass-dockctl [data-dock="mic"]');
        const A = window.PDXCompassOverlay;
        return { label: m && m.getAttribute("aria-label"), muted: A.micMuted(), loop: A.voiceLoopActive() };
      });
      const before = await micState();
      await p.click('#pdx-compass-dockctl [data-dock="mic"]', { force: true });
      await p.waitForTimeout(1200);
      const after = await micState();
      check(vp.label + ": tapping the dock mic unmutes and starts listening",
        before.muted === true && after.muted === false && after.loop === true && /^Mute mic/.test(after.label || ""),
        JSON.stringify({ before, after }));
      await p.click('#pdx-compass-dockctl [data-dock="mic"]', { force: true });
      await p.waitForTimeout(800);

      await p.click("#pdx-eye-input");
      await p.fill("#pdx-eye-input", "save act");
      await p.waitForTimeout(1500);
      const search = await p.evaluate(() => {
        const pan = document.getElementById("pdx-eye-panel");
        return { open: !!pan && getComputedStyle(pan).display !== "none" && pan.textContent.trim().length > 0, mode: document.getElementById("pdx-compass-overlay")?.getAttribute("data-mode") };
      });
      check(vp.label + ": All-Seeing Eye search still returns results without opening Compass", search.open && search.mode !== "chat", JSON.stringify(search));
      await p.keyboard.press("Escape").catch(() => {});
      await ctx.close();

      // Compass chat open: dock stays bottom-right, no Write only, Tutorial shown on visit 1.
      const ctx2 = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.mobile, hasTouch: vp.mobile });
      await ctx2.addInitScript(() => {
        localStorage.setItem("pdx_coach_seen", JSON.stringify({ v: 3, shows: 0, never: true }));
        localStorage.setItem("pdx_compass_intro_seen_v1", "1");
      });
      const p2 = await ctx2.newPage();
      await p2.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
      await p2.waitForTimeout(3000);
      const gb2 = await p2.$("text=GOT IT");
      if (gb2 && await gb2.isVisible().catch(() => false)) { await gb2.click().catch(() => {}); await p2.waitForTimeout(1200); }
      await p2.click("#pdx-compass-overlay .pdx-co-orb", { force: true }).catch(() => {});
      await p2.waitForTimeout(1500);
      const open = await p2.evaluate(() => {
        const vis = (el) => !!el && !el.hidden && getComputedStyle(el).display !== "none" && el.getBoundingClientRect().width > 0;
        const dock = document.getElementById("pdx-compass-dockctl");
        const dr = dock && dock.getBoundingClientRect();
        const tut = document.querySelector('[data-co="walkthroughs"]');
        const chat = document.querySelector(".pdx-co-chat");
        const strip = document.getElementById("pdx-compass-topstrip");
        const sr = strip && strip.getBoundingClientRect();
        const cr = chat && chat.getBoundingClientRect();
        const overlap = sr && cr && vis(strip) && vis(chat) && !(sr.right <= cr.left || sr.left >= cr.right || sr.bottom <= cr.top || sr.top >= cr.bottom);
        return {
          mode: document.getElementById("pdx-compass-overlay")?.getAttribute("data-mode"),
          dockVisible: vis(dock),
          dockTop: dr ? Math.round(dr.top) : -1,
          vh: window.innerHeight,
          writeOnly: [...document.querySelectorAll(".pdx-co-head-actions button")].some((b) => /write only/i.test(b.textContent)),
          headButtons: [...document.querySelectorAll(".pdx-co-head-actions button")].map((b) => b.textContent.trim()),
          tutorial: tut ? tut.textContent.trim() : null,
          tutorialVisible: vis(tut),
          visits: localStorage.getItem("pdx_tutorial_visits_v1"),
          stripText: document.getElementById("pdx-compass-topstrip-text")?.textContent || "",
          overlap: !!overlap
        };
      });
      check(vp.label + ": Compass chat opens from the bottom-right Compass", open.mode === "chat", JSON.stringify(open));
      // Batch C (item 2): the compact chat panel carries Minimize / Pause /
      // End session itself, and the parked corner pill sat on top of that row,
      // so the pill now steps aside while the chat is open.
      check(vp.label + ": with chat open the dock pill steps aside (the panel has its own controls)",
        !open.dockVisible, JSON.stringify(open));
      check(vp.label + ": Compass modal header has no Write only and shows Tutorial on visit 1",
        !open.writeOnly && open.tutorial === "Tutorial" && open.tutorialVisible && open.visits === "1", JSON.stringify(open));
      check(vp.label + ": Eye strip does not say Compass lines and does not overlap the Compass modal",
        !/Compass/.test(open.stripText) && !open.overlap, JSON.stringify(open));
      await ctx2.close();
    }

    // Tutorial auto-hide after more than 3 visits
    console.log("Browser checks tutorial visits");
    const ctx3 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await ctx3.addInitScript(() => {
      localStorage.setItem("pdx_coach_seen", JSON.stringify({ v: 3, shows: 0, never: true }));
      localStorage.setItem("pdx_compass_intro_seen_v1", "1");
    });
    const p3 = await ctx3.newPage();
    const seen = [];
    for (let v = 1; v <= 4; v++) {
      if (v > 1) await p3.evaluate(() => sessionStorage.removeItem("pdx_tutorial_visit_counted_v1")).catch(() => {});
      await p3.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
      await p3.waitForTimeout(2800);
      const g = await p3.$("text=GOT IT");
      if (g && await g.isVisible().catch(() => false)) { await g.click().catch(() => {}); await p3.waitForTimeout(800); }
      await p3.click("#pdx-compass-overlay .pdx-co-orb", { force: true }).catch(() => {});
      await p3.waitForTimeout(1000);
      seen.push(await p3.evaluate(() => {
        const t = document.querySelector('[data-co="walkthroughs"]');
        return { visits: localStorage.getItem("pdx_tutorial_visits_v1"), visible: !!t && !t.hidden && getComputedStyle(t).display !== "none" };
      }));
    }
    check("Tutorial shows on visits 1 through 3 and hides on visit 4",
      seen.length === 4 && seen[0].visible && seen[1].visible && seen[2].visible && !seen[3].visible && seen[3].visits === "4",
      JSON.stringify(seen));
    await ctx3.close();
  } finally {
    await browser.close();
    srv.close();
  }
}

console.log("\n" + passed + " passed, " + failed + " failed");
if (failed) process.exit(1);
