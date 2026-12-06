-- ────────────────────────────────────────────────────────────────────────────
-- Empty topic pages, batch 1 — curated bill directions for ten topic keys
-- that had no bills (DATA MIGRATION: rows only, no schema change)
-- ────────────────────────────────────────────────────────────────────────────
-- WHAT IT ADDS. Up to 33 new vr_measures rows (119th-Congress bills) and 36
-- vr_measure_issues rows, one per bill and key below. No vr_positions, no roll
-- call, no member vote, and no score input. Each topic page (/i/<key>) lists
-- bills from these curated rows only, so until now these keys showed no bills:
--
--   wealth_inequality_tax_fairness  H.R. 7767, S. 3956, H.R. 5427, S. 2845
--   estate_tax (child)               H.R. 1301, S. 587
--   corporate_tax_rate (child)       H.R. 5298, S. 2818
--   antitrust_big_tech               S. 4746, S. 5007, H.R. 3209
--   ai_regulation                    S. 3062, H.R. 9925, S. 1792
--   epstein_files_transparency       H.R. 4405, S. 2557, H.R. 9694, S. 5005
--   congress_pay                     S. 88, H.R. 1973, H.R. 5891, S. 86
--   ivf_access                       H.R. 9941, S. 5108, S. 2035, H.R. 2049
--   birthright_citizenship           H.R. 569, S. 304, S. 4954
--   tariffs_china                    S. 206, H.R. 694, H.R. 1504, S. 2168
--   israel_military_aid              H.R. 1229, S. 554, H.R. 3565
--
-- H.R. 4405 (Public Law 119-38), H.R. 9694 and S. 5005 are already filed under
-- gov_transparency by earlier migrations. Their blocks only bind the existing
-- measure and add the epstein_files_transparency row (secondary, so their
-- existing primary row is unchanged). They never create a measure.
--
-- THE SOURCE, READ 2026-12-05 from GovInfo: each bill's BILLSTATUS record
-- (https://www.govinfo.gov/bulkdata/BILLSTATUS/119/...) for number, official
-- title, introduced date and latest action, and each bill's introduced text
-- (enrolled text for H.R. 4405) for what it does. Congress.gov HTML pages
-- returned 403 to this box. None of these bills had a CRS summary on file.
-- Each row's source_url is the text it was read from, and each rationale
-- quotes the official title and the operative section.
--
-- DIRECTION is read against each key's chip in alignment-tool.js:
--   yea_supports — the text does what the chip asks (taxes the wealthiest
--     more; raises the corporate rate; restrains the largest tech platforms;
--     sets AI safety and transparency rules; releases or enforces release of
--     the Epstein files; limits or cuts Member pay; protects IVF access; uses
--     tariffs on China; continues military support for Israel).
--   yea_opposes — the text does the reverse: repeals the estate tax
--     (estate_tax keeps it); limits citizenship at birth
--     (birthright_citizenship keeps it for every child born here); limits
--     arms transfers to Israel (israel_military_aid keeps them).
-- No bill was tagged where the official text left the direction unclear.
-- senate_filibuster is not in this batch: no 119th S. or H.R. bill changes
-- the 60-vote rule (changes come by Senate resolution or floor ruling).
--
-- WHAT IT DOES NOT DO. No sponsorship or cosponsorship rows, so member scores
-- do not move. No roll call is written. No scoring rule, ground truth,
-- Evidence Locker or publish rule changes. If later ingest attaches a real
-- recorded vote to one of these measures, it will read these directions.
-- Corpus copy: db/vr-issue-seed.json. Effect lines: _DOS_EFFECT in
-- consistency.js. Pinned by scripts/test-empty-topics-batch1.mjs.
--
-- Idempotent: each block selects its measure first and creates it only when
-- missing; every mapping is guarded by NOT EXISTS.
--
-- pack-generation: derived — up to 36 vr_measure_issues rows below, each
--   guarded by NOT EXISTS so a re-run is a no-op. Every row that lands moves
--   mappingVersion() in netlify/lib/vr-pack.ts, so every member pack built on
--   the old mapping is retired by its key.

-- H.R. 7767 · 119th · Make Billionaires Pay Their Fair Share Act — wealth_inequality_tax_fairness
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7767'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 7767', 'Make Billionaires Pay Their Fair Share Act',
      'Make Billionaires Pay Their Fair Share Act', 'Imposes an annual tax on the net value of assets of individuals and trusts worth more than $1 billion, and uses the money for rebates, health care, housing and child care programs. Introduced 2026-03-03 and referred to the House Committee on Ways and Means and other committees.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/7767', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/7767', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr7767.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7767ih/html/BILLS-119hr7767ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'wealth_inequality_tax_fairness') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'wealth_inequality_tax_fairness', 100, true,
      'yea_supports', 'The introduced text, Title I (Wealth Tax), Sec. 101, adds a tax "equal to 5 percent of the net value" of all assets of an "applicable taxpayer," defined as an individual or trust whose net assets exceed $1,000,000,000 (inflation adjusted). A yea is a vote to tax the wealthiest households more.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7767ih/html/BILLS-119hr7767ih.htm');
  END IF;
