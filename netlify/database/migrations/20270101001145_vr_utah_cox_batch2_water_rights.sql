-- Cox batch 2: water rights, metering, instream flow, and appropriation review.
-- Directions follow the enrolled text. Administrative bills in this batch are left unmapped.
-- pack-generation: derived — the fingerprint moves with these rows;
--   confirm with scripts/test-vr-pack-key-version.mjs after the wave lands.

-- 2021GS S.B. 199 · Water Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 199' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2021GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 199', 'Water Amendments',
      'Water Amendments',
      'Addresses secondary water metering and directs a unified statewide water strategy to promote water conservation and efficiency.',
      'enacted', 'https://le.utah.gov/~2021/bills/static/SB0199.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2021GS', 'utahBill', 'SB0199',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2021/bills/static/SB0199.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 70, true, 'yea_supports',
      'Section 1. Section 1 amends secondary water metering, and Section 2 directs support for a unified statewide water strategy to promote water conservation and efficiency.',
      'https://le.utah.gov/~2021/bills/static/SB0199.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2021-03-17T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2021/bills/static/SB0199.html', 'Governor Signed · 2021-03-17 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2022GS H.B. 33 · Instream Water Flow Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 33' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2022GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 33', 'Instream Water Flow Amendments',
      'Instream Water Flow Amendments',
      'Lets certain entities file a change application to provide water for an instream flow or for use on sovereign lands.',
      'enacted', 'https://le.utah.gov/~2022/bills/static/HB0033.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2022GS', 'utahBill', 'HB0033',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2022/bills/static/HB0033.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 70, true, 'yea_supports',
      'Section 3. Allows certain entities to file a change application to provide water for an instream flow or for use on sovereign lands.',
      'https://le.utah.gov/~2022/bills/static/HB0033.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2022-03-21T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2022/bills/static/HB0033.html', 'Governor Signed · 2022-03-21 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2022GS H.B. 37 · State Water Policy Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 37' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2022GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 37', 'State Water Policy Amendments',
      'State Water Policy Amendments',
      'Includes recharge of aquifers as part of the state water policy.',
      'enacted', 'https://le.utah.gov/~2022/bills/static/HB0037.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2022GS', 'utahBill', 'HB0037',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2022/bills/static/HB0037.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 55, true, 'yea_supports',
      'Section 1. Adds recharge of aquifers to the state water policy.',
      'https://le.utah.gov/~2022/bills/static/HB0037.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2022-03-15T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2022/bills/static/HB0037.html', 'Governor Signed · 2022-03-15 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2022GS H.B. 121 · Water Conservation Modifications
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 121' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2022GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 121', 'Water Conservation Modifications',
      'Water Conservation Modifications',
      'Requires water conservation at state facilities and provides incentives to replace lawn with drought resistant landscaping.',
      'enacted', 'https://le.utah.gov/~2022/bills/static/HB0121.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2022GS', 'utahBill', 'HB0121',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2022/bills/static/HB0121.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 75, true, 'yea_supports',
      'Section 1. Requires water conservation at state government facilities, and Section 2 provides incentives to replace lawn or turf with drought resistant landscaping.',
      'https://le.utah.gov/~2022/bills/static/HB0121.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2022-03-21T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2022/bills/static/HB0121.html', 'Governor Signed · 2022-03-21 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2022GS H.B. 242 · Secondary Water Metering Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 242' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2022GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 242', 'Secondary Water Metering Amendments',
      'Secondary Water Metering Amendments',
      'Requires metering of pressurized secondary water, with grants and penalties.',
      'enacted', 'https://le.utah.gov/~2022/bills/static/HB0242.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2022GS', 'utahBill', 'HB0242',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2022/bills/static/HB0242.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 75, true, 'yea_supports',
      'Section 1. Requires metering of pressurized secondary water and provides penalties for failure to comply.',
      'https://le.utah.gov/~2022/bills/static/HB0242.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2022-03-21T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2022/bills/static/HB0242.html', 'Governor Signed · 2022-03-21 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2022GS H.B. 177 · Water Well Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 177' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2022GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 177', 'Water Well Amendments',
      'Water Well Amendments',
      'Bars the state engineer from exempting a water production well from regulation because of its depth.',
      'enacted', 'https://le.utah.gov/~2022/bills/static/HB0177.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2022GS', 'utahBill', 'HB0177',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2022/bills/static/HB0177.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 60, true, 'yea_supports',
      'Section 1. The state engineer may not, because of the depth of a water production well, exempt that well from regulation of drilling, construction, or abandonment.',
      'https://le.utah.gov/~2022/bills/static/HB0177.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2022-03-23T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2022/bills/static/HB0177.html', 'Governor Signed · 2022-03-23 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2023GS S.B. 251 · Secondary Water Metering Requirements
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 251' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2023GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 251', 'Secondary Water Metering Requirements',
      'Secondary Water Metering Requirements',
      'Allows grants for alternatives to metering only when the alternative conserves more water than metering.',
      'enacted', 'https://le.utah.gov/~2023/bills/static/SB0251.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2023GS', 'utahBill', 'SB0251',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2023/bills/static/SB0251.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 60, true, 'yea_supports',
      'Section 2. Allows grant money for an alternative to metering, such as lining ditches, only if that project will conserve more water than metering.',
      'https://le.utah.gov/~2023/bills/static/SB0251.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2023-03-14T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2023/bills/static/SB0251.html', 'Governor Signed · 2023-03-14 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2023GS S.B. 144 · Water Instream Flow Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 144' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2023GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 144', 'Water Instream Flow Amendments',
      'Water Instream Flow Amendments',
      'Allows change applications to deliver water to a reservoir in the Colorado River System under a drought contingency or conservation program.',
      'enacted', 'https://le.utah.gov/~2023/bills/static/SB0144.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2023GS', 'utahBill', 'SB0144',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2023/bills/static/SB0144.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 60, true, 'yea_supports',
      'Section 2. Allows a change application to deliver water to a reservoir in the Colorado River System under a drought contingency plan or a water conservation program.',
      'https://le.utah.gov/~2023/bills/static/SB0144.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2023-03-14T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2023/bills/static/SB0144.html', 'Governor Signed · 2023-03-14 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2026GS H.B. 60 · Water Rights Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 60' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 60', 'Water Rights Amendments',
      'Water Rights Amendments',
      'Limits the protests and public-welfare grounds the state engineer may use to reject an application to appropriate water, and narrows who may seek judicial review.',
      'enacted', 'https://le.utah.gov/~2026/bills/static/HB0060.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2026GS', 'utahBill', 'HB0060',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2026/bills/static/HB0060.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 70, true, 'yea_opposes',
      'Section 3. Limits public-welfare review of an application to appropriate water to effects on beneficial use or the quantity, quality, or availability of water. Section 2 limits which protests the state engineer considers, and Section 4 narrows who may seek judicial review.',
      'https://le.utah.gov/~2026/bills/static/HB0060.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2026-03-23T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2026/bills/static/HB0060.html', 'Governor Signed · 2026-03-23 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

