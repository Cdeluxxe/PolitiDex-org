-- ────────────────────────────────────────────────────────────────────────────
-- Empty topic pages, batch 2 — curated bill directions for fourteen topic keys
-- that had no bills (DATA MIGRATION: rows only, no schema change)
-- ────────────────────────────────────────────────────────────────────────────
-- WHAT IT ADDS. 53 new vr_measures rows (119th-Congress bills) and 53
-- vr_measure_issues rows, one per bill. No vr_positions, no roll call, no
-- member vote, and no score input. Each topic page (/i/<key>) lists bills from
-- these curated rows only, so until now these keys showed no bills:
--
--   government_shutdowns         S. 2721, H.R. 5870, H.R. 5552, S. 499
--   h1b_visas                    H.R. 6305, H.R. 7961, H.R. 8443, S. 5097, H.R. 6937
--   right_to_repair              H.R. 1566, S. 1379, S. 3821, H.R. 7404
--   noncompete_agreements        S. 2031, H.R. 10215, H.R. 10879
--   section_230                  S. 3546, H.R. 7045, S. 3193, H.R. 6266
--   ai_deepfakes_elections       H.R. 5272, S. 1213
--   mifepristone                 H.R. 9421, H.R. 5646, H.R. 7902, S. 4066, H.R. 8734
--   contraception_access         H.R. 999, S. 422, H.R. 10597, S. 5539, H.R. 4084, S. 2302
--   death_penalty                H.R. 378, H.R. 3764, H.R. 8940, S. 4608
--   foreign_farmland_ownership   H.R. 1438, H.R. 4706, H.R. 1920, S. 179
--   iran_hostilities             H.R. 8707, S. 2087
--   dc_statehood                 H.R. 51, S. 51
--   ranked_choice_voting         H.R. 9634, H.R. 3040, H.R. 2561
--   student_debt_college_access  H.R. 10455, S. 5403, H.R. 9414, S. 4859, H.R. 4444
--
-- THE SOURCE, READ 2026-12-05 from GovInfo: each bill's BILLSTATUS record
-- (https://www.govinfo.gov/bulkdata/BILLSTATUS/119/...) for number, official
-- title, introduced date and latest action, and each bill's introduced text
-- (https://www.govinfo.gov/content/pkg/BILLS-119.../html/...) for what it does.
-- Congress.gov HTML pages returned 403 to this box. None of these bills had a
-- CRS summary on file, except where a row says otherwise. Each row's source_url
-- is the text it was read from, and each rationale quotes the official title
-- and the operative section. S. 1379's reading comes from its official title
-- (its text was not read in full); the row says so.
--
-- DIRECTION is read against each key's chip in alignment-tool.js:
--   yea_supports — the text does what the chip asks (funds the government
--     automatically; keeps or expands H-1B visas; requires makers to share
--     repair parts, tools and manuals; limits noncompete agreements; bans or
--     limits deceptive AI election media; keeps mifepristone available; protects
--     contraception access; keeps and uses the death penalty; limits foreign
--     ownership of U.S. farmland; requires Congress to authorize hostilities
--     with Iran; admits Washington, D.C. as a state; lets states and cities use
--     ranked-choice voting; relieves student debt or widens access to college).
--   yea_opposes — the text does the reverse (restricts or ends H-1B visas;
--     repeals or limits Section 230; restricts or withdraws mifepristone;
--     bars the federal death penalty; prohibits ranked-choice voting).
-- Bills whose direction was not clear from official text were left out (see
-- the pull request). civil_asset_forfeiture is not in this batch: no 119th S. or
-- H.R. bill found whose title or summary is about civil asset forfeiture.
--
-- WHAT IT DOES NOT DO. No sponsorship or cosponsorship rows, so member scores
-- do not move. No roll call is written. No scoring rule, ground truth,
-- Evidence Locker or publish rule changes. If later ingest attaches a real
-- recorded vote to one of these measures, it will read these directions.
-- Corpus copy: db/vr-issue-seed.json. Effect lines: _DOS_EFFECT in
-- consistency.js. Pinned by scripts/test-empty-topics-batch2.mjs.
--
-- Idempotent: each block selects its measure first and creates it only when
-- missing; every mapping is guarded by NOT EXISTS.
--
-- pack-generation: derived — 53 vr_measure_issues rows below, each
--   guarded by NOT EXISTS so a re-run is a no-op. Every row that lands moves
--   mappingVersion() in netlify/lib/vr-pack.ts, so every member pack built on
--   the old mapping is retired by its key.

-- S. 2721 · 119th · Prevent Government Shutdowns Act of 2025 — government_shutdowns
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2721'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 2721', 'Prevent Government Shutdowns Act of 2025',
      'Prevent Government Shutdowns Act of 2025', 'Provides automatic continuing appropriations when a lapse in appropriations would otherwise occur. Introduced 2025-09-04. Latest action (2025-09-04): Read twice and referred to the Committee on Homeland Security and Governmental Affairs.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/2721', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/2721', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s2721.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s2721is/html/BILLS-119s2721is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'government_shutdowns') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'government_shutdowns', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to provide for a period of continuing appropriations in the event of a lapse in appropriations under the normal appropriations process, to establish procedures and consequences in the event of a failure to enact appropriations, and for other purposes." The introduced text in Sec. 2 adds 31 U.S.C. 1311, "Automatic continuing appropriations," which covers any "lapse in appropriations". A yea is a vote for a law that keeps the government funded automatically if Congress misses the deadline.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2721is/html/BILLS-119s2721is.htm');
  END IF;
END $$;

-- H.R. 5870 · 119th · Prevent Government Shutdowns Act — government_shutdowns
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 5870'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 5870', 'Prevent Government Shutdowns Act',
      'Prevent Government Shutdowns Act', 'Provides automatic continuing appropriations when a lapse in appropriations would otherwise occur. Introduced 2025-10-31. Latest action (2025-10-31): Referred to the Committee on Appropriations.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/5870', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/5870', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr5870.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5870ih/html/BILLS-119hr5870ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'government_shutdowns') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'government_shutdowns', 100, true,
      'yea_supports', 'Official title as introduced: "To provide for a period of continuing appropriations in the event of a lapse in appropriations under the normal appropriations process, to establish procedures and consequences in the event of a failure to enact appropriations, and for other purposes." The introduced text in Sec. 2 adds 31 U.S.C. 1311, "Automatic continuing appropriations," which covers any "lapse in appropriations". A yea is a vote for a law that keeps the government funded automatically if Congress misses the deadline.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5870ih/html/BILLS-119hr5870ih.htm');
  END IF;
END $$;

-- H.R. 5552 · 119th · Eliminate Shutdowns Act — government_shutdowns
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 5552'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 5552', 'Eliminate Shutdowns Act',
      'Eliminate Shutdowns Act', 'Provides automatic continuing appropriations when a lapse in appropriations would otherwise occur. Introduced 2025-09-23. Latest action (2025-09-23): Referred to the Committee on Appropriations.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/5552', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/5552', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr5552.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5552ih/html/BILLS-119hr5552ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'government_shutdowns') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'government_shutdowns', 100, true,
      'yea_supports', 'Official title as introduced: "To provide for automatic continuing appropriations." The introduced text in Sec. 2 adds 31 U.S.C. 1311, "Automatic continuing appropriations," which covers any "lapse in appropriations". A yea is a vote for a law that keeps the government funded automatically if Congress misses the deadline.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5552ih/html/BILLS-119hr5552ih.htm');
  END IF;
