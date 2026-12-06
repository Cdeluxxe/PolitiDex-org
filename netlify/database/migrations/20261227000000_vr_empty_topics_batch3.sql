-- ────────────────────────────────────────────────────────────────────────────
-- Empty topic pages, batch 3 — curated bill directions for 22 topic keys
-- that had no bills (DATA MIGRATION: rows only, no schema change)
-- ────────────────────────────────────────────────────────────────────────────
-- WHAT IT ADDS. 65 new vr_measures rows (119th-Congress bills) and 65
-- vr_measure_issues rows, one per bill. No vr_positions, no roll call, no
-- member vote, and no score input. Each topic page (/i/<key>) lists bills from
-- these curated rows only, so until now these keys showed no bills:
--
--   retirement_savings             H.R. 2696, S. 1526, S. 5507
--   e_verify                       H.R. 251, S. 1151, S. 4620
--   immig_legal                    H.R. 5283, S. 2759
--   asylum_rules                   H.R. 1312, H.R. 871, S. 200
--   school_library_books           H.R. 7691
--   medical_debt                   H.R. 4827, S. 2519, H.R. 7478
--   pandemic_preparedness          H.R. 1108, H.R. 8447, S. 5671
--   safety_net_work_requirements   H.R. 1528, H.R. 1059, S. 447, H.R. 1279, H.R. 7522, H.R. 11194
--   nuclear_power                  S. 4267, H.R. 3667, S. 3814
--   institutional_homebuyers       H.R. 7138, S. 788, H.R. 9657, H.R. 3745
--   private_prisons                H.R. 3612
--   english_official_language      H.R. 1772, H.R. 1862, S. 542
--   military_draft                 S. 4537
--   north_korea_policy             H.R. 2622, H.R. 9963
--   china_policy                   H.R. 1575, H.R. 809, S. 2960
--   ai_jobs_automation             S. 5664, S. 5055, H.R. 10044
--   foreign_election_interference  H.R. 9874, S. 5075, H.R. 6738, H.R. 3535, S. 3129, H.R. 8721
--   redistricting_gerrymandering   H.R. 5449, S. 2885, H.R. 10380
--   pardon_power                   H.R. 9860, H.R. 11003, S. 5256, H.R. 10032
--   fed_independence               H.R. 4975
--   end_fed                        H.R. 1846, S. 869
--   federal_workforce_cuts         S. 295, H.R. 1511, H.R. 7256, H.R. 2880, H.R. 1637
--
-- THE SOURCE, READ 2026-12-05 from GovInfo: each bill's BILLSTATUS record
-- (https://www.govinfo.gov/bulkdata/BILLSTATUS/119/...) for number, official
-- title, introduced date and latest action, and each bill's introduced text
-- (https://www.govinfo.gov/content/pkg/BILLS-119.../html/...) for what it does.
-- Congress.gov HTML pages returned 403 to this box. None of these bills had a
-- CRS summary on file. Each row's source_url is the text it was read from, and
-- each rationale quotes the official title and the operative section.
--
-- DIRECTION is read against each key's chip in alignment-tool.js. yea_supports
-- means the text does what the chip asks; yea_opposes means it does the reverse.
-- yea_opposes rows: H.R. 7691 (school_library_books), H.R. 7522 (safety_net_work_requirements), H.R. 11194 (safety_net_work_requirements), S. 4537 (military_draft), H.R. 4975 (fed_independence), H.R. 2880 (federal_workforce_cuts), H.R. 1637 (federal_workforce_cuts).
-- Every other row is yea_supports.
-- Not in this batch, because no bill honestly maps or the key reads no side:
-- property_tax, flag_burning, cartel_strikes, yemen_policy, no_new_wars,
-- electoral_college, puerto_rico_status, net_neutrality, great_salt_lake, and
-- gun_balance (a *_balance key never reads a side, so a row would show Neutral).
--
-- WHAT IT DOES NOT DO. No sponsorship or cosponsorship rows, so member scores
-- do not move. No roll call is written. No scoring rule, ground truth,
-- Evidence Locker or publish rule changes. If later ingest attaches a real
-- recorded vote to one of these measures, it will read these directions.
-- Corpus copy: db/vr-issue-seed.json. Effect lines: _DOS_EFFECT in
-- consistency.js. Pinned by scripts/test-empty-topics-batch3.mjs.
--
-- Idempotent: each block selects its measure first and creates it only when
-- missing; every mapping is guarded by NOT EXISTS.
--
-- pack-generation: derived — 65 vr_measure_issues rows below, each
--   guarded by NOT EXISTS so a re-run is a no-op. Every row that lands moves
--   mappingVersion() in netlify/lib/vr-pack.ts, so every member pack built on
--   the old mapping is retired by its key.

-- H.R. 2696 · 119th · Retirement Savings for Americans Act of 2025 — retirement_savings
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 2696'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 2696', 'Retirement Savings for Americans Act of 2025',
      'Retirement Savings for Americans Act of 2025', 'Creates the American Worker Retirement Plan, with a government match tax credit, to help workers build retirement savings. Introduced 2025-04-07. Latest action (2025-04-07): Referred to the Committee on Education and Workforce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/2696', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/2696', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr2696.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2696ih/html/BILLS-119hr2696ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'retirement_savings') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'retirement_savings', 100, true,
      'yea_supports', 'Official title as introduced: "To establish the American Worker Retirement Plan, improve the financial security of working Americans by facilitating the accumulation of wealth, and for other purposes." The introduced text in Sec. 101 sets up "The American Worker Retirement Fund," Sec. 104 covers enrollment, and Sec. 301 adds a "Government Match Tax Credit". A yea backs helping workers save for retirement.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2696ih/html/BILLS-119hr2696ih.htm');
  END IF;
END $$;

-- S. 1526 · 119th · Retirement Savings for Americans Act of 2025 — retirement_savings
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 1526'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 1526', 'Retirement Savings for Americans Act of 2025',
      'Retirement Savings for Americans Act of 2025', 'Creates the American Worker Retirement Plan, with a government match tax credit, to help workers build retirement savings. Introduced 2025-04-30. Latest action (2025-04-30): Read twice and referred to the Committee on Finance.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/1526', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/1526', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s1526.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s1526is/html/BILLS-119s1526is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'retirement_savings') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'retirement_savings', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to establish the American Worker Retirement Plan, improve the financial security of working Americans by facilitating the accumulation of wealth, and for other purposes." The introduced text in Sec. 101 sets up "The American Worker Retirement Fund," Sec. 104 covers enrollment, and Sec. 301 adds a "Government Match Tax Credit". A yea backs helping workers save for retirement.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1526is/html/BILLS-119s1526is.htm');
  END IF;
END $$;

-- S. 5507 · 119th · Saver's Match Enhancement Act of 2026 — retirement_savings
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5507'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5507', 'Saver''s Match Enhancement Act of 2026',
      'Saver''s Match Enhancement Act of 2026', 'Raises the federal Saver’s Match rate and widens who can get it. Introduced 2026-09-24. Latest action (2026-09-24): Read twice and referred to the Committee on Finance.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5507', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5507', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5507.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5507is/html/BILLS-119s5507is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'retirement_savings') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'retirement_savings', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to amend the Internal Revenue Code of 1986 to expand retirement savings opportunities for more American families." The introduced text in Sec. 2 changes the Saver’s Match rate in section 6433(b)(1) of the tax code from "50 percent" to "100 percent" and raises the income limit from "$41,000" to "$85,000". A yea backs helping workers save for retirement.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5507is/html/BILLS-119s5507is.htm');
  END IF;
END $$;

-- H.R. 251 · 119th · Legal Workforce Act — e_verify
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 251'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 251', 'Legal Workforce Act',
      'Legal Workforce Act', 'Makes the electronic employment eligibility verification system mandatory and permanent. Introduced 2025-01-09. Latest action (2025-01-09): Referred to the Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/251', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/251', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr251.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr251ih/html/BILLS-119hr251ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'e_verify') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'e_verify', 100, true,
      'yea_supports', 'Official title as introduced: "To amend the Immigration and Nationality Act to make mandatory and permanent requirements relating to use of an electronic employment eligibility verification system, and for other purposes." The introduced text in Sec. 2 rewrites section 274A(b) of the Immigration and Nationality Act, "Employment Eligibility Verification Process," and is read with its official title, which says it makes the system mandatory and permanent. A yea makes E-Verify mandatory or wider.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr251ih/html/BILLS-119hr251ih.htm');
  END IF;
END $$;

