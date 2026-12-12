// Tagger (v16 add-only text, v17 body first): every topic main's v15 tagger finds stays unless the
// bill's short display name shares no word with its official title (v17), and the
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
  let mismatchedNames = 0;
  // tagger-side-rules: the cue-word noise filter may drop a v15 tag that only a noise word made (species read as
  // sound money, import in a firearm ban read as trade, utility transmission tariffs), and the per-topic direction
  // rules may turn a gun-restriction / energy-expansion proposal from Opposes to Supports. Nothing else may change.
  const NOISE_KEYS = new Set(['sound_money', 'econ_trade', 'tariffs_china', 'tariffs_growth', 'tariffs_prices', 'enviro_energy']);
  const DIRECTION_KEYS = new Set(['gun_safety', 'energy_production', 'nuclear_power', 'offshore_drilling']);
  let noiseLosses = 0, noiseProps = 0, ruleFlips = 0;
  let tagLosses = 0, propLosses = 0, sideFlips = 0, textLifts = 0;
  const firstLoss = [];
  for (const b of FIX) {
    const v15 = new Set(b.v15);
    const own = (b.summary || b.title || "").split(/(?<=\.)\s+/).filter(Boolean).map((s, i) => `${i + 10}. Section ${s}`);
    for (const text of [null, [...own, ...noise].join(SEP)]) {
      const tags = new Set(C.tagMeasure({ ...b, text }).tags);
      const lost = [...v15].filter((k) => !tags.has(k));
      // v17 body first: a short display name that shares no real word with the
      // official title is not read, so its title-only keys may go.
      if (lost.length && !C.titlesShareWords(b.title, b.officialTitle || "")) { mismatchedNames++; continue; }
      const lostReal = lost.filter((k) => !NOISE_KEYS.has(k));
      noiseLosses += lost.length - lostReal.length;
      if (lostReal.length) { tagLosses++; if (firstLoss.length < 5) firstLoss.push(`${b.billKey}:${lostReal}`); }
      const props = P.proposeIssueKeys({ id: 1, measureType: b.measureType, title: b.title, summary: b.summary, officialTitle: b.officialTitle, text }).accepted;
      const byKey = new Map(props.map((c) => [c.issueKey, c.supportMeaning]));
      for (const c of props) if (c.signals.includes("text-match") && c.confidence >= 70 && (c.signals.includes("competing-keys") || c.signals.includes("reversal-cue") || !c.signals.includes("text+summary-agree"))) textLifts++;
      for (const [k, side] of b.v15Proposals) {
        if (!byKey.has(k)) { if (NOISE_KEYS.has(k)) noiseProps++; else { propLosses++; if (firstLoss.length < 5) firstLoss.push(`${b.billKey}:proposal ${k}`); } }
        else if (byKey.get(k) !== side) { if (DIRECTION_KEYS.has(k) && side === 'yea_opposes' && byKey.get(k) === 'yea_supports') ruleFlips++; else sideFlips++; }
      }
    }
  }
  ok(FIX.length === 502, `fixture holds 502 bills (got ${FIX.length})`);
  ok(mismatchedNames > 0 && mismatchedNames < 60, `only bills with a mismatched display name lose a tag (got ${mismatchedNames} runs)`);
  ok(tagLosses === 0, `0 bills lose a v15 tag, with and without text (got ${tagLosses}: ${firstLoss.join("; ")})`);
  ok(propLosses === 0, `0 v15 proposal keys lost (got ${propLosses}: ${firstLoss.join("; ")})`);
  ok(noiseLosses <= 24 && noiseProps <= 6, 'noise-word losses stay small (' + noiseLosses + ' tag runs, ' + noiseProps + ' proposal runs)');
  ok(ruleFlips > 0 && ruleFlips <= 60, 'per-topic direction flips are only Opposes -> Supports on gun / energy keys (got ' + ruleFlips + ')');
  ok(sideFlips === 0, `0 side changes on v15 proposal keys (got ${sideFlips})`);
  ok(textLifts === 0, `text never reaches the auto-approve score with competing keys, an unclear side, or no summary agreement (got ${textLifts})`);
  // Named cases from the review.
  const named = { "us-119-hr-10586": "nato_commitment", "us-118-hr-8035": "restraint", "us-119-hr-10786": "immigration_reform" };
  for (const [key, k] of Object.entries(named)) {
    const b = FIX.find((x) => x.billKey === key);
    ok(b && b.v15.includes(k) && C.tagMeasure({ ...b, text: noise.join(SEP) }).tags.includes(k), `${key} keeps ${k}`);
  }
  for (const key of ["us-119-hr-9770", "us-119-hr-1654"]) {
    const b = FIX.find((x) => x.billKey === key);
    const t = new Set(C.tagMeasure({ ...b, text: noise.join(SEP) }).tags);
    ok(b && b.v15.every((k) => t.has(k) || NOISE_KEYS.has(k)), `${key} keeps all ${b?.v15.length} v15 tags`);
  }
}

