-- Cox batch 4: energy-related water study, water measurement, and Utah Lake habitat.
-- Energy, nuclear, and development bills reviewed in this batch that do not change basin water are left unmapped.
-- pack-generation: derived — the fingerprint moves with these rows;
--   confirm with scripts/test-vr-pack-key-version.mjs after the wave lands.

-- 2022GS H.B. 393 · Water Reporting Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 393' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2022GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 393', 'Water Reporting Amendments',
      'Water Reporting Amendments',
      'Requires the state engineer to study the effect on the water cycle of water used to cool power plants and to make hydrogen.',
      'enacted', 'https://le.utah.gov/~2022/bills/static/HB0393.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2022GS', 'utahBill', 'HB0393',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2022/bills/static/HB0393.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 55, true, 'yea_supports',
      'Section 1. Requires the state engineer to study the current effect on the water cycle of water used to cool power plants and the potential effect of water used to produce hydrogen.',
      'https://le.utah.gov/~2022/bills/static/HB0393.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2022-03-21T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2022/bills/static/HB0393.html', 'Governor Signed · 2022-03-21 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2024GS H.B. 61 · Water Measuring and Accounting Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 61' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2024GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 61', 'Water Measuring and Accounting Amendments',
      'Water Measuring and Accounting Amendments',
      'Adds telemetry to state water policy and grants rulemaking authority for water measurement and accounting.',
      'enacted', 'https://le.utah.gov/~2024/bills/static/HB0061.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2024GS', 'utahBill', 'HB0061',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2024/bills/static/HB0061.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 55, true, 'yea_supports',
      'Section 1. Modifies the state water policy to address telemetry and grants rulemaking authority for water measurement and accounting.',
      'https://le.utah.gov/~2024/bills/static/HB0061.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2024-03-12T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2024/bills/static/HB0061.html', 'Governor Signed · 2024-03-12 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2026GS H.B. 93 · Goshen Bay Waterfowl Management Area
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 93' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 93', 'Goshen Bay Waterfowl Management Area',
      'Goshen Bay Waterfowl Management Area',
      'Creates the Goshen Bay Waterfowl Management Area on state-owned lands at Utah Lake.',
      'enacted', 'https://le.utah.gov/~2026/bills/static/HB0093.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2026GS', 'utahBill', 'HB0093',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2026/bills/static/HB0093.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 55, true, 'yea_supports',
      'Section 1. Establishes the Goshen Bay Waterfowl Management Area on state-owned lands at Utah Lake in Goshen Bay.',
      'https://le.utah.gov/~2026/bills/static/HB0093.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2026-03-07T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2026/bills/static/HB0093.html', 'Governor Signed · 2026-03-07 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

