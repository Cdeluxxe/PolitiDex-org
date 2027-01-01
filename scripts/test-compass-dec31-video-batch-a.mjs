// Compass fixes from Colt's Dec 31 2026 videos, Batch A (items 1, 3, 6, 10).
// Run: node scripts/test-compass-dec31-video-batch-a.mjs
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
let passed = 0, failed = 0;
function check(name, ok, detail) {
  if (ok) { passed++; console.log("  ✓ " + name); }
  else { failed++; console.log("  ✗ " + name + (detail ? " — " + detail : "")); }
}
let chromium = null;
for (const p of ["playwright-core", "/tmp/pw-tools/node_modules/playwright-core", "playwright"]) {
  try { chromium = require(p).chromium; break; } catch {}
}
const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => fs.existsSync(p));
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".mp3": "audio/mpeg", ".woff2": "font/woff2" };
const srv = await new Promise((resolve) => {
  const s = http.createServer((rq, rs) => {
    let p = decodeURIComponent((rq.url || "/").split("?")[0]);
    if (p === "/") p = "/index.html";
    else if (p.startsWith("/p/")) p = "/person.html";
    let f = path.join(ROOT, p);
    if (!fs.existsSync(f) && fs.existsSync(f + ".html")) f = f + ".html";
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rs.writeHead(404); rs.end("nope"); return; }
    rs.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" });
    fs.createReadStream(f).pipe(rs);
  });
  s.listen(0, "127.0.0.1", () => resolve(s));
});
const base = "http://127.0.0.1:" + srv.address().port;
const overlay = fs.readFileSync(path.join(ROOT, "compass-overlay.js"), "utf8");
const waCss = fs.readFileSync(path.join(ROOT, "word-action.css"), "utf8");

check("Old generic ack clips are gone from the overlay", !/playAckClip|ACK_CLIPS|ack-[12]\.mp3/.test(overlay));
check("Old ack mp3 assets deleted", !fs.existsSync(path.join(ROOT, "assets/compass-audio/ack-1.mp3")) && !fs.existsSync(path.join(ROOT, "assets/compass-audio/ack-2.mp3")));
const nBlock = /\.pdxwa-oc-tab-n \{[^}]*\}/.exec(waCss);
check("Item 6: tier count has white-space: nowrap and cannot shrink", !!nBlock && /white-space:\s*nowrap/.test(nBlock[0]) && /flex-shrink:\s*0/.test(nBlock[0]));

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });

