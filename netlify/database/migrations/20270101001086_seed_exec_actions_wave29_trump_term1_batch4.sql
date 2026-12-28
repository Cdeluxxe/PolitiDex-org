-- -----------------------------------------------------------------------------
-- Executive Enactment Record - wave 29: Trump Term 1 executive actions, batch 4.
--    Forty first-term executive orders of President Donald J. Trump not
--    previously on file, from Executive Order 13910 through Executive Order 13955,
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
-- takes its column default. Five routine administrative or out-of-taxonomy orders
-- are filed with no issue row: Executive Orders 13914, 13915, 13916, 13918,
-- and 13923.
--
-- Issue rows are guarded by NOT EXISTS on (measure_id, issue_key), as in waves
-- 15 and later, because the unique index was widened to include support_meaning.
--
-- APPEND-ONLY
-- No UPDATE, no DELETE, no ALTER.
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  m_executive_order_13910                  integer;
  m_executive_order_13911                  integer;
  m_executive_order_13912                  integer;
  m_executive_order_13913                  integer;
  m_executive_order_13914                  integer;
  m_executive_order_13915                  integer;
  m_executive_order_13916                  integer;
  m_executive_order_13917                  integer;
  m_executive_order_13918                  integer;
  m_executive_order_13919                  integer;
  m_executive_order_13920                  integer;
  m_executive_order_13921                  integer;
  m_executive_order_13922                  integer;
  m_executive_order_13923                  integer;
  m_executive_order_13924                  integer;
  m_executive_order_13926                  integer;
  m_executive_order_13927                  integer;
  m_executive_order_13928                  integer;
  m_executive_order_13930                  integer;
  m_executive_order_13931                  integer;
  m_executive_order_13932                  integer;
  m_executive_order_13933                  integer;
  m_executive_order_13934                  integer;
  m_executive_order_13935                  integer;
  m_executive_order_13936                  integer;
  m_executive_order_13938                  integer;
  m_executive_order_13939                  integer;
  m_executive_order_13940                  integer;
  m_executive_order_13941                  integer;
  m_executive_order_13943                  integer;
  m_executive_order_13944                  integer;
  m_executive_order_13945                  integer;
  m_executive_order_13946                  integer;
  m_executive_order_13947                  integer;
  m_executive_order_13948                  integer;
  m_executive_order_13949                  integer;
  m_executive_order_13952                  integer;
  m_executive_order_13953                  integer;
  m_executive_order_13954                  integer;
  m_executive_order_13955                  integer;
  pos            integer;
  u              text;
  us             text;
