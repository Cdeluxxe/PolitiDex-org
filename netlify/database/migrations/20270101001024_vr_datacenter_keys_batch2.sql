-- ────────────────────────────────────────────────────────────────────────────
-- Data center keys, batch 2 (Dec 2026): 24 more bills on datacenter_water, datacenter_power and datacenter_growth
-- ────────────────────────────────────────────────────────────────────────────
-- MERGE ORDER. This is migration 20270101001024. Main's highest is 001023 (data center batch 1, #1615), so this
-- sorts after it. A migration that sorts before one already applied makes the Netlify preview fail; renumber this
-- one if main moves past it.
--
-- WHAT IT ADDS. No new keys. 24 introduced 119th Congress bills that are not on file get a vr_measures row (no roll
-- call, no position, no sponsor_id, no sponsorship row), as in 20270101001023. Each gets vr_measure_issues rows on
-- the data center keys. H.R. 5371 (119th, the spending law that ended the 2025 shutdown) is already on file and gets
-- one new row on cannabis_reform for its hemp section. Introduced bills have no vote, so no member score moves from
-- them. No scoring, threshold, ground-truth, Evidence Locker or publish rule changes.
--
-- DIRECTION (issue-map.js family comment). On datacenter_water and datacenter_power the chip states the protective
-- position, so yea_supports = a guardrail. On datacenter_growth, yea_supports = welcome the investment, so a ban, a
-- moratorium or removing an incentive is yea_opposes. On cannabis_reform, a rule that narrows legal hemp products is
-- yea_opposes.
--
-- THE SOURCE. Introduced text on GovInfo (enrolled text for H.R. 5371), read Dec 11-12, 2026; source_url is that text.
--
-- COLT'S CALLS (Dec 11, 2026 and Dec 12, 2026), applied here:
--   * Large-load wording is fine. S. 4559, H.R. 10579, S. 5199 and S. 4806 say "large load," not "data center," and are
--     scored as data center power bills. S. 4806 sets no cost rule but is scored anyway (cost isn't everything).
--   * Study and report bills are scored low (H.R. 9372 and H.R. 6529 at weight 30).
--   * Bills that remove incentives or tax breaks are growth Opposes: H.R. 10448, S. 5418, S. 5054, S. 5689.
--   * H.R. 5927 on datacenter_power is Opposes at weight 40 (it lets the President waive new emissions limits).
--   * H.R. 5371 Sec. 781 (hemp) is cannabis_reform Opposes at weight 70.
--   * S. 5889 (1-year moratorium) has no text yet and is skipped.
--   * BAAJA (S. 5653, enacted as H.R. 2347) Sec. 2114 is reporting only and already sits under the Sec. 2107 row at
--     weight 100 on datacenter_power; a measure holds one row per key, so no row is added. Sec. 2117 is tag-only on
--     datacenter_water in db/bill-topic-tags.json.
--
-- CLOSE CALLS (each one is also named in its own rationale): S. 3682 growth Opposes (queue can delay or deny
-- connection); H.R. 11175 growth Opposes (a new federal permit, not a ban); H.R. 9262 growth Opposes (a local control
-- bill); H.R. 9442 and S. 4214 (moratorium aimed at AI safety as well as data center impacts); S. 4806 (no cost rule);
-- H.R. 10467 (a fee that funds state programs); reporting-only rows at low or moderate weight.
--
-- GRADE IMPACT (information only). H.R. 5371 has roll calls (House rolls 281 and 285), so members who voted on it now
-- also read on cannabis_reform. The size of each change was not computed (no database access from the box). Every
-- other new row is on an introduced bill with no vote, so no member score moves from those.
--
-- Idempotent: an existing (measure_id, issue_key) pair is not inserted twice.
-- pack-generation: derived — every inserted row moves mappingVersion() in netlify/lib/vr-pack.ts.

-- H.R. 10809 · 119th · datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10809'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10809', 'Make Data Centers Pay Act',
      'Make Data Centers Pay Act', 'Would make data centers and high-density computing sites of 20 megawatts or more pay the full cost of the power and grid built to serve them.', DATE '2026-10-13', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10809', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10809', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10809.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10809ih/html/BILLS-119hr10809ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 100, true, 'yea_supports', 'Introduced text, Sec. 2 (new Federal Power Act Sec. 224(b)(1), (3), (4)): no part of the incremental cost of serving a covered load (data centers and high-density computing sites of 20 megawatts or more, including crypto mining) may be recovered from any other customer, recovery continues if the customer leaves early, and the utility must get financial assurances before building. This keeps costs off other customers, so a yea is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10809ih/html/BILLS-119hr10809ih.htm');
  END IF;
