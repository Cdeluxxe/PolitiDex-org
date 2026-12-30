-- Executive Enactment Record, wave 35: signed 119th Congress laws on household costs,
-- taxes, tariffs and housing, plus the child tax credit section of Public Law 119-21.
-- Curated source of truth: db/exec-action-seed.json. Additive and idempotent.
-- Existing mappings are re-asserted only if missing. H.R. 2347 receives the curated
-- mappings of the same text held on S. 5653, the record that carries the Senate passage
-- of H.R. 2347; House roll 332 sits on the H.R. 2347 row and is read through them too.
-- pack-generation: derived

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 1' ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN RETURN; END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'child_tax_credit') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'child_tax_credit', 45, false, 'yea_supports', 'Sec. 70104 of Public Law 119-21 removes the 2025 expiry of the expanded child tax credit, raises it from $2,000 to $2,200 and indexes it to inflation; it also requires a Social Security number for at least one parent.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ21/html/PLAW-119publ21.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Child tax credit made permanent') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Child tax credit made permanent', 'Sec. 70104 of Public Law 119-21 removes the 2025 expiry of the expanded child tax credit, raises it from $2,000 to $2,200 and indexes it to inflation; it also requires a Social Security number for at least one parent.', 'child_tax_credit', 'yea_supports', 'https://www.govinfo.gov/content/pkg/PLAW-119publ21/html/PLAW-119publ21.htm', 400);
  END IF;
END $$;

-- H.R. 5371, Public Law 119-37
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 5371' ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN RETURN; END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'snap_benefits') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'snap_benefits', false, 'yea_supports', 'Div. B, Title IV appropriates $107,481,218,000 for the Supplemental Nutrition Assistance Program.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ37/html/PLAW-119publ37.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'family_support') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'family_support', false, 'yea_supports', 'Div. B, Title IV appropriates $8,200,000,000 for WIC and $37,841,674,000 for child nutrition programs.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ37/html/PLAW-119publ37.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'farm_programs') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'farm_programs', false, 'yea_supports', 'Div. E, Sec. 5002 extends the authorities of the Agriculture Improvement Act of 2018 until at least September 30, 2026.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ37/html/PLAW-119publ37.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'healthcare') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'healthcare', false, 'yea_supports', 'Div. F, Sec. 6101 extends community health center funding and Sec. 6208 extends Medicare telehealth flexibilities through January 30, 2026.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ37/html/PLAW-119publ37.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'health_rural') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'health_rural', false, 'yea_supports', 'Div. F, Sec. 6202 extends the Medicare-Dependent Hospital program.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ37/html/PLAW-119publ37.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'medicare') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'medicare', false, 'yea_supports', 'Div. F, Title II, including Secs. 6202 and 6208, extends Medicare programs.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ37/html/PLAW-119publ37.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'pandemic_preparedness', false, 'yea_supports', 'Div. F, Sec. 6103 extends Public Health Service Act health security authorities.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ37/html/PLAW-119publ37.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'homeless') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'homeless', false, 'yea_supports', 'Div. G, Secs. 7301 to 7304 extend homeless veteran programs; Sec. 7303 provides $660,000,000 for fiscal year 2026.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ37/html/PLAW-119publ37.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'veterans') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'veterans', false, 'yea_supports', 'Div. D, Title II funds VA medical services and Div. G extends VA authorities.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ37/html/PLAW-119publ37.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'housing_support') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'housing_support', false, 'yea_supports', 'Div. B, Title III appropriates $1,715,000,000 for the rural rental assistance program.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ37/html/PLAW-119publ37.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cannabis_reform') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'cannabis_reform', false, 'yea_opposes', 'Div. B, Sec. 781 redefines hemp to count total THC and excludes final products with more than 0.4 milligrams of total THC per container.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ37/html/PLAW-119publ37.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gmo_rules') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gmo_rules', false, 'yea_supports', 'Div. B, Sec. 761 requires that wording for engineered animals approved before February 19, 2019.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ37/html/PLAW-119publ37.htm');
  END IF;
END $$;

