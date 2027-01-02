#!/usr/bin/env node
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
for (const p of ["playwright-core", "/tmp/pw/node_modules/playwright-core", "playwright"]) {
  try { chromium = require(p).chromium; break; } catch {}
}
const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => fs.existsSync(p));
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".woff2": "font/woff2", ".mp3": "audio/mpeg" };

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
const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });

// Part 1 of 2: dock, voice recognition, arrival tours and mic. Part 2: test-compass-fix5-modal-and-karaoke.mjs
try {
  // 1. Mobile 360px PersonalDex (/me): dock clamping + 4 buttons + tuck/restore
  const ctx1 = await browser.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
  await ctx1.addInitScript(() => {
    try { localStorage.setItem("pdx_compass_welcomed_v1", "1"); localStorage.setItem("pdx_compass_intro_seen_v1", "1"); sessionStorage.setItem("pdx_coach_visit", "1"); } catch {}
  });
  const p1 = await ctx1.newPage();
  await p1.route("**/api/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
  await p1.goto(base + "/me", { waitUntil: "domcontentloaded" });
  await p1.waitForSelector("#pdx-compass-dockctl", { timeout: 10000 });
  await p1.waitForTimeout(400);

  const dockGeom = await p1.evaluate(() => {
    const dock = document.getElementById("pdx-compass-dockctl");
    const orb = document.querySelector("#pdx-compass-overlay .pdx-co-orb");
    const btns = Array.from(dock.querySelectorAll("button")).map((b) => b.getAttribute("data-dock"));
    const dr = dock.getBoundingClientRect();
    const or = orb.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    return { btns, dr: { left: dr.left, right: dr.right, width: dr.width }, or: { left: or.left, right: or.right }, vw, hidden: dock.hidden };
  });
  check("360px /me PersonalDex: 4 dock buttons present (mic, end session, playback pause/resume, tuck; no redundant voice mute)", JSON.stringify(dockGeom.btns) === JSON.stringify(["mic", "pause", "playback", "tuck"]), JSON.stringify(dockGeom.btns));
  check("360px /me PersonalDex: dock strictly inside viewport (no right-edge clipping)", !dockGeom.hidden && dockGeom.dr.left >= 4 && dockGeom.dr.right <= dockGeom.vw - 4, JSON.stringify(dockGeom));
  check("360px /me PersonalDex: orb strictly inside viewport", dockGeom.or.left >= 0 && dockGeom.or.right <= dockGeom.vw, JSON.stringify(dockGeom));

  // Click tuck ("Minimize more") and verify tiny corner tab appears, then restore
  await p1.click('#pdx-compass-dockctl [data-dock="tuck"]');
  await p1.waitForTimeout(150);
  const tucked = await p1.evaluate(() => {
    const tab = document.getElementById("pdx-compass-tuck-tab");
    const dock = document.getElementById("pdx-compass-dockctl");
    const root = document.getElementById("pdx-compass-overlay");
    const tr = tab ? tab.getBoundingClientRect() : null;
    return { isTucked: window.PDXCompassOverlay.isCompassTucked(), dockHidden: dock.hidden, rootTucked: root.classList.contains("is-tucked"), tabVisible: !!(tab && !tab.hidden), tabRightOk: !!(tr && tr.right <= document.documentElement.clientWidth) };
  });
  check("Tuck away hides dock + orb and shows corner tab inside viewport", tucked.isTucked && tucked.dockHidden && tucked.rootTucked && tucked.tabVisible && tucked.tabRightOk, JSON.stringify(tucked));

  await p1.click("#pdx-compass-tuck-tab");
  await p1.waitForTimeout(150);
  const restored = await p1.evaluate(() => ({
    isTucked: window.PDXCompassOverlay.isCompassTucked(),
    dockHidden: document.getElementById("pdx-compass-dockctl").hidden,
    tabHidden: document.getElementById("pdx-compass-tuck-tab").hidden
  }));
  check("Tapping corner tab restores Compass dock + orb", !restored.isTucked && !restored.dockHidden && restored.tabHidden, JSON.stringify(restored));
  await ctx1.close();

  // 2. Fix 2: Mic onend flushes interim (non-final!) transcript + no-speech/aborted never mutes mic
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx2.addInitScript(() => {
    try { localStorage.setItem("pdx_compass_welcomed_v1", "1"); localStorage.setItem("pdx_compass_intro_seen_v1", "1"); sessionStorage.setItem("pdx_coach_visit", "1"); } catch {}
    window.__recogs = [];
    window.__navigated = [];
    window.__pdxNavigate = (href) => { window.__navigated.push(href); };
    class FakeSR {
      constructor() { window.__recogs.push(this); }
      start() {}
      stop() { if (this.onend) this.onend(); }
      abort() { if (this.onend) this.onend(); }
      emitInterimAndEnd(text) {
        if (this.onresult) this.onresult({ resultIndex: 0, results: [{ isFinal: false, 0: { transcript: text } }] });
        if (this.onend) this.onend();
      }
      emitErrorAndEnd(err) {
        if (this.onerror) this.onerror({ error: err });
        if (this.onend) this.onend();
      }
    }
    window.SpeechRecognition = FakeSR;
    window.webkitSpeechRecognition = FakeSR;
  });
  const p2 = await ctx2.newPage();
  await p2.route("**/api/compass-tts**", (r) => r.fulfill({ status: 200, contentType: "audio/mpeg", body: fs.readFileSync(path.join(ROOT, "assets/compass-audio/handoff.mp3")) }));
  await p2.route("**/api/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ reply: "Testing reply." }) }));
  await p2.goto(base + "/me", { waitUntil: "domcontentloaded" });
  await p2.waitForSelector("#pdx-compass-dockctl", { timeout: 10000 });
  await p2.waitForTimeout(300);

  // Test benign no-speech & aborted errors do NOT flip micMuted = true
  const micStayUnmuted = await p2.evaluate(async () => {
    const api = window.PDXCompassOverlay;
    if (api.micMuted()) api.toggleMicMuted();
    api.startInPlaceListening();
    await new Promise((r) => setTimeout(r, 50));
    const r1 = window.__recogs[window.__recogs.length - 1];
    r1.emitErrorAndEnd("no-speech");
    await new Promise((r) => setTimeout(r, 50));
    const mutedAfterNoSpeech = api.micMuted();
    if (window.__recogs.length) {
      const r2 = window.__recogs[window.__recogs.length - 1];
      r2.emitErrorAndEnd("aborted");
    }
    await new Promise((r) => setTimeout(r, 50));
    return { mutedAfterNoSpeech, mutedAfterAborted: api.micMuted() };
  });
  check("Mic stays unmuted after benign no-speech and aborted events", !micStayUnmuted.mutedAfterNoSpeech && !micStayUnmuted.mutedAfterAborted, JSON.stringify(micStayUnmuted));

  // Test mid-sentence onend does NOT cut off early, combines continued speech across restart, and submits after ~1.3s silence debounce
  const interimSubmitted = await p2.evaluate(async () => {
    const api = window.PDXCompassOverlay;
    if (api.micMuted()) api.toggleMicMuted();
    api.startInPlaceListening();
    await new Promise((r) => setTimeout(r, 50));
    const r1 = window.__recogs[window.__recogs.length - 1];
    r1.emitInterimAndEnd("Where do I go");
    await new Promise((r) => setTimeout(r, 350));
    const earlyLog = document.querySelector(".pdx-co-log")?.textContent || "";
    const r2 = window.__recogs[window.__recogs.length - 1];
    r2.emitInterimAndEnd("to set my stances");
    await new Promise((r) => setTimeout(r, 1100));
    const midLog = document.querySelector(".pdx-co-log")?.textContent || "";
    await new Promise((r) => setTimeout(r, 3200));
    const logText = document.querySelector(".pdx-co-log")?.textContent || "";
    return { earlyLog, midLog, logText, micMuted: api.micMuted() };
  });
  check("Mid-sentence onend waits for 2.8s silence debounce, combines full sentence, and keeps mic unmuted", !/Where do I go/i.test(interimSubmitted.earlyLog) && !/Where do I go to set my stances/i.test(interimSubmitted.midLog) && /Where do I go to set my stances/i.test(interimSubmitted.logText) && !interimSubmitted.micMuted, JSON.stringify(interimSubmitted));
  await ctx2.close();

  // 3. Fix 4: Arrival mini page-tours on /sunlight & /find highlight target, call Andrew TTS, and stop on Pause/Tuck
  const ctx3 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx3.addInitScript(() => {
    try {
      localStorage.setItem("pdx_compass_welcomed_v1", "1"); localStorage.setItem("pdx_compass_intro_seen_v1", "1");
      sessionStorage.setItem("pdx_coach_visit", "1");
      sessionStorage.setItem("pdx_compass_mini_tour_v1", JSON.stringify({ path: "/sunlight", hasRichSpeech: false, at: Date.now() }));
      sessionStorage.setItem("pdx_compass_speak_next", JSON.stringify({ text: "You're here: Sunlight Governance.", isGeneric: true, at: Date.now() }));
    } catch {}
  });
  const p3 = await ctx3.newPage();
  const ttsCalls = [];
  await p3.route("**/api/compass-tts**", (r) => {
    ttsCalls.push(r.request().url());
    return r.fulfill({ status: 200, contentType: "audio/mpeg", body: fs.readFileSync(path.join(ROOT, "assets/compass-audio/handoff.mp3")) });
  });
  await p3.goto(base + "/sunlight", { waitUntil: "domcontentloaded" });
  await p3.waitForTimeout(1400);
  const miniTourState = await p3.evaluate(() => {
    const spot = document.querySelector(".pdx-co-minitour-spot");
    return { spottedId: spot ? spot.id : null, glimpse: document.querySelector("#pdx-compass-glimpse")?.textContent || "" };
  });
  check("Arrival mini page-tour on /sunlight highlights ledger target and speaks via Andrew TTS", !!miniTourState.spottedId && /Sunlight Governance/i.test(miniTourState.glimpse) && ttsCalls.length >= 1, JSON.stringify({ miniTourState, ttsCalls }));

  // Tapping Pause stops the mini-tour highlight immediately
  await p3.click('#pdx-compass-dockctl [data-dock="pause"]');
  await p3.waitForTimeout(150);
  const afterPause = await p3.evaluate(() => ({ spotCount: document.querySelectorAll(".pdx-co-minitour-spot").length }));
  check("Tapping Pause stops/skips the arrival mini page-tour immediately", afterPause.spotCount === 0, JSON.stringify(afterPause));
  await ctx3.close();
  // 4. Mic-button fixes from Colt's phone test: honest initial OFF state + tapping mic while speaking submits
  const fakeSR = () => {
    window.__recogs = [];
    class FakeSR {
      constructor() { window.__recogs.push(this); }
      start() { window.__starts = (window.__starts || 0) + 1; }
      stop() { if (this.onend) this.onend(); }
      abort() { if (this.onend) this.onend(); }
    }
    window.SpeechRecognition = FakeSR;
    window.webkitSpeechRecognition = FakeSR;
  };
  const micSnap = (p) => p.evaluate(() => {
    const A = window.PDXCompassOverlay;
    const dock = document.getElementById("pdx-compass-dockctl");
    const m = (dock && !dock.hidden && dock.querySelector('[data-dock="mic"]')) || document.querySelector('#pdx-eye [data-co-bar="mic"]');
    return { cls: m ? m.className : "", label: m ? m.getAttribute("aria-label") : "", muted: A.micMuted(), loop: A.voiceLoopActive(), starts: window.__starts || 0, btnLocked: A.micButtonLocked(), introLocked: A.firstIntroLocked(), glimpse: document.getElementById("pdx-compass-glimpse")?.textContent || "", log: document.querySelector(".pdx-co-log")?.textContent || "" };
  });

  // 4a. First visit: mic starts OFF and the first tap after unlock starts listening, even during the handoff
  const ctx4 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx4.addInitScript(fakeSR);
  const p4 = await ctx4.newPage();
  await p4.route("**/api/compass-tts**", (r) => r.fulfill({ status: 200, contentType: "audio/mpeg", body: fs.readFileSync(path.join(ROOT, "assets/compass-audio/handoff.mp3")) }));
  await p4.route("**/api/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ reply: "Testing reply." }) }));
  await p4.goto(base + "/", { waitUntil: "domcontentloaded" });
  await p4.waitForTimeout(2500);
  const fresh0 = await micSnap(p4);
  check("First load: mic button starts OFF/muted (no fake-active mic before the user taps)", fresh0.muted === true && /is-off/.test(fresh0.cls) && fresh0.starts === 0, JSON.stringify(fresh0));
  const startBtn = await p4.$('[data-hero="start"]');
  if (startBtn) await startBtn.click().catch(() => {});
  let unlocked4 = null;
  for (let i = 0; i < 40; i++) {
    await p4.waitForTimeout(500);
    unlocked4 = await micSnap(p4);
    if (!unlocked4.btnLocked) break;
  }
  check("First welcome: after the intro clip, mic unlocks but still reads OFF and is not listening", unlocked4 && !unlocked4.btnLocked && unlocked4.muted === true && /is-off/.test(unlocked4.cls) && !unlocked4.loop && unlocked4.starts === 0, JSON.stringify(unlocked4));
  const micSel4 = await p4.evaluate(() => { const d = document.getElementById("pdx-compass-dockctl"); return d && !d.hidden ? '#pdx-compass-dockctl [data-dock="mic"]' : '#pdx-eye [data-co-bar="mic"]'; });
  await p4.click(micSel4, { force: true });
  await p4.waitForTimeout(400);
  const tap1 = await micSnap(p4);
  check("First mic tap unmutes and immediately starts listening (never turns the mic red/muted)", tap1.muted === false && tap1.loop === true && tap1.starts >= 1 && !/is-off/.test(tap1.cls), JSON.stringify(tap1));
  await ctx4.close();

  // 4b. Returning visit: mic starts OFF; tap starts listening; tap while speech buffered submits instead of discarding/muting; idle tap mutes
  const ctx5 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx5.addInitScript(() => {
    try { localStorage.setItem("pdx_compass_intro_seen_v1", "1"); sessionStorage.setItem("pdx_coach_visit", "1"); localStorage.removeItem("pdx_compass_mic_muted_v1"); } catch {}
  });
  await ctx5.addInitScript(fakeSR);
  const p5 = await ctx5.newPage();
  const sentTurns = [];
  await p5.route("**/api/compass-tts**", (r) => r.fulfill({ status: 200, contentType: "audio/mpeg", body: fs.readFileSync(path.join(ROOT, "assets/compass-audio/handoff.mp3")) }));
  await p5.route("**/api/**", (r) => { sentTurns.push(r.request().postData() || ""); return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ reply: "Testing reply." }) }); });
  await p5.goto(base + "/me", { waitUntil: "domcontentloaded" });
  await p5.waitForSelector("#pdx-compass-dockctl", { timeout: 10000 });
  await p5.waitForTimeout(500);
  const ret0 = await micSnap(p5);
  check("Returning visit: mic button starts OFF/muted before any tap (stored unmuted flag does not fake an active mic)", ret0.muted === true && /is-off/.test(ret0.cls) && !ret0.loop && /Unmute mic/.test(ret0.label), JSON.stringify(ret0));
  await p5.click('#pdx-compass-dockctl [data-dock="mic"]');
  await p5.waitForTimeout(300);
  const ret1 = await micSnap(p5);
  check("Returning visit: first mic tap unmutes and starts listening", ret1.muted === false && ret1.loop === true && ret1.starts >= 1 && !/is-off/.test(ret1.cls), JSON.stringify(ret1));
  await p5.evaluate(() => {
    const r = window.__recogs[window.__recogs.length - 1];
    r.onresult({ resultIndex: 0, results: [{ isFinal: false, 0: { transcript: "so if I asked you something" } }] });
  });
  await p5.waitForTimeout(200);
  await p5.click('#pdx-compass-dockctl [data-dock="mic"]');
  await p5.waitForTimeout(600);
  const ret2 = await micSnap(p5);
  const submitted = sentTurns.some((b) => /so if I asked you something/.test(b));
  check("Tapping the mic while speech is buffered submits that transcript to Compass instead of discarding it", submitted && /so if I asked you something/.test(ret2.log), JSON.stringify({ submitted, ret2 }));
  check("Tapping the mic while speech is buffered does NOT mute the mic or stop the voice loop", ret2.muted === false && ret2.loop === true && !/is-off/.test(ret2.cls), JSON.stringify(ret2));
  await p5.waitForTimeout(3500);
  const idleBefore = await micSnap(p5);
  await p5.click('#pdx-compass-dockctl [data-dock="mic"]');
  await p5.waitForTimeout(300);
  const idleAfter = await micSnap(p5);
  check("Tapping the mic while idle (listening, no pending speech) mutes it and shows OFF", idleBefore.loop === true && idleAfter.muted === true && !idleAfter.loop && /is-off/.test(idleAfter.cls), JSON.stringify({ idleBefore, idleAfter }));
  await ctx5.close();

} finally {
  await browser.close();
  srv.close();
}

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
