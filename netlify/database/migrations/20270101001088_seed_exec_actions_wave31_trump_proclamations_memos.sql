-- -----------------------------------------------------------------------------
-- Executive Enactment Record - wave 31: Trump policy proclamations and memoranda.
--    168 presidential proclamations and memoranda of President Donald J.
--    Trump not previously on file, from both terms: 107 proclamations and
--    61 presidential memoranda. Ceremonial observances, routine annual
--    trade-preference proclamations, individual pardons and routine delegations
--    of authority are left out on purpose.
-- -----------------------------------------------------------------------------
-- Rolls forward from seed wave 30. Changes NO schema and edits
-- no applied migration: it inserts into vr_measures, vr_measure_issues,
-- vr_positions and vr_exec_action_status only, every insert is guarded, and
-- re-applying is a no-op.
--
-- Curated source of truth: db/exec-action-seed.json. scripts/test-exec-seed.mjs
-- reads every listed wave together and asserts that every citation, date and
-- issue key in that file appears in one of them.
--
-- Numbers, signing dates, publication dates, citations and URLs are the Federal
-- Register document records. The register leaves disposition notes empty for
-- proclamations and memoranda, so a later revocation is recorded as superseded
-- and cites the later Federal Register document that revoked or ended it.
--
-- Issue mappings carry no weight. An action either maps to a canonical issue with
-- a direction or is left unmapped. The weight column is not written here, so it
-- takes its column default.
--
-- Issue rows are guarded by NOT EXISTS on (measure_id, issue_key), as in waves
-- 15 and later, because the unique index was widened to include support_meaning.
--
-- APPEND-ONLY
-- No UPDATE, no DELETE, no ALTER.
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  m_proclamation_9645                             integer;
  m_proclamation_9681                             integer;
  m_proclamation_9682                             integer;
  m_proclamation_9683                             integer;
  m_proclamation_9693                             integer;
  m_proclamation_9694                             integer;
  m_proclamation_9704                             integer;
  m_proclamation_9705                             integer;
  m_proclamation_9710                             integer;
  m_proclamation_9711                             integer;
  m_proclamation_9723                             integer;
  m_proclamation_9739                             integer;
  m_proclamation_9740                             integer;
  m_proclamation_9758                             integer;
  m_proclamation_9759                             integer;
  m_proclamation_9772                             integer;
  m_proclamation_9776                             integer;
  m_proclamation_9777                             integer;
  m_proclamation_9811                             integer;
  m_proclamation_9822                             integer;
  m_proclamation_9842                             integer;
  m_proclamation_9852                             integer;
  m_proclamation_9880                             integer;
  m_proclamation_9886                             integer;
  m_proclamation_9888                             integer;
  m_proclamation_9893                             integer;
  m_proclamation_9894                             integer;
  m_proclamation_9931                             integer;
  m_proclamation_9932                             integer;
  m_proclamation_9945                             integer;
  m_proclamation_9979                             integer;
  m_proclamation_9980                             integer;
  m_proclamation_9983                             integer;
  m_proclamation_9984                             integer;
  m_proclamation_9992                             integer;
  m_proclamation_9993                             integer;
  m_proclamation_9994                             integer;
  m_proclamation_9996                             integer;
  m_proclamation_10014                            integer;
  m_proclamation_10041                            integer;
  m_proclamation_10042                            integer;
  m_proclamation_10043                            integer;
  m_proclamation_10049                            integer;
  m_proclamation_10052                            integer;
  m_proclamation_10053                            integer;
  m_proclamation_10054                            integer;
  m_proclamation_10060                            integer;
  m_proclamation_10064                            integer;
  m_proclamation_10101                            integer;
  m_proclamation_10106                            integer;
  m_proclamation_10126                            integer;
  m_proclamation_10131                            integer;
  m_proclamation_10133                            integer;
  m_proclamation_10138                            integer;
  m_proclamation_10139                            integer;
  m_proclamation_10887                            integer;
  m_proclamation_10895                            integer;
  m_proclamation_10908                            integer;
  m_proclamation_10914                            integer;
  m_proclamation_10918                            integer;
  m_proclamation_10925                            integer;
  m_proclamation_10935                            integer;
  m_proclamation_10947                            integer;
  m_proclamation_10948                            integer;
  m_proclamation_10956                            integer;
  m_proclamation_10957                            integer;
  m_proclamation_10958                            integer;
  m_proclamation_10959                            integer;
  m_proclamation_10962                            integer;
  m_proclamation_10973                            integer;
  m_proclamation_10976                            integer;
  m_proclamation_10984                            integer;
  m_proclamation_10987                            integer;
  m_proclamation_10989                            integer;
  m_proclamation_10993                            integer;
  m_proclamation_10998                            integer;
  m_proclamation_10999                            integer;
  m_proclamation_11000                            integer;
  m_proclamation_11001                            integer;
  m_proclamation_11002                            integer;
  m_proclamation_11009                            integer;
  m_proclamation_11014                            integer;
  m_proclamation_11021                            integer;
  m_proclamation_11032                            integer;
  m_proclamation_11035                            integer;
  m_proclamation_11040                            integer;
  m_proclamation_11044                            integer;
  m_proclamation_11045                            integer;
  m_proclamation_11046                            integer;
  m_proclamation_11047                            integer;
  m_proclamation_11048                            integer;
  m_proclamation_11051                            integer;
  m_proclamation_11052                            integer;
  m_proclamation_11055                            integer;
  m_proclamation_11056                            integer;
  m_proclamation_11059                            integer;
  m_proclamation_11061                            integer;
  m_proclamation_11062                            integer;
  m_proclamation_11063                            integer;
  m_proclamation_11064                            integer;
  m_proclamation_11065                            integer;
  m_proclamation_11069                            integer;
  m_proclamation_11074                            integer;
  m_proclamation_11076                            integer;
  m_proclamation_11077                            integer;
  m_proclamation_11079                            integer;
  m_proclamation_11080                            integer;
  m_presidential_memorandum_82_fr_8495            integer;
  m_presidential_memorandum_82_fr_8659            integer;
  m_presidential_memorandum_82_fr_8661            integer;
  m_presidential_memorandum_82_fr_8667            integer;
  m_presidential_memorandum_82_fr_8983            integer;
  m_presidential_memorandum_82_fr_9675            integer;
  m_presidential_memorandum_82_fr_16279           integer;
  m_presidential_memorandum_82_fr_27965           integer;
  m_presidential_memorandum_82_fr_39953           integer;
  m_presidential_memorandum_82_fr_41319           integer;
  m_presidential_memorandum_82_fr_45417           integer;
  m_presidential_memorandum_82_fr_50301           integer;
  m_presidential_memorandum_83_fr_1511            integer;
  m_presidential_memorandum_83_fr_13367           integer;
  m_presidential_memorandum_83_fr_16761           integer;
  m_presidential_memorandum_83_fr_47791           integer;
  m_presidential_memorandum_83_fr_53961           integer;
  m_presidential_memorandum_83_fr_54513           integer;
  m_presidential_memorandum_83_fr_65483           integer;
  m_presidential_memorandum_84_fr_3961            integer;
  m_presidential_memorandum_84_fr_12479           integer;
  m_presidential_memorandum_84_fr_12867           integer;
  m_presidential_memorandum_84_fr_19853           integer;
  m_presidential_memorandum_84_fr_37555           integer;
  m_presidential_memorandum_84_fr_44677           integer;
  m_presidential_memorandum_85_fr_11273           integer;
  m_presidential_memorandum_85_fr_15049           integer;
  m_presidential_memorandum_85_fr_15335           integer;
  m_presidential_memorandum_85_fr_18849           integer;
  m_presidential_memorandum_85_fr_35171           integer;
  m_presidential_memorandum_85_fr_44679           integer;
  m_presidential_memorandum_85_fr_49585           integer;
  m_presidential_memorandum_85_fr_70039           integer;
  m_presidential_memorandum_85_fr_71219           integer;
  m_presidential_memorandum_85_fr_81755           integer;
  m_presidential_memorandum_86_fr_6845            integer;
  m_presidential_memorandum_90_fr_8249            integer;
  m_presidential_memorandum_90_fr_8251            integer;
  m_presidential_memorandum_90_fr_8363            integer;
  m_presidential_memorandum_90_fr_8479            integer;
  m_presidential_memorandum_90_fr_8481            integer;
  m_presidential_memorandum_90_fr_8483            integer;
  m_presidential_memorandum_90_fr_8651            integer;
  m_presidential_memorandum_90_fr_8653            integer;
  m_presidential_memorandum_90_fr_9581            integer;
  m_presidential_memorandum_90_fr_9837            integer;
  m_presidential_memorandum_90_fr_10685           integer;
  m_presidential_memorandum_90_fr_13683           integer;
  m_presidential_memorandum_90_fr_16451           integer;
  m_presidential_memorandum_90_fr_23851           integer;
  m_presidential_memorandum_90_fr_36099           integer;
  m_presidential_memorandum_90_fr_38913           integer;
  m_presidential_memorandum_90_fr_42691           integer;
  m_presidential_memorandum_91_fr_1659            integer;
  m_presidential_memorandum_91_fr_2281            integer;
  m_presidential_memorandum_91_fr_8063            integer;
  m_presidential_memorandum_91_fr_45619           integer;
  m_presidential_memorandum_91_fr_47717           integer;
  m_presidential_memorandum_91_fr_59979           integer;
  m_presidential_memorandum_91_fr_76953           integer;
  m_presidential_memorandum_91_fr_83173           integer;
  pos            integer;
  u              text;
  us             text;
BEGIN

  -- -----------------------------------------------------------------------------
  -- 1. Proclamation 9645 - Enhancing Vetting Capabilities and Processes for Detecting Attempted Entry Into the United States by Terrorists or Other Public-Safety Threats
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/09/27/2017-20899/enhancing-vetting-capabilities-and-processes-for-detecting-attempted-entry-into-the-united-states-by';
  us := 'https://www.federalregister.gov/documents/2017/09/27/2017-20899/enhancing-vetting-capabilities-and-processes-for-detecting-attempted-entry-into-the-united-states-by';

  SELECT id INTO m_proclamation_9645
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9645'
   LIMIT 1;

  IF m_proclamation_9645 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9645',
       'Enhancing Vetting Capabilities and Processes for Detecting Attempted Entry Into the United States by Terrorists or Other Public-Safety Threats',
       'Enhancing Vetting Capabilities and Processes for Detecting Attempted Entry Into the United States by Terrorists or Other Public-Safety Threats',
       'Signed 2017-09-24 and published at 82 FR 45161 on 2017-09-27. Restricted entry for nationals of eight countries, including Chad, Iran, Libya, North Korea, Syria, Venezuela, Yemen and Somalia, after a worldwide review found their screening and information sharing fell short.',
       NULL, TIMESTAMPTZ '2017-09-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9645","frCitation":"82 FR 45161","frDocumentNumber":"2017-20899"}'::jsonb)
    RETURNING id INTO m_proclamation_9645;
  END IF;

  IF m_proclamation_9645 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9645 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9645, 'border_security', true, 'yea_supports',
         'Section 2 suspends or limits immigrant and nonimmigrant entry for nationals of Chad, Iran, Libya, North Korea, Syria, Venezuela, Yemen and Somalia, following the worldwide review ordered by Executive Order 13780. Proclamation 9723 later lifted the restrictions on Chad, and Proclamation 10141 revoked this proclamation on January 20, 2021.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9645 AND issue_key = 'travel_tourism') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9645, 'travel_tourism', false, 'yea_opposes',
         'The suspensions in section 2 cover immigrants and, for several listed countries, nonimmigrants on business and tourist visas, which restricts travel to the United States from those countries.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9645, 'trump', 'issued', true, TIMESTAMPTZ '2017-09-24T00:00:00Z', u,
       'Signed Proclamation 9645 on 2017-09-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9645 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-09-27T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9645 document record, 82 FR 45161',
             'https://www.federalregister.gov/documents/2017/09/27/2017-20899/enhancing-vetting-capabilities-and-processes-for-detecting-attempted-entry-into-the-united-states-by',
             'Signed September 24, 2017 and published September 27, 2017 at 82 FR 45161. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-09-27T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-01-20T00:00:00Z',
             'President of the United States, by later proclamation',
             'Federal Register — Proclamation 10141, Ending Discriminatory Bans on Entry to the United States, 86 FR 7005',
             'https://www.federalregister.gov/documents/2021/01/25/2021-01749/ending-discriminatory-bans-on-entry-to-the-united-states',
             'Proclamation 10141 revokes Executive Order 13780 and "Proclamation 9645 of September 24, 2017" and the related entry proclamations, ending the entry restrictions this proclamation imposed. Read from Proclamation 10141 itself, signed January 20, 2021 and published January 25, 2021 at 86 FR 7005. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 2. Proclamation 9681 - Modifying the Bears Ears National Monument
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/12/08/2017-26709/modifying-the-bears-ears-national-monument';
  us := 'https://www.federalregister.gov/documents/2017/12/08/2017-26709/modifying-the-bears-ears-national-monument';

  SELECT id INTO m_proclamation_9681
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9681'
   LIMIT 1;

  IF m_proclamation_9681 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9681',
       'Modifying the Bears Ears National Monument',
       'Modifying the Bears Ears National Monument',
       'Signed 2017-12-04 and published at 82 FR 58081 on 2017-12-08. Cut Bears Ears National Monument from about 1.35 million acres to about 201,876 acres and opened the excluded federal land to mining claims and mineral leasing 60 days later.',
       NULL, TIMESTAMPTZ '2017-12-04T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9681","frCitation":"82 FR 58081","frDocumentNumber":"2017-26709"}'::jsonb)
    RETURNING id INTO m_proclamation_9681;
  END IF;

  IF m_proclamation_9681 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9681 AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9681, 'lands_energy', true, 'yea_supports',
         'The proclamation reduces the monument to the Indian Creek and Shash Jaa units, cumulatively approximately 201,876 acres, and provides that excluded lands shall be open to entry, location and disposition under the public land and mining laws and to mineral and geothermal leasing 60 days after signature, subject to valid existing rights. Proclamation 10285 restored the monument''s boundaries in October 2021.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9681 AND issue_key = 'lands_preserve') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9681, 'lands_preserve', false, 'yea_opposes',
         'Proclamation 9558 reserved approximately 1.35 million acres; this proclamation excludes the lands outside the new boundaries, leaving approximately 201,876 acres reserved.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9681, 'trump', 'issued', true, TIMESTAMPTZ '2017-12-04T00:00:00Z', u,
       'Signed Proclamation 9681 on 2017-12-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9681 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-12-08T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9681 document record, 82 FR 58081',
             'https://www.federalregister.gov/documents/2017/12/08/2017-26709/modifying-the-bears-ears-national-monument',
             'Signed December 4, 2017 and published December 8, 2017 at 82 FR 58081. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-12-08T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-10-08T00:00:00Z',
             'President of the United States, by later proclamation',
             'Federal Register — Proclamation 10285, Bears Ears National Monument, 86 FR 57321',
             'https://www.federalregister.gov/documents/2021/10/15/2021-22672/bears-ears-national-monument',
             'Proclamation 10285 "confirms, restores, and supplements the boundaries and protections provided by Proclamation 9558" for Bears Ears National Monument, reversing the reduction made by this proclamation. Read from Proclamation 10285 itself, signed October 8, 2021 and published October 15, 2021 at 86 FR 57321. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-10-08T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 3. Proclamation 9682 - Modifying the Grand Staircase-Escalante National Monument
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/12/08/2017-26714/modifying-the-grand-staircase-escalante-national-monument';
  us := 'https://www.federalregister.gov/documents/2017/12/08/2017-26714/modifying-the-grand-staircase-escalante-national-monument';

  SELECT id INTO m_proclamation_9682
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9682'
   LIMIT 1;

  IF m_proclamation_9682 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9682',
       'Modifying the Grand Staircase-Escalante National Monument',
       'Modifying the Grand Staircase-Escalante National Monument',
       'Signed 2017-12-04 and published at 82 FR 58089 on 2017-12-08. Cut Grand Staircase-Escalante National Monument to about 1,003,863 acres and opened the excluded public land to mining claims and mineral leasing 60 days later.',
       NULL, TIMESTAMPTZ '2017-12-04T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9682","frCitation":"82 FR 58089","frDocumentNumber":"2017-26714"}'::jsonb)
    RETURNING id INTO m_proclamation_9682;
  END IF;

  IF m_proclamation_9682 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9682 AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9682, 'lands_energy', true, 'yea_supports',
         'The proclamation divides the monument into the Grand Staircase, Kaiparowits and Escalante Canyons units, cumulatively approximately 1,003,863 acres, and opens excluded lands to the public land and mining laws and mineral and geothermal leasing 60 days after signature, subject to valid existing rights. Proclamation 10286 restored the earlier boundaries in October 2021.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9682 AND issue_key = 'lands_preserve') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9682, 'lands_preserve', false, 'yea_opposes',
         'Lands reserved by Proclamation 6920 but outside the new boundaries are excluded from the monument; Proclamation 10286 later described the reduction as over 860,000 acres.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9682, 'trump', 'issued', true, TIMESTAMPTZ '2017-12-04T00:00:00Z', u,
       'Signed Proclamation 9682 on 2017-12-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9682 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-12-08T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9682 document record, 82 FR 58089',
             'https://www.federalregister.gov/documents/2017/12/08/2017-26714/modifying-the-grand-staircase-escalante-national-monument',
             'Signed December 4, 2017 and published December 8, 2017 at 82 FR 58089. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-12-08T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-10-08T00:00:00Z',
             'President of the United States, by later proclamation',
             'Federal Register — Proclamation 10286, Grand Staircase-Escalante National Monument, 86 FR 57335',
             'https://www.federalregister.gov/documents/2021/10/15/2021-22673/grand-staircase-escalante-national-monument',
             'Proclamation 10286 restores the Grand Staircase-Escalante National Monument boundaries as they stood on December 3, 2017, reversing the reduction made by this proclamation. Read from Proclamation 10286 itself, signed October 8, 2021 and published October 15, 2021 at 86 FR 57335. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-10-08T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 4. Proclamation 9683 - Recognizing Jerusalem as the Capital of the State of Israel and Relocating the United States Embassy to Israel to Jerusalem
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/12/11/2017-26832/recognizing-jerusalem-as-the-capital-of-the-state-of-israel-and-relocating-the-united-states-embassy';
  us := 'https://www.federalregister.gov/documents/2017/12/11/2017-26832/recognizing-jerusalem-as-the-capital-of-the-state-of-israel-and-relocating-the-united-states-embassy';

  SELECT id INTO m_proclamation_9683
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9683'
   LIMIT 1;

  IF m_proclamation_9683 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9683',
       'Recognizing Jerusalem as the Capital of the State of Israel and Relocating the United States Embassy to Israel to Jerusalem',
       'Recognizing Jerusalem as the Capital of the State of Israel and Relocating the United States Embassy to Israel to Jerusalem',
       'Signed 2017-12-06 and published at 82 FR 58331 on 2017-12-11. Officially recognized Jerusalem as Israel''s capital and directed that the U.S. Embassy to Israel move there.',
       NULL, TIMESTAMPTZ '2017-12-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9683","frCitation":"82 FR 58331","frDocumentNumber":"2017-26832"}'::jsonb)
    RETURNING id INTO m_proclamation_9683;
  END IF;

  IF m_proclamation_9683 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9683 AND issue_key = 'israel_support') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9683, 'israel_support', true, 'yea_supports',
         'The operative clause proclaims that the United States recognizes Jerusalem as the capital of the State of Israel and that the United States Embassy to Israel will be relocated to Jerusalem as soon as practicable.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9683, 'trump', 'issued', true, TIMESTAMPTZ '2017-12-06T00:00:00Z', u,
       'Signed Proclamation 9683 on 2017-12-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9683 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-12-11T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9683 document record, 82 FR 58331',
             'https://www.federalregister.gov/documents/2017/12/11/2017-26832/recognizing-jerusalem-as-the-capital-of-the-state-of-israel-and-relocating-the-united-states-embassy',
             'Signed December 6, 2017 and published December 11, 2017 at 82 FR 58331. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-12-11T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 5. Proclamation 9693 - To Facilitate Positive Adjustment to Competition From Imports of Certain Crystalline Silicon Photovoltaic Cells (Whether or Not Partially or Fully Assembled Into Other Products) and for Other Purposes
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/01/25/2018-01592/to-facilitate-positive-adjustment-to-competition-from-imports-of-certain-crystalline-silicon';
  us := 'https://www.federalregister.gov/documents/2018/01/25/2018-01592/to-facilitate-positive-adjustment-to-competition-from-imports-of-certain-crystalline-silicon';

  SELECT id INTO m_proclamation_9693
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9693'
   LIMIT 1;

  IF m_proclamation_9693 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9693',
       'To Facilitate Positive Adjustment to Competition From Imports of Certain Crystalline Silicon Photovoltaic Cells (Whether or Not Partially or Fully Assembled Into Other Products) and for Other Purposes',
       'To Facilitate Positive Adjustment to Competition From Imports of Certain Crystalline Silicon Photovoltaic Cells (Whether or Not Partially or Fully Assembled Into Other Products) and for Other Purposes',
       'Signed 2018-01-23 and published at 83 FR 3541 on 2018-01-25. Imposed a safeguard tariff and tariff-rate quota on imported solar cells and panels for four years, after the trade commission found imports were seriously injuring U.S. producers.',
       NULL, TIMESTAMPTZ '2018-01-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9693","frCitation":"83 FR 3541","frDocumentNumber":"2018-01592"}'::jsonb)
    RETURNING id INTO m_proclamation_9693;
  END IF;

  IF m_proclamation_9693 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9693 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9693, 'tariffs_growth', true, 'yea_supports',
         'Acting under section 203 of the Trade Act of 1974 after the International Trade Commission''s injury finding, the proclamation establishes increases in duty and a tariff-rate quota on crystalline silicon photovoltaic products for a period of 4 years, with exclusions for certain developing countries.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9693 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9693, 'econ_trade', false, 'yea_supports',
         'The measure is a safeguard under section 201 of the Trade Act, imposed to facilitate positive adjustment to competition from imports of CSPV cells and modules.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9693 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9693, 'tariffs_prices', false, 'yea_opposes',
         'The proclamation establishes increases in duty on CSPV products, which raises the landed cost of imported solar cells and modules.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9693, 'trump', 'issued', true, TIMESTAMPTZ '2018-01-23T00:00:00Z', u,
       'Signed Proclamation 9693 on 2018-01-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9693 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-01-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9693 document record, 83 FR 3541',
             'https://www.federalregister.gov/documents/2018/01/25/2018-01592/to-facilitate-positive-adjustment-to-competition-from-imports-of-certain-crystalline-silicon',
             'Signed January 23, 2018 and published January 25, 2018 at 83 FR 3541. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-01-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 6. Proclamation 9694 - To Facilitate Positive Adjustment to Competition From Imports of Large Residential Washers
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/01/25/2018-01604/to-facilitate-positive-adjustment-to-competition-from-imports-of-large-residential-washers';
  us := 'https://www.federalregister.gov/documents/2018/01/25/2018-01604/to-facilitate-positive-adjustment-to-competition-from-imports-of-large-residential-washers';

  SELECT id INTO m_proclamation_9694
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9694'
   LIMIT 1;

  IF m_proclamation_9694 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9694',
       'To Facilitate Positive Adjustment to Competition From Imports of Large Residential Washers',
       'To Facilitate Positive Adjustment to Competition From Imports of Large Residential Washers',
       'Signed 2018-01-23 and published at 83 FR 3553 on 2018-01-25. Imposed a safeguard tariff-rate quota on imported large residential washers for three years to protect U.S. washer makers, while exempting washers from Canada.',
       NULL, TIMESTAMPTZ '2018-01-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9694","frCitation":"83 FR 3553","frDocumentNumber":"2018-01604"}'::jsonb)
    RETURNING id INTO m_proclamation_9694;
  END IF;

  IF m_proclamation_9694 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9694 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9694, 'tariffs_growth', true, 'yea_supports',
         'Acting under section 203 of the Trade Act of 1974, the proclamation establishes increases in duty and a tariff-rate quota on large residential washers and covered parts for a period of 3 years, and excludes products of Canada.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9694 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9694, 'econ_trade', false, 'yea_supports',
         'The measure is a safeguard imposed to facilitate positive adjustment to competition from imports of large residential washers.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9694 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9694, 'tariffs_prices', false, 'yea_opposes',
         'The proclamation establishes increases in duty on washers and covered washer parts.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9694, 'trump', 'issued', true, TIMESTAMPTZ '2018-01-23T00:00:00Z', u,
       'Signed Proclamation 9694 on 2018-01-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9694 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-01-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9694 document record, 83 FR 3553',
             'https://www.federalregister.gov/documents/2018/01/25/2018-01604/to-facilitate-positive-adjustment-to-competition-from-imports-of-large-residential-washers',
             'Signed January 23, 2018 and published January 25, 2018 at 83 FR 3553. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-01-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 7. Proclamation 9704 - Adjusting Imports of Aluminum Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/03/15/2018-05477/adjusting-imports-of-aluminum-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2018/03/15/2018-05477/adjusting-imports-of-aluminum-into-the-united-states';

  SELECT id INTO m_proclamation_9704
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9704'
   LIMIT 1;

  IF m_proclamation_9704 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9704',
       'Adjusting Imports of Aluminum Into the United States',
       'Adjusting Imports of Aluminum Into the United States',
       'Signed 2018-03-08 and published at 83 FR 11619 on 2018-03-15. Put an extra 10 percent tariff on imported aluminum to protect U.S. aluminum producers on national security grounds.',
       NULL, TIMESTAMPTZ '2018-03-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9704","frCitation":"83 FR 11619","frDocumentNumber":"2018-05477"}'::jsonb)
    RETURNING id INTO m_proclamation_9704;
  END IF;

  IF m_proclamation_9704 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9704 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9704, 'tariffs_growth', true, 'yea_supports',
         'Under section 232 of the Trade Expansion Act of 1962, imports of aluminum articles specified in the Annex are subject to an additional 10 percent ad valorem rate of duty.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9704 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9704, 'econ_trade', false, 'yea_supports',
         'The proclamation adjusts imports of aluminum articles under section 232, citing national security.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9704 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9704, 'tariffs_prices', false, 'yea_opposes',
         'The additional 10 percent duty is in addition to any other duties applicable to imported aluminum articles.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9704, 'trump', 'issued', true, TIMESTAMPTZ '2018-03-08T00:00:00Z', u,
       'Signed Proclamation 9704 on 2018-03-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9704 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-03-15T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9704 document record, 83 FR 11619',
             'https://www.federalregister.gov/documents/2018/03/15/2018-05477/adjusting-imports-of-aluminum-into-the-united-states',
             'Signed March 8, 2018 and published March 15, 2018 at 83 FR 11619. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-03-15T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 8. Proclamation 9705 - Adjusting Imports of Steel Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/03/15/2018-05478/adjusting-imports-of-steel-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2018/03/15/2018-05478/adjusting-imports-of-steel-into-the-united-states';

  SELECT id INTO m_proclamation_9705
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9705'
   LIMIT 1;

  IF m_proclamation_9705 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9705',
       'Adjusting Imports of Steel Into the United States',
       'Adjusting Imports of Steel Into the United States',
       'Signed 2018-03-08 and published at 83 FR 11625 on 2018-03-15. Put an extra 25 percent tariff on imported steel to protect U.S. steel producers on national security grounds.',
       NULL, TIMESTAMPTZ '2018-03-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9705","frCitation":"83 FR 11625","frDocumentNumber":"2018-05478"}'::jsonb)
    RETURNING id INTO m_proclamation_9705;
  END IF;

  IF m_proclamation_9705 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9705 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9705, 'tariffs_growth', true, 'yea_supports',
         'Under section 232 of the Trade Expansion Act of 1962, imports of steel articles specified in the Annex are subject to an additional 25 percent ad valorem rate of duty.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9705 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9705, 'econ_trade', false, 'yea_supports',
         'The proclamation adjusts imports of steel articles under section 232, citing national security.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9705 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9705, 'tariffs_prices', false, 'yea_opposes',
         'The additional 25 percent duty is in addition to any other duties applicable to imported steel articles.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9705, 'trump', 'issued', true, TIMESTAMPTZ '2018-03-08T00:00:00Z', u,
       'Signed Proclamation 9705 on 2018-03-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9705 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-03-15T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9705 document record, 83 FR 11625',
             'https://www.federalregister.gov/documents/2018/03/15/2018-05478/adjusting-imports-of-steel-into-the-united-states',
             'Signed March 8, 2018 and published March 15, 2018 at 83 FR 11625. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-03-15T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 9. Proclamation 9710 - Adjusting Imports of Aluminum Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/03/28/2018-06420/adjusting-imports-of-aluminum-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2018/03/28/2018-06420/adjusting-imports-of-aluminum-into-the-united-states';

  SELECT id INTO m_proclamation_9710
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9710'
   LIMIT 1;

  IF m_proclamation_9710 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9710',
       'Adjusting Imports of Aluminum Into the United States',
       'Adjusting Imports of Aluminum Into the United States',
       'Signed 2018-03-22 and published at 83 FR 13355 on 2018-03-28. Temporarily exempted aluminum from Canada, Mexico, Australia, Argentina, South Korea and the European Union from the new 10 percent aluminum tariff while talks continued.',
       NULL, TIMESTAMPTZ '2018-03-22T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9710","frCitation":"83 FR 13355","frDocumentNumber":"2018-06420"}'::jsonb)
    RETURNING id INTO m_proclamation_9710;
  END IF;

  IF m_proclamation_9710 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9710 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9710, 'econ_trade', true, 'yea_supports',
         'Clause 1 exempts aluminum articles from the listed countries from the duty established in Proclamation 9704 until May 1, 2018, and amends clause 2 of Proclamation 9704 to reflect those exemptions.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9710 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9710, 'tariffs_growth', false, 'yea_opposes',
         'The exemption keeps the section 232 aluminum duty from applying to imports from the listed countries until May 1, 2018.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9710, 'trump', 'issued', true, TIMESTAMPTZ '2018-03-22T00:00:00Z', u,
       'Signed Proclamation 9710 on 2018-03-22. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9710 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-03-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9710 document record, 83 FR 13355',
             'https://www.federalregister.gov/documents/2018/03/28/2018-06420/adjusting-imports-of-aluminum-into-the-united-states',
             'Signed March 22, 2018 and published March 28, 2018 at 83 FR 13355. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-03-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 10. Proclamation 9711 - Adjusting Imports of Steel Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/03/28/2018-06425/adjusting-imports-of-steel-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2018/03/28/2018-06425/adjusting-imports-of-steel-into-the-united-states';

  SELECT id INTO m_proclamation_9711
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9711'
   LIMIT 1;

  IF m_proclamation_9711 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9711',
       'Adjusting Imports of Steel Into the United States',
       'Adjusting Imports of Steel Into the United States',
       'Signed 2018-03-22 and published at 83 FR 13361 on 2018-03-28. Temporarily exempted steel from several trading partners, including Canada, Mexico and the European Union, from the 25 percent steel tariff while talks continued.',
       NULL, TIMESTAMPTZ '2018-03-22T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9711","frCitation":"83 FR 13361","frDocumentNumber":"2018-06425"}'::jsonb)
    RETURNING id INTO m_proclamation_9711;
  END IF;

  IF m_proclamation_9711 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9711 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9711, 'econ_trade', true, 'yea_supports',
         'Clause 1 exempts steel articles from the listed countries from the duty established in Proclamation 9705 until May 1, 2018, and amends clause 2 of Proclamation 9705.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9711 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9711, 'tariffs_growth', false, 'yea_opposes',
         'The exemption keeps the section 232 steel duty from applying to imports from the listed countries until May 1, 2018.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9711, 'trump', 'issued', true, TIMESTAMPTZ '2018-03-22T00:00:00Z', u,
       'Signed Proclamation 9711 on 2018-03-22. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9711 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-03-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9711 document record, 83 FR 13361',
             'https://www.federalregister.gov/documents/2018/03/28/2018-06425/adjusting-imports-of-steel-into-the-united-states',
             'Signed March 22, 2018 and published March 28, 2018 at 83 FR 13361. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-03-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 11. Proclamation 9723 - Maintaining Enhanced Vetting Capabilities and Processes for Detecting Attempted Entry Into the United States by Terrorists or Other Public-Safety Threats
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/04/13/2018-07864/maintaining-enhanced-vetting-capabilities-and-processes-for-detecting-attempted-entry-into-the';
  us := 'https://www.federalregister.gov/documents/2018/04/13/2018-07864/maintaining-enhanced-vetting-capabilities-and-processes-for-detecting-attempted-entry-into-the';

  SELECT id INTO m_proclamation_9723
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9723'
   LIMIT 1;

  IF m_proclamation_9723 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9723',
       'Maintaining Enhanced Vetting Capabilities and Processes for Detecting Attempted Entry Into the United States by Terrorists or Other Public-Safety Threats',
       'Maintaining Enhanced Vetting Capabilities and Processes for Detecting Attempted Entry Into the United States by Terrorists or Other Public-Safety Threats',
       'Signed 2018-04-10 and published at 83 FR 15937 on 2018-04-13. Reopened immigrant and visitor travel from Chad by removing Chad from the travel restrictions.',
       NULL, TIMESTAMPTZ '2018-04-10T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9723","frCitation":"83 FR 15937","frDocumentNumber":"2018-07864"}'::jsonb)
    RETURNING id INTO m_proclamation_9723;
  END IF;

  IF m_proclamation_9723 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9723 AND issue_key = 'travel_tourism') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9723, 'travel_tourism', true, 'yea_supports',
         'Removing Chad from section 2 of Proclamation 9645 restores immigrant and B-1/B-2 nonimmigrant travel from Chad.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9723, 'trump', 'issued', true, TIMESTAMPTZ '2018-04-10T00:00:00Z', u,
       'Signed Proclamation 9723 on 2018-04-10. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9723 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-04-13T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9723 document record, 83 FR 15937',
             'https://www.federalregister.gov/documents/2018/04/13/2018-07864/maintaining-enhanced-vetting-capabilities-and-processes-for-detecting-attempted-entry-into-the',
             'Signed April 10, 2018 and published April 13, 2018 at 83 FR 15937. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-04-13T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-01-20T00:00:00Z',
             'President of the United States, by later proclamation',
             'Federal Register — Proclamation 10141, Ending Discriminatory Bans on Entry to the United States, 86 FR 7005',
             'https://www.federalregister.gov/documents/2021/01/25/2021-01749/ending-discriminatory-bans-on-entry-to-the-united-states',
             'Section 1 of Proclamation 10141 provides that ''Executive Order 13780, and Proclamations 9645, 9723, and 9983 are hereby revoked.'' Read from Proclamation 10141 itself, signed January 20, 2021 and published January 25, 2021 at 86 FR 7005. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 12. Proclamation 9739 - Adjusting Imports of Aluminum Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/05/07/2018-09840/adjusting-imports-of-aluminum-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2018/05/07/2018-09840/adjusting-imports-of-aluminum-into-the-united-states';

  SELECT id INTO m_proclamation_9739
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9739'
   LIMIT 1;

  IF m_proclamation_9739 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9739',
       'Adjusting Imports of Aluminum Into the United States',
       'Adjusting Imports of Aluminum Into the United States',
       'Signed 2018-04-30 and published at 83 FR 20677 on 2018-05-07. Permanently exempted aluminum from Argentina and Australia, and later Brazil, from the 10 percent aluminum tariff, and extended the exemption for Canada, Mexico and the EU to June 1, 2018.',
       NULL, TIMESTAMPTZ '2018-04-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9739","frCitation":"83 FR 20677","frDocumentNumber":"2018-09840"}'::jsonb)
    RETURNING id INTO m_proclamation_9739;
  END IF;

  IF m_proclamation_9739 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9739 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9739, 'econ_trade', true, 'yea_supports',
         'Clause 1 exempts aluminum articles from Argentina, Australia and Brazil from the duty in Proclamation 9704, as amended, and extends the exemption for Canada, Mexico and EU member countries until June 1, 2018.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9739 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9739, 'tariffs_growth', false, 'yea_opposes',
         'Exempting those countries removes the section 232 aluminum duty on their aluminum articles.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9739, 'trump', 'issued', true, TIMESTAMPTZ '2018-04-30T00:00:00Z', u,
       'Signed Proclamation 9739 on 2018-04-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9739 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-05-07T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9739 document record, 83 FR 20677',
             'https://www.federalregister.gov/documents/2018/05/07/2018-09840/adjusting-imports-of-aluminum-into-the-united-states',
             'Signed April 30, 2018 and published May 7, 2018 at 83 FR 20677. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-05-07T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 13. Proclamation 9740 - Adjusting Imports of Steel Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/05/07/2018-09841/adjusting-imports-of-steel-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2018/05/07/2018-09841/adjusting-imports-of-steel-into-the-united-states';

  SELECT id INTO m_proclamation_9740
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9740'
   LIMIT 1;

  IF m_proclamation_9740 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9740',
       'Adjusting Imports of Steel Into the United States',
       'Adjusting Imports of Steel Into the United States',
       'Signed 2018-04-30 and published at 83 FR 20683 on 2018-05-07. Exempted steel from Argentina, Australia, Brazil and South Korea from the 25 percent steel tariff, and extended the exemption for Canada, Mexico and the EU to June 1, 2018.',
       NULL, TIMESTAMPTZ '2018-04-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9740","frCitation":"83 FR 20683","frDocumentNumber":"2018-09841"}'::jsonb)
    RETURNING id INTO m_proclamation_9740;
  END IF;

  IF m_proclamation_9740 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9740 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9740, 'econ_trade', true, 'yea_supports',
         'Clause 1 exempts steel articles from Argentina, Australia, Brazil and South Korea from the duty in Proclamation 9705, as amended, and extends the exemption for Canada, Mexico and EU member countries until June 1, 2018.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9740 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9740, 'tariffs_growth', false, 'yea_opposes',
         'Exempting those countries removes the section 232 steel duty on their steel articles.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9740, 'trump', 'issued', true, TIMESTAMPTZ '2018-04-30T00:00:00Z', u,
       'Signed Proclamation 9740 on 2018-04-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9740 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-05-07T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9740 document record, 83 FR 20683',
             'https://www.federalregister.gov/documents/2018/05/07/2018-09841/adjusting-imports-of-steel-into-the-united-states',
             'Signed April 30, 2018 and published May 7, 2018 at 83 FR 20683. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-05-07T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 14. Proclamation 9758 - Adjusting Imports of Aluminum Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/06/05/2018-12137/adjusting-imports-of-aluminum-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2018/06/05/2018-12137/adjusting-imports-of-aluminum-into-the-united-states';

  SELECT id INTO m_proclamation_9758
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9758'
   LIMIT 1;

  IF m_proclamation_9758 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9758',
       'Adjusting Imports of Aluminum Into the United States',
       'Adjusting Imports of Aluminum Into the United States',
       'Signed 2018-05-31 and published at 83 FR 25849 on 2018-06-05. Put aluminum from Argentina under annual quotas instead of the 10 percent tariff, while Brazil, Canada, Mexico and the EU lost their exemption and faced the tariff from June 1, 2018.',
       NULL, TIMESTAMPTZ '2018-05-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9758","frCitation":"83 FR 25849","frDocumentNumber":"2018-12137"}'::jsonb)
    RETURNING id INTO m_proclamation_9758;
  END IF;

  IF m_proclamation_9758 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9758 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9758, 'econ_trade', true, 'yea_supports',
         'Clause 2 implements quota treatment on aluminum articles imports from Argentina. The amended clause 2 of Proclamation 9704 provides that from June 1, 2018 the additional 10 percent duty applies to aluminum from all countries except Argentina and Australia, and clause 3 deletes Brazil, Canada, Mexico and the EU from the exempt article description.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9758 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9758, 'tariffs_growth', false, 'yea_supports',
         'Argentina is subject to quantitative limitations, and the countries dropped from the exemption list become subject to the additional duty.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9758, 'trump', 'issued', true, TIMESTAMPTZ '2018-05-31T00:00:00Z', u,
       'Signed Proclamation 9758 on 2018-05-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9758 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-06-05T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9758 document record, 83 FR 25849',
             'https://www.federalregister.gov/documents/2018/06/05/2018-12137/adjusting-imports-of-aluminum-into-the-united-states',
             'Signed May 31, 2018 and published June 5, 2018 at 83 FR 25849. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-06-05T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 15. Proclamation 9759 - Adjusting Imports of Steel Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/06/05/2018-12140/adjusting-imports-of-steel-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2018/06/05/2018-12140/adjusting-imports-of-steel-into-the-united-states';

  SELECT id INTO m_proclamation_9759
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9759'
   LIMIT 1;

  IF m_proclamation_9759 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9759',
       'Adjusting Imports of Steel Into the United States',
       'Adjusting Imports of Steel Into the United States',
       'Signed 2018-05-31 and published at 83 FR 25857 on 2018-06-05. Set annual quotas for steel from Argentina and Brazil in place of the 25 percent steel tariff.',
       NULL, TIMESTAMPTZ '2018-05-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9759","frCitation":"83 FR 25857","frDocumentNumber":"2018-12140"}'::jsonb)
    RETURNING id INTO m_proclamation_9759;
  END IF;

  IF m_proclamation_9759 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9759 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9759, 'econ_trade', true, 'yea_supports',
         'The proclamation sets annual aggregate limits for Argentina and Brazil for subheadings 9903.80.05 through 9903.80.58, starting with calendar year 2018.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9759 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9759, 'tariffs_growth', false, 'yea_supports',
         'Quantitative limitations apply to steel articles from Argentina and Brazil.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9759, 'trump', 'issued', true, TIMESTAMPTZ '2018-05-31T00:00:00Z', u,
       'Signed Proclamation 9759 on 2018-05-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9759 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-06-05T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9759 document record, 83 FR 25857',
             'https://www.federalregister.gov/documents/2018/06/05/2018-12140/adjusting-imports-of-steel-into-the-united-states',
             'Signed May 31, 2018 and published June 5, 2018 at 83 FR 25857. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-06-05T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 16. Proclamation 9772 - Adjusting Imports of Steel Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/08/15/2018-17703/adjusting-imports-of-steel-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2018/08/15/2018-17703/adjusting-imports-of-steel-into-the-united-states';

  SELECT id INTO m_proclamation_9772
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9772'
   LIMIT 1;

  IF m_proclamation_9772 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9772',
       'Adjusting Imports of Steel Into the United States',
       'Adjusting Imports of Steel Into the United States',
       'Signed 2018-08-10 and published at 83 FR 40429 on 2018-08-15. Doubled the steel tariff on imports from Turkey to 50 percent.',
       NULL, TIMESTAMPTZ '2018-08-10T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9772","frCitation":"83 FR 40429","frDocumentNumber":"2018-17703"}'::jsonb)
    RETURNING id INTO m_proclamation_9772;
  END IF;

  IF m_proclamation_9772 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9772 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9772, 'tariffs_growth', true, 'yea_supports',
         'The proclamation establishes increases in the duty rate on steel articles from Turkey, and steel articles from Turkey are subject to a 50 percent ad valorem rate of duty.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9772 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9772, 'econ_trade', false, 'yea_supports',
         'Clause 2 of Proclamation 9705 is amended to apply a 50 percent duty to steel articles from Turkey.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9772 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9772, 'tariffs_prices', false, 'yea_opposes',
         'A 50 percent additional duty increases the cost of Turkish steel imports.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9772, 'trump', 'issued', true, TIMESTAMPTZ '2018-08-10T00:00:00Z', u,
       'Signed Proclamation 9772 on 2018-08-10. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9772 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-08-15T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9772 document record, 83 FR 40429',
             'https://www.federalregister.gov/documents/2018/08/15/2018-17703/adjusting-imports-of-steel-into-the-united-states',
             'Signed August 10, 2018 and published August 15, 2018 at 83 FR 40429. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-08-15T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 17. Proclamation 9776 - Adjusting Imports of Aluminum Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/09/04/2018-19283/adjusting-imports-of-aluminum-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2018/09/04/2018-19283/adjusting-imports-of-aluminum-into-the-united-states';

  SELECT id INTO m_proclamation_9776
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9776'
   LIMIT 1;

  IF m_proclamation_9776 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9776',
       'Adjusting Imports of Aluminum Into the United States',
       'Adjusting Imports of Aluminum Into the United States',
       'Signed 2018-08-29 and published at 83 FR 45019 on 2018-09-04. Let the Commerce Secretary grant relief from the quotas on aluminum imports from countries under quota deals, including when the aluminum is not produced in the U.S. in sufficient quantity.',
       NULL, TIMESTAMPTZ '2018-08-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9776","frCitation":"83 FR 45019","frDocumentNumber":"2018-19283"}'::jsonb)
    RETURNING id INTO m_proclamation_9776;
  END IF;

  IF m_proclamation_9776 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9776 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9776, 'econ_trade', true, 'yea_supports',
         'Clause 1 authorizes the Secretary to provide relief from the quantitative limitations on aluminum articles for any article determined not to be produced in the United States in a sufficient and reasonably available amount or of a satisfactory quality, and on national security grounds.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9776 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9776, 'tariffs_growth', false, 'yea_opposes',
         'Authorizing relief from quantitative limitations loosens the quota limits on aluminum imports.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9776, 'trump', 'issued', true, TIMESTAMPTZ '2018-08-29T00:00:00Z', u,
       'Signed Proclamation 9776 on 2018-08-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9776 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-09-04T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9776 document record, 83 FR 45019',
             'https://www.federalregister.gov/documents/2018/09/04/2018-19283/adjusting-imports-of-aluminum-into-the-united-states',
             'Signed August 29, 2018 and published September 4, 2018 at 83 FR 45019. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-09-04T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 18. Proclamation 9777 - Adjusting Imports of Steel Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/09/04/2018-19284/adjusting-imports-of-steel-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2018/09/04/2018-19284/adjusting-imports-of-steel-into-the-united-states';

  SELECT id INTO m_proclamation_9777
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9777'
   LIMIT 1;

  IF m_proclamation_9777 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9777',
       'Adjusting Imports of Steel Into the United States',
       'Adjusting Imports of Steel Into the United States',
       'Signed 2018-08-29 and published at 83 FR 45025 on 2018-09-04. Let the Commerce Secretary grant relief from the quotas on steel imports from countries under quota deals, including when the steel is not produced in the U.S. in sufficient quantity.',
       NULL, TIMESTAMPTZ '2018-08-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9777","frCitation":"83 FR 45025","frDocumentNumber":"2018-19284"}'::jsonb)
    RETURNING id INTO m_proclamation_9777;
  END IF;

  IF m_proclamation_9777 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9777 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9777, 'econ_trade', true, 'yea_supports',
         'Clause 1 authorizes the Secretary to provide relief from the quantitative limitations on steel articles for any article determined not to be produced in the United States in a sufficient and reasonably available amount or of a satisfactory quality, and on national security grounds.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9777 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9777, 'tariffs_growth', false, 'yea_opposes',
         'Authorizing relief from quantitative limitations loosens the quota limits on steel imports.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9777, 'trump', 'issued', true, TIMESTAMPTZ '2018-08-29T00:00:00Z', u,
       'Signed Proclamation 9777 on 2018-08-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9777 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-09-04T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9777 document record, 83 FR 45025',
             'https://www.federalregister.gov/documents/2018/09/04/2018-19284/adjusting-imports-of-steel-into-the-united-states',
             'Signed August 29, 2018 and published September 4, 2018 at 83 FR 45025. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-09-04T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 19. Proclamation 9811 - Establishment of the Camp Nelson National Monument
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/10/31/2018-24027/establishment-of-the-camp-nelson-national-monument';
  us := 'https://www.federalregister.gov/documents/2018/10/31/2018-24027/establishment-of-the-camp-nelson-national-monument';

  SELECT id INTO m_proclamation_9811
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9811'
   LIMIT 1;

  IF m_proclamation_9811 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9811',
       'Establishment of the Camp Nelson National Monument',
       'Establishment of the Camp Nelson National Monument',
       'Signed 2018-10-26 and published at 83 FR 54845 on 2018-10-31. Created Camp Nelson National Monument on about 380 acres in Kentucky, protecting the Civil War site and withdrawing it from mining and mineral leasing.',
       NULL, TIMESTAMPTZ '2018-10-26T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9811","frCitation":"83 FR 54845","frDocumentNumber":"2018-24027"}'::jsonb)
    RETURNING id INTO m_proclamation_9811;
  END IF;

  IF m_proclamation_9811 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9811 AND issue_key = 'lands_preserve') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9811, 'lands_preserve', true, 'yea_supports',
         'The proclamation establishes Camp Nelson National Monument, reserving approximately 380 acres, and withdraws the federal lands from disposition under the public land laws, the mining laws, and mineral and geothermal leasing laws.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9811, 'trump', 'issued', true, TIMESTAMPTZ '2018-10-26T00:00:00Z', u,
       'Signed Proclamation 9811 on 2018-10-26. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9811 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-10-31T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9811 document record, 83 FR 54845',
             'https://www.federalregister.gov/documents/2018/10/31/2018-24027/establishment-of-the-camp-nelson-national-monument',
             'Signed October 26, 2018 and published October 31, 2018 at 83 FR 54845. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-10-31T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 20. Proclamation 9822 - Addressing Mass Migration Through the Southern Border of the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/11/15/2018-25117/addressing-mass-migration-through-the-southern-border-of-the-united-states';
  us := 'https://www.federalregister.gov/documents/2018/11/15/2018-25117/addressing-mass-migration-through-the-southern-border-of-the-united-states';

  SELECT id INTO m_proclamation_9822
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9822'
   LIMIT 1;

  IF m_proclamation_9822 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9822',
       'Addressing Mass Migration Through the Southern Border of the United States',
       'Addressing Mass Migration Through the Southern Border of the United States',
       'Signed 2018-11-09 and published at 83 FR 57661 on 2018-11-15. Suspended entry of migrants who cross the southern border illegally, so they could not claim asylum unless they came through a port of entry, for 90 days.',
       NULL, TIMESTAMPTZ '2018-11-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9822","frCitation":"83 FR 57661","frDocumentNumber":"2018-25117"}'::jsonb)
    RETURNING id INTO m_proclamation_9822;
  END IF;

  IF m_proclamation_9822 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9822 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9822, 'border_security', true, 'yea_supports',
         'Section 1 suspends and limits the entry of any alien across the international boundary between the United States and Mexico, expiring 90 days after the proclamation or when an agreement permits removal to Mexico, whichever is earlier; aliens entering at a port of entry were exempted. Proclamation 9842 later extended the suspension.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9822 AND issue_key = 'asylum_rules') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9822, 'asylum_rules', false, 'yea_supports',
         'The proclamation addresses the mass migration of aliens and the asylum system, and exempts aliens who entered at a port of entry and presented for inspection.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9822, 'trump', 'issued', true, TIMESTAMPTZ '2018-11-09T00:00:00Z', u,
       'Signed Proclamation 9822 on 2018-11-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9822 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-11-15T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9822 document record, 83 FR 57661',
             'https://www.federalregister.gov/documents/2018/11/15/2018-25117/addressing-mass-migration-through-the-southern-border-of-the-united-states',
             'Signed November 9, 2018 and published November 15, 2018 at 83 FR 57661. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-11-15T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'expired', TIMESTAMPTZ '2019-02-07T00:00:00Z',
             'By the terms of the proclamation itself',
             'Federal Register — Proclamation 9822 document record, 83 FR 57661',
             'https://www.federalregister.gov/documents/2018/11/15/2018-25117/addressing-mass-migration-through-the-southern-border-of-the-united-states',
             'Section 1 provides that the suspension "shall expire 90 days after the date of this proclamation or the date on which an agreement permits the United States to remove aliens to Mexico ... whichever is earlier." Proclamation 9842 of February 7, 2019 then extended the suspension for a further 90 days under its own terms. This row reads the document''s own timetable; it says nothing about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'expired'
                            AND effective_at = TIMESTAMPTZ '2019-02-07T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 21. Proclamation 9842 - Addressing Mass Migration Through the Southern Border of the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/02/12/2019-02303/addressing-mass-migration-through-the-southern-border-of-the-united-states';
  us := 'https://www.federalregister.gov/documents/2019/02/12/2019-02303/addressing-mass-migration-through-the-southern-border-of-the-united-states';

  SELECT id INTO m_proclamation_9842
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9842'
   LIMIT 1;

  IF m_proclamation_9842 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9842',
       'Addressing Mass Migration Through the Southern Border of the United States',
       'Addressing Mass Migration Through the Southern Border of the United States',
       'Signed 2019-02-07 and published at 84 FR 3665 on 2019-02-12. Extended for another 90 days the suspension of entry for migrants crossing the southern border illegally, first imposed in November 2018.',
       NULL, TIMESTAMPTZ '2019-02-07T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9842","frCitation":"84 FR 3665","frDocumentNumber":"2019-02303"}'::jsonb)
    RETURNING id INTO m_proclamation_9842;
  END IF;

  IF m_proclamation_9842 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9842 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9842, 'border_security', true, 'yea_supports',
         'The proclamation extends the suspension and limitation on entry established by Proclamation 9822, for 90 days after its date or until an agreement permits removal to Mexico, whichever is earlier.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9842 AND issue_key = 'asylum_rules') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9842, 'asylum_rules', false, 'yea_supports',
         'The proclamation continues the suspension established by Proclamation 9822, which exempted aliens entering at ports of entry.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9842, 'trump', 'issued', true, TIMESTAMPTZ '2019-02-07T00:00:00Z', u,
       'Signed Proclamation 9842 on 2019-02-07. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9842 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-02-12T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9842 document record, 84 FR 3665',
             'https://www.federalregister.gov/documents/2019/02/12/2019-02303/addressing-mass-migration-through-the-southern-border-of-the-united-states',
             'Signed February 7, 2019 and published February 12, 2019 at 84 FR 3665. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-02-12T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'expired', TIMESTAMPTZ '2019-05-08T00:00:00Z',
             'By the terms of the proclamation itself',
             'Federal Register — Proclamation 9842 document record, 84 FR 3665',
             'https://www.federalregister.gov/documents/2019/02/12/2019-02303/addressing-mass-migration-through-the-southern-border-of-the-united-states',
             'Section 1 provides that the extended suspension "shall expire 90 days after the date of this proclamation or the date on which an agreement permits the United States to remove aliens to Mexico ... whichever is earlier." Proclamation 9880 of May 8, 2019 then continued the suspension. This row reads the document''s own timetable; it says nothing about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'expired'
                            AND effective_at = TIMESTAMPTZ '2019-05-08T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 22. Proclamation 9852 - Recognizing the Golan Heights as Part of the State of Israel
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/03/28/2019-06199/recognizing-the-golan-heights-as-part-of-the-state-of-israel';
  us := 'https://www.federalregister.gov/documents/2019/03/28/2019-06199/recognizing-the-golan-heights-as-part-of-the-state-of-israel';

  SELECT id INTO m_proclamation_9852
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9852'
   LIMIT 1;

  IF m_proclamation_9852 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9852',
       'Recognizing the Golan Heights as Part of the State of Israel',
       'Recognizing the Golan Heights as Part of the State of Israel',
       'Signed 2019-03-25 and published at 84 FR 11875 on 2019-03-28. Officially recognized the Golan Heights as part of Israel.',
       NULL, TIMESTAMPTZ '2019-03-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9852","frCitation":"84 FR 11875","frDocumentNumber":"2019-06199"}'::jsonb)
    RETURNING id INTO m_proclamation_9852;
  END IF;

  IF m_proclamation_9852 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9852 AND issue_key = 'israel_support') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9852, 'israel_support', true, 'yea_supports',
         'The operative clause proclaims that the United States recognizes that the Golan Heights are part of the State of Israel.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9852, 'trump', 'issued', true, TIMESTAMPTZ '2019-03-25T00:00:00Z', u,
       'Signed Proclamation 9852 on 2019-03-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9852 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-03-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9852 document record, 84 FR 11875',
             'https://www.federalregister.gov/documents/2019/03/28/2019-06199/recognizing-the-golan-heights-as-part-of-the-state-of-israel',
             'Signed March 25, 2019 and published March 28, 2019 at 84 FR 11875. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-03-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 23. Proclamation 9880 - Addressing Mass Migration Through the Southern Border of the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/05/13/2019-09992/addressing-mass-migration-through-the-southern-border-of-the-united-states';
  us := 'https://www.federalregister.gov/documents/2019/05/13/2019-09992/addressing-mass-migration-through-the-southern-border-of-the-united-states';

  SELECT id INTO m_proclamation_9880
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9880'
   LIMIT 1;

  IF m_proclamation_9880 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9880',
       'Addressing Mass Migration Through the Southern Border of the United States',
       'Addressing Mass Migration Through the Southern Border of the United States',
       'Signed 2019-05-08 and published at 84 FR 21229 on 2019-05-13. Extended again the suspension of entry for migrants crossing the southern border illegally, first imposed in November 2018.',
       NULL, TIMESTAMPTZ '2019-05-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9880","frCitation":"84 FR 21229","frDocumentNumber":"2019-09992"}'::jsonb)
    RETURNING id INTO m_proclamation_9880;
  END IF;

  IF m_proclamation_9880 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9880 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9880, 'border_security', true, 'yea_supports',
         'Section 1 suspends and limits entry across the southern border, continuing the suspension established by Proclamations 9822 and 9842. Executive Order 14010 revoked this proclamation on February 2, 2021.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9880 AND issue_key = 'asylum_rules') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9880, 'asylum_rules', false, 'yea_supports',
         'The proclamation continues the suspension established by Proclamations 9822 and 9842.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9880, 'trump', 'issued', true, TIMESTAMPTZ '2019-05-08T00:00:00Z', u,
       'Signed Proclamation 9880 on 2019-05-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9880 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-05-13T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9880 document record, 84 FR 21229',
             'https://www.federalregister.gov/documents/2019/05/13/2019-09992/addressing-mass-migration-through-the-southern-border-of-the-united-states',
             'Signed May 8, 2019 and published May 13, 2019 at 84 FR 21229. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-05-13T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-02-02T00:00:00Z',
             'President of the United States, by later executive order',
             'Federal Register — Executive Order 14010, Creating a Comprehensive Regional Framework To Address the Causes of Migration, To Manage Migration Throughout North and Central America, and To Provide Safe and Orderly Processing of Asylum Seekers at the United States Border, 86 FR 8267',
             'https://www.federalregister.gov/documents/2021/02/05/2021-02561/creating-a-comprehensive-regional-framework-to-address-the-causes-of-migration-to-manage-migration',
             'Executive Order 14010 lists among the presidential documents revoked "Proclamation 9880 of May 8, 2019 (Addressing Mass Migration Through the Southern Border of the United States)". Read from Executive Order 14010 itself, signed February 2, 2021 and published February 5, 2021 at 86 FR 8267. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-02-02T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 24. Proclamation 9886 - Adjusting Imports of Steel Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/05/21/2019-10759/adjusting-imports-of-steel-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2019/05/21/2019-10759/adjusting-imports-of-steel-into-the-united-states';

  SELECT id INTO m_proclamation_9886
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9886'
   LIMIT 1;

  IF m_proclamation_9886 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9886',
       'Adjusting Imports of Steel Into the United States',
       'Adjusting Imports of Steel Into the United States',
       'Signed 2019-05-16 and published at 84 FR 23421 on 2019-05-21. Lowered the steel tariff on imports from Turkey from 50 percent back to 25 percent, the rate charged on steel from nearly all other countries.',
       NULL, TIMESTAMPTZ '2019-05-16T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9886","frCitation":"84 FR 23421","frDocumentNumber":"2019-10759"}'::jsonb)
    RETURNING id INTO m_proclamation_9886;
  END IF;

  IF m_proclamation_9886 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9886 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9886, 'tariffs_prices', true, 'yea_supports',
         'The proclamation removes the higher tariff on steel imports from Turkey imposed by Proclamation 9772 and instead imposes a 25 percent tariff, commensurate with the tariff on steel from nearly all other countries, from May 21, 2019, while maintaining the 25 percent tariff on steel from nearly all other countries.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9886 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9886, 'tariffs_growth', false, 'yea_opposes',
         'Steel imports from Turkey return from the 50 percent rate set by Proclamation 9772 to the 25 percent rate.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9886, 'trump', 'issued', true, TIMESTAMPTZ '2019-05-16T00:00:00Z', u,
       'Signed Proclamation 9886 on 2019-05-16. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9886 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-05-21T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9886 document record, 84 FR 23421',
             'https://www.federalregister.gov/documents/2019/05/21/2019-10759/adjusting-imports-of-steel-into-the-united-states',
             'Signed May 16, 2019 and published May 21, 2019 at 84 FR 23421. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-05-21T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 25. Proclamation 9888 - Adjusting Imports of Automobiles and Automobile Parts Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/05/21/2019-10774/adjusting-imports-of-automobiles-and-automobile-parts-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2019/05/21/2019-10774/adjusting-imports-of-automobiles-and-automobile-parts-into-the-united-states';

  SELECT id INTO m_proclamation_9888
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9888'
   LIMIT 1;

  IF m_proclamation_9888 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9888',
       'Adjusting Imports of Automobiles and Automobile Parts Into the United States',
       'Adjusting Imports of Automobiles and Automobile Parts Into the United States',
       'Signed 2019-05-17 and published at 84 FR 23433 on 2019-05-21. Found imported cars and auto parts threaten national security and ordered trade talks with the European Union, Japan and others instead of immediate tariffs.',
       NULL, TIMESTAMPTZ '2019-05-17T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9888","frCitation":"84 FR 23433","frDocumentNumber":"2019-10774"}'::jsonb)
    RETURNING id INTO m_proclamation_9888;
  END IF;

  IF m_proclamation_9888 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9888 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9888, 'econ_trade', true, 'yea_supports',
         'Clause 1 directs the Trade Representative to pursue negotiation of agreements to address the threatened impairment of national security from imported automobiles and certain automobile parts, and to report within 180 days.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9888 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9888, 'tariffs_growth', false, 'yea_supports',
         'The proclamation acts under section 232 and directs negotiations, leaving tariffs as a possible later remedy.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9888, 'trump', 'issued', true, TIMESTAMPTZ '2019-05-17T00:00:00Z', u,
       'Signed Proclamation 9888 on 2019-05-17. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9888 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-05-21T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9888 document record, 84 FR 23433',
             'https://www.federalregister.gov/documents/2019/05/21/2019-10774/adjusting-imports-of-automobiles-and-automobile-parts-into-the-united-states',
             'Signed May 17, 2019 and published May 21, 2019 at 84 FR 23433. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-05-21T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 26. Proclamation 9893 - Adjusting Imports of Aluminum Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/05/23/2019-10999/adjusting-imports-of-aluminum-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2019/05/23/2019-10999/adjusting-imports-of-aluminum-into-the-united-states';

  SELECT id INTO m_proclamation_9893
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9893'
   LIMIT 1;

  IF m_proclamation_9893 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9893',
       'Adjusting Imports of Aluminum Into the United States',
       'Adjusting Imports of Aluminum Into the United States',
       'Signed 2019-05-19 and published at 84 FR 23983 on 2019-05-23. Lifted the 10 percent aluminum tariff on imports from Canada and Mexico.',
       NULL, TIMESTAMPTZ '2019-05-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9893","frCitation":"84 FR 23983","frDocumentNumber":"2019-10999"}'::jsonb)
    RETURNING id INTO m_proclamation_9893;
  END IF;

  IF m_proclamation_9893 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9893 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9893, 'econ_trade', true, 'yea_supports',
         'Clause 1 amends clause 2 of Proclamation 9704 so that from May 20, 2019 the aluminum duty applies from all countries except Argentina, Australia, Canada and Mexico.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9893 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9893, 'tariffs_growth', false, 'yea_opposes',
         'Adding Canada and Mexico to the excepted countries removes the section 232 aluminum duty on their aluminum.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9893, 'trump', 'issued', true, TIMESTAMPTZ '2019-05-19T00:00:00Z', u,
       'Signed Proclamation 9893 on 2019-05-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9893 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-05-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9893 document record, 84 FR 23983',
             'https://www.federalregister.gov/documents/2019/05/23/2019-10999/adjusting-imports-of-aluminum-into-the-united-states',
             'Signed May 19, 2019 and published May 23, 2019 at 84 FR 23983. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-05-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 27. Proclamation 9894 - Adjusting Imports of Steel Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/05/23/2019-11002/adjusting-imports-of-steel-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2019/05/23/2019-11002/adjusting-imports-of-steel-into-the-united-states';

  SELECT id INTO m_proclamation_9894
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9894'
   LIMIT 1;

  IF m_proclamation_9894 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9894',
       'Adjusting Imports of Steel Into the United States',
       'Adjusting Imports of Steel Into the United States',
       'Signed 2019-05-19 and published at 84 FR 23987 on 2019-05-23. Confirmed the end of the 25 percent steel tariff on imports from Canada and Mexico.',
       NULL, TIMESTAMPTZ '2019-05-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9894","frCitation":"84 FR 23987","frDocumentNumber":"2019-11002"}'::jsonb)
    RETURNING id INTO m_proclamation_9894;
  END IF;

  IF m_proclamation_9894 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9894 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9894, 'econ_trade', true, 'yea_supports',
         'The proclamation revises clause 2 of Proclamation 9705, as amended, regarding the countries excepted from the steel duty, following the agreements with Canada and Mexico.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9894 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9894, 'tariffs_growth', false, 'yea_opposes',
         'Steel from Canada and Mexico remains excepted from the section 232 steel duty.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9894, 'trump', 'issued', true, TIMESTAMPTZ '2019-05-19T00:00:00Z', u,
       'Signed Proclamation 9894 on 2019-05-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9894 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-05-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9894 document record, 84 FR 23987',
             'https://www.federalregister.gov/documents/2019/05/23/2019-11002/adjusting-imports-of-steel-into-the-united-states',
             'Signed May 19, 2019 and published May 23, 2019 at 84 FR 23987. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-05-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 28. Proclamation 9931 - Suspension of Entry as Immigrants and Nonimmigrants of Persons Responsible for Policies or Actions That Threaten Venezuela's Democratic Institutions
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/09/30/2019-21398/suspension-of-entry-as-immigrants-and-nonimmigrants-of-persons-responsible-for-policies-or-actions';
  us := 'https://www.federalregister.gov/documents/2019/09/30/2019-21398/suspension-of-entry-as-immigrants-and-nonimmigrants-of-persons-responsible-for-policies-or-actions';

  SELECT id INTO m_proclamation_9931
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9931'
   LIMIT 1;

  IF m_proclamation_9931 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9931',
       'Suspension of Entry as Immigrants and Nonimmigrants of Persons Responsible for Policies or Actions That Threaten Venezuela''s Democratic Institutions',
       'Suspension of Entry as Immigrants and Nonimmigrants of Persons Responsible for Policies or Actions That Threaten Venezuela''s Democratic Institutions',
       'Signed 2019-09-25 and published at 84 FR 51931 on 2019-09-30. Barred senior Maduro regime officials, vice minister level and above, from entering the United States.',
       NULL, TIMESTAMPTZ '2019-09-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9931","frCitation":"84 FR 51931","frDocumentNumber":"2019-21398"}'::jsonb)
    RETURNING id INTO m_proclamation_9931;
  END IF;

  IF m_proclamation_9931 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9931 AND issue_key = 'venezuela_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9931, 'venezuela_policy', true, 'yea_supports',
         'Section 1 suspends immigrant and nonimmigrant entry of members of the regime of Nicolas Maduro at the level of Vice Minister, or equivalent, and above, as identified by the Secretary of State.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9931 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9931, 'border_security', false, 'yea_supports',
         'The proclamation suspends entry of listed Venezuelan regime members under the immigration entry-suspension authority.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9931, 'trump', 'issued', true, TIMESTAMPTZ '2019-09-25T00:00:00Z', u,
       'Signed Proclamation 9931 on 2019-09-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9931 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-09-30T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9931 document record, 84 FR 51931',
             'https://www.federalregister.gov/documents/2019/09/30/2019-21398/suspension-of-entry-as-immigrants-and-nonimmigrants-of-persons-responsible-for-policies-or-actions',
             'Signed September 25, 2019 and published September 30, 2019 at 84 FR 51931. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-09-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 29. Proclamation 9932 - Suspension of Entry as Immigrants and Nonimmigrants of Senior Officials of the Government of Iran
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/09/30/2019-21400/suspension-of-entry-as-immigrants-and-nonimmigrants-of-senior-officials-of-the-government-of-iran';
  us := 'https://www.federalregister.gov/documents/2019/09/30/2019-21400/suspension-of-entry-as-immigrants-and-nonimmigrants-of-senior-officials-of-the-government-of-iran';

  SELECT id INTO m_proclamation_9932
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9932'
   LIMIT 1;

  IF m_proclamation_9932 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9932',
       'Suspension of Entry as Immigrants and Nonimmigrants of Senior Officials of the Government of Iran',
       'Suspension of Entry as Immigrants and Nonimmigrants of Senior Officials of the Government of Iran',
       'Signed 2019-09-25 and published at 84 FR 51935 on 2019-09-30. Barred senior Iranian government officials and their immediate families from entering the United States.',
       NULL, TIMESTAMPTZ '2019-09-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9932","frCitation":"84 FR 51935","frDocumentNumber":"2019-21400"}'::jsonb)
    RETURNING id INTO m_proclamation_9932;
  END IF;

  IF m_proclamation_9932 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9932 AND issue_key = 'iran_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9932, 'iran_policy', true, 'yea_supports',
         'Section 1 suspends immigrant and nonimmigrant entry of senior officials of the Government of Iran and their immediate family members, as identified by the Secretary of State.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9932, 'trump', 'issued', true, TIMESTAMPTZ '2019-09-25T00:00:00Z', u,
       'Signed Proclamation 9932 on 2019-09-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9932 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-09-30T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9932 document record, 84 FR 51935',
             'https://www.federalregister.gov/documents/2019/09/30/2019-21400/suspension-of-entry-as-immigrants-and-nonimmigrants-of-senior-officials-of-the-government-of-iran',
             'Signed September 25, 2019 and published September 30, 2019 at 84 FR 51935. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-09-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 30. Proclamation 9945 - Suspension of Entry of Immigrants Who Will Financially Burden the United States Healthcare System, in Order To Protect the Availability of Healthcare Benefits for Americans
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/10/09/2019-22225/suspension-of-entry-of-immigrants-who-will-financially-burden-the-united-states-healthcare-system-in';
  us := 'https://www.federalregister.gov/documents/2019/10/09/2019-22225/suspension-of-entry-of-immigrants-who-will-financially-burden-the-united-states-healthcare-system-in';

  SELECT id INTO m_proclamation_9945
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9945'
   LIMIT 1;

  IF m_proclamation_9945 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9945',
       'Suspension of Entry of Immigrants Who Will Financially Burden the United States Healthcare System, in Order To Protect the Availability of Healthcare Benefits for Americans',
       'Suspension of Entry of Immigrants Who Will Financially Burden the United States Healthcare System, in Order To Protect the Availability of Healthcare Benefits for Americans',
       'Signed 2019-10-04 and published at 84 FR 53991 on 2019-10-09. Blocked immigrants from getting visas unless they would have approved health insurance within 30 days of arrival or could pay their own medical costs.',
       NULL, TIMESTAMPTZ '2019-10-04T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9945","frCitation":"84 FR 53991","frDocumentNumber":"2019-22225"}'::jsonb)
    RETURNING id INTO m_proclamation_9945;
  END IF;

  IF m_proclamation_9945 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9945 AND issue_key = 'immig_legal') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9945, 'immig_legal', true, 'yea_supports',
         'Section 1 suspends immigrant entry of aliens who will financially burden the United States healthcare system, meaning those who will not be covered by approved health insurance within 30 days of entry or lack the financial resources to pay for reasonably foreseeable medical costs. Proclamation 10209 revoked this proclamation on May 14, 2021.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9945 AND issue_key = 'healthcare') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9945, 'healthcare', false, 'yea_supports',
         'The proclamation is titled to protect the availability of healthcare benefits for Americans and conditions immigrant entry on health coverage or ability to pay.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9945, 'trump', 'issued', true, TIMESTAMPTZ '2019-10-04T00:00:00Z', u,
       'Signed Proclamation 9945 on 2019-10-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9945 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-10-09T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9945 document record, 84 FR 53991',
             'https://www.federalregister.gov/documents/2019/10/09/2019-22225/suspension-of-entry-of-immigrants-who-will-financially-burden-the-united-states-healthcare-system-in',
             'Signed October 4, 2019 and published October 9, 2019 at 84 FR 53991. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-10-09T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-05-14T00:00:00Z',
             'President of the United States, by later proclamation',
             'Federal Register — Proclamation 10209, Revoking Proclamation 9945, 86 FR 27015',
             'https://www.federalregister.gov/documents/2021/05/19/2021-10686/revoking-proclamation-9945',
             'Proclamation 10209, titled Revoking Proclamation 9945, ends the suspension of immigrant entry imposed by this proclamation. Read from Proclamation 10209 itself, signed May 14, 2021 and published May 19, 2021 at 86 FR 27015. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-05-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 31. Proclamation 9979 - To Further Facilitate Positive Adjustment to Competition From Imports of Large Residential Washers
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/01/28/2020-01650/to-further-facilitate-positive-adjustment-to-competition-from-imports-of-large-residential-washers';
  us := 'https://www.federalregister.gov/documents/2020/01/28/2020-01650/to-further-facilitate-positive-adjustment-to-competition-from-imports-of-large-residential-washers';

  SELECT id INTO m_proclamation_9979
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9979'
   LIMIT 1;

  IF m_proclamation_9979 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9979',
       'To Further Facilitate Positive Adjustment to Competition From Imports of Large Residential Washers',
       'To Further Facilitate Positive Adjustment to Competition From Imports of Large Residential Washers',
       'Signed 2020-01-23 and published at 85 FR 5125 on 2020-01-28. Split the yearly quota for imported washers into quarterly amounts so imports could not all arrive at once.',
       NULL, TIMESTAMPTZ '2020-01-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9979","frCitation":"85 FR 5125","frDocumentNumber":"2020-01650"}'::jsonb)
    RETURNING id INTO m_proclamation_9979;
  END IF;

  IF m_proclamation_9979 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9979 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9979, 'econ_trade', true, 'yea_supports',
         'Clause 1 modifies the quantitative limitations on washers by allocating the within-quota quantities for the third quota year on a quarterly basis.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9979 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9979, 'tariffs_growth', false, 'yea_supports',
         'The safeguard measure on large residential washers continues, with quarterly allocation of the within-quota quantity.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9979, 'trump', 'issued', true, TIMESTAMPTZ '2020-01-23T00:00:00Z', u,
       'Signed Proclamation 9979 on 2020-01-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9979 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-01-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9979 document record, 85 FR 5125',
             'https://www.federalregister.gov/documents/2020/01/28/2020-01650/to-further-facilitate-positive-adjustment-to-competition-from-imports-of-large-residential-washers',
             'Signed January 23, 2020 and published January 28, 2020 at 85 FR 5125. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-01-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 32. Proclamation 9980 - Adjusting Imports of Derivative Aluminum Articles and Derivative Steel Articles Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/01/29/2020-01806/adjusting-imports-of-derivative-aluminum-articles-and-derivative-steel-articles-into-the-united';
  us := 'https://www.federalregister.gov/documents/2020/01/29/2020-01806/adjusting-imports-of-derivative-aluminum-articles-and-derivative-steel-articles-into-the-united';

  SELECT id INTO m_proclamation_9980
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9980'
   LIMIT 1;

  IF m_proclamation_9980 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9980',
       'Adjusting Imports of Derivative Aluminum Articles and Derivative Steel Articles Into the United States',
       'Adjusting Imports of Derivative Aluminum Articles and Derivative Steel Articles Into the United States',
       'Signed 2020-01-24 and published at 85 FR 5281 on 2020-01-29. Extended the aluminum and steel tariffs to certain derivative products, such as nails and car bumpers, at 10 percent for aluminum derivatives and 25 percent for steel derivatives.',
       NULL, TIMESTAMPTZ '2020-01-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9980","frCitation":"85 FR 5281","frDocumentNumber":"2020-01806"}'::jsonb)
    RETURNING id INTO m_proclamation_9980;
  END IF;

  IF m_proclamation_9980 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9980 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9980, 'tariffs_growth', true, 'yea_supports',
         'Imports of derivative aluminum articles in Annex I are subject to an additional 10 percent ad valorem duty, and derivative steel articles in Annex II to an additional 25 percent duty, from February 8, 2020.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9980 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9980, 'econ_trade', false, 'yea_supports',
         'The proclamation extends section 232 duties to derivative articles.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9980 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9980, 'tariffs_prices', false, 'yea_opposes',
         'The additional duties on derivative articles raise their landed cost.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9980, 'trump', 'issued', true, TIMESTAMPTZ '2020-01-24T00:00:00Z', u,
       'Signed Proclamation 9980 on 2020-01-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9980 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-01-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9980 document record, 85 FR 5281',
             'https://www.federalregister.gov/documents/2020/01/29/2020-01806/adjusting-imports-of-derivative-aluminum-articles-and-derivative-steel-articles-into-the-united',
             'Signed January 24, 2020 and published January 29, 2020 at 85 FR 5281. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-01-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 33. Proclamation 9983 - Improving Enhanced Vetting Capabilities and Processes for Detecting Attempted Entry Into the United States by Terrorists or Other Public-Safety Threats
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/02/05/2020-02422/improving-enhanced-vetting-capabilities-and-processes-for-detecting-attempted-entry-into-the-united';
  us := 'https://www.federalregister.gov/documents/2020/02/05/2020-02422/improving-enhanced-vetting-capabilities-and-processes-for-detecting-attempted-entry-into-the-united';

  SELECT id INTO m_proclamation_9983
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9983'
   LIMIT 1;

  IF m_proclamation_9983 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9983',
       'Improving Enhanced Vetting Capabilities and Processes for Detecting Attempted Entry Into the United States by Terrorists or Other Public-Safety Threats',
       'Improving Enhanced Vetting Capabilities and Processes for Detecting Attempted Entry Into the United States by Terrorists or Other Public-Safety Threats',
       'Signed 2020-01-31 and published at 85 FR 6699 on 2020-02-05. Added immigrant visa bans for nationals of Burma, Eritrea, Kyrgyzstan, Nigeria, Sudan and Tanzania, citing inadequate identity checks and information sharing.',
       NULL, TIMESTAMPTZ '2020-01-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9983","frCitation":"85 FR 6699","frDocumentNumber":"2020-02422"}'::jsonb)
    RETURNING id INTO m_proclamation_9983;
  END IF;

  IF m_proclamation_9983 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9983 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9983, 'border_security', true, 'yea_supports',
         'Section 1 suspends entry of nationals of Burma (Myanmar), Eritrea, Kyrgyzstan, Nigeria, Sudan and Tanzania as immigrants, while keeping the suspensions of Proclamation 9645 in force. Proclamation 10141 revoked this proclamation on January 20, 2021.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9983 AND issue_key = 'travel_tourism') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9983, 'travel_tourism', false, 'yea_opposes',
         'The suspensions limit entry of nationals of the six listed countries.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9983, 'trump', 'issued', true, TIMESTAMPTZ '2020-01-31T00:00:00Z', u,
       'Signed Proclamation 9983 on 2020-01-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9983 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-02-05T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9983 document record, 85 FR 6699',
             'https://www.federalregister.gov/documents/2020/02/05/2020-02422/improving-enhanced-vetting-capabilities-and-processes-for-detecting-attempted-entry-into-the-united',
             'Signed January 31, 2020 and published February 5, 2020 at 85 FR 6699. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-02-05T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-01-20T00:00:00Z',
             'President of the United States, by later proclamation',
             'Federal Register — Proclamation 10141, Ending Discriminatory Bans on Entry to the United States, 86 FR 7005',
             'https://www.federalregister.gov/documents/2021/01/25/2021-01749/ending-discriminatory-bans-on-entry-to-the-united-states',
             'Proclamation 10141 revokes "Proclamation 9983 of January 31, 2020" along with Proclamation 9645, ending the immigrant entry suspensions this proclamation added. Read from Proclamation 10141 itself, signed January 20, 2021 and published January 25, 2021 at 86 FR 7005. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 34. Proclamation 9984 - Suspension of Entry as Immigrants and Nonimmigrants of Persons Who Pose a Risk of Transmitting 2019 Novel Coronavirus and Other Appropriate Measures To Address This Risk
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/02/05/2020-02424/suspension-of-entry-as-immigrants-and-nonimmigrants-of-persons-who-pose-a-risk-of-transmitting-2019';
  us := 'https://www.federalregister.gov/documents/2020/02/05/2020-02424/suspension-of-entry-as-immigrants-and-nonimmigrants-of-persons-who-pose-a-risk-of-transmitting-2019';

  SELECT id INTO m_proclamation_9984
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9984'
   LIMIT 1;

  IF m_proclamation_9984 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9984',
       'Suspension of Entry as Immigrants and Nonimmigrants of Persons Who Pose a Risk of Transmitting 2019 Novel Coronavirus and Other Appropriate Measures To Address This Risk',
       'Suspension of Entry as Immigrants and Nonimmigrants of Persons Who Pose a Risk of Transmitting 2019 Novel Coronavirus and Other Appropriate Measures To Address This Risk',
       'Signed 2020-01-31 and published at 85 FR 6709 on 2020-02-05. Barred entry of foreign nationals who had been in mainland China in the prior 14 days, to slow the spread of the new coronavirus.',
       NULL, TIMESTAMPTZ '2020-01-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9984","frCitation":"85 FR 6709","frDocumentNumber":"2020-02424"}'::jsonb)
    RETURNING id INTO m_proclamation_9984;
  END IF;

  IF m_proclamation_9984 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9984 AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9984, 'pandemic_preparedness', true, 'yea_supports',
         'Section 1 suspends entry of immigrants and nonimmigrants who were physically present within the People''s Republic of China, excluding Hong Kong and Macau, during the 14-day period before entry, with exceptions. Proclamation 10294 revoked this proclamation in October 2021.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9984 AND issue_key = 'travel_tourism') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9984, 'travel_tourism', false, 'yea_opposes',
         'The suspension covers immigrants and nonimmigrants recently present in China.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9984, 'trump', 'issued', true, TIMESTAMPTZ '2020-01-31T00:00:00Z', u,
       'Signed Proclamation 9984 on 2020-01-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9984 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-02-05T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9984 document record, 85 FR 6709',
             'https://www.federalregister.gov/documents/2020/02/05/2020-02424/suspension-of-entry-as-immigrants-and-nonimmigrants-of-persons-who-pose-a-risk-of-transmitting-2019',
             'Signed January 31, 2020 and published February 5, 2020 at 85 FR 6709. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-02-05T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-10-25T00:00:00Z',
             'President of the United States, by later proclamation',
             'Federal Register — Proclamation 10294, Advancing the Safe Resumption of Global Travel During the COVID-19 Pandemic, 86 FR 59603',
             'https://www.federalregister.gov/documents/2021/10/28/2021-23645/advancing-the-safe-resumption-of-global-travel-during-the-covid-19-pandemic',
             'Proclamation 10294 revokes the COVID-19 entry suspensions, including Proclamation 9984, as part of resuming global travel. Read from Proclamation 10294 itself, signed October 25, 2021 and published October 28, 2021 at 86 FR 59603. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-10-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 35. Proclamation 9992 - Suspension of Entry as Immigrants and Nonimmigrants of Certain Additional Persons Who Pose a Risk of Transmitting 2019 Novel Coronavirus
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/03/04/2020-04595/suspension-of-entry-as-immigrants-and-nonimmigrants-of-certain-additional-persons-who-pose-a-risk-of';
  us := 'https://www.federalregister.gov/documents/2020/03/04/2020-04595/suspension-of-entry-as-immigrants-and-nonimmigrants-of-certain-additional-persons-who-pose-a-risk-of';

  SELECT id INTO m_proclamation_9992
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9992'
   LIMIT 1;

  IF m_proclamation_9992 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9992',
       'Suspension of Entry as Immigrants and Nonimmigrants of Certain Additional Persons Who Pose a Risk of Transmitting 2019 Novel Coronavirus',
       'Suspension of Entry as Immigrants and Nonimmigrants of Certain Additional Persons Who Pose a Risk of Transmitting 2019 Novel Coronavirus',
       'Signed 2020-02-29 and published at 85 FR 12855 on 2020-03-04. Barred entry of foreign nationals who had been in Iran in the prior 14 days, to slow the spread of the coronavirus.',
       NULL, TIMESTAMPTZ '2020-02-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9992","frCitation":"85 FR 12855","frDocumentNumber":"2020-04595"}'::jsonb)
    RETURNING id INTO m_proclamation_9992;
  END IF;

  IF m_proclamation_9992 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9992 AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9992, 'pandemic_preparedness', true, 'yea_supports',
         'The proclamation suspends entry of persons who were physically present in Iran during the 14 days before entry. Proclamation 10294 revoked this proclamation in October 2021.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9992 AND issue_key = 'travel_tourism') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9992, 'travel_tourism', false, 'yea_opposes',
         'The suspension covers immigrants and nonimmigrants recently present in Iran.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9992, 'trump', 'issued', true, TIMESTAMPTZ '2020-02-29T00:00:00Z', u,
       'Signed Proclamation 9992 on 2020-02-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9992 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-03-04T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9992 document record, 85 FR 12855',
             'https://www.federalregister.gov/documents/2020/03/04/2020-04595/suspension-of-entry-as-immigrants-and-nonimmigrants-of-certain-additional-persons-who-pose-a-risk-of',
             'Signed February 29, 2020 and published March 4, 2020 at 85 FR 12855. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-03-04T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-10-25T00:00:00Z',
             'President of the United States, by later proclamation',
             'Federal Register — Proclamation 10294, Advancing the Safe Resumption of Global Travel During the COVID-19 Pandemic, 86 FR 59603',
             'https://www.federalregister.gov/documents/2021/10/28/2021-23645/advancing-the-safe-resumption-of-global-travel-during-the-covid-19-pandemic',
             'Proclamation 10294 revokes the COVID-19 entry suspensions, including Proclamation 9992, as part of resuming global travel. Read from Proclamation 10294 itself, signed October 25, 2021 and published October 28, 2021 at 86 FR 59603. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-10-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 36. Proclamation 9993 - Suspension of Entry as Immigrants and Nonimmigrants of Certain Additional Persons Who Pose a Risk of Transmitting 2019 Novel Coronavirus
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/03/16/2020-05578/suspension-of-entry-as-immigrants-and-nonimmigrants-of-certain-additional-persons-who-pose-a-risk-of';
  us := 'https://www.federalregister.gov/documents/2020/03/16/2020-05578/suspension-of-entry-as-immigrants-and-nonimmigrants-of-certain-additional-persons-who-pose-a-risk-of';

  SELECT id INTO m_proclamation_9993
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9993'
   LIMIT 1;

  IF m_proclamation_9993 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9993',
       'Suspension of Entry as Immigrants and Nonimmigrants of Certain Additional Persons Who Pose a Risk of Transmitting 2019 Novel Coronavirus',
       'Suspension of Entry as Immigrants and Nonimmigrants of Certain Additional Persons Who Pose a Risk of Transmitting 2019 Novel Coronavirus',
       'Signed 2020-03-11 and published at 85 FR 15045 on 2020-03-16. Barred entry of foreign nationals who had been in Europe''s Schengen Area in the prior 14 days, to slow the spread of the coronavirus.',
       NULL, TIMESTAMPTZ '2020-03-11T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9993","frCitation":"85 FR 15045","frDocumentNumber":"2020-05578"}'::jsonb)
    RETURNING id INTO m_proclamation_9993;
  END IF;

  IF m_proclamation_9993 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9993 AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9993, 'pandemic_preparedness', true, 'yea_supports',
         'The proclamation suspends entry of persons physically present in the Schengen Area during the 14 days before entry. Proclamation 10138 terminated it effective January 26, 2021.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9993 AND issue_key = 'travel_tourism') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9993, 'travel_tourism', false, 'yea_opposes',
         'The suspension covers immigrants and nonimmigrants recently present in the Schengen Area.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9993, 'trump', 'issued', true, TIMESTAMPTZ '2020-03-11T00:00:00Z', u,
       'Signed Proclamation 9993 on 2020-03-11. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9993 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-03-16T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9993 document record, 85 FR 15045',
             'https://www.federalregister.gov/documents/2020/03/16/2020-05578/suspension-of-entry-as-immigrants-and-nonimmigrants-of-certain-additional-persons-who-pose-a-risk-of',
             'Signed March 11, 2020 and published March 16, 2020 at 85 FR 15045. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-03-16T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-01-18T00:00:00Z',
             'President of the United States, by later proclamation',
             'Federal Register — Proclamation 10138, Terminating Suspensions of Entry Into the United States of Aliens Who Have Been Physically Present in the Schengen Area, the United Kingdom, the Republic of Ireland, and the Federative Republic of Brazil, 86 FR 6799',
             'https://www.federalregister.gov/documents/2021/01/22/2021-01634/terminating-suspensions-of-entry-into-the-united-states-of-aliens-who-have-been-physically-present',
             'Proclamation 10138 terminates Proclamation 9993, Proclamation 9996 and Proclamation 10041, effective January 26, 2021. Read from Proclamation 10138 itself, signed January 18, 2021 and published January 22, 2021 at 86 FR 6799. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-01-18T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 37. Proclamation 9994 - Declaring a National Emergency Concerning the Novel Coronavirus Disease (COVID-19) Outbreak
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/03/18/2020-05794/declaring-a-national-emergency-concerning-the-novel-coronavirus-disease-covid-19-outbreak';
  us := 'https://www.federalregister.gov/documents/2020/03/18/2020-05794/declaring-a-national-emergency-concerning-the-novel-coronavirus-disease-covid-19-outbreak';

  SELECT id INTO m_proclamation_9994
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9994'
   LIMIT 1;

  IF m_proclamation_9994 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9994',
       'Declaring a National Emergency Concerning the Novel Coronavirus Disease (COVID-19) Outbreak',
       'Declaring a National Emergency Concerning the Novel Coronavirus Disease (COVID-19) Outbreak',
       'Signed 2020-03-13 and published at 85 FR 15337 on 2020-03-18. Declared COVID-19 a national emergency starting March 1, 2020, unlocking federal emergency powers and disaster aid.',
       NULL, TIMESTAMPTZ '2020-03-13T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9994","frCitation":"85 FR 15337","frDocumentNumber":"2020-05794"}'::jsonb)
    RETURNING id INTO m_proclamation_9994;
  END IF;

  IF m_proclamation_9994 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9994 AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9994, 'pandemic_preparedness', true, 'yea_supports',
         'The proclamation declares that the COVID-19 outbreak in the United States constitutes a national emergency, beginning March 1, 2020, and directs emergency authorities.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9994 AND issue_key = 'disaster_resilience') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9994, 'disaster_resilience', false, 'yea_supports',
         'The declaration makes emergency authorities available to respond to the outbreak.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9994, 'trump', 'issued', true, TIMESTAMPTZ '2020-03-13T00:00:00Z', u,
       'Signed Proclamation 9994 on 2020-03-13. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9994 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-03-18T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9994 document record, 85 FR 15337',
             'https://www.federalregister.gov/documents/2020/03/18/2020-05794/declaring-a-national-emergency-concerning-the-novel-coronavirus-disease-covid-19-outbreak',
             'Signed March 13, 2020 and published March 18, 2020 at 85 FR 15337. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-03-18T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 38. Proclamation 9996 - Suspension of Entry as Immigrants and Nonimmigrants of Certain Additional Persons Who Pose a Risk of Transmitting 2019 Novel Coronavirus
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/03/18/2020-05797/suspension-of-entry-as-immigrants-and-nonimmigrants-of-certain-additional-persons-who-pose-a-risk-of';
  us := 'https://www.federalregister.gov/documents/2020/03/18/2020-05797/suspension-of-entry-as-immigrants-and-nonimmigrants-of-certain-additional-persons-who-pose-a-risk-of';

  SELECT id INTO m_proclamation_9996
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 9996'
   LIMIT 1;

  IF m_proclamation_9996 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9996',
       'Suspension of Entry as Immigrants and Nonimmigrants of Certain Additional Persons Who Pose a Risk of Transmitting 2019 Novel Coronavirus',
       'Suspension of Entry as Immigrants and Nonimmigrants of Certain Additional Persons Who Pose a Risk of Transmitting 2019 Novel Coronavirus',
       'Signed 2020-03-14 and published at 85 FR 15341 on 2020-03-18. Extended the COVID travel ban to people who had been in the United Kingdom or Ireland in the prior 14 days.',
       NULL, TIMESTAMPTZ '2020-03-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"9996","frCitation":"85 FR 15341","frDocumentNumber":"2020-05797"}'::jsonb)
    RETURNING id INTO m_proclamation_9996;
  END IF;

  IF m_proclamation_9996 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9996 AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9996, 'pandemic_preparedness', true, 'yea_supports',
         'The proclamation suspends entry of persons physically present in the United Kingdom or Ireland during the 14 days before entry. Proclamation 10138 terminated it effective January 26, 2021.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_9996 AND issue_key = 'travel_tourism') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_9996, 'travel_tourism', false, 'yea_opposes',
         'The suspension covers immigrants and nonimmigrants recently present in the UK or Ireland.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_9996, 'trump', 'issued', true, TIMESTAMPTZ '2020-03-14T00:00:00Z', u,
       'Signed Proclamation 9996 on 2020-03-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_9996 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-03-18T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 9996 document record, 85 FR 15341',
             'https://www.federalregister.gov/documents/2020/03/18/2020-05797/suspension-of-entry-as-immigrants-and-nonimmigrants-of-certain-additional-persons-who-pose-a-risk-of',
             'Signed March 14, 2020 and published March 18, 2020 at 85 FR 15341. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-03-18T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-01-18T00:00:00Z',
             'President of the United States, by later proclamation',
             'Federal Register — Proclamation 10138, Terminating Suspensions of Entry Into the United States of Aliens Who Have Been Physically Present in the Schengen Area, the United Kingdom, the Republic of Ireland, and the Federative Republic of Brazil, 86 FR 6799',
             'https://www.federalregister.gov/documents/2021/01/22/2021-01634/terminating-suspensions-of-entry-into-the-united-states-of-aliens-who-have-been-physically-present',
             'Proclamation 10138 terminates Proclamation 9993, Proclamation 9996 and Proclamation 10041, effective January 26, 2021. Read from Proclamation 10138 itself, signed January 18, 2021 and published January 22, 2021 at 86 FR 6799. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-01-18T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 39. Proclamation 10014 - Suspension of Entry of Immigrants Who Present a Risk to the United States Labor Market During the Economic Recovery Following the 2019 Novel Coronavirus Outbreak
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/04/27/2020-09068/suspension-of-entry-of-immigrants-who-present-a-risk-to-the-united-states-labor-market-during-the';
  us := 'https://www.federalregister.gov/documents/2020/04/27/2020-09068/suspension-of-entry-of-immigrants-who-present-a-risk-to-the-united-states-labor-market-during-the';

  SELECT id INTO m_proclamation_10014
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10014'
   LIMIT 1;

  IF m_proclamation_10014 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10014',
       'Suspension of Entry of Immigrants Who Present a Risk to the United States Labor Market During the Economic Recovery Following the 2019 Novel Coronavirus Outbreak',
       'Suspension of Entry of Immigrants Who Present a Risk to the United States Labor Market During the Economic Recovery Following the 2019 Novel Coronavirus Outbreak',
       'Signed 2020-04-22 and published at 85 FR 23441 on 2020-04-27. Paused new green cards for 60 days during the COVID economic shutdown, citing the risk to American jobs.',
       NULL, TIMESTAMPTZ '2020-04-22T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10014","frCitation":"85 FR 23441","frDocumentNumber":"2020-09068"}'::jsonb)
    RETURNING id INTO m_proclamation_10014;
  END IF;

  IF m_proclamation_10014 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10014 AND issue_key = 'immig_legal') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10014, 'immig_legal', true, 'yea_supports',
         'Section 1 suspends entry of certain immigrants who present a risk to the United States labor market during the economic recovery following the COVID-19 outbreak. Proclamation 10149 revoked this proclamation on February 24, 2021.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10014 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10014, 'econ_workers', false, 'yea_supports',
         'The proclamation cites the risk immigrants present to the United States labor market during the economic recovery.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10014, 'trump', 'issued', true, TIMESTAMPTZ '2020-04-22T00:00:00Z', u,
       'Signed Proclamation 10014 on 2020-04-22. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10014 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-04-27T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10014 document record, 85 FR 23441',
             'https://www.federalregister.gov/documents/2020/04/27/2020-09068/suspension-of-entry-of-immigrants-who-present-a-risk-to-the-united-states-labor-market-during-the',
             'Signed April 22, 2020 and published April 27, 2020 at 85 FR 23441. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-04-27T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-02-24T00:00:00Z',
             'President of the United States, by later proclamation',
             'Federal Register — Proclamation 10149, Revoking Proclamation 10014, 86 FR 11847',
             'https://www.federalregister.gov/documents/2021/03/01/2021-04279/revoking-proclamation-10014',
             'Proclamation 10149 provides: "Proclamation 10014, section 1 of Proclamation 10052, and section 1 of Proclamation 10131 are revoked." Read from Proclamation 10149 itself, signed February 24, 2021 and published March 1, 2021 at 86 FR 11847. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-02-24T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 40. Proclamation 10041 - Suspension of Entry as Immigrants and Nonimmigrants of Certain Additional Persons Who Pose a Risk of Transmitting 2019 Novel Coronavirus
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/05/28/2020-11616/suspension-of-entry-as-immigrants-and-nonimmigrants-of-certain-additional-persons-who-pose-a-risk-of';
  us := 'https://www.federalregister.gov/documents/2020/05/28/2020-11616/suspension-of-entry-as-immigrants-and-nonimmigrants-of-certain-additional-persons-who-pose-a-risk-of';

  SELECT id INTO m_proclamation_10041
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10041'
   LIMIT 1;

  IF m_proclamation_10041 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10041',
       'Suspension of Entry as Immigrants and Nonimmigrants of Certain Additional Persons Who Pose a Risk of Transmitting 2019 Novel Coronavirus',
       'Suspension of Entry as Immigrants and Nonimmigrants of Certain Additional Persons Who Pose a Risk of Transmitting 2019 Novel Coronavirus',
       'Signed 2020-05-24 and published at 85 FR 31933 on 2020-05-28. Barred entry of foreign nationals who had been in Brazil in the prior 14 days, to slow the spread of the coronavirus.',
       NULL, TIMESTAMPTZ '2020-05-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10041","frCitation":"85 FR 31933","frDocumentNumber":"2020-11616"}'::jsonb)
    RETURNING id INTO m_proclamation_10041;
  END IF;

  IF m_proclamation_10041 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10041 AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10041, 'pandemic_preparedness', true, 'yea_supports',
         'The proclamation suspends entry of persons physically present in Brazil during the 14 days before entry. Proclamation 10138 terminated it effective January 26, 2021.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10041 AND issue_key = 'travel_tourism') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10041, 'travel_tourism', false, 'yea_opposes',
         'The suspension covers immigrants and nonimmigrants recently present in Brazil.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10041, 'trump', 'issued', true, TIMESTAMPTZ '2020-05-24T00:00:00Z', u,
       'Signed Proclamation 10041 on 2020-05-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10041 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-05-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10041 document record, 85 FR 31933',
             'https://www.federalregister.gov/documents/2020/05/28/2020-11616/suspension-of-entry-as-immigrants-and-nonimmigrants-of-certain-additional-persons-who-pose-a-risk-of',
             'Signed May 24, 2020 and published May 28, 2020 at 85 FR 31933. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-05-28T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-01-18T00:00:00Z',
             'President of the United States, by later proclamation',
             'Federal Register — Proclamation 10138, Terminating Suspensions of Entry Into the United States of Aliens Who Have Been Physically Present in the Schengen Area, the United Kingdom, the Republic of Ireland, and the Federative Republic of Brazil, 86 FR 6799',
             'https://www.federalregister.gov/documents/2021/01/22/2021-01634/terminating-suspensions-of-entry-into-the-united-states-of-aliens-who-have-been-physically-present',
             'Proclamation 10138 terminates Proclamation 9993, Proclamation 9996 and Proclamation 10041, effective January 26, 2021. Read from Proclamation 10138 itself, signed January 18, 2021 and published January 22, 2021 at 86 FR 6799. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-01-18T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 41. Proclamation 10042 - Amendment to Proclamation of May 24, 2020, Suspending Entry as Immigrants and Nonimmigrants of Certain Additional Persons Who Pose a Risk of Transmitting 2019 Novel Coronavirus
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/05/28/2020-11670/amendment-to-proclamation-of-may-24-2020-suspending-entry-as-immigrants-and-nonimmigrants-of-certain';
  us := 'https://www.federalregister.gov/documents/2020/05/28/2020-11670/amendment-to-proclamation-of-may-24-2020-suspending-entry-as-immigrants-and-nonimmigrants-of-certain';

  SELECT id INTO m_proclamation_10042
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10042'
   LIMIT 1;

  IF m_proclamation_10042 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10042',
       'Amendment to Proclamation of May 24, 2020, Suspending Entry as Immigrants and Nonimmigrants of Certain Additional Persons Who Pose a Risk of Transmitting 2019 Novel Coronavirus',
       'Amendment to Proclamation of May 24, 2020, Suspending Entry as Immigrants and Nonimmigrants of Certain Additional Persons Who Pose a Risk of Transmitting 2019 Novel Coronavirus',
       'Signed 2020-05-25 and published at 85 FR 32291 on 2020-05-28. Fixed a wording problem in the Brazil COVID travel ban issued the day before, so the suspension applied as intended.',
       NULL, TIMESTAMPTZ '2020-05-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10042","frCitation":"85 FR 32291","frDocumentNumber":"2020-11670"}'::jsonb)
    RETURNING id INTO m_proclamation_10042;
  END IF;

  IF m_proclamation_10042 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10042 AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10042, 'pandemic_preparedness', true, 'yea_supports',
         'The proclamation amends the Proclamation of May 24, 2020 suspending entry of persons who pose a risk of transmitting 2019 novel coronavirus. Proclamation 10138 terminated Proclamation 10041.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10042, 'trump', 'issued', true, TIMESTAMPTZ '2020-05-25T00:00:00Z', u,
       'Signed Proclamation 10042 on 2020-05-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10042 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-05-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10042 document record, 85 FR 32291',
             'https://www.federalregister.gov/documents/2020/05/28/2020-11670/amendment-to-proclamation-of-may-24-2020-suspending-entry-as-immigrants-and-nonimmigrants-of-certain',
             'Signed May 25, 2020 and published May 28, 2020 at 85 FR 32291. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-05-28T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-01-18T00:00:00Z',
             'President of the United States, by later proclamation',
             'Federal Register — Proclamation 10138, Terminating Suspensions of Entry Into the United States of Aliens Who Have Been Physically Present in the Schengen Area, the United Kingdom, the Republic of Ireland, and the Federative Republic of Brazil, 86 FR 6799',
             'https://www.federalregister.gov/documents/2021/01/22/2021-01634/terminating-suspensions-of-entry-into-the-united-states-of-aliens-who-have-been-physically-present',
             'This proclamation amended Proclamation 10041, and Proclamation 10138 terminates Proclamation 10041 effective January 26, 2021. Read from Proclamation 10138 itself, signed January 18, 2021 and published January 22, 2021 at 86 FR 6799. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-01-18T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 42. Proclamation 10043 - Suspension of Entry as Nonimmigrants of Certain Students and Researchers From the People's Republic of China
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/06/04/2020-12217/suspension-of-entry-as-nonimmigrants-of-certain-students-and-researchers-from-the-peoples-republic';
  us := 'https://www.federalregister.gov/documents/2020/06/04/2020-12217/suspension-of-entry-as-nonimmigrants-of-certain-students-and-researchers-from-the-peoples-republic';

  SELECT id INTO m_proclamation_10043
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10043'
   LIMIT 1;

  IF m_proclamation_10043 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10043',
       'Suspension of Entry as Nonimmigrants of Certain Students and Researchers From the People''s Republic of China',
       'Suspension of Entry as Nonimmigrants of Certain Students and Researchers From the People''s Republic of China',
       'Signed 2020-05-29 and published at 85 FR 34353 on 2020-06-04. Barred entry of Chinese graduate students and researchers tied to China''s military-civil fusion strategy.',
       NULL, TIMESTAMPTZ '2020-05-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10043","frCitation":"85 FR 34353","frDocumentNumber":"2020-12217"}'::jsonb)
    RETURNING id INTO m_proclamation_10043;
  END IF;

  IF m_proclamation_10043 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10043 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10043, 'china_policy', true, 'yea_supports',
         'Section 1 suspends entry as nonimmigrants of certain graduate students and researchers from the People''s Republic of China connected to entities that support military-civil fusion.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10043 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10043, 'border_security', false, 'yea_supports',
         'The proclamation suspends and limits entry of the described nonimmigrants.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10043, 'trump', 'issued', true, TIMESTAMPTZ '2020-05-29T00:00:00Z', u,
       'Signed Proclamation 10043 on 2020-05-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10043 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-06-04T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10043 document record, 85 FR 34353',
             'https://www.federalregister.gov/documents/2020/06/04/2020-12217/suspension-of-entry-as-nonimmigrants-of-certain-students-and-researchers-from-the-peoples-republic',
             'Signed May 29, 2020 and published June 4, 2020 at 85 FR 34353. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-06-04T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 43. Proclamation 10049 - Modifying the Northeast Canyons and Seamounts Marine National Monument
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/06/11/2020-12823/modifying-the-northeast-canyons-and-seamounts-marine-national-monument';
  us := 'https://www.federalregister.gov/documents/2020/06/11/2020-12823/modifying-the-northeast-canyons-and-seamounts-marine-national-monument';

  SELECT id INTO m_proclamation_10049
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10049'
   LIMIT 1;

  IF m_proclamation_10049 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10049',
       'Modifying the Northeast Canyons and Seamounts Marine National Monument',
       'Modifying the Northeast Canyons and Seamounts Marine National Monument',
       'Signed 2020-06-05 and published at 85 FR 35793 on 2020-06-11. Reopened the Northeast Canyons and Seamounts Marine National Monument to commercial fishing.',
       NULL, TIMESTAMPTZ '2020-06-05T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10049","frCitation":"85 FR 35793","frDocumentNumber":"2020-12823"}'::jsonb)
    RETURNING id INTO m_proclamation_10049;
  END IF;

  IF m_proclamation_10049 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10049 AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10049, 'lands_energy', true, 'yea_supports',
         'The proclamation removes the commercial fishing prohibition in Proclamation 9496, stating that nothing in the prohibition shall be deemed to apply to commercial fishing carried out under Magnuson-Stevens and other applicable laws.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10049 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10049, 'rural_ag', false, 'yea_supports',
         'Commercial fishing is permitted within the monument under applicable fishery laws.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10049, 'trump', 'issued', true, TIMESTAMPTZ '2020-06-05T00:00:00Z', u,
       'Signed Proclamation 10049 on 2020-06-05. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10049 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-06-11T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10049 document record, 85 FR 35793',
             'https://www.federalregister.gov/documents/2020/06/11/2020-12823/modifying-the-northeast-canyons-and-seamounts-marine-national-monument',
             'Signed June 5, 2020 and published June 11, 2020 at 85 FR 35793. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-06-11T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-10-08T00:00:00Z',
             'President of the United States, by later proclamation',
             'Federal Register — Proclamation 10287, Northeast Canyons and Seamounts Marine National Monument, 86 FR 57349',
             'https://www.federalregister.gov/documents/2021/10/15/2021-22674/northeast-canyons-and-seamounts-marine-national-monument',
             'Proclamation 10287 provides that management of the Northeast Canyons and Seamounts Marine National Monument "shall be governed by the management provisions of Proclamation 9496," including the prohibition on commercial fishing, reversing this proclamation. Read from Proclamation 10287 itself, signed October 8, 2021 and published October 15, 2021 at 86 FR 57349. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-10-08T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-02-06T00:00:00Z',
             'President of the United States, by later proclamation',
             'Federal Register — Proclamation 11009, Unleashing American Commercial Fishing in the Atlantic, 91 FR 6489',
             'https://www.federalregister.gov/documents/2026/02/11/2026-02812/unleashing-american-commercial-fishing-in-the-atlantic',
             'Proclamation 11009 provides that "Proclamation 10287 is revoked and the Northeast Canyons and Seamounts Marine National Monument shall be managed in accordance with Proclamation 10049, which allows for commercial fishing within the monument." Read from Proclamation 11009 itself, signed February 6, 2026 and published February 11, 2026 at 91 FR 6489. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-02-06T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 44. Proclamation 10052 - Suspension of Entry of Immigrants and Nonimmigrants Who Present a Risk to the United States Labor Market During the Economic Recovery Following the 2019 Novel Coronavirus Outbreak
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/06/25/2020-13888/suspension-of-entry-of-immigrants-and-nonimmigrants-who-present-a-risk-to-the-united-states-labor';
  us := 'https://www.federalregister.gov/documents/2020/06/25/2020-13888/suspension-of-entry-of-immigrants-and-nonimmigrants-who-present-a-risk-to-the-united-states-labor';

  SELECT id INTO m_proclamation_10052
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10052'
   LIMIT 1;

  IF m_proclamation_10052 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10052',
       'Suspension of Entry of Immigrants and Nonimmigrants Who Present a Risk to the United States Labor Market During the Economic Recovery Following the 2019 Novel Coronavirus Outbreak',
       'Suspension of Entry of Immigrants and Nonimmigrants Who Present a Risk to the United States Labor Market During the Economic Recovery Following the 2019 Novel Coronavirus Outbreak',
       'Signed 2020-06-22 and published at 85 FR 38263 on 2020-06-25. Extended the pause on new green cards through the end of 2020 and added a pause on H-1B, H-2B, J and L work visas during the COVID downturn.',
       NULL, TIMESTAMPTZ '2020-06-22T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10052","frCitation":"85 FR 38263","frDocumentNumber":"2020-13888"}'::jsonb)
    RETURNING id INTO m_proclamation_10052;
  END IF;

  IF m_proclamation_10052 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10052 AND issue_key = 'immig_legal') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10052, 'immig_legal', true, 'yea_supports',
         'The proclamation continues the suspension in Proclamation 10014 and suspends entry of certain nonimmigrants, including H-1B, H-2B, J and L visa holders, through December 31, 2020. Proclamation 10149 revoked section 1 of this proclamation.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10052 AND issue_key = 'h1b_visas') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10052, 'h1b_visas', false, 'yea_opposes',
         'Section 2 suspends entry of certain H-1B nonimmigrants.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10052 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10052, 'econ_workers', false, 'yea_supports',
         'The proclamation cites the risk to the United States labor market during the economic recovery.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10052, 'trump', 'issued', true, TIMESTAMPTZ '2020-06-22T00:00:00Z', u,
       'Signed Proclamation 10052 on 2020-06-22. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10052 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-06-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10052 document record, 85 FR 38263',
             'https://www.federalregister.gov/documents/2020/06/25/2020-13888/suspension-of-entry-of-immigrants-and-nonimmigrants-who-present-a-risk-to-the-united-states-labor',
             'Signed June 22, 2020 and published June 25, 2020 at 85 FR 38263. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-06-25T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-02-24T00:00:00Z',
             'President of the United States, by later proclamation',
             'Federal Register — Proclamation 10149, Revoking Proclamation 10014, 86 FR 11847',
             'https://www.federalregister.gov/documents/2021/03/01/2021-04279/revoking-proclamation-10014',
             'Proclamation 10149 provides: "Proclamation 10014, section 1 of Proclamation 10052, and section 1 of Proclamation 10131 are revoked." Section 1 carried the suspension of immigrant entry. Read from Proclamation 10149 itself, signed February 24, 2021 and published March 1, 2021 at 86 FR 11847. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-02-24T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 45. Proclamation 10053 - To Take Certain Actions Under the United States- Mexico-Canada Agreement Implementation Act and for Other Purposes
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/07/01/2020-14448/to-take-certain-actions-under-the-united-states--mexico-canada-agreement-implementation-act-and-for';
  us := 'https://www.federalregister.gov/documents/2020/07/01/2020-14448/to-take-certain-actions-under-the-united-states--mexico-canada-agreement-implementation-act-and-for';

  SELECT id INTO m_proclamation_10053
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10053'
   LIMIT 1;

  IF m_proclamation_10053 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10053',
       'To Take Certain Actions Under the United States- Mexico-Canada Agreement Implementation Act and for Other Purposes',
       'To Take Certain Actions Under the United States- Mexico-Canada Agreement Implementation Act and for Other Purposes',
       'Signed 2020-06-29 and published at 85 FR 39821 on 2020-07-01. Put the USMCA trade deal into effect, setting the tariff rules for goods traded with Mexico and Canada.',
       NULL, TIMESTAMPTZ '2020-06-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10053","frCitation":"85 FR 39821","frDocumentNumber":"2020-14448"}'::jsonb)
    RETURNING id INTO m_proclamation_10053;
  END IF;

  IF m_proclamation_10053 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10053 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10053, 'econ_trade', true, 'yea_supports',
         'The proclamation modifies the Harmonized Tariff Schedule to implement the United States-Mexico-Canada Agreement, including preferential tariff treatment and tariff-rate quotas for certain originating goods of Canada.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10053, 'trump', 'issued', true, TIMESTAMPTZ '2020-06-29T00:00:00Z', u,
       'Signed Proclamation 10053 on 2020-06-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10053 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-07-01T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10053 document record, 85 FR 39821',
             'https://www.federalregister.gov/documents/2020/07/01/2020-14448/to-take-certain-actions-under-the-united-states--mexico-canada-agreement-implementation-act-and-for',
             'Signed June 29, 2020 and published July 1, 2020 at 85 FR 39821. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-07-01T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 46. Proclamation 10054 - Amendment to Proclamation 10052
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/07/02/2020-14510/amendment-to-proclamation-10052';
  us := 'https://www.federalregister.gov/documents/2020/07/02/2020-14510/amendment-to-proclamation-10052';

  SELECT id INTO m_proclamation_10054
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10054'
   LIMIT 1;

  IF m_proclamation_10054 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10054',
       'Amendment to Proclamation 10052',
       'Amendment to Proclamation 10052',
       'Signed 2020-06-29 and published at 85 FR 40085 on 2020-07-02. Clarified which visa holders were covered by the June 2020 pause on work visas.',
       NULL, TIMESTAMPTZ '2020-06-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10054","frCitation":"85 FR 40085","frDocumentNumber":"2020-14510"}'::jsonb)
    RETURNING id INTO m_proclamation_10054;
  END IF;

  IF m_proclamation_10054 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10054 AND issue_key = 'immig_legal') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10054, 'immig_legal', true, 'yea_supports',
         'Section 1 amends section 3(a)(ii) of Proclamation 10052, which suspended entry of certain nonimmigrants.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10054, 'trump', 'issued', true, TIMESTAMPTZ '2020-06-29T00:00:00Z', u,
       'Signed Proclamation 10054 on 2020-06-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10054 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-07-02T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10054 document record, 85 FR 40085',
             'https://www.federalregister.gov/documents/2020/07/02/2020-14510/amendment-to-proclamation-10052',
             'Signed June 29, 2020 and published July 2, 2020 at 85 FR 40085. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-07-02T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 47. Proclamation 10060 - Adjusting Imports of Aluminum Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/08/14/2020-17977/adjusting-imports-of-aluminum-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2020/08/14/2020-17977/adjusting-imports-of-aluminum-into-the-united-states';

  SELECT id INTO m_proclamation_10060
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10060'
   LIMIT 1;

  IF m_proclamation_10060 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10060',
       'Adjusting Imports of Aluminum Into the United States',
       'Adjusting Imports of Aluminum Into the United States',
       'Signed 2020-08-06 and published at 85 FR 49921 on 2020-08-14. Put the 10 percent aluminum tariff back on non-alloyed unwrought aluminum from Canada.',
       NULL, TIMESTAMPTZ '2020-08-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10060","frCitation":"85 FR 49921","frDocumentNumber":"2020-17977"}'::jsonb)
    RETURNING id INTO m_proclamation_10060;
  END IF;

  IF m_proclamation_10060 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10060 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10060, 'tariffs_growth', true, 'yea_supports',
         'Clause 1 applies the additional 10 percent duty to imports of non-alloyed unwrought aluminum from Canada from August 16, 2020.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10060 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10060, 'econ_trade', false, 'yea_supports',
         'The proclamation adjusts imports of aluminum from Canada.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10060 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10060, 'tariffs_prices', false, 'yea_opposes',
         'The additional 10 percent duty raises the cost of the covered Canadian aluminum.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10060, 'trump', 'issued', true, TIMESTAMPTZ '2020-08-06T00:00:00Z', u,
       'Signed Proclamation 10060 on 2020-08-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10060 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-08-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10060 document record, 85 FR 49921',
             'https://www.federalregister.gov/documents/2020/08/14/2020-17977/adjusting-imports-of-aluminum-into-the-united-states',
             'Signed August 6, 2020 and published August 14, 2020 at 85 FR 49921. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-08-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 48. Proclamation 10064 - Adjusting Imports of Steel Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/09/02/2020-19595/adjusting-imports-of-steel-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2020/09/02/2020-19595/adjusting-imports-of-steel-into-the-united-states';

  SELECT id INTO m_proclamation_10064
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10064'
   LIMIT 1;

  IF m_proclamation_10064 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10064',
       'Adjusting Imports of Steel Into the United States',
       'Adjusting Imports of Steel Into the United States',
       'Signed 2020-08-28 and published at 85 FR 54877 on 2020-09-02. Lowered Brazil''s 2020 quota for a category of steel imports.',
       NULL, TIMESTAMPTZ '2020-08-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10064","frCitation":"85 FR 54877","frDocumentNumber":"2020-19595"}'::jsonb)
    RETURNING id INTO m_proclamation_10064;
  END IF;

  IF m_proclamation_10064 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10064 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10064, 'econ_trade', true, 'yea_supports',
         'Clause 1 sets the annual aggregate limit for Brazil under subheading 9903.80.57 for calendar year 2020, reverting to the prior limit in later years.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10064, 'trump', 'issued', true, TIMESTAMPTZ '2020-08-28T00:00:00Z', u,
       'Signed Proclamation 10064 on 2020-08-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10064 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-09-02T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10064 document record, 85 FR 54877',
             'https://www.federalregister.gov/documents/2020/09/02/2020-19595/adjusting-imports-of-steel-into-the-united-states',
             'Signed August 28, 2020 and published September 2, 2020 at 85 FR 54877. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-09-02T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 49. Proclamation 10101 - To Further Facilitate Positive Adjustment to Competition From Imports of Certain Crystalline Silicon Photovoltaic Cells (Whether or Not Partially or Fully Assembled Into Other Products)
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/10/16/2020-23108/to-further-facilitate-positive-adjustment-to-competition-from-imports-of-certain-crystalline-silicon';
  us := 'https://www.federalregister.gov/documents/2020/10/16/2020-23108/to-further-facilitate-positive-adjustment-to-competition-from-imports-of-certain-crystalline-silicon';

  SELECT id INTO m_proclamation_10101
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10101'
   LIMIT 1;

  IF m_proclamation_10101 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10101',
       'To Further Facilitate Positive Adjustment to Competition From Imports of Certain Crystalline Silicon Photovoltaic Cells (Whether or Not Partially or Fully Assembled Into Other Products)',
       'To Further Facilitate Positive Adjustment to Competition From Imports of Certain Crystalline Silicon Photovoltaic Cells (Whether or Not Partially or Fully Assembled Into Other Products)',
       'Signed 2020-10-10 and published at 85 FR 65639 on 2020-10-16. Applied the solar safeguard tariff to imported bifacial solar panels, which had been excluded, and set the tariff at 18 percent for the fourth year of the safeguard.',
       NULL, TIMESTAMPTZ '2020-10-10T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10101","frCitation":"85 FR 65639","frDocumentNumber":"2020-23108"}'::jsonb)
    RETURNING id INTO m_proclamation_10101;
  END IF;

  IF m_proclamation_10101 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10101 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10101, 'tariffs_growth', true, 'yea_supports',
         'The proclamation finds that the exclusion of bifacial panels impaired the effectiveness of the safeguard proclaimed in Proclamation 9693, revokes that exclusion, and adjusts the duty rate of the safeguard tariff for the fourth year of the safeguard measure to 18 percent.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10101 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10101, 'tariffs_prices', false, 'yea_opposes',
         'Bifacial panels become subject to the safeguard tariff.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10101, 'trump', 'issued', true, TIMESTAMPTZ '2020-10-10T00:00:00Z', u,
       'Signed Proclamation 10101 on 2020-10-10. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10101 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-10-16T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10101 document record, 85 FR 65639',
             'https://www.federalregister.gov/documents/2020/10/16/2020-23108/to-further-facilitate-positive-adjustment-to-competition-from-imports-of-certain-crystalline-silicon',
             'Signed October 10, 2020 and published October 16, 2020 at 85 FR 65639. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-10-16T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 50. Proclamation 10106 - Adjusting Imports of Aluminum Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/10/30/2020-24200/adjusting-imports-of-aluminum-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2020/10/30/2020-24200/adjusting-imports-of-aluminum-into-the-united-states';

  SELECT id INTO m_proclamation_10106
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10106'
   LIMIT 1;

  IF m_proclamation_10106 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10106',
       'Adjusting Imports of Aluminum Into the United States',
       'Adjusting Imports of Aluminum Into the United States',
       'Signed 2020-10-27 and published at 85 FR 68709 on 2020-10-30. Removed the 10 percent aluminum tariff on non-alloyed unwrought aluminum from Canada that had been reimposed in August 2020.',
       NULL, TIMESTAMPTZ '2020-10-27T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10106","frCitation":"85 FR 68709","frDocumentNumber":"2020-24200"}'::jsonb)
    RETURNING id INTO m_proclamation_10106;
  END IF;

  IF m_proclamation_10106 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10106 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10106, 'econ_trade', true, 'yea_supports',
         'Clause 2 removes the additional duty on imports of non-alloyed unwrought aluminum from Canada, retroactive to September 1, 2020.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10106 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10106, 'tariffs_prices', false, 'yea_supports',
         'Removing the additional duty lowers the cost of the covered Canadian aluminum.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10106, 'trump', 'issued', true, TIMESTAMPTZ '2020-10-27T00:00:00Z', u,
       'Signed Proclamation 10106 on 2020-10-27. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10106 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-10-30T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10106 document record, 85 FR 68709',
             'https://www.federalregister.gov/documents/2020/10/30/2020-24200/adjusting-imports-of-aluminum-into-the-united-states',
             'Signed October 27, 2020 and published October 30, 2020 at 85 FR 68709. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-10-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 51. Proclamation 10126 - Recognizing the Sovereignty of the Kingdom of Morocco Over the Western Sahara
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/12/15/2020-27738/recognizing-the-sovereignty-of-the-kingdom-of-morocco-over-the-western-sahara';
  us := 'https://www.federalregister.gov/documents/2020/12/15/2020-27738/recognizing-the-sovereignty-of-the-kingdom-of-morocco-over-the-western-sahara';

  SELECT id INTO m_proclamation_10126
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10126'
   LIMIT 1;

  IF m_proclamation_10126 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10126',
       'Recognizing the Sovereignty of the Kingdom of Morocco Over the Western Sahara',
       'Recognizing the Sovereignty of the Kingdom of Morocco Over the Western Sahara',
       'Signed 2020-12-04 and published at 85 FR 81329 on 2020-12-15. Officially recognized Morocco''s sovereignty over the entire Western Sahara.',
       NULL, TIMESTAMPTZ '2020-12-04T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10126","frCitation":"85 FR 81329","frDocumentNumber":"2020-27738"}'::jsonb)
    RETURNING id INTO m_proclamation_10126;
  END IF;

  IF m_proclamation_10126 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10126 AND issue_key = 'america_first_fp') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10126, 'america_first_fp', true, 'yea_supports',
         'The operative clause proclaims that the United States recognizes that the entire Western Sahara territory is part of the Kingdom of Morocco.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10126, 'trump', 'issued', true, TIMESTAMPTZ '2020-12-04T00:00:00Z', u,
       'Signed Proclamation 10126 on 2020-12-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10126 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-12-15T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10126 document record, 85 FR 81329',
             'https://www.federalregister.gov/documents/2020/12/15/2020-27738/recognizing-the-sovereignty-of-the-kingdom-of-morocco-over-the-western-sahara',
             'Signed December 4, 2020 and published December 15, 2020 at 85 FR 81329. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-12-15T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 52. Proclamation 10131 - Suspension of Entry of Immigrants and Nonimmigrants Who Continue To Present a Risk to the United States Labor Market During the Economic Recovery Following the 2019 Novel Coronavirus Outbreak
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2021/01/06/2021-00039/suspension-of-entry-of-immigrants-and-nonimmigrants-who-continue-to-present-a-risk-to-the-united';
  us := 'https://www.federalregister.gov/documents/2021/01/06/2021-00039/suspension-of-entry-of-immigrants-and-nonimmigrants-who-continue-to-present-a-risk-to-the-united';

  SELECT id INTO m_proclamation_10131
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10131'
   LIMIT 1;

  IF m_proclamation_10131 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10131',
       'Suspension of Entry of Immigrants and Nonimmigrants Who Continue To Present a Risk to the United States Labor Market During the Economic Recovery Following the 2019 Novel Coronavirus Outbreak',
       'Suspension of Entry of Immigrants and Nonimmigrants Who Continue To Present a Risk to the United States Labor Market During the Economic Recovery Following the 2019 Novel Coronavirus Outbreak',
       'Signed 2020-12-31 and published at 86 FR 417 on 2021-01-06. Extended the pause on new green cards and on several work visas through March 31, 2021.',
       NULL, TIMESTAMPTZ '2020-12-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10131","frCitation":"86 FR 417","frDocumentNumber":"2021-00039"}'::jsonb)
    RETURNING id INTO m_proclamation_10131;
  END IF;

  IF m_proclamation_10131 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10131 AND issue_key = 'immig_legal') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10131, 'immig_legal', true, 'yea_supports',
         'The proclamation continues the suspensions in Proclamations 10014 and 10052. Proclamation 10149 revoked section 1 of this proclamation on February 24, 2021.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10131 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10131, 'econ_workers', false, 'yea_supports',
         'The proclamation cites the continuing risk to the United States labor market.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10131, 'trump', 'issued', true, TIMESTAMPTZ '2020-12-31T00:00:00Z', u,
       'Signed Proclamation 10131 on 2020-12-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10131 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-06T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10131 document record, 86 FR 417',
             'https://www.federalregister.gov/documents/2021/01/06/2021-00039/suspension-of-entry-of-immigrants-and-nonimmigrants-who-continue-to-present-a-risk-to-the-united',
             'Signed December 31, 2020 and published January 6, 2021 at 86 FR 417. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2021-01-06T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-02-24T00:00:00Z',
             'President of the United States, by later proclamation',
             'Federal Register — Proclamation 10149, Revoking Proclamation 10014, 86 FR 11847',
             'https://www.federalregister.gov/documents/2021/03/01/2021-04279/revoking-proclamation-10014',
             'Proclamation 10149 provides: "Proclamation 10014, section 1 of Proclamation 10052, and section 1 of Proclamation 10131 are revoked." Section 1 carried the continued suspension. Read from Proclamation 10149 itself, signed February 24, 2021 and published March 1, 2021 at 86 FR 11847. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-02-24T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 53. Proclamation 10133 - To Continue Facilitating Positive Adjustment to Competition From Imports of Large Residential Washers
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2021/01/21/2021-01466/to-continue-facilitating-positive-adjustment-to-competition-from-imports-of-large-residential';
  us := 'https://www.federalregister.gov/documents/2021/01/21/2021-01466/to-continue-facilitating-positive-adjustment-to-competition-from-imports-of-large-residential';

  SELECT id INTO m_proclamation_10133
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10133'
   LIMIT 1;

  IF m_proclamation_10133 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10133',
       'To Continue Facilitating Positive Adjustment to Competition From Imports of Large Residential Washers',
       'To Continue Facilitating Positive Adjustment to Competition From Imports of Large Residential Washers',
       'Signed 2021-01-14 and published at 86 FR 6541 on 2021-01-21. Extended the safeguard tariffs and quota on imported washers for two more years.',
       NULL, TIMESTAMPTZ '2021-01-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10133","frCitation":"86 FR 6541","frDocumentNumber":"2021-01466"}'::jsonb)
    RETURNING id INTO m_proclamation_10133;
  END IF;

  IF m_proclamation_10133 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10133 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10133, 'tariffs_growth', true, 'yea_supports',
         'Clause 1 extends the measure applicable to imports of washers and covered parts, modifying the tariff schedule.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10133 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10133, 'tariffs_prices', false, 'yea_opposes',
         'Extending the safeguard continues the additional duties on imported washers.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10133, 'trump', 'issued', true, TIMESTAMPTZ '2021-01-14T00:00:00Z', u,
       'Signed Proclamation 10133 on 2021-01-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10133 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-21T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10133 document record, 86 FR 6541',
             'https://www.federalregister.gov/documents/2021/01/21/2021-01466/to-continue-facilitating-positive-adjustment-to-competition-from-imports-of-large-residential',
             'Signed January 14, 2021 and published January 21, 2021 at 86 FR 6541. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2021-01-21T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 54. Proclamation 10138 - Terminating Suspensions of Entry Into the United States of Aliens Who Have Been Physically Present in the Schengen Area, the United Kingdom, the Republic of Ireland, and the Federative Republic of Brazil
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2021/01/22/2021-01634/terminating-suspensions-of-entry-into-the-united-states-of-aliens-who-have-been-physically-present';
  us := 'https://www.federalregister.gov/documents/2021/01/22/2021-01634/terminating-suspensions-of-entry-into-the-united-states-of-aliens-who-have-been-physically-present';

  SELECT id INTO m_proclamation_10138
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10138'
   LIMIT 1;

  IF m_proclamation_10138 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10138',
       'Terminating Suspensions of Entry Into the United States of Aliens Who Have Been Physically Present in the Schengen Area, the United Kingdom, the Republic of Ireland, and the Federative Republic of Brazil',
       'Terminating Suspensions of Entry Into the United States of Aliens Who Have Been Physically Present in the Schengen Area, the United Kingdom, the Republic of Ireland, and the Federative Republic of Brazil',
       'Signed 2021-01-18 and published at 86 FR 6799 on 2021-01-22. Ended the COVID travel bans on people coming from Europe''s Schengen Area, the UK, Ireland and Brazil, effective January 26, 2021.',
       NULL, TIMESTAMPTZ '2021-01-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10138","frCitation":"86 FR 6799","frDocumentNumber":"2021-01634"}'::jsonb)
    RETURNING id INTO m_proclamation_10138;
  END IF;

  IF m_proclamation_10138 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10138 AND issue_key = 'travel_tourism') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10138, 'travel_tourism', true, 'yea_supports',
         'Section 1 terminates Proclamations 9993, 9996 and 10041 effective January 26, 2021, finding unrestricted entry from those places no longer detrimental.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10138 AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10138, 'pandemic_preparedness', false, 'yea_opposes',
         'The proclamation terminates the COVID-related suspensions of entry.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10138, 'trump', 'issued', true, TIMESTAMPTZ '2021-01-18T00:00:00Z', u,
       'Signed Proclamation 10138 on 2021-01-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10138 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-22T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10138 document record, 86 FR 6799',
             'https://www.federalregister.gov/documents/2021/01/22/2021-01634/terminating-suspensions-of-entry-into-the-united-states-of-aliens-who-have-been-physically-present',
             'Signed January 18, 2021 and published January 22, 2021 at 86 FR 6799. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2021-01-22T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 55. Proclamation 10139 - Adjusting Imports of Aluminum Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2021/01/25/2021-01711/adjusting-imports-of-aluminum-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2021/01/25/2021-01711/adjusting-imports-of-aluminum-into-the-united-states';

  SELECT id INTO m_proclamation_10139
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10139'
   LIMIT 1;

  IF m_proclamation_10139 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10139',
       'Adjusting Imports of Aluminum Into the United States',
       'Adjusting Imports of Aluminum Into the United States',
       'Signed 2021-01-19 and published at 86 FR 6825 on 2021-01-25. Exempted aluminum from the United Arab Emirates from the 10 percent aluminum tariff.',
       NULL, TIMESTAMPTZ '2021-01-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10139","frCitation":"86 FR 6825","frDocumentNumber":"2021-01711"}'::jsonb)
    RETURNING id INTO m_proclamation_10139;
  END IF;

  IF m_proclamation_10139 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10139 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10139, 'econ_trade', true, 'yea_supports',
         'Clause 1 amends clause 2 of Proclamation 9704 so that from February 3, 2021 the aluminum duty applies from all countries except Argentina, Australia, Canada, Mexico and the United Arab Emirates. Proclamation 10144 revoked this proclamation on February 1, 2021, before it took effect.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10139, 'trump', 'issued', true, TIMESTAMPTZ '2021-01-19T00:00:00Z', u,
       'Signed Proclamation 10139 on 2021-01-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10139 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10139 document record, 86 FR 6825',
             'https://www.federalregister.gov/documents/2021/01/25/2021-01711/adjusting-imports-of-aluminum-into-the-united-states',
             'Signed January 19, 2021 and published January 25, 2021 at 86 FR 6825. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2021-01-25T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-02-01T00:00:00Z',
             'President of the United States, by later proclamation',
             'Federal Register — Proclamation 10144, Adjusting Imports of Aluminum Into the United States, 86 FR 8265',
             'https://www.federalregister.gov/documents/2021/02/04/2021-02490/adjusting-imports-of-aluminum-into-the-united-states',
             'Proclamation 10144 states that "Proclamation 10139, including the Annex, is revoked," before its February 3, 2021 effective date. Read from Proclamation 10144 itself, signed February 1, 2021 and published February 4, 2021 at 86 FR 8265. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-02-01T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 56. Proclamation 10887 - Granting Pardons and Commutation of Sentences for Certain Offenses Relating to the Events at or Near the United States Capitol on January 6, 2021
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/29/2025-01950/granting-pardons-and-commutation-of-sentences-for-certain-offenses-relating-to-the-events-at-or-near';
  us := 'https://www.federalregister.gov/documents/2025/01/29/2025-01950/granting-pardons-and-commutation-of-sentences-for-certain-offenses-relating-to-the-events-at-or-near';

  SELECT id INTO m_proclamation_10887
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10887'
   LIMIT 1;

  IF m_proclamation_10887 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10887',
       'Granting Pardons and Commutation of Sentences for Certain Offenses Relating to the Events at or Near the United States Capitol on January 6, 2021',
       'Granting Pardons and Commutation of Sentences for Certain Offenses Relating to the Events at or Near the United States Capitol on January 6, 2021',
       'Signed 2025-01-20 and published at 90 FR 8331 on 2025-01-29. Pardoned nearly everyone convicted of offenses tied to January 6, 2021 at the Capitol, and commuted the sentences of 14 others to time served.',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10887","frCitation":"90 FR 8331","frDocumentNumber":"2025-01950"}'::jsonb)
    RETURNING id INTO m_proclamation_10887;
  END IF;

  IF m_proclamation_10887 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10887 AND issue_key = 'pardon_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10887, 'pardon_power', true, 'yea_supports',
         'The proclamation commutes the sentences of named individuals, including Stewart Rhodes, to time served, and grants a full, complete and unconditional pardon to all other individuals convicted of offenses related to events at or near the United States Capitol on January 6, 2021.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10887 AND issue_key = 'justice_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10887, 'justice_reform', false, 'yea_supports',
         'The proclamation states it ends a grave national injustice and grants pardons and commutations.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10887, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u,
       'Signed Proclamation 10887 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10887 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10887 document record, 90 FR 8331',
             'https://www.federalregister.gov/documents/2025/01/29/2025-01950/granting-pardons-and-commutation-of-sentences-for-certain-offenses-relating-to-the-events-at-or-near',
             'Signed January 20, 2025 and published January 29, 2025 at 90 FR 8331. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 57. Proclamation 10895 - Adjusting Imports of Aluminum Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/18/2025-02832/adjusting-imports-of-aluminum-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2025/02/18/2025-02832/adjusting-imports-of-aluminum-into-the-united-states';

  SELECT id INTO m_proclamation_10895
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10895'
   LIMIT 1;

  IF m_proclamation_10895 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10895',
       'Adjusting Imports of Aluminum Into the United States',
       'Adjusting Imports of Aluminum Into the United States',
       'Signed 2025-02-10 and published at 90 FR 9807 on 2025-02-18. Ended the country exemptions and quota deals on aluminum and restored the aluminum tariff for all countries, raising it to 25 percent.',
       NULL, TIMESTAMPTZ '2025-02-10T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10895","frCitation":"90 FR 9807","frDocumentNumber":"2025-02832"}'::jsonb)
    RETURNING id INTO m_proclamation_10895;
  END IF;

  IF m_proclamation_10895 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10895 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10895, 'tariffs_growth', true, 'yea_supports',
         'The proclamation makes ineffective the arrangements for aluminum from Argentina, Australia, Canada, Mexico, the European Union and the United Kingdom, and increases the aluminum duty.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10895 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10895, 'econ_trade', false, 'yea_supports',
         'Country arrangements displacing the section 232 aluminum duty are ended.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10895 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10895, 'tariffs_prices', false, 'yea_opposes',
         'The restored and increased duty raises the cost of imported aluminum.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10895, 'trump', 'issued', true, TIMESTAMPTZ '2025-02-10T00:00:00Z', u,
       'Signed Proclamation 10895 on 2025-02-10. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10895 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-18T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10895 document record, 90 FR 9807',
             'https://www.federalregister.gov/documents/2025/02/18/2025-02832/adjusting-imports-of-aluminum-into-the-united-states',
             'Signed February 10, 2025 and published February 18, 2025 at 90 FR 9807. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-18T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 58. Proclamation 10908 - Adjusting Imports of Automobiles and Automobile Parts Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/03/2025-05930/adjusting-imports-of-automobiles-and-automobile-parts-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2025/04/03/2025-05930/adjusting-imports-of-automobiles-and-automobile-parts-into-the-united-states';

  SELECT id INTO m_proclamation_10908
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10908'
   LIMIT 1;

  IF m_proclamation_10908 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10908',
       'Adjusting Imports of Automobiles and Automobile Parts Into the United States',
       'Adjusting Imports of Automobiles and Automobile Parts Into the United States',
       'Signed 2025-03-26 and published at 90 FR 14705 on 2025-04-03. Put a 25 percent tariff on imported cars and certain auto parts on national security grounds.',
       NULL, TIMESTAMPTZ '2025-03-26T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10908","frCitation":"90 FR 14705","frDocumentNumber":"2025-05930"}'::jsonb)
    RETURNING id INTO m_proclamation_10908;
  END IF;

  IF m_proclamation_10908 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10908 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10908, 'tariffs_growth', true, 'yea_supports',
         'Imports of automobiles and parts in Annex I are subject to a 25 percent tariff from April 3, 2025 for automobiles and no later than May 3, 2025 for parts.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10908 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10908, 'econ_trade', false, 'yea_supports',
         'The proclamation adjusts imports of automobiles and automobile parts under section 232.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10908 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10908, 'tariffs_prices', false, 'yea_opposes',
         'The 25 percent tariff raises the cost of imported automobiles and parts.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10908, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-26T00:00:00Z', u,
       'Signed Proclamation 10908 on 2025-03-26. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10908 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10908 document record, 90 FR 14705',
             'https://www.federalregister.gov/documents/2025/04/03/2025-05930/adjusting-imports-of-automobiles-and-automobile-parts-into-the-united-states',
             'Signed March 26, 2025 and published April 3, 2025 at 90 FR 14705. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 59. Proclamation 10914 - Regulatory Relief for Certain Stationary Sources To Promote American Energy
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/21/2025-06936/regulatory-relief-for-certain-stationary-sources-to-promote-american-energy';
  us := 'https://www.federalregister.gov/documents/2025/04/21/2025-06936/regulatory-relief-for-certain-stationary-sources-to-promote-american-energy';

  SELECT id INTO m_proclamation_10914
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10914'
   LIMIT 1;

  IF m_proclamation_10914 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10914',
       'Regulatory Relief for Certain Stationary Sources To Promote American Energy',
       'Regulatory Relief for Certain Stationary Sources To Promote American Energy',
       'Signed 2025-04-08 and published at 90 FR 16777 on 2025-04-21. Gave coal-fired power plants a two-year exemption from the EPA''s stricter mercury and air toxics limits.',
       NULL, TIMESTAMPTZ '2025-04-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10914","frCitation":"90 FR 16777","frDocumentNumber":"2025-06936"}'::jsonb)
    RETURNING id INTO m_proclamation_10914;
  END IF;

  IF m_proclamation_10914 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10914 AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10914, 'energy_production', true, 'yea_supports',
         'The proclamation exempts listed stationary sources from the 2024 MATS rule for two years, through July 8, 2029, finding the technology to implement the rule is not available and the exemption is in the national security interest.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10914 AND issue_key = 'air_quality') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10914, 'air_quality', false, 'yea_opposes',
         'During the exemption the sources remain subject to the MATS requirements as they existed before the 2024 rule.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10914, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-08T00:00:00Z', u,
       'Signed Proclamation 10914 on 2025-04-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10914 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-21T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10914 document record, 90 FR 16777',
             'https://www.federalregister.gov/documents/2025/04/21/2025-06936/regulatory-relief-for-certain-stationary-sources-to-promote-american-energy',
             'Signed April 8, 2025 and published April 21, 2025 at 90 FR 16777. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-21T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 60. Proclamation 10918 - Unleashing American Commercial Fishing in the Pacific
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/22/2025-07060/unleashing-american-commercial-fishing-in-the-pacific';
  us := 'https://www.federalregister.gov/documents/2025/04/22/2025-07060/unleashing-american-commercial-fishing-in-the-pacific';

  SELECT id INTO m_proclamation_10918
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10918'
   LIMIT 1;

  IF m_proclamation_10918 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10918',
       'Unleashing American Commercial Fishing in the Pacific',
       'Unleashing American Commercial Fishing in the Pacific',
       'Signed 2025-04-17 and published at 90 FR 16987 on 2025-04-22. Opened parts of the Pacific Remote Islands Marine National Monument to commercial fishing by U.S. vessels.',
       NULL, TIMESTAMPTZ '2025-04-17T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10918","frCitation":"90 FR 16987","frDocumentNumber":"2025-07060"}'::jsonb)
    RETURNING id INTO m_proclamation_10918;
  END IF;

  IF m_proclamation_10918 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10918 AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10918, 'lands_energy', true, 'yea_supports',
         'The proclamation replaces the management language of Proclamation 9173 and allows commercial fishing in the monument expansion area.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10918 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10918, 'rural_ag', false, 'yea_supports',
         'The proclamation is titled to unleash American commercial fishing in the Pacific.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10918, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-17T00:00:00Z', u,
       'Signed Proclamation 10918 on 2025-04-17. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10918 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-22T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10918 document record, 90 FR 16987',
             'https://www.federalregister.gov/documents/2025/04/22/2025-07060/unleashing-american-commercial-fishing-in-the-pacific',
             'Signed April 17, 2025 and published April 22, 2025 at 90 FR 16987. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-22T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 61. Proclamation 10925 - Amendments to Adjusting Imports of Automobiles and Automobile Parts Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/05/02/2025-07833/amendments-to-adjusting-imports-of-automobiles-and-automobile-parts-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2025/05/02/2025-07833/amendments-to-adjusting-imports-of-automobiles-and-automobile-parts-into-the-united-states';

  SELECT id INTO m_proclamation_10925
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10925'
   LIMIT 1;

  IF m_proclamation_10925 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10925',
       'Amendments to Adjusting Imports of Automobiles and Automobile Parts Into the United States',
       'Amendments to Adjusting Imports of Automobiles and Automobile Parts Into the United States',
       'Signed 2025-04-29 and published at 90 FR 18899 on 2025-05-02. Gave U.S. automakers a credit against the new auto parts tariffs, worth 15 percent of a U.S.-assembled car''s value in the first year and 10 percent in the second.',
       NULL, TIMESTAMPTZ '2025-04-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10925","frCitation":"90 FR 18899","frDocumentNumber":"2025-07833"}'::jsonb)
    RETURNING id INTO m_proclamation_10925;
  END IF;

  IF m_proclamation_10925 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10925 AND issue_key = 'econ_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10925, 'econ_growth', true, 'yea_supports',
         'The proclamation modifies Proclamation 10908 by providing an import adjustment offset for automobile parts used in automobiles assembled in the United States.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10925 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10925, 'tariffs_prices', false, 'yea_supports',
         'The offset reduces duties assessed on automobile parts for U.S.-assembled vehicles.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10925, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-29T00:00:00Z', u,
       'Signed Proclamation 10925 on 2025-04-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10925 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-05-02T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10925 document record, 90 FR 18899',
             'https://www.federalregister.gov/documents/2025/05/02/2025-07833/amendments-to-adjusting-imports-of-automobiles-and-automobile-parts-into-the-united-states',
             'Signed April 29, 2025 and published May 2, 2025 at 90 FR 18899. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-05-02T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 62. Proclamation 10935 - Establishing Project Homecoming
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/05/14/2025-08673/establishing-project-homecoming';
  us := 'https://www.federalregister.gov/documents/2025/05/14/2025-08673/establishing-project-homecoming';

  SELECT id INTO m_proclamation_10935
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10935'
   LIMIT 1;

  IF m_proclamation_10935 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10935',
       'Establishing Project Homecoming',
       'Establishing Project Homecoming',
       'Signed 2025-05-09 and published at 90 FR 20357 on 2025-05-14. Created Project Homecoming, offering illegal immigrants free government-paid flights and help to leave the country voluntarily.',
       NULL, TIMESTAMPTZ '2025-05-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10935","frCitation":"90 FR 20357","frDocumentNumber":"2025-08673"}'::jsonb)
    RETURNING id INTO m_proclamation_10935;
  END IF;

  IF m_proclamation_10935 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10935 AND issue_key = 'deportations') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10935, 'deportations', true, 'yea_supports',
         'Section 1 directs the creation of processes for illegal aliens to rapidly depart the United States, including through the CBP Home application, with flights funded by the Federal Government for those voluntarily and permanently departing.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10935, 'trump', 'issued', true, TIMESTAMPTZ '2025-05-09T00:00:00Z', u,
       'Signed Proclamation 10935 on 2025-05-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10935 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-05-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10935 document record, 90 FR 20357',
             'https://www.federalregister.gov/documents/2025/05/14/2025-08673/establishing-project-homecoming',
             'Signed May 9, 2025 and published May 14, 2025 at 90 FR 20357. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-05-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 63. Proclamation 10947 - Adjusting Imports of Aluminum and Steel Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/06/09/2025-10524/adjusting-imports-of-aluminum-and-steel-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2025/06/09/2025-10524/adjusting-imports-of-aluminum-and-steel-into-the-united-states';

  SELECT id INTO m_proclamation_10947
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10947'
   LIMIT 1;

  IF m_proclamation_10947 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10947',
       'Adjusting Imports of Aluminum and Steel Into the United States',
       'Adjusting Imports of Aluminum and Steel Into the United States',
       'Signed 2025-06-03 and published at 90 FR 24199 on 2025-06-09. Doubled the steel and aluminum tariffs from 25 percent to 50 percent.',
       NULL, TIMESTAMPTZ '2025-06-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10947","frCitation":"90 FR 24199","frDocumentNumber":"2025-10524"}'::jsonb)
    RETURNING id INTO m_proclamation_10947;
  END IF;

  IF m_proclamation_10947 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10947 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10947, 'tariffs_growth', true, 'yea_supports',
         'Clause 1 increases the tariff rates proclaimed under the steel and aluminum proclamations from an additional 25 percent to an additional 50 percent, effective June 4, 2025.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10947 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10947, 'econ_trade', false, 'yea_supports',
         'The proclamation adjusts imports of aluminum and steel.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10947 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10947, 'tariffs_prices', false, 'yea_opposes',
         'Doubling the duty raises the cost of imported steel and aluminum.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10947, 'trump', 'issued', true, TIMESTAMPTZ '2025-06-03T00:00:00Z', u,
       'Signed Proclamation 10947 on 2025-06-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10947 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-06-09T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10947 document record, 90 FR 24199',
             'https://www.federalregister.gov/documents/2025/06/09/2025-10524/adjusting-imports-of-aluminum-and-steel-into-the-united-states',
             'Signed June 3, 2025 and published June 9, 2025 at 90 FR 24199. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-06-09T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 64. Proclamation 10948 - Enhancing National Security by Addressing Risks at Harvard University
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/06/10/2025-10668/enhancing-national-security-by-addressing-risks-at-harvard-university';
  us := 'https://www.federalregister.gov/documents/2025/06/10/2025-10668/enhancing-national-security-by-addressing-risks-at-harvard-university';

  SELECT id INTO m_proclamation_10948
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10948'
   LIMIT 1;

  IF m_proclamation_10948 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10948',
       'Enhancing National Security by Addressing Risks at Harvard University',
       'Enhancing National Security by Addressing Risks at Harvard University',
       'Signed 2025-06-04 and published at 90 FR 24493 on 2025-06-10. Suspended entry of foreign students and exchange visitors coming to study at Harvard University for six months.',
       NULL, TIMESTAMPTZ '2025-06-04T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10948","frCitation":"90 FR 24493","frDocumentNumber":"2025-10668"}'::jsonb)
    RETURNING id INTO m_proclamation_10948;
  END IF;

  IF m_proclamation_10948 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10948 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10948, 'border_security', true, 'yea_supports',
         'Section 1 suspends entry of aliens coming to pursue a course of study at Harvard University on F or M visas or as J exchange visitors, expiring after 6 months absent extension.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10948, 'trump', 'issued', true, TIMESTAMPTZ '2025-06-04T00:00:00Z', u,
       'Signed Proclamation 10948 on 2025-06-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10948 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-06-10T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10948 document record, 90 FR 24493',
             'https://www.federalregister.gov/documents/2025/06/10/2025-10668/enhancing-national-security-by-addressing-risks-at-harvard-university',
             'Signed June 4, 2025 and published June 10, 2025 at 90 FR 24493. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-06-10T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 65. Proclamation 10956 - Regulatory Relief for Certain Stationary Sources To Further Promote American Energy
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/07/23/2025-13883/regulatory-relief-for-certain-stationary-sources-to-further-promote-american-energy';
  us := 'https://www.federalregister.gov/documents/2025/07/23/2025-13883/regulatory-relief-for-certain-stationary-sources-to-further-promote-american-energy';

  SELECT id INTO m_proclamation_10956
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10956'
   LIMIT 1;

  IF m_proclamation_10956 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10956',
       'Regulatory Relief for Certain Stationary Sources To Further Promote American Energy',
       'Regulatory Relief for Certain Stationary Sources To Further Promote American Energy',
       'Signed 2025-07-17 and published at 90 FR 34583 on 2025-07-23. Extended regulatory relief from the stricter mercury and air toxics limits for certain power plants.',
       NULL, TIMESTAMPTZ '2025-07-17T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10956","frCitation":"90 FR 34583","frDocumentNumber":"2025-13883"}'::jsonb)
    RETURNING id INTO m_proclamation_10956;
  END IF;

  IF m_proclamation_10956 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10956 AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10956, 'energy_production', true, 'yea_supports',
         'The proclamation grants listed stationary sources a two-year exemption from the 2024 MATS rule compliance obligations.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10956 AND issue_key = 'air_quality') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10956, 'air_quality', false, 'yea_opposes',
         'During the exemption the sources remain subject to MATS as it existed before the rule.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10956, 'trump', 'issued', true, TIMESTAMPTZ '2025-07-17T00:00:00Z', u,
       'Signed Proclamation 10956 on 2025-07-17. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10956 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-07-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10956 document record, 90 FR 34583',
             'https://www.federalregister.gov/documents/2025/07/23/2025-13883/regulatory-relief-for-certain-stationary-sources-to-further-promote-american-energy',
             'Signed July 17, 2025 and published July 23, 2025 at 90 FR 34583. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-07-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 66. Proclamation 10957 - Regulatory Relief for Certain Stationary Sources To Promote American Chemical Manufacturing Security
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/07/23/2025-13890/regulatory-relief-for-certain-stationary-sources-to-promote-american-chemical-manufacturing-security';
  us := 'https://www.federalregister.gov/documents/2025/07/23/2025-13890/regulatory-relief-for-certain-stationary-sources-to-promote-american-chemical-manufacturing-security';

  SELECT id INTO m_proclamation_10957
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10957'
   LIMIT 1;

  IF m_proclamation_10957 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10957',
       'Regulatory Relief for Certain Stationary Sources To Promote American Chemical Manufacturing Security',
       'Regulatory Relief for Certain Stationary Sources To Promote American Chemical Manufacturing Security',
       'Signed 2025-07-17 and published at 90 FR 34587 on 2025-07-23. Gave certain chemical plants a two-year exemption from stricter hazardous air pollutant limits.',
       NULL, TIMESTAMPTZ '2025-07-17T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10957","frCitation":"90 FR 34587","frDocumentNumber":"2025-13890"}'::jsonb)
    RETURNING id INTO m_proclamation_10957;
  END IF;

  IF m_proclamation_10957 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10957 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10957, 'gov_regulation', true, 'yea_opposes',
         'The exemption extends compliance deadlines under the HON Rule by 2 years for listed sources, which remain subject to the standards in effect before that rule.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10957 AND issue_key = 'air_quality') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10957, 'air_quality', false, 'yea_opposes',
         'Listed sources remain subject to the pre-HON Rule standards during the exemption.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10957, 'trump', 'issued', true, TIMESTAMPTZ '2025-07-17T00:00:00Z', u,
       'Signed Proclamation 10957 on 2025-07-17. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10957 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-07-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10957 document record, 90 FR 34587',
             'https://www.federalregister.gov/documents/2025/07/23/2025-13890/regulatory-relief-for-certain-stationary-sources-to-promote-american-chemical-manufacturing-security',
             'Signed July 17, 2025 and published July 23, 2025 at 90 FR 34587. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-07-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 67. Proclamation 10958 - Regulatory Relief for Certain Stationary Sources To Promote American Iron Ore Processing Security
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/07/23/2025-13923/regulatory-relief-for-certain-stationary-sources-to-promote-american-iron-ore-processing-security';
  us := 'https://www.federalregister.gov/documents/2025/07/23/2025-13923/regulatory-relief-for-certain-stationary-sources-to-promote-american-iron-ore-processing-security';

  SELECT id INTO m_proclamation_10958
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10958'
   LIMIT 1;

  IF m_proclamation_10958 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10958',
       'Regulatory Relief for Certain Stationary Sources To Promote American Iron Ore Processing Security',
       'Regulatory Relief for Certain Stationary Sources To Promote American Iron Ore Processing Security',
       'Signed 2025-07-17 and published at 90 FR 34743 on 2025-07-23. Gave taconite iron ore plants a two-year delay on stricter air pollution compliance deadlines.',
       NULL, TIMESTAMPTZ '2025-07-17T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10958","frCitation":"90 FR 34743","frDocumentNumber":"2025-13923"}'::jsonb)
    RETURNING id INTO m_proclamation_10958;
  END IF;

  IF m_proclamation_10958 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10958 AND issue_key = 'mine_cleanup') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10958, 'mine_cleanup', true, 'yea_opposes',
         'The exemption extends compliance deadlines under the Taconite Rule by 2 years.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10958 AND issue_key = 'air_quality') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10958, 'air_quality', false, 'yea_opposes',
         'Listed sources remain subject to the standards in effect before the Taconite Rule during the exemption.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10958, 'trump', 'issued', true, TIMESTAMPTZ '2025-07-17T00:00:00Z', u,
       'Signed Proclamation 10958 on 2025-07-17. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10958 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-07-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10958 document record, 90 FR 34743',
             'https://www.federalregister.gov/documents/2025/07/23/2025-13923/regulatory-relief-for-certain-stationary-sources-to-promote-american-iron-ore-processing-security',
             'Signed July 17, 2025 and published July 23, 2025 at 90 FR 34743. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-07-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 68. Proclamation 10959 - Regulatory Relief for Certain Stationary Sources To Promote American Security With Respect to Sterile Medical Equipment
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/07/23/2025-13924/regulatory-relief-for-certain-stationary-sources-to-promote-american-security-with-respect-to';
  us := 'https://www.federalregister.gov/documents/2025/07/23/2025-13924/regulatory-relief-for-certain-stationary-sources-to-promote-american-security-with-respect-to';

  SELECT id INTO m_proclamation_10959
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10959'
   LIMIT 1;

  IF m_proclamation_10959 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10959',
       'Regulatory Relief for Certain Stationary Sources To Promote American Security With Respect to Sterile Medical Equipment',
       'Regulatory Relief for Certain Stationary Sources To Promote American Security With Respect to Sterile Medical Equipment',
       'Signed 2025-07-17 and published at 90 FR 34747 on 2025-07-23. Gave sterilizers of medical equipment a two-year delay on stricter ethylene oxide emission limits, citing supply of sterile medical equipment.',
       NULL, TIMESTAMPTZ '2025-07-17T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10959","frCitation":"90 FR 34747","frDocumentNumber":"2025-13924"}'::jsonb)
    RETURNING id INTO m_proclamation_10959;
  END IF;

  IF m_proclamation_10959 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10959 AND issue_key = 'food_drug_safety') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10959, 'food_drug_safety', true, 'yea_supports',
         'The exemption extends compliance deadlines under the EtO Rule by 2 years for listed sources.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10959 AND issue_key = 'air_quality') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10959, 'air_quality', false, 'yea_opposes',
         'During the exemption the sources remain subject to the standards in effect before the EtO Rule.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10959, 'trump', 'issued', true, TIMESTAMPTZ '2025-07-17T00:00:00Z', u,
       'Signed Proclamation 10959 on 2025-07-17. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10959 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-07-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10959 document record, 90 FR 34747',
             'https://www.federalregister.gov/documents/2025/07/23/2025-13924/regulatory-relief-for-certain-stationary-sources-to-promote-american-security-with-respect-to',
             'Signed July 17, 2025 and published July 23, 2025 at 90 FR 34747. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-07-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 69. Proclamation 10962 - Adjusting Imports of Copper Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/08/05/2025-14893/adjusting-imports-of-copper-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2025/08/05/2025-14893/adjusting-imports-of-copper-into-the-united-states';

  SELECT id INTO m_proclamation_10962
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10962'
   LIMIT 1;

  IF m_proclamation_10962 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10962',
       'Adjusting Imports of Copper Into the United States',
       'Adjusting Imports of Copper Into the United States',
       'Signed 2025-07-30 and published at 90 FR 37727 on 2025-08-05. Put a 50 percent tariff on imported semi-finished copper products and copper-intensive goods.',
       NULL, TIMESTAMPTZ '2025-07-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10962","frCitation":"90 FR 37727","frDocumentNumber":"2025-14893"}'::jsonb)
    RETURNING id INTO m_proclamation_10962;
  END IF;

  IF m_proclamation_10962 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10962 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10962, 'tariffs_growth', true, 'yea_supports',
         'Imports of semi-finished copper products and intensive copper derivative products are subject to a 50 percent tariff from August 1, 2025.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10962 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10962, 'econ_trade', false, 'yea_supports',
         'The proclamation adjusts imports of copper under section 232.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10962 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10962, 'tariffs_prices', false, 'yea_opposes',
         'The 50 percent tariff raises the cost of imported copper products.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10962, 'trump', 'issued', true, TIMESTAMPTZ '2025-07-30T00:00:00Z', u,
       'Signed Proclamation 10962 on 2025-07-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10962 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-05T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10962 document record, 90 FR 37727',
             'https://www.federalregister.gov/documents/2025/08/05/2025-14893/adjusting-imports-of-copper-into-the-united-states',
             'Signed July 30, 2025 and published August 5, 2025 at 90 FR 37727. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-08-05T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 70. Proclamation 10973 - Restriction on Entry of Certain Nonimmigrant Workers
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/09/24/2025-18601/restriction-on-entry-of-certain-nonimmigrant-workers';
  us := 'https://www.federalregister.gov/documents/2025/09/24/2025-18601/restriction-on-entry-of-certain-nonimmigrant-workers';

  SELECT id INTO m_proclamation_10973
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10973'
   LIMIT 1;

  IF m_proclamation_10973 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10973',
       'Restriction on Entry of Certain Nonimmigrant Workers',
       'Restriction on Entry of Certain Nonimmigrant Workers',
       'Signed 2025-09-19 and published at 90 FR 46027 on 2025-09-24. Required a $100,000 payment for new H-1B worker petitions, restricting entry of H-1B workers without it for 12 months.',
       NULL, TIMESTAMPTZ '2025-09-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10973","frCitation":"90 FR 46027","frDocumentNumber":"2025-18601"}'::jsonb)
    RETURNING id INTO m_proclamation_10973;
  END IF;

  IF m_proclamation_10973 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10973 AND issue_key = 'h1b_visas') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10973, 'h1b_visas', true, 'yea_opposes',
         'Section 1 restricts entry of H-1B specialty occupation nonimmigrants except where the petition is accompanied by a payment of $100,000, expiring after 12 months absent extension.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10973 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10973, 'econ_workers', false, 'yea_supports',
         'The proclamation says the H-1B program has been exploited to replace American workers and imposes the payment requirement.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10973, 'trump', 'issued', true, TIMESTAMPTZ '2025-09-19T00:00:00Z', u,
       'Signed Proclamation 10973 on 2025-09-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10973 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-09-24T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10973 document record, 90 FR 46027',
             'https://www.federalregister.gov/documents/2025/09/24/2025-18601/restriction-on-entry-of-certain-nonimmigrant-workers',
             'Signed September 19, 2025 and published September 24, 2025 at 90 FR 46027. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-09-24T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 71. Proclamation 10976 - Adjusting Imports of Timber, Lumber, and Their Derivative Products Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/10/06/2025-19482/adjusting-imports-of-timber-lumber-and-their-derivative-products-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2025/10/06/2025-19482/adjusting-imports-of-timber-lumber-and-their-derivative-products-into-the-united-states';

  SELECT id INTO m_proclamation_10976
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10976'
   LIMIT 1;

  IF m_proclamation_10976 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10976',
       'Adjusting Imports of Timber, Lumber, and Their Derivative Products Into the United States',
       'Adjusting Imports of Timber, Lumber, and Their Derivative Products Into the United States',
       'Signed 2025-09-29 and published at 90 FR 48127 on 2025-10-06. Put a 10 percent tariff on imported softwood lumber and 25 percent on upholstered wooden furniture, kitchen cabinets and vanities.',
       NULL, TIMESTAMPTZ '2025-09-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10976","frCitation":"90 FR 48127","frDocumentNumber":"2025-19482"}'::jsonb)
    RETURNING id INTO m_proclamation_10976;
  END IF;

  IF m_proclamation_10976 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10976 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10976, 'tariffs_growth', true, 'yea_supports',
         'Imports of softwood timber and lumber are subject to a 10 percent duty, and upholstered wooden products and kitchen cabinets and vanities to 25 percent.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10976 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10976, 'econ_trade', false, 'yea_supports',
         'The proclamation adjusts imports of timber, lumber and derivative products.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10976 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10976, 'tariffs_prices', false, 'yea_opposes',
         'The new duties raise the cost of the covered imported wood products.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10976, 'trump', 'issued', true, TIMESTAMPTZ '2025-09-29T00:00:00Z', u,
       'Signed Proclamation 10976 on 2025-09-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10976 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-10-06T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10976 document record, 90 FR 48127',
             'https://www.federalregister.gov/documents/2025/10/06/2025-19482/adjusting-imports-of-timber-lumber-and-their-derivative-products-into-the-united-states',
             'Signed September 29, 2025 and published October 6, 2025 at 90 FR 48127. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-10-06T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 72. Proclamation 10984 - Adjusting Imports of Medium- and Heavy-Duty Vehicles, Medium- and Heavy-Duty Vehicle Parts, and Buses Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/10/22/2025-19639/adjusting-imports-of-medium--and-heavy-duty-vehicles-medium--and-heavy-duty-vehicle-parts-and-buses';
  us := 'https://www.federalregister.gov/documents/2025/10/22/2025-19639/adjusting-imports-of-medium--and-heavy-duty-vehicles-medium--and-heavy-duty-vehicle-parts-and-buses';

  SELECT id INTO m_proclamation_10984
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10984'
   LIMIT 1;

  IF m_proclamation_10984 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10984',
       'Adjusting Imports of Medium- and Heavy-Duty Vehicles, Medium- and Heavy-Duty Vehicle Parts, and Buses Into the United States',
       'Adjusting Imports of Medium- and Heavy-Duty Vehicles, Medium- and Heavy-Duty Vehicle Parts, and Buses Into the United States',
       'Signed 2025-10-17 and published at 90 FR 48451 on 2025-10-22. Put a 25 percent tariff on imported medium and heavy trucks and truck parts, and 10 percent on buses.',
       NULL, TIMESTAMPTZ '2025-10-17T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10984","frCitation":"90 FR 48451","frDocumentNumber":"2025-19639"}'::jsonb)
    RETURNING id INTO m_proclamation_10984;
  END IF;

  IF m_proclamation_10984 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10984 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10984, 'tariffs_growth', true, 'yea_supports',
         'Imports of MHDVs and specified parts are subject to a 25 percent duty, and buses to 10 percent, from November 1, 2025.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10984 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10984, 'tariffs_prices', false, 'yea_opposes',
         'The new duties raise the cost of the covered imported vehicles.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10984, 'trump', 'issued', true, TIMESTAMPTZ '2025-10-17T00:00:00Z', u,
       'Signed Proclamation 10984 on 2025-10-17. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10984 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-10-22T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10984 document record, 90 FR 48451',
             'https://www.federalregister.gov/documents/2025/10/22/2025-19639/adjusting-imports-of-medium--and-heavy-duty-vehicles-medium--and-heavy-duty-vehicle-parts-and-buses',
             'Signed October 17, 2025 and published October 22, 2025 at 90 FR 48451. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-10-22T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 73. Proclamation 10987 - Regulatory Relief for Certain Stationary Sources To Promote American Mineral Security
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/11/03/2025-19775/regulatory-relief-for-certain-stationary-sources-to-promote-american-mineral-security';
  us := 'https://www.federalregister.gov/documents/2025/11/03/2025-19775/regulatory-relief-for-certain-stationary-sources-to-promote-american-mineral-security';

  SELECT id INTO m_proclamation_10987
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10987'
   LIMIT 1;

  IF m_proclamation_10987 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10987',
       'Regulatory Relief for Certain Stationary Sources To Promote American Mineral Security',
       'Regulatory Relief for Certain Stationary Sources To Promote American Mineral Security',
       'Signed 2025-10-24 and published at 90 FR 49211 on 2025-11-03. Gave copper smelters a two-year exemption from stricter air pollution compliance deadlines.',
       NULL, TIMESTAMPTZ '2025-10-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10987","frCitation":"90 FR 49211","frDocumentNumber":"2025-19775"}'::jsonb)
    RETURNING id INTO m_proclamation_10987;
  END IF;

  IF m_proclamation_10987 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10987 AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10987, 'lands_energy', true, 'yea_supports',
         'The exemption extends compliance deadlines under the Copper Rule by 2 years for listed sources.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10987 AND issue_key = 'air_quality') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10987, 'air_quality', false, 'yea_opposes',
         'Listed sources remain subject to the standards in effect before the Copper Rule during the exemption.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10987, 'trump', 'issued', true, TIMESTAMPTZ '2025-10-24T00:00:00Z', u,
       'Signed Proclamation 10987 on 2025-10-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10987 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-11-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10987 document record, 90 FR 49211',
             'https://www.federalregister.gov/documents/2025/11/03/2025-19775/regulatory-relief-for-certain-stationary-sources-to-promote-american-mineral-security',
             'Signed October 24, 2025 and published November 3, 2025 at 90 FR 49211. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-11-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 74. Proclamation 10989 - Granting Pardons for Certain Offenses Related to the 2020 Presidential Election
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/11/14/2025-19928/granting-pardons-for-certain-offenses-related-to-the-2020-presidential-election';
  us := 'https://www.federalregister.gov/documents/2025/11/14/2025-19928/granting-pardons-for-certain-offenses-related-to-the-2020-presidential-election';

  SELECT id INTO m_proclamation_10989
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10989'
   LIMIT 1;

  IF m_proclamation_10989 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10989',
       'Granting Pardons for Certain Offenses Related to the 2020 Presidential Election',
       'Granting Pardons for Certain Offenses Related to the 2020 Presidential Election',
       'Signed 2025-11-07 and published at 90 FR 51071 on 2025-11-14. Pardoned people accused or convicted over alternate elector slates and efforts to contest the 2020 presidential election results.',
       NULL, TIMESTAMPTZ '2025-11-07T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10989","frCitation":"90 FR 51071","frDocumentNumber":"2025-19928"}'::jsonb)
    RETURNING id INTO m_proclamation_10989;
  END IF;

  IF m_proclamation_10989 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10989 AND issue_key = 'pardon_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10989, 'pardon_power', true, 'yea_supports',
         'The proclamation grants a full, complete, and unconditional pardon to all United States citizens for conduct relating to slates of Presidential electors in connection with the 2020 Presidential Election and efforts to expose election fraud and vulnerabilities in the 2020 Presidential Election.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10989, 'trump', 'issued', true, TIMESTAMPTZ '2025-11-07T00:00:00Z', u,
       'Signed Proclamation 10989 on 2025-11-07. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10989 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-11-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10989 document record, 90 FR 51071',
             'https://www.federalregister.gov/documents/2025/11/14/2025-19928/granting-pardons-for-certain-offenses-related-to-the-2020-presidential-election',
             'Signed November 7, 2025 and published November 14, 2025 at 90 FR 51071. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-11-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 75. Proclamation 10993 - Regulatory Relief for Certain Stationary Sources To Promote American Coke Oven Processing Security
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/11/26/2025-21418/regulatory-relief-for-certain-stationary-sources-to-promote-american-coke-oven-processing-security';
  us := 'https://www.federalregister.gov/documents/2025/11/26/2025-21418/regulatory-relief-for-certain-stationary-sources-to-promote-american-coke-oven-processing-security';

  SELECT id INTO m_proclamation_10993
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10993'
   LIMIT 1;

  IF m_proclamation_10993 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10993',
       'Regulatory Relief for Certain Stationary Sources To Promote American Coke Oven Processing Security',
       'Regulatory Relief for Certain Stationary Sources To Promote American Coke Oven Processing Security',
       'Signed 2025-11-21 and published at 90 FR 54517 on 2025-11-26. Gave coke oven plants a two-year delay on stricter air pollution compliance deadlines.',
       NULL, TIMESTAMPTZ '2025-11-21T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10993","frCitation":"90 FR 54517","frDocumentNumber":"2025-21418"}'::jsonb)
    RETURNING id INTO m_proclamation_10993;
  END IF;

  IF m_proclamation_10993 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10993 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10993, 'gov_regulation', true, 'yea_opposes',
         'The exemption extends compliance deadlines under the Coke Oven Rule by 2 years for listed sources.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10993 AND issue_key = 'air_quality') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10993, 'air_quality', false, 'yea_opposes',
         'Listed sources remain subject to the standards in effect before the Coke Oven Rule during the exemption.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10993, 'trump', 'issued', true, TIMESTAMPTZ '2025-11-21T00:00:00Z', u,
       'Signed Proclamation 10993 on 2025-11-21. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10993 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-11-26T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10993 document record, 90 FR 54517',
             'https://www.federalregister.gov/documents/2025/11/26/2025-21418/regulatory-relief-for-certain-stationary-sources-to-promote-american-coke-oven-processing-security',
             'Signed November 21, 2025 and published November 26, 2025 at 90 FR 54517. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-11-26T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 76. Proclamation 10998 - Restricting and Limiting the Entry of Foreign Nationals To Protect the Security of the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/12/19/2025-23570/restricting-and-limiting-the-entry-of-foreign-nationals-to-protect-the-security-of-the-united-states';
  us := 'https://www.federalregister.gov/documents/2025/12/19/2025-23570/restricting-and-limiting-the-entry-of-foreign-nationals-to-protect-the-security-of-the-united-states';

  SELECT id INTO m_proclamation_10998
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10998'
   LIMIT 1;

  IF m_proclamation_10998 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10998',
       'Restricting and Limiting the Entry of Foreign Nationals To Protect the Security of the United States',
       'Restricting and Limiting the Entry of Foreign Nationals To Protect the Security of the United States',
       'Signed 2025-12-16 and published at 90 FR 59717 on 2025-12-19. Expanded the travel restrictions on foreign nationals from countries with inadequate screening and vetting.',
       NULL, TIMESTAMPTZ '2025-12-16T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10998","frCitation":"90 FR 59717","frDocumentNumber":"2025-23570"}'::jsonb)
    RETURNING id INTO m_proclamation_10998;
  END IF;

  IF m_proclamation_10998 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10998 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10998, 'border_security', true, 'yea_supports',
         'The proclamation restricts and limits entry of nationals of listed countries, citing deficiencies in screening, vetting and information sharing.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10998 AND issue_key = 'travel_tourism') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10998, 'travel_tourism', false, 'yea_opposes',
         'The restrictions limit immigrant and nonimmigrant entry from listed countries.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10998, 'trump', 'issued', true, TIMESTAMPTZ '2025-12-16T00:00:00Z', u,
       'Signed Proclamation 10998 on 2025-12-16. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10998 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-12-19T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10998 document record, 90 FR 59717',
             'https://www.federalregister.gov/documents/2025/12/19/2025-23570/restricting-and-limiting-the-entry-of-foreign-nationals-to-protect-the-security-of-the-united-states',
             'Signed December 16, 2025 and published December 19, 2025 at 90 FR 59717. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-12-19T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 77. Proclamation 10999 - To Implement the United States-Israel Agreement on Trade in Agricultural Products and for Other Purposes
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/01/08/2026-00245/to-implement-the-united-states-israel-agreement-on-trade-in-agricultural-products-and-for-other';
  us := 'https://www.federalregister.gov/documents/2026/01/08/2026-00245/to-implement-the-united-states-israel-agreement-on-trade-in-agricultural-products-and-for-other';

  SELECT id INTO m_proclamation_10999
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 10999'
   LIMIT 1;

  IF m_proclamation_10999 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10999',
       'To Implement the United States-Israel Agreement on Trade in Agricultural Products and for Other Purposes',
       'To Implement the United States-Israel Agreement on Trade in Agricultural Products and for Other Purposes',
       'Signed 2025-12-29 and published at 91 FR 889 on 2026-01-08. Extended tariff commitments under the U.S.-Israel agricultural trade agreement through the end of 2026.',
       NULL, TIMESTAMPTZ '2025-12-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"10999","frCitation":"91 FR 889","frDocumentNumber":"2026-00245"}'::jsonb)
    RETURNING id INTO m_proclamation_10999;
  END IF;

  IF m_proclamation_10999 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10999 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10999, 'econ_trade', true, 'yea_supports',
         'Clause 1 modifies the tariff schedule to implement tariff commitments under the 2004 Agreement through December 31, 2026.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_10999 AND issue_key = 'israel_support') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_10999, 'israel_support', false, 'yea_supports',
         'The proclamation implements the United States-Israel Agreement on Trade in Agricultural Products.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_10999, 'trump', 'issued', true, TIMESTAMPTZ '2025-12-29T00:00:00Z', u,
       'Signed Proclamation 10999 on 2025-12-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_10999 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-01-08T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 10999 document record, 91 FR 889',
             'https://www.federalregister.gov/documents/2026/01/08/2026-00245/to-implement-the-united-states-israel-agreement-on-trade-in-agricultural-products-and-for-other',
             'Signed December 29, 2025 and published January 8, 2026 at 91 FR 889. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-01-08T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 78. Proclamation 11000 - Amendments to Adjusting Imports of Timber, Lumber, and Their Derivative Products Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/01/09/2026-00327/amendments-to-adjusting-imports-of-timber-lumber-and-their-derivative-products-into-the-united';
  us := 'https://www.federalregister.gov/documents/2026/01/09/2026-00327/amendments-to-adjusting-imports-of-timber-lumber-and-their-derivative-products-into-the-united';

  SELECT id INTO m_proclamation_11000
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11000'
   LIMIT 1;

  IF m_proclamation_11000 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11000',
       'Amendments to Adjusting Imports of Timber, Lumber, and Their Derivative Products Into the United States',
       'Amendments to Adjusting Imports of Timber, Lumber, and Their Derivative Products Into the United States',
       'Signed 2025-12-31 and published at 91 FR 1039 on 2026-01-09. Scheduled higher wood product tariffs for January 1, 2027, raising upholstered furniture to 30 percent and cabinets to 50 percent.',
       NULL, TIMESTAMPTZ '2025-12-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11000","frCitation":"91 FR 1039","frDocumentNumber":"2026-00327"}'::jsonb)
    RETURNING id INTO m_proclamation_11000;
  END IF;

  IF m_proclamation_11000 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11000 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11000, 'tariffs_growth', true, 'yea_supports',
         'Proclamation 10976 is amended so that effective January 1, 2027 the duty in clause 2 increases to 30 percent and the duty in clause 3 to 50 percent, except for countries with agreements.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11000 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11000, 'tariffs_prices', false, 'yea_opposes',
         'The scheduled increases raise the cost of the covered imported products.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11000, 'trump', 'issued', true, TIMESTAMPTZ '2025-12-31T00:00:00Z', u,
       'Signed Proclamation 11000 on 2025-12-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11000 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-01-09T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11000 document record, 91 FR 1039',
             'https://www.federalregister.gov/documents/2026/01/09/2026-00327/amendments-to-adjusting-imports-of-timber-lumber-and-their-derivative-products-into-the-united',
             'Signed December 31, 2025 and published January 9, 2026 at 91 FR 1039. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-01-09T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 79. Proclamation 11001 - Adjusting Imports of Processed Critical Minerals and Their Derivative Products Into The United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/01/20/2026-01045/adjusting-imports-of-processed-critical-minerals-and-their-derivative-products-into-the-united';
  us := 'https://www.federalregister.gov/documents/2026/01/20/2026-01045/adjusting-imports-of-processed-critical-minerals-and-their-derivative-products-into-the-united';

  SELECT id INTO m_proclamation_11001
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11001'
   LIMIT 1;

  IF m_proclamation_11001 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11001',
       'Adjusting Imports of Processed Critical Minerals and Their Derivative Products Into The United States',
       'Adjusting Imports of Processed Critical Minerals and Their Derivative Products Into The United States',
       'Signed 2026-01-14 and published at 91 FR 2439 on 2026-01-20. Ordered trade talks on critical mineral imports, including possible price floors, instead of immediate tariffs.',
       NULL, TIMESTAMPTZ '2026-01-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11001","frCitation":"91 FR 2439","frDocumentNumber":"2026-01045"}'::jsonb)
    RETURNING id INTO m_proclamation_11001;
  END IF;

  IF m_proclamation_11001 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11001 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11001, 'econ_trade', true, 'yea_supports',
         'Clause 1 directs the Secretary and the Trade Representative to pursue agreements on imports of processed critical minerals and derivative products, considering price floors and other measures.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11001 AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11001, 'lands_energy', false, 'yea_supports',
         'The proclamation notes U.S. net-import reliance for critical minerals and seeks to address it.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11001, 'trump', 'issued', true, TIMESTAMPTZ '2026-01-14T00:00:00Z', u,
       'Signed Proclamation 11001 on 2026-01-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11001 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-01-20T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11001 document record, 91 FR 2439',
             'https://www.federalregister.gov/documents/2026/01/20/2026-01045/adjusting-imports-of-processed-critical-minerals-and-their-derivative-products-into-the-united',
             'Signed January 14, 2026 and published January 20, 2026 at 91 FR 2439. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 80. Proclamation 11002 - Adjusting Imports of Semiconductors, Semiconductor Manufacturing Equipment, and Their Derivative Products Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/01/20/2026-01052/adjusting-imports-of-semiconductors-semiconductor-manufacturing-equipment-and-their-derivative';
  us := 'https://www.federalregister.gov/documents/2026/01/20/2026-01052/adjusting-imports-of-semiconductors-semiconductor-manufacturing-equipment-and-their-derivative';

  SELECT id INTO m_proclamation_11002
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11002'
   LIMIT 1;

  IF m_proclamation_11002 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11002',
       'Adjusting Imports of Semiconductors, Semiconductor Manufacturing Equipment, and Their Derivative Products Into the United States',
       'Adjusting Imports of Semiconductors, Semiconductor Manufacturing Equipment, and Their Derivative Products Into the United States',
       'Signed 2026-01-14 and published at 91 FR 2443 on 2026-01-20. Put a 25 percent tariff on certain advanced computing chips and ordered trade talks on semiconductor imports.',
       NULL, TIMESTAMPTZ '2026-01-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11002","frCitation":"91 FR 2443","frDocumentNumber":"2026-01052"}'::jsonb)
    RETURNING id INTO m_proclamation_11002;
  END IF;

  IF m_proclamation_11002 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11002 AND issue_key = 'chips_manufacturing') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11002, 'chips_manufacturing', true, 'yea_supports',
         'The proclamation imposes a 25 percent ad valorem duty on certain advanced computing chips and derivative products and directs negotiations on semiconductor imports.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11002 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11002, 'econ_trade', false, 'yea_supports',
         'The proclamation adjusts imports of semiconductors under section 232.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11002, 'trump', 'issued', true, TIMESTAMPTZ '2026-01-14T00:00:00Z', u,
       'Signed Proclamation 11002 on 2026-01-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11002 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-01-20T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11002 document record, 91 FR 2443',
             'https://www.federalregister.gov/documents/2026/01/20/2026-01052/adjusting-imports-of-semiconductors-semiconductor-manufacturing-equipment-and-their-derivative',
             'Signed January 14, 2026 and published January 20, 2026 at 91 FR 2443. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 81. Proclamation 11009 - Unleashing American Commercial Fishing in the Atlantic
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/02/11/2026-02812/unleashing-american-commercial-fishing-in-the-atlantic';
  us := 'https://www.federalregister.gov/documents/2026/02/11/2026-02812/unleashing-american-commercial-fishing-in-the-atlantic';

  SELECT id INTO m_proclamation_11009
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11009'
   LIMIT 1;

  IF m_proclamation_11009 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11009',
       'Unleashing American Commercial Fishing in the Atlantic',
       'Unleashing American Commercial Fishing in the Atlantic',
       'Signed 2026-02-06 and published at 91 FR 6489 on 2026-02-11. Reopened the Northeast Canyons and Seamounts Marine National Monument to commercial fishing.',
       NULL, TIMESTAMPTZ '2026-02-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11009","frCitation":"91 FR 6489","frDocumentNumber":"2026-02812"}'::jsonb)
    RETURNING id INTO m_proclamation_11009;
  END IF;

  IF m_proclamation_11009 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11009 AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11009, 'lands_energy', true, 'yea_supports',
         'The proclamation provides that commercial fishing is allowed in the monument, in line with Proclamation 10049.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11009 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11009, 'rural_ag', false, 'yea_supports',
         'The proclamation is titled to unleash American commercial fishing in the Atlantic.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11009, 'trump', 'issued', true, TIMESTAMPTZ '2026-02-06T00:00:00Z', u,
       'Signed Proclamation 11009 on 2026-02-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11009 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-02-11T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11009 document record, 91 FR 6489',
             'https://www.federalregister.gov/documents/2026/02/11/2026-02812/unleashing-american-commercial-fishing-in-the-atlantic',
             'Signed February 6, 2026 and published February 11, 2026 at 91 FR 6489. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-02-11T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 82. Proclamation 11014 - Ratepayer Protection Pledge
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/03/09/2026-04645/ratepayer-protection-pledge';
  us := 'https://www.federalregister.gov/documents/2026/03/09/2026-04645/ratepayer-protection-pledge';

  SELECT id INTO m_proclamation_11014
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11014'
   LIMIT 1;

  IF m_proclamation_11014 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11014',
       'Ratepayer Protection Pledge',
       'Ratepayer Protection Pledge',
       'Signed 2026-03-04 and published at 91 FR 11439 on 2026-03-09. Got seven leading tech companies to pledge that their data centers will pay for their own power and grid upgrades so household electricity bills don''t rise.',
       NULL, TIMESTAMPTZ '2026-03-04T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11014","frCitation":"91 FR 11439","frDocumentNumber":"2026-04645"}'::jsonb)
    RETURNING id INTO m_proclamation_11014;
  END IF;

  IF m_proclamation_11014 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11014 AND issue_key = 'datacenter_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11014, 'datacenter_power', true, 'yea_supports',
         'The proclamation states that seven leading technology companies accepted the Ratepayer Protection Pledge, under which they will build, bring or buy the generation needed for their data centers and pay for new power delivery infrastructure.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11014 AND issue_key = 'cost_living') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11014, 'cost_living', false, 'yea_supports',
         'The pledge is meant to protect American households against increasing energy costs.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11014, 'trump', 'issued', true, TIMESTAMPTZ '2026-03-04T00:00:00Z', u,
       'Signed Proclamation 11014 on 2026-03-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11014 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-03-09T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11014 document record, 91 FR 11439',
             'https://www.federalregister.gov/documents/2026/03/09/2026-04645/ratepayer-protection-pledge',
             'Signed March 4, 2026 and published March 9, 2026 at 91 FR 11439. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-03-09T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 83. Proclamation 11021 - Strengthening Actions Taken To Adjust Imports of Aluminum, Steel, and Copper Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/04/09/2026-06960/strengthening-actions-taken-to-adjust-imports-of-aluminum-steel-and-copper-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2026/04/09/2026-06960/strengthening-actions-taken-to-adjust-imports-of-aluminum-steel-and-copper-into-the-united-states';

  SELECT id INTO m_proclamation_11021
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11021'
   LIMIT 1;

  IF m_proclamation_11021 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11021',
       'Strengthening Actions Taken To Adjust Imports of Aluminum, Steel, and Copper Into the United States',
       'Strengthening Actions Taken To Adjust Imports of Aluminum, Steel, and Copper Into the United States',
       'Signed 2026-04-02 and published at 91 FR 18201 on 2026-04-09. Applied the steel, aluminum and copper tariffs to the full value of imported products, not just the metal content.',
       NULL, TIMESTAMPTZ '2026-04-02T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11021","frCitation":"91 FR 18201","frDocumentNumber":"2026-06960"}'::jsonb)
    RETURNING id INTO m_proclamation_11021;
  END IF;

  IF m_proclamation_11021 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11021 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11021, 'tariffs_growth', true, 'yea_supports',
         'Clause 1 applies the section 232 duties on aluminum, steel and copper articles and derivatives to the full customs value of the imported product, regardless of metal content, from April 6, 2026.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11021 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11021, 'tariffs_prices', false, 'yea_opposes',
         'Applying the duty to full customs value increases the duty collected on covered products.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11021, 'trump', 'issued', true, TIMESTAMPTZ '2026-04-02T00:00:00Z', u,
       'Signed Proclamation 11021 on 2026-04-02. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11021 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-04-09T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11021 document record, 91 FR 18201',
             'https://www.federalregister.gov/documents/2026/04/09/2026-06960/strengthening-actions-taken-to-adjust-imports-of-aluminum-steel-and-copper-into-the-united-states',
             'Signed April 2, 2026 and published April 9, 2026 at 91 FR 18201. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-04-09T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 84. Proclamation 11032 - Further Adjusting the Tariff Regimes for Imports of Aluminum, Steel, and Copper Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/06/04/2026-11314/further-adjusting-the-tariff-regimes-for-imports-of-aluminum-steel-and-copper-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2026/06/04/2026-11314/further-adjusting-the-tariff-regimes-for-imports-of-aluminum-steel-and-copper-into-the-united-states';

  SELECT id INTO m_proclamation_11032
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11032'
   LIMIT 1;

  IF m_proclamation_11032 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11032',
       'Further Adjusting the Tariff Regimes for Imports of Aluminum, Steel, and Copper Into the United States',
       'Further Adjusting the Tariff Regimes for Imports of Aluminum, Steel, and Copper Into the United States',
       'Signed 2026-06-01 and published at 91 FR 34085 on 2026-06-04. Changed which products are covered by the steel, aluminum and copper tariffs and adjusted their rates.',
       NULL, TIMESTAMPTZ '2026-06-01T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11032","frCitation":"91 FR 34085","frDocumentNumber":"2026-11314"}'::jsonb)
    RETURNING id INTO m_proclamation_11032;
  END IF;

  IF m_proclamation_11032 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11032 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11032, 'tariffs_growth', true, 'yea_supports',
         'The proclamation modifies the tariff schedule and the product lists of Proclamation 11021 effective June 8, 2026.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11032 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11032, 'econ_trade', false, 'yea_supports',
         'The proclamation further adjusts the tariff regimes for imports of aluminum, steel and copper.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11032, 'trump', 'issued', true, TIMESTAMPTZ '2026-06-01T00:00:00Z', u,
       'Signed Proclamation 11032 on 2026-06-01. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11032 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-06-04T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11032 document record, 91 FR 34085',
             'https://www.federalregister.gov/documents/2026/06/04/2026-11314/further-adjusting-the-tariff-regimes-for-imports-of-aluminum-steel-and-copper-into-the-united-states',
             'Signed June 1, 2026 and published June 4, 2026 at 91 FR 34085. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-06-04T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 85. Proclamation 11035 - Restoring American Commercial Fishing in the Pacific
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/06/17/2026-12283/restoring-american-commercial-fishing-in-the-pacific';
  us := 'https://www.federalregister.gov/documents/2026/06/17/2026-12283/restoring-american-commercial-fishing-in-the-pacific';

  SELECT id INTO m_proclamation_11035
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11035'
   LIMIT 1;

  IF m_proclamation_11035 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11035',
       'Restoring American Commercial Fishing in the Pacific',
       'Restoring American Commercial Fishing in the Pacific',
       'Signed 2026-06-11 and published at 91 FR 36741 on 2026-06-17. Opened parts of the Mariana Trench, Papahanaumokuakea and Rose Atoll marine monuments to commercial fishing by U.S. vessels.',
       NULL, TIMESTAMPTZ '2026-06-11T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11035","frCitation":"91 FR 36741","frDocumentNumber":"2026-12283"}'::jsonb)
    RETURNING id INTO m_proclamation_11035;
  END IF;

  IF m_proclamation_11035 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11035 AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11035, 'lands_energy', true, 'yea_supports',
         'The proclamation allows commercial fishing by United States flagged vessels in listed monument areas, in line with fishery management plans.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11035 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11035, 'rural_ag', false, 'yea_supports',
         'The proclamation is titled to restore American commercial fishing in the Pacific.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11035, 'trump', 'issued', true, TIMESTAMPTZ '2026-06-11T00:00:00Z', u,
       'Signed Proclamation 11035 on 2026-06-11. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11035 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-06-17T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11035 document record, 91 FR 36741',
             'https://www.federalregister.gov/documents/2026/06/17/2026-12283/restoring-american-commercial-fishing-in-the-pacific',
             'Signed June 11, 2026 and published June 17, 2026 at 91 FR 36741. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-06-17T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 86. Proclamation 11040 - Adjusting Imports of Commercial Aircraft, Jet Engines, and Aircraft and Engine Parts Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/07/15/2026-14334/adjusting-imports-of-commercial-aircraft-jet-engines-and-aircraft-and-engine-parts-into-the-united';
  us := 'https://www.federalregister.gov/documents/2026/07/15/2026-14334/adjusting-imports-of-commercial-aircraft-jet-engines-and-aircraft-and-engine-parts-into-the-united';

  SELECT id INTO m_proclamation_11040
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11040'
   LIMIT 1;

  IF m_proclamation_11040 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11040',
       'Adjusting Imports of Commercial Aircraft, Jet Engines, and Aircraft and Engine Parts Into the United States',
       'Adjusting Imports of Commercial Aircraft, Jet Engines, and Aircraft and Engine Parts Into the United States',
       'Signed 2026-07-09 and published at 91 FR 43507 on 2026-07-15. Found imports of commercial aircraft, jet engines and parts a national security concern and ordered trade talks.',
       NULL, TIMESTAMPTZ '2026-07-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11040","frCitation":"91 FR 43507","frDocumentNumber":"2026-14334"}'::jsonb)
    RETURNING id INTO m_proclamation_11040;
  END IF;

  IF m_proclamation_11040 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11040 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11040, 'econ_trade', true, 'yea_supports',
         'Clause 1 directs the Secretary and the Trade Representative to pursue negotiations to address the threatened impairment of national security from these imports.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11040, 'trump', 'issued', true, TIMESTAMPTZ '2026-07-09T00:00:00Z', u,
       'Signed Proclamation 11040 on 2026-07-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11040 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-07-15T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11040 document record, 91 FR 43507',
             'https://www.federalregister.gov/documents/2026/07/15/2026-14334/adjusting-imports-of-commercial-aircraft-jet-engines-and-aircraft-and-engine-parts-into-the-united',
             'Signed July 9, 2026 and published July 15, 2026 at 91 FR 43507. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-07-15T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 87. Proclamation 11044 - Modifying the Grand Staircase-Escalante National Monument
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/07/17/2026-14549/modifying-the-grand-staircase-escalante-national-monument';
  us := 'https://www.federalregister.gov/documents/2026/07/17/2026-14549/modifying-the-grand-staircase-escalante-national-monument';

  SELECT id INTO m_proclamation_11044
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11044'
   LIMIT 1;

  IF m_proclamation_11044 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11044',
       'Modifying the Grand Staircase-Escalante National Monument',
       'Modifying the Grand Staircase-Escalante National Monument',
       'Signed 2026-07-13 and published at 91 FR 45179 on 2026-07-17. Cut Grand Staircase-Escalante National Monument to about 181,541 acres and reopened excluded land to mining and mineral leasing.',
       NULL, TIMESTAMPTZ '2026-07-13T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11044","frCitation":"91 FR 45179","frDocumentNumber":"2026-14549"}'::jsonb)
    RETURNING id INTO m_proclamation_11044;
  END IF;

  IF m_proclamation_11044 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11044 AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11044, 'lands_energy', true, 'yea_supports',
         'The proclamation reduces the monument to approximately 181,541 acres and opens excluded lands to public land and mining laws and mineral leasing 60 days later, subject to valid existing rights.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11044 AND issue_key = 'lands_preserve') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11044, 'lands_preserve', false, 'yea_opposes',
         'Lands reserved by earlier proclamations but outside the new boundaries are excluded from the monument.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11044, 'trump', 'issued', true, TIMESTAMPTZ '2026-07-13T00:00:00Z', u,
       'Signed Proclamation 11044 on 2026-07-13. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11044 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-07-17T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11044 document record, 91 FR 45179',
             'https://www.federalregister.gov/documents/2026/07/17/2026-14549/modifying-the-grand-staircase-escalante-national-monument',
             'Signed July 13, 2026 and published July 17, 2026 at 91 FR 45179. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-07-17T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 88. Proclamation 11045 - Further Strengthening Actions Taken To Adjust Imports of Aluminum Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/07/23/2026-14990/further-strengthening-actions-taken-to-adjust-imports-of-aluminum-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2026/07/23/2026-14990/further-strengthening-actions-taken-to-adjust-imports-of-aluminum-into-the-united-states';

  SELECT id INTO m_proclamation_11045
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11045'
   LIMIT 1;

  IF m_proclamation_11045 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11045',
       'Further Strengthening Actions Taken To Adjust Imports of Aluminum Into the United States',
       'Further Strengthening Actions Taken To Adjust Imports of Aluminum Into the United States',
       'Signed 2026-07-20 and published at 91 FR 46635 on 2026-07-23. Created a program letting aluminum makers that commit to build or expand U.S. primary aluminum plants get tariff relief.',
       NULL, TIMESTAMPTZ '2026-07-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11045","frCitation":"91 FR 46635","frDocumentNumber":"2026-14990"}'::jsonb)
    RETURNING id INTO m_proclamation_11045;
  END IF;

  IF m_proclamation_11045 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11045 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11045, 'tariffs_growth', true, 'yea_supports',
         'Clause 1 authorizes the Secretary to establish a program to incentivize new investment in U.S. primary aluminum production, accepting onshoring plans with construction starting by January 20, 2029.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11045, 'trump', 'issued', true, TIMESTAMPTZ '2026-07-20T00:00:00Z', u,
       'Signed Proclamation 11045 on 2026-07-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11045 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-07-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11045 document record, 91 FR 46635',
             'https://www.federalregister.gov/documents/2026/07/23/2026-14990/further-strengthening-actions-taken-to-adjust-imports-of-aluminum-into-the-united-states',
             'Signed July 20, 2026 and published July 23, 2026 at 91 FR 46635. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-07-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 89. Proclamation 11046 - Imposing Additional Duties To Offset Canadian Discrimination Against the Commerce of the United States With Respect to Alcoholic Beverages
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/07/23/2026-14991/imposing-additional-duties-to-offset-canadian-discrimination-against-the-commerce-of-the-united';
  us := 'https://www.federalregister.gov/documents/2026/07/23/2026-14991/imposing-additional-duties-to-offset-canadian-discrimination-against-the-commerce-of-the-united';

  SELECT id INTO m_proclamation_11046
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11046'
   LIMIT 1;

  IF m_proclamation_11046 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11046',
       'Imposing Additional Duties To Offset Canadian Discrimination Against the Commerce of the United States With Respect to Alcoholic Beverages',
       'Imposing Additional Duties To Offset Canadian Discrimination Against the Commerce of the United States With Respect to Alcoholic Beverages',
       'Signed 2026-07-20 and published at 91 FR 46639 on 2026-07-23. Put an extra 50 percent duty on certain Canadian products over Canada''s treatment of U.S. alcoholic beverages.',
       NULL, TIMESTAMPTZ '2026-07-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11046","frCitation":"91 FR 46639","frDocumentNumber":"2026-14991"}'::jsonb)
    RETURNING id INTO m_proclamation_11046;
  END IF;

  IF m_proclamation_11046 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11046 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11046, 'econ_trade', true, 'yea_supports',
         'Certain products of Canada in Annex II are subject to an additional 50 percent duty from August 19, 2026, later moved to August 22, 2026.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11046 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11046, 'tariffs_prices', false, 'yea_opposes',
         'The additional 50 percent duty raises the cost of the covered Canadian products.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11046, 'trump', 'issued', true, TIMESTAMPTZ '2026-07-20T00:00:00Z', u,
       'Signed Proclamation 11046 on 2026-07-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11046 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-07-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11046 document record, 91 FR 46639',
             'https://www.federalregister.gov/documents/2026/07/23/2026-14991/imposing-additional-duties-to-offset-canadian-discrimination-against-the-commerce-of-the-united',
             'Signed July 20, 2026 and published July 23, 2026 at 91 FR 46639. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-07-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 90. Proclamation 11047 - Imposing Additional Duties To Offset Canadian Discrimination Against the Commerce of the United States With Respect to Dairy
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/07/23/2026-14992/imposing-additional-duties-to-offset-canadian-discrimination-against-the-commerce-of-the-united';
  us := 'https://www.federalregister.gov/documents/2026/07/23/2026-14992/imposing-additional-duties-to-offset-canadian-discrimination-against-the-commerce-of-the-united';

  SELECT id INTO m_proclamation_11047
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11047'
   LIMIT 1;

  IF m_proclamation_11047 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11047',
       'Imposing Additional Duties To Offset Canadian Discrimination Against the Commerce of the United States With Respect to Dairy',
       'Imposing Additional Duties To Offset Canadian Discrimination Against the Commerce of the United States With Respect to Dairy',
       'Signed 2026-07-20 and published at 91 FR 46653 on 2026-07-23. Put an extra 50 percent duty on certain Canadian products over Canada''s dairy trade practices.',
       NULL, TIMESTAMPTZ '2026-07-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11047","frCitation":"91 FR 46653","frDocumentNumber":"2026-14992"}'::jsonb)
    RETURNING id INTO m_proclamation_11047;
  END IF;

  IF m_proclamation_11047 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11047 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11047, 'econ_trade', true, 'yea_supports',
         'Certain products of Canada in Annex II are subject to an additional 50 percent duty, later replaced for some products by an import ban under Proclamation 11062.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11047 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11047, 'rural_ag', false, 'yea_supports',
         'The proclamation responds to Canadian discrimination with respect to dairy.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11047 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11047, 'tariffs_prices', false, 'yea_opposes',
         'The additional 50 percent duty raises the cost of the covered Canadian products.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11047, 'trump', 'issued', true, TIMESTAMPTZ '2026-07-20T00:00:00Z', u,
       'Signed Proclamation 11047 on 2026-07-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11047 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-07-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11047 document record, 91 FR 46653',
             'https://www.federalregister.gov/documents/2026/07/23/2026-14992/imposing-additional-duties-to-offset-canadian-discrimination-against-the-commerce-of-the-united',
             'Signed July 20, 2026 and published July 23, 2026 at 91 FR 46653. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-07-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 91. Proclamation 11048 - Imposing Additional Duties To Offset Canadian Discrimination Against the Commerce of the United States With Respect to Motor Vehicles
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/07/23/2026-14997/imposing-additional-duties-to-offset-canadian-discrimination-against-the-commerce-of-the-united';
  us := 'https://www.federalregister.gov/documents/2026/07/23/2026-14997/imposing-additional-duties-to-offset-canadian-discrimination-against-the-commerce-of-the-united';

  SELECT id INTO m_proclamation_11048
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11048'
   LIMIT 1;

  IF m_proclamation_11048 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11048',
       'Imposing Additional Duties To Offset Canadian Discrimination Against the Commerce of the United States With Respect to Motor Vehicles',
       'Imposing Additional Duties To Offset Canadian Discrimination Against the Commerce of the United States With Respect to Motor Vehicles',
       'Signed 2026-07-20 and published at 91 FR 46663 on 2026-07-23. Put an extra 50 percent duty on certain Canadian products over Canada''s treatment of U.S. motor vehicles.',
       NULL, TIMESTAMPTZ '2026-07-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11048","frCitation":"91 FR 46663","frDocumentNumber":"2026-14997"}'::jsonb)
    RETURNING id INTO m_proclamation_11048;
  END IF;

  IF m_proclamation_11048 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11048 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11048, 'econ_trade', true, 'yea_supports',
         'Certain products of Canada in Annex II are subject to an additional 50 percent duty, later modified by Proclamations 11063, 11065 and 11076.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11048 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11048, 'tariffs_prices', false, 'yea_opposes',
         'The additional 50 percent duty raises the cost of the covered Canadian products.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11048, 'trump', 'issued', true, TIMESTAMPTZ '2026-07-20T00:00:00Z', u,
       'Signed Proclamation 11048 on 2026-07-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11048 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-07-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11048 document record, 91 FR 46663',
             'https://www.federalregister.gov/documents/2026/07/23/2026-14997/imposing-additional-duties-to-offset-canadian-discrimination-against-the-commerce-of-the-united',
             'Signed July 20, 2026 and published July 23, 2026 at 91 FR 46663. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-07-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 92. Proclamation 11051 - To Facilitate Positive Adjustment to Competition From Imports of Quartz Surface Products
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/08/05/2026-15975/to-facilitate-positive-adjustment-to-competition-from-imports-of-quartz-surface-products';
  us := 'https://www.federalregister.gov/documents/2026/08/05/2026-15975/to-facilitate-positive-adjustment-to-competition-from-imports-of-quartz-surface-products';

  SELECT id INTO m_proclamation_11051
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11051'
   LIMIT 1;

  IF m_proclamation_11051 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11051',
       'To Facilitate Positive Adjustment to Competition From Imports of Quartz Surface Products',
       'To Facilitate Positive Adjustment to Competition From Imports of Quartz Surface Products',
       'Signed 2026-07-31 and published at 91 FR 50645 on 2026-08-05. Imposed a safeguard measure on imported quartz surface products to protect U.S. producers.',
       NULL, TIMESTAMPTZ '2026-07-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11051","frCitation":"91 FR 50645","frDocumentNumber":"2026-15975"}'::jsonb)
    RETURNING id INTO m_proclamation_11051;
  END IF;

  IF m_proclamation_11051 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11051 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11051, 'tariffs_growth', true, 'yea_supports',
         'The proclamation acts under the safeguard provisions to facilitate positive adjustment to competition from imports of quartz surface products.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11051, 'trump', 'issued', true, TIMESTAMPTZ '2026-07-31T00:00:00Z', u,
       'Signed Proclamation 11051 on 2026-07-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11051 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-08-05T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11051 document record, 91 FR 50645',
             'https://www.federalregister.gov/documents/2026/08/05/2026-15975/to-facilitate-positive-adjustment-to-competition-from-imports-of-quartz-surface-products',
             'Signed July 31, 2026 and published August 5, 2026 at 91 FR 50645. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-08-05T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 93. Proclamation 11052 - Adjusting Imports of Polysilicon and Its Derivatives Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/08/11/2026-16400/adjusting-imports-of-polysilicon-and-its-derivatives-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2026/08/11/2026-16400/adjusting-imports-of-polysilicon-and-its-derivatives-into-the-united-states';

  SELECT id INTO m_proclamation_11052
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11052'
   LIMIT 1;

  IF m_proclamation_11052 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11052',
       'Adjusting Imports of Polysilicon and Its Derivatives Into the United States',
       'Adjusting Imports of Polysilicon and Its Derivatives Into the United States',
       'Signed 2026-08-06 and published at 91 FR 51975 on 2026-08-11. Set minimum import prices for polysilicon and solar products, including $21 per kilogram for polysilicon, to protect U.S. producers.',
       NULL, TIMESTAMPTZ '2026-08-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11052","frCitation":"91 FR 51975","frDocumentNumber":"2026-16400"}'::jsonb)
    RETURNING id INTO m_proclamation_11052;
  END IF;

  IF m_proclamation_11052 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11052 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11052, 'tariffs_growth', true, 'yea_supports',
         'Clause 1 sets minimum import prices of $21 per kilogram for polysilicon, $100 per kilogram for ingots and wafers, $0.22 per watt for solar cells and $0.38 per watt for solar modules.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11052 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11052, 'tariffs_prices', false, 'yea_opposes',
         'Minimum import prices raise the effective cost of covered imports sold below those prices.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11052, 'trump', 'issued', true, TIMESTAMPTZ '2026-08-06T00:00:00Z', u,
       'Signed Proclamation 11052 on 2026-08-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11052 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-08-11T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11052 document record, 91 FR 51975',
             'https://www.federalregister.gov/documents/2026/08/11/2026-16400/adjusting-imports-of-polysilicon-and-its-derivatives-into-the-united-states',
             'Signed August 6, 2026 and published August 11, 2026 at 91 FR 51975. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-08-11T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 94. Proclamation 11055 - Adjusting Imports of Unmanned Aircraft Systems and Unmanned Aircraft Systems Components Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/08/19/2026-16979/adjusting-imports-of-unmanned-aircraft-systems-and-unmanned-aircraft-systems-components-into-the';
  us := 'https://www.federalregister.gov/documents/2026/08/19/2026-16979/adjusting-imports-of-unmanned-aircraft-systems-and-unmanned-aircraft-systems-components-into-the';

  SELECT id INTO m_proclamation_11055
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11055'
   LIMIT 1;

  IF m_proclamation_11055 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11055',
       'Adjusting Imports of Unmanned Aircraft Systems and Unmanned Aircraft Systems Components Into the United States',
       'Adjusting Imports of Unmanned Aircraft Systems and Unmanned Aircraft Systems Components Into the United States',
       'Signed 2026-08-13 and published at 91 FR 53699 on 2026-08-19. Put tariffs of up to 100 percent on imported drones and critical drone components.',
       NULL, TIMESTAMPTZ '2026-08-13T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11055","frCitation":"91 FR 53699","frDocumentNumber":"2026-16979"}'::jsonb)
    RETURNING id INTO m_proclamation_11055;
  END IF;

  IF m_proclamation_11055 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11055 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11055, 'tariffs_growth', true, 'yea_supports',
         'From September 3, 2026, the duty on UAS and critical components in Annex I is 100 percent, unless an exception applies.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11055 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11055, 'strong_defense', false, 'yea_supports',
         'The proclamation adjusts imports of unmanned aircraft systems under section 232.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11055 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11055, 'tariffs_prices', false, 'yea_opposes',
         'The new duties raise the cost of imported UAS and components.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11055, 'trump', 'issued', true, TIMESTAMPTZ '2026-08-13T00:00:00Z', u,
       'Signed Proclamation 11055 on 2026-08-13. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11055 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-08-19T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11055 document record, 91 FR 53699',
             'https://www.federalregister.gov/documents/2026/08/19/2026-16979/adjusting-imports-of-unmanned-aircraft-systems-and-unmanned-aircraft-systems-components-into-the',
             'Signed August 13, 2026 and published August 19, 2026 at 91 FR 53699. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-08-19T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 95. Proclamation 11056 - Temporary Suspension of Additional Duties To Offset Canadian Discrimination Against the Commerce of the United States With Respect to Alcoholic Beverages, Dairy, and Motor Vehicles
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/08/24/2026-17294/temporary-suspension-of-additional-duties-to-offset-canadian-discrimination-against-the-commerce-of';
  us := 'https://www.federalregister.gov/documents/2026/08/24/2026-17294/temporary-suspension-of-additional-duties-to-offset-canadian-discrimination-against-the-commerce-of';

  SELECT id INTO m_proclamation_11056
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11056'
   LIMIT 1;

  IF m_proclamation_11056 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11056',
       'Temporary Suspension of Additional Duties To Offset Canadian Discrimination Against the Commerce of the United States With Respect to Alcoholic Beverages, Dairy, and Motor Vehicles',
       'Temporary Suspension of Additional Duties To Offset Canadian Discrimination Against the Commerce of the United States With Respect to Alcoholic Beverages, Dairy, and Motor Vehicles',
       'Signed 2026-08-18 and published at 91 FR 54789 on 2026-08-24. Delayed the start of the 50 percent duties on Canadian products by three days, to August 22, 2026.',
       NULL, TIMESTAMPTZ '2026-08-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11056","frCitation":"91 FR 54789","frDocumentNumber":"2026-17294"}'::jsonb)
    RETURNING id INTO m_proclamation_11056;
  END IF;

  IF m_proclamation_11056 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11056 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11056, 'econ_trade', true, 'yea_supports',
         'Clause 1 moves the effective date of the duties in Proclamations 11046, 11047 and 11048 from August 19 to August 22, 2026.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11056, 'trump', 'issued', true, TIMESTAMPTZ '2026-08-18T00:00:00Z', u,
       'Signed Proclamation 11056 on 2026-08-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11056 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-08-24T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11056 document record, 91 FR 54789',
             'https://www.federalregister.gov/documents/2026/08/24/2026-17294/temporary-suspension-of-additional-duties-to-offset-canadian-discrimination-against-the-commerce-of',
             'Signed August 18, 2026 and published August 24, 2026 at 91 FR 54789. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-08-24T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 96. Proclamation 11059 - Further Ensuring Affordable Beef for the American Consumer
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/08/31/2026-17842/further-ensuring-affordable-beef-for-the-american-consumer';
  us := 'https://www.federalregister.gov/documents/2026/08/31/2026-17842/further-ensuring-affordable-beef-for-the-american-consumer';

  SELECT id INTO m_proclamation_11059
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11059'
   LIMIT 1;

  IF m_proclamation_11059 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11059',
       'Further Ensuring Affordable Beef for the American Consumer',
       'Further Ensuring Affordable Beef for the American Consumer',
       'Signed 2026-08-26 and published at 91 FR 55989 on 2026-08-31. Let an extra 300,000 metric tons of lean beef trimmings enter at the lower in-quota tariff in 2026 to help keep beef prices down.',
       NULL, TIMESTAMPTZ '2026-08-26T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11059","frCitation":"91 FR 55989","frDocumentNumber":"2026-17842"}'::jsonb)
    RETURNING id INTO m_proclamation_11059;
  END IF;

  IF m_proclamation_11059 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11059 AND issue_key = 'cost_living') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11059, 'cost_living', true, 'yea_supports',
         'Clause 1 increases the 2026 in-quota quantity by 300,000 metric tons for lean beef trimmings.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11059 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11059, 'rural_ag', false, 'yea_opposes',
         'The increased quota allows more imported lean beef trimmings at the lower rate.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11059, 'trump', 'issued', true, TIMESTAMPTZ '2026-08-26T00:00:00Z', u,
       'Signed Proclamation 11059 on 2026-08-26. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11059 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-08-31T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11059 document record, 91 FR 55989',
             'https://www.federalregister.gov/documents/2026/08/31/2026-17842/further-ensuring-affordable-beef-for-the-american-consumer',
             'Signed August 26, 2026 and published August 31, 2026 at 91 FR 55989. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-08-31T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 97. Proclamation 11061 - Excluding Certain Canadian Products From Importation Into the United States in Response to Continued Discrimination Against the Commerce of the United States With Respect to Alcoholic Beverages
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/09/14/2026-18835/excluding-certain-canadian-products-from-importation-into-the-united-states-in-response-to-continued';
  us := 'https://www.federalregister.gov/documents/2026/09/14/2026-18835/excluding-certain-canadian-products-from-importation-into-the-united-states-in-response-to-continued';

  SELECT id INTO m_proclamation_11061
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11061'
   LIMIT 1;

  IF m_proclamation_11061 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11061',
       'Excluding Certain Canadian Products From Importation Into the United States in Response to Continued Discrimination Against the Commerce of the United States With Respect to Alcoholic Beverages',
       'Excluding Certain Canadian Products From Importation Into the United States in Response to Continued Discrimination Against the Commerce of the United States With Respect to Alcoholic Beverages',
       'Signed 2026-09-08 and published at 91 FR 58311 on 2026-09-14. Banned imports of certain Canadian alcoholic beverages starting September 29, 2026, over Canada''s treatment of U.S. alcohol.',
       NULL, TIMESTAMPTZ '2026-09-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11061","frCitation":"91 FR 58311","frDocumentNumber":"2026-18835"}'::jsonb)
    RETURNING id INTO m_proclamation_11061;
  END IF;

  IF m_proclamation_11061 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11061 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11061, 'econ_trade', true, 'yea_supports',
         'Clause 1 excludes certain alcoholic beverages that are products of Canada from importation from September 29, 2026.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11061, 'trump', 'issued', true, TIMESTAMPTZ '2026-09-08T00:00:00Z', u,
       'Signed Proclamation 11061 on 2026-09-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11061 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-09-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11061 document record, 91 FR 58311',
             'https://www.federalregister.gov/documents/2026/09/14/2026-18835/excluding-certain-canadian-products-from-importation-into-the-united-states-in-response-to-continued',
             'Signed September 8, 2026 and published September 14, 2026 at 91 FR 58311. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-09-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 98. Proclamation 11062 - Excluding Certain Canadian Products From Importation Into the United States in Response to Continued Discrimination Against the Commerce of the United States With Respect to Dairy
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/09/14/2026-18836/excluding-certain-canadian-products-from-importation-into-the-united-states-in-response-to-continued';
  us := 'https://www.federalregister.gov/documents/2026/09/14/2026-18836/excluding-certain-canadian-products-from-importation-into-the-united-states-in-response-to-continued';

  SELECT id INTO m_proclamation_11062
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11062'
   LIMIT 1;

  IF m_proclamation_11062 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11062',
       'Excluding Certain Canadian Products From Importation Into the United States in Response to Continued Discrimination Against the Commerce of the United States With Respect to Dairy',
       'Excluding Certain Canadian Products From Importation Into the United States in Response to Continued Discrimination Against the Commerce of the United States With Respect to Dairy',
       'Signed 2026-09-08 and published at 91 FR 58319 on 2026-09-14. Banned imports of certain Canadian products starting September 29, 2026, over Canada''s dairy trade practices.',
       NULL, TIMESTAMPTZ '2026-09-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11062","frCitation":"91 FR 58319","frDocumentNumber":"2026-18836"}'::jsonb)
    RETURNING id INTO m_proclamation_11062;
  END IF;

  IF m_proclamation_11062 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11062 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11062, 'econ_trade', true, 'yea_supports',
         'Clause 1 excludes certain products of Canada from importation from September 29, 2026.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11062 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11062, 'rural_ag', false, 'yea_supports',
         'The proclamation responds to continued Canadian discrimination with respect to dairy.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11062, 'trump', 'issued', true, TIMESTAMPTZ '2026-09-08T00:00:00Z', u,
       'Signed Proclamation 11062 on 2026-09-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11062 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-09-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11062 document record, 91 FR 58319',
             'https://www.federalregister.gov/documents/2026/09/14/2026-18836/excluding-certain-canadian-products-from-importation-into-the-united-states-in-response-to-continued',
             'Signed September 8, 2026 and published September 14, 2026 at 91 FR 58319. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-09-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 99. Proclamation 11063 - Excluding Certain Canadian Products From Importation Into the United States in Response to Continued Discrimination Against the Commerce of the United States With Respect to Motor Vehicles
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/09/14/2026-18837/excluding-certain-canadian-products-from-importation-into-the-united-states-in-response-to-continued';
  us := 'https://www.federalregister.gov/documents/2026/09/14/2026-18837/excluding-certain-canadian-products-from-importation-into-the-united-states-in-response-to-continued';

  SELECT id INTO m_proclamation_11063
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11063'
   LIMIT 1;

  IF m_proclamation_11063 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11063',
       'Excluding Certain Canadian Products From Importation Into the United States in Response to Continued Discrimination Against the Commerce of the United States With Respect to Motor Vehicles',
       'Excluding Certain Canadian Products From Importation Into the United States in Response to Continued Discrimination Against the Commerce of the United States With Respect to Motor Vehicles',
       'Signed 2026-09-08 and published at 91 FR 58325 on 2026-09-14. Banned imports of certain Canadian products starting September 29, 2026, over Canada''s treatment of U.S. motor vehicles.',
       NULL, TIMESTAMPTZ '2026-09-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11063","frCitation":"91 FR 58325","frDocumentNumber":"2026-18837"}'::jsonb)
    RETURNING id INTO m_proclamation_11063;
  END IF;

  IF m_proclamation_11063 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11063 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11063, 'econ_trade', true, 'yea_supports',
         'Clause 1 excludes certain products of Canada from importation from September 29, 2026.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11063, 'trump', 'issued', true, TIMESTAMPTZ '2026-09-08T00:00:00Z', u,
       'Signed Proclamation 11063 on 2026-09-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11063 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-09-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11063 document record, 91 FR 58325',
             'https://www.federalregister.gov/documents/2026/09/14/2026-18837/excluding-certain-canadian-products-from-importation-into-the-united-states-in-response-to-continued',
             'Signed September 8, 2026 and published September 14, 2026 at 91 FR 58325. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-09-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 100. Proclamation 11064 - Modifying the Scope of Products of Canada Subject to the Additional Duties Imposed To Offset Canadian Discrimination Against the Commerce of the United States With Respect to Alcoholic Beverages
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/09/14/2026-18838/modifying-the-scope-of-products-of-canada-subject-to-the-additional-duties-imposed-to-offset';
  us := 'https://www.federalregister.gov/documents/2026/09/14/2026-18838/modifying-the-scope-of-products-of-canada-subject-to-the-additional-duties-imposed-to-offset';

  SELECT id INTO m_proclamation_11064
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11064'
   LIMIT 1;

  IF m_proclamation_11064 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11064',
       'Modifying the Scope of Products of Canada Subject to the Additional Duties Imposed To Offset Canadian Discrimination Against the Commerce of the United States With Respect to Alcoholic Beverages',
       'Modifying the Scope of Products of Canada Subject to the Additional Duties Imposed To Offset Canadian Discrimination Against the Commerce of the United States With Respect to Alcoholic Beverages',
       'Signed 2026-09-08 and published at 91 FR 58331 on 2026-09-14. Changed which Canadian products face the 50 percent duty tied to alcoholic beverages, adding some and removing others.',
       NULL, TIMESTAMPTZ '2026-09-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11064","frCitation":"91 FR 58331","frDocumentNumber":"2026-18838"}'::jsonb)
    RETURNING id INTO m_proclamation_11064;
  END IF;

  IF m_proclamation_11064 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11064 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11064, 'econ_trade', true, 'yea_supports',
         'Clause 1 adds products in Annex I Part A to the 50 percent duty under Proclamation 11046 and removes products in Part B.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11064, 'trump', 'issued', true, TIMESTAMPTZ '2026-09-08T00:00:00Z', u,
       'Signed Proclamation 11064 on 2026-09-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11064 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-09-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11064 document record, 91 FR 58331',
             'https://www.federalregister.gov/documents/2026/09/14/2026-18838/modifying-the-scope-of-products-of-canada-subject-to-the-additional-duties-imposed-to-offset',
             'Signed September 8, 2026 and published September 14, 2026 at 91 FR 58331. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-09-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 101. Proclamation 11065 - Modifying the Scope of Products of Canada Subject to the Additional Duties Imposed To Offset Canadian Discrimination Against the Commerce of the United States With Respect to Motor Vehicles
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/09/14/2026-18839/modifying-the-scope-of-products-of-canada-subject-to-the-additional-duties-imposed-to-offset';
  us := 'https://www.federalregister.gov/documents/2026/09/14/2026-18839/modifying-the-scope-of-products-of-canada-subject-to-the-additional-duties-imposed-to-offset';

  SELECT id INTO m_proclamation_11065
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11065'
   LIMIT 1;

  IF m_proclamation_11065 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11065',
       'Modifying the Scope of Products of Canada Subject to the Additional Duties Imposed To Offset Canadian Discrimination Against the Commerce of the United States With Respect to Motor Vehicles',
       'Modifying the Scope of Products of Canada Subject to the Additional Duties Imposed To Offset Canadian Discrimination Against the Commerce of the United States With Respect to Motor Vehicles',
       'Signed 2026-09-08 and published at 91 FR 58339 on 2026-09-14. Changed which Canadian products face the 50 percent duty tied to motor vehicles, adding some and removing others.',
       NULL, TIMESTAMPTZ '2026-09-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11065","frCitation":"91 FR 58339","frDocumentNumber":"2026-18839"}'::jsonb)
    RETURNING id INTO m_proclamation_11065;
  END IF;

  IF m_proclamation_11065 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11065 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11065, 'econ_trade', true, 'yea_supports',
         'Clause 1 adds products in Annex I Part A to the 50 percent duty under Proclamation 11048 and removes products in Part B.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11065, 'trump', 'issued', true, TIMESTAMPTZ '2026-09-08T00:00:00Z', u,
       'Signed Proclamation 11065 on 2026-09-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11065 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-09-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11065 document record, 91 FR 58339',
             'https://www.federalregister.gov/documents/2026/09/14/2026-18839/modifying-the-scope-of-products-of-canada-subject-to-the-additional-duties-imposed-to-offset',
             'Signed September 8, 2026 and published September 14, 2026 at 91 FR 58339. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-09-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 102. Proclamation 11069 - Restriction on Entry of Certain Nonimmigrant Workers
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/09/23/2026-19554/restriction-on-entry-of-certain-nonimmigrant-workers';
  us := 'https://www.federalregister.gov/documents/2026/09/23/2026-19554/restriction-on-entry-of-certain-nonimmigrant-workers';

  SELECT id INTO m_proclamation_11069
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11069'
   LIMIT 1;

  IF m_proclamation_11069 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11069',
       'Restriction on Entry of Certain Nonimmigrant Workers',
       'Restriction on Entry of Certain Nonimmigrant Workers',
       'Signed 2026-09-18 and published at 91 FR 60497 on 2026-09-23. Extended the $100,000 payment requirement for new H-1B worker petitions for another 12 months.',
       NULL, TIMESTAMPTZ '2026-09-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11069","frCitation":"91 FR 60497","frDocumentNumber":"2026-19554"}'::jsonb)
    RETURNING id INTO m_proclamation_11069;
  END IF;

  IF m_proclamation_11069 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11069 AND issue_key = 'h1b_visas') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11069, 'h1b_visas', true, 'yea_opposes',
         'Section 1 continues the restriction on H-1B entry except where the petition carries a $100,000 payment, noting the restrictions of Proclamation 10973 and extending them.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11069 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11069, 'econ_workers', false, 'yea_supports',
         'The proclamation extends the H-1B restriction adopted to address program abuses.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11069, 'trump', 'issued', true, TIMESTAMPTZ '2026-09-18T00:00:00Z', u,
       'Signed Proclamation 11069 on 2026-09-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11069 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-09-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11069 document record, 91 FR 60497',
             'https://www.federalregister.gov/documents/2026/09/23/2026-19554/restriction-on-entry-of-certain-nonimmigrant-workers',
             'Signed September 18, 2026 and published September 23, 2026 at 91 FR 60497. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-09-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 103. Proclamation 11074 - Adjusting Imports of Wind Turbines and Their Parts and Components Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/10/28/2026-22049/adjusting-imports-of-wind-turbines-and-their-parts-and-components-into-the-united-states';
  us := 'https://www.federalregister.gov/documents/2026/10/28/2026-22049/adjusting-imports-of-wind-turbines-and-their-parts-and-components-into-the-united-states';

  SELECT id INTO m_proclamation_11074
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11074'
   LIMIT 1;

  IF m_proclamation_11074 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11074',
       'Adjusting Imports of Wind Turbines and Their Parts and Components Into the United States',
       'Adjusting Imports of Wind Turbines and Their Parts and Components Into the United States',
       'Signed 2026-10-22 and published at 91 FR 68001 on 2026-10-28. Found imports of wind turbines and parts a national security concern and ordered trade talks.',
       NULL, TIMESTAMPTZ '2026-10-22T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11074","frCitation":"91 FR 68001","frDocumentNumber":"2026-22049"}'::jsonb)
    RETURNING id INTO m_proclamation_11074;
  END IF;

  IF m_proclamation_11074 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11074 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11074, 'econ_trade', true, 'yea_supports',
         'Clause 1 directs the Secretary and the Trade Representative to pursue negotiations to address the national security threat found in the proclamation.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11074, 'trump', 'issued', true, TIMESTAMPTZ '2026-10-22T00:00:00Z', u,
       'Signed Proclamation 11074 on 2026-10-22. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11074 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-10-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11074 document record, 91 FR 68001',
             'https://www.federalregister.gov/documents/2026/10/28/2026-22049/adjusting-imports-of-wind-turbines-and-their-parts-and-components-into-the-united-states',
             'Signed October 22, 2026 and published October 28, 2026 at 91 FR 68001. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-10-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 104. Proclamation 11076 - Further Modifying the Scope of Products of Canada Subject to the Additional Duties Imposed To Offset Canadian Discrimination Against the Commerce of the United States With Respect to Motor Vehicles
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/10/30/2026-22292/further-modifying-the-scope-of-products-of-canada-subject-to-the-additional-duties-imposed-to-offset';
  us := 'https://www.federalregister.gov/documents/2026/10/30/2026-22292/further-modifying-the-scope-of-products-of-canada-subject-to-the-additional-duties-imposed-to-offset';

  SELECT id INTO m_proclamation_11076
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11076'
   LIMIT 1;

  IF m_proclamation_11076 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11076',
       'Further Modifying the Scope of Products of Canada Subject to the Additional Duties Imposed To Offset Canadian Discrimination Against the Commerce of the United States With Respect to Motor Vehicles',
       'Further Modifying the Scope of Products of Canada Subject to the Additional Duties Imposed To Offset Canadian Discrimination Against the Commerce of the United States With Respect to Motor Vehicles',
       'Signed 2026-10-23 and published at 91 FR 68861 on 2026-10-30. Changed again which Canadian products face the 50 percent duty tied to motor vehicles.',
       NULL, TIMESTAMPTZ '2026-10-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11076","frCitation":"91 FR 68861","frDocumentNumber":"2026-22292"}'::jsonb)
    RETURNING id INTO m_proclamation_11076;
  END IF;

  IF m_proclamation_11076 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11076 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11076, 'econ_trade', true, 'yea_supports',
         'Clause 1 removes some products from, and adds others to, the 50 percent duty under Proclamation 11048.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11076, 'trump', 'issued', true, TIMESTAMPTZ '2026-10-23T00:00:00Z', u,
       'Signed Proclamation 11076 on 2026-10-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11076 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-10-30T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11076 document record, 91 FR 68861',
             'https://www.federalregister.gov/documents/2026/10/30/2026-22292/further-modifying-the-scope-of-products-of-canada-subject-to-the-additional-duties-imposed-to-offset',
             'Signed October 23, 2026 and published October 30, 2026 at 91 FR 68861. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-10-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 105. Proclamation 11077 - Adjusting Imports of Robotics, Industrial Machinery, and Their Parts and Components Into the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/11/02/2026-22385/adjusting-imports-of-robotics-industrial-machinery-and-their-parts-and-components-into-the-united';
  us := 'https://www.federalregister.gov/documents/2026/11/02/2026-22385/adjusting-imports-of-robotics-industrial-machinery-and-their-parts-and-components-into-the-united';

  SELECT id INTO m_proclamation_11077
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11077'
   LIMIT 1;

  IF m_proclamation_11077 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11077',
       'Adjusting Imports of Robotics, Industrial Machinery, and Their Parts and Components Into the United States',
       'Adjusting Imports of Robotics, Industrial Machinery, and Their Parts and Components Into the United States',
       'Signed 2026-10-28 and published at 91 FR 69199 on 2026-11-02. Found imports of robotics and industrial machinery a national security concern and ordered trade talks, leaving tariffs as a possible later step.',
       NULL, TIMESTAMPTZ '2026-10-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11077","frCitation":"91 FR 69199","frDocumentNumber":"2026-22385"}'::jsonb)
    RETURNING id INTO m_proclamation_11077;
  END IF;

  IF m_proclamation_11077 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11077 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11077, 'econ_trade', true, 'yea_supports',
         'Clause 1 directs negotiations and says tariffs, quotas or investment incentives may be considered later.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11077, 'trump', 'issued', true, TIMESTAMPTZ '2026-10-28T00:00:00Z', u,
       'Signed Proclamation 11077 on 2026-10-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11077 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-11-02T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11077 document record, 91 FR 69199',
             'https://www.federalregister.gov/documents/2026/11/02/2026-22385/adjusting-imports-of-robotics-industrial-machinery-and-their-parts-and-components-into-the-united',
             'Signed October 28, 2026 and published November 2, 2026 at 91 FR 69199. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-11-02T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 106. Proclamation 11079 - The American Declaration of Freedom in Space
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/11/06/2026-22789/the-american-declaration-of-freedom-in-space';
  us := 'https://www.federalregister.gov/documents/2026/11/06/2026-22789/the-american-declaration-of-freedom-in-space';

  SELECT id INTO m_proclamation_11079
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11079'
   LIMIT 1;

  IF m_proclamation_11079 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11079',
       'The American Declaration of Freedom in Space',
       'The American Declaration of Freedom in Space',
       'Signed 2026-11-03 and published at 91 FR 70767 on 2026-11-06. Declared that outer space is open to exploration, development and permanent presence by Americans, in line with U.S. law and treaty obligations.',
       NULL, TIMESTAMPTZ '2026-11-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11079","frCitation":"91 FR 70767","frDocumentNumber":"2026-22789"}'::jsonb)
    RETURNING id INTO m_proclamation_11079;
  END IF;

  IF m_proclamation_11079 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11079 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11079, 'tech_innovation', true, 'yea_supports',
         'The operative clause proclaims that the solar system and outer space are open to exploration, development, use, and the establishment of a permanent presence by American citizens.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11079, 'trump', 'issued', true, TIMESTAMPTZ '2026-11-03T00:00:00Z', u,
       'Signed Proclamation 11079 on 2026-11-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11079 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-11-06T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11079 document record, 91 FR 70767',
             'https://www.federalregister.gov/documents/2026/11/06/2026-22789/the-american-declaration-of-freedom-in-space',
             'Signed November 3, 2026 and published November 6, 2026 at 91 FR 70767. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-11-06T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 107. Proclamation 11080 - Establishment of the Oval Office National Monument
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/11/12/2026-23113/establishment-of-the-oval-office-national-monument';
  us := 'https://www.federalregister.gov/documents/2026/11/12/2026-23113/establishment-of-the-oval-office-national-monument';

  SELECT id INTO m_proclamation_11080
    FROM vr_measures
   WHERE measure_type = 'proclamation' AND chamber = 'executive'
     AND number = 'Proclamation 11080'
   LIMIT 1;

  IF m_proclamation_11080 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11080',
       'Establishment of the Oval Office National Monument',
       'Establishment of the Oval Office National Monument',
       'Signed 2026-11-05 and published at 91 FR 73135 on 2026-11-12. Made the Oval Office a national monument, putting its preservation under the National Park Service.',
       NULL, TIMESTAMPTZ '2026-11-05T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation":"11080","frCitation":"91 FR 73135","frDocumentNumber":"2026-23113"}'::jsonb)
    RETURNING id INTO m_proclamation_11080;
  END IF;

  IF m_proclamation_11080 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_proclamation_11080 AND issue_key = 'lands_preserve') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_proclamation_11080, 'lands_preserve', true, 'yea_supports',
         'The proclamation establishes the Oval Office National Monument and directs the Secretary of the Interior, through the National Park Service, to manage it to protect its historic character.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_proclamation_11080, 'trump', 'issued', true, TIMESTAMPTZ '2026-11-05T00:00:00Z', u,
       'Signed Proclamation 11080 on 2026-11-05. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_proclamation_11080 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-11-12T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Proclamation 11080 document record, 91 FR 73135',
             'https://www.federalregister.gov/documents/2026/11/12/2026-23113/establishment-of-the-oval-office-national-monument',
             'Signed November 5, 2026 and published November 12, 2026 at 91 FR 73135. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-11-12T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 108. Presidential Memorandum, 82 FR 8495 - The Mexico City Policy
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/01/25/2017-01843/the-mexico-city-policy';
  us := 'https://www.federalregister.gov/documents/2017/01/25/2017-01843/the-mexico-city-policy';

  SELECT id INTO m_presidential_memorandum_82_fr_8495
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 82 FR 8495'
   LIMIT 1;

  IF m_presidential_memorandum_82_fr_8495 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 82 FR 8495',
       'The Mexico City Policy',
       'The Mexico City Policy',
       'Signed 2017-01-23 and published at 82 FR 8495 on 2017-01-25. Brought back the Mexico City Policy, barring U.S. family planning aid to foreign groups that perform or promote abortion, and extended it to global health aid across all agencies.',
       NULL, TIMESTAMPTZ '2017-01-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"82 FR 8495","frDocumentNumber":"2017-01843"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_82_fr_8495;
  END IF;

  IF m_presidential_memorandum_82_fr_8495 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_8495 AND issue_key = 'pro_life') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_8495, 'pro_life', true, 'yea_supports',
         'The memorandum revokes the Presidential Memorandum of January 23, 2009 and reinstates the Presidential Memorandum of January 22, 2001 restoring the Mexico City Policy, and directs the Secretary of State to extend its requirements to global health assistance furnished by all departments or agencies. A January 28, 2021 memorandum revoked it.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_8495 AND issue_key = 'usaid_foreign_aid') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_8495, 'usaid_foreign_aid', false, 'yea_supports',
         'The memorandum directs that U.S. taxpayer dollars not fund organizations or programs that support or participate in the management of a program of coercive abortion or involuntary sterilization, and applies the policy across global health assistance.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_82_fr_8495, 'trump', 'issued', true, TIMESTAMPTZ '2017-01-23T00:00:00Z', u,
       'Signed Presidential Memorandum, 82 FR 8495 on 2017-01-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_82_fr_8495 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-01-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 82 FR 8495 document record, 82 FR 8495',
             'https://www.federalregister.gov/documents/2017/01/25/2017-01843/the-mexico-city-policy',
             'Signed January 23, 2017 and published January 25, 2017 at 82 FR 8495. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-01-25T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-01-28T00:00:00Z',
             'President of the United States, by later presidential memorandum',
             'Federal Register — Presidential Memorandum of January 28, 2021, Protecting Women''s Health at Home and Abroad, 86 FR 33077',
             'https://www.federalregister.gov/documents/2021/06/24/2021-13638/protecting-womens-health-at-home-and-abroad',
             'The Presidential Memorandum of January 28, 2021, Protecting Women''s Health at Home and Abroad, states: "The Presidential Memorandum of January 23, 2017 (The Mexico City Policy), is revoked." A January 2025 memorandum later reinstated the policy under its own terms. Read from Presidential Memorandum of January 28, 2021 itself, signed January 28, 2021 and published June 24, 2021 at 86 FR 33077. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-01-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 109. Presidential Memorandum, 82 FR 8659 - Construction of American Pipelines
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/01/30/2017-02031/construction-of-american-pipelines';
  us := 'https://www.federalregister.gov/documents/2017/01/30/2017-02031/construction-of-american-pipelines';

  SELECT id INTO m_presidential_memorandum_82_fr_8659
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 82 FR 8659'
   LIMIT 1;

  IF m_presidential_memorandum_82_fr_8659 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 82 FR 8659',
       'Construction of American Pipelines',
       'Construction of American Pipelines',
       'Signed 2017-01-24 and published at 82 FR 8659 on 2017-01-30. Ordered a plan so that new, repaired or expanded pipelines in the U.S. use American-made materials and equipment wherever possible.',
       NULL, TIMESTAMPTZ '2017-01-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"82 FR 8659","frDocumentNumber":"2017-02031"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_82_fr_8659;
  END IF;

  IF m_presidential_memorandum_82_fr_8659 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_8659 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_8659, 'econ_workers', true, 'yea_supports',
         'The Secretary of Commerce shall develop a plan under which all new pipelines, as well as retrofitted, repaired, or expanded pipelines, inside the United States use materials and equipment produced in the United States, to the maximum extent possible, and submit it within 180 days.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_8659 AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_8659, 'energy_production', false, 'yea_supports',
         'The plan covers pipelines and defines produced in the United States to require that all manufacturing processes for iron or steel products occurred in the United States.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_82_fr_8659, 'trump', 'issued', true, TIMESTAMPTZ '2017-01-24T00:00:00Z', u,
       'Signed Presidential Memorandum, 82 FR 8659 on 2017-01-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_82_fr_8659 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-01-30T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 82 FR 8659 document record, 82 FR 8659',
             'https://www.federalregister.gov/documents/2017/01/30/2017-02031/construction-of-american-pipelines',
             'Signed January 24, 2017 and published January 30, 2017 at 82 FR 8659. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-01-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 110. Presidential Memorandum, 82 FR 8661 - Construction of the Dakota Access Pipeline
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/01/30/2017-02032/construction-of-the-dakota-access-pipeline';
  us := 'https://www.federalregister.gov/documents/2017/01/30/2017-02032/construction-of-the-dakota-access-pipeline';

  SELECT id INTO m_presidential_memorandum_82_fr_8661
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 82 FR 8661'
   LIMIT 1;

  IF m_presidential_memorandum_82_fr_8661 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 82 FR 8661',
       'Construction of the Dakota Access Pipeline',
       'Construction of the Dakota Access Pipeline',
       'Signed 2017-01-24 and published at 82 FR 8661 on 2017-01-30. Told the Army Corps of Engineers to quickly review and approve the remaining approvals for the Dakota Access Pipeline.',
       NULL, TIMESTAMPTZ '2017-01-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"82 FR 8661","frDocumentNumber":"2017-02032"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_82_fr_8661;
  END IF;

  IF m_presidential_memorandum_82_fr_8661 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_8661 AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_8661, 'energy_production', true, 'yea_supports',
         'Section 2 directs the Secretary of the Army to instruct the Army Corps of Engineers to review and approve in an expedited manner, to the extent permitted by law and as warranted, requests for approvals to construct and operate the Dakota Access Pipeline.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_8661 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_8661, 'permitting_reform', false, 'yea_supports',
         'The directive covers easements to cross federal areas, Clean Water Act permits and Rivers and Harbors Act approvals.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_82_fr_8661, 'trump', 'issued', true, TIMESTAMPTZ '2017-01-24T00:00:00Z', u,
       'Signed Presidential Memorandum, 82 FR 8661 on 2017-01-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_82_fr_8661 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-01-30T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 82 FR 8661 document record, 82 FR 8661',
             'https://www.federalregister.gov/documents/2017/01/30/2017-02032/construction-of-the-dakota-access-pipeline',
             'Signed January 24, 2017 and published January 30, 2017 at 82 FR 8661. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-01-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 111. Presidential Memorandum, 82 FR 8667 - Streamlining Permitting and Reducing Regulatory Burdens for Domestic Manufacturing
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/01/30/2017-02044/streamlining-permitting-and-reducing-regulatory-burdens-for-domestic-manufacturing';
  us := 'https://www.federalregister.gov/documents/2017/01/30/2017-02044/streamlining-permitting-and-reducing-regulatory-burdens-for-domestic-manufacturing';

  SELECT id INTO m_presidential_memorandum_82_fr_8667
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 82 FR 8667'
   LIMIT 1;

  IF m_presidential_memorandum_82_fr_8667 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 82 FR 8667',
       'Streamlining Permitting and Reducing Regulatory Burdens for Domestic Manufacturing',
       'Streamlining Permitting and Reducing Regulatory Burdens for Domestic Manufacturing',
       'Signed 2017-01-24 and published at 82 FR 8667 on 2017-01-30. Ordered agencies to speed up permits for building or expanding U.S. factories and to cut regulations that burden domestic manufacturers.',
       NULL, TIMESTAMPTZ '2017-01-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"82 FR 8667","frDocumentNumber":"2017-02044"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_82_fr_8667;
  END IF;

  IF m_presidential_memorandum_82_fr_8667 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_8667 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_8667, 'permitting_reform', true, 'yea_supports',
         'Section 1 directs agencies to support the expansion of manufacturing in the United States through expedited reviews of and approvals for proposals to construct or expand manufacturing facilities and through reductions in regulatory burdens affecting domestic manufacturing.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_8667 AND issue_key = 'econ_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_8667, 'econ_growth', false, 'yea_supports',
         'The memorandum supports expansion of manufacturing through faster approvals and fewer regulatory burdens.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_82_fr_8667, 'trump', 'issued', true, TIMESTAMPTZ '2017-01-24T00:00:00Z', u,
       'Signed Presidential Memorandum, 82 FR 8667 on 2017-01-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_82_fr_8667 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-01-30T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 82 FR 8667 document record, 82 FR 8667',
             'https://www.federalregister.gov/documents/2017/01/30/2017-02044/streamlining-permitting-and-reducing-regulatory-burdens-for-domestic-manufacturing',
             'Signed January 24, 2017 and published January 30, 2017 at 82 FR 8667. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-01-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 112. Presidential Memorandum, 82 FR 8983 - Rebuilding the U.S. Armed Forces
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/02/01/2017-02282/rebuilding-the-us-armed-forces';
  us := 'https://www.federalregister.gov/documents/2017/02/01/2017-02282/rebuilding-the-us-armed-forces';

  SELECT id INTO m_presidential_memorandum_82_fr_8983
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 82 FR 8983'
   LIMIT 1;

  IF m_presidential_memorandum_82_fr_8983 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 82 FR 8983',
       'Rebuilding the U.S. Armed Forces',
       'Rebuilding the U.S. Armed Forces',
       'Signed 2017-01-27 and published at 82 FR 8983 on 2017-02-01. Ordered a 30-day review of military readiness and a 2017 budget amendment to rebuild the armed forces.',
       NULL, TIMESTAMPTZ '2017-01-27T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"82 FR 8983","frDocumentNumber":"2017-02282"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_82_fr_8983;
  END IF;

  IF m_presidential_memorandum_82_fr_8983 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_8983 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_8983, 'strong_defense', true, 'yea_supports',
         'Section 2 directs the Secretary of Defense to conduct a 30-day Readiness Review covering training, equipment maintenance, munitions, modernization and infrastructure, and with OMB to develop a fiscal year 2017 budget amendment for military readiness.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_82_fr_8983, 'trump', 'issued', true, TIMESTAMPTZ '2017-01-27T00:00:00Z', u,
       'Signed Presidential Memorandum, 82 FR 8983 on 2017-01-27. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_82_fr_8983 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-02-01T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 82 FR 8983 document record, 82 FR 8983',
             'https://www.federalregister.gov/documents/2017/02/01/2017-02282/rebuilding-the-us-armed-forces',
             'Signed January 27, 2017 and published February 1, 2017 at 82 FR 8983. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-02-01T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 113. Presidential Memorandum, 82 FR 9675 - Fiduciary Duty Rule
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/02/07/2017-02656/fiduciary-duty-rule';
  us := 'https://www.federalregister.gov/documents/2017/02/07/2017-02656/fiduciary-duty-rule';

  SELECT id INTO m_presidential_memorandum_82_fr_9675
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 82 FR 9675'
   LIMIT 1;

  IF m_presidential_memorandum_82_fr_9675 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 82 FR 9675',
       'Fiduciary Duty Rule',
       'Fiduciary Duty Rule',
       'Signed 2017-02-03 and published at 82 FR 9675 on 2017-02-07. Ordered the Labor Department to review the fiduciary rule for retirement advisers to see whether it limited Americans'' access to retirement advice.',
       NULL, TIMESTAMPTZ '2017-02-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"82 FR 9675","frDocumentNumber":"2017-02656"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_82_fr_9675;
  END IF;

  IF m_presidential_memorandum_82_fr_9675 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_9675 AND issue_key = 'financial_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_9675, 'financial_regulation', true, 'yea_opposes',
         'Section 1 directs the Secretary of Labor to examine the Fiduciary Duty Rule to determine whether it may adversely affect the ability of Americans to gain access to retirement information and financial advice, and to prepare an updated economic and legal analysis.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_9675 AND issue_key = 'retirement_savings') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_9675, 'retirement_savings', false, 'yea_supports',
         'The review must consider whether the rule has harmed or is likely to harm investors due to a reduction of access to retirement savings offerings, information or related financial advice.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_82_fr_9675, 'trump', 'issued', true, TIMESTAMPTZ '2017-02-03T00:00:00Z', u,
       'Signed Presidential Memorandum, 82 FR 9675 on 2017-02-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_82_fr_9675 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-02-07T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 82 FR 9675 document record, 82 FR 9675',
             'https://www.federalregister.gov/documents/2017/02/07/2017-02656/fiduciary-duty-rule',
             'Signed February 3, 2017 and published February 7, 2017 at 82 FR 9675. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-02-07T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 114. Presidential Memorandum, 82 FR 16279 - Implementing Immediate Heightened Screening and Vetting of Applications for Visas and Other Immigration Benefits, Ensuring Enforcement of All Laws for Entry Into the United States, and Increasing Transparency Among Departments and Agencies of the Federal Government and for the American People
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/04/03/2017-06702/implementing-immediate-heightened-screening-and-vetting-of-applications-for-visas-and-other';
  us := 'https://www.federalregister.gov/documents/2017/04/03/2017-06702/implementing-immediate-heightened-screening-and-vetting-of-applications-for-visas-and-other';

  SELECT id INTO m_presidential_memorandum_82_fr_16279
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 82 FR 16279'
   LIMIT 1;

  IF m_presidential_memorandum_82_fr_16279 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 82 FR 16279',
       'Implementing Immediate Heightened Screening and Vetting of Applications for Visas and Other Immigration Benefits, Ensuring Enforcement of All Laws for Entry Into the United States, and Increasing Transparency Among Departments and Agencies of the Federal Government and for the American People',
       'Implementing Immediate Heightened Screening and Vetting of Applications for Visas and Other Immigration Benefits, Ensuring Enforcement of All Laws for Entry Into the United States, and Increasing Transparency Among Departments and Agencies of the Federal Government and for the American People',
       'Signed 2017-03-06 and published at 82 FR 16279 on 2017-04-03. Ordered tougher screening and vetting of visa and immigration benefit applicants to keep out people who might commit terrorist acts.',
       NULL, TIMESTAMPTZ '2017-03-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"82 FR 16279","frDocumentNumber":"2017-06702"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_82_fr_16279;
  END IF;

  IF m_presidential_memorandum_82_fr_16279 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_16279 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_16279, 'border_security', true, 'yea_supports',
         'Section 1 states that to avert the entry of foreign nationals who may aid, support, or commit violent, criminal, or terrorist acts, it is critical to enhance the screening and vetting protocols for granting visas, admission, or other benefits. Executive Order 14013 revoked this memorandum on February 4, 2021.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_16279 AND issue_key = 'travel_tourism') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_16279, 'travel_tourism', false, 'yea_opposes',
         'The memorandum directs heightened screening and vetting of applications for visas and other immigration benefits.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_82_fr_16279, 'trump', 'issued', true, TIMESTAMPTZ '2017-03-06T00:00:00Z', u,
       'Signed Presidential Memorandum, 82 FR 16279 on 2017-03-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_82_fr_16279 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-04-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 82 FR 16279 document record, 82 FR 16279',
             'https://www.federalregister.gov/documents/2017/04/03/2017-06702/implementing-immediate-heightened-screening-and-vetting-of-applications-for-visas-and-other',
             'Signed March 6, 2017 and published April 3, 2017 at 82 FR 16279. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-04-03T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-02-04T00:00:00Z',
             'President of the United States, by later executive order',
             'Federal Register — Executive Order 14013, Rebuilding and Enhancing Programs To Resettle Refugees and Planning for the Impact of Climate Change on Migration, 86 FR 8839',
             'https://www.federalregister.gov/documents/2021/02/09/2021-02804/rebuilding-and-enhancing-programs-to-resettle-refugees-and-planning-for-the-impact-of-climate-change',
             'Executive Order 14013 revokes "The Presidential Memorandum of March 6, 2017 (Implementing Immediate Heightened Screening and Vetting of Applications for Visas and Other Immigration Benefits...)". Read from Executive Order 14013 itself, signed February 4, 2021 and published February 9, 2021 at 86 FR 8839. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-02-04T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 115. Presidential Memorandum, 82 FR 27965 - Effective Date in Executive Order 13780
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/06/19/2017-12901/effective-date-in-executive-order-13780';
  us := 'https://www.federalregister.gov/documents/2017/06/19/2017-12901/effective-date-in-executive-order-13780';

  SELECT id INTO m_presidential_memorandum_82_fr_27965
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 82 FR 27965'
   LIMIT 1;

  IF m_presidential_memorandum_82_fr_27965 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 82 FR 27965',
       'Effective Date in Executive Order 13780',
       'Effective Date in Executive Order 13780',
       'Signed 2017-06-14 and published at 82 FR 27965 on 2017-06-19. Set the start of the revised travel restrictions at 72 hours after courts lifted injunctions against them.',
       NULL, TIMESTAMPTZ '2017-06-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"82 FR 27965","frDocumentNumber":"2017-12901"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_82_fr_27965;
  END IF;

  IF m_presidential_memorandum_82_fr_27965 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_27965 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_27965, 'border_security', true, 'yea_supports',
         'The memorandum directs the agencies to begin implementation of each relevant provision of sections 2 and 6 of Executive Order 13780 72 hours after all applicable injunctions are lifted or stayed, while allowing visas to be issued and eligible aliens admitted without regard to those sections before then.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_82_fr_27965, 'trump', 'issued', true, TIMESTAMPTZ '2017-06-14T00:00:00Z', u,
       'Signed Presidential Memorandum, 82 FR 27965 on 2017-06-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_82_fr_27965 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-06-19T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 82 FR 27965 document record, 82 FR 27965',
             'https://www.federalregister.gov/documents/2017/06/19/2017-12901/effective-date-in-executive-order-13780',
             'Signed June 14, 2017 and published June 19, 2017 at 82 FR 27965. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-06-19T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 116. Presidential Memorandum, 82 FR 39953 - Elevation of U.S. Cyber Command to a Unified Combatant Command
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/08/23/2017-17947/elevation-of-us-cyber-command-to-a-unified-combatant-command';
  us := 'https://www.federalregister.gov/documents/2017/08/23/2017-17947/elevation-of-us-cyber-command-to-a-unified-combatant-command';

  SELECT id INTO m_presidential_memorandum_82_fr_39953
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 82 FR 39953'
   LIMIT 1;

  IF m_presidential_memorandum_82_fr_39953 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 82 FR 39953',
       'Elevation of U.S. Cyber Command to a Unified Combatant Command',
       'Elevation of U.S. Cyber Command to a Unified Combatant Command',
       'Signed 2017-08-15 and published at 82 FR 39953 on 2017-08-23. Made U.S. Cyber Command a full unified combatant command, taking over cyber responsibilities from Strategic Command.',
       NULL, TIMESTAMPTZ '2017-08-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"82 FR 39953","frDocumentNumber":"2017-17947"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_82_fr_39953;
  END IF;

  IF m_presidential_memorandum_82_fr_39953 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_39953 AND issue_key = 'cybersecurity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_39953, 'cybersecurity', true, 'yea_supports',
         'The memorandum directs that U.S. Cyber Command be established as a Unified Combatant Command and assigns it the cyberspace-related responsibilities previously assigned to the Commander, U.S. Strategic Command.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_39953 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_39953, 'strong_defense', false, 'yea_supports',
         'Cyber Command receives the general responsibilities of a Unified Combatant Command.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_82_fr_39953, 'trump', 'issued', true, TIMESTAMPTZ '2017-08-15T00:00:00Z', u,
       'Signed Presidential Memorandum, 82 FR 39953 on 2017-08-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_82_fr_39953 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-08-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 82 FR 39953 document record, 82 FR 39953',
             'https://www.federalregister.gov/documents/2017/08/23/2017-17947/elevation-of-us-cyber-command-to-a-unified-combatant-command',
             'Signed August 15, 2017 and published August 23, 2017 at 82 FR 39953. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-08-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 117. Presidential Memorandum, 82 FR 41319 - Military Service by Transgender Individuals
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/08/30/2017-18544/military-service-by-transgender-individuals';
  us := 'https://www.federalregister.gov/documents/2017/08/30/2017-18544/military-service-by-transgender-individuals';

  SELECT id INTO m_presidential_memorandum_82_fr_41319
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 82 FR 41319'
   LIMIT 1;

  IF m_presidential_memorandum_82_fr_41319 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 82 FR 41319',
       'Military Service by Transgender Individuals',
       'Military Service by Transgender Individuals',
       'Signed 2017-08-25 and published at 82 FR 41319 on 2017-08-30. Returned the military to its pre-June 2016 policy on transgender service and stopped military funding of sex-reassignment surgery, with limited exceptions.',
       NULL, TIMESTAMPTZ '2017-08-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"82 FR 41319","frDocumentNumber":"2017-18544"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_82_fr_41319;
  END IF;

  IF m_presidential_memorandum_82_fr_41319 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_41319 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_41319, 'strong_defense', true, 'yea_supports',
         'Section 1(b) directs a return to the longstanding policy and practice on military service by transgender individuals that was in place prior to June 2016, and section 2(b) halts use of DoD or DHS resources to fund sex-reassignment surgical procedures except to protect the health of someone already in treatment. The March 23, 2018 memorandum revoked this one.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_41319 AND issue_key = 'lgbtq_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_41319, 'lgbtq_rights', false, 'yea_opposes',
         'The memorandum reverses the policy that permitted transgender individuals to serve openly.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_82_fr_41319, 'trump', 'issued', true, TIMESTAMPTZ '2017-08-25T00:00:00Z', u,
       'Signed Presidential Memorandum, 82 FR 41319 on 2017-08-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_82_fr_41319 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-08-30T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 82 FR 41319 document record, 82 FR 41319',
             'https://www.federalregister.gov/documents/2017/08/30/2017-18544/military-service-by-transgender-individuals',
             'Signed August 25, 2017 and published August 30, 2017 at 82 FR 41319. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-08-30T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2018-03-23T00:00:00Z',
             'President of the United States, by later presidential memorandum',
             'Federal Register — Presidential Memorandum of March 23, 2018, Military Service by Transgender Individuals, 83 FR 13367',
             'https://www.federalregister.gov/documents/2018/03/28/2018-06426/military-service-by-transgender-individuals',
             'The Presidential Memorandum of March 23, 2018, Military Service by Transgender Individuals, states: "I hereby revoke my memorandum of August 25, 2017, ''Military Service by Transgender Individuals''." Executive Order 14004 later noted that it "remains revoked." Read from Presidential Memorandum of March 23, 2018 itself, signed March 23, 2018 and published March 28, 2018 at 83 FR 13367. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2018-03-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 118. Presidential Memorandum, 82 FR 45417 - Increasing Access to High-Quality Science, Technology, Engineering, and Mathematics (STEM) Education
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/09/28/2017-21032/increasing-access-to-high-quality-science-technology-engineering-and-mathematics-stem-education';
  us := 'https://www.federalregister.gov/documents/2017/09/28/2017-21032/increasing-access-to-high-quality-science-technology-engineering-and-mathematics-stem-education';

  SELECT id INTO m_presidential_memorandum_82_fr_45417
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 82 FR 45417'
   LIMIT 1;

  IF m_presidential_memorandum_82_fr_45417 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 82 FR 45417',
       'Increasing Access to High-Quality Science, Technology, Engineering, and Mathematics (STEM) Education',
       'Increasing Access to High-Quality Science, Technology, Engineering, and Mathematics (STEM) Education',
       'Signed 2017-09-25 and published at 82 FR 45417 on 2017-09-28. Made STEM and computer science education a Department of Education priority, with a goal of at least $200 million a year in grants.',
       NULL, TIMESTAMPTZ '2017-09-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"82 FR 45417","frDocumentNumber":"2017-21032"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_82_fr_45417;
  END IF;

  IF m_presidential_memorandum_82_fr_45417 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_45417 AND issue_key = 'public_schools') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_45417, 'public_schools', true, 'yea_supports',
         'Section 2 directs the Secretary of Education to establish promotion of high-quality STEM education, with a particular focus on Computer Science, as a priority and to establish a goal of devoting at least $200 million in grant funds per year to it.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_45417 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_45417, 'tech_innovation', false, 'yea_supports',
         'The memorandum ties STEM skills to high-paying jobs and American ingenuity.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_82_fr_45417, 'trump', 'issued', true, TIMESTAMPTZ '2017-09-25T00:00:00Z', u,
       'Signed Presidential Memorandum, 82 FR 45417 on 2017-09-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_82_fr_45417 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-09-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 82 FR 45417 document record, 82 FR 45417',
             'https://www.federalregister.gov/documents/2017/09/28/2017-21032/increasing-access-to-high-quality-science-technology-engineering-and-mathematics-stem-education',
             'Signed September 25, 2017 and published September 28, 2017 at 82 FR 45417. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-09-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 119. Presidential Memorandum, 82 FR 50301 - Unmanned Aircraft Systems Integration Pilot Program
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2017/10/30/2017-23746/unmanned-aircraft-systems-integration-pilot-program';
  us := 'https://www.federalregister.gov/documents/2017/10/30/2017-23746/unmanned-aircraft-systems-integration-pilot-program';

  SELECT id INTO m_presidential_memorandum_82_fr_50301
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 82 FR 50301'
   LIMIT 1;

  IF m_presidential_memorandum_82_fr_50301 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 82 FR 50301',
       'Unmanned Aircraft Systems Integration Pilot Program',
       'Unmanned Aircraft Systems Integration Pilot Program',
       'Signed 2017-10-25 and published at 82 FR 50301 on 2017-10-30. Created a pilot program letting state, local and tribal governments test drone operations in U.S. airspace.',
       NULL, TIMESTAMPTZ '2017-10-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"82 FR 50301","frDocumentNumber":"2017-23746"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_82_fr_50301;
  END IF;

  IF m_presidential_memorandum_82_fr_50301 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_82_fr_50301 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_82_fr_50301, 'tech_innovation', true, 'yea_supports',
         'Section 2 directs the Secretary of Transportation to establish a UAS Integration Pilot Program within 90 days to test the further integration of unmanned aircraft systems into the national airspace in selected jurisdictions.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_82_fr_50301, 'trump', 'issued', true, TIMESTAMPTZ '2017-10-25T00:00:00Z', u,
       'Signed Presidential Memorandum, 82 FR 50301 on 2017-10-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_82_fr_50301 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2017-10-30T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 82 FR 50301 document record, 82 FR 50301',
             'https://www.federalregister.gov/documents/2017/10/30/2017-23746/unmanned-aircraft-systems-integration-pilot-program',
             'Signed October 25, 2017 and published October 30, 2017 at 82 FR 50301. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2017-10-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 120. Presidential Memorandum, 83 FR 1511 - Supporting Broadband Tower Facilities in Rural America on Federal Properties Managed by the Department of the Interior
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/01/12/2018-00628/supporting-broadband-tower-facilities-in-rural-america-on-federal-properties-managed-by-the';
  us := 'https://www.federalregister.gov/documents/2018/01/12/2018-00628/supporting-broadband-tower-facilities-in-rural-america-on-federal-properties-managed-by-the';

  SELECT id INTO m_presidential_memorandum_83_fr_1511
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 83 FR 1511'
   LIMIT 1;

  IF m_presidential_memorandum_83_fr_1511 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 83 FR 1511',
       'Supporting Broadband Tower Facilities in Rural America on Federal Properties Managed by the Department of the Interior',
       'Supporting Broadband Tower Facilities in Rural America on Federal Properties Managed by the Department of the Interior',
       'Signed 2018-01-08 and published at 83 FR 1511 on 2018-01-12. Ordered a plan to open Interior Department lands and towers to rural broadband equipment.',
       NULL, TIMESTAMPTZ '2018-01-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"83 FR 1511","frDocumentNumber":"2018-00628"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_83_fr_1511;
  END IF;

  IF m_presidential_memorandum_83_fr_1511 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_83_fr_1511 AND issue_key = 'broadband') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_83_fr_1511, 'broadband', true, 'yea_supports',
         'Section 2 directs the Secretary of the Interior to develop a plan to support rural broadband development and adoption by increasing access to tower facilities and other infrastructure assets managed by the department.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_83_fr_1511 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_83_fr_1511, 'rural_ag', false, 'yea_supports',
         'Section 1 makes it policy to accelerate deployment of affordable, reliable broadband in rural America.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_83_fr_1511, 'trump', 'issued', true, TIMESTAMPTZ '2018-01-08T00:00:00Z', u,
       'Signed Presidential Memorandum, 83 FR 1511 on 2018-01-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_83_fr_1511 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-01-12T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 83 FR 1511 document record, 83 FR 1511',
             'https://www.federalregister.gov/documents/2018/01/12/2018-00628/supporting-broadband-tower-facilities-in-rural-america-on-federal-properties-managed-by-the',
             'Signed January 8, 2018 and published January 12, 2018 at 83 FR 1511. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-01-12T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 121. Presidential Memorandum, 83 FR 13367 - Military Service by Transgender Individuals
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/03/28/2018-06426/military-service-by-transgender-individuals';
  us := 'https://www.federalregister.gov/documents/2018/03/28/2018-06426/military-service-by-transgender-individuals';

  SELECT id INTO m_presidential_memorandum_83_fr_13367
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 83 FR 13367'
   LIMIT 1;

  IF m_presidential_memorandum_83_fr_13367 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 83 FR 13367',
       'Military Service by Transgender Individuals',
       'Military Service by Transgender Individuals',
       'Signed 2018-03-23 and published at 83 FR 13367 on 2018-03-28. Let the Defense Department put in place its policy disqualifying people with a history or diagnosis of gender dysphoria from military service.',
       NULL, TIMESTAMPTZ '2018-03-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"83 FR 13367","frDocumentNumber":"2018-06426"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_83_fr_13367;
  END IF;

  IF m_presidential_memorandum_83_fr_13367 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_83_fr_13367 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_83_fr_13367, 'strong_defense', true, 'yea_supports',
         'The memorandum revokes the August 25, 2017 memorandum and provides that the Secretary of Defense and the Secretary of Homeland Security may implement any appropriate policies concerning military service by transgender individuals, noting the Defense Department policies disqualify transgender persons with a history or diagnosis of gender dysphoria except under limited circumstances. Executive Order 14004 revoked this memorandum on January 25, 2021.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_83_fr_13367 AND issue_key = 'lgbtq_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_83_fr_13367, 'lgbtq_rights', false, 'yea_opposes',
         'The Defense Department policies described in the memorandum disqualify transgender persons with a history or diagnosis of gender dysphoria except under certain limited circumstances.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_83_fr_13367, 'trump', 'issued', true, TIMESTAMPTZ '2018-03-23T00:00:00Z', u,
       'Signed Presidential Memorandum, 83 FR 13367 on 2018-03-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_83_fr_13367 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-03-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 83 FR 13367 document record, 83 FR 13367',
             'https://www.federalregister.gov/documents/2018/03/28/2018-06426/military-service-by-transgender-individuals',
             'Signed March 23, 2018 and published March 28, 2018 at 83 FR 13367. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-03-28T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-01-25T00:00:00Z',
             'President of the United States, by later executive order',
             'Federal Register — Executive Order 14004, Enabling All Qualified Americans To Serve Their Country in Uniform, 86 FR 7471',
             'https://www.federalregister.gov/documents/2021/01/28/2021-02034/enabling-all-qualified-americans-to-serve-their-country-in-uniform',
             'Executive Order 14004 states: "The Presidential Memorandum of March 23, 2018 (Military Service by Transgender Individuals), is hereby revoked." Read from Executive Order 14004 itself, signed January 25, 2021 and published January 28, 2021 at 86 FR 7471. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-01-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 122. Presidential Memorandum, 83 FR 16761 - Promoting Domestic Manufacturing and Job CreationPolicies and Procedures Relating to Implementation of Air Quality Standards
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/04/16/2018-08094/promoting-domestic-manufacturing-and-job-creationpolicies-and-procedures-relating-to-implementation';
  us := 'https://www.federalregister.gov/documents/2018/04/16/2018-08094/promoting-domestic-manufacturing-and-job-creationpolicies-and-procedures-relating-to-implementation';

  SELECT id INTO m_presidential_memorandum_83_fr_16761
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 83 FR 16761'
   LIMIT 1;

  IF m_presidential_memorandum_83_fr_16761 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 83 FR 16761',
       'Promoting Domestic Manufacturing and Job CreationPolicies and Procedures Relating to Implementation of Air Quality Standards',
       'Promoting Domestic Manufacturing and Job CreationPolicies and Procedures Relating to Implementation of Air Quality Standards',
       'Signed 2018-04-12 and published at 83 FR 16761 on 2018-04-16. Told EPA to act on state air quality plans within 18 months and to help states replace federal regional haze plans with their own.',
       NULL, TIMESTAMPTZ '2018-04-12T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"83 FR 16761","frDocumentNumber":"2018-08094"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_83_fr_16761;
  END IF;

  IF m_presidential_memorandum_83_fr_16761 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_83_fr_16761 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_83_fr_16761, 'gov_regulation', true, 'yea_opposes',
         'Section 1 directs the Administrator to endeavor to take final action on state implementation plans within 18 months of submission, and section 2 directs review of regional haze federal implementation plans to develop options to replace them with approvable state plans. Executive Order 13990 revoked this memorandum on January 20, 2021.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_83_fr_16761 AND issue_key = 'states_federal_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_83_fr_16761, 'states_federal_power', false, 'yea_supports',
         'The memorandum promotes replacing federal plans with approvable state plans.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_83_fr_16761, 'trump', 'issued', true, TIMESTAMPTZ '2018-04-12T00:00:00Z', u,
       'Signed Presidential Memorandum, 83 FR 16761 on 2018-04-12. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_83_fr_16761 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-04-16T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 83 FR 16761 document record, 83 FR 16761',
             'https://www.federalregister.gov/documents/2018/04/16/2018-08094/promoting-domestic-manufacturing-and-job-creationpolicies-and-procedures-relating-to-implementation',
             'Signed April 12, 2018 and published April 16, 2018 at 83 FR 16761. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-04-16T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-01-20T00:00:00Z',
             'President of the United States, by later executive order',
             'Federal Register — Executive Order 13990, Protecting Public Health and the Environment and Restoring Science To Tackle the Climate Crisis, 86 FR 7037',
             'https://www.federalregister.gov/documents/2021/01/25/2021-01765/protecting-public-health-and-the-environment-and-restoring-science-to-tackle-the-climate-crisis',
             'Executive Order 13990 states that "The Presidential Memorandum of April 12, 2018 (Promoting Domestic Manufacturing and Job Creation Policies and Procedures Relating to Implementation of Air Quality Standards)" and two water memoranda "are hereby revoked." Read from Executive Order 13990 itself, signed January 20, 2021 and published January 25, 2021 at 86 FR 7037. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 123. Presidential Memorandum, 83 FR 47791 - Modernizing the Monetary Reimbursement Model for the Delivery of Goods Through the International Postal System and Enhancing the Security and Safety of International Mail
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/09/20/2018-20667/modernizing-the-monetary-reimbursement-model-for-the-delivery-of-goods-through-the-international';
  us := 'https://www.federalregister.gov/documents/2018/09/20/2018-20667/modernizing-the-monetary-reimbursement-model-for-the-delivery-of-goods-through-the-international';

  SELECT id INTO m_presidential_memorandum_83_fr_47791
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 83 FR 47791'
   LIMIT 1;

  IF m_presidential_memorandum_83_fr_47791 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 83 FR 47791',
       'Modernizing the Monetary Reimbursement Model for the Delivery of Goods Through the International Postal System and Enhancing the Security and Safety of International Mail',
       'Modernizing the Monetary Reimbursement Model for the Delivery of Goods Through the International Postal System and Enhancing the Security and Safety of International Mail',
       'Signed 2018-08-23 and published at 83 FR 47791 on 2018-09-20. Pushed to reform international postal rates so foreign packages aren''t delivered in the U.S. at discounted rates, and to collect customs data on international mail.',
       NULL, TIMESTAMPTZ '2018-08-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"83 FR 47791","frDocumentNumber":"2018-20667"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_83_fr_47791;
  END IF;

  IF m_presidential_memorandum_83_fr_47791 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_83_fr_47791 AND issue_key = 'postal_service') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_83_fr_47791, 'postal_service', true, 'yea_supports',
         'Section 3 directs the United States to seek reforms to the Universal Postal Union providing fair and nondiscriminatory rates and terminal dues that cover costs, and the memorandum addresses collection of advance electronic customs data, noting self-declared rates as a possible step.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_83_fr_47791 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_83_fr_47791, 'econ_trade', false, 'yea_supports',
         'The memorandum aims at a system of fair and nondiscriminatory rates for goods.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_83_fr_47791, 'trump', 'issued', true, TIMESTAMPTZ '2018-08-23T00:00:00Z', u,
       'Signed Presidential Memorandum, 83 FR 47791 on 2018-08-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_83_fr_47791 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-09-20T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 83 FR 47791 document record, 83 FR 47791',
             'https://www.federalregister.gov/documents/2018/09/20/2018-20667/modernizing-the-monetary-reimbursement-model-for-the-delivery-of-goods-through-the-international',
             'Signed August 23, 2018 and published September 20, 2018 at 83 FR 47791. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-09-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 124. Presidential Memorandum, 83 FR 53961 - Promoting the Reliable Supply and Delivery of Water in the West
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/10/25/2018-23519/promoting-the-reliable-supply-and-delivery-of-water-in-the-west';
  us := 'https://www.federalregister.gov/documents/2018/10/25/2018-23519/promoting-the-reliable-supply-and-delivery-of-water-in-the-west';

  SELECT id INTO m_presidential_memorandum_83_fr_53961
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 83 FR 53961'
   LIMIT 1;

  IF m_presidential_memorandum_83_fr_53961 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 83 FR 53961',
       'Promoting the Reliable Supply and Delivery of Water in the West',
       'Promoting the Reliable Supply and Delivery of Water in the West',
       'Signed 2018-10-19 and published at 83 FR 53961 on 2018-10-25. Ordered faster federal reviews of western water projects so water reaches farms and communities more reliably.',
       NULL, TIMESTAMPTZ '2018-10-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"83 FR 53961","frDocumentNumber":"2018-23519"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_83_fr_53961;
  END IF;

  IF m_presidential_memorandum_83_fr_53961 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_83_fr_53961 AND issue_key = 'water') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_83_fr_53961, 'water', true, 'yea_supports',
         'Section 2 directs the Secretaries of the Interior and Commerce to streamline western water infrastructure regulatory processes and remove unnecessary burdens. Executive Order 13990 revoked this memorandum on January 20, 2021.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_83_fr_53961 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_83_fr_53961, 'rural_ag', false, 'yea_supports',
         'Section 1 notes federal water infrastructure provides reliable water supplies for farms, families and businesses.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_83_fr_53961, 'trump', 'issued', true, TIMESTAMPTZ '2018-10-19T00:00:00Z', u,
       'Signed Presidential Memorandum, 83 FR 53961 on 2018-10-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_83_fr_53961 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-10-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 83 FR 53961 document record, 83 FR 53961',
             'https://www.federalregister.gov/documents/2018/10/25/2018-23519/promoting-the-reliable-supply-and-delivery-of-water-in-the-west',
             'Signed October 19, 2018 and published October 25, 2018 at 83 FR 53961. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-10-25T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-01-20T00:00:00Z',
             'President of the United States, by later executive order',
             'Federal Register — Executive Order 13990, Protecting Public Health and the Environment and Restoring Science To Tackle the Climate Crisis, 86 FR 7037',
             'https://www.federalregister.gov/documents/2021/01/25/2021-01765/protecting-public-health-and-the-environment-and-restoring-science-to-tackle-the-climate-crisis',
             'Executive Order 13990 states that "the Presidential Memorandum of October 19, 2018 (Promoting the Reliable Supply and Delivery of Water in the West)" is among those that "are hereby revoked." Read from Executive Order 13990 itself, signed January 20, 2021 and published January 25, 2021 at 86 FR 7037. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 125. Presidential Memorandum, 83 FR 54513 - Developing a Sustainable Spectrum Strategy for America's Future
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/10/30/2018-23839/developing-a-sustainable-spectrum-strategy-for-americas-future';
  us := 'https://www.federalregister.gov/documents/2018/10/30/2018-23839/developing-a-sustainable-spectrum-strategy-for-americas-future';

  SELECT id INTO m_presidential_memorandum_83_fr_54513
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 83 FR 54513'
   LIMIT 1;

  IF m_presidential_memorandum_83_fr_54513 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 83 FR 54513',
       'Developing a Sustainable Spectrum Strategy for America''s Future',
       'Developing a Sustainable Spectrum Strategy for America''s Future',
       'Signed 2018-10-25 and published at 83 FR 54513 on 2018-10-30. Ordered a national strategy for managing radio spectrum to support wireless broadband and other needs.',
       NULL, TIMESTAMPTZ '2018-10-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"83 FR 54513","frDocumentNumber":"2018-23839"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_83_fr_54513;
  END IF;

  IF m_presidential_memorandum_83_fr_54513 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_83_fr_54513 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_83_fr_54513, 'tech_innovation', true, 'yea_supports',
         'The memorandum directs development of a National Spectrum Strategy and agency reports on spectrum use. A November 13, 2023 memorandum revoked it.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_83_fr_54513 AND issue_key = 'broadband') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_83_fr_54513, 'broadband', false, 'yea_supports',
         'Section 1 notes the growth of mobile wireless broadband connectivity.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_83_fr_54513, 'trump', 'issued', true, TIMESTAMPTZ '2018-10-25T00:00:00Z', u,
       'Signed Presidential Memorandum, 83 FR 54513 on 2018-10-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_83_fr_54513 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-10-30T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 83 FR 54513 document record, 83 FR 54513',
             'https://www.federalregister.gov/documents/2018/10/30/2018-23839/developing-a-sustainable-spectrum-strategy-for-americas-future',
             'Signed October 25, 2018 and published October 30, 2018 at 83 FR 54513. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-10-30T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2023-11-13T00:00:00Z',
             'President of the United States, by later presidential memorandum',
             'Federal Register — Presidential Memorandum of November 13, 2023, Modernizing United States Spectrum Policy and Establishing a National Spectrum Strategy, 88 FR 80079',
             'https://www.federalregister.gov/documents/2023/11/17/2023-25627/modernizing-united-states-spectrum-policy-and-establishing-a-national-spectrum-strategy',
             'The Presidential Memorandum of November 13, 2023 states: "The Presidential Memorandum of October 25, 2018 (Developing a Sustainable Spectrum Strategy for America''s Future), is hereby revoked." Read from Presidential Memorandum of November 13, 2023 itself, signed November 13, 2023 and published November 17, 2023 at 88 FR 80079. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2023-11-13T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 126. Presidential Memorandum, 83 FR 65483 - Establishment of United States Space Command as a Unified Combatant Command
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2018/12/21/2018-27953/establishment-of-united-states-space-command-as-a-unified-combatant-command';
  us := 'https://www.federalregister.gov/documents/2018/12/21/2018-27953/establishment-of-united-states-space-command-as-a-unified-combatant-command';

  SELECT id INTO m_presidential_memorandum_83_fr_65483
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 83 FR 65483'
   LIMIT 1;

  IF m_presidential_memorandum_83_fr_65483 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 83 FR 65483',
       'Establishment of United States Space Command as a Unified Combatant Command',
       'Establishment of United States Space Command as a Unified Combatant Command',
       'Signed 2018-12-18 and published at 83 FR 65483 on 2018-12-21. Created U.S. Space Command as a unified combatant command for military space operations.',
       NULL, TIMESTAMPTZ '2018-12-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"83 FR 65483","frDocumentNumber":"2018-27953"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_83_fr_65483;
  END IF;

  IF m_presidential_memorandum_83_fr_65483 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_83_fr_65483 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_83_fr_65483, 'strong_defense', true, 'yea_supports',
         'The memorandum directs the establishment of United States Space Command as a functional Unified Combatant Command and assigns it the space-related responsibilities previously assigned to Strategic Command.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_83_fr_65483, 'trump', 'issued', true, TIMESTAMPTZ '2018-12-18T00:00:00Z', u,
       'Signed Presidential Memorandum, 83 FR 65483 on 2018-12-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_83_fr_65483 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2018-12-21T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 83 FR 65483 document record, 83 FR 65483',
             'https://www.federalregister.gov/documents/2018/12/21/2018-27953/establishment-of-united-states-space-command-as-a-unified-combatant-command',
             'Signed December 18, 2018 and published December 21, 2018 at 83 FR 65483. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2018-12-21T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 127. Presidential Memorandum, 84 FR 3961 - Decision on the United States Consulate General in Jerusalem
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/02/13/2019-02461/decision-on-the-united-states-consulate-general-in-jerusalem';
  us := 'https://www.federalregister.gov/documents/2019/02/13/2019-02461/decision-on-the-united-states-consulate-general-in-jerusalem';

  SELECT id INTO m_presidential_memorandum_84_fr_3961
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 84 FR 3961'
   LIMIT 1;

  IF m_presidential_memorandum_84_fr_3961 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 84 FR 3961',
       'Decision on the United States Consulate General in Jerusalem',
       'Decision on the United States Consulate General in Jerusalem',
       'Signed 2019-01-08 and published at 84 FR 3961 on 2019-02-13. Closed the United States Consulate General in Jerusalem and merged its work into the United States Embassy to Israel.',
       NULL, TIMESTAMPTZ '2019-01-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"84 FR 3961","frDocumentNumber":"2019-02461"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_84_fr_3961;
  END IF;

  IF m_presidential_memorandum_84_fr_3961 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_84_fr_3961 AND issue_key = 'israel_support') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_84_fr_3961, 'israel_support', true, 'yea_supports',
         'The memorandum authorizes the Secretary of State to take the steps necessary to close the United States Consulate General in Jerusalem and to merge its functions into the United States Embassy to Israel.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_84_fr_3961, 'trump', 'issued', true, TIMESTAMPTZ '2019-01-08T00:00:00Z', u,
       'Signed Presidential Memorandum, 84 FR 3961 on 2019-01-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_84_fr_3961 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-02-13T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 84 FR 3961 document record, 84 FR 3961',
             'https://www.federalregister.gov/documents/2019/02/13/2019-02461/decision-on-the-united-states-consulate-general-in-jerusalem',
             'Signed January 8, 2019 and published February 13, 2019 at 84 FR 3961. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-02-13T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 128. Presidential Memorandum, 84 FR 12479 - Federal Housing Finance Reform
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/04/01/2019-06441/federal-housing-finance-reform';
  us := 'https://www.federalregister.gov/documents/2019/04/01/2019-06441/federal-housing-finance-reform';

  SELECT id INTO m_presidential_memorandum_84_fr_12479
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 84 FR 12479'
   LIMIT 1;

  IF m_presidential_memorandum_84_fr_12479 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 84 FR 12479',
       'Federal Housing Finance Reform',
       'Federal Housing Finance Reform',
       'Signed 2019-03-27 and published at 84 FR 12479 on 2019-04-01. Ordered a Treasury plan to end the government conservatorships of Fannie Mae and Freddie Mac and reform housing finance.',
       NULL, TIMESTAMPTZ '2019-03-27T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"84 FR 12479","frDocumentNumber":"2019-06441"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_84_fr_12479;
  END IF;

  IF m_presidential_memorandum_84_fr_12479 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_84_fr_12479 AND issue_key = 'housing') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_84_fr_12479, 'housing', true, 'yea_supports',
         'Section 1 directs the Secretary of the Treasury to develop a plan for administrative and legislative reforms to end the conservatorships of the GSEs upon completion of specified reforms, facilitate competition, and safeguard safety and soundness.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_84_fr_12479 AND issue_key = 'financial_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_84_fr_12479, 'financial_regulation', false, 'yea_supports',
         'The plan goals include establishing regulation of the GSEs that safeguards their safety and soundness.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_84_fr_12479, 'trump', 'issued', true, TIMESTAMPTZ '2019-03-27T00:00:00Z', u,
       'Signed Presidential Memorandum, 84 FR 12479 on 2019-03-27. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_84_fr_12479 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-04-01T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 84 FR 12479 document record, 84 FR 12479',
             'https://www.federalregister.gov/documents/2019/04/01/2019-06441/federal-housing-finance-reform',
             'Signed March 27, 2019 and published April 1, 2019 at 84 FR 12479. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-04-01T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 129. Presidential Memorandum, 84 FR 12867 - Extension of Deferred Enforced Departure for Liberians
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/04/02/2019-06556/extension-of-deferred-enforced-departure-for-liberians';
  us := 'https://www.federalregister.gov/documents/2019/04/02/2019-06556/extension-of-deferred-enforced-departure-for-liberians';

  SELECT id INTO m_presidential_memorandum_84_fr_12867
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 84 FR 12867'
   LIMIT 1;

  IF m_presidential_memorandum_84_fr_12867 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 84 FR 12867',
       'Extension of Deferred Enforced Departure for Liberians',
       'Extension of Deferred Enforced Departure for Liberians',
       'Signed 2019-03-28 and published at 84 FR 12867 on 2019-04-02. Let Liberians covered by Deferred Enforced Departure stay and work in the U.S. for another year, through March 30, 2020, while that protection wound down.',
       NULL, TIMESTAMPTZ '2019-03-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"84 FR 12867","frDocumentNumber":"2019-06556"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_84_fr_12867;
  END IF;

  IF m_presidential_memorandum_84_fr_12867 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_84_fr_12867 AND issue_key = 'immig_legal') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_84_fr_12867, 'immig_legal', true, 'yea_supports',
         'The memorandum extends the wind-down period for Liberian DED beneficiaries for an additional 12 months, through March 30, 2020.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_84_fr_12867, 'trump', 'issued', true, TIMESTAMPTZ '2019-03-28T00:00:00Z', u,
       'Signed Presidential Memorandum, 84 FR 12867 on 2019-03-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_84_fr_12867 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-04-02T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 84 FR 12867 document record, 84 FR 12867',
             'https://www.federalregister.gov/documents/2019/04/02/2019-06556/extension-of-deferred-enforced-departure-for-liberians',
             'Signed March 28, 2019 and published April 2, 2019 at 84 FR 12867. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-04-02T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'expired', TIMESTAMPTZ '2020-03-30T00:00:00Z',
             'By the terms of the memorandum itself',
             'Federal Register — Presidential Memorandum, 84 FR 12867 document record, 84 FR 12867',
             'https://www.federalregister.gov/documents/2019/04/02/2019-06556/extension-of-deferred-enforced-departure-for-liberians',
             'The memorandum extends the wind-down period for Liberian Deferred Enforced Departure beneficiaries "for an additional 12 months, through March 30, 2020." The March 30, 2020 memorandum then continued the wind-down. This row reads the document''s own timetable; it says nothing about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'expired'
                            AND effective_at = TIMESTAMPTZ '2020-03-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 130. Presidential Memorandum, 84 FR 19853 - Combating High Nonimmigrant Overstay Rates
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/05/07/2019-09470/combating-high-nonimmigrant-overstay-rates';
  us := 'https://www.federalregister.gov/documents/2019/05/07/2019-09470/combating-high-nonimmigrant-overstay-rates';

  SELECT id INTO m_presidential_memorandum_84_fr_19853
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 84 FR 19853'
   LIMIT 1;

  IF m_presidential_memorandum_84_fr_19853 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 84 FR 19853',
       'Combating High Nonimmigrant Overstay Rates',
       'Combating High Nonimmigrant Overstay Rates',
       'Signed 2019-04-22 and published at 84 FR 19853 on 2019-05-07. Ordered action against countries whose visitors overstay U.S. visas at high rates, including possible limits on their tourist and business visas.',
       NULL, TIMESTAMPTZ '2019-04-22T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"84 FR 19853","frDocumentNumber":"2019-09470"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_84_fr_19853;
  END IF;

  IF m_presidential_memorandum_84_fr_19853 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_84_fr_19853 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_84_fr_19853, 'border_security', true, 'yea_supports',
         'Section 2 directs the Secretary of State to engage governments of countries with a B-1/B-2 overstay rate greater than 10 percent, and lists possible measures such as suspending or limiting entry of B-1 or B-2 visa holders and targeted suspension of visa issuance.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_84_fr_19853, 'trump', 'issued', true, TIMESTAMPTZ '2019-04-22T00:00:00Z', u,
       'Signed Presidential Memorandum, 84 FR 19853 on 2019-04-22. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_84_fr_19853 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-05-07T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 84 FR 19853 document record, 84 FR 19853',
             'https://www.federalregister.gov/documents/2019/05/07/2019-09470/combating-high-nonimmigrant-overstay-rates',
             'Signed April 22, 2019 and published May 7, 2019 at 84 FR 19853. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-05-07T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 131. Presidential Memorandum, 84 FR 37555 - Reforming Developing-Country Status in the World Trade Organization
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/07/31/2019-16497/reforming-developing-country-status-in-the-world-trade-organization';
  us := 'https://www.federalregister.gov/documents/2019/07/31/2019-16497/reforming-developing-country-status-in-the-world-trade-organization';

  SELECT id INTO m_presidential_memorandum_84_fr_37555
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 84 FR 37555'
   LIMIT 1;

  IF m_presidential_memorandum_84_fr_37555 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 84 FR 37555',
       'Reforming Developing-Country Status in the World Trade Organization',
       'Reforming Developing-Country Status in the World Trade Organization',
       'Signed 2019-07-26 and published at 84 FR 37555 on 2019-07-31. Directed the trade representative to stop wealthy countries from claiming developing-country status at the World Trade Organization to get special treatment.',
       NULL, TIMESTAMPTZ '2019-07-26T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"84 FR 37555","frDocumentNumber":"2019-16497"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_84_fr_37555;
  END IF;

  IF m_presidential_memorandum_84_fr_37555 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_84_fr_37555 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_84_fr_37555, 'econ_trade', true, 'yea_supports',
         'Section 2 directs the USTR to use all available means to secure changes at the WTO that would prevent self-declared developing countries from availing themselves of flexibilities not justified by economic indicators, and to publish a list of such countries.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_84_fr_37555, 'trump', 'issued', true, TIMESTAMPTZ '2019-07-26T00:00:00Z', u,
       'Signed Presidential Memorandum, 84 FR 37555 on 2019-07-26. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_84_fr_37555 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-07-31T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 84 FR 37555 document record, 84 FR 37555',
             'https://www.federalregister.gov/documents/2019/07/31/2019-16497/reforming-developing-country-status-in-the-world-trade-organization',
             'Signed July 26, 2019 and published July 31, 2019 at 84 FR 37555. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-07-31T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 132. Presidential Memorandum, 84 FR 44677 - Discharging the Federal Student Loan Debt of Totally and Permanently Disabled Veterans
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2019/08/26/2019-18520/discharging-the-federal-student-loan-debt-of-totally-and-permanently-disabled-veterans';
  us := 'https://www.federalregister.gov/documents/2019/08/26/2019-18520/discharging-the-federal-student-loan-debt-of-totally-and-permanently-disabled-veterans';

  SELECT id INTO m_presidential_memorandum_84_fr_44677
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 84 FR 44677'
   LIMIT 1;

  IF m_presidential_memorandum_84_fr_44677 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 84 FR 44677',
       'Discharging the Federal Student Loan Debt of Totally and Permanently Disabled Veterans',
       'Discharging the Federal Student Loan Debt of Totally and Permanently Disabled Veterans',
       'Signed 2019-08-21 and published at 84 FR 44677 on 2019-08-26. Ordered a faster, simpler process to wipe out federal student loan debt for totally and permanently disabled veterans.',
       NULL, TIMESTAMPTZ '2019-08-21T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"84 FR 44677","frDocumentNumber":"2019-18520"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_84_fr_44677;
  END IF;

  IF m_presidential_memorandum_84_fr_44677 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_84_fr_44677 AND issue_key = 'veterans') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_84_fr_44677, 'veterans', true, 'yea_supports',
         'Section 2 directs the Secretary of Education to develop a process to facilitate the swift and effective discharge of the Federal student loan debt of totally and permanently disabled veterans.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_84_fr_44677 AND issue_key = 'student_debt_college_access') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_84_fr_44677, 'student_debt_college_access', false, 'yea_supports',
         'Section 1 makes it policy to facilitate discharge of this debt in a quick, efficient and minimally burdensome manner.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_84_fr_44677, 'trump', 'issued', true, TIMESTAMPTZ '2019-08-21T00:00:00Z', u,
       'Signed Presidential Memorandum, 84 FR 44677 on 2019-08-21. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_84_fr_44677 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2019-08-26T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 84 FR 44677 document record, 84 FR 44677',
             'https://www.federalregister.gov/documents/2019/08/26/2019-18520/discharging-the-federal-student-loan-debt-of-totally-and-permanently-disabled-veterans',
             'Signed August 21, 2019 and published August 26, 2019 at 84 FR 44677. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2019-08-26T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 133. Presidential Memorandum, 85 FR 11273 - Developing and Delivering More Water Supplies to California
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/02/26/2020-04089/developing-and-delivering-more-water-supplies-to-california';
  us := 'https://www.federalregister.gov/documents/2020/02/26/2020-04089/developing-and-delivering-more-water-supplies-to-california';

  SELECT id INTO m_presidential_memorandum_85_fr_11273
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 85 FR 11273'
   LIMIT 1;

  IF m_presidential_memorandum_85_fr_11273 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 11273',
       'Developing and Delivering More Water Supplies to California',
       'Developing and Delivering More Water Supplies to California',
       'Signed 2020-02-19 and published at 85 FR 11273 on 2020-02-26. Backed a new operations plan for California''s Central Valley water projects meant to deliver more water to communities.',
       NULL, TIMESTAMPTZ '2020-02-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"85 FR 11273","frDocumentNumber":"2020-04089"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_85_fr_11273;
  END IF;

  IF m_presidential_memorandum_85_fr_11273 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_85_fr_11273 AND issue_key = 'water') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_85_fr_11273, 'water', true, 'yea_supports',
         'Section 2 notes the new Plan and Record of Decision are expected to deliver more water to communities while protecting affected species and habitats. Executive Order 13990 revoked this memorandum on January 20, 2021.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_85_fr_11273 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_85_fr_11273, 'rural_ag', false, 'yea_supports',
         'The memorandum is titled to develop and deliver more water supplies to California.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_85_fr_11273, 'trump', 'issued', true, TIMESTAMPTZ '2020-02-19T00:00:00Z', u,
       'Signed Presidential Memorandum, 85 FR 11273 on 2020-02-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_85_fr_11273 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-02-26T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 85 FR 11273 document record, 85 FR 11273',
             'https://www.federalregister.gov/documents/2020/02/26/2020-04089/developing-and-delivering-more-water-supplies-to-california',
             'Signed February 19, 2020 and published February 26, 2020 at 85 FR 11273. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-02-26T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-01-20T00:00:00Z',
             'President of the United States, by later executive order',
             'Federal Register — Executive Order 13990, Protecting Public Health and the Environment and Restoring Science To Tackle the Climate Crisis, 86 FR 7037',
             'https://www.federalregister.gov/documents/2021/01/25/2021-01765/protecting-public-health-and-the-environment-and-restoring-science-to-tackle-the-climate-crisis',
             'Executive Order 13990 states that "the Presidential Memorandum of February 19, 2020 (Developing and Delivering More Water Supplies in California)" is among those that "are hereby revoked." Read from Executive Order 13990 itself, signed January 20, 2021 and published January 25, 2021 at 86 FR 7037. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 134. Presidential Memorandum, 85 FR 15049 - Making General Use Respirators Available
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/03/16/2020-05580/making-general-use-respirators-available';
  us := 'https://www.federalregister.gov/documents/2020/03/16/2020-05580/making-general-use-respirators-available';

  SELECT id INTO m_presidential_memorandum_85_fr_15049
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 85 FR 15049'
   LIMIT 1;

  IF m_presidential_memorandum_85_fr_15049 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 15049',
       'Making General Use Respirators Available',
       'Making General Use Respirators Available',
       'Signed 2020-03-11 and published at 85 FR 15049 on 2020-03-16. Directed steps to make general use respirators available for emergency use by health care workers during COVID-19.',
       NULL, TIMESTAMPTZ '2020-03-11T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"85 FR 15049","frDocumentNumber":"2020-05580"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_85_fr_15049;
  END IF;

  IF m_presidential_memorandum_85_fr_15049 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_85_fr_15049 AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_85_fr_15049, 'pandemic_preparedness', true, 'yea_supports',
         'The memorandum directs the Secretary of Health and Human Services to take all appropriate steps with respect to general use respirators to facilitate their emergency use by healthcare personnel.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_85_fr_15049, 'trump', 'issued', true, TIMESTAMPTZ '2020-03-11T00:00:00Z', u,
       'Signed Presidential Memorandum, 85 FR 15049 on 2020-03-11. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_85_fr_15049 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-03-16T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 85 FR 15049 document record, 85 FR 15049',
             'https://www.federalregister.gov/documents/2020/03/16/2020-05580/making-general-use-respirators-available',
             'Signed March 11, 2020 and published March 16, 2020 at 85 FR 15049. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-03-16T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 135. Presidential Memorandum, 85 FR 15335 - Expanding State-Approved Diagnostic Tests
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/03/18/2020-05793/expanding-state-approved-diagnostic-tests';
  us := 'https://www.federalregister.gov/documents/2020/03/18/2020-05793/expanding-state-approved-diagnostic-tests';

  SELECT id INTO m_presidential_memorandum_85_fr_15335
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 85 FR 15335'
   LIMIT 1;

  IF m_presidential_memorandum_85_fr_15335 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 15335',
       'Expanding State-Approved Diagnostic Tests',
       'Expanding State-Approved Diagnostic Tests',
       'Signed 2020-03-13 and published at 85 FR 15335 on 2020-03-18. Let states approve their own COVID-19 diagnostic tests, following New York''s example, to expand testing.',
       NULL, TIMESTAMPTZ '2020-03-13T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"85 FR 15335","frDocumentNumber":"2020-05793"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_85_fr_15335;
  END IF;

  IF m_presidential_memorandum_85_fr_15335 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_85_fr_15335 AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_85_fr_15335, 'pandemic_preparedness', true, 'yea_supports',
         'The memorandum directs the Secretary of Health and Human Services to facilitate state requests to approve diagnostic tests, noting FDA allowed New York flexibility.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_85_fr_15335, 'trump', 'issued', true, TIMESTAMPTZ '2020-03-13T00:00:00Z', u,
       'Signed Presidential Memorandum, 85 FR 15335 on 2020-03-13. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_85_fr_15335 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-03-18T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 85 FR 15335 document record, 85 FR 15335',
             'https://www.federalregister.gov/documents/2020/03/18/2020-05793/expanding-state-approved-diagnostic-tests',
             'Signed March 13, 2020 and published March 18, 2020 at 85 FR 15335. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-03-18T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 136. Presidential Memorandum, 85 FR 18849 - Extending the Wind-Down Period for Deferred Enforced Departure for Liberians
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/04/02/2020-07092/extending-the-wind-down-period-for-deferred-enforced-departure-for-liberians';
  us := 'https://www.federalregister.gov/documents/2020/04/02/2020-07092/extending-the-wind-down-period-for-deferred-enforced-departure-for-liberians';

  SELECT id INTO m_presidential_memorandum_85_fr_18849
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 85 FR 18849'
   LIMIT 1;

  IF m_presidential_memorandum_85_fr_18849 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 18849',
       'Extending the Wind-Down Period for Deferred Enforced Departure for Liberians',
       'Extending the Wind-Down Period for Deferred Enforced Departure for Liberians',
       'Signed 2020-03-30 and published at 85 FR 18849 on 2020-04-02. Extended the wind-down of Deferred Enforced Departure for Liberians through January 10, 2021, letting them stay and work.',
       NULL, TIMESTAMPTZ '2020-03-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"85 FR 18849","frDocumentNumber":"2020-07092"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_85_fr_18849;
  END IF;

  IF m_presidential_memorandum_85_fr_18849 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_85_fr_18849 AND issue_key = 'immig_legal') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_85_fr_18849, 'immig_legal', true, 'yea_supports',
         'The memorandum directs continuation of the DED wind-down period through January 10, 2021, with continued employment authorization.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_85_fr_18849, 'trump', 'issued', true, TIMESTAMPTZ '2020-03-30T00:00:00Z', u,
       'Signed Presidential Memorandum, 85 FR 18849 on 2020-03-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_85_fr_18849 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-04-02T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 85 FR 18849 document record, 85 FR 18849',
             'https://www.federalregister.gov/documents/2020/04/02/2020-07092/extending-the-wind-down-period-for-deferred-enforced-departure-for-liberians',
             'Signed March 30, 2020 and published April 2, 2020 at 85 FR 18849. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-04-02T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'expired', TIMESTAMPTZ '2021-01-10T00:00:00Z',
             'By the terms of the memorandum itself',
             'Federal Register — Presidential Memorandum, 85 FR 18849 document record, 85 FR 18849',
             'https://www.federalregister.gov/documents/2020/04/02/2020-07092/extending-the-wind-down-period-for-deferred-enforced-departure-for-liberians',
             'The memorandum directs "a continuation of the DED wind-down period through January 10, 2021" for Liberian beneficiaries, an end date the document sets for itself. This row reads the document''s own timetable; it says nothing about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'expired'
                            AND effective_at = TIMESTAMPTZ '2021-01-10T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 137. Presidential Memorandum, 85 FR 35171 - Protecting United States Investors From Significant Risks From Chinese Companies
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/06/09/2020-12585/protecting-united-states-investors-from-significant-risks-from-chinese-companies';
  us := 'https://www.federalregister.gov/documents/2020/06/09/2020-12585/protecting-united-states-investors-from-significant-risks-from-chinese-companies';

  SELECT id INTO m_presidential_memorandum_85_fr_35171
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 85 FR 35171'
   LIMIT 1;

  IF m_presidential_memorandum_85_fr_35171 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 35171',
       'Protecting United States Investors From Significant Risks From Chinese Companies',
       'Protecting United States Investors From Significant Risks From Chinese Companies',
       'Signed 2020-06-04 and published at 85 FR 35171 on 2020-06-09. Ordered recommendations to protect U.S. investors from Chinese companies whose audits U.S. regulators could not inspect.',
       NULL, TIMESTAMPTZ '2020-06-04T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"85 FR 35171","frDocumentNumber":"2020-12585"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_85_fr_35171;
  END IF;

  IF m_presidential_memorandum_85_fr_35171 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_85_fr_35171 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_85_fr_35171, 'china_policy', true, 'yea_supports',
         'Section 3 directs the President''s Working Group on Financial Markets to recommend actions to protect investors from the failure of the Chinese government to allow PCAOB-registered audit firms to comply with U.S. securities laws.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_85_fr_35171 AND issue_key = 'financial_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_85_fr_35171, 'financial_regulation', false, 'yea_supports',
         'The report is to recommend inspection or enforcement actions for audit firms that fail to provide requested working papers.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_85_fr_35171, 'trump', 'issued', true, TIMESTAMPTZ '2020-06-04T00:00:00Z', u,
       'Signed Presidential Memorandum, 85 FR 35171 on 2020-06-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_85_fr_35171 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-06-09T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 85 FR 35171 document record, 85 FR 35171',
             'https://www.federalregister.gov/documents/2020/06/09/2020-12585/protecting-united-states-investors-from-significant-risks-from-chinese-companies',
             'Signed June 4, 2020 and published June 9, 2020 at 85 FR 35171. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-06-09T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 138. Presidential Memorandum, 85 FR 44679 - Excluding Illegal Aliens From the Apportionment Base Following the 2020 Census
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/07/23/2020-16216/excluding-illegal-aliens-from-the-apportionment-base-following-the-2020-census';
  us := 'https://www.federalregister.gov/documents/2020/07/23/2020-16216/excluding-illegal-aliens-from-the-apportionment-base-following-the-2020-census';

  SELECT id INTO m_presidential_memorandum_85_fr_44679
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 85 FR 44679'
   LIMIT 1;

  IF m_presidential_memorandum_85_fr_44679 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 44679',
       'Excluding Illegal Aliens From the Apportionment Base Following the 2020 Census',
       'Excluding Illegal Aliens From the Apportionment Base Following the 2020 Census',
       'Signed 2020-07-21 and published at 85 FR 44679 on 2020-07-23. Set a policy of leaving out immigrants without legal status when dividing House seats among states after the 2020 census.',
       NULL, TIMESTAMPTZ '2020-07-21T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"85 FR 44679","frDocumentNumber":"2020-16216"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_85_fr_44679;
  END IF;

  IF m_presidential_memorandum_85_fr_44679 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_85_fr_44679 AND issue_key = 'immig_legal') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_85_fr_44679, 'immig_legal', true, 'yea_supports',
         'Section 2 states that for reapportionment following the 2020 census, it is the policy of the United States to exclude from the apportionment base aliens who are not in a lawful immigration status, to the maximum extent feasible. Executive Order 13986 revoked this memorandum on January 20, 2021.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_85_fr_44679, 'trump', 'issued', true, TIMESTAMPTZ '2020-07-21T00:00:00Z', u,
       'Signed Presidential Memorandum, 85 FR 44679 on 2020-07-21. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_85_fr_44679 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-07-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 85 FR 44679 document record, 85 FR 44679',
             'https://www.federalregister.gov/documents/2020/07/23/2020-16216/excluding-illegal-aliens-from-the-apportionment-base-following-the-2020-census',
             'Signed July 21, 2020 and published July 23, 2020 at 85 FR 44679. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-07-23T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-01-20T00:00:00Z',
             'President of the United States, by later executive order',
             'Federal Register — Executive Order 13986, Ensuring a Lawful and Accurate Enumeration and Apportionment Pursuant to the Decennial Census, 86 FR 7015',
             'https://www.federalregister.gov/documents/2021/01/25/2021-01755/ensuring-a-lawful-and-accurate-enumeration-and-apportionment-pursuant-to-the-decennial-census',
             'Executive Order 13986 states that "the Presidential Memorandum of July 21, 2020 (Excluding Illegal Aliens From the Apportionment Base Following the 2020 Census)" is among those that "are hereby revoked." Read from Executive Order 13986 itself, signed January 20, 2021 and published January 25, 2021 at 86 FR 7015. The register leaves disposition notes empty for proclamations and memoranda, so the later document is cited directly. This is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 139. Presidential Memorandum, 85 FR 49585 - Continued Student Loan Payment Relief During the COVID-19 Pandemic
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/08/13/2020-17897/continued-student-loan-payment-relief-during-the-covid-19-pandemic';
  us := 'https://www.federalregister.gov/documents/2020/08/13/2020-17897/continued-student-loan-payment-relief-during-the-covid-19-pandemic';

  SELECT id INTO m_presidential_memorandum_85_fr_49585
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 85 FR 49585'
   LIMIT 1;

  IF m_presidential_memorandum_85_fr_49585 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 49585',
       'Continued Student Loan Payment Relief During the COVID-19 Pandemic',
       'Continued Student Loan Payment Relief During the COVID-19 Pandemic',
       'Signed 2020-08-08 and published at 85 FR 49585 on 2020-08-13. Extended the COVID pause on federal student loan payments and interest waiver through December 31, 2020.',
       NULL, TIMESTAMPTZ '2020-08-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"85 FR 49585","frDocumentNumber":"2020-17897"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_85_fr_49585;
  END IF;

  IF m_presidential_memorandum_85_fr_49585 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_85_fr_49585 AND issue_key = 'student_debt_college_access') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_85_fr_49585, 'student_debt_college_access', true, 'yea_supports',
         'The memorandum directs the Secretary of Education to continue the temporary cessation of payments and the waiver of all interest on student loans held by the Department of Education until December 31, 2020.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_85_fr_49585, 'trump', 'issued', true, TIMESTAMPTZ '2020-08-08T00:00:00Z', u,
       'Signed Presidential Memorandum, 85 FR 49585 on 2020-08-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_85_fr_49585 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-08-13T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 85 FR 49585 document record, 85 FR 49585',
             'https://www.federalregister.gov/documents/2020/08/13/2020-17897/continued-student-loan-payment-relief-during-the-covid-19-pandemic',
             'Signed August 8, 2020 and published August 13, 2020 at 85 FR 49585. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-08-13T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'expired', TIMESTAMPTZ '2020-12-31T00:00:00Z',
             'By the terms of the memorandum itself',
             'Federal Register — Presidential Memorandum, 85 FR 49585 document record, 85 FR 49585',
             'https://www.federalregister.gov/documents/2020/08/13/2020-17897/continued-student-loan-payment-relief-during-the-covid-19-pandemic',
             'The memorandum directs continued cessation of payments and waiver of interest on student loans held by the Department of Education "until December 31, 2020," an end date the document sets for itself. This row reads the document''s own timetable; it says nothing about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'expired'
                            AND effective_at = TIMESTAMPTZ '2020-12-31T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 140. Presidential Memorandum, 85 FR 70039 - Protecting Jobs, Economic Opportunities, and National Security for All Americans by Ensuring Appropriate Support of Innovative Technologies for Using Our Domestic Natural Resources
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/11/04/2020-24601/protecting-jobs-economic-opportunities-and-national-security-for-all-americans-by-ensuring';
  us := 'https://www.federalregister.gov/documents/2020/11/04/2020-24601/protecting-jobs-economic-opportunities-and-national-security-for-all-americans-by-ensuring';

  SELECT id INTO m_presidential_memorandum_85_fr_70039
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 85 FR 70039'
   LIMIT 1;

  IF m_presidential_memorandum_85_fr_70039 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 70039',
       'Protecting Jobs, Economic Opportunities, and National Security for All Americans by Ensuring Appropriate Support of Innovative Technologies for Using Our Domestic Natural Resources',
       'Protecting Jobs, Economic Opportunities, and National Security for All Americans by Ensuring Appropriate Support of Innovative Technologies for Using Our Domestic Natural Resources',
       'Signed 2020-10-31 and published at 85 FR 70039 on 2020-11-04. Directed officials to weigh the job and energy impacts before restricting fracking and other technologies for using domestic resources.',
       NULL, TIMESTAMPTZ '2020-10-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"85 FR 70039","frDocumentNumber":"2020-24601"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_85_fr_70039;
  END IF;

  IF m_presidential_memorandum_85_fr_70039 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_85_fr_70039 AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_85_fr_70039, 'energy_production', true, 'yea_supports',
         'Section 4 directs assessment of the domestic and economic impacts of undermining hydraulic fracturing and other technologies.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_85_fr_70039, 'trump', 'issued', true, TIMESTAMPTZ '2020-10-31T00:00:00Z', u,
       'Signed Presidential Memorandum, 85 FR 70039 on 2020-10-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_85_fr_70039 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-11-04T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 85 FR 70039 document record, 85 FR 70039',
             'https://www.federalregister.gov/documents/2020/11/04/2020-24601/protecting-jobs-economic-opportunities-and-national-security-for-all-americans-by-ensuring',
             'Signed October 31, 2020 and published November 4, 2020 at 85 FR 70039. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-11-04T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 141. Presidential Memorandum, 85 FR 71219 - Presidential Determination on Refugee Admissions for Fiscal Year 2021
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/11/06/2020-24912/presidential-determination-on-refugee-admissions-for-fiscal-year-2021';
  us := 'https://www.federalregister.gov/documents/2020/11/06/2020-24912/presidential-determination-on-refugee-admissions-for-fiscal-year-2021';

  SELECT id INTO m_presidential_memorandum_85_fr_71219
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 85 FR 71219'
   LIMIT 1;

  IF m_presidential_memorandum_85_fr_71219 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 71219',
       'Presidential Determination on Refugee Admissions for Fiscal Year 2021',
       'Presidential Determination on Refugee Admissions for Fiscal Year 2021',
       'Signed 2020-10-27 and published at 85 FR 71219 on 2020-11-06. Set the fiscal year 2021 refugee admissions ceiling at up to 15,000.',
       NULL, TIMESTAMPTZ '2020-10-27T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"85 FR 71219","frDocumentNumber":"2020-24912"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_85_fr_71219;
  END IF;

  IF m_presidential_memorandum_85_fr_71219 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_85_fr_71219 AND issue_key = 'immig_legal') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_85_fr_71219, 'immig_legal', true, 'yea_opposes',
         'The determination authorizes the admission of up to 15,000 refugees to the United States in fiscal year 2021.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_85_fr_71219, 'trump', 'issued', true, TIMESTAMPTZ '2020-10-27T00:00:00Z', u,
       'Signed Presidential Memorandum, 85 FR 71219 on 2020-10-27. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_85_fr_71219 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-11-06T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 85 FR 71219 document record, 85 FR 71219',
             'https://www.federalregister.gov/documents/2020/11/06/2020-24912/presidential-determination-on-refugee-admissions-for-fiscal-year-2021',
             'Signed October 27, 2020 and published November 6, 2020 at 85 FR 71219. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-11-06T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 142. Presidential Memorandum, 85 FR 81755 - The National Space Policy
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/12/16/2020-27892/the-national-space-policy';
  us := 'https://www.federalregister.gov/documents/2020/12/16/2020-27892/the-national-space-policy';

  SELECT id INTO m_presidential_memorandum_85_fr_81755
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 85 FR 81755'
   LIMIT 1;

  IF m_presidential_memorandum_85_fr_81755 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 81755',
       'The National Space Policy',
       'The National Space Policy',
       'Signed 2020-12-09 and published at 85 FR 81755 on 2020-12-16. Issued a new National Space Policy replacing the 2010 policy, backing U.S. leadership and commercial space growth.',
       NULL, TIMESTAMPTZ '2020-12-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"85 FR 81755","frDocumentNumber":"2020-27892"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_85_fr_81755;
  END IF;

  IF m_presidential_memorandum_85_fr_81755 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_85_fr_81755 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_85_fr_81755, 'strong_defense', true, 'yea_supports',
         'Section 1 states this directive supersedes Presidential Policy Directive-4 of June 29, 2010, and section 2 commits to a robust, innovative and competitive commercial space sector.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_85_fr_81755 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_85_fr_81755, 'tech_innovation', false, 'yea_supports',
         'The principles emphasize growth of a domestic commercial space sector.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_85_fr_81755, 'trump', 'issued', true, TIMESTAMPTZ '2020-12-09T00:00:00Z', u,
       'Signed Presidential Memorandum, 85 FR 81755 on 2020-12-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_85_fr_81755 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-12-16T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 85 FR 81755 document record, 85 FR 81755',
             'https://www.federalregister.gov/documents/2020/12/16/2020-27892/the-national-space-policy',
             'Signed December 9, 2020 and published December 16, 2020 at 85 FR 81755. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-12-16T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 143. Presidential Memorandum, 86 FR 6845 - Deferred Enforced Departure for Certain Venezuelans
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2021/01/25/2021-01718/deferred-enforced-departure-for-certain-venezuelans';
  us := 'https://www.federalregister.gov/documents/2021/01/25/2021-01718/deferred-enforced-departure-for-certain-venezuelans';

  SELECT id INTO m_presidential_memorandum_86_fr_6845
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 86 FR 6845'
   LIMIT 1;

  IF m_presidential_memorandum_86_fr_6845 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 86 FR 6845',
       'Deferred Enforced Departure for Certain Venezuelans',
       'Deferred Enforced Departure for Certain Venezuelans',
       'Signed 2021-01-19 and published at 86 FR 6845 on 2021-01-25. Deferred deportation of Venezuelans in the U.S. for 18 months, citing the Maduro regime''s abuses.',
       NULL, TIMESTAMPTZ '2021-01-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"86 FR 6845","frDocumentNumber":"2021-01718"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_86_fr_6845;
  END IF;

  IF m_presidential_memorandum_86_fr_6845 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_86_fr_6845 AND issue_key = 'venezuela_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_86_fr_6845, 'venezuela_policy', true, 'yea_supports',
         'The memorandum directs the deferral for 18 months of the removal of Venezuelan nationals present in the United States as of January 20, 2021, with exceptions.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_86_fr_6845 AND issue_key = 'immig_legal') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_86_fr_6845, 'immig_legal', false, 'yea_supports',
         'Removal is deferred for 18 months for eligible Venezuelans.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_86_fr_6845, 'trump', 'issued', true, TIMESTAMPTZ '2021-01-19T00:00:00Z', u,
       'Signed Presidential Memorandum, 86 FR 6845 on 2021-01-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_86_fr_6845 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 86 FR 6845 document record, 86 FR 6845',
             'https://www.federalregister.gov/documents/2021/01/25/2021-01718/deferred-enforced-departure-for-certain-venezuelans',
             'Signed January 19, 2021 and published January 25, 2021 at 86 FR 6845. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2021-01-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 144. Presidential Memorandum, 90 FR 8249 - Regulatory Freeze Pending Review
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/28/2025-01906/regulatory-freeze-pending-review';
  us := 'https://www.federalregister.gov/documents/2025/01/28/2025-01906/regulatory-freeze-pending-review';

  SELECT id INTO m_presidential_memorandum_90_fr_8249
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 90 FR 8249'
   LIMIT 1;

  IF m_presidential_memorandum_90_fr_8249 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 8249',
       'Regulatory Freeze Pending Review',
       'Regulatory Freeze Pending Review',
       'Signed 2025-01-20 and published at 90 FR 8249 on 2025-01-28. Froze new federal rules until a Trump-appointed agency head reviewed and approved them.',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"90 FR 8249","frDocumentNumber":"2025-01906"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_90_fr_8249;
  END IF;

  IF m_presidential_memorandum_90_fr_8249 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_8249 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_8249, 'gov_regulation', true, 'yea_opposes',
         'The memorandum orders agencies not to propose or issue any rule until a department or agency head appointed or designated by the President after noon on January 20, 2025, reviews and approves it.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_90_fr_8249, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u,
       'Signed Presidential Memorandum, 90 FR 8249 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_90_fr_8249 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 90 FR 8249 document record, 90 FR 8249',
             'https://www.federalregister.gov/documents/2025/01/28/2025-01906/regulatory-freeze-pending-review',
             'Signed January 20, 2025 and published January 28, 2025 at 90 FR 8249. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 145. Presidential Memorandum, 90 FR 8251 - Return to In-Person Work
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/28/2025-01907/return-to-in-person-work';
  us := 'https://www.federalregister.gov/documents/2025/01/28/2025-01907/return-to-in-person-work';

  SELECT id INTO m_presidential_memorandum_90_fr_8251
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 90 FR 8251'
   LIMIT 1;

  IF m_presidential_memorandum_90_fr_8251 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 8251',
       'Return to In-Person Work',
       'Return to In-Person Work',
       'Signed 2025-01-20 and published at 90 FR 8251 on 2025-01-28. Ordered federal agencies to end remote work and bring employees back to the office full time, with necessary exemptions.',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"90 FR 8251","frDocumentNumber":"2025-01907"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_90_fr_8251;
  END IF;

  IF m_presidential_memorandum_90_fr_8251 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_8251 AND issue_key = 'civil_service_control') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_8251, 'civil_service_control', true, 'yea_supports',
         'Agency heads shall take all necessary steps to terminate remote work arrangements and require employees to return to work in person on a full-time basis, with exemptions they deem necessary.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_90_fr_8251, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u,
       'Signed Presidential Memorandum, 90 FR 8251 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_90_fr_8251 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 90 FR 8251 document record, 90 FR 8251',
             'https://www.federalregister.gov/documents/2025/01/28/2025-01907/return-to-in-person-work',
             'Signed January 20, 2025 and published January 28, 2025 at 90 FR 8251. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 146. Presidential Memorandum, 90 FR 8363 - Temporary Withdrawal of All Areas on the Outer Continental Shelf From Offshore Wind Leasing and Review of the Federal Government's Leasing and Permitting Practices for Wind Projects
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/29/2025-01966/temporary-withdrawal-of-all-areas-on-the-outer-continental-shelf-from-offshore-wind-leasing-and';
  us := 'https://www.federalregister.gov/documents/2025/01/29/2025-01966/temporary-withdrawal-of-all-areas-on-the-outer-continental-shelf-from-offshore-wind-leasing-and';

  SELECT id INTO m_presidential_memorandum_90_fr_8363
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 90 FR 8363'
   LIMIT 1;

  IF m_presidential_memorandum_90_fr_8363 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 8363',
       'Temporary Withdrawal of All Areas on the Outer Continental Shelf From Offshore Wind Leasing and Review of the Federal Government''s Leasing and Permitting Practices for Wind Projects',
       'Temporary Withdrawal of All Areas on the Outer Continental Shelf From Offshore Wind Leasing and Review of the Federal Government''s Leasing and Permitting Practices for Wind Projects',
       'Signed 2025-01-20 and published at 90 FR 8363 on 2025-01-29. Stopped all new offshore wind leasing in federal waters and ordered a review of wind project permitting.',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"90 FR 8363","frDocumentNumber":"2025-01966"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_90_fr_8363;
  END IF;

  IF m_presidential_memorandum_90_fr_8363 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_8363 AND issue_key = 'offshore_drilling') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_8363, 'offshore_drilling', true, 'yea_supports',
         'The memorandum withdraws from disposition for wind energy leasing all areas within the Outer Continental Shelf, effective January 21, 2025, until revoked.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_8363 AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_8363, 'energy_production', false, 'yea_opposes',
         'All OCS areas are withdrawn from wind energy leasing.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_90_fr_8363, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u,
       'Signed Presidential Memorandum, 90 FR 8363 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_90_fr_8363 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 90 FR 8363 document record, 90 FR 8363',
             'https://www.federalregister.gov/documents/2025/01/29/2025-01966/temporary-withdrawal-of-all-areas-on-the-outer-continental-shelf-from-offshore-wind-leasing-and',
             'Signed January 20, 2025 and published January 29, 2025 at 90 FR 8363. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 147. Presidential Memorandum, 90 FR 8479 - Putting People Over Fish: Stopping Radical Environ mentalism To Provide Water to Southern California
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/30/2025-02041/putting-people-over-fish-stopping-radical-environ-mentalism-to-provide-water-to-southern-california';
  us := 'https://www.federalregister.gov/documents/2025/01/30/2025-02041/putting-people-over-fish-stopping-radical-environ-mentalism-to-provide-water-to-southern-california';

  SELECT id INTO m_presidential_memorandum_90_fr_8479
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 90 FR 8479'
   LIMIT 1;

  IF m_presidential_memorandum_90_fr_8479 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 8479',
       'Putting People Over Fish: Stopping Radical Environ mentalism To Provide Water to Southern California',
       'Putting People Over Fish: Stopping Radical Environ mentalism To Provide Water to Southern California',
       'Signed 2025-01-20 and published at 90 FR 8479 on 2025-01-30. Ordered agencies to restart work on sending more water from California''s Sacramento-San Joaquin Delta to other parts of the state.',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"90 FR 8479","frDocumentNumber":"2025-02041"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_90_fr_8479;
  END IF;

  IF m_presidential_memorandum_90_fr_8479 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_8479 AND issue_key = 'water') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_8479, 'water', true, 'yea_supports',
         'The memorandum directs the Secretaries of Commerce and the Interior to restart work to route more water from the Sacramento-San Joaquin Delta to other parts of the state.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_90_fr_8479, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u,
       'Signed Presidential Memorandum, 90 FR 8479 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_90_fr_8479 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-30T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 90 FR 8479 document record, 90 FR 8479',
             'https://www.federalregister.gov/documents/2025/01/30/2025-02041/putting-people-over-fish-stopping-radical-environ-mentalism-to-provide-water-to-southern-california',
             'Signed January 20, 2025 and published January 30, 2025 at 90 FR 8479. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 148. Presidential Memorandum, 90 FR 8481 - Restoring Accountability for Career Senior Executives
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/30/2025-02042/restoring-accountability-for-career-senior-executives';
  us := 'https://www.federalregister.gov/documents/2025/01/30/2025-02042/restoring-accountability-for-career-senior-executives';

  SELECT id INTO m_presidential_memorandum_90_fr_8481
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 90 FR 8481'
   LIMIT 1;

  IF m_presidential_memorandum_90_fr_8481 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 8481',
       'Restoring Accountability for Career Senior Executives',
       'Restoring Accountability for Career Senior Executives',
       'Signed 2025-01-20 and published at 90 FR 8481 on 2025-01-30. Tightened accountability for career Senior Executive Service officials, including new performance plans and reassignments.',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"90 FR 8481","frDocumentNumber":"2025-02042"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_90_fr_8481;
  END IF;

  IF m_presidential_memorandum_90_fr_8481 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_8481 AND issue_key = 'civil_service_control') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_8481, 'civil_service_control', true, 'yea_supports',
         'The memorandum directs issuance of SES Performance Plans agencies must adopt and says agency heads shall reassign SES members as necessary and appropriate.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_90_fr_8481, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u,
       'Signed Presidential Memorandum, 90 FR 8481 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_90_fr_8481 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-30T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 90 FR 8481 document record, 90 FR 8481',
             'https://www.federalregister.gov/documents/2025/01/30/2025-02042/restoring-accountability-for-career-senior-executives',
             'Signed January 20, 2025 and published January 30, 2025 at 90 FR 8481. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 149. Presidential Memorandum, 90 FR 8483 - The Organization for Economic Co-Operation and Development (OECD) Global Tax Deal (Global Tax Deal)
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/30/2025-02043/the-organization-for-economic-co-operation-and-development-oecd-global-tax-deal-global-tax-deal';
  us := 'https://www.federalregister.gov/documents/2025/01/30/2025-02043/the-organization-for-economic-co-operation-and-development-oecd-global-tax-deal-global-tax-deal';

  SELECT id INTO m_presidential_memorandum_90_fr_8483
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 90 FR 8483'
   LIMIT 1;

  IF m_presidential_memorandum_90_fr_8483 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 8483',
       'The Organization for Economic Co-Operation and Development (OECD) Global Tax Deal (Global Tax Deal)',
       'The Organization for Economic Co-Operation and Development (OECD) Global Tax Deal (Global Tax Deal)',
       'Signed 2025-01-20 and published at 90 FR 8483 on 2025-01-30. Declared the OECD global tax deal has no force in the U.S. unless Congress adopts it, and ordered options against foreign taxes that target American companies.',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"90 FR 8483","frDocumentNumber":"2025-02043"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_90_fr_8483;
  END IF;

  IF m_presidential_memorandum_90_fr_8483 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_8483 AND issue_key = 'lower_taxes') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_8483, 'lower_taxes', true, 'yea_supports',
         'Section 1 directs notice to the OECD that commitments made by the prior administration on the Global Tax Deal have no force or effect within the United States absent an act of Congress, and section 2 directs investigation of discriminatory foreign tax measures.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_8483 AND issue_key = 'america_first_fp') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_8483, 'america_first_fp', false, 'yea_supports',
         'The memorandum says the deal limits the nation''s ability to enact tax policies serving American businesses and workers.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_90_fr_8483, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u,
       'Signed Presidential Memorandum, 90 FR 8483 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_90_fr_8483 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-30T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 90 FR 8483 document record, 90 FR 8483',
             'https://www.federalregister.gov/documents/2025/01/30/2025-02043/the-organization-for-economic-co-operation-and-development-oecd-global-tax-deal-global-tax-deal',
             'Signed January 20, 2025 and published January 30, 2025 at 90 FR 8483. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 150. Presidential Memorandum, 90 FR 8651 - Keeping Americans Safe in Aviation
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/31/2025-02099/keeping-americans-safe-in-aviation';
  us := 'https://www.federalregister.gov/documents/2025/01/31/2025-02099/keeping-americans-safe-in-aviation';

  SELECT id INTO m_presidential_memorandum_90_fr_8651
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 90 FR 8651'
   LIMIT 1;

  IF m_presidential_memorandum_90_fr_8651 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 8651',
       'Keeping Americans Safe in Aviation',
       'Keeping Americans Safe in Aviation',
       'Signed 2025-01-21 and published at 90 FR 8651 on 2025-01-31. Ordered the FAA to end DEI hiring practices and return to merit-based hiring of air traffic staff.',
       NULL, TIMESTAMPTZ '2025-01-21T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"90 FR 8651","frDocumentNumber":"2025-02099"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_90_fr_8651;
  END IF;

  IF m_presidential_memorandum_90_fr_8651 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_8651 AND issue_key = 'end_dei') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_8651, 'end_dei', true, 'yea_supports',
         'The Secretary of Transportation and FAA Administrator are ordered to return to non-discriminatory, merit-based hiring, and all DEI initiatives shall be rescinded.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_90_fr_8651, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-21T00:00:00Z', u,
       'Signed Presidential Memorandum, 90 FR 8651 on 2025-01-21. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_90_fr_8651 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-31T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 90 FR 8651 document record, 90 FR 8651',
             'https://www.federalregister.gov/documents/2025/01/31/2025-02099/keeping-americans-safe-in-aviation',
             'Signed January 21, 2025 and published January 31, 2025 at 90 FR 8651. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-31T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 151. Presidential Memorandum, 90 FR 8653 - Federal Recognition of the Lumbee Tribe of North Carolina
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/01/31/2025-02124/federal-recognition-of-the-lumbee-tribe-of-north-carolina';
  us := 'https://www.federalregister.gov/documents/2025/01/31/2025-02124/federal-recognition-of-the-lumbee-tribe-of-north-carolina';

  SELECT id INTO m_presidential_memorandum_90_fr_8653
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 90 FR 8653'
   LIMIT 1;

  IF m_presidential_memorandum_90_fr_8653 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 8653',
       'Federal Recognition of the Lumbee Tribe of North Carolina',
       'Federal Recognition of the Lumbee Tribe of North Carolina',
       'Signed 2025-01-23 and published at 90 FR 8653 on 2025-01-31. Declared support for full federal recognition of the Lumbee Tribe of North Carolina and ordered a plan to achieve it.',
       NULL, TIMESTAMPTZ '2025-01-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"90 FR 8653","frDocumentNumber":"2025-02124"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_90_fr_8653;
  END IF;

  IF m_presidential_memorandum_90_fr_8653 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_8653 AND issue_key = 'tribal_consultation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_8653, 'tribal_consultation', true, 'yea_supports',
         'Section 1 makes it U.S. policy to support full federal recognition of the Lumbee Tribe, and section 2 directs the Interior Secretary to submit a plan within 90 days.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_90_fr_8653, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-23T00:00:00Z', u,
       'Signed Presidential Memorandum, 90 FR 8653 on 2025-01-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_90_fr_8653 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-31T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 90 FR 8653 document record, 90 FR 8653',
             'https://www.federalregister.gov/documents/2025/01/31/2025-02124/federal-recognition-of-the-lumbee-tribe-of-north-carolina',
             'Signed January 23, 2025 and published January 31, 2025 at 90 FR 8653. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-31T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 152. Presidential Memorandum, 90 FR 9581 - Limiting Lame-Duck Collective Bargaining Agreements That Improperly Attempt To Constrain the New President
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/14/2025-02729/limiting-lame-duck-collective-bargaining-agreements-that-improperly-attempt-to-constrain-the-new';
  us := 'https://www.federalregister.gov/documents/2025/02/14/2025-02729/limiting-lame-duck-collective-bargaining-agreements-that-improperly-attempt-to-constrain-the-new';

  SELECT id INTO m_presidential_memorandum_90_fr_9581
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 90 FR 9581'
   LIMIT 1;

  IF m_presidential_memorandum_90_fr_9581 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 9581',
       'Limiting Lame-Duck Collective Bargaining Agreements That Improperly Attempt To Constrain the New President',
       'Limiting Lame-Duck Collective Bargaining Agreements That Improperly Attempt To Constrain the New President',
       'Signed 2025-01-31 and published at 90 FR 9581 on 2025-02-14. Barred agencies from signing or changing union contracts in the 30 days before a change of presidential administration.',
       NULL, TIMESTAMPTZ '2025-01-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"90 FR 9581","frDocumentNumber":"2025-02729"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_90_fr_9581;
  END IF;

  IF m_presidential_memorandum_90_fr_9581 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_9581 AND issue_key = 'civil_service_control') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_9581, 'civil_service_control', true, 'yea_supports',
         'Section 2 provides that no agency shall make a collective bargaining agreement in the 30 days prior to a change in administrations that creates new obligations, makes substantive changes, or extends an agreement.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_9581 AND issue_key = 'union_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_9581, 'union_rights', false, 'yea_opposes',
         'The memorandum restricts lame-duck collective bargaining agreements.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_90_fr_9581, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-31T00:00:00Z', u,
       'Signed Presidential Memorandum, 90 FR 9581 on 2025-01-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_90_fr_9581 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 90 FR 9581 document record, 90 FR 9581',
             'https://www.federalregister.gov/documents/2025/02/14/2025-02729/limiting-lame-duck-collective-bargaining-agreements-that-improperly-attempt-to-constrain-the-new',
             'Signed January 31, 2025 and published February 14, 2025 at 90 FR 9581. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 153. Presidential Memorandum, 90 FR 9837 - Reciprocal Trade and Tariffs
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/19/2025-02872/reciprocal-trade-and-tariffs';
  us := 'https://www.federalregister.gov/documents/2025/02/19/2025-02872/reciprocal-trade-and-tariffs';

  SELECT id INTO m_presidential_memorandum_90_fr_9837
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 90 FR 9837'
   LIMIT 1;

  IF m_presidential_memorandum_90_fr_9837 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 9837',
       'Reciprocal Trade and Tariffs',
       'Reciprocal Trade and Tariffs',
       'Signed 2025-02-13 and published at 90 FR 9837 on 2025-02-19. Launched a plan to set reciprocal tariffs matching the trade barriers other countries impose on U.S. goods.',
       NULL, TIMESTAMPTZ '2025-02-13T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"90 FR 9837","frDocumentNumber":"2025-02872"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_90_fr_9837;
  END IF;

  IF m_presidential_memorandum_90_fr_9837 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_9837 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_9837, 'tariffs_growth', true, 'yea_supports',
         'Section 2 announces the Fair and Reciprocal Plan, under which the Administration will determine the equivalent of a reciprocal tariff for each foreign trading partner.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_9837 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_9837, 'econ_trade', false, 'yea_supports',
         'The policy is to reduce the large and persistent annual trade deficit in goods.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_90_fr_9837, 'trump', 'issued', true, TIMESTAMPTZ '2025-02-13T00:00:00Z', u,
       'Signed Presidential Memorandum, 90 FR 9837 on 2025-02-13. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_90_fr_9837 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-19T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 90 FR 9837 document record, 90 FR 9837',
             'https://www.federalregister.gov/documents/2025/02/19/2025-02872/reciprocal-trade-and-tariffs',
             'Signed February 13, 2025 and published February 19, 2025 at 90 FR 9837. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-19T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 154. Presidential Memorandum, 90 FR 10685 - Defending American Companies and Innovators From Overseas Extortion and Unfair Fines and Penalties
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/02/26/2025-03188/defending-american-companies-and-innovators-from-overseas-extortion-and-unfair-fines-and-penalties';
  us := 'https://www.federalregister.gov/documents/2025/02/26/2025-03188/defending-american-companies-and-innovators-from-overseas-extortion-and-unfair-fines-and-penalties';

  SELECT id INTO m_presidential_memorandum_90_fr_10685
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 90 FR 10685'
   LIMIT 1;

  IF m_presidential_memorandum_90_fr_10685 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 10685',
       'Defending American Companies and Innovators From Overseas Extortion and Unfair Fines and Penalties',
       'Defending American Companies and Innovators From Overseas Extortion and Unfair Fines and Penalties',
       'Signed 2025-02-21 and published at 90 FR 10685 on 2025-02-26. Promised tariffs and other responses when foreign governments impose discriminatory fines, penalties or taxes on American companies.',
       NULL, TIMESTAMPTZ '2025-02-21T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"90 FR 10685","frDocumentNumber":"2025-03188"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_90_fr_10685;
  END IF;

  IF m_presidential_memorandum_90_fr_10685 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_10685 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_10685, 'econ_trade', true, 'yea_supports',
         'Section 2 states that where a foreign government imposes a discriminatory or disproportionate fine, penalty, tax or burden on American companies, the Administration will act, imposing tariffs and taking other responsive actions.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_10685 AND issue_key = 'america_first_fp') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_10685, 'america_first_fp', false, 'yea_supports',
         'The memorandum targets foreign measures designed to transfer funds or intellectual property from American companies.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_90_fr_10685, 'trump', 'issued', true, TIMESTAMPTZ '2025-02-21T00:00:00Z', u,
       'Signed Presidential Memorandum, 90 FR 10685 on 2025-02-21. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_90_fr_10685 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-02-26T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 90 FR 10685 document record, 90 FR 10685',
             'https://www.federalregister.gov/documents/2025/02/26/2025-03188/defending-american-companies-and-innovators-from-overseas-extortion-and-unfair-fines-and-penalties',
             'Signed February 21, 2025 and published February 26, 2025 at 90 FR 10685. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-02-26T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 155. Presidential Memorandum, 90 FR 13683 - Strengthening the Suitability and Fitness of the Federal Workforce
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/03/25/2025-05217/strengthening-the-suitability-and-fitness-of-the-federal-workforce';
  us := 'https://www.federalregister.gov/documents/2025/03/25/2025-05217/strengthening-the-suitability-and-fitness-of-the-federal-workforce';

  SELECT id INTO m_presidential_memorandum_90_fr_13683
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 90 FR 13683'
   LIMIT 1;

  IF m_presidential_memorandum_90_fr_13683 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 13683',
       'Strengthening the Suitability and Fitness of the Federal Workforce',
       'Strengthening the Suitability and Fitness of the Federal Workforce',
       'Signed 2025-03-20 and published at 90 FR 13683 on 2025-03-25. Gave the Office of Personnel Management power to make final suitability decisions and order removal of federal employees based on conduct after hiring.',
       NULL, TIMESTAMPTZ '2025-03-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"90 FR 13683","frDocumentNumber":"2025-05217"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_90_fr_13683;
  END IF;

  IF m_presidential_memorandum_90_fr_13683 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_13683 AND issue_key = 'civil_service_control') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_13683, 'civil_service_control', true, 'yea_supports',
         'Section 1 delegates to the OPM Director authority to make final suitability determinations and take suitability actions based on post-appointment conduct, including directing an agency to remove an employee.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_90_fr_13683, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-20T00:00:00Z', u,
       'Signed Presidential Memorandum, 90 FR 13683 on 2025-03-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_90_fr_13683 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 90 FR 13683 document record, 90 FR 13683',
             'https://www.federalregister.gov/documents/2025/03/25/2025-05217/strengthening-the-suitability-and-fitness-of-the-federal-workforce',
             'Signed March 20, 2025 and published March 25, 2025 at 90 FR 13683. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-03-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 156. Presidential Memorandum, 90 FR 16451 - Preventing Illegal Aliens From Obtaining Social Security Act Benefits
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/18/2025-06840/preventing-illegal-aliens-from-obtaining-social-security-act-benefits';
  us := 'https://www.federalregister.gov/documents/2025/04/18/2025-06840/preventing-illegal-aliens-from-obtaining-social-security-act-benefits';

  SELECT id INTO m_presidential_memorandum_90_fr_16451
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 90 FR 16451'
   LIMIT 1;

  IF m_presidential_memorandum_90_fr_16451 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 16451',
       'Preventing Illegal Aliens From Obtaining Social Security Act Benefits',
       'Preventing Illegal Aliens From Obtaining Social Security Act Benefits',
       'Signed 2025-04-15 and published at 90 FR 16451 on 2025-04-18. Ordered steps to stop illegal immigrants from getting Social Security Act benefits.',
       NULL, TIMESTAMPTZ '2025-04-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"90 FR 16451","frDocumentNumber":"2025-06840"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_90_fr_16451;
  END IF;

  IF m_presidential_memorandum_90_fr_16451 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_16451 AND issue_key = 'immigrant_benefits') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_16451, 'immigrant_benefits', true, 'yea_supports',
         'The memorandum builds on Executive Order 14218 and directs that taxpayer-funded benefits be provided only to eligible persons.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_90_fr_16451, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-15T00:00:00Z', u,
       'Signed Presidential Memorandum, 90 FR 16451 on 2025-04-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_90_fr_16451 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-18T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 90 FR 16451 document record, 90 FR 16451',
             'https://www.federalregister.gov/documents/2025/04/18/2025-06840/preventing-illegal-aliens-from-obtaining-social-security-act-benefits',
             'Signed April 15, 2025 and published April 18, 2025 at 90 FR 16451. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-18T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 157. Presidential Memorandum, 90 FR 23851 - Presidential Waiver of Statutory Requirements Pursuant to Section 303 of the Defense Production Act of 1950: Reviving the Manufacturing and Defense Industrial Base for Munitions and Minerals
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/06/04/2025-10322/presidential-waiver-of-statutory-requirements-pursuant-to-section-303-of-the-defense-production-act';
  us := 'https://www.federalregister.gov/documents/2025/06/04/2025-10322/presidential-waiver-of-statutory-requirements-pursuant-to-section-303-of-the-defense-production-act';

  SELECT id INTO m_presidential_memorandum_90_fr_23851
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 90 FR 23851'
   LIMIT 1;

  IF m_presidential_memorandum_90_fr_23851 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 23851',
       'Presidential Waiver of Statutory Requirements Pursuant to Section 303 of the Defense Production Act of 1950: Reviving the Manufacturing and Defense Industrial Base for Munitions and Minerals',
       'Presidential Waiver of Statutory Requirements Pursuant to Section 303 of the Defense Production Act of 1950: Reviving the Manufacturing and Defense Industrial Base for Munitions and Minerals',
       'Signed 2025-05-23 and published at 90 FR 23851 on 2025-06-04. Waived Defense Production Act requirements to speed up production of munitions, missiles and critical minerals.',
       NULL, TIMESTAMPTZ '2025-05-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"90 FR 23851","frDocumentNumber":"2025-10322"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_90_fr_23851;
  END IF;

  IF m_presidential_memorandum_90_fr_23851 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_23851 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_23851, 'strong_defense', true, 'yea_supports',
         'The President determines action is necessary to increase production capacity of munitions, missiles and associated equipment, and minerals, and waives requirements of section 303(a)(2) through (a)(6).', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_90_fr_23851, 'trump', 'issued', true, TIMESTAMPTZ '2025-05-23T00:00:00Z', u,
       'Signed Presidential Memorandum, 90 FR 23851 on 2025-05-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_90_fr_23851 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-06-04T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 90 FR 23851 document record, 90 FR 23851',
             'https://www.federalregister.gov/documents/2025/06/04/2025-10322/presidential-waiver-of-statutory-requirements-pursuant-to-section-303-of-the-defense-production-act',
             'Signed May 23, 2025 and published June 4, 2025 at 90 FR 23851. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-06-04T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 158. Presidential Memorandum, 90 FR 36099 - Revoking PPD-6 on U.S. Global Development Policy
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/07/31/2025-14587/revoking-ppd-6-on-us-global-development-policy';
  us := 'https://www.federalregister.gov/documents/2025/07/31/2025-14587/revoking-ppd-6-on-us-global-development-policy';

  SELECT id INTO m_presidential_memorandum_90_fr_36099
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 90 FR 36099'
   LIMIT 1;

  IF m_presidential_memorandum_90_fr_36099 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 36099',
       'Revoking PPD-6 on U.S. Global Development Policy',
       'Revoking PPD-6 on U.S. Global Development Policy',
       'Signed 2025-07-15 and published at 90 FR 36099 on 2025-07-31. Revoked the 2010 Presidential Policy Directive on U.S. global development policy.',
       NULL, TIMESTAMPTZ '2025-07-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"90 FR 36099","frDocumentNumber":"2025-14587"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_90_fr_36099;
  END IF;

  IF m_presidential_memorandum_90_fr_36099 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_36099 AND issue_key = 'usaid_foreign_aid') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_36099, 'usaid_foreign_aid', true, 'yea_opposes',
         'The memorandum states that Presidential Policy Directive-6 of September 22, 2010, on U.S. Global Development Policy, is hereby revoked.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_36099 AND issue_key = 'america_first_fp') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_36099, 'america_first_fp', false, 'yea_supports',
         'The memorandum cites inconsistency with Executive Order 14150 and other orders.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_90_fr_36099, 'trump', 'issued', true, TIMESTAMPTZ '2025-07-15T00:00:00Z', u,
       'Signed Presidential Memorandum, 90 FR 36099 on 2025-07-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_90_fr_36099 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-07-31T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 90 FR 36099 document record, 90 FR 36099',
             'https://www.federalregister.gov/documents/2025/07/31/2025-14587/revoking-ppd-6-on-us-global-development-policy',
             'Signed July 15, 2025 and published July 31, 2025 at 90 FR 36099. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-07-31T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 159. Presidential Memorandum, 90 FR 38913 - Reissuance of and Amendments to National Security Presidential Memorandum 5 on Strengthening the Policy of the United States Toward Cuba
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/08/12/2025-15338/reissuance-of-and-amendments-to-national-security-presidential-memorandum-5-on-strengthening-the';
  us := 'https://www.federalregister.gov/documents/2025/08/12/2025-15338/reissuance-of-and-amendments-to-national-security-presidential-memorandum-5-on-strengthening-the';

  SELECT id INTO m_presidential_memorandum_90_fr_38913
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 90 FR 38913'
   LIMIT 1;

  IF m_presidential_memorandum_90_fr_38913 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 38913',
       'Reissuance of and Amendments to National Security Presidential Memorandum 5 on Strengthening the Policy of the United States Toward Cuba',
       'Reissuance of and Amendments to National Security Presidential Memorandum 5 on Strengthening the Policy of the United States Toward Cuba',
       'Signed 2025-06-30 and published at 90 FR 38913 on 2025-08-12. Reissued and amended the Cuba policy memo to cut economic practices that benefit the Cuban government and enforce the ban on tourism to Cuba.',
       NULL, TIMESTAMPTZ '2025-06-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"90 FR 38913","frDocumentNumber":"2025-15338"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_90_fr_38913;
  END IF;

  IF m_presidential_memorandum_90_fr_38913 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_38913 AND issue_key = 'america_first_fp') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_38913, 'america_first_fp', true, 'yea_supports',
         'Section 2 makes it policy to end economic practices that disproportionately benefit the Cuban government or its military and to ensure adherence to the statutory ban on tourism to Cuba.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_90_fr_38913, 'trump', 'issued', true, TIMESTAMPTZ '2025-06-30T00:00:00Z', u,
       'Signed Presidential Memorandum, 90 FR 38913 on 2025-06-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_90_fr_38913 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-12T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 90 FR 38913 document record, 90 FR 38913',
             'https://www.federalregister.gov/documents/2025/08/12/2025-15338/reissuance-of-and-amendments-to-national-security-presidential-memorandum-5-on-strengthening-the',
             'Signed June 30, 2025 and published August 12, 2025 at 90 FR 38913. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-08-12T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 160. Presidential Memorandum, 90 FR 42691 - Use of Appropriated Funds for Illegal Lobbying and Partisan Political Activity by Federal Grantees
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/09/03/2025-16935/use-of-appropriated-funds-for-illegal-lobbying-and-partisan-political-activity-by-federal-grantees';
  us := 'https://www.federalregister.gov/documents/2025/09/03/2025-16935/use-of-appropriated-funds-for-illegal-lobbying-and-partisan-political-activity-by-federal-grantees';

  SELECT id INTO m_presidential_memorandum_90_fr_42691
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 90 FR 42691'
   LIMIT 1;

  IF m_presidential_memorandum_90_fr_42691 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 42691',
       'Use of Appropriated Funds for Illegal Lobbying and Partisan Political Activity by Federal Grantees',
       'Use of Appropriated Funds for Illegal Lobbying and Partisan Political Activity by Federal Grantees',
       'Signed 2025-08-28 and published at 90 FR 42691 on 2025-09-03. Ordered the Attorney General to investigate federal grant money used for illegal lobbying or partisan political activity.',
       NULL, TIMESTAMPTZ '2025-08-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"90 FR 42691","frDocumentNumber":"2025-16935"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_90_fr_42691;
  END IF;

  IF m_presidential_memorandum_90_fr_42691 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_42691 AND issue_key = 'lobbying_revolving_door') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_42691, 'lobbying_revolving_door', true, 'yea_supports',
         'Section 1 directs investigation into the use of federal grant funds for lobbying or political activity and a report within 180 days.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_90_fr_42691 AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_90_fr_42691, 'gov_waste', false, 'yea_supports',
         'The memorandum describes such spending as wasteful and potentially fraudulent.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_90_fr_42691, 'trump', 'issued', true, TIMESTAMPTZ '2025-08-28T00:00:00Z', u,
       'Signed Presidential Memorandum, 90 FR 42691 on 2025-08-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_90_fr_42691 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-09-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 90 FR 42691 document record, 90 FR 42691',
             'https://www.federalregister.gov/documents/2025/09/03/2025-16935/use-of-appropriated-funds-for-illegal-lobbying-and-partisan-political-activity-by-federal-grantees',
             'Signed August 28, 2025 and published September 3, 2025 at 90 FR 42691. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-09-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 161. Presidential Memorandum, 91 FR 1659 - Denial of Presidential Permit for the Kickapoo Traditional Tribe of Texas
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/01/14/2026-00697/denial-of-presidential-permit-for-the-kickapoo-traditional-tribe-of-texas';
  us := 'https://www.federalregister.gov/documents/2026/01/14/2026-00697/denial-of-presidential-permit-for-the-kickapoo-traditional-tribe-of-texas';

  SELECT id INTO m_presidential_memorandum_91_fr_1659
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 91 FR 1659'
   LIMIT 1;

  IF m_presidential_memorandum_91_fr_1659 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 1659',
       'Denial of Presidential Permit for the Kickapoo Traditional Tribe of Texas',
       'Denial of Presidential Permit for the Kickapoo Traditional Tribe of Texas',
       'Signed 2025-12-16 and published at 91 FR 1659 on 2026-01-14. Denied the Kickapoo Traditional Tribe of Texas a permit for a new international bridge crossing at Eagle Pass.',
       NULL, TIMESTAMPTZ '2025-12-16T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"91 FR 1659","frDocumentNumber":"2026-00697"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_91_fr_1659;
  END IF;

  IF m_presidential_memorandum_91_fr_1659 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_91_fr_1659 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_91_fr_1659, 'border_security', true, 'yea_supports',
         'The President determined the project is not in the United States national interest and denied the requested Presidential Permit.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_91_fr_1659, 'trump', 'issued', true, TIMESTAMPTZ '2025-12-16T00:00:00Z', u,
       'Signed Presidential Memorandum, 91 FR 1659 on 2025-12-16. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_91_fr_1659 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-01-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 91 FR 1659 document record, 91 FR 1659',
             'https://www.federalregister.gov/documents/2026/01/14/2026-00697/denial-of-presidential-permit-for-the-kickapoo-traditional-tribe-of-texas',
             'Signed December 16, 2025 and published January 14, 2026 at 91 FR 1659. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-01-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 162. Presidential Memorandum, 91 FR 2281 - Withdrawing the United States From International Organizations, Conventions, and Treaties That Are Contrary to the Interests of the United States
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/01/16/2026-00976/withdrawing-the-united-states-from-international-organizations-conventions-and-treaties-that-are';
  us := 'https://www.federalregister.gov/documents/2026/01/16/2026-00976/withdrawing-the-united-states-from-international-organizations-conventions-and-treaties-that-are';

  SELECT id INTO m_presidential_memorandum_91_fr_2281
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 91 FR 2281'
   LIMIT 1;

  IF m_presidential_memorandum_91_fr_2281 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 2281',
       'Withdrawing the United States From International Organizations, Conventions, and Treaties That Are Contrary to the Interests of the United States',
       'Withdrawing the United States From International Organizations, Conventions, and Treaties That Are Contrary to the Interests of the United States',
       'Signed 2026-01-07 and published at 91 FR 2281 on 2026-01-16. Directed the U.S. to withdraw from dozens of international organizations, conventions and treaties found contrary to U.S. interests.',
       NULL, TIMESTAMPTZ '2026-01-07T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"91 FR 2281","frDocumentNumber":"2026-00976"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_91_fr_2281;
  END IF;

  IF m_presidential_memorandum_91_fr_2281 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_91_fr_2281 AND issue_key = 'america_first_fp') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_91_fr_2281, 'america_first_fp', true, 'yea_supports',
         'Section 2 lists non-United Nations organizations from which the United States shall withdraw, following the review ordered by Executive Order 14199.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_91_fr_2281 AND issue_key = 'usaid_foreign_aid') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_91_fr_2281, 'usaid_foreign_aid', false, 'yea_opposes',
         'The memorandum directs withdrawal from the listed organizations.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_91_fr_2281, 'trump', 'issued', true, TIMESTAMPTZ '2026-01-07T00:00:00Z', u,
       'Signed Presidential Memorandum, 91 FR 2281 on 2026-01-07. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_91_fr_2281 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-01-16T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 91 FR 2281 document record, 91 FR 2281',
             'https://www.federalregister.gov/documents/2026/01/16/2026-00976/withdrawing-the-united-states-from-international-organizations-conventions-and-treaties-that-are',
             'Signed January 7, 2026 and published January 16, 2026 at 91 FR 2281. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-01-16T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 163. Presidential Memorandum, 91 FR 8063 - Presidential Waiver of Statutory Requirements Pursuant to Section 303 of the Defense Production Act of 1950, as Amended
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/02/19/2026-03380/presidential-waiver-of-statutory-requirements-pursuant-to-section-303-of-the-defense-production-act';
  us := 'https://www.federalregister.gov/documents/2026/02/19/2026-03380/presidential-waiver-of-statutory-requirements-pursuant-to-section-303-of-the-defense-production-act';

  SELECT id INTO m_presidential_memorandum_91_fr_8063
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 91 FR 8063'
   LIMIT 1;

  IF m_presidential_memorandum_91_fr_8063 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 8063',
       'Presidential Waiver of Statutory Requirements Pursuant to Section 303 of the Defense Production Act of 1950, as Amended',
       'Presidential Waiver of Statutory Requirements Pursuant to Section 303 of the Defense Production Act of 1950, as Amended',
       'Signed 2026-02-13 and published at 91 FR 8063 on 2026-02-19. Waived Defense Production Act requirements to shore up defense supply chains.',
       NULL, TIMESTAMPTZ '2026-02-13T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"91 FR 8063","frDocumentNumber":"2026-03380"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_91_fr_8063;
  END IF;

  IF m_presidential_memorandum_91_fr_8063 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_91_fr_8063 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_91_fr_8063, 'strong_defense', true, 'yea_supports',
         'The President determines action is necessary to avert shortfalls in critical defense supply chains and waives section 303(a)(2) through (a)(6) requirements.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_91_fr_8063, 'trump', 'issued', true, TIMESTAMPTZ '2026-02-13T00:00:00Z', u,
       'Signed Presidential Memorandum, 91 FR 8063 on 2026-02-13. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_91_fr_8063 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-02-19T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 91 FR 8063 document record, 91 FR 8063',
             'https://www.federalregister.gov/documents/2026/02/19/2026-03380/presidential-waiver-of-statutory-requirements-pursuant-to-section-303-of-the-defense-production-act',
             'Signed February 13, 2026 and published February 19, 2026 at 91 FR 8063. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-02-19T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 164. Presidential Memorandum, 91 FR 45619 - Action by the United States in the Investigation Under Section 301 of the Trade Act of 1974 of Brazil's Acts, Policies, and Practices Related to Digital Trade and Electronic Payment Services; Unfair, Preferential Tariffs; Anti-Corruption Enforcement; Intellectual Property Protection; Ethanol Market Access; and Illegal Deforestation
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/07/20/2026-14654/action-by-the-united-states-in-the-investigation-under-section-301-of-the-trade-act-of-1974-of';
  us := 'https://www.federalregister.gov/documents/2026/07/20/2026-14654/action-by-the-united-states-in-the-investigation-under-section-301-of-the-trade-act-of-1974-of';

  SELECT id INTO m_presidential_memorandum_91_fr_45619
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 91 FR 45619'
   LIMIT 1;

  IF m_presidential_memorandum_91_fr_45619 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 45619',
       'Action by the United States in the Investigation Under Section 301 of the Trade Act of 1974 of Brazil''s Acts, Policies, and Practices Related to Digital Trade and Electronic Payment Services; Unfair, Preferential Tariffs; Anti-Corruption Enforcement; Intellectual Property Protection; Ethanol Market Access; and Illegal Deforestation',
       'Action by the United States in the Investigation Under Section 301 of the Trade Act of 1974 of Brazil''s Acts, Policies, and Practices Related to Digital Trade and Electronic Payment Services; Unfair, Preferential Tariffs; Anti-Corruption Enforcement; Intellectual Property Protection; Ethanol Market Access; and Illegal Deforestation',
       'Signed 2026-07-15 and published at 91 FR 45619 on 2026-07-20. Ordered a 25 percent tariff on goods from Brazil, with exemptions for listed products, after a trade investigation found Brazilian practices unfair.',
       NULL, TIMESTAMPTZ '2026-07-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"91 FR 45619","frDocumentNumber":"2026-14654"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_91_fr_45619;
  END IF;

  IF m_presidential_memorandum_91_fr_45619 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_91_fr_45619 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_91_fr_45619, 'tariffs_growth', true, 'yea_supports',
         'Section 1 directs the Trade Representative to impose a tariff of 25 percent on all goods of Brazil, exempting products in the Annex.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_91_fr_45619 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_91_fr_45619, 'econ_trade', false, 'yea_supports',
         'The action follows the section 301 investigation into Brazil.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_91_fr_45619 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_91_fr_45619, 'tariffs_prices', false, 'yea_opposes',
         'A 25 percent tariff raises the cost of covered Brazilian goods.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_91_fr_45619, 'trump', 'issued', true, TIMESTAMPTZ '2026-07-15T00:00:00Z', u,
       'Signed Presidential Memorandum, 91 FR 45619 on 2026-07-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_91_fr_45619 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-07-20T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 91 FR 45619 document record, 91 FR 45619',
             'https://www.federalregister.gov/documents/2026/07/20/2026-14654/action-by-the-united-states-in-the-investigation-under-section-301-of-the-trade-act-of-1974-of',
             'Signed July 15, 2026 and published July 20, 2026 at 91 FR 45619. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-07-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 165. Presidential Memorandum, 91 FR 47717 - Actions by the United States in the Investigations Under Section 301 of the Trade Act of 1974 of the Acts, Policies, and Practices of 60 Economies Related to the Failure of Each Economy To Impose and Effectively Enforce a Prohibition on the Importation of Goods Produced With Forced Labor
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/07/28/2026-15274/actions-by-the-united-states-in-the-investigations-under-section-301-of-the-trade-act-of-1974-of-the';
  us := 'https://www.federalregister.gov/documents/2026/07/28/2026-15274/actions-by-the-united-states-in-the-investigations-under-section-301-of-the-trade-act-of-1974-of-the';

  SELECT id INTO m_presidential_memorandum_91_fr_47717
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 91 FR 47717'
   LIMIT 1;

  IF m_presidential_memorandum_91_fr_47717 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 47717',
       'Actions by the United States in the Investigations Under Section 301 of the Trade Act of 1974 of the Acts, Policies, and Practices of 60 Economies Related to the Failure of Each Economy To Impose and Effectively Enforce a Prohibition on the Importation of Goods Produced With Forced Labor',
       'Actions by the United States in the Investigations Under Section 301 of the Trade Act of 1974 of the Acts, Policies, and Practices of 60 Economies Related to the Failure of Each Economy To Impose and Effectively Enforce a Prohibition on the Importation of Goods Produced With Forced Labor',
       'Signed 2026-07-23 and published at 91 FR 47717 on 2026-07-28. Ordered tariffs of 10 to 12.5 percent on goods from dozens of economies found not to effectively ban imports made with forced labor, with exemptions.',
       NULL, TIMESTAMPTZ '2026-07-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"91 FR 47717","frDocumentNumber":"2026-15274"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_91_fr_47717;
  END IF;

  IF m_presidential_memorandum_91_fr_47717 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_91_fr_47717 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_91_fr_47717, 'tariffs_growth', true, 'yea_supports',
         'Section 1 directs a 10 percent tariff on goods of listed economies and adjusted rates for the EU, Taiwan, Japan, Korea and Switzerland, with Annex exemptions.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_91_fr_47717 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_91_fr_47717, 'econ_workers', false, 'yea_supports',
         'The investigations examined failures to prohibit imports made with forced labor.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_91_fr_47717 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_91_fr_47717, 'tariffs_prices', false, 'yea_opposes',
         'The section 301 tariffs raise the cost of covered imports.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_91_fr_47717, 'trump', 'issued', true, TIMESTAMPTZ '2026-07-23T00:00:00Z', u,
       'Signed Presidential Memorandum, 91 FR 47717 on 2026-07-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_91_fr_47717 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-07-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 91 FR 47717 document record, 91 FR 47717',
             'https://www.federalregister.gov/documents/2026/07/28/2026-15274/actions-by-the-united-states-in-the-investigations-under-section-301-of-the-trade-act-of-1974-of-the',
             'Signed July 23, 2026 and published July 28, 2026 at 91 FR 47717. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-07-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 166. Presidential Memorandum, 91 FR 59979 - Restoring Reciprocity in Government Procurement
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/09/21/2026-19336/restoring-reciprocity-in-government-procurement';
  us := 'https://www.federalregister.gov/documents/2026/09/21/2026-19336/restoring-reciprocity-in-government-procurement';

  SELECT id INTO m_presidential_memorandum_91_fr_59979
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 91 FR 59979'
   LIMIT 1;

  IF m_presidential_memorandum_91_fr_59979 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 59979',
       'Restoring Reciprocity in Government Procurement',
       'Restoring Reciprocity in Government Procurement',
       'Signed 2026-09-16 and published at 91 FR 59979 on 2026-09-21. Ordered steps to remove Canadian products from federal purchasing where warranted, after Canada limited U.S. companies'' access to its government contracts.',
       NULL, TIMESTAMPTZ '2026-09-16T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"91 FR 59979","frDocumentNumber":"2026-19336"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_91_fr_59979;
  END IF;

  IF m_presidential_memorandum_91_fr_59979 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_91_fr_59979 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_91_fr_59979, 'econ_trade', true, 'yea_supports',
         'Section 2 directs OMB and the Trade Representative to identify Canadian origin items in federal civil procurement that can be removed or made non-available for purchase.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_91_fr_59979 AND issue_key = 'america_first') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_91_fr_59979, 'america_first', false, 'yea_supports',
         'The memorandum responds to Canadian barriers to U.S. companies.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_91_fr_59979, 'trump', 'issued', true, TIMESTAMPTZ '2026-09-16T00:00:00Z', u,
       'Signed Presidential Memorandum, 91 FR 59979 on 2026-09-16. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_91_fr_59979 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-09-21T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 91 FR 59979 document record, 91 FR 59979',
             'https://www.federalregister.gov/documents/2026/09/21/2026-19336/restoring-reciprocity-in-government-procurement',
             'Signed September 16, 2026 and published September 21, 2026 at 91 FR 59979. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-09-21T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 167. Presidential Memorandum, 91 FR 76953 - Expeditious Enforcement of Capital Sentences and the Pursuit of Justice for Victims of Heinous Crimes
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/11/27/2026-24236/expeditious-enforcement-of-capital-sentences-and-the-pursuit-of-justice-for-victims-of-heinous';
  us := 'https://www.federalregister.gov/documents/2026/11/27/2026-24236/expeditious-enforcement-of-capital-sentences-and-the-pursuit-of-justice-for-victims-of-heinous';

  SELECT id INTO m_presidential_memorandum_91_fr_76953
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 91 FR 76953'
   LIMIT 1;

  IF m_presidential_memorandum_91_fr_76953 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 76953',
       'Expeditious Enforcement of Capital Sentences and the Pursuit of Justice for Victims of Heinous Crimes',
       'Expeditious Enforcement of Capital Sentences and the Pursuit of Justice for Victims of Heinous Crimes',
       'Signed 2026-11-23 and published at 91 FR 76953 on 2026-11-27. Directed the Justice Department to seek the death penalty for more heinous federal crimes, including murder of a minor, and to carry out sentences promptly.',
       NULL, TIMESTAMPTZ '2026-11-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"91 FR 76953","frDocumentNumber":"2026-24236"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_91_fr_76953;
  END IF;

  IF m_presidential_memorandum_91_fr_76953 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_91_fr_76953 AND issue_key = 'death_penalty') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_91_fr_76953, 'death_penalty', true, 'yea_supports',
         'Section 2 directs the Attorney General to pursue federal jurisdiction and seek the death penalty for particularly heinous federal capital crimes, including murder in the first degree of a minor.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_91_fr_76953 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_91_fr_76953, 'tough_on_crime', false, 'yea_supports',
         'Section 1 says prolonged delay in carrying out a death sentence denies victims'' families closure.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_91_fr_76953, 'trump', 'issued', true, TIMESTAMPTZ '2026-11-23T00:00:00Z', u,
       'Signed Presidential Memorandum, 91 FR 76953 on 2026-11-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_91_fr_76953 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-11-27T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 91 FR 76953 document record, 91 FR 76953',
             'https://www.federalregister.gov/documents/2026/11/27/2026-24236/expeditious-enforcement-of-capital-sentences-and-the-pursuit-of-justice-for-victims-of-heinous',
             'Signed November 23, 2026 and published November 27, 2026 at 91 FR 76953. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-11-27T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 168. Presidential Memorandum, 91 FR 83173 - Authorizing the General Services Administration To Construct, Maintain, and Operate the Douglas Commercial Land Port of Entry
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/12/16/2026-25681/authorizing-the-general-services-administration-to-construct-maintain-and-operate-the-douglas';
  us := 'https://www.federalregister.gov/documents/2026/12/16/2026-25681/authorizing-the-general-services-administration-to-construct-maintain-and-operate-the-douglas';

  SELECT id INTO m_presidential_memorandum_91_fr_83173
    FROM vr_measures
   WHERE measure_type = 'memorandum' AND chamber = 'executive'
     AND number = 'Presidential Memorandum, 91 FR 83173'
   LIMIT 1;

  IF m_presidential_memorandum_91_fr_83173 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 83173',
       'Authorizing the General Services Administration To Construct, Maintain, and Operate the Douglas Commercial Land Port of Entry',
       'Authorizing the General Services Administration To Construct, Maintain, and Operate the Douglas Commercial Land Port of Entry',
       'Signed 2026-12-11 and published at 91 FR 83173 on 2026-12-16. Authorized the General Services Administration to build, maintain and operate a new commercial port of entry at Douglas, Arizona.',
       NULL, TIMESTAMPTZ '2026-12-11T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation":"91 FR 83173","frDocumentNumber":"2026-25681"}'::jsonb)
    RETURNING id INTO m_presidential_memorandum_91_fr_83173;
  END IF;

  IF m_presidential_memorandum_91_fr_83173 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_presidential_memorandum_91_fr_83173 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_presidential_memorandum_91_fr_83173, 'border_security', true, 'yea_supports',
         'The permit grants permission to the General Services Administration to construct, maintain, and operate the Douglas Commercial Land Port of Entry between Agua Prieta, Mexico, and Douglas.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_presidential_memorandum_91_fr_83173, 'trump', 'issued', true, TIMESTAMPTZ '2026-12-11T00:00:00Z', u,
       'Signed Presidential Memorandum, 91 FR 83173 on 2026-12-11. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_presidential_memorandum_91_fr_83173 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-12-16T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Presidential Memorandum, 91 FR 83173 document record, 91 FR 83173',
             'https://www.federalregister.gov/documents/2026/12/16/2026-25681/authorizing-the-general-services-administration-to-construct-maintain-and-operate-the-douglas',
             'Signed December 11, 2026 and published December 16, 2026 at 91 FR 83173. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-12-16T00:00:00Z');
    END IF;
  END IF;

END $$