-- H.R. 2347, Public Law 119-155
DO $$
DECLARE m_id integer; pos integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 2347' ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title, short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 2347', 'Bipartisan American Affordability and Jobs Act of 2026', 'Bipartisan American Affordability and Jobs Act of 2026', 'Public Law 119-155, approved 2026-12-03. Gives federal agencies two years for a full environmental review and one year for a shorter one, and limits lawsuits over permits to 150 days.', TIMESTAMPTZ '2025-03-25T00:00:00Z', 'enacted', 'https://www.congress.gov/bill/119th-congress/house-bill/2347', 'Congress.gov', '{"billType":"hr","billNumber":"2347","congress":"119","publicLaw":"119-155"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url, review_status)
  SELECT m_id, i.issue_key, i.weight, false, i.support_meaning, i.rationale, 'https://www.govinfo.gov/content/pkg/BILLS-119hr2347enr/html/BILLS-119hr2347enr.htm', i.review_status
    FROM vr_measure_issues i JOIN vr_measures s ON s.id = i.measure_id
   WHERE s.chamber = 'senate' AND s.congress = 119 AND s.number = 'S. 5653'
  ON CONFLICT (measure_id, issue_key, support_meaning) DO NOTHING;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'permitting_reform') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'permitting_reform', false, 'yea_supports', 'Sec. 1106 sets deadlines for environmental reviews and Sec. 1110 limits judicial review of them to 150 days.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2347enr/html/BILLS-119hr2347enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cost_living') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'cost_living', false, 'yea_supports', 'Sec. 2107 (Ratepayer Protection) requires data center customers to bear the transmission costs they cause and provides that no portion of the retail incremental cost may be allocated to, or recovered in the rates of, any other customer.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2347enr/html/BILLS-119hr2347enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', false, 'yea_supports', 'Sec. 2107 directs FERC to revise its transmission pricing policy so computational load customers pay the costs of serving them.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2347enr/html/BILLS-119hr2347enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'energy_production', false, 'yea_supports', 'Sec. 1401 keeps issued federal permits in place, Sec. 2211 removes the federal drilling permit for certain wells on non-federal land, and Sec. 2108 opens markets to dispatchable behind-the-meter resources.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2347enr/html/BILLS-119hr2347enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_energy', false, 'yea_supports', 'Sec. 2223 moves geothermal lease sales to every year and Sec. 2215 lets a mining claimant locate the mill sites reasonably necessary.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2347enr/html/BILLS-119hr2347enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_preserve') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_preserve', false, 'yea_opposes', 'Sec. 1302 shortens Endangered Species Act consultation timelines and Sec. 2251 allows rights-of-way inside certain protected offshore areas.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2347enr/html/BILLS-119hr2347enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'states_federal_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'states_federal_power', false, 'yea_opposes', 'Sec. 1202 limits state Clean Water Act certifications and Sec. 2101 widens FERC authority to permit interstate transmission lines.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2347enr/html/BILLS-119hr2347enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'judicial_check') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'judicial_check', false, 'yea_opposes', 'Sec. 1110 makes remand without vacatur or an injunction the remedy for a NEPA violation, with a narrow exception.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2347enr/html/BILLS-119hr2347enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'infrastructure') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'infrastructure', false, 'yea_supports', 'Sec. 2101 directs FERC to issue construction permits for interstate transmission facilities found to be in the national interest.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2347enr/html/BILLS-119hr2347enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'enviro_balance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'enviro_balance', false, 'yea_supports', 'Sec. 1602 expands and reauthorizes EPA brownfield revitalization grants.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2347enr/html/BILLS-119hr2347enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', false, 'yea_supports', 'Sec. 1132 creates a public environmental review and permitting tracker and Sec. 2114 requires collection of data on computational load.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2347enr/html/BILLS-119hr2347enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'disaster_resilience') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'disaster_resilience', false, 'yea_supports', 'Sec. 1601 treats prescribed fire as an exceptional event for air quality data.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2347enr/html/BILLS-119hr2347enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'nuclear_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'nuclear_power', false, 'yea_supports', 'Sec. 1501 drops mandatory hearings for uncontested reactor licenses and Sec. 1502 allows construction of enrichment facilities before a license issues.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2347enr/html/BILLS-119hr2347enr.htm');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'trump', 'signed', true, TIMESTAMPTZ '2026-12-03T00:00:00Z', 'https://www.congress.gov/bill/119th-congress/house-bill/2347', 'Signed H.R. 2347 (119th Congress) into law as Public Law 119-155 on 2026-12-03.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'signed' LIMIT 1;
  INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
  SELECT pos, 'in_force', TIMESTAMPTZ '2026-12-03T00:00:00Z', 'Passed by Congress and signed by the President', 'GovInfo: H.R. 2347 enrolled text as published by GPO', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2347enr/html/BILLS-119hr2347enr.htm', 'Enacted as Public Law 119-155, approved December 3, 2026. Nothing on file repeals it. This states that the law exists and stands as published; it is not a statement about any challenge to it.'
   WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-12-03T00:00:00Z');
