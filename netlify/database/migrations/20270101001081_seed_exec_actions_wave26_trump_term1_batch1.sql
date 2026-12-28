-- -----------------------------------------------------------------------------
-- Executive Enactment Record - wave 26: Trump Term 1 executive actions, batch 1.
--    Forty first-term executive orders of President Donald J. Trump not
--    previously on file, from Executive Order 13769 through Executive Order 13819,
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
-- notes are the Federal Register document records. Where a register disposition
-- note does not record a revocation that the text of a later presidential
-- document makes (Executive Orders 13769 and 13780), the standing is read from
-- that later document.
--
-- Issue mappings carry no weight. An order either maps to a canonical issue with
-- a direction or is left unmapped. The weight column is not written here, so it
-- takes its column default. Nine routine administrative or out-of-taxonomy orders
-- are filed with no issue row: Executive Orders 13775, 13787, 13794, 13803,
-- 13804, 13811, 13816, 13818 and 13819.
--
-- Issue rows are guarded by NOT EXISTS on (measure_id, issue_key), as in waves
-- 15 and later, because the unique index was widened to include support_meaning.
--
-- APPEND-ONLY
-- No UPDATE, no DELETE, no ALTER.
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  m_executive_order_13769                  integer;
  m_executive_order_13770                  integer;
  m_executive_order_13772                  integer;
  m_executive_order_13773                  integer;
  m_executive_order_13774                  integer;
  m_executive_order_13775                  integer;
  m_executive_order_13776                  integer;
  m_executive_order_13777                  integer;
  m_executive_order_13778                  integer;
  m_executive_order_13779                  integer;
  m_executive_order_13780                  integer;
  m_executive_order_13781                  integer;
  m_executive_order_13782                  integer;
  m_executive_order_13785                  integer;
  m_executive_order_13786                  integer;
  m_executive_order_13787                  integer;
  m_executive_order_13788                  integer;
  m_executive_order_13790                  integer;
  m_executive_order_13791                  integer;
  m_executive_order_13792                  integer;
  m_executive_order_13794                  integer;
  m_executive_order_13796                  integer;
  m_executive_order_13797                  integer;
  m_executive_order_13800                  integer;
  m_executive_order_13801                  integer;
  m_executive_order_13802                  integer;
  m_executive_order_13803                  integer;
  m_executive_order_13804                  integer;
  m_executive_order_13805                  integer;
  m_executive_order_13806                  integer;
  m_executive_order_13808                  integer;
  m_executive_order_13809                  integer;
  m_executive_order_13811                  integer;
  m_executive_order_13812                  integer;
  m_executive_order_13814                  integer;
  m_executive_order_13815                  integer;
  m_executive_order_13816                  integer;
  m_executive_order_13817                  integer;
  m_executive_order_13818                  integer;
  m_executive_order_13819                  integer;
  pos            integer;
  u              text;
  us             text;
