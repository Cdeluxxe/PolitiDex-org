-- ────────────────────────────────────────────────────────────────────────────
-- Tagger audit batch 8 — curated Opposes and Supports readings (data only)
-- ────────────────────────────────────────────────────────────────────────────
-- WHAT IT ADDS. 16 introduced 119th bills not yet in the Voting Record
-- (vr_measures + vr_measure_issues rows), Opposes first: 14 Opposes on topics
-- that had only Supports, plus H.R. 7909 and S. 5700 (Medicare buy-in at 50) as
-- Medicare and Healthcare Supports, approved by the owner. The first key of each
-- is primary (weight 100), any other is weight 60.
-- Every measure here is only introduced: it has NO roll call, no vr_positions and
-- no sponsorship rows. No vr_positions, roll call or member vote is written, so no
-- member score moves.
--
-- THE SOURCE. Every direction is read from the bill's official title, CRS summary
-- or introduced text in its GovInfo BILLSTATUS record, read 2026-12-08 (introduced text where no CRS summary exists); source_url
-- is the GovInfo introduced text. The topic's scope line in alignment-tool.js and
-- its chip in issue-map.js were read before each direction was set.
--
-- Idempotent: each block selects its measure first and creates it only when
-- missing; each mapping is guarded by NOT EXISTS.
--
-- pack-generation: derived — every row that lands moves mappingVersion() in
--   netlify/lib/vr-pack.ts, so member packs built on the old mapping retire.

-- H.R. 7909 · 119th · Medicare Expansion and Lowering Costs Now Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7909'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 7909', 'Medicare Expansion and Lowering Costs Now Act',
      'Medicare Expansion and Lowering Costs Now Act', 'Would let people aged 50 to 64 buy into Medicare.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/7909', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/7909', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr7909.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7909ih/html/BILLS-119hr7909ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'medicare') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'medicare', 100, true,
      'yea_supports', 'CRS summary: allows individuals aged 50 to 64 to enroll in Medicare (a Medicare buy-in option) and sets up a Medicare supplemental option to cover cost-sharing.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7909ih/html/BILLS-119hr7909ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'healthcare') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'healthcare', 60, false,
      'yea_supports', 'CRS summary: creates a Medicare buy-in for ages 50 to 64 and expands eligibility for the premium tax credit.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7909ih/html/BILLS-119hr7909ih.htm');
  END IF;
END $$;

-- S. 5700 · 119th · Medicare at 50 Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5700'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5700', 'Medicare at 50 Act',
      'Medicare at 50 Act', 'Would let citizens and permanent residents aged 50 to 64 buy into Medicare.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5700', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5700', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5700.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5700is/html/BILLS-119s5700is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'medicare') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'medicare', 100, true,
      'yea_supports', 'Official title: provides an option for any citizen or permanent resident of the United States age 50 to 64 to buy into Medicare.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5700is/html/BILLS-119s5700is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'healthcare') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'healthcare', 60, false,
      'yea_supports', 'Official title: provides an option for any citizen or permanent resident age 50 to 64 to buy into Medicare.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5700is/html/BILLS-119s5700is.htm');
  END IF;
END $$;

-- H.R. 213 · 119th · To prohibit the use of Federal financial assistance for a certain high-speed rail developm
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 213'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 213', 'To prohibit the use of Federal financial assistance for a certain high-speed rail development project in the State of California, and for other purposes.',
      'To prohibit the use of Federal financial assistance for a certain high-speed rail development project in the State of California, and for other purposes.', 'Would bar federal funds for California''s high-speed rail project.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/213', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/213', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr213.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr213ih/html/BILLS-119hr213ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'transit') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'transit', 100, true,
      'yea_opposes', 'CRS summary: prohibits the state of California from receiving federal funds for a high-speed rail corridor development project.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr213ih/html/BILLS-119hr213ih.htm');
  END IF;
END $$;

-- S. 4297 · 119th · Keep Public Funds in Public Schools Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 4297'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 4297', 'Keep Public Funds in Public Schools Act',
      'Keep Public Funds in Public Schools Act', 'Would repeal the federal tax credit for gifts to private school scholarship groups.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/4297', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/4297', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4297.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s4297is/html/BILLS-119s4297is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'school_choice') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'school_choice', 100, true,
      'yea_opposes', 'Official title: repeals the tax credit for contributions of individuals to scholarship granting organizations.', 'https://www.govinfo.gov/content/pkg/BILLS-119s4297is/html/BILLS-119s4297is.htm');
  END IF;