-- S. 1151 · 119th · Accountability Through Electronic Verification Act — e_verify
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 1151'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 1151', 'Accountability Through Electronic Verification Act',
      'Accountability Through Electronic Verification Act', 'Expands the use of E-Verify to hold employers accountable. Introduced 2025-03-26. Latest action (2025-03-26): Read twice and referred to the Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/1151', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/1151', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s1151.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s1151is/html/BILLS-119s1151is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'e_verify') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'e_verify', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to expand the use of E-Verify to hold employers accountable, and for other purposes." The introduced text in Sec. 2, "Permanent reauthorization," makes E-Verify permanent and in Sec. 3, "Mandatory use of E-Verify," requires its use. A yea makes E-Verify mandatory or wider.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1151is/html/BILLS-119s1151is.htm');
  END IF;
END $$;

-- S. 4620 · 119th · Mandatory E-Verify Act of 2026 — e_verify
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 4620'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 4620', 'Mandatory E-Verify Act of 2026',
      'Mandatory E-Verify Act of 2026', 'Permanently establishes E-Verify and requires all employers to use it. Introduced 2026-05-21. Latest action (2026-05-21): Read twice and referred to the Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/4620', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/4620', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4620.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s4620is/html/BILLS-119s4620is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'e_verify') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'e_verify', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to permanently establish the E-Verify employment eligibility verification system, to mandate the use of E-Verify by all employers, and for other purposes." The introduced text in Sec. 2, "Establishment of permanent E-Verify," makes it permanent and in Sec. 3, "Mandatory E-Verify for all employers," requires its use. A yea makes E-Verify mandatory or wider.', 'https://www.govinfo.gov/content/pkg/BILLS-119s4620is/html/BILLS-119s4620is.htm');
  END IF;
END $$;

-- H.R. 5283 · 119th · Healthcare Workforce Resilience Act — immig_legal
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 5283'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 5283', 'Healthcare Workforce Resilience Act',
      'Healthcare Workforce Resilience Act', 'Recaptures unused employment-based immigrant visas for professional nurses and physicians. Introduced 2025-09-10. Latest action (2025-09-10): Referred to the House Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/5283', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/5283', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr5283.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5283ih/html/BILLS-119hr5283ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'immig_legal') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'immig_legal', 100, true,
      'yea_supports', 'Official title as introduced: "To enhance our Nation''s nurse and physician workforce by recapturing unused immigrant visas." The introduced text in Sec. 2 raises the number of employment-based visas by up to "40,000," with "25,000" reserved for professional nurses and "15,000" for physicians. A yea expands and speeds up work visas.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5283ih/html/BILLS-119hr5283ih.htm');
  END IF;
END $$;

-- S. 2759 · 119th · Healthcare Workforce Resilience Act — immig_legal
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2759'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 2759', 'Healthcare Workforce Resilience Act',
      'Healthcare Workforce Resilience Act', 'Recaptures unused employment-based immigrant visas for professional nurses and physicians. Introduced 2025-09-10. Latest action (2025-09-10): Read twice and referred to the Committee on the Judiciary. (text: CR S6539).', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/2759', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/2759', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s2759.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s2759is/html/BILLS-119s2759is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'immig_legal') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'immig_legal', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to enhance our Nation''s nurse and physician workforce by recapturing unused immigrant visas." The introduced text in Sec. 2 raises the number of employment-based visas by up to "40,000," with "25,000" reserved for professional nurses and "15,000" for physicians. A yea expands and speeds up work visas.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2759is/html/BILLS-119s2759is.htm');
  END IF;
END $$;

-- H.R. 1312 · 119th · No Asylum for Criminals Act of 2025 — asylum_rules
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1312'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1312', 'No Asylum for Criminals Act of 2025',
      'No Asylum for Criminals Act of 2025', 'Makes anyone convicted of a crime ineligible for asylum. Introduced 2025-02-13. Latest action (2025-02-13): Referred to the House Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1312', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1312', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1312.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1312ih/html/BILLS-119hr1312ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'asylum_rules') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'asylum_rules', 100, true,
      'yea_supports', 'Official title as introduced: "To amend the Immigration and Nationality Act to provide that an alien who has been convicted of a crime is ineligible for asylum, and for other purposes." The introduced text in Sec. 2 bars asylum when "the alien has been finally convicted of a felony or misdemeanor". A yea tightens asylum rules.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1312ih/html/BILLS-119hr1312ih.htm');
  END IF;
END $$;

-- H.R. 871 · 119th · RULES Act — asylum_rules
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 871'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 871', 'RULES Act',
      'RULES Act', 'Limits asylum applications to ports of entry and bars release into the country while a claim is pending. Introduced 2025-01-31. Latest action (2025-01-31): Referred to the House Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/871', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/871', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr871.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr871ih/html/BILLS-119hr871ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'asylum_rules') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'asylum_rules', 100, true,
      'yea_supports', 'Official title as introduced: "To amend the Immigration and Nationality Act to modify the eligibility requirements for asylum." The introduced text in Sec. 2 says an alien who arrives at a port of entry "may, only at such a port of entry, apply for asylum" and "may not be paroled or released into the United States". A yea tightens asylum rules.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr871ih/html/BILLS-119hr871ih.htm');
  END IF;
END $$;

-- S. 200 · 119th · RULES Act — asylum_rules
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 200'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 200', 'RULES Act',
      'RULES Act', 'Limits asylum applications to ports of entry and bars release into the country while a claim is pending. Introduced 2025-01-23. Latest action (2025-01-23): Read twice and referred to the Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/200', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/200', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s200.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s200is/html/BILLS-119s200is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'asylum_rules') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'asylum_rules', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to amend the Immigration and Nationality Act to modify the eligibility requirements for asylum." The introduced text in Sec. 2 says an alien who arrives at a port of entry "may, only at such a port of entry, apply for asylum" and "may not be paroled or released into the United States". A yea tightens asylum rules.', 'https://www.govinfo.gov/content/pkg/BILLS-119s200is/html/BILLS-119s200is.htm');
  END IF;
END $$;

-- H.R. 7691 · 119th · Fight Book Bans Act — school_library_books
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7691'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 7691', 'Fight Book Bans Act',
      'Fight Book Bans Act', 'Gives grants to school districts to cover the costs of defending a decision to keep a challenged book. Introduced 2026-02-25. Latest action (2026-02-25): Referred to the House Committee on Education and Workforce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/7691', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/7691', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr7691.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7691ih/html/BILLS-119hr7691ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'school_library_books') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'school_library_books', 100, true,
      'yea_opposes', 'Official title as introduced: "To authorize the Secretary of Education to provide grants to local educational agencies to cover the costs of challenges to determinations not to discontinue the use of specific instructional materials, or the availability of specific school library materials, in public elementary and secondary schools, and for other purposes." The introduced text in Sec. 2 lets the Secretary of Education reimburse districts for costs of a challenge "initiated due to a determination by the covered local educational agency not to discontinue the use of an instructional material or the availability of a school library material," up to "$100,000" for each decision. This key lets boards remove library books, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7691ih/html/BILLS-119hr7691ih.htm');
  END IF;
END $$;

-- H.R. 4827 · 119th · Medical Debt Relief Act of 2025 — medical_debt
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 4827'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 4827', 'Medical Debt Relief Act of 2025',
      'Medical Debt Relief Act of 2025', 'Bars medical debt from consumer credit reports. Introduced 2025-07-29. Latest action (2025-07-29): Referred to the House Committee on Financial Services.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/4827', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/4827', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr4827.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4827ih/html/BILLS-119hr4827ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'medical_debt') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'medical_debt', 100, true,
      'yea_supports', 'Official title as introduced: "To amend the Fair Credit Reporting Act to prohibit the inclusion of medical debt on a consumer report, and for other purposes." The introduced text in Sec. 2 replaces Fair Credit Reporting Act section 605(a)(6) with "Any adverse information related to a medical debt". A yea cancels, limits or protects people from medical debt.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4827ih/html/BILLS-119hr4827ih.htm');
  END IF;
END $$;

-- S. 2519 · 119th · Medical Debt Relief Act of 2025 — medical_debt
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2519'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 2519', 'Medical Debt Relief Act of 2025',
      'Medical Debt Relief Act of 2025', 'Bars medical debt from consumer credit reports. Introduced 2025-07-29. Latest action (2025-07-29): Read twice and referred to the Committee on Banking, Housing, and Urban Affairs.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/2519', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/2519', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s2519.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s2519is/html/BILLS-119s2519is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'medical_debt') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'medical_debt', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to amend the Fair Credit Reporting Act to prohibit the inclusion of medical debt on a consumer report, and for other purposes." The introduced text in Sec. 2 replaces Fair Credit Reporting Act section 605(a)(6) with "Any adverse information related to a medical debt". A yea cancels, limits or protects people from medical debt.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2519is/html/BILLS-119s2519is.htm');
  END IF;
