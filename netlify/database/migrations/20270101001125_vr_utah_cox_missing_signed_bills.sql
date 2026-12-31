-- Cox signed Utah bills missing from his voting record, plus two water mapping fixes.
-- Sources: enrolled text on le.utah.gov and the bill status "Governor Signed" action.
-- pack-generation: derived

-- 2026GS H.B. 392 is a district-court procedure bill. Its enrolled text never mentions
-- water or the Great Salt Lake. The water mapping rested on a later lawsuit use, not the text.
DELETE FROM vr_measure_issues
 WHERE issue_key = 'water'
   AND measure_id IN (
     SELECT id FROM vr_measures
      WHERE number = 'H.B. 392' AND chamber = 'utah house'
        AND external_ids->>'utahSession' = '2026GS'
   );

-- 2025GS H.B. 285 consolidates water-infrastructure funds and requires capital plans.
-- The enrolled text does not divert Bear River water or cut conservation. Restore yea_supports.
UPDATE vr_measure_issues
   SET support_meaning = 'yea_supports',
       rationale = 'Section 11 enacts Utah Code 73-10g-502.5 requiring capital asset management and reserve funding analysis for public water systems. The enrolled text does not authorize a Bear River diversion or reduce conservation.'
 WHERE issue_key = 'water'
   AND measure_id IN (
     SELECT id FROM vr_measures
      WHERE number = 'H.B. 285' AND chamber = 'utah house'
        AND external_ids->>'utahSession' = '2025GS'
   );

-- Lake-specific bills already on water: add great_salt_lake directly.
INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
SELECT m.id, 'great_salt_lake', 80, false, 'yea_supports', v.rationale, m.source_url
  FROM vr_measures m
  JOIN (VALUES
    ('H.B. 446', 'utah house', '2025GS', 'Section 6 amends Utah Code 73-32-202, updating Great Salt Lake Commissioner duties, berm rules, and tools to manage lake levels and salinity.'),
    ('H.B. 453', 'utah house', '2024GS', 'Section 11 enacts the Great Salt Lake Preservation Act, tightening water limits on mineral extraction and shepherding saved water for the lake.'),
    ('H.B. 491', 'utah house', '2023GS', 'Section 11 enacts the Great Salt Lake Commissioner Act to coordinate lake-level recovery and water conservation.'),
    ('H.B. 349', 'utah house', '2023GS', 'Section 4 prohibits approval of water reuse projects that diminish flows to the Great Salt Lake unless narrow exceptions are met.')
  ) AS v(number, chamber, session, rationale)
    ON m.number = v.number AND m.chamber = v.chamber AND m.external_ids->>'utahSession' = v.session
 WHERE NOT EXISTS (
   SELECT 1 FROM vr_measure_issues i WHERE i.measure_id = m.id AND i.issue_key = 'great_salt_lake'
 );