END $$;

-- H.J.Res. 88, Public Law 119-16
DO $$
DECLARE m_id integer; pos integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'house' AND congress = 119 AND number = 'H.J.Res. 88' ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title, short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('resolution', 119, 'house', 'H.J.Res. 88', 'Disapproving the EPA waiver for California''s Advanced Clean Cars II rule', 'Disapproving the EPA waiver for California''s Advanced Clean Cars II rule', 'Public Law 119-16, approved 2025-06-12. Ended the federal approval behind California''s rule that a growing share of new cars sold had to be electric or other zero-emission vehicles.', TIMESTAMPTZ '2025-04-02T00:00:00Z', 'enacted', 'https://www.congress.gov/bill/119th-congress/house-joint-resolution/88', 'Congress.gov', '{"billType":"hjres","billNumber":"88","congress":"119","publicLaw":"119-16"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'trump', 'signed', true, TIMESTAMPTZ '2025-06-12T00:00:00Z', 'https://www.congress.gov/bill/119th-congress/house-joint-resolution/88', 'Signed H.J.Res. 88 (119th Congress) into law as Public Law 119-16 on 2025-06-12.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'signed' LIMIT 1;
  INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
  SELECT pos, 'in_force', TIMESTAMPTZ '2025-06-12T00:00:00Z', 'Passed by Congress and signed by the President', 'GovInfo: Public Law 119-16, enrolled text as published by GPO', 'https://www.govinfo.gov/content/pkg/PLAW-119publ16/html/PLAW-119publ16.htm', 'Enacted as Public Law 119-16, approved June 12, 2025. Nothing on file repeals it. This states that the law exists and stands as published; it is not a statement about any challenge to it.'
   WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-06-12T00:00:00Z');
END $$;

-- H.J.Res. 89, Public Law 119-17
DO $$
DECLARE m_id integer; pos integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'house' AND congress = 119 AND number = 'H.J.Res. 89' ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title, short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('resolution', 119, 'house', 'H.J.Res. 89', 'Disapproving the EPA waiver for California''s Omnibus Low NOx truck rule', 'Disapproving the EPA waiver for California''s Omnibus Low NOx truck rule', 'Public Law 119-17, approved 2025-06-12. Ended the federal approval for California''s stricter smog limits on new truck and bus engines.', TIMESTAMPTZ '2025-04-02T00:00:00Z', 'enacted', 'https://www.congress.gov/bill/119th-congress/house-joint-resolution/89', 'Congress.gov', '{"billType":"hjres","billNumber":"89","congress":"119","publicLaw":"119-17"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'trump', 'signed', true, TIMESTAMPTZ '2025-06-12T00:00:00Z', 'https://www.congress.gov/bill/119th-congress/house-joint-resolution/89', 'Signed H.J.Res. 89 (119th Congress) into law as Public Law 119-17 on 2025-06-12.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'signed' LIMIT 1;
  INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
  SELECT pos, 'in_force', TIMESTAMPTZ '2025-06-12T00:00:00Z', 'Passed by Congress and signed by the President', 'GovInfo: Public Law 119-17, enrolled text as published by GPO', 'https://www.govinfo.gov/content/pkg/PLAW-119publ17/html/PLAW-119publ17.htm', 'Enacted as Public Law 119-17, approved June 12, 2025. Nothing on file repeals it. This states that the law exists and stands as published; it is not a statement about any challenge to it.'
   WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-06-12T00:00:00Z');
END $$;

-- H.J.Res. 142, Public Law 119-78
DO $$
DECLARE m_id integer; pos integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'house' AND congress = 119 AND number = 'H.J.Res. 142' ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title, short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('resolution', 119, 'house', 'H.J.Res. 142', 'Disapproving the D.C. Income and Franchise Tax Conformity and Revision Temporary Amendment Act of 2025', 'Disapproving the D.C. Income and Franchise Tax Conformity and Revision Temporary Amendment Act of 2025', 'Public Law 119-78, approved 2026-02-18. Cancelled a tax law passed by Washington, D.C.''s elected council.', TIMESTAMPTZ '2026-01-22T00:00:00Z', 'enacted', 'https://www.congress.gov/bill/119th-congress/house-joint-resolution/142', 'Congress.gov', '{"billType":"hjres","billNumber":"142","congress":"119","publicLaw":"119-78"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'dc_home_rule') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'dc_home_rule', false, 'yea_opposes', 'Disapproves D.C. Act 26-217 under section 602(c)(1) of the District of Columbia Home Rule Act.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ78/html/PLAW-119publ78.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'no_tax_on_tips') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'no_tax_on_tips', false, 'yea_supports', 'Disapproving D.C. Act 26-217, which decoupled D.C. from parts of the 2025 federal tax law, restores conformity with the federal deduction for qualified tips (Congressional Research Service summary).', 'https://www.govinfo.gov/content/pkg/PLAW-119publ78/html/PLAW-119publ78.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tax_middle_class') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'tax_middle_class', false, 'yea_supports', 'Disapproving D.C. Act 26-217 restores D.C. conformity with the federal standard deduction and the deductions for seniors, overtime and car loan interest (Congressional Research Service summary).', 'https://www.govinfo.gov/content/pkg/PLAW-119publ78/html/PLAW-119publ78.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'child_tax_credit') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'child_tax_credit', false, 'yea_opposes', 'Disapproving D.C. Act 26-217 also negates its restoration of the D.C. child tax credit (Congressional Research Service summary: the D.C. legislation restored the D.C. child tax credit and the joint resolution negates these changes).', 'https://www.govinfo.gov/content/pkg/PLAW-119publ78/html/PLAW-119publ78.htm');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'trump', 'signed', true, TIMESTAMPTZ '2026-02-18T00:00:00Z', 'https://www.congress.gov/bill/119th-congress/house-joint-resolution/142', 'Signed H.J.Res. 142 (119th Congress) into law as Public Law 119-78 on 2026-02-18.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'signed' LIMIT 1;
  INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
  SELECT pos, 'in_force', TIMESTAMPTZ '2026-02-18T00:00:00Z', 'Passed by Congress and signed by the President', 'GovInfo: Public Law 119-78, enrolled text as published by GPO', 'https://www.govinfo.gov/content/pkg/PLAW-119publ78/html/PLAW-119publ78.htm', 'Enacted as Public Law 119-78, approved February 18, 2026. Nothing on file repeals it. This states that the law exists and stands as published; it is not a statement about any challenge to it.'
   WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-02-18T00:00:00Z');
END $$;

-- H.R. 5334, Public Law 119-111
DO $$
DECLARE m_id integer; pos integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 5334' ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title, short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 5334', 'Lindsey O. Graham Sanctioning Russia and Iran Act of 2026', 'Lindsey O. Graham Sanctioning Russia and Iran Act of 2026', 'Public Law 119-111, approved 2026-09-18. Requires sanctions on Russian leaders, banks and state companies and bans new American investment in Russia.', TIMESTAMPTZ '2025-09-11T00:00:00Z', 'enacted', 'https://www.congress.gov/bill/119th-congress/house-bill/5334', 'Congress.gov', '{"billType":"hr","billNumber":"5334","congress":"119","publicLaw":"119-111"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tariffs_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'tariffs_growth', false, 'yea_supports', 'Sec. 113 requires duties of up to 100 percent on goods from the largest importers of Russian crude oil or natural gas and from countries facilitating sanctions evasion; Sec. 112 requires duties of up to 500 percent on Russian goods.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ111/html/PLAW-119publ111.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tariffs_prices') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'tariffs_prices', false, 'yea_opposes', 'Sec. 113(a) requires an increased duty on all goods imported from covered countries, and Sec. 112(b) stacks the Russia duty on top of other duties.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ111/html/PLAW-119publ111.htm');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'trump', 'signed', true, TIMESTAMPTZ '2026-09-18T00:00:00Z', 'https://www.congress.gov/bill/119th-congress/house-bill/5334', 'Signed H.R. 5334 (119th Congress) into law as Public Law 119-111 on 2026-09-18.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'signed' LIMIT 1;
  INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
  SELECT pos, 'in_force', TIMESTAMPTZ '2026-09-18T00:00:00Z', 'Passed by Congress and signed by the President', 'GovInfo: Public Law 119-111, enrolled text as published by GPO', 'https://www.govinfo.gov/content/pkg/PLAW-119publ111/html/PLAW-119publ111.htm', 'Enacted as Public Law 119-111, approved September 18, 2026. Nothing on file repeals it. This states that the law exists and stands as published; it is not a statement about any challenge to it.'
   WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-09-18T00:00:00Z');
END $$;

-- H.R. 1815, Public Law 119-31
DO $$
DECLARE m_id integer; pos integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 1815' ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title, short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1815', 'VA Home Loan Program Reform Act', 'VA Home Loan Program Reform Act', 'Public Law 119-31, approved 2025-07-30. Gives veterans who fall behind on a VA home loan new help to avoid foreclosure.', TIMESTAMPTZ '2025-03-03T00:00:00Z', 'enacted', 'https://www.congress.gov/bill/119th-congress/house-bill/1815', 'Congress.gov', '{"billType":"hr","billNumber":"1815","congress":"119","publicLaw":"119-31"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'veterans') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'veterans', false, 'yea_supports', 'Sec. 2 lets the VA pay what is needed to avoid foreclosure on a guaranteed loan and Sec. 3 creates a partial claim program.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ31/html/PLAW-119publ31.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'homeless') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'homeless', false, 'yea_supports', 'Sec. 5 increases the authorization of appropriations for comprehensive service programs for homeless veterans to $344,000,000 for each of fiscal years 2025 and 2026 and $257,700,000 thereafter through 2030.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ31/html/PLAW-119publ31.htm');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'trump', 'signed', true, TIMESTAMPTZ '2025-07-30T00:00:00Z', 'https://www.congress.gov/bill/119th-congress/house-bill/1815', 'Signed H.R. 1815 (119th Congress) into law as Public Law 119-31 on 2025-07-30.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'signed' LIMIT 1;
  INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
  SELECT pos, 'in_force', TIMESTAMPTZ '2025-07-30T00:00:00Z', 'Passed by Congress and signed by the President', 'GovInfo: Public Law 119-31, enrolled text as published by GPO', 'https://www.govinfo.gov/content/pkg/PLAW-119publ31/html/PLAW-119publ31.htm', 'Enacted as Public Law 119-31, approved July 30, 2025. Nothing on file repeals it. This states that the law exists and stands as published; it is not a statement about any challenge to it.'
   WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-07-30T00:00:00Z');
