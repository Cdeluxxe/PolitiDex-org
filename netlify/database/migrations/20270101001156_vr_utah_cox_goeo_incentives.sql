-- pack-generation: derived
-- ─────────────────────────────────────────────────────────────────────────────
-- vr_measures / vr_measure_issues / vr_positions — Utah Gov. Spencer Cox
-- Board-Approved Lens: GOEO Economic Opportunity Board Company Incentives (2021–2026)
-- ─────────────────────────────────────────────────────────────────────────────
-- Primary source: GOEO Incented Companies table (business.utah.gov/recruitment/companies/),
-- 125 listed company incentives dated 2021–2026. Creekstone Energy (2026) is already
-- on file as GOEO-2026-CREEKSTONE. This migration adds the 25 other incentives that
-- touch tracked PolitiDex issues (nuclear, oil/gas, coal, solar, battery/grid,
-- critical minerals/mining, rail/transit, semiconductors, crypto, firearms).
-- The remaining 99 general manufacturing, food, retail, and office expansions do
-- not touch a tracked issue and are skipped.
--
-- Statutory nuance (controlled by GOEO_COUNTS_AS_GOVERNOR_APPOINTED = true in
-- stance-helpers.js): Utah Code 63N-1a-401 states members are "appointed by the
-- executive director in consultation with the governor" with Senate consent,
-- while business.utah.gov/boards/economic-opportunity-board/ states all 9 sitting
-- members were appointed by Gov. Cox.
-- Idempotent via NOT EXISTS / ON CONFLICT.
-- ─────────────────────────────────────────────────────────────────────────────

-- GOEO-2026-VALAR-ATOMICS (2026) · Valar Atomics Inc.
DO $$
DECLARE m_id integer;
  u text := 'https://business.utah.gov/recruitment/companies/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2026-VALAR-ATOMICS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2026-VALAR-ATOMICS',
      'GOEO Board Tax Credit Incentive: Valar Atomics Inc. (2026)',
      'Valar Atomics Inc. tax credit (GOEO Board)',
      'Awards Valar Atomics Inc. up to $106,737,499 over 10 years (50% post-performance tax credit) backing a $1.30 billion advanced nuclear microreactor and nuclear power investment creating 275 projected jobs in Utah.',
      'approved', u, 'GOEO · Economic Opportunity Board',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63N/Chapter1A/63N-1a-S401.html',
        'boardPageUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members (GOEO board page; 63N-1a-401 says executive director in consultation with governor)',
        'maxCapIncentive', '$106,737,499',
        'capitalInvestment', '$1,299,110,000',
        'projectedJobs', '275',
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'GOEO Economic Opportunity Board',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'boardApproved', true,
          'note', 'Board page states all 9 appointed by Gov. Cox; Utah Code 63N-1a-401 specifies executive director in consultation with governor'
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'nuclear_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'nuclear_power', true, 'yea_supports',
      'Backs Valar Atomics'' $1.30 billion advanced nuclear power project in Utah with up to $106.7 million in GOEO tax credits.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'enviro_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'enviro_energy', false, 'yea_supports',
      'Incentivizes advanced nuclear generation capacity as part of Utah''s low-carbon baseload energy expansion.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_energy', false, 'yea_supports',
      'Commits up to $106.7 million in state economic incentives to expand in-state nuclear energy production.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'energy_production', false, 'yea_supports',
      'Supports major new nuclear power generation manufacturing and deployment in Utah.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2026-06-01T00:00:00Z', u,
    'Approved by GOEO Economic Opportunity Board (2026): up to $106,737,499 (50% over 10 years) for Valar Atomics Inc..')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- GOEO-2026-A1-LITHIUM (2026) · A 1 Lithium Inc. (Anson Resources Limited)
DO $$
DECLARE m_id integer;
  u text := 'https://business.utah.gov/recruitment/companies/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2026-A1-LITHIUM' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2026-A1-LITHIUM',
      'GOEO Board Tax Credit Incentive: A 1 Lithium Inc. (Anson Resources Limited) (2026)',
      'A 1 Lithium Inc. (Anson Resources Limited) tax credit (GOEO Board)',
      'Awards A 1 Lithium Inc. (Anson Resources) up to $212,518,588 over 20 years (50% post-performance tax credit) for a $714.3 million direct lithium extraction project in Emery County creating 138 projected jobs.',
      'approved', u, 'GOEO · Economic Opportunity Board',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63N/Chapter1A/63N-1a-S401.html',
        'boardPageUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members (GOEO board page; 63N-1a-401 says executive director in consultation with governor)',
        'maxCapIncentive', '$212,518,588',
        'capitalInvestment', '$714,263,323',
        'projectedJobs', '138',
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'GOEO Economic Opportunity Board',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'boardApproved', true,
          'note', 'Board page states all 9 appointed by Gov. Cox; Utah Code 63N-1a-401 specifies executive director in consultation with governor'
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_energy', true, 'yea_supports',
      'Backs a $714.3 million lithium extraction and critical-minerals development project in Emery County with up to $212.5 million in state tax credits.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'enviro_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'enviro_energy', false, 'yea_supports',
      'Incentivizes domestic battery-grade lithium supply for energy storage and electric-grid supply chains.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'econ_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'econ_growth', false, 'yea_supports',
      'Approves a major rural Emery County capital investment projected to generate $425 million in new state revenue.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2026-06-01T00:00:00Z', u,
    'Approved by GOEO Economic Opportunity Board (2026): up to $212,518,588 (50% over 20 years) for A 1 Lithium Inc. (Anson Resources Limited).')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- GOEO-2026-WATERLEAF-RESOURCES (2026) · Waterleaf Resources, LLC
