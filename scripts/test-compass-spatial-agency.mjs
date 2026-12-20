// ─────────────────────────────────────────────────────────────────────────────
// Tests — Compass Spatial Agency + Unified Compass Profile + YOUR WORDS Fix
// ─────────────────────────────────────────────────────────────────────────────
// Run: node scripts/test-compass-spatial-agency.mjs

import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

import {
  ALLOWED_STAGE_SCALES,
  buildThinkingSystemPrompt,
  handleAgentRequest,
  pageManifestBlock,
  parseModelTurnOutput,
  sanitizePageManifest,
  validateStageDirections,
} from "../netlify/lib/stance-guide-agent-core.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

let passed = 0;
const failures = [];
function check(name, cond, detail) {
  if (cond) { passed++; console.log("  ✓ " + name); }
  else { failures.push(name + (detail ? " — " + detail : "")); console.log("  ✗ " + name + (detail ? " — " + detail : "")); }
}

console.log("Unit checks (spatial manifest + stage_directions + funded controller)");

// 1. sanitizePageManifest
const dirtyManifest = {
  path: "/reps?zip=84041",
  title: "Who Represents Me\nPolitiDex",
  viewport: { w: 1280, h: 800 },
  targets: [
    { id: "who-represents-me", label: "Who Represents Me", kind: "link", visible: true, rect: { x: 10.4, y: 220.6, w: 300, h: 96 } },
    { id: "who-represents-me", label: "Duplicate should drop", kind: "link", visible: true },
    { id: "bad<script>id", label: "Injection should drop", kind: "card", visible: true },
    { id: "bills-library", label: "The Library\nBills", kind: "section", visible: false, rect: { x: 40, y: 900, w: 300, h: 100 } },
  ],
};
const cleanManifest = sanitizePageManifest(dirtyManifest);
check("sanitizePageManifest keeps valid targets, dedupes, and strips bad IDs",
  cleanManifest && cleanManifest.targets.length === 2 &&
  cleanManifest.targets[0].id === "who-represents-me" &&
  cleanManifest.targets[1].id === "bills-library" &&
  !cleanManifest.targets[1].label.includes("\n"));

// 2. buildThinkingSystemPrompt unchanged without manifest, adds spatial block with manifest
const basePrompt = buildThinkingSystemPrompt(["cost_living", "health_drug_prices"]);
const spatialPrompt = buildThinkingSystemPrompt(["cost_living", "health_drug_prices"], null, null, cleanManifest);
check("prompt without pageManifest has no spatial block", !basePrompt.includes("VISIBLE PAGE MANIFEST"));
check("prompt with pageManifest includes spatial instructions & target IDs",
  spatialPrompt.includes("SPATIAL STAGE DIRECTIONS") &&
  spatialPrompt.includes("VISIBLE PAGE MANIFEST") &&
  spatialPrompt.includes("[who-represents-me]") &&
  spatialPrompt.includes("[bills-library]"));

// 3. validateStageDirections
const goodDirs = validateStageDirections({
  glide_to: "who-represents-me",
  gaze_at: "bills-library",
  spotlight: { target: "who-represents-me", label: "Who Represents Me" },
  scroll_to: "who-represents-me",
  scale: "engaged",
  navigate: { route: "/reps", label: "Who Represents Me" },
});
check("validateStageDirections accepts valid spatial directions",
  goodDirs &&
  goodDirs.glide_to === "who-represents-me" &&
  goodDirs.gaze_at === "bills-library" &&
  goodDirs.spotlight?.target === "who-represents-me" &&
  goodDirs.scroll_to === "who-represents-me" &&
  goodDirs.scale === "engaged" &&
  goodDirs.navigate?.route === "/reps");

const badDirs = validateStageDirections({
  glide_to: "javascript:alert(1)",
  scale: "giant_exploded",
  navigate: { route: "https://evil.example.com/phish", label: "Evil" },
});
check("validateStageDirections rejects unsafe targets, scales, and external URLs", badDirs === null);

const anchorDirs = validateStageDirections({ glide_to: "center-right", scale: "compact" });
check("validateStageDirections allows viewport anchors and compact scale",
  anchorDirs && anchorDirs.glide_to === "center-right" && anchorDirs.scale === "compact");

