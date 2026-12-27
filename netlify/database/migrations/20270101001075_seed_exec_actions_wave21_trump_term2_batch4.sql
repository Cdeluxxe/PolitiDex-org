-- -----------------------------------------------------------------------------
-- Executive Enactment Record - wave 21: Trump-only record completion, batch 4.
--    Thirty-eight second-term executive orders of President Donald J. Trump not
--    previously on file, from Executive Order 14223 through Executive Order 14269.
-- -----------------------------------------------------------------------------
-- Rolls forward from the seed waves already on main, through wave 20. Changes NO schema and edits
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
-- Executive Order 14237 carries a rescinded standing row because the register
-- records that Executive Order 14244 revoked it. Executive Order 14256 carries a
-- superseded standing row because the register records that Executive Order 14324
-- superseded it in part.
--
-- Issue rows are guarded by NOT EXISTS on (measure_id, issue_key), as in waves
-- 15 and 16, because the unique index was widened to include support_meaning.
--
-- APPEND-ONLY
-- No UPDATE, no DELETE, no ALTER.
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  m_executive_order_14223                  integer;
  m_executive_order_14225                  integer;
  m_executive_order_14226                  integer;
  m_executive_order_14227                  integer;
  m_executive_order_14229                  integer;
  m_executive_order_14230                  integer;
  m_executive_order_14231                  integer;
  m_executive_order_14232                  integer;
  m_executive_order_14234                  integer;
  m_executive_order_14235                  integer;
  m_executive_order_14236                  integer;
  m_executive_order_14237                  integer;
  m_executive_order_14238                  integer;
  m_executive_order_14239                  integer;
  m_executive_order_14240                  integer;
  m_executive_order_14241                  integer;
  m_executive_order_14243                  integer;
  m_executive_order_14244                  integer;
  m_executive_order_14246                  integer;
  m_executive_order_14247                  integer;
  m_executive_order_14249                  integer;
  m_executive_order_14250                  integer;
  m_executive_order_14251                  integer;
  m_executive_order_14252                  integer;
  m_executive_order_14253                  integer;
  m_executive_order_14254                  integer;
  m_executive_order_14255                  integer;
  m_executive_order_14256                  integer;
  m_executive_order_14258                  integer;
  m_executive_order_14259                  integer;
  m_executive_order_14262                  integer;
  m_executive_order_14263                  integer;
  m_executive_order_14264                  integer;
  m_executive_order_14265                  integer;
  m_executive_order_14266                  integer;
  m_executive_order_14267                  integer;
  m_executive_order_14268                  integer;
  m_executive_order_14269                  integer;
  pos            integer;
  u              text;
  us             text;