DO $$
DECLARE m_id integer;
  u text := 'https://business.utah.gov/recruitment/companies/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2026-WATERLEAF-RESOURCES' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2026-WATERLEAF-RESOURCES',
      'GOEO Board Tax Credit Incentive: Waterleaf Resources, LLC (2026)',
      'Waterleaf Resources, LLC tax credit (GOEO Board)',
      'Awards Waterleaf Resources, LLC up to $2,511,718 over 5 years (30% post-performance tax credit) for a $674.2 million resource development project in Utah creating 56 projected jobs.',
      'approved', u, 'GOEO · Economic Opportunity Board',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63N/Chapter1A/63N-1a-S401.html',
        'boardPageUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members (GOEO board page; 63N-1a-401 says executive director in consultation with governor)',
        'maxCapIncentive', '$2,511,718',
        'capitalInvestment', '$674,193,000',
        'projectedJobs', '56',
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'GOEO Economic Opportunity Board',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'boardApproved', true,
          'note', 'Board page states all 9 appointed by Gov. Cox; Utah Code 63N-1a-401 specifies executive director in consultation with governor'
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_energy', true, 'yea_supports',
      'Awards state tax credits backing Waterleaf Resources'' $674.2 million resource development investment in Utah.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'econ_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'econ_growth', false, 'yea_supports',
      'Incentivizes $674.2 million in projected capital investment and $8.4 million in new state revenue.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2026-06-01T00:00:00Z', u,
    'Approved by GOEO Economic Opportunity Board (2026): up to $2,511,718 (30% over 5 years) for Waterleaf Resources, LLC.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- GOEO-2026-TRIGG-MINERALS (2026) · Trigg Minerals (USA) LLC
DO $$
DECLARE m_id integer;
  u text := 'https://business.utah.gov/recruitment/companies/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2026-TRIGG-MINERALS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2026-TRIGG-MINERALS',
      'GOEO Board Tax Credit Incentive: Trigg Minerals (USA) LLC (2026)',
      'Trigg Minerals (USA) LLC tax credit (GOEO Board)',
      'Awards Trigg Minerals (USA) LLC up to $16,544,945 over 9 years (40% post-performance tax credit) for a $287.4 million critical-minerals mining expansion in Utah creating 400 projected jobs.',
      'approved', u, 'GOEO · Economic Opportunity Board',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63N/Chapter1A/63N-1a-S401.html',
        'boardPageUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members (GOEO board page; 63N-1a-401 says executive director in consultation with governor)',
        'maxCapIncentive', '$16,544,945',
        'capitalInvestment', '$287,400,000',
        'projectedJobs', '400',
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'GOEO Economic Opportunity Board',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'boardApproved', true,
          'note', 'Board page states all 9 appointed by Gov. Cox; Utah Code 63N-1a-401 specifies executive director in consultation with governor'
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_energy', true, 'yea_supports',
      'Backs Trigg Minerals'' $287.4 million domestic critical-minerals mining operations in Utah with up to $16.5 million in tax credits.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'econ_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'econ_growth', false, 'yea_supports',
      'Incentivizes 400 projected jobs and $41.4 million in new state revenue.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2026-06-01T00:00:00Z', u,
    'Approved by GOEO Economic Opportunity Board (2026): up to $16,544,945 (40% over 9 years) for Trigg Minerals (USA) LLC.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- GOEO-2026-INTEGRATED-RAIL (2026) · Integrated Rail and Resources, Inc.
DO $$
DECLARE m_id integer;
  u text := 'https://business.utah.gov/recruitment/companies/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2026-INTEGRATED-RAIL' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2026-INTEGRATED-RAIL',
      'GOEO Board Tax Credit Incentive: Integrated Rail and Resources, Inc. (2026)',
      'Integrated Rail and Resources, Inc. tax credit (GOEO Board)',
      'Awards Integrated Rail and Resources, Inc. up to $1,369,993 over 6 years (50% post-performance tax credit) for an $87.5 million rail transload and resource logistics facility in Utah creating 40 projected jobs.',
      'approved', u, 'GOEO · Economic Opportunity Board',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63N/Chapter1A/63N-1a-S401.html',
        'boardPageUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members (GOEO board page; 63N-1a-401 says executive director in consultation with governor)',
        'maxCapIncentive', '$1,369,993',
        'capitalInvestment', '$87,475,555',
        'projectedJobs', '40',
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'GOEO Economic Opportunity Board',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'boardApproved', true,
          'note', 'Board page states all 9 appointed by Gov. Cox; Utah Code 63N-1a-401 specifies executive director in consultation with governor'
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'infrastructure') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'infrastructure', true, 'yea_supports',
      'Backs an $87.5 million freight rail and resource transload infrastructure investment in Utah.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_energy', false, 'yea_supports',
      'Supports rail logistics serving Utah''s energy and mineral resource sectors.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2026-03-01T00:00:00Z', u,
    'Approved by GOEO Economic Opportunity Board (2026): up to $1,369,993 (50% over 6 years) for Integrated Rail and Resources, Inc..')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- GOEO-2025-UTAH-ENERGY-1 (2025) · Utah Energy, LLC (Project 1)
