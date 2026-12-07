-- ────────────────────────────────────────────────────────────────────────────
-- Tagger audit batch 5 — curated Supports / Opposes readings (data only)
-- ────────────────────────────────────────────────────────────────────────────
-- WHAT IT ADDS. vr_measures + vr_measure_issues rows for bills already on the
-- People's Mandate cards, whose topics sat under Neutral because only the
-- curated mapping can carry a direction. Every topic each bill keeps (after the
-- batch-5 topic corrections) gets a row, so the bill page lists the same topics.
-- Also S.Res. 526 (119th), which withholds senators' pay during a government
-- shutdown, on government_shutdowns. Its only roll call is cloture on the motion
-- to proceed (99-0, Senate record vote 119, May 13, 2026); rule 8 of
-- db/vr-ingest-runbook.md keeps cloture rolls out, and the resolution itself was
-- agreed to by voice vote on May 14, 2026, so no roll call is added.
-- No vr_positions, roll call or member vote is written, so no member score moves.
--
-- THE SOURCE. Every direction is read from the bill's official title or CRS
-- summary in its GovInfo BILLSTATUS record, read 2026-12-06; source_url is the
-- GovInfo bill text.
--
-- Idempotent: each block selects its measure first and creates it only when
-- missing; each mapping is guarded by NOT EXISTS.
--
-- pack-generation: derived — every row that lands moves mappingVersion() in
--   netlify/lib/vr-pack.ts, so member packs built on the old mapping retire.

-- H.R. 1908 · 119th · End Congressional Stock Trading Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1908'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1908', 'End Congressional Stock Trading Act',
      'End Congressional Stock Trading Act', 'Would bar members of Congress, spouses and dependent children from trading or owning stocks.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1908', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1908', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1908.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1908ih/html/BILLS-119hr1908ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'stock_trading_ban') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'stock_trading_ban', 100, true,
      'yea_supports', 'Official title: prohibits stock trading and ownership by Members of Congress and their spouses and dependent children.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1908ih/html/BILLS-119hr1908ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 60, false,
      'yea_supports', 'Official title: prohibits stock trading and ownership by Members of Congress and their spouses and dependent children.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1908ih/html/BILLS-119hr1908ih.htm');
  END IF;
END $$;

-- H.R. 4890 · 119th · Ending Trading and Holdings in Congressional Stocks (ETHICS) Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 4890'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 4890', 'Ending Trading and Holdings in Congressional Stocks (ETHICS) Act',
      'Ending Trading and Holdings in Congressional Stocks (ETHICS) Act', 'Would bar members of Congress, spouses and dependent children from trading or owning stocks.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/4890', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/4890', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr4890.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4890ih/html/BILLS-119hr4890ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'stock_trading_ban') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'stock_trading_ban', 100, true,
      'yea_supports', 'Official title: prevents Members of Congress and their spouses and dependent children from trading stocks and owning stocks.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4890ih/html/BILLS-119hr4890ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 60, false,
      'yea_supports', 'Official title: prevents Members of Congress and their spouses and dependent children from trading stocks and owning stocks.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4890ih/html/BILLS-119hr4890ih.htm');
  END IF;
END $$;

-- S. 1498 · 119th · Halting Ownership and Non-Ethical Stock Transactions (HONEST) Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 1498'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 1498', 'Halting Ownership and Non-Ethical Stock Transactions (HONEST) Act',
      'Halting Ownership and Non-Ethical Stock Transactions (HONEST) Act', 'Would bar the President, Vice President, members of Congress and their families from buying or selling individual stocks.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/1498', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/1498', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s1498.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s1498rs/html/BILLS-119s1498rs.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'stock_trading_ban') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'stock_trading_ban', 100, true,
      'yea_supports', 'CRS summary: bars the President, Vice President and Members of Congress, and their spouses and dependents, from buying or selling individual stocks.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1498rs/html/BILLS-119s1498rs.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 60, false,
      'yea_supports', 'CRS summary: bars the President, Vice President and Members of Congress, and their spouses and dependents, from buying or selling individual stocks.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1498rs/html/BILLS-119s1498rs.htm');
  END IF;
END $$;