END $$;

-- S. 499 · 119th · Government Shutdown Prevention Act of 2025 — government_shutdowns
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 499'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 499', 'Government Shutdown Prevention Act of 2025',
      'Government Shutdown Prevention Act of 2025', 'Provides automatic continuing appropriations when a fiscal-year appropriation Act has not been enacted. Introduced 2025-02-10. Latest action (2025-02-10): Read twice and referred to the Committee on Appropriations.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/499', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/499', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s499.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s499is/html/BILLS-119s499is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'government_shutdowns') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'government_shutdowns', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to amend title 31, United States Code, to provide for automatic continuing resolutions." The introduced text in Sec. 2 adds 31 U.S.C. 1311, "Continuing appropriations," so that if an appropriation Act for a fiscal year has not been enacted, funds are appropriated to continue programs. A yea is a vote for a law that keeps the government funded automatically if Congress misses the deadline.', 'https://www.govinfo.gov/content/pkg/BILLS-119s499is/html/BILLS-119s499is.htm');
  END IF;
END $$;

-- H.R. 6305 · 119th · High-skilled Immigration Reform for Employment Act — h1b_visas
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 6305'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 6305', 'High-skilled Immigration Reform for Employment Act',
      'High-skilled Immigration Reform for Employment Act', 'Doubles the yearly H-1B visa limit and expands the H-1B-dependent employer rules. Introduced 2025-11-25. Latest action (2025-11-25): Referred to the Committee on Education and Workforce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/6305', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/6305', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr6305.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6305ih/html/BILLS-119hr6305ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'h1b_visas') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'h1b_visas', 100, true,
      'yea_supports', 'Official title as introduced: "To amend the Immigration and Nationality Act to expand availability of H-1B nonimmigrant visas, and for other purposes." The introduced text in Sec. 2 changes the H-1B numerical limit in INA 214(g)(1)(A)(vii) from 65,000 to 130,000. A yea keeps and expands H-1B visas.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6305ih/html/BILLS-119hr6305ih.htm');
  END IF;
END $$;

-- H.R. 7961 · 119th · H–1Bs for Physicians and the Healthcare Workforce Act — h1b_visas
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7961'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 7961', 'H–1Bs for Physicians and the Healthcare Workforce Act',
      'H–1Bs for Physicians and the Healthcare Workforce Act', 'Exempts H-1B health care workers from the extra entry restriction set by a 2025 presidential proclamation. Introduced 2026-03-17. Latest action (2026-03-17): Referred to the House Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/7961', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/7961', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr7961.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7961ih/html/BILLS-119hr7961ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'h1b_visas') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'h1b_visas', 100, true,
      'yea_supports', 'Official title as introduced: "To exempt H-1B health care workers from the restriction under the Presidential Proclamation entitled "Restriction on Entry of Certain Nonimmigrant Workers", and for other purposes." The introduced text in Sec. 2, "Exemption from additional fee for H-1B health care workers," exempts H-1B health care workers from the restriction in the September 19, 2025 proclamation, which lets H-1B workers in only if their petitions carry a $100,000 payment. A yea keeps H-1B visas open to these skilled workers.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7961ih/html/BILLS-119hr7961ih.htm');
  END IF;
END $$;

-- H.R. 8443 · 119th · End H–1B Visa Abuse Act of 2026 — h1b_visas
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 8443'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 8443', 'End H–1B Visa Abuse Act of 2026',
      'End H–1B Visa Abuse Act of 2026', 'Pauses the issuance of H-1B visas for three years and makes other changes to the program. Introduced 2026-04-22. Latest action (2026-04-22): Referred to the House Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/8443', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/8443', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr8443.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8443ih/html/BILLS-119hr8443ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'h1b_visas') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'h1b_visas', 100, true,
      'yea_opposes', 'Official title as introduced: "To amend the Immigration and Nationality Act to provide for a pause on the issuance of H-1B visas until certain limitations on the issuance thereof are implemented." The introduced text in Sec. 2, "Pausing the issuance of H-1B visas," says "no alien may be issued" an H-1B visa until 3 years after enactment. This key keeps and expands H-1B visas, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8443ih/html/BILLS-119hr8443ih.htm');
  END IF;
END $$;

-- S. 5097 · 119th · End H–1B Visa Abuse Act of 2026 — h1b_visas
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5097'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5097', 'End H–1B Visa Abuse Act of 2026',
      'End H–1B Visa Abuse Act of 2026', 'Suspends the issuance of H-1B visas for three years and makes other changes to the program. Introduced 2026-07-23. Latest action (2026-07-23): Read twice and referred to the Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5097', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5097', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5097.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5097is/html/BILLS-119s5097is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'h1b_visas') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'h1b_visas', 100, true,
      'yea_opposes', 'Official title as introduced: "A bill to amend the Immigration and Nationality Act to provide for a pause on the issuance of H-1B visas until certain limitations on the issuance thereof are implemented." The introduced text in Sec. 2, "Suspending the issuance of H-1B visas," says "no alien may be issued" an H-1B visa until 3 years after enactment. This key keeps and expands H-1B visas, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5097is/html/BILLS-119s5097is.htm');
  END IF;
END $$;

-- H.R. 6937 · 119th · End H-1B Now Act — h1b_visas
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 6937'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 6937', 'End H-1B Now Act',
      'End H-1B Now Act', 'Phases out the H-1B visa program by lowering the yearly limit. Introduced 2026-01-02. Latest action (2026-01-02): Referred to the Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/6937', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/6937', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr6937.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6937ih/html/BILLS-119hr6937ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'h1b_visas') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'h1b_visas', 100, true,
      'yea_opposes', 'Official title as introduced: "To amend the Immigration and Nationality Act to eliminate the H-1B program, and for other purposes." The introduced text in Sec. 2, "Elimination of H-1B program," lowers the yearly H-1B limit to 10,000 in fiscal year 2026, 9,000 in 2027, 8,000 in 2028, and so on. This key keeps and expands H-1B visas, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6937ih/html/BILLS-119hr6937ih.htm');
  END IF;
END $$;

-- H.R. 1566 · 119th · REPAIR Act — right_to_repair
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1566'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1566', 'REPAIR Act',
      'REPAIR Act', 'Bars motor vehicle makers from blocking owners and repair shops from vehicle data, repair information and tools. Introduced 2025-02-25. Latest action (2026-02-10): Forwarded by Subcommittee to Full Committee by Voice Vote.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1566', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1566', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1566.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1566ih/html/BILLS-119hr1566ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'right_to_repair') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'right_to_repair', 100, true,
      'yea_supports', 'Official title as introduced: "To ensure consumers have access to data relating to motor vehicles of the consumers and critical repair information and tools for such motor vehicles, to provide such consumers with choices for the maintenance, service, and repair of such vehicles, and for other purposes." The introduced text in Sec. 2 says a motor vehicle manufacturer "may not employ any technological barrier or specified legal barrier" that impairs owners or their designees from accessing vehicle-generated data, critical repair information and tools. A yea requires makers to share what people need to fix their own products.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1566ih/html/BILLS-119hr1566ih.htm');
  END IF;
