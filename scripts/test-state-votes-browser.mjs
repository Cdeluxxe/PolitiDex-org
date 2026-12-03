#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// test-state-votes-browser.mjs — the "State legislature votes" block on a
// state legislator's profile, in a real (headless) Chrome at 470px.
//
// Serves the repo from a throwaway static server; the state-votes view of the
// member read is stubbed with fixture rows (nothing read from production). The
// plain voting record is empty. Saves screenshots to $PDX_SHOTS (default
// /workspace/screenshots-pd25). Skips (exit 0) without Chrome.
//
//   node scripts/test-state-votes-browser.mjs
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

const PID = process.env.PDX_SV_PID || "adesanya_ga";
const SHOTS = process.env.PDX_SHOTS || "/workspace/screenshots-pd25";
const BILLS = [["HB 581", "Property tax relief; homestead exemption"], ["SB 68", "Tort reform; civil practice and procedure"], ["HB 340", "Distraction-Free Education Act; cell phones in schools"],
  ["HB 111", "Income tax rate reduction"], ["SB 1", "Riley Gaines Act; school athletics"], ["HB 92", "Elections; voter list maintenance"], ["HB 58", "Safe Schools Act amendments"],
  ["SB 9", "Crimes involving AI-generated images"], ["HB 90", "Hurricane Helene tax relief"], ["HB 112", "One-time income tax rebate"], ["SB 120", "Water quality permitting"], ["HB 268", "School safety; threat assessment"]];
const MOTIONS = ["Third Reading and Passage", "Agree to Senate Substitute", "Third Reading", "Adopt Conference Report"];
const ALL = BILLS.map(([bill, title], i) => ({
  key: "GA-" + (900 + i), state: "GA", stateName: "Georgia", chamber: "house", chamberLabel: "Georgia House", bill, title, motion: MOTIONS[i % 4],
  date: new Date(Date.UTC(2025, 3, 4 - i, 12)).toISOString().slice(0, 10),
  vote: i % 5 === 3 ? "other" : i % 3 === 1 ? "no" : "yes", voteWord: i % 5 === 3 ? "Excused" : i % 3 === 1 ? "No" : "Yes",
  result: i % 4 === 2 ? "fail" : "pass", resultLabel: i % 4 === 2 ? "Failed" : "Passed", tally: { yes: 100 + i, no: 70 - i, other: 9 },
  sourceUrl: "https://www.legis.ga.gov/legislation/" + (69000 + i), sourceName: "Open States / Georgia Legislature" }));
const svPage = (page, size) => ({ politicianId: PID, kind: "state-legislature-votes", total: ALL.length, hiddenAsCurated: 0, capped: false, page, pageSize: size,
  hasMore: page * size < ALL.length, states: [{ code: "GA", name: "Georgia" }], source: "Open States / Georgia Legislature", items: ALL.slice((page - 1) * size, page * size) });
