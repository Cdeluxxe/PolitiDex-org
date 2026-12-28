-- -----------------------------------------------------------------------------
-- Executive Enactment Record - wave 23: Trump-only record completion, batch 6.
--    Thirty-eight second-term executive orders of President Donald J. Trump not
--    previously on file, from Executive Order 14318 through Executive Order 14361, skipping those already on file.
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
  m_executive_order_14318                  integer;
  m_executive_order_14319                  integer;
  m_executive_order_14320                  integer;
  m_executive_order_14322                  integer;
  m_executive_order_14323                  integer;
  m_executive_order_14324                  integer;
  m_executive_order_14325                  integer;
  m_executive_order_14326                  integer;
  m_executive_order_14327                  integer;
  m_executive_order_14328                  integer;
  m_executive_order_14329                  integer;
  m_executive_order_14330                  integer;
  m_executive_order_14331                  integer;
  m_executive_order_14332                  integer;
  m_executive_order_14333                  integer;
  m_executive_order_14334                  integer;
  m_executive_order_14335                  integer;
  m_executive_order_14336                  integer;
  m_executive_order_14337                  integer;
  m_executive_order_14338                  integer;
  m_executive_order_14339                  integer;
  m_executive_order_14340                  integer;
  m_executive_order_14343                  integer;
  m_executive_order_14344                  integer;
  m_executive_order_14345                  integer;
  m_executive_order_14346                  integer;
  m_executive_order_14347                  integer;
  m_executive_order_14348                  integer;
  m_executive_order_14349                  integer;
  m_executive_order_14350                  integer;
  m_executive_order_14351                  integer;
  m_executive_order_14352                  integer;
  m_executive_order_14354                  integer;
  m_executive_order_14355                  integer;
  m_executive_order_14356                  integer;
  m_executive_order_14357                  integer;
  m_executive_order_14359                  integer;
  m_executive_order_14361                  integer;
  pos            integer;
  u              text;
  us             text;
