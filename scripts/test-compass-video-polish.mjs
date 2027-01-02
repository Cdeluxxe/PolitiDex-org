// ─────────────────────────────────────────────────────────────────────────────
// Tests — Compass video-feedback polish (7 fixes from Colt's mobile recordings)
// ─────────────────────────────────────────────────────────────────────────────
//  1. Chat restore before greeting + cross-page guided loop (find → reps) + Stop Compass
//  2. TTS: "Politi dex" pronunciation + raw (/p/slug) routes stripped before speech
//  3. Open-direction tour pills instead of Step n/4
//  4. First-visit Compass card, then Welcome; "Welcome back" after a 30-day lapse
//  5. Jarvis waveform visualizer
//  6. No empty vertical void in mobile chat sheet + compact rep mini-cards
//  7. Voting Location button wraps; Reps Contact/Compare balanced + Word vs. Action mini-stats
//
// Run: node scripts/test-compass-video-polish.mjs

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
// 1
const showChatBody = (js.match(/function showChat\(opts\) \{[\s\S]*?\n  \}/) || [""])[0];
check("1: showChat restores saved chat before appending the default greeting",
  showChatBody.indexOf("restoreChat();") > -1 && showChatBody.indexOf("restoreChat();") < showChatBody.indexOf("HELLO + ' ' + QUESTION"));
