-- ────────────────────────────────────────────────────────────────────────────
-- Tagger audit batch 3 — curated Supports / Opposes readings (data only)
-- ────────────────────────────────────────────────────────────────────────────
-- WHAT IT ADDS. (1) vr_measures + vr_measure_issues rows for bills already on
-- the People's Mandate cards, whose topics sat under Neutral because only the
-- curated mapping can carry a direction; every topic each bill keeps (after the
-- batch-3 topic corrections) gets a row, so the bill page lists the same topics.
-- (2) One new vr_measure_issues row on each of five measures already on file
-- (usaid_foreign_aid on 118th H.R. 815 and H.R. 8035; cut_spending on 117th
-- H.R. 1319, H.R. 3684 and H.R. 4346). Those five measures have roll calls, so
-- member scores on usaid_foreign_aid and cut_spending move. The new bills get no
-- vr_positions, roll call or member vote.
--
-- THE SOURCE. Every direction is read from the bill's official title or CRS
-- summary in its GovInfo BILLSTATUS record, read 2026-12-06; source_url is the
-- GovInfo bill text. *_balance rows are stored but never shown as a side.
--
-- Idempotent: each block selects its measure first and creates it only when
-- missing; each mapping is guarded by NOT EXISTS.
--
-- pack-generation: derived — every row that lands moves mappingVersion() in
--   netlify/lib/vr-pack.ts, so member packs built on the old mapping retire.

