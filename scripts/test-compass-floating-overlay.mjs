// ─────────────────────────────────────────────────────────────────────────────
// Tests — Floating North-Star Compass overlay + Compass Settings
// ─────────────────────────────────────────────────────────────────────────────
// Run: node scripts/test-compass-floating-overlay.mjs
//
// Static contract checks always run. Browser checks run when playwright-core and
// a Chrome/Chromium binary are available (skipped, not failed, otherwise).

import fs from "node:fs";
import path from "node:path";
import { execSync, spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(rootDir, p), "utf8");

let passed = 0;
const failures = [];
function check(name, cond, detail) {
  if (cond) { passed++; console.log("  ✓ " + name); }
  else { failures.push(name + (detail ? " — " + detail : "")); console.log("  ✗ " + name + (detail ? " — " + detail : "")); }
}

const js = read("compass-overlay.js");
const css = read("compass-overlay.css");
const compassHtml = read("compass.html");
const chip = read("shell-account-chip.js");
const core = read("netlify/lib/stance-guide-agent-core.mjs");
const funded = read("stance-guide-funded.js");

console.log("Static checks");

const tips = {};
for (const m of js.matchAll(/data-point="(north|east|south|west)" data-tip-x="([\d.]+)" data-tip-y="([\d.]+)"/g)) {
  tips[m[1]] = { x: +m[2], y: +m[3] };
}
const tnEmblem = js.includes('data-emblem="truth-north-eye"');
const cx = tnEmblem ? 60 : 50, cy = tnEmblem ? 60 : 54;
const len = (p) => (p ? Math.hypot(p.x - cx, p.y - cy) : 0);
check("SVG declares north-dominant rose", js.includes('data-north-dominant="true"'));
check("North point is noticeably longer than East/South/West",
  len(tips.north) >= 1.35 * len(tips.east) && len(tips.north) >= 1.35 * len(tips.south) && len(tips.north) >= 1.35 * len(tips.west),
  JSON.stringify({ n: len(tips.north), e: len(tips.east), s: len(tips.south), w: len(tips.west) }));