const svCalls = [];
let svDropped = 0;   // the first state-votes request is cut off on the wire: the page must retry
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".webp": "image/webp" };
const server = http.createServer((req, res) => {
  const full = new URL(req.url, "http://x");
  if (process.env.SV_DEBUG && req.url.startsWith("/api")) console.log("  req", req.url);
  const u = decodeURIComponent(full.pathname);
  const json = (o) => { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify(o)); };
  if (u.startsWith("/api/voting-record/member/") && full.searchParams.get("view") === "state-votes") {
    const page = +full.searchParams.get("page") || 1, size = +full.searchParams.get("pageSize") || 10;
    if (!svDropped++) { req.socket.destroy(); return; }
    svCalls.push(page); return json(svPage(page, size));
  }
  if (u.startsWith("/api/voting-record/member/")) return json({ items: [], total: 0, page: 1, pageSize: 50, summary: { totalRecords: 0 } });
  if (u.startsWith("/api/") || u.startsWith("/.netlify/")) { res.writeHead(404); return res.end("{}"); }
  let f = path.join(ROOT, u.startsWith("/p/") ? "/person.html" : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end("nf"); }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;

const dbg = await new Promise((r) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
const profile = fs.mkdtempSync("/tmp/pdx-sv-chrome-");
const chrome = spawn(CHROME, ["--headless=new", "--no-sandbox", "--disable-gpu", `--remote-debugging-port=${dbg}`, `--user-data-dir=${profile}`, "--window-size=470,900", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const failures = [];
let passed = 0;
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const done = (code) => { try { chrome.kill(); } catch {} server.close(); try { fs.rmSync(profile, { recursive: true, force: true }); } catch {} process.exit(code); };

let tgt;
for (let i = 0; i < 60 && !tgt; i++) { try { tgt = (await (await fetch(`http://127.0.0.1:${dbg}/json`)).json()).find((x) => x.type === "page"); } catch {} if (!tgt) await sleep(250); }
if (!tgt) { console.log("skipped: Chrome did not start"); done(0); }
const ws = new WebSocket(tgt.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (process.env.SV_DEBUG && d.method === 'Runtime.exceptionThrown') console.log('  EXC', JSON.stringify(d.params.exceptionDetails).slice(0, 400)); if (process.env.SV_DEBUG && d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') console.log('  CERR', JSON.stringify(d.params.args).slice(0, 300)); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, (d) => (d.error ? rej(new Error(JSON.stringify(d.error))) : res(d.result))); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300)); return r.result.value; };
const click = (sel) => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return false;e.click();return true})()`);
const type = async (sel, text) => { await ev(`document.querySelector(${JSON.stringify(sel)}).focus()`); await send("Input.insertText", { text }); await sleep(400); };
const q = (expr) => ev(`JSON.stringify(${expr})`).then(JSON.parse);

const shot = async (name, selector) => {
  fs.mkdirSync(SHOTS, { recursive: true });
  let clip;
  if (selector) {
    const r = await q(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.scrollIntoView({block:'start'});const b=e.getBoundingClientRect();return {x:0,y:b.top+window.scrollY,w:window.innerWidth,h:b.height}})()`);
    await sleep(300);
    clip = { x: 0, y: r.y, width: r.w, height: Math.min(r.h + 8, 4000), scale: 1 };
  }
  const { data } = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, ...(clip ? { clip } : {}) });
  const f = path.join(SHOTS, name);
  fs.writeFileSync(f, Buffer.from(data, "base64"));
  console.log("  screenshot: " + f);
};

