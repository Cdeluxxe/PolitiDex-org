-- ────────────────────────────────────────────────────────────────────────────
-- Tagger audit batch 6 — curated Opposes (and more Supports) readings (data only)
-- ────────────────────────────────────────────────────────────────────────────
-- WHAT IT ADDS. Batch 5 produced Supports only. Batch 6 looks for bills whose
-- official title or CRS summary works AGAINST a topic's stated goal, so topic
-- cards can show both sides. It adds:
--   * 43 introduced 119th bills and joint resolutions not yet on file (vr_measures
--     + vr_measure_issues rows). The first key of each is primary (weight 100),
--     any other is weight 60.
--   * three bills already on file (H.R. 5646, 6305, 7961), each getting a
--     weight-45 non-primary row on a second key.
-- Every measure here is only introduced: it has NO roll call, no vr_positions and
-- no sponsorship rows. No vr_positions, roll call or member vote is written, so no
-- member score moves.
--
-- THE SOURCE. Every direction is read from the bill's official title or CRS
-- summary in its GovInfo BILLSTATUS record, read 2026-12-06; source_url is the
-- GovInfo introduced text. The topic's scope line in alignment-tool.js and its
-- chip in issue-map.js were read before each direction was set.
--
-- LEFT OUT ON PURPOSE. Nothing with a roll call is added (the S.J.Res. 83
-- cartel_strikes rows would write 97 member votes and are held for review).
--
-- Idempotent: each new-measure block selects its measure first and creates it only
-- when missing; each mapping is guarded by NOT EXISTS.
--
-- pack-generation: derived — every row that lands moves mappingVersion() in
--   netlify/lib/vr-pack.ts, so member packs built on the old mapping retire.

-- H.R. 12 · 119th · Women’s Health Protection Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 12'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 12', 'Women’s Health Protection Act of 2025',
      'Women’s Health Protection Act of 2025', 'Would bar government limits on providing or getting abortion services.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/12', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/12', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr12.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr12ih/html/BILLS-119hr12ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'pro_choice') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'pro_choice', 100, true,
      'yea_supports', 'CRS summary: bars governments from restricting the provision of, or access to, abortion services.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr12ih/html/BILLS-119hr12ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'pro_life') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'pro_life', 60, false,
      'yea_opposes', 'CRS summary: bars governments from restricting the provision of, or access to, abortion services.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr12ih/html/BILLS-119hr12ih.htm');
  END IF;
END $$;

-- S. 2150 · 119th · Women’s Health Protection Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2150'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 2150', 'Women’s Health Protection Act of 2025',
      'Women’s Health Protection Act of 2025', 'Would bar government limits on providing or getting abortion services.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/2150', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/2150', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s2150.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s2150is/html/BILLS-119s2150is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'pro_choice') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'pro_choice', 100, true,
      'yea_supports', 'CRS summary: bars governments from restricting the provision of, or access to, abortion services.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2150is/html/BILLS-119s2150is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'pro_life') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'pro_life', 60, false,
      'yea_opposes', 'CRS summary: bars governments from restricting the provision of, or access to, abortion services.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2150is/html/BILLS-119s2150is.htm');
  END IF;
END $$;

-- H.R. 4611 · 119th · EACH Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 4611'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 4611', 'EACH Act of 2025',
      'EACH Act of 2025', 'Would ensure affordable abortion coverage and care.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/4611', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/4611', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr4611.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4611ih/html/BILLS-119hr4611ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'pro_choice') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'pro_choice', 100, true,
      'yea_supports', 'Official title: ensures affordable abortion coverage and care for every person.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4611ih/html/BILLS-119hr4611ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'pro_life') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'pro_life', 60, false,
      'yea_opposes', 'Official title: ensures affordable abortion coverage and care for every person.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4611ih/html/BILLS-119hr4611ih.htm');
  END IF;
END $$;