END $$;

-- H.R. 7478 · 119th · Patient Debt Relief Act — medical_debt
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7478'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 7478', 'Patient Debt Relief Act',
      'Patient Debt Relief Act', 'Sets hospital financial assistance and medical debt collection rules as a condition of taking part in Medicare. Introduced 2026-02-10. Latest action (2026-02-10): Referred to the Committee on Energy and Commerce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/7478', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/7478', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr7478.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7478ih/html/BILLS-119hr7478ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'medical_debt') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'medical_debt', 100, true,
      'yea_supports', 'Official title as introduced: "To amend title XVIII of the Social Security Act to establish certain standards and requirements with respect to financial assistance and medical debt collection for hospitals participating in the Medicare program, and to amend title III of the Public Health Service Act to establish a grant program for purposes of medical debt relief." The introduced text in Sec. 2 adds a Medicare hospital condition, beginning "January 1, 2028," to comply with the "financial assistance and debt collection requirements" set in the bill. A yea cancels, limits or protects people from medical debt.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7478ih/html/BILLS-119hr7478ih.htm');
  END IF;
END $$;

-- H.R. 1108 · 119th · Diagnostics Testing Preparedness Plan Act of 2025 — pandemic_preparedness
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1108'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1108', 'Diagnostics Testing Preparedness Plan Act of 2025',
      'Diagnostics Testing Preparedness Plan Act of 2025', 'Requires a public plan for the rapid development and distribution of diagnostic tests in a health emergency. Introduced 2025-02-07. Latest action (2025-02-07): Referred to the House Committee on Energy and Commerce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1108', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1108', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1108.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1108ih/html/BILLS-119hr1108ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'pandemic_preparedness', 100, true,
      'yea_supports', 'Official title as introduced: "To amend the Public Health Service Act to direct the Secretary of Health and Human Services to develop a plan to improve the development and distribution of diagnostic tests during a public health emergency, and for other purposes." The introduced text in Sec. 2, "Diagnostic Testing Preparedness Plan," requires a plan for "rapid development, validation, authorization, manufacture, procurement, and distribution of diagnostic tests". A yea funds and plans for future outbreaks.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1108ih/html/BILLS-119hr1108ih.htm');
  END IF;
END $$;

-- H.R. 8447 · 119th · Protecting America from Seasonal and Pandemic Influenza Act of 2026 — pandemic_preparedness
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 8447'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 8447', 'Protecting America from Seasonal and Pandemic Influenza Act of 2026',
      'Protecting America from Seasonal and Pandemic Influenza Act of 2026', 'Sets national goals and plans for influenza vaccines, treatments and tests. Introduced 2026-04-22. Latest action (2026-04-22): Referred to the Committee on Energy and Commerce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/8447', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/8447', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr8447.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8447ih/html/BILLS-119hr8447ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'pandemic_preparedness', 100, true,
      'yea_supports', 'Official title as introduced: "To protect against seasonal and pandemic influenza, and for other purposes." The introduced text in Sec. 3 sets a national goal to deliver first doses of finished influenza vaccine "within 12 weeks of emergence of an influenza strain with pandemic potential" and a goal to develop a "universal influenza vaccine". A yea funds and plans for future outbreaks.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8447ih/html/BILLS-119hr8447ih.htm');
  END IF;
END $$;

-- S. 5671 · 119th · State Strategic Stockpile Act of 2026 — pandemic_preparedness
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5671'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5671', 'State Strategic Stockpile Act of 2026',
      'State Strategic Stockpile Act of 2026', 'Extends and updates a pilot program that supports State medical stockpiles. Introduced 2026-09-30. Latest action (2026-09-30): Read twice and referred to the Committee on Health, Education, Labor, and Pensions.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5671', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5671', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5671.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5671is/html/BILLS-119s5671is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'pandemic_preparedness', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to reauthorize and improve the pilot program to support State medical stockpiles, to ensure that State, local, Tribal, and territorial public health departments or officials are consulted by the Public Health Emergency Medical Countermeasures Enterprise, and for other purposes." The introduced text in Sec. 2, "Pilot program to support State medical stockpiles," amends section 319F-2(i) of the Public Health Service Act and extends its years "through 2028". A yea funds and plans for future outbreaks.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5671is/html/BILLS-119s5671is.htm');
  END IF;
END $$;

-- H.R. 1528 · 119th · America Works Act of 2025 — safety_net_work_requirements
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1528'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1528', 'America Works Act of 2025',
      'America Works Act of 2025', 'Narrows the exceptions to the SNAP work requirement. Introduced 2025-02-24. Latest action (2025-03-28): Referred to the Subcommittee on Nutrition and Foreign Agriculture.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1528', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1528', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1528.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1528ih/html/BILLS-119hr1528ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'safety_net_work_requirements') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'safety_net_work_requirements', 100, true,
      'yea_supports', 'Official title as introduced: "To amend the Food and Nutrition Act of 2008 to standardize work requirements for able-bodied adults enrolled in the supplemental nutrition assistance program." The introduced text in Sec. 2 rewrites the exceptions in section 6(o)(3) of the Food and Nutrition Act of 2008 so the exceptions are limited to people "under 18 or over 65 years of age," the medically unfit, parents of a child under 7, those otherwise exempt, and pregnant women. A yea requires work, training or volunteering to keep benefits.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1528ih/html/BILLS-119hr1528ih.htm');
  END IF;
END $$;

-- H.R. 1059 · 119th · Jobs and Opportunities for Medicaid Act — safety_net_work_requirements
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1059'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1059', 'Jobs and Opportunities for Medicaid Act',
      'Jobs and Opportunities for Medicaid Act', 'Adds a work requirement for able-bodied adults on Medicaid. Introduced 2025-02-06. Latest action (2025-02-06): Referred to the House Committee on Energy and Commerce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1059', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1059', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1059.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1059ih/html/BILLS-119hr1059ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'safety_net_work_requirements') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'safety_net_work_requirements', 100, true,
      'yea_supports', 'Official title as introduced: "To amend title XIX of the Social Security Act to implement a minimum work requirement for able-bodied adults enrolled in State Medicaid programs." The introduced text in Sec. 2 says that "beginning January 1, 2026," a State plan may "not provide medical assistance" for a month to an able-bodied adult who has not met the work requirement. A yea requires work, training or volunteering to keep benefits.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1059ih/html/BILLS-119hr1059ih.htm');
  END IF;
END $$;

-- S. 447 · 119th · Jobs and Opportunities for Medicaid Act — safety_net_work_requirements
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 447'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 447', 'Jobs and Opportunities for Medicaid Act',
      'Jobs and Opportunities for Medicaid Act', 'Adds a work requirement for able-bodied adults on Medicaid. Introduced 2025-02-06. Latest action (2025-02-06): Read twice and referred to the Committee on Finance.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/447', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/447', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s447.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s447is/html/BILLS-119s447is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'safety_net_work_requirements') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'safety_net_work_requirements', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to amend title XIX of the Social Security Act to implement a minimum work requirement for able-bodied adults enrolled in State Medicaid programs." The introduced text in Sec. 2 says that "beginning January 1, 2026," a State plan may "not provide medical assistance" for a month to an able-bodied adult who has not met the work requirement. A yea requires work, training or volunteering to keep benefits.', 'https://www.govinfo.gov/content/pkg/BILLS-119s447is/html/BILLS-119s447is.htm');
  END IF;
END $$;

-- H.R. 1279 · 119th · To amend title XIX of the Social Security Act to establish a community engagement requirement for certain individuals under the Medicaid program. — safety_net_work_requirements
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1279'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1279', 'To amend title XIX of the Social Security Act to establish a community engagement requirement for certain individuals under the Medicaid program.',
      NULL, 'Adds a Medicaid community engagement requirement for applicable individuals. Introduced 2025-02-13. Latest action (2025-02-13): Referred to the House Committee on Energy and Commerce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1279', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1279', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1279.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1279ih/html/BILLS-119hr1279ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'safety_net_work_requirements') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'safety_net_work_requirements', 100, true,
      'yea_supports', 'Official title as introduced: "To amend title XIX of the Social Security Act to establish a community engagement requirement for certain individuals under the Medicaid program." The introduced text in Sec. 1 adds a Medicaid funding limit for any individual who "did not meet the community engagement requirement" for "3 or more preceding months" in a calendar year. A yea requires work, training or volunteering to keep benefits.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1279ih/html/BILLS-119hr1279ih.htm');
  END IF;
END $$;