END $$;

-- S. 3956 · 119th · Make Billionaires Pay Their Fair Share Act — wealth_inequality_tax_fairness
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 3956'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 3956', 'Make Billionaires Pay Their Fair Share Act',
      'Make Billionaires Pay Their Fair Share Act', 'Imposes an annual tax on the net value of assets of individuals and trusts worth more than $1 billion, and uses the money for rebates, health care, housing and child care programs. Introduced 2026-03-02 and referred to the Senate Committee on Finance.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/3956', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/3956', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s3956.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s3956is/html/BILLS-119s3956is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'wealth_inequality_tax_fairness') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'wealth_inequality_tax_fairness', 100, true,
      'yea_supports', 'The introduced text, Title I (Wealth Tax), Sec. 101 "Imposition of tax on net value of assets," taxes 5 percent of the net value of all assets of an "applicable taxpayer," defined as any individual or trust whose net assets exceed $1,000,000,000 (inflation adjusted). A yea is a vote to tax the wealthiest households more.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3956is/html/BILLS-119s3956is.htm');
  END IF;
END $$;

-- H.R. 5427 · 119th · Billionaires Income Tax Act — wealth_inequality_tax_fairness
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 5427'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 5427', 'Billionaires Income Tax Act',
      'Billionaires Income Tax Act', 'Requires the wealthiest taxpayers to pay tax each year on gains in their assets (mark-to-market) instead of waiting until a sale, and changes related rules. Introduced 2025-09-17 and referred to the House Committee on Ways and Means.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/5427', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/5427', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr5427.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5427ih/html/BILLS-119hr5427ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'wealth_inequality_tax_fairness') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'wealth_inequality_tax_fairness', 100, true,
      'yea_supports', 'The introduced text, Title I "Rules for Applicable Taxpayers," Sec. 101 "Elimination of deferral of tax," applies mark-to-market rules so that applicable taxpayers (those with income over $100,000,000 or covered assets over $1,000,000,000 for three straight years) are taxed on gains in their assets each year rather than only at sale. A yea is a vote to tax the wealthiest households more.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5427ih/html/BILLS-119hr5427ih.htm');
  END IF;
END $$;

-- S. 2845 · 119th · Billionaires Income Tax Act — wealth_inequality_tax_fairness
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2845'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 2845', 'Billionaires Income Tax Act',
      'Billionaires Income Tax Act', 'Requires the wealthiest taxpayers to pay tax each year on gains in their assets (mark-to-market) instead of waiting until a sale, and changes related rules. Introduced 2025-09-17 and referred to the Senate Committee on Finance.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/2845', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/2845', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s2845.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s2845is/html/BILLS-119s2845is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'wealth_inequality_tax_fairness') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'wealth_inequality_tax_fairness', 100, true,
      'yea_supports', 'The introduced text, Title I "Rules for Applicable Taxpayers," Sec. 101 "Elimination of deferral of tax," applies mark-to-market rules so that applicable taxpayers (those with income over $100,000,000 or covered assets over $1,000,000,000 for three straight years) are taxed on gains in their assets each year rather than only at sale. A yea is a vote to tax the wealthiest households more.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2845is/html/BILLS-119s2845is.htm');
  END IF;
END $$;

-- H.R. 1301 · 119th · Death Tax Repeal Act — estate_tax
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1301'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1301', 'Death Tax Repeal Act',
      'Death Tax Repeal Act', 'Repeals the federal estate tax and the generation-skipping transfer tax. Introduced 2025-02-13 and referred to the House Committee on Ways and Means.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1301', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1301', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1301.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1301ih/html/BILLS-119hr1301ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'estate_tax') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'estate_tax', 100, true,
      'yea_opposes', 'The introduced text, Sec. 2 "Repeal of estate and generation-skipping transfer taxes," adds Internal Revenue Code sec. 2210 (Termination) ending the estate tax for estates of decedents dying on or after enactment, and sec. 2664 stating that the generation-skipping transfer tax "shall not apply" after enactment. This key keeps a federal estate tax, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1301ih/html/BILLS-119hr1301ih.htm');
  END IF;
END $$;

