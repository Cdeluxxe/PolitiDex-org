-- Cox Colorado River, Utah Water Ways, water infrastructure, brine, and drinking-water bills.
-- 2022 S.B. 160 changes Colorado River Authority membership and is left unmapped as administrative.
-- 2026 H.B. 19, 2025 S.B. 36, and 2021 H.B. 208 are drinking-water security, settlement, or liability procedure and are left unmapped.
-- Brine bills exclude Great Salt Lake surface operations, so they are not mapped on great_salt_lake.
-- pack-generation: derived — the fingerprint moves with these rows;
--   confirm with scripts/test-vr-pack-key-version.mjs after the wave lands.

-- 2021GS H.B. 297 · Colorado River Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 297' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2021GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 297', 'Colorado River Amendments',
      'Colorado River Amendments',
      'Enacts the Colorado River Authority of Utah Act and sets the authority mission to protect, conserve, use, and develop Utah waters of the Colorado River system.',
      'enacted', 'https://le.utah.gov/~2021/bills/static/HB0297.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2021GS', 'utahBill', 'HB0297',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2021/bills/static/HB0297.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 60, true, 'yea_supports',
      'Section 12. The mission of the authority is to protect, conserve, use, and develop Utah waters of the Colorado River system, and the authority may plan so Utah can live within its apportionment.',
      'https://le.utah.gov/~2021/bills/static/HB0297.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2021-03-16T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2021/bills/static/HB0297.html', 'Governor Signed · 2021-03-16 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2026GS H.B. 473 · Colorado River Authority Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 473' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 473', 'Colorado River Authority Amendments',
      'Colorado River Authority Amendments',
      'Moves the Colorado River Authority of Utah to the Department of Natural Resources and expands its powers and duties, while keeping its mission to protect and conserve Utah Colorado River water.',
      'enacted', 'https://le.utah.gov/~2026/bills/static/HB0473.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2026GS', 'utahBill', 'HB0473',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2026/bills/static/HB0473.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 50, true, 'yea_supports',
      'Section 1. Keeps the authority mission to protect and conserve Utah right to use waters from the Colorado River system and expands the powers and duties of the authority.',
      'https://le.utah.gov/~2026/bills/static/HB0473.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2026-03-25T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2026/bills/static/HB0473.html', 'Governor Signed · 2026-03-25 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2023GS H.B. 307 · Utah Water Ways
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 307' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2023GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 307', 'Utah Water Ways',
      'Utah Water Ways',
      'Directs creation of Utah Water Ways, a statewide partnership to optimize water use and educate residents about the water supply.',
      'enacted', 'https://le.utah.gov/~2023/bills/static/HB0307.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2023GS', 'utahBill', 'HB0307',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2023/bills/static/HB0307.html'))
    RETURNING id INTO m_id;
  END IF;
  DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water';
  INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
  VALUES (m_id, 'water', 60, true, 'yea_supports',
    'Section 1. Creates Utah Water Ways to coordinate efforts to optimize the use of water and to encourage residents to make changes that optimize water use and care for the water supply.',
    'https://le.utah.gov/~2023/bills/static/HB0307.html');
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2023-03-14T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2023/bills/static/HB0307.html', 'Governor Signed · 2023-03-14 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2024GS H.B. 280 · Water Related Changes
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 280' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2024GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 280', 'Water Related Changes',
      'Water Related Changes',
      'Creates the Water Infrastructure Fund, modifies the state water plan, and requires a unified water infrastructure plan that ranks projects.',
      'enacted', 'https://le.utah.gov/~2024/bills/static/HB0280.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2024GS', 'utahBill', 'HB0280',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2024/bills/static/HB0280.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 55, true, 'yea_supports',
      'Section 1. Creates the Water Infrastructure Fund and requires a unified water infrastructure plan that ranks and prioritizes water infrastructure projects.',
      'https://le.utah.gov/~2024/bills/static/HB0280.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2024-03-18T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2024/bills/static/HB0280.html', 'Governor Signed · 2024-03-18 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2023GS H.B. 150 · Emergency Water Shortages Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 150' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2023GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 150', 'Emergency Water Shortages Amendments',
      'Emergency Water Shortages Amendments',
      'Allows Agriculture Resource Development Fund money for emergency water shortage loans and enacts water preferences during temporary shortage emergencies.',
      'enacted', 'https://le.utah.gov/~2023/bills/static/HB0150.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2023GS', 'utahBill', 'HB0150',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2023/bills/static/HB0150.html'))
    RETURNING id INTO m_id;
  END IF;
  DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water';
  INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
  VALUES (m_id, 'water', 55, true, 'yea_supports',
    'Section 1. Provides for emergency water shortage loans and a process for declaring a temporary water shortage emergency and setting water use preferences during that emergency.',
    'https://le.utah.gov/~2023/bills/static/HB0150.html');
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2023-03-14T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2023/bills/static/HB0150.html', 'Governor Signed · 2023-03-14 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2025GS H.B. 311 · Watershed Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 311' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2025GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 311', 'Watershed Amendments',
      'Watershed Amendments',
      'Allows the Utah water agent to include facilities and land in negotiations for water augmentation projects.',
      'enacted', 'https://le.utah.gov/~2025/bills/static/HB0311.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2025GS', 'utahBill', 'HB0311',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2025/bills/static/HB0311.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 50, true, 'yea_supports',
      'Section 1. Allows the Utah water agent to include facilities and land in negotiations for water augmentation projects, and allows the Board of Water Resources to contract for those projects.',
      'https://le.utah.gov/~2025/bills/static/HB0311.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2025-03-24T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2025/bills/static/HB0311.html', 'Governor Signed · 2025-03-24 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2024GS H.B. 433 · Brine Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 433' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2024GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 433', 'Brine Amendments',
      'Brine Amendments',
      'Lets the Board of Oil, Gas, and Mining designate multiple mineral development areas for brine mining and requires a study of brine mining regulation. Brine mining operations exclude operations on the Great Salt Lake.',
      'enacted', 'https://le.utah.gov/~2024/bills/static/HB0433.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2024GS', 'utahBill', 'HB0433',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2024/bills/static/HB0433.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_energy', 45, true, 'yea_supports',
      'Section 1. Authorizes the board to designate multiple mineral development areas for brine mining operations and requires a study of current and potential regulation of those operations.',
      'https://le.utah.gov/~2024/bills/static/HB0433.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2024-03-12T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2024/bills/static/HB0433.html', 'Governor Signed · 2024-03-12 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2025GS H.B. 478 · Brine Mining Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 478' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2025GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 478', 'Brine Mining Amendments',
      'Brine Mining Amendments',
      'Enacts the Brine Conservation Act regulating brine production wells, and bars local rules that ban brine mining. Surface extraction from the Great Salt Lake is excluded.',
      'enacted', 'https://le.utah.gov/~2025/bills/static/HB0478.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2025GS', 'utahBill', 'HB0478',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2025/bills/static/HB0478.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_energy', 55, true, 'yea_supports',
      'Section 2. Gives the board jurisdiction over drilling and production of brine wells and bars a local ordinance that would effectively ban or prohibit brine mining operations.',
      'https://le.utah.gov/~2025/bills/static/HB0478.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2025-03-24T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2025/bills/static/HB0478.html', 'Governor Signed · 2025-03-24 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2024GS S.B. 17 · Safe Drinking Water Act Sunset Extension
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 17' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2024GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 17', 'Safe Drinking Water Act Sunset Extension',
      'Safe Drinking Water Act Sunset Extension',
      'Extends the sunset date for the Safe Drinking Water Act.',
      'enacted', 'https://le.utah.gov/~2024/bills/static/SB0017.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2024GS', 'utahBill', 'SB0017',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2024/bills/static/SB0017.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 45, true, 'yea_supports',
      'Section 1. Extends the sunset date for Title 19, Chapter 4, Safe Drinking Water Act.',
      'https://le.utah.gov/~2024/bills/static/SB0017.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2024-03-18T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2024/bills/static/SB0017.html', 'Governor Signed · 2024-03-18 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2026GS H.B. 69 · Drinking Water Restructuring Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 69' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 69', 'Drinking Water Restructuring Amendments',
      'Drinking Water Restructuring Amendments',
      'Allows a court to appoint a receiver or require divestment so a public water system complies with the Safe Drinking Water Act.',
      'enacted', 'https://le.utah.gov/~2026/bills/static/HB0069.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2026GS', 'utahBill', 'HB0069',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2026/bills/static/HB0069.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 50, true, 'yea_supports',
      'Section 1. Allows a court to appoint a receiver for a public water system supplier to carry out corrective action for a Safe Drinking Water Act violation, or to require divestment to ensure long-term compliance.',
      'https://le.utah.gov/~2026/bills/static/HB0069.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2026-03-25T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2026/bills/static/HB0069.html', 'Governor Signed · 2026-03-25 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

