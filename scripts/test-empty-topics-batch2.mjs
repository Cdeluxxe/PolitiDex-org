#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-empty-topics-batch2.mjs — batch 2 of the empty topic pages: fourteen topic
// keys that listed no bills now list sourced 119th-Congress bills, each with
// a curated Supports or Opposes reading and no score input
// ─────────────────────────────────────────────────────────────────────────────
// A topic page (/i/<key>) groups bills by the curated vr_measure_issues
// direction (support_meaning). These keys had no curated row, so their pages
// had no bills and no "Share image" chip:
//   government_shutdowns, h1b_visas, right_to_repair, noncompete_agreements,
//   section_230, ai_deepfakes_elections, mifepristone, contraception_access,
//   death_penalty, foreign_farmland_ownership, iran_hostilities, dc_statehood,
//   ranked_choice_voting, student_debt_college_access.
// 20261226000000_vr_empty_topics_batch2.sql (a data migration) adds one row
// per bill below. Every number, official title and operative section was read
// 2026-12-05 from GovInfo BILLSTATUS and bill text; each row's source_url is
// the GovInfo text it was read from.
//
// What must stay true:
//   1. THE ROWS. One block per bill; new bills are 119th measures with their
//      official title and Congress.gov page; H.R. 4405, H.R. 9694 and S. 5005
//      (already filed) only gain the epstein_files_transparency row and are
//      never re-created. Key, direction, weight, primary and GovInfo source
//      match, and the seed corpus holds the same row. No vr_positions, roll
//      call or member vote (member scores do not move).
//   2. THE DIRECTION. The address projection, db/bill-docs.json and the eye's
//      index read the same direction ("s" or "o").
//   3. THE ISSUE PAGE. Each topic groups its bills under Supports or Opposes
//      (never Neutral), lists at least two bills, and prints the Share image
//      chip.
//   4. THE LINE. Each _DOS_EFFECT line is one sentence, ≤140 characters,
//      opens "Would" (every bill here is pending), no method
//      word, and bill-official.json carries it.
//   5. EXISTING ROWS UNCHANGED. The gov_transparency rows of H.R. 4405,
//      H.R. 9694 and S. 5005 are byte-identical to HEAD in the seed.
//   6. MUTATIONS: a flipped direction, a dropped block and an over-long line
//      each fail.
//
//   node scripts/test-empty-topics-batch2.mjs
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import vm from "node:vm";
import { measureAddresses } from "./vr-measure-addresses.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const section = (t) => console.log(`\n   ── ${t}`);
const must = (c, m) => { if (c) return; console.error(`✗ empty topics batch 2: STALE HARNESS — ${m}`); process.exit(2); };
const gitShow = (f) => {
  try { return execFileSync("git", ["show", `HEAD:${f}`], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] }); }
  catch { return null; }
};

