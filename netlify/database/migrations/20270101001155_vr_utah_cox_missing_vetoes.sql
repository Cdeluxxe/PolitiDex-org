-- pack-generation: derived
-- ─────────────────────────────────────────────────────────────────────────────
-- vr_measures / vr_measure_issues / vr_positions — Utah Gov. Spencer Cox
-- Signed Lens: Missing Whole-Bill Vetoes (9 mapped; 9 skipped; 2 already on file)
-- ─────────────────────────────────────────────────────────────────────────────
-- Primary sources: Utah State Legislature passedbills.asp (2021GS–2026GS) and
-- enrolled bill text on le.utah.gov, plus Gov. Cox's official veto letters.
-- Already scored: 2025GS H.B. 306 and 2025GS S.B. 296.
-- Skipped (no tracked PolitiDex issue or technical conflict with signed bill):
--   2024GS H.B. 144, H.B. 152, H.B. 239, S.B. 190, S.B. 244, S.B. 274;
--   2025GS H.B. 315, S.B. 37; 2026GS H.B. 164 (technical conflict with signed S.B. 117).
-- Idempotent via NOT EXISTS / ON CONFLICT.
-- ─────────────────────────────────────────────────────────────────────────────

-- 2021GS H.B. 98 · Local Government Building Regulation Amendments (Vetoed 2021-03-24)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 98' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2021GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 98', 'Local Government Building Regulation Amendments',
      'Local Government Building Regulation Amendments',
      'Would have allowed building permit applicants to hire independent third-party inspectors for building inspections and certificates of occupancy and exempted certain disaster-repair residential projects from local building code rules. Vetoed by Gov. Cox on March 24, 2021.',
      'vetoed', 'https://le.utah.gov/~2021/bills/static/HB0098.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2021GS', 'utahBill', 'HB0098',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2021/bills/hbillenr/HB0098.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'housing_build') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'housing_build', true, 'yea_supports',
      'Enrolled text lets residential and other building permit applicants use independent third-party inspectors and eases certain disaster-repair code requirements to speed housing construction.', 'https://le.utah.gov/~2021/bills/hbillenr/HB0098.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'permitting_reform') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'permitting_reform', false, 'yea_supports',
      'Enrolled text creates a third-party inspection and occupancy-certificate pathway to speed local building permit approvals.', 'https://le.utah.gov/~2021/bills/hbillenr/HB0098.htm');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'gov_vetoed', false, TIMESTAMPTZ '2021-03-24T00:00:00-06:00', 'https://le.utah.gov/~2021/bills/static/HB0098.html', 'Whole-bill veto (GVETO) by Gov. Cox on March 24, 2021.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- 2021GS S.B. 39 · Hemp Regulation Amendments (Vetoed 2021-03-24)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 39' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2021GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 39', 'Hemp Regulation Amendments',
      'Hemp Regulation Amendments',
      'Would have tightened Utah''s Hemp and Cannabinoid Act by requiring labs to test for THC analogs and outlawing sale or transport of cannabinoid products exceeding hemp THC limits. Vetoed by Gov. Cox on March 24, 2021.',
      'vetoed', 'https://le.utah.gov/~2021/bills/static/SB0039.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2021GS', 'utahBill', 'SB0039',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2021/bills/sbillenr/SB0039.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cannabis_reform') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'cannabis_reform', true, 'yea_opposes',
      'Enrolled text tightens restrictions on hemp-derived cannabinoids and THC analogs, making distribution or transport above the hemp THC cap unlawful.', 'https://le.utah.gov/~2021/bills/sbillenr/SB0039.htm');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'gov_vetoed', false, TIMESTAMPTZ '2021-03-24T00:00:00-06:00', 'https://le.utah.gov/~2021/bills/static/SB0039.html', 'Whole-bill veto (GVETO) by Gov. Cox on March 24, 2021.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- 2021GS S.B. 187 · Local Education Agency Policies Amendments (Vetoed 2021-03-24)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 187' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2021GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 187', 'Local Education Agency Policies Amendments',
      'Local Education Agency Policies Amendments',
      'Would have required the governor, local executives, and health departments to notify and meet with affected school districts and private schools before issuing public health orders affecting them. Vetoed by Gov. Cox on March 24, 2021.',
      'vetoed', 'https://le.utah.gov/~2021/bills/static/SB0187.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2021GS', 'utahBill', 'SB0187',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2021/bills/sbillenr/SB0187.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'medical_freedom') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'medical_freedom', true, 'yea_supports',
      'Enrolled text restricts how quickly the governor or health departments can impose public health orders on schools by requiring advance notice and consultation.', 'https://le.utah.gov/~2021/bills/sbillenr/SB0187.htm');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'gov_vetoed', false, TIMESTAMPTZ '2021-03-24T00:00:00-06:00', 'https://le.utah.gov/~2021/bills/static/SB0187.html', 'Whole-bill veto (GVETO) by Gov. Cox on March 24, 2021.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- 2021GS S.B. 228 · Electronic Free Speech Amendments (Vetoed 2021-03-23)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 228' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2021GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 228', 'Electronic Free Speech Amendments',
      'Electronic Free Speech Amendments',
      'Would have required social media platforms to disclose content-moderation rules, notify Utah users and the attorney general when moderating accounts, and provide an appeal process. Vetoed by Gov. Cox on March 23, 2021.',
      'vetoed', 'https://le.utah.gov/~2021/bills/static/SB0228.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2021GS', 'utahBill', 'SB0228',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2021/bills/sbillenr/SB0228.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tech_balance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'tech_balance', true, 'yea_supports',
      'Enrolled text imposes state transparency, notice, and appeal guardrails on social media corporations'' moderation practices.', 'https://le.utah.gov/~2021/bills/sbillenr/SB0228.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'free_speech') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'free_speech', false, 'yea_supports',
      'Enrolled text restricts social media platforms from moderating Utah users'' accounts without notice, disclosure, and an appeal right.', 'https://le.utah.gov/~2021/bills/sbillenr/SB0228.htm');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'gov_vetoed', false, TIMESTAMPTZ '2021-03-23T00:00:00-06:00', 'https://le.utah.gov/~2021/bills/static/SB0228.html', 'Whole-bill veto (GVETO) by Gov. Cox on March 23, 2021.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- 2022GS H.B. 11 · Student Eligibility in Interscholastic Activities (Vetoed 2022-03-25)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 11' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2022GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 11', 'Student Eligibility in Interscholastic Activities',
      'Student Eligibility in Interscholastic Activities',
      'Requires public schools to designate interscholastic athletic teams by sex and prohibits male-sex students from competing on female-designated teams. Vetoed by Gov. Cox on March 22, 2022; Legislature overrode the veto on March 25, 2022.',
      'enacted', 'https://le.utah.gov/~2022/bills/static/HB0011.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2022GS', 'utahBill', 'HB0011',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2022/bills/hbillenr/HB0011.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lgbtq_rights') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lgbtq_rights', true, 'yea_opposes',
      'Enrolled text bars transgender girls from competing on female-designated public school interscholastic sports teams.', 'https://le.utah.gov/~2022/bills/hbillenr/HB0011.htm');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'gov_vetoed', false, TIMESTAMPTZ '2022-03-25T00:00:00-06:00', 'https://le.utah.gov/~2022/bills/static/HB0011.html', 'Whole-bill veto (GVETO) by Gov. Cox (overridden by the Legislature on March 25, 2022).')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- 2024GS H.B. 412 · Legislative Auditor General Amendments (Vetoed 2024-03-21)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 412' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2024GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 412', 'Legislative Auditor General Amendments',
      'Legislative Auditor General Amendments',
      'Would have tightened executive-agency self-assessment and performance-measure reporting requirements under the legislative budget review process. Vetoed by Gov. Cox on March 21, 2024.',
      'vetoed', 'https://le.utah.gov/~2024/bills/static/HB0412.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2024GS', 'utahBill', 'HB0412',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2024/bills/hbillint/HB0412S01.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'audit_spending') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'audit_spending', true, 'yea_supports',
      'Enrolled text strengthens agency self-assessment and performance-measure reporting for legislative budget and audit oversight.', 'https://le.utah.gov/~2024/bills/hbillint/HB0412S01.htm');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'gov_vetoed', false, TIMESTAMPTZ '2024-03-21T00:00:00-06:00', 'https://le.utah.gov/~2024/bills/static/HB0412.html', 'Whole-bill veto (GVETO) by Gov. Cox on March 21, 2024.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- 2025GS S.B. 106 · Utah-Ireland Trade Commission (Vetoed 2025-03-27)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 106' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2025GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 106', 'Utah-Ireland Trade Commission',
      'Utah-Ireland Trade Commission',
      'Would have created a new 11-member statutory Utah-Ireland Trade Commission staffed by GOEO. Vetoed by Gov. Cox on March 27, 2025, citing the cost and administrative burden of adding another statutory state commission.',
      'vetoed', 'https://le.utah.gov/~2025/bills/static/SB0106.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2025GS', 'utahBill', 'SB0106',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2025/bills/sbillenr/SB0106.pdf'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_waste') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_waste', true, 'yea_opposes',
      'Enrolled text creates a new 11-member state-staffed trade commission in statute; Cox''s veto blocks adding another state board.', 'https://le.utah.gov/~2025/bills/sbillenr/SB0106.pdf');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'gov_vetoed', false, TIMESTAMPTZ '2025-03-27T00:00:00-06:00', 'https://le.utah.gov/~2025/bills/static/SB0106.html', 'Whole-bill veto (GVETO) by Gov. Cox on March 27, 2025.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- 2025GS S.B. 197 · Property Tax Amendments (Vetoed 2025-03-27)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 197' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2025GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah senate', 'S.B. 197', 'Property Tax Amendments',
      'Property Tax Amendments',
      'Would have barred new taxpayers from the homeowner''s property tax credit after 2026 and ended annual inflation adjustments for that credit while revising renter credits and deferrals. Vetoed by Gov. Cox on March 27, 2025 to protect vulnerable seniors'' property tax relief.',
      'vetoed', 'https://le.utah.gov/~2025/bills/static/SB0197.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2025GS', 'utahBill', 'SB0197',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2025/bills/sbillenr/SB0197.pdf'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'prop_tax') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'prop_tax', true, 'yea_opposes',
      'Enrolled text prohibits new claimants from receiving the homeowner''s property tax credit after 2026 and removes annual inflation adjustments for that credit.', 'https://le.utah.gov/~2025/bills/sbillenr/SB0197.pdf');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lower_taxes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lower_taxes', false, 'yea_opposes',
      'Enrolled text narrows homeowner property tax credit eligibility and cuts inflation indexing, reducing tax relief for seniors.', 'https://le.utah.gov/~2025/bills/sbillenr/SB0197.pdf');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'gov_vetoed', false, TIMESTAMPTZ '2025-03-27T00:00:00-06:00', 'https://le.utah.gov/~2025/bills/static/SB0197.html', 'Whole-bill veto (GVETO) by Gov. Cox on March 27, 2025.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- 2026GS H.B. 462 · School Bus Internet Access (Vetoed 2026-03-26)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 462' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', NULL, 'utah house', 'H.B. 462', 'School Bus Internet Access',
      'School Bus Internet Access',
      'Would have created a state grant program to install internet access on rural school buses for students'' devices. Vetoed by Gov. Cox on March 26, 2026 to avoid building state infrastructure that encourages more student screen time.',
      'vetoed', 'https://le.utah.gov/~2026/bills/static/HB0462.html', 'Utah State Legislature',
      jsonb_build_object('utahSession', '2026GS', 'utahBill', 'HB0462',
        'mappingReadFrom', 'enrolled', 'mappingTextUrl', 'https://le.utah.gov/~2026/bills/hbillenr/HB0462.pdf'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tech_balance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'tech_balance', true, 'yea_opposes',
      'Enrolled text funds internet connectivity on rural school buses for student devices; Cox vetoed it explicitly to curb youth screen time and promote healthier tech balance.', 'https://le.utah.gov/~2026/bills/hbillenr/HB0462.pdf');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'gov_vetoed', false, TIMESTAMPTZ '2026-03-26T00:00:00-06:00', 'https://le.utah.gov/~2026/bills/static/HB0462.html', 'Whole-bill veto (GVETO) by Gov. Cox on March 26, 2026.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

