-- -----------------------------------------------------------------------------
-- Executive Enactment Record - wave 24: Trump-only record completion, batch 7.
--    Thirty-eight second-term executive orders of President Donald J. Trump not
--    previously on file, from Executive Order 14362 through Executive Order 14413, skipping those already on file.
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
  m_executive_order_14362                  integer;
  m_executive_order_14363                  integer;
  m_executive_order_14364                  integer;
  m_executive_order_14365                  integer;
  m_executive_order_14366                  integer;
  m_executive_order_14368                  integer;
  m_executive_order_14369                  integer;
  m_executive_order_14371                  integer;
  m_executive_order_14372                  integer;
  m_executive_order_14374                  integer;
  m_executive_order_14375                  integer;
  m_executive_order_14377                  integer;
  m_executive_order_14378                  integer;
  m_executive_order_14379                  integer;
  m_executive_order_14380                  integer;
  m_executive_order_14381                  integer;
  m_executive_order_14383                  integer;
  m_executive_order_14384                  integer;
  m_executive_order_14385                  integer;
  m_executive_order_14386                  integer;
  m_executive_order_14388                  integer;
  m_executive_order_14390                  integer;
  m_executive_order_14391                  integer;
  m_executive_order_14392                  integer;
  m_executive_order_14393                  integer;
  m_executive_order_14395                  integer;
  m_executive_order_14396                  integer;
  m_executive_order_14397                  integer;
  m_executive_order_14398                  integer;
  m_executive_order_14400                  integer;
  m_executive_order_14401                  integer;
  m_executive_order_14403                  integer;
  m_executive_order_14404                  integer;
  m_executive_order_14405                  integer;
  m_executive_order_14408                  integer;
  m_executive_order_14409                  integer;
  m_executive_order_14412                  integer;
  m_executive_order_14413                  integer;
  pos            integer;
  u              text;
  us             text;
