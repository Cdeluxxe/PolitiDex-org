-- ────────────────────────────────────────────────────────────────────────────
-- Data center keys (Dec 2026): more sides on datacenter_water, datacenter_power and datacenter_growth
-- ────────────────────────────────────────────────────────────────────────────
-- MERGE ORDER. This is migration 20270101001023. Main's highest is 001022 (GMO key, #1612); 001020 (key
-- batch 11) and 001021 (DOGE, #1610) are also on main, so this sorts after all of them. Rebuilt as a fresh
-- PR (replaces #1609) so its preview database starts clean.
--
-- WHAT IT ADDS. No new keys. Seven introduced 119th Congress bills that are not on file get a vr_measures
-- row (no roll call, no position, no sponsor_id, no sponsorship row), as in 20270101001012. Each gets
-- vr_measure_issues rows on the three data center keys. S. 5055 is already on file and gets one new row.
-- Introduced bills have no vote, so no member score moves from them. No scoring, threshold, ground-truth,
-- Evidence Locker or publish rule changes.
--
-- DIRECTION (issue-map.js family comment). On datacenter_water and datacenter_power the chip states the
-- protective position, so yea_supports = a guardrail. On datacenter_growth, yea_supports = welcome the
-- investment, so removing an incentive is yea_opposes.
--
-- THE SOURCE. Introduced text on GovInfo, read Dec 11, 2026; source_url is that text.
--
-- CLOSE CALLS FOR COLT'S OK. S. 5055 Sec. 3 (Opposes on growth; main purpose is worker transition).
-- H.R. 10322 uses "large-load customer", not "data center". Reporting-only bills are scored Supports at
-- low weight (H.R. 9825 and S. 4213 on power, S. 5640 on power, H.R. 9019 on both keys).
-- LARGE LOAD NOTE (Colt, Dec 11, 2026): bills whose text says "large load" instead of "data center" (Utah S.B. 282,
-- H.R. 10322) are scored as data center power bills, because that is who the rules reach in practice.
-- Idempotent: an existing (measure_id, issue_key) pair is not inserted twice.
-- pack-generation: derived — every inserted row moves mappingVersion() in netlify/lib/vr-pack.ts.

-- H.R. 9825 · 119th · datacenter_water, datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9825'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9825', 'Data Center Water and Energy Transparency Act of 2026',
      'Data Center Water and Energy Transparency Act of 2026', 'Would require large data centers to report their energy and water use to states each year.', DATE '2026-07-22', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9825', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9825', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9825.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9825ih/html/BILLS-119hr9825ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 80, true, 'yea_supports', 'Introduced text, Sec. 3(a)(1): each data center operator must send its state a yearly report, for every data center of 25 megawatts or more, with monthly energy use, monthly water use and its source, and 5-year projections that include ways to cut both. Making data centers account for the water they draw is this key''s protective position, so a yea is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9825ih/html/BILLS-119hr9825ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 50, false, 'yea_supports', 'Introduced text, Sec. 3(a)(1): the same yearly state report must give monthly energy use and, for a data center that makes its own power on site, how it makes it. This is reporting only; it does not make data centers pay grid costs. Scored Supports at a low weight as a guardrail on the power side (close call).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9825ih/html/BILLS-119hr9825ih.htm');
  END IF;
END $$;

-- S. 4213 · 119th · datacenter_water, datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 4213'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 4213', 'Data Center Water and Energy Transparency Act of 2026',
      'Data Center Water and Energy Transparency Act of 2026', 'Would require large data centers to report their energy and water use to states each year.', DATE '2026-03-25', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/4213', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/4213', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4213.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s4213is/html/BILLS-119s4213is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 80, true, 'yea_supports', 'Introduced text, Sec. 3(a)(1): each data center operator must send its state a yearly report, for every data center of 25 megawatts or more, with monthly energy use, monthly water use and its source, and 5-year projections that include ways to cut both. Making data centers account for the water they draw is this key''s protective position, so a yea is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119s4213is/html/BILLS-119s4213is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 50, false, 'yea_supports', 'Introduced text, Sec. 3(a)(1): the same yearly state report must give monthly energy use and, for a data center that makes its own power on site, how it makes it. This is reporting only; it does not make data centers pay grid costs. Scored Supports at a low weight as a guardrail on the power side (close call).', 'https://www.govinfo.gov/content/pkg/BILLS-119s4213is/html/BILLS-119s4213is.htm');
  END IF;
END $$;

-- H.R. 10139 · 119th · datacenter_power, datacenter_water
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10139'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10139', 'Ratepayer Bill of Rights Act of 2026',
      'Ratepayer Bill of Rights Act of 2026', 'Would require large data centers to disclose their power and water use and to pay their own project costs instead of shifting them to ratepayers.', DATE '2026-08-24', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10139', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10139', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10139.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10139ih/html/BILLS-119hr10139ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 100, true, 'yea_supports', 'Introduced text, Sec. 2(b)(3): protected ratepayers have the right not to subsidize a covered data center; the company must pay all project-driven costs, sign a binding cost-recovery agreement and post financial security before construction, and no cost may be shifted through rates, riders or surcharges. This is the key''s "pay their own way" position, so a yea is scored Supports. Read through Sec. 2(b)(7); enforcement text after that was not reviewed.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10139ih/html/BILLS-119hr10139ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 90, false, 'yea_supports', 'Introduced text, Sec. 2(b)(4) and (5): before a final water-service commitment an independent assessment must confirm enough water remains for households, farms and businesses, including in a drought; a data center gets no priority over homes, hospitals or schools in a water emergency; and it may not draw from an overdrawn aquifer without an assessment showing no further harm. This is the key''s protective position, so a yea is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10139ih/html/BILLS-119hr10139ih.htm');
  END IF;
END $$;

-- H.R. 10322 · 119th · datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10322'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10322', 'Data Center Fair Share Act',
      'Data Center Fair Share Act', 'Would require electric rates to recover from very large power customers the full cost of grid upgrades built to serve them.', DATE '2026-09-08', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10322', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10322', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10322.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10322ih/html/BILLS-119hr10322ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 100, true, 'yea_supports', 'Introduced text, Sec. 2: adds a federal standard to PURPA Sec. 111(d) that a rate for a large-load customer (a non-residential customer of 100 megawatts or more at one site) must recover the full incremental cost of generation, transmission or distribution upgrades built to serve it, including if it cancels, and requires the customer to cover those costs up front. Sec. 3 withholds highway funds from states that do not act. This keeps those costs off other customers, so a yea is scored Supports. Close call: the text says "large-load customer," not "data center," though the title names data centers.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10322ih/html/BILLS-119hr10322ih.htm');
  END IF;
END $$;

-- S. 5028 · 119th · datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5028'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5028', 'Ratepayer Protection Act',
      'Ratepayer Protection Act', 'Would require electric rates to recover from very large data storage and computing customers the full cost of grid upgrades built to serve them.', DATE '2026-07-16', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5028', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5028', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5028.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5028is/html/BILLS-119s5028is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 100, true, 'yea_supports', 'Introduced text, Sec. 2: adds a federal standard to PURPA Sec. 111(d) that a rate for a large-load customer (100 megawatts or more, using power mainly for data storage and computing) must recover the full incremental cost of upgrades built to serve it, including if it cancels, and that the utility must get financial assurances before building. This keeps those costs off other customers, so a yea is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5028is/html/BILLS-119s5028is.htm');
  END IF;
