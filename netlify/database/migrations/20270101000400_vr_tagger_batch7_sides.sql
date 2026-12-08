-- ────────────────────────────────────────────────────────────────────────────
-- Tagger audit batch 7 — curated Opposes and Supports readings (data only)
-- ────────────────────────────────────────────────────────────────────────────
-- WHAT IT ADDS. 31 introduced 119th bills and joint resolutions not yet on file
-- (vr_measures + vr_measure_issues rows). The first key of each is primary
-- (weight 100), any other is weight 60. Most are same-name companions of bills
-- already on file with the same reading.
-- Every measure here is only introduced: it has NO roll call, no vr_positions and
-- no sponsorship rows. No vr_positions, roll call or member vote is written, so no
-- member score moves.
--
-- THE SOURCE. Every direction is read from the bill's official title, CRS summary
-- or introduced text in its GovInfo BILLSTATUS record, read 2026-12-08; source_url
-- is the GovInfo introduced text. The topic's scope line in alignment-tool.js and
-- its chip in issue-map.js were read before each direction was set.
--
-- Idempotent: each block selects its measure first and creates it only when
-- missing; each mapping is guarded by NOT EXISTS.
--
-- pack-generation: derived — every row that lands moves mappingVersion() in
--   netlify/lib/vr-pack.ts, so member packs built on the old mapping retire.

-- H.R. 9854 · 119th · Citizenship Act of 2026
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9854'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9854', 'Citizenship Act of 2026',
      'Citizenship Act of 2026', 'Would exclude the children of people who enter without authorization, or for birth tourism, from birthright citizenship.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9854', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9854', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9854.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9854ih/html/BILLS-119hr9854ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'birthright_citizenship') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'birthright_citizenship', 100, true,
      'yea_opposes', 'Official title: declares that a person who enters the United States "without authorization or for the purpose of engaging in birth tourism is considered an invader" and amends the Immigration and Nationality Act "to exclude the children of invaders from birthright citizenship."', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9854ih/html/BILLS-119hr9854ih.htm');
  END IF;
END $$;

-- S. 333 · 119th · Homeowner Energy Freedom Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 333'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 333', 'Homeowner Energy Freedom Act',
      'Homeowner Energy Freedom Act', 'Would repeal Inflation Reduction Act home electrification subsidies and take back unspent funds.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/333', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/333', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s333.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s333is/html/BILLS-119s333is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'climate_action') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'climate_action', 100, true,
      'yea_opposes', 'Official title: repeals sections 50122, 50123 and 50131 of the Inflation Reduction Act (home electrification subsidies) and rescinds their unobligated balances.', 'https://www.govinfo.gov/content/pkg/BILLS-119s333is/html/BILLS-119s333is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'cut_spending') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'cut_spending', 60, false,
      'yea_supports', 'Official title: rescinds the unobligated balances of the repealed home electrification funds.', 'https://www.govinfo.gov/content/pkg/BILLS-119s333is/html/BILLS-119s333is.htm');
  END IF;
END $$;

-- S. 914 · 119th · Protect Veteran Jobs Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 914'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 914', 'Protect Veteran Jobs Act',
      'Protect Veteran Jobs Act', 'Would make veteran federal employees fired without cause eligible to get their jobs back.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/914', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/914', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s914.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s914is/html/BILLS-119s914is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'federal_workforce_cuts') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'federal_workforce_cuts', 100, true,
      'yea_opposes', 'Official title: makes veteran Federal employees who were involuntarily dismissed without cause eligible for reinstatement.', 'https://www.govinfo.gov/content/pkg/BILLS-119s914is/html/BILLS-119s914is.htm');
  END IF;
END $$;

-- S. 515 · 119th · A bill to repeal the Impoundment Control Act of 1974.
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 515'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 515', 'A bill to repeal the Impoundment Control Act of 1974.',
      'A bill to repeal the Impoundment Control Act of 1974.', 'Would repeal the Impoundment Control Act, which limits the President''s power to withhold appropriated funds.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/515', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/515', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s515.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s515is/html/BILLS-119s515is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'power_of_purse') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'power_of_purse', 100, true,
      'yea_opposes', 'CRS summary: repeals the Impoundment Control Act of 1974, which limits the President''s authority to withhold funds Congress appropriated.', 'https://www.govinfo.gov/content/pkg/BILLS-119s515is/html/BILLS-119s515is.htm');
  END IF;
