#!/usr/bin/env node
// Official CRS summaries on People's Mandate bills (and the two "What's packed
// in" omnibus pages, which are already on that list).
//
//   1  core: strip HTML, drop a title lead, pick the latest version, cut a
//      blurb and a Read-more stretch, fall back to nothing when there is no text
//   2  parse both the Congress.gov API shape and a GovInfo BILLSTATUS block
//   3  the committed file covers mandate bills only; a bill with no CRS summary
//      is omitted, not invented; H.R. 5371 and H.R. 8469 are present
//   4  mandate-bills.json folds the blurb onto those bills, and the lane paints
//      it with "Read more" and a CRS citation; a bill with no summary is title-only
//   5  bill-docs and the edge helper carry the same blurb; a state sitting would
//      not match the CRS key
//   6  wording: no score, direction or banned framing; env var is the name only
//
// No network. node scripts/test-crs-summaries.mjs
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { makeSandbox } from "./gen-hero-showcase.mjs";
import {
  stripHtml, dropTitleLead, blurbOf, moreOf, pickLatest, parseApiSummaries,
  parseBillstatusSummaries, recordOf, billKey, lookup, targetKeys, apiKey,
  sourceLabel, BLURB_MAX,
} from "./crs-summary-core.mjs";
import { attachCrsFields, parseCitation as parseCitMandate } from "./gen-mandate-bills.mjs";
import { parseCitation as parseCitCore } from "./crs-summary-core.mjs";
import { billDocs } from "./gen-bill-docs.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const R = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

// ── 1 · core ──────────────────────────────────────────────────────────────
const html = "<p><strong>Stop Insider Trading Act</strong></p><p>This bill generally prohibits Members of Congress and their spouses and dependent children from purchasing stocks.</p><p>Violations are subject to a fee.</p>";
const stripped = stripHtml(html);
ok(!/<|>/.test(stripped), "strip: HTML tags remain");
ok(/This bill generally prohibits/.test(stripped), "strip: body text dropped");
ok(/Stop Insider Trading Act/.test(stripped), "strip: heading kept until dropTitleLead");
eq(dropTitleLead(stripped, "Stop Insider Trading Act").startsWith("This bill"), true, "dropTitleLead: heading not removed");
const blurb = blurbOf(html, "Stop Insider Trading Act");
ok(blurb.startsWith("This bill generally prohibits"), "blurb: does not start at the useful sentence");
ok(blurb.length <= BLURB_MAX, "blurb: longer than BLURB_MAX");
ok(!/</.test(blurb), "blurb: still has tags");
const long = "This bill does one thing. " + "It also does more. ".repeat(80);
const b2 = blurbOf(long, "");
ok(b2.length <= BLURB_MAX && /…$|\.$/.test(b2), "blurb: a long text is not cut at a sentence or ellipsis");
ok(moreOf(long, "", b2).length > 0, "more: no Read-more stretch for a long text");
eq(moreOf("This bill is short.", "", "This bill is short."), "", "more: empty when the blurb already holds the whole text");
eq(blurbOf("", "Title"), "", "blurb: empty input is not empty");
eq(recordOf({ congress: 119, cit: "H.R. 1", title: "X", picked: null }), null, "record: no CRS text is not omitted");

// ── 2 · both official shapes ──────────────────────────────────────────────
const api = parseApiSummaries({
  summaries: [
    { text: "<p>Older write-up.</p>", actionDate: "2025-01-01", actionDesc: "Introduced in House", updateDate: "2025-01-02T00:00:00Z" },
    { text: "<p>Newer write-up.</p>", actionDate: "2025-06-01", actionDesc: "Passed House", updateDate: "2025-06-02T00:00:00Z" },
  ],
});
eq(pickLatest(api).text, "Newer write-up.", "api: latest version is not the most recently updated");
const xml = `<summaries><summary>
  <actionDate>2025-01-06</actionDate><actionDesc>Introduced in House</actionDesc>
  <updateDate>2025-01-31T22:22:03Z</updateDate>
  <text><![CDATA[<p>This joint resolution proposes an amendment to the Constitution establishing term limits.</p>]]></text>
</summary></summaries>`;
const fromXml = parseBillstatusSummaries(`<bill>${xml}</bill>`);
eq(fromXml.length, 1, "billstatus: one summary not read");
ok(fromXml[0].text.startsWith("This joint resolution"), "billstatus: CDATA/HTML not stripped");
eq(parseCitCore("H.J.Res. 12").code, parseCitMandate("H.J.Res. 12").code, "parseCitation: core and gen-mandate-bills drifted");