BEGIN

  -- -----------------------------------------------------------------------------
  -- 1. Executive Order 14318 - Accelerating Federal Permitting of Data Center Infrastructure
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/07/28/2025-14212/accelerating-federal-permitting-of-data-center-infrastructure';
  us := 'https://www.federalregister.gov/documents/2025/07/28/2025-14212/accelerating-federal-permitting-of-data-center-infrastructure';

  SELECT id INTO m_executive_order_14318
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14318'
   LIMIT 1;

  IF m_executive_order_14318 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14318',
       'Accelerating Federal Permitting of Data Center Infrastructure',
       'Accelerating Federal Permitting of Data Center Infrastructure',
       'Signed 2025-07-23 and published at 90 FR 35385 on 2025-07-28. Ordered faster federal permitting and financial support for large AI data centers and the components they depend on, and revoked the prior administration''s AI infrastructure order.',
       NULL, TIMESTAMPTZ '2025-07-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14318", "frCitation": "90 FR 35385", "frDocumentNumber": "2025-14212"}'::jsonb)
    RETURNING id INTO m_executive_order_14318;
  END IF;

  IF m_executive_order_14318 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14318 AND issue_key = 'datacenter_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14318, 'datacenter_growth', 90, true, 'yea_supports',
         'Section 1 makes rapid buildout of AI data centers and the infrastructure that powers them a priority by easing federal regulatory burdens. Section 3 directs the Secretary of Commerce to launch financial support for qualifying projects. Section 4 revokes Executive Order 14141.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14318 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14318, 'permitting_reform', 75, false, 'yea_supports',
         'Section 5 directs agencies to identify categorical exclusions under NEPA and directs the Council on Environmental Quality to coordinate new ones. Section 6 lets qualifying projects be placed on the FAST-41 Permitting Dashboard and moved to covered-project status.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14318 AND issue_key = 'datacenter_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14318, 'datacenter_power', 70, false, 'yea_supports',
         'Section 2(b) defines covered components to include transmission lines, natural gas pipelines, substations, and natural gas turbines, coal power equipment, nuclear power equipment, and geothermal power equipment used principally to serve a data center project.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14318 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14318, 'tech_innovation', 50, false, 'yea_supports',
         'Section 2(a) defines a data center project as a facility requiring more than 100 megawatts of new load dedicated to AI inference, training, simulation, or synthetic data generation.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14318 AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14318, 'lands_energy', 40, false, 'yea_supports',
         'Section 9 directs Interior and Energy to offer appropriate authorizations for identified sites and directs the Secretary of Defense to identify suitable sites on military installations and competitively lease available lands for qualifying projects.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14318, 'trump', 'issued', true, TIMESTAMPTZ '2025-07-23T00:00:00Z', u,
       'Signed Executive Order 14318 on 2025-07-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14318 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-07-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14318 document record, 90 FR 35385',
             'https://www.federalregister.gov/documents/2025/07/28/2025-14212/accelerating-federal-permitting-of-data-center-infrastructure',
             'Signed 2025-07-23 and published 2025-07-28 at 90 FR 35385. The register''s disposition record for this document reads: ''Revokes: EO 14141, January 14, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-07-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 2. Executive Order 14319 - Preventing Woke AI in the Federal Government
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/07/28/2025-14217/preventing-woke-ai-in-the-federal-government';
  us := 'https://www.federalregister.gov/documents/2025/07/28/2025-14217/preventing-woke-ai-in-the-federal-government';

  SELECT id INTO m_executive_order_14319
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14319'
   LIMIT 1;

  IF m_executive_order_14319 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14319',
       'Preventing Woke AI in the Federal Government',
       'Preventing Woke AI in the Federal Government',
       'Signed 2025-07-23 and published at 90 FR 35389 on 2025-07-28. Told agencies to buy only large language models that follow truth-seeking and ideological neutrality principles and that do not manipulate responses in favor of diversity, equity, and inclusion agendas.',
       NULL, TIMESTAMPTZ '2025-07-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14319", "frCitation": "90 FR 35389", "frDocumentNumber": "2025-14217"}'::jsonb)
    RETURNING id INTO m_executive_order_14319;
  END IF;

  IF m_executive_order_14319 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14319 AND issue_key = 'end_dei') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14319, 'end_dei', 85, true, 'yea_supports',
         'Section 1 describes DEI in AI as including suppression of factual information about race or sex and incorporation of critical race theory. Section 3 requires agencies to procure LLMs developed under truth-seeking and ideological neutrality principles, and says LLMs shall not manipulate responses in favor of ideological dogmas such as DEI.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14319 AND issue_key = 'ai_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14319, 'ai_regulation', 60, false, 'yea_supports',
         'Section 4 directs OMB guidance and requires agency contracts for LLMs to include terms requiring compliance with the Unbiased AI Principles, with decommissioning costs charged to the vendor after termination for noncompliance.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14319, 'trump', 'issued', true, TIMESTAMPTZ '2025-07-23T00:00:00Z', u,
       'Signed Executive Order 14319 on 2025-07-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14319 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-07-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14319 document record, 90 FR 35389',
             'https://www.federalregister.gov/documents/2025/07/28/2025-14217/preventing-woke-ai-in-the-federal-government',
             'Signed 2025-07-23 and published 2025-07-28 at 90 FR 35389. The register''s disposition record for this document reads: ''See: EO 13960, December 3, 2020''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-07-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 3. Executive Order 14320 - Promoting the Export of the American AI Technology Stack
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/07/28/2025-14218/promoting-the-export-of-the-american-ai-technology-stack';
  us := 'https://www.federalregister.gov/documents/2025/07/28/2025-14218/promoting-the-export-of-the-american-ai-technology-stack';

  SELECT id INTO m_executive_order_14320
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14320'
   LIMIT 1;

  IF m_executive_order_14320 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14320',
       'Promoting the Export of the American AI Technology Stack',
       'Promoting the Export of the American AI Technology Stack',
       'Signed 2025-07-23 and published at 90 FR 35393 on 2025-07-28. Created the American AI Exports Program to promote full-stack American AI packages, including chips, cloud services, models, and applications, to buyers abroad.',
       NULL, TIMESTAMPTZ '2025-07-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14320", "frCitation": "90 FR 35393", "frDocumentNumber": "2025-14218"}'::jsonb)
    RETURNING id INTO m_executive_order_14320;
  END IF;

  IF m_executive_order_14320 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14320 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14320, 'tech_innovation', 85, true, 'yea_supports',
         'Section 3 directs the Secretary of Commerce to establish the American AI Exports Program and to invite industry consortia to propose full-stack AI technology packages.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14320 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14320, 'econ_trade', 65, false, 'yea_supports',
         'Section 4 directs the Economic Diplomacy Action Group to mobilize federal financing tools and directs the Secretary of State to develop a strategy to promote the export of American AI technologies and standards.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14320 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14320, 'china_policy', 45, false, 'yea_supports',
         'Section 2 states the policy of preserving American leadership in AI and decreasing international dependence on AI technologies developed by our adversaries.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14320 AND issue_key = 'cybersecurity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14320, 'cybersecurity', 35, false, 'yea_supports',
         'Section 3(b)(i)(D) requires each proposal to include measures to ensure the security and cybersecurity of AI models and systems.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14320, 'trump', 'issued', true, TIMESTAMPTZ '2025-07-23T00:00:00Z', u,
       'Signed Executive Order 14320 on 2025-07-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14320 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-07-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14320 document record, 90 FR 35393',
             'https://www.federalregister.gov/documents/2025/07/28/2025-14218/promoting-the-export-of-the-american-ai-technology-stack',
             'Signed 2025-07-23 and published 2025-07-28 at 90 FR 35393. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-07-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 4. Executive Order 14322 - Saving College Sports
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/07/29/2025-14392/saving-college-sports';
  us := 'https://www.federalregister.gov/documents/2025/07/29/2025-14392/saving-college-sports';

  SELECT id INTO m_executive_order_14322
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14322'
   LIMIT 1;

  IF m_executive_order_14322 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14322',
       'Saving College Sports',
       'Saving College Sports',
       'Signed 2025-07-24 and published at 90 FR 35821 on 2025-07-29. Set an executive branch policy to preserve and, where possible, expand scholarships and roster spots in women''s and non-revenue college sports, and to bar third-party pay-for-play payments while allowing fair-market endorsement deals.',
       NULL, TIMESTAMPTZ '2025-07-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14322", "frCitation": "90 FR 35821", "frDocumentNumber": "2025-14392"}'::jsonb)
    RETURNING id INTO m_executive_order_14322;
  END IF;

  IF m_executive_order_14322 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14322 AND issue_key = 'edu_college_cost') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14322, 'edu_college_cost', 60, true, 'yea_supports',
         'Section 2 states the policy that scholarship and competition opportunities in women''s and non-revenue sports must be preserved and where possible expanded, and that third-party pay-for-play payments should not be permitted, while compensation for fair market value such as brand endorsements is not covered by that policy. Section 2(d) directs the Secretary of Education to develop a plan using regulatory, enforcement, and litigation mechanisms, including Title IX.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14322, 'trump', 'issued', true, TIMESTAMPTZ '2025-07-24T00:00:00Z', u,
       'Signed Executive Order 14322 on 2025-07-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14322 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-07-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14322 document record, 90 FR 35821',
             'https://www.federalregister.gov/documents/2025/07/29/2025-14392/saving-college-sports',
             'Signed 2025-07-24 and published 2025-07-29 at 90 FR 35821. The register''s disposition record for this document reads: ''See: EO 14400, April 3, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-07-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 5. Executive Order 14323 - Addressing Threats to the United States by the Government of Brazil
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/08/05/2025-14896/addressing-threats-to-the-united-states-by-the-government-of-brazil';
  us := 'https://www.federalregister.gov/documents/2025/08/05/2025-14896/addressing-threats-to-the-united-states-by-the-government-of-brazil';

  SELECT id INTO m_executive_order_14323
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14323'
   LIMIT 1;

  IF m_executive_order_14323 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14323',
       'Addressing Threats to the United States by the Government of Brazil',
       'Addressing Threats to the United States by the Government of Brazil',
       'Signed 2025-07-30 and published at 90 FR 37739 on 2025-08-05. Imposed an additional 40 percent duty on certain products of Brazil, citing threats to the national security, foreign policy, and economy of the United States.',
       NULL, TIMESTAMPTZ '2025-07-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14323", "frCitation": "90 FR 37739", "frDocumentNumber": "2025-14896"}'::jsonb)
    RETURNING id INTO m_executive_order_14323;
  END IF;

  IF m_executive_order_14323 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14323 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14323, 'tariffs_growth', 80, true, 'yea_supports',
         'Section 2 determines that an additional ad valorem duty rate of 40 percent shall apply to certain products of Brazil, and states that articles of Brazil shall be subject to that additional rate.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14323 AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14323, 'tariffs_authority', 60, false, 'yea_opposes',
         'The order cites the International Emergency Economic Powers Act and the National Emergencies Act as authority for the additional duty.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14323 AND issue_key = 'free_speech') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14323, 'free_speech', 55, false, 'yea_supports',
         'Section 1 says Brazilian officials issued orders to compel United States online platforms to censor accounts or content of United States persons protected by the First Amendment.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14323 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14323, 'econ_trade', 50, false, 'yea_supports',
         'Section 2 imposes the additional duty to deal with the national emergency declared in the order.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14323 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14323, 'tariffs_prices', 45, false, 'yea_opposes',
         'Section 3(a) states that the duty imposed in the order is in addition to any other duties, fees, taxes, exactions, and charges applicable to such imports, unless a section 232 action applies.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14323 AND issue_key = 'cost_living') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14323, 'cost_living', 35, false, 'yea_opposes',
         'Section 2 applies an additional 40 percent duty to articles of Brazil, and section 3 stacks it on other applicable duties.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14323, 'trump', 'issued', true, TIMESTAMPTZ '2025-07-30T00:00:00Z', u,
       'Signed Executive Order 14323 on 2025-07-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14323 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-05T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14323 document record, 90 FR 37739',
             'https://www.federalregister.gov/documents/2025/08/05/2025-14896/addressing-threats-to-the-united-states-by-the-government-of-brazil',
             'Signed 2025-07-30 and published 2025-08-05 at 90 FR 37739. The register''s disposition record for this document reads: ''See: EO 14257 of April 2, 2025; Proc. 10976, September 29, 2025; EO 14361, November 20, 2025; EO 14389, February 20, 2026; Notice of July 28, 2026 (91 FR 47929)''. The order stood as published until the later action recorded in the row below ended its additional duties. That the order stood is a fact about the record and is reported separately from what ended those duties. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-08-05T00:00:00Z');
    END IF;
    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2026-02-20T00:00:00Z',
             'President of the United States, by later executive order',
             'Federal Register — Executive Order 14389, Ending Certain Tariff Actions, 91 FR 9437',
             'https://www.federalregister.gov/documents/2026/02/25/2026-03832/ending-certain-tariff-actions',
             'Executive Order 14389, signed February 20, 2026 and published February 25, 2026, provides that the additional ad valorem duties imposed under the International Emergency Economic Powers Act by this order, as amended, "shall no longer be in effect and, as soon as practicable, shall no longer be collected." That order names this one expressly and states that the national emergency declared or described in it, and every other action taken under it that does not impose or implement those duties, are unaffected, so this row records the end of the duties and not the end of the order. Read from Executive Order 14389 itself; this is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2026-02-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 6. Executive Order 14324 - Suspending Duty-Free De Minimis Treatment for All Countries
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/08/05/2025-14897/suspending-duty-free-de-minimis-treatment-for-all-countries';
  us := 'https://www.federalregister.gov/documents/2025/08/05/2025-14897/suspending-duty-free-de-minimis-treatment-for-all-countries';

  SELECT id INTO m_executive_order_14324
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14324'
   LIMIT 1;

  IF m_executive_order_14324 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14324',
       'Suspending Duty-Free De Minimis Treatment for All Countries',
       'Suspending Duty-Free De Minimis Treatment for All Countries',
       'Signed 2025-07-30 and published at 90 FR 37775 on 2025-08-05. Ended duty-free de minimis treatment for low-value shipments from all countries and set duties on international postal shipments.',
       NULL, TIMESTAMPTZ '2025-07-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14324", "frCitation": "90 FR 37775", "frDocumentNumber": "2025-14897"}'::jsonb)
    RETURNING id INTO m_executive_order_14324;
  END IF;

  IF m_executive_order_14324 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14324 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14324, 'tariffs_growth', 85, true, 'yea_supports',
         'Section 2 provides that the duty-free de minimis exemption shall no longer apply to covered shipments regardless of value, country of origin, or mode of transportation. Section 3 sets duty methods for international postal shipments.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14324 AND issue_key = 'immig_fentanyl') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14324, 'immig_fentanyl', 65, false, 'yea_supports',
         'Section 1 describes concealment of illicit substances in low-value shipments and ties the suspension to the emergencies declared in Executive Orders 14193, 14194, and 14195.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14324 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14324, 'tariffs_prices', 55, false, 'yea_opposes',
         'Section 3 sets an ad valorem duty equal to the effective emergency tariff rate, or a specific duty of 80, 160, or 200 dollars per postal item depending on that rate.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14324 AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14324, 'tariffs_authority', 50, false, 'yea_opposes',
         'The order cites the International Emergency Economic Powers Act as authority for suspending duty-free de minimis treatment.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14324 AND issue_key = 'cost_living') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14324, 'cost_living', 45, false, 'yea_opposes',
         'Section 2 ends the de minimis exemption regardless of country of origin, and section 3 applies duties to international postal shipments.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14324 AND issue_key = 'tariffs_china') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14324, 'tariffs_china', 40, false, 'yea_supports',
         'Section 1 states that it is still necessary to continue to suspend duty-free de minimis treatment for certain goods of the PRC and Hong Kong to deal with the emergency declared in Executive Order 14195.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14324, 'trump', 'issued', true, TIMESTAMPTZ '2025-07-30T00:00:00Z', u,
       'Signed Executive Order 14324 on 2025-07-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14324 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-05T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14324 document record, 90 FR 37775',
             'https://www.federalregister.gov/documents/2025/08/05/2025-14897/suspending-duty-free-de-minimis-treatment-for-all-countries',
             'Signed 2025-07-30 and published 2025-08-05 at 90 FR 37775. The register''s disposition record for this document reads: ''Supersedes: EO 14256, April 2, 2025 (in part) See: EO 14193, February 1, 2025; EO 14194, EO 14195, February 1, 2025; February 1, 2025; EO 14200, February 5, 2025; EO 14226, March 2, 2025; EO 14227, March 2, 2025; EO 14257, April 2, 2025; EO 14289, April 29, 2025; Notice of March 24, 2026 (91 FR 15517) Amended by: EO 14388, February 20, 2026''. Executive Order 14388, signed February 20, 2026 and published February 25, 2026, revised sections 2 and 3 of this order and struck section 5, effective February 24, 2026, and continued the suspension of duty-free de minimis treatment rather than ending it. An amendment that continues the order is not a revocation or a supersession, so this order stands as amended by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-08-05T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 7. Executive Order 14325 - Amendment to Duties To Address the Flow of Illicit Drugs Across Our Northern Border
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/08/06/2025-14999/amendment-to-duties-to-address-the-flow-of-illicit-drugs-across-our-northern-border';
  us := 'https://www.federalregister.gov/documents/2025/08/06/2025-14999/amendment-to-duties-to-address-the-flow-of-illicit-drugs-across-our-northern-border';

  SELECT id INTO m_executive_order_14325
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14325'
   LIMIT 1;

  IF m_executive_order_14325 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14325',
       'Amendment to Duties To Address the Flow of Illicit Drugs Across Our Northern Border',
       'Amendment to Duties To Address the Flow of Illicit Drugs Across Our Northern Border',
       'Signed 2025-07-31 and published at 90 FR 37957 on 2025-08-06. Raised the additional duty on covered products of Canada from 25 percent to 35 percent, citing the flow of illicit drugs across the northern border.',
       NULL, TIMESTAMPTZ '2025-07-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14325", "frCitation": "90 FR 37957", "frDocumentNumber": "2025-14999"}'::jsonb)
    RETURNING id INTO m_executive_order_14325;
  END IF;

  IF m_executive_order_14325 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14325 AND issue_key = 'immig_fentanyl') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14325, 'immig_fentanyl', 80, true, 'yea_supports',
         'Section 2 provides that articles subject to the additional 25 percent duty under Executive Order 14193, as amended, shall instead be subject to an additional 35 percent duty.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14325 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14325, 'tariffs_growth', 70, false, 'yea_supports',
         'Section 2 raises the rate from 25 percent to 35 percent. Section 3 applies an additional 40 percent duty to goods determined to have been transshipped to evade the duties.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14325 AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14325, 'tariffs_authority', 55, false, 'yea_opposes',
         'The order amends duties imposed under Executive Order 14193, which cited emergency economic powers.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14325 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14325, 'tariffs_prices', 50, false, 'yea_opposes',
         'Section 2 increases the additional ad valorem rate from 25 percent to 35 percent.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14325 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14325, 'econ_trade', 40, false, 'yea_supports',
         'Section 1 recounts the duties imposed to address the flow of illicit drugs across the northern border, and section 2 raises the rate.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14325, 'trump', 'issued', true, TIMESTAMPTZ '2025-07-31T00:00:00Z', u,
       'Signed Executive Order 14325 on 2025-07-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14325 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-06T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14325 document record, 90 FR 37957',
             'https://www.federalregister.gov/documents/2025/08/06/2025-14999/amendment-to-duties-to-address-the-flow-of-illicit-drugs-across-our-northern-border',
             'Signed 2025-07-31 and published 2025-08-06 at 90 FR 37957. The register''s disposition record for this document reads: ''See: EO 14193, February 1, 2025; EO 14289, April 29, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-08-06T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 8. Executive Order 14326 - Further Modifying the Reciprocal Tariff Rates
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/08/06/2025-15010/further-modifying-the-reciprocal-tariff-rates';
  us := 'https://www.federalregister.gov/documents/2025/08/06/2025-15010/further-modifying-the-reciprocal-tariff-rates';

  SELECT id INTO m_executive_order_14326
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14326'
   LIMIT 1;

  IF m_executive_order_14326 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14326',
       'Further Modifying the Reciprocal Tariff Rates',
       'Further Modifying the Reciprocal Tariff Rates',
       'Signed 2025-07-31 and published at 90 FR 37963 on 2025-08-06. Set new partner-specific reciprocal tariff rates, including a structure that brings covered European Union goods to a 15 percent total rate when their normal duty is lower.',
       NULL, TIMESTAMPTZ '2025-07-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14326", "frCitation": "90 FR 37963", "frDocumentNumber": "2025-15010"}'::jsonb)
    RETURNING id INTO m_executive_order_14326;
  END IF;

  IF m_executive_order_14326 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14326 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14326, 'tariffs_growth', 80, true, 'yea_supports',
         'Section 2 modifies the tariff schedule as provided in the annexes and sets the European Union additional rate so that the sum of the normal duty and the additional duty is 15 percent when the normal duty is below 15 percent. Partners not listed remain at the 10 percent rate under Executive Order 14257.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14326 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14326, 'econ_trade', 60, false, 'yea_supports',
         'Section 2(b) says certain partners identified in Annex I have agreed to, or are on the verge of concluding, meaningful trade and security agreements, and remain subject to the annex rates until those agreements are concluded.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14326 AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14326, 'tariffs_authority', 50, false, 'yea_opposes',
         'The order cites the International Emergency Economic Powers Act and modifies duties imposed under Executive Order 14257.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14326 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14326, 'tariffs_prices', 40, false, 'yea_opposes',
         'Section 2 continues additional duties and terminates earlier headings so the new partner-specific rates can be implemented.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14326, 'trump', 'issued', true, TIMESTAMPTZ '2025-07-31T00:00:00Z', u,
       'Signed Executive Order 14326 on 2025-07-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14326 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-06T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14326 document record, 90 FR 37963',
             'https://www.federalregister.gov/documents/2025/08/06/2025-15010/further-modifying-the-reciprocal-tariff-rates',
             'Signed 2025-07-31 and published 2025-08-06 at 90 FR 37963. The register''s disposition record for this document reads: ''See: EO 14257, April 2, 2025; EO 14298, May 12, 2025; EO 14345, September 4, 2025; EO 14346, September 5, 2025; Notice of March 24, 2026 (91 FR 15517)''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-08-06T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 9. Executive Order 14327 - President's Council on Sports, Fitness, and Nutrition, and the Reestablishment of the Presidential Fitness Test
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/08/06/2025-15011/presidents-council-on-sports-fitness-and-nutrition-and-the-reestablishment-of-the-presidential';
  us := 'https://www.federalregister.gov/documents/2025/08/06/2025-15011/presidents-council-on-sports-fitness-and-nutrition-and-the-reestablishment-of-the-presidential';

  SELECT id INTO m_executive_order_14327
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14327'
   LIMIT 1;

  IF m_executive_order_14327 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14327',
       'President''s Council on Sports, Fitness, and Nutrition, and the Reestablishment of the Presidential Fitness Test',
       'President''s Council on Sports, Fitness, and Nutrition, and the Reestablishment of the Presidential Fitness Test',
       'Signed 2025-07-31 and published at 90 FR 37993 on 2025-08-06. Reestablished the Presidential Fitness Test and revitalized the President''s Council on Sports, Fitness, and Nutrition to address declining fitness, obesity, and chronic disease.',
       NULL, TIMESTAMPTZ '2025-07-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14327", "frCitation": "90 FR 37993", "frDocumentNumber": "2025-15011"}'::jsonb)
    RETURNING id INTO m_executive_order_14327;
  END IF;

  IF m_executive_order_14327 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14327 AND issue_key = 'healthcare') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14327, 'healthcare', 70, true, 'yea_supports',
         'Section 1, as revised, reestablishes the Presidential Fitness Test, to be administered by the Secretary of Health and Human Services with support from the Secretary of Education, and describes obesity, chronic disease, inactivity, and inadequate nutrition as being at crisis levels. Section 4 directs the council to recommend strategies for the fitness test and for youth fitness.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14327, 'trump', 'issued', true, TIMESTAMPTZ '2025-07-31T00:00:00Z', u,
       'Signed Executive Order 14327 on 2025-07-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14327 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-06T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14327 document record, 90 FR 37993',
             'https://www.federalregister.gov/documents/2025/08/06/2025-15011/presidents-council-on-sports-fitness-and-nutrition-and-the-reestablishment-of-the-presidential',
             'Signed 2025-07-31 and published 2025-08-06 at 90 FR 37993. The register''s disposition record for this document reads: ''See: EO 10830, July 24, 1959 Revokes: EO 12345, February 2, 1982; EO 13824, February 26, 2018 Amends: EO 13265, June 6, 2002''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-08-06T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 10. Executive Order 14328 - Establishing the White House Task Force on the 2028 Summer Olympics
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/08/08/2025-15193/establishing-the-white-house-task-force-on-the-2028-summer-olympics';
  us := 'https://www.federalregister.gov/documents/2025/08/08/2025-15193/establishing-the-white-house-task-force-on-the-2028-summer-olympics';

  SELECT id INTO m_executive_order_14328
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14328'
   LIMIT 1;

  IF m_executive_order_14328 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14328',
       'Establishing the White House Task Force on the 2028 Summer Olympics',
       'Establishing the White House Task Force on the 2028 Summer Olympics',
       'Signed 2025-08-05 and published at 90 FR 38597 on 2025-08-08. Created a White House task force to coordinate federal planning for security, transportation, and entry of visitors for the 2028 Summer Olympics.',
       NULL, TIMESTAMPTZ '2025-08-05T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14328", "frCitation": "90 FR 38597", "frDocumentNumber": "2025-15193"}'::jsonb)
    RETURNING id INTO m_executive_order_14328;
  END IF;

  IF m_executive_order_14328 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14328 AND issue_key = 'travel_tourism') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14328, 'travel_tourism', 75, true, 'yea_supports',
         'Section 1 says the federal government will lead an effort to ensure safety, secure borders, and transportation for visitors throughout the Games. Section 3 directs the task force to coordinate planning for security, transportation, and entry and exit processes.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14328 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14328, 'border_security', 45, false, 'yea_supports',
         'Section 1 names secure borders among the goals for visitors. Section 3(d) directs the task force to assist in planning visa processing and credentialing for foreign athletes, coaches, officials, and media.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14328, 'trump', 'issued', true, TIMESTAMPTZ '2025-08-05T00:00:00Z', u,
       'Signed Executive Order 14328 on 2025-08-05. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14328 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-08T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14328 document record, 90 FR 38597',
             'https://www.federalregister.gov/documents/2025/08/08/2025-15193/establishing-the-white-house-task-force-on-the-2028-summer-olympics',
             'Signed 2025-08-05 and published 2025-08-08 at 90 FR 38597. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-08-08T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 11. Executive Order 14329 - Addressing Threats to the United States by the Government of the Russian Federation
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/08/11/2025-15267/addressing-threats-to-the-united-states-by-the-government-of-the-russian-federation';
  us := 'https://www.federalregister.gov/documents/2025/08/11/2025-15267/addressing-threats-to-the-united-states-by-the-government-of-the-russian-federation';

  SELECT id INTO m_executive_order_14329
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14329'
   LIMIT 1;

  IF m_executive_order_14329 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14329',
       'Addressing Threats to the United States by the Government of the Russian Federation',
       'Addressing Threats to the United States by the Government of the Russian Federation',
       'Signed 2025-08-06 and published at 90 FR 38701 on 2025-08-11. Imposed an additional 25 percent duty on articles of India because India was found to be directly or indirectly importing Russian Federation oil, to deal with the emergency over Russia''s actions in Ukraine.',
       NULL, TIMESTAMPTZ '2025-08-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14329", "frCitation": "90 FR 38701", "frDocumentNumber": "2025-15267"}'::jsonb)
    RETURNING id INTO m_executive_order_14329;
  END IF;

  IF m_executive_order_14329 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14329 AND issue_key = 'russia_sanctions') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14329, 'russia_sanctions', 85, true, 'yea_supports',
         'Section 1 finds that the emergency described in Executive Order 14066 continues and determines that an additional duty on imports of articles of India, which is directly or indirectly importing Russian Federation oil, is necessary. Section 2 finds that India is importing Russian Federation oil and imposes an additional 25 percent duty.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14329 AND issue_key = 'ukraine_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14329, 'ukraine_policy', 60, false, 'yea_supports',
         'Section 1 cites Executive Order 14066, which addressed continued Russian Federation efforts to undermine the sovereignty and territorial integrity of Ukraine, and says the duty will more effectively deal with that emergency.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14329 AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14329, 'tariffs_authority', 50, false, 'yea_opposes',
         'The order cites the International Emergency Economic Powers Act as authority for the additional duty.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14329 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14329, 'tariffs_growth', 45, false, 'yea_supports',
         'Section 2 imposes an additional ad valorem rate of duty of 25 percent on articles of India.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14329 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14329, 'tariffs_prices', 40, false, 'yea_opposes',
         'Section 3(a) states that the duty is in addition to any other duties, fees, taxes, exactions, and charges, unless a section 232 action applies.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14329, 'trump', 'issued', true, TIMESTAMPTZ '2025-08-06T00:00:00Z', u,
       'Signed Executive Order 14329 on 2025-08-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14329 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-11T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14329 document record, 90 FR 38701',
             'https://www.federalregister.gov/documents/2025/08/11/2025-15267/addressing-threats-to-the-united-states-by-the-government-of-the-russian-federation',
             'Signed 2025-08-06 and published 2025-08-11 at 90 FR 38701. The register''s disposition record for this document reads: ''See: EO 14024, April 15, 2021; EO 14066, March 8, 2022; EO 14257, April 2, 2025; Proc. 10976, September 29, 2025; EO 14389, February 20, 2026; Notice of March 24, 2026 (91 FR 15515)''. The order stood as published until the later action recorded in the row below ended its additional duties. That the order stood is a fact about the record and is reported separately from what ended those duties. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-08-11T00:00:00Z');
    END IF;
    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2026-02-20T00:00:00Z',
             'President of the United States, by later executive order',
             'Federal Register — Executive Order 14389, Ending Certain Tariff Actions, 91 FR 9437',
             'https://www.federalregister.gov/documents/2026/02/25/2026-03832/ending-certain-tariff-actions',
             'Executive Order 14389, signed February 20, 2026 and published February 25, 2026, provides that the additional ad valorem duties imposed under the International Emergency Economic Powers Act by this order, as amended, "shall no longer be in effect and, as soon as practicable, shall no longer be collected." That order names this one expressly and states that the national emergency declared or described in it, and every other action taken under it that does not impose or implement those duties, are unaffected, so this row records the end of the duties and not the end of the order. Read from Executive Order 14389 itself; this is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2026-02-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 12. Executive Order 14330 - Democratizing Access to Alternative Assets for 401(k) Investors
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/08/12/2025-15340/democratizing-access-to-alternative-assets-for-401k-investors';
  us := 'https://www.federalregister.gov/documents/2025/08/12/2025-15340/democratizing-access-to-alternative-assets-for-401k-investors';

  SELECT id INTO m_executive_order_14330
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14330'
   LIMIT 1;

  IF m_executive_order_14330 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14330',
       'Democratizing Access to Alternative Assets for 401(k) Investors',
       'Democratizing Access to Alternative Assets for 401(k) Investors',
       'Signed 2025-08-07 and published at 90 FR 38921 on 2025-08-12. Directed the Labor Department to reconsider guidance that has limited 401(k) and other defined-contribution plans from offering alternative assets, so participants can have access to those investments when a fiduciary finds that appropriate.',
       NULL, TIMESTAMPTZ '2025-08-07T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14330", "frCitation": "90 FR 38921", "frDocumentNumber": "2025-15340"}'::jsonb)
    RETURNING id INTO m_executive_order_14330;
  END IF;

  IF m_executive_order_14330 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14330 AND issue_key = 'retirement_savings') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14330, 'retirement_savings', 90, true, 'yea_supports',
         'Section 2 states the policy that every American preparing for retirement should have access to funds that include alternative assets when the plan fiduciary determines that such access is appropriate. Section 3 directs the Secretary of Labor to reexamine fiduciary guidance under ERISA and to consider rescinding the December 21, 2021 Supplemental Private Equity Statement.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14330 AND issue_key = 'crypto_cbdc') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14330, 'crypto_cbdc', 45, false, 'yea_supports',
         'Section 3(a)(iii) defines alternative assets to include holdings in actively managed investment vehicles that are investing in digital assets.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14330 AND issue_key = 'financial_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14330, 'financial_regulation', 40, false, 'yea_supports',
         'Section 3(c) directs clarification of fiduciary duties and says proposed rules or guidance may include appropriately calibrated safe harbors.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14330, 'trump', 'issued', true, TIMESTAMPTZ '2025-08-07T00:00:00Z', u,
       'Signed Executive Order 14330 on 2025-08-07. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14330 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-12T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14330 document record, 90 FR 38921',
             'https://www.federalregister.gov/documents/2025/08/12/2025-15340/democratizing-access-to-alternative-assets-for-401k-investors',
             'Signed 2025-08-07 and published 2025-08-12 at 90 FR 38921. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-08-12T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 13. Executive Order 14331 - Guaranteeing Fair Banking for All Americans
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/08/12/2025-15341/guaranteeing-fair-banking-for-all-americans';
  us := 'https://www.federalregister.gov/documents/2025/08/12/2025-15341/guaranteeing-fair-banking-for-all-americans';

  SELECT id INTO m_executive_order_14331
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14331'
   LIMIT 1;

  IF m_executive_order_14331 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14331',
       'Guaranteeing Fair Banking for All Americans',
       'Guaranteeing Fair Banking for All Americans',
       'Signed 2025-08-07 and published at 90 FR 38925 on 2025-08-12. Directed federal banking regulators to remove reputation-risk concepts that could lead to politicized or unlawful debanking, and to review institutions for such practices.',
       NULL, TIMESTAMPTZ '2025-08-07T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14331", "frCitation": "90 FR 38925", "frDocumentNumber": "2025-15341"}'::jsonb)
    RETURNING id INTO m_executive_order_14331;
  END IF;

  IF m_executive_order_14331 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14331 AND issue_key = 'financial_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14331, 'financial_regulation', 85, true, 'yea_supports',
         'Section 4 directs banking regulators to remove the use of reputation risk or equivalent concepts that could result in politicized or unlawful debanking from guidance and examination materials. Section 5 directs reviews and possible remedial action.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14331 AND issue_key = 'religious_liberty') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14331, 'religious_liberty', 55, false, 'yea_supports',
         'Section 5(c) directs federal banking regulators to identify institutions that have engaged in unlawful debanking on the basis of religion and to refer such matters to the Attorney General when compliance is not obtained.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14331 AND issue_key = 'free_speech') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14331, 'free_speech', 50, false, 'yea_supports',
         'Section 2 states the policy that no American should be denied access to financial services because of constitutionally or statutorily protected beliefs, affiliations, or political views.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14331 AND issue_key = 'econ_smallbiz') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14331, 'econ_smallbiz', 40, false, 'yea_supports',
         'Section 4(b) directs the SBA to notify financial institutions in its guaranteed-loan programs to identify previous and potential clients denied service through politicized or unlawful debanking and to advise them of the renewed option to engage in those services.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14331, 'trump', 'issued', true, TIMESTAMPTZ '2025-08-07T00:00:00Z', u,
       'Signed Executive Order 14331 on 2025-08-07. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14331 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-12T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14331 document record, 90 FR 38925',
             'https://www.federalregister.gov/documents/2025/08/12/2025-15341/guaranteeing-fair-banking-for-all-americans',
             'Signed 2025-08-07 and published 2025-08-12 at 90 FR 38925. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-08-12T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 14. Executive Order 14332 - Improving Oversight of Federal Grantmaking
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/08/12/2025-15344/improving-oversight-of-federal-grantmaking';
  us := 'https://www.federalregister.gov/documents/2025/08/12/2025-15344/improving-oversight-of-federal-grantmaking';

  SELECT id INTO m_executive_order_14332
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14332'
   LIMIT 1;

  IF m_executive_order_14332 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14332',
       'Improving Oversight of Federal Grantmaking',
       'Improving Oversight of Federal Grantmaking',
       'Signed 2025-08-07 and published at 90 FR 38929 on 2025-08-12. Required senior appointees to review discretionary federal grants and funding announcements, citing wasteful grants and duplicated research.',
       NULL, TIMESTAMPTZ '2025-08-07T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14332", "frCitation": "90 FR 38929", "frDocumentNumber": "2025-15344"}'::jsonb)
    RETURNING id INTO m_executive_order_14332;
  END IF;

  IF m_executive_order_14332 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14332 AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14332, 'gov_waste', 85, true, 'yea_supports',
         'Section 1 says there is a need to strengthen oversight and coordination of agency grantmaking and to prevent waste. Section 3 requires each agency head to designate a senior appointee to review funding opportunity announcements and discretionary grants.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14332 AND issue_key = 'audit_spending') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14332, 'audit_spending', 65, false, 'yea_supports',
         'Section 3(b) directs senior appointees to review discretionary awards annually and says the review shall include an accountability mechanism for officials responsible for selection and granting of the awards.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14332 AND issue_key = 'end_dei') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14332, 'end_dei', 60, false, 'yea_supports',
         'Section 4(b)(ii) says discretionary awards shall not be used to fund racial preferences or denial of the sex binary. Section 1 cites grants for diversity, equity, and inclusion initiatives.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14332 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14332, 'gov_regulation', 35, false, 'yea_supports',
         'Section 3(a)(iv) requires review of funding announcements to ensure they include only requirements necessary for an adequate evaluation and are written in plain language.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14332, 'trump', 'issued', true, TIMESTAMPTZ '2025-08-07T00:00:00Z', u,
       'Signed Executive Order 14332 on 2025-08-07. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14332 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-12T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14332 document record, 90 FR 38929',
             'https://www.federalregister.gov/documents/2025/08/12/2025-15344/improving-oversight-of-federal-grantmaking',
             'Signed 2025-08-07 and published 2025-08-12 at 90 FR 38929. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-08-12T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 15. Executive Order 14333 - Declaring a Crime Emergency in the District of Columbia
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/08/14/2025-15550/declaring-a-crime-emergency-in-the-district-of-columbia';
  us := 'https://www.federalregister.gov/documents/2025/08/14/2025-15550/declaring-a-crime-emergency-in-the-district-of-columbia';

  SELECT id INTO m_executive_order_14333
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14333'
   LIMIT 1;

  IF m_executive_order_14333 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14333',
       'Declaring a Crime Emergency in the District of Columbia',
       'Declaring a Crime Emergency in the District of Columbia',
       'Signed 2025-08-11 and published at 90 FR 39301 on 2025-08-14. Declared a crime emergency in the District of Columbia and required the mayor to provide the Metropolitan Police Department for federal purposes for the maximum period allowed under the Home Rule Act.',
       NULL, TIMESTAMPTZ '2025-08-11T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14333", "frCitation": "90 FR 39301", "frDocumentNumber": "2025-15550"}'::jsonb)
    RETURNING id INTO m_executive_order_14333;
  END IF;

  IF m_executive_order_14333 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14333 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14333, 'tough_on_crime', 90, true, 'yea_supports',
         'Section 2 determines that special conditions of an emergency nature exist and directs the mayor to provide the services of the Metropolitan Police force for federal purposes for the maximum period permitted under section 740 of the Home Rule Act. Section 3 delegates that presidential authority to the Attorney General.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14333 AND issue_key = 'back_police') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14333, 'back_police', 65, false, 'yea_supports',
         'Section 3 provides that the mayor shall provide such services of the Metropolitan Police force as the Attorney General may deem necessary and appropriate.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14333, 'trump', 'issued', true, TIMESTAMPTZ '2025-08-11T00:00:00Z', u,
       'Signed Executive Order 14333 on 2025-08-11. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14333 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14333 document record, 90 FR 39301',
             'https://www.federalregister.gov/documents/2025/08/14/2025-15550/declaring-a-crime-emergency-in-the-district-of-columbia',
             'Signed 2025-08-11 and published 2025-08-14 at 90 FR 39301. The register''s disposition record for this document reads: ''See: EO 14339, August 25, 2025; EO 14340, August 25, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-08-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 16. Executive Order 14334 - Further Modifying Reciprocal Tariff Rates To Reflect Ongoing Discussions With the People's Republic of China
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/08/14/2025-15554/further-modifying-reciprocal-tariff-rates-to-reflect-ongoing-discussions-with-the-peoples-republic';
  us := 'https://www.federalregister.gov/documents/2025/08/14/2025-15554/further-modifying-reciprocal-tariff-rates-to-reflect-ongoing-discussions-with-the-peoples-republic';

  SELECT id INTO m_executive_order_14334
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14334'
   LIMIT 1;

  IF m_executive_order_14334 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14334',
       'Further Modifying Reciprocal Tariff Rates To Reflect Ongoing Discussions With the People''s Republic of China',
       'Further Modifying Reciprocal Tariff Rates To Reflect Ongoing Discussions With the People''s Republic of China',
       'Signed 2025-08-11 and published at 90 FR 39305 on 2025-08-14. Continued the suspension of the higher country-specific reciprocal duty on goods of China until November 10, 2025, while discussions with China continued.',
       NULL, TIMESTAMPTZ '2025-08-11T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14334", "frCitation": "90 FR 39305", "frDocumentNumber": "2025-15554"}'::jsonb)
    RETURNING id INTO m_executive_order_14334;
  END IF;

  IF m_executive_order_14334 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14334 AND issue_key = 'tariffs_china') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14334, 'tariffs_china', 80, true, 'yea_opposes',
         'Section 2 continues the suspension of heading 9903.01.63 and the related note until 12:01 a.m. eastern standard time on November 10, 2025.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14334 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14334, 'china_policy', 55, false, 'yea_supports',
         'Section 1 recounts discussions with the People''s Republic of China and the earlier suspension ordered in Executive Order 14298.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14334 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14334, 'tariffs_prices', 50, false, 'yea_supports',
         'Section 2 continues the suspension of the country-specific ad valorem rate of duty.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14334 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14334, 'econ_trade', 45, false, 'yea_supports',
         'Section 1 describes the suspension as reflecting ongoing discussions with the People''s Republic of China.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14334 AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14334, 'tariffs_authority', 40, false, 'yea_opposes',
         'The order cites the International Emergency Economic Powers Act.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14334, 'trump', 'issued', true, TIMESTAMPTZ '2025-08-11T00:00:00Z', u,
       'Signed Executive Order 14334 on 2025-08-11. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14334 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14334 document record, 90 FR 39305',
             'https://www.federalregister.gov/documents/2025/08/14/2025-15554/further-modifying-reciprocal-tariff-rates-to-reflect-ongoing-discussions-with-the-peoples-republic',
             'Signed 2025-08-11 and published 2025-08-14 at 90 FR 39305. The register''s disposition record for this document reads: ''See: EO 14257, April 2, 2025; EO 14259, April 8, 2025; EO 14266, April 9, 2025; EO 14298, May 12, 2025; Notice of March 24, 2026 (91 FR 15517)''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-08-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 17. Executive Order 14335 - Enabling Competition in the Commercial Space Industry
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/08/19/2025-15822/enabling-competition-in-the-commercial-space-industry';
  us := 'https://www.federalregister.gov/documents/2025/08/19/2025-15822/enabling-competition-in-the-commercial-space-industry';

  SELECT id INTO m_executive_order_14335
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14335'
   LIMIT 1;

  IF m_executive_order_14335 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14335',
       'Enabling Competition in the Commercial Space Industry',
       'Enabling Competition in the Commercial Space Industry',
       'Signed 2025-08-13 and published at 90 FR 40219 on 2025-08-19. Directed faster license and permit approvals for commercial space launch, reentry, spaceports, and novel space activities, to increase launch cadence by 2030.',
       NULL, TIMESTAMPTZ '2025-08-13T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14335", "frCitation": "90 FR 40219", "frDocumentNumber": "2025-15822"}'::jsonb)
    RETURNING id INTO m_executive_order_14335;
  END IF;

  IF m_executive_order_14335 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14335 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14335, 'tech_innovation', 80, true, 'yea_supports',
         'Section 2 states the policy of enabling a competitive launch marketplace and substantially increasing commercial space launch cadence and novel space activities by 2030 by streamlining license and permit approvals.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14335 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14335, 'permitting_reform', 70, false, 'yea_supports',
         'Section 3 directs the Secretary of Transportation to eliminate or expedite environmental reviews for launch and reentry licenses and to consider categorical exclusions. Section 4 directs expedited environmental and administrative reviews for spaceport development.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14335 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14335, 'gov_regulation', 55, false, 'yea_supports',
         'Section 3(b) directs reevaluation of 14 CFR Part 450. Section 5 directs the Secretary of Commerce to propose a process for individualized mission authorizations for novel space activities.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14335 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14335, 'strong_defense', 40, false, 'yea_supports',
         'Section 4(b) directs a memorandum of understanding that aligns spaceport reviews and preserves required Federal space-exploration and National Security Space Launch capacity.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14335, 'trump', 'issued', true, TIMESTAMPTZ '2025-08-13T00:00:00Z', u,
       'Signed Executive Order 14335 on 2025-08-13. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14335 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-19T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14335 document record, 90 FR 40219',
             'https://www.federalregister.gov/documents/2025/08/19/2025-15822/enabling-competition-in-the-commercial-space-industry',
             'Signed 2025-08-13 and published 2025-08-19 at 90 FR 40219. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-08-19T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 18. Executive Order 14336 - Ensuring American Pharmaceutical Supply Chain Resilience by Filling the Strategic Active Pharmaceutical Ingredients Reserve
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/08/19/2025-15823/ensuring-american-pharmaceutical-supply-chain-resilience-by-filling-the-strategic-active';
  us := 'https://www.federalregister.gov/documents/2025/08/19/2025-15823/ensuring-american-pharmaceutical-supply-chain-resilience-by-filling-the-strategic-active';

  SELECT id INTO m_executive_order_14336
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14336'
   LIMIT 1;

  IF m_executive_order_14336 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14336',
       'Ensuring American Pharmaceutical Supply Chain Resilience by Filling the Strategic Active Pharmaceutical Ingredients Reserve',
       'Ensuring American Pharmaceutical Supply Chain Resilience by Filling the Strategic Active Pharmaceutical Ingredients Reserve',
       'Signed 2025-08-13 and published at 90 FR 40223 on 2025-08-19. Directed the health preparedness office to ready the Strategic Active Pharmaceutical Ingredients Reserve and obtain a six-month supply of ingredients for about 26 critical drugs, with a preference for domestic manufacture.',
       NULL, TIMESTAMPTZ '2025-08-13T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14336", "frCitation": "90 FR 40223", "frDocumentNumber": "2025-15823"}'::jsonb)
    RETURNING id INTO m_executive_order_14336;
  END IF;

  IF m_executive_order_14336 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14336 AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14336, 'pandemic_preparedness', 80, true, 'yea_supports',
         'Section 2 directs the ASPR to list approximately 26 critical drugs, ready the SAPIR repository, and obtain a 6-month supply of the APIs needed to make those drugs, with a preference for domestically manufactured APIs.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14336 AND issue_key = 'healthcare') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14336, 'healthcare', 55, false, 'yea_supports',
         'Section 1 says only about 10 percent of APIs by volume for finished drug products used in the United States are made here, and that filling the reserve can encourage domestic production.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14336 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14336, 'econ_trade', 40, false, 'yea_supports',
         'Section 1 says filling the reserve will insulate the United States from the concentration of foreign, sometimes adversary, nations in the supply of key starting materials.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14336, 'trump', 'issued', true, TIMESTAMPTZ '2025-08-13T00:00:00Z', u,
       'Signed Executive Order 14336 on 2025-08-13. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14336 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-19T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14336 document record, 90 FR 40223',
             'https://www.federalregister.gov/documents/2025/08/19/2025-15823/ensuring-american-pharmaceutical-supply-chain-resilience-by-filling-the-strategic-active',
             'Signed 2025-08-13 and published 2025-08-19 at 90 FR 40223. The register''s disposition record for this document reads: ''See: EO 13944, August 6, 2020''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-08-19T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 19. Executive Order 14337 - Revocation of Executive Order on Competition
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/08/19/2025-15824/revocation-of-executive-order-on-competition';
  us := 'https://www.federalregister.gov/documents/2025/08/19/2025-15824/revocation-of-executive-order-on-competition';

  SELECT id INTO m_executive_order_14337
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14337'
   LIMIT 1;

  IF m_executive_order_14337 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14337',
       'Revocation of Executive Order on Competition',
       'Revocation of Executive Order on Competition',
       'Signed 2025-08-13 and published at 90 FR 40227 on 2025-08-19. Revoked the 2021 executive order on promoting competition in the American economy.',
       NULL, TIMESTAMPTZ '2025-08-13T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14337", "frCitation": "90 FR 40227", "frDocumentNumber": "2025-15824"}'::jsonb)
    RETURNING id INTO m_executive_order_14337;
  END IF;

  IF m_executive_order_14337 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14337 AND issue_key = 'antitrust_big_tech') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14337, 'antitrust_big_tech', 70, true, 'yea_opposes',
         'Section 1 revokes Executive Order 14036 of July 9, 2021, Promoting Competition in the American Economy. The revocation ends that order''s competition directives.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14337, 'trump', 'issued', true, TIMESTAMPTZ '2025-08-13T00:00:00Z', u,
       'Signed Executive Order 14337 on 2025-08-13. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14337 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-19T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14337 document record, 90 FR 40227',
             'https://www.federalregister.gov/documents/2025/08/19/2025-15824/revocation-of-executive-order-on-competition',
             'Signed 2025-08-13 and published 2025-08-19 at 90 FR 40227. The register''s disposition record for this document reads: ''Revokes: EO 14036 of July 9, 2021''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-08-19T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 20. Executive Order 14338 - Improving Our Nation Through Better Design
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/08/26/2025-16396/improving-our-nation-through-better-design';
  us := 'https://www.federalregister.gov/documents/2025/08/26/2025-16396/improving-our-nation-through-better-design';

  SELECT id INTO m_executive_order_14338
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14338'
   LIMIT 1;

  IF m_executive_order_14338 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14338',
       'Improving Our Nation Through Better Design',
       'Improving Our Nation Through Better Design',
       'Signed 2025-08-21 and published at 90 FR 41759 on 2025-08-26. Created a National Design Studio and a Chief Design Officer to improve federal websites and physical sites and to advise agencies on reducing duplicative design costs.',
       NULL, TIMESTAMPTZ '2025-08-21T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14338", "frCitation": "90 FR 41759", "frDocumentNumber": "2025-16396"}'::jsonb)
    RETURNING id INTO m_executive_order_14338;
  END IF;

  IF m_executive_order_14338 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14338 AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14338, 'gov_waste', 60, true, 'yea_supports',
         'Section 1 announces America by Design and says the National Design Studio will advise agencies on how to reduce duplicative design costs. Section 3 directs agencies to prioritize websites and physical sites that have a major impact on everyday lives and to comply with the 21st Century Integrated Digital Experience Act.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14338, 'trump', 'issued', true, TIMESTAMPTZ '2025-08-21T00:00:00Z', u,
       'Signed Executive Order 14338 on 2025-08-21. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14338 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-26T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14338 document record, 90 FR 41759',
             'https://www.federalregister.gov/documents/2025/08/26/2025-16396/improving-our-nation-through-better-design',
             'Signed 2025-08-21 and published 2025-08-26 at 90 FR 41759. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-08-26T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 21. Executive Order 14339 - Additional Measures To Address the Crime Emergency in the District of Columbia
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/08/28/2025-16614/additional-measures-to-address-the-crime-emergency-in-the-district-of-columbia';
  us := 'https://www.federalregister.gov/documents/2025/08/28/2025-16614/additional-measures-to-address-the-crime-emergency-in-the-district-of-columbia';

  SELECT id INTO m_executive_order_14339
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14339'
   LIMIT 1;

  IF m_executive_order_14339 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14339',
       'Additional Measures To Address the Crime Emergency in the District of Columbia',
       'Additional Measures To Address the Crime Emergency in the District of Columbia',
       'Signed 2025-08-25 and published at 90 FR 42121 on 2025-08-28. Ordered more Park Police officers and prosecutors in the District of Columbia, and specialized public-safety units, to address the crime emergency declared earlier.',
       NULL, TIMESTAMPTZ '2025-08-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14339", "frCitation": "90 FR 42121", "frDocumentNumber": "2025-16614"}'::jsonb)
    RETURNING id INTO m_executive_order_14339;
  END IF;

  IF m_executive_order_14339 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14339 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14339, 'tough_on_crime', 85, true, 'yea_supports',
         'Section 2 directs the National Park Service to hire additional United States Park Police in the District and directs the United States Attorney to hire additional prosecutors focused on violent and property crimes. It also directs specialized units dedicated to public safety and order.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14339 AND issue_key = 'back_police') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14339, 'back_police', 70, false, 'yea_supports',
         'Section 2(a) directs hiring of additional United States Park Police. Section 2(c) directs law enforcement agencies on the D.C. Safe and Beautiful Task Force to create specialized units dedicated to public safety.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14339 AND issue_key = 'guard_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14339, 'guard_authority', 60, false, 'yea_supports',
         'Section 2(d) directs the Secretary of Defense to create a specialized unit within the District of Columbia National Guard subject to activation under Title 32, and to ensure state Guard members are available for rapid mobilization to assist law enforcement.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14339, 'trump', 'issued', true, TIMESTAMPTZ '2025-08-25T00:00:00Z', u,
       'Signed Executive Order 14339 on 2025-08-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14339 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14339 document record, 90 FR 42121',
             'https://www.federalregister.gov/documents/2025/08/28/2025-16614/additional-measures-to-address-the-crime-emergency-in-the-district-of-columbia',
             'Signed 2025-08-25 and published 2025-08-28 at 90 FR 42121. The register''s disposition record for this document reads: ''See: EO 14252, March 27, 2025; EO 14333, August 11, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-08-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 22. Executive Order 14340 - Measures To End Cashless Bail and Enforce the Law in the District of Columbia
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/08/28/2025-16615/measures-to-end-cashless-bail-and-enforce-the-law-in-the-district-of-columbia';
  us := 'https://www.federalregister.gov/documents/2025/08/28/2025-16615/measures-to-end-cashless-bail-and-enforce-the-law-in-the-district-of-columbia';

  SELECT id INTO m_executive_order_14340
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14340'
   LIMIT 1;

  IF m_executive_order_14340 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14340',
       'Measures To End Cashless Bail and Enforce the Law in the District of Columbia',
       'Measures To End Cashless Bail and Enforce the Law in the District of Columbia',
       'Signed 2025-08-25 and published at 90 FR 42125 on 2025-08-28. Directed federal officers to hold arrestees in the District of Columbia in federal custody and seek pretrial detention where possible, and directed pressure on the District if it continues to prohibit cash bail.',
       NULL, TIMESTAMPTZ '2025-08-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14340", "frCitation": "90 FR 42125", "frDocumentNumber": "2025-16615"}'::jsonb)
    RETURNING id INTO m_executive_order_14340;
  END IF;

  IF m_executive_order_14340 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14340 AND issue_key = 'bail_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14340, 'bail_reform', 85, true, 'yea_opposes',
         'Section 1 states the policy of ending cashless bail and ensuring pretrial detention of suspects who threaten public safety. Section 2 directs federal law enforcement to hold arrestees in federal custody and pursue pretrial detention whenever possible. Section 3 directs the Attorney General to determine whether the District continues to prohibit cash bail and, if so, directs agencies to identify actions to press the District to change that policy.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14340 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14340, 'tough_on_crime', 70, false, 'yea_supports',
         'Section 3 lists violent or sexual offenses such as rape, murder, carjacking, and assault, and property offenses such as burglary, looting, and vandalism, as cases where cashless release is at issue.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14340, 'trump', 'issued', true, TIMESTAMPTZ '2025-08-25T00:00:00Z', u,
       'Signed Executive Order 14340 on 2025-08-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14340 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14340 document record, 90 FR 42125',
             'https://www.federalregister.gov/documents/2025/08/28/2025-16615/measures-to-end-cashless-bail-and-enforce-the-law-in-the-district-of-columbia',
             'Signed 2025-08-25 and published 2025-08-28 at 90 FR 42125. The register''s disposition record for this document reads: ''See: EO 14252, March 27, 2025; EO 14333, August 11, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-08-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 23. Executive Order 14343 - Further Exclusions From the Federal Labor- Management Relations Program
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/09/03/2025-16924/further-exclusions-from-the-federal-labor--management-relations-program';
  us := 'https://www.federalregister.gov/documents/2025/09/03/2025-16924/further-exclusions-from-the-federal-labor--management-relations-program';

  SELECT id INTO m_executive_order_14343
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14343'
   LIMIT 1;

  IF m_executive_order_14343 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14343',
       'Further Exclusions From the Federal Labor- Management Relations Program',
       'Further Exclusions From the Federal Labor- Management Relations Program',
       'Signed 2025-08-28 and published at 90 FR 42683 on 2025-09-03. Excluded additional federal units from labor-management relations programs, including Bureau of Reclamation hydropower units, Commerce trade and patent offices, weather and satellite units, NASA, and the U.S. Agency for Global Media.',
       NULL, TIMESTAMPTZ '2025-08-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14343", "frCitation": "90 FR 42683", "frDocumentNumber": "2025-16924"}'::jsonb)
    RETURNING id INTO m_executive_order_14343;
  END IF;

  IF m_executive_order_14343 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14343 AND issue_key = 'union_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14343, 'union_rights', 85, true, 'yea_opposes',
         'Section 1 determines that the listed agencies and subdivisions have a primary function of intelligence, counterintelligence, investigative, or national security work and that the labor-management statute cannot be applied to them consistently with national security. Section 2 amends Executive Order 12171 to add those exclusions.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14343 AND issue_key = 'civil_service_control') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14343, 'civil_service_control', 60, false, 'yea_supports',
         'Section 2 adds the listed units to the exclusions from the Federal Labor-Management Relations Program.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14343, 'trump', 'issued', true, TIMESTAMPTZ '2025-08-28T00:00:00Z', u,
       'Signed Executive Order 14343 on 2025-08-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14343 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-09-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14343 document record, 90 FR 42683',
             'https://www.federalregister.gov/documents/2025/09/03/2025-16924/further-exclusions-from-the-federal-labor--management-relations-program',
             'Signed 2025-08-28 and published 2025-09-03 at 90 FR 42683. The register''s disposition record for this document reads: ''Amends: EO 12171, November 19, 1979 See: EO 14251, March 27, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-09-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 24. Executive Order 14344 - Making Federal Architecture Beautiful Again
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/09/03/2025-16928/making-federal-architecture-beautiful-again';
  us := 'https://www.federalregister.gov/documents/2025/09/03/2025-16928/making-federal-architecture-beautiful-again';

  SELECT id INTO m_executive_order_14344
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14344'
   LIMIT 1;

  IF m_executive_order_14344 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14344',
       'Making Federal Architecture Beautiful Again',
       'Making Federal Architecture Beautiful Again',
       'Signed 2025-08-28 and published at 90 FR 42685 on 2025-09-03. Set traditional and classical architecture as the preferred style for federal public buildings, citing the Founders'' use of classical design to connect public buildings with civic virtue.',
       NULL, TIMESTAMPTZ '2025-08-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14344", "frCitation": "90 FR 42685", "frDocumentNumber": "2025-16928"}'::jsonb)
    RETURNING id INTO m_executive_order_14344;
  END IF;

  IF m_executive_order_14344 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14344 AND issue_key = 'civics_education') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14344, 'civics_education', 55, true, 'yea_supports',
         'Section 1 describes classical architecture as a way to remind citizens of their rights and responsibilities. Section 2 states that architecture, particularly traditional and classical architecture, that uplifts public spaces and is visually identifiable as civic is the preferred architecture, and that classical architecture shall be the preferred and default architecture in the District of Columbia absent exceptional factors.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14344, 'trump', 'issued', true, TIMESTAMPTZ '2025-08-28T00:00:00Z', u,
       'Signed Executive Order 14344 on 2025-08-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14344 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-09-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14344 document record, 90 FR 42685',
             'https://www.federalregister.gov/documents/2025/09/03/2025-16928/making-federal-architecture-beautiful-again',
             'Signed 2025-08-28 and published 2025-09-03 at 90 FR 42685. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-09-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 25. Executive Order 14345 - Implementing the United States-Japan Agreement
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/09/09/2025-17389/implementing-the-united-states-japan-agreement';
  us := 'https://www.federalregister.gov/documents/2025/09/09/2025-17389/implementing-the-united-states-japan-agreement';

  SELECT id INTO m_executive_order_14345
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14345'
   LIMIT 1;

  IF m_executive_order_14345 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14345',
       'Implementing the United States-Japan Agreement',
       'Implementing the United States-Japan Agreement',
       'Signed 2025-09-04 and published at 90 FR 43535 on 2025-09-09. Implemented the United States-Japan framework agreement by setting a baseline tariff treatment for Japanese goods and separate treatment for aerospace, automobiles, and certain other products.',
       NULL, TIMESTAMPTZ '2025-09-04T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14345", "frCitation": "90 FR 43535", "frDocumentNumber": "2025-17389"}'::jsonb)
    RETURNING id INTO m_executive_order_14345;
  END IF;

  IF m_executive_order_14345 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14345 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14345, 'econ_trade', 80, true, 'yea_supports',
         'Section 1 describes the framework agreement. Section 2 sets the additional duty on products of Japan so that the total reaches 15 percent when the normal duty is lower, in lieu of earlier reciprocal duties. Section 3 ends listed tariffs on Japanese civil aircraft products. Section 4 sets automobile duty treatment.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14345 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14345, 'tariffs_growth', 60, false, 'yea_supports',
         'Section 1 says the United States will apply a baseline 15 percent tariff on nearly all Japanese imports, with separate treatment for automobiles, aerospace, generic pharmaceuticals, and certain natural resources.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14345 AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14345, 'tariffs_authority', 45, false, 'yea_opposes',
         'The order cites trade and emergency authorities and modifies duties imposed under Executive Order 14257 and section 232 proclamations.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14345 AND issue_key = 'health_drug_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14345, 'health_drug_prices', 35, false, 'yea_supports',
         'Section 5 authorizes modification of the reciprocal tariff rate to zero percent for products of Japan that are generic pharmaceuticals, generic pharmaceutical ingredients, and generic pharmaceutical chemical precursors.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14345, 'trump', 'issued', true, TIMESTAMPTZ '2025-09-04T00:00:00Z', u,
       'Signed Executive Order 14345 on 2025-09-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14345 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-09-09T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14345 document record, 90 FR 43535',
             'https://www.federalregister.gov/documents/2025/09/09/2025-17389/implementing-the-united-states-japan-agreement',
             'Signed 2025-09-04 and published 2025-09-09 at 90 FR 43535. The register''s disposition record for this document reads: ''See: EO 14257, April 2, 2025; Proc. 9704, March 8, 2018; Proc. 9705, March 8, 2018; Proc. 9888, May 17, 2019; Proc. 10962, July 30, 2025; EO 14326, July 31, 2025; Notice of March 24, 2026 (91 FR 15517)''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-09-09T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 26. Executive Order 14346 - Modifying the Scope of Reciprocal Tariffs and Establishing Procedures for Implementing Trade and Security Agreements
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/09/10/2025-17507/modifying-the-scope-of-reciprocal-tariffs-and-establishing-procedures-for-implementing-trade-and';
  us := 'https://www.federalregister.gov/documents/2025/09/10/2025-17507/modifying-the-scope-of-reciprocal-tariffs-and-establishing-procedures-for-implementing-trade-and';

  SELECT id INTO m_executive_order_14346
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14346'
   LIMIT 1;

  IF m_executive_order_14346 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14346',
       'Modifying the Scope of Reciprocal Tariffs and Establishing Procedures for Implementing Trade and Security Agreements',
       'Modifying the Scope of Reciprocal Tariffs and Establishing Procedures for Implementing Trade and Security Agreements',
       'Signed 2025-09-05 and published at 90 FR 43737 on 2025-09-10. Updated the list of goods excluded from reciprocal tariffs and set procedures for Commerce and the Trade Representative to implement trade and security framework and final agreements.',
       NULL, TIMESTAMPTZ '2025-09-05T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14346", "frCitation": "90 FR 43737", "frDocumentNumber": "2025-17507"}'::jsonb)
    RETURNING id INTO m_executive_order_14346;
  END IF;

  IF m_executive_order_14346 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14346 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14346, 'econ_trade', 80, true, 'yea_supports',
         'Section 2 attaches an updated Annex II of goods not subject to the reciprocal duties. Sections 3 and 4 direct the Secretary of Commerce and the United States Trade Representative to implement framework and final agreements.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14346 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14346, 'tariffs_growth', 60, false, 'yea_supports',
         'Section 1 says modifications of tariffs required to implement framework agreements are necessary to deal with the emergency declared in Executive Order 14257, and says that except in rare circumstances the scope of the reciprocal tariff will not be narrowed before a final agreement.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14346 AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14346, 'tariffs_authority', 45, false, 'yea_opposes',
         'The order cites the International Emergency Economic Powers Act and section 232 proclamations.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14346, 'trump', 'issued', true, TIMESTAMPTZ '2025-09-05T00:00:00Z', u,
       'Signed Executive Order 14346 on 2025-09-05. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14346 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-09-10T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14346 document record, 90 FR 43737',
             'https://www.federalregister.gov/documents/2025/09/10/2025-17507/modifying-the-scope-of-reciprocal-tariffs-and-establishing-procedures-for-implementing-trade-and',
             'Signed 2025-09-05 and published 2025-09-10 at 90 FR 43737. The register''s disposition record for this document reads: ''See: Proc. 9704, March 8, 2018; Proc. 9705, March 8, 2018; Proc. 9888, May 17, 2019; EO 14257, April 2, 2025; Proc. 10962, July 30, 2025; EO 14326, July 31, 2025; Proc. 10976, September 29, 2025; EO 14360, November 14, 2025; Proc. 10999, December 29, 2025; Notice of March 24, 2026 (91 FR 15517)''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-09-10T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 27. Executive Order 14347 - Restoring the United States Department of War
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/09/10/2025-17508/restoring-the-united-states-department-of-war';
  us := 'https://www.federalregister.gov/documents/2025/09/10/2025-17508/restoring-the-united-states-department-of-war';

  SELECT id INTO m_executive_order_14347
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14347'
   LIMIT 1;

  IF m_executive_order_14347 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14347',
       'Restoring the United States Department of War',
       'Restoring the United States Department of War',
       'Signed 2025-09-05 and published at 90 FR 43893 on 2025-09-10. Authorized the Department of Defense and the Secretary of Defense to use the secondary titles Department of War and Secretary of War, while leaving statutory names unchanged until Congress acts.',
       NULL, TIMESTAMPTZ '2025-09-05T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14347", "frCitation": "90 FR 43893", "frDocumentNumber": "2025-17508"}'::jsonb)
    RETURNING id INTO m_executive_order_14347;
  END IF;

  IF m_executive_order_14347 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14347 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14347, 'strong_defense', 70, true, 'yea_supports',
         'Section 2 authorizes use of the secondary titles in official correspondence, public communications, ceremonial contexts, and non-statutory documents, and states that statutory references remain controlling until changed by law. Section 1 says the name Department of War signals strength and resolve.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14347, 'trump', 'issued', true, TIMESTAMPTZ '2025-09-05T00:00:00Z', u,
       'Signed Executive Order 14347 on 2025-09-05. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14347 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-09-10T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14347 document record, 90 FR 43893',
             'https://www.federalregister.gov/documents/2025/09/10/2025-17508/restoring-the-united-states-department-of-war',
             'Signed 2025-09-05 and published 2025-09-10 at 90 FR 43893. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-09-10T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 28. Executive Order 14348 - Strengthening Efforts To Protect U.S. Nationals From Wrongful Detention Abroad
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/09/10/2025-17509/strengthening-efforts-to-protect-us-nationals-from-wrongful-detention-abroad';
  us := 'https://www.federalregister.gov/documents/2025/09/10/2025-17509/strengthening-efforts-to-protect-us-nationals-from-wrongful-detention-abroad';

  SELECT id INTO m_executive_order_14348
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14348'
   LIMIT 1;

  IF m_executive_order_14348 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14348',
       'Strengthening Efforts To Protect U.S. Nationals From Wrongful Detention Abroad',
       'Strengthening Efforts To Protect U.S. Nationals From Wrongful Detention Abroad',
       'Signed 2025-09-05 and published at 90 FR 43895 on 2025-09-10. Authorized the Secretary of State to designate countries as State Sponsors of Wrongful Detention and to respond with sanctions, visa restrictions, and other measures to protect United States nationals detained abroad.',
       NULL, TIMESTAMPTZ '2025-09-05T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14348", "frCitation": "90 FR 43895", "frDocumentNumber": "2025-17509"}'::jsonb)
    RETURNING id INTO m_executive_order_14348;
  END IF;

  IF m_executive_order_14348 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14348 AND issue_key = 'america_first') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14348, 'america_first', 70, true, 'yea_supports',
         'Section 1 says the United States will use every tool available to curb wrongful detention of U.S. nationals and describes such detentions as attacks on sovereignty. Section 2 sets criteria for designation. Section 3 lists responses including sanctions under emergency economic powers, visa ineligibility, and passport travel restrictions.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14348, 'trump', 'issued', true, TIMESTAMPTZ '2025-09-05T00:00:00Z', u,
       'Signed Executive Order 14348 on 2025-09-05. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14348 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-09-10T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14348 document record, 90 FR 43895',
             'https://www.federalregister.gov/documents/2025/09/10/2025-17509/strengthening-efforts-to-protect-us-nationals-from-wrongful-detention-abroad',
             'Signed 2025-09-05 and published 2025-09-10 at 90 FR 43895. The register''s disposition record for this document reads: ''See: EO 11295, August 5, 1966''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-09-10T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 29. Executive Order 14349 - Establishing an Emergency Board To Investigate Disputes Between the Long Island Rail Road Company and Certain of Its Employees Represented by Certain Labor Organizations
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/09/23/2025-18479/establishing-an-emergency-board-to-investigate-disputes-between-the-long-island-rail-road-company';
  us := 'https://www.federalregister.gov/documents/2025/09/23/2025-18479/establishing-an-emergency-board-to-investigate-disputes-between-the-long-island-rail-road-company';

  SELECT id INTO m_executive_order_14349
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14349'
   LIMIT 1;

  IF m_executive_order_14349 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14349',
       'Establishing an Emergency Board To Investigate Disputes Between the Long Island Rail Road Company and Certain of Its Employees Represented by Certain Labor Organizations',
       'Establishing an Emergency Board To Investigate Disputes Between the Long Island Rail Road Company and Certain of Its Employees Represented by Certain Labor Organizations',
       'Signed 2025-09-16 and published at 90 FR 45901 on 2025-09-23. Created an emergency board under the Railway Labor Act to investigate and report on disputes between the Long Island Rail Road and unions representing certain of its employees, and barred changes in disputed conditions for 120 days except by agreement.',
       NULL, TIMESTAMPTZ '2025-09-16T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14349", "frCitation": "90 FR 45901", "frDocumentNumber": "2025-18479"}'::jsonb)
    RETURNING id INTO m_executive_order_14349;
  END IF;

  IF m_executive_order_14349 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14349 AND issue_key = 'union_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14349, 'union_rights', 60, true, 'yea_supports',
         'The order states that parties empowered by the Railway Labor Act requested an emergency board. Section 1 establishes the board. Section 3 provides that for 120 days no change in the conditions out of which the disputes arose shall be made except by agreement of the parties.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14349 AND issue_key = 'transit') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14349, 'transit', 45, false, 'yea_supports',
         'The order concerns disputes between the Long Island Rail Road Company and certain of its employees represented by labor organizations, and section 3 maintains conditions during the board''s work.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14349, 'trump', 'issued', true, TIMESTAMPTZ '2025-09-16T00:00:00Z', u,
       'Signed Executive Order 14349 on 2025-09-16. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14349 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-09-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14349 document record, 90 FR 45901',
             'https://www.federalregister.gov/documents/2025/09/23/2025-18479/establishing-an-emergency-board-to-investigate-disputes-between-the-long-island-rail-road-company',
             'Signed 2025-09-16 and published 2025-09-23 at 90 FR 45901. The register''s disposition record for this document reads: ''See: EO 14374, January 14, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-09-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 30. Executive Order 14350 - Further Extending the TikTok Enforcement Delay
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/09/23/2025-18482/further-extending-the-tiktok-enforcement-delay';
  us := 'https://www.federalregister.gov/documents/2025/09/23/2025-18482/further-extending-the-tiktok-enforcement-delay';

  SELECT id INTO m_executive_order_14350
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14350'
   LIMIT 1;

  IF m_executive_order_14350 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14350',
       'Further Extending the TikTok Enforcement Delay',
       'Further Extending the TikTok Enforcement Delay',
       'Signed 2025-09-16 and published at 90 FR 45903 on 2025-09-23. Extended the delay in enforcing the foreign-adversary applications law against TikTok until December 16, 2025, and barred penalties for earlier noncompliance.',
       NULL, TIMESTAMPTZ '2025-09-16T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14350", "frCitation": "90 FR 45903", "frDocumentNumber": "2025-18482"}'::jsonb)
    RETURNING id INTO m_executive_order_14350;
  END IF;

  IF m_executive_order_14350 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14350 AND issue_key = 'tiktok_ban') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14350, 'tiktok_ban', 85, true, 'yea_opposes',
         'Section 1 further extends the enforcement delay until December 16, 2025, and directs the Department of Justice not to enforce the Act or impose penalties for noncompliance during that period or earlier periods.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14350 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14350, 'china_policy', 50, false, 'yea_opposes',
         'Section 1 extends the delay on enforcement of the Protecting Americans from Foreign Adversary Controlled Applications Act.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14350 AND issue_key = 'checks_balances') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14350, 'checks_balances', 35, false, 'yea_supports',
         'Section 1(d) says attempted enforcement by the states or private parties represents an encroachment on the powers of the Executive, and directs the Attorney General to preserve the Executive''s exclusive enforcement authority.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14350, 'trump', 'issued', true, TIMESTAMPTZ '2025-09-16T00:00:00Z', u,
       'Signed Executive Order 14350 on 2025-09-16. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14350 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-09-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14350 document record, 90 FR 45903',
             'https://www.federalregister.gov/documents/2025/09/23/2025-18482/further-extending-the-tiktok-enforcement-delay',
             'Signed 2025-09-16 and published 2025-09-23 at 90 FR 45903. The register''s disposition record for this document reads: ''See: EO 14166, January 20, 2025; EO 14310, June 19, 2025; EO 14352, September 25, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-09-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 31. Executive Order 14351 - The Gold Card
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/09/24/2025-18602/the-gold-card';
  us := 'https://www.federalregister.gov/documents/2025/09/24/2025-18602/the-gold-card';

  SELECT id INTO m_executive_order_14351
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14351'
   LIMIT 1;

  IF m_executive_order_14351 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14351',
       'The Gold Card',
       'The Gold Card',
       'Signed 2025-09-19 and published at 90 FR 46031 on 2025-09-24. Created a Gold Card program under which an alien, or a company on the alien''s behalf, who makes a gift of 1 million dollars, or 2 million dollars from a company, can establish eligibility for an immigrant visa through an expedited process.',
       NULL, TIMESTAMPTZ '2025-09-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14351", "frCitation": "90 FR 46031", "frDocumentNumber": "2025-18602"}'::jsonb)
    RETURNING id INTO m_executive_order_14351;
  END IF;

  IF m_executive_order_14351 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14351 AND issue_key = 'immig_legal') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14351, 'immig_legal', 85, true, 'yea_supports',
         'Section 2 directs establishment of a Gold Card program authorizing an alien who makes an unrestricted gift to the Department of Commerce to establish eligibility for an immigrant visa using an expedited process, with a gift of 1 million dollars for an individual and 2 million dollars for a corporation donating on behalf of an individual.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14351 AND issue_key = 'econ_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14351, 'econ_growth', 45, false, 'yea_supports',
         'Section 2(c) directs the Secretary of Commerce to deposit the gifts in a separate Treasury fund and use them to promote commerce and American industry.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14351, 'trump', 'issued', true, TIMESTAMPTZ '2025-09-19T00:00:00Z', u,
       'Signed Executive Order 14351 on 2025-09-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14351 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-09-24T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14351 document record, 90 FR 46031',
             'https://www.federalregister.gov/documents/2025/09/24/2025-18602/the-gold-card',
             'Signed 2025-09-19 and published 2025-09-24 at 90 FR 46031. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-09-24T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 32. Executive Order 14352 - Saving TikTok While Protecting National Security
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/09/30/2025-19139/saving-tiktok-while-protecting-national-security';
  us := 'https://www.federalregister.gov/documents/2025/09/30/2025-19139/saving-tiktok-while-protecting-national-security';

  SELECT id INTO m_executive_order_14352
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14352'
   LIMIT 1;

  IF m_executive_order_14352 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14352',
       'Saving TikTok While Protecting National Security',
       'Saving TikTok While Protecting National Security',
       'Signed 2025-09-25 and published at 90 FR 47219 on 2025-09-30. Determined that a proposed divestiture of TikTok''s United States operations into a United States joint venture would be a qualified divestiture, allowing the app to continue operating once the agreements are executed.',
       NULL, TIMESTAMPTZ '2025-09-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14352", "frCitation": "90 FR 47219", "frDocumentNumber": "2025-19139"}'::jsonb)
    RETURNING id INTO m_executive_order_14352;
  END IF;

  IF m_executive_order_14352 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14352 AND issue_key = 'tiktok_ban') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14352, 'tiktok_ban', 80, true, 'yea_opposes',
         'Section 2 determines that the divestiture outlined in the framework agreement, once implementation agreements are executed, is a qualified divestiture under the Act, including for TikTok, Lemon8, and CapCut. Section 1 says the joint venture would be principally owned and controlled by United States persons.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14352 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14352, 'china_policy', 60, false, 'yea_supports',
         'Section 2 finds that the new joint venture would be based in the United States and that less than 20 percent would be owned or controlled by foreign adversary entities or persons.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14352 AND issue_key = 'privacy_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14352, 'privacy_rights', 50, false, 'yea_supports',
         'Section 2(b)(iii) describes prohibitions on storage of sensitive user data under foreign adversary control and monitoring of software updates, algorithms, and data flows.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14352, 'trump', 'issued', true, TIMESTAMPTZ '2025-09-25T00:00:00Z', u,
       'Signed Executive Order 14352 on 2025-09-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14352 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-09-30T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14352 document record, 90 FR 47219',
             'https://www.federalregister.gov/documents/2025/09/30/2025-19139/saving-tiktok-while-protecting-national-security',
             'Signed 2025-09-25 and published 2025-09-30 at 90 FR 47219. The register''s disposition record for this document reads: ''Revokes: Memo. of July 24, 2024 See: EO 14166, January 20, 2025; EO 14258, April 4, 2025; EO 14310, June 19, 2025; EO 14350, September 16, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-09-30T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 33. Executive Order 14354 - Continuance of Certain Federal Advisory Committees
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/10/06/2025-19485/continuance-of-certain-federal-advisory-committees';
  us := 'https://www.federalregister.gov/documents/2025/10/06/2025-19485/continuance-of-certain-federal-advisory-committees';

  SELECT id INTO m_executive_order_14354
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14354'
   LIMIT 1;

  IF m_executive_order_14354 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14354',
       'Continuance of Certain Federal Advisory Committees',
       'Continuance of Certain Federal Advisory Committees',
       'Signed 2025-09-29 and published at 90 FR 48145 on 2025-10-06. Continued national monument advisory committees, including Bears Ears, Gold Butte, Avi Kwa Ame, Grand Canyon ancestral footprints, Chuckwalla, Sattitla Highlands, and Grand Staircase-Escalante, until September 30, 2027, along with other listed advisory committees.',
       NULL, TIMESTAMPTZ '2025-09-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14354", "frCitation": "90 FR 48145", "frDocumentNumber": "2025-19485"}'::jsonb)
    RETURNING id INTO m_executive_order_14354;
  END IF;

  IF m_executive_order_14354 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14354 AND issue_key = 'lands_preserve') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14354, 'lands_preserve', 55, true, 'yea_supports',
         'Section 1 continues listed advisory committees until September 30, 2027, including several national monument advisory committees administered by Interior or Agriculture. Section 3 supersedes sections 1 and 2 of Executive Order 14109.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14354, 'trump', 'issued', true, TIMESTAMPTZ '2025-09-29T00:00:00Z', u,
       'Signed Executive Order 14354 on 2025-09-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14354 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-10-06T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14354 document record, 90 FR 48145',
             'https://www.federalregister.gov/documents/2025/10/06/2025-19485/continuance-of-certain-federal-advisory-committees',
             'Signed 2025-09-29 and published 2025-10-06 at 90 FR 48145. The register''s disposition record for this document reads: ''Continues: EO 11145, March 7, 1964; EO 11183, October 3, 1964; EO 12382, September 13, 1982; EO 12829, January 6, 1993; EO 12905, March 25, 1994; EO 12916, May 13, 1994; EO 12963, June 14, 1995; EO 12994, March 21, 1996; EO 13179, December 7, 2000; EO 13265, June 6, 2002; EO 13540, April 26, 2010; EO 14109, September 29, 2023; EO 14177, January 23, 2025; EO 14283, April 23, 2025; EO 14291, May 1, 2025 Supersedes (in part): EO 14109, September 29, 2023''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-10-06T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 34. Executive Order 14355 - Unlocking Cures for Pediatric Cancer With Artificial Intelligence
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/10/07/2025-19495/unlocking-cures-for-pediatric-cancer-with-artificial-intelligence';
  us := 'https://www.federalregister.gov/documents/2025/10/07/2025-19495/unlocking-cures-for-pediatric-cancer-with-artificial-intelligence';

  SELECT id INTO m_executive_order_14355
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14355'
   LIMIT 1;

  IF m_executive_order_14355 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14355',
       'Unlocking Cures for Pediatric Cancer With Artificial Intelligence',
       'Unlocking Cures for Pediatric Cancer With Artificial Intelligence',
       'Signed 2025-09-30 and published at 90 FR 48153 on 2025-10-07. Directed use of artificial intelligence to improve diagnosis, treatment, cures, and prevention of pediatric cancer, including better data for clinical trials and biomarkers.',
       NULL, TIMESTAMPTZ '2025-09-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14355", "frCitation": "90 FR 48153", "frDocumentNumber": "2025-19495"}'::jsonb)
    RETURNING id INTO m_executive_order_14355;
  END IF;

  IF m_executive_order_14355 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14355 AND issue_key = 'cancer_screening') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14355, 'cancer_screening', 80, true, 'yea_supports',
         'Section 2 directs the MAHA Commission to develop ways to use AI to unlock improved diagnoses, treatments, cures, and prevention strategies for pediatric cancer, including AI-ready data and predictive modeling.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14355 AND issue_key = 'healthcare') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14355, 'healthcare', 60, false, 'yea_supports',
         'Section 3 directs strategies for increasing investment from existing federal funds for pediatric cancer initiatives. Section 4 addresses interoperability of electronic health record and claims data.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14355 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14355, 'tech_innovation', 55, false, 'yea_supports',
         'Section 1 says AI can build on the Childhood Cancer Data Initiative, and section 2 focuses on AI-driven solutions at that initiative.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14355 AND issue_key = 'privacy_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14355, 'privacy_rights', 35, false, 'yea_supports',
         'Section 4 directs that patients and parents control their health information and that interoperability standards enable safe and privacy-compliant exchanges.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14355, 'trump', 'issued', true, TIMESTAMPTZ '2025-09-30T00:00:00Z', u,
       'Signed Executive Order 14355 on 2025-09-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14355 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-10-07T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14355 document record, 90 FR 48153',
             'https://www.federalregister.gov/documents/2025/10/07/2025-19495/unlocking-cures-for-pediatric-cancer-with-artificial-intelligence',
             'Signed 2025-09-30 and published 2025-10-07 at 90 FR 48153. The register''s disposition record for this document reads: ''See: EO 14212, February 13, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-10-07T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 35. Executive Order 14356 - Ensuring Continued Accountability in Federal Hiring
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/10/20/2025-19614/ensuring-continued-accountability-in-federal-hiring';
  us := 'https://www.federalregister.gov/documents/2025/10/20/2025-19614/ensuring-continued-accountability-in-federal-hiring';

  SELECT id INTO m_executive_order_14356
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14356'
   LIMIT 1;

  IF m_executive_order_14356 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14356',
       'Ensuring Continued Accountability in Federal Hiring',
       'Ensuring Continued Accountability in Federal Hiring',
       'Signed 2025-10-15 and published at 90 FR 48387 on 2025-10-20. Froze filling vacant federal civilian positions and creating new ones unless an exception applies, and required strategic hiring committees and annual staffing plans.',
       NULL, TIMESTAMPTZ '2025-10-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14356", "frCitation": "90 FR 48387", "frDocumentNumber": "2025-19614"}'::jsonb)
    RETURNING id INTO m_executive_order_14356;
  END IF;

  IF m_executive_order_14356 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14356 AND issue_key = 'federal_workforce_cuts') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14356, 'federal_workforce_cuts', 85, true, 'yea_supports',
         'Section 2 provides that no federal civilian position that is vacant may be filled, and no new position may be created, except as provided in the order or required by law. It requires Strategic Hiring Committees and Annual Staffing Plans.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14356 AND issue_key = 'civil_service_control') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14356, 'civil_service_control', 60, false, 'yea_supports',
         'Section 2(a) requires hiring to be in line with the Merit Hiring Plan. Section 2(b) requires each agency head to establish a Strategic Hiring Committee to approve creation or filling of vacancies.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14356 AND issue_key = 'cut_spending') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14356, 'cut_spending', 45, false, 'yea_supports',
         'Section 2(c) says agencies shall seek to improve operational efficiency, eliminate duplicative or unnecessary functions and positions, and reduce unnecessary or low-value contractor positions.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14356, 'trump', 'issued', true, TIMESTAMPTZ '2025-10-15T00:00:00Z', u,
       'Signed Executive Order 14356 on 2025-10-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14356 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-10-20T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14356 document record, 90 FR 48387',
             'https://www.federalregister.gov/documents/2025/10/20/2025-19614/ensuring-continued-accountability-in-federal-hiring',
             'Signed 2025-10-15 and published 2025-10-20 at 90 FR 48387. The register''s disposition record for this document reads: ''See: EO 14170, January 20, 2025; EO 14210, February 11, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-10-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 36. Executive Order 14357 - Modifying Duties Addressing the Synthetic Opioid Supply Chain in the People's Republic of China
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/11/07/2025-19825/modifying-duties-addressing-the-synthetic-opioid-supply-chain-in-the-peoples-republic-of-china';
  us := 'https://www.federalregister.gov/documents/2025/11/07/2025-19825/modifying-duties-addressing-the-synthetic-opioid-supply-chain-in-the-peoples-republic-of-china';

  SELECT id INTO m_executive_order_14357
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14357'
   LIMIT 1;

  IF m_executive_order_14357 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14357',
       'Modifying Duties Addressing the Synthetic Opioid Supply Chain in the People''s Republic of China',
       'Modifying Duties Addressing the Synthetic Opioid Supply Chain in the People''s Republic of China',
       'Signed 2025-11-04 and published at 90 FR 50725 on 2025-11-07. Reduced the additional duty on covered products of China tied to the synthetic opioid supply chain from 20 percent to 10 percent, effective November 10, 2025.',
       NULL, TIMESTAMPTZ '2025-11-04T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14357", "frCitation": "90 FR 50725", "frDocumentNumber": "2025-19825"}'::jsonb)
    RETURNING id INTO m_executive_order_14357;
  END IF;

  IF m_executive_order_14357 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14357 AND issue_key = 'tariffs_china') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14357, 'tariffs_china', 80, true, 'yea_opposes',
         'Section 2 provides that articles subject to the additional 20 percent duty under Executive Order 14195, as amended, shall instead be subject to an additional 10 percent duty, effective November 10, 2025.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14357 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14357, 'tariffs_prices', 60, false, 'yea_supports',
         'Section 2 reduces the additional ad valorem rate from 20 percent to 10 percent.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14357 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14357, 'china_policy', 50, false, 'yea_supports',
         'Section 1 says that in light of the PRC''s commitment, the United States committed to reduce the additional duty from 20 percent to 10 percent.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14357 AND issue_key = 'cost_living') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14357, 'cost_living', 40, false, 'yea_supports',
         'Section 2 lowers the additional duty applicable to covered products of the PRC.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14357 AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14357, 'tariffs_authority', 35, false, 'yea_opposes',
         'The order modifies duties imposed under Executive Order 14195.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14357, 'trump', 'issued', true, TIMESTAMPTZ '2025-11-04T00:00:00Z', u,
       'Signed Executive Order 14357 on 2025-11-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14357 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-11-07T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14357 document record, 90 FR 50725',
             'https://www.federalregister.gov/documents/2025/11/07/2025-19825/modifying-duties-addressing-the-synthetic-opioid-supply-chain-in-the-peoples-republic-of-china',
             'Signed 2025-11-04 and published 2025-11-07 at 90 FR 50725. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-11-07T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 37. Executive Order 14359 - Fostering the Future for American Children and Families
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/11/19/2025-20406/fostering-the-future-for-american-children-and-families';
  us := 'https://www.federalregister.gov/documents/2025/11/19/2025-20406/fostering-the-future-for-american-children-and-families';

  SELECT id INTO m_executive_order_14359
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14359'
   LIMIT 1;

  IF m_executive_order_14359 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14359',
       'Fostering the Future for American Children and Families',
       'Fostering the Future for American Children and Families',
       'Signed 2025-11-13 and published at 90 FR 52227 on 2025-11-19. Directed modernization of foster care data and systems, a scorecard for state child-welfare outcomes, and a Fostering the Future initiative for education and employment of young people in or leaving foster care.',
       NULL, TIMESTAMPTZ '2025-11-13T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14359", "frCitation": "90 FR 52227", "frDocumentNumber": "2025-20406"}'::jsonb)
    RETURNING id INTO m_executive_order_14359;
  END IF;

  IF m_executive_order_14359 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14359 AND issue_key = 'family_support') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14359, 'family_support', 85, true, 'yea_supports',
         'Section 2 directs HHS to improve child-welfare data, promote modernization of state systems, and publish an annual scorecard. Section 3 directs a Fostering the Future initiative and online platform for people in or transitioning out of foster care.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14359 AND issue_key = 'religious_liberty') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14359, 'religious_liberty', 55, false, 'yea_supports',
         'Section 4 directs HHS to address policies that inappropriately prohibit participation in federally funded child-welfare programs by qualified individuals or organizations based upon their sincerely held religious beliefs or moral convictions, and to increase partnerships with faith-based organizations.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14359, 'trump', 'issued', true, TIMESTAMPTZ '2025-11-13T00:00:00Z', u,
       'Signed Executive Order 14359 on 2025-11-13. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14359 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-11-19T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14359 document record, 90 FR 52227',
             'https://www.federalregister.gov/documents/2025/11/19/2025-20406/fostering-the-future-for-american-children-and-families',
             'Signed 2025-11-13 and published 2025-11-19 at 90 FR 52227. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-11-19T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 38. Executive Order 14361 - Modifying the Scope of Tariffs on the Government of Brazil
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/11/26/2025-21417/modifying-the-scope-of-tariffs-on-the-government-of-brazil';
  us := 'https://www.federalregister.gov/documents/2025/11/26/2025-21417/modifying-the-scope-of-tariffs-on-the-government-of-brazil';

  SELECT id INTO m_executive_order_14361
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14361'
   LIMIT 1;

  IF m_executive_order_14361 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14361',
       'Modifying the Scope of Tariffs on the Government of Brazil',
       'Modifying the Scope of Tariffs on the Government of Brazil',
       'Signed 2025-11-20 and published at 90 FR 54467 on 2025-11-26. Removed certain agricultural products of Brazil from the additional 40 percent duty imposed under the Brazil tariff order, citing progress in negotiations.',
       NULL, TIMESTAMPTZ '2025-11-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14361", "frCitation": "90 FR 54467", "frDocumentNumber": "2025-21417"}'::jsonb)
    RETURNING id INTO m_executive_order_14361;
  END IF;

  IF m_executive_order_14361 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14361 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14361, 'rural_ag', 70, true, 'yea_supports',
         'Section 2 modifies the scope of products subject to the additional duty under Executive Order 14323 and determines that certain agricultural products shall not be subject to that additional duty.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14361 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14361, 'tariffs_prices', 55, false, 'yea_supports',
         'Section 2 states that certain agricultural products shall not be subject to the additional ad valorem rate of duty imposed under Executive Order 14323.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14361 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14361, 'econ_trade', 50, false, 'yea_supports',
         'Section 1 recounts recommendations that certain agricultural imports should no longer be subject to the additional duty because of initial progress in negotiations.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14361 AND issue_key = 'cost_living') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14361, 'cost_living', 40, false, 'yea_supports',
         'Section 2 exempts certain agricultural products from the additional duty imposed under Executive Order 14323.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14361, 'trump', 'issued', true, TIMESTAMPTZ '2025-11-20T00:00:00Z', u,
       'Signed Executive Order 14361 on 2025-11-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14361 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-11-26T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14361 document record, 90 FR 54467',
             'https://www.federalregister.gov/documents/2025/11/26/2025-21417/modifying-the-scope-of-tariffs-on-the-government-of-brazil',
             'Signed 2025-11-20 and published 2025-11-26 at 90 FR 54467. The register''s disposition record for this document reads: ''See: EO 14323, July 30, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-11-26T00:00:00Z');
    END IF;
  END IF;
END $$