DO $$
DECLARE m_id integer;
  u text := 'https://business.utah.gov/recruitment/companies/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2025-UTAH-ENERGY-1' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2025-UTAH-ENERGY-1',
      'GOEO Board Tax Credit Incentive: Utah Energy, LLC (Project 1) (2025)',
      'Utah Energy, LLC (Project 1) tax credit (GOEO Board)',
      'Awards Utah Energy, LLC (Project 1) up to $80,981,805 over 20 years (30% post-performance tax credit) for a $1.64 billion energy production investment in Utah creating 200 projected jobs.',
      'approved', u, 'GOEO · Economic Opportunity Board',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63N/Chapter1A/63N-1a-S401.html',
        'boardPageUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members (GOEO board page; 63N-1a-401 says executive director in consultation with governor)',
        'maxCapIncentive', '$80,981,805',
        'capitalInvestment', '$1,641,251,140',
        'projectedJobs', '200',
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'GOEO Economic Opportunity Board',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'boardApproved', true,
          'note', 'Board page states all 9 appointed by Gov. Cox; Utah Code 63N-1a-401 specifies executive director in consultation with governor'
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'energy_production', true, 'yea_supports',
      'Commits up to $81.0 million in state tax credits to back Utah Energy''s $1.64 billion Utah energy production facility.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_energy', false, 'yea_supports',
      'Incentivizes large-scale in-state energy resource development.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'enviro_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'enviro_energy', false, 'yea_supports',
      'Backs major Utah energy infrastructure expansion aligned with Cox''s Operation Gigawatt goal.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-06-01T00:00:00Z', u,
    'Approved by GOEO Economic Opportunity Board (2025): up to $80,981,805 (30% over 20 years) for Utah Energy, LLC (Project 1).')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- GOEO-2025-UTAH-ENERGY-2 (2025) · Utah Energy, LLC (Project 2)
DO $$
DECLARE m_id integer;
  u text := 'https://business.utah.gov/recruitment/companies/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2025-UTAH-ENERGY-2' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2025-UTAH-ENERGY-2',
      'GOEO Board Tax Credit Incentive: Utah Energy, LLC (Project 2) (2025)',
      'Utah Energy, LLC (Project 2) tax credit (GOEO Board)',
      'Awards Utah Energy, LLC (Project 2) up to $16,007,492 over 20 years (30% post-performance tax credit) for a $249.2 million energy project in Utah creating 793 projected jobs.',
      'approved', u, 'GOEO · Economic Opportunity Board',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63N/Chapter1A/63N-1a-S401.html',
        'boardPageUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members (GOEO board page; 63N-1a-401 says executive director in consultation with governor)',
        'maxCapIncentive', '$16,007,492',
        'capitalInvestment', '$249,166,250',
        'projectedJobs', '793',
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'GOEO Economic Opportunity Board',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'boardApproved', true,
          'note', 'Board page states all 9 appointed by Gov. Cox; Utah Code 63N-1a-401 specifies executive director in consultation with governor'
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'energy_production', true, 'yea_supports',
      'Commits up to $16.0 million in state tax credits to back Utah Energy''s second Utah energy project.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_energy', false, 'yea_supports',
      'Supports expanded in-state energy development and workforce growth.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'enviro_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'enviro_energy', false, 'yea_supports',
      'Backs additional Utah energy capacity development.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-06-01T00:00:00Z', u,
    'Approved by GOEO Economic Opportunity Board (2025): up to $16,007,492 (30% over 20 years) for Utah Energy, LLC (Project 2).')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- GOEO-2025-OXEON-ENERGY (2025) · OxEon Energy, LLC
DO $$
DECLARE m_id integer;
  u text := 'https://business.utah.gov/recruitment/companies/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2025-OXEON-ENERGY' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2025-OXEON-ENERGY',
      'GOEO Board Tax Credit Incentive: OxEon Energy, LLC (2025)',
      'OxEon Energy, LLC tax credit (GOEO Board)',
      'Awards OxEon Energy, LLC up to $1,488,225 over 6 years (25% post-performance tax credit) to expand solid-oxide fuel cell and clean hydrogen energy manufacturing in Davis County ($99.4 million capex, 103 jobs).',
      'approved', u, 'GOEO · Economic Opportunity Board',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63N/Chapter1A/63N-1a-S401.html',
        'boardPageUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members (GOEO board page; 63N-1a-401 says executive director in consultation with governor)',
        'maxCapIncentive', '$1,488,225',
        'capitalInvestment', '$99,397,000',
        'projectedJobs', '103',
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'GOEO Economic Opportunity Board',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'boardApproved', true,
          'note', 'Board page states all 9 appointed by Gov. Cox; Utah Code 63N-1a-401 specifies executive director in consultation with governor'
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'enviro_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'enviro_energy', true, 'yea_supports',
      'Incentivizes clean-energy solid-oxide fuel cell and hydrogen production manufacturing in Davis County.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'energy_production', false, 'yea_supports',
      'Expands Utah manufacturing of next-generation energy conversion equipment.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-06-01T00:00:00Z', u,
    'Approved by GOEO Economic Opportunity Board (2025): up to $1,488,225 (25% over 6 years) for OxEon Energy, LLC.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- GOEO-2025-STADLER-US (2025) · Stadler US Inc.