-- S. 2377 · 119th · EACH Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2377'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 2377', 'EACH Act of 2025',
      'EACH Act of 2025', 'Would ensure affordable abortion coverage and care.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/2377', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/2377', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s2377.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s2377is/html/BILLS-119s2377is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'pro_choice') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'pro_choice', 100, true,
      'yea_supports', 'Official title: ensures affordable abortion coverage and care for every person.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2377is/html/BILLS-119s2377is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'pro_life') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'pro_life', 60, false,
      'yea_opposes', 'Official title: ensures affordable abortion coverage and care for every person.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2377is/html/BILLS-119s2377is.htm');
  END IF;
END $$;

-- H.R. 1232 · 119th · National Right-to-Work Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1232'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1232', 'National Right-to-Work Act',
      'National Right-to-Work Act', 'Would bar making union membership or dues a condition of a job (right-to-work).', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1232', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1232', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1232.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1232ih/html/BILLS-119hr1232ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'union_rights') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'union_rights', 100, true,
      'yea_opposes', 'Official title: protects employees'' free choice to join or refrain from unions; the text strikes the union-security rules in the National Labor Relations Act (right-to-work).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1232ih/html/BILLS-119hr1232ih.htm');
  END IF;
END $$;

-- S. 533 · 119th · National Right-to-Work Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 533'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 533', 'National Right-to-Work Act',
      'National Right-to-Work Act', 'Would bar making union membership or dues a condition of a job (right-to-work).', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/533', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/533', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s533.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s533is/html/BILLS-119s533is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'union_rights') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'union_rights', 100, true,
      'yea_opposes', 'Official title: protects employees'' free choice to join or refrain from unions; the text strikes the union-security rules in the National Labor Relations Act (right-to-work).', 'https://www.govinfo.gov/content/pkg/BILLS-119s533is/html/BILLS-119s533is.htm');
  END IF;
END $$;

-- H.R. 6508 · 119th · NATO Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 6508'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 6508', 'NATO Act',
      'NATO Act', 'Would require the President to give notice that the U.S. is leaving NATO.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/6508', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/6508', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr6508.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6508ih/html/BILLS-119hr6508ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'nato_commitment') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'nato_commitment', 100, true,
      'yea_opposes', 'Official title: requires the President to give notice of denunciation of the North Atlantic Treaty to withdraw the United States from NATO.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6508ih/html/BILLS-119hr6508ih.htm');
  END IF;
END $$;

-- S. 2174 · 119th · NATO Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2174'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 2174', 'NATO Act',
      'NATO Act', 'Would require the President to give notice that the U.S. is leaving NATO.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/2174', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/2174', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s2174.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s2174is/html/BILLS-119s2174is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'nato_commitment') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'nato_commitment', 100, true,
      'yea_opposes', 'Official title: requires the President to give notice of denunciation of the North Atlantic Treaty to withdraw the United States from NATO.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2174is/html/BILLS-119s2174is.htm');
  END IF;
END $$;