END $$;

-- H.R. 10332 · 119th · Sunset Section 230 Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10332'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10332', 'Sunset Section 230 Act',
      'Sunset Section 230 Act', 'Would repeal Section 230 of the Communications Act.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10332', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10332', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10332.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10332ih/html/BILLS-119hr10332ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'section_230') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'section_230', 100, true,
      'yea_opposes', 'Official title: repeals section 230 of the Communications Act of 1934.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10332ih/html/BILLS-119hr10332ih.htm');
  END IF;
END $$;

-- S. 1628 · 119th · Improving Access to Nutrition Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 1628'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 1628', 'Improving Access to Nutrition Act of 2025',
      'Improving Access to Nutrition Act of 2025', 'Would repeal the SNAP work requirement for able-bodied adults.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/1628', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/1628', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s1628.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s1628is/html/BILLS-119s1628is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'safety_net_work_requirements') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'safety_net_work_requirements', 100, true,
      'yea_opposes', 'Official title: repeals the work requirement that disqualifies able-bodied adults from the Supplemental Nutrition Assistance Program.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1628is/html/BILLS-119s1628is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'snap_benefits') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'snap_benefits', 60, false,
      'yea_supports', 'Official title: repeals the SNAP work requirement that disqualifies able-bodied adults.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1628is/html/BILLS-119s1628is.htm');
  END IF;
END $$;

-- H.J.Res. 33 · 119th · Providing for congressional disapproval under chapter 8 of title 5, United States Code, of
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'resolution' AND chamber = 'house' AND congress = 119 AND number = 'H.J.Res. 33'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('resolution', 119, 'house', 'H.J.Res. 33', 'Providing for congressional disapproval under chapter 8 of title 5, United States Code, of the rule submitted by the Federal Communications Commission relating to "Addressing the Homework Gap Through the E-Rate Program".',
      'Providing for congressional disapproval under chapter 8 of title 5, United States Code, of the rule submitted by the Federal Communications Commission relating to "Addressing the Homework Gap Through the E-Rate Program".', 'Would cancel the FCC rule letting E-Rate schools and libraries buy Wi-Fi hotspots for off-site use.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-joint-resolution/33', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-joint-resolution/33', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hjres/BILLSTATUS-119hjres33.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres33ih/html/BILLS-119hjres33ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'broadband') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'broadband', 100, true,
      'yea_opposes', 'CRS summary: nullifies the FCC rule that lets E-Rate schools and libraries buy discounted Wi-Fi hotspots and mobile service for off-premises use by students, staff and patrons.', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres33ih/html/BILLS-119hjres33ih.htm');
  END IF;
END $$;

-- S. 83 · 119th · Thin Blue Line Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 83'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 83', 'Thin Blue Line Act',
      'Thin Blue Line Act', 'Would add killing or targeting a first responder as a death penalty factor.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/83', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/83', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s83.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s83is/html/BILLS-119s83is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'death_penalty') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'death_penalty', 100, true,
      'yea_supports', 'CRS summary: adds killing or targeting a law enforcement officer, firefighter or other first responder to the death penalty aggravating factors.', 'https://www.govinfo.gov/content/pkg/BILLS-119s83is/html/BILLS-119s83is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'tough_on_crime') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'tough_on_crime', 60, false,
      'yea_supports', 'CRS summary: adds killing or targeting a law enforcement officer, firefighter or other first responder to the death penalty aggravating factors.', 'https://www.govinfo.gov/content/pkg/BILLS-119s83is/html/BILLS-119s83is.htm');
  END IF;
END $$;

-- S. 3104 · 119th · Ideologically Motivated Violence Accountability Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 3104'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 3104', 'Ideologically Motivated Violence Accountability Act',
      'Ideologically Motivated Violence Accountability Act', 'Would make ideologically motivated crimes eligible for the death penalty.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/3104', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/3104', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s3104.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s3104is/html/BILLS-119s3104is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'death_penalty') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'death_penalty', 100, true,
      'yea_supports', 'Official title: makes ideologically motivated crimes eligible for the death penalty.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3104is/html/BILLS-119s3104is.htm');
  END IF;
