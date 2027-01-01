-- pack-generation: derived
-- ─────────────────────────────────────────────────────────────────────────────
-- vr_measures / vr_measure_issues / vr_positions — Utah Gov. Spencer Cox
-- Ordered Lens: Complete 2021–2026 Executive Orders (47 added; 3 already on file)
-- ─────────────────────────────────────────────────────────────────────────────
-- Primary sources: Utah Office of Administrative Rules (rules.utah.gov) PDFs.
-- Already seeded in 20270101001143: EO 2025-04, EO 2026-02, EO 2026-03,
-- Proclamation 2022-01, Proclamation 2026-01.
-- Every EO touching a tracked PolitiDex issue is mapped with its verified
-- direction (yea_supports / yea_opposes). Routine disaster/weather emergencies,
-- employee leave, flag display, COVID vaccine phase logistics, and ministerial
-- ballot placement stay unmapped so no direction is invented.
-- Idempotent via NOT EXISTS / ON CONFLICT.
-- ─────────────────────────────────────────────────────────────────────────────

-- Executive Order 2021-01 (2021-01-04) — Review of Occupational Licensing Rules
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2021-01.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2021-01' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2021-01',
      'Requiring a Review of All Regulated Occupations and Professions',
      'Review of Occupational Licensing Rules',
      'Directs every state licensing agency to review all occupational and professional licensing rules by June 30, 2021, and identify unnecessary barriers to cut or amend while preserving health and safety.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2021-01', 'issuedDate', '2021-01-04'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_regulation') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_regulation', true, 'yea_supports',
      'Orders all executive licensing agencies to identify and reduce unnecessary occupational and professional licensing regulations that create barriers to working.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2021-01-04T00:00:00Z', u, 'Issued by Gov. Cox on Jan. 4, 2021 (first day in office).')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-04T00:00:00Z', 'Issued by Gov. Cox on Jan. 4, 2021 (first day in office).', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2021-01-04T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2021-02 (2021-01-08) — COVID-19 Vaccination Plan
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2021-02.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2021-02' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2021-02',
      'Establishing a COVID-19 Vaccination Plan',
      'COVID-19 Vaccination Plan',
      'Sets initial statewide COVID-19 vaccine eligibility tiers and distribution rules for Utah vaccine providers, later updated by Executive Orders 2021-06, 2021-09, and 2021-11.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2021-02', 'issuedDate', '2021-01-08'))
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2021-01-08T00:00:00Z', u, 'Issued Jan. 8, 2021; superseded by later 2021 vaccination plan updates.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-08T00:00:00Z', 'Issued Jan. 8, 2021; superseded by later 2021 vaccination plan updates.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2021-01-08T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2021-03 (2021-01-11) — State Agency Remote Work Review
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2021-03.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2021-03' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2021-03',
      'Requiring Agency Review of Remote Work Opportunities',
      'State Agency Remote Work Review',
      'Directs executive agencies and higher-education institutions to review the state''s remote-work report and expand telework options for eligible state employees.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2021-03', 'issuedDate', '2021-01-11'))
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2021-01-11T00:00:00Z', u, 'Issued Jan. 11, 2021.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-11T00:00:00Z', 'Issued Jan. 11, 2021.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2021-01-11T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2021-04 (2021-01-11) — Moving State Jobs to Rural Utah
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2021-04.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2021-04' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2021-04',
      'Moving Jobs to Rural Utah',
      'Moving State Jobs to Rural Utah',
      'Orders state executive agencies to actively recruit in rural Utah counties and relocate eligible state positions outside the Wasatch Front using remote work.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2021-04', 'issuedDate', '2021-01-11'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'econ_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'econ_growth', true, 'yea_supports',
      'Directs state agencies to recruit and shift public-sector jobs into rural Utah communities to broaden regional economic opportunity.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2021-01-11T00:00:00Z', u, 'Issued Jan. 11, 2021.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-11T00:00:00Z', 'Issued Jan. 11, 2021.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2021-01-11T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2021-05 (2021-01-14) — Capitol Hill Security Emergency
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2021-05.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2021-05' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2021-05',
      'Anticipated Civil Unrest',
      'Capitol Hill Security Emergency',
      'Declares a temporary state of emergency authorizing the Department of Public Safety to restrict access to the Utah State Capitol complex ahead of potential inauguration-week unrest.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2021-05', 'issuedDate', '2021-01-14'))
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2021-01-14T00:00:00Z', u, 'Issued Jan. 14, 2021; temporary security emergency expired.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-14T00:00:00Z', 'Issued Jan. 14, 2021; temporary security emergency expired.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2021-01-14T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2021-06 (2021-02-23) — COVID-19 Vaccination Plan Update (Feb. 2021)
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2021-06.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2021-06' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2021-06',
      'Updating the COVID-19 Vaccination Plan',
      'COVID-19 Vaccination Plan Update (Feb. 2021)',
      'Updates Executive Order 2021-02 to expand COVID-19 vaccine eligibility to additional age and medical-risk groups across Utah.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2021-06', 'issuedDate', '2021-02-23'))
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2021-02-23T00:00:00Z', u, 'Issued Feb. 23, 2021; superseded EO 2021-02.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2021-02-23T00:00:00Z', 'Issued Feb. 23, 2021; superseded EO 2021-02.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2021-02-23T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2021-07 (2021-03-17) — 2021 Drought Emergency Declaration
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2021-07.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2021-07' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2021-07',
      'Declaring a State of Emergency Due to Drought Conditions',
      '2021 Drought Emergency Declaration',
      'Activates Utah''s Emergency Operations Plan, Drought Response Plan, and Drought Response Committee to coordinate statewide drought relief and water conservation.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2021-07', 'issuedDate', '2021-03-17'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Activates the state Drought Response Plan and Drought Response Committee to manage severe statewide water scarcity and drought impacts.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2021-03-17T00:00:00Z', u, 'Issued March 17, 2021; later renewed by EO 2021-13.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2021-03-17T00:00:00Z', 'Issued March 17, 2021; later renewed by EO 2021-13.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2021-03-17T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2021-08 (2021-04-01) — State Returnship Program
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2021-08.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2021-08' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2021-08',
      'Expanding Return to Work and Returnship Opportunities in Utah',
      'State Returnship Program',
      'Directs executive-branch agencies to create paid returnship programs helping Utahns re-enter the workforce after extended career breaks.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2021-08', 'issuedDate', '2021-04-01'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'econ_workers') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'econ_workers', true, 'yea_supports',
      'Creates state-agency paid returnship pathways to support workers returning to employment after career gaps.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2021-04-01T00:00:00Z', u, 'Issued April 1, 2021.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2021-04-01T00:00:00Z', 'Issued April 1, 2021.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2021-04-01T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2021-09 (2021-04-15) — COVID-19 Vaccination Plan Update (April 2021)
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2021-09.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2021-09' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2021-09',
      'Updating the COVID-19 Vaccination Plan',
      'COVID-19 Vaccination Plan Update (April 2021)',
      'Updates Executive Order 2021-06 to adjust statewide COVID-19 vaccine provider procedures and broad adult eligibility.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2021-09', 'issuedDate', '2021-04-15'))
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2021-04-15T00:00:00Z', u, 'Issued April 15, 2021; superseded EO 2021-06.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2021-04-15T00:00:00Z', 'Issued April 15, 2021; superseded EO 2021-06.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2021-04-15T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2021-10 (2021-05-03) — State Facility Water Conservation (2021)
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2021-10.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2021-10' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2021-10',
      'Requiring Water Conservation Due to Drought Conditions',
      'State Facility Water Conservation (2021)',
      'Bans daytime landscape watering (10 a.m. to 6 p.m.) at state facilities, mandates weekly watering guides, and directs turf replacement and WaterSense fixtures; modified June 8, 2021 for municipal/industrial use and later replaced by Executive Order 2023-07.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2021-10', 'issuedDate', '2021-05-03'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Imposes mandatory watering restrictions, turf replacement, and WaterSense fixture upgrades across state facilities to cut water consumption.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2021-05-03T00:00:00Z', u, 'Issued May 3, 2021; modified June 8, 2021; superseded by EO 2023-07.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2021-05-03T00:00:00Z', 'Issued May 3, 2021; modified June 8, 2021; superseded by EO 2023-07.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2021-05-03T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2021-11 (2021-05-06) — COVID-19 Vaccination Plan Update (May 2021)
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2021-11.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2021-11' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2021-11',
      'Updating the COVID-19 Vaccination Plan',
      'COVID-19 Vaccination Plan Update (May 2021)',
      'Updates Executive Order 2021-09 to reflect revised federal and state COVID-19 vaccine administration guidance.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2021-11', 'issuedDate', '2021-05-06'))
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2021-05-06T00:00:00Z', u, 'Issued May 6, 2021; superseded EO 2021-09.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2021-05-06T00:00:00Z', 'Issued May 6, 2021; superseded EO 2021-09.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2021-05-06T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2021-12 (2021-05-06) — Oversight Over State Agency Rulemaking
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/EO2021-12.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2021-12' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2021-12',
      'Establishing Effective Oversight Over State Agency Rulemaking',
      'Oversight Over State Agency Rulemaking',
      'Requires executive departments to review administrative rules for unnecessary regulatory burdens, train rules coordinators, and get governor''s office review before adopting new rules.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2021-12', 'issuedDate', '2021-05-06'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_regulation') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_regulation', true, 'yea_supports',
      'Requires departments to audit and amend administrative rules that create unnecessary regulatory burdens on individuals or businesses.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2021-05-06T00:00:00Z', u, 'Issued May 6, 2021.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2021-05-06T00:00:00Z', 'Issued May 6, 2021.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2021-05-06T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2021-13 (2021-05-13) — 2021 Drought Emergency Renewal
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2021-13.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2021-13' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2021-13',
      'Declaring a State of Emergency Due to Drought Conditions',
      '2021 Drought Emergency Renewal',
      'Renews the statewide drought state of emergency first issued in Executive Order 2021-07, keeping the Drought Response Plan and Drought Response Committee active.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2021-13', 'issuedDate', '2021-05-13'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Extends Utah''s statewide drought emergency declaration and active Drought Response Committee coordination during severe 2021 drought.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2021-05-13T00:00:00Z', u, 'Issued May 13, 2021; renewed EO 2021-07.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2021-05-13T00:00:00Z', 'Issued May 13, 2021; renewed EO 2021-07.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2021-05-13T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2021-14 (2021-09-09) — 2021 Flooding State of Emergency
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2021-14.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2021-14' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2021-14',
      'Declaring a State of Emergency Due to Flooding',
      '2021 Flooding State of Emergency',
      'Declares a state of emergency following severe late-summer flooding to unlock state emergency response and local disaster recovery resources.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2021-14', 'issuedDate', '2021-09-09'))
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2021-09-09T00:00:00Z', u, 'Issued Sept. 9, 2021.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2021-09-09T00:00:00Z', 'Issued Sept. 9, 2021.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2021-09-09T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2021-15 (2021-10-12) — State Employee Mental Health Leave
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2021-15.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2021-15' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2021-15',
      'State Employee Leave For Mental and Emotional Health Treatment and Education',
      'State Employee Mental Health Leave',
      'Directs human-resource rules allowing executive-branch state employees to use administrative leave for mental and emotional health treatment and education.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2021-15', 'issuedDate', '2021-10-12'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'health_mental') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'health_mental', true, 'yea_supports',
      'Expands paid state-employee leave specifically for mental and emotional health treatment and education.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2021-10-12T00:00:00Z', u, 'Issued Oct. 12, 2021.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2021-10-12T00:00:00Z', 'Issued Oct. 12, 2021.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2021-10-12T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2022-01 (2022-01-04) — LPG Heating Fuel Emergency (Jan. 2022)
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2022-001.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2022-01' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2022-01',
      'Declaring a Liquid Petroleum Gas Emergency',
      'LPG Heating Fuel Emergency (Jan. 2022)',
      'Declares a temporary liquid petroleum gas transport emergency waiving commercial driver hours-of-service limits to keep winter propane deliveries moving.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2022-01', 'issuedDate', '2022-01-04'))
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2022-01-04T00:00:00Z', u, 'Issued Jan. 4, 2022; temporary hours-of-service waiver.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2022-01-04T00:00:00Z', 'Issued Jan. 4, 2022; temporary hours-of-service waiver.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2022-01-04T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2022-02 (2022-01-31) — State Employee Substitute Teacher Leave
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2022-02.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2022-02' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2022-02',
      'Providing Optional Substitute Leave for State Employees to Support Utah Schools',
      'State Employee Substitute Teacher Leave',
      'Authorizes paid administrative leave for eligible state employees who volunteer as substitute teachers in Utah public schools during staffing shortages.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2022-02', 'issuedDate', '2022-01-31'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'public_schools') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'public_schools', true, 'yea_supports',
      'Provides paid state-employee leave to help staff Utah public school classrooms during substitute teacher shortages.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2022-01-31T00:00:00Z', u, 'Issued Jan. 31, 2022.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2022-01-31T00:00:00Z', 'Issued Jan. 31, 2022.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2022-01-31T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2022-03 (2022-02-26) — Remove Russian Liquor from State Stores
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2022-03.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2022-03' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2022-03',
      'Instructing Utah State Liquor Stores to Remove Russian-Produced and Russian-Branded Products',
      'Remove Russian Liquor from State Stores',
      'Orders the Utah Department of Alcoholic Beverage Control to immediately pull all Russian-produced and Russian-branded spirits off state liquor store shelves after Russia''s invasion of Ukraine.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2022-03', 'issuedDate', '2022-02-26'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'russia_sanctions') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'russia_sanctions', true, 'yea_supports',
      'Imposes a state-level commercial boycott by removing all Russian-produced and Russian-branded products from Utah state liquor stores.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2022-02-26T00:00:00Z', u, 'Issued Feb. 26, 2022.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2022-02-26T00:00:00Z', 'Issued Feb. 26, 2022.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2022-02-26T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2022-04 (2022-04-21) — 2022 Drought Emergency Declaration
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2022-04.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2022-04' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2022-04',
      'Declaring a State of Emergency Due to Drought',
      '2022 Drought Emergency Declaration',
      'Declares a 2022 statewide drought emergency, reactivating the state Drought Response Plan and unlocking state drought mitigation resources.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2022-04', 'issuedDate', '2022-04-21'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Declares a statewide drought emergency to activate Utah''s drought response and water conservation measures.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2022-04-21T00:00:00Z', u, 'Issued April 21, 2022.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2022-04-21T00:00:00Z', 'Issued April 21, 2022.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2022-04-21T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2022-05 (2022-08-23) — 2022 Southern Utah Flash Flooding Emergency
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2022-05.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2022-05' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2022-05',
      'Declaring a State of Emergency Due to Flash Flooding',
      '2022 Southern Utah Flash Flooding Emergency',
      'Declares a state of emergency due to severe flash flooding in southern Utah to release state emergency response and local recovery aid.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2022-05', 'issuedDate', '2022-08-23'))
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2022-08-23T00:00:00Z', u, 'Issued Aug. 23, 2022.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2022-08-23T00:00:00Z', 'Issued Aug. 23, 2022.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2022-08-23T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2022-06 (2022-12-12) — Ban TikTok on State Devices
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2022-06.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2022-06' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2022-06',
      'Prohibiting the Use of TikTok by State Agencies and on State-Owned Electronic Devices',
      'Ban TikTok on State Devices',
      'Bans all executive-branch agencies, state employees, and contractors from downloading or using TikTok on state-owned phones, laptops, or electronic devices.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2022-06', 'issuedDate', '2022-12-12'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tech_balance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'tech_balance', true, 'yea_supports',
      'Bans TikTok from all state-owned executive-branch devices to impose security and platform guardrails on state government systems.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'privacy_rights') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'privacy_rights', false, 'yea_supports',
      'Restricts TikTok on state devices to protect state and resident data from foreign platform collection.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2022-12-12T00:00:00Z', u, 'Issued Dec. 12, 2022.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2022-12-12T00:00:00Z', 'Issued Dec. 12, 2022.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2022-12-12T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2022-07 (2022-12-16) — LPG Heating Fuel Emergency (Dec. 2022)
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2022-07.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2022-07' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2022-07',
      'Declaring a Liquid Petroleum Gas Emergency',
      'LPG Heating Fuel Emergency (Dec. 2022)',
      'Declares a temporary winter propane transport emergency waiving driver hours-of-service rules to maintain heating fuel deliveries.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2022-07', 'issuedDate', '2022-12-16'))
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2022-12-16T00:00:00Z', u, 'Issued Dec. 16, 2022; temporary hours-of-service waiver.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2022-12-16T00:00:00Z', 'Issued Dec. 16, 2022; temporary hours-of-service waiver.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2022-12-16T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2023-01 (2023-02-01) — State Agency Data Sharing Task Force
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Executive-Order-2023-01-1.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2023-01' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2023-01',
      'Creating a Time-Limited Task Force on State Agency Collaboration and Data Sharing',
      'State Agency Data Sharing Task Force',
      'Creates a temporary interagency task force to recommend rules for secure data sharing and operational collaboration across state agencies.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2023-01', 'issuedDate', '2023-02-01'))
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2023-02-01T00:00:00Z', u, 'Issued Feb. 1, 2023.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2023-02-01T00:00:00Z', 'Issued Feb. 1, 2023.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2023-02-01T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2023-02 (2023-02-03) — Raise Great Salt Lake Causeway Berm
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-OrderNo.-2023-02.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2023-02' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2023-02',
      'Directing the Utah Division of Forestry, Fire, and State Lands to Raise the Great Salt Lake Causeway Berm',
      'Raise Great Salt Lake Causeway Berm',
      'Orders state land managers to raise the Union Pacific railroad causeway berm in the Great Salt Lake by five feet to keep hypersaline north-arm water from collapsing the south-arm ecosystem.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2023-02', 'issuedDate', '2023-02-03'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'great_salt_lake') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'great_salt_lake', true, 'yea_supports',
      'Orders emergency physical intervention to raise the Great Salt Lake causeway berm and protect south-arm salinity and lake ecology.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', false, 'yea_supports',
      'Directs emergency state water-management action to stabilize Great Salt Lake water quality and basin hydrology.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2023-02-03T00:00:00Z', u, 'Issued Feb. 3, 2023.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2023-02-03T00:00:00Z', 'Issued Feb. 3, 2023.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2023-02-03T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2023-03 (2023-03-16) — State Employee Flood Response Leave
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2023-03.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2023-03' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2023-03',
      'Providing Optional Administrative Leave to Support Community Flood Responses',
      'State Employee Flood Response Leave',
      'Grants optional paid administrative leave for state employees volunteering in local sandbagging and community flood-mitigation efforts.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2023-03', 'issuedDate', '2023-03-16'))
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2023-03-16T00:00:00Z', u, 'Issued March 16, 2023.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2023-03-16T00:00:00Z', 'Issued March 16, 2023.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2023-03-16T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2023-04 (2023-03-21) — Display of Historic Utah State Flag
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2023-04.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2023-04' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2023-04',
      'Enshrining the Continued Significance and Display of the Historic State Flag',
      'Display of Historic Utah State Flag',
      'Requires continued ceremonial display of Utah''s 1913 historic state flag alongside the newly adopted state flag at the Capitol and official events.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2023-04', 'issuedDate', '2023-03-21'))
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2023-03-21T00:00:00Z', u, 'Issued March 21, 2023.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2023-03-21T00:00:00Z', 'Issued March 21, 2023.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2023-03-21T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2023-05 (2023-04-18) — 2023 Spring Runoff Flooding Emergency
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2023-05.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2023-05' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2023-05',
      'Declaring a State of Emergency Due to Flooding',
      '2023 Spring Runoff Flooding Emergency',
      'Declares a statewide flooding emergency as record 2023 snowpack melts, unlocking state disaster response resources for counties and cities.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2023-05', 'issuedDate', '2023-04-18'))
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2023-04-18T00:00:00Z', u, 'Issued April 18, 2023.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2023-04-18T00:00:00Z', 'Issued April 18, 2023.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2023-04-18T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2023-06 (2023-04-21) — State Strategic Privacy Plan
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2023-06.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2023-06' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2023-06',
      'Directing the Chief Privacy Officer to Develop a Strategic Privacy Plan',
      'State Strategic Privacy Plan',
      'Orders Utah''s Chief Privacy Officer to create a binding statewide strategic privacy plan governing how state agencies collect, store, and safeguard residents'' personal data.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2023-06', 'issuedDate', '2023-04-21'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'privacy_rights') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'privacy_rights', true, 'yea_supports',
      'Directs a coordinated statewide privacy plan to strengthen safeguards over personal data held by state agencies.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tech_balance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'tech_balance', false, 'yea_supports',
      'Establishes executive-branch data governance and personal-privacy guardrails across state digital systems.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2023-04-21T00:00:00Z', u, 'Issued April 21, 2023.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2023-04-21T00:00:00Z', 'Issued April 21, 2023.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2023-04-21T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2023-07 (2023-05-10) — Permanent State Facility Water Conservation
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2023-07.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2023-07' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2023-07',
      'Requiring Water Conservation at State Facilities and Increasing Utah''s Drought Resiliency',
      'Permanent State Facility Water Conservation',
      'Replaces Executive Order 2021-10 with permanent water-conservation rules for all state facilities, mandating reduced lawn watering, waterwise landscaping conversions, and WaterSense fixtures.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2023-07', 'issuedDate', '2023-05-10'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', true, 'yea_supports',
      'Makes state-facility watering limits, turf reduction, and WaterSense plumbing standards permanent to cut state water consumption.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2023-05-10T00:00:00Z', u, 'Issued May 10, 2023; superseded EO 2021-10.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2023-05-10T00:00:00Z', 'Issued May 10, 2023; superseded EO 2021-10.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2023-05-10T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2023-08 (2023-10-17) — State Employee Community Service Opportunities
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2023-08.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2023-08' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2023-08',
      'Encouraging Agencies to Provide Service Opportunities for Agency Employees',
      'State Employee Community Service Opportunities',
      'Encourages executive-branch agencies to offer community-service volunteer opportunities for state employees.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2023-08', 'issuedDate', '2023-10-17'))
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2023-10-17T00:00:00Z', u, 'Issued Oct. 17, 2023.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2023-10-17T00:00:00Z', 'Issued Oct. 17, 2023.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2023-10-17T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2023-09 (2023-10-17) — Service Hours for Economic Incentives
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2023-09.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2023-09' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2023-09',
      'Requiring Service Hours for Economic Development Incentives',
      'Service Hours for Economic Incentives',
      'Requires companies receiving state economic-development tax credits under Title 63N to commit employee community-service hours as a condition of state incentives.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2023-09', 'issuedDate', '2023-10-17'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'econ_corp_account') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'econ_corp_account', true, 'yea_supports',
      'Attaches community-service accountability requirements to corporations receiving state economic-development tax credits.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2023-10-17T00:00:00Z', u, 'Issued Oct. 17, 2023.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2023-10-17T00:00:00Z', 'Issued Oct. 17, 2023.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2023-10-17T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2024-01 (2024-08-23) — 2024 Flooding State of Emergency
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2024-01.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2024-01' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2024-01',
      'Declaring a State of Emergency Due to Flooding',
      '2024 Flooding State of Emergency',
      'Declares a state of emergency following severe August 2024 flooding to mobilize state emergency response and local recovery support.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2024-01', 'issuedDate', '2024-08-23'))
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2024-08-23T00:00:00Z', u, 'Issued Aug. 23, 2024.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2024-08-23T00:00:00Z', 'Issued Aug. 23, 2024.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2024-08-23T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2024-02 (2024-10-25) — Increased Military Leave for State Employees
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2024-02.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2024-02' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2024-02',
      'Increasing Military Leave for State Employees',
      'Increased Military Leave for State Employees',
      'Expands paid military leave benefits for executive-branch state employees serving in the National Guard or Armed Forces Reserves.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2024-02', 'issuedDate', '2024-10-25'))
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2024-10-25T00:00:00Z', u, 'Issued Oct. 25, 2024.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2024-10-25T00:00:00Z', 'Issued Oct. 25, 2024.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2024-10-25T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2025-01 (2025-01-07) — Faster Energy & Environmental Permitting (DEQ/DOGM)
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2025-01.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2025-01' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2025-01',
      'Expanding and Improving Permitting Efficiency at DEQ and DOGM',
      'Faster Energy & Environmental Permitting (DEQ/DOGM)',
      'Directs the Department of Environmental Quality and the Division of Oil, Gas and Mining to expand permitting-by-rule, general permits, and Plantwide Applicability Limitation permitting to speed up air, water, and oil/gas/mining approvals.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2025-01', 'issuedDate', '2025-01-07'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'permitting_reform') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'permitting_reform', true, 'yea_supports',
      'Orders DEQ and DOGM to expand permitting-by-rule and general permits to cut approval timelines for industrial, air, water, and energy projects.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_energy', false, 'yea_supports',
      'Streamlines state permitting at the Division of Oil, Gas and Mining to accelerate Utah energy and mineral development.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'enviro_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'enviro_energy', false, 'yea_supports',
      'Directs environmental and energy regulators to modernize permitting rules while maintaining statutory air and water standards.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2025-01-07T00:00:00Z', u, 'Issued Jan. 7, 2025.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-07T00:00:00Z', 'Issued Jan. 7, 2025.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-01-07T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2025-02 (2025-03-27) — Criminal Justice Strategy Task Force
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2025-02.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2025-02' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2025-02',
      'Enhancing Utah''s Criminal Justice Strategy',
      'Criminal Justice Strategy Task Force',
      'Creates a state criminal justice task force to establish framework principles, evaluate criminal offenses linked to state agencies, and recommend statutory updates to the governor and Legislature.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2025-02', 'issuedDate', '2025-03-27'))
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2025-03-27T00:00:00Z', u, 'Issued March 27, 2025.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-27T00:00:00Z', 'Issued March 27, 2025.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-03-27T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2025-03 (2025-04-21) — Wildfire Preparedness Working Group
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2025-03.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2025-03' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2025-03',
      'Strengthening Wildfire Preparedness',
      'Wildfire Preparedness Working Group',
      'Establishes a Working Group on Wildfire Management to coordinate state, federal, and local wildfire prevention and response planning.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2025-03', 'issuedDate', '2025-04-21'))
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2025-04-21T00:00:00Z', u, 'Issued April 21, 2025.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-04-21T00:00:00Z', 'Issued April 21, 2025.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-04-21T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2025-05 (2025-05-09) — GRIT Government Efficiency Initiative
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2025-05.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2025-05' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2025-05',
      'Expanding Government Efficiency to Best Serve Utahns',
      'GRIT Government Efficiency Initiative',
      'Establishes Government Reform, Innovation & Transparency (GRIT) across executive agencies to track and publish measurable cost-savings, time-savings, and service-delivery improvements.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2025-05', 'issuedDate', '2025-05-09'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_waste') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_waste', true, 'yea_supports',
      'Creates the GRIT efficiency program requiring executive agencies to identify and track measurable cost- and time-savings across state government.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', false, 'yea_supports',
      'Requires public reporting of measurable agency efficiency outcomes and return on investment.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2025-05-09T00:00:00Z', u, 'Issued May 9, 2025.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-05-09T00:00:00Z', 'Issued May 9, 2025.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-05-09T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2025-06 (2025-05-28) — BUILD Infrastructure & Land Council
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2025-06.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2025-06' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2025-06',
      'Establishing the BUILD Coordinating Council',
      'BUILD Infrastructure & Land Council',
      'Creates the BUILD (Blueprint for Utah''s Infrastructure, Land, and Development) Coordinating Council to align long-range state and local plans for housing, infrastructure, water, and land growth.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2025-06', 'issuedDate', '2025-05-28'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'infrastructure') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'infrastructure', true, 'yea_supports',
      'Coordinates long-range statewide infrastructure, transit, and land-development planning across state agencies and local governments.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'housing_build') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'housing_build', false, 'yea_supports',
      'Aligns state and local land-use and infrastructure plans to support housing supply and community growth.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2025-05-28T00:00:00Z', u, 'Issued May 28, 2025.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-05-28T00:00:00Z', 'Issued May 28, 2025.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-05-28T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2025-07 (2025-06-25) — Place H.B. 267 Referendum on 2026 Ballot
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2025-07.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2025-07' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2025-07',
      'Directing that the Referendum Regarding H.B. 267 Public Sector Labor Union Amendments be Submitted to the Voters at the 2026 General Election',
      'Place H.B. 267 Referendum on 2026 Ballot',
      'Ministerially places the citizen referendum on H.B. 267 (public-sector union collective bargaining) onto the Nov. 3, 2026 general election ballot after petition signatures qualified.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2025-07', 'issuedDate', '2025-06-25'))
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2025-06-25T00:00:00Z', u, 'Issued June 25, 2025 (ministerial statutory ballot placement).')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-06-25T00:00:00Z', 'Issued June 25, 2025 (ministerial statutory ballot placement).', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-06-25T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2025-08 (2025-07-31) — 2025 Wildfire State of Emergency
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2025-08.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2025-08' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2025-08',
      'Declaring a State of Emergency Due to Fires',
      '2025 Wildfire State of Emergency',
      'Declares a statewide wildfire emergency to deploy state firefighting resources and emergency disaster assistance.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2025-08', 'issuedDate', '2025-07-31'))
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2025-07-31T00:00:00Z', u, 'Issued July 31, 2025.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-07-31T00:00:00Z', 'Issued July 31, 2025.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-07-31T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2026-01 (2026-05-15) — 2026 County Crop Loss Emergency
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2026-01.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2026-01' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2026-01',
      'Declaring a State of Emergency in Certain Counties Due to Crop Loss',
      '2026 County Crop Loss Emergency',
      'Declares an agricultural state of emergency in affected Utah counties due to severe crop loss to unlock state and federal disaster assistance.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2026-01', 'issuedDate', '2026-05-15'))
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2026-05-15T00:00:00Z', u, 'Issued May 15, 2026.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-05-15T00:00:00Z', 'Issued May 15, 2026.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-05-15T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2026-04 (2026-06-25) — 2026 Fireworks Fire Prevention Emergency
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2026-04.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2026-04' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2026-04',
      'Declaring a State of Emergency and Enabling the State Forester to Protect Municipalities from Fires Caused by Fireworks',
      '2026 Fireworks Fire Prevention Emergency',
      'Declares a fire-danger emergency empowering the State Forester to restrict fireworks in high-risk municipal areas during extreme fire conditions.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2026-04', 'issuedDate', '2026-06-25'))
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2026-06-25T00:00:00Z', u, 'Issued June 25, 2026.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-06-25T00:00:00Z', 'Issued June 25, 2026.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-06-25T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2026-05 (2026-07-22) — 2026 Wildfire & Post-Fire Flooding Emergency
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2026-05.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2026-05' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2026-05',
      'Declaring a State of Emergency in Certain Counties Due to Wildfires and Flooding Related to Wildfires',
      '2026 Wildfire & Post-Fire Flooding Emergency',
      'Declares a state of emergency in counties hit by 2026 wildfires and post-fire flooding to deploy state emergency response and recovery funds.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2026-05', 'issuedDate', '2026-07-22'))
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2026-07-22T00:00:00Z', u, 'Issued July 22, 2026.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-07-22T00:00:00Z', 'Issued July 22, 2026.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-07-22T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2026-06 (2026-08-10) — Utah Quantum Initiative
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2026-06.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2026-06' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2026-06',
      'Establishing and Launching the Utah Quantum Initiative',
      'Utah Quantum Initiative',
      'Launches the Utah Quantum Initiative to coordinate state investment, university research, and private-sector partnerships in quantum computing and emerging technologies.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2026-06', 'issuedDate', '2026-08-10'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tech_innovation') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'tech_innovation', true, 'yea_supports',
      'Launches a statewide quantum-computing initiative aligning state policy, research universities, and tech industry investment.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'econ_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'econ_growth', false, 'yea_supports',
      'Targets high-tech quantum research and commercial development to grow Utah''s innovation economy.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2026-08-10T00:00:00Z', u, 'Issued Aug. 10, 2026.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-08-10T00:00:00Z', 'Issued Aug. 10, 2026.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-08-10T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2026-07 (2026-09-21) — Recovery Utah Initiative
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2026-07.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2026-07' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2026-07',
      'Establishing the Recovery Utah Initiative',
      'Recovery Utah Initiative',
      'Establishes the Recovery Utah Initiative to coordinate state agencies, local governments, healthcare providers, and community partners on homelessness, addiction, and mental-illness recovery.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2026-07', 'issuedDate', '2026-09-21'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'homeless') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'homeless', true, 'yea_supports',
      'Creates a coordinated statewide initiative linking state agencies, cities, and providers to address homelessness and recovery.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'health_mental') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'health_mental', false, 'yea_supports',
      'Coordinates state and healthcare-sector treatment and recovery programs for addiction and mental illness.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2026-09-21T00:00:00Z', u, 'Issued Sept. 21, 2026.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-09-21T00:00:00Z', 'Issued Sept. 21, 2026.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-09-21T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2026-08 (2026-10-06) — Pro-Human AI in State Government
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2026-08.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2026-08' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2026-08',
      'Establishing Utah''s Pro-Human Approach to Artificial Intelligence in State Government',
      'Pro-Human AI in State Government',
      'Sets Pro-Human AI evaluation standards for state agencies, designates the Department of Government Operations to deploy vetted AI tools, and directs state-employee AI training and upskilling.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2026-08', 'issuedDate', '2026-10-06'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tech_balance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'tech_balance', true, 'yea_supports',
      'Establishes binding Pro-Human AI evaluation principles and guardrails governing how state agencies adopt AI tools.', u);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tech_innovation') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'tech_innovation', false, 'yea_supports',
      'Directs the Department of Government Operations to adopt AI-driven process improvements and upskill the state workforce.', u);
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2026-10-06T00:00:00Z', u, 'Issued Oct. 6, 2026.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-10-06T00:00:00Z', 'Issued Oct. 6, 2026.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-10-06T00:00:00Z');
  END IF;