// 4. parseModelTurnOutput & handleAgentRequest with stage_directions
const rawModel = JSON.stringify({
  reply: "Here is Who Represents Me right on your screen — want to check your senators and House rep?",
  active_topic_key: "cost_living",
  proposed_stance: null,
  suggested_topics: [],
  actions: [{ type: "open_topic", topic_key: "cost_living" }],
  stage_directions: {
    glide_to: "who-represents-me",
    gaze_at: "who-represents-me",
    spotlight: "who-represents-me",
    scale: "engaged",
  },
});
const parsed = parseModelTurnOutput(rawModel, "Show me my reps", new Set(["cost_living"]));
check("parseModelTurnOutput extracts validated stage_directions",
  parsed && parsed.stage_directions?.glide_to === "who-represents-me" && parsed.stage_directions?.scale === "engaged" && parsed.saved === false);

let seenSystemPrompt = "";
const agentRes = await handleAgentRequest(
  {
    mode: "turn",
    message: "Show me where to find my reps",
    pageManifest: cleanManifest,
  },
  {
    issueKeys: ["cost_living"],
    callThinkingModel: async ({ systemPrompt }) => {
      seenSystemPrompt = systemPrompt;
      return rawModel;
    },
  }
);
check("handleAgentRequest passes pageManifest to prompt and returns stage_directions",
  seenSystemPrompt.includes("[who-represents-me]") &&
  agentRes.mode === "frontier" &&
  agentRes.stage_directions?.spotlight === "who-represents-me");

// 5. Browser checks (Playwright + headless Chromium)
function findChrome() {
  for (const p of [
    process.env.CHROME_PATH,
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
  ].filter(Boolean)) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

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
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      if (urlPath === "/api/stance-guide-agent" && req.method === "POST") {
        let body = "";
        req.on("data", (c) => { body += c; });
        req.on("end", () => {
          let parsedReq = {};
          try { parsedReq = JSON.parse(body || "{}"); } catch {}
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({
            mode: "frontier",
            interrupted: false,
            fallback_to_manual: false,
            reply: "Here is Who Represents Me right here on the homepage — want to check your senators?",
            active_topic_key: null,
            proposed_stance: null,
            suggested_topics: [],
            actions: [],
            stage_directions: {
              glide_to: "who-represents-me",
              gaze_at: "who-represents-me",
              spotlight: { target: "who-represents-me", label: "Who Represents Me" },
              scale: "engaged",
            },
            received_manifest_count: Array.isArray(parsedReq?.pageManifest?.targets) ? parsedReq.pageManifest.targets.length : 0,
            saved: false,
          }));
        });
        return;
      }
      const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
      let file = path.join(rootDir, rel);
      if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        if (fs.existsSync(file + ".html")) file += ".html";
        else { res.writeHead(404); res.end("not found"); return; }
      }
      const ext = path.extname(file).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      resolve({ server, port: server.address().port });
    });
  });
}