-- H.J.Res. 218 · 119th · Proposing an amendment to the Constitution of the United States to abolish the electoral c
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'resolution' AND chamber = 'house' AND congress = 119 AND number = 'H.J.Res. 218'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('resolution', 119, 'house', 'H.J.Res. 218', 'Proposing an amendment to the Constitution of the United States to abolish the electoral college and to provide for the direct election of the President and Vice President of the United States.',
      'Proposing an amendment to the Constitution of the United States to abolish the electoral college and to provide for the direct election of the President and Vice President of the United States.', 'Would propose an amendment to end the Electoral College and elect the President directly.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-joint-resolution/218', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-joint-resolution/218', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hjres/BILLSTATUS-119hjres218.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres218ih/html/BILLS-119hjres218ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'electoral_college') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'electoral_college', 100, true,
      'yea_opposes', 'Official title: proposes a constitutional amendment to abolish the Electoral College and elect the President and Vice President directly.', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres218ih/html/BILLS-119hjres218ih.htm');
  END IF;
END $$;

-- S.J.Res. 218 · 119th · A joint resolution proposing an amendment to the Constitution of the United States to abol
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'resolution' AND chamber = 'senate' AND congress = 119 AND number = 'S.J.Res. 218'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('resolution', 119, 'senate', 'S.J.Res. 218', 'A joint resolution proposing an amendment to the Constitution of the United States to abolish the electoral college and to provide for the direct election of the President and Vice President of the United States.',
      'A joint resolution proposing an amendment to the Constitution of the United States to abolish the electoral college and to provide for the direct election of the President and Vice President of the United States.', 'Would propose an amendment to end the Electoral College and elect the President directly.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-joint-resolution/218', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-joint-resolution/218', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/sjres/BILLSTATUS-119sjres218.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119sjres218is/html/BILLS-119sjres218is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'electoral_college') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'electoral_college', 100, true,
      'yea_opposes', 'Official title: proposes a constitutional amendment to abolish the Electoral College and elect the President and Vice President directly.', 'https://www.govinfo.gov/content/pkg/BILLS-119sjres218is/html/BILLS-119sjres218is.htm');
  END IF;
END $$;

-- H.R. 564 · 119th · Repeal the TikTok Ban Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 564'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 564', 'Repeal the TikTok Ban Act',
      'Repeal the TikTok Ban Act', 'Would repeal the law that requires TikTok to be sold or banned.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/564', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/564', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr564.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr564ih/html/BILLS-119hr564ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'tiktok_ban') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'tiktok_ban', 100, true,
      'yea_opposes', 'CRS summary: repeals the ban on distributing or hosting foreign adversary controlled apps such as TikTok and cancels existing designations.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr564ih/html/BILLS-119hr564ih.htm');
  END IF;
END $$;

-- S. 153 · 119th · Repeal the TikTok Ban Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 153'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 153', 'Repeal the TikTok Ban Act',
      'Repeal the TikTok Ban Act', 'Would repeal the law that requires TikTok to be sold or banned.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/153', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/153', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s153.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s153is/html/BILLS-119s153is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'tiktok_ban') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'tiktok_ban', 100, true,
      'yea_opposes', 'CRS summary: repeals the ban on distributing or hosting foreign adversary controlled apps such as TikTok and cancels existing designations.', 'https://www.govinfo.gov/content/pkg/BILLS-119s153is/html/BILLS-119s153is.htm');
  END IF;
END $$;

-- H.R. 391 · 119th · Extend the TikTok Deadline Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 391'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 391', 'Extend the TikTok Deadline Act',
      'Extend the TikTok Deadline Act', 'Would give TikTok more time to be sold before the ban takes effect.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/391', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/391', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr391.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr391ih/html/BILLS-119hr391ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'tiktok_ban') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'tiktok_ban', 100, true,
      'yea_opposes', 'Official title: extends the deadline by which TikTok must be sold to avoid being banned.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr391ih/html/BILLS-119hr391ih.htm');
  END IF;
END $$;

-- S. 103 · 119th · Extend the TikTok Deadline Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 103'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 103', 'Extend the TikTok Deadline Act',
      'Extend the TikTok Deadline Act', 'Would give TikTok more time to be sold before the ban takes effect.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/103', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/103', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s103.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s103is/html/BILLS-119s103is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'tiktok_ban') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'tiktok_ban', 100, true,
      'yea_opposes', 'Official title: extends the deadline by which TikTok must be sold to avoid being banned.', 'https://www.govinfo.gov/content/pkg/BILLS-119s103is/html/BILLS-119s103is.htm');
  END IF;
END $$;

-- H.R. 503 · 119th · Qualified Immunity Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 503'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 503', 'Qualified Immunity Act of 2025',
      'Qualified Immunity Act of 2025', 'Would write qualified immunity for law enforcement officers into federal law.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/503', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/503', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr503.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr503ih/html/BILLS-119hr503ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'police_reform') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'police_reform', 100, true,
      'yea_opposes', 'CRS summary: provides statutory authority for qualified immunity for law enforcement officers in civil cases over constitutional violations.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr503ih/html/BILLS-119hr503ih.htm');
  END IF;