END $$;

-- S. 2403, Public Law 119-124
DO $$
DECLARE m_id integer; pos integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'senate' AND congress = 119 AND number = 'S. 2403' ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title, short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 2403', 'Retire through Ownership Act', 'Retire through Ownership Act', 'Public Law 119-124, approved 2026-10-15. Makes it simpler to run employee stock ownership retirement plans by letting them rely on an independent appraiser''s value for company shares.', TIMESTAMPTZ '2025-07-23T00:00:00Z', 'enacted', 'https://www.congress.gov/bill/119th-congress/senate-bill/2403', 'Congress.gov', '{"billType":"s","billNumber":"2403","congress":"119","publicLaw":"119-124"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'trump', 'signed', true, TIMESTAMPTZ '2026-10-15T00:00:00Z', 'https://www.congress.gov/bill/119th-congress/senate-bill/2403', 'Signed S. 2403 (119th Congress) into law as Public Law 119-124 on 2026-10-15.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'signed' LIMIT 1;
  INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
  SELECT pos, 'in_force', TIMESTAMPTZ '2026-10-15T00:00:00Z', 'Passed by Congress and signed by the President', 'GovInfo: Public Law 119-124, enrolled text as published by GPO', 'https://www.govinfo.gov/content/pkg/PLAW-119publ124/html/PLAW-119publ124.htm', 'Enacted as Public Law 119-124, approved October 15, 2026. Nothing on file repeals it. This states that the law exists and stands as published; it is not a statement about any challenge to it.'
   WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-10-15T00:00:00Z');
