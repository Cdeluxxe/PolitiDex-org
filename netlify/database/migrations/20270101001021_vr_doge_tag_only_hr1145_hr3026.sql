-- ────────────────────────────────────────────────────────────────────────────
-- DOGE topic: H.R. 1145 and H.R. 3026 as measures, tag-only (data only)
-- ────────────────────────────────────────────────────────────────────────────
-- Replaces the DOGE migrations from PR #1587 (20270101001013 and 20270101001017),
-- which never reached main. No existing migration is edited here.
--
-- WHAT IT ADDS. Two introduced 119th House bills not yet in the Voting Record,
-- as vr_measures rows only: H.R. 1145 and H.R. 3026. No vr_measure_issues row is
-- written, so no side and no score is set here. Each bill gets the doge topic as a
-- tag-only entry in db/bill-topic-tags.json, which the bill pages read and scoring
-- never reads.
--
-- WHY TAG-ONLY. Read from each bill's introduced text on GovInfo (the only text
-- version on file, read 2026-12-11):
--   H.R. 1145  Sec. 2 makes the special Government employee managing DOGE liable
--              for claims against the Federal Government tied to DOGE activities.
--   H.R. 3026  Sec. 3 bars funds for DOGE employees working at CISA.
-- Neither creates, funds or writes DOGE into law, and neither defunds or ends DOGE.
--
-- WHAT IT DELETES. H.R. 3733 and H.R. 1321 are not on the DOGE topic: only their
-- short titles name DOGE, and their bodies never do. Production never had them,
-- because 001013 never merged. A preview database that applied an early version of
-- 001013 from #1587 may still hold them, so this removes exactly those two rows,
-- and only while they are still the untouched introduced bills (status
-- 'introduced', source Congress.gov). No other table is touched.
--
-- MERGE ORDER. This is migration 20270101001021. Netlify DB rejects a migration
-- that sorts behind one already applied. Main's highest is 001018; open PR #1602
-- uses 001019 and the key batch 11 rebuild uses 001020. Merge order: #1602, then
-- key batch 11 v2, then this PR.
--
-- Every measure here is only introduced: no roll call, no vr_positions and no
-- sponsorship rows are written, so no member score moves.
--
-- Idempotent: each insert selects its measure first and creates it only when
-- missing; a second run of the delete removes nothing.
--
-- pack-generation: derived — every row that lands or goes moves mappingVersion()
--   in netlify/lib/vr-pack.ts, so member packs built on the old mapping retire.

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

-- H.R. 3733 and H.R. 1321 · 119th · out of the DOGE topic (short titles only)
DELETE FROM vr_measures
 WHERE measure_type = 'bill'
   AND chamber = 'house'
   AND congress = 119
   AND number IN ('H.R. 3733', 'H.R. 1321')
   AND status = 'introduced'
   AND source_label = 'Congress.gov';