END $$;

-- H.R. 10467 · 119th · datacenter_power, datacenter_water
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10467'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10467', 'Data Center Fairness Fee Act of 2026',
      'Data Center Fairness Fee Act of 2026', 'Would charge data centers over 50 megawatts a fee on the electricity they use and send the money to state energy bill programs.', DATE '2026-09-16', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10467', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10467', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10467.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10467ih/html/BILLS-119hr10467ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 70, true, 'yea_supports', 'Introduced text, Sec. 2 (new Clean Air Act Sec. 139(a), (b), (d)): from 2027 EPA must charge the owner of each facility over 50 megawatts of computing capacity (data centers and crypto-mining sites) one cent per kilowatt-hour used, plus a charge on high-carbon power from 2028, and the money goes to states for low-income energy aid, efficiency and bill-cutting programs. Making data centers pay for the power they use is this key''s protective position, so a yea is scored Supports. Close call: it is a fee that funds state programs, not a rule that keeps grid costs off other customers, so the weight is 70.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10467ih/html/BILLS-119hr10467ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 30, false, 'yea_supports', 'Introduced text, Sec. 2 (new Clean Air Act Sec. 139(c)): EPA must set up a reporting program that requires monitoring and reporting of the facility''s electricity use, water consumption, greenhouse gas emissions and other data. Reporting only, so scored Supports at a low weight (close call).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10467ih/html/BILLS-119hr10467ih.htm');
  END IF;
END $$;

-- H.R. 6983 · 119th · datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 6983'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 6983', 'Preventing Rate Inflation in Consumer Energy Act',
      'Preventing Rate Inflation in Consumer Energy Act', 'Would require data centers using 50 megawatts or more to make all of their own electricity, mostly clean power by 2035 and fully clean by 2040.', DATE '2026-01-08', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/6983', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/6983', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr6983.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6983ih/html/BILLS-119hr6983ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 100, true, 'yea_supports', 'Introduced text, Sec. 2(a)-(c): "Each data center located in the United States shall generate all of the electricity the data center consumes each year," with at least 75 percent from clean sources from 2035 and 100 percent from 2040, and a civil penalty of up to $100,000 a day. It applies to data centers that use at least 50 megawatts a day. A data center that brings its own power does not draw on the shared grid, so a yea is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6983ih/html/BILLS-119hr6983ih.htm');
  END IF;
END $$;

-- S. 3852 · 119th · datacenter_power, datacenter_water
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 3852'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 3852', 'Guaranteeing Rate Insulation from Data Centers Act',
      'Guaranteeing Rate Insulation from Data Centers Act', 'Would require data centers of 20 megawatts or more to run off the grid, or prove they do not raise other customers'' rates.', DATE '2026-02-11', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/3852', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/3852', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s3852.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s3852is/html/BILLS-119s3852is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 100, true, 'yea_supports', 'Introduced text, Sec. 4(a)-(c), (f): 180 days after enactment a data center of 20 megawatts or more may not be built or run unless all its energy, including backup, comes from sources separate from the electric grid. Existing grid-connected data centers get up to 10 years if they hold a yearly Zero Rate Effect Certificate showing they do not raise ratepayers'' rates (or pay offsetting credits), with residential rates put first. The penalty is at least $1,000,000 a day. This keeps data center power costs off other customers, so a yea is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3852is/html/BILLS-119s3852is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 30, false, 'yea_supports', 'Introduced text, Sec. 5(a) and Sec. 3(8): the Energy Secretary must set a national requirement for data center owners to give the public estimates and past figures of "utility usage," and the bill''s definition of utility includes public water systems and treatment works. Reporting only, and water is covered only through that definition, so scored Supports at a low weight (close call).', 'https://www.govinfo.gov/content/pkg/BILLS-119s3852is/html/BILLS-119s3852is.htm');
  END IF;
