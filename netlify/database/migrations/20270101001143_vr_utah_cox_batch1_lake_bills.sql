-- Cox batch 1: lake bills already read, plus Cox executive actions for All Actions.
-- Sources: enrolled text on le.utah.gov and governor.utah.gov orders and proclamations.
-- pack-generation: derived — the fingerprint moves with these rows;
--   confirm with scripts/test-vr-pack-key-version.mjs after the wave lands.
-- Executive action issue mappings carry no weight.

-- 2022GS H.B. 410 · Great Salt Lake Watershed Enhancement
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 410' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2022GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 410', 'Great Salt Lake Watershed Enhancement',
      'Great Salt Lake Watershed Enhancement',
      'Creates the Great Salt Lake Watershed Enhancement Program and a water trust, funded by a one-time $40 million grant, to retain or enhance flows to the Great Salt Lake.',
      'enacted', 'https://le.utah.gov/~2022/bills/static/HB0410.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2022GS', 'utahBill', 'HB0410',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2022/bills/static/HB0410.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', 80, true, 'yea_supports',
      'Section 4 creates the Great Salt Lake Watershed Enhancement Program to fund a water trust that retains or enhances water flows to sustain the Great Salt Lake and its wetlands, and appropriates $40,000,000 for that grant.',
      'https://le.utah.gov/~2022/bills/static/HB0410.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 65, false, 'yea_supports',
      'Section 4 funds projects and voluntary arrangements that improve water quantity for the Great Salt Lake within its watershed, including responses to low water levels.',
      'https://le.utah.gov/~2022/bills/static/HB0410.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_preserve') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_preserve', 55, false, 'yea_supports',
      'Section 4 funds conservation and restoration of upstream habitats, uplands, and wetlands that protect the hydrology of the Great Salt Lake.',
      'https://le.utah.gov/~2022/bills/static/HB0410.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2022-03-21T00:00:00-06:00'::timestamptz, 'https://le.utah.gov/~2022/bills/static/HB0410.html', 'Governor Signed · 2022-03-21 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2022GS H.B. 429 · Great Salt Lake Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 429' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2022GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 429', 'Great Salt Lake Amendments',
      'Great Salt Lake Amendments',
      'Requires the Division of Water Resources to develop a Great Salt Lake Watershed Integrated Water Assessment, including a water budget, and appropriates $5 million.',
      'enacted', 'https://le.utah.gov/~2022/bills/static/HB0429.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2022GS', 'utahBill', 'HB0429',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2022/bills/static/HB0429.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', 70, true, 'yea_supports',
      'Section 2 requires the Division of Water Resources to develop and implement an integrated surface and ground water assessment for the Great Salt Lake watershed, including a water budget for the Great Salt Lake.',
      'https://le.utah.gov/~2022/bills/static/HB0429.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 60, false, 'yea_supports',
      'Section 2 requires an assessment of the amounts and quality of available water in the Great Salt Lake watershed and a study of storm water retention practices on the lake water budget.',
      'https://le.utah.gov/~2022/bills/static/HB0429.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2022-03-21T00:00:00-06:00'::timestamptz, 'https://le.utah.gov/~2022/bills/static/HB0429.html', 'Governor Signed · 2022-03-21 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2023GS H.B. 513 · Great Salt Lake Amendments. Measure may already exist with water.
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 513' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2023GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 513', 'Great Salt Lake Amendments',
      'Great Salt Lake Amendments',
      'Directs Great Salt Lake mineral royalties to the Great Salt Lake Account and gives the division emergency powers, including the adaptive management berm, when lake salinity reaches the emergency trigger.',
      'enacted', 'https://le.utah.gov/~2023/bills/static/HB0513.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2023GS', 'utahBill', 'HB0513',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2023/bills/static/HB0513.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', 80, true, 'yea_supports',
      'Section 9 lets the division operate the adaptive management berm and related structures when Great Salt Lake salinity reaches the emergency trigger, to manage salinity and protect Gilbert Bay.',
      'https://le.utah.gov/~2023/bills/static/HB0513.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 60, false, 'yea_supports',
      'Section 2. Sections 2 and 3 send specified Great Salt Lake mineral royalties to the Great Salt Lake Account to manage the water levels of the Great Salt Lake.',
      'https://le.utah.gov/~2023/bills/static/HB0513.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_energy', 50, false, 'yea_supports',
      'Section 1 clarifies severance tax and royalty treatment for minerals extracted from Great Salt Lake brine, directing those royalties toward the lake account.',
      'https://le.utah.gov/~2023/bills/static/HB0513.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_preserve') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_preserve', 55, false, 'yea_supports',
      'Section 8 directs management of the adaptive management berm to protect the ecosystem of Gilbert Bay.',
      'https://le.utah.gov/~2023/bills/static/HB0513.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2023-03-14T00:00:00-06:00'::timestamptz, 'https://le.utah.gov/~2023/bills/static/HB0513.html', 'Governor Signed · 2023-03-14 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2025GS H.B. 520 · Water Entity Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 520' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2025GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 520', 'Water Entity Amendments',
      'Water Entity Amendments',
      'Expands Great Salt Lake Trust Council duties, including review of commissioner expenditures, and moves the Great Salt Lake commissioner into the Department of Natural Resources.',
      'enacted', 'https://le.utah.gov/~2025/bills/static/HB0520.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2025GS', 'utahBill', 'HB0520',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2025/bills/static/HB0520.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', 65, true, 'yea_supports',
      'Section 6 expands the Great Salt Lake Trust Council duties and requires it to review certain expenditures of the Great Salt Lake commissioner against the purposes of the lake water trust.',
      'https://le.utah.gov/~2025/bills/static/HB0520.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 55, false, 'yea_supports',
      'Section 5 keeps the water trust using grant money to protect and restore wetlands and to carry out projects for the Great Salt Lake, under expanded trust council oversight.',
      'https://le.utah.gov/~2025/bills/static/HB0520.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2025-03-24T00:00:00-06:00'::timestamptz, 'https://le.utah.gov/~2025/bills/static/HB0520.html', 'Governor Signed · 2025-03-24 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2023GS S.B. 76 · Water Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 76' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2023GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 76', 'Water Amendments',
      'Water Amendments',
      'Requires municipal and county planning commissions to consult the Division of Water Resources on regional water conservation goals, including how land use may affect the Great Salt Lake.',
      'enacted', 'https://le.utah.gov/~2023/bills/static/SB0076.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2023GS', 'utahBill', 'SB0076',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2023/bills/static/SB0076.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 70, true, 'yea_supports',
      'Section 2. Sections 2 and 3 require planning commissions to consider applicable regional water conservation goals and what may be included in a water conservation plan.',
      'https://le.utah.gov/~2023/bills/static/SB0076.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', 60, false, 'yea_supports',
      'Section 2. Sections 2 and 3 require consultation with the Division of Water Resources on how implementation of the land use element and the water use and preservation element may affect the Great Salt Lake.',
      'https://le.utah.gov/~2023/bills/static/SB0076.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2023-03-14T00:00:00-06:00'::timestamptz, 'https://le.utah.gov/~2023/bills/static/SB0076.html', 'Governor Signed · 2023-03-14 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- Cox executive actions for the All Actions lens. No weight on these mappings.
