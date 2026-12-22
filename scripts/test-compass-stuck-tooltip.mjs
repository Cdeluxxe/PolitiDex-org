#!/usr/bin/env node
/**
 * PD-646: the first-welcome AI-guide handoff bubble ("I'm your AI guide for
 * PolitiDex — now you can unmute your mic anytime…") must never stay stuck on
 * screen once the Compass tour starts, advances, or completes, and must never
 * cover a tour stop caption (Record, Ballot & Location, Join the People,
 * District Voice) on mobile or desktop. The handoff bubble still shows while
 * the tour is NOT running.
 */
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { createRequire } from "node:module";

const ROOT = path.resolve(import.meta.dirname, "..");
const require = createRequire(import.meta.url);
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
let passed = 0, failed = 0;
function check(label, ok, detail = "") {
  if (ok) { passed++; console.log("  ✓ " + label); }
  else { failed++; console.error("  ✗ " + label + (detail ? " — " + detail : "")); }
}

const js = read("compass-overlay.js");
const css = read("compass-overlay.css");
console.log("Static checks");
const body = (name) => (js.match(new RegExp("function " + name + "\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}\\n")) || [""])[0];
check("dismissHandoffGlimpse helper exists and only hides the 'handoff' glimpse", /function dismissHandoffGlimpse\(\)/.test(js) && /getAttribute\('data-kind'\) !== 'handoff'/.test(body("dismissHandoffGlimpse")));
check("startTour dismisses the handoff bubble", /dismissHandoffGlimpse\(\);/.test(body("startTour")));
check("every tour stop (tourGo) keeps the handoff bubble dismissed", /dismissHandoffGlimpse\(\);/.test(body("tourGo")));
check("tour completion/skip (finishTourReturn) leaves no handoff bubble behind", /dismissHandoffGlimpse\(\);/.test(body("finishTourReturn")));
check("the handoff bubble is never re-shown while a tour is active", /kind === 'handoff' && tourActive/.test(body("setGlimpse")));
check("handoff still shows its caption (showHandoffCaption unchanged)", /setGlimpse\(HERO_READY_HANDOFF, 'handoff'\);/.test(body("showHandoffCaption")));
check("CSS guard hides the handoff bubble while the tour is active", /html\[data-pdx-compass-tour="active"\] \.pdx-co-glimpse\[data-kind="handoff"\] \{ display: none !important; \}/.test(css));
check("pronunciation untouched (puh lit ih dex speech mapping still present)", /puh lit ih dex/.test(js));

let chromium = null;
for (const p of ["playwright-core", "/tmp/pw/node_modules/playwright-core", "playwright"]) {
  try { chromium = require(p).chromium; break; } catch {}
}
const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => fs.existsSync(p));
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".woff2": "font/woff2", ".mp3": "audio/mpeg" };

const SNAP = () => {
  const vis = (el) => !!el && !el.hidden && getComputedStyle(el).display !== "none" && getComputedStyle(el).visibility !== "hidden" && el.getBoundingClientRect().width > 0;
  const g = document.getElementById("pdx-compass-glimpse");
  const k = document.querySelector(".pdx-co-karaoke");
  const ov = document.getElementById("pdx-compass-overlay");
  const rect = (el) => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
  const gv = vis(g), kv = vis(k);
  let overlap = false, onTop = false;
  if (gv && kv) {
    const a = rect(g), b = rect(k);
    overlap = !(a.r <= b.l || a.l >= b.r || a.b <= b.t || a.t >= b.b);
    if (overlap) {
      const x = (Math.max(a.l, b.l) + Math.min(a.r, b.r)) / 2, y = (Math.max(a.t, b.t) + Math.min(a.b, b.b)) / 2;
      const top = document.elementFromPoint(x, y);
      onTop = !!(top && g.contains(top));
    }
  }
  return {
    tour: ov ? ov.getAttribute("data-compass-tour") : null,
    glimpseVisible: gv, glimpseKind: g ? g.getAttribute("data-kind") : null, glimpseText: g ? g.textContent.trim() : "",
    karaokeVisible: kv, karaokeClip: k ? k.getAttribute("data-clip") : null,
    overlap, onTop, clips: (window.__clips || []).slice()
  };
};