END $$;

-- S. 122 · 119th · Qualified Immunity Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 122'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 122', 'Qualified Immunity Act of 2025',
      'Qualified Immunity Act of 2025', 'Would write qualified immunity for law enforcement officers into federal law.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/122', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/122', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s122.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s122is/html/BILLS-119s122is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'police_reform') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'police_reform', 100, true,
      'yea_opposes', 'CRS summary: provides statutory authority for qualified immunity for law enforcement officers in civil cases over constitutional violations.', 'https://www.govinfo.gov/content/pkg/BILLS-119s122is/html/BILLS-119s122is.htm');
  END IF;
END $$;

-- H.R. 196 · 119th · Family and Small Business Taxpayer Protection Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 196'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 196', 'Family and Small Business Taxpayer Protection Act',
      'Family and Small Business Taxpayer Protection Act', 'Would take back unspent Inflation Reduction Act money given to the IRS.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/196', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/196', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr196.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr196ih/html/BILLS-119hr196ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'irs_funding') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'irs_funding', 100, true,
      'yea_opposes', 'CRS summary: rescinds unobligated Inflation Reduction Act funds for IRS enforcement, taxpayer services and a free e-filing task force.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr196ih/html/BILLS-119hr196ih.htm');
  END IF;
END $$;

-- S. 175 · 119th · A bill to rescind the unobligated balances of amounts appropriated for Internal Revenue Se
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 175'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 175', 'A bill to rescind the unobligated balances of amounts appropriated for Internal Revenue Service enhancements and use such funding for an External Revenue Service.',
      'A bill to rescind the unobligated balances of amounts appropriated for Internal Revenue Service enhancements and use such funding for an External Revenue Service.', 'Would take back unspent Inflation Reduction Act money given to the IRS.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/175', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/175', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s175.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s175is/html/BILLS-119s175is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'irs_funding') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'irs_funding', 100, true,
      'yea_opposes', 'CRS summary: rescinds unobligated Inflation Reduction Act funds for IRS enforcement, taxpayer services, operations and system modernization.', 'https://www.govinfo.gov/content/pkg/BILLS-119s175is/html/BILLS-119s175is.htm');
  END IF;
END $$;

-- H.R. 374 · 119th · DIRECT Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 374'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 374', 'DIRECT Act',
      'DIRECT Act', 'Would take back unspent IRS enforcement money and give it to CBP border agents.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/374', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/374', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr374.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr374ih/html/BILLS-119hr374ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'irs_funding') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'irs_funding', 100, true,
      'yea_opposes', 'CRS summary: rescinds unobligated Inflation Reduction Act funds for IRS enforcement and moves them to Customs and Border Protection for new border agents.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr374ih/html/BILLS-119hr374ih.htm');
  END IF;
END $$;

-- H.R. 25 · 119th · FairTax Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 25'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 25', 'FairTax Act of 2025',
      'FairTax Act of 2025', 'Would replace federal income and other taxes with a sales tax and end the IRS.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/25', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/25', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr25.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr25ih/html/BILLS-119hr25ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'irs_funding') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'irs_funding', 100, true,
      'yea_opposes', 'CRS summary: replaces federal income, payroll, estate and gift taxes with a federal sales tax and eliminates the Internal Revenue Service.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr25ih/html/BILLS-119hr25ih.htm');
  END IF;
END $$;

-- H.R. 2881 · 119th · COAST Anti-Drilling Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 2881'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 2881', 'COAST Anti-Drilling Act of 2025',
      'COAST Anti-Drilling Act of 2025', 'Would permanently ban offshore drilling off the Atlantic coast and the Straits of Florida.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/2881', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/2881', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr2881.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2881ih/html/BILLS-119hr2881ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_energy', 100, true,
      'yea_opposes', 'Official title: permanently prohibits offshore drilling on the outer Continental Shelf in the Mid-Atlantic, South Atlantic, North Atlantic and Straits of Florida planning areas.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2881ih/html/BILLS-119hr2881ih.htm');
  END IF;