-- H.R. 7522 · 119th · Improving Access to Nutrition Act of 2026 — safety_net_work_requirements
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7522'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 7522', 'Improving Access to Nutrition Act of 2026',
      'Improving Access to Nutrition Act of 2026', 'Ends the SNAP work requirement. Introduced 2026-02-12. Latest action (2026-03-20): Referred to the Subcommittee on Nutrition and Foreign Agriculture.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/7522', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/7522', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr7522.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7522ih/html/BILLS-119hr7522ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'safety_net_work_requirements') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'safety_net_work_requirements', 100, true,
      'yea_opposes', 'Official title as introduced: "To amend the Food and Nutrition Act of 2008 to repeal the particular work requirement that disqualifies able-bodied adults for eligibility to participate in the supplemental nutrition assistance program." The introduced text in Sec. 3 amends section 6 of the Food and Nutrition Act of 2008 by "striking subsection (o)," the work requirement. This key requires work hours for benefits, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7522ih/html/BILLS-119hr7522ih.htm');
  END IF;
END $$;

-- H.R. 11194 · 119th · KEEP Medicaid Coverage Act of 2026 — safety_net_work_requirements
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 11194'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 11194', 'KEEP Medicaid Coverage Act of 2026',
      'KEEP Medicaid Coverage Act of 2026', 'Eliminates the Medicaid community engagement requirement. Introduced 2026-12-02. Latest action (2026-12-02): Referred to the House Committee on Energy and Commerce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/11194', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/11194', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr11194.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11194ih/html/BILLS-119hr11194ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'safety_net_work_requirements') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'safety_net_work_requirements', 100, true,
      'yea_opposes', 'Official title as introduced: "To amend title XIX of the Social Security Act to eliminate the community engagement requirement under the Medicaid program, and to direct the Secretary of Health and Human Services to issue guidance on enrolling or reenrolling individuals affected by such requirement." The introduced text in Sec. 2, "Elimination of Medicaid community engagement requirement," strikes "subsection (xx)" of section 1902 of the Social Security Act. This key requires work hours for benefits, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11194ih/html/BILLS-119hr11194ih.htm');
  END IF;
END $$;

-- S. 4267 · 119th · Strengthening American Nuclear Energy Act of 2026 — nuclear_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 4267'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 4267', 'Strengthening American Nuclear Energy Act of 2026',
      'Strengthening American Nuclear Energy Act of 2026', 'Gives the force of law to four May 23, 2025 executive orders on nuclear energy. Introduced 2026-03-26. Latest action (2026-03-26): Read twice and referred to the Committee on Energy and Natural Resources.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/4267', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/4267', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4267.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s4267is/html/BILLS-119s4267is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'nuclear_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'nuclear_power', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to codify certain Executive orders relating to nuclear energy." The introduced text in Sec. 2 says four executive orders signed on May 23, 2025, including Executive Order 14299 on deploying advanced nuclear reactor technologies and Executive Order 14300 on reforming the Nuclear Regulatory Commission, "shall have the force and effect of law". A yea builds or keeps nuclear plants.', 'https://www.govinfo.gov/content/pkg/BILLS-119s4267is/html/BILLS-119s4267is.htm');
  END IF;
END $$;

-- H.R. 3667 · 119th · Strengthening American Nuclear Energy Act — nuclear_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3667'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 3667', 'Strengthening American Nuclear Energy Act',
      'Strengthening American Nuclear Energy Act', 'Gives the force of law to four May 23, 2025 executive orders on nuclear energy. Introduced 2025-06-02. Latest action (2025-06-02): Referred to the Committee on Energy and Commerce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/3667', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/3667', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr3667.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3667ih/html/BILLS-119hr3667ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'nuclear_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'nuclear_power', 100, true,
      'yea_supports', 'Official title as introduced: "To codify certain Executive orders relating to nuclear energy." The introduced text in Sec. 2 says four executive orders signed on May 23, 2025, including one on "Deploying Advanced Nuclear Reactor Technologies for National Security" and one on reforming the Nuclear Regulatory Commission, "shall have the force and effect of law". A yea builds or keeps nuclear plants.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3667ih/html/BILLS-119hr3667ih.htm');
  END IF;
END $$;

-- S. 3814 · 119th · ARC Act of 2026 — nuclear_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 3814'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 3814', 'ARC Act of 2026',
      'ARC Act of 2026', 'Creates a program that gives more cost certainty to loan guarantee projects, including advanced nuclear energy projects. Introduced 2026-02-10. Latest action (2026-02-10): Read twice and referred to the Committee on Energy and Natural Resources.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/3814', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/3814', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s3814.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s3814is/html/BILLS-119s3814is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'nuclear_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'nuclear_power', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to provide enhanced provisions for advanced nuclear energy projects receiving loan guarantees through the Department of Energy, and for other purposes." The introduced text in Sec. 2, "Accelerating Reliable Capacity Program," aims to increase cost certainty for projects with loan guarantees under sections 1703 and 1706 of the Energy Policy Act of 2005 and covers each "advanced nuclear energy project". A yea builds or keeps nuclear plants.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3814is/html/BILLS-119s3814is.htm');
  END IF;
END $$;

-- H.R. 7138 · 119th · Stop Wall Street Landlords Act of 2026 — institutional_homebuyers
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7138'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 7138', 'Stop Wall Street Landlords Act of 2026',
      'Stop Wall Street Landlords Act of 2026', 'Denies certain tax deductions to large investors for single-family homes. Introduced 2026-01-16. Latest action (2026-01-16): Referred to the Committee on Ways and Means.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/7138', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/7138', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr7138.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7138ih/html/BILLS-119hr7138ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'institutional_homebuyers') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'institutional_homebuyers', 100, true,
      'yea_supports', 'Official title as introduced: "To amend the Internal Revenue Code of 1986 to disallow the deduction of certain expenses relating to ownership of single-family homes by specified large investors, to impose an excise tax on the sale of such homes by such investors, and to prohibit Federal mortgage assistance relating to certain large investors." The introduced text in Sec. 2 adds tax code section 280I: for a specified large investor, "no deduction shall be allowed" for mortgage interest or depreciation on a single-family home. A yea limits large investors from buying homes.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7138ih/html/BILLS-119hr7138ih.htm');
  END IF;
END $$;

-- S. 788 · 119th · HOPE (Humans over Private Equity) for Homeownership Act — institutional_homebuyers
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 788'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 788', 'HOPE (Humans over Private Equity) for Homeownership Act',
      'HOPE (Humans over Private Equity) for Homeownership Act', 'Taxes hedge fund purchases of single-family homes and homes held beyond a limit. Introduced 2025-02-27. Latest action (2025-02-27): Read twice and referred to the Committee on Finance.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/788', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/788', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s788.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s788is/html/BILLS-119s788is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'institutional_homebuyers') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'institutional_homebuyers', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to amend the Internal Revenue Code of 1986 to impose an excise tax on the failure of certain hedge funds owning excess single-family residences to dispose of such residences, and for other purposes." The introduced text in Sec. 2 imposes on a "hedge fund taxpayer" a tax on each newly acquired single-family residence of "the greater of" "15 percent of the purchase price" or "$10,000". A yea limits large investors from buying homes.', 'https://www.govinfo.gov/content/pkg/BILLS-119s788is/html/BILLS-119s788is.htm');
  END IF;
END $$;

-- H.R. 9657 · 119th · Protecting American Homes from Hedge Funds Act — institutional_homebuyers
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9657'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9657', 'Protecting American Homes from Hedge Funds Act',
      'Protecting American Homes from Hedge Funds Act', 'Taxes certain purchases of single-family homes and homes held beyond a limit. Introduced 2026-07-13. Latest action (2026-07-13): Referred to the Committee on Ways and Means.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9657', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9657', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9657.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9657ih/html/BILLS-119hr9657ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'institutional_homebuyers') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'institutional_homebuyers', 100, true,
      'yea_supports', 'Official title as introduced: "To impose an excise tax on the failure of certain hedge funds owning excess single-family residences to dispose of such residences, and for other purposes." The introduced text in Sec. 2 imposes on an "applicable taxpayer" a tax on each newly acquired single-family residence equal to "50 percent of the fair market value". A yea limits large investors from buying homes.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9657ih/html/BILLS-119hr9657ih.htm');
  END IF;
END $$;

-- H.R. 3745 · 119th · American Neighborhoods Protection Act of 2025 — institutional_homebuyers
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3745'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 3745', 'American Neighborhoods Protection Act of 2025',
      'American Neighborhoods Protection Act of 2025', 'Taxes owners of large numbers of single-family homes. Introduced 2025-06-05. Latest action (2025-06-05): Referred to the Committee on Ways and Means.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/3745', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/3745', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr3745.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3745ih/html/BILLS-119hr3745ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'institutional_homebuyers') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'institutional_homebuyers', 100, true,
      'yea_supports', 'Official title as introduced: "To prohibit individuals and entities from owning more than 75 single-family residences, and for other purposes." The introduced text in Sec. 2 imposes on each covered taxpayer a yearly tax of "$10,000" for each single-family residence owned above "75". A yea limits large investors from buying homes.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3745ih/html/BILLS-119hr3745ih.htm');
  END IF;
