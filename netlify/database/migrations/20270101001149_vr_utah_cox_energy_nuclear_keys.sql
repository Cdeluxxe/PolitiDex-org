-- Cox energy, nuclear, and generation bills, mapped on the keys their sections touch.
-- 2026 H.B. 514 lets the energy district acquire water rights for energy facilities and states no depletion limit.
-- It does not mention data centers, so datacenter_water is not mapped.
-- pack-generation: derived — the fingerprint moves with these rows;
--   confirm with scripts/test-vr-pack-key-version.mjs after the wave lands.

-- 2021GS H.B. 223 · Alternative Fuel Incentives Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 223' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2021GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 223', 'Alternative Fuel Incentives Amendments',
      'Alternative Fuel Incentives Amendments',
      'Creates refundable income tax credits for systems that produce hydrogen from renewable and nonrenewable sources.',
      'enacted', 'https://le.utah.gov/~2021/bills/static/HB0223.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2021GS', 'utahBill', 'HB0223',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2021/bills/static/HB0223.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'energy_production', 60, true, 'yea_supports',
      'Section 1. Enacts refundable income tax credits for systems that produce hydrogen from renewable and nonrenewable sources.',
      'https://le.utah.gov/~2021/bills/static/HB0223.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2021-03-22T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2021/bills/static/HB0223.html', 'Governor Signed · 2021-03-22 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2021GS H.B. 388 · State Energy Policy Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 388' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2021GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 388', 'State Energy Policy Amendments',
      'State Energy Policy Amendments',
      'Adds pumped storage and advanced energy systems, including hydrogen, to state energy policy.',
      'enacted', 'https://le.utah.gov/~2021/bills/static/HB0388.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2021GS', 'utahBill', 'HB0388',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2021/bills/static/HB0388.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'energy_production', 60, true, 'yea_supports',
      'Section 1. Adds development of pumped storage and advanced energy systems, including hydrogen, to the state energy policy.',
      'https://le.utah.gov/~2021/bills/static/HB0388.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'enviro_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'enviro_energy', 50, false, 'yea_supports',
      'Section 1. Directs state energy policy toward developing pumped storage and advanced energy systems, including hydrogen, and maintaining reserves.',
      'https://le.utah.gov/~2021/bills/static/HB0388.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2021-03-22T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2021/bills/static/HB0388.html', 'Governor Signed · 2021-03-22 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2023GS H.B. 389 · Electrical Power Delivery Quality Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 389' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2023GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 389', 'Electrical Power Delivery Quality Amendments',
      'Electrical Power Delivery Quality Amendments',
      'Requires certain electric utilities to prepare an electrical power delivery quality plan.',
      'enacted', 'https://le.utah.gov/~2023/bills/static/HB0389.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2023GS', 'utahBill', 'HB0389',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2023/bills/static/HB0389.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'grid_reliability') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'grid_reliability', 60, true, 'yea_supports',
      'Section 1. Requires certain electric utility companies to prepare an electrical power delivery quality plan.',
      'https://le.utah.gov/~2023/bills/static/HB0389.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2023-03-14T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2023/bills/static/HB0389.html', 'Governor Signed · 2023-03-14 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2023GS H.B. 425 · Energy Security Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 425' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2023GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 425', 'Energy Security Amendments',
      'Energy Security Amendments',
      'Requires notice before disposal of a project entity asset or decommissioning of a coal-powered generation facility.',
      'enacted', 'https://le.utah.gov/~2023/bills/static/HB0425.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2023GS', 'utahBill', 'HB0425',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2023/bills/static/HB0425.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'grid_reliability') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'grid_reliability', 60, true, 'yea_supports',
      'Section 1. Requires a project entity to give 180 days notice before decommissioning a coal-powered electrical generation facility.',
      'https://le.utah.gov/~2023/bills/static/HB0425.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'energy_production', 55, false, 'yea_supports',
      'Section 1. Requires notice before the decommissioning of a coal-powered electrical generation facility and a study of the project entity.',
      'https://le.utah.gov/~2023/bills/static/HB0425.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2023-03-14T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2023/bills/static/HB0425.html', 'Governor Signed · 2023-03-14 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2023GS H.B. 426 · Statewide Energy Policy Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 426' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2023GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 426', 'Statewide Energy Policy Amendments',
      'Statewide Energy Policy Amendments',
      'Requires a strategic energy plan and creates the Utah Energy Research Grant Program.',
      'enacted', 'https://le.utah.gov/~2023/bills/static/HB0426.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2023GS', 'utahBill', 'HB0426',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2023/bills/static/HB0426.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'energy_production', 50, true, 'yea_supports',
      'Section 1. Requires the Office of Energy Development to prepare a strategic energy plan and creates the Utah Energy Research Grant Program.',
      'https://le.utah.gov/~2023/bills/static/HB0426.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2023-03-14T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2023/bills/static/HB0426.html', 'Governor Signed · 2023-03-14 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2024GS H.B. 124 · Energy Infrastructure Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 124' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2024GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 124', 'Energy Infrastructure Amendments',
      'Energy Infrastructure Amendments',
      'Modifies the high cost infrastructure development tax credit, including credits for certain emissions reduction and mineral processing projects.',
      'enacted', 'https://le.utah.gov/~2024/bills/static/HB0124.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2024GS', 'utahBill', 'HB0124',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2024/bills/static/HB0124.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'energy_production', 55, true, 'yea_supports',
      'Section 1. Modifies qualifications for the high cost infrastructure development tax credit and provides credits for certain energy infrastructure projects.',
      'https://le.utah.gov/~2024/bills/static/HB0124.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2024-03-12T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2024/bills/static/HB0124.html', 'Governor Signed · 2024-03-12 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2024GS H.B. 410 · Utah San Rafael State Energy Lab
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 410' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2024GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 410', 'Utah San Rafael State Energy Lab',
      'Utah San Rafael State Energy Lab',
      'Creates the Utah San Rafael Energy Lab and the Utah Energy Research Fund.',
      'enacted', 'https://le.utah.gov/~2024/bills/static/HB0410.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2024GS', 'utahBill', 'HB0410',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2024/bills/static/HB0410.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'energy_production', 55, true, 'yea_supports',
      'Section 1. Creates the Utah San Rafael Energy Lab and the Utah Energy Research Fund.',
      'https://le.utah.gov/~2024/bills/static/HB0410.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2024-03-21T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2024/bills/static/HB0410.html', 'Governor Signed · 2024-03-21 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2024GS S.B. 214 · Community Renewable Energy Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 214' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2024GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 214', 'Community Renewable Energy Amendments',
      'Community Renewable Energy Amendments',
      'Removes the requirement that a municipality or county adopt a resolution to achieve 100 percent renewable energy by 2030.',
      'enacted', 'https://le.utah.gov/~2024/bills/static/SB0214.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2024GS', 'utahBill', 'SB0214',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2024/bills/static/SB0214.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'enviro_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'enviro_energy', 55, true, 'yea_supports',
      'Section 1. Removes the provision requiring a municipality or county to adopt a resolution to achieve 100 percent renewable energy by 2030.',
      'https://le.utah.gov/~2024/bills/static/SB0214.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2024-03-13T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2024/bills/static/SB0214.html', 'Governor Signed · 2024-03-13 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2025GS H.B. 249 · Nuclear Power Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 249' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2025GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 249', 'Nuclear Power Amendments',
      'Nuclear Power Amendments',
      'Creates the Nuclear Energy Consortium and the Utah Energy Council and a process for electrical energy development zones.',
      'enacted', 'https://le.utah.gov/~2025/bills/static/HB0249.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2025GS', 'utahBill', 'HB0249',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2025/bills/static/HB0249.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'nuclear_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'nuclear_power', 70, true, 'yea_supports',
      'Section 1. Creates the Nuclear Energy Consortium within the Office of Energy Development to advance nuclear energy development.',
      'https://le.utah.gov/~2025/bills/static/HB0249.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'energy_production', 60, false, 'yea_supports',
      'Section 1. Creates the Utah Energy Council and a process for designating electrical energy development zones and an investment fund.',
      'https://le.utah.gov/~2025/bills/static/HB0249.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2025-03-26T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2025/bills/static/HB0249.html', 'Governor Signed · 2025-03-26 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2025GS H.B. 340 · Solar Power Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 340' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2025GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 340', 'Solar Power Amendments',
      'Solar Power Amendments',
      'Exempts portable solar generation devices from interconnection requirements and sets safety requirements.',
      'enacted', 'https://le.utah.gov/~2025/bills/static/HB0340.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2025GS', 'utahBill', 'HB0340',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2025/bills/static/HB0340.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'enviro_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'enviro_energy', 50, true, 'yea_supports',
      'Section 1. Creates exemptions from interconnection requirements for portable solar generation devices.',
      'https://le.utah.gov/~2025/bills/static/HB0340.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2025-03-25T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2025/bills/static/HB0340.html', 'Governor Signed · 2025-03-25 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2026GS H.B. 78 · Nuclear Regulatory Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 78' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 78', 'Nuclear Regulatory Amendments',
      'Nuclear Regulatory Amendments',
      'Creates the Nuclear Energy Regulatory Office and directs pursuit of expanded Agreement State status for nuclear regulation.',
      'enacted', 'https://le.utah.gov/~2026/bills/static/HB0078.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2026GS', 'utahBill', 'HB0078',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2026/bills/static/HB0078.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'nuclear_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'nuclear_power', 65, true, 'yea_supports',
      'Section 1. Establishes the Nuclear Energy Regulatory Office and directs the division to pursue expanded Agreement State status for nuclear energy licensing.',
      'https://le.utah.gov/~2026/bills/static/HB0078.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2026-03-25T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2026/bills/static/HB0078.html', 'Governor Signed · 2026-03-25 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2026GS H.B. 238 · Utah Energy Generation and Transmission Planning
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 238' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 238', 'Utah Energy Generation and Transmission Planning',
      'Utah Energy Generation and Transmission Planning',
      'Requires the commission to participate in regional transmission organizations where Utah utilities are members.',
      'enacted', 'https://le.utah.gov/~2026/bills/static/HB0238.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2026GS', 'utahBill', 'HB0238',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2026/bills/static/HB0238.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'grid_reliability') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'grid_reliability', 55, true, 'yea_supports',
      'Section 1. Requires the Public Service Commission to participate in regional transmission organizations and independent system operators where Utah utilities are members.',
      'https://le.utah.gov/~2026/bills/static/HB0238.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2026-03-25T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2026/bills/static/HB0238.html', 'Governor Signed · 2026-03-25 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2026GS S.B. 135 · Nuclear Reprocessing Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 135' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 135', 'Nuclear Reprocessing Amendments',
      'Nuclear Reprocessing Amendments',
      'Authorizes the Office of Energy Development to coordinate nuclear fuel recycling facility development.',
      'enacted', 'https://le.utah.gov/~2026/bills/static/SB0135.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2026GS', 'utahBill', 'SB0135',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2026/bills/static/SB0135.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'nuclear_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'nuclear_power', 60, true, 'yea_supports',
      'Section 1. Authorizes the Office of Energy Development to coordinate development of nuclear fuel recycling facilities in the state.',
      'https://le.utah.gov/~2026/bills/static/SB0135.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'nuclear_waste_storage') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'nuclear_waste_storage', 50, false, 'yea_supports',
      'Section 1. Authorizes coordination and preliminary assessments for nuclear fuel recycling facility development.',
      'https://le.utah.gov/~2026/bills/static/SB0135.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_growth', 45, false, 'yea_supports',
      'Section 1. Requires an analysis of provisions that would inhibit a nuclear campus, including barriers to co-locating data centers with nuclear power generation.',
      'https://le.utah.gov/~2026/bills/static/SB0135.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2026-03-25T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2026/bills/static/SB0135.html', 'Governor Signed · 2026-03-25 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2026GS H.B. 514 · Utah Energy Council Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 514' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 514', 'Utah Energy Council Amendments',
      'Utah Energy Council Amendments',
      'Creates the Utah Energy Infrastructure Service District, which may acquire water rights for energy infrastructure facilities.',
      'enacted', 'https://le.utah.gov/~2026/bills/static/HB0514.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2026GS', 'utahBill', 'HB0514',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2026/bills/static/HB0514.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'energy_production', 65, true, 'yea_supports',
      'Section 1. Creates the Utah Energy Infrastructure Service District and authorizes it to acquire, own, and operate energy infrastructure facilities.',
      'https://le.utah.gov/~2026/bills/static/HB0514.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 55, false, 'yea_opposes',
      'Section 1. Authorizes the district to acquire water rights necessary or convenient to the ownership or operation of energy infrastructure facilities, with no limit on depletion.',
      'https://le.utah.gov/~2026/bills/static/HB0514.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2026-03-26T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2026/bills/static/HB0514.html', 'Governor Signed · 2026-03-26 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

