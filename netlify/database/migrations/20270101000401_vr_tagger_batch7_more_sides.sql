-- ────────────────────────────────────────────────────────────────────────────
-- Tagger audit batch 7, part 2 — four more introduced bills (data only)
-- ────────────────────────────────────────────────────────────────────────────
-- Added after review, in a second file because 20270101000400 had already run.
--   * H.R. 2111 and S. 3922 (premium cigar exemptions): Opposes on tobacco_nicotine,
--     approved by Colt as the first Opposes on that topic.
--   * H.R. 1980 (State Strategic Stockpile Act): Supports on pandemic_preparedness.
--   * S. 1631 (Senate companion of H.R. 5646, same title and text): Opposes on
--     mifepristone and pro_choice, Supports on pro_life, the readings H.R. 5646 has.
-- The first key of each is primary (weight 100), any other is weight 60. Every
-- measure is only introduced: NO roll call, no vr_positions and no sponsorship rows,
-- so no member score moves. Each direction is read from the bill's official title,
-- CRS summary or introduced text (GovInfo BILLSTATUS, read 2026-12-08).
--
-- Idempotent: each block selects its measure first and creates it only when
-- missing; each mapping is guarded by NOT EXISTS.
--
-- pack-generation: derived — every row that lands moves mappingVersion() in
--   netlify/lib/vr-pack.ts, so member packs built on the old mapping retire.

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
