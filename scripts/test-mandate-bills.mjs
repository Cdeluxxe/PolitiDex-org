#!/usr/bin/env node
// The bills shaping each People's Mandate card (/mandate).
//
//   1  the reviewed source and the generated mandate-bills.json agree, and every
//      reform card on mandate.html has exactly one entry (and no entry is orphaned)
//   2  every bill entry has a real citation, a relation, a reason, a status, a
//      latest-action date and a Congress.gov source URL that matches its number;
//      a PolitiDex page is claimed only where bill-pages.js has one
//   3  wording: no banned framing, no score words
//   4  rendering: mandate-lane.js §6 paints the section — top three, "Show all",
//      the relation labels, the as-of line, escaping, and the honest no-bill note
//   5  the sort no longer reads the hardcoded data-up numbers; two submit buttons
//
// No network. node scripts/test-mandate-bills.mjs
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { makeSandbox } from "./gen-hero-showcase.mjs";
import { parseCitation, congressGovUrl } from "./gen-mandate-bills.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const R = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const SRC = JSON.parse(R("db/mandate-bills-source.json"));
const OUT = JSON.parse(R("mandate-bills.json"));
const MD = R("mandate.html");
const LANE = R("mandate-lane.js");
const PAGES = new Set([...R("bill-pages.js").matchAll(/^\s*"([^"]+)": 1,?$/gm)].map((m) => m[1]));

// ── 1 · one entry per card ────────────────────────────────────────────────
const cardIds = [...MD.matchAll(/handleAgendaVote\(this,'([^']+)','up'\)/g)].map((m) => m[1]);
eq((MD.match(/class="agenda-card /g) || []).length, cardIds.length, "cards: every agenda card has an up-vote id");
ok(cardIds.length >= 20, `cards: only ${cardIds.length} reform cards found`);
for (const id of cardIds) {
  ok(SRC.mandates[id], `source: card ${id} has no entry in db/mandate-bills-source.json`);
  ok(OUT.mandates[id], `json: card ${id} has no entry in mandate-bills.json`);
}
for (const id of Object.keys(OUT.mandates)) ok(cardIds.includes(id), `json: ${id} is not a card on mandate.html`);
ok(/^\d{4}-\d{2}-\d{2}$/.test(OUT.asOf || ""), "json: asOf is not a yyyy-mm-dd date");
for (const [id, m] of Object.entries(SRC.mandates)) {
  const o = OUT.mandates[id] || { bills: [] };
  eq(o.bills.map((b) => b.cit).join("|"), m.bills.map((b) => b.cit).join("|"), `json: ${id} bills differ from the reviewed source — rerun gen-mandate-bills`);
  m.bills.forEach((b, i) => {
    const g = o.bills[i] || {};
    eq(g.relation, b.relation, `json: ${id} ${b.cit} relation drifted from the source`);
    eq(g.why, b.why, `json: ${id} ${b.cit} reason drifted from the source`);
  });
  eq(o.none || "", m.none || "", `json: ${id} no-bill note drifted from the source`);
}

// ── 2 · every bill entry is sourced ───────────────────────────────────────
const STATUSES = new Set(["law", "passed_both", "passed_house", "passed_senate", "calendar", "reported", "committee", "introduced", "failed"]);
let nBills = 0;
for (const [id, m] of Object.entries(OUT.mandates)) {
  ok(m.bills.length > 0 || m.none, `json: ${id} has no bills and no honest note`);
  const seen = new Set();
  for (const b of m.bills) {
    nBills++;
    const where = `${id} ${b.cit}`;
    let p = null; try { p = parseCitation(b.cit); } catch (e) { failures.push(`json: ${where} is not a bill citation`); continue; }
    ok(p && Number.isInteger(b.congress) && b.congress >= 117, `json: ${where} has no congress`);
    ok(!seen.has(b.cit), `json: ${where} is listed twice on one card`); seen.add(b.cit);
    ok(b.relation === "direct" || b.relation === "affects", `json: ${where} relation is ${b.relation}`);
    ok(typeof b.why === "string" && b.why.length >= 20 && b.why.length <= 240, `json: ${where} reason is missing or too long`);
    ok(typeof b.title === "string" && b.title.length > 3, `json: ${where} has no title`);
    ok(STATUSES.has(b.status), `json: ${where} status ${b.status}`);
    ok(/^\d{4}-\d{2}-\d{2}$/.test(b.latestDate || ""), `json: ${where} has no latest-action date`);
    ok(b.latestDate <= OUT.asOf, `json: ${where} latest action is after asOf`);
    ok(typeof b.latestAction === "string" && b.latestAction.length > 3, `json: ${where} has no latest action text`);
    eq(b.url, congressGovUrl(b.cit, b.congress), `json: ${where} source URL does not match its number`);
    ok(/^https:\/\/www\.congress\.gov\/bill\//.test(b.url), `json: ${where} source URL is not Congress.gov`);
    if (b.status === "law") ok(/^\d+-\d+$/.test(b.law || ""), `json: ${where} is a law with no public law number`);
    const hasPage = PAGES.has(`${b.congress}/${b.cit}`);
    if (b.page) {
      ok(hasPage, `json: ${where} claims a PolitiDex page bill-pages.js does not have`);
      eq(b.page, "/b/" + encodeURIComponent(String(b.congress)) + "/" + encodeURIComponent(b.cit), `json: ${where} page path`);
    } else ok(!hasPage, `json: ${where} has a PolitiDex page that is not linked`);
  }
}
ok(nBills >= 40, `json: only ${nBills} bill entries`);

// ── 3 · wording ───────────────────────────────────────────────────────────
// Official CRS summaries are the record's own words (e.g. the Broadband Equity,
// Access, and Deployment Program). They are not scanned for banned framing;
// the reviewed source, reasons and our own labels still are.
const words = JSON.stringify(SRC) + JSON.stringify(OUT)
  .replace(/"latestAction":"[^"]*"/g, "")
  .replace(/"title":"[^"]*"/g, "")
  .replace(/"summary(?:More|Source|Url)?":"[^"]*"/g, "");
for (const bad of [/\bequity\b/i, /utah[- ]first/i, /\bscore[sd]?\b(?!,? no direction)/i, /Direction Match/]) {
  const hit = words.replace(/No score, no direction/g, "").match(bad);
  ok(!hit, `wording: "${hit && hit[0]}" appears in the mandate bills data`);
}

// ── 4 · rendering ─────────────────────────────────────────────────────────
const w = makeSandbox();
w.document.getElementById = () => null;
w.document.querySelector = () => null;
w.document.querySelectorAll = () => [];
w.document.body = { appendChild() {}, addEventListener() {}, classList: { add() {}, remove() {} }, style: {} };
vm.runInContext(LANE, vm.createContext(w), { filename: "mandate-lane.js" });
const MB = w.PDXMandateBills;
ok(MB && typeof MB.sectionHtml === "function", "render: mandate-lane.js does not publish PDXMandateBills.sectionHtml");
if (MB) {
  const stocks = OUT.mandates["agenda-stocks"];
  const h = MB.sectionHtml(stocks, OUT.asOf);
  eq((h.match(/class="mbill-item"/g) || []).length, stocks.bills.length, "render: one row per bill");
  eq((h.match(/ hidden data-mbill-more/g) || []).length, Math.max(0, stocks.bills.length - 3), "render: rows past the third start hidden");
  ok(h.includes(`Show all ${stocks.bills.length} bills`), "render: no Show all control");
  ok(h.includes("Bills shaping this"), "render: no section heading");
  ok(h.includes("Directly related"), "render: no Directly related label");
  ok(h.includes('href="/b/119/H.R.%207008"'), "render: a bill with a PolitiDex page does not link to it");
  ok(/class="mbill-cit" href="\/b\/119\/S\.%201498"/.test(h), "render: a bill with a PolitiDex page does not link to it");
  // The CRS citation may (and should) link to Congress.gov; the bill's own cit must not.
  ok(!/class="mbill-cit"[^>]*congress\.gov\/bill\/119th-congress\/senate-bill\/1498/.test(h), "render: a bill with a PolitiDex page links to Congress.gov instead");
  const ext = MB.sectionHtml({ bills: [{ cit: "S. 2", congress: 119, relation: "direct", why: "w", title: "T", status: "committee", latestDate: "2026-01-02", url: "https://www.congress.gov/bill/119th-congress/senate-bill/2" }] }, "2026-12-02");
  ok(/href="https:\/\/www\.congress\.gov\/bill\/119th-congress\/senate-bill\/2" target="_blank" rel="noopener"/.test(ext), "render: a bill without a page does not link to Congress.gov");
  ok(/Status as of [A-Z][a-z]{2} \d{1,2}, \d{4}/.test(h), "render: no as-of date");
  const lt = MB.sectionHtml({ bills: [{ cit: "H.R. 1", congress: 119, relation: "affects", why: "<img src=x onerror=alert(1)>", title: "A & B", status: "law", law: "119-21", latestDate: "2025-07-04", url: "https://www.congress.gov/bill/119th-congress/house-bill/1" }] }, "2026-12-02");
  ok(!lt.includes("<img"), "render: the reason is not escaped");
  ok(lt.includes("Closely affects") && lt.includes("P.L. 119-21") && lt.includes("Jul 4, 2025"), "render: label, law number or date missing");
  ok(!lt.includes("mbill-toggle"), "render: Show all drawn for a single bill");
  ok(MB.sectionHtml({ bills: [] }, "2026-12-02").includes("No bill in Congress yet"), "render: an empty card does not say so");
  const age = OUT.mandates["agenda-agecap"];
  ok(age && age.none && !(age.bills || []).length, "json: a no-bill card is missing its honest note");
  const ageH = MB.sectionHtml(age, OUT.asOf);
  ok(ageH.includes("mbill-none") && ageH.includes(age.none), "render: a card with no bills does not show its honest note");
  ok(!ageH.includes("No bill in Congress yet"), "render: a card with a note still falls back to the generic line");
  const civ = MB.sectionHtml(OUT.mandates["agenda-civics"], OUT.asOf);
  ok(civ.includes("mbill-none"), "render: the honest no-bill note is not shown");
  // A closely-affecting law must not outrank a directly related bill that passed one chamber.
  ok(MB.stageOf(OUT.mandates["agenda-stocks"]) > MB.stageOf(OUT.mandates["agenda-omnibus"]), "sort: a related law outranks a direct bill that passed the House");
}

// ── 5 · sort and submit buttons ───────────────────────────────────────────
ok(!/dataset\.up\b/.test(LANE), "sort: mandate-lane.js still reads the hardcoded data-up numbers");
ok(/sortEl\.value = '';/.test(LANE), "sort: the reform hub no longer opens in the featured order");
eq((MD.match(/onclick="openAgendaSubmit\(\)"/g) || []).length, 2, "cta: the page should carry exactly two submit buttons (hero and bottom bar)");
ok(!/Ranked by community upvotes/.test(MD), "cta: the bottom bar still claims a ranking by upvotes");
ok(/<option value="congress">Furthest in Congress<\/option>/.test(MD), "sort: no Furthest in Congress option");

if (failures.length) {
  console.error(`✗ mandate bills: ${passed} checks passed, ${failures.length} failed`);
  for (const f of failures) console.error("   ✗ " + f);
  process.exit(1);
}
console.log(`✓ mandate bills: ${passed} checks passed (${Object.keys(OUT.mandates).length} cards, ${nBills} bill entries)`);
