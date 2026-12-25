-- ─────────────────────────────────────────────────────────────────────────────
-- vr_measures / vr_measure_issues / vr_positions — Utah Pilot: Gov. Spencer Cox
-- Great Salt Lake Word vs Action Record (7 enacted Utah bills + H.B. 307 tag)
-- ─────────────────────────────────────────────────────────────────────────────
-- Adds 7 verified enacted Utah bills (2023GS H.B. 491, H.B. 349, H.B. 220;
-- 2024GS H.B. 453; 2025GS H.B. 446, H.B. 285; 2026GS H.B. 392) with full
-- canonical issue mappings, verified le.utah.gov section citations, and
-- Gov. Spencer Cox's gov_signed executive acts, plus the enviro_balance
-- mapping for 2023GS H.B. 307. Idempotent via NOT EXISTS / ON CONFLICT.
-- ─────────────────────────────────────────────────────────────────────────────

-- 2023GS H.B. 307 · Utah Water Ways (add enviro_balance mapping with verified Sec. 1 citation)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 307' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2023GS' LIMIT 1;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                    WHERE measure_id = m_id AND issue_key = 'enviro_balance') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
        support_meaning, rationale, source_url)
      VALUES (m_id, 'enviro_balance', 60, false,
        'yea_supports', 'Section 1 enacts Utah Code 79-2-407 creating Utah Water Ways, a public-private nonprofit partnership coordinating statewide water-conservation education and collaboration.',
        'https://le.utah.gov/~2023/bills/hbillenr/HB0307.htm');
    END IF;
  END IF;
END $$;