END $$;

-- S. 1379 · 119th · REPAIR Act — right_to_repair
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 1379'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 1379', 'REPAIR Act',
      'REPAIR Act', 'Ensures consumers have access to motor vehicle data, critical repair information and tools. Introduced 2025-04-09. Latest action (2025-04-09): Read twice and referred to the Committee on Commerce, Science, and Transportation.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/1379', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/1379', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s1379.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s1379is/html/BILLS-119s1379is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'right_to_repair') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'right_to_repair', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to ensure consumers have access to data relating to their motor vehicles, critical repair information, and tools, and to provide them choices for the maintenance, service, and repair of their motor vehicles, and for other purposes." The introduced text is read from its official title, which says it ensures consumers have access to data relating to their motor vehicles, critical repair information, and tools. A yea requires makers to share what people need to fix their own products.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1379is/html/BILLS-119s1379is.htm');
  END IF;
END $$;

-- S. 3821 · 119th · Fair Repair Act — right_to_repair
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 3821'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 3821', 'Fair Repair Act',
      'Fair Repair Act', 'Requires makers of digital electronic equipment to make documentation, parts and tools available for repair. Introduced 2026-02-10. Latest action (2026-02-10): Read twice and referred to the Committee on Commerce, Science, and Transportation.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/3821', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/3821', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s3821.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s3821is/html/BILLS-119s3821is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'right_to_repair') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'right_to_repair', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to require original equipment manufacturers of digital electronic equipment to make available certain documentation, diagnostic, and repair information to independent repair providers, and for other purposes." The introduced text in Sec. 2(a) says the original equipment manufacturer "shall make available, for the purposes of diagnosis, maintenance, or repair" to independent repair providers and owners, "on fair and reasonable terms, documentation, parts, and tools". A yea requires makers to share what people need to fix their own products.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3821is/html/BILLS-119s3821is.htm');
  END IF;
END $$;

-- H.R. 7404 · 119th · Fair Repair Act — right_to_repair
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7404'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 7404', 'Fair Repair Act',
      'Fair Repair Act', 'Requires makers of digital electronic equipment to make documentation, parts and tools available for repair. Introduced 2026-02-05. Latest action (2026-02-05): Referred to the House Committee on Energy and Commerce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/7404', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/7404', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr7404.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7404ih/html/BILLS-119hr7404ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'right_to_repair') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'right_to_repair', 100, true,
      'yea_supports', 'Official title as introduced: "To require original equipment manufacturers of digital electronic equipment to make available certain documentation, diagnostic, and repair information to independent repair providers, and for other purposes." The introduced text in Sec. 2(a) says the original equipment manufacturer "shall make available, for the purposes of diagnosis, maintenance, or repair" to independent repair providers and owners, "on fair and reasonable terms, documentation, parts, and tools". A yea requires makers to share what people need to fix their own products.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7404ih/html/BILLS-119hr7404ih.htm');
  END IF;
END $$;

-- S. 2031 · 119th · Workforce Mobility Act of 2025 — noncompete_agreements
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2031'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 2031', 'Workforce Mobility Act of 2025',
      'Workforce Mobility Act of 2025', 'Prohibits certain noncompete agreements. Introduced 2025-06-11. Latest action (2025-06-11): Read twice and referred to the Committee on Health, Education, Labor, and Pensions.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/2031', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/2031', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s2031.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s2031is/html/BILLS-119s2031is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'noncompete_agreements') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'noncompete_agreements', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to prohibit certain noncompete agreements, and for other purposes." The introduced text is read with its official title, which says it would prohibit certain noncompete agreements; Sec. 2 findings call noncompete agreements "contrary to the commitment of Congress to foster stronger wage growth for workers". A yea bans or sharply limits noncompete agreements.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2031is/html/BILLS-119s2031is.htm');
  END IF;
END $$;

-- H.R. 10215 · 119th · Workforce Mobility Act of 2026 — noncompete_agreements
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10215'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10215', 'Workforce Mobility Act of 2026',
      'Workforce Mobility Act of 2026', 'Prohibits certain noncompete agreements. Introduced 2026-09-01. Latest action (2026-09-01): Referred to the Committee on Energy and Commerce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10215', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10215', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10215.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10215ih/html/BILLS-119hr10215ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'noncompete_agreements') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'noncompete_agreements', 100, true,
      'yea_supports', 'Official title as introduced: "To prohibit certain noncompete agreements, and for other purposes." The introduced text is read with its official title, which says it would prohibit certain noncompete agreements; Sec. 2 findings call noncompete agreements "contrary to the commitment of Congress to foster stronger wage growth for workers". A yea bans or sharply limits noncompete agreements.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10215ih/html/BILLS-119hr10215ih.htm');
  END IF;
END $$;

-- H.R. 10879 · 119th · Workers’ Right to Compete Act — noncompete_agreements
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10879'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10879', 'Workers’ Right to Compete Act',
      'Workers’ Right to Compete Act', 'Prohibits noncompete agreements for workers whose annual income falls below set thresholds. Introduced 2026-10-22. Latest action (2026-10-22): Referred to the House Committee on Energy and Commerce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10879', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10879', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10879.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10879ih/html/BILLS-119hr10879ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'noncompete_agreements') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'noncompete_agreements', 100, true,
      'yea_supports', 'Official title as introduced: "To prohibit noncompete agreements for workers whose annual income falls below specified thresholds, and for other purposes." The introduced text is read with its official title, which says it would prohibit noncompete agreements for workers whose annual income falls below specified thresholds. A yea bans or sharply limits noncompete agreements.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10879ih/html/BILLS-119hr10879ih.htm');
  END IF;
END $$;

-- S. 3546 · 119th · Sunset Section 230 Act — section_230
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 3546'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 3546', 'Sunset Section 230 Act',
      'Sunset Section 230 Act', 'Repeals section 230 of the Communications Act of 1934, the legal shield for websites over their users’ posts. Introduced 2025-12-17. Latest action (2025-12-17): Read twice and referred to the Committee on Commerce, Science, and Transportation.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/3546', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/3546', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s3546.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s3546is/html/BILLS-119s3546is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'section_230') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'section_230', 100, true,
      'yea_opposes', 'Official title as introduced: "A bill to repeal section 230 of the Communications Act of 1934." The introduced text in Sec. 2, "Repeal of Section 230," says "Section 230 of the Communications Act of 1934 (47 U.S.C. 230) is repealed". This key keeps Section 230’s legal shield, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3546is/html/BILLS-119s3546is.htm');
  END IF;
END $$;