async function runBrowserChecks() {
  const require = createRequire(import.meta.url);
  let chromium;
  try { ({ chromium } = require("playwright-core")); }
  catch {
    try { ({ chromium } = require("/usr/lib/node_modules/playwright-core")); }
    catch { console.log("Browser checks skipped (playwright-core not installed)"); return; }
  }
  const executablePath = findChrome();
  if (!executablePath) { console.log("Browser checks skipped (Chromium not found)"); return; }

  console.log("Browser checks (Spatial Agency + Side-Dock + Compass Profile + Mobile YOUR WORDS)");
  const { server, port } = await startServer();
  const base = `http://127.0.0.1:${port}`;
  const browser = await chromium.launch({ executablePath, headless: true, args: ["--no-sandbox"] });

  try {
    // ── Desktop: Spatial Manifest, AI Stage Directions, Roaming & Yield, Side-Dock Persistence ──
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      localStorage.setItem("pdx_compass_intro_seen_v1", "1");
      localStorage.setItem("pdx_coach_seen", "1");
    });
    await page.goto(base + "/", { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#pdx-compass-overlay");

    const manifest = await page.evaluate(() => window.PDXCompassOverlay.collectPageManifest());
    check("collectPageManifest finds data-compass-target landmarks on homepage",
      manifest && manifest.targets.length >= 8 &&
      manifest.targets.some((t) => t.id === "who-represents-me") &&
      manifest.targets.some((t) => t.id === "bills-library") &&
      manifest.targets.some((t) => t.id === "district-voice"));

    // Execute stage directions in Active Roaming mode
    await page.evaluate(() => {
      window.PDXCompassOverlay.executeStageDirections({
        scroll_to: "who-represents-me",
        spotlight: { target: "who-represents-me", label: "Who Represents Me" },
        glide_to: "who-represents-me",
        gaze_at: "who-represents-me",
        scale: "engaged",
      });
    });
    await page.waitForTimeout(750);

    const roamState = await page.evaluate(() => {
      const root = document.getElementById("pdx-compass-overlay");
      const target = document.querySelector('[data-compass-target="who-represents-me"]');
      return {
        roamMode: root?.getAttribute("data-roam-mode"),
        docked: root?.getAttribute("data-docked"),
        scale: root?.getAttribute("data-scale"),
        spotlight: target?.classList.contains("pdx-co-spotlight"),
        pill: document.querySelector(".pdx-co-pill")?.textContent || "",
      };
    });
    check("Active Roaming glides beside target, applies golden spotlight & engaged scale",
      roamState.roamMode === "roam" &&
      roamState.docked === "true" &&
      roamState.scale === "engaged" &&
      roamState.spotlight === true &&
      roamState.pill.includes("Who Represents Me"),
      JSON.stringify(roamState));

    // Verify immediate yield on typing / scroll
    await page.evaluate(() => {
      window.PDXCompassOverlay.yieldActiveGlide();
    });
    const afterYield = await page.evaluate(() => ({
      docked: document.getElementById("pdx-compass-overlay")?.getAttribute("data-docked"),
      scale: document.getElementById("pdx-compass-overlay")?.getAttribute("data-scale"),
    }));
    check("yieldActiveGlide cancels active glide and resets scale immediately",
      afterYield.docked === null && afterYield.scale === "normal");

    // Verify live POST sends pageManifest and executes returned stage_directions
    let postedManifestCount = 0;
    page.on("request", (req) => {
      if (req.url().includes("/api/stance-guide-agent") && req.method() === "POST") {
        try {
          const j = JSON.parse(req.postData() || "{}");
          postedManifestCount = Array.isArray(j?.pageManifest?.targets) ? j.pageManifest.targets.length : 0;
        } catch {}
      }
    });
    await page.click(".pdx-co-orb");
    await page.fill("#pdx-co-input", "Show me Who Represents Me");
    await page.click('.pdx-co-form button[type="submit"]');
    await page.waitForTimeout(800);
    check("overlay sends live pageManifest with /api/stance-guide-agent requests", postedManifestCount >= 8, "count=" + postedManifestCount);

    // Switch to Fixed Side-Dock via "Dock to side" button and verify persistence across reload
    await page.click('[data-co="dock-side"]');
    await page.waitForTimeout(250);
    const dockState = await page.evaluate(() => ({
      roamMode: document.getElementById("pdx-compass-overlay")?.getAttribute("data-roam-mode"),
      saved: JSON.parse(localStorage.getItem("pdx_compass_overlay_settings_v1") || "{}").roamingMode,
      drawerHidden: document.querySelector(".pdx-co-chat")?.hidden,
    }));
    check("Dock to side parks Compass in fixed side-dock and persists to localStorage",
      dockState.roamMode === "dock" && dockState.saved === "dock" && dockState.drawerHidden === true);

    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector("#pdx-compass-overlay");
    await page.evaluate(() => {
      window.PDXCompassOverlay.executeStageDirections({ glide_to: "who-represents-me", scale: "engaged" });
    });
    await page.waitForTimeout(200);
    const dockPersist = await page.evaluate(() => ({
      roamMode: document.getElementById("pdx-compass-overlay")?.getAttribute("data-roam-mode"),
      docked: document.getElementById("pdx-compass-overlay")?.getAttribute("data-docked"),
    }));
    check("Fixed Side-Dock persists after reload and suppresses roaming glides",
      dockPersist.roamMode === "dock" && dockPersist.docked === null);

    // Clicking docked tab wakes Compass back up & opens unified Compass Profile
    await page.click(".pdx-co-orb");
    await page.waitForTimeout(150);
    await page.click('.pdx-co-profile-toggle');
    await page.waitForTimeout(150);
    const profileOpen = await page.evaluate(() => {
      const chat = document.querySelector(".pdx-co-chat");
      const prof = document.querySelector(".pdx-co-profile");
      return {
        view: chat?.getAttribute("data-view"),
        profileVisible: prof && !prof.hidden,
        hasEmblem: !!prof?.querySelector('img[src*="compass-truth-north"]'),
        hasQuota: !!prof?.querySelector(".pdx-co-quota-track"),
        hasSeg: prof?.querySelectorAll("[data-co-roam]").length === 2,
      };
    });
    check("Unified Compass Profile opens inside drawer with emblem, quota bar, and roam/dock toggle",
      profileOpen.view === "profile" && profileOpen.profileVisible && profileOpen.hasEmblem && profileOpen.hasQuota && profileOpen.hasSeg,
      JSON.stringify(profileOpen));

    await ctx.close();

    // ── Mobile (390px): YOUR WORDS Keyboard Fix on /compass.html + Unified Compass Profile ──
    const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const mPage = await mCtx.newPage();
    await mPage.goto(base + "/compass.html", { waitUntil: "domcontentloaded" });
    await mPage.waitForSelector("#cp-input");
    await mPage.waitForTimeout(300);

    const inputCheck = await mPage.evaluate(() => {
      const el = document.getElementById("cp-input");
      const cs = getComputedStyle(el);
      const popup = document.getElementById("pdx-compass-popup");
      const settingsHero = document.querySelector("#settings .pdx-co-profile-hero");
      const roamSelect = document.getElementById("pdx-co-set-roam");
      return {
        readOnly: el.readOnly,
        disabled: el.disabled,
        inputMode: el.getAttribute("inputmode"),
        enterKeyHint: el.getAttribute("enterkeyhint"),
        userSelect: cs.userSelect || cs.webkitUserSelect,
        touchAction: cs.touchAction,
        fontSizePx: parseFloat(cs.fontSize),
        popupHidden: !popup || popup.hidden,
        hasProfileHero: !!settingsHero,
        hasRoamSelect: !!roamSelect,
      };
    });
    check("Mobile YOUR WORDS textarea has inputmode=text, enterkeyhint, user-select=text, touch-action=manipulation, >=16px font, and no blocking popup",
      !inputCheck.readOnly &&
      !inputCheck.disabled &&
      inputCheck.inputMode === "text" &&
      inputCheck.enterKeyHint === "send" &&
      inputCheck.userSelect === "text" &&
      inputCheck.touchAction === "manipulation" &&
      inputCheck.fontSizePx >= 16 &&
      inputCheck.popupHidden,
      JSON.stringify(inputCheck));

    check("/compass.html renders unified Compass Profile hero & roamingMode selector",
      inputCheck.hasProfileHero && inputCheck.hasRoamSelect);

    // Tap YOUR WORDS label & textarea and verify typing works cleanly on mobile
    await mPage.tap('label[for="cp-input"]');
    const focusedAfterLabel = await mPage.evaluate(() => document.activeElement?.id);
    check("Tapping YOUR WORDS label focuses #cp-input on mobile", focusedAfterLabel === "cp-input");

    await mPage.tap("#cp-input");
    await mPage.keyboard.type("Lower prescription drug prices");
    const typedVal = await mPage.inputValue("#cp-input");
    check("Mobile keyboard input types cleanly into #cp-input", typedVal === "Lower prescription drug prices");

    await mCtx.close();
  } finally {
    await browser.close();
    server.close();
  }
}

await runBrowserChecks();

console.log("\n" + (failures.length ? "✗" : "✓") + ` compass spatial agency: ${passed} checks passed, ${failures.length} failed`);
if (failures.length) {
  for (const f of failures) console.log("  - " + f);
  process.exit(1);
}