async function browserChecks() {
  if (!chromium || !exe) { check("browser checks available (playwright-core + Chrome)", false); return; }
  const srv = await new Promise((resolve) => {
    const s = http.createServer((rq, rs) => {
      let p = decodeURIComponent((rq.url || "/").split("?")[0]);
      if (p === "/") p = "/index.html";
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
  try {
    for (const vp of [{ name: "mobile 390x844", width: 390, height: 844, mobile: true }, { name: "desktop 1366x900", width: 1366, height: 900, mobile: false }]) {
      console.log("Browser checks (" + vp.name + ")");
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.mobile, hasTouch: vp.mobile });
      await ctx.addInitScript(() => {
        window.__clips = [];
        const play = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function () { const n = String(this.src || "").split("/").pop().split("?")[0]; if (/\.mp3$/.test(n)) window.__clips.push(n); return play.call(this); };
      });
      const p = await ctx.newPage();
      await p.route("**/api/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
      await p.goto(base + "/", { waitUntil: "domcontentloaded" });
      await p.waitForSelector('#pdx-compass-hero [data-hero="start"]', { timeout: 15000 });
      if (vp.mobile) await p.tap('#pdx-compass-hero [data-hero="start"]'); else await p.click('#pdx-compass-hero [data-hero="start"]');

      let handoffSeen = false, tourStarted = false, tourEnded = false;
      const stuck = [], overlaps = [], stopsSeen = new Set();
      let last = null;
      for (let i = 0; i < 400; i++) {
        await p.waitForTimeout(250);
        const s = await p.evaluate(SNAP);
        last = s;
        const handoffBubble = s.glimpseVisible && s.glimpseKind === "handoff";
        if (handoffBubble && s.tour !== "active") handoffSeen = true;
        if (s.tour === "active") tourStarted = true;
        if (s.karaokeVisible && s.karaokeClip && /^tour-/.test(s.karaokeClip)) stopsSeen.add(s.karaokeClip);
        if (tourStarted && handoffBubble) stuck.push(JSON.stringify({ clip: s.karaokeClip, tour: s.tour, text: s.glimpseText.slice(0, 40) }));
        if (s.glimpseVisible && s.overlap && s.onTop) overlaps.push(JSON.stringify({ clip: s.karaokeClip, kind: s.glimpseKind }));
        if (tourStarted && s.tour !== "active" && s.clips.includes("tour-outro.mp3")) { tourEnded = true; break; }
      }
      check(vp.name + ": handoff bubble shows after the intro while the tour is not running", handoffSeen);
      check(vp.name + ": the four-tab tour runs after the handoff", tourStarted && ["tour-record.mp3", "tour-ballot.mp3", "tour-people.mp3", "tour-district.mp3"].every((c) => last.clips.includes(c)), JSON.stringify(last.clips));
      check(vp.name + ": tour stop captions were shown", stopsSeen.size >= 3, JSON.stringify([...stopsSeen]));
      check(vp.name + ": handoff bubble never stays visible once the tour starts/advances", stuck.length === 0, stuck.slice(0, 3).join(" | "));
      check(vp.name + ": no glimpse bubble ever covers a tour stop caption", overlaps.length === 0, overlaps.slice(0, 3).join(" | "));
      await p.waitForTimeout(1500);
      const end = await p.evaluate(SNAP);
      check(vp.name + ": tour completes", tourEnded && end.tour !== "active", JSON.stringify({ tourEnded, tour: end.tour }));
      check(vp.name + ": handoff bubble is not left stuck after the tour completes", !(end.glimpseVisible && end.glimpseKind === "handoff"), JSON.stringify(end));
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
