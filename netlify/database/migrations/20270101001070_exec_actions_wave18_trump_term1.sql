-- -----------------------------------------------------------------------------
-- Executive Enactment Record - wave 18: President Donald Trump Term 1
--    (2017-2021) backfill - 31 first-term executive orders, memoranda
--    and proclamations from the Federal Register.
-- -----------------------------------------------------------------------------
-- Rolls forward from seed waves 1 through 17. Changes NO schema and edits no
-- applied migration: it inserts into vr_measures, vr_measure_issues, vr_positions
-- and vr_exec_action_status only, every insert is guarded, and re-applying is a
-- no-op.
--
-- Curated source of truth: db/exec-action-seed.json. scripts/test-exec-seed.mjs
-- reads waves 1 through 18 together and asserts that every citation, date and
-- issue key in that file appears in one of them.
--
-- Numbers, signing dates, publication dates, citations, URLs and disposition
-- notes are the Federal Register document records (API listing of Donald Trump
-- Term 45 presidential documents, 2017-01-20 to 2021-01-20).
--
-- pack-generation: derived - vr_measure_issues rows below are guarded by a
--   NOT EXISTS check on (measure_id, issue_key) so a re-run is a no-op.
--
-- APPEND-ONLY
-- No UPDATE, no DELETE, no ALTER.
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  m_executive_order_13771 integer;
  m_executive_order_13768 integer;
  m_executive_order_13795 integer;
  m_executive_order_13798 integer;
  m_executive_order_13793 integer;
  m_executive_order_13784 integer;
  m_presidential_memorandum_82_fr_50305 integer;
  m_executive_order_13766 integer;
  m_executive_order_13807 integer;
  m_executive_order_13821 integer;
  m_executive_order_13810 integer;
  m_executive_order_13846 integer;
  m_executive_order_13848 integer;
  m_executive_order_13847 integer;
  m_executive_order_13859 integer;
  m_executive_order_13868 integer;
  m_executive_order_13878 integer;
  m_executive_order_13890 integer;
  m_executive_order_13925 integer;
  m_executive_order_13929 integer;
  m_executive_order_13937 integer;
  m_executive_order_13942 integer;
  m_executive_order_13971 integer;
  m_executive_order_13969 integer;
  m_presidential_memorandum_82_fr_8493 integer;
  m_presidential_memorandum_82_fr_8663 integer;
  m_presidential_memorandum_82_fr_8497 integer;
  m_presidential_memorandum_83_fr_13099 integer;
  m_presidential_memorandum_83_fr_16179 integer;
  m_presidential_memorandum_82_fr_39007 integer;
  m_proclamation_9844 integer;
  pos            integer;
  u              text;
  us             text;