const rec = recordOf({ congress: 119, cit: "H.J.Res. 12", title: "Term Limits", picked: fromXml[0], source: "govinfo-billstatus", fetchedOn: "2026-12-03" });
ok(rec && rec.blurb.startsWith("This joint resolution") && rec.url.includes("house-joint-resolution/12"), "record: blurb or Congress.gov URL missing");
ok(/CRS summary/.test(sourceLabel(rec)) && /Introduced in House/.test(sourceLabel(rec)), "sourceLabel: CRS or action not named");

// ── 3 · committed file ────────────────────────────────────────────────────
const FILE = JSON.parse(R("db/crs-bill-summaries.json"));
const PUB = JSON.parse(R("crs-bill-summaries.json"));
const SRC = JSON.parse(R("db/mandate-bills-source.json"));
const DOCS = JSON.parse(R("db/bill-docs.json"));
const want = new Set(targetKeys(SRC, DOCS));
const have = Object.keys(FILE.bills || {});
ok(have.length >= 40, `file: only ${have.length} summaries on file`);
ok(have.every((k) => want.has(k)), "file: a stored bill is not a mandate / packed-in bill");
ok(FILE.bills["119|H.R. 5371"] && FILE.bills["119|H.R. 8469"], "file: an omnibus with What's packed in has no CRS summary");
ok(FILE.bills["119|H.R. 7008"] && /prohibits Members of Congress/i.test(FILE.bills["119|H.R. 7008"].blurb), "file: H.R. 7008 blurb missing");
ok(!FILE.bills["119|H.R. 1908"], "file: invented a summary for a bill CRS has not written up (H.R. 1908)");
eq(Object.keys(PUB.bills).sort().join("|"), have.sort().join("|"), "public file: keys drifted from db/");
eq(lookup(FILE, 119, "H.R. 7008").cit, "H.R. 7008", "lookup: H.R. 7008 not found");
eq(lookup(FILE, 2025, "H.B. 1"), null, "lookup: a state-style number is not ignored");
eq(apiKey({}), "", "apiKey: empty env is not empty");
eq(apiKey({ CONGRESS_GOV_API_KEY: "a", CONGRESS_API_KEY: "b" }), "a", "apiKey: CONGRESS_GOV_API_KEY does not win");
eq(apiKey({ CONGRESS_API_KEY: "b" }), "b", "apiKey: CONGRESS_API_KEY alias is ignored");
ok(!/CONGRESS_GOV_API_KEY\s*=\s*['\"][^'\"]+['\"]/.test(R("scripts/fetch-crs-summaries.mjs") + R("scripts/crs-summary-core.mjs")), "scripts: a literal key is in source");

// ── 4 · mandate-bills.json + lane ─────────────────────────────────────────
const OUT = JSON.parse(R("mandate-bills.json"));
let folded = 0;
for (const m of Object.values(OUT.mandates)) for (const b of m.bills) {
  const crs = FILE.bills[`${b.congress}|${b.cit}`];
  if (crs) {
    folded++;
    eq(b.summary, crs.blurb, `fold: ${b.cit} blurb drifted`);
    ok(b.summarySource && /CRS/.test(b.summarySource), `fold: ${b.cit} has no CRS source line`);
    if (crs.more) ok(b.summaryMore === crs.more, `fold: ${b.cit} Read-more stretch drifted`);
  } else {
    ok(!b.summary, `fold: ${b.cit} has a summary CRS does not`);
  }
}
ok(folded >= 40, `fold: only ${folded} bill entries carry a summary`);
eq(attachCrsFields({ cit: "H.R. 1908", congress: 119, title: "End Congressional Stock Trading Act", url: "https://example" }, FILE.bills).summary, undefined, "attach: a bill with no CRS summary was given one");

const w = makeSandbox();
w.document.getElementById = () => null;
w.document.querySelector = () => null;
w.document.querySelectorAll = () => [];
w.document.body = { appendChild() {}, addEventListener() {}, classList: { add() {}, remove() {} }, style: {} };
vm.runInContext(R("mandate-lane.js"), vm.createContext(w), { filename: "mandate-lane.js" });
const MB = w.PDXMandateBills;
ok(MB && typeof MB.sectionHtml === "function", "lane: PDXMandateBills.sectionHtml missing");
const stocks = MB.sectionHtml(OUT.mandates["agenda-stocks"], OUT.asOf);
ok(stocks.includes("data-mbill-sum") && stocks.includes("This bill generally prohibits"), "lane: H.R. 7008 blurb not painted");
ok(stocks.includes("Read more") && stocks.includes("mbill-more"), "lane: no Read more control");
ok(/CRS summary/.test(stocks), "lane: CRS is not cited");
ok(!/&lt;p&gt;|<p>This bill generally/.test(stocks.split("mbill-blurb")[1] || ""), "lane: raw HTML leaked into the blurb");
const bare = MB.sectionHtml({ bills: [{ cit: "H.R. 1908", congress: 119, relation: "direct", why: "A reason long enough to pass.", title: "End Congressional Stock Trading Act", status: "committee", latestDate: "2026-01-02", url: "https://www.congress.gov/bill/119th-congress/house-bill/1908" }] }, "2026-12-03");
ok(bare.includes("End Congressional Stock Trading Act") && !bare.includes("data-mbill-sum"), "lane: a bill with no CRS summary still grew a blurb");
ok(!bare.includes("<img"), "lane: escaping still works when there is no summary");
const evil = MB.sectionHtml({ bills: [{ cit: "H.R. 1", congress: 119, relation: "direct", why: "A reason long enough to pass.", title: "A & B", status: "committee", latestDate: "2026-01-02", url: "https://www.congress.gov/bill/119th-congress/house-bill/1", summary: "<img src=x onerror=alert(1)>This bill does a thing." }] }, "2026-12-03");
ok(!evil.includes("<img") && evil.includes("&lt;img"), "lane: the blurb is not escaped");

// ── 5 · bill-docs + edge ──────────────────────────────────────────────────
ok(DOCS.docs["119|H.R. 7008"] && DOCS.docs["119|H.R. 7008"].crs && DOCS.docs["119|H.R. 7008"].crs.b, "docs: H.R. 7008 has no crs field — rerun gen-bill-docs");
ok(DOCS.docs["119|H.R. 5371"] && DOCS.docs["119|H.R. 5371"].crs, "docs: packed-in H.R. 5371 has no crs field");
ok(!DOCS.docs["119|H.R. 1908"] || !DOCS.docs["119|H.R. 1908"].crs, "docs: invented a crs field for a bill with no summary");
const fresh = billDocs(ROOT);
eq(JSON.stringify(fresh["119|H.R. 7008"].crs), JSON.stringify(DOCS.docs["119|H.R. 7008"].crs), "docs: generator crs field is stale");
const edge = R("netlify/edge-functions/share-preview.ts");
ok(/function billCrsBlock/.test(edge) && /data-pdx-bill-crs/.test(edge) && /What this does/.test(edge), "edge: billCrsBlock missing");
ok(/billCrsBlock\(d\)/.test(edge), "edge: billDocBlock does not call billCrsBlock");
ok(/\.pdx-bill-crs/.test(R("bill.html")), "bill.html: no CRS styles");
ok(/crsRecord/.test(R("bill-detail.js")) && /crs-bill-summaries\.json/.test(R("bill-detail.js")), "bill-detail: no CRS lookup");
ok(/data-bd-crs-slot/.test(R("bill-detail.js")), "bill-detail: no gap slot to fill once the file loads");

// ── 6 · display only ──────────────────────────────────────────────────────
const touched = ["scripts/crs-summary-core.mjs", "scripts/fetch-crs-summaries.mjs", "mandate-lane.js", "bill-detail.js"];
for (const f of touched) {
  const src = R(f);
  ok(!/\b(yea_supports|lockerDecision|stanceScore|promoteToLive)\b/.test(src), `wording: ${f} touches scoring or locker logic`);
}
const crsBlock = R("netlify/edge-functions/share-preview.ts");
const onlyNew = crsBlock.slice(crsBlock.indexOf("function billCrsBlock"), crsBlock.indexOf("function billLedgerBlock"));
ok(onlyNew.includes("function billCrsBlock") && !/\b(yea_supports|lockerDecision|stanceScore|promoteToLive)\b/.test(onlyNew), "wording: billCrsBlock touches scoring or locker logic");
{
  const sw = R("sw.js");
  const ver = /const CACHE_VERSION = 'v(\d+)'/.exec(sw);
  ok(sw.includes("// v645 -") && ver && Number(ver[1]) >= 645, "sw: CACHE_VERSION logs the v645 bump and is v645 or later");
}

if (failures.length) {
  console.error(`✗ crs summaries: ${passed} checks passed, ${failures.length} failed`);
  for (const f of failures) console.error("   ✗ " + f);
  process.exit(1);
}
console.log(`✓ crs summaries: ${passed} checks passed (${have.length} bills with a CRS summary, ${want.size - have.length} without)`);
