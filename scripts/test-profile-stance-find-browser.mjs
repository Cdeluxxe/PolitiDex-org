#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// test-profile-stance-find-browser.mjs — the grouped stances, the find field
// and the one-line pledge evidence, driven in a real (headless) Chrome at
// 470px on /p/james_talarico.
//
// Serves the repo from a throwaway static server with two stubbed endpoints
// (an empty voting record, and four Evidence Locker items) — nothing is read
// from or written to production. Skips (exit 0) where Chrome is not installed
// (set CHROME=/path/to/chrome to point at one).
//
//   node scripts/test-profile-stance-find-browser.mjs
// ═══════════════════════════════════════════════════════════════════════════
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHROME = process.env.CHROME || ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => fs.existsSync(p));
if (!CHROME || typeof WebSocket === "undefined") { console.log("skipped: no Chrome (or no global WebSocket) on this machine"); process.exit(0); }

const LOCKER = { count: 4, items: { james_talarico: [
  { headline: "Talarico on health costs", issueKey: "healthcare", date: "2026-09-14", source: { url: "https://example.com/health", label: "Texas Tribune" },
    pipeline: { position: "support", confidence: 0.92, excerpt: "We have to lower what Texas families pay for health care and expand coverage for working people." } },
  { headline: "Talarico on vouchers", issueKey: "public_schools", date: "2026-08-21", source: { url: "https://example.com/vouchers", label: "KUT News" },
    pipeline: { position: "oppose", confidence: 0.9, excerpt: "Vouchers drain money from neighborhood public schools." } },
] } };
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".webp": "image/webp" };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split("?")[0]);
  const json = (o) => { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify(o)); };
  if (u.startsWith("/api/voting-record/member/")) return json({ items: [], total: 0, page: 1, pageSize: 50 });
  if (u.startsWith("/api/evidence-locker/items")) return json(LOCKER);
  if (u.startsWith("/api/") || u.startsWith("/.netlify/")) { res.writeHead(404); return res.end("{}"); }
  let f = path.join(ROOT, u.startsWith("/p/") ? "/person.html" : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end("nf"); }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;