END $$;

-- S. 1486 · 119th · COAST Anti-Drilling Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 1486'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 1486', 'COAST Anti-Drilling Act of 2025',
      'COAST Anti-Drilling Act of 2025', 'Would permanently ban offshore drilling off the Atlantic coast and the Straits of Florida.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/1486', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/1486', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s1486.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s1486is/html/BILLS-119s1486is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_energy', 100, true,
      'yea_opposes', 'Official title: permanently prohibits offshore drilling on the outer Continental Shelf in the Mid-Atlantic, South Atlantic, North Atlantic and Straits of Florida planning areas.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1486is/html/BILLS-119s1486is.htm');
  END IF;
END $$;

-- H.R. 2848 · 119th · Stop Arctic Ocean Drilling Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 2848'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 2848', 'Stop Arctic Ocean Drilling Act of 2025',
      'Stop Arctic Ocean Drilling Act of 2025', 'Would ban drilling in the Arctic Ocean.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/2848', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/2848', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr2848.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2848ih/html/BILLS-119hr2848ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_energy', 100, true,
      'yea_opposes', 'Official title: prohibits drilling in the Arctic Ocean.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2848ih/html/BILLS-119hr2848ih.htm');
  END IF;
END $$;

-- S. 1445 · 119th · Stop Arctic Ocean Drilling Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 1445'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 1445', 'Stop Arctic Ocean Drilling Act of 2025',
      'Stop Arctic Ocean Drilling Act of 2025', 'Would ban drilling in the Arctic Ocean.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/1445', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/1445', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s1445.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s1445is/html/BILLS-119s1445is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_energy', 100, true,
      'yea_opposes', 'Official title: prohibits drilling in the Arctic Ocean.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1445is/html/BILLS-119s1445is.htm');
  END IF;
END $$;

-- H.R. 6068 · 119th · PROTECT Florida Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 6068'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 6068', 'PROTECT Florida Act',
      'PROTECT Florida Act', 'Would pause offshore oil and gas leasing and exploration off Florida until 2032.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/6068', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/6068', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr6068.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6068ih/html/BILLS-119hr6068ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_energy', 100, true,
      'yea_opposes', 'Official title: puts a moratorium on oil and gas leasing and exploration off the coast of Florida until 2032.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6068ih/html/BILLS-119hr6068ih.htm');
  END IF;
END $$;

-- H.R. 718 · 119th · Public Lands in Public Hands Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 718'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 718', 'Public Lands in Public Hands Act',
      'Public Lands in Public Hands Act', 'Would bar the Interior and Agriculture Departments from transferring certain federal land.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/718', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/718', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr718.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr718ih/html/BILLS-119hr718ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'lands_keep_public') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_keep_public', 100, true,
      'yea_supports', 'Official title: prohibits the Secretaries of the Interior and Agriculture from transferring certain federal land.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr718ih/html/BILLS-119hr718ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'lands_local') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_local', 60, false,
      'yea_opposes', 'Official title: prohibits the Secretaries of the Interior and Agriculture from transferring certain federal land.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr718ih/html/BILLS-119hr718ih.htm');
  END IF;
END $$;

-- H.R. 7608 · 119th · Southeast Asian Deportation Relief Act of 2026
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7608'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 7608', 'Southeast Asian Deportation Relief Act of 2026',
      'Southeast Asian Deportation Relief Act of 2026', 'Would halt removal of certain nationals of Cambodia, Laos and Vietnam.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/7608', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/7608', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr7608.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7608ih/html/BILLS-119hr7608ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'deportations') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'deportations', 100, true,
      'yea_opposes', 'Official title: halts removal of certain nationals of Cambodia, Laos and Vietnam.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7608ih/html/BILLS-119hr7608ih.htm');
  END IF;
END $$;

