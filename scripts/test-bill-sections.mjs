#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-bill-sections.mjs — unit + repo tests for the bill-section verifier
// ─────────────────────────────────────────────────────────────────────────────
//   1. Official bill text parser (federal Divisions/Titles/Sections, ignoring
//      quoted statutory amendments, GPO <<NOTE:...>> cleanup, Utah sections).
//   2. Live official-vs-PolitiDex comparison (verified citations, unmatched
//      citations, broken #:~:text= deep-link fragments, absent titles/sections).
//   3. Offline deterministic audit rules (missing record/source/status/history,
//      unmapped bills, missing/truncated effect lines, missing citations/anchors,
//      truncated titles, bill-official.json panel sync).
//   4. Full 1,012-bill repo baseline sanity check (zero crashes, zero broken
//      anchors on cited full-text cards, 119|H.R. 11270 passes cleanly).
//   5. PR CI gate simulation (strictly rejects added/modified bills with
//      uncovered or truncated sections and accepts clean bills).
//
//   node scripts/test-bill-sections.mjs
// ─────────────────────────────────────────────────────────────────────────────
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  parseOfficialBillSections,
  parseCitationString,
  extractTrackedSections,
  compareOfficialVsTracked,
  auditBillDoc,
  auditAllBills,
  isTruncatedText,
} from "./verify-bill-sections.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, m + " — expected " + JSON.stringify(b) + ", got " + JSON.stringify(a));
const section = (t) => console.log("\n   ── " + t);

section("1. Official bill text parser (federal & Utah)");
{
  const sampleFederalHtml = [
    "<html><body><pre>",
    "DIVISION A--AGRICULTURE AND FOOD",
    "TITLE I--COMMODITIES",
    "SECTION 1. SHORT TITLE; TABLE OF CONTENTS.",
    "Sec. 101. Commodity price support.",
    "SEC. 102. CROP INSURANCE REFORM.",
    "``SEC. 999. QUOTED STATUTORY AMENDMENT TO IGNORE.",
    '"SEC. 998. DOUBLE-QUOTED STATUTE TO IGNORE.',
    "TITLE II--<<NOTE: Appropriations.>> CONSERVATION",
    "SEC. 201. SOIL HEALTH GRANTS.",
    "</pre></body></html>",
  ].join("\n");

  const parsed = parseOfficialBillSections(sampleFederalHtml, { format: "federal" });
  eq(parsed.divisions.length, 1, "parses 1 division");
  eq(parsed.divisions[0].id, "A", "division A id");
  eq(parsed.titles.length, 2, "parses 2 titles");
  eq(parsed.titles[1].title, "CONSERVATION", "strips GPO <<NOTE:...>> from title");
  const secIds = parsed.sections.map((s) => s.id);
  ok(secIds.includes("1"), "parses SECTION 1.");
  ok(secIds.includes("101"), "parses TOC Sec. 101.");
  ok(secIds.includes("102"), "parses body SEC. 102.");
  ok(secIds.includes("201"), "parses body SEC. 201.");
  ok(!secIds.includes("999"), "ignores backtick-quoted statutory SEC. 999");
  ok(!secIds.includes("998"), "ignores double-quoted statutory SEC. 998");

  const sampleUtahHtml = "<html><body><p>Section 1. Section 58-37-8 is amended to read:</p><p>Section 2. Effective date.</p></body></html>";
  const parsedUt = parseOfficialBillSections(sampleUtahHtml, { format: "utah" });
  eq(parsedUt.sections.length, 2, "parses 2 Utah sections");
  eq(parsedUt.sections[0].id, "1", "Utah section 1");
}

section("2. Citation parser & live official-vs-PolitiDex comparison");
{
  const rangeCites = parseCitationString("Secs. 12401\u201312404");
  eq(rangeCites.length, 4, "expands Secs. 12401-12404 into 4 sections");
  eq(rangeCites[0].id, "12401", "range start 12401");
  eq(rangeCites[3].id, "12404", "range end 12404");

  const official = parseOfficialBillSections([
    "TITLE I--COMMODITIES",
    "SEC. 101. FARM PROGRAMS.",
    "SEC. 102. CROP INSURANCE.",
    "TITLE II--CONSERVATION",
    "SEC. 201. WETLANDS.",
  ].join("\n"));

  const cleanDoc = {
    t: "Sample Farm Bill",
    m: [
      { i: "Farm Programs", k: "farm_programs", r: "Sec. 101", u: "https://www.govinfo.gov/content/pkg/BILLS-119hr999eh/html/BILLS-119hr999eh.htm#:~:text=SEC.%20101." },
      { i: "Conservation", k: "conservation", r: "Title II", u: "https://www.govinfo.gov/content/pkg/BILLS-119hr999eh/html/BILLS-119hr999eh.htm#:~:text=TITLE%20II" },
    ],
  };
  const cleanCmp = compareOfficialVsTracked("119|H.R. 999", cleanDoc, official, "https://www.govinfo.gov/content/pkg/BILLS-119hr999eh/html/BILLS-119hr999eh.htm");
  eq(cleanCmp.citationsValid, true, "valid citations & fragments pass");
  eq(cleanCmp.verifiedCitations.length, 2, "both citations verified");
  eq(cleanCmp.verifiedFragments, 2, "both fragments verified");
  eq(cleanCmp.coveredTitles.length, 2, "both titles covered (Title I via Sec. 101, Title II directly)");
  eq(cleanCmp.absentSectionsCount, 2, "reports 2 uncovered sections (102, 201)");

  const brokenDoc = {
    t: "Sample Broken Bill",
    m: [
      { i: "Phantom Section", k: "phantom", r: "Sec. 9999", u: "https://www.govinfo.gov/content/pkg/BILLS-119hr999eh/html/BILLS-119hr999eh.htm#:~:text=SEC.%209999." },
    ],
  };
  const brokenCmp = compareOfficialVsTracked("119|H.R. 999", brokenDoc, official, "https://www.govinfo.gov/content/pkg/BILLS-119hr999eh/html/BILLS-119hr999eh.htm");
  eq(brokenCmp.citationsValid, false, "phantom citation fails live check");
  eq(brokenCmp.unmatchedCitations.length, 1, "flags 1 unmatched citation");
  eq(brokenCmp.brokenFragments.length, 1, "flags 1 broken text fragment");
}