END $$;

-- H.R. 7148, Public Law 119-75
DO $$
DECLARE m_id integer; pos integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 7148' ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title, short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 7148', 'Consolidated Appropriations Act, 2026', 'Consolidated Appropriations Act, 2026', 'Public Law 119-75, approved 2026-02-03. Funds the Defense Department for all of fiscal year 2026.', TIMESTAMPTZ '2026-01-20T00:00:00Z', 'enacted', 'https://www.congress.gov/bill/119th-congress/house-bill/7148', 'Congress.gov', '{"billType":"hr","billNumber":"7148","congress":"119","publicLaw":"119-75"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'housing_support') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'housing_support', false, 'yea_supports', 'Div. D, Title II appropriates $34,438,557,000 for tenant-based rental assistance, $18,143,000,000 for project-based rental assistance and $1,250,000,000 for the HOME Investment Partnerships Program.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ75/html/PLAW-119publ75.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cost_living') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'cost_living', false, 'yea_supports', 'Div. B, Title II appropriates $4,045,000,000 for Low Income Home Energy Assistance. Utility assistance is read on this key as it is for H.R. 1319 (117th Congress).', 'https://www.govinfo.gov/content/pkg/PLAW-119publ75/html/PLAW-119publ75.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'infrastructure') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'infrastructure', false, 'yea_supports', 'Div. D, Title I provides $2,395,880,591 for Highway Infrastructure Programs.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ75/html/PLAW-119publ75.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'transit') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'transit', false, 'yea_supports', 'Div. D, Title I appropriates $1,700,000,000 for Capital Investment Grants and funds Transit Formula Grants.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ75/html/PLAW-119publ75.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'taiwan_support') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'taiwan_support', false, 'yea_supports', 'Div. A, Sec. 8143 provides $1,000,000,000 for the Taiwan Security Cooperation Initiative.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ75/html/PLAW-119publ75.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'israel_military_aid') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'israel_military_aid', false, 'yea_supports', 'Div. F, Sec. 7041(c) makes not less than $3,300,000,000 in Foreign Military Financing available for Israel.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ75/html/PLAW-119publ75.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'foreign_balance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'foreign_balance', false, 'yea_supports', 'Div. F, Titles I, IV and V fund diplomatic programs, Foreign Military Financing and multilateral institutions.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ75/html/PLAW-119publ75.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'e_verify') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'e_verify', false, 'yea_supports', 'Div. I, Sec. 5014 extends E-Verify through September 30, 2026.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ75/html/PLAW-119publ75.htm');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'trump', 'signed', true, TIMESTAMPTZ '2026-02-03T00:00:00Z', 'https://www.congress.gov/bill/119th-congress/house-bill/7148', 'Signed H.R. 7148 (119th Congress) into law as Public Law 119-75 on 2026-02-03.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'signed' LIMIT 1;
  INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
  SELECT pos, 'in_force', TIMESTAMPTZ '2026-02-03T00:00:00Z', 'Passed by Congress and signed by the President', 'GovInfo: Public Law 119-75, enrolled text as published by GPO', 'https://www.govinfo.gov/content/pkg/PLAW-119publ75/html/PLAW-119publ75.htm', 'Enacted as Public Law 119-75, approved February 3, 2026. Nothing on file repeals it. This states that the law exists and stands as published; it is not a statement about any challenge to it.'
   WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-02-03T00:00:00Z');
