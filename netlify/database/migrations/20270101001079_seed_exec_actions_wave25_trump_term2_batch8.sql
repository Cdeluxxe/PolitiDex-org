-- -----------------------------------------------------------------------------
-- Executive Enactment Record - wave 25: Trump-only record completion, batch 8.
--    Twenty-eight second-term executive orders of President Donald J. Trump not
--    previously on file, from Executive Order 14414 through Executive Order 14444, skipping those already on file.
-- -----------------------------------------------------------------------------
-- Rolls forward from seed waves 1 through 16 on main. Changes NO schema and edits
-- no applied migration: it inserts into vr_measures, vr_measure_issues,
-- vr_positions and vr_exec_action_status only, every insert is guarded, and
-- re-applying is a no-op.
--
-- Curated source of truth: db/exec-action-seed.json. scripts/test-exec-seed.mjs
-- reads every listed wave together and asserts that every citation, date and
-- issue key in that file appears in one of them.
--
-- This batch files the next chronological unseeded second-term executive orders.
-- Numbers, signing dates, publication dates, citations, URLs and disposition
-- notes are the Federal Register document records.
--
-- Numbers, signing dates, publication dates, citations, URLs and disposition
-- notes are the Federal Register document records. The two vetoes are read from
-- GPO BILLSTATUS for the 119th Congress and the Senate veto list.
--
-- Issue rows are guarded by NOT EXISTS on (measure_id, issue_key), as in waves
-- 15 and 16, because the unique index was widened to include support_meaning.
--
-- APPEND-ONLY
-- No UPDATE, no DELETE, no ALTER.
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  m_executive_order_14414                  integer;
  m_executive_order_14415                  integer;
  m_executive_order_14416                  integer;
  m_executive_order_14417                  integer;
  m_executive_order_14420                  integer;
  m_executive_order_14421                  integer;
  m_executive_order_14422                  integer;
  m_executive_order_14423                  integer;
  m_executive_order_14424                  integer;
  m_executive_order_14425                  integer;
  m_executive_order_14426                  integer;
  m_executive_order_14427                  integer;
  m_executive_order_14428                  integer;
  m_executive_order_14429                  integer;
  m_executive_order_14430                  integer;
  m_executive_order_14431                  integer;
  m_executive_order_14432                  integer;
  m_executive_order_14433                  integer;
  m_executive_order_14434                  integer;
  m_executive_order_14435                  integer;
  m_executive_order_14436                  integer;
  m_executive_order_14437                  integer;
  m_executive_order_14439                  integer;
  m_executive_order_14440                  integer;
  m_executive_order_14441                  integer;
  m_executive_order_14442                  integer;
  m_executive_order_14443                  integer;
  m_executive_order_14444                  integer;
  pos            integer;
  u              text;
  us             text;
