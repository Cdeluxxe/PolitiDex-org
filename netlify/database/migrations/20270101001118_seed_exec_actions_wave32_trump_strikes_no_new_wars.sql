-- Wave 32: Trump military strikes mapped against no_new_wars (December 2026).
-- Curated source of truth: db/exec-action-seed.json. Additive and idempotent.
-- Adds a secondary no_new_wars mapping to the June 23, 2025 Iran letter and four
-- new rows: Yemen, the Caribbean boat strikes, Venezuela and Cuba. No weight.

DO $$
DECLARE
  m_id integer;
  pos integer;
  u text;
BEGIN
  u := 'https://www.govinfo.gov/content/pkg/DCPD-202500715/html/DCPD-202500715.htm';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Letter, DCPD-202500715' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'no_new_wars') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'no_new_wars', false, 'yea_opposes', 'The letter states that “on the night of June 21, 2025, at my direction, United States forces conducted a precision strike against three nuclear facilities in Iran.” Mapped opposes on no_new_wars because ordering a strike on another country''s territory is a new use of military force.', u);
    END IF;
  END IF;

  m_id := NULL; pos := NULL;
  u := 'https://www.govinfo.gov/content/pkg/DCPD-202500505/html/DCPD-202500505.htm';
  SELECT id INTO m_id FROM vr_measures WHERE measure_type = 'memorandum' AND chamber = 'executive' AND number = 'Presidential Letter, DCPD-202500505' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Letter, DCPD-202500505',
       'Letter to Congressional Leaders on United States Military Operations in Yemen',
       'War Powers report on the March 2025 strikes in Yemen',
       'Launched large-scale airstrikes on Houthi targets in Yemen in March 2025 and sent more combat forces to the Middle East.',
       NULL, TIMESTAMPTZ '2025-03-28T00:00:00Z', NULL, 'enacted',
       u, 'GovInfo — Daily Compilation of Presidential Documents, DCPD-202500505 (letter of March 28, 2025)',
       '{"dcpdNumber":"DCPD-202500505"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'no_new_wars') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'no_new_wars', true, 'yea_opposes', 'The letter states that “at my direction, forces under United States Central Command have commenced large-scale strikes in Houthi-controlled areas of Yemen” and that “We will continue these decisive military operations until the Houthi threat … has abated.” Mapped opposes on no_new_wars because it opened an open-ended military campaign.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-28T00:00:00Z', u, 'Directed the military action reported on 2025-03-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'published_dcpd', TIMESTAMPTZ '2025-03-28T00:00:00Z', 'Published by the Office of the Federal Register (GPO) in the Daily Compilation of Presidential Documents', 'GovInfo — Daily Compilation of Presidential Documents, DCPD-202500505 (letter of March 28, 2025)', u, 'Published in the Daily Compilation of Presidential Documents as DCPD-202500505, under the date March 28, 2025. A letter to congressional leaders is not published in the Federal Register, so there is no register disposition record for it; this records that it was published and does not say anything it reported remains in effect. This is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'published_dcpd' AND effective_at = TIMESTAMPTZ '2025-03-28T00:00:00Z');
  END IF;

  m_id := NULL; pos := NULL;
  u := 'https://www.govinfo.gov/content/pkg/CDOC-119hdoc92/html/CDOC-119hdoc92.htm';
  SELECT id INTO m_id FROM vr_measures WHERE measure_type = 'memorandum' AND chamber = 'executive' AND number = 'Presidential Letter, CDOC-119hdoc92' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Letter, CDOC-119hdoc92',
       'Letter Informing Congress of Military Action Taken on September 2, 2025, in the Caribbean Sea',
       'War Powers report on the September 2, 2025 Caribbean boat strike',
       'Struck a boat in international waters in the Caribbean on September 2, 2025, starting a military campaign against alleged drug traffickers with no set end.',
       NULL, TIMESTAMPTZ '2025-09-04T00:00:00Z', NULL, 'enacted',
       u, 'GovInfo — House Document 119-92 (letter of September 4, 2025)',
       '{"cdocNumber":"CDOC-119hdoc92"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'no_new_wars') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'no_new_wars', true, 'yea_opposes', 'The letter states that “at my direction, on September 2, 2025, United States forces struck a vessel at a location beyond the territorial seas of any nation” and that “It is not possible at this time to know the full scope and duration of military operations that will be necessary.” Mapped opposes on no_new_wars because it began an open-ended military campaign.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-09-04T00:00:00Z', u, 'Directed the military action reported on 2025-09-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'reported_action', TIMESTAMPTZ '2025-09-04T00:00:00Z', 'Printed by the U.S. Government Publishing Office as a House document', 'GovInfo — House Document 119-92 (letter of September 4, 2025)', u, 'The President''s War Powers letter of September 4, 2025, printed as House Document 119-92. This records that the military action was reported to Congress. This is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'reported_action' AND effective_at = TIMESTAMPTZ '2025-09-04T00:00:00Z');
  END IF;

  m_id := NULL; pos := NULL;
  u := 'https://www.govinfo.gov/content/pkg/CDOC-119hdoc124/html/CDOC-119hdoc124.htm';
  SELECT id INTO m_id FROM vr_measures WHERE measure_type = 'memorandum' AND chamber = 'executive' AND number = 'Presidential Letter, CDOC-119hdoc124' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Letter, CDOC-119hdoc124',
       'Letter Informing Congress of the Introduction of United States Armed Forces into Venezuela on January 3, 2026',
       'War Powers report on the January 3, 2026 operation in Venezuela',
       'Sent U.S. forces into Venezuela on January 3, 2026 to carry out strikes and seize Nicolás Maduro and his wife.',
       NULL, TIMESTAMPTZ '2026-01-05T00:00:00Z', NULL, 'enacted',
       u, 'GovInfo — House Document 119-124 (letter of January 5, 2026)',
       '{"cdocNumber":"CDOC-119hdoc124"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'no_new_wars') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'no_new_wars', true, 'yea_opposes', 'The letter states that “On January 3, 2026, at my direction, and pursuant to a request from the Attorney General of the United States, the Armed Forces of the United States conducted targeted and limited military strikes within the territory of the Bolivarian Republic of Venezuela.” Mapped opposes on no_new_wars because it sent U.S. forces into combat inside another country.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-01-05T00:00:00Z', u, 'Directed the military action reported on 2026-01-05. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'reported_action', TIMESTAMPTZ '2026-01-05T00:00:00Z', 'Printed by the U.S. Government Publishing Office as a House document', 'GovInfo — House Document 119-124 (letter of January 5, 2026)', u, 'The President''s War Powers letter of January 5, 2026, printed as House Document 119-124. This records that the military action was reported to Congress. This is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'reported_action' AND effective_at = TIMESTAMPTZ '2026-01-05T00:00:00Z');
  END IF;

  m_id := NULL; pos := NULL;
  u := 'https://truthsocial.com/@realDonaldTrump/117862674195337436';
  SELECT id INTO m_id FROM vr_measures WHERE measure_type = 'memorandum' AND chamber = 'executive' AND number = 'Presidential Statement, Truth Social 117862674195337436' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Statement, Truth Social 117862674195337436',
       'Statement on the United States Strike Against Cuba',
       'December 2026 strike on Cuba',
       'Struck Cuba in December 2026, targeting a military facility and naval shipyard in the Port of Havana that he said built attack drones.',
       NULL, TIMESTAMPTZ '2026-12-28T00:00:00Z', NULL, 'enacted',
       u, 'Truth Social — President Trump''s statement on the strike against Cuba, December 28, 2026',
       '{"truthSocialId":"117862674195337436"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'no_new_wars') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'no_new_wars', true, 'yea_opposes', 'The statement says “At my direction, the United States Military and the United States Southern Command have launched a precision strike against Cuba to eliminate its offensive drone and missile program” and “We have destroyed the Military Facility and Naval Shipyard in the Port of Havana.” Mapped opposes on no_new_wars because ordering a strike on another country''s territory is a new use of military force.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-12-28T00:00:00Z', u, 'Directed the military action reported on 2026-12-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'reported_action', TIMESTAMPTZ '2026-12-28T00:00:00Z', 'Announced by the President on his own Truth Social account', 'Truth Social — President Trump''s statement on the strike against Cuba, December 28, 2026', u, 'Announced by the President in a statement posted to his own account on December 28, 2026. This records that he reported ordering the strike; no War Powers letter for it is on file here. This is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'reported_action' AND effective_at = TIMESTAMPTZ '2026-12-28T00:00:00Z');
  END IF;
END $$;