DO $$
DECLARE m_id integer;
  u text := 'https://business.utah.gov/recruitment/companies/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2025-STADLER-US' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2025-STADLER-US',
      'GOEO Board Tax Credit Incentive: Stadler US Inc. (2025)',
      'Stadler US Inc. tax credit (GOEO Board)',
      'Awards Stadler US Inc. up to $2,029,437 over 15 years (25% post-performance tax credit) for a $189.5 million passenger railcar manufacturing expansion in Salt Lake County creating 65 projected jobs.',
      'approved', u, 'GOEO · Economic Opportunity Board',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63N/Chapter1A/63N-1a-S401.html',
        'boardPageUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members (GOEO board page; 63N-1a-401 says executive director in consultation with governor)',
        'maxCapIncentive', '$2,029,437',
        'capitalInvestment', '$189,450,000',
        'projectedJobs', '65',
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'GOEO Economic Opportunity Board',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'boardApproved', true,
          'note', 'Board page states all 9 appointed by Gov. Cox; Utah Code 63N-1a-401 specifies executive director in consultation with governor'
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'transit') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'transit', true, 'yea_supports',
      'Backs a $189.5 million expansion of passenger rail and transit rolling-stock manufacturing in Salt Lake County.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'econ_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'econ_growth', false, 'yea_supports',
      'Incentivizes manufacturing capital investment and $8.1 million in projected new state revenue.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-06-01T00:00:00Z', u,
    'Approved by GOEO Economic Opportunity Board (2025): up to $2,029,437 (25% over 15 years) for Stadler US Inc..')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- GOEO-2024-TORUS (2024) · Torus, Inc.
DO $$
DECLARE m_id integer;
  u text := 'https://business.utah.gov/recruitment/companies/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2024-TORUS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2024-TORUS',
      'GOEO Board Tax Credit Incentive: Torus, Inc. (2024)',
      'Torus, Inc. tax credit (GOEO Board)',
      'Awards Torus, Inc. up to $1,943,145 over 10 years (30% post-performance tax credit) to expand energy-storage and grid-stability power system manufacturing in Utah ($10 million capex, 172 jobs).',
      'approved', u, 'GOEO · Economic Opportunity Board',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63N/Chapter1A/63N-1a-S401.html',
        'boardPageUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members (GOEO board page; 63N-1a-401 says executive director in consultation with governor)',
        'maxCapIncentive', '$1,943,145',
        'capitalInvestment', '$10,000,000',
        'projectedJobs', '172',
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'GOEO Economic Opportunity Board',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'boardApproved', true,
          'note', 'Board page states all 9 appointed by Gov. Cox; Utah Code 63N-1a-401 specifies executive director in consultation with governor'
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'grid_reliability') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'grid_reliability', true, 'yea_supports',
      'Incentivizes Utah manufacturing of flywheel energy storage and power-grid reliability systems.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'enviro_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'enviro_energy', false, 'yea_supports',
      'Supports clean energy storage hardware production in Utah.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-06-01T00:00:00Z', u,
    'Approved by GOEO Economic Opportunity Board (2024): up to $1,943,145 (30% over 10 years) for Torus, Inc..')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- GOEO-2024-WOLVERINE-FUELS (2024) · Wolverine Fuels
DO $$
DECLARE m_id integer;
  u text := 'https://business.utah.gov/recruitment/companies/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2024-WOLVERINE-FUELS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2024-WOLVERINE-FUELS',
      'GOEO Board Tax Credit Incentive: Wolverine Fuels (2024)',
      'Wolverine Fuels tax credit (GOEO Board)',
      'Awards Wolverine Fuels up to $8,908,261 over 5 years (50% post-performance tax credit) for a $286 million coal mining and fuel production expansion in Emery County creating 347 projected jobs.',
      'approved', u, 'GOEO · Economic Opportunity Board',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63N/Chapter1A/63N-1a-S401.html',
        'boardPageUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members (GOEO board page; 63N-1a-401 says executive director in consultation with governor)',
        'maxCapIncentive', '$8,908,261',
        'capitalInvestment', '$286,000,000',
        'projectedJobs', '347',
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'GOEO Economic Opportunity Board',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'boardApproved', true,
          'note', 'Board page states all 9 appointed by Gov. Cox; Utah Code 63N-1a-401 specifies executive director in consultation with governor'
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_energy', true, 'yea_supports',
      'Commits up to $8.9 million in rural tax credits to back Wolverine Fuels'' $286 million coal production expansion in Emery County.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'energy_production', false, 'yea_supports',
      'Supports domestic coal extraction and energy supply in rural Utah.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-06-01T00:00:00Z', u,
    'Approved by GOEO Economic Opportunity Board (2024): up to $8,908,261 (50% over 5 years) for Wolverine Fuels.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- GOEO-2024-RIO-TINTO (2024) · Rio Tinto Group
DO $$
DECLARE m_id integer;
  u text := 'https://business.utah.gov/recruitment/companies/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2024-RIO-TINTO' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2024-RIO-TINTO',
      'GOEO Board Tax Credit Incentive: Rio Tinto Group (2024)',
      'Rio Tinto Group tax credit (GOEO Board)',
      'Awards Rio Tinto Group up to $1,023,563 over 5 years (15% post-performance tax credit) for a $231.0 million critical-minerals mining and refining investment in Utah.',
      'approved', u, 'GOEO · Economic Opportunity Board',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63N/Chapter1A/63N-1a-S401.html',
        'boardPageUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members (GOEO board page; 63N-1a-401 says executive director in consultation with governor)',
        'maxCapIncentive', '$1,023,563',
        'capitalInvestment', '$231,002,684',
        'projectedJobs', '7',
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'GOEO Economic Opportunity Board',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'boardApproved', true,
          'note', 'Board page states all 9 appointed by Gov. Cox; Utah Code 63N-1a-401 specifies executive director in consultation with governor'
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_energy', true, 'yea_supports',
      'Backs Rio Tinto''s $231 million critical-minerals and copper refining expansion in Utah.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'econ_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'econ_growth', false, 'yea_supports',
      'Incentivizes $231 million in industrial capital investment.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-06-01T00:00:00Z', u,
    'Approved by GOEO Economic Opportunity Board (2024): up to $1,023,563 (15% over 5 years) for Rio Tinto Group.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- GOEO-2024-MILFORD-MINING (2024) · Milford Mining Company