-- H.R. 7045 · 119th · PROTECT Act — section_230
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7045'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 7045', 'PROTECT Act',
      'PROTECT Act', 'Repeals section 230 of the Communications Act of 1934, the legal shield for websites over their users’ posts. Introduced 2026-01-13. Latest action (2026-01-13): Referred to the House Committee on Energy and Commerce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/7045', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/7045', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr7045.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7045ih/html/BILLS-119hr7045ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'section_230') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'section_230', 100, true,
      'yea_opposes', 'Official title as introduced: "To repeal section 230 of the Communications Act of 1934, and for other purposes." The introduced text in Sec. 2, "Repeal of Section 230," says "Section 230 of the Communications Act of 1934 (47 U.S.C. 230) is repealed". This key keeps Section 230’s legal shield, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7045ih/html/BILLS-119hr7045ih.htm');
  END IF;
END $$;

-- S. 3193 · 119th · Algorithm Accountability Act — section_230
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 3193'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 3193', 'Algorithm Accountability Act',
      'Algorithm Accountability Act', 'Limits Section 230 liability protection for certain social media platforms and adds a duty of care for recommendation algorithms. Introduced 2025-11-18. Latest action (2025-11-18): Read twice and referred to the Committee on Commerce, Science, and Transportation.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/3193', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/3193', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s3193.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s3193is/html/BILLS-119s3193is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'section_230') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'section_230', 100, true,
      'yea_opposes', 'Official title as introduced: "A bill to amend section 230 of the Communications Act of 1934 to limit liability protection under that section for certain social media platforms, and for other purposes." The introduced text in Sec. 2 amends section 230 to add subsection (f), "Algorithmic Product Design Accountability," under which a social media platform provider "shall exercise reasonable care in the design, training, testing, deployment, operation, and maintenance of a recommendation-based algorithm". This key keeps Section 230’s legal shield, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3193is/html/BILLS-119s3193is.htm');
  END IF;
END $$;

-- H.R. 6266 · 119th · Algorithm Accountability Act — section_230
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 6266'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 6266', 'Algorithm Accountability Act',
      'Algorithm Accountability Act', 'Limits Section 230 liability protection for certain social media platforms and adds a duty of care for recommendation algorithms. Introduced 2025-11-21. Latest action (2025-11-21): Referred to the House Committee on Energy and Commerce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/6266', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/6266', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr6266.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6266ih/html/BILLS-119hr6266ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'section_230') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'section_230', 100, true,
      'yea_opposes', 'Official title as introduced: "To amend section 230 of the Communications Act of 1934 to limit liability protection under that section for certain social media platforms, and for other purposes." The introduced text in Sec. 2 amends section 230 to add subsection (f), "Algorithmic Product Design Accountability," under which a social media platform provider "shall exercise reasonable care in the design, training, testing, deployment, operation, and maintenance of a recommendation-based algorithm". This key keeps Section 230’s legal shield, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6266ih/html/BILLS-119hr6266ih.htm');
  END IF;
END $$;

-- H.R. 5272 · 119th · Protect Elections from Deceptive AI Act — ai_deepfakes_elections
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 5272'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 5272', 'Protect Elections from Deceptive AI Act',
      'Protect Elections from Deceptive AI Act', 'Bars distributing materially deceptive AI-generated audio or visual media about candidates for Federal office before an election. Introduced 2025-09-10. Latest action (2025-09-10): Referred to the House Committee on House Administration.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/5272', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/5272', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr5272.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5272ih/html/BILLS-119hr5272ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'ai_deepfakes_elections') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'ai_deepfakes_elections', 100, true,
      'yea_supports', 'Official title as introduced: "To prohibit the distribution of materially deceptive AI-generated audio or visual media relating to candidates for Federal office, and for other purposes." The introduced text in Sec. 2 adds Federal Election Campaign Act sec. 325, "Prohibition on distribution of materially deceptive AI-generated audio or visual media," covering a candidate for Federal office. A yea bans deceptive AI-made audio or video aimed at federal candidates.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5272ih/html/BILLS-119hr5272ih.htm');
  END IF;
END $$;

-- S. 1213 · 119th · Protect Elections from Deceptive AI Act — ai_deepfakes_elections
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 1213'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 1213', 'Protect Elections from Deceptive AI Act',
      'Protect Elections from Deceptive AI Act', 'Bars distributing materially deceptive AI-generated audio or visual media about candidates for Federal office before an election. Introduced 2025-03-31. Latest action (2025-03-31): Read twice and referred to the Committee on Rules and Administration.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/1213', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/1213', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s1213.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s1213is/html/BILLS-119s1213is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'ai_deepfakes_elections') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'ai_deepfakes_elections', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to prohibit the distribution of materially deceptive AI-generated audio or visual media relating to candidates for Federal office, and for other purposes." The introduced text in Sec. 2 adds Federal Election Campaign Act sec. 325, "Prohibition on distribution of materially deceptive AI-generated audio or visual media," covering a candidate for Federal office. A yea bans deceptive AI-made audio or video aimed at federal candidates.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1213is/html/BILLS-119s1213is.htm');
  END IF;
END $$;

-- H.R. 9421 · 119th · Ban Abortion by Mail Act — mifepristone
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9421'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9421', 'Ban Abortion by Mail Act',
      'Ban Abortion by Mail Act', 'Strips a provider’s REMS certification for prescribing mifepristone without an in-person visit. Introduced 2026-06-24. Latest action (2026-06-24): Referred to the House Committee on Energy and Commerce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9421', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9421', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9421.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9421ih/html/BILLS-119hr9421ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'mifepristone') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'mifepristone', 100, true,
      'yea_opposes', 'Official title as introduced: "To prohibit a REMS-certified provider from prescribing mifepristone without an in-person visit and a medical license in the State in which the patient resides, and for other purposes." The introduced text in Sec. 3 says a REMS-certified provider that knowingly prescribes, dispenses, or administers mifepristone without an in-person visit "shall lose REMS-certified status" for not less than 2 years. This key keeps mifepristone available, including by telehealth and mail, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9421ih/html/BILLS-119hr9421ih.htm');
  END IF;
END $$;

-- H.R. 5646 · 119th · Restoring Safeguards for Dangerous Abortion Drugs Act — mifepristone
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 5646'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 5646', 'Restoring Safeguards for Dangerous Abortion Drugs Act',
      'Restoring Safeguards for Dangerous Abortion Drugs Act', 'Withdraws the current mifepristone REMS and restores the version approved in June 2011. Introduced 2025-09-30. Latest action (2025-09-30): Referred to the Committee on Energy and Commerce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/5646', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/5646', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr5646.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5646ih/html/BILLS-119hr5646ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'mifepristone') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'mifepristone', 100, true,
      'yea_opposes', 'Official title as introduced: "To require the Secretary of Health and Human Services to approve a risk evaluation and mitigation strategy for mifepristone that is identical to the strategy previously approved, and for other purposes." The introduced text in Sec. 3 directs the Secretary of Health and Human Services to withdraw approval of the current mifepristone REMS and approve one identical to the REMS approved in June 2011. This key keeps mifepristone available, including by telehealth and mail, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5646ih/html/BILLS-119hr5646ih.htm');
  END IF;
END $$;

