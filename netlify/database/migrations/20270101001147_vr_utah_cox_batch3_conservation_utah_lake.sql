-- Cox batch 3: watershed restoration, conservation planning, saved water, and Utah Lake land disposal.
-- pack-generation: derived — the fingerprint moves with these rows;
--   confirm with scripts/test-vr-pack-key-version.mjs after the wave lands.

-- 2022GS H.B. 131 · Watershed Restoration Initiative
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 131' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2022GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 131', 'Watershed Restoration Initiative',
      'Watershed Restoration Initiative',
      'Creates the Watershed Restoration Initiative and a fund to restore watersheds.',
      'enacted', 'https://le.utah.gov/~2022/bills/static/HB0131.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2022GS', 'utahBill', 'HB0131',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2022/bills/static/HB0131.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 60, true, 'yea_supports',
      'Section 1. Creates the Watershed Restoration Initiative and the Watershed Restoration Expendable Special Revenue Fund.',
      'https://le.utah.gov/~2022/bills/static/HB0131.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2022-03-21T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2022/bills/static/HB0131.html', 'Governor Signed · 2022-03-21 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2022GS H.B. 282 · Water Wise Landscaping Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 282' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2022GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 282', 'Water Wise Landscaping Amendments',
      'Water Wise Landscaping Amendments',
      'Prohibits certain entities from prohibiting water wise landscaping.',
      'enacted', 'https://le.utah.gov/~2022/bills/static/HB0282.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2022GS', 'utahBill', 'HB0282',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2022/bills/static/HB0282.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 60, true, 'yea_supports',
      'Section 1. Prohibits certain public or private entities from prohibiting water wise landscaping.',
      'https://le.utah.gov/~2022/bills/static/HB0282.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2022-03-23T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2022/bills/static/HB0282.html', 'Governor Signed · 2022-03-23 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2022GS S.B. 89 · Water Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 89' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2022GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 89', 'Water Amendments',
      'Water Amendments',
      'Requires water conservation plans to set conservation goals and addresses culinary water pricing.',
      'enacted', 'https://le.utah.gov/~2022/bills/static/SB0089.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2022GS', 'utahBill', 'SB0089',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2022/bills/static/SB0089.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 60, true, 'yea_supports',
      'Section 1. Requires goals for water conservation to be set in a water conservation plan and addresses culinary water pricing.',
      'https://le.utah.gov/~2022/bills/static/SB0089.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2022-03-21T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2022/bills/static/SB0089.html', 'Governor Signed · 2022-03-21 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2022GS S.B. 110 · Water as Part of General Plan
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 110' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2022GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 110', 'Water as Part of General Plan',
      'Water as Part of General Plan',
      'Requires a water use and preservation element in municipal and county general plans.',
      'enacted', 'https://le.utah.gov/~2022/bills/static/SB0110.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2022GS', 'utahBill', 'SB0110',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2022/bills/static/SB0110.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 60, true, 'yea_supports',
      'Section 1. Requires a water use and preservation element to be part of a municipal or county general plan, with exceptions.',
      'https://le.utah.gov/~2022/bills/static/SB0110.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2022-03-23T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2022/bills/static/SB0110.html', 'Governor Signed · 2022-03-23 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2023GS S.B. 53 · Groundwater Use Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 53' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2023GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 53', 'Groundwater Use Amendments',
      'Groundwater Use Amendments',
      'Treats certain aquifer recharge as a beneficial use and protects recharge from forfeiture for nonuse.',
      'enacted', 'https://le.utah.gov/~2023/bills/static/SB0053.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2023GS', 'utahBill', 'SB0053',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2023/bills/static/SB0053.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 60, true, 'yea_supports',
      'Section 1. Protects qualifying aquifer recharge from forfeiture and treats recharge in a critical management area as a beneficial use when the recharged water is not recovered.',
      'https://le.utah.gov/~2023/bills/static/SB0053.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2023-03-14T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2023/bills/static/SB0053.html', 'Governor Signed · 2023-03-14 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2023GS S.B. 118 · Water Efficient Landscaping Incentives
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 118' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2023GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 118', 'Water Efficient Landscaping Incentives',
      'Water Efficient Landscaping Incentives',
      'Authorizes water conservancy districts to receive grants for water efficient landscaping incentives.',
      'enacted', 'https://le.utah.gov/~2023/bills/static/SB0118.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2023GS', 'utahBill', 'SB0118',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2023/bills/static/SB0118.html'))
    RETURNING id INTO m_id;
  END IF;
  DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water';
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 60, true, 'yea_supports',
      'Section 3. Authorizes water conservancy districts to receive grants to provide incentives for water efficient landscaping.',
      'https://le.utah.gov/~2023/bills/static/SB0118.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2023-03-14T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2023/bills/static/SB0118.html', 'Governor Signed · 2023-03-14 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2023GS S.B. 277 · Water Conservation and Augmentation Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 277' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2023GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 277', 'Water Conservation and Augmentation Amendments',
      'Water Conservation and Augmentation Amendments',
      'Codifies a grant program for agricultural water optimization.',
      'enacted', 'https://le.utah.gov/~2023/bills/static/SB0277.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2023GS', 'utahBill', 'SB0277',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2023/bills/static/SB0277.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 60, true, 'yea_supports',
      'Section 1. Codifies a grant program for agricultural water optimization and creates the Agricultural Water Optimization Committee.',
      'https://le.utah.gov/~2023/bills/static/SB0277.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2023-03-14T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2023/bills/static/SB0277.html', 'Governor Signed · 2023-03-14 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2024GS H.B. 275 · Water Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 275' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2024GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 275', 'Water Amendments',
      'Water Amendments',
      'Addresses homeowners associations and water wise landscaping and conservation grants.',
      'enacted', 'https://le.utah.gov/~2024/bills/static/HB0275.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2024GS', 'utahBill', 'HB0275',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2024/bills/static/HB0275.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 60, true, 'yea_supports',
      'Section 1. Addresses homeowners associations and water wise landscaping, and clarifies eligibility for water conservation grants.',
      'https://le.utah.gov/~2024/bills/static/HB0275.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2024-03-12T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2024/bills/static/HB0275.html', 'Governor Signed · 2024-03-12 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2024GS S.B. 18 · Water Modifications
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 18' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2024GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 18', 'Water Modifications',
      'Water Modifications',
      'Protects quantified saved water from forfeiture for nonuse.',
      'enacted', 'https://le.utah.gov/~2024/bills/static/SB0018.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2024GS', 'utahBill', 'SB0018',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2024/bills/static/SB0018.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 60, true, 'yea_supports',
      'Section 1. Protects the portion of a water right quantified as saved water from forfeiture for nonuse, subject to stated limits.',
      'https://le.utah.gov/~2024/bills/static/SB0018.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2024-03-13T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2024/bills/static/SB0018.html', 'Governor Signed · 2024-03-13 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2024GS S.B. 125 · Secondary Water Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 125' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2024GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 125', 'Secondary Water Amendments',
      'Secondary Water Amendments',
      'Modifies secondary water metering and grant caps.',
      'enacted', 'https://le.utah.gov/~2024/bills/static/SB0125.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2024GS', 'utahBill', 'SB0125',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2024/bills/static/SB0125.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 60, true, 'yea_supports',
      'Section 1. Modifies who may meter secondary water at strategic points and changes caps on secondary water metering grants.',
      'https://le.utah.gov/~2024/bills/static/SB0125.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2024-03-13T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2024/bills/static/SB0125.html', 'Governor Signed · 2024-03-13 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2024GS S.B. 242 · Utah Lake Modifications
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 242' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2024GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 242', 'Utah Lake Modifications',
      'Utah Lake Modifications',
      'Repeals the Utah Lake Restoration Act, which allowed disposal of Utah Lake land in exchange for a restoration proposal, and repeals the Utah Lake diking provisions.',
      'enacted', 'https://le.utah.gov/~2024/bills/static/SB0242.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2024GS', 'utahBill', 'SB0242',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2024/bills/static/SB0242.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 60, true, 'yea_supports',
      'Section 2. Repeals the Utah Lake Restoration Act, including the authority to dispose of state land in and around Utah Lake in exchange for a restoration proposal, and repeals the Utah Lake diking provisions.',
      'https://le.utah.gov/~2024/bills/static/SB0242.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2024-03-13T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2024/bills/static/SB0242.html', 'Governor Signed · 2024-03-13 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2025GS H.B. 41 · State Water Policy Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 41' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2025GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 41', 'State Water Policy Amendments',
      'State Water Policy Amendments',
      'Addresses groundwater quality, saved water, watershed monitoring, and regionally appropriate water reuse.',
      'enacted', 'https://le.utah.gov/~2025/bills/static/HB0041.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2025GS', 'utahBill', 'HB0041',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2025/bills/static/HB0041.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 60, true, 'yea_supports',
      'Section 1. Adds saved water, watershed monitoring, and regionally appropriate water reuse to state water policy.',
      'https://le.utah.gov/~2025/bills/static/HB0041.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2025-02-27T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2025/bills/static/HB0041.html', 'Governor Signed · 2025-02-27 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2025GS H.B. 243 · Agricultural Water Optimization Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 243' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2025GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 243', 'Agricultural Water Optimization Amendments',
      'Agricultural Water Optimization Amendments',
      'Lets the Agricultural Water Optimization Committee fund research and modifies grant eligibility.',
      'enacted', 'https://le.utah.gov/~2025/bills/static/HB0243.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2025GS', 'utahBill', 'HB0243',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2025/bills/static/HB0243.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 60, true, 'yea_supports',
      'Section 1. Allows the Agricultural Water Optimization Committee to use certain money for research and modifies grant eligibility for agricultural water optimization.',
      'https://le.utah.gov/~2025/bills/static/HB0243.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2025-03-24T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2025/bills/static/HB0243.html', 'Governor Signed · 2025-03-24 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