DO $$
DECLARE m_id integer;
  u text := 'https://business.utah.gov/recruitment/companies/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2024-MILFORD-MINING' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2024-MILFORD-MINING',
      'GOEO Board Tax Credit Incentive: Milford Mining Company (2024)',
      'Milford Mining Company tax credit (GOEO Board)',
      'Awards Milford Mining Company up to $754,865 over 5 years (50% post-performance tax credit) for a $20 million copper and critical-mineral mining expansion in Beaver County creating 161 projected jobs.',
      'approved', u, 'GOEO · Economic Opportunity Board',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63N/Chapter1A/63N-1a-S401.html',
        'boardPageUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members (GOEO board page; 63N-1a-401 says executive director in consultation with governor)',
        'maxCapIncentive', '$754,865',
        'capitalInvestment', '$20,000,000',
        'projectedJobs', '161',
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'GOEO Economic Opportunity Board',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'boardApproved', true,
          'note', 'Board page states all 9 appointed by Gov. Cox; Utah Code 63N-1a-401 specifies executive director in consultation with governor'
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_energy', true, 'yea_supports',
      'Backs Milford Mining Company''s rural Beaver County copper and mineral extraction expansion.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'econ_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'econ_growth', false, 'yea_supports',
      'Supports 161 projected rural mining jobs in Beaver County.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-06-01T00:00:00Z', u,
    'Approved by GOEO Economic Opportunity Board (2024): up to $754,865 (50% over 5 years) for Milford Mining Company.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- GOEO-2024-ENERGISPOT (2024) · EnergiSpot
DO $$
DECLARE m_id integer;
  u text := 'https://business.utah.gov/recruitment/companies/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2024-ENERGISPOT' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2024-ENERGISPOT',
      'GOEO Board Tax Credit Incentive: EnergiSpot (2024)',
      'EnergiSpot tax credit (GOEO Board)',
      'Awards EnergiSpot up to $953,124 over 10 years (20% post-performance tax credit) to expand electric-vehicle charging and energy infrastructure operations in Utah ($7.3 million capex, 90 jobs).',
      'approved', u, 'GOEO · Economic Opportunity Board',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63N/Chapter1A/63N-1a-S401.html',
        'boardPageUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members (GOEO board page; 63N-1a-401 says executive director in consultation with governor)',
        'maxCapIncentive', '$953,124',
        'capitalInvestment', '$7,300,000',
        'projectedJobs', '90',
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'GOEO Economic Opportunity Board',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'boardApproved', true,
          'note', 'Board page states all 9 appointed by Gov. Cox; Utah Code 63N-1a-401 specifies executive director in consultation with governor'
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'enviro_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'enviro_energy', true, 'yea_supports',
      'Incentivizes EV charging and clean-energy infrastructure deployment in Utah.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'infrastructure') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'infrastructure', false, 'yea_supports',
      'Supports private electric-vehicle charging network buildout.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-06-01T00:00:00Z', u,
    'Approved by GOEO Economic Opportunity Board (2024): up to $953,124 (20% over 10 years) for EnergiSpot.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- GOEO-2024-MOUNTAIN-BILLY-GUN-LAB (2024) · Mountain Billy Gun Lab
DO $$
DECLARE m_id integer;
  u text := 'https://business.utah.gov/recruitment/companies/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2024-MOUNTAIN-BILLY-GUN-LAB' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2024-MOUNTAIN-BILLY-GUN-LAB',
      'GOEO Board Tax Credit Incentive: Mountain Billy Gun Lab (2024)',
      'Mountain Billy Gun Lab tax credit (GOEO Board)',
      'Awards Mountain Billy Gun Lab up to $285,051 over 5 years (50% post-performance tax credit) for a $3 million rural Utah firearms manufacturing facility creating 25 projected jobs.',
      'approved', u, 'GOEO · Economic Opportunity Board',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63N/Chapter1A/63N-1a-S401.html',
        'boardPageUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members (GOEO board page; 63N-1a-401 says executive director in consultation with governor)',
        'maxCapIncentive', '$285,051',
        'capitalInvestment', '$3,000,000',
        'projectedJobs', '25',
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'GOEO Economic Opportunity Board',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'boardApproved', true,
          'note', 'Board page states all 9 appointed by Gov. Cox; Utah Code 63N-1a-401 specifies executive director in consultation with governor'
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gun_rights') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gun_rights', true, 'yea_supports',
      'Awards state rural development tax credits to support firearms manufacturing in Utah.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'econ_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'econ_growth', false, 'yea_supports',
      'Incentivizes rural manufacturing jobs and capital investment.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2024-06-01T00:00:00Z', u,
    'Approved by GOEO Economic Opportunity Board (2024): up to $285,051 (50% over 5 years) for Mountain Billy Gun Lab.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- GOEO-2023-TINTIC-METALS (2023) · Tintic Consolidated Metals, LLC
