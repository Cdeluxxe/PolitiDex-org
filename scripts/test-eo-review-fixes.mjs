#!/usr/bin/env node
// PR #1993 review fixes: EO top "Topics this action touches" bar, EO
// "History — from the official record" timeline, "save act" search ranking,
// bill share card Core Topic tags from every mapped issue, and the
// "What's in it" pill / right-padding fixes.
//   node scripts/test-eo-review-fixes.mjs
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };

// ── 1 & 2 · EO page ─────────────────────────────────────────────────────────
const P = await import(join(ROOT, "netlify/lib/exec-action-page.mjs"));
const seed = JSON.parse(R("db/exec-action-seed.json"));
const idx = P.buildExecIndex(seed);
const issues = JSON.parse(R("db/share-index.json")).issues || {};
const body = (slug) => { const a = idx.bySlug.get(slug); if (!a) throw new Error("missing " + slug); return { a, html: P.renderExecBody(a, { issues }) }; };

for (const slug of ["eo-13813", "eo-14362", "eo-14193"]) {
  const { a, html } = body(slug);
  const head = html.indexOf("</header>");
  const bar = html.indexOf("data-pdx-exec-issue-summary");
  const hist = html.indexOf("data-pdx-exec-history");
  const every = html.indexOf("<h2>Every issue this action touches</h2>");
  const n = P.coreTopicGroups(a.issues || []).total;
  if (n) {
    ok(bar > head && bar < hist, slug + ": topics bar sits between the header and the history timeline");
    ok(!html.includes("What this action does") && !html.includes("data-pdx-exec-summary"), slug + ": redundant What this action does section is gone");
    ok(html.includes("Topics this action touches (" + n + ")"), slug + ": topics bar header counts the mapped issues (" + n + ")");
    const seg = html.slice(bar, html.indexOf("</section>", bar));
    const chips = [...seg.matchAll(/data-pdx-bill-branch-chip="([^"]+)"[^>]*data-pdx-bill-branch-n="(\d+)"/g)];
    ok(chips.length === P.coreTopicGroups(a.issues || []).groups.length, slug + ": one chip per Core Topic");
    ok(chips.reduce((s, c) => s + Number(c[2]), 0) === n, slug + ": chip counts add up to the mapped issues");
    ok(/pdx-bill-isum-branch[^>]*data-ic="on"[^>]*style="--pdx-ic:/.test(seg), slug + ": Core Topic chips carry their Core Topic colour");
    ok(chips.length > 0 && chips.every((c) => seg.includes('href="#pdx-core-' + c[1] + '"') && html.includes('id="pdx-core-' + c[1] + '"')), slug + ": each top chip jumps to its own Core Topic branch on this page");
    ok((seg.match(/class="pdx-exec-chip-out" href="\/i\//g) || []).length === chips.length, slug + ": each top chip has a small arrow link to the full issue page");
  }
  ok(hist > head && hist < every, slug + ": history timeline follows the header and precedes Every issue this action touches");
  ok(html.includes("<h2>History — from the official record</h2>"), slug + ": history heading matches the bill page wording");
  const hseg = html.slice(hist, html.indexOf("</section>", hist));
  ok(hseg.includes('class="pdx-bill-hx-main"') && (hseg.match(/data-pdx-bill-step/g) || []).length >= 2, slug + ": history is a vertical timeline of steps");
  if (a.actedAt) ok(hseg.includes('<time datetime="' + a.actedAt + '">'), slug + ": history shows the signed date");
  if (a.frCitation) ok(hseg.includes("Published in the Federal Register at " + a.frCitation), slug + ": history shows the Federal Register publication and citation " + a.frCitation);
}
{
  const { html } = body("eo-13813");
  const hseg = html.slice(html.indexOf("data-pdx-exec-history"));
  ok(/Rescinded[\s\S]{0,200}Executive Order 14009/.test(hseg), "eo-13813: history shows the rescission and the citing order EO 14009");
  const r = body("eo-13957");
  const hs = r.html.slice(r.html.indexOf("data-pdx-exec-history"));
  ok(/Reinstated[\s\S]{0,200}Executive Order 14171/.test(hs), "eo-13957: history shows the reinstatement by EO 14171");
  ok(/Amended[\s\S]{0,120}Executive Order 14410/.test(hs), "eo-13957: history shows the amendment by EO 14410");
  const dates = [...hs.matchAll(/<time datetime="(\d{4}-\d{2}-\d{2})"/g)].map((m) => m[1]);
  ok(dates.every((d, i) => i === 0 || dates[i - 1] <= d), "eo-13957: history milestones are in date order");
}
ok(R("exec.html").includes(".pdx-bill-history ol"), "exec.html carries the bill timeline styles");

// ── 3 · search ranking ──────────────────────────────────────────────────────
{
  const { ENGINE_FILES, makeSandbox } = await import(join(ROOT, "scripts/gen-hero-showcase.mjs"));
  const stub = () => {
    const set = new Set();
    const n = { id: "", className: "", innerHTML: "", textContent: "", value: "", tagName: "DIV", style: { setProperty() {}, removeProperty() {} }, dataset: {}, hidden: false, _attrs: {},
      classList: { add: (c) => set.add(c), remove: (c) => set.delete(c), contains: (c) => set.has(c), toggle() {} },
      setAttribute(k, v) { n._attrs[k] = String(v); }, getAttribute(k) { return k in n._attrs ? n._attrs[k] : null; }, removeAttribute(k) { delete n._attrs[k]; },
      focus() {}, blur() {}, scrollIntoView() {}, click() {}, addEventListener() {}, removeEventListener() {}, remove() {},
      appendChild: (c) => c, insertBefore: (c) => c, insertAdjacentHTML() {}, querySelector: () => null, querySelectorAll: () => [], closest: () => null, contains: () => true, matches: () => false,
      getBoundingClientRect: () => ({ top: 0, left: 0, width: 360, height: 400, bottom: 400, right: 360 }) };
    return n;
  };
  const w = makeSandbox();
  const panel = stub(), input = stub(), eye = stub(), clear = stub();
  input.tagName = "TEXTAREA";
  const ids = { "pdx-eye-panel": panel, "pdx-eye-input": input, "pdx-eye": eye, "pdx-eye-clear": clear };
  w.document.getElementById = (id) => ids[id] || null;
  w.history = { replaceState() {}, pushState() {} };
  w.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  w.addEventListener = () => {};
  const ctx = vm.createContext(w);
  for (const f of [...ENGINE_FILES, "pdx-issue-family.js", "issue-colors.js"]) vm.runInContext(R(f), ctx, { filename: f });
  w.PROFILES = w.CMP_DATA;
  w.PDXLazyData = { ensure: () => Promise.resolve(true), loaded: () => true, whenReady: (k, cb) => cb() };
  w._issueLabel = (k) => (w.ISSUE_MAP && w.ISSUE_MAP[k] && w.ISSUE_MAP[k].label) || "";
  w.PDXSaved = { list: () => [], has: () => false };
  w.PDXBills = { open: () => true };
  for (const f of ["bill-search-index.js", "bills-index.js"]) if (existsSync(join(ROOT, f))) { try { vm.runInContext(R(f), ctx, { filename: f }); } catch (e) {} }
  vm.runInContext(R("all-seeing-eye.js"), ctx, { filename: "all-seeing-eye.js" });
  w.PDXEye.rebuild();
  eye.classList.add("is-open");
  const search = (q) => { input.value = q; w.PDXEye.render(q); return panel.innerHTML || ""; };
  const pos = (html, s) => html.indexOf(s);
  for (const q of ["save act", "SAVE Act"]) {
    const html = search(q);
    const bills = pos(html, "Legislation &amp; Bills"), files = pos(html, "Issue files · the formal record");
    ok(bills >= 0 && (files < 0 || bills < files), '"' + q + '": Legislation & Bills is listed above Issue files');
    const first = /pdx-eye-item--bill"[^>]*data-number="([^"]+)"/.exec(html);
    ok(first && first[1] === "H.R. 22", '"' + q + '": H.R. 22 is the first bill row (got ' + (first && first[1]) + ")");
  }
  {
    const html = search("election");
    const bills = pos(html, "Legislation &amp; Bills"), files = pos(html, "Issue files · the formal record");
    ok(files >= 0 && (bills < 0 || files < bills), '"election": a one-word topic search still lists Issue files first');
  }
  {
    const html = search("H.R. 22");
    const bills = pos(html, "Legislation &amp; Bills"), files = pos(html, "Issue files · the formal record");
    ok(bills >= 0 && (files < 0 || bills < files), '"H.R. 22": a citation still leads with the bill');
  }
}

// ── 4 & 5 · bill share card ─────────────────────────────────────────────────
{
  const doc = { createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {}, fonts: { ready: Promise.resolve() } };
  const win = { location: { origin: "https://politidex.fyi", href: "https://politidex.fyi/" }, document: doc, navigator: {}, addEventListener() {}, setTimeout, clearTimeout, URL: {}, getComputedStyle: () => ({ getPropertyValue: () => "" }), matchMedia: () => ({ matches: false, addEventListener() {} }) };
  win.window = win; win.self = win;
  const ctx = vm.createContext(win);
  for (const f of ["issue-map.js", "issue-colors.js", "share-record-image.js"]) vm.runInContext(R(f), ctx);
  const S = win.PDXShareRecordImage;
  const measure = (t, f) => { const px = parseInt(/(\d+)px/.exec(f)[1], 10); return [...t].reduce((a, ch) => a + (ch === " " ? 0.24 : /[I1.,'\-]/.test(ch) ? 0.26 : 0.5), 0) * px; };
  const pw = JSON.parse(R("db/vr-provision-weights.json")).rows.filter((r) => r.congress === 119 && r.number === "H.R. 22");
  const bd = JSON.parse(R("db/bill-docs.json")).docs["119|H.R. 22"];
  ok(pw.some((r) => !r.issueKey), "H.R. 22 fixture has the provision row with no topic key");
  const payload = { congress: "119", number: "H.R. 22", title: "SAVE Act", rows: pw.map((r) => ({ key: r.issueKey || "", text: r.label + ": " + r.reason })), mappedKeys: bd.m.map((x) => x.k) };
  const plan = S.plan(S.normalize("bill", payload), measure);
  const branchKeys = plan.ops.filter((o) => o.branch === "primary" || o.branch === "secondary").map((o) => o.branchKey);
  ok(branchKeys.includes("election_integrity"), "H.R. 22 card header shows ELECTION INTEGRITY");
  ok(branchKeys.includes("checks_and_balances"), "H.R. 22 card header shows CHECKS, BALANCES & WHO DECIDES");
  ok(plan.texts.includes("CHECKS, BALANCES & WHO DECIDES"), "H.R. 22 card prints the CHECKS, BALANCES & WHO DECIDES tag");

  // Without mappedKeys the header only knows the row topics (the old behaviour), so the fix is the mapped keys.
  const old = S.plan(S.normalize("bill", { ...payload, mappedKeys: [] }), measure);
  ok(!old.ops.some((o) => o.branchKey === "checks_and_balances"), "fixture check: the rows alone do not carry Checks, Balances & Who Decides");

  // Empty pill: every small topic pill inside What's in it has a label drawn on it.
  const wi = plan.ops.findIndex((o) => o.op === "text" && o.t === "WHAT'S IN IT");
  const end = plan.ops.findIndex((o, i) => i > wi && o.op === "text" && /WHERE IT STANDS|TIMELINE/.test(o.t));
  const seg = plan.ops.slice(wi, end > 0 ? end : undefined);
  const rowPills = seg.filter((o) => o.op === "pill" && o.h <= 36 && o.w < 700);
  const texts = seg.filter((o) => o.op === "text");
  const empty = rowPills.filter((p) => !texts.some((t) => t.x >= p.x && t.x <= p.x + p.w && t.y >= p.y && t.y <= p.y + p.h + 4 && String(t.t).trim()));
  ok(rowPills.length >= 3, "H.R. 22 What's in it draws topic pills for the keyed rows (" + rowPills.length + ")");
  ok(empty.length === 0, "H.R. 22 What's in it has no empty topic pill (" + empty.length + " empty)");
  ok(texts.some((t) => /^Duties & penalties for election officials/.test(t.t)), "the unkeyed provision text still prints");

  // Right padding: every What's in it text line ends inside the panel with room to spare.
  const panels = plan.ops.filter((o) => o.op === "panel");
  let checked = 0, spill = [];
  for (const t of texts) {
    if (t.align === "right" || t.align === "center") continue;
    const p = panels.find((p) => t.y >= p.y && t.y <= p.y + p.h && t.x >= p.x && t.x <= p.x + p.w);
    if (!p) continue;
    const f = t.font, ls = t.ls || 0;
    const right = t.x + measure(t.t, f) + ls * String(t.t).length;
    checked++;
    if (right > p.x + p.w - 20) spill.push(t.t);
  }
  ok(checked >= 6, "checked What's in it text lines (" + checked + ")");
  ok(spill.length === 0, "What's in it text keeps right padding inside its box: " + spill.join(" | "));
}

// ── 6 & 7 · Section touchpoint counts and the in-card section outline ───────
{
  const T = await import(join(ROOT, "netlify/lib/exec-action-text.mjs"));
  const eo = idx.bySlug.get("eo-13813");
  const frText = [
    "Section 1. Policy. (a) It shall be the policy of the executive branch to facilitate the purchase of insurance across State lines.",
    "",
    "Section 2. Expanded Access to Association Health Plans. Within 60 days, the Secretary of Labor shall consider proposing regulations.",
    "",
    "Section 3. Short-Term, Limited-Duration Insurance. Within 60 days, the Secretaries shall consider proposing regulations.",
    "",
    "Section 4. Health Reimbursement Arrangements. Within 120 days, the Secretaries shall consider proposing regulations.",
    "",
    "Section 5. Public Comment. The Secretaries shall consider and evaluate public comments.",
    "",
    "Section 6. Reports. The Secretary of Health and Human Services shall submit a report.",
    "",
    "Section 7. General Provisions. (a) Nothing in this order shall be construed to impair authority.",
  ].join("\n");
  const fr = { sections: T.splitFrSections(frText), structure: "sections" };
  ok(fr.sections.length === 7, "fixture splits EO 13813 into 7 sections");
  const tp = P.issueTouchpoints(eo, fr);
  const hits = tp.get("healthcare_costs") || [];
  ok(hits.map((t) => t.label).join(",") === "Sec. 1,Sec. 2,Sec. 3,Sec. 4", "eo-13813: touchpoints are the sections whose chip carries Lower Healthcare Costs (got " + hits.map((t) => t.label).join(",") + ")");
  const html = P.renderExecBody(eo, { issues, fr });
  const bar = html.slice(html.indexOf("data-pdx-exec-issue-summary"), html.indexOf("</section>", html.indexOf("data-pdx-exec-issue-summary")));
  ok(bar.includes("1 issue · 4 ways"), "eo-13813: top Core Topic chip shows the multi-way count");
  ok(/data-pdx-exec-branch-touch="4"/.test(bar), "eo-13813: top chip records the touchpoint count");
  const ev = html.indexOf("<h2>Every issue this action touches</h2>");
  const card = html.slice(ev, html.indexOf("</section>", ev));
  ok(card.includes("Touched 4 ways"), "eo-13813: issue card shows the Touched 4 ways badge");
  const outline = card.slice(card.indexOf("pdx-exec-touch-list"));
  const items = [...outline.matchAll(/data-pdx-exec-touch-part="([^"]+)"/g)].map((m) => m[1]);
  ok(items.join(",") === "Sec. 1,Sec. 2,Sec. 3,Sec. 4", "eo-13813: outline lists each touching section once, in order");
  ok(outline.includes("Expanded Access to Association Health Plans") && outline.includes("Health Reimbursement Arrangements"), "eo-13813: outline names each section");
  ok(outline.includes("Secretary of Labor shall consider proposing regulations"), "eo-13813: outline explains how Sec. 2 touches the issue");
  ok(outline.includes('href="#pdx-exec-section-2"') && html.includes('id="pdx-exec-section-2"'), "eo-13813: outline section links point at the section in the full details");
  ok(!/Sec\. [567]</.test(outline), "eo-13813: sections that do not carry the issue chip are not listed");

  const plain = P.renderExecBody(eo, { issues });
  ok(!plain.includes("data-pdx-exec-touch") && !plain.includes("data-pdx-exec-branch-touch"), "eo-13813: without section text, no touchpoint badge or outline is invented");
  ok(plain.includes(">1 issue<"), "eo-13813: without section text, the top chip still reads 1 issue");

  const one = { sections: fr.sections.slice(1, 2).concat(fr.sections.slice(4)), structure: "sections" };
  const oneHtml = P.renderExecBody(eo, { issues, fr: one });
  const oneHits = (P.issueTouchpoints(eo, one).get("healthcare_costs") || []).length;
  ok(oneHits === 1, "fixture: only Sec. 2 carries the issue");
  ok(!oneHtml.includes("data-pdx-exec-touch=") && !oneHtml.includes("Touched 1 way") && !oneHtml.includes("Touched in"), "single-section issue shows no touchpoint badge");

  const shell = R("exec.html");
  ok(!bar.includes("4 sections") && !card.includes("Touched in"), "eo-13813: counts are worded in ways, not sections");
  ok(card.includes('data-pdx-exec-touch-part="Sec. 1"') && card.includes('data-pdx-exec-touch-part="Sec. 4"'), "eo-13813: the in-card outline still lists Sec. 1 through Sec. 4");
  ok(shell.includes(".pdx-exec-touch-badge") && shell.includes(".pdx-exec-touch-list"), "exec.html styles the touchpoint badge and outline");
  ok(shell.includes("a[data-pdx-exec-touch-link]"), "exec.html opens the collapsed section details from an outline link");
}

if (failures.length) {
  console.log("\n✗ " + failures.length + " failed, " + passed + " passed");
  for (const f of failures) console.log("  - " + f);
  process.exit(1);
}
console.log("✓ eo review fixes: all " + passed + " assertions passed");
