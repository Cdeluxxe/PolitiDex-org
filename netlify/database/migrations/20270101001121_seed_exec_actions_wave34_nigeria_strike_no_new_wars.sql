-- Wave 34: the December 25, 2025 Nigeria strike mapped against no_new_wars.
-- Curated source of truth: db/exec-action-seed.json. Additive and idempotent. No weight.

DO $$
DECLARE
  m_id integer;
  pos integer;
  u text;
BEGIN
  u := 'https://truthsocial.com/@realDonaldTrump/115782683955516402';
  SELECT id INTO m_id FROM vr_measures WHERE measure_type = 'memorandum' AND chamber = 'executive' AND number = 'Presidential Statement, Truth Social 115782683955516402' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Statement, Truth Social 115782683955516402',
       'Statement on the United States Strike Against ISIS in Nigeria',
       'December 25, 2025 strike in Nigeria',
       'Ordered U.S. strikes on ISIS targets in Sokoto State, northwest Nigeria, on December 25, 2025, carried out in coordination with Nigerian authorities.',
       NULL, TIMESTAMPTZ '2025-12-25T00:00:00Z', NULL, 'enacted',
       u, 'Truth Social — President Trump''s statement on the strike in Nigeria, December 25, 2025',
       '{"truthSocialId":"115782683955516402"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'no_new_wars') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'no_new_wars', true, 'yea_opposes', 'The statement says “Tonight, at my direction as Commander in Chief, the United States launched a powerful and deadly strike against ISIS Terrorist Scum in Northwest Nigeria.” U.S. Africa Command said it “conducted strikes against ISIS terrorists in Nigeria on Dec. 25, 2025, in Sokoto State” at the direction of the President and “in coordination with Nigerian authorities” (https://www.africom.mil/pressrelease/36158/us-africa-command-conducts-strike-against-isis-in-nigeria). Mapped opposes on no_new_wars because it opened U.S. strikes in another country.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-12-25T00:00:00Z', u, 'Directed the military action reported on 2025-12-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'reported_action', TIMESTAMPTZ '2025-12-25T00:00:00Z', 'Announced by the President on his own Truth Social account', 'Truth Social — President Trump''s statement on the strike in Nigeria, December 25, 2025', u, 'Announced by the President in a statement posted to his own account on December 25, 2025. This records that he reported ordering the strike; no War Powers letter for it is on file here. This is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'reported_action' AND effective_at = TIMESTAMPTZ '2025-12-25T00:00:00Z');
  END IF;
END $$;