END $$;

-- S. 3682 · 119th · datacenter_power, datacenter_growth
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 3682'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 3682', 'Power for the People Act of 2026',
      'Power for the People Act of 2026', 'Would set up data center grid queues and data center rate classes so data centers pay for the upgrades built to serve them.', DATE '2026-01-15', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/3682', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/3682', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s3682.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s3682is/html/BILLS-119s3682is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 100, true, 'yea_supports', 'Introduced text, Sec. 4(a)-(b), Sec. 5 and Sec. 6(a): FERC must order grid operators to run a data center queue that gives priority to data centers that bring their own new, mostly low-carbon supply, Sec. 5 assigns local transmission upgrade costs to the data center that caused them, and Sec. 6 (PURPA Sec. 111(d)(22)) has each state consider a data center rate class so data centers cover the full cost of upgrades. This keeps costs off other customers, so a yea is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3682is/html/BILLS-119s3682is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_growth', 40, false, 'yea_opposes', 'Introduced text, Sec. 4(a)(2) and 4(h): the queue rule may include "delaying or denying interconnection for a data center" if it would hurt grid reliability or the affordability of power for other users, and a data center may not connect until it has moved through the queue. That can slow new data centers, so a yea is scored Opposes. Close call: the stated aim is reliability and cost, not limiting data center growth, so the weight is 40.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3682is/html/BILLS-119s3682is.htm');
  END IF;
END $$;

-- H.R. 6529 · 119th · datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 6529'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 6529', 'Protecting Families from AI Data Center Energy Costs Act',
      'Protecting Families from AI Data Center Energy Costs Act', 'Would have FERC hold a conference and report on ways to protect home and small-business electric bills from large power users such as AI data centers.', DATE '2025-12-09', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/6529', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/6529', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr6529.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6529ih/html/BILLS-119hr6529ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 30, true, 'yea_supports', 'Introduced text, Sec. 2(a)-(b): within 90 days FERC must hold a technical conference on "strategies and rate structures for protecting residential and small commercial ratepayers from increased costs associated with large loads (including data centers used for artificial intelligence models)," then send Congress recommendations. A conference and report only, with no duty on data centers, so scored Supports at a low weight. The House Energy and Commerce Committee ordered it reported, 44-0, on July 21, 2026; that is a committee vote, not a floor vote.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6529ih/html/BILLS-119hr6529ih.htm');
  END IF;
END $$;

-- H.R. 9372 · 119th · datacenter_power, datacenter_water
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9372'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9372', 'Data Infrastructure Energy Measurement and Standards Act',
      'Data Infrastructure Energy Measurement and Standards Act', 'Would have NIST research how to measure the energy and water that data centers use and report to Congress on its progress.', DATE '2026-06-18', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9372', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9372', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9372.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9372ih/html/BILLS-119hr9372ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 30, true, 'yea_supports', 'Introduced text, Sec. 2(a)-(e): the National Institute of Standards and Technology must run a research program on best practices and standards for measuring energy and water use by data centers, study data gaps, brief Congress at 1 and 2 years, and may be paid $10,000,000 a year for 2027 through 2029. A measurement study with no duty or limit on data centers, so scored Supports at a low weight. The House Science Committee ordered it reported as a substitute, 34-1, on June 25, 2026; that is a committee vote, and the substitute text is not yet on GovInfo.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9372ih/html/BILLS-119hr9372ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 30, false, 'yea_supports', 'Introduced text, Sec. 2(a)-(b): the same NIST program covers measuring "energy and water use by data centers" and the data needed to forecast both. Study only, so scored Supports at a low weight.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9372ih/html/BILLS-119hr9372ih.htm');
  END IF;
END $$;

