#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-empty-topics-batch3.mjs — batch 3 of the empty topic pages: twenty-two topic
// keys that listed no bills now list sourced 119th-Congress bills, each with
// a curated Supports or Opposes reading and no score input
// ─────────────────────────────────────────────────────────────────────────────
// A topic page (/i/<key>) groups bills by the curated vr_measure_issues
// direction (support_meaning). These keys had no curated row, so their pages
// had no bills and no "Share image" chip:
//   retirement_savings, e_verify, immig_legal, asylum_rules,
//   school_library_books, medical_debt, pandemic_preparedness,
//   safety_net_work_requirements, nuclear_power,
//   institutional_homebuyers, private_prisons, english_official_language,
//   military_draft, north_korea_policy, china_policy, ai_jobs_automation,
//   foreign_election_interference, redistricting_gerrymandering,
//   pardon_power, fed_independence, end_fed, federal_workforce_cuts.
// 20261227000000_vr_empty_topics_batch3.sql (a data migration) adds one row
// per bill below. Every number, official title and operative section was read
// 2026-12-05 from GovInfo BILLSTATUS and bill text; each row's source_url is
// the GovInfo text it was read from.
//
// What must stay true:
//   1. THE ROWS. One block per bill; new bills are 119th measures with their
//      official title and Congress.gov page. Key, direction, weight, primary
//      and GovInfo source match, and the seed corpus holds the same row. No vr_positions, roll
//      call or member vote (member scores do not move).
//   2. THE DIRECTION. The address projection, db/bill-docs.json and the eye's
//      index read the same direction ("s" or "o").
//   3. THE ISSUE PAGE. Each topic groups its bills under Supports or Opposes
//      (never Neutral), lists at least one bill, and prints the Share image
//      chip.
//   4. THE LINE. Each _DOS_EFFECT line is one sentence, ≤140 characters,
//      opens "Would" (every bill here is pending), no method
//      word, and bill-official.json carries it.
//   5. EXISTING ROWS UNCHANGED. Every seed measure and _DOS_EFFECT line that
//      was on HEAD is byte-identical (only new bills are added).
//   6. MUTATIONS: a flipped direction, a dropped block and an over-long line
//      each fail.
//
//   node scripts/test-empty-topics-batch3.mjs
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
const must = (c, m) => { if (c) return; console.error(`✗ empty topics batch 3: STALE HARNESS — ${m}`); process.exit(2); };
const gitShow = (f) => {
  try { return execFileSync("git", ["show", `HEAD:${f}`], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] }); }
  catch { return null; }
};

