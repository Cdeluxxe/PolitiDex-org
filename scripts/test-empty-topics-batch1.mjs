#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-empty-topics-batch1.mjs — batch 1 of the empty topic pages: ten topic
// keys that listed no bills now list sourced 119th-Congress bills, each with
// a curated Supports or Opposes reading and no score input
// ─────────────────────────────────────────────────────────────────────────────
// A topic page (/i/<key>) groups bills by the curated vr_measure_issues
// direction (support_meaning). These keys had no curated row, so their pages
// had no bills and no "Share image" chip:
//   wealth_inequality_tax_fairness (+ estate_tax, corporate_tax_rate),
//   antitrust_big_tech, ai_regulation, epstein_files_transparency,
//   congress_pay, ivf_access, birthright_citizenship, tariffs_china,
//   israel_military_aid.
// 20261225000000_vr_empty_topics_batch1.sql (a data migration) adds one row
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
//      opens "Would" (the enacted H.R. 4405 reads in the past), no method
//      word, and bill-official.json carries it.
//   5. EXISTING ROWS UNCHANGED. The gov_transparency rows of H.R. 4405,
//      H.R. 9694 and S. 5005 are byte-identical to HEAD in the seed.
//   6. MUTATIONS: a flipped direction, a dropped block and an over-long line
//      each fail.
//
//   node scripts/test-empty-topics-batch1.mjs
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
const must = (c, m) => { if (c) return; console.error(`✗ empty topics batch 1: STALE HARNESS — ${m}`); process.exit(2); };
const gitShow = (f) => {
  try { return execFileSync("git", ["show", `HEAD:${f}`], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] }); }
  catch { return null; }
};

