#!/usr/bin/env node
// Executive action pages (/exec/<slug>) — slug resolution for every seeded action,
// page rendering (summary, issue chips, stance links, 404), the Federal Register
// text helper's fallback, routing, and the bidirectional profile links.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log("  ✗ " + msg); } };

const { execActionSlug } = await import(path.join(ROOT, "netlify/lib/exec-action-slug.mjs"));
const P = await import(path.join(ROOT, "netlify/lib/exec-action-page.mjs"));
const T = await import(path.join(ROOT, "netlify/lib/exec-action-text.mjs"));

const seed = JSON.parse(read("db/exec-action-seed.json"));
const share = JSON.parse(read("db/share-index.json"));
const stances = JSON.parse(read("db/share-stances.json")).stances;
const shell = read("exec.html");
const index = P.buildExecIndex(seed);
const seeded = Object.entries(seed.actions).flatMap(([pid, list]) => list.map((a) => ({ pid, a })));

console.log("── syntax");
for (const f of ["netlify/lib/exec-action-slug.mjs", "netlify/lib/exec-action-page.mjs", "netlify/lib/exec-action-text.mjs", "exec-action-links.js", "scripts/test-exec-action-page.mjs"]) {
  let good = true;
  try { execFileSync(process.execPath, ["--check", path.join(ROOT, f)], { stdio: "pipe" }); } catch (e) { good = false; }
  ok(good, "node --check " + f);
}
try {
  const esbuild = await import("esbuild");
  await esbuild.transform(read("netlify/functions/exec-action-page.mts"), { loader: "ts" });
  ok(true, "exec-action-page.mts parses");
} catch (e) {
  if (e && e.code === "ERR_MODULE_NOT_FOUND") {
    // esbuild not installed: strip types loosely and check as JS is not reliable; fall back to a TypeScript-free check.
    ok(/export default async/.test(read("netlify/functions/exec-action-page.mts")), "function has default export");
  } else ok(false, "exec-action-page.mts parses: " + (e && e.message));
}

console.log("── slug resolution (" + seeded.length + " seeded actions)");
const slugs = new Set();
for (const { a } of seeded) {
  const s = execActionSlug(a);
  ok(/^[a-z0-9][a-z0-9-]*$/.test(s), "slug shape for " + a.documentId + ": " + s);
  ok(!slugs.has(s), "slug unique: " + s);
  slugs.add(s);
  const hit = P.resolveExecAction(index, s);
  ok(hit && hit.documentId === a.documentId, "resolves /exec/" + s + " to " + a.documentId);
  if (a.frDocumentNumber) ok((P.resolveExecAction(index, a.frDocumentNumber) || {}).documentId === a.documentId, "FR doc alias " + a.frDocumentNumber);
}
ok(P.resolveExecAction(index, "EO-14418") && P.resolveExecAction(index, "eo-14418/"), "slug match is case-insensitive and ignores a trailing slash");
ok(P.resolveExecAction(index, "eo-14418").documentId === "Executive Order 14418", "eo-14418 is Executive Order 14418");
ok(!P.resolveExecAction(index, "eo-99999"), "unknown slug does not resolve");
ok(!P.resolveExecAction(index, "../etc"), "malformed slug does not resolve");
ok(P.execSlugFromPath("/exec/eo-14418") === "eo-14418", "path /exec/eo-14418");
ok(P.execSlugFromPath("/api/exec-action-page/proc-10886") === "proc-10886", "function path");

console.log("── rendering");
const ctxFor = (a, fr = null) => ({ fr, issues: share.issues, stances, personName: (share.people[a.pid] || {}).n || a.pid });
for (const { pid, a } of seeded) {
  const rec = P.resolveExecAction(index, execActionSlug(a));
  const html = P.renderExecPage(shell, rec, ctxFor(rec));
  const s = rec.slug;
  ok(!html.includes("data-pdx-exec-pending"), s + ": seam filled");
  ok(!html.includes("What this action does") && !html.includes("data-pdx-exec-summary"), s + ": redundant What this action does section removed");
  ok((a.issues || []).every((m) => !m.plain || html.includes(P.esc(m.plain))), s + ": every plain summary line printed");
  ok((a.issues || []).every((m) => html.includes('href="/i/' + m.issueKey + '"')), s + ": every issue key chipped to /i/<key>");
  ok((a.issues || []).every((m) => html.includes('data-pdx-exec-stance-link="' + m.issueKey + '" href="/p/' + pid + "?topic=" + m.issueKey + '#stances"')), s + ": stance card link per issue");
  ok(html.includes('data-pdx-exec-person href="/p/' + pid + '"'), s + ": links to the president's profile");
  if (a.publishedAt && !a.frCitation && (a.sourceUrl || "").startsWith("https://www.whitehouse.gov/presidential-actions/")) {
    ok(html.includes("Published by the White House"), s + ": history names the White House publication");
    ok(!html.includes("Published in the Federal Register"), s + ": history does not claim Federal Register publication");
  }
  if (a.unmappedSummary) ok(html.includes(P.esc(a.unmappedSummary)), s + ": unmapped action description printed");
  ok(!a.sourceUrl || html.includes('data-pdx-exec-source href="' + P.esc(a.sourceUrl) + '"'), s + ": official source link");
  ok(html.includes('<link rel="canonical" href="https://politidex.fyi/exec/' + s + '" />'), s + ": canonical");
  ok(html.includes('<meta property="og:url" content="https://politidex.fyi/exec/' + s + '" />'), s + ": og:url");
  ok(html.includes("data-pdx-exec-badge"), s + ": type badge");
  ok(!/<title>[^<]*Executive Order · Executive Order/.test(html), s + ": title not doubled");
}
const badges = new Set(seeded.map(({ a }) => P.execTypeBadge(a)));
for (const b of ["Executive Order", "Memorandum", "Proclamation", "Directive", "Signed Law", "Veto"]) ok(badges.has(b), "badge present: " + b);

