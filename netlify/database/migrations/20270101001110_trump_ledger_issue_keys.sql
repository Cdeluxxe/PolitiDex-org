-- New canonical keys for the Trump promise ledger, Dec 28, 2026.
--
-- bitcoin_crypto_support is a level-2 child of crypto_cbdc (Cryptocurrency Rules
-- & Digital Dollar), the same way no_tax_on_tips sits under tax_middle_class.
-- teacher_tenure is a level-2 child of public_schools. The rest are level-1 keys
-- under their core topic. The deep-root seed is applied and append-only, so the
-- new issue_nodes rows are added here.

INSERT INTO "dd_issue_keys" ("issue_key") VALUES
  ('bitcoin_crypto_support'),
  ('national_monuments_heritage'),
  ('teacher_tenure'),
  ('chronic_disease_research'),
  ('counterterrorism'),
  ('counter_extremism'),
  ('hbcu_funding'),
  ('guantanamo_detention'),
  ('originalist_judges'),
  ('cuba_policy'),
  ('syria_policy'),
  ('interrogation_policy'),
  ('remittance_restrictions'),
  ('law_school_accreditation')
ON CONFLICT ("issue_key") DO NOTHING;
--> statement-breakpoint

INSERT INTO "issue_nodes" (
  "key", "parent_key", "branch_key", "depth", "sort_order",
  "label", "short_label", "description", "is_branch", "is_scorable"
) VALUES
  ('bitcoin_crypto_support', 'crypto_cbdc', 'economy_cost_of_living', 2, 225, '₿ Bitcoin & Crypto Adoption', 'Back Bitcoin and crypto and support their use and growth in the U.S.', '', false, true),
  ('national_monuments_heritage', 'civil_rights_culture', 'civil_rights_culture', 1, 120, '🗿 National Monuments & Heritage', 'Honor American history with national monuments, memorials and historic names', '', false, true),
  ('teacher_tenure', 'public_schools', 'education_parental', 2, 35, '👩‍🏫 Teacher Tenure', 'Keep teacher tenure protections for public school teachers', '', false, true),
  ('chronic_disease_research', 'healthcare', 'healthcare', 1, 300, '🧬 Chronic Disease Research', 'Find and address the causes of rising chronic illness', '', false, true),
  ('counterterrorism', 'foreign_policy_defense', 'foreign_policy_defense', 1, 300, '🎯 Counterterrorism & ISIS', 'Defeat ISIS and other terrorist groups and cut off their recruiting', '', false, true),
  ('counter_extremism', 'crime_safety', 'crime_safety', 1, 80, '🧭 Countering Radical Extremism', 'Identify and counter radical extremist ideology and radicalization at home', '', false, true),
  ('hbcu_funding', 'education_parental', 'education_parental', 1, 100, '🎓 Historically Black Colleges & Universities', 'Keep and increase federal funding for historically Black colleges and universities', '', false, true),
  ('guantanamo_detention', 'foreign_policy_defense', 'foreign_policy_defense', 1, 310, '⛓️ Guantanamo Bay Detention', 'Keep the Guantanamo Bay detention center open for terrorism suspects', '', false, true),
  ('originalist_judges', 'checks_and_balances', 'checks_and_balances', 1, 260, '📜 Originalist Judges', 'Appoint judges who interpret the Constitution as originally understood', '', false, true),
  ('cuba_policy', 'foreign_policy_defense', 'foreign_policy_defense', 1, 320, '🇨🇺 Cuba Policy', 'Keep pressure on Cuba''s government and reverse openings toward it', '', false, true),
  ('syria_policy', 'foreign_policy_defense', 'foreign_policy_defense', 1, 330, '🇸🇾 Syria Policy', 'Protect Syrian civilians, including through safe zones for refugees', '', false, true),
  ('interrogation_policy', 'foreign_policy_defense', 'foreign_policy_defense', 1, 340, '🚨 Harsh Interrogation', 'Allow harsh interrogation methods such as waterboarding for terrorism suspects', '', false, true),
  ('remittance_restrictions', 'immigration_border', 'immigration_border', 1, 150, '💸 Money Transfers Abroad', 'Restrict money transfers sent from the U.S. to certain foreign countries', '', false, true),
  ('law_school_accreditation', 'education_parental', 'education_parental', 1, 110, '⚖️ Law School Accreditation', 'Change who accredits law schools, including the American Bar Association''s role', '', false, true)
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

-- insurer_subsidy_distortion was registered in vr_issue_tree by 20270101001095 but
-- never added to issue_nodes, so the deep-root tree test on main reports it missing.
-- Place it where issue-subtopic-tree-data.js puts it: under healthcare_costs.
INSERT INTO "dd_issue_keys" ("issue_key") VALUES ('insurer_subsidy_distortion')
ON CONFLICT ("issue_key") DO NOTHING;
--> statement-breakpoint

INSERT INTO "issue_nodes" (
  "key", "parent_key", "branch_key", "depth", "sort_order",
  "label", "short_label", "description", "is_branch", "is_scorable"
) VALUES
  ('insurer_subsidy_distortion', 'healthcare_costs', 'healthcare', 2, 155, '📉 Insurer Subsidy Market Distortion', 'Curb or reform federal premium subsidies paid straight to health insurers out of concern that they prop up or inflate premiums and distort the insurance market.', '', false, true)
ON CONFLICT ("key") DO NOTHING;
