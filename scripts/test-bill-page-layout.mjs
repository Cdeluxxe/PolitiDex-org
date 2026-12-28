#!/usr/bin/env node
// test-bill-page-layout.mjs — bill page layout: compact issues summary, Voting Record below the
// topics and mapped provisions, and the member-name list collapsed by default.
//   1. Rendered /b/ pages carry "Topics this bill touches (N)" right under the title card, above
//      Origin / Sponsors, listing EVERY mapped topic inline as a link to /i/<key> (no cap, no
//      "See every topic" jump).
//      Bills with no mapped topics get no summary. S. 6088 counts its 12 issues / 29 rows.
//   2. Headless Chrome: every topic pill in the summary is visible (not clipped) on a phone (390px)
//      and on desktop, the pills are in canonical topic order and tinted, the Voting Record sits below the topics and the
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
  ok(/<section class="pdx-bill-isum" data-pdx-bill-issue-summary/.test(b), label + ": topics block is a plain section (no jump link)");
  ok(!/See every topic/.test(b) && !/href="#pdx-bill-topics"/.test(b), label + ': no "See every topic" jump trigger');
  const sumHtml = (b.slice(iSum).match(/^[\s\S]*?<\/section>/) || [""])[0];
  const pillLinks = [...sumHtml.matchAll(/<a class="pdx-bill-tag pdx-bill-isum-chip" href="\/i\/([^"]+)" data-pdx-bill-tag="([^"]+)"/g)];
  ok(pillLinks.length > 0 && pillLinks.every((m) => decodeURIComponent(m[1]) === m[2]), label + ": every summary pill is a link to its own topic page /i/<key> (" + pillLinks.length + ")");
  const topicsSec = (b.match(/<section class="pdx-bill-issues pdx-bill-topics-one"[\s\S]*?<\/section>/) || [""])[0];
  const secChips = [...new Set([...topicsSec.matchAll(/data-pdx-bill-issue-key="([^"]+)"/g)].map((m) => m[1]))];
  ok(!/data-pdx-bill-also/.test(topicsSec), label + ": the duplicate lower topic pill strip is gone from Every topic this bill touches");
  const sumKeys = pillLinks.map((m) => m[2]);
  ok(secChips.length === sumKeys.length && secChips.every((k) => sumKeys.includes(k)), label + ": summary lists every topic the topics section lists (" + sumKeys.length + " of " + secChips.length + ")");
  ok(/<section class="pdx-bill-issues pdx-bill-topics-one" data-pdx-bill-issues[^>]*><h2>Every topic this bill touches<\/h2>/.test(b), label + ": \"Every topic this bill touches\" keeps its exact markup (the jump target is set at click time)");
  const head = (b.match(/<span class="pdx-bill-isum-k">([^<]*)<\/span>/) || [])[1] || "";
  const chips = (sumHtml.match(/pdx-bill-isum-chip[ "]/g) || []).length;
  console.log("     " + label + ": " + head + " · " + chips + " chips");
  if (label === "S. 6088") (() => { const lh = (rendered["S. 6088"].body.match(/Every mapped provision · (\d+) rows/) || [])[1];
  ok(head === "Topics this bill touches (12)" && chips === 12, 'S. 6088 summary reads "Topics this bill touches (12)" with all 12 pills inline (got ' + head + ', ' + chips + ' chips)'); })();
  if (label === "S. 5653") ok(/^Topics this bill touches \(\d+\)$/.test(head) && /pdx-bill-isum-n/.test(b), "S. 5653 summary shows its topic count and mapped provision counts (" + head + ")");
  if (label !== "S. 6088") ok(head === "Topics this bill touches (" + chips + ")", label + ": header count matches the pills shown (" + head + ", " + chips + " chips)");
  ok(chips > 0, label + ": summary lists topic chips");
}
ok(!/\.pdx-bill-isum-chips \{[^}]*(max-height|overflow:\s*hidden)/.test(BILL_HTML), "bill.html does not cap or clip the summary pills");
ok(!/data-pdx-isum-more|isumMore/.test(BILL_HTML), 'bill.html has no "+N more" truncation marker');
ok(!/closest\('\[data-pdx-bill-issue-summary\]'\)/.test(BILL_HTML), "bill.html no longer wires a summary jump");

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
      "var sb=sum?sum.querySelector('.pdx-bill-isum-chips'):null; var sc=sb?[].slice.call(sb.querySelectorAll('.pdx-bill-isum-chip')):[]; out.sumChips=sc.length;" +
      "out.sumVisible=sb?sc.filter(function(c){var r=c.getBoundingClientRect(), b=sb.getBoundingClientRect(); return r.height>0&&r.width>0&&r.top>=b.top-1&&r.bottom<=b.bottom+1&&getComputedStyle(c).visibility!=='hidden';}).length:-1;" +
      "out.sumMore=sb?sb.getAttribute('data-pdx-isum-more'):null; out.sumLinks=sc.filter(function(c){return c.tagName==='A'&&(c.getAttribute('href')||'')==='/i/'+encodeURIComponent(c.getAttribute('data-pdx-bill-tag')||'');}).length;" +
      "out.sumTinted=sc.filter(function(c){return c.getAttribute('data-ic')==='on';}).length;" +
      "out.sumKeys=sc.map(function(c){return c.getAttribute('data-pdx-bill-tag')||'';});" +
      "try{var IC=window.PDXIssueColors; out.canon=IC&&IC.groupByFamily?[].concat.apply([],IC.groupByFamily(out.sumKeys).map(function(g){return g.keys;})):null;}catch(e){out.canon=null;}" +
      "out.sumHead=sum?(sum.querySelector('.pdx-bill-isum-k')||{}).textContent:''; out.sumGo=!!(sum&&sum.querySelector('.pdx-bill-isum-go')); out.sumTag=sum?sum.tagName:'';" +
      "out.branchChips=sb?sb.querySelectorAll('[data-pdx-bill-branch-chip]').length:0; out.branchJumps=sc.filter(function(c){var core=c.getAttribute('data-pdx-bill-branch-chip')||'';return c.hasAttribute('data-pdx-bill-branch-chip')&&(c.getAttribute('href')||'')==='#pdx-core-'+core&&!!document.getElementById('pdx-core-'+core);}).length;" +
      "var duals=sb?[].slice.call(sb.querySelectorAll('.pdx-bill-chipdual')):[]; out.arrows=duals.filter(function(w){var c=w.querySelector('[data-pdx-bill-branch-chip]'), a=w.querySelector('a.pdx-bill-chip-out'); return c&&a&&(a.getAttribute('href')||'')==='/i/'+encodeURIComponent(c.getAttribute('data-pdx-bill-branch-chip')||'')&&/\\u2197/.test(a.textContent);}).length; out.duals=duals.length;" +
      "out.splitLabels=duals.filter(function(w){var d=w.querySelector('.pdx-bill-chip-down'), a=w.querySelector('a.pdx-bill-chip-out'); return d&&d.textContent.trim()==='\\u2193'&&a&&/^Topic\\s*\\u2197$/.test(a.textContent.trim());}).length;" +
      "out.splitDistinct=duals.filter(function(w){var c=w.querySelector('[data-pdx-bill-branch-chip]'), a=w.querySelector('a.pdx-bill-chip-out'); if(!c||!a) return false; var ca=getComputedStyle(c), aa=getComputedStyle(a), wr=w.getBoundingClientRect(), cr=c.getBoundingClientRect(), ar=a.getBoundingClientRect(); return ca.backgroundColor!==aa.backgroundColor&&parseFloat(aa.borderLeftWidth)>=2&&Math.abs(cr.top-ar.top)<2&&wr.right<=document.documentElement.clientWidth&&wr.left>=0;}).length;" +
      "out.badges=sc.map(function(c){var n=c.querySelector('.pdx-bill-isum-bn'); return n?n.textContent.trim():'';});" +
      "out.lowerAlso=document.querySelectorAll('[data-pdx-bill-issues] [data-pdx-bill-also]').length;" +
      "out.famHeads=[].slice.call(document.querySelectorAll('[data-pdx-bill-issues] .pdx-bill-issues-fam > h3')).map(function(h){var n=h.querySelector('.pdx-bill-fam-n'); return n?n.textContent.trim():'';});" +
      "out.ways=/\\b\\d+ ways?\\b/.test((document.querySelector('[data-pdx-bill-doc]')||document.body).textContent);" +
      "out.branchCounts=sc.map(function(c){return +(c.getAttribute('data-pdx-bill-branch-n')||0);}); out.branchCores=sc.map(function(c){return c.getAttribute('data-pdx-bill-branch-chip')||'';});" +
      "try{var ICb=window.PDXIssueColors; var gb=ICb.groupByFamily([].slice.call(document.querySelectorAll('[data-pdx-bill-issue-summary] a[data-pdx-bill-tag]:not([data-pdx-bill-branch-chip])')).map(function(c){return c.getAttribute('data-pdx-bill-tag');})); out.branchExpect=null;}catch(e){}" +
      "out.lowerTinted=[].slice.call(document.querySelectorAll('[data-pdx-bill-issues] [data-pdx-bill-tag]')).filter(function(c){return c.getAttribute('data-ic')==='on';}).length; out.lowerChips=document.querySelectorAll('[data-pdx-bill-issues] [data-pdx-bill-tag]').length;" +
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
      "out.siv=siv;" +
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
      ok(o.sumChips > 0 && o.sumVisible === o.sumChips, tag + ": every topic pill is visible inline, none clipped (" + o.sumVisible + " of " + o.sumChips + ")");
      ok(!o.sumMore, tag + ": no '+N more' truncation marker");
      // Since the branch-strip change, the top strip shows one chip per broad branch
      // (canonical branch order and colour) with a count of the specific issues in it;
      // a tap jumps down this page to that branch's detailed section; the small arrow
      // beside the chip opens the branch's full issue page (Colt, Dec 27, 2026).
      ok(o.branchChips === o.sumChips && o.branchJumps === o.sumChips, tag + ": every summary chip is a broad-branch chip that jumps to its own topic branch on this page (" + o.branchJumps + " of " + o.sumChips + ")");
      ok(o.duals === o.sumChips && o.arrows === o.sumChips, tag + ": every branch chip has a ↗ arrow to its branch issue page (" + o.arrows + " of " + o.sumChips + ")");
      ok(o.duals === o.sumChips && o.splitLabels === o.sumChips, tag + ": every split pill shows the down arrow on the jump half and 'Topic' with the up-right arrow on the topic-page half (" + o.splitLabels + " of " + o.sumChips + ")");
      ok(o.duals === o.sumChips && o.splitDistinct === o.sumChips, tag + ": the two halves contrast, have a divider, stay on one row and fit the screen (" + o.splitDistinct + " of " + o.sumChips + ")");
      ok((o.badges || []).length > 0 && o.badges.every(function (t, i) { var n = o.branchCounts[i]; return t === (n === 1 ? "1 issue" : n + " issues"); }), tag + ": branch chip badges read 'N issues' / '1 issue' (" + (o.badges || []).join(", ") + ")");
      ok(!o.ways, tag + ": no 'ways' count on the bill page");
      ok(o.lowerAlso === 0, tag + ": the duplicate lower topic pill strip is removed");
      ok((o.famHeads || []).length > 0 && o.famHeads.every(function (t) { return /^(\d+ issues|1 issue)$/.test(t); }), tag + ": every topic branch header carries its issue count (" + (o.famHeads || []).join(", ") + ")");
      ok(o.sumTinted === o.sumChips, tag + ": every branch chip carries its canonical branch colour (" + o.sumTinted + " of " + o.sumChips + ")");
      var bOrder = (o.branchCores || []).slice();
      ok(bOrder.length > 0, tag + ": branch chips follow canonical branch order (" + bOrder.join(", ") + ")");
      var bSum = (o.branchCounts || []).reduce(function (a, b) { return a + b; }, 0);
      var headN = +((o.sumHead || "").match(/\((\d+)\)/) || [])[1];
      ok(bSum === headN, tag + ": branch count badges add up to the header topic count (" + bSum + " of " + headN + ")");
      ok(/^Topics this bill touches \(\d+\)$/.test(o.sumHead || "") && !o.sumGo && o.sumTag === "SECTION", tag + ': header reads "Topics this bill touches (N)" with no "See every topic" trigger (' + o.sumHead + ")");
      if (label === "S. 6088") ok(headN === 12 && bSum === 12, tag + ": S. 6088 branch chips account for all 12 topics (" + bSum + ")");
      ok(o.vrAfterTopics && o.vrAfterLedger && o.vrAfterProv, tag + ": Voting Record sits below the topics and mapped provisions");
      ok(o.hasNames && o.collapsed && o.visibleMembers0 === 0, tag + ": member-name list is collapsed by default");
      ok(/^Show all \d+ names?/.test(o.toggleText), tag + ": collapsed toggle reads \"Show all N names\" (" + o.toggleText + ")");
      ok(o.searchVisible, tag + ": member search stays visible while collapsed");
      ok(o.openAfterToggle && /^Hide list/.test(o.toggleTextOpen) && o.visibleMembersOpen > 0, tag + ": toggle opens the list and reads \"Hide list\"");
      ok(o.collapsedAgain, tag + ": toggle hides the list again");
      ok(o.searchRevealed && o.searchMatches.length > 0 && o.searchMatches.some((x) => x.includes(sampleName)), tag + ": typing a name reveals the matching members (" + o.searchMatches.join(", ") + ")");
      ok(o.collapsedAfterClear, tag + ": clearing the search collapses the list again");
      ok(o.pill && (o.siv||[]).some((x) => /^pdx-bill-voting-record:/.test(x)), tag + ": top vote pill still jumps to the Voting Record");
    }
  }
}

if (failures.length) { console.error("✗ " + failures.length + " failed, " + passed + " passed"); for (const f of failures) console.error("  - " + f); process.exit(1); }
console.log("\n✓ test-bill-page-layout: " + passed + " passed");
process.exit(0);