check("idle state: gentle gold pulse", /@keyframes pdxCoPulse/.test(css) && /\.pdx-co-orb \{[\s\S]*?animation: pdxCoPulse/.test(css));
check("speaking state: warm golden glow", css.includes('[data-state="speaking"] .pdx-co-orb') && /0 0 34px 8px rgba\(245, 197, 66/.test(css));
check("listening state: golden stars around the rim", js.includes('pdx-co-stars') && css.includes('[data-state="listening"] .pdx-co-stars') && css.includes("@keyframes pdxCoSparkle"));
check("accessible Compass label", js.includes('<span class="pdx-co-label">Compass</span>'));
check("navy + gold palette", ["#0B1628", "#13233F", "#D4AF37", "#F5C542"].every((c) => css.includes(c)));

const QUESTION = "What's on your mind — a bill, an issue, someone in office?";
check("exact welcome question", js.includes(QUESTION));
check("Hey, I'm Compass.", js.includes("var HELLO = \"Hey, I'm Compass.\";"));
check("warm self-introduction", js.includes("I'm here to help you find true north on PolitiDex, walk you through records, bills, or issues, and show you around."));
check("Talk / Type / Just browsing buttons", /> Talk<\/button>/.test(js) && /> Type<\/button>/.test(js) && js.includes(">Just browsing</button>"));

{
  const body = (name) => {
    const i = js.indexOf("function " + name + "(");
    return i < 0 ? "" : js.slice(i, js.indexOf("\n  }\n", i));
  };
  check("Compass card shows the emblem, greeting and both choices",
    js.includes('pdx-co-hero-emblem') && js.includes("Hey, I&rsquo;m Compass. Welcome to PolitiDex.") &&
    js.includes("Tap to let Compass introduce PolitiDex") && js.includes("Not right now"));
  check("old second Compass greeting removed; Compass card replaces the Truth bloom",
    !js.includes("function playIntro(") && !js.includes("className = 'pdx-co-truth-bloom'") && js.includes("function startHeroIntro("));
  check("Compass card respects prefers-reduced-motion and closes immediately",
    /@media \(prefers-reduced-motion: reduce\) \{\s*\.pdx-co-hero, \.pdx-co-followup \{ transition: none !important; \}/.test(css) &&
    body("dockHero").includes("immediate || prefersReducedMotion()"));
  check("intro cancelled by click-away / Escape / Just browsing", js.includes("pointerdown") && /ev\.key !== 'Escape'/.test(js) && js.includes("cancelIntro(true)"));
  check("intro seen flag pdx_compass_intro_seen_v1", js.includes("'pdx_compass_intro_seen_v1'"));
  check("Compass card goes before the Welcome screen (coach + welcome overlay)",
    js.includes("pdx-first-visit-coach") && js.includes("pdx-welcome-overlay") && js.includes("pdx_coach_seen") &&
    body("handOffToWelcome").includes("releaseWelcomeHold()") && body("handOffToWelcome").includes("coach._open('')"));
  check("returning visitor beat ~600ms; no greeting queued after Welcome closes",
    js.includes("RETURNING_MS = 600") && !js.includes("AFTER_WELCOME_MS") &&
    !js.includes("function waitForWelcomeDismissal") && !js.includes("function weaveIntoWelcome"));
}

check("highlight ring + action pill", css.includes(".pdx-co-highlight") && js.includes("'Showing: ' + label"));
check("smooth scroll to target", js.includes("scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth'"));
check("Close conversation + Settings link", js.includes('data-co="quiet" aria-label="Close conversation"') && js.includes('href="/compass.html#settings"'));
check("glide & dock helpers exported", js.includes("aimAngle: aimAngle") && js.includes("dockPosition: dockPosition"));
check("needle uses atan2 and returns to 0deg", js.includes("Math.atan2(dx, -dy)") && js.includes("setNeedle(0)"));
check("breathing scale while speaking / quiet scale at rest", css.includes("scale(1.12)") && css.includes('[data-mode="idle"][data-state="idle"] .pdx-co-orb { transform: scale(0.92); }'));
check("reduced motion disables dock glide + breathing", css.includes('#pdx-compass-overlay.pdx-co-reduced-motion[data-docked="true"] .pdx-co-orb-wrap'));

check("reuses existing Compass controller + endpoint", js.includes("/stance-guide-funded.js") && js.includes("PDXStanceGuideFunded") && funded.includes("'/api/stance-guide-agent'"));
check("topic chips use PDXIssueColors + canonical order", js.includes("PDXIssueColors") && js.includes("CORE_NATIONAL_ISSUES") && js.includes("canonicalRank"));
check("no page-local topic hex colors in overlay CSS", !/--pdx-ic\s*:\s*#/.test(css));

check("settings key", js.includes("'pdx_compass_overlay_settings_v1'"));
for (const g of ["presence", "voice", "conversation", "accessibility", "privacy"]) {
  check("settings group: " + g, js.includes('data-group="' + g + '"'));
}
for (const s of ["floating", "welcome", "defaultMode", "screenGuide", "voicePreset", "voiceAutoSpeak", "voiceSpeed", "replyDepth", "citeSources", "largeText", "reducedMotion"]) {
  check("setting control: " + s, (js.includes('data-setting="' + s + '"') || js.includes("'pdx-co-set-" ) && new RegExp("(row|sel)\\('pdx-co-set-[a-z]+', '" + s + "'").test(js)));
}
check("Replay Truth welcome intro button", js.includes('id="pdx-co-replay-intro"') && js.includes("Replay &ldquo;Truth&rdquo; welcome intro"));
check("Preview Voice button", js.includes('id="pdx-co-preview-voice"'));
check("Clear chat history + reset preferences", js.includes('id="pdx-co-clear-chat"') && js.includes('id="pdx-co-reset-prefs"'));
check("monthly AI allowance meter + sunlight note", js.includes("Monthly AI allowance") && js.includes("Nothing is saved without your click."));
check("voice presets incl. British Concierge default", js.includes("voicePreset: 'british_concierge'") && ["british_concierge", "warm_guide", "clear_anchor", "text_only"].every((k) => js.includes(k + ":")) && js.includes("'Daniel', 'Google UK English Male'") && !/names: \[[^\]]*(Female|Serena|Kate)/.test(js));
check("conversation style reaches the Compass prompt", funded.includes("preferences: prefs") && core.includes("buildThinkingSystemPrompt(issueKeys, body?.preferences") && core.includes("conversationStyleLines"));
check("settings panel only on /compass.html", /if \(kind === 'compass'\) \{ mountSettingsPanel\(\); return; \}/.test(js));

check("compass.html loads overlay script + css (settings)", compassHtml.includes('src="/compass-overlay.js"') && js.includes("'/compass-overlay.css'"));
check("homepage wired", read("index.html").includes('src="/compass-overlay.js"'));
check("shell-account-chip carries overlay to shells + district boards", chip.includes("compass.src = '/compass-overlay.js'"));
const missing = [];
for (const f of fs.readdirSync(rootDir).filter((f) => f.endsWith(".html"))) {
  if (f === "compass.html" || f === "admin.html" || f === "crawler.html") continue;
  const h = read(f);
  const direct = h.includes('src="/compass-overlay.js"');
  const viaChip = /src="\/shell-account-chip\.js/.test(h);
  if (!direct && !viaChip) missing.push(f);
}
check("every public page reaches the overlay", missing.length === 0, missing.join(", "));
check("admin pages excluded from floating mount", js.includes("if (kind === 'admin') return;"));
check("overlay never mounts twice", js.includes("if (doc.getElementById(ROOT_ID)) return null;"));

let changed = [];
try {
  changed = execSync("git diff --name-only origin/main...HEAD; git diff --name-only; git diff --name-only --cached; git ls-files --others --exclude-standard", { cwd: rootDir }).toString().split("\n").filter(Boolean);
} catch (e) {}
const protectedFiles = ["sw.js", "netlify/lib/stance-person-names.mjs", "sitemap.xml", "db/sitemap-floor-pending.json"];
check("protected files untouched", !changed.some((f) => protectedFiles.includes(f)), changed.filter((f) => protectedFiles.includes(f)).join(", "));
// Intentional history migrations (shared history, Compass chat history); any other migration still fails.
const allowedMigrations = ["netlify/database/migrations/20270101001174_create_pdx_shared_history.sql", "netlify/database/migrations/20270101001215_pdx_compass_chat_history.sql"];
check("no SQL migrations other than shared history", !changed.some((f) => f.includes("migrations/") && !allowedMigrations.includes(f)),
  changed.filter((f) => f.includes("migrations/") && !allowedMigrations.includes(f)).join(", "));
check("zero bill weights", !changed.some((f) => /bill.*weight|weight.*bill/i.test(f)));

console.log("Helper checks");
try {
  const vm = await import("node:vm");
  const stubDoc = {
    readyState: "loading",
    documentElement: { classList: { toggle() {} } },
    addEventListener() {},
    getElementById() { return null; },
    querySelector() { return null; },
  };
  const win = { document: stubDoc, location: { pathname: "/about.html", search: "", hash: "" }, addEventListener() {}, CustomEvent: class {} };
  vm.createContext(win);
  vm.runInContext(js, win);
  const O = win.PDXCompassOverlay;
  check("overlay API loads", !!O);
  check("default voice preset is british_concierge", O.DEFAULT_SETTINGS.voicePreset === "british_concierge");
  check("default citations on", O.DEFAULT_SETTINGS.citeSources === true);
  check("aimAngle: target straight above → 0°", O.aimAngle({ x: 0, y: 100 }, { x: 0, y: 0 }) === 0);
  check("aimAngle: target to the right → 90°", O.aimAngle({ x: 0, y: 0 }, { x: 50, y: 0 }) === 90);
  check("aimAngle: target below → 180°", Math.abs(O.aimAngle({ x: 0, y: 0 }, { x: 0, y: 50 })) === 180);
  check("aimAngle: target left → -90°", O.aimAngle({ x: 50, y: 0 }, { x: 0, y: 0 }) === -90);
  check("aimAngle: diagonal up-right → 45°", O.aimAngle({ x: 0, y: 100 }, { x: 100, y: 0 }) === 45);
  const d1 = O.dockPosition({ left: 300, right: 600, top: 300, bottom: 500, width: 300, height: 200 }, 64, 1280, 900);
  check("dockPosition prefers right side when it fits", d1.side === "right" && d1.left === 614, JSON.stringify(d1));
  const d2 = O.dockPosition({ left: 60, right: 380, top: 300, bottom: 500, width: 320, height: 200 }, 58, 390, 844);
  check("dockPosition mobile: stays clamped in viewport", d2.left >= 8 && d2.left + 58 <= 382 && d2.top >= 8 && d2.top + 58 <= 836, JSON.stringify(d2));
  const d3 = O.dockPosition({ left: -50, right: 900, top: -20, bottom: 1200, width: 950, height: 1220 }, 58, 390, 844);
  check("dockPosition huge target: clamped inside viewport", d3.left >= 8 && d3.top >= 8 && d3.left + 58 <= 382 && d3.top + 58 <= 836, JSON.stringify(d3));
  win.speechSynthesis = { getVoices: () => [{ name: "Google US English", lang: "en-US" }, { name: "Daniel", lang: "en-GB" }, { name: "Samantha", lang: "en-US" }] };
  check("voice lock picks male en-GB Daniel over female Samantha when no US male exists", (O.pickVoice("british_concierge") || {}).name === "Daniel");
  win.speechSynthesis = { getVoices: () => [{ name: "Google UK English", lang: "en-GB" }, { name: "Google US English", lang: "en-US" }] };
  check("voice lock prefers the neutral US English voice over en-GB when no named male exists", (O.pickVoice("british_concierge") || {}).name === "Google US English", JSON.stringify(O.pickVoice("british_concierge")));
  win.speechSynthesis = { getVoices: () => [{ name: "Google US English", lang: "en-US" }] };
  check("British Concierge falls back to any English voice", (O.pickVoice("british_concierge") || {}).name === "Google US English");
  win.speechSynthesis = { getVoices: () => [] };
  check("no voices → null (browser default)", O.pickVoice("british_concierge") === null);
  check("Text-only never picks a voice", O.pickVoice("text_only") === null);

  const coreMod = await import(pathToFileURL(path.join(rootDir, "netlify/lib/stance-guide-agent-core.mjs")).href);
  const basePrompt = coreMod.buildThinkingSystemPrompt(["a"]);
  check("prompt unchanged without preferences", basePrompt === coreMod.buildThinkingSystemPrompt(["a"], undefined) && !basePrompt.includes("Visitor preference"));
  check("deep dive preference added", coreMod.buildThinkingSystemPrompt(["a"], { replyDepth: "deep" }).includes("DEEP DIVE"));
  check("cite preference added", coreMod.buildThinkingSystemPrompt(["a"], { citeSources: true }).includes("ALWAYS CITE"));
} catch (e) {
  check("helper checks ran", false, String(e && e.stack || e));
}

async function browserChecks() {
  const req = createRequire(import.meta.url);
  let chromium = null;
  for (const p of ["playwright-core", "/tmp/pw/node_modules/playwright-core", "/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core"]) {
    try { chromium = req(p).chromium; break; } catch (e) {}
  }
  const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => fs.existsSync(p));
  if (!chromium || !exe) { console.log("Browser checks skipped (playwright-core or Chrome unavailable)"); return; }
  console.log("Browser checks");
  const port = 8900 + Math.floor(Math.random() * 90);
  const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: rootDir, stdio: "ignore" });
  await new Promise((r) => setTimeout(r, 1200));
  const base = "http://127.0.0.1:" + port;
  let browser;
  const mode = () => document.getElementById("pdx-compass-overlay")?.getAttribute("data-mode");
  const onboarding = () => {
    const vis = (e) => {
      if (!e || e.hidden) return false;
      const c = getComputedStyle(e), r = e.getBoundingClientRect();
      return c.display !== "none" && c.visibility !== "hidden" && Number(c.opacity) !== 0 && r.width > 0 && r.height > 0;
    };
    const o = document.getElementById("pdx-compass-overlay");
    const h = document.getElementById("pdx-compass-hero");
    const c = document.getElementById("pdx-first-visit-coach");
    return {
      hero: vis(h), coach: vis(c),
      greeting: vis(o && o.querySelector(".pdx-co-welcome")) || vis(document.querySelector(".pdx-co-truth-bloom")),
      followup: vis(document.getElementById("pdx-compass-followup")),
      tour: document.documentElement.getAttribute("data-pdx-compass-tour") === "active",
      pills: document.querySelectorAll("#pdx-compass-tourbar [data-tour-pill]").length,
      mode: o && o.getAttribute("data-mode"),
      hold: document.documentElement.getAttribute("data-pdx-compass-hold-welcome"),
      emblem: !!(h && h.querySelector(".pdx-co-hero-emblem svg")),
      text: h ? h.textContent.replace(/\s+/g, " ").trim() : "",
      oldButton: c ? [...c.querySelectorAll(".pdx-co-tap-start, button")].filter((b) => b.matches(".pdx-co-tap-start") || /Tap to let Compass introduce PolitiDex/.test(b.textContent)).length : 0,
      ask: !!(c && c.querySelector(".pdx-co-ask-compass")),
      seen: localStorage.getItem("pdx_compass_intro_seen_v1"),
      kind: sessionStorage.getItem("pdx_visit_kind"),
      monitor: window.__onboarding || null
    };
  };
  const monitor = () => {
    const m = window.__onboarding = { overlap: false, heroes: 0 };
    const seen = new WeakSet();
    const scan = (records) => {
      for (const r of records) for (const n of r.addedNodes) {
        if (n.nodeType !== 1) continue;
        const h = n.id === "pdx-compass-hero" ? n : n.querySelector("#pdx-compass-hero");
        if (h && !seen.has(h)) { seen.add(h); m.heroes++; }
      }
      if (document.getElementById("pdx-compass-hero") && document.getElementById("pdx-first-visit-coach")) m.overlap = true;
    };
    new MutationObserver(scan).observe(document, { childList: true, subtree: true });
  };
  const J = (x) => JSON.stringify(x);
  const quiet = (x) => !x.hero && !x.coach && !x.greeting && !x.followup;
  try {
    browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
    const coachDone = () => { localStorage.setItem("pdx_coach_seen", JSON.stringify({ v: 3, shows: 0, never: true })); };

    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      await ctx.addInitScript(coachDone);
      const p = await ctx.newPage();
      await p.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
      await p.waitForTimeout(300);
      const early = await p.evaluate(mode);
      check("returning: orb mounts idle", early === "idle", early);
      await p.waitForTimeout(900);
      await p.waitForFunction(() => {
        const h = document.getElementById("pdx-compass-hero");
        return !!h && h.classList.contains("is-in") && Number(getComputedStyle(h).opacity) > 0;
      }, null, { timeout: 10000 }).catch(() => {});
      const mid = await p.evaluate(onboarding);
      check("returning, never met Compass: Compass card shows alone after short beat",
        mid.hero && mid.emblem && !mid.coach && !mid.greeting && mid.seen === "1" && mid.text.includes("Hey, I’m Compass."), J(mid));
      await p.waitForTimeout(2200);
      const after = await p.evaluate(onboarding);
      check("returning: Compass card stays alone and does not show the old greeting",
        after.hero && !after.coach && !after.greeting && !after.followup, J(after));
      await p.click('#pdx-compass-hero [data-hero="dismiss"]');
      await p.waitForTimeout(300);
      const closed = await p.evaluate(onboarding);
      check("Not right now for a returning visitor → quiet idle orb, no Welcome", closed.mode === "idle" && quiet(closed), J(closed));
      await p.evaluate(() => sessionStorage.clear());
      await p.reload({ waitUntil: "domcontentloaded" });
      await p.waitForTimeout(2500);
      const revisit = await p.evaluate(onboarding);
      check("later visits stay quiet in the corner", revisit.mode === "idle" && quiet(revisit), J(revisit));

      await p.evaluate(() => { const el = document.getElementById("hero-showcase"); if (el) el.hidden = false; });
      const guided = await p.evaluate(async () => {
        const ok = window.PDXCompassOverlay.guideTo(null, "hero-showcase", "record");
        await new Promise((r) => setTimeout(r, 1800));
        const o = document.getElementById("pdx-compass-overlay");
        return { ok, hl: document.getElementById("hero-showcase")?.classList.contains("pdx-co-highlight"), pill: document.querySelector(".pdx-co-pill")?.textContent, docked: o?.getAttribute("data-docked"), rot: document.querySelector(".pdx-co-rose")?.style.getPropertyValue("--pdx-co-rot") };
      });
      check("screen guide highlights Record Card with pill", guided.ok && guided.hl && /^Showing: /.test(guided.pill || ""), JSON.stringify(guided));
      check("orb glides to dock beside target and needle aims", guided.docked === "true" && !!guided.rot && guided.rot !== "0deg", JSON.stringify(guided));
      await p.evaluate(() => window.PDXCompassOverlay.clearHighlight());
      const undocked = await p.evaluate(() => ({ docked: document.getElementById("pdx-compass-overlay")?.getAttribute("data-docked"), rot: document.querySelector(".pdx-co-rose")?.style.getPropertyValue("--pdx-co-rot"), hl: !!document.querySelector(".pdx-co-highlight") }));
      check("clearing returns orb to corner, needle to true north", !undocked.docked && undocked.rot === "0deg" && !undocked.hl, JSON.stringify(undocked));
      await ctx.close();
    }

    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      await ctx.addInitScript(monitor);
      const p = await ctx.newPage();
      await p.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
      await p.waitForSelector("#pdx-compass-hero", { timeout: 15000 });
      await p.waitForTimeout(1800);
      await p.waitForFunction(() => {
        const h = document.getElementById("pdx-compass-hero");
        return !!h && h.classList.contains("is-in") && Number(getComputedStyle(h).opacity) > 0;
      }, null, { timeout: 10000 }).catch(() => {});
      const first = await p.evaluate(onboarding);
      check("new visitor: Compass card shows first and holds Welcome", first.hero && first.emblem && !first.coach && !first.greeting && first.hold === "true", J(first));
      await p.click('#pdx-compass-hero [data-hero="start"]');
      await p.waitForFunction(() => document.documentElement.getAttribute("data-pdx-compass-tour") === "active" &&
        document.querySelectorAll("#pdx-compass-tourbar [data-tour-pill]").length === 4, null, { timeout: 10000 }).catch(() => {});
      const tapped = await p.evaluate(onboarding);
      check("tapping Compass card closes it, opens Welcome and tours four directions",
        !tapped.hero && tapped.coach && tapped.hold !== "true" && tapped.tour && tapped.pills === 4, J(tapped));
      check("Welcome has no Compass start button after the tour begins", tapped.oldButton === 0, J(tapped));
      await p.click("#pdx-first-visit-coach .pdxfc-x");
      await p.waitForTimeout(3000);
      const done = await p.evaluate(onboarding);
      check("closing Welcome after the tour shows no second Compass greeting", quiet(done) && !done.tour && done.monitor.heroes === 1, J(done));
      check("tour path: Compass card and Welcome never overlap", done.monitor.overlap === false, J(done));
      await ctx.close();
    }

    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      await ctx.addInitScript(monitor);
      const p = await ctx.newPage();
      await p.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
      await p.waitForSelector("#pdx-compass-hero", { timeout: 15000 });
      await p.waitForTimeout(500);
      await p.click('#pdx-compass-hero [data-hero="dismiss"]');
      await p.waitForTimeout(900);
      const woven = await p.evaluate(() => {
        const o = document.getElementById("pdx-compass-overlay");
        const orb = document.querySelector(".pdx-co-orb");
        const r = orb ? orb.getBoundingClientRect() : null;
        const top = r ? document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) : null;
        const ask = document.querySelector("#pdx-first-visit-coach .pdx-co-ask-compass");
        return {
          coach: !!document.getElementById("pdx-first-visit-coach"),
          hold: document.documentElement.getAttribute("data-pdx-compass-hold-welcome"),
          over: !!o && o.classList.contains("pdx-co-over-welcome"),
          orbVisible: !!orb && getComputedStyle(orb).display !== "none" && !!r && r.width > 0,
          orbOnTop: !!(top && orb && (top === orb || orb.contains(top))),
          ask: ask ? ask.textContent.trim() : "",
          askAboveTiles: !!ask && ask.nextElementSibling === document.querySelector("#pdx-first-visit-coach .pdxfc-tiles"),
          chat: !!(o && o.querySelector(".pdx-co-chat") && !o.querySelector(".pdx-co-chat").hidden),
          intro: document.querySelector("#pdx-first-visit-coach .pdxfc-intro")?.textContent || ""
        };
      });
      const plain = await p.evaluate(onboarding);
      check("Not right now: plain Welcome opens alone without a tour", woven.coach && woven.hold !== "true" && !plain.hero && !plain.tour && !plain.greeting && !plain.followup, J(plain));
      check("plain Welcome has no Compass start button", plain.oldButton === 0, J(plain));
      check("plain Welcome has a small Ask Compass link above the tiles", woven.ask === "Ask Compass" && woven.askAboveTiles, J(woven));
      check("new visitor: Compass remains reachable above Welcome", woven.over && woven.orbVisible && woven.orbOnTop, J(woven));
      check("Welcome modal mentions Compass", /Compass/.test(woven.intro), woven.intro);
      await p.evaluate(() => {
        window.PDXCompassOverlay.replayIntro();
        return null;
      });
      await p.waitForTimeout(400);
      const guarded = await p.evaluate(onboarding);
      check("Compass replay cannot open its card over Welcome", guarded.coach && !guarded.hero && !guarded.greeting, J(guarded));
      await p.evaluate(() => localStorage.setItem("pdx_compass_intro_seen_v1", "1"));
      await p.click(".pdx-co-orb");
      await p.waitForTimeout(500);
      const opened = await p.evaluate(() => ({ mode: document.getElementById("pdx-compass-overlay")?.getAttribute("data-mode"), coach: !!document.getElementById("pdx-first-visit-coach") }));
      check("tapping Compass during Welcome opens the chat without closing Welcome", opened.mode === "chat" && opened.coach, JSON.stringify(opened));
      await ctx.close();
    }

    {
      // Lapse: returning days are counted from the last visit.
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      await ctx.addInitScript(monitor);
      const p = await ctx.newPage();
      await p.goto(base + "/about.html", { waitUntil: "domcontentloaded" });
      await p.waitForSelector("#pdx-compass-overlay", { state: "attached", timeout: 15000 });
      const revisit = async (days, never = false, signedIn = false) => {
        await p.evaluate(({ days, never }) => {
          sessionStorage.clear();
          localStorage.setItem("pdx_coach_seen", JSON.stringify({ v: 3, shows: 1, never }));
          localStorage.setItem("pdx_compass_intro_seen_v1", "1");
          localStorage.setItem("pdx_last_visit_at", String(Date.now() - days * 86400000));
        }, { days, never });
        if (signedIn) {
          await p.addInitScript(() => {
            if (sessionStorage.getItem("pdx_test_signed_in") === "1") {
              Object.defineProperty(window, "PDXAuth", { configurable: true, get: () => ({ state: "in", known: true }), set: () => {} });
            }
          });
          await p.evaluate(() => sessionStorage.setItem("pdx_test_signed_in", "1"));
        }
        await p.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
        await p.waitForTimeout(2000);
        return p.evaluate(onboarding);
      };
      let x = await revisit(29);
      check("29 days away: returning visitor sees nothing", x.kind === "returning" && quiet(x), J(x));
      const stamp = await p.evaluate(() => Date.now() - Number(localStorage.getItem("pdx_last_visit_at")));
      check("returning visit refreshes the last-visit time", stamp >= 0 && stamp < 60000, String(stamp));

      x = await revisit(30.01);
      await p.waitForFunction(() => {
        const h = document.getElementById("pdx-compass-hero");
        return !!h && h.classList.contains("is-in") && Number(getComputedStyle(h).opacity) > 0;
      }, null, { timeout: 10000 }).catch(() => {});
      x = await p.evaluate(onboarding);
      check("30 days away: Compass card returns first and alone", x.kind === "lapsed" && x.hero && !x.coach, J(x));
      await p.click('#pdx-compass-hero [data-hero="dismiss"]', { timeout: 5000 }).catch(() => {});
      await p.waitForTimeout(900);
      x = await p.evaluate(onboarding);
      check("30 days away: Welcome follows after answering Compass, without overlap", x.coach && !x.hero && !x.monitor.overlap, J(x));
      await p.click("#pdx-first-visit-coach .pdx-co-ask-compass", { timeout: 5000 }).catch(() => {});
      await p.waitForTimeout(600);
      x = await p.evaluate(onboarding);
      check("Ask Compass closes Welcome and opens the chat", !x.coach && !x.hero && x.mode === "chat", J(x));
      await p.evaluate(() => sessionStorage.clear());
      await p.reload({ waitUntil: "domcontentloaded" });
      await p.waitForTimeout(2000);
      x = await p.evaluate(onboarding);
      check("the lapse welcome appears only once", x.kind === "returning" && quiet(x), J(x));

      x = await revisit(365, true);
      check("Don't show this again: no Welcome after a year away", !x.coach && !x.hero, J(x));
      x = await revisit(45, false, true);
      check("signed-in visitor: no Welcome after a lapse", !x.coach && !x.hero, J(x));
      await ctx.close();
    }

    {
      try {
        // Mobile: drawer hides orb, textarea input, compact resting orb, keyboard sizing
        const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
        await ctx.addInitScript(() => { localStorage.setItem("pdx_coach_seen", JSON.stringify({ v: 3, shows: 0, never: true })); localStorage.setItem("pdx_compass_intro_seen_v1", "1"); });
        const p = await ctx.newPage();
        await p.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
        await p.waitForTimeout(2000);
        const idle = await p.evaluate(() => { const ov = document.getElementById("pdx-compass-overlay"); const o = document.querySelector(".pdx-co-orb-wrap").getBoundingClientRect(); const s = document.getElementById("pdx-compass-topstrip")?.getBoundingClientRect(); return { surface: ov?.getAttribute("data-surface"), orbW: o.width, stripH: s ? Math.round(s.height) : 0 }; });
        check("mobile idle docks into unified slim top strip (no duplicate corner orb)", idle.surface === "topstrip" && idle.orbW === 0 && idle.stripH > 0 && idle.stripH <= 28, JSON.stringify(idle));
        await p.click('#pdx-eye [data-co-bar="ask"]');
        await p.waitForTimeout(400);
        const chat = await p.evaluate(() => { const ta = document.getElementById("pdx-co-input"); return { tag: ta.tagName, rows: ta.rows, orb: getComputedStyle(document.querySelector(".pdx-co-orb-wrap")).display, h0: ta.getBoundingClientRect().height }; });
        check("chat input is a 3-row textarea", chat.tag === "TEXTAREA" && chat.rows === 3, JSON.stringify(chat));
        check("orb hidden while chat drawer open", chat.orb === "none", JSON.stringify(chat));
        await p.fill("#pdx-co-input", "Line one of my question about public lands\nline two\nline three\nline four");
        await p.waitForTimeout(200);
        const grown = await p.evaluate(() => document.getElementById("pdx-co-input").getBoundingClientRect().height);
        check("textarea auto-grows as the question grows", grown > chat.h0 + 10, JSON.stringify({ before: chat.h0, after: grown }));
        const kb = await p.evaluate(async () => {
          const vv = window.visualViewport;
          Object.defineProperty(vv, "height", { configurable: true, get: () => 420 });
          vv.dispatchEvent(new Event("resize"));
          await new Promise((r) => setTimeout(r, 100));
          const o = document.getElementById("pdx-compass-overlay");
          const card = o.querySelector(".pdx-co-chat").getBoundingClientRect();
          return { vv: o.classList.contains("pdx-co-vv"), bottom: o.style.getPropertyValue("--pdx-co-vv-bottom"), max: o.style.getPropertyValue("--pdx-co-vv-max"), cardBottom: card.bottom, cardTop: card.top };
        });
        check("keyboard: drawer anchors flush above keyboard via visualViewport", kb.vv && parseInt(kb.bottom, 10) >= 844 - 420 && parseInt(kb.max, 10) <= 420 && kb.cardTop >= 0, JSON.stringify(kb));
        await ctx.close();
      } catch (e) {
        check("mobile chat drawer checks ran", false, String(e && e.stack || e));
      }
    }

    {
      const ctx = await browser.newContext();
      await ctx.addInitScript(coachDone);
      const p = await ctx.newPage();
      await p.goto(base + "/district-ak-cd-1.html", { waitUntil: "domcontentloaded" });
      await p.waitForTimeout(1500);
      check("district board mounts overlay via chip", await p.evaluate(() => !!document.getElementById("pdx-compass-overlay")));
      await p.goto(base + "/compass.html#settings", { waitUntil: "domcontentloaded" });
      await p.waitForTimeout(1000);
      const st = await p.evaluate(() => ({
        overlay: !!document.getElementById("pdx-compass-overlay"),
        groups: [...document.querySelectorAll("#settings [data-group]")].map((g) => g.getAttribute("data-group")),
        preset: document.getElementById("pdx-co-set-preset")?.value,
        cite: document.getElementById("pdx-co-set-cite")?.checked,
        meter: document.getElementById("pdx-co-set-meter")?.textContent,
      }));
      check("compass.html: no floating overlay, settings panel with 5 groups", !st.overlay && st.groups.join(",") === "presence,voice,conversation,accessibility,privacy", JSON.stringify(st));
      check("settings default voice British Concierge + citations on", st.preset === "british_concierge" && st.cite === true, JSON.stringify(st));
      check("settings shows monthly AI allowance", /Monthly AI allowance/.test(st.meter || ""), st.meter);
      await p.selectOption("#pdx-co-set-speed", "brisk");
      await p.selectOption("#pdx-co-set-depth", "deep");
      await p.click("#pdx-co-set-large");
      await p.click("#pdx-co-set-motion");
      const saved = await p.evaluate(() => JSON.parse(localStorage.getItem("pdx_compass_overlay_settings_v1") || "{}"));
      check("settings persist to localStorage", saved.voiceSpeed === "brisk" && saved.replyDepth === "deep" && saved.largeText === true && saved.reducedMotion === true, JSON.stringify(saved));
      await p.click("#pdx-co-reset-prefs");
      const reset = await p.evaluate(() => localStorage.getItem("pdx_compass_overlay_settings_v1"));
      check("reset saved preferences", reset === null);
      await p.click("#pdx-co-replay-intro");
      await p.waitForTimeout(2200);
      await p.waitForFunction(() => {
        const h = document.getElementById("pdx-compass-hero");
        return !!h && h.classList.contains("is-in") && Number(getComputedStyle(h).opacity) > 0;
      }, null, { timeout: 10000 }).catch(() => {});
      const replay = await p.evaluate(onboarding).then((x) => ({ ...x, path: new URL(p.url()).pathname }));
      check("Replay opens homepage and shows the Compass card alone", (replay.path === "/" || replay.path === "/index.html") && replay.hero && !replay.coach && !replay.greeting, JSON.stringify(replay));

      const p2 = await ctx.newPage();
      await p2.addInitScript(() => { localStorage.setItem("pdx_compass_overlay_settings_v1", JSON.stringify({ reducedMotion: true, largeText: true })); localStorage.removeItem("pdx_compass_intro_seen_v1"); });
      await p2.goto(base + "/about.html", { waitUntil: "domcontentloaded" });
      await p2.waitForTimeout(1800);
      const rm = await p.evaluate(onboarding).then(async (x) => ({
        ...x, ...await p2.evaluate(() => {
          const h = document.getElementById("pdx-compass-hero");
          return {
            bloom: !!document.querySelector(".pdx-co-truth-bloom"),
            large: document.getElementById("pdx-compass-overlay")?.classList.contains("pdx-co-large-text"),
            heroPresent: !!h,
            transition: h ? getComputedStyle(h).transitionDuration : null
          };
        })
      }));
      check("reduced-motion setting shows the Compass card without animation; large text applied",
        !rm.bloom && rm.heroPresent && rm.large && !rm.greeting && !rm.coach, JSON.stringify(rm));
      await p2.evaluate(() => window.PDXCompassOverlay.writeSettings({ floating: false }));
      check("floating off hides overlay live", await p2.evaluate(() => document.getElementById("pdx-compass-overlay").hidden));
      await ctx.close();
    }

    {
      // Truth North emblem render + inline links + orb states
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      await ctx.addInitScript(() => { localStorage.setItem("pdx_coach_seen", JSON.stringify({ v: 3, shows: 0, never: true })); localStorage.setItem("pdx_compass_intro_seen_v1", "1"); });
      const p = await ctx.newPage();
      await p.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
      await p.waitForTimeout(2000);
      const emb = await p.evaluate(() => { const svg = document.querySelector(".pdx-co-orb svg.pdx-tn-fx"); const img = document.querySelector(".pdx-co-orb .pdx-tn-art img"); return { svg: !!svg, art: !!img && img.complete && img.naturalWidth > 0 && /compass-truth-north\.(png|webp)/.test(img.currentSrc || img.src), eye: !!document.querySelector(".pdx-co-orb .pdx-tn-eye"), iris: !!document.querySelector(".pdx-co-orb .pdx-co-eye-iris"), rays: document.querySelectorAll(".pdx-co-orb .pdx-tn-rays .pdx-tn-sunwash").length, stars: document.querySelectorAll(".pdx-co-orb .pdx-tn-star").length, orbits: document.querySelectorAll(".pdx-co-orb .pdx-tn-orbit").length, state: document.getElementById("pdx-compass-overlay")?.getAttribute("data-orb-state") }; });
      check("hybrid emblem renders in floating orb (Mockup 2 art, eye, iris, sun-ray shimmer, stars, orbits)", emb.svg && emb.art && emb.eye && emb.iris && emb.rays === 1 && emb.stars >= 5 && emb.orbits === 2, JSON.stringify(emb));
      check("orb starts in idle visual state", emb.state === "idle", String(emb.state));
      await p.screenshot({ path: "/tmp/tn-orb-mobile.png" });
      await p.evaluate(() => document.getElementById("pdx-compass-overlay").setAttribute("data-orb-state", "listening"));
      await p.waitForTimeout(500);
      const lis = await p.evaluate(() => getComputedStyle(document.querySelector(".pdx-co-orb .pdx-tn-orbit")).stroke);
      check("listening state turns orbital rings cyan/teal", /56, 189, 248|34, 211, 238/.test(lis), lis);
      await p.evaluate(() => document.getElementById("pdx-compass-overlay").setAttribute("data-orb-state", "idle"));
      await p.click('#pdx-eye [data-co-bar="ask"]');
      await p.waitForTimeout(400);
      const links = await p.evaluate(() => {
        const log = document.querySelector(".pdx-co-log");
        const d = document.createElement("div");
        // exercise the same rendering path by restoring a saved message
        return { wm: !!document.querySelector(".pdx-co-chat .pdx-co-head-watermark svg.pdx-tn") };
      });
      check("drawer header watermark uses Truth North emblem", links.wm, JSON.stringify(links));
      await p.screenshot({ path: "/tmp/tn-drawer-mobile.png" });
      await ctx.close();
    }
  } catch (e) {
    check("browser checks ran", false, String(e && e.stack || e));
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
}