-- H.J.Res. 10 · 119th · Proposing a balanced budget amendment to the Constitution of the United States.
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'resolution' AND chamber = 'house' AND congress = 119 AND number = 'H.J.Res. 10'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('resolution', 119, 'house', 'H.J.Res. 10', 'Proposing a balanced budget amendment to the Constitution of the United States.',
      'Proposing a balanced budget amendment to the Constitution of the United States.', 'Would amend the Constitution to bar federal outlays from exceeding receipts in a year unless three-fifths of Congress allows it.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-joint-resolution/10', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-joint-resolution/10', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hjres/BILLSTATUS-119hjres10.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres10ih/html/BILLS-119hjres10ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'cut_spending') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'cut_spending', 100, true,
      'yea_supports', 'CRS summary: bars total outlays from exceeding total receipts in a year unless three-fifths of each chamber votes to allow it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres10ih/html/BILLS-119hjres10ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'gov_balance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_balance', 60, false,
      'yea_supports', 'Balance key (stored, never shown as a side): the amendment requires a balanced budget.', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres10ih/html/BILLS-119hjres10ih.htm');
  END IF;
END $$;

-- H.J.Res. 17 · 119th · Proposing a balanced budget amendment to the Constitution of the United States.
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'resolution' AND chamber = 'house' AND congress = 119 AND number = 'H.J.Res. 17'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('resolution', 119, 'house', 'H.J.Res. 17', 'Proposing a balanced budget amendment to the Constitution of the United States.',
      'Proposing a balanced budget amendment to the Constitution of the United States.', 'Would amend the Constitution to bar federal outlays from exceeding receipts in a year unless two-thirds of Congress allows it.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-joint-resolution/17', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-joint-resolution/17', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hjres/BILLSTATUS-119hjres17.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres17ih/html/BILLS-119hjres17ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'cut_spending') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'cut_spending', 100, true,
      'yea_supports', 'CRS summary: bars total outlays from exceeding total receipts unless two-thirds of each chamber votes to allow it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres17ih/html/BILLS-119hjres17ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'gov_balance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_balance', 60, false,
      'yea_supports', 'Balance key (stored, never shown as a side): the amendment requires a balanced budget.', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres17ih/html/BILLS-119hjres17ih.htm');
  END IF;
END $$;

-- H.J.Res. 139 · 119th · Proposing an amendment to the Constitution of the United States requiring a balanced budge
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'resolution' AND chamber = 'house' AND congress = 119 AND number = 'H.J.Res. 139'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('resolution', 119, 'house', 'H.J.Res. 139', 'Proposing an amendment to the Constitution of the United States requiring a balanced budget for the Federal Government.',
      'Proposing an amendment to the Constitution of the United States requiring a balanced budget for the Federal Government.', 'Would amend the Constitution to cap yearly federal spending at the average receipts of the three prior years.', 'failed',
      'https://www.congress.gov/bill/119th-congress/house-joint-resolution/139', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-joint-resolution/139', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hjres/BILLSTATUS-119hjres139.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres139rh/html/BILLS-119hjres139rh.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'cut_spending') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'cut_spending', 100, true,
      'yea_supports', 'CRS summary: caps yearly federal spending at the average of the three prior years'' receipts.', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres139rh/html/BILLS-119hjres139rh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'gov_balance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_balance', 60, false,
      'yea_supports', 'Balance key (stored, never shown as a side): the amendment requires a balanced budget.', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres139rh/html/BILLS-119hjres139rh.htm');
  END IF;
END $$;

-- S.J.Res. 97 · 119th · A joint resolution proposing a balanced budget amendment to the Constitution of the United
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'resolution' AND chamber = 'senate' AND congress = 119 AND number = 'S.J.Res. 97'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('resolution', 119, 'senate', 'S.J.Res. 97', 'A joint resolution proposing a balanced budget amendment to the Constitution of the United States.',
      'A joint resolution proposing a balanced budget amendment to the Constitution of the United States.', 'Would amend the Constitution to require balanced federal spending and receipts within 10 years of ratification.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-joint-resolution/97', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-joint-resolution/97', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/sjres/BILLSTATUS-119sjres97.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119sjres97is/html/BILLS-119sjres97is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'cut_spending') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'cut_spending', 100, true,
      'yea_supports', 'CRS summary: requires federal expenditures and receipts to be balanced within 10 years of ratification.', 'https://www.govinfo.gov/content/pkg/BILLS-119sjres97is/html/BILLS-119sjres97is.htm');
  END IF;
END $$;

-- S. 45 · 119th · Balanced Budget Accountability Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 45'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 45', 'Balanced Budget Accountability Act',
      'Balanced Budget Accountability Act', 'Would withhold pay from Members of Congress in a chamber that has not adopted a balanced budget resolution.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/45', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/45', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s45.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s45is/html/BILLS-119s45is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'cut_spending') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'cut_spending', 100, true,
      'yea_supports', 'CRS summary: withholds Members'' pay unless their chamber adopts a budget where outlays do not exceed receipts.', 'https://www.govinfo.gov/content/pkg/BILLS-119s45is/html/BILLS-119s45is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'gov_balance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_balance', 60, false,
      'yea_supports', 'Balance key (stored, never shown as a side): the bill pushes Congress to adopt a balanced budget.', 'https://www.govinfo.gov/content/pkg/BILLS-119s45is/html/BILLS-119s45is.htm');
  END IF;
END $$;

-- H.J.Res. 121 · 119th · Proposing an amendment to the Constitution of the United States relating to contributions 
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'resolution' AND chamber = 'house' AND congress = 119 AND number = 'H.J.Res. 121'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('resolution', 119, 'house', 'H.J.Res. 121', 'Proposing an amendment to the Constitution of the United States relating to contributions and expenditures intended to affect elections.',
      'Proposing an amendment to the Constitution of the United States relating to contributions and expenditures intended to affect elections.', 'Would amend the Constitution to let Congress and the states limit raising and spending money to influence elections.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-joint-resolution/121', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-joint-resolution/121', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hjres/BILLSTATUS-119hjres121.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres121ih/html/BILLS-119hjres121ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'campaign_finance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'campaign_finance', 100, true,
      'yea_supports', 'CRS summary: lets Congress and the states set reasonable limits on raising and spending money to influence elections.', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres121ih/html/BILLS-119hjres121ih.htm');
  END IF;
END $$;

-- H.J.Res. 122 · 119th · Proposing an amendment to the Constitution of the United States relating to the authority 
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'resolution' AND chamber = 'house' AND congress = 119 AND number = 'H.J.Res. 122'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('resolution', 119, 'house', 'H.J.Res. 122', 'Proposing an amendment to the Constitution of the United States relating to the authority of Congress and the States to regulate contributions and expenditures intended to affect elections and to enact public financing systems for political campaigns.',
      'Proposing an amendment to the Constitution of the United States relating to the authority of Congress and the States to regulate contributions and expenditures intended to affect elections and to enact public financing systems for political campaigns.', 'Would amend the Constitution to let Congress and the states limit election money and set up public campaign financing.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-joint-resolution/122', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-joint-resolution/122', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hjres/BILLSTATUS-119hjres122.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres122ih/html/BILLS-119hjres122ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'campaign_finance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'campaign_finance', 100, true,
      'yea_supports', 'CRS summary: lets Congress and the states limit election spending and set up public campaign financing.', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres122ih/html/BILLS-119hjres122ih.htm');
  END IF;
END $$;

-- S.J.Res. 43 · 119th · A joint resolution proposing an amendment to the Constitution of the United States relatin
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'resolution' AND chamber = 'senate' AND congress = 119 AND number = 'S.J.Res. 43'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('resolution', 119, 'senate', 'S.J.Res. 43', 'A joint resolution proposing an amendment to the Constitution of the United States relating to contributions and expenditures intended to affect elections.',
      'A joint resolution proposing an amendment to the Constitution of the United States relating to contributions and expenditures intended to affect elections.', 'Would amend the Constitution to let Congress and the states limit raising and spending money to influence elections.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-joint-resolution/43', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-joint-resolution/43', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/sjres/BILLSTATUS-119sjres43.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119sjres43is/html/BILLS-119sjres43is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'campaign_finance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'campaign_finance', 100, true,
      'yea_supports', 'CRS summary: lets Congress and the states set reasonable limits on raising and spending money to influence elections.', 'https://www.govinfo.gov/content/pkg/BILLS-119sjres43is/html/BILLS-119sjres43is.htm');
  END IF;
END $$;

-- H.J.Res. 5 · 119th · Proposing an amendment to the Constitution of the United States to limit the number of ter
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'resolution' AND chamber = 'house' AND congress = 119 AND number = 'H.J.Res. 5'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('resolution', 119, 'house', 'H.J.Res. 5', 'Proposing an amendment to the Constitution of the United States to limit the number of terms an individual may serve as a Member of Congress.',
      'Proposing an amendment to the Constitution of the United States to limit the number of terms an individual may serve as a Member of Congress.', 'Would amend the Constitution to limit House members to six two-year terms and senators to two six-year terms.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-joint-resolution/5', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-joint-resolution/5', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hjres/BILLSTATUS-119hjres5.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres5ih/html/BILLS-119hjres5ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'term_limits') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'term_limits', 100, true,
      'yea_supports', 'CRS summary: limits House members to six two-year terms and senators to two six-year terms.', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres5ih/html/BILLS-119hjres5ih.htm');
  END IF;
END $$;

-- H.J.Res. 12 · 119th · Proposing an amendment to the Constitution of the United States to limit the number of ter
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'resolution' AND chamber = 'house' AND congress = 119 AND number = 'H.J.Res. 12'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('resolution', 119, 'house', 'H.J.Res. 12', 'Proposing an amendment to the Constitution of the United States to limit the number of terms that a Member of Congress may serve.',
      'Proposing an amendment to the Constitution of the United States to limit the number of terms that a Member of Congress may serve.', 'Would amend the Constitution to limit senators to two terms and House members to three terms.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-joint-resolution/12', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-joint-resolution/12', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hjres/BILLSTATUS-119hjres12.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres12ih/html/BILLS-119hjres12ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'term_limits') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'term_limits', 100, true,
      'yea_supports', 'CRS summary: limits senators to two terms and House members to three terms.', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres12ih/html/BILLS-119hjres12ih.htm');
  END IF;
END $$;

-- S.J.Res. 1 · 119th · A joint resolution proposing an amendment to the Constitution of the United States relativ
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'resolution' AND chamber = 'senate' AND congress = 119 AND number = 'S.J.Res. 1'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('resolution', 119, 'senate', 'S.J.Res. 1', 'A joint resolution proposing an amendment to the Constitution of the United States relative to limiting the number of terms that a Member of Congress may serve.',
      'A joint resolution proposing an amendment to the Constitution of the United States relative to limiting the number of terms that a Member of Congress may serve.', 'Would amend the Constitution to limit senators to two terms and House members to three terms.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-joint-resolution/1', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-joint-resolution/1', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/sjres/BILLSTATUS-119sjres1.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119sjres1is/html/BILLS-119sjres1is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'term_limits') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'term_limits', 100, true,
      'yea_supports', 'CRS summary: limits senators to two terms and House members to three terms.', 'https://www.govinfo.gov/content/pkg/BILLS-119sjres1is/html/BILLS-119sjres1is.htm');
  END IF;
END $$;

-- H.R. 2743 · 119th · Raise the Wage Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 2743'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 2743', 'Raise the Wage Act of 2025',
      'Raise the Wage Act of 2025', 'Would increase the federal minimum wage.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/2743', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/2743', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr2743.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2743ih/html/BILLS-119hr2743ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'minimum_wage') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'minimum_wage', 100, true,
      'yea_supports', 'Official title: "to provide for increases in the Federal minimum wage."', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2743ih/html/BILLS-119hr2743ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'econ_workers') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'econ_workers', 60, false,
      'yea_supports', 'Official title: "to provide for increases in the Federal minimum wage."', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2743ih/html/BILLS-119hr2743ih.htm');
  END IF;
END $$;

-- S. 1332 · 119th · Raise the Wage Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 1332'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 1332', 'Raise the Wage Act of 2025',
      'Raise the Wage Act of 2025', 'Would increase the federal minimum wage.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/1332', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/1332', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s1332.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s1332is/html/BILLS-119s1332is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'minimum_wage') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'minimum_wage', 100, true,
      'yea_supports', 'Official title: "to provide for increases in the Federal minimum wage."', 'https://www.govinfo.gov/content/pkg/BILLS-119s1332is/html/BILLS-119s1332is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'econ_workers') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'econ_workers', 60, false,
      'yea_supports', 'Official title: "to provide for increases in the Federal minimum wage."', 'https://www.govinfo.gov/content/pkg/BILLS-119s1332is/html/BILLS-119s1332is.htm');
  END IF;
END $$;

-- H.R. 3554 · 119th · Close the Revolving Door Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3554'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 3554', 'Close the Revolving Door Act of 2025',
      'Close the Revolving Door Act of 2025', 'Would add tighter controls and limits on revolving-door lobbying.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/3554', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/3554', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr3554.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3554ih/html/BILLS-119hr3554ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'lobbying_revolving_door') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'lobbying_revolving_door', 100, true,
      'yea_supports', 'Official title: "to provide greater controls and restrictions on revolving door lobbying."', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3554ih/html/BILLS-119hr3554ih.htm');
  END IF;
END $$;

-- S. 1850 · 119th · Close the Revolving Door Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 1850'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 1850', 'Close the Revolving Door Act of 2025',
      'Close the Revolving Door Act of 2025', 'Would add tighter controls and limits on revolving-door lobbying.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/1850', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/1850', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s1850.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s1850is/html/BILLS-119s1850is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'lobbying_revolving_door') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'lobbying_revolving_door', 100, true,
      'yea_supports', 'Official title: "to provide greater controls and restrictions on revolving door lobbying."', 'https://www.govinfo.gov/content/pkg/BILLS-119s1850is/html/BILLS-119s1850is.htm');
  END IF;
END $$;

-- H.R. 3513 · 119th · Supreme Court Ethics, Recusal, and Transparency Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3513'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 3513', 'Supreme Court Ethics, Recusal, and Transparency Act of 2025',
      'Supreme Court Ethics, Recusal, and Transparency Act of 2025', 'Would require the Supreme Court to adopt a code of conduct and stricter gift and income disclosure rules for justices.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/3513', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/3513', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr3513.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3513ih/html/BILLS-119hr3513ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'scotus_ethics') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'scotus_ethics', 100, true,
      'yea_supports', 'CRS summary: requires the Supreme Court to adopt a code of conduct, misconduct complaint procedures and gift and income disclosure rules.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3513ih/html/BILLS-119hr3513ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'scotus_reform') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'scotus_reform', 60, false,
      'yea_supports', 'CRS summary: requires the Supreme Court to adopt a code of conduct, misconduct complaint procedures and gift and income disclosure rules.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3513ih/html/BILLS-119hr3513ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 60, false,
      'yea_supports', 'CRS summary: requires the Supreme Court to adopt a code of conduct, misconduct complaint procedures and gift and income disclosure rules.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3513ih/html/BILLS-119hr3513ih.htm');
  END IF;
END $$;

-- H.R. 7692 · 119th · Supreme Court Ethics and Investigations Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7692'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 7692', 'Supreme Court Ethics and Investigations Act',
      'Supreme Court Ethics and Investigations Act', 'Would create an Office of Ethics Counsel and an Office of Investigative Counsel within the Supreme Court.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/7692', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/7692', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr7692.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7692ih/html/BILLS-119hr7692ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'scotus_ethics') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'scotus_ethics', 100, true,
      'yea_supports', 'Official title: "to establish an Office of Ethics Counsel and an Office of Investigative Counsel within the Supreme Court."', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7692ih/html/BILLS-119hr7692ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'scotus_reform') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'scotus_reform', 60, false,
      'yea_supports', 'Official title: "to establish an Office of Ethics Counsel and an Office of Investigative Counsel within the Supreme Court."', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7692ih/html/BILLS-119hr7692ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 60, false,
      'yea_supports', 'Official title: "to establish an Office of Ethics Counsel and an Office of Investigative Counsel within the Supreme Court."', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7692ih/html/BILLS-119hr7692ih.htm');
  END IF;
END $$;

-- S. 5121 · 119th · Supreme Court Ethics Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5121'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5121', 'Supreme Court Ethics Act',
      'Supreme Court Ethics Act', 'Would set a code of conduct for federal justices and judges and require them to disclose recusals.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5121', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5121', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5121.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5121is/html/BILLS-119s5121is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'scotus_ethics') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'scotus_ethics', 100, true,
      'yea_supports', 'Official title: "to provide for a code of conduct for justices and judges… establish an Ethics Investigations Counsel, and require disclosure of recusals."', 'https://www.govinfo.gov/content/pkg/BILLS-119s5121is/html/BILLS-119s5121is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'scotus_reform') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'scotus_reform', 60, false,
      'yea_supports', 'Official title: "to provide for a code of conduct for justices and judges… establish an Ethics Investigations Counsel, and require disclosure of recusals."', 'https://www.govinfo.gov/content/pkg/BILLS-119s5121is/html/BILLS-119s5121is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 60, false,
      'yea_supports', 'Official title: "to provide for a code of conduct for justices and judges… establish an Ethics Investigations Counsel, and require disclosure of recusals."', 'https://www.govinfo.gov/content/pkg/BILLS-119s5121is/html/BILLS-119s5121is.htm');
  END IF;