-- H.R. 8605 · 119th · Honor Our Commitment Act of 2026
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 8605'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 8605', 'Honor Our Commitment Act of 2026',
      'Honor Our Commitment Act of 2026', 'Would halt removal of certain nationals of Vietnam.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/8605', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/8605', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr8605.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8605ih/html/BILLS-119hr8605ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'deportations') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'deportations', 100, true,
      'yea_opposes', 'Official title: halts removal of certain nationals of Vietnam.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8605ih/html/BILLS-119hr8605ih.htm');
  END IF;
END $$;

-- H.R. 2304 · 119th · Ensuring Access to Affordable and Quality Home Care for Seniors and People with Disabiliti
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 2304'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 2304', 'Ensuring Access to Affordable and Quality Home Care for Seniors and People with Disabilities Act',
      'Ensuring Access to Affordable and Quality Home Care for Seniors and People with Disabilities Act', 'Would keep the exemption from minimum wage and overtime for companionship services.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/2304', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/2304', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr2304.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2304ih/html/BILLS-119hr2304ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'minimum_wage') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'minimum_wage', 100, true,
      'yea_opposes', 'Official title: preserves the companionship services exemption from minimum wage and overtime pay under the Fair Labor Standards Act.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2304ih/html/BILLS-119hr2304ih.htm');
  END IF;
END $$;

-- H.R. 3499 · 119th · Outdoor Recreational Outfitting and Guiding Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3499'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 3499', 'Outdoor Recreational Outfitting and Guiding Act',
      'Outdoor Recreational Outfitting and Guiding Act', 'Would exempt certain outdoor outfitting and guiding workers from minimum wage and overtime rules.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/3499', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/3499', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr3499.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3499ih/html/BILLS-119hr3499ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'minimum_wage') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'minimum_wage', 100, true,
      'yea_opposes', 'Official title: exempts certain outdoor recreational outfitting and guiding employees from minimum wage and maximum hours requirements.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3499ih/html/BILLS-119hr3499ih.htm');
  END IF;
END $$;

-- S. 4838 · 119th · Outdoor Recreational Outfitting and Guiding Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 4838'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 4838', 'Outdoor Recreational Outfitting and Guiding Act',
      'Outdoor Recreational Outfitting and Guiding Act', 'Would exempt certain outdoor outfitting and guiding workers from minimum wage and overtime rules.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/4838', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/4838', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4838.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s4838is/html/BILLS-119s4838is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'minimum_wage') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'minimum_wage', 100, true,
      'yea_opposes', 'Official title: exempts certain outdoor recreational outfitting and guiding employees from minimum wage and maximum hours requirements.', 'https://www.govinfo.gov/content/pkg/BILLS-119s4838is/html/BILLS-119s4838is.htm');
  END IF;
END $$;

-- H.R. 2010 · 119th · NATO Edge Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 2010'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 2010', 'NATO Edge Act',
      'NATO Edge Act', 'Would stop the President from withdrawing the U.S. from NATO.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/2010', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/2010', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr2010.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2010ih/html/BILLS-119hr2010ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'nato_commitment') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'nato_commitment', 100, true,
      'yea_supports', 'Official title: prevents the President from withdrawing the United States from NATO.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2010ih/html/BILLS-119hr2010ih.htm');
  END IF;
END $$;

-- H.R. 10586 · 119th · NATO Shield Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10586'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10586', 'NATO Shield Act',
      'NATO Shield Act', 'Would end a NATO withdrawal after 30 days unless Congress approves it.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10586', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10586', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10586.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10586ih/html/BILLS-119hr10586ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'nato_commitment') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'nato_commitment', 100, true,
      'yea_supports', 'Official title: requires the President to consult Congress on leaving NATO and sets procedures to end a withdrawal; the text ends it after 30 days unless Congress approves.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10586ih/html/BILLS-119hr10586ih.htm');
  END IF;
END $$;