BEGIN

  -- -----------------------------------------------------------------------------
  -- 1. Executive Order 13769 - Protecting the Nation From Foreign Terrorist Entry Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/02/01/2017-02281/protecting-the-nation-from-foreign-terrorist-entry-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2017/02/01/2017-02281/protecting-the-nation-from-foreign-terrorist-entry-into-the-united-states';

  SELECT id INTO m_executive_order_13769
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13769'
   LIMIT 1;

  IF m_executive_order_13769 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13769',
       'Protecting the Nation From Foreign Terrorist Entry Into the United States',
       'Protecting the Nation From Foreign Terrorist Entry Into the United States',
       'Signed 2017-01-27 and published at 82 FR 8977 on 2017-02-01. Suspended entry of people from several countries for 90 days, paused the refugee program for 120 days, stopped Syrian refugee admissions, and capped refugee admissions for fiscal year 2017 at 50,000.',
       NULL, TIMESTAMPTZ '2017-01-27T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13769", "frCitation": "82 FR 8977", "frDocumentNumber": "2017-02281"}'::jsonb)
    RETURNING id INTO m_executive_order_13769;
  END IF;

  IF m_executive_order_13769 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13769 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13769, 'border_security', true, 'yea_supports',
         'Section 3(c) suspends immigrant and nonimmigrant entry of aliens from countries referred to in section 217(a)(12) of the INA for 90 days. Section 7(a) directs the Secretary of Homeland Security to expedite the completion and implementation of a biometric entry-exit tracking system for all travelers. Section 8 suspends the Visa Interview Waiver Program.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13769 AND issue_key = 'immig_legal') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13769, 'immig_legal', false, 'yea_opposes',
         'Section 5(a) directs the Secretary of State to suspend the U.S. Refugee Admissions Program for 120 days. Section 5(c) suspends entry of Syrian nationals as refugees, and section 5(d) suspends refugee entry above 50,000 in fiscal year 2017.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13769, 'trump', 'issued', true, TIMESTAMPTZ '2017-01-27T00:00:00Z', u,
       'Signed Executive Order 13769 on 2017-01-27. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13769 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-02-01T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13769 document record, 82 FR 8977',
             'https://www.federalregister.gov/documents/2017/02/01/2017-02281/protecting-the-nation-from-foreign-terrorist-entry-into-the-united-states',
             'Signed January 27, 2017 and published February 1, 2017 at 82 FR 8977. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-02-01T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2017-03-16T00:00:00Z',
             'Executive Order 13780 of March 6, 2017, signed by the same President',
             'Federal Register — Executive Order 13780, 82 FR 13209, section 13',
             'https://www.federalregister.gov/documents/2017/03/09/2017-04837/protecting-the-nation-from-foreign-terrorist-entry-into-the-united-states',
             'Section 13 of Executive Order 13780 reads: ''Executive Order 13769 of January 27, 2017, is revoked as of the effective date of this order.'' Section 14 sets that effective date at 12:01 a.m. eastern daylight time on March 16, 2017. The register''s disposition note on this document reads only ''See: EO 13780, March 6, 2017'' and carries no "Revoked by:" line, so the revocation is read from the text of Executive Order 13780. The order no longer stands. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2017-03-16T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 2. Executive Order 13770 - Ethics Commitments by Executive Branch Appointees
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/02/03/2017-02450/ethics-commitments-by-executive-branch-appointees';
  us := 'https://www.federalregister.gov/documents/2017/02/03/2017-02450/ethics-commitments-by-executive-branch-appointees';

  SELECT id INTO m_executive_order_13770
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13770'
   LIMIT 1;

  IF m_executive_order_13770 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13770',
       'Ethics Commitments by Executive Branch Appointees',
       'Ethics Commitments by Executive Branch Appointees',
       'Signed 2017-01-28 and published at 82 FR 9333 on 2017-02-03. Required executive branch appointees to sign an ethics pledge, including a five-year ban on lobbying their former agency and a ban on gifts from lobbyists.',
       NULL, TIMESTAMPTZ '2017-01-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13770", "frCitation": "82 FR 9333", "frDocumentNumber": "2017-02450"}'::jsonb)
    RETURNING id INTO m_executive_order_13770;
  END IF;

  IF m_executive_order_13770 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13770 AND issue_key = 'lobbying_revolving_door') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13770, 'lobbying_revolving_door', true, 'yea_supports',
         'Section 1 pledge paragraph 1 commits each appointee: ''I will not, within 5 years after the termination of my employment as an appointee in any executive agency in which I am appointed to serve, engage in lobbying activities with respect to that agency.'' Paragraph 5 bars gifts from registered lobbyists or lobbying organizations.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13770, 'trump', 'issued', true, TIMESTAMPTZ '2017-01-28T00:00:00Z', u,
       'Signed Executive Order 13770 on 2017-01-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13770 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-02-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13770 document record, 82 FR 9333',
             'https://www.federalregister.gov/documents/2017/02/03/2017-02450/ethics-commitments-by-executive-branch-appointees',
             'Signed January 28, 2017 and published February 3, 2017 at 82 FR 9333. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-02-03T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-01-20T00:00:00Z',
             'Executive Order 13983 of January 19, 2021, signed by the same President',
             'Federal Register — Executive Order 13983, Revocation of Executive Order 13770, 86 FR 6835',
             'https://www.federalregister.gov/documents/2021/01/25/2021-01713/revocation-of-executive-order-13770',
             'Section 1 of Executive Order 13983 reads: ''Executive Order 13770 of January 28, 2017, "Ethics Commitments by Executive Branch Appointees," is hereby revoked, effective at noon January 20, 2021.'' The register''s disposition note on this document reads only ''Supersedes: EO 13490, January 21, 2009'' and carries no "Revoked by:" line, so the revocation is read from Executive Order 13983, whose own disposition note reads ''Revokes: EO 13770, January 28, 2017''. The order no longer stands. Executive Order 14148 of January 20, 2025 revoked the later ethics order, Executive Order 13989, and did not reinstate this one. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 3. Executive Order 13772 - Core Principles for Regulating the United States Financial System
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/02/08/2017-02762/core-principles-for-regulating-the-united-states-financial-system';
  us := 'https://www.federalregister.gov/documents/2017/02/08/2017-02762/core-principles-for-regulating-the-united-states-financial-system';

  SELECT id INTO m_executive_order_13772
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13772'
   LIMIT 1;

  IF m_executive_order_13772 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13772',
       'Core Principles for Regulating the United States Financial System',
       'Core Principles for Regulating the United States Financial System',
       'Signed 2017-02-03 and published at 82 FR 9965 on 2017-02-08. Set core principles for regulating the financial system, including preventing taxpayer-funded bailouts and making financial rules efficient and tailored, and ordered the Treasury Secretary to report on how current rules match them.',
       NULL, TIMESTAMPTZ '2017-02-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13772", "frCitation": "82 FR 9965", "frDocumentNumber": "2017-02762"}'::jsonb)
    RETURNING id INTO m_executive_order_13772;
  END IF;

  IF m_executive_order_13772 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13772 AND issue_key = 'financial_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13772, 'financial_regulation', true, 'yea_supports',
         'Section 1(f) lists as a Core Principle to ''make regulation efficient, effective, and appropriately tailored''. Section 2 directs the Secretary of the Treasury to report on the extent to which existing laws, regulations and guidance promote or inhibit the Core Principles.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13772, 'trump', 'issued', true, TIMESTAMPTZ '2017-02-03T00:00:00Z', u,
       'Signed Executive Order 13772 on 2017-02-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13772 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-02-08T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13772 document record, 82 FR 9965',
             'https://www.federalregister.gov/documents/2017/02/08/2017-02762/core-principles-for-regulating-the-united-states-financial-system',
             'Signed February 3, 2017 and published February 8, 2017 at 82 FR 9965. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-02-08T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-02-24T00:00:00Z',
             'Executive Order 14018 of February 24, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13772 document record, disposition notes',
             'https://www.federalregister.gov/documents/2017/02/08/2017-02762/core-principles-for-regulating-the-united-states-financial-system',
             'The disposition note on the register''s own record for this document reads: ''Revoked by: EO 14018, February 24, 2021.'' The order no longer stands. Executive Order 14148 of January 20, 2025 later revoked Executive Order 14018 and did not reinstate this one. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-02-24T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 4. Executive Order 13773 - Enforcing Federal Law With Respect to Transnational Criminal Organizations and Preventing International Trafficking
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/02/14/2017-03113/enforcing-federal-law-with-respect-to-transnational-criminal-organizations-and-preventing';
  us := 'https://www.federalregister.gov/documents/2017/02/14/2017-03113/enforcing-federal-law-with-respect-to-transnational-criminal-organizations-and-preventing';

  SELECT id INTO m_executive_order_13773
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13773'
   LIMIT 1;

  IF m_executive_order_13773 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13773',
       'Enforcing Federal Law With Respect to Transnational Criminal Organizations and Preventing International Trafficking',
       'Enforcing Federal Law With Respect to Transnational Criminal Organizations and Preventing International Trafficking',
       'Signed 2017-02-09 and published at 82 FR 10691 on 2017-02-14. Made it executive branch policy to strengthen enforcement against transnational criminal organizations, including drug cartels and gangs, and directed agencies to coordinate that work.',
       NULL, TIMESTAMPTZ '2017-02-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13773", "frCitation": "82 FR 10691", "frDocumentNumber": "2017-03113"}'::jsonb)
    RETURNING id INTO m_executive_order_13773;
  END IF;

  IF m_executive_order_13773 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13773 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13773, 'tough_on_crime', true, 'yea_supports',
         'Section 2(a) makes it policy to ''strengthen enforcement of Federal law in order to thwart transnational criminal organizations and subsidiary organizations, including criminal gangs, cartels, racketeering organizations''. Section 2(b) directs federal law enforcement agencies to give those efforts a high priority.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13773 AND issue_key = 'immig_fentanyl') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13773, 'immig_fentanyl', false, 'yea_supports',
         'Section 1 names transnational drug cartels among the organizations that threaten public safety. Section 2(a)(i) lists the illegal smuggling and trafficking of humans, drugs or other substances among the activities of those organizations.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13773, 'trump', 'issued', true, TIMESTAMPTZ '2017-02-09T00:00:00Z', u,
       'Signed Executive Order 13773 on 2017-02-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13773 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-02-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13773 document record, 82 FR 10691',
             'https://www.federalregister.gov/documents/2017/02/14/2017-03113/enforcing-federal-law-with-respect-to-transnational-criminal-organizations-and-preventing',
             'Signed February 9, 2017 and published February 14, 2017 at 82 FR 10691. The register''s disposition record for this document carries no revocation or supersession, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-02-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 5. Executive Order 13774 - Preventing Violence Against Federal, State, Tribal, and Local Law Enforcement Officers
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/02/14/2017-03115/preventing-violence-against-federal-state-tribal-and-local-law-enforcement-officers';
  us := 'https://www.federalregister.gov/documents/2017/02/14/2017-03115/preventing-violence-against-federal-state-tribal-and-local-law-enforcement-officers';

  SELECT id INTO m_executive_order_13774
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13774'
   LIMIT 1;

  IF m_executive_order_13774 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13774',
       'Preventing Violence Against Federal, State, Tribal, and Local Law Enforcement Officers',
       'Preventing Violence Against Federal, State, Tribal, and Local Law Enforcement Officers',
       'Signed 2017-02-09 and published at 82 FR 10695 on 2017-02-14. Directed the Justice Department to enforce federal laws that protect police officers, review whether those laws are adequate, and recommend new crimes or tougher penalties for violence against officers.',
       NULL, TIMESTAMPTZ '2017-02-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13774", "frCitation": "82 FR 10695", "frDocumentNumber": "2017-03115"}'::jsonb)
    RETURNING id INTO m_executive_order_13774;
  END IF;

  IF m_executive_order_13774 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13774 AND issue_key = 'back_police') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13774, 'back_police', true, 'yea_supports',
         'Section 1 makes it policy to enforce federal laws to enhance the protection and safety of law enforcement officers. Section 2(d) directs recommendations for legislation ''defining new crimes of violence and establishing new mandatory minimum sentences for existing crimes of violence against'' those officers.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13774, 'trump', 'issued', true, TIMESTAMPTZ '2017-02-09T00:00:00Z', u,
       'Signed Executive Order 13774 on 2017-02-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13774 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-02-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13774 document record, 82 FR 10695',
             'https://www.federalregister.gov/documents/2017/02/14/2017-03115/preventing-violence-against-federal-state-tribal-and-local-law-enforcement-officers',
             'Signed February 9, 2017 and published February 14, 2017 at 82 FR 10695. The register''s disposition record for this document carries no revocation or supersession, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-02-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 6. Executive Order 13775 - Providing an Order of Succession Within the Department of Justice
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/02/14/2017-03116/providing-an-order-of-succession-within-the-department-of-justice';
  us := 'https://www.federalregister.gov/documents/2017/02/14/2017-03116/providing-an-order-of-succession-within-the-department-of-justice';

  SELECT id INTO m_executive_order_13775
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13775'
   LIMIT 1;

  IF m_executive_order_13775 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13775',
       'Providing an Order of Succession Within the Department of Justice',
       'Providing an Order of Succession Within the Department of Justice',
       'Signed 2017-02-09 and published at 82 FR 10697 on 2017-02-14. Set which U.S. Attorneys would serve as acting Attorney General if the top Justice Department leaders could not serve, and revoked an earlier succession order.',
       NULL, TIMESTAMPTZ '2017-02-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13775", "frCitation": "82 FR 10697", "frDocumentNumber": "2017-03116"}'::jsonb)
    RETURNING id INTO m_executive_order_13775;
  END IF;

  IF m_executive_order_13775 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13775, 'trump', 'issued', true, TIMESTAMPTZ '2017-02-09T00:00:00Z', u,
       'Signed Executive Order 13775 on 2017-02-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13775 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-02-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13775 document record, 82 FR 10697',
             'https://www.federalregister.gov/documents/2017/02/14/2017-03116/providing-an-order-of-succession-within-the-department-of-justice',
             'Signed February 9, 2017 and published February 14, 2017 at 82 FR 10697. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-02-14T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2017-03-31T00:00:00Z',
             'Executive Order 13787 of March 31, 2017, signed by the same President',
             'Federal Register — Executive Order 13775 document record, disposition notes',
             'https://www.federalregister.gov/documents/2017/02/14/2017-03116/providing-an-order-of-succession-within-the-department-of-justice',
             'The disposition note on the register''s own record for this document reads: ''Revokes: EO 13762, January 13, 2017 Revoked by: EO 13787, March 31, 2017.'' Section 3 of Executive Order 13787 revokes this order. The order no longer stands. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2017-03-31T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 7. Executive Order 13776 - Task Force on Crime Reduction and Public Safety
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/02/14/2017-03118/task-force-on-crime-reduction-and-public-safety';
  us := 'https://www.federalregister.gov/documents/2017/02/14/2017-03118/task-force-on-crime-reduction-and-public-safety';

  SELECT id INTO m_executive_order_13776
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13776'
   LIMIT 1;

  IF m_executive_order_13776 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13776',
       'Task Force on Crime Reduction and Public Safety',
       'Task Force on Crime Reduction and Public Safety',
       'Signed 2017-02-09 and published at 82 FR 10699 on 2017-02-14. Directed the Attorney General to create a Task Force on Crime Reduction and Public Safety to develop strategies against violent crime, illegal immigration, and drug trafficking.',
       NULL, TIMESTAMPTZ '2017-02-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13776", "frCitation": "82 FR 10699", "frDocumentNumber": "2017-03118"}'::jsonb)
    RETURNING id INTO m_executive_order_13776;
  END IF;

  IF m_executive_order_13776 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13776 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13776, 'tough_on_crime', true, 'yea_supports',
         'Section 1 makes it ''the policy of the executive branch to reduce crime in America.'' Section 2(c) directs the Task Force on Crime Reduction and Public Safety to develop strategies to reduce crime and identify deficiencies in existing laws.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13776, 'trump', 'issued', true, TIMESTAMPTZ '2017-02-09T00:00:00Z', u,
       'Signed Executive Order 13776 on 2017-02-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13776 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-02-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13776 document record, 82 FR 10699',
             'https://www.federalregister.gov/documents/2017/02/14/2017-03118/task-force-on-crime-reduction-and-public-safety',
             'Signed February 9, 2017 and published February 14, 2017 at 82 FR 10699. The register''s disposition record for this document carries no revocation or supersession, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-02-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 8. Executive Order 13777 - Enforcing the Regulatory Reform Agenda
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/03/01/2017-04107/enforcing-the-regulatory-reform-agenda';
  us := 'https://www.federalregister.gov/documents/2017/03/01/2017-04107/enforcing-the-regulatory-reform-agenda';

  SELECT id INTO m_executive_order_13777
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13777'
   LIMIT 1;

  IF m_executive_order_13777 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13777',
       'Enforcing the Regulatory Reform Agenda',
       'Enforcing the Regulatory Reform Agenda',
       'Signed 2017-02-24 and published at 82 FR 12285 on 2017-03-01. Told agencies to name Regulatory Reform Officers and set up task forces to find regulations to repeal, replace, or modify in order to lower regulatory burdens.',
       NULL, TIMESTAMPTZ '2017-02-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13777", "frCitation": "82 FR 12285", "frDocumentNumber": "2017-04107"}'::jsonb)
    RETURNING id INTO m_executive_order_13777;
  END IF;

  IF m_executive_order_13777 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13777 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13777, 'gov_regulation', true, 'yea_supports',
         'Section 1 states the policy ''to alleviate unnecessary regulatory burdens placed on the American people.'' Section 3(d) directs each Regulatory Reform Task Force to evaluate existing regulations and make recommendations regarding their repeal, replacement, or modification.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13777, 'trump', 'issued', true, TIMESTAMPTZ '2017-02-24T00:00:00Z', u,
       'Signed Executive Order 13777 on 2017-02-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13777 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-03-01T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13777 document record, 82 FR 12285',
             'https://www.federalregister.gov/documents/2017/03/01/2017-04107/enforcing-the-regulatory-reform-agenda',
             'Signed February 24, 2017 and published March 1, 2017 at 82 FR 12285. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-03-01T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-01-20T00:00:00Z',
             'Executive Order 13992 of January 20, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13777 document record, disposition notes',
             'https://www.federalregister.gov/documents/2017/03/01/2017-04107/enforcing-the-regulatory-reform-agenda',
             'The disposition note on the register''s own record for this document ends: ''Revoked by: EO 13992, January 20, 2021.'' The order no longer stands. Executive Order 14148 of January 20, 2025 later revoked Executive Order 13992 and did not reinstate this one. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 9. Executive Order 13778 - Restoring the Rule of Law, Federalism, and Economic Growth by Reviewing the "Waters of the United States" Rule
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/03/03/2017-04353/restoring-the-rule-of-law-federalism-and-economic-growth-by-reviewing-the-waters-of-the-united';
  us := 'https://www.federalregister.gov/documents/2017/03/03/2017-04353/restoring-the-rule-of-law-federalism-and-economic-growth-by-reviewing-the-waters-of-the-united';

  SELECT id INTO m_executive_order_13778
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13778'
   LIMIT 1;

  IF m_executive_order_13778 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13778',
       'Restoring the Rule of Law, Federalism, and Economic Growth by Reviewing the "Waters of the United States" Rule',
       'Restoring the Rule of Law, Federalism, and Economic Growth by Reviewing the "Waters of the United States" Rule',
       'Signed 2017-02-28 and published at 82 FR 12497 on 2017-03-03. Directed the EPA and the Army Corps of Engineers to review the 2015 Clean Water Rule defining waters of the United States and to propose rescinding or revising it.',
       NULL, TIMESTAMPTZ '2017-02-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13778", "frCitation": "82 FR 12497", "frDocumentNumber": "2017-04353"}'::jsonb)
    RETURNING id INTO m_executive_order_13778;
  END IF;

  IF m_executive_order_13778 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13778 AND issue_key = 'water') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13778, 'water', true, 'yea_opposes',
         'Section 2(a) directs review of the Clean Water Rule and publication of ''a proposed rule rescinding or revising the rule, as appropriate''. Section 3 directs consideration of interpreting navigable waters in line with Justice Scalia''s opinion in Rapanos v. United States.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13778 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13778, 'gov_regulation', false, 'yea_supports',
         'Section 2(b) directs agencies to review issuances implementing or enforcing the rule and rescind or revise them as appropriate. Section 1 names minimizing regulatory uncertainty as part of the policy.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13778, 'trump', 'issued', true, TIMESTAMPTZ '2017-02-28T00:00:00Z', u,
       'Signed Executive Order 13778 on 2017-02-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13778 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-03-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13778 document record, 82 FR 12497',
             'https://www.federalregister.gov/documents/2017/03/03/2017-04353/restoring-the-rule-of-law-federalism-and-economic-growth-by-reviewing-the-waters-of-the-united',
             'Signed February 28, 2017 and published March 3, 2017 at 82 FR 12497. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-03-03T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-01-20T00:00:00Z',
             'Executive Order 13990 of January 20, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13778 document record, disposition notes',
             'https://www.federalregister.gov/documents/2017/03/03/2017-04353/restoring-the-rule-of-law-federalism-and-economic-growth-by-reviewing-the-waters-of-the-united',
             'The disposition note on the register''s own record for this document ends: ''Revoked by: EO 13990, January 20, 2021.'' The order no longer stands. Executive Order 14148 of January 20, 2025 later revoked Executive Order 13990 and did not reinstate this one. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 10. Executive Order 13779 - White House Initiative To Promote Excellence and Innovation at Historically Black Colleges and Universities
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/03/03/2017-04357/white-house-initiative-to-promote-excellence-and-innovation-at-historically-black-colleges-and';
  us := 'https://www.federalregister.gov/documents/2017/03/03/2017-04357/white-house-initiative-to-promote-excellence-and-innovation-at-historically-black-colleges-and';

  SELECT id INTO m_executive_order_13779
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13779'
   LIMIT 1;

  IF m_executive_order_13779 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13779',
       'White House Initiative To Promote Excellence and Innovation at Historically Black Colleges and Universities',
       'White House Initiative To Promote Excellence and Innovation at Historically Black Colleges and Universities',
       'Signed 2017-02-28 and published at 82 FR 12499 on 2017-03-03. Created a White House Initiative on Historically Black Colleges and Universities, moved into the Executive Office of the President, and a President''s Board of Advisors on HBCUs.',
       NULL, TIMESTAMPTZ '2017-02-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13779", "frCitation": "82 FR 12499", "frDocumentNumber": "2017-04357"}'::jsonb)
    RETURNING id INTO m_executive_order_13779;
  END IF;

  IF m_executive_order_13779 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13779 AND issue_key = 'student_debt_college_access') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13779, 'student_debt_college_access', true, 'yea_supports',
         'The order is issued ''in order to advance opportunities in higher education''. Section 2(b) directs the Initiative to increase the capacity of HBCUs to provide education to an increasing number of students and to strengthen their ability to participate in federal programs.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13779, 'trump', 'issued', true, TIMESTAMPTZ '2017-02-28T00:00:00Z', u,
       'Signed Executive Order 13779 on 2017-02-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13779 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-03-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13779 document record, 82 FR 12499',
             'https://www.federalregister.gov/documents/2017/03/03/2017-04357/white-house-initiative-to-promote-excellence-and-innovation-at-historically-black-colleges-and',
             'Signed February 28, 2017 and published March 3, 2017 at 82 FR 12499. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-03-03T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-09-03T00:00:00Z',
             'Executive Order 14041 of September 3, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 14041, 86 FR 50443',
             'https://www.federalregister.gov/documents/2021/09/09/2021-19579/white-house-initiative-on-advancing-educational-equity-excellence-and-economic-opportunity-through',
             'Section 4(a) of Executive Order 14041 reads: ''This order supersedes Executive Order 13779 of February 28, 2017 (White House Initiative To Promote Excellence and Innovation at Historically Black Colleges and Universities), which is hereby revoked.'' The register''s disposition note records ''Superseded by: EP 14041, September 3, 2021'', and the revoking document itself is an executive order. The order no longer stands. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-09-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 11. Executive Order 13780 - Protecting the Nation From Foreign Terrorist Entry Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/03/09/2017-04837/protecting-the-nation-from-foreign-terrorist-entry-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2017/03/09/2017-04837/protecting-the-nation-from-foreign-terrorist-entry-into-the-united-states';

  SELECT id INTO m_executive_order_13780
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13780'
   LIMIT 1;

  IF m_executive_order_13780 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13780',
       'Protecting the Nation From Foreign Terrorist Entry Into the United States',
       'Protecting the Nation From Foreign Terrorist Entry Into the United States',
       'Signed 2017-03-06 and published at 82 FR 13209 on 2017-03-09. Replaced the first travel order, suspended entry of nationals of six countries for 90 days, and paused refugee admissions for 120 days with a 50,000 cap for fiscal year 2017.',
       NULL, TIMESTAMPTZ '2017-03-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13780", "frCitation": "82 FR 13209", "frDocumentNumber": "2017-04837"}'::jsonb)
    RETURNING id INTO m_executive_order_13780;
  END IF;

  IF m_executive_order_13780 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13780 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13780, 'border_security', true, 'yea_supports',
         'Section 2(c) directs that entry of nationals of Iran, Libya, Somalia, Sudan, Syria, and Yemen be suspended for 90 days. Section 8 directs expedited completion of a biometric entry-exit tracking system. Section 13 revokes Executive Order 13769.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13780 AND issue_key = 'immig_legal') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13780, 'immig_legal', false, 'yea_opposes',
         'Section 6(a) directs the Secretary of State to suspend travel of refugees and the Secretary of Homeland Security to suspend decisions on refugee status for 120 days. Section 6 also keeps the suspension of refugee entries above 50,000 in fiscal year 2017.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13780, 'trump', 'issued', true, TIMESTAMPTZ '2017-03-06T00:00:00Z', u,
       'Signed Executive Order 13780 on 2017-03-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13780 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-03-09T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13780 document record, 82 FR 13209',
             'https://www.federalregister.gov/documents/2017/03/09/2017-04837/protecting-the-nation-from-foreign-terrorist-entry-into-the-united-states',
             'Signed March 6, 2017 and published March 9, 2017 at 82 FR 13209. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-03-09T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-01-20T00:00:00Z',
             'Proclamation 10141 of January 20, 2021, signed by the succeeding President',
             'Federal Register — Proclamation 10141, Ending Discriminatory Bans on Entry to the United States, 86 FR 7005',
             'https://www.federalregister.gov/documents/2021/01/25/2021-01749/ending-discriminatory-bans-on-entry-to-the-united-states',
             'Proclamation 10141 states that it is in the interests of the United States ''to revoke Executive Order 13780 of March 6, 2017''. The register''s disposition note on this document lists related documents but no "Revoked by:" line, so the revocation is read from the proclamation itself. The order no longer stands. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 12. Executive Order 13781 - Comprehensive Plan for Reorganizing the Executive Branch
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/03/16/2017-05399/comprehensive-plan-for-reorganizing-the-executive-branch';
  us := 'https://www.federalregister.gov/documents/2017/03/16/2017-05399/comprehensive-plan-for-reorganizing-the-executive-branch';

  SELECT id INTO m_executive_order_13781
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13781'
   LIMIT 1;

  IF m_executive_order_13781 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13781',
       'Comprehensive Plan for Reorganizing the Executive Branch',
       'Comprehensive Plan for Reorganizing the Executive Branch',
       'Signed 2017-03-13 and published at 82 FR 13959 on 2017-03-16. Directed the Office of Management and Budget to propose a plan to reorganize the executive branch, including eliminating or merging unnecessary or redundant agencies and programs.',
       NULL, TIMESTAMPTZ '2017-03-13T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13781", "frCitation": "82 FR 13959", "frDocumentNumber": "2017-05399"}'::jsonb)
    RETURNING id INTO m_executive_order_13781;
  END IF;

  IF m_executive_order_13781 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13781 AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13781, 'gov_waste', true, 'yea_supports',
         'Section 1 says the order is intended to improve efficiency, effectiveness, and accountability by directing OMB to propose a plan to reorganize governmental functions and eliminate unnecessary agencies. Section 2(c) calls for recommendations to eliminate unnecessary agencies, components, and programs, and to merge functions.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13781, 'trump', 'issued', true, TIMESTAMPTZ '2017-03-13T00:00:00Z', u,
       'Signed Executive Order 13781 on 2017-03-13. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13781 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-03-16T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13781 document record, 82 FR 13959',
             'https://www.federalregister.gov/documents/2017/03/16/2017-05399/comprehensive-plan-for-reorganizing-the-executive-branch',
             'Signed March 13, 2017 and published March 16, 2017 at 82 FR 13959. The register''s disposition record for this document carries no revocation or supersession, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-03-16T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 13. Executive Order 13782 - Revocation of Federal Contracting Executive Orders
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/03/30/2017-06382/revocation-of-federal-contracting-executive-orders';
  us := 'https://www.federalregister.gov/documents/2017/03/30/2017-06382/revocation-of-federal-contracting-executive-orders';

  SELECT id INTO m_executive_order_13782
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13782'
   LIMIT 1;

  IF m_executive_order_13782 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13782',
       'Revocation of Federal Contracting Executive Orders',
       'Revocation of Federal Contracting Executive Orders',
       'Signed 2017-03-27 and published at 82 FR 15607 on 2017-03-30. Revoked the Fair Pay and Safe Workplaces contracting orders and told agencies to consider rescinding rules that carried them out.',
       NULL, TIMESTAMPTZ '2017-03-27T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13782", "frCitation": "82 FR 15607", "frDocumentNumber": "2017-06382"}'::jsonb)
    RETURNING id INTO m_executive_order_13782;
  END IF;

  IF m_executive_order_13782 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13782 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13782, 'gov_regulation', true, 'yea_supports',
         'Section 1 revokes Executive Order 13673 of July 31, 2014 (Fair Pay and Safe Workplaces), section 3 of Executive Order 13683, and Executive Order 13738. Section 2 directs agencies to consider promptly rescinding rules and guidance implementing the revoked orders.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13782 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13782, 'econ_workers', false, 'yea_opposes',
         'Section 1 revokes Executive Order 13673, Fair Pay and Safe Workplaces. Removing that contractor labor-compliance order cuts against worker protections tied to federal contracts.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13782, 'trump', 'issued', true, TIMESTAMPTZ '2017-03-27T00:00:00Z', u,
       'Signed Executive Order 13782 on 2017-03-27. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13782 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-03-30T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13782 document record, 82 FR 15607',
             'https://www.federalregister.gov/documents/2017/03/30/2017-06382/revocation-of-federal-contracting-executive-orders',
             'Signed March 27, 2017 and published March 30, 2017 at 82 FR 15607. The register''s disposition record for this document carries no revocation or supersession, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-03-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 14. Executive Order 13785 - Establishing Enhanced Collection and Enforcement of Antidumping and Countervailing Duties and Violations of Trade and Customs Laws
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/04/05/2017-06967/establishing-enhanced-collection-and-enforcement-of-antidumping-and-countervailing-duties-and';
  us := 'https://www.federalregister.gov/documents/2017/04/05/2017-06967/establishing-enhanced-collection-and-enforcement-of-antidumping-and-countervailing-duties-and';

  SELECT id INTO m_executive_order_13785
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13785'
   LIMIT 1;

  IF m_executive_order_13785 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13785',
       'Establishing Enhanced Collection and Enforcement of Antidumping and Countervailing Duties and Violations of Trade and Customs Laws',
       'Establishing Enhanced Collection and Enforcement of Antidumping and Countervailing Duties and Violations of Trade and Customs Laws',
       'Signed 2017-03-31 and published at 82 FR 16719 on 2017-04-05. Directed a plan to require bonds from importers that pose a risk of not paying antidumping and countervailing duties, and stronger enforcement against customs violations and counterfeit goods.',
       NULL, TIMESTAMPTZ '2017-03-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13785", "frCitation": "82 FR 16719", "frDocumentNumber": "2017-06967"}'::jsonb)
    RETURNING id INTO m_executive_order_13785;
  END IF;

  IF m_executive_order_13785 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13785 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13785, 'econ_trade', true, 'yea_supports',
         'Section 1 states that importers that evade antidumping and countervailing duties expose United States employers to unfair competition. Section 3 directs a plan requiring covered importers to provide security through bonds. Section 4 directs a strategy for combating violations of trade and customs laws.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13785, 'trump', 'issued', true, TIMESTAMPTZ '2017-03-31T00:00:00Z', u,
       'Signed Executive Order 13785 on 2017-03-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13785 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-04-05T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13785 document record, 82 FR 16719',
             'https://www.federalregister.gov/documents/2017/04/05/2017-06967/establishing-enhanced-collection-and-enforcement-of-antidumping-and-countervailing-duties-and',
             'Signed March 31, 2017 and published April 5, 2017 at 82 FR 16719. The register''s disposition record for this document carries no revocation or supersession, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-04-05T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 15. Executive Order 13786 - Omnibus Report on Significant Trade Deficits
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/04/05/2017-06968/omnibus-report-on-significant-trade-deficits';
  us := 'https://www.federalregister.gov/documents/2017/04/05/2017-06968/omnibus-report-on-significant-trade-deficits';

  SELECT id INTO m_executive_order_13786
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13786'
   LIMIT 1;

  IF m_executive_order_13786 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13786',
       'Omnibus Report on Significant Trade Deficits',
       'Omnibus Report on Significant Trade Deficits',
       'Signed 2017-03-31 and published at 82 FR 16721 on 2017-04-05. Ordered the Commerce Secretary and the Trade Representative to prepare a report on trading partners with significant goods trade deficits and the causes of those deficits.',
       NULL, TIMESTAMPTZ '2017-03-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13786", "frCitation": "82 FR 16721", "frDocumentNumber": "2017-06968"}'::jsonb)
    RETURNING id INTO m_executive_order_13786;
  END IF;

  IF m_executive_order_13786 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13786 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13786, 'econ_trade', true, 'yea_supports',
         'Section 2 directs the Secretary of Commerce and the USTR to prepare an Omnibus Report on Significant Trade Deficits. For each identified partner the report must assess causes including differential tariffs, non-tariff barriers, injurious dumping, and intellectual property theft.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13786, 'trump', 'issued', true, TIMESTAMPTZ '2017-03-31T00:00:00Z', u,
       'Signed Executive Order 13786 on 2017-03-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13786 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-04-05T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13786 document record, 82 FR 16721',
             'https://www.federalregister.gov/documents/2017/04/05/2017-06968/omnibus-report-on-significant-trade-deficits',
             'Signed March 31, 2017 and published April 5, 2017 at 82 FR 16721. The register''s disposition record for this document carries no revocation or supersession, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-04-05T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 16. Executive Order 13787 - Providing an Order of Succession Within the Department of Justice
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/04/05/2017-06971/providing-an-order-of-succession-within-the-department-of-justice';
  us := 'https://www.federalregister.gov/documents/2017/04/05/2017-06971/providing-an-order-of-succession-within-the-department-of-justice';

  SELECT id INTO m_executive_order_13787
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13787'
   LIMIT 1;

  IF m_executive_order_13787 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13787',
       'Providing an Order of Succession Within the Department of Justice',
       'Providing an Order of Succession Within the Department of Justice',
       'Signed 2017-03-31 and published at 82 FR 16723 on 2017-04-05. Reset which U.S. Attorneys would serve as acting Attorney General if the top Justice Department leaders could not serve, replacing the February 2017 succession order.',
       NULL, TIMESTAMPTZ '2017-03-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13787", "frCitation": "82 FR 16723", "frDocumentNumber": "2017-06971"}'::jsonb)
    RETURNING id INTO m_executive_order_13787;
  END IF;

  IF m_executive_order_13787 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13787, 'trump', 'issued', true, TIMESTAMPTZ '2017-03-31T00:00:00Z', u,
       'Signed Executive Order 13787 on 2017-03-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13787 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-04-05T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13787 document record, 82 FR 16723',
             'https://www.federalregister.gov/documents/2017/04/05/2017-06971/providing-an-order-of-succession-within-the-department-of-justice',
             'Signed March 31, 2017 and published April 5, 2017 at 82 FR 16723. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-04-05T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2025-01-03T00:00:00Z',
             'Executive Order 14136 of January 3, 2025, signed by the preceding President',
             'Federal Register — Executive Order 13787 document record, disposition notes',
             'https://www.federalregister.gov/documents/2017/04/05/2017-06971/providing-an-order-of-succession-within-the-department-of-justice',
             'The disposition note on the register''s own record for this document reads: ''Revokes: EO 13775, February 9, 2017 Revoked by: EO 14136 January 3, 2025.'' Section 3 of Executive Order 14136 revokes this order. The order no longer stands. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2025-01-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 17. Executive Order 13788 - Buy American and Hire American
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/04/21/2017-08311/buy-american-and-hire-american';
  us := 'https://www.federalregister.gov/documents/2017/04/21/2017-08311/buy-american-and-hire-american';

  SELECT id INTO m_executive_order_13788
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13788'
   LIMIT 1;

  IF m_executive_order_13788 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13788',
       'Buy American and Hire American',
       'Buy American and Hire American',
       'Signed 2017-04-18 and published at 82 FR 18837 on 2017-04-21. Directed agencies to enforce Buy American laws and limit waivers, and directed tighter enforcement of laws on foreign workers, including reforms so H-1B visas go to the highest skilled or highest paid.',
       NULL, TIMESTAMPTZ '2017-04-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13788", "frCitation": "82 FR 18837", "frDocumentNumber": "2017-08311"}'::jsonb)
    RETURNING id INTO m_executive_order_13788;
  END IF;

  IF m_executive_order_13788 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13788 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13788, 'econ_trade', true, 'yea_supports',
         'Section 2(a) makes it policy to maximize the use of goods, products, and materials produced in the United States. Section 3(a) directs every agency to monitor, enforce, and comply with Buy American Laws and minimize the use of waivers.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13788 AND issue_key = 'h1b_visas') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13788, 'h1b_visas', false, 'yea_opposes',
         'Section 5(b) directs the Secretaries of State, Labor, and Homeland Security and the Attorney General to suggest reforms to help ensure that H-1B visas are awarded to the highest skilled or highest paid petition beneficiaries.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13788 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13788, 'econ_workers', false, 'yea_supports',
         'Section 2(b) states the Hire American policy: to create higher wages and employment rates for workers in the United States, and to protect their economic interests, by rigorously enforcing laws governing entry of workers from abroad.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13788, 'trump', 'issued', true, TIMESTAMPTZ '2017-04-18T00:00:00Z', u,
       'Signed Executive Order 13788 on 2017-04-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13788 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-04-21T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13788 document record, 82 FR 18837',
             'https://www.federalregister.gov/documents/2017/04/21/2017-08311/buy-american-and-hire-american',
             'Signed April 18, 2017 and published April 21, 2017 at 82 FR 18837. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-04-21T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-01-25T00:00:00Z',
             'Executive Order 14005 of January 25, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13788 document record, disposition notes',
             'https://www.federalregister.gov/documents/2017/04/21/2017-08311/buy-american-and-hire-american',
             'The disposition note on the register''s own record for this document reads: ''See: EO 13797, April 29, 2017; Revoked by: EO 14005, January 25, 2021.'' The order no longer stands. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-01-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 18. Executive Order 13790 - Promoting Agriculture and Rural Prosperity in America
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/04/28/2017-08818/promoting-agriculture-and-rural-prosperity-in-america';
  us := 'https://www.federalregister.gov/documents/2017/04/28/2017-08818/promoting-agriculture-and-rural-prosperity-in-america';

  SELECT id INTO m_executive_order_13790
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13790'
   LIMIT 1;

  IF m_executive_order_13790 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13790',
       'Promoting Agriculture and Rural Prosperity in America',
       'Promoting Agriculture and Rural Prosperity in America',
       'Signed 2017-04-25 and published at 82 FR 20237 on 2017-04-28. Created an interagency task force to identify changes that promote agriculture, jobs, and rural prosperity, and to look at regulatory burdens on agricultural production.',
       NULL, TIMESTAMPTZ '2017-04-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13790", "frCitation": "82 FR 20237", "frDocumentNumber": "2017-08818"}'::jsonb)
    RETURNING id INTO m_executive_order_13790;
  END IF;

  IF m_executive_order_13790 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13790 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13790, 'rural_ag', true, 'yea_supports',
         'Section 1 says it is in the national interest to promote American agriculture and protect rural communities. Section 4(a) directs the Task Force to identify legislative, regulatory, and policy changes to promote agriculture, economic development, job growth, and infrastructure improvements in rural America.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13790, 'trump', 'issued', true, TIMESTAMPTZ '2017-04-25T00:00:00Z', u,
       'Signed Executive Order 13790 on 2017-04-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13790 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-04-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13790 document record, 82 FR 20237',
             'https://www.federalregister.gov/documents/2017/04/28/2017-08818/promoting-agriculture-and-rural-prosperity-in-america',
             'Signed April 25, 2017 and published April 28, 2017 at 82 FR 20237. The register''s disposition record for this document carries no revocation or supersession, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-04-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 19. Executive Order 13791 - Enforcing Statutory Prohibitions on Federal Control of Education
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/05/01/2017-08905/enforcing-statutory-prohibitions-on-federal-control-of-education';
  us := 'https://www.federalregister.gov/documents/2017/05/01/2017-08905/enforcing-statutory-prohibitions-on-federal-control-of-education';

  SELECT id INTO m_executive_order_13791
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13791'
   LIMIT 1;

  IF m_executive_order_13791 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13791',
       'Enforcing Statutory Prohibitions on Federal Control of Education',
       'Enforcing Statutory Prohibitions on Federal Control of Education',
       'Signed 2017-04-26 and published at 82 FR 20427 on 2017-05-01. Directed the Education Secretary to review department rules and guidance and rescind or revise those that interfere with state and local control of curriculum, schools, and personnel.',
       NULL, TIMESTAMPTZ '2017-04-26T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13791", "frCitation": "82 FR 20427", "frDocumentNumber": "2017-08905"}'::jsonb)
    RETURNING id INTO m_executive_order_13791;
  END IF;

  IF m_executive_order_13791 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13791 AND issue_key = 'states_federal_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13791, 'states_federal_power', true, 'yea_supports',
         'Section 1 makes it policy to protect and preserve State and local control over the curriculum, program of instruction, administration, and personnel of schools. Section 2 directs review and rescission or revision of regulations and guidance that conflict with those statutory prohibitions.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13791, 'trump', 'issued', true, TIMESTAMPTZ '2017-04-26T00:00:00Z', u,
       'Signed Executive Order 13791 on 2017-04-26. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13791 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-05-01T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13791 document record, 82 FR 20427',
             'https://www.federalregister.gov/documents/2017/05/01/2017-08905/enforcing-statutory-prohibitions-on-federal-control-of-education',
             'Signed April 26, 2017 and published May 1, 2017 at 82 FR 20427. The register''s disposition record for this document carries no revocation or supersession, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-05-01T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 20. Executive Order 13792 - Review of Designations Under the Antiquities Act
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/05/01/2017-08908/review-of-designations-under-the-antiquities-act';
  us := 'https://www.federalregister.gov/documents/2017/05/01/2017-08908/review-of-designations-under-the-antiquities-act';

  SELECT id INTO m_executive_order_13792
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13792'
   LIMIT 1;

  IF m_executive_order_13792 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13792',
       'Review of Designations Under the Antiquities Act',
       'Review of Designations Under the Antiquities Act',
       'Signed 2017-04-26 and published at 82 FR 20429 on 2017-05-01. Directed the Interior Secretary to review national monument designations made since 1996 that cover more than 100,000 acres, or that were made without enough public outreach.',
       NULL, TIMESTAMPTZ '2017-04-26T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13792", "frCitation": "82 FR 20429", "frDocumentNumber": "2017-08908"}'::jsonb)
    RETURNING id INTO m_executive_order_13792;
  END IF;

  IF m_executive_order_13792 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13792 AND issue_key = 'lands_preserve') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13792, 'lands_preserve', true, 'yea_opposes',
         'Section 2(a) directs the Secretary of the Interior to review Presidential designations or expansions under the Antiquities Act made since January 1, 1996 that cover more than 100,000 acres or were made without adequate public outreach. Section 2 asks whether reservations exceed the smallest area compatible with protection.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13792, 'trump', 'issued', true, TIMESTAMPTZ '2017-04-26T00:00:00Z', u,
       'Signed Executive Order 13792 on 2017-04-26. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13792 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-05-01T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13792 document record, 82 FR 20429',
             'https://www.federalregister.gov/documents/2017/05/01/2017-08908/review-of-designations-under-the-antiquities-act',
             'Signed April 26, 2017 and published May 1, 2017 at 82 FR 20429. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-05-01T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-01-20T00:00:00Z',
             'Executive Order 13990 of January 20, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13792 document record, disposition notes',
             'https://www.federalregister.gov/documents/2017/05/01/2017-08908/review-of-designations-under-the-antiquities-act',
             'The disposition note on the register''s own record for this document reads: ''Revoked by: EO 13990, January 20, 2021.'' The order no longer stands. Executive Order 14148 of January 20, 2025 later revoked Executive Order 13990 and did not reinstate this one. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 21. Executive Order 13794 - Establishment of the American Technology Council
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/05/03/2017-09083/establishment-of-the-american-technology-council';
  us := 'https://www.federalregister.gov/documents/2017/05/03/2017-09083/establishment-of-the-american-technology-council';

  SELECT id INTO m_executive_order_13794
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13794'
   LIMIT 1;

  IF m_executive_order_13794 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13794',
       'Establishment of the American Technology Council',
       'Establishment of the American Technology Council',
       'Signed 2017-04-28 and published at 82 FR 20811 on 2017-05-03. Created the American Technology Council to coordinate how the federal government uses information technology and delivers digital services. The order ended on January 20, 2021.',
       NULL, TIMESTAMPTZ '2017-04-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13794", "frCitation": "82 FR 20811", "frDocumentNumber": "2017-09083"}'::jsonb)
    RETURNING id INTO m_executive_order_13794;
  END IF;

  IF m_executive_order_13794 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13794, 'trump', 'issued', true, TIMESTAMPTZ '2017-04-28T00:00:00Z', u,
       'Signed Executive Order 13794 on 2017-04-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13794 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-05-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13794 document record, 82 FR 20811',
             'https://www.federalregister.gov/documents/2017/05/03/2017-09083/establishment-of-the-american-technology-council',
             'Signed April 28, 2017 and published May 3, 2017 at 82 FR 20811. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-05-03T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'expired', TIMESTAMPTZ '2021-01-20T00:00:00Z',
             'By the terms of the order itself, section 8',
             'Federal Register — Executive Order 13794 document record, 82 FR 20811',
             'https://www.federalregister.gov/documents/2017/05/03/2017-09083/establishment-of-the-american-technology-council',
             'Section 8 of this order reads: ''This order, and the ATC established hereunder, shall terminate on January 20, 2021.'' The order set its own end date, and the register carries no later instrument extending it, so it lapsed on that date rather than being revoked. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'expired'
                            AND effective_at = TIMESTAMPTZ '2021-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 22. Executive Order 13796 - Addressing Trade Agreement Violations and Abuses
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/05/04/2017-09156/addressing-trade-agreement-violations-and-abuses';
  us := 'https://www.federalregister.gov/documents/2017/05/04/2017-09156/addressing-trade-agreement-violations-and-abuses';

  SELECT id INTO m_executive_order_13796
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13796'
   LIMIT 1;

  IF m_executive_order_13796 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13796',
       'Addressing Trade Agreement Violations and Abuses',
       'Addressing Trade Agreement Violations and Abuses',
       'Signed 2017-04-29 and published at 82 FR 20819 on 2017-05-04. Ordered reviews of trade and investment agreements and trade relationships to find violations and abuses, and directed agencies to act against agreements that harm the U.S. economy.',
       NULL, TIMESTAMPTZ '2017-04-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13796", "frCitation": "82 FR 20819", "frDocumentNumber": "2017-09156"}'::jsonb)
    RETURNING id INTO m_executive_order_13796;
  END IF;

  IF m_executive_order_13796 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13796 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13796, 'econ_trade', true, 'yea_supports',
         'Section 1 says it is policy to renegotiate or terminate any trade agreement that, on net, harms the United States economy. Section 2 orders performance reviews, and section 4 directs every appropriate and lawful action to address violations of trade agreements.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13796, 'trump', 'issued', true, TIMESTAMPTZ '2017-04-29T00:00:00Z', u,
       'Signed Executive Order 13796 on 2017-04-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13796 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-05-04T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13796 document record, 82 FR 20819',
             'https://www.federalregister.gov/documents/2017/05/04/2017-09156/addressing-trade-agreement-violations-and-abuses',
             'Signed April 29, 2017 and published May 4, 2017 at 82 FR 20819. The register''s disposition record for this document carries no revocation or supersession, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-05-04T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 23. Executive Order 13797 - Establishment of Office of Trade and Manufacturing Policy
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/05/04/2017-09161/establishment-of-office-of-trade-and-manufacturing-policy';
  us := 'https://www.federalregister.gov/documents/2017/05/04/2017-09161/establishment-of-office-of-trade-and-manufacturing-policy';

  SELECT id INTO m_executive_order_13797
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13797'
   LIMIT 1;

  IF m_executive_order_13797 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13797',
       'Establishment of Office of Trade and Manufacturing Policy',
       'Establishment of Office of Trade and Manufacturing Policy',
       'Signed 2017-04-29 and published at 82 FR 20821 on 2017-05-04. Created the Office of Trade and Manufacturing Policy in the White House to advise on trade policies that defend American workers and domestic manufacturers and reduce the trade deficit.',
       NULL, TIMESTAMPTZ '2017-04-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13797", "frCitation": "82 FR 20821", "frDocumentNumber": "2017-09161"}'::jsonb)
    RETURNING id INTO m_executive_order_13797;
  END IF;

  IF m_executive_order_13797 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13797 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13797, 'econ_trade', true, 'yea_supports',
         'Section 2 states the office''s mission is to defend and serve American workers and domestic manufacturers while advising on policies to increase economic growth, decrease the trade deficit, and strengthen the manufacturing and defense industrial bases.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13797, 'trump', 'issued', true, TIMESTAMPTZ '2017-04-29T00:00:00Z', u,
       'Signed Executive Order 13797 on 2017-04-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13797 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-05-04T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13797 document record, 82 FR 20821',
             'https://www.federalregister.gov/documents/2017/05/04/2017-09161/establishment-of-office-of-trade-and-manufacturing-policy',
             'Signed April 29, 2017 and published May 4, 2017 at 82 FR 20821. The register''s disposition record for this document carries no revocation or supersession, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-05-04T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 24. Executive Order 13800 - Strengthening the Cybersecurity of Federal Networks and Critical Infrastructure
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/05/16/2017-10004/strengthening-the-cybersecurity-of-federal-networks-and-critical-infrastructure';
  us := 'https://www.federalregister.gov/documents/2017/05/16/2017-10004/strengthening-the-cybersecurity-of-federal-networks-and-critical-infrastructure';

  SELECT id INTO m_executive_order_13800
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13800'
   LIMIT 1;

  IF m_executive_order_13800 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13800',
       'Strengthening the Cybersecurity of Federal Networks and Critical Infrastructure',
       'Strengthening the Cybersecurity of Federal Networks and Critical Infrastructure',
       'Signed 2017-05-11 and published at 82 FR 22391 on 2017-05-16. Directed agency heads to manage cybersecurity risk to federal networks, support cybersecurity of critical infrastructure, and promote an open and secure internet.',
       NULL, TIMESTAMPTZ '2017-05-11T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13800", "frCitation": "82 FR 22391", "frDocumentNumber": "2017-10004"}'::jsonb)
    RETURNING id INTO m_executive_order_13800;
  END IF;

  IF m_executive_order_13800 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13800 AND issue_key = 'cybersecurity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13800, 'cybersecurity', true, 'yea_supports',
         'Section 1 makes agency heads accountable for managing cybersecurity risk to their enterprises and sets enterprise-wide risk management. Section 2 makes it policy to support the cybersecurity risk management efforts of owners and operators of critical infrastructure.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13800, 'trump', 'issued', true, TIMESTAMPTZ '2017-05-11T00:00:00Z', u,
       'Signed Executive Order 13800 on 2017-05-11. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13800 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-05-16T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13800 document record, 82 FR 22391',
             'https://www.federalregister.gov/documents/2017/05/16/2017-10004/strengthening-the-cybersecurity-of-federal-networks-and-critical-infrastructure',
             'Signed May 11, 2017 and published May 16, 2017 at 82 FR 22391. The register''s disposition record for this document carries no revocation or supersession, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-05-16T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 25. Executive Order 13801 - Expanding Apprenticeships in America
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/06/20/2017-13012/expanding-apprenticeships-in-america';
  us := 'https://www.federalregister.gov/documents/2017/06/20/2017-13012/expanding-apprenticeships-in-america';

  SELECT id INTO m_executive_order_13801
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13801'
   LIMIT 1;

  IF m_executive_order_13801 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13801',
       'Expanding Apprenticeships in America',
       'Expanding Apprenticeships in America',
       'Signed 2017-06-15 and published at 82 FR 28229 on 2017-06-20. Directed the Labor Department to expand apprenticeships, including industry-recognized apprenticeship programs, and to review workforce programs for effectiveness.',
       NULL, TIMESTAMPTZ '2017-06-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13801", "frCitation": "82 FR 28229", "frDocumentNumber": "2017-13012"}'::jsonb)
    RETURNING id INTO m_executive_order_13801;
  END IF;

  IF m_executive_order_13801 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13801 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13801, 'econ_workers', true, 'yea_supports',
         'Section 2 makes it policy to provide more affordable pathways to secure, high-paying jobs by promoting apprenticeships and effective workforce development programs. Section 4 directs the Secretary of Labor to consider proposing regulations for industry-recognized apprenticeships.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13801, 'trump', 'issued', true, TIMESTAMPTZ '2017-06-15T00:00:00Z', u,
       'Signed Executive Order 13801 on 2017-06-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13801 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-06-20T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13801 document record, 82 FR 28229',
             'https://www.federalregister.gov/documents/2017/06/20/2017-13012/expanding-apprenticeships-in-america',
             'Signed June 15, 2017 and published June 20, 2017 at 82 FR 28229. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-06-20T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-02-17T00:00:00Z',
             'Executive Order 14016 of February 17, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13801 document record, disposition notes',
             'https://www.federalregister.gov/documents/2017/06/20/2017-13012/expanding-apprenticeships-in-america',
             'The disposition note on the register''s own record for this document reads: ''Revoked by: EO 14016, February 17, 2021.'' The order no longer stands. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-02-17T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 26. Executive Order 13802 - Amending Executive Order 13597
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/06/26/2017-13458/amending-executive-order-13597';
  us := 'https://www.federalregister.gov/documents/2017/06/26/2017-13458/amending-executive-order-13597';

  SELECT id INTO m_executive_order_13802
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13802'
   LIMIT 1;

  IF m_executive_order_13802 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13802',
       'Amending Executive Order 13597',
       'Amending Executive Order 13597',
       'Signed 2017-06-21 and published at 82 FR 28747 on 2017-06-26. Amended a 2012 visa and visitor processing order by deleting the goal that 80 percent of nonimmigrant visa applicants be interviewed within three weeks.',
       NULL, TIMESTAMPTZ '2017-06-21T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13802", "frCitation": "82 FR 28747", "frDocumentNumber": "2017-13458"}'::jsonb)
    RETURNING id INTO m_executive_order_13802;
  END IF;

  IF m_executive_order_13802 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13802 AND issue_key = 'travel_tourism') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13802, 'travel_tourism', true, 'yea_opposes',
         'Section 1 amends Executive Order 13597 by deleting subsection (b)(ii) of section 2. That subsection set the goal to ensure that 80 percent of nonimmigrant visa applicants are interviewed within 3 weeks of receipt of application.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13802, 'trump', 'issued', true, TIMESTAMPTZ '2017-06-21T00:00:00Z', u,
       'Signed Executive Order 13802 on 2017-06-21. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13802 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-06-26T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13802 document record, 82 FR 28747',
             'https://www.federalregister.gov/documents/2017/06/26/2017-13458/amending-executive-order-13597',
             'Signed June 21, 2017 and published June 26, 2017 at 82 FR 28747. The register''s disposition record for this document carries no revocation or supersession, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-06-26T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 27. Executive Order 13803 - Reviving the National Space Council
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/07/07/2017-14378/reviving-the-national-space-council';
  us := 'https://www.federalregister.gov/documents/2017/07/07/2017-14378/reviving-the-national-space-council';

  SELECT id INTO m_executive_order_13803
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13803'
   LIMIT 1;

  IF m_executive_order_13803 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13803',
       'Reviving the National Space Council',
       'Reviving the National Space Council',
       'Signed 2017-06-30 and published at 82 FR 31429 on 2017-07-07. Revived the National Space Council to advise the President on national space policy and strategy.',
       NULL, TIMESTAMPTZ '2017-06-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13803", "frCitation": "82 FR 31429", "frDocumentNumber": "2017-14378"}'::jsonb)
    RETURNING id INTO m_executive_order_13803;
  END IF;

  IF m_executive_order_13803 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13803, 'trump', 'issued', true, TIMESTAMPTZ '2017-06-30T00:00:00Z', u,
       'Signed Executive Order 13803 on 2017-06-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13803 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-07-07T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13803 document record, 82 FR 31429',
             'https://www.federalregister.gov/documents/2017/07/07/2017-14378/reviving-the-national-space-council',
             'Signed June 30, 2017 and published July 7, 2017 at 82 FR 31429. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-07-07T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-12-01T00:00:00Z',
             'Executive Order 14056 of December 1, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13803 document record, disposition notes',
             'https://www.federalregister.gov/documents/2017/07/07/2017-14378/reviving-the-national-space-council',
             'The disposition note on the register''s own record for this document reads: ''Supersedes: EO 12675, April 20, 1989 Revoked by: EO 14056, December 1, 2021.'' Executive Order 14056 re-established the National Space Council and revoked this order. The order no longer stands. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-12-01T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 28. Executive Order 13804 - Allowing Additional Time for Recognizing Positive Actions by the Government of Sudan and Amending Executive Order 13761
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/07/14/2017-14992/allowing-additional-time-for-recognizing-positive-actions-by-the-government-of-sudan-and-amending';
  us := 'https://www.federalregister.gov/documents/2017/07/14/2017-14992/allowing-additional-time-for-recognizing-positive-actions-by-the-government-of-sudan-and-amending';

  SELECT id INTO m_executive_order_13804
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13804'
   LIMIT 1;

  IF m_executive_order_13804 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13804',
       'Allowing Additional Time for Recognizing Positive Actions by the Government of Sudan and Amending Executive Order 13761',
       'Allowing Additional Time for Recognizing Positive Actions by the Government of Sudan and Amending Executive Order 13761',
       'Signed 2017-07-11 and published at 82 FR 32611 on 2017-07-14. Gave more time, until October 12, 2017, before deciding whether to recognize positive actions by the Government of Sudan, and revoked one section of an earlier Sudan order.',
       NULL, TIMESTAMPTZ '2017-07-11T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13804", "frCitation": "82 FR 32611", "frDocumentNumber": "2017-14992"}'::jsonb)
    RETURNING id INTO m_executive_order_13804;
  END IF;

  IF m_executive_order_13804 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13804, 'trump', 'issued', true, TIMESTAMPTZ '2017-07-11T00:00:00Z', u,
       'Signed Executive Order 13804 on 2017-07-11. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13804 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-07-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13804 document record, 82 FR 32611',
             'https://www.federalregister.gov/documents/2017/07/14/2017-14992/allowing-additional-time-for-recognizing-positive-actions-by-the-government-of-sudan-and-amending',
             'Signed July 11, 2017 and published July 14, 2017 at 82 FR 32611. The register''s disposition record for this document carries no revocation or supersession, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-07-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 29. Executive Order 13805 - Establishing a Presidential Advisory Council on Infrastructure
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/07/25/2017-15680/establishing-a-presidential-advisory-council-on-infrastructure';
  us := 'https://www.federalregister.gov/documents/2017/07/25/2017-15680/establishing-a-presidential-advisory-council-on-infrastructure';

  SELECT id INTO m_executive_order_13805
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13805'
   LIMIT 1;

  IF m_executive_order_13805 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13805',
       'Establishing a Presidential Advisory Council on Infrastructure',
       'Establishing a Presidential Advisory Council on Infrastructure',
       'Signed 2017-07-19 and published at 82 FR 34383 on 2017-07-25. Created a Presidential Advisory Council on Infrastructure to recommend ways to fund, support, and deliver infrastructure projects.',
       NULL, TIMESTAMPTZ '2017-07-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13805", "frCitation": "82 FR 34383", "frDocumentNumber": "2017-15680"}'::jsonb)
    RETURNING id INTO m_executive_order_13805;
  END IF;

  IF m_executive_order_13805 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13805 AND issue_key = 'infrastructure') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13805, 'infrastructure', true, 'yea_supports',
         'Section 1 makes it policy to advance infrastructure projects. Section 4 directs the Council to make findings and recommendations on federal funding, support, and delivery of infrastructure projects, including surface transportation, aviation, ports, water resources, broadband, and pipelines.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13805, 'trump', 'issued', true, TIMESTAMPTZ '2017-07-19T00:00:00Z', u,
       'Signed Executive Order 13805 on 2017-07-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13805 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-07-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13805 document record, 82 FR 34383',
             'https://www.federalregister.gov/documents/2017/07/25/2017-15680/establishing-a-presidential-advisory-council-on-infrastructure',
             'Signed July 19, 2017 and published July 25, 2017 at 82 FR 34383. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-07-25T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2017-09-30T00:00:00Z',
             'Executive Order 13811 of September 29, 2017, signed by the same President',
             'Federal Register — Executive Order 13811, 82 FR 46363',
             'https://www.federalregister.gov/documents/2017/10/04/2017-21555/continuance-of-certain-federal-advisory-committees',
             'The disposition note on the register''s own record for this document reads: ''Revoked by: EO 13811, September 29, 2017.'' Section 3 of Executive Order 13811 revokes this order, and section 4 makes that order effective September 30, 2017. The order no longer stands. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2017-09-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 30. Executive Order 13806 - Assessing and Strengthening the Manufacturing and Defense Industrial Base and Supply Chain Resiliency of the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/07/26/2017-15860/assessing-and-strengthening-the-manufacturing-and-defense-industrial-base-and-supply-chain';
  us := 'https://www.federalregister.gov/documents/2017/07/26/2017-15860/assessing-and-strengthening-the-manufacturing-and-defense-industrial-base-and-supply-chain';

  SELECT id INTO m_executive_order_13806
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13806'
   LIMIT 1;

  IF m_executive_order_13806 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13806',
       'Assessing and Strengthening the Manufacturing and Defense Industrial Base and Supply Chain Resiliency of the United States',
       'Assessing and Strengthening the Manufacturing and Defense Industrial Base and Supply Chain Resiliency of the United States',
       'Signed 2017-07-21 and published at 82 FR 34597 on 2017-07-26. Ordered an assessment of the manufacturing and defense industrial base and supply chain resiliency, and recommendations to strengthen them.',
       NULL, TIMESTAMPTZ '2017-07-21T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13806", "frCitation": "82 FR 34597", "frDocumentNumber": "2017-15860"}'::jsonb)
    RETURNING id INTO m_executive_order_13806;
  END IF;

  IF m_executive_order_13806 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13806 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13806, 'strong_defense', true, 'yea_supports',
         'Section 1 states that a healthy manufacturing and defense industrial base and resilient supply chains are essential to national security and readiness. Section 2 directs the Secretary of Defense to assess manufacturing capacity, the defense industrial base, and supply chain resiliency.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13806 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13806, 'econ_trade', false, 'yea_supports',
         'Section 1 cites the loss of factories and manufacturing jobs since 2000 and calls strategic support for a vibrant domestic manufacturing sector a significant national priority.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13806, 'trump', 'issued', true, TIMESTAMPTZ '2017-07-21T00:00:00Z', u,
       'Signed Executive Order 13806 on 2017-07-21. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13806 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-07-26T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13806 document record, 82 FR 34597',
             'https://www.federalregister.gov/documents/2017/07/26/2017-15860/assessing-and-strengthening-the-manufacturing-and-defense-industrial-base-and-supply-chain',
             'Signed July 21, 2017 and published July 26, 2017 at 82 FR 34597. The register''s disposition record for this document carries no revocation or supersession, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-07-26T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 31. Executive Order 13808 - Imposing Additional Sanctions With Respect to the Situation in Venezuela
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/08/29/2017-18468/imposing-additional-sanctions-with-respect-to-the-situation-in-venezuela';
  us := 'https://www.federalregister.gov/documents/2017/08/29/2017-18468/imposing-additional-sanctions-with-respect-to-the-situation-in-venezuela';

  SELECT id INTO m_executive_order_13808
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13808'
   LIMIT 1;

  IF m_executive_order_13808 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13808',
       'Imposing Additional Sanctions With Respect to the Situation in Venezuela',
       'Imposing Additional Sanctions With Respect to the Situation in Venezuela',
       'Signed 2017-08-24 and published at 82 FR 41155 on 2017-08-29. Prohibited U.S. dealings in new debt and equity of the Government of Venezuela and its state oil company, and in certain Venezuelan bonds and dividend payments.',
       NULL, TIMESTAMPTZ '2017-08-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13808", "frCitation": "82 FR 41155", "frDocumentNumber": "2017-18468"}'::jsonb)
    RETURNING id INTO m_executive_order_13808;
  END IF;

  IF m_executive_order_13808 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13808 AND issue_key = 'venezuela_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13808, 'venezuela_policy', true, 'yea_supports',
         'Section 1(a) prohibits transactions related to new debt of PdVSA, new debt or new equity of the Government of Venezuela, certain bonds, and dividend payments to the Government of Venezuela, citing serious abuses of human rights, an illegitimate Constituent Assembly, and corruption.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13808, 'trump', 'issued', true, TIMESTAMPTZ '2017-08-24T00:00:00Z', u,
       'Signed Executive Order 13808 on 2017-08-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13808 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-08-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13808 document record, 82 FR 41155',
             'https://www.federalregister.gov/documents/2017/08/29/2017-18468/imposing-additional-sanctions-with-respect-to-the-situation-in-venezuela',
             'Signed August 24, 2017 and published August 29, 2017 at 82 FR 41155. The register''s disposition record for this document carries no revocation or supersession, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-08-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 32. Executive Order 13809 - Restoring State, Tribal, and Local Law Enforcement's Access to Life-Saving Equipment and Resources
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/08/31/2017-18679/restoring-state-tribal-and-local-law-enforcements-access-to-life-saving-equipment-and-resources';
  us := 'https://www.federalregister.gov/documents/2017/08/31/2017-18679/restoring-state-tribal-and-local-law-enforcements-access-to-life-saving-equipment-and-resources';

  SELECT id INTO m_executive_order_13809
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13809'
   LIMIT 1;

  IF m_executive_order_13809 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13809',
       'Restoring State, Tribal, and Local Law Enforcement''s Access to Life-Saving Equipment and Resources',
       'Restoring State, Tribal, and Local Law Enforcement''s Access to Life-Saving Equipment and Resources',
       'Signed 2017-08-28 and published at 82 FR 41499 on 2017-08-31. Revoked a 2015 order on federal support for local law enforcement equipment and directed agencies to stop carrying out recommendations issued under it.',
       NULL, TIMESTAMPTZ '2017-08-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13809", "frCitation": "82 FR 41499", "frDocumentNumber": "2017-18679"}'::jsonb)
    RETURNING id INTO m_executive_order_13809;
  END IF;

  IF m_executive_order_13809 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13809 AND issue_key = 'back_police') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13809, 'back_police', true, 'yea_supports',
         'Section 1 revokes Executive Order 13688, Federal Support for Local Law Enforcement Equipment Acquisition. Section 2 directs agencies to cease implementing the recommendations issued under that order.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13809, 'trump', 'issued', true, TIMESTAMPTZ '2017-08-28T00:00:00Z', u,
       'Signed Executive Order 13809 on 2017-08-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13809 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-08-31T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13809 document record, 82 FR 41499',
             'https://www.federalregister.gov/documents/2017/08/31/2017-18679/restoring-state-tribal-and-local-law-enforcements-access-to-life-saving-equipment-and-resources',
             'Signed August 28, 2017 and published August 31, 2017 at 82 FR 41499. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-08-31T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2022-05-25T00:00:00Z',
             'Executive Order 14074 of May 25, 2022, signed by the succeeding President',
             'Federal Register — Executive Order 13809 document record, disposition notes',
             'https://www.federalregister.gov/documents/2017/08/31/2017-18679/restoring-state-tribal-and-local-law-enforcements-access-to-life-saving-equipment-and-resources',
             'The disposition note on the register''s own record for this document reads: ''Revokes: EO 13688, January 16, 2015 Revoked by: EO 14074, May 25, 2022.'' Section 22(a) of Executive Order 14074 revokes this order. The order no longer stands. Executive Order 14148 of January 20, 2025 later revoked Executive Order 14074 and did not reinstate this one. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2022-05-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 33. Executive Order 13811 - Continuance of Certain Federal Advisory Committees
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/10/04/2017-21555/continuance-of-certain-federal-advisory-committees';
  us := 'https://www.federalregister.gov/documents/2017/10/04/2017-21555/continuance-of-certain-federal-advisory-committees';

  SELECT id INTO m_executive_order_13811
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13811'
   LIMIT 1;

  IF m_executive_order_13811 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13811',
       'Continuance of Certain Federal Advisory Committees',
       'Continuance of Certain Federal Advisory Committees',
       'Signed 2017-09-29 and published at 82 FR 46363 on 2017-10-04. Continued a list of federal advisory committees until September 30, 2019, and revoked the Presidential Advisory Council on Infrastructure.',
       NULL, TIMESTAMPTZ '2017-09-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13811", "frCitation": "82 FR 46363", "frDocumentNumber": "2017-21555"}'::jsonb)
    RETURNING id INTO m_executive_order_13811;
  END IF;

  IF m_executive_order_13811 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13811, 'trump', 'issued', true, TIMESTAMPTZ '2017-09-29T00:00:00Z', u,
       'Signed Executive Order 13811 on 2017-09-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13811 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-10-04T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13811 document record, 82 FR 46363',
             'https://www.federalregister.gov/documents/2017/10/04/2017-21555/continuance-of-certain-federal-advisory-committees',
             'Signed September 29, 2017 and published October 4, 2017 at 82 FR 46363. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-10-04T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2019-09-30T00:00:00Z',
             'Executive Order 13889 of September 27, 2019, signed by the same President',
             'Federal Register — Executive Order 13889, 84 FR 52743',
             'https://www.federalregister.gov/documents/2019/10/02/2019-21630/continuance-of-certain-federal-advisory-committees',
             'Section 3 of Executive Order 13889 reads: ''Sections 1 and 2 of Executive Order 13811 of September 29, 2017, are hereby superseded by sections 1 and 2 of this order.'' Section 4 makes that order effective September 30, 2019. The continuance this order granted ran until September 30, 2019, and the later order replaced it. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2019-09-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 34. Executive Order 13812 - Revocation of Executive Order Creating Labor- Management Forums
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/10/04/2017-21559/revocation-of-executive-order-creating-labor--management-forums';
  us := 'https://www.federalregister.gov/documents/2017/10/04/2017-21559/revocation-of-executive-order-creating-labor--management-forums';

  SELECT id INTO m_executive_order_13812
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13812'
   LIMIT 1;

  IF m_executive_order_13812 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13812',
       'Revocation of Executive Order Creating Labor- Management Forums',
       'Revocation of Executive Order Creating Labor- Management Forums',
       'Signed 2017-09-29 and published at 82 FR 46367 on 2017-10-04. Revoked the order that created federal labor-management forums and the National Council on Federal Labor-Management Relations, while leaving existing collective bargaining agreements in place.',
       NULL, TIMESTAMPTZ '2017-09-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13812", "frCitation": "82 FR 46367", "frDocumentNumber": "2017-21559"}'::jsonb)
    RETURNING id INTO m_executive_order_13812;
  END IF;

  IF m_executive_order_13812 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13812 AND issue_key = 'union_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13812, 'union_rights', true, 'yea_opposes',
         'Section 2(a) revokes Executive Order 13522, Creating Labor-Management Forums to Improve Delivery of Government Services, which established the Council and implemented labor-management forums throughout the executive branch.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13812, 'trump', 'issued', true, TIMESTAMPTZ '2017-09-29T00:00:00Z', u,
       'Signed Executive Order 13812 on 2017-09-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13812 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-10-04T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13812 document record, 82 FR 46367',
             'https://www.federalregister.gov/documents/2017/10/04/2017-21559/revocation-of-executive-order-creating-labor--management-forums',
             'Signed September 29, 2017 and published October 4, 2017 at 82 FR 46367. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-10-04T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2024-03-06T00:00:00Z',
             'Executive Order 14119 of March 6, 2024, signed by the succeeding President',
             'Federal Register — Executive Order 13812 document record, disposition notes',
             'https://www.federalregister.gov/documents/2017/10/04/2017-21559/revocation-of-executive-order-creating-labor--management-forums',
             'The disposition note on the register''s own record for this document reads: ''Revokes: EO 13522, December 9, 2009; EO 13708, September 30, 2015 Revoked by: EO 14119, March 6, 2024''. Section 6(a) of Executive Order 14119 revokes this order. The order no longer stands. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2024-03-06T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 35. Executive Order 13814 - Amending Executive Order 13223
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/10/24/2017-23270/amending-executive-order-13223';
  us := 'https://www.federalregister.gov/documents/2017/10/24/2017-23270/amending-executive-order-13223';

  SELECT id INTO m_executive_order_13814
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13814'
   LIMIT 1;

  IF m_executive_order_13814 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13814',
       'Amending Executive Order 13223',
       'Amending Executive Order 13223',
       'Signed 2017-10-20 and published at 82 FR 49273 on 2017-10-24. Amended a 2001 order to give military department secretaries authority, during the post-September 11 national emergency, to use laws on retiring or retaining members of the armed forces.',
       NULL, TIMESTAMPTZ '2017-10-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13814", "frCitation": "82 FR 49273", "frDocumentNumber": "2017-23270"}'::jsonb)
    RETURNING id INTO m_executive_order_13814;
  END IF;

  IF m_executive_order_13814 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13814 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13814, 'strong_defense', true, 'yea_supports',
         'Section 1 adds to Executive Order 13223 that the authorities available during a national emergency under sections 688 and 690 of title 10 are also invoked and made available to the Secretary concerned, to provide additional authority to manage personnel requirements.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13814, 'trump', 'issued', true, TIMESTAMPTZ '2017-10-20T00:00:00Z', u,
       'Signed Executive Order 13814 on 2017-10-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13814 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-10-24T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13814 document record, 82 FR 49273',
             'https://www.federalregister.gov/documents/2017/10/24/2017-23270/amending-executive-order-13223',
             'Signed October 20, 2017 and published October 24, 2017 at 82 FR 49273. The register''s disposition record for this document carries no revocation or supersession, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-10-24T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 36. Executive Order 13815 - Resuming the United States Refugee Admissions Program With Enhanced Vetting Capabilities
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/10/27/2017-23630/resuming-the-united-states-refugee-admissions-program-with-enhanced-vetting-capabilities';
  us := 'https://www.federalregister.gov/documents/2017/10/27/2017-23630/resuming-the-united-states-refugee-admissions-program-with-enhanced-vetting-capabilities';

  SELECT id INTO m_executive_order_13815
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13815'
   LIMIT 1;

  IF m_executive_order_13815 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13815',
       'Resuming the United States Refugee Admissions Program With Enhanced Vetting Capabilities',
       'Resuming the United States Refugee Admissions Program With Enhanced Vetting Capabilities',
       'Signed 2017-10-24 and published at 82 FR 50055 on 2017-10-27. Allowed the refugee admissions program to resume after a review, while keeping added screening and special measures for categories of refugees judged to pose risks.',
       NULL, TIMESTAMPTZ '2017-10-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13815", "frCitation": "82 FR 50055", "frDocumentNumber": "2017-23630"}'::jsonb)
    RETURNING id INTO m_executive_order_13815;
  END IF;

  IF m_executive_order_13815 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13815 AND issue_key = 'immig_legal') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13815, 'immig_legal', true, 'yea_supports',
         'Section 2(c) states that the suspension of the refugee program under section 6(a) of Executive Order 13780 is no longer in effect and that the Secretary of State may resume travel of qualified and appropriately vetted refugees. Section 3 keeps authority to address risks posed by particular categories of refugees.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13815, 'trump', 'issued', true, TIMESTAMPTZ '2017-10-24T00:00:00Z', u,
       'Signed Executive Order 13815 on 2017-10-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13815 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-10-27T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13815 document record, 82 FR 50055',
             'https://www.federalregister.gov/documents/2017/10/27/2017-23630/resuming-the-united-states-refugee-admissions-program-with-enhanced-vetting-capabilities',
             'Signed October 24, 2017 and published October 27, 2017 at 82 FR 50055. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-10-27T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-02-04T00:00:00Z',
             'Executive Order 14013 of February 4, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13815 document record, disposition notes',
             'https://www.federalregister.gov/documents/2017/10/27/2017-23630/resuming-the-united-states-refugee-admissions-program-with-enhanced-vetting-capabilities',
             'The disposition note on the register''s own record for this document reads: ''See: EO 13815, October 24, 2017; Revoked by: EO 14013, February 4, 2021.'' The order no longer stands. Executive Order 14148 of January 20, 2025 later revoked Executive Order 14013 and did not reinstate this one. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-02-04T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 37. Executive Order 13816 - Revising the Seal for the National Credit Union Administration
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/12/13/2017-27034/revising-the-seal-for-the-national-credit-union-administration';
  us := 'https://www.federalregister.gov/documents/2017/12/13/2017-27034/revising-the-seal-for-the-national-credit-union-administration';

  SELECT id INTO m_executive_order_13816
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13816'
   LIMIT 1;

  IF m_executive_order_13816 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13816',
       'Revising the Seal for the National Credit Union Administration',
       'Revising the Seal for the National Credit Union Administration',
       'Signed 2017-12-08 and published at 82 FR 58701 on 2017-12-13. Approved a new official seal for the National Credit Union Administration and revoked the 1971 order that set the earlier seal.',
       NULL, TIMESTAMPTZ '2017-12-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13816", "frCitation": "82 FR 58701", "frDocumentNumber": "2017-27034"}'::jsonb)
    RETURNING id INTO m_executive_order_13816;
  END IF;

  IF m_executive_order_13816 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13816, 'trump', 'issued', true, TIMESTAMPTZ '2017-12-08T00:00:00Z', u,
       'Signed Executive Order 13816 on 2017-12-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13816 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-12-13T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13816 document record, 82 FR 58701',
             'https://www.federalregister.gov/documents/2017/12/13/2017-27034/revising-the-seal-for-the-national-credit-union-administration',
             'Signed December 8, 2017 and published December 13, 2017 at 82 FR 58701. The register''s disposition record for this document carries no revocation or supersession, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-12-13T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 38. Executive Order 13817 - A Federal Strategy To Ensure Secure and Reliable Supplies of Critical Minerals
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/12/26/2017-27899/a-federal-strategy-to-ensure-secure-and-reliable-supplies-of-critical-minerals';
  us := 'https://www.federalregister.gov/documents/2017/12/26/2017-27899/a-federal-strategy-to-ensure-secure-and-reliable-supplies-of-critical-minerals';

  SELECT id INTO m_executive_order_13817
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13817'
   LIMIT 1;

  IF m_executive_order_13817 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13817',
       'A Federal Strategy To Ensure Secure and Reliable Supplies of Critical Minerals',
       'A Federal Strategy To Ensure Secure and Reliable Supplies of Critical Minerals',
       'Signed 2017-12-20 and published at 82 FR 60835 on 2017-12-26. Set a federal policy to reduce reliance on foreign critical minerals and directed a strategy that includes more domestic mining and faster leasing and permitting.',
       NULL, TIMESTAMPTZ '2017-12-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13817", "frCitation": "82 FR 60835", "frDocumentNumber": "2017-27899"}'::jsonb)
    RETURNING id INTO m_executive_order_13817;
  END IF;

  IF m_executive_order_13817 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13817 AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13817, 'lands_energy', true, 'yea_supports',
         'Section 3 makes it policy to reduce vulnerability to disruptions in critical mineral supply by identifying new sources and increasing activity across the supply chain, including exploration, mining, recycling, and reprocessing.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13817 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13817, 'permitting_reform', false, 'yea_supports',
         'Section 3(d) lists streamlining leasing and permitting processes to expedite exploration, production, processing, reprocessing, recycling, and domestic refining of critical minerals.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13817, 'trump', 'issued', true, TIMESTAMPTZ '2017-12-20T00:00:00Z', u,
       'Signed Executive Order 13817 on 2017-12-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13817 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-12-26T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13817 document record, 82 FR 60835',
             'https://www.federalregister.gov/documents/2017/12/26/2017-27899/a-federal-strategy-to-ensure-secure-and-reliable-supplies-of-critical-minerals',
             'Signed December 20, 2017 and published December 26, 2017 at 82 FR 60835. The register''s disposition record for this document carries no revocation or supersession, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-12-26T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 39. Executive Order 13818 - Blocking the Property of Persons Involved in Serious Human Rights Abuse or Corruption
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/12/26/2017-27925/blocking-the-property-of-persons-involved-in-serious-human-rights-abuse-or-corruption';
  us := 'https://www.federalregister.gov/documents/2017/12/26/2017-27925/blocking-the-property-of-persons-involved-in-serious-human-rights-abuse-or-corruption';

  SELECT id INTO m_executive_order_13818
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13818'
   LIMIT 1;

  IF m_executive_order_13818 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13818',
       'Blocking the Property of Persons Involved in Serious Human Rights Abuse or Corruption',
       'Blocking the Property of Persons Involved in Serious Human Rights Abuse or Corruption',
       'Signed 2017-12-20 and published at 82 FR 60839 on 2017-12-26. Declared a national emergency and blocked property of people involved in serious human rights abuse or corruption, and suspended their entry into the United States.',
       NULL, TIMESTAMPTZ '2017-12-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13818", "frCitation": "82 FR 60839", "frDocumentNumber": "2017-27925"}'::jsonb)
    RETURNING id INTO m_executive_order_13818;
  END IF;

  IF m_executive_order_13818 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13818, 'trump', 'issued', true, TIMESTAMPTZ '2017-12-20T00:00:00Z', u,
       'Signed Executive Order 13818 on 2017-12-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13818 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-12-26T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13818 document record, 82 FR 60839',
             'https://www.federalregister.gov/documents/2017/12/26/2017-27925/blocking-the-property-of-persons-involved-in-serious-human-rights-abuse-or-corruption',
             'Signed December 20, 2017 and published December 26, 2017 at 82 FR 60839. The register''s disposition record for this document carries no revocation or supersession, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-12-26T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 40. Executive Order 13819 - Adjustments of Certain Rates of Pay
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/12/27/2017-28160/adjustments-of-certain-rates-of-pay';
  us := 'https://www.federalregister.gov/documents/2017/12/27/2017-28160/adjustments-of-certain-rates-of-pay';

  SELECT id INTO m_executive_order_13819
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13819'
   LIMIT 1;

  IF m_executive_order_13819 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13819',
       'Adjustments of Certain Rates of Pay',
       'Adjustments of Certain Rates of Pay',
       'Signed 2017-12-22 and published at 82 FR 61431 on 2017-12-27. Set the 2018 pay schedules for federal civilian employees, senior officials, and members of the uniformed services, replacing the prior year''s pay order.',
       NULL, TIMESTAMPTZ '2017-12-22T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13819", "frCitation": "82 FR 61431", "frDocumentNumber": "2017-28160"}'::jsonb)
    RETURNING id INTO m_executive_order_13819;
  END IF;

  IF m_executive_order_13819 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13819, 'trump', 'issued', true, TIMESTAMPTZ '2017-12-22T00:00:00Z', u,
       'Signed Executive Order 13819 on 2017-12-22. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13819 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-12-27T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13819 document record, 82 FR 61431',
             'https://www.federalregister.gov/documents/2017/12/27/2017-28160/adjustments-of-certain-rates-of-pay',
             'Signed December 22, 2017 and published December 27, 2017 at 82 FR 61431. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-12-27T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2019-01-01T00:00:00Z',
             'Executive Order 13856 of December 28, 2018, signed by the same President',
             'Federal Register — Executive Order 13856, Adjustments of Certain Rates of Pay, 84 FR 65',
             'https://www.federalregister.gov/documents/2019/01/08/2019-00048/adjustments-of-certain-rates-of-pay',
             'Section 8 of Executive Order 13856 reads: ''Executive Order 13819 of December 22, 2017, is superseded as of the effective dates specified in section 7 of this order.'' Section 7 makes the uniformed services schedule effective January 1, 2019 and the other schedules effective on the first day of the first applicable pay period beginning on or after January 1, 2019. The register''s disposition note on this document records only that it superseded Executive Order 13756. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2019-01-01T00:00:00Z');
    END IF;
  END IF;
END $$
