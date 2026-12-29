#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-bill-timeline-stance.mjs — stance-direction colours on bill timelines,
// and one bill page layout for mapped and unmapped bills
// ─────────────────────────────────────────────────────────────────────────────
//   1. The pure rules (netlify/lib/bill-timeline-stance.mjs).
//   2. H.R. 185 on its /b/ page: Introduced / Presented gray, passage and both
//      veto overrides green, the presidential veto red, Enacted green.
//   3. yea_opposes inversion, mixed / both-sides (S. 5653) and unmapped → gray.
//   4. #pdx-topic-<key> recolouring, run in headless Chrome on the rendered page.
//   5. The bill panel timeline (bill-detail.js) assigns the same colours.
//   6. Unmapped bills keep the "Every topic this act touches" section with the
//      honest empty-state note; mapped bills are unchanged there.
//
//   node scripts/test-bill-timeline-stance.mjs
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const section = (t) => console.log(`\n   ── ${t}`);

const S = await import(pathToFileURL(join(ROOT, "netlify/lib/bill-timeline-stance.mjs")).href);
const outDir = mkdtempSync(join(tmpdir(), "bill-stance-"));
execFileSync(join(ROOT, "node_modules/.bin/esbuild"),
  [join(ROOT, "netlify/edge-functions/share-preview.ts"), "--bundle", "--platform=node", "--format=esm", `--outfile=${join(outDir, "sp.mjs")}`, "--log-level=error"],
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
const unesc = (s) => String(s).replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
function steps(body) {
  return [...body.matchAll(/<li data-pdx-bill-step data-pdx-motion="(-?\d)" data-pdx-stance="(\w+)">(?:<time[^>]*>[^<]*<\/time> )?<b>([^<]*)<\/b>/g)]
    .map((m) => ({ motion: Number(m[1]), stance: m[2], stage: unesc(m[3]) }));
}
function statusOf(body) {
  const m = /<p class="pdx-bill-status"[^>]*data-pdx-motion="(-?\d)" data-pdx-stance="(\w+)"/.exec(body);
  return m ? { motion: Number(m[1]), stance: m[2] } : null;
}
const DOCS = JSON.parse(R("db/bill-docs.json")).docs;

// ═════════════════════════════════════════════════════════════════════════════
section("1 · the pure rules");
// ═════════════════════════════════════════════════════════════════════════════
for (const s of ["Introduced in the House", "Presented to the President", "Referred to committee", "Reported from Senate committee", "H.R. 2347 — Sent to the President"])
  eq(S.stepMotion(s), 0, `${s}: neither advances nor blocks`);
for (const s of ["Passed the House", "Passed the Senate", "Veto override passed the House", "Veto override passed the Senate", "Signed by the President", "Became law", "H.R. 2347 — Passed the Senate"])
  eq(S.stepMotion(s), 1, `${s}: advances`);
for (const s of ["Vetoed by the President", "Vetoed by the Governor", "Failed on the House floor", "Died when the sitting ended", "Filed without passage"])
  eq(S.stepMotion(s), -1, `${s}: blocks`);
eq(S.stanceOf(1, "s"), "support", "advance on yea_supports → support");
eq(S.stanceOf(-1, "s"), "oppose", "block on yea_supports → oppose");
eq(S.stanceOf(1, "o"), "oppose", "advance on yea_opposes → oppose");
eq(S.stanceOf(-1, "o"), "support", "block (veto) on yea_opposes → support");
eq(S.stanceOf(0, "s"), "neutral", "non-directional step → neutral");
eq(S.stanceOf(1, ""), "neutral", "no direction → neutral");
eq(S.billMotionStance(1), "support", "whole-bill motion +1 → support (green)");
eq(S.billMotionStance(-1), "oppose", "whole-bill motion -1 → oppose (red)");
eq(S.billMotionStance(0), "neutral", "whole-bill motion 0 → neutral");
eq(S.stanceOf(1, "bill"), "support", "stanceOf(+1, 'bill') → support (green)");
eq(S.stanceOf(-1, "bill"), "oppose", "stanceOf(-1, 'bill') → oppose (red)");
eq(S.stanceOf(0, "bill"), "neutral", "stanceOf(0, 'bill') → neutral");
eq(S.stanceOf(1), "support", "stanceOf(+1) defaults to whole-bill motion → support");
eq(S.consensusDirection([{ key: "a", d: "s" }, { key: "b", d: "s" }, { key: "c" }]), "s", "all s → s");
eq(S.consensusDirection([{ key: "a", d: "o" }, { key: "b", d: "o" }]), "o", "all o → o");
eq(S.consensusDirection([{ key: "a", d: "s" }, { key: "b", d: "o" }]), "", "mixed → neutral");
eq(S.consensusDirection([{ key: "a", d: "s", b: true }]), "", "both sides → neutral");
eq(S.consensusDirection([]), "", "unmapped → neutral");
eq(S.consensusDirection([{ key: "a", d: "s" }, { key: "b", d: "o" }], "b"), "o", "topic context reads that topic only");
eq(S.consensusDirection([{ key: "a", d: "s", b: true }, { key: "c", d: "s" }], "a"), "", "topic context on a both-sides topic → neutral");
eq(S.statusMotion("enacted", "Enacted — became law"), 1, "enacted status advances");
eq(S.statusMotion("vetoed", "Failed — vetoed"), -1, "vetoed status blocks");
eq(S.statusMotion("pending", "Pending — no final action yet"), 0, "pending status neither");

// ═════════════════════════════════════════════════════════════════════════════
section("2 · H.R. 185");
// ═════════════════════════════════════════════════════════════════════════════
{
  const p = await page("/b/119/H.R.%20185");
  eq(p.status, 200, "H.R. 185 answers 200");
  const st = steps(p.body);
  eq(st.length, DOCS["119|H.R. 185"].h.length, "every H.R. 185 history row is still printed");
  const want = {
    "Introduced in the House": "neutral",
    "Passed the House": "support",
    "Passed the Senate": "support",
    "Presented to the President": "neutral",
    "Vetoed by the President": "oppose",
    "Veto override passed the House": "support",
    "Veto override passed the Senate": "support",
  };
  for (const [stage, colour] of Object.entries(want)) {
    const row = st.find((x) => x.stage === stage);
    ok(!!row, `H.R. 185 has the step "${stage}"`);
    if (row) eq(row.stance, colour, `H.R. 185 "${stage}"`);
  }
  const status = statusOf(p.body);
  ok(!!status, "H.R. 185 status pill carries a stance");
  if (status) eq(status.stance, "support", "H.R. 185 Enacted status");
  ok(/data-pdx-bill-status="enacted"/.test(p.body), "H.R. 185 status is enacted");
  ok(/data-pdx-bill-stance-legend/.test(p.body), "H.R. 185 shows the colour legend");
  ok(/<link rel="canonical" href="https:\/\/politidex\.fyi\/b\/119\/H\.R\.%20185"/.test(p.html), "H.R. 185 canonical unchanged");
  ok(/property="og:title"/.test(p.html), "H.R. 185 keeps its OG tags");
}

// ═════════════════════════════════════════════════════════════════════════════
section("3 · whole-bill motion on mixed (H.R. 11270), yea_opposes, both-sides & unmapped");
// ═════════════════════════════════════════════════════════════════════════════
{
  // Topic-context inversion rule still works when a specific topic dir is passed.
  const o = S.consensusDirection([{ key: "x", d: "o" }]);
  eq(S.stanceOf(S.stepMotion("Vetoed by the President"), o), "support", "topic yea_opposes: veto → green");
  eq(S.stanceOf(S.stepMotion("Passed the House"), o), "oppose", "topic yea_opposes: passage → red");
  eq(S.stanceOf(S.statusMotion("enacted", "Enacted — became law"), o), "oppose", "topic yea_opposes: enacted → red");
  eq(S.stanceOf(S.stepMotion("Introduced in the House"), o), "neutral", "topic yea_opposes: introduced → gray");

  // Whole-bill view on H.R. 11270 (mixed directions: yea_supports + yea_opposes):
  // History timeline signals the bill's own progress (Passed House → green, Introduced → neutral).
  const hr11270 = await page("/b/119/H.R.%2011270");
  eq(hr11270.status, 200, "H.R. 11270 answers 200");
  const st11270 = steps(hr11270.body);
  const intro11270 = st11270.find((x) => /Introduced/i.test(x.stage));
  const pass11270 = st11270.find((x) => /Passed the House/i.test(x.stage));
  ok(!!intro11270 && intro11270.stance === "neutral", "H.R. 11270 Introduced → neutral");
  ok(!!pass11270 && pass11270.stance === "support", "H.R. 11270 Passed the House → green (motion-based)");
  eq((statusOf(hr11270.body) || {}).stance, "support", "H.R. 11270 status pill → green (motion-based)");
  ok(/data-pdx-bill-stance-legend data-pdx-legend-mode="bill"/.test(hr11270.body), "H.R. 11270 shows whole-bill motion legend");

  // Whole-bill view on yea_opposes-only bill (H.R. 8352), both-sides bill (S. 5653),
  // and unmapped bills: all follow whole-bill motion (motion > 0 green, < 0 red, 0 neutral).
  for (const k of ["119|H.R. 8352", "119|S. 5653"]) {
    const d = DOCS[k];
    const q = await page(`/b/${encodeURIComponent(d.s)}/${encodeURIComponent(d.n)}`);
    const rows = steps(q.body);
    ok(rows.length > 0, `${k}: history rows printed`);
    for (const r of rows) {
      const want = r.motion > 0 ? "support" : r.motion < 0 ? "oppose" : "neutral";
      eq(r.stance, want, `${k} "${r.stage}" (motion ${r.motion}) → ${want}`);
    }
    const s2 = statusOf(q.body);
    if (s2) {
      const wantSt = s2.motion > 0 ? "support" : s2.motion < 0 ? "oppose" : "neutral";
      eq(s2.stance, wantSt, `${k}: status pill follows whole-bill motion (${wantSt})`);
    }
    ok(/data-pdx-bill-stance-legend/.test(q.body), `${k}: shows whole-bill motion legend`);
  }
  ok((DOCS["119|S. 5653"].m || []).some((x) => x.b), "S. 5653 carries both-sides topics");
  const sb = await page("/b/119/S.%205653");
  ok(/tribal_consultation:b/.test(sb.body), "S. 5653 marks tribal consultation as both sides for topic recolouring");

  const un = Object.keys(DOCS).find((k) => !(DOCS[k].m || []).length && (DOCS[k].h || []).length);
  ok(!!un, "an unmapped bill with a history exists");
  if (un) {
    const d = DOCS[un];
    const q = await page(`/b/${encodeURIComponent(d.s)}/${encodeURIComponent(d.n)}`);
    const rows = steps(q.body);
    ok(rows.length > 0 && rows.every((r) => r.stance === (r.motion > 0 ? "support" : r.motion < 0 ? "oppose" : "neutral")),
      `${un}: unmapped bill timeline follows whole-bill motion`);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
section("4 · #pdx-topic-<key> recolouring (headless Chrome)");
// ═════════════════════════════════════════════════════════════════════════════
{
  const chrome = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((c) => { try { readFileSync(c); return true; } catch { return false; } });
  ok(!!chrome, "a Chrome binary is available");
  if (chrome) {
    // S. 5653 is mixed overall (gray). Its topics: judicial_check o, lands_energy s,
    // tribal_consultation both sides.
    const p = await page("/b/119/S.%205653");
    // Scripts other than the recolour block would fetch; keep only inline scripts
    // and drop the deferred external ones.
    const html = p.html.replace(/<script\b[^>]*\bsrc=[^>]*><\/script>/g, "");
    const probe = `<script>window.addEventListener('load', function () { setTimeout(function () {
      var out = {};
      ['', '#pdx-topic-lands_energy', '#pdx-topic-judicial_check', '#pdx-topic-tribal_consultation', ''].forEach(function (h, i) {
        history.replaceState(null, '', location.pathname + h); window.PDXBillStanceRecolor();
        out[i + h] = [].map.call(document.querySelectorAll('[data-pdx-bill-step]'), function (li) {
          return (li.querySelector('b') || {}).textContent + '=' + li.getAttribute('data-pdx-stance'); }).join(' | ');
      });
      document.title = 'RESULT' + JSON.stringify(out);
    }, 50); });</script>`;
    const f = join(outDir, "s5653.html");
    writeFileSync(f, html.replace("</body>", probe + "</body>"));
    let dom = "";
    try {
      dom = execFileSync(chrome, ["--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--virtual-time-budget=3000", "--dump-dom", pathToFileURL(f).href],
        { encoding: "utf8", maxBuffer: 64 << 20, stdio: ["ignore", "pipe", "ignore"] });
    } catch (e) { dom = String(e.stdout || ""); }
    const m = /<title>RESULT([\s\S]*?)<\/title>/.exec(dom);
    ok(!!m, "the recolour probe ran");
    if (m) {
      const out = JSON.parse(unesc(m[1]));
      const passedRows = (s) => s.split(" | ").filter((x) => /Passed the (House|Senate)|Became law/.test(x.split("=")[0]));
      ok(passedRows(out["0"]).length > 0 && passedRows(out["0"]).every((x) => /=support$/.test(x)), `no hash: S. 5653 passage rows green by whole-bill motion (${passedRows(out["0"]).join(", ")})`);
      ok(passedRows(out["1#pdx-topic-lands_energy"]).length > 0 && passedRows(out["1#pdx-topic-lands_energy"]).every((x) => /=support$/.test(x)),
        `#pdx-topic-lands_energy (s): passage rows green (${passedRows(out["1#pdx-topic-lands_energy"]).join(", ")})`);
      ok(passedRows(out["2#pdx-topic-judicial_check"]).every((x) => /=oppose$/.test(x)),
        `#pdx-topic-judicial_check (o): passage rows red (${passedRows(out["2#pdx-topic-judicial_check"]).join(", ")})`);
      ok(passedRows(out["3#pdx-topic-tribal_consultation"]).every((x) => /=neutral$/.test(x)),
        `#pdx-topic-tribal_consultation (both sides): passage rows gray (${passedRows(out["3#pdx-topic-tribal_consultation"]).join(", ")})`);
      ok(passedRows(out["4"]).length > 0 && passedRows(out["4"]).every((x) => /=support$/.test(x)), "clearing the hash restores whole-bill green");
      const intro = (s) => s.split(" | ").filter((x) => /Introduced/.test(x.split("=")[0]));
      ok(intro(out["1#pdx-topic-lands_energy"]).every((x) => /=neutral$/.test(x)), "topic context leaves Introduced gray");
    }
  }
}

// ═════════════════════════════════════════════════════════════════════════════
section("5 · the bill panel timeline (bill-detail.js)");
// ═════════════════════════════════════════════════════════════════════════════
{
  const src = R("bill-detail.js");
  const a = src.indexOf("  // ── STANCE-DIRECTION COLOURS ON THE TIMELINE");
  const b = src.indexOf("  function tlRowHtml(it, issues) {");
  ok(a > 0 && b > a, "panel stance helpers found");
  const ctx = { window: {} };
  vm.runInNewContext(src.slice(a, b) + "\nthis.tlStepMotion = tlStepMotion; this.tlConsensus = tlConsensus; this.tlStance = tlStance; this.tlStanceAttrs = tlStanceAttrs;", ctx);
  const hr185 = [{ issueKey: "epstein_files_transparency", supportMeaning: "yea_supports" }, { issueKey: "gov_transparency", supportMeaning: "yea_supports" }];
  const colour = (label, stage) => ctx.tlStance(ctx.tlStepMotion(label, stage), "bill");
  eq(colour("Introduced", "introduced"), "neutral", "panel Introduced gray");
  eq(colour("Passed House", "passed_house"), "support", "panel Passed House green");
  eq(colour("Passed Senate", "passed_senate"), "support", "panel Passed Senate green");
  eq(colour("To the President", "to_president"), "neutral", "panel to the President gray");
  eq(colour("Vetoed", "vetoed"), "oppose", "panel Vetoed red");
  eq(colour("Veto overridden", "veto_overridden"), "support", "panel Veto overridden green");
  eq(colour("Enacted", "enacted"), "support", "panel Enacted green");
  const attrOf = (label, stage) => ctx.tlStanceAttrs(ctx.tlStepMotion(label, stage)).attr;
  ok(attrOf("Passed House", "passed_house").includes('data-bd-stance="support"'), "panel tlStanceAttrs Passed House → green");
  ok(attrOf("Vetoed", "vetoed").includes('data-bd-stance="oppose"'), "panel tlStanceAttrs Vetoed → red");
  ok(attrOf("Introduced", "introduced").includes('data-bd-stance="neutral"'), "panel tlStanceAttrs Introduced → neutral");
  ok(/data-bd-tl-step' \+ ss\.attr/.test(src) && /bd-tl-roll"' \+ rs\.attr/.test(src), "panel timeline rows and roll-call rows carry the stance attributes");
  {
    const np = /var _RD_NO_POLE = \{([\s\S]*?)\};/.exec(R("stance-helpers.js"));
    const want = [...(np ? np[1].replace(/\/\/.*$/gm, "") : "").matchAll(/([A-Za-z0-9_]+)\s*:/g)].map((x) => x[1]).sort().join(",");
    const mine = /var TL_NO_POLE = \{([\s\S]*?)\};/.exec(src);
    const got = [...(mine ? mine[1] : "").matchAll(/([A-Za-z0-9_]+)\s*:/g)].map((x) => x[1]).sort().join(",");
    eq(got, want, "panel no-pole list equals stance-helpers.js _RD_NO_POLE");
  }
  ok(/data-bd-stance="support"\] \.bd-tl-dot\{background:#4ade80/.test(src) && /data-bd-stance="oppose"\] \.bd-tl-dot\{background:#f87171/.test(src), "panel dots are green / red by stance");
}

// ═════════════════════════════════════════════════════════════════════════════
section("6 · one layout for mapped and unmapped bills");
// ═════════════════════════════════════════════════════════════════════════════
{
  const order = (body) => [...body.matchAll(/<(?:p|header|section) class="(pdx-bill-[a-z-]+)[ "]/g)].map((m) => m[1])
    .filter((c) => ["pdx-bill-status", "pdx-bill-head", "pdx-bill-origin", "pdx-bill-sponsors", "pdx-bill-history", "pdx-bill-also", "pdx-bill-topics", "pdx-bill-issues"].includes(c));
  const unmapped = Object.keys(DOCS).filter((k) => !(DOCS[k].m || []).length && DOCS[k].st).slice(0, 5);
  ok(unmapped.length > 0, "unmapped bills exist");
  for (const k of unmapped) {
    const d = DOCS[k];
    const q = await page(`/b/${encodeURIComponent(d.s)}/${encodeURIComponent(d.n)}`);
    ok(/<section class="pdx-bill-issues pdx-bill-topics-one" data-pdx-bill-issues data-pdx-bill-issues-none data-pdx-bill-topics-one><h2>Every topic this bill touches<\/h2><p class="pdx-bill-issues-none">No topics are mapped to this bill yet\.<\/p><\/section>/.test(q.body),
      `${k}: unmapped bill keeps the topics section with the empty-state note`);
    const o = order(q.body);
    ok(o.indexOf("pdx-bill-issues") > o.indexOf("pdx-bill-history"), `${k}: the topics section sits after History, as on mapped bills (${o.join(" > ")})`);
  }
  const mapped = await page("/b/119/H.R.%20185");
  ok(/<section class="pdx-bill-issues pdx-bill-topics-one" data-pdx-bill-issues data-pdx-bill-topics-one><h2>Every topic this bill touches<\/h2>/.test(mapped.body), "H.R. 185 (mapped) still lists its topics");
  ok(!/data-pdx-bill-issues-none/.test(mapped.body), "H.R. 185 shows no empty-state note");
  ok(/\.pdx-bill-issues-none \{/.test(BILL_HTML), "bill.html styles the empty-state note");
  const mo = order(mapped.body), uo = order((await page(`/b/${encodeURIComponent(DOCS[unmapped[0]].s)}/${encodeURIComponent(DOCS[unmapped[0]].n)}`)).body);
  eq(uo.filter((c) => mo.includes(c)).join(">"), mo.filter((c) => uo.includes(c)).join(">"), "mapped and unmapped bills share the same section order");
}


// ═════════════════════════════════════════════════════════════════════════════
section("7 · masthead, At-a-Glance roll-call strip, meta strip & vote pills");
// ═════════════════════════════════════════════════════════════════════════════
{
  const p = await page("/b/119/H.R.%20185");
  ok(/<p class="pdx-bill-docket" data-pdx-bill-docket>119th Congress · U\.S\. House of Representatives · H\.R\. 185<\/p>/.test(p.body),
    "H.R. 185 masthead carries the official legislative docket bar");
  ok(/data-pdx-bill-glance/.test(p.body), "H.R. 185 masthead includes the At-a-Glance vote strip");
  ok(/data-chamber="house"[^>]*>.*?<strong class="pdx-bill-glance-v">415\u20135<\/strong>/.test(p.body), "H.R. 185 glance strip shows House 415–5");
  ok(/data-chamber="senate"[^>]*>.*?<strong class="pdx-bill-glance-v">98\u20131<\/strong>/.test(p.body), "H.R. 185 glance strip shows Senate 98–1");
  ok(/<div class="pdx-bill-meta" data-pdx-bill-meta>/.test(p.body), "H.R. 185 groups Origin and Sponsors into the compact meta strip");
  const pills = [...p.body.matchAll(/<span class="pdx-bill-vote-pill" data-pdx-vote-pill>([^<]+)<\/span>/g)].map((m) => m[1]);
  eq(pills.join(","), "419\u20134,415\u20135,98\u20131", "H.R. 185 timeline pulls 419–4, 415–5, and 98–1 out into vote pills");
}

// ═════════════════════════════════════════════════════════════════════════════
section("8 · Show full timeline toggle actually expands & collapses (headless Chrome)");
// ═════════════════════════════════════════════════════════════════════════════
{
  const chrome = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((c) => { try { readFileSync(c); return true; } catch { return false; } });
  if (chrome) {
    const p = await page("/b/119/H.R.%20185");
    const html = p.html.replace(/<script\b[^>]*\bsrc=[^>]*><\/script>/g, "");
    const probe = `<script>window.addEventListener('load', function () { setTimeout(function () {
      var sec = document.querySelector('[data-pdx-bill-history]');
      var early = sec.querySelector('[data-pdx-bill-hx-early]');
      var full = sec.querySelector('[data-pdx-bill-hx-full]');
      var sum = full.querySelector('summary');
      var snap = function () {
        return {
          display: getComputedStyle(early).display,
          openAttr: sec.getAttribute('data-pdx-bill-hx-open'),
          detailsOpen: !!full.open,
          label: sum.textContent.trim()
        };
      };
      var before = snap();
      sum.click();
      setTimeout(function () {
        var expanded = snap();
        sum.click();
        setTimeout(function () {
          var collapsed = snap();
          document.title = 'TOGGLE' + JSON.stringify({ before: before, expanded: expanded, collapsed: collapsed });
        }, 40);
      }, 40);
    }, 50); });</script>`;
    const f = join(outDir, "hr185-toggle.html");
    writeFileSync(f, html.replace("</body>", probe + "</body>"));
    let dom = "";
    try {
      dom = execFileSync(chrome, ["--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--virtual-time-budget=3000", "--dump-dom", pathToFileURL(f).href],
        { encoding: "utf8", maxBuffer: 64 << 20, stdio: ["ignore", "pipe", "ignore"] });
    } catch (e) { dom = String(e.stdout || ""); }
    const m = /<title>TOGGLE([\s\S]*?)<\/title>/.exec(dom);
    ok(!!m, "the timeline toggle probe ran on H.R. 185");
    if (m) {
      const r = JSON.parse(unesc(m[1]));
      eq(r.before.display, "none", "before click: earlier milestones are hidden");
      ok(r.expanded.display !== "none", "after click: earlier milestones actually expand (" + r.expanded.display + ")");
      eq(r.expanded.openAttr, "1", "after click: data-pdx-bill-hx-open is 1");
      eq(r.expanded.label, "Show milestones only", "after click: button label flips to Show milestones only");
      eq(r.collapsed.display, "none", "second click: earlier milestones collapse back to hidden");
      eq(r.collapsed.openAttr, "0", "second click: data-pdx-bill-hx-open returns to 0");
      ok(/^Show full timeline/.test(r.collapsed.label), "second click: button label flips back to Show full timeline");
    }
  }
}

// ═════════════════════════════════════════════════════════════════════════════
section("9 · Bill Share image fallback (share-record-image.js)");
// ═════════════════════════════════════════════════════════════════════════════
{
  const sriSrc = R("share-record-image.js");
  const ctx = { window: {}, document: { addEventListener() {}, querySelectorAll: () => [], getElementById: () => null }, navigator: {}, console, URL };
  ctx.window = ctx;
  vm.runInNewContext(sriSrc, ctx);
  const RIMG = ctx.PDXShareRecordImage;
  ok(!!(RIMG && typeof RIMG.billPayloadFromDetail === "function"), "share-record-image.js exports billPayloadFromDetail");
  const hr185Detail = {
    measure: {
      congress: 119,
      number: "H.R. 185",
      title: "Epstein Files Transparency Act II",
      status: "enacted",
      source: { url: "https://www.congress.gov/bill/119th-congress/house-bill/185", label: "Congress.gov" }
    },
    provisions: [],
    issues: [
      { issueKey: "epstein_files_transparency", supportMeaning: "yea_supports", rationale: "Lets state attorneys general, victims and members of Congress sue to enforce release of the Epstein files; became law over a veto." },
      { issueKey: "gov_transparency", supportMeaning: "yea_supports", rationale: "Lets state attorneys general, victims and members of Congress sue over withheld Epstein records; became law over a veto." }
    ],
    rollcalls: [
      { chamber: "senate", yeaCount: 98, nayCount: 1, procedural: false },
      { chamber: "house", yeaCount: 415, nayCount: 5, procedural: false }
    ]
  };
  const payload = RIMG.billPayloadFromDetail(hr185Detail);
  ok(!!payload && payload.snapshot === true, "H.R. 185 with 0 provisions gets the Bill Snapshot card (no topic-record 'What's in it' rows)");
  if (payload && payload.snapshot) {
    eq(payload.rows.length, 0, "Bill Snapshot carries no What's in it rows");
    eq(payload.topics.map((t) => t.key).join("|"), "epstein_files_transparency|gov_transparency", "Bill Snapshot lists the mapped topics");
    eq(payload.tallies.map((t) => t.chamber + " " + t.tally).join(" | "), "House 415\u20135 | Senate 98\u20131", "Bill Snapshot carries House 415-5 and Senate 98-1");
    const doc = JSON.parse(R("db/bill-docs.json")).docs["119|H.R. 185"];
    const full = RIMG.applyBillDoc(payload, doc, "119");
    eq(full.statusLabel, "Enacted — became law", "Bill Snapshot status badge uses the bill page's own status words");
    eq(full.statusGroup, "enacted", "Bill Snapshot status badge uses the page's enacted colour group");
    eq(full.summary, doc.m[0].l, "Bill Snapshot plain-English summary is the page's own topic line");
    eq(full.tallies.map((t) => t.chamber + " " + t.tally).join(" | "), "House 415\u20135 | Senate 98\u20131", "Bill Snapshot tallies match the page's At-a-Glance strip");
    const rec = RIMG.billRecord(full, "");
    ok(rec.snapshot === true, "normalized bill record keeps the snapshot flag");
    const texts = RIMG.plan(rec, (t, f) => t.length * (parseInt(/(\d+)px/.exec(f)[1], 10) * 0.42)).texts.join("\n");
    ok(/IN PLAIN ENGLISH/.test(texts) && /RECORDED VOTES/.test(texts) && /TOPICS THIS BILL TOUCHES/.test(texts) && /enacted — became law/i.test(texts), "Bill Snapshot draws status, summary, votes and topics");
    ok(!/WHAT'S IN IT/.test(texts), "Bill Snapshot does not draw a What's in it list");
    ok(texts.includes("politidex.fyi/b/119/H.R. 185"), "Bill Snapshot footer is the bill page address");
  }
  const empty = RIMG.billPayloadFromDetail({ measure: hr185Detail.measure, provisions: [], issues: [] });
  ok(empty && empty.snapshot === true && !empty.summary && !empty.tallies.length && !empty.topics.length, "a bill with no provisions, summary, vote or topic yields an empty snapshot, which payloadFor turns into the link-only fallback");
}

// ═════════════════════════════════════════════════════════════════════════════
section("10 · topic card section deep-links & visual divider");
// ═════════════════════════════════════════════════════════════════════════════
{
  const SL = await import(pathToFileURL(join(ROOT, "netlify/lib/bill-section-link.mjs")).href);
  const govUrl = "https://www.govinfo.gov/content/pkg/BILLS-119hr11270eh/html/BILLS-119hr11270eh.htm";
  eq(SL.isBillTextUrl(govUrl), true, "GovInfo HTML bill text URL detected");
  eq(SL.isBillTextUrl("https://www.congress.gov/bill/119th-congress/house-bill/11270/text"), true, "Congress.gov /text URL detected");
  eq(SL.isBillTextUrl("https://www.congress.gov/bill/119th-congress/house-bill/11270"), false, "Congress.gov overview URL is not text HTML");
  eq(SL.buildSectionDeepLink("", "Sec. 4102"), null, "never fabricates a URL when sourceUrl is missing");

  const cSec = SL.buildSectionDeepLink(govUrl, "Title IV, Sec. 4102. Sec. 4102 changes 7 U.S.C. 2013.");
  eq(cSec.ref, "Sec. 4102", "prefers Section over Title when both cited");
  eq(cSec.url, govUrl + "#:~:text=SEC.%204102.", "appends W3C text fragment for Sec. 4102");
  eq(SL.sourceLinkLabel(cSec.ref, cSec.isText), "Read Sec. 4102 in bill text", "text-URL label names cited section");

  const cTitle = SL.buildSectionDeepLink(govUrl, "Title VI (Rural Development). Title VI renews USDA loans.");
  eq(cTitle.ref, "Title VI", "extracts Title VI when no section is cited");
  eq(cTitle.url, govUrl + "#:~:text=TITLE%20VI", "appends W3C text fragment for Title VI");

  const cRange = SL.buildSectionDeepLink(govUrl, "Title XII, Secs. 12401-12404. Sec. 12401 has USDA share reports.");
  eq(cRange.ref, "Secs. 12401\u201312404", "formats section range with en-dash");
  eq(cRange.url, govUrl + "#:~:text=SEC.%2012401.", "deep-links to start of section range");

  const cSub = SL.buildSectionDeepLink(govUrl, "Title X, Sec. 10005(a). Changes hemp testing.");
  eq(cSub.ref, "Sec. 10005(a)", "keeps subsection in display label");
  eq(cSub.url, govUrl + "#:~:text=SEC.%2010005.", "anchors text fragment on base section number");

  const cGuard = SL.buildSectionDeepLink(govUrl, "Amends section 711 of the Pesticide Registration Improvement Act of 2022 and Title IX of the Education Amendments.");
  eq(cGuard.ref, "", "does not mistake amended statute sections/titles for bill sections");
  eq(cGuard.url, govUrl, "falls back cleanly to base text URL when no bill section is cited");

  const clauseUrl = "https://www.govinfo.gov/content/pkg/PLAW-119publ78/html/PLAW-119publ78.htm";
  const cClause = SL.buildSectionDeepLink(clauseUrl, "Disapproves D.C. Act 26-217 under section 602(c)(1) of the District of Columbia Home Rule Act.");
  eq(cClause.ref, "Resolving clause", "a single-clause joint resolution cites its resolving clause");
  eq(cClause.url, clauseUrl + "#:~:text=That%20the%20Congress%20disapproves", "deep-links to the operative words of that clause");

  const cOverview = SL.buildSectionDeepLink("https://www.congress.gov/bill/119th-congress/house-bill/29", "Section 2 establishes requirements.");
  eq(cOverview.url, "https://www.congress.gov/bill/119th-congress/house-bill/29", "does not append text fragment to non-text overview URL");
  eq(SL.sourceLinkLabel(cOverview.ref, cOverview.isText), "View official source (Sec. 2)", "non-text label says View official source");

  // Rendered H.R. 11270 page: all 26 topic cards have section deep-links + divider above All bills on ...
  const p = await page("/b/119/H.R.%2011270");
  const expectedFrags = [
    ["cannabis_reform", "SEC.%2010005.", "Read Sec. 10005(a) in bill text"],
    ["farm_programs", "TITLE%20I", "Read Title I in bill text"],
    ["rural_ag", "TITLE%20VI", "Read Title VI in bill text"],
    ["foreign_farmland_ownership", "SEC.%2012401.", "Read Secs. 12401\u201312404 in bill text"],
    ["pesticide_rules", "SEC.%2010204.", "Read Sec. 10204 in bill text"],
    ["snap_benefits", "SEC.%204102.", "Read Sec. 4102 in bill text"],
  ];
  for (const [key, frag, label] of expectedFrags) {
    ok(p.body.includes(`BILLS-119hr11270eh.htm#:~:text=${frag}`), `H.R. 11270 ${key}: deep-link fragment ${frag} present`);
    ok(p.body.includes(label), `H.R. 11270 ${key}: link label "${label}" present`);
  }
  const srcCount = (p.body.match(/data-pdx-bill-issue-src/g) || []).length;
  eq(srcCount, 26, "H.R. 11270 renders a source link on all 26 topic cards");
  const divCount = (p.body.match(/data-pdx-topic-divider/g) || []).length;
  eq(divCount, 26, "H.R. 11270 renders the topic-card divider on all 26 topic cards");
  ok(/\.pdx-bill-topic-counts\s*\{[^}]*border-top:\s*1px solid/.test(BILL_HTML), "bill.html styles the horizontal divider above All bills on [Topic]");

  // Rendered H.R. 185 page: both topic cards deep-link to Sec. 2 + have divider
  const p185 = await page("/b/119/H.R.%20185");
  ok(p185.body.includes("BILLS-119hr185enr.htm#:~:text=SEC.%202."), "H.R. 185 topic cards deep-link to SEC. 2.");
  eq((p185.body.match(/data-pdx-topic-divider/g) || []).length, 2, "H.R. 185 renders divider on both topic cards");
}


console.log("");
if (failures.length) {
  console.log(`✗ bill timeline stance: ${failures.length} failure(s), ${passed} passed`);
  for (const f of failures) console.log(`  · ${f}`);
  process.exit(1);
}