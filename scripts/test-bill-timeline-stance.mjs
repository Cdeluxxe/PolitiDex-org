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
section("3 · yea_opposes inversion, mixed, both sides, unmapped");
// ═════════════════════════════════════════════════════════════════════════════
{
  // No stored bill is both yea_opposes-only and vetoed, so the inversion is
  // checked on the rules, including a veto.
  const o = S.consensusDirection([{ key: "x", d: "o" }]);
  eq(S.stanceOf(S.stepMotion("Vetoed by the President"), o), "support", "yea_opposes: veto → green");
  eq(S.stanceOf(S.stepMotion("Passed the House"), o), "oppose", "yea_opposes: passage → red");
  eq(S.stanceOf(S.statusMotion("enacted", "Enacted — became law"), o), "oppose", "yea_opposes: enacted → red");
  eq(S.stanceOf(S.stepMotion("Introduced in the House"), o), "neutral", "yea_opposes: introduced → gray");

  const p = await page("/b/119/H.R.%208352");
  const m = DOCS["119|H.R. 8352"].m || [];
  ok(m.some((x) => x.d === "o") && !m.some((x) => x.d === "s") && !m.some((x) => x.b), "H.R. 8352 is mapped only to yea_opposes topics");
  const st = steps(p.body);
  for (const s of st.filter((x) => /^Passed/.test(x.stage))) eq(s.stance, "oppose", `H.R. 8352 (yea_opposes) "${s.stage}" → red`);
  ok(st.some((x) => /^Passed/.test(x.stage)), "H.R. 8352 has passage steps");
  eq((statusOf(p.body) || {}).stance, "oppose", "H.R. 8352 (yea_opposes) enacted status → red");
  for (const s of st.filter((x) => x.motion === 0)) eq(s.stance, "neutral", `H.R. 8352 "${s.stage}" → gray`);

  const mixedKey = Object.keys(DOCS).find((k) => {
    const mm = DOCS[k].m || [];
    return mm.some((x) => x.d === "s") && mm.some((x) => x.d === "o") && !mm.some((x) => x.b) && (DOCS[k].h || []).length;
  });
  ok(!!mixedKey, "a mixed-direction bill exists");
  for (const k of ["119|S. 5653", mixedKey].filter(Boolean)) {
    const d = DOCS[k];
    const q = await page(`/b/${encodeURIComponent(d.s)}/${encodeURIComponent(d.n)}`);
    const rows = steps(q.body);
    ok(rows.length > 0, `${k}: history rows printed`);
    ok(rows.every((x) => x.stance === "neutral"), `${k}: every timeline step is neutral gray (${rows.map((x) => x.stance).join(",")})`);
    const s2 = statusOf(q.body);
    if (s2) eq(s2.stance, "neutral", `${k}: status is neutral gray`);
    ok(!/data-pdx-bill-stance-legend/.test(q.body), `${k}: no colour legend when there is no direction`);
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
    ok(rows.length > 0 && rows.every((x) => x.stance === "neutral"), `${un}: unmapped bill timeline is neutral gray`);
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
      ok(passedRows(out["0"]).every((x) => /=neutral$/.test(x)), `no hash: S. 5653 passage rows gray (${passedRows(out["0"]).join(", ")})`);
      ok(passedRows(out["1#pdx-topic-lands_energy"]).length > 0 && passedRows(out["1#pdx-topic-lands_energy"]).every((x) => /=support$/.test(x)),
        `#pdx-topic-lands_energy (s): passage rows green (${passedRows(out["1#pdx-topic-lands_energy"]).join(", ")})`);
      ok(passedRows(out["2#pdx-topic-judicial_check"]).every((x) => /=oppose$/.test(x)),
        `#pdx-topic-judicial_check (o): passage rows red (${passedRows(out["2#pdx-topic-judicial_check"]).join(", ")})`);
      ok(passedRows(out["3#pdx-topic-tribal_consultation"]).every((x) => /=neutral$/.test(x)),
        `#pdx-topic-tribal_consultation (both sides): passage rows gray (${passedRows(out["3#pdx-topic-tribal_consultation"]).join(", ")})`);
      ok(passedRows(out["4"]).every((x) => /=neutral$/.test(x)), "clearing the hash restores the overall gray");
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
  const colour = (label, stage, issues) => ctx.tlStance(ctx.tlStepMotion(label, stage), ctx.tlConsensus(issues));
  eq(colour("Introduced", "introduced", hr185), "neutral", "panel H.R. 185 Introduced gray");
  eq(colour("Passed House", "passed_house", hr185), "support", "panel H.R. 185 Passed House green");
  eq(colour("Passed Senate", "passed_senate", hr185), "support", "panel H.R. 185 Passed Senate green");
  eq(colour("To the President", "to_president", hr185), "neutral", "panel H.R. 185 to the President gray");
  eq(colour("Vetoed", "vetoed", hr185), "oppose", "panel H.R. 185 Vetoed red");
  eq(colour("Veto overridden", "veto_overridden", hr185), "support", "panel H.R. 185 Veto overridden green");
  eq(colour("Enacted", "enacted", hr185), "support", "panel H.R. 185 Enacted green");
  const opp = [{ issueKey: "x", supportMeaning: "yea_opposes" }];
  eq(colour("Vetoed", "vetoed", opp), "support", "panel yea_opposes Vetoed green");
  eq(colour("Passed House", "passed_house", opp), "oppose", "panel yea_opposes Passed House red");
  eq(colour("Passed House", "passed_house", hr185.concat(opp)), "neutral", "panel mixed topics gray");
  eq(colour("Passed House", "passed_house", [{ issueKey: "tribal_consultation", supportMeaning: "yea_supports" }, { issueKey: "tribal_consultation", supportMeaning: "yea_opposes" }]), "neutral", "panel both-sides topic gray");
  eq(colour("Passed House", "passed_house", []), "neutral", "panel unmapped gray");
  eq(colour("Passed House", "passed_house", [{ issueKey: "war_powers", supportMeaning: "yea_supports" }]), "neutral", "panel no-pole topic has no side");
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
    ok(/IN PLAIN ENGLISH/.test(texts) && /RECORDED VOTES/.test(texts) && /TOPICS THIS BILL TOUCHES/.test(texts) && /ENACTED — BECAME LAW/.test(texts), "Bill Snapshot draws status, summary, votes and topics");
    ok(!/WHAT'S IN IT/.test(texts), "Bill Snapshot does not draw a What's in it list");
    ok(texts.includes("politidex.fyi/b/119/H.R. 185"), "Bill Snapshot footer is the bill page address");
  }
  const empty = RIMG.billPayloadFromDetail({ measure: hr185Detail.measure, provisions: [], issues: [] });
  ok(empty && empty.snapshot === true && !empty.summary && !empty.tallies.length && !empty.topics.length, "a bill with no provisions, summary, vote or topic yields an empty snapshot, which payloadFor turns into the link-only fallback");
}

console.log("");
if (failures.length) {
  console.log(`✗ bill timeline stance: ${failures.length} failure(s), ${passed} passed`);
  for (const f of failures) console.log(`  · ${f}`);
  process.exit(1);
}
console.log(`✓ bill timeline stance: ${passed} assertions passed`);