END $$;

-- H.R. 9289 · 119th · Keep Public Funds in Public Schools Act of 2026
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9289'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9289', 'Keep Public Funds in Public Schools Act of 2026',
      'Keep Public Funds in Public Schools Act of 2026', 'Would repeal the federal tax credit for gifts to private school scholarship groups.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9289', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9289', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9289.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9289ih/html/BILLS-119hr9289ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'school_choice') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'school_choice', 100, true,
      'yea_opposes', 'Official title: repeals the tax credit for contributions of individuals to scholarship granting organizations.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9289ih/html/BILLS-119hr9289ih.htm');
  END IF;
END $$;

-- H.R. 10261 · 119th · Edgely Community Protection and Transparency Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10261'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10261', 'Edgely Community Protection and Transparency Act',
      'Edgely Community Protection and Transparency Act', 'Would require more analysis in environmental reviews of projects that take private property.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10261', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10261', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10261.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10261ih/html/BILLS-119hr10261ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'permitting_reform') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'permitting_reform', 100, true,
      'yea_opposes', 'Official title: requires additional information and analysis in environmental impact statements prepared for major Federal actions that involve the acquisition of private property.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10261ih/html/BILLS-119hr10261ih.htm');
  END IF;
END $$;

-- S. 1240 · 119th · Defending America’s Future Elections Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 1240'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 1240', 'Defending America’s Future Elections Act',
      'Defending America’s Future Elections Act', 'Would cancel the executive order requiring proof of citizenship on the federal voter registration form.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/1240', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/1240', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s1240.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s1240is/html/BILLS-119s1240is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'proof_of_citizenship') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'proof_of_citizenship', 100, true,
      'yea_opposes', 'CRS summary: nullifies Executive Order 14248, which directs the Election Assistance Commission to require documentary proof of U.S. citizenship on the national mail voter registration form.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1240is/html/BILLS-119s1240is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'election_security') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'election_security', 60, false,
      'yea_opposes', 'CRS summary: nullifies Executive Order 14248 on documentary proof of citizenship for voter registration and bars federal funds from carrying it out.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1240is/html/BILLS-119s1240is.htm');
  END IF;
END $$;

-- S. 4369 · 119th · Absentee and Mail Voter Protection Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 4369'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 4369', 'Absentee and Mail Voter Protection Act',
      'Absentee and Mail Voter Protection Act', 'Would cancel the executive order on state citizenship lists and mail ballot delivery.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/4369', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/4369', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4369.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s4369is/html/BILLS-119s4369is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'election_security') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'election_security', 100, true,
      'yea_opposes', 'Introduced text: Executive Order 14399, which directs State citizenship lists for Federal election purposes and limits Postal Service delivery of mail ballots, "shall have no force or effect," and no Federal funds may carry it out.', 'https://www.govinfo.gov/content/pkg/BILLS-119s4369is/html/BILLS-119s4369is.htm');
  END IF;
END $$;

-- H.R. 3850 · 119th · District of Columbia Non-Discrimination Home Rule Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3850'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 3850', 'District of Columbia Non-Discrimination Home Rule Act of 2025',
      'District of Columbia Non-Discrimination Home Rule Act of 2025', 'Would end the Religious Freedom Restoration Act''s protections in the District of Columbia.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/3850', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/3850', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr3850.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3850ih/html/BILLS-119hr3850ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'religious_liberty') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'religious_liberty', 100, true,
      'yea_opposes', 'Official title: amends the Religious Freedom Restoration Act of 1993 to eliminate the applicability of such Act to the District of Columbia.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3850ih/html/BILLS-119hr3850ih.htm');
  END IF;
END $$;

-- S. 894 · 119th · Do No Harm Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 894'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 894', 'Do No Harm Act',
      'Do No Harm Act', 'Would bar use of the Religious Freedom Restoration Act against civil rights, wage and certain other laws.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/894', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/894', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s894.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s894is/html/BILLS-119s894is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'religious_liberty') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'religious_liberty', 100, true,
      'yea_opposes', 'CRS summary: prohibits the application of the Religious Freedom Restoration Act of 1993 to specified federal laws, such as civil rights, wage and benefit, and child protection laws.', 'https://www.govinfo.gov/content/pkg/BILLS-119s894is/html/BILLS-119s894is.htm');
  END IF;
