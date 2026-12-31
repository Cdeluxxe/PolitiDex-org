-- 2023GS H.B. 513 already had a water mapping whose rationale had no section citation.
-- Replace that row. Do not add a second water mapping.
-- pack-generation: derived — the fingerprint moves with these rows;
--   confirm with scripts/test-vr-pack-key-version.mjs after the wave lands.

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 513' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2023GS' LIMIT 1;
  IF m_id IS NOT NULL THEN
    DELETE FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water';
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 60, false, 'yea_supports',
      'Section 2. Sections 2 and 3 send specified Great Salt Lake mineral royalties to the Great Salt Lake Account to manage the water levels of the Great Salt Lake.',
      'https://le.utah.gov/~2023/bills/static/HB0513.html');
  END IF;
END $$;
