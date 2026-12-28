-- -----------------------------------------------------------------------------
-- Executive Enactment Record - wave 30: Trump Term 1 executive actions, batch 5.
--    Twenty-six first-term executive orders of President Donald J. Trump not
--    previously on file, from Executive Order 13956 through Executive Order 13984,
--    skipping those already on file. This completes the numbered executive
--    orders of the first term.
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
-- takes its column default. Seven routine administrative or out-of-taxonomy orders
-- are filed with no issue row: Executive Orders 13961, 13963, 13964, 13965, 13968, 13970,
-- and 13973.
--
-- Issue rows are guarded by NOT EXISTS on (measure_id, issue_key), as in waves
-- 15 and later, because the unique index was widened to include support_meaning.
--
-- APPEND-ONLY
-- No UPDATE, no DELETE, no ALTER.
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  m_executive_order_13956                        integer;
  m_executive_order_13958                        integer;
  m_executive_order_13959                        integer;
  m_executive_order_13960                        integer;
  m_executive_order_13961                        integer;
  m_executive_order_13962                        integer;
  m_executive_order_13963                        integer;
  m_executive_order_13964                        integer;
  m_executive_order_13965                        integer;
  m_executive_order_13966                        integer;
  m_executive_order_13967                        integer;
  m_executive_order_13968                        integer;
  m_executive_order_13970                        integer;
  m_executive_order_13972                        integer;
  m_executive_order_13973                        integer;
  m_executive_order_13974                        integer;
  m_executive_order_13975                        integer;
  m_executive_order_13976                        integer;
  m_executive_order_13977                        integer;
  m_executive_order_13978                        integer;
  m_executive_order_13979                        integer;
  m_executive_order_13980                        integer;
  m_executive_order_13981                        integer;
  m_executive_order_13982                        integer;
  m_executive_order_13983                        integer;
  m_executive_order_13984                        integer;
  pos            integer;
  u              text;
  us             text;
