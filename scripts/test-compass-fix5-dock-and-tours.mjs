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

try {
  // 1. Mobile 360px PersonalDex (/me): dock clamping + 4 buttons + tuck/restore
  const ctx1 = await browser.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
  await ctx1.addInitScript(() => {
    try { localStorage.setItem("pdx_compass_welcomed_v1", "1"); sessionStorage.setItem("pdx_coach_visit", "1"); } catch {}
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
  check("360px /me PersonalDex: 3 clean dock buttons present (mic, pause, tuck; no redundant voice mute)", JSON.stringify(dockGeom.btns) === JSON.stringify(["mic", "pause", "tuck"]), JSON.stringify(dockGeom.btns));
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
    try { localStorage.setItem("pdx_compass_welcomed_v1", "1"); sessionStorage.setItem("pdx_coach_visit", "1"); } catch {}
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
    await new Promise((r) => setTimeout(r, 1500));
    const logText = document.querySelector(".pdx-co-log")?.textContent || "";
    return { earlyLog, midLog, logText, micMuted: api.micMuted() };
  });
  check("Mid-sentence onend waits for 1.3s silence debounce, combines full sentence, and keeps mic unmuted", !/Where do I go/i.test(interimSubmitted.earlyLog) && !/Where do I go to set my stances/i.test(interimSubmitted.midLog) && /Where do I go to set my stances/i.test(interimSubmitted.logText) && !interimSubmitted.micMuted, JSON.stringify(interimSubmitted));
  await ctx2.close();

  // 3. Fix 4: Arrival mini page-tours on /sunlight & /find highlight target, call Andrew TTS, and stop on Pause/Tuck
  const ctx3 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx3.addInitScript(() => {
    try {
      localStorage.setItem("pdx_compass_welcomed_v1", "1");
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

  // 5. Compass Fix #7: popup removal, standalone top strip on /find /ballot /reps, karaoke per surface, dock Pause leaves mic alone
  const init7 = () => {
    try { localStorage.setItem("pdx_compass_welcomed_v1", "1"); localStorage.setItem("pdx_compass_intro_seen_v1", "1"); sessionStorage.setItem("pdx_coach_visit", "1"); } catch {}
    window.__audios = [];
    const OA = window.Audio;
    window.Audio = function (...a) { const x = new OA(...a); window.__audios.push(x); return x; };
    window.Audio.prototype = OA.prototype;
    window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { window.__starts = (window.__starts || 0) + 1; } stop() { if (this.onend) this.onend(); } abort() { if (this.onend) this.onend(); } };
  };
  const route7 = async (p) => {
    await p.route("**/api/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
    await p.route("**/api/compass-tts**", (r) => r.fulfill({ status: 200, contentType: "audio/mpeg", body: fs.readFileSync(path.join(ROOT, "assets/compass-audio/tour-people.mp3")) }));
  };

  // 5a. Redundant black "Compass is still with you" popup is gone on arrival with an active guided flow
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript(init7);
    await ctx.addInitScript(() => { try { sessionStorage.setItem("pdx_compass_guided_flow_v1", JSON.stringify({ active: true, step: "reps", at: Date.now() })); } catch {} });
    const p = await ctx.newPage();
    await route7(p);
    await p.goto(base + "/me", { waitUntil: "domcontentloaded" });
    await p.waitForTimeout(2500);
    const pop = await p.evaluate(() => { const g = document.getElementById("pdx-compass-guide-prompt"); return { visible: !!(g && !g.hidden), stillWithYou: /still with you/i.test(document.body.innerText), guided: !!sessionStorage.getItem("pdx_compass_guided_flow_v1") }; });
    check("Fix #7: redundant black 'Compass is still with you' popup no longer appears on guided arrival", !pop.visible && !pop.stillWithYou, JSON.stringify(pop));
    await ctx.close();
  }

  // 5b. Slim standalone top caption strip on pages without the homepage Eye bar
  for (const pg of ["/find", "/ballot", "/reps"]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript(init7);
    const p = await ctx.newPage();
    await route7(p);
    await p.goto(base + pg, { waitUntil: "domcontentloaded" });
    await p.waitForTimeout(2200);
    const s = await p.evaluate(() => {
      const w = document.getElementById("pdx-compass-standalone-strip");
      const t = document.getElementById("pdx-compass-topstrip");
      const r = t ? t.getBoundingClientRect() : null;
      return { standalone: !!w, wrapHidden: w ? w.hidden : null, strip: !!t, text: !!document.getElementById("pdx-compass-topstrip-text"), visible: !!(t && !t.hidden && r.height > 0 && r.width > 0), inView: !!(r && r.top >= 0 && r.top < 200), count: document.querySelectorAll("#pdx-compass-topstrip").length };
    });
    check("Fix #7: slim Compass top caption strip is injected and visible on " + pg, s.standalone && !s.wrapHidden && s.strip && s.text && s.visible && s.inView && s.count === 1, JSON.stringify(s));
    await ctx.close();
  }

  // 5c. Karaoke paints the top strip's own word spans by index, with normal and missing/infinite audio duration
  const kSnap = (p) => p.evaluate(() => {
    const t = document.getElementById("pdx-compass-topstrip-text");
    const sp = t ? Array.from(t.querySelectorAll(".pdx-co-kw")) : [];
    const kb = document.getElementById("pdx-compass-karaoke");
    return { live: !!t && t.getAttribute("data-karaoke") === "live", kw: sp.length, said: sp.filter((s) => s.classList.contains("is-said")).length, now: sp.findIndex((s) => s.classList.contains("is-now")), bSaid: kb ? kb.querySelectorAll(".pdx-co-kw.is-said").length : -1, bNow: kb ? Array.from(kb.querySelectorAll(".pdx-co-kw")).findIndex((s) => s.classList.contains("is-now")) : -1 };
  });
  for (const inf of [false, true]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript(init7);
    if (inf) await ctx.addInitScript(() => { Object.defineProperty(HTMLMediaElement.prototype, "duration", { configurable: true, get() { return Infinity; } }); });
    const p = await ctx.newPage();
    await route7(p);
    await p.goto(base + "/find", { waitUntil: "domcontentloaded" });
    await p.waitForTimeout(2000);
    await p.evaluate(() => window.PDXCompassOverlay.speak("Andrew is explaining how the top caption strip highlights each word while he talks, one word at a time."));
    const samples = [];
    for (let i = 0; i < 7; i++) { await p.waitForTimeout(650); samples.push(await kSnap(p)); }
    const live = samples.filter((s) => s.live && s.kw > 0);
    const advanced = live.some((s) => s.said >= 2 && s.now >= 2);
    const moved = live.length >= 2 && live[live.length - 1].now > live[0].now;
    const aligned = live.every((s) => s.bSaid === s.said && (s.bNow === s.now || s.bNow === -1));
    check("Fix #7: top caption strip highlights Andrew's words one by one on /find" + (inf ? " even when audio duration is Infinity/missing" : ""), advanced && moved && aligned, JSON.stringify(samples));
    await ctx.close();
  }

  // 5d. Dock Pause only pauses/resumes Andrew playback and never mutes the mic
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript(init7);
    const p = await ctx.newPage();
    await route7(p);
    await p.goto(base + "/find", { waitUntil: "domcontentloaded" });
    await p.waitForSelector("#pdx-compass-dockctl", { timeout: 10000 });
    await p.waitForTimeout(800);
    const snap = () => p.evaluate(() => {
      const A = window.PDXCompassOverlay;
      const playing = (window.__audios || []).filter((a) => a.src && a.src.startsWith("blob:") && !a.ended);
      const a = playing[playing.length - 1];
      return { muted: A.micMuted(), loop: A.voiceLoopActive(), paused: A.isCompassPaused(), audioPaused: a ? a.paused : null, t: a ? +a.currentTime.toFixed(2) : null };
    });
    await p.click('#pdx-compass-dockctl [data-dock="mic"]');
    await p.waitForTimeout(400);
    const on = await snap();
    await p.evaluate(() => window.PDXCompassOverlay.speak("Andrew is speaking a long sentence here so that we have plenty of time to pause him midway through the playback and then resume."));
    await p.waitForTimeout(1500);
    const speaking = await snap();
    await p.click('#pdx-compass-dockctl [data-dock="pause"]');
    await p.waitForTimeout(500);
    const paused = await snap();
    await p.waitForTimeout(700);
    const pausedLater = await snap();
    const disc1 = await p.evaluate(() => { const b = document.querySelector('#pdx-compass-dockctl [data-dock="pause"]'); return { label: b.getAttribute("aria-label"), svg: b.innerHTML, text: b.textContent.trim(), disconnected: window.PDXCompassOverlay.isCompassDisconnected() }; });
    check("Fix #7 modal: dock Disconnect (link icon) stops Compass speaking and listening, and leaves the mic setting unmuted", on.muted === false && on.loop === true && speaking.audioPaused === false && paused.audioPaused === true && pausedLater.t === paused.t && paused.muted === false && paused.loop === false && disc1.disconnected === true && disc1.label === "Connect Compass" && /svg/.test(disc1.svg) && disc1.text === "", JSON.stringify({ on, speaking, paused, pausedLater, disc1 }));
    await p.click('#pdx-compass-dockctl [data-dock="pause"]');
    await p.waitForTimeout(600);
    const resumed = await snap();
    const conn1 = await p.evaluate(() => { const b = document.querySelector('#pdx-compass-dockctl [data-dock="pause"]'); return { label: b.getAttribute("aria-label"), disconnected: window.PDXCompassOverlay.isCompassDisconnected() }; });
    check("Fix #7 modal: tapping dock Connect again reconnects Compass and resumes listening because the mic is unmuted", resumed.muted === false && resumed.loop === true && conn1.disconnected === false && conn1.label === "Disconnect Compass", JSON.stringify({ resumed, conn1 }));
    await p.waitForTimeout(12000);
    await p.click('#pdx-compass-dockctl [data-dock="pause"]');
    await p.waitForTimeout(400);
    const idle = await snap();
    check("Fix #7 modal: dock Disconnect while idle/listening stops the voice loop but never changes the mic mute setting", idle.muted === false && idle.loop === false, JSON.stringify(idle));
    await ctx.close();
  }

  // 6. Fix #7 phone-test patch: no dead taps, /p/* caption strip + no Andrew mid-sentence cut-off, clear button labels
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript(init7);
    const p = await ctx.newPage();
    await route7(p);
    await p.goto(base + "/", { waitUntil: "domcontentloaded" });
    await p.waitForTimeout(2200);
    const labels = await p.evaluate(() => {
      const ask = document.querySelector('#pdx-eye .pdx-co-bar-ask');
      const talk = document.querySelector('#pdx-eye [data-co-bar="talk"]');
      const mic = document.querySelector('#pdx-eye [data-co-bar="mic"]');
      const voice = document.querySelector('#pdx-eye [data-co-bar="voice"]');
      return { askText: ask ? ask.textContent.trim() : null, hasTalk: !!talk, hasMic: !!mic, hasVoice: !!voice };
    });
    check("Fix #7 patch: homepage top bar says 'Full screen' (not 'Ask') and removes duplicate Talk mic button",
      labels.askText === "Full screen" && !labels.hasTalk && labels.hasMic && labels.hasVoice, JSON.stringify(labels));

    // Dead-tap check: even when a reply glimpse is visible, pointer-events stays none and underlying carousel/page taps land
    await p.evaluate(() => {
      window.PDXCompassOverlay.speak("Checking that underlying page controls stay tappable while Compass is minimized.");
    });
    await p.waitForTimeout(400);
    const tapCheck = await p.evaluate(() => {
      const g = document.getElementById("pdx-compass-glimpse");
      const gPe = g ? getComputedStyle(g).pointerEvents : "none";
      const hero = document.getElementById("pdx-compass-hero");
      const heroPe = hero ? getComputedStyle(hero).pointerEvents : "none";
      const card = document.querySelector(".pdx-hs-card, .pdx-hs-stage, main a, main button");
      let inside = false, hitTag = null;
      if (card) {
        card.scrollIntoView({ block: "center" });
        const r = card.getBoundingClientRect();
        const tx = r.left + r.width / 2;
        const ty = Math.max(180, Math.min(r.top + Math.min(60, r.height / 2), window.innerHeight - 160));
        const el = document.elementFromPoint(tx, ty);
        inside = !!(el && (card === el || card.contains(el)) && !el.closest("#pdx-compass-overlay, #pdx-compass-glimpse, #pdx-compass-hero"));
        hitTag = el ? (el.tagName + "#" + el.id) : null;
      }
      return { gPe, heroPe, inside, hitTag };
    });
    check("Fix #7 patch: minimized Compass overlays never intercept taps on underlying page cards",
      tapCheck.gPe === "none" && tapCheck.heroPe === "none" && tapCheck.inside, JSON.stringify(tapCheck));
    await ctx.close();
  }

  // 6b. Politician profile (/p/jon-ossoff): standalone top caption strip renders live karaoke & Andrew is not cut off by SpeechRecognition or minimize
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript(init7);
    const p = await ctx.newPage();
    await route7(p);
    await p.goto(base + "/p/jon-ossoff", { waitUntil: "domcontentloaded" });
    await p.waitForTimeout(2200);
    const strip = await p.evaluate(() => {
      const w = document.getElementById("pdx-compass-standalone-strip");
      const t = document.getElementById("pdx-compass-topstrip");
      const fsBtn = t ? Array.from(t.querySelectorAll('[data-co-bar="ask"]')).find((b) => /Full screen/i.test(b.textContent || "")) : null;
      const r = t ? t.getBoundingClientRect() : null;
      return { standalone: !!w, visible: !!(t && !t.hidden && r && r.height > 0), hasFullScreen: !!fsBtn };
    });
    check("Fix #7 patch: politician profile (/p/jon-ossoff) hides standalone top caption strip on mobile (<=768px) while keeping DOM & 'Full screen' button for desktop",
      strip.standalone && !strip.visible && strip.hasFullScreen, JSON.stringify(strip));

    await p.evaluate(() => {
      window.__starts = 0;
      window.PDXCompassOverlay.speak("I believe you mean the Epstein Files Transparency Act, HR 4405, and here is what the public record shows.");
    });
    await p.waitForTimeout(1400);
    const speaking = await p.evaluate(() => {
      const t = document.getElementById("pdx-compass-topstrip-text");
      const playing = (window.__audios || []).filter((a) => a.src && a.src.startsWith("blob:") && !a.ended);
      const a = playing[playing.length - 1];
      return {
        live: !!(t && t.getAttribute("data-karaoke") === "live"),
        kw: t ? t.querySelectorAll(".pdx-co-kw").length : 0,
        audioPlaying: !!(a && !a.paused && !a.ended),
        recogStartsWhileSpeaking: window.__starts || 0
      };
    });
    check("Fix #7 patch: live reply on /p/jon-ossoff renders karaoke caption strip and keeps Andrew playing without mic self-interruption",
      speaking.live && speaking.kw >= 10 && speaking.audioPlaying && speaking.recogStartsWhileSpeaking === 0, JSON.stringify(speaking));
    await ctx.close();
  }
  // 7. Fix #7 modal refinements: mobile fit, Write only, Connect/Disconnect + Mic Mute on both surfaces, removed clutter, minimized dock persists
  for (const W of [360, 390, 412]) {
    const ctx = await browser.newContext({ viewport: { width: W, height: 860 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript(init7);
    const p = await ctx.newPage();
    await route7(p);
    await p.goto(base + "/p/jon-ossoff", { waitUntil: "domcontentloaded" });
    await p.waitForTimeout(2200);
    await p.click('[data-co-bar="ask"]', { force: true });
    await p.waitForTimeout(1200);
    const m = await p.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const chat = document.querySelector("#pdx-compass-overlay .pdx-co-chat");
      const cr = chat.getBoundingClientRect();
      const clipped = [];
      chat.querySelectorAll("button, a, textarea").forEach((b) => {
        const r = b.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const label = b.getAttribute("data-co") || b.textContent.trim().slice(0, 18);
        if (r.right > vw + 0.5 || r.left < -0.5 || r.right > cr.right + 0.5) clipped.push(label + " L" + Math.round(r.left) + " R" + Math.round(r.right));
      });
      const txt = (sel) => { const e = chat.querySelector(sel); return e ? e.textContent.trim() : null; };
      const conn = chat.querySelector('[data-co="pause"]');
      return {
        vw, chatRight: Math.round(cr.right), chatLeft: Math.round(cr.left), clipped,
        scrollW: document.documentElement.scrollWidth,
        writeOnly: txt('[data-co="voice-mute"]'),
        muteVoiceAnywhere: /mute voice/i.test(chat.textContent),
        sunlightChips: chat.querySelectorAll(".pdx-co-sunlight, .pdx-co-sunlight-chip, .pdx-co-sunlight-ask").length,
        sitBack: Array.from(chat.querySelectorAll("button")).some((b) => /sit back/i.test(b.textContent)),
        stopCompass: !!chat.querySelector('[data-co="stop-compass"]'),
        minimize: !!chat.querySelector('[data-co="dock-side"]'),
        micLabel: txt(".pdx-co-chat-mic .pdx-co-mic-label"),
        talkLabel: Array.from(chat.querySelectorAll("button")).some((b) => b.textContent.trim() === "Talk"),
        connLabel: conn ? (conn.querySelector(".pdx-co-conn-label") || {}).textContent : null,
        connSvg: conn ? conn.querySelectorAll("svg").length : 0,
        connAria: conn ? conn.getAttribute("aria-label") : null
      };
    });
    check(`Fix #7 modal: ${W}px opened Compass modal fits the phone with no right-edge clipping or horizontal scroll`,
      m.chatLeft >= 0 && m.chatRight <= m.vw && m.clipped.length === 0 && m.scrollW <= m.vw, JSON.stringify(m));
    if (W === 390) {
      check("Fix #7 modal: 'Mute voice' replaced by 'Write only' toggle at the top of the modal",
        /^\W*Write only$/.test(m.writeOnly || "") && !m.muteVoiceAnywhere, JSON.stringify(m));
      check("Fix #7 modal: Sunlight chips, 'Sit back / Quiet', 'Stop Compass' and 'Talk' are gone; Minimize stays",
        m.sunlightChips === 0 && !m.sitBack && !m.stopCompass && m.minimize && !m.talkLabel, JSON.stringify(m));
      check("Fix #7 modal: opened modal shows Connect / Disconnect (icon + label) and Mic Mute / Unmute",
        m.connLabel === "Disconnect" && m.connSvg === 1 && m.connAria === "Disconnect Compass" && /mic$/i.test(m.micLabel || ""), JSON.stringify(m));

      // Write only stops speaking but replies are still written
      await p.click('#pdx-compass-overlay [data-co="voice-mute"]', { force: true });
      await p.waitForTimeout(200);
      const wo = await p.evaluate(() => ({ label: document.querySelector('#pdx-compass-overlay [data-co="voice-mute"]').textContent.trim(), pressed: document.querySelector('#pdx-compass-overlay [data-co="voice-mute"]').getAttribute("aria-pressed") }));
      await p.evaluate(() => window.PDXCompassOverlay.speak("Write only keeps this reply written on screen without speaking it aloud."));
      await p.waitForTimeout(1500);
      const woAudio = await p.evaluate(() => (window.__audios || []).filter((a) => a.src && a.src.startsWith("blob:") && !a.paused && !a.ended).length);
      check("Fix #7 modal: 'Write only: On' stops Compass speaking", /Write only: On/.test(wo.label) && wo.pressed === "true" && woAudio === 0, JSON.stringify({ wo, woAudio }));
      await p.click('#pdx-compass-overlay [data-co="voice-mute"]', { force: true });

      // Modal mic mute does not disrupt Compass speaking; modal disconnect stops it
      await p.click('#pdx-compass-dockctl [data-dock="mic"]').catch(() => {});
      await p.evaluate(() => window.PDXCompassOverlay.speak("Andrew keeps speaking this longer reply while the visitor mutes the microphone from the opened Compass modal."));
      await p.waitForTimeout(1400);
      const before = await p.evaluate(() => ({ muted: window.PDXCompassOverlay.micMuted(), playing: (window.__audios || []).some((a) => a.src && a.src.startsWith("blob:") && !a.paused && !a.ended) }));
      await p.evaluate(() => document.querySelector('#pdx-compass-overlay .pdx-co-chat-mic').click());
      await p.waitForTimeout(500);
      const afterMic = await p.evaluate(() => ({ muted: window.PDXCompassOverlay.micMuted(), playing: (window.__audios || []).some((a) => a.src && a.src.startsWith("blob:") && !a.paused && !a.ended), disconnected: window.PDXCompassOverlay.isCompassDisconnected(), label: document.querySelector('#pdx-compass-overlay .pdx-co-mic-label').textContent }));
      check("Fix #7 modal: modal Mic Mute mutes the mic without interrupting Andrew or disconnecting Compass",
        before.playing && afterMic.muted !== before.muted && afterMic.playing && !afterMic.disconnected, JSON.stringify({ before, afterMic }));
      await p.evaluate(() => document.querySelector('#pdx-compass-overlay [data-co="pause"]').click());
      await p.waitForTimeout(400);
      const afterDisc = await p.evaluate(() => { const b = document.querySelector('#pdx-compass-overlay [data-co="pause"]'); return { disconnected: window.PDXCompassOverlay.isCompassDisconnected(), playing: (window.__audios || []).some((a) => a.src && a.src.startsWith("blob:") && !a.paused && !a.ended), label: b.querySelector(".pdx-co-conn-label").textContent, aria: b.getAttribute("aria-label"), muted: window.PDXCompassOverlay.micMuted(), dockAria: document.querySelector('#pdx-compass-dockctl [data-dock="pause"]').getAttribute("aria-label") }; });
      check("Fix #7 modal: modal Disconnect stops Compass, shows 'Connect', syncs the dock icon label, and leaves the mic setting alone",
        afterDisc.disconnected && !afterDisc.playing && afterDisc.label === "Connect" && afterDisc.aria === "Connect Compass" && afterDisc.dockAria === "Connect Compass" && afterDisc.muted === afterMic.muted, JSON.stringify({ afterMic, afterDisc }));
      await p.screenshot({ path: "/tmp/compass-modal-390.png" });
    }
    await ctx.close();
  }

  // 7b. Minimized dock persists across navigation to a politician profile
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript(init7);
    const p = await ctx.newPage();
    await route7(p);
    await p.goto(base + "/", { waitUntil: "domcontentloaded" });
    await p.waitForTimeout(2200);
    await p.click('[data-co-bar="ask"]', { force: true });
    await p.waitForTimeout(1000);
    await p.click('#pdx-compass-overlay [data-co="dock-side"]', { force: true });
    await p.waitForTimeout(900);
    const dockState = () => p.evaluate(() => {
      const d = document.getElementById("pdx-compass-dockctl");
      const chat = document.querySelector("#pdx-compass-overlay .pdx-co-chat");
      const r = d ? d.getBoundingClientRect() : null;
      return { path: location.pathname, dockVisible: !!(d && !d.hidden && r.width > 0 && getComputedStyle(d).display !== "none"), btns: d ? Array.from(d.querySelectorAll("button")).map((b) => b.getAttribute("data-dock")) : [], chatOpen: !!(chat && !chat.hidden) };
    });
    const homeMin = await dockState();
    await p.goto(base + "/p/jon-ossoff", { waitUntil: "domcontentloaded" });
    await p.waitForTimeout(3200);
    const profMin = await dockState();
    check("Fix #7 modal: minimized Compass shows the 3-button dock (mic, connect/disconnect, tuck) on the homepage after Minimize",
      homeMin.dockVisible && !homeMin.chatOpen && JSON.stringify(homeMin.btns) === JSON.stringify(["mic", "pause", "tuck"]), JSON.stringify(homeMin));
    check("Fix #7 modal: minimized dock persists after navigating to a politician profile (chat stays minimized)",
      profMin.dockVisible && !profMin.chatOpen && JSON.stringify(profMin.btns) === JSON.stringify(["mic", "pause", "tuck"]), JSON.stringify(profMin));
    await ctx.close();
  }

  // 8. Welcome card ("COMPASS · BOUND BY TRUTH") fits mobile widths and carries the faint Compass emblem watermark
  for (const [W, pg] of [[360, "/p/jon-ossoff"], [390, "/p/jon-ossoff"], [412, "/p/jon-ossoff"]]) {
    const ctx = await browser.newContext({ viewport: { width: W, height: 860 }, isMobile: true, hasTouch: true });
    const p = await ctx.newPage();
    await route7(p);
    await p.goto(base + pg, { waitUntil: "domcontentloaded" });
    await p.waitForTimeout(3200);
    const w = await p.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const c = document.querySelector("#pdx-compass-overlay .pdx-co-welcome");
      if (!c || c.hidden) return { vw, missing: true };
      const r = c.getBoundingClientRect();
      const clipped = [];
      c.querySelectorAll("button, a").forEach((b) => { const q = b.getBoundingClientRect(); if (q.width && (q.right > vw + 0.5 || q.right > r.right + 0.5 || q.left < -0.5)) clipped.push(b.textContent.trim().slice(0, 14)); });
      const wm = c.querySelector(":scope > .pdx-co-welcome-watermark");
      const wcs = wm ? getComputedStyle(wm) : null;
      return { vw, left: Math.round(r.left), right: Math.round(r.right), clipped, scrollW: document.documentElement.scrollWidth, wm: !!wm, wmImg: !!(wm && wm.querySelector("img")), wmOpacity: wcs ? +wcs.opacity : null, wmPE: wcs ? wcs.pointerEvents : null, box: getComputedStyle(c).boxSizing };
    });
    check(`Fix #7 modal: ${W}px Compass welcome card on ${pg.startsWith("/b/") ? "bill page" : "profile"} fits with no right-edge clipping`,
      !w.missing && w.left >= 0 && w.right <= w.vw - 8 && w.clipped.length === 0 && w.scrollW <= w.vw && w.box === "border-box", JSON.stringify(w));
    check(`Fix #7 modal: ${W}px welcome card has the faint translucent Compass emblem watermark behind crisp text`,
      w.wm && w.wmImg && w.wmOpacity > 0 && w.wmOpacity <= 0.16 && w.wmPE === "none", JSON.stringify(w));
    await ctx.close();
  }

} finally {
  await browser.close();
  srv.close();
}

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