section("3. Offline audit rules & PR gate rejection of uncovered/truncated bills");
{
  ok(isTruncatedText("Prohibits funds from being used for\u2026", 4), "detects ellipsis-truncated title");
  ok(isTruncatedText("Short...", 4), "detects three-dot truncated text");
  ok(!isTruncatedText("Farm, Food, and National Security Act of 2026", 4), "accepts normal title");

  const goodBill = {
    s: "119", n: "H.R. 9000", c: "house", t: "Clean Test Act of 2026",
    rs: "https://www.congress.gov/bill/119th-congress/house-bill/9000",
    st: "passed_house", sl: "Passed the House",
    h: [{ d: "2026-12-01", a: "Introduced in the House", x: "Introduced in House" }],
    m: [{
      i: "Farm Programs", k: "farm_programs",
      l: "Would renew commodity support programs through 2031.",
      d: "s", r: "Sec. 101",
      u: "https://www.govinfo.gov/content/pkg/BILLS-119hr9000eh/html/BILLS-119hr9000eh.htm#:~:text=SEC.%20101.",
    }],
  };
  const goodRes = auditBillDoc("119|H.R. 9000", goodBill, { records: { "119|H.R. 9000": {} }, officialDocs: { "119|H.R. 9000": {} } });
  eq(goodRes.pass, true, "clean bill passes all checks");
  eq(goodRes.strictPass, true, "clean bill passes PR gate");

  const badBill = {
    s: "119", n: "H.R. 9001", c: "house", t: "Truncated bill title\u2026",
    m: [{
      i: "Energy", k: "energy",
      l: "",
      u: "https://www.govinfo.gov/content/pkg/BILLS-119hr9001eh/html/BILLS-119hr9001eh.htm",
    }, {
      i: "Taxes", k: "taxes",
      l: "Cuts corporate tax rates across the board for small businesses.",
      r: "Sec. 201",
      u: "https://www.govinfo.gov/content/pkg/BILLS-119hr9001eh/html/BILLS-119hr9001eh.htm",
    }],
  };
  const badRes = auditBillDoc("119|H.R. 9001", badBill, { records: {}, officialDocs: {} });
  eq(badRes.strictPass, false, "incomplete/truncated bill fails PR gate");
  const badKinds = new Set(badRes.flags.map((f) => f.kind));
  ok(badKinds.has("missing_record"), "flags missing_record");
  ok(badKinds.has("missing_source_url"), "flags missing_source_url");
  ok(badKinds.has("missing_status"), "flags missing_status");
  ok(badKinds.has("missing_history"), "flags missing_history");
  ok(badKinds.has("truncated_title"), "flags truncated_title");
  ok(badKinds.has("missing_effect_line"), "flags missing_effect_line");
  ok(badKinds.has("missing_section_citation"), "flags missing_section_citation");
  ok(badKinds.has("missing_section_anchor"), "flags missing_section_anchor on cited full-text URL without #:~:text=");
}

section("4. Repo baseline audit across all 1,012 bills");
{
  const repoReport = auditAllBills(ROOT);
  ok(repoReport.summary.totalBills >= 1000, "scans all 1,000+ bills in db/bill-docs.json (" + repoReport.summary.totalBills + ")");
  eq(repoReport.summary.categoryCounts.missing_section_anchor || 0, 0, "zero cited full-text cards missing #:~:text= anchor on main");
  eq(repoReport.summary.categoryCounts.missing_card_source_url || 0, 0, "zero topic cards missing valid https:// source URL");
  eq(repoReport.summary.categoryCounts.truncated_effect_line || 0, 0, "zero truncated effect lines on main");
  eq(repoReport.summary.categoryCounts.official_panel_mismatch || 0, 0, "zero db/bill-docs.json vs bill-official.json panel mismatches");

  const hr11270 = repoReport.results.find((r) => r.key === "119|H.R. 11270");
  ok(Boolean(hr11270), "119|H.R. 11270 present in repo audit");
  eq(hr11270.pass, true, "119|H.R. 11270 passes all offline section checks");
  eq(hr11270.citedCount, 6, "119|H.R. 11270 has 6/6 cited sections");
  eq(hr11270.anchoredCount, 6, "119|H.R. 11270 has 6/6 deep-linked section anchors");
}

console.log("\n" + (failures.length === 0 ? "✓" : "✗") + " test-bill-sections: " + passed + " passed, " + failures.length + " failed");
if (failures.length > 0) {
  for (const f of failures) console.error("  FAIL:", f);
  process.exit(1);
}
