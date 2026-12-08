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
  for (let i = 0; i < 40; i++) { await sleep(500); if (await ev(`!!document.querySelector('.pdxtree-bface') && !!document.getElementById('pdxwa-topfind-btn') && !!document.querySelector('.pdxwa-pev')`)) break; }

  // THE STATED-POSITIONS LIST IS RETIRED: the tree is the one list. Checked here in
  // a real browser: nothing of the old block is on the page, the tree faces always
  // print Support / Oppose / Mixed (zeros muted), the waiting line moved onto the
  // tree, #pdxsec-stated is an alias anchor, and one search drives the brief field,
  // the header magnifier and the tree's "Find a topic" (which now reads stance wording).
  const s0 = await q(`({old:document.querySelectorAll('[data-pdxwa-stated-list],.pdxwa-sg,.pdxwa-stated-row,[data-pdxwa-sg-fold]').length,
    anchor:!!document.getElementById('pdxsec-stated') && !!document.getElementById('pdxsec-stancetree'),
    anchorInTree:!!document.getElementById('pdxsec-stated') && !!document.getElementById('pdxsec-stated').nextElementSibling,
    brief:!!document.querySelector('[data-pdxwa-find-bar="brief"]'), listBar:!!document.querySelector('[data-pdxwa-find-bar="list"]'),
    top:!!document.getElementById('pdxwa-topfind-btn'), topPanelHidden:document.getElementById('pdxwa-topfind').hidden,
    overflowX:document.documentElement.scrollWidth>window.innerWidth+1, pev:document.querySelectorAll('.pdxwa-pev').length,
    pevVisibleBodies:[...document.querySelectorAll('.pdxwa-pev-body')].filter(b=>b.offsetParent!==null).length,
    faces:document.querySelectorAll('.pdxtree-bface').length,
    sideChips:[...document.querySelectorAll('.pdxtree-bface')].map(f=>f.querySelectorAll('.pdxtree-sidechip').length),
    bandBits:[...document.querySelectorAll('.pdxtree-bface')].map(f=>f.querySelectorAll('.pdxtree-bsumbit').length),
    zeroChips:document.querySelectorAll('.pdxtree-sidechip.is-zero').length,
    pending:!!document.querySelector('[data-pdxtree-pending]'), note:!!document.querySelector('.pdxtree-stated-note')})`);
  ok(s0.old === 0, `no stated-positions list, topic group, row or fold is on the page (${s0.old})`);
  ok(s0.anchor && s0.anchorInTree, "#pdxsec-stated is an alias anchor beside the tree's own");
  ok(s0.faces >= 3 && s0.sideChips.every((n) => n === 3), `every topic face prints all three side chips, zeros included (${s0.sideChips.join(",")})`);
  ok(s0.bandBits.every((n) => n === 6), `every topic face prints all six band counts (${s0.bandBits.join(",")})`);
  ok(s0.zeroChips >= 1, "zero chips are present and marked muted");
  ok(s0.pending && s0.note, "the waiting-on-a-record line and the word-only note moved onto the tree");
  ok(s0.brief && !s0.listBar, "the brief's field shows; there is no list-head field any more");
  ok(s0.top && s0.topPanelHidden, "the header magnifier is mounted and its bar is closed");
  ok(!s0.overflowX, "nothing overflows sideways at 470px");
  ok(s0.pev >= 2 && s0.pevVisibleBodies === 0, "pledge evidence is one line each with its quote hidden");
  ok(await ev(`document.getElementById('pdxwa-topfind-btn').getAttribute('aria-expanded')==='false'`), "the magnifier starts aria-expanded=false");
  // zero chips stay readable: 4.5:1 against a deliberately light topic-tinted face
  // (the lightest face measured on the Massie profile was about rgb(18,45,58), 5.9:1).
  const zc = await q(`[...document.querySelectorAll('.pdxtree-sidechip.is-zero, .pdxtree-bsumbit.is-zero')].map(c=>{const cs=getComputedStyle(c);return {color:cs.color, op:cs.opacity}})`);
  const lum = (r, g, b) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const FACE = [30, 60, 80];
  const worstZ = Math.min(...zc.map((c) => { const m = c.color.match(/[\d.]+/g).map(Number); const op = Number(c.op); const fg = m.slice(0, 3).map((v, k) => v * op + FACE[k] * (1 - op)); const x = lum(...fg), y = lum(...FACE); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }));
  ok(zc.length >= 6 && worstZ >= 4.5, `muted zero chips keep 4.5:1 on a light topic face (worst ${worstZ.toFixed(2)}, ${zc.length} chips)`);

  // search from the brief field: mirrors, narrows the tree through its own field, shares one state
  await type('input[data-pdxwa-find="brief"]', "child");
  const f1 = await q(`({vals:[...document.querySelectorAll('input[data-pdxwa-find]')].map(i=>i.value), tree:document.querySelector('input[data-pdxtree-find]').value,
    msg:document.querySelector('[data-pdxwa-find-bar="brief"] .pdxwa-find-msg').textContent, hits:document.querySelectorAll('[data-pdxwa-find-bar="brief"] .pdxwa-find-hit').length,
    leaves:[...document.querySelectorAll('.pdxtree-leaf')].length, total:0})`);
  ok(f1.vals.every((v) => v === "child"), "the fields share one query");
  ok(f1.tree === "child", "the topic tree's own Find a topic field narrows with it");
  ok(f1.hits >= 1 && /match/.test(f1.msg), `matches are announced and listed (“${f1.msg}”)`);
  ok(f1.leaves >= 1 && f1.leaves <= 8, `the tree narrows to the matching stances (${f1.leaves} leaves)`);
  const hk = await ev(`document.querySelector('.pdxwa-find-hit').getAttribute('data-pdxwa-find-go')`);
  ok(await ev(`!!document.querySelector('.pdxtree-leaf[data-pdxtree-issue="' + ${JSON.stringify(hk)} + '"]')`), "the first hit's leaf is on the narrowed tree");
  await click(".pdxwa-find-hit");
  await sleep(600);
  const j1 = await q(`({leafFlash:!!document.querySelector('.pdxtree-leaf.pdxwa-flash'), leafBranchOpen:(()=>{const l=document.querySelector('.pdxtree-leaf.pdxwa-flash');const b=l&&l.closest('.pdxtree-branch');return !b||b.dataset.pdxtreeOpen==='1'})()})`);
  ok(j1.leafFlash && j1.leafBranchOpen, "a match button jumps into the topic tree: the leaf flashes and its branch (if the tree is not flat) is open");
  // clear puts the tree back
  await ev(`(()=>{const e=document.querySelector('input[data-pdxwa-find="brief"]');e.value='';e.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  await sleep(300);
  const c1 = await q(`({tree:document.querySelector('input[data-pdxtree-find]').value, faces:document.querySelectorAll('.pdxtree-bface').length})`);
  ok(c1.tree === "" && c1.faces >= 3, "clearing the field restores the tree");
  // nothing found
  await type('input[data-pdxwa-find="brief"]', "zzzzqq");
  ok(/No stated position matches/.test(await ev(`document.querySelector('[data-pdxwa-find-bar="brief"] .pdxwa-find-msg').textContent`)), "a query with no match says so");
  await ev(`(()=>{const e=document.querySelector('input[data-pdxwa-find="brief"]');e.value='';e.dispatchEvent(new Event('input',{bubbles:true}))})()`);

  // typing in the tree's own field reads a stance's wording too (the search the old list carried)
  await type('input[data-pdxtree-find]', "vouchers");
  const w1 = await q(`({leaves:[...document.querySelectorAll('.pdxtree-leaf')].map(l=>({k:l.dataset.pdxtreeIssue,name:l.querySelector('.pdxtree-name').textContent})), brief:document.querySelector('input[data-pdxwa-find="brief"]').value})`);
  ok(w1.leaves.length >= 1 && w1.leaves.length <= 5 && w1.leaves.every((l) => !/voucher/i.test(l.name)) && w1.brief === "vouchers",
    `the tree's field finds a stance by its wording (not its label) and mirrors to the brief (${w1.leaves.map((l) => l.k).join(",")})`);
  await ev(`(()=>{const e=document.querySelector('input[data-pdxwa-find="brief"]');e.value='';e.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  await sleep(300);

  // the header control
  await click("#pdxwa-topfind-btn");
  const t1 = await q(`({exp:document.getElementById('pdxwa-topfind-btn').getAttribute('aria-expanded'), hidden:document.getElementById('pdxwa-topfind').hidden, focus:document.activeElement&&document.activeElement.dataset.pdxwaFind})`);
  ok(t1.exp === "true" && !t1.hidden && t1.focus === "top", "the header magnifier opens its bar and focuses the field");
  await type("#pdxwa-topfind input", "health");
  const t2 = await q(`({brief:document.querySelector('input[data-pdxwa-find="brief"]').value, hits:document.querySelectorAll('#pdxwa-topfind .pdxwa-find-hit').length, w:document.getElementById('pdxwa-topfind').getBoundingClientRect().width})`);
  ok(t2.brief === "health" && t2.hits >= 1, "typing at the very top filters the same tree");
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
  ok(await ev(`!!document.querySelector('.pdxtree-leaf.pdxwa-flash')`), "View this stance lands on the stance's leaf in All Issues by Topic");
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