END $$;

-- H.R. 3612 · 119th · End For-Profit Prisons Act of 2025 — private_prisons
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3612'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 3612', 'End For-Profit Prisons Act of 2025',
      'End For-Profit Prisons Act of 2025', 'Ends private contracting for federal prisons and community confinement facilities. Introduced 2025-05-23. Latest action (2025-05-23): Referred to the House Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/3612', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/3612', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr3612.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3612ih/html/BILLS-119hr3612ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'private_prisons') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'private_prisons', 100, true,
      'yea_supports', 'Official title as introduced: "To restrict the authority of the Attorney General to enter into contracts for Federal correctional facilities and community confinement facilities, and for other purposes." The introduced text in Sec. 2 adds 18 U.S.C. 4015, so that beginning 6 years after enactment "all core correctional services" at Bureau of Prisons facilities are performed by federal employees. A yea ends private prison and detention contracts.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3612ih/html/BILLS-119hr3612ih.htm');
  END IF;
END $$;

-- H.R. 1772 · 119th · Designation of English as the Official Language of the United States Act of 2025 — english_official_language
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1772'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1772', 'Designation of English as the Official Language of the United States Act of 2025',
      'Designation of English as the Official Language of the United States Act of 2025', 'Makes English the official language of the United States. Introduced 2025-03-03. Latest action (2025-03-03): Referred to the Committee on Education and Workforce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1772', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1772', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1772.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1772ih/html/BILLS-119hr1772ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'english_official_language') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'english_official_language', 100, true,
      'yea_supports', 'Official title as introduced: "To declare English as the official language of the United States, to establish a uniform English language rule for naturalization, and to avoid misconstructions of the English language texts of the laws of the United States, pursuant to Congress'' powers to provide for the general welfare of the United States and to establish a uniform rule of naturalization under article I, section 8, of the Constitution." The introduced text in Sec. 3 adds chapter 6 to title 4 of the U.S. Code, which says "The official language of the United States is English.". A yea makes English the official language.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1772ih/html/BILLS-119hr1772ih.htm');
  END IF;
END $$;

-- H.R. 1862 · 119th · English Language Unity Act of 2025 — english_official_language
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1862'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1862', 'English Language Unity Act of 2025',
      'English Language Unity Act of 2025', 'Makes English the official language of the United States. Introduced 2025-03-05. Latest action (2025-03-05): Referred to the Committee on Education and Workforce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1862', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1862', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1862.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1862ih/html/BILLS-119hr1862ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'english_official_language') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'english_official_language', 100, true,
      'yea_supports', 'Official title as introduced: "To declare English as the official language of the United States, to establish a uniform English language rule for naturalization, and to avoid misconstructions of the English language texts of the laws of the United States, pursuant to Congress'' powers to provide for the general welfare of the United States and to establish a uniform rule of naturalization under article I, section 8, of the Constitution." The introduced text in Sec. 3 adds chapter 6 to title 4 of the U.S. Code, which says "The official language of the United States is English.". A yea makes English the official language.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1862ih/html/BILLS-119hr1862ih.htm');
  END IF;
END $$;

-- S. 542 · 119th · English Language Unity Act of 2025 — english_official_language
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 542'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 542', 'English Language Unity Act of 2025',
      'English Language Unity Act of 2025', 'Makes English the official language of the United States. Introduced 2025-02-12. Latest action (2025-02-12): Read twice and referred to the Committee on Homeland Security and Governmental Affairs.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/542', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/542', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s542.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s542is/html/BILLS-119s542is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'english_official_language') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'english_official_language', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to declare English as the official language of the United States, to establish a uniform English language rule for naturalization, and to avoid misconstructions of the English language texts of the laws of the United States, pursuant to Congress'' powers to provide for the general welfare of the United States and to establish a uniform rule of naturalization under article I, section 8, of the Constitution." The introduced text in Sec. 3 adds chapter 6 to title 4 of the U.S. Code, which says "The official language of the United States is English.". A yea makes English the official language.', 'https://www.govinfo.gov/content/pkg/BILLS-119s542is/html/BILLS-119s542is.htm');
  END IF;
END $$;

-- S. 4537 · 119th · A bill to repeal the Military Selective Service Act. — military_draft
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 4537'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 4537', 'A bill to repeal the Military Selective Service Act.',
      NULL, 'Repeals the Military Selective Service Act. Introduced 2026-05-14. Latest action (2026-05-14): Read twice and referred to the Committee on Armed Services.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/4537', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/4537', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4537.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s4537is/html/BILLS-119s4537is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'military_draft') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'military_draft', 100, true,
      'yea_opposes', 'Official title as introduced: "A bill to repeal the Military Selective Service Act." The introduced text in Sec. 1(a) says "The Military Selective Service Act (50 U.S.C. 3801 et seq.) is repealed". This key keeps draft registration, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119s4537is/html/BILLS-119s4537is.htm');
  END IF;
END $$;

-- H.R. 2622 · 119th · Russia-North Korea Cooperation Sanctions Act — north_korea_policy
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 2622'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 2622', 'Russia-North Korea Cooperation Sanctions Act',
      'Russia-North Korea Cooperation Sanctions Act', 'Requires sanctions on those who help move North Korean arms to Russia for its war in Ukraine. Introduced 2025-04-03. Latest action (2025-04-03): Referred to the Committee on Foreign Affairs.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/2622', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/2622', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr2622.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2622ih/html/BILLS-119hr2622ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'north_korea_policy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'north_korea_policy', 100, true,
      'yea_supports', 'Official title as introduced: "To provide for the imposition of sanctions with respect to North Korea''s support for Russia''s illegal war in Ukraine." The introduced text in Sec. 3, "Sanctions," says "The President shall impose sanctions" on any foreign person responsible for or facilitating the transfer or sale of arms or material support from North Korea for use in Russia’s war. A yea keeps sanctions and pressure on North Korea.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2622ih/html/BILLS-119hr2622ih.htm');
  END IF;
END $$;

-- H.R. 9963 · 119th · North Korean FAKER Act — north_korea_policy
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9963'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9963', 'North Korean FAKER Act',
      'North Korean FAKER Act', 'Counters North Korea’s revenue from remote work and identity fraud schemes. Introduced 2026-07-27. Latest action (2026-07-27): Referred to the House Committee on Foreign Affairs.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9963', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9963', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9963.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9963ih/html/BILLS-119hr9963ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'north_korea_policy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'north_korea_policy', 100, true,
      'yea_supports', 'Official title as introduced: "To authorize the Secretary of State to coordinate and engage with allies and partners of the United States to detect, attribute, and disrupt certain activities of North Korea, and for other purposes." The introduced text in Sec. 3, "Diplomatic coordination and counter-evasion measures," lets the Secretary of State work with allies to "align sanctions and other restrictive measures" on persons tied to North Korea’s remote information technology worker schemes. A yea keeps sanctions and pressure on North Korea.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9963ih/html/BILLS-119hr9963ih.htm');
  END IF;
END $$;

-- H.R. 1575 · 119th · No American Land for Communist China Act — china_policy
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1575'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1575', 'No American Land for Communist China Act',
      'No American Land for Communist China Act', 'Bars agents of China’s government from buying real estate next to certain federal lands. Introduced 2025-02-25. Latest action (2025-02-25): Referred to the House Committee on Foreign Affairs.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1575', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1575', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1575.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1575ih/html/BILLS-119hr1575ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'china_policy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'china_policy', 100, true,
      'yea_supports', 'Official title as introduced: "To prohibit certain businesses and persons from purchasing real estate adjacent to covered Federal lands in the United States, and for other purposes." The introduced text in Sec. 2 directs the President to "prohibit the purchase of real estate located adjacent to covered Federal land" by any agent of the Government of the People’s Republic of China. A yea takes a firmer line on China’s government.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1575ih/html/BILLS-119hr1575ih.htm');
  END IF;
END $$;

