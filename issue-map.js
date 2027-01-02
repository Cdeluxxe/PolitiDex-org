/**
 * PolitiDex Issue Vocabulary — ISSUE_MAP, CORE_NATIONAL_ISSUES, categories.
 *
 * WHAT THIS IS AND WHY IT EXISTS SEPARATELY FROM alignment-tool.js
 * ────────────────────────────────────────────────────────────────────────────
 * This file is a VERBATIM copy of the vocabulary region at the top of
 * alignment-tool.js — lines 110 through 1429 of that file, byte for byte, with
 * nothing added inside and nothing taken out. It is the issue register plus the
 * core-issue parent table plus the three category tables, and it publishes
 * exactly the same globals that region publishes there:
 *
 *   window.ISSUE_MAP, window.CORE_NATIONAL_ISSUES, window.coreIssueForKey,
 *   window._pdxIssueCatOf, window._pdxIssueCategor{y,ies},
 *   window._pdxCategoryOf, window._pdxCategoryFromCat,
 *   window._pdxCategoryLabelOf, window._pdxEvidenceCategor{y,ies}
 *
 * It exists because of the document split. person.html (the /p/<pid> shell) is
 * NOT allowed to ship alignment-tool.js: that file is 351 KB of scoring engine,
 * picker accordion and team-alignment rendering, and every one of those surfaces
 * is a homepage/Door surface that a person file never mounts. But the person
 * file DOES need the vocabulary — the profile brief, the topic branches, the
 * issue scope control and the record card all read a bare `ISSUE_MAP` or ask
 * `coreIssueForKey`, and they read it UNGUARDED. Dropping the engine without
 * keeping the register is what turns a person file into a page with no issue
 * labels on it.
 *
 * THE COPY IS DELIBERATE AND alignment-tool.js IS NOT CHANGED. The obvious move
 * was to delete the region from alignment-tool.js and have index.html load this
 * file instead. It was rejected: 109 test files in scripts/ read ISSUE_MAP out of
 * alignment-tool.js's own text, and index.html's script order is pinned by
 * several more. A refactor of the monolith is not what the first split is for.
 * So the region has exactly two homes, and scripts/test-person-shell.mjs pins
 * them byte-identical — if the register is edited in alignment-tool.js and not
 * mirrored here, that test fails and names the drift.
 *
 * The region was already inside an IIFE in alignment-tool.js and its internals
 * (`var ISSUE_MAP`, `var ALIGN_CATEGORIES`, `var EVIDENCE_CATEGORIES`, …) are
 * scope-local there. The wrapper below reproduces that scope exactly, so the
 * only things this file adds to the page are the window.* assignments the region
 * itself makes.
 */