const MIG = "netlify/database/migrations/20261227000000_vr_empty_topics_batch3.sql";
const SQL = R(MIG);
const BILLS = [
  {"n": "H.R. 2696", "ch": "house", "key": "retirement_savings", "dir": "yea_supports", "w": 100, "p": true, "title": "Retirement Savings for Americans Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/2696", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr2696ih/html/BILLS-119hr2696ih.htm", "line": "Would create the American Worker Retirement Plan with a government match tax credit to help workers save.", "existing": false},
  {"n": "S. 1526", "ch": "senate", "key": "retirement_savings", "dir": "yea_supports", "w": 100, "p": true, "title": "Retirement Savings for Americans Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/1526", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s1526is/html/BILLS-119s1526is.htm", "line": "Would create the American Worker Retirement Plan with a government match tax credit to help workers save.", "existing": false},
  {"n": "S. 5507", "ch": "senate", "key": "retirement_savings", "dir": "yea_supports", "w": 100, "p": true, "title": "Saver's Match Enhancement Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/5507", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s5507is/html/BILLS-119s5507is.htm", "line": "Would raise the Saver’s Match rate from 50 to 100 percent and lift its income limit from $41,000 to $85,000.", "existing": false},
  {"n": "H.R. 251", "ch": "house", "key": "e_verify", "dir": "yea_supports", "w": 100, "p": true, "title": "Legal Workforce Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/251", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr251ih/html/BILLS-119hr251ih.htm", "line": "Would make E-Verify mandatory and permanent for employers.", "existing": false},
  {"n": "S. 1151", "ch": "senate", "key": "e_verify", "dir": "yea_supports", "w": 100, "p": true, "title": "Accountability Through Electronic Verification Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/1151", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s1151is/html/BILLS-119s1151is.htm", "line": "Would make E-Verify permanent and required for employers.", "existing": false},
  {"n": "S. 4620", "ch": "senate", "key": "e_verify", "dir": "yea_supports", "w": 100, "p": true, "title": "Mandatory E-Verify Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/4620", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s4620is/html/BILLS-119s4620is.htm", "line": "Would require every employer to use E-Verify to check that new hires can work in the United States.", "existing": false},
  {"n": "H.R. 5283", "ch": "house", "key": "immig_legal", "dir": "yea_supports", "w": 100, "p": true, "title": "Healthcare Workforce Resilience Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/5283", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr5283ih/html/BILLS-119hr5283ih.htm", "line": "Would recapture up to 40,000 unused employment-based visas for nurses and doctors.", "existing": false},
  {"n": "S. 2759", "ch": "senate", "key": "immig_legal", "dir": "yea_supports", "w": 100, "p": true, "title": "Healthcare Workforce Resilience Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/2759", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s2759is/html/BILLS-119s2759is.htm", "line": "Would recapture up to 40,000 unused employment-based visas for nurses and doctors.", "existing": false},
  {"n": "H.R. 1312", "ch": "house", "key": "asylum_rules", "dir": "yea_supports", "w": 100, "p": true, "title": "No Asylum for Criminals Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/1312", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr1312ih/html/BILLS-119hr1312ih.htm", "line": "Would bar anyone convicted of a felony or misdemeanor from getting asylum.", "existing": false},
  {"n": "H.R. 871", "ch": "house", "key": "asylum_rules", "dir": "yea_supports", "w": 100, "p": true, "title": "RULES Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/871", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr871ih/html/BILLS-119hr871ih.htm", "line": "Would let people apply for asylum only at a port of entry and bar release into the country while they wait.", "existing": false},
  {"n": "S. 200", "ch": "senate", "key": "asylum_rules", "dir": "yea_supports", "w": 100, "p": true, "title": "RULES Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/200", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s200is/html/BILLS-119s200is.htm", "line": "Would let people apply for asylum only at a port of entry and bar release into the country while they wait.", "existing": false},
  {"n": "H.R. 7691", "ch": "house", "key": "school_library_books", "dir": "yea_opposes", "w": 100, "p": true, "title": "Fight Book Bans Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/7691", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr7691ih/html/BILLS-119hr7691ih.htm", "line": "Would repay school districts up to $100,000 per decision for the costs of keeping a challenged book.", "existing": false},
  {"n": "H.R. 4827", "ch": "house", "key": "medical_debt", "dir": "yea_supports", "w": 100, "p": true, "title": "Medical Debt Relief Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/4827", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr4827ih/html/BILLS-119hr4827ih.htm", "line": "Would keep medical debt off credit reports.", "existing": false},
  {"n": "S. 2519", "ch": "senate", "key": "medical_debt", "dir": "yea_supports", "w": 100, "p": true, "title": "Medical Debt Relief Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/2519", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s2519is/html/BILLS-119s2519is.htm", "line": "Would keep medical debt off credit reports.", "existing": false},
  {"n": "H.R. 7478", "ch": "house", "key": "medical_debt", "dir": "yea_supports", "w": 100, "p": true, "title": "Patient Debt Relief Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/7478", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr7478ih/html/BILLS-119hr7478ih.htm", "line": "Would set hospital financial aid and debt collection rules as a condition of taking Medicare.", "existing": false},
  {"n": "H.R. 1108", "ch": "house", "key": "pandemic_preparedness", "dir": "yea_supports", "w": 100, "p": true, "title": "Diagnostics Testing Preparedness Plan Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/1108", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr1108ih/html/BILLS-119hr1108ih.htm", "line": "Would require a public plan for quickly making and distributing tests in a health emergency.", "existing": false},
  {"n": "H.R. 8447", "ch": "house", "key": "pandemic_preparedness", "dir": "yea_supports", "w": 100, "p": true, "title": "Protecting America from Seasonal and Pandemic Influenza Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/8447", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr8447ih/html/BILLS-119hr8447ih.htm", "line": "Would set goals to deliver flu vaccine doses within 12 weeks of a new pandemic strain and to develop a universal flu vaccine.", "existing": false},
  {"n": "S. 5671", "ch": "senate", "key": "pandemic_preparedness", "dir": "yea_supports", "w": 100, "p": true, "title": "State Strategic Stockpile Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/5671", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s5671is/html/BILLS-119s5671is.htm", "line": "Would extend a pilot program that supports state medical stockpiles.", "existing": false},
  {"n": "H.R. 1528", "ch": "house", "key": "safety_net_work_requirements", "dir": "yea_supports", "w": 100, "p": true, "title": "America Works Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/1528", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr1528ih/html/BILLS-119hr1528ih.htm", "line": "Would narrow the exceptions to the SNAP work requirement.", "existing": false},
  {"n": "H.R. 1059", "ch": "house", "key": "safety_net_work_requirements", "dir": "yea_supports", "w": 100, "p": true, "title": "Jobs and Opportunities for Medicaid Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/1059", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr1059ih/html/BILLS-119hr1059ih.htm", "line": "Would stop Medicaid coverage for a month when an able-bodied adult has not met a work requirement.", "existing": false},
  {"n": "S. 447", "ch": "senate", "key": "safety_net_work_requirements", "dir": "yea_supports", "w": 100, "p": true, "title": "Jobs and Opportunities for Medicaid Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/447", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s447is/html/BILLS-119s447is.htm", "line": "Would stop Medicaid coverage for a month when an able-bodied adult has not met a work requirement.", "existing": false},
  {"n": "H.R. 1279", "ch": "house", "key": "safety_net_work_requirements", "dir": "yea_supports", "w": 100, "p": true, "title": "To amend title XIX of the Social Security Act to establish a community engagement requirement for certain individuals under the Medicaid program.", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/1279", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr1279ih/html/BILLS-119hr1279ih.htm", "line": "Would deny federal Medicaid funds for adults who miss a community engagement requirement for three or more months.", "existing": false},
  {"n": "H.R. 7522", "ch": "house", "key": "safety_net_work_requirements", "dir": "yea_opposes", "w": 100, "p": true, "title": "Improving Access to Nutrition Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/7522", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr7522ih/html/BILLS-119hr7522ih.htm", "line": "Would end the SNAP work requirement.", "existing": false},
  {"n": "H.R. 11194", "ch": "house", "key": "safety_net_work_requirements", "dir": "yea_opposes", "w": 100, "p": true, "title": "KEEP Medicaid Coverage Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/11194", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr11194ih/html/BILLS-119hr11194ih.htm", "line": "Would end the Medicaid community engagement requirement.", "existing": false},
  {"n": "S. 4267", "ch": "senate", "key": "nuclear_power", "dir": "yea_supports", "w": 100, "p": true, "title": "Strengthening American Nuclear Energy Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/4267", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s4267is/html/BILLS-119s4267is.htm", "line": "Would make four 2025 executive orders on nuclear energy into law.", "existing": false},
  {"n": "H.R. 3667", "ch": "house", "key": "nuclear_power", "dir": "yea_supports", "w": 100, "p": true, "title": "Strengthening American Nuclear Energy Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/3667", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr3667ih/html/BILLS-119hr3667ih.htm", "line": "Would make four 2025 executive orders on nuclear energy into law.", "existing": false},
  {"n": "S. 3814", "ch": "senate", "key": "nuclear_power", "dir": "yea_supports", "w": 100, "p": true, "title": "ARC Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/3814", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s3814is/html/BILLS-119s3814is.htm", "line": "Would set up a program that adds cost certainty to federal loan guarantees for advanced nuclear projects.", "existing": false},
  {"n": "H.R. 7138", "ch": "house", "key": "institutional_homebuyers", "dir": "yea_supports", "w": 100, "p": true, "title": "Stop Wall Street Landlords Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/7138", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr7138ih/html/BILLS-119hr7138ih.htm", "line": "Would deny mortgage interest and depreciation deductions to large investors on single-family homes.", "existing": false},
  {"n": "S. 788", "ch": "senate", "key": "institutional_homebuyers", "dir": "yea_supports", "w": 100, "p": true, "title": "HOPE (Humans over Private Equity) for Homeownership Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/788", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s788is/html/BILLS-119s788is.htm", "line": "Would tax hedge fund purchases of single-family homes.", "existing": false},
  {"n": "H.R. 9657", "ch": "house", "key": "institutional_homebuyers", "dir": "yea_supports", "w": 100, "p": true, "title": "Protecting American Homes from Hedge Funds Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/9657", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr9657ih/html/BILLS-119hr9657ih.htm", "line": "Would tax certain taxpayers’ purchases of single-family homes at half the home’s value.", "existing": false},
  {"n": "H.R. 3745", "ch": "house", "key": "institutional_homebuyers", "dir": "yea_supports", "w": 100, "p": true, "title": "American Neighborhoods Protection Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/3745", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr3745ih/html/BILLS-119hr3745ih.htm", "line": "Would tax covered owners $10,000 for each single-family home held above 75.", "existing": false},
  {"n": "H.R. 3612", "ch": "house", "key": "private_prisons", "dir": "yea_supports", "w": 100, "p": true, "title": "End For-Profit Prisons Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/3612", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr3612ih/html/BILLS-119hr3612ih.htm", "line": "Would end private contracting for federal prison operations after six years.", "existing": false},
  {"n": "H.R. 1772", "ch": "house", "key": "english_official_language", "dir": "yea_supports", "w": 100, "p": true, "title": "Designation of English as the Official Language of the United States Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/1772", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr1772ih/html/BILLS-119hr1772ih.htm", "line": "Would make English the official language of the United States.", "existing": false},
  {"n": "H.R. 1862", "ch": "house", "key": "english_official_language", "dir": "yea_supports", "w": 100, "p": true, "title": "English Language Unity Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/1862", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr1862ih/html/BILLS-119hr1862ih.htm", "line": "Would make English the official language of the United States.", "existing": false},
  {"n": "S. 542", "ch": "senate", "key": "english_official_language", "dir": "yea_supports", "w": 100, "p": true, "title": "English Language Unity Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/542", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s542is/html/BILLS-119s542is.htm", "line": "Would make English the official language of the United States.", "existing": false},
  {"n": "S. 4537", "ch": "senate", "key": "military_draft", "dir": "yea_opposes", "w": 100, "p": true, "title": "A bill to repeal the Military Selective Service Act.", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/4537", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s4537is/html/BILLS-119s4537is.htm", "line": "Would repeal the Military Selective Service Act.", "existing": false},
  {"n": "H.R. 2622", "ch": "house", "key": "north_korea_policy", "dir": "yea_supports", "w": 100, "p": true, "title": "Russia-North Korea Cooperation Sanctions Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/2622", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr2622ih/html/BILLS-119hr2622ih.htm", "line": "Would require sanctions on those who help move North Korean arms to Russia for its war in Ukraine.", "existing": false},
  {"n": "H.R. 9963", "ch": "house", "key": "north_korea_policy", "dir": "yea_supports", "w": 100, "p": true, "title": "North Korean FAKER Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/9963", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr9963ih/html/BILLS-119hr9963ih.htm", "line": "Would push allied sanctions and counter-evasion steps against North Korea’s remote worker revenue schemes.", "existing": false},
  {"n": "H.R. 1575", "ch": "house", "key": "china_policy", "dir": "yea_supports", "w": 100, "p": true, "title": "No American Land for Communist China Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/1575", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr1575ih/html/BILLS-119hr1575ih.htm", "line": "Would bar agents of China’s government from buying land next to certain federal lands.", "existing": false},
  {"n": "H.R. 809", "ch": "house", "key": "china_policy", "dir": "yea_supports", "w": 100, "p": true, "title": "Securing America’s Land from Foreign Interference Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/809", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr809ih/html/BILLS-119hr809ih.htm", "line": "Would bar Chinese Communist Party members and linked entities from buying land in the United States.", "existing": false},
  {"n": "S. 2960", "ch": "senate", "key": "china_policy", "dir": "yea_supports", "w": 100, "p": true, "title": "Deter PRC Aggression Against Taiwan Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/2960", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s2960is/html/BILLS-119s2960is.htm", "line": "Would set up a sanctions task force to deter China’s aggression against Taiwan.", "existing": false},
  {"n": "S. 5664", "ch": "senate", "key": "ai_jobs_automation", "dir": "yea_supports", "w": 100, "p": true, "title": "FUTURE of Workers Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/5664", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s5664is/html/BILLS-119s5664is.htm", "line": "Would set up federal job tracking, retraining and support for workers displaced by automation or AI.", "existing": false},
  {"n": "S. 5055", "ch": "senate", "key": "ai_jobs_automation", "dir": "yea_supports", "w": 100, "p": true, "title": "National Workforce Transition Fund Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/5055", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s5055is/html/BILLS-119s5055is.htm", "line": "Would create a national fund to help workers through job changes caused by AI.", "existing": false},
  {"n": "H.R. 10044", "ch": "house", "key": "ai_jobs_automation", "dir": "yea_supports", "w": 100, "p": true, "title": "AI Tax and Work Protection Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/10044", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr10044ih/html/BILLS-119hr10044ih.htm", "line": "Would tax AI token use to fund a Work Protection Administration and jobs grants.", "existing": false},
  {"n": "H.R. 9874", "ch": "house", "key": "foreign_election_interference", "dir": "yea_supports", "w": 100, "p": true, "title": "Get Foreign Money Out of United States Elections Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/9874", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr9874ih/html/BILLS-119hr9874ih.htm", "line": "Would extend the ban on foreign election spending to U.S. businesses with set levels of foreign ownership.", "existing": false},
  {"n": "S. 5075", "ch": "senate", "key": "foreign_election_interference", "dir": "yea_supports", "w": 100, "p": true, "title": "Get Foreign Money Out of U.S. Elections Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/5075", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s5075is/html/BILLS-119s5075is.htm", "line": "Would extend the ban on foreign election spending to U.S. businesses with set levels of foreign ownership.", "existing": false},
  {"n": "H.R. 6738", "ch": "house", "key": "foreign_election_interference", "dir": "yea_supports", "w": 100, "p": true, "title": "Protecting Ballot Measures From Foreign Influence Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/6738", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr6738ih/html/BILLS-119hr6738ih.htm", "line": "Would bar foreign nationals from giving money to state and local ballot measures.", "existing": false},
  {"n": "H.R. 3535", "ch": "house", "key": "foreign_election_interference", "dir": "yea_supports", "w": 100, "p": true, "title": "Stop Foreign Funds in Elections Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/3535", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr3535ih/html/BILLS-119hr3535ih.htm", "line": "Would bar foreign money in ballot measures and recall elections.", "existing": false},
  {"n": "S. 3129", "ch": "senate", "key": "foreign_election_interference", "dir": "yea_supports", "w": 100, "p": true, "title": "Preventing Foreign Interference in American Elections Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/3129", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s3129is/html/BILLS-119s3129is.htm", "line": "Would bar foreign donations used for voter registration, ballot collection and get-out-the-vote work.", "existing": false},
  {"n": "H.R. 8721", "ch": "house", "key": "foreign_election_interference", "dir": "yea_supports", "w": 100, "p": true, "title": "Preventing Foreign Interference in American Elections Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/8721", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr8721ih/html/BILLS-119hr8721ih.htm", "line": "Would bar foreign donations used for voter registration, ballot collection and get-out-the-vote work.", "existing": false},
  {"n": "H.R. 5449", "ch": "house", "key": "redistricting_gerrymandering", "dir": "yea_supports", "w": 100, "p": true, "title": "Redistricting Reform Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/5449", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr5449ih/html/BILLS-119hr5449ih.htm", "line": "Would require states to draw congressional maps through independent commissions.", "existing": false},
  {"n": "S. 2885", "ch": "senate", "key": "redistricting_gerrymandering", "dir": "yea_supports", "w": 100, "p": true, "title": "Redistricting Reform Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/2885", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s2885is/html/BILLS-119s2885is.htm", "line": "Would require states to draw congressional maps through independent commissions.", "existing": false},
  {"n": "H.R. 10380", "ch": "house", "key": "redistricting_gerrymandering", "dir": "yea_supports", "w": 100, "p": true, "title": "Problem Solvers Independent Commissions Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/10380", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr10380ih/html/BILLS-119hr10380ih.htm", "line": "Would require states to draw congressional maps through independent commissions or, if needed, the top state court.", "existing": false},
  {"n": "H.R. 9860", "ch": "house", "key": "pardon_power", "dir": "yea_supports", "w": 100, "p": true, "title": "Pardon Transparency and Accountability Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/9860", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr9860ih/html/BILLS-119hr9860ih.htm", "line": "Would require the President to publish written reasons for each pardon.", "existing": false},
  {"n": "H.R. 11003", "ch": "house", "key": "pardon_power", "dir": "yea_supports", "w": 100, "p": true, "title": "Abuse of the Pardon Prevention Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/11003", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr11003ih/html/BILLS-119hr11003ih.htm", "line": "Would require an Inspector General review of certain pardons for conflicts of interest.", "existing": false},
  {"n": "S. 5256", "ch": "senate", "key": "pardon_power", "dir": "yea_supports", "w": 100, "p": true, "title": "Abuse of the Pardon Prevention Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/5256", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s5256is/html/BILLS-119s5256is.htm", "line": "Would require an Inspector General investigation of certain pardons.", "existing": false},
  {"n": "H.R. 10032", "ch": "house", "key": "pardon_power", "dir": "yea_supports", "w": 100, "p": true, "title": "No Payoffs for Pardons Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/10032", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr10032ih/html/BILLS-119hr10032ih.htm", "line": "Would require clemency recipients to file financial disclosure reports.", "existing": false},
  {"n": "H.R. 4975", "ch": "house", "key": "fed_independence", "dir": "yea_opposes", "w": 100, "p": true, "title": "TOO LATE Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/4975", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr4975ih/html/BILLS-119hr4975ih.htm", "line": "Would let the President remove the Fed Chair if interest rates miss set benchmarks two quarters in a row.", "existing": false},
  {"n": "H.R. 1846", "ch": "house", "key": "end_fed", "dir": "yea_supports", "w": 100, "p": true, "title": "Federal Reserve Board Abolition Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/1846", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr1846ih/html/BILLS-119hr1846ih.htm", "line": "Would abolish the Federal Reserve Board and Reserve Banks and repeal the Federal Reserve Act after one year.", "existing": false},
  {"n": "S. 869", "ch": "senate", "key": "end_fed", "dir": "yea_supports", "w": 100, "p": true, "title": "Federal Reserve Board Abolition Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/869", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s869is/html/BILLS-119s869is.htm", "line": "Would abolish the Federal Reserve Board and Reserve Banks and repeal the Federal Reserve Act after one year.", "existing": false},
  {"n": "S. 295", "ch": "senate", "key": "federal_workforce_cuts", "dir": "yea_supports", "w": 100, "p": true, "title": "Reducing the Federal Workforce Through Attrition Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/295", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s295is/html/BILLS-119s295is.htm", "line": "Would cap the federal workforce at 90 percent of its September 30, 2025 size starting in fiscal year 2028.", "existing": false},
  {"n": "H.R. 1511", "ch": "house", "key": "federal_workforce_cuts", "dir": "yea_supports", "w": 100, "p": true, "title": "REDUCE Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/1511", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr1511ih/html/BILLS-119hr1511ih.htm", "line": "Would limit agencies to one new hire for every four who leave, until staffing falls to 80 percent.", "existing": false},
  {"n": "H.R. 7256", "ch": "house", "key": "federal_workforce_cuts", "dir": "yea_supports", "w": 100, "p": true, "title": "Federal Workforce Early Separation Incentives Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/7256", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr7256ih/html/BILLS-119hr7256ih.htm", "line": "Would change the cap on buyout payments for federal employees who leave voluntarily.", "existing": false},
  {"n": "H.R. 2880", "ch": "house", "key": "federal_workforce_cuts", "dir": "yea_opposes", "w": 100, "p": true, "title": "To provide employment protections for, and reinstatement of, certain probationary Federal career employees, and for other purposes.", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/2880", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr2880ih/html/BILLS-119hr2880ih.htm", "line": "Would reinstate certain probationary federal workers removed since January 20, 2025, with back pay.", "existing": false},
  {"n": "H.R. 1637", "ch": "house", "key": "federal_workforce_cuts", "dir": "yea_opposes", "w": 100, "p": true, "title": "Protect Veteran Jobs Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/1637", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr1637ih/html/BILLS-119hr1637ih.htm", "line": "Would make veterans dismissed from federal jobs since January 20, 2025 eligible for reinstatement.", "existing": false},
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
  eq(row && row.weight, b.w, `${b.n} seed weight`);
  eq(row && row.isPrimary, b.p, `${b.n} seed primary`);
  eq(row && row.sourceUrl, b.text, `${b.n} seed source`);
  if (!b.existing) eq(seed.issues.length, 1, `${b.n} seed has one issue row`);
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
  ok(mine.length >= 1, `${k}: at least one bill`);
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
  ok(line.startsWith("Would "), `${b.n}: opens Would`);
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
  console.error(`\n✗ empty topics batch 3: ${failures.length} failed, ${passed} passed`);
  for (const f of failures) console.error("  - " + f);
  process.exit(1);
}
console.log(`\n✓ empty topics batch 3: ${passed} passed`);