END $$;

-- H.R. 2352 · 119th · Abolish Super PACs Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 2352'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 2352', 'Abolish Super PACs Act',
      'Abolish Super PACs Act', 'Would place limits on contributions to super PACs that make independent expenditures.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/2352', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/2352', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr2352.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2352ih/html/BILLS-119hr2352ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'campaign_finance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'campaign_finance', 100, true,
      'yea_supports', 'Official title: "to place reasonable limits on contributions to Super PACs which make independent expenditures."', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2352ih/html/BILLS-119hr2352ih.htm');
  END IF;
END $$;

-- S. 4602 · 119th · Abolish Super PACs Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 4602'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 4602', 'Abolish Super PACs Act',
      'Abolish Super PACs Act', 'Would place limits on contributions to super PACs that make independent expenditures.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/4602', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/4602', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4602.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s4602is/html/BILLS-119s4602is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'campaign_finance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'campaign_finance', 100, true,
      'yea_supports', 'Official title: "to place reasonable limits on contributions to super PACs which make independent expenditures."', 'https://www.govinfo.gov/content/pkg/BILLS-119s4602is/html/BILLS-119s4602is.htm');
  END IF;
END $$;

-- H.R. 5238 · 119th · Stop Super PAC-Candidate Coordination Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 5238'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 5238', 'Stop Super PAC-Candidate Coordination Act',
      'Stop Super PAC-Candidate Coordination Act', 'Would treat spending coordinated with a candidate as a campaign contribution and penalize breaking the limits.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/5238', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/5238', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr5238.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5238ih/html/BILLS-119hr5238ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'campaign_finance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'campaign_finance', 100, true,
      'yea_supports', 'CRS summary: treats coordinated expenditures as campaign contributions and sets penalties for breaking the contribution limits.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5238ih/html/BILLS-119hr5238ih.htm');
  END IF;