// ── 1b. body first (v17) ────────────────────────────────────────────────────
section("body first: the bill's own text decides");
{
  const gunBody = "2. Background checks A licensed dealer shall conduct a background check before the transfer of any firearm.";
  // Title says veterans; body is silent on veterans: kept as a hint, never above the body's topic.
  const r = C.tagMeasure({ measureType: "bill", title: "Veterans Firearm Safety Act", text: gunBody });
  const gun = r.detail.find((d) => d.key === "gun_safety"), vet = r.detail.find((d) => d.key === "veterans");
  ok(gun && vet, `body topic and silent title hint both tagged (got ${r.tags})`);
  ok(gun && vet && vet.confidence <= gun.confidence, `a silent title hint never outranks the body topic (${vet?.confidence} vs ${gun?.confidence})`);
  // No text on file: title hints tag as before.
  ok(C.tagMeasure({ measureType: "bill", title: "Veterans Firearm Safety Act" }).tags.includes("veterans"), "no text on file: the title tags");
  // Contradicted: the body uses the words only inside an agency name.
  const body2 = [gunBody, "3. Coordination The Secretary of Veterans Affairs shall be notified."].join(SEP);
  const r2 = C.tagMeasure({ measureType: "bill", title: "Veterans Firearm Safety Act", text: body2 });
  const contra = (r2.bodyContradicted || []).includes("veterans");
  ok(C.DROP_BODY_CONTRADICTED_HINTS === false, "contradicted hints are kept by default (DROP_BODY_CONTRADICTED_HINTS false)");
  ok(!contra || r2.tags.includes("veterans") === !C.DROP_BODY_CONTRADICTED_HINTS, `a contradicted hint follows the constant (contradicted ${contra}, tags ${r2.tags})`);
  // A display name that shares no real word with the official title is not read.
  ok(!C.titlesShareWords("SPEED Act", "To amend the Internal Revenue Code of 1986 to modify the child tax credit"), "mismatched display name detected");
  ok(C.titlesShareWords("Child Tax Credit Act", "To amend the Internal Revenue Code of 1986 to modify the child tax credit"), "matching display name detected");
  const r3 = C.tagMeasure({ measureType: "bill", title: "Second Amendment Act", officialTitle: "To designate the facility of the United States Postal Service located at 1 Main Street as the Jane Doe Post Office" });
  ok(!r3.tags.includes("gun_rights"), `a mismatched display name does not tag (got ${r3.tags})`);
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


// ── 6. text and auto-approval ────────────────────────────────────────────────
section("full text and auto-approval");
{
  const gun = "Requires a background check for every firearm sale by a licensed dealer.";
  const sum = "Requires background checks for firearm sales by licensed dealers.";
  const run = (m) => P.proposeIssueKeys({ id: 1, measureType: "bill", title: "Zzz Act", ...m }).accepted;
  const one = run({ summary: sum, text: [gun, gun].join(SEP) });
  ok(one.length === 1 && one[0].confidence >= 70 && P.shouldAutoApprove(one[0]), "one topic, summary agrees, two sections: reaches the auto-approve score");
  const noSum = run({ text: [gun, gun].join(SEP) });
  ok(noSum.length === 1 && noSum[0].confidence < 70 && !P.shouldAutoApprove(noSum[0]), "text alone (no summary or title reading) never auto-approves");
  const multi = run({ summary: sum + " Funds border security enforcement and detention.", text: [gun, gun, "The Secretary shall secure the border and fund border wall enforcement."].join(SEP) });
  ok(multi.length >= 2 && multi.every((c) => !P.shouldAutoApprove(c)), "a bill whose text touches several topics: text never lifts one to auto-approve");
  ok(multi.some((c) => c.signals.includes("multi-topic-text-cap")), "…signalled multi-topic-text-cap");
}

// ── 7. second pass: more loose words trimmed in bill text only ───────────────
section("loose text words, second pass");
{
  const t = (sec, k, msg) => { const r = C.tagMeasure({ measureType: "bill", title: "Zzz Act", text: sec }); ok(!r.tags.includes(k), `${msg} (got ${r.tags})`); };
  const y = (sec, k, msg) => { const r = C.tagMeasure({ measureType: "bill", title: "Zzz Act", text: sec }); ok(r.tags.includes(k), `${msg} (got ${r.tags})`); };
  t("2. Process The Postal Service shall establish a process, in consultation with the Social Security Administration and the Centers for Medicare & Medicaid Services, to share forms.", "social_security", "the Social Security Administration as a consult party does not tag social_security");
  t("2. Process The Postal Service shall establish a process, in consultation with the Social Security Administration and the Centers for Medicare & Medicaid Services, to share forms.", "gov_services", "…nor gov_services");
  y("2. Benefits The Secretary shall raise Social Security benefits for retirees each year.", "social_security", "…but Social Security benefits still tag social_security");
  t("2. Plans Employees who are included in a unit covered under a collective bargaining agreement to which the employer is subject are excluded from the rating area rules.", "econ_workers", "'collective bargaining' inside a health plan rule does not tag econ_workers");
  y("2. Rights Employers may not interfere with a union or with the right to organize and bargain collectively under a collective bargaining agreement.", "econ_workers", "…but a real labor section still does");
  t("2. Terms The term covered confinement means confinement that is not pretrial detention and does not include probation.", "bail_reform", "'pretrial detention' alone does not tag bail_reform");
  y("2. Bail No State may require cash bail for a misdemeanor, and pretrial detention is limited.", "bail_reform", "…but with cash bail it does");
  t("2. Staff The Director may appoint staff of the Commission, subject to the civil service laws.", "civil_service_control", "'civil service' in a commission-staffing line does not tag civil_service_control");
  y("2. Workforce The President may not reclassify Federal employees under Schedule F.", "civil_service_control", "…but Federal employees / Schedule F still do");
  t("2. Taxes A taxpayer shall pay the tax by electronic fund transfer to a Federal Reserve Bank, and an audit of the return may be made.", "audit_spending", "'audit' of a tax return and a Federal Reserve Bank payment do not tag audit_spending");
  y("2. Audit The Comptroller General shall audit the Department, and the Inspector General shall review waste in the audit.", "audit_spending", "…but an audit with the Inspector General does");
  t("2. Inspection The employer shall make the form available for inspection by officers of the Department.", "back_police", "bare 'officers' does not tag back_police");
  y("2. Grants The Attorney General shall award grants to hire police officers and equip each police department.", "back_police", "…but police officers and police departments still do");
  t("2. Emergency Such amount is designated as an emergency requirement pursuant to section 251 of the Balanced Budget and Emergency Deficit Control Act of 1985.", "cut_spending", "the Balanced Budget and Emergency Deficit Control Act name does not tag cut_spending");
  t("2. Consultation The Secretary shall consult with the Commissioner of Social Security and the Postmaster General.", "gov_services", "'Commissioner of Social Security' as a consult party does not tag gov_services");
  t("2. Agreement The State shall enter into an agreement with the Commissioner of Social Security under the Social Security Act.", "social_security", "…nor social_security");
  t("2. Budget (7) Commerce and Housing Credit (370): Fiscal year 2027: (A) New budget authority, $25,633,000,000.", "housing", "a budget-function name (Commerce and Housing Credit) does not tag housing");
  t("2. Transfer Up to $250,000,000 of funds deposited in the Consular and Border Security Programs account may be transferred and merged with other funds.", "border_security", "an account name (Consular and Border Security Programs) does not tag border_security");
  // v15 reading is untouched: a title or summary that names the topic still tags it.
  ok(C.tagMeasure({ measureType: "bill", title: "Audit the Pentagon Act" }).tags.includes("audit_spending"), "a title with audit still tags audit_spending (v15 reading)");
}

// ── 8. per-topic loop, batch 1 ──────────────────────────────────────────────
section("per-topic loop, batch 1");
{
  const tags = (sec) => C.tagMeasure({ measureType: "bill", title: "Zzz Act", text: sec }).tags;
  const t = (sec, k, msg) => { const r = tags(sec); ok(!r.includes(k), `${msg} (got ${r})`); };
  const y = (sec, k, msg) => { const r = tags(sec); ok(r.includes(k), `${msg} (got ${r})`); };
  // gov_services: Medicaid / Social Security named in passing
  t("2. Outreach The Secretary shall help students enroll in benefit programs such as Medicaid and Social Security.", "gov_services", "Medicaid / Social Security in a list do not tag gov_services");
  y("2. Services The Secretary shall expand public services and the safety net for rural families.", "gov_services", "…but public services / safety net still do");
  // irs_funding
  t("2. Records The alien may provide records from the Internal Revenue Service showing earned income.", "irs_funding", "the IRS as a records source does not tag irs_funding");
  y("2. Funding There is appropriated for necessary expenses for enforcement activities of the Internal Revenue Service $10,000,000,000.", "irs_funding", "…but money for IRS enforcement does");
  // CMS name variants, ID-card lists, program lists, covered groups
  for (const k of ["medicaid", "medicare", "social_security"]) {
    t("2. Prices Not later than 30 days after enactment, the Administrator of the Center for Medicare & Medicaid Services shall publish price targets.", k, `a CMS name variant does not tag ${k}`);
    t("2. Identification Acceptable documents include: (vi) a valid Medicare card; (vii) a valid Medicaid card; and (viii) a valid military identification card.", k, `ID-card lists do not tag ${k}`);
  }
  t("2. Assistance The facility shall assist with applications for: (A) the Medicaid program under ; (B) Social Security; and (C) housing aid.", "medicaid", "a program named only as a list item does not tag medicaid");
  t("2. Outreach Grants shall reach (C) low-income individuals, individuals covered by Medicaid, and uninsured individuals.", "medicaid", "'individuals covered by Medicaid' (a covered group) does not tag medicaid (sample wrong)");
  y("2. Coverage States are prohibited from buying their Medicaid beneficiaries ages 50 to 64 into Medicare plans, and the State Medicaid plan shall cover home care.", "medicaid", "…but a real Medicaid rule still does");
  t("2. Contributions The Secretary shall make payments to the Department of Defense Medicare-Eligible Retiree Health Care Fund.", "medicare", "the Medicare-Eligible Retiree Health Care Fund name does not tag medicare");
  y("2. Dental Medicare Part B shall cover dental, hearing, and vision services for Medicare beneficiaries.", "medicare", "…but Medicare coverage still does");
  t("2. Referral The Commissioner may not disclose Social Security information except as provided under this section.", "social_security", "'Social Security information' does not tag social_security");
  y("2. Benefits The Commissioner shall increase Social Security benefits and protect the trust funds.", "social_security", "…but Social Security benefits still do");
  t("2. Plans The participant may also receive Medicare.", "social_security", "Medicare alone no longer tags social_security (it has its own key)");
  // tech_balance
  t("2. Outreach The agency shall use social media and its website to announce public meetings.", "tech_balance", "outreach by social media does not tag tech_balance");
  y("2. Duty A provider of a social media platform shall exercise reasonable care in the design of its algorithms.", "tech_balance", "…but a duty on social media platforms does");
  // congress_oversight
  t("2. Powers The Commission may issue subpoenas and take testimony, and the Inspector General shall review the program.", "congress_oversight", "subpoenas / testimony / an IG for an agency do not tag congress_oversight");
  y("2. Congressional oversight The President shall report each pardon to the committees of the House of Representatives and the Senate, which may hold hearings.", "congress_oversight", "…but congressional oversight still does");
  // strong_defense
  t("2. Exceptions This section shall not apply to a member of the Armed Forces or to a rifle used by the military, nor to the defense of a claim.", "strong_defense", "passing military / armed forces / defense mentions do not tag strong_defense");
  y("2. Budget (1) National Defense (050): Fiscal year 2027: (A) New budget authority, $955,085,000,000.", "strong_defense", "…but the National Defense (050) budget line does");
  // states_federal_power
  t("2. No preemption of stronger State laws Nothing in this Act shall be construed to preempt any State law that provides greater protection.", "states_federal_power", "a non-preemption savings clause does not tag states_federal_power");
  t("2. Immunity The court had issued a final decision holding, without reversal, vacatur, or preemption, that the conduct was lawful.", "states_federal_power", "'vacatur, or preemption' (a court term) does not tag states_federal_power");
  t("2. Venue The district courts of the United States shall have exclusive jurisdiction of civil actions under this subsection.", "states_federal_power", "federal court jurisdiction does not tag states_federal_power");
  t("2. Facilities The Secretary shall study the costs of a preclearance facility for cross border travelers.", "states_federal_power", "a customs preclearance facility does not tag states_federal_power");
  y("2. Preemption No State or political subdivision of a State may adopt or enforce any law that conflicts with this Act.", "states_federal_power", "…but real preemption still does");
  y("2. Voting Each State shall obtain preclearance before any change in voting practices takes effect.", "states_federal_power", "…and voting preclearance does");
  y("2. Restoring federalism in clean water permitting The Administrator shall defer to State permitting programs.", "states_federal_power", "…and 'restoring federalism' does");
  // housing
  t("2. Goods Computer cases of the same housing, and the purchase, lease, or rent of office space are covered.", "housing", "bare housing / rent words do not tag housing");
  t("2. Support Grantees may help with (A) housing; (B) child care; and (C) transportation.", "housing", "'housing' as one item in a service list does not tag housing");
  t("2. Loans (a) In general A lender may make a loan secured by a chattel mortgage on farm equipment, and the chattel mortgage shall be recorded under State law.", "housing", "'chattel mortgage' does not tag housing");
  t("2. Grants Funds shall be used as provided under the Housing and Community Development Act of 1974.", "housing", "the Housing and Community Development Act name does not tag housing");
  y("2. Funding There is authorized to be appropriated to the Housing Trust Fund $1,000,000,000 to build affordable housing.", "housing", "…but Housing Trust Fund / affordable housing still do");
  // the 5 sample wrongs
  t("2. Exemption This section shall not apply to monetary policy deliberations of the Board of Governors of the Federal Reserve System.", "audit_spending", "'Federal Reserve System' in an exemption does not tag audit_spending (sample wrong)");
  y("2. Audit The Comptroller General shall complete an audit of the Board of Governors of the Federal Reserve System.", "audit_spending", "…but an audit of the Federal Reserve does");
  t("2. Study The study shall examine law enforcement referrals and outcomes of cases.", "back_police", "'law enforcement referrals' in a study list does not tag back_police (sample wrong)");
  y("2. Sentencing (17) Killing or targeting of law enforcement officers The defendant killed or attempted to kill a law enforcement officer.", "back_police", "…but killing of law enforcement officers does");
  t("2. Funding VARLOCS CTC [12,000] Army training [45,000]", "child_tax_credit", "'CTC' in a funding table does not tag child_tax_credit (sample wrong)");
  y("2. Credit The child tax credit shall be fully refundable.", "child_tax_credit", "…but the child tax credit does");
  t("2. Procedure (a) In general Any bill under this section shall be considered under the procedures in title X of the Congressional Budget and Impoundment Control Act of 1974, and title X of such Act shall apply to the rescission.", "contraception_access", "'title X' in a Budget Act citation does not tag contraception_access (sample wrong)");
  y("2. Grants The Secretary shall increase grants for family planning services under title X of the Public Health Service Act.", "contraception_access", "…but Title X family planning does");
  t("2. Coverage Section 1905(a)(4)(C) is amended by inserting (which shall include assisted reproductive technology) after family planning services and supplies.", "contraception_access", "'after family planning services' (where an amendment goes) does not tag contraception_access");
  // the auto-approve gate still holds with the new phrases
  const r = P.proposeIssueKeys({ id: 1, measureType: "bill", title: "Zzz Act", text: "2. Funding There is authorized to be appropriated to the Housing Trust Fund $1,000,000,000 to build affordable housing." }).accepted;
  ok(r.every((c) => !P.shouldAutoApprove(c)), "a topic phrase in text alone (no summary) never auto-approves");
}

// ── 9. per-topic loop, batch 2 ──────────────────────────────────────────────
section("per-topic loop, batch 2");
{
  const tags = (sec) => C.tagMeasure({ measureType: "bill", title: "Zzz Act", text: sec }).tags;
  const t = (sec, k, msg) => { const r = tags(sec); ok(!r.includes(k), `${msg} (got ${r})`); };
  const y = (sec, k, msg) => { const r = tags(sec); ok(r.includes(k), `${msg} (got ${r})`); };
  // privacy_rights
  t("2. Records (a) In general Records shall be withheld if disclosure would constitute a clearly unwarranted invasion of personal privacy, and data shall be kept consistent with applicable privacy laws.", "privacy_rights", "FOIA privacy exemption / 'consistent with privacy laws' do not tag privacy_rights");
  t("2. Monitoring (a) In general The Secretary shall carry out public health surveillance and conduct ongoing surveillance of exposure among veterans.", "privacy_rights", "health surveillance does not tag privacy_rights");
  t("2. Limitation The manufacturer is not liable for (1) consequential damages; (2) loss of data, privacy, or personal data; or (3) lost profits.", "privacy_rights", "'loss of data, privacy' in a damages list does not tag privacy_rights");
  y("2. Cameras (a) In general A body camera shall not be equipped with or employ any facial recognition technology.", "privacy_rights", "…but a facial recognition ban does");
  y("3. Protecting privacy of donors (a) In general An agency may not collect donor information from a tax-exempt organization.", "privacy_rights", "…and protecting the privacy of donors does");
  // cut_spending
  t("2. Formula (a) In general The State shall maintain its support for education relative to the State's overall spending.", "cut_spending", "bare 'spending' does not tag cut_spending");
  t("2. Status (a) Rescission The Secretary may rescind the status of an alien who fails to comply, and such rescission shall be final.", "cut_spending", "rescission of a status does not tag cut_spending");
  t("2. Location The building is as described under the Omnibus Spending Reduction Act of 1993.", "cut_spending", "the Omnibus Spending Reduction Act name does not tag cut_spending");
  y("2. Rescission of certain balances The unobligated balances of amounts appropriated to the Internal Revenue Service are hereby rescinded.", "cut_spending", "…but rescinding unobligated balances does");
  // medical_freedom
  t("2. Mandates (a) In general This Act does not mandate any action, and nothing in it imposes unfunded mandates on States.", "medical_freedom", "a generic 'mandate' does not tag medical_freedom");
  t("2. Consent (a) In general Each participant shall provide informed consent before joining the pilot program.", "medical_freedom", "informed consent for a program does not tag medical_freedom");
  y("2. Study The Secretary shall study separations of members of the Armed Forces due to the mandate to receive the COVID-19 vaccine.", "medical_freedom", "…but the COVID-19 vaccine mandate does");
  // healthcare
  t("2. Benefits (a) In general Grantees may provide staff benefits, such as health insurance and retirement, and recruitment bonuses.", "healthcare", "health insurance as a staff benefit does not tag healthcare");
  t("2. Industrial base (a) In general The Secretary shall assess chip supply chains and protection of advanced chip production.", "healthcare", "'chip' (semiconductors) does not tag healthcare");
  t("2. Matching (a) In general The recipient shall meet the cost-sharing requirements for the research award.", "healthcare", "research cost-sharing does not tag healthcare");
  y("2. Coverage (a) In general A group health plan and a health insurance issuer shall provide coverage for contraceptives without cost-sharing.", "healthcare", "…but health plan coverage without cost-sharing does");
  // public_schools
  t("2. Outreach (a) In general The Secretary shall award grants for outreach, enrollment, and public education about the program.", "public_schools", "a public education (outreach) campaign does not tag public_schools");
  t("2. Advisory board The board shall include child care directors, teachers, and parents.", "public_schools", "teachers named in a board list do not tag public_schools");
  y("2. Funds (a) In general The Federal payment shall provide supplemental funds to the public schools of the District.", "public_schools", "…but funds to the public schools do");
  // back_police
  t("2. Exemption Equipment used by an emergency services organization, such as police, fire, or medical and emergency rescue services, is exempt.", "back_police", "police as an example of first responders does not tag back_police");
  // econ_trade
  t("2. Records Any person who manufactures, imports, or exports the product shall keep records, and the Commission shall enforce its duties.", "econ_trade", "bare imports / exports / duties do not tag econ_trade");
  y("3. Duty increase for imports of unmanned aircraft from the People's Republic of China The rate of duty shall be increased to 50 percent.", "econ_trade", "…but a duty increase on imports does");
  // infrastructure
  t("2. Grants (a) In general The Secretary shall award cannabis research infrastructure grants and expand information technology infrastructure.", "infrastructure", "research / IT 'infrastructure' does not tag infrastructure");
  y("2. Grants (a) In general The Secretary shall award grants to build broadband infrastructure in rural areas.", "infrastructure", "…but broadband infrastructure does");
  // edu_college_cost
  t("2. Electors The State shall appoint electors to the Electoral College under this section.", "edu_college_cost", "the Electoral College does not tag edu_college_cost");
  t("2. Partners The Secretary shall collaborate with institutions of higher education and federally funded research centers.", "edu_college_cost", "'higher education' as a research partner does not tag edu_college_cost");
  y("321. Application of the College Access Act The College Access Act shall apply to residents of the District.", "edu_college_cost", "…but the College Access Act does");
  // gov_transparency
  t("2. Records (a) In general Proprietary information of a manufacturer shall not be disclosed, and the plan discloses its assumptions.", "gov_transparency", "bare disclose / disclosed do not tag gov_transparency");
  t("2. Screening Individuals who apply to the commission are screened for conflicts of interest with contractors.", "gov_transparency", "conflicts of interest with contractors do not tag gov_transparency");
  t("2. Eligibility (a) In general A nonprofit is eligible for a loan if it does not spend more than 15 percent of its budget on lobbying activities.", "gov_transparency", "lobbying limits in a loan rule do not tag gov_transparency");
  y("5. Lobbyist revolving door to Congress A former Member of Congress may not lobby for 5 years.", "gov_transparency", "…but the revolving door does");
  y("7. Financial disclosure reports by pardon recipients (a) In general Each recipient shall file a financial disclosure report.", "gov_transparency", "…and financial disclosure reports do");
  // audit_spending phrase no longer reaches across sentences of other text
  t("2. Post-election audits of results (a) Authorizing use of funds Funds may be used for election audits.", "audit_spending", "election audits of results do not tag audit_spending");
  y("2. Reports Each grantee shall report the results of an audit of the expenditures of the grant funds.", "audit_spending", "…but an audit of the expenditures of grant funds does");
}

// ── 10. per-topic loop, batch 3 ─────────────────────────────────────────────
section("per-topic loop, batch 3");
{
  const tags = (sec) => C.tagMeasure({ measureType: "bill", title: "Zzz Act", text: sec }).tags;
  const t = (sec, k, msg) => { const r = tags(sec); ok(!r.includes(k), `${msg} (got ${r})`); };
  const y = (sec, k, msg) => { const r = tags(sec); ok(r.includes(k), `${msg} (got ${r})`); };
  // audit_spending: a bare Inspector General mention
  t("4. Congressional oversight (a) In general As soon as practicable after the date of such pardon, the Inspector General shall begin an investigation of the pardon.", "audit_spending", "an Inspector General investigating a pardon does not tag audit_spending");
  t("7. Report Within 90 days after the date of enactment, the Inspector General shall submit to the Congress a written report on the number of firearm transfers denied.", "audit_spending", "an Inspector General report on firearm denials does not tag audit_spending");
  y("OFFICE OF INSPECTOR GENERAL For necessary expenses of the Office of Inspector General, $108,165,000, to remain available until expended.", "audit_spending", "…but funding an Office of Inspector General does");
  y("14. Inspector General audits (a) In general Not later than 1 year after enactment, the Inspector General shall conduct audits of the program.", "audit_spending", "…and Inspector General audits do");
  // lower_taxes
  t("2. Income verification The scholarship organization may verify household income using Federal and State income tax returns.", "lower_taxes", "income tax returns used to verify income do not tag lower_taxes");
  t("2. Study The study shall describe how programs are financed, including the payroll tax rate and benefit amounts.", "lower_taxes", "a payroll tax rate in a study list does not tag lower_taxes");
  y("2. Rates (a) In general The Secretary shall reduce the individual income tax rates for each bracket by 2 percentage points.", "lower_taxes", "…but cutting income tax rates does");
  // immigration_reform
  t("2. Wells (a) Grants may be used to identify and characterize undocumented orphaned wells on State land.", "immigration_reform", "undocumented orphaned wells do not tag immigration_reform");
  t("116. Termination of legal status of seat of Government of United States as municipal corporation The charter is repealed.", "immigration_reform", "the legal status of the seat of Government does not tag immigration_reform");
  y("2. Status (a) In general The Secretary shall grant legal status and a path to citizenship to Dreamers who meet the requirements.", "immigration_reform", "…but legal status and a path to citizenship do");
  // datacenter_power
  t("K Ratepayer protection (a) In general The Commission shall issue rules to protect ratepayers from rate increases.", "datacenter_power", "ratepayers with no data center do not tag datacenter_power");
  y("2. Energy efficiency targets for data centers (a) Each covered data center shall reduce its electricity use by 10 percent.", "datacenter_power", "…but data center electricity use does");
  // farm_programs
  t("2. Cargo Where containers include mixed merchandise described as general cargo, the Secretary may treat such containers as part of a designated commodity program.", "farm_programs", "a customs commodity program does not tag farm_programs");
  y("2. Report The report shall include the cost of support for agricultural land owned by covered foreign persons through farm programs and crop insurance.", "farm_programs", "…but farm programs and crop insurance do");
  // back_police
  t("2. Data (B) purchasing equipment to improve a process by which crash data are reported to State and local government agencies, including technology for use by law enforcement for near-real time, electronic reporting of crash data.", "back_police", "crash-data technology for use by law enforcement does not tag back_police");
  y("2. Requirements for Federal law enforcement officers regarding the use of body cameras (b) Requirement Federal law enforcement officers shall wear a body camera.", "back_police", "…but body cameras for law enforcement officers do (H.R. 5070 wording)");
}

// ── 11. per-topic loop, batch 4 ─────────────────────────────────────────────
section("per-topic loop, batch 4");
{
  const tags = (sec) => C.tagMeasure({ measureType: "bill", title: "Zzz Act", text: sec }).tags;
  const t = (sec, k, msg) => { const r = tags(sec); ok(!r.includes(k), `${msg} (got ${r})`); };
  const y = (sec, k, msg) => { const r = tags(sec); ok(r.includes(k), `${msg} (got ${r})`); };
  t("2. Eligibility Modification of eligibility requirements for public financing of Presidential primary campaigns is amended to read as follows.", "dev_district_finance", "'public financing' of campaigns does not tag dev_district_finance");
  y("2. Financing The city may create a tax increment financing district to pay for the stadium financing.", "dev_district_finance", "…but tax increment financing does");
  t("2. Jobs Job creation to support public education programs, including tutoring, mentoring, classroom assistance, and school library services.", "school_library_books", "'school library services' in a jobs list does not tag school_library_books");
  y("2. Books No school library books may be removed through a book ban without a review.", "school_library_books", "…but library books and book bans do");
  t("2. Findings There are deficits in the availability of care, and water systems with infrastructure deficits.", "gov_balance", "'deficits' in care or water does not tag gov_balance");
  t("2. Accounts The implementing partner shall present its assets and liabilities, surplus or deficit, with reasonable detail.", "gov_balance", "a surplus or deficit in an audit statement does not tag gov_balance");
  y("2. Savings Amounts saved shall be deposited in the General Fund of the Treasury for purposes of deficit reduction.", "gov_balance", "…but deficit reduction does");
  t("2. Research The Secretary shall study forms of intelligence sharing and a Persian Gulf veteran who served in Afghanistan, Israel, Egypt, and Turkey.", "israel_military_aid", "Israel in a list of countries does not tag israel_military_aid");
  t("2. Agreement Section 1 is amended by striking United States and Israel and inserting United States, Israel, and Egypt, as entered into in 1977.", "israel_military_aid", "a 1977 farm research agreement with Israel does not tag israel_military_aid");
  y("2. Assistance Nothing in this section prevents the United States from assisting Israel and other nations in taking defensive measures against Iran.", "israel_military_aid", "…but assisting Israel in defense does");
  y("2. Funds Funds are provided for the Iron Dome missile defense system.", "israel_military_aid", "…and the Iron Dome does");
  t("2. Provisions The notice shall list eligibility requirements, benefit amounts, notice requirements, nondiscrimination rights, and confidentiality.", "rights_balance", "'nondiscrimination rights' in a notice list does not tag rights_balance");
  t("2. Savings Nothing in this section affects a statute or ordinance requiring nondiscrimination in goods, services, and housing.", "rights_balance", "a statute requiring nondiscrimination named in a savings clause does not tag rights_balance");
  y("2. General provisions No individual in the United States may, on the basis of actual or perceived race, color, or religion, be excluded from the program.", "rights_balance", "…but a ban on exclusion on the basis of race does");
}

// ── 12. per-topic loop, batch 5 ─────────────────────────────────────────────
section("per-topic loop, batch 5");
{
  const tags = (sec) => C.tagMeasure({ measureType: "bill", title: "Zzz Act", text: sec }).tags;
  const t = (sec, k, msg) => { const r = tags(sec); ok(!r.includes(k), `${msg} (got ${r})`); };
  const y = (sec, k, msg) => { const r = tags(sec); ok(r.includes(k), `${msg} (got ${r})`); };
  t("2. Audit The Secretary shall hire an independent contractor to audit the program and report on costs.", "gig_worker_rights", "an independent contractor auditor does not tag gig_worker_rights");
  y("2. Classification A person who performs services through a gig platform shall not be subject to worker misclassification as an independent contractor.", "gig_worker_rights", "…but worker misclassification does");
  t("2. Grants Army National Guard units and other eligible entities may apply for a grant under this section.", "guard_authority", "a National Guard unit as a grantee does not tag guard_authority");
  y("2. Authority The President may federalize the National Guard of a State and deploy it within the United States.", "guard_authority", "…but federalizing the National Guard does");
  t("2. Use Employees may use accrued paid leave or sick days before the date of retirement under this section.", "paid_leave", "accrued leave in a retirement rule does not tag paid_leave");
  y("2. Benefits Each eligible worker shall receive paid family leave and paid sick leave for up to 12 weeks.", "paid_leave", "…but paid family and sick leave do");
  t("2. Notice The State attorney general shall be notified of any filing under this section within 30 days.", "state_standing", "a State attorney general notice does not tag state_standing");
  y("2. Enforcement Each State shall have standing to sue the United States to enforce this Act.", "state_standing", "…but State standing to sue does");
  t("2. Compliance The employer shall comply with laws on safety, overtime, and minimum wage reporting for each covered site.", "minimum_wage", "minimum wage named in a compliance list does not tag minimum_wage");
  y("2. Wages Each employee shall be paid a wage of not less than the minimum wage rate established under State law.", "minimum_wage", "…but a wage of not less than the minimum wage rate does");
  t("2. Definitions The term covered project means a project funded under the CHIPS Act of 2022 as amended by section 3 and in the semiconductor industry.", "chips_manufacturing", "a CHIPS Act citation and a bare industry mention do not tag chips_manufacturing");
  y("2. Fund The Secretary shall allocate amounts under the CHIPS for America fund to build semiconductor manufacturing capacity in the United States.", "chips_manufacturing", "…but CHIPS for America funds do");
  t("2. Plan Each organization such as a labor union, church, or school shall be notified of the hearing.", "union_rights", "a labor union in a list does not tag union_rights");
  t("2. Savings Nothing in this section overrides the terms of a collective bargaining agreement already in force.", "union_rights", "a collective bargaining agreement named in a savings clause does not tag union_rights");
  y("2. Rights Employees shall have the right to organize and a union election shall be held within 30 days.", "union_rights", "…but the right to organize does");
  t("2. Study The report shall list Israel, Egypt, Jordan, and Turkey among the countries reviewed for crop trials.", "israel_support", "Israel in a list of countries does not tag israel_support");
  y("2. Funds Funds are provided to support Israel and for the Iron Dome short-range rocket defense system.", "israel_support", "…but Iron Dome support does");
  t("2. Security The Director shall adopt radio crypto modernization measures and a digital asset management system for agency records.", "crypto_cbdc", "crypto modernization and records management do not tag crypto_cbdc");
  y("2. Reporting Each broker of digital assets shall file information reports, and cryptocurrencies shall be treated as property.", "crypto_cbdc", "…but reporting for brokers of digital assets does");
  t("2. Contracts Either party may end the contract after a 30 day cooling-off period following written notice.", "lobbying_revolving_door", "a contract cooling-off period does not tag lobbying_revolving_door");
  y("2. Ethics Requirements relating to slowing the revolving door apply to officials who lobby after leaving service.", "lobbying_revolving_door", "…but slowing the revolving door does");
}

// ── 13. per-topic loop, batch 6 ─────────────────────────────────────────────
section("per-topic loop, batch 6");
{
  const tags = (sec) => C.tagMeasure({ measureType: "bill", title: "Zzz Act", text: sec }).tags;
  const t = (sec, k, msg) => { const r = tags(sec); ok(!r.includes(k), `${msg} (got ${r})`); };
  const y = (sec, k, msg) => { const r = tags(sec); ok(r.includes(k), `${msg} (got ${r})`); };
  t("2. Assessment The assessment shall identify defense systems dependent on displays sourced from the People's Republic of China or Taiwan.", "taiwan_support", "Taiwan as a parts source does not tag taiwan_support");
  y("2. Munitions The President may transfer munitions as necessary to defend Taiwan and other partners and allies.", "taiwan_support", "…but defending Taiwan does");
  t("2. Courts Section 1 is amended by striking the certification of death penalty counsels and inserting the certification of counsel.", "death_penalty", "death penalty counsel certification does not tag death_penalty");
  t("2. Sentences Sentencing parameters under this section have an inapplicability to death penalty cases and other special rules.", "death_penalty", "'inapplicability to death penalty' does not tag death_penalty");
  y("2. Penalty A person who commits the offense shall be punishable by death or by life imprisonment, and the death penalty shall be available.", "death_penalty", "…but punishable by death does");
  t("2. Records Cannabis products classifiable under item 9801.00.10 of the Harmonized Tariff Schedule of the United States shall be admitted free of duty.", "tariffs_growth", "an HTS citation does not tag tariffs_growth");
  t("2. Duties The Inspector shall carry out such additional duties as may be assigned and may impose a duty of care on a provider.", "tariffs_growth", "'additional duties' and 'impose a duty of care' do not tag tariffs_growth");
  y("2. Duty increase for imports The President shall impose a tariff on imports of unmanned aircraft from the People's Republic of China.", "tariffs_growth", "…but a duty increase on imports does");
  t("2. Water A community has significant individual water infrastructure deficits, and a care system has deficits in the availability of staff.", "national_debt", "'deficits' in water and care does not tag national_debt");
  y("2. Savings Amounts saved shall be deposited in the General Fund of the Treasury for purposes of deficit reduction and to reduce the Federal debt.", "national_debt", "…but deficit reduction and the Federal debt do");
  t("2. Rules This section shall be carried out consistent with the First Amendment to the Constitution of the United States and the free exercise of religion.", "free_speech", "a bare First Amendment mention does not tag free_speech");
  y("2. Enforcement No agency may enforce this Act based on a viewpoint expressed through any speech protected by the First Amendment, and censorship is prohibited.", "free_speech", "…but protected speech and censorship do");
  t("2. Reports The report shall compare students in public schools and ensure the program serves all students equally.", "edu_balance", "public schools and all students in a report do not tag edu_balance");
  t("2. Definitions The term local educational agency includes charter schools that are local educational agencies.", "edu_balance", "charter schools in a definition do not tag edu_balance");
  y("2. Choice Parents may use an education savings account to choose a private or religious school, as part of school choice.", "edu_balance", "…but school choice and education savings accounts do");
  t("2. Compliance The grantee shall certify it is not engaging in any waste, fraud, or abuse of grant funds, and shall dispose of mine waste.", "gov_waste", "waste in grant boilerplate and mine waste do not tag gov_waste");
  y("2. Review The Comptroller shall identify duplicative programs and strengthen improper payments detection.", "gov_waste", "…but duplicative programs and improper payments do");
  t("2. Staffing Each hire shall pass background checks, and the exercise shall include a Red Flag training mission.", "gun_balance", "employee background checks and Red Flag exercises do not tag gun_balance");
  y("2. Transfers A licensed dealer shall conduct background checks for transfers of any firearm, including semiautomatic assault weapons.", "gun_balance", "…but firearm background checks do");
  t("2. Honors The Silver Star and Gold Star families, and a plan in the silver level of coverage, are covered; a rifle model is the Gold Rush.", "sound_money", "Silver Star, Gold Star and silver plans do not tag sound_money");
  y("2. Currency The Treasury shall return to the gold standard and mint gold coins as legal tender.", "sound_money", "…but the gold standard and gold coins do");
  t("2. Weeds The Secretary shall fund work to address weed issues on roadsides, and a HEMP-T cartridge shall be tested.", "cannabis_reform", "roadside weeds and HEMP-T cartridges do not tag cannabis_reform");
  t("2. Minors A provider may not facilitate the advertising of narcotic drugs, cannabis products, tobacco products, gambling, or alcohol to a user.", "cannabis_reform", "cannabis in an advertising list does not tag cannabis_reform");
  y("2. Legalization A State that has legalized marijuana shall regulate cannabis dispensaries and hemp production.", "cannabis_reform", "…but marijuana legalization and dispensaries do");
}

// ── 14. per-topic loop, batch 7 ─────────────────────────────────────────────
section("per-topic loop, batch 7");
{
  const tags = (sec) => C.tagMeasure({ measureType: "bill", title: "Zzz Act", text: sec }).tags;
  const t = (sec, k, msg) => { const r = tags(sec); ok(!r.includes(k), `${msg} (got ${r})`); };
  const y = (sec, k, msg) => { const r = tags(sec); ok(r.includes(k), `${msg} (got ${r})`); };
  t("2. Assessment The report shall assess sanctions, export controls, and tariffs available to deter a foreign government.", "tariffs_prices", "tariffs in a list of tools do not tag tariffs_prices");
  y("2. Duty increase for imports The President shall impose tariffs on imports of unmanned aircraft and may raise tariff rates by 25 percent.", "tariffs_prices", "…but tariffs on imports and tariff rates do");
  t("2. Outreach Programs may be placed in neighborhood institutions such as churches, housing projects, and community centers, and visit prisoners of conscience.", "religious_liberty", "churches in a list and prisoners of conscience do not tag religious_liberty");
  t("2. Polling places Polling places located in houses of worship or other facilities may be exempt from accessibility requirements.", "religious_liberty", "polling places in houses of worship do not tag religious_liberty");
  y("2. Claims The Religious Freedom Restoration Act of 1993 shall apply and the free exercise of religion shall be protected.", "religious_liberty", "…but the Religious Freedom Restoration Act does");
  t("2. Funds Not less than $2,000,000 shall address economic growth and capacity building activities, and the Economic Growth, Regulatory Relief, and Consumer Protection Act applies.", "econ_growth", "an aid line and an Act name do not tag econ_growth");
  y("2. Rule Each agency shall pursue pro-growth deregulation that helps job creators and will boost economic growth and jobs.", "econ_growth", "…but pro-growth deregulation does");
  t("2. Detail An employee may be detailed to the Commission without interruption or loss of civil service status or privileges, and Federal employees may serve.", "civil_service_control", "'civil service status' and Federal employees do not tag civil_service_control");
  t("2. Staff The Committee may, without regard to the civil service laws, appoint an executive director, consistent with merit system principles.", "civil_service_control", "civil service laws and merit system principles in staffing do not tag civil_service_control");
  y("2. Schedule F No Federal employee may be fired under Schedule F without cause, and probationary employees shall be reinstated.", "civil_service_control", "…but Schedule F and reinstating probationary employees do");
  t("2. Leases The new tenant shall receive notice, and each tenant command on the installation shall report; farm tenants may enroll in the program.", "housing_support", "tenants in military and farm leases do not tag housing_support");
  t("2. Order The pilot is pursuant to Congress' powers under section 8 of article I of the Constitution of the United States.", "housing_support", "'section 8' of the Constitution does not tag housing_support");
  y("2. Fund There is authorized to be appropriated to the Housing Trust Fund $85,000,000,000, and tenants may not face eviction without notice.", "housing_support", "…but the Housing Trust Fund and evictions do");
  t("2. Reports The Bureau of Alcohol, Tobacco, Firearms and Explosives shall report, and a person who is shot by a firearm shall be recorded.", "gun_rights", "the ATF name and a person shot by a firearm do not tag gun_rights");
  t("2. Identification A valid gun license or concealed carry permit may not be used to vote, and security reciprocity applies.", "gun_rights", "a concealed carry permit as an ID and security reciprocity do not tag gun_rights");
  y("2. Reciprocity A person with a concealed carry permit may carry under national reciprocity, and the right to keep and bear arms shall not be infringed.", "gun_rights", "…but the right to bear arms and national reciprocity do");
  y("2. Voting A State may not require a person to submit proof of citizenship in order to register to vote.", "proof_of_citizenship", "…proof of citizenship to register to vote tags proof_of_citizenship");
  t("2. Factors The court shall consider whether the State has used photographic voter identification requirements, documentary proof of citizenship requirements, and documentary proof of residence.", "proof_of_citizenship", "proof of citizenship in a list of past practices does not tag proof_of_citizenship");
  t("2. Program The grantee shall hire counselors and ensure that all patients are screened, including by an overdose risk score.", "opioid_crisis", "an overdose score alone does not tag opioid_crisis");
  y("2. Treatment The program shall expand naloxone distribution and treatment for opioid use disorder to prevent overdose deaths.", "opioid_crisis", "…but naloxone distribution and opioid use disorder do");
  t("2. Activities The Secretary shall describe the exercise with the armed forces of Iran, and work with Iranian students on exchange.", "iran_policy", "Iran named in an exchange or exercise does not tag iran_policy");
  y("2. Sanctions The President shall impose sanctions on Iran and counter the destabilizing activities of Iran and its proxies.", "iran_policy", "…but Iran sanctions and countering Iran do");
}

// ── 15. per-topic loop, batch 8 ─────────────────────────────────────────────
section("per-topic loop, batch 8");
{
  const tags = (sec) => C.tagMeasure({ measureType: "bill", title: "Zzz Act", text: sec }).tags;
  const t = (sec, k, msg) => { const r = tags(sec); ok(!r.includes(k), `${msg} (got ${r})`); };
  const y = (sec, k, msg) => { const r = tags(sec); ok(r.includes(k), `${msg} (got ${r})`); };
  t("2. Credit Section 5 of title 26, as in effect after the amendments made by the SECURE 2.0 Act of 2022, is amended by adding a new subsection, and staff may receive funds for retirement accounts.", "retirement_savings", "a SECURE 2.0 citation and a staff benefit do not tag retirement_savings");
  y("2. Saver's Match An eligible individual shall receive a match for contributions to a Roth IRA and other retirement savings.", "retirement_savings", "…but a Saver's Match for a Roth IRA does");
  t("2. Workforce The expansion of local talent pipeline programs for new workers, and a hashish oil schedule edit, shall apply.", "energy_production", "a talent pipeline and hashish oil do not tag energy_production");
  t("2. Sanctions The entities shall include those in the energy (including oil and gas) sector and shipping sector.", "energy_production", "oil and gas named in a sector list does not tag energy_production");
  y("2. Moratorium The Secretary shall extend the moratorium on oil and gas leasing and offshore drilling off the coast.", "energy_production", "…but an oil and gas leasing moratorium does");
  t("2. Property Repairs to a safety shelter, an animal shelter, and income tax shelters shall be reported.", "homeless", "shelters of other kinds do not tag homeless");
  t("2. Voting Ballots shall be available to individuals with limited English and homeless individuals as defined in the Act.", "homeless", "homeless individuals in a voting list do not tag homeless");
  y("2. Services The Secretary shall fund homelessness prevention and supportive housing for people experiencing homelessness.", "homeless", "…but homelessness prevention does");
  t("2. Housing The agency shall provide vouchers for federally assisted rental housing, and ESA-03-005 is a publication number.", "school_choice", "housing vouchers and a publication number do not tag school_choice");
  t("2. Awards The Robert Noyce Teacher Scholarship Program and a Health Professions Scholarship Program shall be funded.", "school_choice", "named scholarship programs for teachers and health workers do not tag school_choice");
  y("2. Choice Parents may use an education savings account or a school voucher for private school choice.", "school_choice", "…but education savings accounts and school vouchers do");
  t("2. Planning The review shall consider a nuclear energy site, a weapons site, and nuclear materials used in training.", "enviro_energy", "a nuclear site in an access list does not tag enviro_energy");
  y("2. Research The Secretary shall support advanced nuclear and small modular reactors and geothermal power.", "enviro_energy", "…but advanced nuclear and small modular reactors do");
  t("2. Access Staff may use the Defense Manpower Data Center and the Alternative Fuels Data Center websites.", "datacenter_growth", "named Data Center websites do not tag datacenter_growth");
  y("2. Siting The Secretary shall expedite siting and construction of data centers and the energy capacity needed for them.", "datacenter_growth", "…but siting and building data centers does");
  t("2. Exceptions The grantee may not be penalized if the failure was caused by a natural disaster, and a special procedure in event of disaster may apply to a ballot.", "disaster_resilience", "a natural disaster excuse does not tag disaster_resilience");
  t("2. Plans Each State shall coordinate with health officials and emergency management officials on the plan.", "disaster_resilience", "emergency management officials in a plan do not tag disaster_resilience");
  y("2. Resilience The Administrator shall fund wildfire prevention, flood control, and disaster preparedness programs.", "disaster_resilience", "…but wildfire prevention and disaster preparedness do");
  t("2. Voting A State which permits an individual to register to vote shall not be penalized, and permitting multiple plans is allowed.", "permitting_reform", "'permits' as a verb does not tag permitting_reform");
  y("2. Review An agency shall prepare the review required under the National Environmental Policy Act and shall streamline permitting for energy projects.", "permitting_reform", "…but NEPA and streamlining permitting do");
  t("2. Study The report shall cover carbon one bolt action rifles, Carbon Materials Science, and a renewable term of 4 years.", "climate_action", "carbon in a product name and a renewable term do not tag climate_action");
  y("2. Standards The Administrator shall set limits on greenhouse gas emissions and promote clean energy and solar power.", "climate_action", "…but greenhouse gas limits and clean energy do");
  t("2. Cooperation The Department shall coordinate with the National Park Service, the helium conservation program, and the Energy Resilience and Conservation Investment Program.", "lands_preserve", "agency and program names do not tag lands_preserve");
  y("2. Lands The Secretary shall protect national monuments and wilderness areas and may not sell public lands managed by the Bureau of Land Management.", "lands_preserve", "…but national monuments and wilderness areas do");
}

// ── 16. per-topic loop, batch 9 ─────────────────────────────────────────────
section("per-topic loop, batch 9");
{
  const tags = (sec) => C.tagMeasure({ measureType: "bill", title: "Zzz Act", text: sec }).tags;
  const t = (sec, k, msg) => { const r = tags(sec); ok(!r.includes(k), `${msg} (got ${r})`); };
  const y = (sec, k, msg) => { const r = tags(sec); ok(r.includes(k), `${msg} (got ${r})`); };
  t("2. Survey Members shall be surveyed on the use of Federal nutrition assistance programs, including the supplemental nutrition assistance program and school meals.", "snap_benefits", "a SNAP name in a list of programs does not tag snap_benefits");
  y("2. Work rules Elimination of work requirement under supplemental nutrition assistance program (a) In general Section 6 is amended by striking subsection (o).", "snap_benefits", "…but a SNAP program section does");
  t("2. Intelligence The Secretary may share information, including with United States partners and allies, and report on the findings.", "foreign_balance", "partners and allies in a sharing list do not tag foreign_balance");
  y("2. Policy The President shall strengthen collective defense and alliance commitments under the North Atlantic Treaty.", "foreign_balance", "…but NATO commitments do");
  t("2. Records The Secretary shall hold intellectual property rights and may convey the F-14 manuals.", "property_rights", "intellectual property rights do not tag property_rights");
  t("2. Draft The Secretary shall publish a draft of the rule and a draft plan for public comment.", "military_draft", "a draft of a rule does not tag military_draft");
  y("2. Registration The Military Selective Service Act is amended to require registration with the Selective Service System for all persons.", "military_draft", "…but Selective Service registration does");
  y("2. Takings A State shall pay just compensation when eminent domain is used to take private property.", "property_rights", "…but eminent domain and just compensation do");
  t("2. Appeals The model Remington 7615 Ranch Carbine and the hearing for the Agricultural Research Service are listed.", "rural_ag", "a rifle model and a research service name do not tag rural_ag");
  t("2. Outreach Efforts shall reach underserved communities, (G) rural communities, and (H) tribal communities.", "rural_ag", "rural communities in a lettered list does not tag rural_ag");
  y("2. Programs The Secretary of Agriculture shall support family farms, crop insurance, and rural development.", "rural_ag", "…but family farms and crop insurance do");
  t("2. Board Members shall be appointed who have experience operating small businesses and managing funds.", "econ_smallbiz", "an appointment qualification does not tag econ_smallbiz");
  y("2. Support The Administrator shall provide small business loans and fund small business development centers.", "econ_smallbiz", "…but small business loans do");
  t("2. Income A person qualifies when monthly income is at least equal to the Federal minimum wage under section 6, and shall report wages on a form.", "econ_workers", "a minimum wage income threshold and a wage line do not tag econ_workers");
  t("2. Records The agency may inspect the records of a labor union and the Bureau of Labor Statistics data.", "econ_workers", "a labor union record and a statistics bureau do not tag econ_workers");
  y("2. Pay Employers shall pay prevailing wage and overtime pay, and respect the right to organize and collective bargaining rights.", "econ_workers", "…but prevailing wage and bargaining rights do");
  t("2. Plan Agencies may discuss cybersecurity, robotics and quantum research in the areas listed.", "cybersecurity", "cybersecurity in a list of fields does not tag cybersecurity");
  y("2. Duties The Director shall assess cybersecurity threats and cyber attacks against critical infrastructure and apply zero trust.", "cybersecurity", "…but cybersecurity threats and cyber attacks do");
  t("2. Coverage Postal Service annuitants enrolled under VA coverage, and persons by veteran status, shall be listed.", "veterans", "VA coverage and veteran status in a list do not tag veterans");
  y("2. Benefits The Department of Veterans Affairs shall improve veterans' health care and disability benefits and the GI Bill.", "veterans", "…but Veterans Affairs benefits do");
  t("2. Visits Officials may travel to long-term care facilities and use long-term care insurance contracts in a list.", "long_term_care", "a facility or insurance mention does not tag long_term_care");
  y("2. Funds The Secretary shall fund home and community-based services and the long-term care ombudsman and direct care workers.", "long_term_care", "…but home and community-based services do");
}

// ── 17. per-topic loop, batch 10 ────────────────────────────────────────────
section("per-topic loop, batch 10");
{
  const tags = (sec) => C.tagMeasure({ measureType: "bill", title: "Zzz Act", text: sec }).tags;
  const t = (sec, k, msg) => { const r = tags(sec); ok(!r.includes(k), `${msg} (got ${r})`); };
  const y = (sec, k, msg) => { const r = tags(sec); ok(r.includes(k), `${msg} (got ${r})`); };
  t("2. Training The Secretary shall make grants to develop a hazardous materials response training curriculum for emergency responders.", "edu_parental", "a training curriculum for responders does not tag edu_parental");
  y("2. Rights Parents shall have the right to review the curriculum and instructional materials used by the school.", "edu_parental", "…but a parent's right to review the curriculum does");
  t("2. Task force The duties of the council include strategic competition with the People’s Republic of China and other adversaries, and active duty forces shall be counted.", "tariffs_china", "council duties and active duty beside China do not tag tariffs_china");
  y("2. Duties The President shall impose tariffs on goods from China and antidumping duties on Chinese steel.", "tariffs_china", "…but tariffs on goods from China do");
  t("2. Taxes The subtitle relating to alcohol, tobacco, and certain other excise taxes is redesignated, and the veteran's cigarette and e-cigarette smoking history is recorded.", "tobacco_nicotine", "an excise-tax list name and a smoking history do not tag tobacco_nicotine");
  y("2. Cigars The Secretary shall exempt premium cigars from tobacco regulation.", "tobacco_nicotine", "…but premium cigars do");
  t("2. Review The panel shall judge whether the sentence is otherwise appropriate and report on the appropriateness of the schedule.", "power_of_purse", "appropriate and appropriateness do not tag power_of_purse");
  y("2. Funds No officer may impound funds, consistent with the Impoundment Control Act of 1974 and the power of the purse.", "power_of_purse", "…but the Impoundment Control Act does");
  t("2. Report The report shall describe the support provided by a foreign state, including tax relief and direct payment.", "tax_middle_class", "tax relief in a foreign-support list does not tag tax_middle_class");
  y("2. Relief Tax cuts for middle-class families shall apply to the 2027 taxable year.", "tax_middle_class", "…but tax cuts for middle-class families do");
  t("2. Authority Congress finds that it has constitutional authority under article I, section 4 to set the terms.", "checks_balances", "a constitutional authority statement does not tag checks_balances");
  y("2. Rule A court shall weigh the preservation of the separation of powers and checks and balances.", "checks_balances", "…but separation of powers does");
  t("2. Report The report shall describe the relationship between the Government of China and the Government of Venezuela and Cuba.", "venezuela_policy", "Venezuela in a list of governments does not tag venezuela_policy");
  y("2. Sanctions The President shall impose sanctions on Venezuela and the Maduro regime.", "venezuela_policy", "…but sanctions on Venezuela do");
  t("2. Exception Funds are provided pursuant to a declaration in section 614 of the Foreign Assistance Act of 1961.", "usaid_foreign_aid", "a Foreign Assistance Act citation does not tag usaid_foreign_aid");
  y("2. Report The Administrator of the United States Agency for International Development shall report on foreign assistance programs.", "usaid_foreign_aid", "…but a USAID report does");
  t("2. Plan The commission shall review rules, including video monitoring technology, youth justice and school safety, and recruitment.", "school_safety", "school safety in a list of review topics does not tag school_safety");
  y("2. Grants The State shall fund school safety plans and school resource officers.", "school_safety", "…but school safety plans do");
  t("2. Safety The program includes a completion of a safety training program and de-escalation training for charging staff.", "justice_balance", "de-escalation training in a charger program does not tag justice_balance");
  y("2. Standards Agencies shall require training in de-escalation tactics and use of deadly force policies.", "justice_balance", "…but de-escalation tactics do");
  y("2. Care The Secretary shall cover in vitro fertilization and fertility treatment.", "ivf_access", "in vitro fertilization still tags ivf_access");
}

// ── 18. per-topic loop, batch 11 ────────────────────────────────────────────
section("per-topic loop, batch 11");
{
  const tags = (sec) => C.tagMeasure({ measureType: "bill", title: "Zzz Act", text: sec }).tags;
  const t = (sec, k, msg) => { const r = tags(sec); ok(!r.includes(k), `${msg} (got ${r})`); };
  const y = (sec, k, msg) => { const r = tags(sec); ok(r.includes(k), `${msg} (got ${r})`); };
  t("2. Pardons The issuance of a grant of executive clemency, in the form of a pardon, commutation of sentence, reprieve, or remission, shall be reported.", "transit", "commutation of sentence does not tag transit");
  y("2. Funding The Secretary shall fund public transit systems, mass transit riders, and passenger rail service.", "transit", "…but public transit systems do");
  t("2. Drug zones Funds shall be prioritized for countries within the transit zones of illicit drug shipments, and for ice roads and rail cars.", "transit", "transit zones of drug shipments and ice roads do not tag transit");
  t("2. Plan Individuals in the custody of the Bureau of Prisons shall receive release dates, and the program shall end after the preceding two sentences apply.", "justice_reform", "the Bureau of Prisons name and preceding sentences do not tag justice_reform");
  y("2. Immunity It shall not be a defense or immunity that the officer had qualified immunity under section 1979, and sentencing reform applies.", "justice_reform", "…but qualified immunity does");
  t("2. Certification The applicant certifies that no family members were incarcerated, and the Secretary shall end the program and reduce release time for the political prisoners of the regime.", "justice_reform", "incarcerated family members and political prisoners do not tag justice_reform");
  t("2. Grants Grants may serve children, including health care services, behavioral and mental health, and the Substance Abuse and Mental Health Services Administration shall consult.", "health_mental", "a bare mental health mention and the SAMHSA name do not tag health_mental");
  y("2. Care The Secretary shall fund mental health services, suicide prevention, and substance use disorder treatment.", "health_mental", "…but mental health services do");
  t("2. Travel Costs associated with travel, child care, or time off work, and (iii) child care, transportation, and emergency financial aid, may be paid.", "child_care", "child care in a list of costs does not tag child_care");
  y("2. Care The Secretary shall expand child care assistance and affordable child care programs for military families.", "child_care", "…but expanding child care assistance does");
  t("2. Roads Funds may be used for ice roads and ice modeling, and a border of a State may be crossed by the National Guard.", "border_security", "ice roads, ice modeling and a State border do not tag border_security");
  y("2. Enforcement The Secretary shall increase border security staffing, Customs and Border Protection agents and E-Verify use.", "border_security", "…but border security staffing does");
  t("2. Memorial The Secretary may establish a commemorative work on Federal land owned by the United States in the District of Columbia.", "lands_local", "a memorial on Federal land does not tag lands_local");
  y("2. Transfer The Secretary may not carry out the transferring of title to Federal land to a non-Federal entity, and Federal land management shall be local.", "lands_local", "…but transferring title to Federal land does");
  t("2. Study The agency shall report on Federal employees, the Federal workforce development plan and the employees of the Senate.", "federal_workforce_cuts", "bare Federal employees and workforce development do not tag federal_workforce_cuts");
  y("2. Reinstatement The agency shall order the reinstatement of probationary career Federal employees and report any reduction in force and hiring freeze.", "federal_workforce_cuts", "…but probationary employee reinstatement does");
  t("2. List The agency includes the United States Postal Service and the Postal Regulatory Commission, and may use a postal service in limited areas.", "postal_service", "a Postal Service named in a list does not tag postal_service");
  y("2. Funding There is appropriated to the United States Postal Service for fiscal year 2027 amounts for clean delivery fleets and post offices.", "postal_service", "…but appropriating to the Postal Service does");
  t("2. Connectivity Priorities include roads, bridges, and a broadband study for students and access to broadband for spouses.", "broadband", "a bare broadband mention in a list does not tag broadband");
  y("2. Rule Congress disapproves the rule relating to Addressing the Homework Gap Through the E–Rate Program, and funds broadband deployment to unserved areas.", "broadband", "…but the E-Rate Program and broadband deployment do");
  t("2. Pay The Act of 1996 is amended, and the Illegal Immigration Reform and Immigrant Responsibility Act applies; overtime pay authority applies to naval employees.", "immig_balance", "the 1996 immigration act name does not tag immig_balance");
  y("2. Visas The Secretary shall expand work visas and comprehensive immigration reform and guest worker programs.", "immig_balance", "…but work visas and immigration reform do");
  t("2. Pay The employee shall be coded and paid overtime as if the exemption status is the same as at the permanent duty station.", "econ_balance", "overtime pay coding does not tag econ_balance");
  y("2. Office Each agency shall have an Office of Minority and Women Inclusion and diversity, equity, and inclusion training.", "end_dei", "…but an Office of Minority and Women Inclusion tags end_dei");
}

// ── 19. per-topic loop, batch 12 ────────────────────────────────────────────
section("per-topic loop, batch 12");
{
  const tags = (sec) => C.tagMeasure({ measureType: "bill", title: "Zzz Act", text: sec }).tags;
  const t = (sec, k, msg) => { const r = tags(sec); ok(!r.includes(k), `${msg} (got ${r})`); };
  const y = (sec, k, msg) => { const r = tags(sec); ok(r.includes(k), `${msg} (got ${r})`); };
  t("2. Threats The report shall cover the Russian Federation, the Islamic Republic of Iran, the People’s Republic of China, and the Democratic People’s Republic of Korea, and the Armed Forces.", "iran_hostilities", "an adversary list does not tag iran_hostilities");
  y("2. Report The Secretary shall submit a report on the cost of United States military operations in Iran.", "iran_hostilities", "…but military operations in Iran do");
  t("2. Records The records shall describe all civil or criminal liabilities, prosecutions, judgments, sentences, orders, and decrees, and the crime of the day.", "tough_on_crime", "a savings-clause list and a bare crime word do not tag tough_on_crime");
  y("2. Penalties The Attorney General shall target repeat violent crime, and mandatory minimum sentences apply to gang members.", "tough_on_crime", "…but violent crime and mandatory minimums do");
  t("2. Review Any final action of the Secretary shall be subject to judicial review in the Federal courts under chapter 7.", "judicial_check", "a routine judicial review line does not tag judicial_check");
  y("2. Courts No court shall have jurisdiction to review a determination by the President, and universal injunctions are barred.", "judicial_check", "…but court-stripping and injunction limits do");
  t("2. Study The study covers cybersecurity, technology companies, and Semiconductors, and the technology industry in general.", "tech_innovation", "technology industry and semiconductor lines do not tag tech_innovation");
  y("2. Labels A person that owns AI-generated content shall label it, and frontier AI models must be tested.", "tech_innovation", "…but AI-generated content and frontier AI do");
  t("2. Equipment The list includes Mk48 machine guns and handguns, and a valid gun license or concealed carry permit is accepted.", "gun_safety", "machine guns and a gun license as ID do not tag gun_safety");
  y("2. Storage The Secretary shall run a pilot program on safe storage of personally owned firearms and require background checks for all firearm sales.", "gun_safety", "…but safe storage of firearms does");
  t("2. Board Voting rights of participants and the Board are set out; the John Lewis class oiler is funded; election officials report on free and fair elections abroad.", "voting_access", "board voting rights and a ship class do not tag voting_access");
  y("2. Access Each State shall protect the right to vote, expand early voting, and enforce the Voting Rights Act.", "voting_access", "…but the right to vote does");
  t("2. Plan The program may cover prescription drug benefits, a pharmacy, a pharmacist, and most-favored-nation treatment in trade.", "health_drug_prices", "pharmacy words and trade MFN treatment do not tag health_drug_prices");
  y("2. Prices The Secretary shall lower prescription drug prices through drug price negotiation and pharmacy benefit manager reform.", "health_drug_prices", "…but prescription drug prices do");
  t("2. Parts The subparagraph covers drilling, boring, milling machines and a Krieghoff Drilling rifle, and mining by hand.", "lands_energy", "drilling machines and rifle names do not tag lands_energy");
  y("2. Leasing The Secretary shall hold oil and gas leasing on Federal land and review mining claims.", "lands_energy", "…but oil and gas leasing does");
  t("2. Findings The study covers the People’s Republic of China and export controls on sensitive technology.", "china_policy", "a bare PRC mention and export controls do not tag china_policy");
  y("2. Trade The President shall withdraw normal trade relations treatment from China and counter the Chinese Communist Party.", "china_policy", "…but withdrawing trade relations and countering the CCP do");
  t("2. Appraisal The land shall follow Uniform Appraisal Standards for Federal Land Acquisitions, and parks and reserves in Venezuela are listed as national parks and reserves in Venezuela.", "lands_keep_public", "an appraisal standard and Venezuelan parks do not tag lands_keep_public");
  y("2. Withdrawal The Secretary shall order the withdrawal and reservation of public land and protect national monuments.", "lands_keep_public", "…but withdrawal of public land does");
  t("2. Grants The grant is scaled to population density, stand density and manufacturing density of the region.", "housing_build", "density words do not tag housing_build");
  y("2. Homes The State shall pursue zoning reform and increase the housing supply with accessory dwelling units.", "housing_build", "…but zoning reform and housing supply do");
  y("2. Credit The Secretary shall extend the premium tax credit and enhanced premium tax credits.", "aca_subsidies", "premium tax credits still tag aca_subsidies");
}

// ── 20. per-topic loop, batch 13 ────────────────────────────────────────────
section("per-topic loop, batch 13");
{
  const tags = (sec) => C.tagMeasure({ measureType: "bill", title: "Zzz Act", text: sec }).tags;
  const t = (sec, k, msg) => { const r = tags(sec); ok(!r.includes(k), `${msg} (got ${r})`); };
  const y = (sec, k, msg) => { const r = tags(sec); ok(r.includes(k), `${msg} (got ${r})`); };
  t("2. Fund Fines shall be deposited as provided by the Victims of Violent Crime Compensation Act of 1996, relating to the fund.", "tough_on_crime", "a victims fund act name does not tag tough_on_crime");
  y("2. Penalties The Attorney General shall target repeat violent crime, and mandatory minimum sentences apply to gang members.", "tough_on_crime", "…but violent crime still does");
  t("2. Study The Corporation shall study partnerships between banks and financial technology companies and their effect on innovation.", "tech_innovation", "fintech partnerships do not tag tech_innovation");
  t("2. Items The list covers the following: (11) Shotguns and bolt action rifles. (12) Handguns. (13) Recoil-less rifles. (16) A shoulder-launched multi-purpose assault weapon rocket under export control.", "gun_safety", "a weapons export list does not tag gun_safety");
  y("2. Ban It shall be unlawful to sell an assault weapon, and each sale requires a background check.", "gun_safety", "…but an assault weapons ban does");
  t("2. Bridge The road runs across a river, and the region faces drought, wildfire, and flood.", "water", "a river crossing and a hazard list do not tag water");
  t("2. Projects Funds go to Naval Air Station Pax River Aircraft Development and Maintenance Facilities.", "water", "a base name does not tag water");
  y("2. Pearl River maintenance The Administrator shall plan river maintenance and drought resilience projects.", "water", "…but river maintenance and drought resilience do");
  t("2. Report The report shall cover service members, veterans, and military families, and use the basic allowance for housing as a cost benchmark.", "military_pay_families", "military families in a list do not tag military_pay_families");
  y("2. Support The Secretary shall expand support for military families and raise basic allowance for housing rates.", "military_pay_families", "…but support for military families does");
  t("2. Funds No funds may be used in Afghanistan, Libya, Syria, or Yemen except as notified.", "yemen_policy", "Yemen in a country list does not tag yemen_policy");
  y("2. Policy It is the policy of the United States to help bring an end to the conflict in Yemen.", "yemen_policy", "…but the conflict in Yemen does");
  t("2. Loans The Secretary shall review appraisals of collateral, performance appraisals, and Homestead Air Reserve Base, and no funds may pay real property taxes in any foreign nation.", "property_tax", "appraisals, a base name and foreign property taxes do not tag property_tax");
  t("2. Loans The Secretary shall review appraisals of collateral, performance appraisals, and Homestead Air Reserve Base, and no funds may pay real property taxes in any foreign nation.", "prop_tax", "…or prop_tax");
  y("2. Relief Each State shall expand the homestead exemption and cap property taxes for seniors.", "property_tax", "…but a homestead exemption does");
  y("2. Relief Each State shall expand the homestead exemption and cap property taxes for seniors.", "prop_tax", "…and tags prop_tax");
  t("2. Savings Nothing in this section limits any Federal or State law relating to antitrust.", "econ_corp_account", "an antitrust savings clause does not tag econ_corp_account");
  y("2. Prohibition A payment card network may not require a retailer to use a separate merchant category code.", "econ_corp_account", "…but payment card network limits do");
  t("2. Outreach The Secretary shall reduce the risk of overdose among veterans and track cannabis overdoses.", "immig_fentanyl", "bare overdose words do not tag immig_fentanyl");
  y("2. Data The Secretary shall track fentanyl overdoses in border counties.", "immig_fentanyl", "…but fentanyl overdoses do");
  t("2. Sales A retailer shall not sell cannabis products to individuals under 21, including requirements for age verification.", "kids_online_safety", "cannabis age checks do not tag kids_online_safety");
  y("2. Platforms A covered platform shall use age verification processes and offer parental controls.", "kids_online_safety", "…but platform age verification does");
  t("2. Closures The report lists base medical centers closing labor and delivery services.", "health_rural", "base labor and delivery closures do not tag health_rural");
  t("2. Space Force The plan covers civilian employees and the stewardship of the Space Force and a nonproliferation stewardship program.", "enviro_balance", "a non-environment stewardship line does not tag enviro_balance");
  y("2. Program The Secretary shall carry out the conservation stewardship program on working lands.", "enviro_balance", "…but the conservation stewardship program does");
  t("2. Polling Each State shall place polling places on Tribal lands and fund roads on tribal lands.", "tribal_consultation", "Tribal lands in a list do not tag tribal_consultation");
  y("2. Rules The Secretary shall issue rules in consultation with Indian Tribes and protect sacred sites.", "tribal_consultation", "…but consultation with Indian Tribes does");
  t("2. Feedstock The program may use tailings from mining operations as a feedstock.", "mine_cleanup", "tailings as feedstock do not tag mine_cleanup");
  y("2. Cleanup The Secretary shall fund tailings remediation at abandoned mine sites.", "mine_cleanup", "…but tailings remediation does");
  y("2. Repeal Executive Order 14248 (90 Fed. Reg. 14005) shall have no force or effect.", "election_security", "repealing the elections order tags election_security");
}

// ── 21. per-topic loop, batch 14 ────────────────────────────────────────────
section("per-topic loop, batch 14");
{
  const tags = (sec) => C.tagMeasure({ measureType: "bill", title: "Zzz Act", text: sec }).tags;
  const t = (sec, k, msg) => { const r = tags(sec); ok(!r.includes(k), `${msg} (got ${r})`); };
  const y = (sec, k, msg) => { const r = tags(sec); ok(r.includes(k), `${msg} (got ${r})`); };
  t("2. Seats Each limousine seat shall have an occupant restraint system, and officers shall be trained in arrests, searches, and restraint, and in diplomacy with the public.", "restraint", "seat belts, police restraint and a diplomacy list do not tag restraint");
  y("2. Removal Pursuant to section 5(c) of the War Powers Resolution, the President shall remove United States Armed Forces from hostilities against Iran.", "restraint", "…but removing forces from hostilities does");
  t("2. Military force Nothing in this Act may be construed to authorize the use of military force under the War Powers Resolution.", "war_powers", "a War Powers savings clause does not tag war_powers");
  y("2. Removal Pursuant to section 5(c) of the War Powers Resolution, the President shall remove United States Armed Forces from hostilities against Iran.", "war_powers", "…but a War Powers removal does");
  t("2. Study The study shall cover threats to food security, food safety, biosecurity, and digital biosecurity standards.", "pandemic_preparedness", "biosecurity in a list does not tag pandemic_preparedness");
  y("2. Extension The special authorization for biosecurity planning and response is extended through 2031.", "pandemic_preparedness", "…but biosecurity planning and response does");
  t("2. Awards The Director shall make awards through a competitive, merit-based process, and merit-based personnel are not supplanted.", "immig_legal", "merit-based awards do not tag immig_legal");
  y("2. Visas The Secretary shall recapture unused employment-based immigrant visas.", "immig_legal", "…but employment-based visas do");
  t("2. Funds Each institution shall ensure the responsible stewardship of funds, and the Commissioner shall flag numbers with unusual multiple use.", "lands_balance", "stewardship of funds and SSN multiple use do not tag lands_balance");
  y("2. Program The Secretary shall carry out the conservation stewardship program on grazing lands.", "lands_balance", "…but conservation stewardship does");
  t("2. Reports The report covers cases where the accused receives a pardon or another form of Executive clemency.", "pardon_power", "a court-martial clemency line does not tag pardon_power");
  y("2. Statement On the date on which any grant of executive clemency is made, the President shall publish the reasons.", "pardon_power", "…but a statement of reasons for clemency does");
  t("2. Training Research security training shall cover international collaboration, international travel, and foreign interference.", "foreign_election_interference", "research security training does not tag foreign_election_interference");
  y("2. Report The Director shall report on foreign interference in United States elections.", "foreign_election_interference", "…but foreign interference in elections does");
  t("2. Claims The report of the Johnny Isakson and David P. Roe, M.D. Veterans Health Care Act shall cover care and services.", "pro_choice", "a law named for David P. Roe does not tag pro_choice");
  y("2. Plan The Secretary shall develop a diagnostic testing preparedness plan for the rapid development of tests.", "pandemic_preparedness", "a diagnostic testing preparedness plan tags pandemic_preparedness");
  y("2. Discharge Student loan borrowers may discharge student loan debt in bankruptcy.", "student_debt_college_access", "discharging student loan debt tags student_debt_college_access");
  y("2. Protection No employer may retaliate against an individual for reporting an AI security vulnerability or AI violation.", "ai_regulation", "AI whistleblower protections tag ai_regulation");
  y("2. Compliance No official may refuse to comply with a detainer issued for an individual.", "deportations", "complying with detainers tags deportations");
  t("2. Arctic The Secretary shall strengthen sea ice analysis and ice-modeling capabilities.", "deportations", "sea ice and ice-modeling do not tag deportations");
}

// ── 22. per-topic loop, batch 15 (small keys) ───────────────────────────────
section("per-topic loop, batch 15");
{
  const tags = (sec) => C.tagMeasure({ measureType: "bill", title: "Zzz Act", text: sec }).tags;
  const t = (sec, k, msg) => { const r = tags(sec); ok(!r.includes(k), `${msg} (got ${r})`); };
  const y = (sec, k, msg) => { const r = tags(sec); ok(r.includes(k), `${msg} (got ${r})`); };
  t("2. Telework Each agency shall set when employees may temporarily perform work requirements and duties from an alternative site.", "safety_net_work_requirements", "a telework duties line does not tag safety_net_work_requirements");
  y("2. Repeal The work requirement under the supplemental nutrition assistance program is eliminated.", "safety_net_work_requirements", "…but ending the SNAP work requirement does");
  t("2. Cloud The system shall ensure data sovereignty and key sovereignty, and help Ukraine defend its sovereignty.", "america_first", "data sovereignty and a foreign country's sovereignty do not tag america_first");
  y("2. Policy No treaty shall be ratified that would surrender United States sovereignty.", "america_first", "…but United States sovereignty does");
  t("2. Grants Compliance with the Foreign Aid Transparency and Accountability Act of 2016 is required, in consultation with USAID.", "america_first_fp", "an aid transparency law name and a USAID mention do not tag america_first_fp");
  t("2. Study The study shall analyze threats to food security, food safety, biosecurity, or environmental protection from foreign land purchases.", "food_drug_safety", "a food safety list does not tag food_drug_safety");
  t("2. Duty station The official duty station of the Chief Justice of the United States, the Justices of the Supreme Court is the District, under the District of Columbia Court Reform and Criminal Procedure Act.", "scotus_reform", "a duty-station line and a D.C. court law name do not tag scotus_reform");
  t("2. Security The program shall secure artificial intelligence models and inference pipelines and training pipelines.", "water_storage", "AI and training pipelines do not tag water_storage");
}

// ── 23. batch 15 misses pass ────────────────────────────────────────────────
section("batch 15 misses pass");
{
  const tags = (sec) => C.tagMeasure({ measureType: "bill", title: "Zzz Act", text: sec }).tags;
  const t = (sec, k, msg) => { const r = tags(sec); ok(!r.includes(k), `${msg} (got ${r})`); };
  const y = (sec, k, msg) => { const r = tags(sec); ok(r.includes(k), `${msg} (got ${r})`); };
  y("1. Authorization The President is authorized to use the Armed Forces of the United States as necessary and appropriate against the covered cartels.", "cartel_strikes", "force against cartels tags cartel_strikes");
  t("1. Report The Secretary shall report on drug cartels and their finances.", "cartel_strikes", "…but a cartel report does not");
  y("101. Retrocession of District of Columbia to Maryland Upon the proclamation, the territory is ceded to Maryland.", "dc_statehood", "retrocession tags dc_statehood");
  y("101. Association health plans A group or association of employers may maintain a group health plan.", "healthcare_market", "association health plans tag healthcare_market");
  y("2. Cap Costs above the annual out-of-pocket threshold are paid by the plan.", "healthcare_costs", "the Part D out-of-pocket cap tags healthcare_costs");
  y("2. Removal The President may remove the Chairman of the Board if the Federal funds rate stays high.", "fed_independence", "removing the Fed Chairman tags fed_independence");
  y("2. Registration The State shall require documentary proof of United States citizenship to register to vote.", "voter_id", "documentary proof of citizenship tags voter_id");
  y("2. Registration The State shall require documentary proof of United States citizenship to register to vote.", "election_integrity", "…and election_integrity");
  y("3201. Emergency rental assistance There is appropriated $21,550,000,000 for emergency rental assistance.", "cost_living", "emergency rental assistance tags cost_living");
  t("2. Tables The rental of office space and the grid map are updated.", "cost_living", "…but rental of office space does not");
  y("2. Planning Each region shall plan transmission facilities that enhance grid reliability, affordability, and resilience.", "cost_living", "grid affordability tags cost_living");
}

// ── 24. batch-1 borderline picks approved by Colt ───────────────────────────
section("batch-1 borderline picks");
{
  const tags = (sec) => C.tagMeasure({ measureType: "bill", title: "Zzz Act", text: sec }).tags;
  const t = (sec, k, msg) => { const r = tags(sec); ok(!r.includes(k), `${msg} (got ${r})`); };
  const y = (sec, k, msg) => { const r = tags(sec); ok(r.includes(k), `${msg} (got ${r})`); };
  t("3. Relationship to Social Security Except as otherwise provided in this Act, the funds payable under the Fund to participants and former participants are in addition to the benefits payable under .", "social_security", "Retirement Savings: accounts in addition to Social Security do not tag social_security");
  t("2. Cause for removal (C) Congressional Oversight Not later than 30 days after the President issues a statement described in subparagraph (B), the of the House of Representatives and the , and Urban Affairs of the Senate shall hold hearings analyzing the justification for removal of the Chair.", "congress_oversight", "TOO LATE: a hearing on a Fed Chair removal does not tag congress_oversight");
  y("2. Partnerships The partnership shall help students with assistance in obtaining affordable housing and nutrition assistance programs.", "housing", "Debt-Free College: assistance in obtaining affordable housing still tags housing");
  ok(C.tagMeasure({ measureType: "bill", title: "Deter PRC Aggression Against Taiwan Act", officialTitle: "A bill to develop economic tools to deter aggression by the People's Republic of China against Taiwan.", text: "4. PRC Sanctions Task Force (a) Establishment Not later than 180 days after the date of the enactment of this Act, the shall establish an interagency task force to identify military and non-military entities that could be subject to sanctions or other economic actions imposed by the United States immediately following any action taken by the PRC that demonstrates an attempt to achieve, or has the significant effect of achieving, the physical or political control of Taiwan." }).tags.includes("strong_defense"), "Taiwan bill still tags strong_defense");
  y("3. Extension of credit for portion of employer social security taxes paid with respect to employee tips to beauty service establishments (a) Extension of tip credit to beauty service business (1) In general of the Internal Revenue Code of 1986 is amended to read as follows:", "social_security", "No Tax on Tips still tags social_security");
}

console.log(failures.length ? `✗ ${failures.length} failed, ${passed} passed` : `✓ tagger add-only: ${passed} checks passed`);
for (const f of failures) console.log(`  ✗ ${f}`);
process.exit(failures.length ? 1 : 0);