END $$;

-- H.R. 1954 · 119th · Do No Harm Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1954'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1954', 'Do No Harm Act',
      'Do No Harm Act', 'Would bar use of the Religious Freedom Restoration Act against civil rights, wage and certain other laws.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1954', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1954', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1954.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1954ih/html/BILLS-119hr1954ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'religious_liberty') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'religious_liberty', 100, true,
      'yea_opposes', 'CRS summary: prohibits the application of the Religious Freedom Restoration Act of 1993 to specified federal laws, such as civil rights, wage and benefit, and child protection laws.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1954ih/html/BILLS-119hr1954ih.htm');
  END IF;
END $$;

-- H.R. 3877 · 119th · Washington, D.C. Residents Voting Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3877'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 3877', 'Washington, D.C. Residents Voting Act',
      'Washington, D.C. Residents Voting Act', 'Would return the District of Columbia''s residential areas to Maryland instead of making it a state.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/3877', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/3877', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr3877.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3877ih/html/BILLS-119hr3877ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'dc_statehood') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'dc_statehood', 100, true,
      'yea_opposes', 'Official title: provides for the retrocession of the District of Columbia to Maryland.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3877ih/html/BILLS-119hr3877ih.htm');
  END IF;
END $$;

-- H.R. 9309 · 119th · PRIDE Act of 2026
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9309'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9309', 'PRIDE Act of 2026',
      'PRIDE Act of 2026', 'Would expand federal financial agencies'' inclusion offices to cover LGBTQI+ inclusion.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9309', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9309', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9309.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9309ih/html/BILLS-119hr9309ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'end_dei') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'end_dei', 100, true,
      'yea_opposes', 'Official title: expands the Offices of Minority and Women Inclusion to encompass LGBTQI+ inclusion.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9309ih/html/BILLS-119hr9309ih.htm');
  END IF;
END $$;

-- H.R. 1654 · 119th · CUTS Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1654'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1654', 'CUTS Act',
      'CUTS Act', 'Would take back unspent COVID-19 relief and certain highway program funds.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1654', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1654', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1654.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1654ih/html/BILLS-119hr1654ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'infrastructure') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'infrastructure', 100, true,
      'yea_opposes', 'Introduced text: rescinds unobligated funds for the Congestion Mitigation and Air Quality Improvement Program, the Carbon Reduction Program and the PROTECT Program (title 23, highways).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1654ih/html/BILLS-119hr1654ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'cut_spending') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'cut_spending', 60, false,
      'yea_supports', 'Official title: rescinds unobligated COVID-19 relief funds and certain infrastructure funds.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1654ih/html/BILLS-119hr1654ih.htm');
  END IF;
END $$;

-- H.R. 7252 · 119th · Restoring Community Trust Act of 2026
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7252'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 7252', 'Restoring Community Trust Act of 2026',
      'Restoring Community Trust Act of 2026', 'Would repeal the federal law that bars local limits on sharing information with immigration officials.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/7252', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/7252', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr7252.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7252ih/html/BILLS-119hr7252ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'sanctuary_cities') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'sanctuary_cities', 100, true,
      'yea_opposes', 'Official title: repeals section 642 of the Illegal Immigration Reform and Immigrant Responsibility Act of 1996 (8 U.S.C. 1373), which bars State and local governments from restricting information sharing with federal immigration officials.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7252ih/html/BILLS-119hr7252ih.htm');
  END IF;
END $$;

-- H.R. 114 · 119th · Responsible Path to Full Obamacare Repeal Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 114'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 114', 'Responsible Path to Full Obamacare Repeal Act',
      'Responsible Path to Full Obamacare Repeal Act', 'Would repeal the Affordable Care Act.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/114', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/114', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr114.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr114ih/html/BILLS-119hr114ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'aca_subsidies') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'aca_subsidies', 100, true,
      'yea_opposes', 'CRS summary: repeals the Patient Protection and Affordable Care Act and the Health Care and Education Reconciliation Act of 2010, effective at the beginning of FY2026.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr114ih/html/BILLS-119hr114ih.htm');
  END IF;
END $$;