END $$;

-- S. 128 · 119th · SAVE Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 128'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 128', 'SAVE Act',
      'SAVE Act', 'Would require documentary proof of U.S. citizenship to register to vote in federal elections.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/128', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/128', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s128.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s128is/html/BILLS-119s128is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'voting_access') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'voting_access', 100, true,
      'yea_opposes', 'CRS summary: states may not register anyone to vote without documentary proof of citizenship; same reading the record gives H.R. 22.', 'https://www.govinfo.gov/content/pkg/BILLS-119s128is/html/BILLS-119s128is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'proof_of_citizenship') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'proof_of_citizenship', 60, false,
      'yea_supports', 'CRS summary: requires documentary proof of U.S. citizenship to register to vote in federal elections.', 'https://www.govinfo.gov/content/pkg/BILLS-119s128is/html/BILLS-119s128is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'election_security') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'election_security', 60, false,
      'yea_supports', 'CRS summary: states must verify citizenship on an ongoing basis and remove noncitizens from voter lists.', 'https://www.govinfo.gov/content/pkg/BILLS-119s128is/html/BILLS-119s128is.htm');
  END IF;
END $$;

-- S. 3752 · 119th · SAVE America Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 3752'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 3752', 'SAVE America Act',
      'SAVE America Act', 'Would require proof of U.S. citizenship to register and photo ID to vote in federal elections, including by absentee ballot.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/3752', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/3752', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s3752.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s3752is/html/BILLS-119s3752is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'voting_access') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'voting_access', 100, true,
      'yea_opposes', 'CRS summary: adds proof of citizenship to register and photo ID to vote; same reading the record gives H.R. 22.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3752is/html/BILLS-119s3752is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'proof_of_citizenship') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'proof_of_citizenship', 60, false,
      'yea_supports', 'CRS summary: requires documentary proof of U.S. citizenship to register to vote.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3752is/html/BILLS-119s3752is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'voter_id') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'voter_id', 60, false,
      'yea_supports', 'CRS summary: voters in federal elections must present an eligible photo ID.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3752is/html/BILLS-119s3752is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'mail_voting') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'mail_voting', 60, false,
      'yea_opposes', 'CRS summary: absentee voters must send a copy of their ID with both the ballot request and the ballot.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3752is/html/BILLS-119s3752is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'election_security') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'election_security', 60, false,
      'yea_supports', 'CRS summary: states must verify citizenship on an ongoing basis and remove noncitizens from voter lists.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3752is/html/BILLS-119s3752is.htm');
  END IF;