const missing = P.renderExecPage(shell, null, { slug: "eo-99999" });
ok(missing.includes('data-pdx-exec-empty="1"') && missing.includes("No executive action on file"), "404 page is the honest empty");
ok(missing.includes('name="robots" content="noindex"'), "404 page is noindex");
ok(!missing.includes("data-pdx-exec-pending"), "404 page fills the seam");

console.log("── Federal Register helper");
const eo = P.resolveExecAction(index, "eo-14418");
const offline = await T.fetchExecActionText(eo.frDocumentNumber, { fetch: async () => { throw new Error("offline"); } });
ok(offline === null, "offline fetch returns null");
const fallbackHtml = P.renderExecPage(shell, eo, ctxFor(eo, offline));
ok(!fallbackHtml.includes("What this action does") && !fallbackHtml.includes("data-pdx-exec-sections") && fallbackHtml.includes("Every issue this action touches"), "page renders without FR text and without the removed What this action does section");
ok((await T.fetchExecActionText("", {})) === null, "missing doc number returns null");
const fake = await T.fetchExecActionText("2026-00001", {
  fetch: async (u) => u.endsWith(".json")
    ? { ok: true, json: async () => ({ title: "T", raw_text_url: "https://www.federalregister.gov/x.txt" }) }
    : { ok: true, text: async () => "<pre>Section 1. Purpose. First thing.\n\nSec. 2. Policy. Second thing.</pre>" },
});
ok(fake && fake.sections.length === 2 && fake.sections[0].heading === "Purpose" && fake.sections[1].heading === "Policy", "sections parsed from FR text");
const frHtml = P.renderExecPage(shell, eo, ctxFor(eo, fake));
ok(frHtml.includes("Section by section") && frHtml.includes('data-pdx-exec-section="2"'), "FR sections rendered");

console.log("── routing");
const toml = read("netlify.toml");
ok(/from = "\/exec\/\*"\s*\n\s*to = "\/api\/exec-action-page\/:splat"/.test(toml), "netlify.toml routes /exec/*");
ok(/\[functions\."exec-action-page"\]\s*\n\s*included_files = \["exec.html"\]/.test(toml), "exec.html bundled with the function");