-- S. 587 · 119th · Death Tax Repeal Act of 2025 — estate_tax
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 587'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 587', 'Death Tax Repeal Act of 2025',
      'Death Tax Repeal Act of 2025', 'Repeals the federal estate tax and the generation-skipping transfer tax. Introduced 2025-02-13 and referred to the Senate Committee on Finance.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/587', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/587', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s587.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s587is/html/BILLS-119s587is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'estate_tax') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'estate_tax', 100, true,
      'yea_opposes', 'The introduced text, Sec. 2 "Repeal of estate and generation-skipping transfer taxes," ends the estate tax for estates of decedents dying on or after enactment and states that the generation-skipping transfer tax shall not apply after enactment. This key keeps a federal estate tax, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119s587is/html/BILLS-119s587is.htm');
  END IF;
END $$;

-- H.R. 5298 · 119th · Tax Excessive CEO Pay Act of 2025 — corporate_tax_rate
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 5298'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 5298', 'Tax Excessive CEO Pay Act of 2025',
      'Tax Excessive CEO Pay Act of 2025', 'Raises the corporate income tax rate for large companies whose top executive is paid more than 50 times the median worker. Introduced 2025-09-11 and referred to the House Committee on Ways and Means.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/5298', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/5298', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr5298.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5298ih/html/BILLS-119hr5298ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'corporate_tax_rate') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'corporate_tax_rate', 100, true,
      'yea_supports', 'The introduced text adds a penalty to the corporate income tax: for corporations with average annual gross receipts of at least $100,000,000, the rate is increased by percentage points set in a table once the CEO-to-median-worker pay ratio is "greater than 50 to 1." A yea raises the corporate income tax rate for those companies.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5298ih/html/BILLS-119hr5298ih.htm');
  END IF;
END $$;

-- S. 2818 · 119th · Tax Excessive CEO Pay Act of 2025 — corporate_tax_rate
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2818'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 2818', 'Tax Excessive CEO Pay Act of 2025',
      'Tax Excessive CEO Pay Act of 2025', 'Raises the corporate income tax rate for large companies whose top executive is paid more than 50 times the median worker. Introduced 2025-09-16 and referred to the Senate Committee on Finance.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/2818', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/2818', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s2818.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s2818is/html/BILLS-119s2818is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'corporate_tax_rate') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'corporate_tax_rate', 100, true,
      'yea_supports', 'The introduced text adds a penalty to the corporate income tax: for corporations with average annual gross receipts of at least $100,000,000, the rate is increased by percentage points set in a table once the CEO-to-median-worker pay ratio is "greater than 50 to 1." A yea raises the corporate income tax rate for those companies.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2818is/html/BILLS-119s2818is.htm');
  END IF;
END $$;

-- S. 4746 · 119th · American Innovation and Choice Online Act — antitrust_big_tech
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 4746'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 4746', 'American Innovation and Choice Online Act',
      'American Innovation and Choice Online Act', 'Makes it unlawful for the largest online platforms to favor their own products over rival businesses, block interoperability, or misuse business users'' data. Introduced 2026-06-10 and referred to the Senate Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/4746', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/4746', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4746.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s4746is/html/BILLS-119s4746is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'antitrust_big_tech') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'antitrust_big_tech', 100, true,
      'yea_supports', 'Official title as introduced: "to provide that certain discriminatory conduct by covered platforms shall be unlawful." The introduced text says "It shall be unlawful for a person operating a systemically important platform" to preference its own products over another business user''s in a way that materially harms competition, restrict interoperability, condition access on buying other products, or use nonpublic business-user data to compete. A yea restrains the largest technology platforms under competition law.', 'https://www.govinfo.gov/content/pkg/BILLS-119s4746is/html/BILLS-119s4746is.htm');
  END IF;
END $$;

-- S. 5007 · 119th · SEARCH Act of 2026 — antitrust_big_tech
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5007'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5007', 'SEARCH Act of 2026',
      'SEARCH Act of 2026', 'Sets competition rules for the largest general search engine, AI search and search ad companies. Introduced 2026-07-15 and referred to the Senate Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5007', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5007', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5007.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5007is/html/BILLS-119s5007is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'antitrust_big_tech') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'antitrust_big_tech', 100, true,
      'yea_supports', 'The introduced text defines a "covered platform" as an entity that offers a general search engine, AI search, or search ads in the United States, distributes it through platforms it does not own, and has very large monthly active users, and bars those platforms from paying distributors for preferential default placement, from using control of search to advantage their own services, and from exclusive deals with publishers or distributors. A yea restrains the largest search and search-ad companies under competition law.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5007is/html/BILLS-119s5007is.htm');
  END IF;
END $$;