END $$;

-- H.R. 11143 · 119th · Voter ID Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 11143'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 11143', 'Voter ID Act',
      'Voter ID Act', 'Would require voters to show identification to cast a ballot in federal elections.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/11143', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/11143', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr11143.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11143ih/html/BILLS-119hr11143ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'voting_access') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'voting_access', 100, true,
      'yea_opposes', 'Official title: requires "identification as a condition of casting a ballot"; same reading the record gives H.R. 22''s ID rules.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11143ih/html/BILLS-119hr11143ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'voter_id') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'voter_id', 60, false,
      'yea_supports', 'Official title: "to require the provision of identification as a condition of casting a ballot in an election for Federal office."', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11143ih/html/BILLS-119hr11143ih.htm');
  END IF;
END $$;

-- S. 5022 · 119th · Cannabis Administration and Opportunity Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5022'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5022', 'Cannabis Administration and Opportunity Act',
      'Cannabis Administration and Opportunity Act', 'Would decriminalize and deschedule cannabis and provide for expunging certain cannabis offenses.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5022', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5022', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5022.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5022is/html/BILLS-119s5022is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'cannabis_reform') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'cannabis_reform', 100, true,
      'yea_supports', 'Official title: "to decriminalize and deschedule cannabis… and to provide for expungement of certain cannabis offenses."', 'https://www.govinfo.gov/content/pkg/BILLS-119s5022is/html/BILLS-119s5022is.htm');
  END IF;