-- S. 4727 · 119th · datacenter_water, datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 4727'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 4727', 'Artificial Intelligence Environmental Impacts Act of 2026',
      'Artificial Intelligence Environmental Impacts Act of 2026', 'Would require AI data centers over 50 megawatts to report their environmental impacts to EPA each year and order an EPA study.', DATE '2026-06-09', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/4727', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/4727', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4727.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s4727is/html/BILLS-119s4727is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 60, true, 'yea_supports', 'Introduced text, Sec. 6(b)-(e): every AI data center operator (50 megawatts or more) must send EPA a yearly report on the full range of its environmental impacts, including water use, and EPA must post it publicly except trade secrets, with penalties for missing reports. Sec. 4 also orders an EPA study. A public accounting of data center water use is this key''s protective position, so a yea is scored Supports. Reports and a study, so the weight is moderate.', 'https://www.govinfo.gov/content/pkg/BILLS-119s4727is/html/BILLS-119s4727is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 40, false, 'yea_supports', 'Introduced text, Sec. 6(c)(1)(A)(i): the same yearly report must cover electricity use and capacity, power from the grid versus on-site and backup systems, and carbon intensity. Reporting only, so scored Supports at a low weight (close call).', 'https://www.govinfo.gov/content/pkg/BILLS-119s4727is/html/BILLS-119s4727is.htm');
  END IF;
END $$;

-- S. 4806 · 119th · datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 4806'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 4806', 'Promoting Oversight of Wholesale Energy Reliability Act',
      'Promoting Oversight of Wholesale Energy Reliability Act', 'Would give FERC authority over hooking large power users of 100 megawatts or more to the grid and have it set standard hookup rules.', DATE '2026-06-17', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/4806', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/4806', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4806.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s4806is/html/BILLS-119s4806is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 40, true, 'yea_supports', 'Introduced text, Sec. 2 (new Federal Power Act Sec. 201(h)(2)-(3)): FERC gets jurisdiction over connecting any large load facility (100 megawatts or more) to the interstate transmission grid and must issue standard hookup procedures and agreements within 18 months, while states keep siting and retail rate authority. It sets no cost rule and never says "data center," but standard oversight of the biggest new grid users is a guardrail, so it is scored; a yea is scored Supports at a moderate weight (close call).', 'https://www.govinfo.gov/content/pkg/BILLS-119s4806is/html/BILLS-119s4806is.htm');
  END IF;
END $$;

-- S. 5199 · 119th · datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5199'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5199', 'Guarding Ratepayers from Increased Demand-costs Savings Act of 2026',
      'Guarding Ratepayers from Increased Demand-costs Savings Act of 2026', 'Would make large power users of 150 megawatts or more pay for their own grid hookup facilities and post security for unpaid costs.', DATE '2026-07-30', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5199', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5199', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5199.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5199is/html/BILLS-119s5199is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 70, true, 'yea_supports', 'Introduced text, Sec. 2(a) (new Federal Power Act Sec. 224(c), (d)(2)(B), (d)(3)): within 1 year FERC must issue a rule for connecting large loads of 150 megawatts or more that directs 100 percent of the cost of their interconnection and direct-assignment facilities to the customer, requires payment or financial security so other customers are protected if the load does not go ahead, and assigns network upgrade costs to large loads, though those can be credited back against later service charges. This keeps most hookup costs off other customers, so a yea is scored Supports. Close call: the text says "large load," not "data center", and the credit-back rule keeps the weight at 70.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5199is/html/BILLS-119s5199is.htm');
  END IF;
END $$;

-- S. 4559 · 119th · datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 4559'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 4559', 'Energy Cost Fairness and Reliability Act of 2026',
      'Energy Cost Fairness and Reliability Act of 2026', 'Would make large power users over 50 megawatts pay all of their assigned grid upgrade costs and bring new power supply to connect.', DATE '2026-05-18', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/4559', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/4559', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4559.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s4559is/html/BILLS-119s4559is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 90, true, 'yea_supports', 'Introduced text, Sec. 3 (new Federal Power Act Sec. 224(b), (d)(1), (g)): within 1 year FERC must set a grid queue for large loads (over 50 megawatts) in which the customer pays 100 percent of study costs and 100 percent of assigned network upgrade costs, with no refund, credit or offset, must be able to cut back use when asked, and must bring new generating supply matched to its demand. Sec. 3(i) also lets the Energy Department collect data center energy and water data. This keeps grid costs off other customers, so a yea is scored Supports. Close call: the rules say "large load," not "data center".', 'https://www.govinfo.gov/content/pkg/BILLS-119s4559is/html/BILLS-119s4559is.htm');
  END IF;