-- H.R. 7902 · 119th · Safeguarding Women from Chemical Abortion Act — mifepristone
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7902'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 7902', 'Safeguarding Women from Chemical Abortion Act',
      'Safeguarding Women from Chemical Abortion Act', 'Withdraws FDA approval of mifepristone for ending a pregnancy. Introduced 2026-03-12. Latest action (2026-03-12): Referred to the Committee on Energy and Commerce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/7902', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/7902', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr7902.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7902ih/html/BILLS-119hr7902ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'mifepristone') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'mifepristone', 100, true,
      'yea_opposes', 'Official title as introduced: "To provide that the approved application under the Federal Food, Drug, and Cosmetic Act for the drug mifepristone for the purpose of the termination of intrauterine pregnancy is deemed to have been withdrawn, to establish a Federal tort for harm to women caused by chemical abortion drugs, and for other purposes." The introduced text in Sec. 2, "Withdrawal of approval of the drug mifepristone for termination of pregnancy," withdraws approval of the FDA application for mifepristone with that indication 14 days after enactment. This key keeps mifepristone available, including by telehealth and mail, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7902ih/html/BILLS-119hr7902ih.htm');
  END IF;
END $$;

-- S. 4066 · 119th · Safeguarding Women from Chemical Abortion Act — mifepristone
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 4066'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 4066', 'Safeguarding Women from Chemical Abortion Act',
      'Safeguarding Women from Chemical Abortion Act', 'Withdraws FDA approval of mifepristone for ending a pregnancy. Introduced 2026-03-11. Latest action (2026-03-11): Read twice and referred to the Committee on Health, Education, Labor, and Pensions.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/4066', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/4066', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4066.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s4066is/html/BILLS-119s4066is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'mifepristone') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'mifepristone', 100, true,
      'yea_opposes', 'Official title as introduced: "A bill to provide that the approved application under the Federal Food, Drug, and Cosmetic Act for the drug mifepristone for the purpose of the termination of intrauterine pregnancy is deemed to have been withdrawn, to establish a Federal tort for harm to women caused by chemical abortion drugs, and for other purposes." The introduced text in Sec. 2, "Withdrawal of approval of the drug mifepristone for termination of pregnancy," withdraws approval of the FDA application for mifepristone with that indication 14 days after enactment. This key keeps mifepristone available, including by telehealth and mail, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119s4066is/html/BILLS-119s4066is.htm');
  END IF;
END $$;

-- H.R. 8734 · 119th · To express the Sense of Congress with respect to safety of medication abortion and Federal preemption of State restrictions on dispensing medication abortion, and for other purposes. — mifepristone
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 8734'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 8734', 'To express the Sense of Congress with respect to safety of medication abortion and Federal preemption of State restrictions on dispensing medication abortion, and for other purposes.',
      NULL, 'States the sense of Congress that medication abortion is safe and that its FDA approval overrides State restrictions on dispensing it. Introduced 2026-05-11. Latest action (2026-05-11): Referred to the House Committee on Energy and Commerce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/8734', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/8734', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr8734.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8734ih/html/BILLS-119hr8734ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'mifepristone') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'mifepristone', 100, true,
      'yea_supports', 'Official title as introduced: "To express the Sense of Congress with respect to safety of medication abortion and Federal preemption of State restrictions on dispensing medication abortion, and for other purposes." The introduced text in Sec. 1 states the sense of Congress that medication abortion is "an extremely safe medical treatment" that the FDA appropriately approved and that the approval preempts State restrictions on dispensing it. It is a statement of Congress’s view, not a binding rule. A yea supports keeping mifepristone available.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8734ih/html/BILLS-119hr8734ih.htm');
  END IF;
END $$;

-- H.R. 999 · 119th · Right to Contraception Act — contraception_access
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 999'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 999', 'Right to Contraception Act',
      'Right to Contraception Act', 'Creates a federal right to get and use contraception and for providers to offer it. Introduced 2025-02-05. Latest action (2025-02-05): Referred to the House Committee on Energy and Commerce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/999', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/999', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr999.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr999ih/html/BILLS-119hr999ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'contraception_access') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'contraception_access', 100, true,
      'yea_supports', 'Official title as introduced: "To protect an individual''s ability to access contraceptives and to engage in contraception and to protect a health care provider''s ability to provide contraceptives, contraception, and information related to contraception." The introduced text gives an individual "a statutory right under this Act to obtain contraceptives and to voluntarily engage in contraception" and gives a health care provider a corresponding right to provide them. A yea protects access to birth control.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr999ih/html/BILLS-119hr999ih.htm');
  END IF;
END $$;

-- S. 422 · 119th · Right to Contraception Act — contraception_access
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 422'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 422', 'Right to Contraception Act',
      'Right to Contraception Act', 'Creates a federal right to get and use contraception and for providers to offer it. Introduced 2025-02-05. Latest action (2025-02-05): Read twice and referred to the Committee on Health, Education, Labor, and Pensions.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/422', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/422', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s422.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s422is/html/BILLS-119s422is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'contraception_access') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'contraception_access', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to protect an individual''s ability to access contraceptives and to engage in contraception and to protect a health care provider''s ability to provide contraceptives, contraception, and information related to contraception." The introduced text gives an individual "a statutory right under this Act to obtain contraceptives and to voluntarily engage in contraception" and gives a health care provider a corresponding right to provide them. A yea protects access to birth control.', 'https://www.govinfo.gov/content/pkg/BILLS-119s422is/html/BILLS-119s422is.htm');
  END IF;
END $$;

-- H.R. 10597 · 119th · Affordability is Access Act of 2026 — contraception_access
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10597'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10597', 'Affordability is Access Act of 2026',
      'Affordability is Access Act of 2026', 'Requires insurance coverage with no cost-sharing for contraceptives sold without a prescription. Introduced 2026-09-24. Latest action (2026-09-24): Referred to the Committee on Energy and Commerce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10597', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10597', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10597.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10597ih/html/BILLS-119hr10597ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'contraception_access') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'contraception_access', 100, true,
      'yea_supports', 'Official title as introduced: "To require group health plans and group or individual health insurance coverage to provide coverage for over-the-counter contraceptives." The introduced text in Sec. 2 states its purpose as ensuring timely access to affordable birth control "by requiring coverage without cost-sharing for contraceptives" legally marketed for use without a prescription. A yea protects access to birth control.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10597ih/html/BILLS-119hr10597ih.htm');
  END IF;
END $$;

-- S. 5539 · 119th · Affordability is Access Act of 2026 — contraception_access
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5539'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5539', 'Affordability is Access Act of 2026',
      'Affordability is Access Act of 2026', 'Requires insurance coverage with no cost-sharing for contraceptives sold without a prescription. Introduced 2026-09-24. Latest action (2026-09-24): Read twice and referred to the Committee on Health, Education, Labor, and Pensions.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5539', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5539', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5539.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5539is/html/BILLS-119s5539is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'contraception_access') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'contraception_access', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to require group health plans and group or individual health insurance coverage to provide coverage for over-the-counter contraceptives." The introduced text in Sec. 2 states its purpose as ensuring timely access to affordable birth control "by requiring coverage without cost-sharing for contraceptives" legally marketed for use without a prescription. A yea protects access to birth control.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5539is/html/BILLS-119s5539is.htm');
  END IF;
END $$;