END $$;

-- H.R. 5068 · 119th · MORE Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 5068'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 5068', 'MORE Act',
      'MORE Act', 'Would decriminalize and deschedule cannabis and provide for expunging certain cannabis offenses.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/5068', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/5068', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr5068.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5068ih/html/BILLS-119hr5068ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'cannabis_reform') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'cannabis_reform', 100, true,
      'yea_supports', 'CRS summary: removes marijuana from the scheduled substances list and ends criminal penalties for it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5068ih/html/BILLS-119hr5068ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'justice_reform') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'justice_reform', 60, false,
      'yea_supports', 'CRS summary: sets up a process to expunge federal cannabis convictions and hold sentencing review hearings.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5068ih/html/BILLS-119hr5068ih.htm');
  END IF;
END $$;

-- H.J.Res. 8 · 119th · Proposing an amendment to the Constitution of the United States to provide certain line it
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'resolution' AND chamber = 'house' AND congress = 119 AND number = 'H.J.Res. 8'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('resolution', 119, 'house', 'H.J.Res. 8', 'Proposing an amendment to the Constitution of the United States to provide certain line item veto authority to the President.',
      'Proposing an amendment to the Constitution of the United States to provide certain line item veto authority to the President.', 'Would amend the Constitution to let the President use a line item veto to reduce an appropriation.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-joint-resolution/8', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-joint-resolution/8', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hjres/BILLSTATUS-119hjres8.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres8ih/html/BILLS-119hjres8ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'power_of_purse') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'power_of_purse', 100, true,
      'yea_opposes', 'CRS summary: lets the President use a line item veto to reduce an appropriation Congress passed.', 'https://www.govinfo.gov/content/pkg/BILLS-119hjres8ih/html/BILLS-119hjres8ih.htm');
  END IF;