END $$;

-- H.R. 10579 · 119th · datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10579'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10579', 'Energy Cost Fairness and Reliability Act of 2026',
      'Energy Cost Fairness and Reliability Act of 2026', 'Would make large power users over 50 megawatts pay all of their assigned grid upgrade costs and bring new power supply to connect.', DATE '2026-09-24', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10579', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10579', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10579.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10579ih/html/BILLS-119hr10579ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 90, true, 'yea_supports', 'Introduced text, Sec. 3 (new Federal Power Act Sec. 224(b), (d)(1), (g)): the House companion of S. 4559, with the same operative text. Within 1 year FERC must set a grid queue for large loads (over 50 megawatts) in which the customer pays 100 percent of study costs and 100 percent of assigned network upgrade costs, with no refund, credit or offset, must be able to cut back use when asked, and must bring new generating supply matched to its demand. This keeps grid costs off other customers, so a yea is scored Supports. Close call: the rules say "large load," not "data center".', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10579ih/html/BILLS-119hr10579ih.htm');
  END IF;
END $$;

-- H.R. 11175 · 119th · datacenter_power, datacenter_water, datacenter_growth
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 11175'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 11175', 'Federal Data Center Bill of Rights Act',
      'Federal Data Center Bill of Rights Act', 'Would require a federal Energy Department permit for data centers of 50 megawatts or more, with conditions on who pays for power, water and grid costs.', DATE '2026-12-01', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/11175', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/11175', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr11175.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11175ih/html/BILLS-119hr11175ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 90, true, 'yea_supports', 'Introduced text, Sec. 3(a)-(b): a new or existing data center of 50 megawatts or more must hold a permit from the Energy Department, and the permit must require the owner to "pay for the energy generation, transmission, energy distribution, gas, water, backup power, and environmental impacts" its building or running causes. Applications must also give expected energy demand and source and any cost agreements with utilities. This keeps costs off other customers, so a yea is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11175ih/html/BILLS-119hr11175ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 70, false, 'yea_supports', 'Introduced text, Sec. 3(b)(2)(D)-(E), 3(b)(3)(A), 3(c) and Sec. 4: a permit application must give the expected water demand and source, the permit must require the owner to pay for the water and environmental impacts it causes, the required environmental statement must cover water use, and data centers are added to the national water use assessment. Making data centers account for and pay for the water they draw is this key''s protective position, so a yea is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11175ih/html/BILLS-119hr11175ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_growth', 60, false, 'yea_opposes', 'Introduced text, Sec. 3(a)(1), 3(f)(1): no one may build a data center of 50 megawatts or more, or run one built after enactment, without a federal permit (existing ones from January 1, 2028), and the Secretary may not permit one on federal land. A new federal permit and fee is a new hurdle for the investment, so a yea is scored Opposes. Close call: the bill does not ban data centers (except on federal land) and says it will review them, so the weight is 60.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11175ih/html/BILLS-119hr11175ih.htm');
  END IF;
END $$;

-- H.R. 9939 · 119th · datacenter_growth
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9939'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9939', 'No AI Data Centers on Federal Lands Act',
      'No AI Data Centers on Federal Lands Act', 'Would ban AI data centers on federal land and order existing ones removed.', DATE '2026-07-23', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9939', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9939', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9939.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9939ih/html/BILLS-119hr9939ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_growth', 70, true, 'yea_opposes', 'Introduced text, Sec. 2(a)-(b): "the construction or operation of an Artificial Intelligence Data Center or associated infrastructure on Federal land is prohibited," and agencies must stop and remove existing ones within 30 days. Banning sites cuts against welcoming data center investment, so a yea is scored Opposes. Close call: it covers only federal land and only AI data centers as the bill defines them.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9939ih/html/BILLS-119hr9939ih.htm');
  END IF;
END $$;