-- H.R. 4084 · 119th · Access to Birth Control Act — contraception_access
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 4084'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 4084', 'Access to Birth Control Act',
      'Access to Birth Control Act', 'Sets duties for pharmacies to ensure patients can get contraception. Introduced 2025-06-23. Latest action (2025-06-23): Referred to the House Committee on Energy and Commerce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/4084', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/4084', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr4084.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4084ih/html/BILLS-119hr4084ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'contraception_access') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'contraception_access', 100, true,
      'yea_supports', 'Official title as introduced: "To amend the Public Health Service Act to establish certain duties for pharmacies to ensure provision of Food and Drug Administration-approved contraception and medication related to contraception, and for other purposes." The introduced text in Sec. 3 adds Public Health Service Act sec. 249, "Duties of pharmacies to ensure provision of contraception and medication related to contraception". A yea protects access to birth control.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4084ih/html/BILLS-119hr4084ih.htm');
  END IF;
END $$;

-- S. 2302 · 119th · Access to Birth Control Act — contraception_access
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2302'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 2302', 'Access to Birth Control Act',
      'Access to Birth Control Act', 'Sets duties for pharmacies to ensure patients can get contraception. Introduced 2025-07-16. Latest action (2025-08-01): Star Print ordered on the bill.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/2302', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/2302', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s2302.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s2302is/html/BILLS-119s2302is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'contraception_access') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'contraception_access', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to amend the Public Health Service Act to establish certain duties for pharmacies to ensure provision of Food and Drug Administration-approved contraception and medication related to contraception, and for other purposes." The introduced text in Sec. 3 adds Public Health Service Act sec. 249, "Duties of pharmacies to ensure provision of contraception and medication related to contraception". A yea protects access to birth control.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2302is/html/BILLS-119s2302is.htm');
  END IF;
END $$;

-- H.R. 378 · 119th · Thin Blue Line Act — death_penalty
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 378'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 378', 'Thin Blue Line Act',
      'Thin Blue Line Act', 'Adds the killing or targeting of a law enforcement officer as an aggravating factor for the federal death penalty. Introduced 2025-01-14. Latest action (2025-01-14): Referred to the House Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/378', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/378', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr378.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr378ih/html/BILLS-119hr378ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'death_penalty') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'death_penalty', 100, true,
      'yea_supports', 'Official title as introduced: "To amend title 18, United States Code, to provide additional aggravating factors for the imposition of the death penalty based on the status of the victim." The introduced text in Sec. 2 adds a new aggravating factor to 18 U.S.C. 3592(c), "Killing or targeting of law enforcement officer". This key keeps and uses the death penalty for the worst crimes, so a yea supports it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr378ih/html/BILLS-119hr378ih.htm');
  END IF;
END $$;

-- H.R. 3764 · 119th · Death Penalty for Dealing Fentanyl Act of 2025 — death_penalty
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3764'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 3764', 'Death Penalty for Dealing Fentanyl Act of 2025',
      'Death Penalty for Dealing Fentanyl Act of 2025', 'Allows the death penalty for knowingly distributing fentanyl when a death results. Introduced 2025-06-05. Latest action (2025-06-05): Referred to the Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/3764', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/3764', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr3764.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3764ih/html/BILLS-119hr3764ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'death_penalty') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'death_penalty', 100, true,
      'yea_supports', 'Official title as introduced: "To amend the Controlled Substances Act to provide for punishment for the knowing distribution of fentanyl, if death results, and for other purposes." The introduced text in Sec. 2 adds Controlled Substances Act sec. 424, under which a person convicted of distributing, possessing with intent to distribute, or manufacturing fentanyl "shall, if death results, be punished" by death or imprisonment. This key keeps and uses the death penalty for the worst crimes, so a yea supports it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3764ih/html/BILLS-119hr3764ih.htm');
  END IF;
END $$;

-- H.R. 8940 · 119th · Federal Death Penalty Prohibition Act — death_penalty
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 8940'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 8940', 'Federal Death Penalty Prohibition Act',
      'Federal Death Penalty Prohibition Act', 'Bars the death penalty for any violation of federal law. Introduced 2026-05-20. Latest action (2026-05-20): Referred to the House Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/8940', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/8940', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr8940.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8940ih/html/BILLS-119hr8940ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'death_penalty') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'death_penalty', 100, true,
      'yea_opposes', 'Official title as introduced: "To prohibit the imposition of the death penalty for any violation of Federal law, and for other purposes." The introduced text in Sec. 2(a) says "no person may be sentenced to death or put to death" on or after enactment "for any violation of Federal law". This key keeps and uses the death penalty, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8940ih/html/BILLS-119hr8940ih.htm');
  END IF;
END $$;

-- S. 4608 · 119th · Federal Death Penalty Prohibition Act — death_penalty
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 4608'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 4608', 'Federal Death Penalty Prohibition Act',
      'Federal Death Penalty Prohibition Act', 'Bars the death penalty for any violation of federal law. Introduced 2026-05-20. Latest action (2026-05-20): Read twice and referred to the Committee on the Judiciary. (Sponsor introductory remarks on measure: CR S2417-2418; text: CR S2418).', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/4608', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/4608', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4608.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s4608is/html/BILLS-119s4608is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'death_penalty') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'death_penalty', 100, true,
      'yea_opposes', 'Official title as introduced: "A bill to prohibit the imposition of the death penalty for any violation of Federal law, and for other purposes." The introduced text in Sec. 2(a) says "no person may be sentenced to death or put to death" on or after enactment "for any violation of Federal law". This key keeps and uses the death penalty, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119s4608is/html/BILLS-119s4608is.htm');
  END IF;
END $$;

-- H.R. 1438 · 119th · Protecting America’s Agricultural Land from Foreign Harm Act of 2025 — foreign_farmland_ownership
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1438'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1438', 'Protecting America’s Agricultural Land from Foreign Harm Act of 2025',
      'Protecting America’s Agricultural Land from Foreign Harm Act of 2025', 'Directs the President to bar people tied to certain foreign governments from buying or leasing U.S. agricultural land. Introduced 2025-02-18. Latest action (2025-02-18): Referred to the Committee on Agriculture.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1438', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1438', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1438.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1438ih/html/BILLS-119hr1438ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'foreign_farmland_ownership') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'foreign_farmland_ownership', 100, true,
      'yea_supports', 'Official title as introduced: "To prohibit the purchase or lease of agricultural land in the United States by persons associated with certain foreign governments, and for other purposes." The introduced text directs the President to "take such actions as may be necessary to prohibit the purchase or lease" of agricultural land by covered persons associated with certain foreign governments. A yea limits foreign government and adversary-linked ownership of U.S. farmland.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1438ih/html/BILLS-119hr1438ih.htm');
  END IF;
END $$;

-- H.R. 4706 · 119th · Protecting Our Farms and Homes from China Act — foreign_farmland_ownership
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 4706'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 4706', 'Protecting Our Farms and Homes from China Act',
      'Protecting Our Farms and Homes from China Act', 'Makes it unlawful for certain foreign entities to acquire, lease or own U.S. agricultural land and bars them from buying certain homes. Introduced 2025-07-23. Latest action (2025-07-23): Referred to the Committee on Agriculture.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/4706', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/4706', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr4706.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4706ih/html/BILLS-119hr4706ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'foreign_farmland_ownership') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'foreign_farmland_ownership', 100, true,
      'yea_supports', 'Official title as introduced: "To prohibit the acquisition and ownership of agricultural land and residential real property by certain foreign entities, and for other purposes." The introduced text makes it "unlawful for a covered foreign entity" to acquire or lease an interest in United States agricultural land. A yea limits foreign government and adversary-linked ownership of U.S. farmland.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4706ih/html/BILLS-119hr4706ih.htm');
  END IF;