-- 2025GS S.B. 132 · Electric Utility Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 132' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2025GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 132', 'Electric Utility Amendments',
      'Electric Utility Amendments',
      'Sets rules for electric service to large loads and requires the large load customer to pay the incremental costs of that service.',
      'enacted', 'https://le.utah.gov/~2025/bills/static/SB0132.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2025GS', 'utahBill', 'SB0132',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2025/bills/static/SB0132.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 80, true, 'yea_supports',
      'Sections 5 and 6 require large load contracts to allocate all large load incremental costs to the large load customer, so other customers do not pay them.',
      'https://le.utah.gov/~2025/bills/static/SB0132.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_growth', 60, false, 'yea_supports',
      'The bill creates a separate process for utilities and private generators to serve large load customers, including closed private generation systems of at least 100 megawatts.',
      'https://le.utah.gov/~2025/bills/static/SB0132.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2025-03-25T00:00:00-06:00'::timestamptz, 'https://le.utah.gov/~2025/bills/static/SB0132.html', 'Governor Signed · 2025-03-25 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2026GS H.B. 76 · Data Center Water Transparency Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 76' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 76', 'Data Center Water Transparency Amendments',
      'Data Center Water Transparency Amendments',
      'Requires large data centers to report water withdrawals before construction and each year, and requires notice to the water provider.',
      'enacted', 'https://le.utah.gov/~2026/bills/static/HB0076.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2026GS', 'utahBill', 'HB0076',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2026/bills/static/HB0076.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 80, true, 'yea_supports',
      'Requires operators of new large data centers to report water withdrawals before construction and yearly, and the state to publish them.',
      'https://le.utah.gov/~2026/bills/static/HB0076.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 70, false, 'yea_supports',
      'Requires each new data center using 75 acre-feet a year or more to notify its water provider of anticipated consumption before building.',
      'https://le.utah.gov/~2026/bills/static/HB0076.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2026-03-23T00:00:00-06:00'::timestamptz, 'https://le.utah.gov/~2026/bills/static/HB0076.html', 'Governor Signed · 2026-03-23 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2026GS H.B. 507 · State Coordination of Regional and Local Economic Development Projects Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 507' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 507', 'State Coordination of Regional and Local Economic Development Projects Amendments',
      'State Coordination of Regional and Local Economic Development Projects Amendments',
      'Bars many local tax incentives for large load data centers, allows a county energy excise tax on large loads, and limits some incentives for developments using more than 200,000 gallons of potable water a day.',
      'enacted', 'https://le.utah.gov/~2026/bills/static/HB0507.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2026GS', 'utahBill', 'HB0507',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2026/bills/static/HB0507.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 60, false, 'yea_supports',
      'Bars use of property tax differential as a recruitment incentive for new or expanded commercial or industrial development that will consume more than 200,000 gallons of potable water per day.',
      'https://le.utah.gov/~2026/bills/static/HB0507.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 60, false, 'yea_supports',
      'The same potable-water limit on recruitment incentives covers large water users, including large load data centers.',
      'https://le.utah.gov/~2026/bills/static/HB0507.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2026-03-25T00:00:00-06:00'::timestamptz, 'https://le.utah.gov/~2026/bills/static/HB0507.html', 'Governor Signed · 2026-03-25 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2026GS H.B. 247 · Great Salt Lake Related Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 247' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 247', 'Great Salt Lake Related Amendments',
      'Great Salt Lake Related Amendments',
      'Moves brine shrimp royalty revenue to the Sovereign Lands Management Account and directs part of it to lease water for the Great Salt Lake or to benefit brine shrimp.',
      'enacted', 'https://le.utah.gov/~2026/bills/static/HB0247.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2026GS', 'utahBill', 'HB0247',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2026/bills/static/HB0247.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', 80, true, 'yea_supports',
      'Section 5 directs brine shrimp royalty deposits, after July 1, 2026, to lease a water right for water to be deposited into the Great Salt Lake or to benefit the lake brine shrimp population.',
      'https://le.utah.gov/~2026/bills/static/HB0247.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 65, false, 'yea_supports',
      'Section 5 sends part of the royalty money to leasing a water right for water to be deposited into the Great Salt Lake.',
      'https://le.utah.gov/~2026/bills/static/HB0247.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2026-03-25T00:00:00-06:00'::timestamptz, 'https://le.utah.gov/~2026/bills/static/HB0247.html', 'Governor Signed · 2026-03-25 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2026GS H.B. 296 · Water Commitment Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 296' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 296', 'Water Commitment Amendments',
      'Water Commitment Amendments',
      'Lets a water provider count a commitment of available water to uses on the Great Salt Lake in its water conservation plan.',
      'enacted', 'https://le.utah.gov/~2026/bills/static/HB0296.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2026GS', 'utahBill', 'HB0296',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2026/bills/static/HB0296.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', 80, true, 'yea_supports',
      'Permits a commitment of available water to uses on the Great Salt Lake to be included in a water conservation plan.',
      'https://le.utah.gov/~2026/bills/static/HB0296.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 65, false, 'yea_supports',
      'Permits a commitment of available water to uses on the Great Salt Lake to be included in a water conservation plan.',
      'https://le.utah.gov/~2026/bills/static/HB0296.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2026-03-25T00:00:00-06:00'::timestamptz, 'https://le.utah.gov/~2026/bills/static/HB0296.html', 'Governor Signed · 2026-03-25 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2026GS H.B. 410 · Water Leasing Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 410' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 410', 'Water Leasing Amendments',
      'Water Leasing Amendments',
      'Creates the Great Salt Lake Preservation Program and directs the Great Salt Lake commissioner to facilitate leasing water for the lake.',
      'enacted', 'https://le.utah.gov/~2026/bills/static/HB0410.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2026GS', 'utahBill', 'HB0410',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2026/bills/static/HB0410.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', 85, true, 'yea_supports',
      'Creates the Great Salt Lake Preservation Program and board, and directs the Great Salt Lake commissioner to facilitate leasing of water for the Great Salt Lake.',
      'https://le.utah.gov/~2026/bills/static/HB0410.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 70, false, 'yea_supports',
      'Establishes a leasing process so water can be leased for the Great Salt Lake, and keeps program appropriations nonlapsing.',
      'https://le.utah.gov/~2026/bills/static/HB0410.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2026-03-23T00:00:00-06:00'::timestamptz, 'https://le.utah.gov/~2026/bills/static/HB0410.html', 'Governor Signed · 2026-03-23 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2026GS S.B. 252 · Water Usage at State-owned Facilities Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 252' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 252', 'Water Usage at State-owned Facilities Amendments',
      'Water Usage at State-owned Facilities Amendments',
      'Requires state agencies to reduce outdoor water use, audit irrigation, and use low-water turf when replacing lawn.',
      'enacted', 'https://le.utah.gov/~2026/bills/static/SB0252.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2026GS', 'utahBill', 'SB0252',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2026/bills/static/SB0252.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 75, true, 'yea_supports',
      'Requires a state agency to reduce outdoor water use, audit and repair irrigation, and select low-water turf grass when replacing or installing lawn.',
      'https://le.utah.gov/~2026/bills/static/SB0252.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2026-03-26T00:00:00-06:00'::timestamptz, 'https://le.utah.gov/~2026/bills/static/SB0252.html', 'Governor Signed · 2026-03-26 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2026GS S.B. 46 · Water Wise Landscaping Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 46' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 46', 'Water Wise Landscaping Amendments',
      'Water Wise Landscaping Amendments',
      'Requires state facilities to reduce outdoor water use and use water wise landscaping.',
      'enacted', 'https://le.utah.gov/~2026/bills/static/SB0046.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2026GS', 'utahBill', 'SB0046',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2026/bills/static/SB0046.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 75, true, 'yea_supports',
      'Requires state agencies to reduce outdoor water use and requires new or reconstructed state facilities to use water wise landscaping.',
      'https://le.utah.gov/~2026/bills/static/SB0046.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2026-03-24T00:00:00-06:00'::timestamptz, 'https://le.utah.gov/~2026/bills/static/SB0046.html', 'Governor Signed · 2026-03-24 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2026GS H.B. 187 · Water Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 187' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 187', 'Water Amendments',
      'Water Amendments',
      'Exempts certain lower-basin conservancy district rights from forfeiture for nonuse and prohibits certain instream-flow change applications in the lower basin.',
      'enacted', 'https://le.utah.gov/~2026/bills/static/HB0187.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2026GS', 'utahBill', 'HB0187',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2026/bills/static/HB0187.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 70, true, 'yea_opposes',
      'Section 2 prohibits certain instream-flow change applications when the diversion point is in the lower basin, and the bill exempts certain lower-basin conservancy district rights from forfeiture for nonuse.',
      'https://le.utah.gov/~2026/bills/static/HB0187.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2026-03-25T00:00:00-06:00'::timestamptz, 'https://le.utah.gov/~2026/bills/static/HB0187.html', 'Governor Signed · 2026-03-25 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2026GS H.B. 348 · Dedicated Water Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 348' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 348', 'Dedicated Water Amendments',
      'Dedicated Water Amendments',
      'Sets the filing and approval process for dedicated water applications for instream flow or use on sovereign lands.',
      'enacted', 'https://le.utah.gov/~2026/bills/static/HB0348.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2026GS', 'utahBill', 'HB0348',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2026/bills/static/HB0348.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 70, true, 'yea_supports',
      'Provides for filing and approval of a dedicated water application for an instream flow or a use on sovereign lands.',
      'https://le.utah.gov/~2026/bills/static/HB0348.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2026-03-23T00:00:00-06:00'::timestamptz, 'https://le.utah.gov/~2026/bills/static/HB0348.html', 'Governor Signed · 2026-03-23 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;

-- 2025S1 H.B. 1001 · Great Salt Lake Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 1001' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2025S1' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 1001', 'Great Salt Lake Amendments',
      'Great Salt Lake Amendments',
      'Modifies provisions related to management of berms on the Great Salt Lake.',
      'enacted', 'https://le.utah.gov/~2025S1/bills/static/HB1001.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2025S1', 'utahBill', 'HB1001',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2025S1/bills/static/HB1001.html'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', 75, true, 'yea_supports',
      'Modifies Division of Forestry, Fire, and State Lands responsibilities for managing Great Salt Lake berms.',
      'https://le.utah.gov/~2025S1/bills/static/HB1001.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 60, false, 'yea_supports',
      'Modifies management of Great Salt Lake berms, which separate parts of the lake and affect lake levels and salinity.',
      'https://le.utah.gov/~2025S1/bills/static/HB1001.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  SELECT m_id, 'cox', 'gov_signed', true, '2025-10-14T00:00:00-06:00'::timestamptz, 'https://le.utah.gov/~2025S1/bills/static/HB1001.html', 'Governor Signed · 2025-10-14 · le.utah.gov bill status action history'
  WHERE NOT EXISTS (SELECT 1 FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'gov_signed');
END $$;
