#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// Compass fix #3: "show, don't tell" page navigation
// Politician + issue questions land on /p/<slug> at All Issues by Topic (or the
// named topic), "my reps" questions land on /find with the ZIP box focused, and
// Sunlight Governance questions get a short reply + compact chip (explicit
// "take me" opens /sunlight). The overlay dismisses blocking welcome popups,
// collapses the chat panel without cutting speech, and carries the landing
// target across the page load in sessionStorage.
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import http from "node:http";
import { createRequire } from "node:module";

import * as core from "../netlify/lib/stance-guide-agent-core.mjs";
import * as pn from "../netlify/lib/compass-page-nav.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const require = createRequire(import.meta.url);
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
let passed = 0, failed = 0;
function check(label, ok, detail = "") {
  if (ok) { passed++; console.log("  ✓ " + label); }
  else { failed++; console.error("  ✗ " + label + (detail ? " — " + detail : "")); }
}
const J = (x) => JSON.stringify(x);
const nav = (t) => (t && t.stage_directions && t.stage_directions.navigate && t.stage_directions.navigate.route) || "";
const pnav = (t) => (t && t.stage_directions && t.stage_directions.page_nav) || null;

const deps = { issueKeys: [], callThinkingModel: async () => ({ text: "{}" }) };
const typed = (q) => core.handleAgentRequest({ mode: "turn", message: q }, deps);
const spoken = (q) => core.handleAgentRequest({ mode: "voice", audioBase64: "AAAA" }, { ...deps, callVoiceModel: async () => ({ transcript: q }) });