BEGIN

  -- -----------------------------------------------------------------------------
  -- 1. Executive Order 13771 - Reducing Regulation and Controlling Regulatory Costs
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/02/03/2017-02451/reducing-regulation-and-controlling-regulatory-costs';
  us := 'https://www.federalregister.gov/documents/2017/02/03/2017-02451/reducing-regulation-and-controlling-regulatory-costs';

  SELECT id INTO m_executive_order_13771
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13771'
   LIMIT 1;

  IF m_executive_order_13771 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13771',
       'Reducing Regulation and Controlling Regulatory Costs',
       'Reducing Regulation and Controlling Regulatory Costs',
       'Signed 2017-01-30 and published at 82 FR 9339 on 2017-02-03. Ordered that for every one new regulation issued, at least two prior regulations be identified for elimination, and capped the cost of new regulations.',
       NULL, TIMESTAMPTZ '2017-01-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder":"13771","frCitation":"82 FR 9339","frDocumentNumber":"2017-02451"}'::jsonb)
    RETURNING id INTO m_executive_order_13771;
    RAISE NOTICE 'created vr_measures Executive Order 13771 as id %', m_executive_order_13771;
  END IF;

  IF m_executive_order_13771 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13771 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13771, 'gov_regulation', 90, true, 'yea_supports',
         'Section 1 states that ''for every one new regulation issued, at least two prior regulations be identified for elimination''. Section 2(a) directs that whenever an agency promulgates a new regulation, ''it shall identify at least two existing regulations to be repealed.'' That is the two-for-one deregulation rule this key records.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13771, 'trump', 'issued', true, TIMESTAMPTZ '2017-01-30T00:00:00Z', u,
       'Signed Executive Order 13771 on 2017-01-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13771 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-02-03T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Executive Order 13771 document record',
             us,
             'Signed January 30, 2017 and published February 3, 2017 at 82 FR 9339. The register''s record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-02-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 2. Executive Order 13768 - Enhancing Public Safety in the Interior of the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/01/30/2017-02102/enhancing-public-safety-in-the-interior-of-the-united-states';
  us := 'https://www.federalregister.gov/documents/2017/01/30/2017-02102/enhancing-public-safety-in-the-interior-of-the-united-states';

  SELECT id INTO m_executive_order_13768
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13768'
   LIMIT 1;

  IF m_executive_order_13768 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13768',
       'Enhancing Public Safety in the Interior of the United States',
       'Enhancing Public Safety in the Interior of the United States',
       'Signed 2017-01-25 and published at 82 FR 8799 on 2017-01-30. Directed that jurisdictions that do not comply with federal immigration law not receive federal funds, except as mandated by law, and widened interior immigration enforcement.',
       NULL, TIMESTAMPTZ '2017-01-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder":"13768","frCitation":"82 FR 8799","frDocumentNumber":"2017-02102"}'::jsonb)
    RETURNING id INTO m_executive_order_13768;
    RAISE NOTICE 'created vr_measures Executive Order 13768 as id %', m_executive_order_13768;
  END IF;

  IF m_executive_order_13768 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13768 AND issue_key = 'sanctuary_cities') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13768, 'sanctuary_cities', 90, true, 'yea_supports',
         'Section 1 says ''Sanctuary jurisdictions across the United States willfully violate Federal law in an attempt to shield aliens from removal from the United States.'' Section 2(c) makes it policy to ''Ensure that jurisdictions that fail to comply with applicable Federal law do not receive Federal funds, except as mandated by law.'' Cutting funds to sanctuary jurisdictions is what this key records.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13768 AND issue_key = 'deportations') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13768, 'deportations', 60, false, 'yea_supports',
         'Section 2(a) makes it policy to ''Ensure the faithful execution of the immigration laws of the United States, including the INA, against all removable aliens.'' Enforcing removal against removable aliens is the interior-enforcement direction this key records.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13768, 'trump', 'issued', true, TIMESTAMPTZ '2017-01-25T00:00:00Z', u,
       'Signed Executive Order 13768 on 2017-01-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13768 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-01-30T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Executive Order 13768 document record',
             us,
             'Signed January 25, 2017 and published January 30, 2017 at 82 FR 8799. In force as published on the register''s own disposition record until the later revocation recorded in the next row. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-01-30T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-01-20T00:00:00Z',
             'Executive Order 13993 of January 20, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13768 document record, disposition notes',
             us,
             'The disposition note on the register''s own record for this document reads: ''Revoked by: EO 13993 of January 20, 2021''. The document no longer stands. Revocation by a later President is a presidential act, so this row is not a statement about any challenge to the document and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 3. Executive Order 13795 - Implementing an America-First Offshore Energy Strategy
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/05/03/2017-09087/implementing-an-america-first-offshore-energy-strategy';
  us := 'https://www.federalregister.gov/documents/2017/05/03/2017-09087/implementing-an-america-first-offshore-energy-strategy';

  SELECT id INTO m_executive_order_13795
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13795'
   LIMIT 1;

  IF m_executive_order_13795 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13795',
       'Implementing an America-First Offshore Energy Strategy',
       'Implementing an America-First Offshore Energy Strategy',
       'Signed 2017-04-28 and published at 82 FR 20815 on 2017-05-03. Made it policy to encourage energy exploration and production on the Outer Continental Shelf and directed a review of offshore leasing.',
       NULL, TIMESTAMPTZ '2017-04-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder":"13795","frCitation":"82 FR 20815","frDocumentNumber":"2017-09087"}'::jsonb)
    RETURNING id INTO m_executive_order_13795;
    RAISE NOTICE 'created vr_measures Executive Order 13795 as id %', m_executive_order_13795;
  END IF;

  IF m_executive_order_13795 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13795 AND issue_key = 'offshore_drilling') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13795, 'offshore_drilling', 90, true, 'yea_supports',
         'Section 2 states: ''It shall be the policy of the United States to encourage energy exploration and production, including on the Outer Continental Shelf.'' Opening more offshore waters to leasing and drilling is what this key records.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13795, 'trump', 'issued', true, TIMESTAMPTZ '2017-04-28T00:00:00Z', u,
       'Signed Executive Order 13795 on 2017-04-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13795 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-05-03T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Executive Order 13795 document record',
             us,
             'Signed April 28, 2017 and published May 3, 2017 at 82 FR 20815. In force as published on the register''s own disposition record until the later revocation recorded in the next row. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-05-03T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-01-20T00:00:00Z',
             'Executive Order 13990 of January 20, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13795 document record, disposition notes',
             us,
             'The disposition note on the register''s own record for this document reads: ''Revokes: EO 13754, December 9, 2016; Revoked by: EO 13990, January 20, 2021''. The document no longer stands. Revocation by a later President is a presidential act, so this row is not a statement about any challenge to the document and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 4. Executive Order 13798 - Promoting Free Speech and Religious Liberty
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/05/09/2017-09574/promoting-free-speech-and-religious-liberty';
  us := 'https://www.federalregister.gov/documents/2017/05/09/2017-09574/promoting-free-speech-and-religious-liberty';

  SELECT id INTO m_executive_order_13798
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13798'
   LIMIT 1;

  IF m_executive_order_13798 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13798',
       'Promoting Free Speech and Religious Liberty',
       'Promoting Free Speech and Religious Liberty',
       'Signed 2017-05-04 and published at 82 FR 21675 on 2017-05-09. Made it executive-branch policy to vigorously enforce federal protections for religious freedom.',
       NULL, TIMESTAMPTZ '2017-05-04T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder":"13798","frCitation":"82 FR 21675","frDocumentNumber":"2017-09574"}'::jsonb)
    RETURNING id INTO m_executive_order_13798;
    RAISE NOTICE 'created vr_measures Executive Order 13798 as id %', m_executive_order_13798;
  END IF;

  IF m_executive_order_13798 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13798 AND issue_key = 'religious_liberty') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13798, 'religious_liberty', 90, true, 'yea_supports',
         'Section 1 states: ''It shall be the policy of the executive branch to vigorously enforce Federal law''s robust protections for religious freedom.'' Section 2 directs agencies to respect and protect religious and political speech.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13798, 'trump', 'issued', true, TIMESTAMPTZ '2017-05-04T00:00:00Z', u,
       'Signed Executive Order 13798 on 2017-05-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13798 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-05-09T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Executive Order 13798 document record',
             us,
             'Signed May 4, 2017 and published May 9, 2017 at 82 FR 21675. The register''s record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-05-09T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 5. Executive Order 13793 - Improving Accountability and Whistleblower Protection at the Department of Veterans Affairs
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/05/02/2017-08990/improving-accountability-and-whistleblower-protection-at-the-department-of-veterans-affairs';
  us := 'https://www.federalregister.gov/documents/2017/05/02/2017-08990/improving-accountability-and-whistleblower-protection-at-the-department-of-veterans-affairs';

  SELECT id INTO m_executive_order_13793
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13793'
   LIMIT 1;

  IF m_executive_order_13793 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13793',
       'Improving Accountability and Whistleblower Protection at the Department of Veterans Affairs',
       'Improving Accountability and Whistleblower Protection at the Department of Veterans Affairs',
       'Signed 2017-04-27 and published at 82 FR 20539 on 2017-05-02. Directed the Department of Veterans Affairs to establish an Office of Accountability and Whistleblower Protection.',
       NULL, TIMESTAMPTZ '2017-04-27T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder":"13793","frCitation":"82 FR 20539","frDocumentNumber":"2017-08990"}'::jsonb)
    RETURNING id INTO m_executive_order_13793;
    RAISE NOTICE 'created vr_measures Executive Order 13793 as id %', m_executive_order_13793;
  END IF;

  IF m_executive_order_13793 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13793 AND issue_key = 'veterans') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13793, 'veterans', 90, true, 'yea_supports',
         'Section 1 says the order ''is intended to improve accountability and whistleblower protection at the Department of Veterans Affairs (VA)''. Section 2 directs the Secretary to establish that office. Accountability at the VA is part of taking care of veterans, which is what this key records.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13793, 'trump', 'issued', true, TIMESTAMPTZ '2017-04-27T00:00:00Z', u,
       'Signed Executive Order 13793 on 2017-04-27. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13793 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-05-02T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Executive Order 13793 document record',
             us,
             'Signed April 27, 2017 and published May 2, 2017 at 82 FR 20539. The register''s record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-05-02T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 6. Executive Order 13784 - Establishing the President's Commission on Combating Drug Addiction and the Opioid Crisis
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/04/03/2017-06716/establishing-the-presidents-commission-on-combating-drug-addiction-and-the-opioid-crisis';
  us := 'https://www.federalregister.gov/documents/2017/04/03/2017-06716/establishing-the-presidents-commission-on-combating-drug-addiction-and-the-opioid-crisis';

  SELECT id INTO m_executive_order_13784
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13784'
   LIMIT 1;

  IF m_executive_order_13784 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13784',
       'Establishing the President''s Commission on Combating Drug Addiction and the Opioid Crisis',
       'Establishing the President''s Commission on Combating Drug Addiction and the Opioid Crisis',
       'Signed 2017-03-29 and published at 82 FR 16283 on 2017-04-03. Established the President''s Commission on Combating Drug Addiction and the Opioid Crisis.',
       NULL, TIMESTAMPTZ '2017-03-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder":"13784","frCitation":"82 FR 16283","frDocumentNumber":"2017-06716"}'::jsonb)
    RETURNING id INTO m_executive_order_13784;
    RAISE NOTICE 'created vr_measures Executive Order 13784 as id %', m_executive_order_13784;
  END IF;

  IF m_executive_order_13784 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13784 AND issue_key = 'opioid_crisis') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13784, 'opioid_crisis', 90, true, 'yea_supports',
         'Section 1 states: ''It shall be the policy of the executive branch to combat the scourge of drug abuse, addiction, and overdose (drug addiction), including opioid abuse, addiction, and overdose (opioid crisis).'' Section 2 establishes the commission.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13784, 'trump', 'issued', true, TIMESTAMPTZ '2017-03-29T00:00:00Z', u,
       'Signed Executive Order 13784 on 2017-03-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13784 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-04-03T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Executive Order 13784 document record',
             us,
             'Signed March 29, 2017 and published April 3, 2017 at 82 FR 16283. The register''s record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-04-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 7. Presidential Memorandum, 82 FR 50305 - Combatting the National Drug Demand and Opioid Crisis
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/10/31/2017-23787/combatting-the-national-drug-demand-and-opioid-crisis';
  us := 'https://www.federalregister.gov/documents/2017/10/31/2017-23787/combatting-the-national-drug-demand-and-opioid-crisis';

  SELECT id INTO m_presidential_memorandum_82_fr_50305
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 82 FR 50305'
   LIMIT 1;

  IF m_presidential_memorandum_82_fr_50305 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 82 FR 50305',
       'Combatting the National Drug Demand and Opioid Crisis',
       'Combatting the National Drug Demand and Opioid Crisis',
       'Signed 2017-10-26 and published at 82 FR 50305 on 2017-10-31. Declared the opioid crisis a public health emergency and directed the administration to use all lawful means to combat drug demand and opioid addiction.',
       NULL, TIMESTAMPTZ '2017-10-26T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"82 FR 50305","frDocumentNumber":"2017-23787"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_82_fr_50305;
    RAISE NOTICE 'created vr_measures Presidential Memorandum, 82 FR 50305 as id %', m_presidential_memorandum_82_fr_50305;
  END IF;

  IF m_presidential_memorandum_82_fr_50305 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_50305 AND issue_key = 'opioid_crisis') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_50305, 'opioid_crisis', 90, true, 'yea_supports',
         'Section 1 states: ''It shall be the policy of the United States to use all lawful means to combat the drug demand and opioid crisis currently afflicting our country.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_82_fr_50305, 'trump', 'issued', true, TIMESTAMPTZ '2017-10-26T00:00:00Z', u,
       'Signed Presidential Memorandum, 82 FR 50305 on 2017-10-26. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_82_fr_50305 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-10-31T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum of October 26, 2017 document record',
             us,
             'Signed October 26, 2017 and published October 31, 2017 at 82 FR 50305. The register''s record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-10-31T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 8. Executive Order 13766 - Expediting Environmental Reviews and Approvals for High Priority Infrastructure Projects
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/01/30/2017-02029/expediting-environmental-reviews-and-approvals-for-high-priority-infrastructure-projects';
  us := 'https://www.federalregister.gov/documents/2017/01/30/2017-02029/expediting-environmental-reviews-and-approvals-for-high-priority-infrastructure-projects';

  SELECT id INTO m_executive_order_13766
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13766'
   LIMIT 1;

  IF m_executive_order_13766 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13766',
       'Expediting Environmental Reviews and Approvals for High Priority Infrastructure Projects',
       'Expediting Environmental Reviews and Approvals for High Priority Infrastructure Projects',
       'Signed 2017-01-24 and published at 82 FR 8657 on 2017-01-30. Directed faster environmental reviews and approvals for high-priority infrastructure projects.',
       NULL, TIMESTAMPTZ '2017-01-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder":"13766","frCitation":"82 FR 8657","frDocumentNumber":"2017-02029"}'::jsonb)
    RETURNING id INTO m_executive_order_13766;
    RAISE NOTICE 'created vr_measures Executive Order 13766 as id %', m_executive_order_13766;
  END IF;

  IF m_executive_order_13766 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13766 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13766, 'permitting_reform', 90, true, 'yea_supports',
         'Section 1 says infrastructure projects ''have been routinely and excessively delayed by agency processes and procedures.'' The order sets up a process for designating high-priority projects and expediting their reviews, which is the faster-permits direction this key records.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13766, 'trump', 'issued', true, TIMESTAMPTZ '2017-01-24T00:00:00Z', u,
       'Signed Executive Order 13766 on 2017-01-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13766 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-01-30T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Executive Order 13766 document record',
             us,
             'Signed January 24, 2017 and published January 30, 2017 at 82 FR 8657. In force as published on the register''s own disposition record until the later revocation recorded in the next row. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-01-30T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-01-20T00:00:00Z',
             'Executive Order 13990 of January 20, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13766 document record, disposition notes',
             us,
             'The disposition note on the register''s own record for this document reads: ''See: EO 13807, August 15, 2017; Revoked by: EO 13990, January 20, 2021''. The document no longer stands. Revocation by a later President is a presidential act, so this row is not a statement about any challenge to the document and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 9. Executive Order 13807 - Establishing Discipline and Accountability in the Environmental Review and Permitting Process for Infrastructure Projects
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/08/24/2017-18134/establishing-discipline-and-accountability-in-the-environmental-review-and-permitting-process-for';
  us := 'https://www.federalregister.gov/documents/2017/08/24/2017-18134/establishing-discipline-and-accountability-in-the-environmental-review-and-permitting-process-for';

  SELECT id INTO m_executive_order_13807
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13807'
   LIMIT 1;

  IF m_executive_order_13807 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13807',
       'Establishing Discipline and Accountability in the Environmental Review and Permitting Process for Infrastructure Projects',
       'Establishing Discipline and Accountability in the Environmental Review and Permitting Process for Infrastructure Projects',
       'Signed 2017-08-15 and published at 82 FR 40463 on 2017-08-24. Set discipline and accountability rules, including timetables, for environmental reviews and permits for infrastructure projects.',
       NULL, TIMESTAMPTZ '2017-08-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder":"13807","frCitation":"82 FR 40463","frDocumentNumber":"2017-18134"}'::jsonb)
    RETURNING id INTO m_executive_order_13807;
    RAISE NOTICE 'created vr_measures Executive Order 13807 as id %', m_executive_order_13807;
  END IF;

  IF m_executive_order_13807 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13807 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13807, 'permitting_reform', 90, true, 'yea_supports',
         'Section 1 says inefficiencies in environmental reviews and permit decisions ''have delayed infrastructure investments, increased project costs''. Section 2 sets the policy of avoiding duplicative processes in those reviews.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13807, 'trump', 'issued', true, TIMESTAMPTZ '2017-08-15T00:00:00Z', u,
       'Signed Executive Order 13807 on 2017-08-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13807 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-08-24T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Executive Order 13807 document record',
             us,
             'Signed August 15, 2017 and published August 24, 2017 at 82 FR 40463. In force as published on the register''s own disposition record until the later revocation recorded in the next row. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-08-24T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-01-20T00:00:00Z',
             'Executive Order 13990 of January 20, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13807 document record, disposition notes',
             us,
             'The disposition note on the register''s own record for this document reads: ''Revokes: EO 13690, January 30, 2015 See: EO 13766, January 24, 2017; EO 13781, March 13, 2017; EO 13817, December 20, 2017; EO 14030, May 20, 2021 Revoked by: EO 13990, January 20, 2021''. The document no longer stands. Revocation by a later President is a presidential act, so this row is not a statement about any challenge to the document and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 10. Executive Order 13821 - Streamlining and Expediting Requests To Locate Broadband Facilities in Rural America
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/01/11/2018-00553/streamlining-and-expediting-requests-to-locate-broadband-facilities-in-rural-america';
  us := 'https://www.federalregister.gov/documents/2018/01/11/2018-00553/streamlining-and-expediting-requests-to-locate-broadband-facilities-in-rural-america';

  SELECT id INTO m_executive_order_13821
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13821'
   LIMIT 1;

  IF m_executive_order_13821 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13821',
       'Streamlining and Expediting Requests To Locate Broadband Facilities in Rural America',
       'Streamlining and Expediting Requests To Locate Broadband Facilities in Rural America',
       'Signed 2018-01-08 and published at 83 FR 1507 on 2018-01-11. Directed agencies to streamline and expedite requests to locate broadband facilities on federal property, to speed broadband access in rural America.',
       NULL, TIMESTAMPTZ '2018-01-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder":"13821","frCitation":"83 FR 1507","frDocumentNumber":"2018-00553"}'::jsonb)
    RETURNING id INTO m_executive_order_13821;
    RAISE NOTICE 'created vr_measures Executive Order 13821 as id %', m_executive_order_13821;
  END IF;

  IF m_executive_order_13821 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13821 AND issue_key = 'broadband') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13821, 'broadband', 90, true, 'yea_supports',
         'Section 1 states: ''Americans need access to reliable, affordable broadband internet service'' and that the problem ''is particularly acute in rural America'', and makes it policy ''to use all viable tools to accelerate'' deployment.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13821, 'trump', 'issued', true, TIMESTAMPTZ '2018-01-08T00:00:00Z', u,
       'Signed Executive Order 13821 on 2018-01-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13821 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-01-11T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Executive Order 13821 document record',
             us,
             'Signed January 8, 2018 and published January 11, 2018 at 83 FR 1507. The register''s record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-01-11T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 11. Executive Order 13810 - Imposing Additional Sanctions With Respect to North Korea
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/09/25/2017-20647/imposing-additional-sanctions-with-respect-to-north-korea';
  us := 'https://www.federalregister.gov/documents/2017/09/25/2017-20647/imposing-additional-sanctions-with-respect-to-north-korea';

  SELECT id INTO m_executive_order_13810
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13810'
   LIMIT 1;

  IF m_executive_order_13810 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13810',
       'Imposing Additional Sanctions With Respect to North Korea',
       'Imposing Additional Sanctions With Respect to North Korea',
       'Signed 2017-09-20 and published at 82 FR 44705 on 2017-09-25. Imposed additional sanctions on North Korea, blocking property of persons operating in major North Korean industries and restricting vessels and aircraft that had been there.',
       NULL, TIMESTAMPTZ '2017-09-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder":"13810","frCitation":"82 FR 44705","frDocumentNumber":"2017-20647"}'::jsonb)
    RETURNING id INTO m_executive_order_13810;
    RAISE NOTICE 'created vr_measures Executive Order 13810 as id %', m_executive_order_13810;
  END IF;

  IF m_executive_order_13810 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13810 AND issue_key = 'north_korea_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13810, 'north_korea_policy', 90, true, 'yea_supports',
         'Section 1 blocks property of persons determined ''to operate in the construction, energy, financial services, fishing, information technology, manufacturing, medical, mining, textiles, or transportation industries in North Korea''. Section 2 restricts aircraft and vessels that have been in North Korea. Keeping sanctions pressure on North Korea is what this key records.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13810, 'trump', 'issued', true, TIMESTAMPTZ '2017-09-20T00:00:00Z', u,
       'Signed Executive Order 13810 on 2017-09-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13810 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-09-25T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Executive Order 13810 document record',
             us,
             'Signed September 20, 2017 and published September 25, 2017 at 82 FR 44705. The register''s record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-09-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 12. Executive Order 13846 - Reimposing Certain Sanctions With Respect to Iran
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/08/07/2018-17068/reimposing-certain-sanctions-with-respect-to-iran';
  us := 'https://www.federalregister.gov/documents/2018/08/07/2018-17068/reimposing-certain-sanctions-with-respect-to-iran';

  SELECT id INTO m_executive_order_13846
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13846'
   LIMIT 1;

  IF m_executive_order_13846 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13846',
       'Reimposing Certain Sanctions With Respect to Iran',
       'Reimposing Certain Sanctions With Respect to Iran',
       'Signed 2018-08-06 and published at 83 FR 38939 on 2018-08-07. Reimposed sanctions on Iran after the withdrawal from the nuclear deal, targeting Iran''s energy, shipping, automotive and financial sectors.',
       NULL, TIMESTAMPTZ '2018-08-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder":"13846","frCitation":"83 FR 38939","frDocumentNumber":"2018-17068"}'::jsonb)
    RETURNING id INTO m_executive_order_13846;
    RAISE NOTICE 'created vr_measures Executive Order 13846 as id %', m_executive_order_13846;
  END IF;

  IF m_executive_order_13846 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13846 AND issue_key = 'iran_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13846, 'iran_policy', 90, true, 'yea_supports',
         'The order is titled ''Reimposing Certain Sanctions With Respect to Iran''. Section 1 authorizes blocking sanctions relating to Iran''s energy, shipping and shipbuilding sectors, and section 2 targets Iran''s automotive sector and trade in Iranian petroleum. Sanctions on Iran are one of the directions this key records.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13846, 'trump', 'issued', true, TIMESTAMPTZ '2018-08-06T00:00:00Z', u,
       'Signed Executive Order 13846 on 2018-08-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13846 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-08-07T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Executive Order 13846 document record',
             us,
             'Signed August 6, 2018 and published August 7, 2018 at 83 FR 38939. The register''s record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-08-07T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 13. Executive Order 13848 - Imposing Certain Sanctions in the Event of Foreign Interference in a United States Election
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/09/14/2018-20203/imposing-certain-sanctions-in-the-event-of-foreign-interference-in-a-united-states-election';
  us := 'https://www.federalregister.gov/documents/2018/09/14/2018-20203/imposing-certain-sanctions-in-the-event-of-foreign-interference-in-a-united-states-election';

  SELECT id INTO m_executive_order_13848
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13848'
   LIMIT 1;

  IF m_executive_order_13848 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13848',
       'Imposing Certain Sanctions in the Event of Foreign Interference in a United States Election',
       'Imposing Certain Sanctions in the Event of Foreign Interference in a United States Election',
       'Signed 2018-09-12 and published at 83 FR 46843 on 2018-09-14. Required an intelligence assessment after each federal election of any foreign interference and set up sanctions on foreign persons found to have interfered.',
       NULL, TIMESTAMPTZ '2018-09-12T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder":"13848","frCitation":"83 FR 46843","frDocumentNumber":"2018-20203"}'::jsonb)
    RETURNING id INTO m_executive_order_13848;
    RAISE NOTICE 'created vr_measures Executive Order 13848 as id %', m_executive_order_13848;
  END IF;

  IF m_executive_order_13848 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13848 AND issue_key = 'foreign_election_interference') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13848, 'foreign_election_interference', 90, true, 'yea_supports',
         'Section 1(a) directs that after a United States election the Director of National Intelligence ''shall conduct an assessment of any information indicating that a foreign government ... has acted with the intent or purpose of interfering in that election.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13848, 'trump', 'issued', true, TIMESTAMPTZ '2018-09-12T00:00:00Z', u,
       'Signed Executive Order 13848 on 2018-09-12. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13848 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-09-14T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Executive Order 13848 document record',
             us,
             'Signed September 12, 2018 and published September 14, 2018 at 83 FR 46843. The register''s record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-09-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 14. Executive Order 13847 - Strengthening Retirement Security in America
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/09/06/2018-19514/strengthening-retirement-security-in-america';
  us := 'https://www.federalregister.gov/documents/2018/09/06/2018-19514/strengthening-retirement-security-in-america';

  SELECT id INTO m_executive_order_13847
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13847'
   LIMIT 1;

  IF m_executive_order_13847 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13847',
       'Strengthening Retirement Security in America',
       'Strengthening Retirement Security in America',
       'Signed 2018-08-31 and published at 83 FR 45321 on 2018-09-06. Directed steps to expand access to workplace retirement plans, especially for workers at small businesses.',
       NULL, TIMESTAMPTZ '2018-08-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder":"13847","frCitation":"83 FR 45321","frDocumentNumber":"2018-19514"}'::jsonb)
    RETURNING id INTO m_executive_order_13847;
    RAISE NOTICE 'created vr_measures Executive Order 13847 as id %', m_executive_order_13847;
  END IF;

  IF m_executive_order_13847 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13847 AND issue_key = 'retirement_savings') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13847, 'retirement_savings', 90, true, 'yea_supports',
         'Section 1 states: ''It shall be the policy of the Federal Government to expand access to workplace retirement plans for American workers.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13847, 'trump', 'issued', true, TIMESTAMPTZ '2018-08-31T00:00:00Z', u,
       'Signed Executive Order 13847 on 2018-08-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13847 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-09-06T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Executive Order 13847 document record',
             us,
             'Signed August 31, 2018 and published September 6, 2018 at 83 FR 45321. The register''s record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-09-06T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 15. Executive Order 13859 - Maintaining American Leadership in Artificial Intelligence
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/02/14/2019-02544/maintaining-american-leadership-in-artificial-intelligence';
  us := 'https://www.federalregister.gov/documents/2019/02/14/2019-02544/maintaining-american-leadership-in-artificial-intelligence';

  SELECT id INTO m_executive_order_13859
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13859'
   LIMIT 1;

  IF m_executive_order_13859 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13859',
       'Maintaining American Leadership in Artificial Intelligence',
       'Maintaining American Leadership in Artificial Intelligence',
       'Signed 2019-02-11 and published at 84 FR 3967 on 2019-02-14. Launched the American AI Initiative to sustain U.S. leadership in artificial intelligence research, development and deployment.',
       NULL, TIMESTAMPTZ '2019-02-11T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder":"13859","frCitation":"84 FR 3967","frDocumentNumber":"2019-02544"}'::jsonb)
    RETURNING id INTO m_executive_order_13859;
    RAISE NOTICE 'created vr_measures Executive Order 13859 as id %', m_executive_order_13859;
  END IF;

  IF m_executive_order_13859 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13859 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13859, 'tech_innovation', 90, true, 'yea_supports',
         'Section 1 states: ''Continued American leadership in AI is of paramount importance'' and that leadership ''requires a concerted effort to promote advancements in technology and innovation''. Promoting AI innovation is the direction this key records. NOT mapped to ai_regulation: the order promotes development and does not set safety, testing or transparency rules.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13859, 'trump', 'issued', true, TIMESTAMPTZ '2019-02-11T00:00:00Z', u,
       'Signed Executive Order 13859 on 2019-02-11. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13859 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-02-14T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Executive Order 13859 document record',
             us,
             'Signed February 11, 2019 and published February 14, 2019 at 84 FR 3967. The register''s record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-02-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 16. Executive Order 13868 - Promoting Energy Infrastructure and Economic Growth
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/04/15/2019-07656/promoting-energy-infrastructure-and-economic-growth';
  us := 'https://www.federalregister.gov/documents/2019/04/15/2019-07656/promoting-energy-infrastructure-and-economic-growth';

  SELECT id INTO m_executive_order_13868
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13868'
   LIMIT 1;

  IF m_executive_order_13868 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13868',
       'Promoting Energy Infrastructure and Economic Growth',
       'Promoting Energy Infrastructure and Economic Growth',
       'Signed 2019-04-10 and published at 84 FR 15495 on 2019-04-15. Directed more efficient permitting for energy infrastructure, including pipelines and export facilities.',
       NULL, TIMESTAMPTZ '2019-04-10T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder":"13868","frCitation":"84 FR 15495","frDocumentNumber":"2019-07656"}'::jsonb)
    RETURNING id INTO m_executive_order_13868;
    RAISE NOTICE 'created vr_measures Executive Order 13868 as id %', m_executive_order_13868;
  END IF;

  IF m_executive_order_13868 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13868 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13868, 'permitting_reform', 90, true, 'yea_supports',
         'Section 2 makes it policy to promote energy infrastructure through ''efficient permitting processes and procedures that employ a single point of accountability, avoid duplicative and redundant studies and reviews, and establish clear and reasonable timetables''.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13868 AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13868, 'lands_energy', 60, false, 'yea_supports',
         'Section 1 says the United States ''is blessed with plentiful energy resources, including abundant supplies of coal, oil, and natural gas'', and section 2 promotes investment in the infrastructure that moves them. Expanding domestic energy development is what this key records.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13868, 'trump', 'issued', true, TIMESTAMPTZ '2019-04-10T00:00:00Z', u,
       'Signed Executive Order 13868 on 2019-04-10. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13868 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-04-15T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Executive Order 13868 document record',
             us,
             'Signed April 10, 2019 and published April 15, 2019 at 84 FR 15495. In force as published on the register''s own disposition record until the later revocation recorded in the next row. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-04-15T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-01-20T00:00:00Z',
             'Executive Order 13990 of January 20, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13868 document record, disposition notes',
             us,
             'The disposition note on the register''s own record for this document reads: ''Revoked by: EO 13990, January 20, 2021''. The document no longer stands. Revocation by a later President is a presidential act, so this row is not a statement about any challenge to the document and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 17. Executive Order 13878 - Establishing a White House Council on Eliminating Regulatory Barriers to Affordable Housing
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/06/28/2019-14016/establishing-a-white-house-council-on-eliminating-regulatory-barriers-to-affordable-housing';
  us := 'https://www.federalregister.gov/documents/2019/06/28/2019-14016/establishing-a-white-house-council-on-eliminating-regulatory-barriers-to-affordable-housing';

  SELECT id INTO m_executive_order_13878
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13878'
   LIMIT 1;

  IF m_executive_order_13878 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13878',
       'Establishing a White House Council on Eliminating Regulatory Barriers to Affordable Housing',
       'Establishing a White House Council on Eliminating Regulatory Barriers to Affordable Housing',
       'Signed 2019-06-25 and published at 84 FR 30853 on 2019-06-28. Created a White House council to identify and remove regulatory barriers that raise the cost of building housing.',
       NULL, TIMESTAMPTZ '2019-06-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder":"13878","frCitation":"84 FR 30853","frDocumentNumber":"2019-14016"}'::jsonb)
    RETURNING id INTO m_executive_order_13878;
    RAISE NOTICE 'created vr_measures Executive Order 13878 as id %', m_executive_order_13878;
  END IF;

  IF m_executive_order_13878 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13878 AND issue_key = 'housing_build') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13878, 'housing_build', 90, true, 'yea_supports',
         'Section 2 states the policy ''to address, reduce, and remove the multitude of overly burdensome regulatory barriers that artificially raise the cost of housing development'' and says ''Increasing the supply of housing by removing overly burdensome regulatory barriers will reduce housing costs''.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13878, 'trump', 'issued', true, TIMESTAMPTZ '2019-06-25T00:00:00Z', u,
       'Signed Executive Order 13878 on 2019-06-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13878 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-06-28T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Executive Order 13878 document record',
             us,
             'Signed June 25, 2019 and published June 28, 2019 at 84 FR 30853. The register''s record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-06-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 18. Executive Order 13890 - Protecting and Improving Medicare for Our Nation's Seniors
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/10/08/2019-22073/protecting-and-improving-medicare-for-our-nations-seniors';
  us := 'https://www.federalregister.gov/documents/2019/10/08/2019-22073/protecting-and-improving-medicare-for-our-nations-seniors';

  SELECT id INTO m_executive_order_13890
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13890'
   LIMIT 1;

  IF m_executive_order_13890 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13890',
       'Protecting and Improving Medicare for Our Nation''s Seniors',
       'Protecting and Improving Medicare for Our Nation''s Seniors',
       'Signed 2019-10-03 and published at 84 FR 53573 on 2019-10-08. Directed actions to protect Medicare, including Medicare Advantage, and rejected replacing it with Medicare for All.',
       NULL, TIMESTAMPTZ '2019-10-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder":"13890","frCitation":"84 FR 53573","frDocumentNumber":"2019-22073"}'::jsonb)
    RETURNING id INTO m_executive_order_13890;
    RAISE NOTICE 'created vr_measures Executive Order 13890 as id %', m_executive_order_13890;
  END IF;

  IF m_executive_order_13890 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13890 AND issue_key = 'medicare') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13890, 'medicare', 90, true, 'yea_supports',
         'Section 1 says the proposed Medicare for All Act ''would destroy our current Medicare program'' and that ''Rather than upend Medicare as we know it, my Administration will protect and improve it.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13890, 'trump', 'issued', true, TIMESTAMPTZ '2019-10-03T00:00:00Z', u,
       'Signed Executive Order 13890 on 2019-10-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13890 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-10-08T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Executive Order 13890 document record',
             us,
             'Signed October 3, 2019 and published October 8, 2019 at 84 FR 53573. The register''s record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-10-08T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 19. Executive Order 13925 - Preventing Online Censorship
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/06/02/2020-12030/preventing-online-censorship';
  us := 'https://www.federalregister.gov/documents/2020/06/02/2020-12030/preventing-online-censorship';

  SELECT id INTO m_executive_order_13925
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13925'
   LIMIT 1;

  IF m_executive_order_13925 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13925',
       'Preventing Online Censorship',
       'Preventing Online Censorship',
       'Signed 2020-05-28 and published at 85 FR 34079 on 2020-06-02. Directed a review aimed at narrowing the Section 230 liability shield for online platforms.',
       NULL, TIMESTAMPTZ '2020-05-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder":"13925","frCitation":"85 FR 34079","frDocumentNumber":"2020-12030"}'::jsonb)
    RETURNING id INTO m_executive_order_13925;
    RAISE NOTICE 'created vr_measures Executive Order 13925 as id %', m_executive_order_13925;
  END IF;

  IF m_executive_order_13925 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13925 AND issue_key = 'section_230') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13925, 'section_230', 90, true, 'yea_opposes',
         'Section 2(a) states: ''It is the policy of the United States that the scope of that immunity should be clarified: the immunity should not extend beyond its text and purpose''. This key''s support pole is keeping Section 230''s shield, so narrowing that immunity cuts against it.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13925, 'trump', 'issued', true, TIMESTAMPTZ '2020-05-28T00:00:00Z', u,
       'Signed Executive Order 13925 on 2020-05-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13925 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-06-02T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Executive Order 13925 document record',
             us,
             'Signed May 28, 2020 and published June 2, 2020 at 85 FR 34079. In force as published on the register''s own disposition record until the later revocation recorded in the next row. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-06-02T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-05-14T00:00:00Z',
             'Executive Order 14029 of May 14, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13925 document record, disposition notes',
             us,
             'The disposition note on the register''s own record for this document reads: ''Revoked by: EO 14029, May 14, 2021''. The document no longer stands. Revocation by a later President is a presidential act, so this row is not a statement about any challenge to the document and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-05-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 20. Executive Order 13929 - Safe Policing for Safe Communities
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/06/19/2020-13449/safe-policing-for-safe-communities';
  us := 'https://www.federalregister.gov/documents/2020/06/19/2020-13449/safe-policing-for-safe-communities';

  SELECT id INTO m_executive_order_13929
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13929'
   LIMIT 1;

  IF m_executive_order_13929 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13929',
       'Safe Policing for Safe Communities',
       'Safe Policing for Safe Communities',
       'Signed 2020-06-16 and published at 85 FR 37325 on 2020-06-19. Directed federal support for state and local law enforcement, tying grants to independent credentialing on safe policing practices.',
       NULL, TIMESTAMPTZ '2020-06-16T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder":"13929","frCitation":"85 FR 37325","frDocumentNumber":"2020-13449"}'::jsonb)
    RETURNING id INTO m_executive_order_13929;
    RAISE NOTICE 'created vr_measures Executive Order 13929 as id %', m_executive_order_13929;
  END IF;

  IF m_executive_order_13929 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13929 AND issue_key = 'back_police') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13929, 'back_police', 90, true, 'yea_supports',
         'Section 1 says ''Law enforcement officers provide the essential protection that all Americans require to raise their families and lead productive lives.'' Section 2 directs the Attorney General to support credentialing of law enforcement agencies.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13929, 'trump', 'issued', true, TIMESTAMPTZ '2020-06-16T00:00:00Z', u,
       'Signed Executive Order 13929 on 2020-06-16. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13929 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-06-19T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Executive Order 13929 document record',
             us,
             'Signed June 16, 2020 and published June 19, 2020 at 85 FR 37325. In force as published on the register''s own disposition record until the later revocation recorded in the next row. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-06-19T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2022-05-25T00:00:00Z',
             'Executive Order 14074 of May 25, 2022, signed by the succeeding President',
             'Federal Register — Executive Order 13929 document record, disposition notes',
             us,
             'The disposition note on the register''s own record for this document reads: ''Revoked by: EO 14074, May 25, 2022''. The document no longer stands. Revocation by a later President is a presidential act, so this row is not a statement about any challenge to the document and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2022-05-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 21. Executive Order 13937 - Access to Affordable Life-Saving Medications
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/07/29/2020-16623/access-to-affordable-life-saving-medications';
  us := 'https://www.federalregister.gov/documents/2020/07/29/2020-16623/access-to-affordable-life-saving-medications';

  SELECT id INTO m_executive_order_13937
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13937'
   LIMIT 1;

  IF m_executive_order_13937 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13937',
       'Access to Affordable Life-Saving Medications',
       'Access to Affordable Life-Saving Medications',
       'Signed 2020-07-24 and published at 85 FR 45755 on 2020-07-29. Directed that uninsured and low-income patients be able to buy insulin and injectable epinephrine from community health centers at the centers'' acquisition cost.',
       NULL, TIMESTAMPTZ '2020-07-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder":"13937","frCitation":"85 FR 45755","frDocumentNumber":"2020-16623"}'::jsonb)
    RETURNING id INTO m_executive_order_13937;
    RAISE NOTICE 'created vr_measures Executive Order 13937 as id %', m_executive_order_13937;
  END IF;

  IF m_executive_order_13937 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13937 AND issue_key = 'insulin_costs') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13937, 'insulin_costs', 90, true, 'yea_supports',
         'Section 1 notes ''The price of insulin in the United States has risen dramatically over the past decade.'' Section 2 makes it policy ''to enable Americans without access to affordable insulin and injectable epinephrine ... to purchase these pharmaceuticals from an FQHC at a price that aligns with the cost at which the FQHC acquired the medication.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13937, 'trump', 'issued', true, TIMESTAMPTZ '2020-07-24T00:00:00Z', u,
       'Signed Executive Order 13937 on 2020-07-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13937 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-07-29T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Executive Order 13937 document record',
             us,
             'Signed July 24, 2020 and published July 29, 2020 at 85 FR 45755. The register''s record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-07-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 22. Executive Order 13942 - Addressing the Threat Posed by TikTok, and Taking Additional Steps To Address the National Emergency With Respect to the Information and Communications Technology and Services Supply Chain
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/08/11/2020-17699/addressing-the-threat-posed-by-tiktok-and-taking-additional-steps-to-address-the-national-emergency';
  us := 'https://www.federalregister.gov/documents/2020/08/11/2020-17699/addressing-the-threat-posed-by-tiktok-and-taking-additional-steps-to-address-the-national-emergency';

  SELECT id INTO m_executive_order_13942
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13942'
   LIMIT 1;

  IF m_executive_order_13942 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13942',
       'Addressing the Threat Posed by TikTok, and Taking Additional Steps To Address the National Emergency With Respect to the Information and Communications Technology and Services Supply Chain',
       'Addressing the Threat Posed by TikTok, and Taking Additional Steps To Address the National Emergency With Respect to the Information and Communications Technology and Services Supply Chain',
       'Signed 2020-08-06 and published at 85 FR 48637 on 2020-08-11. Prohibited transactions with ByteDance, TikTok''s Chinese parent company, unless it cut ties.',
       NULL, TIMESTAMPTZ '2020-08-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder":"13942","frCitation":"85 FR 48637","frDocumentNumber":"2020-17699"}'::jsonb)
    RETURNING id INTO m_executive_order_13942;
    RAISE NOTICE 'created vr_measures Executive Order 13942 as id %', m_executive_order_13942;
  END IF;

  IF m_executive_order_13942 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13942 AND issue_key = 'tiktok_ban') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13942, 'tiktok_ban', 90, true, 'yea_supports',
         'Section 1(a) prohibits ''any transaction by any person, or with respect to any property, subject to the jurisdiction of the United States, with ByteDance Ltd.'' Forcing TikTok''s owner to cut ties or lose access is the direction this key records.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13942, 'trump', 'issued', true, TIMESTAMPTZ '2020-08-06T00:00:00Z', u,
       'Signed Executive Order 13942 on 2020-08-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13942 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-08-11T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Executive Order 13942 document record',
             us,
             'Signed August 6, 2020 and published August 11, 2020 at 85 FR 48637. In force as published on the register''s own disposition record until the later revocation recorded in the next row. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-08-11T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-06-09T00:00:00Z',
             'Executive Order 14034 of June 9, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13942 document record, disposition notes',
             us,
             'The disposition note on the register''s own record for this document reads: ''See: EO 13873, May 15, 2019 Revoked by: EO 14034, June 9, 2021''. The document no longer stands. Revocation by a later President is a presidential act, so this row is not a statement about any challenge to the document and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-06-09T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 23. Executive Order 13971 - Addressing the Threat Posed by Applications and Other Software Developed or Controlled by Chinese Companies
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2021/01/08/2021-00305/addressing-the-threat-posed-by-applications-and-other-software-developed-or-controlled-by-chinese';
  us := 'https://www.federalregister.gov/documents/2021/01/08/2021-00305/addressing-the-threat-posed-by-applications-and-other-software-developed-or-controlled-by-chinese';

  SELECT id INTO m_executive_order_13971
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13971'
   LIMIT 1;

  IF m_executive_order_13971 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13971',
       'Addressing the Threat Posed by Applications and Other Software Developed or Controlled by Chinese Companies',
       'Addressing the Threat Posed by Applications and Other Software Developed or Controlled by Chinese Companies',
       'Signed 2021-01-05 and published at 86 FR 1249 on 2021-01-08. Prohibited transactions with companies that develop or control several Chinese apps, including Alipay, WeChat Pay and QQ.',
       NULL, TIMESTAMPTZ '2021-01-05T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder":"13971","frCitation":"86 FR 1249","frDocumentNumber":"2021-00305"}'::jsonb)
    RETURNING id INTO m_executive_order_13971;
    RAISE NOTICE 'created vr_measures Executive Order 13971 as id %', m_executive_order_13971;
  END IF;

  IF m_executive_order_13971 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13971 AND issue_key = 'tiktok_ban') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13971, 'tiktok_ban', 90, true, 'yea_supports',
         'Section 1(a) prohibits transactions ''with persons that develop or control the following Chinese connected software applications ... Alipay, CamScanner, QQ Wallet, SHAREit, Tencent QQ, VMate, WeChat Pay, and WPS Office.''', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13971 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13971, 'china_policy', 60, false, 'yea_supports',
         'The order addresses ''the threat posed by applications and other software developed or controlled by Chinese companies'', extending the restrictions on Chinese-controlled applications.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13971, 'trump', 'issued', true, TIMESTAMPTZ '2021-01-05T00:00:00Z', u,
       'Signed Executive Order 13971 on 2021-01-05. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13971 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-08T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Executive Order 13971 document record',
             us,
             'Signed January 5, 2021 and published January 8, 2021 at 86 FR 1249. In force as published on the register''s own disposition record until the later revocation recorded in the next row. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2021-01-08T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-06-09T00:00:00Z',
             'Executive Order 14034 of June 9, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13971 document record, disposition notes',
             us,
             'The disposition note on the register''s own record for this document reads: ''See: EO 13873, May 15, 2019 Revoked by: EO 14034, June 9, 2021''. The document no longer stands. Revocation by a later President is a presidential act, so this row is not a statement about any challenge to the document and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-06-09T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 24. Executive Order 13969 - Expanding Educational Opportunity Through School Choice
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2021/01/04/2020-29235/expanding-educational-opportunity-through-school-choice';
  us := 'https://www.federalregister.gov/documents/2021/01/04/2020-29235/expanding-educational-opportunity-through-school-choice';

  SELECT id INTO m_executive_order_13969
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13969'
   LIMIT 1;

  IF m_executive_order_13969 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13969',
       'Expanding Educational Opportunity Through School Choice',
       'Expanding Educational Opportunity Through School Choice',
       'Signed 2020-12-28 and published at 86 FR 219 on 2021-01-04. Directed that Community Services Block Grant funds be usable for emergency learning scholarships, including private or parochial school tuition.',
       NULL, TIMESTAMPTZ '2020-12-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder":"13969","frCitation":"86 FR 219","frDocumentNumber":"2020-29235"}'::jsonb)
    RETURNING id INTO m_executive_order_13969;
    RAISE NOTICE 'created vr_measures Executive Order 13969 as id %', m_executive_order_13969;
  END IF;

  IF m_executive_order_13969 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13969 AND issue_key = 'school_choice') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13969, 'school_choice', 90, true, 'yea_supports',
         'Section 2 directs the Secretary of Health and Human Services to allow block-grant funds ''to provide emergency learning scholarships to disadvantaged families'', which ''may be used for: (i) tuition and fees for a private or parochial school; (ii) homeschool, microschool, or learning-pod costs''.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13969, 'trump', 'issued', true, TIMESTAMPTZ '2020-12-28T00:00:00Z', u,
       'Signed Executive Order 13969 on 2020-12-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13969 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-04T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Executive Order 13969 document record',
             us,
             'Signed December 28, 2020 and published January 4, 2021 at 86 FR 219. The register''s record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2021-01-04T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 25. Presidential Memorandum, 82 FR 8493 - Hiring Freeze
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/01/25/2017-01842/hiring-freeze';
  us := 'https://www.federalregister.gov/documents/2017/01/25/2017-01842/hiring-freeze';

  SELECT id INTO m_presidential_memorandum_82_fr_8493
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 82 FR 8493'
   LIMIT 1;

  IF m_presidential_memorandum_82_fr_8493 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 82 FR 8493',
       'Hiring Freeze',
       'Hiring Freeze',
       'Signed 2017-01-23 and published at 82 FR 8493 on 2017-01-25. Ordered an across-the-board freeze on hiring federal civilian employees.',
       NULL, TIMESTAMPTZ '2017-01-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"82 FR 8493","frDocumentNumber":"2017-01842"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_82_fr_8493;
    RAISE NOTICE 'created vr_measures Presidential Memorandum, 82 FR 8493 as id %', m_presidential_memorandum_82_fr_8493;
  END IF;

  IF m_presidential_memorandum_82_fr_8493 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_8493 AND issue_key = 'federal_workforce_cuts') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_8493, 'federal_workforce_cuts', 90, true, 'yea_supports',
         'The memorandum states: ''I hereby order a freeze on the hiring of Federal civilian employees to be applied across the board in the executive branch.'' A hiring freeze is one of the workforce reductions this key names.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_82_fr_8493, 'trump', 'issued', true, TIMESTAMPTZ '2017-01-23T00:00:00Z', u,
       'Signed Presidential Memorandum, 82 FR 8493 on 2017-01-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_82_fr_8493 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-01-25T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum of January 23, 2017 document record',
             us,
             'Signed January 23, 2017 and published January 25, 2017 at 82 FR 8493. The register''s record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-01-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 26. Presidential Memorandum, 82 FR 8663 - Construction of the Keystone XL Pipeline
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/01/30/2017-02035/construction-of-the-keystone-xl-pipeline';
  us := 'https://www.federalregister.gov/documents/2017/01/30/2017-02035/construction-of-the-keystone-xl-pipeline';

  SELECT id INTO m_presidential_memorandum_82_fr_8663
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 82 FR 8663'
   LIMIT 1;

  IF m_presidential_memorandum_82_fr_8663 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 82 FR 8663',
       'Construction of the Keystone XL Pipeline',
       'Construction of the Keystone XL Pipeline',
       'Signed 2017-01-24 and published at 82 FR 8663 on 2017-01-30. Invited TransCanada to resubmit its application for a Presidential permit to build the Keystone XL Pipeline.',
       NULL, TIMESTAMPTZ '2017-01-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"82 FR 8663","frDocumentNumber":"2017-02035"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_82_fr_8663;
    RAISE NOTICE 'created vr_measures Presidential Memorandum, 82 FR 8663 as id %', m_presidential_memorandum_82_fr_8663;
  END IF;

  IF m_presidential_memorandum_82_fr_8663 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_8663 AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_8663, 'lands_energy', 90, true, 'yea_supports',
         'Section 2 states: ''I hereby invite TransCanada Keystone Pipeline, L.P. (TransCanada), to promptly re-submit its application to the Department of State for a Presidential permit for the construction and operation of the Keystone XL Pipeline''.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_82_fr_8663, 'trump', 'issued', true, TIMESTAMPTZ '2017-01-24T00:00:00Z', u,
       'Signed Presidential Memorandum, 82 FR 8663 on 2017-01-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_82_fr_8663 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-01-30T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum of January 24, 2017 document record',
             us,
             'Signed January 24, 2017 and published January 30, 2017 at 82 FR 8663. The register''s record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-01-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 27. Presidential Memorandum, 82 FR 8497 - Withdrawal of the United States From the Trans- Pacific Partnership Negotiations and Agreement
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/01/25/2017-01845/withdrawal-of-the-united-states-from-the-trans--pacific-partnership-negotiations-and-agreement';
  us := 'https://www.federalregister.gov/documents/2017/01/25/2017-01845/withdrawal-of-the-united-states-from-the-trans--pacific-partnership-negotiations-and-agreement';

  SELECT id INTO m_presidential_memorandum_82_fr_8497
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 82 FR 8497'
   LIMIT 1;

  IF m_presidential_memorandum_82_fr_8497 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 82 FR 8497',
       'Withdrawal of the United States From the Trans- Pacific Partnership Negotiations and Agreement',
       'Withdrawal of the United States From the Trans- Pacific Partnership Negotiations and Agreement',
       'Signed 2017-01-23 and published at 82 FR 8497 on 2017-01-25. Directed the Trade Representative to withdraw the United States from the Trans-Pacific Partnership and pursue bilateral trade deals.',
       NULL, TIMESTAMPTZ '2017-01-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"82 FR 8497","frDocumentNumber":"2017-01845"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_82_fr_8497;
    RAISE NOTICE 'created vr_measures Presidential Memorandum, 82 FR 8497 as id %', m_presidential_memorandum_82_fr_8497;
  END IF;

  IF m_presidential_memorandum_82_fr_8497 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_8497 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_8497, 'econ_trade', 90, true, 'yea_supports',
         'The memorandum directs the Trade Representative ''to withdraw the United States as a signatory to the Trans-Pacific Partnership (TPP), to permanently withdraw the United States from TPP negotiations, and to begin pursuing, wherever possible, bilateral trade negotiations to promote American industry, protect American workers, and raise American wages.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_82_fr_8497, 'trump', 'issued', true, TIMESTAMPTZ '2017-01-23T00:00:00Z', u,
       'Signed Presidential Memorandum, 82 FR 8497 on 2017-01-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_82_fr_8497 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-01-25T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum of January 23, 2017 document record',
             us,
             'Signed January 23, 2017 and published January 25, 2017 at 82 FR 8497. The register''s record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-01-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 28. Presidential Memorandum, 83 FR 13099 - Actions by the United States Related to the Section 301 Investigation of China's Laws, Policies, Practices, or Actions Related to Technology Transfer, Intellectual Property, and Innovation
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/03/27/2018-06304/actions-by-the-united-states-related-to-the-section-301-investigation-of-chinas-laws-policies';
  us := 'https://www.federalregister.gov/documents/2018/03/27/2018-06304/actions-by-the-united-states-related-to-the-section-301-investigation-of-chinas-laws-policies';

  SELECT id INTO m_presidential_memorandum_83_fr_13099
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 83 FR 13099'
   LIMIT 1;

  IF m_presidential_memorandum_83_fr_13099 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 83 FR 13099',
       'Actions by the United States Related to the Section 301 Investigation of China''s Laws, Policies, Practices, or Actions Related to Technology Transfer, Intellectual Property, and Innovation',
       'Actions by the United States Related to the Section 301 Investigation of China''s Laws, Policies, Practices, or Actions Related to Technology Transfer, Intellectual Property, and Innovation',
       'Signed 2018-03-22 and published at 83 FR 13099 on 2018-03-27. Directed the Trade Representative to act under Section 301 against China''s trade practices, including considering increased tariffs on goods from China.',
       NULL, TIMESTAMPTZ '2018-03-22T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"83 FR 13099","frDocumentNumber":"2018-06304"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_83_fr_13099;
    RAISE NOTICE 'created vr_measures Presidential Memorandum, 83 FR 13099 as id %', m_presidential_memorandum_83_fr_13099;
  END IF;

  IF m_presidential_memorandum_83_fr_13099 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_83_fr_13099 AND issue_key = 'tariffs_china') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_83_fr_13099, 'tariffs_china', 90, true, 'yea_supports',
         'Section 1(a) directs: ''The Trade Representative shall consider whether such action should include increased tariffs on goods from China.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_83_fr_13099, 'trump', 'issued', true, TIMESTAMPTZ '2018-03-22T00:00:00Z', u,
       'Signed Presidential Memorandum, 83 FR 13099 on 2018-03-22. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_83_fr_13099 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-03-27T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum of March 22, 2018 document record',
             us,
             'Signed March 22, 2018 and published March 27, 2018 at 83 FR 13099. The register''s record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-03-27T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 29. Presidential Memorandum, 83 FR 16179 - Ending "Catch and Release" at the Border of the United States and Directing Other Enhancements to Immigration Enforcement
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/04/13/2018-07962/ending-catch-and-release-at-the-border-of-the-united-states-and-directing-other-enhancements-to';
  us := 'https://www.federalregister.gov/documents/2018/04/13/2018-07962/ending-catch-and-release-at-the-border-of-the-united-states-and-directing-other-enhancements-to';

  SELECT id INTO m_presidential_memorandum_83_fr_16179
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 83 FR 16179'
   LIMIT 1;

  IF m_presidential_memorandum_83_fr_16179 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 83 FR 16179',
       'Ending "Catch and Release" at the Border of the United States and Directing Other Enhancements to Immigration Enforcement',
       'Ending "Catch and Release" at the Border of the United States and Directing Other Enhancements to Immigration Enforcement',
       'Signed 2018-04-06 and published at 83 FR 16179 on 2018-04-13. Directed steps to end catch and release at the border.',
       NULL, TIMESTAMPTZ '2018-04-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"83 FR 16179","frDocumentNumber":"2018-07962"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_83_fr_16179;
    RAISE NOTICE 'created vr_measures Presidential Memorandum, 83 FR 16179 as id %', m_presidential_memorandum_83_fr_16179;
  END IF;

  IF m_presidential_memorandum_83_fr_16179 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_83_fr_16179 AND issue_key = 'asylum_rules') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_83_fr_16179, 'asylum_rules', 90, true, 'yea_supports',
         'Section 2 is titled ''Ending "Catch and Release"'' and requires a report detailing ''all measures that their respective departments have pursued or are pursuing to expeditiously end "catch and release" practices.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_83_fr_16179, 'trump', 'issued', true, TIMESTAMPTZ '2018-04-06T00:00:00Z', u,
       'Signed Presidential Memorandum, 83 FR 16179 on 2018-04-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_83_fr_16179 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-04-13T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum of April 6, 2018 document record',
             us,
             'Signed April 6, 2018 and published April 13, 2018 at 83 FR 16179. The register''s record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-04-13T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 30. Presidential Memorandum, 82 FR 39007 - Addressing China's Laws, Policies, Practices, and Actions Related to Intellectual Property, Innovation, and Technology
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/08/17/2017-17528/addressing-chinas-laws-policies-practices-and-actions-related-to-intellectual-property-innovation';
  us := 'https://www.federalregister.gov/documents/2017/08/17/2017-17528/addressing-chinas-laws-policies-practices-and-actions-related-to-intellectual-property-innovation';

  SELECT id INTO m_presidential_memorandum_82_fr_39007
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 82 FR 39007'
   LIMIT 1;

  IF m_presidential_memorandum_82_fr_39007 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 82 FR 39007',
       'Addressing China''s Laws, Policies, Practices, and Actions Related to Intellectual Property, Innovation, and Technology',
       'Addressing China''s Laws, Policies, Practices, and Actions Related to Intellectual Property, Innovation, and Technology',
       'Signed 2017-08-14 and published at 82 FR 39007 on 2017-08-17. Directed consideration of a Section 301 investigation into China''s intellectual-property and technology-transfer practices.',
       NULL, TIMESTAMPTZ '2017-08-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"82 FR 39007","frDocumentNumber":"2017-17528"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_82_fr_39007;
    RAISE NOTICE 'created vr_measures Presidential Memorandum, 82 FR 39007 as id %', m_presidential_memorandum_82_fr_39007;
  END IF;

  IF m_presidential_memorandum_82_fr_39007 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_39007 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_39007, 'china_policy', 90, true, 'yea_supports',
         'Section 1 says ''China has implemented laws, policies, and practices'' on intellectual property and technology transfer, and the memorandum directs the Trade Representative to consider investigating them.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_82_fr_39007, 'trump', 'issued', true, TIMESTAMPTZ '2017-08-14T00:00:00Z', u,
       'Signed Presidential Memorandum, 82 FR 39007 on 2017-08-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_82_fr_39007 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-08-17T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum of August 14, 2017 document record',
             us,
             'Signed August 14, 2017 and published August 17, 2017 at 82 FR 39007. The register''s record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-08-17T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 31. Proclamation 9844 - Declaring a National Emergency Concerning the Southern Border of the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/02/20/2019-03011/declaring-a-national-emergency-concerning-the-southern-border-of-the-united-states';
  us := 'https://www.federalregister.gov/documents/2019/02/20/2019-03011/declaring-a-national-emergency-concerning-the-southern-border-of-the-united-states';

  SELECT id INTO m_proclamation_9844
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9844'
   LIMIT 1;

  IF m_proclamation_9844 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9844',
       'Declaring a National Emergency Concerning the Southern Border of the United States',
       'Declaring a National Emergency Concerning the Southern Border of the United States',
       'Signed 2019-02-15 and published at 84 FR 4949 on 2019-02-20. Declared a national emergency concerning the southern border and directed military support for border security.',
       NULL, TIMESTAMPTZ '2019-02-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9844","frCitation":"84 FR 4949","frDocumentNumber":"2019-03011"}'::jsonb)
    RETURNING id INTO m_proclamation_9844;
    RAISE NOTICE 'created vr_measures Proclamation 9844 as id %', m_proclamation_9844;
  END IF;

  IF m_proclamation_9844 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9844 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9844, 'border_security', 90, true, 'yea_supports',
         'Section 1 directs the Secretary of Defense to order Ready Reserve units to active duty ''to assist and support the activities of the Secretary of Homeland Security at the southern border.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9844, 'trump', 'issued', true, TIMESTAMPTZ '2019-02-15T00:00:00Z', u,
       'Signed Proclamation 9844 on 2019-02-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9844 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-02-20T00:00:00Z',
             'Signed by the President and published in the Federal Register',
             'Federal Register — Proclamation 9844 document record',
             us,
             'Signed February 15, 2019 and published February 20, 2019 at 84 FR 4949. The register''s record for this document carries no disposition note revoking or superseding it, so it stands as published by later presidential action. This is a statement about the register''s record of presidential action and is not a statement about any challenge to the document.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-02-20T00:00:00Z');
    END IF;
  END IF;
END $$;