-- H.R. 3209 · 119th · App Store Freedom Act — antitrust_big_tech
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3209'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 3209', 'App Store Freedom Act',
      'App Store Freedom Act', 'Requires the companies that run the largest app stores and phone operating systems to allow other app stores and outside payment systems. Introduced 2025-05-06 and referred to the House Committee on Energy and Commerce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/3209', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/3209', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr3209.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3209ih/html/BILLS-119hr3209ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'antitrust_big_tech') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'antitrust_big_tech', 100, true,
      'yea_supports', 'The introduced text defines a "covered company" as one that owns or controls an app store with more than 100,000,000 U.S. users and the operating system it runs on, and Sec. 2 "Protecting a competitive app market" requires covered companies to let users choose and install third-party apps and app stores as defaults, and bars them from requiring developers to use the company''s own in-app payment system. A yea restrains the largest app store operators.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3209ih/html/BILLS-119hr3209ih.htm');
  END IF;
END $$;

-- S. 3062 · 119th · GUARD Act — ai_regulation
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 3062'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 3062', 'GUARD Act',
      'GUARD Act', 'Requires AI chatbot companies to verify users'' ages, bar minors from AI companions, and disclose that chatbots are not human. Introduced 2025-10-28; reported by the Senate Committee on the Judiciary with a substitute on 2026-05-11 and placed on the Senate calendar.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/3062', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/3062', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s3062.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s3062is/html/BILLS-119s3062is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'ai_regulation') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'ai_regulation', 100, true,
      'yea_supports', 'Official title as introduced: "to require artificial intelligence chatbots to implement age verification measures and make certain disclosures." The introduced text requires a user account for each chatbot user, a reasonable age verification process, regular disclosure that the chatbot is not human (Sec. 5), and Sec. 6 "Prohibition on minor use of AI companions." The committee reported a substitute on 2026-05-11; this reading is from the introduced text. A yea sets safety and transparency rules for AI.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3062is/html/BILLS-119s3062is.htm');
  END IF;
END $$;

-- H.R. 9925 · 119th · FRONTIER Act — ai_regulation
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9925'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9925', 'FRONTIER Act',
      'FRONTIER Act', 'Sets federal oversight of how the most advanced (frontier) AI models are built and released, including minimum safety requirements. Introduced 2026-07-23 and referred to the House Committee on Energy and Commerce and other committees.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9925', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9925', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9925.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9925ih/html/BILLS-119hr9925ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'ai_regulation') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'ai_regulation', 100, true,
      'yea_supports', 'Official title as introduced: "To provide for Federal oversight of the development and deployment of frontier artificial intelligence in interstate and foreign commerce." The introduced text directs regulations "establishing minimum requirements" for frontier developers, with added duties for very large frontier developers. A yea sets safety, testing and transparency rules for AI.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9925ih/html/BILLS-119hr9925ih.htm');
  END IF;
END $$;

-- S. 1792 · 119th · AI Whistleblower Protection Act — ai_regulation
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 1792'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 1792', 'AI Whistleblower Protection Act',
      'AI Whistleblower Protection Act', 'Protects workers who report AI security risks or AI law violations from being fired or punished. Introduced 2025-05-15 and referred to the Senate Committee on Health, Education, Labor, and Pensions.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/1792', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/1792', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s1792.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s1792is/html/BILLS-119s1792is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'ai_regulation') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'ai_regulation', 100, true,
      'yea_supports', 'Official title as introduced: "to prohibit employment discrimination against whistleblowers reporting AI security vulnerabilities or AI violations." The introduced text gives a covered individual a complaint and court action with relief including reinstatement. A yea adds a transparency safeguard to AI development.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1792is/html/BILLS-119s1792is.htm');
  END IF;
END $$;

-- H.R. 4405 · 119th · Epstein Files Transparency Act — epstein_files_transparency
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 4405'
   LIMIT 1;
  -- H.R. 4405 is already filed by an earlier migration; only the new issue row is added.
  IF m_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'epstein_files_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'epstein_files_transparency', 100, false,
      'yea_supports', 'Public Law 119-38. The enrolled text, Sec. 2(a): "Not later than 30 days after the date of enactment of this Act, the Attorney General shall ... make publicly available in a searchable and downloadable format all unclassified records" relating to the Epstein investigation. This is the law the key''s chip refers to, so a yea supports full release on the law''s deadline.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4405enr/html/BILLS-119hr4405enr.htm');
  END IF;
END $$;