-- H.R. 24 · 119th · Federal Reserve Transparency Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 24'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 24', 'Federal Reserve Transparency Act of 2025',
      'Federal Reserve Transparency Act of 2025', 'Would require a full GAO audit of the Federal Reserve Board and Federal Reserve banks within 12 months.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/24', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/24', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr24.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr24ih/html/BILLS-119hr24ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'audit_spending') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'audit_spending', 100, true,
      'yea_supports', 'CRS summary: directs GAO to complete a full audit of the Federal Reserve Board and Federal Reserve banks within 12 months.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr24ih/html/BILLS-119hr24ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 60, false,
      'yea_supports', 'CRS summary: lets GAO audit Federal Reserve monetary policy decisions and actions, opening them to outside review.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr24ih/html/BILLS-119hr24ih.htm');
  END IF;
END $$;

-- S. 2327 · 119th · Federal Reserve Transparency Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2327'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 2327', 'Federal Reserve Transparency Act of 2025',
      'Federal Reserve Transparency Act of 2025', 'Would require a full GAO audit of the Federal Reserve Board and Federal Reserve banks within 12 months.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/2327', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/2327', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s2327.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s2327is/html/BILLS-119s2327is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'audit_spending') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'audit_spending', 100, true,
      'yea_supports', 'CRS summary: directs GAO to complete a full audit of the Federal Reserve Board and Federal Reserve banks within 12 months.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2327is/html/BILLS-119s2327is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 60, false,
      'yea_supports', 'CRS summary: lets GAO audit Federal Reserve monetary policy decisions and actions, opening them to outside review.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2327is/html/BILLS-119s2327is.htm');
  END IF;
END $$;

-- H.R. 7555 · 119th · Audit the Pentagon Act of 2026
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7555'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 7555', 'Audit the Pentagon Act of 2026',
      'Audit the Pentagon Act of 2026', 'Would push the Department of Defense to pass a clean audit of its financial statements.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/7555', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/7555', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr7555.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7555ih/html/BILLS-119hr7555ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'audit_spending') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'audit_spending', 100, true,
      'yea_supports', 'Official title: ensures the Department of Defense achieves a clean audit opinion on its financial statements.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7555ih/html/BILLS-119hr7555ih.htm');
  END IF;
END $$;

-- S. 5185 · 119th · Audit the Pentagon Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5185'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5185', 'Audit the Pentagon Act',
      'Audit the Pentagon Act', 'Would cut 2% from any Defense Department unit that does not pass a clean audit.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5185', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5185', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5185.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5185is/html/BILLS-119s5185is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'audit_spending') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'audit_spending', 100, true,
      'yea_supports', 'CRS summary: cuts 2% from any Defense Department unit that does not get a clean audit opinion.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5185is/html/BILLS-119s5185is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'cut_spending') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'cut_spending', 60, false,
      'yea_supports', 'CRS summary: cuts 2% from any Defense Department unit that does not get a clean audit opinion.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5185is/html/BILLS-119s5185is.htm');
  END IF;
END $$;

-- S. 485 · 119th · Regulations from the Executive in Need of Scrutiny Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 485'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 485', 'Regulations from the Executive in Need of Scrutiny Act of 2025',
      'Regulations from the Executive in Need of Scrutiny Act of 2025', 'Would let a major federal rule take effect only if Congress passes a resolution approving it.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/485', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/485', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s485.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s485is/html/BILLS-119s485is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'gov_regulation') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_regulation', 100, true,
      'yea_supports', 'CRS summary: a major rule may take effect only if Congress enacts a joint resolution approving it.', 'https://www.govinfo.gov/content/pkg/BILLS-119s485is/html/BILLS-119s485is.htm');
  END IF;
END $$;

-- H.R. 3375 · 119th · Fair Prescription Drug Prices for Americans Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3375'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 3375', 'Fair Prescription Drug Prices for Americans Act',
      'Fair Prescription Drug Prices for Americans Act', 'Would cap the U.S. list price of certain drugs at their average list price in certain other nations.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/3375', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/3375', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr3375.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3375ih/html/BILLS-119hr3375ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'health_drug_prices') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'health_drug_prices', 100, true,
      'yea_supports', 'Official title: the retail list price of certain drugs may not exceed their average retail list price in certain other nations.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3375ih/html/BILLS-119hr3375ih.htm');
  END IF;