-- Drought orders direct state agencies to follow the weekly watering guide and
-- recommend conservation. They support water. They do not name the Great Salt Lake,
-- so great_salt_lake stays unmapped on those two orders.

DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://governor.utah.gov/wp-content/uploads/EO-Drought-Declaration-04242025.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2025-04' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title, short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2025-04',
      'Declaring a State of Emergency in Certain Counties Due to Drought Conditions',
      'April 24, 2025 drought emergency',
      'Declares a drought emergency, activates the state emergency operations plan, and orders state agencies to follow the Division of Water Resources weekly watering guide.',
      'expired', u, 'Office of the Governor of Utah',
      jsonb_build_object('executiveOrder', '2025-04'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'The April 24, 2025 drought emergency orders state agencies to follow the Division of Water Resources weekly lawn watering guide and recommends that cities, counties, and residents cut outdoor water use.',
      u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2025-04-24T00:00:00Z', u, 'Issued by Governor Cox on April 24, 2025. Executive Order 2025-04.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
  SELECT pos, 'expired', TIMESTAMPTZ '2025-05-24T00:00:00Z', 'The order says it remains in effect for 30 days unless the Legislature extends it', 'Office of the Governor of Utah', u, 'Thirty-day drought emergency.'
  WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'expired');
END $$;

DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://governor.utah.gov/wp-content/uploads/2026.05.20-EO-Drought-Declaration-1.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2026-02' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title, short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2026-02',
      'Declaring a State of Emergency in the State of Utah Due to Drought Conditions',
      'May 21, 2026 statewide drought emergency',
      'Declares a statewide drought emergency, activates the state emergency operations plan, and orders state agencies to follow the Division of Water Resources weekly watering guide.',
      'expired', u, 'Office of the Governor of Utah',
      jsonb_build_object('executiveOrder', '2026-02'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'The May 21, 2026 statewide drought emergency orders state agencies to follow the Division of Water Resources weekly lawn watering guide and encourages residents to reduce outdoor water use.',
      u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2026-05-21T00:00:00Z', u, 'Signed by Governor Cox on May 21, 2026. The file name says May 20, 2026.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
  SELECT pos, 'expired', TIMESTAMPTZ '2026-06-20T00:00:00Z', 'The order says it remains in effect for 30 days unless the Legislature extends it', 'Office of the Governor of Utah', u, 'Thirty-day drought emergency.'
  WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'expired');
