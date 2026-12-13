-- ────────────────────────────────────────────────────────────────────────────
-- Data center keys, batch 3 (Dec 2026): more bills on datacenter_water, datacenter_power, datacenter_growth and gov_transparency
-- ────────────────────────────────────────────────────────────────────────────
-- MERGE ORDER. This is migration 20270101001031. Main's highest was 001030 when this was renumbered (#1623, key batch 13;
-- #1624 deep map batch 9 is 001029). A migration that sorts before one already applied makes the Netlify preview fail;
-- renumber this one if main moves past it.
--
-- WHAT IT ADDS. No new keys. 9 119th Congress bills that are not on file get a vr_measures row (no roll call, no
-- position, no sponsor_id, no sponsorship row), as in 20270101001024. Seven bills already on file get new rows:
-- H.R. 11175, S. 5054 and S. 3852 (gov_transparency, the batch 2 follow-up), Utah S.B. 318 (2026GS, gov_transparency),
-- and the FY2026 NDAA texts S. 1071 (enacted) and S. 2296 (Senate-passed), whose Sec. 1531 / Sec. 1625 data center
-- planning paragraph gets low-weight rows on datacenter_water and datacenter_power. 15 unique bills in all.
-- No scoring, threshold, ground-truth, Evidence Locker or publish rule changes.
--
-- DIRECTION (issue-map.js family comment). On datacenter_water and datacenter_power the chip states the protective
-- position, so yea_supports = a guardrail. On datacenter_growth, yea_supports = welcome the investment, so a ban, a
-- moratorium or a hurdle to connecting is yea_opposes. On gov_transparency, yea_supports = more disclosure.
--
-- THE SOURCE. GovInfo bill text (introduced; engrossed for H.R. 9340; enrolled for S. 1071; Senate-passed for
-- S. 2296) and le.utah.gov introduced text for S.B. 318, read Dec 12, 2026; source_url is that text.
--
-- COLT'S CALLS applied: large-load wording scores on datacenter_power; study and report bills score low (30);
-- failed Utah 2026GS bills are mapped from introduced text (approved Dec 11, 2026; S.B. 282 and H.B. 585 were
-- already mapped in 20270101001023, so only S.B. 318 is added). S. 5889 (1-year moratorium) still has no text on
-- GovInfo or in its bill status record and is skipped again.
--
-- CLOSE CALLS (each is also named in its own rationale): H.R. 9340 at 70 (a PURPA "consider" standard, not a
-- mandate); H.R. 8241 growth Opposes 40 (same as S. 3682); S. 4506 (a voluntary tax credit that also covers other
-- industries); H.R. 5227 (study that also asks how to speed permits); the NDAA rows at weight 20.
--
-- GRADE IMPACT (information only). S. 1071 (House roll 320, 2025; Senate roll 648, 2025) and S. 2296 (Senate
-- passage, 2025) already have roll calls on file, so members who voted on them now also read on datacenter_water
-- and datacenter_power at weight 20. H.R. 9340 passed the House 417-3 (roll 312, Sep 16, 2026) and failed Senate
-- cloture on the motion to proceed 57-43 (roll 254, Sep 30, 2026), but those roll calls are NOT added here; until
-- they are ingested no score moves from it. Every other new row is on an introduced or failed bill with no vote on
-- file. The size of each change was not computed (no database access from the box).
--
-- Idempotent: an existing (measure_id, issue_key) pair is not inserted twice.
-- pack-generation: derived — every inserted row moves mappingVersion() in netlify/lib/vr-pack.ts.

-- H.R. 9340 · 119th · datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9340'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9340', 'Ratepayer Protection Act',
      'Ratepayer Protection Act', 'Would have each state consider a rule making data center customers of 100 megawatts or more pay the full cost of the grid upgrades they need.', DATE '2026-06-18', 'passed_house',
      'https://www.congress.gov/bill/119th-congress/house-bill/9340', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9340', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9340.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9340eh/html/BILLS-119hr9340eh.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 70, true, 'yea_supports', 'Engrossed text (passed the House), Sec. 2(a) (new PURPA Sec. 111(d)(22)): a rate for a large-load customer (a site of 100 megawatts or more used mainly for data storage and computing) shall be designed to recover from that customer the full, incremental cost of any generation, transmission or distribution upgrade needed to serve it, including if it leaves early, and the utility must get financial assurances before building. Keeping costs off other customers is this key''s protective position, so a yea is scored Supports. Close call: under PURPA, states and utilities must consider and decide on the standard (Sec. 2(b)), not adopt it, so the weight is 70.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9340eh/html/BILLS-119hr9340eh.htm');
  END IF;