END $$;

-- H.R. 3546 · 119th · Prescription Drug Price Relief Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3546'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 3546', 'Prescription Drug Price Relief Act of 2025',
      'Prescription Drug Price Relief Act of 2025', 'Would end exclusive rights for brand-name drugs priced higher than in other countries so cheaper versions can be sold.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/3546', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/3546', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr3546.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3546ih/html/BILLS-119hr3546ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'health_drug_prices') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'health_drug_prices', 100, true,
      'yea_supports', 'CRS summary: HHS must review brand-name drug prices yearly and void exclusivity for drugs priced too high, so cheaper versions can be sold.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3546ih/html/BILLS-119hr3546ih.htm');
  END IF;
END $$;

-- H.R. 267 · 119th · Health Care PRICE Transparency Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 267'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 267', 'Health Care PRICE Transparency Act',
      'Health Care PRICE Transparency Act', 'Would require hospitals and health plans to publish their negotiated rates and prices.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/267', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/267', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr267.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr267ih/html/BILLS-119hr267ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'healthcare_market') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'healthcare_market', 100, true,
      'yea_supports', 'CRS summary: hospitals and health plans must publish their negotiated rates, cash prices and costs for services.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr267ih/html/BILLS-119hr267ih.htm');
  END IF;
END $$;

-- H.R. 5582 · 119th · Patients Deserve Price Tags Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 5582'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 5582', 'Patients Deserve Price Tags Act',
      'Patients Deserve Price Tags Act', 'Would require hospitals and insurers to make their prices public.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/5582', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/5582', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr5582.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5582ih/html/BILLS-119hr5582ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'healthcare_market') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'healthcare_market', 100, true,
      'yea_supports', 'Official title: provides for hospital and insurer price transparency.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5582ih/html/BILLS-119hr5582ih.htm');
  END IF;
END $$;

-- S. 2355 · 119th · Patients Deserve Price Tags Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2355'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 2355', 'Patients Deserve Price Tags Act',
      'Patients Deserve Price Tags Act', 'Would require hospitals and insurers to make their prices public.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/2355', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/2355', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s2355.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s2355rs/html/BILLS-119s2355rs.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'healthcare_market') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'healthcare_market', 100, true,
      'yea_supports', 'Official title: provides for hospital and insurer price transparency.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2355rs/html/BILLS-119s2355rs.htm');
  END IF;
END $$;

-- H.R. 9393 · 119th · Lower Costs, More Transparency Act of 2026
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9393'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9393', 'Lower Costs, More Transparency Act of 2026',
      'Lower Costs, More Transparency Act of 2026', 'Would promote price transparency in health care.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9393', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9393', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9393.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9393ih/html/BILLS-119hr9393ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'healthcare_market') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'healthcare_market', 100, true,
      'yea_supports', 'Official title: promotes price transparency in the health care sector.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9393ih/html/BILLS-119hr9393ih.htm');
  END IF;
END $$;

-- H.R. 9519 · 119th · Social Security 2100 Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9519'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9519', 'Social Security 2100 Act',
      'Social Security 2100 Act', 'Would protect the Social Security system and improve benefits for current and future generations.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9519', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9519', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9519.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9519ih/html/BILLS-119hr9519ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'social_security') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'social_security', 100, true,
      'yea_supports', 'Official title: protects the Social Security system and improves benefits for current and future generations.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9519ih/html/BILLS-119hr9519ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'gov_services') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_services', 60, false,
      'yea_supports', 'Official title: protects the Social Security system and improves benefits for current and future generations.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9519ih/html/BILLS-119hr9519ih.htm');
  END IF;
END $$;

-- H.R. 833 · 119th · Educational Choice for Children Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 833'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 833', 'Educational Choice for Children Act of 2025',
      'Educational Choice for Children Act of 2025', 'Would give a tax credit for donations to nonprofits that give K-12 education scholarships.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/833', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/833', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr833.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr833ih/html/BILLS-119hr833ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'school_choice') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'school_choice', 100, true,
      'yea_supports', 'Official title: allows a tax credit for donations to nonprofits that give education scholarships to K-12 students.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr833ih/html/BILLS-119hr833ih.htm');
  END IF;