END $$;

-- H.R. 1920 · 119th · FARMLAND Act of 2025 — foreign_farmland_ownership
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1920'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1920', 'FARMLAND Act of 2025',
      'FARMLAND Act of 2025', 'Strengthens foreign farmland reporting and bars foreign persons from Farm Service Agency programs. Introduced 2025-03-06. Latest action (2025-03-28): Referred to the Subcommittee on Nutrition and Foreign Agriculture.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1920', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1920', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1920.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1920ih/html/BILLS-119hr1920ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'foreign_farmland_ownership') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'foreign_farmland_ownership', 100, true,
      'yea_supports', 'Official title as introduced: "To amend the Agricultural Foreign Investment Disclosure Act of 1978 to strengthen oversight over foreign investment in the United States agricultural industry, and for other purposes." The introduced text amends the Agricultural Foreign Investment Disclosure Act of 1978 to strengthen oversight, adds public disclosure of noncompliant persons, and adds a section on "Prohibition of participation in Farm Service Agency programs by foreign persons". A yea limits foreign government and adversary-linked ownership of U.S. farmland.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1920ih/html/BILLS-119hr1920ih.htm');
  END IF;
END $$;

-- S. 179 · 119th · FARM Act — foreign_farmland_ownership
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 179'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 179', 'FARM Act',
      'FARM Act', 'Adds the Agriculture Secretary to the foreign-investment review panel and adds review of foreign investments in agriculture. Introduced 2025-01-22. Latest action (2025-01-22): Read twice and referred to the Committee on Banking, Housing, and Urban Affairs.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/179', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/179', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s179.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s179is/html/BILLS-119s179is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'foreign_farmland_ownership') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'foreign_farmland_ownership', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to amend the Defense Production Act of 1950 to prevent harm and disruption to the United States agriculture industry by protecting against foreign influence over agriculture production and supply chains, and for other purposes." The introduced text in Sec. 2 adds the Secretary of Agriculture to the Committee on Foreign Investment in the United States and amends section 721(a)(4) of the Defense Production Act of 1950 to cover review of agriculture investments by foreign entities. A yea limits foreign government and adversary-linked ownership of U.S. farmland.', 'https://www.govinfo.gov/content/pkg/BILLS-119s179is/html/BILLS-119s179is.htm');
  END IF;
END $$;

-- H.R. 8707 · 119th · No Funds for Iran War Act — iran_hostilities
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 8707'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 8707', 'No Funds for Iran War Act',
      'No Funds for Iran War Act', 'Bars federal funds for military force against Iran through December 31, 2026 unless Congress declares war or authorizes it. Introduced 2026-05-07. Latest action (2026-05-07): Referred to the Committee on Foreign Affairs.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/8707', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/8707', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr8707.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8707ih/html/BILLS-119hr8707ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'iran_hostilities') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'iran_hostilities', 100, true,
      'yea_supports', 'Official title as introduced: "To prohibit the use of funds to use military force in or against Iran, and for other purposes." The introduced text in Sec. 2 says no funds "may be obligated or expended" through December 31, 2026 "for any use of military force in or against the Islamic Republic of Iran unless Congress has declared war on Iran" or enacted specific statutory authorization, with exceptions consistent with War Powers Resolution sec. 2(c). A yea requires Congress to authorize hostilities against Iran.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8707ih/html/BILLS-119hr8707ih.htm');
  END IF;
END $$;

-- S. 2087 · 119th · No War Against Iran Act — iran_hostilities
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2087'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 2087', 'No War Against Iran Act',
      'No War Against Iran Act', 'Bars funds for military force against Iran that Congress has not authorized. Introduced 2025-06-17. Latest action (2025-06-17): Read twice and referred to the Committee on Foreign Relations.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/2087', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/2087', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s2087.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s2087is/html/BILLS-119s2087is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'iran_hostilities') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'iran_hostilities', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to prohibit the use of funds for military force against Iran, and for other purposes." The introduced text in Sec. 2, "Prohibition of unauthorized military force in or against Iran," opens with findings that Congress has not declared war on Iran or enacted a specific authorization for force. A yea requires Congress to authorize hostilities against Iran.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2087is/html/BILLS-119s2087is.htm');
  END IF;
END $$;

-- H.R. 51 · 119th · Washington, D.C. Admission Act — dc_statehood
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 51'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 51', 'Washington, D.C. Admission Act',
      'Washington, D.C. Admission Act', 'Admits the State of Washington, D.C. into the Union. Introduced 2025-01-03. Latest action (2025-01-03): Referred to the Committee on Oversight and Government Reform.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/51', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/51', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr51.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr51ih/html/BILLS-119hr51ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'dc_statehood') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'dc_statehood', 100, true,
      'yea_supports', 'Official title as introduced: "To provide for the admission of the State of Washington, D.C. into the Union." The introduced text in Title I provides for "Admission into the Union" (Sec. 101) and "Elections of Senators and Representative" (Sec. 102). A yea makes Washington, D.C. the 51st state.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr51ih/html/BILLS-119hr51ih.htm');
  END IF;
END $$;

-- S. 51 · 119th · Washington, D.C. Admission Act — dc_statehood
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 51'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 51', 'Washington, D.C. Admission Act',
      'Washington, D.C. Admission Act', 'Admits the State of Washington, D.C. into the Union. Introduced 2025-01-09. Latest action (2025-01-09): Read twice and referred to the Committee on Homeland Security and Governmental Affairs.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/51', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/51', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s51.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s51is/html/BILLS-119s51is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'dc_statehood') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'dc_statehood', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to provide for the admission of the State of Washington, D.C. into the Union." The introduced text in Title I provides for "Admission into the Union" (Sec. 101) and "Elections of Senators and Representative" (Sec. 102). A yea makes Washington, D.C. the 51st state.', 'https://www.govinfo.gov/content/pkg/BILLS-119s51is/html/BILLS-119s51is.htm');
  END IF;
END $$;

-- H.R. 9634 · 119th · Voter Choice Act — ranked_choice_voting
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9634'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9634', 'Voter Choice Act',
      'Voter Choice Act', 'Sets up federal technical help and grants for States and local governments moving to ranked-choice voting. Introduced 2026-07-09. Latest action (2026-07-09): Referred to the House Committee on House Administration.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9634', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9634', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9634.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9634ih/html/BILLS-119hr9634ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'ranked_choice_voting') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'ranked_choice_voting', 100, true,
      'yea_supports', 'Official title as introduced: "To amend the Help America Vote Act of 2002 to support State and local governments making a transition to ranked choice voting." The introduced text in Sec. 2 adds Help America Vote Act sec. 511, a Ranked Choice Voting Program under which the Commission "provides technical assistance to State and local governments" making a transition to ranked choice voting and "awards grants". A yea lets states and cities use ranked-choice voting.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9634ih/html/BILLS-119hr9634ih.htm');
  END IF;