BEGIN

  -- -----------------------------------------------------------------------------
  -- 1. Executive Order 13910 - Preventing Hoarding of Health and Medical Resources To Respond to the Spread of COVID-19
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/03/26/2020-06478/preventing-hoarding-of-health-and-medical-resources-to-respond-to-the-spread-of-covid-19';
  us := 'https://www.federalregister.gov/documents/2020/03/26/2020-06478/preventing-hoarding-of-health-and-medical-resources-to-respond-to-the-spread-of-covid-19';

  SELECT id INTO m_executive_order_13910
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13910'
   LIMIT 1;

  IF m_executive_order_13910 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13910',
       'Preventing Hoarding of Health and Medical Resources To Respond to the Spread of COVID-19',
       'Preventing Hoarding of Health and Medical Resources To Respond to the Spread of COVID-19',
       'Signed 2020-03-23 and published at 85 FR 17001 on 2020-03-26. Delegated Defense Production Act authority to the Secretary of Health and Human Services to prevent hoarding of health and medical resources, such as personal protective equipment and disinfecting products, needed to respond to COVID-19.',
       NULL, TIMESTAMPTZ '2020-03-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13910", "frCitation": "85 FR 17001", "frDocumentNumber": "2020-06478"}'::jsonb)
    RETURNING id INTO m_executive_order_13910;
  END IF;

  IF m_executive_order_13910 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13910 AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13910, 'pandemic_preparedness', true, 'yea_supports',
         'Section 1 states the policy ''that health and medical resources needed to respond to the spread of COVID-19, such as personal protective equipment and sanitizing and disinfecting products, are not hoarded'' and delegates the Secretary of Health and Human Services authority under section 102 of the Defense Production Act to prevent hoarding.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13910 AND issue_key = 'healthcare') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13910, 'healthcare', false, 'yea_supports',
         'Section 1 says the policy exists ''to ensure that our Nation''s healthcare systems are able to surge capacity and capability to respond to the spread of COVID-19'' and names personal protective equipment and sanitizing and disinfecting products as the resources that must not be hoarded.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13910, 'trump', 'issued', true, TIMESTAMPTZ '2020-03-23T00:00:00Z', u,
       'Signed Executive Order 13910 on 2020-03-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13910 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-03-26T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13910 document record, 85 FR 17001',
             'https://www.federalregister.gov/documents/2020/03/26/2020-06478/preventing-hoarding-of-health-and-medical-resources-to-respond-to-the-spread-of-covid-19',
             'Signed March 23, 2020 and published March 26, 2020 at 85 FR 17001. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-03-26T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2024-04-12T00:00:00Z',
             'Executive Order 14122 of April 12, 2024, signed by the same President in his second term',
             'Federal Register — Executive Order 13910 document record, disposition notes',
             'https://www.federalregister.gov/documents/2020/03/26/2020-06478/preventing-hoarding-of-health-and-medical-resources-to-respond-to-the-spread-of-covid-19',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 14122, April 12, 2024''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2024-04-12T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 2. Executive Order 13911 - Delegating Additional Authority Under the Defense Production Act With Respect to Health and Medical Resources To Respond to the Spread of COVID-19
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/04/01/2020-06969/delegating-additional-authority-under-the-defense-production-act-with-respect-to-health-and-medical';
  us := 'https://www.federalregister.gov/documents/2020/04/01/2020-06969/delegating-additional-authority-under-the-defense-production-act-with-respect-to-health-and-medical';

  SELECT id INTO m_executive_order_13911
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13911'
   LIMIT 1;

  IF m_executive_order_13911 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13911',
       'Delegating Additional Authority Under the Defense Production Act With Respect to Health and Medical Resources To Respond to the Spread of COVID-19',
       'Delegating Additional Authority Under the Defense Production Act With Respect to Health and Medical Resources To Respond to the Spread of COVID-19',
       'Signed 2020-03-27 and published at 85 FR 18403 on 2020-04-01. Delegated Defense Production Act authority to the Secretaries of Health and Human Services and Homeland Security to expand domestic production of health and medical resources, including personal protective equipment and ventilators, for the COVID-19 response.',
       NULL, TIMESTAMPTZ '2020-03-27T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13911", "frCitation": "85 FR 18403", "frDocumentNumber": "2020-06969"}'::jsonb)
    RETURNING id INTO m_executive_order_13911;
  END IF;

  IF m_executive_order_13911 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13911 AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13911, 'pandemic_preparedness', true, 'yea_supports',
         'Section 1 states the policy ''to expand domestic production of health and medical resources needed to respond to the spread of COVID-19, including personal protective equipment and ventilators'' and delegates title III authority to guarantee loans, make loans, and make purchases and commitments to purchase.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13911 AND issue_key = 'healthcare') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13911, 'healthcare', false, 'yea_supports',
         'Section 1 says the policy is meant ''to ensure that our healthcare systems are able to surge capacity and capability to respond to the spread of COVID-19'' by expanding domestic production of personal protective equipment and ventilators.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13911, 'trump', 'issued', true, TIMESTAMPTZ '2020-03-27T00:00:00Z', u,
       'Signed Executive Order 13911 on 2020-03-27. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13911 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-04-01T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13911 document record, 85 FR 18403',
             'https://www.federalregister.gov/documents/2020/04/01/2020-06969/delegating-additional-authority-under-the-defense-production-act-with-respect-to-health-and-medical',
             'Signed March 27, 2020 and published April 1, 2020 at 85 FR 18403. The register''s disposition record for this document reads: ''See: EO 13603, March 16, 2012; EO 13909, March 18, 2020; EO 13910, March 23, 2020''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-04-01T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 3. Executive Order 13912 - National Emergency Authority To Order the Selected Reserve and Certain Members of the Individual Ready Reserve of the Armed Forces to Active Duty
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/04/01/2020-06985/national-emergency-authority-to-order-the-selected-reserve-and-certain-members-of-the-individual';
  us := 'https://www.federalregister.gov/documents/2020/04/01/2020-06985/national-emergency-authority-to-order-the-selected-reserve-and-certain-members-of-the-individual';

  SELECT id INTO m_executive_order_13912
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13912'
   LIMIT 1;

  IF m_executive_order_13912 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13912',
       'National Emergency Authority To Order the Selected Reserve and Certain Members of the Individual Ready Reserve of the Armed Forces to Active Duty',
       'National Emergency Authority To Order the Selected Reserve and Certain Members of the Individual Ready Reserve of the Armed Forces to Active Duty',
       'Signed 2020-03-27 and published at 85 FR 18407 on 2020-04-01. Invoked national emergency authority allowing the Secretaries of Defense and Homeland Security to order Selected Reserve and certain Individual Ready Reserve members to active duty for up to 24 months to respond to COVID-19.',
       NULL, TIMESTAMPTZ '2020-03-27T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13912", "frCitation": "85 FR 18407", "frDocumentNumber": "2020-06985"}'::jsonb)
    RETURNING id INTO m_executive_order_13912;
  END IF;

  IF m_executive_order_13912 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13912 AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13912, 'pandemic_preparedness', true, 'yea_supports',
         'The order is issued ''in furtherance of Proclamation 9994'' declaring the COVID-19 national emergency, and section 1 invokes reserve activation authority so that the service secretaries may order to active duty Ready Reserve units and members ''not to exceed 1,000,000 members on active duty at any one time'' as needed to respond.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13912, 'trump', 'issued', true, TIMESTAMPTZ '2020-03-27T00:00:00Z', u,
       'Signed Executive Order 13912 on 2020-03-27. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13912 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-04-01T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13912 document record, 85 FR 18407',
             'https://www.federalregister.gov/documents/2020/04/01/2020-06985/national-emergency-authority-to-order-the-selected-reserve-and-certain-members-of-the-individual',
             'Signed March 27, 2020 and published April 1, 2020 at 85 FR 18407. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-04-01T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 4. Executive Order 13913 - Establishing the Committee for the Assessment of Foreign Participation in the United States Telecommunications Services Sector
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/04/08/2020-07530/establishing-the-committee-for-the-assessment-of-foreign-participation-in-the-united-states';
  us := 'https://www.federalregister.gov/documents/2020/04/08/2020-07530/establishing-the-committee-for-the-assessment-of-foreign-participation-in-the-united-states';

  SELECT id INTO m_executive_order_13913
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13913'
   LIMIT 1;

  IF m_executive_order_13913 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13913',
       'Establishing the Committee for the Assessment of Foreign Participation in the United States Telecommunications Services Sector',
       'Establishing the Committee for the Assessment of Foreign Participation in the United States Telecommunications Services Sector',
       'Signed 2020-04-04 and published at 85 FR 19643 on 2020-04-08. Established the Committee for the Assessment of Foreign Participation in the United States Telecommunications Services Sector to review FCC license applications for national security and law enforcement risks from foreign participation and recommend dismissal, denial, conditions or revocation.',
       NULL, TIMESTAMPTZ '2020-04-04T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13913", "frCitation": "85 FR 19643", "frDocumentNumber": "2020-07530"}'::jsonb)
    RETURNING id INTO m_executive_order_13913;
  END IF;

  IF m_executive_order_13913 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13913 AND issue_key = 'cybersecurity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13913, 'cybersecurity', true, 'yea_supports',
         'Section 1 states that ''the security, integrity, and availability of United States telecommunications networks are vital to United States national security and law enforcement interests.'' Section 3(a) charges the committee with reviewing applications and licenses for risks to national security and recommending that the FCC dismiss or deny an application, condition it on mitigation measures, or revoke a license.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13913 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13913, 'strong_defense', false, 'yea_supports',
         'Section 3(b) makes the Secretary of Defense, the Attorney General and the Secretary of Homeland Security the committee members, and section 3(a) directs them to respond to national security risks posed by foreign participation in the telecommunications services sector.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13913, 'trump', 'issued', true, TIMESTAMPTZ '2020-04-04T00:00:00Z', u,
       'Signed Executive Order 13913 on 2020-04-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13913 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-04-08T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13913 document record, 85 FR 19643',
             'https://www.federalregister.gov/documents/2020/04/08/2020-07530/establishing-the-committee-for-the-assessment-of-foreign-participation-in-the-united-states',
             'Signed April 4, 2020 and published April 8, 2020 at 85 FR 19643. The register''s disposition record for this document reads: ''See: EO 12333, December 4, 1981; EO 14117, February 28, 2024''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-04-08T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 5. Executive Order 13914 - Encouraging International Support for the Recovery and Use of Space Resources
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/04/10/2020-07800/encouraging-international-support-for-the-recovery-and-use-of-space-resources';
  us := 'https://www.federalregister.gov/documents/2020/04/10/2020-07800/encouraging-international-support-for-the-recovery-and-use-of-space-resources';

  SELECT id INTO m_executive_order_13914
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13914'
   LIMIT 1;

  IF m_executive_order_13914 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13914',
       'Encouraging International Support for the Recovery and Use of Space Resources',
       'Encouraging International Support for the Recovery and Use of Space Resources',
       'Signed 2020-04-06 and published at 85 FR 20381 on 2020-04-10. Declared it U.S. policy to encourage international support for the public and private recovery and use of resources in outer space, stated that the United States does not view outer space as a global commons, and directed the Secretary of State to seek agreements with foreign states on safe and sustainable space resource operations.',
       NULL, TIMESTAMPTZ '2020-04-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13914", "frCitation": "85 FR 20381", "frDocumentNumber": "2020-07800"}'::jsonb)
    RETURNING id INTO m_executive_order_13914;
  END IF;

  IF m_executive_order_13914 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13914, 'trump', 'issued', true, TIMESTAMPTZ '2020-04-06T00:00:00Z', u,
       'Signed Executive Order 13914 on 2020-04-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13914 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-04-10T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13914 document record, 85 FR 20381',
             'https://www.federalregister.gov/documents/2020/04/10/2020-07800/encouraging-international-support-for-the-recovery-and-use-of-space-resources',
             'Signed April 6, 2020 and published April 10, 2020 at 85 FR 20381. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-04-10T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 6. Executive Order 13915 - Providing an Order of Succession Within the Department of the Interior
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/04/17/2020-08392/providing-an-order-of-succession-within-the-department-of-the-interior';
  us := 'https://www.federalregister.gov/documents/2020/04/17/2020-08392/providing-an-order-of-succession-within-the-department-of-the-interior';

  SELECT id INTO m_executive_order_13915
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13915'
   LIMIT 1;

  IF m_executive_order_13915 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13915',
       'Providing an Order of Succession Within the Department of the Interior',
       'Providing an Order of Succession Within the Department of the Interior',
       'Signed 2020-04-14 and published at 85 FR 21733 on 2020-04-17. Set the order of succession within the Department of the Interior for periods when both the Secretary and the Deputy Secretary are unable to serve, and revoked Executive Order 13244.',
       NULL, TIMESTAMPTZ '2020-04-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13915", "frCitation": "85 FR 21733", "frDocumentNumber": "2020-08392"}'::jsonb)
    RETURNING id INTO m_executive_order_13915;
  END IF;

  IF m_executive_order_13915 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13915, 'trump', 'issued', true, TIMESTAMPTZ '2020-04-14T00:00:00Z', u,
       'Signed Executive Order 13915 on 2020-04-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13915 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-04-17T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13915 document record, 85 FR 21733',
             'https://www.federalregister.gov/documents/2020/04/17/2020-08392/providing-an-order-of-succession-within-the-department-of-the-interior',
             'Signed April 14, 2020 and published April 17, 2020 at 85 FR 21733. The register''s disposition record for this document reads: ''Revokes: EO 13244, December 18, 2001''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-04-17T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 7. Executive Order 13916 - National Emergency Authority To Temporarily Extend Deadlines for Certain Estimated Payments
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/04/23/2020-08846/national-emergency-authority-to-temporarily-extend-deadlines-for-certain-estimated-payments';
  us := 'https://www.federalregister.gov/documents/2020/04/23/2020-08846/national-emergency-authority-to-temporarily-extend-deadlines-for-certain-estimated-payments';

  SELECT id INTO m_executive_order_13916
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13916'
   LIMIT 1;

  IF m_executive_order_13916 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13916',
       'National Emergency Authority To Temporarily Extend Deadlines for Certain Estimated Payments',
       'National Emergency Authority To Temporarily Extend Deadlines for Certain Estimated Payments',
       'Signed 2020-04-18 and published at 85 FR 22951 on 2020-04-23. Invoked emergency authority under customs law so the Secretary of the Treasury could temporarily extend deadlines for estimated payments owed by importers suffering significant financial hardship because of COVID-19.',
       NULL, TIMESTAMPTZ '2020-04-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13916", "frCitation": "85 FR 22951", "frDocumentNumber": "2020-08846"}'::jsonb)
    RETURNING id INTO m_executive_order_13916;
  END IF;

  IF m_executive_order_13916 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13916, 'trump', 'issued', true, TIMESTAMPTZ '2020-04-18T00:00:00Z', u,
       'Signed Executive Order 13916 on 2020-04-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13916 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-04-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13916 document record, 85 FR 22951',
             'https://www.federalregister.gov/documents/2020/04/23/2020-08846/national-emergency-authority-to-temporarily-extend-deadlines-for-certain-estimated-payments',
             'Signed April 18, 2020 and published April 23, 2020 at 85 FR 22951. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-04-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 8. Executive Order 13917 - Delegating Authority Under the Defense Production Act With Respect to Food Supply Chain Resources During the National Emergency Caused by the Outbreak of COVID- 19
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/05/01/2020-09536/delegating-authority-under-the-defense-production-act-with-respect-to-food-supply-chain-resources';
  us := 'https://www.federalregister.gov/documents/2020/05/01/2020-09536/delegating-authority-under-the-defense-production-act-with-respect-to-food-supply-chain-resources';

  SELECT id INTO m_executive_order_13917
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13917'
   LIMIT 1;

  IF m_executive_order_13917 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13917',
       'Delegating Authority Under the Defense Production Act With Respect to Food Supply Chain Resources During the National Emergency Caused by the Outbreak of COVID- 19',
       'Delegating Authority Under the Defense Production Act With Respect to Food Supply Chain Resources During the National Emergency Caused by the Outbreak of COVID- 19',
       'Signed 2020-04-28 and published at 85 FR 26313 on 2020-05-01. Delegated Defense Production Act authority to the Secretary of Agriculture over food supply chain resources, directing action to keep meat and poultry processors operating during the COVID-19 national emergency.',
       NULL, TIMESTAMPTZ '2020-04-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13917", "frCitation": "85 FR 26313", "frDocumentNumber": "2020-09536"}'::jsonb)
    RETURNING id INTO m_executive_order_13917;
  END IF;

  IF m_executive_order_13917 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13917 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13917, 'rural_ag', true, 'yea_supports',
         'Section 1 finds that ''meat and poultry in the food supply chain meet the criteria specified in section 101(b) of the Act'' and directs the Secretary of Agriculture to take all appropriate action to ensure that meat and poultry processors continue operating.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13917 AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13917, 'pandemic_preparedness', false, 'yea_supports',
         'Section 1 says closures of processing facilities ''threaten the continued functioning of the national meat and poultry supply chain, undermining critical infrastructure during the national emergency'' caused by COVID-19.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13917, 'trump', 'issued', true, TIMESTAMPTZ '2020-04-28T00:00:00Z', u,
       'Signed Executive Order 13917 on 2020-04-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13917 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-05-01T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13917 document record, 85 FR 26313',
             'https://www.federalregister.gov/documents/2020/05/01/2020-09536/delegating-authority-under-the-defense-production-act-with-respect-to-food-supply-chain-resources',
             'Signed April 28, 2020 and published May 1, 2020 at 85 FR 26313. The register''s disposition record for this document reads: ''See: EO 13603, March 16, 2012''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-05-01T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 9. Executive Order 13918 - Establishment of the Interagency Labor Committee for Monitoring and Enforcement Under Section 711 of the United States-Mexico-Canada Agreement Implementation Act
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/05/01/2020-09537/establishment-of-the-interagency-labor-committee-for-monitoring-and-enforcement-under-section-711-of';
  us := 'https://www.federalregister.gov/documents/2020/05/01/2020-09537/establishment-of-the-interagency-labor-committee-for-monitoring-and-enforcement-under-section-711-of';

  SELECT id INTO m_executive_order_13918
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13918'
   LIMIT 1;

  IF m_executive_order_13918 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13918',
       'Establishment of the Interagency Labor Committee for Monitoring and Enforcement Under Section 711 of the United States-Mexico-Canada Agreement Implementation Act',
       'Establishment of the Interagency Labor Committee for Monitoring and Enforcement Under Section 711 of the United States-Mexico-Canada Agreement Implementation Act',
       'Signed 2020-04-28 and published at 85 FR 26315 on 2020-05-01. Established the Interagency Labor Committee for Monitoring and Enforcement under section 711 of the United States-Mexico-Canada Agreement Implementation Act.',
       NULL, TIMESTAMPTZ '2020-04-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13918", "frCitation": "85 FR 26315", "frDocumentNumber": "2020-09537"}'::jsonb)
    RETURNING id INTO m_executive_order_13918;
  END IF;

  IF m_executive_order_13918 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13918, 'trump', 'issued', true, TIMESTAMPTZ '2020-04-28T00:00:00Z', u,
       'Signed Executive Order 13918 on 2020-04-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13918 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-05-01T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13918 document record, 85 FR 26315',
             'https://www.federalregister.gov/documents/2020/05/01/2020-09537/establishment-of-the-interagency-labor-committee-for-monitoring-and-enforcement-under-section-711-of',
             'Signed April 28, 2020 and published May 1, 2020 at 85 FR 26315. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-05-01T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 10. Executive Order 13919 - Ordering the Selected Reserve of the Armed Forces to Active Duty
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/05/04/2020-09645/ordering-the-selected-reserve-of-the-armed-forces-to-active-duty';
  us := 'https://www.federalregister.gov/documents/2020/05/04/2020-09645/ordering-the-selected-reserve-of-the-armed-forces-to-active-duty';

  SELECT id INTO m_executive_order_13919
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13919'
   LIMIT 1;

  IF m_executive_order_13919 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13919',
       'Ordering the Selected Reserve of the Armed Forces to Active Duty',
       'Ordering the Selected Reserve of the Armed Forces to Active Duty',
       'Signed 2020-04-30 and published at 85 FR 26591 on 2020-05-04. Directed the Secretary of Defense to order up to 200 Selected Reservists to active duty for not more than 365 days to augment the Armed Forces for the Enhanced Department of Defense Counternarcotic Operation in the Western Hemisphere.',
       NULL, TIMESTAMPTZ '2020-04-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13919", "frCitation": "85 FR 26591", "frDocumentNumber": "2020-09645"}'::jsonb)
    RETURNING id INTO m_executive_order_13919;
  END IF;

  IF m_executive_order_13919 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13919 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13919, 'strong_defense', true, 'yea_supports',
         'The order determines it is necessary to augment the regular Armed Forces ''for a named operational mission, specifically the "Enhanced Department of Defense Counternarcotic Operation in the Western Hemisphere,"'' and section 1 directs the Secretary of Defense to order Selected Reserve members to active duty, ''not to exceed 200 Selected Reservists at any one time.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13919, 'trump', 'issued', true, TIMESTAMPTZ '2020-04-30T00:00:00Z', u,
       'Signed Executive Order 13919 on 2020-04-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13919 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-05-04T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13919 document record, 85 FR 26591',
             'https://www.federalregister.gov/documents/2020/05/04/2020-09645/ordering-the-selected-reserve-of-the-armed-forces-to-active-duty',
             'Signed April 30, 2020 and published May 4, 2020 at 85 FR 26591. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-05-04T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 11. Executive Order 13920 - Securing the United States Bulk-Power System
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/05/04/2020-09695/securing-the-united-states-bulk-power-system';
  us := 'https://www.federalregister.gov/documents/2020/05/04/2020-09695/securing-the-united-states-bulk-power-system';

  SELECT id INTO m_executive_order_13920
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13920'
   LIMIT 1;

  IF m_executive_order_13920 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13920',
       'Securing the United States Bulk-Power System',
       'Securing the United States Bulk-Power System',
       'Signed 2020-05-01 and published at 85 FR 26595 on 2020-05-04. Declared a national emergency over threats to the United States bulk-power system and prohibited transactions in bulk-power system electric equipment supplied by persons tied to foreign adversaries where the Secretary of Energy finds an undue risk.',
       NULL, TIMESTAMPTZ '2020-05-01T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13920", "frCitation": "85 FR 26595", "frDocumentNumber": "2020-09695"}'::jsonb)
    RETURNING id INTO m_executive_order_13920;
  END IF;

  IF m_executive_order_13920 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13920 AND issue_key = 'grid_reliability') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13920, 'grid_reliability', true, 'yea_supports',
         'The order finds that ''foreign adversaries are increasingly creating and exploiting vulnerabilities in the United States bulk-power system'' and declares a national emergency. Section 1(a) prohibits transactions in bulk-power system electric equipment supplied by persons tied to a foreign adversary where the Energy Secretary determines the transaction poses an undue risk.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13920 AND issue_key = 'cybersecurity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13920, 'cybersecurity', false, 'yea_supports',
         'The order states that the bulk-power system ''is a target of those seeking to commit malicious acts against the United States and its people, including malicious cyber activities'' and says additional steps are required ''to protect the security, integrity, and reliability of bulk-power system electric equipment.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13920, 'trump', 'issued', true, TIMESTAMPTZ '2020-05-01T00:00:00Z', u,
       'Signed Executive Order 13920 on 2020-05-01. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13920 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-05-04T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13920 document record, 85 FR 26595',
             'https://www.federalregister.gov/documents/2020/05/04/2020-09695/securing-the-united-states-bulk-power-system',
             'Signed May 1, 2020 and published May 4, 2020 at 85 FR 26595. The register''s disposition record for this document reads: ''Suspended by: EO 13990, January 20, 2021.'' Section 7(c) of Executive Order 13990 reads: ''Executive Order 13920 of May 1, 2020 (Securing the United States Bulk-Power System), is hereby suspended for 90 days.'' The register records no later revocation of this order. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-05-04T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 12. Executive Order 13921 - Promoting American Seafood Competitiveness and Economic Growth
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/05/12/2020-10315/promoting-american-seafood-competitiveness-and-economic-growth';
  us := 'https://www.federalregister.gov/documents/2020/05/12/2020-10315/promoting-american-seafood-competitiveness-and-economic-growth';

  SELECT id INTO m_executive_order_13921
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13921'
   LIMIT 1;

  IF m_executive_order_13921 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13921',
       'Promoting American Seafood Competitiveness and Economic Growth',
       'Promoting American Seafood Competitiveness and Economic Growth',
       'Signed 2020-05-07 and published at 85 FR 28471 on 2020-05-12. Directed actions to promote American seafood competitiveness, including reducing regulatory burdens on fishermen and aquaculture, combating illegal fishing, streamlining aquaculture permitting, and developing a seafood trade strategy.',
       NULL, TIMESTAMPTZ '2020-05-07T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13921", "frCitation": "85 FR 28471", "frDocumentNumber": "2020-10315"}'::jsonb)
    RETURNING id INTO m_executive_order_13921;
  END IF;

  IF m_executive_order_13921 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13921 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13921, 'rural_ag', true, 'yea_supports',
         'Section 1 says ''more effective permitting related to offshore aquaculture and additional streamlining of fishery regulations have the potential to revolutionize American seafood production, enhance rural prosperity.'' Section 2(a) makes it policy to ''identify and remove unnecessary regulatory barriers restricting American fishermen and aquaculture producers.''', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13921 AND issue_key = 'illegal_fishing') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13921, 'illegal_fishing', false, 'yea_supports',
         'Section 5(a) directs the Secretary of Commerce to issue, as appropriate, a proposed rule further implementing the Port State Measures Agreement on illegal, unreported and unregulated fishing, and section 5(b) directs agencies to improve enforcement against it.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13921 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13921, 'permitting_reform', false, 'yea_supports',
         'Section 6(a) directs agencies to complete environmental reviews and authorization decisions for covered aquaculture projects ''within 2 years,'' and section 6(b) directs the Army Corps of Engineers to propose nationwide permits for finfish and seaweed aquaculture.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13921 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13921, 'econ_trade', false, 'yea_supports',
         'Section 11(c) directs the Seafood Trade Task Force to recommend a strategy that ''identifies opportunities to improve access to foreign markets through trade policy and negotiations, resolves technical barriers to United States seafood exports.''', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13921 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13921, 'gov_regulation', false, 'yea_supports',
         'Section 1 says that ''by removing outdated and unnecessarily burdensome regulations'' the government can revitalize the seafood industry, and section 4 asks fishery councils for actions to reduce burdens on domestic fishing.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13921, 'trump', 'issued', true, TIMESTAMPTZ '2020-05-07T00:00:00Z', u,
       'Signed Executive Order 13921 on 2020-05-07. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13921 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-05-12T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13921 document record, 85 FR 28471',
             'https://www.federalregister.gov/documents/2020/05/12/2020-10315/promoting-american-seafood-competitiveness-and-economic-growth',
             'Signed May 7, 2020 and published May 12, 2020 at 85 FR 28471. The register''s disposition record for this document reads: ''See: EO 13807, August 15, 2017; See: EO 14276, April 17, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-05-12T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 13. Executive Order 13922 - Delegating Authority Under the Defense Production Act to the Chief Executive Officer of the United States International Development Finance Corporation To Respond to the COVID-19 Outbreak
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/05/19/2020-10953/delegating-authority-under-the-defense-production-act-to-the-chief-executive-officer-of-the-united';
  us := 'https://www.federalregister.gov/documents/2020/05/19/2020-10953/delegating-authority-under-the-defense-production-act-to-the-chief-executive-officer-of-the-united';

  SELECT id INTO m_executive_order_13922
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13922'
   LIMIT 1;

  IF m_executive_order_13922 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13922',
       'Delegating Authority Under the Defense Production Act to the Chief Executive Officer of the United States International Development Finance Corporation To Respond to the COVID-19 Outbreak',
       'Delegating Authority Under the Defense Production Act to the Chief Executive Officer of the United States International Development Finance Corporation To Respond to the COVID-19 Outbreak',
       'Signed 2020-05-14 and published at 85 FR 30583 on 2020-05-19. Delegated Defense Production Act authority to the Chief Executive Officer of the United States International Development Finance Corporation to make loans and purchases supporting domestic production of strategic resources needed to respond to COVID-19.',
       NULL, TIMESTAMPTZ '2020-05-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13922", "frCitation": "85 FR 30583", "frDocumentNumber": "2020-10953"}'::jsonb)
    RETURNING id INTO m_executive_order_13922;
  END IF;

  IF m_executive_order_13922 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13922 AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13922, 'pandemic_preparedness', true, 'yea_supports',
         'Section 1 states the policy ''to further expand domestic production of strategic resources needed to respond to the COVID-19 outbreak, including strengthening relevant supply chains within the United States and its territories'' and delegates title III authority to the DFC chief executive.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13922, 'trump', 'issued', true, TIMESTAMPTZ '2020-05-14T00:00:00Z', u,
       'Signed Executive Order 13922 on 2020-05-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13922 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-05-19T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13922 document record, 85 FR 30583',
             'https://www.federalregister.gov/documents/2020/05/19/2020-10953/delegating-authority-under-the-defense-production-act-to-the-chief-executive-officer-of-the-united',
             'Signed May 14, 2020 and published May 19, 2020 at 85 FR 30583. The register''s disposition record for this document reads: ''See: EO 13603, March 16, 2012; EO 13911, March 27, 2020''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-05-19T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 14. Executive Order 13923 - Establishment of the Forced Labor Enforcement Task Force Under Section 741 of the United States- Mexico-Canada Agreement Implementation Act
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/05/20/2020-10993/establishment-of-the-forced-labor-enforcement-task-force-under-section-741-of-the-united-states-';
  us := 'https://www.federalregister.gov/documents/2020/05/20/2020-10993/establishment-of-the-forced-labor-enforcement-task-force-under-section-741-of-the-united-states-';

  SELECT id INTO m_executive_order_13923
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13923'
   LIMIT 1;

  IF m_executive_order_13923 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13923',
       'Establishment of the Forced Labor Enforcement Task Force Under Section 741 of the United States- Mexico-Canada Agreement Implementation Act',
       'Establishment of the Forced Labor Enforcement Task Force Under Section 741 of the United States- Mexico-Canada Agreement Implementation Act',
       'Signed 2020-05-15 and published at 85 FR 30587 on 2020-05-20. Established the Forced Labor Enforcement Task Force under section 741 of the United States-Mexico-Canada Agreement Implementation Act to monitor enforcement of the prohibition on imports made with forced labor.',
       NULL, TIMESTAMPTZ '2020-05-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13923", "frCitation": "85 FR 30587", "frDocumentNumber": "2020-10993"}'::jsonb)
    RETURNING id INTO m_executive_order_13923;
  END IF;

  IF m_executive_order_13923 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13923, 'trump', 'issued', true, TIMESTAMPTZ '2020-05-15T00:00:00Z', u,
       'Signed Executive Order 13923 on 2020-05-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13923 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-05-20T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13923 document record, 85 FR 30587',
             'https://www.federalregister.gov/documents/2020/05/20/2020-10993/establishment-of-the-forced-labor-enforcement-task-force-under-section-741-of-the-united-states-',
             'Signed May 15, 2020 and published May 20, 2020 at 85 FR 30587. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-05-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 15. Executive Order 13924 - Regulatory Relief To Support Economic Recovery
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/05/22/2020-11301/regulatory-relief-to-support-economic-recovery';
  us := 'https://www.federalregister.gov/documents/2020/05/22/2020-11301/regulatory-relief-to-support-economic-recovery';

  SELECT id INTO m_executive_order_13924
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13924'
   LIMIT 1;

  IF m_executive_order_13924 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13924',
       'Regulatory Relief To Support Economic Recovery',
       'Regulatory Relief To Support Economic Recovery',
       'Signed 2020-05-19 and published at 85 FR 31353 on 2020-05-22. Directed federal agencies to use emergency authorities and to rescind, modify, waive or exempt businesses from regulatory requirements that may inhibit economic recovery from COVID-19, and to apply fairness principles in administrative enforcement.',
       NULL, TIMESTAMPTZ '2020-05-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13924", "frCitation": "85 FR 31353", "frDocumentNumber": "2020-11301"}'::jsonb)
    RETURNING id INTO m_executive_order_13924;
  END IF;

  IF m_executive_order_13924 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13924 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13924, 'gov_regulation', true, 'yea_supports',
         'Section 1 directs agencies to address the economic emergency ''by rescinding, modifying, waiving, or providing exemptions from regulations and other requirements that may inhibit economic recovery.'' Section 7 directs agencies to review temporary rollbacks and decide which would promote economic recovery if made permanent.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13924 AND issue_key = 'econ_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13924, 'econ_growth', false, 'yea_supports',
         'Section 4 directs agencies to consider rescinding or waiving requirements ''for the purpose of promoting job creation and economic growth.''', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13924 AND issue_key = 'econ_smallbiz') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13924, 'econ_smallbiz', false, 'yea_supports',
         'Section 1 says agencies ''should also give businesses, especially small businesses, the confidence they need to re-open by providing guidance on what the law requires.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13924, 'trump', 'issued', true, TIMESTAMPTZ '2020-05-19T00:00:00Z', u,
       'Signed Executive Order 13924 on 2020-05-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13924 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-05-22T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13924 document record, 85 FR 31353',
             'https://www.federalregister.gov/documents/2020/05/22/2020-11301/regulatory-relief-to-support-economic-recovery',
             'Signed May 19, 2020 and published May 22, 2020 at 85 FR 31353. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-05-22T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-02-24T00:00:00Z',
             'Executive Order 14018 of February 24, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13924 document record, disposition notes',
             'https://www.federalregister.gov/documents/2020/05/22/2020-11301/regulatory-relief-to-support-economic-recovery',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 14018, February 24, 2021''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-02-24T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 16. Executive Order 13926 - Advancing International Religious Freedom
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/06/05/2020-12430/advancing-international-religious-freedom';
  us := 'https://www.federalregister.gov/documents/2020/06/05/2020-12430/advancing-international-religious-freedom';

  SELECT id INTO m_executive_order_13926
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13926'
   LIMIT 1;

  IF m_executive_order_13926 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13926',
       'Advancing International Religious Freedom',
       'Advancing International Religious Freedom',
       'Signed 2020-06-02 and published at 85 FR 34951 on 2020-06-05. Declared international religious freedom a foreign policy priority, directed a plan to prioritize it in foreign policy and foreign assistance, set a budget target for religious freedom programs, and directed training and economic tools to advance it.',
       NULL, TIMESTAMPTZ '2020-06-02T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13926", "frCitation": "85 FR 34951", "frDocumentNumber": "2020-12430"}'::jsonb)
    RETURNING id INTO m_executive_order_13926;
  END IF;

  IF m_executive_order_13926 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13926 AND issue_key = 'religious_liberty') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13926, 'religious_liberty', true, 'yea_supports',
         'Section 1(a) states that ''religious freedom for all people worldwide is a foreign policy priority of the United States.'' Section 3(a) directs the Secretary of State to budget at least 50 million dollars per fiscal year for programs that advance international religious freedom, and section 4 directs action plans for countries of particular concern.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13926, 'trump', 'issued', true, TIMESTAMPTZ '2020-06-02T00:00:00Z', u,
       'Signed Executive Order 13926 on 2020-06-02. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13926 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-06-05T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13926 document record, 85 FR 34951',
             'https://www.federalregister.gov/documents/2020/06/05/2020-12430/advancing-international-religious-freedom',
             'Signed June 2, 2020 and published June 5, 2020 at 85 FR 34951. The register''s disposition record for this document reads: ''See: EO 13818, December 20, 2017''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-06-05T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 17. Executive Order 13927 - Accelerating the Nation's Economic Recovery From the COVID-19 Emergency by Expediting Infrastructure Investments and Other Activities
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/06/09/2020-12584/accelerating-the-nations-economic-recovery-from-the-covid-19-emergency-by-expediting-infrastructure';
  us := 'https://www.federalregister.gov/documents/2020/06/09/2020-12584/accelerating-the-nations-economic-recovery-from-the-covid-19-emergency-by-expediting-infrastructure';

  SELECT id INTO m_executive_order_13927
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13927'
   LIMIT 1;

  IF m_executive_order_13927 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13927',
       'Accelerating the Nation''s Economic Recovery From the COVID-19 Emergency by Expediting Infrastructure Investments and Other Activities',
       'Accelerating the Nation''s Economic Recovery From the COVID-19 Emergency by Expediting Infrastructure Investments and Other Activities',
       'Signed 2020-06-04 and published at 85 FR 35165 on 2020-06-09. Directed agencies to use emergency authorities and streamlined environmental review and permitting procedures to expedite infrastructure investments and other activities to support economic recovery from COVID-19.',
       NULL, TIMESTAMPTZ '2020-06-04T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13927", "frCitation": "85 FR 35165", "frDocumentNumber": "2020-12584"}'::jsonb)
    RETURNING id INTO m_executive_order_13927;
  END IF;

  IF m_executive_order_13927 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13927 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13927, 'permitting_reform', true, 'yea_supports',
         'Section 6(b) directs agency heads to use, to the fullest extent possible and as allowed by law, ''emergency procedures, statutory exemptions, categorical exclusions, analyses that have already been completed, and concise and focused analyses'' under NEPA, and sections 7 and 8 give similar directions for Endangered Species Act emergency consultations and Army Corps emergency permitting.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13927 AND issue_key = 'infrastructure') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13927, 'infrastructure', false, 'yea_supports',
         'Section 3(a) directs the Secretary of Transportation to ''expedite work on, and completion of, all authorized and appropriated highway and other infrastructure projects,'' and section 4(a) directs the same for Army Corps civil works projects.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13927 AND issue_key = 'econ_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13927, 'econ_growth', false, 'yea_supports',
         'Section 2 says agencies ''should take all reasonable measures to speed infrastructure investments and to speed other actions in addition to such investments that will strengthen the economy and return Americans to work.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13927, 'trump', 'issued', true, TIMESTAMPTZ '2020-06-04T00:00:00Z', u,
       'Signed Executive Order 13927 on 2020-06-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13927 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-06-09T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13927 document record, 85 FR 35165',
             'https://www.federalregister.gov/documents/2020/06/09/2020-12584/accelerating-the-nations-economic-recovery-from-the-covid-19-emergency-by-expediting-infrastructure',
             'Signed June 4, 2020 and published June 9, 2020 at 85 FR 35165. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-06-09T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-01-20T00:00:00Z',
             'Executive Order 13990 of January 20, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13927 document record, disposition notes',
             'https://www.federalregister.gov/documents/2020/06/09/2020-12584/accelerating-the-nations-economic-recovery-from-the-covid-19-emergency-by-expediting-infrastructure',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 13990, January 20, 2021''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 18. Executive Order 13928 - Blocking Property of Certain Persons Associated With the International Criminal Court
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/06/15/2020-12953/blocking-property-of-certain-persons-associated-with-the-international-criminal-court';
  us := 'https://www.federalregister.gov/documents/2020/06/15/2020-12953/blocking-property-of-certain-persons-associated-with-the-international-criminal-court';

  SELECT id INTO m_executive_order_13928
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13928'
   LIMIT 1;

  IF m_executive_order_13928 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13928',
       'Blocking Property of Certain Persons Associated With the International Criminal Court',
       'Blocking Property of Certain Persons Associated With the International Criminal Court',
       'Signed 2020-06-11 and published at 85 FR 36139 on 2020-06-15. Declared a national emergency with respect to the International Criminal Court''s assertions of jurisdiction over U.S. and allied personnel, blocked property of certain persons associated with those efforts, and authorized suspending their entry.',
       NULL, TIMESTAMPTZ '2020-06-11T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13928", "frCitation": "85 FR 36139", "frDocumentNumber": "2020-12953"}'::jsonb)
    RETURNING id INTO m_executive_order_13928;
  END IF;

  IF m_executive_order_13928 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13928 AND issue_key = 'america_first_fp') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13928, 'america_first_fp', true, 'yea_supports',
         'The order finds that the ICC''s ''illegitimate assertions of jurisdiction over personnel of the United States and certain of its allies'' threaten to infringe U.S. sovereignty, declares a national emergency, and section 1(a) blocks property of foreign persons engaged in ICC efforts to investigate, arrest, detain or prosecute U.S. personnel without U.S. consent.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13928 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13928, 'strong_defense', false, 'yea_supports',
         'The order cites ''the ICC Prosecutor''s investigation into actions allegedly committed by United States military, intelligence, and other personnel in or relating to Afghanistan'' as part of the threat, and targets those engaged in ICC efforts against U.S. personnel.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13928, 'trump', 'issued', true, TIMESTAMPTZ '2020-06-11T00:00:00Z', u,
       'Signed Executive Order 13928 on 2020-06-11. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13928 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-06-15T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13928 document record, 85 FR 36139',
             'https://www.federalregister.gov/documents/2020/06/15/2020-12953/blocking-property-of-certain-persons-associated-with-the-international-criminal-court',
             'Signed June 11, 2020 and published June 15, 2020 at 85 FR 36139. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-06-15T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-04-01T00:00:00Z',
             'Executive Order 14022 of April 1, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13928 document record, disposition notes',
             'https://www.federalregister.gov/documents/2020/06/15/2020-12953/blocking-property-of-certain-persons-associated-with-the-international-criminal-court',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 14022, April 1, 2021''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-04-01T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 19. Executive Order 13930 - Strengthening the Child Welfare System for America's Children
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/06/29/2020-14077/strengthening-the-child-welfare-system-for-americas-children';
  us := 'https://www.federalregister.gov/documents/2020/06/29/2020-14077/strengthening-the-child-welfare-system-for-americas-children';

  SELECT id INTO m_executive_order_13930
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13930'
   LIMIT 1;

  IF m_executive_order_13930 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13930',
       'Strengthening the Child Welfare System for America''s Children',
       'Strengthening the Child Welfare System for America''s Children',
       'Signed 2020-06-24 and published at 85 FR 38741 on 2020-06-29. Directed the Department of Health and Human Services to strengthen partnerships with community and faith-based organizations, support foster and adoptive caregivers, and improve processes to prevent unnecessary removals and secure permanency for children in foster care.',
       NULL, TIMESTAMPTZ '2020-06-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13930", "frCitation": "85 FR 38741", "frDocumentNumber": "2020-14077"}'::jsonb)
    RETURNING id INTO m_executive_order_13930;
  END IF;

  IF m_executive_order_13930 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13930 AND issue_key = 'family_support') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13930, 'family_support', true, 'yea_supports',
         'Section 1 sets the goal of a child welfare system that ''reduces the need to place children into foster care; achieves safe permanency for those children who must come into foster care'' and decreases the share of young adults who age out. Section 3 directs support for guardianship, kinship care and youth exiting foster care.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13930, 'trump', 'issued', true, TIMESTAMPTZ '2020-06-24T00:00:00Z', u,
       'Signed Executive Order 13930 on 2020-06-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13930 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-06-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13930 document record, 85 FR 38741',
             'https://www.federalregister.gov/documents/2020/06/29/2020-14077/strengthening-the-child-welfare-system-for-americas-children',
             'Signed June 24, 2020 and published June 29, 2020 at 85 FR 38741. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-06-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 20. Executive Order 13931 - Continuing the President's National Council for the American Worker and the American Workforce Policy Advisory Board
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/07/01/2020-14328/continuing-the-presidents-national-council-for-the-american-worker-and-the-american-workforce-policy';
  us := 'https://www.federalregister.gov/documents/2020/07/01/2020-14328/continuing-the-presidents-national-council-for-the-american-worker-and-the-american-workforce-policy';

  SELECT id INTO m_executive_order_13931
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13931'
   LIMIT 1;

  IF m_executive_order_13931 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13931',
       'Continuing the President''s National Council for the American Worker and the American Workforce Policy Advisory Board',
       'Continuing the President''s National Council for the American Worker and the American Workforce Policy Advisory Board',
       'Signed 2020-06-26 and published at 85 FR 39455 on 2020-07-01. Continued the President''s National Council for the American Worker and the American Workforce Policy Advisory Board, established by Executive Order 13845, until September 30, 2021.',
       NULL, TIMESTAMPTZ '2020-06-26T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13931", "frCitation": "85 FR 39455", "frDocumentNumber": "2020-14328"}'::jsonb)
    RETURNING id INTO m_executive_order_13931;
  END IF;

  IF m_executive_order_13931 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13931 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13931, 'econ_workers', true, 'yea_supports',
         'Section 1 amends Executive Order 13845 so that the Council ''shall terminate on September 30, 2021, unless extended by the President,'' and section 2 continues the American Workforce Policy Advisory Board until the same date. Executive Order 13845 created the council to develop a strategy for skills-based education and job training.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13931, 'trump', 'issued', true, TIMESTAMPTZ '2020-06-26T00:00:00Z', u,
       'Signed Executive Order 13931 on 2020-06-26. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13931 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-07-01T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13931 document record, 85 FR 39455',
             'https://www.federalregister.gov/documents/2020/07/01/2020-14328/continuing-the-presidents-national-council-for-the-american-worker-and-the-american-workforce-policy',
             'Signed June 26, 2020 and published July 1, 2020 at 85 FR 39455. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-07-01T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-04-26T00:00:00Z',
             'Executive Order 14025 of April 26, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13931 document record, disposition notes',
             'https://www.federalregister.gov/documents/2020/07/01/2020-14328/continuing-the-presidents-national-council-for-the-american-worker-and-the-american-workforce-policy',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 14025 of April 26, 2021''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-04-26T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 21. Executive Order 13932 - Modernizing and Reforming the Assessment and Hiring of Federal Job Candidates
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/07/01/2020-14337/modernizing-and-reforming-the-assessment-and-hiring-of-federal-job-candidates';
  us := 'https://www.federalregister.gov/documents/2020/07/01/2020-14337/modernizing-and-reforming-the-assessment-and-hiring-of-federal-job-candidates';

  SELECT id INTO m_executive_order_13932
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13932'
   LIMIT 1;

  IF m_executive_order_13932 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13932',
       'Modernizing and Reforming the Assessment and Hiring of Federal Job Candidates',
       'Modernizing and Reforming the Assessment and Hiring of Federal Job Candidates',
       'Signed 2020-06-26 and published at 85 FR 39457 on 2020-07-01. Directed the Office of Personnel Management and agencies to revise federal job qualification standards and candidate assessments so that competitive service hiring relies on skills and competencies rather than educational attainment alone.',
       NULL, TIMESTAMPTZ '2020-06-26T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13932", "frCitation": "85 FR 39457", "frDocumentNumber": "2020-14337"}'::jsonb)
    RETURNING id INTO m_executive_order_13932;
  END IF;

  IF m_executive_order_13932 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13932 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13932, 'econ_workers', true, 'yea_supports',
         'Section 1 says the order directs reforms ''that will replace degree-based hiring with skills- and competency-based hiring.'' Section 2(a)(i) limits minimum educational requirements to positions where education is legally required to perform the duties.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13932, 'trump', 'issued', true, TIMESTAMPTZ '2020-06-26T00:00:00Z', u,
       'Signed Executive Order 13932 on 2020-06-26. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13932 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-07-01T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13932 document record, 85 FR 39457',
             'https://www.federalregister.gov/documents/2020/07/01/2020-14337/modernizing-and-reforming-the-assessment-and-hiring-of-federal-job-candidates',
             'Signed June 26, 2020 and published July 1, 2020 at 85 FR 39457. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-07-01T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 22. Executive Order 13933 - Protecting American Monuments, Memorials, and Statues and Combating Recent Criminal Violence
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/07/02/2020-14509/protecting-american-monuments-memorials-and-statues-and-combating-recent-criminal-violence';
  us := 'https://www.federalregister.gov/documents/2020/07/02/2020-14509/protecting-american-monuments-memorials-and-statues-and-combating-recent-criminal-violence';

  SELECT id INTO m_executive_order_13933
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13933'
   LIMIT 1;

  IF m_executive_order_13933 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13933',
       'Protecting American Monuments, Memorials, and Statues and Combating Recent Criminal Violence',
       'Protecting American Monuments, Memorials, and Statues and Combating Recent Criminal Violence',
       'Signed 2020-06-26 and published at 85 FR 40081 on 2020-07-02. Directed the Attorney General to prioritize prosecution of those who destroy or vandalize monuments, memorials, statues, government property or religious property, and set a policy of withholding certain federal support from jurisdictions and police agencies that fail to protect monuments.',
       NULL, TIMESTAMPTZ '2020-06-26T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13933", "frCitation": "85 FR 40081", "frDocumentNumber": "2020-14509"}'::jsonb)
    RETURNING id INTO m_executive_order_13933;
  END IF;

  IF m_executive_order_13933 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13933 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13933, 'tough_on_crime', true, 'yea_supports',
         'Section 2(a) states the policy ''to prosecute to the fullest extent permitted under Federal law'' any person that destroys, damages, vandalizes or desecrates a monument, memorial or statue, and section 3(a) directs the Attorney General to prioritize those investigations and prosecutions.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13933 AND issue_key = 'religious_liberty') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13933, 'religious_liberty', false, 'yea_supports',
         'Section 2(c) states the policy to prosecute any person or entity ''that damages, defaces, or destroys religious property, including by attacking, removing, or defacing depictions of Jesus or other religious figures or religious art work,'' citing laws that protect the free exercise of religion.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13933, 'trump', 'issued', true, TIMESTAMPTZ '2020-06-26T00:00:00Z', u,
       'Signed Executive Order 13933 on 2020-06-26. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13933 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-07-02T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13933 document record, 85 FR 40081',
             'https://www.federalregister.gov/documents/2020/07/02/2020-14509/protecting-american-monuments-memorials-and-statues-and-combating-recent-criminal-violence',
             'Signed June 26, 2020 and published July 2, 2020 at 85 FR 40081. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-07-02T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-05-14T00:00:00Z',
             'Executive Order 14029 of May 14, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13933 document record, disposition notes',
             'https://www.federalregister.gov/documents/2020/07/02/2020-14509/protecting-american-monuments-memorials-and-statues-and-combating-recent-criminal-violence',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 14029, May 14, 2021''. The order no longer stood from that date until the reinstatement recorded in the next row. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-05-14T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-29T00:00:00Z',
             'Executive Order 14189 of January 29, 2025, which reinstated it',
             'Federal Register — Executive Order 13933 document record, disposition notes',
             'https://www.federalregister.gov/documents/2020/07/02/2020-14509/protecting-american-monuments-memorials-and-statues-and-combating-recent-criminal-violence',
             'The disposition note on the register''s own record for this document reads: ''Revoked by: EO 14029, May 14, 2021 / Reinstated by: EO 14189, January 29, 2025 / See: EO 14252, March 27, 2025''. Executive Order 14189, signed January 29, 2025 and published February 3, 2025, reinstated this order, so it stands again. Reinstatement by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 23. Executive Order 13934 - Building and Rebuilding Monuments to American Heroes
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/07/08/2020-14872/building-and-rebuilding-monuments-to-american-heroes';
  us := 'https://www.federalregister.gov/documents/2020/07/08/2020-14872/building-and-rebuilding-monuments-to-american-heroes';

  SELECT id INTO m_executive_order_13934
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13934'
   LIMIT 1;

  IF m_executive_order_13934 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13934',
       'Building and Rebuilding Monuments to American Heroes',
       'Building and Rebuilding Monuments to American Heroes',
       'Signed 2020-07-03 and published at 85 FR 41165 on 2020-07-08. Established the Interagency Task Force for Building and Rebuilding Monuments to American Heroes and set a policy to establish a National Garden of American Heroes with statues of historically significant Americans.',
       NULL, TIMESTAMPTZ '2020-07-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13934", "frCitation": "85 FR 41165", "frDocumentNumber": "2020-14872"}'::jsonb)
    RETURNING id INTO m_executive_order_13934;
  END IF;

  IF m_executive_order_13934 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13934 AND issue_key = 'civics_education') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13934, 'civics_education', true, 'yea_supports',
         'Section 1 calls statues ''silent teachers in solid form of stone and metal'' that ''preserve the memory of our American story.'' Section 3 sets a policy to establish the National Garden of American Heroes, with statues of historically significant Americans, to open before July 4, 2026.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13934, 'trump', 'issued', true, TIMESTAMPTZ '2020-07-03T00:00:00Z', u,
       'Signed Executive Order 13934 on 2020-07-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13934 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-07-08T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13934 document record, 85 FR 41165',
             'https://www.federalregister.gov/documents/2020/07/08/2020-14872/building-and-rebuilding-monuments-to-american-heroes',
             'Signed July 3, 2020 and published July 8, 2020 at 85 FR 41165. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-07-08T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-01-18T00:00:00Z',
             'Executive Order 13978 of January 18, 2021, signed by the same President',
             'Federal Register — Executive Order 13934 document record, disposition notes',
             'https://www.federalregister.gov/documents/2020/07/08/2020-14872/building-and-rebuilding-monuments-to-american-heroes',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 13978, January 18, 2021''. The order no longer stood from that date until the reinstatement recorded in the next row. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-01-18T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-29T00:00:00Z',
             'Executive Order 14189 of January 29, 2025, which reinstated it',
             'Federal Register — Executive Order 13934 document record, disposition notes',
             'https://www.federalregister.gov/documents/2020/07/08/2020-14872/building-and-rebuilding-monuments-to-american-heroes',
             'The disposition note on the register''s own record for this document reads: ''See: EO 13933, June 26, 2020 / Revoked by: EO 13978, January 18, 2021 / Reinstated by: EO 14189, January 29, 2025''. Executive Order 14189, signed January 29, 2025 and published February 3, 2025, reinstated this order, so it stands again. Reinstatement by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 24. Executive Order 13935 - White House Hispanic Prosperity Initiative
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/07/14/2020-15338/white-house-hispanic-prosperity-initiative';
  us := 'https://www.federalregister.gov/documents/2020/07/14/2020-15338/white-house-hispanic-prosperity-initiative';

  SELECT id INTO m_executive_order_13935
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13935'
   LIMIT 1;

  IF m_executive_order_13935 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13935',
       'White House Hispanic Prosperity Initiative',
       'White House Hispanic Prosperity Initiative',
       'Signed 2020-07-09 and published at 85 FR 42683 on 2020-07-14. Established the White House Hispanic Prosperity Initiative and the President''s Advisory Commission on Hispanic Prosperity to improve Hispanic Americans'' access to educational and economic opportunities, superseding Executive Order 13555.',
       NULL, TIMESTAMPTZ '2020-07-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13935", "frCitation": "85 FR 42683", "frDocumentNumber": "2020-15338"}'::jsonb)
    RETURNING id INTO m_executive_order_13935;
  END IF;

  IF m_executive_order_13935 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13935 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13935, 'econ_workers', true, 'yea_supports',
         'Section 2(a) sets the mission ''to improve access by Hispanic Americans to educational and economic opportunities,'' and section 3(b)(i) charges the commission to ''promote pathways to in-demand jobs for Hispanic American students, including apprenticeships, internships, fellowships, mentorships, and work-based learning initiatives.''', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13935 AND issue_key = 'school_choice') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13935, 'school_choice', false, 'yea_supports',
         'Section 3(b)(iv) directs the commission to ''promote awareness of educational opportunities for Hispanic American students, including options to enhance school choice, personalized learning, family engagement, and civics education.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13935, 'trump', 'issued', true, TIMESTAMPTZ '2020-07-09T00:00:00Z', u,
       'Signed Executive Order 13935 on 2020-07-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13935 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-07-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13935 document record, 85 FR 42683',
             'https://www.federalregister.gov/documents/2020/07/14/2020-15338/white-house-hispanic-prosperity-initiative',
             'Signed July 9, 2020 and published July 14, 2020 at 85 FR 42683. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-07-14T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-09-13T00:00:00Z',
             'Executive Order 14045 of September 13, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 14045, 86 FR 51581',
             'https://www.federalregister.gov/documents/2021/09/16/2021-20165/white-house-initiative-on-advancing-educational-equity-excellence-and-economic-opportunity-for',
             'The disposition note on the register''s own record for this document reads: ''Supersedes: EO 13555, October 19, 2010 / Partially supersedes: EO 13889, September 27, 2019 / Superseded by: EO 14045, September 13, 2021.'' The order no longer stands as the operative instrument. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-09-13T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 25. Executive Order 13936 - The President's Executive Order on Hong Kong Normalization
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/07/17/2020-15646/the-presidents-executive-order-on-hong-kong-normalization';
  us := 'https://www.federalregister.gov/documents/2020/07/17/2020-15646/the-presidents-executive-order-on-hong-kong-normalization';

  SELECT id INTO m_executive_order_13936
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13936'
   LIMIT 1;

  IF m_executive_order_13936 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13936',
       'The President''s Executive Order on Hong Kong Normalization',
       'The President''s Executive Order on Hong Kong Normalization',
       'Signed 2020-07-14 and published at 85 FR 43413 on 2020-07-17. Determined that Hong Kong is no longer sufficiently autonomous to justify differential treatment relative to China, suspended or directed the elimination of preferential treatment for Hong Kong, declared a national emergency, and blocked property of persons involved in undermining Hong Kong''s autonomy.',
       NULL, TIMESTAMPTZ '2020-07-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13936", "frCitation": "85 FR 43413", "frDocumentNumber": "2020-15646"}'::jsonb)
    RETURNING id INTO m_executive_order_13936;
  END IF;

  IF m_executive_order_13936 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13936 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13936, 'china_policy', true, 'yea_supports',
         'The order determines that Hong Kong ''is no longer sufficiently autonomous to justify differential treatment in relation to the People''s Republic of China.'' Section 3 directs steps such as revoking export license exceptions for Hong Kong and ending the preference for Hong Kong passport holders, and section 4 blocks property of persons involved in implementing the national security law.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13936, 'trump', 'issued', true, TIMESTAMPTZ '2020-07-14T00:00:00Z', u,
       'Signed Executive Order 13936 on 2020-07-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13936 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-07-17T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13936 document record, 85 FR 43413',
             'https://www.federalregister.gov/documents/2020/07/17/2020-15646/the-presidents-executive-order-on-hong-kong-normalization',
             'Signed July 14, 2020 and published July 17, 2020 at 85 FR 43413. The register''s disposition record for this document reads: ''See: Notice of July 10, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-07-17T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 26. Executive Order 13938 - Increasing Drug Importation To Lower Prices for American Patients
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/07/29/2020-16624/increasing-drug-importation-to-lower-prices-for-american-patients';
  us := 'https://www.federalregister.gov/documents/2020/07/29/2020-16624/increasing-drug-importation-to-lower-prices-for-american-patients';

  SELECT id INTO m_executive_order_13938
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13938'
   LIMIT 1;

  IF m_executive_order_13938 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13938',
       'Increasing Drug Importation To Lower Prices for American Patients',
       'Increasing Drug Importation To Lower Prices for American Patients',
       'Signed 2020-07-24 and published at 85 FR 45757 on 2020-07-29. Directed the Secretary of Health and Human Services to expand safe access to lower-cost imported prescription drugs, including personal importation waivers, re-importation of insulin for emergency medical care, and completing rulemaking to allow importation from Canada.',
       NULL, TIMESTAMPTZ '2020-07-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13938", "frCitation": "85 FR 45757", "frDocumentNumber": "2020-16624"}'::jsonb)
    RETURNING id INTO m_executive_order_13938;
  END IF;

  IF m_executive_order_13938 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13938 AND issue_key = 'health_drug_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13938, 'health_drug_prices', true, 'yea_supports',
         'Section 2 directs the Secretary to ''take action to expand safe access to lower-cost imported prescription drugs'' by facilitating importation waivers, authorizing re-importation of insulin for emergency medical care, and completing the rulemaking to allow importation of certain prescription drugs from Canada.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13938 AND issue_key = 'insulin_costs') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13938, 'insulin_costs', false, 'yea_supports',
         'Section 2(b) directs the Secretary to authorize ''the re-importation of insulin products upon a finding by the Secretary that it is required for emergency medical care.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13938, 'trump', 'issued', true, TIMESTAMPTZ '2020-07-24T00:00:00Z', u,
       'Signed Executive Order 13938 on 2020-07-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13938 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-07-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13938 document record, 85 FR 45757',
             'https://www.federalregister.gov/documents/2020/07/29/2020-16624/increasing-drug-importation-to-lower-prices-for-american-patients',
             'Signed July 24, 2020 and published July 29, 2020 at 85 FR 45757. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-07-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 27. Executive Order 13939 - Lowering Prices for Patients by Eliminating Kickbacks to Middlemen
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/07/29/2020-16625/lowering-prices-for-patients-by-eliminating-kickbacks-to-middlemen';
  us := 'https://www.federalregister.gov/documents/2020/07/29/2020-16625/lowering-prices-for-patients-by-eliminating-kickbacks-to-middlemen';

  SELECT id INTO m_executive_order_13939
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13939'
   LIMIT 1;

  IF m_executive_order_13939 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13939',
       'Lowering Prices for Patients by Eliminating Kickbacks to Middlemen',
       'Lowering Prices for Patients by Eliminating Kickbacks to Middlemen',
       'Signed 2020-07-24 and published at 85 FR 45759 on 2020-07-29. Directed the Secretary of Health and Human Services to complete rulemaking to exclude certain prescription drug rebates paid to pharmacy benefit managers and plan sponsors in Medicare Part D from anti-kickback safe harbors and to allow discounts to be passed to patients at the point of sale.',
       NULL, TIMESTAMPTZ '2020-07-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13939", "frCitation": "85 FR 45759", "frDocumentNumber": "2020-16625"}'::jsonb)
    RETURNING id INTO m_executive_order_13939;
  END IF;

  IF m_executive_order_13939 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13939 AND issue_key = 'health_drug_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13939, 'health_drug_prices', true, 'yea_supports',
         'Section 2 states the policy ''that discounts offered on prescription drugs should be passed on to patients.'' Section 3 directs the Secretary to complete rulemaking to exclude certain rebates from anti-kickback safe harbor protection and to permit discounts to be applied at the patient''s point of sale.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13939 AND issue_key = 'medicare') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13939, 'medicare', false, 'yea_supports',
         'Section 1 says narrowing the safe harbor ''will allow tens of billions in dollars of rebates on prescription drugs in the Medicare Part D program to go directly to patients,'' and section 4 requires confirmation that the action is not projected to raise Medicare beneficiary premiums.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13939, 'trump', 'issued', true, TIMESTAMPTZ '2020-07-24T00:00:00Z', u,
       'Signed Executive Order 13939 on 2020-07-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13939 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-07-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13939 document record, 85 FR 45759',
             'https://www.federalregister.gov/documents/2020/07/29/2020-16625/lowering-prices-for-patients-by-eliminating-kickbacks-to-middlemen',
             'Signed July 24, 2020 and published July 29, 2020 at 85 FR 45759. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-07-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 28. Executive Order 13940 - Aligning Federal Contracting and Hiring Practices With the Interests of American Workers
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/08/06/2020-17363/aligning-federal-contracting-and-hiring-practices-with-the-interests-of-american-workers';
  us := 'https://www.federalregister.gov/documents/2020/08/06/2020-17363/aligning-federal-contracting-and-hiring-practices-with-the-interests-of-american-workers';

  SELECT id INTO m_executive_order_13940
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13940'
   LIMIT 1;

  IF m_executive_order_13940 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13940',
       'Aligning Federal Contracting and Hiring Practices With the Interests of American Workers',
       'Aligning Federal Contracting and Hiring Practices With the Interests of American Workers',
       'Signed 2020-08-03 and published at 85 FR 47879 on 2020-08-06. Directed agencies to review federal contractors'' use of temporary foreign labor and offshoring and their compliance with citizenship requirements for federal employment, and directed Labor and Homeland Security to protect U.S. workers from adverse effects of H-1B employment.',
       NULL, TIMESTAMPTZ '2020-08-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13940", "frCitation": "85 FR 47879", "frDocumentNumber": "2020-17363"}'::jsonb)
    RETURNING id INTO m_executive_order_13940;
  END IF;

  IF m_executive_order_13940 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13940 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13940, 'econ_workers', true, 'yea_supports',
         'Section 1 states the policy ''to create opportunities for United States workers to compete for jobs, including jobs created through Federal contracts.'' Section 3 directs the Labor and Homeland Security secretaries to protect U.S. workers ''from any adverse effects on wages and working conditions caused by the employment of H-1B visa holders.''', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13940 AND issue_key = 'h1b_visas') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13940, 'h1b_visas', false, 'yea_opposes',
         'Section 3 directs measures ''to ensure that all employers of H-1B visa holders, including secondary employers, adhere to the requirements of section 212(n)(1) of the Immigration and Nationality Act.'' Tightening the terms on which H-1B workers are employed cuts against expanding the program.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13940, 'trump', 'issued', true, TIMESTAMPTZ '2020-08-03T00:00:00Z', u,
       'Signed Executive Order 13940 on 2020-08-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13940 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-08-06T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13940 document record, 85 FR 47879',
             'https://www.federalregister.gov/documents/2020/08/06/2020-17363/aligning-federal-contracting-and-hiring-practices-with-the-interests-of-american-workers',
             'Signed August 3, 2020 and published August 6, 2020 at 85 FR 47879. The register''s disposition record for this document reads: ''See: EO 11935, September 2, 1976''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-08-06T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 29. Executive Order 13941 - Improving Rural Health and Telehealth Access
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/08/06/2020-17364/improving-rural-health-and-telehealth-access';
  us := 'https://www.federalregister.gov/documents/2020/08/06/2020-17364/improving-rural-health-and-telehealth-access';

  SELECT id INTO m_executive_order_13941
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13941'
   LIMIT 1;

  IF m_executive_order_13941 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13941',
       'Improving Rural Health and Telehealth Access',
       'Improving Rural Health and Telehealth Access',
       'Signed 2020-08-03 and published at 85 FR 47881 on 2020-08-06. Directed a new payment model for rural healthcare providers, a strategy to improve rural health infrastructure, a report on rural health initiatives, and review of extending telehealth and rural provider flexibilities beyond the COVID-19 public health emergency.',
       NULL, TIMESTAMPTZ '2020-08-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13941", "frCitation": "85 FR 47881", "frDocumentNumber": "2020-17364"}'::jsonb)
    RETURNING id INTO m_executive_order_13941;
  END IF;

  IF m_executive_order_13941 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13941 AND issue_key = 'health_rural') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13941, 'health_rural', true, 'yea_supports',
         'Section 1 states the purpose ''to increase access to, improve the quality of, and improve the financial economics of rural healthcare, including by increasing access to high-quality care through telehealth.'' Section 2 directs a payment model giving rural providers flexibility from existing Medicare rules.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13941 AND issue_key = 'healthcare') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13941, 'healthcare', false, 'yea_supports',
         'Section 5 directs the Secretary to review additional telehealth services offered to Medicare beneficiaries during the public health emergency and propose a regulation to extend them beyond it.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13941, 'trump', 'issued', true, TIMESTAMPTZ '2020-08-03T00:00:00Z', u,
       'Signed Executive Order 13941 on 2020-08-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13941 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-08-06T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13941 document record, 85 FR 47881',
             'https://www.federalregister.gov/documents/2020/08/06/2020-17364/improving-rural-health-and-telehealth-access',
             'Signed August 3, 2020 and published August 6, 2020 at 85 FR 47881. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-08-06T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 30. Executive Order 13943 - Addressing the Threat Posed by WeChat, and Taking Additional Steps To Address the National Emergency With Respect to the Information and Communications Technology and Services Supply Chain
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/08/11/2020-17700/addressing-the-threat-posed-by-wechat-and-taking-additional-steps-to-address-the-national-emergency';
  us := 'https://www.federalregister.gov/documents/2020/08/11/2020-17700/addressing-the-threat-posed-by-wechat-and-taking-additional-steps-to-address-the-national-emergency';

  SELECT id INTO m_executive_order_13943
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13943'
   LIMIT 1;

  IF m_executive_order_13943 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13943',
       'Addressing the Threat Posed by WeChat, and Taking Additional Steps To Address the National Emergency With Respect to the Information and Communications Technology and Services Supply Chain',
       'Addressing the Threat Posed by WeChat, and Taking Additional Steps To Address the National Emergency With Respect to the Information and Communications Technology and Services Supply Chain',
       'Signed 2020-08-06 and published at 85 FR 48641 on 2020-08-11. Prohibited, beginning 45 days after the order, transactions related to WeChat with its Chinese owner Tencent Holdings, citing national security risks from data collection and censorship.',
       NULL, TIMESTAMPTZ '2020-08-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13943", "frCitation": "85 FR 48641", "frDocumentNumber": "2020-17700"}'::jsonb)
    RETURNING id INTO m_executive_order_13943;
  END IF;

  IF m_executive_order_13943 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13943 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13943, 'china_policy', true, 'yea_supports',
         'The order says the spread of mobile apps owned by companies in China ''continues to threaten the national security, foreign policy, and economy of the United States'' and that WeChat''s data collection ''threatens to allow the Chinese Communist Party access to Americans'' personal and proprietary information.'' Section 1(a) prohibits transactions related to WeChat with Tencent.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13943 AND issue_key = 'privacy_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13943, 'privacy_rights', false, 'yea_supports',
         'The order states that WeChat, ''a messaging, social media, and electronic payment application owned by the Chinese company Tencent,'' ''automatically captures vast swaths of information from its users.''', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13943 AND issue_key = 'cybersecurity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13943, 'cybersecurity', false, 'yea_supports',
         'The order says further steps are needed to deal with the national emergency declared in Executive Order 13873 on the information and communications technology and services supply chain, and prohibits WeChat-related transactions with Tencent.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13943, 'trump', 'issued', true, TIMESTAMPTZ '2020-08-06T00:00:00Z', u,
       'Signed Executive Order 13943 on 2020-08-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13943 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-08-11T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13943 document record, 85 FR 48641',
             'https://www.federalregister.gov/documents/2020/08/11/2020-17700/addressing-the-threat-posed-by-wechat-and-taking-additional-steps-to-address-the-national-emergency',
             'Signed August 6, 2020 and published August 11, 2020 at 85 FR 48641. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-08-11T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-06-09T00:00:00Z',
             'Executive Order 14034 of June 9, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13943 document record, disposition notes',
             'https://www.federalregister.gov/documents/2020/08/11/2020-17700/addressing-the-threat-posed-by-wechat-and-taking-additional-steps-to-address-the-national-emergency',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 14034, June 9, 2021''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-06-09T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 31. Executive Order 13944 - Combating Public Health Emergencies and Strengthening National Security by Ensuring Essential Medicines, Medical Countermeasures, and Critical Inputs Are Made in the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/08/14/2020-18012/combating-public-health-emergencies-and-strengthening-national-security-by-ensuring-essential';
  us := 'https://www.federalregister.gov/documents/2020/08/14/2020-18012/combating-public-health-emergencies-and-strengthening-national-security-by-ensuring-essential';

  SELECT id INTO m_executive_order_13944
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13944'
   LIMIT 1;

  IF m_executive_order_13944 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13944',
       'Combating Public Health Emergencies and Strengthening National Security by Ensuring Essential Medicines, Medical Countermeasures, and Critical Inputs Are Made in the United States',
       'Combating Public Health Emergencies and Strengthening National Security by Ensuring Essential Medicines, Medical Countermeasures, and Critical Inputs Are Made in the United States',
       'Signed 2020-08-06 and published at 85 FR 49929 on 2020-08-14. Directed federal agencies to increase domestic procurement of essential medicines, medical countermeasures and critical inputs, identify supply chain vulnerabilities, and use Defense Production Act priorities to support domestic production.',
       NULL, TIMESTAMPTZ '2020-08-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13944", "frCitation": "85 FR 49929", "frDocumentNumber": "2020-18012"}'::jsonb)
    RETURNING id INTO m_executive_order_13944;
  END IF;

  IF m_executive_order_13944 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13944 AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13944, 'pandemic_preparedness', true, 'yea_supports',
         'Section 1 states the policy to reduce dependence on foreign manufacturers ''to ensure sufficient and reliable long-term domestic production of these products, to minimize potential shortages'' for responding to public health emergencies such as COVID-19. Section 2(a) directs agencies to limit competition to products produced in the United States.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13944 AND issue_key = 'america_first') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13944, 'america_first', false, 'yea_supports',
         'Section 2(d) directs the Trade Representative to exclude essential medicines, medical countermeasures and critical inputs from U.S. procurement coverage under free trade agreements and the WTO Agreement on Government Procurement.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13944, 'trump', 'issued', true, TIMESTAMPTZ '2020-08-06T00:00:00Z', u,
       'Signed Executive Order 13944 on 2020-08-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13944 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-08-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13944 document record, 85 FR 49929',
             'https://www.federalregister.gov/documents/2020/08/14/2020-18012/combating-public-health-emergencies-and-strengthening-national-security-by-ensuring-essential',
             'Signed August 6, 2020 and published August 14, 2020 at 85 FR 49929. The register''s disposition record for this document reads: ''See: EO 13603, March 16, 2012; EO 14293, May 5, 2025; EO 14336, August 13, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-08-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 32. Executive Order 13945 - Fighting the Spread of COVID-19 by Providing Assistance to Renters and Homeowners
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/08/14/2020-18015/fighting-the-spread-of-covid-19-by-providing-assistance-to-renters-and-homeowners';
  us := 'https://www.federalregister.gov/documents/2020/08/14/2020-18015/fighting-the-spread-of-covid-19-by-providing-assistance-to-renters-and-homeowners';

  SELECT id INTO m_executive_order_13945
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13945'
   LIMIT 1;

  IF m_executive_order_13945 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13945',
       'Fighting the Spread of COVID-19 by Providing Assistance to Renters and Homeowners',
       'Fighting the Spread of COVID-19 by Providing Assistance to Renters and Homeowners',
       'Signed 2020-08-08 and published at 85 FR 49935 on 2020-08-14. Directed the CDC to consider measures temporarily halting residential evictions, and Treasury, HUD and FHFA to identify funds and authorities to help renters and homeowners avoid eviction or foreclosure during COVID-19.',
       NULL, TIMESTAMPTZ '2020-08-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13945", "frCitation": "85 FR 49935", "frDocumentNumber": "2020-18015"}'::jsonb)
    RETURNING id INTO m_executive_order_13945;
  END IF;

  IF m_executive_order_13945 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13945 AND issue_key = 'housing_support') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13945, 'housing_support', true, 'yea_supports',
         'Section 2 states the policy ''to minimize, to the greatest extent possible, residential evictions and foreclosures during the ongoing COVID-19 national emergency.'' Section 3(b) directs Treasury and HUD to identify available federal funds to provide temporary financial assistance to renters and homeowners struggling to meet monthly rental or mortgage obligations.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13945, 'trump', 'issued', true, TIMESTAMPTZ '2020-08-08T00:00:00Z', u,
       'Signed Executive Order 13945 on 2020-08-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13945 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-08-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13945 document record, 85 FR 49935',
             'https://www.federalregister.gov/documents/2020/08/14/2020-18015/fighting-the-spread-of-covid-19-by-providing-assistance-to-renters-and-homeowners',
             'Signed August 8, 2020 and published August 14, 2020 at 85 FR 49935. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-08-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 33. Executive Order 13946 - Targeting Opportunity Zones and Other Distressed Communities for Federal Site Locations
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/08/27/2020-19032/targeting-opportunity-zones-and-other-distressed-communities-for-federal-site-locations';
  us := 'https://www.federalregister.gov/documents/2020/08/27/2020-19032/targeting-opportunity-zones-and-other-distressed-communities-for-federal-site-locations';

  SELECT id INTO m_executive_order_13946
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13946'
   LIMIT 1;

  IF m_executive_order_13946 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13946',
       'Targeting Opportunity Zones and Other Distressed Communities for Federal Site Locations',
       'Targeting Opportunity Zones and Other Distressed Communities for Federal Site Locations',
       'Signed 2020-08-24 and published at 85 FR 52879 on 2020-08-27. Amended Executive Orders 12072 and 13006 to give preference to qualified opportunity zones, other distressed areas and centralized business districts when selecting locations for federal space and facilities.',
       NULL, TIMESTAMPTZ '2020-08-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13946", "frCitation": "85 FR 52879", "frDocumentNumber": "2020-19032"}'::jsonb)
    RETURNING id INTO m_executive_order_13946;
  END IF;

  IF m_executive_order_13946 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13946 AND issue_key = 'econ_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13946, 'econ_growth', true, 'yea_supports',
         'Section 1(b) amends Executive Order 12072 so that, where cost and security considerations take precedence, ''preference is to be given to qualified opportunity zones ... other distressed areas, and centralized community business areas'' in meeting federal space needs.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13946, 'trump', 'issued', true, TIMESTAMPTZ '2020-08-24T00:00:00Z', u,
       'Signed Executive Order 13946 on 2020-08-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13946 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-08-27T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13946 document record, 85 FR 52879',
             'https://www.federalregister.gov/documents/2020/08/27/2020-19032/targeting-opportunity-zones-and-other-distressed-communities-for-federal-site-locations',
             'Signed August 24, 2020 and published August 27, 2020 at 85 FR 52879. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-08-27T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2023-02-16T00:00:00Z',
             'Executive Order 14091 of February 16, 2023, signed by the succeeding President',
             'Federal Register — Executive Order 13946 document record, disposition notes',
             'https://www.federalregister.gov/documents/2020/08/27/2020-19032/targeting-opportunity-zones-and-other-distressed-communities-for-federal-site-locations',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 14091, February 16, 2023''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2023-02-16T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 34. Executive Order 13947 - Lowering Drug Prices by Putting America First
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/09/18/2020-20887/lowering-drug-prices-by-putting-america-first';
  us := 'https://www.federalregister.gov/documents/2020/09/18/2020-20887/lowering-drug-prices-by-putting-america-first';

  SELECT id INTO m_executive_order_13947
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13947'
   LIMIT 1;

  IF m_executive_order_13947 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13947',
       'Lowering Drug Prices by Putting America First',
       'Lowering Drug Prices by Putting America First',
       'Signed 2020-07-24 and published at 85 FR 59171 on 2020-09-18. Set a policy that Medicare should not pay more for costly Part B drugs than the lowest price paid in comparable developed countries, and directed the Secretary of Health and Human Services to test a payment model applying that price.',
       NULL, TIMESTAMPTZ '2020-07-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13947", "frCitation": "85 FR 59171", "frDocumentNumber": "2020-20887"}'::jsonb)
    RETURNING id INTO m_executive_order_13947;
  END IF;

  IF m_executive_order_13947 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13947 AND issue_key = 'health_drug_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13947, 'health_drug_prices', true, 'yea_supports',
         'Section 2(a) states the policy that the Medicare program should not pay more for costly Part B prescription drugs or biological products than the lowest price paid in comparable developed countries, which the order calls the favored nation price. Section 3 directs the Secretary to implement a payment model testing that price.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13947 AND issue_key = 'medicare') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13947, 'medicare', false, 'yea_supports',
         'Section 1 says that when the Federal Government purchases a Medicare Part B drug, ''the cost of which is shared by American seniors who take the drug and American taxpayers,'' it should insist on the lowest price offered to other developed nations.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13947, 'trump', 'issued', true, TIMESTAMPTZ '2020-07-24T00:00:00Z', u,
       'Signed Executive Order 13947 on 2020-07-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13947 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-09-18T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13947 document record, 85 FR 59171',
             'https://www.federalregister.gov/documents/2020/09/18/2020-20887/lowering-drug-prices-by-putting-america-first',
             'Signed July 24, 2020 and published September 18, 2020 at 85 FR 59171. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-09-18T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2020-09-23T00:00:00Z',
             'Executive Order 13948 of September 23, 2020, signed by the same President',
             'Federal Register — Executive Order 13948, 85 FR 59649',
             'https://www.federalregister.gov/documents/2020/09/23/2020-21129/lowering-drug-prices-by-putting-america-first',
             'Section 5 of Executive Order 13948 reads: ''The Executive Order of July 24, 2020 (Lowering Drug Prices by Putting America First), is revoked.'' The disposition note on the register''s record for Executive Order 13948 reads: ''Revokes: EO 13947, July 24, 2020'', so this order was revoked by: EO 13948, September 13, 2020. Executive Order 13948 was published on September 23, 2020, and this row is dated to that publication. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2020-09-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 35. Executive Order 13948 - Lowering Drug Prices by Putting America First
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/09/23/2020-21129/lowering-drug-prices-by-putting-america-first';
  us := 'https://www.federalregister.gov/documents/2020/09/23/2020-21129/lowering-drug-prices-by-putting-america-first';

  SELECT id INTO m_executive_order_13948
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13948'
   LIMIT 1;

  IF m_executive_order_13948 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13948',
       'Lowering Drug Prices by Putting America First',
       'Lowering Drug Prices by Putting America First',
       'Signed 2020-09-13 and published at 85 FR 59649 on 2020-09-23. Set a policy that Medicare should not pay more for costly Part B or Part D drugs than the lowest price paid in comparable developed countries, directed payment models for both, and revoked Executive Order 13947.',
       NULL, TIMESTAMPTZ '2020-09-13T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13948", "frCitation": "85 FR 59649", "frDocumentNumber": "2020-21129"}'::jsonb)
    RETURNING id INTO m_executive_order_13948;
  END IF;

  IF m_executive_order_13948 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13948 AND issue_key = 'health_drug_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13948, 'health_drug_prices', true, 'yea_supports',
         'Section 2(a) states the policy that the Medicare program should not pay more for costly Part B or Part D prescription drugs or biological products than the lowest price paid in comparable developed countries, which the order calls the favored nation price. Sections 3 and 4 direct payment models for Part B and Part D.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13948 AND issue_key = 'medicare') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13948, 'medicare', false, 'yea_supports',
         'Section 4 directs a Part D model for drugs ''where insufficient competition exists and seniors are faced with prices above those in OECD member countries.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13948, 'trump', 'issued', true, TIMESTAMPTZ '2020-09-13T00:00:00Z', u,
       'Signed Executive Order 13948 on 2020-09-13. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13948 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-09-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13948 document record, 85 FR 59649',
             'https://www.federalregister.gov/documents/2020/09/23/2020-21129/lowering-drug-prices-by-putting-america-first',
             'Signed September 13, 2020 and published September 23, 2020 at 85 FR 59649. The register''s disposition record for this document reads: ''Revokes: EO 13947, July 24, 2020''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-09-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 36. Executive Order 13949 - Blocking Property of Certain Persons With Respect to the Conventional Arms Activities of Iran
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/09/23/2020-21160/blocking-property-of-certain-persons-with-respect-to-the-conventional-arms-activities-of-iran';
  us := 'https://www.federalregister.gov/documents/2020/09/23/2020-21160/blocking-property-of-certain-persons-with-respect-to-the-conventional-arms-activities-of-iran';

  SELECT id INTO m_executive_order_13949
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13949'
   LIMIT 1;

  IF m_executive_order_13949 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13949',
       'Blocking Property of Certain Persons With Respect to the Conventional Arms Activities of Iran',
       'Blocking Property of Certain Persons With Respect to the Conventional Arms Activities of Iran',
       'Signed 2020-09-21 and published at 85 FR 60043 on 2020-09-23. Blocked property and suspended entry of persons contributing to the supply, sale or transfer of conventional arms to or from Iran or to the proliferation of arms by the Government of Iran.',
       NULL, TIMESTAMPTZ '2020-09-21T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13949", "frCitation": "85 FR 60043", "frDocumentNumber": "2020-21160"}'::jsonb)
    RETURNING id INTO m_executive_order_13949;
  END IF;

  IF m_executive_order_13949 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13949 AND issue_key = 'iran_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13949, 'iran_policy', true, 'yea_supports',
         'The order finds that transfers of arms to and from Iran ''represent a continuing threat to regional and international security'' and that Iran derives revenue from the arms trade. Section 1(a) blocks property of persons who materially contribute to the supply, sale or transfer of arms to or from Iran.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13949, 'trump', 'issued', true, TIMESTAMPTZ '2020-09-21T00:00:00Z', u,
       'Signed Executive Order 13949 on 2020-09-21. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13949 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-09-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13949 document record, 85 FR 60043',
             'https://www.federalregister.gov/documents/2020/09/23/2020-21160/blocking-property-of-certain-persons-with-respect-to-the-conventional-arms-activities-of-iran',
             'Signed September 21, 2020 and published September 23, 2020 at 85 FR 60043. The register''s disposition record for this document reads: ''See: EO 12170, November 14, 1979;  EO 12281, January 19, 1981; EO 12957, March 15, 1995; Notice of March 2, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-09-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 37. Executive Order 13952 - Protecting Vulnerable Newborn and Infant Children
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/10/02/2020-21960/protecting-vulnerable-newborn-and-infant-children';
  us := 'https://www.federalregister.gov/documents/2020/10/02/2020-21960/protecting-vulnerable-newborn-and-infant-children';

  SELECT id INTO m_executive_order_13952
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13952'
   LIMIT 1;

  IF m_executive_order_13952 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13952',
       'Protecting Vulnerable Newborn and Infant Children',
       'Protecting Vulnerable Newborn and Infant Children',
       'Signed 2020-09-25 and published at 85 FR 62187 on 2020-10-02. Directed the Department of Health and Human Services to ensure awareness of and compliance with federal laws protecting infants born alive, including premature infants and infants with disabilities, to investigate complaints, and to prioritize funding for research and training on their survival.',
       NULL, TIMESTAMPTZ '2020-09-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13952", "frCitation": "85 FR 62187", "frDocumentNumber": "2020-21960"}'::jsonb)
    RETURNING id INTO m_executive_order_13952;
  END IF;

  IF m_executive_order_13952 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13952 AND issue_key = 'pro_life') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13952, 'pro_life', true, 'yea_supports',
         'Section 2 states the policy ''to recognize the human dignity and inherent worth of every newborn or other infant child, regardless of prematurity or disability.'' Section 3 directs HHS to ensure compliance with emergency treatment and disability law for infants born alive and to investigate complaints.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13952, 'trump', 'issued', true, TIMESTAMPTZ '2020-09-25T00:00:00Z', u,
       'Signed Executive Order 13952 on 2020-09-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13952 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-10-02T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13952 document record, 85 FR 62187',
             'https://www.federalregister.gov/documents/2020/10/02/2020-21960/protecting-vulnerable-newborn-and-infant-children',
             'Signed September 25, 2020 and published October 2, 2020 at 85 FR 62187. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-10-02T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 38. Executive Order 13953 - Addressing the Threat to the Domestic Supply Chain From Reliance on Critical Minerals From Foreign Adversaries and Supporting the Domestic Mining and Processing Industries
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/10/05/2020-22064/addressing-the-threat-to-the-domestic-supply-chain-from-reliance-on-critical-minerals-from-foreign';
  us := 'https://www.federalregister.gov/documents/2020/10/05/2020-22064/addressing-the-threat-to-the-domestic-supply-chain-from-reliance-on-critical-minerals-from-foreign';

  SELECT id INTO m_executive_order_13953
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13953'
   LIMIT 1;

  IF m_executive_order_13953 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13953',
       'Addressing the Threat to the Domestic Supply Chain From Reliance on Critical Minerals From Foreign Adversaries and Supporting the Domestic Mining and Processing Industries',
       'Addressing the Threat to the Domestic Supply Chain From Reliance on Critical Minerals From Foreign Adversaries and Supporting the Domestic Mining and Processing Industries',
       'Signed 2020-09-30 and published at 85 FR 62539 on 2020-10-05. Declared a national emergency over reliance on critical minerals from foreign adversaries, directed an investigation and reports on domestic supply, and directed agencies to expand domestic mining and processing and accelerate permits for mineral projects.',
       NULL, TIMESTAMPTZ '2020-09-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13953", "frCitation": "85 FR 62539", "frDocumentNumber": "2020-22064"}'::jsonb)
    RETURNING id INTO m_executive_order_13953;
  END IF;

  IF m_executive_order_13953 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13953 AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13953, 'lands_energy', true, 'yea_supports',
         'The order finds that reliance on critical minerals from foreign adversaries is a threat to national security, and section 2(a) sets policy that agencies prioritize ''the establishment of secure critical minerals supply chains'' and expanding commercially viable domestic mining and processing.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13953 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13953, 'china_policy', false, 'yea_supports',
         'The order says dependence on China ''for multiple critical minerals is particularly concerning'' and notes the United States imports 80 percent of its rare earth elements directly from China. Section 1(a) says recommended action may include tariffs or quotas against China and other non-market foreign adversaries.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13953 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13953, 'permitting_reform', false, 'yea_supports',
         'Section 5 directs Interior, Agriculture, Commerce, EPA, the Army Corps and other agencies to ''use all available authorities to accelerate the issuance of permits and the completion of projects in connection with expanding and protecting the domestic supply chain for minerals.''', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13953 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13953, 'strong_defense', false, 'yea_supports',
         'The order says critical minerals are needed ''to maintain our economic and military strength'' and that expanding domestic capacity guards against attempts by adversaries ''to harm our economy and military readiness.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13953, 'trump', 'issued', true, TIMESTAMPTZ '2020-09-30T00:00:00Z', u,
       'Signed Executive Order 13953 on 2020-09-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13953 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-10-05T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13953 document record, 85 FR 62539',
             'https://www.federalregister.gov/documents/2020/10/05/2020-22064/addressing-the-threat-to-the-domestic-supply-chain-from-reliance-on-critical-minerals-from-foreign',
             'Signed September 30, 2020 and published October 5, 2020 at 85 FR 62539. The register''s disposition record for this document reads: ''Amends: EO 13817, December 20, 2017; See: EO 13603, March 16, 2012''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-10-05T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 39. Executive Order 13954 - Saving Lives Through Increased Support for Mental- and Behavioral-Health Needs
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/10/08/2020-22510/saving-lives-through-increased-support-for-mental--and-behavioral-health-needs';
  us := 'https://www.federalregister.gov/documents/2020/10/08/2020-22510/saving-lives-through-increased-support-for-mental--and-behavioral-health-needs';

  SELECT id INTO m_executive_order_13954
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13954'
   LIMIT 1;

  IF m_executive_order_13954 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13954',
       'Saving Lives Through Increased Support for Mental- and Behavioral-Health Needs',
       'Saving Lives Through Increased Support for Mental- and Behavioral-Health Needs',
       'Signed 2020-10-03 and published at 85 FR 63977 on 2020-10-08. Established the Coronavirus Mental Health Working Group to coordinate a response to mental and behavioral health needs, including suicide prevention, and directed agencies to encourage grant support for mental health and recovery services.',
       NULL, TIMESTAMPTZ '2020-10-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13954", "frCitation": "85 FR 63977", "frDocumentNumber": "2020-22510"}'::jsonb)
    RETURNING id INTO m_executive_order_13954;
  END IF;

  IF m_executive_order_13954 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13954 AND issue_key = 'health_mental') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13954, 'health_mental', true, 'yea_supports',
         'Section 2 states the policy to prevent suicides, drug-related deaths and bad behavioral-health outcomes. Section 3 establishes the Coronavirus Mental Health Working Group, and section 5 directs agencies to encourage grantees to adopt policies shown to improve mental health and reduce suicide risk.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13954 AND issue_key = 'opioid_crisis') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13954, 'opioid_crisis', false, 'yea_supports',
         'Section 1 says the administration is committed to ''ending the opioid crisis,'' section 2 names preventing drug-related deaths, and section 5(a)(i) encourages support groups for people in recovery from substance use disorders.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13954, 'trump', 'issued', true, TIMESTAMPTZ '2020-10-03T00:00:00Z', u,
       'Signed Executive Order 13954 on 2020-10-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13954 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-10-08T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13954 document record, 85 FR 63977',
             'https://www.federalregister.gov/documents/2020/10/08/2020-22510/saving-lives-through-increased-support-for-mental--and-behavioral-health-needs',
             'Signed October 3, 2020 and published October 8, 2020 at 85 FR 63977. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-10-08T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 40. Executive Order 13955 - Establishing the One Trillion Trees Interagency Council
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/10/16/2020-23115/establishing-the-one-trillion-trees-interagency-council';
  us := 'https://www.federalregister.gov/documents/2020/10/16/2020-23115/establishing-the-one-trillion-trees-interagency-council';

  SELECT id INTO m_executive_order_13955
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13955'
   LIMIT 1;

  IF m_executive_order_13955 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13955',
       'Establishing the One Trillion Trees Interagency Council',
       'Establishing the One Trillion Trees Interagency Council',
       'Signed 2020-10-13 and published at 85 FR 65643 on 2020-10-16. Established the United States One Trillion Trees Interagency Council to coordinate federal efforts on tree growing, restoration and conservation in support of the global One Trillion Trees initiative, terminating December 31, 2030.',
       NULL, TIMESTAMPTZ '2020-10-13T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13955", "frCitation": "85 FR 65643", "frDocumentNumber": "2020-23115"}'::jsonb)
    RETURNING id INTO m_executive_order_13955;
  END IF;

  IF m_executive_order_13955 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13955 AND issue_key = 'lands_preserve') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13955, 'lands_preserve', true, 'yea_supports',
         'Section 4 states the council''s mission ''to promote an increase in Federal Government activities and other national efforts that further the Initiative by growing, restoring, and conserving trees,'' including identifying opportunities to promote active management of federal lands to facilitate tree growth, restoration and conservation.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13955, 'trump', 'issued', true, TIMESTAMPTZ '2020-10-13T00:00:00Z', u,
       'Signed Executive Order 13955 on 2020-10-13. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13955 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-10-16T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13955 document record, 85 FR 65643',
             'https://www.federalregister.gov/documents/2020/10/16/2020-23115/establishing-the-one-trillion-trees-interagency-council',
             'Signed October 13, 2020 and published October 16, 2020 at 85 FR 65643. The register''s disposition record for this document reads: ''See: EO 13855, December 21, 2018''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-10-16T00:00:00Z');
    END IF;
  END IF;
END $$