BEGIN

  -- -----------------------------------------------------------------------------
  -- 1. Executive Order 14414 - Advancing Regenerative Agriculture and Strengthening American Farm Resilience
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/06/30/2026-13254/advancing-regenerative-agriculture-and-strengthening-american-farm-resilience';
  us := 'https://www.federalregister.gov/documents/2026/06/30/2026-13254/advancing-regenerative-agriculture-and-strengthening-american-farm-resilience';

  SELECT id INTO m_executive_order_14414
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14414'
   LIMIT 1;

  IF m_executive_order_14414 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14414',
       'Advancing Regenerative Agriculture and Strengthening American Farm Resilience',
       'Advancing Regenerative Agriculture and Strengthening American Farm Resilience',
       'Signed 2026-06-25 and published at 91 FR 39841 on 2026-06-30. Set a policy of putting more federal money into regenerative farming practices, research, and education, and told USDA to fully fund and look at expanding its Regenerative Pilot Program.',
       NULL, TIMESTAMPTZ '2026-06-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14414", "frCitation": "91 FR 39841", "frDocumentNumber": "2026-13254"}'::jsonb)
    RETURNING id INTO m_executive_order_14414;
  END IF;

  IF m_executive_order_14414 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14414 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14414, 'rural_ag', 85, true, 'yea_supports',
         'Section 1 makes it the policy of the United States to significantly increase Federal investment in regenerative agriculture practices, research, and education. Section 3(a) directs the Secretary of Agriculture to maximize the funding of the current Regenerative Pilot Program and evaluate ways to expand its reach, including through public-private partnerships.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14414 AND issue_key = 'pesticide_rules') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14414, 'pesticide_rules', 55, false, 'yea_supports',
         'Section 2(a) directs the EPA Administrator to prioritize registration actions for substances that can be used as alternatives to older active ingredients, while completing human health and ecological risk assessments as required by statute. Section 2(b) directs review of registered pre-harvest desiccation uses for alignment with safety and environmental standards, including accurate labeling. Section 2(c) directs a research framework for cumulative exposure across chemical classes in the food supply.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14414 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14414, 'gov_regulation', 35, false, 'yea_supports',
         'Section 1 states the policy of spurring private-sector innovation in farm modernization by reducing red tape and strengthening public-private partnerships.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14414, 'trump', 'issued', true, TIMESTAMPTZ '2026-06-25T00:00:00Z', u,
       'Signed Executive Order 14414 on 2026-06-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14414 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-06-30T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14414 document record, 91 FR 39841',
             'https://www.federalregister.gov/documents/2026/06/30/2026-13254/advancing-regenerative-agriculture-and-strengthening-american-farm-resilience',
             'Signed 2026-06-25 and published 2026-06-30 at 91 FR 39841. The register''s disposition record for this document reads: ''See: EO 14212, February 13, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-06-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 2. Executive Order 14415 - Securing America's Defense Supply Chains and Ensuring Domestic Acquisition of Critical Materials
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/07/23/2026-15003/securing-americas-defense-supply-chains-and-ensuring-domestic-acquisition-of-critical-materials';
  us := 'https://www.federalregister.gov/documents/2026/07/23/2026-15003/securing-americas-defense-supply-chains-and-ensuring-domestic-acquisition-of-critical-materials';

  SELECT id INTO m_executive_order_14415
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14415'
   LIMIT 1;

  IF m_executive_order_14415 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14415',
       'Securing America''s Defense Supply Chains and Ensuring Domestic Acquisition of Critical Materials',
       'Securing America''s Defense Supply Chains and Ensuring Domestic Acquisition of Critical Materials',
       'Signed 2026-07-20 and published at 91 FR 46693 on 2026-07-23. Cracked down on waivers that let defense contractors buy sensitive materials from adversary nations, and ordered contractors to trace defense supply chains back to raw materials and switch away from unreliable foreign suppliers.',
       NULL, TIMESTAMPTZ '2026-07-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14415", "frCitation": "91 FR 46693", "frDocumentNumber": "2026-15003"}'::jsonb)
    RETURNING id INTO m_executive_order_14415;
  END IF;

  IF m_executive_order_14415 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14415 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14415, 'strong_defense', 90, true, 'yea_supports',
         'Section 2(a) directs that on January 1, 2027, the Secretary of War and the military departments cease issuing waivers under 10 U.S.C. 4872(c)(1) except under a formal mitigation plan. Section 3 requires contractors to map critical supply chains and submit an indentured Bill of Materials. Section 4 requires contractors relying on unreliable foreign suppliers to qualify and use alternative sources.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14415 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14415, 'econ_trade', 50, false, 'yea_supports',
         'Section 1 states the policy that finished military equipment and the critical materials and components needed to manufacture, maintain, sustain, and repair it are sourced domestically or from allied nations.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14415, 'trump', 'issued', true, TIMESTAMPTZ '2026-07-20T00:00:00Z', u,
       'Signed Executive Order 14415 on 2026-07-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14415 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-07-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14415 document record, 91 FR 46693',
             'https://www.federalregister.gov/documents/2026/07/23/2026-15003/securing-americas-defense-supply-chains-and-ensuring-domestic-acquisition-of-critical-materials',
             'Signed 2026-07-20 and published 2026-07-23 at 91 FR 46693. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-07-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 3. Executive Order 14416 - Restoring Trust in the Smithsonian Institution
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/07/29/2026-15357/restoring-trust-in-the-smithsonian-institution';
  us := 'https://www.federalregister.gov/documents/2026/07/29/2026-15357/restoring-trust-in-the-smithsonian-institution';

  SELECT id INTO m_executive_order_14416
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14416'
   LIMIT 1;

  IF m_executive_order_14416 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14416',
       'Restoring Trust in the Smithsonian Institution',
       'Restoring Trust in the Smithsonian Institution',
       'Signed 2026-07-24 and published at 91 FR 47925 on 2026-07-29. Directed officials to use available tools to address a Domestic Policy Council report criticizing how the Smithsonian''s National Museum of American History presents American history, and ordered signs outside the museum telling visitors the exhibits should be renovated.',
       NULL, TIMESTAMPTZ '2026-07-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14416", "frCitation": "91 FR 47925", "frDocumentNumber": "2026-15357"}'::jsonb)
    RETURNING id INTO m_executive_order_14416;
  END IF;

  IF m_executive_order_14416 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14416 AND issue_key = 'civics_education') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14416, 'civics_education', 80, true, 'yea_supports',
         'Section 1 cites the Domestic Policy Council report on the National Museum of American History and sets the policy of restoring trust in the Smithsonian. Section 2 directs named officials to use available authorities to encourage correction of the issues in the report. Section 3 directs temporary signage and exhibits on National Park Service walkways informing visitors of the report and that exhibits should be renovated.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14416 AND issue_key = 'end_dei') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14416, 'end_dei', 45, false, 'yea_supports',
         'Section 1 says the report demonstrates that Smithsonian leadership views American history as a prime tool to advance ideas of social justice and the radical transformation of society, and sets the policy of addressing the issues identified in the report.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14416, 'trump', 'issued', true, TIMESTAMPTZ '2026-07-24T00:00:00Z', u,
       'Signed Executive Order 14416 on 2026-07-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14416 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-07-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14416 document record, 91 FR 47925',
             'https://www.federalregister.gov/documents/2026/07/29/2026-15357/restoring-trust-in-the-smithsonian-institution',
             'Signed 2026-07-24 and published 2026-07-29 at 91 FR 47925. The register''s disposition record for this document reads: ''See: EO 14253, March 27, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-07-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 4. Executive Order 14417 - Establishing the President's Military Spouse Commission
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/08/06/2026-16125/establishing-the-presidents-military-spouse-commission';
  us := 'https://www.federalregister.gov/documents/2026/08/06/2026-16125/establishing-the-presidents-military-spouse-commission';

  SELECT id INTO m_executive_order_14417
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14417'
   LIMIT 1;

  IF m_executive_order_14417 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14417',
       'Establishing the President''s Military Spouse Commission',
       'Establishing the President''s Military Spouse Commission',
       'Signed 2026-08-03 and published at 91 FR 51059 on 2026-08-06. Created the President''s Military Spouse Commission to advise on the housing, jobs, health care, education, and deployment support that military spouses and families need.',
       NULL, TIMESTAMPTZ '2026-08-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14417", "frCitation": "91 FR 51059", "frDocumentNumber": "2026-16125"}'::jsonb)
    RETURNING id INTO m_executive_order_14417;
  END IF;

  IF m_executive_order_14417 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14417 AND issue_key = 'military_pay_families') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14417, 'military_pay_families', 85, true, 'yea_supports',
         'Section 2 establishes the President''s Military Spouse Commission. Section 3 directs it to develop policies addressing challenges faced by military spouses in housing, employment, healthcare, education, and deployment-related support, and to recommend actions to improve their quality of life.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14417 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14417, 'strong_defense', 40, false, 'yea_supports',
         'Section 1 says military spouses are linked to the good order, readiness, and retention of the military, and that thriving military families mean a more resilient fighting force.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14417, 'trump', 'issued', true, TIMESTAMPTZ '2026-08-03T00:00:00Z', u,
       'Signed Executive Order 14417 on 2026-08-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14417 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-08-06T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14417 document record, 91 FR 51059',
             'https://www.federalregister.gov/documents/2026/08/06/2026-16125/establishing-the-presidents-military-spouse-commission',
             'Signed 2026-08-03 and published 2026-08-06 at 91 FR 51059. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-08-06T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 5. Executive Order 14420 - Delivering Gold Standard Childhood Vaccine Recommendations for Americans
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/08/14/2026-16730/delivering-gold-standard-childhood-vaccine-recommendations-for-americans';
  us := 'https://www.federalregister.gov/documents/2026/08/14/2026-16730/delivering-gold-standard-childhood-vaccine-recommendations-for-americans';

  SELECT id INTO m_executive_order_14420
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14420'
   LIMIT 1;

  IF m_executive_order_14420 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14420',
       'Delivering Gold Standard Childhood Vaccine Recommendations for Americans',
       'Delivering Gold Standard Childhood Vaccine Recommendations for Americans',
       'Signed 2026-08-10 and published at 91 FR 53173 on 2026-08-14. Set Gold Standard Childhood Vaccine Recommendations that sort childhood shots into those for all children, those for high-risk groups, and those left to shared doctor and parent decisions, and backed single-disease shots and parental choice.',
       NULL, TIMESTAMPTZ '2026-08-10T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14420", "frCitation": "91 FR 53173", "frDocumentNumber": "2026-16730"}'::jsonb)
    RETURNING id INTO m_executive_order_14420;
  END IF;

  IF m_executive_order_14420 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14420 AND issue_key = 'medical_freedom') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14420, 'medical_freedom', 85, true, 'yea_supports',
         'Section 2(a) declares Gold Standard Childhood Vaccine Recommendations in three categories, including immunizations based on shared clinical decision-making such as influenza and COVID-19. Section 2(b) supports separate single-disease MMR shots. Section 1 states that federal programs and funding should support maximal parental choice over childhood vaccines.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14420 AND issue_key = 'edu_parental') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14420, 'edu_parental', 60, false, 'yea_supports',
         'Section 4(a) directs the Attorney General to further meritorious legal actions challenging State laws that conflict with obligations related to parental authority, including obligations to provide religious and medical exemptions from childhood and adolescent immunization requirements. Section 2(d) advises states to review laws defining immunization requirements for school enrollment.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14420 AND issue_key = 'religious_liberty') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14420, 'religious_liberty', 50, false, 'yea_supports',
         'Section 4(b) directs the Departments of Justice, Education, and HHS to ensure contractors and grantees, including States and localities, comply with obligations related to religious freedom, including obligations to provide religious exemptions from childhood and adolescent immunization requirements.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14420, 'trump', 'issued', true, TIMESTAMPTZ '2026-08-10T00:00:00Z', u,
       'Signed Executive Order 14420 on 2026-08-10. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14420 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-08-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14420 document record, 91 FR 53173',
             'https://www.federalregister.gov/documents/2026/08/14/2026-16730/delivering-gold-standard-childhood-vaccine-recommendations-for-americans',
             'Signed 2026-08-10 and published 2026-08-14 at 91 FR 53173. The register''s disposition record for this document reads: ''See: EO 14407, May 29, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-08-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 6. Executive Order 14421 - Declaring a National Emergency To Secure the United States Bulk-Power System
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/08/31/2026-17843/declaring-a-national-emergency-to-secure-the-united-states-bulk-power-system';
  us := 'https://www.federalregister.gov/documents/2026/08/31/2026-17843/declaring-a-national-emergency-to-secure-the-united-states-bulk-power-system';

  SELECT id INTO m_executive_order_14421
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14421'
   LIMIT 1;

  IF m_executive_order_14421 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14421',
       'Declaring a National Emergency To Secure the United States Bulk-Power System',
       'Declaring a National Emergency To Secure the United States Bulk-Power System',
       'Signed 2026-08-26 and published at 91 FR 55995 on 2026-08-31. Declared a national emergency over foreign-made equipment for the bulk power grid and allowed the Energy Secretary to ban risky purchases of that equipment or require older equipment to be secured, replaced, or removed.',
       NULL, TIMESTAMPTZ '2026-08-26T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14421", "frCitation": "91 FR 55995", "frDocumentNumber": "2026-17843"}'::jsonb)
    RETURNING id INTO m_executive_order_14421;
  END IF;

  IF m_executive_order_14421 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14421 AND issue_key = 'grid_reliability') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14421, 'grid_reliability', 90, true, 'yea_supports',
         'Section 1 declares a national emergency with respect to the foreign supply of bulk-power system electric equipment. Section 2(a) prohibits transactions in such equipment tied to a Covered Foreign Entity where the Secretary of Energy finds undue risk. Section 2(b) allows conditions on equipment installed earlier, including requirements to secure, replace, or remove it, while considering reliability.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14421 AND issue_key = 'cybersecurity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14421, 'cybersecurity', 60, false, 'yea_supports',
         'Section 1 says foreign-produced bulk-power equipment might have digital backdoors that allow a foreign country to access that equipment remotely. Section 2(a)(ii) covers transactions posing an undue risk of sabotage, subversion, unauthorized access, or malicious remote action.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14421, 'trump', 'issued', true, TIMESTAMPTZ '2026-08-26T00:00:00Z', u,
       'Signed Executive Order 14421 on 2026-08-26. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14421 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-08-31T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14421 document record, 91 FR 55995',
             'https://www.federalregister.gov/documents/2026/08/31/2026-17843/declaring-a-national-emergency-to-secure-the-united-states-bulk-power-system',
             'Signed 2026-08-26 and published 2026-08-31 at 91 FR 55995. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-08-31T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 7. Executive Order 14422 - Honoring the American History of the Great Lakes and Renaming Lake Ontario as Lake America
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/09/02/2026-18020/honoring-the-american-history-of-the-great-lakes-and-renaming-lake-ontario-as-lake-america';
  us := 'https://www.federalregister.gov/documents/2026/09/02/2026-18020/honoring-the-american-history-of-the-great-lakes-and-renaming-lake-ontario-as-lake-america';

  SELECT id INTO m_executive_order_14422
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14422'
   LIMIT 1;

  IF m_executive_order_14422 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14422',
       'Honoring the American History of the Great Lakes and Renaming Lake Ontario as Lake America',
       'Honoring the American History of the Great Lakes and Renaming Lake Ontario as Lake America',
       'Signed 2026-08-27 and published at 91 FR 56543 on 2026-09-02. Directed the Interior Department and the Board on Geographic Names to rename Lake Ontario as Lake America, citing the United States role in protecting and investing in the Great Lakes.',
       NULL, TIMESTAMPTZ '2026-08-27T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14422", "frCitation": "91 FR 56543", "frDocumentNumber": "2026-18020"}'::jsonb)
    RETURNING id INTO m_executive_order_14422;
  END IF;

  IF m_executive_order_14422 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14422 AND issue_key = 'america_first') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14422, 'america_first', 70, true, 'yea_supports',
         'Section 2(b) directs the Secretary of the Interior, with the Board on Geographic Names, to rename Lake Ontario as Lake America and update federal references. Section 1 cites United States security and investment in the Great Lakes.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14422 AND issue_key = 'civics_education') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14422, 'civics_education', 40, false, 'yea_supports',
         'Section 1 restates the policy announced in Executive Order 14172 of recognizing the contributions of the American people and the heritage of the Nation''s history by naming great natural landmarks for shared achievements.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14422, 'trump', 'issued', true, TIMESTAMPTZ '2026-08-27T00:00:00Z', u,
       'Signed Executive Order 14422 on 2026-08-27. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14422 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-09-02T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14422 document record, 91 FR 56543',
             'https://www.federalregister.gov/documents/2026/09/02/2026-18020/honoring-the-american-history-of-the-great-lakes-and-renaming-lake-ontario-as-lake-america',
             'Signed 2026-08-27 and published 2026-09-02 at 91 FR 56543. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-09-02T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 8. Executive Order 14423 - Establishing the United States Space Academy
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/09/03/2026-18141/establishing-the-united-states-space-academy';
  us := 'https://www.federalregister.gov/documents/2026/09/03/2026-18141/establishing-the-united-states-space-academy';

  SELECT id INTO m_executive_order_14423
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14423'
   LIMIT 1;

  IF m_executive_order_14423 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14423',
       'Establishing the United States Space Academy',
       'Establishing the United States Space Academy',
       'Signed 2026-08-28 and published at 91 FR 56737 on 2026-09-03. Created a presidential commission to plan a NASA-led United States Space Academy to train future astronauts, scientists, engineers, and space workers.',
       NULL, TIMESTAMPTZ '2026-08-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14423", "frCitation": "91 FR 56737", "frDocumentNumber": "2026-18141"}'::jsonb)
    RETURNING id INTO m_executive_order_14423;
  END IF;

  IF m_executive_order_14423 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14423 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14423, 'tech_innovation', 75, true, 'yea_supports',
         'Section 2 establishes the Presidential Commission on the United States Space Academy. Section 3 directs the commission to propose a governance framework, curriculum, location, and implementation strategy for a NASA-led Federal academy.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14423 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14423, 'strong_defense', 50, false, 'yea_supports',
         'Section 1 says the Nation must prepare the next generation, including warfighters, to secure and defend national interests in space. Section 3(b)(iii) asks for recommendations on service obligations for graduates, including service in the Armed Forces.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14423, 'trump', 'issued', true, TIMESTAMPTZ '2026-08-28T00:00:00Z', u,
       'Signed Executive Order 14423 on 2026-08-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14423 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-09-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14423 document record, 91 FR 56737',
             'https://www.federalregister.gov/documents/2026/09/03/2026-18141/establishing-the-united-states-space-academy',
             'Signed 2026-08-28 and published 2026-09-03 at 91 FR 56737. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-09-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 9. Executive Order 14424 - Promoting Fair Competition in Livestock Markets and Expanding Market Access for American Meat Producers
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/09/10/2026-18567/promoting-fair-competition-in-livestock-markets-and-expanding-market-access-for-american-meat';
  us := 'https://www.federalregister.gov/documents/2026/09/10/2026-18567/promoting-fair-competition-in-livestock-markets-and-expanding-market-access-for-american-meat';

  SELECT id INTO m_executive_order_14424
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14424'
   LIMIT 1;

  IF m_executive_order_14424 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14424',
       'Promoting Fair Competition in Livestock Markets and Expanding Market Access for American Meat Producers',
       'Promoting Fair Competition in Livestock Markets and Expanding Market Access for American Meat Producers',
       'Signed 2026-09-04 and published at 91 FR 57761 on 2026-09-10. Ordered stronger enforcement against unfair meatpacker practices, easier interstate sales of state-inspected meat, and a guaranteed loan program for small and regional beef processors.',
       NULL, TIMESTAMPTZ '2026-09-04T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14424", "frCitation": "91 FR 57761", "frDocumentNumber": "2026-18567"}'::jsonb)
    RETURNING id INTO m_executive_order_14424;
  END IF;

  IF m_executive_order_14424 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14424 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14424, 'rural_ag', 85, true, 'yea_supports',
         'Section 2 directs expanded investigations under the Packers and Stockyards Act. Section 3 directs steps to expand interstate shipment of eligible meat products and a Strengthening Processing for U.S. Ranchers guaranteed loan program for small and regional beef processors.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14424 AND issue_key = 'econ_corp_account') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14424, 'econ_corp_account', 60, false, 'yea_supports',
         'Section 1 names monopolistic practices by meat processors. Section 2(a) directs prioritized investigations of unfair, unjustly discriminatory, or deceptive practices and practices that restrain commerce or manipulate prices, and coordination with the DOJ Antitrust Division.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14424 AND issue_key = 'econ_smallbiz') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14424, 'econ_smallbiz', 50, false, 'yea_supports',
         'Section 3(a)(ii) directs technical assistance and training programs for small and very small meat processors. Section 3(d) directs a guaranteed loan program for small and regional beef processors.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14424 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14424, 'gov_regulation', 45, false, 'yea_supports',
         'Section 3(a)(v) directs removing unnecessary Food Safety Inspection Service inspection reporting requirements and overly prescriptive requirements that do not advance essential food safety needs.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14424 AND issue_key = 'food_drug_safety') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14424, 'food_drug_safety', 40, false, 'yea_supports',
         'Section 3(a)(iv) directs modernizing meat inspection to sharpen focus on core food safety, boost processing efficiency and technology, and lower costs.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14424, 'trump', 'issued', true, TIMESTAMPTZ '2026-09-04T00:00:00Z', u,
       'Signed Executive Order 14424 on 2026-09-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14424 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-09-10T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14424 document record, 91 FR 57761',
             'https://www.federalregister.gov/documents/2026/09/10/2026-18567/promoting-fair-competition-in-livestock-markets-and-expanding-market-access-for-american-meat',
             'Signed 2026-09-04 and published 2026-09-10 at 91 FR 57761. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-09-10T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 10. Executive Order 14425 - Supporting America's Ranchers
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/09/10/2026-18571/supporting-americas-ranchers';
  us := 'https://www.federalregister.gov/documents/2026/09/10/2026-18571/supporting-americas-ranchers';

  SELECT id INTO m_executive_order_14425
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14425'
   LIMIT 1;

  IF m_executive_order_14425 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14425',
       'Supporting America''s Ranchers',
       'Supporting America''s Ranchers',
       'Signed 2026-09-04 and published at 91 FR 57765 on 2026-09-10. Ordered a review of federal rules affecting ranchers, steps toward delisting gray wolves and Mexican wolves that prey on livestock, faster payment of predator loss claims, and a review of mandatory country-of-origin labels for beef.',
       NULL, TIMESTAMPTZ '2026-09-04T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14425", "frCitation": "91 FR 57765", "frDocumentNumber": "2026-18571"}'::jsonb)
    RETURNING id INTO m_executive_order_14425;
  END IF;

  IF m_executive_order_14425 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14425 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14425, 'rural_ag', 85, true, 'yea_supports',
         'Section 2 orders a report assessing agency regulations affecting ranchers. Section 3 directs determinations on delisting or downlisting gray wolves and Mexican wolves and review of depredation compensation. Section 4 directs review of authority for mandatory country-of-origin labeling for beef.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14425 AND issue_key = 'cost_living') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14425, 'cost_living', 40, false, 'yea_supports',
         'Section 5 directs the head of each agency to take steps so that the measures in the order and other food production and supply measures benefit American consumers in the form of lower prices to the maximum extent possible.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14425, 'trump', 'issued', true, TIMESTAMPTZ '2026-09-04T00:00:00Z', u,
       'Signed Executive Order 14425 on 2026-09-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14425 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-09-10T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14425 document record, 91 FR 57765',
             'https://www.federalregister.gov/documents/2026/09/10/2026-18571/supporting-americas-ranchers',
             'Signed 2026-09-04 and published 2026-09-10 at 91 FR 57765. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-09-10T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 11. Executive Order 14426 - Accelerating Access to Veterans' Benefits and Employment Opportunities
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/09/11/2026-18738/accelerating-access-to-veterans-benefits-and-employment-opportunities';
  us := 'https://www.federalregister.gov/documents/2026/09/11/2026-18738/accelerating-access-to-veterans-benefits-and-employment-opportunities';

  SELECT id INTO m_executive_order_14426
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14426'
   LIMIT 1;

  IF m_executive_order_14426 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14426',
       'Accelerating Access to Veterans'' Benefits and Employment Opportunities',
       'Accelerating Access to Veterans'' Benefits and Employment Opportunities',
       'Signed 2026-09-08 and published at 91 FR 58003 on 2026-09-11. Required the Defense Department and VA to share military personnel and medical records right away when a service member leaves, and to build digital tools that speed up veterans'' benefit applications.',
       NULL, TIMESTAMPTZ '2026-09-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14426", "frCitation": "91 FR 58003", "frDocumentNumber": "2026-18738"}'::jsonb)
    RETURNING id INTO m_executive_order_14426;
  END IF;

  IF m_executive_order_14426 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14426 AND issue_key = 'veterans') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14426, 'veterans', 90, true, 'yea_supports',
         'Section 2 directs ongoing sharing of Official Military Personnel Files and Service Treatment Records, immediate sharing at discharge, and new digital tools to streamline veterans'' applications for benefits.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14426 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14426, 'econ_workers', 45, false, 'yea_supports',
         'Section 3 directs updates to the Transition Assistance Program and other workforce programs so every separating service member is connected to specific open jobs or enrolled in career and technical education, employment training, or a registered apprenticeship.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14426, 'trump', 'issued', true, TIMESTAMPTZ '2026-09-08T00:00:00Z', u,
       'Signed Executive Order 14426 on 2026-09-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14426 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-09-11T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14426 document record, 91 FR 58003',
             'https://www.federalregister.gov/documents/2026/09/11/2026-18738/accelerating-access-to-veterans-benefits-and-employment-opportunities',
             'Signed 2026-09-08 and published 2026-09-11 at 91 FR 58003. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-09-11T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 12. Executive Order 14427 - Adjusting Certain Delegations Under the Defense Production Act
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/09/11/2026-18739/adjusting-certain-delegations-under-the-defense-production-act';
  us := 'https://www.federalregister.gov/documents/2026/09/11/2026-18739/adjusting-certain-delegations-under-the-defense-production-act';

  SELECT id INTO m_executive_order_14427
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14427'
   LIMIT 1;

  IF m_executive_order_14427 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14427',
       'Adjusting Certain Delegations Under the Defense Production Act',
       'Adjusting Certain Delegations Under the Defense Production Act',
       'Signed 2026-09-08 and published at 91 FR 58007 on 2026-09-11. Gave the Interior Secretary the same Defense Production Act energy powers as the Energy Secretary, so either can act on energy production, construction, and distribution.',
       NULL, TIMESTAMPTZ '2026-09-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14427", "frCitation": "91 FR 58007", "frDocumentNumber": "2026-18739"}'::jsonb)
    RETURNING id INTO m_executive_order_14427;
  END IF;

  IF m_executive_order_14427 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14427 AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14427, 'energy_production', 65, true, 'yea_supports',
         'Section 2 amends Executive Order 13603 to add the Secretary of the Interior alongside the Secretary of Energy for delegated authority over all forms of energy under their purview and over energy production and construction, distribution and use, and to delegate section 101(c) authorities to the Interior, Commerce, and Energy Secretaries.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14427 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14427, 'strong_defense', 45, false, 'yea_supports',
         'Section 1 states the order amends Executive Order 13603, which delegates presidential authorities under the Defense Production Act. Section 2 sends energy disputes that implicate national defense infrastructure or military operations to both the National Energy Dominance Council and the National Security Council.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14427, 'trump', 'issued', true, TIMESTAMPTZ '2026-09-08T00:00:00Z', u,
       'Signed Executive Order 14427 on 2026-09-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14427 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-09-11T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14427 document record, 91 FR 58007',
             'https://www.federalregister.gov/documents/2026/09/11/2026-18739/adjusting-certain-delegations-under-the-defense-production-act',
             'Signed 2026-09-08 and published 2026-09-11 at 91 FR 58007. The register''s disposition record for this document reads: ''Amends: EO 13603, March 16, 2012''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-09-11T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 13. Executive Order 14428 - Providing Meaningful Water Quality Improvements Through Collaboration and Oversight of Federal Support
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/09/21/2026-19335/providing-meaningful-water-quality-improvements-through-collaboration-and-oversight-of-federal';
  us := 'https://www.federalregister.gov/documents/2026/09/21/2026-19335/providing-meaningful-water-quality-improvements-through-collaboration-and-oversight-of-federal';

  SELECT id INTO m_executive_order_14428
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14428'
   LIMIT 1;

  IF m_executive_order_14428 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14428',
       'Providing Meaningful Water Quality Improvements Through Collaboration and Oversight of Federal Support',
       'Providing Meaningful Water Quality Improvements Through Collaboration and Oversight of Federal Support',
       'Signed 2026-09-16 and published at 91 FR 59975 on 2026-09-21. Revoked the 2009 Chesapeake Bay order and told agencies to focus Chesapeake Bay funding on projects that directly cut nutrient and sediment runoff and improve water quality.',
       NULL, TIMESTAMPTZ '2026-09-16T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14428", "frCitation": "91 FR 59975", "frDocumentNumber": "2026-19335"}'::jsonb)
    RETURNING id INTO m_executive_order_14428;
  END IF;

  IF m_executive_order_14428 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14428 AND issue_key = 'water') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14428, 'water', 80, true, 'yea_supports',
         'Section 2 revokes Executive Order 13508. Section 3(a) directs agencies to prioritize funding for projects that directly reduce nutrient and sediment run-off into the Chesapeake Bay and its tributaries, using measurable indicators such as sediment, phosphorus, and nitrogen reductions.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14428 AND issue_key = 'cost_living') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14428, 'cost_living', 45, false, 'yea_supports',
         'Section 1 says localities imposed stormwater management fees, commonly referred to as rain taxes, that burden residents and small businesses. Section 3(b) directs the EPA to assess those burdens and encourage repeal or rescission of stormwater management fees.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14428, 'trump', 'issued', true, TIMESTAMPTZ '2026-09-16T00:00:00Z', u,
       'Signed Executive Order 14428 on 2026-09-16. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14428 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-09-21T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14428 document record, 91 FR 59975',
             'https://www.federalregister.gov/documents/2026/09/21/2026-19335/providing-meaningful-water-quality-improvements-through-collaboration-and-oversight-of-federal',
             'Signed 2026-09-16 and published 2026-09-21 at 91 FR 59975. The register''s disposition record for this document reads: ''Revokes: EO 13508, May 12, 2009''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-09-21T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 14. Executive Order 14429 - Reinvigorating America's Hunting Heritage
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/09/22/2026-19416/reinvigorating-americas-hunting-heritage';
  us := 'https://www.federalregister.gov/documents/2026/09/22/2026-19416/reinvigorating-americas-hunting-heritage';

  SELECT id INTO m_executive_order_14429
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14429'
   LIMIT 1;

  IF m_executive_order_14429 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14429',
       'Reinvigorating America''s Hunting Heritage',
       'Reinvigorating America''s Hunting Heritage',
       'Signed 2026-09-17 and published at 91 FR 60289 on 2026-09-22. Opened two national monuments to hunting and told federal land agencies to expand hunting, fishing, and shooting access on federal lands, generally allowing hunting unless a closure is justified.',
       NULL, TIMESTAMPTZ '2026-09-17T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14429", "frCitation": "91 FR 60289", "frDocumentNumber": "2026-19416"}'::jsonb)
    RETURNING id INTO m_executive_order_14429;
  END IF;

  IF m_executive_order_14429 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14429 AND issue_key = 'travel_tourism') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14429, 'travel_tourism', 70, true, 'yea_supports',
         'Section 2(a) directs the Secretary of the Interior to allow hunting of non-listed species within Castle Mountains National Monument and Craters of the Moon National Monument and Preserve. Section 2(b) directs agencies to propose changes that expand Federal hunting, fishing, shooting, and other land access opportunities, generally allowing hunting unless a specific closure is justified.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14429 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14429, 'gov_regulation', 50, false, 'yea_supports',
         'Section 1 says hunting opportunities declined due to regulatory overreach, confusing access policies, and restrictions on hunter education. Section 2(b) directs proposed modifications to policies or regulations that prohibit or restrict access.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14429 AND issue_key = 'veterans') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14429, 'veterans', 35, false, 'yea_supports',
         'Section 3(c) directs the Department of Veterans Affairs to prioritize, to the extent permitted by law, grants to support outdoor hunting and fishing opportunities in its Adaptive Sports Grant Program.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14429, 'trump', 'issued', true, TIMESTAMPTZ '2026-09-17T00:00:00Z', u,
       'Signed Executive Order 14429 on 2026-09-17. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14429 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-09-22T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14429 document record, 91 FR 60289',
             'https://www.federalregister.gov/documents/2026/09/22/2026-19416/reinvigorating-americas-hunting-heritage',
             'Signed 2026-09-17 and published 2026-09-22 at 91 FR 60289. The register''s disposition record for this document reads: ''See: EO 13433, August 16, 2007''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-09-22T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 15. Executive Order 14430 - Restoring American Saltwater Angling and Recreation
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/09/22/2026-19417/restoring-american-saltwater-angling-and-recreation';
  us := 'https://www.federalregister.gov/documents/2026/09/22/2026-19417/restoring-american-saltwater-angling-and-recreation';

  SELECT id INTO m_executive_order_14430
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14430'
   LIMIT 1;

  IF m_executive_order_14430 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14430',
       'Restoring American Saltwater Angling and Recreation',
       'Restoring American Saltwater Angling and Recreation',
       'Signed 2026-09-17 and published at 91 FR 60293 on 2026-09-22. Shifted federal ocean policy toward recreational saltwater fishing, directing agencies to remove unnecessary limits on anglers, boaters, and charter businesses and to speed up permits for reefs and fishing access.',
       NULL, TIMESTAMPTZ '2026-09-17T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14430", "frCitation": "91 FR 60293", "frDocumentNumber": "2026-19417"}'::jsonb)
    RETURNING id INTO m_executive_order_14430;
  END IF;

  IF m_executive_order_14430 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14430 AND issue_key = 'travel_tourism') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14430, 'travel_tourism', 70, true, 'yea_supports',
         'Section 1 sets the policy of shifting from restricting recreational access to fishing toward empowering affiliated industries and coastal communities. Section 2(a) directs agencies to eliminate unnecessary restrictions that burden charter fishing businesses and limit public access. Section 6 streamlines artificial reef permitting.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14430 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14430, 'gov_regulation', 55, false, 'yea_supports',
         'Section 5(a) directs the Interior, Agriculture, and Commerce departments and the Army Corps to initiate action to suspend, revise, or rescind regulations that overly burden boaters, anglers, and outdoor businesses.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14430 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14430, 'permitting_reform', 50, false, 'yea_supports',
         'Section 5(c) directs evaluation of permitting authorities to transition to multi-year permit terms of a minimum of 3 years with a standard presumption of renewal. Section 5(d) directs a unified interagency Special Use Permit application and a One-Stop joint permit portal.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14430 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14430, 'rural_ag', 40, false, 'yea_supports',
         'Section 4(d) directs a 5-year plan so that the economic impact and value of recreational fishing, including for-hire fisheries and shoreside support industries, is fully accounted for in Federal fishery management decisions.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14430, 'trump', 'issued', true, TIMESTAMPTZ '2026-09-17T00:00:00Z', u,
       'Signed Executive Order 14430 on 2026-09-17. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14430 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-09-22T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14430 document record, 91 FR 60293',
             'https://www.federalregister.gov/documents/2026/09/22/2026-19417/restoring-american-saltwater-angling-and-recreation',
             'Signed 2026-09-17 and published 2026-09-22 at 91 FR 60293. The register''s disposition record for this document reads: ''See: EO 14313, July 3, 2025; EO 14276, April 17, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-09-22T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 16. Executive Order 14431 - Enhancing Program Integrity and Interagency Coordination in the Administration of the H-1B Nonimmigrant Visa Program
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/09/23/2026-19555/enhancing-program-integrity-and-interagency-coordination-in-the-administration-of-the-h-1b';
  us := 'https://www.federalregister.gov/documents/2026/09/23/2026-19555/enhancing-program-integrity-and-interagency-coordination-in-the-administration-of-the-h-1b';

  SELECT id INTO m_executive_order_14431
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14431'
   LIMIT 1;

  IF m_executive_order_14431 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14431',
       'Enhancing Program Integrity and Interagency Coordination in the Administration of the H-1B Nonimmigrant Visa Program',
       'Enhancing Program Integrity and Interagency Coordination in the Administration of the H-1B Nonimmigrant Visa Program',
       'Signed 2026-09-18 and published at 91 FR 60501 on 2026-09-23. Told visa and labor agencies to weigh whether an H-1B employer recently laid off similar American workers, and ordered a Labor Department review of past H-1B wage filings for possible enforcement.',
       NULL, TIMESTAMPTZ '2026-09-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14431", "frCitation": "91 FR 60501", "frDocumentNumber": "2026-19555"}'::jsonb)
    RETURNING id INTO m_executive_order_14431;
  END IF;

  IF m_executive_order_14431 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14431 AND issue_key = 'h1b_visas') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14431, 'h1b_visas', 85, true, 'yea_opposes',
         'Section 1 says the H-1B program has been abused to undercut skilled United States labor. Section 3(a) directs the Secretaries of State, Labor, and Homeland Security to take into account whether the employer sponsor engaged in layoffs within the previous year or plans layoffs affecting similarly situated United States workers. Section 3(b) directs review of previously submitted labor condition applications.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14431 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14431, 'econ_workers', 60, false, 'yea_supports',
         'Section 1 says abuse of the H-1B program harmed the wages, working conditions, and job opportunities of skilled American workers, and states the policy that agencies protect American workers from abuse of the H-1B program.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14431, 'trump', 'issued', true, TIMESTAMPTZ '2026-09-18T00:00:00Z', u,
       'Signed Executive Order 14431 on 2026-09-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14431 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-09-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14431 document record, 91 FR 60501',
             'https://www.federalregister.gov/documents/2026/09/23/2026-19555/enhancing-program-integrity-and-interagency-coordination-in-the-administration-of-the-h-1b',
             'Signed 2026-09-18 and published 2026-09-23 at 91 FR 60501. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-09-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 17. Executive Order 14432 - Streamlining Access to Government Services Through America.gov
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/10/02/2026-20319/streamlining-access-to-government-services-through-americagov';
  us := 'https://www.federalregister.gov/documents/2026/10/02/2026-20319/streamlining-access-to-government-services-through-americagov';

  SELECT id INTO m_executive_order_14432
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14432'
   LIMIT 1;

  IF m_executive_order_14432 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14432',
       'Streamlining Access to Government Services Through America.gov',
       'Streamlining Access to Government Services Through America.gov',
       'Signed 2026-09-29 and published at 91 FR 63121 on 2026-10-02. Ordered the creation of America.gov as one secure online front door where people can sign in, ask questions in plain language, and complete federal services without visiting the websites of several agencies.',
       NULL, TIMESTAMPTZ '2026-09-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14432", "frCitation": "91 FR 63121", "frDocumentNumber": "2026-20319"}'::jsonb)
    RETURNING id INTO m_executive_order_14432;
  END IF;

  IF m_executive_order_14432 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14432 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14432, 'tech_innovation', 70, true, 'yea_supports',
         'Section 1 directs establishment of America.gov as the unified digital front door to the Federal Government. Section 4 directs the General Services Administration to establish and operate it and integrate Login.gov.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14432 AND issue_key = 'privacy_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14432, 'privacy_rights', 50, false, 'yea_supports',
         'Section 2(c) directs that unifying access not create a centralized Federal system of records concerning the American people. Section 2(d) directs protection of personal information through data minimization, secure authentication, and auditable authorization.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14432, 'trump', 'issued', true, TIMESTAMPTZ '2026-09-29T00:00:00Z', u,
       'Signed Executive Order 14432 on 2026-09-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14432 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-10-02T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14432 document record, 91 FR 63121',
             'https://www.federalregister.gov/documents/2026/10/02/2026-20319/streamlining-access-to-government-services-through-americagov',
             'Signed 2026-09-29 and published 2026-10-02 at 91 FR 63121. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-10-02T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 18. Executive Order 14433 - Eliminating Disease-Carrying Pests and Restoring Enjoyment of the Great Outdoors
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/10/02/2026-20320/eliminating-disease-carrying-pests-and-restoring-enjoyment-of-the-great-outdoors';
  us := 'https://www.federalregister.gov/documents/2026/10/02/2026-20320/eliminating-disease-carrying-pests-and-restoring-enjoyment-of-the-great-outdoors';

  SELECT id INTO m_executive_order_14433
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14433'
   LIMIT 1;

  IF m_executive_order_14433 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14433',
       'Eliminating Disease-Carrying Pests and Restoring Enjoyment of the Great Outdoors',
       'Eliminating Disease-Carrying Pests and Restoring Enjoyment of the Great Outdoors',
       'Signed 2026-09-29 and published at 91 FR 63125 on 2026-10-02. Ordered a campaign to cut invasive mosquitoes and ticks in Washington, D.C., and directed research prizes for faster tests, prevention, and treatments for diseases they spread, such as Lyme disease.',
       NULL, TIMESTAMPTZ '2026-09-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14433", "frCitation": "91 FR 63125", "frDocumentNumber": "2026-20320"}'::jsonb)
    RETURNING id INTO m_executive_order_14433;
  END IF;

  IF m_executive_order_14433 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14433 AND issue_key = 'healthcare') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14433, 'healthcare', 70, true, 'yea_supports',
         'Section 3(a) directs a campaign across DC to reduce invasive mosquito populations by 90 percent and tick populations by 50 percent by 2028. Section 3(c) directs prize competitions or research for rapid diagnostics, prophylactics, and therapeutics for tick- and mosquito-borne diseases, and review of immunotherapy for alpha-gal syndrome.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14433 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14433, 'tech_innovation', 45, false, 'yea_supports',
         'Section 2(a) prioritizes advanced technologies including sterile insect techniques and insect control tools developed with safe and effective biotechnologies. Section 3(b) directs a regulatory framework for development and release of advanced tick and mosquito control technologies.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14433 AND issue_key = 'travel_tourism') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14433, 'travel_tourism', 35, false, 'yea_supports',
         'Section 1 says reducing these pests enhances enjoyment of the great outdoors. Section 2(c) calls for reducing invasive tick and mosquito populations without negative effects on the natural beauty of parks, waterways, and recreational areas.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14433, 'trump', 'issued', true, TIMESTAMPTZ '2026-09-29T00:00:00Z', u,
       'Signed Executive Order 14433 on 2026-09-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14433 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-10-02T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14433 document record, 91 FR 63125',
             'https://www.federalregister.gov/documents/2026/10/02/2026-20320/eliminating-disease-carrying-pests-and-restoring-enjoyment-of-the-great-outdoors',
             'Signed 2026-09-29 and published 2026-10-02 at 91 FR 63125. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-10-02T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 19. Executive Order 14434 - Inaugurating the Era of Super Intelligence
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/10/02/2026-20321/inaugurating-the-era-of-super-intelligence';
  us := 'https://www.federalregister.gov/documents/2026/10/02/2026-20321/inaugurating-the-era-of-super-intelligence';

  SELECT id INTO m_executive_order_14434
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14434'
   LIMIT 1;

  IF m_executive_order_14434 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14434',
       'Inaugurating the Era of Super Intelligence',
       'Inaugurating the Era of Super Intelligence',
       'Signed 2026-09-29 and published at 91 FR 63129 on 2026-10-02. Directed federal agencies to use the terms Super Intelligence and SI instead of Artificial Intelligence and AI in official communications, and ordered draft legislative language for a federal definition.',
       NULL, TIMESTAMPTZ '2026-09-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14434", "frCitation": "91 FR 63129", "frDocumentNumber": "2026-20321"}'::jsonb)
    RETURNING id INTO m_executive_order_14434;
  END IF;

  IF m_executive_order_14434 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14434 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14434, 'tech_innovation', 60, true, 'yea_supports',
         'Section 1 sets the policy that the executive branch use Super Intelligence and SI in place of Artificial Intelligence and AI. Section 2 directs agencies to do so in official correspondence, websites, reports, and other non-statutory documents. Section 3(b) directs proposed legislative language for a Federal definition.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14434, 'trump', 'issued', true, TIMESTAMPTZ '2026-09-29T00:00:00Z', u,
       'Signed Executive Order 14434 on 2026-09-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14434 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-10-02T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14434 document record, 91 FR 63129',
             'https://www.federalregister.gov/documents/2026/10/02/2026-20321/inaugurating-the-era-of-super-intelligence',
             'Signed 2026-09-29 and published 2026-10-02 at 91 FR 63129. The register''s disposition record for this document reads: ''See: EO 14252, March 27, 2025; EO 14292, May 5, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-10-02T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 20. Executive Order 14435 - Emergency Tax Relief on Diesel Fuel
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/10/09/2026-20855/emergency-tax-relief-on-diesel-fuel';
  us := 'https://www.federalregister.gov/documents/2026/10/09/2026-20855/emergency-tax-relief-on-diesel-fuel';

  SELECT id INTO m_executive_order_14435
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14435'
   LIMIT 1;

  IF m_executive_order_14435 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14435',
       'Emergency Tax Relief on Diesel Fuel',
       'Emergency Tax Relief on Diesel Fuel',
       'Signed 2026-10-05 and published at 91 FR 64747 on 2026-10-09. Directed the Treasury to defer certain diesel fuel excise tax payments from October 5 through December 31, 2026, without penalties or interest, to ease high diesel prices for farmers and truckers.',
       NULL, TIMESTAMPTZ '2026-10-05T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14435", "frCitation": "91 FR 64747", "frDocumentNumber": "2026-20855"}'::jsonb)
    RETURNING id INTO m_executive_order_14435;
  END IF;

  IF m_executive_order_14435 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14435 AND issue_key = 'cost_living') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14435, 'cost_living', 80, true, 'yea_supports',
         'Section 1 cites rising diesel prices hitting farmers and truckers. Section 2 directs the Secretary of the Treasury, if authorized, to defer payment of specified diesel excise taxes incurred from October 5, 2026, through December 31, 2026, without penalties or interest.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14435 AND issue_key = 'lower_taxes') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14435, 'lower_taxes', 60, false, 'yea_supports',
         'Section 2 defers specified diesel excise tax payments and directs the IRS not to impose penalties on dyed diesel used on highways during the period. Section 4 directs the Secretary to explore avenues, including legislation, to eliminate the obligation to pay the deferred amounts.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14435 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14435, 'rural_ag', 50, false, 'yea_supports',
         'Section 7 directs the Secretary of Agriculture to coordinate with agricultural cooperatives, rural fuel distributors, and farm supply organizations to ensure adequate distribution of dyed diesel for their use in high-demand areas.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14435, 'trump', 'issued', true, TIMESTAMPTZ '2026-10-05T00:00:00Z', u,
       'Signed Executive Order 14435 on 2026-10-05. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14435 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-10-09T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14435 document record, 91 FR 64747',
             'https://www.federalregister.gov/documents/2026/10/09/2026-20855/emergency-tax-relief-on-diesel-fuel',
             'Signed 2026-10-05 and published 2026-10-09 at 91 FR 64747. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-10-09T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 21. Executive Order 14436 - Implementing the Lindsey O. Graham Sanctioning Russia and Iran Act of 2026
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/10/21/2026-21599/implementing-the-lindsey-o-graham-sanctioning-russia-and-iran-act-of-2026';
  us := 'https://www.federalregister.gov/documents/2026/10/21/2026-21599/implementing-the-lindsey-o-graham-sanctioning-russia-and-iran-act-of-2026';

  SELECT id INTO m_executive_order_14436
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14436'
   LIMIT 1;

  IF m_executive_order_14436 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14436',
       'Implementing the Lindsey O. Graham Sanctioning Russia and Iran Act of 2026',
       'Implementing the Lindsey O. Graham Sanctioning Russia and Iran Act of 2026',
       'Signed 2026-10-16 and published at 91 FR 66627 on 2026-10-21. Waived the new duties and sanctions in the Graham Act aimed at Russia, including a 500 percent duty on Russian goods, while leaving earlier Russia sanctions orders in place.',
       NULL, TIMESTAMPTZ '2026-10-16T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14436", "frCitation": "91 FR 66627", "frDocumentNumber": "2026-21599"}'::jsonb)
    RETURNING id INTO m_executive_order_14436;
  END IF;

  IF m_executive_order_14436 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14436 AND issue_key = 'russia_sanctions') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14436, 'russia_sanctions', 75, true, 'yea_opposes',
         'Section 2 sets increases in duties on goods from the Russian Federation and certain other countries. Section 4(a) waives the application of any duties provided for in sections 112 and 113 of the Graham Act or this order, and sections 4(b) and 4(c) waive listed sanctions provisions, while stating that earlier executive orders addressing harmful activities of the Russian Federation are unaffected.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14436, 'trump', 'issued', true, TIMESTAMPTZ '2026-10-16T00:00:00Z', u,
       'Signed Executive Order 14436 on 2026-10-16. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14436 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-10-21T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14436 document record, 91 FR 66627',
             'https://www.federalregister.gov/documents/2026/10/21/2026-21599/implementing-the-lindsey-o-graham-sanctioning-russia-and-iran-act-of-2026',
             'Signed 2026-10-16 and published 2026-10-21 at 91 FR 66627. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-10-21T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 22. Executive Order 14437 - Advancing Women's Health To Improve Outcomes in All Phases of Life
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/10/22/2026-21666/advancing-womens-health-to-improve-outcomes-in-all-phases-of-life';
  us := 'https://www.federalregister.gov/documents/2026/10/22/2026-21666/advancing-womens-health-to-improve-outcomes-in-all-phases-of-life';

  SELECT id INTO m_executive_order_14437
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14437'
   LIMIT 1;

  IF m_executive_order_14437 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14437',
       'Advancing Women''s Health To Improve Outcomes in All Phases of Life',
       'Advancing Women''s Health To Improve Outcomes in All Phases of Life',
       'Signed 2026-10-19 and published at 91 FR 66779 on 2026-10-22. Created a Women''s Health Division at the National Institutes of Health and a White House Women''s Health Task Force to expand research on conditions that affect women and turn that research into better care.',
       NULL, TIMESTAMPTZ '2026-10-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14437", "frCitation": "91 FR 66779", "frDocumentNumber": "2026-21666"}'::jsonb)
    RETURNING id INTO m_executive_order_14437;
  END IF;

  IF m_executive_order_14437 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14437 AND issue_key = 'healthcare') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14437, 'healthcare', 85, true, 'yea_supports',
         'Section 2 directs establishment of a Women''s Health Division within NIH to coordinate research on women''s health conditions. Section 3 establishes the White House Women''s Health Task Force, and section 4 directs it to advance research and speed translation of women''s health research into clinical practice.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14437 AND issue_key = 'cancer_screening') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14437, 'cancer_screening', 40, false, 'yea_supports',
         'Section 1 lists cancer among critical aspects of women''s health needing more research. Section 4(a)(i) directs strengthening research to improve prevention, early detection, diagnosis, and treatment for women and girls.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14437, 'trump', 'issued', true, TIMESTAMPTZ '2026-10-19T00:00:00Z', u,
       'Signed Executive Order 14437 on 2026-10-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14437 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-10-22T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14437 document record, 91 FR 66779',
             'https://www.federalregister.gov/documents/2026/10/22/2026-21666/advancing-womens-health-to-improve-outcomes-in-all-phases-of-life',
             'Signed 2026-10-19 and published 2026-10-22 at 91 FR 66779. The register''s disposition record for this document reads: ''Revokes: EO 14120, March 18, 2024''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-10-22T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 23. Executive Order 14439 - Protecting the Executive's Privileges and Enhancing Efficiencies in Federal Contracting
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/11/25/2026-24114/protecting-the-executives-privileges-and-enhancing-efficiencies-in-federal-contracting';
  us := 'https://www.federalregister.gov/documents/2026/11/25/2026-24114/protecting-the-executives-privileges-and-enhancing-efficiencies-in-federal-contracting';

  SELECT id INTO m_executive_order_14439
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14439'
   LIMIT 1;

  IF m_executive_order_14439 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14439',
       'Protecting the Executive''s Privileges and Enhancing Efficiencies in Federal Contracting',
       'Protecting the Executive''s Privileges and Enhancing Efficiencies in Federal Contracting',
       'Signed 2026-11-20 and published at 91 FR 76627 on 2026-11-25. Required federal contractors and subcontractors to notify the White House and their contracting agency of any congressional request about their work with the executive branch, and to follow instructions to withhold material claimed as privileged.',
       NULL, TIMESTAMPTZ '2026-11-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14439", "frCitation": "91 FR 76627", "frDocumentNumber": "2026-24114"}'::jsonb)
    RETURNING id INTO m_executive_order_14439;
  END IF;

  IF m_executive_order_14439 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14439 AND issue_key = 'congress_oversight') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14439, 'congress_oversight', 80, true, 'yea_opposes',
         'Section 1 states the policy of preventing uncoordinated disclosures of information pursuant to congressional requests. Section 2 requires contractors to notify the White House and contracting agencies of congressional requests and abide by instructions related to withholding communications determined to be protected by executive privilege. Section 4 allows contract termination or debarment for noncompliance.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14439, 'trump', 'issued', true, TIMESTAMPTZ '2026-11-20T00:00:00Z', u,
       'Signed Executive Order 14439 on 2026-11-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14439 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-11-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14439 document record, 91 FR 76627',
             'https://www.federalregister.gov/documents/2026/11/25/2026-24114/protecting-the-executives-privileges-and-enhancing-efficiencies-in-federal-contracting',
             'Signed 2026-11-20 and published 2026-11-25 at 91 FR 76627. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-11-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 24. Executive Order 14440 - Renaming Geographic Features in the State of California To Preserve the Legacy of American Icon John Wayne
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/12/09/2026-25042/renaming-geographic-features-in-the-state-of-california-to-preserve-the-legacy-of-american-icon-john';
  us := 'https://www.federalregister.gov/documents/2026/12/09/2026-25042/renaming-geographic-features-in-the-state-of-california-to-preserve-the-legacy-of-american-icon-john';

  SELECT id INTO m_executive_order_14440
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14440'
   LIMIT 1;

  IF m_executive_order_14440 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14440',
       'Renaming Geographic Features in the State of California To Preserve the Legacy of American Icon John Wayne',
       'Renaming Geographic Features in the State of California To Preserve the Legacy of American Icon John Wayne',
       'Signed 2026-12-04 and published at 91 FR 80833 on 2026-12-09. Renamed the San Bernardino National Forest as John Wayne National Forest and directed the Interior Secretary to rename Santiago Peak in California as John Wayne Peak.',
       NULL, TIMESTAMPTZ '2026-12-04T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14440", "frCitation": "91 FR 80833", "frDocumentNumber": "2026-25042"}'::jsonb)
    RETURNING id INTO m_executive_order_14440;
  END IF;

  IF m_executive_order_14440 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14440 AND issue_key = 'america_first') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14440, 'america_first', 65, true, 'yea_supports',
         'Section 1(a) renames the San Bernardino National Forest as John Wayne National Forest. Section 1(b) directs the Secretary of the Interior to rename Santiago Peak as John Wayne Peak.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14440, 'trump', 'issued', true, TIMESTAMPTZ '2026-12-04T00:00:00Z', u,
       'Signed Executive Order 14440 on 2026-12-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14440 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-12-09T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14440 document record, 91 FR 80833',
             'https://www.federalregister.gov/documents/2026/12/09/2026-25042/renaming-geographic-features-in-the-state-of-california-to-preserve-the-legacy-of-american-icon-john',
             'Signed 2026-12-04 and published 2026-12-09 at 91 FR 80833. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-12-09T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 25. Executive Order 14441 - Providing an Order of Succession Within the Department of Justice
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/12/14/2026-25444/providing-an-order-of-succession-within-the-department-of-justice';
  us := 'https://www.federalregister.gov/documents/2026/12/14/2026-25444/providing-an-order-of-succession-within-the-department-of-justice';

  SELECT id INTO m_executive_order_14441
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14441'
   LIMIT 1;

  IF m_executive_order_14441 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14441',
       'Providing an Order of Succession Within the Department of Justice',
       'Providing an Order of Succession Within the Department of Justice',
       'Signed 2026-12-09 and published at 91 FR 82639 on 2026-12-14. Set the order of Justice Department officials who would serve as acting Attorney General if the Attorney General dies, resigns, or cannot serve.',
       NULL, TIMESTAMPTZ '2026-12-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14441", "frCitation": "91 FR 82639", "frDocumentNumber": "2026-25444"}'::jsonb)
    RETURNING id INTO m_executive_order_14441;
  END IF;

  IF m_executive_order_14441 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14441 AND issue_key = 'civil_service_control') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14441, 'civil_service_control', 30, true, 'yea_supports',
         'Section 1 lists Department of Justice officials, starting with the Deputy Attorney General, who shall act as Attorney General during any period in which the Attorney General has died, resigned, or otherwise become unable to perform the duties of the office.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14441, 'trump', 'issued', true, TIMESTAMPTZ '2026-12-09T00:00:00Z', u,
       'Signed Executive Order 14441 on 2026-12-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14441 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-12-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14441 document record, 91 FR 82639',
             'https://www.federalregister.gov/documents/2026/12/14/2026-25444/providing-an-order-of-succession-within-the-department-of-justice',
             'Signed 2026-12-09 and published 2026-12-14 at 91 FR 82639. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-12-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 26. Executive Order 14442 - Protecting Americans From Foreign Extremism
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/12/15/2026-25588/protecting-americans-from-foreign-extremism';
  us := 'https://www.federalregister.gov/documents/2026/12/15/2026-25588/protecting-americans-from-foreign-extremism';

  SELECT id INTO m_executive_order_14442
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14442'
   LIMIT 1;

  IF m_executive_order_14442 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14442',
       'Protecting Americans From Foreign Extremism',
       'Protecting Americans From Foreign Extremism',
       'Signed 2026-12-09 and published at 91 FR 82959 on 2026-12-15. Told consular officers to consider whether visa applicants have supported crimes such as sex crimes, trafficking, or violence against police, or shown hostility toward Americans, when deciding whether to issue a visa.',
       NULL, TIMESTAMPTZ '2026-12-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14442", "frCitation": "91 FR 82959", "frDocumentNumber": "2026-25588"}'::jsonb)
    RETURNING id INTO m_executive_order_14442;
  END IF;

  IF m_executive_order_14442 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14442 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14442, 'border_security', 80, true, 'yea_supports',
         'Section 3 directs the Secretary of State to ensure consular officers consider whether an alien has engaged in, advocated, or expressed support for listed conduct, and whether immigrant visa applicants bear animus toward the citizens, culture, Government, institutions, or founding principles of the United States.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14442 AND issue_key = 'immig_legal') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14442, 'immig_legal', 55, false, 'yea_opposes',
         'Section 1 says the Nation should not welcome aliens likely to take hostile actions. Section 4 directs U.S. Citizenship and Immigration Services to adjust its guidance under the Immigration and Nationality Act provisions on adjustment of status to further the objectives of the order.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14442, 'trump', 'issued', true, TIMESTAMPTZ '2026-12-09T00:00:00Z', u,
       'Signed Executive Order 14442 on 2026-12-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14442 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-12-15T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14442 document record, 91 FR 82959',
             'https://www.federalregister.gov/documents/2026/12/15/2026-25588/protecting-americans-from-foreign-extremism',
             'Signed 2026-12-09 and published 2026-12-15 at 91 FR 82959. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-12-15T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 27. Executive Order 14443 - Establishing the National Compact To Defeat Violent Crime
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/12/16/2026-25680/establishing-the-national-compact-to-defeat-violent-crime';
  us := 'https://www.federalregister.gov/documents/2026/12/16/2026-25680/establishing-the-national-compact-to-defeat-violent-crime';

  SELECT id INTO m_executive_order_14443
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14443'
   LIMIT 1;

  IF m_executive_order_14443 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14443',
       'Establishing the National Compact To Defeat Violent Crime',
       'Establishing the National Compact To Defeat Violent Crime',
       'Signed 2026-12-10 and published at 91 FR 83169 on 2026-12-16. Created a National Compact to Defeat Violent Crime and ordered model state laws with 30-year minimum sentences for serious violent crimes, life without parole for a third serious felony, and pretrial detention for repeat felony offenders.',
       NULL, TIMESTAMPTZ '2026-12-10T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14443", "frCitation": "91 FR 83169", "frDocumentNumber": "2026-25680"}'::jsonb)
    RETURNING id INTO m_executive_order_14443;
  END IF;

  IF m_executive_order_14443 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14443 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14443, 'tough_on_crime', 90, true, 'yea_supports',
         'Section 2 directs the Attorney General to establish the Compact. Section 3 directs model State legislation including a mandatory minimum of 30 years for listed violent offenses, life imprisonment without parole for a third serious felony, and pretrial detention of certain repeat offenders.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14443 AND issue_key = 'back_police') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14443, 'back_police', 60, false, 'yea_supports',
         'Section 4 directs plans to eradicate criminal gangs with federal, state, and local coordination. Section 5 directs prioritized assistance to participating states, including discretionary grants, deployment of Federal law enforcement personnel, joint task forces, and training.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14443 AND issue_key = 'school_safety') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14443, 'school_safety', 40, false, 'yea_supports',
         'Section 3(a)(vii) directs model legislation requiring that minors who commit violent offenses on school grounds or in school-sponsored activities are expelled following appropriate disciplinary proceedings.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14443, 'trump', 'issued', true, TIMESTAMPTZ '2026-12-10T00:00:00Z', u,
       'Signed Executive Order 14443 on 2026-12-10. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14443 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-12-16T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14443 document record, 91 FR 83169',
             'https://www.federalregister.gov/documents/2026/12/16/2026-25680/establishing-the-national-compact-to-defeat-violent-crime',
             'Signed 2026-12-10 and published 2026-12-16 at 91 FR 83169. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-12-16T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 28. Executive Order 14444 - Providing for the Closing of Executive Departments and Agencies of the Federal Government on December 24, 2026
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/12/17/2026-25792/providing-for-the-closing-of-executive-departments-and-agencies-of-the-federal-government-on';
  us := 'https://www.federalregister.gov/documents/2026/12/17/2026-25792/providing-for-the-closing-of-executive-departments-and-agencies-of-the-federal-government-on';

  SELECT id INTO m_executive_order_14444
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14444'
   LIMIT 1;

  IF m_executive_order_14444 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14444',
       'Providing for the Closing of Executive Departments and Agencies of the Federal Government on December 24, 2026',
       'Providing for the Closing of Executive Departments and Agencies of the Federal Government on December 24, 2026',
       'Signed 2026-12-11 and published at 91 FR 83711 on 2026-12-17. Closed federal executive departments and agencies on December 24, 2026, and excused employees from duty that day, with holiday pay and leave rules applying.',
       NULL, TIMESTAMPTZ '2026-12-11T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14444", "frCitation": "91 FR 83711", "frDocumentNumber": "2026-25792"}'::jsonb)
    RETURNING id INTO m_executive_order_14444;
  END IF;

  IF m_executive_order_14444 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14444 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14444, 'econ_workers', 40, true, 'yea_supports',
         'Section 1 closes executive departments and agencies and excuses their employees from duty on December 24, 2026. Section 3 provides that the day falls within the scope of Executive Order 11582 and of 5 U.S.C. 5546 and 6103(b) as they relate to the pay and leave of employees.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14444, 'trump', 'issued', true, TIMESTAMPTZ '2026-12-11T00:00:00Z', u,
       'Signed Executive Order 14444 on 2026-12-11. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14444 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-12-17T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14444 document record, 91 FR 83711',
             'https://www.federalregister.gov/documents/2026/12/17/2026-25792/providing-for-the-closing-of-executive-departments-and-agencies-of-the-federal-government-on',
             'Signed 2026-12-11 and published 2026-12-17 at 91 FR 83711. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-12-17T00:00:00Z');
    END IF;
  END IF;
END $$
