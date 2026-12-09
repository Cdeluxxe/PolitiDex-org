-- ────────────────────────────────────────────────────────────────────────────
-- Tagger audit batch 9 — the batch 8 close calls, and the new doge key (data only)
-- ────────────────────────────────────────────────────────────────────────────
-- WHAT IT ADDS. 11 introduced 119th bills not yet in the Voting Record
-- (vr_measures + vr_measure_issues rows): two Opposes and three Supports on the
-- new doge key (Department of Government Efficiency, a child of gov_waste in
-- ISSUE_MAP), three ai_regulation Supports (repeal or defund Executive Order
-- 14365), three Opposes
-- on H.R. 10974 (OBBBA border wall, detention and border funds) and two
-- dc_statehood Opposes (repeal of the D.C. Home Rule Act). The first key of each
-- is primary (weight 100), any other is weight 60.
-- It also adds 'doge' to dd_issue_keys, the same ON CONFLICT DO NOTHING insert
-- as 20261231000100_dd_issue_keys_remaining_vocabulary, so letters and district
-- board posts can use the new key.
-- Every measure here is only introduced: it has NO roll call, no vr_positions and
-- no sponsorship rows. No vr_positions, roll call or member vote is written, so no
-- member score moves.
--
-- THE SOURCE. Every direction is read from the bill's official title, CRS summary
-- or introduced text in its GovInfo BILLSTATUS record, read 2026-12-08; source_url
-- is the GovInfo introduced text. The topic's scope line in alignment-tool.js and
-- issue-scope.js was read before each direction was set.
--
-- Idempotent: each block selects its measure first and creates it only when
-- missing; each mapping is guarded by NOT EXISTS.
--
-- pack-generation: derived — every row that lands moves mappingVersion() in
--   netlify/lib/vr-pack.ts, so member packs built on the old mapping retire.

INSERT INTO "dd_issue_keys" ("issue_key") VALUES ('doge')
ON CONFLICT ("issue_key") DO NOTHING;

-- H.R. 2601 · 119th · Delete DOGE Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 2601'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 2601', 'Delete DOGE Act',
      'Delete DOGE Act', 'Would cut off and take back federal funds for the Department of Government Efficiency (DOGE) and its executive orders.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/2601', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/2601', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr2601.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2601ih/html/BILLS-119hr2601ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'doge') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'doge', 100, true,
      'yea_opposes', 'Introduced text: no Federal funds may be used for the United States DOGE Service, the DOGE Service Temporary Organization or DOGE teams, or to carry out Executive Orders 14158, 14210 and 14222, and unobligated funds for them are rescinded.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2601ih/html/BILLS-119hr2601ih.htm');
  END IF;
END $$;

-- H.R. 1535 · 119th · BAD DOGE Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1535'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1535', 'BAD DOGE Act',
      'BAD DOGE Act', 'Would cancel the executive order that set up the Department of Government Efficiency (DOGE).', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1535', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1535', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1535.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1535ih/html/BILLS-119hr1535ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'doge') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'doge', 100, true,
      'yea_opposes', 'CRS summary: provides that Executive Order 14158 (relating to establishing and implementing the President''s Department of Government Efficiency) shall have no force or effect.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1535ih/html/BILLS-119hr1535ih.htm');
  END IF;
END $$;

-- H.R. 1847 · 119th · To codify Executive Order 14158 relating to establishing and implementing the President's 
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1847'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1847', 'To codify Executive Order 14158 relating to establishing and implementing the President''s Department of Government Efficiency.',
      'To codify Executive Order 14158 relating to establishing and implementing the President''s Department of Government Efficiency.', 'Would write the executive order that set up the Department of Government Efficiency (DOGE) into law.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1847', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1847', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1847.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1847ih/html/BILLS-119hr1847ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'doge') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'doge', 100, true,
      'yea_supports', 'Introduced text: Executive Order 14158, relating to establishing and implementing the President''s Department of Government Efficiency, shall have the force and effect of law.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1847ih/html/BILLS-119hr1847ih.htm');
  END IF;
END $$;

-- H.R. 3072 · 119th · DOGE Codification Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3072'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 3072', 'DOGE Codification Act of 2025',
      'DOGE Codification Act of 2025', 'Would write the actions and savings of the Department of Government Efficiency (DOGE) into law.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/3072', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/3072', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr3072.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3072ih/html/BILLS-119hr3072ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'doge') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'doge', 100, true,
      'yea_supports', 'Introduced text: all rules, policies, guidance and procedures issued or carried out by the Department of Government Efficiency, and the savings it found, are authorized and shall have the full force and effect of law.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3072ih/html/BILLS-119hr3072ih.htm');
  END IF;
END $$;

-- H.R. 2006 · 119th · DOGE Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 2006'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 2006', 'DOGE Act',
      'DOGE Act', 'Would write the Department of Government Efficiency (DOGE) workforce executive order into law.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/2006', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/2006', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr2006.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2006ih/html/BILLS-119hr2006ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'doge') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'doge', 100, true,
      'yea_supports', 'Introduced text: Executive Order 14210, relating to implementing the President''s Department of Government Efficiency workforce optimization initiative, shall have the force and effect of law.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2006ih/html/BILLS-119hr2006ih.htm');
  END IF;