-- S. 2557 · 119th · Epstein Files Transparency Act — epstein_files_transparency
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2557'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 2557', 'Epstein Files Transparency Act',
      'Epstein Files Transparency Act', 'Directs the Attorney General to make public the Justice Department''s unclassified records related to Jeffrey Epstein. Introduced 2025-07-30 and referred to the Senate Committee on the Judiciary. (The House bill of the same name, H.R. 4405, became law.)', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/2557', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/2557', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s2557.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s2557is/html/BILLS-119s2557is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'epstein_files_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'epstein_files_transparency', 100, true,
      'yea_supports', 'Official title as introduced: "to direct the Attorney General to make publicly available documents related to Jeffrey Epstein." The introduced text says the Attorney General "shall make publicly available in a searchable and downloadable format all unclassified records" in DOJ possession that relate to the Epstein investigation. A yea supports releasing the files.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2557is/html/BILLS-119s2557is.htm');
  END IF;
END $$;

-- H.R. 9694 · 119th · Epstein Files Transparency Act II — epstein_files_transparency
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9694'
   LIMIT 1;
  -- H.R. 9694 is already filed by an earlier migration; only the new issue row is added.
  IF m_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'epstein_files_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'epstein_files_transparency', 60, false,
      'yea_supports', 'The introduced text amends the Epstein Files Transparency Act (Public Law 119-38) to let a State attorney general, district attorney, or victim sue in federal court to enforce it. A yea supports full release on the law''s terms.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9694ih/html/BILLS-119hr9694ih.htm');
  END IF;
END $$;

-- S. 5005 · 119th · Epstein Files Transparency Act II — epstein_files_transparency
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5005'
   LIMIT 1;
  -- S. 5005 is already filed by an earlier migration; only the new issue row is added.
  IF m_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'epstein_files_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'epstein_files_transparency', 60, false,
      'yea_supports', 'The introduced text amends the Epstein Files Transparency Act (Public Law 119-38) by adding "Sec. 4. Enforcement by attorney general of a State," letting a State attorney general, district attorney, or other authorized State officer sue to enforce it. A yea supports full release on the law''s terms.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5005is/html/BILLS-119s5005is.htm');
  END IF;
END $$;

-- S. 88 · 119th · No Budget, No Pay Act — congress_pay
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 88'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 88', 'No Budget, No Pay Act',
      'No Budget, No Pay Act', 'Stops pay for Members of Congress after October 1 of any year in which Congress has not passed a budget resolution and the regular spending bills. Introduced 2025-01-14 and referred to the Senate Committee on Homeland Security and Governmental Affairs.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/88', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/88', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s88.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s88is/html/BILLS-119s88is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'congress_pay') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'congress_pay', 100, true,
      'yea_supports', 'Official title as introduced: "to provide that Members of Congress may not receive pay after October 1 of any fiscal year in which Congress has not approved a concurrent resolution on the budget and passed the regular appropriations bills." A yea cuts Members'' pay when the budget is late.', 'https://www.govinfo.gov/content/pkg/BILLS-119s88is/html/BILLS-119s88is.htm');
  END IF;
END $$;

-- H.R. 1973 · 119th · No Pay for Congress During Default or Shutdown Act — congress_pay
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1973'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1973', 'No Pay for Congress During Default or Shutdown Act',
      'No Pay for Congress During Default or Shutdown Act', 'Cuts Members of Congress'' pay by one day''s worth for each day the debt limit is reached or the government is shut down. Introduced 2025-03-10 and referred to the House Committee on House Administration and the Committee on Oversight and Government Reform.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1973', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1973', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1973.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1973ih/html/BILLS-119hr1973ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'congress_pay') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'congress_pay', 100, true,
      'yea_supports', 'Official title as introduced: "To reduce the annual rate of pay of Members of Congress if the public debt limit is reached or a Government shutdown occurs during a year." The introduced text reduces annual pay by one day''s worth for each day of the event. A yea cuts Members'' pay when the budget lapses.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1973ih/html/BILLS-119hr1973ih.htm');
  END IF;
END $$;

-- H.R. 5891 · 119th · Withhold Member Pay During Shutdowns Act — congress_pay
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 5891'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 5891', 'Withhold Member Pay During Shutdowns Act',
      'Withhold Member Pay During Shutdowns Act', 'Withholds Members of Congress'' pay for each day of a government shutdown. Introduced 2025-10-31; ordered reported with a substitute by a House committee, 10-0, on 2026-03-18.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/5891', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/5891', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr5891.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5891ih/html/BILLS-119hr5891ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'congress_pay') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'congress_pay', 100, true,
      'yea_supports', 'Official title as introduced: "To reduce the annual rate of pay of Members of Congress if a Government shutdown occurs during a year." The introduced text has each chamber''s payroll administrator exclude pay for shutdown days, with salaries held in escrow before an election. The committee ordered a substitute reported 2026-03-18; this reading is from the introduced text. A yea cuts Members'' pay when funding lapses.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5891ih/html/BILLS-119hr5891ih.htm');
  END IF;
END $$;