END $$;

-- S. 5640 · 119th · datacenter_water, datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5640'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5640', 'Data Center Transparency Act of 2026',
      'Data Center Transparency Act of 2026', 'Would require public reports on how large data centers affect water, air and electricity use.', DATE '2026-09-30', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5640', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5640', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5640.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5640is/html/BILLS-119s5640is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 70, true, 'yea_supports', 'Introduced text, Sec. 2(b): every 3 months EPA must publish a report on water used by data centers of 50 megawatts or more, how they reuse it, and effects on local water supply, service and rates. A public accounting of data center water use is this key''s protective position, so a yea is scored Supports. Reports only, so the weight is moderate.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5640is/html/BILLS-119s5640is.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 40, false, 'yea_supports', 'Introduced text, Sec. 2(c): the Energy Information Administration must collect and publish twice a year each data center''s energy use, grid buildout for data centers, and effects on household energy bills. Reporting only, so scored Supports at a low weight (close call).', 'https://www.govinfo.gov/content/pkg/BILLS-119s5640is/html/BILLS-119s5640is.htm');
  END IF;
END $$;

-- H.R. 9019 · 119th · datacenter_water, datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9019'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9019', 'POWER Act',
      'POWER Act', 'Would require the Energy Department to report each year on water and electricity use by certain data centers.', DATE '2026-05-22', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9019', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9019', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9019.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9019ih/html/BILLS-119hr9019ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 40, true, 'yea_supports', 'Introduced text, Sec. 3: the Energy Secretary must report to Congress each year on water that covered data centers draw from public water systems, including reuse. Covered data centers are projects under Executive Order 14318. A report to Congress with no limit on use, so scored Supports at a low weight (close call).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9019ih/html/BILLS-119hr9019ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 30, false, 'yea_supports', 'Introduced text, Sec. 3(2)-(4): the same yearly report must say how many covered data centers make all their own power and what grid connection cost and who paid it. A report only, so scored Supports at a low weight (close call).', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9019ih/html/BILLS-119hr9019ih.htm');
  END IF;