END $$;

DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://governor.utah.gov/wp-content/uploads/2026.05.29-EO-Higher-Bar-for-Data-Center-Development-1.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2026-03' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title, short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2026-03',
      'Establishing a Higher Bar for Data Center Development in Utah',
      'Data Center Framework',
      'Establishes a Data Center Framework and directs state agencies to adhere to it, including protecting the Great Salt Lake by ensuring data center water consumption is not increased.',
      'in_force', u, 'Office of the Governor of Utah',
      jsonb_build_object('executiveOrder', '2026-03'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', true, 'yea_supports',
      'Section 4 of Executive Order 2026-03 makes it a framework principle to protect the Great Salt Lake by ensuring that water consumption is not increased, and Section 5 requires agencies to adhere to that framework in matters related to data centers.',
      u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', false, 'yea_supports',
      'Section 4 directs protection of the Great Salt Lake and other water resources by ensuring water consumption is not increased and water quality is protected.',
      u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', false, 'yea_supports',
      'Section 4 sets a data center principle that water consumption is not increased and water quality is protected, and Section 5 requires agencies to follow it on data centers.',
      u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2026-05-29T00:00:00Z', u, 'Issued by Governor Cox on May 29, 2026. Executive Order 2026-03.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
  SELECT pos, 'in_force', TIMESTAMPTZ '2026-05-29T00:00:00Z', 'The order is effective immediately and remains in effect until modified, amended, rescinded, or superseded', 'Office of the Governor of Utah', u, 'Data Center Framework.'
  WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force');
END $$;

DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://governor.utah.gov/2022/11/03/gov-cox-issues-proclamation-closing-great-salt-lake-basin-to-new-water-right-appropriations/';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Proclamation 2022-01' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title, short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('proclamation', NULL, 'executive', 'Proclamation 2022-01',
      'Suspending New Appropriations of Surplus and Unappropriated Waters in the Great Salt Lake Basin',
      'November 3, 2022 Great Salt Lake basin closure',
      'Suspends new consumptive appropriations in the Great Salt Lake Basin, with exceptions, and leaves out parts of Tooele County and the West Desert outside the surveyed meander line.',
      'in_force', u, 'Office of the Governor of Utah',
      jsonb_build_object('proclamation', '2022-01'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', true, 'yea_supports',
      'On November 3, 2022, Governor Cox suspended new appropriations of surface and groundwater tributary to the Great Salt Lake so existing flows continue to benefit the lake. Exceptions cover nonconsumptive uses, mitigation plans, and small domestic uses, and the closure excludes areas of Tooele County and the West Desert outside the surveyed meander line.',
      u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', false, 'yea_supports',
      'The proclamation pauses further appropriations of surface water and groundwater tributary to the Great Salt Lake, while allowing existing rights to be developed.',
      u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2022-11-03T00:00:00Z', u, 'Issued by Governor Cox on November 3, 2022. Proclamation 2022-01.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
  SELECT pos, 'in_force', TIMESTAMPTZ '2022-11-03T00:00:00Z', 'Proclamation 2026-01 states that Proclamation 2022-01 remains in effect according to its terms', 'Office of the Governor of Utah', u, 'Basin closure remains in effect.'
  WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force');
END $$;

DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://governor.utah.gov/wp-content/uploads/2026-01-GSL-PROCLAMATION-Areas-13-15-and-16.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Proclamation 2026-01' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title, short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('proclamation', NULL, 'executive', 'Proclamation 2026-01',
      'Suspending New Appropriations of Surplus and Unappropriated Waters within Water Right Policy Areas 13, 15, and 16 within the Great Salt Lake Basin',
      'December 21, 2026 closure of areas 13, 15, and 16',
      'Suspends new appropriations in Water Right Policy Areas 13, 15, and 16 of the Great Salt Lake Basin, without amending Proclamation 2022-01.',
      'in_force', u, 'Office of the Governor of Utah',
      jsonb_build_object('proclamation', '2026-01'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', true, 'yea_supports',
      'Proclamation 2026-01 suspends new appropriations from surface and underground sources within Water Right Policy Areas 13, 15, and 16 to support the long-term health of the Great Salt Lake. It does not amend or supersede Proclamation 2022-01.',
      u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', false, 'yea_supports',
      'The proclamation suspends the right to appropriate surplus and unappropriated waters in those three policy areas, except nonconsumptive uses, accepted mitigation plans, and small amounts of water.',
      u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2026-12-21T00:00:00Z', u, 'Issued by Governor Cox. Proclamation 2026-01.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
  SELECT pos, 'in_force', TIMESTAMPTZ '2026-12-21T00:00:00Z', 'The proclamation remains in effect until the Governor restores the right of appropriation under Utah Code 73-6-2', 'Office of the Governor of Utah', u, 'Areas 13, 15, and 16.'
  WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force');
END $$;