END $$;

-- H.R. 1180 · 119th · To repeal the Impoundment Control Act of 1974.
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1180'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1180', 'To repeal the Impoundment Control Act of 1974.',
      'To repeal the Impoundment Control Act of 1974.', 'Would repeal the Impoundment Control Act of 1974, which limits the President''s power to withhold appropriated funds.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1180', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1180', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1180.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1180ih/html/BILLS-119hr1180ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'power_of_purse') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'power_of_purse', 100, true,
      'yea_opposes', 'CRS summary: repeals the Impoundment Control Act, which limits the President''s power to withhold funds Congress appropriated.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1180ih/html/BILLS-119hr1180ih.htm');
  END IF;
END $$;

-- H.R. 5449 · 119th · Redistricting Reform Act of 2025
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
      'Redistricting Reform Act of 2025', 'Would require congressional maps to be drawn by independent commissions and generally bar mid-decade redistricting.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/5449', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/5449', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr5449.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5449ih/html/BILLS-119hr5449ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'redistricting_gerrymandering') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'redistricting_gerrymandering', 100, true,
      'yea_supports', 'CRS summary: requires congressional maps drawn by independent commissions and generally bars mid-decade redistricting.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5449ih/html/BILLS-119hr5449ih.htm');
  END IF;
END $$;

-- H.R. 158 · 119th · CLEAN Elections Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 158'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 158', 'CLEAN Elections Act',
      'CLEAN Elections Act', 'Would require independent nonpartisan commissions to draw congressional districts.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/158', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/158', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr158.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr158ih/html/BILLS-119hr158ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'redistricting_gerrymandering') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'redistricting_gerrymandering', 100, true,
      'yea_supports', 'CRS summary: states must draw congressional districts using a nonpartisan independent redistricting commission.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr158ih/html/BILLS-119hr158ih.htm');
  END IF;
END $$;

-- H.R. 2069 · 119th · Stop Secret Spending Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 2069'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 2069', 'Stop Secret Spending Act of 2025',
      'Stop Secret Spending Act of 2025', 'Requires agencies to report other transaction agreement spending on USAspending.gov.', 'enacted',
      'https://www.congress.gov/bill/119th-congress/house-bill/2069', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/2069', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr2069.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2069enr/html/BILLS-119hr2069enr.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 100, true,
      'yea_supports', 'CRS summary: requires agencies to report other transaction agreement spending on USAspending.gov.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2069enr/html/BILLS-119hr2069enr.htm');
  END IF;
END $$;

-- H.R. 7974 · 119th · To amend the Federal Funding Accountability and Transparency Act of 2006 to ensure real-ti
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7974'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 7974', 'To amend the Federal Funding Accountability and Transparency Act of 2006 to ensure real-time public access to Federal award information.',
      'To amend the Federal Funding Accountability and Transparency Act of 2006 to ensure real-time public access to Federal award information.', 'Would require real-time public access to federal award information.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/7974', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/7974', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr7974.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7974ih/html/BILLS-119hr7974ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 100, true,
      'yea_supports', 'Official title: "to ensure real-time public access to Federal award information."', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7974ih/html/BILLS-119hr7974ih.htm');
  END IF;
END $$;

