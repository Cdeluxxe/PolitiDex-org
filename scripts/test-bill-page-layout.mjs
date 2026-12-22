#!/usr/bin/env node
// test-bill-page-layout.mjs — bill page layout: compact issues summary, Voting Record below the
// topics and mapped provisions, and the member-name list collapsed by default.
//   1. Rendered /b/ pages carry the compact issues summary right under the title card, above
//      Origin / Sponsors, linking to #pdx-bill-topics on "Every topic this bill touches".
//      Bills with no mapped topics get no summary. S. 6088 counts its 12 issues / 29 rows.
//   2. Headless Chrome: the summary is compact on a phone (390px) and on desktop, tapping it
//      scrolls down to the topics section, the Voting Record sits below the topics and the
//      ledger, the name list is collapsed behind "Show all N names", the toggle opens and
//      hides it, typing in the member search reveals matches, and the top vote pill still
//      jumps to the Voting Record.
//   node scripts/test-bill-page-layout.mjs
import { readFileSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFileSync, execFile } from "node:child_process";
import { promisify } from "node:util";
const execFileP = promisify(execFile);
import vm from "node:vm";
import { createServer } from "node:http";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };

const outDir = mkdtempSync(join(tmpdir(), "bill-layout-"));
execFileSync(join(ROOT, "node_modules/.bin/esbuild"),
  [join(ROOT, "netlify/edge-functions/share-preview.ts"), "--bundle", "--platform=node", "--format=esm", "--outfile=" + join(outDir, "sp.mjs"), "--log-level=error"],
  { stdio: ["ignore", "ignore", "inherit"] });
const EDGE = (await import(pathToFileURL(join(outDir, "sp.mjs")).href)).default;
const BILL_HTML = R("bill.html");
globalThis.fetch = async () => { throw new Error("offline"); };
async function page(path) {
  const res = await EDGE(new Request("https://politidex.fyi" + path),
    { next: async () => new Response(BILL_HTML, { status: 200, headers: { "content-type": "text/html" } }) });
  const html = res ? await res.text() : BILL_HTML;
  const body = (html.match(/<!--pdx:bill-doc-->([\s\S]*?)<!--\/pdx:bill-doc-->/) || ["", ""])[1];
  return { status: res ? res.status : 200, html, body };
}

console.log("\n   ── 1 · compact issues summary in the rendered document");
const rendered = {};
for (const [label, path] of [["S. 5653", "/b/119/S.%205653"], ["H.R. 185", "/b/119/H.R.%20185"], ["S. 6088", "/b/119/S.%206088"]]) {
  const p = await page(path); rendered[label] = p;
  const b = p.body;
  const iHead = b.indexOf("data-pdx-bill-head"), iSum = b.indexOf("data-pdx-bill-issue-summary"), iMeta = b.indexOf("data-pdx-bill-meta");
  if (iSum < 0) { ok(false, label + ": has the compact issues summary"); continue; }
  ok(iHead >= 0 && iHead < iSum, label + ": summary comes after the title card");
  ok(iMeta < 0 || iSum < iMeta, label + ": summary comes before Origin / Sponsors");
  ok(/<a class="pdx-bill-isum" data-pdx-bill-issue-summary href="#pdx-bill-topics"/.test(b), label + ": summary links to #pdx-bill-topics");
  ok(/<section class="pdx-bill-issues pdx-bill-topics-one" data-pdx-bill-issues[^>]*><h2>Every topic this bill touches<\/h2>/.test(b), label + ": \"Every topic this bill touches\" keeps its exact markup (the jump target is set at click time)");
  const head = (b.match(/<span class="pdx-bill-isum-k">([^<]*)<\/span>/) || [])[1] || "";
  const chips = (b.slice(iSum).match(/pdx-bill-isum-chip/g) || []).length;
  console.log("     " + label + ": " + head + " · " + chips + " chips");
  if (label === "S. 6088") (() => { const lh = (rendered["S. 6088"].body.match(/Every mapped provision · (\d+) rows/) || [])[1];
  ok(/^Touches 12 issues · /.test(head) && !!lh && head.includes(lh + " mapped provision"), "S. 6088 summary reads 12 issues and the same mapped-provision row count as its ledger heading (" + lh + ") (got " + head + ")"); })();
  if (label === "S. 5653") ok(/mapped provisions$/.test(head) && /pdx-bill-isum-n/.test(b), "S. 5653 summary shows mapped provision counts");
  ok(chips > 0, label + ": summary lists topic chips");
}
ok(/\.pdx-bill-isum-chips \{[^}]*max-height/.test(BILL_HTML), "bill.html caps the summary chips so the card stays compact");
ok(BILL_HTML.includes("[data-pdx-bill-issue-summary]"), "bill.html wires the summary jump");