async function openPage(replyFor) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => {
    try { localStorage.setItem("pdx_compass_welcomed_v1", "1"); localStorage.setItem("pdx_compass_intro_seen_v1", "1"); sessionStorage.setItem("pdx_coach_visit", "1"); } catch {}
    window.__spoken = [];
    window.__played = [];
    const origPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { try { window.__played.push(String(this.src || this.currentSrc || "")); } catch (e) {} return origPlay.apply(this, arguments); };
    const synth = window.speechSynthesis;
    if (synth) {
      const orig = synth.speak.bind(synth);
      synth.speak = function (u) { window.__spoken.push({ text: u.text, at: Date.now(), via: "synth" }); try { return orig(u); } catch (e) {} };
    }
  });
  const p = await ctx.newPage();
  await p.route("**/api/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
  await p.route("**/api/compass-tts**", (r) => r.fulfill({ status: 200, contentType: "audio/mpeg", body: fs.readFileSync(path.join(ROOT, "assets/compass-audio/handoff.mp3")) }));
  await p.route("**/api/stance-guide-agent**", async (r) => {
    if (/compass-tts/.test(r.request().url())) return r.fallback();
    let body = {};
    try { body = JSON.parse(r.request().postData() || "{}"); } catch {}
    const out = await replyFor(body);
    await new Promise((res) => setTimeout(res, out.delay || 0));
    r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(out.body) });
  });
  await p.goto(base + "/p/trump", { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(2000);
  await p.click("#pdx-compass-overlay .pdx-co-orb", { force: true }).catch(() => {});
  await p.waitForTimeout(1000);
  await p.evaluate(() => {
    const typeBtn = document.querySelector('#pdx-compass-overlay [data-co="type"]');
    const chat = document.querySelector("#pdx-compass-overlay .pdx-co-chat");
    if (chat && chat.hidden && typeBtn) typeBtn.click();
  });
  await p.waitForTimeout(500);
  return { ctx, p };
}
async function ask(p, text) {
  await p.evaluate((t) => {
    const inp = document.querySelector("#pdx-co-input");
    inp.value = t;
    inp.form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  }, text);
}

{
  let mode = "normal";
  const { ctx, p } = await openPage(async () => {
    if (mode === "cap") return { delay: 700, body: { mode: "frontier", guest_capped: true, capped: true, scope: "guest", period: "daily", guest_cap: { scope: "guest", period: "daily", limit: 5, resetAt: "2027-01-01T07:00:00Z" }, reply: "That's today's guest taste of Compass AI used up. Join the People (free) to unlock a bigger daily and monthly Compass allowance." } };
    if (mode === "error") return { delay: 700, body: { mode: "manual", fallback_to_manual: true } };
    return { delay: 1500, body: { reply: "Here is the answer.", mode: "frontier" } };
  });
  const chatVisible = await p.evaluate(() => { const c = document.querySelector("#pdx-compass-overlay .pdx-co-chat"); return !!c && !c.hidden; });
  check("Compass chat panel opens for the test", chatVisible);

  const acks = [];
  for (const q of ["What did Trump promise on taxes?", "Show me the governors list", "How does the score work?", "Tell me about the border"]) {
    await p.evaluate(() => { window.__spoken = []; window.__played = []; window.__t0 = Date.now(); });
    await ask(p, q);
    await p.waitForTimeout(250);
    const r = await p.evaluate(() => {
      const els = document.querySelectorAll("#pdx-compass-overlay [data-compass-ack]");
      const last = els[els.length - 1];
      return { ack: last ? last.textContent : "", spoken: window.__spoken.map((s) => s.text), clips: (window.__played || []).slice(), dt: window.__spoken.length ? window.__spoken[0].at - window.__t0 : null };
    });
    acks.push({ q, ...r });
    await p.waitForTimeout(2600);
  }
  check("Item 10: every typed turn gets an acknowledgement line in the log", acks.every((a) => a.ack), JSON.stringify(acks));
  check("Item 10: acknowledgement is fitted to the question (record / governors list)", /record/i.test(acks[0].ack) && /governors/i.test(acks[1].ack), JSON.stringify(acks.map((a) => a.ack)));
  check("Item 10: acknowledgement is played from a pre-generated Compass-voice clip, not the browser voice", acks.some((a) => a.clips.length) && acks.every((a) => a.clips.some((c) => /\/assets\/compass-audio\/acks\//.test(c))) && acks.every((a) => !a.spoken.length), JSON.stringify(acks.map((a) => ({ clips: a.clips, synth: a.spoken }))));
  check("Item 10: acknowledgement phrasing varies across turns", new Set(acks.map((a) => a.ack)).size >= 3, JSON.stringify(acks.map((a) => a.ack)));
  check("Item 10: acknowledgement never uses the old generic clip wording", acks.every((a) => !/pulling that up|checking that now/i.test(a.ack)));

  mode = "cap";
  await ask(p, "What about Trump on immigration?");
  await p.waitForTimeout(300);
  const capEarly = await p.evaluate(() => ({ acks: document.querySelectorAll("#pdx-compass-overlay [data-compass-ack]").length }));
  await p.waitForTimeout(2500);
  const capAfter = await p.evaluate(() => ({
    acks: document.querySelectorAll("#pdx-compass-overlay [data-compass-ack]").length,
    card: !!document.querySelector("#pdx-compass-overlay [data-guest-cap]"),
    spoken: window.__spoken.map((s) => s.text),
    log: document.querySelector("#pdx-compass-overlay .pdx-co-log").textContent,
  }));
  check("Item 1: capped turn removes its own acknowledgement line", capAfter.acks === capEarly.acks - 1 && !/checking on them/.test(capAfter.log), JSON.stringify({ capEarly, capAfter }));
  check("Item 1: cap card still shown in the log", capAfter.card);
  check("Item 1: no generic 'pulling that up' anywhere on a capped turn", !/pulling that up|checking that now/i.test(capAfter.log + capAfter.spoken.join(" ")));

  await ask(p, "And on taxes?");
  await p.waitForTimeout(2500);
  const cap2 = await p.evaluate(() => document.querySelectorAll("#pdx-compass-overlay [data-compass-ack]").length);
  check("Item 1: later turns while capped skip the acknowledgement", cap2 === capAfter.acks, "acks=" + cap2);

  mode = "error";
  await ask(p, "What is his record on trade?");
  await p.waitForTimeout(2500);
  const err = await p.evaluate(() => ({ acks: document.querySelectorAll("#pdx-compass-overlay [data-compass-ack]").length, log: document.querySelector("#pdx-compass-overlay .pdx-co-log").textContent }));
  check("Item 1: error / resting reply removes the acknowledgement line", err.acks === capAfter.acks && /can't reach my AI side/.test(err.log), JSON.stringify(err));
  await ctx.close();
}

{
  const { ctx, p } = await openPage(async () => ({ body: { reply: "ok" } }));
  const c = await p.evaluate(() => {
    const chat = document.querySelector("#pdx-compass-overlay .pdx-co-chat");
    const min = chat.querySelector('[data-co="dock-side"]');
    const pb = chat.querySelector('[data-co="playback-pause"]');
    const end = chat.querySelector('[data-co="pause"]');
    const mr = min.getBoundingClientRect();
    const dockPb = document.querySelector('#pdx-compass-dockctl [data-dock="playback"]');
    return {
      minText: min.textContent.trim(), minH: mr.height, minW: mr.width, minBorder: getComputedStyle(min).borderTopWidth,
      pbText: pb ? pb.textContent.trim() : null, pbSvg: pb ? pb.querySelectorAll("svg").length : 0, pbTitle: pb ? pb.title : "",
      endText: end.querySelector(".pdx-co-conn-label").textContent, endAria: end.getAttribute("aria-label"),
      mic: !!chat.querySelector(".pdx-co-chat-mic"),
      dockPb: dockPb ? { aria: dockPb.getAttribute("aria-label"), title: dockPb.title, svg: dockPb.querySelectorAll("svg").length } : null,
      dockEnd: document.querySelector('#pdx-compass-dockctl [data-dock="pause"]')?.getAttribute("aria-label"),
      chatRight: chat.getBoundingClientRect().right, vw: document.documentElement.clientWidth,
    };
  });
  check("Item 3: Minimize is bigger (at least 40px tall) with a visible border", /Minimize/.test(c.minText) && c.minH >= 40 && parseFloat(c.minBorder) >= 2, JSON.stringify(c));
  check("Item 3: panel has a labeled Pause button with a pause icon and tooltip", c.pbText === "Pause" && c.pbSvg === 1 && /^Pause/.test(c.pbTitle), JSON.stringify(c));
  check("Item 3: session button is honestly labeled End session", c.endText === "End session" && c.endAria === "End Compass session", JSON.stringify(c));
  check("Item 3: mic mute control kept", c.mic);
  check("Item 3: minimized dock has a Pause button with label/tooltip and svg icon", !!c.dockPb && /Pause/.test(c.dockPb.aria) && /^Pause/.test(c.dockPb.title) && c.dockPb.svg === 1, JSON.stringify(c));
  check("Item 3: dock session button labeled End Compass session", c.dockEnd === "End Compass session", JSON.stringify(c));
  check("Item 3: controls stay inside the 390px viewport", c.chatRight <= c.vw + 0.5, JSON.stringify(c));
  await p.evaluate(() => { window.PDXCompassOverlay.speak("This is a longer Compass reply that the visitor may want to pause while it is being read aloud on the phone."); });
  await p.waitForTimeout(1500);
  const paused = await p.evaluate(async () => {
    document.querySelector('#pdx-compass-overlay [data-co="playback-pause"]').click();
    await new Promise((r) => setTimeout(r, 300));
    const b = document.querySelector('#pdx-compass-overlay [data-co="playback-pause"]');
    return { label: b.textContent.trim(), pressed: b.getAttribute("aria-pressed"), disconnected: window.PDXCompassOverlay.isCompassDisconnected() };
  });
  check("Item 3: tapping Pause while speaking switches it to Resume and does not end the session", paused.label === "Resume" && paused.pressed === "true" && !paused.disconnected, JSON.stringify(paused));
  const resumed = await p.evaluate(async () => {
    document.querySelector('#pdx-compass-overlay [data-co="playback-pause"]').click();
    await new Promise((r) => setTimeout(r, 300));
    const b = document.querySelector('#pdx-compass-overlay [data-co="playback-pause"]');
    return { label: b.textContent.trim(), pressed: b.getAttribute("aria-pressed") };
  });
  check("Item 3: tapping Resume switches it back to Pause", resumed.label === "Pause" && resumed.pressed === "false", JSON.stringify(resumed));
  await ctx.close();
}

{
  for (const W of [360, 390, 430]) {
    const ctx = await browser.newContext({ viewport: { width: W, height: 844 }, isMobile: true, hasTouch: true });
    const p = await ctx.newPage();
    await p.goto(base + "/p/trump", { waitUntil: "domcontentloaded" });
    // Word vs Action renders lazily; wait for the tier counts themselves.
    await p.waitForFunction(() => document.querySelectorAll(".pdxwa-oc-tab-n").length > 0, null, { timeout: 30000 }).catch(() => {});
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const res = await p.evaluate(() => {
      const out = [];
      document.querySelectorAll(".pdxwa-oc-tab-n").forEach((n) => {
        const r = n.getBoundingClientRect();
        const lh = parseFloat(getComputedStyle(n).fontSize) * 1.3;
        out.push({ t: n.textContent.trim(), h: Math.round(r.height), oneLine: r.height === 0 || r.height <= lh });
      });
      return out;
    });
    check("Item 6: " + W + "px tier counts render on one line (" + res.length + " found)", res.length > 0 && res.every((x) => x.oneLine), JSON.stringify(res));
    await ctx.close();
  }
}

await browser.close();
srv.close();
console.log("\nBatch A: " + passed + " passed, " + failed + " failed");
if (failed) process.exit(1);
