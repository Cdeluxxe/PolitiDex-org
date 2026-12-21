#!/usr/bin/env node
/**
 * PD-597: Compass tour keeps the same Jarvis (en-US-AndrewNeural) male voice
 * from the intro through the "unmute your mic" handoff and the four-tab tour,
 * and "PolitiDex" is spoken "Polla tuh dex" (Pol-ih-tuh-dex), never "Politee-dex".
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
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
console.log("Static checks");
const handoffFn = (js.match(/function speakFirstIntroHandoff\(\) \{[\s\S]*?\n  \}\n/) || [""])[0];
check("handoff plays the pre-rendered male neural clip handoff.mp3", /playClip\('handoff'/.test(handoffFn));
check("handoff does not call speechSynthesis directly (only the clip-failure fallback may)", !/speechSynthesis\.speak/.test(handoffFn));
check("handoff fallback (clip failed) still prefers a male voice and en-US", /function speakFirstIntroHandoffFallback/.test(js) && /speakFirstIntroHandoffFallback[\s\S]*?pickVoice\(/.test(js));
check("handoff clip text keeps visible 'PolitiDex'", /'handoff': "I'm your AI guide for PolitiDex — now you can unmute your mic anytime/.test(js));
for (const k of ["intro", "handoff", "tour-record", "tour-ballot", "tour-people", "tour-district", "tour-outro"]) {
  const f = path.join(ROOT, "assets/compass-audio/" + k + ".mp3");
  const buf = fs.existsSync(f) ? fs.readFileSync(f) : Buffer.alloc(0);
  check("clip " + k + ".mp3 exists and is a valid MP3", buf.length > 4000 && (buf.slice(0, 3).toString() === "ID3" || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)), buf.length + " bytes");
}
check("tour steps still narrate with the male neural clips", /playClip\(key, \{/.test(js) && /tourSpeak\(step\.clip/.test(js));

// vm: pronunciation helper
{
  const stubDoc = { readyState: "loading", documentElement: { classList: { toggle() {} }, setAttribute() {}, removeAttribute() {} }, addEventListener() {}, getElementById() { return null; }, querySelector() { return null; } };
  const win = { document: stubDoc, location: { pathname: "/about.html", search: "", hash: "" }, addEventListener() {}, CustomEvent: class {} };
  vm.createContext(win);
  vm.runInContext(js, win);
  const f = win.PDXCompassOverlay.formatForSpeech;
  check("pronunciation: 'Welcome to PolitiDex.' → 'Welcome to Polla tuh dex.'", f("Welcome to PolitiDex.") === "Welcome to Polla tuh dex.", f("Welcome to PolitiDex."));
  check("pronunciation: handoff line uses Polla tuh dex", f("I'm your AI guide for PolitiDex — now you can unmute your mic anytime to talk with me whenever you're ready.") === "I'm your AI guide for Polla tuh dex — now you can unmute your mic anytime to talk with me whenever you're ready.");
  check("pronunciation: old 'Politi dex' respelling is gone", !/Politi dex/.test(f("PolitiDex and Politidex and Politi Dex")));
  check("pronunciation: links still stripped", f("See [Mike Lee](/p/lee) on PolitiDex") === "See Mike Lee on Polla tuh dex");
  const male = win.PDXCompassOverlay.pickVoice;
  win.speechSynthesis = { getVoices: () => [{ name: "Google UK English Female", lang: "en-GB" }, { name: "Microsoft Andrew Online (Natural) - English (United States)", lang: "en-US" }] };
  check("voice fallback: Andrew (Jarvis-style US male) beats Google UK English Female", /Andrew/.test((male("british_concierge") || {}).name || ""));
}

// Browser: real first-visit flow on a mobile viewport
let chromium = null;
for (const p of ["playwright-core", "/tmp/pw/node_modules/playwright-core", "playwright"]) {
  try { chromium = require(p).chromium; break; } catch {}
}
const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => fs.existsSync(p));
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".woff2": "font/woff2", ".mp3": "audio/mpeg" };

async function browserChecks() {
  if (!chromium || !exe) { check("browser checks available (playwright-core + Chrome)", false); return; }
  console.log("Browser checks (mobile 390x844)");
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
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript(() => {
      window.__clips = []; window.__spoken = [];
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () { const n = String(this.src || "").split("/").pop(); if (/\.mp3$/.test(n)) window.__clips.push(n); return play.call(this); };
      const synth = window.speechSynthesis;
      if (synth) { const orig = synth.speak.bind(synth); synth.speak = (u) => { if (String(u.text || "").trim()) window.__spoken.push(String(u.text || "")); return orig(u); }; }
    });
    const p = await ctx.newPage();
    await p.route("**/api/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
    await p.goto(base + "/", { waitUntil: "domcontentloaded" });
    await p.waitForSelector('#pdx-compass-hero [data-hero="start"]', { timeout: 15000 });
    await p.tap('#pdx-compass-hero [data-hero="start"]');
    let st = null;
    for (let i = 0; i < 140; i++) {
      await p.waitForTimeout(500);
      st = await p.evaluate(() => ({ clips: window.__clips.slice(), spoken: window.__spoken.slice(), tour: document.getElementById("pdx-compass-overlay").getAttribute("data-compass-tour") }));
      if (st.clips.includes("tour-outro.mp3")) break;
    }
    const seq = st.clips.filter((c, i, a) => a.indexOf(c) === i);
    const iIntro = st.clips.indexOf("intro.mp3"), iHand = st.clips.indexOf("handoff.mp3"), iRec = st.clips.indexOf("tour-record.mp3");
    check("intro plays the male neural intro.mp3", iIntro !== -1, JSON.stringify(st));
    check("handoff after the intro plays handoff.mp3 (same Jarvis voice)", iHand > iIntro && iIntro !== -1, JSON.stringify(st));
    check("handoff is NOT spoken by browser speechSynthesis", !st.spoken.some((t) => /AI guide for/.test(t)), JSON.stringify(st.spoken));
    check("no browser speechSynthesis voice is used anywhere in intro → handoff → tour", st.spoken.length === 0, JSON.stringify(st.spoken));
    check("four-tab tour follows the handoff with the male neural tour clips", iRec > iHand && ["tour-ballot.mp3", "tour-people.mp3", "tour-district.mp3"].every((c) => st.clips.includes(c)), JSON.stringify(seq));
    const visible = await p.evaluate(() => document.body.innerText);
    check("visible UI text never shows the phonetic respelling", !/Polla tuh|Polituh/i.test(visible));
    await ctx.close();
  } finally {
    await browser.close();
    srv.close();
  }
}
await browserChecks();
console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