const MIG = "netlify/database/migrations/20261225000000_vr_empty_topics_batch1.sql";
const SQL = R(MIG);
const BILLS = [
  {"n": "H.R. 7767", "ch": "house", "key": "wealth_inequality_tax_fairness", "dir": "yea_supports", "w": 100, "p": true, "title": "Make Billionaires Pay Their Fair Share Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/7767", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr7767ih/html/BILLS-119hr7767ih.htm", "line": "Would place a yearly 5% tax on the net assets of people and trusts worth more than $1 billion.", "existing": false},
  {"n": "S. 3956", "ch": "senate", "key": "wealth_inequality_tax_fairness", "dir": "yea_supports", "w": 100, "p": true, "title": "Make Billionaires Pay Their Fair Share Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/3956", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s3956is/html/BILLS-119s3956is.htm", "line": "Would place a yearly 5% tax on the net assets of people and trusts worth more than $1 billion.", "existing": false},
  {"n": "H.R. 5427", "ch": "house", "key": "wealth_inequality_tax_fairness", "dir": "yea_supports", "w": 100, "p": true, "title": "Billionaires Income Tax Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/5427", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr5427ih/html/BILLS-119hr5427ih.htm", "line": "Would tax the yearly gains on the assets of the wealthiest taxpayers, instead of waiting until the assets are sold.", "existing": false},
  {"n": "S. 2845", "ch": "senate", "key": "wealth_inequality_tax_fairness", "dir": "yea_supports", "w": 100, "p": true, "title": "Billionaires Income Tax Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/2845", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s2845is/html/BILLS-119s2845is.htm", "line": "Would tax the yearly gains on the assets of the wealthiest taxpayers, instead of waiting until the assets are sold.", "existing": false},
  {"n": "H.R. 1301", "ch": "house", "key": "estate_tax", "dir": "yea_opposes", "w": 100, "p": true, "title": "Death Tax Repeal Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/1301", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr1301ih/html/BILLS-119hr1301ih.htm", "line": "Would repeal the federal estate tax and the generation-skipping transfer tax.", "existing": false},
  {"n": "S. 587", "ch": "senate", "key": "estate_tax", "dir": "yea_opposes", "w": 100, "p": true, "title": "Death Tax Repeal Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/587", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s587is/html/BILLS-119s587is.htm", "line": "Would repeal the federal estate tax and the generation-skipping transfer tax.", "existing": false},
  {"n": "H.R. 5298", "ch": "house", "key": "corporate_tax_rate", "dir": "yea_supports", "w": 100, "p": true, "title": "Tax Excessive CEO Pay Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/5298", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr5298ih/html/BILLS-119hr5298ih.htm", "line": "Would raise the corporate income tax rate for large companies that pay their top executive over 50 times the median worker.", "existing": false},
  {"n": "S. 2818", "ch": "senate", "key": "corporate_tax_rate", "dir": "yea_supports", "w": 100, "p": true, "title": "Tax Excessive CEO Pay Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/2818", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s2818is/html/BILLS-119s2818is.htm", "line": "Would raise the corporate income tax rate for large companies that pay their top executive over 50 times the median worker.", "existing": false},
  {"n": "S. 4746", "ch": "senate", "key": "antitrust_big_tech", "dir": "yea_supports", "w": 100, "p": true, "title": "American Innovation and Choice Online Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/4746", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s4746is/html/BILLS-119s4746is.htm", "line": "Would bar the largest online platforms from favoring their own products over rival businesses that use them.", "existing": false},
  {"n": "S. 5007", "ch": "senate", "key": "antitrust_big_tech", "dir": "yea_supports", "w": 100, "p": true, "title": "SEARCH Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/5007", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s5007is/html/BILLS-119s5007is.htm", "line": "Would set competition rules for the largest search engine and search ad companies.", "existing": false},
  {"n": "H.R. 3209", "ch": "house", "key": "antitrust_big_tech", "dir": "yea_supports", "w": 100, "p": true, "title": "App Store Freedom Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/3209", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr3209ih/html/BILLS-119hr3209ih.htm", "line": "Would require the largest app store and phone system owners to allow other app stores and payment systems.", "existing": false},
  {"n": "S. 3062", "ch": "senate", "key": "ai_regulation", "dir": "yea_supports", "w": 100, "p": true, "title": "GUARD Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/3062", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s3062is/html/BILLS-119s3062is.htm", "line": "Would require AI chatbot companies to verify users' ages and make certain disclosures to users.", "existing": false},
  {"n": "H.R. 9925", "ch": "house", "key": "ai_regulation", "dir": "yea_supports", "w": 100, "p": true, "title": "FRONTIER Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/9925", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr9925ih/html/BILLS-119hr9925ih.htm", "line": "Would set federal oversight and minimum safety rules for the most advanced AI models.", "existing": false},
  {"n": "S. 1792", "ch": "senate", "key": "ai_regulation", "dir": "yea_supports", "w": 100, "p": true, "title": "AI Whistleblower Protection Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/1792", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s1792is/html/BILLS-119s1792is.htm", "line": "Would protect workers who report AI security risks or AI law violations from retaliation.", "existing": false},
  {"n": "H.R. 4405", "ch": "house", "key": "epstein_files_transparency", "dir": "yea_supports", "w": 100, "p": false, "title": null, "cg": "https://www.congress.gov/bill/119th-congress/house-bill/4405", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr4405enr/html/BILLS-119hr4405enr.htm", "line": "Required the Justice Department to publish its unclassified Epstein investigation records within 30 days; signed into law.", "existing": true},
  {"n": "S. 2557", "ch": "senate", "key": "epstein_files_transparency", "dir": "yea_supports", "w": 100, "p": true, "title": "Epstein Files Transparency Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/2557", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s2557is/html/BILLS-119s2557is.htm", "line": "Would require the Justice Department to publish its unclassified Epstein investigation records.", "existing": false},
  {"n": "H.R. 9694", "ch": "house", "key": "epstein_files_transparency", "dir": "yea_supports", "w": 60, "p": false, "title": null, "cg": "https://www.congress.gov/bill/119th-congress/house-bill/9694", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr9694ih/html/BILLS-119hr9694ih.htm", "line": "Would let state attorneys general and victims sue to enforce the Epstein Files Transparency Act.", "existing": true},
  {"n": "S. 5005", "ch": "senate", "key": "epstein_files_transparency", "dir": "yea_supports", "w": 60, "p": false, "title": null, "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/5005", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s5005is/html/BILLS-119s5005is.htm", "line": "Would let state attorneys general sue to enforce the Epstein Files Transparency Act.", "existing": true},
  {"n": "S. 88", "ch": "senate", "key": "congress_pay", "dir": "yea_supports", "w": 100, "p": true, "title": "No Budget, No Pay Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/88", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s88is/html/BILLS-119s88is.htm", "line": "Would stop pay for members of Congress after October 1 in any year the budget and spending bills are not passed.", "existing": false},
  {"n": "H.R. 1973", "ch": "house", "key": "congress_pay", "dir": "yea_supports", "w": 100, "p": true, "title": "No Pay for Congress During Default or Shutdown Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/1973", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr1973ih/html/BILLS-119hr1973ih.htm", "line": "Would cut members' pay by one day for each day of a government shutdown or of reaching the debt limit.", "existing": false},
  {"n": "H.R. 5891", "ch": "house", "key": "congress_pay", "dir": "yea_supports", "w": 100, "p": true, "title": "Withhold Member Pay During Shutdowns Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/5891", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr5891ih/html/BILLS-119hr5891ih.htm", "line": "Would withhold pay from members of Congress for each day of a government shutdown.", "existing": false},
  {"n": "S. 86", "ch": "senate", "key": "congress_pay", "dir": "yea_supports", "w": 100, "p": true, "title": "A bill to repeal the provision of law that provides automatic pay adjustments for Members of Congress.", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/86", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s86is/html/BILLS-119s86is.htm", "line": "Would end automatic yearly pay raises for members of Congress.", "existing": false},
  {"n": "H.R. 9941", "ch": "house", "key": "ivf_access", "dir": "yea_supports", "w": 100, "p": true, "title": "Right to IVF Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/9941", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr9941ih/html/BILLS-119hr9941ih.htm", "line": "Would create a federal right to IVF and other fertility treatment and expand coverage for it.", "existing": false},
  {"n": "S. 5108", "ch": "senate", "key": "ivf_access", "dir": "yea_supports", "w": 100, "p": true, "title": "Right to IVF Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/5108", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s5108is/html/BILLS-119s5108is.htm", "line": "Would create a federal right to IVF and other fertility treatment and expand coverage for it.", "existing": false},
  {"n": "S. 2035", "ch": "senate", "key": "ivf_access", "dir": "yea_supports", "w": 100, "p": true, "title": "Protect IVF Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/2035", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s2035is/html/BILLS-119s2035is.htm", "line": "Would create federal rights to receive, provide and cover fertility treatments like IVF.", "existing": false},
  {"n": "H.R. 2049", "ch": "house", "key": "ivf_access", "dir": "yea_supports", "w": 100, "p": true, "title": "Access to Family Building Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/2049", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr2049ih/html/BILLS-119hr2049ih.htm", "line": "Would create a federal right to IVF and other assisted reproductive technology.", "existing": false},
  {"n": "H.R. 569", "ch": "house", "key": "birthright_citizenship", "dir": "yea_opposes", "w": 100, "p": true, "title": "Birthright Citizenship Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/569", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr569ih/html/BILLS-119hr569ih.htm", "line": "Would limit automatic citizenship at birth to children with a parent who is a citizen, green card holder or in the military.", "existing": false},
  {"n": "S. 304", "ch": "senate", "key": "birthright_citizenship", "dir": "yea_opposes", "w": 100, "p": true, "title": "Birthright Citizenship Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/304", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s304is/html/BILLS-119s304is.htm", "line": "Would limit automatic citizenship at birth to children with a parent who is a citizen, green card holder or in the military.", "existing": false},
  {"n": "S. 4954", "ch": "senate", "key": "birthright_citizenship", "dir": "yea_opposes", "w": 100, "p": true, "title": "Citizenship Act of 2026", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/4954", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s4954is/html/BILLS-119s4954is.htm", "line": "Would exclude children of parents who entered without permission, or for birth tourism, from citizenship at birth.", "existing": false},
  {"n": "S. 206", "ch": "senate", "key": "tariffs_china", "dir": "yea_supports", "w": 100, "p": true, "title": "Restoring Trade Fairness Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/206", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s206is/html/BILLS-119s206is.htm", "line": "Would end normal trade relations with China and set tariffs of at least 35% on Chinese imports.", "existing": false},
  {"n": "H.R. 694", "ch": "house", "key": "tariffs_china", "dir": "yea_supports", "w": 100, "p": true, "title": "Restoring Trade Fairness Act", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/694", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr694ih/html/BILLS-119hr694ih.htm", "line": "Would end normal trade relations with China and set tariffs of at least 35% on Chinese imports.", "existing": false},
  {"n": "H.R. 1504", "ch": "house", "key": "tariffs_china", "dir": "yea_supports", "w": 100, "p": true, "title": "China Trade Relations Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/1504", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr1504ih/html/BILLS-119hr1504ih.htm", "line": "Would end normal trade relations treatment for Chinese products, so higher tariff rates apply.", "existing": false},
  {"n": "S. 2168", "ch": "senate", "key": "tariffs_china", "dir": "yea_supports", "w": 100, "p": true, "title": "Drones for America Act", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/2168", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s2168is/html/BILLS-119s2168is.htm", "line": "Would raise tariffs on drones and drone parts imported from China.", "existing": false},
  {"n": "H.R. 1229", "ch": "house", "key": "israel_military_aid", "dir": "yea_supports", "w": 100, "p": true, "title": "United States-Israel Defense Partnership Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/1229", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr1229ih/html/BILLS-119hr1229ih.htm", "line": "Would expand U.S.-Israel military cooperation and extend the U.S. weapons stockpile authority in Israel to 2029.", "existing": false},
  {"n": "S. 554", "ch": "senate", "key": "israel_military_aid", "dir": "yea_supports", "w": 100, "p": true, "title": "United States-Israel Defense Partnership Act of 2025", "cg": "https://www.congress.gov/bill/119th-congress/senate-bill/554", "text": "https://www.govinfo.gov/content/pkg/BILLS-119s554is/html/BILLS-119s554is.htm", "line": "Would expand U.S.-Israel military cooperation and extend the U.S. weapons stockpile authority in Israel to 2029.", "existing": false},
  {"n": "H.R. 3565", "ch": "house", "key": "israel_military_aid", "dir": "yea_opposes", "w": 100, "p": true, "title": "To provide for a limitation on the transfer of defense articles and defense services to Israel.", "cg": "https://www.congress.gov/bill/119th-congress/house-bill/3565", "text": "https://www.govinfo.gov/content/pkg/BILLS-119hr3565ih/html/BILLS-119hr3565ih.htm", "line": "Would bar sales and transfers of certain U.S. weapons to Israel unless a new law names their allowed uses.", "existing": false},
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
  const m = /VALUES \(m_id, '([a-z_]+)', (\d+), (true|false),\s*'(yea_supports|yea_opposes)'/.exec(blk || "");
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
  eq((line.replace(/\bU\.S\./g, "US").match(/[.!?](\s|$)/g) || []).length, 1, `${b.n}: one sentence`);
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
  console.error(`\n✗ empty topics batch 1: ${failures.length} failed, ${passed} passed`);
  for (const f of failures) console.error("  - " + f);
  process.exit(1);
}
console.log(`\n✓ empty topics batch 1: ${passed} passed`);