-- H.R. 3602 · 119th · Ending Qualified Immunity Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3602'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 3602', 'Ending Qualified Immunity Act',
      'Ending Qualified Immunity Act', 'Would end the qualified immunity defense in civil rights suits against officers.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/3602', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/3602', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr3602.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3602ih/html/BILLS-119hr3602ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'police_reform') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'police_reform', 100, true,
      'yea_supports', 'Official title: removes the qualified immunity defense in actions under section 1979 of the Revised Statutes.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3602ih/html/BILLS-119hr3602ih.htm');
  END IF;
END $$;

-- S. 1913 · 119th · Ending Qualified Immunity Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 1913'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 1913', 'Ending Qualified Immunity Act',
      'Ending Qualified Immunity Act', 'Would end the qualified immunity defense in civil rights suits against officers.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/1913', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/1913', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s1913.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s1913is/html/BILLS-119s1913is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'police_reform') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'police_reform', 100, true,
      'yea_supports', 'Official title: removes the qualified immunity defense in actions under section 1979 of the Revised Statutes.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1913is/html/BILLS-119s1913is.htm');
  END IF;
END $$;

-- H.R. 7046 · 119th · Qualified Immunity Abolition Act of 2026
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7046'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 7046', 'Qualified Immunity Abolition Act of 2026',
      'Qualified Immunity Abolition Act of 2026', 'Would end the qualified immunity defense in civil rights suits against officers.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/7046', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/7046', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr7046.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7046ih/html/BILLS-119hr7046ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'police_reform') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'police_reform', 100, true,
      'yea_supports', 'Official title: removes the qualified immunity defense in actions under section 1979 of the Revised Statutes.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7046ih/html/BILLS-119hr7046ih.htm');
  END IF;
END $$;

-- S. 3625 · 119th · Qualified Immunity Abolition Act of 2026
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 3625'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 3625', 'Qualified Immunity Abolition Act of 2026',
      'Qualified Immunity Abolition Act of 2026', 'Would end the qualified immunity defense in civil rights suits against officers.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/3625', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/3625', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s3625.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s3625is/html/BILLS-119s3625is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'police_reform') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'police_reform', 100, true,
      'yea_supports', 'Official title: removes the qualified immunity defense in actions under section 1979 of the Revised Statutes.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3625is/html/BILLS-119s3625is.htm');
  END IF;
END $$;

-- H.R. 9528 · 119th · People Over Poison Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9528'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9528', 'People Over Poison Act',
      'People Over Poison Act', 'Would protect state-law lawsuits over pesticide labels and packaging.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9528', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9528', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9528.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9528ih/html/BILLS-119hr9528ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'public_health_vs_chemical_liability') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'public_health_vs_chemical_liability', 100, true,
      'yea_supports', 'Official title: protects state-law tort claims related to the labeling or packaging of pesticides.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9528ih/html/BILLS-119hr9528ih.htm');
  END IF;
END $$;

-- H.R. 10144 · 119th · Pesticide Harm Accountability Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10144'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10144', 'Pesticide Harm Accountability Act',
      'Pesticide Harm Accountability Act', 'Would protect certain state-law pesticide injury claims from federal preemption.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10144', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10144', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10144.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10144ih/html/BILLS-119hr10144ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'public_health_vs_chemical_liability') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'public_health_vs_chemical_liability', 100, true,
      'yea_supports', 'Official title: protects certain state tort claims from federal preemption under the federal pesticide law.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10144ih/html/BILLS-119hr10144ih.htm');
  END IF;
END $$;

-- H.R. 9807 · 119th · Americans vs. Poisonous Pesticides Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9807'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9807', 'Americans vs. Poisonous Pesticides Act',
      'Americans vs. Poisonous Pesticides Act', 'Would stop federal law from blocking state claims that match pesticide misbranding rules.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9807', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9807', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9807.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9807ih/html/BILLS-119hr9807ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'public_health_vs_chemical_liability') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'public_health_vs_chemical_liability', 100, true,
      'yea_supports', 'Official title: prevents preemption of state law claims that are consistent with the misbranding standards of the federal pesticide law.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9807ih/html/BILLS-119hr9807ih.htm');
  END IF;