-- S. 86 · 119th · A bill to repeal the provision of law that provides automatic pay adjustments for Members of Congress. — congress_pay
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 86'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 86', 'A bill to repeal the provision of law that provides automatic pay adjustments for Members of Congress.',
      NULL, 'Ends the automatic yearly pay raises for Members of Congress. Introduced 2025-01-14 and referred to the Senate Committee on Homeland Security and Governmental Affairs.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/86', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/86', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s86.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s86is/html/BILLS-119s86is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'congress_pay') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'congress_pay', 100, true,
      'yea_supports', 'Official title as introduced: "to repeal the provision of law that provides automatic pay adjustments for Members of Congress." The introduced text repeals the automatic adjustment in 2 U.S.C. 4501. A yea freezes automatic pay raises for Members.', 'https://www.govinfo.gov/content/pkg/BILLS-119s86is/html/BILLS-119s86is.htm');
  END IF;
END $$;

-- H.R. 9941 · 119th · Right to IVF Act of 2026 — ivf_access
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9941'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9941', 'Right to IVF Act of 2026',
      'Right to IVF Act of 2026', 'Creates a federal right to use and provide IVF and other assisted reproductive technology, and expands coverage of fertility care. Introduced 2026-07-23 and referred to the House Committee on Energy and Commerce and other committees.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9941', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9941', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9941.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9941ih/html/BILLS-119hr9941ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'ivf_access') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'ivf_access', 100, true,
      'yea_supports', 'Official title as introduced: "To protect and expand nationwide access to assisted reproductive technology, including in vitro fertilization." Title I (Protect IVF) Sec. 104 sets assisted reproductive technology rights. A yea protects IVF access and helps families afford it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9941ih/html/BILLS-119hr9941ih.htm');
  END IF;
END $$;

-- S. 5108 · 119th · Right to IVF Act of 2026 — ivf_access
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5108'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5108', 'Right to IVF Act of 2026',
      'Right to IVF Act of 2026', 'Creates a federal right to use and provide IVF and other assisted reproductive technology, and expands coverage of fertility care. Introduced 2026-07-23 and referred to the Senate Committee on Health, Education, Labor, and Pensions.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5108', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5108', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5108.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5108is/html/BILLS-119s5108is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'ivf_access') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'ivf_access', 100, true,
      'yea_supports', 'Official title as introduced: "to protect and expand nationwide access to assisted reproductive technology, including in vitro fertilization." Title I (Protect IVF) Sec. 104 sets assisted reproductive technology rights. A yea protects IVF access and helps families afford it.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5108is/html/BILLS-119s5108is.htm');
  END IF;
END $$;

-- S. 2035 · 119th · Protect IVF Act — ivf_access
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2035'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 2035', 'Protect IVF Act',
      'Protect IVF Act', 'Creates federal rights to receive, provide and cover fertility treatments, enforceable in court. Introduced 2025-06-11 and referred to the Senate Committee on Health, Education, Labor, and Pensions.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/2035', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/2035', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s2035.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s2035is/html/BILLS-119s2035is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'ivf_access') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'ivf_access', 100, true,
      'yea_supports', 'Official title as introduced: "to establish statutory rights to choose to receive, provide, and cover fertility treatments." The introduced text protects the "right to make decisions, in consultation with the individual''s health care provider" about fertility treatment, with a civil action to enforce it. A yea protects IVF access.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2035is/html/BILLS-119s2035is.htm');
  END IF;
END $$;

-- H.R. 2049 · 119th · Access to Family Building Act — ivf_access
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 2049'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 2049', 'Access to Family Building Act',
      'Access to Family Building Act', 'Creates a federal right to access assisted reproductive technology such as IVF, and a right for providers to offer it. Introduced 2025-03-11 and referred to the House Committee on Energy and Commerce.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/2049', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/2049', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr2049.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2049ih/html/BILLS-119hr2049ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'ivf_access') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'ivf_access', 100, true,
      'yea_supports', 'Official title as introduced: "To prohibit the limitation of access to assisted reproductive technology, and all medical care surrounding such technology." The introduced text gives an individual "a statutory right ... to access assisted reproductive technology" and gives providers a right to perform it. A yea protects IVF access.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr2049ih/html/BILLS-119hr2049ih.htm');
  END IF;
END $$;