-- H.R. 11002 · 119th · datacenter_growth
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 11002'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 11002', 'Protecting Our Public Lands from Data Centers Act of 2026',
      'Protecting Our Public Lands from Data Centers Act of 2026', 'Would ban building data centers on national forest and Interior Department land.', DATE '2026-11-11', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/11002', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/11002', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr11002.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11002ih/html/BILLS-119hr11002ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_growth', 60, true, 'yea_opposes', 'Introduced text, Sec. 2(b)-(c): "the construction of data centers on Federal land is prohibited," where federal land means National Forest System land and land the Interior Secretary manages (tribal land is excluded), and any later sale of federal land must revert to the United States if used for a data center. Banning sites cuts against welcoming data center investment, so a yea is scored Opposes. Close call: narrow to those federal lands.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11002ih/html/BILLS-119hr11002ih.htm');
  END IF;
END $$;

-- S. 5658 · 119th · datacenter_growth
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5658'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5658', 'A bill to prohibit the construction of data centers on Federal land, and for other purposes.',
      'A bill to prohibit the construction of data centers on Federal land, and for other purposes.', 'Would ban building data centers on national forest and Interior Department land.', DATE '2026-09-30', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5658', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5658', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5658.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5658is/html/BILLS-119s5658is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_growth', 60, true, 'yea_opposes', 'Introduced text, Sec. 1(b)-(c): the Senate companion of H.R. 11002 with the same text. "The construction of data centers on Federal land is prohibited," where federal land means National Forest System land and land the Interior Secretary manages (tribal land is excluded), and any later sale of federal land must revert to the United States if used for a data center. Banning sites cuts against welcoming data center investment, so a yea is scored Opposes. Close call: narrow to those federal lands.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5658is/html/BILLS-119s5658is.htm');
  END IF;
END $$;

-- H.R. 9442 · 119th · datacenter_growth, datacenter_water
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9442'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9442', 'Artificial Intelligence Data Center Moratorium Act',
      'Artificial Intelligence Data Center Moratorium Act', 'Would stop building or upgrading AI data centers until Congress passes AI safety, worker and community protection laws.', DATE '2026-06-24', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9442', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9442', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9442.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9442ih/html/BILLS-119hr9442ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_growth', 100, true, 'yea_opposes', 'Introduced text, Sec. 3(b): "the construction or upgrading of new or existing artificial intelligence data centers may not commence or proceed until" laws are enacted that require federal review of AI products, share AI gains with workers, and ensure data centers do not raise utility bills, harm the environment or take subsidies, and let affected communities approve or reject them. A stop on building is the opposite of welcoming the investment, so a yea is scored Opposes. Close call: the aim is AI safety as well as data center impacts.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9442ih/html/BILLS-119hr9442ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 30, false, 'yea_supports', 'Introduced text, Sec. 3(c)(2)(B): the Energy Secretary must send Congress and post quarterly reports on each AI data center that include its water usage. Reporting only, so scored Supports at a low weight (close call).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9442ih/html/BILLS-119hr9442ih.htm');
  END IF;
END $$;

-- S. 4214 · 119th · datacenter_growth, datacenter_water
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 4214'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 4214', 'Artificial Intelligence Data Center Moratorium Act',
      'Artificial Intelligence Data Center Moratorium Act', 'Would stop building or upgrading AI data centers until Congress passes AI safety, worker and community protection laws.', DATE '2026-03-25', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/4214', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/4214', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4214.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s4214is/html/BILLS-119s4214is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_growth', 100, true, 'yea_opposes', 'Introduced text, Sec. 3(b): the Senate companion of H.R. 9442 with the same text. "The construction or upgrading of new or existing artificial intelligence data centers may not commence or proceed until" laws are enacted that require federal review of AI products, share AI gains with workers, and ensure data centers do not raise utility bills, harm the environment or take subsidies, and let affected communities approve or reject them. A stop on building is the opposite of welcoming the investment, so a yea is scored Opposes. Close call: the aim is AI safety as well as data center impacts.', 'https://www.govinfo.gov/content/pkg/BILLS-119s4214is/html/BILLS-119s4214is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 30, false, 'yea_supports', 'Introduced text, Sec. 3(c)(2)(B): the Energy Secretary must send Congress and post quarterly reports on each AI data center that include its water usage. Reporting only, so scored Supports at a low weight (close call).', 'https://www.govinfo.gov/content/pkg/BILLS-119s4214is/html/BILLS-119s4214is.htm');
  END IF;