const dbg = 9600 + Math.floor(Math.random() * 300);
const profile = fs.mkdtempSync("/tmp/pdx-find-chrome-");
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
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, (d) => (d.error ? rej(new Error(JSON.stringify(d.error))) : res(d.result))); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300)); return r.result.value; };
const click = (sel) => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return false;e.click();return true})()`);
const type = async (sel, text) => { await ev(`document.querySelector(${JSON.stringify(sel)}).focus()`); await send("Input.insertText", { text }); await sleep(400); };
const q = (expr) => ev(`JSON.stringify(${expr})`).then(JSON.parse);

try {
  await send("Page.enable"); await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 470, height: 900, deviceScaleFactor: 1, mobile: true });
  await send("Page.navigate", { url: `${base}/p/james_talarico` });
  for (let i = 0; i < 40; i++) { await sleep(500); if (await ev(`!!document.querySelector('.pdxwa-sg') && !!document.getElementById('pdxwa-topfind-btn') && !!document.querySelector('.pdxwa-pev')`)) break; }

  const s0 = await q(`({groups:document.querySelectorAll('.pdxwa-sg').length, open:[...document.querySelectorAll('.pdxwa-sg')].filter(g=>g.dataset.pdxwaSgOpen==='1').length,
    rows:document.querySelectorAll('.pdxwa-stated-row').length, vis:[...document.querySelectorAll('.pdxwa-stated-row')].filter(r=>r.offsetParent!==null).length,
    brief:!!document.querySelector('[data-pdxwa-find-bar="brief"]'), listBar:document.querySelector('[data-pdxwa-find-bar="list"]').hidden,
    top:!!document.getElementById('pdxwa-topfind-btn'), topPanelHidden:document.getElementById('pdxwa-topfind').hidden,
    overflowX:document.documentElement.scrollWidth>window.innerWidth+1, pev:document.querySelectorAll('.pdxwa-pev').length,
    pevVisibleBodies:[...document.querySelectorAll('.pdxwa-pev-body')].filter(b=>b.offsetParent!==null).length})`);
  ok(s0.groups >= 3 && s0.open === 0, `groups render collapsed (groups ${s0.groups}, open ${s0.open})`);
  // ONE TOPIC GATEWAY: the topic accordion is folded into one closed disclosure and the
  // topic tree's faces carry the Support / Oppose split on a phone.
  const gw0 = await q(`({fold:document.querySelectorAll('[data-pdxwa-sg-fold]').length, foldOpen:!!document.querySelector('[data-pdxwa-sg-fold]').open,
    foldSumVisible:document.querySelector('.pdxwa-sg-fold-sum').offsetParent!==null, sumH:document.querySelector('.pdxwa-sg-fold-sum').getBoundingClientRect().height,
    groupsVisible:[...document.querySelectorAll('.pdxwa-sg')].filter(g=>g.checkVisibility?g.checkVisibility({contentVisibilityAuto:true,visibilityProperty:true}):g.offsetParent!==null).length,
    faces:document.querySelectorAll('.pdxtree-bface').length, chipFaces:document.querySelectorAll('.pdxtree-bface .pdxtree-bside').length,
    chipsVisible:[...document.querySelectorAll('.pdxtree-bface .pdxtree-sidechip')].filter(c=>c.offsetParent!==null).length,
    extraVisible:[...document.querySelectorAll('.pdxtree-bsumbit.is-extra')].filter(c=>c.offsetParent!==null).length,
    extras:document.querySelectorAll('.pdxtree-bsumbit.is-extra').length,
    findField:!!document.querySelector('[data-pdxwa-find-bar]'), note:!!document.querySelector('.pdxwa-stated-note')})`);
  ok(gw0.fold === 1 && !gw0.foldOpen && gw0.foldSumVisible && gw0.sumH >= 44, `the stated topic accordion is one closed disclosure with a 44px tap target (${JSON.stringify(gw0)})`);
  ok(gw0.groupsVisible === 0, "no stated-topic group is on screen until the fold is opened");
  ok(gw0.faces >= 3 && gw0.chipFaces >= 1 && gw0.chipsVisible >= 1, `topic faces carry the Support / Oppose chips on a phone (${gw0.chipFaces}/${gw0.faces})`);
  ok(gw0.extras === 0 || gw0.extraVisible === gw0.extras, `no summary bit is hidden on a phone (${gw0.extraVisible}/${gw0.extras})`);
  ok(gw0.findField && gw0.note, "Find a specific stance and the waiting note stay");
  ok(s0.rows >= 10 && s0.vis === 0, `no stance row is on screen while the groups are closed (${s0.vis} visible of ${s0.rows})`);
  ok(s0.brief && s0.listBar, "the brief's field shows and the list-head field steps aside");
  ok(s0.top && s0.topPanelHidden, "the header magnifier is mounted and its bar is closed");
  ok(!s0.overflowX, "nothing overflows sideways at 470px");
  ok(s0.pev >= 2 && s0.pevVisibleBodies === 0, "pledge evidence is one line each with its quote hidden");
  ok(await ev(`document.getElementById('pdxwa-topfind-btn').getAttribute('aria-expanded')==='false'`), "the magnifier starts aria-expanded=false");

  // open one group, then one row
  await click("[data-pdxwa-sg-toggle]");
  const g1 = await q(`({open:document.querySelector('.pdxwa-sg').dataset.pdxwaSgOpen, exp:document.querySelector('[data-pdxwa-sg-toggle]').getAttribute('aria-expanded'), vis:[...document.querySelectorAll('.pdxwa-sg:first-child .pdxwa-stated-row')].every(r=>r.offsetParent!==null), h:document.querySelector('.pdxwa-sg .pdxwa-stated-row').getBoundingClientRect().height})`);
  ok(g1.open === "1" && g1.exp === "true" && g1.vis, "tapping a group opens it and says so");
  ok(g1.h < 70, `a closed row is one compact line (${Math.round(g1.h)}px)`);
  await click(".pdxwa-sg .pdxwa-stated-row [data-pdxwa-sr-toggle]");
  const r1 = await q(`({o:document.querySelector('.pdxwa-sg .pdxwa-stated-row').dataset.pdxwaSrOpen, exp:document.querySelector('.pdxwa-sg [data-pdxwa-sr-toggle]').getAttribute('aria-expanded'), proof:document.querySelector('.pdxwa-sg .pdxwa-stated-row .pdxwa-proof').offsetParent!==null})`);
  ok(r1.o === "1" && r1.exp === "true" && r1.proof, "tapping a row opens its full card");
  await click("[data-pdxwa-sg-toggle]");

  // search from the brief field: filters, expands, mirrors, shares one state
  await type('input[data-pdxwa-find="brief"]', "child");
  const f1 = await q(`({vals:[...document.querySelectorAll('input[data-pdxwa-find]')].map(i=>i.value), tree:document.querySelector('input[data-pdxtree-find]').value,
    msg:document.querySelector('[data-pdxwa-find-bar="brief"] .pdxwa-find-msg').textContent, hits:document.querySelectorAll('[data-pdxwa-find-bar="brief"] .pdxwa-find-hit').length,
    shown:[...document.querySelectorAll('.pdxwa-stated-row')].filter(r=>!r.hidden).map(r=>r.dataset.pdxwaStated), groups:[...document.querySelectorAll('.pdxwa-sg:not([hidden])')].map(g=>g.dataset.pdxwaSgOpen)})`);
  ok(f1.vals.every((v) => v === "child"), "the three fields share one query");
  ok(f1.tree === "child", "the topic tree's own Find a topic field narrows with it");
  ok(f1.hits >= 1 && /match/.test(f1.msg), `matches are announced and listed (“${f1.msg}”)`);
  ok(f1.shown.length >= 1 && f1.shown.length <= 4 && f1.groups.length >= 1 && f1.groups.every((o) => o === "1"), "only the matching stances show, in groups that opened");
  ok(await ev(`!!document.querySelector('[data-pdxwa-sg-fold]').open`), "a search with matches opens the folded list");
  const hk = await ev(`document.querySelector('.pdxwa-find-hit').getAttribute('data-pdxwa-find-go')`);
  const hasLeaf = await ev(`!!document.querySelector('.pdxtree-leaf[data-pdxtree-issue="' + ${JSON.stringify(hk)} + '"]')`);
  await click(".pdxwa-find-hit");
  await sleep(600);
  const j1 = await q(`({focus:document.activeElement && document.activeElement.dataset.pdxwaStated, open:document.activeElement && document.activeElement.dataset.pdxwaSrOpen,
    leafFlash:!!document.querySelector('.pdxtree-leaf.pdxwa-flash'), leafBranchOpen:(()=>{const l=document.querySelector('.pdxtree-leaf.pdxwa-flash');const b=l&&l.closest('.pdxtree-branch');return !!b&&b.dataset.pdxtreeOpen==='1'})()})`);
  // ONE GATEWAY: a hit lands in the tree (branch open, leaf flashed) when the tree holds that issue; otherwise on its full-wording card.
  if (hasLeaf) ok(j1.leafFlash && j1.leafBranchOpen, "a match button jumps into the topic tree: its branch opens and the leaf flashes");
  else ok(j1.focus && j1.open === "1", "a match button with no leaf on the tree falls back to that stance's card, open and focused");
  // clear puts the groups back
  await ev(`(()=>{const e=document.querySelector('input[data-pdxwa-find="brief"]');e.value='';e.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  await sleep(300);
  const c1 = await q(`({all:[...document.querySelectorAll('.pdxwa-sg')].every(g=>!g.hidden), rows:[...document.querySelectorAll('.pdxwa-stated-row')].every(r=>!r.hidden), tree:document.querySelector('input[data-pdxtree-find]').value})`);
  ok(c1.all && c1.rows && c1.tree === "", "clearing the field restores every group, row and the tree");
  // nothing found
  await type('input[data-pdxwa-find="brief"]', "zzzzqq");
  ok(/No stated position matches/.test(await ev(`document.querySelector('[data-pdxwa-find-bar="brief"] .pdxwa-find-msg').textContent`)), "a query with no match says so");
  await ev(`(()=>{const e=document.querySelector('input[data-pdxwa-find="brief"]');e.value='';e.dispatchEvent(new Event('input',{bubbles:true}))})()`);

  // the header control
  await click("#pdxwa-topfind-btn");
  const t1 = await q(`({exp:document.getElementById('pdxwa-topfind-btn').getAttribute('aria-expanded'), hidden:document.getElementById('pdxwa-topfind').hidden, focus:document.activeElement&&document.activeElement.dataset.pdxwaFind})`);
  ok(t1.exp === "true" && !t1.hidden && t1.focus === "top", "the header magnifier opens its bar and focuses the field");
  await type("#pdxwa-topfind input", "health");
  const t2 = await q(`({brief:document.querySelector('input[data-pdxwa-find="brief"]').value, hits:document.querySelectorAll('#pdxwa-topfind .pdxwa-find-hit').length, w:document.getElementById('pdxwa-topfind').getBoundingClientRect().width})`);
  ok(t2.brief === "health" && t2.hits >= 1, "typing at the very top filters the same list");
  ok(t2.w <= 471, "the top bar fits a 470px phone");
  await click("[data-pdxwa-topfind-close]");
  const t3 = await q(`({hidden:document.getElementById('pdxwa-topfind').hidden, v:document.querySelector('input[data-pdxwa-find]').value, exp:document.getElementById('pdxwa-topfind-btn').getAttribute('aria-expanded')})`);
  ok(t3.hidden && t3.v === "" && t3.exp === "false", "closing the top bar clears the search");

  // pledge evidence: expand, jump to the stance
  await click(".pdxwa-pev-btn");
  const e1 = await q(`({exp:document.querySelector('.pdxwa-pev-btn').getAttribute('aria-expanded'), hidden:document.querySelector('.pdxwa-pev-body').hidden, label:document.querySelector('.pdxwa-pev-more-t').textContent})`);
  ok(e1.exp === "true" && !e1.hidden && e1.label === "Hide evidence", "Show evidence opens the quote and flips its label");
  await click(".pdxwa-pev-jump");
  await sleep(600);
  ok(await ev(`!!(document.activeElement && document.activeElement.dataset.pdxwaStated)`), "View this stance lands on the stance card");
  await click(".pdxwa-pev-btn");
  ok(await ev(`document.querySelector('.pdxwa-pev-body').hidden`), "Hide evidence closes it again");
} catch (e) {
  failures.push("browser run threw: " + e.message);
}
if (failures.length) {
  console.log(`\n✗ ${failures.length} failed, ${passed} passed\n`);
  for (const f of failures) console.log("  – " + f);
  done(1);
}
console.log(`\n✓ profile stance find (browser, 470px): ${passed} checks passed`);
done(0);
