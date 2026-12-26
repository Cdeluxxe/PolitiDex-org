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
  verifyBillLive,
  billTextVersions,
  isMultiVersionBill,
  isNominationDoc,
  ratchetChangedBills,
  getChangedBills,
} from "./verify-bill-sections.mjs";
import { execFileSync } from "node:child_process";
import os from "node:os";
import fs from "node:fs";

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
  eq(hr11270.citedCount, 22, "119|H.R. 11270 has 22/22 cited sections");
  eq(hr11270.anchoredCount, 22, "119|H.R. 11270 has 22/22 deep-linked section anchors");
}


section("5. Versioned bill text (multi-version live check)");
{
  const IS = "https://www.govinfo.gov/content/pkg/BILLS-119s9001is/html/BILLS-119s9001is.htm";
  const EAS = "https://www.govinfo.gov/content/pkg/BILLS-119hr9002eas/html/BILLS-119hr9002eas.htm";
  const pages = {
    [IS]: ["DIVISION A--FIRST", "TITLE I--ONE", "SEC. 101. ALPHA.", "SEC. 102. BETA.", "TITLE II--TWO", "SEC. 201. GAMMA.", "SEC. 243. OLD ONLY."].join("\n"),
    [EAS]: ["DIVISION A--FIRST", "TITLE I--ONE", "SEC. 101. ALPHA.", "SEC. 102. BETA.", "TITLE II--TWO", "SEC. 201. GAMMA.", "TITLE V--NUCLEAR", "SEC. 501. REACTORS.", "SEC. 502. FUEL.", "TITLE VI--OTHER", "SEC. 601. FIRES."].join("\n"),
  };
  const calls = [];
  const fakeFetch = async (url) => {
    const base = String(url).split("#")[0];
    calls.push(base);
    return pages[base] ? { ok: true, status: 200, text: async () => pages[base] } : { ok: false, status: 404, text: async () => "" };
  };
  const base = () => ({
    s: "119", n: "S. 9001", t: "Sample Multi-Version Act",
    ct: { v: "eas", l: "Senate substitute", u: EAS },
    h: [
      { d: "2026-01-01", a: "Introduced", x: "Introduced in Senate", u: IS, vl: "Introduced text" },
      { d: "2026-02-01", a: "Floor action", x: "Substitute agreed to" },
    ],
    m: [
      { i: "Alpha", k: "alpha", r: "Sec. 101", u: IS + "#:~:text=SEC.%20101." },
      { i: "Nuclear", k: "nuclear", r: "Secs. 501–502", u: EAS + "#:~:text=SEC.%20501." },
      { i: "Fires", k: "fires", r: "Sec. 601", u: EAS + "#:~:text=SEC.%20601." },
    ],
    ld: { rows: [
      { k: "alpha", i: "Alpha", r: ["Div. A, Title I, Sec. 101", "Title V, Secs. 501-502 (substitute only)"], u: IS },
      { k: "old", i: "Old", r: ["Sec. 243"], u: IS },
    ] },
  });

  const v = billTextVersions(base());
  eq(v.length, 2, "collects current official text + history version URL");
  eq(v[0].url, EAS, "current official text listed first");
  eq(v[1].url, IS, "introduced text kept from the history row");
  ok(isMultiVersionBill(base()), "bill with ct/history text URLs is multi-version");
  ok(!isMultiVersionBill({ m: [{ u: IS }] }), "bill without stored versions stays single-version");

  calls.length = 0;
  const good = await verifyBillLive("119|S. 9001", base(), fakeFetch);
  ok(good.multiVersion === true, "live check runs the multi-version path");
  eq(good.citationsValid, true, "per-version citations & fragments all pass");
  eq(good.unmatchedCitations.length, 0, "no unmatched citations across versions");
  eq(good.brokenFragments.length, 0, "no broken fragments across versions");
  eq(good.trackedCounts.citations, 8, "counts 8 distinct citations (Div. A, Title I, 101, 501, 502, Title V, 601, 243)");
  eq(good.verifiedCitations.length, good.trackedCounts.citations, "every distinct citation verified in its own version");
  eq(good.verifiedFragments, 3, "3 deep-link fragments verified");
  eq(new Set(calls).size, 2, "fetches each distinct version once");
  eq(calls.length, 2, "no repeated fetch of the same version");
  const eas = good.versions.find((x) => x.url === EAS);
  const is = good.versions.find((x) => x.url === IS);
  ok(eas && eas.citationsChecked > 0 && eas.citationsVerified === eas.citationsChecked, "substitute version: its citations verified against EAS");
  ok(is && is.citationsChecked > 0 && is.citationsVerified === is.citationsChecked, "introduced version: its citations verified against IS");
  ok(good.verifiedCitations.includes("sec:501") && good.verifiedCitations.includes("sec:243"), "substitute-only Sec. 501 and introduced-only Sec. 243 both verified");

  // Cross-version mismatch: a substitute-only card still pointing at the introduced text.
  const mismatch = base();
  mismatch.m[1] = { i: "Nuclear", k: "nuclear", r: "Secs. 501–502", u: IS + "#:~:text=SEC.%20501." };
  const bad = await verifyBillLive("119|S. 9001", mismatch, fakeFetch);
  eq(bad.citationsValid, false, "card pointing at the older version fails");
  ok(bad.unmatchedCitations.some((u) => u.citation === "sec:501" && u.checkedAgainst.includes(IS)), "flags Sec. 501 checked against the introduced text");
  ok(bad.unmatchedCitations.some((u) => u.citation === "sec:501" && u.foundInOtherVersion.includes(EAS)), "names the substitute version that does contain Sec. 501");
  ok(bad.brokenFragments.some((b) => b.fragment === "SEC. 501." && b.checkedAgainst === IS), "flags the SEC. 501. deep link on the introduced URL as broken");

  // A ledger ref marked substitute is checked against the current text even when its row links the introduced text.
  const ledgerOnly = base();
  ledgerOnly.ld.rows[0].r = ["Title V, Secs. 501-502 (substitute only)"];
  ledgerOnly.m = ledgerOnly.m.filter((x) => x.k !== "nuclear");
  const lo = await verifyBillLive("119|S. 9001", ledgerOnly, fakeFetch);
  eq(lo.citationsValid, true, "ledger '(substitute only)' refs are checked against the current official text");

  // Repo: S. 5653 stores the versioned-history pattern.
  const docs = JSON.parse(fs.readFileSync(path.join(ROOT, "db/bill-docs.json"), "utf8")).docs;
  const s5653 = docs["119|S. 5653"];
  ok(Boolean(s5653 && s5653.ct), "119|S. 5653 stores a current official text (ct)");
  eq(s5653.ct && s5653.ct.u, "https://www.govinfo.gov/content/pkg/BILLS-119hr2347eas/html/BILLS-119hr2347eas.htm", "119|S. 5653 current official text is the Senate substitute (H.R. 2347 EAS)");
  const intro = (s5653.h || []).find((x) => x.a === "Introduced" && x.d === "2026-09-30");
  eq(intro && intro.u, "https://www.govinfo.gov/content/pkg/BILLS-119s5653is/html/BILLS-119s5653is.htm", "119|S. 5653 keeps the introduced text on its Introduced history row");
  const urls = (s5653.m || []).map((x) => x.u || "").concat((s5653.ld.rows || []).map((x) => x.u || ""));
  ok(!urls.some((u) => /CREC-2026-11-10-pt1-PgS5471-2/.test(u)), "no S. 5653 card or ledger row links the wrong CREC page (SA 6884)");
  ok(!urls.some((u) => /BILLS-119hr2347enr/.test(u)), "no S. 5653 card or ledger row links the enrolled text instead of the Senate substitute");
  for (const k of ["nuclear_power", "enviro_balance", "gov_transparency", "disaster_resilience"]) {
    const card = s5653.m.find((x) => x.k === k);
    ok(card && card.u.startsWith("https://www.govinfo.gov/content/pkg/BILLS-119hr2347eas/") && card.u.includes("#:~:text="), k + " card links the Senate substitute with a deep link");
  }
  const official = JSON.parse(fs.readFileSync(path.join(ROOT, "bill-official.json"), "utf8")).docs["119|S. 5653"];
  ok(official && Array.isArray(official.ct) && official.ct[2] === s5653.ct.u, "bill-official.json carries the current official text for the panel");
  ok(official && official.h.some((x) => x[3] === intro.u), "bill-official.json carries the introduced text URL on the Introduced row");
}