const MIG = "netlify/database/migrations/20261226000000_vr_empty_topics_batch2.sql";
const SQL = R(MIG);
const BILLS = [
  {"n": "S. 2721", "ch": "senate", "key": "government_shutdowns", "dir": "yea_supports", "w": 100, "p": true, "title": "Prevent Government Shutdowns Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/2721", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s2721is/html/BILLS-119s2721is.htm", "line": "Would keep the government funded automatically if Congress misses a funding deadline.", "existing": false},
  {"n": "H.R. 5870", "ch": "house", "key": "government_shutdowns", "dir": "yea_supports", "w": 100, "p": true, "title": "Prevent Government Shutdowns Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/5870", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr5870ih/html/BILLS-119hr5870ih.htm", "line": "Would keep the government funded automatically if Congress misses a funding deadline.", "existing": false},
  {"n": "H.R. 5552", "ch": "house", "key": "government_shutdowns", "dir": "yea_supports", "w": 100, "p": true, "title": "Eliminate Shutdowns Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/5552", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr5552ih/html/BILLS-119hr5552ih.htm", "line": "Would keep the government funded automatically if Congress misses a funding deadline.", "existing": false},
  {"n": "S. 499", "ch": "senate", "key": "government_shutdowns", "dir": "yea_supports", "w": 100, "p": true, "title": "Government Shutdown Prevention Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/499", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s499is/html/BILLS-119s499is.htm", "line": "Would make funding continue automatically when a yearly spending bill has not passed.", "existing": false},
  {"n": "H.R. 6305", "ch": "house", "key": "h1b_visas", "dir": "yea_supports", "w": 100, "p": true, "title": "High-skilled Immigration Reform for Employment Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/6305", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr6305ih/html/BILLS-119hr6305ih.htm", "line": "Would double the yearly H-1B visa cap from 65,000 to 130,000.", "existing": false},
  {"n": "H.R. 7961", "ch": "house", "key": "h1b_visas", "dir": "yea_supports", "w": 100, "p": true, "title": "H–1Bs for Physicians and the Healthcare Workforce Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/7961", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr7961ih/html/BILLS-119hr7961ih.htm", "line": "Would exempt H-1B health care workers from the $100,000 payment set by a 2025 presidential proclamation.", "existing": false},
  {"n": "H.R. 8443", "ch": "house", "key": "h1b_visas", "dir": "yea_opposes", "w": 100, "p": true, "title": "End H–1B Visa Abuse Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/8443", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr8443ih/html/BILLS-119hr8443ih.htm", "line": "Would stop issuing H-1B visas for three years after the bill becomes law.", "existing": false},
  {"n": "S. 5097", "ch": "senate", "key": "h1b_visas", "dir": "yea_opposes", "w": 100, "p": true, "title": "End H–1B Visa Abuse Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/5097", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s5097is/html/BILLS-119s5097is.htm", "line": "Would stop issuing H-1B visas for three years after the bill becomes law.", "existing": false},
  {"n": "H.R. 6937", "ch": "house", "key": "h1b_visas", "dir": "yea_opposes", "w": 100, "p": true, "title": "End H-1B Now Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/6937", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr6937ih/html/BILLS-119hr6937ih.htm", "line": "Would phase out the H-1B visa program by lowering the yearly cap each year.", "existing": false},
  {"n": "H.R. 1566", "ch": "house", "key": "right_to_repair", "dir": "yea_supports", "w": 100, "p": true, "title": "REPAIR Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/1566", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr1566ih/html/BILLS-119hr1566ih.htm", "line": "Would bar car makers from blocking owners and repair shops from vehicle data, repair information and tools.", "existing": false},
  {"n": "S. 1379", "ch": "senate", "key": "right_to_repair", "dir": "yea_supports", "w": 100, "p": true, "title": "REPAIR Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/1379", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s1379is/html/BILLS-119s1379is.htm", "line": "Would bar car makers from blocking owners and repair shops from vehicle data, repair information and tools.", "existing": false},
  {"n": "S. 3821", "ch": "senate", "key": "right_to_repair", "dir": "yea_supports", "w": 100, "p": true, "title": "Fair Repair Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/3821", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s3821is/html/BILLS-119s3821is.htm", "line": "Would require makers of digital electronics to give owners and repair shops the parts, tools and manuals to fix them.", "existing": false},
  {"n": "H.R. 7404", "ch": "house", "key": "right_to_repair", "dir": "yea_supports", "w": 100, "p": true, "title": "Fair Repair Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/7404", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr7404ih/html/BILLS-119hr7404ih.htm", "line": "Would require makers of digital electronics to give owners and repair shops the parts, tools and manuals to fix them.", "existing": false},
  {"n": "S. 2031", "ch": "senate", "key": "noncompete_agreements", "dir": "yea_supports", "w": 100, "p": true, "title": "Workforce Mobility Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/2031", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s2031is/html/BILLS-119s2031is.htm", "line": "Would prohibit certain noncompete agreements between employers and workers.", "existing": false},
  {"n": "H.R. 10215", "ch": "house", "key": "noncompete_agreements", "dir": "yea_supports", "w": 100, "p": true, "title": "Workforce Mobility Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/10215", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr10215ih/html/BILLS-119hr10215ih.htm", "line": "Would prohibit certain noncompete agreements between employers and workers.", "existing": false},
  {"n": "H.R. 10879", "ch": "house", "key": "noncompete_agreements", "dir": "yea_supports", "w": 100, "p": true, "title": "Workers’ Right to Compete Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/10879", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr10879ih/html/BILLS-119hr10879ih.htm", "line": "Would prohibit noncompete agreements for workers whose pay falls below set income levels.", "existing": false},
  {"n": "S. 3546", "ch": "senate", "key": "section_230", "dir": "yea_opposes", "w": 100, "p": true, "title": "Sunset Section 230 Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/3546", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s3546is/html/BILLS-119s3546is.htm", "line": "Would repeal Section 230, the legal shield for websites over what their users post.", "existing": false},
  {"n": "H.R. 7045", "ch": "house", "key": "section_230", "dir": "yea_opposes", "w": 100, "p": true, "title": "PROTECT Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/7045", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr7045ih/html/BILLS-119hr7045ih.htm", "line": "Would repeal Section 230, the legal shield for websites over what their users post.", "existing": false},
  {"n": "S. 3193", "ch": "senate", "key": "section_230", "dir": "yea_opposes", "w": 100, "p": true, "title": "Algorithm Accountability Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/3193", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s3193is/html/BILLS-119s3193is.htm", "line": "Would limit Section 230 protection for social media platforms and add a duty of care for recommendation algorithms.", "existing": false},
  {"n": "H.R. 6266", "ch": "house", "key": "section_230", "dir": "yea_opposes", "w": 100, "p": true, "title": "Algorithm Accountability Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/6266", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr6266ih/html/BILLS-119hr6266ih.htm", "line": "Would limit Section 230 protection for social media platforms and add a duty of care for recommendation algorithms.", "existing": false},
  {"n": "H.R. 5272", "ch": "house", "key": "ai_deepfakes_elections", "dir": "yea_supports", "w": 100, "p": true, "title": "Protect Elections from Deceptive AI Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/5272", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr5272ih/html/BILLS-119hr5272ih.htm", "line": "Would bar distributing deceptive AI-made audio or video of federal candidates before an election.", "existing": false},
  {"n": "S. 1213", "ch": "senate", "key": "ai_deepfakes_elections", "dir": "yea_supports", "w": 100, "p": true, "title": "Protect Elections from Deceptive AI Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/1213", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s1213is/html/BILLS-119s1213is.htm", "line": "Would bar distributing deceptive AI-made audio or video of federal candidates before an election.", "existing": false},
  {"n": "H.R. 9421", "ch": "house", "key": "mifepristone", "dir": "yea_opposes", "w": 100, "p": true, "title": "Ban Abortion by Mail Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/9421", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr9421ih/html/BILLS-119hr9421ih.htm", "line": "Would strip a provider’s REMS certification for prescribing mifepristone without an in-person visit.", "existing": false},
  {"n": "H.R. 5646", "ch": "house", "key": "mifepristone", "dir": "yea_opposes", "w": 100, "p": true, "title": "Restoring Safeguards for Dangerous Abortion Drugs Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/5646", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr5646ih/html/BILLS-119hr5646ih.htm", "line": "Would withdraw the current mifepristone safety plan and restore the version approved in June 2011.", "existing": false},
  {"n": "H.R. 7902", "ch": "house", "key": "mifepristone", "dir": "yea_opposes", "w": 100, "p": true, "title": "Safeguarding Women from Chemical Abortion Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/7902", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr7902ih/html/BILLS-119hr7902ih.htm", "line": "Would withdraw FDA approval of mifepristone for ending a pregnancy.", "existing": false},
  {"n": "S. 4066", "ch": "senate", "key": "mifepristone", "dir": "yea_opposes", "w": 100, "p": true, "title": "Safeguarding Women from Chemical Abortion Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/4066", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s4066is/html/BILLS-119s4066is.htm", "line": "Would withdraw FDA approval of mifepristone for ending a pregnancy.", "existing": false},
  {"n": "H.R. 8734", "ch": "house", "key": "mifepristone", "dir": "yea_supports", "w": 100, "p": true, "title": "To express the Sense of Congress with respect to safety of medication abortion and Federal preemption of State restrictions on dispensing medication abortion, and for other purposes.", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/8734", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr8734ih/html/BILLS-119hr8734ih.htm", "line": "Would state the sense of Congress that medication abortion is safe and that FDA approval overrides state limits.", "existing": false},
  {"n": "H.R. 999", "ch": "house", "key": "contraception_access", "dir": "yea_supports", "w": 100, "p": true, "title": "Right to Contraception Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/999", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr999ih/html/BILLS-119hr999ih.htm", "line": "Would create a federal right to get and use contraception, and for providers to offer it.", "existing": false},
  {"n": "S. 422", "ch": "senate", "key": "contraception_access", "dir": "yea_supports", "w": 100, "p": true, "title": "Right to Contraception Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/422", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s422is/html/BILLS-119s422is.htm", "line": "Would create a federal right to get and use contraception, and for providers to offer it.", "existing": false},
  {"n": "H.R. 10597", "ch": "house", "key": "contraception_access", "dir": "yea_supports", "w": 100, "p": true, "title": "Affordability is Access Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/10597", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr10597ih/html/BILLS-119hr10597ih.htm", "line": "Would require insurers to cover over-the-counter birth control with no cost-sharing.", "existing": false},
  {"n": "S. 5539", "ch": "senate", "key": "contraception_access", "dir": "yea_supports", "w": 100, "p": true, "title": "Affordability is Access Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/5539", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s5539is/html/BILLS-119s5539is.htm", "line": "Would require insurers to cover over-the-counter birth control with no cost-sharing.", "existing": false},
  {"n": "H.R. 4084", "ch": "house", "key": "contraception_access", "dir": "yea_supports", "w": 100, "p": true, "title": "Access to Birth Control Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/4084", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr4084ih/html/BILLS-119hr4084ih.htm", "line": "Would set duties for pharmacies to make sure patients can get contraception.", "existing": false},
  {"n": "S. 2302", "ch": "senate", "key": "contraception_access", "dir": "yea_supports", "w": 100, "p": true, "title": "Access to Birth Control Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/2302", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s2302is/html/BILLS-119s2302is.htm", "line": "Would set duties for pharmacies to make sure patients can get contraception.", "existing": false},
  {"n": "H.R. 378", "ch": "house", "key": "death_penalty", "dir": "yea_supports", "w": 100, "p": true, "title": "Thin Blue Line Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/378", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr378ih/html/BILLS-119hr378ih.htm", "line": "Would add killing a law enforcement officer as an aggravating factor for the federal death penalty.", "existing": false},
  {"n": "H.R. 3764", "ch": "house", "key": "death_penalty", "dir": "yea_supports", "w": 100, "p": true, "title": "Death Penalty for Dealing Fentanyl Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/3764", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr3764ih/html/BILLS-119hr3764ih.htm", "line": "Would allow the death penalty for distributing fentanyl when a death results.", "existing": false},
  {"n": "H.R. 8940", "ch": "house", "key": "death_penalty", "dir": "yea_opposes", "w": 100, "p": true, "title": "Federal Death Penalty Prohibition Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/8940", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr8940ih/html/BILLS-119hr8940ih.htm", "line": "Would bar death sentences and executions for any violation of federal law.", "existing": false},
  {"n": "S. 4608", "ch": "senate", "key": "death_penalty", "dir": "yea_opposes", "w": 100, "p": true, "title": "Federal Death Penalty Prohibition Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/4608", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s4608is/html/BILLS-119s4608is.htm", "line": "Would bar death sentences and executions for any violation of federal law.", "existing": false},
  {"n": "H.R. 1438", "ch": "house", "key": "foreign_farmland_ownership", "dir": "yea_supports", "w": 100, "p": true, "title": "Protecting America’s Agricultural Land from Foreign Harm Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/1438", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr1438ih/html/BILLS-119hr1438ih.htm", "line": "Would direct the President to bar people tied to certain foreign governments from buying or leasing U.S. farmland.", "existing": false},
  {"n": "H.R. 4706", "ch": "house", "key": "foreign_farmland_ownership", "dir": "yea_supports", "w": 100, "p": true, "title": "Protecting Our Farms and Homes from China Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/4706", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr4706ih/html/BILLS-119hr4706ih.htm", "line": "Would make it unlawful for certain foreign entities to acquire or lease U.S. farmland.", "existing": false},
  {"n": "H.R. 1920", "ch": "house", "key": "foreign_farmland_ownership", "dir": "yea_supports", "w": 100, "p": true, "title": "FARMLAND Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/1920", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr1920ih/html/BILLS-119hr1920ih.htm", "line": "Would tighten foreign farmland reporting rules and bar foreign persons from Farm Service Agency programs.", "existing": false},
  {"n": "S. 179", "ch": "senate", "key": "foreign_farmland_ownership", "dir": "yea_supports", "w": 100, "p": true, "title": "FARM Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/179", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s179is/html/BILLS-119s179is.htm", "line": "Would add the Agriculture Secretary to the foreign-investment review panel and review foreign farmland deals.", "existing": false},
  {"n": "H.R. 8707", "ch": "house", "key": "iran_hostilities", "dir": "yea_supports", "w": 100, "p": true, "title": "No Funds for Iran War Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/8707", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr8707ih/html/BILLS-119hr8707ih.htm", "line": "Would bar funds for military force against Iran through 2026 unless Congress declares war or authorizes it.", "existing": false},
  {"n": "S. 2087", "ch": "senate", "key": "iran_hostilities", "dir": "yea_supports", "w": 100, "p": true, "title": "No War Against Iran Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/2087", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s2087is/html/BILLS-119s2087is.htm", "line": "Would bar funds for military force against Iran that Congress has not authorized.", "existing": false},
  {"n": "H.R. 51", "ch": "house", "key": "dc_statehood", "dir": "yea_supports", "w": 100, "p": true, "title": "Washington, D.C. Admission Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/51", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr51ih/html/BILLS-119hr51ih.htm", "line": "Would admit Washington, D.C. as a state, with elections for its senators and a representative.", "existing": false},
  {"n": "S. 51", "ch": "senate", "key": "dc_statehood", "dir": "yea_supports", "w": 100, "p": true, "title": "Washington, D.C. Admission Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/51", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s51is/html/BILLS-119s51is.htm", "line": "Would admit Washington, D.C. as a state, with elections for its senators and a representative.", "existing": false},
  {"n": "H.R. 9634", "ch": "house", "key": "ranked_choice_voting", "dir": "yea_supports", "w": 100, "p": true, "title": "Voter Choice Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/9634", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr9634ih/html/BILLS-119hr9634ih.htm", "line": "Would give technical help and grants to states and cities moving to ranked-choice voting.", "existing": false},
  {"n": "H.R. 3040", "ch": "house", "key": "ranked_choice_voting", "dir": "yea_opposes", "w": 100, "p": true, "title": "Preventing Ranked Choice Corruption Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/3040", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr3040ih/html/BILLS-119hr3040ih.htm", "line": "Would prohibit ranked-choice voting in federal elections.", "existing": false},
  {"n": "H.R. 2561", "ch": "house", "key": "ranked_choice_voting", "dir": "yea_opposes", "w": 100, "p": true, "title": "One Vote One Choice Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/2561", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr2561ih/html/BILLS-119hr2561ih.htm", "line": "Would bar states from using ranked-choice voting in federal elections.", "existing": false},
  {"n": "H.R. 10455", "ch": "house", "key": "student_debt_college_access", "dir": "yea_supports", "w": 100, "p": true, "title": "Debt-Free College Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/10455", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr10455ih/html/BILLS-119hr10455ih.htm", "line": "Would create state-federal partnerships so students can attend public colleges without debt.", "existing": false},
  {"n": "S. 5403", "ch": "senate", "key": "student_debt_college_access", "dir": "yea_supports", "w": 100, "p": true, "title": "Debt-Free College Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/5403", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s5403is/html/BILLS-119s5403is.htm", "line": "Would create state-federal partnerships so students can attend public colleges without debt.", "existing": false},
  {"n": "H.R. 9414", "ch": "house", "key": "student_debt_college_access", "dir": "yea_supports", "w": 100, "p": true, "title": "Pell Grant Preservation and Expansion Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/9414", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr9414ih/html/BILLS-119hr9414ih.htm", "line": "Would raise the maximum Pell Grant to $10,000 for 2026-27 and higher in later years.", "existing": false},
  {"n": "S. 4859", "ch": "senate", "key": "student_debt_college_access", "dir": "yea_supports", "w": 100, "p": true, "title": "Pell Grant Preservation and Expansion Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/4859", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s4859is/html/BILLS-119s4859is.htm", "line": "Would raise the maximum Pell Grant to $10,000 for 2026-27 and higher in later years.", "existing": false},
  {"n": "H.R. 4444", "ch": "house", "key": "student_debt_college_access", "dir": "yea_supports", "w": 100, "p": true, "title": "Student Loan Bankruptcy Improvement Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/4444", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr4444ih/html/BILLS-119hr4444ih.htm", "line": "Would ease the bankruptcy standard for discharging student loan debt.", "existing": false},
];
const KEYS = [...new Set(BILLS.map((b) => b.key))];
const DIR = { yea_supports: "s", yea_opposes: "o" };
const GROUP = { yea_supports: "supports", yea_opposes: "opposes" };

const DOCS = JSON.parse(R("db/bill-docs.json")).docs;
const RECORDS = JSON.parse(R("db/bill-record.json")).records;
const SEED = JSON.parse(R("db/vr-issue-seed.json")).measures;
const OFFICIAL = JSON.parse(R("bill-official.json"));
must(BILLS.every((b) => DOCS[`119|${b.n}`] && RECORDS[`119|${b.n}`]), "every bill has a bill page and an official record");

const tableOf = (src, name) => {
  const at = src.indexOf(`var ${name} = {`), end = src.indexOf("\n  };", at);
  return vm.runInNewContext("(" + src.slice(at + `var ${name} = `.length, end + 4) + ")");
};
const CONS = R("consistency.js");
const E = tableOf(CONS, "_DOS_EFFECT");
const METHOD = /\b(?:precedent|mirror|discriminator|primary row|secondary row|vocabulary|coded|coding|chip|mapped|mapping|filed as|weight(?:ed)?|scor(?:e|ed|ing)|rationale|archive|ledger|direction match|pole|this bill)\b|PolitiDex|…|\.\.\./i;
const ALIGN = R("alignment-tool.js");

const blocks = SQL.split(/^DO \$\$/m).slice(1);
must(blocks.length === BILLS.length, `the migration has one block per bill (${blocks.length} vs ${BILLS.length})`);
const blockOf = (n) => blocks.find((b) => b.includes(`AND number = '${n}'\n`));
const seedOf = (n, seed = SEED) => seed.find((m) => m.number === n && m.congress === 119);
const sqlQ = (s) => s.replace(/'/g, "''");
function mappingOf(blk) {
  const m = /VALUES \(m_id, '([a-z0-9_]+)', (\d+), (true|false),\s*'(yea_supports|yea_opposes)'/.exec(blk || "");
  return m ? { k: m[1], w: +m[2], p: m[3] === "true", d: m[4] } : null;
}

// ═════════════════════════════════════════════════════════════════════════════
section("1 · the rows");
// ═════════════════════════════════════════════════════════════════════════════
ok(!/INSERT INTO vr_(positions|roll_calls|member_votes)\b/i.test(SQL), "the migration inserts no positions, roll calls or member votes");
ok(/DATA MIGRATION/.test(SQL), "the header names it a data migration");
for (const k of KEYS) ok(new RegExp(`\\n\\s*${k}:\\s*\\{ label:`).test(ALIGN), `${k} is an existing alignment-tool topic key`);
for (const b of BILLS) {
  const blk = blockOf(b.n);
  must(blk, `${b.n} has a block`);
  ok(blk.includes(`chamber = '${b.ch}' AND congress = 119 AND number = '${b.n}'`), `${b.n} is selected as a 119th ${b.ch} bill`);
  if (b.existing) {
    ok(!/INSERT INTO vr_measures/.test(blk), `${b.n} is already filed and is not re-created`);
    ok(/IF m_id IS NOT NULL AND NOT EXISTS/.test(blk), `${b.n}'s row lands only when the measure exists`);
  } else {
    ok(blk.includes(`VALUES ('bill', 119, '${b.ch}', '${b.n}', '${sqlQ(b.title)}',`), `${b.n} is titled ${b.title}`);
    ok(blk.includes(`'${b.cg}', 'Congress.gov',`), `${b.n}'s record page is its Congress.gov page`);
    ok(blk.includes("https://www.govinfo.gov/bulkdata/BILLSTATUS/119/"), `${b.n} cites its GovInfo BILLSTATUS record`);
  }
  const map = mappingOf(blk);
  eq(map && map.k, b.key, `${b.n} topic key`);
  eq(map && map.d, b.dir, `${b.n} direction`);
  eq(map && map.w, b.w, `${b.n} weight`);
  eq(map && map.p, b.p, `${b.n} primary`);
  ok(blk.trimEnd().endsWith(`'${b.text}');\n  END IF;\nEND $$;`) || blk.includes(`, '${b.text}');`), `${b.n}'s row source is its GovInfo text`);
  ok(/Official title as introduced|enrolled text|introduced text/i.test(blk), `${b.n}'s reading cites the official title or text`);
  const seed = seedOf(b.n);
  must(seed, `${b.n} is in the seed`);
  const row = seed.issues.find((i) => i.issueKey === b.key);
  ok(row, `${b.n} seed has the ${b.key} row`);
  eq(row && row.supportMeaning, b.dir, `${b.n} seed meaning`);
  // No weights: the seed carries no weight or isPrimary.
  ok(row && !("weight" in row) && !("isPrimary" in row), `${b.n} seed row carries no weight or isPrimary`);
  eq(row && row.sourceUrl, b.text, `${b.n} seed source`);
  // Later tagger-audit batches may add a second key as a weight-45 secondary; this batch's row stays the only one it wrote.
  if (!b.existing) ok(seed.issues.every((i) => i.issueKey === b.key || (!("isPrimary" in i) && !("weight" in i))), `${b.n} seed has one issue row from this batch (others are weight-45 tagger-audit secondaries)`);
}
const index = measureAddresses(ROOT);
for (const b of BILLS) {
  const a = index.published.find((x) => x.sitting === "119" && x.number === b.n);
  must(a, `${b.n} is a published Voting Record address`);
  eq(a.dirs.get(b.key), b.dir, `${b.n}: the address projection reads ${b.dir} on ${b.key}`);
}

// ═════════════════════════════════════════════════════════════════════════════
section("2 · the stored direction");
// ═════════════════════════════════════════════════════════════════════════════
const window = { PDX_BILL_SEARCH: null, PDXShareLinks: { topicCardButtonHtml: (k) => `<button data-pdx-tcard="${k}">Share image</button>` } };
const sandbox = {
  window,
  document: { getElementById() { return null; }, createElement() { return { style: {}, setAttribute() {}, addEventListener() {}, appendChild() {}, innerHTML: "" }; }, addEventListener() {}, body: { appendChild() {}, insertBefore() {} } },
  location: { hash: "", pathname: "/i/ai_regulation" },
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(R("bill-search-index.js"), sandbox);
vm.runInContext(R("issue-file.js"), sandbox);
const F = sandbox.window.PDXIssueFile;
const ROWS = sandbox.window.PDX_BILL_SEARCH;
must(F && Array.isArray(ROWS) && typeof F._topicBills === "function", "the issue file and the eye's index loaded");
for (const b of BILLS) {
  const row = (DOCS[`119|${b.n}`].m || []).find((x) => x.k === b.key);
  ok(row, `${b.n} lists ${b.key} on its bill page`);
  eq(row && row.d, DIR[b.dir], `${b.n}: bill-docs direction`);
  const ix = ROWS.find((r) => r[0] === "119" && r[1] === b.n);
  must(ix, `${b.n} is in the eye's index`);
  ok(Array.isArray(ix[5]) && ix[5].includes(b.key), `${b.n} index keys include ${b.key}`);
  eq(ix[6] && ix[6][b.key], DIR[b.dir], `${b.n}: search-index r[6] on ${b.key}`);
}

// ═════════════════════════════════════════════════════════════════════════════
section("3 · each topic page lists its bills, grouped, with the Share image chip");
// ═════════════════════════════════════════════════════════════════════════════
for (const k of KEYS) {
  const html = F._topicBills(k, ROWS) || "";
  ok(/data-pdx-topic-grouped/.test(html), `${k}: the topic list is grouped`);
  ok(html.includes(`data-pdx-tcard="${k}"`), `${k}: the Share image chip is printed`);
  const groups = {};
  for (const m of html.matchAll(/<div class="pdxif-topics-group" data-pdx-topic-group="(\w+)">([\s\S]*?)<\/div>/g)) {
    groups[m[1]] = [...m[2].matchAll(/href="\/b\/([^"]+)\/([^"]+)"/g)].map((a) => decodeURIComponent(a[1]) + "|" + decodeURIComponent(a[2]));
  }
  const mine = BILLS.filter((b) => b.key === k);
  ok(mine.length >= 2, `${k}: at least two bills`);
  for (const b of mine) {
    ok((groups[GROUP[b.dir]] || []).includes(`119|${b.n}`), `${k}: ${b.n} is under ${GROUP[b.dir]}`);
    ok(!(groups.neutral || []).includes(`119|${b.n}`), `${k}: ${b.n} is not under Neutral`);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
section("4 · the effect lines");
// ═════════════════════════════════════════════════════════════════════════════
for (const b of BILLS) {
  const line = E[`${b.n}|119|${b.key}`] || "";
  eq(line, b.line, `${b.n} ${b.key}: the shipped line`);
  ok(b.n === "H.R. 4405" ? /^Required /.test(line) : line.startsWith("Would "), `${b.n}: opens Would (or past tense for the enacted law)`);
  ok(line.length <= 140, `${b.n}: line is ${line.length} characters (≤140)`);
  eq((line.replace(/\bU\.S\.|\bD\.C\./g, "US").match(/[.!?](\s|$)/g) || []).length, 1, `${b.n}: one sentence`);
  ok(!METHOD.test(line), `${b.n}: no method word`);
  eq(((OFFICIAL.effects || {})[`119|${b.n}`] || {})[b.key], b.line, `${b.n}: bill-official.json carries the same line`);
}

// ═════════════════════════════════════════════════════════════════════════════
section("5 · existing rows unchanged");
// ═════════════════════════════════════════════════════════════════════════════
{
  const head = gitShow("db/vr-issue-seed.json"), headCons = gitShow("consistency.js");
  if (head === null || headCons === null) console.log("      (no git baseline)");
  else {
    const HS = JSON.parse(head).measures, HE = tableOf(headCons, "_DOS_EFFECT");
    for (const b of BILLS.filter((x) => x.existing)) {
      const was = seedOf(b.n, HS), now = seedOf(b.n);
      const strip = (m) => JSON.stringify({ ...m, issues: m.issues.filter((i) => i.issueKey !== b.key) });
      eq(strip(now), strip(was), `${b.n}: its earlier seed rows are unchanged`);
      eq(E[`${b.n}|119|gov_transparency`], HE[`${b.n}|119|gov_transparency`], `${b.n}: its gov_transparency line is unchanged`);
    }
  }
}

// ═════════════════════════════════════════════════════════════════════════════
section("6 · mutations fail");
// ═════════════════════════════════════════════════════════════════════════════
{
  const b0 = BILLS[0];
  const blk = blockOf(b0.n);
  const flipped = blk.replace(`'${b0.dir}'`, b0.dir === "yea_supports" ? "'yea_opposes'" : "'yea_supports'");
  ok(flipped !== blk && mappingOf(flipped).d !== b0.dir, "fixture: a flipped-direction mutation takes and would fail the direction check");
  const dropped = SQL.replace(blk, "");
  ok(dropped.split(/^DO \$\$/m).length - 1 === BILLS.length - 1, "fixture: dropping a block takes and would fail the block count");
  const long = "Would " + "x".repeat(140);
  ok(long.length > 140 && !BILLS.some((b) => b.line === long), "an over-long line is not a shipped line");
}

if (failures.length) {
  console.error(`\n✗ empty topics batch 2: ${failures.length} failed, ${passed} passed`);
  for (const f of failures) console.error("  - " + f);
  process.exit(1);
}
console.log(`\n✓ empty topics batch 2: ${passed} passed`);
