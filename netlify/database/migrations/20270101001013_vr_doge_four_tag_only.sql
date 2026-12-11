-- ────────────────────────────────────────────────────────────────────────────
-- DOGE topic: four waiting bills, tag-only (data only)
-- ────────────────────────────────────────────────────────────────────────────
-- WHAT IT ADDS. Four introduced 119th House bills not yet in the Voting Record,
-- as vr_measures rows only: H.R. 1145, H.R. 3026, H.R. 3733 and H.R. 1321.
-- No vr_measure_issues row is written, so no side and no score is set here.
-- Each bill gets the doge topic as a tag-only entry in db/bill-topic-tags.json,
-- which the bill pages read and scoring never reads.
--
-- WHY TAG-ONLY. Read from each bill's introduced text on GovInfo (the only text
-- version on file, read 2026-12-11):
--   H.R. 1145  Sec. 2 makes the special Government employee managing DOGE liable
--              for claims against the Federal Government tied to DOGE activities.
--   H.R. 3026  Sec. 3 bars funds for DOGE employees working at CISA.
--   H.R. 3733  Sec. 2 gives Members of Congress real-time access to federal award
--              data; the text does not name DOGE.
--   H.R. 1321  Sec. 2 adds financial disclosure for certain special Government
--              employees; the text does not name DOGE.
-- None creates, funds or writes DOGE into law, and none defunds or ends DOGE.
--
-- Every measure here is only introduced: no roll call, no vr_positions and no
-- sponsorship rows are written, so no member score moves.
--
-- Idempotent: each block selects its measure first and creates it only when
-- missing.
--
-- pack-generation: derived — every row that lands moves mappingVersion() in
--   netlify/lib/vr-pack.ts, so member packs built on the old mapping retire.

-- H.R. 1145 · 119th · Nobody Elected Elon Musk Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1145'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1145', 'Nobody Elected Elon Musk Act',
      'Nobody Elected Elon Musk Act', 'Would make the special Government employee managing the Department of Government Efficiency (DOGE) liable for claims against the Federal Government tied to DOGE activities.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1145', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1145', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1145.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1145ih/html/BILLS-119hr1145ih.htm'));
  END IF;
END $$;

-- H.R. 3026 · 119th · Protecting America's Cybersecurity Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3026'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 3026', 'Protecting America''s Cybersecurity Act',
      'Protecting America''s Cybersecurity Act', 'Would reinstate and limit the removal of Cybersecurity and Infrastructure Security Agency employees and bar funds for DOGE employees working at that agency.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/3026', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/3026', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr3026.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3026ih/html/BILLS-119hr3026ih.htm'));
  END IF;
END $$;

-- H.R. 3733 · 119th · Make DOGE Permanent Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3733'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 3733', 'Make DOGE Permanent Act',
      'Make DOGE Permanent Act', 'Would give Members of Congress real-time access to updated information on federal awards on the federal spending website.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/3733', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/3733', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr3733.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3733ih/html/BILLS-119hr3733ih.htm'));
  END IF;
END $$;

-- H.R. 1321 · 119th · Ending DOGE Conflicts Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1321'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1321', 'Ending DOGE Conflicts Act',
      'Ending DOGE Conflicts Act', 'Would extend financial disclosure requirements to certain special Government employees who own or run a company with a Federal contract.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1321', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1321', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1321.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1321ih/html/BILLS-119hr1321ih.htm'));
  END IF;
END $$;