BEGIN

  -- -----------------------------------------------------------------------------
  -- 1. Executive Order 14362 - Designation of Certain Muslim Brotherhood Chapters as Foreign Terrorist Organizations and Specially Designated Global Terrorists
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/11/28/2025-21664/designation-of-certain-muslim-brotherhood-chapters-as-foreign-terrorist-organizations-and-specially';
  us := 'https://www.federalregister.gov/documents/2025/11/28/2025-21664/designation-of-certain-muslim-brotherhood-chapters-as-foreign-terrorist-organizations-and-specially';

  SELECT id INTO m_executive_order_14362
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14362'
   LIMIT 1;

  IF m_executive_order_14362 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14362',
       'Designation of Certain Muslim Brotherhood Chapters as Foreign Terrorist Organizations and Specially Designated Global Terrorists',
       'Designation of Certain Muslim Brotherhood Chapters as Foreign Terrorist Organizations and Specially Designated Global Terrorists',
       'Signed 2025-11-24 and published at 90 FR 55033 on 2025-11-28. Started a process to consider designating certain Muslim Brotherhood chapters, including those in Lebanon, Jordan, and Egypt, as foreign terrorist organizations and specially designated global terrorists.',
       NULL, TIMESTAMPTZ '2025-11-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14362", "frCitation": "90 FR 55033", "frDocumentNumber": "2025-21664"}'::jsonb)
    RETURNING id INTO m_executive_order_14362;
  END IF;

  IF m_executive_order_14362 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14362 AND issue_key = 'america_first_fp') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14362, 'america_first_fp', 85, true, 'yea_supports',
         'Section 1 sets in motion a process by which certain chapters or subdivisions of the Muslim Brotherhood shall be considered for designation as Foreign Terrorist Organizations and specially designated global terrorists. Section 3 directs the Secretary of State and the Secretary of the Treasury to report and then take appropriate action on those designations.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14362 AND issue_key = 'israel_support') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14362, 'israel_support', 55, false, 'yea_supports',
         'Section 1 says the military wing of the Lebanese chapter joined Hamas, Hezbollah, and Palestinian factions to launch multiple rocket attacks against civilian and military targets within Israel, and that Jordanian Muslim Brotherhood leaders have long provided material support to the militant wing of Hamas.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14362 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14362, 'tough_on_crime', 45, false, 'yea_supports',
         'Section 2 states the policy of cooperating with regional partners to eliminate the capabilities and operations of Muslim Brotherhood chapters designated as foreign terrorist organizations and to deprive those chapters of resources.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14362, 'trump', 'issued', true, TIMESTAMPTZ '2025-11-24T00:00:00Z', u,
       'Signed Executive Order 14362 on 2025-11-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14362 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-11-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14362 document record, 90 FR 55033',
             'https://www.federalregister.gov/documents/2025/11/28/2025-21664/designation-of-certain-muslim-brotherhood-chapters-as-foreign-terrorist-organizations-and-specially',
             'Signed 2025-11-24 and published 2025-11-28 at 90 FR 55033. The register''s disposition record for this document reads: ''See: EO 13224, September 23, 2001''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-11-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 2. Executive Order 14363 - Launching the Genesis Mission
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/11/28/2025-21665/launching-the-genesis-mission';
  us := 'https://www.federalregister.gov/documents/2025/11/28/2025-21665/launching-the-genesis-mission';

  SELECT id INTO m_executive_order_14363
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14363'
   LIMIT 1;

  IF m_executive_order_14363 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14363',
       'Launching the Genesis Mission',
       'Launching the Genesis Mission',
       'Signed 2025-11-24 and published at 90 FR 55035 on 2025-11-28. Launched the Genesis Mission, a national effort led by the Department of Energy to use federal scientific datasets, supercomputers, and AI agents to accelerate scientific discovery.',
       NULL, TIMESTAMPTZ '2025-11-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14363", "frCitation": "90 FR 55035", "frDocumentNumber": "2025-21665"}'::jsonb)
    RETURNING id INTO m_executive_order_14363;
  END IF;

  IF m_executive_order_14363 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14363 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14363, 'tech_innovation', 90, true, 'yea_supports',
         'Section 1 launches the Genesis Mission to build an integrated AI platform that harnesses Federal scientific datasets to train scientific foundation models and create AI agents. Section 2 establishes the Mission and makes the Secretary of Energy responsible for implementing it within DOE.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14363 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14363, 'strong_defense', 50, false, 'yea_supports',
         'Section 1 says the Mission will strengthen national security. Section 3(b) requires the platform to meet security requirements in line with its national security and competitiveness mission, including classification, supply chain security, and Federal cybersecurity standards.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14363 AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14363, 'energy_production', 45, false, 'yea_supports',
         'Section 1 says the Mission will secure energy dominance. Section 4(a) lists nuclear fission and fusion energy among the priority domains for the national science and technology challenges.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14363 AND issue_key = 'nuclear_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14363, 'nuclear_power', 40, false, 'yea_supports',
         'Section 4(a)(iv) names nuclear fission and fusion energy among the domains included in the list of at least 20 science and technology challenges of national importance.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14363 AND issue_key = 'chips_manufacturing') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14363, 'chips_manufacturing', 40, false, 'yea_supports',
         'Section 4(a)(vi) names semiconductors and microelectronics among the domains included in the list of national science and technology challenges.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14363 AND issue_key = 'cybersecurity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14363, 'cybersecurity', 35, false, 'yea_supports',
         'Section 3(b) requires Federal cybersecurity standards for the platform. Section 5(c)(iii) requires uniform and stringent cybersecurity standards for non-Federal collaborators.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14363 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14363, 'econ_workers', 35, false, 'yea_supports',
         'Section 5(b) directs competitive programs for research fellowships, internships, and apprenticeships focused on the application of AI to scientific domains identified as national challenges, including placement at DOE national laboratories.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14363, 'trump', 'issued', true, TIMESTAMPTZ '2025-11-24T00:00:00Z', u,
       'Signed Executive Order 14363 on 2025-11-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14363 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-11-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14363 document record, 90 FR 55035',
             'https://www.federalregister.gov/documents/2025/11/28/2025-21665/launching-the-genesis-mission',
             'Signed 2025-11-24 and published 2025-11-28 at 90 FR 55035. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-11-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 3. Executive Order 14364 - Addressing Security Risks From Price Fixing and Anti-Competitive Behavior in the Food Supply Chain
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/12/10/2025-22537/addressing-security-risks-from-price-fixing-and-anti-competitive-behavior-in-the-food-supply-chain';
  us := 'https://www.federalregister.gov/documents/2025/12/10/2025-22537/addressing-security-risks-from-price-fixing-and-anti-competitive-behavior-in-the-food-supply-chain';

  SELECT id INTO m_executive_order_14364
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14364'
   LIMIT 1;

  IF m_executive_order_14364 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14364',
       'Addressing Security Risks From Price Fixing and Anti-Competitive Behavior in the Food Supply Chain',
       'Addressing Security Risks From Price Fixing and Anti-Competitive Behavior in the Food Supply Chain',
       'Signed 2025-12-06 and published at 90 FR 57349 on 2025-12-10. Ordered Justice Department and Federal Trade Commission task forces to investigate price fixing and anti-competitive behavior in the food supply chain and to remedy what they find.',
       NULL, TIMESTAMPTZ '2025-12-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14364", "frCitation": "90 FR 57349", "frDocumentNumber": "2025-22537"}'::jsonb)
    RETURNING id INTO m_executive_order_14364;
  END IF;

  IF m_executive_order_14364 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14364 AND issue_key = 'econ_corp_account') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14364, 'econ_corp_account', 85, true, 'yea_supports',
         'Section 2(a) directs the Attorney General and the Chairman of the Federal Trade Commission each to establish a Food Supply Chain Security Task Force to determine whether anti-competitive behavior exists in food supply chains and to remedy any anti-competitive behavior uncovered, including enforcement actions.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14364 AND issue_key = 'cost_living') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14364, 'cost_living', 65, false, 'yea_supports',
         'Section 1 says the Administration will act to determine whether anti-competitive behavior, especially by foreign-controlled companies, increases the cost of living for Americans. Section 2 asks whether foreign control of food-related industries is increasing the cost of food products.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14364 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14364, 'rural_ag', 50, false, 'yea_supports',
         'Section 1 states that food supply sectors including meat processing, seed, fertilizer, and equipment have similar vulnerabilities to price fixing and other anti-competitive practices.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14364, 'trump', 'issued', true, TIMESTAMPTZ '2025-12-06T00:00:00Z', u,
       'Signed Executive Order 14364 on 2025-12-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14364 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-12-10T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14364 document record, 90 FR 57349',
             'https://www.federalregister.gov/documents/2025/12/10/2025-22537/addressing-security-risks-from-price-fixing-and-anti-competitive-behavior-in-the-food-supply-chain',
             'Signed 2025-12-06 and published 2025-12-10 at 90 FR 57349. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-12-10T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 4. Executive Order 14365 - Ensuring a National Policy Framework for Artificial Intelligence
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/12/16/2025-23092/ensuring-a-national-policy-framework-for-artificial-intelligence';
  us := 'https://www.federalregister.gov/documents/2025/12/16/2025-23092/ensuring-a-national-policy-framework-for-artificial-intelligence';

  SELECT id INTO m_executive_order_14365
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14365'
   LIMIT 1;

  IF m_executive_order_14365 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14365',
       'Ensuring a National Policy Framework for Artificial Intelligence',
       'Ensuring a National Policy Framework for Artificial Intelligence',
       'Signed 2025-12-11 and published at 90 FR 58499 on 2025-12-16. Set a policy of a minimally burdensome national framework for artificial intelligence and directed federal steps to challenge state AI laws the administration considers onerous.',
       NULL, TIMESTAMPTZ '2025-12-11T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14365", "frCitation": "90 FR 58499", "frDocumentNumber": "2025-23092"}'::jsonb)
    RETURNING id INTO m_executive_order_14365;
  END IF;

  IF m_executive_order_14365 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14365 AND issue_key = 'ai_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14365, 'ai_regulation', 90, true, 'yea_opposes',
         'Section 2 states the policy of sustaining United States global AI dominance through a minimally burdensome national policy framework for AI. Section 3 directs the Attorney General to establish an AI Litigation Task Force to challenge State AI laws in conflict with that policy.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14365 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14365, 'tech_innovation', 70, false, 'yea_supports',
         'Section 1 says United States AI companies must be free to innovate without cumbersome regulation, and that a carefully crafted national framework can ensure that the United States wins the AI race.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14365 AND issue_key = 'states_federal_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14365, 'states_federal_power', 65, false, 'yea_opposes',
         'Section 3 directs the AI Litigation Task Force to challenge State AI laws. Section 5(a) provides that States with onerous AI laws are ineligible for non-deployment BEAD funds. Section 8 calls for a legislative recommendation that preempts State AI laws that conflict with the policy.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14365 AND issue_key = 'free_speech') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14365, 'free_speech', 45, false, 'yea_supports',
         'Section 4 directs the evaluation of State AI laws to identify laws that require AI models to alter their truthful outputs, or that may compel AI developers or deployers to disclose or report information in a manner that would violate the First Amendment.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14365 AND issue_key = 'broadband') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14365, 'broadband', 30, false, 'yea_supports',
         'Section 5(a) directs a Policy Notice on conditions for remaining funding under the Broadband Equity Access and Deployment Program, providing that States with onerous AI laws are ineligible for non-deployment funds.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14365, 'trump', 'issued', true, TIMESTAMPTZ '2025-12-11T00:00:00Z', u,
       'Signed Executive Order 14365 on 2025-12-11. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14365 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-12-16T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14365 document record, 90 FR 58499',
             'https://www.federalregister.gov/documents/2025/12/16/2025-23092/ensuring-a-national-policy-framework-for-artificial-intelligence',
             'Signed 2025-12-11 and published 2025-12-16 at 90 FR 58499. The register''s disposition record for this document reads: ''See: EO 14179, January 23, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-12-16T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 5. Executive Order 14366 - Protecting American Investors From Foreign-Owned and Politically-Motivated Proxy Advisors
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/12/16/2025-23093/protecting-american-investors-from-foreign-owned-and-politically-motivated-proxy-advisors';
  us := 'https://www.federalregister.gov/documents/2025/12/16/2025-23093/protecting-american-investors-from-foreign-owned-and-politically-motivated-proxy-advisors';

  SELECT id INTO m_executive_order_14366
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14366'
   LIMIT 1;

  IF m_executive_order_14366 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14366',
       'Protecting American Investors From Foreign-Owned and Politically-Motivated Proxy Advisors',
       'Protecting American Investors From Foreign-Owned and Politically-Motivated Proxy Advisors',
       'Signed 2025-12-11 and published at 90 FR 58503 on 2025-12-16. Directed the Securities and Exchange Commission to review rules on proxy advisors and shareholder proposals and to consider registration, disclosure, and anti-fraud enforcement for proxy advisors.',
       NULL, TIMESTAMPTZ '2025-12-11T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14366", "frCitation": "90 FR 58503", "frDocumentNumber": "2025-23093"}'::jsonb)
    RETURNING id INTO m_executive_order_14366;
  END IF;

  IF m_executive_order_14366 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14366 AND issue_key = 'financial_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14366, 'financial_regulation', 80, true, 'yea_supports',
         'Section 2(a) directs the SEC Chairman to review all rules, regulations, guidance, bulletins, and memoranda relating to proxy advisors and consider revising or rescinding those in conflict with the order. Section 2(c) directs consideration of registration, increased transparency, and enforcement of anti-fraud provisions.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14366 AND issue_key = 'end_dei') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14366, 'end_dei', 70, false, 'yea_supports',
         'Section 1 says these proxy advisors regularly use their power to advance politically motivated agendas like diversity, equity, and inclusion and environmental, social, and governance. Section 2 directs review of SEC materials especially to the extent they implicate those policies.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14366 AND issue_key = 'retirement_savings') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14366, 'retirement_savings', 55, false, 'yea_supports',
         'Section 4 directs the Secretary of Labor to revise regulations regarding the fiduciary status of those who advise on shares held by ERISA plans and to strengthen the fiduciary standards of pension and retirement plans covered under ERISA.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14366 AND issue_key = 'econ_corp_account') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14366, 'econ_corp_account', 50, false, 'yea_supports',
         'Section 3(b) directs the FTC Chairman to investigate whether proxy advisors engage in unfair methods of competition or unfair or deceptive acts or practices that harm United States consumers, including by failing to disclose conflicts of interest.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14366, 'trump', 'issued', true, TIMESTAMPTZ '2025-12-11T00:00:00Z', u,
       'Signed Executive Order 14366 on 2025-12-11. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14366 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-12-16T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14366 document record, 90 FR 58503',
             'https://www.federalregister.gov/documents/2025/12/16/2025-23093/protecting-american-investors-from-foreign-owned-and-politically-motivated-proxy-advisors',
             'Signed 2025-12-11 and published 2025-12-16 at 90 FR 58503. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-12-16T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 6. Executive Order 14368 - Adjustments of Certain Rates of Pay
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/12/23/2025-23844/adjustments-of-certain-rates-of-pay';
  us := 'https://www.federalregister.gov/documents/2025/12/23/2025-23844/adjustments-of-certain-rates-of-pay';

  SELECT id INTO m_executive_order_14368
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14368'
   LIMIT 1;

  IF m_executive_order_14368 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14368',
       'Adjustments of Certain Rates of Pay',
       'Adjustments of Certain Rates of Pay',
       'Signed 2025-12-18 and published at 90 FR 60521 on 2025-12-23. Set the 2026 pay schedules for federal civilian employees, including the General Schedule, and superseded the prior year''s pay order.',
       NULL, TIMESTAMPTZ '2025-12-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14368", "frCitation": "90 FR 60521", "frDocumentNumber": "2025-23844"}'::jsonb)
    RETURNING id INTO m_executive_order_14368;
  END IF;

  IF m_executive_order_14368 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14368 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14368, 'econ_workers', 60, true, 'yea_supports',
         'Section 1 sets the rates of basic pay of the statutory pay systems, including the General Schedule. Section 8 supersedes Executive Order 14132 of December 23, 2024, as of the effective dates in section 7.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14368 AND issue_key = 'military_pay_families') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14368, 'military_pay_families', 55, false, 'yea_supports',
         'Section 4 sets forth the rates of monthly basic pay for members of the uniformed services, as adjusted under 37 U.S.C. 1009, and the rate of monthly cadet or midshipman pay, effective January 1, 2026.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14368 AND issue_key = 'back_police') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14368, 'back_police', 40, false, 'yea_supports',
         'Section 4 directs the Director of the Office of Personnel Management to assess whether to provide up to a total increase of 3.8 percent to the rates of pay of certain Federal civilian law enforcement personnel.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14368, 'trump', 'issued', true, TIMESTAMPTZ '2025-12-18T00:00:00Z', u,
       'Signed Executive Order 14368 on 2025-12-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14368 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-12-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14368 document record, 90 FR 60521',
             'https://www.federalregister.gov/documents/2025/12/23/2025-23844/adjustments-of-certain-rates-of-pay',
             'Signed 2025-12-18 and published 2025-12-23 at 90 FR 60521. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-12-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 7. Executive Order 14369 - Ensuring American Space Superiority
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/12/23/2025-23845/ensuring-american-space-superiority';
  us := 'https://www.federalregister.gov/documents/2025/12/23/2025-23845/ensuring-american-space-superiority';

  SELECT id INTO m_executive_order_14369
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14369'
   LIMIT 1;

  IF m_executive_order_14369 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14369',
       'Ensuring American Space Superiority',
       'Ensuring American Space Superiority',
       'Signed 2025-12-18 and published at 90 FR 60537 on 2025-12-23. Set a space superiority policy that includes next-generation missile defense prototypes, countering threats to United States space interests, and a national security space architecture.',
       NULL, TIMESTAMPTZ '2025-12-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14369", "frCitation": "90 FR 60537", "frDocumentNumber": "2025-23845"}'::jsonb)
    RETURNING id INTO m_executive_order_14369;
  END IF;

  IF m_executive_order_14369 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14369 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14369, 'strong_defense', 85, true, 'yea_supports',
         'Section 2(b) sets priorities of developing prototype next-generation missile defense technologies by 2028, ensuring the ability to detect, characterize, and counter threats to United States space interests, and creating a responsive national security space architecture.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14369 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14369, 'tech_innovation', 70, false, 'yea_supports',
         'Section 2(a) sets the goal of returning Americans to the Moon by 2028 through the Artemis Program. Section 2(c) sets goals of attracting at least $50 billion of additional investment in American space markets by 2028 and a commercial pathway to replace the International Space Station by 2030.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14369 AND issue_key = 'nuclear_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14369, 'nuclear_power', 45, false, 'yea_supports',
         'Section 2(d)(ii) calls for enabling near-term utilization of space nuclear power by deploying nuclear reactors on the Moon and in orbit, including a lunar surface reactor ready for launch by 2030. Section 3(a) directs guidance on a National Initiative for American Space Nuclear Power.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14369 AND issue_key = 'econ_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14369, 'econ_growth', 40, false, 'yea_supports',
         'Section 2(c) sets the priority of growing a vibrant commercial space economy, fostering economic growth, and attracting at least $50 billion of additional investment in American space markets by 2028.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14369 AND issue_key = 'cut_spending') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14369, 'cut_spending', 35, false, 'yea_supports',
         'Section 3(b)(ii) directs reviews of major space acquisition programs to identify programs more than 30 percent behind schedule or over cost. Section 2(d)(iii) calls for improved business approaches such as firm fixed-price contracts.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14369, 'trump', 'issued', true, TIMESTAMPTZ '2025-12-18T00:00:00Z', u,
       'Signed Executive Order 14369 on 2025-12-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14369 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-12-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14369 document record, 90 FR 60537',
             'https://www.federalregister.gov/documents/2025/12/23/2025-23845/ensuring-american-space-superiority',
             'Signed 2025-12-18 and published 2025-12-23 at 90 FR 60537. The register''s disposition record for this document reads: ''Amends: Space Policy Directive 3, June 18, 2018 Revokes: EO 14056, December 1, 2021 See: EO 14186, January 27, 2025; EO 14271, April 15, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-12-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 8. Executive Order 14371 - Providing for the Closing of Executive Departments and Agencies of the Federal Government on December 24, 2025, and December 26, 2025
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/12/23/2025-23847/providing-for-the-closing-of-executive-departments-and-agencies-of-the-federal-government-on';
  us := 'https://www.federalregister.gov/documents/2025/12/23/2025-23847/providing-for-the-closing-of-executive-departments-and-agencies-of-the-federal-government-on';

  SELECT id INTO m_executive_order_14371
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14371'
   LIMIT 1;

  IF m_executive_order_14371 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14371',
       'Providing for the Closing of Executive Departments and Agencies of the Federal Government on December 24, 2025, and December 26, 2025',
       'Providing for the Closing of Executive Departments and Agencies of the Federal Government on December 24, 2025, and December 26, 2025',
       'Signed 2025-12-18 and published at 90 FR 60545 on 2025-12-23. Closed federal executive departments and agencies on December 24 and December 26, 2025, and excused employees from duty on those days, with holiday pay and leave rules applying.',
       NULL, TIMESTAMPTZ '2025-12-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14371", "frCitation": "90 FR 60545", "frDocumentNumber": "2025-23847"}'::jsonb)
    RETURNING id INTO m_executive_order_14371;
  END IF;

  IF m_executive_order_14371 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14371 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14371, 'econ_workers', 40, true, 'yea_supports',
         'Section 1 closes executive departments and agencies and excuses their employees from duty on December 24, 2025, and December 26, 2025. Section 3 provides that those days fall within the scope of Executive Order 11582 and of 5 U.S.C. 5546 and 6103(b) as they relate to the pay and leave of employees.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14371, 'trump', 'issued', true, TIMESTAMPTZ '2025-12-18T00:00:00Z', u,
       'Signed Executive Order 14371 on 2025-12-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14371 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-12-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14371 document record, 90 FR 60545',
             'https://www.federalregister.gov/documents/2025/12/23/2025-23847/providing-for-the-closing-of-executive-departments-and-agencies-of-the-federal-government-on',
             'Signed 2025-12-18 and published 2025-12-23 at 90 FR 60545. The register''s disposition record for this document reads: ''See: EO 11582 of February 11, 1971''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-12-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 9. Executive Order 14372 - Prioritizing the Warfighter in Defense Contracting
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/01/13/2026-00554/prioritizing-the-warfighter-in-defense-contracting';
  us := 'https://www.federalregister.gov/documents/2026/01/13/2026-00554/prioritizing-the-warfighter-in-defense-contracting';

  SELECT id INTO m_executive_order_14372
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14372'
   LIMIT 1;

  IF m_executive_order_14372 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14372',
       'Prioritizing the Warfighter in Defense Contracting',
       'Prioritizing the Warfighter in Defense Contracting',
       'Signed 2026-01-07 and published at 91 FR 1377 on 2026-01-13. Directed the Defense Department to identify underperforming defense contractors and to bar stock buybacks and dividends by contractors during periods of underperformance, to speed production for the military.',
       NULL, TIMESTAMPTZ '2026-01-07T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14372", "frCitation": "91 FR 1377", "frDocumentNumber": "2026-00554"}'::jsonb)
    RETURNING id INTO m_executive_order_14372;
  END IF;

  IF m_executive_order_14372 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14372 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14372, 'strong_defense', 90, true, 'yea_supports',
         'Section 2 states the policy to accelerate defense procurement and revitalize the defense industrial base. Section 4(b) directs that future defense contracts prohibit stock buy-backs and corporate distributions during periods of underperformance.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14372 AND issue_key = 'econ_corp_account') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14372, 'econ_corp_account', 60, false, 'yea_supports',
         'Section 4(b) directs that executive incentive compensation for contractors not be tied to short-term financial metrics and instead be linked to on-time delivery and increased production, and allows the Secretary to require that executive base salaries be capped at current levels.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14372, 'trump', 'issued', true, TIMESTAMPTZ '2026-01-07T00:00:00Z', u,
       'Signed Executive Order 14372 on 2026-01-07. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14372 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-01-13T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14372 document record, 91 FR 1377',
             'https://www.federalregister.gov/documents/2026/01/13/2026-00554/prioritizing-the-warfighter-in-defense-contracting',
             'Signed 2026-01-07 and published 2026-01-13 at 91 FR 1377. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-01-13T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 10. Executive Order 14374 - Establishing a Second Emergency Board To Investigate Disputes Between the Long Island Rail Road Company and Certain of Its Employees Represented by Certain Labor Organizations
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/01/20/2026-01061/establishing-a-second-emergency-board-to-investigate-disputes-between-the-long-island-rail-road';
  us := 'https://www.federalregister.gov/documents/2026/01/20/2026-01061/establishing-a-second-emergency-board-to-investigate-disputes-between-the-long-island-rail-road';

  SELECT id INTO m_executive_order_14374
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14374'
   LIMIT 1;

  IF m_executive_order_14374 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14374',
       'Establishing a Second Emergency Board To Investigate Disputes Between the Long Island Rail Road Company and Certain of Its Employees Represented by Certain Labor Organizations',
       'Establishing a Second Emergency Board To Investigate Disputes Between the Long Island Rail Road Company and Certain of Its Employees Represented by Certain Labor Organizations',
       'Signed 2026-01-14 and published at 91 FR 2457 on 2026-01-20. Created a second emergency board under the Railway Labor Act to investigate disputes between the Long Island Rail Road and unions representing certain of its employees, and barred changes in disputed conditions except by agreement.',
       NULL, TIMESTAMPTZ '2026-01-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14374", "frCitation": "91 FR 2457", "frDocumentNumber": "2026-01061"}'::jsonb)
    RETURNING id INTO m_executive_order_14374;
  END IF;

  IF m_executive_order_14374 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14374 AND issue_key = 'union_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14374, 'union_rights', 60, true, 'yea_supports',
         'The order states that a party empowered by the Railway Labor Act requested a second emergency board. Section 1 establishes the board. Section 3 provides that the parties shall make no change in the conditions out of which the disputes arose except by agreement.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14374 AND issue_key = 'transit') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14374, 'transit', 45, false, 'yea_supports',
         'The order concerns disputes between the Long Island Rail Road Company and certain of its employees represented by labor organizations, and section 3 maintains conditions during the board''s work.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14374, 'trump', 'issued', true, TIMESTAMPTZ '2026-01-14T00:00:00Z', u,
       'Signed Executive Order 14374 on 2026-01-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14374 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-01-20T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14374 document record, 91 FR 2457',
             'https://www.federalregister.gov/documents/2026/01/20/2026-01061/establishing-a-second-emergency-board-to-investigate-disputes-between-the-long-island-rail-road',
             'Signed 2026-01-14 and published 2026-01-20 at 91 FR 2457. The register''s disposition record for this document reads: ''See: EO 14349, September 16, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-01-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 11. Executive Order 14375 - Designating the Board of Peace as a Public International Organization Entitled To Enjoy Certain Privileges, Exemptions, and Immunities
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/01/22/2026-01271/designating-the-board-of-peace-as-a-public-international-organization-entitled-to-enjoy-certain';
  us := 'https://www.federalregister.gov/documents/2026/01/22/2026-01271/designating-the-board-of-peace-as-a-public-international-organization-entitled-to-enjoy-certain';

  SELECT id INTO m_executive_order_14375
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14375'
   LIMIT 1;

  IF m_executive_order_14375 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14375',
       'Designating the Board of Peace as a Public International Organization Entitled To Enjoy Certain Privileges, Exemptions, and Immunities',
       'Designating the Board of Peace as a Public International Organization Entitled To Enjoy Certain Privileges, Exemptions, and Immunities',
       'Signed 2026-01-16 and published at 91 FR 2837 on 2026-01-22. Designated the Board of Peace as a public international organization entitled to the privileges, exemptions, and immunities of the International Organizations Immunities Act.',
       NULL, TIMESTAMPTZ '2026-01-16T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14375", "frCitation": "91 FR 2837", "frDocumentNumber": "2026-01271"}'::jsonb)
    RETURNING id INTO m_executive_order_14375;
  END IF;

  IF m_executive_order_14375 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14375 AND issue_key = 'america_first_fp') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14375, 'america_first_fp', 45, true, 'yea_supports',
         'Section 1 designates the Board of Peace as a public international organization entitled to enjoy the privileges, exemptions, and immunities provided by the International Organizations Immunities Act, after finding that the United States participates in it.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14375, 'trump', 'issued', true, TIMESTAMPTZ '2026-01-16T00:00:00Z', u,
       'Signed Executive Order 14375 on 2026-01-16. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14375 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-01-22T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14375 document record, 91 FR 2837',
             'https://www.federalregister.gov/documents/2026/01/22/2026-01271/designating-the-board-of-peace-as-a-public-international-organization-entitled-to-enjoy-certain',
             'Signed 2026-01-16 and published 2026-01-22 at 91 FR 2837. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-01-22T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 12. Executive Order 14377 - Addressing State and Local Failures To Rebuild Los Angeles After Wildfire Disasters
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/01/29/2026-01871/addressing-state-and-local-failures-to-rebuild-los-angeles-after-wildfire-disasters';
  us := 'https://www.federalregister.gov/documents/2026/01/29/2026-01871/addressing-state-and-local-failures-to-rebuild-los-angeles-after-wildfire-disasters';

  SELECT id INTO m_executive_order_14377
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14377'
   LIMIT 1;

  IF m_executive_order_14377 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14377',
       'Addressing State and Local Failures To Rebuild Los Angeles After Wildfire Disasters',
       'Addressing State and Local Failures To Rebuild Los Angeles After Wildfire Disasters',
       'Signed 2026-01-23 and published at 91 FR 3989 on 2026-01-29. Ordered federal steps so that federally funded rebuilding of homes and businesses in the Pacific Palisades and Eaton Canyon wildfire areas proceeds quickly and is not held up by state and local permitting.',
       NULL, TIMESTAMPTZ '2026-01-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14377", "frCitation": "91 FR 3989", "frDocumentNumber": "2026-01871"}'::jsonb)
    RETURNING id INTO m_executive_order_14377;
  END IF;

  IF m_executive_order_14377 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14377 AND issue_key = 'disaster_resilience') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14377, 'disaster_resilience', 85, true, 'yea_supports',
         'Section 2 sets the policy that federally funded reconstruction projects in the wildfire-impacted neighborhoods proceed with the maximum speed compatible with public safety. Section 4 directs agencies to expedite federal reviews for structures rebuilt using Federal emergency-relief funds.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14377 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14377, 'permitting_reform', 70, false, 'yea_supports',
         'Section 3(a) directs the agencies to consider regulations that preempt State or local permitting processes that have unduly impeded the timely use of Federal emergency-relief funds and replace them with a requirement that builders self-certify compliance with substantive State and local health and safety standards.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14377 AND issue_key = 'states_federal_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14377, 'states_federal_power', 60, false, 'yea_opposes',
         'Section 3(a)(i) directs consideration of regulations that preempt State or local permitting processes, and other similar pre-approval requirements, that have unduly impeded the timely use of Federal emergency-relief funds.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14377 AND issue_key = 'housing_build') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14377, 'housing_build', 55, false, 'yea_supports',
         'Section 1 says State and local governments delay or prevent reconstruction by approving only a fraction of the permits needed to rebuild, and that nearly all of the tens of thousands of homes and businesses destroyed have not yet been rebuilt.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14377 AND issue_key = 'audit_spending') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14377, 'audit_spending', 50, false, 'yea_supports',
         'Section 6 directs FEMA to determine what amount of the nearly $3 billion in unspent Hazard Mitigation Grant Program funding granted to California was awarded arbitrarily, capriciously, or contrary to law, and to conduct a Federal audit of California''s use of that funding.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14377 AND issue_key = 'econ_smallbiz') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14377, 'econ_smallbiz', 35, false, 'yea_supports',
         'Section 1 says American families and small businesses affected by the wildfires remain displaced, and section 6 refers to expediting the use of funds for individuals, families, and small businesses.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14377, 'trump', 'issued', true, TIMESTAMPTZ '2026-01-23T00:00:00Z', u,
       'Signed Executive Order 14377 on 2026-01-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14377 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-01-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14377 document record, 91 FR 3989',
             'https://www.federalregister.gov/documents/2026/01/29/2026-01871/addressing-state-and-local-failures-to-rebuild-los-angeles-after-wildfire-disasters',
             'Signed 2026-01-23 and published 2026-01-29 at 91 FR 3989. The register''s disposition record for this document reads: ''See: EO 14181, January 24, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-01-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 13. Executive Order 14378 - Continuance of the Federal Emergency Management Agency Review Council
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/01/29/2026-01872/continuance-of-the-federal-emergency-management-agency-review-council';
  us := 'https://www.federalregister.gov/documents/2026/01/29/2026-01872/continuance-of-the-federal-emergency-management-agency-review-council';

  SELECT id INTO m_executive_order_14378
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14378'
   LIMIT 1;

  IF m_executive_order_14378 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14378',
       'Continuance of the Federal Emergency Management Agency Review Council',
       'Continuance of the Federal Emergency Management Agency Review Council',
       'Signed 2026-01-23 and published at 91 FR 3993 on 2026-01-29. Continued the Federal Emergency Management Agency Review Council until March 25, 2026, and kept the Homeland Security Secretary in charge of its advisory committee functions.',
       NULL, TIMESTAMPTZ '2026-01-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14378", "frCitation": "91 FR 3993", "frDocumentNumber": "2026-01872"}'::jsonb)
    RETURNING id INTO m_executive_order_14378;
  END IF;

  IF m_executive_order_14378 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14378 AND issue_key = 'disaster_resilience') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14378, 'disaster_resilience', 60, true, 'yea_supports',
         'Section 1 continues the Federal Emergency Management Agency Review Council, created by Executive Order 14180, until March 25, 2026. Section 2 provides that the Federal Advisory Committee Act functions for the council shall be performed by the Secretary of Homeland Security.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14378, 'trump', 'issued', true, TIMESTAMPTZ '2026-01-23T00:00:00Z', u,
       'Signed Executive Order 14378 on 2026-01-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14378 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-01-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14378 document record, 91 FR 3993',
             'https://www.federalregister.gov/documents/2026/01/29/2026-01872/continuance-of-the-federal-emergency-management-agency-review-council',
             'Signed 2026-01-23 and published 2026-01-29 at 91 FR 3993. The register''s disposition record for this document reads: ''See: EO 14181, January 24, 2025 Superseded by (in part): EO 14397, March 24, 2026''. The order stood as published until the later action recorded in the row below superseded its operative sections. That the order stood is a fact about the record and is reported separately from what superseded it. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-01-29T00:00:00Z');
    END IF;
    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2026-03-24T00:00:00Z',
             'President of the United States, by later executive order',
             'Federal Register — Executive Order 14397, Further Continuance of the Federal Emergency Management Agency Review Council, 91 FR 15509',
             'https://www.federalregister.gov/documents/2026/03/27/2026-06075/further-continuance-of-the-federal-emergency-management-agency-review-council',
             'The register records this order as superseded in part by Executive Order 14397. Executive Order 14397, signed March 24, 2026 and published March 27, 2026, states that sections 1 and 2 of Executive Order 14378 "are hereby superseded by sections 1 and 2 of this order," replacing the continuance of the Federal Emergency Management Agency Review Council until March 25, 2026 with a further continuance until 10 days after the council report is submitted or May 29, 2026, whichever occurs first. The supersession covers the operative sections, so this row records their replacement by the later continuance. Read from Executive Order 14397 itself; this is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2026-03-24T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 14. Executive Order 14379 - Addressing Addiction Through the Great American Recovery Initiative
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/02/03/2026-02249/addressing-addiction-through-the-great-american-recovery-initiative';
  us := 'https://www.federalregister.gov/documents/2026/02/03/2026-02249/addressing-addiction-through-the-great-american-recovery-initiative';

  SELECT id INTO m_executive_order_14379
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14379'
   LIMIT 1;

  IF m_executive_order_14379 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14379',
       'Addressing Addiction Through the Great American Recovery Initiative',
       'Addressing Addiction Through the Great American Recovery Initiative',
       'Signed 2026-01-29 and published at 91 FR 5081 on 2026-02-03. Established the White House Great American Recovery Initiative to coordinate the federal response to addiction, including treatment and recovery support.',
       NULL, TIMESTAMPTZ '2026-01-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14379", "frCitation": "91 FR 5081", "frDocumentNumber": "2026-02249"}'::jsonb)
    RETURNING id INTO m_executive_order_14379;
  END IF;

  IF m_executive_order_14379 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14379 AND issue_key = 'opioid_crisis') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14379, 'opioid_crisis', 80, true, 'yea_supports',
         'Section 2 establishes the White House Great American Recovery Initiative. Section 3 directs it to recommend steps to coordinate the Federal Government''s response to the addiction crisis and to advise on programs that integrate prevention, treatment, and recovery support.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14379 AND issue_key = 'healthcare') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14379, 'healthcare', 60, false, 'yea_supports',
         'Section 3(iii) directs advice on implementing programs that integrate prevention, early intervention, treatment, recovery support, and re-entry into relevant public health and healthcare systems. Section 3(iv) directs advice on directing grants to support addiction recovery.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14379 AND issue_key = 'health_mental') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14379, 'health_mental', 55, false, 'yea_supports',
         'Section 1 describes addiction, also known as substance use disorder, as a chronic, treatable disease. Section 2(b) includes the Assistant Secretary for Mental Health and Substance Use among the members of the Initiative.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14379, 'trump', 'issued', true, TIMESTAMPTZ '2026-01-29T00:00:00Z', u,
       'Signed Executive Order 14379 on 2026-01-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14379 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-02-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14379 document record, 91 FR 5081',
             'https://www.federalregister.gov/documents/2026/02/03/2026-02249/addressing-addiction-through-the-great-american-recovery-initiative',
             'Signed 2026-01-29 and published 2026-02-03 at 91 FR 5081. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-02-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 15. Executive Order 14380 - Addressing Threats to the United States by the Government of Cuba
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/02/03/2026-02250/addressing-threats-to-the-united-states-by-the-government-of-cuba';
  us := 'https://www.federalregister.gov/documents/2026/02/03/2026-02250/addressing-threats-to-the-united-states-by-the-government-of-cuba';

  SELECT id INTO m_executive_order_14380
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14380'
   LIMIT 1;

  IF m_executive_order_14380 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14380',
       'Addressing Threats to the United States by the Government of Cuba',
       'Addressing Threats to the United States by the Government of Cuba',
       'Signed 2026-01-29 and published at 91 FR 5085 on 2026-02-03. Declared a national emergency over the Government of Cuba and set up a tariff system allowing an additional duty on goods from any country that sells or provides oil to Cuba.',
       NULL, TIMESTAMPTZ '2026-01-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14380", "frCitation": "91 FR 5085", "frDocumentNumber": "2026-02250"}'::jsonb)
    RETURNING id INTO m_executive_order_14380;
  END IF;

  IF m_executive_order_14380 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14380 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14380, 'tariffs_growth', 80, true, 'yea_supports',
         'Section 1 declares a national emergency with respect to the threat posed by the Government of Cuba and determines that a tariff system is necessary. Section 2(a) provides that an additional ad valorem rate of duty may be imposed on goods that are products of any other country that directly or indirectly sells or otherwise provides any oil to Cuba.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14380 AND issue_key = 'america_first_fp') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14380, 'america_first_fp', 65, false, 'yea_supports',
         'Section 1 says the Government of Cuba aligns itself with and provides support for hostile countries and transnational terrorist groups, including Russia, the PRC, Iran, Hamas, and Hezbollah, and declares a national emergency with respect to that threat.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14380 AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14380, 'tariffs_authority', 55, false, 'yea_opposes',
         'The order cites the International Emergency Economic Powers Act and the National Emergencies Act, and section 2 establishes a system under which an additional ad valorem duty may be imposed.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14380 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14380, 'econ_trade', 50, false, 'yea_supports',
         'Section 1 states that to deal with the national emergency it is necessary and appropriate to establish a tariff system, and section 2 sets out how the additional duty may be imposed.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14380 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14380, 'china_policy', 40, false, 'yea_supports',
         'Section 1 says Cuba continues to build deep intelligence and defense cooperation with the PRC.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14380 AND issue_key = 'free_speech') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14380, 'free_speech', 35, false, 'yea_supports',
         'Section 1 says the Cuban regime denies the Cuban people free speech and press, prohibits free press, and denies the ability to speak freely, including on the internet.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14380 AND issue_key = 'religious_liberty') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14380, 'religious_liberty', 30, false, 'yea_supports',
         'Section 1 says Cuban authorities harass worshippers, block free association by civil society organizations, and prohibit free press.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14380, 'trump', 'issued', true, TIMESTAMPTZ '2026-01-29T00:00:00Z', u,
       'Signed Executive Order 14380 on 2026-01-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14380 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-02-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14380 document record, 91 FR 5085',
             'https://www.federalregister.gov/documents/2026/02/03/2026-02250/addressing-threats-to-the-united-states-by-the-government-of-cuba',
             'Signed 2026-01-29 and published 2026-02-03 at 91 FR 5085. The register''s disposition record for this document reads: ''See: EO 14389, February 20, 2026; EO 14404, May 1, 2026''. The order stood as published until the later action recorded in the row below ended its additional duties. That the order stood is a fact about the record and is reported separately from what ended those duties. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-02-03T00:00:00Z');
    END IF;
    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2026-02-20T00:00:00Z',
             'President of the United States, by later executive order',
             'Federal Register — Executive Order 14389, Ending Certain Tariff Actions, 91 FR 9437',
             'https://www.federalregister.gov/documents/2026/02/25/2026-03832/ending-certain-tariff-actions',
             'Executive Order 14389, signed February 20, 2026 and published February 25, 2026, provides that the additional ad valorem duties imposed under the International Emergency Economic Powers Act by this order "shall no longer be in effect and, as soon as practicable, shall no longer be collected." That order names this one expressly and states that the national emergency declared or described in it, and every other action taken under it that does not impose or implement those duties, are unaffected, so this row records the end of the duties and not the end of the order. Read from Executive Order 14389 itself; this is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2026-02-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 16. Executive Order 14381 - Celebrating American Greatness With American Motor Racing
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/02/04/2026-02292/celebrating-american-greatness-with-american-motor-racing';
  us := 'https://www.federalregister.gov/documents/2026/02/04/2026-02292/celebrating-american-greatness-with-american-motor-racing';

  SELECT id INTO m_executive_order_14381
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14381'
   LIMIT 1;

  IF m_executive_order_14381 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14381',
       'Celebrating American Greatness With American Motor Racing',
       'Celebrating American Greatness With American Motor Racing',
       'Signed 2026-01-30 and published at 91 FR 5211 on 2026-02-04. Announced the Freedom 250 Grand Prix, an IndyCar street race in Washington near the National Mall, to celebrate America''s 250th birthday, and directed a route and expedited permits for it.',
       NULL, TIMESTAMPTZ '2026-01-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14381", "frCitation": "91 FR 5211", "frDocumentNumber": "2026-02292"}'::jsonb)
    RETURNING id INTO m_executive_order_14381;
  END IF;

  IF m_executive_order_14381 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14381 AND issue_key = 'civics_education') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14381, 'civics_education', 55, true, 'yea_supports',
         'Section 1 announces the Freedom 250 Grand Prix in celebration of America''s 250th birthday. Section 2 directs designation of a route, and section 3 directs expeditious issuance of permits and approvals.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14381 AND issue_key = 'travel_tourism') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14381, 'travel_tourism', 40, false, 'yea_supports',
         'Section 1 notes that people travel from across the globe to the Indianapolis 500 and says the race will showcase the majesty of the capital. Section 3 directs steps so that aerial photography may be used to enhance the public''s enjoyment of the race.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14381, 'trump', 'issued', true, TIMESTAMPTZ '2026-01-30T00:00:00Z', u,
       'Signed Executive Order 14381 on 2026-01-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14381 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-02-04T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14381 document record, 91 FR 5211',
             'https://www.federalregister.gov/documents/2026/02/04/2026-02292/celebrating-american-greatness-with-american-motor-racing',
             'Signed 2026-01-30 and published 2026-02-04 at 91 FR 5211. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-02-04T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 17. Executive Order 14383 - Establishing an America First Arms Transfer Strategy
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/02/11/2026-02814/establishing-an-america-first-arms-transfer-strategy';
  us := 'https://www.federalregister.gov/documents/2026/02/11/2026-02814/establishing-an-america-first-arms-transfer-strategy';

  SELECT id INTO m_executive_order_14383
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14383'
   LIMIT 1;

  IF m_executive_order_14383 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14383',
       'Establishing an America First Arms Transfer Strategy',
       'Establishing an America First Arms Transfer Strategy',
       'Signed 2026-02-06 and published at 91 FR 6497 on 2026-02-11. Established an America First Arms Transfer Strategy that uses foreign arms purchases to build United States defense production capacity and streamlines arms sales processes.',
       NULL, TIMESTAMPTZ '2026-02-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14383", "frCitation": "91 FR 6497", "frDocumentNumber": "2026-02814"}'::jsonb)
    RETURNING id INTO m_executive_order_14383;
  END IF;

  IF m_executive_order_14383 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14383 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14383, 'strong_defense', 85, true, 'yea_supports',
         'Section 2 sets the policy of using arms transfers as a tool of foreign policy and to expand strategically relevant industrial production capacity. Section 4 directs steps to streamline the defense sales process, including end-use monitoring criteria and third-party transfer review.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14383 AND issue_key = 'america_first_fp') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14383, 'america_first_fp', 65, false, 'yea_supports',
         'Section 1 says future arms sales will prioritize American interests by using foreign purchases and capital to build American production and capacity. Section 3(a)(iv) prioritizes arms sales to partners that have invested in their own self-defense or contribute to economic security.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14383 AND issue_key = 'econ_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14383, 'econ_growth', 45, false, 'yea_supports',
         'Section 3(a)(ii) says the United States will use foreign purchases and capital to support domestic reindustrialization, expand production capacity, and improve the resilience of the defense industrial base.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14383 AND issue_key = 'gov_transparency') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14383, 'gov_transparency', 35, false, 'yea_supports',
         'Section 5(b) directs the Secretaries of State, War, and Commerce to begin to publish aggregate quarterly performance metrics on FMS case development and execution, and on the adjudication of Commerce and State export licenses.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14383, 'trump', 'issued', true, TIMESTAMPTZ '2026-02-06T00:00:00Z', u,
       'Signed Executive Order 14383 on 2026-02-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14383 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-02-11T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14383 document record, 91 FR 6497',
             'https://www.federalregister.gov/documents/2026/02/11/2026-02814/establishing-an-america-first-arms-transfer-strategy',
             'Signed 2026-02-06 and published 2026-02-11 at 91 FR 6497. The register''s disposition record for this document reads: ''Amends: EO 13637, March 8, 2013 See: EO 14268, April 9, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-02-11T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 18. Executive Order 14384 - Modifying Duties To Address Threats to the United States by the Government of the Russian Federation
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/02/11/2026-02818/modifying-duties-to-address-threats-to-the-united-states-by-the-government-of-the-russian-federation';
  us := 'https://www.federalregister.gov/documents/2026/02/11/2026-02818/modifying-duties-to-address-threats-to-the-united-states-by-the-government-of-the-russian-federation';

  SELECT id INTO m_executive_order_14384
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14384'
   LIMIT 1;

  IF m_executive_order_14384 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14384',
       'Modifying Duties To Address Threats to the United States by the Government of the Russian Federation',
       'Modifying Duties To Address Threats to the United States by the Government of the Russian Federation',
       'Signed 2026-02-06 and published at 91 FR 6501 on 2026-02-11. Removed the additional 25 percent duty on products of India that had been imposed over India''s imports of Russian oil, after finding India had committed to stop those imports.',
       NULL, TIMESTAMPTZ '2026-02-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14384", "frCitation": "91 FR 6501", "frDocumentNumber": "2026-02818"}'::jsonb)
    RETURNING id INTO m_executive_order_14384;
  END IF;

  IF m_executive_order_14384 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14384 AND issue_key = 'russia_sanctions') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14384, 'russia_sanctions', 75, true, 'yea_opposes',
         'Section 1 determines that India has taken significant steps to address the national emergency described in Executive Order 14066 and determines to eliminate the additional ad valorem rate of duty imposed on imports of articles of India pursuant to Executive Order 14329. Section 2 ends that duty effective February 7, 2026.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14384 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14384, 'tariffs_prices', 60, false, 'yea_supports',
         'Section 2 provides that products of India shall no longer be subject to the additional ad valorem rate of duty of 25 percent imposed pursuant to Executive Order 14329, and that refunds shall be processed pursuant to applicable law.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14384 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14384, 'econ_trade', 50, false, 'yea_supports',
         'Section 1 notes that India has committed to stop directly or indirectly importing Russian Federation oil, has represented that it will purchase United States energy products, and has committed to a framework to expand defense cooperation.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14384 AND issue_key = 'ukraine_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14384, 'ukraine_policy', 40, false, 'yea_supports',
         'Section 1 describes Executive Order 14066 as addressing continued Russian Federation efforts to undermine the sovereignty and territorial integrity of Ukraine, and modifies duties to deal with that national emergency.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14384 AND issue_key = 'cost_living') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14384, 'cost_living', 35, false, 'yea_supports',
         'Section 2 terminates the additional 25 percent duty on products of India and the related tariff headings.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14384, 'trump', 'issued', true, TIMESTAMPTZ '2026-02-06T00:00:00Z', u,
       'Signed Executive Order 14384 on 2026-02-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14384 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-02-11T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14384 document record, 91 FR 6501',
             'https://www.federalregister.gov/documents/2026/02/11/2026-02818/modifying-duties-to-address-threats-to-the-united-states-by-the-government-of-the-russian-federation',
             'Signed 2026-02-06 and published 2026-02-11 at 91 FR 6501. The register''s disposition record for this document reads: ''See: EO 14066, March 8, 2022; EO 14329, August 6, 2025; Notice of March 24, 2026 (91 FR 15515)''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-02-11T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 19. Executive Order 14385 - Protecting the National Security and Welfare of the United States and Its Citizens From Criminal Actors and Other Public Safety Threats
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/02/11/2026-02819/protecting-the-national-security-and-welfare-of-the-united-states-and-its-citizens-from-criminal';
  us := 'https://www.federalregister.gov/documents/2026/02/11/2026-02819/protecting-the-national-security-and-welfare-of-the-united-states-and-its-citizens-from-criminal';

  SELECT id INTO m_executive_order_14385
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14385'
   LIMIT 1;

  IF m_executive_order_14385 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14385',
       'Protecting the National Security and Welfare of the United States and Its Citizens From Criminal Actors and Other Public Safety Threats',
       'Protecting the National Security and Welfare of the United States and Its Citizens From Criminal Actors and Other Public Safety Threats',
       'Signed 2026-02-06 and published at 91 FR 6505 on 2026-02-11. Directed the Justice Department to give Homeland Security access to criminal history records for immigration screening and vetting, and allowed reciprocal sharing of felony conviction records with trusted countries.',
       NULL, TIMESTAMPTZ '2026-02-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14385", "frCitation": "91 FR 6505", "frDocumentNumber": "2026-02819"}'::jsonb)
    RETURNING id INTO m_executive_order_14385;
  END IF;

  IF m_executive_order_14385 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14385 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14385, 'border_security', 80, true, 'yea_supports',
         'Section 2 directs the Attorney General to provide DHS with access to criminal history record information for purposes related to DHS screening and vetting missions. Section 3 allows DHS to exchange such records with border security and immigration authorities of Visa Waiver Program and other trusted countries on a reciprocal basis.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14385 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14385, 'tough_on_crime', 55, false, 'yea_supports',
         'Section 1 states the policy of protecting the welfare and security of the United States and its citizens from criminal actors, which may include foreign nationals with criminal histories.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14385 AND issue_key = 'privacy_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14385, 'privacy_rights', 30, false, 'yea_supports',
         'Section 3(b) requires that exchanges with foreign countries be under an agreement that contains appropriate safeguards to protect the privacy of United States persons and other individuals.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14385, 'trump', 'issued', true, TIMESTAMPTZ '2026-02-06T00:00:00Z', u,
       'Signed Executive Order 14385 on 2026-02-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14385 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-02-11T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14385 document record, 91 FR 6505',
             'https://www.federalregister.gov/documents/2026/02/11/2026-02819/protecting-the-national-security-and-welfare-of-the-united-states-and-its-citizens-from-criminal',
             'Signed 2026-02-06 and published 2026-02-11 at 91 FR 6505. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-02-11T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 20. Executive Order 14386 - Strengthening United States National Defense With America's Beautiful Clean Coal Power Generation Fleet
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/02/17/2026-03156/strengthening-united-states-national-defense-with-americas-beautiful-clean-coal-power-generation';
  us := 'https://www.federalregister.gov/documents/2026/02/17/2026-03156/strengthening-united-states-national-defense-with-americas-beautiful-clean-coal-power-generation';

  SELECT id INTO m_executive_order_14386
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14386'
   LIMIT 1;

  IF m_executive_order_14386 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14386',
       'Strengthening United States National Defense With America''s Beautiful Clean Coal Power Generation Fleet',
       'Strengthening United States National Defense With America''s Beautiful Clean Coal Power Generation Fleet',
       'Signed 2026-02-11 and published at 91 FR 7393 on 2026-02-17. Directed the Defense Department to seek long-term power purchase agreements with coal-fired plants to serve military installations and other mission-critical facilities.',
       NULL, TIMESTAMPTZ '2026-02-11T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14386", "frCitation": "91 FR 7393", "frDocumentNumber": "2026-03156"}'::jsonb)
    RETURNING id INTO m_executive_order_14386;
  END IF;

  IF m_executive_order_14386 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14386 AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14386, 'energy_production', 80, true, 'yea_supports',
         'Section 3 directs the Secretary of War, in coordination with the Secretary of Energy, to seek to procure power from the United States coal generation fleet by approving long-term Power Purchase Agreements with coal-fired energy production facilities.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14386 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14386, 'strong_defense', 65, false, 'yea_supports',
         'Section 1 says coal generation ensures that military installations, command centers, and defense-industrial bases remain fully powered under all conditions, and section 3 gives priority to projects that enhance mission assurance for defense and intelligence capabilities.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14386 AND issue_key = 'grid_reliability') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14386, 'grid_reliability', 60, false, 'yea_supports',
         'Section 3(a) gives priority to projects that enhance grid reliability and blackout prevention. Section 1 cites the reliability of the coal-fired generation fleet in providing continuous, on-demand baseload power.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14386 AND issue_key = 'climate_action') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14386, 'climate_action', 40, false, 'yea_opposes',
         'Section 1 says the grid must remain resilient and reliable, and not reliant on intermittent energy sources. Section 2 states the policy that coal is essential to national and economic security.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14386, 'trump', 'issued', true, TIMESTAMPTZ '2026-02-11T00:00:00Z', u,
       'Signed Executive Order 14386 on 2026-02-11. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14386 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-02-17T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14386 document record, 91 FR 7393',
             'https://www.federalregister.gov/documents/2026/02/17/2026-03156/strengthening-united-states-national-defense-with-americas-beautiful-clean-coal-power-generation',
             'Signed 2026-02-11 and published 2026-02-17 at 91 FR 7393. The register''s disposition record for this document reads: ''See: EO 14156, January 20, 2025; EO 14241, March 20, 2025; EO 14261, April 8, 2025; EO 14262, April 8, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-02-17T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 21. Executive Order 14388 - Continuing the Suspension of Duty-Free De Minimis Treatment for All Countries
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/02/25/2026-03829/continuing-the-suspension-of-duty-free-de-minimis-treatment-for-all-countries';
  us := 'https://www.federalregister.gov/documents/2026/02/25/2026-03829/continuing-the-suspension-of-duty-free-de-minimis-treatment-for-all-countries';

  SELECT id INTO m_executive_order_14388
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14388'
   LIMIT 1;

  IF m_executive_order_14388 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14388',
       'Continuing the Suspension of Duty-Free De Minimis Treatment for All Countries',
       'Continuing the Suspension of Duty-Free De Minimis Treatment for All Countries',
       'Signed 2026-02-20 and published at 91 FR 9433 on 2026-02-25. Continued the suspension of duty-free de minimis treatment for low-value shipments from all countries and revised the duty rules for international postal shipments.',
       NULL, TIMESTAMPTZ '2026-02-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14388", "frCitation": "91 FR 9433", "frDocumentNumber": "2026-03829"}'::jsonb)
    RETURNING id INTO m_executive_order_14388;
  END IF;

  IF m_executive_order_14388 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14388 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14388, 'tariffs_growth', 85, true, 'yea_supports',
         'Section 2 revises section 2 of Executive Order 14324 so that the duty-free de minimis exemption shall not apply to covered shipments regardless of value, country of origin, mode of transportation, or method of entry. Section 3 revises the duty rates for international postal shipments.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14388 AND issue_key = 'immig_fentanyl') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14388, 'immig_fentanyl', 55, false, 'yea_supports',
         'Section 1 states that these actions are necessary and appropriate to deal with the national emergencies declared in Executive Order 14193, Executive Order 14194, Executive Order 14195, and Executive Order 14257.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14388 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14388, 'tariffs_prices', 50, false, 'yea_opposes',
         'Section 3 provides that a duty equal to the rate provided in the Proclamation of February 20, 2026, imposing a temporary import surcharge, shall be assessed on each dutiable postal item.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14388 AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14388, 'tariffs_authority', 50, false, 'yea_opposes',
         'The order cites the International Emergency Economic Powers Act and the National Emergencies Act as authority for continuing the suspension.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14388 AND issue_key = 'cost_living') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14388, 'cost_living', 40, false, 'yea_opposes',
         'Section 2 continues the suspension regardless of country of origin, and section 3 sets duties on international postal shipments.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14388 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14388, 'econ_trade', 40, false, 'yea_supports',
         'Section 2 provides that covered shipments shall be subject to all applicable duties, taxes, fees, exactions, and charges, and section 3(c) requires the country of origin and value to be declared.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14388, 'trump', 'issued', true, TIMESTAMPTZ '2026-02-20T00:00:00Z', u,
       'Signed Executive Order 14388 on 2026-02-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14388 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-02-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14388 document record, 91 FR 9433',
             'https://www.federalregister.gov/documents/2026/02/25/2026-03829/continuing-the-suspension-of-duty-free-de-minimis-treatment-for-all-countries',
             'Signed 2026-02-20 and published 2026-02-25 at 91 FR 9433. The register''s disposition record for this document reads: ''See: EO 14193, February 1, 2025; EO 14194, February 1, 2025; EO 14195, February 1, 2025; EO 14257, April 2, 2025; EO 14389, February 20, 2026 Amends: EO 14324, July 30, 2025 Republished at: 91 FR 17839, April 9, 2026''. The later publication at 91 FR 17839 on April 9, 2026 is a republication of this same order, not a new order, and it is not counted as a separate action. Executive Order 14389, signed the same day, states that this order is unaffected by it. Nothing has revoked or superseded this order, so it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-02-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 22. Executive Order 14390 - Combating Cybercrime, Fraud, and Predatory Schemes Against American Citizens
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/03/11/2026-04826/combating-cybercrime-fraud-and-predatory-schemes-against-american-citizens';
  us := 'https://www.federalregister.gov/documents/2026/03/11/2026-04826/combating-cybercrime-fraud-and-predatory-schemes-against-american-citizens';

  SELECT id INTO m_executive_order_14390
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14390'
   LIMIT 1;

  IF m_executive_order_14390 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14390',
       'Combating Cybercrime, Fraud, and Predatory Schemes Against American Citizens',
       'Combating Cybercrime, Fraud, and Predatory Schemes Against American Citizens',
       'Signed 2026-03-06 and published at 91 FR 12051 on 2026-03-11. Ordered an action plan and a federal operational cell to detect, disrupt, and dismantle foreign criminal groups running scam centers and cybercrime against Americans.',
       NULL, TIMESTAMPTZ '2026-03-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14390", "frCitation": "91 FR 12051", "frDocumentNumber": "2026-04826"}'::jsonb)
    RETURNING id INTO m_executive_order_14390;
  END IF;

  IF m_executive_order_14390 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14390 AND issue_key = 'cybersecurity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14390, 'cybersecurity', 85, true, 'yea_supports',
         'Section 2 directs an action plan that provides for an operational cell within the National Coordination Center responsible for coordinating Federal efforts to detect, disrupt, dismantle, and deter cyber-enabled criminal activity conducted by foreign transnational criminal organizations.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14390 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14390, 'tough_on_crime', 65, false, 'yea_supports',
         'Section 2(d) directs the Attorney General to continue to prioritize prosecutions of defendants engaged in cyber-enabled fraud, including scam centers and sextortion schemes.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14390 AND issue_key = 'econ_corp_account') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14390, 'econ_corp_account', 45, false, 'yea_supports',
         'Section 3 directs the Attorney General to submit a recommendation regarding a Victims Restoration Program designed to provide restoration or remission to victims of cyber-enabled fraud schemes from funds clawed back, forfeited, or seized.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14390 AND issue_key = 'america_first_fp') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14390, 'america_first_fp', 40, false, 'yea_supports',
         'Section 4 directs the Secretary of State to engage foreign governments and to ensure that nations that tolerate such predatory activity face consequences such as the limitation of foreign assistance, targeted sanctions, visa restrictions, and trade penalties.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14390, 'trump', 'issued', true, TIMESTAMPTZ '2026-03-06T00:00:00Z', u,
       'Signed Executive Order 14390 on 2026-03-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14390 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-03-11T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14390 document record, 91 FR 12051',
             'https://www.federalregister.gov/documents/2026/03/11/2026-04826/combating-cybercrime-fraud-and-predatory-schemes-against-american-citizens',
             'Signed 2026-03-06 and published 2026-03-11 at 91 FR 12051. The register''s disposition record for this document reads: ''See: EO 14159, January 20, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-03-11T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 23. Executive Order 14391 - Adjusting Certain Delegations Under the Defense Production Act
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/03/18/2026-05382/adjusting-certain-delegations-under-the-defense-production-act';
  us := 'https://www.federalregister.gov/documents/2026/03/18/2026-05382/adjusting-certain-delegations-under-the-defense-production-act';

  SELECT id INTO m_executive_order_14391
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14391'
   LIMIT 1;

  IF m_executive_order_14391 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14391',
       'Adjusting Certain Delegations Under the Defense Production Act',
       'Adjusting Certain Delegations Under the Defense Production Act',
       'Signed 2026-03-13 and published at 91 FR 13199 on 2026-03-18. Added the Secretary of Energy as a holder of delegated Defense Production Act authority and clarified when agency heads may act under the national energy emergency order without first recommending action to the President.',
       NULL, TIMESTAMPTZ '2026-03-13T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14391", "frCitation": "91 FR 13199", "frDocumentNumber": "2026-05382"}'::jsonb)
    RETURNING id INTO m_executive_order_14391;
  END IF;

  IF m_executive_order_14391 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14391 AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14391, 'energy_production', 65, true, 'yea_supports',
         'Section 2 amends Executive Order 13603 to delegate authority to the Secretary of Commerce and the Secretary of Energy. Section 3 clarifies that section 2(a) of Executive Order 14156 does not require a recommendation to the President when the agency head already holds delegated authority.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14391 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14391, 'strong_defense', 45, false, 'yea_supports',
         'Section 1 says Executive Order 13603 delegates certain authorities of the President under the Defense Production Act to specified agency heads, and section 2 amends that delegation.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14391, 'trump', 'issued', true, TIMESTAMPTZ '2026-03-13T00:00:00Z', u,
       'Signed Executive Order 14391 on 2026-03-13. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14391 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-03-18T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14391 document record, 91 FR 13199',
             'https://www.federalregister.gov/documents/2026/03/18/2026-05382/adjusting-certain-delegations-under-the-defense-production-act',
             'Signed 2026-03-13 and published 2026-03-18 at 91 FR 13199. The register''s disposition record for this document reads: ''Amends: EO 13603, March 16, 2012 See: EO 14156, January 20, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-03-18T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 24. Executive Order 14392 - Ensuring Truthful Advertising of Products Claiming To Be Made in America
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/03/18/2026-05383/ensuring-truthful-advertising-of-products-claiming-to-be-made-in-america';
  us := 'https://www.federalregister.gov/documents/2026/03/18/2026-05383/ensuring-truthful-advertising-of-products-claiming-to-be-made-in-america';

  SELECT id INTO m_executive_order_14392
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14392'
   LIMIT 1;

  IF m_executive_order_14392 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14392',
       'Ensuring Truthful Advertising of Products Claiming To Be Made in America',
       'Ensuring Truthful Advertising of Products Claiming To Be Made in America',
       'Signed 2026-03-13 and published at 91 FR 13201 on 2026-03-18. Directed the Federal Trade Commission to prioritize enforcement against false Made in America claims and directed agencies to verify American-origin claims on products sold to the government.',
       NULL, TIMESTAMPTZ '2026-03-13T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14392", "frCitation": "91 FR 13201", "frDocumentNumber": "2026-05383"}'::jsonb)
    RETURNING id INTO m_executive_order_14392;
  END IF;

  IF m_executive_order_14392 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14392 AND issue_key = 'america_first') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14392, 'america_first', 70, true, 'yea_supports',
         'Section 2(a) directs the FTC Chairman to prioritize enforcement actions where a claim that a product is Made in America or Made in the U.S.A. violates the law. Section 2(d) directs agencies to verify Buy American Act and similar claims for products acquired through government-wide contracts.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14392 AND issue_key = 'econ_corp_account') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14392, 'econ_corp_account', 55, false, 'yea_supports',
         'Section 2(b) directs the FTC to consider proposed regulations providing that the failure of an online marketplace to establish procedures for verifying country-of-origin claims may constitute an unfair or deceptive act or practice.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14392 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14392, 'econ_trade', 40, false, 'yea_supports',
         'Section 2(c) directs agencies with oversight of country-of-origin labeling to consider promulgating regulations that promote voluntary country-of-origin labeling for products made or manufactured in the United States.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14392, 'trump', 'issued', true, TIMESTAMPTZ '2026-03-13T00:00:00Z', u,
       'Signed Executive Order 14392 on 2026-03-13. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14392 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-03-18T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14392 document record, 91 FR 13201',
             'https://www.federalregister.gov/documents/2026/03/18/2026-05383/ensuring-truthful-advertising-of-products-claiming-to-be-made-in-america',
             'Signed 2026-03-13 and published 2026-03-18 at 91 FR 13201. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-03-18T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 25. Executive Order 14393 - Promoting Access to Mortgage Credit
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/03/18/2026-05384/promoting-access-to-mortgage-credit';
  us := 'https://www.federalregister.gov/documents/2026/03/18/2026-05384/promoting-access-to-mortgage-credit';

  SELECT id INTO m_executive_order_14393
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14393'
   LIMIT 1;

  IF m_executive_order_14393 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14393',
       'Promoting Access to Mortgage Credit',
       'Promoting Access to Mortgage Credit',
       'Signed 2026-03-13 and published at 91 FR 13203 on 2026-03-18. Directed regulators to consider easing mortgage rules so creditworthy borrowers, including rural and low- and moderate-income households, can get mortgage credit.',
       NULL, TIMESTAMPTZ '2026-03-13T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14393", "frCitation": "91 FR 13203", "frDocumentNumber": "2026-05384"}'::jsonb)
    RETURNING id INTO m_executive_order_14393;
  END IF;

  IF m_executive_order_14393 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14393 AND issue_key = 'housing') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14393, 'housing', 85, true, 'yea_supports',
         'Section 1 states the policy to improve the availability and affordability of mortgage credit. Section 2 directs the CFPB to consider amendments that tailor ability-to-repay and qualified mortgage requirements for smaller banks.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14393 AND issue_key = 'financial_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14393, 'financial_regulation', 70, false, 'yea_supports',
         'Section 1 sets the policy of tailoring rules for community banks and smaller banks. Section 4 directs consideration of revised capital regulations, and section 2(b) directs supervisory guidance favoring correction-first treatment of good-faith technical compliance errors.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14393 AND issue_key = 'housing_first_time') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14393, 'housing_first_time', 55, false, 'yea_supports',
         'Section 4(a)(iv) directs consideration of creating targeted FHLB liquidity programs for entry-level housing, owner-occupied purchase loans, and small residential builders.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14393 AND issue_key = 'housing_build') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14393, 'housing_build', 50, false, 'yea_supports',
         'Section 5 directs consideration of revising supervisory guidance to exclude one-to-four-family residential development and construction lending from commercial real estate concentration guidance.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14393 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14393, 'gov_regulation', 50, false, 'yea_supports',
         'Section 7 directs consideration of eliminating unnecessary wet-signature requirements, and section 10 directs consideration of eliminating duplicative or unnecessary licensing or registration requirements for mortgage loan officers of smaller banks.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14393 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14393, 'rural_ag', 35, false, 'yea_supports',
         'Section 1 says the regulatory changes resulted in reduced access to credit for some creditworthy borrowers, including rural households. Section 7 includes the Secretary of Agriculture among those directed to consider digital mortgage modernization.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14393 AND issue_key = 'veterans') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14393, 'veterans', 30, false, 'yea_supports',
         'Section 6(b) directs the Secretary of Veterans Affairs to consider aligning appraisal standards between the Federal Housing Administration and VA Home Loan Program and expanding post-closing repair flexibility.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14393, 'trump', 'issued', true, TIMESTAMPTZ '2026-03-13T00:00:00Z', u,
       'Signed Executive Order 14393 on 2026-03-13. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14393 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-03-18T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14393 document record, 91 FR 13203',
             'https://www.federalregister.gov/documents/2026/03/18/2026-05384/promoting-access-to-mortgage-credit',
             'Signed 2026-03-13 and published 2026-03-18 at 91 FR 13203. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-03-18T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 26. Executive Order 14395 - Establishing the Task Force To Eliminate Fraud
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/03/19/2026-05497/establishing-the-task-force-to-eliminate-fraud';
  us := 'https://www.federalregister.gov/documents/2026/03/19/2026-05497/establishing-the-task-force-to-eliminate-fraud';

  SELECT id INTO m_executive_order_14395
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14395'
   LIMIT 1;

  IF m_executive_order_14395 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14395',
       'Establishing the Task Force To Eliminate Fraud',
       'Establishing the Task Force To Eliminate Fraud',
       'Signed 2026-03-16 and published at 91 FR 13485 on 2026-03-19. Created a Task Force to Eliminate Fraud, chaired by the Vice President, to coordinate a national strategy against fraud, waste, and abuse in federal benefit programs.',
       NULL, TIMESTAMPTZ '2026-03-16T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14395", "frCitation": "91 FR 13485", "frDocumentNumber": "2026-05497"}'::jsonb)
    RETURNING id INTO m_executive_order_14395;
  END IF;

  IF m_executive_order_14395 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14395 AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14395, 'gov_waste', 85, true, 'yea_supports',
         'Section 2 establishes the Task Force to Eliminate Fraud within the Executive Office of the President. Section 3 directs it to coordinate and accelerate a comprehensive national strategy to stop fraud, waste, and abuse within Federal benefit programs.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14395 AND issue_key = 'audit_spending') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14395, 'audit_spending', 65, false, 'yea_supports',
         'Section 3(a) directs measures to improve eligibility verification and controls before funds are obligated or disbursed, and audit and prospective compliance monitoring. Section 4 directs minimum anti-fraud requirements.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14395 AND issue_key = 'medicaid') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14395, 'medicaid', 45, false, 'yea_supports',
         'Section 1 says Federal prosecutors estimate that Medicaid fraud in Minnesota in recent years could total in the billions, and includes Health and Human Services among the task force agencies.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14395 AND issue_key = 'snap_benefits') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14395, 'snap_benefits', 45, false, 'yea_supports',
         'Section 1 says nearly 9 percent of the roughly $866 million spent on food stamps in Minnesota each year is estimated to be spent in error, and describes a lawsuit by Minnesota and 20 other States over review of SNAP eligibility.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14395 AND issue_key = 'immigrant_benefits') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14395, 'immigrant_benefits', 40, false, 'yea_supports',
         'Section 1 says illegal aliens and others exploit programs intended for lawfully eligible Americans. Section 4(b)(iii) includes coordinated recovery and enforcement pathways to prevent immigration sponsor and beneficiary and household-related fraud.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14395 AND issue_key = 'child_care') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14395, 'child_care', 30, false, 'yea_supports',
         'Section 1 says hundreds of millions of dollars in Federal childcare funding to Minnesota were stolen by an organized ring.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14395, 'trump', 'issued', true, TIMESTAMPTZ '2026-03-16T00:00:00Z', u,
       'Signed Executive Order 14395 on 2026-03-16. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14395 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-03-19T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14395 document record, 91 FR 13485',
             'https://www.federalregister.gov/documents/2026/03/19/2026-05497/establishing-the-task-force-to-eliminate-fraud',
             'Signed 2026-03-16 and published 2026-03-19 at 91 FR 13485. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-03-19T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 27. Executive Order 14396 - Preserving America's Game
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/03/25/2026-05867/preserving-americas-game';
  us := 'https://www.federalregister.gov/documents/2026/03/25/2026-05867/preserving-americas-game';

  SELECT id INTO m_executive_order_14396
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14396'
   LIMIT 1;

  IF m_executive_order_14396 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14396',
       'Preserving America''s Game',
       'Preserving America''s Game',
       'Signed 2026-03-20 and published at 91 FR 14639 on 2026-03-25. Set a policy that no college football playoff or other postseason game be broadcast in conflict with the Army-Navy Game, citing the morale of the military service academies.',
       NULL, TIMESTAMPTZ '2026-03-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14396", "frCitation": "91 FR 14639", "frDocumentNumber": "2026-05867"}'::jsonb)
    RETURNING id INTO m_executive_order_14396;
  END IF;

  IF m_executive_order_14396 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14396 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14396, 'strong_defense', 50, true, 'yea_supports',
         'Section 1 states the policy that no college football game, specifically the College Football Playoffs or other postseason games, be broadcast in a manner that directly conflicts with the Army-Navy Game, citing morale of vital interest to the Department of War. Section 2 directs coordination toward an exclusive broadcast window.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14396, 'trump', 'issued', true, TIMESTAMPTZ '2026-03-20T00:00:00Z', u,
       'Signed Executive Order 14396 on 2026-03-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14396 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-03-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14396 document record, 91 FR 14639',
             'https://www.federalregister.gov/documents/2026/03/25/2026-05867/preserving-americas-game',
             'Signed 2026-03-20 and published 2026-03-25 at 91 FR 14639. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-03-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 28. Executive Order 14397 - Further Continuance of the Federal Emergency Management Agency Review Council
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/03/27/2026-06075/further-continuance-of-the-federal-emergency-management-agency-review-council';
  us := 'https://www.federalregister.gov/documents/2026/03/27/2026-06075/further-continuance-of-the-federal-emergency-management-agency-review-council';

  SELECT id INTO m_executive_order_14397
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14397'
   LIMIT 1;

  IF m_executive_order_14397 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14397',
       'Further Continuance of the Federal Emergency Management Agency Review Council',
       'Further Continuance of the Federal Emergency Management Agency Review Council',
       'Signed 2026-03-24 and published at 91 FR 15509 on 2026-03-27. Further continued the Federal Emergency Management Agency Review Council until 10 days after its report is submitted or May 29, 2026, whichever comes first.',
       NULL, TIMESTAMPTZ '2026-03-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14397", "frCitation": "91 FR 15509", "frDocumentNumber": "2026-06075"}'::jsonb)
    RETURNING id INTO m_executive_order_14397;
  END IF;

  IF m_executive_order_14397 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14397 AND issue_key = 'disaster_resilience') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14397, 'disaster_resilience', 60, true, 'yea_supports',
         'Section 1 further continues the Federal Emergency Management Agency Review Council until 10 days after the report required under Executive Order 14180 is submitted, or May 29, 2026, whichever occurs first. Section 3 supersedes sections 1 and 2 of Executive Order 14378.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14397, 'trump', 'issued', true, TIMESTAMPTZ '2026-03-24T00:00:00Z', u,
       'Signed Executive Order 14397 on 2026-03-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14397 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-03-27T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14397 document record, 91 FR 15509',
             'https://www.federalregister.gov/documents/2026/03/27/2026-06075/further-continuance-of-the-federal-emergency-management-agency-review-council',
             'Signed 2026-03-24 and published 2026-03-27 at 91 FR 15509. The register''s disposition record for this document reads: ''See: EO 14180, January 24, 2025 Supersedes (in part): EO 14378, January 23, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-03-27T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 29. Executive Order 14398 - Addressing DEI Discrimination by Federal Contractors
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/03/31/2026-06286/addressing-dei-discrimination-by-federal-contractors';
  us := 'https://www.federalregister.gov/documents/2026/03/31/2026-06286/addressing-dei-discrimination-by-federal-contractors';

  SELECT id INTO m_executive_order_14398
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14398'
   LIMIT 1;

  IF m_executive_order_14398 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14398',
       'Addressing DEI Discrimination by Federal Contractors',
       'Addressing DEI Discrimination by Federal Contractors',
       'Signed 2026-03-26 and published at 91 FR 16147 on 2026-03-31. Required federal contracts to include a clause barring contractors and subcontractors from racially discriminatory diversity, equity, and inclusion activities, with cancellation and debarment for violations.',
       NULL, TIMESTAMPTZ '2026-03-26T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14398", "frCitation": "91 FR 16147", "frDocumentNumber": "2026-06286"}'::jsonb)
    RETURNING id INTO m_executive_order_14398;
  END IF;

  IF m_executive_order_14398 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14398 AND issue_key = 'end_dei') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14398, 'end_dei', 90, true, 'yea_supports',
         'Section 3 directs agencies to ensure contracts include a clause under which the contractor agrees not to engage in racially discriminatory DEI activities. Section 4 directs cancellation, termination, or suspension of contracts and suspension and debarment for noncompliance.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14398 AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14398, 'gov_waste', 45, false, 'yea_supports',
         'Section 1 says DEI activities cause inefficiencies, waste, and abuse, and states the policy of promoting economy and efficiency in Federal contracting by preventing racial discrimination.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14398, 'trump', 'issued', true, TIMESTAMPTZ '2026-03-26T00:00:00Z', u,
       'Signed Executive Order 14398 on 2026-03-26. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14398 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-03-31T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14398 document record, 91 FR 16147',
             'https://www.federalregister.gov/documents/2026/03/31/2026-06286/addressing-dei-discrimination-by-federal-contractors',
             'Signed 2026-03-26 and published 2026-03-31 at 91 FR 16147. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-03-31T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 30. Executive Order 14400 - Urgent National Action To Save College Sports
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/04/09/2026-06961/urgent-national-action-to-save-college-sports';
  us := 'https://www.federalregister.gov/documents/2026/04/09/2026-06961/urgent-national-action-to-save-college-sports';

  SELECT id INTO m_executive_order_14400
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14400'
   LIMIT 1;

  IF m_executive_order_14400 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14400',
       'Urgent National Action To Save College Sports',
       'Urgent National Action To Save College Sports',
       'Signed 2026-04-03 and published at 91 FR 18267 on 2026-04-09. Directed agencies to weigh violations of college sports rules on eligibility, transfers, revenue sharing, and improper payments when judging universities that receive federal contracts or grants, to protect scholarships in women''s and Olympic sports.',
       NULL, TIMESTAMPTZ '2026-04-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14400", "frCitation": "91 FR 18267", "frDocumentNumber": "2026-06961"}'::jsonb)
    RETURNING id INTO m_executive_order_14400;
  END IF;

  IF m_executive_order_14400 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14400 AND issue_key = 'edu_college_cost') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14400, 'edu_college_cost', 70, true, 'yea_supports',
         'Section 4(a) directs agency heads that contract with or provide grants to higher education institutions to evaluate violations of governing body rules concerning eligibility limits, transfers, revenue-sharing, and improper financial activities. Section 1 cites almost $4 billion in scholarships.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14400 AND issue_key = 'states_federal_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14400, 'states_federal_power', 45, false, 'yea_opposes',
         'Section 5 directs the Attorney General to take appropriate measures to further meritorious actions to invalidate State laws that conflict with interstate intercollegiate athletic governing body rules.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14400, 'trump', 'issued', true, TIMESTAMPTZ '2026-04-03T00:00:00Z', u,
       'Signed Executive Order 14400 on 2026-04-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14400 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-04-09T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14400 document record, 91 FR 18267',
             'https://www.federalregister.gov/documents/2026/04/09/2026-06961/urgent-national-action-to-save-college-sports',
             'Signed 2026-04-03 and published 2026-04-09 at 91 FR 18267. The register''s disposition record for this document reads: ''See: EO 14322, July 24, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-04-09T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 31. Executive Order 14401 - Accelerating Medical Treatments for Serious Mental Illness
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/04/22/2026-07907/accelerating-medical-treatments-for-serious-mental-illness';
  us := 'https://www.federalregister.gov/documents/2026/04/22/2026-07907/accelerating-medical-treatments-for-serious-mental-illness';

  SELECT id INTO m_executive_order_14401
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14401'
   LIMIT 1;

  IF m_executive_order_14401 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14401',
       'Accelerating Medical Treatments for Serious Mental Illness',
       'Accelerating Medical Treatments for Serious Mental Illness',
       'Signed 2026-04-18 and published at 91 FR 21709 on 2026-04-22. Directed faster review and access pathways for psychedelic drugs, including ibogaine compounds, being studied for serious mental illness, and at least 50 million dollars for state partnerships.',
       NULL, TIMESTAMPTZ '2026-04-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14401", "frCitation": "91 FR 21709", "frDocumentNumber": "2026-07907"}'::jsonb)
    RETURNING id INTO m_executive_order_14401;
  END IF;

  IF m_executive_order_14401 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14401 AND issue_key = 'health_mental') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14401, 'health_mental', 85, true, 'yea_supports',
         'Section 2 directs priority review vouchers for appropriate psychedelic drugs with Breakthrough Therapy designation and a Right to Try pathway. Section 3 directs at least $50 million to support State programs advancing psychedelic drugs for serious mental illnesses.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14401 AND issue_key = 'veterans') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14401, 'veterans', 55, false, 'yea_supports',
         'Section 1 says the veteran suicide rate is more than twice the non-veteran adult rate. Section 4 directs HHS and FDA to collaborate with the Department of Veterans Affairs to increase clinical trial participation, data sharing, and real-world evidence on psychedelic drugs.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14401 AND issue_key = 'medical_freedom') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14401, 'medical_freedom', 45, false, 'yea_supports',
         'Section 2(b) directs the FDA and DEA to facilitate and establish a pathway for eligible patients to access psychedelic drugs, including ibogaine compounds, under the Right to Try Act.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14401, 'trump', 'issued', true, TIMESTAMPTZ '2026-04-18T00:00:00Z', u,
       'Signed Executive Order 14401 on 2026-04-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14401 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-04-22T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14401 document record, 91 FR 21709',
             'https://www.federalregister.gov/documents/2026/04/22/2026-07907/accelerating-medical-treatments-for-serious-mental-illness',
             'Signed 2026-04-18 and published 2026-04-22 at 91 FR 21709. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-04-22T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 32. Executive Order 14403 - Promoting Retirement-Savings Access for American Workers by Establishing TrumpIRA.gov
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/05/05/2026-08908/promoting-retirement-savings-access-for-american-workers-by-establishing-trumpiragov';
  us := 'https://www.federalregister.gov/documents/2026/05/05/2026-08908/promoting-retirement-savings-access-for-american-workers-by-establishing-trumpiragov';

  SELECT id INTO m_executive_order_14403
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14403'
   LIMIT 1;

  IF m_executive_order_14403 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14403',
       'Promoting Retirement-Savings Access for American Workers by Establishing TrumpIRA.gov',
       'Promoting Retirement-Savings Access for American Workers by Establishing TrumpIRA.gov',
       'Signed 2026-04-30 and published at 91 FR 24329 on 2026-05-05. Directed Treasury to create TrumpIRA.gov by January 1, 2027, listing low-cost private IRAs for workers without employer plans and explaining the federal Saver''s Match of up to 1,000 dollars.',
       NULL, TIMESTAMPTZ '2026-04-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14403", "frCitation": "91 FR 24329", "frDocumentNumber": "2026-08908"}'::jsonb)
    RETURNING id INTO m_executive_order_14403;
  END IF;

  IF m_executive_order_14403 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14403 AND issue_key = 'retirement_savings') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14403, 'retirement_savings', 90, true, 'yea_supports',
         'Section 2 directs the Secretary of the Treasury to establish TrumpIRA.gov, providing information about high-quality, low-cost IRAs with a focus on workers without access to an employer-sponsored retirement plan, and notes the Federal Saver''s Match of up to $1,000.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14403 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14403, 'econ_workers', 50, false, 'yea_supports',
         'Section 1 says workers in small businesses, part-time workers, independent contractors, and self-employed workers face barriers to saving for retirement.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14403 AND issue_key = 'econ_smallbiz') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14403, 'econ_smallbiz', 35, false, 'yea_supports',
         'Section 1 and section 6 name workers in small businesses among those lacking access to employer-provided retirement plans.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14403, 'trump', 'issued', true, TIMESTAMPTZ '2026-04-30T00:00:00Z', u,
       'Signed Executive Order 14403 on 2026-04-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14403 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-05-05T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14403 document record, 91 FR 24329',
             'https://www.federalregister.gov/documents/2026/05/05/2026-08908/promoting-retirement-savings-access-for-american-workers-by-establishing-trumpiragov',
             'Signed 2026-04-30 and published 2026-05-05 at 91 FR 24329. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-05-05T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 33. Executive Order 14404 - Imposing Sanctions on Those Responsible for Repression in Cuba and for Threats to United States National Security and Foreign Policy
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/05/07/2026-09173/imposing-sanctions-on-those-responsible-for-repression-in-cuba-and-for-threats-to-united-states';
  us := 'https://www.federalregister.gov/documents/2026/05/07/2026-09173/imposing-sanctions-on-those-responsible-for-repression-in-cuba-and-for-threats-to-united-states';

  SELECT id INTO m_executive_order_14404
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14404'
   LIMIT 1;

  IF m_executive_order_14404 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14404',
       'Imposing Sanctions on Those Responsible for Repression in Cuba and for Threats to United States National Security and Foreign Policy',
       'Imposing Sanctions on Those Responsible for Repression in Cuba and for Threats to United States National Security and Foreign Policy',
       'Signed 2026-05-01 and published at 91 FR 25061 on 2026-05-07. Authorized blocking sanctions on foreign persons tied to the Cuban government, its key economic sectors, human rights abuse, or corruption, and suspended their entry into the United States.',
       NULL, TIMESTAMPTZ '2026-05-01T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14404", "frCitation": "91 FR 25061", "frDocumentNumber": "2026-09173"}'::jsonb)
    RETURNING id INTO m_executive_order_14404;
  END IF;

  IF m_executive_order_14404 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14404 AND issue_key = 'america_first_fp') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14404, 'america_first_fp', 85, true, 'yea_supports',
         'Section 2 blocks property of foreign persons determined to operate in listed sectors of the Cuban economy, act for the Government of Cuba, or be responsible for serious human rights abuse or corruption related to Cuba. Section 3 suspends entry of such persons.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14404 AND issue_key = 'financial_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14404, 'financial_regulation', 35, false, 'yea_supports',
         'Section 4 authorizes the Secretary of the Treasury to prohibit correspondent or payable-through accounts or block property of a foreign financial institution that conducts significant transactions for a person blocked under the order.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14404, 'trump', 'issued', true, TIMESTAMPTZ '2026-05-01T00:00:00Z', u,
       'Signed Executive Order 14404 on 2026-05-01. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14404 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-05-07T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14404 document record, 91 FR 25061',
             'https://www.federalregister.gov/documents/2026/05/07/2026-09173/imposing-sanctions-on-those-responsible-for-repression-in-cuba-and-for-threats-to-united-states',
             'Signed 2026-05-01 and published 2026-05-07 at 91 FR 25061. The register''s disposition record for this document reads: ''See: EO 14380, January 29, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-05-07T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 34. Executive Order 14405 - Integrating Financial Technology Innovation Into Regulatory Frameworks
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/05/22/2026-10399/integrating-financial-technology-innovation-into-regulatory-frameworks';
  us := 'https://www.federalregister.gov/documents/2026/05/22/2026-10399/integrating-financial-technology-innovation-into-regulatory-frameworks';

  SELECT id INTO m_executive_order_14405
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14405'
   LIMIT 1;

  IF m_executive_order_14405 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14405',
       'Integrating Financial Technology Innovation Into Regulatory Frameworks',
       'Integrating Financial Technology Innovation Into Regulatory Frameworks',
       'Signed 2026-05-19 and published at 91 FR 30475 on 2026-05-22. Directed federal financial regulators to review and update rules that impede fintech firms, including partnerships with banks and applications for charters, and asked the Federal Reserve to evaluate access to its payment services.',
       NULL, TIMESTAMPTZ '2026-05-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14405", "frCitation": "91 FR 30475", "frDocumentNumber": "2026-10399"}'::jsonb)
    RETURNING id INTO m_executive_order_14405;
  END IF;

  IF m_executive_order_14405 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14405 AND issue_key = 'financial_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14405, 'financial_regulation', 80, true, 'yea_supports',
         'Section 3 directs each Federal financial regulator to review regulations, guidance, and application processes that unduly impede fintech firms and to take steps to encourage innovation. Section 4 requests a Federal Reserve evaluation of access to Reserve Bank payment accounts.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14405 AND issue_key = 'crypto_cbdc') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14405, 'crypto_cbdc', 60, false, 'yea_supports',
         'Section 1 says the Federal Government must update regulations to allow integration of digital assets and innovative technology into traditional financial services and payment systems. Section 4 includes firms engaged in digital assets among covered firms.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14405 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14405, 'tech_innovation', 50, false, 'yea_supports',
         'Section 1 states the policy to streamline regulatory processes, reduce unnecessary barriers to entry, and encourage collaboration between fintech firms, federally regulated financial institutions, and Federal financial regulators.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14405 AND issue_key = 'econ_smallbiz') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14405, 'econ_smallbiz', 35, false, 'yea_supports',
         'Section 3(a) directs reviews to identify regulations that could be updated to facilitate innovation and competition for fintech firms, particularly those that are small and emerging.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14405, 'trump', 'issued', true, TIMESTAMPTZ '2026-05-19T00:00:00Z', u,
       'Signed Executive Order 14405 on 2026-05-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14405 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-05-22T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14405 document record, 91 FR 30475',
             'https://www.federalregister.gov/documents/2026/05/22/2026-10399/integrating-financial-technology-innovation-into-regulatory-frameworks',
             'Signed 2026-05-19 and published 2026-05-22 at 91 FR 30475. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-05-22T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 35. Executive Order 14408 - Removing Unnecessary and Counterproductive Restrictions on Access to Federal Lands
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/06/03/2026-11181/removing-unnecessary-and-counterproductive-restrictions-on-access-to-federal-lands';
  us := 'https://www.federalregister.gov/documents/2026/06/03/2026-11181/removing-unnecessary-and-counterproductive-restrictions-on-access-to-federal-lands';

  SELECT id INTO m_executive_order_14408
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14408'
   LIMIT 1;

  IF m_executive_order_14408 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14408',
       'Removing Unnecessary and Counterproductive Restrictions on Access to Federal Lands',
       'Removing Unnecessary and Counterproductive Restrictions on Access to Federal Lands',
       'Signed 2026-05-29 and published at 91 FR 33577 on 2026-06-03. Rescinded two older orders on off-road vehicle use on public lands, saying the change would allow more access and recreation on federal lands.',
       NULL, TIMESTAMPTZ '2026-05-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14408", "frCitation": "91 FR 33577", "frDocumentNumber": "2026-11181"}'::jsonb)
    RETURNING id INTO m_executive_order_14408;
  END IF;

  IF m_executive_order_14408 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14408 AND issue_key = 'lands_keep_public') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14408, 'lands_keep_public', 75, true, 'yea_supports',
         'Section 1 says rescinding Executive Order 11644 and Executive Order 11989 would facilitate a system for off-road vehicle use designation that provides more access, recreational opportunities, and greater multiple use benefits. Section 2 rescinds both orders.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14408 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14408, 'gov_regulation', 55, false, 'yea_supports',
         'Section 2 directs the Secretaries of War, the Interior, and Agriculture, the TVA Board, and other agencies to initiate rulemakings to rescind or revise the regulations previously adopted to implement those Executive Orders.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14408 AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14408, 'lands_energy', 50, false, 'yea_supports',
         'Section 1 says the criteria often result in barriers to energy and timber production and utility maintenance, permit delays, and de facto bans on hiking and other forms of recreation.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14408 AND issue_key = 'lands_preserve') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14408, 'lands_preserve', 40, false, 'yea_opposes',
         'Section 1 describes the criteria, including minimizing significant disruption of wildlife habitats and ensuring off-road vehicle use will not adversely affect natural, aesthetic, or scenic values, as vague and subjective, and section 2 rescinds the orders that imposed them.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14408 AND issue_key = 'travel_tourism') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14408, 'travel_tourism', 35, false, 'yea_supports',
         'Section 1 says the rescission would provide more access, recreational opportunities, and greater multiple use benefits to the public.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14408, 'trump', 'issued', true, TIMESTAMPTZ '2026-05-29T00:00:00Z', u,
       'Signed Executive Order 14408 on 2026-05-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14408 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-06-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14408 document record, 91 FR 33577',
             'https://www.federalregister.gov/documents/2026/06/03/2026-11181/removing-unnecessary-and-counterproductive-restrictions-on-access-to-federal-lands',
             'Signed 2026-05-29 and published 2026-06-03 at 91 FR 33577. The register''s disposition record for this document reads: ''Rescinds: EO 11644, February 8, 1972; EO 11989, May 24, 1977''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-06-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 36. Executive Order 14409 - Promoting Advanced Artificial Intelligence Innovation and Security
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/06/05/2026-11415/promoting-advanced-artificial-intelligence-innovation-and-security';
  us := 'https://www.federalregister.gov/documents/2026/06/05/2026-11415/promoting-advanced-artificial-intelligence-innovation-and-security';

  SELECT id INTO m_executive_order_14409
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14409'
   LIMIT 1;

  IF m_executive_order_14409 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14409',
       'Promoting Advanced Artificial Intelligence Innovation and Security',
       'Promoting Advanced Artificial Intelligence Innovation and Security',
       'Signed 2026-06-02 and published at 91 FR 34565 on 2026-06-05. Directed faster cyber defense of federal systems, an AI cybersecurity clearinghouse for finding and fixing software vulnerabilities, and access to AI defensive tools for critical infrastructure.',
       NULL, TIMESTAMPTZ '2026-06-02T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14409", "frCitation": "91 FR 34565", "frDocumentNumber": "2026-11415"}'::jsonb)
    RETURNING id INTO m_executive_order_14409;
  END IF;

  IF m_executive_order_14409 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14409 AND issue_key = 'cybersecurity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14409, 'cybersecurity', 85, true, 'yea_supports',
         'Section 2 directs prioritized cyber defense of national security, Defense Department, and civilian federal systems, and an AI cybersecurity clearinghouse that coordinates scanning for software vulnerabilities and remediation.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14409 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14409, 'tech_innovation', 60, false, 'yea_supports',
         'Section 1 states the policy to promote AI innovation and security. Section 3(c) says nothing in that section shall be construed to authorize a mandatory governmental licensing, preclearance, or permitting requirement for new AI models.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14409 AND issue_key = 'military_cyber_ai') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14409, 'military_cyber_ai', 50, false, 'yea_supports',
         'Section 2(b) directs the Secretary of War to prioritize the cyber defense of Department of War information systems. Section 3 directs a classified benchmarking process, with designation by the Director of NSA, to assess the advanced cyber capabilities of AI models.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14409 AND issue_key = 'ai_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14409, 'ai_regulation', 45, false, 'yea_opposes',
         'Section 1 says the United States refuses to stifle this innovation with overly burdensome regulation. Section 3(c) rules out a mandatory governmental licensing, preclearance, or permitting requirement for AI models.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14409 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14409, 'tough_on_crime', 40, false, 'yea_supports',
         'Section 4 directs the Attorney General to prioritize enforcement of federal criminal laws against anyone who utilizes AI to illegally access or damage a computer without authorization.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14409, 'trump', 'issued', true, TIMESTAMPTZ '2026-06-02T00:00:00Z', u,
       'Signed Executive Order 14409 on 2026-06-02. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14409 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-06-05T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14409 document record, 91 FR 34565',
             'https://www.federalregister.gov/documents/2026/06/05/2026-11415/promoting-advanced-artificial-intelligence-innovation-and-security',
             'Signed 2026-06-02 and published 2026-06-05 at 91 FR 34565. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-06-05T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 37. Executive Order 14412 - Securing the Nation Against Advanced Cryptographic Attacks
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/06/25/2026-12909/securing-the-nation-against-advanced-cryptographic-attacks';
  us := 'https://www.federalregister.gov/documents/2026/06/25/2026-12909/securing-the-nation-against-advanced-cryptographic-attacks';

  SELECT id INTO m_executive_order_14412
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14412'
   LIMIT 1;

  IF m_executive_order_14412 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14412',
       'Securing the Nation Against Advanced Cryptographic Attacks',
       'Securing the Nation Against Advanced Cryptographic Attacks',
       'Signed 2026-06-22 and published at 91 FR 38483 on 2026-06-25. Ordered federal high value and high impact systems moved to post-quantum cryptography for key establishment by the end of 2030 and for digital signatures by the end of 2031.',
       NULL, TIMESTAMPTZ '2026-06-22T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14412", "frCitation": "91 FR 38483", "frDocumentNumber": "2026-12909"}'::jsonb)
    RETURNING id INTO m_executive_order_14412;
  END IF;

  IF m_executive_order_14412 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14412 AND issue_key = 'cybersecurity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14412, 'cybersecurity', 90, true, 'yea_supports',
         'Section 4(b) directs guidance requiring agencies to transition all high value assets and high impact systems to use post-quantum cryptography for key establishment by December 31, 2030, and for digital signatures by December 31, 2031.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14412 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14412, 'strong_defense', 45, false, 'yea_supports',
         'Section 1 says the policy is to safeguard national security by executing the transition to post-quantum cryptography. Section 5(c) directs annual reports on post-quantum migration for National Security Systems.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14412 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14412, 'tech_innovation', 35, false, 'yea_supports',
         'Section 6(b) directs NIST to revise processes to accelerate validations of cryptographic modules. Section 5(a) directs sector risk management agencies to assist critical infrastructure owners and operators with migration plans.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14412, 'trump', 'issued', true, TIMESTAMPTZ '2026-06-22T00:00:00Z', u,
       'Signed Executive Order 14412 on 2026-06-22. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14412 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-06-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14412 document record, 91 FR 38483',
             'https://www.federalregister.gov/documents/2026/06/25/2026-12909/securing-the-nation-against-advanced-cryptographic-attacks',
             'Signed 2026-06-22 and published 2026-06-25 at 91 FR 38483. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-06-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 38. Executive Order 14413 - Ushering in the Next Frontier of Quantum Innovation
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2026/06/25/2026-12910/ushering-in-the-next-frontier-of-quantum-innovation';
  us := 'https://www.federalregister.gov/documents/2026/06/25/2026-12910/ushering-in-the-next-frontier-of-quantum-innovation';

  SELECT id INTO m_executive_order_14413
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14413'
   LIMIT 1;

  IF m_executive_order_14413 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14413',
       'Ushering in the Next Frontier of Quantum Innovation',
       'Ushering in the Next Frontier of Quantum Innovation',
       'Signed 2026-06-22 and published at 91 FR 38487 on 2026-06-25. Launched a national effort to develop a quantum computer for scientific discovery, prioritized quantum sensor projects, and directed an updated National Quantum Strategy.',
       NULL, TIMESTAMPTZ '2026-06-22T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14413", "frCitation": "91 FR 38487", "frDocumentNumber": "2026-12910"}'::jsonb)
    RETURNING id INTO m_executive_order_14413;
  END IF;

  IF m_executive_order_14413 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14413 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14413, 'tech_innovation', 90, true, 'yea_supports',
         'Section 4 establishes the Quantum Computer for Application Development and Discovery Science Effort. Section 5 directs the Secretary of War to identify at least three next-generation quantum sensor projects. Section 3 directs an update of the National Quantum Strategy.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14413 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14413, 'strong_defense', 55, false, 'yea_supports',
         'Section 4(d) directs the Secretary of War to establish or designate activities to advance readiness for national security applications of quantum computing. Section 5(a) directs identification of at least three next-generation quantum sensor projects to field by September 30, 2028.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14413 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14413, 'econ_workers', 45, false, 'yea_supports',
         'Section 8 directs a Government-wide QIST recruitment and retention strategy and directs the Secretary of Labor to ensure QIST-relevant industry needs are prioritized in workforce training, including expansion of registered apprenticeships.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14413 AND issue_key = 'cybersecurity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14413, 'cybersecurity', 40, false, 'yea_supports',
         'Section 4(f) directs identification of national security implications such as those for the migration to post-quantum cryptography. Section 7(b) directs proposals to expand the QIST Counterintelligence Protection Team, including against cybersecurity threats.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14413 AND issue_key = 'econ_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14413, 'econ_growth', 40, false, 'yea_supports',
         'Section 1 says the United States must accelerate deployment and commercialization of quantum computing, sensing, and networking. Section 6 directs plans to strengthen the QIST ecosystem and domestic supply chains.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14413 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14413, 'econ_trade', 30, false, 'yea_supports',
         'Section 9(b) directs the Secretary of Commerce, with the United States Trade Representative, to identify recommendations to address foreign trade barriers, discriminatory treatment, and other policies that limit the competitiveness of American QIST companies.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14413, 'trump', 'issued', true, TIMESTAMPTZ '2026-06-22T00:00:00Z', u,
       'Signed Executive Order 14413 on 2026-06-22. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14413 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2026-06-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14413 document record, 91 FR 38487',
             'https://www.federalregister.gov/documents/2026/06/25/2026-12910/ushering-in-the-next-frontier-of-quantum-innovation',
             'Signed 2026-06-22 and published 2026-06-25 at 91 FR 38487. The register''s disposition record for this document reads: ''See: EO 14073, May 4, 2022; EO 14278, April 23, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2026-06-25T00:00:00Z');
    END IF;
  END IF;
END $$