// Round 2 fixes (Colt's mobile recordings)
check("coin-edge: reeded bezel on orb", css.includes("repeating-conic-gradient") && css.includes(".pdx-co-orb::before"));
check("coin-edge: degree ticks + inner bevel + depth gradient (superseded by Truth North bezel)", tnEmblem ? (js.includes("pdx-tn-bezel") && css.includes(".pdx-co-orb::after") && js.includes('id="pdx-co-depth"')) : (js.includes('data-degree-ticks="72"') && css.includes(".pdx-co-orb::after") && js.includes('id="pdx-co-depth"')));
check("coin-edge: north still dominant", len(tips.north) >= 1.35 * len(tips.east));
check("drawer hides orb while open", js.includes("pdx-co-drawer-open") && css.includes("#pdx-compass-overlay.pdx-co-drawer-open .pdx-co-orb-wrap"));
check("visualViewport keyboard sizing wired", js.includes("root.visualViewport") && js.includes("vv.addEventListener('resize', syncDrawerToViewport)") && js.includes("vv.addEventListener('scroll', syncDrawerToViewport)") && css.includes("--pdx-co-vv-bottom"));
check("auto-growing textarea input", /<textarea id="pdx-co-input"[^>]*rows="1"/.test(js) && js.includes("function autoGrowInput") &&
  js.includes("el.classList.toggle('is-grown'") && js.includes("el.style.height = h + 'px';") &&
  css.includes(".pdx-co-form.is-typing .pdx-co-input.is-grown"));