-- H.R. 1589 · 119th · American Dream and Promise Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1589'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1589', 'American Dream and Promise Act of 2025',
      'American Dream and Promise Act of 2025', 'Would let certain immigrants who arrived as minors earn conditional and then permanent resident status.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1589', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1589', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1589.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1589ih/html/BILLS-119hr1589ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'immigration_reform') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'immigration_reform', 100, true,
      'yea_supports', 'CRS summary: gives qualifying people who entered as minors a path to permanent resident status.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1589ih/html/BILLS-119hr1589ih.htm');
  END IF;
END $$;

-- H.R. 7221 · 119th · Stopping Wall Street From Competing With Main Street Homebuyers Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7221'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 7221', 'Stopping Wall Street From Competing With Main Street Homebuyers Act',
      'Stopping Wall Street From Competing With Main Street Homebuyers Act', 'Would bar certain large private funds and investment companies from buying single-family homes.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/7221', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/7221', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr7221.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7221ih/html/BILLS-119hr7221ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'institutional_homebuyers') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'institutional_homebuyers', 100, true,
      'yea_supports', 'Official title: "to prohibit certain large private funds and registered investment companies from purchasing single family homes."', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7221ih/html/BILLS-119hr7221ih.htm');
  END IF;
END $$;

-- H.R. 154 · 119th · Election Day Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 154'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 154', 'Election Day Act',
      'Election Day Act', 'Would make Election Day a federal holiday.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/154', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/154', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr154.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr154ih/html/BILLS-119hr154ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'voting_access') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'voting_access', 100, true,
      'yea_supports', 'CRS summary: establishes Election Day as a federal holiday.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr154ih/html/BILLS-119hr154ih.htm');
  END IF;
END $$;

-- H.R. 815 · 118th — usaid_foreign_aid (new topic on a measure already on file)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 118 AND number = 'H.R. 815'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 3: vr_measures H.R. 815 (118th) not on file; usaid_foreign_aid skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'usaid_foreign_aid') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'usaid_foreign_aid', 45, false, 'yea_opposes',
       'CRS summary (public law): funds International Disaster Assistance, Migration and Refugee Assistance and the Economic Support Fund; this key is cutting foreign aid.',
       'https://www.govinfo.gov/content/pkg/BILLS-118hr815enr/html/BILLS-118hr815enr.htm');
  END IF;
END $$;

-- H.R. 8035 · 118th — usaid_foreign_aid (new topic on a measure already on file)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 118 AND number = 'H.R. 8035'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 3: vr_measures H.R. 8035 (118th) not on file; usaid_foreign_aid skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'usaid_foreign_aid') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'usaid_foreign_aid', 45, false, 'yea_opposes',
       'CRS summary: appropriates money to the State Department and USAID, including economic support for Ukraine; this key is cutting foreign aid.',
       'https://www.govinfo.gov/content/pkg/BILLS-118hr8035ih/html/BILLS-118hr8035ih.htm');
  END IF;
END $$;

-- H.R. 1319 · 117th — cut_spending (new topic on a measure already on file)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 117 AND number = 'H.R. 1319'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 3: vr_measures H.R. 1319 (117th) not on file; cut_spending skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cut_spending') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'cut_spending', 45, false, 'yea_opposes',
       'CRS summary (public law): provides additional COVID-19 relief funding across the economy; already reads national_debt opposes.',
       'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm');
  END IF;
END $$;

-- H.R. 3684 · 117th — cut_spending (new topic on a measure already on file)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 117 AND number = 'H.R. 3684'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 3: vr_measures H.R. 3684 (117th) not on file; cut_spending skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cut_spending') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'cut_spending', 45, false, 'yea_opposes',
       'CRS summary (public law): "provides new funding for infrastructure projects"; already reads national_debt opposes.',
       'https://www.govinfo.gov/content/pkg/BILLS-117hr3684enr/html/BILLS-117hr3684enr.htm');
  END IF;
END $$;

-- H.R. 4346 · 117th — cut_spending (new topic on a measure already on file)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 117 AND number = 'H.R. 4346'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tagger batch 3: vr_measures H.R. 4346 (117th) not on file; cut_spending skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cut_spending') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'cut_spending', 45, false, 'yea_opposes',
       'CRS summary (public law): "provides funds to support the domestic production of semiconductors"; already reads national_debt opposes.',
       'https://www.govinfo.gov/content/pkg/BILLS-117hr4346enr/html/BILLS-117hr4346enr.htm');
  END IF;
END $$;
