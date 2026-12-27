-- -----------------------------------------------------------------------------
-- Executive Enactment Record - wave 22: Trump-only record completion, batch 5.
--    Thirty-eight second-term executive orders of President Donald J. Trump not
--    previously on file, from Executive Order 14270 through Executive Order 14316, skipping those already on file.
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
  m_executive_order_14270                  integer;
  m_executive_order_14271                  integer;
  m_executive_order_14272                  integer;
  m_executive_order_14274                  integer;
  m_executive_order_14275                  integer;
  m_executive_order_14276                  integer;
  m_executive_order_14277                  integer;
  m_executive_order_14278                  integer;
  m_executive_order_14279                  integer;
  m_executive_order_14280                  integer;
  m_executive_order_14282                  integer;
  m_executive_order_14283                  integer;
  m_executive_order_14284                  integer;
  m_executive_order_14285                  integer;
  m_executive_order_14286                  integer;
  m_executive_order_14287                  integer;
  m_executive_order_14289                  integer;
  m_executive_order_14290                  integer;
  m_executive_order_14292                  integer;
  m_executive_order_14294                  integer;
  m_executive_order_14295                  integer;
  m_executive_order_14298                  integer;
  m_executive_order_14299                  integer;
  m_executive_order_14300                  integer;
  m_executive_order_14301                  integer;
  m_executive_order_14303                  integer;
  m_executive_order_14304                  integer;
  m_executive_order_14305                  integer;
  m_executive_order_14306                  integer;
  m_executive_order_14307                  integer;
  m_executive_order_14308                  integer;
  m_executive_order_14309                  integer;
  m_executive_order_14310                  integer;
  m_executive_order_14311                  integer;
  m_executive_order_14312                  integer;
  m_executive_order_14313                  integer;
  m_executive_order_14314                  integer;
  m_executive_order_14316                  integer;
  pos            integer;
  u              text;
  us             text;
