#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// test-issue-file-bill-filter.mjs — Issue File "Bills on this topic" filters.
//
// Regression: on /i/rural_ag the law pill read "All 19"; tapping "Opposed 0"
// applied a stance filter that matched no bill, hid every bill, and rewrote
// the law pills to "All 0 · Enacted (In Law) 0 · Not Enacted 0" under
// "No bills match these filters." A pill that would show no bills must not
// become the active filter, so "All N" never drops to "All 0" while bills
// are on file. Filters that do match bills still work and combine.
//
// Real headless Chrome over CDP, repo served locally. Skips (exit 0) without
// Chrome.
//
//   node scripts/test-issue-file-bill-filter.mjs
// ═══════════════════════════════════════════════════════════════════════════
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import net from "node:net";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHROME = process.env.CHROME || ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => fs.existsSync(p));
if (!CHROME || typeof WebSocket === "undefined") { console.log("skipped: no Chrome (or no global WebSocket) on this machine"); process.exit(0); }

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); console.log((c ? "  ok   " : "  FAIL ") + m); };

// ── Source checks (also run where Chrome is missing is not needed; cheap) ──
const D1 = fs.readFileSync(path.join(ROOT, "door1-workspace.js"), "utf8");
ok(/function emptyFilterPick\(/.test(D1), "door1-workspace.js has the empty-filter guard");
ok(/!emptyFilterPick\(ssec, 'stance', sid\)/.test(D1), "stance pill taps go through the empty-filter guard");
ok(/!emptyFilterPick\(lsec, 'law', lid\)/.test(D1), "law pill taps go through the empty-filter guard");

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".ico": "image/x-icon" };
const server = http.createServer(async (req, res) => {
  const u = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (u.startsWith("/api/") || u.startsWith("/.netlify/")) {
    // Live reads, as the deployed site serves them; a failed read is a 502 the page already handles.
    try {
      const r = await fetch("https://politidex.fyi" + req.url);
      const b = Buffer.from(await r.arrayBuffer());
      res.writeHead(r.status, { "content-type": r.headers.get("content-type") || "application/json" });
      res.end(b);
    } catch { res.writeHead(502); res.end("{}"); }
    return;
  }
  let f = path.join(ROOT, /^\/(i|issue)\//.test(u) ? "/issue.html" : u);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end("nf"); }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream", "cache-control": "no-store" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;

const dbg = await new Promise((r) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
const profile = fs.mkdtempSync("/tmp/pdx-iff-chrome-");
const chrome = spawn(CHROME, ["--headless=new", "--no-sandbox", "--disable-gpu", `--remote-debugging-port=${dbg}`, `--user-data-dir=${profile}`, "--window-size=412,900", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const done = (code) => { try { chrome.kill(); } catch {} server.close(); try { fs.rmSync(profile, { recursive: true, force: true }); } catch {} process.exit(code); };

let tgt;
for (let i = 0; i < 60 && !tgt; i++) { try { tgt = (await (await fetch(`http://127.0.0.1:${dbg}/json`)).json()).find((x) => x.type === "page"); } catch {} if (!tgt) await sleep(250); }
if (!tgt) { console.log("skipped: Chrome did not start"); done(failures.length ? 1 : 0); }
const ws = new WebSocket(tgt.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, (d) => (d.error ? rej(new Error(JSON.stringify(d.error))) : res(d.result))); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300)); return r.result.value; };

const STATE = `(() => {
  const s = document.querySelector('#pdx-issue-file-ledger section.d1-led-meas');
  if (!s) return null;
  const cards = [...s.querySelectorAll('li.d1-led-b')];
  const pill = (sel) => { const b = s.querySelector(sel); return b ? { text: b.textContent.replace(/\\s+/g, ' ').trim(), n: parseInt((b.querySelector('.d1-led-lawtabn') || {}).textContent || '', 10), on: b.classList.contains('is-on'), dis: b.getAttribute('aria-disabled') === 'true' } : null; };
  const none = s.querySelector('[data-d1-lawnone]');
  return {
    n: cards.length, vis: cards.filter((c) => !c.hidden).length,
    law: s.getAttribute('data-d1-lawon') || 'all', st: s.getAttribute('data-d1-stanceon') || 'all',
    all: pill('[data-d1-lawf="all"]:not([data-d1-stancef])'), enacted: pill('[data-d1-lawf="law"]'), not: pill('[data-d1-lawf="not"]'),
    sAll: pill('[data-d1-stancef="all"]'), supported: pill('[data-d1-stancef="supported"]'), opposed: pill('[data-d1-stancef="opposed"]'), neutral: pill('[data-d1-stancef="neutral"]'),
    noneShown: !!(none && !none.hidden)
  };
})()`;
const state = () => ev(STATE);
const tap = (sel) => ev(`(() => { const b = document.querySelector('#pdx-issue-file-ledger section.d1-led-meas ' + ${JSON.stringify(sel)}); if (!b) return false; b.click(); return true; })()`);
const fmt = (s) => s ? `n=${s.n} vis=${s.vis} law=${s.law} st=${s.st} | ${[s.all, s.enacted, s.not, s.sAll, s.supported, s.opposed, s.neutral].map((p) => p ? p.text + (p.on ? "*" : "") : "-").join(" | ")}` : "null";

async function openFile(key) {
  await send("Page.navigate", { url: `${base}/i/${key}` });
  let s = null;
  for (let i = 0; i < 60; i++) {
    await sleep(500);
    s = await state();
    if (s && s.n > 0 && s.sAll && s.sAll.n === s.n && i > 16) break;
  }
  return s;
}

try {
  await send("Page.enable"); await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 412, height: 900, deviceScaleFactor: 2, mobile: true });

  console.log("\n── /i/rural_ag");
  let s = await openFile("rural_ag");
  console.log("  initial " + fmt(s));
  ok(s && s.n > 0, "rural_ag Issue File paints its Bills on this topic list");
  if (s && s.n > 0) {
    const N = s.n;
    ok(s.all && s.all.n === N && s.vis === N, `law pill starts at All ${N} with every bill shown (${fmt(s)})`);
    ok(s.opposed && s.opposed.n === 0, `rural_ag has an empty stance bucket to tap (Opposed ${s.opposed && s.opposed.n})`);
    ok(s.opposed && s.opposed.dis, "the empty Opposed pill is marked aria-disabled");

    await tap('[data-d1-stancef="opposed"]'); await sleep(800);
    s = await state(); console.log("  after Opposed " + fmt(s));
    ok(s.st === "all", `tapping Opposed 0 does not become the active stance filter (stanceon=${s.st})`);
    ok(s.all && s.all.n === N, `law pill still reads All ${N} after tapping Opposed 0 (got ${s.all && s.all.text})`);
    ok(s.vis === N, `all ${N} bills stay visible after tapping Opposed 0 (visible ${s.vis})`);
    ok(!s.noneShown, "\"No bills match these filters.\" is not shown");

    // Later repaints / unify passes must not bring the empty pick back.
    await sleep(5000);
    s = await state(); console.log("  settled " + fmt(s));
    ok(s.all && s.all.n >= N && s.vis === s.n && s.st === "all", `still All N with every bill shown after later repaints (${fmt(s)})`);

    // Real filters still work.
    await tap('[data-d1-stancef="supported"]'); await sleep(700);
    s = await state(); console.log("  Supported " + fmt(s));
    ok(s.st === "supported" && s.vis === s.supported.n && s.vis > 0 && s.vis < s.n, `Supported still filters the list (${fmt(s)})`);
    await tap('[data-d1-lawf="law"]'); await sleep(700);
    s = await state(); console.log("  Supported + Enacted " + fmt(s));
    ok(s.law === "law" && s.st === "supported" && s.vis === s.enacted.n && s.vis > 0, `Enacted still combines with Supported (${fmt(s)})`);
    // A stance pill that is empty within the active law filter is refused too.
    if (s.opposed && s.opposed.n === 0) {
      const before = s;
      await tap('[data-d1-stancef="opposed"]'); await sleep(700);
      s = await state();
      ok(s.st === "supported" && s.vis === before.vis && s.all.n === before.all.n, `Opposed 0 inside Enacted is refused, filter state kept (${fmt(s)})`);
    }
    await tap('[data-d1-stancef="all"]'); await tap('[data-d1-lawf="all"]'); await sleep(700);
    s = await state(); console.log("  back to all " + fmt(s));
    ok(s.vis === s.n && s.all.n === s.n, `All / All stances bring every bill back (${fmt(s)})`);
  }

  console.log("\n── /i/gun_rights");
  s = await openFile("gun_rights");
  console.log("  initial " + fmt(s));
  ok(s && s.n > 0, "gun_rights Issue File paints its Bills on this topic list");
  if (s && s.n > 0) {
    if (s.opposed && s.opposed.n > 0) {
      await tap('[data-d1-stancef="opposed"]'); await sleep(700);
      s = await state(); console.log("  Opposed " + fmt(s));
      ok(s.st === "opposed" && s.vis === s.opposed.n && s.vis > 0, `a non-empty Opposed pill still filters (${fmt(s)})`);
    }
    for (const p of ["supported", "neutral", "opposed"]) {
      const cur = await state();
      const pill = cur[p];
      if (pill && pill.n === 0) {
        await tap(`[data-d1-stancef="${p}"]`); await sleep(600);
        const after = await state();
        ok(after.vis > 0 && after.all.n > 0, `gun_rights: empty ${p} pill does not empty the list (${fmt(after)})`);
      }
    }
    await tap('[data-d1-stancef="all"]'); await sleep(500);
    s = await state();
    ok(s.vis === s.n && s.all.n === s.n, `gun_rights back to All ${s.n} (${fmt(s)})`);
  }
} catch (e) {
  failures.push("exception: " + (e && e.message));
  console.log("  EXCEPTION", e && e.stack);
}

console.log(`\n${passed} passed, ${failures.length} failed`);
for (const f of failures) console.log("  - " + f);
done(failures.length ? 1 : 0);
