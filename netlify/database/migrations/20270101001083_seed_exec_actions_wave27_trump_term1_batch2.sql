-- -----------------------------------------------------------------------------
-- Executive Enactment Record - wave 27: Trump Term 1 executive actions, batch 2.
--    Forty first-term executive orders of President Donald J. Trump not
--    previously on file, from Executive Order 13820 through Executive Order 13865,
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
-- takes its column default. Ten routine administrative or out-of-taxonomy orders
-- are filed with no issue row: Executive Orders 13824, 13825, 13829, 13830, 13840, 13843, 13851, 13852, 13854,
-- and 13856.
--
-- Issue rows are guarded by NOT EXISTS on (measure_id, issue_key), as in waves
-- 15 and later, because the unique index was widened to include support_meaning.
--
-- APPEND-ONLY
-- No UPDATE, no DELETE, no ALTER.
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  m_executive_order_13820                  integer;
  m_executive_order_13822                  integer;
  m_executive_order_13823                  integer;
  m_executive_order_13824                  integer;
  m_executive_order_13825                  integer;
  m_executive_order_13826                  integer;
  m_executive_order_13827                  integer;
  m_executive_order_13828                  integer;
  m_executive_order_13829                  integer;
  m_executive_order_13830                  integer;
  m_executive_order_13831                  integer;
  m_executive_order_13832                  integer;
  m_executive_order_13833                  integer;
  m_executive_order_13834                  integer;
  m_executive_order_13835                  integer;
  m_executive_order_13836                  integer;
  m_executive_order_13837                  integer;
  m_executive_order_13838                  integer;
  m_executive_order_13840                  integer;
  m_executive_order_13841                  integer;
  m_executive_order_13842                  integer;
  m_executive_order_13843                  integer;
  m_executive_order_13844                  integer;
  m_executive_order_13845                  integer;
  m_executive_order_13849                  integer;
  m_executive_order_13850                  integer;
  m_executive_order_13851                  integer;
  m_executive_order_13852                  integer;
  m_executive_order_13853                  integer;
  m_executive_order_13854                  integer;
  m_executive_order_13855                  integer;
  m_executive_order_13856                  integer;
  m_executive_order_13857                  integer;
  m_executive_order_13858                  integer;
  m_executive_order_13860                  integer;
  m_executive_order_13861                  integer;
  m_executive_order_13862                  integer;
  m_executive_order_13863                  integer;
  m_executive_order_13864                  integer;
  m_executive_order_13865                  integer;
  pos            integer;
  u              text;
  us             text;
