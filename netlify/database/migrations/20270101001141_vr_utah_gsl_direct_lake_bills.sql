-- Add great_salt_lake directly to lake-specific bills already mapped to water.
-- The earlier INSERT ... SELECT ... JOIN (VALUES ...) was not replayed into db/bill-docs.json.
-- pack-generation: derived

-- 2025GS H.B. 446
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 446' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2025GS' LIMIT 1;
  IF m_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', 80, false, 'yea_supports', 'Section 6 amends Utah Code 73-32-202, updating Great Salt Lake Commissioner duties, berm rules, and tools to manage lake levels and salinity.', 'https://le.utah.gov/~2025/bills/static/HB0446.html');
  END IF;
END $$;

-- 2024GS H.B. 453
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 453' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2024GS' LIMIT 1;
  IF m_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', 80, false, 'yea_supports', 'Section 11 enacts the Great Salt Lake Preservation Act, tightening water limits on mineral extraction and shepherding saved water for the lake.', 'https://le.utah.gov/~2024/bills/static/HB0453.html');
  END IF;
END $$;

-- 2023GS H.B. 491
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 491' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2023GS' LIMIT 1;
  IF m_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', 80, false, 'yea_supports', 'Section 11 enacts the Great Salt Lake Commissioner Act to coordinate lake-level recovery and water conservation.', 'https://le.utah.gov/~2023/bills/static/HB0491.html');
  END IF;
END $$;

-- 2023GS H.B. 349
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 349' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2023GS' LIMIT 1;
  IF m_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', 80, false, 'yea_supports', 'Section 4 prohibits approval of water reuse projects that diminish flows to the Great Salt Lake unless narrow exceptions are met.', 'https://le.utah.gov/~2023/bills/static/HB0349.html');
  END IF;
END $$;
