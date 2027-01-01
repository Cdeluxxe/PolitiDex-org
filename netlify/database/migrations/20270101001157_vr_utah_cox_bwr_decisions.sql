-- pack-generation: derived
-- ─────────────────────────────────────────────────────────────────────────────
-- vr_measures / vr_measure_issues / vr_positions — Utah Gov. Spencer Cox
-- Board-Approved Lens: Board of Water Resources Decisions (9 of 9 Cox Appointees)
-- ─────────────────────────────────────────────────────────────────────────────
-- Primary sources: Official Board of Water Resources meeting minutes PDFs on
-- utah.gov/pmn/ (Oct. 9, 2025; Dec. 9, 2025; March 18, 2026; Aug. 20, 2026).
-- Under Utah Code 73-10-2, Gov. Cox appoints all 9 voting members (including
-- the Great Salt Lake seat). Every item below passed unanimously ("All voted
-- in favor").
-- Basin rule: statewide `water` applies anywhere in Utah; `great_salt_lake` is
-- mapped ONLY for projects inside the Great Salt Lake Basin (Bear, Weber, and
-- Jordan/Utah Lake drainages).
-- Note: 15 earlier 2023–2025 PMN minutes PDFs are image-only scans requiring OCR
-- before extraction and are not guessed or invented here.
-- Idempotent via NOT EXISTS / ON CONFLICT.
-- ─────────────────────────────────────────────────────────────────────────────

-- BWR-2025-10-RE498 (2025-10-09) · Veyo Irrigation Company (Washington County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1364143.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-10-RE498' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-10-RE498',
      'Board of Water Resources Approval: Veyo Irrigation Company (Washington County)',
      'Veyo Irrigation Company water funding (Board of Water Resources)',
      'Approves $990,000 (46% cost share, 0% 25-year loan) for Veyo Irrigation Company (Washington County) for irrigation system and Baker Reservoir operation improvements. Unanimously approved by Utah''s 9-member Board of Water Resources (all 9 voting members appointed by Gov. Cox under Utah Code 73-10-2).',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Washington County',
        'greatSaltLakeBasin', false,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Commits $990,000 (46% cost share, 0% 25-year loan) for Veyo Irrigation Company (Washington County) to fund irrigation system and Baker Reservoir operation improvements.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water_storage') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water_storage', false, 'yea_supports',
      'Authorizes $990,000 for Veyo Irrigation Company system upgrades tied to Baker Reservoir storage and operation.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-10-09T00:00:00Z', u,
    'Unanimously approved by the 9-member Board of Water Resources (9/9 Cox appointees) on 2025-10-09.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-10-RE500 (2025-10-09) · Smithfield Irrigation Company (Cache County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1364143.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-10-RE500' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-10-RE500',
      'Board of Water Resources Approval: Smithfield Irrigation Company (Cache County)',
      'Smithfield Irrigation Company water funding (Board of Water Resources)',
      'Approves $952,000 (30.7% cost share, 0% 25-year loan) for Smithfield Irrigation Company (Cache County) for irrigation efficiency and water delivery upgrades in the Bear River / Great Salt Lake Basin. Unanimously approved by Utah''s 9-member Board of Water Resources (all 9 voting members appointed by Gov. Cox under Utah Code 73-10-2).',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Cache County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Commits $952,000 (30.7% cost share, 0% 25-year loan) for Smithfield Irrigation Company (Cache County) to fund irrigation efficiency and water delivery upgrades in the Bear River / Great Salt Lake Basin.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, or delivery efficiency in Cache County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-10-09T00:00:00Z', u,
    'Unanimously approved by the 9-member Board of Water Resources (9/9 Cox appointees) on 2025-10-09.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-10-RE501 (2025-10-09) · Cache Highline Water Association (Cache County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1364143.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-10-RE501' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-10-RE501',
      'Board of Water Resources Approval: Cache Highline Water Association (Cache County)',
      'Cache Highline Water Association water funding (Board of Water Resources)',
      'Approves $255,000 (32.1% cost share, 0% 25-year loan) for Cache Highline Water Association (Cache County) for water delivery improvements in the Great Salt Lake Basin conditioned on Division of Water Rights water-use reporting. Unanimously approved by Utah''s 9-member Board of Water Resources (all 9 voting members appointed by Gov. Cox under Utah Code 73-10-2).',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Cache County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Commits $255,000 (32.1% cost share, 0% 25-year loan) for Cache Highline Water Association (Cache County) to fund water delivery improvements in the Great Salt Lake Basin conditioned on Division of Water Rights water-use reporting.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, or delivery efficiency in Cache County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-10-09T00:00:00Z', u,
    'Unanimously approved by the 9-member Board of Water Resources (9/9 Cox appointees) on 2025-10-09.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-12-RM129 (2025-12-09) · Weber-Box Elder Conservation District (Weber / Box Elder Counties)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1384327.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-12-RM129' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-12-RM129',
      'Board of Water Resources Approval: Weber-Box Elder Conservation District (Weber / Box Elder Counties)',
      'Weber-Box Elder Conservation District water funding (Board of Water Resources)',
      'Approves up to $11,478,600 secondary meter grant + $7,737,000 1% loan for Weber-Box Elder Conservation District (Weber / Box Elder Counties) for secondary water metering across the Weber-Box Elder service area in the Great Salt Lake Basin. Unanimously approved by Utah''s 9-member Board of Water Resources (all 9 voting members appointed by Gov. Cox under Utah Code 73-10-2).',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Weber / Box Elder Counties',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Commits up to $11,478,600 secondary meter grant + $7,737,000 1% loan for Weber-Box Elder Conservation District (Weber / Box Elder Counties) to fund secondary water metering across the Weber-Box Elder service area in the Great Salt Lake Basin.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, or delivery efficiency in Weber / Box Elder Counties, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-12-09T00:00:00Z', u,
    'Unanimously approved by the 9-member Board of Water Resources (9/9 Cox appointees) on 2025-12-09.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-12-RM130 (2025-12-09) · South Ogden Conservation District (Weber County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1384327.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-12-RM130' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-12-RM130',
      'Board of Water Resources Approval: South Ogden Conservation District (Weber County)',
      'South Ogden Conservation District water funding (Board of Water Resources)',
      'Approves up to $2,188,800 secondary meter grant + $1,584,000 1% loan for South Ogden Conservation District (Weber County) for secondary water metering in South Ogden within the Great Salt Lake Basin. Unanimously approved by Utah''s 9-member Board of Water Resources (all 9 voting members appointed by Gov. Cox under Utah Code 73-10-2).',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Weber County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Commits up to $2,188,800 secondary meter grant + $1,584,000 1% loan for South Ogden Conservation District (Weber County) to fund secondary water metering in South Ogden within the Great Salt Lake Basin.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, or delivery efficiency in Weber County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-12-09T00:00:00Z', u,
    'Unanimously approved by the 9-member Board of Water Resources (9/9 Cox appointees) on 2025-12-09.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-12-RE445 (2025-12-09) · Board Water Project RE445 (Utah (statewide))
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1384327.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-12-RE445' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-12-RE445',
      'Board of Water Resources Approval: Board Water Project RE445 (Utah (statewide))',
      'Board Water Project RE445 water funding (Board of Water Resources)',
      'Approves water project loan commitment (~$41,700/yr repayment) for Board Water Project RE445 (Utah (statewide)) for water infrastructure and efficiency project commitment. Unanimously approved by Utah''s 9-member Board of Water Resources (all 9 voting members appointed by Gov. Cox under Utah Code 73-10-2).',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Utah (statewide)',
        'greatSaltLakeBasin', false,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Commits water project loan commitment (~$41,700/yr repayment) for Board Water Project RE445 (Utah (statewide)) to fund water infrastructure and efficiency project commitment.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-12-09T00:00:00Z', u,
    'Unanimously approved by the 9-member Board of Water Resources (9/9 Cox appointees) on 2025-12-09.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2025-12-RE471 (2025-12-09) · Board Water Project RE471 (Utah (statewide))
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1384327.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2025-12-RE471' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2025-12-RE471',
      'Board of Water Resources Approval: Board Water Project RE471 (Utah (statewide))',
      'Board Water Project RE471 water funding (Board of Water Resources)',
      'Approves $102,000 additional commitment for Board Water Project RE471 (Utah (statewide)) for amended water project purchase agreement for water delivery improvements. Unanimously approved by Utah''s 9-member Board of Water Resources (all 9 voting members appointed by Gov. Cox under Utah Code 73-10-2).',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Utah (statewide)',
        'greatSaltLakeBasin', false,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Commits $102,000 additional commitment for Board Water Project RE471 (Utah (statewide)) to fund amended water project purchase agreement for water delivery improvements.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2025-12-09T00:00:00Z', u,
    'Unanimously approved by the 9-member Board of Water Resources (9/9 Cox appointees) on 2025-12-09.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2026-03-RE469 (2026-03-18) · Grantsville Irrigation Company (Tooele County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1435495.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2026-03-RE469' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2026-03-RE469',
      'Board of Water Resources Approval: Grantsville Irrigation Company (Tooele County)',
      'Grantsville Irrigation Company water funding (Board of Water Resources)',
      'Approves $1,496,000 (85% cost share, 1% 30-year loan) for Grantsville Irrigation Company (Tooele County) for irrigation infrastructure and water efficiency upgrades in Tooele County (Great Salt Lake Basin). Unanimously approved by Utah''s 9-member Board of Water Resources (all 9 voting members appointed by Gov. Cox under Utah Code 73-10-2).',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Tooele County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Commits $1,496,000 (85% cost share, 1% 30-year loan) for Grantsville Irrigation Company (Tooele County) to fund irrigation infrastructure and water efficiency upgrades in Tooele County (Great Salt Lake Basin).', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, or delivery efficiency in Tooele County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2026-03-18T00:00:00Z', u,
    'Unanimously approved by the 9-member Board of Water Resources (9/9 Cox appointees) on 2026-03-18.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2026-03-RE490 (2026-03-18) · Clinton City (Davis County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1435495.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2026-03-RE490' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2026-03-RE490',
      'Board of Water Resources Approval: Clinton City (Davis County)',
      'Clinton City water funding (Board of Water Resources)',
      'Approves $3,900,000 (85% cost share, 3.09% 15-year bond) for Clinton City (Davis County) for municipal water system improvements in Davis County (Great Salt Lake Basin). Unanimously approved by Utah''s 9-member Board of Water Resources (all 9 voting members appointed by Gov. Cox under Utah Code 73-10-2).',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Davis County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Commits $3,900,000 (85% cost share, 3.09% 15-year bond) for Clinton City (Davis County) to fund municipal water system improvements in Davis County (Great Salt Lake Basin).', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, or delivery efficiency in Davis County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2026-03-18T00:00:00Z', u,
    'Unanimously approved by the 9-member Board of Water Resources (9/9 Cox appointees) on 2026-03-18.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2026-03-RE503 (2026-03-18) · Elberta Water Company (Utah County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1435495.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2026-03-RE503' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2026-03-RE503',
      'Board of Water Resources Approval: Elberta Water Company (Utah County)',
      'Elberta Water Company water funding (Board of Water Resources)',
      'Approves $98,000 (85% cost share, 0% 15-year loan) for Elberta Water Company (Utah County) for water system improvements in Utah County (Great Salt Lake Basin). Unanimously approved by Utah''s 9-member Board of Water Resources (all 9 voting members appointed by Gov. Cox under Utah Code 73-10-2).',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Utah County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Commits $98,000 (85% cost share, 0% 15-year loan) for Elberta Water Company (Utah County) to fund water system improvements in Utah County (Great Salt Lake Basin).', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, or delivery efficiency in Utah County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2026-03-18T00:00:00Z', u,
    'Unanimously approved by the 9-member Board of Water Resources (9/9 Cox appointees) on 2026-03-18.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2026-03-RM067 (2026-03-18) · Wolf Creek Irrigation Company (Weber County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1435495.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2026-03-RM067' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2026-03-RM067',
      'Board of Water Resources Approval: Wolf Creek Irrigation Company (Weber County)',
      'Wolf Creek Irrigation Company water funding (Board of Water Resources)',
      'Approves $42,330 additional commitment (up to $174,930 total, 1% 15-year loan) for Wolf Creek Irrigation Company (Weber County) for irrigation project amendment in Weber County (Great Salt Lake Basin). Unanimously approved by Utah''s 9-member Board of Water Resources (all 9 voting members appointed by Gov. Cox under Utah Code 73-10-2).',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Weber County',
        'greatSaltLakeBasin', true,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Commits $42,330 additional commitment (up to $174,930 total, 1% 15-year loan) for Wolf Creek Irrigation Company (Weber County) to fund irrigation project amendment in Weber County (Great Salt Lake Basin).', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', false, 'yea_supports',
      'Funds water conservation, secondary metering, or delivery efficiency in Weber County, inside the Great Salt Lake drainage basin.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2026-03-18T00:00:00Z', u,
    'Unanimously approved by the 9-member Board of Water Resources (9/9 Cox appointees) on 2026-03-18.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2026-08-RE506 (2026-08-20) · Moab City (Grand County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1500309.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2026-08-RE506' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2026-08-RE506',
      'Board of Water Resources Approval: Moab City (Grand County)',
      'Moab City water funding (Board of Water Resources)',
      'Approves $3,000,000 (52.1% cost share, 3.72% 15-year bond) for Moab City (Grand County) for municipal water infrastructure upgrades in Moab (Colorado River Basin). Unanimously approved by Utah''s 9-member Board of Water Resources (all 9 voting members appointed by Gov. Cox under Utah Code 73-10-2).',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Grand County',
        'greatSaltLakeBasin', false,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Commits $3,000,000 (52.1% cost share, 3.72% 15-year bond) for Moab City (Grand County) to fund municipal water infrastructure upgrades in Moab (Colorado River Basin).', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2026-08-20T00:00:00Z', u,
    'Unanimously approved by the 9-member Board of Water Resources (9/9 Cox appointees) on 2026-08-20.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2026-08-RE510 (2026-08-20) · Moon Lake Water Users Association (Coyote Canal) (Duchesne County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1500309.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2026-08-RE510' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2026-08-RE510',
      'Board of Water Resources Approval: Moon Lake Water Users Association (Coyote Canal) (Duchesne County)',
      'Moon Lake Water Users Association (Coyote Canal) water funding (Board of Water Resources)',
      'Approves $829,000 (32.3% cost share, 0% 25-year loan) for Moon Lake Water Users Association (Coyote Canal) (Duchesne County) for Coyote Canal conveyance and water-loss reduction upgrades in Duchesne County. Unanimously approved by Utah''s 9-member Board of Water Resources (all 9 voting members appointed by Gov. Cox under Utah Code 73-10-2).',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Duchesne County',
        'greatSaltLakeBasin', false,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Commits $829,000 (32.3% cost share, 0% 25-year loan) for Moon Lake Water Users Association (Coyote Canal) (Duchesne County) to fund Coyote Canal conveyance and water-loss reduction upgrades in Duchesne County.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2026-08-20T00:00:00Z', u,
    'Unanimously approved by the 9-member Board of Water Resources (9/9 Cox appointees) on 2026-08-20.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2026-08-RE511 (2026-08-20) · Moon Lake Water Users Association (Yellowstone Canal) (Duchesne County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1500309.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2026-08-RE511' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2026-08-RE511',
      'Board of Water Resources Approval: Moon Lake Water Users Association (Yellowstone Canal) (Duchesne County)',
      'Moon Lake Water Users Association (Yellowstone Canal) water funding (Board of Water Resources)',
      'Approves $702,000 (31.4% cost share, 0% 25-year loan) for Moon Lake Water Users Association (Yellowstone Canal) (Duchesne County) for Yellowstone Canal conveyance and water-loss reduction upgrades in Duchesne County. Unanimously approved by Utah''s 9-member Board of Water Resources (all 9 voting members appointed by Gov. Cox under Utah Code 73-10-2).',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Duchesne County',
        'greatSaltLakeBasin', false,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Commits $702,000 (31.4% cost share, 0% 25-year loan) for Moon Lake Water Users Association (Yellowstone Canal) (Duchesne County) to fund Yellowstone Canal conveyance and water-loss reduction upgrades in Duchesne County.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2026-08-20T00:00:00Z', u,
    'Unanimously approved by the 9-member Board of Water Resources (9/9 Cox appointees) on 2026-08-20.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2026-08-RE512 (2026-08-20) · Uintah Basin Irrigation Company (Duchesne County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1500309.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2026-08-RE512' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2026-08-RE512',
      'Board of Water Resources Approval: Uintah Basin Irrigation Company (Duchesne County)',
      'Uintah Basin Irrigation Company water funding (Board of Water Resources)',
      'Approves $233,000 (10.2% cost share, 0% 25-year loan) for Uintah Basin Irrigation Company (Duchesne County) for irrigation canal efficiency upgrades in Duchesne County to prevent water loss. Unanimously approved by Utah''s 9-member Board of Water Resources (all 9 voting members appointed by Gov. Cox under Utah Code 73-10-2).',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Duchesne County',
        'greatSaltLakeBasin', false,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Commits $233,000 (10.2% cost share, 0% 25-year loan) for Uintah Basin Irrigation Company (Duchesne County) to fund irrigation canal efficiency upgrades in Duchesne County to prevent water loss.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2026-08-20T00:00:00Z', u,
    'Unanimously approved by the 9-member Board of Water Resources (9/9 Cox appointees) on 2026-08-20.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2026-08-RE513 (2026-08-20) · South Boneta Irrigation Company (Duchesne County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1500309.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2026-08-RE513' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2026-08-RE513',
      'Board of Water Resources Approval: South Boneta Irrigation Company (Duchesne County)',
      'South Boneta Irrigation Company water funding (Board of Water Resources)',
      'Approves $323,000 (27.6% cost share, 0% 20-year loan) for South Boneta Irrigation Company (Duchesne County) for irrigation system efficiency and maintenance upgrades in Duchesne County. Unanimously approved by Utah''s 9-member Board of Water Resources (all 9 voting members appointed by Gov. Cox under Utah Code 73-10-2).',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Duchesne County',
        'greatSaltLakeBasin', false,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Commits $323,000 (27.6% cost share, 0% 20-year loan) for South Boneta Irrigation Company (Duchesne County) to fund irrigation system efficiency and maintenance upgrades in Duchesne County.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2026-08-20T00:00:00Z', u,
    'Unanimously approved by the 9-member Board of Water Resources (9/9 Cox appointees) on 2026-08-20.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2026-08-RE488 (2026-08-20) · North Creek Irrigation Company of Mt. Pleasant, Inc. (Sanpete County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1500309.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2026-08-RE488' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2026-08-RE488',
      'Board of Water Resources Approval: North Creek Irrigation Company of Mt. Pleasant, Inc. (Sanpete County)',
      'North Creek Irrigation Company of Mt. Pleasant, Inc. water funding (Board of Water Resources)',
      'Approves $500,000 (8.3% cost share, 0% 25-year loan) for North Creek Irrigation Company of Mt. Pleasant, Inc. (Sanpete County) for irrigation system upgrades in Sanpete County (Sevier River Basin). Unanimously approved by Utah''s 9-member Board of Water Resources (all 9 voting members appointed by Gov. Cox under Utah Code 73-10-2).',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Sanpete County',
        'greatSaltLakeBasin', false,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Commits $500,000 (8.3% cost share, 0% 25-year loan) for North Creek Irrigation Company of Mt. Pleasant, Inc. (Sanpete County) to fund irrigation system upgrades in Sanpete County (Sevier River Basin).', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2026-08-20T00:00:00Z', u,
    'Unanimously approved by the 9-member Board of Water Resources (9/9 Cox appointees) on 2026-08-20.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- BWR-2026-08-RE508 (2026-08-20) · Centerfield City (Small System Secondary Meter Grant) (Sanpete County)
DO $$
DECLARE m_id integer;
  u text := 'https://www.utah.gov/pmn/files/1500309.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'BWR-2026-08-RE508' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'BWR-2026-08-RE508',
      'Board of Water Resources Approval: Centerfield City (Small System Secondary Meter Grant) (Sanpete County)',
      'Centerfield City (Small System Secondary Meter Grant) water funding (Board of Water Resources)',
      'Approves $240,000 (50% grant) for Centerfield City (Small System Secondary Meter Grant) (Sanpete County) for Small System Secondary Meter Grant for water metering and conservation in Sanpete County. Unanimously approved by Utah''s 9-member Board of Water Resources (all 9 voting members appointed by Gov. Cox under Utah Code 73-10-2).',
      'approved', u, 'Utah Public Notice Website · Board of Water Resources',
      jsonb_build_object(
        'board', 'Utah Board of Water Resources',
        'boardStatute', 'Utah Code 73-10-2',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title73/Chapter10/C73-10_1800010118000101.pdf',
        'governorAppointedMajority', '9 of 9 voting members',
        'county', 'Sanpete County',
        'greatSaltLakeBasin', false,
        'boardRule', jsonb_build_object(
          'governor', 'Gov. Cox',
          'boardName', 'Utah Board of Water Resources',
          'sittingVoting', 9,
          'governorAppointed', 9,
          'vote', 'all voted in favor',
          'boardApproved', true
        )
      ))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Commits $240,000 (50% grant) for Centerfield City (Small System Secondary Meter Grant) (Sanpete County) to fund Small System Secondary Meter Grant for water metering and conservation in Sanpete County.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2026-08-20T00:00:00Z', u,
    'Unanimously approved by the 9-member Board of Water Resources (9/9 Cox appointees) on 2026-08-20.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