END $$;

-- H.R. 3040 · 119th · Preventing Ranked Choice Corruption Act — ranked_choice_voting
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3040'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 3040', 'Preventing Ranked Choice Corruption Act',
      'Preventing Ranked Choice Corruption Act', 'Prohibits ranked-choice voting in elections for Federal office. Introduced 2025-04-28. Latest action (2025-04-28): Referred to the House Committee on House Administration.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/3040', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/3040', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr3040.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3040ih/html/BILLS-119hr3040ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'ranked_choice_voting') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'ranked_choice_voting', 100, true,
      'yea_opposes', 'Official title as introduced: "To prohibit the use of ranked choice voting in elections for Federal office." The introduced text in Sec. 2, "Prohibiting ranked choice voting in Federal elections," adds a prohibition to Title III of the Help America Vote Act. This key lets states and cities use ranked-choice voting, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3040ih/html/BILLS-119hr3040ih.htm');
  END IF;
END $$;

-- H.R. 2561 · 119th · One Vote One Choice Act — ranked_choice_voting
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 2561'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 2561', 'One Vote One Choice Act',
      'One Vote One Choice Act', 'Prohibits States from using ranked-choice voting to carry out elections for Federal office. Introduced 2025-04-01. Latest action (2025-04-01): Referred to the House Committee on House Administration.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/2561', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/2561', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr2561.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2561ih/html/BILLS-119hr2561ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'ranked_choice_voting') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'ranked_choice_voting', 100, true,
      'yea_opposes', 'Official title as introduced: "To amend the Help America Vote Act of 2002 to prohibit States from using ranked choice voting to carry out an election for Federal office, and for other purposes." The introduced text in Sec. 2, "Prohibiting States from using ranked choice voting in Federal elections," adds sec. 305 to the Help America Vote Act. This key lets states and cities use ranked-choice voting, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2561ih/html/BILLS-119hr2561ih.htm');
  END IF;
END $$;

-- H.R. 10455 · 119th · Debt-Free College Act of 2026 — student_debt_college_access
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10455'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10455', 'Debt-Free College Act of 2026',
      'Debt-Free College Act of 2026', 'Creates State-Federal partnerships so students can attend in-State public colleges without debt. Introduced 2026-09-16. Latest action (2026-09-16): Referred to the House Committee on Education and Workforce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10455', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10455', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10455.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10455ih/html/BILLS-119hr10455ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'student_debt_college_access') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'student_debt_college_access', 100, true,
      'yea_supports', 'Official title as introduced: "To establish State-Federal partnerships to provide students the opportunity to attain higher education at in-State public institutions of higher education without debt, to provide Federal Pell Grant eligibility to DREAMer students, and for other purposes." The introduced text in Sec. 2 adds Higher Education Act Part J, "Debt-Free College Partnership," to increase investment in public higher education and give students the opportunity to attain it "without debt". A yea helps relieve student debt or widen access to college.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10455ih/html/BILLS-119hr10455ih.htm');
  END IF;
END $$;

-- S. 5403 · 119th · Debt-Free College Act of 2026 — student_debt_college_access
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5403'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5403', 'Debt-Free College Act of 2026',
      'Debt-Free College Act of 2026', 'Creates State-Federal partnerships so students can attend in-State public colleges without debt. Introduced 2026-09-15. Latest action (2026-09-15): Read twice and referred to the Committee on Health, Education, Labor, and Pensions.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5403', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5403', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5403.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5403is/html/BILLS-119s5403is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'student_debt_college_access') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'student_debt_college_access', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to establish State-Federal partnerships to provide students the opportunity to attain higher education at in-State public institutions of higher education without debt, to provide Federal Pell Grant eligibility to DREAMer students, and for other purposes." The introduced text in Sec. 2 adds Higher Education Act Part J, "Debt-Free College Partnership," to increase investment in public higher education and give students the opportunity to attain it "without debt". A yea helps relieve student debt or widen access to college.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5403is/html/BILLS-119s5403is.htm');
  END IF;
END $$;

-- H.R. 9414 · 119th · Pell Grant Preservation and Expansion Act of 2026 — student_debt_college_access
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9414'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9414', 'Pell Grant Preservation and Expansion Act of 2026',
      'Pell Grant Preservation and Expansion Act of 2026', 'Raises the maximum Federal Pell Grant to $10,000 for 2026-2027 and higher amounts in later years. Introduced 2026-06-23. Latest action (2026-06-23): Referred to the Committee on Education and Workforce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9414', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9414', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9414.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9414ih/html/BILLS-119hr9414ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'student_debt_college_access') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'student_debt_college_access', 100, true,
      'yea_supports', 'Official title as introduced: "To improve the structure of the Federal Pell Grant program, and for other purposes." The introduced text sets the total maximum Federal Pell Grant at $10,000 for award year 2026-2027 and $11,000 for 2027-2028, with later increases. A yea helps relieve student debt or widen access to college.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9414ih/html/BILLS-119hr9414ih.htm');
  END IF;
END $$;

-- S. 4859 · 119th · Pell Grant Preservation and Expansion Act of 2026 — student_debt_college_access
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 4859'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 4859', 'Pell Grant Preservation and Expansion Act of 2026',
      'Pell Grant Preservation and Expansion Act of 2026', 'Raises the maximum Federal Pell Grant to $10,000 for 2026-2027 and higher amounts in later years. Introduced 2026-06-23. Latest action (2026-06-23): Read twice and referred to the Committee on Health, Education, Labor, and Pensions.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/4859', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/4859', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4859.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s4859is/html/BILLS-119s4859is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'student_debt_college_access') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'student_debt_college_access', 100, true,
      'yea_supports', 'Official title as introduced: "A bill to improve the structure of the Federal Pell Grant program, and for other purposes." The introduced text sets the total maximum Federal Pell Grant at $10,000 for award year 2026-2027 and $11,000 for 2027-2028, with later increases. A yea helps relieve student debt or widen access to college.', 'https://www.govinfo.gov/content/pkg/BILLS-119s4859is/html/BILLS-119s4859is.htm');
  END IF;
END $$;

-- H.R. 4444 · 119th · Student Loan Bankruptcy Improvement Act of 2025 — student_debt_college_access
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 4444'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 4444', 'Student Loan Bankruptcy Improvement Act of 2025',
      'Student Loan Bankruptcy Improvement Act of 2025', 'Changes the bankruptcy test for discharging student loans by striking the word "undue" before "hardship." Introduced 2025-07-16. Latest action (2025-07-16): Referred to the House Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/4444', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/4444', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr4444.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4444ih/html/BILLS-119hr4444ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'student_debt_college_access') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'student_debt_college_access', 100, true,
      'yea_supports', 'Official title as introduced: "To provide a more equitable discharge standard for student loan borrowers." The introduced text in Sec. 3 amends 11 U.S.C. 523(a)(8) by striking "undue," and applies to cases begun before, on, and after enactment. A yea helps relieve student debt or widen access to college.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4444ih/html/BILLS-119hr4444ih.htm');
  END IF;
END $$;