BEGIN

  -- -----------------------------------------------------------------------------
  -- 1. Executive Order 13956 - Modernizing America's Water Resource Management and Water Infrastructure
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/10/16/2020-23116/modernizing-americas-water-resource-management-and-water-infrastructure';
  us := 'https://www.federalregister.gov/documents/2020/10/16/2020-23116/modernizing-americas-water-resource-management-and-water-infrastructure';

  SELECT id INTO m_executive_order_13956
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13956'
   LIMIT 1;

  IF m_executive_order_13956 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13956',
       'Modernizing America''s Water Resource Management and Water Infrastructure',
       'Modernizing America''s Water Resource Management and Water Infrastructure',
       'Signed 2020-10-13 and published at 85 FR 65647 on 2020-10-16. Created an interagency Water Subcabinet to coordinate federal water management, recommend ways to increase water storage and drought resilience, improve water quality and plan the modernization of water infrastructure.',
       NULL, TIMESTAMPTZ '2020-10-13T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13956", "frCitation": "85 FR 65647", "frDocumentNumber": "2020-23116"}'::jsonb)
    RETURNING id INTO m_executive_order_13956;
  END IF;

  IF m_executive_order_13956 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13956 AND issue_key = 'water_storage') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13956, 'water_storage', true, 'yea_supports',
         'Section 3 establishes the interagency Water Policy Committee known as the Water Subcabinet. Section 5(a) directs it to recommend ''Actions to increase water storage, water supply reliability, and drought resiliency, including through: (i) developing additional storage capacity, including an examination of operational changes and opportunities to update dam water control manuals for existing facilities''.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13956 AND issue_key = 'water') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13956, 'water', false, 'yea_supports',
         'Section 2(c) makes it policy to ''Efficiently and effectively manage America''s water resources''. Section 5(b) calls for actions ''to improve water quality, source water protection, and nutrient management; to promote restoration activities'', naming the Great Lakes Restoration Initiative and the Comprehensive Everglades Restoration Plan, and section 5(c)(ii) names the National Water Reuse Action Plan.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13956 AND issue_key = 'infrastructure') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13956, 'infrastructure', false, 'yea_supports',
         'Section 7 directs the Water Subcabinet to ''identify and recommend actions and priorities ... to support integrated planning and coordination among agencies to maintain and modernize our Nation''s water infrastructure, including for drinking water, desalination, water reuse, wastewater, irrigation, flood control, transportation on our rivers and inland waterways, and water storage and conveyance''.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13956, 'trump', 'issued', true, TIMESTAMPTZ '2020-10-13T00:00:00Z', u,
       'Signed Executive Order 13956 on 2020-10-13. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13956 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-10-16T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13956 document record, 85 FR 65647',
             'https://www.federalregister.gov/documents/2020/10/16/2020-23116/modernizing-americas-water-resource-management-and-water-infrastructure',
             'Signed October 13, 2020 and published October 16, 2020 at 85 FR 65647. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-10-16T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 2. Executive Order 13958 - Establishing the President's Advisory 1776 Commission
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/11/05/2020-24793/establishing-the-presidents-advisory-1776-commission';
  us := 'https://www.federalregister.gov/documents/2020/11/05/2020-24793/establishing-the-presidents-advisory-1776-commission';

  SELECT id INTO m_executive_order_13958
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13958'
   LIMIT 1;

  IF m_executive_order_13958 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13958',
       'Establishing the President''s Advisory 1776 Commission',
       'Establishing the President''s Advisory 1776 Commission',
       'Signed 2020-11-02 and published at 85 FR 70951 on 2020-11-05. Established the President''s Advisory 1776 Commission to promote education about the American founding, created a Presidential 1776 Award for students, and directed agencies to prioritize the American founding in federal civics and history programs.',
       NULL, TIMESTAMPTZ '2020-11-02T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13958", "frCitation": "85 FR 70951", "frDocumentNumber": "2020-24793"}'::jsonb)
    RETURNING id INTO m_executive_order_13958;
  END IF;

  IF m_executive_order_13958 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13958 AND issue_key = 'civics_education') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13958, 'civics_education', true, 'yea_supports',
         'Section 2(a) establishes the 1776 Commission ''to better enable a rising generation to understand the history and principles of the founding of the United States in 1776''. Section 2(c)(iii) creates a Presidential 1776 Award for student knowledge of the founding, and section 4 directs the Education Department''s American History and Civics programs and the Defense Department''s civics pilot to ''prioritize Federal resources ... to promote patriotic education''.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13958, 'trump', 'issued', true, TIMESTAMPTZ '2020-11-02T00:00:00Z', u,
       'Signed Executive Order 13958 on 2020-11-02. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13958 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-11-05T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13958 document record, 85 FR 70951',
             'https://www.federalregister.gov/documents/2020/11/05/2020-24793/establishing-the-presidents-advisory-1776-commission',
             'Signed November 2, 2020 and published November 5, 2020 at 85 FR 70951. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-11-05T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-01-20T00:00:00Z',
             'Executive Order 13985 of January 20, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13958 document record, disposition notes',
             'https://www.federalregister.gov/documents/2020/11/05/2020-24793/establishing-the-presidents-advisory-1776-commission',
             'The disposition note on the register''s own record for this document reads: ''Revoked by: EO 13985, January 1, 2021'' and ''See: EO 14190, January 29, 2025''. Section 10(c) of Executive Order 13985, signed January 20, 2021, reads: ''Executive Order 13958 of November 2, 2020 (Establishing the President''s Advisory 1776 Commission), is hereby revoked.'' The register dates that revocation January 1, 2021, while Executive Order 13985 itself is dated January 20, 2021, so this row uses the date of the revoking order. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 3. Executive Order 13959 - Addressing the Threat From Securities Investments That Finance Communist Chinese Military Companies
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/11/17/2020-25459/addressing-the-threat-from-securities-investments-that-finance-communist-chinese-military-companies';
  us := 'https://www.federalregister.gov/documents/2020/11/17/2020-25459/addressing-the-threat-from-securities-investments-that-finance-communist-chinese-military-companies';

  SELECT id INTO m_executive_order_13959
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13959'
   LIMIT 1;

  IF m_executive_order_13959 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13959',
       'Addressing the Threat From Securities Investments That Finance Communist Chinese Military Companies',
       'Addressing the Threat From Securities Investments That Finance Communist Chinese Military Companies',
       'Signed 2020-11-12 and published at 85 FR 73185 on 2020-11-17. Declared a national emergency and prohibited U.S. persons from buying publicly traded securities of companies identified as Communist Chinese military companies, to stop U.S. capital from financing China''s military modernization.',
       NULL, TIMESTAMPTZ '2020-11-12T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13959", "frCitation": "85 FR 73185", "frDocumentNumber": "2020-25459"}'::jsonb)
    RETURNING id INTO m_executive_order_13959;
  END IF;

  IF m_executive_order_13959 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13959 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13959, 'china_policy', true, 'yea_supports',
         'The order declares ''a national emergency with respect to this threat''. Section 1(a)(i) prohibits, beginning January 11, 2021, ''any transaction in publicly traded securities, or any securities that are derivative of, or are designed to provide investment exposure to such securities, of any Communist Chinese military company ... by any United States person''.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13959 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13959, 'strong_defense', false, 'yea_supports',
         'The order finds that the People''s Republic of China ''is increasingly exploiting United States capital to resource and to enable the development and modernization of its military, intelligence, and other security apparatuses'' through its Military-Civil Fusion strategy, and that this ''constitutes an unusual and extraordinary threat ... to the national security, foreign policy, and economy of the United States''.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13959, 'trump', 'issued', true, TIMESTAMPTZ '2020-11-12T00:00:00Z', u,
       'Signed Executive Order 13959 on 2020-11-12. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13959 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-11-17T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13959 document record, 85 FR 73185',
             'https://www.federalregister.gov/documents/2020/11/17/2020-25459/addressing-the-threat-from-securities-investments-that-finance-communist-chinese-military-companies',
             'Signed November 12, 2020 and published November 17, 2020 at 85 FR 73185. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-11-17T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-06-03T00:00:00Z',
             'Executive Order 14032 of June 3, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13959 document record, disposition notes',
             'https://www.federalregister.gov/documents/2020/11/17/2020-25459/addressing-the-threat-from-securities-investments-that-finance-communist-chinese-military-companies',
             'The disposition note on the register''s own record for this document reads: ''Amended by: EO 13974, January 13, 2021'', ''Superseded in part by: EO 14032, June 3, 2021'' and ''See: Notice of November 3, 2026 (91 FR 69953)''. Executive Order 13974 of January 13, 2021 amended the divestment and possession provisions of this order. Section 1 of Executive Order 14032 states that ''Sections 1 through 5 of Executive Order 13959, as amended by Executive Order 13974 ... are hereby replaced and superseded in their entirety'', and section 2 replaces its Annex. The replacement kept and broadened the ban on U.S. investment in listed Chinese companies, so the investment prohibition continued under the later order''s text. The notice of November 3, 2026 continued the national emergency. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-06-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 4. Executive Order 13960 - Promoting the Use of Trustworthy Artificial Intelligence in the Federal Government
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/12/08/2020-27065/promoting-the-use-of-trustworthy-artificial-intelligence-in-the-federal-government';
  us := 'https://www.federalregister.gov/documents/2020/12/08/2020-27065/promoting-the-use-of-trustworthy-artificial-intelligence-in-the-federal-government';

  SELECT id INTO m_executive_order_13960
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13960'
   LIMIT 1;

  IF m_executive_order_13960 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13960',
       'Promoting the Use of Trustworthy Artificial Intelligence in the Federal Government',
       'Promoting the Use of Trustworthy Artificial Intelligence in the Federal Government',
       'Signed 2020-12-03 and published at 85 FR 78939 on 2020-12-08. Directed federal agencies to adopt artificial intelligence to improve government operations and set common principles for trustworthy agency use of AI, to be carried out through guidance from the Office of Management and Budget.',
       NULL, TIMESTAMPTZ '2020-12-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13960", "frCitation": "85 FR 78939", "frDocumentNumber": "2020-27065"}'::jsonb)
    RETURNING id INTO m_executive_order_13960;
  END IF;

  IF m_executive_order_13960 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13960 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13960, 'tech_innovation', true, 'yea_supports',
         'Section 2(a) states the policy ''to promote the innovation and use of AI, where appropriate, to improve Government operations and services'', and section 1 says the order aligns with Executive Order 13859, Maintaining American Leadership in Artificial Intelligence.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13960 AND issue_key = 'ai_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13960, 'ai_regulation', false, 'yea_supports',
         'Section 3 lists the Principles for Use of AI in Government, including ''Lawful and respectful of our Nation''s values'', ''Accurate, reliable, and effective'', ''Safe, secure, and resilient'', ''Understandable'', ''Responsible and traceable'' and ''Regularly monitored''. Section 2(c) provides that the Principles ''shall be governed by common policy guidance issued by the Office of Management and Budget''. The principles govern federal agency use of AI, not private developers.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13960, 'trump', 'issued', true, TIMESTAMPTZ '2020-12-03T00:00:00Z', u,
       'Signed Executive Order 13960 on 2020-12-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13960 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-12-08T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13960 document record, 85 FR 78939',
             'https://www.federalregister.gov/documents/2020/12/08/2020-27065/promoting-the-use-of-trustworthy-artificial-intelligence-in-the-federal-government',
             'Signed December 3, 2020 and published December 8, 2020 at 85 FR 78939. The register''s disposition record for this document reads: ''See: EO 13859, February 11, 2019; EO 14319, July 23, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-12-08T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 5. Executive Order 13961 - Governance and Integration of Federal Mission Resilience
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/12/10/2020-27353/governance-and-integration-of-federal-mission-resilience';
  us := 'https://www.federalregister.gov/documents/2020/12/10/2020-27353/governance-and-integration-of-federal-mission-resilience';

  SELECT id INTO m_executive_order_13961
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13961'
   LIMIT 1;

  IF m_executive_order_13961 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13961',
       'Governance and Integration of Federal Mission Resilience',
       'Governance and Integration of Federal Mission Resilience',
       'Signed 2020-12-07 and published at 85 FR 79379 on 2020-12-10. Set policy for keeping essential federal functions running under any threat, established a Federal Mission Resilience Executive Committee, and amended Executive Order 13618 on national security and emergency communications.',
       NULL, TIMESTAMPTZ '2020-12-07T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13961", "frCitation": "85 FR 79379", "frDocumentNumber": "2020-27353"}'::jsonb)
    RETURNING id INTO m_executive_order_13961;
  END IF;

  IF m_executive_order_13961 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13961, 'trump', 'issued', true, TIMESTAMPTZ '2020-12-07T00:00:00Z', u,
       'Signed Executive Order 13961 on 2020-12-07. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13961 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-12-10T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13961 document record, 85 FR 79379',
             'https://www.federalregister.gov/documents/2020/12/10/2020-27353/governance-and-integration-of-federal-mission-resilience',
             'Signed December 7, 2020 and published December 10, 2020 at 85 FR 79379. The register''s disposition record for this document reads: ''Amends: EO 13618, July 6, 2012 / Revoked in part by: EO 14146, January 19, 2025 / See: EO 14239, March 18, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-12-10T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 6. Executive Order 13962 - Ensuring Access to United States Government COVID-19 Vaccines
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/12/11/2020-27455/ensuring-access-to-united-states-government-covid-19-vaccines';
  us := 'https://www.federalregister.gov/documents/2020/12/11/2020-27455/ensuring-access-to-united-states-government-covid-19-vaccines';

  SELECT id INTO m_executive_order_13962
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13962'
   LIMIT 1;

  IF m_executive_order_13962 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13962',
       'Ensuring Access to United States Government COVID-19 Vaccines',
       'Ensuring Access to United States Government COVID-19 Vaccines',
       'Signed 2020-12-08 and published at 85 FR 79777 on 2020-12-11. Made it federal policy that Americans have priority access to free COVID-19 vaccines, directed HHS to secure enough doses for all Americans who chose vaccination, and allowed international access only after American needs were met.',
       NULL, TIMESTAMPTZ '2020-12-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13962", "frCitation": "85 FR 79777", "frDocumentNumber": "2020-27455"}'::jsonb)
    RETURNING id INTO m_executive_order_13962;
  END IF;

  IF m_executive_order_13962 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13962 AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13962, 'pandemic_preparedness', true, 'yea_supports',
         'Section 2 states: ''It is the policy of the United States to ensure Americans have priority access to free, safe, and effective COVID-19 vaccines.'' Section 3(c) directs the Secretary of Health and Human Services to ''ensure that a sufficient supply of COVID-19 vaccine doses is available for all Americans who choose to be vaccinated'', and section 4 allows international access only after that supply exists.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13962 AND issue_key = 'healthcare') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13962, 'healthcare', false, 'yea_supports',
         'Section 3(a) directs the Secretary of Health and Human Services, through Operation Warp Speed, to ''ensure safe and effective COVID-19 vaccines are available to the American people, coordinating with public and private entities''. Section 3(b) directs that the vulnerable United States populations have first access to such vaccines.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13962, 'trump', 'issued', true, TIMESTAMPTZ '2020-12-08T00:00:00Z', u,
       'Signed Executive Order 13962 on 2020-12-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13962 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-12-11T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13962 document record, 85 FR 79777',
             'https://www.federalregister.gov/documents/2020/12/11/2020-27455/ensuring-access-to-united-states-government-covid-19-vaccines',
             'Signed December 8, 2020 and published December 11, 2020 at 85 FR 79777. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-12-11T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 7. Executive Order 13963 - Providing an Order of Succession Within the Department of Defense
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/12/15/2020-27739/providing-an-order-of-succession-within-the-department-of-defense';
  us := 'https://www.federalregister.gov/documents/2020/12/15/2020-27739/providing-an-order-of-succession-within-the-department-of-defense';

  SELECT id INTO m_executive_order_13963
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13963'
   LIMIT 1;

  IF m_executive_order_13963 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13963',
       'Providing an Order of Succession Within the Department of Defense',
       'Providing an Order of Succession Within the Department of Defense',
       'Signed 2020-12-10 and published at 85 FR 81331 on 2020-12-15. Set the order of Defense Department officials who would act as Secretary of Defense if the Secretary died, resigned or could not serve, revoking Executive Order 13533.',
       NULL, TIMESTAMPTZ '2020-12-10T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13963", "frCitation": "85 FR 81331", "frDocumentNumber": "2020-27739"}'::jsonb)
    RETURNING id INTO m_executive_order_13963;
  END IF;

  IF m_executive_order_13963 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13963, 'trump', 'issued', true, TIMESTAMPTZ '2020-12-10T00:00:00Z', u,
       'Signed Executive Order 13963 on 2020-12-10. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13963 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-12-15T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13963 document record, 85 FR 81331',
             'https://www.federalregister.gov/documents/2020/12/15/2020-27739/providing-an-order-of-succession-within-the-department-of-defense',
             'Signed December 10, 2020 and published December 15, 2020 at 85 FR 81331. The register''s disposition record for this document reads: ''Revokes: EO 13533, March 1, 2010''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-12-15T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 8. Executive Order 13964 - Rebranding United States Foreign Assistance To Advance American Influence
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/12/15/2020-27740/rebranding-united-states-foreign-assistance-to-advance-american-influence';
  us := 'https://www.federalregister.gov/documents/2020/12/15/2020-27740/rebranding-united-states-foreign-assistance-to-advance-american-influence';

  SELECT id INTO m_executive_order_13964
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13964'
   LIMIT 1;

  IF m_executive_order_13964 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13964',
       'Rebranding United States Foreign Assistance To Advance American Influence',
       'Rebranding United States Foreign Assistance To Advance American Influence',
       'Signed 2020-12-10 and published at 85 FR 81333 on 2020-12-15. Directed the Secretary of State and USAID to set rules branding and marking U.S. foreign assistance as American aid with a single logo, so recipients know the aid comes from American taxpayers.',
       NULL, TIMESTAMPTZ '2020-12-10T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13964", "frCitation": "85 FR 81333", "frDocumentNumber": "2020-27740"}'::jsonb)
    RETURNING id INTO m_executive_order_13964;
  END IF;

  IF m_executive_order_13964 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13964, 'trump', 'issued', true, TIMESTAMPTZ '2020-12-10T00:00:00Z', u,
       'Signed Executive Order 13964 on 2020-12-10. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13964 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-12-15T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13964 document record, 85 FR 81333',
             'https://www.federalregister.gov/documents/2020/12/15/2020-27740/rebranding-united-states-foreign-assistance-to-advance-american-influence',
             'Signed December 10, 2020 and published December 15, 2020 at 85 FR 81333. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-12-15T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-05-14T00:00:00Z',
             'Executive Order 14029 of May 14, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13964 document record, disposition notes',
             'https://www.federalregister.gov/documents/2020/12/15/2020-27740/rebranding-united-states-foreign-assistance-to-advance-american-influence',
             'The disposition note on the register''s own record for this document reads: ''Revoked by: EO 14029, May 14, 2021''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-05-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 9. Executive Order 13965 - Providing for the Closing of Executive Departments and Agencies of the Federal Government on December 24, 2020
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/12/16/2020-27807/providing-for-the-closing-of-executive-departments-and-agencies-of-the-federal-government-on';
  us := 'https://www.federalregister.gov/documents/2020/12/16/2020-27807/providing-for-the-closing-of-executive-departments-and-agencies-of-the-federal-government-on';

  SELECT id INTO m_executive_order_13965
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13965'
   LIMIT 1;

  IF m_executive_order_13965 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13965',
       'Providing for the Closing of Executive Departments and Agencies of the Federal Government on December 24, 2020',
       'Providing for the Closing of Executive Departments and Agencies of the Federal Government on December 24, 2020',
       'Signed 2020-12-11 and published at 85 FR 81337 on 2020-12-16. Closed federal executive departments and agencies on December 24, 2020, the day before Christmas, and excused employees from duty except where offices had to stay open.',
       NULL, TIMESTAMPTZ '2020-12-11T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13965", "frCitation": "85 FR 81337", "frDocumentNumber": "2020-27807"}'::jsonb)
    RETURNING id INTO m_executive_order_13965;
  END IF;

  IF m_executive_order_13965 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13965, 'trump', 'issued', true, TIMESTAMPTZ '2020-12-11T00:00:00Z', u,
       'Signed Executive Order 13965 on 2020-12-11. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13965 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-12-16T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13965 document record, 85 FR 81337',
             'https://www.federalregister.gov/documents/2020/12/16/2020-27807/providing-for-the-closing-of-executive-departments-and-agencies-of-the-federal-government-on',
             'Signed December 11, 2020 and published December 16, 2020 at 85 FR 81337. The register''s disposition record for this document reads: ''See: EO 11582, February 11, 1971''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-12-16T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 10. Executive Order 13966 - Increasing Economic and Geographic Mobility
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/12/17/2020-27948/increasing-economic-and-geographic-mobility';
  us := 'https://www.federalregister.gov/documents/2020/12/17/2020-27948/increasing-economic-and-geographic-mobility';

  SELECT id INTO m_executive_order_13966
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13966'
   LIMIT 1;

  IF m_executive_order_13966 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13966',
       'Increasing Economic and Geographic Mobility',
       'Increasing Economic and Geographic Mobility',
       'Signed 2020-12-14 and published at 85 FR 81777 on 2020-12-17. Set a federal policy supporting occupational licensing reform to increase economic and geographic mobility, and directed agencies to review their rules and recommend ways to reward states that adopt less restrictive licensing.',
       NULL, TIMESTAMPTZ '2020-12-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13966", "frCitation": "85 FR 81777", "frDocumentNumber": "2020-27948"}'::jsonb)
    RETURNING id INTO m_executive_order_13966;
  END IF;

  IF m_executive_order_13966 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13966 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13966, 'gov_regulation', true, 'yea_supports',
         'Section 1 states: ''it is the policy of the United States Government to support occupational regulation reform throughout the Nation''. Its principles call for licensing criteria ''least restrictive to competition sufficient to protect consumers from significant and demonstrable harm'' and for states to license people who already hold a license in good standing from another state.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13966 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13966, 'econ_workers', false, 'yea_supports',
         'Section 1 says the purpose ''is to reduce the burden of occupational regulations in order to promote the free practice of commerce, lower consumer costs, and increase economic and geographic mobility'', and notes that licensing rules ''reduce worker mobility, disproportionately harm low-income Americans''. Principle 4 encourages people with criminal records to seek a preliminary licensing decision.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13966 AND issue_key = 'military_pay_families') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13966, 'military_pay_families', false, 'yea_supports',
         'Principle 6 states: ''Accommodations should be made for any applicant for an occupational license who is the spouse of an active duty member of the uniformed services and who is relocating with the member due to the member''s official permanent change of station orders.'' The order encourages states rather than requiring them.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13966, 'trump', 'issued', true, TIMESTAMPTZ '2020-12-14T00:00:00Z', u,
       'Signed Executive Order 13966 on 2020-12-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13966 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-12-17T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13966 document record, 85 FR 81777',
             'https://www.federalregister.gov/documents/2020/12/17/2020-27948/increasing-economic-and-geographic-mobility',
             'Signed December 14, 2020 and published December 17, 2020 at 85 FR 81777. The register''s disposition record for this document reads: ''See: EO 13777, February 24, 2017''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-12-17T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 11. Executive Order 13967 - Promoting Beautiful Federal Civic Architecture
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/12/23/2020-28605/promoting-beautiful-federal-civic-architecture';
  us := 'https://www.federalregister.gov/documents/2020/12/23/2020-28605/promoting-beautiful-federal-civic-architecture';

  SELECT id INTO m_executive_order_13967
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13967'
   LIMIT 1;

  IF m_executive_order_13967 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13967',
       'Promoting Beautiful Federal Civic Architecture',
       'Promoting Beautiful Federal Civic Architecture',
       'Signed 2020-12-18 and published at 85 FR 83739 on 2020-12-23. Made traditional and classical architecture the preferred style for federal public buildings and the default in the District of Columbia, and created the President''s Council on Improving Federal Civic Architecture.',
       NULL, TIMESTAMPTZ '2020-12-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13967", "frCitation": "85 FR 83739", "frDocumentNumber": "2020-28605"}'::jsonb)
    RETURNING id INTO m_executive_order_13967;
  END IF;

  IF m_executive_order_13967 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13967 AND issue_key = 'civics_education') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13967, 'civics_education', true, 'yea_supports',
         'Section 2(a) states that architecture, ''with particular regard for traditional and classical architecture'', that uplifts public spaces is the preferred architecture for applicable federal public buildings, and that ''In the District of Columbia, classical architecture shall be the preferred and default architecture''. Section 1 describes the Founders'' use of classical architecture to remind citizens of their rights and responsibilities.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13967, 'trump', 'issued', true, TIMESTAMPTZ '2020-12-18T00:00:00Z', u,
       'Signed Executive Order 13967 on 2020-12-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13967 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-12-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13967 document record, 85 FR 83739',
             'https://www.federalregister.gov/documents/2020/12/23/2020-28605/promoting-beautiful-federal-civic-architecture',
             'Signed December 18, 2020 and published December 23, 2020 at 85 FR 83739. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-12-23T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-02-24T00:00:00Z',
             'Executive Order 14018 of February 24, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13967 document record, disposition notes',
             'https://www.federalregister.gov/documents/2020/12/23/2020-28605/promoting-beautiful-federal-civic-architecture',
             'The disposition note on the register''s own record for this document reads: ''Revoked by: EO 14018, February 24, 2021''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-02-24T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 12. Executive Order 13968 - Promoting Redemption of Savings Bonds
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2020/12/23/2020-28606/promoting-redemption-of-savings-bonds';
  us := 'https://www.federalregister.gov/documents/2020/12/23/2020-28606/promoting-redemption-of-savings-bonds';

  SELECT id INTO m_executive_order_13968
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13968'
   LIMIT 1;

  IF m_executive_order_13968 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13968',
       'Promoting Redemption of Savings Bonds',
       'Promoting Redemption of Savings Bonds',
       'Signed 2020-12-18 and published at 85 FR 83745 on 2020-12-23. Directed the Treasury to digitize records of matured unredeemed savings bonds and add them to the Treasury Hunt tool so owners could find and redeem bonds worth about $27 billion.',
       NULL, TIMESTAMPTZ '2020-12-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13968", "frCitation": "85 FR 83745", "frDocumentNumber": "2020-28606"}'::jsonb)
    RETURNING id INTO m_executive_order_13968;
  END IF;

  IF m_executive_order_13968 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13968, 'trump', 'issued', true, TIMESTAMPTZ '2020-12-18T00:00:00Z', u,
       'Signed Executive Order 13968 on 2020-12-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13968 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2020-12-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13968 document record, 85 FR 83745',
             'https://www.federalregister.gov/documents/2020/12/23/2020-28606/promoting-redemption-of-savings-bonds',
             'Signed December 18, 2020 and published December 23, 2020 at 85 FR 83745. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2020-12-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 13. Executive Order 13970 - Adjustments of Certain Rates of Pay
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2021/01/06/2021-00040/adjustments-of-certain-rates-of-pay';
  us := 'https://www.federalregister.gov/documents/2021/01/06/2021-00040/adjustments-of-certain-rates-of-pay';

  SELECT id INTO m_executive_order_13970
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13970'
   LIMIT 1;

  IF m_executive_order_13970 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13970',
       'Adjustments of Certain Rates of Pay',
       'Adjustments of Certain Rates of Pay',
       'Signed 2020-12-31 and published at 86 FR 421 on 2021-01-06. Set the 2021 pay schedules for federal civilian employees, senior executives, executive schedule officials, the uniformed services and other federal positions, superseding Executive Order 13901.',
       NULL, TIMESTAMPTZ '2020-12-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13970", "frCitation": "86 FR 421", "frDocumentNumber": "2021-00040"}'::jsonb)
    RETURNING id INTO m_executive_order_13970;
  END IF;

  IF m_executive_order_13970 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13970, 'trump', 'issued', true, TIMESTAMPTZ '2020-12-31T00:00:00Z', u,
       'Signed Executive Order 13970 on 2020-12-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13970 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-06T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13970 document record, 86 FR 421',
             'https://www.federalregister.gov/documents/2021/01/06/2021-00040/adjustments-of-certain-rates-of-pay',
             'Signed December 31, 2020 and published January 6, 2021 at 86 FR 421. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2021-01-06T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2021-12-22T00:00:00Z',
             'Executive Order 14061 of December 22, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13970 document record, disposition notes',
             'https://www.federalregister.gov/documents/2021/01/06/2021-00040/adjustments-of-certain-rates-of-pay',
             'The disposition note on the register''s own record for this document reads: ''Supersedes: EO 13901, December 26, 2019'' and ''Superseded by: EO 14061, December 22, 2021''. The pay schedules it set were replaced by the next annual pay order, so it no longer stands as the operative instrument. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2021-12-22T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 14. Executive Order 13972 - Promoting Small Modular Reactors for National Defense and Space Exploration
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2021/01/14/2021-01013/promoting-small-modular-reactors-for-national-defense-and-space-exploration';
  us := 'https://www.federalregister.gov/documents/2021/01/14/2021-01013/promoting-small-modular-reactors-for-national-defense-and-space-exploration';

  SELECT id INTO m_executive_order_13972
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13972'
   LIMIT 1;

  IF m_executive_order_13972 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13972',
       'Promoting Small Modular Reactors for National Defense and Space Exploration',
       'Promoting Small Modular Reactors for National Defense and Space Exploration',
       'Signed 2021-01-05 and published at 86 FR 3727 on 2021-01-14. Promoted small modular and micro nuclear reactors for defense installations and space exploration, ordered a micro-reactor demonstration at a military base, and directed work on a domestic advanced nuclear fuel supply.',
       NULL, TIMESTAMPTZ '2021-01-05T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13972", "frCitation": "86 FR 3727", "frDocumentNumber": "2021-01013"}'::jsonb)
    RETURNING id INTO m_executive_order_13972;
  END IF;

  IF m_executive_order_13972 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13972 AND issue_key = 'nuclear_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13972, 'nuclear_power', true, 'yea_supports',
         'Section 2 states the policy ''to promote advanced reactor technologies, including small modular reactors''. Section 3(a) directs the Secretary of Defense to plan a demonstration of ''a Nuclear Regulatory Commission-licensed micro-reactor at a domestic military installation'', and section 6(b) directs the Secretary of Energy to complete a demonstration of U.S.-origin enrichment technology for high-assay low-enriched uranium.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13972 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13972, 'strong_defense', false, 'yea_supports',
         'Section 3(b) names defense considerations such as ''the ability to provide resilient, independent energy delivery to installations in the event that connections to an electrical grid are compromised''. Section 4(b) directs analysis of military uses for space nuclear power and propulsion and a transportable micro-reactor prototype.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13972 AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13972, 'energy_production', false, 'yea_supports',
         'Section 1 says the purpose includes taking ''an important additional step to revitalize the United States nuclear energy sector'', and section 6(b) directs the Secretary of Energy to ''develop a plan to promote successful transition of this technology to the private sector for commercial adoption''.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13972, 'trump', 'issued', true, TIMESTAMPTZ '2021-01-05T00:00:00Z', u,
       'Signed Executive Order 13972 on 2021-01-05. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13972 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13972 document record, 86 FR 3727',
             'https://www.federalregister.gov/documents/2021/01/14/2021-01013/promoting-small-modular-reactors-for-national-defense-and-space-exploration',
             'Signed January 5, 2021 and published January 14, 2021 at 86 FR 3727. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2021-01-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 15. Executive Order 13973 - Providing an Order of Succession Within the Environmental Protection Agency
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2021/01/15/2021-01094/providing-an-order-of-succession-within-the-environmental-protection-agency';
  us := 'https://www.federalregister.gov/documents/2021/01/15/2021-01094/providing-an-order-of-succession-within-the-environmental-protection-agency';

  SELECT id INTO m_executive_order_13973
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13973'
   LIMIT 1;

  IF m_executive_order_13973 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13973',
       'Providing an Order of Succession Within the Environmental Protection Agency',
       'Providing an Order of Succession Within the Environmental Protection Agency',
       'Signed 2021-01-08 and published at 86 FR 3733 on 2021-01-15. Set the order of EPA officials who would act as Administrator if the Administrator and Deputy Administrator could not serve, revoking Executive Order 13763.',
       NULL, TIMESTAMPTZ '2021-01-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13973", "frCitation": "86 FR 3733", "frDocumentNumber": "2021-01094"}'::jsonb)
    RETURNING id INTO m_executive_order_13973;
  END IF;

  IF m_executive_order_13973 IS NOT NULL THEN
    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13973, 'trump', 'issued', true, TIMESTAMPTZ '2021-01-08T00:00:00Z', u,
       'Signed Executive Order 13973 on 2021-01-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13973 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-15T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13973 document record, 86 FR 3733',
             'https://www.federalregister.gov/documents/2021/01/15/2021-01094/providing-an-order-of-succession-within-the-environmental-protection-agency',
             'Signed January 8, 2021 and published January 15, 2021 at 86 FR 3733. The register''s disposition record for this document reads: ''Revokes: EO 13763, January 13, 2017''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2021-01-15T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 16. Executive Order 13974 - Amending Executive Order 13959--Addressing the Threat From Securities Investments That Finance Communist Chinese Military Companies
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2021/01/19/2021-01228/amending-executive-order-13959--addressing-the-threat-from-securities-investments-that-finance';
  us := 'https://www.federalregister.gov/documents/2021/01/19/2021-01228/amending-executive-order-13959--addressing-the-threat-from-securities-investments-that-finance';

  SELECT id INTO m_executive_order_13974
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13974'
   LIMIT 1;

  IF m_executive_order_13974 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13974',
       'Amending Executive Order 13959--Addressing the Threat From Securities Investments That Finance Communist Chinese Military Companies',
       'Amending Executive Order 13959--Addressing the Threat From Securities Investments That Finance Communist Chinese Military Companies',
       'Signed 2021-01-13 and published at 86 FR 4875 on 2021-01-19. Amended Executive Order 13959 to prohibit U.S. persons from holding securities of Communist Chinese military companies after the divestment period and to clarify which companies and subsidiaries are covered.',
       NULL, TIMESTAMPTZ '2021-01-13T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13974", "frCitation": "86 FR 4875", "frDocumentNumber": "2021-01228"}'::jsonb)
    RETURNING id INTO m_executive_order_13974;
  END IF;

  IF m_executive_order_13974 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13974 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13974, 'china_policy', true, 'yea_supports',
         'Section 1 amends Executive Order 13959 to add: ''Effective at 11:59 p.m. eastern standard time on November 11, 2021, possession of any such securities by a United States person is prohibited.'' Section 2 revises the definition of Communist Chinese military company to cover listed subsidiaries and companies operating in the United States.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13974, 'trump', 'issued', true, TIMESTAMPTZ '2021-01-13T00:00:00Z', u,
       'Signed Executive Order 13974 on 2021-01-13. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13974 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-19T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13974 document record, 86 FR 4875',
             'https://www.federalregister.gov/documents/2021/01/19/2021-01228/amending-executive-order-13959--addressing-the-threat-from-securities-investments-that-finance',
             'Signed January 13, 2021 and published January 19, 2021 at 86 FR 4875. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2021-01-19T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-06-03T00:00:00Z',
             'Executive Order 14032 of June 3, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13974 document record, disposition notes',
             'https://www.federalregister.gov/documents/2021/01/19/2021-01228/amending-executive-order-13959--addressing-the-threat-from-securities-investments-that-finance',
             'The disposition note on the register''s own record for this document reads: ''Amends: EO 13959, November 12, 2020'', ''Revoked by: EO 14032, June 3, 2021'' and ''See: Notice of November 3, 2026 (91 FR 69953)''. Section 4 of Executive Order 14032 states: ''Executive Order 13974 is hereby revoked in its entirety.'' The investment restrictions themselves were replaced and broadened by Executive Order 14032 rather than ended. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-06-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 17. Executive Order 13975 - Encouraging Buy American Policies for the United States Postal Service
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2021/01/21/2021-01469/encouraging-buy-american-policies-for-the-united-states-postal-service';
  us := 'https://www.federalregister.gov/documents/2021/01/21/2021-01469/encouraging-buy-american-policies-for-the-united-states-postal-service';

  SELECT id INTO m_executive_order_13975
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13975'
   LIMIT 1;

  IF m_executive_order_13975 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13975',
       'Encouraging Buy American Policies for the United States Postal Service',
       'Encouraging Buy American Policies for the United States Postal Service',
       'Signed 2021-01-14 and published at 86 FR 6547 on 2021-01-21. Encouraged the U.S. Postal Service to strengthen its Buy American purchasing preferences to match the stronger domestic preference rules ordered for federal agencies.',
       NULL, TIMESTAMPTZ '2021-01-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13975", "frCitation": "86 FR 6547", "frDocumentNumber": "2021-01469"}'::jsonb)
    RETURNING id INTO m_executive_order_13975;
  END IF;

  IF m_executive_order_13975 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13975 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13975, 'econ_trade', true, 'yea_supports',
         'Section 3(b) says that to ''further promote my Administration''s Buy American policy goals, USPS is encouraged to consider similar changes to its Buy American domestic procurement preferences''. Section 4 encourages the Postmaster General to amend Postal Service purchasing rules to match federal price differentials and foreign origin rules.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13975 AND issue_key = 'postal_service') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13975, 'postal_service', false, 'yea_supports',
         'Section 4 encourages the United States Postmaster General to consider amendments to the Postal Service Supplying Principles and Practices so they conform with Federal Acquisition Regulation provisions on Buy American preferences.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13975, 'trump', 'issued', true, TIMESTAMPTZ '2021-01-14T00:00:00Z', u,
       'Signed Executive Order 13975 on 2021-01-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13975 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-21T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13975 document record, 86 FR 6547',
             'https://www.federalregister.gov/documents/2021/01/21/2021-01469/encouraging-buy-american-policies-for-the-united-states-postal-service',
             'Signed January 14, 2021 and published January 21, 2021 at 86 FR 6547. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2021-01-21T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-01-25T00:00:00Z',
             'Executive Order 14006 of January 25, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13975 document record, disposition notes',
             'https://www.federalregister.gov/documents/2021/01/21/2021-01469/encouraging-buy-american-policies-for-the-united-states-postal-service',
             'The disposition note on the register''s own record for this document reads: ''See: EO 13788, April 18, 2017; EO 13858, January 31, 2019; EO 13881, July 15, 2019'' and ''Revoked by: EO 14006, January 25, 2021''. The register dates the revocation January 25, 2021, and Executive Order 14006 is dated January 26, 2021, so this row uses the date the register records. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-01-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 18. Executive Order 13976 - Establishing the Wildland Fire Management Policy Committee
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2021/01/21/2021-01476/establishing-the-wildland-fire-management-policy-committee';
  us := 'https://www.federalregister.gov/documents/2021/01/21/2021-01476/establishing-the-wildland-fire-management-policy-committee';

  SELECT id INTO m_executive_order_13976
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13976'
   LIMIT 1;

  IF m_executive_order_13976 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13976',
       'Establishing the Wildland Fire Management Policy Committee',
       'Establishing the Wildland Fire Management Policy Committee',
       'Signed 2021-01-14 and published at 86 FR 6549 on 2021-01-21. Established an interagency Wildland Fire Management Policy Committee to coordinate federal wildfire policy on hazardous fuels, suppression, post-fire rehabilitation and firefighter workforce.',
       NULL, TIMESTAMPTZ '2021-01-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13976", "frCitation": "86 FR 6549", "frDocumentNumber": "2021-01476"}'::jsonb)
    RETURNING id INTO m_executive_order_13976;
  END IF;

  IF m_executive_order_13976 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13976 AND issue_key = 'disaster_resilience') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13976, 'disaster_resilience', true, 'yea_supports',
         'Section 3 establishes the interagency Wildland Fire Management Policy Committee known as the Wildland Fire Subcabinet. Section 5 directs it to write a strategic plan covering ''preparedness resources, initial attack response, extended attack and large-fire support, post-wildfire rehabilitation, and hazardous fuels'', and section 5(f) covers personnel policies for ''the year-round availability of a well-trained firefighting force''.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13976, 'trump', 'issued', true, TIMESTAMPTZ '2021-01-14T00:00:00Z', u,
       'Signed Executive Order 13976 on 2021-01-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13976 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-21T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13976 document record, 86 FR 6549',
             'https://www.federalregister.gov/documents/2021/01/21/2021-01476/establishing-the-wildland-fire-management-policy-committee',
             'Signed January 14, 2021 and published January 21, 2021 at 86 FR 6549. The register''s disposition record for this document reads: ''See: EO 13855, December 21, 2018''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2021-01-21T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 19. Executive Order 13977 - Protecting Law Enforcement Officers, Judges, Prosecutors, and Their Families
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2021/01/22/2021-01635/protecting-law-enforcement-officers-judges-prosecutors-and-their-families';
  us := 'https://www.federalregister.gov/documents/2021/01/22/2021-01635/protecting-law-enforcement-officers-judges-prosecutors-and-their-families';

  SELECT id INTO m_executive_order_13977
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13977'
   LIMIT 1;

  IF m_executive_order_13977 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13977',
       'Protecting Law Enforcement Officers, Judges, Prosecutors, and Their Families',
       'Protecting Law Enforcement Officers, Judges, Prosecutors, and Their Families',
       'Signed 2021-01-18 and published at 86 FR 6803 on 2021-01-22. Directed agencies to ease concealed carry for federal law enforcement officers, allow threatened federal prosecutors to carry firearms, prioritize prosecuting violence against officers, judges and prosecutors, and propose legislation increasing penalties for such violence.',
       NULL, TIMESTAMPTZ '2021-01-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13977", "frCitation": "86 FR 6803", "frDocumentNumber": "2021-01635"}'::jsonb)
    RETURNING id INTO m_executive_order_13977;
  END IF;

  IF m_executive_order_13977 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13977 AND issue_key = 'back_police') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13977, 'back_police', true, 'yea_supports',
         'Section 2(a) makes it policy ''to remove any undue obstacle preventing current or retired Federal law enforcement officers from carrying a concealed firearm as allowed under the Law Enforcement Officers Safety Act of 2004''. Section 3 directs a rule granting federal prosecutors special deputation to carry firearms when they or their families face risk, and section 4(b) directs the Attorney General to ''prioritize the investigation and prosecution of Federal crimes involving actual or threatened violence against judges, prosecutors, or law enforcement officers or their family members''.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13977 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13977, 'tough_on_crime', false, 'yea_supports',
         'Section 5 directs the Attorney General to propose legislation that would ''increase penalties for threatened and actual violence against Federal judges, prosecutors, and law enforcement officers and their families''.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13977, 'trump', 'issued', true, TIMESTAMPTZ '2021-01-18T00:00:00Z', u,
       'Signed Executive Order 13977 on 2021-01-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13977 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-22T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13977 document record, 86 FR 6803',
             'https://www.federalregister.gov/documents/2021/01/22/2021-01635/protecting-law-enforcement-officers-judges-prosecutors-and-their-families',
             'Signed January 18, 2021 and published January 22, 2021 at 86 FR 6803. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2021-01-22T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 20. Executive Order 13978 - Building the National Garden of American Heroes
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2021/01/22/2021-01643/building-the-national-garden-of-american-heroes';
  us := 'https://www.federalregister.gov/documents/2021/01/22/2021-01643/building-the-national-garden-of-american-heroes';

  SELECT id INTO m_executive_order_13978
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13978'
   LIMIT 1;

  IF m_executive_order_13978 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13978',
       'Building the National Garden of American Heroes',
       'Building the National Garden of American Heroes',
       'Signed 2021-01-18 and published at 86 FR 6809 on 2021-01-22. Amended Executive Order 13934 to move forward with the National Garden of American Heroes, listing the Americans to be honored with statues and directing the Interior Secretary to select a site and proceed with construction.',
       NULL, TIMESTAMPTZ '2021-01-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13978", "frCitation": "86 FR 6809", "frDocumentNumber": "2021-01643"}'::jsonb)
    RETURNING id INTO m_executive_order_13978;
  END IF;

  IF m_executive_order_13978 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13978 AND issue_key = 'civics_education') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13978, 'civics_education', true, 'yea_supports',
         'Section 1 says this order revises Executive Order 13934, which made it policy to establish the National Garden of American Heroes. Section 3 lists the individuals whose statues the Garden should include, and section 4 amends Executive Order 13934 so the Interior Secretary ''shall identify a site suitable for the establishment of the National Garden'' and ''proceed with construction''.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13978, 'trump', 'issued', true, TIMESTAMPTZ '2021-01-18T00:00:00Z', u,
       'Signed Executive Order 13978 on 2021-01-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13978 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-22T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13978 document record, 86 FR 6809',
             'https://www.federalregister.gov/documents/2021/01/22/2021-01643/building-the-national-garden-of-american-heroes',
             'Signed January 18, 2021 and published January 22, 2021 at 86 FR 6809. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2021-01-22T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-05-14T00:00:00Z',
             'Executive Order 14029 of May 14, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13978 document record, disposition notes',
             'https://www.federalregister.gov/documents/2021/01/22/2021-01643/building-the-national-garden-of-american-heroes',
             'The disposition note on the register''s own record for this document includes: ''Revoked by: EO 14029, May 14, 2021''. The order no longer stood from that date until the reinstatement recorded in the next row. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-05-14T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-29T00:00:00Z',
             'Executive Order 14189 of January 29, 2025, which reinstated it',
             'Federal Register — Executive Order 13978 document record, disposition notes',
             'https://www.federalregister.gov/documents/2021/01/22/2021-01643/building-the-national-garden-of-american-heroes',
             'The disposition note on the register''s own record for this document reads: ''Amends: EO 13934, July 3, 2020 / Revoked by: EO 14029, May 14, 2021 / Reinstated by: EO 14189, January 29, 2025''. Executive Order 14189, signed January 29, 2025 and published February 3, 2025, reinstated this order, so it stands again. Reinstatement by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-01-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 21. Executive Order 13979 - Ensuring Democratic Accountability in Agency Rulemaking
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2021/01/22/2021-01644/ensuring-democratic-accountability-in-agency-rulemaking';
  us := 'https://www.federalregister.gov/documents/2021/01/22/2021-01644/ensuring-democratic-accountability-in-agency-rulemaking';

  SELECT id INTO m_executive_order_13979
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13979'
   LIMIT 1;

  IF m_executive_order_13979 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13979',
       'Ensuring Democratic Accountability in Agency Rulemaking',
       'Ensuring Democratic Accountability in Agency Rulemaking',
       'Signed 2021-01-18 and published at 86 FR 6813 on 2021-01-22. Required federal agency rules to be signed and initiated by senior presidential appointees rather than career officials, and directed agencies to review past significant rules for who issued them.',
       NULL, TIMESTAMPTZ '2021-01-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13979", "frCitation": "86 FR 6813", "frDocumentNumber": "2021-01644"}'::jsonb)
    RETURNING id INTO m_executive_order_13979;
  END IF;

  IF m_executive_order_13979 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13979 AND issue_key = 'checks_balances') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13979, 'checks_balances', true, 'yea_supports',
         'Section 1 says some agencies allowed ''career officials to authorize, approve, and serve as the final word on regulations'', which ''undermines the power of the American people to choose who governs them''. Section 2(a) requires that agency rules ''must be signed by a senior appointee'' and that ''only senior appointees may initiate the rulemaking process''.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13979, 'trump', 'issued', true, TIMESTAMPTZ '2021-01-18T00:00:00Z', u,
       'Signed Executive Order 13979 on 2021-01-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13979 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-22T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13979 document record, 86 FR 6813',
             'https://www.federalregister.gov/documents/2021/01/22/2021-01644/ensuring-democratic-accountability-in-agency-rulemaking',
             'Signed January 18, 2021 and published January 22, 2021 at 86 FR 6813. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2021-01-22T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-02-24T00:00:00Z',
             'Executive Order 14018 of February 24, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13979 document record, disposition notes',
             'https://www.federalregister.gov/documents/2021/01/22/2021-01644/ensuring-democratic-accountability-in-agency-rulemaking',
             'The disposition note on the register''s own record for this document reads: ''See: EO 12866, September 30, 1993; Revoked by: EO 14018, February 24, 2021''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-02-24T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 22. Executive Order 13980 - Protecting Americans From Overcriminalization Through Regulatory Reform
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2021/01/22/2021-01645/protecting-americans-from-overcriminalization-through-regulatory-reform';
  us := 'https://www.federalregister.gov/documents/2021/01/22/2021-01645/protecting-americans-from-overcriminalization-through-regulatory-reform';

  SELECT id INTO m_executive_order_13980
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13980'
   LIMIT 1;

  IF m_executive_order_13980 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13980',
       'Protecting Americans From Overcriminalization Through Regulatory Reform',
       'Protecting Americans From Overcriminalization Through Regulatory Reform',
       'Signed 2021-01-18 and published at 86 FR 6817 on 2021-01-22. Directed agencies to state in new rules whether violations carry criminal penalties and what intent is required, and to favor administrative or civil enforcement over criminal prosecution for unintentional regulatory violations.',
       NULL, TIMESTAMPTZ '2021-01-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13980", "frCitation": "86 FR 6817", "frDocumentNumber": "2021-01645"}'::jsonb)
    RETURNING id INTO m_executive_order_13980;
  END IF;

  IF m_executive_order_13980 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13980 AND issue_key = 'justice_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13980, 'justice_reform', true, 'yea_supports',
         'Section 2(b) says that where appropriate ''agencies should consider administrative or civil enforcement of strict liability regulatory offenses, rather than criminal enforcement''. Section 2(c) says criminal prosecution of regulatory offenses ''should focus on matters where a putative defendant had actual or constructive knowledge that conduct was prohibited''.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13980 AND issue_key = 'gov_transparency') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13980, 'gov_transparency', false, 'yea_supports',
         'Section 4(a) says notices of proposed rulemaking and final rules ''should include a statement that describes whether individuals who violate any of the prohibitions ... may be subject to criminal penalties'', and section 4(b) says the regulatory text should ''explicitly state a mens rea requirement''.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13980 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13980, 'gov_regulation', false, 'yea_supports',
         'Section 1 says the purpose ''is to alleviate regulatory burdens on Americans by ensuring that they have notice of potential criminal liability for violations of regulations''. Section 5(a) directs each agency to publish guidance ''describing its plan to administratively address regulatory offenses subject to potential criminal liability rather than refer those offenses to the Department of Justice for criminal enforcement''.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13980, 'trump', 'issued', true, TIMESTAMPTZ '2021-01-18T00:00:00Z', u,
       'Signed Executive Order 13980 on 2021-01-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13980 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-22T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13980 document record, 86 FR 6817',
             'https://www.federalregister.gov/documents/2021/01/22/2021-01645/protecting-americans-from-overcriminalization-through-regulatory-reform',
             'Signed January 18, 2021 and published January 22, 2021 at 86 FR 6817. In force as published on the register''s own disposition record until the later change recorded in the next row. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2021-01-22T00:00:00Z');
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2021-05-14T00:00:00Z',
             'Executive Order 14029 of May 14, 2021, signed by the succeeding President',
             'Federal Register — Executive Order 13980 document record, disposition notes',
             'https://www.federalregister.gov/documents/2021/01/22/2021-01645/protecting-americans-from-overcriminalization-through-regulatory-reform',
             'The disposition note on the register''s own record for this document reads: ''Revoked by: EO 14029, May 14, 2021''. The order no longer stands. Revocation by a later presidential order is a presidential act, so this row is not a statement about any challenge to the order and no court is claimed to have reached it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2021-05-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 23. Executive Order 13981 - Protecting the United States From Certain Unmanned Aircraft Systems
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2021/01/22/2021-01646/protecting-the-united-states-from-certain-unmanned-aircraft-systems';
  us := 'https://www.federalregister.gov/documents/2021/01/22/2021-01646/protecting-the-united-states-from-certain-unmanned-aircraft-systems';

  SELECT id INTO m_executive_order_13981
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13981'
   LIMIT 1;

  IF m_executive_order_13981 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13981',
       'Protecting the United States From Certain Unmanned Aircraft Systems',
       'Protecting the United States From Certain Unmanned Aircraft Systems',
       'Signed 2021-01-18 and published at 86 FR 6821 on 2021-01-22. Directed federal agencies to review their authority to stop buying or funding drones made by foreign adversaries, inventory such drones already in federal use, and prioritize replacing them with domestically produced drones.',
       NULL, TIMESTAMPTZ '2021-01-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13981", "frCitation": "86 FR 6821", "frDocumentNumber": "2021-01646"}'::jsonb)
    RETURNING id INTO m_executive_order_13981;
  END IF;

  IF m_executive_order_13981 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13981 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13981, 'strong_defense', true, 'yea_supports',
         'Section 1 states the policy ''to prevent the use of taxpayer dollars to procure UAS that present unacceptable risks and are manufactured by, or contain software or critical electronic components from, foreign adversaries, and to encourage the use of domestically produced UAS'', and says domestic production ''is critical for national defense and the security and strength of our defense industrial base''. Section 6(a) defines adversary country to include China, Russia, Iran and North Korea.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13981 AND issue_key = 'cybersecurity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13981, 'cybersecurity', false, 'yea_supports',
         'Section 1 says the use of drones ''manufactured and developed by foreign adversaries ... may allow this sensitive information to be accessed by or transferred to foreign adversaries''. Section 3 directs agencies to report such drones and the Director of National Intelligence to assess ''the security risks posed by the existing Federal UAS fleet''.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13981, 'trump', 'issued', true, TIMESTAMPTZ '2021-01-18T00:00:00Z', u,
       'Signed Executive Order 13981 on 2021-01-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13981 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-22T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13981 document record, 86 FR 6821',
             'https://www.federalregister.gov/documents/2021/01/22/2021-01646/protecting-the-united-states-from-certain-unmanned-aircraft-systems',
             'Signed January 18, 2021 and published January 22, 2021 at 86 FR 6821. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2021-01-22T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 24. Executive Order 13982 - Care of Veterans With Service in Uzbekistan
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2021/01/25/2021-01712/care-of-veterans-with-service-in-uzbekistan';
  us := 'https://www.federalregister.gov/documents/2021/01/25/2021-01712/care-of-veterans-with-service-in-uzbekistan';

  SELECT id INTO m_executive_order_13982
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13982'
   LIMIT 1;

  IF m_executive_order_13982 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13982',
       'Care of Veterans With Service in Uzbekistan',
       'Care of Veterans With Service in Uzbekistan',
       'Signed 2021-01-19 and published at 86 FR 6833 on 2021-01-25. Directed the VA Secretary to consider designating veterans who served in Uzbekistan from 2001 to 2005 as combat theater veterans, and ordered a Defense Department study of toxic exposure at the Karshi-Khanabad Air Base.',
       NULL, TIMESTAMPTZ '2021-01-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13982", "frCitation": "86 FR 6833", "frDocumentNumber": "2021-01712"}'::jsonb)
    RETURNING id INTO m_executive_order_13982;
  END IF;

  IF m_executive_order_13982 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13982 AND issue_key = 'veterans') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13982, 'veterans', true, 'yea_supports',
         'Section 1 directs the Secretary of Veterans Affairs to ''consider whether to designate veterans who served on active duty in Uzbekistan between October 1, 2001, and December 31, 2005, as veterans who served on active duty in a theater of combat operations''. Section 2 orders a study ''investigating toxic exposure by members of the Armed Forces deployed to the Karshi-Khanabad Air Base''.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13982, 'trump', 'issued', true, TIMESTAMPTZ '2021-01-19T00:00:00Z', u,
       'Signed Executive Order 13982 on 2021-01-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13982 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13982 document record, 86 FR 6833',
             'https://www.federalregister.gov/documents/2021/01/25/2021-01712/care-of-veterans-with-service-in-uzbekistan',
             'Signed January 19, 2021 and published January 25, 2021 at 86 FR 6833. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2021-01-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 25. Executive Order 13983 - Revocation of Executive Order 13770
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2021/01/25/2021-01713/revocation-of-executive-order-13770';
  us := 'https://www.federalregister.gov/documents/2021/01/25/2021-01713/revocation-of-executive-order-13770';

  SELECT id INTO m_executive_order_13983
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13983'
   LIMIT 1;

  IF m_executive_order_13983 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13983',
       'Revocation of Executive Order 13770',
       'Revocation of Executive Order 13770',
       'Signed 2021-01-19 and published at 86 FR 6835 on 2021-01-25. Revoked Executive Order 13770, the ethics pledge for executive branch appointees, effective at noon on January 20, 2021.',
       NULL, TIMESTAMPTZ '2021-01-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13983", "frCitation": "86 FR 6835", "frDocumentNumber": "2021-01713"}'::jsonb)
    RETURNING id INTO m_executive_order_13983;
  END IF;

  IF m_executive_order_13983 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13983 AND issue_key = 'lobbying_revolving_door') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13983, 'lobbying_revolving_door', true, 'yea_opposes',
         'Section 1 reads: ''Executive Order 13770 of January 28, 2017, Ethics Commitments by Executive Branch Appointees, is hereby revoked, effective at noon January 20, 2021.'' Executive Order 13770 required appointees to pledge not to lobby their former agency for five years after leaving and not to accept gifts from registered lobbyists.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13983, 'trump', 'issued', true, TIMESTAMPTZ '2021-01-19T00:00:00Z', u,
       'Signed Executive Order 13983 on 2021-01-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13983 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13983 document record, 86 FR 6835',
             'https://www.federalregister.gov/documents/2021/01/25/2021-01713/revocation-of-executive-order-13770',
             'Signed January 19, 2021 and published January 25, 2021 at 86 FR 6835. The register''s disposition record for this document reads: ''Revokes: EO 13770, January 28, 2017''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2021-01-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 26. Executive Order 13984 - Taking Additional Steps To Address the National Emergency With Respect to Significant Malicious Cyber- Enabled Activities
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2021/01/25/2021-01714/taking-additional-steps-to-address-the-national-emergency-with-respect-to-significant-malicious';
  us := 'https://www.federalregister.gov/documents/2021/01/25/2021-01714/taking-additional-steps-to-address-the-national-emergency-with-respect-to-significant-malicious';

  SELECT id INTO m_executive_order_13984
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 13984'
   LIMIT 1;

  IF m_executive_order_13984 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 13984',
       'Taking Additional Steps To Address the National Emergency With Respect to Significant Malicious Cyber- Enabled Activities',
       'Taking Additional Steps To Address the National Emergency With Respect to Significant Malicious Cyber- Enabled Activities',
       'Signed 2021-01-19 and published at 86 FR 6837 on 2021-01-25. Directed the Commerce Department to propose rules requiring U.S. cloud service providers to verify foreign customers'' identities and keep transaction records, and authorized limits on access by foreign actors linked to malicious cyber activity.',
       NULL, TIMESTAMPTZ '2021-01-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "13984", "frCitation": "86 FR 6837", "frDocumentNumber": "2021-01714"}'::jsonb)
    RETURNING id INTO m_executive_order_13984;
  END IF;

  IF m_executive_order_13984 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_13984 AND issue_key = 'cybersecurity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_13984, 'cybersecurity', true, 'yea_supports',
         'Section 1 directs the Secretary of Commerce to propose regulations ''that require United States IaaS providers to verify the identity of a foreign person that obtains an Account'' and to keep records. Section 2 authorizes special measures where a foreign jurisdiction or person is linked to malicious cyber-enabled activities. The order says foreign actors use U.S. cloud products ''in carrying out malicious cyber-enabled activities''.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_13984, 'trump', 'issued', true, TIMESTAMPTZ '2021-01-19T00:00:00Z', u,
       'Signed Executive Order 13984 on 2021-01-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_13984 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 13984 document record, 86 FR 6837',
             'https://www.federalregister.gov/documents/2021/01/25/2021-01714/taking-additional-steps-to-address-the-national-emergency-with-respect-to-significant-malicious',
             'Signed January 19, 2021 and published January 25, 2021 at 86 FR 6837. The register''s disposition record for this document reads: ''Amends: EO 13694, April 1, 2015 / See: EO 14144, January 16, 2025; EO 14306, June 6, 2025; Notice of March 24, 2026 (91 FR 15511)''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2021-01-25T00:00:00Z');
    END IF;
  END IF;
END $$