-- H.R. 809 · 119th · Securing America’s Land from Foreign Interference Act — china_policy
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 809'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 809', 'Securing America’s Land from Foreign Interference Act',
      'Securing America’s Land from Foreign Interference Act', 'Bars members of the Chinese Communist Party and linked entities from buying U.S. real estate. Introduced 2025-01-28. Latest action (2025-01-28): Referred to the House Committee on Foreign Affairs.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/809', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/809', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr809.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr809ih/html/BILLS-119hr809ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'china_policy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'china_policy', 100, true,
      'yea_supports', 'Official title as introduced: "To direct the President to take such actions as may be necessary to prohibit the purchase of public or private real estate located in the United States by members of the Chinese Communist Party and entities that are under the ownership, control, or influence of the Chinese Communist Party." The introduced text in Sec. 2 directs the President to "prohibit the purchase of public or private real estate located in the United States" by members of the Chinese Communist Party and entities under its ownership, control or influence. A yea takes a firmer line on China’s government.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr809ih/html/BILLS-119hr809ih.htm');
  END IF;
END $$;

-- S. 2960 · 119th · Deter PRC Aggression Against Taiwan Act — china_policy
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2960'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 2960', 'Deter PRC Aggression Against Taiwan Act',
      'Deter PRC Aggression Against Taiwan Act', 'Prepares sanctions to deter PRC aggression against Taiwan. Introduced 2025-10-01. Latest action (2025-10-30): Placed on Senate Legislative Calendar under General Orders. Calendar No. 245.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/2960', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/2960', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s2960.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s2960is/html/BILLS-119s2960is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'china_policy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'china_policy', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to develop economic tools to deter aggression by the People''s Republic of China against Taiwan." The introduced text in Sec. 2 says the United States must be prepared to impose sanctions on entities that support actions against Taiwan, and Sec. 4 sets up a "PRC Sanctions Task Force". A yea takes a firmer line on China’s government.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2960is/html/BILLS-119s2960is.htm');
  END IF;
END $$;

-- S. 5664 · 119th · FUTURE of Workers Act — ai_jobs_automation
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5664'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5664', 'FUTURE of Workers Act',
      'FUTURE of Workers Act', 'Provides for tracking, retraining and support for workers displaced by automation or AI. Introduced 2026-09-30. Latest action (2026-09-30): Read twice and referred to the Committee on Finance.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5664', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5664', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5664.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5664is/html/BILLS-119s5664is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'ai_jobs_automation') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'ai_jobs_automation', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to provide for the retraining and support of workers displaced by automation technologies or artificial intelligence, to require Federal action during periods of elevated unemployment, and for other purposes." The introduced text in Sec. 3 adds section 12 to the Employment Act of 1946, "Government action during periods of unemployment," and defines "covered technology" as automation technologies or artificial intelligence. A yea adds worker help for AI job loss.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5664is/html/BILLS-119s5664is.htm');
  END IF;
END $$;

-- S. 5055 · 119th · National Workforce Transition Fund Act of 2026 — ai_jobs_automation
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5055'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5055', 'National Workforce Transition Fund Act of 2026',
      'National Workforce Transition Fund Act of 2026', 'Creates a National Workforce Transition Fund to help workers through job changes caused by AI. Introduced 2026-07-21. Latest action (2026-07-21): Read twice and referred to the Committee on Finance.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5055', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5055', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5055.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5055is/html/BILLS-119s5055is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'ai_jobs_automation') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'ai_jobs_automation', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to establish a National Workforce Transition Board to support training and education activities for workers, in response to the adoption of artificial intelligence and emerging technology, and for other purposes." The introduced text in Sec. 2 replaces title III of the Workforce Innovation and Opportunity Act with "Workforce Transition," whose purpose is to help workers navigate "labor market transitions caused by increasing adoption of artificial intelligence". A yea adds worker help for AI job loss.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5055is/html/BILLS-119s5055is.htm');
  END IF;
END $$;

-- H.R. 10044 · 119th · AI Tax and Work Protection Act — ai_jobs_automation
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10044'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10044', 'AI Tax and Work Protection Act',
      'AI Tax and Work Protection Act', 'Taxes AI token usage and sets up a Work Protection Administration and jobs programs. Introduced 2026-08-06. Latest action (2026-08-06): Referred to the Committee on Education and Workforce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10044', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10044', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10044.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10044ih/html/BILLS-119hr10044ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'ai_jobs_automation') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'ai_jobs_automation', 100, true,
      'yea_supports', 'Official title as introduced: "To impose a tax on artificial intelligence token usage and establish a Work Protection Administration within the Department of Labor, and for other purposes." The introduced text is read with its official title and table of contents, which cover a tax on artificial intelligence token usage, a trust fund, an Office of Job Creation and a jobs grant program. A yea adds worker help for AI job loss.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10044ih/html/BILLS-119hr10044ih.htm');
  END IF;
END $$;

-- H.R. 9874 · 119th · Get Foreign Money Out of United States Elections Act — foreign_election_interference
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9874'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9874', 'Get Foreign Money Out of United States Elections Act',
      'Get Foreign Money Out of United States Elections Act', 'Extends the ban on foreign election spending to foreign-controlled, foreign-influenced and foreign-owned domestic businesses. Introduced 2026-07-22. Latest action (2026-07-22): Referred to the House Committee on House Administration.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9874', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9874', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9874.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9874ih/html/BILLS-119hr9874ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'foreign_election_interference') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'foreign_election_interference', 100, true,
      'yea_supports', 'Official title as introduced: "To amend the Federal Election Campaign Act of 1971 to apply the ban on contributions and expenditures by foreign nationals under such Act to foreign-controlled, foreign-influenced, and foreign-owned domestic business entities, and for other purposes." The introduced text in Sec. 2, whose heading covers domestic business entities that are foreign-controlled, foreign-influenced and foreign-owned, applies the ban in section 319(b) of the Federal Election Campaign Act to business entities in which foreign nationals hold set ownership shares, such as "50 percent or more of the voting shares". A yea adds protections against foreign money and interference in U.S. elections.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9874ih/html/BILLS-119hr9874ih.htm');
  END IF;
END $$;

-- S. 5075 · 119th · Get Foreign Money Out of U.S. Elections Act — foreign_election_interference
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5075'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5075', 'Get Foreign Money Out of U.S. Elections Act',
      'Get Foreign Money Out of U.S. Elections Act', 'Extends the ban on foreign election spending to foreign-controlled, foreign-influenced and foreign-owned domestic businesses. Introduced 2026-07-22. Latest action (2026-07-22): Read twice and referred to the Committee on Rules and Administration.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5075', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5075', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5075.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5075is/html/BILLS-119s5075is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'foreign_election_interference') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'foreign_election_interference', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to amend the Federal Election Campaign Act of 1971 to apply the ban on contributions and expenditures by foreign nationals under such Act to foreign-controlled, foreign-influenced, and foreign-owned domestic business entities, and for other purposes." The introduced text in Sec. 2, whose heading covers domestic business entities that are foreign-controlled, foreign-influenced and foreign-owned, applies the ban in section 319(b) of the Federal Election Campaign Act to business entities in which foreign nationals hold set ownership shares, such as "50 percent or more of the voting shares". A yea adds protections against foreign money and interference in U.S. elections.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5075is/html/BILLS-119s5075is.htm');
  END IF;
END $$;

-- H.R. 6738 · 119th · Protecting Ballot Measures From Foreign Influence Act of 2025 — foreign_election_interference
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 6738'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 6738', 'Protecting Ballot Measures From Foreign Influence Act of 2025',
      'Protecting Ballot Measures From Foreign Influence Act of 2025', 'Bars foreign nationals from giving money in connection with State and local ballot measures. Introduced 2025-12-16. Latest action (2025-12-16): Referred to the House Committee on House Administration.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/6738', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/6738', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr6738.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6738ih/html/BILLS-119hr6738ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'foreign_election_interference') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'foreign_election_interference', 100, true,
      'yea_supports', 'Official title as introduced: "To amend the Federal Election Campaign Act of 1971 to prohibit contributions and donations by foreign nationals in connection with ballot initiatives and referenda." The introduced text in Sec. 2 amends section 319(a)(1)(A) of the Federal Election Campaign Act by inserting "or a State or local ballot initiative or ballot referendum". A yea adds protections against foreign money and interference in U.S. elections.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6738ih/html/BILLS-119hr6738ih.htm');
  END IF;
END $$;

-- H.R. 3535 · 119th · Stop Foreign Funds in Elections Act — foreign_election_interference
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3535'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 3535', 'Stop Foreign Funds in Elections Act',
      'Stop Foreign Funds in Elections Act', 'Bars foreign money in ballot initiatives, referenda and recall elections. Introduced 2025-05-21. Latest action (2026-07-14): Received in the Senate and Read twice and referred to the Committee on Rules and Administration.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/3535', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/3535', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr3535.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3535ih/html/BILLS-119hr3535ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'foreign_election_interference') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'foreign_election_interference', 100, true,
      'yea_supports', 'Official title as introduced: "To amend the Federal Election Campaign Act of 1971 to apply the prohibition against contributions and donations by foreign nationals in connection with elections to contributions or donations in connection with ballot initiatives and referenda." The introduced text in Sec. 2 amends section 319(a)(1)(A) of the Federal Election Campaign Act by inserting "including a State or local ballot initiative or referendum or recall election". A yea adds protections against foreign money and interference in U.S. elections.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3535ih/html/BILLS-119hr3535ih.htm');
  END IF;
