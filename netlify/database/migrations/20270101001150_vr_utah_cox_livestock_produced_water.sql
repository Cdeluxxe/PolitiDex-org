-- Cox remaining livestock, homestead, public-lands watering, and produced-water bills.
-- pack-generation: derived — the fingerprint moves with these rows;
--   confirm with scripts/test-vr-pack-key-version.mjs after the wave lands.

-- 2026GS H.B. 63 · Livestock Watering Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 63' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 63', 'Livestock Watering Amendments',
      'Livestock Watering Amendments',
      'Provides for sub-basin livestock watering claims based on historically documented livestock watering rights, limited so the claim cannot increase beneficial use.',
      'enacted', 'https://le.utah.gov/~2026/bills/static/HB0063.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2026GS', 'utahBill', 'HB0063',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2026/bills/static/HB0063.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 55, true, 'yea_supports',
      'Section 1. A sub-basin livestock watering claim may be based only on historically documented livestock watering rights, may not increase the water right holder beneficial use, and must limit depletion to the depletion limit established in the claim.',
      'https://le.utah.gov/~2026/bills/static/HB0063.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2026-03-25T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2026/bills/static/HB0063.html', 'Governor Signed · 2026-03-25 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2026GS H.B. 251 · Diligence Claims Water Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 251' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 251', 'Diligence Claims Water Amendments',
      'Diligence Claims Water Amendments',
      'Creates a rebuttable presumption of the right to use certain livestock watering ponds related to a homestead parcel.',
      'enacted', 'https://le.utah.gov/~2026/bills/static/HB0251.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2026GS', 'utahBill', 'HB0251',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2026/bills/static/HB0251.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 50, true, 'yea_supports',
      'Section 1. Creates a rebuttable presumption for a livestock watering pond formed by precipitation, limited to aggregate annual use under 20 acre-feet, and allows a person to rebut the presumption based on impairment of a water right.',
      'https://le.utah.gov/~2026/bills/static/HB0251.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2026-03-25T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2026/bills/static/HB0251.html', 'Governor Signed · 2026-03-25 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2025GS H.B. 47 · Public Lands Watering Rights Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 47' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2025GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 47', 'Public Lands Watering Rights Amendments',
      'Public Lands Watering Rights Amendments',
      'Addresses livestock watering rights on public lands, nonuse when grazing is reduced, and claims under Public Water Reserve No. 107.',
      'enacted', 'https://le.utah.gov/~2025/bills/static/HB0047.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2025GS', 'utahBill', 'HB0047',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2025/bills/static/HB0047.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 50, true, 'yea_supports',
      'Section 2. If reduced grazing causes potential forfeiture, the livestock water is held for livestock watering and may not be used for another purpose, and a Public Water Reserve No. 107 claim may not impair a water right that existed before April 17, 1926.',
      'https://le.utah.gov/~2025/bills/static/HB0047.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2025-03-19T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2025/bills/static/HB0047.html', 'Governor Signed · 2025-03-19 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2024GS H.B. 295 · Produced Water Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 295' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2024GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 295', 'Produced Water Amendments',
      'Produced Water Amendments',
      'Enacts the Produced Water Act, regulating nonconsumptive use of produced water in oil and gas activity and preserving the water-right requirement for consumptive use.',
      'enacted', 'https://le.utah.gov/~2024/bills/static/HB0295.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2024GS', 'utahBill', 'HB0295',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2024/bills/hbillint/HB0295.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 55, true, 'yea_supports',
      'Section 3. This chapter does not authorize the use of produced water as part of a consumptive beneficial use without a water right, and disposal must protect surface water and fresh water resources.',
      'https://le.utah.gov/~2024/bills/static/HB0295.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2024-03-12T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2024/bills/static/HB0295.html', 'Governor Signed · 2024-03-12 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

