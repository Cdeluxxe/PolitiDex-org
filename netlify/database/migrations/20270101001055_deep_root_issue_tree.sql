-- ─────────────────────────────────────────────────────────────────────────────
-- Deep-Root Issue Tree & Bill-Section Mapping (Phase 1)
-- ─────────────────────────────────────────────────────────────────────────────
-- Introduces three additive, idempotent tables:
--   1. issue_nodes          — unlimited-depth hierarchical issue tree rooted in
--                             the 13 canonical CORE_NATIONAL_ISSUES branches and
--                             seeded with all 252 canonical keys from
--                             db/issue-keys.json. Every node carries branch_key
--                             so PDXIssueColors resolves canonically at any depth,
--                             and sort_order preserves canonical branch/topic order.
--   2. bill_sections        — hierarchical bill divisions / titles / subtitles /
--                             sections / provisions linked to vr_measures,
--                             idempotently backfilled from vr_measure_provisions.
--   3. bill_section_issues  — links a bill_section to an issue_node with a single
--                             direction ('supports' or 'opposes').
--
-- Owner rules enforced in schema:
--   • ZERO bill weights: no weight, weight_level, weight_reason, or is_primary
--     columns exist on any of these tables.
--   • Two-lens rollup support: bill_sections + bill_section_issues support both
--     the Per-Bill lens (1 bill = 1 point per issue) and the Per-Provision lens
--     (1 separate section/idea = 1 point).
--   • One-side-per-topic rule: UNIQUE (bill_section_id, issue_key) enforces that
--     a bill section takes one side ('supports' OR 'opposes') on a given issue;
--     mixed bills split into narrower sub-issues in issue_nodes so both sides
--     are cleanly captured on their respective sub-issues.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS "issue_nodes" (
  "key" text PRIMARY KEY,
  "parent_key" text REFERENCES "issue_nodes"("key") ON DELETE RESTRICT,
  "branch_key" text NOT NULL,
  "depth" integer NOT NULL DEFAULT 0 CHECK ("depth" >= 0),
  "sort_order" integer NOT NULL DEFAULT 0,
  "label" text NOT NULL,
  "short_label" text NOT NULL DEFAULT '',
  "description" text NOT NULL DEFAULT '',
  "is_branch" boolean NOT NULL DEFAULT false,
  "is_scorable" boolean NOT NULL DEFAULT true,
  "is_active" boolean NOT NULL DEFAULT true,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  CHECK ("parent_key" IS NULL OR "parent_key" <> "key")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "issue_nodes_parent_idx" ON "issue_nodes" ("parent_key");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "issue_nodes_branch_order_idx" ON "issue_nodes" ("branch_key", "depth", "sort_order");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "bill_sections" (
  "id" serial PRIMARY KEY,
  "measure_id" integer NOT NULL REFERENCES "vr_measures"("id") ON DELETE CASCADE,
  "parent_section_id" integer REFERENCES "bill_sections"("id") ON DELETE CASCADE,
  "section_type" text NOT NULL DEFAULT 'section'
    CHECK ("section_type" IN ('division', 'title', 'subtitle', 'part', 'section', 'subsection', 'provision')),
  "section_ref" text NOT NULL DEFAULT '',
  "heading" text NOT NULL,
  "summary" text NOT NULL DEFAULT '',
  "source_url" text,
  "sort_order" integer NOT NULL DEFAULT 0,
  "removed" boolean NOT NULL DEFAULT false,
  "legacy_provision_id" integer UNIQUE,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "bill_sections_measure_idx" ON "bill_sections" ("measure_id", "sort_order");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "bill_sections_parent_idx" ON "bill_sections" ("parent_section_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "bill_section_issues" (
  "id" serial PRIMARY KEY,
  "bill_section_id" integer NOT NULL REFERENCES "bill_sections"("id") ON DELETE CASCADE,
  "issue_key" text NOT NULL REFERENCES "issue_nodes"("key") ON DELETE RESTRICT,
  "direction" text NOT NULL CHECK ("direction" IN ('supports', 'opposes')),
  "rationale" text NOT NULL DEFAULT '',
  "source_url" text,
  "created_at" timestamp with time zone NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "bill_section_issues_section_issue_unique"
  ON "bill_section_issues" ("bill_section_id", "issue_key");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "bill_section_issues_issue_idx" ON "bill_section_issues" ("issue_key");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "bill_section_issues_section_idx" ON "bill_section_issues" ("bill_section_id");
--> statement-breakpoint

-- Depth 0: 13 canonical CORE_NATIONAL_ISSUES branches (healthcare & election_integrity are also scorable canonical topics) (13 rows)
INSERT INTO "issue_nodes" (
  "key", "parent_key", "branch_key", "depth", "sort_order",
  "label", "short_label", "description", "is_branch", "is_scorable"
) VALUES
  ('economy_cost_of_living', NULL, 'economy_cost_of_living', 0, 10, '💵 Economy, Cost of Living & Infrastructure', 'Economy & Cost of Living', 'Jobs, wages, inflation, taxes on households, housing, the cost of raising children, money and digital assets, the rules the tech and AI industries build under, and the public works — roads, transit, broadband — the rest of it runs on.', true, false),
  ('immigration_border', NULL, 'immigration_border', 0, 20, '🛡 Immigration & Border Security', 'Immigration & Border', 'Border enforcement, legal immigration, asylum, and fentanyl trafficking.', true, false),
  ('healthcare', NULL, 'healthcare', 0, 30, '🏥 Healthcare Costs & Access', 'Healthcare Costs & Access', 'Coverage, premiums, drug prices, rural care, mental health, senior benefits, and the rules on tobacco and nicotine products.', true, true),
  ('spending_debt_waste', NULL, 'spending_debt_waste', 0, 40, '🧾 Government Spending, Debt & Waste', 'Spending, Debt & Waste', 'Federal spending, the national debt, balanced budgets, rooting out waste, and the case for funding public services instead.', true, false),
  ('abortion_repro', NULL, 'abortion_repro', 0, 50, '🕊 Abortion / Reproductive Rights', 'Abortion / Repro. Rights', 'Abortion access, limits and exceptions, and reproductive freedom.', true, false),
  ('guns', NULL, 'guns', 0, 60, '🔫 Gun Rights & Gun Control', 'Gun Rights & Control', 'Second Amendment rights, background checks, red-flag laws, and gun-safety measures.', true, false),
  ('climate_energy', NULL, 'climate_energy', 0, 70, '🌱 Climate, Energy & Land', 'Climate & Energy', 'Climate action, clean and domestic energy, water, disaster resilience, who owns and may use the public estate, and what a government may do to a parcel its owner holds.', true, false),
  ('crime_safety', NULL, 'crime_safety', 0, 80, '👮 Crime & Public Safety', 'Crime & Public Safety', 'Policing, violent crime, sentencing and justice reform, and public safety.', true, false),
  ('election_integrity', NULL, 'election_integrity', 0, 90, '🗳 Election Integrity', 'Election Integrity', 'Election security, voter ID, ballot access, and the integrity of the vote.', true, true),
  ('checks_and_balances', NULL, 'checks_and_balances', 0, 100, '⚖️ Checks, Balances & Government Reform', 'Checks, Balances & Who Decides', 'War powers, the power of the purse, congressional oversight, court orders and court structure, the line between federal and state authority, control of the career civil service, and the rules that hold officeholders to account — term limits, ethics, disclosure, stock trading and money in politics.', true, false),
  ('education_parental', NULL, 'education_parental', 0, 110, '🎓 Education & Parental Rights', 'Education & Parents', 'Public schools, school choice, college and trade costs, and parents’ role in schools.', true, false),
  ('civil_rights_culture', NULL, 'civil_rights_culture', 0, 120, '⚖️ Civil Rights, Culture & DEI', 'Civil Rights & Culture', 'Equal treatment and civil rights, religious liberty, free speech, personal privacy and surveillance, and the debate over DEI.', true, false),
  ('foreign_policy_defense', NULL, 'foreign_policy_defense', 0, 130, '🦅 Foreign Policy & National Security', 'Foreign Policy & Security', 'National defense, alliances and diplomacy, America First priorities, support for Israel, U.S. policy toward Iran, Ukraine, Yemen and Venezuela, and support for veterans.', true, false)
ON CONFLICT ("key") DO UPDATE SET
  "parent_key" = EXCLUDED."parent_key",
  "branch_key" = EXCLUDED."branch_key",
  "depth" = EXCLUDED."depth",
  "sort_order" = EXCLUDED."sort_order",
  "label" = EXCLUDED."label",
  "short_label" = EXCLUDED."short_label",
  "description" = EXCLUDED."description",
  "is_branch" = EXCLUDED."is_branch",
  "is_scorable" = EXCLUDED."is_scorable",
  "updated_at" = now();
--> statement-breakpoint

-- Depth 1: canonical topics directly under their branch root (186 rows)
INSERT INTO "issue_nodes" (
  "key", "parent_key", "branch_key", "depth", "sort_order",
  "label", "short_label", "description", "is_branch", "is_scorable"
) VALUES
  ('cost_living', 'economy_cost_of_living', 'economy_cost_of_living', 1, 10, '🛒 Tackle the Cost of Living', 'Make lowering rent, grocery, gas and utility prices the top economic priority', '', false, true),
  ('tax_middle_class', 'economy_cost_of_living', 'economy_cost_of_living', 1, 20, '💵 Middle-Class Tax Relief', 'Cut taxes for middle-class households through credits and a bigger standard deduction', '', false, true),
  ('prop_tax', 'economy_cost_of_living', 'economy_cost_of_living', 1, 30, '🏦 Property Tax Relief', 'Lower or cap property taxes so rising home values don’t tax families and seniors out of their homes', '', false, true),
  ('econ_growth', 'economy_cost_of_living', 'economy_cost_of_living', 1, 40, '📈 Pro-Growth Deregulation', 'Roll back federal business regulations and keep taxes low to spur hiring and investment', '', false, true),
  ('econ_smallbiz', 'economy_cost_of_living', 'economy_cost_of_living', 1, 50, '🏪 Help Small Businesses', 'Cut the licensing fees, permits and paperwork that fall hardest on small businesses', '', false, true),
  ('econ_trade', 'economy_cost_of_living', 'economy_cost_of_living', 1, 60, '🏭 Protect American Jobs', 'Use tariffs and trade rules to defend American manufacturing', '', false, true),
  ('econ_balance', 'economy_cost_of_living', 'economy_cost_of_living', 1, 70, '⚖️ Balanced Prosperity', 'Support business growth but keep worker protections, overtime and benefit rules in place', '', false, true),
  ('econ_workers', 'economy_cost_of_living', 'economy_cost_of_living', 1, 80, '🛠 Raise Wages & Protect Workers', 'Raise the minimum wage and protect workers from exploitation', '', false, true),
  ('econ_corp_account', 'economy_cost_of_living', 'economy_cost_of_living', 1, 90, '🏦 Corporate Accountability', 'Use antitrust and anti-price-gouging enforcement to check large corporations', '', false, true),
  ('rural_ag', 'economy_cost_of_living', 'economy_cost_of_living', 1, 100, '🌾 Farmers & Rural Communities', 'Support family farms, ranchers and rural communities with fair prices and access', '', false, true),
  ('housing', 'economy_cost_of_living', 'economy_cost_of_living', 1, 120, '🏠 Housing Affordability', 'Make housing more affordable by boosting supply and lowering the cost to build and buy', '', false, true),
  ('housing_support', 'economy_cost_of_living', 'economy_cost_of_living', 1, 140, '🏘 Affordable Housing & Renters', 'Fund affordable housing and protect renters with assistance and limits on evictions', '', false, true),
  ('homeless', 'economy_cost_of_living', 'economy_cost_of_living', 1, 160, '🏕 Homelessness Policy', 'Tackle homelessness with shelter, mental-health and addiction services, and keeping public spaces clear', '', false, true),
  ('tariffs_prices', 'economy_cost_of_living', 'economy_cost_of_living', 1, 200, '💵 Tariffs & Household Prices', 'Shield families from tariff-driven price increases — pair any tariffs with exemptions or relief so everyday costs don’t rise', '', false, true),
  ('tariffs_authority', 'economy_cost_of_living', 'economy_cost_of_living', 1, 210, '⚖️ Tariffs & Trade Authority', 'Keep Congress’s constitutional role over tariffs rather than open-ended, unilateral executive tariff power', '', false, true),
  ('crypto_cbdc', 'economy_cost_of_living', 'economy_cost_of_living', 1, 220, '🪙 Cryptocurrency Rules & Digital Dollar', 'Create clear rules for digital assets while protecting consumers and financial privacy', '', false, true),
  ('sound_money', 'economy_cost_of_living', 'economy_cost_of_living', 1, 230, '🥇 Gold & Sound Money', 'Let the treasury hold reserves in gold and silver, and let people pay the state in it', '', false, true),
  ('dev_district_finance', 'economy_cost_of_living', 'economy_cost_of_living', 1, 240, '🏟 Development Districts & Public Financing', 'Create special districts that capture tax revenue to finance stadiums, convention centers and development zones', '', false, true),
  ('child_care', 'economy_cost_of_living', 'economy_cost_of_living', 1, 250, '🧸 Affordable Child Care', 'Cut child-care costs and expand access to pre-K and early learning', '', false, true),
  ('paid_leave', 'economy_cost_of_living', 'economy_cost_of_living', 1, 260, '👶 Paid Family & Medical Leave', 'Guarantee paid time off to care for a new baby or a sick loved one', '', false, true),
  ('family_support', 'economy_cost_of_living', 'economy_cost_of_living', 1, 270, '🍼 Help Families with Kids', 'Expand the child tax credit and support to help with the cost of raising children', '', false, true),
  ('infrastructure', 'economy_cost_of_living', 'economy_cost_of_living', 1, 280, '🚧 Rebuild Roads & Bridges', 'Invest in roads, bridges, water systems and the power grid', '', false, true),
  ('transit', 'economy_cost_of_living', 'economy_cost_of_living', 1, 290, '🚆 Public Transit & Transportation', 'Expand reliable public transit and modern transportation options', '', false, true),
  ('broadband', 'economy_cost_of_living', 'economy_cost_of_living', 1, 300, '📶 Universal Broadband', 'Bring fast, affordable internet to rural and underserved communities', '', false, true),
  ('tech_innovation', 'economy_cost_of_living', 'economy_cost_of_living', 1, 310, '🚀 Innovation & Light Rules', 'Let American tech and AI innovate with minimal red tape', '', false, true),
  ('tech_balance', 'economy_cost_of_living', 'economy_cost_of_living', 1, 320, '⚖️ Smart Tech Guardrails', 'Let tech innovate but require data-privacy, online-safety and age-verification rules', '', false, true),
  ('section_230', 'economy_cost_of_living', 'economy_cost_of_living', 1, 370, '🌐 Section 230', 'Keep Section 230’s legal shield, so websites are not treated as the publisher of what their users post', '', false, true),
  ('chips_manufacturing', 'economy_cost_of_living', 'economy_cost_of_living', 1, 400, '🔧 CHIPS & Factory Incentives', 'Keep public subsidies and tax credits that bring chip and other advanced factories to the U.S.', '', false, true),
  ('retirement_savings', 'economy_cost_of_living', 'economy_cost_of_living', 1, 410, '🐖 Retirement Savings', 'Help workers save for retirement through 401(k) access, auto-enrollment and savings incentives', '', false, true),
  ('ai_jobs_automation', 'economy_cost_of_living', 'economy_cost_of_living', 1, 430, '🤖 AI and Jobs', 'Protect workers from AI job losses with notice, retraining and limits on replacing staff', '', false, true),
  ('institutional_homebuyers', 'economy_cost_of_living', 'economy_cost_of_living', 1, 470, '🏘 Big Investors Buying Homes', 'Limit large investors from buying up single-family homes', '', false, true),
  ('net_neutrality', 'economy_cost_of_living', 'economy_cost_of_living', 1, 480, '🌐 Net Neutrality', 'Require internet providers to treat all lawful web traffic equally', '', false, true),
  ('daylight_saving_time', 'economy_cost_of_living', 'economy_cost_of_living', 1, 500, '🕐 Permanent Daylight Saving Time', 'Make daylight saving time permanent and end the twice-a-year clock changes', '', false, true),
  ('travel_tourism', 'economy_cost_of_living', 'economy_cost_of_living', 1, 510, '✈️ Travel & Tourism', 'Promote and ease travel and tourism to and within the United States', '', false, true),
  ('financial_regulation', 'economy_cost_of_living', 'economy_cost_of_living', 1, 520, '🏦 Bank & Financial Rules', 'Ease and tailor the rules on banks and other financial firms', '', false, true),
  ('border_security', 'immigration_border', 'immigration_border', 1, 10, '🛡 Strong Border & Enforcement', 'Finish border barriers and deport people here illegally', '', false, true),
  ('immig_legal', 'immigration_border', 'immigration_border', 1, 20, '📋 Modernize Legal Immigration', 'Expand and speed up merit-based and employment work visas', '', false, true),
  ('immig_balance', 'immigration_border', 'immigration_border', 1, 30, '⚖️ Secure Border + Legal Pathways', 'Pair strong border security with earned legal pathways', '', false, true),
  ('immigration_reform', 'immigration_border', 'immigration_border', 1, 40, '🤝 Pathways to Citizenship', 'Create earned pathways to citizenship for long-settled immigrants', '', false, true),
  ('immig_fentanyl', 'immigration_border', 'immigration_border', 1, 50, '🚫 Stop Fentanyl & Cartels', 'Crack down on fentanyl trafficking and the drug cartels behind it', '', false, true),
  ('birthright_citizenship', 'immigration_border', 'immigration_border', 1, 70, '📜 Birthright Citizenship', 'Keep automatic citizenship for every child born on U.S. soil, as the Fourteenth Amendment has long been read', '', false, true),
  ('immigrant_benefits', 'immigration_border', 'immigration_border', 1, 140, '🧾 Immigrant Benefit Eligibility', 'Keep federal benefits, such as housing aid, from people who are in the U.S. unlawfully', '', false, true),
  ('healthcare_market', 'healthcare', 'healthcare', 1, 10, '💊 Market-Based Healthcare', 'Lower costs through competition and price transparency', '', false, true),
  ('health_balance', 'healthcare', 'healthcare', 1, 30, '⚖️ Lower Costs, Keep Coverage', 'Lower costs by keeping private insurance while adding a public option to compete', '', false, true),
  ('health_mental', 'healthcare', 'healthcare', 1, 50, '🧠 Mental Health & Addiction', 'Expand mental-health care and fight the opioid and fentanyl crisis', '', false, true),
  ('health_rural', 'healthcare', 'healthcare', 1, 60, '🚑 Protect Rural Hospitals', 'Keep rural hospitals, maternity wards and emergency care open and funded', '', false, true),
  ('medical_freedom', 'healthcare', 'healthcare', 1, 70, '🩺 Medical Freedom', 'Protect personal choice over vaccines and government medical mandates', '', false, true),
  ('social_security', 'healthcare', 'healthcare', 1, 80, '👵 Protect Social Security & Medicare', 'Protect Social Security and Medicare benefits from cuts or privatization', '', false, true),
  ('healthcare_costs', 'healthcare', 'healthcare', 1, 90, '💵 Lower Healthcare Costs', 'Bring down the price of healthcare, hospital bills and medical care for families', '', false, true),
  ('tobacco_nicotine', 'healthcare', 'healthcare', 1, 100, '🚭 Tobacco & Vaping Rules', 'Tighten the rules on selling tobacco, vapes and nicotine products', '', false, true),
  ('public_health_vs_chemical_liability', 'healthcare', 'healthcare', 1, 110, '🧪 Chemical & Pesticide Maker Liability', 'Keep chemical and pesticide makers answerable in court for health harm, including state failure-to-warn suits', '', false, true),
  ('safety_net_work_requirements', 'healthcare', 'healthcare', 1, 120, '📝 Medicaid & SNAP Work Requirements', 'Require adults who are able to work to work, train or volunteer to keep Medicaid or SNAP benefits', '', false, true),
  ('medicaid', 'healthcare', 'healthcare', 1, 140, '🏥 Protect Medicaid', 'Protect and expand Medicaid coverage for low-income families, children, seniors and people with disabilities', '', false, true),
  ('long_term_care', 'healthcare', 'healthcare', 1, 200, '🏡 Long-Term Care', 'Expand and fund long-term care, including home care and nursing home staffing', '', false, true),
  ('pandemic_preparedness', 'healthcare', 'healthcare', 1, 210, '🦠 Pandemic Preparedness', 'Fund pandemic preparedness, including stockpiles, disease monitoring and early warning', '', false, true),
  ('food_drug_safety', 'healthcare', 'healthcare', 1, 230, '🥫 Food Safety & FDA Oversight', 'Fund and strengthen federal food and drug safety oversight, including FDA and USDA food inspection', '', false, true),
  ('disability_services', 'healthcare', 'healthcare', 1, 240, '♿ Disability Services & Benefits', 'Expand services, health coverage, benefits and work options for people with disabilities', '', false, true),
  ('cancer_screening', 'healthcare', 'healthcare', 1, 250, '🎗 Cancer Screening & Early Detection', 'Fund and widen cancer screening, early detection and awareness programs', '', false, true),
  ('health_price_transparency', 'healthcare', 'healthcare', 1, 260, '💲 Health Care Price Transparency', 'Make hospitals, labs and health plans publish their real prices and give patients clear bills', '', false, true),
  ('gmo_rules', 'healthcare', 'healthcare', 1, 270, '🧬 GMO Labeling & Safety Rules', 'Require clear labels and strong safety review for genetically engineered (GMO) foods, and keep states free to set their own rules', '', false, true),
  ('prior_auth_reform', 'healthcare', 'healthcare', 1, 280, '📋 Prior Authorization Reform', 'Set rules on how health plans use prior authorization, including decision times, public reporting and automated denials', '', false, true),
  ('pharma_liability', 'healthcare', 'healthcare', 1, 290, '⚖️ Drug & Vaccine Liability', 'End or narrow federal lawsuit shields for pharmaceutical, vaccine and medical-product makers so injured patients can sue in court', '', false, true),
  ('lower_taxes', 'spending_debt_waste', 'spending_debt_waste', 1, 10, '💰 Cut Income & Business Taxes', 'Cut income and business tax rates to shrink the size of government', '', false, true),
  ('gov_waste', 'spending_debt_waste', 'spending_debt_waste', 1, 20, '🧹 Cut Waste, Not Services', 'Cut duplicate programs and improper payments before raising any taxes', '', false, true),
  ('gov_balance', 'spending_debt_waste', 'spending_debt_waste', 1, 30, '⚖️ Balance the Budget', 'Balance the budget over time using both targeted spending cuts and closing tax loopholes', '', false, true),
  ('national_debt', 'spending_debt_waste', 'spending_debt_waste', 1, 40, '📉 Tackle the National Debt', 'Bring down the national debt and stop running huge yearly deficits', '', false, true),
  ('audit_spending', 'spending_debt_waste', 'spending_debt_waste', 1, 50, '🧾 Audit Spending & the Fed', 'Audit federal agencies and the Federal Reserve and root out wasteful spending', '', false, true),
  ('end_fed', 'spending_debt_waste', 'spending_debt_waste', 1, 60, '🏦 End the Federal Reserve', 'Abolish the Federal Reserve', '', false, true),
  ('gov_regulation', 'spending_debt_waste', 'spending_debt_waste', 1, 70, '✂️ Cut Federal Red Tape', 'Cut the number and cost of federal regulations and require review before new ones take effect', '', false, true),
  ('cut_spending', 'spending_debt_waste', 'spending_debt_waste', 1, 80, '✂️ Cut Federal Spending & Waste', 'Slash federal spending by cutting waste and shrinking government', '', false, true),
  ('gov_services', 'spending_debt_waste', 'spending_debt_waste', 1, 90, '🏛 Invest in Public Services', 'Protect Social Security, Medicaid and public services — even if it means higher taxes on top earners', '', false, true),
  ('wealth_inequality_tax_fairness', 'spending_debt_waste', 'spending_debt_waste', 1, 100, '📊 Wealth Inequality & Tax Fairness', 'Make the wealthiest households and largest corporations pay a fairer share of taxes', '', false, true),
  ('debt_ceiling', 'spending_debt_waste', 'spending_debt_waste', 1, 110, '🏦 Debt Limit', 'Raise or suspend the debt limit so the government can pay the bills it already owes', '', false, true),
  ('irs_funding', 'spending_debt_waste', 'spending_debt_waste', 1, 170, '🧾 IRS Funding', 'Fund the IRS, including more staff to collect taxes owed and help filers', '', false, true),
  ('government_shutdowns', 'spending_debt_waste', 'spending_debt_waste', 1, 180, '⏸ Government Shutdowns', 'Pass a law that keeps the government funded automatically if Congress misses the deadline', '', false, true),
  ('balanced_budget_amendment', 'spending_debt_waste', 'spending_debt_waste', 1, 200, '📜 Balanced Budget Amendment', 'Amend the Constitution to require a balanced federal budget', '', false, true),
  ('pro_life', 'abortion_repro', 'abortion_repro', 1, 10, '🕊 Pro-Life Protections', 'Protect the unborn and limit abortion', '', false, true),
  ('repro_balance', 'abortion_repro', 'abortion_repro', 1, 20, '⚖️ Limits With Exceptions', 'Allow early-term access with limits and clear exceptions', '', false, true),
  ('pro_choice', 'abortion_repro', 'abortion_repro', 1, 30, '✊ Protect Reproductive Rights', 'Protect abortion access and reproductive freedom', '', false, true),
  ('ivf_access', 'abortion_repro', 'abortion_repro', 1, 40, '👶 IVF & Fertility Care', 'Protect access to IVF and other fertility treatment, and help families afford it', '', false, true),
  ('contraception_access', 'abortion_repro', 'abortion_repro', 1, 60, '🩺 Contraception Access', 'Protect access to birth control, including over-the-counter and insurance coverage', '', false, true),
  ('gun_rights', 'guns', 'guns', 1, 10, '🔫 Protect Gun Rights', 'Protect Second Amendment and the right to bear arms', '', false, true),
  ('gun_balance', 'guns', 'guns', 1, 20, '⚖️ Rights + Common-Sense Safety', 'Keep legal gun ownership but require universal background checks and red-flag laws', '', false, true),
  ('gun_safety', 'guns', 'guns', 1, 30, '🦺 Stronger Gun Safety Laws', 'Pass stronger gun safety laws to reduce gun violence', '', false, true),
  ('climate_action', 'climate_energy', 'climate_energy', 1, 10, '🌱 Climate Action & Clean Energy', 'Act on climate and invest in clean energy', '', false, true),
  ('enviro_energy', 'climate_energy', 'climate_energy', 1, 20, '⚡ Energy Independence', 'Use every energy source — gas, nuclear and renewables — to keep power reliable and affordable', '', false, true),
  ('enviro_balance', 'climate_energy', 'climate_energy', 1, 30, '⚖️ Practical Stewardship', 'Protect clean air and water while keeping responsible jobs in farming and energy', '', false, true),
  ('lands_energy', 'climate_energy', 'climate_energy', 1, 40, '⛏ Energy & Resource Development', 'Expand domestic energy, mining & resource development', '', false, true),
  ('lands_preserve', 'climate_energy', 'climate_energy', 1, 50, '🏔 Protect Public Lands', 'Protect public lands & wild places for future generations', '', false, true),
  ('lands_keep_public', 'climate_energy', 'climate_energy', 1, 60, '🏞 Keep Public Lands Public', 'Keep public lands in public hands — oppose selling or transferring federal land to states or developers', '', false, true),
  ('lands_balance', 'climate_energy', 'climate_energy', 1, 70, '⚖️ Balanced Land Use', 'Allow grazing, recreation and limited energy on public land while protecting core wild areas', '', false, true),
  ('lands_local', 'climate_energy', 'climate_energy', 1, 80, '🤠 Local Land Control', 'Transfer more federal land decisions to states and county governments', '', false, true),
  ('property_rights', 'climate_energy', 'climate_energy', 1, 90, '🏡 Private Property Rights', 'Protect private property rights and limit government eminent-domain seizures', '', false, true),
  ('datacenter_growth', 'climate_energy', 'climate_energy', 1, 100, '🖥 Data Centers & AI Growth', 'Welcome data-center and AI investment for the jobs, tax base and competitiveness it brings', '', false, true),
  ('datacenter_water', 'climate_energy', 'climate_energy', 1, 110, '💧 Data Centers & Water', 'Require data centers to prove they won’t drain scarce local water — closed-loop cooling and no shifting of farm water to industrial use', '', false, true),
  ('datacenter_power', 'climate_energy', 'climate_energy', 1, 120, '⚡ Data Centers, Power & Ratepayers', 'Make data centers bring their own clean power and pay their own way, so they don’t raise family utility bills or worsen air pollution', '', false, true),
  ('disaster_resilience', 'climate_energy', 'climate_energy', 1, 130, '🔥 Wildfire & Disaster Resilience', 'Prepare for wildfires, floods and droughts and speed up disaster recovery', '', false, true),
  ('water', 'climate_energy', 'climate_energy', 1, 140, '💧 Water Conservation', 'Conserve water and protect rivers and lakes', '', false, true),
  ('water_storage', 'climate_energy', 'climate_energy', 1, 160, '🚰 Water Storage & Infrastructure', 'Build reservoirs, pipelines and recycling to secure future water supply', '', false, true),
  ('energy_production', 'climate_energy', 'climate_energy', 1, 170, '🛢 Expand Domestic Energy Production', 'Unleash American oil, gas and nuclear to lower energy prices and boost independence', '', false, true),
  ('permitting_reform', 'climate_energy', 'climate_energy', 1, 180, '⏱ Faster Permits & Reviews', 'Speed up federal permits by narrowing environmental review and setting firm deadlines', '', false, true),
  ('tribal_consultation', 'climate_energy', 'climate_energy', 1, 190, '🪶 Tribal Consultation & Rights', 'Government-to-government consultation, tribal sovereignty, and protection of tribal land, resources, and cultural sites', '', false, true),
  ('mine_cleanup', 'climate_energy', 'climate_energy', 1, 200, '🪨 Mine Cleanup & Mining Waste', 'Clean up abandoned mines and limit mining waste dumped on public land', '', false, true),
  ('nuclear_power', 'climate_energy', 'climate_energy', 1, 210, '⚛️ Nuclear Power', 'Build more nuclear power plants, including new small reactors', '', false, true),
  ('illegal_fishing', 'climate_energy', 'climate_energy', 1, 270, '🐟 Illegal Fishing & Seafood Fraud', 'Crack down on illegal fishing and on seafood sold under a false origin', '', false, true),
  ('grid_reliability', 'climate_energy', 'climate_energy', 1, 280, '🔌 Power Grid Reliability', 'Keep enough steady power on the grid to prevent blackouts', '', false, true),
  ('air_quality', 'climate_energy', 'climate_energy', 1, 290, '🌬️ Air Quality', 'Cut air pollution and keep the air clean and safe to breathe', '', false, true),
  ('back_police', 'crime_safety', 'crime_safety', 1, 10, '👮 Back Law Enforcement', 'Fund police and impose tougher penalties for violent crime', '', false, true),
  ('justice_balance', 'crime_safety', 'crime_safety', 1, 20, '⚖️ Safe & Fair Justice', 'Fund police while adding training, body cameras and accountability for misconduct', '', false, true),
  ('justice_reform', 'crime_safety', 'crime_safety', 1, 30, '🤝 Criminal Justice Reform', 'Reform sentencing and reduce mass incarceration', '', false, true),
  ('cannabis_reform', 'crime_safety', 'crime_safety', 1, 40, '🌿 Cannabis Reform', 'Legalize or decriminalize cannabis and clear past low-level convictions', '', false, true),
  ('tough_on_crime', 'crime_safety', 'crime_safety', 1, 50, '🚔 Tough on Crime', 'Crack down on crime with strong policing and tougher sentences for offenders', '', false, true),
  ('police_reform', 'crime_safety', 'crime_safety', 1, 70, '🚓 Police Accountability Rules', 'Set national rules for police conduct — limits on chokeholds and no-knock warrants, a misconduct registry and narrower qualified immunity', '', false, true),
  ('election_security', 'election_integrity', 'election_integrity', 1, 20, '🔐 Election Security & Ballot Safeguards', 'Verify eligibility and secure how ballots are handled, tracked and audited', '', false, true),
  ('democracy_balance', 'election_integrity', 'election_integrity', 1, 30, '⚖️ Secure & Accessible Voting', 'Require voter ID but keep early voting and mail ballots widely available', '', false, true),
  ('voting_access', 'election_integrity', 'election_integrity', 1, 40, '📩 Expand Voting Access', 'Protect and expand access to the ballot box', '', false, true),
  ('voter_id', 'election_integrity', 'election_integrity', 1, 50, '🪪 Voter ID & Election Integrity', 'Require photo ID to vote and tighten safeguards against voter fraud', '', false, true),
  ('redistricting_gerrymandering', 'election_integrity', 'election_integrity', 1, 60, '🧩 Redistricting & Gerrymandering', 'Draw congressional and legislative maps through independent, nonpartisan processes instead of partisan gerrymanders', '', false, true),
  ('proof_of_citizenship', 'election_integrity', 'election_integrity', 1, 70, '🪪 Proof of Citizenship to Register', 'Require documentary proof of U.S. citizenship to register to vote in federal elections', '', false, true),
  ('electoral_college', 'election_integrity', 'election_integrity', 1, 90, '🏛 Electoral College', 'Keep the Electoral College for choosing the president', '', false, true),
  ('dc_statehood', 'election_integrity', 'election_integrity', 1, 100, '🏛 D.C. Statehood', 'Make Washington, D.C. the 51st state, with full representation in Congress', '', false, true),
  ('puerto_rico_status', 'election_integrity', 'election_integrity', 1, 120, '🇵🇷 Puerto Rico Statehood', 'Admit Puerto Rico as a state if its voters choose it', '', false, true),
  ('ranked_choice_voting', 'election_integrity', 'election_integrity', 1, 130, '🔢 Ranked-Choice Voting', 'Let states and cities use ranked-choice voting', '', false, true),
  ('foreign_election_interference', 'election_integrity', 'election_integrity', 1, 140, '🛡 Foreign Election Interference', 'Block foreign money, hacking and influence campaigns aimed at U.S. elections', '', false, true),
  ('ai_deepfakes_elections', 'election_integrity', 'election_integrity', 1, 150, '🎭 AI Deepfakes in Elections', 'Ban or require labels on deceptive AI-made videos, audio and images in election ads', '', false, true),
  ('checks_balances', 'checks_and_balances', 'checks_and_balances', 1, 10, '⚖️ Congress as a Check on the Executive', 'Keep Congress and the courts as a real check on executive power, whoever is president', '', false, true),
  ('war_powers', 'checks_and_balances', 'checks_and_balances', 1, 20, '⚔️ Congress and War Powers', 'Require a vote of Congress before U.S. forces are committed to hostilities', '', false, true),
  ('judicial_check', 'checks_and_balances', 'checks_and_balances', 1, 30, '🧑‍⚖️ Court Orders on the Executive', 'Let federal courts halt unlawful executive action, including nationwide', '', false, true),
  ('power_of_purse', 'checks_and_balances', 'checks_and_balances', 1, 40, '🧮 Power of the Purse', 'Require the executive to spend what Congress appropriated instead of withholding or redirecting it', '', false, true),
  ('congress_oversight', 'checks_and_balances', 'checks_and_balances', 1, 50, '🕵 Congressional Oversight', 'Make the executive branch answer congressional subpoenas, document requests and testimony', '', false, true),
  ('states_federal_power', 'checks_and_balances', 'checks_and_balances', 1, 60, '🗺 Whose Rule Governs: State or Federal', 'When federal and state rules cover the same subject, let the state’s choice stand unless there’s a clear national reason to override it', '', false, true),
  ('state_standing', 'checks_and_balances', 'checks_and_balances', 1, 70, '🗽 States Suing Washington', 'Let states take the federal government to court over federal enforcement choices that hit them', '', false, true),
  ('guard_authority', 'checks_and_balances', 'checks_and_balances', 1, 80, '🪖 Who Commands the National Guard', 'Keep the National Guard under the governor unless the state consents to federal control', '', false, true),
  ('civil_service_control', 'checks_and_balances', 'checks_and_balances', 1, 90, '🗂 Control of the Civil Service', 'Let the President reclassify policy-influencing career jobs so those employees can be hired and removed without the usual civil-service procedures', '', false, true),
  ('scotus_reform', 'checks_and_balances', 'checks_and_balances', 1, 100, '⚖️ Supreme Court Reform', 'Set an ethics code and term limits for Supreme Court justices', '', false, true),
  ('term_limits', 'checks_and_balances', 'checks_and_balances', 1, 110, '⏳ Term Limits for Congress', 'Set term limits so Congress gets fresh faces instead of career politicians', '', false, true),
  ('stock_trading_ban', 'checks_and_balances', 'checks_and_balances', 1, 120, '🚫 Ban Congressional Stock Trading', 'Ban members of Congress from trading individual stocks while in office', '', false, true),
  ('gov_transparency', 'checks_and_balances', 'checks_and_balances', 1, 130, '🔍 Transparency & Anti-Corruption', 'Force more disclosure, ban member stock trading and toughen ethics rules', '', false, true),
  ('campaign_finance', 'checks_and_balances', 'checks_and_balances', 1, 140, '💸 Get Money Out of Politics', 'Limit big money and super-PAC influence over our elections', '', false, true),
  ('reform_balance', 'checks_and_balances', 'checks_and_balances', 1, 150, '⚖️ Practical Government Reform', 'Make government work better through common-sense efficiency, ethics and accountability', '', false, true),
  ('epstein_files_transparency', 'checks_and_balances', 'checks_and_balances', 1, 160, '📂 Epstein Files Transparency', 'Release the federal government’s Epstein files in full and on the deadline the law sets', '', false, true),
  ('fed_independence', 'checks_and_balances', 'checks_and_balances', 1, 170, '💱 Federal Reserve Independence', 'Keep the Federal Reserve independent, so presidents cannot fire its governors or dictate interest rates', '', false, true),
  ('senate_filibuster', 'checks_and_balances', 'checks_and_balances', 1, 180, '🎙 Senate Filibuster', 'Keep the Senate’s 60-vote filibuster rule for passing most legislation', '', false, true),
  ('congress_pay', 'checks_and_balances', 'checks_and_balances', 1, 190, '💰 Congressional Pay', 'Freeze or limit pay raises for members of Congress, and cut their pay if the budget is late', '', false, true),
  ('line_item_veto', 'checks_and_balances', 'checks_and_balances', 1, 230, '✂️ Line-Item Veto', 'Let the President cancel single items in spending bills, with Congress able to overrule', '', false, true),
  ('one_subject_rule', 'checks_and_balances', 'checks_and_balances', 1, 240, '1️⃣ One Subject Per Bill', 'Limit each bill to a single subject and strike unrelated add-ons', '', false, true),
  ('congress_accountability', 'checks_and_balances', 'checks_and_balances', 1, 250, '🏛️ Congressional Accountability', 'Hold Congress, its members and its staff to clear checks, disclosure and rules of their own', '', false, true),
  ('school_choice', 'education_parental', 'education_parental', 1, 10, '🎓 School Choice & Education Freedom', 'Fund vouchers and charters so families can pick their school', '', false, true),
  ('edu_balance', 'education_parental', 'education_parental', 1, 20, '⚖️ Strengthen Every School', 'Fully fund public schools while letting some funding follow students to other options', '', false, true),
  ('public_schools', 'education_parental', 'education_parental', 1, 30, '🍎 Invest in Public Schools', 'Raise teacher pay and fund public schools and classrooms', '', false, true),
  ('edu_college_cost', 'education_parental', 'education_parental', 1, 40, '🎓 Lower College & Trade Costs', 'Make college and trade school affordable and cut student debt', '', false, true),
  ('edu_parental', 'education_parental', 'education_parental', 1, 50, '👪 Parental Rights in Schools', 'Give parents more say over curriculum, library materials and what their children are taught', '', false, true),
  ('school_safety', 'education_parental', 'education_parental', 1, 80, '🏫 School Safety', 'Fund school safety, including building security, counselors and threat-assessment teams', '', false, true),
  ('civics_education', 'education_parental', 'education_parental', 1, 90, '🏛 Civics Education', 'Teach more civics and American history in schools and colleges', '', false, true),
  ('religious_liberty', 'civil_rights_culture', 'civil_rights_culture', 1, 10, '⛪ Religious Liberty Focus', 'Protect religious freedom and conscience rights', '', false, true),
  ('rights_balance', 'civil_rights_culture', 'civil_rights_culture', 1, 20, '⚖️ Equal Treatment for All', 'Protect equal treatment in jobs and housing while protecting religious conscience', '', false, true),
  ('lgbtq_rights', 'civil_rights_culture', 'civil_rights_culture', 1, 30, '🏳️‍🌈 Protect LGBTQ+ Rights', 'Protect LGBTQ+ rights and anti-discrimination laws', '', false, true),
  ('free_speech', 'civil_rights_culture', 'civil_rights_culture', 1, 40, '🗣 Free Speech Protections', 'Protect free speech and limit government and Big Tech censorship', '', false, true),
  ('end_dei', 'civil_rights_culture', 'civil_rights_culture', 1, 50, '🚫 End DEI Programs', 'End diversity, equity and inclusion mandates in government and schools in favor of merit', '', false, true),
  ('privacy_rights', 'civil_rights_culture', 'civil_rights_culture', 1, 60, '🔒 Privacy & Big-Tech Accountability', 'Protect personal data and hold Big Tech accountable', '', false, true),
  ('english_official_language', 'civil_rights_culture', 'civil_rights_culture', 1, 90, '🗣 English as the Official Language', 'Make English the official language of the United States', '', false, true),
  ('flag_burning', 'civil_rights_culture', 'civil_rights_culture', 1, 100, '🚩 Flag Burning', 'Make burning the U.S. flag illegal', '', false, true),
  ('fisa_surveillance', 'civil_rights_culture', 'civil_rights_culture', 1, 110, '🕵️ FISA Section 702 Surveillance', 'Renew and keep FISA Section 702, the foreign-intelligence surveillance power', '', false, true),
  ('strong_defense', 'foreign_policy_defense', 'foreign_policy_defense', 1, 10, '🦅 Peace Through Strength', 'Maintain the strongest military and stand firm abroad', '', false, true),
  ('foreign_balance', 'foreign_policy_defense', 'foreign_policy_defense', 1, 20, '⚖️ Strategic Engagement', 'Keep a strong military but lead through NATO and allied diplomacy, not solo action', '', false, true),
  ('restraint', 'foreign_policy_defense', 'foreign_policy_defense', 1, 30, '🕊 Diplomacy & Restraint', 'Prioritize diplomacy and limit foreign military intervention', '', false, true),
  ('no_new_wars', 'foreign_policy_defense', 'foreign_policy_defense', 1, 40, '🏳 No New Wars', 'Pledge that the United States will start no new wars', '', false, true),
  ('america_first', 'foreign_policy_defense', 'foreign_policy_defense', 1, 50, '🇺🇸 America First', 'Put U.S. interests first and avoid foreign entanglements', '', false, true),
  ('america_first_fp', 'foreign_policy_defense', 'foreign_policy_defense', 1, 60, '🌐 America First Foreign Aid & Commitments', 'Cut, condition or wind down U.S. foreign aid and open-ended commitments abroad', '', false, true),
  ('israel_support', 'foreign_policy_defense', 'foreign_policy_defense', 1, 70, '🇮🇱 Support for Israel', 'Keep backing Israel with U.S. security aid, weapons and sanctions on its adversaries', '', false, true),
  ('iran_policy', 'foreign_policy_defense', 'foreign_policy_defense', 1, 80, '🇮🇷 Iran', 'What the United States does about Iran — hostilities and strikes, sanctions, and the nuclear deal', '', false, true),
  ('ukraine_policy', 'foreign_policy_defense', 'foreign_policy_defense', 1, 90, '🇺🇦 Ukraine', 'What the United States does about Ukraine — security assistance, supplemental aid, and war powers', '', false, true),
  ('yemen_policy', 'foreign_policy_defense', 'foreign_policy_defense', 1, 100, '🇾🇪 Yemen', 'What the United States does about Yemen — hostilities there and whether Congress authorized them', '', false, true),
  ('venezuela_policy', 'foreign_policy_defense', 'foreign_policy_defense', 1, 110, '🇻🇪 Venezuela', 'What the United States does about Venezuela — hostilities, oil revenue, and duties on its oil buyers', '', false, true),
  ('veterans', 'foreign_policy_defense', 'foreign_policy_defense', 1, 120, '🎖 Take Care of Veterans', 'Deliver better healthcare, benefits and support for the men and women who served', '', false, true),
  ('ukraine_aid', 'foreign_policy_defense', 'foreign_policy_defense', 1, 130, '🇺🇦 Further U.S. Aid to Ukraine', 'Send further U.S. aid to Ukraine (supplemental appropriations, security and economic assistance)', '', false, true),
  ('iran_hostilities', 'foreign_policy_defense', 'foreign_policy_defense', 1, 140, '⚔️ Congress Must Authorize Hostilities with Iran', 'Require Congress to authorize U.S. hostilities against Iran, and end hostilities it has not authorized', '', false, true),
  ('china_policy', 'foreign_policy_defense', 'foreign_policy_defense', 1, 160, '🇨🇳 Countering China', 'Take a firmer line on China’s government — limit its access to U.S. technology, land and investment, and deter it militarily', '', false, true),
  ('russia_sanctions', 'foreign_policy_defense', 'foreign_policy_defense', 1, 190, '🇷🇺 Sanctions on Russia', 'Keep and tighten U.S. sanctions on Russia’s government, banks and oil trade', '', false, true),
  ('cartel_strikes', 'foreign_policy_defense', 'foreign_policy_defense', 1, 220, '🎯 Military Strikes on Cartels', 'Use U.S. military force against drug cartels, including strikes at sea and abroad', '', false, true),
  ('cybersecurity', 'foreign_policy_defense', 'foreign_policy_defense', 1, 230, '🔐 Cybersecurity', 'Strengthen cyber defenses for federal systems and critical infrastructure, with reporting rules for attacks', '', false, true),
  ('north_korea_policy', 'foreign_policy_defense', 'foreign_policy_defense', 1, 240, '🇰🇵 North Korea Pressure', 'Keep sanctions and military deterrence in place against North Korea’s nuclear program', '', false, true),
  ('military_draft', 'foreign_policy_defense', 'foreign_policy_defense', 1, 250, '🪖 Draft Registration', 'Keep Selective Service draft registration in place', '', false, true),
  ('military_pay_families', 'foreign_policy_defense', 'foreign_policy_defense', 1, 270, '🎖️ Military Pay & Families', 'Raise pay and allowances for service members and fund child care and support for military families', '', false, true),
  ('nuclear_weapons', 'foreign_policy_defense', 'foreign_policy_defense', 1, 280, '☢️ Nuclear Weapons & Deterrence', 'Keep and modernize U.S. nuclear forces, including new missiles, submarines and the warhead program', '', false, true),
  ('military_cyber_ai', 'foreign_policy_defense', 'foreign_policy_defense', 1, 290, '💻 Military Cyber & AI', 'Build up Cyber Command and bring artificial intelligence into the military', '', false, true)
ON CONFLICT ("key") DO UPDATE SET
  "parent_key" = EXCLUDED."parent_key",
  "branch_key" = EXCLUDED."branch_key",
  "depth" = EXCLUDED."depth",
  "sort_order" = EXCLUDED."sort_order",
  "label" = EXCLUDED."label",
  "short_label" = EXCLUDED."short_label",
  "description" = EXCLUDED."description",
  "is_branch" = EXCLUDED."is_branch",
  "is_scorable" = EXCLUDED."is_scorable",
  "updated_at" = now();
--> statement-breakpoint

-- Depth 2: canonical sub-issues with an ISSUE_MAP parent within the same branch (64 rows)
INSERT INTO "issue_nodes" (
  "key", "parent_key", "branch_key", "depth", "sort_order",
  "label", "short_label", "description", "is_branch", "is_scorable"
) VALUES
  ('farm_programs', 'rural_ag', 'economy_cost_of_living', 2, 110, '🌽 Farm Bill & Farm Programs', 'Pass and fund the farm bill: commodity programs, crop insurance and farm support', '', false, true),
  ('housing_build', 'housing', 'economy_cost_of_living', 2, 130, '🏗 Build More Housing', 'Loosen zoning and permitting so more homes — including apartments — can be built', '', false, true),
  ('housing_first_time', 'housing', 'economy_cost_of_living', 2, 150, '🔑 Help First-Time Buyers', 'Help first-time and young buyers afford their first home', '', false, true),
  ('property_tax', 'prop_tax', 'economy_cost_of_living', 2, 170, '🏡 Lower Property Taxes (Housing)', 'Cap property taxes so families and seniors can afford to stay in their homes', '', false, true),
  ('tariffs_china', 'econ_trade', 'economy_cost_of_living', 2, 180, '🇨🇳 Tariffs on China & Unfair Trade', 'Use tariffs to counter China and unfair trade practices and protect American workers', '', false, true),
  ('tariffs_growth', 'econ_trade', 'economy_cost_of_living', 2, 190, '🏭 Tariffs & American Industry', 'Use tariffs to reshore manufacturing, protect American jobs and gain leverage over unfair traders', '', false, true),
  ('minimum_wage', 'econ_workers', 'economy_cost_of_living', 2, 330, '💵 Raise the Minimum Wage', 'Raise the minimum wage', '', false, true),
  ('union_rights', 'econ_workers', 'economy_cost_of_living', 2, 340, '🤝 Union & Bargaining Rights', 'Protect workers’ right to form unions and bargain collectively', '', false, true),
  ('ai_regulation', 'tech_balance', 'economy_cost_of_living', 2, 350, '🤖 AI Safety Rules', 'Set safety, testing and transparency rules for artificial intelligence', '', false, true),
  ('kids_online_safety', 'tech_balance', 'economy_cost_of_living', 2, 360, '🧒 Kids Online Safety', 'Require online platforms to protect children — safer default settings, age checks and parent controls', '', false, true),
  ('child_tax_credit', 'family_support', 'economy_cost_of_living', 2, 380, '👶 Child Tax Credit', 'Keep and expand the child tax credit, including for families with low earnings', '', false, true),
  ('antitrust_big_tech', 'econ_corp_account', 'economy_cost_of_living', 2, 390, '🔍 Big Tech Antitrust', 'Use antitrust law to break up or restrain the largest technology companies', '', false, true),
  ('no_tax_on_tips', 'tax_middle_class', 'economy_cost_of_living', 2, 420, '💵 No Tax on Tips', 'Exempt tips from federal income tax', '', false, true),
  ('right_to_repair', 'econ_corp_account', 'economy_cost_of_living', 2, 440, '🔧 Right to Repair', 'Require makers to sell the parts, tools and manuals people need to fix their own devices', '', false, true),
  ('noncompete_agreements', 'econ_workers', 'economy_cost_of_living', 2, 450, '✍️ Noncompete Agreements', 'Ban or sharply limit noncompete agreements that keep workers from changing jobs', '', false, true),
  ('gig_worker_rights', 'econ_workers', 'economy_cost_of_living', 2, 460, '🚗 Gig Worker Rights', 'Give gig and app-based workers employee protections and benefits', '', false, true),
  ('ai_content_labels', 'tech_balance', 'economy_cost_of_living', 2, 490, '🏷 Labels on AI-Made Content', 'Require clear labels on text, images, audio and video made with artificial intelligence', '', false, true),
  ('deportations', 'border_security', 'immigration_border', 2, 60, '🚨 Mass Deportations & Border Security', 'Carry out large-scale deportations of people here illegally and fully lock down the border', '', false, true),
  ('daca_dreamers', 'immigration_reform', 'immigration_border', 2, 80, '🎓 DACA & Dreamers', 'Protect Dreamers brought to the U.S. as children, through DACA and a path to legal status', '', false, true),
  ('asylum_rules', 'border_security', 'immigration_border', 2, 90, '🛂 Tighter Asylum Rules', 'Tighten asylum rules, with a higher screening bar and limits on claims made after crossing between ports of entry', '', false, true),
  ('h1b_visas', 'immig_legal', 'immigration_border', 2, 100, '💼 H-1B Skilled-Worker Visas', 'Keep and expand H-1B visas for skilled foreign workers', '', false, true),
  ('border_wall', 'border_security', 'immigration_border', 2, 110, '🧱 Border Wall', 'Build and finish a physical wall or barrier along the southern border', '', false, true),
  ('sanctuary_cities', 'border_security', 'immigration_border', 2, 120, '🚫 End Sanctuary Cities', 'End sanctuary policies and require local police and jails to cooperate with federal immigration agents', '', false, true),
  ('e_verify', 'border_security', 'immigration_border', 2, 130, '✅ E-Verify', 'Require all employers to check workers’ legal status with E-Verify', '', false, true),
  ('health_drug_prices', 'healthcare_costs', 'healthcare', 2, 20, '💉 Lower Prescription Drug Prices', 'Cap and negotiate prescription drug prices for patients', '', false, true),
  ('medicare', 'social_security', 'healthcare', 2, 130, '🩺 Protect Medicare', 'Protect Medicare benefits for seniors and people with disabilities from cuts or privatization', '', false, true),
  ('aca_subsidies', 'healthcare_costs', 'healthcare', 2, 150, '🧾 ACA Premium Tax Credits', 'Extend the enhanced Affordable Care Act premium tax credits that lower monthly premiums for marketplace plans', '', false, true),
  ('insulin_costs', 'healthcare_costs', 'healthcare', 2, 160, '💉 Insulin Costs', 'Cap what patients pay for insulin', '', false, true),
  ('opioid_crisis', 'health_mental', 'healthcare', 2, 170, '💊 Opioid Crisis Response', 'Fund treatment, overdose-reversal drugs and prevention to fight the opioid crisis', '', false, true),
  ('food_safety', 'food_drug_safety', 'healthcare', 2, 180, '🍽 Food Dyes & Additives', 'Limit artificial dyes, additives and ultra-processed ingredients in the food supply', '', false, true),
  ('medical_debt', 'healthcare_costs', 'healthcare', 2, 190, '🧾 Medical Debt', 'Cancel or limit medical debt, including keeping it off credit reports', '', false, true),
  ('pesticide_rules', 'public_health_vs_chemical_liability', 'healthcare', 2, 220, '🐛 Pesticide Review & Safety Rules', 'Keep strong federal review of pesticides and keep makers answerable in court for the harm they cause', '', false, true),
  ('snap_benefits', 'gov_services', 'spending_debt_waste', 2, 120, '🛒 SNAP Food Assistance', 'Protect SNAP food assistance funding and eligibility', '', false, true),
  ('postal_service', 'gov_services', 'spending_debt_waste', 2, 130, '📮 U.S. Postal Service', 'Keep the Postal Service public and fully funded, with no privatization', '', false, true),
  ('federal_workforce_cuts', 'cut_spending', 'spending_debt_waste', 2, 140, '✂️ Federal Workforce Cuts', 'Shrink the federal workforce through layoffs, buyouts and hiring freezes', '', false, true),
  ('estate_tax', 'wealth_inequality_tax_fairness', 'spending_debt_waste', 2, 150, '🏛 Keep the Estate Tax', 'Keep a federal estate tax on very large inheritances', '', false, true),
  ('corporate_tax_rate', 'wealth_inequality_tax_fairness', 'spending_debt_waste', 2, 160, '🏢 Raise Corporate Taxes', 'Raise the corporate income tax rate', '', false, true),
  ('doge', 'gov_waste', 'spending_debt_waste', 2, 190, '🏛 Department of Government Efficiency (DOGE)', 'Keep the Department of Government Efficiency (DOGE) and write it into law', '', false, true),
  ('mifepristone', 'pro_choice', 'abortion_repro', 2, 50, '💊 Abortion Pill Access', 'Keep mifepristone (the abortion pill) available, including by telehealth and mail', '', false, true),
  ('great_salt_lake', 'water', 'climate_energy', 2, 150, '🏞️ Great Salt Lake', 'Keep the Great Salt Lake from drying up — water for the lake, dust and wildlife protection', '', false, true),
  ('nuclear_waste_storage', 'nuclear_power', 'climate_energy', 2, 220, '🗄️ Nuclear Waste Storage', 'License and build places to store and dispose of spent nuclear fuel and high-level waste', '', false, true),
  ('ev_mandates', 'climate_action', 'climate_energy', 2, 230, '🔌 Electric-Vehicle Rules & Credits', 'Keep rules and tax credits that push a growing share of new cars and trucks to be electric', '', false, true),
  ('offshore_drilling', 'lands_energy', 'climate_energy', 2, 240, '🛢 Offshore Drilling', 'Open more U.S. ocean waters to offshore oil and gas leasing and drilling', '', false, true),
  ('building_appliance_efficiency', 'climate_action', 'climate_energy', 2, 250, '🏠 Building & Appliance Efficiency Rules', 'Keep energy-efficiency standards and rebates for federal buildings, homes and appliances', '', false, true),
  ('tribal_water_rights', 'tribal_consultation', 'climate_energy', 2, 260, '🪶 Tribal Water Rights Settlements', 'Approve, fund and carry out water rights settlements with Tribal nations', '', false, true),
  ('death_penalty', 'tough_on_crime', 'crime_safety', 2, 60, '⚖️ Death Penalty', 'Keep and use the death penalty for the worst crimes', '', false, true),
  ('bail_reform', 'justice_reform', 'crime_safety', 2, 80, '⚖️ Cash Bail Reform', 'End or limit cash bail so release depends on risk, not money', '', false, true),
  ('civil_asset_forfeiture', 'justice_reform', 'crime_safety', 2, 90, '🚓 Civil Asset Forfeiture', 'End or restrict police taking property without a criminal conviction', '', false, true),
  ('private_prisons', 'justice_reform', 'crime_safety', 2, 100, '🔒 Private Prisons', 'End federal contracts with private prisons and detention centers', '', false, true),
  ('mail_voting', 'voting_access', 'election_integrity', 2, 80, '📬 Vote by Mail', 'Protect and expand voting by mail and absentee ballots', '', false, true),
  ('dc_home_rule', 'dc_statehood', 'election_integrity', 2, 110, '🏛 D.C. Self-Rule (Home Rule)', 'Leave D.C.’s own laws to its elected local government', '', false, true),
  ('scotus_ethics', 'scotus_reform', 'checks_and_balances', 2, 200, '⚖️ Supreme Court Ethics Code', 'Require a binding ethics code, gift limits and recusal rules for Supreme Court justices', '', false, true),
  ('lobbying_revolving_door', 'gov_transparency', 'checks_and_balances', 2, 210, '🚪 Lobbying Revolving Door', 'Add longer waiting periods before lawmakers and senior officials can become lobbyists', '', false, true),
  ('pardon_power', 'checks_balances', 'checks_and_balances', 2, 220, '📜 Presidential Pardon Power', 'Put new limits on the president’s pardon power', '', false, true),
  ('student_debt_college_access', 'edu_college_cost', 'education_parental', 2, 60, '🎒 Student Debt & College Access', 'Relieve student debt and widen access to college for students who could not otherwise attend', '', false, true),
  ('school_library_books', 'edu_parental', 'education_parental', 2, 70, '📚 Let Boards Remove Library Books', 'Let parents and school boards review and remove school library books they find inappropriate', '', false, true),
  ('trans_athletes', 'lgbtq_rights', 'civil_rights_culture', 2, 70, '🏅 Transgender Athletes', 'Let transgender students and athletes compete on teams that match their gender identity', '', false, true),
  ('same_sex_marriage', 'lgbtq_rights', 'civil_rights_culture', 2, 80, '💍 Same-Sex Marriage', 'Protect the legal right of same-sex couples to marry', '', false, true),
  ('israel_military_aid', 'israel_support', 'foreign_policy_defense', 2, 150, '🇮🇱 U.S. Military Support for Israel', 'Keep providing U.S. military aid and arms sales to Israel, offensive and defensive alike', '', false, true),
  ('taiwan_support', 'china_policy', 'foreign_policy_defense', 2, 170, '🇹🇼 Support for Taiwan', 'Back Taiwan with U.S. arms sales, security aid and closer ties to deter an attack', '', false, true),
  ('tiktok_ban', 'china_policy', 'foreign_policy_defense', 2, 180, '📱 TikTok Sell-or-Ban Law', 'Require TikTok and other apps controlled by foreign adversaries to cut ties with them or be banned in the U.S.', '', false, true),
  ('nato_commitment', 'foreign_balance', 'foreign_policy_defense', 2, 200, '🛡️ NATO Commitment', 'Stay in NATO and keep the U.S. pledge to defend its allies', '', false, true),
  ('usaid_foreign_aid', 'america_first_fp', 'foreign_policy_defense', 2, 210, '🌍 USAID & Foreign Aid Cuts', 'Close or cut back USAID and reduce U.S. foreign aid', '', false, true),
  ('foreign_farmland_ownership', 'china_policy', 'foreign_policy_defense', 2, 260, '🌾 Foreign Farmland Ownership', 'Limit foreign governments and adversary-linked buyers from owning U.S. farmland', '', false, true)
ON CONFLICT ("key") DO UPDATE SET
  "parent_key" = EXCLUDED."parent_key",
  "branch_key" = EXCLUDED."branch_key",
  "depth" = EXCLUDED."depth",
  "sort_order" = EXCLUDED."sort_order",
  "label" = EXCLUDED."label",
  "short_label" = EXCLUDED."short_label",
  "description" = EXCLUDED."description",
  "is_branch" = EXCLUDED."is_branch",
  "is_scorable" = EXCLUDED."is_scorable",
  "updated_at" = now();
--> statement-breakpoint

-- Idempotent backfill from existing vr_measure_provisions rows (if present).
-- Preserves every existing "separate idea" row as a bill_section with
-- section_type = 'provision' and maps its direction ('yea_supports' -> 'supports',
-- 'yea_opposes' -> 'opposes') into bill_section_issues with zero weights.
DO $$
BEGIN
  IF to_regclass('public.vr_measure_provisions') IS NOT NULL THEN
    INSERT INTO "bill_sections" (
      "measure_id", "parent_section_id", "section_type", "section_ref",
      "heading", "summary", "source_url", "sort_order", "removed", "legacy_provision_id"
    )
    SELECT
      p."measure_id",
      NULL,
      'provision',
      COALESCE(
        NULLIF(substring(COALESCE(p."label", '') || ' ' || COALESCE(p."description", '') FROM '(?:Div(?:ision)?\.?\s+[A-Z0-9]+|Title\s+[IVX0-9]+|Sec(?:tion)?\.?\s+[0-9]+[A-Za-z0-9\-]*)'), ''),
        ''
      ),
      p."label",
      COALESCE(p."description", ''),
      p."source_url",
      COALESCE(p."sort_order", 0),
      COALESCE(p."removed", false),
      p."id"
    FROM "vr_measure_provisions" p
    INNER JOIN "vr_measures" m ON m."id" = p."measure_id"
    ON CONFLICT ("legacy_provision_id") DO NOTHING;

    INSERT INTO "bill_section_issues" (
      "bill_section_id", "issue_key", "direction", "rationale", "source_url"
    )
    SELECT
      bs."id",
      p."issue_key",
      CASE p."support_meaning"
        WHEN 'yea_supports' THEN 'supports'
        WHEN 'yea_opposes' THEN 'opposes'
      END,
      COALESCE(p."description", ''),
      p."source_url"
    FROM "vr_measure_provisions" p
    INNER JOIN "bill_sections" bs ON bs."legacy_provision_id" = p."id"
    INNER JOIN "issue_nodes" n ON n."key" = p."issue_key"
    WHERE p."issue_key" IS NOT NULL
      AND p."support_meaning" IN ('yea_supports', 'yea_opposes')
    ON CONFLICT ("bill_section_id", "issue_key") DO NOTHING;
  END IF;
END $$;