DO $$
DECLARE m_id integer;
  u text := 'https://business.utah.gov/recruitment/companies/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2023-TINTIC-METALS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2023-TINTIC-METALS',
      'GOEO Board Tax Credit Incentive: Tintic Consolidated Metals, LLC (2023)',
      'Tintic Consolidated Metals, LLC tax credit (GOEO Board)',
      'Awards Tintic Consolidated Metals, LLC up to $9,612,072 over 5 years (50% post-performance tax credit) for a $192.7 million underground metals mining expansion in Juab County creating 187 projected jobs.',
      'approved', u, 'GOEO · Economic Opportunity Board',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63N/Chapter1A/63N-1a-S401.html',
        'boardPageUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members (GOEO board page; 63N-1a-401 says executive director in consultation with governor)',
        'maxCapIncentive', '$9,612,072',
        'capitalInvestment', '$192,725,676',
        'projectedJobs', '187',
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'GOEO Economic Opportunity Board',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'boardApproved', true,
          'note', 'Board page states all 9 appointed by Gov. Cox; Utah Code 63N-1a-401 specifies executive director in consultation with governor'
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_energy', true, 'yea_supports',
      'Backs a $192.7 million underground mineral extraction expansion in Juab County with up to $9.6 million in state tax credits.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'econ_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'econ_growth', false, 'yea_supports',
      'Supports 187 projected rural jobs and $192.7 million in capital investment.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2023-06-01T00:00:00Z', u,
    'Approved by GOEO Economic Opportunity Board (2023): up to $9,612,072 (50% over 5 years) for Tintic Consolidated Metals, LLC.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- GOEO-2023-TEXAS-INSTRUMENTS (2023) · Texas Instruments
DO $$
DECLARE m_id integer;
  u text := 'https://business.utah.gov/recruitment/companies/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2023-TEXAS-INSTRUMENTS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2023-TEXAS-INSTRUMENTS',
      'GOEO Board Tax Credit Incentive: Texas Instruments (2023)',
      'Texas Instruments tax credit (GOEO Board)',
      'Awards Texas Instruments up to $34,592,648 over 20 years (30% post-performance tax credit) backing an $11 billion semiconductor wafer fabrication plant expansion in Lehi creating 800 projected jobs.',
      'approved', u, 'GOEO · Economic Opportunity Board',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63N/Chapter1A/63N-1a-S401.html',
        'boardPageUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members (GOEO board page; 63N-1a-401 says executive director in consultation with governor)',
        'maxCapIncentive', '$34,592,648',
        'capitalInvestment', '$11,000,000,000',
        'projectedJobs', '800',
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'GOEO Economic Opportunity Board',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'boardApproved', true,
          'note', 'Board page states all 9 appointed by Gov. Cox; Utah Code 63N-1a-401 specifies executive director in consultation with governor'
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tech_innovation') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'tech_innovation', true, 'yea_supports',
      'Backs an $11 billion domestic semiconductor manufacturing fab expansion in Lehi with $34.6 million in state tax credits.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'econ_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'econ_growth', false, 'yea_supports',
      'Incentivizes the largest single capital investment ($11 billion) in Utah semiconductor manufacturing.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2023-06-01T00:00:00Z', u,
    'Approved by GOEO Economic Opportunity Board (2023): up to $34,592,648 (30% over 20 years) for Texas Instruments.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- GOEO-2022-HEAVY-SWEET-OIL (2022) · Heavy Sweet Oil, LLC
DO $$
DECLARE m_id integer;
  u text := 'https://business.utah.gov/recruitment/companies/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2022-HEAVY-SWEET-OIL' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2022-HEAVY-SWEET-OIL',
      'GOEO Board Tax Credit Incentive: Heavy Sweet Oil, LLC (2022)',
      'Heavy Sweet Oil, LLC tax credit (GOEO Board)',
      'Awards Heavy Sweet Oil, LLC up to $45,931,117 over 10 years (50% post-performance tax credit) for a $330 million oil-sands petroleum production project in Uintah County creating 213 projected jobs.',
      'approved', u, 'GOEO · Economic Opportunity Board',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63N/Chapter1A/63N-1a-S401.html',
        'boardPageUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members (GOEO board page; 63N-1a-401 says executive director in consultation with governor)',
        'maxCapIncentive', '$45,931,117',
        'capitalInvestment', '$330,000,000',
        'projectedJobs', '213',
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'GOEO Economic Opportunity Board',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'boardApproved', true,
          'note', 'Board page states all 9 appointed by Gov. Cox; Utah Code 63N-1a-401 specifies executive director in consultation with governor'
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_energy', true, 'yea_supports',
      'Commits up to $45.9 million in rural tax credits to back Heavy Sweet Oil''s $330 million oil production project in Uintah County.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'energy_production', false, 'yea_supports',
      'Supports expanded domestic petroleum extraction in eastern Utah.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2022-06-01T00:00:00Z', u,
    'Approved by GOEO Economic Opportunity Board (2022): up to $45,931,117 (50% over 10 years) for Heavy Sweet Oil, LLC.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- GOEO-2022-GREENFIELD-ENERGY (2022) · Greenfield Energy, LLC
