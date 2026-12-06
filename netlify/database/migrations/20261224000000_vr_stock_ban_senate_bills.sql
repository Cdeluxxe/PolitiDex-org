-- ────────────────────────────────────────────────────────────────────────────
-- S. 1879 and S. 4134 (119th) — Ban Congressional Stock Trading Act, and
-- Stop Insider Trading Act — curated stock_trading_ban directions
-- ────────────────────────────────────────────────────────────────────────────
-- WHAT IT ADDS. Two vr_measures rows and two vr_measure_issues rows. No
-- vr_positions, no roll call, no member vote, and no score input. These two
-- bills already have pages (People's Mandate record + the bill job's tagger,
-- which attached stock_trading_ban but sets no direction). On /i/stock_trading_ban
-- they therefore sat under Neutral ("no reading is on file yet"), while the
-- House-passed Stop Insider Trading Act already has a curated yea_supports
-- reading and sits under Supports. This files the same kind of reading for
-- the two Senate bills, from their official titles and texts.
--
-- THE SOURCE, READ 2026-12-05 from GovInfo (Congress.gov HTML pages returned
-- 403 to this box; BILLSTATUS and introduced bill text are the official
-- record keepers the repo already uses):
--
--   S. 1879, introduced 2025-05-22, pending in the Senate Homeland Security
--   and Governmental Affairs Committee. Short title: Ban Congressional Stock
--   Trading Act. Official title as introduced: "A bill to amend chapter 131
--   of title 5, United States Code, to require Members of Congress and their
--   spouses and dependent children to place certain assets into blind trusts,
--   and for other purposes." Introduced text (BILLS-119s1879is), Sec. 2,
--   adds 5 U.S.C. ch. 131 subch. IV requiring covered investments (securities,
--   commodities, futures, and comparable synthetic interests) of Members,
--   spouses, and dependent children to be placed in a qualified blind trust.
--   No CRS summary is on file. Source pages:
--     https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s1879.xml
--     https://www.govinfo.gov/content/pkg/BILLS-119s1879is/html/BILLS-119s1879is.htm
--     https://www.congress.gov/bill/119th-congress/senate-bill/1879
--
--   S. 4134, introduced 2026-03-18, pending in the same committee. Short
--   title: Stop Insider Trading Act. Official title as introduced: "A bill
--   to amend chapter 131 of title 5, United States Code, to require certain
--   restrictions on stocks for Members of Congress and their spouses and
--   dependents, and for other purposes." Introduced text (BILLS-119s4134is)
--   Sec. 13152(a): "no covered individual may purchase a covered investment."
--   Sec. 13152(b) requires public notice before a sale. The CRS summary on
--   file says the bill "generally prohibits Members of Congress and their
--   spouses and dependent children from purchasing stocks and requires public
--   notice before these individuals may sell stocks." CRS also lists the
--   House-passed bill of the same short title as a related bill; that House
--   measure's mapping is not touched here. Source pages:
--     https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4134.xml
--     https://www.govinfo.gov/content/pkg/BILLS-119s4134is/html/BILLS-119s4134is.htm
--     https://www.congress.gov/bill/119th-congress/senate-bill/4134
--
-- WHY yea_supports, weight 100, primary. Both bills' official titles and
-- introduced texts restrict or ban Members' (and household) stock trading —
-- a blind-trust placement requirement, and a purchase ban with a sale-notice
-- rule. That is this key's subject, so a Yea advances it. Each is filed as
-- the primary row, the same weight as the House-passed Stop Insider Trading
-- Act's stock_trading_ban row. No other issue key is added.
--
-- WHAT IT DOES NOT DO. No sponsorship or cosponsorship rows, so member scores
-- do not move. No Senate cloture or other roll call is invented (a 53-47
-- cloture failure on 2026-09-30, record vote 253, is the related House
-- measure's action, not this Senate bill's own actions list). The corpus
-- copy of the two rows is db/vr-issue-seed.json; the short effect lines are
-- _DOS_EFFECT['S. 1879|119|stock_trading_ban'] and
-- ['S. 4134|119|stock_trading_ban'] in consistency.js. Pinned by
-- scripts/test-stock-ban-senate-direction.mjs.
--
-- Idempotent: each block selects its measure first and creates it only when
-- missing; the mapping is guarded by NOT EXISTS.
--
-- pack-generation: derived — up to 2 vr_measure_issues rows below, each
--   guarded by NOT EXISTS so a re-run is a no-op. Every row that lands moves
--   mappingVersion() in netlify/lib/vr-pack.ts, so every member pack built on
--   the old mapping is retired by its key.

-- S. 1879 · 119th · Ban Congressional Stock Trading Act — stock_trading_ban
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 1879'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 1879', 'Ban Congressional Stock Trading Act',
      'Ban Congressional Stock Trading Act', 'Requires Members of Congress and their spouses and dependent children to place certain assets into qualified blind trusts. Introduced 2025-05-22 and referred to the Senate Committee on Homeland Security and Governmental Affairs.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/1879', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/1879', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s1879.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s1879is/html/BILLS-119s1879is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'stock_trading_ban') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'stock_trading_ban', 100, true,
      'yea_supports', 'The introduced text, short-titled the Ban Congressional Stock Trading Act, amends chapter 131 of title 5 to require Members of Congress and their spouses and dependent children to place covered investments (securities, commodities, futures, and comparable synthetic interests) into a qualified blind trust. Official title as introduced: "to require Members of Congress and their spouses and dependent children to place certain assets into blind trusts." A yea is a direct vote for the congressional stock-trading ban.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1879is/html/BILLS-119s1879is.htm');
  END IF;
END $$;

-- S. 4134 · 119th · Stop Insider Trading Act — stock_trading_ban
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 4134'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 4134', 'Stop Insider Trading Act',
      'Stop Insider Trading Act', 'Generally prohibits Members of Congress and their spouses and dependent children from purchasing stocks (covered investments) and requires public notice before a sale. Introduced 2026-03-18 and referred to the Senate Committee on Homeland Security and Governmental Affairs.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/4134', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/4134', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4134.xml', 'mappingReadFrom', 'introduced', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s4134is/html/BILLS-119s4134is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues
                  WHERE measure_id = m_id AND issue_key = 'stock_trading_ban') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary,
      support_meaning, rationale, source_url)
    VALUES (m_id, 'stock_trading_ban', 100, true,
      'yea_supports', 'The introduced text, short-titled the Stop Insider Trading Act, adds 5 U.S.C. 13152(a): "no covered individual may purchase a covered investment," covering Members of Congress and their spouses and dependent children, and 13152(b) requires public notice before a sale. Official title as introduced: "to require certain restrictions on stocks for Members of Congress and their spouses and dependents." The CRS summary says the bill "generally prohibits Members of Congress and their spouses and dependent children from purchasing stocks." A yea is a direct vote for the congressional stock-trading ban.', 'https://www.govinfo.gov/content/pkg/BILLS-119s4134is/html/BILLS-119s4134is.htm');
  END IF;
END $$;