END $$;

-- S. 5055 · 119th · datacenter_growth
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'senate' AND congress = 119 AND number = 'S. 5055'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'datacenter_growth: vr_measures S. 5055 (119th) not on file; skipped';
  ELSE
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'datacenter_growth', 60, false, 'yea_opposes', 'Introduced text, Sec. 3 adds a new exclusion in Internal Revenue Code Sec. 168(k)(9) so that property used in an AI data center (at least 20 percent used for AI) gets no bonus depreciation, and the added revenue goes to the National Workforce Transition Fund. Taking away a tax incentive cuts against welcoming data center investment, the same way H.B. 507 scored its bar on local incentives, so a yea is scored Opposes. Close call for Colt''s OK: the bill never says to block data centers, and its main purpose is worker transition.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5055is/html/BILLS-119s5055is.htm');
    END IF;
  END IF;
END $$;
-- ── Utah 2026GS data center bills that were filed and never passed ──
-- Colt approved mapping these on Dec 11, 2026 (they were left unmapped in 20261119000000). Mapping read from
-- the introduced text, as the 2023-2025 failed Utah bills were. Rows only: NO vr_positions rows. S.B. 282
-- had a committee vote (2-3-3, Feb 18, 2026) that is NOT recorded here; adding those positions would move
-- member scores and is a separate follow-up. S.B. 318 has no scored row (tag-only on datacenter_growth in
-- db/bill-topic-tags.json).

-- S.B. 282 · 2026GS · datacenter_power, datacenter_water (Colt's OK to map this failed bill, Dec 11, 2026)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 282' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'data center keys: vr_measures S.B. 282 (2026GS) not on file; skipped';
  ELSE
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'datacenter_power', 100, true, 'yea_supports', 'Introduced text, 54-26-301 and 54-26-302: a large load contract (a new or added electric load of 100 megawatts or more) must have the large load customer pay all incremental costs, show a net positive or neutral effect on reliability and on retail customer costs, and give financial security before the utility builds; the commission may approve it only if existing ratepayers do not bear those costs. This keeps costs off other customers, so a yea is scored Supports. Close call: the text says "large load," not "data center."', 'https://le.utah.gov/Session/2026/bills/introduced/SB0282.xml');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'datacenter_water', 30, false, 'yea_supports', 'Introduced text, 54-26-603: each large load customer must file a yearly resource use report with the Department of Natural Resources and its city or county, with estimated and then actual electricity and water use. Reporting only and tied to "large load" customers, so scored Supports at a low weight (close call).', 'https://le.utah.gov/Session/2026/bills/introduced/SB0282.xml');
    END IF;
  END IF;
END $$;

-- H.B. 585 · 2026GS · datacenter_power (Colt's OK to map this failed bill, Dec 11, 2026)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'H.B. 585' AND chamber = 'utah house'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'data center keys: vr_measures H.B. 585 (2026GS) not on file; skipped';
  ELSE
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'datacenter_power', 45, true, 'yea_supports', 'Introduced text, 54-27-201: an operator of a data center with a peak demand of 10 megawatts or more must report to the electric utility, before building and each year, its demand, energy use, and the share of its power from the utility versus self-generated (and the generation type); the utility reports totals to the commission, which reports to the Legislature (54-27-202, 54-27-301). Reporting only, so scored Supports at a moderate weight (close call).', 'https://le.utah.gov/Session/2026/bills/introduced/HB0585.xml');
    END IF;
  END IF;
END $$;