END $$;

-- H.R. 1968, Public Law 119-4
DO $$
DECLARE m_id integer; pos integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 1968' ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title, short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1968', 'Full-Year Continuing Appropriations and Extensions Act, 2025', 'Full-Year Continuing Appropriations and Extensions Act, 2025', 'Public Law 119-4, approved 2025-03-15. Keeps federal agencies and services funded through the end of fiscal year 2025.', TIMESTAMPTZ '2025-03-10T00:00:00Z', 'enacted', 'https://www.congress.gov/bill/119th-congress/house-bill/1968', 'Congress.gov', '{"billType":"hr","billNumber":"1968","congress":"119","publicLaw":"119-4"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'family_support') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'family_support', false, 'yea_supports', 'Div. A, Sec. 1202(2) sets $7,597,000,000 for WIC.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ4/html/PLAW-119publ4.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'housing_support') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'housing_support', false, 'yea_supports', 'Div. A, Sec. 11303(4) sets $32,041,000,000 for Tenant-Based Rental Assistance.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ4/html/PLAW-119publ4.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'medicare') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'medicare', false, 'yea_supports', 'Div. B, Title II, including Secs. 2202 and 2207, extends Medicare programs.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ4/html/PLAW-119publ4.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'pandemic_preparedness', false, 'yea_supports', 'Div. B, Sec. 2103 extends Public Health Service Act health security authorities.', 'https://www.govinfo.gov/content/pkg/PLAW-119publ4/html/PLAW-119publ4.htm');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'trump', 'signed', true, TIMESTAMPTZ '2025-03-15T00:00:00Z', 'https://www.congress.gov/bill/119th-congress/house-bill/1968', 'Signed H.R. 1968 (119th Congress) into law as Public Law 119-4 on 2025-03-15.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'signed' LIMIT 1;
  INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
  SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-15T00:00:00Z', 'Passed by Congress and signed by the President', 'GovInfo: Public Law 119-4, enrolled text as published by GPO', 'https://www.govinfo.gov/content/pkg/PLAW-119publ4/html/PLAW-119publ4.htm', 'Enacted as Public Law 119-4, approved March 15, 2025. Nothing on file repeals it. This states that the law exists and stands as published; it is not a statement about any challenge to it.'
   WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-03-15T00:00:00Z');