-- H.R. 569 · 119th · Birthright Citizenship Act of 2025 — birthright_citizenship
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 569'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 569', 'Birthright Citizenship Act of 2025',
      'Birthright Citizenship Act of 2025', 'Limits automatic citizenship at birth to children with at least one parent who is a U.S. citizen or national, a lawful permanent resident living in the U.S., or an immigrant serving in the military. Introduced 2025-01-21 and referred to the House Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/569', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/569', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr569.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr569ih/html/BILLS-119hr569ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'birthright_citizenship') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'birthright_citizenship', 100, true,
      'yea_opposes', 'The introduced text amends INA sec. 301 so that a person born in the United States is considered "subject to the jurisdiction" of the United States only if born "of parents, one of whom is" a citizen or national, a lawful permanent resident residing in the United States, or an alien with lawful status serving in the Armed Forces. This key keeps automatic citizenship for every child born on U.S. soil, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr569ih/html/BILLS-119hr569ih.htm');
  END IF;
END $$;

-- S. 304 · 119th · Birthright Citizenship Act of 2025 — birthright_citizenship
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 304'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 304', 'Birthright Citizenship Act of 2025',
      'Birthright Citizenship Act of 2025', 'Limits automatic citizenship at birth to children with at least one parent who is a U.S. citizen or national, a lawful permanent resident living in the U.S., or an immigrant serving in the military. Introduced 2025-01-29 and referred to the Senate Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/304', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/304', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s304.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s304is/html/BILLS-119s304is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'birthright_citizenship') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'birthright_citizenship', 100, true,
      'yea_opposes', 'The introduced text amends INA sec. 301 so that a person born in the United States is considered "subject to the jurisdiction" of the United States only if born "of parents, one of whom is" a citizen or national, a lawful permanent resident residing in the United States, or an alien in lawful status performing active service in the Armed Forces. This key keeps automatic citizenship for every child born on U.S. soil, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119s304is/html/BILLS-119s304is.htm');
  END IF;
END $$;

-- S. 4954 · 119th · Citizenship Act of 2026 — birthright_citizenship
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 4954'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 4954', 'Citizenship Act of 2026',
      'Citizenship Act of 2026', 'Excludes children of people who entered the country without authorization, or for birth tourism, from automatic citizenship at birth. Introduced 2026-07-13 and referred to the Senate Committee on the Judiciary.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/4954', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/4954', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4954.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s4954is/html/BILLS-119s4954is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'birthright_citizenship') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'birthright_citizenship', 100, true,
      'yea_opposes', 'Official title as introduced: "to declare that any person who enters the United States without authorization or for the purpose of engaging in birth tourism is considered an invader and to amend section 301(a) of the Immigration and Nationality Act to exclude the children of invaders from birthright citizenship." This key keeps automatic citizenship for every child born on U.S. soil, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119s4954is/html/BILLS-119s4954is.htm');
  END IF;
END $$;

-- S. 206 · 119th · Restoring Trade Fairness Act — tariffs_china
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 206'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 206', 'Restoring Trade Fairness Act',
      'Restoring Trade Fairness Act', 'Ends normal trade relations with China and raises tariffs on Chinese imports, with a minimum rate of 35 percent. Introduced 2025-01-23 and referred to the Senate Committee on Finance.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/206', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/206', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s206.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s206is/html/BILLS-119s206is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'tariffs_china') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'tariffs_china', 100, true,
      'yea_supports', 'Official title as introduced: "to suspend normal trade relations with the People''s Republic of China and to increase the rates of duty applicable with respect to articles imported from the People''s Republic of China." The introduced text applies column 2 rates to Chinese goods with a "Minimum rate of 35 percent ad valorem." A yea uses tariffs to counter China.', 'https://www.govinfo.gov/content/pkg/BILLS-119s206is/html/BILLS-119s206is.htm');
  END IF;
END $$;

-- H.R. 694 · 119th · Restoring Trade Fairness Act — tariffs_china
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 694'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 694', 'Restoring Trade Fairness Act',
      'Restoring Trade Fairness Act', 'Ends normal trade relations with China and raises tariffs on Chinese imports, with a minimum rate of 35 percent. Introduced 2025-01-23 and referred to the House Committee on Ways and Means and other committees.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/694', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/694', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr694.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr694ih/html/BILLS-119hr694ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'tariffs_china') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'tariffs_china', 100, true,
      'yea_supports', 'Official title as introduced: "To suspend normal trade relations with the People''s Republic of China and to increase the rates of duty applicable with respect to articles imported from the People''s Republic of China." The introduced text applies column 2 rates to Chinese goods with a "Minimum rate of 35 percent ad valorem." A yea uses tariffs to counter China.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr694ih/html/BILLS-119hr694ih.htm');
  END IF;
END $$;

