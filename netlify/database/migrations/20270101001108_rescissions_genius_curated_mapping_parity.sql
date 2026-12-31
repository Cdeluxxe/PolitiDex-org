-- Preserve the live mappings for H.R. 4 and S. 1582, now also present in the curated executive-action data.
-- Insert only when missing; existing live rows and their rationale remain unchanged.
DO $$
DECLARE
  m_id integer;
BEGIN
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'senate' AND congress = 119 AND number = 'S. 1582' LIMIT 1;
  IF m_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tech_balance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale) VALUES (m_id, 'tech_balance', false, 'yea_supports', 'Balances digital-asset innovation against reserve, disclosure, and anti-money-laundering safeguards.');
  END IF;
  m_id := NULL;
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 4' LIMIT 1;
  IF m_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_services') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale) VALUES (m_id, 'gov_services', false, 'yea_opposes', 'Cancels funding for public-media and international programs; a Yea reduces those services.');
  END IF;
END $$;