END $$;

-- H.R. 8033 · 119th · datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 8033'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 8033', 'No Harm Data Centers Act',
      'No Harm Data Centers Act', 'Would give federal regulators the power to set the power rates of data centers over 50 megawatts and bar passing their grid costs to other customers.', DATE '2026-03-20', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/8033', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/8033', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr8033.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8033ih/html/BILLS-119hr8033ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 100, true, 'yea_supports', 'Introduced text, Sec. 3(b) (new Federal Power Act Sec. 224(a)-(c)): FERC gets sole authority over retail rates from covered utilities to data centers with peak demand over 50 megawatts; those rates must include the full cost of transmission, distribution and generation built to connect and serve data centers, and no covered utility may shift those costs onto any customer other than a data center. This keeps costs off other customers, so a yea is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8033ih/html/BILLS-119hr8033ih.htm');
  END IF;
END $$;

-- H.R. 8241 · 119th · datacenter_power, datacenter_growth
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 8241'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 8241', 'Power for the People Act of 2026',
      'Power for the People Act of 2026', 'Would set up data center grid queues and rate classes so data centers over 50 megawatts pay for the grid upgrades built to serve them.', DATE '2026-04-09', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/8241', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/8241', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr8241.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8241ih/html/BILLS-119hr8241ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 100, true, 'yea_supports', 'Introduced text (House companion of S. 3682), Secs. 4, 5 and 6: grid operators must set up data center load queues that favor data centers that bring their own power and pay for needed upgrades, utilities must give data centers their own rate class, and local transmission upgrade costs that would not be needed but for the data center are allocated to that data center. This keeps costs off other customers, so a yea is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8241ih/html/BILLS-119hr8241ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_growth', 40, false, 'yea_opposes', 'Introduced text, Sec. 4: the data center load queue may include delaying or denying interconnection for a data center if the grid operator finds it is likely to hurt grid reliability, resource adequacy or the affordability of power for other customers. That can slow new data centers, so a yea is scored Opposes. Close call (same as S. 3682): the stated aim is reliability and cost, not limiting growth, so the weight is 40.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8241ih/html/BILLS-119hr8241ih.htm');
  END IF;
END $$;

-- H.R. 8488 · 119th · gov_transparency
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 8488'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 8488', 'AI Data Center Site Selection Transparency Act of 2026',
      'AI Data Center Site Selection Transparency Act of 2026', 'Would require AI data center developers to tell local officials and the public about planned sites and to limit secrecy deals.', DATE '2026-04-23', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/8488', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/8488', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr8488.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8488ih/html/BILLS-119hr8488ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 60, true, 'yea_supports', 'Introduced text, Sec. 2(a)(1): at least 180 days before a definitive step, a developer of an AI-focused data center must disclose the site and its estimated resource needs and environmental impact to local elected officials and the public, must limit non-disclosure agreements, and may not use one with a government entity or about public resources; the FTC enforces it (Sec. 2(b)). That requires more disclosure, so a yea is scored Supports. Weight 60: it reaches private developers'' dealings with local governments, not public officials'' own conduct.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8488ih/html/BILLS-119hr8488ih.htm');
  END IF;
END $$;

-- H.R. 10004 · 119th · datacenter_water
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10004'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10004', 'Defending Our Energy and Water Act',
      'Defending Our Energy and Water Act', 'Would add water protection rules, including water-efficient cooling, to the requirements for new federal and military data centers.', DATE '2026-07-30', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10004', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10004', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10004.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10004ih/html/BILLS-119hr10004ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 60, true, 'yea_supports', 'Introduced text, Sec. 2(a)(1): the minimum requirements for new federal agency data centers must be revised to include protections for water resources, including the most water efficient cooling systems; Sec. 2(b) adds to Defense Department energy targets a duty to integrate water efficiency technologies at data centers and minimize their effect on water resources. That is a water guardrail, so a yea is scored Supports. Weight 60: it covers government data centers only.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10004ih/html/BILLS-119hr10004ih.htm');
  END IF;
END $$;

-- S. 4506 · 119th · datacenter_water
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 4506'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 4506', 'Advancing Water Reuse Act',
      'Advancing Water Reuse Act', 'Would create a 30 percent tax credit for water recycling projects, including onsite water recycling at data centers.', DATE '2026-05-13', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/4506', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/4506', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4506.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s4506is/html/BILLS-119s4506is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 40, true, 'yea_supports', 'Introduced text, Sec. 2(a) (new Internal Revenue Code Sec. 48F(a), (c)(1)): a 30 percent credit for qualifying water reuse projects, which include installing an onsite water recycling system in a data center or replacing freshwater such as groundwater with recycled water. Cutting the freshwater data centers draw fits this key''s protective position, so a yea is scored Supports. Close call: it is a voluntary tax credit, not a limit, and it also covers factories and food plants, so the weight is 40.', 'https://www.govinfo.gov/content/pkg/BILLS-119s4506is/html/BILLS-119s4506is.htm');
  END IF;