END $$;

-- H.R. 8766 · 119th · Deal Death, Face Death Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 8766'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 8766', 'Deal Death, Face Death Act',
      'Deal Death, Face Death Act', 'Would provide the death penalty for dealing fentanyl to a person who dies from it.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/8766', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/8766', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr8766.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8766ih/html/BILLS-119hr8766ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'death_penalty') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'death_penalty', 100, true,
      'yea_supports', 'Official title: provides for the death penalty for anyone who knowingly deals fentanyl to a person who dies from using it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8766ih/html/BILLS-119hr8766ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'immig_fentanyl') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'immig_fentanyl', 60, false,
      'yea_supports', 'Official title: provides for the death penalty for anyone who knowingly deals fentanyl to a person who dies from using it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8766ih/html/BILLS-119hr8766ih.htm');
  END IF;
END $$;

-- H.R. 7702 · 119th · Death Penalty for Child Rapists Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7702'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 7702', 'Death Penalty for Child Rapists Act',
      'Death Penalty for Child Rapists Act', 'Would authorize the death penalty for certain sexual abuse offenses against children.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/7702', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/7702', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr7702.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7702ih/html/BILLS-119hr7702ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'death_penalty') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'death_penalty', 100, true,
      'yea_supports', 'Official title: authorizes capital punishment for certain sexual abuse offenses against children.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7702ih/html/BILLS-119hr7702ih.htm');
  END IF;
END $$;

-- S. 256 · 119th · Pardon Transparency and Accountability Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 256'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 256', 'Pardon Transparency and Accountability Act of 2025',
      'Pardon Transparency and Accountability Act of 2025', 'Would require the President to publish a statement of reasons for pardons.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/256', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/256', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s256.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s256is/html/BILLS-119s256is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'pardon_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'pardon_power', 100, true,
      'yea_supports', 'Official title: requires the President to publish a statement of reasons for pardons.', 'https://www.govinfo.gov/content/pkg/BILLS-119s256is/html/BILLS-119s256is.htm');
  END IF;
END $$;

-- S. 5212 · 119th · No Payoffs for Pardons Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5212'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5212', 'No Payoffs for Pardons Act',
      'No Payoffs for Pardons Act', 'Would require pardon recipients to file disclosure reports and treat pardons as a thing of value under the bribery law.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5212', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5212', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5212.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5212is/html/BILLS-119s5212is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'pardon_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'pardon_power', 100, true,
      'yea_supports', 'Official title: reforms executive clemency; the text requires clemency recipients to file disclosure reports and counts a pardon as a thing of value under the federal bribery law.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5212is/html/BILLS-119s5212is.htm');
  END IF;
END $$;

-- H.J.Res. 13 · 119th · Proposing an amendment to the Constitution of the United States limiting the pardon power 
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'resolution' AND chamber = 'house' AND congress = 119 AND number = 'H.J.Res. 13'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('resolution', 119, 'house', 'H.J.Res. 13', 'Proposing an amendment to the Constitution of the United States limiting the pardon power of the President.',
      'Proposing an amendment to the Constitution of the United States limiting the pardon power of the President.', 'Would propose an amendment limiting the President''s pardon power.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-joint-resolution/13', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-joint-resolution/13', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hjres/BILLSTATUS-119hjres13.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres13ih/html/BILLS-119hjres13ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'pardon_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'pardon_power', 100, true,
      'yea_supports', 'CRS summary: proposes a constitutional amendment that bars the President from pardoning himself or herself, relatives, administration members or paid campaign employees, and voids pardons issued for a corrupt purpose.', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres13ih/html/BILLS-119hjres13ih.htm');
  END IF;
END $$;

-- H.J.Res. 135 · 119th · Proposing an amendment to the Constitution of the United States to limit the pardon power 
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'resolution' AND chamber = 'house' AND congress = 119 AND number = 'H.J.Res. 135'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('resolution', 119, 'house', 'H.J.Res. 135', 'Proposing an amendment to the Constitution of the United States to limit the pardon power of the President.',
      'Proposing an amendment to the Constitution of the United States to limit the pardon power of the President.', 'Would propose an amendment limiting the President''s pardon power.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-joint-resolution/135', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-joint-resolution/135', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hjres/BILLSTATUS-119hjres135.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres135ih/html/BILLS-119hjres135ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'pardon_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'pardon_power', 100, true,
      'yea_supports', 'Official title: proposes a constitutional amendment to limit the pardon power of the President.', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres135ih/html/BILLS-119hjres135ih.htm');
  END IF;
END $$;

-- S. 4622 · 119th · PATCH Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 4622'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 4622', 'PATCH Act',
      'PATCH Act', 'Would bar medical debt from consumer credit reports.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/4622', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/4622', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4622.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s4622is/html/BILLS-119s4622is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'medical_debt') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'medical_debt', 100, true,
      'yea_supports', 'Official title: prohibits the inclusion of medical debt on a consumer report.', 'https://www.govinfo.gov/content/pkg/BILLS-119s4622is/html/BILLS-119s4622is.htm');
  END IF;
END $$;

-- S. 5017 · 119th · More Paid Leave for More Americans Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5017'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5017', 'More Paid Leave for More Americans Act',
      'More Paid Leave for More Americans Act', 'Would fund state paid leave programs through Labor Department grants.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5017', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5017', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5017.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5017is/html/BILLS-119s5017is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'paid_leave') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'paid_leave', 100, true,
      'yea_supports', 'Official title: directs the Secretary of Labor to award grants to States to carry out a paid leave program.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5017is/html/BILLS-119s5017is.htm');
  END IF;