END $$;

-- Executive Order 2026-09 (2026-11-06) — 2026 Flooding State of Emergency
DO $$
DECLARE m_id integer; pos integer;
  u text := 'https://rules.utah.gov/wp-content/uploads/Utah-Executive-Order-No.-2026-09.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'Executive Order 2026-09' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('executive_order', NULL, 'executive', 'Executive Order 2026-09',
      'Declaring a State of Emergency Due to Flooding',
      '2026 Flooding State of Emergency',
      'Declares a state of emergency due to November 2026 flooding (modified Nov. 12, 2026) to mobilize state disaster response and local recovery aid.',
      'enacted', u, 'Utah Office of Administrative Rules',
      jsonb_build_object('utahExecDoc', 'Executive Order 2026-09', 'issuedDate', '2026-11-06'))
    RETURNING id INTO m_id;
  END IF;
  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'issued', true, TIMESTAMPTZ '2026-11-06T00:00:00Z', u, 'Issued Nov. 6, 2026; modified Nov. 12, 2026.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
  SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'cox' AND action_type = 'issued' LIMIT 1;
  IF pos IS NOT NULL THEN
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, note, source_label, source_url)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-11-06T00:00:00Z', 'Issued Nov. 6, 2026; modified Nov. 12, 2026.', 'Utah Office of Administrative Rules', u
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-11-06T00:00:00Z');
  END IF;
END $$;

