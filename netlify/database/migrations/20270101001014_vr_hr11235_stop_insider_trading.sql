-- ────────────────────────────────────────────────────────────────────────────
-- H.R. 11235 (119th), Stop Insider Trading Act: its measure row and two scored sides (data only)
-- ────────────────────────────────────────────────────────────────────────────
-- MERGE ORDER. This is migration 20270101001014. #1587 (DOGE tag-only) uses 20270101001013. A migration
-- that sorts before one already applied makes the Netlify preview fail, so if this merges first,
-- #1587's migration has to be renumbered (or this one, if #1587 merges first and nothing else took 001014).
--
-- WHY ITS OWN PR. H.R. 11235 was held out of batch 4 (#1571 → #1573) because db/bill-record.json had no
-- official record for it. This PR carries that record (pulled from the Congress.gov API in GitHub Actions,
-- .github/workflows/bill-record-pull.yml) together with the rows below.
--
-- WHAT IT ADDS. H.R. 11235 is not yet in the Voting Record: its block creates the vr_measures row when
-- missing (status passed_house; the record's latest action is "Received in the Senate." on Dec. 10, 2026)
-- and maps stock_trading_ban (primary, 100) and gov_transparency (60), the same keys and weights as
-- H.R. 7008. Each side cites the bill's own section (Sec. 2, new 5 U.S.C. 13152(a) and (b)).
-- No roll call, vr_positions or member vote is written here. No new issue keys.
--
-- Idempotent: the measure is created only when missing; an existing (measure_id, issue_key, support_meaning)
-- is not inserted twice; each provision is guarded by NOT EXISTS on its label.
-- pack-generation: derived — every inserted vr_measure_issues row moves mappingVersion() in
--   netlify/lib/vr-pack.ts.

-- H.R. 11235 · 119th · as introduced Dec. 4, 2026, and passed by the House on Dec. 9, 2026 under suspension (296-126, Roll no. 346; GovInfo BILLS-119hr11235ih)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 11235' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 11235', 'Stop Insider Trading Act',
      'Stop Insider Trading Act', 'Would bar members of Congress, the President, the Vice President, Supreme Court justices and their spouses and dependent children from buying individual stocks, and require public notice before a sale.', 'passed_house',
      'https://www.congress.gov/bill/119th-congress/house-bill/11235', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/11235', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr11235.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11235ih/html/BILLS-119hr11235ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Bar on buying individual stocks') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Bar on buying individual stocks', 'Sec. 2 (new 5 U.S.C. 13152(a)): Sec. 2 adds 5 U.S.C. 13152(a), which bars members of Congress, the President, the Vice President, Supreme Court justices and their spouses and dependent children from buying covered investments, meaning stock in publicly traded companies and similar holdings.', 'stock_trading_ban', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11235ih/html/BILLS-119hr11235ih.htm', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'stock_trading_ban' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'stock_trading_ban', 100, true, 'yea_supports', 'Sec. 2 (new 5 U.S.C. 13152(a)). Sec. 2 adds 5 U.S.C. 13152(a), which bars members of Congress, the President, the Vice President, Supreme Court justices and their spouses and dependent children from buying covered investments, meaning stock in publicly traded companies and similar holdings. The House passed this text under suspension of the rules on December 9, 2026, 296-126 (Roll no. 346). H.R. 11235 mapping (Dec 2026); weights match H.R. 7008, the earlier Stop Insider Trading Act.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11235ih/html/BILLS-119hr11235ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Public notice before a stock sale') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Public notice before a stock sale', 'Sec. 2 (new 5 U.S.C. 13152(b)): Sec. 2 adds 5 U.S.C. 13152(b), which requires a public notice 7 to 14 days before a covered individual sells a covered investment, posted on a public website.', 'gov_transparency', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11235ih/html/BILLS-119hr11235ih.htm', 110);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_transparency' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 60, false, 'yea_supports', 'Sec. 2 (new 5 U.S.C. 13152(b)). Sec. 2 adds 5 U.S.C. 13152(b), which requires a public notice 7 to 14 days before a covered individual sells a covered investment, posted on a public website. The House passed this text under suspension of the rules on December 9, 2026, 296-126 (Roll no. 346). H.R. 11235 mapping (Dec 2026); weights match H.R. 7008, the earlier Stop Insider Trading Act.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11235ih/html/BILLS-119hr11235ih.htm');
  END IF;
END $$;