try {
  await send("Page.enable"); await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 470, height: 900, deviceScaleFactor: 2, mobile: true });
  await send("Page.navigate", { url: `${base}/p/${PID}` });
  for (let i = 0; i < 120; i++) { await sleep(500); if (await ev(`!!document.querySelector('#pdx-state-votes .pdx-sv-row')`)) break; }
  if (process.env.SV_DEBUG) console.log(await q(`({el:!!document.getElementById('pdx-state-votes'),anchor:!!document.getElementById('pdxsec-official-record'),fn:typeof window._renderStateVotes,init:typeof window._pdxInitStateVotes,src:String(window._pdxInitStateVotes).slice(0,120),sh:(document.getElementById('pdx-state-votes')||{}).outerHTML,pend:!!window.__pdxStateVotesPending,office:(window.PDXPerson&&0)||null,modal:!!document.querySelector('.modal-section'),title:document.title})`));
  const s0 = await q(`(()=>{const el=document.getElementById('pdx-state-votes');return el?{vis:el.offsetParent!==null&&el.style.display!=='none',rows:el.querySelectorAll('.pdx-sv-row').length,
    title:(el.querySelector('.modal-section-title')||{}).textContent||'',src:(el.querySelector('.pdx-sv-src')||{}).textContent||'',sub:(el.querySelector('.pdx-sv-sub')||{}).textContent||'',
    yes:el.querySelectorAll('.pdx-sv-chip.is-yes').length,no:el.querySelectorAll('.pdx-sv-chip.is-no').length,
    yesBg:(el.querySelector('.pdx-sv-chip.is-yes')?getComputedStyle(el.querySelector('.pdx-sv-chip.is-yes')).backgroundColor:''),
    noBg:(el.querySelector('.pdx-sv-chip.is-no')?getComputedStyle(el.querySelector('.pdx-sv-chip.is-no')).backgroundColor:''),
    links:[...el.querySelectorAll('a.pdx-sv-link')].map(a=>a.href+'|'+a.target+'|'+a.rel),more:!!el.querySelector('[data-sv-more]'),
    w:el.getBoundingClientRect().width,overflowX:document.documentElement.scrollWidth>window.innerWidth+1,
    rowOverflow:[...el.querySelectorAll('.pdx-sv-row')].some(r=>r.scrollWidth>r.clientWidth+1),
    afterOR:!!(document.getElementById('pdxsec-official-record')&&(document.getElementById('pdxsec-official-record').compareDocumentPosition(el)&4))}:null})()`);
  ok(svDropped >= 2, `the first request was dropped and the page asked again (${svDropped} requests seen)`);
  ok(s0 && s0.vis, "the State legislature votes block reveals itself for a state legislator with votes on file");
  if (s0) {
    ok(s0.rows === 5, `five rows first (${s0.rows})`);
    ok(/State legislature votes/.test(s0.title) && /12 on file/.test(s0.title), `heading names the lane and the count (“${s0.title.trim()}”)`);
    ok(/Open States \/ Georgia Legislature/.test(s0.src) && /not votes in Congress/.test(s0.sub), "source named, and it says these are not Congress votes");
    ok(s0.yes >= 1 && s0.no >= 1 && /74, 222, 128/.test(s0.yesBg) && /248, 113, 113/.test(s0.noBg), `green Yes and red No chips (${s0.yesBg} / ${s0.noBg})`);
    ok(s0.links.length === 5 && s0.links.every((l) => /^https:\/\/www\.legis\.ga\.gov\//.test(l) && /\|_blank\|noopener noreferrer$/.test(l)), "each row links to its official source in a new tab");
    ok(s0.more, "Show more is offered");
    ok(!s0.overflowX && !s0.rowOverflow && s0.w <= 470, `fits 470px with nothing overflowing (block ${Math.round(s0.w)}px)`);
    ok(s0.afterOR, "the block sits after the Official Record");
  }
  // Cold load, nothing touched so far: the block above was filled with no scroll, tap or focus.
  // Now a normal wheel scroll down the page and back to the block.
  for (let k = 0; k < 6; k++) { await send("Input.dispatchMouseEvent", { type: "mouseWheel", x: 200, y: 400, deltaX: 0, deltaY: 400 }); await sleep(120); }
  const sc = await q(`({y:(()=>{let e=document.getElementById('pdx-state-votes');while(e&&e!==document.documentElement){const o=getComputedStyle(e).overflowY;if((o==='auto'||o==='scroll')&&e.scrollHeight>e.clientHeight)return e.scrollTop;e=e.parentElement}return window.scrollY})(), rows:document.querySelectorAll('#pdx-state-votes .pdx-sv-row').length})`);
  ok(sc.y > 0 && sc.rows === 5, `scrolling the page leaves the block as it was (scrolled ${Math.round(sc.y)}px, ${sc.rows} rows)`);
  await shot("state-votes-470-first5.png", "#pdx-state-votes");
  await click("[data-sv-more]"); await sleep(600);
  const n2 = await ev(`document.querySelectorAll('#pdx-state-votes .pdx-sv-row').length`);
  ok(n2 === 10, `Show more adds five (${n2})`);
  await click("[data-sv-more]");
  for (let i = 0; i < 10; i++) { await sleep(300); if (await ev(`document.querySelectorAll('#pdx-state-votes .pdx-sv-row').length`) === 12) break; }
  const s3 = await q(`({rows:document.querySelectorAll('#pdx-state-votes .pdx-sv-row').length, more:!!document.querySelector('#pdx-state-votes [data-sv-more]')})`);
  ok(s3.rows === 12 && !s3.more, `the next page is fetched when the buffer runs out, then Show more goes away (${s3.rows} rows)`);
  ok(svCalls.join(",") === "1,2", `pages answered: ${svCalls.join(",")}`);
  await shot("state-votes-470-all.png", "#pdx-state-votes");
  await send("Page.navigate", { url: `${base}/p/${PID}` });
  for (let i = 0; i < 120; i++) { await sleep(500); if (await ev(`!!document.querySelector('#pdx-state-votes .pdx-sv-row')`)) break; }
  await ev(`document.getElementById('pdx-state-votes').scrollIntoView({block:'center'})`); await sleep(400);
  await shot("state-votes-470-in-profile.png");
} catch (e) {
  failures.push("browser run threw: " + e.message);
}
if (failures.length) {
  console.log(`\n✗ ${failures.length} failed, ${passed} passed\n`);
  for (const f of failures) console.log("  – " + f);
  done(1);
}
console.log(`\n✓ state votes on profiles (browser, 470px): ${passed} checks passed`);
done(0);