-- 2023GS H.B. 491 · Amendments Related to the Great Salt Lake (Great Salt Lake Commissioner Act)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 491' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2023GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 491', 'Amendments Related to the Great Salt Lake',
      'Amendments Related to the Great Salt Lake',
      'Enacts the Great Salt Lake Commissioner Act, establishing an appointed commissioner to coordinate strategic lake-level recovery and water-conservation actions across state agencies.',
      'enacted', 'https://le.utah.gov/~2023/bills/hbillenr/HB0491.htm', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2023GS', 'utahBill', 'HB0491',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2023/bills/hbillenr/HB0491.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 80, true, 'yea_supports',
      'Section 11 enacts Title 73, Chapter 32, the Great Salt Lake Commissioner Act, establishing an appointed commissioner to coordinate strategic lake-level recovery and water-conservation actions.',
      'https://le.utah.gov/~2023/bills/hbillenr/HB0491.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_preserve') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_preserve', 65, false, 'yea_supports',
      'Section 4 amends Utah Code 65A-10-1 and Sections 5-8 amend sovereign-land provisions directing coordinated stewardship and strategic planning for the Great Salt Lake ecosystem and lakebed.',
      'https://le.utah.gov/~2023/bills/hbillenr/HB0491.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'enviro_balance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'enviro_balance', 60, false, 'yea_supports',
      'Section 12 enacts Utah Code 73-32-201 pairing statutory Great Salt Lake recovery authority with cross-agency coordination involving water users, agriculture, and local communities.',
      'https://le.utah.gov/~2023/bills/hbillenr/HB0491.htm');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note) VALUES
    (m_id, 'cox', 'gov_signed', true, '2023-03-14T00:00:00-06:00'::timestamptz, 'https://le.utah.gov/~2023/bills/static/HB0491.html', 'Governor Signed · 2023-03-14 · le.utah.gov bill status action history')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- 2023GS H.B. 349 · Water Reuse Projects Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 349' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2023GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 349', 'Water Reuse Projects Amendments',
      'Water Reuse Projects Amendments',
      'Prohibits approval of water reuse projects that would diminish flows to the Great Salt Lake unless narrow statutory exceptions are met.',
      'enacted', 'https://le.utah.gov/~2023/bills/hbillenr/HB0349.htm', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2023GS', 'utahBill', 'HB0349',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2023/bills/hbillenr/HB0349.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 75, true, 'yea_supports',
      'Section 4 enacts Utah Code 73-3c-103 prohibiting approval of water reuse projects that diminish flows to the Great Salt Lake unless narrow statutory exceptions are met.',
      'https://le.utah.gov/~2023/bills/hbillenr/HB0349.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water_storage') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water_storage', 65, false, 'yea_supports',
      'Section 5 amends Utah Code 73-3c-301 setting Division of Water Quality approval standards and rulemaking governing municipal water-reuse infrastructure projects.',
      'https://le.utah.gov/~2023/bills/hbillenr/HB0349.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'enviro_balance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'enviro_balance', 60, false, 'yea_supports',
      'Section 6 amends Utah Code 73-3c-302 balancing municipal water-reuse project approvals against downstream watershed impacts on the Great Salt Lake.',
      'https://le.utah.gov/~2023/bills/hbillenr/HB0349.htm');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note) VALUES
    (m_id, 'cox', 'gov_signed', true, '2023-03-14T00:00:00-06:00'::timestamptz, 'https://le.utah.gov/~2023/bills/static/HB0349.html', 'Governor Signed · 2023-03-14 · le.utah.gov bill status action history')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- 2023GS H.B. 220 · Emissions Reduction Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 220' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2023GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 220', 'Emissions Reduction Amendments',
      'Emissions Reduction Amendments',
      'Requires the Utah Division of Air Quality to inventory halogen emissions, complete a reduction plan, recommend limits, and publish the findings publicly.',
      'enacted', 'https://le.utah.gov/~2023/bills/hbillenr/HB0220.htm', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2023GS', 'utahBill', 'HB0220',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2023/bills/hbillenr/HB0220.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'air_quality') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'air_quality', 75, true, 'yea_supports',
      'Section 1 enacts Utah Code 19-2a-107 requiring the Division of Air Quality to inventory halogen emissions, complete an emissions reduction plan, and recommend halogen-emission limits.',
      'https://le.utah.gov/~2023/bills/hbillenr/HB0220.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'enviro_balance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'enviro_balance', 60, false, 'yea_supports',
      'Section 1 enacts Utah Code 19-2a-107 targeting industrial halogen air pollution along the Great Salt Lake airshed through state-level inventory and reduction planning.',
      'https://le.utah.gov/~2023/bills/hbillenr/HB0220.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 60, false, 'yea_supports',
      'Section 1 enacts Utah Code 19-2a-107 mandating public publication of the halogen emissions inventory, reduction plan, and recommended standards on the Division of Air Quality website.',
      'https://le.utah.gov/~2023/bills/hbillenr/HB0220.htm');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note) VALUES
    (m_id, 'cox', 'gov_signed', true, '2023-03-14T00:00:00-06:00'::timestamptz, 'https://le.utah.gov/~2023/bills/static/HB0220.html', 'Governor Signed · 2023-03-14 · le.utah.gov bill status action history')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- 2024GS H.B. 453 · Great Salt Lake Revisions
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 453' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2024GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 453', 'Great Salt Lake Revisions',
      'Great Salt Lake Revisions',
      'Enacts the Great Salt Lake Preservation Act, tightening mineral-extraction water limits, royalty terms, severance taxes, and shepherding of saved water to the lake.',
      'enacted', 'https://le.utah.gov/~2024/bills/hbillint/HB0453S04.htm', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2024GS', 'utahBill', 'HB0453',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2024/bills/hbillint/HB0453S04.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 80, true, 'yea_supports',
      'Section 11 enacts Title 65A, Chapter 17, the Great Salt Lake Preservation Act, tightening water-distribution management, mineral-extraction water limits, and shepherding of saved water.',
      'https://le.utah.gov/~2024/bills/hbillint/HB0453S04.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_preserve') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_preserve', 70, false, 'yea_supports',
      'Section 12 renumbers and amends Utah Code 65A-17-102 restricting mineral-extraction impacts on sovereign Great Salt Lake lands and providing for forfeiture of unused extraction rights.',
      'https://le.utah.gov/~2024/bills/hbillint/HB0453S04.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_energy', 65, false, 'yea_supports',
      'Section 10 amends Utah Code 65A-6-4 setting production limits, mineral-lease terms, and royalty-agreement rules for Great Salt Lake mineral and element extraction.',
      'https://le.utah.gov/~2024/bills/hbillint/HB0453S04.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'corporate_tax_rate') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'corporate_tax_rate', 65, false, 'yea_supports',
      'Section 4 amends Utah Code 59-5-202 modifying severance-tax rules on Great Salt Lake mineral and element extraction.',
      'https://le.utah.gov/~2024/bills/hbillint/HB0453S04.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'enviro_balance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'enviro_balance', 60, false, 'yea_supports',
      'Section 10 amends Utah Code 65A-6-4 tying royalty discounts and lease flexibility to conservation-compliant extraction practices on the Great Salt Lake.',
      'https://le.utah.gov/~2024/bills/hbillint/HB0453S04.htm');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note) VALUES
    (m_id, 'cox', 'gov_signed', true, '2024-03-12T00:00:00-06:00'::timestamptz, 'https://le.utah.gov/~2024/bills/static/HB0453.html', 'Governor Signed · 2024-03-12 · le.utah.gov bill status action history')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- 2025GS H.B. 446 · Great Salt Lake Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 446' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2025GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 446', 'Great Salt Lake Amendments',
      'Great Salt Lake Amendments',
      'Updates adaptive-management berm rules, feasibility assessments, and Great Salt Lake Commissioner powers to manage lake levels and salinity.',
      'enacted', 'https://le.utah.gov/~2025/bills/static/HB0446.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2025GS', 'utahBill', 'HB0446',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/Session/2025/bills/enrolled/HB0446.xml'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 75, true, 'yea_supports',
      'Section 6 amends Utah Code 73-32-202 updating Great Salt Lake Commissioner duties, adaptive-management berm rules, and tools to manage lake levels and salinity.',
      'https://le.utah.gov/~2025/bills/static/HB0446.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_preserve') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_preserve', 65, false, 'yea_supports',
      'Section 4 amends Utah Code 65A-17-201 modifying division management responsibilities and feasibility assessments for activities affecting the Great Salt Lake sovereign bed.',
      'https://le.utah.gov/~2025/bills/static/HB0446.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_energy', 60, false, 'yea_supports',
      'Section 1 amends Utah Code 59-5-203 clarifying metalliferous-compound taxable value for Great Salt Lake mineral-extraction severance-tax administration.',
      'https://le.utah.gov/~2025/bills/static/HB0446.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'enviro_balance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'enviro_balance', 60, false, 'yea_supports',
      'Section 2 amends Utah Code 63G-6a-107.6 refining procurement exceptions and operational tools for the Great Salt Lake Commissioner to execute lake-recovery projects.',
      'https://le.utah.gov/~2025/bills/static/HB0446.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note) VALUES
    (m_id, 'cox', 'gov_signed', true, '2025-03-24T00:00:00-06:00'::timestamptz, 'https://le.utah.gov/~2025/bills/static/HB0446.html', 'Governor Signed · 2025-03-24 · le.utah.gov bill status action history')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- 2025GS H.B. 285 · Water Infrastructure Modifications
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 285' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2025GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 285', 'Water Infrastructure Modifications',
      'Water Infrastructure Modifications',
      'Consolidates state water-financing accounts into the Water Infrastructure Fund, requires capital asset management plans, and modifies project prioritization.',
      'enacted', 'https://le.utah.gov/~2025/bills/static/HB0285.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2025GS', 'utahBill', 'HB0285',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/Session/2025/bills/enrolled/HB0285.xml'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water_storage') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water_storage', 75, true, 'yea_supports',
      'Section 9 amends Utah Code 73-10g-107 for the Water Infrastructure Fund and Section 18 repeals the Cities Water Loan Fund, authorizing transfers among state water accounts.',
      'https://le.utah.gov/~2025/bills/static/HB0285.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 65, false, 'yea_supports',
      'Section 11 enacts Utah Code 73-10g-502.5 requiring capital asset management and reserve funding analysis for public water systems.',
      'https://le.utah.gov/~2025/bills/static/HB0285.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'infrastructure') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'infrastructure', 65, false, 'yea_supports',
      'Section 14 amends Utah Code 73-10g-603 establishing ranking and prioritization rules for major public water-infrastructure projects.',
      'https://le.utah.gov/~2025/bills/static/HB0285.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note) VALUES
    (m_id, 'cox', 'gov_signed', true, '2025-03-24T00:00:00-06:00'::timestamptz, 'https://le.utah.gov/~2025/bills/static/HB0285.html', 'Governor Signed · 2025-03-24 · le.utah.gov bill status action history')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- 2026GS H.B. 392 · District Court Amendments
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 392' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 392', 'District Court Amendments',
      'District Court Amendments',
      'Allows the attorney general, governor, or Legislature to convene a three-judge district court panel bypassing venue rules, with direct appeal to the Utah Supreme Court.',
      'enacted', 'https://le.utah.gov/~2026/bills/static/HB0392.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2026GS', 'utahBill', 'HB0392',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/Session/2026/bills/enrolled/HB0392.xml'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'judicial_check') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'judicial_check', 75, true, 'yea_opposes',
      'Section 3 amends Utah Code 78A-5-102 allowing state officials to convene a randomly selected three-judge district court panel bypassing venue rules, with direct Supreme Court appeal under Section 2.',
      'https://le.utah.gov/~2026/bills/static/HB0392.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 65, false, 'yea_opposes',
      'Section 3 amends Utah Code 78A-5-102 establishing the three-judge panel reassignment mechanism invoked by the State of Utah in the Great Salt Lake public-trust lawsuit.',
      'https://le.utah.gov/~2026/bills/static/HB0392.html');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 65, false, 'yea_opposes',
      'Section 1 enacts Utah Code 67-5-41 granting the attorney general an unconditional right to intervene in civil actions challenging state statutes.',
      'https://le.utah.gov/~2026/bills/static/HB0392.html');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note) VALUES
    (m_id, 'cox', 'gov_signed', true, '2026-02-13T00:00:00-07:00'::timestamptz, 'https://le.utah.gov/~2026/bills/static/HB0392.html', 'Governor Signed · 2026-02-13 · le.utah.gov bill status action history')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;