END $$;

-- H.R. 11270, H.R. 11270 (119th Congress)
DO $$
DECLARE m_id integer; pos integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 11270' ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title, short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 11270', 'Farm, Food, and National Security Act of 2026', 'Farm, Food, and National Security Act of 2026', 'H.R. 11270 (119th Congress), approved 2026-12-23. Renews farm commodity programs and crop insurance through 2031.', TIMESTAMPTZ '2026-12-09T00:00:00Z', 'enacted', 'https://www.congress.gov/bill/119th-congress/house-bill/11270', 'Congress.gov', '{"billType":"hr","billNumber":"11270","congress":"119"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'foreign_farmland_ownership') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'foreign_farmland_ownership', false, 'yea_supports', 'Secs. 12401 to 12404 expand AFIDA reporting and information sharing with CFIUS.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11270enr/html/BILLS-119hr11270enr.htm');
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'trump', 'signed', true, TIMESTAMPTZ '2026-12-23T00:00:00Z', 'https://www.congress.gov/bill/119th-congress/house-bill/11270', 'Signed H.R. 11270 (119th Congress) into law on 2026-12-23.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'signed' LIMIT 1;
  INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
  SELECT pos, 'in_force', TIMESTAMPTZ '2026-12-23T00:00:00Z', 'Passed by Congress and signed by the President', 'GovInfo: H.R. 11270 enrolled text as published by GPO', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11270enr/html/BILLS-119hr11270enr.htm', 'Signed into law on December 23, 2026, per Congress.gov; no public law number has been published yet. Nothing on file repeals it. This states that the law exists and stands as published; it is not a statement about any challenge to it.'
   WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-12-23T00:00:00Z');
END $$;