END $$;

-- S. 3129 · 119th · Preventing Foreign Interference in American Elections Act — foreign_election_interference
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 3129'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 3129', 'Preventing Foreign Interference in American Elections Act',
      'Preventing Foreign Interference in American Elections Act', 'Adds restrictions to the foreign money ban in federal election law. Introduced 2025-11-06. Latest action (2025-11-06): Read twice and referred to the Committee on Rules and Administration.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/3129', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/3129', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s3129.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s3129is/html/BILLS-119s3129is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'foreign_election_interference') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'foreign_election_interference', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to amend the Federal Election Campaign Act of 1971 to further restrict contributions of foreign nationals, and for other purposes." The introduced text in Sec. 2, "Modifications to foreign money ban," adds a ban on a foreign national’s "donation for the purpose of" voter registration activity, ballot collection, voter identification and get-out-the-vote activity. A yea adds protections against foreign money and interference in U.S. elections.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3129is/html/BILLS-119s3129is.htm');
  END IF;
END $$;

-- H.R. 8721 · 119th · Preventing Foreign Interference in American Elections Act — foreign_election_interference
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 8721'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 8721', 'Preventing Foreign Interference in American Elections Act',
      'Preventing Foreign Interference in American Elections Act', 'Adds restrictions to the foreign money ban in federal election law. Introduced 2026-05-11. Latest action (2026-05-14): Ordered to be Reported in the Nature of a Substitute by the Yeas and Nays: 8 - 3.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/8721', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/8721', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr8721.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8721ih/html/BILLS-119hr8721ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'foreign_election_interference') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'foreign_election_interference', 100, true,
      'yea_supports', 'Official title as introduced: "To amend the Federal Election Campaign Act of 1971 to prevent foreign interference in United States elections, and for other purposes." The introduced text in Sec. 2, "Modifications to foreign money ban," adds a ban on a foreign national’s "donation for the purpose of" voter registration activity, ballot collection, voter identification and get-out-the-vote activity. A yea adds protections against foreign money and interference in U.S. elections.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8721ih/html/BILLS-119hr8721ih.htm');
  END IF;
END $$;

-- H.R. 5449 · 119th · Redistricting Reform Act of 2025 — redistricting_gerrymandering
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 5449'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 5449', 'Redistricting Reform Act of 2025',
      'Redistricting Reform Act of 2025', 'Requires congressional redistricting by a State to follow a plan developed and enacted through an independent redistricting commission. Introduced 2025-09-18. Latest action (2025-09-18): Referred to the House Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/5449', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/5449', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr5449.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5449ih/html/BILLS-119hr5449ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'redistricting_gerrymandering') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'redistricting_gerrymandering', 100, true,
      'yea_supports', 'Official title as introduced: "To require congressional redistricting conducted by a State to be conducted in accordance with a redistricting plan developed and enacted into law by an independent redistricting commission established by the State, and for other purposes." The introduced text is read with its official title, which says it requires congressional redistricting by a State to follow a plan developed by an independent redistricting commission established by the State. A yea takes map drawing away from partisan control.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5449ih/html/BILLS-119hr5449ih.htm');
  END IF;
END $$;

-- S. 2885 · 119th · Redistricting Reform Act of 2025 — redistricting_gerrymandering
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2885'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 2885', 'Redistricting Reform Act of 2025',
      'Redistricting Reform Act of 2025', 'Requires congressional redistricting by a State to follow a plan developed and enacted through an independent redistricting commission. Introduced 2025-09-18. Latest action (2025-09-18): Read twice and referred to the Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/2885', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/2885', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s2885.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s2885is/html/BILLS-119s2885is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'redistricting_gerrymandering') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'redistricting_gerrymandering', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to require congressional redistricting conducted by a State to be conducted in accordance with a redistricting plan developed and enacted into law by an independent redistricting commission established by the State, and for other purposes." The introduced text is read with its official title, which says it requires congressional redistricting by a State to follow a plan developed by an independent redistricting commission established by the State. A yea takes map drawing away from partisan control.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2885is/html/BILLS-119s2885is.htm');
  END IF;
END $$;

-- H.R. 10380 · 119th · Problem Solvers Independent Commissions Act — redistricting_gerrymandering
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10380'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10380', 'Problem Solvers Independent Commissions Act',
      'Problem Solvers Independent Commissions Act', 'Requires States to conduct congressional redistricting through independent commissions. Introduced 2026-09-15. Latest action (2026-09-15): Referred to the House Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10380', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10380', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10380.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10380ih/html/BILLS-119hr10380ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'redistricting_gerrymandering') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'redistricting_gerrymandering', 100, true,
      'yea_supports', 'Official title as introduced: "To require States to conduct Congressional redistricting through independent commissions, and for other purposes." The introduced text in Sec. 2 says any congressional redistricting by a State "shall be conducted in accordance with" the plan developed by the independent redistricting commission or, if that plan is not enacted, the plan of the highest State court. A yea takes map drawing away from partisan control.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10380ih/html/BILLS-119hr10380ih.htm');
  END IF;
END $$;

-- H.R. 9860 · 119th · Pardon Transparency and Accountability Act of 2026 — pardon_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9860'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9860', 'Pardon Transparency and Accountability Act of 2026',
      'Pardon Transparency and Accountability Act of 2026', 'Requires the President to publish reasons for pardons and has the Pardon Attorney prepare impact statements. Introduced 2026-07-22. Latest action (2026-07-22): Referred to the House Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9860', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9860', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9860.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9860ih/html/BILLS-119hr9860ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'pardon_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'pardon_power', 100, true,
      'yea_supports', 'Official title as introduced: "To require the President to publish a statement of reasons for pardons, and for other purposes." The introduced text in Sec. 3 says the President "shall publish in the Federal Register and on the official website of the President a written explanation of the reasons for granting such executive clemency," and Sec. 4 has the Pardon Attorney prepare a Justice Impact Statement. A yea adds a limit or check on pardons.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9860ih/html/BILLS-119hr9860ih.htm');
  END IF;
END $$;

-- H.R. 11003 · 119th · Abuse of the Pardon Prevention Act of 2026 — pardon_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 11003'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 11003', 'Abuse of the Pardon Prevention Act of 2026',
      'Abuse of the Pardon Prevention Act of 2026', 'Requires Department of Justice Inspector General review of certain pardons for conflicts of interest. Introduced 2026-11-11. Latest action (2026-11-11): Referred to the House Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/11003', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/11003', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr11003.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11003ih/html/BILLS-119hr11003ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'pardon_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'pardon_power', 100, true,
      'yea_supports', 'Official title as introduced: "To provide increased oversight of certain pardons, to clarify the applicability of bribery prohibitions to pardons and commutations, and for other purposes." The introduced text in Sec. 3 says that when the President pardons a covered offense, the Inspector General "shall begin an investigation of the pardon to determine whether the granting of the pardon presents a conflict of interest or the appearance thereof". A yea adds a limit or check on pardons.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11003ih/html/BILLS-119hr11003ih.htm');
  END IF;
END $$;

-- S. 5256 · 119th · Abuse of the Pardon Prevention Act of 2026 — pardon_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5256'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5256', 'Abuse of the Pardon Prevention Act of 2026',
      'Abuse of the Pardon Prevention Act of 2026', 'Requires Department of Justice Inspector General investigation of certain pardons. Introduced 2026-08-05. Latest action (2026-08-05): Read twice and referred to the Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5256', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5256', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5256.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5256is/html/BILLS-119s5256is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'pardon_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'pardon_power', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to provide increased oversight of certain pardons, to clarify the applicability of bribery prohibitions to pardons and commutations, and for other purposes." The introduced text in Sec. 3 says that when the President pardons a covered offense, the Inspector General "shall begin an investigation of the pardon". A yea adds a limit or check on pardons.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5256is/html/BILLS-119s5256is.htm');
  END IF;
END $$;