(function () {
    var ISSUE_MAP = {
      // ── Public Lands & Energy ──
      lands_preserve:     { label: '🏔 Protect Public Lands', chip: 'Protect public lands & wild places for future generations', cat: 'land', lean: 'D', stanceKeys: [], keywords: ['public land','public lands','land protection','land ownership','conservation','wilderness','national park','national monument','climate','air quality','recreation','great salt lake','blm','forest','environment'] },
      lands_balance:      { label: '⚖️ Balanced Land Use', chip: 'Allow grazing, recreation and limited energy on public land while protecting core wild areas', cat: 'land', stanceKeys: ['dataCenters'], keywords: ['public land','conservation','multiple use','responsible development','recreation','stewardship','grazing','forest','water','land management','balance'] },
      lands_local:        { label: '🤠 Local Land Control', chip: 'Transfer more federal land decisions to states and county governments', cat: 'land', stanceKeys: [], keywords: ['state land','land rights','local control','federal land','transfer','county','public land','grazing','states rights'] },
      // TRIBAL CONSULTATION KEY PASS (Nov 2026; key only — no position is seeded, no bill is mapped).
      // SCOPE (tribal_consultation): government-to-government consultation between
      // federal agencies and Tribal nations, Tribal sovereignty and self-governance,
      // and protection of Tribal land, resources and cultural sites — Tribal
      // historic-preservation programs, rights-of-way across Tribal land, and how
      // property of traditional religious or cultural importance is defined. Beside
      // Protect Public Lands and Local Land Control, replacing neither: those are about
      // the federal estate and state or county control, this is about Tribal nations
      // and Tribal land. POLARITY: 'support' = strengthen consultation and protect
      // Tribal sovereignty, land and cultural sites; 'oppose' = narrow or bypass them.
      // No `lean`.
      tribal_consultation: { label: '🪶 Tribal Consultation & Rights', chip: 'Government-to-government consultation, tribal sovereignty, and protection of tribal land, resources, and cultural sites', cat: 'land', stanceKeys: [], keywords: ['tribal consultation','government-to-government consultation','tribal sovereignty','tribal land','tribal historic preservation','sacred sites'] },
      // Key batch 11 (Dec 2026); keys only, no position seeded. Added under the owner's Dec 8, 2026 rule.
      // SCOPE (tribal_water_rights): water rights settlements between the United States and Tribal nations: approving them, funding them and carrying out their water projects. Other water supply and storage stays on water and water_storage; consultation in general stays on tribal_consultation.
      // POLARITY: 'support' = approve, fund or carry out Tribal water rights settlements. 'oppose' = cut, delay or undo them. Child of tribal_consultation: protecting Tribal resources points the same way. No `lean`.
      tribal_water_rights: { label: '🪶 Tribal Water Rights Settlements', chip: 'Approve, fund and carry out water rights settlements with Tribal nations', cat: 'land', parent: 'tribal_consultation', stanceKeys: [], keywords: ['indian water rights','tribal water rights','water rights settlement','water settlement','settlement completion fund','tribe water','crow tribe'] },
      lands_keep_public:  { label: '🏞 Keep Public Lands Public', chip: 'Keep public lands in public hands — oppose selling or transferring federal land to states or developers', cat: 'land', stanceKeys: [], keywords: ['public land','public lands','keep public lands','land sale','sell public land','land transfer','dispose of land','public access','hunting','fishing','recreation','blm','national forest','federal land'] },
      lands_energy:       { label: '⛏ Energy & Resource Development', chip: 'Expand domestic energy, mining & resource development', cat: 'land', lean: 'R', stanceKeys: ['dataCenters'], keywords: ['energy','oil','gas','drilling','mining','public land','state land','land rights','development','data center','grid','nuclear','fossil','extraction','growth','infrastructure'] },
      // Key sweep batch 2 (Dec 2026); keys only, no position seeded. Added with the owner's OK.
      // SCOPE (offshore_drilling): oil and gas leasing, exploration and drilling on the outer Continental Shelf (the federal ocean waters) — bans, moratoriums and lease sales. Onshore drilling and general energy policy stay on lands_energy and energy_production.
      // POLARITY: 'support' = allow, hold or widen offshore oil and gas leasing. 'oppose' = ban or pause it. Child of lands_energy: backing more domestic energy development points the same way.
      offshore_drilling: { label: '🛢 Offshore Drilling', chip: 'Open more U.S. ocean waters to offshore oil and gas leasing and drilling', cat: 'land', parent: 'lands_energy', stanceKeys: [], keywords: ['offshore drilling','offshore oil','offshore leasing','outer continental shelf','arctic drilling','oil and gas leasing','seismic testing','atlantic drilling','offshore oil and gas'] },
      // MINE CLEANUP KEY PASS (Nov 2026; first mapped on S. 5653 Sec. 2215).
      // SCOPE (mine_cleanup): cleaning up abandoned mines and handling mining waste —
      // abandoned-mine reclamation funds and programs (IIJA sec. 40704, Good
      // Samaritan cleanups), and where waste rock and tailings may go (mill sites
      // on public land). Beside Energy & Resource Development, replacing nothing:
      // that key is about expanding extraction, this is about what extraction
      // leaves behind. POLARITY: 'support' = fund cleanup and limit mining waste on
      // public land; 'oppose' = cut cleanup or widen where waste may be put. No `lean`.
      mine_cleanup:       { label: '🪨 Mine Cleanup & Mining Waste', chip: 'Clean up abandoned mines and limit mining waste dumped on public land', cat: 'land', stanceKeys: [], keywords: ['abandoned mine','abandoned mines','mine cleanup','mine reclamation','hardrock','mining waste','waste rock','tailings','mill site','good samaritan'] },
      // Key batch 11 (Dec 2026); keys only, no position seeded. Added under the owner's Dec 8, 2026 rule.
      // SCOPE (illegal_fishing): enforcement against illegal, unreported or unregulated (IUU) fishing and seafood fraud, including tools to trace where seafood came from. Ocean drilling stays on offshore_drilling; trade rules in general stay on econ_trade.
      // POLARITY: 'support' = tighten or fund enforcement against illegal fishing and seafood fraud. 'oppose' = loosen or defund it. No `lean`. Added under the owner's Dec 8, 2026 rule that one-bill keys are fine (fisheries was refused as a one-bill key in key sweep batch 2).
      illegal_fishing: { label: '🐟 Illegal Fishing & Seafood Fraud', chip: 'Crack down on illegal fishing and on seafood sold under a false origin', cat: 'enviro', stanceKeys: [], keywords: ['illegal fishing','iuu fishing','seafood fraud','unreported fishing','red snapper','tuna','seafood origin','fishing enforcement'] },
      // SCOPE (property_rights): what a government may do to a parcel its owner holds —
      // take it, or forbid a use of it. The instruments on file are the remedy side
      // (2026 H.B. 289, attorney fees, a civil penalty and consequential damages when a
      // government ignores a Property Rights Ombudsman decision the owner won) and the
      // taking side (2026 S.B. 61, an infrastructure siting analysis and federal-agency
      // coordination required before a high voltage line may condemn private land).
      //   IN:  eminent domain and condemnation, regulatory takings, the owner's right to
      //        exclude, and local land use regulation aimed at what an owner may do with
      //        their own dwelling.
      //   OUT: whether enough housing gets built (housing_build) and whether it is
      //        affordable (housing, housing_support) — those keys read the same zoning
      //        bills for supply and price, not for the owner. Also OUT: who owns the
      //        federal estate (lands_local, lands_keep_public), water rights as a farm
      //        and ranch interest (rural_ag), and property tax (prop_tax, property_tax).
      // POLARITY: 'support' = the vote strengthened an owner's hand against the
      // government. 'oppose' = it strengthened the government's, and the mapping says so
      // rather than leaving the vote out: 2026 H.B. 256's short-term-rental licensing,
      // evidence and delisting provisions are filed yea_opposes because a reader who
      // cares about property rights would read that vote the other way and is entitled to
      // see it.
      property_rights:    { label: '🏡 Private Property Rights', chip: 'Protect private property rights and limit government eminent-domain seizures', cat: 'land', stanceKeys: [], keywords: ['property rights','private property','eminent domain','land rights','property owner','takings','land use','homeowner','water right','seizure','condemnation','easement'] },

      // ── Taxes & Government ──
      lower_taxes:        { label: '💰 Cut Income & Business Taxes', chip: 'Cut income and business tax rates to shrink the size of government', cat: 'gov', lean: 'R', stanceKeys: ['debt'], keywords: ['tax','tax cut','income tax','corporate tax','fiscal','fiscal conservat','small government','deregulation','appropriation'] },
      tax_middle_class:   { label: '💵 Middle-Class Tax Relief', chip: 'Cut taxes for middle-class households through credits and a bigger standard deduction', cat: 'gov', stanceKeys: [], keywords: ['middle class','working families','tax cut','child tax credit','payroll tax','take-home pay','tax relief','standard deduction','cost of living'] },
      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (no_tax_on_tips): the federal income tax on tip income — an exemption or deduction for tips.
      // A narrower key under Middle-Class Tax Relief, same family. Overtime pay and the
      // overall tax rates stay on their own keys.
      // POLARITY: 'support' = exempt or deduct tip income from federal tax. 'oppose' = keep tips
      // fully taxed or repeal the deduction. No `lean`.
      no_tax_on_tips: { label: '💵 No Tax on Tips', chip: 'Exempt tips from federal income tax', cat: 'gov', parent: 'tax_middle_class', stanceKeys: [], keywords: ['no tax on tips','tax on tips','tips deduction','tipped workers tax'] },
      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (retirement_savings): private retirement saving — 401(k)s and IRAs, auto-enrollment, the SECURE Acts, savers
      // credits and state-run plans. Social Security and Medicare stay on social_security and
      // medicare. Not a child of tax_middle_class: some backers want it paid for by other tax changes.
      // POLARITY: 'support' = expand access or incentives. 'oppose' = cut or limit them. No `lean`.
      retirement_savings: { label: '🐖 Retirement Savings', chip: 'Help workers save for retirement through 401(k) access, auto-enrollment and savings incentives', cat: 'gov', stanceKeys: [], keywords: ['retirement savings','401(k)','401k','ira','secure act','secure 2.0','auto-enrollment','savers credit'] },
      // FAMILY & ECONOMIC FAIRNESS KEYS PASS (Nov 2026; keys only — no position is seeded).
      // SCOPE (wealth_inequality_tax_fairness): how the tax burden is shared between
      // the wealthiest households and everyone else — wealth and billionaire minimum
      // taxes, capital-gains rates at the top, and the gap they answer to. POLARITY:
      // 'support' = make the wealthiest pay a larger share; 'oppose' = against it. No `lean`.
      wealth_inequality_tax_fairness: { label: '📊 Wealth Inequality & Tax Fairness', chip: 'Make the wealthiest households and largest corporations pay a fairer share of taxes', cat: 'gov', stanceKeys: [], keywords: ['wealth inequality','tax fairness','wealth tax','billionaire minimum tax'] },
      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (estate_tax): the federal estate tax (also called the death tax) — keeping it, raising it or
      // repealing it. A narrower key under Wealth Inequality & Tax Fairness, same family.
      // POLARITY: 'support' = keep or raise the estate tax on large estates. 'oppose' = repeal it
      // or widen the exemption. No `lean`.
      estate_tax: { label: '🏛 Keep the Estate Tax', chip: 'Keep a federal estate tax on very large inheritances', cat: 'gov', parent: 'wealth_inequality_tax_fairness', stanceKeys: [], keywords: ['estate tax','death tax','inheritance tax','estate tax exemption'] },
      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (corporate_tax_rate): the federal corporate income tax rate and corporate minimum taxes. A narrower key
      // under Wealth Inequality & Tax Fairness, same family. Individual tax rates stay on
      // lower_taxes and tax_middle_class.
      // POLARITY: 'support' = raise the corporate tax rate or add a corporate minimum tax. 'oppose' =
      // cut the rate or the minimum tax. No `lean`.
      corporate_tax_rate: { label: '🏢 Raise Corporate Taxes', chip: 'Raise the corporate income tax rate', cat: 'gov', parent: 'wealth_inequality_tax_fairness', stanceKeys: [], keywords: ['corporate tax rate','corporate income tax','corporate minimum tax','corporate taxes'] },
      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (irs_funding): funding and staffing for the Internal Revenue Service — enforcement, audits and
      // taxpayer help. A separate key: a member can back IRS funding without backing any
      // particular tax change, or cut it while backing others.
      // POLARITY: 'support' = more IRS funding or staff. 'oppose' = cut or defund the IRS. No `lean`.
      irs_funding: { label: '🧾 IRS Funding', chip: 'Fund the IRS, including more staff to collect taxes owed and help filers', cat: 'gov', stanceKeys: [], keywords: ['irs funding','internal revenue service','irs budget','irs enforcement','irs staffing'] },
      gov_waste:          { label: '🧹 Cut Waste, Not Services', chip: 'Cut duplicate programs and improper payments before raising any taxes', cat: 'gov', stanceKeys: ['debt'], keywords: ['waste','wasteful spending','government efficiency','fraud','accountability','audit','streamline','reform','spending cut','improper payments','duplicate programs'] },
      // Tagger batch 9 (Dec 2026); key only, no position seeded.
      // SCOPE (doge): the Department of Government Efficiency itself — the U.S. DOGE Service, its
      // temporary organization and teams, and the executive orders that set it up. Creating,
      // funding, keeping or writing it into law; defunding, repealing or ending it. A narrower key
      // under Cut Waste, Not Services, same family. Bills that only ask DOGE for reports, audits or
      // disclosure, or limit its data access, are neither side. Layoffs stay on
      // federal_workforce_cuts and across-the-board cuts on cut_spending.
      // POLARITY: 'support' = create, fund, keep or codify DOGE or its orders. 'oppose' = defund,
      // repeal or end DOGE or its orders. No `lean`.
      doge: { label: '🏛 Department of Government Efficiency (DOGE)', chip: 'Keep the Department of Government Efficiency (DOGE) and write it into law', cat: 'gov', stanceKeys: [], keywords: ['department of government efficiency','u.s. doge service','us doge service','doge service','doge codification'] },
      // SCOPE, narrowed August 2026. This key used to absorb anything with the word
      // "regulation" in it, and both of its directions meant two opposite things at
      // once: 'support' held both "fewer federal rules" (CRA disapprovals, REINS,
      // sunset clauses) and "more federal rules" (antitrust enforcement, consumer
      // protection, cyber-incident reporting), while 'oppose' held both halves in
      // reverse — one member's card was a bill to RESCIND a CFPB overdraft rule filed
      // on the anti-deregulation side, so his own yea on the matching CRA resolution
      // read as contradicting a position he had authored. It is now about ONE thing:
      // how many federal rules there are, what they cost to comply with, and the
      // process by which they are written and repealed.
      //   IN:  Congressional Review Act disapprovals; REINS-style congressional
      //        approval of major rules; regulatory budgets, caps and sunset clauses;
      //        cost-benefit and paperwork requirements; how much deference agencies
      //        get in writing rules at all.
      //   OUT: what a particular rule should SAY. A claim that one sector needs
      //        tighter or looser rules is a claim about that sector, and belongs to
      //        the sector's key — antitrust and consumer finance (econ_corp_account),
      //        data and platform duties (privacy_rights, tech_balance,
      //        tech_innovation), digital assets (crypto_cbdc). Also OUT: federal
      //        environmental review of projects (permitting_reform), personnel
      //        classification (civil_service_control), headcount and telework
      //        (cut_spending), and preemption fights over whether a STATE may set its
      //        own rule where a federal one exists (states_federal_power) — that is a
      //        question about who decides, not about how heavy the rulebook is.
      // POLARITY: 'support' = fewer and cheaper federal rules, and more procedural
      // hurdles before new ones take effect. 'oppose' = defends federal rulemaking
      // capacity and the existing stock of rules. A card that wants a specific rule
      // strengthened is only 'oppose' here when its claim is about rulemaking as
      // such; otherwise it belongs to the sector key.
      gov_regulation:     { label: '✂️ Cut Federal Red Tape', chip: 'Cut the number and cost of federal regulations and require review before new ones take effect', cat: 'gov', lean: 'R', stanceKeys: [], keywords: ['regulation','deregulation','red tape','regulatory reform','rules','compliance','bureaucracy','sunset','cost-benefit','paperwork reduction','overregulation','congressional review act','regulatory budget','administrative state','rulemaking','agency deference'] },
      gov_balance:        { label: '⚖️ Balance the Budget', chip: 'Balance the budget over time using both targeted spending cuts and closing tax loopholes', cat: 'gov', stanceKeys: ['debt'], keywords: ['balanced budget','fiscal responsibility','deficit','debt','spending','accountability','efficiency','waste','reform','budget','bipartisan','tax loophole'] },
      // Key batch 12 (Dec 2026); keys only, no position seeded. Added under the owner's Dec 8, 2026 rule.
      // SCOPE (balanced_budget_amendment): proposed amendments to the Constitution that require the federal budget to balance or cap yearly spending, for example by limiting outlays to receipts unless a supermajority votes otherwise. Balancing the budget by ordinary law stays on gov_balance, cutting programs on cut_spending, the size of the debt on national_debt and the borrowing limit on debt_ceiling. Other constitutional amendments (term limits, campaign money) stay on their own keys.
      // POLARITY: 'support' = propose or pass a balanced budget amendment to the Constitution. 'oppose' = block it or prefer ordinary budget law. No `lean`.
      balanced_budget_amendment: { label: '📜 Balanced Budget Amendment', chip: 'Amend the Constitution to require a balanced federal budget', cat: 'gov', stanceKeys: [], keywords: ['balanced budget amendment','balanced-budget amendment','balanced budget constitutional amendment','constitutional balanced budget','amend the constitution to balance','amendment to balance the budget'] },
      gov_services:       { label: '🏛 Invest in Public Services', chip: 'Protect Social Security, Medicaid and public services — even if it means higher taxes on top earners', cat: 'gov', lean: 'D', stanceKeys: [], keywords: ['social safety','safety net','public service','investment','medicaid','social security','funding','social','community service','services','paid leave','minimum wage','affordable','top earners','wealth tax'] },
      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (snap_benefits): SNAP (food stamps) — its funding, benefit size, state cost-sharing and who
      // qualifies. Work rules stay on safety_net_work_requirements. A narrower key under
      // Invest in Public Services, same family.
      // POLARITY: 'support' = keep or widen SNAP funding or eligibility. 'oppose' = cut it,
      // shift costs to states, or narrow who qualifies. No `lean`.
      snap_benefits: { label: '🛒 SNAP Food Assistance', chip: 'Protect SNAP food assistance funding and eligibility', cat: 'gov', parent: 'gov_services', stanceKeys: [], keywords: ['snap','food stamps','snap benefits','supplemental nutrition assistance program','food assistance'] },
      // SNAP Nutrition Rules key (Dec 27, 2026); added at the owner's request for
      // Thomas Massie's posts calling for sugary drinks to be cut from SNAP (MAHA nutrition rules).
      // SCOPE (snap_nutrition_rules): what SNAP benefits may be spent on — nutrition rules such as
      // barring sugary drinks, candy or other unhealthy items, and MAHA-style healthy-food rules.
      // Distinct from snap_benefits, which tracks SNAP funding, benefit size, state cost-sharing
      // and who qualifies. A narrower key under SNAP Food Assistance, same family.
      // POLARITY: 'support' = restrict what SNAP can buy or add nutrition rules (for example,
      // no sugary drinks). 'oppose' = keep SNAP purchases unrestricted. No `lean`.
      snap_nutrition_rules: { label: '🥤 SNAP Nutrition Rules', chip: 'Restrict SNAP purchases of sugary drinks and other unhealthy items', cat: 'gov', parent: 'snap_benefits', stanceKeys: [], keywords: ['snap nutrition rules','snap nutrition','sugary drinks from snap','sugary soda with snap','soda snap','snap soda ban','snap junk food','healthy snap','maha snap','snap food restrictions','nutrition standards for snap'] },

      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (postal_service): the U.S. Postal Service — funding, service standards, delivery cuts, pre-funding
      // rules and privatization. A narrower key under Invest in Public Services, same family.
      // POLARITY: 'support' = keep it public and funded. 'oppose' = privatize it or cut its
      // service or funding. No `lean`.
      postal_service: { label: '📮 U.S. Postal Service', chip: 'Keep the Postal Service public and fully funded, with no privatization', cat: 'gov', parent: 'gov_services', stanceKeys: [], keywords: ['postal service','usps','post office','postal reform','privatize the postal service'] },
      social_security:    { label: '👵 Protect Social Security & Medicare', chip: 'Protect Social Security and Medicare benefits from cuts or privatization', cat: 'gov', stanceKeys: [], keywords: ['social security','medicare','retirement','seniors','senior','entitlement','earned benefits','benefits','pension','fixed income','elderly','retiree'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (medicare): Medicare itself — who qualifies, what it covers, its trust fund, Medicare
      // Advantage, and payment cuts that reach patients. A narrower key under Protect
      // Social Security & Medicare, same family. Drug-price negotiation stays on
      // health_drug_prices; Social Security cash benefits stay on social_security.
      // POLARITY: 'support' = keep or widen Medicare benefits or eligibility. 'oppose' = cut
      // benefits, raise the eligibility age, or turn it into a fixed voucher. No `lean`.
      medicare: { label: '🩺 Protect Medicare', chip: 'Protect Medicare benefits for seniors and people with disabilities from cuts or privatization', cat: 'gov', parent: 'social_security', stanceKeys: [], keywords: ['medicare','medicare benefits','medicare advantage','medicare trust fund','medicare eligibility age'] },
      // SCOPE (national_debt): the fiscal TOTAL — whether a measure adds to the deficit
      // or subtracts from it, read off the enacted or reported text and nothing else. A
      // budget resolution whose published summary states that it provides reconciliation
      // instructions for legislation increasing the deficit is coded yea_opposes;
      // unoffset emergency spending and unoffset appropriations are coded yea_opposes as
      // secondary slices, because the fiscal effect is a consequence of the programme
      // rather than its stated purpose; a subtitle captioned deficit reduction and a
      // rescission of unobligated balances are coded yea_supports. Where a bill summary
      // lists programmes without a topline, NO slice is filed at all rather than
      // asserting one.
      //   IN:  the deficit and the debt as a total — budget resolutions, debt-limit
      //        measures, rescissions, and the net fiscal direction of a package.
      //   OUT: which line to cut (cut_spending is the programme-cut chip and
      //        audit_spending the waste-and-audit one), which tax to change
      //        (lower_taxes, tax_middle_class), the balanced-budget framing
      //        (gov_balance), and what the money buys (gov_services).
      // POLARITY: 'support' = the vote reduced the deficit. 'oppose' = it increased it.
      // Neither direction says anything about whether the underlying programme was worth
      // having; that argument belongs to the programme's own key.
      national_debt:      { label: '📉 Tackle the National Debt', chip: 'Bring down the national debt and stop running huge yearly deficits', cat: 'gov', stanceKeys: ['debt'], keywords: ['national debt','debt','deficit','deficit spending','balanced budget','debt ceiling','fiscal responsibility','interest on the debt','overspending','spending','fiscal'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (debt_ceiling): the statutory debt limit — votes to raise it, suspend it, or not. A bill
      // that also cuts spending (the Fiscal Responsibility Act of 2023) is read
      // here only for the limit; its cuts are read on cut_spending. Not a child of
      // national_debt: raising the limit is not a step toward a smaller debt.
      // POLARITY: 'support' = raise or suspend the limit. 'oppose' = refuse to raise or
      // suspend it. No `lean`.
      debt_ceiling: { label: '🏦 Debt Limit', chip: 'Raise or suspend the debt limit so the government can pay the bills it already owes', cat: 'gov', stanceKeys: [], keywords: ['debt ceiling','debt limit','raise the debt ceiling','suspend the debt limit','fiscal responsibility act'] },
      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (government_shutdowns): preventing government shutdowns — automatic continuing resolutions and shutdown bans.
      // A separate key: ending one live shutdown is not the same as a standing rule, and the
      // debt limit stays on debt_ceiling.
      // POLARITY: 'support' = a standing rule that stops shutdowns. 'oppose' = keep shutdowns as a
      // budget tool. No `lean`.
      government_shutdowns: { label: '⏸ Government Shutdowns', chip: 'Pass a law that keeps the government funded automatically if Congress misses the deadline', cat: 'gov', stanceKeys: [], keywords: ['government shutdown','shutdowns','automatic continuing resolution','prevent shutdowns'] },
      // NOTE: property taxes are intentionally listed in two places — `prop_tax`
      // here under Taxes & Government frames it as a tax-policy question (relief &
      // caps), while `property_tax` under Housing & Cost of Living (below) frames
      // it as a housing-affordability question. The labels are worded distinctly so
      // the two don't read as accidental duplicates; both feed the same
      // economy_cost_of_living core bundle.
      prop_tax:           { label: '🏦 Property Tax Relief', chip: 'Lower or cap property taxes so rising home values don’t tax families and seniors out of their homes', cat: 'gov', stanceKeys: [], keywords: ['property tax','property taxes','real estate tax','home value','assessment','tax assessment','mill levy','homestead exemption','property tax relief','property tax cap','escrow','homeowner tax','circuit breaker','seniors','fixed income'] },
      // SCOPE (sound_money): what the treasury may HOLD and what the state will ACCEPT
      // as payment. Three real instruments asked for the same thing and were refused for
      // want of a key — 2024 H.B. 348 (exempt part of the budget reserves from the State
      // Money Management Act and let the treasurer buy precious metals), 2025 H.B. 528
      // (let severance and income tax be remitted in gold, at a reduced rate), and 2025
      // H.B. 67 (Precious Metals Investment and Administration). All three widen the role
      // of specie; none of them narrows it. That is the polarity, and the chip states the
      // support direction, so every mapping is coded yea_supports = the vote widened it.
      // OUT of scope, and the reason this is not crypto_cbdc: crypto_cbdc is scoped to
      // digital assets and a central bank digital currency, and all three refusal notes
      // said so in as many words. Filing a gold-remittance statute there would move a
      // member's Bitcoin percentage on a vote about bullion. Also OUT: audit_spending
      // (auditing the Fed, not holding metal), lower_taxes (H.B. 528 does cut the
      // severance rate, but the rate cut is the inducement to remit in gold, not the ask),
      // and national_debt. Deliberately carries NO `lean`: the state-level sound-money
      // coalition and the treasury-practice objection to it both run inside one party
      // here, so coding it R would be false signal.
      // KEYWORDS, and the two that are deliberately absent. This list is read by the
      // optional ingest classifier AND by word-action.js's brandingIssueKey(), which
      // matches a member's campaign issue LABELS against it — so a keyword here is
      // also a claim about a slogan. 'sound money' and 'hard money' are slogans, not
      // bill language: the first matched Rep. Luna's "Spending & Sound Money" branding
      // label and gave a Florida member a scorable issue this key can never test,
      // since there is no federal instrument mapped to it; the second is what campaign
      // finance calls a regulated contribution and would collide with campaign_finance.
      // Utah's own instruments are titled "Precious Metals Amendments" and "Legal
      // Tender Amendments", so dropping both costs the classifier nothing. Do not
      // restore them just because they read like the key's name.
      sound_money:        { label: '🥇 Gold & Sound Money', chip: 'Let the treasury hold reserves in gold and silver, and let people pay the state in it', cat: 'gov', stanceKeys: [], keywords: ['precious metals','gold','silver','bullion','specie','legal tender','gold reserve','state treasurer','money management act','severance tax in gold','inflation hedge'] },

      // ── Immigration ──
      // SCOPE (border_security): enforcement CAPACITY at and behind the line — the
      // people, equipment, barriers and detention the system runs on, and the state and
      // local cooperation that feeds it. The instruments on file are appropriations for
      // Border Patrol agents and support personnel, port-of-entry inspection equipment,
      // Air and Marine platforms, border surveillance technology and the biometric entry
      // and exit system; and state bills conscripting a county sheriff or the Department
      // of Corrections into notifying and coordinating with federal immigration
      // authorities before releasing an inmate.
      //   OUT: mandatory removal itself, which is its own chip (deportations). A bill
      //        that does both carries a slice on each with different weights, so neither
      //        chip reads as the whole bill. Also OUT: drug and cartel interdiction
      //        (immig_fentanyl), visas and work-based admission (immig_legal), earned
      //        status for the long-settled (immigration_reform), the pairing position
      //        (immig_balance), and criminal sentencing generally (tough_on_crime).
      // POLARITY: 'support' = the vote added enforcement capacity or tightened it.
      // Enforcement SEVERITY without capacity — raising the penalty for illegal entry
      // and reentry — is filed as a secondary and weighted below the funding bills on
      // purpose: it adds no barrier, no agent, no detention bed and no removal
      // authority, so it is severity, not capacity.
      border_security:    { label: '🛡 Strong Border & Enforcement', chip: 'Finish border barriers and deport people here illegally', cat: 'immig', lean: 'R', stanceKeys: ['border'], keywords: ['border','border security','immigration enforcement','wall','ice','deportation','illegal immigration','enforcement'] },
      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (border_wall): a physical wall or barrier on the southern border — building, funding and finishing it.
      // A narrower key under Strong Border & Enforcement, same family.
      // POLARITY: 'support' = build or finish border barriers. 'oppose' = stop wall funding or
      // construction. No `lean`.
      border_wall: { label: '🧱 Border Wall', chip: 'Build and finish a physical wall or barrier along the southern border', cat: 'immig', parent: 'border_security', stanceKeys: [], keywords: ['border wall','southern border wall','border barriers','border fence'] },
      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (sanctuary_cities): sanctuary policies — limits on local police and jails helping federal immigration
      // agents, and federal funding tied to them. A narrower key under Strong Border &
      // Enforcement, same family. Support here means ending sanctuary policies.
      // POLARITY: 'support' = end sanctuary policies or require local cooperation with ICE. 'oppose' =
      // keep or protect them. No `lean`.
      sanctuary_cities: { label: '🚫 End Sanctuary Cities', chip: 'End sanctuary policies and require local police and jails to cooperate with federal immigration agents', cat: 'immig', parent: 'border_security', stanceKeys: [], keywords: ['sanctuary cities','sanctuary policies','sanctuary jurisdictions','ice detainers','287(g)'] },
      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (e_verify): E-Verify — the federal system employers use to check that new hires can work in the
      // U.S., and whether to make it mandatory. A narrower key under Strong Border &
      // Enforcement, same family.
      // POLARITY: 'support' = make E-Verify mandatory or wider. 'oppose' = keep it optional or end it.
      // No `lean`.
      e_verify: { label: '✅ E-Verify', chip: 'Require all employers to check workers’ legal status with E-Verify', cat: 'immig', parent: 'border_security', stanceKeys: [], keywords: ['e-verify','everify','employment verification','mandatory e-verify'] },
      // Batch 10 (Dec 2026); keys only, no position seeded. Added with the owner's OK (Dec 9, 2026). No parent:
      // parent borrowing is live, and border_security reads enforcement capacity, not who qualifies for aid.
      // SCOPE (immigrant_benefits): who qualifies for federal and state public benefits — housing aid, cash
      // aid, food aid and health coverage — when immigration status decides it: a bar on aid for people
      // who are in the U.S. unlawfully, a waiting period for new lawful immigrants, or a restored
      // eligibility. Border and removal policy stays on border_security and deportations; funding or
      // benefit size for everyone stays on the program's own key (snap_benefits, medicaid, housing_support).
      // A bill that changes only who qualifies by status is filed here; one that changes the program for
      // everyone is filed on the program's key as well.
      // POLARITY: 'support' = bar or narrow public benefits by immigration status. 'oppose' = widen or
      // restore eligibility. No `lean`.
      immigrant_benefits: { label: '🧾 Immigrant Benefit Eligibility', chip: 'Keep federal benefits, such as housing aid, from people who are in the U.S. unlawfully', cat: 'immig', stanceKeys: [], keywords: ['benefits for illegal immigrants','benefits for undocumented immigrants','public benefits for immigrants','immigrant eligibility','housing assistance for illegal aliens','housing assistance for illegal immigrants','public charge','welfare for illegal immigrants','taxpayer-funded benefits'] },
      // Trump promise ledger key (Dec 28, 2026).
      // SCOPE (remittance_restrictions): Whether to restrict or ban money transfers (remittances) sent from the United States to certain foreign countries.
      // POLARITY: 'support' = restrict or ban such transfers. 'oppose' = keep them unrestricted. No lean.
      remittance_restrictions: { label: '💸 Money Transfers Abroad', chip: 'Restrict money transfers sent from the U.S. to certain foreign countries', cat: 'immig', stanceKeys: [], keywords: ['remittance','remittances','money transfers abroad'] },
      immig_legal:        { label: '📋 Modernize Legal Immigration', chip: 'Expand and speed up merit-based and employment work visas', cat: 'immig', stanceKeys: [], keywords: ['legal immigration','work visa','h-1b','merit','green card','skilled worker','guest worker','visa backlog','employment','agriculture labor'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (h1b_visas): the H-1B program — its yearly cap, fees, lottery and wage rules. Wage
      // rules that raise pay floors without cutting the number of visas are read
      // as neither side. Green cards in general stay on immig_legal; farm guest
      // workers are out. A narrower key under Modernize Legal Immigration, same
      // family.
      // POLARITY: 'support' = keep or expand H-1B visas. 'oppose' = cut, restrict or end
      // them, including steep new fees. No `lean`.
      h1b_visas: { label: '💼 H-1B Skilled-Worker Visas', chip: 'Keep and expand H-1B visas for skilled foreign workers', cat: 'immig', parent: 'immig_legal', stanceKeys: [], keywords: ['h-1b','h1b','h-1b visa','h-1b visas','specialty occupation'] },
      // SCOPE (legal_immigration_limits): Limit legal immigration and place stricter controls on visas.
      // POLARITY: support = Supports limits on legal immigration. oppose = Against limits on legal immigration.
      legal_immigration_limits: {label: "🛂 Limits on Legal Immigration", chip: "Limit legal immigration and place stricter controls on visas", cat: "immig", parent: "immig_legal", stanceKeys: [], keywords: ["limit legal immigration", "immigration levels", "immigration controls", "visa fees", "j-1 visa"]},
      immig_balance:      { label: '⚖️ Secure Border + Legal Pathways', chip: 'Pair strong border security with earned legal pathways', cat: 'immig', stanceKeys: ['border'], keywords: ['border','immigration','legal immigration','work visa','reform','enforcement','pathway','comprehensive','bipartisan','guest worker'] },
      immigration_reform: { label: '🤝 Pathways to Citizenship', chip: 'Create earned pathways to citizenship for long-settled immigrants', cat: 'immig', lean: 'D', stanceKeys: [], keywords: ['immigration reform','pathway','citizenship','dreamer','daca','asylum','refugee','immigrant','work visa'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (daca_dreamers): Deferred Action for Childhood Arrivals and people brought to the U.S. as
      // children (Dreamers) — keeping DACA, processing renewals, and the Dream Act.
      // A narrower key under Pathways to Citizenship, same family.
      // POLARITY: 'support' = keep DACA or give Dreamers legal status. 'oppose' = end
      // DACA or remove its protection. No `lean`.
      daca_dreamers: { label: '🎓 DACA & Dreamers', chip: 'Protect Dreamers brought to the U.S. as children, through DACA and a path to legal status', cat: 'immig', parent: 'immigration_reform', stanceKeys: [], keywords: ['daca','dreamers','deferred action for childhood arrivals','dream act'] },
      // SCOPE (immig_fentanyl): the drug itself and the organisations that move it.
      // Every instrument on file is a sanctions or anti-money-laundering measure against
      // opioid traffickers and the transnational organisations behind them (the BUST
      // FENTANYL Act's expansion of the Fentanyl Sanctions Act, the Blocking Deadly
      // Fentanyl Imports Act's new majors-list category, the FEND Off Fentanyl Act), a
      // scheduling measure (permanent class-wide Schedule I placement of
      // fentanyl-related substances), or the narcotics-interdiction share of a border
      // appropriation.
      //   OUT: general border staffing and barriers (border_security) — an interdiction
      //        line inside a border bill is filed here as a secondary slice while the
      //        capacity line is filed there, so neither reads as the whole bill. Also
      //        OUT: treatment and the overdose crisis as a health question
      //        (health_mental), drug sentencing in the criminal code (tough_on_crime),
      //        and cannabis (cannabis_reform).
      // POLARITY: 'support' = the vote added sanctions, scheduling or interdiction
      // against fentanyl trafficking. Every instrument on file runs that way; none
      // loosens.
      immig_fentanyl:     { label: '🚫 Stop Fentanyl & Cartels', chip: 'Crack down on fentanyl trafficking and the drug cartels behind it', cat: 'immig', lean: 'R', stanceKeys: ['border'], keywords: ['fentanyl','cartel','cartels','drug trafficking','smuggling','border drugs','narcotics','interdiction','transnational','overdose','poison','drug epidemic'] },
      // SCOPE (deportations): mandatory custody and removal — who the executive MUST
      // detain and place in removal proceedings, and the money that carries removal out.
      // The instruments on file are the Laken Riley Act, its two adopted amendments
      // (each widening the list of offences that trigger mandatory detention), the House
      // companion, and the interior-enforcement title appropriating to CBP and to ICE
      // across purposes that name removal operations directly.
      //   OUT: capacity at the line itself — agents, barriers, inspection equipment
      //        (border_security). The two chips overlap by design on a bill that does
      //        both, and the mapping files a slice on each rather than picking one. Also
      //        OUT: fentanyl and cartel measures (immig_fentanyl), legal admission
      //        (immig_legal), earned status (immigration_reform), and the pairing
      //        position (immig_balance).
      // POLARITY: 'support' = the vote widened mandatory detention or removal, or funded
      // it. Every instrument on file runs that way.
      deportations:       { label: '🚨 Mass Deportations & Border Security', chip: 'Carry out large-scale deportations of people here illegally and fully lock down the border', cat: 'immig', lean: 'R', parent: 'border_security', stanceKeys: ['border'], keywords: ['deportation','deportations','mass deportation','mass deportations','border security','illegal immigration','ice','removal','remove','secure the border','interior enforcement'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (asylum_rules): who may ask for asylum at or inside the border and how — the
      // credible-fear screening bar, Remain in Mexico, safe-third-country deals and
      // asylum bars. Refugees resettled from abroad and removals of people already
      // here are out. A narrower key under Strong Border & Enforcement, same family.
      // POLARITY: 'support' = tighten (a higher bar, new bars, Remain in Mexico). 'oppose'
      // = keep or widen access to asylum. No `lean`.
      asylum_rules: { label: '🛂 Tighter Asylum Rules', chip: 'Tighten asylum rules, with a higher screening bar and limits on claims made after crossing between ports of entry', cat: 'immig', parent: 'border_security', stanceKeys: [], keywords: ['asylum','asylum seekers','credible fear','remain in mexico','safe third country','asylum claims'] },
      // CIVIC RULES & SAFETY NET KEYS PASS (Nov 2026; keys only — no position is seeded).
      // SCOPE (birthright_citizenship): whether a child born on U.S. soil is a citizen
      // at birth regardless of the parents' status — the Fourteenth Amendment's
      // citizenship clause, the executive order limiting it, and bills to end or
      // codify it. Beside Mass Deportations and Pathways to Citizenship, replacing
      // neither: those are about people already here, this is about who is a citizen
      // at birth. POLARITY: 'support' = keep birthright citizenship; 'oppose' = end or
      // narrow it. No `lean`.
      birthright_citizenship: { label: '📜 Birthright Citizenship', chip: 'Keep automatic citizenship for every child born on U.S. soil, as the Fourteenth Amendment has long been read', cat: 'immig', stanceKeys: [], keywords: ['birthright citizenship','citizenship clause','born on u.s. soil'] },

      // ── Gun Policy ──
      // Firearms policy is TWO facets, not one axis, and the two existing keys already
      // ARE those facets — so they are reused rather than replaced. gun_rights and
      // gun_safety are descriptive of what a policy does ("the right to carry", "require
      // background checks"), not movement brands, and every gun card in the library
      // already sits on one of them. Introducing new keys would fragment 110+ cards and
      // three existing vote mappings for no gain.
      //   gun_rights  — the scope of the individual right to acquire, keep and carry.
      //   gun_safety  — screening, removal and storage rules aimed at misuse.
      // The two are scored independently. A record can be 'support' on both (the
      // Bipartisan Safer Communities Act coalition: expanded background checks AND an
      // explicit no-registry guarantee), 'oppose' on both, or one of each. Nothing in
      // the scoring couples them, and a member's percentage under one facet says
      // nothing about the other.
      //
      // WHAT "SUPPORTS" MEANS ON EACH AXIS, INDEPENDENTLY
      // gun_rights — the chip states the PRO-RIGHTS direction. issueStance:'support' =
      //   backs carry and self-defence rights (concealed/constitutional carry,
      //   interstate reciprocity, carry on federal land or installations), backs Second
      //   Amendment protections against registry, purchase-tracking and licensing
      //   burdens, and opposes broad category bans on commonly-owned firearms or
      //   magazines. 'oppose' = holds the right is narrower than that and backs those
      //   restrictions. 'mixed' = backs the right but not a specific instrument (e.g.
      //   pro-carry, pro-suppressor-ban). An Official Record % here means "this share of
      //   their judged votes widened, or refused to narrow, the right".
      // gun_safety — the chip states the PRO-REGULATION direction. issueStance:'support'
      //   = backs background-check expansion, red-flag / extreme-risk orders,
      //   assault-style and high-capacity-magazine restrictions, safe-storage
      //   requirements, and trafficking / straw-purchase enforcement. 'oppose' = holds
      //   those measures ineffective or unconstitutional. 'mixed' = backs some
      //   instruments and not others (e.g. pro-trafficking-enforcement,
      //   anti-red-flag). An Official Record % here means "this share of their judged
      //   votes tightened rules aimed at misuse".
      // These are NOT mirror images. Suppressor deregulation and ATF-rule repeal touch
      // gun_rights alone; trafficking-enforcement funding and safe-storage grants touch
      // gun_safety alone. Where a package genuinely does both in opposite directions —
      // S. 2938 in the 117th, which expanded background checks while writing a
      // no-registry guarantee into law — it is mapped to both facets with opposite
      // supportMeaning rather than forced into one verdict.
      //
      // gun_balance is NOT a facet and stays exactly as it is. Its chip ("Keep legal gun
      // ownership but require universal background checks and red-flag laws") is a
      // composite verdict — it asserts a position on both axes at once, which is the
      // thing the two-facet split exists to avoid. It remains a legacy middle key for
      // the members whose stated position really is that blend; its cards count toward
      // NEITHER facet's coverage, and no card was re-keyed off it.
      // gun_rights carries lean:'R' and gun_safety lean:'D'. This is no longer a
      // scoring asymmetry: nothing in the match reads `lean` since the party nudge was
      // retired. The values stay because word-action.js's branding disambiguator reads
      // them, and it is exactly this pair it needs them for — same category, opposite
      // leans, so a bill whose branding hits both resolves to neither instead of
      // silently picking one.
      gun_rights:         { label: '🔫 Protect Gun Rights', chip: 'Protect Second Amendment and the right to bear arms', cat: 'guns', lean: 'R', stanceKeys: ['gun'], keywords: ['gun rights','second amendment','2a','firearm','constitutional carry','nra','concealed carry','carry','right to carry','reciprocity','concealed carry reciprocity','self-defense','self defense','right to bear arms','magazine ban','gun ban','firearm registry','no registry','suppressor','hearing protection','atf','gun owner','law-abiding'] },
      gun_balance:        { label: '⚖️ Rights + Common-Sense Safety', chip: 'Keep legal gun ownership but require universal background checks and red-flag laws', cat: 'guns', stanceKeys: ['gun'], keywords: ['background check','gun safety','second amendment','firearm','responsible','red flag','mental health','common sense','gun reform'] },
      gun_safety:         { label: '🦺 Stronger Gun Safety Laws', chip: 'Pass stronger gun safety laws to reduce gun violence', cat: 'guns', lean: 'D', stanceKeys: [], keywords: ['gun safety','gun control','background check','universal background check','red flag','extreme risk','assault weapon','assault-style','high-capacity','high capacity magazine','safe storage','secure storage','gun trafficking','straw purchase','ghost gun','untraceable firearm','bump stock','gun violence','gun reform','boyfriend loophole'] },

      // ── Education ──
      // SCOPE (school_choice): public money spent on schooling OUTSIDE the district
      // system, and the regulatory room a non-district provider gets. The instruments on
      // file are the Utah Fits All Scholarship Program and its amendments, the Special
      // Needs Opportunity and Carson Smith scholarships and their merger, an online
      // course choice programme for private school students, micro-education entity
      // facility and occupancy rules, and a military school choice pilot.
      //   IN:  scholarship and voucher accounts spendable at a private school or
      //        provider, charter and microschool authorisation, and course-level choice
      //        funded outside the district formula.
      //   OUT: what the district system is paid (public_schools) — the two are scored
      //        independently and a record may advance both. Also OUT: the blended
      //        position (edu_balance), who decides what a child is taught
      //        (edu_parental), and college and trade cost (edu_college_cost).
      // POLARITY: 'support' = the vote created, widened or entrenched a publicly funded
      // option outside the district system, or reduced the regulation of one. A bill that
      // funds nothing and creates no alternative — one that only removes paperwork — is
      // filed as a secondary to say exactly that.
      school_choice:      { label: '🎓 School Choice & Education Freedom', chip: 'Fund vouchers and charters so families can pick their school', cat: 'edu', lean: 'R', stanceKeys: [], keywords: ['school choice','education choice','education freedom','voucher','vouchers','school vouchers','charter','scholarship','homeschool','parental rights','parental choice'] },
      edu_balance:        { label: '⚖️ Strengthen Every School', chip: 'Fully fund public schools while letting some funding follow students to other options', cat: 'edu', stanceKeys: [], keywords: ['public school','school funding','school choice','teacher','education','charter','accountability','student','classroom','reform'] },
      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (school_safety): school safety funding — building security, resource officers, counselors and threat
      // teams. A separate key: gun rules stay on the gun keys, and it does not fit under any one
      // education parent.
      // POLARITY: 'support' = fund school safety measures. 'oppose' = cut that funding. No `lean`.
      school_safety: { label: '🏫 School Safety', chip: 'Fund school safety, including building security, counselors and threat-assessment teams', cat: 'edu', stanceKeys: [], keywords: ['school safety','school security','school resource officers','school counselors','threat assessment'] },
      // Key sweep batch 2 (Dec 2026); keys only, no position seeded. Added with the owner's OK.
      // SCOPE (civics_education): requiring, funding or expanding civics and American history teaching, in K-12 or college. Curriculum fights over other subjects stay on edu_parental and public_schools.
      // POLARITY: 'support' = require, fund or expand civics education. 'oppose' = cut or drop civics requirements or funding. No `lean`.
      civics_education: { label: '🏛 Civics Education', chip: 'Teach more civics and American history in schools and colleges', cat: 'edu', stanceKeys: [], keywords: ['civics','civics education','civic literacy','american history','constitution education','naturalization test','civics test','civic engagement'] },
      // Trump promise ledger key (Dec 28, 2026).
      // SCOPE (law_school_accreditation): Whether to change who accredits law schools, including removing the American Bar Association's role as the accreditor.
      // POLARITY: 'support' = change or remove that accreditor role. 'oppose' = keep it. No lean.
      law_school_accreditation: { label: '⚖️ Law School Accreditation', chip: 'Change who accredits law schools, including the American Bar Association\'s role', cat: 'edu', stanceKeys: [], keywords: ['law school accreditation','american bar association','aba accreditation'] },
      // Trump promise ledger key (Dec 28, 2026).
      // SCOPE (hbcu_funding): Whether to keep and increase federal funding and support for historically Black colleges and universities (HBCUs).
      // POLARITY: 'support' = keep or increase that funding. 'oppose' = cut it. No lean.
      hbcu_funding: { label: '🎓 Historically Black Colleges & Universities', chip: 'Keep and increase federal funding for historically Black colleges and universities', cat: 'edu', stanceKeys: [], keywords: ['hbcu','hbcus','historically black colleges','historically black colleges and universities'] },
      // SCOPE (public_schools): the money and staffing of the DISTRICT system — funding
      // formulas, teacher compensation, levy protection, and duties the state imposes on
      // and resources through local education agencies. The instruments on file are the
      // full-day kindergarten funding formula, market-informed teacher compensation and
      // the educator supplements, high-need school educator grants, absenteeism duties,
      // and public education reporting and compliance.
      //   OUT: money that follows a student out of the district (school_choice), the
      //        blended position (edu_balance), curriculum and parental consent
      //        (edu_parental), college cost (edu_college_cost), and school safety as a
      //        firearms question (gun_safety).
      // POLARITY: 'support' = the vote funded, staffed or protected the district system.
      // 'oppose' = it withdrew a funding protection, and the mapping says so rather than
      // dressing a cut as a reform: 2026 S.B. 321's graduated phase-out of hold harmless
      // on voted and board levies is filed yea_opposes, because hold harmless is what
      // protects a district's levy revenue when its enrolment or valuation falls.
      // Scrutiny of a programme is NOT coded as a cut — a review bill that reduces no
      // funding line is filed as secondary support.
      public_schools:     { label: '🍎 Invest in Public Schools', chip: 'Raise teacher pay and fund public schools and classrooms', cat: 'edu', lean: 'D', stanceKeys: [], keywords: ['public education','public school','teacher pay','teacher','school funding','education funding','student welfare','classroom'] },
      // Added Jan 1, 2027 at the owner's request. Canonical definition for stance collection and backfills.
      // SCOPE (education_dept): whether the U.S. Department of Education should continue as a federal department. Support = keep the Department of Education and its federal role. Oppose = close it and return education to the states. School funding stays on public_schools; state versus federal authority generally stays on states_federal_power.
      // POLARITY: 'support' = keep the Department of Education. 'oppose' = close the Department of Education.
      education_dept: { label: '🏫 Keep the Department of Education', chip: 'Keep the U.S. Department of Education', cat: 'edu', stanceKeys: [], keywords: ['department of education','education department','close the department of education','abolish the department of education'] },
      // Trump promise ledger key (Dec 28, 2026).
      // SCOPE (teacher_tenure): Whether public school teachers should keep tenure protections, or tenure should be ended so schools can remove low-performing teachers and reward good ones with merit pay.
      // POLARITY: 'support' = keep teacher tenure. 'oppose' = abolish or weaken teacher tenure. No lean.
      teacher_tenure: { label: '👩‍🏫 Teacher Tenure', chip: 'Keep teacher tenure protections for public school teachers', cat: 'edu', parent: 'public_schools', stanceKeys: [], keywords: ['teacher tenure','merit pay for teachers','abolish teacher tenure'] },
      edu_college_cost:   { label: '🎓 Lower College & Trade Costs', chip: 'Make college and trade school affordable and cut student debt', cat: 'edu', stanceKeys: [], keywords: ['college cost','tuition','student debt','student loan','trade school','apprenticeship','community college','pell grant','higher education','workforce training','affordable'] },
      // FAMILY & ECONOMIC FAIRNESS KEYS PASS (Nov 2026; keys only — no position is seeded).
      // SCOPE (student_debt_college_access): relief on student debt already owed and
      // the door into college — loan forgiveness, repayment relief, and access for
      // students who could not otherwise attend. Beside Lower College & Trade Costs, not
      // replacing it. POLARITY: 'support' = relieve the debt and widen access;
      // 'oppose' = against that relief. No `lean`.
      student_debt_college_access: { label: '🎒 Student Debt & College Access', chip: 'Relieve student debt and widen access to college for students who could not otherwise attend', cat: 'edu', parent: 'edu_college_cost', stanceKeys: [], keywords: ['student debt relief','student loan forgiveness','college access'] },
      // SCOPE (edu_parental): the parent's decision rights over their own child's
      // schooling — consent, notice, inspection and opting out. The instruments on file
      // are library-borrowing transparency, annual written consent for student surveys,
      // parent-triggered sensitive material review, a learning-materials inspection
      // pilot, device and database filtering with parent-portal notice, informed
      // parental consent before a health service is delivered inside a school,
      // participation waivers, half-day kindergarten disclosure, and homeschool notice
      // requirements.
      //   IN:  consent and notice requirements, the right to inspect or object to
      //        instructional material, opt-out rights, and moving the decision to
      //        homeschool closer to the parent and further from state review.
      //   OUT: how the district system is funded (public_schools) and money that follows
      //        a student out of it (school_choice) — a microschool facility bill is
      //        filed here only as a secondary slice, because its text is about
      //        occupancy codes rather than parental authority. Also OUT: what the
      //        curriculum should SAY as a rights or speech question (religious_liberty,
      //        free_speech, end_dei, lgbtq_rights).
      // POLARITY: 'support' = the vote enlarged what a parent may see, consent to or
      // refuse. A bill that only amends a curriculum list, granting no parental right
      // and changing no consent requirement, is filed as secondary and low-weight to say
      // exactly that.
      edu_parental:       { label: '👪 Parental Rights in Schools', chip: 'Give parents more say over curriculum, library materials and what their children are taught', cat: 'edu', stanceKeys: [], keywords: ['parental rights','parents bill of rights','curriculum transparency','library books','opt out','parental notification','parental consent','parents','classroom','what kids are taught','education'] },
      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (school_library_books): books in school libraries — who decides what stays on the shelves. A narrower key
      // under Parental Rights in Schools, same family. Support here means more parent and
      // school-board say, including removal.
      // POLARITY: 'support' = parents and school boards can review and remove books. 'oppose' = keep books
      // on shelves and limit removals. No `lean`.
      school_library_books: { label: '📚 Let Boards Remove Library Books', chip: 'Let parents and school boards review and remove school library books they find inappropriate', cat: 'edu', parent: 'edu_parental', stanceKeys: [], keywords: ['school library books','book bans','banned books','library books','book removals'] },

      // ── Family, Children & Work ──
      child_care:         { label: '🧸 Affordable Child Care', chip: 'Cut child-care costs and expand access to pre-K and early learning', cat: 'family', stanceKeys: [], keywords: ['child care','childcare','daycare','pre-k','prek','preschool','early childhood','early learning','head start','working parents','family'] },
      paid_leave:         { label: '👶 Paid Family & Medical Leave', chip: 'Guarantee paid time off to care for a new baby or a sick loved one', cat: 'family', stanceKeys: [], keywords: ['paid leave','family leave','medical leave','maternity','paternity','fmla','parental leave','caregiver','time off','paid family leave'] },
      family_support:     { label: '🍼 Help Families with Kids', chip: 'Expand the child tax credit and support to help with the cost of raising children', cat: 'family', stanceKeys: [], keywords: ['child tax credit','family tax','dependent','raising children','cost of raising','per-child','family budget','working families','adoption','parents'] },
      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (child_tax_credit): the federal child tax credit — its size, who can claim it, refundability and
      // the earnings or Social Security number rules. A narrower key under Expand the
      // child tax credit & family support, same family. Child-care costs stay on child_care.
      // POLARITY: 'support' = raise it or widen who gets it. 'oppose' = cut it or add limits.
      // No `lean`.
      // Federal Role in Child Care key (Dec 27, 2026); added at the owner's request for
      // Thomas Massie's Dec 31, 2025 post questioning the federal government's role in daycare.
      // SCOPE (federal_childcare_role): whether the federal government should fund or provide
      // childcare services at all — the federal role itself, including whether federal help
      // reaches family, relative or stay-at-home care. Distinct from child_care, which tracks
      // support or oppose for specific subsidized childcare programs, costs and pre-K access.
      // A narrower key under Affordable Child Care, same family.
      // POLARITY: 'support' = the federal government should fund or provide childcare.
      // 'oppose' = it should not. 'mixed' = questions or conditions the federal role without
      // taking a side. No `lean`.
      federal_childcare_role: { label: '🧸 Federal Role in Child Care', chip: 'Whether the federal government should fund or provide childcare services', cat: 'family', parent: 'child_care', stanceKeys: [], keywords: ['federal role in child care','federal role in childcare','federal daycare','federal child care','federal childcare','government daycare','government-provided daycare','federally funded daycare',"federal government’s role to provide daycare"] },

      child_tax_credit: { label: '👶 Child Tax Credit', chip: 'Keep and expand the child tax credit, including for families with low earnings', cat: 'family', parent: 'family_support', stanceKeys: [], keywords: ['child tax credit','ctc','refundable child tax credit','per-child credit'] },

      // ── Healthcare ──
      healthcare_market:  { label: '💊 Market-Based Healthcare', chip: 'Lower costs through competition and price transparency', cat: 'health', lean: 'R', stanceKeys: ['healthcare'], keywords: ['market-based','market healthcare','aca repeal','obamacare','deregulation','health savings','price transparency','competition','private insurance','medicaid reform','healthcare cost'] },
      health_drug_prices: { label: '💉 Lower Prescription Drug Prices', chip: 'Cap and negotiate prescription drug prices for patients', cat: 'health', parent: 'healthcare_costs', stanceKeys: ['healthcare'], keywords: ['prescription','drug price','insulin','medicare negotiation','pharmaceutical','pbm','out-of-pocket','medication cost','price cap','affordable'] },
      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (insulin_costs): out-of-pocket prices for insulin — monthly caps, rebates and insurer rules. Other drugs
      // stay on health_drug_prices. A narrower key under Lower Healthcare Costs, same family.
      // POLARITY: 'support' = cap or lower insulin costs. 'oppose' = remove or block a cap. No `lean`.
      insulin_costs: { label: '💉 Insulin Costs', chip: 'Cap what patients pay for insulin', cat: 'health', parent: 'healthcare_costs', stanceKeys: [], keywords: ['insulin','insulin cap','insulin prices','cap insulin','$35 insulin'] },
      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (medical_debt): medical debt — relief, limits on collections and keeping it off credit reports. A
      // narrower key under Lower Healthcare Costs, same family.
      // POLARITY: 'support' = cancel, limit or protect people from medical debt. 'oppose' = leave it as
      // is or block relief. No `lean`.
      medical_debt: { label: '🧾 Medical Debt', chip: 'Cancel or limit medical debt, including keeping it off credit reports', cat: 'health', parent: 'healthcare_costs', stanceKeys: [], keywords: ['medical debt','medical bills','medical debt relief','hospital debt'] },
      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (long_term_care): long-term care — home and community-based care, nursing home staffing and who pays.
      // A separate key: it crosses Medicaid, Medicare and private costs, so it has no single
      // parent in the family.
      // POLARITY: 'support' = more funding or standards for long-term care. 'oppose' = cut it or block
      // the standards. No `lean`.
      long_term_care: { label: '🏡 Long-Term Care', chip: 'Expand and fund long-term care, including home care and nursing home staffing', cat: 'health', stanceKeys: [], keywords: ['long-term care','nursing homes','home care','home and community-based services','elder care'] },
      // Key batch 11 (Dec 2026); keys only, no position seeded. Added under the owner's Dec 8, 2026 rule.
      // SCOPE (disability_services): services, health coverage, cash benefits and work programs for people with disabilities: disability insurance, disability benefits for public workers, and Medicaid waivers for disability services. Guardianship and public-accommodation rules (refused as disability_rights in vocab wave V1) are out; Social Security retirement stays on social_security and nursing homes on long_term_care.
      // POLARITY: 'support' = expand or extend services, coverage, benefits or work options for people with disabilities. 'oppose' = cut, end or narrow them. No `lean`.
      disability_services: { label: '♿ Disability Services & Benefits', chip: 'Expand services, health coverage, benefits and work options for people with disabilities', cat: 'health', stanceKeys: [], keywords: ['disability','disabilities','disabled','disability benefits','disability insurance','ssdi','wraparound services','people with disabilities','disability coverage'] },
      // Key batch 11 (Dec 2026); keys only, no position seeded. Added under the owner's Dec 8, 2026 rule.
      // SCOPE (cancer_screening): federal programs that screen for, detect early or raise awareness of cancer, such as the National Breast and Cervical Cancer Early Detection Program. Drug prices stay on health_drug_prices and insurance coverage on the healthcare keys.
      // POLARITY: 'support' = fund, extend or widen cancer screening and early-detection programs. 'oppose' = cut, end or narrow them. No `lean`.
      cancer_screening: { label: '🎗 Cancer Screening & Early Detection', chip: 'Fund and widen cancer screening, early detection and awareness programs', cat: 'health', stanceKeys: [], keywords: ['cancer','cancer screening','early detection','breast cancer','cervical cancer','mammogram','early act','screens for cancer'] },
      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (pandemic_preparedness): preparing for the next pandemic — stockpiles, disease monitoring, vaccine research
      // funding and early warning. A separate key: vaccine rules and mandates stay on
      // medical_freedom.
      // POLARITY: 'support' = fund and plan for future outbreaks. 'oppose' = cut that funding. No `lean`.
      pandemic_preparedness: { label: '🦠 Pandemic Preparedness', chip: 'Fund pandemic preparedness, including stockpiles, disease monitoring and early warning', cat: 'health', stanceKeys: [], keywords: ['pandemic preparedness','pandemic prevention','strategic national stockpile','disease surveillance','biosecurity'] },
      // SCOPE (vaccine_policy): Support science-based vaccination programs and access to vaccines.
      // POLARITY: support = Supports vaccination programs and vaccine access. oppose = Against vaccination programs.
      vaccine_policy: {label: "💉 Vaccination & Vaccine Access", chip: "Support science-based vaccination programs and access to vaccines", cat: "health", stanceKeys: [], keywords: ["vaccine policy", "vaccine policies", "vaccination", "vaccines", "vaccinate", "acip"]},
      health_balance:     { label: '⚖️ Lower Costs, Keep Coverage', chip: 'Lower costs by keeping private insurance while adding a public option to compete', cat: 'health', stanceKeys: ['healthcare'], keywords: ['healthcare','health','cost','prescription','price transparency','coverage','insurance','medical','mental health','reform','affordable','public option'] },
      healthcare_costs:   { label: '💵 Lower Healthcare Costs', chip: 'Bring down the price of healthcare, hospital bills and medical care for families', cat: 'health', stanceKeys: ['healthcare'], keywords: ['healthcare costs','health care costs','medical costs','medical bills','hospital prices','hospital bills','price transparency','out-of-pocket','surprise billing','affordable care','cost of care'] },
      // Key batch 12 (Dec 2026); keys only, no position seeded. Added under the owner's Dec 8, 2026 rule.
      // SCOPE (health_price_transparency): federal rules that make hospitals, labs, imaging and surgery centers and health plans publish prices and costs, and that give patients itemized bills and plain explanations of benefits. Bringing the prices themselves down stays on healthcare_costs and health_drug_prices; market-based reform in general (competition, association health plans) stays on healthcare_market; hospital aid and debt collection stay on medical_debt.
      // POLARITY: 'support' = require or strengthen the publishing of prices and billing details. 'oppose' = block, delay or weaken it. No `lean`.
      health_price_transparency: { label: '💲 Health Care Price Transparency', chip: 'Make hospitals, labs and health plans publish their real prices and give patients clear bills', cat: 'health', stanceKeys: [], keywords: ['price transparency','health care price transparency','healthcare price transparency','hospital price transparency','negotiated rates','standard charges','price tags','itemized bill','shoppable services'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (aca_subsidies): the premium tax credits for Affordable Care Act marketplace plans,
      // including the enhanced credits first passed in 2021 (Public Law 117-2,
      // sec. 9661) and extended through 2025 (Public Law 117-169, sec. 12001). A
      // narrower key under Lower Healthcare Costs, same family. The ACA as a whole
      // stays on healthcare / healthcare_market; Medicaid expansion is medicaid.
      // POLARITY: 'support' = extend or widen the credits. 'oppose' = let them lapse or
      // narrow them. No `lean`.
      aca_subsidies: { label: '🧾 ACA Premium Tax Credits', chip: 'Extend the enhanced Affordable Care Act premium tax credits for eligible households buying marketplace plans; Treasury pays the credit straight to their insurer to lower the monthly premium (it does not go to doctors)', cat: 'health', stanceKeys: [], keywords: ['premium tax credit','premium tax credits','aca subsidies','obamacare subsidies','enhanced premium tax credits','marketplace subsidies'] },
      // SCOPE (insurer_subsidy_distortion): the market-distortion side of federal ACA
      // premium subsidies — the concern that sending taxpayer-funded premium subsidies
      // straight to health insurers props up or inflates premiums and distorts the
      // insurance market rather than lowering underlying care costs.
      // POLARITY: 'support' = curb, narrow, or replace insurer-paid premium subsidies
      // to reduce premium inflation and market distortion. 'oppose' = extend or expand
      // insurer-paid premium subsidies. No `lean`, no `parent`.
      insurer_subsidy_distortion: { label: '📉 Insurer Subsidy Market Distortion', chip: 'Curb or reform federal premium subsidies paid straight to health insurers out of concern that they prop up or inflate premiums and distort the insurance market', cat: 'health', stanceKeys: [], keywords: ['insurer subsidies','insurer subsidy','subsidy market distortion','inflate premiums','premium inflation','payments to insurance companies','give money directly to the people','aca subsidy distortion'] },
      // SCOPE (healthcare): whether covered care actually REACHES the patient — who is
      // eligible, what is covered, and the plan procedures between the two. The
      // instruments on file are Medicaid and state wraparound benefits for people with
      // disabilities, telemedicine payment parity, preauthorization response deadlines
      // and disclosure, formulary-switch and long-term-drug continuity protections, an
      // autism diagnosis definition that decides whether an assessment is covered at
      // all, and VA enrolment and presumptions for toxic-exposed veterans.
      //   OUT: price and household cost (healthcare_costs, health_drug_prices), the
      //        market-competition posture (healthcare_market), the blended position
      //        (health_balance), mental health and addiction (health_mental), rural
      //        facilities (health_rural), mandates on a person's own care
      //        (medical_freedom), and the safety net read as a spending question
      //        (gov_services, cut_spending).
      // POLARITY: 'support' = the vote widened eligibility or coverage, or removed a
      // procedural barrier to covered care. 'oppose' = it contracted them — a statutory
      // enrolment freeze and payment-rate suspension triggered by a defined Medicaid
      // shortfall is filed yea_opposes, because a mandatory freeze is a coverage
      // contraction written into statute ahead of time.
      healthcare:         { label: '🏥 Expand Healthcare Access', chip: 'Expand healthcare access and coverage for everyone', cat: 'health', lean: 'D', stanceKeys: ['healthcare'], keywords: ['healthcare','health','medicaid','medicaid expansion','aca','coverage','uninsured','hospital','medical','mental health','insurance','prescription','public health','overdose'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (medicaid): Medicaid and CHIP — federal funding, who qualifies, and state expansion.
      // A narrower key under Expand Healthcare Access, same family. Work
      // requirements stay on safety_net_work_requirements; Medicare is its own key.
      // POLARITY: 'support' = keep or widen Medicaid funding or eligibility. 'oppose' = cut
      // federal Medicaid funding, cap it, or narrow who qualifies. No `lean`.
      medicaid: { label: '🏥 Protect Medicaid', chip: 'Protect and expand Medicaid coverage for low-income families, children, seniors and people with disabilities', cat: 'health', parent: 'healthcare', stanceKeys: [], keywords: ['medicaid','medicaid expansion','medicaid cuts','medicaid funding','children\'s health insurance program'] },
      health_mental:      { label: '🧠 Mental Health & Addiction', chip: 'Expand mental-health care and fight the opioid and fentanyl crisis', cat: 'health', stanceKeys: ['healthcare'], keywords: ['mental health','addiction','opioid','fentanyl','overdose','substance abuse','suicide','behavioral health','recovery','treatment','crisis','drug epidemic','rehabilitation'] },
      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (opioid_crisis): opioid and overdose response — treatment funding, naloxone, prevention and recovery
      // programs. Fentanyl trafficking stays on immig_fentanyl; mental-health care in general
      // stays on health_mental. A narrower key under Mental Health & Addiction, same family.
      // POLARITY: 'support' = fund or widen treatment and overdose response. 'oppose' = cut or block
      // it. No `lean`.
      opioid_crisis: { label: '💊 Opioid Crisis Response', chip: 'Fund treatment, overdose-reversal drugs and prevention to fight the opioid crisis', cat: 'health', parent: 'health_mental', stanceKeys: [], keywords: ['opioid crisis','opioid epidemic','overdose','naloxone','narcan','opioid treatment','overdose deaths'] },
      health_rural:       { label: '🚑 Protect Rural Hospitals', chip: 'Keep rural hospitals, maternity wards and emergency care open and funded', cat: 'health', stanceKeys: ['healthcare'], keywords: ['rural hospital','rural health','critical access','emergency room','ambulance','maternity care','hospital closure','telehealth','rural healthcare','clinic','underserved','provider shortage'] },
      // CIVIC RULES & SAFETY NET KEYS PASS (Nov 2026; keys only — no position is seeded).
      // SCOPE (safety_net_work_requirements): work, training or volunteer hours as a
      // condition of keeping Medicaid or SNAP benefits for adults able to work. Beside
      // Expand Healthcare Access and Cut Federal Spending, replacing neither: votes that
      // file the requirements as spending reductions stay on cut_spending; this key is
      // the requirement itself. POLARITY: 'support' = require the work hours; 'oppose'
      // = against making benefits depend on them. No `lean`.
      safety_net_work_requirements: { label: '📝 Medicaid & SNAP Work Requirements', chip: 'Require adults who are able to work to work, train or volunteer to keep Medicaid or SNAP benefits', cat: 'health', stanceKeys: [], keywords: ['work requirements','medicaid work requirements','snap work requirements','community engagement requirement'] },
      medical_freedom:    { label: '🩺 Medical Freedom', chip: 'Protect personal choice over vaccines and limit government medical mandates', cat: 'health', lean: 'R', stanceKeys: [], keywords: ['medical freedom','vaccine mandate','vaccine choice','informed consent','health freedom','no mandates','medical privacy','personal choice','conscience','natural immunity','bodily autonomy'] },
      // ACCOUNTABILITY STANCES PASS (Nov 2026; db/accountability-stances-2026-11.json).
      // SCOPE (public_health_vs_chemical_liability): whether makers of chemicals and
      // pesticides answer in court for the health harm their products cause — state
      // failure-to-warn suits, federal label preemption, and who pays to clean up
      // forever chemicals. POLARITY: 'support' = keep or widen that liability;
      // 'oppose' = narrow it or shield the industry from it. No `lean`.
      public_health_vs_chemical_liability: { label: '🧪 Chemical & Pesticide Maker Liability', chip: 'Keep chemical and pesticide makers answerable in court for health harm, including state failure-to-warn suits', cat: 'health', stanceKeys: [], keywords: ['chemical company liability','chemical liability','glyphosate','failure to warn','failure-to-warn','passive receiver'] },
      // Key sweep, batch 1 (Dec 2026); key only, no position seeded.
      // SCOPE (pesticide_rules): how pesticides are reviewed, registered and labeled under the federal
      // pesticide law (FIFRA), and whether states, local governments and courts may hold a maker
      // answerable for harm or warnings beyond the federal label. A narrower key under
      // Chemical & Pesticide Maker Liability, same family. Pesticide use surveys, funding lines and
      // veterans' herbicide-exposure benefits are out.
      // POLARITY: 'support' = stricter or timelier federal review, and keeping makers answerable in court
      // (state failure-to-warn claims preserved). 'oppose' = delay or loosen review, or shield makers
      // from those claims. No `lean`.
      pesticide_rules: { label: '🐛 Pesticide Review & Safety Rules', chip: 'Keep strong federal review of pesticides and keep makers answerable in court for the harm they cause', cat: 'health', parent: 'public_health_vs_chemical_liability', stanceKeys: [], keywords: ['pesticide','pesticides','pesticide registration','pesticide review','registration review','fifra','federal insecticide, fungicide','pesticide labeling','pesticide preemption'] },

      // SCOPE (tobacco_nicotine): the rules on selling tobacco and nicotine products —
      // what may be sold (flavour bans, nicotine caps, a federal-market-authorization
      // requirement), who may sell it (permits, permit fees, a product registry), and what
      // happens when they sell it anyway (retailer penalties, criminal penalties). Two
      // instruments in two sessions asked for the same thing and were refused for want of
      // a key: 2024 S.B. 61 (flavour ban, nicotine limit, market-authorization bar,
      // registry) and 2025 S.B. 186 (registry and search provisions, flavoured-product
      // penalties, higher permit fees, amended criminal penalties). Both tighten; neither
      // loosens. The chip states the support direction, so every mapping is coded
      // yea_supports = the vote tightened the rules.
      // OUT of scope, and why the nearby health chips do not cover it: medical_freedom is
      // about government mandates on a person's own medical care, and a flavour ban is a
      // product-market rule, not a mandate on a patient — filing it there would score a
      // vaccine-mandate position off a vape statute, in the wrong direction. health_mental
      // is scoped to mental health and the opioid/fentanyl crisis, healthcare and
      // healthcare_costs are about coverage and price, and cannabis_reform is a different
      // substance under a different statute. Deliberately carries NO `lean`: retail-freedom
      // and youth-protection arguments both run inside the majority party here.
      tobacco_nicotine:   { label: '🚭 Tobacco & Vaping Rules', chip: 'Tighten the rules on selling tobacco, vapes and nicotine products', cat: 'health', stanceKeys: [], keywords: ['tobacco','nicotine','vape','vaping','e-cigarette','electronic cigarette','flavored','flavoured','flavor ban','nicotine limit','tobacco permit','tobacco retailer','product registry','smoking','smoke shop','underage sales'] },
      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (food_safety): rules on what may go into food — artificial dyes, additives, and "generally
      // recognized as safe" loopholes, and school-meal ingredients. Vaccines stay on
      // medical_freedom; nicotine stays on tobacco_nicotine.
      // POLARITY: 'support' = limit or ban them. 'oppose' = keep current rules or block limits. No `lean`.
      food_safety: { label: '🍽 Food Dyes & Additives', chip: 'Limit artificial dyes, additives and ultra-processed ingredients in the food supply', cat: 'health', parent: 'food_drug_safety', stanceKeys: [], keywords: ['food dyes','artificial dyes','food additives','ultra-processed','gras loophole','red 3'] },
      // Key sweep, batch 1 (Dec 2026); key only, no position seeded.
      // SCOPE (food_drug_safety): federal oversight of the food and drug supply as a whole: FDA and USDA
      // food safety funding and inspection, recalls and foodborne illness. Food Dyes & Additives is a
      // narrower child of this key. Drug prices stay on health_drug_prices and tobacco on tobacco_nicotine.
      // POLARITY: 'support' = fund or strengthen federal food and drug safety oversight. 'oppose' = cut or
      // narrow it. No `lean`.
      food_drug_safety: { label: '🥫 Food Safety & FDA Oversight', chip: 'Fund and strengthen federal food and drug safety oversight, including FDA and USDA food inspection', cat: 'health', stanceKeys: [], keywords: ['food safety','food safety inspection','foodborne illness','food recall','food and drug safety','fda funding','fda oversight'] },
      // GMO key (Dec 2026); key only, no position seeded. Added at the owner's request (Dec 11, 2026).
      // SCOPE (gmo_rules): rules for genetically engineered (bioengineered, "GMO") crops, foods and animals sold as food: whether they must be labeled, how their safety is reviewed, and whether states may set labeling rules of their own. Pesticide review stays on pesticide_rules, general food and drug oversight on food_drug_safety, dyes and additives on food_safety. Lab research and defense biotechnology are out.
      // POLARITY: 'support' = require or strengthen labeling and safety review of GMO foods, and keep states free to set their own rules. 'oppose' = loosen or end that labeling or review, or bar states from setting different rules. Same direction as pesticide_rules (support = stricter review, states keep authority) and food_drug_safety (support = stronger oversight). No parent (food_drug_safety is about funding and inspection, so the direction is not clean). No lean.
      // Close call for Colt's OK: H.R. 7567 Sec. 10006 (pilot for moving genetically engineered microorganisms between labs) and Sec. 10213 (Office of Biotechnology Policy) are left off this key: lab organisms are not crops or food, and the office only coordinates.
      gmo_rules: { label: '🧬 GMO Labeling & Safety Rules', chip: 'Require clear labels and strong safety review for genetically engineered (GMO) foods, and keep states free to set their own rules', cat: 'health', stanceKeys: [], keywords: ['gmo','gmos','genetically engineered','genetically modified','bioengineered','bioengineered food','gmo labeling','plant-incorporated protectant','gene edited'] },

      // ── Economy & Jobs ──
      econ_growth:        { label: '📈 Pro-Growth Deregulation', chip: 'Roll back federal business regulations and keep taxes low to spur hiring and investment', cat: 'econ', lean: 'R', stanceKeys: [], keywords: ['economy','economic growth','deregulation','free market','pro-growth','business','investment','industry','jobs','entrepreneur'] },
      // SCOPE (econ_smallbiz): the fixed cost of BEING small — the licence, the permit,
      // the paperwork and the credit line. The instruments on file are a zero net annual
      // regulatory budget at the Small Business Administration, an SBA channel for
      // reporting burdensome federal rules, widened Main Street access to capital,
      // restaurant, venue and disaster-loan relief, and a cosmetology apprenticeship
      // route that lets someone qualify for licensure through supervised work instead of
      // school hours.
      //   OUT: the size of the federal rulebook generally (gov_regulation) and
      //        project-level environmental review (permitting_reform) — both name
      //        occupational licensing and small-business paperwork as OUT of their own
      //        scope, and this is the key they name. Also OUT: business tax rates and
      //        the growth posture (lower_taxes, econ_growth), worker-side rules
      //        (econ_workers), and large-firm accountability (econ_corp_account).
      // POLARITY: 'support' = the vote lowered the licensing, permitting, paperwork or
      // capital cost a small business carries. Where the bill's controlling subject is
      // the regulatory budget rather than small business as such, the weight is held
      // below the primary to say so.
      econ_smallbiz:      { label: '🏪 Help Small Businesses', chip: 'Cut the licensing fees, permits and paperwork that fall hardest on small businesses', cat: 'econ', stanceKeys: [], keywords: ['small business','main street','entrepreneur','startup','licensing','permitting','red tape','paperwork','local business','self-employed','franchise'] },
      // POLARITY FIX (Dec 2026): 'support' = the action imposes or keeps tariffs and trade
      // barriers to defend U.S. industry. S.J.Res. 37 and Oregon v. Trump (1:25-cv-00077) end or
      // challenge tariffs, so they now read yea_opposes here; federal wave F4 had flagged the
      // contradiction. Who may set tariffs is a separate question, held by tariffs_authority.
      // Parent of tariffs_growth and tariffs_china.
      econ_trade:         { label: '🏭 Protect American Jobs', chip: 'Use tariffs and trade rules to defend American manufacturing', cat: 'econ', lean: 'R', stanceKeys: [], keywords: ['trade','tariff','manufacturing','factory','american made','buy american','offshoring','supply chain','industry','china','jobs'] },
      // PARENT (Dec 2026): econ_trade. Its own votes win; with none, a stance here is read
      // against econ_trade's votes, which since the Dec 2026 polarity fix all point one way:
      // a yea that imposes or keeps tariffs supports, a yea that ends them (S.J.Res. 37,
      // Oregon v. Trump) opposes. Who may set tariffs stays on tariffs_authority.
      tariffs_china:      { label: '🇨🇳 Tariffs on China & Unfair Trade', chip: 'Use tariffs to counter China and unfair trade practices and protect American workers', cat: 'econ', parent: 'econ_trade', lean: 'R', stanceKeys: [], keywords: ['tariffs','tariff','china tariffs','china trade','china','trade war','unfair trade','trade deficit','offshoring','decoupling','made in america','protect american jobs'] },
      // ── Tariffs & Trade (the 'tariffs' facet family) ──
      // Modeled on the data-center family above: three flat keys let a record be
      // pro-tariff yet cost- or authority-skeptical at once — the tension is the
      // data, not an editorial caveat. POLARITY: on tariffs_prices and
      // tariffs_authority the chip states the PROTECTIVE / guardrail position, so
      // issueStance:'support' = pro-safeguard, 'oppose' = "impose broad tariffs
      // regardless of household cost / by unilateral executive action", and
      // 'mixed' = "backs tariffs WITH conditions". Every card's issueStance is
      // written relative to its own chip. All three sit under 'econ' so they roll
      // into the Taxes & Economy evidence Category and the Economy core issue.
      // PARENT (Dec 2026): econ_trade. Its own votes win; with none, a stance here is read
      // against econ_trade's votes, which since the Dec 2026 polarity fix all point one way:
      // a yea that imposes or keeps tariffs supports, a yea that ends them (S.J.Res. 37,
      // Oregon v. Trump) opposes. Who may set tariffs stays on tariffs_authority.
      tariffs_growth:     { label: '🏭 Use Tariffs to Protect American Industry', chip: 'Use tariffs to protect American industry and jobs and gain leverage in trade', cat: 'econ', parent: 'econ_trade', lean: 'R', stanceKeys: [], keywords: ['tariff','tariffs','reciprocal tariff','reshoring','reshore','manufacturing','american jobs','factory','trade deficit','leverage','made in america','protect american workers','domestic industry','ieepa','liberation day'] },
      tariffs_prices:     { label: '💵 Shield Households From Tariff Price Increases', chip: 'Cut, exempt or offset tariffs to hold down prices for households and businesses', cat: 'econ', stanceKeys: [], keywords: ['tariff','tariffs','prices','price increase','inflation','cost of living','consumer prices','import costs','tax on consumers','household costs','small business costs','exemptions','carve-out','affordability'] },
      tariffs_authority:  { label: '⚖️ Congress Controls Tariffs', chip: 'Congress must approve or keep control over tariffs', cat: 'econ', stanceKeys: [], keywords: ['tariff','tariffs','trade authority','congressional authority','ieepa','emergency powers','separation of powers','executive power','constitution','article i','delegation','section 122','major questions','rein in tariffs','congressional approval'] },
      econ_balance:       { label: '⚖️ Balanced Prosperity', chip: 'Support business growth but keep worker protections, overtime and benefit rules in place', cat: 'econ', stanceKeys: [], keywords: ['economy','jobs','small business','workers','wage','cost of living','middle class','manufacturing','affordable','growth','opportunity'] },
      econ_workers:       { label: '🛠 Raise Wages & Protect Workers', chip: 'Raise the minimum wage and protect workers from exploitation', cat: 'econ', lean: 'D', stanceKeys: [], keywords: ['worker','workers','wage','minimum wage','union','labor','paid leave','overtime','collective bargaining','cost of living','affordable','middle class','jobs'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (minimum_wage): the federal and state minimum wage, including the tipped minimum wage
      // and whether states may block local increases. A narrower key under Raise
      // Wages & Protect Workers, same family. Unions stay on union_rights.
      // POLARITY: 'support' = raise it. 'oppose' = keep it where it is, freeze it, lower
      // it, or block a local increase. No `lean`.
      minimum_wage: { label: '💵 Raise the Minimum Wage', chip: 'Raise the minimum wage', cat: 'econ', parent: 'econ_workers', stanceKeys: [], keywords: ['minimum wage','raise the wage','living wage','tipped minimum wage','raise the wage act'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (union_rights): organizing and collective bargaining — union elections, first-contract
      // rules, the PRO Act, right-to-work laws, and bargaining rights for public
      // workers. A narrower key under Raise Wages & Protect Workers, same family.
      // Wage floors stay on minimum_wage.
      // POLARITY: 'support' = make organizing or bargaining easier or keep those rights.
      // 'oppose' = right-to-work laws, or ending or narrowing bargaining rights.
      // No `lean`.
      union_rights: { label: '🤝 Union & Bargaining Rights', chip: 'Protect workers’ right to form unions and bargain collectively', cat: 'econ', parent: 'econ_workers', stanceKeys: [], keywords: ['labor union','labor unions','union rights','collective bargaining','pro act','right-to-work','right to work','first contract','card check'] },
      econ_corp_account:  { label: '🏦 Corporate Accountability', chip: 'Use antitrust and anti-price-gouging enforcement to check large corporations', cat: 'econ', lean: 'D', stanceKeys: [], keywords: ['corporate accountability','price gouging','monopoly','antitrust','big corporation','wall street','profiteering','consumer protection','fair competition','executive pay'] },
      // Added Jan 1, 2027 at the owner's request. Canonical definition for stance collection and backfills.
      // SCOPE (corporate_bailouts): taxpayer rescues of corporations, including bank, auto and later industry bailouts, and proposals to bail out companies if a bubble bursts. Support = oppose taxpayer bailouts. Ordinary spending cuts stay on cut_spending; antitrust stays on econ_corp_account.
      // POLARITY: 'support' = oppose taxpayer bailouts of corporations. 'oppose' = support providing those bailouts.
      corporate_bailouts: { label: '🏦 No Taxpayer Bailouts', chip: 'Oppose taxpayer bailouts of corporations', cat: 'econ', stanceKeys: [], keywords: ['bailout','bailouts','bail out','bailing out','bailed out','bail-out','taxpayer bailout','government bailout','too big to fail','corporate bailout','bank bailout','troubled asset relief program'] },
      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (antitrust_big_tech): competition enforcement aimed at the largest technology platforms —
      // lawsuits, breakups and bills that bar self-preferencing. A narrower key under
      // Corporate Accountability, same family. Content rules stay on free_speech.
      // POLARITY: 'support' = enforce or add antitrust limits on them. 'oppose' = block or
      // narrow those limits. No `lean`.
      antitrust_big_tech: { label: '🔍 Big Tech Antitrust', chip: 'Use antitrust law to break up or restrain the largest technology companies', cat: 'econ', parent: 'econ_corp_account', stanceKeys: [], keywords: ['big tech antitrust','antitrust','break up big tech','monopoly','self-preferencing','app store competition'] },
      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (right_to_repair): the right to repair — parts, tools, manuals and software access for farm equipment,
      // phones, cars and other devices. A narrower key under Corporate Accountability, same
      // family.
      // POLARITY: 'support' = require makers to allow and supply repairs. 'oppose' = keep repair limited
      // to the maker. No `lean`.
      right_to_repair: { label: '🔧 Right to Repair', chip: 'Require makers to sell the parts, tools and manuals people need to fix their own devices', cat: 'econ', parent: 'econ_corp_account', stanceKeys: [], keywords: ['right to repair','repair rights','fair repair','farm equipment repair'] },
      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (noncompete_agreements): noncompete agreements — contracts that stop a worker from taking a job with a
      // competitor. A narrower key under Raise Wages & Protect Workers, same family.
      // POLARITY: 'support' = ban or sharply limit noncompetes. 'oppose' = keep them or block the rule.
      // No `lean`.
      noncompete_agreements: { label: '✍️ Noncompete Agreements', chip: 'Ban or sharply limit noncompete agreements that keep workers from changing jobs', cat: 'econ', parent: 'econ_workers', stanceKeys: [], keywords: ['noncompete','non-compete','noncompete agreements','workforce mobility'] },
      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (gig_worker_rights): gig and app-based workers — whether drivers and delivery workers count as employees
      // with minimum pay and benefits. A narrower key under Raise Wages & Protect Workers,
      // same family.
      // POLARITY: 'support' = treat gig workers as employees or give them protections. 'oppose' = keep them
      // as independent contractors. No `lean`.
      gig_worker_rights: { label: '🚗 Gig Worker Rights', chip: 'Give gig and app-based workers employee protections and benefits', cat: 'econ', parent: 'econ_workers', stanceKeys: [], keywords: ['gig workers','gig economy','independent contractor','worker classification','rideshare drivers'] },
      // SCOPE (rural_ag), argued out September 2026. This key shipped as a one-line
      // entry with no boundary, and two federal waves refused to USE it in writing for
      // exactly that reason: F9 declined H.Amdt. 202 and H.Amdt. 207 on it ("rural_ag
      // has no argued-out scope note either"), and F3 refused it on a keyword collision
      // with the literal string 'rural broadband' in the list below. Those refusals
      // stand. What follows is the boundary they were missing, read off the instruments
      // already mapped here rather than off the label.
      //   THE INSTRUMENTS ON FILE, which are what the boundary is drawn from: the 2026
      //   farm bill (H.R. 7567 — commodity programs, crop insurance and reference prices
      //   for producers), Utah S.B. 269 (access to the data, software and parts needed to
      //   repair agricultural equipment), Utah H.B. 187 (a veterinary-licensure exemption
      //   for bovine pregnancy testing, an operating cost carried by producers), Utah
      //   H.B. 371 (the LeRay McAllister Working Farm and Ranch Fund and county rollback
      //   revenue pointed at keeping working farms in production), Utah S.B. 113 (local
      //   ordinances barred from prohibiting an animal enterprise or a working animal),
      //   and Utah H.B. 114 (livestock theft, filed secondary because the mechanism is
      //   criminal-defence law).
      //   IN:  the operating economics of farming and ranching as a business — commodity
      //        programmes, crop insurance and reference prices, the cost and legality of
      //        running a herd or repairing the equipment, working-farm and working-animal
      //        land kept in production, and farm and ranch water rights, which the
      //        private-property and water-conservation comments in this file both send
      //        here by name.
      //   OUT: rural broadband and rural infrastructure as public works (broadband,
      //        infrastructure). The keyword list below carries the phrase and a keyword
      //        match is not a mapping — that is F3's refusal in one line. Also OUT: an
      //        emissions rule that happens to name farm equipment (climate_action, whose
      //        written boundary is emissions, and whose own refusal says the commodity the
      //        equipment is used on is not the subject); reducing or pricing water DEMAND
      //        (water) and building water SUPPLY (water_storage); a data centre's
      //        agricultural water purchases (datacenter_water); what a government may take
      //        from a parcel (property_rights); rural health facilities (health_rural);
      //        and the all-of-the-above stewardship framing (enviro_balance).
      // POLARITY: 'support' = the vote favoured the working farm or ranch — funded it, cut
      // a cost it carries, or removed a restriction on it. 'oppose' = it ran the other
      // way. Every instrument on file to date is coded yea_supports; nothing here promises
      // the next one will be.
      rural_ag:           { label: '🌾 Farmers & Rural Communities', chip: 'Support family farms, ranchers and rural communities with fair prices and access', cat: 'econ', stanceKeys: [], keywords: ['agriculture','farm','farmer','farming','ranch','rancher','rural','crop','livestock','farm bill','rural broadband','rural community','grazing','drought','water right'] },
      // Key sweep, batch 1 (Dec 2026); key only, no position seeded.
      // SCOPE (farm_programs): the farm bill itself and the federal farm programs it renews: commodity
      // programs and reference prices, crop insurance, dairy and disaster aid for producers. A narrower
      // key under Farmers & Rural Communities, same family. Pesticide rules in a farm bill go to
      // pesticide_rules, SNAP to snap_benefits, and farmland ownership to foreign_farmland_ownership.
      // POLARITY: 'support' = renew, fund or expand farm programs. 'oppose' = cut or end them. No `lean`.
      farm_programs: { label: '🌽 Farm Bill & Farm Programs', chip: 'Pass and fund the farm bill: commodity programs, crop insurance and farm support', cat: 'econ', parent: 'rural_ag', stanceKeys: [], keywords: ['farm bill','farm programs','commodity programs','crop insurance','reference prices','agriculture improvement act','price loss coverage','agriculture risk coverage','farm safety net'] },

      // SCOPE (dev_district_finance): the special-purpose district and its money. A single
      // recurring instrument — draw a boundary, seat a board, and let it capture sales-tax
      // and property-tax increment (or levy its own, or issue bonds) to pay for a stadium,
      // a convention centre, a resort zone or a project area. Five instruments across two
      // sessions asked for it and were refused for want of a key: 2024 H.B. 562 (creates
      // the Fairpark Area Investment and Restoration District, new local taxes, privilege
      // tax on state land, impact-fee prohibitions, authority to help build a stadium),
      // 2025 S.B. 336 (Fairpark modifications, a public infrastructure district empowered
      // to levy property taxes and issue bonds), 2025 S.B. 316 (MIDA and development-zone
      // finance, a construction-materials distribution formula, project-area agreements,
      // PID subsidiaries), 2025 S.B. 26 (a convention-centre reinvestment zone capturing
      // state and local sales tax and property-tax increment) and 2025 S.B. 337 (the
      // Beehive Development Agency). Every one of them creates or widens the mechanism;
      // none of them contracts it. The chip states the support direction, so every mapping
      // is coded yea_supports = the vote created or widened a capture district.
      // OUT of scope, and why the nearby chips do not cover it: econ_growth is federal
      // business deregulation and a tax-increment district is the opposite posture — a
      // targeted public subsidy, not a rollback. prop_tax and property_tax are about what
      // a household pays; a PID levy is a new taxing body, and filing it under either
      // would read as "voted for property tax relief". housing_build and housing_support
      // are refused here on purpose: several of these bills carry housing provisions, but
      // the refusal notes recorded that those provisions are tightened and loosened in the
      // same text and are secondary to a financing tool, so a housing key would be reading
      // the title. infrastructure is the built network itself, not the district that
      // finances it. Deliberately carries NO `lean`: stadium and convention-centre finance
      // splits both parties between the deal's boosters and its fiscal critics.
      dev_district_finance: { label: '🏟 Development Districts & Public Financing', chip: 'Create special districts that capture tax revenue to finance stadiums, convention centers and development zones', cat: 'econ', stanceKeys: [], keywords: ['development district','reinvestment zone','tax increment','property tax differential','public infrastructure district','special district','stadium','convention center','fairpark','mida','military installation development authority','project area','resort community','bonding authority','economic development zone'] },

      // ── Infrastructure & Transportation ──
      infrastructure:     { label: '🚧 Rebuild Roads & Bridges', chip: 'Invest in roads, bridges, water systems and the power grid', cat: 'infra', stanceKeys: [], keywords: ['infrastructure','roads','bridges','highway','public works','transportation','grid','power grid','water systems','airport','rebuild','construction'] },
      broadband:          { label: '📶 Universal Broadband', chip: 'Bring fast, affordable internet to rural and underserved communities', cat: 'infra', stanceKeys: [], keywords: ['broadband','internet access','rural broadband','digital divide','connectivity','fiber','high-speed internet','fcc','underserved'] },
      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (net_neutrality): net neutrality — rules that stop internet providers from blocking, slowing or
      // charging extra to prioritize traffic. A separate key: broadband access and tech rules
      // do not settle it.
      // POLARITY: 'support' = keep or restore net neutrality rules. 'oppose' = repeal or block them.
      // No `lean`.
      net_neutrality: { label: '🌐 Net Neutrality', chip: 'Require internet providers to treat all lawful web traffic equally', cat: 'tech', stanceKeys: [], keywords: ['net neutrality','open internet','title ii','paid prioritization','throttling'] },
      // Key sweep batch 2 (Dec 2026); keys only, no position seeded. Added with the owner's OK.
      // SCOPE (daylight_saving_time): the federal rule on daylight saving time: making it permanent, or keeping the clock changes or standard time. State time-zone choices that need no federal change are out.
      // POLARITY: 'support' = make daylight saving time permanent. 'oppose' = keep the clock changes or move to permanent standard time. No `lean`. Added with the owner's OK (Dec 11, 2026): one bill, no left-right pole, but the two ends can be named.
      daylight_saving_time: { label: '🕐 Permanent Daylight Saving Time', chip: 'Make daylight saving time permanent and end the twice-a-year clock changes', cat: 'econ', stanceKeys: [], keywords: ['daylight saving time','daylight savings time','sunshine protection act','permanent daylight time','clock change','spring forward'] },
      // Key sweep batch 2 (Dec 2026); keys only, no position seeded. Added with the owner's OK.
      // SCOPE (travel_tourism): federal programs that promote, fund or ease travel and tourism. Border and visa rules stay on immigration keys; airport and air-safety funding stays on infrastructure.
      // POLARITY: 'support' = promote, fund or ease travel and tourism. 'oppose' = cut or end those programs. No `lean`. Weak key, kept by the owner's Dec 8, 2026 rule that one-bill keys are fine.
      travel_tourism: { label: '✈️ Travel & Tourism', chip: 'Promote and ease travel and tourism to and within the United States', cat: 'econ', stanceKeys: [], keywords: ['tourism','travel promotion','visit america','tsa lanes','family travel','travel and tourism','music tourism'] },
      // Key sweep batch 2 (Dec 2026); keys only, no position seeded. Added with the owner's OK.
      // SCOPE (financial_regulation): the rules on banks, securities firms and insurers: capital, supervision, mergers and thresholds. Crypto stays on crypto_cbdc, consumer finance on econ_corp_account, and housing finance on the housing keys.
      // POLARITY: 'support' = ease, tailor or lighten bank and financial-firm rules. 'oppose' = tighten them. A bill with no easing or tightening (an insurance backstop, a fraud-delay rule) is tag-only. No `lean`.
      financial_regulation: { label: '🏦 Bank & Financial Rules', chip: 'Ease and tailor the rules on banks and other financial firms', cat: 'econ', stanceKeys: [], keywords: ['bank regulation','community banks','bank mergers','capital requirements','financial regulation','bank rules','dodd-frank','securities rules','insurance regulation'] },
      // SCOPE (transit): moving people without a car, and the money that pays for it.
      // The instruments on file are local option sales and use tax revenue opened to
      // transit capital and to public transit innovation grants, a Transit Access Pass
      // for Students pilot, ridership and expenditure reporting by a large transit
      // district, station-area and connectivity planning, retention of department-owned
      // transit property, bicycle-lane protection, and the federal public transportation
      // and passenger rail reauthorisations.
      //   OUT: roads, bridges, water systems and the grid (infrastructure); housing
      //        supply and the affordability terms inside a housing and transit
      //        reinvestment zone (housing, housing_build, housing_support) — a
      //        transit-zone bill whose amendments are about housing terms is filed here
      //        only as a secondary slice; the district that captures the tax increment
      //        (dev_district_finance); and vehicle emission rules (climate_action,
      //        energy_production).
      // POLARITY: 'support' = the vote funded, protected or expanded non-car mobility. A
      // bill that funds nothing and builds nothing sits at the narrow-link floor rather
      // than reading as a service expansion.
      transit:            { label: '🚆 Public Transit & Transportation', chip: 'Expand reliable public transit and modern transportation options', cat: 'infra', lean: 'D', stanceKeys: [], keywords: ['public transit','transit','bus','rail','light rail','commuter','transportation','infrastructure','mobility','high-speed rail'] },

      // ── Water & Environment ──
      // SCOPE (water): the DEMAND side of the water problem — how much is used, by whom,
      // and at what price. Every instrument on file is a conservation measure: water
      // wise landscaping requirements on state facilities and a nonfunctional-turf
      // limit, restrictions on overhead spray irrigation by governmental entities,
      // water-efficient landscaping incentives and conservancy district grants,
      // conservation-based and tiered secondary retail rates made legally defensible,
      // state agency water-use reporting and smart irrigation controllers, conservation
      // outreach through the schools, school energy and water reduction grants, and a
      // water consumption fee that funds water infrastructure. None of them runs the
      // other way, which is why the chip states the conservation direction and every
      // mapping is coded yea_supports.
      //   IN:  reducing, pricing or measuring water DEMAND, and the landscaping,
      //        procurement, rate and disclosure instruments that do it.
      //   OUT: the SUPPLY side — reservoirs, pipelines, recycling and new storage
      //        capacity (water_storage); drinking-water and wastewater systems as
      //        public works (infrastructure); a data centre's cooling water and
      //        agricultural water purchases, which have their own guardrail key
      //        (datacenter_water); and farm and ranch water rights (rural_ag). A vote to
      //        BUILD water supply is not a vote to use less of it, and filing one here
      //        would print it as a conservation record.
      // POLARITY: 'support' = the vote reduced, priced or measured water use. 'oppose' =
      // it removed a conservation requirement or its funding. A conservation outreach or
      // messaging bill sits at the narrow-link floor; the direction is not in question,
      // the size of the measure is.
      water:              { label: '💧 Water Conservation', chip: 'Conserve water and protect rivers and lakes', cat: 'enviro', stanceKeys: [], keywords: ['water','water right','water policy','drought','great salt lake','lake powell','bear river','conservation','colorado river'] },
      // SCOPE (great_salt_lake): the Great Salt Lake itself — lake level, water
      // delivered to the lake, dust from the exposed lakebed, and wildlife that
      // depends on it. A more specific key under Water Conservation, in the same
      // Climate, Energy & Land family. Existing stance cards and evidence stay on
      // `water` until they are re-filed; `great salt lake` remains in water's
      // keywords so current routing is unchanged.
      great_salt_lake:    { label: '🏞️ Great Salt Lake', chip: 'Keep the Great Salt Lake from drying up — water for the lake, dust and wildlife protection', cat: 'enviro', parent: 'water', stanceKeys: [], keywords: ['great salt lake','gsl'] },
      water_storage:      { label: '🚰 Water Storage & Infrastructure', chip: 'Build reservoirs, pipelines and recycling to secure future water supply', cat: 'enviro', stanceKeys: [], keywords: ['water','water storage','reservoir','dam','pipeline','infrastructure','water supply','recycling','water reuse','aquifer','lake powell pipeline','drought','colorado river'] },
      enviro_balance:     { label: '⚖️ Practical Stewardship', chip: 'Protect clean air and water while keeping responsible jobs in farming and energy', cat: 'enviro', stanceKeys: [], keywords: ['conservation','environment','stewardship','clean air','clean water','recreation','balance','wildlife','land','responsible'] },
      // SCOPE (climate_action): programmes, subsidies and rules that cut emissions —
      // and their repeal. The instruments on file are the clean-energy production and
      // investment credits, a home-electrification rebate programme and the act
      // repealing it, the Clean Air Act waivers behind vehicle and truck zero-emission
      // sales mandates and the resolutions revoking them, an appropriation for
      // international climate finance and the amendment striking it, state residential
      // and commercial solar credits and their repeal, new state assessments on wind and
      // solar generation, and emission-reducing equipment credits and procurement.
      //   IN:  whether an emissions-reducing programme, credit, rule or waiver is
      //        created, funded, repealed or taxed.
      //   OUT: how much conventional supply there is (energy_production) and the
      //        all-of-the-above framing (enviro_energy, enviro_balance). The two vehicle
      //        waiver resolutions are filed on BOTH keys in OPPOSITE directions on
      //        purpose: a yea removed a limit on conventional vehicle sales AND rolled
      //        back a state climate rule, and both are true of the same vote. Also OUT:
      //        water conservation (water), public lands (lands_preserve), and how long a
      //        project review takes (permitting_reform).
      // POLARITY: 'support' = the vote created or funded an emissions-reducing
      // programme. 'oppose' = it repealed, defunded or taxed one. A measure whose
      // receipts are directed to some other public purpose is held below the top weight
      // because it is not purely a penalty.
      climate_action:     { label: '🌱 Climate Action & Clean Energy', chip: 'Act on climate and invest in clean energy', cat: 'enviro', lean: 'D', stanceKeys: [], keywords: ['climate','clean energy','renewable','renewables','emissions','carbon','greenhouse','solar','wind','pollution','environment','air quality','conservation','paris agreement','electric vehicle'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (ev_mandates): rules and credits that require or push sales of electric or zero-emission
      // vehicles — California’s Advanced Clean Cars II and Advanced Clean Trucks
      // waivers and the states that follow them, EPA vehicle standards set high
      // enough to need EVs, and EV tax credits. A narrower key under Climate Action
      // & Clean Energy, same family. Charging stations stay on infrastructure.
      // POLARITY: 'support' = keep or add these rules or credits. 'oppose' = repeal them,
      // such as the 2025 resolutions that ended the California waivers. No `lean`.
      ev_mandates: { label: '🔌 Electric-Vehicle Rules & Credits', chip: 'Keep rules and tax credits that push a growing share of new cars and trucks to be electric', cat: 'enviro', parent: 'climate_action', stanceKeys: [], keywords: ['electric vehicle mandate','ev mandate','ev mandates','zero-emission vehicle','advanced clean cars','ev tax credit','clean vehicle credit','gas car ban'] },
      // Key sweep batch 2 (Dec 2026); keys only, no position seeded. Added with the owner's OK.
      // SCOPE (building_appliance_efficiency): energy-efficiency standards, codes and rebates for buildings, homes and appliances. Electric vehicles stay on ev_mandates; power plants and fuels stay on energy_production and nuclear_power.
      // POLARITY: 'support' = set, keep or fund efficiency standards, codes and rebates. 'oppose' = repeal or defund them. Child of climate_action: same direction. No `lean`.
      building_appliance_efficiency: { label: '🏠 Building & Appliance Efficiency Rules', chip: 'Keep energy-efficiency standards and rebates for federal buildings, homes and appliances', cat: 'enviro', parent: 'climate_action', stanceKeys: [], keywords: ['building efficiency','energy efficiency standards','appliance standards','energy codes','home energy rebates','federal building standards','weatherization','building energy codes'] },
      enviro_energy:      { label: '⚡ Energy Independence', chip: 'Use every energy source — gas, nuclear and renewables — to keep power reliable and affordable', cat: 'enviro', lean: 'R', stanceKeys: [], keywords: ['energy','energy independence','nuclear','natural gas','oil','grid','reliable','affordable','all of the above','domestic energy','baseload'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (nuclear_power): nuclear power plants — new reactors, small modular reactors, licensing
      // speed and keeping plants open. Where spent fuel and waste is stored is
      // nuclear_waste_storage. Nuclear weapons are out. Not a child: backers span energy_production and climate_action, and a
      // side here says nothing about oil, gas or renewables.
      // POLARITY: 'support' = build or keep nuclear plants. 'oppose' = phase them out or
      // block new ones. No `lean`.
      nuclear_power: { label: '⚛️ Nuclear Power', chip: 'Build more nuclear power plants, including new small reactors', cat: 'enviro', stanceKeys: [], keywords: ['nuclear power','nuclear energy','nuclear reactor','nuclear reactors','small modular reactor','small modular reactors','advanced nuclear','nuclear plant'] },
      // Batch 10 (Dec 2026); keys only, no position seeded. Added with the owner's OK (Dec 9, 2026).
      // SCOPE (nuclear_waste_storage): where spent nuclear fuel and high-level radioactive waste is stored
      // or buried — consolidated interim storage sites, away-from-reactor storage, and a permanent
      // repository such as Yucca Mountain — and the licenses and funds that decide it. Nuclear power plants
      // stay on nuclear_power; nuclear weapons stay on nuclear_weapons; cleanup of old mine and defense
      // sites stays on mine_cleanup or the bill's own key.
      // POLARITY: 'support' = license, fund or build places to store or dispose of spent nuclear fuel and
      // waste (the same direction as backing nuclear power). 'oppose' = bar those licenses, end a
      // repository proceeding or keep waste off a site. A child of nuclear_power: support here also reads
      // as support for nuclear power. No `lean`.
      nuclear_waste_storage: { label: '🗄️ Nuclear Waste Storage', chip: 'License and build places to store and dispose of spent nuclear fuel and high-level waste', cat: 'enviro', parent: 'nuclear_power', stanceKeys: [], keywords: ['nuclear waste','spent nuclear fuel','spent fuel','high-level radioactive waste','yucca mountain','interim storage','consolidated interim storage','nuclear waste repository','nuclear waste storage'] },
      // SCOPE (energy_production): how much conventional supply and firm generating
      // capacity exists, and how hard it is to retire. The instruments on file are
      // federal lease sales and reopened acreage, pipeline authorisations ratified and
      // removed from judicial review, an emergency declaration directing agencies to use
      // emergency authorities to expedite domestic production and the resolutions
      // terminating it, and a coherent block of state bills: dispatchable-resource state
      // energy policy, cost-recovery terms for proven in-state generation,
      // determinations required before a commission may authorize early retirement of a
      // plant, a state authority to buy a facility slated for decommissioning, a bar on
      // disabling an existing coal unit, and full cost attribution for supplemental
      // resources in an integrated resource plan.
      //   IN:  supply and firm capacity — leasing, drilling, pipelines, nuclear, and
      //        keeping existing thermal generation online.
      //   OUT: emissions programmes and clean-energy subsidies (climate_action) — the
      //        same vehicle waiver resolutions are filed on both keys in opposite
      //        directions, because a yea did both things. Also OUT: the
      //        all-of-the-above framing (enviro_energy), who owns the land it happens on
      //        (lands_energy, lands_local), how long the federal review takes
      //        (permitting_reform), and a data centre's own power and ratepayer
      //        guardrails (datacenter_power).
      // POLARITY: 'support' = the vote expanded conventional supply or kept generation
      // online. 'oppose' = it withdrew an authority or an asset from production —
      // terminating the energy emergency is filed yea_opposes for exactly the authorities
      // the declaration itself is filed yea_supports for, and the polarity of the two
      // rows is required to match in that mirrored way.
      energy_production:  { label: '🛢 Expand Domestic Energy Production', chip: 'Unleash American oil, gas and nuclear to lower energy prices and boost independence', cat: 'enviro', lean: 'R', stanceKeys: [], keywords: ['energy production','domestic energy','drill baby drill','drill','oil','gas','oil gas','oil and gas','natural gas','nuclear energy','nuclear','energy independence','fossil fuels','pipeline','lng'] },
      // Key batch 13 (Dec 2026); key only, no position seeded. Held back from batch 12 and added at the owner's request.
      // SCOPE (grid_reliability): federal rules meant to keep enough steady power on the electric grid to avoid shortfalls and blackouts: reliability assessments, review of rules that could cut supply, priority hookups for plants that can run on demand, notice before power plants retire, and state reliability planning standards. How much oil, gas and nuclear is produced stays on energy_production; building roads, pipes and the grid itself on infrastructure; data center power use on datacenter_power; permitting speed on permitting_reform; utility bill disclosure on gov_transparency.
      // POLARITY: 'support' = add rules or steps meant to keep steady power available (reliability checks, priority hookups for on-demand plants, notice or limits before plants close). 'oppose' = block or roll back those steps. Standalone: support here does not read as support on energy_production. No `lean`.
      grid_reliability: { label: '🔌 Power Grid Reliability', chip: 'Keep enough steady power on the grid to prevent blackouts', cat: 'enviro', stanceKeys: [], keywords: ['grid reliability','reliable power','power grid reliability','blackout','blackouts','resource adequacy','dispatchable power','interconnection queue','plant retirement','power plant retirement','bulk-power system','electric reliability'] },
      // Air quality key (Dec 2026); key only, no position seeded, no bill mapped. Added at the owner's request.
      // SCOPE (air_quality): rules, standards and programs about the pollutants people breathe: soot and fine particles, ozone and smog, nitrogen oxides (NOx), engine and ship emission standards under the Clean Air Act, winter inversions, dust from dry lakebeds, and state air-quality permits and plans. Programs and credits aimed at greenhouse gases and clean energy stay on climate_action; zero-emission vehicle sales rules on ev_mandates; a data center's own pollution guardrails on datacenter_power; lakebed dust as part of saving the Great Salt Lake on great_salt_lake; how long a permit review takes on permitting_reform.
      // POLARITY: 'support' = set, keep or tighten limits on air pollution, or fund steps that cut it. 'oppose' = repeal, cancel, weaken or exempt sources from those limits. Standalone: support here does not read as support on climate_action. No `lean`.
      air_quality: { label: '🌬️ Air Quality', chip: 'Cut air pollution and keep the air clean and safe to breathe', cat: 'enviro', stanceKeys: [], keywords: ['air quality','air pollution','clean air','clean air act','particulate matter','pm2.5','ozone','smog','inversion','inversions','nitrogen oxides','nox','engine emission standards','dust pollution'] },
      // SCOPE (drinking_water): Set and enforce health protections for safe drinking water.
      // POLARITY: support = Supports drinking water protections. oppose = Against drinking water protections.
      drinking_water: {label: "🚰 Safe Drinking Water", chip: "Set and enforce health protections for safe drinking water", cat: "enviro", stanceKeys: [], keywords: ["drinking water", "safe drinking water act", "drinking water standards", "pfas", "lead and copper rule"]},
      // Congressional Accountability key (Dec 16, 2026, PD-339); added at the owner's request. Bills are mapped in migration 20270101001039.
      // SCOPE (congress_accountability): rules on how Congress holds its own members, staff and offices to account: criminal background checks for congressional staff, disclosure of staff ties to and payments from foreign governments, and House or Senate rules that apply checks and standards to Congress itself. Member pay stays on congress_pay; member stock trading and wider ethics and disclosure law on gov_transparency and stock_trading_ban; Congress checking the executive on congress_oversight.
      // POLARITY: 'support' = add, keep or tighten checks, disclosure or rules that apply to Congress, its members or its staff. 'oppose' = drop, loosen or block them. Standalone: support here does not read as support on gov_transparency. No `lean`.
      congress_accountability: { label: '🏛️ Congressional Accountability', chip: 'Hold Congress, its members and its staff to clear checks, disclosure and rules of their own', cat: 'reform', stanceKeys: [], keywords: ['congressional accountability','congress accountability','house rules','rules of the house','house employees','congressional staff','staff background checks','background checks for staff','foreign ties disclosure','payments from foreign governments'] },
      // Trump promise ledger key (Dec 28, 2026).
      // SCOPE (originalist_judges): Whether to appoint federal judges and Supreme Court justices who interpret the Constitution as originally understood, such as justices in the mold of Antonin Scalia.
      // POLARITY: 'support' = appoint such judges. 'oppose' = oppose appointing them. No lean.
      originalist_judges: { label: '📜 Originalist Judges', chip: 'Appoint judges who interpret the Constitution as originally understood', cat: 'reform', stanceKeys: [], keywords: ['originalist','originalism','constitutionalist judges','judicial nominations','justice scalia'] },
      // Prior Authorization Reform key (Dec 16, 2026, PD-339); added at the owner's request. Bills are mapped in migration 20270101001039.
      // SCOPE (prior_auth_reform): rules on how health plans, including Medicare Advantage, Medicaid managed care and private insurers, require approval before they cover care: electronic request systems, decision deadlines, public reporting of approval and denial rates, and limits on denials made by software or artificial intelligence without a clinician's review. Premium tax credits stay on aca_subsidies; the size and benefits of Medicare on medicare; drug prices on health_drug_prices; posting prices on health_price_transparency; general rules for AI on ai_regulation.
      // POLARITY: 'support' = add, keep or tighten rules on how plans use prior authorization (faster decisions, public reporting, clinician review of denials). 'oppose' = repeal, loosen or block those rules. Standalone: support here does not read as support on medicare or healthcare_costs. No `lean`.
      prior_auth_reform: { label: '📋 Prior Authorization Reform', chip: 'Set rules on how health plans use prior authorization, including decision times, public reporting and automated denials', cat: 'health', stanceKeys: [], keywords: ['prior authorization','prior authorizations','prior auth','preauthorization','pre-authorization','electronic prior authorization','automated denials','ai denials','claim denials','medicare advantage prior authorization','step therapy'] },
      // Drug & Vaccine Liability key (Dec 18, 2026); added at the owner's request. Bills are mapped in migration 20270101001051.
      // SCOPE (pharma_liability): federal liability shields, lawsuit immunity, damages caps and state tort preemption covering pharmaceutical, vaccine and medical-product manufacturers, distributors or prescribers (PREP Act, 1986 VICP civil-lawsuit bar, COVID-19 vaccine immunity, FDA-approved medical product liability shields).
      // POLARITY: 'support' = end, repeal or narrow pharmaceutical, vaccine or medical-product liability shields and restore patients' right to sue in court. 'oppose' = preserve, expand or add those liability shields, damages caps or tort preemption. Standalone: support here does not read as support on any other key.
      pharma_liability: { label: '⚖️ Drug & Vaccine Liability', chip: 'End or narrow federal lawsuit shields for pharmaceutical, vaccine and medical-product makers so injured patients can sue in court', cat: 'health', stanceKeys: [], keywords: ['prep act','prep repeal','vaccine liability','vaccine carveout','pharmaceutical liability','drug manufacturer immunity','vicp','vaccine injury compensation','failure to warn','product liability','medical product liability','liable act'] },
      // Trump promise ledger key (Dec 28, 2026).
      // SCOPE (chronic_disease_research): Whether the federal government should investigate and address the causes of rising chronic illness, including chronic childhood illness, autism, autoimmune disorders and obesity.
      // POLARITY: 'support' = fund or launch federal efforts to find and address those causes. 'oppose' = cut or block them. No lean.
      chronic_disease_research: { label: '🧬 Chronic Disease Research', chip: 'Find and address the causes of rising chronic illness', cat: 'health', stanceKeys: [], keywords: ['chronic disease','chronic illness','chronic childhood illness','make america healthy again'] },
      disaster_resilience:{ label: '🔥 Wildfire & Disaster Resilience', chip: 'Prepare for wildfires, floods and droughts and speed up disaster recovery', cat: 'enviro', stanceKeys: [], keywords: ['wildfire','fire','drought','flood','flooding','disaster','fema','emergency','resilience','mitigation','recovery','natural disaster','preparedness'] },
      // SCOPE, deliberately narrow. Split out of gov_regulation (August 2026). The
      // measures under it are a coherent cluster the parent key could not describe:
      // H.R. 3746 (NEPA scope, page and time limits, a lead agency), H.R. 471
      // (expedited review for forest-management projects) and H.R. 1949
      // (consolidates authorisation at FERC) are about how long a federal review of
      // a PROJECT takes and who may challenge it — not about how many rules bind a
      // business. It has a genuine cross-party stance coalition, which is the tell
      // that it is a real axis and not a synonym: Westerman and Graves (R) sit next
      // to Golden (D) and Fedorchak (R) on the same side of it.
      //   IN:  the scope of environmental review; statutory page and deadline limits
      //        on it; lead-agency and one-federal-decision consolidation; the window
      //        in which a completed permit may be sued over.
      //   OUT: whether the project itself is a good idea (energy_production,
      //        climate_action, infrastructure); local zoning and housing approvals
      //        (housing_build); occupational licensing and small-business paperwork
      //        (econ_smallbiz); and the size of the federal rulebook generally
      //        (gov_regulation).
      // POLARITY: 'support' = narrower review and firm deadlines. 'oppose' = keeps
      // the current scope of review and the ability to challenge a permit.
      permitting_reform:  { label: '⏱ Faster Permits & Reviews', chip: 'Speed up federal permits by narrowing environmental review and setting firm deadlines', cat: 'enviro', stanceKeys: [], keywords: ['permitting','permitting reform','permit','nepa','environmental review','environmental impact statement','categorical exclusion','judicial review deadline','lead agency','one federal decision','transmission siting','ferc','project delay','litigation window'] },

      // ── Housing & Cost of Living ──
      // SCOPE (housing): affordability as the whole subject — the cost of building and
      // the cost of buying, taken together, which is where a bill lands when its own
      // general provisions name housing affordability generally as the subject. The
      // instruments on file are additional density authorised in exchange for stated
      // requirements, incentives for owner-occupied affordable housing, moderate income
      // housing plan and reporting duties, a state housing plan, limits on how local
      // land use regulation may treat parking spaces, protection for co-owned homes
      // against land use regulation that singles them out, home ownership promotion and
      // first home investment zones, and the Utah Homes Investment Program and Utah
      // Housing Corporation sunset provisions.
      //   OUT: supply mechanics alone (housing_build) and subsidy and renter protection
      //        alone (housing_support) — a bill that does two of the three carries a
      //        slice on each with different weights rather than one slice here. Also
      //        OUT: the household price basket (cost_living), property tax
      //        (property_tax, prop_tax), first purchase specifically
      //        (housing_first_time), homelessness (homeless), the owner's hand against
      //        government (property_rights), and the district that finances a project
      //        (dev_district_finance).
      // POLARITY: 'support' = the vote lowered the cost to build or to buy. A maintenance
      // bill that keeps an existing instrument workable is weighted deliberately low to
      // say that keeping a zone workable is a smaller thing than creating it.
      housing:            { label: '🏠 Housing Affordability', chip: 'Make housing more affordable by boosting supply and lowering the cost to build and buy', cat: 'housing', stanceKeys: [], keywords: ['housing','housing affordability','affordable housing','home prices','housing cost','cost of housing','housing crisis','housing supply','home ownership','homeownership','rent','mortgage','starter home','zoning','shortage'] },
      // SCOPE (housing_build): SUPPLY mechanics — the regulatory and approval barriers
      // between a parcel and a finished unit. The instruments on file are a widened
      // internal accessory dwelling unit definition with limits on a political
      // subdivision's authority to restrict one, a new subdivision review and approval
      // process, penalties for a subdivision that fails to file its moderate income
      // housing report, caps on parking requirements, a lowered minimum population for
      // incorporating a new town, and the federal Road to Housing Act's Housing Supply
      // Frameworks, Build Now and streamlining titles.
      //   OUT: subsidy, tax credits and renter protection (housing_support), and
      //        affordability as a whole (housing). Also OUT: federal environmental
      //        review of projects (permitting_reform), which names local zoning and
      //        housing approvals as OUT of its own scope and points here; and the
      //        owner's side of the same zoning bill (property_rights).
      // POLARITY: 'support' = the vote reduced what a project must satisfy before it may
      // be built, or paid for units to be built. A bill reaching one requirement and
      // nothing else — parking, and nothing else — is filed as a secondary to say so.
      housing_build:      { label: '🏗 Build More Housing', chip: 'Loosen zoning and permitting so more homes — including apartments — can be built', cat: 'housing', parent: 'housing', stanceKeys: [], keywords: ['housing','home building','zoning','permitting','supply','construction','development','affordable housing','housing cost','red tape','density'] },
      cost_living:        { label: '🛒 Tackle the Cost of Living', chip: 'Make lowering rent, grocery, gas and utility prices the top economic priority', cat: 'housing', stanceKeys: [], keywords: ['cost of living','inflation','affordable','rent','prices','grocery','gas prices','mortgage','family budget','wage','middle class','utilities'] },
      // SCOPE (housing_support): public money for below-market housing, and the renter's
      // position in the landlord-tenant code. The instruments on file are the aggregate
      // state low-income housing tax credit and its pass-through, an annual transfer of
      // liquor sale revenue into the Olene Walker Housing Loan Fund, redevelopment and
      // community development agency authority to fund income targeted housing,
      // pass-through funding agreements for affordable housing investment, Utah Housing
      // Preservation Fund reporting, advance notice before a rent increase takes effect,
      // and notice, lease-termination and ninety-day increase-freeze duties on the new
      // owner of a multifamily building.
      //   OUT: making it cheaper or easier to BUILD (housing_build) and affordability as
      //        a whole (housing) — a bill carrying both a subsidy provision and a
      //        construction provision is filed on each with different weights. Also
      //        OUT: shelter and services (homeless), first purchase
      //        (housing_first_time), and property tax (property_tax).
      // POLARITY: 'support' = the vote funded below-market housing or added a renter
      // protection. A housing clause attached as a condition on a transportation tax is
      // a secondary, because the condition is not the programme.
      housing_support:    { label: '🏘 Affordable Housing & Renters', chip: 'Fund affordable housing and protect renters with assistance and limits on evictions', cat: 'housing', lean: 'D', stanceKeys: [], keywords: ['affordable housing','renter','rent','tenant','housing assistance','homeless','homelessness','public housing','housing voucher','eviction','low-income'] },
      homeless:           { label: '🏕 Fund Homeless Housing and Services', chip: 'Fund housing, shelter and treatment services for people experiencing homelessness', cat: 'housing', stanceKeys: [], keywords: ['homeless','homelessness','unhoused','homeless encampment','encampment','homeless shelter','shelter','housing first','panhandling','vagrancy','transient','street homelessness','tent','mental health','addiction','wraparound services'] },
      property_tax:       { label: '🏡 Lower Property Taxes (Housing)', chip: 'Cap property taxes so families and seniors can afford to stay in their homes', cat: 'housing', parent: 'prop_tax', stanceKeys: [], keywords: ['property tax','property taxes','homeowner','home value','assessment','tax relief','seniors','fixed income','homestead','escrow'] },
      housing_first_time: { label: '🔑 Help First-Time Buyers', chip: 'Help first-time and young buyers afford their first home', cat: 'housing', parent: 'housing', stanceKeys: [], keywords: ['first-time buyer','first time home','down payment','starter home','young families','homeownership','home buyer','first home','american dream','mortgage rate','closing costs'] },
      // Long-Term Mortgages key (Dec 27, 2026); added at the owner's request for
      // Thomas Massie's post criticizing 50-year mortgages.
      // SCOPE (housing_long_term_mortgages): very long mortgage terms, such as 50-year
      // mortgages and other proposals to stretch home loans well past the standard 30 years.
      // Distinct from housing_first_time, which tracks help for first-time and young buyers
      // (down payments, starter homes), and from housing, which tracks affordability as a whole.
      // A narrower key under Housing Affordability, same family.
      // POLARITY: 'support' = offer, back or expand 50-year or other very long mortgage terms.
      // 'oppose' = reject or criticize 50-year or other very long mortgage terms. No `lean`.
      housing_long_term_mortgages: { label: '🏦 Long-Term Mortgages', chip: 'Offer 50-year and other very long-term home mortgages', cat: 'housing', parent: 'housing', stanceKeys: [], keywords: ['50-year mortgage','50 year mortgage','fifty-year mortgage','fifty year mortgage','long-term mortgage','long term mortgage','40-year mortgage','mortgage term','mortgage length'] },

      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (institutional_homebuyers): large investors and corporate landlords buying single-family homes. A separate key:
      // housing supply advocates and affordability advocates can split on this, so it does not
      // share a direction with the housing parent.
      // POLARITY: 'support' = limit or ban large investors from buying homes. 'oppose' = leave the market
      // open to them. No `lean`.
      institutional_homebuyers: { label: '🏘 Big Investors Buying Homes', chip: 'Limit large investors from buying up single-family homes', cat: 'housing', stanceKeys: [], keywords: ['institutional investors','corporate landlords','investors buying homes','wall street landlords'] },

      // ── Criminal Justice & Public Safety ──
      back_police:        { label: '👮 Back Law Enforcement', chip: 'Fund police and impose tougher penalties for violent crime', cat: 'justice', lean: 'R', stanceKeys: [], keywords: ['police','law enforcement','public safety','crime','tough on crime','fund the police','sheriff','violent crime','fentanyl','cartel','border crime','safety'] },
      // SCOPE (tough_on_crime): criminal exposure and time served — what is an offence,
      // at what level, and how long a person or a case stays in the system. The
      // instruments on file are increased penalties for human trafficking for sexual
      // exploitation, mandatory imprisonment for repeat and habitual sex offenders,
      // widened child sexual abuse material definitions with a lowered mental state and
      // the lesser penalty tier removed, rewritten lewdness elements, mandatory jail for
      // certain drug and theft offences committed with specified prior convictions,
      // restricted juvenile nonjudicial adjustment and expungement, and a sentencing
      // enhancement for assault on a referee.
      //   IN:  offence elements, offence levels, mandatory minimums, sentencing
      //        enhancements, and how long a record or a case stays in the formal system.
      //   OUT: funding and backing law enforcement itself (back_police), the
      //        accountability pairing (justice_balance), sentencing reform in the other
      //        direction (justice_reform), cannabis (cannabis_reform), immigration
      //        detention and removal (deportations, border_security), and fentanyl
      //        trafficking sanctions (immig_fentanyl).
      // POLARITY: 'support' = the vote increased exposure to punishment or time in
      // custody. Every instrument on file runs that way, and the rationales say so in
      // those words. A bill that is a single enhancement for one class of victim sits at
      // the narrow-link floor: the link is real, the measure is narrow.
      tough_on_crime:     { label: '🚔 Tough on Crime', chip: 'Crack down on crime with strong policing and tougher sentences for offenders', cat: 'justice', lean: 'R', stanceKeys: [], keywords: ['tough on crime','law and order','crime','violent crime','policing','police','criminal justice','repeat offenders','sentencing','safe streets','retail theft'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (death_penalty): capital punishment — federal and state death sentences, executions and
      // methods, and which crimes qualify. Sentencing in general stays on
      // justice_reform. A narrower key under Tough on Crime, same family.
      // POLARITY: 'support' = keep, use or widen it. 'oppose' = abolish it, pause
      // executions, or narrow it. No `lean`.
      death_penalty: { label: '⚖️ Death Penalty', chip: 'Keep and use the death penalty for the worst crimes', cat: 'justice', parent: 'tough_on_crime', stanceKeys: [], keywords: ['death penalty','capital punishment','death row','death sentence'] },
      justice_balance:    { label: '⚖️ Safe & Fair Justice', chip: 'Fund police while adding training, body cameras and accountability for misconduct', cat: 'justice', stanceKeys: [], keywords: ['public safety','police','criminal justice','reform','accountability','community policing','safer communities','due process','rehabilitation','fair','balanced'] },
      justice_reform:     { label: '🤝 Criminal Justice Reform', chip: 'Reform sentencing and reduce mass incarceration', cat: 'justice', lean: 'D', stanceKeys: [], keywords: ['criminal justice reform','sentencing','incarceration','prison','first step act','bail reform','mass incarceration','reentry','rehabilitation','second chance','clemency','police reform'] },
      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (bail_reform): cash bail — ending or limiting it so pretrial release depends on risk instead of
      // money. A narrower key under Criminal Justice Reform, same family.
      // POLARITY: 'support' = end or limit cash bail. 'oppose' = keep cash bail or roll back bail
      // changes. No `lean`.
      bail_reform: { label: '⚖️ Cash Bail Reform', chip: 'End or limit cash bail so release depends on risk, not money', cat: 'justice', parent: 'justice_reform', stanceKeys: [], keywords: ['cash bail','bail reform','money bail','pretrial release'] },
      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (civil_asset_forfeiture): civil asset forfeiture — police taking cash or property without a criminal conviction.
      // A narrower key under Criminal Justice Reform, same family.
      // POLARITY: 'support' = end or restrict forfeiture without a conviction. 'oppose' = keep it as is.
      // No `lean`.
      civil_asset_forfeiture: { label: '🚓 Civil Asset Forfeiture', chip: 'End or restrict police taking property without a criminal conviction', cat: 'justice', parent: 'justice_reform', stanceKeys: [], keywords: ['civil asset forfeiture','asset forfeiture','equitable sharing','policing for profit'] },
      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (private_prisons): for-profit prisons and detention centers — federal and state contracts with them. A
      // narrower key under Criminal Justice Reform, same family.
      // POLARITY: 'support' = end or phase out private prison and detention contracts. 'oppose' = keep
      // them. No `lean`.
      private_prisons: { label: '🔒 Private Prisons', chip: 'End federal contracts with private prisons and detention centers', cat: 'justice', parent: 'justice_reform', stanceKeys: [], keywords: ['private prisons','for-profit prisons','private detention','prison privatization'] },
      // Trump promise ledger key (Dec 28, 2026).
      // SCOPE (counter_extremism): Whether the federal government should identify and counter radical extremist ideology and radicalization inside the United States, including commissions that explain extremist beliefs and expose networks that support radicalization.
      // POLARITY: 'support' = create or fund such efforts. 'oppose' = end or block them. No lean.
      counter_extremism: { label: '🧭 Countering Radical Extremism', chip: 'Identify and counter radical extremist ideology and radicalization at home', cat: 'justice', stanceKeys: [], keywords: ['radical islam','radicalization','violent extremism','countering violent extremism'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (police_reform): rules on how police use force and answer for misconduct — chokehold and
      // no-knock limits, misconduct databases, body cameras and qualified immunity.
      // Police funding stays on back_police: a member can fund police and back
      // these rules, so this is its own key, not the other side of back_police.
      // justice_balance still states the blend. `police reform` stays in
      // justice_reform's keywords so current routing is unchanged.
      // POLARITY: 'support' = add these rules. 'oppose' = block them or keep qualified
      // immunity as it is. No `lean`.
      police_reform: { label: '🚓 Police Accountability Rules', chip: 'Set national rules for police conduct — limits on chokeholds and no-knock warrants, a misconduct registry and narrower qualified immunity', cat: 'justice', stanceKeys: [], keywords: ['police accountability','qualified immunity','chokehold','chokeholds','no-knock warrant','no-knock warrants','george floyd justice in policing act','police misconduct'] },
      cannabis_reform:    { label: '🌿 Cannabis Reform', chip: 'Legalize or decriminalize cannabis and clear past low-level convictions', cat: 'justice', stanceKeys: [], keywords: ['cannabis','marijuana','legalization','legalize','decriminalize','expunge','expungement','drug policy','hemp','recreational','medical marijuana'] },

      // ── Abortion & Reproductive Rights ──
      pro_life:           { label: '🕊 Pro-Life Protections', chip: 'Protect the unborn and limit abortion', cat: 'repro', lean: 'R', stanceKeys: [], keywords: ['pro-life','pro life','abortion','unborn','life','sanctity of life','heartbeat','dobbs','defund planned parenthood','adoption'] },
      repro_balance:      { label: '⚖️ Limits With Exceptions', chip: 'Allow early-term access with limits and clear exceptions', cat: 'repro', stanceKeys: [], keywords: ['abortion','reproductive','exceptions','rape','incest','life of the mother','viability','state','moderate','common ground','contraception'] },
      pro_choice:         { label: '✊ Protect Reproductive Rights', chip: 'Protect abortion access and reproductive freedom', cat: 'repro', lean: 'D', stanceKeys: [], keywords: ['reproductive rights','abortion rights','pro-choice','pro choice','roe','reproductive freedom','women\'s health','planned parenthood','bodily autonomy','contraception'] },
      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (mifepristone): mifepristone — FDA approval and labeling, telehealth and mail prescribing, and
      // state limits on it. Surgical abortion and other limits stay on pro_life / pro_choice.
      // A narrower key under Protect Reproductive Rights, same family.
      // POLARITY: 'support' = keep it available as the FDA allows. 'oppose' = restrict, pull back
      // or ban it. No `lean`.
      mifepristone: { label: '💊 Abortion Pill Access', chip: 'Keep mifepristone (the abortion pill) available, including by telehealth and mail', cat: 'repro', parent: 'pro_choice', stanceKeys: [], keywords: ['mifepristone','abortion pill','medication abortion','chemical abortion','comstock act'] },
      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (contraception_access): birth control — insurance coverage, over-the-counter sales, Title X funding and the
      // right to contraception. Abortion stays on pro_life / pro_choice / repro_balance. Not a child
      // of pro_choice: people on both sides of abortion back birth-control access, so a side here
      // says nothing about a side there.
      // POLARITY: 'support' = protect or widen access. 'oppose' = limit coverage, funding or sales.
      // No `lean`.
      contraception_access: { label: '🩺 Contraception Access', chip: 'Protect access to birth control, including over-the-counter and insurance coverage', cat: 'repro', stanceKeys: [], keywords: ['contraception','birth control','right to contraception','title x','contraceptive coverage','over-the-counter birth control'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (ivf_access): in vitro fertilization and other fertility treatment — legal protection,
      // insurance coverage and cost. Abortion stays on pro_life / pro_choice /
      // repro_balance. Not a child of either: people on both sides of abortion back
      // IVF, so a side here says nothing about a side there.
      // POLARITY: 'support' = protect or widen access or coverage. 'oppose' = limit IVF or
      // vote down a coverage or access protection. No `lean`.
      ivf_access: { label: '👶 IVF & Fertility Care', chip: 'Protect access to IVF and other fertility treatment, and help families afford it', cat: 'repro', stanceKeys: [], keywords: ['ivf','in vitro fertilization','fertility treatment','fertility treatments','assisted reproductive technology','right to ivf'] },

      // ── Civil Rights & LGBTQ+ ──
      // SCOPE (religious_liberty): room for religious exercise and conscience inside a
      // public institution. The instruments on file are a bar on compelling an employee
      // to communicate or act against a sincerely held religious belief with an
      // accommodation process, a bar on an institution of higher education denying a
      // belief-based student organisation recognition for requiring adherence to its own
      // standards, volunteer chaplains permitted in schools, a school's duties when a
      // student refrains from participating on religious grounds, a broadened prayer and
      // devotional provision, state holy days and a personal preference day to observe
      // one, the Ten Commandments added to a curriculum list, and military chaplain
      // protections enforceable under the Uniform Code of Military Justice.
      //   OUT: equal-treatment law and the balance position (rights_balance),
      //        recognition and anti-discrimination protection (lgbtq_rights) — the two
      //        are scored independently and a bill touching both carries a slice on
      //        each. Also OUT: speech and platform censorship (free_speech), diversity
      //        mandates (end_dei), abortion (pro_life), and parental consent as a
      //        schooling right (edu_parental).
      // POLARITY: 'support' = the vote widened protection for religious exercise or
      // conscience. Every instrument on file runs that way. A single clause sitting
      // beside provisions on another subject is filed as a secondary rather than as the
      // bill's meaning.
      religious_liberty:  { label: '⛪ Religious Liberty Focus', chip: 'Protect religious freedom and conscience rights', cat: 'rights', lean: 'R', stanceKeys: [], keywords: ['religious liberty','religious freedom','faith','conscience','traditional values','first amendment','parental rights','free exercise'] },
      rights_balance:     { label: '⚖️ Equal Treatment for All', chip: 'Protect equal treatment in jobs and housing while protecting religious conscience', cat: 'rights', stanceKeys: [], keywords: ['civil rights','equality','equal treatment','fairness','anti-discrimination','tolerance','respect','liberty','balanced','common ground'] },
      // SCOPE (lgbtq_rights): legal recognition and protection on the basis of sexual
      // orientation and gender identity. Most instruments on file run against the chip's
      // direction, and the mapping reads that off the face of the text rather than off a
      // stated purpose: transition-related hormonal treatment and surgery barred while a
      // person is in state custody, inmate housing assigned by biological sex, a shield
      // for a parent who declines to allow or support a minor's transition, protection
      // for an employee who declines to use a person's stated pronouns, a codified
      // military service ban, TRICARE coverage exclusions, and a sports participation
      // ban at Defense Department schools — against a gestational agreement statute
      // rewritten to stop assuming an opposite-sex marriage, which is a narrow
      // recognition gain.
      //   OUT: religious exercise and conscience (religious_liberty), the
      //        equal-treatment pairing (rights_balance), diversity mandates (end_dei),
      //        and speech (free_speech). Also OUT: parental decision rights over
      //        schooling (edu_parental) — a parental-affirmation shield is filed here
      //        because the protected conduct is defined by refusing a transgender
      //        person's transition, not by parental authority generally.
      // POLARITY: 'support' = the vote added or preserved recognition or protection.
      // 'oppose' = it subtracted one. The direction is read off the operative provision,
      // whatever the bill's stated purpose in enacting it.
      lgbtq_rights:       { label: '🏳️‍🌈 Protect LGBTQ+ Rights', chip: 'Protect LGBTQ+ rights and anti-discrimination laws', cat: 'rights', lean: 'D', stanceKeys: [], keywords: ['lgbtq','lgbt','gay','transgender','marriage equality','respect for marriage','anti-discrimination','equality','civil rights','pride','equal protection'] },
      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (same_sex_marriage): whether same-sex marriages stay legal and recognized — the Respect for Marriage Act,
      // Obergefell and state bans. Other LGBTQ+ questions stay on lgbtq_rights. A narrower key under
      // Protect LGBTQ+ Rights, same family and same direction.
      // POLARITY: 'support' = protect it. 'oppose' = ban or end recognition. No `lean`.
      same_sex_marriage: { label: '💍 Same-Sex Marriage', chip: 'Protect the legal right of same-sex couples to marry', cat: 'rights', parent: 'lgbtq_rights', stanceKeys: [], keywords: ['same-sex marriage','same sex marriage','respect for marriage act','obergefell','marriage equality','gay marriage'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (trans_athletes): who may play on girls’ and women’s teams in school, college and
      // service-academy sports, and the Title IX rules for sports. Other
      // transgender questions (care, military service, documents) stay on
      // lgbtq_rights. A narrower key under Protect LGBTQ+ Rights, same family:
      // lgbtq_rights already counts participation rules.
      // POLARITY: 'support' = let students play on the team that matches their gender
      // identity. 'oppose' = limit girls’ and women’s teams by sex at birth, as the
      // Protection of Women and Girls in Sports Act would. No `lean`.
      trans_athletes: { label: '🏅 Transgender Athletes', chip: 'Let transgender students and athletes compete on teams that match their gender identity', cat: 'rights', parent: 'lgbtq_rights', stanceKeys: [], keywords: ['transgender athletes','transgender athlete','trans athletes','women\'s sports','girls\' sports','protection of women and girls in sports act'] },
      free_speech:        { label: '🗣 Free Speech Protections', chip: 'Protect free speech and limit government and Big Tech censorship', cat: 'rights', stanceKeys: [], keywords: ['free speech','first amendment','censorship','deplatform','viewpoint','expression','speech','big tech censorship','content moderation','silenced'] },
      end_dei:            { label: '🚫 End DEI Programs', chip: 'End diversity, equity and inclusion mandates in government and schools in favor of merit', cat: 'rights', lean: 'R', stanceKeys: [], keywords: ['dei','dei programs','diversity equity inclusion','diversity','equity','inclusion','end dei','anti-dei','anti dei','merit','merit based','meritocracy','affirmative action','colorblind','woke','wokeness','identity politics','critical race theory','crt'] },
      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (english_official_language): declaring English the official language and the rules that follow — federal forms,
      // services and tests. Language-access for voters stays on voting_access.
      // POLARITY: 'support' = make English official. 'oppose' = keep the law as it is or require
      // more languages. No `lean`.
      english_official_language: { label: '🗣 English as the Official Language', chip: 'Make English the official language of the United States', cat: 'rights', stanceKeys: [], keywords: ['official language','english official language','english as the official language','english-only','english first'] },
      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (flag_burning): flag burning and desecration — bills and an amendment to ban it, and executive orders
      // to prosecute it. Not a child of free_speech: backers and opponents cross that key, so a side
      // here says nothing about a side there.
      // POLARITY: 'support' = ban or prosecute it. 'oppose' = protect it as speech. No `lean`.
      flag_burning: { label: '🚩 Flag Burning', chip: 'Make burning the U.S. flag illegal', cat: 'rights', stanceKeys: [], keywords: ['flag burning','burn the flag','flag desecration','flag protection amendment','burning the american flag'] },
      // Trump promise ledger key (Dec 28, 2026).
      // SCOPE (national_monuments_heritage): Whether to honor American history with national monuments, memorials and statues, such as a National Garden of American Heroes, and to keep or restore historic names of national landmarks, such as Mount McKinley.
      // POLARITY: 'support' = build such monuments or restore historic names. 'oppose' = remove them or drop historic names. No lean.
      national_monuments_heritage: { label: '🗿 National Monuments & Heritage', chip: 'Honor American history with national monuments, memorials and historic names', cat: 'rights', stanceKeys: [], keywords: ['national garden of american heroes','national monument','mount mckinley','mount denali','historic names'] },

      // ── Foreign Policy & Defense ──
      // SCOPE (strong_defense): what the armed forces are authorised, funded and
      // equipped to do. The instruments on file are the annual National Defense
      // Authorization Acts and their end strengths, procurement, military construction
      // and Department of Energy national security programmes; the Department of Defense
      // appropriations titles; the CHIPS defense fund and secure semiconductor supply
      // chains; Foreign Intelligence Surveillance Act Title VII reauthorisation as a
      // counterterrorism and counterintelligence tool; a servicemember quality-of-life
      // title; and a fuel supply chain amendment.
      //   OUT: whether CONGRESS must authorise the use of force, which is a who-decides
      //        claim held on both sides of the funding question (war_powers) — the Iran
      //        hostilities resolution is filed here as a secondary yea_opposes because
      //        it withdraws forces from an ongoing engagement, and on war_powers for the
      //        authorisation question, and both readings are true of the one vote. Also
      //        OUT: foreign aid and commitments abroad (america_first_fp), support for
      //        Israel (israel_support), the restraint and alliance postures (restraint,
      //        foreign_balance), and surveillance seen from the other side
      //        (privacy_rights), which carries the mirrored slice on section 702.
      // POLARITY: 'support' = the vote authorised, funded or equipped the armed forces.
      // An authorisation carrying unrelated social-policy riders is weighted below a
      // clean one, because passage is then not a pure posture signal; an appropriations
      // vehicle is weighted below an authorisation because it sets amounts for programmes
      // authorised elsewhere and takes no position on force structure, procurement or
      // posture.
      strong_defense:     { label: '🦅 Peace Through Strength', chip: 'Maintain the strongest military and stand firm abroad', cat: 'foreign', lean: 'R', stanceKeys: [], keywords: ['national defense','military','defense spending','ndaa','peace through strength','national security','armed forces','deterrence','china','adversaries','strong military'] },
      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (cartel_strikes): military action against drug cartels — strikes on boats, designating cartels as terrorist
      // groups, and force on foreign soil. Fentanyl policing at home stays on immig_fentanyl; war-powers
      // votes on a named country stay on that key. Not a child of immig_fentanyl: different family.
      // POLARITY: 'support' = use or authorize military force against cartels. 'oppose' = bar or limit
      // it, or require Congress to approve it. No `lean`.
      cartel_strikes: { label: '🎯 Military Strikes on Cartels', chip: 'Use U.S. military force against drug cartels, including strikes at sea and abroad', cat: 'foreign', stanceKeys: [], keywords: ['cartel strikes','strikes on cartels','boat strikes','cartels as terrorist organizations','narco-terrorist','military force against cartels'] },
      // Trump promise ledger key (Dec 28, 2026).
      // SCOPE (interrogation_policy): Whether the United States should allow harsh interrogation methods, such as waterboarding, for terrorism suspects.
      // POLARITY: 'support' = allow such methods. 'oppose' = ban them. No lean.
      interrogation_policy: { label: '🚨 Harsh Interrogation', chip: 'Allow harsh interrogation methods such as waterboarding for terrorism suspects', cat: 'foreign', stanceKeys: [], keywords: ['waterboarding','enhanced interrogation','harsh interrogation'] },
      // Trump promise ledger key (Dec 28, 2026).
      // SCOPE (syria_policy): Whether to protect Syrian civilians, including by building safe zones for refugees in the region, and how far the United States should be involved in Syria.
      // POLARITY: 'support' = back safe zones and protection for Syrian civilians. 'oppose' = oppose them. No lean.
      syria_policy: { label: '🇸🇾 Syria Policy', chip: 'Protect Syrian civilians, including through safe zones for refugees', cat: 'foreign', stanceKeys: [], keywords: ['syria','syrian refugees','safe zones','safe zone'] },
      // Trump promise ledger key (Dec 28, 2026).
      // SCOPE (cuba_policy): Whether to keep pressure on Cuba's government, including sanctions and limits on travel and business, and reverse openings toward it.
      // POLARITY: 'support' = keep or increase pressure. 'oppose' = ease pressure or open relations. No lean.
      cuba_policy: { label: '🇨🇺 Cuba Policy', chip: 'Keep pressure on Cuba\'s government and reverse openings toward it', cat: 'foreign', stanceKeys: [], keywords: ['cuba','cuban regime','castro regime','cuba sanctions'] },
      // Trump promise ledger key (Dec 28, 2026).
      // SCOPE (guantanamo_detention): Whether to keep the detention center at U.S. Naval Station Guantanamo Bay open for terrorism suspects.
      // POLARITY: 'support' = keep it open. 'oppose' = close it. No lean.
      guantanamo_detention: { label: '⛓️ Guantanamo Bay Detention', chip: 'Keep the Guantanamo Bay detention center open for terrorism suspects', cat: 'foreign', stanceKeys: [], keywords: ['guantanamo','guantanamo bay','gitmo','detention of terrorists'] },
      // Trump promise ledger key (Dec 28, 2026).
      // SCOPE (counterterrorism): Whether to defeat ISIS and other terrorist groups, including plans, international coalitions and efforts to stop terrorists from using the internet to recruit.
      // POLARITY: 'support' = pursue defeating those groups and cutting off recruiting. 'oppose' = pull back from those efforts. No lean.
      counterterrorism: { label: '🎯 Counterterrorism & ISIS', chip: 'Defeat ISIS and other terrorist groups and cut off their recruiting', cat: 'foreign', stanceKeys: [], keywords: ['isis','islamic state','counterterrorism','defeat isis','terrorist recruiting'] },
      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (cybersecurity): defending computer networks — federal systems, power, water and hospitals, incident
      // reporting and information-sharing laws, and CISA funding. Privacy and surveillance stay on
      // privacy_rights.
      // POLARITY: 'support' = fund or require stronger defenses. 'oppose' = cut CISA or the rules. No `lean`.
      cybersecurity: { label: '🔐 Cybersecurity', chip: 'Strengthen cyber defenses for federal systems and critical infrastructure, with reporting rules for attacks', cat: 'foreign', stanceKeys: [], keywords: ['cybersecurity','cyber attack','cyberattack','cisa','ransomware','critical infrastructure','cyber incident reporting'] },
      // Big-bill deep mapping, batch 1A (Dec 2026); keys only, no position seeded. No parent on any of
      // the three: parent borrowing is live, and each can point a different way from strong_defense.
      // SCOPE (military_pay_families): pay and benefits for people serving now and their families — basic,
      // special and incentive pay, the housing allowance and other allowances, leave, survivor benefits,
      // and military child care and family programs. Veterans' benefits after service stay on veterans;
      // civilian child care stays on child_care; troop levels and weapons stay on strong_defense.
      // POLARITY: 'support' = raise, widen or fund this pay and these family programs. 'oppose' = cut,
      // freeze or narrow them. No `lean`.
      military_pay_families: { label: '🎖️ Military Pay & Families', chip: 'Raise pay and allowances for service members and fund child care and support for military families', cat: 'foreign', stanceKeys: [], keywords: ['military pay','troop pay','pay raise for troops','basic allowance for housing','housing allowance','military families','military spouses','military child care','basic needs allowance','service member pay'] },
      // SCOPE (nuclear_weapons): U.S. nuclear forces — missiles, submarines and bombers that carry nuclear
      // weapons, the NNSA nuclear weapons program and stockpile, and nuclear arms control. Nuclear power
      // stays on nuclear_power; Iran's and North Korea's programs stay on those keys.
      // POLARITY: 'support' = build, modernize or fund U.S. nuclear forces. 'oppose' = cut or limit them,
      // or put arms-control limits first. No `lean`.
      nuclear_weapons: { label: '☢️ Nuclear Weapons & Deterrence', chip: 'Keep and modernize U.S. nuclear forces, including new missiles, submarines and the warhead program', cat: 'foreign', stanceKeys: [], keywords: ['nuclear weapons','nuclear deterrent','nuclear deterrence','nuclear triad','sentinel icbm','icbm','nuclear modernization','nnsa','nuclear stockpile','arms control','new start','nuclear arms'] },
      // SCOPE (military_cyber_ai): the military's own cyber forces and its use of artificial intelligence —
      // Cyber Command, cyber mission forces and military AI adoption. Defending federal and private
      // networks, and incident-reporting rules, stay on cybersecurity; AI safety rules for the public
      // stay on ai_regulation.
      // POLARITY: 'support' = build up and fund military cyber forces and military AI. 'oppose' = cut or
      // restrict them. No `lean`.
      military_cyber_ai: { label: '💻 Military Cyber & AI', chip: 'Build up Cyber Command and bring artificial intelligence into the military', cat: 'foreign', stanceKeys: [], keywords: ['cyber command','cybercom','cyber mission force','military ai','defense ai','artificial intelligence in the military','autonomous weapons','pentagon ai'] },
      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (north_korea_policy): U.S. policy toward North Korea — sanctions, missile defense with allies, and talks. Easing
      // sanctions or ending joint drills reads as oppose; talks that keep sanctions read as neither.
      // POLARITY: 'support' = keep or tighten sanctions and deterrence. 'oppose' = ease them. No `lean`.
      north_korea_policy: { label: '🇰🇵 North Korea Pressure', chip: 'Keep sanctions and military deterrence in place against North Korea’s nuclear program', cat: 'foreign', stanceKeys: [], keywords: ['north korea','pyongyang','kim jong un','north korean','dprk','north korea sanctions'] },
      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (military_draft): the Selective Service System and the military draft — keeping, ending or funding draft
      // registration. Extending it to women is read as neither side. Pay, recruiting and troop levels
      // stay on strong_defense.
      // POLARITY: 'support' = keep registration. 'oppose' = end it. No `lean`.
      military_draft: { label: '🪖 Draft Registration', chip: 'Keep Selective Service draft registration in place', cat: 'foreign', stanceKeys: [], keywords: ['selective service','military draft','the draft','draft registration','conscription','register for the draft'] },
      foreign_balance:    { label: '⚖️ Strategic Engagement', chip: 'Keep a strong military but lead through NATO and allied diplomacy, not solo action', cat: 'foreign', stanceKeys: [], keywords: ['foreign policy','diplomacy','alliances','nato','national security','strategic','allies','defense','engagement','statecraft','bipartisan'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (nato_commitment): U.S. membership in NATO and the Article 5 pledge — bills or statements on
      // leaving, the rule that a President may not leave NATO without the Senate
      // or an Act of Congress (FY2024 NDAA, sec. 1250A), and forces kept in Europe
      // for NATO. Pressing allies to spend more is read as neither side. A narrower
      // key under Strategic Engagement, same family. Ukraine aid stays on ukraine_aid.
      // POLARITY: 'support' = stay in and keep the pledge. 'oppose' = leave NATO or cut
      // the pledge. No `lean`.
      nato_commitment: { label: '🛡️ NATO Commitment', chip: 'Stay in NATO and keep the U.S. pledge to defend its allies', cat: 'foreign', parent: 'foreign_balance', stanceKeys: [], keywords: ['nato','north atlantic treaty organization','article 5','nato allies','withdraw from nato'] },
      restraint:          { label: '🕊 Diplomacy & Restraint', chip: 'Prioritize diplomacy and limit foreign military intervention', cat: 'foreign', stanceKeys: [], keywords: ['diplomacy','restraint','end endless wars','foreign aid','intervention','peace','de-escalation','troops home','war powers','negotiation'] },
      // ACCOUNTABILITY STANCES PASS (Nov 2026; db/accountability-stances-2026-11.json).
      // SCOPE (no_new_wars): the pledge itself — that the United States starts no new
      // war. Beside Diplomacy & Restraint and Congress and War Powers, replacing
      // neither. POLARITY: 'support' = makes or holds that pledge. No `lean`.
      no_new_wars:        { label: '🏳 No New Wars', chip: 'Pledge that the United States will start no new wars', cat: 'foreign', stanceKeys: [], keywords: ['no new wars pledge','start no new wars'] },
      america_first:      { label: '🇺🇸 America First', chip: 'Put U.S. interests first and avoid foreign entanglements', cat: 'foreign', lean: 'R', stanceKeys: [], keywords: ['america first','foreign aid','sovereignty','national interest','entanglement','ukraine aid','nation building','trade','tariff','border'] },
      // SCOPE, narrowed August 2026. The old chip bundled three unrelated claims —
      // "put U.S. interests first", "end endless wars" and "rethink foreign aid" —
      // and 'support' therefore meant any one of them. Two members filed 'support'
      // here voted OPPOSITE ways on the same two amendments: on H.Amdt. 235 (bar
      // funds for Israel) one voted yea and the other nay, and on H.Amdt. 252 (bar
      // Ukraine funds) the pattern reversed. Both hold their positions fully, and
      // each read as half-contradicting it. A further seven cards under 'support'
      // were about countering China, which the chip never mentioned. It is now about
      // ONE thing: what the United States funds and commits to abroad.
      //   IN:  foreign aid levels and conditions; funding for a specific partner or
      //        conflict; assessed contributions to multilateral bodies; wind-down of
      //        an open-ended commitment.
      //   OUT: whether CONGRESS must authorise the use of force (war_powers) — that
      //        is a claim about who decides, and it is held by members on both sides
      //        of the aid question; whether to intervene at all (restraint);
      //        countering China and military posture toward adversaries
      //        (strong_defense, tariffs_china); and aid to Israel specifically, which
      //        has carried its own key since July 2026 (israel_support).
      // POLARITY: 'support' = cut, condition or wind down U.S. funding and
      // commitments abroad. 'oppose' = keeps or increases them.
      america_first_fp:   { label: '🌐 America First Foreign Aid & Commitments', chip: 'Cut, condition or wind down U.S. foreign aid and open-ended commitments abroad', cat: 'foreign', lean: 'R', stanceKeys: [], keywords: ['america first','foreign aid','foreign assistance','aid package','supplemental','ukraine aid','nation building','sovereignty','national interest','entanglement','burden sharing','usaid','multilateral contributions','conditions on aid'] },
      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (usaid_foreign_aid): USAID and non-military foreign assistance — closing or merging the agency,
      // rescissions, and cuts to global health and development aid. Military aid stays on the
      // country keys. A narrower key under Cut Foreign Aid, same family and same direction.
      // POLARITY: 'support' = close, cut or fold in the aid. 'oppose' = keep or restore it. No `lean`.
      usaid_foreign_aid: { label: '🌍 USAID & Foreign Aid Cuts', chip: 'Close or cut back USAID and reduce U.S. foreign aid', cat: 'foreign', parent: 'america_first_fp', stanceKeys: [], keywords: ['usaid','foreign aid','foreign assistance','global health aid','rescission foreign aid','state department aid'] },
      // Support for Israel gets its own key because the record already exists and is
      // already being mis-filed. 76 sourced stances in ISSUE_STANCE_DATA mention Israel,
      // and they sit under foreign_balance (43), strong_defense (28), restraint (3) and
      // america_first_fp (2) — four general-posture chips, none of which those statements
      // actually address. A senator who funds Israel's missile defense while pressing for
      // conditions on offensive arms is not thereby endorsing "lead through NATO and
      // allied diplomacy"; a member who votes for the Israel Security Supplemental is not
      // thereby endorsing "maintain the strongest military and stand firm abroad". Filing
      // Israel votes into those buckets moves members' percentages on issues the vote was
      // not about — the identical failure the checks_balances comment below records for
      // democracy_balance and gov_balance. It also collapses a real cross-party split:
      // under foreign_balance, Tlaib and Gottheimer are scored on the same chip that
      // neither of them was talking about.
      // POLARITY: the chip states the SUPPORT direction, so every mapping is coded
      // yea_supports = the vote favoured continued U.S. backing for Israel, and an
      // Official Record % under this key means "this share of their judged votes favoured
      // that backing" — not "this share agreed with a process".
      // Deliberately carries NO `lean`: both the pro-Israel coalition and its critics are
      // cross-party (progressive Democrats and America First Republicans vote together to
      // strike Israel funding), so coding this D or R would be false signal.
      // SCOPE: U.S. support for Israel itself — security assistance, weapons transfers and
      // co-development, sanctions on its adversaries, and floor attempts to cut, block or
      // condition that support. Domestic antisemitism measures are OUT of scope: they are
      // civil-rights and campus-speech questions and belong to rights_balance /
      // free_speech / religious_liberty, and pulling them in here would be the same
      // force-fit in the opposite direction.
      israel_support:     { label: '🇮🇱 Support for Israel', chip: 'Keep backing Israel with U.S. security aid, weapons and sanctions on its adversaries', cat: 'foreign', stanceKeys: [], keywords: ['israel','israeli','pro-israel','u.s.-israel','israel aid','aid to israel','iron dome','david\'s sling','arrow-3','idf','iran','hamas','hezbollah','houthi','gaza','west bank','abraham accords','netanyahu'] },
      // Iran gets its own key because the record already holds acts whose SUBJECT is
      // Iran, and until now they could only be found through their neighbours. Six
      // federal instruments on file are Iran withdrawal resolutions (S.J.Res. 59, 104,
      // 184, 163 and 185 and H.Con.Res. 89), and the executive lane holds the veto of a
      // seventh (S.J. Res. 68, 116th). Every one of them is filed on restraint, and the
      // Senate ones on war_powers and strong_defense too, and every one of those
      // readings stays: this key is ON-AXIS with those four chips, not a replacement
      // for any of them. What it adds is the country, so a reader who asks about Iran
      // is handed the acts that are about Iran and not every row that shares a chip.
      // SCOPE: measures whose own text names Iran as its subject — strikes and
      // hostilities against Iran, sanctions on Iran, the nuclear agreement, and
      // war-powers resolutions directed at hostilities with Iran. A resolution about
      // another theatre (Yemen, Venezuela, Lebanon) or naming no theatre is OUT even
      // when it sits on the same chips, and so is an Israel measure that mentions Iran
      // only as an adversary.
      // NO POLE. The label names a subject, not a proposition, so it sits in
      // _RD_NO_POLE (stance-helpers.js) and the record engine never reads a side on
      // it: "supports Iran" and "opposes Iran" are both claims nobody curated. Each
      // mapping's support_meaning is recorded against the withdrawal the resolution
      // commands (yea = forces out), matching the restraint row on the same act, and
      // is never printed. Carries no `lean`, for the israel_support reason.
      iran_policy:        { label: '🇮🇷 Pressure on Iran’s Government', chip: 'Sanctions, pressure or military action against Iran’s government', cat: 'foreign', stanceKeys: [], keywords: ['iran','iranian','islamic republic of iran','tehran','iran war','iran deal','iran nuclear','nuclear deal','jcpoa','iran sanctions','maximum pressure','irgc','fordow','natanz'] },
      // Ukraine and Yemen, the same shape as Iran: a SUBJECT key per theatre, so a
      // reader who asks about the country is handed the acts about it. ON-AXIS with
      // Congress and War Powers, Diplomacy & Restraint, Peace Through Strength and
      // Iran, and replacing none of them — every act filed here keeps its existing
      // rows, and the country row sits beside them as a secondary.
      // SCOPE, Ukraine: measures whose own text names Ukraine as the subject — aid
      // and supplemental appropriations for Ukraine, a funding bar on Ukraine
      // security assistance, a war-powers or executive act directed at Ukraine. On
      // file: H.R. 8035 (the standalone Ukraine supplemental), H.R. 815 (whose
      // Division B it became) and H.Amdt. 252 (the USAI funding bar). A defense bill
      // or appropriation that merely carries a Ukraine line among hundreds is OUT, and
      // so is the Israel supplemental that was offered as its alternative.
      // SCOPE, Yemen: measures whose own text names Yemen as the subject. On file:
      // the vetoed S.J. Res. 7 (116th). S.J. Res. 68 is Iran and stays on Iran.
      // NO POLE, for the iran_policy reason: both sit in _RD_NO_POLE and no side is
      // ever read on them. No `lean`.
      ukraine_policy:     { label: '🇺🇦 Aid to Ukraine and Sanctions on Russia', chip: 'Aid to Ukraine and sanctions on Russia', cat: 'foreign', stanceKeys: [], keywords: ['ukraine','ukrainian','kyiv','kiev','zelensky','zelenskyy','ukraine aid','aid to ukraine','ukraine security assistance','usai'] },
      // GROUND-TRUTH STATED POSITIONS PASS (Nov 2026). Three directional leaves the
      // stance scorer already reads (DIRECTIONAL_ISSUE_KEYS in
      // netlify/lib/stance-topic-vocab.mjs), registered so the ground-truth records
      // filed on them (db/stance-ground-truth-talarico-cost-of-living.json) can be
      // published as stated positions. Each sits beside its subject key, replacing
      // nothing: Ukraine and Iran stay NO-POLE subjects, Support for Israel stays the
      // umbrella. POLARITY is the leaf's own: 'support' = send further aid to Ukraine;
      // 'support' = Congress must authorize hostilities with Iran; 'support' = keep
      // U.S. military aid and arms sales to Israel. No `lean`.
      // VOTES (Dec 2026): mapped directly, not borrowed. ukraine_policy names a country and
      // carries no pole, so it cannot be a parent here. H.R. 8035 and H.R. 815 (Division B) are
      // yea_supports (a yea sends the aid); H.Amdt. 252 (119th) is yea_opposes (a yea bars
      // Defense funds for Ukraine security assistance). Rows in 20261222000000_vr_key_direction_splits.
      ukraine_aid:        { label: '🇺🇦 Further U.S. Aid to Ukraine', chip: 'Send further U.S. aid to Ukraine (supplemental appropriations, security and economic assistance)', cat: 'foreign', stanceKeys: [], keywords: ['further aid to ukraine','ukraine supplemental appropriations'] },
      iran_hostilities:   { label: '⚔️ Congress Must Authorize Hostilities with Iran', chip: 'Require Congress to authorize U.S. hostilities against Iran, and end hostilities it has not authorized', cat: 'foreign', stanceKeys: [], keywords: ['unauthorized hostilities against iran','hostilities against iran'] },
      israel_military_aid: { label: '🇮🇱 U.S. Military Support for Israel', chip: 'Keep providing U.S. military aid and arms sales to Israel, offensive and defensive alike', cat: 'foreign', parent: 'israel_support', stanceKeys: [], keywords: ['military aid to israel','arms sales to israel'] },
      yemen_policy:       { label: '🇾🇪 Military Action and Pressure Against the Houthis', chip: 'U.S. military action and pressure against the Houthis', cat: 'foreign', stanceKeys: [], keywords: ['yemen','yemeni','sanaa','yemen war','war in yemen'] },
      // Venezuela, the same shape as Iran, Ukraine and Yemen: a SUBJECT key for the
      // country, beside Congress and War Powers, Diplomacy & Restraint, Peace
      // Through Strength, America First and Tariffs & Trade Authority and replacing
      // none of them — every act filed here keeps its existing rows, and the
      // country row sits beside them as a secondary.
      // SCOPE: acts whose own text names Venezuela as the subject. On file: the two
      // Senate war-powers resolutions directed at hostilities within or against
      // Venezuela (S.J.Res. 90 and S.J.Res. 98, 119th), Executive Order 14245
      // (duties on countries that import Venezuelan oil) and Executive Order 14373
      // (Venezuelan oil revenue held in Treasury custody). A war-powers resolution
      // naming no theatre (S.J.Res. 83), a hemisphere-wide cartel proclamation, and
      // any defense or appropriations bill carrying a Venezuela line among many are
      // OUT. NO POLE, for the iran_policy reason: it sits in _RD_NO_POLE and no side
      // is ever read on it. No `lean`.
      venezuela_policy:   { label: '🇻🇪 Pressure on Venezuela’s Government', chip: 'Sanctions, pressure or military action against Venezuela’s government and its institutions, including the state oil company PDVSA, the central bank, the military and state officials, not only Maduro personally', cat: 'foreign', stanceKeys: [], keywords: ['venezuela','venezuelan','caracas','venezuelan oil','maduro'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (china_policy): U.S. policy toward the People’s Republic of China other than tariffs —
      // export controls, investment screening both ways, Chinese purchases of U.S.
      // farmland, apps and networks tied to Beijing, and military deterrence in
      // the Indo-Pacific. Tariffs on Chinese goods stay on tariffs_china (Economy
      // family). Unlike iran_policy or ukraine_policy this key has a side, so it can
      // parent taiwan_support and tiktok_ban.
      // POLARITY: 'support' = tighten those limits or strengthen deterrence. 'oppose' =
      // ease them or favor closer engagement. No `lean`.
      china_policy: { label: '🇨🇳 Countering China', chip: 'Take a firmer line on China’s government — limit its access to U.S. technology, land and investment, and deter it militarily', cat: 'foreign', stanceKeys: [], keywords: ['china policy','chinese communist party','ccp','people\'s republic of china','beijing','export controls','outbound investment','chinese farmland'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (taiwan_support): U.S. security aid, arms sales, training, trade and official ties with
      // Taiwan. A narrower key under Countering China, same family: backing Taiwan
      // is a firmer line toward Beijing.
      // POLARITY: 'support' = more aid, arms or ties. 'oppose' = cut or hold them back.
      // No `lean`.
      taiwan_support: { label: '🇹🇼 Support for Taiwan', chip: 'Back Taiwan with U.S. arms sales, security aid and closer ties to deter an attack', cat: 'foreign', parent: 'china_policy', stanceKeys: [], keywords: ['taiwan','taiwanese','taipei','taiwan relations act','arms sales to taiwan','taiwan strait'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (tiktok_ban): the Protecting Americans from Foreign Adversary Controlled Applications
      // Act (Public Law 118-50, Division H) and its enforcement — a forced sale or
      // a ban for apps controlled by China or another foreign adversary. A narrower
      // key under Countering China, same family. Kids-online rules stay on
      // kids_online_safety.
      // POLARITY: 'support' = require the sale or the ban. 'oppose' = repeal or block
      // that requirement. No `lean`.
      tiktok_ban: { label: '📱 TikTok Sell-or-Ban Law', chip: 'Require TikTok and other apps controlled by foreign adversaries to cut ties with them or be banned in the U.S.', cat: 'foreign', parent: 'china_policy', stanceKeys: [], keywords: ['tiktok ban','ban tiktok','bytedance','foreign adversary controlled applications','divest tiktok'] },
      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (foreign_farmland_ownership): foreign ownership of U.S. farmland and agricultural land, especially by adversary
      // governments. A narrower key under Firmer Line on China, same family.
      // POLARITY: 'support' = limit foreign or adversary-linked farmland ownership. 'oppose' = leave it
      // open. No `lean`.
      foreign_farmland_ownership: { label: '🌾 Foreign Farmland Ownership', chip: 'Limit foreign governments and adversary-linked buyers from owning U.S. farmland', cat: 'foreign', stanceKeys: [], keywords: ['foreign farmland ownership','foreign-owned farmland','chinese farmland','afida','agricultural land foreign'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (russia_sanctions): sanctions, export controls and seizure of frozen state assets aimed at
      // Russia’s government, banks, oil trade and leaders, including penalties on
      // buyers of Russian oil. Aid to Ukraine stays on ukraine_aid. Not a child of
      // ukraine_aid: a member can back sanctions and oppose more aid.
      // POLARITY: 'support' = add or keep sanctions. 'oppose' = lift or ease them. No
      // `lean`.
      russia_sanctions: { label: '🇷🇺 Sanctions on Russia', chip: 'Keep and tighten U.S. sanctions on Russia’s government, banks and oil trade', cat: 'foreign', stanceKeys: [], keywords: ['russia sanctions','sanctions on russia','russian oil','russian sovereign assets','repo act','secondary sanctions'] },
      veterans:           { label: '🎖 Take Care of Veterans', chip: 'Deliver better healthcare, benefits and support for the men and women who served', cat: 'foreign', stanceKeys: [], keywords: ['veteran','veterans','va','veterans affairs','gi bill','servicemember','service member','military families','va health','troops','wounded warrior','military service'] },

      // ── Technology & Privacy ──
      tech_innovation:    { label: '🚀 Innovation & Light Rules', chip: 'Let American tech and AI innovate with minimal red tape', cat: 'tech', lean: 'R', stanceKeys: [], keywords: ['technology','innovation','ai','artificial intelligence','deregulation','tech leadership','startup','crypto','light touch','competitiveness','semiconductor'] },
      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (chips_manufacturing): the CHIPS and Science Act and similar incentives — grants, loans and tax credits for
      // chip plants and other advanced manufacturing. Tariffs stay on the tariffs_* keys; AI
      // rules stay on ai_regulation. Not a child of tech_innovation, whose chip is less regulation:
      // a member can want subsidies and more rules, or neither.
      // POLARITY: 'support' = keep or widen these incentives. 'oppose' = end them or repeal the
      // law. No `lean`.
      chips_manufacturing: { label: '🔧 CHIPS & Factory Incentives', chip: 'Keep public subsidies and tax credits that bring chip and other advanced factories to the U.S.', cat: 'tech', stanceKeys: [], keywords: ['chips act','chips and science act','semiconductor manufacturing','semiconductor','chip plants','advanced manufacturing credit'] },
      crypto_cbdc:        { label: '🪙 Back Private Crypto and Block a Digital Dollar', chip: 'Back private cryptocurrency with clear federal rules and block a government digital dollar', cat: 'tech', stanceKeys: [], keywords: ['digital asset','stablecoin','genius act','clarity act','blockchain','central bank digital currency','cbdc','digital dollar','financial privacy'] },
      // Trump promise ledger key (Dec 28, 2026).
      // SCOPE (bitcoin_crypto_support): Whether to back Bitcoin and other cryptocurrencies and support their adoption, use and mining in the United States, including a strategic Bitcoin reserve. Rules for digital-asset markets and a government digital dollar stay on Cryptocurrency Rules & Digital Dollar.
      // POLARITY: 'support' = back Bitcoin and crypto and support their adoption. 'oppose' = oppose Bitcoin and crypto or work against their adoption. No lean.
      bitcoin_crypto_support: { label: '₿ Bitcoin & Crypto Adoption', chip: 'Back Bitcoin and crypto and support their use and growth in the U.S.', cat: 'tech', parent: 'crypto_cbdc', stanceKeys: [], keywords: ['bitcoin','crypto','cryptocurrency','crypto adoption','bitcoin mining','strategic bitcoin reserve'] },
      tech_balance:       { label: '⚖️ Smart Tech Guardrails', chip: 'Let tech innovate but require data-privacy, online-safety and age-verification rules', cat: 'tech', stanceKeys: ['dataCenters'], keywords: ['technology','ai','guardrails','regulation','innovation','safety','age verification','social media','consumer protection','balanced','modernization'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (ai_regulation): rules on how AI systems are built and used — safety testing, disclosure,
      // deepfake limits and who is liable for harm. A moratorium on state AI laws
      // is read as oppose only when it sets no federal rule in their place. A
      // narrower key under Smart Tech Guardrails, same family. Data centers stay on
      // the datacenter_* keys; AI investment stays on tech_innovation.
      // POLARITY: 'support' = add or keep AI rules. 'oppose' = block or remove them. No
      // `lean`.
      ai_regulation: { label: '🤖 AI Safety Rules', chip: 'Set safety, testing and transparency rules for artificial intelligence', cat: 'tech', parent: 'tech_balance', stanceKeys: [], keywords: ['ai regulation','artificial intelligence regulation','ai safety','ai guardrails','ai moratorium','deepfake','deepfakes'] },
      // Key sweep batch 2 (Dec 2026); keys only, no position seeded. Added with the owner's OK.
      // SCOPE (ai_content_labels): a duty to label or disclose content made or changed by AI — by federal officials or by anyone who owns the content. Election-ad deepfakes stay on ai_deepfakes_elections; takedown of intimate images and other AI safety rules stay on their own keys.
      // POLARITY: 'support' = require labels or disclosure on AI-made content. 'oppose' = reject or repeal such duties. Child of tech_balance: requiring guardrails points the same way. No `lean`.
      ai_content_labels: { label: '🏷 Labels on AI-Made Content', chip: 'Require clear labels on text, images, audio and video made with artificial intelligence', cat: 'tech', parent: 'tech_balance', stanceKeys: [], keywords: ['ai labels','ai-generated content','label ai','ai disclosure','generative ai disclosure','content provenance','watermark','labeled as ai'] },
      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (ai_jobs_automation): jobs lost to AI and automation — layoff notice, retraining and limits on replacing
      // workers. A separate key: backing light AI rules does not settle backing worker
      // protections, and the reverse. General AI safety rules stay on ai_regulation.
      // POLARITY: 'support' = add worker protections or retraining for AI job loss. 'oppose' = say no
      // new rules are needed or block them. No `lean`.
      ai_jobs_automation: { label: '🤖 AI and Jobs', chip: 'Protect workers from AI job losses with notice, retraining and limits on replacing staff', cat: 'econ', stanceKeys: [], keywords: ['ai jobs','automation','ai job loss','ai layoffs','displaced workers'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (kids_online_safety): rules for minors online — the Kids Online Safety Act, COPPA, age checks
      // for apps and sites, social-media limits for minors, and AI chatbots and
      // minors. A narrower key under Smart Tech Guardrails, same family. Adult data
      // privacy stays on privacy_rights; Section 230 is its own key.
      // POLARITY: 'support' = add or keep these duties. 'oppose' = block or remove them.
      // No `lean`.
      kids_online_safety: { label: '🧒 Kids Online Safety', chip: 'Require online platforms to protect children — safer default settings, age checks and parent controls', cat: 'tech', parent: 'tech_balance', stanceKeys: [], keywords: ['kids online safety','kids online safety act','kosa','coppa','children\'s online privacy','age verification','online safety for kids'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (section_230): Section 230 of the Communications Act (47 U.S.C. 230) — bills to repeal,
      // sunset or narrow it. Kids-online rules that leave 230 alone stay on
      // kids_online_safety; government pressure on platforms stays on free_speech.
      // Not a child of either guardrails or free speech: people on every side of
      // those keys want to keep 230 or cut it. `section 230` stays in
      // privacy_rights' keywords so current routing is unchanged.
      // POLARITY: 'support' = keep the shield. 'oppose' = repeal, sunset or narrow it.
      // No `lean`.
      section_230: { label: '🌐 Section 230', chip: 'Keep Section 230’s legal shield, so websites are not treated as the publisher of what their users post', cat: 'tech', stanceKeys: [], keywords: ['section 230','communications decency act','230 protections','liability shield'] },
      // ── Data Centers & Growth (the 'dc' facet family) ──
      // Three flat issue keys let a record be pro-growth yet water/power-skeptical
      // at once — the tension is the data, not an editorial caveat. POLARITY: on
      // datacenter_water and datacenter_power the chip states the PROTECTIVE /
      // guardrail position, so issueStance:'support' = pro-safeguard, 'oppose' =
      // "let them draw/burn/charge freely", and 'mixed' = "backs the project WITH
      // conditions". Every card's issueStance is written relative to its chip.
      datacenter_growth:  { label: '🖥 Data Centers & AI Growth', chip: 'Welcome data-center and AI investment for the jobs, tax base and competitiveness it brings', cat: 'dc', stanceKeys: ['dataCenters'], keywords: ['data center','data centers','datacenter','datacenters','ai data center','ai data centers','ai data','artificial intelligence','server farm','hyperscale','stratos','economic development','jobs','investment','tax revenue','tax base','competitiveness','national security'] },
      datacenter_water:   { label: '💧 Limit Data Center Water Use', chip: 'Require data centers to disclose and limit their water use so local supplies are protected', cat: 'dc', stanceKeys: [], keywords: ['data center','data centers','datacenter','water usage','water use','cooling','closed-loop','closed loop','great salt lake','drought','water right','water rights','ag water','agricultural water','aquifer','dust','air quality','conservation','stratos'] },
      datacenter_power:   { label: '⚡ Make Data Centers Pay for Their Power', chip: 'Make data centers pay for the power and grid upgrades they need so other customers’ bills don’t rise', cat: 'dc', stanceKeys: [], keywords: ['data center','data centers','datacenter','power demand','energy demand','grid','power grid','electricity','natural gas','baseload','nuclear','emissions','air pollution','ratepayers','utility bills','cost shift','off-grid','bring your own power','operation gigawatt','stratos'] },
      // SCOPE (privacy_rights): who may collect, hold, move or act on data about a
      // person. The instruments on file are requirements and remedies before police may
      // use investigative genetic genealogy or a third-party DNA specimen, a bar on a
      // governmental entity using or feeding data into a social credit score, a bar on
      // selling or transferring school employee contact information and on requiring
      // technology on an employee's personal device, age verification and maximum
      // default privacy settings on minors' social media accounts, foreign-adversary
      // restrictions on genetic sequencers and on where sequencing data may be stored, a
      // bar on firearm-specific merchant category codes, a bar on automated speed
      // enforcement camera systems on military installations, and section 702 collection
      // authority.
      //   IN:  collection, retention, transfer, surveillance and use of personal data by
      //        a government, an employer or a platform.
      //   OUT: what a rule should say about a sector as a rulebook question —
      //        gov_regulation names this key as the holder of data and platform duties.
      //        Also OUT: speech and censorship (free_speech), digital assets
      //        (crypto_cbdc), platform competition and consumer finance
      //        (econ_corp_account, tech_balance), and defence authorisation as a posture
      //        question (strong_defense), which carries the mirrored slice on section
      //        702.
      // POLARITY: 'support' = the vote constrained collection or use. 'oppose' = it
      // extended or mandated it — a bill converting a discretionary student directory
      // disclosure into a mandatory one is filed yea_opposes because that is the
      // direction of the operative provision, whatever the purpose in sharing; and a
      // reauthorisation that also repeals abouts collection, adds query approvals and
      // requires audits is held below the top weight because the direction is a NET
      // extension rather than a clean one.
      privacy_rights:     { label: '🔒 Privacy & Big-Tech Accountability', chip: 'Protect personal data and hold Big Tech accountable', cat: 'tech', stanceKeys: [], keywords: ['privacy','data privacy','surveillance','fisa','section 702','big tech','data','section 230','antitrust','consumer protection','encryption','warrant'] },
      // Key sweep batch 2 (Dec 2026); keys only, no position seeded. Added with the owner's OK.
      // SCOPE (fisa_surveillance): the Section 702 power in the Foreign Intelligence Surveillance Act: whether to renew, extend or widen it, or to end or narrow it. Other privacy, data and Big Tech rules stay on privacy_rights.
      // POLARITY: 'support' = renew, extend or widen Section 702. 'oppose' = end it, narrow it or require a warrant. Standalone, not a child of privacy_rights: renewing 702 points the other way. A bill that both renews 702 and adds limits is scored by what a yea keeps alive. No `lean`.
      fisa_surveillance: { label: '🕵️ FISA Section 702 Surveillance', chip: 'Renew and keep FISA Section 702, the foreign-intelligence surveillance power', cat: 'tech', stanceKeys: [], keywords: ['fisa','section 702','foreign intelligence surveillance','warrantless surveillance','702 reauthorization','upstream collection','us person queries'] },

      // ── Elections & Democracy ──
      // Election administration is TWO facets, not one axis. A record can be
      // pro-safeguard and pro-access at the same time (the Utah vote-by-mail
      // position — 24/7 video-surveilled drop boxes, an envelope-ID requirement AND
      // universal mail ballots — is exactly that), or oppose both, or split them. A
      // single blended chip cannot express any of those without editorializing, and
      // democracy_balance's chip ("Require voter ID but keep early voting and mail
      // ballots widely available") forces one composite verdict on members who never
      // took a composite position. So the two facets are keyed separately:
      //   election_security  — safeguards on who votes and how ballots are handled.
      //   voting_access      — how easy it is to register and to cast a ballot.
      // A member may be 'support' on both, 'oppose' on both, or one of each; nothing
      // in the scoring couples them.
      //
      // election_security is a NEW key rather than a reuse of election_integrity or
      // voter_id, for three reasons.
      //   1. "Election integrity" is a movement brand, not a description of a policy.
      //      Its chip narrows the facet to "voter ID and audits", which leaves
      //      chain-of-custody, ballot-handling safeguards and anti-fraud enforcement
      //      with nowhere to go, and it carries lean:'R' — a partisan prior on a
      //      question that draws support across both parties in principle.
      //   2. voter_id names one instrument (photo ID) and then duplicates
      //      election_integrity's keyword list wholesale; every member carrying a
      //      voter_id card also carries an election_integrity card saying the same
      //      thing. A facet key has to be able to hold a chain-of-custody position
      //      that has nothing to do with ID.
      //   3. Both existing keys are already load-bearing on published pages, so they
      //      are left exactly as they are. This is additive: no card is re-keyed, no
      //      lean is changed, no score moves. The older keys keep their cards; new
      //      sourced work lands on the facet keys.
      // POLARITY: the chip states the PRO-SAFEGUARD direction, so issueStance:'support'
      // = backs tighter verification and ballot-handling safeguards, 'oppose' = holds
      // those safeguards are unnecessary or suppressive, 'mixed' = backs safeguards
      // with reservations about a specific mechanism or a federal mandate. An Official
      // Record % under this key means "this share of their judged votes favoured
      // tighter safeguards".
      // Deliberately carries NO `lean`, following israel_support: the coalitions are
      // not clean party blocs — Republicans from universal-mail-ballot states have
      // voted against federal restrictions on mail voting, and audit and
      // chain-of-custody funding passes with cross-party majorities. Coding this R
      // would import election_integrity's prior, which is the thing being avoided.
      // SCOPE: eligibility verification (documentary proof of citizenship, ID),
      // voter-roll maintenance, ballot chain-of-custody and handling rules,
      // post-election audits and audit conditions on election funding, and
      // enforcement against fraud or non-citizen voting. OUT of scope: campaign
      // finance (campaign_finance), redistricting, certification of results and
      // Electoral Count Act questions (checks_balances) — those are not
      // administration of the ballot.
      election_security:  { label: '🔐 Election Security & Ballot Safeguards', chip: 'Verify eligibility and secure how ballots are handled, tracked and audited', cat: 'democracy', parent: 'election_integrity', stanceKeys: ['campaign'], keywords: ['election security','ballot security','chain of custody','ballot handling','proof of citizenship','documentary proof of citizenship','citizenship verification','noncitizen voting','non-citizen voting','voter id','voter identification','photo id','voter roll','voter rolls','list maintenance','post-election audit','risk-limiting audit','audit','signature verification','ballot tracking','drop box security','election funding conditions','voter fraud','election crimes'] },
      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (foreign_election_interference): foreign governments or nationals trying to sway U.S. elections — money, hacking, and
      // online influence campaigns, and bans on foreign money in ballot measures. A narrower
      // key under Election Integrity, same family and same direction.
      // POLARITY: 'support' = add or keep protections. 'oppose' = remove them. No `lean`.
      foreign_election_interference: { label: '🛡 Foreign Election Interference', chip: 'Block foreign money, hacking and influence campaigns aimed at U.S. elections', cat: 'democracy', parent: 'election_integrity', stanceKeys: [], keywords: ['foreign interference','election interference','foreign money in elections','foreign influence','foreign nationals campaign','election hacking'] },
      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (ai_deepfakes_elections): deceptive AI-made video, audio and images in campaigns and elections — bans and
      // labels. A separate key: voter ID and audits (election_integrity) do not settle it.
      // POLARITY: 'support' = ban or label deceptive AI election content. 'oppose' = say such laws
      // go too far or block them. No `lean`.
      ai_deepfakes_elections: { label: '🎭 AI Deepfakes in Elections', chip: 'Ban or require labels on deceptive AI-made videos, audio and images in election ads', cat: 'democracy', stanceKeys: [], keywords: ['deepfakes','ai deepfakes','deceptive ai','ai election ads','ai-generated political ads'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (proof_of_citizenship): documentary proof of citizenship when registering to vote (the SAVE Act
      // and SAVE America Act) and checks of voter rolls against citizenship records.
      // Photo ID at the polls stays on voter_id; non-citizen voting in local
      // elections stays on election_security. A narrower key under Election
      // Integrity, same family. `proof of citizenship` stays in election_security's
      // keywords so current routing is unchanged.
      // POLARITY: 'support' = require documents to register. 'oppose' = keep registration
      // on a sworn statement of citizenship. No `lean`.
      proof_of_citizenship: { label: '🪪 Proof of Citizenship to Register', chip: 'Require documentary proof of U.S. citizenship to register to vote in federal elections', cat: 'democracy', parent: 'election_integrity', stanceKeys: [], keywords: ['proof of citizenship','documentary proof of citizenship','save act','save america act','safeguard american voter eligibility'] },
      election_integrity: { label: '🗳 Election Integrity', chip: 'Secure elections with voter ID and audits', cat: 'democracy', lean: 'R', stanceKeys: ['campaign'], keywords: ['election integrity','voter id','election security','audit','clean elections','citizenship verification','ballot security','fraud','voter rolls'] },
      voter_id:           { label: '🪪 Voter ID & Election Integrity', chip: 'Require photo ID to vote and tighten safeguards against voter fraud', cat: 'democracy', lean: 'R', parent: 'election_integrity', stanceKeys: ['campaign'], keywords: ['voter id','voter identification','photo id','election integrity','voter fraud','ballot security','clean elections','citizenship verification','proof of citizenship'] },
      democracy_balance:  { label: '⚖️ Secure & Accessible Voting', chip: 'Require voter ID but keep early voting and mail ballots widely available', cat: 'democracy', stanceKeys: ['termLimits','campaign'], keywords: ['voting','elections','secure','accessible','bipartisan','term limits','transparency','accountability','reform','campaign finance','redistricting','voter id','mail voting','early voting'] },
      // voting_access IS the ballot_access facet — reused rather than duplicated. Its
      // label is descriptive rather than branded, its scope already covers
      // registration ease, early voting, mail ballots and drop boxes, its keywords
      // already include 'ballot access', and every genuine stated access position in
      // the library already sits here. A second key would fragment that record for no
      // gain.
      // POLARITY: the chip states the PRO-ACCESS direction — issueStance:'support' =
      // backs easier registration and more ways to cast a ballot, 'oppose' = backs
      // narrowing them, 'mixed' = backs access with conditions.
      // This key carries lean:'D' while election_security carries none. No longer a
      // scoring asymmetry — nothing in the match reads `lean` since the party nudge was
      // retired. Left in place as branding-disambiguation data for word-action.js.
      voting_access:      { label: '📩 Expand Voting Access', chip: 'Protect and expand access to the ballot box', cat: 'democracy', lean: 'D', stanceKeys: [], keywords: ['voting rights','voting access','ballot access','mail voting','early voting','automatic registration','john lewis','enfranchise','expand voting','democracy'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (mail_voting): mail and absentee voting — no-excuse absentee voting, all-mail elections,
      // drop boxes, and the deadlines for mailing and counting ballots. ID rules stay
      // on voter_id. A narrower key under Expand Voting Access, same family.
      // POLARITY: 'support' = keep or widen mail voting. 'oppose' = end or narrow it, such
      // as earlier receipt deadlines or fewer drop boxes. No `lean`.
      mail_voting: { label: '📬 Vote by Mail', chip: 'Protect and expand voting by mail and absentee ballots', cat: 'democracy', parent: 'voting_access', stanceKeys: [], keywords: ['mail voting','vote by mail','mail-in ballot','mail-in ballots','mail ballots','absentee ballot','absentee voting','drop boxes'] },
      // CIVIC RULES & SAFETY NET KEYS PASS (Nov 2026; keys only — no position is seeded).
      // SCOPE (redistricting_gerrymandering): who draws congressional and legislative
      // district lines and by what rules — independent or nonpartisan commissions,
      // bans on partisan gerrymanders, and mid-decade redraws. Beside Secure & Accessible
      // Voting and Expand Voting Access, replacing neither: those are about casting a
      // ballot, this is about the map it is counted in. POLARITY: 'support' = take
      // map-drawing away from partisan control; 'oppose' = keep it with the legislature
      // that holds the majority. No `lean`.
      redistricting_gerrymandering: { label: '🧩 Redistricting & Gerrymandering', chip: 'Draw congressional and legislative maps through independent, nonpartisan processes instead of partisan gerrymanders', cat: 'democracy', stanceKeys: [], keywords: ['gerrymandering','gerrymander','independent redistricting commission','mid-decade redistricting'] },
      // More keys pass (Dec 2026); keys only, no position seeded.
      // SCOPE (electoral_college): how the president is chosen — the Electoral College, a national popular
      // vote, the National Popular Vote Interstate Compact, and amendments to
      // abolish it. District maps stay on redistricting_gerrymandering.
      // POLARITY: 'support' = keep it. 'oppose' = abolish it, replace it with a national
      // popular vote, or join the compact. No `lean`.
      electoral_college: { label: '🏛 Electoral College', chip: 'Keep the Electoral College for choosing the president', cat: 'democracy', stanceKeys: [], keywords: ['electoral college','national popular vote','national popular vote interstate compact','popular vote compact'] },
      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (dc_statehood): statehood or full congressional voting rights for the District of Columbia, and
      // bills that override D.C. laws. Not a child of voting_access: a member can back ballot
      // access in states and still oppose statehood.
      // POLARITY: 'support' = admit D.C. as a state. 'oppose' = keep its current status. No `lean`.
      dc_statehood: { label: '🏛 D.C. Statehood', chip: 'Make Washington, D.C. the 51st state, with full representation in Congress', cat: 'democracy', stanceKeys: [], keywords: ['dc statehood','d.c. statehood','washington, d.c. admission act','51st state','district of columbia statehood'] },
      // Key sweep, batch 1 (Dec 2026); key only, no position seeded.
      // SCOPE (dc_home_rule): the District of Columbia's local self-government under the Home Rule Act:
      // bills where Congress repeals that Act, or overrides or rewrites D.C. laws (criminal, voting,
      // immigration). A narrower key under D.C. Statehood, same family. Statehood itself and
      // retrocession stay on dc_statehood.
      // POLARITY: 'support' = leave D.C.'s own laws and its Home Rule Act to D.C.'s elected government.
      // 'oppose' = Congress overriding or repealing them. No `lean`.
      dc_home_rule: { label: '🏛 D.C. Self-Rule (Home Rule)', chip: 'Leave D.C.’s own laws to its elected local government', cat: 'democracy', parent: 'dc_statehood', stanceKeys: [], keywords: ['dc home rule','d.c. home rule','home rule act','district of columbia home rule'] },
      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (puerto_rico_status): whether Puerto Rico becomes a state — admission bills and status votes that list
      // statehood. Independence-only or no-change positions read as oppose. D.C. stays on dc_statehood.
      // POLARITY: 'support' = back statehood for Puerto Rico. 'oppose' = back another status. No
      // `lean`.
      puerto_rico_status: { label: '🇵🇷 Puerto Rico Statehood', chip: 'Admit Puerto Rico as a state if its voters choose it', cat: 'democracy', stanceKeys: [], keywords: ['puerto rico statehood','puerto rico status','puerto rico admission act','51st state','territory status'] },
      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (ranked_choice_voting): ranked-choice and instant-runoff voting — adopting it, or banning it. Primary
      // systems in general and district maps are out (redistricting_gerrymandering).
      // POLARITY: 'support' = allow or adopt it. 'oppose' = ban or limit it. No `lean`.
      ranked_choice_voting: { label: '🔢 Ranked-Choice Voting', chip: 'Let states and cities use ranked-choice voting', cat: 'democracy', stanceKeys: [], keywords: ['ranked choice voting','ranked-choice voting','instant runoff','rcv','ban ranked choice'] },

      // ── Government Reform & Term Limits ──
      term_limits:        { label: '⏳ Term Limits for Congress', chip: 'Set term limits so Congress gets fresh faces instead of career politicians', cat: 'reform', stanceKeys: ['termLimits'], keywords: ['term limit','term limits','career politician','citizen legislator','rotation in office','government reform','accountability','revolving door'] },
      // SCOPE (gov_transparency): what the public is entitled to be told about
      // officeholders, and about the basis on which a decision was made. The instruments
      // on file are preservation and public release of monetary settlement records
      // involving sexual harassment, a bar on Members serving on a for-profit board,
      // conflict-of-interest rules for Members and senior staff, presidential and vice
      // presidential divestment and candidate disclosure, an amendment limiting earmark
      // disclosure, agency publication of the critical factual material relied on in
      // rulemaking and guidance, disclosure of foreign influence in schools as a
      // condition of federal education funding, and posted performance reports for
      // online course providers paid with public money.
      //   OUT: campaign and outside money (campaign_finance), the member stock trading
      //        ban as its own chip (stock_trading_ban), auditing agencies and the
      //        Federal Reserve (audit_spending), term limits (term_limits), the
      //        practical-reform blend (reform_balance), and administration of the ballot
      //        (election_security).
      // POLARITY: 'support' = the vote required more disclosure. 'oppose' = it required
      // less, and the earmark-disclosure limit is filed that way. A disclosure duty
      // covering one programme's provider reports sits at the narrow-link floor rather
      // than reading as a transparency record.
      gov_transparency:   { label: '🔍 Transparency & Anti-Corruption', chip: 'Force more disclosure, ban member stock trading and toughen ethics rules', cat: 'reform', stanceKeys: ['campaign'], keywords: ['transparency','ethics','anti-corruption','disclosure','stock trading','insider trading','accountability','open government','dark money','lobbying','conflict of interest','government reform','swamp'] },
      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (lobbying_revolving_door): the revolving door between Congress, agencies and lobbying — waiting periods and
      // bans on lobbying after leaving office. A narrower key under Transparency &
      // Anti-Corruption, same family.
      // POLARITY: 'support' = longer or lifetime lobbying bans for lawmakers and officials. 'oppose' =
      // keep the current waiting periods or say no change is needed. No `lean`.
      lobbying_revolving_door: { label: '🚪 Lobbying Revolving Door', chip: 'Add longer waiting periods before lawmakers and senior officials can become lobbyists', cat: 'reform', parent: 'gov_transparency', stanceKeys: [], keywords: ['revolving door','lobbying ban','cooling-off period','former members lobbyists'] },
      // More keys pass, batch 3 (Dec 2026); keys only, no position seeded.
      // SCOPE (pardon_power): the president’s power to pardon — limits such as no pardons for family or allies,
      // self-pardons or pardons tied to the president’s own cases. A narrower key under Congress
      // as a Check on the Executive, same family.
      // POLARITY: 'support' = add limits or checks on pardons. 'oppose' = defend the pardon power as it
      // is. No `lean`.
      pardon_power: { label: '📜 Presidential Pardon Power', chip: 'Put new limits on the president’s pardon power', cat: 'reform', parent: 'checks_balances', stanceKeys: [], keywords: ['pardon power','presidential pardons','self-pardon','pardon reform','clemency power'] },
      // ACCOUNTABILITY STANCES PASS (Nov 2026; db/accountability-stances-2026-11.json).
      // SCOPE (epstein_files_transparency): whether the government's files on Jeffrey
      // Epstein are released in full and on time. POLARITY: 'support' = release them;
      // 'oppose' = hold them back or move on from them. No `lean`.
      epstein_files_transparency: { label: '📂 Epstein Files Transparency', chip: 'Release the federal government’s Epstein files in full and on the deadline the law sets', cat: 'reform', stanceKeys: [], keywords: ['epstein files transparency act'] },
      campaign_finance:   { label: '💸 Get Money Out of Politics', chip: 'Limit big money and super-PAC influence over our elections', cat: 'reform', lean: 'D', stanceKeys: ['campaign'], keywords: ['campaign finance','super pac','dark money','citizens united','money in politics','small donor','public financing','lobbying','special interests','election reform','disclosure'] },
      audit_spending:     { label: '🧾 Audit Spending & the Fed', chip: 'Audit federal agencies and the Federal Reserve and root out wasteful spending', cat: 'reform', lean: 'R', stanceKeys: ['audit','debt'], keywords: ['audit','audit the fed','federal reserve','wasteful spending','spending','government efficiency','accountability','deficit','debt','fraud','government waste','improper payments','duplicate programs'] },
      // CIVIC RULES & SAFETY NET KEYS PASS (Nov 2026; keys only — no position is seeded).
      // SCOPE (fed_independence): whether the Federal Reserve sets interest rates free
      // of the President — removal protection for its governors and chair, and
      // pressure on rate decisions. Beside Audit Spending & the Fed, not replacing it:
      // that key is about auditing the Fed's books, this one is about who controls it.
      // POLARITY: 'support' = keep the Fed independent; 'oppose' = give the President
      // more control over it. No `lean`.
      fed_independence: { label: '💱 Federal Reserve Independence', chip: 'Keep the Federal Reserve independent, so presidents cannot fire its governors or dictate interest rates', cat: 'reform', stanceKeys: [], keywords: ['fed independence','federal reserve independence','independent fed'] },
      // END THE FED KEY (Nov 2026; key only — no position is seeded).
      // SCOPE (end_fed): whether the Federal Reserve should exist at all — bills
      // and statements to abolish the Board of Governors and the reserve banks and
      // repeal the Federal Reserve Act. Beside Audit Spending & the Fed, not
      // replacing it: that key is about auditing the Fed's books; this one is
      // about ending it. Not Federal Reserve Independence, which is about who
      // controls the Fed. POLARITY: 'support' = abolish the Fed; 'oppose' = keep
      // it. No `lean`.
      end_fed: { label: '🏦 End the Federal Reserve', chip: 'Abolish the Federal Reserve', cat: 'reform', stanceKeys: [], keywords: ['end the fed','abolish the federal reserve','federal reserve board abolition act'] },
      // SCOPE (cut_spending): taking money back or holding it down, line by line. The
      // instruments on file are a rescission act cancelling unobligated balances already
      // appropriated, budget resolution instructions directing committees to find net
      // spending reductions, account-level reduction amendments, Medicaid and SNAP
      // eligibility and work-requirement tightening recorded as the spending reductions
      // they are, an offset that rescinds enforcement funding to pay for new spending,
      // and a report on a federal payroll reduction as a savings measure.
      //   OUT: the fiscal total and whether the deficit moved (national_debt), auditing
      //        and waste as a process question (audit_spending, gov_waste), the
      //        balanced-budget framing (gov_balance), tax rates (lower_taxes), and what
      //        the money buys (gov_services, public_schools, healthcare) — a Medicaid
      //        title is filed here for the reduction and on the programme's own key for
      //        the contraction, and the reader is shown both.
      // POLARITY: 'support' = the vote cancelled, reduced or held down federal spending.
      // Where the same act's tax title runs the other way on the fiscal total, that is
      // read on its own chip rather than netted out here. A reporting requirement is
      // filed as a secondary and low-weight because it is not a cut.
      cut_spending:       { label: '✂️ Cut Federal Spending & Waste', chip: 'Slash federal spending by cutting waste and shrinking government', cat: 'reform', lean: 'R', stanceKeys: ['debt','audit'], keywords: ['federal spending','cut spending','spending cuts','national debt','government waste','doge','deficit','shrink government','fiscal responsibility','overspending','bloat'] },
      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (federal_workforce_cuts): the size of the federal civil workforce — layoffs, buyouts, hiring freezes and the
      // DOGE effort. Who may be hired or fired by what rules stays on civil_service_control. A
      // narrower key under Cut Spending, same family: shrinking the workforce is a way to cut spending.
      // POLARITY: 'support' = cut the workforce. 'oppose' = keep or restore staffing. No `lean`.
      federal_workforce_cuts: { label: '✂️ Federal Workforce Cuts', chip: 'Shrink the federal workforce through layoffs, buyouts and hiring freezes', cat: 'gov', parent: 'cut_spending', stanceKeys: [], keywords: ['federal workforce','federal employees','federal layoffs','reduction in force','doge layoffs','hiring freeze','deferred resignation','federal workers'] },
      stock_trading_ban:  { label: '🚫 Ban Congressional Stock Trading', chip: 'Ban members of Congress from trading individual stocks while in office', cat: 'reform', stanceKeys: ['campaign'], keywords: ['stock trading','congressional stock','member stock','insider trading','stock act','trading ban','financial conflict','conflict of interest','ban stock','blind trust','self-dealing','transparency'] },
      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (congress_pay): what members of Congress are paid — automatic raises, pay freezes and "No Budget, No
      // Pay" bills. Stock trading stays on stock_trading_ban; term limits on term_limits.
      // POLARITY: 'support' = freeze, limit or dock pay. 'oppose' = allow raises or oppose docking.
      // No `lean`.
      congress_pay: { label: '💰 Congressional Pay', chip: 'Freeze or limit pay raises for members of Congress, and cut their pay if the budget is late', cat: 'reform', stanceKeys: [], keywords: ['congressional pay','pay raise for congress','member pay','no budget no pay','congressional salaries','cola congress'] },
      scotus_reform:      { label: '⚖️ Supreme Court Reform', chip: 'Set an ethics code and term limits for Supreme Court justices', cat: 'reform', stanceKeys: ['termLimits'], keywords: ['supreme court','scotus','judicial','court reform','term limits','justices','ethics code','court ethics','judiciary','high court','recusal'] },
      // More keys pass, batch 2 (Dec 2026); keys only, no position seeded.
      // SCOPE (scotus_ethics): conduct rules for the justices — a binding code, gift and travel disclosure, and
      // recusal. Term limits and court size stay on scotus_reform. A narrower key under
      // Supreme Court Reform, same family and same direction.
      // POLARITY: 'support' = make the rules binding. 'oppose' = keep them voluntary. No `lean`.
      scotus_ethics: { label: '⚖️ Supreme Court Ethics Code', chip: 'Require a binding ethics code, gift limits and recusal rules for Supreme Court justices', cat: 'reform', parent: 'scotus_reform', stanceKeys: [], keywords: ['supreme court ethics','ethics code for justices','justice recusal','scotus ethics','supreme court ethics, recusal, and transparency act','gifts to justices'] },
      reform_balance:     { label: '⚖️ Practical Government Reform', chip: 'Make government work better through common-sense efficiency, ethics and accountability', cat: 'reform', stanceKeys: ['termLimits','campaign'], keywords: ['government reform','efficiency','accountability','bipartisan','good governance','modernize','reform','transparency','ethics','term limits','common sense'] },

      // ── Institutional power ──
      // These keys exist because a large block of real votes — cabinet confirmations,
      // war-powers and tariff-authority resolutions, nationwide-injunction bills,
      // National Guard and state-standing fights — are about WHO decides, not about
      // ballot access or the deficit. Those votes used to be filed under
      // democracy_balance ("Secure & Accessible Voting") and gov_balance ("Balance the
      // Budget"), which moved members' percentages on issues the vote was not about.
      // Deliberately carry no `lean`: both parties invoke institutional limits when
      // they are out of power, so coding any of them as D or R would be false signal.
      //
      // SPLIT, August 2026. There were two keys here, and both were over-broad in the
      // same way: their direction was coherent but their SUBJECT was not, so the
      // verdict on a card could not say which question the cited vote had settled.
      // Under checks_balances, three members whose only stated claim was about the
      // power of the purse were being judged entirely by war-powers and injunction
      // roll calls — 100% off-mechanism — and two whose claim was about oversight had
      // no on-mechanism measure at all. Under states_federal_power, "the state's
      // choice stands" was answering three different questions at once: may a state
      // set its own rule where a federal one exists, may a state sue or enforce
      // against the federal government, and who commands the National Guard.
      // The mechanism is now the key. checks_balances keeps only the general posture,
      // which no single roll call can settle, and states_federal_power keeps only the
      // first of its three questions.
      // POLARITY (all six of the new keys, stated once): 'support' = the claim in the
      // chip; 'oppose' = the executive's side of the same question; 'mixed' = backs
      // some of each. Every one of them is a WHO-DECIDES claim, so a member may hold
      // 'support' on one and 'oppose' on another without inconsistency — that is
      // exactly the distinction the umbrella could not draw.
      //
      // Retained deliberately as the GENERAL key: cards that assert executive power
      // should be checked without naming a mechanism (a "Congress is a co-equal
      // branch" statement, an unresolved posture on holding two offices at once).
      // It has no roll-call mappings and is expected to keep none — a general-posture
      // claim cannot be settled by any single vote, which is why it stays on the
      // receipt-card hold list in receipt-cards.js rather than being unblocked here.
      // Anything with a named mechanism belongs to one of the five keys below it.
      checks_balances:      { label: '⚖️ Congress as a Check on the Executive', chip: 'Keep Congress and the courts as a real check on executive power, whoever is president', cat: 'reform', stanceKeys: [], keywords: ['checks and balances','separation of powers','executive overreach','executive power','co-equal branch','unitary executive','institutional power','constitutional limits','rule of law','advice and consent','confirmation'] },
      // The five mechanism keys. Each carries 'separation of powers' in its keywords
      // so stance-library.js's ⚖️ Checks & Balances hot-topic predicate — which
      // matches on that keyword rather than on `cat`, because `cat` is 'reform' for
      // term limits and court ethics too — picks all of them up.
      war_powers:           { label: '⚔️ Congress and War Powers', chip: 'Require a vote of Congress before U.S. forces are committed to hostilities', cat: 'reform', stanceKeys: [], keywords: ['war powers','war powers resolution','congressional authorization','authorization for use of military force','aumf','declaration of war','hostilities','article i','separation of powers','unauthorized war','commander in chief','privileged resolution'] },
      // Distinct from restraint ("Diplomacy & Restraint"), which is about WHETHER to
      // intervene. Members hold these two independently: several who want the U.S. out
      // of a conflict on the merits also vote against the war-powers resolution, and
      // several institutionalists want the vote taken and would then vote yes.
      judicial_check:       { label: '🧑‍⚖️ Court Orders on the Executive', chip: 'Let federal courts halt unlawful executive action, including nationwide', cat: 'reform', stanceKeys: [], keywords: ['nationwide injunction','universal injunction','judicial review','injunction','court order','judicial power','contempt','equitable relief','district court','judge shopping','judicial impeachment','separation of powers','rule of law'] },
      // SCOPE (special_prosecutor): Appoint a special prosecutor to investigate Hillary Clinton.
      // POLARITY: support = Supports a special prosecutor for Hillary Clinton. oppose = Against a special prosecutor for Hillary Clinton.
      special_prosecutor: {label: "⚖️ Clinton Special Prosecutor", chip: "Appoint a special prosecutor to investigate Hillary Clinton", cat: "reform", stanceKeys: [], keywords: ["special prosecutor for hillary clinton", "investigate hillary clinton", "hillary clinton special prosecutor"]},
      // Distinct from scotus_reform, which is about the ethics and tenure of justices
      // rather than the reach of a court's order against the executive branch.
      power_of_purse:       { label: '🧮 Power of the Purse', chip: 'Require the executive to spend what Congress appropriated instead of withholding or redirecting it', cat: 'reform', stanceKeys: [], keywords: ['power of the purse','impoundment','pocket rescission','rescission','appropriations','apportionment','impoundment control act','withhold funds','funding freeze','reprogramming','transfer authority','antideficiency','separation of powers','gao'] },
      // Key sweep batch 2 (Dec 2026); keys only, no position seeded. Added with the owner's OK.
      // SCOPE (line_item_veto): a line-item veto or expedited-rescission power: the President proposes to cancel single spending or tax items and Congress votes on the cancellation. Whether the executive must spend what Congress appropriated (impoundment, pocket rescissions) stays on power_of_purse.
      // POLARITY: 'support' = give the President a line-item veto or expedited cancellation power. 'oppose' = reject or repeal it. Standalone: a member can back a line-item veto and still back power_of_purse limits on impoundment.
      line_item_veto: { label: '✂️ Line-Item Veto', chip: 'Let the President cancel single items in spending bills, with Congress able to overrule', cat: 'reform', stanceKeys: [], keywords: ['line item veto','line-item veto','legislative line item veto','expedited rescission','cancel spending items','rescission message','special message'] },
      // Key sweep batch 2 (Dec 2026); keys only, no position seeded. Added with the owner's OK.
      // SCOPE (one_subject_rule): a rule that each bill or joint resolution covers one subject, with unrelated provisions void. Line-item vetoes stay on line_item_veto, and shutdown or spending-bill fights stay on government_shutdowns.
      // POLARITY: 'support' = require one subject per bill. 'oppose' = keep omnibus and multi-subject bills allowed. No `lean`.
      one_subject_rule: { label: '1️⃣ One Subject Per Bill', chip: 'Limit each bill to a single subject and strike unrelated add-ons', cat: 'reform', stanceKeys: [], keywords: ['one subject','single subject','single-subject rule','omnibus bills','germane','logrolling','one subject at a time'] },
      // CIVIC RULES & SAFETY NET KEYS PASS (Nov 2026; keys only — no position is seeded).
      // SCOPE (senate_filibuster): the Senate's 60-vote cloture threshold for ending
      // debate on most legislation, and proposals to abolish or carve exceptions out
      // of it. Beside Congress as a Check on the Executive, not replacing it: this is
      // about the Senate's own rules. POLARITY: 'support' = keep the filibuster;
      // 'oppose' = abolish it or carve exceptions out of it. No `lean`.
      senate_filibuster: { label: '🎙 Senate Filibuster', chip: 'Keep the Senate’s 60-vote filibuster rule for passing most legislation', cat: 'reform', stanceKeys: [], keywords: ['filibuster','60-vote threshold','cloture rule','nuclear option'] },
      congress_oversight:   { label: '🕵 Congressional Oversight', chip: 'Make the executive branch answer congressional subpoenas, document requests and testimony', cat: 'reform', stanceKeys: [], keywords: ['congressional oversight','oversight','subpoena','document request','testimony','executive privilege','contempt of congress','inspector general','whistleblower','notification requirement','intelligence oversight','gang of eight','separation of powers'] },
      // Distinct from gov_transparency, which is about disclosure BY members —
      // financial disclosure, stock trading, ethics rules — not about compelling
      // answers FROM the executive branch.
      state_standing:       { label: '🗽 States Suing Washington', chip: 'States may sue the federal government over federal enforcement choices that affect them', cat: 'reform', stanceKeys: [], keywords: ['state standing','cause of action','sue the federal government','state attorney general','judicial review','injunctive relief','federalism','mandamus','enforcement discretion','private right of action','separation of powers'] },
      guard_authority:      { label: '🪖 Keep the National Guard Under the Governor', chip: 'Governors keep command of their National Guard unless the state consents to federal control', cat: 'reform', stanceKeys: [], keywords: ['national guard','title 32','title 10','federalize','governor','commander of the guard','insurrection act','posse comitatus','commandeering','anti-commandeering','printz','state officers','federalism','separation of powers'] },
      // The chip has to be DIRECTIONAL, because the Official Record % under this key
      // is directional: every mapping is coded yea_supports = the vote favoured STATE
      // authority (H.J.Res. 88/89, the California waiver repeal, H.R. 26, H.Amdt. 249/250).
      // An even-handed "draw a clear line between state and federal power" chip reads as
      // agreement with a *process* both preemption hawks and federalism absolutists
      // endorse, so "80%" would look like "80% agreement with drawing a clear line" when
      // the number actually means "80% of their judged votes favoured state authority".
      // SCOPE, narrowed August 2026 to the PREEMPTION question only: when federal and
      // state authority reach the same subject, whose rule governs. State AI and
      // privacy laws, the California vehicle waiver, a state bank charter, state
      // insurance and hemp rules, western water, who runs the schools.
      //   OUT: whether a state may sue or enforce against the federal government
      //        (state_standing) and who commands the Guard or may direct state
      //        officers (guard_authority). Both were filed here and both are separate
      //        questions — a member can want the state's rule to govern and still
      //        oppose giving state attorneys general a new cause of action. Also OUT:
      //        transferring federal LAND decisions to states and counties, which has
      //        its own key (lands_local).
      states_federal_power: { label: '🗺 Let the State’s Rule Stand', chip: 'When federal and state rules cover the same subject, the state’s rule stands', cat: 'reform', stanceKeys: [], keywords: ['federalism','states rights','state authority','tenth amendment','preemption','federal preemption','sovereignty','state sovereignty','unfunded mandate','local control','dual sovereignty','state law','federal mandate','patchwork','waiver','field preemption','savings clause'] },
      // SCOPE, deliberately narrow. This key is about ONE mechanism: the legal
      // classification of executive-branch employees — which positions sit in the
      // competitive service, which are excepted from it, and what removal and
      // adverse-action protections attach to them. Schedule F / Schedule
      // Policy/Career, Schedule G, chapter 75 adverse-action procedures, at-will
      // status.
      //   IN:  an instrument that creates, restores, expands or restricts an
      //        at-will / excepted / policy-influencing personnel CATEGORY, or that
      //        changes the civil-service protections attached to one.
      //   OUT: agency reorganisations with no classification core; headcount cuts
      //        and reductions in force, which are about how many people work there,
      //        not what protections the ones who remain hold; hiring-process reform,
      //        including probationary periods and when an appointment becomes final,
      //        which EO 13839 sec. 2(i) itself calls the last step of hiring;
      //        federal-sector collective bargaining and union time, which are labour
      //        relations under a different chapter of title 5; and "drain the swamp"
      //        rhetoric with no formal mechanism behind it.
      // It exists because those actions had NOWHERE honest to land. cut_spending is
      // a claim about money and a reclassification order contains no spending
      // direction; gov_waste and reform_balance are broad enough to absorb anything
      // and would have made the key a synonym for "government reform". The keyword
      // list below is mechanism-only for the same reason — a key discovered by
      // slogan becomes a key filled by slogan.
      // POLARITY: the chip states the direction that EXPANDS presidential control —
      // issueStance 'support' = backs reclassifying career policy jobs out of the
      // competitive service and its removal procedures, 'oppose' = backs keeping
      // those civil-service protections in place, 'mixed' = backs some of each.
      // Carries no `lean`, on the checks_balances precedent directly above. `lean` is
      // branding-disambiguation data for word-action.js and nothing else; it is not a
      // scoring input and must never become one again.
      civil_service_control: { label: '🗂 Presidential Control of the Civil Service', chip: 'The President and executive leaders get more power to hire, reassign and remove career government employees', cat: 'reform', stanceKeys: [], keywords: ['civil service','civil service protections','civil service rules','schedule f','schedule policy/career','schedule g','excepted service','competitive service','merit system principles','career civil service','career employee','policy-influencing','at-will','adverse action','removal procedures','chapter 75','office of personnel management','opm','tenure','federal employee'] }
    };

    // Publish ISSUE_MAP on window so the many helper functions that live in OTHER
    // <script> blocks (Stance at a Glance category coloring, the Spotlight issue-tie
    // chips, the candidate Snapshot, the Evidence Locker's issue labels, and the
    // People's Mandate bridge) can read the SAME issue vocabulary. Those helpers
    // reference a bare `ISSUE_MAP`, which only resolves to this IIFE-scoped variable
    // once it is also a global — without this line they silently fell back to ''
    // (no issue label, no tie chip), so connections that should have been visible
    // were quietly dropped. `_alignIssueMap` remains as the historical alias.
    try { window.ISSUE_MAP = ISSUE_MAP; } catch (e) {}

    // ════════════════════════════════════════════════════════════
    // CORE NATIONAL ISSUES — the priority framework (2026)
    // ════════════════════════════════════════════════════════════
    // PolitiDex narrows its federal coverage toward the highest-salience national
    // issues so the Evidence Locker and politician profiles go DEEP on what voters
    // weigh most, rather than spreading thin across many small topics. Each core
    // issue below is a curated bundle of one or more ISSUE_MAP issueKeys (the
    // same vocabulary every stance, evidence item, and Alignment pick already
    // uses). A politician "covers" a core issue when any of their documented
    // stances or evidence is keyed to one of that issue's `keys`.
    //
    // This is purely additive metadata: it never changes how an individual stance
    // is written or scored. It powers the "core issues covered" readout in the
    // Evidence Locker's By-Politician view and gives future content passes a clear,
    // shared target list. The set is ordered by 2026 salience. Keys are validated
    // against ISSUE_MAP by scripts/define-core-national-issues-jun2026.mjs.
    //
    // ── THIS IS THE ONE PARENT TABLE (September 2026) ────────────────────────
    // A CORE IS A TABLE OF CONTENTS; A CHILD IS THE ISSUE ITSELF. The keys below
    // are not a curation of the interesting part of the register any more — they
    // are the whole of it. EVERY PUBLISHED ISSUE_MAP KEY (one with a label) SITS
    // UNDER EXACTLY ONE CORE. That invariant is a test, not an aspiration:
    // scripts/test-issue-family.mjs fails on an orphan and fails on a key claimed
    // by two cores, so a new key cannot be added to ISSUE_MAP without being given
    // a parent here.
    //
    // WHY IT CHANGED. Three surfaces grouped issues into families and only one of
    // them read this table: the Door 1 issue shelf, the person file's topic tree,
    // and the record ledger. So `lands_preserve` — a shipped key with a label, a
    // chip and 4 mapped measures — had a ledger you could open by name and no chip
    // on any branch, because no core listed it. Twenty-four keys were in that
    // position (the public-lands cluster, the reform cluster, the family, tech and
    // infrastructure clusters, and five singletons). They are filed now, each
    // under the one core that honestly owns it, and window.PDXIssueFamily
    // (pdx-issue-family.js) is the single reader every surface asks.
    //
    // WHAT WAS NOT DONE, DELIBERATELY. No key was merged: `lands_preserve`,
    // `lands_keep_public`, `lands_balance` and `lands_local` are four different
    // questions about the public estate and each keeps its own key, its own chip
    // and its own census. No key was invented, none was renamed, and no
    // fourteenth core was added — every one of the twenty-four had an honest
    // parent among the thirteen. Three LABELS were widened, in copy only, so that
    // a core cannot deny what is filed under it: Climate now says Land (it is the
    // parent of the lands_* cluster and of property_rights), Economy now says
    // Infrastructure (roads, transit, broadband), and Checks & Balances now says
    // Government Reform (term limits, ethics, disclosure, stock trading, money in
    // politics and court structure — all of them rules about who may hold power
    // and on what terms, which is what that core has always been about).
    var CORE_NATIONAL_ISSUES = [
      { key: 'economy_cost_of_living', label: '💵 Economy, Cost of Living & Infrastructure',
        blurb: 'Jobs, wages, inflation, taxes on households, housing, the cost of raising children, money and digital assets, the rules the tech and AI industries build under, and the public works — roads, transit, broadband — the rest of it runs on.',
        keys: ['cost_living','tax_middle_class','prop_tax','econ_growth','econ_smallbiz','econ_trade','econ_balance','econ_workers','econ_corp_account','corporate_bailouts','rural_ag','farm_programs','housing','housing_build','housing_support','housing_first_time','housing_long_term_mortgages','homeless','property_tax','tariffs_china','tariffs_growth','tariffs_prices','tariffs_authority','crypto_cbdc','sound_money','dev_district_finance','child_care','paid_leave','family_support','infrastructure','transit','broadband','tech_innovation','tech_balance','minimum_wage','union_rights','ai_regulation','kids_online_safety','section_230','child_tax_credit','federal_childcare_role','antitrust_big_tech','chips_manufacturing','retirement_savings','no_tax_on_tips','ai_jobs_automation','right_to_repair','noncompete_agreements','gig_worker_rights','institutional_homebuyers','net_neutrality','ai_content_labels','daylight_saving_time','travel_tourism','financial_regulation','bitcoin_crypto_support'] },
      { key: 'immigration_border', label: '🛡 Immigration & Border Security',
        blurb: 'Border enforcement, legal immigration, asylum, and fentanyl trafficking.',
        keys: ['border_security','immig_legal','immig_balance','immigration_reform','immig_fentanyl','deportations','birthright_citizenship','daca_dreamers','asylum_rules','h1b_visas','legal_immigration_limits','border_wall','sanctuary_cities','e_verify','immigrant_benefits','remittance_restrictions'] },
      { key: 'healthcare', label: '🏥 Healthcare Costs & Access',
        blurb: 'Coverage, premiums, drug prices, rural care, mental health, senior benefits, and the rules on tobacco and nicotine products.',
        keys: ['healthcare_market','health_drug_prices','health_balance','healthcare','health_mental','health_rural','medical_freedom','social_security','healthcare_costs','tobacco_nicotine','public_health_vs_chemical_liability','safety_net_work_requirements','medicare','medicaid','aca_subsidies','insulin_costs','opioid_crisis','food_safety','medical_debt','long_term_care','pandemic_preparedness','vaccine_policy','pesticide_rules','food_drug_safety','disability_services','cancer_screening','health_price_transparency','gmo_rules','prior_auth_reform','pharma_liability','chronic_disease_research'] },
      { key: 'spending_debt_waste', label: '🧾 Government Spending, Debt & Waste',
        blurb: 'Federal spending, the national debt, balanced budgets, rooting out waste, and the case for funding public services instead.',
        keys: ['lower_taxes','gov_waste','gov_balance','national_debt','audit_spending','end_fed','gov_regulation','cut_spending','gov_services','wealth_inequality_tax_fairness','debt_ceiling','snap_benefits','snap_nutrition_rules','postal_service','federal_workforce_cuts','estate_tax','corporate_tax_rate','irs_funding','government_shutdowns','doge','balanced_budget_amendment'] },
      { key: 'abortion_repro', label: '🕊 Abortion / Reproductive Rights',
        blurb: 'Abortion access, limits and exceptions, and reproductive freedom.',
        keys: ['pro_life','repro_balance','pro_choice','ivf_access','mifepristone','contraception_access'] },
      { key: 'guns', label: '🔫 Gun Rights & Gun Control',
        blurb: 'Second Amendment rights, background checks, red-flag laws, and gun-safety measures.',
        keys: ['gun_rights','gun_balance','gun_safety'] },
      { key: 'climate_energy', label: '🌱 Climate, Energy & Land',
        blurb: 'Climate action, clean and domestic energy, water, disaster resilience, who owns and may use the public estate, and what a government may do to a parcel its owner holds.',
        keys: ['climate_action','enviro_energy','enviro_balance','lands_energy','lands_preserve','lands_keep_public','lands_balance','lands_local','property_rights','datacenter_growth','datacenter_water','datacenter_power','disaster_resilience','water','great_salt_lake','water_storage','energy_production','permitting_reform','tribal_consultation','mine_cleanup','nuclear_power','nuclear_waste_storage','ev_mandates','offshore_drilling','building_appliance_efficiency','tribal_water_rights','illegal_fishing','grid_reliability','air_quality','drinking_water'] },
      { key: 'crime_safety', label: '👮 Crime & Public Safety',
        blurb: 'Policing, violent crime, sentencing and justice reform, and public safety.',
        keys: ['back_police','justice_balance','justice_reform','cannabis_reform','tough_on_crime','death_penalty','police_reform','bail_reform','civil_asset_forfeiture','private_prisons','counter_extremism'] },
      { key: 'election_integrity', label: '🗳 Election Integrity',
        blurb: 'Election security, voter ID, ballot access, and the integrity of the vote.',
        keys: ['election_integrity','election_security','democracy_balance','voting_access','voter_id','redistricting_gerrymandering','proof_of_citizenship','mail_voting','electoral_college','dc_statehood','dc_home_rule','puerto_rico_status','ranked_choice_voting','foreign_election_interference','ai_deepfakes_elections'] },
      { key: 'checks_and_balances', label: '⚖️ Checks, Balances & Government Reform',
        blurb: 'War powers, the power of the purse, congressional oversight, court orders and court structure, the line between federal and state authority, control of the career civil service, term limits, and the rules that decide who holds power and on what terms.',
        keys: ['checks_balances','war_powers','judicial_check','special_prosecutor','power_of_purse','congress_oversight','states_federal_power','state_standing','guard_authority','civil_service_control','scotus_reform','term_limits','reform_balance','fed_independence','senate_filibuster','congress_pay','pardon_power','line_item_veto','congress_accountability','originalist_judges'] },
      { key: 'transparency_ethics', label: '🔍 Transparency & Ethics',
        blurb: 'Opening government records to the public, releasing the Epstein files, money in politics, the revolving door between office and lobbying, stock trading by members of Congress, ethics rules for Supreme Court justices, and keeping each bill to one subject.',
        keys: ['gov_transparency','epstein_files_transparency','campaign_finance','lobbying_revolving_door','stock_trading_ban','scotus_ethics','one_subject_rule'] },
      { key: 'education_parental', label: '🎓 Education & Parental Rights',
        blurb: 'Public schools, school choice, college and trade costs, and parents’ role in schools.',
        keys: ['school_choice','edu_balance','public_schools','education_dept','edu_college_cost','edu_parental','student_debt_college_access','school_library_books','school_safety','civics_education','teacher_tenure','hbcu_funding','law_school_accreditation'] },
      { key: 'civil_rights_culture', label: '⚖️ Civil Rights, Culture & DEI',
        blurb: 'Equal treatment and civil rights, religious liberty, free speech, personal privacy and surveillance, and the debate over DEI.',
        keys: ['religious_liberty','rights_balance','lgbtq_rights','free_speech','end_dei','privacy_rights','trans_athletes','same_sex_marriage','english_official_language','flag_burning','fisa_surveillance','national_monuments_heritage'] },
      { key: 'foreign_policy_defense', label: '🦅 Foreign Policy & National Security',
        blurb: 'National defense, alliances and diplomacy, America First priorities, support for Israel, U.S. policy toward Iran, Ukraine, Yemen and Venezuela, and support for veterans.',
        keys: ['strong_defense','foreign_balance','restraint','no_new_wars','america_first','america_first_fp','israel_support','iran_policy','ukraine_policy','yemen_policy','venezuela_policy','veterans','ukraine_aid','iran_hostilities','israel_military_aid','china_policy','taiwan_support','tiktok_ban','russia_sanctions','nato_commitment','usaid_foreign_aid','cartel_strikes','cybersecurity','north_korea_policy','military_draft','foreign_farmland_ownership','military_pay_families','nuclear_weapons','military_cyber_ai','counterterrorism','guantanamo_detention','cuba_policy','syria_policy','interrogation_policy'] },
    ];
    try { window.CORE_NATIONAL_ISSUES = CORE_NATIONAL_ISSUES; } catch (e) {}

    // Reverse lookup: which core issue (if any) an ISSUE_MAP key belongs to. Built
    // once so surfaces can ask "is this stance a core national issue?" cheaply.
    // Returns the core-issue object, or null for keys outside the priority set.
    var _CORE_BY_KEY = Object.create(null);
    CORE_NATIONAL_ISSUES.forEach(function (ci) { ci.keys.forEach(function (k) { if (!_CORE_BY_KEY[k]) _CORE_BY_KEY[k] = ci; }); });
    try { window.coreIssueForKey = function (k) { return (k && _CORE_BY_KEY[k]) || null; }; } catch (e) {}

    // Ordered category list that drives the collapsible picker sections. Issues are
    // slotted into a category via their `cat` key (above), so adding a new issue is
    // a one-line change here-or-there and both picker surfaces pick it up for free.
    // `group` slots each topic under a labelled section divider in the picker so a
    // long list of topics reads as a few digestible groups instead of one big wall.
    var ALIGN_CATEGORIES = [
      { key: 'gov',        group: 'Economy & Government',          icon: '💰', label: 'Taxes & Government' },
      { key: 'econ',       group: 'Economy & Government',          icon: '📈', label: 'Economy & Jobs' },
      { key: 'housing',    group: 'Economy & Government',          icon: '🏠', label: 'Housing & Cost of Living' },
      { key: 'infra',      group: 'Economy & Government',          icon: '🚧', label: 'Infrastructure & Transportation' },
      { key: 'land',       group: 'Land, Energy & Environment',    icon: '🏔', label: 'Public Lands & Energy' },
      { key: 'enviro',     group: 'Land, Energy & Environment',    icon: '💧', label: 'Water & Environment' },
      { key: 'dc',         group: 'Land, Energy & Environment',    icon: '🖥', label: 'Data Centers & Growth' },
      { key: 'immig',      group: 'Security & Justice',            icon: '🛡', label: 'Immigration' },
      { key: 'guns',       group: 'Security & Justice',            icon: '🔫', label: 'Gun Policy' },
      { key: 'justice',    group: 'Security & Justice',            icon: '👮', label: 'Criminal Justice & Safety' },
      { key: 'foreign',    group: 'Security & Justice',            icon: '🦅', label: 'Foreign Policy & Defense' },
      { key: 'health',     group: 'Health, Education & Society',   icon: '🏥', label: 'Healthcare' },
      { key: 'edu',        group: 'Health, Education & Society',   icon: '🎓', label: 'Education' },
      { key: 'family',     group: 'Health, Education & Society',   icon: '🧸', label: 'Family, Children & Work' },
      { key: 'repro',      group: 'Health, Education & Society',   icon: '🕊', label: 'Abortion & Reproductive Rights' },
      { key: 'rights',     group: 'Health, Education & Society',   icon: '🏳️‍🌈', label: 'Civil Rights & LGBTQ+' },
      { key: 'tech',       group: 'Technology & Democracy',        icon: '🚀', label: 'Technology & Privacy' },
      { key: 'democracy',  group: 'Technology & Democracy',        icon: '🗳', label: 'Elections & Democracy' },
      { key: 'reform',     group: 'Technology & Democracy',        icon: '⏳', label: 'Government Reform & Term Limits' }
    ];

    // ── Issue-vocabulary bridge for the "My Priorities" dashboard ──────────
    // The Home Team priorities view lives in a different scope and needs to
    // read the SAME issue vocabulary the Alignment Tool uses, without copying
    // it. Expose just two read-only lookups so the two can never drift:
    //   • _pdxIssueCatOf(issueKey) → the category key an issue belongs to
    //   • _pdxIssueCategories()    → the ordered, grouped topic list (key / icon
    //     / label / group), which is exactly the unit a voter picks as a
    //     "priority" (e.g. Taxes & Government, Healthcare, Housing).
    window._pdxIssueCatOf = function (issueKey) {
      try { return (ISSUE_MAP[issueKey] || {}).cat || ''; } catch (e) { return ''; }
    };
    window._pdxIssueCategories = function () {
      try {
        return ALIGN_CATEGORIES.map(function (c) {
          return { key: c.key, icon: c.icon, label: c.label, group: c.group };
        });
      } catch (e) { return []; }
    };
    // Resolve a single category descriptor by key (or null).
    window._pdxIssueCategory = function (catKey) {
      try {
        for (var i = 0; i < ALIGN_CATEGORIES.length; i++) {
          if (ALIGN_CATEGORIES[i].key === catKey) {
            var c = ALIGN_CATEGORIES[i];
            return { key: c.key, icon: c.icon, label: c.label, group: c.group };
          }
        }
      } catch (e) {}
      return null;
    };

    // ── Broad evidence Categories ──────────────────────────────────────────
    // A small, high-level layer that sits ABOVE the 18 fine-grained issue
    // topics (the `cat` key on every ISSUE_MAP entry). Each of those 18 topics
    // rolls up into exactly ONE of these ten Categories, so a regular voter
    // can browse the Evidence Locker by a broad subject ("Healthcare")
    // instead of a specific issue key — while the existing Issue filter still
    // offers the precise topic. Immigration is its own top-level Category
    // (not folded into Public Safety): it spans five distinct issue topics —
    // from border enforcement and fentanyl/cartels to legal immigration and
    // pathways to citizenship — so filing it under Public Safety would both
    // editorialize the subject and bury a sizable, cross-spectrum bucket.
    //
    // The lookup chain is issueKey → cat (already on ISSUE_MAP) → category
    // (here). Because it pivots on `cat`, adding a brand-new issue needs no
    // change here as long as its `cat` is one of the keys mapped below — the
    // Category is inherited for free. This is the single source of truth the
    // Evidence Locker reads from, so the two surfaces can never drift.
    var EVIDENCE_CATEGORIES = [
      { key: 'taxes_economy',   icon: '💰', label: 'Taxes & Economy' },
      { key: 'education',       icon: '🎓', label: 'Education' },
      { key: 'health_human',    icon: '🏥', label: 'Healthcare' },
      { key: 'housing',         icon: '🏠', label: 'Housing' },
      { key: 'safety_justice',  icon: '🛡', label: 'Public Safety' },
      { key: 'immigration',     icon: '🛂', label: 'Immigration' },
      { key: 'enviro_land',     icon: '🌿', label: 'Environment & Energy' },
      { key: 'gov_elections',   icon: '🏛', label: 'Government & Elections' },
      { key: 'transport_infra', icon: '🚧', label: 'Transportation & Infrastructure' },
      { key: 'other',           icon: '🎯', label: 'Other / General' }
    ];
    // Roll each of the 18 fine-grained issue topics (`cat`) up to a Category.
    // Every `cat` value used in ISSUE_MAP must appear here; anything missing
    // (or an item with no tracked issue) falls back to 'other'.
    var CAT_TO_CATEGORY = {
      gov: 'taxes_economy', econ: 'taxes_economy',
      edu: 'education',
      health: 'health_human', family: 'health_human',
      housing: 'housing',
      justice: 'safety_justice', guns: 'safety_justice', immig: 'immigration',
      land: 'enviro_land', enviro: 'enviro_land', dc: 'enviro_land',
      democracy: 'gov_elections', reform: 'gov_elections', rights: 'gov_elections', repro: 'gov_elections',
      infra: 'transport_infra',
      foreign: 'other', tech: 'other', other: 'other'
    };
    // issueKey → broad Category key (always returns a valid key, default 'other').
    window._pdxCategoryOf = function (issueKey) {
      try {
        var cat = (ISSUE_MAP[issueKey] || {}).cat || '';
        return CAT_TO_CATEGORY[cat] || 'other';
      } catch (e) { return 'other'; }
    };
    // Fine-grained `cat` key → broad Category key.
    window._pdxCategoryFromCat = function (catKey) {
      return CAT_TO_CATEGORY[catKey] || 'other';
    };
    // issueKey → broad Category label (e.g. 'Public Safety'), used so a power-tie
    // reason on an Alignment row reads with the same wording as the Locker.
    var _CATEGORY_LABEL = {};
    EVIDENCE_CATEGORIES.forEach(function (c) { _CATEGORY_LABEL[c.key] = c.label; });
    window._pdxCategoryLabelOf = function (issueKey) {
      try { return _CATEGORY_LABEL[window._pdxCategoryOf(issueKey)] || 'this area'; }
      catch (e) { return 'this area'; }
    };
    // The ordered list of broad Categories (key / icon / label) for filters.
    window._pdxEvidenceCategories = function () {
      try {
        return EVIDENCE_CATEGORIES.map(function (c) {
          return { key: c.key, icon: c.icon, label: c.label };
        });
      } catch (e) { return []; }
    };
    // Resolve one broad Category descriptor by key (or null).
    window._pdxEvidenceCategory = function (key) {
      for (var i = 0; i < EVIDENCE_CATEGORIES.length; i++) {
        if (EVIDENCE_CATEGORIES[i].key === key) return EVIDENCE_CATEGORIES[i];
      }
      return null;
    };
})();