BEGIN

  -- -----------------------------------------------------------------------------
  -- 1. Executive Order 13820 - Termination of Presidential Advisory Commission on Election Integrity
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/01/08/2018-00240/termination-of-presidential-advisory-commission-on-election-integrity';
  us := 'https://www.federalregister.gov/documents/2018/01/08/2018-00240/termination-of-presidential-advisory-commission-on-election-integrity';

  SELECT id INTO m_executive_order_13820
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13820'
   LIMIT 1;

  IF m_executive_order_13820 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13820',
       'Termination of Presidential Advisory Commission on Election Integrity',
       'Termination of Presidential Advisory Commission on Election Integrity',
       'Signed 2018-01-03 and published at 83 FR 969 on 2018-01-08. Revoked Executive Order 13799 and terminated the Presidential Advisory Commission on Election Integrity.',
       NULL, TIMESTAMPTZ '2018-01-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13820", "frCitation": "83 FR 969", "frDocumentNumber": "2018-00240"}'::jsonb)
    RETURNING id INTO m_executive_order_13820;
  END IF;

  IF m_executive_order_13820 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13820 AND issue_key = 'election_integrity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13820, 'election_integrity', true, 'yea_opposes',
         'Section 1 reads: ''Executive Order 13799 of May 11, 2017 (Establishment of Presidential Advisory Commission on Election Integrity), is hereby revoked, and the Presidential Advisory Commission on Election Integrity is accordingly terminated.'' Executive Order 13799 is on file as advancing election integrity, so ending the body it created cuts against that issue.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13820, 'trump', 'issued', true, TIMESTAMPTZ '2018-01-03T00:00:00Z', u,
       'Signed Executive Order 13820 on 2018-01-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13820 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-01-08T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13820 document record, 83 FR 969',
             'https://www.federalregister.gov/documents/2018/01/08/2018-00240/termination-of-presidential-advisory-commission-on-election-integrity',
             'Signed January 3, 2018 and published January 8, 2018 at 83 FR 969. The register''s disposition record for this document reads: ''Revokes: EO 13799, May 11, 2017''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-01-08T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 2. Executive Order 13822 - Supporting Our Veterans During Their Transition From Uniformed Service to Civilian Life
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/01/12/2018-00630/supporting-our-veterans-during-their-transition-from-uniformed-service-to-civilian-life';
  us := 'https://www.federalregister.gov/documents/2018/01/12/2018-00630/supporting-our-veterans-during-their-transition-from-uniformed-service-to-civilian-life';

  SELECT id INTO m_executive_order_13822
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13822'
   LIMIT 1;

  IF m_executive_order_13822 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13822',
       'Supporting Our Veterans During Their Transition From Uniformed Service to Civilian Life',
       'Supporting Our Veterans During Their Transition From Uniformed Service to Civilian Life',
       'Signed 2018-01-09 and published at 83 FR 1513 on 2018-01-12. Directed the Defense, Veterans Affairs and Homeland Security departments to write a Joint Action Plan for seamless access to mental health treatment and suicide prevention resources for service members in the year after discharge, separation or retirement.',
       NULL, TIMESTAMPTZ '2018-01-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13822", "frCitation": "83 FR 1513", "frDocumentNumber": "2018-00630"}'::jsonb)
    RETURNING id INTO m_executive_order_13822;
  END IF;

  IF m_executive_order_13822 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13822 AND issue_key = 'veterans') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13822, 'veterans', true, 'yea_supports',
         'Section 1 states that the government ''must improve mental healthcare and access to suicide prevention resources available to veterans, particularly during the critical 1-year period following the transition from uniformed service to civilian life.'' Section 2(b) orders a Joint Action Plan to provide that access.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13822 AND issue_key = 'health_mental') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13822, 'health_mental', false, 'yea_supports',
         'Section 1 notes that veterans in their first year of separation ''experience suicide rates approximately two times higher than the overall veteran suicide rate'' and says all veterans should have seamless access to mental health care and suicide prevention resources. Section 2(c) asks how reforms improved mental health treatment.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13822, 'trump', 'issued', true, TIMESTAMPTZ '2018-01-09T00:00:00Z', u,
       'Signed Executive Order 13822 on 2018-01-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13822 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-01-12T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13822 document record, 83 FR 1513',
             'https://www.federalregister.gov/documents/2018/01/12/2018-00630/supporting-our-veterans-during-their-transition-from-uniformed-service-to-civilian-life',
             'Signed January 9, 2018 and published January 12, 2018 at 83 FR 1513. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-01-12T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 3. Executive Order 13823 - Protecting America Through Lawful Detention of Terrorists
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/02/02/2018-02261/protecting-america-through-lawful-detention-of-terrorists';
  us := 'https://www.federalregister.gov/documents/2018/02/02/2018-02261/protecting-america-through-lawful-detention-of-terrorists';

  SELECT id INTO m_executive_order_13823
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13823'
   LIMIT 1;

  IF m_executive_order_13823 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13823',
       'Protecting America Through Lawful Detention of Terrorists',
       'Protecting America Through Lawful Detention of Terrorists',
       'Signed 2018-01-30 and published at 83 FR 4831 on 2018-02-02. Revoked the 2009 directive to close the Guantanamo Bay detention facilities, kept detention operations there going, and allowed additional detainees to be transferred there when lawful and necessary.',
       NULL, TIMESTAMPTZ '2018-01-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13823", "frCitation": "83 FR 4831", "frDocumentNumber": "2018-02261"}'::jsonb)
    RETURNING id INTO m_executive_order_13823;
  END IF;

  IF m_executive_order_13823 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13823 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13823, 'strong_defense', true, 'yea_supports',
         'Section 2(a) revokes section 3 of Executive Order 13492, which had ordered the closure of the detention facilities at U.S. Naval Station Guantanamo Bay. Section 2(c) provides that the United States ''may transport additional detainees'' there ''when lawful and necessary to protect the Nation.'' Section 1(b) ties the detentions to the armed conflict with al-Qa''ida, the Taliban and associated forces.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13823, 'trump', 'issued', true, TIMESTAMPTZ '2018-01-30T00:00:00Z', u,
       'Signed Executive Order 13823 on 2018-01-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13823 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-02-02T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13823 document record, 83 FR 4831',
             'https://www.federalregister.gov/documents/2018/02/02/2018-02261/protecting-america-through-lawful-detention-of-terrorists',
             'Signed January 30, 2018 and published February 2, 2018 at 83 FR 4831. The register''s disposition record for this document reads: ''Revokes: EO 13492, January 22, 2009; See: EO 13567, March 7, 2011''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-02-02T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 4. Executive Order 13824 - President's Council on Sports, Fitness, and Nutrition
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/03/02/2018-04414/presidents-council-on-sports-fitness-and-nutrition';
  us := 'https://www.federalregister.gov/documents/2018/03/02/2018-04414/presidents-council-on-sports-fitness-and-nutrition';

  SELECT id INTO m_executive_order_13824
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13824'
   LIMIT 1;

  IF m_executive_order_13824 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13824',
       'President''s Council on Sports, Fitness, and Nutrition',
       'President''s Council on Sports, Fitness, and Nutrition',
       'Signed 2018-02-26 and published at 83 FR 8923 on 2018-03-02. Revoked Executive Order 13545, renamed the council the President''s Council on Sports, Fitness, and Nutrition, and directed the Health and Human Services Secretary to develop a national strategy to expand youth sports participation, physical activity and good nutrition.',
       NULL, TIMESTAMPTZ '2018-02-26T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13824", "frCitation": "83 FR 8923", "frDocumentNumber": "2018-04414"}'::jsonb)
    RETURNING id INTO m_executive_order_13824;
  END IF;

  IF m_executive_order_13824 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13824, 'trump', 'issued', true, TIMESTAMPTZ '2018-02-26T00:00:00Z', u,
       'Signed Executive Order 13824 on 2018-02-26. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13824 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-03-02T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13824 document record, 83 FR 8923',
             'https://www.federalregister.gov/documents/2018/03/02/2018-04414/presidents-council-on-sports-fitness-and-nutrition',
             'Signed February 26, 2018 and published March 2, 2018 at 83 FR 8923. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-03-02T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2025-07-31T00:00:00Z',
             'Executive Order 14327 of July 31, 2025, signed by the same President',
             'Federal Register — Executive Order 13824 document record, disposition notes',
             'https://www.federalregister.gov/documents/2018/03/02/2018-04414/presidents-council-on-sports-fitness-and-nutrition',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 14327, July 31, 2025''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2025-07-31T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 5. Executive Order 13825 - 2018 Amendments to the Manual for Courts-Martial, United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/03/08/2018-04860/2018-amendments-to-the-manual-for-courts-martial-united-states';
  us := 'https://www.federalregister.gov/documents/2018/03/08/2018-04860/2018-amendments-to-the-manual-for-courts-martial-united-states';

  SELECT id INTO m_executive_order_13825
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13825'
   LIMIT 1;

  IF m_executive_order_13825 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13825',
       '2018 Amendments to the Manual for Courts-Martial, United States',
       '2018 Amendments to the Manual for Courts-Martial, United States',
       'Signed 2018-03-01 and published at 83 FR 9889 on 2018-03-08. Prescribed 2018 amendments to the Manual for Courts-Martial and set January 1, 2019 as the effective date for the Military Justice Act of 2016.',
       NULL, TIMESTAMPTZ '2018-03-01T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13825", "frCitation": "83 FR 9889", "frDocumentNumber": "2018-04860"}'::jsonb)
    RETURNING id INTO m_executive_order_13825;
  END IF;

  IF m_executive_order_13825 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13825, 'trump', 'issued', true, TIMESTAMPTZ '2018-03-01T00:00:00Z', u,
       'Signed Executive Order 13825 on 2018-03-01. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13825 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-03-08T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13825 document record, 83 FR 9889',
             'https://www.federalregister.gov/documents/2018/03/08/2018-04860/2018-amendments-to-the-manual-for-courts-martial-united-states',
             'Signed March 1, 2018 and published March 8, 2018 at 83 FR 9889. The register''s disposition record for this document reads: ''See: EO 12473, April 13, 1984''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-03-08T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 6. Executive Order 13826 - Federal Interagency Council on Crime Prevention and Improving Reentry
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/03/12/2018-05113/federal-interagency-council-on-crime-prevention-and-improving-reentry';
  us := 'https://www.federalregister.gov/documents/2018/03/12/2018-05113/federal-interagency-council-on-crime-prevention-and-improving-reentry';

  SELECT id INTO m_executive_order_13826
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13826'
   LIMIT 1;

  IF m_executive_order_13826 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13826',
       'Federal Interagency Council on Crime Prevention and Improving Reentry',
       'Federal Interagency Council on Crime Prevention and Improving Reentry',
       'Signed 2018-03-07 and published at 83 FR 10771 on 2018-03-12. Established the Federal Interagency Council on Crime Prevention and Improving Reentry to coordinate crime prevention and prisoner reentry efforts. The order and council were set to terminate three years after March 7, 2018.',
       NULL, TIMESTAMPTZ '2018-03-07T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13826", "frCitation": "83 FR 10771", "frDocumentNumber": "2018-05113"}'::jsonb)
    RETURNING id INTO m_executive_order_13826;
  END IF;

  IF m_executive_order_13826 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13826 AND issue_key = 'justice_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13826, 'justice_reform', true, 'yea_supports',
         'Section 1 says incarceration''s effectiveness ''can be enhanced through evidence-based rehabilitation programs'' and that these efforts ''will lower recidivism rates, ease incarcerated individuals'' reentry into the community.'' Section 2 makes preventing people from entering or reentering the criminal justice system the council''s policy focus.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13826 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13826, 'tough_on_crime', false, 'yea_supports',
         'Section 1 opens with the statement that the Federal Government ''must reduce crime, enhance public safety, and increase opportunity.'' Section 2 says investigating crimes and prosecuting perpetrators ''must remain the top priority of law enforcement.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13826, 'trump', 'issued', true, TIMESTAMPTZ '2018-03-07T00:00:00Z', u,
       'Signed Executive Order 13826 on 2018-03-07. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13826 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-03-12T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13826 document record, 83 FR 10771',
             'https://www.federalregister.gov/documents/2018/03/12/2018-05113/federal-interagency-council-on-crime-prevention-and-improving-reentry',
             'Signed March 7, 2018 and published March 12, 2018 at 83 FR 10771. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-03-12T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'expired', TIMESTAMPTZ '2021-03-07T00:00:00Z',
             'By the terms of the order itself, section 6',
             'Federal Register — Executive Order 13826 document record, 83 FR 10771',
             'https://www.federalregister.gov/documents/2018/03/12/2018-05113/federal-interagency-council-on-crime-prevention-and-improving-reentry',
             'Section 6 of this order reads: ''This order (with the exceptions of sections 5 and 7) and the Council it establishes shall terminate 3 years after the date of this order.'' The order is dated March 7, 2018, so it lapsed on March 7, 2021. The register carries no later instrument extending it, and its disposition record carries no cross-references. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'expired'
                            AND effective_at = TIMESTAMPTZ '2021-03-07T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 7. Executive Order 13827 - Taking Additional Steps to Address the Situation in Venezuela
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/03/21/2018-05916/taking-additional-steps-to-address-the-situation-in-venezuela';
  us := 'https://www.federalregister.gov/documents/2018/03/21/2018-05916/taking-additional-steps-to-address-the-situation-in-venezuela';

  SELECT id INTO m_executive_order_13827
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13827'
   LIMIT 1;

  IF m_executive_order_13827 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13827',
       'Taking Additional Steps to Address the Situation in Venezuela',
       'Taking Additional Steps to Address the Situation in Venezuela',
       'Signed 2018-03-19 and published at 83 FR 12469 on 2018-03-21. Prohibited U.S. persons from dealing in digital currencies issued by, for, or on behalf of the Government of Venezuela on or after January 9, 2018.',
       NULL, TIMESTAMPTZ '2018-03-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13827", "frCitation": "83 FR 12469", "frDocumentNumber": "2018-05916"}'::jsonb)
    RETURNING id INTO m_executive_order_13827;
  END IF;

  IF m_executive_order_13827 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13827 AND issue_key = 'venezuela_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13827, 'venezuela_policy', true, 'yea_supports',
         'Section 1(a) prohibits all transactions related to, financing for, and dealings in ''any digital currency, digital coin, or digital token, that was issued by, for, or on behalf of the Government of Venezuela on or after January 9, 2018.'' The preamble cites the regime''s attempt to circumvent U.S. sanctions with that currency.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13827, 'trump', 'issued', true, TIMESTAMPTZ '2018-03-19T00:00:00Z', u,
       'Signed Executive Order 13827 on 2018-03-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13827 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-03-21T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13827 document record, 83 FR 12469',
             'https://www.federalregister.gov/documents/2018/03/21/2018-05916/taking-additional-steps-to-address-the-situation-in-venezuela',
             'Signed March 19, 2018 and published March 21, 2018 at 83 FR 12469. The register''s disposition record for this document reads: ''See: EO 13692, March 8, 2015; EO 13808, August 24, 2017; Notice of February 18, 2026 (91 FR 8357)''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-03-21T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 8. Executive Order 13828 - Reducing Poverty in America by Promoting Opportunity and Economic Mobility
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/04/13/2018-07874/reducing-poverty-in-america-by-promoting-opportunity-and-economic-mobility';
  us := 'https://www.federalregister.gov/documents/2018/04/13/2018-07874/reducing-poverty-in-america-by-promoting-opportunity-and-economic-mobility';

  SELECT id INTO m_executive_order_13828
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13828'
   LIMIT 1;

  IF m_executive_order_13828 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13828',
       'Reducing Poverty in America by Promoting Opportunity and Economic Mobility',
       'Reducing Poverty in America by Promoting Opportunity and Economic Mobility',
       'Signed 2018-04-10 and published at 83 FR 15941 on 2018-04-13. Set principles for reforming federal welfare programs, including stronger work requirements, reserving benefits for people with low incomes, consolidating duplicative programs, and more flexibility for states and localities.',
       NULL, TIMESTAMPTZ '2018-04-10T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13828", "frCitation": "83 FR 15941", "frDocumentNumber": "2018-07874"}'::jsonb)
    RETURNING id INTO m_executive_order_13828;
  END IF;

  IF m_executive_order_13828 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13828 AND issue_key = 'safety_net_work_requirements') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13828, 'safety_net_work_requirements', true, 'yea_supports',
         'Section 2(b)(i) lists as a principle of economic mobility: ''Improve employment outcomes and economic independence (including by strengthening existing work requirements for work-capable people and introducing new work requirements when legally permissible).'' Section 2(c) says the government ''must first enforce work requirements that are required by law.''', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13828 AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13828, 'gov_waste', false, 'yea_supports',
         'Section 2(b)(vii) lists ''Reduce wasteful spending by consolidating or eliminating Federal programs that are duplicative or ineffective.'' Section 2(c)(i) says similar workforce programs should be consolidated and ineffective programs eliminated.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13828, 'trump', 'issued', true, TIMESTAMPTZ '2018-04-10T00:00:00Z', u,
       'Signed Executive Order 13828 on 2018-04-10. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13828 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-04-13T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13828 document record, 83 FR 15941',
             'https://www.federalregister.gov/documents/2018/04/13/2018-07874/reducing-poverty-in-america-by-promoting-opportunity-and-economic-mobility',
             'Signed April 10, 2018 and published April 13, 2018 at 83 FR 15941. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-04-13T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-02-24T00:00:00Z',
             'Executive Order 14018 of February 24, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13828 document record, disposition notes',
             'https://www.federalregister.gov/documents/2018/04/13/2018-07874/reducing-poverty-in-america-by-promoting-opportunity-and-economic-mobility',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 14018, February 24, 2021''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-02-24T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 9. Executive Order 13829 - Task Force on the United States Postal System
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/04/18/2018-08272/task-force-on-the-united-states-postal-system';
  us := 'https://www.federalregister.gov/documents/2018/04/18/2018-08272/task-force-on-the-united-states-postal-system';

  SELECT id INTO m_executive_order_13829
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13829'
   LIMIT 1;

  IF m_executive_order_13829 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13829',
       'Task Force on the United States Postal System',
       'Task Force on the United States Postal System',
       'Signed 2018-04-12 and published at 83 FR 17281 on 2018-04-18. Established a Task Force on the United States Postal System, chaired by the Treasury Secretary, to evaluate Postal Service operations and finances and recommend administrative and legislative reforms.',
       NULL, TIMESTAMPTZ '2018-04-12T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13829", "frCitation": "83 FR 17281", "frDocumentNumber": "2018-08272"}'::jsonb)
    RETURNING id INTO m_executive_order_13829;
  END IF;

  IF m_executive_order_13829 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13829, 'trump', 'issued', true, TIMESTAMPTZ '2018-04-12T00:00:00Z', u,
       'Signed Executive Order 13829 on 2018-04-12. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13829 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-04-18T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13829 document record, 83 FR 17281',
             'https://www.federalregister.gov/documents/2018/04/18/2018-08272/task-force-on-the-united-states-postal-system',
             'Signed April 12, 2018 and published April 18, 2018 at 83 FR 17281. The register''s disposition record for this document reads: ''See: EO 13781, March 13, 2017''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-04-18T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 10. Executive Order 13830 - Delegation of Authority To Approve Certain Military Decorations
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/04/25/2018-08883/delegation-of-authority-to-approve-certain-military-decorations';
  us := 'https://www.federalregister.gov/documents/2018/04/25/2018-08883/delegation-of-authority-to-approve-certain-military-decorations';

  SELECT id INTO m_executive_order_13830
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13830'
   LIMIT 1;

  IF m_executive_order_13830 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13830',
       'Delegation of Authority To Approve Certain Military Decorations',
       'Delegation of Authority To Approve Certain Military Decorations',
       'Signed 2018-04-20 and published at 83 FR 18191 on 2018-04-25. Set rules delegating authority to award certain military decorations, including the service crosses, Distinguished Service Medal, Silver Star and Legion of Merit.',
       NULL, TIMESTAMPTZ '2018-04-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13830", "frCitation": "83 FR 18191", "frDocumentNumber": "2018-08883"}'::jsonb)
    RETURNING id INTO m_executive_order_13830;
  END IF;

  IF m_executive_order_13830 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13830, 'trump', 'issued', true, TIMESTAMPTZ '2018-04-20T00:00:00Z', u,
       'Signed Executive Order 13830 on 2018-04-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13830 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-04-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13830 document record, 83 FR 18191',
             'https://www.federalregister.gov/documents/2018/04/25/2018-08883/delegation-of-authority-to-approve-certain-military-decorations',
             'Signed April 20, 2018 and published April 25, 2018 at 83 FR 18191. The register''s disposition record for this document reads: ''Supersedes: 4601, March 1, 1927; EO 9260, October 29, 1942  / See: Proclamation 2714, December 31, 1946 / Amended by: EO 14085, October 3, 2022''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. A later amendment (Amended by: EO 14085, October 3, 2022) changed it but did not revoke it. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-04-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 11. Executive Order 13831 - Establishment of a White House Faith and Opportunity Initiative
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/05/08/2018-09895/establishment-of-a-white-house-faith-and-opportunity-initiative';
  us := 'https://www.federalregister.gov/documents/2018/05/08/2018-09895/establishment-of-a-white-house-faith-and-opportunity-initiative';

  SELECT id INTO m_executive_order_13831
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13831'
   LIMIT 1;

  IF m_executive_order_13831 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13831',
       'Establishment of a White House Faith and Opportunity Initiative',
       'Establishment of a White House Faith and Opportunity Initiative',
       'Signed 2018-05-03 and published at 83 FR 20715 on 2018-05-08. Established the White House Faith and Opportunity Initiative, renamed existing faith-based centers, and revoked Executive Orders 13199 and 13498.',
       NULL, TIMESTAMPTZ '2018-05-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13831", "frCitation": "83 FR 20715", "frDocumentNumber": "2018-09895"}'::jsonb)
    RETURNING id INTO m_executive_order_13831;
  END IF;

  IF m_executive_order_13831 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13831 AND issue_key = 'religious_liberty') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13831, 'religious_liberty', true, 'yea_supports',
         'Section 1 says the executive branch wants faith-based and community organizations, ''to the fullest opportunity permitted by law, to compete on a level playing field'' for federal funding. Section 3 directs the initiative to propose ways to reduce ''burdens on the exercise of religious convictions'' and barriers to faith-based groups taking part in government programs, in line with Executive Order 13798.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13831, 'trump', 'issued', true, TIMESTAMPTZ '2018-05-03T00:00:00Z', u,
       'Signed Executive Order 13831 on 2018-05-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13831 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-05-08T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13831 document record, 83 FR 20715',
             'https://www.federalregister.gov/documents/2018/05/08/2018-09895/establishment-of-a-white-house-faith-and-opportunity-initiative',
             'Signed May 3, 2018 and published May 8, 2018 at 83 FR 20715. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-05-08T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-02-14T00:00:00Z',
             'Executive Order 14015 of February 14, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13831 document record, disposition notes',
             'https://www.federalregister.gov/documents/2018/05/08/2018-09895/establishment-of-a-white-house-faith-and-opportunity-initiative',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 14015, February 14, 2021''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-02-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 12. Executive Order 13832 - Enhancing Noncompetitive Civil Service Appointments of Military Spouses
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/05/14/2018-10403/enhancing-noncompetitive-civil-service-appointments-of-military-spouses';
  us := 'https://www.federalregister.gov/documents/2018/05/14/2018-10403/enhancing-noncompetitive-civil-service-appointments-of-military-spouses';

  SELECT id INTO m_executive_order_13832
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13832'
   LIMIT 1;

  IF m_executive_order_13832 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13832',
       'Enhancing Noncompetitive Civil Service Appointments of Military Spouses',
       'Enhancing Noncompetitive Civil Service Appointments of Military Spouses',
       'Signed 2018-05-09 and published at 83 FR 22343 on 2018-05-14. Directed federal agencies to consider, advertise and report on noncompetitive appointments of military spouses, and asked for recommendations on military spouse license portability.',
       NULL, TIMESTAMPTZ '2018-05-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13832", "frCitation": "83 FR 22343", "frDocumentNumber": "2018-10403"}'::jsonb)
    RETURNING id INTO m_executive_order_13832;
  END IF;

  IF m_executive_order_13832 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13832 AND issue_key = 'military_pay_families') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13832, 'military_pay_families', true, 'yea_supports',
         'Section 2(b) makes it policy ''to enhance employment support for military spouses'' to promote ''the well-being of our military families.'' Section 3(a) tells agencies to indicate in job announcements that they will consider candidates under the military spouse hiring authority, and section 4(b) asks for recommendations on license portability for military spouses.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13832, 'trump', 'issued', true, TIMESTAMPTZ '2018-05-09T00:00:00Z', u,
       'Signed Executive Order 13832 on 2018-05-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13832 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-05-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13832 document record, 83 FR 22343',
             'https://www.federalregister.gov/documents/2018/05/14/2018-10403/enhancing-noncompetitive-civil-service-appointments-of-military-spouses',
             'Signed May 9, 2018 and published May 14, 2018 at 83 FR 22343. The register''s disposition record for this document reads: ''See: EO 14100, June 9, 2023''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-05-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 13. Executive Order 13833 - Enhancing the Effectiveness of Agency Chief Information Officers
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/05/18/2018-10855/enhancing-the-effectiveness-of-agency-chief-information-officers';
  us := 'https://www.federalregister.gov/documents/2018/05/18/2018-10855/enhancing-the-effectiveness-of-agency-chief-information-officers';

  SELECT id INTO m_executive_order_13833
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13833'
   LIMIT 1;

  IF m_executive_order_13833 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13833',
       'Enhancing the Effectiveness of Agency Chief Information Officers',
       'Enhancing the Effectiveness of Agency Chief Information Officers',
       'Signed 2018-05-15 and published at 83 FR 23345 on 2018-05-18. Directed covered agencies to have their Chief Information Officers report directly to the agency head, take part in IT budgeting, and approve component CIO appointments.',
       NULL, TIMESTAMPTZ '2018-05-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13833", "frCitation": "83 FR 23345", "frDocumentNumber": "2018-10855"}'::jsonb)
    RETURNING id INTO m_executive_order_13833;
  END IF;

  IF m_executive_order_13833 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13833 AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13833, 'gov_waste', true, 'yea_supports',
         'Section 1 says CIOs lack visibility into IT resources, ''resulting in duplication, waste, and substandard service delivery,'' and that modern systems would let agencies reduce costs. Section 4 requires the CIO to have a significant role in IT planning, budgeting and oversight.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13833 AND issue_key = 'cybersecurity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13833, 'cybersecurity', false, 'yea_supports',
         'Section 1 says modern IT systems would let agencies ''reduce costs, mitigate cybersecurity risks, and deliver improved services,'' and that stronger CIOs will help agencies ''reduce cybersecurity risks.'' Section 2(a) makes it policy to empower CIOs to ensure agency IT systems are secure.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13833, 'trump', 'issued', true, TIMESTAMPTZ '2018-05-15T00:00:00Z', u,
       'Signed Executive Order 13833 on 2018-05-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13833 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-05-18T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13833 document record, 83 FR 23345',
             'https://www.federalregister.gov/documents/2018/05/18/2018-10855/enhancing-the-effectiveness-of-agency-chief-information-officers',
             'Signed May 15, 2018 and published May 18, 2018 at 83 FR 23345. The register''s disposition record for this document reads: ''See: EO 13781, March 13, 2017; EO 13800, May 11, 2017''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-05-18T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 14. Executive Order 13834 - Efficient Federal Operations
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/05/22/2018-11101/efficient-federal-operations';
  us := 'https://www.federalregister.gov/documents/2018/05/22/2018-11101/efficient-federal-operations';

  SELECT id INTO m_executive_order_13834
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13834'
   LIMIT 1;

  IF m_executive_order_13834 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13834',
       'Efficient Federal Operations',
       'Efficient Federal Operations',
       'Signed 2018-05-17 and published at 83 FR 23771 on 2018-05-22. Revoked Executive Order 13693 and set cost-effective goals for federal agencies on building energy use, renewable energy, water consumption, waste and recycling, and fleet performance.',
       NULL, TIMESTAMPTZ '2018-05-17T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13834", "frCitation": "83 FR 23771", "frDocumentNumber": "2018-11101"}'::jsonb)
    RETURNING id INTO m_executive_order_13834;
  END IF;

  IF m_executive_order_13834 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13834 AND issue_key = 'building_appliance_efficiency') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13834, 'building_appliance_efficiency', true, 'yea_supports',
         'Section 2(a) sets the goal to ''Achieve and maintain annual reductions in building energy use and implement energy efficiency measures that reduce costs.'' Section 2(e) says new construction and major renovations must conform to applicable building energy efficiency requirements.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13834 AND issue_key = 'water') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13834, 'water', false, 'yea_supports',
         'Section 2(c) sets the goal to ''Reduce potable and non-potable water consumption, and comply with stormwater management requirements.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13834, 'trump', 'issued', true, TIMESTAMPTZ '2018-05-17T00:00:00Z', u,
       'Signed Executive Order 13834 on 2018-05-17. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13834 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-05-22T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13834 document record, 83 FR 23771',
             'https://www.federalregister.gov/documents/2018/05/22/2018-11101/efficient-federal-operations',
             'Signed May 17, 2018 and published May 22, 2018 at 83 FR 23771. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-05-22T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-12-08T00:00:00Z',
             'Executive Order 14057 of December 8, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13834 document record, disposition notes',
             'https://www.federalregister.gov/documents/2018/05/22/2018-11101/efficient-federal-operations',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 14057, December 8, 2021''. The same disposition note also reads "Revoked in part by: EO 13990, January 20, 2021", so part of the order had already been revoked before the full revocation. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-12-08T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 15. Executive Order 13835 - Prohibiting Certain Additional Transactions With Respect to Venezuela
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/05/24/2018-11335/prohibiting-certain-additional-transactions-with-respect-to-venezuela';
  us := 'https://www.federalregister.gov/documents/2018/05/24/2018-11335/prohibiting-certain-additional-transactions-with-respect-to-venezuela';

  SELECT id INTO m_executive_order_13835
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13835'
   LIMIT 1;

  IF m_executive_order_13835 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13835',
       'Prohibiting Certain Additional Transactions With Respect to Venezuela',
       'Prohibiting Certain Additional Transactions With Respect to Venezuela',
       'Signed 2018-05-21 and published at 83 FR 24001 on 2018-05-24. Prohibited U.S. persons from buying debt owed to the Government of Venezuela and from dealing in the government''s sale or pledging of equity in entities it majority owns.',
       NULL, TIMESTAMPTZ '2018-05-21T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13835", "frCitation": "83 FR 24001", "frDocumentNumber": "2018-11335"}'::jsonb)
    RETURNING id INTO m_executive_order_13835;
  END IF;

  IF m_executive_order_13835 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13835 AND issue_key = 'venezuela_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13835, 'venezuela_policy', true, 'yea_supports',
         'Section 1(a) prohibits transactions in ''the purchase of any debt owed to the Government of Venezuela,'' debt pledged as collateral, and the sale or pledging of equity in entities the government owns 50 percent or more. The preamble cites endemic economic mismanagement, public corruption and repression of the opposition.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13835, 'trump', 'issued', true, TIMESTAMPTZ '2018-05-21T00:00:00Z', u,
       'Signed Executive Order 13835 on 2018-05-21. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13835 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-05-24T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13835 document record, 83 FR 24001',
             'https://www.federalregister.gov/documents/2018/05/24/2018-11335/prohibiting-certain-additional-transactions-with-respect-to-venezuela',
             'Signed May 21, 2018 and published May 24, 2018 at 83 FR 24001. The register''s disposition record for this document reads: ''See: EO 13692, March 8, 2015; EO 13808, August 24, 2017; EO 13827, March 19, 2018; Notice of February 18, 2026 (91 FR 8357)''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-05-24T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 16. Executive Order 13836 - Developing Efficient, Effective, and Cost- Reducing Approaches To Federal Sector Collective Bargaining
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/06/01/2018-11913/developing-efficient-effective-and-cost--reducing-approaches-to-federal-sector-collective-bargaining';
  us := 'https://www.federalregister.gov/documents/2018/06/01/2018-11913/developing-efficient-effective-and-cost--reducing-approaches-to-federal-sector-collective-bargaining';

  SELECT id INTO m_executive_order_13836
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13836'
   LIMIT 1;

  IF m_executive_order_13836 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13836',
       'Developing Efficient, Effective, and Cost- Reducing Approaches To Federal Sector Collective Bargaining',
       'Developing Efficient, Effective, and Cost- Reducing Approaches To Federal Sector Collective Bargaining',
       'Signed 2018-05-25 and published at 83 FR 25329 on 2018-06-01. Directed federal agencies to seek collective bargaining agreements that preserve management rights, hold employees accountable, and are renegotiated within a year, and created an interagency labor relations working group.',
       NULL, TIMESTAMPTZ '2018-05-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13836", "frCitation": "83 FR 25329", "frDocumentNumber": "2018-11913"}'::jsonb)
    RETURNING id INTO m_executive_order_13836;
  END IF;

  IF m_executive_order_13836 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13836 AND issue_key = 'union_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13836, 'union_rights', true, 'yea_opposes',
         'Section 1(a) says collective bargaining agreements ''often make it harder for agencies to reward high performers, hold low-performers accountable, or flexibly respond to operational needs.'' Section 1(b) says agencies should secure agreements that ''preserve management rights under section 7106(a)'' and not take more than a year to renegotiate.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13836, 'trump', 'issued', true, TIMESTAMPTZ '2018-05-25T00:00:00Z', u,
       'Signed Executive Order 13836 on 2018-05-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13836 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-06-01T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13836 document record, 83 FR 25329',
             'https://www.federalregister.gov/documents/2018/06/01/2018-11913/developing-efficient-effective-and-cost--reducing-approaches-to-federal-sector-collective-bargaining',
             'Signed May 25, 2018 and published June 1, 2018 at 83 FR 25329. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-06-01T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-01-22T00:00:00Z',
             'Executive Order 14003 of January 22, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13836 document record, disposition notes',
             'https://www.federalregister.gov/documents/2018/06/01/2018-11913/developing-efficient-effective-and-cost--reducing-approaches-to-federal-sector-collective-bargaining',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 14003 of January 22, 2021''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-01-22T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 17. Executive Order 13837 - Ensuring Transparency, Accountability, and Efficiency in Taxpayer-Funded Union Time Use
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/06/01/2018-11916/ensuring-transparency-accountability-and-efficiency-in-taxpayer-funded-union-time-use';
  us := 'https://www.federalregister.gov/documents/2018/06/01/2018-11916/ensuring-transparency-accountability-and-efficiency-in-taxpayer-funded-union-time-use';

  SELECT id INTO m_executive_order_13837
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13837'
   LIMIT 1;

  IF m_executive_order_13837 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13837',
       'Ensuring Transparency, Accountability, and Efficiency in Taxpayer-Funded Union Time Use',
       'Ensuring Transparency, Accountability, and Efficiency in Taxpayer-Funded Union Time Use',
       'Signed 2018-05-25 and published at 83 FR 25335 on 2018-06-01. Set limits and reporting rules on taxpayer-funded union time used by federal employees and restricted agency payment of union expenses.',
       NULL, TIMESTAMPTZ '2018-05-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13837", "frCitation": "83 FR 25335", "frDocumentNumber": "2018-11916"}'::jsonb)
    RETURNING id INTO m_executive_order_13837;
  END IF;

  IF m_executive_order_13837 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13837 AND issue_key = 'union_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13837, 'union_rights', true, 'yea_opposes',
         'Section 3(a) says agreements that would push the union time rate above 1 hour ''ordinarily'' should not be considered reasonable, necessary, and in the public interest. Section 1 says no agency should pay for federal labor organizations'' expenses except where required by law, and that employees should spend the clear bulk of duty hours on agency work.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13837, 'trump', 'issued', true, TIMESTAMPTZ '2018-05-25T00:00:00Z', u,
       'Signed Executive Order 13837 on 2018-05-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13837 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-06-01T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13837 document record, 83 FR 25335',
             'https://www.federalregister.gov/documents/2018/06/01/2018-11916/ensuring-transparency-accountability-and-efficiency-in-taxpayer-funded-union-time-use',
             'Signed May 25, 2018 and published June 1, 2018 at 83 FR 25335. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-06-01T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-01-22T00:00:00Z',
             'Executive Order 14003 of January 22, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13837 document record, disposition notes',
             'https://www.federalregister.gov/documents/2018/06/01/2018-11916/ensuring-transparency-accountability-and-efficiency-in-taxpayer-funded-union-time-use',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 14003 of January 22, 2021''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-01-22T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 18. Executive Order 13838 - Exemption From Executive Order 13658 for Recreational Services on Federal Lands
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/06/01/2018-11936/exemption-from-executive-order-13658-for-recreational-services-on-federal-lands';
  us := 'https://www.federalregister.gov/documents/2018/06/01/2018-11936/exemption-from-executive-order-13658-for-recreational-services-on-federal-lands';

  SELECT id INTO m_executive_order_13838
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13838'
   LIMIT 1;

  IF m_executive_order_13838 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13838',
       'Exemption From Executive Order 13658 for Recreational Services on Federal Lands',
       'Exemption From Executive Order 13658 for Recreational Services on Federal Lands',
       'Signed 2018-05-25 and published at 83 FR 25341 on 2018-06-01. Exempted contracts for seasonal recreational services and equipment rental on federal lands from the minimum wage for federal contractors set by Executive Order 13658, while keeping lodging and food services covered.',
       NULL, TIMESTAMPTZ '2018-05-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13838", "frCitation": "83 FR 25341", "frDocumentNumber": "2018-11936"}'::jsonb)
    RETURNING id INTO m_executive_order_13838;
  END IF;

  IF m_executive_order_13838 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13838 AND issue_key = 'minimum_wage') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13838, 'minimum_wage', true, 'yea_opposes',
         'Section 2 amends Executive Order 13658 so that it ''shall not apply to contracts or contract-like instruments entered into with the Federal Government in connection with seasonal recreational services or seasonal recreational equipment rental for the general public on Federal lands.'' Section 3 tells agencies to remove the contract clauses requiring compliance.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13838 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13838, 'econ_workers', false, 'yea_opposes',
         'Section 1 says applying the contractor minimum wage to these contracts does not promote economy and efficiency, and section 2 lists river running, hunting, fishing, horseback riding, camping, mountaineering, recreational ski services and youth camps as seasonal recreational services.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13838, 'trump', 'issued', true, TIMESTAMPTZ '2018-05-25T00:00:00Z', u,
       'Signed Executive Order 13838 on 2018-05-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13838 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-06-01T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13838 document record, 83 FR 25341',
             'https://www.federalregister.gov/documents/2018/06/01/2018-11936/exemption-from-executive-order-13658-for-recreational-services-on-federal-lands',
             'Signed May 25, 2018 and published June 1, 2018 at 83 FR 25341. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-06-01T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-04-27T00:00:00Z',
             'Executive Order 14026 of April 27, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13838 document record, disposition notes',
             'https://www.federalregister.gov/documents/2018/06/01/2018-11936/exemption-from-executive-order-13658-for-recreational-services-on-federal-lands',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 14026, April 27, 2021''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-04-27T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 19. Executive Order 13840 - Ocean Policy To Advance the Economic, Security, and Environmental Interests of the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/06/22/2018-13640/ocean-policy-to-advance-the-economic-security-and-environmental-interests-of-the-united-states';
  us := 'https://www.federalregister.gov/documents/2018/06/22/2018-13640/ocean-policy-to-advance-the-economic-security-and-environmental-interests-of-the-united-states';

  SELECT id INTO m_executive_order_13840
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13840'
   LIMIT 1;

  IF m_executive_order_13840 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13840',
       'Ocean Policy To Advance the Economic, Security, and Environmental Interests of the United States',
       'Ocean Policy To Advance the Economic, Security, and Environmental Interests of the United States',
       'Signed 2018-06-19 and published at 83 FR 29431 on 2018-06-22. Set a federal ocean policy emphasizing economic, security and environmental uses, coordination and regional ocean partnerships, and revoked Executive Order 13547.',
       NULL, TIMESTAMPTZ '2018-06-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13840", "frCitation": "83 FR 29431", "frDocumentNumber": "2018-13640"}'::jsonb)
    RETURNING id INTO m_executive_order_13840;
  END IF;

  IF m_executive_order_13840 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13840, 'trump', 'issued', true, TIMESTAMPTZ '2018-06-19T00:00:00Z', u,
       'Signed Executive Order 13840 on 2018-06-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13840 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-06-22T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13840 document record, 83 FR 29431',
             'https://www.federalregister.gov/documents/2018/06/22/2018-13640/ocean-policy-to-advance-the-economic-security-and-environmental-interests-of-the-united-states',
             'Signed June 19, 2018 and published June 22, 2018 at 83 FR 29431. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-06-22T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 20. Executive Order 13841 - Affording Congress an Opportunity To Address Family Separation
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/06/25/2018-13696/affording-congress-an-opportunity-to-address-family-separation';
  us := 'https://www.federalregister.gov/documents/2018/06/25/2018-13696/affording-congress-an-opportunity-to-address-family-separation';

  SELECT id INTO m_executive_order_13841
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13841'
   LIMIT 1;

  IF m_executive_order_13841 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13841',
       'Affording Congress an Opportunity To Address Family Separation',
       'Affording Congress an Opportunity To Address Family Separation',
       'Signed 2018-06-20 and published at 83 FR 29435 on 2018-06-25. Directed the Homeland Security Secretary to keep detained families together during criminal and immigration proceedings where lawful, asked the Defense Department and other agencies for facilities, and directed the Attorney General to seek modification of the Flores settlement.',
       NULL, TIMESTAMPTZ '2018-06-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13841", "frCitation": "83 FR 29435", "frDocumentNumber": "2018-13696"}'::jsonb)
    RETURNING id INTO m_executive_order_13841;
  END IF;

  IF m_executive_order_13841 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13841 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13841, 'border_security', true, 'yea_supports',
         'Section 1 states the policy ''to rigorously enforce our immigration laws'' and to start proceedings under the improper entry law. Section 3(a) directs the Homeland Security Secretary to maintain custody of alien families during criminal improper entry or immigration proceedings, and section 3(e) seeks a change to the Flores settlement to allow family detention.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13841, 'trump', 'issued', true, TIMESTAMPTZ '2018-06-20T00:00:00Z', u,
       'Signed Executive Order 13841 on 2018-06-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13841 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-06-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13841 document record, 83 FR 29435',
             'https://www.federalregister.gov/documents/2018/06/25/2018-13696/affording-congress-an-opportunity-to-address-family-separation',
             'Signed June 20, 2018 and published June 25, 2018 at 83 FR 29435. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-06-25T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-02-02T00:00:00Z',
             'Executive Order 14011 of February 2, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13841 document record, disposition notes',
             'https://www.federalregister.gov/documents/2018/06/25/2018-13696/affording-congress-an-opportunity-to-address-family-separation',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 14011, February 2, 2021''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-02-02T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 21. Executive Order 13842 - Establishing an Exception to Competitive Examining Rules for Appointment to Certain Positions in the United States Marshals Service, Department of Justice
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/07/13/2018-15195/establishing-an-exception-to-competitive-examining-rules-for-appointment-to-certain-positions-in-the';
  us := 'https://www.federalregister.gov/documents/2018/07/13/2018-15195/establishing-an-exception-to-competitive-examining-rules-for-appointment-to-certain-positions-in-the';

  SELECT id INTO m_executive_order_13842
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13842'
   LIMIT 1;

  IF m_executive_order_13842 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13842',
       'Establishing an Exception to Competitive Examining Rules for Appointment to Certain Positions in the United States Marshals Service, Department of Justice',
       'Establishing an Exception to Competitive Examining Rules for Appointment to Certain Positions in the United States Marshals Service, Department of Justice',
       'Signed 2018-07-10 and published at 83 FR 32753 on 2018-07-13. Placed Deputy U.S. Marshals and Criminal Investigators of the U.S. Marshals Service in Schedule B of the excepted service, with conversion to career appointments after three years.',
       NULL, TIMESTAMPTZ '2018-07-10T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13842", "frCitation": "83 FR 32753", "frDocumentNumber": "2018-15195"}'::jsonb)
    RETURNING id INTO m_executive_order_13842;
  END IF;

  IF m_executive_order_13842 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13842 AND issue_key = 'back_police') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13842, 'back_police', true, 'yea_supports',
         'Section 1(a) says the change would ''enable the USMS to be competitive in recruiting high-quality Deputy U.S. Marshals and Criminal Investigators'' and ''more expeditiously fill vacant positions in line with law enforcement needs,'' and places those positions in Schedule B of the excepted service.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13842, 'trump', 'issued', true, TIMESTAMPTZ '2018-07-10T00:00:00Z', u,
       'Signed Executive Order 13842 on 2018-07-10. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13842 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-07-13T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13842 document record, 83 FR 32753',
             'https://www.federalregister.gov/documents/2018/07/13/2018-15195/establishing-an-exception-to-competitive-examining-rules-for-appointment-to-certain-positions-in-the',
             'Signed July 10, 2018 and published July 13, 2018 at 83 FR 32753. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-07-13T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 22. Executive Order 13843 - Excepting Administrative Law Judges From the Competitive Service
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/07/13/2018-15202/excepting-administrative-law-judges-from-the-competitive-service';
  us := 'https://www.federalregister.gov/documents/2018/07/13/2018-15202/excepting-administrative-law-judges-from-the-competitive-service';

  SELECT id INTO m_executive_order_13843
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13843'
   LIMIT 1;

  IF m_executive_order_13843 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13843',
       'Excepting Administrative Law Judges From the Competitive Service',
       'Excepting Administrative Law Judges From the Competitive Service',
       'Signed 2018-07-10 and published at 83 FR 32755 on 2018-07-13. Placed administrative law judge positions in a new Schedule E of the excepted service, excepting them from competitive examining.',
       NULL, TIMESTAMPTZ '2018-07-10T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13843", "frCitation": "83 FR 32755", "frDocumentNumber": "2018-15202"}'::jsonb)
    RETURNING id INTO m_executive_order_13843;
  END IF;

  IF m_executive_order_13843 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13843, 'trump', 'issued', true, TIMESTAMPTZ '2018-07-10T00:00:00Z', u,
       'Signed Executive Order 13843 on 2018-07-10. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13843 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-07-13T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13843 document record, 83 FR 32755',
             'https://www.federalregister.gov/documents/2018/07/13/2018-15202/excepting-administrative-law-judges-from-the-competitive-service',
             'Signed July 10, 2018 and published July 13, 2018 at 83 FR 32755. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-07-13T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 23. Executive Order 13844 - Establishment of the Task Force on Market Integrity and Consumer Fraud
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/07/16/2018-15299/establishment-of-the-task-force-on-market-integrity-and-consumer-fraud';
  us := 'https://www.federalregister.gov/documents/2018/07/16/2018-15299/establishment-of-the-task-force-on-market-integrity-and-consumer-fraud';

  SELECT id INTO m_executive_order_13844
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13844'
   LIMIT 1;

  IF m_executive_order_13844 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13844',
       'Establishment of the Task Force on Market Integrity and Consumer Fraud',
       'Establishment of the Task Force on Market Integrity and Consumer Fraud',
       'Signed 2018-07-11 and published at 83 FR 33115 on 2018-07-16. Established the Task Force on Market Integrity and Consumer Fraud in the Department of Justice and revoked Executive Order 13519.',
       NULL, TIMESTAMPTZ '2018-07-11T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13844", "frCitation": "83 FR 33115", "frDocumentNumber": "2018-15299"}'::jsonb)
    RETURNING id INTO m_executive_order_13844;
  END IF;

  IF m_executive_order_13844 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13844 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13844, 'tough_on_crime', true, 'yea_supports',
         'The preamble says the order strengthens efforts ''to investigate and prosecute crimes of fraud committed against the U.S. Government or the American people, recover the proceeds of such crimes, and ensure just and effective punishment.'' Section 4(a) lists health care fraud, securities fraud, money laundering and other financial crimes.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13844, 'trump', 'issued', true, TIMESTAMPTZ '2018-07-11T00:00:00Z', u,
       'Signed Executive Order 13844 on 2018-07-11. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13844 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-07-16T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13844 document record, 83 FR 33115',
             'https://www.federalregister.gov/documents/2018/07/16/2018-15299/establishment-of-the-task-force-on-market-integrity-and-consumer-fraud',
             'Signed July 11, 2018 and published July 16, 2018 at 83 FR 33115. The register''s disposition record for this document reads: ''Revokes: EO 13519, November 17, 2009''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-07-16T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 24. Executive Order 13845 - Establishing the President's National Council for the American Worker
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/07/24/2018-15955/establishing-the-presidents-national-council-for-the-american-worker';
  us := 'https://www.federalregister.gov/documents/2018/07/24/2018-15955/establishing-the-presidents-national-council-for-the-american-worker';

  SELECT id INTO m_executive_order_13845
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13845'
   LIMIT 1;

  IF m_executive_order_13845 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13845',
       'Establishing the President''s National Council for the American Worker',
       'Establishing the President''s National Council for the American Worker',
       'Signed 2018-07-19 and published at 83 FR 35099 on 2018-07-24. Established the President''s National Council for the American Worker to develop a national strategy for education and job training.',
       NULL, TIMESTAMPTZ '2018-07-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13845", "frCitation": "83 FR 35099", "frDocumentNumber": "2018-15955"}'::jsonb)
    RETURNING id INTO m_executive_order_13845;
  END IF;

  IF m_executive_order_13845 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13845 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13845, 'econ_workers', true, 'yea_supports',
         'Section 1 says American workers ''need the skills training'' to fill more than 6.7 million unfilled jobs. Section 6(b)(i) directs recommendations for strategies that provide ''evidence-based, affordable education and skills-based training for youth and adults to prepare them for the jobs of today and of the future.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13845, 'trump', 'issued', true, TIMESTAMPTZ '2018-07-19T00:00:00Z', u,
       'Signed Executive Order 13845 on 2018-07-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13845 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-07-24T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13845 document record, 83 FR 35099',
             'https://www.federalregister.gov/documents/2018/07/24/2018-15955/establishing-the-presidents-national-council-for-the-american-worker',
             'Signed July 19, 2018 and published July 24, 2018 at 83 FR 35099. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-07-24T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-04-26T00:00:00Z',
             'Executive Order 14025 of April 26, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13845 document record, disposition notes',
             'https://www.federalregister.gov/documents/2018/07/24/2018-15955/establishing-the-presidents-national-council-for-the-american-worker',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 14025 of April 26, 2021''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-04-26T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 25. Executive Order 13849 - Authorizing the Implementation of Certain Sanctions Set Forth in the Countering America's Adversaries Through Sanctions Act
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/09/21/2018-20816/authorizing-the-implementation-of-certain-sanctions-set-forth-in-the-countering-americas-adversaries';
  us := 'https://www.federalregister.gov/documents/2018/09/21/2018-20816/authorizing-the-implementation-of-certain-sanctions-set-forth-in-the-countering-americas-adversaries';

  SELECT id INTO m_executive_order_13849
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13849'
   LIMIT 1;

  IF m_executive_order_13849 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13849',
       'Authorizing the Implementation of Certain Sanctions Set Forth in the Countering America''s Adversaries Through Sanctions Act',
       'Authorizing the Implementation of Certain Sanctions Set Forth in the Countering America''s Adversaries Through Sanctions Act',
       'Signed 2018-09-20 and published at 83 FR 48195 on 2018-09-21. Directed Treasury and other agencies to implement certain sanctions selected under the Countering America''s Adversaries Through Sanctions Act and the Ukraine Freedom Support Act.',
       NULL, TIMESTAMPTZ '2018-09-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13849", "frCitation": "83 FR 48195", "frDocumentNumber": "2018-20816"}'::jsonb)
    RETURNING id INTO m_executive_order_13849;
  END IF;

  IF m_executive_order_13849 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13849 AND issue_key = 'russia_sanctions') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13849, 'russia_sanctions', true, 'yea_supports',
         'Section 1(a) directs the Treasury Secretary to implement sanctions selected under sections 224(a)(2), 231(a), 232(a) or 233(a) of CAATSA, and section 3 does the same for section 224(a)(3) of CAATSA and the Ukraine Freedom Support Act. The preamble ties the order to the national emergencies declared in Executive Order 13660, which addressed Ukraine, and Executive Order 13694.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13849, 'trump', 'issued', true, TIMESTAMPTZ '2018-09-20T00:00:00Z', u,
       'Signed Executive Order 13849 on 2018-09-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13849 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-09-21T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13849 document record, 83 FR 48195',
             'https://www.federalregister.gov/documents/2018/09/21/2018-20816/authorizing-the-implementation-of-certain-sanctions-set-forth-in-the-countering-americas-adversaries',
             'Signed September 20, 2018 and published September 21, 2018 at 83 FR 48195. The register''s disposition record for this document reads: ''See: EO 13660, March 6, 2014; EO 13694, April 1, 2015; EO 13757, December 28, 2016; Notice of February 18, 2026 (91 FR 8355)''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-09-21T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 26. Executive Order 13850 - Blocking Property of Additional Persons Contributing to the Situation in Venezuela
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/11/02/2018-24254/blocking-property-of-additional-persons-contributing-to-the-situation-in-venezuela';
  us := 'https://www.federalregister.gov/documents/2018/11/02/2018-24254/blocking-property-of-additional-persons-contributing-to-the-situation-in-venezuela';

  SELECT id INTO m_executive_order_13850
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13850'
   LIMIT 1;

  IF m_executive_order_13850 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13850',
       'Blocking Property of Additional Persons Contributing to the Situation in Venezuela',
       'Blocking Property of Additional Persons Contributing to the Situation in Venezuela',
       'Signed 2018-11-01 and published at 83 FR 55243 on 2018-11-02. Blocked property of persons operating in the gold sector of the Venezuelan economy or involved in corruption with the Government of Venezuela.',
       NULL, TIMESTAMPTZ '2018-11-01T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13850", "frCitation": "83 FR 55243", "frDocumentNumber": "2018-24254"}'::jsonb)
    RETURNING id INTO m_executive_order_13850;
  END IF;

  IF m_executive_order_13850 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13850 AND issue_key = 'venezuela_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13850, 'venezuela_policy', true, 'yea_supports',
         'Section 1(a) blocks property of persons determined to operate in the gold sector or another designated sector of the Venezuelan economy, or to be responsible for deceptive practices or corruption involving the Government of Venezuela. The preamble cites actions by the Maduro regime to plunder Venezuela''s wealth.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13850, 'trump', 'issued', true, TIMESTAMPTZ '2018-11-01T00:00:00Z', u,
       'Signed Executive Order 13850 on 2018-11-01. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13850 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-11-02T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13850 document record, 83 FR 55243',
             'https://www.federalregister.gov/documents/2018/11/02/2018-24254/blocking-property-of-additional-persons-contributing-to-the-situation-in-venezuela',
             'Signed November 1, 2018 and published November 2, 2018 at 83 FR 55243. The register''s disposition record for this document reads: ''See: EO 13692 of March 8, 2015; EO 13808, August 34, 2017; EO 13827, March 19, 2018; EO 13835, May 21, 2018 and Proc. 8693, July 24, 2011; EO 14245, March 24, 2025; Notice of February 18, 2026 (91 FR 8357)''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-11-02T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 27. Executive Order 13851 - Blocking Property of Certain Persons Contributing to the Situation in Nicaragua
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/11/29/2018-26156/blocking-property-of-certain-persons-contributing-to-the-situation-in-nicaragua';
  us := 'https://www.federalregister.gov/documents/2018/11/29/2018-26156/blocking-property-of-certain-persons-contributing-to-the-situation-in-nicaragua';

  SELECT id INTO m_executive_order_13851
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13851'
   LIMIT 1;

  IF m_executive_order_13851 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13851',
       'Blocking Property of Certain Persons Contributing to the Situation in Nicaragua',
       'Blocking Property of Certain Persons Contributing to the Situation in Nicaragua',
       'Signed 2018-11-27 and published at 83 FR 61505 on 2018-11-29. Declared a national emergency with respect to Nicaragua and blocked property of persons involved in serious human rights abuse, undermining democratic institutions, or corruption there.',
       NULL, TIMESTAMPTZ '2018-11-27T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13851", "frCitation": "83 FR 61505", "frDocumentNumber": "2018-26156"}'::jsonb)
    RETURNING id INTO m_executive_order_13851;
  END IF;

  IF m_executive_order_13851 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13851, 'trump', 'issued', true, TIMESTAMPTZ '2018-11-27T00:00:00Z', u,
       'Signed Executive Order 13851 on 2018-11-27. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13851 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-11-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13851 document record, 83 FR 61505',
             'https://www.federalregister.gov/documents/2018/11/29/2018-26156/blocking-property-of-certain-persons-contributing-to-the-situation-in-nicaragua',
             'Signed November 27, 2018 and published November 29, 2018 at 83 FR 61505. The register''s disposition record for this document reads: ''See: Proclamation 8693, July 24, 2011; Notice of November 20, 2025; Notice of November 3, 2026 (91 FR 69951) / Amended by: EO 14088 of October 24, 2022''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. A later amendment (Amended by: EO 14088 of October 24, 2022) changed it but did not revoke it. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-11-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 28. Executive Order 13852 - Providing for the Closing of Executive Departments and Agencies of the Federal Government on December 5, 2018
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/12/04/2018-26552/providing-for-the-closing-of-executive-departments-and-agencies-of-the-federal-government-on';
  us := 'https://www.federalregister.gov/documents/2018/12/04/2018-26552/providing-for-the-closing-of-executive-departments-and-agencies-of-the-federal-government-on';

  SELECT id INTO m_executive_order_13852
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13852'
   LIMIT 1;

  IF m_executive_order_13852 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13852',
       'Providing for the Closing of Executive Departments and Agencies of the Federal Government on December 5, 2018',
       'Providing for the Closing of Executive Departments and Agencies of the Federal Government on December 5, 2018',
       'Signed 2018-12-01 and published at 83 FR 62687 on 2018-12-04. Closed federal executive departments and agencies on December 5, 2018, as a mark of respect for former President George Herbert Walker Bush.',
       NULL, TIMESTAMPTZ '2018-12-01T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13852", "frCitation": "83 FR 62687", "frDocumentNumber": "2018-26552"}'::jsonb)
    RETURNING id INTO m_executive_order_13852;
  END IF;

  IF m_executive_order_13852 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13852, 'trump', 'issued', true, TIMESTAMPTZ '2018-12-01T00:00:00Z', u,
       'Signed Executive Order 13852 on 2018-12-01. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13852 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-12-04T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13852 document record, 83 FR 62687',
             'https://www.federalregister.gov/documents/2018/12/04/2018-26552/providing-for-the-closing-of-executive-departments-and-agencies-of-the-federal-government-on',
             'Signed December 1, 2018 and published December 4, 2018 at 83 FR 62687. The register''s disposition record for this document reads: ''See: EO 11582, February 11, 1971''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-12-04T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 29. Executive Order 13853 - Establishing the White House Opportunity and Revitalization Council
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/12/18/2018-27515/establishing-the-white-house-opportunity-and-revitalization-council';
  us := 'https://www.federalregister.gov/documents/2018/12/18/2018-27515/establishing-the-white-house-opportunity-and-revitalization-council';

  SELECT id INTO m_executive_order_13853
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13853'
   LIMIT 1;

  IF m_executive_order_13853 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13853',
       'Establishing the White House Opportunity and Revitalization Council',
       'Establishing the White House Opportunity and Revitalization Council',
       'Signed 2018-12-12 and published at 83 FR 65071 on 2018-12-18. Established the White House Opportunity and Revitalization Council to focus federal investment on economically distressed communities and opportunity zones and reduce burdens on investment there.',
       NULL, TIMESTAMPTZ '2018-12-12T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13853", "frCitation": "83 FR 65071", "frDocumentNumber": "2018-27515"}'::jsonb)
    RETURNING id INTO m_executive_order_13853;
  END IF;

  IF m_executive_order_13853 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13853 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13853, 'gov_regulation', true, 'yea_supports',
         'Section 3(b) directs the council to assess actions agencies can take ''to minimize all regulatory and administrative costs and burdens that discourage public and private investment in urban and economically distressed communities, including qualified opportunity zones.'' Section 3(e)(i) asks it to recommend policies that reduce and streamline those burdens.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13853 AND issue_key = 'econ_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13853, 'econ_growth', false, 'yea_supports',
         'Section 3(d) directs coordination so stakeholders ''can successfully develop strategies for economic growth and revitalization,'' and section 3(a) targets federal investments on urban and economically distressed communities.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13853, 'trump', 'issued', true, TIMESTAMPTZ '2018-12-12T00:00:00Z', u,
       'Signed Executive Order 13853 on 2018-12-12. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13853 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-12-18T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13853 document record, 83 FR 65071',
             'https://www.federalregister.gov/documents/2018/12/18/2018-27515/establishing-the-white-house-opportunity-and-revitalization-council',
             'Signed December 12, 2018 and published December 18, 2018 at 83 FR 65071. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-12-18T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2023-02-16T00:00:00Z',
             'Executive Order 14091 of February 16, 2023, signed by the succeeding President',
             'Federal Register — Executive Order 13853 document record, disposition notes',
             'https://www.federalregister.gov/documents/2018/12/18/2018-27515/establishing-the-white-house-opportunity-and-revitalization-council',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 14091, February 16, 2023''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2023-02-16T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 30. Executive Order 13854 - Providing for the Closing of Executive Departments and Agencies of the Federal Government on December 24, 2018
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/12/21/2018-27945/providing-for-the-closing-of-executive-departments-and-agencies-of-the-federal-government-on';
  us := 'https://www.federalregister.gov/documents/2018/12/21/2018-27945/providing-for-the-closing-of-executive-departments-and-agencies-of-the-federal-government-on';

  SELECT id INTO m_executive_order_13854
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13854'
   LIMIT 1;

  IF m_executive_order_13854 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13854',
       'Providing for the Closing of Executive Departments and Agencies of the Federal Government on December 24, 2018',
       'Providing for the Closing of Executive Departments and Agencies of the Federal Government on December 24, 2018',
       'Signed 2018-12-18 and published at 83 FR 65481 on 2018-12-21. Closed federal executive departments and agencies on December 24, 2018, the day before Christmas, and excused employees from duty.',
       NULL, TIMESTAMPTZ '2018-12-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13854", "frCitation": "83 FR 65481", "frDocumentNumber": "2018-27945"}'::jsonb)
    RETURNING id INTO m_executive_order_13854;
  END IF;

  IF m_executive_order_13854 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13854, 'trump', 'issued', true, TIMESTAMPTZ '2018-12-18T00:00:00Z', u,
       'Signed Executive Order 13854 on 2018-12-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13854 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-12-21T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13854 document record, 83 FR 65481',
             'https://www.federalregister.gov/documents/2018/12/21/2018-27945/providing-for-the-closing-of-executive-departments-and-agencies-of-the-federal-government-on',
             'Signed December 18, 2018 and published December 21, 2018 at 83 FR 65481. The register''s disposition record for this document reads: ''See: EO 11582, February 11, 1971''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-12-21T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 31. Executive Order 13855 - Promoting Active Management of America's Forests, Rangelands, and Other Federal Lands To Improve Conditions and Reduce Wildfire Risk
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/01/07/2019-00014/promoting-active-management-of-americas-forests-rangelands-and-other-federal-lands-to-improve';
  us := 'https://www.federalregister.gov/documents/2019/01/07/2019-00014/promoting-active-management-of-americas-forests-rangelands-and-other-federal-lands-to-improve';

  SELECT id INTO m_executive_order_13855
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13855'
   LIMIT 1;

  IF m_executive_order_13855 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13855',
       'Promoting Active Management of America''s Forests, Rangelands, and Other Federal Lands To Improve Conditions and Reduce Wildfire Risk',
       'Promoting Active Management of America''s Forests, Rangelands, and Other Federal Lands To Improve Conditions and Reduce Wildfire Risk',
       'Signed 2018-12-21 and published at 84 FR 45 on 2019-01-07. Directed the Interior and Agriculture departments to set goals for fuel reduction, forest health treatments and timber sales, and to streamline environmental review of forest management projects to reduce wildfire risk.',
       NULL, TIMESTAMPTZ '2018-12-21T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13855", "frCitation": "84 FR 45", "frDocumentNumber": "2019-00014"}'::jsonb)
    RETURNING id INTO m_executive_order_13855;
  END IF;

  IF m_executive_order_13855 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13855 AND issue_key = 'disaster_resilience') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13855, 'disaster_resilience', true, 'yea_supports',
         'Section 1 says active management is needed because dense trees and undergrowth have been ''fueling catastrophic wildfires.'' Section 2 sets 2019 objectives such as treating 3.5 million acres of Forest Service lands to reduce fuel load, using prescribed burns and mechanical thinning.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13855 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13855, 'permitting_reform', false, 'yea_supports',
         'Section 3(b) directs the Secretaries to streamline processes by using ''all applicable categorical exclusions'' under NEPA, ''developing and using new categorical exclusions,'' and reducing the time for Endangered Species Act consultation.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13855 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13855, 'rural_ag', false, 'yea_supports',
         'Section 1(c) says actions should ''benefit rural economies through encouraging utilization of the by-products of forest restoration.'' Section 2 sets timber sale objectives of 600 million board feet for Interior and at least 3.8 billion board feet for Agriculture.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13855, 'trump', 'issued', true, TIMESTAMPTZ '2018-12-21T00:00:00Z', u,
       'Signed Executive Order 13855 on 2018-12-21. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13855 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-01-07T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13855 document record, 84 FR 45',
             'https://www.federalregister.gov/documents/2019/01/07/2019-00014/promoting-active-management-of-americas-forests-rangelands-and-other-federal-lands-to-improve',
             'Signed December 21, 2018 and published January 7, 2019 at 84 FR 45. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-01-07T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 32. Executive Order 13856 - Adjustments of Certain Rates of Pay
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/01/08/2019-00048/adjustments-of-certain-rates-of-pay';
  us := 'https://www.federalregister.gov/documents/2019/01/08/2019-00048/adjustments-of-certain-rates-of-pay';

  SELECT id INTO m_executive_order_13856
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13856'
   LIMIT 1;

  IF m_executive_order_13856 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13856',
       'Adjustments of Certain Rates of Pay',
       'Adjustments of Certain Rates of Pay',
       'Signed 2018-12-28 and published at 84 FR 65 on 2019-01-08. Set the 2019 pay schedules for federal civilian employees, the uniformed services and other federal pay systems, superseding Executive Order 13819.',
       NULL, TIMESTAMPTZ '2018-12-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13856", "frCitation": "84 FR 65", "frDocumentNumber": "2019-00048"}'::jsonb)
    RETURNING id INTO m_executive_order_13856;
  END IF;

  IF m_executive_order_13856 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13856, 'trump', 'issued', true, TIMESTAMPTZ '2018-12-28T00:00:00Z', u,
       'Signed Executive Order 13856 on 2018-12-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13856 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-01-08T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13856 document record, 84 FR 65',
             'https://www.federalregister.gov/documents/2019/01/08/2019-00048/adjustments-of-certain-rates-of-pay',
             'Signed December 28, 2018 and published January 8, 2019 at 84 FR 65. The register''s disposition record for this document reads: ''Supersedes: EO 13819, December 22, 2017''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-01-08T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 33. Executive Order 13857 - Taking Additional Steps To Address the National Emergency With Respect to Venezuela
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/01/30/2019-00615/taking-additional-steps-to-address-the-national-emergency-with-respect-to-venezuela';
  us := 'https://www.federalregister.gov/documents/2019/01/30/2019-00615/taking-additional-steps-to-address-the-national-emergency-with-respect-to-venezuela';

  SELECT id INTO m_executive_order_13857
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13857'
   LIMIT 1;

  IF m_executive_order_13857 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13857',
       'Taking Additional Steps To Address the National Emergency With Respect to Venezuela',
       'Taking Additional Steps To Address the National Emergency With Respect to Venezuela',
       'Signed 2019-01-25 and published at 84 FR 509 on 2019-01-30. Amended earlier Venezuela sanctions orders to define the Government of Venezuela to include persons acting for or on behalf of the Maduro regime.',
       NULL, TIMESTAMPTZ '2019-01-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13857", "frCitation": "84 FR 509", "frDocumentNumber": "2019-00615"}'::jsonb)
    RETURNING id INTO m_executive_order_13857;
  END IF;

  IF m_executive_order_13857 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13857 AND issue_key = 'venezuela_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13857, 'venezuela_policy', true, 'yea_supports',
         'Section 1(a) amends five earlier Venezuela orders so that ''Government of Venezuela'' includes the Central Bank of Venezuela and PDVSA and ''any person who has acted or purported to act directly or indirectly for or on behalf of, any of the foregoing, including as a member of the Maduro regime.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13857, 'trump', 'issued', true, TIMESTAMPTZ '2019-01-25T00:00:00Z', u,
       'Signed Executive Order 13857 on 2019-01-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13857 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-01-30T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13857 document record, 84 FR 509',
             'https://www.federalregister.gov/documents/2019/01/30/2019-00615/taking-additional-steps-to-address-the-national-emergency-with-respect-to-venezuela',
             'Signed January 25, 2019 and published January 30, 2019 at 84 FR 509. The register''s disposition record for this document reads: ''See: EO 13692, March 8, 2015; EO 13808, August 24, 2017; EO 13827, March 19, 2018; EO 13835, May 21, 2018; EO 13850, November 1, 2018''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-01-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 34. Executive Order 13858 - Strengthening Buy-American Preferences for Infrastructure Projects
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/02/05/2019-01426/strengthening-buy-american-preferences-for-infrastructure-projects';
  us := 'https://www.federalregister.gov/documents/2019/02/05/2019-01426/strengthening-buy-american-preferences-for-infrastructure-projects';

  SELECT id INTO m_executive_order_13858
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13858'
   LIMIT 1;

  IF m_executive_order_13858 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13858',
       'Strengthening Buy-American Preferences for Infrastructure Projects',
       'Strengthening Buy-American Preferences for Infrastructure Projects',
       'Signed 2019-01-31 and published at 84 FR 2039 on 2019-02-05. Directed agencies administering infrastructure financial assistance programs to encourage the use of American iron, steel, aluminum, cement and other manufactured products, and amended Executive Order 13788.',
       NULL, TIMESTAMPTZ '2019-01-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13858", "frCitation": "84 FR 2039", "frDocumentNumber": "2019-01426"}'::jsonb)
    RETURNING id INTO m_executive_order_13858;
  END IF;

  IF m_executive_order_13858 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13858 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13858, 'econ_trade', true, 'yea_supports',
         'Section 1 restates the policy of Executive Order 13788 ''to maximize, as the law allows, the use of goods, products, and materials produced in the United States.'' Section 3(a) tells agencies to encourage recipients of federal financial assistance for infrastructure to use American iron, aluminum, steel, cement and other manufactured products to the greatest extent practicable.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13858, 'trump', 'issued', true, TIMESTAMPTZ '2019-01-31T00:00:00Z', u,
       'Signed Executive Order 13858 on 2019-01-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13858 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-02-05T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13858 document record, 84 FR 2039',
             'https://www.federalregister.gov/documents/2019/02/05/2019-01426/strengthening-buy-american-preferences-for-infrastructure-projects',
             'Signed January 31, 2019 and published February 5, 2019 at 84 FR 2039. The disposition note on the register''s own record for this document reads: "Amends: EO 13788, April 18, 2017; Partially revoked by: EO 14006, January 25, 2021." Executive Order 14006 revoked this order only in part, so the order otherwise stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-02-05T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 35. Executive Order 13860 - Supporting the Transition of Active Duty Service Members and Military Veterans Into the Merchant Marine
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/03/07/2019-04298/supporting-the-transition-of-active-duty-service-members-and-military-veterans-into-the-merchant';
  us := 'https://www.federalregister.gov/documents/2019/03/07/2019-04298/supporting-the-transition-of-active-duty-service-members-and-military-veterans-into-the-merchant';

  SELECT id INTO m_executive_order_13860
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13860'
   LIMIT 1;

  IF m_executive_order_13860 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13860',
       'Supporting the Transition of Active Duty Service Members and Military Veterans Into the Merchant Marine',
       'Supporting the Transition of Active Duty Service Members and Military Veterans Into the Merchant Marine',
       'Signed 2019-03-04 and published at 84 FR 8407 on 2019-03-07. Directed the military services to credit military training toward merchant mariner credentials and support credentialing costs for active duty service members and veterans.',
       NULL, TIMESTAMPTZ '2019-03-04T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13860", "frCitation": "84 FR 8407", "frDocumentNumber": "2019-04298"}'::jsonb)
    RETURNING id INTO m_executive_order_13860;
  END IF;

  IF m_executive_order_13860 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13860 AND issue_key = 'veterans') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13860, 'veterans', true, 'yea_supports',
         'Section 1 makes it policy that service members ''receive appropriate credit for their military training and experience'' toward merchant mariner credentialing, and says this will ''provide meaningful, well-paying jobs to United States veterans.'' Section 3 directs fee waivers or payment of fees and TWIC cards.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13860 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13860, 'strong_defense', false, 'yea_supports',
         'Section 1 says a robust merchant marine is vital to national security and that credentialed mariners ''are critical for strategic defensive and offensive military sealift operations,'' noting the need to retain the ability to project and sustain forces globally.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13860, 'trump', 'issued', true, TIMESTAMPTZ '2019-03-04T00:00:00Z', u,
       'Signed Executive Order 13860 on 2019-03-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13860 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-03-07T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13860 document record, 84 FR 8407',
             'https://www.federalregister.gov/documents/2019/03/07/2019-04298/supporting-the-transition-of-active-duty-service-members-and-military-veterans-into-the-merchant',
             'Signed March 4, 2019 and published March 7, 2019 at 84 FR 8407. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-03-07T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 36. Executive Order 13861 - National Roadmap to Empower Veterans and End Suicide
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/03/08/2019-04437/national-roadmap-to-empower-veterans-and-end-suicide';
  us := 'https://www.federalregister.gov/documents/2019/03/08/2019-04437/national-roadmap-to-empower-veterans-and-end-suicide';

  SELECT id INTO m_executive_order_13861
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13861'
   LIMIT 1;

  IF m_executive_order_13861 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13861',
       'National Roadmap to Empower Veterans and End Suicide',
       'National Roadmap to Empower Veterans and End Suicide',
       'Signed 2019-03-05 and published at 84 FR 8585 on 2019-03-08. Established a task force to develop the PREVENTS roadmap to empower veterans and end veteran suicide, including a legislative proposal for community grants.',
       NULL, TIMESTAMPTZ '2019-03-05T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13861", "frCitation": "84 FR 8585", "frDocumentNumber": "2019-04437"}'::jsonb)
    RETURNING id INTO m_executive_order_13861;
  END IF;

  IF m_executive_order_13861 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13861 AND issue_key = 'veterans') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13861, 'veterans', true, 'yea_supports',
         'Section 2 makes it policy ''to end veteran suicide through the development of a comprehensive plan to empower veterans and end suicide.'' Section 6 calls for a legislative proposal for grants to local communities to coordinate services for veterans.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13861 AND issue_key = 'health_mental') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13861, 'health_mental', false, 'yea_supports',
         'Section 1 calls suicide prevention a public health effort and says ''suicide is preventable.'' Section 5 directs the roadmap to prioritize related research and improve veterans'' overall quality of life.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13861, 'trump', 'issued', true, TIMESTAMPTZ '2019-03-05T00:00:00Z', u,
       'Signed Executive Order 13861 on 2019-03-05. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13861 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-03-08T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13861 document record, 84 FR 8585',
             'https://www.federalregister.gov/documents/2019/03/08/2019-04437/national-roadmap-to-empower-veterans-and-end-suicide',
             'Signed March 5, 2019 and published March 8, 2019 at 84 FR 8585. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-03-08T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 37. Executive Order 13862 - Revocation of Reporting Requirement
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/03/11/2019-04595/revocation-of-reporting-requirement';
  us := 'https://www.federalregister.gov/documents/2019/03/11/2019-04595/revocation-of-reporting-requirement';

  SELECT id INTO m_executive_order_13862
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13862'
   LIMIT 1;

  IF m_executive_order_13862 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13862',
       'Revocation of Reporting Requirement',
       'Revocation of Reporting Requirement',
       'Signed 2019-03-06 and published at 84 FR 8789 on 2019-03-11. Revoked section 3 of Executive Order 13732, which required an annual unclassified summary of strikes against terrorist targets outside areas of active hostilities and resulting deaths.',
       NULL, TIMESTAMPTZ '2019-03-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13862", "frCitation": "84 FR 8789", "frDocumentNumber": "2019-04595"}'::jsonb)
    RETURNING id INTO m_executive_order_13862;
  END IF;

  IF m_executive_order_13862 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13862 AND issue_key = 'gov_transparency') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13862, 'gov_transparency', true, 'yea_opposes',
         'Section 2 reads: ''Section 3 of Executive Order 13732 is hereby revoked.'' Section 1(a) describes that section as requiring release, each year, of ''an unclassified summary of the number of strikes undertaken by the United States Government against terrorist targets outside areas of active hostilities, as well as assessments of combatant and non-combatant deaths.''', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13862, 'trump', 'issued', true, TIMESTAMPTZ '2019-03-06T00:00:00Z', u,
       'Signed Executive Order 13862 on 2019-03-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13862 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-03-11T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13862 document record, 84 FR 8789',
             'https://www.federalregister.gov/documents/2019/03/11/2019-04595/revocation-of-reporting-requirement',
             'Signed March 6, 2019 and published March 11, 2019 at 84 FR 8789. The register''s disposition record for this document reads: ''Amends: EO 13732, July 1, 2016''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-03-11T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 38. Executive Order 13863 - Taking Additional Steps to Address the National Emergency With Respect to Significant Transnational Criminal Organizations
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/03/19/2019-05370/taking-additional-steps-to-address-the-national-emergency-with-respect-to-significant-transnational';
  us := 'https://www.federalregister.gov/documents/2019/03/19/2019-05370/taking-additional-steps-to-address-the-national-emergency-with-respect-to-significant-transnational';

  SELECT id INTO m_executive_order_13863
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13863'
   LIMIT 1;

  IF m_executive_order_13863 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13863',
       'Taking Additional Steps to Address the National Emergency With Respect to Significant Transnational Criminal Organizations',
       'Taking Additional Steps to Address the National Emergency With Respect to Significant Transnational Criminal Organizations',
       'Signed 2019-03-15 and published at 84 FR 10255 on 2019-03-19. Amended Executive Order 13581 to broaden the definition of significant transnational criminal organization.',
       NULL, TIMESTAMPTZ '2019-03-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13863", "frCitation": "84 FR 10255", "frDocumentNumber": "2019-05370"}'::jsonb)
    RETURNING id INTO m_executive_order_13863;
  END IF;

  IF m_executive_order_13863 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13863 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13863, 'tough_on_crime', true, 'yea_supports',
         'Section 1 rewrites the definition so that a significant transnational criminal organization is a group including one or more foreign persons that engages in ''an ongoing pattern of serious criminal activity'' across borders and threatens U.S. national security, foreign policy or economy. The preamble cites violence and abuse by these organizations.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13863, 'trump', 'issued', true, TIMESTAMPTZ '2019-03-15T00:00:00Z', u,
       'Signed Executive Order 13863 on 2019-03-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13863 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-03-19T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13863 document record, 84 FR 10255',
             'https://www.federalregister.gov/documents/2019/03/19/2019-05370/taking-additional-steps-to-address-the-national-emergency-with-respect-to-significant-transnational',
             'Signed March 15, 2019 and published March 19, 2019 at 84 FR 10255. The register''s disposition record for this document reads: ''Amends: EO 13581, July 24, 2011 / See: Notice of July 21, 2025; Notice of July 13, 2026 (91 FR 44727)''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-03-19T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 39. Executive Order 13864 - Improving Free Inquiry, Transparency, and Accountability at Colleges and Universities
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/03/26/2019-05934/improving-free-inquiry-transparency-and-accountability-at-colleges-and-universities';
  us := 'https://www.federalregister.gov/documents/2019/03/26/2019-05934/improving-free-inquiry-transparency-and-accountability-at-colleges-and-universities';

  SELECT id INTO m_executive_order_13864
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13864'
   LIMIT 1;

  IF m_executive_order_13864 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13864',
       'Improving Free Inquiry, Transparency, and Accountability at Colleges and Universities',
       'Improving Free Inquiry, Transparency, and Accountability at Colleges and Universities',
       'Signed 2019-03-21 and published at 84 FR 11401 on 2019-03-26. Directed agencies to promote free inquiry at colleges receiving federal grants, expanded College Scorecard outcome data, and ordered reports on student loan risk sharing and default collections.',
       NULL, TIMESTAMPTZ '2019-03-21T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13864", "frCitation": "84 FR 11401", "frDocumentNumber": "2019-05934"}'::jsonb)
    RETURNING id INTO m_executive_order_13864;
  END IF;

  IF m_executive_order_13864 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13864 AND issue_key = 'free_speech') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13864, 'free_speech', true, 'yea_supports',
         'Section 2(a) makes it policy to encourage institutions to foster environments that promote ''open, intellectually engaging, and diverse debate,'' including First Amendment compliance. Section 3(a) directs covered agencies to ensure institutions receiving federal research or education grants promote free inquiry.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13864 AND issue_key = 'edu_college_cost') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13864, 'edu_college_cost', false, 'yea_supports',
         'Section 1 says the financial burden of higher education ''is also a national problem that needs immediate attention.'' Section 4 expands the College Scorecard with program-level earnings and debt data, and section 2(e) aims to help students complete degrees faster and at lower cost.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13864, 'trump', 'issued', true, TIMESTAMPTZ '2019-03-21T00:00:00Z', u,
       'Signed Executive Order 13864 on 2019-03-21. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13864 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-03-26T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13864 document record, 84 FR 11401',
             'https://www.federalregister.gov/documents/2019/03/26/2019-05934/improving-free-inquiry-transparency-and-accountability-at-colleges-and-universities',
             'Signed March 21, 2019 and published March 26, 2019 at 84 FR 11401. The register''s disposition record for this document reads: ''See: EO 13845, July 19, 2018''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-03-26T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 40. Executive Order 13865 - Coordinating National Resilience to Electromagnetic Pulses
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/03/29/2019-06325/coordinating-national-resilience-to-electromagnetic-pulses';
  us := 'https://www.federalregister.gov/documents/2019/03/29/2019-06325/coordinating-national-resilience-to-electromagnetic-pulses';

  SELECT id INTO m_executive_order_13865
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13865'
   LIMIT 1;

  IF m_executive_order_13865 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13865',
       'Coordinating National Resilience to Electromagnetic Pulses',
       'Coordinating National Resilience to Electromagnetic Pulses',
       'Signed 2019-03-26 and published at 84 FR 12041 on 2019-03-29. Set national policy and coordination for preparing for and recovering from electromagnetic pulses that could damage critical infrastructure.',
       NULL, TIMESTAMPTZ '2019-03-26T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13865", "frCitation": "84 FR 12041", "frDocumentNumber": "2019-06325"}'::jsonb)
    RETURNING id INTO m_executive_order_13865;
  END IF;

  IF m_executive_order_13865 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13865 AND issue_key = 'cybersecurity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13865, 'cybersecurity', true, 'yea_supports',
         'Section 1 says an EMP can disrupt critical infrastructure systems. Section 3(a) makes it policy ''to prepare for the effects of EMPs through targeted approaches that coordinate whole-of-government activities and encourage private-sector engagement,'' including protecting against and recovering from an EMP.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13865 AND issue_key = 'grid_reliability') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13865, 'grid_reliability', false, 'yea_supports',
         'Section 3(a) says the government shall engage in risk-informed planning and prioritize research to address the needs of critical infrastructure stakeholders. Section 2 defines critical infrastructure to include systems whose loss would debilitate security or national economic security.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13865, 'trump', 'issued', true, TIMESTAMPTZ '2019-03-26T00:00:00Z', u,
       'Signed Executive Order 13865 on 2019-03-26. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13865 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-03-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13865 document record, 84 FR 12041',
             'https://www.federalregister.gov/documents/2019/03/29/2019-06325/coordinating-national-resilience-to-electromagnetic-pulses',
             'Signed March 26, 2019 and published March 29, 2019 at 84 FR 12041. The register''s disposition record for this document reads: ''See: EO 13800, May 11, 2017''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-03-29T00:00:00Z');
    END IF;
  END IF;
END $$