END $$;

-- H.R. 10448 · 119th · datacenter_growth
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10448'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10448', 'Reverse Big Ugly Tax Breaks for Data Centers Act',
      'Reverse Big Ugly Tax Breaks for Data Centers Act', 'Would end bonus depreciation and opportunity zone treatment for data centers over 50 megawatts.', DATE '2026-09-16', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10448', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10448', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10448.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10448ih/html/BILLS-119hr10448ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_growth', 70, true, 'yea_opposes', 'Introduced text, Sec. 2(a) and Sec. 3(a): new Internal Revenue Code Sec. 168(k)(2)(I) says "qualified property" shall not include qualified data center property (property in, or dedicated to, a data center over 50 megawatts), and Sec. 3 bars the same property from qualified opportunity zone business property. Taking away tax incentives cuts against welcoming data center investment, the same reading as S. 5055 and H.B. 507, so a yea is scored Opposes.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10448ih/html/BILLS-119hr10448ih.htm');
  END IF;
END $$;

-- S. 5418 · 119th · datacenter_growth
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5418'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5418', 'No Tax Breaks for Data Centers Act',
      'No Tax Breaks for Data Centers Act', 'Would bar data centers from counting as opportunity zone businesses for the tax break.', DATE '2026-09-16', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5418', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5418', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5418.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5418is/html/BILLS-119s5418is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_growth', 50, true, 'yea_opposes', 'Introduced text, Sec. 2(a): amends Internal Revenue Code Sec. 1400Z-2(d)(3)(A)(iii) by adding "and is not a data center," so a data center cannot be a qualified opportunity zone business. Taking away a tax incentive cuts against welcoming data center investment, the same reading as S. 5055 and H.B. 507, so a yea is scored Opposes. Weight 50: it removes only the opportunity zone break.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5418is/html/BILLS-119s5418is.htm');
  END IF;
END $$;

-- S. 5054 · 119th · datacenter_water, datacenter_growth, datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5054'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5054', 'Data Center Tax Accountability and Disclosure Act of 2026',
      'Data Center Tax Accountability and Disclosure Act of 2026', 'Would end bonus depreciation for AI data centers and require data centers of 25 megawatts or more to report water and power use.', DATE '2026-07-21', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5054', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5054', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5054.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5054is/html/BILLS-119s5054is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 80, true, 'yea_supports', 'Introduced text, Sec. 3(c)(1), (g): each operator of a data center of 25 megawatts or more must file a yearly report with the monthly gallons of water withdrawn or consumed, the source, the water usage effectiveness and any water rights or long-term supply deals, and a missed or false report can draw penalties of $50,000 to $100,000 a day. Making data centers account for the water they draw is this key''s protective position, so a yea is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5054is/html/BILLS-119s5054is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_growth', 60, false, 'yea_opposes', 'Introduced text, Sec. 2(a): adds "any property used in an AI data center" (at least 20 percent used for AI) to the property that gets no bonus depreciation, unless the building has a LEED Gold or Platinum rating or an equal standard. Taking away a tax incentive cuts against welcoming data center investment, the same reading as S. 5055, so a yea is scored Opposes.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5054is/html/BILLS-119s5054is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 50, false, 'yea_supports', 'Introduced text, Sec. 3(c)(2)-(3): the same yearly report must give monthly electricity use, peak demand, on-site generation and its emissions, long-term power contracts and backup power use. Reporting only, so scored Supports at a moderate weight, like H.R. 9825 in the last batch (close call).', 'https://www.govinfo.gov/content/pkg/BILLS-119s5054is/html/BILLS-119s5054is.htm');
  END IF;
END $$;

