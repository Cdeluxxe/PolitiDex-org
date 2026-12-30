-- Wave 33: the 2026 war with Iran (Operation Epic Fury) mapped against no_new_wars,
-- separate from the June 2025 strike. Curated source: db/exec-action-seed.json. No weight.

DO $$
DECLARE
  m_id integer;
  pos integer;
  u text;
BEGIN
  u := 'https://www.govinfo.gov/content/pkg/CDOC-119hdoc139/pdf/CDOC-119hdoc139.pdf';
  SELECT id INTO m_id FROM vr_measures WHERE measure_type = 'memorandum' AND chamber = 'executive' AND number = 'Presidential Letter, CDOC-119hdoc139' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Letter, CDOC-119hdoc139',
       'Letter Informing Congress of Military Action Taken Against Iran on February 28, 2026 (Operation Epic Fury)',
       'War Powers report on the February 28, 2026 war with Iran',
       'Started a war with Iran on February 28, 2026, called Operation Epic Fury, striking missile sites, air defenses and military command targets across the country.',
       NULL, TIMESTAMPTZ '2026-03-02T00:00:00Z', NULL, 'enacted',
       u, 'GovInfo — House Document 119-139 (letter of March 2, 2026)',
       '{"cdocNumber":"CDOC-119hdoc139"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'no_new_wars') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'no_new_wars', true, 'yea_opposes', 'The letter states that “at my direction, on February 28, 2026, United States forces conducted precision strikes against numerous targets within Iran including ballistic missile sites, maritime mining capabilities, air defenses, and command and control capabilities” and that “it is not possible at this time to know the full scope and duration of military operations that may be necessary.” Announcing it the same day, he said “A short time ago, the United States military began major combat operations in Iran.” Mapped opposes on no_new_wars because it opened an open-ended military campaign. This is separate from the June 2025 strike on nuclear sites, which the letter names as Operation Midnight Hammer.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-03-02T00:00:00Z', u, 'Directed the military action reported on 2026-03-02. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'reported_action', TIMESTAMPTZ '2026-03-02T00:00:00Z', 'Printed by the U.S. Government Publishing Office as a House document', 'GovInfo — House Document 119-139 (letter of March 2, 2026)', u, 'The President''s War Powers letter of March 2, 2026, printed as House Document 119-139. This records that the military action was reported to Congress. This is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'reported_action' AND effective_at = TIMESTAMPTZ '2026-03-02T00:00:00Z');
  END IF;
END $$;