DO $$
DECLARE m_id integer;
  u text := 'https://business.utah.gov/recruitment/companies/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2022-GREENFIELD-ENERGY' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2022-GREENFIELD-ENERGY',
      'GOEO Board Tax Credit Incentive: Greenfield Energy, LLC (2022)',
      'Greenfield Energy, LLC tax credit (GOEO Board)',
      'Awards Greenfield Energy, LLC up to $76,332,801 over 10 years (50% post-performance tax credit) for a $150 million oil-sands energy production project in Uintah County creating 214 projected jobs.',
      'approved', u, 'GOEO · Economic Opportunity Board',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63N/Chapter1A/63N-1a-S401.html',
        'boardPageUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members (GOEO board page; 63N-1a-401 says executive director in consultation with governor)',
        'maxCapIncentive', '$76,332,801',
        'capitalInvestment', '$150,000,000',
        'projectedJobs', '214',
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'GOEO Economic Opportunity Board',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'boardApproved', true,
          'note', 'Board page states all 9 appointed by Gov. Cox; Utah Code 63N-1a-401 specifies executive director in consultation with governor'
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_energy', true, 'yea_supports',
      'Commits up to $76.3 million in rural tax credits to back Greenfield Energy''s oil-sands production project in Uintah County.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'energy_production', false, 'yea_supports',
      'Supports expanded domestic petroleum production in Utah.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2022-06-01T00:00:00Z', u,
    'Approved by GOEO Economic Opportunity Board (2022): up to $76,332,801 (50% over 10 years) for Greenfield Energy, LLC.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- GOEO-2022-ELECTRIC-POWER-SYSTEMS (2022) · Electric Power Systems, Inc
DO $$
DECLARE m_id integer;
  u text := 'https://business.utah.gov/recruitment/companies/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2022-ELECTRIC-POWER-SYSTEMS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2022-ELECTRIC-POWER-SYSTEMS',
      'GOEO Board Tax Credit Incentive: Electric Power Systems, Inc (2022)',
      'Electric Power Systems, Inc tax credit (GOEO Board)',
      'Awards Electric Power Systems, Inc up to $69,878,255 over 9 years (25% post-performance tax credit) to expand high-density battery energy storage manufacturing in Cache County ($40 million capex, 3,130 projected jobs).',
      'approved', u, 'GOEO · Economic Opportunity Board',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63N/Chapter1A/63N-1a-S401.html',
        'boardPageUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members (GOEO board page; 63N-1a-401 says executive director in consultation with governor)',
        'maxCapIncentive', '$69,878,255',
        'capitalInvestment', '$40,000,000',
        'projectedJobs', '3,130',
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'GOEO Economic Opportunity Board',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'boardApproved', true,
          'note', 'Board page states all 9 appointed by Gov. Cox; Utah Code 63N-1a-401 specifies executive director in consultation with governor'
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'enviro_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'enviro_energy', true, 'yea_supports',
      'Backs large-scale Utah manufacturing of advanced battery energy storage systems.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'grid_reliability') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'grid_reliability', false, 'yea_supports',
      'Incentivizes domestic battery-storage production supporting aerospace and grid power applications.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2022-06-01T00:00:00Z', u,
    'Approved by GOEO Economic Opportunity Board (2022): up to $69,878,255 (25% over 9 years) for Electric Power Systems, Inc.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- GOEO-2022-TZERO (2022) · tZERO Group, Inc
DO $$
DECLARE m_id integer;
  u text := 'https://business.utah.gov/recruitment/companies/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2022-TZERO' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2022-TZERO',
      'GOEO Board Tax Credit Incentive: tZERO Group, Inc (2022)',
      'tZERO Group, Inc tax credit (GOEO Board)',
      'Awards tZERO Group, Inc up to $1,407,592 over 8 years (15% post-performance tax credit) to expand blockchain and digital-asset securities operations in Utah (80 projected jobs).',
      'approved', u, 'GOEO · Economic Opportunity Board',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63N/Chapter1A/63N-1a-S401.html',
        'boardPageUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members (GOEO board page; 63N-1a-401 says executive director in consultation with governor)',
        'maxCapIncentive', '$1,407,592',
        'capitalInvestment', '$2,255,000',
        'projectedJobs', '80',
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'GOEO Economic Opportunity Board',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'boardApproved', true,
          'note', 'Board page states all 9 appointed by Gov. Cox; Utah Code 63N-1a-401 specifies executive director in consultation with governor'
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'crypto_cbdc') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'crypto_cbdc', true, 'yea_supports',
      'Awards state tax credits to expand blockchain and digital-asset securities infrastructure in Utah.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tech_innovation') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'tech_innovation', false, 'yea_supports',
      'Supports fintech and blockchain technology growth in Utah.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2022-06-01T00:00:00Z', u,
    'Approved by GOEO Economic Opportunity Board (2022): up to $1,407,592 (15% over 8 years) for tZERO Group, Inc.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- GOEO-2021-LUMIO (2021) · Lumio Inc.
DO $$
DECLARE m_id integer;
  u text := 'https://business.utah.gov/recruitment/companies/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2021-LUMIO' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2021-LUMIO',
      'GOEO Board Tax Credit Incentive: Lumio Inc. (2021)',
      'Lumio Inc. tax credit (GOEO Board)',
      'Awards Lumio Inc. up to $40,308,233 over 20 years (25% post-performance tax credit) for a $120 million residential solar company expansion in Utah creating 3,697 projected jobs.',
      'approved', u, 'GOEO · Economic Opportunity Board',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63N/Chapter1A/63N-1a-S401.html',
        'boardPageUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members (GOEO board page; 63N-1a-401 says executive director in consultation with governor)',
        'maxCapIncentive', '$40,308,233',
        'capitalInvestment', '$120,000,000',
        'projectedJobs', '3,697',
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'GOEO Economic Opportunity Board',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'boardApproved', true,
          'note', 'Board page states all 9 appointed by Gov. Cox; Utah Code 63N-1a-401 specifies executive director in consultation with governor'
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'enviro_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'enviro_energy', true, 'yea_supports',
      'Backs a major residential solar energy headquarters and operations expansion in Utah.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'econ_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'econ_growth', false, 'yea_supports',
      'Incentivizes $120 million in capital investment and 3,697 projected Utah jobs.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2021-09-01T00:00:00Z', u,
    'Approved by GOEO Economic Opportunity Board (2021): up to $40,308,233 (25% over 20 years) for Lumio Inc..')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- GOEO-2021-TAXBIT (2021) · TaxBit, Inc.