END $$;

-- H.J.Res. 94 · 119th · Proposing an amendment to the Constitution of the United States to limit the number of ter
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'resolution' AND chamber = 'house' AND congress = 119 AND number = 'H.J.Res. 94'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('resolution', 119, 'house', 'H.J.Res. 94', 'Proposing an amendment to the Constitution of the United States to limit the number of terms that a Member of Congress may serve.',
      'Proposing an amendment to the Constitution of the United States to limit the number of terms that a Member of Congress may serve.', 'Would propose an amendment limiting how many terms Members of Congress may serve.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-joint-resolution/94', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-joint-resolution/94', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hjres/BILLSTATUS-119hjres94.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres94ih/html/BILLS-119hjres94ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'term_limits') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'term_limits', 100, true,
      'yea_supports', 'Official title: proposes a constitutional amendment to limit the number of terms a Member of Congress may serve.', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres94ih/html/BILLS-119hjres94ih.htm');
  END IF;
END $$;

-- S. 3028 · 119th · Protecting Ballot Measures From Foreign Influence Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 3028'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 3028', 'Protecting Ballot Measures From Foreign Influence Act of 2025',
      'Protecting Ballot Measures From Foreign Influence Act of 2025', 'Would bar foreign money in ballot measure campaigns.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/3028', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/3028', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s3028.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s3028is/html/BILLS-119s3028is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'foreign_election_interference') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'foreign_election_interference', 100, true,
      'yea_supports', 'CRS summary: prohibits contributions or donations by foreign nationals in connection with state or local ballot initiatives or referenda.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3028is/html/BILLS-119s3028is.htm');
  END IF;
END $$;

-- S. 5747 · 119th · Protecting America from Seasonal and Pandemic Influenza Act of 2026
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5747'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5747', 'Protecting America from Seasonal and Pandemic Influenza Act of 2026',
      'Protecting America from Seasonal and Pandemic Influenza Act of 2026', 'Would fund flu vaccine, treatment and stockpile programs against seasonal and pandemic influenza.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5747', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5747', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5747.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5747is/html/BILLS-119s5747is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'pandemic_preparedness', 100, true,
      'yea_supports', 'Official title: protects against seasonal and pandemic influenza; the text funds flu vaccine, therapeutics and stockpile programs.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5747is/html/BILLS-119s5747is.htm');
  END IF;
END $$;

-- H.R. 1745 · 119th · HOPE for Homeownership Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1745'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1745', 'HOPE for Homeownership Act',
      'HOPE for Homeownership Act', 'Would tax certain hedge funds that keep too many single-family homes.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1745', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1745', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1745.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1745ih/html/BILLS-119hr1745ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'institutional_homebuyers') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'institutional_homebuyers', 100, true,
      'yea_supports', 'Official title: imposes an excise tax on certain hedge funds that fail to dispose of excess single-family residences.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1745ih/html/BILLS-119hr1745ih.htm');
  END IF;