section("6. Nomination exemption & no-regression ratchet for --changed");
{
  const docs = JSON.parse(fs.readFileSync(path.join(ROOT, "db/bill-docs.json"), "utf8")).docs;
  const noms = Object.keys(docs).filter((k) => isNominationDoc(k, docs[k]));
  eq(noms.length, 10, "detects the 10 executive nominations in db/bill-docs.json");
  ok(isNominationDoc("119|Blanche — AG", docs["119|Blanche — AG"]), "Blanche — AG is a nomination");
  ok(isNominationDoc("119|Clayton — DNI", docs["119|Clayton — DNI"]), "Clayton — DNI is a nomination");
  ok(isNominationDoc("119|PN11-7", docs["119|PN11-7"]), "PN11-7 is a nomination");
  ok(!isNominationDoc("119|H.R. 11270", docs["119|H.R. 11270"]), "H.R. 11270 is not a nomination");
  ok(!isNominationDoc("119|S.J.Res. 197", docs["119|S.J.Res. 197"]), "S.J.Res. 197 is not a nomination");
  const nom = {
    s: "119", n: "Blanche — AG", c: "senate", t: "Nomination of Todd Blanche to be Attorney General",
    rs: "https://www.congress.gov/nomination/119th-congress/1", st: "confirmed", sl: "Confirmed",
    h: [{ d: "2026-01-01", a: "Received", x: "Received in the Senate" }],
    m: [{ i: "Justice", k: "justice", l: "Nomination of the Attorney General.", u: "https://www.congress.gov/nomination/119th-congress/1" }],
  };
  const nomRes = auditBillDoc("119|Blanche — AG", nom, { records: { "119|Blanche — AG": {} }, officialDocs: { "119|Blanche — AG": {} } });
  ok(!nomRes.flags.some((f) => f.kind === "missing_section_citation"), "nomination is not flagged missing_section_citation");
  eq(nomRes.strictPass, true, "nomination without section citations passes the PR gate");
  const billNoCite = { ...nom, n: "H.R. 9999", t: "Some Act" };
  const billRes = auditBillDoc("119|H.R. 9999", billNoCite, { records: { "119|H.R. 9999": {} }, officialDocs: { "119|H.R. 9999": {} } });
  ok(billRes.flags.some((f) => f.kind === "missing_section_citation"), "a real bill without section citations is still flagged");
  for (const k of noms) {
    const r = auditBillDoc(k, docs[k], {});
    ok(!r.flags.some((f) => f.kind === "missing_section_citation"), k + " carries no missing_section_citation flag in the repo audit");
  }

  // Ratchet on a throwaway git repo: base commit, then a cleanup change.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pdx-ratchet-"));
  const git = (...a) => execFileSync("git", a, { cwd: tmp, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  fs.mkdirSync(path.join(tmp, "db"));
  const textUrl = "https://www.govinfo.gov/content/pkg/BILLS-119hr8000eh/html/BILLS-119hr8000eh.htm";
  const baseBill = {
    s: "119", n: "H.R. 8000", c: "house", t: "Baseline Gaps Act",
    m: [
      { i: "Energy", k: "energy", l: "Funds grid upgrades.", u: "https://www.congress.gov/bill/119th-congress/house-bill/8000" },
      { i: "Taxes", k: "taxes", l: "", d: "s", r: "Sec. 201", u: textUrl + "#:~:text=SEC.%20201." },
    ],
  };
  const write = (docsObj, records, official) => {
    fs.writeFileSync(path.join(tmp, "db/bill-docs.json"), JSON.stringify({ docs: docsObj }));
    fs.writeFileSync(path.join(tmp, "db/bill-record.json"), JSON.stringify({ records }));
    fs.writeFileSync(path.join(tmp, "bill-official.json"), JSON.stringify({ docs: official }));
  };
  write({ "119|H.R. 8000": baseBill }, {}, {});
  git("init", "-q");
  git("add", ".");
  git("-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-q", "-m", "base");

  // Cleanup: add record/status/history, leave the pre-existing citation + effect gaps.
  const cleaned = { ...baseBill, rs: "https://www.congress.gov/bill/119th-congress/house-bill/8000", st: "passed_house", sl: "Passed the House", h: [{ d: "2026-01-01", a: "Introduced", x: "Introduced in House" }] };
  write({ "119|H.R. 8000": cleaned }, { "119|H.R. 8000": {} }, { "119|H.R. 8000": {} });
  let changed = getChangedBills(tmp, "HEAD");
  eq(changed.length, 1, "ratchet: cleanup change is detected as 1 modified bill");
  eq(changed[0] && changed[0].status, "modified", "ratchet: pre-existing bill is tagged modified");
  let rows = ratchetChangedBills(tmp, "HEAD", changed);
  ok(rows[0].ratchetPass, "ratchet: baseline cleanup that fixes record/status/history passes despite remaining baseline gaps");
  ok(rows[0].baseline.some((f) => f.kind === "missing_section_citation"), "ratchet: remaining baseline missing_section_citation reported as warning");
  ok(rows[0].baseline.some((f) => f.kind === "missing_effect_line"), "ratchet: remaining baseline missing_effect_line reported as warning");
  ok(rows[0].fixed.includes("missing_record"), "ratchet: reports fixed baseline gaps");

  // Worsened: remove the one existing citation.
  const worse = { ...cleaned, m: [cleaned.m[0], { ...cleaned.m[1], r: "" }] };
  write({ "119|H.R. 8000": worse }, { "119|H.R. 8000": {} }, { "119|H.R. 8000": {} });
  rows = ratchetChangedBills(tmp, "HEAD", getChangedBills(tmp, "HEAD"));
  ok(!rows[0].ratchetPass, "ratchet: modified bill that worsens missing_section_citation fails");

  // New gate flag: truncate the title.
  const newFlag = { ...cleaned, t: "Baseline Gaps Act…" };
  write({ "119|H.R. 8000": newFlag }, { "119|H.R. 8000": {} }, { "119|H.R. 8000": {} });
  rows = ratchetChangedBills(tmp, "HEAD", getChangedBills(tmp, "HEAD"));
  ok(rows[0].regressions.some((f) => f.kind === "truncated_title"), "ratchet: modified bill that introduces a new gate flag fails");

  // Added bill with a gate flag fails; clean added bill passes.
  const addedBad = { s: "119", n: "H.R. 8001", c: "house", t: "New Bill", m: [{ i: "Energy", k: "energy", l: "Funds grid upgrades.", u: "https://www.congress.gov/bill/119th-congress/house-bill/8001" }] };
  write({ "119|H.R. 8000": baseBill, "119|H.R. 8001": addedBad }, {}, {});
  changed = getChangedBills(tmp, "HEAD");
  eq(changed.length === 1 && changed[0].status, "added", "ratchet: new bill is tagged added");
  rows = ratchetChangedBills(tmp, "HEAD", changed);
  ok(!rows[0].ratchetPass, "ratchet: newly added bill with gate flags fails");
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log("\n" + (failures.length === 0 ? "✓" : "✗") + " test-bill-sections: " + passed + " passed, " + failures.length + " failed");
if (failures.length > 0) {
  for (const f of failures) console.error("  FAIL:", f);
  process.exit(1);
}