DO $$
DECLARE m_id integer;
  u text := 'https://business.utah.gov/recruitment/companies/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2021-TAXBIT' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2021-TAXBIT',
      'GOEO Board Tax Credit Incentive: TaxBit, Inc. (2021)',
      'TaxBit, Inc. tax credit (GOEO Board)',
      'Awards TaxBit, Inc. up to $4,424,503 over 10 years (15% post-performance tax credit) to expand cryptocurrency tax and digital-asset compliance software operations in Utah ($70 million capex, 1,700 jobs).',
      'approved', u, 'GOEO · Economic Opportunity Board',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63N/Chapter1A/63N-1a-S401.html',
        'boardPageUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members (GOEO board page; 63N-1a-401 says executive director in consultation with governor)',
        'maxCapIncentive', '$4,424,503',
        'capitalInvestment', '$70,000,000',
        'projectedJobs', '1,700',
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'GOEO Economic Opportunity Board',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'boardApproved', true,
          'note', 'Board page states all 9 appointed by Gov. Cox; Utah Code 63N-1a-401 specifies executive director in consultation with governor'
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'crypto_cbdc') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'crypto_cbdc', true, 'yea_supports',
      'Awards state tax credits backing a major cryptocurrency and digital-asset compliance company expansion in Utah.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tech_innovation') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'tech_innovation', false, 'yea_supports',
      'Supports high-growth fintech and crypto software jobs in Utah.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2021-09-01T00:00:00Z', u,
    'Approved by GOEO Economic Opportunity Board (2021): up to $4,424,503 (15% over 10 years) for TaxBit, Inc..')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- GOEO-2021-ARMSCOR (2021) · Armscor Precision International
DO $$
DECLARE m_id integer;
  u text := 'https://business.utah.gov/recruitment/companies/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2021-ARMSCOR' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2021-ARMSCOR',
      'GOEO Board Tax Credit Incentive: Armscor Precision International (2021)',
      'Armscor Precision International tax credit (GOEO Board)',
      'Awards Armscor Precision International up to $344,408 over 6 years (20% post-performance tax credit) for a $40 million firearms and ammunition manufacturing expansion in Utah creating 88 projected jobs.',
      'approved', u, 'GOEO · Economic Opportunity Board',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63N/Chapter1A/63N-1a-S401.html',
        'boardPageUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members (GOEO board page; 63N-1a-401 says executive director in consultation with governor)',
        'maxCapIncentive', '$344,408',
        'capitalInvestment', '$40,000,000',
        'projectedJobs', '88',
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'GOEO Economic Opportunity Board',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'boardApproved', true,
          'note', 'Board page states all 9 appointed by Gov. Cox; Utah Code 63N-1a-401 specifies executive director in consultation with governor'
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gun_rights') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gun_rights', true, 'yea_supports',
      'Awards state tax credits to expand firearms and ammunition manufacturing in Utah.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'econ_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'econ_growth', false, 'yea_supports',
      'Incentivizes $40 million in manufacturing capital investment and 88 projected jobs.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2021-09-01T00:00:00Z', u,
    'Approved by GOEO Economic Opportunity Board (2021): up to $344,408 (20% over 6 years) for Armscor Precision International.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- GOEO-2021-BARNES-BULLETS (2021) · Barnes Bullets
DO $$
DECLARE m_id integer;
  u text := 'https://business.utah.gov/recruitment/companies/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2021-BARNES-BULLETS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2021-BARNES-BULLETS',
      'GOEO Board Tax Credit Incentive: Barnes Bullets (2021)',
      'Barnes Bullets tax credit (GOEO Board)',
      'Awards Barnes Bullets up to $556,171 over 5 years (50% post-performance tax credit) for a $30.5 million ammunition manufacturing expansion in rural Mona, Utah creating 116 projected jobs.',
      'approved', u, 'GOEO · Economic Opportunity Board',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63N/Chapter1A/63N-1a-S401.html',
        'boardPageUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members (GOEO board page; 63N-1a-401 says executive director in consultation with governor)',
        'maxCapIncentive', '$556,171',
        'capitalInvestment', '$30,500,000',
        'projectedJobs', '116',
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'GOEO Economic Opportunity Board',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'boardApproved', true,
          'note', 'Board page states all 9 appointed by Gov. Cox; Utah Code 63N-1a-401 specifies executive director in consultation with governor'
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gun_rights') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gun_rights', true, 'yea_supports',
      'Awards rural state tax credits supporting ammunition manufacturing expansion in Juab County.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'econ_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'econ_growth', false, 'yea_supports',
      'Incentivizes $30.5 million in rural manufacturing investment and 116 projected jobs.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2021-09-01T00:00:00Z', u,
    'Approved by GOEO Economic Opportunity Board (2021): up to $556,171 (50% over 5 years) for Barnes Bullets.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