END $$;

-- S. 2324 · 119th · Pesticide Injury Accountability Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2324'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 2324', 'Pesticide Injury Accountability Act of 2025',
      'Pesticide Injury Accountability Act of 2025', 'Would let people sue over injuries caused by pesticides.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/2324', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/2324', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s2324.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s2324is/html/BILLS-119s2324is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'public_health_vs_chemical_liability') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'public_health_vs_chemical_liability', 100, true,
      'yea_supports', 'Official title: creates a private right of action for injuries caused by pesticides.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2324is/html/BILLS-119s2324is.htm');
  END IF;
END $$;

-- S. 1745 · 119th · Dismantling Ideological Policies for Semiconductors and Science Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 1745'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 1745', 'Dismantling Ideological Policies for Semiconductors and Science Act',
      'Dismantling Ideological Policies for Semiconductors and Science Act', 'Would repeal DEI requirements and positions in CHIPS and Science Act programs.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/1745', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/1745', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s1745.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s1745is/html/BILLS-119s1745is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'end_dei') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'end_dei', 100, true,
      'yea_supports', 'CRS summary: repeals diversity, equity and inclusion requirements and eliminates DEI positions in programs created by the CHIPS and Science Act.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1745is/html/BILLS-119s1745is.htm');
  END IF;
END $$;

-- H.J.Res. 81 · 119th · Authorizing the use of military force against certain Mexican cartels.
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'resolution' AND chamber = 'house' AND congress = 119 AND number = 'H.J.Res. 81'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('resolution', 119, 'house', 'H.J.Res. 81', 'Authorizing the use of military force against certain Mexican cartels.',
      'Authorizing the use of military force against certain Mexican cartels.', 'Would authorize military force against certain Mexican cartels.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-joint-resolution/81', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-joint-resolution/81', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hjres/BILLSTATUS-119hjres81.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres81ih/html/BILLS-119hjres81ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'cartel_strikes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'cartel_strikes', 100, true,
      'yea_supports', 'Official title: authorizes the use of military force against certain Mexican cartels.', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres81ih/html/BILLS-119hjres81ih.htm');
  END IF;
END $$;

-- H.R. 5646 · 119th — pro_choice (Opposes)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 5646'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 6: vr_measures H.R. 5646 (119th) not on file; pro_choice skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pro_choice') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'pro_choice', 45, false, 'yea_opposes',
       'Official title: requires HHS to approve a mifepristone safety plan identical to the June 2011 one; the text withdraws the current plan and bans importing the drug.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr5646ih/html/BILLS-119hr5646ih.htm');
  END IF;
END $$;

-- H.R. 5646 · 119th — pro_life (Supports)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 5646'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 6: vr_measures H.R. 5646 (119th) not on file; pro_life skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pro_life') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'pro_life', 45, false, 'yea_supports',
       'Official title: requires HHS to approve a mifepristone safety plan identical to the June 2011 one; the text withdraws the current plan and bans importing the drug.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr5646ih/html/BILLS-119hr5646ih.htm');
  END IF;
END $$;

-- H.R. 6305 · 119th — immig_legal (Supports)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 6305'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 6: vr_measures H.R. 6305 (119th) not on file; immig_legal skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'immig_legal') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'immig_legal', 45, false, 'yea_supports',
       'Official title: expands the availability of H-1B nonimmigrant visas.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr6305ih/html/BILLS-119hr6305ih.htm');
  END IF;
END $$;

-- H.R. 7961 · 119th — immig_legal (Supports)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7961'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 6: vr_measures H.R. 7961 (119th) not on file; immig_legal skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'immig_legal') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'immig_legal', 45, false, 'yea_supports',
       'Official title: exempts H-1B health care workers from the restriction in the Presidential Proclamation titled Restriction on Entry of Certain Nonimmigrant Workers.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr7961ih/html/BILLS-119hr7961ih.htm');
  END IF;
END $$;