-- H.R. 1504 · 119th · China Trade Relations Act of 2025 — tariffs_china
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1504'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1504', 'China Trade Relations Act of 2025',
      'China Trade Relations Act of 2025', 'Withdraws normal trade relations treatment from Chinese products, so higher tariff rates apply. Introduced 2025-02-21 and referred to the House Committee on Ways and Means and the Committee on Rules.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1504', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1504', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1504.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1504ih/html/BILLS-119hr1504ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'tariffs_china') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'tariffs_china', 100, true,
      'yea_supports', 'Official title as introduced: "To withdraw normal trade relations treatment from, and apply certain provisions of title IV of the Trade Act of 1974 to, products of the People''s Republic of China." The introduced text says normal trade relations treatment "shall not apply" to Chinese products. A yea uses higher tariffs to counter China.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1504ih/html/BILLS-119hr1504ih.htm');
  END IF;
END $$;

-- S. 2168 · 119th · Drones for America Act — tariffs_china
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2168'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 2168', 'Drones for America Act',
      'Drones for America Act', 'Raises tariffs on drones and drone parts imported from China, and funds grants for buying drones from other sources. Introduced 2025-06-25 and referred to the Senate Committee on Finance.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/2168', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/2168', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s2168.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s2168is/html/BILLS-119s2168is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'tariffs_china') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'tariffs_china', 100, true,
      'yea_supports', 'Official title as introduced: "to amend the Harmonized Tariff Schedule of the United States to increase the rate of duty on unmanned aircraft imported from the People''s Republic of China." The introduced text, Sec. 3 "Duty increase for imports of unmanned aircraft from the People''s Republic of China," adds the higher duties. A yea uses tariffs to counter China.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2168is/html/BILLS-119s2168is.htm');
  END IF;
END $$;

-- H.R. 1229 · 119th · United States-Israel Defense Partnership Act of 2025 — israel_military_aid
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1229'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1229', 'United States-Israel Defense Partnership Act of 2025',
      'United States-Israel Defense Partnership Act of 2025', 'Expands U.S.-Israel defense cooperation, including counter-drone and anti-tunnel programs, and extends the authority for the U.S. war reserve weapons stockpile in Israel to 2029. Introduced 2025-02-12 and referred to the House Committees on Armed Services and Foreign Affairs.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1229', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1229', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1229.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1229ih/html/BILLS-119hr1229ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'israel_military_aid') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'israel_military_aid', 100, true,
      'yea_supports', 'Official title as introduced: "To enhance bilateral defense cooperation between the United States and Israel." The introduced text extends and modifies U.S.-Israel anti-tunnel and counter-drone cooperation (Secs. 4-5), and Sec. 7 "Extension of war reserves stockpile authority" moves the end date from January 1, 2027 to January 1, 2029. A yea continues U.S. military support for Israel.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1229ih/html/BILLS-119hr1229ih.htm');
  END IF;
END $$;

-- S. 554 · 119th · United States-Israel Defense Partnership Act of 2025 — israel_military_aid
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 554'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 554', 'United States-Israel Defense Partnership Act of 2025',
      'United States-Israel Defense Partnership Act of 2025', 'Expands U.S.-Israel defense cooperation, including counter-drone and anti-tunnel programs, and extends the authority for the U.S. war reserve weapons stockpile in Israel to 2029. Introduced 2025-02-12 and referred to the Senate Committee on Foreign Relations.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/554', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/554', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s554.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s554is/html/BILLS-119s554is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'israel_military_aid') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'israel_military_aid', 100, true,
      'yea_supports', 'Official title as introduced: "to enhance bilateral defense cooperation between the United States and Israel." The introduced text extends and modifies U.S.-Israel anti-tunnel and counter-drone cooperation, and Sec. 7 "Extension of war reserves stockpile authority" moves the end date from January 1, 2027 to January 1, 2029. A yea continues U.S. military support for Israel.', 'https://www.govinfo.gov/content/pkg/BILLS-119s554is/html/BILLS-119s554is.htm');
  END IF;
END $$;

-- H.R. 3565 · 119th · To provide for a limitation on the transfer of defense articles and defense services to Israel. — israel_military_aid
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 3565'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 3565', 'To provide for a limitation on the transfer of defense articles and defense services to Israel.',
      NULL, 'Bars the sale or transfer of certain U.S. weapons to Israel unless a law is passed naming the purposes they may be used for. Introduced 2025-05-21 and referred to the House Committee on Foreign Affairs.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/3565', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/3565', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr3565.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3565ih/html/BILLS-119hr3565ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'israel_military_aid') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'israel_military_aid', 100, true,
      'yea_opposes', 'Official title as introduced: "To provide for a limitation on the transfer of defense articles and defense services to Israel." The introduced text says the United States "may not sell, transfer, or authorize a license for the export of any defense article described in subsection (b)" to Israel unless a law is enacted identifying the specific purposes for their use. This key keeps U.S. military aid and arms sales to Israel, so a yea opposes it.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3565ih/html/BILLS-119hr3565ih.htm');
  END IF;
END $$;