check("Welcome + Compass co-op: hold flag + automatic handoff", js.includes("data-pdx-compass-hold-welcome") && js.includes("function handOffToWelcome") && read("first-visit-coach.js").includes("data-pdx-compass-hold-welcome"));
const fnSrc = read("netlify/functions/stance-guide-agent.mts");
check("stance-guide-agent calls async checkLimits(endpoint, actors)", fnSrc.includes('await checkLimits("stance-guide-agent"') && !/const limit = checkLimits\(\[/.test(fnSrc));
check("Compass thinking model is one the AI Gateway serves (claude-sonnet-5-5)", read("netlify/lib/stance-guide-agent-core.mjs").includes("DEFAULT_THINK_MODEL = " + String.fromCharCode(34) + "claude-sonnet-5-5"));
// Round 3 polish
const coreSrc = read("netlify/lib/stance-guide-agent-core.mjs");
const fundedSrc = read("stance-guide-funded.js");
const zipSrc = read("netlify/lib/compass-zip-lookup.mjs");
check("AI reliability: salvage parser + one retry on invalid JSON", coreSrc.includes("export function salvageModelTurn") && coreSrc.includes("parsed = salvageModelTurn(rawText)") && coreSrc.includes("raw = await callThinkingModel(callArgs);\n      validated"));
check("sticky manual fix: transient fallback does not lock later turns", fundedSrc.includes("A single transient AI fallback must not lock") && fundedSrc.includes("state.mode = 'frontier';"));
check("ZIP detection + visitor location prompt", coreSrc.includes("export function detectZipCode") && coreSrc.includes("VISITOR LOCATION"));
check("Who Reps Me handoff + live voting record wired into /api/stance-guide-agent", !fnSrc.includes("lookupZipReps") && !fnSrc.includes("visitorLocation") && fnSrc.includes("loadLiveVotingRecord,") && coreSrc.includes("take them straight to Who Reps Me (/find)") && !coreSrc.includes("ask for their 5-digit ZIP code") && zipSrc.includes("zippopotam.us/us/") && zipSrc.includes("MapServer/8/query"));
check("federal reps lookup data has senators + house districts", (() => { const d = JSON.parse(read("db/federal-reps-by-district.json")); const ut = d.members.filter((m) => m.state === "UT").map((m) => m.name); return d.members.filter((m) => m.role === "senator").length === 100 && ["Mike Lee", "John Curtis", "Blake Moore"].every((n) => ut.includes(n)); })());
check("open-ended follow-up question instruction", coreSrc.includes("OPEN-ENDED ENGAGEMENT") && coreSrc.includes("open-ended follow-up question"));
check("drawer lifts above bottom chrome", js.includes("function bottomChromeHeight") && js.includes("gap + chrome + 8"));
check("roomy composer min-height", /\.pdx-co-input \{ min-height: 72px; \}/.test(css));
check("keyboard auto-scroll on focus + viewport resize", js.includes("function scrollLogToBottom") && js.includes("ui.input.addEventListener('focus'") && /if \(!ui\.chat\.hidden.*scrollLogToBottom\(\)/.test(js));
check("header compass watermark", js.includes("pdx-co-head-watermark") && css.includes(".pdx-co-head-watermark") && css.includes("pointer-events: none;\n  z-index: 0;"));
check("Compass reachable above Welcome", css.includes("pdx-co-over-welcome") && js.includes("function keepReachableOverWelcome") && js.includes("function showAskCompassLink") && read("first-visit-coach.js").includes("Compass can explain each."));
check("spoken Compass intro (auto-talk) + first-tap unlock + Tap to mute", js.includes("Hey, I'm Compass. Welcome to PolitiDex.") && js.includes("Tap to mute") && js.includes("armGestureUnlock"));
try {
  const core = await import("../netlify/lib/stance-guide-agent-core.mjs");
  check("detectZipCode finds 84041", core.detectZipCode("84041") === "84041" && core.detectZipCode("my zip is 84041") === "84041" && core.detectZipCode("no zip here") === null);
  const salv = core.parseModelTurnOutput('{"reply": "Line one\nline two", "active_topic_key": null}', "x", new Set());
  check("salvage recovers reply with raw newline", !!salv && /Line one/.test(salv.reply));
  const zip = await import("../netlify/lib/compass-zip-lookup.mjs");
  const reps = zip.repsForSeat("UT", 1).map((r) => r.name);
  check("UT-01 resolves Lee, Curtis, Moore", ["Mike Lee", "John Curtis", "Blake Moore"].every((n) => reps.includes(n)), reps.join(","));
} catch (e) {
  check("round 3 module checks ran", false, String(e));
}


// Truth North Eye of Light emblem
check("Truth North emblem: fleur-de-lis crowning North", js.includes('class="pdx-tn-fleur"') && js.includes('data-emblem="truth-north-eye"'));
check("Truth North emblem: wavy golden sun rays", js.includes('class="pdx-tn-rays"') && js.includes('class="pdx-tn-ray'));
check("Truth North emblem: outer orbital rings", js.includes("pdx-tn-orbit-a") && js.includes("pdx-tn-orbit-b"));
check("Truth North emblem: star specks along orbital rings", (js.match(/pdx-tn-star pdx-tn-star-\d/g) || []).length >= 4);
check("Truth North emblem: Eye of Light hub with sky-blue iris", js.includes('class="pdx-tn-eye"') && js.includes('pdx-co-iris') || js.includes('pdx-wm-iris'));
check("Truth North emblem reused as drawer header watermark", js.includes("pdx-tn-watermark") && js.includes('pdx-wm-eye-clip'));
check("orb states idle/listening/thinking/talking styled", ["idle", "listening", "thinking", "talking"].every((st) => st === "idle" || css.includes('data-orb-state="' + st + '"')) && js.includes("function setOrbState"));
check("speechSynthesis lifecycle maps speaking to talking visuals", js.includes("next === 'speaking' ? 'talking'") && /u\.onstart = function \(\) \{[\s\S]{0,120}setState\('speaking'\);/.test(js));
check("living sun rays: state-reactive motion", css.includes("pdxTnRayBreathe") && css.includes("pdxTnRayInward") && css.includes("pdxTnRaySweep") && css.includes("pdxTnRayFlare"));
check("eye blink lids + gaze group", js.includes("pdx-tn-lid-upper") && js.includes("pdx-tn-lid-lower") && js.includes('class="pdx-co-eye-iris') && css.includes("--pdx-eye-x") && js.includes("function blinkEye") && js.includes("function scheduleSaccade"));
check("reduced motion disables emblem animation", css.includes("prefers-reduced-motion: reduce") && css.includes(".pdx-tn-ray, .pdx-tn-rays"));
check("safe inline link rendering (no innerHTML on reply text)", js.includes("function appendLinkedText") && js.includes("doc.createTextNode") && !/function appendLinkedText[\s\S]{0,1800}innerHTML/.test(js));

check("mobile compact resting orb", css.includes('@media (max-width: 640px)') && css.includes('#pdx-compass-overlay[data-mode="idle"] .pdx-co-orb { width: 2.7rem'));

await browserChecks();

console.log("\n" + (failures.length ? "✗" : "✓") + " compass floating overlay: " + passed + " checks passed, " + failures.length + " failed");
if (failures.length) { failures.forEach((f) => console.log("  - " + f)); process.exit(1); }