END $$;

-- H.R. 3519 · 119th · Universal School Choice Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3519'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 3519', 'Universal School Choice Act',
      'Universal School Choice Act', 'Would give a tax credit for donations to nonprofits that give K-12 education scholarships.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/3519', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/3519', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr3519.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3519ih/html/BILLS-119hr3519ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'school_choice') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'school_choice', 100, true,
      'yea_supports', 'Official title: allows a tax credit for donations to nonprofits that give education scholarships to K-12 students.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3519ih/html/BILLS-119hr3519ih.htm');
  END IF;
END $$;

-- H.R. 6860 · 119th · Parental Rights Relief Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 6860'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 6860', 'Parental Rights Relief Act',
      'Parental Rights Relief Act', 'Would let parents and eligible students sue to protect certain education-related rights.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/6860', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/6860', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr6860.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6860ih/html/BILLS-119hr6860ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'edu_parental') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'edu_parental', 100, true,
      'yea_supports', 'Official title: gives parents a right to sue to protect certain education-related rights.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6860ih/html/BILLS-119hr6860ih.htm');
  END IF;
END $$;

-- H.R. 1416 · 119th · Parental Oversight and Educational Transparency Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1416'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1416', 'Parental Oversight and Educational Transparency Act',
      'Parental Oversight and Educational Transparency Act', 'Would require schools to get written parent consent before certain student surveys and screenings.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1416', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1416', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1416.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1416ih/html/BILLS-119hr1416ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'edu_parental') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'edu_parental', 100, true,
      'yea_supports', 'CRS summary: schools must notify parents 14 days ahead and get written consent before certain surveys and screenings.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1416ih/html/BILLS-119hr1416ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'privacy_rights') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'privacy_rights', 60, false,
      'yea_supports', 'CRS summary: requires written parent consent for school activities that relate to students'' privacy.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1416ih/html/BILLS-119hr1416ih.htm');
  END IF;
END $$;

-- H.R. 3089 · 119th · More Paid Leave for More Americans Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3089'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 3089', 'More Paid Leave for More Americans Act',
      'More Paid Leave for More Americans Act', 'Would give grants to states to run paid family leave programs.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/3089', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/3089', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr3089.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3089ih/html/BILLS-119hr3089ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'paid_leave') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'paid_leave', 100, true,
      'yea_supports', 'Official title: grants to states to carry out a paid family leave program.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3089ih/html/BILLS-119hr3089ih.htm');
  END IF;
END $$;

-- H.R. 7802 · 119th · DISCLOSE Act of 2026
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7802'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 7802', 'DISCLOSE Act of 2026',
      'DISCLOSE Act of 2026', 'Would require more disclosure of election spending and widen the ban on foreign money in elections.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/7802', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/7802', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr7802.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7802ih/html/BILLS-119hr7802ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'campaign_finance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'campaign_finance', 100, true,
      'yea_supports', 'CRS summary: requires more disclosure of campaign spending and political ads by corporations, unions and super PACs.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7802ih/html/BILLS-119hr7802ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'foreign_election_interference') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'foreign_election_interference', 60, false,
      'yea_supports', 'CRS summary: widens the ban on foreign money in elections, including online ads and ballot measures.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7802ih/html/BILLS-119hr7802ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 60, false,
      'yea_supports', 'CRS summary: groups must report campaign spending over $10,000 to the FEC within 24 hours.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7802ih/html/BILLS-119hr7802ih.htm');
  END IF;
END $$;

-- S. 3991 · 119th · DISCLOSE Act of 2026
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 3991'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 3991', 'DISCLOSE Act of 2026',
      'DISCLOSE Act of 2026', 'Would require more disclosure of election spending and widen the ban on foreign money in elections.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/3991', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/3991', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s3991.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s3991is/html/BILLS-119s3991is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'campaign_finance') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'campaign_finance', 100, true,
      'yea_supports', 'CRS summary: requires more disclosure of campaign spending and political ads by corporations, unions and super PACs.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3991is/html/BILLS-119s3991is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'foreign_election_interference') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'foreign_election_interference', 60, false,
      'yea_supports', 'CRS summary: widens the ban on foreign money in elections, including online ads and ballot measures.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3991is/html/BILLS-119s3991is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 60, false,
      'yea_supports', 'CRS summary: groups must report campaign spending over $10,000 to the FEC within 24 hours.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3991is/html/BILLS-119s3991is.htm');
  END IF;