END $$;

-- S. 4216 · 119th · GUARDRAILS Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 4216'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 4216', 'GUARDRAILS Act',
      'GUARDRAILS Act', 'Would cancel the December 2025 executive order that challenges state AI laws.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/4216', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/4216', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4216.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s4216is/html/BILLS-119s4216is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'ai_regulation') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'ai_regulation', 100, true,
      'yea_supports', 'Introduced text: the Executive order "Ensuring a National Policy Framework for Artificial Intelligence," issued on December 11, 2025, shall have no force or effect, and no Federal funds may be used to carry it out. That order is Executive Order 14365, which sets up a Justice Department task force to challenge State AI laws (90 FR 58499, sec. 3).', 'https://www.govinfo.gov/content/pkg/BILLS-119s4216is/html/BILLS-119s4216is.htm');
  END IF;
END $$;

-- H.R. 8031 · 119th · GUARDRAILS Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 8031'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 8031', 'GUARDRAILS Act',
      'GUARDRAILS Act', 'Would cancel the December 2025 executive order that challenges state AI laws.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/8031', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/8031', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr8031.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8031ih/html/BILLS-119hr8031ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'ai_regulation') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'ai_regulation', 100, true,
      'yea_supports', 'Introduced text: the Executive order "Ensuring a National Policy Framework for Artificial Intelligence," issued on December 11, 2025, shall have no force or effect, and no Federal funds may be used to carry it out. That order is Executive Order 14365, which sets up a Justice Department task force to challenge State AI laws (90 FR 58499, sec. 3).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8031ih/html/BILLS-119hr8031ih.htm');
  END IF;
END $$;

-- S. 3557 · 119th · States' Right to Regulate AI Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 3557'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 3557', 'States'' Right to Regulate AI Act',
      'States'' Right to Regulate AI Act', 'Would bar federal funds for the December 2025 executive order that challenges state AI laws.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/3557', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/3557', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s3557.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s3557is/html/BILLS-119s3557is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'ai_regulation') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'ai_regulation', 100, true,
      'yea_supports', 'Introduced text: no Federal funds may be used to implement, administer or enforce the Executive order "Ensuring a National Policy Framework for Artificial Intelligence," issued on December 11, 2025 (Executive Order 14365, which sets up a Justice Department task force to challenge State AI laws; 90 FR 58499, sec. 3).', 'https://www.govinfo.gov/content/pkg/BILLS-119s3557is/html/BILLS-119s3557is.htm');
  END IF;
END $$;

-- H.R. 10974 · 119th · DHS Funding Accountability Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10974'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10974', 'DHS Funding Accountability Act',
      'DHS Funding Accountability Act', 'Would take back unspent border wall, border agent and immigration detention money from the 2025 reconciliation law.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10974', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10974', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10974.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10974ih/html/BILLS-119hr10974ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'border_wall') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'border_wall', 100, true,
      'yea_opposes', 'Introduced text: rescinds unobligated funds and repeals sec. 90001 of Public Law 119-21, which appropriates $46,550,000,000 for the border infrastructure and wall system (barriers, access roads and barrier technology).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10974ih/html/BILLS-119hr10974ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'deportations') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'deportations', 60, false,
      'yea_opposes', 'Introduced text: rescinds unobligated funds and repeals secs. 90003 and 100052 of Public Law 119-21, which fund ICE detention capacity and ICE immigration enforcement.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10974ih/html/BILLS-119hr10974ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'border_security') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'border_security', 60, false,
      'yea_opposes', 'Introduced text: rescinds unobligated funds and repeals secs. 90002 and 90004 of Public Law 119-21, which fund Border Patrol personnel, vehicles, facilities and border screening technology.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10974ih/html/BILLS-119hr10974ih.htm');
  END IF;
END $$;

-- S. 440 · 119th · BOWSER Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 440'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 440', 'BOWSER Act',
      'BOWSER Act', 'Would repeal the District of Columbia Home Rule Act, the law that set up D.C.''s elected local government.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/440', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/440', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s440.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s440is/html/BILLS-119s440is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'dc_statehood') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'dc_statehood', 100, true,
      'yea_opposes', 'Introduced text: the District of Columbia Home Rule Act (Public Law 93-198) is repealed, effective one year after enactment.', 'https://www.govinfo.gov/content/pkg/BILLS-119s440is/html/BILLS-119s440is.htm');
  END IF;
END $$;

-- H.R. 1089 · 119th · BOWSER Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1089'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1089', 'BOWSER Act',
      'BOWSER Act', 'Would repeal the District of Columbia Home Rule Act, the law that set up D.C.''s elected local government.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1089', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1089', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1089.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1089ih/html/BILLS-119hr1089ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'dc_statehood') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'dc_statehood', 100, true,
      'yea_opposes', 'Introduced text: the District of Columbia Home Rule Act (Public Law 93-198) is repealed, effective one year after enactment.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1089ih/html/BILLS-119hr1089ih.htm');
  END IF;
END $$;