check("1: guided flow persisted in sessionStorage pdx_compass_guided_flow_v1", js.includes("'pdx_compass_guided_flow_v1'"));
check("1: Stop Compass control exists and clears the guided flow", js.includes('data-co="stop-compass"') && /function stopCompassGuide\(\) \{\s*(?:stopCompassSpeechForUser\(\);\s*)?clearGuided\(\);/.test(js));
check("1: /find guidance line", js.includes("Let's confirm your location — tap Detect or type your ZIP code"));
check("1: /reps resume line", js.includes("Your districts are set — here are your reps. Let's pick up right where we left off."));
check("1: find.html and reps.html load compass-overlay via shell-account-chip.js",
  /shell-account-chip\.js/.test(read("find.html")) && /shell-account-chip\.js/.test(read("reps.html")) && read("shell-account-chip.js").includes("/compass-overlay.js"));
// 2
check("2: formatForSpeech defined", /function formatForSpeech\(text\)/.test(js));
check("2: dynamic speechSynthesis replies go through formatForSpeech", js.includes("new root.SpeechSynthesisUtterance(formatForSpeech(text))"));
for (const k of ["intro", "tour-record", "tour-ballot", "tour-district"]) {
  const f = path.join(rootDir, "assets/compass-audio/" + k + ".mp3");
  const n = fs.existsSync(f) ? fs.statSync(f).size : 0;
  check("2: regenerated clip " + k + ".mp3 is non-empty", n > 4000, n + " bytes");
}
check("2: visible clip text still spelled PolitiDex", js.includes("welcome to PolitiDex."));
// 3
check("3: no Step n/4 labels remain", !/Step ' \+ \(i \+ 1\)|Step 1\/4/.test(js));
check("3: tour bar renders open-direction pills", js.includes("tourPillsHtml()") && css.includes(".pdx-co-tourpill"));
check("3: tour clips drop ordinal lead-ins", !/"First up, |"Next is |"And finally, /.test(js));
// 4
check("4: visitors returning after 30 days get a Welcome back greeting", js.includes("Welcome back!") && js.includes("pdx-co-welcome-back") && js.includes("VISIT_KIND === 'lapsed'"));
check("4: first-visit Compass card tap button labelled as Compass (never AI)", js.includes("Tap to let Compass introduce PolitiDex") && !/Tap to let (the )?AI/i.test(js) && !js.includes("function showTapToStart"));
// 5
check("5: Jarvis waveform in chat header", js.includes('id="pdx-co-jarvis-wave"') && (js.match(/<i><\/i>/g) || []).length >= 5);
check("5: Jarvis waveform animates for listening / thinking / speaking",
  ['listening', 'thinking', 'speaking'].every((st) => css.includes('[data-state="' + st + '"] .pdx-co-jarvis-wave i')));
// 6
check("6: mobile sheet log hugs content (flex: 0 1 auto)", /pdx-co-vv \.pdx-co-log \{\s*flex: 0 1 auto;/.test(css));
check("6: mobile chat sheet height auto, max 76dvh", /pdx-co-vv \.pdx-co-chat \{\s*height: auto;\s*max-height: min\(76dvh/.test(css));
check("6: rep mini-cards rendered for rep references", js.includes("pdx-co-repcard") && css.includes(".pdx-co-repcard"));
// 7
check("7: find.html USE THESE DISTRICTS button wraps", /\.pdx-map-result-use\{[^}]*white-space:normal;line-height:1\.25;text-align:center;/.test(read("find.html")));
check("7: reps seat actions are compact pills, not full-width bars", /\.wrm-seatacts \{ display: flex;/.test(read("reps.html")) && !/width: 100%; box-sizing: border-box; min-height: 44px/.test(read("reps.html")));
check("7: rep cards introduce the rep with Known-for stance tags + Record & stances pill", /function seatStances\(pid\)/.test(read("who-represents-me.js")) && read("who-represents-me.js").includes("seatStances(pid) +") && read("who-represents-me.js").includes('class="wrm-viewrec"'));
check("3: Word vs. Action mini-block renders an explicit % sign", read("who-represents-me.js").includes('class="wrm-wva-pct">%</small>'));
check("1: chat sheet resets the app.css section 3.5rem top padding", /section\.pdx-co-card\.pdx-co-chat[\s\S]{0,120}padding-top: 0\.6rem !important/.test(css));
const wrm = read("who-represents-me.js");
check("7: Word vs. Action mini-block uses the score and no kept/broken counts", /function seatWva\(pid\)/.test(wrm) && wrm.includes("seatWva(pid) +") && /d\.score/.test(wrm) && !/d\.kept/.test(wrm));

// vm: formatForSpeech
{
  const stubDoc = { readyState: "loading", documentElement: { classList: { toggle() {} }, setAttribute() {}, removeAttribute() {} }, addEventListener() {}, getElementById() { return null; }, querySelector() { return null; } };
  const win = { document: stubDoc, location: { pathname: "/about.html", search: "", hash: "" }, addEventListener() {}, CustomEvent: class {} };
  vm.createContext(win);
  vm.runInContext(js, win);
  const f = win.PDXCompassOverlay.formatForSpeech;
  check("2: formatForSpeech exported", typeof f === "function");
  if (typeof f === "function") {
    check("2: PolitiDex is spoken as Colt's pick 'Po-lit-e-Dex'", f("Welcome to PolitiDex.") === "Welcome to Po-lit-e-Dex." && f("Politidex tracks votes") === "Po-lit-e-Dex tracks votes");
    check("2: bare (/p/bmoore) stripped", f("See Blake Moore (/p/bmoore) for details.") === "See Blake Moore for details.", f("See Blake Moore (/p/bmoore) for details."));
    check("2: markdown [Name](/p/slug) → Name", f("Your rep is [John Curtis](/p/curtis).") === "Your rep is John Curtis.", f("Your rep is [John Curtis](/p/curtis)."));
    check("2: (/p/curtis) stripped", !/\/p\//.test(f("Open the record (/p/curtis)")));
  }
}

// ── Browser checks ───────────────────────────────────────────────────────────
let chromium = null;
for (const p of ["playwright-core", "/tmp/pw/node_modules/playwright-core", "/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core"]) {
  try { chromium = req(p).chromium; break; } catch (e) {}
}
const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => fs.existsSync(p));
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".woff": "font/woff", ".ttf": "font/ttf" };
function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((rq, rs) => {
      let p = decodeURIComponent((rq.url || "/").split("?")[0]);
      if (p === "/") p = "/index.html";
      let fp = path.join(rootDir, p);
      if (!fs.existsSync(fp) && fs.existsSync(fp + ".html")) fp = fp + ".html";
      if (!fp.startsWith(rootDir) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { rs.writeHead(404); rs.end("nope"); return; }
      rs.writeHead(200, { "content-type": MIME[path.extname(fp)] || "application/octet-stream" });
      fs.createReadStream(fp).pipe(rs);
    });
    srv.listen(0, "127.0.0.1", () => resolve(srv));
  });
}

const mobile = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };

async function browserChecks() {
  if (!chromium || !exe) { console.log("Browser checks skipped (playwright-core or Chrome unavailable)"); return; }
  console.log("Browser checks");
  const srv = await serve();
  const base = "http://127.0.0.1:" + srv.address().port;
  const browser = await chromium.launch({ executablePath: exe, args: ["--autoplay-policy=no-user-gesture-required"] });
  try {
    const overlays = (p) => p.evaluate(() => {
      const vis = (e) => !!e && !e.hidden && getComputedStyle(e).display !== "none" && e.getBoundingClientRect().height > 0;
      const h = document.getElementById("pdx-compass-hero");
      const c = document.getElementById("pdx-first-visit-coach");
      const ask = document.querySelector("#pdx-first-visit-coach .pdx-co-ask-compass");
      return {
        hero: vis(h), coach: vis(c),
        emblem: !!(h && h.querySelector(".pdx-co-hero-emblem svg")),
        text: h ? h.textContent.replace(/\s+/g, " ").trim() : "",
        oldButton: !!document.querySelector("#pdx-first-visit-coach .pdx-co-tap-start"),
        ask: vis(ask) ? ask.textContent.trim() : "",
        askAbove: !!ask && ask.nextElementSibling?.classList.contains("pdxfc-tiles") === true,
        askBg: ask ? getComputedStyle(ask).backgroundColor : "",
        tour: document.documentElement.getAttribute("data-pdx-compass-tour") === "active",
        followup: vis(document.getElementById("pdx-compass-followup")),
        greeting: vis(document.querySelector("#pdx-compass-overlay .pdx-co-welcome")),
        welcomeBack: document.querySelector(".pdx-co-welcome-back")?.textContent || null
      };
    });

    // First-time visitor, mobile: Compass card first, then Welcome with the tour
    {
      const ctx = await browser.newContext(mobile);
      const p = await ctx.newPage();
      await p.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
      await p.waitForSelector("#pdx-compass-hero", { state: "visible", timeout: 30000 }).catch(() => {});
      await p.waitForTimeout(2500);
      const first = await overlays(p);
      check("4 mobile first visit: Compass card with emblem shows first and alone",
        first.hero && first.emblem && !first.coach && /Hey, I’m Compass\. Welcome to PolitiDex/.test(first.text), JSON.stringify(first));
      const tap = await p.evaluate(() => { const b = document.querySelector('#pdx-compass-hero [data-hero="start"]'); return b ? { text: b.textContent.trim(), visible: !b.hidden && b.getBoundingClientRect().height > 0 } : null; });
      check("4 mobile first visit: 'Tap to let Compass introduce PolitiDex' button on the Compass card", !!tap && tap.visible && /Tap to let Compass introduce PolitiDex/.test(tap.text) && !/\bAI\b/.test(tap.text), JSON.stringify(tap));
      await p.screenshot({ path: "/tmp/compass-polish-welcome-mobile.png" });
      let tapped = null;
      if (tap) {
        await p.tap('#pdx-compass-hero [data-hero="start"]');
        await p.waitForTimeout(1500);
        tapped = await overlays(p);
      }
      check("4 mobile first visit: tapping closes the Compass card and starts the tour on Welcome",
        !!tapped && !tapped.hero && tapped.coach && tapped.tour && !tapped.oldButton, JSON.stringify(tapped));

      // Tour pills
      const tourBtn = await p.$('[data-followup="tour"]');
      if (!tourBtn) {
        // fall back: open via overlay API
        await p.evaluate(() => window.PDXCompassOverlay && window.PDXCompassOverlay.startTour && window.PDXCompassOverlay.startTour());
      } else {
        await p.tap('[data-followup="tour"]').catch(() => {});
      }
      await p.waitForTimeout(1500);
      let pills = await p.evaluate(() => [...document.querySelectorAll("#pdx-compass-tourbar [data-tour-pill]")].map((b) => ({ t: b.textContent.trim(), on: b.classList.contains("is-on") })));
      const barText = await p.evaluate(() => (document.getElementById("pdx-compass-tourbar") || {}).textContent || "");
      check("3: tour bar shows 4 open-direction pills", pills.length === 4 && ["Explore the Record", "Ballot & Location", "Join the People", "District Voice"].every((l, i) => pills[i] && pills[i].t === l), JSON.stringify(pills));
      check("3: no 'Step n/4' text in the tour bar", !/Step \d\/4/.test(barText), barText);
      if (pills.length === 4) {
        await p.tap('#pdx-compass-tourbar [data-tour-pill="3"]');
        await p.waitForTimeout(800);
        const st = await p.evaluate(() => ({ on: (document.querySelector("#pdx-compass-tourbar .pdx-co-tourpill.is-on") || {}).textContent, spot: document.querySelector(".pdx-co-tour-spot")?.getAttribute("data-pdxfc-tile") }));
        check("3: tapping District Voice pill jumps straight there (any order)", /District Voice/.test(st.on || "") && st.spot === "voice", JSON.stringify(st));
      }
      await ctx.close();
    }

    // First-time visitor, mobile: Not right now -> plain Welcome
    {
      const ctx = await browser.newContext(mobile);
      const p = await ctx.newPage();
      await p.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
      await p.waitForSelector("#pdx-compass-hero", { state: "visible", timeout: 30000 });
      await p.waitForTimeout(500);
      await p.tap('#pdx-compass-hero [data-hero="dismiss"]');
      await p.waitForTimeout(1200);
      const plain = await overlays(p);
      check("4 mobile Not right now: plain Welcome opens alone", plain.coach && !plain.hero && !plain.tour && !plain.followup && !plain.greeting, JSON.stringify(plain));
      check("4 mobile Not right now: small Ask Compass link above the tiles replaces the yellow button",
        !plain.oldButton && plain.ask === "Ask Compass" && plain.askAbove && plain.askBg === "rgba(0, 0, 0, 0)", JSON.stringify(plain));
      await p.evaluate(() => document.querySelector("#pdx-first-visit-coach .pdxfc-x")?.click());
      await p.waitForTimeout(3000);
      const closed = await overlays(p);
      check("4 mobile: closing Welcome brings no second Compass greeting", !closed.coach && !closed.hero && !closed.followup && !closed.greeting, JSON.stringify(closed));
      await ctx.close();
    }

    // Returning visitor: nothing until 30 days away, then Welcome back
    for (const days of [1, 31]) {
      const ctx = await browser.newContext(mobile);
      await ctx.addInitScript((days) => {
        try {
          localStorage.setItem("pdx_coach_seen", JSON.stringify({ v: 3, shows: 1, never: false }));
          localStorage.setItem("pdx_compass_overlay_welcomed_v1", "1");
          localStorage.setItem("pdx_compass_intro_seen_v1", "1");
          localStorage.setItem("pdx_last_visit_at", String(Date.now() - days * 86400000));
        } catch (e) {}
      }, days);
      const p = await ctx.newPage();
      await p.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
      await p.waitForTimeout(2500);
      const before = await overlays(p);
      if (days === 1) {
        check("4 returning visitor: no Welcome and no Compass card", !before.coach && !before.hero && !before.welcomeBack && !before.followup && !before.greeting, JSON.stringify(before));
      } else {
        check("4 returning after 30 days: Compass card shows first and alone", before.hero && !before.coach, JSON.stringify(before));
        await p.tap('#pdx-compass-hero [data-hero="dismiss"]', { timeout: 5000 }).catch(() => {});
        await p.waitForTimeout(1200);
        const wb = await overlays(p);
        check("4 returning after 30 days: Welcome shows 'Welcome back' Compass greeting", wb.coach && !wb.hero && !!wb.welcomeBack && /Welcome back/.test(wb.welcomeBack), JSON.stringify(wb));
        check("4 returning after 30 days: Ask Compass link is present once", await p.evaluate(() => document.querySelectorAll("#pdx-first-visit-coach .pdx-co-ask-compass").length === 1));
      }
      await ctx.close();
    }

    // Chat: restore, void, mini-cards, jarvis, cross-page loop
    {
      const ctx = await browser.newContext(mobile);
      const p = await ctx.newPage();
      await p.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
      await p.waitForFunction(() => !!window.PDXCompassOverlay, null, { timeout: 30000 });
      await p.evaluate(() => {
        sessionStorage.setItem(window.PDXCompassOverlay.CHAT_KEY, JSON.stringify([
          { role: "user", text: "Who is my senator?" },
          { role: "compass", text: "Your senator is [John Curtis](/p/curtis). Also see Blake Moore (/p/bmoore) and /p/lee." }
        ]));
      });
      await p.evaluate(() => window.PDXCompassOverlay.openProfile && null);
      // open chat via orb
      await p.evaluate(() => {
        const orb = document.querySelector("#pdx-compass-overlay .pdx-co-orb");
        if (orb) orb.click();
      });
      await p.waitForTimeout(800);
      // If orb toggles something else, force via type button
      let opened = await p.evaluate(() => { const c = document.querySelector(".pdx-co-chat"); return !!c && !c.hidden; });
      if (!opened) {
        await p.evaluate(() => { const b = document.querySelector('[data-co="type"]'); if (b) b.click(); });
        await p.waitForTimeout(600);
      }
      if (!opened) {
        // Use API if exposed
        opened = await p.evaluate(() => { const c = document.querySelector(".pdx-co-chat"); return !!c && !c.hidden; });
      }
      const chat = await p.evaluate(() => {
        const log = document.querySelector(".pdx-co-log");
        const msgs = log ? [...log.querySelectorAll(".pdx-co-msg")].map((m) => m.textContent) : [];
        const cards = log ? [...log.querySelectorAll(".pdx-co-repcard")].map((a) => ({ href: a.getAttribute("href"), name: a.querySelector(".pdx-co-repcard-name").textContent })) : [];
        const form = document.querySelector(".pdx-co-form");
        const first = log && log.firstElementChild;
        const sheet = document.querySelector(".pdx-co-chat");
        return {
          opened: !!sheet && !sheet.hidden,
          msgs, cards,
          logText: log ? log.textContent : "",
          jarvis: !!document.getElementById("pdx-co-jarvis-wave"),
          jarvisBars: document.querySelectorAll("#pdx-co-jarvis-wave i").length,
          gap: log && form && log.lastElementChild ? Math.round(form.getBoundingClientRect().top - log.lastElementChild.getBoundingClientRect().bottom) : null,
          sheetH: sheet ? Math.round(sheet.getBoundingClientRect().height) : null,
          stop: !!document.querySelector('[data-co="stop-compass"]')
        };
      });
      check("1: saved conversation restored instead of default greeting reset", chat.msgs.some((m) => /Who is my senator/.test(m)) && !chat.msgs.some((m) => /What's on your mind/.test(m)), JSON.stringify(chat.msgs));
      check("6: rep references render as compact mini-cards (curtis, bmoore, lee)", chat.cards.length === 3 && chat.cards[0].href === "/p/curtis" && /John Curtis/.test(chat.cards[0].name), JSON.stringify(chat.cards));
      check("6: no raw (/p/slug) text visible in chat", !/\(\/p\//.test(chat.logText) && !/(^|\s)\/p\//.test(chat.logText), chat.logText);
      check("5: Jarvis waveform present with 5 bars", chat.jarvis && chat.jarvisBars === 5, JSON.stringify(chat));
      check("6: chat sheet has no large empty void (gap last bubble → input ≤ 80px)", chat.gap != null && chat.gap <= 80, JSON.stringify({ gap: chat.gap, sheetH: chat.sheetH }));
      await p.evaluate(() => { const r = document.getElementById("pdx-compass-overlay"); r.setAttribute("data-state", "speaking"); });
      const anim = await p.evaluate(() => getComputedStyle(document.querySelector("#pdx-co-jarvis-wave i")).animationName);
      check("5: Jarvis bars animate while speaking", anim === "pdx-co-jarvis", anim);
      await p.evaluate(() => { document.getElementById("pdx-compass-overlay").setAttribute("data-state", "idle"); });
      await p.evaluate(() => { document.querySelectorAll('#pdx-first-visit-coach button').forEach((b) => { if (/not now|got it/i.test(b.textContent)) b.click(); }); const h = document.getElementById('pdx-compass-hero'); if (h) h.remove(); });
      await p.keyboard.press('Escape').catch(() => {});
      await p.waitForTimeout(800);
      await p.evaluate(() => { const c = document.querySelector('.pdx-co-chat'); if (c && c.hidden) { const o = document.querySelector('#pdx-compass-overlay .pdx-co-orb'); if (o) o.click(); } });
      await p.waitForTimeout(600);
      const headGap = await p.evaluate(() => { const c = document.querySelector(".pdx-co-chat"); const h = c.querySelector(".pdx-co-sheet-handle") || c.querySelector(".pdx-co-card-head"); return Math.round(h.getBoundingClientRect().top - c.getBoundingClientRect().top); });
      check("1 mobile: no wasted blank band above the Compass chat header (gap <= 16px)", headGap <= 16, "gap=" + headGap);
      const tabs = await p.evaluate(() => {
        const c = document.querySelector(".pdx-co-chat");
        const cr = c.getBoundingClientRect();
        const h = c.querySelector(".pdx-co-card-head");
        const handle = c.querySelector(".pdx-co-sheet-handle");
        const bs = [...h.querySelectorAll("button")].filter((b) => !b.hidden && b.getBoundingClientRect().width > 0);
        const rs = bs.map((b) => b.getBoundingClientRect());
        const overlap = rs.some((a, i) => rs.some((b, j) => j > i && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1));
        const clipped = bs.some((b) => b.scrollWidth > b.clientWidth + 1);
        const outside = rs.some((r) => r.left < cr.left - 1 || r.right > cr.right + 1);
        return { overlap, clipped, outside, handle: handle ? Math.round(handle.getBoundingClientRect().height) : 0, top: Math.round(h.getBoundingClientRect().top - cr.top), buttons: bs.map((b) => b.textContent.trim()) };
      });
      check("1 mobile: compact drag handle and readable, non-overlapping header tabs", tabs.handle <= 24 && tabs.top <= 32 && !tabs.overlap && !tabs.clipped && !tabs.outside && ["Tutorial", "Chat", "Profile"].every((t) => tabs.buttons.includes(t)), JSON.stringify(tabs));
      await p.screenshot({ path: "/tmp/compass-polish-chat-mobile.png" });

      // Start guided flow by clicking a /find link while in chat
      await p.evaluate(() => {
        const a = document.createElement("a");
        a.href = "/find.html"; a.id = "t-find-link"; a.textContent = "Voting Location";
        document.querySelector(".pdx-co-log").appendChild(a);
      });
      await Promise.all([p.waitForNavigation({ waitUntil: "domcontentloaded" }).catch(() => {}), p.click("#t-find-link")]);
      await p.waitForTimeout(2500);
      const onFind = await p.evaluate(() => ({ path: location.pathname, guided: sessionStorage.getItem("pdx_compass_guided_flow_v1"), prompt: (() => { const g = document.getElementById("pdx-compass-guide-prompt"); return g && !g.hidden ? g.textContent : null; })() }));
      check("1: navigating to /find stores active guided flow", /find/.test(onFind.path) && !!onFind.guided && /"active":true/.test(onFind.guided), JSON.stringify(onFind));
      check("1: /find shows compact guidance prompt", !!onFind.prompt && /confirm your location/.test(onFind.prompt), JSON.stringify(onFind.prompt));

      // Use-districts button wrap
      const wrap = await p.evaluate(() => { const b = document.querySelector(".pdx-map-result-use"); return b ? getComputedStyle(b).whiteSpace : null; });
      check("7: .pdx-map-result-use white-space normal", wrap === "normal", String(wrap));

      // Simulate location set and go to reps
      await p.evaluate(() => {
        localStorage.setItem("politidex_voter_location", JSON.stringify({ state: "Utah", city: "Layton", county: "Davis", district: "2", zip: "84041", src: "set" }));
        sessionStorage.setItem("pdx_finder_confirm", "1");
      });
      await p.goto(base + "/reps.html", { waitUntil: "domcontentloaded" });
      await p.waitForTimeout(3000);
      const onReps = await p.evaluate(() => {
        const log = document.querySelector(".pdx-co-log");
        const chat = document.querySelector(".pdx-co-chat");
        return {
          chatOpen: !!chat && !chat.hidden,
          msgs: log ? [...log.querySelectorAll(".pdx-co-msg")].map((m) => m.textContent) : [],
          guided: sessionStorage.getItem("pdx_compass_guided_flow_v1"),
          stopVisible: (() => { const b = document.querySelector('[data-co="stop-compass"]'); return !!b && !b.hidden; })()
        };
      });
      check("1: /reps resumes Compass with resume line", onReps.chatOpen && onReps.msgs.some((m) => /Your districts are set/.test(m)), JSON.stringify(onReps));
      check("1: prior chat history kept on /reps", onReps.msgs.some((m) => /Who is my senator/.test(m)), JSON.stringify(onReps.msgs));
      check("1: Stop Compass visible during guided flow", onReps.stopVisible, JSON.stringify(onReps));

      // Reps layout
      const reps = await p.evaluate(() => {
        const c = document.querySelector(".wrm-contact");
        const cmp = document.querySelector(".wrm-seatcompare .rs-entry");
        const wva = document.querySelectorAll(".wrm-wva").length;
        return { contact: c ? Math.round(c.getBoundingClientRect().width) : null, compare: cmp ? Math.round(cmp.getBoundingClientRect().width) : null, wva, rows: document.querySelectorAll(".wrm-row").length };
      });
      const lay = await p.evaluate(() => {
        const acts = document.querySelector(".wrm-seatacts");
        const pills = acts ? [...acts.querySelectorAll(".wrm-viewrec, .rs-entry, .wrm-contact")] : [];
        const tops = pills.map((b) => Math.round(b.getBoundingClientRect().top));
        const wva = document.querySelector(".wrm-wva");
        return {
          pills: pills.map((b) => b.textContent.trim() + "@" + Math.round(b.getBoundingClientRect().width) + "x" + Math.round(b.getBoundingClientRect().height)),
          sameRow: tops.length === 3 && Math.max(...tops) - Math.min(...tops) <= 2,
          actsW: acts ? Math.round(acts.getBoundingClientRect().width) : null,
          maxPillW: pills.length ? Math.max(...pills.map((b) => b.getBoundingClientRect().width)) : null,
          tags: document.querySelectorAll(".wrm-stances .wrm-stance").length,
          pct: wva ? wva.textContent : null
        };
      });
      check("7: Record & stances, Compare field and Contact are compact pills on one row", lay.sameRow && lay.maxPillW < lay.actsW * 0.6, JSON.stringify(lay));
      check("7: Known-for stance tags introduce the rep", lay.tags > 0, JSON.stringify(lay));
      check("3: Word vs. Action mini-block shows the percentage", /\d+%/.test(lay.pct || ""), JSON.stringify(lay.pct));
      check("7: Word vs. Action mini-stats shown beside portraits", reps.wva > 0, JSON.stringify(reps));
      // Show the reps layout itself: sit Compass back, then frame the first seat rows.
      await p.evaluate(() => { const q = document.querySelector('.pdx-co-chat [data-co="quiet"]'); if (q) q.click(); });
      await p.waitForTimeout(600);
      await p.evaluate(() => { const r = document.querySelector('.wrm-row'); if (r) window.scrollTo(0, r.getBoundingClientRect().top + window.scrollY - 70); });
      await p.waitForTimeout(500);
      await p.screenshot({ path: "/tmp/compass-polish-reps-mobile.png" });

      if (onReps.stopVisible) {
        await p.evaluate(() => document.querySelector('[data-co="stop-compass"]').click());
        await p.waitForTimeout(400);
        const after = await p.evaluate(() => sessionStorage.getItem("pdx_compass_guided_flow_v1"));
        check("1: Stop Compass clears the guided flow", !after, String(after));
      } else {
        check("1: Stop Compass clears the guided flow", false, "stop button not visible");
      }
      await ctx.close();
    }
  } finally {
    await browser.close();
    srv.close();
  }
}

await browserChecks();
console.log("\n" + passed + " passed, " + failures.length + " failed");
if (failures.length) { failures.forEach((f) => console.log("  FAIL: " + f)); process.exit(1); }