console.log("── bidirectional links");
const clientSrc = read("exec-action-links.js");
const dataSrc = read("exec-action-data.js");
const ctx = { window: {}, document: { readyState: "loading", addEventListener() {} }, setTimeout, MutationObserver: undefined };
vm.createContext(ctx);
vm.runInContext(dataSrc, ctx);
vm.runInContext(clientSrc, ctx);
const L = ctx.window.PDXExecActionLinks;
ok(!!L, "client link helper loads");
for (const { a } of seeded) {
  ok(L.slugOf(a) === execActionSlug(a), "client slug equals server slug for " + a.documentId);
  const rec = L.findIdent(a.documentId, a.actionClass === "vetoed_law");
  ok(rec && rec.slug === execActionSlug(a), "profile citation " + a.documentId + " links to /exec/" + execActionSlug(a));
}
ok(/href="\/exec\//.test(L.linkHtml({ slug: "eo-14418", id: "Executive Order 14418" })) && /pdxbill-page/.test(L.linkHtml({ slug: "eo-14418", id: "x" })), "profile link uses the bill-page door class and /exec/ address");
const cited = L.findCited("Executive Order 14206, Protecting Second Amendment Rights", "");
ok(cited.length === 1 && cited[0].slug === "eo-14206", "stance card text citing EO 14206 resolves");
for (const p of ["person.html", "index.html"]) ok(read(p).includes('<script defer src="/exec-action-links.js"></script>'), p + " loads exec-action-links.js");
ok(!/decorateFormalCards/.test(clientSrc) && !/\.pdxer-card\[data-pdxer-doc\]/.test(clientSrc), "removed formal record cards are no longer decorated");
ok(/pdxdos-rec-id/.test(clientSrc) && /pdxlg-num/.test(clientSrc), "Word vs Action / Formal Record rows decorated");
ok(/\.sag-item/.test(clientSrc), "stance cards decorated");
ok(/\.pdxlg-said/.test(clientSrc), "dossier stated-position blocks decorated");
const wh = L.findCited("", "https://www.whitehouse.gov/presidential-actions/2025/01/unleashing-american-energy/");
ok(wh.length === 1 && wh[0].slug === "eo-14154", "White House posting of Unleashing American Energy resolves to eo-14154");
const wh2 = L.findCited("", "https://www.whitehouse.gov/presidential-actions/2025/01/delivering-emergency-price-relief-for-american-families-and-defeating-the-cost-of-living-crisis/");
ok(wh2.length === 1 && wh2[0].slug === "memo-90-fr-8245", "White House posting of the price-relief memorandum resolves to memo-90-fr-8245");
// Back direction: exec page → profile and stance cards (checked per action above).

console.log("── phase 2: Federal Register structure");
const eoText = "[FR Doc No: 2026-00001]\n\nExecutive Order 14000\n\nSection 1. Purpose. First thing.\n\nSec. 2. Policy. Second thing.\n\n(a) Nothing in this order.\n\n(Presidential Sig.)\n\nTHE WHITE HOUSE,\n\nJanuary 1, 2026.\n\n[FR Doc. 2026-00001\nFiled 1-2-26; 8:45 am]\nBilling code 3295-F6-P";
const eoDoc = T.splitExecDocument(eoText);
ok(eoDoc.structure === "sections" && eoDoc.parts.length === 2, "EO text splits into sections");
ok(!/Presidential Sig|THE WHITE HOUSE|FR Doc|Billing code/.test(eoDoc.parts[1].text), "signature and filing boilerplate trimmed from the last section");
ok(T.splitFrSections(eoText).length === 2, "splitFrSections still returns the sections");

const procText = "Proclamation 11020 of April 2, 2026\n\nAdjusting Imports\n\n1. The Secretary found imports threaten national security.\n\n2. The Secretary recommended tariffs.\n\nNOW, THEREFORE, I, PRESIDENT, do hereby proclaim as follows:\n\n(1) The Secretary shall negotiate.\n\n(2) Rates are set as follows:\n(a) 100 percent for patented products.\n\n(3) The Secretary shall monitor.\n\nANNEX I\n\n(1) annex row that is not a clause\n\nIN WITNESS WHEREOF, I have hereunto set my hand.\n\n(Presidential Sig.)";
const procDoc = T.splitExecDocument(procText);
ok(procDoc.structure === "proclamation", "proclamation without Sec. headings is split as a proclamation");
ok(procDoc.parts.filter((x) => x.kind === "paragraph").map((x) => x.number).join(",") === "1,2", "preamble paragraphs 1 and 2");
ok(procDoc.parts.filter((x) => x.kind === "clause").map((x) => x.number).join(",") === "1,2,3", "operative clauses (1) to (3), annex numbering ignored");
ok(procDoc.parts.find((x) => x.kind === "clause" && x.number === "2").text.includes("(a) 100 percent"), "lettered subclause stays inside its clause");
ok(!procDoc.parts.some((x) => /WITNESS|Presidential Sig/.test(x.text)), "proclamation signature block trimmed");
const bears = T.splitExecDocument("Proclamation 11043\n\nNOW, THEREFORE, I proclaim that the boundaries are modified.\n\nlands shall be open to:\n(1) entry, location, selection;\n(2) disposition under laws.\n\nNothing else.");
ok(bears.parts.length === 1 && bears.parts[0].kind === "operative", "lowercase list items are not read as clauses; operative text kept as one part");

const memoText = "[FR Doc No: 2025-01904]\nMemorandum of January 20, 2025\n\nDelivering Emergency Price Relief\n\nMemorandum for the Heads of Executive Departments and Agencies\n\nFirst body paragraph.\n\nSecond body paragraph.\n\n(Presidential Sig.)\nTHE WHITE HOUSE,";
const memoDoc = T.splitExecDocument(memoText);
ok(memoDoc.structure === "paragraphs" && memoDoc.parts.length === 2 && memoDoc.parts[0].text === "First body paragraph.", "unnumbered memorandum keeps its body paragraphs without the heading block");

// Real Federal Register texts, when they were saved beside the checkout (optional).
const saved = "/tmp/exec-fr-samples";
if (fs.existsSync(saved)) {
  let checked = 0, bad = 0, procs = 0;
  for (const { a } of seeded) {
    if (!a.frDocumentNumber) continue;
    const f = path.join(saved, a.frDocumentNumber + ".txt");
    if (!fs.existsSync(f)) continue;
    const raw = fs.readFileSync(f, "utf8");
    if (/temporarily deactivated|Contact Support/.test(raw)) continue;
    const d = T.splitExecDocument(T.plainTextFromFrFile(raw));
    checked++;
    if (!d.parts.length) bad++;
    if (/^Proclamation/.test(a.documentId) && d.structure === "proclamation") procs++;
    if (d.parts.some((x) => /Presidential Sig|THE WHITE HOUSE|\[FR Doc\.|Billing code|IN WITNESS WHEREOF/.test(x.text))) { bad++; console.log("  boilerplate left in " + a.documentId); }
  }
  if (checked) {
    ok(bad === 0, "saved FR texts: every document splits and none keeps signature boilerplate (" + checked + " checked)");
    ok(procs >= 8, "saved FR texts: proclamations split into paragraphs and clauses (" + procs + ")");
  }
}

console.log("── phase 2: per-section issue chips");
const cites = (t) => P.citedParts(t).map((c) => c.kind[0] + c.number).join(",");
ok(cites("Section 2(a) sets the policy, and section 3(e) defines the wall.") === "s2,s3", "section citations read");
ok(cites("Sections 1–3, above") === "s1,s2,s3", "section range expanded");
ok(cites("Sections 2, 3 and 4 direct the Secretaries") === "s2,s3,s4", "section list read");
ok(cites("Sections 4 and 5 direct emergency") === "s4,s5", "two-section list read");
ok(cites("displaced the section 232 steel tariff") === "", "section 232 steel tariff is an outside statute");
ok(cites("under section 112 of the Clean Air Act, 42 U.S.C. 7412") === "", "section 112 of the Clean Air Act is external");
ok(cites("invoking section 1702(a)(1)(B) of the International Emergency Economic Powers Act") === "", "IEEPA section is external");
ok(cites("subsection (f)(ii) adds a new section 6(b) providing") === "", "a new section added to another order is external");
ok(cites("Section 11001 adds Internal Revenue Code section 1(j)") === "s11001", "Internal Revenue Code section skipped, law section kept");
ok(cites("Section 2 amends section 202(c) of the Controlled Substances Act") === "s2", "amended statute section skipped");
ok(cites("which holds section 702. Section 101 requires") === "s101", "FISA section 702 skipped");
ok(cites("Paragraph 14 exempts a list of goods") === "p14", "preamble paragraph citation");
ok(cites("Clause (3)(a) subjects imports") === "c3", "clause citation");
ok(cites("Numbered paragraph (1) proclaims") === "c1", "numbered paragraph (1) is a clause");
ok(cites("paragraphs (1) through (4)") === "c1,c2,c3,c4", "clause range expanded");

const chipAction = { actionClass: "executive_order", issues: [
  { issueKey: "border_security", direction: "advances", rationale: "Section 2 directs the wall." },
  { issueKey: "tariffs_growth", direction: "opposes", rationale: "Section 3 restores the section 232 steel tariff." },
] };
const chipParts = [{ kind: "section", number: "1" }, { kind: "section", number: "2" }, { kind: "section", number: "3" }];
const chips = P.sectionIssueChips(chipAction, chipParts);
ok(chips[0].length === 0 && chips[1].length === 1 && chips[1][0].issueKey === "border_security" && chips[2].length === 1 && chips[2][0].issueKey === "tariffs_growth", "chips land on the cited sections only");
const procParts = [{ kind: "paragraph", number: "2" }, { kind: "clause", number: "2" }];
const procChips = P.sectionIssueChips({ issues: [{ issueKey: "tariffs_prices", direction: "opposes", rationale: "Paragraph 2 states the share." }, { issueKey: "econ_trade", direction: "advances", rationale: "clause (2) sets the rate" }] }, procParts);
ok(procChips[0].length === 1 && procChips[0][0].issueKey === "tariffs_prices" && procChips[1].length === 1 && procChips[1][0].issueKey === "econ_trade", "paragraph and clause citations land on different parts with the same number");

const eoRec = P.resolveExecAction(index, "eo-14418");
const frFixture = { structure: "sections", htmlUrl: "https://www.federalregister.gov/x", sections: [
  { kind: "section", number: "1", heading: "Purpose", paragraphs: ["One."], text: "One." },
  { kind: "section", number: "2", heading: "Policy", paragraphs: ["Two."], text: "Two." },
  { kind: "section", number: "3", heading: "", paragraphs: ["Three."], text: "Three." },
] };
const chipHtml = P.renderExecPage(shell, eoRec, { ...ctxFor(eoRec, frFixture) });
ok(chipHtml.includes('data-pdx-exec-sec-issue="immigration_reform"'), "rendered section carries its issue chip");
ok(/data-pdx-exec-section="2"[\s\S]*?data-pdx-exec-sec-issue="immigration_reform"[\s\S]*?data-dir="advances"/.test(chipHtml), "section chip carries the Advances direction");
ok(chipHtml.includes('id="pdx-exec-section-2"') && chipHtml.includes('href="#pdx-exec-section-2"'), "sections have anchors and a contents list");
ok(!/<details class="pdx-bill-crs-more"><summary>Read the/.test(chipHtml), "section breakdown is shown open, not folded");
for (const { a } of seeded) {
  if (!a.frDocumentNumber) continue;
  const rec = P.resolveExecAction(index, execActionSlug(a));
  const h = P.renderExecPage(shell, rec, ctxFor(rec, frFixture));
  ok(h.includes("data-pdx-exec-sections"), execActionSlug(a) + ": section block renders");
}

console.log("── phase 2: bill-file breakdown for signed laws and vetoes");
const billDocs = JSON.parse(read("db/bill-docs.json"));
let withBreakdown = 0;
for (const { a } of seeded) {
  if (!(a.actionClass === "signed_law" || a.actionClass === "vetoed_law")) continue;
  const rec = P.resolveExecAction(index, execActionSlug(a));
  const b = P.billBreakdown(rec, P.billDocFor(rec, billDocs));
  const h = P.renderExecPage(shell, rec, { ...ctxFor(rec), billBreakdown: b });
  if (b) {
    withBreakdown++;
    ok(h.includes("data-pdx-exec-bill-breakdown"), rec.slug + ": bill breakdown rendered");
    ok(b.sections.every((g) => h.includes('data-pdx-exec-bill-section="' + P.esc(g.label) + '"')), rec.slug + ": every bill section listed");
    ok(b.divisions.every((d) => h.includes('data-pdx-exec-division="' + P.esc(d.number) + '"')), rec.slug + ": every division listed");
    const keys = [...b.sections.flatMap((g) => g.chips), ...b.divisions.flatMap((d) => d.chips)].map((c) => c.issueKey);
    ok(keys.every((k) => h.includes('data-pdx-exec-sec-issue="' + k + '"')), rec.slug + ": bill section chips rendered");
  } else ok(!h.includes("data-pdx-exec-bill-breakdown"), rec.slug + ": no breakdown invented");
  ok(P.billDocFor({ ...rec, actionClass: "executive_order" }, billDocs) === null, rec.slug + ": bill doc lookup only for signed laws and vetoes");
}
ok(withBreakdown >= 8, "signed laws and vetoes with a section breakdown: " + withBreakdown);
const cr = P.resolveExecAction(index, "law-119-37");
const crB = P.billBreakdown(cr, P.billDocFor(cr, billDocs));
ok(crB && crB.divisions.length === 8, "continuing resolution shows its 8 divisions");
const veto = P.resolveExecAction(index, "veto-119-hr-185");
ok(P.renderExecPage(shell, veto, { ...ctxFor(veto), billBreakdown: P.billBreakdown(veto, P.billDocFor(veto, billDocs)) }).includes("the veto itself reads the other way"), "veto breakdown says the direction describes the measure");
const obbba = P.resolveExecAction(index, "law-119-21");
const ob = P.billBreakdown(obbba, P.billDocFor(obbba, billDocs));
ok(ob && ob.sections.some((g) => g.label === "Sec. 70404" && g.chips.some((c) => c.issueKey === "child_care")), "Public Law 119-21 lists Sec. 70404 with child care");

console.log("── phase 2: any president");
ok(P.termWords("45", "45th & 47th President") === "First term (45th President)" && P.termWords("47", "45th & 47th President") === "Second term (47th President)", "Trump term labels unchanged");
ok(P.termWords("46", "46th President") === "46th President", "Biden term label");
ok(P.termWords("", "44th President") === "44th President" && P.termWords("43", "43rd President") === "43rd President", "Obama and Bush term labels");
ok(P.termWords("42", "42nd President") === "42nd President" && P.ordinal(46) === "46th" && P.ordinal(43) === "43rd", "Clinton term label and ordinals");
const people = share.people;
ok(P.isPresidentialOffice(people.biden) && P.isPresidentialOffice(people.trump) && P.isPresidentialOffice(people.obama), "presidents recognised by office");
ok(!P.isPresidentialOffice(people.kamala_harris) && !P.isPresidentialOffice({ o: "State Senate President" }), "vice presidents and chamber presidents are not presidents");
const bidenRow = P.dbRowToExecAction({ id: 900, measure_type: "executive_order", number: "Executive Order 14067", title: "Ensuring Responsible Development of Digital Assets", summary: "Ordered a whole-of-government approach to digital assets.", source_url: "https://www.federalregister.gov/documents/2022/03/14/2022-05471/ensuring-responsible-development-of-digital-assets", source_label: "Federal Register", external_ids: { executiveOrder: "14067", frDocumentNumber: "2022-05471", term: "46" }, politician_id: "biden", action_type: "issued", acted_at: "2022-03-09T00:00:00Z" }, [{ issue_key: "crypto_cbdc", is_primary: true, weight: 80, support_meaning: "yea_supports", rationale: "Section 1 outlines the policy." }]);
ok(bidenRow.pid === "biden" && bidenRow.action.actionClass === "executive_order" && bidenRow.action.frDocumentNumber === "2022-05471", "Biden database row shaped as an executive order");
ok(bidenRow.action.issues.every((m) => !("weight" in m)), "database-backed executive issue mappings carry no weight");
const bidenSigned = P.dbRowToExecAction({ id: 901, measure_type: "bill", congress: 117, number: "H.R. 5376", title: "Inflation Reduction Act", source_url: "https://www.congress.gov/bill/117th-congress/house-bill/5376", external_ids: { publicLaw: "117-169" }, politician_id: "biden", action_type: "signed", acted_at: "2022-08-16" }, []);
ok(bidenSigned.action.actionClass === "signed_law" && bidenSigned.action.documentId === "Public Law 117-169" && bidenSigned.action.measureNumber === "H.R. 5376" && execActionSlug(bidenSigned.action) === "law-117-169", "Biden signed law addressed by its public law number");
const bidenVeto = P.dbRowToExecAction({ id: 902, measure_type: "resolution", congress: 118, number: "H.J. Res. 7", title: "Vetoed resolution", external_ids: {}, politician_id: "biden", action_type: "vetoed", acted_at: "2023-03-20" }, []);
ok(bidenVeto.action.actionClass === "vetoed_law" && execActionSlug(bidenVeto.action) === "veto-118-hj-res-7", "Biden veto slug");
const procRow = P.dbRowToExecAction({ id: 903, measure_type: "proclamation", number: "Proclamation 10339", title: "P", external_ids: {}, politician_id: "biden", action_type: "issued" }, []);
ok(procRow.action.actionClass === "directive" && execActionSlug(procRow.action) === "proc-10339", "Biden proclamation slug");
const dupSigned = P.dbRowToExecAction({ id: 1, measure_type: "bill", congress: 119, number: "S. 5", title: "Laken Riley Act", source_url: "https://example.com/other", external_ids: {}, politician_id: "trump", action_type: "signed" }, []);
const govRow = P.dbRowToExecAction({ id: 2, measure_type: "bill", congress: null, number: "H.B. 1", title: "Utah bill", external_ids: {}, politician_id: "cox", action_type: "signed" }, []);
const kept = P.filterDbExtras(index, [dupSigned, govRow, bidenRow, bidenSigned], people).map((e) => e.pid + ":" + e.action.documentId);
ok(kept.length === 2 && kept.every((k) => k.startsWith("biden:")), "database rows already in the seed, and non-president rows, are not merged: " + kept.join(", "));
const multi = P.buildExecIndex(seed, P.filterDbExtras(index, [bidenRow, bidenSigned, bidenVeto, procRow], people));
for (const [slug, pid] of [["eo-14067", "biden"], ["law-117-169", "biden"], ["veto-118-hj-res-7", "biden"], ["proc-10339", "biden"], ["eo-14418", "trump"]]) {
  const hit = P.resolveExecAction(multi, slug);
  ok(hit && hit.pid === pid, "/exec/" + slug + " resolves to " + pid);
}
const bidenHit = P.resolveExecAction(multi, "eo-14067");
const bidenHtml = P.renderExecPage(shell, bidenHit, { issues: share.issues, stances, personName: people.biden.n, personOffice: people.biden.o });
ok(bidenHtml.includes('data-pdx-exec-person href="/p/biden"') && bidenHtml.includes("Joe Biden"), "Biden action page links to Biden's profile");
ok(bidenHtml.includes("46th President"), "Biden action page shows his term label");
ok(!bidenHtml.includes("data-pdx-exec-summary") && bidenHtml.includes('href="/i/crypto_cbdc"'), "database-backed action shows its issue chip without the removed What this action does section");
ok(bidenHtml.includes('data-pdx-exec-stance-link="crypto_cbdc" href="/p/biden?topic=crypto_cbdc#stances"'), "Biden stance link points to Biden's stance card");
ok(bidenHtml.includes('<link rel="canonical" href="https://politidex.fyi/exec/eo-14067" />'), "Biden action canonical");
ok(!bidenHtml.includes('href="/p/trump'), "Biden action page does not link to Trump");
const collide = P.buildExecIndex({ actions: { trump: [{ actionClass: "directive", documentId: "NSPM-2", title: "T" }] } }, [{ pid: "biden", action: { actionClass: "directive", documentId: "NSPM-2", title: "B" } }]);
ok(P.resolveExecAction(collide, "nspm-2").pid === "trump" && (P.resolveExecAction(collide, "nspm-2-biden") || {}).pid === "biden", "a slug collision across presidents keeps both pages reachable");

// Profile links: on a president's profile only that president's actions get the door.
const mkCtx = (pathname) => {
  const c = { window: { location: { pathname, search: "" } }, document: { readyState: "loading", addEventListener() {} }, setTimeout, MutationObserver: undefined };
  vm.createContext(c);
  vm.runInContext(dataSrc, c);
  vm.runInContext(clientSrc, c);
  return c.window.PDXExecActionLinks;
};
const onTrump = mkCtx("/p/trump");
ok(onTrump.findIdent("Executive Order 14418", false) && onTrump.findIdent("Executive Order 14418", false).slug === "eo-14418", "Trump profile links Trump's EO 14418");
const onBiden = mkCtx("/p/biden");
ok(onBiden.findIdent("Executive Order 14418", false) === null, "Biden profile does not link a Trump action");
ok(onBiden.findCited("Executive Order 14154, Unleashing American Energy", "").length === 0, "Biden profile citation of a Trump order gets no door");
const onLee = mkCtx("/p/lee");
ok(onLee.findIdent("Executive Order 14418", false) && onLee.findIdent("Executive Order 14418", false).slug === "eo-14418", "a legislator's profile still links the cited presidential action");
const onHome = mkCtx("/");
ok(onHome.findCited("Executive Order 14206", "").length === 1, "homepage links are not filtered");

console.log("── standing: long disposition records, reverse topic tree, dual-control chips");
{
  const cat = index.actions;
  const rec = P.resolveExecAction(index, "eo-14148");
  const frText = [
    "(a) Executive Order 13985 of January 20, 2021 (Advancing Racial Equity and Support for Underserved Communities Through the Federal Government).",
    "(s) Executive Order 14008 of January 27, 2021 (Tackling the Climate Crisis at Home and Abroad).",
    "(ccc) The Presidential Memorandum of March 13, 2023 (Withdrawal of Certain Areas off the United States Arctic Coast of the Outer Continental Shelf from Oil or Natural Gas Leasing).",
  ].join(" ");
  const fr = { structure: "sections", sections: [{ kind: "section", number: "2", heading: "Revocation", paragraphs: [frText], text: frText }] };
  const html = P.renderExecBody(rec, { ...ctxFor(rec, fr), catalog: cat });
  ok(!html.includes("What this action does"), "eo-14148: What this action does section is removed");
  const st = html.slice(html.indexOf("data-pdx-exec-standing"));
  const visible = st.slice(0, st.indexOf("<details"));
  ok(visible.includes("Revokes 67 prior executive orders and 11 presidential memoranda."), "eo-14148: standing shows a plain count line up front");
  ok(!visible.includes("EO 13986, January 20, 2021"), "eo-14148: the raw list of revoked orders is not dumped inline");
  ok(st.includes("<details class=\"pdx-exec-disp\" data-pdx-exec-disp-details><summary class=\"pdx-exec-disp-toggle\">Show full Federal Register disposition record</summary>"), "eo-14148: full disposition record sits behind an expand toggle");
  const verb = /disposition record for this document reads: '([\s\S]*?)'\./.exec(rec.status.find((x) => x.note && x.note.includes("Revokes:")).note);
  const verbatim = (st.match(/data-pdx-exec-disp-verbatim>([\s\S]*?)<\/blockquote>/) || [])[1] || "";
  ok(verb && verbatim === P.esc(verb[1]), "eo-14148: verbatim Federal Register disposition record is kept inside the toggle");
  const rev = st.slice(st.indexOf('data-pdx-exec-disp-verb="Revokes"'), st.indexOf('data-pdx-exec-disp-verb="See"'));
  const counts = [...rev.matchAll(/data-pdx-exec-revbranch="([^"]+)"[\s\S]*?pdx-exec-revbranch-n">(\d+)</g)].map((m) => [m[1], Number(m[2])]);
  ok(counts.length >= 5, "eo-14148: revoked orders are grouped under topic branches (" + counts.map((c) => c.join(" ")).join(", ") + ")");
  ok(counts.every((c, i) => i === 0 || counts[i - 1][1] >= c[1]), "eo-14148: reverse topic tree branches are sorted by count, largest first");
  ok(/data-pdx-exec-revbranch="climate_energy"[^>]*data-ic="on"[^>]*--pdx-ic:#2ECC71/.test(rev), "eo-14148: reverse tree branches carry their Core Topic colour");
  ok(rev.includes("Tackling the Climate Crisis at Home and Abroad") && rev.includes("Advancing Racial Equity"), "eo-14148: revoked orders show their titles from the official text");
  ok(rev.includes("Withdrawal of Certain Areas off the United States Arctic Coast"), "eo-14148: revoked memoranda show their titles");
  ok(st.includes("Other referenced orders and documents"), "eo-14148: orders with no topic on file are listed separately");
  ok(st.includes('href="/exec/eo-14248"'), "eo-14148: a referenced order on file links to its own /exec/ page");
  const see = st.slice(st.indexOf('data-pdx-exec-disp-verb="See"'));
  const seeded14248 = cat.find((x) => x.slug === "eo-14248");
  const plain14248 = ((seeded14248 && seeded14248.issues) || []).find((m) => m.isPrimary && m.plain) || ((seeded14248 && seeded14248.issues) || []).find((m) => m.plain);
  ok(plain14248 && see.includes('data-pdx-exec-disp-desc>' + P.esc(plain14248.plain)), "eo-14148: a referenced order on file shows a one-line description from its own seeded record");
  ok(!/<\/b>\s*\./.test(st), "eo-14148: no doubled period after the summary line");
  const ids = [...html.matchAll(/ id="(pdx-rev-[^"]+)"/g)].map((m) => m[1]);
  ok(ids.length === new Set(ids).size, "eo-14148: reverse tree branch ids are unique");

  const short = P.resolveExecAction(index, "eo-14371");
  const shortHtml = P.renderExecBody(short, { ...ctxFor(short), catalog: cat });
  ok(!shortHtml.includes("data-pdx-exec-disp-details") && shortHtml.replace(/<[^>]+>/g, "").replace(/\s*↗/g, "").includes("See: EO 11582 of February 11, 1971") && shortHtml.includes("https://www.federalregister.gov/executive-orders/11582"), "eo-14371: a short one-line disposition note stays inline and links EO 11582");

  const top = html.slice(html.indexOf("data-pdx-exec-issue-summary"), html.indexOf("</section>", html.indexOf("data-pdx-exec-issue-summary")));
  const jumps = [...top.matchAll(/href="#pdx-core-([a-z_]+)" data-pdx-exec-jump/g)].map((m) => m[1]);
  ok(jumps.length === 8 && jumps.every((c) => html.includes('id="pdx-core-' + c + '"')), "eo-14148: every top topic chip points at its own branch on this page");
  ok(!top.includes('href="/i/') || (top.match(/class="pdx-exec-chip-out" href="\/i\//g) || []).length === (top.match(/href="\/i\//g) || []).length, "eo-14148: top chips themselves do not navigate to /i/ issue pages");
  ok((top.match(/class="pdx-exec-chip-out"/g) || []).length === jumps.length && top.includes('aria-label="Open full issue page: Climate &amp; Energy"'), "eo-14148: each top chip has a small labelled arrow to the full issue page");
  const climate = html.slice(html.indexOf('id="pdx-core-climate_energy"'), html.indexOf("</li>", html.indexOf('id="pdx-topic-ev_mandates"')));
  ok(climate.includes('data-pdx-bill-issue-key="climate_action"') && climate.includes('data-pdx-bill-issue-key="ev_mandates"'), "eo-14148: the Climate & Energy branch holds its issues");
  const chipCounts = [...html.matchAll(/pdx-bill-isum-bl">([^<]+)<\/span>\s*<span class="pdx-bill-isum-bn">([^<]+)/g)].map((m) => m[1] + " | " + m[2]);
  const branchCounts = [...html.matchAll(/pdx-exec-corebranch-k">([^<]+)<\/span> <span class="pdx-exec-corebranch-n">([^<]+)/g)].map((m) => m[1] + " | " + m[2]);
  ok(chipCounts.length === 8 && chipCounts.join("\n") === branchCounts.join("\n"), "eo-14148: each topic branch header repeats the top chip count, ways included: " + branchCounts.join("; "));
  ok(shell.includes("a[data-pdx-exec-jump]") && shell.includes("scrollIntoView"), "exec.html smooth-scrolls chip jumps on the same page");
}

console.log("── issue cards on an omnibus revocation order");
{
  const rec = P.resolveExecAction(index, "eo-14148");
  const T2 = await import(path.join(ROOT, "netlify/lib/exec-action-text.mjs"));
  const fr = await T2.fetchExecActionText("2025-01901", { timeoutMs: 8000 }).catch(() => null);
  if (!fr || !fr.sections || !fr.sections.length) {
    console.log("  (Federal Register text unavailable; omnibus card checks skipped)");
  } else {
    const html = P.renderExecBody(rec, { ...ctxFor(rec, fr), catalog: index.actions });
    const card = (key) => {
      const i = html.indexOf('id="pdx-topic-' + key + '"');
      const j = html.indexOf('<li data-pdx-bill-issue', i + 10);
      return html.slice(i, j > 0 ? j : undefined);
    };
    const climate = card("climate_action");
    ok(climate.includes("data-pdx-exec-touch-revocation-list"), "eo-14148: climate card recognises Sec. 2 as a revocation list");
    for (const n of ["13990", "14008", "14027", "14030", "14037", "14057", "14082"]) ok(climate.includes(">EO " + n + "<"), "eo-14148: climate card lists revoked EO " + n);
    ok(climate.includes("Tackling the Climate Crisis at Home and Abroad") && climate.includes("Strengthening American Leadership in Clean Cars and Trucks"), "eo-14148: climate card shows the revoked climate orders' titles");
    ok(!climate.includes("EO 13985") && !climate.includes("Advancing Racial Equity"), "eo-14148: climate card no longer shows the DEI order EO 13985");
    ok(!climate.includes("deeply unpopular, inflationary"), "eo-14148: climate card no longer quotes the Sec. 1 preamble");
    const dei = card("end_dei");
    ok(dei.includes(">EO 13985<") && dei.includes(">EO 14035<") && dei.includes(">EO 14091<"), "eo-14148: DEI card lists its own revoked orders");
    ok(!dei.includes(">EO 14008<"), "eo-14148: DEI card does not list the climate order");
    ok(climate.includes(">Revokes 7 actions<"), "eo-14148: climate card badge counts the 7 revoked actions on that issue");
    ok(!/Touched \d+ way/.test(climate) && !climate.includes("Purpose and Policy") && !climate.includes('data-pdx-exec-touch-part="Sec. 1"'), "eo-14148: climate card drops Touched N ways and the Sec. 1 Purpose and Policy boilerplate");
    ok(dei.includes(">Revokes 3 actions<") && !dei.includes("Purpose and Policy"), "eo-14148: DEI card badge counts its own 3 revoked actions and drops Sec. 1");
    ok(!html.includes("data-pdx-bill-also"), "eo-14148: the duplicate bottom issue pill list is removed");
    ok(html.includes("data-pdx-exec-issue-summary"), "eo-14148: the top Topics this action touches list stays");
    const chipCounts = [...html.matchAll(/pdx-bill-isum-bl">([^<]+)<\/span>\s*<span class="pdx-bill-isum-bn">([^<]+)/g)].map((m) => m[1] + " | " + m[2]);
    const branchCounts = [...html.matchAll(/pdx-exec-corebranch-k">([^<]+)<\/span> <span class="pdx-exec-corebranch-n">([^<]+)/g)].map((m) => m[1] + " | " + m[2]);
    ok(chipCounts.length === branchCounts.length && chipCounts.join("\n") === branchCounts.join("\n"), "eo-14148: each topic branch header repeats the top chip count, ways included: " + branchCounts.join("; "));
    ok(branchCounts.includes("Climate &amp; Energy | 4 issues · 5 ways"), "eo-14148: Climate & Energy branch header says 4 issues · 5 ways");
  }
}

console.log("── split-pill topic chips match the bill page (PR #2005)");
{
  // The exec shell carries the bill page's split-pill CSS block verbatim, with
  // only the chip class prefix changed (pdx-bill-chip* -> pdx-exec-chip*).
  const billShell = read("bill.html");
  const styleOf = (h) => [...h.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
  const blockOf = (css, startMark, endMark) => {
    const i = css.indexOf(startMark);
    const j = i < 0 ? -1 : css.indexOf(endMark, i);
    return i < 0 || j < 0 ? "" : css.slice(i, j);
  };
  const norm = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").trim();
  const billBlock = blockOf(styleOf(billShell), "/* Split-pill topic chips (Colt, Dec 27, 2026)", "/* Topic branch headers below");
  const execBlock = blockOf(styleOf(shell), "/* Split-pill topic chips, the same design as the bill page", "/* Every issue this action touches");
  ok(billBlock.length > 0, "bill page split-pill CSS block found");
  const wantExec = billBlock.replace(/pdx-bill-chipdual/g, "pdx-exec-chipdual").replace(/pdx-bill-chip-down/g, "pdx-exec-chip-down").replace(/pdx-bill-chip-out/g, "pdx-exec-chip-out");
  ok(execBlock.length > 0 && norm(execBlock) === norm(wantExec), "exec split-pill CSS matches the bill page rules declaration for declaration" + (norm(execBlock) === norm(wantExec) ? "" : "\n    bill: " + norm(wantExec) + "\n    exec: " + norm(execBlock)));
  ok(shell.includes("a[data-pdx-exec-jump]") && shell.includes('behavior: reduce ? "auto" : "smooth"'), "exec.html smooth-scrolls the left half's jump");

  for (const slug of ["eo-14159", "proc-9683", "eo-14148"]) {
    const rec = P.resolveExecAction(index, slug);
    if (!rec) { ok(false, slug + ": action resolves"); continue; }
    const html = P.renderExecBody(rec, { ...ctxFor(rec), catalog: index.actions });
    const i0 = html.indexOf("data-pdx-exec-issue-summary");
    const top = i0 < 0 ? "" : html.slice(i0, html.indexOf("</section>", i0));
    const duals = top.split('<span class="pdx-exec-chipdual"').slice(1);
    const groups = P.coreTopicGroups(rec.issues || []).groups;
    ok(groups.length > 0 && duals.length === groups.length, slug + ": one split-pill chip per Core Topic (" + duals.length + " of " + groups.length + ")");
    duals.forEach((d, gi) => {
      const g = groups[gi] || { core: "", keys: [], label: "" };
      const core = g.core || "other";
      ok(d.includes('<a class="pdx-bill-tag pdx-bill-isum-chip pdx-bill-isum-branch"') && d.includes('href="#pdx-core-' + core + '" data-pdx-exec-jump="' + core + '"'), slug + ": " + g.label + " left half jumps to its branch on this page");
      ok(d.includes('<span class="pdx-exec-chip-down" aria-hidden="true">\u2193</span><span class="pdx-bill-isum-bl">'), slug + ": " + g.label + " left half starts with the down arrow");
      const want = g.core && /^[A-Za-z0-9_]+$/.test(g.core) ? g.core : (g.keys.find((k) => /^[A-Za-z0-9_]+$/.test(k)) || "");
      ok(d.includes('<a class="pdx-exec-chip-out" href="/i/' + encodeURIComponent(want) + '"'), slug + ": " + g.label + " Topic half opens /i/" + want);
      ok(d.includes('<span>Topic</span><span class="pdx-exec-chip-out-a" aria-hidden="true">\u2197</span></a>'), slug + ": " + g.label + " right half reads Topic with the up-right arrow");
    });
    ok(!html.includes("data-pdx-bill-also"), slug + ": no duplicate lower topic pill strip");
    ok(html.includes("<h2>Every issue this action touches</h2>") && html.includes("data-pdx-exec-corebranch="), slug + ": issue breakdown branches stay");
    ok(html.includes("data-pdx-exec-history"), slug + ": status history stays");
  }
}

console.log("── protected files untouched");
try {
  const changed = execFileSync("git", ["diff", "--name-only", "origin/main"], { cwd: ROOT }).toString().trim().split("\n").filter(Boolean);
  const prot = ["sw.js", "sitemap.xml", "db/sitemap-floor-pending.json", "netlify/lib/stance-person-names.mjs"];
  ok(!changed.some((f) => prot.includes(f)), "no protected file changed: " + changed.join(", "));
} catch (e) { console.log("  (git diff unavailable)"); }

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