-- S. 5689 · 119th · datacenter_growth
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5689'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5689', 'Recapturing Excessive Corporate Largesse through Accountability and Incentive Measures Act',
      'Recapturing Excessive Corporate Largesse through Accountability and Incentive Measures Act', 'Would cut off federal aid and tax breaks for large AI data centers and tax any state or local incentive they receive.', DATE '2026-10-15', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5689', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5689', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5689.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5689is/html/BILLS-119s5689is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_growth', 90, true, 'yea_opposes', 'Introduced text, Sec. 2(a)-(b): a covered data center (100 megawatts or more with at least half AI chips) "shall not be eligible for any Federal grant, loan, loan guarantee, cooperative agreement, tax credit or deduction, exclusion, exemption, abatement, or other form of Federal financial assistance," and a new 100 percent excise tax applies to any state or local incentive it receives. Taking away incentives cuts against welcoming data center investment, the same reading as H.B. 507 and S. 5055, so a yea is scored Opposes.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5689is/html/BILLS-119s5689is.htm');
  END IF;
END $$;

-- H.R. 5927 · 119th · datacenter_growth, datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 5927'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 5927', 'Securing Reliable Power for Advanced Technologies Act',
      'Securing Reliable Power for Advanced Technologies Act', 'Would let the President fast-track permits and loans for large AI data centers and the power plants that serve them.', DATE '2025-11-07', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/5927', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/5927', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr5927.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5927ih/html/BILLS-119hr5927ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_growth', 80, true, 'yea_supports', 'Introduced text, Sec. 2(a) (new Defense Production Act Sec. 306(b), (c), (h)): the President may designate AI data centers of 50 megawatts or more, the baseload power plants and lines that serve them, and their fuel supply as priority national defense projects, with agencies reviewing at the same time on a schedule that ends in 2 years, one lead agency for environmental review, and Title III loans of up to 90 percent of project costs. Speeding and financing the buildout welcomes the investment, so a yea is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5927ih/html/BILLS-119hr5927ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 40, false, 'yea_opposes', 'Introduced text, Sec. 2(a) (new Defense Production Act Sec. 306(f)): the President may exempt a designated project from "new emissions limitations or operational requirements" made after the designation if needed for national defense. The key''s chip asks data centers not to worsen air pollution, so a yea that lets projects skip new limits is scored Opposes. Weight 40: the exemption is optional and narrow.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5927ih/html/BILLS-119hr5927ih.htm');
  END IF;
END $$;

-- H.R. 9262 · 119th · datacenter_growth
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9262'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9262', 'Local Control Protection Act',
      'Local Control Protection Act', 'Would protect local votes that block data centers from court challenge and tie data center tax credits to a local benefit agreement.', DATE '2026-06-11', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9262', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9262', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9262.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9262ih/html/BILLS-119hr9262ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_growth', 50, true, 'yea_opposes', 'Introduced text, Sec. 2, 3 and 4(a): a federal court has no jurisdiction over a challenge to a local government''s recorded vote to block a data center of 20 megawatts or more, federal agencies may not permit a data center whose developer is suing over a local denial, and federal tax credits for a data center developer require a public, enforceable agreement with the local government that covers taxes, infrastructure, monitoring and local hiring. This makes it easier for a locality to say no and adds a condition on incentives, so a yea is scored Opposes. Close call: it is also a local control bill, and it does not ban or limit data centers itself, so the weight is 50.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9262ih/html/BILLS-119hr9262ih.htm');
  END IF;
END $$;

-- H.R. 5371 · 119th · cannabis_reform (hemp, Sec. 781)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 5371'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'cannabis_reform: vr_measures H.R. 5371 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cannabis_reform') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'cannabis_reform', 70, false, 'yea_opposes',
       'Enrolled text, Div. B, Title VII, Sec. 781: effective 365 days after enactment, the federal hemp definition counts total THC including THCA and drops from "hemp" any final hemp-derived cannabinoid product that has more than 0.4 milligrams of total THC (and similar cannabinoids) per container or any cannabinoid made outside the plant, as well as any intermediate product sold directly to a consumer. That sharply narrows legal hemp products, which runs against this key''s legalize and decriminalize chip, so a yea is scored Opposes. Weight 70: one section of a large spending bill, but it changes what can be sold.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr5371enr/html/BILLS-119hr5371enr.htm');
  END IF;
END $$;
