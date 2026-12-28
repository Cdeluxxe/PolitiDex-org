-- -----------------------------------------------------------------------------
-- Executive Enactment Record - wave 28: Trump Term 1 executive actions, batch 3.
--    Forty first-term executive orders of President Donald J. Trump not
--    previously on file, from Executive Order 13866 through Executive Order 13909,
--    skipping those already on file.
-- -----------------------------------------------------------------------------
-- Rolls forward from the earlier seed waves. Changes NO schema and edits
-- no applied migration: it inserts into vr_measures, vr_measure_issues,
-- vr_positions and vr_exec_action_status only, every insert is guarded, and
-- re-applying is a no-op.
--
-- Curated source of truth: db/exec-action-seed.json. scripts/test-exec-seed.mjs
-- reads every listed wave together and asserts that every citation, date and
-- issue key in that file appears in one of them.
--
-- Numbers, signing dates, publication dates, citations, URLs and disposition
-- notes are the Federal Register document records.
--
-- Issue mappings carry no weight. An order either maps to a canonical issue with
-- a direction or is left unmapped. The weight column is not written here, so it
-- takes its column default. Eleven routine administrative or out-of-taxonomy orders
-- are filed with no issue row: Executive Orders 13866, 13869, 13880, 13882, 13883, 13889, 13894, 13900, 13901, 13906,
-- and 13907.
--
-- Issue rows are guarded by NOT EXISTS on (measure_id, issue_key), as in waves
-- 15 and later, because the unique index was widened to include support_meaning.
--
-- APPEND-ONLY
-- No UPDATE, no DELETE, no ALTER.
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  m_executive_order_13866                  integer;
  m_executive_order_13867                  integer;
  m_executive_order_13869                  integer;
  m_executive_order_13870                  integer;
  m_executive_order_13871                  integer;
  m_executive_order_13872                  integer;
  m_executive_order_13873                  integer;
  m_executive_order_13874                  integer;
  m_executive_order_13875                  integer;
  m_executive_order_13876                  integer;
  m_executive_order_13879                  integer;
  m_executive_order_13880                  integer;
  m_executive_order_13881                  integer;
  m_executive_order_13882                  integer;
  m_executive_order_13883                  integer;
  m_executive_order_13884                  integer;
  m_executive_order_13885                  integer;
  m_executive_order_13886                  integer;
  m_executive_order_13887                  integer;
  m_executive_order_13888                  integer;
  m_executive_order_13889                  integer;
  m_executive_order_13891                  integer;
  m_executive_order_13892                  integer;
  m_executive_order_13893                  integer;
  m_executive_order_13894                  integer;
  m_executive_order_13895                  integer;
  m_executive_order_13896                  integer;
  m_executive_order_13897                  integer;
  m_executive_order_13898                  integer;
  m_executive_order_13899                  integer;
  m_executive_order_13900                  integer;
  m_executive_order_13901                  integer;
  m_executive_order_13902                  integer;
  m_executive_order_13903                  integer;
  m_executive_order_13904                  integer;
  m_executive_order_13905                  integer;
  m_executive_order_13906                  integer;
  m_executive_order_13907                  integer;
  m_executive_order_13908                  integer;
  m_executive_order_13909                  integer;
  pos            integer;
  u              text;
  us             text;