-- H.R. 10032 · 119th · No Payoffs for Pardons Act — pardon_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10032'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10032', 'No Payoffs for Pardons Act',
      'No Payoffs for Pardons Act', 'Requires financial disclosure reports from people who receive executive clemency. Introduced 2026-08-03. Latest action (2026-08-03): Referred to the House Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10032', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10032', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10032.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10032ih/html/BILLS-119hr10032ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'pardon_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'pardon_power', 100, true,
      'yea_supports', 'Official title as introduced: "To amend title 18, United States Code, to reform executive clemency." The introduced text in Sec. 3 adds 18 U.S.C. 227A, "Financial disclosure reports by recipients of executive clemency". A yea adds a limit or check on pardons.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10032ih/html/BILLS-119hr10032ih.htm');
  END IF;
END $$;

-- H.R. 4975 · 119th · TOO LATE Act — fed_independence
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 4975'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 4975', 'TOO LATE Act',
      'TOO LATE Act', 'Adds a cause for the President to remove the Chairman of the Federal Reserve Board. Introduced 2025-08-15. Latest action (2025-08-15): Referred to the Committee on Financial Services.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/4975', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/4975', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr4975.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4975ih/html/BILLS-119hr4975ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'fed_independence') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'fed_independence', 100, true,
      'yea_opposes', 'Official title as introduced: "To amend the Federal Reserve Act to establish procedures for removal of the Chairman of the Board of Governors of the Federal Reserve System, and for other purposes." The introduced text in Sec. 2 adds to the Federal Reserve Act that "The President may remove the Chairman of the Board" if the federal funds target rate deviates by more than 200 basis points from set benchmarks for two consecutive quarters. This key keeps the Fed independent of presidential control, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4975ih/html/BILLS-119hr4975ih.htm');
  END IF;
END $$;

-- H.R. 1846 · 119th · Federal Reserve Board Abolition Act — end_fed
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1846'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1846', 'Federal Reserve Board Abolition Act',
      'Federal Reserve Board Abolition Act', 'Abolishes the Federal Reserve Board and the Federal reserve banks and repeals the Federal Reserve Act. Introduced 2025-03-05. Latest action (2025-03-05): Referred to the House Committee on Financial Services.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1846', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1846', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1846.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1846ih/html/BILLS-119hr1846ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'end_fed') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'end_fed', 100, true,
      'yea_supports', 'Official title as introduced: "To abolish the Board of Governors of the Federal Reserve System and the Federal reserve banks, to repeal the Federal Reserve Act, and for other purposes." The introduced text in Sec. 2 says that at the end of a 1-year period the Board of Governors and each Federal reserve bank "are hereby abolished" and the Federal Reserve Act "is hereby repealed". A yea abolishes the Federal Reserve.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1846ih/html/BILLS-119hr1846ih.htm');
  END IF;
END $$;

-- S. 869 · 119th · Federal Reserve Board Abolition Act — end_fed
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 869'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 869', 'Federal Reserve Board Abolition Act',
      'Federal Reserve Board Abolition Act', 'Abolishes the Federal Reserve Board and the Federal reserve banks and repeals the Federal Reserve Act. Introduced 2025-03-05. Latest action (2025-03-05): Read twice and referred to the Committee on Banking, Housing, and Urban Affairs.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/869', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/869', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s869.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s869is/html/BILLS-119s869is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'end_fed') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'end_fed', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to abolish the Board of Governors of the Federal Reserve System and the Federal reserve banks, to repeal the Federal Reserve Act, and for other purposes." The introduced text in Sec. 2 says that at the end of a 1-year period the Board of Governors and each Federal reserve bank "are hereby abolished" and the Federal Reserve Act "is hereby repealed". A yea abolishes the Federal Reserve.', 'https://www.govinfo.gov/content/pkg/BILLS-119s869is/html/BILLS-119s869is.htm');
  END IF;
END $$;

-- S. 295 · 119th · Reducing the Federal Workforce Through Attrition Act — federal_workforce_cuts
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 295'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 295', 'Reducing the Federal Workforce Through Attrition Act',
      'Reducing the Federal Workforce Through Attrition Act', 'Reduces the size of the federal workforce through attrition. Introduced 2025-01-29. Latest action (2025-01-29): Read twice and referred to the Committee on Homeland Security and Governmental Affairs.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/295', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/295', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s295.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s295is/html/BILLS-119s295is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'federal_workforce_cuts') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'federal_workforce_cuts', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to reduce the size of the Federal workforce through attrition, and for other purposes." The introduced text in Sec. 2(b) says that starting in fiscal year 2028 the total number of Federal employees "shall not exceed 90 percent" of the number as of September 30, 2025. A yea shrinks the federal workforce.', 'https://www.govinfo.gov/content/pkg/BILLS-119s295is/html/BILLS-119s295is.htm');
  END IF;
END $$;

-- H.R. 1511 · 119th · REDUCE Act — federal_workforce_cuts
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1511'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1511', 'REDUCE Act',
      'REDUCE Act', 'Limits civil service hiring and requires agency plans for reductions in force or reorganization. Introduced 2025-02-21. Latest action (2025-02-21): Referred to the House Committee on Oversight and Government Reform.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1511', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1511', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1511.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1511ih/html/BILLS-119hr1511ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'federal_workforce_cuts') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'federal_workforce_cuts', 100, true,
      'yea_supports', 'Official title as introduced: "To direct executive branch agencies to conduct a review of redundant positions, to limit civil service hiring, to require agency plans for reductions in force or reorganization, and for other purposes." The introduced text in Sec. 2(b) lets an agency appoint "no more than 1 employee for every 4 employees" who leave, until staffing is 80 percent or less of its size at enactment. A yea shrinks the federal workforce.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1511ih/html/BILLS-119hr1511ih.htm');
  END IF;
END $$;

-- H.R. 7256 · 119th · Federal Workforce Early Separation Incentives Act — federal_workforce_cuts
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7256'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 7256', 'Federal Workforce Early Separation Incentives Act',
      'Federal Workforce Early Separation Incentives Act', 'Changes the limit on voluntary separation incentive payments for federal employees. Introduced 2026-01-27. Latest action (2026-02-04): Ordered to be Reported (Amended) by the Yeas and Nays: 43 - 0.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/7256', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/7256', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr7256.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7256ih/html/BILLS-119hr7256ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'federal_workforce_cuts') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'federal_workforce_cuts', 100, true,
      'yea_supports', 'Official title as introduced: "To amend section 3523 of title 5, United States Code, to increase the limit on voluntary separation incentive payments, and for other purposes." The introduced text is read with its official title, which says it would increase the limit on voluntary separation incentive payments, and in Sec. 2 amends section 3523(b)(3) of title 5 to let the agency head set a payment "not to exceed 6 month’s pay". A yea shrinks the federal workforce.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7256ih/html/BILLS-119hr7256ih.htm');
  END IF;
END $$;

-- H.R. 2880 · 119th · To provide employment protections for, and reinstatement of, certain probationary Federal career employees, and for other purposes. — federal_workforce_cuts
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 2880'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 2880', 'To provide employment protections for, and reinstatement of, certain probationary Federal career employees, and for other purposes.',
      NULL, 'Gives probationary career federal employees due process and reinstates those removed since January 20, 2025. Introduced 2025-04-10. Latest action (2025-04-10): Referred to the Committee on Oversight and Government Reform.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/2880', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/2880', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr2880.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2880ih/html/BILLS-119hr2880ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'federal_workforce_cuts') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'federal_workforce_cuts', 100, true,
      'yea_opposes', 'Official title as introduced: "To provide employment protections for, and reinstatement of, certain probationary Federal career employees, and for other purposes." The introduced text in Sec. 1(b) says certain probationary employees removed from January 20, 2025 on "shall, at the election of the individual, be reinstated" "with backpay". This key shrinks the federal workforce, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2880ih/html/BILLS-119hr2880ih.htm');
  END IF;
END $$;

-- H.R. 1637 · 119th · Protect Veteran Jobs Act — federal_workforce_cuts
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1637'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1637', 'Protect Veteran Jobs Act',
      'Protect Veteran Jobs Act', 'Makes veteran federal employees dismissed since January 20, 2025 eligible for reinstatement and requires agency reports. Introduced 2025-02-26. Latest action (2025-02-26): Referred to the House Committee on Oversight and Government Reform.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1637', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1637', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1637.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1637ih/html/BILLS-119hr1637ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'federal_workforce_cuts') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'federal_workforce_cuts', 100, true,
      'yea_opposes', 'Official title as introduced: "To reinstate veteran Federal employees, to require reports from executive branch agencies of the Federal Government on the number of veteran employees fired from such agencies, and for other purposes." The introduced text in Sec. 2(a) says a veteran "involuntarily removed or otherwise dismissed without cause" from a civil service position since January 20, 2025 "shall be eligible for reinstatement". This key shrinks the federal workforce, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1637ih/html/BILLS-119hr1637ih.htm');
  END IF;
END $$;