END $$;

-- S. 3930 · 119th · HOPE (Humans over Private Equity) for Homeownership Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 3930'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 3930', 'HOPE (Humans over Private Equity) for Homeownership Act',
      'HOPE (Humans over Private Equity) for Homeownership Act', 'Would tax hedge funds that buy single-family homes.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/3930', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/3930', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s3930.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s3930is/html/BILLS-119s3930is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'institutional_homebuyers') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'institutional_homebuyers', 100, true,
      'yea_supports', 'Official title: imposes an excise tax on the acquisition of single-family residences by hedge fund taxpayers.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3930is/html/BILLS-119s3930is.htm');
  END IF;
END $$;

-- H.R. 8623 · 119th · GUARD Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 8623'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 8623', 'GUARD Act',
      'GUARD Act', 'Would require AI chatbots to verify ages and make certain disclosures.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/8623', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/8623', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr8623.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8623ih/html/BILLS-119hr8623ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'ai_regulation') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'ai_regulation', 100, true,
      'yea_supports', 'Official title: requires artificial intelligence chatbots to implement age verification measures and make certain disclosures.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8623ih/html/BILLS-119hr8623ih.htm');
  END IF;
END $$;

-- H.R. 3460 · 119th · AI Whistleblower Protection Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3460'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 3460', 'AI Whistleblower Protection Act',
      'AI Whistleblower Protection Act', 'Would protect workers who report AI security problems or violations.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/3460', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/3460', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr3460.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3460ih/html/BILLS-119hr3460ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'ai_regulation') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'ai_regulation', 100, true,
      'yea_supports', 'Official title: prohibits employment discrimination against whistleblowers reporting AI security vulnerabilities or AI violations.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3460ih/html/BILLS-119hr3460ih.htm');
  END IF;
END $$;

-- H.R. 3388 · 119th · Preventing Elected Leaders from Owning Securities and Investments (PELOSI) Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3388'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 3388', 'Preventing Elected Leaders from Owning Securities and Investments (PELOSI) Act',
      'Preventing Elected Leaders from Owning Securities and Investments (PELOSI) Act', 'Would bar Members of Congress from certain financial transactions.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/3388', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/3388', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr3388.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3388ih/html/BILLS-119hr3388ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'stock_trading_ban') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'stock_trading_ban', 100, true,
      'yea_supports', 'Official title: prohibits transactions involving certain financial instruments by Members of Congress.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3388ih/html/BILLS-119hr3388ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 60, false,
      'yea_supports', 'Official title: prohibits transactions involving certain financial instruments by Members of Congress.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3388ih/html/BILLS-119hr3388ih.htm');
  END IF;
END $$;

-- S. 1814 · 119th · Supreme Court Ethics, Recusal, and Transparency Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 1814'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 1814', 'Supreme Court Ethics, Recusal, and Transparency Act of 2025',
      'Supreme Court Ethics, Recusal, and Transparency Act of 2025', 'Would require the Supreme Court to adopt a code of conduct and gift and income disclosure rules.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/1814', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/1814', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s1814.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s1814is/html/BILLS-119s1814is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'scotus_ethics') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'scotus_ethics', 100, true,
      'yea_supports', 'CRS summary: requires the Supreme Court to adopt a code of conduct, misconduct complaint procedures and gift and income disclosure rules.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1814is/html/BILLS-119s1814is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'scotus_reform') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'scotus_reform', 60, false,
      'yea_supports', 'CRS summary: requires the Supreme Court to adopt a code of conduct, misconduct complaint procedures and gift and income disclosure rules.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1814is/html/BILLS-119s1814is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 60, false,
      'yea_supports', 'CRS summary: requires the Supreme Court to adopt a code of conduct, misconduct complaint procedures and gift and income disclosure rules.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1814is/html/BILLS-119s1814is.htm');
  END IF;
END $$;