END $$;

-- H.R. 10321 · 119th · datacenter_water, datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10321'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10321', 'Responsible Data Center Siting Act of 2026',
      'Responsible Data Center Siting Act of 2026', 'Would have the Energy Department publish best practices for where to build data centers, weighing grid, power price, water and community impacts.', DATE '2026-09-08', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10321', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10321', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10321.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10321ih/html/BILLS-119hr10321ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 30, true, 'yea_supports', 'Introduced text, Sec. 2(b)(2), (c), (d): the Energy Department''s public siting best practices must weigh a data center''s water use, including water available to local residents, and list site traits and locations that keep those harms low. Guidance only, with no duty on data centers, so scored Supports at a low weight.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10321ih/html/BILLS-119hr10321ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 30, false, 'yea_supports', 'Introduced text, Sec. 2(b)(1), (c), (d): the same best practices must weigh a data center''s effect on the grid, including changes in consumer electricity prices and new transmission needed to serve it. Guidance only, so scored Supports at a low weight.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10321ih/html/BILLS-119hr10321ih.htm');
  END IF;
END $$;

-- H.R. 7858 · 119th · datacenter_water, datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 7858'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 7858', 'Data Center Community Impact Act',
      'Data Center Community Impact Act', 'Would have the Energy Department study how data centers affect nearby low-income and minority communities, including water and power use.', DATE '2026-03-05', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/7858', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/7858', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr7858.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7858ih/html/BILLS-119hr7858ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_water') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_water', 30, true, 'yea_supports', 'Introduced text, Sec. 3(a), (b)(1): the Energy Department, with EPA, Commerce, FERC and CEQ, must study the effect of data centers on nearby low-income and minority communities, including the water data centers consume and how it affects local supplies and drought-prone areas. Study only, so scored Supports at a low weight.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7858ih/html/BILLS-119hr7858ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 30, false, 'yea_supports', 'Introduced text, Sec. 3(b)(2): the same study must cover the energy data centers use, how much comes from fossil fuels and the effect on peak load on the grid. Study only, so scored Supports at a low weight.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7858ih/html/BILLS-119hr7858ih.htm');
  END IF;
END $$;

-- H.R. 5227 · 119th · datacenter_power
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 5227'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 5227', 'Unleashing Low-Cost Rural AI Act',
      'Unleashing Low-Cost Rural AI Act', 'Would have a national lab study how AI and data center growth affect U.S. energy supply, costs to consumers, and water and land use.', DATE '2025-09-09', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/5227', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/5227', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr5227.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5227ih/html/BILLS-119hr5227ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', 30, true, 'yea_supports', 'Introduced text, Sec. 2(a), (b)(3), (d): a national lab must study the impact of AI and data center growth on energy supply, including energy costs, supply reliability, water use and cost to consumers, and report in 180 days. Study only, so scored Supports at a low weight. Close call: Sec. 2(b)(5) also asks how to speed up environmental review and permits for data centers, which leans toward growth.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr5227ih/html/BILLS-119hr5227ih.htm');
  END IF;
END $$;

-- H.R. 11175 · 119th · gov_transparency (already on file)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 11175'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'data center batch 3: vr_measures H.R. 11175 (119th) not on file; skipped';
  ELSE
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'gov_transparency', 50, false, 'yea_supports', 'Introduced text, Sec. 3(b)(3)(E) and (c)(2): a person holding a federal data center permit may not seek a non-disclosure agreement with anyone who is not its employee or job applicant, and the environmental statements and comments on each covered data center must be made public. That requires more disclosure, so a yea is scored Supports. Weight 50: it is one part of a permit bill whose main subject is cost and siting.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11175ih/html/BILLS-119hr11175ih.htm');
    END IF;
  END IF;
END $$;

-- S. 5054 · 119th · gov_transparency (already on file)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5054'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'data center batch 3: vr_measures S. 5054 (119th) not on file; skipped';
  ELSE
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'gov_transparency', 40, false, 'yea_supports', 'Introduced text, Sec. 3(f)(1): no nondisclosure or confidentiality agreement may prevent, limit, delay or penalize disclosure of the information the bill requires data centers to report to federal agencies or an electing state. That protects required disclosure, so a yea is scored Supports. Weight 40: one subsection of a tax and reporting bill.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5054is/html/BILLS-119s5054is.htm');
    END IF;
  END IF;