BEGIN

  -- -----------------------------------------------------------------------------
  -- 1. Executive Order 14270 - Zero-Based Regulatory Budgeting To Unleash American Energy
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/15/2025-06466/zero-based-regulatory-budgeting-to-unleash-american-energy';
  us := 'https://www.federalregister.gov/documents/2025/04/15/2025-06466/zero-based-regulatory-budgeting-to-unleash-american-energy';

  SELECT id INTO m_executive_order_14270
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14270'
   LIMIT 1;

  IF m_executive_order_14270 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14270',
       'Zero-Based Regulatory Budgeting To Unleash American Energy',
       'Zero-Based Regulatory Budgeting To Unleash American Energy',
       'Signed 2025-04-09 and published at 90 FR 15643 on 2025-04-15. Ordered energy and environmental agencies to add sunset dates to their energy regulations, so each rule expires unless the agency reviews it and extends it.',
       NULL, TIMESTAMPTZ '2025-04-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14270", "frCitation": "90 FR 15643", "frDocumentNumber": "2025-06466"}'::jsonb)
    RETURNING id INTO m_executive_order_14270;
  END IF;

  IF m_executive_order_14270 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14270 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14270, 'gov_regulation', 85, true, 'yea_supports',
         'Section 1 directs covered agencies to incorporate a sunset provision into regulations governing energy production. Section 4 requires a sunset rule effective not later than September 30, 2025, with existing covered regulations expiring one year later unless extended, and new covered regulations sunsetting within five years.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14270 AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14270, 'energy_production', 70, false, 'yea_supports',
         'Section 1 says the regulatory regime has imposed particularly severe costs on energy production and that rescinding outdated regulations can stimulate innovation. Section 3 covers Department of Energy, FERC, NRC, and Interior energy and mining offices.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14270 AND issue_key = 'nuclear_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14270, 'nuclear_power', 50, false, 'yea_supports',
         'Section 3(a) lists the Nuclear Regulatory Commission as a covered agency. Section 3(d) applies the order to NRC regulations issued under the Atomic Energy Act of 1954, the Energy Reorganization Act of 1974, and the Nuclear Waste Policy Act of 1982.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14270 AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14270, 'lands_energy', 45, false, 'yea_supports',
         'Section 3(a) lists the Office of Surface Mining Reclamation and Enforcement and the Bureau of Land Management. Section 3(e) and 3(f) cover regulations under the Surface Mining Control and Reclamation Act, the Mining Act of 1872, the Federal Land Policy and Management Act, and the Energy Policy Act of 2005.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14270 AND issue_key = 'offshore_drilling') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14270, 'offshore_drilling', 40, false, 'yea_supports',
         'Section 3(a) lists the Bureau of Ocean Energy Management and the Bureau of Safety and Environmental Enforcement. Sections 3(g) and 3(h) apply the order to their regulations under the Outer Continental Shelf Act of 1953.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14270 AND issue_key = 'building_appliance_efficiency') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14270, 'building_appliance_efficiency', 35, false, 'yea_supports',
         'Section 3(b)(ii) applies the order to Department of Energy regulations issued pursuant to the National Appliance Energy Conservation Act of 1987.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14270 AND issue_key = 'doge') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14270, 'doge', 30, false, 'yea_supports',
         'Section 5(b) says agency heads shall coordinate with their DOGE Team Leads and the Office of Management and Budget to implement this order.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14270, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-09T00:00:00Z', u,
       'Signed Executive Order 14270 on 2025-04-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14270 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-15T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14270 document record, 90 FR 15643',
             'https://www.federalregister.gov/documents/2025/04/15/2025-06466/zero-based-regulatory-budgeting-to-unleash-american-energy',
             'Signed 2025-04-09 and published 2025-04-15 at 90 FR 15643. The register''s disposition record for this document reads: ''See: EO 14158, January 20, 2025; EO 14192, January 31, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-15T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 2. Executive Order 14271 - Ensuring Commercial, Cost-Effective Solutions in Federal Contracts
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/18/2025-06835/ensuring-commercial-cost-effective-solutions-in-federal-contracts';
  us := 'https://www.federalregister.gov/documents/2025/04/18/2025-06835/ensuring-commercial-cost-effective-solutions-in-federal-contracts';

  SELECT id INTO m_executive_order_14271
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14271'
   LIMIT 1;

  IF m_executive_order_14271 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14271',
       'Ensuring Commercial, Cost-Effective Solutions in Federal Contracts',
       'Ensuring Commercial, Cost-Effective Solutions in Federal Contracts',
       'Signed 2025-04-15 and published at 90 FR 16433 on 2025-04-18. Required agencies to buy commercially available products and services where they can, and to justify in writing any purchase of custom, government-only products.',
       NULL, TIMESTAMPTZ '2025-04-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14271", "frCitation": "90 FR 16433", "frDocumentNumber": "2025-06835"}'::jsonb)
    RETURNING id INTO m_executive_order_14271;
  END IF;

  IF m_executive_order_14271 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14271 AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14271, 'gov_waste', 85, true, 'yea_supports',
         'Section 1 says procuring custom products where a commercial solution would suffice increased Government spending and caused avoidable waste. Section 2 sets the policy that agencies procure commercially available products and services to the maximum extent practicable. Section 5 requires written approval before soliciting a non-commercial product or service.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14271 AND issue_key = 'cut_spending') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14271, 'cut_spending', 65, false, 'yea_supports',
         'Section 1 says a major goal of the Administration is to eliminate unnecessary and imprudent expenditures of taxpayer dollars.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14271 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14271, 'gov_regulation', 40, false, 'yea_supports',
         'Section 4 requires review of open solicitations for non-commercial products and annual reports to OMB on compliance with the Federal Acquisition Streamlining Act.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14271, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-15T00:00:00Z', u,
       'Signed Executive Order 14271 on 2025-04-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14271 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-18T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14271 document record, 90 FR 16433',
             'https://www.federalregister.gov/documents/2025/04/18/2025-06835/ensuring-commercial-cost-effective-solutions-in-federal-contracts',
             'Signed 2025-04-15 and published 2025-04-18 at 90 FR 16433. The register''s disposition record for this document reads: ''See: EO 14369, December 18, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-18T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 3. Executive Order 14272 - Ensuring National Security and Economic Resilience Through Section 232 Actions on Processed Critical Minerals and Derivative Products
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/18/2025-06836/ensuring-national-security-and-economic-resilience-through-section-232-actions-on-processed-critical';
  us := 'https://www.federalregister.gov/documents/2025/04/18/2025-06836/ensuring-national-security-and-economic-resilience-through-section-232-actions-on-processed-critical';

  SELECT id INTO m_executive_order_14272
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14272'
   LIMIT 1;

  IF m_executive_order_14272 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14272',
       'Ensuring National Security and Economic Resilience Through Section 232 Actions on Processed Critical Minerals and Derivative Products',
       'Ensuring National Security and Economic Resilience Through Section 232 Actions on Processed Critical Minerals and Derivative Products',
       'Signed 2025-04-15 and published at 90 FR 16437 on 2025-04-18. Opened a national security investigation of imports of processed critical minerals and products made from them, citing their role in defense systems.',
       NULL, TIMESTAMPTZ '2025-04-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14272", "frCitation": "90 FR 16437", "frDocumentNumber": "2025-06836"}'::jsonb)
    RETURNING id INTO m_executive_order_14272;
  END IF;

  IF m_executive_order_14272 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14272 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14272, 'strong_defense', 80, true, 'yea_supports',
         'Section 1 says processed critical minerals are foundational to military infrastructure and defense systems such as jet engines, missile guidance, and radar. Section 3 directs the Secretary of Commerce to investigate under section 232.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14272 AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14272, 'tariffs_authority', 65, false, 'yea_supports',
         'Section 3(d)(i) says the Secretary shall consider the imposition of tariffs as well as other import restrictions and their appropriate levels.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14272 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14272, 'econ_trade', 60, false, 'yea_supports',
         'Section 1 says major foreign producers have engaged in price manipulation, overcapacity, and arbitrary export restrictions. Section 3(b)(iii) asks for analysis of those practices.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14272 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14272, 'china_policy', 45, false, 'yea_supports',
         'Section 1 says the United States depends on imports from a small number of foreign suppliers and that overreliance on a small number of geographic regions amplifies risk. The investigation covers rare earth elements.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14272 AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14272, 'energy_production', 40, false, 'yea_supports',
         'Section 1 lists energy among sectors underpinned by processed critical minerals. Section 2(a) says the term critical minerals also includes uranium.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14272, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-15T00:00:00Z', u,
       'Signed Executive Order 14272 on 2025-04-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14272 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-18T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14272 document record, 90 FR 16437',
             'https://www.federalregister.gov/documents/2025/04/18/2025-06836/ensuring-national-security-and-economic-resilience-through-section-232-actions-on-processed-critical',
             'Signed 2025-04-15 and published 2025-04-18 at 90 FR 16437. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-18T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 4. Executive Order 14274 - Restoring Common Sense to Federal Office Space Management
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/18/2025-06838/restoring-common-sense-to-federal-office-space-management';
  us := 'https://www.federalregister.gov/documents/2025/04/18/2025-06838/restoring-common-sense-to-federal-office-space-management';

  SELECT id INTO m_executive_order_14274
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14274'
   LIMIT 1;

  IF m_executive_order_14274 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14274',
       'Restoring Common Sense to Federal Office Space Management',
       'Restoring Common Sense to Federal Office Space Management',
       'Signed 2025-04-15 and published at 90 FR 16445 on 2025-04-18. Revoked older orders that pushed federal offices into central business districts and historic properties, freeing agencies to choose lower-cost facilities.',
       NULL, TIMESTAMPTZ '2025-04-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14274", "frCitation": "90 FR 16445", "frDocumentNumber": "2025-06838"}'::jsonb)
    RETURNING id INTO m_executive_order_14274;
  END IF;

  IF m_executive_order_14274 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14274 AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14274, 'gov_waste', 75, true, 'yea_supports',
         'Section 1 says the earlier orders prevented agencies from relocating to lower-cost facilities. Section 2 revokes Executive Orders 12072 and 13006 so agencies can select cost-effective facilities.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14274 AND issue_key = 'cut_spending') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14274, 'cut_spending', 55, false, 'yea_supports',
         'Section 1 says revoking the orders will free agencies to select cost-effective facilities and focus on carrying out their missions for American taxpayers.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14274 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14274, 'gov_regulation', 40, false, 'yea_supports',
         'Section 2(c) directs the Administrator of General Services to initiate the process to amend the regulations at 41 CFR parts 102-79 and 102-83.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14274, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-15T00:00:00Z', u,
       'Signed Executive Order 14274 on 2025-04-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14274 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-18T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14274 document record, 90 FR 16445',
             'https://www.federalregister.gov/documents/2025/04/18/2025-06838/restoring-common-sense-to-federal-office-space-management',
             'Signed 2025-04-15 and published 2025-04-18 at 90 FR 16445. The register''s disposition record for this document reads: ''Revokes: EO 12072, August 16, 1978; EO 13006, May 21, 1996''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-18T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 5. Executive Order 14275 - Restoring Common Sense to Federal Procurement
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/18/2025-06839/restoring-common-sense-to-federal-procurement';
  us := 'https://www.federalregister.gov/documents/2025/04/18/2025-06839/restoring-common-sense-to-federal-procurement';

  SELECT id INTO m_executive_order_14275
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14275'
   LIMIT 1;

  IF m_executive_order_14275 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14275',
       'Restoring Common Sense to Federal Procurement',
       'Restoring Common Sense to Federal Procurement',
       'Signed 2025-04-15 and published at 90 FR 16447 on 2025-04-18. Ordered a rewrite of the Federal Acquisition Regulation so it keeps only provisions required by statute or essential to sound procurement.',
       NULL, TIMESTAMPTZ '2025-04-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14275", "frCitation": "90 FR 16447", "frDocumentNumber": "2025-06839"}'::jsonb)
    RETURNING id INTO m_executive_order_14275;
  END IF;

  IF m_executive_order_14275 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14275 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14275, 'gov_regulation', 85, true, 'yea_supports',
         'Section 2 says the FAR should contain only provisions required by statute or essential to sound procurement. Section 4 directs amendments within 180 days. Section 6 calls for considering a four-year sunset for provisions not required by statute.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14275 AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14275, 'gov_waste', 60, false, 'yea_supports',
         'Section 1 says the FAR has swelled to more than 2,000 pages and become an excessive and overcomplicated regulatory framework, and ties reform to prudent spending under Executive Order 14192.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14275 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14275, 'strong_defense', 45, false, 'yea_supports',
         'Section 1 says the FAR''s effects reach major defense weapons systems. Section 2 says allowing expansion of the national and defense industrial bases is paramount.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14275, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-15T00:00:00Z', u,
       'Signed Executive Order 14275 on 2025-04-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14275 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-18T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14275 document record, 90 FR 16447',
             'https://www.federalregister.gov/documents/2025/04/18/2025-06839/restoring-common-sense-to-federal-procurement',
             'Signed 2025-04-15 and published 2025-04-18 at 90 FR 16447. The register''s disposition record for this document reads: ''See: EO 14192, January 31, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-18T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 6. Executive Order 14276 - Restoring American Seafood Competitiveness
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/22/2025-07062/restoring-american-seafood-competitiveness';
  us := 'https://www.federalregister.gov/documents/2025/04/22/2025-07062/restoring-american-seafood-competitiveness';

  SELECT id INTO m_executive_order_14276
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14276'
   LIMIT 1;

  IF m_executive_order_14276 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14276',
       'Restoring American Seafood Competitiveness',
       'Restoring American Seafood Competitiveness',
       'Signed 2025-04-17 and published at 90 FR 16993 on 2025-04-22. Ordered steps to promote the harvest, marketing, and export of American seafood and to ease rules on commercial fishing, aquaculture, and fish processing.',
       NULL, TIMESTAMPTZ '2025-04-17T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14276", "frCitation": "90 FR 16993", "frDocumentNumber": "2025-07062"}'::jsonb)
    RETURNING id INTO m_executive_order_14276;
  END IF;

  IF m_executive_order_14276 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14276 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14276, 'rural_ag', 75, true, 'yea_supports',
         'Section 3 sets a policy to promote the productive harvest of seafood resources and unburden commercial fishermen from costly regulation. Section 4(a) directs consideration of suspending, revising, or rescinding burdensome regulations. Section 4(d) orders an America First Seafood Strategy.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14276 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14276, 'econ_trade', 65, false, 'yea_supports',
         'Section 1 cites unfair trade practices and a seafood trade deficit of over $20 billion. Section 4(e) directs a comprehensive seafood trade strategy, and section 4(f) directs examination of trade practices including under section 301.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14276 AND issue_key = 'illegal_fishing') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14276, 'illegal_fishing', 60, false, 'yea_supports',
         'Section 3 includes combating illegal, unreported, and unregulated fishing. Section 4(g) directs improved checks at ports to prevent IUU seafood from entering the market.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14276 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14276, 'gov_regulation', 55, false, 'yea_supports',
         'Section 1 says seafood is one of the heavily regulated sectors. Section 4(g) directs consideration of revising or rescinding recent expansions of the Seafood Import Monitoring Program to unnecessary species.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14276 AND issue_key = 'food_safety') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14276, 'food_safety', 40, false, 'yea_supports',
         'Section 2 says the United States must eliminate unsafe imports and ensure the integrity of the seafood supply chain.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14276 AND issue_key = 'lands_preserve') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14276, 'lands_preserve', 40, false, 'yea_opposes',
         'Section 4(h) directs the Secretary of Commerce, within 180 days, to review all existing marine national monuments and recommend any that should be opened to commercial fishing.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14276 AND issue_key = 'america_first') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14276, 'america_first', 35, false, 'yea_supports',
         'Section 4(d) directs the Secretary of Commerce, in consultation with the Secretary of Agriculture, to develop and implement an America First Seafood Strategy.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14276, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-17T00:00:00Z', u,
       'Signed Executive Order 14276 on 2025-04-17. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14276 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-22T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14276 document record, 90 FR 16993',
             'https://www.federalregister.gov/documents/2025/04/22/2025-07062/restoring-american-seafood-competitiveness',
             'Signed 2025-04-17 and published 2025-04-22 at 90 FR 16993. The register''s disposition record for this document reads: ''See: EO 13921, May 7, 2020; EO 14430, September 17, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-22T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 7. Executive Order 14277 - Advancing Artificial Intelligence Education for American Youth
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/28/2025-07368/advancing-artificial-intelligence-education-for-american-youth';
  us := 'https://www.federalregister.gov/documents/2025/04/28/2025-07368/advancing-artificial-intelligence-education-for-american-youth';

  SELECT id INTO m_executive_order_14277
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14277'
   LIMIT 1;

  IF m_executive_order_14277 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14277',
       'Advancing Artificial Intelligence Education for American Youth',
       'Advancing Artificial Intelligence Education for American Youth',
       'Signed 2025-04-23 and published at 90 FR 17519 on 2025-04-28. Set a policy of promoting artificial intelligence literacy and created a White House task force and a presidential AI challenge for students and educators.',
       NULL, TIMESTAMPTZ '2025-04-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14277", "frCitation": "90 FR 17519", "frDocumentNumber": "2025-07368"}'::jsonb)
    RETURNING id INTO m_executive_order_14277;
  END IF;

  IF m_executive_order_14277 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14277 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14277, 'tech_innovation', 80, true, 'yea_supports',
         'Section 2 sets the policy of promoting AI literacy and proficiency. Section 4 establishes the White House Task Force on Artificial Intelligence Education. Section 5 creates the Presidential Artificial Intelligence Challenge.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14277 AND issue_key = 'public_schools') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14277, 'public_schools', 65, false, 'yea_supports',
         'Section 6 directs public-private partnerships to develop K-12 AI resources and directs the Secretary of Education to issue guidance on using grant funds to improve education outcomes using AI.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14277 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14277, 'econ_workers', 55, false, 'yea_supports',
         'Section 8 directs the Secretary of Labor to prioritize Registered Apprenticeships in AI-related occupations and encourage use of workforce funds for AI skills.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14277 AND issue_key = 'ai_jobs_automation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14277, 'ai_jobs_automation', 45, false, 'yea_supports',
         'Section 1 says AI education prepares students to become participants in the workforce of the future and calls for resources for lifelong learners to develop new skills for a changing workforce.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14277, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-23T00:00:00Z', u,
       'Signed Executive Order 14277 on 2025-04-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14277 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14277 document record, 90 FR 17519',
             'https://www.federalregister.gov/documents/2025/04/28/2025-07368/advancing-artificial-intelligence-education-for-american-youth',
             'Signed 2025-04-23 and published 2025-04-28 at 90 FR 17519. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 8. Executive Order 14278 - Preparing Americans for High-Paying Skilled Trade Jobs of the Future
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/28/2025-07369/preparing-americans-for-high-paying-skilled-trade-jobs-of-the-future';
  us := 'https://www.federalregister.gov/documents/2025/04/28/2025-07369/preparing-americans-for-high-paying-skilled-trade-jobs-of-the-future';

  SELECT id INTO m_executive_order_14278
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14278'
   LIMIT 1;

  IF m_executive_order_14278 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14278',
       'Preparing Americans for High-Paying Skilled Trade Jobs of the Future',
       'Preparing Americans for High-Paying Skilled Trade Jobs of the Future',
       'Signed 2025-04-23 and published at 90 FR 17525 on 2025-04-28. Ordered a review of federal workforce development programs and a plan to reach more than one million new active registered apprentices.',
       NULL, TIMESTAMPTZ '2025-04-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14278", "frCitation": "90 FR 17525", "frDocumentNumber": "2025-07369"}'::jsonb)
    RETURNING id INTO m_executive_order_14278;
  END IF;

  IF m_executive_order_14278 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14278 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14278, 'econ_workers', 85, true, 'yea_supports',
         'Section 3 directs Labor, Commerce, and Education to review all Federal workforce development programs. Section 4 directs a plan to reach and surpass 1 million new active apprentices.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14278 AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14278, 'gov_waste', 55, false, 'yea_supports',
         'Section 3(b) asks for identification of Federal workforce development and education programs that are ineffective or fail to achieve desired outcomes, each accompanied by a proposal to reform the program, redirect its funding, or eliminate it.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14278 AND issue_key = 'gov_transparency') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14278, 'gov_transparency', 45, false, 'yea_supports',
         'Section 5 directs improved transparency on performance outcomes of workforce development programs and credentials, including earnings and employment data.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14278 AND issue_key = 'econ_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14278, 'econ_growth', 40, false, 'yea_supports',
         'Section 1 ties the order to investments in reindustrialization and economic growth. Section 2 aligns workforce investments with reindustrialization needs and skilled trades.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14278 AND issue_key = 'student_debt_college_access') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14278, 'student_debt_college_access', 35, false, 'yea_supports',
         'Section 3(e) asks for strategies to identify alternative credentials and assessments to the 4-year college degree mapped to the skill needs of prospective employers.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14278, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-23T00:00:00Z', u,
       'Signed Executive Order 14278 on 2025-04-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14278 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14278 document record, 90 FR 17525',
             'https://www.federalregister.gov/documents/2025/04/28/2025-07369/preparing-americans-for-high-paying-skilled-trade-jobs-of-the-future',
             'Signed 2025-04-23 and published 2025-04-28 at 90 FR 17525. The register''s disposition record for this document reads: ''See: EO 14302, May 23, 2025; EO 14413, June 22, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 9. Executive Order 14279 - Reforming Accreditation To Strengthen Higher Education
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/28/2025-07376/reforming-accreditation-to-strengthen-higher-education';
  us := 'https://www.federalregister.gov/documents/2025/04/28/2025-07376/reforming-accreditation-to-strengthen-higher-education';

  SELECT id INTO m_executive_order_14279
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14279'
   LIMIT 1;

  IF m_executive_order_14279 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14279',
       'Reforming Accreditation To Strengthen Higher Education',
       'Reforming Accreditation To Strengthen Higher Education',
       'Signed 2025-04-23 and published at 90 FR 17529 on 2025-04-28. Directed the Education Secretary to hold accreditors accountable, including by ending recognition, when they require diversity, equity, and inclusion practices the order calls unlawful discrimination.',
       NULL, TIMESTAMPTZ '2025-04-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14279", "frCitation": "90 FR 17529", "frDocumentNumber": "2025-07376"}'::jsonb)
    RETURNING id INTO m_executive_order_14279;
  END IF;

  IF m_executive_order_14279 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14279 AND issue_key = 'end_dei') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14279, 'end_dei', 80, true, 'yea_supports',
         'Section 2(a) directs action against accreditors that require unlawful discrimination under the guise of diversity, equity, and inclusion initiatives. Sections 2(b) and 2(c) target DEI standards of law and medical school accreditors.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14279 AND issue_key = 'edu_college_cost') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14279, 'edu_college_cost', 60, false, 'yea_supports',
         'Section 1 says colleges should focus on high-quality academic programs at a reasonable price. Section 3(a)(v) says accreditors are prohibited from practices that result in credential inflation that burdens students with additional unnecessary costs.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14279 AND issue_key = 'student_debt_college_access') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14279, 'student_debt_college_access', 50, false, 'yea_supports',
         'Section 1 cites the national six-year undergraduate graduation rate and programs with a negative return on investment that may leave students in enormous debt.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14279 AND issue_key = 'states_federal_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14279, 'states_federal_power', 40, false, 'yea_supports',
         'Section 3(a)(iv) says accreditors are not using their role under Federal law to encourage or force institutions to violate State laws, unless such State laws violate the Constitution or Federal law.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14279, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-23T00:00:00Z', u,
       'Signed Executive Order 14279 on 2025-04-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14279 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14279 document record, 90 FR 17529',
             'https://www.federalregister.gov/documents/2025/04/28/2025-07376/reforming-accreditation-to-strengthen-higher-education',
             'Signed 2025-04-23 and published 2025-04-28 at 90 FR 17529. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 10. Executive Order 14280 - Reinstating Commonsense School Discipline Policies
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/28/2025-07377/reinstating-commonsense-school-discipline-policies';
  us := 'https://www.federalregister.gov/documents/2025/04/28/2025-07377/reinstating-commonsense-school-discipline-policies';

  SELECT id INTO m_executive_order_14280
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14280'
   LIMIT 1;

  IF m_executive_order_14280 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14280',
       'Reinstating Commonsense School Discipline Policies',
       'Reinstating Commonsense School Discipline Policies',
       'Signed 2025-04-23 and published at 90 FR 17533 on 2025-04-28. Ordered new federal guidance on school discipline so discipline rests on student behavior, citing findings that earlier disparity-based guidance left classrooms less safe.',
       NULL, TIMESTAMPTZ '2025-04-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14280", "frCitation": "90 FR 17533", "frDocumentNumber": "2025-07377"}'::jsonb)
    RETURNING id INTO m_executive_order_14280;
  END IF;

  IF m_executive_order_14280 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14280 AND issue_key = 'school_safety') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14280, 'school_safety', 80, true, 'yea_supports',
         'Section 1 cites findings that schools ignored misconduct to avoid racial disparity in discipline numbers and that schools became less safe. Section 3(a) directs new guidance to state and local education agencies.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14280 AND issue_key = 'end_dei') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14280, 'end_dei', 70, false, 'yea_supports',
         'Section 1 says the Federal Government will no longer tolerate discipline based on discriminatory and unlawful equity ideology. Section 3(e) directs a report on such discipline practices and model policies.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14280 AND issue_key = 'public_schools') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14280, 'public_schools', 45, false, 'yea_supports',
         'Section 3(c) directs coordination with Governors and State Attorneys General. Section 3(e)(iv) calls for model school discipline policies.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14280 AND issue_key = 'military_pay_families') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14280, 'military_pay_families', 30, false, 'yea_supports',
         'Section 3(d) directs the Secretary of Defense to issue a revised school discipline code that protects and enhances the education of the children of America''s military-service families.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14280, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-23T00:00:00Z', u,
       'Signed Executive Order 14280 on 2025-04-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14280 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14280 document record, 90 FR 17533',
             'https://www.federalregister.gov/documents/2025/04/28/2025-07377/reinstating-commonsense-school-discipline-policies',
             'Signed 2025-04-23 and published 2025-04-28 at 90 FR 17533. The register''s disposition record for this document reads: ''See: EO 14190, January 29, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 11. Executive Order 14282 - Transparency Regarding Foreign Influence at American Universities
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/28/2025-07379/transparency-regarding-foreign-influence-at-american-universities';
  us := 'https://www.federalregister.gov/documents/2025/04/28/2025-07379/transparency-regarding-foreign-influence-at-american-universities';

  SELECT id INTO m_executive_order_14282
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14282'
   LIMIT 1;

  IF m_executive_order_14282 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14282',
       'Transparency Regarding Foreign Influence at American Universities',
       'Transparency Regarding Foreign Influence at American Universities',
       'Signed 2025-04-23 and published at 90 FR 17541 on 2025-04-28. Ordered robust enforcement of the law requiring universities to disclose foreign gifts and contracts, including the true source and purpose of the funds.',
       NULL, TIMESTAMPTZ '2025-04-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14282", "frCitation": "90 FR 17541", "frDocumentNumber": "2025-07379"}'::jsonb)
    RETURNING id INTO m_executive_order_14282;
  END IF;

  IF m_executive_order_14282 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14282 AND issue_key = 'gov_transparency') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14282, 'gov_transparency', 80, true, 'yea_supports',
         'Section 1 says section 117 of the Higher Education Act has not been robustly enforced. Section 2 directs enforcement and more specific disclosure of the true source and purpose of foreign funding, and greater public access.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14282 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14282, 'china_policy', 50, false, 'yea_supports',
         'Section 1 sets a policy to protect the marketplace of ideas from propaganda sponsored by foreign governments and safeguard students and research from foreign exploitation.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14282 AND issue_key = 'econ_corp_account') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14282, 'econ_corp_account', 45, false, 'yea_supports',
         'Section 2(d) directs holding accountable institutions that fail to comply. Section 3 makes certification of compliance material for receipt of Federal grant funds, which shall not be provided in cases of noncompliance.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14282, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-23T00:00:00Z', u,
       'Signed Executive Order 14282 on 2025-04-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14282 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14282 document record, 90 FR 17541',
             'https://www.federalregister.gov/documents/2025/04/28/2025-07379/transparency-regarding-foreign-influence-at-american-universities',
             'Signed 2025-04-23 and published 2025-04-28 at 90 FR 17541. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 12. Executive Order 14283 - White House Initiative To Promote Excellence and Innovation at Historically Black Colleges and Universities
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/28/2025-07380/white-house-initiative-to-promote-excellence-and-innovation-at-historically-black-colleges-and';
  us := 'https://www.federalregister.gov/documents/2025/04/28/2025-07380/white-house-initiative-to-promote-excellence-and-innovation-at-historically-black-colleges-and';

  SELECT id INTO m_executive_order_14283
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14283'
   LIMIT 1;

  IF m_executive_order_14283 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14283',
       'White House Initiative To Promote Excellence and Innovation at Historically Black Colleges and Universities',
       'White House Initiative To Promote Excellence and Innovation at Historically Black Colleges and Universities',
       'Signed 2025-04-23 and published at 90 FR 17543 on 2025-04-28. Reestablished a White House initiative and advisory board to support historically Black colleges and universities, including college affordability and degree attainment.',
       NULL, TIMESTAMPTZ '2025-04-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14283", "frCitation": "90 FR 17543", "frDocumentNumber": "2025-07380"}'::jsonb)
    RETURNING id INTO m_executive_order_14283;
  END IF;

  IF m_executive_order_14283 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14283 AND issue_key = 'student_debt_college_access') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14283, 'student_debt_college_access', 70, true, 'yea_supports',
         'Section 3 establishes the White House Initiative on HBCUs. Section 3(b)(ii)(F) lists college affordability and degree attainment among efforts to promote student success.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14283 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14283, 'econ_workers', 45, false, 'yea_supports',
         'Section 3(b)(i)(C) calls for professional development opportunities for HBCU students to help build America''s workforce in technology, healthcare, manufacturing, finance, and other high-growth industries.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14283 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14283, 'rural_ag', 35, false, 'yea_supports',
         'Section 3(b)(ii)(H) directs encouraging States to provide the required State matching funds for 1890 Land-Grant Institutions.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14283, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-23T00:00:00Z', u,
       'Signed Executive Order 14283 on 2025-04-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14283 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14283 document record, 90 FR 17543',
             'https://www.federalregister.gov/documents/2025/04/28/2025-07380/white-house-initiative-to-promote-excellence-and-innovation-at-historically-black-colleges-and',
             'Signed 2025-04-23 and published 2025-04-28 at 90 FR 17543. The register''s disposition record for this document reads: ''Revokes: EO 14041, September 3, 2021 Continued by: EO 14354, September 29, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 13. Executive Order 14284 - Strengthening Probationary Periods in the Federal Service
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/29/2025-07469/strengthening-probationary-periods-in-the-federal-service';
  us := 'https://www.federalregister.gov/documents/2025/04/29/2025-07469/strengthening-probationary-periods-in-the-federal-service';

  SELECT id INTO m_executive_order_14284
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14284'
   LIMIT 1;

  IF m_executive_order_14284 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14284',
       'Strengthening Probationary Periods in the Federal Service',
       'Strengthening Probationary Periods in the Federal Service',
       'Signed 2025-04-24 and published at 90 FR 17729 on 2025-04-29. Created a civil service rule under which probationary federal employees are terminated at the end of probation unless the agency certifies that keeping them serves the public interest.',
       NULL, TIMESTAMPTZ '2025-04-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14284", "frCitation": "90 FR 17729", "frDocumentNumber": "2025-07469"}'::jsonb)
    RETURNING id INTO m_executive_order_14284;
  END IF;

  IF m_executive_order_14284 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14284 AND issue_key = 'civil_service_control') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14284, 'civil_service_control', 85, true, 'yea_supports',
         'Section 1 says agency approval should be required before probationary employees become tenured. Section 3 adds Civil Service Rule XI, under which service terminates at the end of the probationary or trial period unless the agency certifies continuation advances the public interest.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14284 AND issue_key = 'federal_workforce_cuts') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14284, 'federal_workforce_cuts', 60, false, 'yea_supports',
         'Section 1 says agencies have retained and given tenure to underperforming employees and that the prior regulations deterred managers from terminating probationary employees.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14284 AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14284, 'gov_waste', 40, false, 'yea_supports',
         'Section 1 says the American people deserve a Federal workforce no larger than necessary, and that the regulations limiting action on probationary employees place undue burdens on agencies.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14284, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-24T00:00:00Z', u,
       'Signed Executive Order 14284 on 2025-04-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14284 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14284 document record, 90 FR 17729',
             'https://www.federalregister.gov/documents/2025/04/29/2025-07469/strengthening-probationary-periods-in-the-federal-service',
             'Signed 2025-04-24 and published 2025-04-29 at 90 FR 17729. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 14. Executive Order 14285 - Unleashing America's Offshore Critical Minerals and Resources
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/29/2025-07470/unleashing-americas-offshore-critical-minerals-and-resources';
  us := 'https://www.federalregister.gov/documents/2025/04/29/2025-07470/unleashing-americas-offshore-critical-minerals-and-resources';

  SELECT id INTO m_executive_order_14285
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14285'
   LIMIT 1;

  IF m_executive_order_14285 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14285',
       'Unleashing America''s Offshore Critical Minerals and Resources',
       'Unleashing America''s Offshore Critical Minerals and Resources',
       'Signed 2025-04-24 and published at 90 FR 17735 on 2025-04-29. Ordered faster permits and leases for exploring and mining seabed minerals on the outer continental shelf and in areas beyond national jurisdiction.',
       NULL, TIMESTAMPTZ '2025-04-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14285", "frCitation": "90 FR 17735", "frDocumentNumber": "2025-07470"}'::jsonb)
    RETURNING id INTO m_executive_order_14285;
  END IF;

  IF m_executive_order_14285 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14285 AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14285, 'lands_energy', 80, true, 'yea_supports',
         'Section 2(a) calls for streamlined permitting. Section 3(a) directs expedited review of seabed mineral licenses and permits beyond national jurisdiction, and section 3(b) directs expedited permits and leases on the Outer Continental Shelf.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14285 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14285, 'permitting_reform', 70, false, 'yea_supports',
         'Section 3(a)(i) and 3(b)(i) direct expedited processes that ensure efficiency, predictability, and competitiveness for American companies.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14285 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14285, 'china_policy', 60, false, 'yea_supports',
         'Section 2(f) calls for strengthening partnerships with allies and industry to counter China''s growing influence over seabed mineral resources.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14285 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14285, 'strong_defense', 55, false, 'yea_supports',
         'Section 1 cites secure supply chains for defense. Section 3(d) directs a report on using the National Defense Stockpile for materials from seabed polymetallic nodules.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14285 AND issue_key = 'offshore_drilling') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14285, 'offshore_drilling', 40, false, 'yea_supports',
         'Section 3(a)(iii) directs a plan to map priority areas of the seabed, prioritizing the United States Outer Continental Shelf. Section 3(a)(ii) asks for opportunities on the Outer Continental Shelf.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14285 AND issue_key = 'econ_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14285, 'econ_growth', 35, false, 'yea_supports',
         'Section 2(e) calls for a domestic supply chain for critical minerals from seabed resources to support economic growth, reindustrialization, and military preparedness.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14285, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-24T00:00:00Z', u,
       'Signed Executive Order 14285 on 2025-04-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14285 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14285 document record, 90 FR 17735',
             'https://www.federalregister.gov/documents/2025/04/29/2025-07470/unleashing-americas-offshore-critical-minerals-and-resources',
             'Signed 2025-04-24 and published 2025-04-29 at 90 FR 17735. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 15. Executive Order 14286 - Enforcing Commonsense Rules of the Road for America's Truck Drivers
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/05/02/2025-07786/enforcing-commonsense-rules-of-the-road-for-americas-truck-drivers';
  us := 'https://www.federalregister.gov/documents/2025/05/02/2025-07786/enforcing-commonsense-rules-of-the-road-for-americas-truck-drivers';

  SELECT id INTO m_executive_order_14286
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14286'
   LIMIT 1;

  IF m_executive_order_14286 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14286',
       'Enforcing Commonsense Rules of the Road for America''s Truck Drivers',
       'Enforcing Commonsense Rules of the Road for America''s Truck Drivers',
       'Signed 2025-04-28 and published at 90 FR 18759 on 2025-05-02. Ordered enforcement of the English proficiency requirement for commercial truck drivers, with violations leading to the driver being placed out of service.',
       NULL, TIMESTAMPTZ '2025-04-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14286", "frCitation": "90 FR 18759", "frDocumentNumber": "2025-07786"}'::jsonb)
    RETURNING id INTO m_executive_order_14286;
  END IF;

  IF m_executive_order_14286 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14286 AND issue_key = 'english_official_language') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14286, 'english_official_language', 80, true, 'yea_supports',
         'Section 1 cites the designation of English as the official language. Section 3 directs rescission of 2016 guidance and revised out-of-service criteria so a violation of the English language proficiency requirement places the driver out-of-service.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14286 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14286, 'econ_workers', 55, false, 'yea_supports',
         'Section 2 includes removing needless regulatory burdens that undermine the working conditions of America''s truck drivers. Section 5 directs actions to improve those working conditions.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14286 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14286, 'border_security', 40, false, 'yea_supports',
         'Section 4 directs review of non-domiciled commercial driver''s licenses for unusual patterns or irregularities and evaluation of protocols for verifying domestic and international commercial driving credentials.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14286, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-28T00:00:00Z', u,
       'Signed Executive Order 14286 on 2025-04-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14286 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-05-02T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14286 document record, 90 FR 18759',
             'https://www.federalregister.gov/documents/2025/05/02/2025-07786/enforcing-commonsense-rules-of-the-road-for-americas-truck-drivers',
             'Signed 2025-04-28 and published 2025-05-02 at 90 FR 18759. The register''s disposition record for this document reads: ''See: EO 14224, March 1, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-05-02T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 16. Executive Order 14287 - Protecting American Communities From Criminal Aliens
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/05/02/2025-07789/protecting-american-communities-from-criminal-aliens';
  us := 'https://www.federalregister.gov/documents/2025/05/02/2025-07789/protecting-american-communities-from-criminal-aliens';

  SELECT id INTO m_executive_order_14287
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14287'
   LIMIT 1;

  IF m_executive_order_14287 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14287',
       'Protecting American Communities From Criminal Aliens',
       'Protecting American Communities From Criminal Aliens',
       'Signed 2025-04-28 and published at 90 FR 18761 on 2025-05-02. Ordered a published list of sanctuary jurisdictions and directed agencies to identify federal funds to those jurisdictions for suspension or termination.',
       NULL, TIMESTAMPTZ '2025-04-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14287", "frCitation": "90 FR 18761", "frDocumentNumber": "2025-07789"}'::jsonb)
    RETURNING id INTO m_executive_order_14287;
  END IF;

  IF m_executive_order_14287 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14287 AND issue_key = 'sanctuary_cities') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14287, 'sanctuary_cities', 90, true, 'yea_supports',
         'Section 2 directs the Attorney General and Homeland Security to publish a list of sanctuary jurisdictions. Section 3 directs identification of Federal funds to sanctuary jurisdictions for suspension or termination and pursuit of legal remedies.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14287 AND issue_key = 'deportations') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14287, 'deportations', 65, false, 'yea_supports',
         'Section 3(b) directs the Attorney General and the Secretary of Homeland Security to pursue all necessary legal remedies and enforcement measures to end violations by sanctuary jurisdictions.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14287 AND issue_key = 'immigrant_benefits') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14287, 'immigrant_benefits', 55, false, 'yea_supports',
         'Section 4 directs guidance or rules to ensure appropriate eligibility verification for individuals receiving Federal public benefits from private entities in a sanctuary jurisdiction.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14287 AND issue_key = 'states_federal_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14287, 'states_federal_power', 50, false, 'yea_supports',
         'Section 1 asserts Federal supremacy with respect to immigration. Section 5 directs action to stop enforcement of State and local laws favoring aliens over American citizens, including in-state tuition laws.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14287 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14287, 'border_security', 45, false, 'yea_supports',
         'Section 1 cites illegal entry and the presence of international cartels and transnational criminal organizations along the southern border.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14287, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-28T00:00:00Z', u,
       'Signed Executive Order 14287 on 2025-04-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14287 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-05-02T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14287 document record, 90 FR 18761',
             'https://www.federalregister.gov/documents/2025/05/02/2025-07789/protecting-american-communities-from-criminal-aliens',
             'Signed 2025-04-28 and published 2025-05-02 at 90 FR 18761. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-05-02T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 17. Executive Order 14289 - Addressing Certain Tariffs on Imported Articles
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/05/02/2025-07835/addressing-certain-tariffs-on-imported-articles';
  us := 'https://www.federalregister.gov/documents/2025/05/02/2025-07835/addressing-certain-tariffs-on-imported-articles';

  SELECT id INTO m_executive_order_14289
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14289'
   LIMIT 1;

  IF m_executive_order_14289 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14289',
       'Addressing Certain Tariffs on Imported Articles',
       'Addressing Certain Tariffs on Imported Articles',
       'Signed 2025-04-29 and published at 90 FR 18907 on 2025-05-02. Stopped certain overlapping tariffs on autos, auto parts, and the northern and southern border duties from stacking on the same imported article, and applied the change retroactively with refunds.',
       NULL, TIMESTAMPTZ '2025-04-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14289", "frCitation": "90 FR 18907", "frDocumentNumber": "2025-07835"}'::jsonb)
    RETURNING id INTO m_executive_order_14289;
  END IF;

  IF m_executive_order_14289 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14289 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14289, 'tariffs_prices', 75, true, 'yea_supports',
         'Section 1 says stacked tariffs exceed what is necessary. Section 3 sets non-stacking rules. Section 5(d) applies the order retroactively to entries on or after March 4, 2025, with refunds.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14289 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14289, 'econ_trade', 55, false, 'yea_supports',
         'Section 3 sets which tariff applies when an article is subject to more than one listed action, while keeping steel and aluminum duties cumulative with each other.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14289 AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14289, 'tariffs_authority', 45, false, 'yea_opposes',
         'The order cites the International Emergency Economic Powers Act and section 232 and directs modifications to the Harmonized Tariff Schedule.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14289 AND issue_key = 'cost_living') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14289, 'cost_living', 40, false, 'yea_supports',
         'Section 1 says the rate of duty resulting from stacking exceeds what is necessary, and section 3 prevents those tariffs from being cumulative.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14289, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-29T00:00:00Z', u,
       'Signed Executive Order 14289 on 2025-04-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14289 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-05-02T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14289 document record, 90 FR 18907',
             'https://www.federalregister.gov/documents/2025/05/02/2025-07835/addressing-certain-tariffs-on-imported-articles',
             'Signed 2025-04-29 and published 2025-05-02 at 90 FR 18907. The register''s disposition record for this document reads: ''See: Proc. 9704, March 8, 2018; Proc. 9705, March 8, 2018; Proc. 9980, January 24, 2020; EO 14193, February 1, 2025; EO 14194, February 1, 2025; EO 14197, February 3, 2025; EO 14198, February 3, 2025; Proc. 10895, February 10, 2025; Proc. 10896, February 10, 2025; EO 14226, March 2, 2025; EO 14227, March 2, 2025; March 2, 2025; EO 14231, March 6, 2025; EO 14232, March 6, 2025; Proc. 10908, March 26, 2025; EO 14324, July 30, 2025; See: EO 14325, July 31, 2025; Proc. 10976, September 29, 2025; Proc. 10984, October 17, 2025 Amended by: Proc. 10947, June 3, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-05-02T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 18. Executive Order 14290 - Ending Taxpayer Subsidization of Biased Media
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/05/07/2025-08133/ending-taxpayer-subsidization-of-biased-media';
  us := 'https://www.federalregister.gov/documents/2025/05/07/2025-08133/ending-taxpayer-subsidization-of-biased-media';

  SELECT id INTO m_executive_order_14290
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14290'
   LIMIT 1;

  IF m_executive_order_14290 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14290',
       'Ending Taxpayer Subsidization of Biased Media',
       'Ending Taxpayer Subsidization of Biased Media',
       'Signed 2025-05-01 and published at 90 FR 19415 on 2025-05-07. Directed the Corporation for Public Broadcasting and all federal agencies to stop funding NPR and PBS.',
       NULL, TIMESTAMPTZ '2025-05-01T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14290", "frCitation": "90 FR 19415", "frDocumentNumber": "2025-08133"}'::jsonb)
    RETURNING id INTO m_executive_order_14290;
  END IF;

  IF m_executive_order_14290 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14290 AND issue_key = 'cut_spending') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14290, 'cut_spending', 80, true, 'yea_supports',
         'Section 1 instructs the CPB Board and all agencies to cease Federal funding for NPR and PBS. Section 2 directs cancellation of direct funding and an end to indirect funding. Section 3 directs agencies to terminate funding.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14290 AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14290, 'gov_waste', 55, false, 'yea_supports',
         'Section 1 says government funding of news media is outdated and unnecessary and corrosive to the appearance of journalistic independence.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14290 AND issue_key = 'free_speech') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14290, 'free_speech', 40, false, 'yea_supports',
         'Section 1 says no media outlet has a constitutional right to taxpayer subsidies and that Americans have the right to expect funded news coverage to be fair, accurate, unbiased, and nonpartisan.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14290, 'trump', 'issued', true, TIMESTAMPTZ '2025-05-01T00:00:00Z', u,
       'Signed Executive Order 14290 on 2025-05-01. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14290 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-05-07T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14290 document record, 90 FR 19415',
             'https://www.federalregister.gov/documents/2025/05/07/2025-08133/ending-taxpayer-subsidization-of-biased-media',
             'Signed 2025-05-01 and published 2025-05-07 at 90 FR 19415. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-05-07T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 19. Executive Order 14292 - Improving the Safety and Security of Biological Research
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/05/08/2025-08266/improving-the-safety-and-security-of-biological-research';
  us := 'https://www.federalregister.gov/documents/2025/05/08/2025-08266/improving-the-safety-and-security-of-biological-research';

  SELECT id INTO m_executive_order_14292
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14292'
   LIMIT 1;

  IF m_executive_order_14292 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14292',
       'Improving the Safety and Security of Biological Research',
       'Improving the Safety and Security of Biological Research',
       'Signed 2025-05-05 and published at 90 FR 19611 on 2025-05-08. Ordered an end to federal funding of dangerous gain-of-function research abroad without adequate oversight, and suspension of such federally funded research until a new oversight policy is finished.',
       NULL, TIMESTAMPTZ '2025-05-05T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14292", "frCitation": "90 FR 19611", "frDocumentNumber": "2025-08266"}'::jsonb)
    RETURNING id INTO m_executive_order_14292;
  END IF;

  IF m_executive_order_14292 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14292 AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14292, 'pandemic_preparedness', 80, true, 'yea_supports',
         'Section 1 cites risks revealed by COVID-19. Section 3 directs ending Federal funding of dangerous gain-of-function research in countries of concern and suspending federally funded dangerous gain-of-function research. Section 4 directs a revised oversight policy.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14292 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14292, 'china_policy', 60, false, 'yea_supports',
         'Section 3(a)(i) directs an end to Federal funding of dangerous gain-of-function research conducted by foreign entities in countries of concern, naming China as an example.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14292 AND issue_key = 'gov_transparency') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14292, 'gov_transparency', 45, false, 'yea_supports',
         'Section 6 directs a reporting mechanism that provides a publicly available source of information about covered research programs and awards.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14292 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14292, 'strong_defense', 35, false, 'yea_supports',
         'Section 2 says the Administration will balance prevention of catastrophic consequences with maintaining readiness against biological threats and driving leadership in biosecurity.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14292, 'trump', 'issued', true, TIMESTAMPTZ '2025-05-05T00:00:00Z', u,
       'Signed Executive Order 14292 on 2025-05-05. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14292 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-05-08T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14292 document record, 90 FR 19611',
             'https://www.federalregister.gov/documents/2025/05/08/2025-08266/improving-the-safety-and-security-of-biological-research',
             'Signed 2025-05-05 and published 2025-05-08 at 90 FR 19611. The register''s disposition record for this document reads: ''See: EO 14434, September 29, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-05-08T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 20. Executive Order 14294 - Fighting Overcriminalization in Federal Regulations
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/05/14/2025-08681/fighting-overcriminalization-in-federal-regulations';
  us := 'https://www.federalregister.gov/documents/2025/05/14/2025-08681/fighting-overcriminalization-in-federal-regulations';

  SELECT id INTO m_executive_order_14294
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14294'
   LIMIT 1;

  IF m_executive_order_14294 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14294',
       'Fighting Overcriminalization in Federal Regulations',
       'Fighting Overcriminalization in Federal Regulations',
       'Signed 2025-05-09 and published at 90 FR 20363 on 2025-05-14. Disfavored criminal enforcement of regulatory offenses, especially strict liability offenses, and directed agencies to publish lists of regulations that carry criminal penalties.',
       NULL, TIMESTAMPTZ '2025-05-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14294", "frCitation": "90 FR 20363", "frDocumentNumber": "2025-08681"}'::jsonb)
    RETURNING id INTO m_executive_order_14294;
  END IF;

  IF m_executive_order_14294 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14294 AND issue_key = 'justice_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14294, 'justice_reform', 80, true, 'yea_supports',
         'Section 2 says criminal enforcement of criminal regulatory offenses is disfavored and strict liability offenses are generally disfavored. Section 4 requires each agency to report and publicly post its criminal regulatory offenses and mens rea standards.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14294 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14294, 'gov_regulation', 65, false, 'yea_supports',
         'Section 1 says the United States is drastically overregulated and states the purpose of ensuring no American is transformed into a criminal for violating a regulation they have no reason to know exists.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14294 AND issue_key = 'gov_transparency') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14294, 'gov_transparency', 50, false, 'yea_supports',
         'Section 5 requires future proposed and final rules with criminal consequences to identify the offense and state a mens rea requirement.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14294, 'trump', 'issued', true, TIMESTAMPTZ '2025-05-09T00:00:00Z', u,
       'Signed Executive Order 14294 on 2025-05-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14294 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-05-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14294 document record, 90 FR 20363',
             'https://www.federalregister.gov/documents/2025/05/14/2025-08681/fighting-overcriminalization-in-federal-regulations',
             'Signed 2025-05-09 and published 2025-05-14 at 90 FR 20363. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-05-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 21. Executive Order 14295 - Increasing Efficiency at the Office of the Federal Register
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/05/14/2025-08682/increasing-efficiency-at-the-office-of-the-federal-register';
  us := 'https://www.federalregister.gov/documents/2025/05/14/2025-08682/increasing-efficiency-at-the-office-of-the-federal-register';

  SELECT id INTO m_executive_order_14295
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14295'
   LIMIT 1;

  IF m_executive_order_14295 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14295',
       'Increasing Efficiency at the Office of the Federal Register',
       'Increasing Efficiency at the Office of the Federal Register',
       'Signed 2025-05-09 and published at 90 FR 20367 on 2025-05-14. Directed the Office of the Federal Register to cut delays in publishing regulatory actions, citing delays that slow removal of regulations.',
       NULL, TIMESTAMPTZ '2025-05-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14295", "frCitation": "90 FR 20367", "frDocumentNumber": "2025-08682"}'::jsonb)
    RETURNING id INTO m_executive_order_14295;
  END IF;

  IF m_executive_order_14295 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14295 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14295, 'gov_regulation', 75, true, 'yea_supports',
         'Section 1 says the process of removing a regulation should be simple and that publication delays inhibit the deregulatory agenda. Section 2 directs reduced publication delays.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14295 AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14295, 'gov_waste', 55, false, 'yea_supports',
         'Section 1 cites per-column publication charges. Section 2(c) directs steps to ensure fees are based on the actual costs of publication and account for increased efficiencies.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14295 AND issue_key = 'doge') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14295, 'doge', 30, false, 'yea_supports',
         'Section 2(a) directs reducing publication delays, including by modernizing computer systems and eliminating unnecessary bureaucracy.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14295, 'trump', 'issued', true, TIMESTAMPTZ '2025-05-09T00:00:00Z', u,
       'Signed Executive Order 14295 on 2025-05-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14295 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-05-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14295 document record, 90 FR 20367',
             'https://www.federalregister.gov/documents/2025/05/14/2025-08682/increasing-efficiency-at-the-office-of-the-federal-register',
             'Signed 2025-05-09 and published 2025-05-14 at 90 FR 20367. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-05-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 22. Executive Order 14298 - Modifying Reciprocal Tariff Rates To Reflect Discussions With the People's Republic of China
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/05/21/2025-09297/modifying-reciprocal-tariff-rates-to-reflect-discussions-with-the-peoples-republic-of-china';
  us := 'https://www.federalregister.gov/documents/2025/05/21/2025-09297/modifying-reciprocal-tariff-rates-to-reflect-discussions-with-the-peoples-republic-of-china';

  SELECT id INTO m_executive_order_14298
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14298'
   LIMIT 1;

  IF m_executive_order_14298 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14298',
       'Modifying Reciprocal Tariff Rates To Reflect Discussions With the People''s Republic of China',
       'Modifying Reciprocal Tariff Rates To Reflect Discussions With the People''s Republic of China',
       'Signed 2025-05-12 and published at 90 FR 21831 on 2025-05-21. Suspended the higher reciprocal duty on imports from China for 90 days and applied a 10 percent rate instead, and lowered the duty on low-value Chinese shipments.',
       NULL, TIMESTAMPTZ '2025-05-12T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14298", "frCitation": "90 FR 21831", "frDocumentNumber": "2025-09297"}'::jsonb)
    RETURNING id INTO m_executive_order_14298;
  END IF;

  IF m_executive_order_14298 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14298 AND issue_key = 'tariffs_china') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14298, 'tariffs_china', 80, true, 'yea_opposes',
         'Section 2 suspends 24 percentage points of the China rate for 90 days and retains 10 percent. Section 3 removes the modified rates imposed by Executive Orders 14259 and 14266. Section 4 decreases the low-value duty from 120 percent to 54 percent.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14298 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14298, 'tariffs_prices', 65, false, 'yea_supports',
         'Section 2 sets a 10 percent rate in place of the higher China rate, and section 4 lowers the duty on low-value imports.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14298 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14298, 'china_policy', 55, false, 'yea_supports',
         'Section 1 says the United States entered into discussions with the PRC and treats those discussions as a significant step toward remedying non-reciprocal trade arrangements.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14298 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14298, 'econ_trade', 50, false, 'yea_supports',
         'Section 1 modifies the HTSUS under section 4(c) of Executive Order 14257 after discussions with the PRC.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14298 AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14298, 'tariffs_authority', 45, false, 'yea_opposes',
         'The order cites the International Emergency Economic Powers Act and modifies the Harmonized Tariff Schedule.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14298 AND issue_key = 'cost_living') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14298, 'cost_living', 40, false, 'yea_supports',
         'Section 4 lowers the ad valorem duty on low-value imports from China from 120 percent to 54 percent.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14298, 'trump', 'issued', true, TIMESTAMPTZ '2025-05-12T00:00:00Z', u,
       'Signed Executive Order 14298 on 2025-05-12. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14298 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-05-21T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14298 document record, 90 FR 21831',
             'https://www.federalregister.gov/documents/2025/05/21/2025-09297/modifying-reciprocal-tariff-rates-to-reflect-discussions-with-the-peoples-republic-of-china',
             'Signed 2025-05-12 and published 2025-05-21 at 90 FR 21831. The register''s disposition record for this document reads: ''See: EO 14257, April 2, 2025; EO 14259, April 8, 2025; EO 14266, April 9, 2025; Memo. of April 11, 2025; EO 14316, July 7, 2025; EO 14326, July 31, 2025; EO 14334, August 11, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-05-21T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 23. Executive Order 14299 - Deploying Advanced Nuclear Reactor Technologies for National Security
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/05/29/2025-09796/deploying-advanced-nuclear-reactor-technologies-for-national-security';
  us := 'https://www.federalregister.gov/documents/2025/05/29/2025-09796/deploying-advanced-nuclear-reactor-technologies-for-national-security';

  SELECT id INTO m_executive_order_14299
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14299'
   LIMIT 1;

  IF m_executive_order_14299 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14299',
       'Deploying Advanced Nuclear Reactor Technologies for National Security',
       'Deploying Advanced Nuclear Reactor Technologies for National Security',
       'Signed 2025-05-23 and published at 90 FR 22581 on 2025-05-29. Ordered deployment of advanced nuclear reactors at military installations and Energy Department sites, including a reactor operating at a domestic military base by September 2028.',
       NULL, TIMESTAMPTZ '2025-05-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14299", "frCitation": "90 FR 22581", "frDocumentNumber": "2025-09796"}'::jsonb)
    RETURNING id INTO m_executive_order_14299;
  END IF;

  IF m_executive_order_14299 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14299 AND issue_key = 'nuclear_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14299, 'nuclear_power', 85, true, 'yea_supports',
         'Section 2 sets a policy of rapid development and deployment of advanced nuclear technologies. Section 3 directs operation of a nuclear reactor at a domestic military base no later than September 30, 2028. Section 4 directs designation of Energy Department sites for advanced reactors.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14299 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14299, 'strong_defense', 75, false, 'yea_supports',
         'Section 1 says vulnerability of defense facilities to energy disruption is a strategic risk. Section 3 establishes a program of record for nuclear energy for installation and operational energy.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14299 AND issue_key = 'datacenter_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14299, 'datacenter_power', 60, false, 'yea_supports',
         'Section 1 cites advanced computing infrastructure for AI. Section 4(a) directs designating AI data centers at Department of Energy facilities as critical defense facilities. Section 4(c) authorizes reactors for powering AI infrastructure.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14299 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14299, 'permitting_reform', 50, false, 'yea_supports',
         'Section 7 directs consultation on categorical exclusions, emergency permitting procedures, and alternative arrangements for NEPA compliance for advanced nuclear reactors.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14299 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14299, 'econ_trade', 45, false, 'yea_supports',
         'Section 8 directs the Secretary of State to pursue at least 20 new 123 Agreements and expeditious review of export authorizations.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14299 AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14299, 'energy_production', 45, false, 'yea_supports',
         'Section 5 directs identification of uranium and plutonium for reactor fuel and release of not less than 20 metric tons of HALEU into a fuel bank.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14299 AND issue_key = 'grid_reliability') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14299, 'grid_reliability', 40, false, 'yea_supports',
         'Section 1 says advanced computing and mission resources demand reliable, high-density power sources that cannot be disrupted by external threats or grid failures.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14299, 'trump', 'issued', true, TIMESTAMPTZ '2025-05-23T00:00:00Z', u,
       'Signed Executive Order 14299 on 2025-05-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14299 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-05-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14299 document record, 90 FR 22581',
             'https://www.federalregister.gov/documents/2025/05/29/2025-09796/deploying-advanced-nuclear-reactor-technologies-for-national-security',
             'Signed 2025-05-23 and published 2025-05-29 at 90 FR 22581. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-05-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 24. Executive Order 14300 - Ordering the Reform of the Nuclear Regulatory Commission
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/05/29/2025-09798/ordering-the-reform-of-the-nuclear-regulatory-commission';
  us := 'https://www.federalregister.gov/documents/2025/05/29/2025-09798/ordering-the-reform-of-the-nuclear-regulatory-commission';

  SELECT id INTO m_executive_order_14300
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14300'
   LIMIT 1;

  IF m_executive_order_14300 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14300',
       'Ordering the Reform of the Nuclear Regulatory Commission',
       'Ordering the Reform of the Nuclear Regulatory Commission',
       'Signed 2025-05-23 and published at 90 FR 22587 on 2025-05-29. Ordered reform of the Nuclear Regulatory Commission to speed licensing of new reactors, with an 18-month deadline for new reactor decisions and a goal of expanding nuclear capacity.',
       NULL, TIMESTAMPTZ '2025-05-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14300", "frCitation": "90 FR 22587", "frDocumentNumber": "2025-09798"}'::jsonb)
    RETURNING id INTO m_executive_order_14300;
  END IF;

  IF m_executive_order_14300 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14300 AND issue_key = 'nuclear_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14300, 'nuclear_power', 90, true, 'yea_supports',
         'Section 2 sets policies to facilitate deployment of new reactor technologies and expand nuclear capacity from approximately 100 GW to 400 GW by 2050. Section 5 directs fixed licensing deadlines, including no more than 18 months for a new reactor decision.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14300 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14300, 'permitting_reform', 70, false, 'yea_supports',
         'Section 5(a) establishes fixed deadlines and fee caps. Section 5(d) establishes an expedited pathway for designs tested by DOD or DOE. Section 5(e) establishes high-volume licensing of microreactors and modular reactors.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14300 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14300, 'gov_regulation', 60, false, 'yea_supports',
         'Section 5 directs a review and wholesale revision of NRC regulations and guidance, with proposed rules within 9 months and final rules within 18 months.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14300 AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14300, 'energy_production', 50, false, 'yea_supports',
         'Section 1 says abundant energy is a vital national and economic security interest and that nuclear energy can liberate America from dependence on geopolitical rivals.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14300 AND issue_key = 'grid_reliability') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14300, 'grid_reliability', 40, false, 'yea_supports',
         'Section 1 cites nationwide blackouts in Spain and Portugal and the importance of dispatchable power generation, including nuclear power, over intermittent power.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14300 AND issue_key = 'doge') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14300, 'doge', 35, false, 'yea_supports',
         'Section 4 directs the NRC, in consultation with the NRC''s DOGE Team, to reorganize. Section 5 directs the NRC, working with its DOGE Team, to revise its regulations.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14300 AND issue_key = 'federal_workforce_cuts') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14300, 'federal_workforce_cuts', 30, false, 'yea_supports',
         'Section 4(a) says the NRC shall undertake reductions in force in conjunction with this reorganization, though certain functions may increase.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14300, 'trump', 'issued', true, TIMESTAMPTZ '2025-05-23T00:00:00Z', u,
       'Signed Executive Order 14300 on 2025-05-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14300 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-05-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14300 document record, 90 FR 22587',
             'https://www.federalregister.gov/documents/2025/05/29/2025-09798/ordering-the-reform-of-the-nuclear-regulatory-commission',
             'Signed 2025-05-23 and published 2025-05-29 at 90 FR 22587. The register''s disposition record for this document reads: ''See: EO 14154, January 20, 2025; EO 14158, January 20, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-05-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 25. Executive Order 14301 - Reforming Nuclear Reactor Testing at the Department of Energy
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/05/29/2025-09799/reforming-nuclear-reactor-testing-at-the-department-of-energy';
  us := 'https://www.federalregister.gov/documents/2025/05/29/2025-09799/reforming-nuclear-reactor-testing-at-the-department-of-energy';

  SELECT id INTO m_executive_order_14301
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14301'
   LIMIT 1;

  IF m_executive_order_14301 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14301',
       'Reforming Nuclear Reactor Testing at the Department of Energy',
       'Reforming Nuclear Reactor Testing at the Department of Energy',
       'Signed 2025-05-23 and published at 90 FR 22591 on 2025-05-29. Directed the Energy Department to speed review and testing of advanced reactors, with qualified test reactors able to operate within two years of a complete application.',
       NULL, TIMESTAMPTZ '2025-05-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14301", "frCitation": "90 FR 22591", "frDocumentNumber": "2025-09799"}'::jsonb)
    RETURNING id INTO m_executive_order_14301;
  END IF;

  IF m_executive_order_14301 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14301 AND issue_key = 'nuclear_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14301, 'nuclear_power', 85, true, 'yea_supports',
         'Section 1 sets a policy to bring advanced nuclear technologies into domestic production. Section 4 directs expedited procedures so qualified test reactors can be safely operational within 2 years. Section 5 sets a pilot program aiming for criticality in three reactors by July 4, 2026.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14301 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14301, 'permitting_reform', 65, false, 'yea_supports',
         'Section 6 directs reform of NEPA rules and use of authorities to eliminate or expedite environmental reviews, including categorical exclusions.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14301 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14301, 'tech_innovation', 50, false, 'yea_supports',
         'Section 1 says advanced reactors will open new applications to support data centers, microchip manufacturing, petrochemical production, healthcare, desalination, hydrogen production, and other industries.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14301 AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14301, 'energy_production', 45, false, 'yea_supports',
         'Section 1 cites Executive Order 14156 and says the United States needs a reliable, diversified, and affordable supply of energy.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14301 AND issue_key = 'datacenter_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14301, 'datacenter_power', 35, false, 'yea_supports',
         'Section 1 lists data centers among applications advanced reactors will support.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14301, 'trump', 'issued', true, TIMESTAMPTZ '2025-05-23T00:00:00Z', u,
       'Signed Executive Order 14301 on 2025-05-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14301 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-05-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14301 document record, 90 FR 22591',
             'https://www.federalregister.gov/documents/2025/05/29/2025-09799/reforming-nuclear-reactor-testing-at-the-department-of-energy',
             'Signed 2025-05-23 and published 2025-05-29 at 90 FR 22591. The register''s disposition record for this document reads: ''See: EO 14154, January 20, 2025; EO 14156, January 20, 2025; EO 14299, May 23, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-05-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 26. Executive Order 14303 - Restoring Gold Standard Science
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/05/29/2025-09802/restoring-gold-standard-science';
  us := 'https://www.federalregister.gov/documents/2025/05/29/2025-09802/restoring-gold-standard-science';

  SELECT id INTO m_executive_order_14303
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14303'
   LIMIT 1;

  IF m_executive_order_14303 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14303',
       'Restoring Gold Standard Science',
       'Restoring Gold Standard Science',
       'Signed 2025-05-23 and published at 90 FR 22601 on 2025-05-29. Ordered agencies to make public the data, models, and analyses behind influential scientific information, and to disclose uncertainty and assumptions.',
       NULL, TIMESTAMPTZ '2025-05-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14303", "frCitation": "90 FR 22601", "frDocumentNumber": "2025-09802"}'::jsonb)
    RETURNING id INTO m_executive_order_14303;
  END IF;

  IF m_executive_order_14303 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14303 AND issue_key = 'gov_transparency') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14303, 'gov_transparency', 80, true, 'yea_supports',
         'Section 4(b) directs agencies to make publicly available the data, analyses, conclusions, and models associated with influential scientific information. Sections 4(c) and 4(g) require acknowledging uncertainty and material assumptions.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14303 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14303, 'gov_regulation', 45, false, 'yea_supports',
         'Section 3 directs updated scientific integrity policies implementing Gold Standard Science. Section 4(e) says highly unlikely and overly precautionary assumptions should be relied upon only where required by law. Section 4(f) requires a weight of scientific evidence approach.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14303 AND issue_key = 'end_dei') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14303, 'end_dei', 35, false, 'yea_supports',
         'Section 1 says actions taken by the prior Administration politicized science by encouraging agencies to incorporate diversity, equity, and inclusion considerations into science planning, execution, and communication.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14303, 'trump', 'issued', true, TIMESTAMPTZ '2025-05-23T00:00:00Z', u,
       'Signed Executive Order 14303 on 2025-05-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14303 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-05-29T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14303 document record, 90 FR 22601',
             'https://www.federalregister.gov/documents/2025/05/29/2025-09802/restoring-gold-standard-science',
             'Signed 2025-05-23 and published 2025-05-29 at 90 FR 22601. The register''s disposition record for this document reads: ''See: EO 14154, January 20, 2025; Memo. of January 27, 2021''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-05-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 27. Executive Order 14304 - Leading the World in Supersonic Flight
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/06/11/2025-10800/leading-the-world-in-supersonic-flight';
  us := 'https://www.federalregister.gov/documents/2025/06/11/2025-10800/leading-the-world-in-supersonic-flight';

  SELECT id INTO m_executive_order_14304
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14304'
   LIMIT 1;

  IF m_executive_order_14304 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14304',
       'Leading the World in Supersonic Flight',
       'Leading the World in Supersonic Flight',
       'Signed 2025-06-06 and published at 90 FR 24717 on 2025-06-11. Directed the FAA to repeal the ban on supersonic flight over land and replace it with a noise-based standard.',
       NULL, TIMESTAMPTZ '2025-06-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14304", "frCitation": "90 FR 24717", "frDocumentNumber": "2025-10800"}'::jsonb)
    RETURNING id INTO m_executive_order_14304;
  END IF;

  IF m_executive_order_14304 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14304 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14304, 'gov_regulation', 75, true, 'yea_supports',
         'Section 1 says outdated regulations have grounded supersonic flight over land. Section 2 directs repeal of the prohibition in 14 CFR 91.817 within 180 days and a noise certification standard.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14304 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14304, 'tech_innovation', 65, false, 'yea_supports',
         'Section 3 directs the Office of Science and Technology Policy to coordinate supersonic research and development through the National Science and Technology Council.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14304 AND issue_key = 'econ_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14304, 'econ_growth', 40, false, 'yea_supports',
         'Section 1 says restrictive regulations weakened global competitiveness and begins an effort to reestablish the United States as the leader in high-speed aviation.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14304, 'trump', 'issued', true, TIMESTAMPTZ '2025-06-06T00:00:00Z', u,
       'Signed Executive Order 14304 on 2025-06-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14304 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-06-11T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14304 document record, 90 FR 24717',
             'https://www.federalregister.gov/documents/2025/06/11/2025-10800/leading-the-world-in-supersonic-flight',
             'Signed 2025-06-06 and published 2025-06-11 at 90 FR 24717. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-06-11T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 28. Executive Order 14305 - Restoring American Airspace Sovereignty
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/06/11/2025-10803/restoring-american-airspace-sovereignty';
  us := 'https://www.federalregister.gov/documents/2025/06/11/2025-10803/restoring-american-airspace-sovereignty';

  SELECT id INTO m_executive_order_14305
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14305'
   LIMIT 1;

  IF m_executive_order_14305 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14305',
       'Restoring American Airspace Sovereignty',
       'Restoring American Airspace Sovereignty',
       'Signed 2025-06-06 and published at 90 FR 24719 on 2025-06-11. Ordered steps to protect airspace, critical infrastructure, and military installations from unlawful drone flights, including detection and counter-drone capacity.',
       NULL, TIMESTAMPTZ '2025-06-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14305", "frCitation": "90 FR 24719", "frDocumentNumber": "2025-10803"}'::jsonb)
    RETURNING id INTO m_executive_order_14305;
  END IF;

  IF m_executive_order_14305 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14305 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14305, 'strong_defense', 75, true, 'yea_supports',
         'Section 1 cites drone incursions over critical infrastructure and military bases. Section 3 sets a policy of protecting military and sensitive installations. Sections 7 and 9 address detection and counter-UAS capacity.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14305 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14305, 'border_security', 55, false, 'yea_supports',
         'Section 1 says drug cartels use UAS to smuggle fentanyl across our borders. Section 8 directs a recommendation on whether the northern and southern land borders should be designated as covered facilities.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14305 AND issue_key = 'immig_fentanyl') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14305, 'immig_fentanyl', 45, false, 'yea_supports',
         'Section 1 says drug cartels use UAS to smuggle fentanyl across our borders.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14305 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14305, 'tough_on_crime', 45, false, 'yea_supports',
         'Section 6 directs the Attorney General to ensure full enforcement of applicable civil and criminal laws when drone operators endanger the public or violate airspace restrictions, and to propose revised criminal penalties.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14305 AND issue_key = 'back_police') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14305, 'back_police', 40, false, 'yea_supports',
         'Section 6(c) directs that grant programs permit eligible State, local, tribal, and territorial agencies to receive grants to purchase equipment for detection, tracking, or identification of drones.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14305 AND issue_key = 'privacy_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14305, 'privacy_rights', 35, false, 'yea_opposes',
         'Section 7(c) directs the FAA to provide automated real-time access to personal identifying information associated with UAS remote identification signals to agencies, with appropriate privacy safeguards.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14305, 'trump', 'issued', true, TIMESTAMPTZ '2025-06-06T00:00:00Z', u,
       'Signed Executive Order 14305 on 2025-06-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14305 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-06-11T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14305 document record, 90 FR 24719',
             'https://www.federalregister.gov/documents/2025/06/11/2025-10803/restoring-american-airspace-sovereignty',
             'Signed 2025-06-06 and published 2025-06-11 at 90 FR 24719. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-06-11T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 29. Executive Order 14306 - Sustaining Select Efforts To Strengthen the Nation's Cybersecurity and Amending Executive Order 13694 and Executive Order 14144
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/06/11/2025-10804/sustaining-select-efforts-to-strengthen-the-nations-cybersecurity-and-amending-executive-order-13694';
  us := 'https://www.federalregister.gov/documents/2025/06/11/2025-10804/sustaining-select-efforts-to-strengthen-the-nations-cybersecurity-and-amending-executive-order-13694';

  SELECT id INTO m_executive_order_14306
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14306'
   LIMIT 1;

  IF m_executive_order_14306 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14306',
       'Sustaining Select Efforts To Strengthen the Nation''s Cybersecurity and Amending Executive Order 13694 and Executive Order 14144',
       'Sustaining Select Efforts To Strengthen the Nation''s Cybersecurity and Amending Executive Order 13694 and Executive Order 14144',
       'Signed 2025-06-06 and published at 90 FR 24723 on 2025-06-11. Amended earlier cybersecurity orders while keeping efforts on secure software, post-quantum cryptography, and AI in cyber defense.',
       NULL, TIMESTAMPTZ '2025-06-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14306", "frCitation": "90 FR 24723", "frDocumentNumber": "2025-10804"}'::jsonb)
    RETURNING id INTO m_executive_order_14306;
  END IF;

  IF m_executive_order_14306 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14306 AND issue_key = 'cybersecurity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14306, 'cybersecurity', 85, true, 'yea_supports',
         'Section 2 rewrites the policy of Executive Order 14144 to focus on defending digital infrastructure, and directs NIST guidance on secure software development, post-quantum cryptography product lists, and TLS 1.3 requirements.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14306 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14306, 'china_policy', 50, false, 'yea_supports',
         'Section 2(a) names the People''s Republic of China as the leading and persistent cyber threat to United States Government, private sector, and critical infrastructure networks, alongside threats from Russia, Iran, and North Korea.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14306 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14306, 'tech_innovation', 40, false, 'yea_supports',
         'Section 2(e) says AI has the potential to transform cyber defense and directs access to cyber defense datasets and management of AI software vulnerabilities.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14306 AND issue_key = 'privacy_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14306, 'privacy_rights', 30, false, 'yea_supports',
         'Section 3 amends Executive Order 13694 by replacing any person with any foreign person in two subsections.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14306, 'trump', 'issued', true, TIMESTAMPTZ '2025-06-06T00:00:00Z', u,
       'Signed Executive Order 14306 on 2025-06-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14306 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-06-11T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14306 document record, 90 FR 24723',
             'https://www.federalregister.gov/documents/2025/06/11/2025-10804/sustaining-select-efforts-to-strengthen-the-nations-cybersecurity-and-amending-executive-order-13694',
             'Signed 2025-06-06 and published 2025-06-11 at 90 FR 24723. The register''s disposition record for this document reads: ''Amends: EO 13694, April 1, 2015; EO 14144, January 16, 2025 See: EO 13757, December 28, 2016; EO 13984, January 19, 2021; Notice of March 24, 2026 (91 FR 15511)''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-06-11T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 30. Executive Order 14307 - Unleashing American Drone Dominance
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/06/11/2025-10814/unleashing-american-drone-dominance';
  us := 'https://www.federalregister.gov/documents/2025/06/11/2025-10814/unleashing-american-drone-dominance';

  SELECT id INTO m_executive_order_14307
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14307'
   LIMIT 1;

  IF m_executive_order_14307 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14307',
       'Unleashing American Drone Dominance',
       'Unleashing American Drone Dominance',
       'Signed 2025-06-06 and published at 90 FR 24727 on 2025-06-11. Ordered faster rules for routine drone flights beyond visual line of sight and a pilot program for electric vertical takeoff aircraft.',
       NULL, TIMESTAMPTZ '2025-06-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14307", "frCitation": "90 FR 24727", "frDocumentNumber": "2025-10814"}'::jsonb)
    RETURNING id INTO m_executive_order_14307;
  END IF;

  IF m_executive_order_14307 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14307 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14307, 'tech_innovation', 80, true, 'yea_supports',
         'Section 3 sets a policy of accelerating integration of UAS into the national airspace. Section 4 directs a proposed rule enabling routine BVLOS operations. Section 6 establishes the eVTOL Integration Pilot Program.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14307 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14307, 'gov_regulation', 60, false, 'yea_supports',
         'Section 4(b) directs identification of regulatory barriers to BVLOS implementation. Section 4(c) directs AI tools to expedite review of UAS waiver applications.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14307 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14307, 'strong_defense', 50, false, 'yea_supports',
         'Section 9 directs prioritization of drones compliant with section 848 and made by United States companies, and streamlined approvals for UAS training airspace.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14307 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14307, 'econ_trade', 45, false, 'yea_supports',
         'Section 8 directs review and amendment of export control regulations to enable export of American-made civil unmanned aircraft systems.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14307 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14307, 'china_policy', 40, false, 'yea_supports',
         'Section 7 directs publication of a Covered Foreign Entity List and Commerce actions to secure the drone supply chain against foreign control or exploitation.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14307, 'trump', 'issued', true, TIMESTAMPTZ '2025-06-06T00:00:00Z', u,
       'Signed Executive Order 14307 on 2025-06-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14307 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-06-11T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14307 document record, 90 FR 24727',
             'https://www.federalregister.gov/documents/2025/06/11/2025-10814/unleashing-american-drone-dominance',
             'Signed 2025-06-06 and published 2025-06-11 at 90 FR 24727. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-06-11T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 31. Executive Order 14308 - Empowering Commonsense Wildfire Prevention and Response
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/06/18/2025-11358/empowering-commonsense-wildfire-prevention-and-response';
  us := 'https://www.federalregister.gov/documents/2025/06/18/2025-11358/empowering-commonsense-wildfire-prevention-and-response';

  SELECT id INTO m_executive_order_14308
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14308'
   LIMIT 1;

  IF m_executive_order_14308 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14308',
       'Empowering Commonsense Wildfire Prevention and Response',
       'Empowering Commonsense Wildfire Prevention and Response',
       'Signed 2025-06-12 and published at 90 FR 26175 on 2025-06-18. Ordered consolidation of federal wildland fire programs and steps to improve wildfire prevention, mitigation, and response.',
       NULL, TIMESTAMPTZ '2025-06-12T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14308", "frCitation": "90 FR 26175", "frDocumentNumber": "2025-11358"}'::jsonb)
    RETURNING id INTO m_executive_order_14308;
  END IF;

  IF m_executive_order_14308 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14308 AND issue_key = 'disaster_resilience') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14308, 'disaster_resilience', 85, true, 'yea_supports',
         'Section 1 cites the January 2025 Los Angeles wildfires. Section 2 directs consolidation of Interior and Agriculture wildland fire programs. Section 3 directs partnerships and a technology roadmap for wildfire response.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14308 AND issue_key = 'states_federal_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14308, 'states_federal_power', 50, false, 'yea_supports',
         'Section 3(a) directs partnerships and measures that empower Federal, State, local, tribal, and community-driven land management and incentivize prevention at the State and local levels.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14308 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14308, 'gov_regulation', 50, false, 'yea_supports',
         'Section 4 directs consideration of modifying rules that impede prescribed fires and fire retardant. Section 5(b) directs identification of rules that impede wildfire prevention, detection, or response.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14308 AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14308, 'lands_energy', 35, false, 'yea_supports',
         'Section 4(c) directs consideration of innovative uses of woody biomass and forest products to reduce fuel loads. Section 4(d) includes vegetation management and removal of forest-hazardous fuels along transmission lines.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14308 AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14308, 'tech_innovation', 35, false, 'yea_supports',
         'Section 3(b)(i) directs a technology roadmap including artificial intelligence, data sharing, and modeling. Section 5(a) directs declassification of historical satellite datasets.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14308 AND issue_key = 'tribal_consultation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14308, 'tribal_consultation', 30, false, 'yea_supports',
         'Section 3(a)(i) includes tribal and community-driven land management among partnerships to expand.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14308, 'trump', 'issued', true, TIMESTAMPTZ '2025-06-12T00:00:00Z', u,
       'Signed Executive Order 14308 on 2025-06-12. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14308 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-06-18T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14308 document record, 90 FR 26175',
             'https://www.federalregister.gov/documents/2025/06/18/2025-11358/empowering-commonsense-wildfire-prevention-and-response',
             'Signed 2025-06-12 and published 2025-06-18 at 90 FR 26175. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-06-18T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 32. Executive Order 14309 - Implementing the General Terms of the United States of America-United Kingdom Economic Prosperity Deal
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/06/23/2025-11473/implementing-the-general-terms-of-the-united-states-of-america-united-kingdom-economic-prosperity';
  us := 'https://www.federalregister.gov/documents/2025/06/23/2025-11473/implementing-the-general-terms-of-the-united-states-of-america-united-kingdom-economic-prosperity';

  SELECT id INTO m_executive_order_14309
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14309'
   LIMIT 1;

  IF m_executive_order_14309 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14309',
       'Implementing the General Terms of the United States of America-United Kingdom Economic Prosperity Deal',
       'Implementing the General Terms of the United States of America-United Kingdom Economic Prosperity Deal',
       'Signed 2025-06-16 and published at 90 FR 26419 on 2025-06-23. Implemented terms of the United States and United Kingdom trade deal, including lower auto tariffs within a quota and tariff-free treatment for certain aerospace products.',
       NULL, TIMESTAMPTZ '2025-06-16T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14309", "frCitation": "90 FR 26419", "frDocumentNumber": "2025-11473"}'::jsonb)
    RETURNING id INTO m_executive_order_14309;
  END IF;

  IF m_executive_order_14309 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14309 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14309, 'econ_trade', 80, true, 'yea_supports',
         'Section 1 describes the General Terms of the Economic Prosperity Deal. Section 2 establishes a quota of 100,000 UK automobiles at a combined 10 percent tariff. Section 3 removes listed tariffs on UK civil aircraft products.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14309 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14309, 'tariffs_prices', 60, false, 'yea_supports',
         'Section 2 reduces the tariff on UK automobiles within the quota from 25 percent to a combined 10 percent, and sets a 10 percent tariff on specified UK auto parts. Section 3 ends listed tariffs on covered aerospace products.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14309 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14309, 'rural_ag', 45, false, 'yea_supports',
         'Section 1 says the deal includes billions of dollars of increased market access for American exports, especially for beef, ethanol, and certain other American agricultural exports.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14309 AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14309, 'tariffs_authority', 40, false, 'yea_opposes',
         'The order cites the International Emergency Economic Powers Act and section 232 and directs modifications to the Harmonized Tariff Schedule.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14309 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14309, 'strong_defense', 35, false, 'yea_supports',
         'Section 1 cites United Kingdom commitments on security of steel and aluminum supply chains and tariff-free bilateral trade in certain aerospace products.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14309, 'trump', 'issued', true, TIMESTAMPTZ '2025-06-16T00:00:00Z', u,
       'Signed Executive Order 14309 on 2025-06-16. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14309 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-06-23T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14309 document record, 90 FR 26419',
             'https://www.federalregister.gov/documents/2025/06/23/2025-11473/implementing-the-general-terms-of-the-united-states-of-america-united-kingdom-economic-prosperity',
             'Signed 2025-06-16 and published 2025-06-23 at 90 FR 26419. The register''s disposition record for this document reads: ''See: Proc. 9704, March 8, 2018; Proc. 9705, March 8, 2018; Proc. 9888, May 17, 2019; Proc. 10908, March 26, 2025; EO 14257, April 2, 2025; Notice of March 24, 2026 (91 FR 15517)''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-06-23T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 33. Executive Order 14310 - Further Extending the TikTok Enforcement Delay
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/06/24/2025-11682/further-extending-the-tiktok-enforcement-delay';
  us := 'https://www.federalregister.gov/documents/2025/06/24/2025-11682/further-extending-the-tiktok-enforcement-delay';

  SELECT id INTO m_executive_order_14310
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14310'
   LIMIT 1;

  IF m_executive_order_14310 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14310',
       'Further Extending the TikTok Enforcement Delay',
       'Further Extending the TikTok Enforcement Delay',
       'Signed 2025-06-19 and published at 90 FR 26913 on 2025-06-24. Extended the delay in enforcing the foreign-adversary applications law against TikTok until September 17, 2025, and barred penalties for earlier noncompliance.',
       NULL, TIMESTAMPTZ '2025-06-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14310", "frCitation": "90 FR 26913", "frDocumentNumber": "2025-11682"}'::jsonb)
    RETURNING id INTO m_executive_order_14310;
  END IF;

  IF m_executive_order_14310 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14310 AND issue_key = 'tiktok_ban') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14310, 'tiktok_ban', 85, true, 'yea_opposes',
         'Section 1 further extends the enforcement delay until September 17, 2025, and directs the Department of Justice to take no action to enforce the Act or impose penalties for noncompliance during that period or earlier periods.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14310 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14310, 'china_policy', 50, false, 'yea_opposes',
         'Section 1 continues the delay in enforcing the Protecting Americans from Foreign Adversary Controlled Applications Act.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14310 AND issue_key = 'checks_balances') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14310, 'checks_balances', 35, false, 'yea_supports',
         'Section 1(d) says attempted enforcement by the States or private parties represents an encroachment on the powers of the Executive, and directs the Attorney General to preserve the Executive''s exclusive authority.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14310, 'trump', 'issued', true, TIMESTAMPTZ '2025-06-19T00:00:00Z', u,
       'Signed Executive Order 14310 on 2025-06-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14310 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-06-24T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14310 document record, 90 FR 26913',
             'https://www.federalregister.gov/documents/2025/06/24/2025-11682/further-extending-the-tiktok-enforcement-delay',
             'Signed 2025-06-19 and published 2025-06-24 at 90 FR 26913. The register''s disposition record for this document reads: ''See: EO 14166, January 20, 2025; EO 14258, April 4, 2025; EO 14350, September 16, 2025; EO 14352, September 25, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-06-24T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 34. Executive Order 14311 - Establishing a White House Office for Special Peace Missions
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/07/03/2025-12505/establishing-a-white-house-office-for-special-peace-missions';
  us := 'https://www.federalregister.gov/documents/2025/07/03/2025-12505/establishing-a-white-house-office-for-special-peace-missions';

  SELECT id INTO m_executive_order_14311
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14311'
   LIMIT 1;

  IF m_executive_order_14311 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14311',
       'Establishing a White House Office for Special Peace Missions',
       'Establishing a White House Office for Special Peace Missions',
       'Signed 2025-06-30 and published at 90 FR 29393 on 2025-07-03. Established a White House Office for Special Peace Missions, led by a special envoy, to advance efforts to end ongoing conflicts abroad.',
       NULL, TIMESTAMPTZ '2025-06-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14311", "frCitation": "90 FR 29393", "frDocumentNumber": "2025-12505"}'::jsonb)
    RETURNING id INTO m_executive_order_14311;
  END IF;

  IF m_executive_order_14311 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14311 AND issue_key = 'restraint') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14311, 'restraint', 70, true, 'yea_supports',
         'Section 1 establishes the Office for Special Peace Missions to assist in bringing about the end of conflict and strife around the world, headed by a Special Envoy for Peace Missions who shall advance efforts aimed at ending ongoing conflicts abroad.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14311 AND issue_key = 'no_new_wars') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14311, 'no_new_wars', 55, false, 'yea_supports',
         'Section 1 says the Special Envoy shall advance efforts aimed at ending ongoing conflicts abroad, in coordination with State, Defense, and other agencies.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14311 AND issue_key = 'america_first_fp') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14311, 'america_first_fp', 35, false, 'yea_supports',
         'Section 1 places the office within the White House Office and directs coordination with the Department of State, the Department of Defense, and other agencies.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14311, 'trump', 'issued', true, TIMESTAMPTZ '2025-06-30T00:00:00Z', u,
       'Signed Executive Order 14311 on 2025-06-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14311 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-07-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14311 document record, 90 FR 29393',
             'https://www.federalregister.gov/documents/2025/07/03/2025-12505/establishing-a-white-house-office-for-special-peace-missions',
             'Signed 2025-06-30 and published 2025-07-03 at 90 FR 29393. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-07-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 35. Executive Order 14312 - Providing for the Revocation of Syria Sanctions
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/07/03/2025-12506/providing-for-the-revocation-of-syria-sanctions';
  us := 'https://www.federalregister.gov/documents/2025/07/03/2025-12506/providing-for-the-revocation-of-syria-sanctions';

  SELECT id INTO m_executive_order_14312
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14312'
   LIMIT 1;

  IF m_executive_order_14312 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14312',
       'Providing for the Revocation of Syria Sanctions',
       'Providing for the Revocation of Syria Sanctions',
       'Signed 2025-06-30 and published at 90 FR 29395 on 2025-07-03. Ended the national emergency on Syria and revoked six earlier Syria sanctions orders, while keeping sanctions on Assad-era abusers, captagon traffickers, and terrorists.',
       NULL, TIMESTAMPTZ '2025-06-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14312", "frCitation": "90 FR 29395", "frDocumentNumber": "2025-12506"}'::jsonb)
    RETURNING id INTO m_executive_order_14312;
  END IF;

  IF m_executive_order_14312 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14312 AND issue_key = 'restraint') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14312, 'restraint', 75, true, 'yea_supports',
         'Section 3 terminates the national emergency declared in Executive Order 13338 and revokes that order and five others effective July 1, 2025. Section 4 expands Executive Order 13894 to cover former Assad regime officials and captagon trafficking.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14312 AND issue_key = 'america_first_fp') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14312, 'america_first_fp', 50, false, 'yea_supports',
         'Section 1 says the United States is committed to supporting a Syria that is stable, unified, and at peace with itself and its neighbors, and that does not offer a safe haven for terrorist organizations.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14312 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14312, 'econ_trade', 45, false, 'yea_supports',
         'Section 2 directs the issuance of waivers that permit the relaxation of export controls and other restrictions on Syria.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14312 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14312, 'tough_on_crime', 35, false, 'yea_supports',
         'Section 4 finds that additional steps are needed for accountability for perpetrators of war crimes, human rights violations, and narcotics trafficking, and expands blocking sanctions.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14312, 'trump', 'issued', true, TIMESTAMPTZ '2025-06-30T00:00:00Z', u,
       'Signed Executive Order 14312 on 2025-06-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14312 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-07-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14312 document record, 90 FR 29395',
             'https://www.federalregister.gov/documents/2025/07/03/2025-12506/providing-for-the-revocation-of-syria-sanctions',
             'Signed 2025-06-30 and published 2025-07-03 at 90 FR 29395. The register''s disposition record for this document reads: ''Revokes: EO 13338, May 11, 2004; EO 13399, April 25, 2006; EO 13460, February 13, 2008; EO 13572, April 29, 2011; EO 13573, May 18, 2011; EO 13582, August 17, 2011 Amends: EO 13606, April 22, 2012; EO 13894, October 14, 2019 See: EO 13224, September 23, 2001; Notice of September 30, 2025; Notice of September 30, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-07-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 36. Executive Order 14313 - Establishing the President's Make America Beautiful Again Commission
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/07/09/2025-12774/establishing-the-presidents-make-america-beautiful-again-commission';
  us := 'https://www.federalregister.gov/documents/2025/07/09/2025-12774/establishing-the-presidents-make-america-beautiful-again-commission';

  SELECT id INTO m_executive_order_14313
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14313'
   LIMIT 1;

  IF m_executive_order_14313 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14313',
       'Establishing the President''s Make America Beautiful Again Commission',
       'Establishing the President''s Make America Beautiful Again Commission',
       'Signed 2025-07-03 and published at 90 FR 30197 on 2025-07-09. Established the President''s Make America Beautiful Again Commission to advise on conserving national parks and natural resources and recovering fish and wildlife.',
       NULL, TIMESTAMPTZ '2025-07-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14313", "frCitation": "90 FR 30197", "frDocumentNumber": "2025-12774"}'::jsonb)
    RETURNING id INTO m_executive_order_14313;
  END IF;

  IF m_executive_order_14313 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14313 AND issue_key = 'lands_preserve') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14313, 'lands_preserve', 75, true, 'yea_supports',
         'Section 1 says the Administration will prioritize conserving national parks and outdoor recreation areas. Section 3 establishes the Commission. Section 4 directs recommendations on conservation and recovery of fish and wildlife.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14313 AND issue_key = 'water') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14313, 'water', 50, false, 'yea_supports',
         'Section 4(d) directs recommending solutions to expand access to clean drinking water and restore aquatic ecosystems to improve water quality and availability.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14313 AND issue_key = 'travel_tourism') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14313, 'travel_tourism', 45, false, 'yea_supports',
         'Section 2(b) directs expanded access to public lands and waters for recreation, hunting, and fishing. Section 4(e) directs policies to expand access while promoting outdoor recreation.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14313 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14313, 'gov_regulation', 35, false, 'yea_supports',
         'Section 2(d) directs cutting bureaucratic delays that hinder effective environmental management. Section 4(c) directs policies to recover fish and wildlife through collaboration rather than regulation.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14313, 'trump', 'issued', true, TIMESTAMPTZ '2025-07-03T00:00:00Z', u,
       'Signed Executive Order 14313 on 2025-07-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14313 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-07-09T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14313 document record, 90 FR 30197',
             'https://www.federalregister.gov/documents/2025/07/09/2025-12774/establishing-the-presidents-make-america-beautiful-again-commission',
             'Signed 2025-07-03 and published 2025-07-09 at 90 FR 30197. The register''s disposition record for this document reads: ''See: EO 14430, September 17, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-07-09T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 37. Executive Order 14314 - Making America Beautiful Again by Improving Our National Parks
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/07/09/2025-12775/making-america-beautiful-again-by-improving-our-national-parks';
  us := 'https://www.federalregister.gov/documents/2025/07/09/2025-12775/making-america-beautiful-again-by-improving-our-national-parks';

  SELECT id INTO m_executive_order_14314
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14314'
   LIMIT 1;

  IF m_executive_order_14314 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14314',
       'Making America Beautiful Again by Improving Our National Parks',
       'Making America Beautiful Again by Improving Our National Parks',
       'Signed 2025-07-03 and published at 90 FR 30201 on 2025-07-09. Directed higher park fees for foreign visitors, with the added revenue used to improve park infrastructure, and action on the maintenance backlog.',
       NULL, TIMESTAMPTZ '2025-07-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14314", "frCitation": "90 FR 30201", "frDocumentNumber": "2025-12775"}'::jsonb)
    RETURNING id INTO m_executive_order_14314;
  END IF;

  IF m_executive_order_14314 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14314 AND issue_key = 'lands_preserve') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14314, 'lands_preserve', 75, true, 'yea_supports',
         'Section 2(a) directs a strategy to increase entrance and recreation pass fees for nonresidents. Section 2(b) directs use of increased fee revenue to improve infrastructure. Section 2(e) directs review of the maintenance backlog and implementation of the Legacy Restoration Fund.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14314 AND issue_key = 'travel_tourism') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14314, 'travel_tourism', 55, false, 'yea_supports',
         'Section 2(d) directs work to encourage international tourism to America''s national parks and outdoor recreation areas, especially underutilized areas.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14314 AND issue_key = 'infrastructure') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14314, 'infrastructure', 50, false, 'yea_supports',
         'Section 2(e) directs investment in the infrastructure of national parks and increased visitor capacity.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14314 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14314, 'gov_regulation', 40, false, 'yea_supports',
         'Section 2(f) directs review of recreational access rules and steps to rescind any that unnecessarily restrict recreation in national parks.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14314, 'trump', 'issued', true, TIMESTAMPTZ '2025-07-03T00:00:00Z', u,
       'Signed Executive Order 14314 on 2025-07-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14314 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-07-09T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14314 document record, 90 FR 30201',
             'https://www.federalregister.gov/documents/2025/07/09/2025-12775/making-america-beautiful-again-by-improving-our-national-parks',
             'Signed 2025-07-03 and published 2025-07-09 at 90 FR 30201. The register''s disposition record for this document reads: ''Revokes: Memo. of January 12, 2017''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-07-09T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 38. Executive Order 14316 - Extending the Modification of the Reciprocal Tariff Rates
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/07/10/2025-12962/extending-the-modification-of-the-reciprocal-tariff-rates';
  us := 'https://www.federalregister.gov/documents/2025/07/10/2025-12962/extending-the-modification-of-the-reciprocal-tariff-rates';

  SELECT id INTO m_executive_order_14316
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14316'
   LIMIT 1;

  IF m_executive_order_14316 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14316',
       'Extending the Modification of the Reciprocal Tariff Rates',
       'Extending the Modification of the Reciprocal Tariff Rates',
       'Signed 2025-07-07 and published at 90 FR 30823 on 2025-07-10. Extended until August 1, 2025, the suspension of higher country-specific reciprocal tariff rates for trading partners other than China.',
       NULL, TIMESTAMPTZ '2025-07-07T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14316", "frCitation": "90 FR 30823", "frDocumentNumber": "2025-12962"}'::jsonb)
    RETURNING id INTO m_executive_order_14316;
  END IF;

  IF m_executive_order_14316 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14316 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14316, 'econ_trade', 70, true, 'yea_supports',
         'Section 1 extends the suspension effectuated by Executive Order 14266 until August 1, 2025, citing discussions with trading partners. Section 2 suspends the listed headings until that date.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14316 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14316, 'tariffs_prices', 55, false, 'yea_supports',
         'Section 1 describes the suspension of country-specific rates in favor of a 10 percent rate, and extends that suspension.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14316 AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14316, 'tariffs_authority', 45, false, 'yea_opposes',
         'The order cites the International Emergency Economic Powers Act and modifies the Harmonized Tariff Schedule.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14316 AND issue_key = 'tariffs_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14316, 'tariffs_growth', 40, false, 'yea_opposes',
         'Section 1 extends the suspension of the additional country-specific ad valorem rates until August 1, 2025.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14316, 'trump', 'issued', true, TIMESTAMPTZ '2025-07-07T00:00:00Z', u,
       'Signed Executive Order 14316 on 2025-07-07. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14316 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-07-10T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14316 document record, 90 FR 30823',
             'https://www.federalregister.gov/documents/2025/07/10/2025-12962/extending-the-modification-of-the-reciprocal-tariff-rates',
             'Signed 2025-07-07 and published 2025-07-10 at 90 FR 30823. The register''s disposition record for this document reads: ''See: EO 14257, April 2, 2025; EO 14266, April 9, 2025; EO 14298, May 12, 2025; Notice of March 24, 2026 (91 FR 15517)''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-07-10T00:00:00Z');
    END IF;
  END IF;
END $$