BEGIN

  -- -----------------------------------------------------------------------------
  -- 1. Executive Order 13866 - Adjustments of Certain Rates of Pay
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/04/02/2019-06548/adjustments-of-certain-rates-of-pay';
  us := 'https://www.federalregister.gov/documents/2019/04/02/2019-06548/adjustments-of-certain-rates-of-pay';

  SELECT id INTO m_executive_order_13866
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13866'
   LIMIT 1;

  IF m_executive_order_13866 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13866',
       'Adjustments of Certain Rates of Pay',
       'Adjustments of Certain Rates of Pay',
       'Signed 2019-03-28 and published at 84 FR 12853 on 2019-04-02. Set the 2019 pay schedules for federal civilian employees, the uniformed services and other federal pay systems, superseding Executive Order 13856.',
       NULL, TIMESTAMPTZ '2019-03-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13866", "frCitation": "84 FR 12853", "frDocumentNumber": "2019-06548"}'::jsonb)
    RETURNING id INTO m_executive_order_13866;
  END IF;

  IF m_executive_order_13866 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13866, 'trump', 'issued', true, TIMESTAMPTZ '2019-03-28T00:00:00Z', u,
       'Signed Executive Order 13866 on 2019-03-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13866 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-04-02T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13866 document record, 84 FR 12853',
             'https://www.federalregister.gov/documents/2019/04/02/2019-06548/adjustments-of-certain-rates-of-pay',
             'Signed March 28, 2019 and published April 2, 2019 at 84 FR 12853. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-04-02T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2020-01-01T00:00:00Z',
             'Executive Order 13901 of December 26, 2019, signed by the same President',
             'Federal Register — Executive Order 13901, Adjustments of Certain Rates of Pay, 84 FR 72213',
             'https://www.federalregister.gov/documents/2019/12/30/2019-28286/adjustments-of-certain-rates-of-pay',
             'Section 8 of Executive Order 13901 reads: ''Executive Order 13866 of March 28, 2019, is superseded as of the effective dates specified in section 7 of this order.'' Section 7 makes the uniformed services schedule effective January 1, 2020 and the other schedules effective on the first day of the first applicable pay period beginning on or after January 1, 2020. The order no longer stands as the operative instrument. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2020-01-01T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 2. Executive Order 13867 - Issuance of Permits With Respect to Facilities and Land Transportation Crossings at the International Boundaries of the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/04/15/2019-07645/issuance-of-permits-with-respect-to-facilities-and-land-transportation-crossings-at-the';
  us := 'https://www.federalregister.gov/documents/2019/04/15/2019-07645/issuance-of-permits-with-respect-to-facilities-and-land-transportation-crossings-at-the';

  SELECT id INTO m_executive_order_13867
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13867'
   LIMIT 1;

  IF m_executive_order_13867 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13867',
       'Issuance of Permits With Respect to Facilities and Land Transportation Crossings at the International Boundaries of the United States',
       'Issuance of Permits With Respect to Facilities and Land Transportation Crossings at the International Boundaries of the United States',
       'Signed 2019-04-10 and published at 84 FR 15491 on 2019-04-15. Revised the process for Presidential permits for pipelines, bridges, border crossings and other facilities at the international boundaries, directing the Secretary of State to adopt procedures completable within 60 days, and revoked Executive Orders 11423 and 13337.',
       NULL, TIMESTAMPTZ '2019-04-10T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13867", "frCitation": "84 FR 15491", "frDocumentNumber": "2019-07645"}'::jsonb)
    RETURNING id INTO m_executive_order_13867;
  END IF;

  IF m_executive_order_13867 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13867 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13867, 'permitting_reform', true, 'yea_supports',
         'Section 1 says earlier executive actions and regulations ''have unnecessarily complicated the Presidential permitting process'' and that the order revises the process for permits covering facilities and land transportation crossings at the international boundaries. Section 2(a) directs the Secretary of State to adopt procedures so the listed steps ''can be completed within 60 days of the receipt of an application for a Presidential permit.''', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13867 AND issue_key = 'infrastructure') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13867, 'infrastructure', false, 'yea_supports',
         'Section 1 says the earlier process was ''hindering the economic development of the United States'' and that the order is meant ''to promote cross-border infrastructure.'' Section 2(b) covers pipelines, bridges, and border crossings for motor and rail vehicles.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13867, 'trump', 'issued', true, TIMESTAMPTZ '2019-04-10T00:00:00Z', u,
       'Signed Executive Order 13867 on 2019-04-10. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13867 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-04-15T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13867 document record, 84 FR 15491',
             'https://www.federalregister.gov/documents/2019/04/15/2019-07645/issuance-of-permits-with-respect-to-facilities-and-land-transportation-crossings-at-the',
             'Signed April 10, 2019 and published April 15, 2019 at 84 FR 15491. The register''s disposition record for this document reads: ''See: EO 10485, September 3, 1953; EO 10530 of May 10, 1954 Revokes: EO 11423 of August 16, 1968; EO 13337, April 30, 2004''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-04-15T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 3. Executive Order 13869 - Transferring Responsibility for Background Investigations to the Department of Defense
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/04/29/2019-08797/transferring-responsibility-for-background-investigations-to-the-department-of-defense';
  us := 'https://www.federalregister.gov/documents/2019/04/29/2019-08797/transferring-responsibility-for-background-investigations-to-the-department-of-defense';

  SELECT id INTO m_executive_order_13869
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13869'
   LIMIT 1;

  IF m_executive_order_13869 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13869',
       'Transferring Responsibility for Background Investigations to the Department of Defense',
       'Transferring Responsibility for Background Investigations to the Department of Defense',
       'Signed 2019-04-24 and published at 84 FR 18125 on 2019-04-29. Transferred primary responsibility for conducting federal background investigations from the Office of Personnel Management to the Department of Defense, renamed the Defense Security Service as the Defense Counterintelligence and Security Agency, and ordered a review of federal vetting policies.',
       NULL, TIMESTAMPTZ '2019-04-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13869", "frCitation": "84 FR 18125", "frDocumentNumber": "2019-08797"}'::jsonb)
    RETURNING id INTO m_executive_order_13869;
  END IF;

  IF m_executive_order_13869 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13869, 'trump', 'issued', true, TIMESTAMPTZ '2019-04-24T00:00:00Z', u,
       'Signed Executive Order 13869 on 2019-04-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13869 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-04-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13869 document record, 84 FR 18125',
             'https://www.federalregister.gov/documents/2019/04/29/2019-08797/transferring-responsibility-for-background-investigations-to-the-department-of-defense',
             'Signed April 24, 2019 and published April 29, 2019 at 84 FR 18125. The register''s disposition record for this document reads: ''Amends: EO 13467, June 30, 2008; EO 12171, November 18, 1979 See: EO 13488, January 16, 2009''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-04-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 4. Executive Order 13870 - America's Cybersecurity Workforce
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/05/09/2019-09750/americas-cybersecurity-workforce';
  us := 'https://www.federalregister.gov/documents/2019/05/09/2019-09750/americas-cybersecurity-workforce';

  SELECT id INTO m_executive_order_13870
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13870'
   LIMIT 1;

  IF m_executive_order_13870 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13870',
       'America''s Cybersecurity Workforce',
       'America''s Cybersecurity Workforce',
       'Signed 2019-05-02 and published at 84 FR 20523 on 2019-05-09. Directed steps to strengthen the federal cybersecurity workforce, including a rotational assignment program, use of the NICE Framework in contracts, cybersecurity aptitude assessments, awards, and an annual President''s Cup Cybersecurity Competition.',
       NULL, TIMESTAMPTZ '2019-05-02T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13870", "frCitation": "84 FR 20523", "frDocumentNumber": "2019-09750"}'::jsonb)
    RETURNING id INTO m_executive_order_13870;
  END IF;

  IF m_executive_order_13870 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13870 AND issue_key = 'cybersecurity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13870, 'cybersecurity', true, 'yea_supports',
         'Section 1(a) calls America''s cybersecurity workforce ''a strategic asset that protects the American people, the homeland, and the American way of life.'' Section 2(a) directs the Secretary of Homeland Security to establish a cybersecurity rotational assignment program, and section 2(e) creates an annual President''s Cup Cybersecurity Competition.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13870, 'trump', 'issued', true, TIMESTAMPTZ '2019-05-02T00:00:00Z', u,
       'Signed Executive Order 13870 on 2019-05-02. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13870 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-05-09T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13870 document record, 84 FR 20523',
             'https://www.federalregister.gov/documents/2019/05/09/2019-09750/americas-cybersecurity-workforce',
             'Signed May 2, 2019 and published May 9, 2019 at 84 FR 20523. The register''s disposition record for this document reads: ''See:  EO 13800, May 11, 2017;  EO 10694, January 10, 1957''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-05-09T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 5. Executive Order 13871 - Imposing Sanctions With Respect to the Iron, Steel, Aluminum, and Copper Sectors of Iran
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/05/10/2019-09877/imposing-sanctions-with-respect-to-the-iron-steel-aluminum-and-copper-sectors-of-iran';
  us := 'https://www.federalregister.gov/documents/2019/05/10/2019-09877/imposing-sanctions-with-respect-to-the-iron-steel-aluminum-and-copper-sectors-of-iran';

  SELECT id INTO m_executive_order_13871
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13871'
   LIMIT 1;

  IF m_executive_order_13871 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13871',
       'Imposing Sanctions With Respect to the Iron, Steel, Aluminum, and Copper Sectors of Iran',
       'Imposing Sanctions With Respect to the Iron, Steel, Aluminum, and Copper Sectors of Iran',
       'Signed 2019-05-08 and published at 84 FR 20761 on 2019-05-10. Blocked property of persons operating in the iron, steel, aluminum and copper sectors of Iran and authorized sanctions on foreign financial institutions that facilitate significant transactions with those sectors.',
       NULL, TIMESTAMPTZ '2019-05-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13871", "frCitation": "84 FR 20761", "frDocumentNumber": "2019-09877"}'::jsonb)
    RETURNING id INTO m_executive_order_13871;
  END IF;

  IF m_executive_order_13871 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13871 AND issue_key = 'iran_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13871, 'iran_policy', true, 'yea_supports',
         'The order finds it is United States policy ''to deny the Iranian government revenue, including revenue derived from the export of products from Iran''s iron, steel, aluminum, and copper sectors.'' Section 1(a) blocks property of persons determined to operate in those sectors of Iran.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13871, 'trump', 'issued', true, TIMESTAMPTZ '2019-05-08T00:00:00Z', u,
       'Signed Executive Order 13871 on 2019-05-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13871 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-05-10T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13871 document record, 84 FR 20761',
             'https://www.federalregister.gov/documents/2019/05/10/2019-09877/imposing-sanctions-with-respect-to-the-iron-steel-aluminum-and-copper-sectors-of-iran',
             'Signed May 8, 2019 and published May 10, 2019 at 84 FR 20761. The register''s disposition record for this document reads: ''See: EO 12957, March 15, 1995; Notice of March 2, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-05-10T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 6. Executive Order 13872 - Economic Empowerment of Asian Americans and Pacific Islanders
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/05/16/2019-10398/economic-empowerment-of-asian-americans-and-pacific-islanders';
  us := 'https://www.federalregister.gov/documents/2019/05/16/2019-10398/economic-empowerment-of-asian-americans-and-pacific-islanders';

  SELECT id INTO m_executive_order_13872
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13872'
   LIMIT 1;

  IF m_executive_order_13872 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13872',
       'Economic Empowerment of Asian Americans and Pacific Islanders',
       'Economic Empowerment of Asian Americans and Pacific Islanders',
       'Signed 2019-05-13 and published at 84 FR 22321 on 2019-05-16. Established the President''s Advisory Commission on Asian Americans and Pacific Islanders and the White House Initiative on Asian Americans and Pacific Islanders to broaden access by AAPI employers and communities to economic resources and opportunities.',
       NULL, TIMESTAMPTZ '2019-05-13T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13872", "frCitation": "84 FR 22321", "frDocumentNumber": "2019-10398"}'::jsonb)
    RETURNING id INTO m_executive_order_13872;
  END IF;

  IF m_executive_order_13872 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13872 AND issue_key = 'econ_smallbiz') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13872, 'econ_smallbiz', true, 'yea_supports',
         'Section 1 notes that that more than 1.9 million AAPI-owned enterprises include ''small sole-proprietorships that need assistance to access available resources such as business development counseling, small-business loans, and government procurement opportunities.'' The order establishes the President''s Advisory Commission on Asian Americans and Pacific Islanders and the White House Initiative on Asian Americans and Pacific Islanders to broaden that access.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13872, 'trump', 'issued', true, TIMESTAMPTZ '2019-05-13T00:00:00Z', u,
       'Signed Executive Order 13872 on 2019-05-13. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13872 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-05-16T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13872 document record, 84 FR 22321',
             'https://www.federalregister.gov/documents/2019/05/16/2019-10398/economic-empowerment-of-asian-americans-and-pacific-islanders',
             'Signed May 13, 2019 and published May 16, 2019 at 84 FR 22321. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-05-16T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-05-28T00:00:00Z',
             'Executive Order 14031 of May 28, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 14031, 86 FR 29675',
             'https://www.federalregister.gov/documents/2021/06/03/2021-11792/advancing-equity-justice-and-opportunity-for-asian-americans-native-hawaiians-and-pacific-islanders',
             'The disposition note on the register''s own record for this document reads: ''Superseded by: EO 14031, May 28, 2021.'' The order no longer stands as the operative instrument. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-05-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 7. Executive Order 13873 - Securing the Information and Communications Technology and Services Supply Chain
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/05/17/2019-10538/securing-the-information-and-communications-technology-and-services-supply-chain';
  us := 'https://www.federalregister.gov/documents/2019/05/17/2019-10538/securing-the-information-and-communications-technology-and-services-supply-chain';

  SELECT id INTO m_executive_order_13873
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13873'
   LIMIT 1;

  IF m_executive_order_13873 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13873',
       'Securing the Information and Communications Technology and Services Supply Chain',
       'Securing the Information and Communications Technology and Services Supply Chain',
       'Signed 2019-05-15 and published at 84 FR 22689 on 2019-05-17. Declared a national emergency over threats to the information and communications technology and services supply chain and authorized the Secretary of Commerce to prohibit transactions involving technology supplied by persons tied to foreign adversaries.',
       NULL, TIMESTAMPTZ '2019-05-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13873", "frCitation": "84 FR 22689", "frDocumentNumber": "2019-10538"}'::jsonb)
    RETURNING id INTO m_executive_order_13873;
  END IF;

  IF m_executive_order_13873 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13873 AND issue_key = 'cybersecurity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13873, 'cybersecurity', true, 'yea_supports',
         'The order finds that foreign adversaries are ''creating and exploiting vulnerabilities in information and communications technology and services'' to commit malicious cyber-enabled actions. Section 1(a) prohibits transactions in such technology supplied by persons owned or controlled by a foreign adversary where the transaction poses an undue risk of sabotage or catastrophic effects on critical infrastructure.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13873, 'trump', 'issued', true, TIMESTAMPTZ '2019-05-15T00:00:00Z', u,
       'Signed Executive Order 13873 on 2019-05-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13873 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-05-17T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13873 document record, 84 FR 22689',
             'https://www.federalregister.gov/documents/2019/05/17/2019-10538/securing-the-information-and-communications-technology-and-services-supply-chain',
             'Signed May 15, 2019 and published May 17, 2019 at 84 FR 22689. The register''s disposition record for this document reads: ''See: EO 13636, February 12, 2013; Notice of May 11, 2026 / Amended by: EO 14117, February 28, 2024''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. A later amendment (Amended by: EO 14117, February 28, 2024) changed it but did not revoke it. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-05-17T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 8. Executive Order 13874 - Modernizing the Regulatory Framework for Agricultural Biotechnology Products
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/06/14/2019-12802/modernizing-the-regulatory-framework-for-agricultural-biotechnology-products';
  us := 'https://www.federalregister.gov/documents/2019/06/14/2019-12802/modernizing-the-regulatory-framework-for-agricultural-biotechnology-products';

  SELECT id INTO m_executive_order_13874
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13874'
   LIMIT 1;

  IF m_executive_order_13874 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13874',
       'Modernizing the Regulatory Framework for Agricultural Biotechnology Products',
       'Modernizing the Regulatory Framework for Agricultural Biotechnology Products',
       'Signed 2019-06-11 and published at 84 FR 27899 on 2019-06-14. Directed federal agencies to streamline the regulatory framework for agricultural biotechnology products, exempt low-risk products from undue regulation, and plan a unified web-based platform for regulatory information.',
       NULL, TIMESTAMPTZ '2019-06-11T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13874", "frCitation": "84 FR 27899", "frDocumentNumber": "2019-12802"}'::jsonb)
    RETURNING id INTO m_executive_order_13874;
  END IF;

  IF m_executive_order_13874 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13874 AND issue_key = 'gmo_rules') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13874, 'gmo_rules', true, 'yea_opposes',
         'Section 4 directs the Agriculture Department, EPA and FDA to identify regulations that can be streamlined and, ''use existing statutory authority, as appropriate, to exempt low-risk products of agricultural biotechnology from undue regulation.'' Section 3 says regulation should be ''proportionate responses to the risks such products pose,'' which loosens rather than strengthens safety review of genetically engineered products.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13874 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13874, 'rural_ag', false, 'yea_supports',
         'Section 1 says biotechnology can ''raise the productivity of the American farmer'' and enhance rural prosperity. Section 6(a) directs review of rules on genome-edited specialty crops, ''in particular those that are likely to benefit rural communities significantly.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13874, 'trump', 'issued', true, TIMESTAMPTZ '2019-06-11T00:00:00Z', u,
       'Signed Executive Order 13874 on 2019-06-11. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13874 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-06-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13874 document record, 84 FR 27899',
             'https://www.federalregister.gov/documents/2019/06/14/2019-12802/modernizing-the-regulatory-framework-for-agricultural-biotechnology-products',
             'Signed June 11, 2019 and published June 14, 2019 at 84 FR 27899. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-06-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 9. Executive Order 13875 - Evaluating and Improving the Utility of Federal Advisory Committees
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/06/19/2019-13175/evaluating-and-improving-the-utility-of-federal-advisory-committees';
  us := 'https://www.federalregister.gov/documents/2019/06/19/2019-13175/evaluating-and-improving-the-utility-of-federal-advisory-committees';

  SELECT id INTO m_executive_order_13875
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13875'
   LIMIT 1;

  IF m_executive_order_13875 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13875',
       'Evaluating and Improving the Utility of Federal Advisory Committees',
       'Evaluating and Improving the Utility of Federal Advisory Committees',
       'Signed 2019-06-14 and published at 84 FR 28711 on 2019-06-19. Required each agency to terminate at least one-third of its discretionary advisory committees by September 30, 2019 and capped the government-wide total of eligible committees at 350.',
       NULL, TIMESTAMPTZ '2019-06-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13875", "frCitation": "84 FR 28711", "frDocumentNumber": "2019-13175"}'::jsonb)
    RETURNING id INTO m_executive_order_13875;
  END IF;

  IF m_executive_order_13875 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13875 AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13875, 'gov_waste', true, 'yea_supports',
         'Section 1(b) requires each agency to terminate at least one-third of its current committees established under section 9(a)(2) of FACA, including committees where ''the cost of operation is excessive in relation to the benefits to the Federal Government.'' Section 2 caps the combined total of eligible committees at 350.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13875, 'trump', 'issued', true, TIMESTAMPTZ '2019-06-14T00:00:00Z', u,
       'Signed Executive Order 13875 on 2019-06-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13875 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-06-19T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13875 document record, 84 FR 28711',
             'https://www.federalregister.gov/documents/2019/06/19/2019-13175/evaluating-and-improving-the-utility-of-federal-advisory-committees',
             'Signed June 14, 2019 and published June 19, 2019 at 84 FR 28711. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-06-19T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-01-20T00:00:00Z',
             'Executive Order 13992 of January 20, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13875 document record, disposition notes',
             'https://www.federalregister.gov/documents/2019/06/19/2019-13175/evaluating-and-improving-the-utility-of-federal-advisory-committees',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 13992, January 20, 2021''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 10. Executive Order 13876 - Imposing Sanctions With Respect to Iran
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/06/26/2019-13793/imposing-sanctions-with-respect-to-iran';
  us := 'https://www.federalregister.gov/documents/2019/06/26/2019-13793/imposing-sanctions-with-respect-to-iran';

  SELECT id INTO m_executive_order_13876
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13876'
   LIMIT 1;

  IF m_executive_order_13876 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13876',
       'Imposing Sanctions With Respect to Iran',
       'Imposing Sanctions With Respect to Iran',
       'Signed 2019-06-24 and published at 84 FR 30573 on 2019-06-26. Blocked property of the Supreme Leader of Iran, the Supreme Leader''s Office, and Iranian officials appointed by the Supreme Leader, and authorized sanctions on foreign financial institutions dealing with them.',
       NULL, TIMESTAMPTZ '2019-06-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13876", "frCitation": "84 FR 30573", "frDocumentNumber": "2019-13793"}'::jsonb)
    RETURNING id INTO m_executive_order_13876;
  END IF;

  IF m_executive_order_13876 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13876 AND issue_key = 'iran_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13876, 'iran_policy', true, 'yea_supports',
         'The order cites actions of the Government of Iran and Iranian-backed proxies ''taken to destabilize the Middle East, promote international terrorism, and advance Iran''s ballistic missile program.'' Section 1(a) blocks property of the Supreme Leader of Iran and the Supreme Leader''s Office and of officials appointed by them.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13876, 'trump', 'issued', true, TIMESTAMPTZ '2019-06-24T00:00:00Z', u,
       'Signed Executive Order 13876 on 2019-06-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13876 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-06-26T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13876 document record, 84 FR 30573',
             'https://www.federalregister.gov/documents/2019/06/26/2019-13793/imposing-sanctions-with-respect-to-iran',
             'Signed June 24, 2019 and published June 26, 2019 at 84 FR 30573. The register''s disposition record for this document reads: ''See: EO 12957, March 15, 1995; Notice of March 2, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-06-26T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 11. Executive Order 13879 - Advancing American Kidney Health
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/07/15/2019-15159/advancing-american-kidney-health';
  us := 'https://www.federalregister.gov/documents/2019/07/15/2019-15159/advancing-american-kidney-health';

  SELECT id INTO m_executive_order_13879
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13879'
   LIMIT 1;

  IF m_executive_order_13879 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13879',
       'Advancing American Kidney Health',
       'Advancing American Kidney Health',
       'Signed 2019-07-10 and published at 84 FR 33817 on 2019-07-15. Set a policy to advance American kidney health and directed payment models, an awareness initiative, support for artificial kidney development, and modernization of the organ transplant system.',
       NULL, TIMESTAMPTZ '2019-07-10T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13879", "frCitation": "84 FR 33817", "frDocumentNumber": "2019-15159"}'::jsonb)
    RETURNING id INTO m_executive_order_13879;
  END IF;

  IF m_executive_order_13879 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13879 AND issue_key = 'healthcare') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13879, 'healthcare', true, 'yea_supports',
         'Section 2 sets policy to ''prevent kidney failure whenever possible,'' increase patient choice through affordable alternative treatments, and increase access to kidney transplants. Sections 4 and 5 direct the selection of payment models focused on earlier care, home dialysis and transplants.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13879 AND issue_key = 'medicare') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13879, 'medicare', false, 'yea_supports',
         'Section 4 says the model should broaden ''the range of care and Medicare payment options'' for patients with advanced kidney disease. Section 5 selects a model to evaluate payment incentives for home dialysis and kidney transplants ''for Medicare beneficiaries on dialysis.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13879, 'trump', 'issued', true, TIMESTAMPTZ '2019-07-10T00:00:00Z', u,
       'Signed Executive Order 13879 on 2019-07-10. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13879 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-07-15T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13879 document record, 84 FR 33817',
             'https://www.federalregister.gov/documents/2019/07/15/2019-15159/advancing-american-kidney-health',
             'Signed July 10, 2019 and published July 15, 2019 at 84 FR 33817. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-07-15T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 12. Executive Order 13880 - Collecting Information About Citizenship Status in Connection With the Decennial Census
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/07/16/2019-15222/collecting-information-about-citizenship-status-in-connection-with-the-decennial-census';
  us := 'https://www.federalregister.gov/documents/2019/07/16/2019-15222/collecting-information-about-citizenship-status-in-connection-with-the-decennial-census';

  SELECT id INTO m_executive_order_13880
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13880'
   LIMIT 1;

  IF m_executive_order_13880 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13880',
       'Collecting Information About Citizenship Status in Connection With the Decennial Census',
       'Collecting Information About Citizenship Status in Connection With the Decennial Census',
       'Signed 2019-07-11 and published at 84 FR 33821 on 2019-07-16. Ordered all executive departments and agencies to provide the Commerce Department maximum assistance in determining the number of citizens and non-citizens, established an interagency working group on administrative records, and directed consideration of a citizenship question on the 2030 census.',
       NULL, TIMESTAMPTZ '2019-07-11T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13880", "frCitation": "84 FR 33821", "frDocumentNumber": "2019-15222"}'::jsonb)
    RETURNING id INTO m_executive_order_13880;
  END IF;

  IF m_executive_order_13880 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13880, 'trump', 'issued', true, TIMESTAMPTZ '2019-07-11T00:00:00Z', u,
       'Signed Executive Order 13880 on 2019-07-11. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13880 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-07-16T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13880 document record, 84 FR 33821',
             'https://www.federalregister.gov/documents/2019/07/16/2019-15222/collecting-information-about-citizenship-status-in-connection-with-the-decennial-census',
             'Signed July 11, 2019 and published July 16, 2019 at 84 FR 33821. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-07-16T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-01-20T00:00:00Z',
             'Executive Order 13986 of January 20, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13880 document record, disposition notes',
             'https://www.federalregister.gov/documents/2019/07/16/2019-15222/collecting-information-about-citizenship-status-in-connection-with-the-decennial-census',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 13986, January 20, 2021''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 13. Executive Order 13881 - Maximizing Use of American-Made Goods, Products, and Materials
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/07/18/2019-15449/maximizing-use-of-american-made-goods-products-and-materials';
  us := 'https://www.federalregister.gov/documents/2019/07/18/2019-15449/maximizing-use-of-american-made-goods-products-and-materials';

  SELECT id INTO m_executive_order_13881
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13881'
   LIMIT 1;

  IF m_executive_order_13881 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13881',
       'Maximizing Use of American-Made Goods, Products, and Materials',
       'Maximizing Use of American-Made Goods, Products, and Materials',
       'Signed 2019-07-15 and published at 84 FR 34257 on 2019-07-18. Directed the Federal Acquisition Regulatory Council to consider proposing stricter domestic content thresholds and price preferences under the Buy American Act, and superseded inconsistent parts of Executive Order 10582.',
       NULL, TIMESTAMPTZ '2019-07-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13881", "frCitation": "84 FR 34257", "frDocumentNumber": "2019-15449"}'::jsonb)
    RETURNING id INTO m_executive_order_13881;
  END IF;

  IF m_executive_order_13881 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13881 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13881, 'econ_trade', true, 'yea_supports',
         'Section 1(a) says the Administration ''shall enforce the Buy American Act to the greatest extent permitted by law.'' Section 2(a) directs the FAR Council to consider raising the foreign content test to 5 percent for iron and steel and 45 percent for other products, and raising the price differential to 20 percent, or 30 percent for small businesses.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13881, 'trump', 'issued', true, TIMESTAMPTZ '2019-07-15T00:00:00Z', u,
       'Signed Executive Order 13881 on 2019-07-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13881 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-07-18T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13881 document record, 84 FR 34257',
             'https://www.federalregister.gov/documents/2019/07/18/2019-15449/maximizing-use-of-american-made-goods-products-and-materials',
             'Signed July 15, 2019 and published July 18, 2019 at 84 FR 34257. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-07-18T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-01-25T00:00:00Z',
             'Executive Order 14005 of January 25, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 14005, 86 FR 7475',
             'https://www.federalregister.gov/documents/2021/01/28/2021-02038/ensuring-the-future-is-made-in-all-of-america-by-all-of-americas-workers',
             'The disposition note on the register''s own record for this document reads: ''Superseded by: EO 14005, January 25, 2021.'' The order no longer stands as the operative instrument. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-01-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 14. Executive Order 13882 - Blocking Property and Suspending Entry of Certain Persons Contributing to the Situation in Mali
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/07/30/2019-16383/blocking-property-and-suspending-entry-of-certain-persons-contributing-to-the-situation-in-mali';
  us := 'https://www.federalregister.gov/documents/2019/07/30/2019-16383/blocking-property-and-suspending-entry-of-certain-persons-contributing-to-the-situation-in-mali';

  SELECT id INTO m_executive_order_13882
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13882'
   LIMIT 1;

  IF m_executive_order_13882 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13882',
       'Blocking Property and Suspending Entry of Certain Persons Contributing to the Situation in Mali',
       'Blocking Property and Suspending Entry of Certain Persons Contributing to the Situation in Mali',
       'Signed 2019-07-26 and published at 84 FR 37055 on 2019-07-30. Declared a national emergency with respect to the situation in Mali and blocked property and suspended entry of persons contributing to it, including those undermining the peace process or committing serious human rights abuses.',
       NULL, TIMESTAMPTZ '2019-07-26T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13882", "frCitation": "84 FR 37055", "frDocumentNumber": "2019-16383"}'::jsonb)
    RETURNING id INTO m_executive_order_13882;
  END IF;

  IF m_executive_order_13882 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13882, 'trump', 'issued', true, TIMESTAMPTZ '2019-07-26T00:00:00Z', u,
       'Signed Executive Order 13882 on 2019-07-26. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13882 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-07-30T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13882 document record, 84 FR 37055',
             'https://www.federalregister.gov/documents/2019/07/30/2019-16383/blocking-property-and-suspending-entry-of-certain-persons-contributing-to-the-situation-in-mali',
             'Signed July 26, 2019 and published July 30, 2019 at 84 FR 37055. The register''s disposition record for this document reads: ''See: Notice of July 20, 2021, 86 FR 38903; Notice of July 21, 2025, 86 FR 38903; Notice of July 21, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-07-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 15. Executive Order 13883 - Administration of Proliferation Sanctions and Amendment of Executive Order 12851
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/08/05/2019-16879/administration-of-proliferation-sanctions-and-amendment-of-executive-order-12851';
  us := 'https://www.federalregister.gov/documents/2019/08/05/2019-16879/administration-of-proliferation-sanctions-and-amendment-of-executive-order-12851';

  SELECT id INTO m_executive_order_13883
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13883'
   LIMIT 1;

  IF m_executive_order_13883 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13883',
       'Administration of Proliferation Sanctions and Amendment of Executive Order 12851',
       'Administration of Proliferation Sanctions and Amendment of Executive Order 12851',
       'Signed 2019-08-01 and published at 84 FR 38113 on 2019-08-05. Directed the Treasury Secretary to implement certain proliferation sanctions selected under the Chemical and Biological Weapons Control and Warfare Elimination Act and amended Executive Order 12851 to delegate related authorities to Treasury.',
       NULL, TIMESTAMPTZ '2019-08-01T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13883", "frCitation": "84 FR 38113", "frDocumentNumber": "2019-16879"}'::jsonb)
    RETURNING id INTO m_executive_order_13883;
  END IF;

  IF m_executive_order_13883 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13883, 'trump', 'issued', true, TIMESTAMPTZ '2019-08-01T00:00:00Z', u,
       'Signed Executive Order 13883 on 2019-08-01. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13883 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-08-05T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13883 document record, 84 FR 38113',
             'https://www.federalregister.gov/documents/2019/08/05/2019-16879/administration-of-proliferation-sanctions-and-amendment-of-executive-order-12851',
             'Signed August 1, 2019 and published August 5, 2019 at 84 FR 38113. The register''s disposition record for this document reads: ''See: EO 12938, November 14, 1994; Amends: EO 12851, June 11, 1993''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-08-05T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 16. Executive Order 13884 - Blocking Property of the Government of Venezuela
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/08/07/2019-17052/blocking-property-of-the-government-of-venezuela';
  us := 'https://www.federalregister.gov/documents/2019/08/07/2019-17052/blocking-property-of-the-government-of-venezuela';

  SELECT id INTO m_executive_order_13884
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13884'
   LIMIT 1;

  IF m_executive_order_13884 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13884',
       'Blocking Property of the Government of Venezuela',
       'Blocking Property of the Government of Venezuela',
       'Signed 2019-08-05 and published at 84 FR 38843 on 2019-08-07. Blocked all property and interests in property of the Government of Venezuela in the United States and of persons assisting blocked persons.',
       NULL, TIMESTAMPTZ '2019-08-05T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13884", "frCitation": "84 FR 38843", "frDocumentNumber": "2019-17052"}'::jsonb)
    RETURNING id INTO m_executive_order_13884;
  END IF;

  IF m_executive_order_13884 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13884 AND issue_key = 'venezuela_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13884, 'venezuela_policy', true, 'yea_supports',
         'The order cites ''the continued usurpation of power by Nicolas Maduro and persons affiliated with him'' and human rights abuses. Section 1(a) blocks all property and interests in property of the Government of Venezuela that are in the United States.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13884, 'trump', 'issued', true, TIMESTAMPTZ '2019-08-05T00:00:00Z', u,
       'Signed Executive Order 13884 on 2019-08-05. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13884 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-08-07T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13884 document record, 84 FR 38843',
             'https://www.federalregister.gov/documents/2019/08/07/2019-17052/blocking-property-of-the-government-of-venezuela',
             'Signed August 5, 2019 and published August 7, 2019 at 84 FR 38843. The register''s disposition record for this document reads: ''See: EO 13692, March 8, 2015; EO 14245, March 24, 2025; Notice of February 18, 2026 (91 FR 8357)''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-08-07T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 17. Executive Order 13885 - Establishing the National Quantum Initiative Advisory Committee
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/09/05/2019-19367/establishing-the-national-quantum-initiative-advisory-committee';
  us := 'https://www.federalregister.gov/documents/2019/09/05/2019-19367/establishing-the-national-quantum-initiative-advisory-committee';

  SELECT id INTO m_executive_order_13885
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13885'
   LIMIT 1;

  IF m_executive_order_13885 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13885',
       'Establishing the National Quantum Initiative Advisory Committee',
       'Establishing the National Quantum Initiative Advisory Committee',
       'Signed 2019-08-30 and published at 84 FR 46873 on 2019-09-05. Established the National Quantum Initiative Advisory Committee to advise on the National Quantum Initiative Program and quantum information science and technology.',
       NULL, TIMESTAMPTZ '2019-08-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13885", "frCitation": "84 FR 46873", "frDocumentNumber": "2019-19367"}'::jsonb)
    RETURNING id INTO m_executive_order_13885;
  END IF;

  IF m_executive_order_13885 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13885 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13885, 'tech_innovation', true, 'yea_supports',
         'The order is issued ''in order to ensure continued American leadership in quantum information science and technology applications.'' Section 2 directs the committee to advise on reviewing and revising the National Quantum Initiative Program.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13885, 'trump', 'issued', true, TIMESTAMPTZ '2019-08-30T00:00:00Z', u,
       'Signed Executive Order 13885 on 2019-08-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13885 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-09-05T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13885 document record, 84 FR 46873',
             'https://www.federalregister.gov/documents/2019/09/05/2019-19367/establishing-the-national-quantum-initiative-advisory-committee',
             'Signed August 30, 2019 and published September 5, 2019 at 84 FR 46873. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-09-05T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2022-05-04T00:00:00Z',
             'Executive Order 14073 of May 4, 2022, signed by the succeeding President',
             'Federal Register — Executive Order 13885 document record, disposition notes',
             'https://www.federalregister.gov/documents/2019/09/05/2019-19367/establishing-the-national-quantum-initiative-advisory-committee',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 14073, May 4, 2022''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2022-05-04T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 18. Executive Order 13886 - Modernizing Sanctions To Combat Terrorism
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/09/12/2019-19895/modernizing-sanctions-to-combat-terrorism';
  us := 'https://www.federalregister.gov/documents/2019/09/12/2019-19895/modernizing-sanctions-to-combat-terrorism';

  SELECT id INTO m_executive_order_13886
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13886'
   LIMIT 1;

  IF m_executive_order_13886 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13886',
       'Modernizing Sanctions To Combat Terrorism',
       'Modernizing Sanctions To Combat Terrorism',
       'Signed 2019-09-09 and published at 84 FR 48041 on 2019-09-12. Revoked Executive Order 12947 and amended Executive Order 13224 to consolidate and enhance sanctions to combat terrorism by foreign terrorists.',
       NULL, TIMESTAMPTZ '2019-09-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13886", "frCitation": "84 FR 48041", "frDocumentNumber": "2019-19895"}'::jsonb)
    RETURNING id INTO m_executive_order_13886;
  END IF;

  IF m_executive_order_13886 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13886 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13886, 'strong_defense', true, 'yea_supports',
         'The order finds it necessary ''to consolidate and enhance sanctions to combat acts of terrorism and threats of terrorism by foreign terrorists.'' Section 1 rewrites section 1 of Executive Order 13224 to broaden the grounds for blocking property of terrorists and their supporters.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13886, 'trump', 'issued', true, TIMESTAMPTZ '2019-09-09T00:00:00Z', u,
       'Signed Executive Order 13886 on 2019-09-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13886 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-09-12T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13886 document record, 84 FR 48041',
             'https://www.federalregister.gov/documents/2019/09/12/2019-19895/modernizing-sanctions-to-combat-terrorism',
             'Signed September 9, 2019 and published September 12, 2019 at 84 FR 48041. The register''s disposition record for this document reads: ''Revokes: EO 12947, January 23, 1995 / See: EO 13099, August 20, 1998; Notice of September 8, 2025 / Amends: EO 13224, September 23, 2001''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-09-12T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 19. Executive Order 13887 - Modernizing Influenza Vaccines in the United States to Promote National Security and Public Health
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/09/24/2019-20804/modernizing-influenza-vaccines-in-the-united-states-to-promote-national-security-and-public-health';
  us := 'https://www.federalregister.gov/documents/2019/09/24/2019-20804/modernizing-influenza-vaccines-in-the-united-states-to-promote-national-security-and-public-health';

  SELECT id INTO m_executive_order_13887
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13887'
   LIMIT 1;

  IF m_executive_order_13887 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13887',
       'Modernizing Influenza Vaccines in the United States to Promote National Security and Public Health',
       'Modernizing Influenza Vaccines in the United States to Promote National Security and Public Health',
       'Signed 2019-09-19 and published at 84 FR 49935 on 2019-09-24. Established a National Influenza Vaccine Task Force and directed actions to modernize domestic influenza vaccine manufacturing and development to promote national security and public health.',
       NULL, TIMESTAMPTZ '2019-09-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13887", "frCitation": "84 FR 49935", "frDocumentNumber": "2019-20804"}'::jsonb)
    RETURNING id INTO m_executive_order_13887;
  END IF;

  IF m_executive_order_13887 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13887 AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13887, 'pandemic_preparedness', true, 'yea_supports',
         'Section 1(e) says a pandemic can emerge rapidly and the Government must act ''to promote faster and more scalable manufacturing platforms.'' Section 3 establishes a National Influenza Vaccine Task Force to produce a 5-year national plan for more agile and scalable vaccine manufacturing.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13887, 'trump', 'issued', true, TIMESTAMPTZ '2019-09-19T00:00:00Z', u,
       'Signed Executive Order 13887 on 2019-09-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13887 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-09-24T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13887 document record, 84 FR 49935',
             'https://www.federalregister.gov/documents/2019/09/24/2019-20804/modernizing-influenza-vaccines-in-the-united-states-to-promote-national-security-and-public-health',
             'Signed September 19, 2019 and published September 24, 2019 at 84 FR 49935. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-09-24T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 20. Executive Order 13888 - Enhancing State and Local Involvement in Refugee Resettlement
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/10/01/2019-21505/enhancing-state-and-local-involvement-in-refugee-resettlement';
  us := 'https://www.federalregister.gov/documents/2019/10/01/2019-21505/enhancing-state-and-local-involvement-in-refugee-resettlement';

  SELECT id INTO m_executive_order_13888
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13888'
   LIMIT 1;

  IF m_executive_order_13888 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13888',
       'Enhancing State and Local Involvement in Refugee Resettlement',
       'Enhancing State and Local Involvement in Refugee Resettlement',
       'Signed 2019-09-26 and published at 84 FR 52355 on 2019-10-01. Directed that refugees be resettled only in jurisdictions where both the state and local governments have consented in writing, with limited exceptions.',
       NULL, TIMESTAMPTZ '2019-09-26T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13888", "frCitation": "84 FR 52355", "frDocumentNumber": "2019-21505"}'::jsonb)
    RETURNING id INTO m_executive_order_13888;
  END IF;

  IF m_executive_order_13888 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13888 AND issue_key = 'immig_legal') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13888, 'immig_legal', true, 'yea_opposes',
         'Section 1 says the Federal Government ''should resettle refugees only in those jurisdictions in which both the State and local governments have consented to receive refugees.'' Section 2(b) provides that if either a state or locality has not consented, refugees should not be resettled there except in limited cases.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13888 AND issue_key = 'states_federal_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13888, 'states_federal_power', false, 'yea_supports',
         'Section 1 says there is ''a need for closer coordination and a more clearly defined role for State and local governments in the refugee resettlement process.'' Section 2 ties resettlement under the Reception and Placement Program to written state and local consent.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13888, 'trump', 'issued', true, TIMESTAMPTZ '2019-09-26T00:00:00Z', u,
       'Signed Executive Order 13888 on 2019-09-26. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13888 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-10-01T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13888 document record, 84 FR 52355',
             'https://www.federalregister.gov/documents/2019/10/01/2019-21505/enhancing-state-and-local-involvement-in-refugee-resettlement',
             'Signed September 26, 2019 and published October 1, 2019 at 84 FR 52355. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-10-01T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-02-04T00:00:00Z',
             'Executive Order 14013 of February 4, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13888 document record, disposition notes',
             'https://www.federalregister.gov/documents/2019/10/01/2019-21505/enhancing-state-and-local-involvement-in-refugee-resettlement',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 14013, February 4, 2021''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-02-04T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 21. Executive Order 13889 - Continuance of Certain Federal Advisory Committees
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/10/02/2019-21630/continuance-of-certain-federal-advisory-committees';
  us := 'https://www.federalregister.gov/documents/2019/10/02/2019-21630/continuance-of-certain-federal-advisory-committees';

  SELECT id INTO m_executive_order_13889
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13889'
   LIMIT 1;

  IF m_executive_order_13889 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13889',
       'Continuance of Certain Federal Advisory Committees',
       'Continuance of Certain Federal Advisory Committees',
       'Signed 2019-09-27 and published at 84 FR 52743 on 2019-10-02. Continued listed federal advisory committees until September 30, 2021 and superseded sections 1 and 2 of Executive Order 13811.',
       NULL, TIMESTAMPTZ '2019-09-27T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13889", "frCitation": "84 FR 52743", "frDocumentNumber": "2019-21630"}'::jsonb)
    RETURNING id INTO m_executive_order_13889;
  END IF;

  IF m_executive_order_13889 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13889, 'trump', 'issued', true, TIMESTAMPTZ '2019-09-27T00:00:00Z', u,
       'Signed Executive Order 13889 on 2019-09-27. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13889 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-10-02T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13889 document record, 84 FR 52743',
             'https://www.federalregister.gov/documents/2019/10/02/2019-21630/continuance-of-certain-federal-advisory-committees',
             'Signed September 27, 2019 and published October 2, 2019 at 84 FR 52743. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-10-02T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-05-28T00:00:00Z',
             'Executive Order 14031 of May 28, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 14031, 86 FR 29675',
             'https://www.federalregister.gov/documents/2021/06/03/2021-11792/advancing-equity-justice-and-opportunity-for-asian-americans-native-hawaiians-and-pacific-islanders',
             'The disposition note on the register''s own record for this document reads: ''Superseded by: EO 14031, May 28, 2021; partially superseded by: EO 14048, September 30, 2021.'' The order no longer stands as the operative instrument. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-05-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 22. Executive Order 13891 - Promoting the Rule of Law Through Improved Agency Guidance Documents
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/10/15/2019-22623/promoting-the-rule-of-law-through-improved-agency-guidance-documents';
  us := 'https://www.federalregister.gov/documents/2019/10/15/2019-22623/promoting-the-rule-of-law-through-improved-agency-guidance-documents';

  SELECT id INTO m_executive_order_13891
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13891'
   LIMIT 1;

  IF m_executive_order_13891 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13891',
       'Promoting the Rule of Law Through Improved Agency Guidance Documents',
       'Promoting the Rule of Law Through Improved Agency Guidance Documents',
       'Signed 2019-10-09 and published at 84 FR 55235 on 2019-10-15. Required agencies to treat guidance documents as non-binding, maintain a searchable online database of guidance documents, and follow procedures for significant guidance.',
       NULL, TIMESTAMPTZ '2019-10-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13891", "frCitation": "84 FR 55235", "frDocumentNumber": "2019-22623"}'::jsonb)
    RETURNING id INTO m_executive_order_13891;
  END IF;

  IF m_executive_order_13891 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13891 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13891, 'gov_regulation', true, 'yea_supports',
         'Section 1 says agencies have sometimes used guidance ''in attempts to regulate the public without following the rulemaking procedures of the APA.'' It makes it policy that agencies treat guidance documents as non-binding and impose legally binding requirements only through regulations or adjudications.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13891 AND issue_key = 'gov_transparency') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13891, 'gov_transparency', false, 'yea_supports',
         'Section 3(a) requires each agency to ''establish or maintain on its website a single, searchable, indexed database that contains or links to all guidance documents in effect.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13891, 'trump', 'issued', true, TIMESTAMPTZ '2019-10-09T00:00:00Z', u,
       'Signed Executive Order 13891 on 2019-10-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13891 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-10-15T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13891 document record, 84 FR 55235',
             'https://www.federalregister.gov/documents/2019/10/15/2019-22623/promoting-the-rule-of-law-through-improved-agency-guidance-documents',
             'Signed October 9, 2019 and published October 15, 2019 at 84 FR 55235. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-10-15T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-01-20T00:00:00Z',
             'Executive Order 13992 of January 20, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13891 document record, disposition notes',
             'https://www.federalregister.gov/documents/2019/10/15/2019-22623/promoting-the-rule-of-law-through-improved-agency-guidance-documents',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 13992, January 20, 2021''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 23. Executive Order 13892 - Promoting the Rule of Law Through Transparency and Fairness in Civil Administrative Enforcement and Adjudication
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/10/15/2019-22624/promoting-the-rule-of-law-through-transparency-and-fairness-in-civil-administrative-enforcement-and';
  us := 'https://www.federalregister.gov/documents/2019/10/15/2019-22624/promoting-the-rule-of-law-through-transparency-and-fairness-in-civil-administrative-enforcement-and';

  SELECT id INTO m_executive_order_13892
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13892'
   LIMIT 1;

  IF m_executive_order_13892 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13892',
       'Promoting the Rule of Law Through Transparency and Fairness in Civil Administrative Enforcement and Adjudication',
       'Promoting the Rule of Law Through Transparency and Fairness in Civil Administrative Enforcement and Adjudication',
       'Signed 2019-10-09 and published at 84 FR 55239 on 2019-10-15. Set transparency and fairness requirements for agency civil administrative enforcement and adjudication, including prior notice of jurisdiction and legal standards.',
       NULL, TIMESTAMPTZ '2019-10-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13892", "frCitation": "84 FR 55239", "frDocumentNumber": "2019-22624"}'::jsonb)
    RETURNING id INTO m_executive_order_13892;
  END IF;

  IF m_executive_order_13892 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13892 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13892, 'gov_regulation', true, 'yea_supports',
         'Section 1 says no person should face civil administrative enforcement ''absent prior public notice of both the enforcing agency''s jurisdiction over particular conduct and the legal standards applicable to that conduct.'' The order sets safeguards for regulated parties in civil administrative enforcement and adjudication.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13892 AND issue_key = 'gov_transparency') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13892, 'gov_transparency', false, 'yea_supports',
         'Section 1 opens: ''The rule of law requires transparency. Regulated parties must know in advance the rules by which the Federal Government will judge their actions.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13892, 'trump', 'issued', true, TIMESTAMPTZ '2019-10-09T00:00:00Z', u,
       'Signed Executive Order 13892 on 2019-10-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13892 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-10-15T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13892 document record, 84 FR 55239',
             'https://www.federalregister.gov/documents/2019/10/15/2019-22624/promoting-the-rule-of-law-through-transparency-and-fairness-in-civil-administrative-enforcement-and',
             'Signed October 9, 2019 and published October 15, 2019 at 84 FR 55239. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-10-15T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-01-20T00:00:00Z',
             'Executive Order 13992 of January 20, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13892 document record, disposition notes',
             'https://www.federalregister.gov/documents/2019/10/15/2019-22624/promoting-the-rule-of-law-through-transparency-and-fairness-in-civil-administrative-enforcement-and',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 13992, January 20, 2021''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 24. Executive Order 13893 - Increasing Government Accountability for Administrative Actions by Reinvigorating Administrative PAYGO
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/10/16/2019-22749/increasing-government-accountability-for-administrative-actions-by-reinvigorating-administrative';
  us := 'https://www.federalregister.gov/documents/2019/10/16/2019-22749/increasing-government-accountability-for-administrative-actions-by-reinvigorating-administrative';

  SELECT id INTO m_executive_order_13893
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13893'
   LIMIT 1;

  IF m_executive_order_13893 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13893',
       'Increasing Government Accountability for Administrative Actions by Reinvigorating Administrative PAYGO',
       'Increasing Government Accountability for Administrative Actions by Reinvigorating Administrative PAYGO',
       'Signed 2019-10-10 and published at 84 FR 55487 on 2019-10-16. Reinvigorated Administrative PAYGO by requiring agencies to propose offsets for discretionary administrative actions that increase mandatory spending.',
       NULL, TIMESTAMPTZ '2019-10-10T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13893", "frCitation": "84 FR 55487", "frDocumentNumber": "2019-22749"}'::jsonb)
    RETURNING id INTO m_executive_order_13893;
  END IF;

  IF m_executive_order_13893 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13893 AND issue_key = 'cut_spending') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13893, 'cut_spending', true, 'yea_supports',
         'Section 2 states: ''It is the policy of the executive branch to control Federal spending and restore the Nation''s fiscal security.'' Section 5(b) requires an agency whose action would increase mandatory spending to propose other actions that would comparably reduce it.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13893, 'trump', 'issued', true, TIMESTAMPTZ '2019-10-10T00:00:00Z', u,
       'Signed Executive Order 13893 on 2019-10-10. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13893 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-10-16T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13893 document record, 84 FR 55487',
             'https://www.federalregister.gov/documents/2019/10/16/2019-22749/increasing-government-accountability-for-administrative-actions-by-reinvigorating-administrative',
             'Signed October 10, 2019 and published October 16, 2019 at 84 FR 55487. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-10-16T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-01-20T00:00:00Z',
             'Executive Order 13992 of January 20, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13893 document record, disposition notes',
             'https://www.federalregister.gov/documents/2019/10/16/2019-22749/increasing-government-accountability-for-administrative-actions-by-reinvigorating-administrative',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 13992, January 20, 2021''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 25. Executive Order 13894 - Blocking Property and Suspending Entry of Certain Persons Contributing to the Situation in Syria
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/10/17/2019-22849/blocking-property-and-suspending-entry-of-certain-persons-contributing-to-the-situation-in-syria';
  us := 'https://www.federalregister.gov/documents/2019/10/17/2019-22849/blocking-property-and-suspending-entry-of-certain-persons-contributing-to-the-situation-in-syria';

  SELECT id INTO m_executive_order_13894
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13894'
   LIMIT 1;

  IF m_executive_order_13894 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13894',
       'Blocking Property and Suspending Entry of Certain Persons Contributing to the Situation in Syria',
       'Blocking Property and Suspending Entry of Certain Persons Contributing to the Situation in Syria',
       'Signed 2019-10-14 and published at 84 FR 55851 on 2019-10-17. Declared a national emergency with respect to the situation in Syria and blocked property and suspended entry of persons contributing to it.',
       NULL, TIMESTAMPTZ '2019-10-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13894", "frCitation": "84 FR 55851", "frDocumentNumber": "2019-22849"}'::jsonb)
    RETURNING id INTO m_executive_order_13894;
  END IF;

  IF m_executive_order_13894 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13894, 'trump', 'issued', true, TIMESTAMPTZ '2019-10-14T00:00:00Z', u,
       'Signed Executive Order 13894 on 2019-10-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13894 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-10-17T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13894 document record, 84 FR 55851',
             'https://www.federalregister.gov/documents/2019/10/17/2019-22849/blocking-property-and-suspending-entry-of-certain-persons-contributing-to-the-situation-in-syria',
             'Signed October 14, 2019 and published October 17, 2019 at 84 FR 55851. The register''s disposition record for this document reads: ''Amended by: EO 14142, January 15, 2025; EO 14312, June 30, 2025 / See: Notice of September 30, 2025; See: Notice of September 30, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. A later amendment (Amended by: EO 14142, January 15, 2025; EO 14312, June 30, 2025) changed it but did not revoke it. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-10-17T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 26. Executive Order 13895 - President's Council of Advisors on Science and Technology
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/10/25/2019-23525/presidents-council-of-advisors-on-science-and-technology';
  us := 'https://www.federalregister.gov/documents/2019/10/25/2019-23525/presidents-council-of-advisors-on-science-and-technology';

  SELECT id INTO m_executive_order_13895
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13895'
   LIMIT 1;

  IF m_executive_order_13895 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13895',
       'President''s Council of Advisors on Science and Technology',
       'President''s Council of Advisors on Science and Technology',
       'Signed 2019-10-22 and published at 84 FR 57309 on 2019-10-25. Established the President''s Council of Advisors on Science and Technology to advise the President on science, technology, education and innovation policy, revoking Executive Order 13539.',
       NULL, TIMESTAMPTZ '2019-10-22T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13895", "frCitation": "84 FR 57309", "frDocumentNumber": "2019-23525"}'::jsonb)
    RETURNING id INTO m_executive_order_13895;
  END IF;

  IF m_executive_order_13895 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13895 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13895, 'tech_innovation', true, 'yea_supports',
         'Section 1 says the Nation needs new approaches ''for unleashing the creativity of our research enterprise and empowering private sector innovation to ensure American technological dominance.'' Section 3 directs the council to advise the President on science, technology, education, and innovation policy.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13895, 'trump', 'issued', true, TIMESTAMPTZ '2019-10-22T00:00:00Z', u,
       'Signed Executive Order 13895 on 2019-10-22. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13895 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-10-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13895 document record, 84 FR 57309',
             'https://www.federalregister.gov/documents/2019/10/25/2019-23525/presidents-council-of-advisors-on-science-and-technology',
             'Signed October 22, 2019 and published October 25, 2019 at 84 FR 57309. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-10-25T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-01-27T00:00:00Z',
             'Executive Order 14007 of January 27, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13895 document record, disposition notes',
             'https://www.federalregister.gov/documents/2019/10/25/2019-23525/presidents-council-of-advisors-on-science-and-technology',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 14007, January 27, 2021''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-01-27T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 27. Executive Order 13896 - Commission on Law Enforcement and the Administration of Justice
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/11/01/2019-24040/commission-on-law-enforcement-and-the-administration-of-justice';
  us := 'https://www.federalregister.gov/documents/2019/11/01/2019-24040/commission-on-law-enforcement-and-the-administration-of-justice';

  SELECT id INTO m_executive_order_13896
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13896'
   LIMIT 1;

  IF m_executive_order_13896 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13896',
       'Commission on Law Enforcement and the Administration of Justice',
       'Commission on Law Enforcement and the Administration of Justice',
       'Signed 2019-10-28 and published at 84 FR 58595 on 2019-11-01. Directed the Attorney General to establish a Commission on Law Enforcement and the Administration of Justice to recommend actions to prevent, reduce and control crime.',
       NULL, TIMESTAMPTZ '2019-10-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13896", "frCitation": "84 FR 58595", "frDocumentNumber": "2019-24040"}'::jsonb)
    RETURNING id INTO m_executive_order_13896;
  END IF;

  IF m_executive_order_13896 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13896 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13896, 'tough_on_crime', true, 'yea_supports',
         'Section 1 says ''My Administration is focused on reducing crime.'' Section 3 directs the commission to recommend actions ''to prevent, reduce, and control crime, increase respect for the law, and assist victims.''', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13896 AND issue_key = 'back_police') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13896, 'back_police', false, 'yea_supports',
         'Section 3(a) lists among the commission''s topics ''the recruitment, hiring, training, and retention of law enforcement officers,'' officer safety and wellness, and ''the need to promote public respect for the law and law enforcement officers.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13896, 'trump', 'issued', true, TIMESTAMPTZ '2019-10-28T00:00:00Z', u,
       'Signed Executive Order 13896 on 2019-10-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13896 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-11-01T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13896 document record, 84 FR 58595',
             'https://www.federalregister.gov/documents/2019/11/01/2019-24040/commission-on-law-enforcement-and-the-administration-of-justice',
             'Signed October 28, 2019 and published November 1, 2019 at 84 FR 58595. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-11-01T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 28. Executive Order 13897 - Improving Federal Contractor Operations by Revoking Executive Order 13495
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/11/05/2019-24288/improving-federal-contractor-operations-by-revoking-executive-order-13495';
  us := 'https://www.federalregister.gov/documents/2019/11/05/2019-24288/improving-federal-contractor-operations-by-revoking-executive-order-13495';

  SELECT id INTO m_executive_order_13897
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13897'
   LIMIT 1;

  IF m_executive_order_13897 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13897',
       'Improving Federal Contractor Operations by Revoking Executive Order 13495',
       'Improving Federal Contractor Operations by Revoking Executive Order 13495',
       'Signed 2019-10-31 and published at 84 FR 59709 on 2019-11-05. Revoked Executive Order 13495 on nondisplacement of qualified workers under service contracts and directed agencies to rescind its implementing rules.',
       NULL, TIMESTAMPTZ '2019-10-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13897", "frCitation": "84 FR 59709", "frDocumentNumber": "2019-24288"}'::jsonb)
    RETURNING id INTO m_executive_order_13897;
  END IF;

  IF m_executive_order_13897 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13897 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13897, 'econ_workers', true, 'yea_opposes',
         'Section 1 revokes Executive Order 13495, ''which requires that successor Federal contractors in certain circumstances offer a right of first refusal of employment to employees employed under the predecessor contract.'' Section 3 ends enforcement actions based on that order.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13897 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13897, 'gov_regulation', false, 'yea_supports',
         'The order is issued ''in order to promote economy and efficiency in Federal Government procurement.'' Section 2 directs the Labor Secretary, the FAR Council and agencies to rescind rules and policies implementing Executive Order 13495.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13897, 'trump', 'issued', true, TIMESTAMPTZ '2019-10-31T00:00:00Z', u,
       'Signed Executive Order 13897 on 2019-10-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13897 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-11-05T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13897 document record, 84 FR 59709',
             'https://www.federalregister.gov/documents/2019/11/05/2019-24288/improving-federal-contractor-operations-by-revoking-executive-order-13495',
             'Signed October 31, 2019 and published November 5, 2019 at 84 FR 59709. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-11-05T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-11-18T00:00:00Z',
             'Executive Order 14055 of November 18, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13897 document record, disposition notes',
             'https://www.federalregister.gov/documents/2019/11/05/2019-24288/improving-federal-contractor-operations-by-revoking-executive-order-13495',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 14055 of November 18, 2021''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-11-18T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 29. Executive Order 13898 - Establishing the Task Force on Missing and Murdered American Indians and Alaska Natives
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/12/02/2019-26178/establishing-the-task-force-on-missing-and-murdered-american-indians-and-alaska-natives';
  us := 'https://www.federalregister.gov/documents/2019/12/02/2019-26178/establishing-the-task-force-on-missing-and-murdered-american-indians-and-alaska-natives';

  SELECT id INTO m_executive_order_13898
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13898'
   LIMIT 1;

  IF m_executive_order_13898 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13898',
       'Establishing the Task Force on Missing and Murdered American Indians and Alaska Natives',
       'Establishing the Task Force on Missing and Murdered American Indians and Alaska Natives',
       'Signed 2019-11-26 and published at 84 FR 66059 on 2019-12-02. Established the Task Force on Missing and Murdered American Indians and Alaska Natives to consult with tribal governments and improve law enforcement responses.',
       NULL, TIMESTAMPTZ '2019-11-26T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13898", "frCitation": "84 FR 66059", "frDocumentNumber": "2019-26178"}'::jsonb)
    RETURNING id INTO m_executive_order_13898;
  END IF;

  IF m_executive_order_13898 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13898 AND issue_key = 'tribal_consultation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13898, 'tribal_consultation', true, 'yea_supports',
         'Section 1 says the Administration ''has heard the ongoing and serious concerns of tribal governments regarding missing and murdered members of American Indian and Alaska Native communities.'' Section 4 directs the task force to ''conduct appropriate consultations with tribal governments'' on the scope of the issue.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13898 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13898, 'tough_on_crime', false, 'yea_supports',
         'Section 4 directs model protocols and best practices for ''improving the way law enforcement investigators and prosecutors respond'' to these cases, and a multi-jurisdictional team to review cold cases.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13898, 'trump', 'issued', true, TIMESTAMPTZ '2019-11-26T00:00:00Z', u,
       'Signed Executive Order 13898 on 2019-11-26. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13898 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-12-02T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13898 document record, 84 FR 66059',
             'https://www.federalregister.gov/documents/2019/12/02/2019-26178/establishing-the-task-force-on-missing-and-murdered-american-indians-and-alaska-natives',
             'Signed November 26, 2019 and published December 2, 2019 at 84 FR 66059. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-12-02T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 30. Executive Order 13899 - Combating Anti-Semitism
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/12/16/2019-27217/combating-anti-semitism';
  us := 'https://www.federalregister.gov/documents/2019/12/16/2019-27217/combating-anti-semitism';

  SELECT id INTO m_executive_order_13899
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13899'
   LIMIT 1;

  IF m_executive_order_13899 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13899',
       'Combating Anti-Semitism',
       'Combating Anti-Semitism',
       'Signed 2019-12-11 and published at 84 FR 68779 on 2019-12-16. Directed agencies enforcing Title VI of the Civil Rights Act to consider the IHRA definition of anti-Semitism when identifying prohibited discrimination rooted in anti-Semitism.',
       NULL, TIMESTAMPTZ '2019-12-11T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13899", "frCitation": "84 FR 68779", "frDocumentNumber": "2019-27217"}'::jsonb)
    RETURNING id INTO m_executive_order_13899;
  END IF;

  IF m_executive_order_13899 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13899 AND issue_key = 'israel_support') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13899, 'israel_support', true, 'yea_supports',
         'Section 1 says it is policy ''to enforce Title VI against prohibited forms of discrimination rooted in anti-Semitism as vigorously as against all other forms of discrimination prohibited by Title VI.'' Section 2 directs agencies to consider the IHRA working definition of anti-Semitism.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13899 AND issue_key = 'school_safety') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13899, 'school_safety', false, 'yea_supports',
         'Section 1 notes that ''students, in particular, continue to face anti-Semitic harassment in schools and on university and college campuses.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13899, 'trump', 'issued', true, TIMESTAMPTZ '2019-12-11T00:00:00Z', u,
       'Signed Executive Order 13899 on 2019-12-11. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13899 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-12-16T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13899 document record, 84 FR 68779',
             'https://www.federalregister.gov/documents/2019/12/16/2019-27217/combating-anti-semitism',
             'Signed December 11, 2019 and published December 16, 2019 at 84 FR 68779. The register''s disposition record for this document reads: ''See: EO 14188, January 29, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-12-16T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 31. Executive Order 13900 - Providing for the Closing of Executive Departments and Agencies of the Federal Government on December 24, 2019
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/12/20/2019-27678/providing-for-the-closing-of-executive-departments-and-agencies-of-the-federal-government-on';
  us := 'https://www.federalregister.gov/documents/2019/12/20/2019-27678/providing-for-the-closing-of-executive-departments-and-agencies-of-the-federal-government-on';

  SELECT id INTO m_executive_order_13900
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13900'
   LIMIT 1;

  IF m_executive_order_13900 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13900',
       'Providing for the Closing of Executive Departments and Agencies of the Federal Government on December 24, 2019',
       'Providing for the Closing of Executive Departments and Agencies of the Federal Government on December 24, 2019',
       'Signed 2019-12-17 and published at 84 FR 69983 on 2019-12-20. Closed executive departments and agencies and excused employees from duty on December 24, 2019.',
       NULL, TIMESTAMPTZ '2019-12-17T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13900", "frCitation": "84 FR 69983", "frDocumentNumber": "2019-27678"}'::jsonb)
    RETURNING id INTO m_executive_order_13900;
  END IF;

  IF m_executive_order_13900 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13900, 'trump', 'issued', true, TIMESTAMPTZ '2019-12-17T00:00:00Z', u,
       'Signed Executive Order 13900 on 2019-12-17. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13900 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-12-20T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13900 document record, 84 FR 69983',
             'https://www.federalregister.gov/documents/2019/12/20/2019-27678/providing-for-the-closing-of-executive-departments-and-agencies-of-the-federal-government-on',
             'Signed December 17, 2019 and published December 20, 2019 at 84 FR 69983. The register''s disposition record for this document reads: ''See: EO 11582, February 11, 1971''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-12-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 32. Executive Order 13901 - Adjustments of Certain Rates of Pay
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/12/30/2019-28286/adjustments-of-certain-rates-of-pay';
  us := 'https://www.federalregister.gov/documents/2019/12/30/2019-28286/adjustments-of-certain-rates-of-pay';

  SELECT id INTO m_executive_order_13901
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13901'
   LIMIT 1;

  IF m_executive_order_13901 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13901',
       'Adjustments of Certain Rates of Pay',
       'Adjustments of Certain Rates of Pay',
       'Signed 2019-12-26 and published at 84 FR 72213 on 2019-12-30. Set the 2020 pay schedules for federal civilian employees, the uniformed services and other federal pay systems, superseding Executive Order 13866.',
       NULL, TIMESTAMPTZ '2019-12-26T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13901", "frCitation": "84 FR 72213", "frDocumentNumber": "2019-28286"}'::jsonb)
    RETURNING id INTO m_executive_order_13901;
  END IF;

  IF m_executive_order_13901 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13901, 'trump', 'issued', true, TIMESTAMPTZ '2019-12-26T00:00:00Z', u,
       'Signed Executive Order 13901 on 2019-12-26. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13901 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-12-30T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13901 document record, 84 FR 72213',
             'https://www.federalregister.gov/documents/2019/12/30/2019-28286/adjustments-of-certain-rates-of-pay',
             'Signed December 26, 2019 and published December 30, 2019 at 84 FR 72213. The register''s disposition record for this document reads: ''Supersedes:  EO 13866, March 28, 2019''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-12-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 33. Executive Order 13902 - Imposing Sanctions With Respect to Additional Sectors of Iran
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/01/14/2020-00534/imposing-sanctions-with-respect-to-additional-sectors-of-iran';
  us := 'https://www.federalregister.gov/documents/2020/01/14/2020-00534/imposing-sanctions-with-respect-to-additional-sectors-of-iran';

  SELECT id INTO m_executive_order_13902
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13902'
   LIMIT 1;

  IF m_executive_order_13902 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13902',
       'Imposing Sanctions With Respect to Additional Sectors of Iran',
       'Imposing Sanctions With Respect to Additional Sectors of Iran',
       'Signed 2020-01-10 and published at 85 FR 2003 on 2020-01-14. Blocked property of persons operating in the construction, mining, manufacturing and textiles sectors of Iran and authorized sanctions on additional sectors.',
       NULL, TIMESTAMPTZ '2020-01-10T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13902", "frCitation": "85 FR 2003", "frDocumentNumber": "2020-00534"}'::jsonb)
    RETURNING id INTO m_executive_order_13902;
  END IF;

  IF m_executive_order_13902 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13902 AND issue_key = 'iran_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13902, 'iran_policy', true, 'yea_supports',
         'The order states it is United States policy ''to deny the Iranian government revenues, including revenues derived from the export of products from key sectors of Iran''s economy.'' Section 1(a) blocks property of persons operating in the construction, mining, manufacturing or textiles sectors of Iran.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13902, 'trump', 'issued', true, TIMESTAMPTZ '2020-01-10T00:00:00Z', u,
       'Signed Executive Order 13902 on 2020-01-10. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13902 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-01-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13902 document record, 85 FR 2003',
             'https://www.federalregister.gov/documents/2020/01/14/2020-00534/imposing-sanctions-with-respect-to-additional-sectors-of-iran',
             'Signed January 10, 2020 and published January 14, 2020 at 85 FR 2003. The register''s disposition record for this document reads: ''See: EO 12957, March 15, 1995; EO 14382, February 6, 2026; Notice of March 2, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-01-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 34. Executive Order 13903 - Combating Human Trafficking and Online Child Exploitation in the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/02/05/2020-02438/combating-human-trafficking-and-online-child-exploitation-in-the-united-states';
  us := 'https://www.federalregister.gov/documents/2020/02/05/2020-02438/combating-human-trafficking-and-online-child-exploitation-in-the-united-states';

  SELECT id INTO m_executive_order_13903
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13903'
   LIMIT 1;

  IF m_executive_order_13903 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13903',
       'Combating Human Trafficking and Online Child Exploitation in the United States',
       'Combating Human Trafficking and Online Child Exploitation in the United States',
       'Signed 2020-01-31 and published at 85 FR 6721 on 2020-02-05. Set policy to combat human trafficking and online child exploitation through prosecution, victim assistance and prevention education, and directed coordination and prevalence estimates.',
       NULL, TIMESTAMPTZ '2020-01-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13903", "frCitation": "85 FR 6721", "frDocumentNumber": "2020-02438"}'::jsonb)
    RETURNING id INTO m_executive_order_13903;
  END IF;

  IF m_executive_order_13903 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13903 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13903, 'tough_on_crime', true, 'yea_supports',
         'Section 1 says it is policy ''to prioritize its resources to vigorously prosecute offenders, to assist victims, and to provide prevention education to combat human trafficking and online sexual exploitation of children.'' Section 3 directs improved interagency coordination in targeting traffickers.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13903, 'trump', 'issued', true, TIMESTAMPTZ '2020-01-31T00:00:00Z', u,
       'Signed Executive Order 13903 on 2020-01-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13903 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-02-05T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13903 document record, 85 FR 6721',
             'https://www.federalregister.gov/documents/2020/02/05/2020-02438/combating-human-trafficking-and-online-child-exploitation-in-the-united-states',
             'Signed January 31, 2020 and published February 5, 2020 at 85 FR 6721. The register''s disposition record for this document reads: ''See: EO 13898, November 26, 2019''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-02-05T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 35. Executive Order 13904 - Ensuring Safe and Lawful E-Commerce for United States Consumers, Businesses, Government Supply Chains, and Intellectual Property Rights Holders
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/02/05/2020-02439/ensuring-safe-and-lawful-e-commerce-for-united-states-consumers-businesses-government-supply-chains';
  us := 'https://www.federalregister.gov/documents/2020/02/05/2020-02439/ensuring-safe-and-lawful-e-commerce-for-united-states-consumers-businesses-government-supply-chains';

  SELECT id INTO m_executive_order_13904
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13904'
   LIMIT 1;

  IF m_executive_order_13904 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13904',
       'Ensuring Safe and Lawful E-Commerce for United States Consumers, Businesses, Government Supply Chains, and Intellectual Property Rights Holders',
       'Ensuring Safe and Lawful E-Commerce for United States Consumers, Businesses, Government Supply Chains, and Intellectual Property Rights Holders',
       'Signed 2020-01-31 and published at 85 FR 6725 on 2020-02-05. Directed criteria for importer of record numbers, measures against suspended or debarred importers, and compliance scoring of international posts to keep contraband, counterfeits and fentanyl out of e-commerce shipments.',
       NULL, TIMESTAMPTZ '2020-01-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13904", "frCitation": "85 FR 6725", "frDocumentNumber": "2020-02439"}'::jsonb)
    RETURNING id INTO m_executive_order_13904;
  END IF;

  IF m_executive_order_13904 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13904 AND issue_key = 'immig_fentanyl') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13904, 'immig_fentanyl', true, 'yea_supports',
         'Section 1 says e-commerce is being exploited by traffickers to introduce contraband, and sets policy to protect against ''narcotics (including synthetic opioids such as fentanyl).'' Section 5 bases international post compliance scores partly on trafficking of narcotics including fentanyl and prioritizes inspection of imports from non-compliant posts.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13904 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13904, 'econ_trade', false, 'yea_supports',
         'Section 1 says e-commerce is exploited ''by foreign exporters and United States importers to avoid applicable customs duties, taxes, and fees'' and aims to protect businesses from counterfeit goods. Section 2 directs criteria for importer of record numbers that exclude persons debarred for trade violations.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13904, 'trump', 'issued', true, TIMESTAMPTZ '2020-01-31T00:00:00Z', u,
       'Signed Executive Order 13904 on 2020-01-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13904 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-02-05T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13904 document record, 85 FR 6725',
             'https://www.federalregister.gov/documents/2020/02/05/2020-02439/ensuring-safe-and-lawful-e-commerce-for-united-states-consumers-businesses-government-supply-chains',
             'Signed January 31, 2020 and published February 5, 2020 at 85 FR 6725. The register''s disposition record for this document reads: ''See: EO 12549, February 18, 1986''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-02-05T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 36. Executive Order 13905 - Strengthening National Resilience Through Responsible Use of Positioning, Navigation, and Timing Services
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/02/18/2020-03337/strengthening-national-resilience-through-responsible-use-of-positioning-navigation-and-timing';
  us := 'https://www.federalregister.gov/documents/2020/02/18/2020-03337/strengthening-national-resilience-through-responsible-use-of-positioning-navigation-and-timing';

  SELECT id INTO m_executive_order_13905
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13905'
   LIMIT 1;

  IF m_executive_order_13905 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13905',
       'Strengthening National Resilience Through Responsible Use of Positioning, Navigation, and Timing Services',
       'Strengthening National Resilience Through Responsible Use of Positioning, Navigation, and Timing Services',
       'Signed 2020-02-12 and published at 85 FR 9359 on 2020-02-18. Directed development of positioning, navigation and timing profiles and federal actions to strengthen critical infrastructure resilience against disruption or manipulation of PNT services.',
       NULL, TIMESTAMPTZ '2020-02-12T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13905", "frCitation": "85 FR 9359", "frDocumentNumber": "2020-03337"}'::jsonb)
    RETURNING id INTO m_executive_order_13905;
  END IF;

  IF m_executive_order_13905 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13905 AND issue_key = 'cybersecurity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13905, 'cybersecurity', true, 'yea_supports',
         'Section 3 makes it policy ''to ensure that disruption or manipulation of PNT services does not undermine the reliable and efficient functioning of its critical infrastructure.'' Section 4 directs PNT profiles to help detect disruption and manipulation and manage the risks.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13905 AND issue_key = 'grid_reliability') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13905, 'grid_reliability', false, 'yea_supports',
         'Section 1 lists ''the electrical power grid'' among the infrastructure that depends on positioning, navigation and timing services, and notes disruption ''has the potential to adversely affect the national and economic security of the United States.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13905, 'trump', 'issued', true, TIMESTAMPTZ '2020-02-12T00:00:00Z', u,
       'Signed Executive Order 13905 on 2020-02-12. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13905 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-02-18T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13905 document record, 85 FR 9359',
             'https://www.federalregister.gov/documents/2020/02/18/2020-03337/strengthening-national-resilience-through-responsible-use-of-positioning-navigation-and-timing',
             'Signed February 12, 2020 and published February 18, 2020 at 85 FR 9359. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-02-18T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 37. Executive Order 13906 - Amending Executive Order 13803Reviving the National Space Council
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/02/20/2020-03556/amending-executive-order-13803reviving-the-national-space-council';
  us := 'https://www.federalregister.gov/documents/2020/02/20/2020-03556/amending-executive-order-13803reviving-the-national-space-council';

  SELECT id INTO m_executive_order_13906
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13906'
   LIMIT 1;

  IF m_executive_order_13906 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13906',
       'Amending Executive Order 13803Reviving the National Space Council',
       'Amending Executive Order 13803Reviving the National Space Council',
       'Signed 2020-02-13 and published at 85 FR 10031 on 2020-02-20. Amended the membership of the National Space Council established by Executive Order 13803 and revoked that order''s quarterly reporting requirement.',
       NULL, TIMESTAMPTZ '2020-02-13T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13906", "frCitation": "85 FR 10031", "frDocumentNumber": "2020-03556"}'::jsonb)
    RETURNING id INTO m_executive_order_13906;
  END IF;

  IF m_executive_order_13906 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13906, 'trump', 'issued', true, TIMESTAMPTZ '2020-02-13T00:00:00Z', u,
       'Signed Executive Order 13906 on 2020-02-13. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13906 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-02-20T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13906 document record, 85 FR 10031',
             'https://www.federalregister.gov/documents/2020/02/20/2020-03556/amending-executive-order-13803reviving-the-national-space-council',
             'Signed February 13, 2020 and published February 20, 2020 at 85 FR 10031. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-02-20T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-12-01T00:00:00Z',
             'Executive Order 14056 of December 1, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13906 document record, disposition notes',
             'https://www.federalregister.gov/documents/2020/02/20/2020-03556/amending-executive-order-13803reviving-the-national-space-council',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 14056, December 1, 2021''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-12-01T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 38. Executive Order 13907 - Establishment of the Interagency Environment Committee for Monitoring and Enforcement Under Section 811 of the United States-Mexico-Canada Agreement Implementation Act
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/03/05/2020-04730/establishment-of-the-interagency-environment-committee-for-monitoring-and-enforcement-under-section';
  us := 'https://www.federalregister.gov/documents/2020/03/05/2020-04730/establishment-of-the-interagency-environment-committee-for-monitoring-and-enforcement-under-section';

  SELECT id INTO m_executive_order_13907
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13907'
   LIMIT 1;

  IF m_executive_order_13907 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13907',
       'Establishment of the Interagency Environment Committee for Monitoring and Enforcement Under Section 811 of the United States-Mexico-Canada Agreement Implementation Act',
       'Establishment of the Interagency Environment Committee for Monitoring and Enforcement Under Section 811 of the United States-Mexico-Canada Agreement Implementation Act',
       'Signed 2020-02-28 and published at 85 FR 12977 on 2020-03-05. Established the Interagency Environment Committee for Monitoring and Enforcement under section 811 of the United States-Mexico-Canada Agreement Implementation Act.',
       NULL, TIMESTAMPTZ '2020-02-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13907", "frCitation": "85 FR 12977", "frDocumentNumber": "2020-04730"}'::jsonb)
    RETURNING id INTO m_executive_order_13907;
  END IF;

  IF m_executive_order_13907 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13907, 'trump', 'issued', true, TIMESTAMPTZ '2020-02-28T00:00:00Z', u,
       'Signed Executive Order 13907 on 2020-02-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13907 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-03-05T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13907 document record, 85 FR 12977',
             'https://www.federalregister.gov/documents/2020/03/05/2020-04730/establishment-of-the-interagency-environment-committee-for-monitoring-and-enforcement-under-section',
             'Signed February 28, 2020 and published March 5, 2020 at 85 FR 12977. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-03-05T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 39. Executive Order 13908 - Establishment of the Interagency Committee on Trade in Automotive Goods Under Section 202A of the United States Mexico Canada Agreement Implementation Act
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/03/06/2020-04755/establishment-of-the-interagency-committee-on-trade-in-automotive-goods-under-section-202a-of-the';
  us := 'https://www.federalregister.gov/documents/2020/03/06/2020-04755/establishment-of-the-interagency-committee-on-trade-in-automotive-goods-under-section-202a-of-the';

  SELECT id INTO m_executive_order_13908
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13908'
   LIMIT 1;

  IF m_executive_order_13908 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13908',
       'Establishment of the Interagency Committee on Trade in Automotive Goods Under Section 202A of the United States Mexico Canada Agreement Implementation Act',
       'Establishment of the Interagency Committee on Trade in Automotive Goods Under Section 202A of the United States Mexico Canada Agreement Implementation Act',
       'Signed 2020-02-28 and published at 85 FR 12983 on 2020-03-06. Established the Interagency Committee on Trade in Automotive Goods under section 202A of the United States-Mexico-Canada Agreement Implementation Act.',
       NULL, TIMESTAMPTZ '2020-02-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13908", "frCitation": "85 FR 12983", "frDocumentNumber": "2020-04755"}'::jsonb)
    RETURNING id INTO m_executive_order_13908;
  END IF;

  IF m_executive_order_13908 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13908 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13908, 'econ_trade', true, 'yea_supports',
         'Section 1 establishes the committee ''to provide advice, as appropriate, on the implementation, enforcement, and modification of provisions'' of the USMCA relating to automotive goods, including rules of origin, and to review their economic effects on the United States economy, workers and consumers.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13908, 'trump', 'issued', true, TIMESTAMPTZ '2020-02-28T00:00:00Z', u,
       'Signed Executive Order 13908 on 2020-02-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13908 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-03-06T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13908 document record, 85 FR 12983',
             'https://www.federalregister.gov/documents/2020/03/06/2020-04755/establishment-of-the-interagency-committee-on-trade-in-automotive-goods-under-section-202a-of-the',
             'Signed February 28, 2020 and published March 6, 2020 at 85 FR 12983. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-03-06T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 40. Executive Order 13909 - Prioritizing and Allocating Health and Medical Resources to Respond to the Spread of COVID-19
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/03/23/2020-06161/prioritizing-and-allocating-health-and-medical-resources-to-respond-to-the-spread-of-covid-19';
  us := 'https://www.federalregister.gov/documents/2020/03/23/2020-06161/prioritizing-and-allocating-health-and-medical-resources-to-respond-to-the-spread-of-covid-19';

  SELECT id INTO m_executive_order_13909
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13909'
   LIMIT 1;

  IF m_executive_order_13909 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13909',
       'Prioritizing and Allocating Health and Medical Resources to Respond to the Spread of COVID-19',
       'Prioritizing and Allocating Health and Medical Resources to Respond to the Spread of COVID-19',
       'Signed 2020-03-18 and published at 85 FR 16227 on 2020-03-23. Delegated Defense Production Act authority to the Secretary of Health and Human Services to prioritize and allocate health and medical resources needed to respond to COVID-19.',
       NULL, TIMESTAMPTZ '2020-03-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13909", "frCitation": "85 FR 16227", "frDocumentNumber": "2020-06161"}'::jsonb)
    RETURNING id INTO m_executive_order_13909;
  END IF;

  IF m_executive_order_13909 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13909 AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13909, 'pandemic_preparedness', true, 'yea_supports',
         'Section 1 finds that health and medical resources needed to respond to COVID-19, ''including personal protective equipment and ventilators,'' meet the Defense Production Act criteria. Section 2 delegates authority to the Health and Human Services Secretary to set priorities and allocate those resources.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13909 AND issue_key = 'healthcare') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13909, 'healthcare', false, 'yea_supports',
         'Section 1 says the spread of COVID-19 ''threatens to strain our Nation''s healthcare system'' and that resources must be ''properly distributed to the Nation''s healthcare system and others with the greatest need.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13909, 'trump', 'issued', true, TIMESTAMPTZ '2020-03-18T00:00:00Z', u,
       'Signed Executive Order 13909 on 2020-03-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13909 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-03-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13909 document record, 85 FR 16227',
             'https://www.federalregister.gov/documents/2020/03/23/2020-06161/prioritizing-and-allocating-health-and-medical-resources-to-respond-to-the-spread-of-covid-19',
             'Signed March 18, 2020 and published March 23, 2020 at 85 FR 16227. The register''s disposition record for this document reads: ''See: EO 13603, March 16, 2012''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-03-23T00:00:00Z');
    END IF;
  END IF;
END $$