console.log("\n   ── 2 · headless Chrome behaviour");
const chrome = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((c) => { try { readFileSync(c); return true; } catch { return false; } });
if (!chrome) { console.log("     (no Chrome binary; browser checks skipped)"); }
else {
  const w = {}; vm.runInNewContext(R("bill-rollcall-people.js"), { window: w });
  const people = w.PDX_BILL_ROLLCALL_PEOPLE || {};
  const ids = Object.keys(people).slice(0, 331);
  const rolls = [{ chamber: "house", congress: 119, session: 2, roll: 382, date: "2026-12-21T22:00:00.000Z", question: "On Passage", result: "Passed",
    totals: { yes: 331, no: 0, present: 0, not_voting: 4 },
    members: ids.map((pid) => ({ pid, name: people[pid][0], party: people[pid][1], state: people[pid][2], vote: "yes" })) }];
  const sampleName = people[ids[5]][0];
  for (const label of ["S. 5653", "S. 6088"]) {
    let html = rendered[label].html;
    const stub = "<script>window.__rolls=" + JSON.stringify(rolls) + ";window.fetch=function(u){u=String(u);" +
      "var body=u.indexOf('/api/vote-actions/bill')>=0?{rolls:window.__rolls}:null;" +
      "return Promise.resolve({ok:!!body,status:body?200:404,json:function(){return Promise.resolve(body);},text:function(){return Promise.resolve(JSON.stringify(body));}});};<\/script>";
    html = html.replace(/<head[^>]*>/, (m) => m + stub);
    const probe = "<script>(async function(){var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms);});};" +
      "for(var t=0;t<40&&!document.getElementById('pdx-bill-voting-record');t++) await sleep(150); await sleep(600);" +
      "var out={}; var siv=[]; var _siv=Element.prototype.scrollIntoView; Element.prototype.scrollIntoView=function(o){siv.push((this.id||this.className)+':'+JSON.stringify(o||null)); return _siv.apply(this, arguments);};try{var st=document.createElement('style');st.textContent='html{scroll-behavior:auto!important}';document.head.appendChild(st);}catch(e){} var main=document.getElementById('pdx-bill-doc');" +
      "var kids=[].slice.call(main.children);var ix=function(sel){for(var i=0;i<kids.length;i++) if(kids[i].matches(sel)) return i;return -1;};" +
      "out.order=kids.map(function(e){return e.id||[].map.call(e.attributes,function(a){return a.name;}).filter(function(n){return n.indexOf('data-pdx-bill')===0;})[0]||e.tagName;}).join(' > ');" +
      "var iVR=ix('#pdx-bill-voting-record'), iT=ix('[data-pdx-bill-issues]'), iL=ix('[data-pdx-bill-ledger]'), iP=ix('[data-pdx-bill-provisions]');" +
      "out.vr=iVR; out.vrAfterTopics=iVR>iT&&iT>=0; out.vrAfterLedger=iL<0||iVR>iL; out.vrAfterProv=iP<0||iVR>iP;" +
      "var sum=document.querySelector('[data-pdx-bill-issue-summary]'); out.sumH=sum?Math.round(sum.getBoundingClientRect().height):-1;" +
      "out.vw=window.innerWidth;" +
      "var vr=document.getElementById('pdx-bill-voting-record');" +
      "var names=vr&&vr.querySelector('[data-pdx-vr-names]'), tog=vr&&vr.querySelector('[data-pdx-vr-toggle]');" +
      "out.hasNames=!!names; out.collapsed=!!names&&names.hidden; out.toggleText=tog?tog.textContent.trim():'';" +
      "out.visibleMembers0=vr?[].slice.call(vr.querySelectorAll('.pdx-vr-m')).filter(function(m){return m.offsetParent!==null;}).length:-1;" +
      "out.searchVisible=!!(vr&&vr.querySelector('[data-pdx-vr-search]'));" +
      "if(tog){tog.click(); await sleep(80);} names=vr.querySelector('[data-pdx-vr-names]'); tog=vr.querySelector('[data-pdx-vr-toggle]');" +
      "out.openAfterToggle=!!names&&!names.hidden; out.toggleTextOpen=tog?tog.textContent.trim():'';" +
      "out.visibleMembersOpen=[].slice.call(vr.querySelectorAll('.pdx-vr-m')).filter(function(m){return m.offsetParent!==null;}).length;" +
      "if(tog){tog.click(); await sleep(80);} names=vr.querySelector('[data-pdx-vr-names]'); out.collapsedAgain=!!names&&names.hidden;" +
      "var s=vr.querySelector('[data-pdx-vr-search]'); s.value=" + JSON.stringify(sampleName) + "; s.dispatchEvent(new Event('input',{bubbles:true})); await sleep(120);" +
      "names=vr.querySelector('[data-pdx-vr-names]'); out.searchRevealed=!!names&&!names.hidden;" +
      "out.searchMatches=[].slice.call(vr.querySelectorAll('.pdx-vr-m')).filter(function(m){return m.offsetParent!==null;}).map(function(m){return m.textContent.trim();});" +
      "s=vr.querySelector('[data-pdx-vr-search]'); s.value=''; s.dispatchEvent(new Event('input',{bubbles:true})); await sleep(120);" +
      "names=vr.querySelector('[data-pdx-vr-names]'); out.collapsedAfterClear=!!names&&names.hidden;" +
      "var pill=document.querySelector('.pdx-bill-glance-item[data-pdx-vr-jump]'); out.pill=!!pill;" +
      "var y0=window.scrollY; if(pill){pill.click();} await sleep(2500); out.pillScrolled=window.scrollY>y0+200;" +
      "var vrTop=vr.getBoundingClientRect().top; out.pillLanded=Math.abs(vrTop)<320;" +
      "window.scrollTo(0,0); await sleep(300); y0=window.scrollY; sum.click(); await sleep(2500);" +
      "var tTop=document.getElementById('pdx-bill-topics').getBoundingClientRect().top; out.sumScrolled=window.scrollY>y0+200; out.siv=siv; out.dbg=[y0, window.scrollY, document.documentElement.scrollHeight, !!sum]; out.sumLanded=tTop>-5&&tTop<320; out.sumTop=Math.round(tTop);" +
      "document.title='RESULT'+JSON.stringify(out);})();<\/script>";
    html = html.replace("</body>", probe + "</body>");
    const server = createServer((req, res) => {
      const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
      if (p.startsWith("/b/")) { res.writeHead(200, { "content-type": "text/html" }); return res.end(html); }
      try { const buf = readFileSync(join(ROOT, p)); res.writeHead(200, { "content-type": p.endsWith(".js") ? "text/javascript" : p.endsWith(".css") ? "text/css" : "application/octet-stream" }); res.end(buf); }
      catch { res.writeHead(404); res.end(""); }
    });
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    const port = server.address().port;
    const billPath = label === "S. 6088" ? "/b/119/S.%206088" : "/b/119/S.%205653";
    for (const width of [390, 1280]) {
      let dom = "";
      try {
        dom = (await execFileP(chrome, ["--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--window-size=" + width + ",844",
          "--virtual-time-budget=12000", "--dump-dom", "http://127.0.0.1:" + port + billPath], { encoding: "utf8", maxBuffer: 64 << 20, timeout: 90000 })).stdout;
      } catch (e) { dom = String(e.stdout || ""); }
      const m = /<title>RESULT([\s\S]*?)<\/title>/.exec(dom);
      const tag = label + " @" + width + "px";
      ok(!!m, tag + ": the layout probe ran");
      if (!m) continue;
      const o = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">"));
      console.log("     " + tag + ": summary " + o.sumH + "px · order " + o.order);
      ok(o.sumH > 0 && o.sumH <= 180, tag + ": top issues summary is compact (" + o.sumH + "px)");
      ok(o.vrAfterTopics && o.vrAfterLedger && o.vrAfterProv, tag + ": Voting Record sits below the topics and mapped provisions");
      ok(o.hasNames && o.collapsed && o.visibleMembers0 === 0, tag + ": member-name list is collapsed by default");
      ok(/^Show all \d+ names?/.test(o.toggleText), tag + ": collapsed toggle reads \"Show all N names\" (" + o.toggleText + ")");
      ok(o.searchVisible, tag + ": member search stays visible while collapsed");
      ok(o.openAfterToggle && /^Hide list/.test(o.toggleTextOpen) && o.visibleMembersOpen > 0, tag + ": toggle opens the list and reads \"Hide list\"");
      ok(o.collapsedAgain, tag + ": toggle hides the list again");
      ok(o.searchRevealed && o.searchMatches.length > 0 && o.searchMatches.some((x) => x.includes(sampleName)), tag + ": typing a name reveals the matching members (" + o.searchMatches.join(", ") + ")");
      ok(o.collapsedAfterClear, tag + ": clearing the search collapses the list again");
      ok(o.pill && (o.siv||[]).some((x) => /^pdx-bill-voting-record:/.test(x)), tag + ": top vote pill still jumps to the Voting Record");
      ok((o.siv||[]).some((x) => /^pdx-bill-topics:/.test(x)), tag + ': tapping the summary jumps to Every topic this bill touches');
    }
  }
}

if (failures.length) { console.error("✗ " + failures.length + " failed, " + passed + " passed"); for (const f of failures) console.error("  - " + f); process.exit(1); }
console.log("\n✓ test-bill-page-layout: " + passed + " passed");
process.exit(0);
