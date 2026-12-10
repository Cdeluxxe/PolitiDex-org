// Add-only tagger (v16): every topic main's v15 tagger finds stays, and the
// bill's full text only adds topics on top. Also: CRS subject terms tag on
// their own, the tagger-only topic phrases match, and loose text words are
// trimmed in bill text only.
//   node scripts/test-tagger-add-only.mjs        (no database, no network)

import { readFileSync, mkdtempSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as esbuild from "esbuild";

process.env.NETLIFY_DB_URL ||= "postgres://none:none@127.0.0.1:9/none"; // never connected
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const section = (t) => console.log(`   ── ${t}`);
const dir = mkdtempSync(join(tmpdir(), "tagger-add-only-"));
const build = async (entry, name) => {
  const out = join(dir, name);
  await esbuild.build({ entryPoints: [join(ROOT, entry)], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent" });
  return import(pathToFileURL(out).href);
};
const C = await build("netlify/lib/vote-actions-core.ts", "core.mjs");
const P = await build("netlify/lib/vr-issue-proposals.ts", "prop.mjs");
const SEP = C.BODY_SECTION_SEP;
const FIX = JSON.parse(readFileSync(join(ROOT, "scripts/fixtures/tagger-v15-502.json"), "utf8")).bills;

// ── 1. superset over the 502-bill set ────────────────────────────────────────
section("superset: v16 keeps every v15 topic, over the 502-bill set");
{
  // A text that names other topics and carries the filtered noise (agency
  // names, boundary text, a definition): it may add topics, never remove one.
  const noise = [
    "2. Program The Secretary shall award grants for firearm background checks and for border wall construction.",
    "3. Notice The Secretary shall notify U.S. Customs and Border Protection; thence along the southern border of said property.",
    "4. Definitions In this Act, the term covered person means an individual who is inadmissible or deportable.",
  ];
  let tagLosses = 0, propLosses = 0, sideFlips = 0;
  const firstLoss = [];
  for (const b of FIX) {
    const v15 = new Set(b.v15);
    const own = (b.summary || b.title || "").split(/(?<=\.)\s+/).filter(Boolean).map((s, i) => `${i + 10}. Section ${s}`);
    for (const text of [null, [...own, ...noise].join(SEP)]) {
      const tags = new Set(C.tagMeasure({ ...b, text }).tags);
      const lost = [...v15].filter((k) => !tags.has(k));
      if (lost.length) { tagLosses++; if (firstLoss.length < 5) firstLoss.push(`${b.billKey}:${lost}`); }
      const props = P.proposeIssueKeys({ id: 1, measureType: b.measureType, title: b.title, summary: b.summary, officialTitle: b.officialTitle, text }).accepted;
      const byKey = new Map(props.map((c) => [c.issueKey, c.supportMeaning]));
      for (const [k, side] of b.v15Proposals) {
        if (!byKey.has(k)) { propLosses++; if (firstLoss.length < 5) firstLoss.push(`${b.billKey}:proposal ${k}`); }
        else if (byKey.get(k) !== side) sideFlips++;
      }
    }
  }
  ok(FIX.length === 502, `fixture holds 502 bills (got ${FIX.length})`);
  ok(tagLosses === 0, `0 bills lose a v15 tag, with and without text (got ${tagLosses}: ${firstLoss.join("; ")})`);
  ok(propLosses === 0, `0 v15 proposal keys lost (got ${propLosses}: ${firstLoss.join("; ")})`);
  ok(sideFlips === 0, `0 side changes on v15 proposal keys (got ${sideFlips})`);
  // Named cases from the review.
  const named = { "us-119-hr-10586": "nato_commitment", "us-118-hr-8035": "restraint", "us-119-hr-10786": "immigration_reform" };
  for (const [key, k] of Object.entries(named)) {
    const b = FIX.find((x) => x.billKey === key);
    ok(b && b.v15.includes(k) && C.tagMeasure({ ...b, text: noise.join(SEP) }).tags.includes(k), `${key} keeps ${k}`);
  }
  for (const key of ["us-119-hr-9770", "us-119-hr-1654"]) {
    const b = FIX.find((x) => x.billKey === key);
    const t = new Set(C.tagMeasure({ ...b, text: noise.join(SEP) }).tags);
    ok(b && b.v15.every((k) => t.has(k)), `${key} keeps all ${b?.v15.length} v15 tags`);
  }
}

// ── 2. CRS subject terms tag on their own ───────────────────────────────────
section("subject terms tag on their own");
{
  const r = C.tagMeasure({ measureType: "bill", title: "Zzz Act", subjects: ["Citizenship and naturalization"], text: ["2. Grants The Secretary shall award grants for firearm background checks."].join(SEP) });
  ok(r.tags.includes("immigration_reform"), `a subject term tags its key alone, even when the text names another topic (got ${r.tags})`);
  ok(r.detail.find((d) => d.key === "immigration_reform")?.signals.includes("subject:Citizenship and naturalization"), "…signalled subject:<term>");
}

// ── 3. H.R. 10786: the text scan finds its topic ────────────────────────────
section("H.R. 10786 (Civic Literacy in Higher Education Act)");
{
  const b = FIX.find((x) => x.billKey === "us-119-hr-10786");
  const text = "2. Citizenship test required for graduation Section 487(a) of the Higher Education Act of 1965 ( 20 U.S.C. 1094(a) ) is amended by adding at the end the following: (30) The institution will require as a condition of graduation that a student who is a citizen of the United States on the basis of birth demonstrate the requirements under section 312 of the Immigration and Nationality Act ( 8 U.S.C. 1423 ).";
  const own = C.tagMeasure({ measureType: "bill", title: b.title, text }).tags;
  ok(own.includes("immigration_reform"), `the text alone (no subject terms) finds immigration_reform (got ${own})`);
  const full = C.tagMeasure({ ...b, text });
  ok(full.tags.includes("immigration_reform") && full.detail[0].signals.some((s) => s.startsWith("subject:")) && full.detail[0].signals.includes("phrase:body"), "with subject terms: kept from both the subject term and the text");
}

// ── 4. tagger-only phrases match in bill text ───────────────────────────────
section("topic phrases");
{
  const cases = [
    ["war_powers", "2. Removal The President shall direct the removal of United States Armed Forces from hostilities against the Islamic Republic of Iran."],
    ["restraint", "2. Removal The President shall direct the removal of United States Armed Forces from hostilities against the Islamic Republic of Iran."],
    ["election_security", "2. Registration A State shall not register an applicant without documentary proof of United States citizenship."],
    ["student_debt_college_access", "2. Awards The maximum Pell Grant shall be increased each year."],
    ["congress_pay", "2. Pay The pay of Members of Congress shall be held in escrow during a shutdown."],
    ["ai_regulation", "2. Duties An operator of an artificial intelligence chatbot shall disclose that it is not human."],
    ["h1b_visas", "2. Wages An employer of an H–1B nonimmigrant shall pay the prevailing wage."],
    ["immig_legal", "2. Caps The number of employment-based visas shall be increased."],
    ["pardon_power", "2. Reports The Attorney General shall report each grant of executive clemency."],
    ["wealth_inequality_tax_fairness", "2. Repeal The estate tax is repealed."],
    ["institutional_homebuyers", "2. Limits A large investor may not purchase a single-family home."],
    ["deportations", "2. Custody The Secretary shall take custody of and detain any alien charged with theft."],
    ["antitrust_big_tech", "2. Conduct An app store may not require a developer to use its payment system."],
    ["foreign_election_interference", "2. Ban A foreign national may not make a contribution in connection with a ballot initiative."],
    ["section_230", "2. Repeal Section 230 of the Communications Act of 1934 ( 47 U.S.C. 230 ) is repealed."],
    ["right_to_repair", "2. Access A manufacturer shall make diagnostic and repair information available to independent repair providers."],
    ["scotus_ethics", "2. Code The Judicial Conference shall issue a code of conduct for the Justices of the Supreme Court."],
    ["stock_trading_ban", "2. Ban A Member may not hold or trade a covered investment."],
    ["end_fed", "2. Abolition The Board of Governors of the Federal Reserve System and the Federal reserve banks are abolished. The Federal Reserve Act is repealed."],
    ["term_limits", "1. No person who has served three terms as a Representative shall be eligible for election to the House of Representatives."],
    ["public_health_vs_chemical_liability", "2. Liability A pesticide label does not bar a claim for injury."],
    ["ai_jobs_automation", "2. Fund The Secretary shall support workers displaced by automation or artificial intelligence."],
    ["border_security", "2. Training The Secretary shall train immigration officers."],
  ];
  for (const [k, sec] of cases) {
    const r = C.tagMeasure({ measureType: "bill", title: "Zzz Act", text: sec });
    ok(r.tags.includes(k), `phrase tags ${k} from text (got ${r.tags})`);
  }
  // Same phrases read in a title or summary too (add-only).
  ok(C.tagMeasure({ measureType: "bill", title: "End H-1B Visa Abuse Act" }).tags.includes("h1b_visas"), "a phrase in the title adds its key");
}

// ── 5. loose words trimmed in bill text only ────────────────────────────────
section("loose text words");
{
  const t = (sec, k, msg) => { const r = C.tagMeasure({ measureType: "bill", title: "Zzz Act", text: sec }); ok(!r.tags.includes(k), `${msg} (got ${r.tags})`); };
  t("2. Technology The program covers artificial intelligence, cybersecurity, robotics, quantum, and automation.", "ai_jobs_automation", "'automation' in a technology list does not tag ai_jobs_automation");
  t("2. Hearings The court shall hold hearings and take expert testimony.", "congress_oversight", "'testimony' alone does not tag congress_oversight");
  t("2. Exceptions This Act shall not apply to actions necessary for national security, trade, or tourism.", "strong_defense", "'national security' alone in an exceptions list does not tag strong_defense");
  t("2. Exceptions Any limits do not apply in extraordinary circumstances, such as asylum.", "asylum_rules", "'asylum' alone does not tag asylum_rules");
  t("2. Rifles Krieghoff Drillings Merkel Drillings Kodiak Double Rifle.", "energy_production", "'Drillings' in a firearm list does not tag energy_production");
  t("2. Incidents A developer shall report such incident to a law enforcement agency with jurisdiction.", "back_police", "reporting to a law enforcement agency does not tag back_police");
}

console.log(failures.length ? `✗ ${failures.length} failed, ${passed} passed` : `✓ tagger add-only: ${passed} checks passed`);
for (const f of failures) console.log(`  ✗ ${f}`);
process.exit(failures.length ? 1 : 0);
