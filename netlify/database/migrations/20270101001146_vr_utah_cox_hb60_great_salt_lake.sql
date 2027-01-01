-- 2026GS H.B. 60 changes the statewide review of applications to appropriate public water.
-- Those approval, protest, and judicial-review rules apply to new appropriations in the
-- Great Salt Lake basin, including applications that remain reviewable under the
-- exceptions in Proclamation 2022-01 and Proclamation 2026-01.
-- Direction matches water: opposes, because the bill narrows the grounds for rejecting
-- a new appropriation.
-- pack-generation: derived — the fingerprint moves with these rows;
--   confirm with scripts/test-vr-pack-key-version.mjs after the wave lands.

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 60' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake'
  ) THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', 60, false, 'yea_opposes',
      'Section 3. The bill narrows the public-welfare grounds, protests, and judicial review used to reject an application to appropriate public water. Those statewide rules govern new appropriations in the Great Salt Lake basin, including applications that can still be reviewed under the exceptions in the 2022 and 2026 basin proclamations.',
      'https://le.utah.gov/~2026/bills/static/HB0060.html');
  END IF;
END $$;