BEGIN

  -- -----------------------------------------------------------------------------
  -- 1. Executive Order 14223 - Addressing the Threat to National Security From Imports of Timber, Lumber, and Their Derivative Products
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/03/06/2025-03693/addressing-the-threat-to-national-security-from-imports-of-timber-lumber-and-their-derivative';
  us := 'https://www.federalregister.gov/documents/2025/03/06/2025-03693/addressing-the-threat-to-national-security-from-imports-of-timber-lumber-and-their-derivative';

  SELECT id INTO m_executive_order_14223
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14223'
   LIMIT 1;

  IF m_executive_order_14223 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14223',
       'Addressing the Threat to National Security From Imports of Timber, Lumber, and Their Derivative Products',
       'Addressing the Threat to National Security From Imports of Timber, Lumber, and Their Derivative Products',
       'Signed 2025-03-01 and published at 90 FR 11359 on 2025-03-06. Opened a national-security investigation of timber, lumber and wood-product imports under the trade expansion statute, including whether tariffs or quotas are necessary.',
       NULL, TIMESTAMPTZ '2025-03-01T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14223", "frCitation": "90 FR 11359", "frDocumentNumber": "2025-03693"}'::jsonb)
    RETURNING id INTO m_executive_order_14223;
  END IF;

  IF m_executive_order_14223 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14223 AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14223, 'tariffs_authority', 80, true, 'yea_supports',
         'Section 2 directs the Secretary of Commerce to investigate the national security effects of imports of timber, lumber, and their derivative products. Section 2(b)(vi) asks whether additional measures, including tariffs or quotas, are necessary.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14223 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14223, 'strong_defense', 65, false, 'yea_supports',
         'Section 1 says wood products are a key input used by the military, which spends over 10 billion dollars each year on construction, and that procurement depends on a robust domestic lumber industry.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14223 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14223, 'econ_trade', 60, false, 'yea_supports',
         'Section 1 says imported timber, lumber, and derivative products are being dumped onto the United States market and cites unfair subsidies and foreign government support.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14223 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14223, 'permitting_reform', 40, false, 'yea_supports',
         'Section 3(b)(iii) requires policy recommendations for strengthening the timber and lumber supply chain through strategic investments and permitting reforms.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14223 AND issue_key = 'housing_build') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14223, 'housing_build', 35, false, 'yea_supports',
         'Section 1 says the wood products industry plays a vital role in downstream civilian industries, including construction.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14223, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-01T00:00:00Z', u,
       'Signed Executive Order 14223 on 2025-03-01. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14223 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-06T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14223 document record, 90 FR 11359',
             'https://www.federalregister.gov/documents/2025/03/06/2025-03693/addressing-the-threat-to-national-security-from-imports-of-timber-lumber-and-their-derivative',
             'Signed 2025-03-01 and published 2025-03-06 at 90 FR 11359. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-03-06T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 2. Executive Order 14225 - Immediate Expansion of American Timber Production
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/03/06/2025-03695/immediate-expansion-of-american-timber-production';
  us := 'https://www.federalregister.gov/documents/2025/03/06/2025-03695/immediate-expansion-of-american-timber-production';

  SELECT id INTO m_executive_order_14225
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14225'
   LIMIT 1;

  IF m_executive_order_14225 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14225',
       'Immediate Expansion of American Timber Production',
       'Immediate Expansion of American Timber Production',
       'Signed 2025-03-01 and published at 90 FR 11365 on 2025-03-06. Directed faster timber sales and forest management on federal lands, including a four-year target for timber offered from Bureau of Land Management and Forest Service lands.',
       NULL, TIMESTAMPTZ '2025-03-01T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14225", "frCitation": "90 FR 11365", "frDocumentNumber": "2025-03695"}'::jsonb)
    RETURNING id INTO m_executive_order_14225;
  END IF;

  IF m_executive_order_14225 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14225 AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14225, 'lands_energy', 85, true, 'yea_supports',
         'Section 2(c) requires a plan setting a target for the annual amount of timber offered for sale over the next four years from federal lands managed by the BLM and the USFS. Section 2(a) calls for guidance to increase timber production.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14225 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14225, 'permitting_reform', 75, false, 'yea_supports',
         'Section 3 directs agencies to eliminate undue delays in permitting related to timber production. Section 2(e) and 2(f) direct consideration of categorical exclusions under the National Environmental Policy Act.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14225 AND issue_key = 'disaster_resilience') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14225, 'disaster_resilience', 60, false, 'yea_supports',
         'Section 1 says forest management and wildfire risk reduction projects can save American lives and communities, and says onerous federal policies contributed to wildfire disasters.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14225 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14225, 'rural_ag', 50, false, 'yea_supports',
         'Section 1 says timber production is critical to the nation''s well-being and that reliance on imported lumber exported jobs and prosperity.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14225 AND issue_key = 'housing_build') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14225, 'housing_build', 40, false, 'yea_supports',
         'Section 1 says the inability to fully use the domestic timber supply increased the cost of construction and energy.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14225 AND issue_key = 'tribal_consultation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14225, 'tribal_consultation', 35, false, 'yea_supports',
         'Section 2(a) lists agreements or contracts with Indian tribes under the Tribal Forest Protection Act as tools to facilitate increased timber production.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14225, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-01T00:00:00Z', u,
       'Signed Executive Order 14225 on 2025-03-01. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14225 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-06T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14225 document record, 90 FR 11365',
             'https://www.federalregister.gov/documents/2025/03/06/2025-03695/immediate-expansion-of-american-timber-production',
             'Signed 2025-03-01 and published 2025-03-06 at 90 FR 11365. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-03-06T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 3. Executive Order 14226 - Amendment to Duties To Address the Flow of Illicit Drugs Across Our Northern Border
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/03/06/2025-03728/amendment-to-duties-to-address-the-flow-of-illicit-drugs-across-our-northern-border';
  us := 'https://www.federalregister.gov/documents/2025/03/06/2025-03728/amendment-to-duties-to-address-the-flow-of-illicit-drugs-across-our-northern-border';

  SELECT id INTO m_executive_order_14226
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14226'
   LIMIT 1;

  IF m_executive_order_14226 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14226',
       'Amendment to Duties To Address the Flow of Illicit Drugs Across Our Northern Border',
       'Amendment to Duties To Address the Flow of Illicit Drugs Across Our Northern Border',
       'Signed 2025-03-02 and published at 90 FR 11369 on 2025-03-06. Kept duty-free treatment for low-value Canadian shipments in place until the Commerce Secretary confirms systems can collect the northern border duties.',
       NULL, TIMESTAMPTZ '2025-03-02T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14226", "frCitation": "90 FR 11369", "frDocumentNumber": "2025-03728"}'::jsonb)
    RETURNING id INTO m_executive_order_14226;
  END IF;

  IF m_executive_order_14226 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14226 AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14226, 'tariffs_authority', 70, true, 'yea_supports',
         'Section 1 revises section 2(h) of Executive Order 14193 so duty-free de minimis treatment remains available until the Secretary of Commerce notifies the President that adequate systems are in place to collect the tariff revenue.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14226 AND issue_key = 'immig_fentanyl') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14226, 'immig_fentanyl', 60, false, 'yea_supports',
         'The order amends Executive Order 14193, Imposing Duties To Address the Flow of Illicit Drugs Across Our Northern Border, as amended by Executive Order 14197.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14226 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14226, 'border_security', 50, false, 'yea_supports',
         'Section 1 ties the timing of ending duty-free de minimis treatment to the ability to collect the duties imposed under the northern border order.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14226 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14226, 'econ_trade', 45, false, 'yea_supports',
         'Section 1 provides that duty-free de minimis treatment ceases once adequate systems are in place to process and collect the applicable tariff revenue.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14226, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-02T00:00:00Z', u,
       'Signed Executive Order 14226 on 2025-03-02. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14226 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-06T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14226 document record, 90 FR 11369',
             'https://www.federalregister.gov/documents/2025/03/06/2025-03728/amendment-to-duties-to-address-the-flow-of-illicit-drugs-across-our-northern-border',
             'Signed 2025-03-02 and published 2025-03-06 at 90 FR 11369. The register''s disposition record for this document reads: ''See: EO 14197, February 3, 2025; EO 14289, April 29, 2025; EO 14324, July 30, 2025 Amends: EO 14193, February 1, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-03-06T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 4. Executive Order 14227 - Amendment to Duties To Address the Situation at Our Southern Border
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/03/06/2025-03729/amendment-to-duties-to-address-the-situation-at-our-southern-border';
  us := 'https://www.federalregister.gov/documents/2025/03/06/2025-03729/amendment-to-duties-to-address-the-situation-at-our-southern-border';

  SELECT id INTO m_executive_order_14227
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14227'
   LIMIT 1;

  IF m_executive_order_14227 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14227',
       'Amendment to Duties To Address the Situation at Our Southern Border',
       'Amendment to Duties To Address the Situation at Our Southern Border',
       'Signed 2025-03-02 and published at 90 FR 11371 on 2025-03-06. Kept duty-free treatment for low-value Mexican shipments in place until the Commerce Secretary confirms systems can collect the southern border duties.',
       NULL, TIMESTAMPTZ '2025-03-02T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14227", "frCitation": "90 FR 11371", "frDocumentNumber": "2025-03729"}'::jsonb)
    RETURNING id INTO m_executive_order_14227;
  END IF;

  IF m_executive_order_14227 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14227 AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14227, 'tariffs_authority', 70, true, 'yea_supports',
         'Section 1 revises section 2(g) of Executive Order 14194 so duty-free de minimis treatment remains available until the Secretary of Commerce notifies the President that adequate systems are in place to collect the tariff revenue.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14227 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14227, 'border_security', 60, false, 'yea_supports',
         'The order amends Executive Order 14194, Imposing Duties to Address the Situation at Our Southern Border, as amended by Executive Order 14198.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14227 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14227, 'econ_trade', 45, false, 'yea_supports',
         'Section 1 provides that duty-free de minimis treatment ceases once adequate systems are in place to process and collect the applicable tariff revenue.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14227, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-02T00:00:00Z', u,
       'Signed Executive Order 14227 on 2025-03-02. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14227 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-06T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14227 document record, 90 FR 11371',
             'https://www.federalregister.gov/documents/2025/03/06/2025-03729/amendment-to-duties-to-address-the-situation-at-our-southern-border',
             'Signed 2025-03-02 and published 2025-03-06 at 90 FR 11371. The register''s disposition record for this document reads: ''See: EO 14198, February 3, 2025; EO 14257, April 2, 2025; EO 14289, April 29, 2025; EO 14324, July 30, 2025 Amends: EO 14194, February 1, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-03-06T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 5. Executive Order 14229 - Honoring Jocelyn Nungaray
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/03/10/2025-03869/honoring-jocelyn-nungaray';
  us := 'https://www.federalregister.gov/documents/2025/03/10/2025-03869/honoring-jocelyn-nungaray';

  SELECT id INTO m_executive_order_14229
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14229'
   LIMIT 1;

  IF m_executive_order_14229 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14229',
       'Honoring Jocelyn Nungaray',
       'Honoring Jocelyn Nungaray',
       'Signed 2025-03-04 and published at 90 FR 11585 on 2025-03-10. Renamed a national wildlife refuge for Jocelyn Nungaray and tied her murder to the prior administration''s border policies.',
       NULL, TIMESTAMPTZ '2025-03-04T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14229", "frCitation": "90 FR 11585", "frDocumentNumber": "2025-03869"}'::jsonb)
    RETURNING id INTO m_executive_order_14229;
  END IF;

  IF m_executive_order_14229 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14229 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14229, 'border_security', 70, true, 'yea_supports',
         'Section 1 says open-border policies are responsible for murders of American citizens and describes the two men charged with her murder as released into the United States after being apprehended near the border. Section 2 renames the refuge.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14229 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14229, 'tough_on_crime', 55, false, 'yea_supports',
         'Section 1 describes the murder of Jocelyn Nungaray and says two alleged Tren de Aragua gang members have been charged with her murder.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14229 AND issue_key = 'america_first') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14229, 'america_first', 35, false, 'yea_supports',
         'Section 1 refers to the refuge as a scenic area along the Gulf of America near Jocelyn''s home in Texas.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14229, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-04T00:00:00Z', u,
       'Signed Executive Order 14229 on 2025-03-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14229 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-10T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14229 document record, 90 FR 11585',
             'https://www.federalregister.gov/documents/2025/03/10/2025-03869/honoring-jocelyn-nungaray',
             'Signed 2025-03-04 and published 2025-03-10 at 90 FR 11585. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-03-10T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 6. Executive Order 14230 - Addressing Risks From Perkins Coie LLP
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/03/11/2025-03989/addressing-risks-from-perkins-coie-llp';
  us := 'https://www.federalregister.gov/documents/2025/03/11/2025-03989/addressing-risks-from-perkins-coie-llp';

  SELECT id INTO m_executive_order_14230
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14230'
   LIMIT 1;

  IF m_executive_order_14230 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14230',
       'Addressing Risks From Perkins Coie LLP',
       'Addressing Risks From Perkins Coie LLP',
       'Signed 2025-03-06 and published at 90 FR 11781 on 2025-03-11. Suspended security clearances and moved to end federal contracts and benefits for Perkins Coie, citing the firm''s race-based hiring quotas, and ordered a review of large law firms for race and sex discrimination.',
       NULL, TIMESTAMPTZ '2025-03-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14230", "frCitation": "90 FR 11781", "frDocumentNumber": "2025-03989"}'::jsonb)
    RETURNING id INTO m_executive_order_14230;
  END IF;

  IF m_executive_order_14230 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14230 AND issue_key = 'end_dei') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14230, 'end_dei', 85, true, 'yea_supports',
         'Section 1 cites Perkins Coie''s hiring and promotion quotas. Section 2 suspends clearances. Section 3 directs review and termination of contracts. Section 4 directs the EEOC and Attorney General to review large law firms for compliance with nondiscrimination laws.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14230 AND issue_key = 'election_integrity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14230, 'election_integrity', 65, false, 'yea_supports',
         'Section 1 says Perkins Coie hired Fusion GPS, which manufactured a false dossier, and worked to judicially overturn election laws.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14230 AND issue_key = 'voter_id') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14230, 'voter_id', 50, false, 'yea_supports',
         'Section 1 says Perkins Coie worked to judicially overturn election laws, including those requiring voter identification.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14230 AND issue_key = 'justice_balance') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14230, 'justice_balance', 50, false, 'yea_supports',
         'Section 3(b)(ii) directs agencies to align funding decisions with executive actions, especially Executive Order 14147, Ending the Weaponization of the Federal Government.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14230, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-06T00:00:00Z', u,
       'Signed Executive Order 14230 on 2025-03-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14230 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-11T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14230 document record, 90 FR 11781',
             'https://www.federalregister.gov/documents/2025/03/11/2025-03989/addressing-risks-from-perkins-coie-llp',
             'Signed 2025-03-06 and published 2025-03-11 at 90 FR 11781. The register''s disposition record for this document reads: ''See: EO 14147, January 20, 2025; EO 14237, March 14, 2025; EO 14250, March 27, 2025; EO 14246, March 25, 2025; EO 14263, April 9, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-03-11T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 7. Executive Order 14231 - Amendment to Duties To Address the Flow of Illicit Drugs Across Our Northern Border
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/03/11/2025-03990/amendment-to-duties-to-address-the-flow-of-illicit-drugs-across-our-northern-border';
  us := 'https://www.federalregister.gov/documents/2025/03/11/2025-03990/amendment-to-duties-to-address-the-flow-of-illicit-drugs-across-our-northern-border';

  SELECT id INTO m_executive_order_14231
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14231'
   LIMIT 1;

  IF m_executive_order_14231 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14231',
       'Amendment to Duties To Address the Flow of Illicit Drugs Across Our Northern Border',
       'Amendment to Duties To Address the Flow of Illicit Drugs Across Our Northern Border',
       'Signed 2025-03-06 and published at 90 FR 11785 on 2025-03-11. Exempted Canadian goods that qualify under the North American trade agreement from the northern border duties and cut the extra duty on potash from 25 percent to 10 percent.',
       NULL, TIMESTAMPTZ '2025-03-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14231", "frCitation": "90 FR 11785", "frDocumentNumber": "2025-03990"}'::jsonb)
    RETURNING id INTO m_executive_order_14231;
  END IF;

  IF m_executive_order_14231 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14231 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14231, 'tariffs_prices', 70, true, 'yea_supports',
         'Section 2(a) exempts articles entered free of duty as a good of Canada under the trade agreement. Section 2(b) reduces the additional rate of duty on potash to 10 percent in lieu of 25 percent.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14231 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14231, 'econ_workers', 60, false, 'yea_supports',
         'Section 1 says the adjustment is appropriate to minimize disruption to the United States automotive industry and automotive workers.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14231 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14231, 'econ_trade', 50, false, 'yea_supports',
         'Section 1 notes that the automotive industry trades substantial volumes of parts and components across the borders.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14231 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14231, 'rural_ag', 40, false, 'yea_supports',
         'Section 2(b) reduces the additional rate of duty on potash that is not exempt to 10 percent.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14231, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-06T00:00:00Z', u,
       'Signed Executive Order 14231 on 2025-03-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14231 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-11T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14231 document record, 90 FR 11785',
             'https://www.federalregister.gov/documents/2025/03/11/2025-03990/amendment-to-duties-to-address-the-flow-of-illicit-drugs-across-our-northern-border',
             'Signed 2025-03-06 and published 2025-03-11 at 90 FR 11785. The register''s disposition record for this document reads: ''See: EO 14193, February 1, 2025; EO 14257, April 2, 2025; EO 14289, April 29, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-03-11T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 8. Executive Order 14232 - Amendment to Duties To Address the Flow of Illicit Drugs Across Our Southern Border
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/03/11/2025-03991/amendment-to-duties-to-address-the-flow-of-illicit-drugs-across-our-southern-border';
  us := 'https://www.federalregister.gov/documents/2025/03/11/2025-03991/amendment-to-duties-to-address-the-flow-of-illicit-drugs-across-our-southern-border';

  SELECT id INTO m_executive_order_14232
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14232'
   LIMIT 1;

  IF m_executive_order_14232 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14232',
       'Amendment to Duties To Address the Flow of Illicit Drugs Across Our Southern Border',
       'Amendment to Duties To Address the Flow of Illicit Drugs Across Our Southern Border',
       'Signed 2025-03-06 and published at 90 FR 11787 on 2025-03-11. Exempted Mexican goods that qualify under the North American trade agreement from the southern border duties and cut the extra duty on potash from 25 percent to 10 percent.',
       NULL, TIMESTAMPTZ '2025-03-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14232", "frCitation": "90 FR 11787", "frDocumentNumber": "2025-03991"}'::jsonb)
    RETURNING id INTO m_executive_order_14232;
  END IF;

  IF m_executive_order_14232 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14232 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14232, 'tariffs_prices', 70, true, 'yea_supports',
         'Section 2(a) exempts articles entered free of duty as a good of Mexico under the trade agreement. Section 2(b) reduces the additional rate of duty on potash to 10 percent in lieu of 25 percent.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14232 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14232, 'econ_workers', 60, false, 'yea_supports',
         'Section 1 says the adjustment is appropriate to minimize disruption to the United States automotive industry and automotive workers.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14232 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14232, 'econ_trade', 50, false, 'yea_supports',
         'Section 1 notes that the automotive industry trades substantial volumes of parts and components across the borders.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14232 AND issue_key = 'rural_ag') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14232, 'rural_ag', 40, false, 'yea_supports',
         'Section 2(b) reduces the additional rate of duty on potash that is not exempt to 10 percent.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14232, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-06T00:00:00Z', u,
       'Signed Executive Order 14232 on 2025-03-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14232 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-11T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14232 document record, 90 FR 11787',
             'https://www.federalregister.gov/documents/2025/03/11/2025-03991/amendment-to-duties-to-address-the-flow-of-illicit-drugs-across-our-southern-border',
             'Signed 2025-03-06 and published 2025-03-11 at 90 FR 11787. The register''s disposition record for this document reads: ''See: EO 14194, February 1, 2025; EO 14289, April 29, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-03-11T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 9. Executive Order 14234 - Establishing the White House Task Force on the FIFA World Cup 2026
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/03/12/2025-04102/establishing-the-white-house-task-force-on-the-fifa-world-cup-2026';
  us := 'https://www.federalregister.gov/documents/2025/03/12/2025-04102/establishing-the-white-house-task-force-on-the-fifa-world-cup-2026';

  SELECT id INTO m_executive_order_14234
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14234'
   LIMIT 1;

  IF m_executive_order_14234 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14234',
       'Establishing the White House Task Force on the FIFA World Cup 2026',
       'Establishing the White House Task Force on the FIFA World Cup 2026',
       'Signed 2025-03-07 and published at 90 FR 11883 on 2025-03-12. Created a White House task force to coordinate federal preparations for the 2026 FIFA World Cup and the 2025 Club World Cup, citing tourism.',
       NULL, TIMESTAMPTZ '2025-03-07T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14234", "frCitation": "90 FR 11883", "frDocumentNumber": "2025-04102"}'::jsonb)
    RETURNING id INTO m_executive_order_14234;
  END IF;

  IF m_executive_order_14234 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14234 AND issue_key = 'travel_tourism') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14234, 'travel_tourism', 75, true, 'yea_supports',
         'Section 1 says the event presents an opportunity to showcase hospitality while promoting economic growth and tourism through sport. Section 2 establishes the task force.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14234 AND issue_key = 'econ_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14234, 'econ_growth', 50, false, 'yea_supports',
         'Section 1 says the event presents an opportunity to promote economic growth and tourism through sport.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14234, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-07T00:00:00Z', u,
       'Signed Executive Order 14234 on 2025-03-07. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14234 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-12T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14234 document record, 90 FR 11883',
             'https://www.federalregister.gov/documents/2025/03/12/2025-04102/establishing-the-white-house-task-force-on-the-fifa-world-cup-2026',
             'Signed 2025-03-07 and published 2025-03-12 at 90 FR 11883. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-03-12T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 10. Executive Order 14235 - Restoring Public Service Loan Forgiveness
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/03/12/2025-04103/restoring-public-service-loan-forgiveness';
  us := 'https://www.federalregister.gov/documents/2025/03/12/2025-04103/restoring-public-service-loan-forgiveness';

  SELECT id INTO m_executive_order_14235
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14235'
   LIMIT 1;

  IF m_executive_order_14235 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14235',
       'Restoring Public Service Loan Forgiveness',
       'Restoring Public Service Loan Forgiveness',
       'Signed 2025-03-07 and published at 90 FR 11885 on 2025-03-12. Directed the Education Secretary to exclude from Public Service Loan Forgiveness people employed by organizations whose activities have a substantial illegal purpose.',
       NULL, TIMESTAMPTZ '2025-03-07T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14235", "frCitation": "90 FR 11885", "frDocumentNumber": "2025-04103"}'::jsonb)
    RETURNING id INTO m_executive_order_14235;
  END IF;

  IF m_executive_order_14235 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14235 AND issue_key = 'student_debt_college_access') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14235, 'student_debt_college_access', 80, true, 'yea_opposes',
         'Section 2 directs the Secretary of Education to propose revisions to the Public Service Loan Forgiveness rules so the definition of public service excludes organizations engaged in listed activities.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14235 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14235, 'border_security', 55, false, 'yea_supports',
         'Section 2(a) lists aiding or abetting violations of federal immigration laws.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14235 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14235, 'tough_on_crime', 45, false, 'yea_supports',
         'Section 2(b), 2(c), and 2(e) list supporting terrorism, child abuse, and patterns of violating state tort laws such as vandalism and obstruction of highways.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14235, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-07T00:00:00Z', u,
       'Signed Executive Order 14235 on 2025-03-07. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14235 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-12T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14235 document record, 90 FR 11885',
             'https://www.federalregister.gov/documents/2025/03/12/2025-04103/restoring-public-service-loan-forgiveness',
             'Signed 2025-03-07 and published 2025-03-12 at 90 FR 11885. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-03-12T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 11. Executive Order 14236 - Additional Rescissions of Harmful Executive Orders and Actions
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/03/20/2025-04866/additional-rescissions-of-harmful-executive-orders-and-actions';
  us := 'https://www.federalregister.gov/documents/2025/03/20/2025-04866/additional-rescissions-of-harmful-executive-orders-and-actions';

  SELECT id INTO m_executive_order_14236
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14236'
   LIMIT 1;

  IF m_executive_order_14236 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14236',
       'Additional Rescissions of Harmful Executive Orders and Actions',
       'Additional Rescissions of Harmful Executive Orders and Actions',
       'Signed 2025-03-14 and published at 90 FR 13037 on 2025-03-20. Revoked the prior order that raised the minimum wage for federal contractors.',
       NULL, TIMESTAMPTZ '2025-03-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14236", "frCitation": "90 FR 13037", "frDocumentNumber": "2025-04866"}'::jsonb)
    RETURNING id INTO m_executive_order_14236;
  END IF;

  IF m_executive_order_14236 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14236 AND issue_key = 'minimum_wage') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14236, 'minimum_wage', 70, true, 'yea_opposes',
         'Section 2(d) revokes Executive Order 14026 of April 27, 2021, Increasing the Minimum Wage for Federal Contractors.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14236 AND issue_key = 'climate_action') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14236, 'climate_action', 60, false, 'yea_opposes',
         'Section 2(g) through 2(j) revoke Presidential Determinations 2022-15, 2022-16, 2022-17, and 2022-18 on solar photovoltaic modules, insulation, electrolyzers and fuel cells, and electric heat pumps.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14236 AND issue_key = 'lgbtq_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14236, 'lgbtq_rights', 55, false, 'yea_opposes',
         'Section 2(c) revokes the Presidential Memorandum of February 4, 2021, Advancing the Human Rights of Lesbian, Gay, Bisexual, Transgender, Queer, and Intersex Persons Around the World.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14236 AND issue_key = 'tribal_consultation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14236, 'tribal_consultation', 50, false, 'yea_opposes',
         'Section 2(p) revokes Executive Order 14112, Reforming Federal Funding and Support for Tribal Nations to Better Embrace Our Trust Responsibilities and Promote the Next Era of Tribal Self-Determination.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14236 AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14236, 'pandemic_preparedness', 50, false, 'yea_opposes',
         'Section 2(a) revokes Executive Order 13994, Ensuring a Data-Driven Response to COVID-19 and Future High-Consequence Public Health Threats.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14236 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14236, 'econ_workers', 45, false, 'yea_opposes',
         'Section 2(q) revokes Executive Order 14119 on registered apprenticeships, section 2(r) revokes Executive Order 14126 on investing in American workers, and section 2(o) revokes the November 16, 2023 memorandum on worker empowerment.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14236, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-14T00:00:00Z', u,
       'Signed Executive Order 14236 on 2025-03-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14236 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-20T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14236 document record, 90 FR 13037',
             'https://www.federalregister.gov/documents/2025/03/20/2025-04866/additional-rescissions-of-harmful-executive-orders-and-actions',
             'Signed 2025-03-14 and published 2025-03-20 at 90 FR 13037. The register''s disposition record for this document reads: ''Revokes: EO 13994, January 21, 2021; National Security Memo. 3, February 4, 2021; Memo. of February 4, 2021; EO 14026, April 27, 2021; Memo. of March 31, 2022; Presidential Determination No. 2022–13, May 18, 2022; Presidential Determination No. 2022–15, June 6, 2022; Presidential Determination No. 2022–16, June 6, 2022; Presidential Determination No. 2022–17, June 6, 2022; Presidential Determination No. 2022–18, June 6, 2022; EO 14081, September 12, 2022; Memo. of January 17, 2023; National Security Memorandum 18, February 23, 2023; Memo. of February 27, 2023; Memo. of November 16, 2023; EO 14112, December 6, 2023; EO 14119, March 6, 2024; EO 14126, September 6, 2024''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-03-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 12. Executive Order 14237 - Addressing Risks From Paul Weiss
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/03/20/2025-04867/addressing-risks-from-paul-weiss';
  us := 'https://www.federalregister.gov/documents/2025/03/20/2025-04867/addressing-risks-from-paul-weiss';

  SELECT id INTO m_executive_order_14237
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14237'
   LIMIT 1;

  IF m_executive_order_14237 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14237',
       'Addressing Risks From Paul Weiss',
       'Addressing Risks From Paul Weiss',
       'Signed 2025-03-14 and published at 90 FR 13039 on 2025-03-20. Suspended security clearances and moved to end federal contracts and benefits for Paul Weiss, citing race and sex based targets at the firm.',
       NULL, TIMESTAMPTZ '2025-03-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14237", "frCitation": "90 FR 13039", "frDocumentNumber": "2025-04867"}'::jsonb)
    RETURNING id INTO m_executive_order_14237;
  END IF;

  IF m_executive_order_14237 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14237 AND issue_key = 'end_dei') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14237, 'end_dei', 80, true, 'yea_supports',
         'Section 1 says Paul Weiss discriminates on the basis of race and makes decisions around targets based on race and sex. Sections 2 and 3 suspend clearances and direct review of contracts. This order was later revoked by Executive Order 14244.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14237 AND issue_key = 'justice_balance') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14237, 'justice_balance', 60, false, 'yea_supports',
         'Section 1 describes the hiring of Mark Pomerantz and his work in the Manhattan District Attorney''s office. Section 3(b)(ii) cites Executive Order 14147, Ending the Weaponization of the Federal Government.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14237, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-14T00:00:00Z', u,
       'Signed Executive Order 14237 on 2025-03-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14237 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-20T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14237 document record, 90 FR 13039',
             'https://www.federalregister.gov/documents/2025/03/20/2025-04867/addressing-risks-from-paul-weiss',
             'Signed 2025-03-14 and published 2025-03-20 at 90 FR 13039. That the order stood is a fact about the record and is reported separately from what ended it, which is the row below. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-03-20T00:00:00Z');
    END IF;
    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'rescinded', TIMESTAMPTZ '2025-03-21T00:00:00Z',
             'Executive Order 14244 of March 21, 2025, signed by the President',
             'Federal Register — Executive Order 14237 document record, disposition notes',
             'https://www.federalregister.gov/documents/2025/03/20/2025-04867/addressing-risks-from-paul-weiss',
             'The disposition note on the register''s own record for this document reads: ''See: EO 14147, January 20, 2025; EO 14230, March 6, 2025 Revoked by: EO 14244, March 21, 2025''. Executive Order 14244, Addressing Remedial Action by Paul Weiss, revoked this order seven days after it was signed, so the order no longer stands. Revocation by later presidential action is not a statement about any challenge to the order.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'rescinded'
                            AND effective_at = TIMESTAMPTZ '2025-03-21T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 13. Executive Order 14238 - Continuing the Reduction of the Federal Bureaucracy
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/03/20/2025-04868/continuing-the-reduction-of-the-federal-bureaucracy';
  us := 'https://www.federalregister.gov/documents/2025/03/20/2025-04868/continuing-the-reduction-of-the-federal-bureaucracy';

  SELECT id INTO m_executive_order_14238
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14238'
   LIMIT 1;

  IF m_executive_order_14238 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14238',
       'Continuing the Reduction of the Federal Bureaucracy',
       'Continuing the Reduction of the Federal Bureaucracy',
       'Signed 2025-03-14 and published at 90 FR 13043 on 2025-03-20. Ordered seven federal entities reduced to the minimum required by law and directed budget reviewers to reject funding requests that conflict with that reduction.',
       NULL, TIMESTAMPTZ '2025-03-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14238", "frCitation": "90 FR 13043", "frDocumentNumber": "2025-04868"}'::jsonb)
    RETURNING id INTO m_executive_order_14238;
  END IF;

  IF m_executive_order_14238 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14238 AND issue_key = 'cut_spending') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14238, 'cut_spending', 85, true, 'yea_supports',
         'Section 2(a) lists the Federal Mediation and Conciliation Service, U.S. Agency for Global Media, Wilson Center, Institute of Museum and Library Services, U.S. Interagency Council on Homelessness, CDFI Fund, and Minority Business Development Agency. Section 2(c) directs rejection of in conflict funding requests.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14238 AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14238, 'gov_waste', 70, false, 'yea_supports',
         'Section 1 says the order continues the reduction in the elements of the Federal bureaucracy that the President has determined are unnecessary.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14238 AND issue_key = 'federal_workforce_cuts') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14238, 'federal_workforce_cuts', 60, false, 'yea_supports',
         'Section 2(a) says such entities shall reduce the performance of their statutory functions and associated personnel to the minimum presence and function required by law.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14238 AND issue_key = 'homeless') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14238, 'homeless', 40, false, 'yea_opposes',
         'Section 2(a)(v) lists the United States Interagency Council on Homelessness.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14238, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-14T00:00:00Z', u,
       'Signed Executive Order 14238 on 2025-03-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14238 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-20T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14238 document record, 90 FR 13043',
             'https://www.federalregister.gov/documents/2025/03/20/2025-04868/continuing-the-reduction-of-the-federal-bureaucracy',
             'Signed 2025-03-14 and published 2025-03-20 at 90 FR 13043. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-03-20T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 14. Executive Order 14239 - Achieving Efficiency Through State and Local Preparedness
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/03/21/2025-04973/achieving-efficiency-through-state-and-local-preparedness';
  us := 'https://www.federalregister.gov/documents/2025/03/21/2025-04973/achieving-efficiency-through-state-and-local-preparedness';

  SELECT id INTO m_executive_order_14239
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14239'
   LIMIT 1;

  IF m_executive_order_14239 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14239',
       'Achieving Efficiency Through State and Local Preparedness',
       'Achieving Efficiency Through State and Local Preparedness',
       'Signed 2025-03-18 and published at 90 FR 13267 on 2025-03-21. Ordered a National Resilience Strategy, a National Risk Register, and reviews of preparedness and critical infrastructure policy, shifting responsibility toward state and local governments.',
       NULL, TIMESTAMPTZ '2025-03-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14239", "frCitation": "90 FR 13267", "frDocumentNumber": "2025-04973"}'::jsonb)
    RETURNING id INTO m_executive_order_14239;
  END IF;

  IF m_executive_order_14239 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14239 AND issue_key = 'disaster_resilience') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14239, 'disaster_resilience', 85, true, 'yea_supports',
         'Section 3(a) directs publication of a National Resilience Strategy. Section 3(d) directs review of preparedness and response policies. Section 3(e) directs a National Risk Register.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14239 AND issue_key = 'states_federal_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14239, 'states_federal_power', 70, false, 'yea_supports',
         'Section 2 says it is the policy of the United States that State and local governments and individuals play a more active and significant role in national resilience and preparedness.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14239 AND issue_key = 'cybersecurity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14239, 'cybersecurity', 45, false, 'yea_supports',
         'Section 1 lists cyber attacks, wildfires, hurricanes, and space weather among the risks addressed by local decisions and investments.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14239 AND issue_key = 'infrastructure') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14239, 'infrastructure', 45, false, 'yea_supports',
         'Section 3(b) directs a review of critical infrastructure policies and recommendations to achieve a more resilient posture.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14239 AND issue_key = 'free_speech') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14239, 'free_speech', 35, false, 'yea_supports',
         'Section 3(b) says critical infrastructure policies do not include policies related to purported misinformation, disinformation, or malinformation, which should be reevaluated in line with Executive Order 14149.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14239, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-18T00:00:00Z', u,
       'Signed Executive Order 14239 on 2025-03-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14239 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-21T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14239 document record, 90 FR 13267',
             'https://www.federalregister.gov/documents/2025/03/21/2025-04973/achieving-efficiency-through-state-and-local-preparedness',
             'Signed 2025-03-18 and published 2025-03-21 at 90 FR 13267. The register''s disposition record for this document reads: ''See: EO 12656, November 18, 1988; EO 13618, July 6, 2012; EO 13961, December 7, 2020; EO 14017, February 24, 2021; EO 14123, June 14, 2024; EO 14146, January 19, 2025; EO 14149, January 20, 2025; EO 14180; January 24, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-03-21T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 15. Executive Order 14240 - Eliminating Waste and Saving Taxpayer Dollars by Consolidating Procurement
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/03/25/2025-05197/eliminating-waste-and-saving-taxpayer-dollars-by-consolidating-procurement';
  us := 'https://www.federalregister.gov/documents/2025/03/25/2025-05197/eliminating-waste-and-saving-taxpayer-dollars-by-consolidating-procurement';

  SELECT id INTO m_executive_order_14240
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14240'
   LIMIT 1;

  IF m_executive_order_14240 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14240',
       'Eliminating Waste and Saving Taxpayer Dollars by Consolidating Procurement',
       'Eliminating Waste and Saving Taxpayer Dollars by Consolidating Procurement',
       'Signed 2025-03-20 and published at 90 FR 13671 on 2025-03-25. Directed agencies to propose moving procurement of common goods and services to the General Services Administration to eliminate waste and duplication.',
       NULL, TIMESTAMPTZ '2025-03-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14240", "frCitation": "90 FR 13671", "frDocumentNumber": "2025-05197"}'::jsonb)
    RETURNING id INTO m_executive_order_14240;
  END IF;

  IF m_executive_order_14240 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14240 AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14240, 'gov_waste', 85, true, 'yea_supports',
         'Section 1 says consolidating domestic federal procurement in the General Services Administration will eliminate waste and duplication. Section 3 requires proposals and a comprehensive plan.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14240 AND issue_key = 'cut_spending') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14240, 'cut_spending', 65, false, 'yea_supports',
         'Section 1 says the Federal Government spends approximately 490 billion dollars per year on contracts for common goods and services and frames consolidation as saving taxpayer dollars.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14240, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-20T00:00:00Z', u,
       'Signed Executive Order 14240 on 2025-03-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14240 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14240 document record, 90 FR 13671',
             'https://www.federalregister.gov/documents/2025/03/25/2025-05197/eliminating-waste-and-saving-taxpayer-dollars-by-consolidating-procurement',
             'Signed 2025-03-20 and published 2025-03-25 at 90 FR 13671. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-03-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 16. Executive Order 14241 - Immediate Measures To Increase American Mineral Production
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/03/25/2025-05212/immediate-measures-to-increase-american-mineral-production';
  us := 'https://www.federalregister.gov/documents/2025/03/25/2025-05212/immediate-measures-to-increase-american-mineral-production';

  SELECT id INTO m_executive_order_14241
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14241'
   LIMIT 1;

  IF m_executive_order_14241 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14241',
       'Immediate Measures To Increase American Mineral Production',
       'Immediate Measures To Increase American Mineral Production',
       'Signed 2025-03-20 and published at 90 FR 13673 on 2025-03-25. Directed identification of federal lands with mineral deposits, made mineral production the priority use there, and opened Defense and Energy sites to commercial mineral projects.',
       NULL, TIMESTAMPTZ '2025-03-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14241", "frCitation": "90 FR 13673", "frDocumentNumber": "2025-05212"}'::jsonb)
    RETURNING id INTO m_executive_order_14241;
  END IF;

  IF m_executive_order_14241 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14241 AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14241, 'lands_energy', 85, true, 'yea_supports',
         'Section 5(a) directs the Secretary of the Interior to prioritize mineral production as the primary land use on federal lands known to hold mineral deposits. Section 5(b) and 5(c) direct identification of sites and extended use leases.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14241 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14241, 'permitting_reform', 75, false, 'yea_supports',
         'Section 3(a) directs agencies to identify priority projects and expedite permits. Section 3(b) directs submission of projects for the Permitting Dashboard and expedited review schedules.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14241 AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14241, 'energy_production', 60, false, 'yea_supports',
         'Section 2(a) includes uranium, copper, potash, and gold. Section 6(b) invokes the national emergency declared in Executive Order 14156.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14241 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14241, 'strong_defense', 60, false, 'yea_supports',
         'Section 1 says defense capabilities rely on a secure mineral supply. Section 6(b) delegates Defense Production Act authority and adds mineral production as a priority industrial capability.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14241 AND issue_key = 'econ_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14241, 'econ_growth', 45, false, 'yea_supports',
         'Section 1 says mineral resources can create jobs, fuel prosperity, and reduce reliance on foreign nations.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14241 AND issue_key = 'econ_smallbiz') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14241, 'econ_smallbiz', 35, false, 'yea_supports',
         'Section 6(h) directs the SBA Administrator to recommend legislation and take steps on regulations to support financings to domestic small businesses engaged in mineral production.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14241, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-20T00:00:00Z', u,
       'Signed Executive Order 14241 on 2025-03-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14241 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14241 document record, 90 FR 13673',
             'https://www.federalregister.gov/documents/2025/03/25/2025-05212/immediate-measures-to-increase-american-mineral-production',
             'Signed 2025-03-20 and published 2025-03-25 at 90 FR 13673. The register''s disposition record for this document reads: ''Amended by: EO 14261, April 8, 2025 See: EO 14386, February 11, 2026; Presidential Determination No. 2026-19, July 30, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-03-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 17. Executive Order 14243 - Stopping Waste, Fraud, and Abuse by Eliminating Information Silos
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/03/25/2025-05214/stopping-waste-fraud-and-abuse-by-eliminating-information-silos';
  us := 'https://www.federalregister.gov/documents/2025/03/25/2025-05214/stopping-waste-fraud-and-abuse-by-eliminating-information-silos';

  SELECT id INTO m_executive_order_14243
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14243'
   LIMIT 1;

  IF m_executive_order_14243 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14243',
       'Stopping Waste, Fraud, and Abuse by Eliminating Information Silos',
       'Stopping Waste, Fraud, and Abuse by Eliminating Information Silos',
       'Signed 2025-03-20 and published at 90 FR 13681 on 2025-03-25. Ordered agencies to give designated officials full access to unclassified records and to share data across agencies to detect overpayments and fraud.',
       NULL, TIMESTAMPTZ '2025-03-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14243", "frCitation": "90 FR 13681", "frDocumentNumber": "2025-05214"}'::jsonb)
    RETURNING id INTO m_executive_order_14243;
  END IF;

  IF m_executive_order_14243 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14243 AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14243, 'gov_waste', 85, true, 'yea_supports',
         'Section 1 says removing barriers to data access is a step toward eliminating duplication and detecting overpayments and fraud. Section 3(a) requires full and prompt access to unclassified agency records.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14243 AND issue_key = 'audit_spending') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14243, 'audit_spending', 70, false, 'yea_supports',
         'Section 3(c) requires access to data from state programs that receive federal funding. Section 3(d) requires Labor Department access to unemployment data and payment records.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14243 AND issue_key = 'gov_transparency') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14243, 'gov_transparency', 50, false, 'yea_supports',
         'Section 3(f) directs review of classified information policies and recommendations on whether any should be eliminated or modified.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14243 AND issue_key = 'privacy_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14243, 'privacy_rights', 40, false, 'yea_opposes',
         'Section 3(b) directs agencies to rescind or modify guidance that serves as a barrier to sharing unclassified information, and to review system of records notices.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14243, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-20T00:00:00Z', u,
       'Signed Executive Order 14243 on 2025-03-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14243 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-25T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14243 document record, 90 FR 13681',
             'https://www.federalregister.gov/documents/2025/03/25/2025-05214/stopping-waste-fraud-and-abuse-by-eliminating-information-silos',
             'Signed 2025-03-20 and published 2025-03-25 at 90 FR 13681. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-03-25T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 18. Executive Order 14244 - Addressing Remedial Action by Paul Weiss
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/03/26/2025-05291/addressing-remedial-action-by-paul-weiss';
  us := 'https://www.federalregister.gov/documents/2025/03/26/2025-05291/addressing-remedial-action-by-paul-weiss';

  SELECT id INTO m_executive_order_14244
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14244'
   LIMIT 1;

  IF m_executive_order_14244 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14244',
       'Addressing Remedial Action by Paul Weiss',
       'Addressing Remedial Action by Paul Weiss',
       'Signed 2025-03-21 and published at 90 FR 13685 on 2025-03-26. Revoked the order targeting Paul Weiss after the firm agreed to merit-based hiring, promotion, and retention instead of diversity, equity, and inclusion policies.',
       NULL, TIMESTAMPTZ '2025-03-21T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14244", "frCitation": "90 FR 13685", "frDocumentNumber": "2025-05291"}'::jsonb)
    RETURNING id INTO m_executive_order_14244;
  END IF;

  IF m_executive_order_14244 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14244 AND issue_key = 'end_dei') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14244, 'end_dei', 65, true, 'yea_supports',
         'Section 1 says Paul Weiss committed to merit-based hiring, promotion, and retention, instead of diversity, equity, and inclusion policies. Section 2 revokes Executive Order 14237.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14244 AND issue_key = 'veterans') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14244, 'veterans', 40, false, 'yea_supports',
         'Section 1 says Paul Weiss agreed to dedicate the equivalent of 40 million dollars in pro bono legal services to causes including assisting veterans.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14244, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-21T00:00:00Z', u,
       'Signed Executive Order 14244 on 2025-03-21. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14244 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-26T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14244 document record, 90 FR 13685',
             'https://www.federalregister.gov/documents/2025/03/26/2025-05291/addressing-remedial-action-by-paul-weiss',
             'Signed 2025-03-21 and published 2025-03-26 at 90 FR 13685. The register''s disposition record for this document reads: ''Revokes: EO 14237, March 14, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-03-26T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 19. Executive Order 14246 - Addressing Risks From Jenner & Block
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/03/28/2025-05519/addressing-risks-from-jenner-and-block';
  us := 'https://www.federalregister.gov/documents/2025/03/28/2025-05519/addressing-risks-from-jenner-and-block';

  SELECT id INTO m_executive_order_14246
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14246'
   LIMIT 1;

  IF m_executive_order_14246 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14246',
       'Addressing Risks From Jenner & Block',
       'Addressing Risks From Jenner & Block',
       'Signed 2025-03-25 and published at 90 FR 13997 on 2025-03-28. Suspended security clearances and moved to end federal contracts and benefits for Jenner and Block, citing race-based targets at the firm.',
       NULL, TIMESTAMPTZ '2025-03-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14246", "frCitation": "90 FR 13997", "frDocumentNumber": "2025-05519"}'::jsonb)
    RETURNING id INTO m_executive_order_14246;
  END IF;

  IF m_executive_order_14246 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14246 AND issue_key = 'end_dei') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14246, 'end_dei', 80, true, 'yea_supports',
         'Section 1 says Jenner discriminates based on race, including through race-based targets. Sections 2 and 3 suspend clearances and direct review of contracts.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14246 AND issue_key = 'justice_balance') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14246, 'justice_balance', 60, false, 'yea_supports',
         'Section 1 criticizes partisan lawfare and the rehiring of Andrew Weissmann. Section 3(b)(ii) cites Executive Order 14147.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14246 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14246, 'border_security', 40, false, 'yea_supports',
         'Section 1 says Jenner backs the obstruction of efforts to prevent illegal aliens from committing crimes and trafficking drugs.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14246, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-25T00:00:00Z', u,
       'Signed Executive Order 14246 on 2025-03-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14246 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14246 document record, 90 FR 13997',
             'https://www.federalregister.gov/documents/2025/03/28/2025-05519/addressing-risks-from-jenner-and-block',
             'Signed 2025-03-25 and published 2025-03-28 at 90 FR 13997. The register''s disposition record for this document reads: ''See: EO 14147, January 20, 2025; EO 14230, March 6, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-03-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 20. Executive Order 14247 - Modernizing Payments To and From America's Bank Account
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/03/28/2025-05522/modernizing-payments-to-and-from-americas-bank-account';
  us := 'https://www.federalregister.gov/documents/2025/03/28/2025-05522/modernizing-payments-to-and-from-americas-bank-account';

  SELECT id INTO m_executive_order_14247
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14247'
   LIMIT 1;

  IF m_executive_order_14247 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14247',
       'Modernizing Payments To and From America''s Bank Account',
       'Modernizing Payments To and From America''s Bank Account',
       'Signed 2025-03-25 and published at 90 FR 14001 on 2025-03-28. Ordered Treasury to stop issuing paper checks for federal disbursements and to move federal payments to electronic methods, citing fraud, theft, and processing costs.',
       NULL, TIMESTAMPTZ '2025-03-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14247", "frCitation": "90 FR 14001", "frDocumentNumber": "2025-05522"}'::jsonb)
    RETURNING id INTO m_executive_order_14247;
  END IF;

  IF m_executive_order_14247 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14247 AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14247, 'gov_waste', 80, true, 'yea_supports',
         'Section 1 cites costs, fraud, lost payments, and theft from paper payments. Section 3 directs Treasury to cease issuing paper checks effective September 30, 2025, with exceptions.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14247 AND issue_key = 'cut_spending') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14247, 'cut_spending', 50, false, 'yea_supports',
         'Section 1 says maintaining infrastructure for digitizing paper records cost over 657 million dollars in Fiscal Year 2024. Section 2 lists reducing costs as policy.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14247, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-25T00:00:00Z', u,
       'Signed Executive Order 14247 on 2025-03-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14247 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14247 document record, 90 FR 14001',
             'https://www.federalregister.gov/documents/2025/03/28/2025-05522/modernizing-payments-to-and-from-americas-bank-account',
             'Signed 2025-03-25 and published 2025-03-28 at 90 FR 14001. The register''s disposition record for this document reads: ''See: EO 14250, March 27, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-03-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 21. Executive Order 14249 - Protecting America's Bank Account Against Fraud, Waste, and Abuse
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/03/28/2025-05524/protecting-americas-bank-account-against-fraud-waste-and-abuse';
  us := 'https://www.federalregister.gov/documents/2025/03/28/2025-05524/protecting-americas-bank-account-against-fraud-waste-and-abuse';

  SELECT id INTO m_executive_order_14249
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14249'
   LIMIT 1;

  IF m_executive_order_14249 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14249',
       'Protecting America''s Bank Account Against Fraud, Waste, and Abuse',
       'Protecting America''s Bank Account Against Fraud, Waste, and Abuse',
       'Signed 2025-03-25 and published at 90 FR 14011 on 2025-03-28. Directed Treasury to verify agency payments before disbursement to defend against fraud and improper payments, and to consolidate disbursing and financial systems.',
       NULL, TIMESTAMPTZ '2025-03-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14249", "frCitation": "90 FR 14011", "frDocumentNumber": "2025-05524"}'::jsonb)
    RETURNING id INTO m_executive_order_14249;
  END IF;

  IF m_executive_order_14249 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14249 AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14249, 'gov_waste', 85, true, 'yea_supports',
         'Section 3 directs pre-certification verification of payments. Section 4 sets verification criteria. The order also promotes returning disbursing functions to Treasury.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14249 AND issue_key = 'audit_spending') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14249, 'audit_spending', 70, false, 'yea_supports',
         'Section 4(b) lists pre-certification criteria including valid taxpayer identification, payees not deceased, and available funds.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14249 AND issue_key = 'gov_transparency') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14249, 'gov_transparency', 60, false, 'yea_supports',
         'Section 2 lists increasing transparency and accountability around federal operations and financial condition. The purpose section says the order requires agencies to provide information to track transactions.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14249 AND issue_key = 'privacy_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14249, 'privacy_rights', 40, false, 'yea_opposes',
         'Section 3(c) directs waiver of Privacy Act matching requirements to the extent permissible. Section 3(d) directs review of system of records notices to allow disclosure to Treasury.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14249, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-25T00:00:00Z', u,
       'Signed Executive Order 14249 on 2025-03-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14249 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-28T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14249 document record, 90 FR 14011',
             'https://www.federalregister.gov/documents/2025/03/28/2025-05524/protecting-americas-bank-account-against-fraud-waste-and-abuse',
             'Signed 2025-03-25 and published 2025-03-28 at 90 FR 14011. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-03-28T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 22. Executive Order 14250 - Addressing Risks From WilmerHale
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/03/2025-05845/addressing-risks-from-wilmerhale';
  us := 'https://www.federalregister.gov/documents/2025/04/03/2025-05845/addressing-risks-from-wilmerhale';

  SELECT id INTO m_executive_order_14250
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14250'
   LIMIT 1;

  IF m_executive_order_14250 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14250',
       'Addressing Risks From WilmerHale',
       'Addressing Risks From WilmerHale',
       'Signed 2025-03-27 and published at 90 FR 14549 on 2025-04-03. Suspended security clearances and moved to end federal contracts and benefits for WilmerHale, citing race-based targets at the firm.',
       NULL, TIMESTAMPTZ '2025-03-27T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14250", "frCitation": "90 FR 14549", "frDocumentNumber": "2025-05845"}'::jsonb)
    RETURNING id INTO m_executive_order_14250;
  END IF;

  IF m_executive_order_14250 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14250 AND issue_key = 'end_dei') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14250, 'end_dei', 80, true, 'yea_supports',
         'Section 1 says WilmerHale discriminates based on race, including through race-based targets. Sections 2 and 3 suspend clearances and direct review of contracts.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14250 AND issue_key = 'justice_balance') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14250, 'justice_balance', 60, false, 'yea_supports',
         'Section 1 describes WilmerHale welcoming Robert Mueller, Aaron Zebley, and James Quarles and calls the investigation weaponization of government.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14250 AND issue_key = 'election_integrity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14250, 'election_integrity', 50, false, 'yea_supports',
         'Section 1 says WilmerHale furthers the degradation of the quality of American elections, including by supporting efforts designed to enable noncitizens to cast ballots.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14250 AND issue_key = 'border_security') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14250, 'border_security', 40, false, 'yea_supports',
         'Section 1 says WilmerHale backs the obstruction of efforts to prevent illegal aliens from committing horrific crimes and trafficking deadly drugs.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14250, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-27T00:00:00Z', u,
       'Signed Executive Order 14250 on 2025-03-27. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14250 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14250 document record, 90 FR 14549',
             'https://www.federalregister.gov/documents/2025/04/03/2025-05845/addressing-risks-from-wilmerhale',
             'Signed 2025-03-27 and published 2025-04-03 at 90 FR 14549. The register''s disposition record for this document reads: ''See: EO 14147, January 20, 2025; EO 14230, March 6, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 23. Executive Order 14251 - Exclusions From Federal Labor-Management Relations Programs
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/03/2025-05836/exclusions-from-federal-labor-management-relations-programs';
  us := 'https://www.federalregister.gov/documents/2025/04/03/2025-05836/exclusions-from-federal-labor-management-relations-programs';

  SELECT id INTO m_executive_order_14251
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14251'
   LIMIT 1;

  IF m_executive_order_14251 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14251',
       'Exclusions From Federal Labor-Management Relations Programs',
       'Exclusions From Federal Labor-Management Relations Programs',
       'Signed 2025-03-27 and published at 90 FR 14553 on 2025-04-03. Excluded large parts of the federal government, including cabinet departments and foreign service units, from federal labor-management relations programs on national security grounds.',
       NULL, TIMESTAMPTZ '2025-03-27T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14251", "frCitation": "90 FR 14553", "frDocumentNumber": "2025-05836"}'::jsonb)
    RETURNING id INTO m_executive_order_14251;
  END IF;

  IF m_executive_order_14251 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14251 AND issue_key = 'union_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14251, 'union_rights', 85, true, 'yea_opposes',
         'Section 1 determines that listed agencies have national security work and that the labor-management statutes cannot be applied consistently with national security. Sections 2 and 3 amend Executive Order 12171 to add the exclusions.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14251 AND issue_key = 'civil_service_control') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14251, 'civil_service_control', 70, false, 'yea_supports',
         'Section 5 says the Transportation Secretary should not be forced to seek relief through grievances, arbitrations, or administrative proceedings where collective bargaining is incompatible with the mission.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14251 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14251, 'strong_defense', 45, false, 'yea_supports',
         'Section 2 adds the Department of Defense, with listed exceptions, to the national security exclusions.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14251, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-27T00:00:00Z', u,
       'Signed Executive Order 14251 on 2025-03-27. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14251 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14251 document record, 90 FR 14553',
             'https://www.federalregister.gov/documents/2025/04/03/2025-05836/exclusions-from-federal-labor-management-relations-programs',
             'Signed 2025-03-27 and published 2025-04-03 at 90 FR 14553. The register''s disposition record for this document reads: ''Amends: EO 12171, November 19, 1979 See: EO 14343, August 28, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 24. Executive Order 14252 - Making the District of Columbia Safe and Beautiful
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/03/2025-05837/making-the-district-of-columbia-safe-and-beautiful';
  us := 'https://www.federalregister.gov/documents/2025/04/03/2025-05837/making-the-district-of-columbia-safe-and-beautiful';

  SELECT id INTO m_executive_order_14252
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14252'
   LIMIT 1;

  IF m_executive_order_14252 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14252',
       'Making the District of Columbia Safe and Beautiful',
       'Making the District of Columbia Safe and Beautiful',
       'Signed 2025-03-27 and published at 90 FR 14559 on 2025-04-03. Created a task force to fight crime in the District of Columbia, including stricter enforcement of public-safety laws and review of pretrial detention policies.',
       NULL, TIMESTAMPTZ '2025-03-27T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14252", "frCitation": "90 FR 14559", "frDocumentNumber": "2025-05837"}'::jsonb)
    RETURNING id INTO m_executive_order_14252;
  END IF;

  IF m_executive_order_14252 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14252 AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14252, 'tough_on_crime', 85, true, 'yea_supports',
         'Section 3 establishes the D.C. Safe and Beautiful Task Force and lists enforcement tasks, including prosecutorial policies on pretrial detention and enforcement of quality of life laws.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14252 AND issue_key = 'back_police') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14252, 'back_police', 65, false, 'yea_supports',
         'Section 3(c)(iv) directs assistance to MPD to facilitate recruitment, retention, and capabilities of its police officers.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14252 AND issue_key = 'deportations') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14252, 'deportations', 60, false, 'yea_supports',
         'Section 3(c)(i) directs maximum enforcement of Federal immigration law and redirecting resources to apprehend and deport illegal aliens in the Washington, D.C. metropolitan area.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14252 AND issue_key = 'sanctuary_cities') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14252, 'sanctuary_cities', 55, false, 'yea_supports',
         'Section 3(c)(ii) directs monitoring the District of Columbia''s sanctuary-city status and compliance with the enforcement of Federal immigration law.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14252 AND issue_key = 'gun_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14252, 'gun_rights', 45, false, 'yea_supports',
         'Section 3(c)(v) directs assistance to increase the speed and lower the cost of processing concealed carry license requests in the District of Columbia.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14252 AND issue_key = 'bail_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14252, 'bail_reform', 45, false, 'yea_opposes',
         'Section 3(c)(vi) directs review and revision of prosecutorial policies on seeking pretrial detention.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14252 AND issue_key = 'homeless') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14252, 'homeless', 40, false, 'yea_supports',
         'Section 4(c) directs a directive requiring prompt removal and cleanup of all homeless or vagrant encampments and graffiti on federal land in the District.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14252, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-27T00:00:00Z', u,
       'Signed Executive Order 14252 on 2025-03-27. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14252 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14252 document record, 90 FR 14559',
             'https://www.federalregister.gov/documents/2025/04/03/2025-05837/making-the-district-of-columbia-safe-and-beautiful',
             'Signed 2025-03-27 and published 2025-04-03 at 90 FR 14559. The register''s disposition record for this document reads: ''See: EO 13933, June 26, 2020; EO 14189, January 29, 2025; EO 14339, August 25, 2025; EO 14340, August 25, 2025; EO 14434, September 29, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 25. Executive Order 14253 - Restoring Truth and Sanity to American History
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/03/2025-05838/restoring-truth-and-sanity-to-american-history';
  us := 'https://www.federalregister.gov/documents/2025/04/03/2025-05838/restoring-truth-and-sanity-to-american-history';

  SELECT id INTO m_executive_order_14253
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14253'
   LIMIT 1;

  IF m_executive_order_14253 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14253',
       'Restoring Truth and Sanity to American History',
       'Restoring Truth and Sanity to American History',
       'Signed 2025-03-27 and published at 90 FR 14563 on 2025-04-03. Directed the Smithsonian, national parks, and federal monuments to present American history as a record of achievement and progress rather than narratives the order called divisive.',
       NULL, TIMESTAMPTZ '2025-03-27T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14253", "frCitation": "90 FR 14563", "frDocumentNumber": "2025-05838"}'::jsonb)
    RETURNING id INTO m_executive_order_14253;
  END IF;

  IF m_executive_order_14253 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14253 AND issue_key = 'civics_education') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14253, 'civics_education', 85, true, 'yea_supports',
         'Section 1 sets a policy to restore federal sites dedicated to history to monuments that remind Americans of their heritage. Section 4 directs review and reinstatement of monuments.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14253 AND issue_key = 'end_dei') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14253, 'end_dei', 60, false, 'yea_supports',
         'Section 1 criticizes a divisive, race-centered ideology. Section 2 directs the Vice President to seek to remove improper ideology from Smithsonian properties.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14253 AND issue_key = 'trans_athletes') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14253, 'trans_athletes', 40, false, 'yea_opposes',
         'Section 2(b)(ii) says appropriations should celebrate the achievements of women and not recognize men as women in any respect in the Museum.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14253, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-27T00:00:00Z', u,
       'Signed Executive Order 14253 on 2025-03-27. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14253 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14253 document record, 90 FR 14563',
             'https://www.federalregister.gov/documents/2025/04/03/2025-05838/restoring-truth-and-sanity-to-american-history',
             'Signed 2025-03-27 and published 2025-04-03 at 90 FR 14563. The register''s disposition record for this document reads: ''See: EO 14416, July 24, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 26. Executive Order 14254 - Combating Unfair Practices in the Live Entertainment Market
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/03/2025-05906/combating-unfair-practices-in-the-live-entertainment-market';
  us := 'https://www.federalregister.gov/documents/2025/04/03/2025-05906/combating-unfair-practices-in-the-live-entertainment-market';

  SELECT id INTO m_executive_order_14254
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14254'
   LIMIT 1;

  IF m_executive_order_14254 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14254',
       'Combating Unfair Practices in the Live Entertainment Market',
       'Combating Unfair Practices in the Live Entertainment Market',
       'Signed 2025-03-31 and published at 90 FR 14699 on 2025-04-03. Directed the FTC and Justice Department to enforce competition and ticket-sales laws against scalpers and bots, and to pursue price transparency in ticket purchases.',
       NULL, TIMESTAMPTZ '2025-03-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14254", "frCitation": "90 FR 14699", "frDocumentNumber": "2025-05906"}'::jsonb)
    RETURNING id INTO m_executive_order_14254;
  END IF;

  IF m_executive_order_14254 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14254 AND issue_key = 'cost_living') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14254, 'cost_living', 75, true, 'yea_supports',
         'Section 2 directs enforcement of competition laws and the Better Online Ticket Sales Act, and FTC action on price transparency at all stages of the ticket-purchase process.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14254 AND issue_key = 'econ_corp_account') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14254, 'econ_corp_account', 55, false, 'yea_supports',
         'Section 1 describes unscrupulous middlemen and scalpers using bots to resell tickets at an enormous markup.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14254, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-31T00:00:00Z', u,
       'Signed Executive Order 14254 on 2025-03-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14254 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14254 document record, 90 FR 14699',
             'https://www.federalregister.gov/documents/2025/04/03/2025-05906/combating-unfair-practices-in-the-live-entertainment-market',
             'Signed 2025-03-31 and published 2025-04-03 at 90 FR 14699. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 27. Executive Order 14255 - Establishing the United States Investment Accelerator
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/03/2025-05908/establishing-the-united-states-investment-accelerator';
  us := 'https://www.federalregister.gov/documents/2025/04/03/2025-05908/establishing-the-united-states-investment-accelerator';

  SELECT id INTO m_executive_order_14255
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14255'
   LIMIT 1;

  IF m_executive_order_14255 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14255',
       'Establishing the United States Investment Accelerator',
       'Establishing the United States Investment Accelerator',
       'Signed 2025-03-31 and published at 90 FR 14701 on 2025-04-03. Established a Commerce Department office to facilitate investments above 1 billion dollars in the United States by helping investors navigate federal processes.',
       NULL, TIMESTAMPTZ '2025-03-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14255", "frCitation": "90 FR 14701", "frDocumentNumber": "2025-05908"}'::jsonb)
    RETURNING id INTO m_executive_order_14255;
  END IF;

  IF m_executive_order_14255 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14255 AND issue_key = 'econ_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14255, 'econ_growth', 80, true, 'yea_supports',
         'Section 3 directs establishment of the United States Investment Accelerator to facilitate and accelerate investments above 1 billion dollars.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14255 AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14255, 'permitting_reform', 60, false, 'yea_supports',
         'Section 1 says regulatory processes make investment harder and that overlapping requirements delay construction. Section 3 directs the office to help investors navigate regulatory processes.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14255 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14255, 'gov_regulation', 55, false, 'yea_supports',
         'Section 3(a) says the office shall reduce regulatory burdens where allowed by applicable law and work with states to reduce regulatory barriers.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14255 AND issue_key = 'chips_manufacturing') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14255, 'chips_manufacturing', 50, false, 'yea_supports',
         'Section 3(b) says the Investment Accelerator shall be responsible for the CHIPS Program Office within the Department of Commerce.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14255 AND issue_key = 'econ_smallbiz') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14255, 'econ_smallbiz', 35, false, 'yea_supports',
         'Section 2 says the policy is to unleash investment from our small businesses to the largest companies.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14255, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-31T00:00:00Z', u,
       'Signed Executive Order 14255 on 2025-03-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14255 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-03T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14255 document record, 90 FR 14701',
             'https://www.federalregister.gov/documents/2025/04/03/2025-05908/establishing-the-united-states-investment-accelerator',
             'Signed 2025-03-31 and published 2025-04-03 at 90 FR 14701. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-03T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 28. Executive Order 14256 - Further Amendment to Duties Addressing the Synthetic Opioid Supply Chain in the People's Republic of China as Applied to Low-Value Imports
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/07/2025-06027/further-amendment-to-duties-addressing-the-synthetic-opioid-supply-chain-in-the-peoples-republic-of';
  us := 'https://www.federalregister.gov/documents/2025/04/07/2025-06027/further-amendment-to-duties-addressing-the-synthetic-opioid-supply-chain-in-the-peoples-republic-of';

  SELECT id INTO m_executive_order_14256
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14256'
   LIMIT 1;

  IF m_executive_order_14256 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14256',
       'Further Amendment to Duties Addressing the Synthetic Opioid Supply Chain in the People''s Republic of China as Applied to Low-Value Imports',
       'Further Amendment to Duties Addressing the Synthetic Opioid Supply Chain in the People''s Republic of China as Applied to Low-Value Imports',
       'Signed 2025-04-02 and published at 90 FR 14899 on 2025-04-07. Ended duty-free treatment for low-value imports from China and Hong Kong and set duties on postal shipments, either 30 percent of value or a per-item charge.',
       NULL, TIMESTAMPTZ '2025-04-02T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14256", "frCitation": "90 FR 14899", "frDocumentNumber": "2025-06027"}'::jsonb)
    RETURNING id INTO m_executive_order_14256;
  END IF;

  IF m_executive_order_14256 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14256 AND issue_key = 'tariffs_china') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14256, 'tariffs_china', 85, true, 'yea_supports',
         'Section 1 ends duty-free de minimis treatment for products of the PRC and Hong Kong. Section 2(c) sets an ad valorem duty of 30 percent or a specific duty per postal item.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14256 AND issue_key = 'immig_fentanyl') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14256, 'immig_fentanyl', 70, false, 'yea_supports',
         'Section 1 says shippers based in the PRC hide illicit substances and that these exports play a significant role in the synthetic opioid crisis.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14256 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14256, 'china_policy', 60, false, 'yea_supports',
         'Section 1 applies the change to products of the PRC, which include products of Hong Kong.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14256 AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14256, 'tariffs_authority', 55, false, 'yea_opposes',
         'The order cites the International Emergency Economic Powers Act and sets duty rates on low-value products of the PRC.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14256 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14256, 'tariffs_prices', 50, false, 'yea_opposes',
         'Section 2 imposes duties on shipments valued at or under 800 dollars that would otherwise qualify for the de minimis exemption.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14256 AND issue_key = 'cost_living') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14256, 'cost_living', 40, false, 'yea_opposes',
         'Section 5 directs a report on the impact of the order on American industries, consumers, and supply chains.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14256, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-02T00:00:00Z', u,
       'Signed Executive Order 14256 on 2025-04-02. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14256 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-07T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14256 document record, 90 FR 14899',
             'https://www.federalregister.gov/documents/2025/04/07/2025-06027/further-amendment-to-duties-addressing-the-synthetic-opioid-supply-chain-in-the-peoples-republic-of',
             'Signed 2025-04-02 and published 2025-04-07 at 90 FR 14899. The register''s disposition record for this document reads: ''See: EO 14195, February 1, 2025; EO 14200, February 5, 2025; EO 14228, March 3, 2025; EO 14257, April 2, 2025; EO 14259, April 8, 2025 Superseded by: EO 14324, July 30, 2025 (in part)''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-07T00:00:00Z');
    END IF;
    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'superseded', TIMESTAMPTZ '2025-08-29T00:00:00Z',
             'President of the United States, by later executive order',
             'Federal Register — Executive Order 14324, Suspending Duty-Free De Minimis Treatment for All Countries, 90 FR 37775',
             'https://www.federalregister.gov/documents/2025/08/05/2025-14897/suspending-duty-free-de-minimis-treatment-for-all-countries',
             'The register''s disposition record for this document reads: ''Superseded by: EO 14324, July 30, 2025 (in part)''. Executive Order 14324, signed July 30, 2025 and published August 5, 2025, provides that its provisions "supersede section 2 of Executive Order 14256, as amended," for goods entered for consumption on or after August 29, 2025, replacing the China-specific low-value duty rules with a suspension of duty-free de minimis treatment for all countries. The supersession is partial, so this row records the replacement of the section 2 duty rules and not the end of the whole order. Read from Executive Order 14324 itself; this is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'superseded'
                            AND effective_at = TIMESTAMPTZ '2025-08-29T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 29. Executive Order 14258 - Extending the TikTok Enforcement Delay
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/09/2025-06162/extending-the-tiktok-enforcement-delay';
  us := 'https://www.federalregister.gov/documents/2025/04/09/2025-06162/extending-the-tiktok-enforcement-delay';

  SELECT id INTO m_executive_order_14258
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14258'
   LIMIT 1;

  IF m_executive_order_14258 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14258',
       'Extending the TikTok Enforcement Delay',
       'Extending the TikTok Enforcement Delay',
       'Signed 2025-04-04 and published at 90 FR 15209 on 2025-04-09. Extended the delay in enforcing the foreign-adversary applications law against TikTok until June 19, 2025, and barred penalties for earlier noncompliance.',
       NULL, TIMESTAMPTZ '2025-04-04T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14258", "frCitation": "90 FR 15209", "frDocumentNumber": "2025-06162"}'::jsonb)
    RETURNING id INTO m_executive_order_14258;
  END IF;

  IF m_executive_order_14258 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14258 AND issue_key = 'tiktok_ban') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14258, 'tiktok_ban', 85, true, 'yea_opposes',
         'Section 1(a) extends the enforcement delay until June 19, 2025, and directs the Justice Department not to enforce the Act during that period.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14258 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14258, 'china_policy', 50, false, 'yea_opposes',
         'Section 1 continues the non-enforcement of the Protecting Americans from Foreign Adversary Controlled Applications Act.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14258, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-04T00:00:00Z', u,
       'Signed Executive Order 14258 on 2025-04-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14258 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-09T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14258 document record, 90 FR 15209',
             'https://www.federalregister.gov/documents/2025/04/09/2025-06162/extending-the-tiktok-enforcement-delay',
             'Signed 2025-04-04 and published 2025-04-09 at 90 FR 15209. The register''s disposition record for this document reads: ''See: EO 14166, January 20, 2025; EO 14310, June 19, 2025; EO 14352, September 25, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-09T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 30. Executive Order 14259 - Amendment to Reciprocal Tariffs and Updated Duties as Applied to Low-Value Imports From the People's Republic of China
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/14/2025-06378/amendment-to-reciprocal-tariffs-and-updated-duties-as-applied-to-low-value-imports-from-the-peoples';
  us := 'https://www.federalregister.gov/documents/2025/04/14/2025-06378/amendment-to-reciprocal-tariffs-and-updated-duties-as-applied-to-low-value-imports-from-the-peoples';

  SELECT id INTO m_executive_order_14259
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14259'
   LIMIT 1;

  IF m_executive_order_14259 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14259',
       'Amendment to Reciprocal Tariffs and Updated Duties as Applied to Low-Value Imports From the People''s Republic of China',
       'Amendment to Reciprocal Tariffs and Updated Duties as Applied to Low-Value Imports From the People''s Republic of China',
       'Signed 2025-04-08 and published at 90 FR 15509 on 2025-04-14. Raised the reciprocal duty on imports from China from 34 percent to 84 percent after China announced retaliation, and raised duties on low-value Chinese shipments.',
       NULL, TIMESTAMPTZ '2025-04-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14259", "frCitation": "90 FR 15509", "frDocumentNumber": "2025-06378"}'::jsonb)
    RETURNING id INTO m_executive_order_14259;
  END IF;

  IF m_executive_order_14259 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14259 AND issue_key = 'tariffs_china') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14259, 'tariffs_china', 85, true, 'yea_supports',
         'Section 2 replaces 34 percent with 84 percent for China. Section 3 raises the low-value ad valorem duty from 30 percent to 90 percent and raises the per-item postal duties.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14259 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14259, 'china_policy', 60, false, 'yea_supports',
         'Section 1 says the PRC announced a 34 percent tariff on goods originating from the United States, and the order modifies duties in response.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14259 AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14259, 'tariffs_authority', 55, false, 'yea_opposes',
         'The order cites the International Emergency Economic Powers Act and modifies the Harmonized Tariff Schedule.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14259 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14259, 'tariffs_prices', 50, false, 'yea_opposes',
         'Sections 2 and 3 increase ad valorem and per-item duties on products of China.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14259 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14259, 'econ_trade', 45, false, 'yea_supports',
         'Section 1 says the modification is necessary to address the threat to national security and the economy.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14259, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-08T00:00:00Z', u,
       'Signed Executive Order 14259 on 2025-04-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14259 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14259 document record, 90 FR 15509',
             'https://www.federalregister.gov/documents/2025/04/14/2025-06378/amendment-to-reciprocal-tariffs-and-updated-duties-as-applied-to-low-value-imports-from-the-peoples',
             'Signed 2025-04-08 and published 2025-04-14 at 90 FR 15509. The register''s disposition record for this document reads: ''See: EO 14256, April 2, 2025; EO 14257, April 2, 2025; EO 14298, May 12, 2025; EO 14334, August 11, 2025; Notice of March 24, 2026 (91 FR 15517)''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 31. Executive Order 14262 - Strengthening the Reliability and Security of the United States Electric Grid
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/14/2025-06381/strengthening-the-reliability-and-security-of-the-united-states-electric-grid';
  us := 'https://www.federalregister.gov/documents/2025/04/14/2025-06381/strengthening-the-reliability-and-security-of-the-united-states-electric-grid';

  SELECT id INTO m_executive_order_14262
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14262'
   LIMIT 1;

  IF m_executive_order_14262 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14262',
       'Strengthening the Reliability and Security of the United States Electric Grid',
       'Strengthening the Reliability and Security of the United States Electric Grid',
       'Signed 2025-04-08 and published at 90 FR 15521 on 2025-04-14. Directed faster emergency orders to keep generation running during grid stress, a method to measure reserve margins, and steps to retain generation critical to reliability.',
       NULL, TIMESTAMPTZ '2025-04-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14262", "frCitation": "90 FR 15521", "frDocumentNumber": "2025-06381"}'::jsonb)
    RETURNING id INTO m_executive_order_14262;
  END IF;

  IF m_executive_order_14262 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14262 AND issue_key = 'grid_reliability') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14262, 'grid_reliability', 90, true, 'yea_supports',
         'Section 3(a) directs expedited processes for orders under the Federal Power Act during grid emergencies. Section 3(b) requires a reserve margin methodology. Section 3(c) directs a protocol to retain critical generation.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14262 AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14262, 'energy_production', 65, false, 'yea_supports',
         'Section 2 says the electric grid must utilize all available power generation resources, particularly secure, redundant fuel supplies capable of extended operations.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14262 AND issue_key = 'datacenter_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14262, 'datacenter_power', 50, false, 'yea_supports',
         'Section 1 says electricity demand is rising due to artificial intelligence data centers and domestic manufacturing.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14262, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-08T00:00:00Z', u,
       'Signed Executive Order 14262 on 2025-04-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14262 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-14T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14262 document record, 90 FR 15521',
             'https://www.federalregister.gov/documents/2025/04/14/2025-06381/strengthening-the-reliability-and-security-of-the-united-states-electric-grid',
             'Signed 2025-04-08 and published 2025-04-14 at 90 FR 15521. The register''s disposition record for this document reads: ''See: EO 14156, January 20, 2025; EO 14386, February 11, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-14T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 32. Executive Order 14263 - Addressing Risks From Susman Godfrey
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/15/2025-06458/addressing-risks-from-susman-godfrey';
  us := 'https://www.federalregister.gov/documents/2025/04/15/2025-06458/addressing-risks-from-susman-godfrey';

  SELECT id INTO m_executive_order_14263
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14263'
   LIMIT 1;

  IF m_executive_order_14263 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14263',
       'Addressing Risks From Susman Godfrey',
       'Addressing Risks From Susman Godfrey',
       'Signed 2025-04-09 and published at 90 FR 15615 on 2025-04-15. Suspended security clearances and moved to end federal contracts and benefits for Susman Godfrey, citing a program limited to students of color and race discrimination.',
       NULL, TIMESTAMPTZ '2025-04-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14263", "frCitation": "90 FR 15615", "frDocumentNumber": "2025-06458"}'::jsonb)
    RETURNING id INTO m_executive_order_14263;
  END IF;

  IF m_executive_order_14263 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14263 AND issue_key = 'end_dei') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14263, 'end_dei', 80, true, 'yea_supports',
         'Section 1 says Susman administers a program offering awards and opportunities only to students of color. Sections 2 and 3 suspend clearances and direct review of contracts.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14263 AND issue_key = 'election_integrity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14263, 'election_integrity', 50, false, 'yea_supports',
         'Section 1 says Susman spearheads efforts to weaponize the legal system and degrade the quality of American elections.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14263 AND issue_key = 'justice_balance') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14263, 'justice_balance', 50, false, 'yea_supports',
         'Section 3(b) cites Executive Order 14147, Ending the Weaponization of the Federal Government.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14263, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-09T00:00:00Z', u,
       'Signed Executive Order 14263 on 2025-04-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14263 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-15T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14263 document record, 90 FR 15615',
             'https://www.federalregister.gov/documents/2025/04/15/2025-06458/addressing-risks-from-susman-godfrey',
             'Signed 2025-04-09 and published 2025-04-15 at 90 FR 15615. The register''s disposition record for this document reads: ''See: EO 14147, January 20, 2025; EO 14230, March 6, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-15T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 33. Executive Order 14264 - Maintaining Acceptable Water Pressure in Showerheads
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/15/2025-06459/maintaining-acceptable-water-pressure-in-showerheads';
  us := 'https://www.federalregister.gov/documents/2025/04/15/2025-06459/maintaining-acceptable-water-pressure-in-showerheads';

  SELECT id INTO m_executive_order_14264
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14264'
   LIMIT 1;

  IF m_executive_order_14264 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14264',
       'Maintaining Acceptable Water Pressure in Showerheads',
       'Maintaining Acceptable Water Pressure in Showerheads',
       'Signed 2025-04-09 and published at 90 FR 15619 on 2025-04-15. Directed the Energy Secretary to rescind the 2021 rule defining showerhead, calling it an example of overregulation.',
       NULL, TIMESTAMPTZ '2025-04-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14264", "frCitation": "90 FR 15619", "frDocumentNumber": "2025-06459"}'::jsonb)
    RETURNING id INTO m_executive_order_14264;
  END IF;

  IF m_executive_order_14264 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14264 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14264, 'gov_regulation', 80, true, 'yea_supports',
         'Section 1 criticizes overregulation. Section 2 directs publication of a notice rescinding the definition of showerhead.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14264 AND issue_key = 'building_appliance_efficiency') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14264, 'building_appliance_efficiency', 60, false, 'yea_opposes',
         'Section 2 directs rescission of Energy Conservation Program: Definition of Showerhead, including the definition codified in federal regulation.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14264, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-09T00:00:00Z', u,
       'Signed Executive Order 14264 on 2025-04-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14264 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-15T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14264 document record, 90 FR 15619',
             'https://www.federalregister.gov/documents/2025/04/15/2025-06459/maintaining-acceptable-water-pressure-in-showerheads',
             'Signed 2025-04-09 and published 2025-04-15 at 90 FR 15619. The register''s disposition record for this document carries no cross-references, so nothing has revoked or superseded it and it stands as published. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-15T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 34. Executive Order 14265 - Modernizing Defense Acquisitions and Spurring Innovation in the Defense Industrial Base
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/15/2025-06461/modernizing-defense-acquisitions-and-spurring-innovation-in-the-defense-industrial-base';
  us := 'https://www.federalregister.gov/documents/2025/04/15/2025-06461/modernizing-defense-acquisitions-and-spurring-innovation-in-the-defense-industrial-base';

  SELECT id INTO m_executive_order_14265
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14265'
   LIMIT 1;

  IF m_executive_order_14265 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14265',
       'Modernizing Defense Acquisitions and Spurring Innovation in the Defense Industrial Base',
       'Modernizing Defense Acquisitions and Spurring Innovation in the Defense Industrial Base',
       'Signed 2025-04-09 and published at 90 FR 15621 on 2025-04-15. Ordered a plan to speed defense acquisition, reform the acquisition workforce, and review major defense programs for delay, cost overruns, or missed performance.',
       NULL, TIMESTAMPTZ '2025-04-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14265", "frCitation": "90 FR 15621", "frDocumentNumber": "2025-06461"}'::jsonb)
    RETURNING id INTO m_executive_order_14265;
  END IF;

  IF m_executive_order_14265 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14265 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14265, 'strong_defense', 90, true, 'yea_supports',
         'Section 2 sets a policy to accelerate defense procurement. Section 3 requires an acquisition reform plan. Section 6 requires review of major defense acquisition programs.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14265 AND issue_key = 'gov_waste') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14265, 'gov_waste', 55, false, 'yea_supports',
         'Section 6(a)(i) says programs more than 15 percent behind schedule or over cost will be considered for potential cancellation.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14265 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14265, 'gov_regulation', 45, false, 'yea_supports',
         'Section 4 directs review and revision of acquisition instructions, manuals, and regulations to eliminate unnecessary supplemental regulations.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14265, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-09T00:00:00Z', u,
       'Signed Executive Order 14265 on 2025-04-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14265 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-15T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14265 document record, 90 FR 15621',
             'https://www.federalregister.gov/documents/2025/04/15/2025-06461/modernizing-defense-acquisitions-and-spurring-innovation-in-the-defense-industrial-base',
             'Signed 2025-04-09 and published 2025-04-15 at 90 FR 15621. The register''s disposition record for this document reads: ''See: EO 14192, January 31, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-15T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 35. Executive Order 14266 - Modifying Reciprocal Tariff Rates To Reflect Trading Partner Retaliation and Alignment
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/15/2025-06462/modifying-reciprocal-tariff-rates-to-reflect-trading-partner-retaliation-and-alignment';
  us := 'https://www.federalregister.gov/documents/2025/04/15/2025-06462/modifying-reciprocal-tariff-rates-to-reflect-trading-partner-retaliation-and-alignment';

  SELECT id INTO m_executive_order_14266
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14266'
   LIMIT 1;

  IF m_executive_order_14266 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14266',
       'Modifying Reciprocal Tariff Rates To Reflect Trading Partner Retaliation and Alignment',
       'Modifying Reciprocal Tariff Rates To Reflect Trading Partner Retaliation and Alignment',
       'Signed 2025-04-09 and published at 90 FR 15625 on 2025-04-15. Raised the reciprocal duty on imports from China to 125 percent after further retaliation, and raised duties on low-value Chinese postal shipments.',
       NULL, TIMESTAMPTZ '2025-04-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14266", "frCitation": "90 FR 15625", "frDocumentNumber": "2025-06462"}'::jsonb)
    RETURNING id INTO m_executive_order_14266;
  END IF;

  IF m_executive_order_14266 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14266 AND issue_key = 'tariffs_china') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14266, 'tariffs_china', 85, true, 'yea_supports',
         'Section 3(b) replaces 84 percent with 125 percent for China. Section 4 raises the low-value duty rates.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14266 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14266, 'china_policy', 65, false, 'yea_supports',
         'Section 1 cites PRC retaliation and industrial policies that produced systemic excess manufacturing capacity.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14266 AND issue_key = 'tariffs_authority') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14266, 'tariffs_authority', 55, false, 'yea_opposes',
         'The order cites the International Emergency Economic Powers Act and modifies the Harmonized Tariff Schedule.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14266 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14266, 'econ_trade', 50, false, 'yea_supports',
         'Section 2 suspends country-specific rates until July 9, 2025, and applies an additional 10 percent duty to articles from those partners.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14266 AND issue_key = 'tariffs_prices') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14266, 'tariffs_prices', 45, false, 'yea_opposes',
         'Section 3 raises the China rate to 125 percent and section 4 raises low-value duties.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14266, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-09T00:00:00Z', u,
       'Signed Executive Order 14266 on 2025-04-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14266 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-15T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14266 document record, 90 FR 15625',
             'https://www.federalregister.gov/documents/2025/04/15/2025-06462/modifying-reciprocal-tariff-rates-to-reflect-trading-partner-retaliation-and-alignment',
             'Signed 2025-04-09 and published 2025-04-15 at 90 FR 15625. The register''s disposition record for this document reads: ''See: EO 14257, April 2, 2025; EO 14259, April 8, 2025; EO 14298, May 12, 2025; EO 14316, July 7, 2025; EO 14334, August 11, 2025; Notice of March 24, 2026 (91 FR 15517)''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-15T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 36. Executive Order 14267 - Reducing Anti-Competitive Regulatory Barriers
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/15/2025-06463/reducing-anti-competitive-regulatory-barriers';
  us := 'https://www.federalregister.gov/documents/2025/04/15/2025-06463/reducing-anti-competitive-regulatory-barriers';

  SELECT id INTO m_executive_order_14267
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14267'
   LIMIT 1;

  IF m_executive_order_14267 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14267',
       'Reducing Anti-Competitive Regulatory Barriers',
       'Reducing Anti-Competitive Regulatory Barriers',
       'Signed 2025-04-09 and published at 90 FR 15629 on 2025-04-15. Ordered agencies to identify regulations that limit competition or create barriers to entry and to recommend rescinding or modifying them.',
       NULL, TIMESTAMPTZ '2025-04-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14267", "frCitation": "90 FR 15629", "frDocumentNumber": "2025-06463"}'::jsonb)
    RETURNING id INTO m_executive_order_14267;
  END IF;

  IF m_executive_order_14267 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14267 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14267, 'gov_regulation', 85, true, 'yea_supports',
         'Section 3 directs agency heads to review regulations and identify those that limit competition, create barriers to entry, or facilitate monopolies.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14267 AND issue_key = 'econ_smallbiz') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14267, 'econ_smallbiz', 55, false, 'yea_supports',
         'Section 1 says regulations that reduce competition, entrepreneurship, and innovation should be eliminated.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14267 AND issue_key = 'econ_growth') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14267, 'econ_growth', 45, false, 'yea_supports',
         'Section 1 says the order commences the process for eliminating anti-competitive regulations to revitalize the American economy.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14267, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-09T00:00:00Z', u,
       'Signed Executive Order 14267 on 2025-04-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14267 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-15T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14267 document record, 90 FR 15629',
             'https://www.federalregister.gov/documents/2025/04/15/2025-06463/reducing-anti-competitive-regulatory-barriers',
             'Signed 2025-04-09 and published 2025-04-15 at 90 FR 15629. The register''s disposition record for this document reads: ''See: EO 12866, September 30, 1993; EO 14219, February 19, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-15T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 37. Executive Order 14268 - Reforming Foreign Defense Sales To Improve Speed and Accountability
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/15/2025-06464/reforming-foreign-defense-sales-to-improve-speed-and-accountability';
  us := 'https://www.federalregister.gov/documents/2025/04/15/2025-06464/reforming-foreign-defense-sales-to-improve-speed-and-accountability';

  SELECT id INTO m_executive_order_14268
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14268'
   LIMIT 1;

  IF m_executive_order_14268 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14268',
       'Reforming Foreign Defense Sales To Improve Speed and Accountability',
       'Reforming Foreign Defense Sales To Improve Speed and Accountability',
       'Signed 2025-04-09 and published at 90 FR 15631 on 2025-04-15. Directed reforms to speed foreign defense sales, name priority partners and equipment, and support the defense industrial base and allied burden-sharing.',
       NULL, TIMESTAMPTZ '2025-04-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14268", "frCitation": "90 FR 15631", "frDocumentNumber": "2025-06464"}'::jsonb)
    RETURNING id INTO m_executive_order_14268;
  END IF;

  IF m_executive_order_14268 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14268 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14268, 'strong_defense', 85, true, 'yea_supports',
         'Section 2 sets policy to improve accountability and speed in foreign defense sales. Section 3 directs lists of priority partners and end-items and review of export controls.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14268 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14268, 'gov_regulation', 45, false, 'yea_supports',
         'Section 2(c) says the policy is to reduce rules and regulations involved in the development, execution, and monitoring of foreign defense sales.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14268 AND issue_key = 'america_first_fp') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14268, 'america_first_fp', 40, false, 'yea_supports',
         'Section 3(b)(ii)(C) directs ensuring transfers advance allied burden-sharing, including increasing allies'' capacity to meet capability targets independently.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14268, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-09T00:00:00Z', u,
       'Signed Executive Order 14268 on 2025-04-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14268 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-15T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14268 document record, 90 FR 15631',
             'https://www.federalregister.gov/documents/2025/04/15/2025-06464/reforming-foreign-defense-sales-to-improve-speed-and-accountability',
             'Signed 2025-04-09 and published 2025-04-15 at 90 FR 15631. The register''s disposition record for this document reads: ''See: EO 14383, February 6, 2026; EO 14384, February 6, 2026''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-15T00:00:00Z');
    END IF;
  END IF;

  -- -----------------------------------------------------------------------------
  -- 38. Executive Order 14269 - Restoring America's Maritime Dominance
  -- -----------------------------------------------------------------------------
  u  := 'https://www.federalregister.gov/documents/2025/04/15/2025-06465/restoring-americas-maritime-dominance';
  us := 'https://www.federalregister.gov/documents/2025/04/15/2025-06465/restoring-americas-maritime-dominance';

  SELECT id INTO m_executive_order_14269
    FROM vr_measures
   WHERE measure_type = 'executive_order' AND chamber = 'executive'
     AND number = 'Executive Order 14269'
   LIMIT 1;

  IF m_executive_order_14269 IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('executive_order', NULL, 'executive', 'Executive Order 14269',
       'Restoring America''s Maritime Dominance',
       'Restoring America''s Maritime Dominance',
       'Signed 2025-04-09 and published at 90 FR 15635 on 2025-04-15. Ordered a Maritime Action Plan to rebuild shipbuilding, the maritime workforce, and the fleet of United States-flagged vessels needed in a crisis.',
       NULL, TIMESTAMPTZ '2025-04-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"executiveOrder": "14269", "frCitation": "90 FR 15635", "frDocumentNumber": "2025-06465"}'::jsonb)
    RETURNING id INTO m_executive_order_14269;
  END IF;

  IF m_executive_order_14269 IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14269 AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14269, 'strong_defense', 85, true, 'yea_supports',
         'Section 2 sets a policy to revitalize domestic maritime industries. Section 3 requires a Maritime Action Plan. Section 17 addresses vessels that can be called upon in times of crisis.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14269 AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14269, 'china_policy', 65, false, 'yea_supports',
         'Section 1 says the PRC produces about 50 percent of commercial ships globally. Section 5 addresses the Section 301 investigation of the PRC''s targeting of maritime, logistics, and shipbuilding sectors.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14269 AND issue_key = 'econ_trade') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14269, 'econ_trade', 55, false, 'yea_supports',
         'Section 6 directs steps to collect the Harbor Maintenance Fee and other charges. Section 7 directs engagement with allies and partners.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14269 AND issue_key = 'tariffs_china') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14269, 'tariffs_china', 50, false, 'yea_supports',
         'Section 5(b) directs the Trade Representative to consider tariffs on ship-to-shore cranes of PRC origin or made by companies influenced by a PRC national, and on other cargo handling equipment.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14269 AND issue_key = 'econ_workers') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14269, 'econ_workers', 45, false, 'yea_supports',
         'Section 13 directs a report on workforce challenges and recommendations on maritime education, training, and credentialing.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14269 AND issue_key = 'gov_regulation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14269, 'gov_regulation', 40, false, 'yea_supports',
         'Section 20 directs review of regulations on the domestic commercial maritime fleet and port access to determine where agencies may deregulate.', u);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_executive_order_14269 AND issue_key = 'infrastructure') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES
        (m_executive_order_14269, 'infrastructure', 35, false, 'yea_supports',
         'Section 4 includes port infrastructure among areas for investment and expansion of the Maritime Industrial Base.', u);
    END IF;

    INSERT INTO vr_positions
      (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES
      (m_executive_order_14269, 'trump', 'issued', true, TIMESTAMPTZ '2025-04-09T00:00:00Z', u,
       'Signed Executive Order 14269 on 2025-04-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;

    SELECT id INTO pos FROM vr_positions
     WHERE measure_id = m_executive_order_14269 AND politician_id = 'trump' AND action_type = 'issued'
     LIMIT 1;

    IF pos IS NOT NULL THEN
      INSERT INTO vr_exec_action_status
        (position_id, status, effective_at, authority, source_label, source_url, note)
      SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-15T00:00:00Z',
             'Issued by the President and published in the Federal Register',
             'Federal Register — Executive Order 14269 document record, 90 FR 15635',
             'https://www.federalregister.gov/documents/2025/04/15/2025-06465/restoring-americas-maritime-dominance',
             'Signed 2025-04-09 and published 2025-04-15 at 90 FR 15635. The register''s disposition record for this document reads: ''See: EO 14192, January 31, 2025''. None of those entries revokes or supersedes it, so it stands as published by later presidential action. This describes the document''s status in the register and is not a statement about any challenge to it.'
       WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status
                          WHERE position_id = pos AND status = 'in_force'
                            AND effective_at = TIMESTAMPTZ '2025-04-15T00:00:00Z');
    END IF;
  END IF;
END $$