-- S. 3914 · 119th · Supreme Court Ethics and Investigations Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 3914'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 3914', 'Supreme Court Ethics and Investigations Act',
      'Supreme Court Ethics and Investigations Act', 'Would set up ethics and investigative counsel offices within the Supreme Court.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/3914', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/3914', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s3914.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s3914is/html/BILLS-119s3914is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'scotus_ethics') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'scotus_ethics', 100, true,
      'yea_supports', 'Official title: establishes an Office of Ethics Counsel and an Office of Investigative Counsel within the Supreme Court.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3914is/html/BILLS-119s3914is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'scotus_reform') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'scotus_reform', 60, false,
      'yea_supports', 'Official title: establishes an Office of Ethics Counsel and an Office of Investigative Counsel within the Supreme Court.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3914is/html/BILLS-119s3914is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 60, false,
      'yea_supports', 'Official title: establishes an Office of Ethics Counsel and an Office of Investigative Counsel within the Supreme Court.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3914is/html/BILLS-119s3914is.htm');
  END IF;
END $$;

-- H.R. 2111 · 119th · To amend the Federal Food, Drug, and Cosmetic Act to exempt the premium cigar industry fro
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 2111'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 2111', 'To amend the Federal Food, Drug, and Cosmetic Act to exempt the premium cigar industry from certain regulations.',
      'To amend the Federal Food, Drug, and Cosmetic Act to exempt the premium cigar industry from certain regulations.', 'Would take premium cigars out of the federal tobacco product definition and FDA rules.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/2111', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/2111', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr2111.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2111ih/html/BILLS-119hr2111ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'tobacco_nicotine') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'tobacco_nicotine', 100, true,
      'yea_opposes', 'Official title: exempts the premium cigar industry from certain regulations; the text says a premium cigar is not a "tobacco product" under the Federal Food, Drug, and Cosmetic Act.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2111ih/html/BILLS-119hr2111ih.htm');
  END IF;
END $$;

-- S. 3922 · 119th · Traditional Cigar Manufacturing and Small Business Jobs Preservation Act of 2026
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 3922'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 3922', 'Traditional Cigar Manufacturing and Small Business Jobs Preservation Act of 2026',
      'Traditional Cigar Manufacturing and Small Business Jobs Preservation Act of 2026', 'Would exempt traditional and premium cigars from FDA rules and user fees.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/3922', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/3922', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s3922.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s3922is/html/BILLS-119s3922is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'tobacco_nicotine') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'tobacco_nicotine', 100, true,
      'yea_opposes', 'CRS summary: exempts traditional large and premium cigars from Food and Drug Administration regulation and FDA-assessed user fees.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3922is/html/BILLS-119s3922is.htm');
  END IF;
END $$;

-- H.R. 1980 · 119th · State Strategic Stockpile Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1980'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1980', 'State Strategic Stockpile Act of 2025',
      'State Strategic Stockpile Act of 2025', 'Would renew the state medical stockpile pilot program through 2030.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1980', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1980', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1980.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1980ih/html/BILLS-119hr1980ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'pandemic_preparedness', 100, true,
      'yea_supports', 'Official title: reauthorizes and makes improvements to the State medical stockpile pilot program through fiscal year 2030.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1980ih/html/BILLS-119hr1980ih.htm');
  END IF;
END $$;

-- S. 1631 · 119th · Restoring Safeguards for Dangerous Abortion Drugs Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 1631'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 1631', 'Restoring Safeguards for Dangerous Abortion Drugs Act',
      'Restoring Safeguards for Dangerous Abortion Drugs Act', 'Would restore the June 2011 mifepristone safety plan and withdraw the current one.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/1631', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/1631', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s1631.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s1631is/html/BILLS-119s1631is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'mifepristone') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'mifepristone', 100, true,
      'yea_opposes', 'Official title: requires HHS to approve a mifepristone safety plan (REMS) identical to the June 2011 one; the text withdraws the current plan. Same text as its House companion, H.R. 5646.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1631is/html/BILLS-119s1631is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'pro_choice') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'pro_choice', 60, false,
      'yea_opposes', 'Official title: requires HHS to approve a mifepristone safety plan (REMS) identical to the June 2011 one; the text withdraws the current plan. Same text as its House companion, H.R. 5646.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1631is/html/BILLS-119s1631is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'pro_life') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'pro_life', 60, false,
      'yea_supports', 'Official title: requires HHS to approve a mifepristone safety plan (REMS) identical to the June 2011 one; the text withdraws the current plan. Same text as its House companion, H.R. 5646.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1631is/html/BILLS-119s1631is.htm');
  END IF;
END $$;