END $$;

-- S. 154 · 119th · Colorado River Basin System Conservation Extension Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 154'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 154', 'Colorado River Basin System Conservation Extension Act',
      'Colorado River Basin System Conservation Extension Act', 'Would extend pilot projects to raise water levels in the Upper Colorado River Basin and Lake Mead.', 'passed_senate',
      'https://www.congress.gov/bill/119th-congress/senate-bill/154', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/154', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s154.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s154es/html/BILLS-119s154es.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 100, true,
      'yea_supports', 'CRS summary: extends pilot projects to raise water levels in the Upper Colorado River Basin and Lake Mead during drought.', 'https://www.govinfo.gov/content/pkg/BILLS-119s154es/html/BILLS-119s154es.htm');
  END IF;
END $$;

-- H.R. 3125 · 119th · Rural Broadband Assistance Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3125'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 3125', 'Rural Broadband Assistance Act',
      'Rural Broadband Assistance Act', 'Would fund technical help and training to expand broadband in rural communities.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/3125', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/3125', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr3125.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3125ih/html/BILLS-119hr3125ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'broadband') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'broadband', 100, true,
      'yea_supports', 'CRS summary: grants for technical help and training to expand broadband in rural communities.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3125ih/html/BILLS-119hr3125ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'rural_ag') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'rural_ag', 60, false,
      'yea_supports', 'CRS summary: grants for technical help and training to expand broadband in rural communities.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3125ih/html/BILLS-119hr3125ih.htm');
  END IF;
END $$;

-- H.R. 8147 · 119th · Prioritizing Rural Broadband Affordability Act
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 8147'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 8147', 'Prioritizing Rural Broadband Affordability Act',
      'Prioritizing Rural Broadband Affordability Act', 'Would require rural broadband grants to consider whether the service is affordable.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/8147', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/8147', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr8147.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8147ih/html/BILLS-119hr8147ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'broadband') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'broadband', 100, true,
      'yea_supports', 'Official title: requires service affordability to be considered in awarding rural broadband grants.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8147ih/html/BILLS-119hr8147ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'rural_ag') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'rural_ag', 60, false,
      'yea_supports', 'Official title: requires service affordability to be considered in awarding rural broadband grants.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8147ih/html/BILLS-119hr8147ih.htm');
  END IF;
END $$;

-- S. 2809 · 119th · Transparency in Contracting Act of 2025
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2809'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 2809', 'Transparency in Contracting Act of 2025',
      'Transparency in Contracting Act of 2025', 'Would require reporting of price increases on federal contracts awarded without competition.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/2809', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/2809', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s2809.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s2809is/html/BILLS-119s2809is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 100, true,
      'yea_supports', 'Official title: requires reporting of price increases on noncompetitive federal contracts.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2809is/html/BILLS-119s2809is.htm');
  END IF;
END $$;

-- S.Res. 526 · 119th · A resolution withholding the pay of Senators if a Government shutdown occurs.
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'resolution' AND chamber = 'senate' AND congress = 119 AND number = 'S.Res. 526'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('resolution', 119, 'senate', 'S.Res. 526', 'A resolution withholding the pay of Senators if a Government shutdown occurs.',
      'A resolution withholding the pay of Senators if a Government shutdown occurs.', 'Would hold senators'' pay during a shutdown until it ends; the Senate adopted it by voice vote on May 14, 2026.', 'adopted',
      'https://www.congress.gov/bill/119th-congress/senate-resolution/526', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-resolution/526', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/sres/BILLSTATUS-119sres526.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119sres526ats/html/BILLS-119sres526ats.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'government_shutdowns') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'government_shutdowns', 100, true,
      'yea_supports', 'CRS summary: withholds senators'' pay during any government shutdown and pays it once the shutdown ends. Read as pressure to avoid shutdowns. Final adoption was a voice vote, so no member vote is recorded.', 'https://www.govinfo.gov/content/pkg/BILLS-119sres526ats/html/BILLS-119sres526ats.htm');
  END IF;
END $$;