END $$;

-- S. 3852 · 119th · gov_transparency (already on file)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 3852'
   LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'data center batch 3: vr_measures S. 3852 (119th) not on file; skipped';
  ELSE
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'gov_transparency', 50, false, 'yea_supports', 'Introduced text, Sec. 5(b) and (c): data center owners must publicly disclose any purchase or lease of land to build or expand a data center, including related deals with any government entity, and both owners and utilities must publicly disclose utility service deals for a data center, including subsidies, credits and discounts. That requires more disclosure, so a yea is scored Supports. Weight 50: one section of a grid cost bill.', 'https://www.govinfo.gov/content/pkg/BILLS-119s3852is/html/BILLS-119s3852is.htm');
    END IF;
  END IF;
END $$;

-- S. 1071 · 119th · datacenter_water, datacenter_power (already on file, has roll calls; every row with this number)
DO $$
DECLARE m record;
BEGIN
  FOR m IN SELECT id FROM vr_measures WHERE number = 'S. 1071' AND congress = 119 LOOP
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m.id AND issue_key = 'datacenter_water') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES (m.id, 'datacenter_water', 20, false, 'yea_supports', 'Enrolled text (P.L. 119-60), Sec. 1531: the Defense high-performance computing roadmap must give, for each data center to be built or expanded on a military installation, projected electricity and water use, the effects of its power and water needs on the installation and surrounding community, and strategies to prevent disruptions to local public utility services. A yea enacts that planning duty, so it is scored Supports. Weight 20: one planning paragraph inside a defense authorization.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1071enr/html/BILLS-119s1071enr.htm');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m.id AND issue_key = 'datacenter_power') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES (m.id, 'datacenter_power', 20, false, 'yea_supports', 'Enrolled text (P.L. 119-60), Sec. 1531: the same roadmap paragraph requires projected electricity use for each new or expanded data center on a military installation and strategies to prevent disruptions to local public utility services. Planning only, so scored Supports at weight 20: one paragraph inside a defense authorization.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1071enr/html/BILLS-119s1071enr.htm');
    END IF;
  END LOOP;
END $$;

-- S. 2296 · 119th · datacenter_water, datacenter_power (already on file, has roll calls; every row with this number)
DO $$
DECLARE m record;
BEGIN
  FOR m IN SELECT id FROM vr_measures WHERE number = 'S. 2296' AND congress = 119 LOOP
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m.id AND issue_key = 'datacenter_water') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES (m.id, 'datacenter_water', 20, false, 'yea_supports', 'Senate-passed text, Sec. 1625: the Defense high-performance computing roadmap must give, for any data center to be built or expanded on a military installation, projected electricity and water use, the impact of its power and water needs on the installation and surrounding community, and strategies to prevent disruptions to local utility services. A yea backs that planning duty, so it is scored Supports. Weight 20: one planning paragraph inside a defense authorization.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2296es/html/BILLS-119s2296es.htm');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m.id AND issue_key = 'datacenter_power') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES (m.id, 'datacenter_power', 20, false, 'yea_supports', 'Senate-passed text, Sec. 1625: the same roadmap paragraph requires projected electricity use for data centers on military installations and strategies to prevent disruptions to local utility services. Planning only, so scored Supports at weight 20: one paragraph inside a defense authorization.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2296es/html/BILLS-119s2296es.htm');
    END IF;
  END LOOP;
END $$;

-- S.B. 318 · 2026GS · gov_transparency (Colt's OK to map this failed bill, Dec 11, 2026)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE number = 'S.B. 318' AND chamber = 'utah senate'
     AND external_ids->>'utahSession' = '2026GS' LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'data center batch 3: vr_measures S.B. 318 (2026GS) not on file; skipped';
  ELSE
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'gov_transparency', 70, false, 'yea_supports', 'Introduced text, Secs. 1-3 (10-8-95(2), 17-60-509(2), 63G-2-109(2)): a municipality, a county or a state agency, or an agent of one, may not enter into a non-disclosure agreement with a prospective data center of 20 megawatts or more. That requires more disclosure, the mirror of H.B. 507 (2026GS), which protected such agreements and is scored Opposes on this key, so a yea is scored Supports. Colt approved mapping this failed bill on Dec 11, 2026.', 'https://le.utah.gov/Session/2026/bills/introduced/SB0318.xml');
    END IF;
  END IF;
END $$;