console.log("Server: typed + spoken turns");
for (const [label, run] of [["typed", typed], ["spoken", spoken]]) {
  let t = await run("What issue does Trump most align with?");
  // Dec 31 videos (item 8): "most aligned" questions go to the Word vs Action card and open the matching tier tab.
  check(label + ": Trump most aligned issue → Word vs Action Backed up tier tab + collapse", nav(t) === "/p/trump#word-vs-action" && t.stage_directions?.action?.id === "person_wva_tier" && t.stage_directions?.action?.value === "backed_up" && pnav(t)?.collapse === true, J(t.stage_directions));
  for (const q of ["where does Trump contradict himself most?", "Where does Trump contradict himself?"]) {
    t = await run(q);
    check(label + ": " + q + " → Word vs Action contradicted tier tab (not manual mode)", t?.fallback_to_manual !== true && nav(t) === "/p/trump#word-vs-action" && t.stage_directions?.action?.id === "person_wva_tier" && t.stage_directions?.action?.value === "contradicted", J({ mode: t?.mode, sd: t.stage_directions, reply: t.reply }));
  }
  t = await run("What does Massie think about taxes?");
  check(label + ": Massie on taxes is answered in chat with the score and a link to /p/massie?topic=econ_balance#stances",
    nav(t) === "/p/massie" && Boolean(t?.stage_directions?.guided_answer?.steps?.length) && t?.direct_answer === true && /Word vs Action/.test(String(t.reply)) && /\]\(\/p\/massie\?topic=econ_balance#stances\)/.test(String(t.reply)), J({ sd: t.stage_directions, reply: t.reply }));
  t = await run("Show me Massie on taxes");
  check(label + ": Massie on taxes → /p/massie?topic=econ_balance#stances", nav(t) === "/p/massie?topic=econ_balance#stances" && pnav(t)?.topic === "econ_balance", J(t.stage_directions));
  t = await run("I want to see what one of my reps actually voted for the Epstein transparency");
  check(label + ": one of my reps voted → /find with ZIP focus", nav(t) === "/find" && pnav(t)?.focus === "zip", J(t.stage_directions));
  t = await run("Who represents me?");
  check(label + ": Who represents me? → /find with ZIP focus", nav(t) === "/find" && pnav(t)?.focus === "zip", J(t.stage_directions));
  t = await run("What is Sunlight Governance?");
  check(label + ": What is Sunlight Governance? → short reply + Open Sunlight Governance chip",
    !nav(t) && pnav(t)?.chip?.route === "/sunlight" && pnav(t)?.chip?.label === "Open Sunlight Governance" &&
    String(t.reply).split(/\.\s/).length <= 3 && !/four founding ideas/i.test(t.reply), J({ sd: t.stage_directions, reply: t.reply }));
  t = await run("Take me to Sunlight Governance");
  check(label + ": Take me to Sunlight Governance → /sunlight", nav(t) === "/sunlight" && pnav(t)?.kind === "sunlight", J(t.stage_directions));
  for (const q of ["Help me set a stance", "What issues matter most?"]) {
    t = await run(q);
    check(label + ": " + JSON.stringify(q) + " untouched (no page navigation)", !pnav(t) && !t.page_nav && !/^\/p\//.test(nav(t)), J(t.stage_directions));
  }
  t = await run("take me to Bernie Sanders");
  check(label + ": existing politician jump keeps its route and gains collapse hint", nav(t) === "/p/sanders" && pnav(t)?.collapse === true, J(t.stage_directions));
  t = await run("Where does Bernie Sanders stand on healthcare?");
  check(label + ": politician + topic question is answered in chat and links the topic row", nav(t) === "/p/sanders" && Boolean(t?.stage_directions?.guided_answer?.steps?.length) && t?.direct_answer === true && /\]\(\/p\/sanders\?topic=healthcare#stances\)/.test(String(t.reply)), J({ sd: t.stage_directions, reply: t.reply }));
  t = await run("Show me Bernie Sanders' stance on healthcare");
  check(label + ": existing politician + topic jump gains topic scroll hint", /topic=healthcare/.test(nav(t)) && pnav(t)?.scroll === "topic", J(t.stage_directions));
  // Common English word surnames ("best" != Russell Best) & ranking/discovery questions
  for (const q of [
    "I want to dig into what politician supports public land the best",
    "What politician aligns best with protecting public land?",
    "Who supports public land the most?",
  ]) {
    t = await run(q);
    check(label + ": " + JSON.stringify(q) + " does NOT false-match Russell Best or jump to /p/", !/^\/p\//.test(nav(t)) && !pn.resolveCompassPoliticianIssueNavigation(q), J({ nav: nav(t), pn: pn.resolveCompassPoliticianIssueNavigation(q) }));
  }
}
check("Direct full name 'What are Russell Best\'s stances?' still resolves to Russell Best", /^\/p\/.*best/i.test(nav(pn.resolveCompassPoliticianIssueNavigation("What are Russell Best's stances?"))), J(pn.resolveCompassPoliticianIssueNavigation("What are Russell Best's stances?")?.stage_directions));

// ── Compass fix #6: specific topic → /i/<key>, honest "opened" claims, stances how-to ──
console.log("Server: Compass fix #6");
let t6;
for (const [label, run] of [["typed", typed], ["spoken", spoken]]) {
  for (const q of ["What bills touch the topic of ban stock trading", "band stock trading"]) {
    t6 = await run(q);
    check("fix6 " + label + ": " + JSON.stringify(q) + " → /i/stock_trading_ban", nav(t6) === "/i/stock_trading_ban" && pnav(t6)?.kind === "issue", J(t6.stage_directions));
  }
  t6 = await run("How do I add different stances to my profile");
  check("fix6 " + label + ": stances how-to → /my-stances with no raw [label](/path) markdown",
    nav(t6) === "/my-stances" && !/\[[^\]\n]*\]\([^)]*\)/.test(String(t6.reply)), J({ nav: nav(t6), reply: t6.reply }));
}
{
  const falseClaim = pn.stripFalseCompassOpenedClaim({ reply: "I've opened the topic for you.", stage_directions: null });
  check("fix6: stripFalseCompassOpenedClaim rewrites false 'I've opened the topic' when nothing navigates", !/opened/i.test(falseClaim.reply) && /topic/.test(falseClaim.reply), J(falseClaim));
  const realNav = pn.stripFalseCompassOpenedClaim({ reply: "I've opened the topic for you.", stage_directions: { navigate: { route: "/i/stock_trading_ban" } } });
  check("fix6: stripFalseCompassOpenedClaim keeps 'I've opened' when a real navigation is present", realNav.reply === "I've opened the topic for you.", J(realNav));
}

console.log("Client: static wiring");
const js = read("compass-overlay.js");
const body = (name) => (js.match(new RegExp("function " + name + "\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}\\n")) || [""])[0];
check("overlay reads stage_directions.page_nav", /applyCompassPageNavDirections\(dirs\);/.test(body("executeStageDirections")));
check("collapse helper never stops speech", /function collapseCompassPanelForPageNav/.test(js) && !/stopSpeaking|speechSynthesis\.cancel|cancelIntro/.test(body("collapseCompassPanelForPageNav")));
check("blocking welcome modal + first-visit popup dismissal present", /pdx-welcome-overlay/.test(body("dismissBlockingWelcomeForPageNav")) && /pdx-first-visit-coach/.test(body("dismissBlockingWelcomeForPageNav")));
check("landing target persisted in sessionStorage", /sessionStorage|ss\(\)/.test(body("writeCompassPageNavHandoff")) && /pdx_compass_page_nav/.test(js));
check("arrival resumes the landing handoff on boot", /setTimeout\(resumeCompassPageNav, 350\);/.test(js));
check("cross-page chat restore keeps the panel collapsed after a page-nav arrival", /compassPageNavWantsCollapsed\(\)/.test(body("resumeAcrossPages")));
check("scrolls to All Issues by Topic anchor", /pdxsec-stancetree/.test(body("landCompassPageNav")));
check("focuses the /find ZIP box", /pdx-map-search-input/.test(body("landCompassPageNav")) && /\.focus\(/.test(body("landCompassPageNav")));
check("Sunlight chip rendered under the reply", /finishCompassPageNavTurn\(res\);/.test(body("handleResult")) && /renderCompassPageNavChip/.test(js));
check("typed + spoken client fallback for my reps / Sunlight", (js.match(/detectClientPageNavFallback\(text\)/g) || []).length >= 2);
check("find.html loads compass-overlay.js", /<script defer src="\/compass-overlay\.js"><\/script>/.test(read("find.html")));
check("pronunciation untouched (Po-lit-e-Dex mapping still present)", /Po-lit-e-Dex/.test(js));
// Compass fix #6: 2.0s silence debounce, live Andrew karaoke in the top strip, markdown-free captions.
check("fix6: VOICE_SILENCE_DEBOUNCE_MS === 2000", /var VOICE_SILENCE_DEBOUNCE_MS = 2000;/.test(js) && !/VOICE_SILENCE_DEBOUNCE_MS = 1300/.test(js));
check("fix6: playAndrew drives top-strip karaoke highlight", /andrewKaraokeStart\(seq, spokenText\)/.test(body("playAndrew")) && /a\.ontimeupdate = function \(\) \{ if \(seq === andrewSeq\) andrewKaraokeFromAudio\(\)/.test(body("playAndrew"))
  && /pdx-compass-topstrip-text/.test(body("karaokeShowText")) && /setAttribute\('data-karaoke', 'live'\)/.test(body("karaokeShowText"))
  && /data-karaoke'\) === 'live'/.test(body("karaokePaint")) && /andrewKaraokeStop\(\)/.test(body("stopAndrew")));
check("fix6: top caption strip strips raw [label](/path) markdown", /stripCompassMarkdownLinks\(text\)/.test(body("setTopStripLine")));
check("fix6: offline client fallback routes stances how-to → /my-stances and band stock trading → /i/stock_trading_ban", /detectClientStancesHowToNav/.test(js) && /detectClientIssueFileNav/.test(js));

// Sandbox: client fallback detection.
{
  const noop = () => {};
  const sandbox = {
    console, setTimeout, clearTimeout, URL, URLSearchParams, Event, Date, Math, JSON, Promise,
    localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    sessionStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    location: { href: "https://politidex.fyi/", origin: "https://politidex.fyi", pathname: "/", search: "", hash: "", assign: noop },
    navigator: { userAgent: "test" },
    document: {
      readyState: "loading",
      body: { appendChild: noop, classList: { add: noop, remove: noop, contains: () => false } },
      head: { appendChild: noop },
      documentElement: { classList: { add: noop, remove: noop } },
      querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
      createElement: () => ({ style: {}, classList: { add: noop, remove: noop, toggle: noop, contains: () => false }, setAttribute: noop, appendChild: noop, addEventListener: noop }),
      createTextNode: (t) => ({ nodeValue: t }),
      addEventListener: noop,
    },
    addEventListener: noop, removeEventListener: noop,
    matchMedia: () => ({ matches: false, addEventListener: noop }),
  };
  sandbox.window = sandbox; sandbox.self = sandbox;
  vm.runInNewContext(js, sandbox, { filename: "compass-overlay.js" });
  const O = sandbox.PDXCompassOverlay || {};
  const fb = O.detectClientPageNavFallback;
  check("client fallback exported", typeof fb === "function");
  if (typeof fb === "function") {
    check("client fallback: my reps → /find ZIP focus", fb("what did one of my reps vote for on epstein")?.stage_directions?.navigate?.route === "/find");
    check("client fallback: Sunlight concept → chip", fb("What is Sunlight Governance?")?.stage_directions?.page_nav?.chip?.route === "/sunlight");
    check("client fallback: take me to Sunlight → /sunlight", fb("Take me to Sunlight Governance")?.stage_directions?.navigate?.route === "/sunlight");
    check("client fallback: ZIP given → left to ZIP lookup", fb("who are my reps in 84095") === null);
    check("client fallback: unrelated stance question → null", fb("Help me set a stance") === null && fb("What issues matter most?") === null);
  }
  if (typeof O.inferCompassPageNav === "function") {
    check("existing /find navigation infers ZIP focus", O.inferCompassPageNav("/find")?.focus === "zip");
    check("topic deep link infers topic scroll", O.inferCompassPageNav("/p/massie?topic=econ_balance#stances")?.topic === "econ_balance");
  }
}

// ── Browser checks ─────────────────────────────────────────────────────────
let chromium = null;
for (const p of ["playwright-core", "/tmp/pw/node_modules/playwright-core", "playwright"]) {
  try { chromium = require(p).chromium; break; } catch {}
}
const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => fs.existsSync(p));
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".woff2": "font/woff2", ".mp3": "audio/mpeg" };

async function browserChecks() {
  if (!chromium || !exe) { check("browser checks available (playwright-core + Chrome)", false); return; }
  const srv = await new Promise((resolve) => {
    const s = http.createServer((rq, rs) => {
      let p = decodeURIComponent((rq.url || "/").split("?")[0]);
      if (p === "/") p = "/index.html";
      if (/^\/p\//.test(p)) p = "/person.html";
      let f = path.join(ROOT, p);
      if (!fs.existsSync(f) && fs.existsSync(f + ".html")) f = f + ".html";
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rs.writeHead(404); rs.end("nope"); return; }
      rs.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" });
      fs.createReadStream(f).pipe(rs);
    });
    s.listen(0, "127.0.0.1", () => resolve(s));
  });
  const base = "http://127.0.0.1:" + srv.address().port;
  const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });

  const turnFor = async (q) => {
    const t = await typed(q);
    return { mode: "frontier", fallback_to_manual: false, reply: t.reply, suggested_topics: [], actions: [], stage_directions: t.stage_directions || null };
  };
  async function openPage(ctx, url, opts = {}) {
    const p = await ctx.newPage();
    await p.route("**/.netlify/functions/**", async (r) => {
      let q = "";
      try { const b = r.request().postDataJSON(); q = b?.message || ""; } catch {}
      if (/stance-guide-agent/.test(r.request().url()) && q) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(await turnFor(q)) });
      return r.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    });
    await p.route("**/api/**", async (r) => {
      let q = "";
      try { const b = r.request().postDataJSON(); q = b?.message || ""; } catch {}
      if (/stance-guide-agent/.test(r.request().url()) && q) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(await turnFor(q)) });
      return r.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    });
    if (!opts.fresh) await p.addInitScript(() => {
      try { localStorage.setItem("politidex_tour_seen", "1"); localStorage.setItem("pdx_coach_seen", "1"); } catch {}
      try { sessionStorage.setItem("pdx_coach_visit", "1"); } catch {}
    });
    await p.goto(base + url, { waitUntil: "domcontentloaded" });
    await p.waitForSelector("#pdx-compass-overlay", { state: "attached", timeout: 20000 });
    return p;
  }
  async function ask(p, q) {
    await p.evaluate(() => {
      const ov = window.PDXCompassOverlay;
      const root = document.getElementById("pdx-compass-overlay");
      const orb = root && root.querySelector(".pdx-co-orb, button");
      const chat = root && root.querySelector(".pdx-co-chat");
      if (chat && chat.hidden && orb) orb.click();
    });
    await p.waitForTimeout(600);
    await p.evaluate(() => {
      const root = document.getElementById("pdx-compass-overlay");
      const chat = root.querySelector(".pdx-co-chat");
      if (chat && chat.hidden) { const b = root.querySelector('[data-co="chat"], [data-co="ask"], [data-co="type"]'); if (b) b.click(); }
    });
    await p.waitForTimeout(400);
    const input = await p.$("#pdx-compass-overlay .pdx-co-chat input[type=text], #pdx-compass-overlay .pdx-co-chat textarea, #pdx-compass-overlay .pdx-co-chat input");
    if (!input) return false;
    await input.fill(q);
    await p.click("#pdx-compass-overlay .pdx-co-form button[type=submit]");
    return true;
  }
  const state = (p) => p.evaluate(() => {
    const root = document.getElementById("pdx-compass-overlay");
    const chat = root && root.querySelector(".pdx-co-chat");
    const vis = (el) => !!el && !el.hidden && getComputedStyle(el).display !== "none" && getComputedStyle(el).visibility !== "hidden";
    const inp = document.getElementById("pdx-map-search-input");
    const sec = document.getElementById("pdxsec-stancetree") || document.getElementById("pdxsec-stances") || document.getElementById("pdxsec-stated");
    const sr = sec ? sec.getBoundingClientRect() : null;
    return {
      url: location.pathname + location.search + location.hash,
      chatOpen: vis(chat),
      welcome: vis(document.getElementById("pdx-welcome-overlay")) || vis(document.getElementById("pdx-first-visit-coach")),
      zipFocused: !!inp && document.activeElement === inp,
      zipHighlighted: !!inp && (!!inp.getAttribute("data-pdx-compass-page-nav-highlight") || !!(inp.closest(".pdx-map-search") && inp.closest(".pdx-map-search").getAttribute("data-pdx-compass-page-nav-highlight"))),
      secTop: sr ? Math.round(sr.top) : null,
      tierTop: (() => { const t = document.querySelector('.pdxwa-oc-tab[aria-selected="true"]'); return t ? Math.round(t.getBoundingClientRect().top) : undefined; })(),
      tierSel: (() => { const t = document.querySelector('.pdxwa-oc-tab[aria-selected="true"]'); return t ? t.dataset.pdxwaSeg : null; })(),
      scrollY: Math.round(scrollY),
      modalTop: Math.round((document.getElementById("modal-body") || {}).scrollTop || 0),
      vh: innerHeight,
      chip: !!document.querySelector("#pdx-compass-overlay .pdx-co-page-nav-chip a"),
      log: root ? (root.querySelector(".pdx-co-log") || {}).textContent || "" : "",
    };
  });

  try {
    for (const vp of [{ name: "mobile 390x844", width: 390, height: 844, mobile: true }, { name: "desktop 1366x900", width: 1366, height: 900, mobile: false }]) {
      console.log("Browser checks (" + vp.name + ")");
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.mobile, hasTouch: vp.mobile });

      // 1. Trump → profile at All Issues by Topic, panel collapsed on arrival.
      let p = await openPage(ctx, "/");
      let asked = await ask(p, "What issue does Trump most align with?");
      check(vp.name + ": chat input reachable to ask", asked);
      await p.waitForURL(/\/p\/trump/, { timeout: 15000 }).catch(() => {});
      // Wait until the requested tier is visible and the page has settled there.
      const landingDeadline = Date.now() + 30000;
      let landedSince = 0;
      while (Date.now() < landingDeadline) {
        const current = await state(p).catch(() => null);
        const landed = current && /^\/p\/trump/.test(current.url) && !current.chatOpen &&
          (current.scrollY > 200 || current.modalTop > 200) &&
          current.tierTop !== undefined && current.tierTop > -20 && current.tierTop < current.vh &&
          current.tierSel === "backed_up";
        if (landed) {
          if (!landedSince) landedSince = Date.now();
          else if (Date.now() - landedSince >= 1000) break;
        } else landedSince = 0;
        await p.waitForTimeout(200);
      }
      let s = await state(p);
      check(vp.name + ": Trump question navigates to /p/trump", /^\/p\/trump/.test(s.url), s.url);
      check(vp.name + ": chat panel collapsed on arrival", !s.chatOpen, J(s));
      check(vp.name + ": no blocking welcome popup on arrival", !s.welcome);
      check(vp.name + ": lands at the Word vs Action Backed up tier tab (scrolled down to it)", (s.scrollY > 200 || s.modalTop > 200) && s.tierTop !== undefined && s.tierTop > -20 && s.tierTop < s.vh && s.tierSel === "backed_up", J({ scrollY: s.scrollY, modalTop: s.modalTop, secTop: s.secTop, vh: s.vh }));
      await p.close();

      // 2. my reps → /find with ZIP box focused.
      p = await openPage(ctx, "/");
      await ask(p, "I want to see what one of my reps actually voted for the Epstein transparency");
      await p.waitForURL(/\/find/, { timeout: 15000 }).catch(() => {});
      await p.waitForTimeout(5000);
      s = await state(p);
      check(vp.name + ": my reps question navigates to /find", /^\/find/.test(s.url), s.url);
      check(vp.name + ": /find loads the Compass overlay", await p.evaluate(() => !!window.PDXCompassOverlay));
      check(vp.name + ": ZIP box focused on /find", s.zipFocused, J(s));
      check(vp.name + ": chat panel collapsed on /find", !s.chatOpen);
      await p.close();

      // 3. Sunlight concept → chip → /sunlight.
      p = await openPage(ctx, "/");
      await ask(p, "What is Sunlight Governance?");
      await p.waitForTimeout(3000);
      s = await state(p);
      check(vp.name + ": Sunlight question shows compact chip and stays on the page", s.chip && !/sunlight/.test(s.url), J({ url: s.url, chip: s.chip, log: s.log.slice(-200) }));
      if (s.chip) {
        await p.evaluate(() => { const c = document.querySelector("#pdx-compass-overlay .pdx-co-chat"); if (c && c.hidden) { /* chip lives in the log; open panel to click */ } });
        await p.evaluate(() => document.querySelector("#pdx-compass-overlay .pdx-co-page-nav-chip a").click());
        await p.waitForURL(/\/sunlight/, { timeout: 15000 }).catch(() => {});
        await p.waitForTimeout(2500);
        s = await state(p);
        check(vp.name + ": Sunlight chip opens /sunlight", /^\/sunlight/.test(s.url), s.url);
        check(vp.name + ": chat panel collapsed after chip navigation", !s.chatOpen);
      }
      await p.close();

      // 4. Blocking welcome popup on a fresh visit is dismissed by navigation.
      p = await openPage(ctx, "/", { fresh: true });
      await p.waitForTimeout(2500);
      const before = await state(p);
      await ask(p, "What issue does Trump most align with?");
      await p.waitForURL(/\/p\/trump/, { timeout: 15000 }).catch(() => {});
      await p.waitForTimeout(6000);
      s = await state(p);
      check(vp.name + ": welcome popup never blocks the destination page", !s.welcome && /^\/p\/trump/.test(s.url), J({ before: before.welcome, after: s.welcome, url: s.url }));
      await p.close();
      await ctx.close();
    }
  } finally {
    await browser.close();
    srv.close();
  }
}

await browserChecks();
console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
