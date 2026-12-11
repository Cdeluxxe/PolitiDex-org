-- ────────────────────────────────────────────────────────────────────────────
-- Big-bill deep mapping, batch 5 (Dec 2026): S. 1605 (117th), H.R. 7776 (117th), H.R. 4346 (117th), H.R. 3684 (117th)
-- ────────────────────────────────────────────────────────────────────────────
-- MERGE ORDER. This is migration 20270101001015. It sorts after 001012 (key sweep batch 2, merged), after
-- 001013 (#1587, DOGE tag-only, open) and after 001014 (left free for the H.R. 11235 record PR). Merge those first,
-- or renumber this file if it lands before them; a migration that sorts before an applied one fails the deploy.
--
-- WHAT IT ADDS (official enrolled texts on GovInfo, the text each recorded vote was on):
--   1. vr_measure_provisions rows (preview only; per-provision scoring is not live) naming the section
--      each topic rests on.
--   2. vr_measure_issues rows (is_primary = false, weight 20) for S. 1605, H.R. 7776, H.R. 4346 and H.R. 3684.
--   Rule (owner, Dec 9, 2026): a clear supports or opposes side plus a cited section is scored. Tag-only
--   (db/bill-topic-tags.json) is only for incidental mentions with no side or a section that cuts both ways.
--   H.R. 7776: only the Senate roll 396 (83-11) on the enrolled NDAA text is on file; the House roll on the
--   earlier rivers-and-harbors text stays declined. No new issue keys.
--
-- Idempotent: a missing measure raises a NOTICE and is skipped; an existing
-- (measure_id, issue_key, support_meaning) is not inserted twice; each provision is guarded by NOT EXISTS on its label.
-- pack-generation: derived — every inserted vr_measure_issues row moves mappingVersion() in
--   netlify/lib/vr-pack.ts.

-- S. 1605 · 117th · S. 1605 as enacted (National Defense Authorization Act for Fiscal Year 2022; GovInfo BILLS-117s1605enr)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'senate' AND congress = 117 AND number = 'S. 1605' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 5: vr_measures S. 1605 (117th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Ukraine Security Assistance Initiative for 2022') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Ukraine Security Assistance Initiative for 2022', 'Div. A, Sec. 1232: Sec. 1232 extends the Ukraine Security Assistance Initiative into fiscal year 2022 and authorizes $300,000,000 for it.', 'ukraine_aid', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117s1605enr/html/BILLS-117s1605enr.htm', 300);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'ukraine_aid' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'ukraine_aid', 20, false, 'yea_supports', 'Div. A, Sec. 1232. Sec. 1232 extends the Ukraine Security Assistance Initiative into fiscal year 2022 and authorizes $300,000,000 for it. This is the enacted text. Batch 5 section mapping (Dec 2026); weight 20, the lowest weight this bills other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-117s1605enr/html/BILLS-117s1605enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Taiwan defense ties and policy') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Taiwan defense ties and policy', 'Div. A, Secs. 1246, 1247: Sec. 1246 states the sense of Congress backing defense ties with Taiwan under the Taiwan Relations Act and the Six Assurances, and Sec. 1247 makes it U.S. policy to keep the ability to resist a takeover of Taiwan by force.', 'taiwan_support', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117s1605enr/html/BILLS-117s1605enr.htm', 310);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'taiwan_support' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'taiwan_support', 20, false, 'yea_supports', 'Div. A, Secs. 1246, 1247. Sec. 1246 states the sense of Congress backing defense ties with Taiwan under the Taiwan Relations Act and the Six Assurances, and Sec. 1247 makes it U.S. policy to keep the ability to resist a takeover of Taiwan by force. This is the enacted text. Batch 5 section mapping (Dec 2026); weight 20, the lowest weight this bills other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-117s1605enr/html/BILLS-117s1605enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Basic needs allowance and 12 weeks of parental leave') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Basic needs allowance and 12 weeks of parental leave', 'Div. A, Secs. 601, 621: Sec. 601 creates a basic needs allowance for low-income members on active service, and Sec. 621 gives covered members up to 12 weeks of parental leave.', 'military_pay_families', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117s1605enr/html/BILLS-117s1605enr.htm', 320);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'military_pay_families' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'military_pay_families', 20, false, 'yea_supports', 'Div. A, Secs. 601, 621. Sec. 601 creates a basic needs allowance for low-income members on active service, and Sec. 621 gives covered members up to 12 weeks of parental leave. This is the enacted text. Batch 5 section mapping (Dec 2026); weight 20, the lowest weight this bills other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-117s1605enr/html/BILLS-117s1605enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Military child development centers') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Military child development centers', 'Div. B, Sec. 2816: Sec. 2816 requires safety inspections of military child development centers and steps to make more child care available for the children of military personnel.', 'child_care', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117s1605enr/html/BILLS-117s1605enr.htm', 330);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'child_care' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'child_care', 20, false, 'yea_supports', 'Div. B, Sec. 2816. Sec. 2816 requires safety inspections of military child development centers and steps to make more child care available for the children of military personnel. This is the enacted text. Batch 5 section mapping (Dec 2026); weight 20, the lowest weight this bills other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-117s1605enr/html/BILLS-117s1605enr.htm');
  END IF;
END $$;

-- H.R. 7776 · 117th · H.R. 7776 as enacted (James M. Inhofe National Defense Authorization Act for Fiscal Year 2023; GovInfo BILLS-117hr7776enr)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 117 AND number = 'H.R. 7776' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 5: vr_measures H.R. 7776 (117th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'End of the COVID-19 vaccine mandate for troops') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'End of the COVID-19 vaccine mandate for troops', 'Div. A, Sec. 525: Sec. 525 requires the Defense Secretary to rescind, within 30 days, the mandate that members of the Armed Forces be vaccinated against COVID-19.', 'medical_freedom', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr7776enr/html/BILLS-117hr7776enr.htm', 300);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'medical_freedom' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'medical_freedom', 20, false, 'yea_supports', 'Div. A, Sec. 525. Sec. 525 requires the Defense Secretary to rescind, within 30 days, the mandate that members of the Armed Forces be vaccinated against COVID-19. This is the enacted text. Batch 5 section mapping (Dec 2026); weight 20, the lowest weight this bills other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr7776enr/html/BILLS-117hr7776enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Ukraine Security Assistance Initiative rewrite') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Ukraine Security Assistance Initiative rewrite', 'Div. A, Sec. 1241: Sec. 1241 rewrites the Ukraine Security Assistance Initiative so its funds can give security aid, training, equipment and intelligence support to Ukraines military and other forces under its government, including aircraft.', 'ukraine_aid', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr7776enr/html/BILLS-117hr7776enr.htm', 310);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'ukraine_aid' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'ukraine_aid', 20, false, 'yea_supports', 'Div. A, Sec. 1241. Sec. 1241 rewrites the Ukraine Security Assistance Initiative so its funds can give security aid, training, equipment and intelligence support to Ukraines military and other forces under its government, including aircraft. This is the enacted text. Batch 5 section mapping (Dec 2026); weight 20, the lowest weight this bills other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr7776enr/html/BILLS-117hr7776enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Taiwan security capabilities and drawdown authority') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Taiwan security capabilities and drawdown authority', 'Div. E, Secs. 5502, 5505: Sec. 5502 sets up a program to modernize Taiwans security capabilities against aggression by the Peoples Republic of China, including a regional stockpile of up to $100,000,000 a year, and Sec. 5505 adds drawdown authority to send Taiwan defense items.', 'taiwan_support', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr7776enr/html/BILLS-117hr7776enr.htm', 320);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'taiwan_support' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'taiwan_support', 20, false, 'yea_supports', 'Div. E, Secs. 5502, 5505. Sec. 5502 sets up a program to modernize Taiwans security capabilities against aggression by the Peoples Republic of China, including a regional stockpile of up to $100,000,000 a year, and Sec. 5505 adds drawdown authority to send Taiwan defense items. This is the enacted text. Batch 5 section mapping (Dec 2026); weight 20, the lowest weight this bills other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr7776enr/html/BILLS-117hr7776enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Child care fee discount and center investments') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Child care fee discount and center investments', 'Div. A, Sec. 642; Div. B, Sec. 2871: Sec. 642 lets the Defense Department give military child care employees a parent fee discount, and Sec. 2871 sets aside facility funds to improve child development centers.', 'child_care', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr7776enr/html/BILLS-117hr7776enr.htm', 330);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'child_care' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'child_care', 20, false, 'yea_supports', 'Div. A, Sec. 642; Div. B, Sec. 2871. Sec. 642 lets the Defense Department give military child care employees a parent fee discount, and Sec. 2871 sets aside facility funds to improve child development centers. This is the enacted text. Batch 5 section mapping (Dec 2026); weight 20, the lowest weight this bills other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr7776enr/html/BILLS-117hr7776enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Iron Dome and cooperative missile defense') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Iron Dome and cooperative missile defense', 'Div. A, Sec. 1659: Sec. 1659 makes up to $80,000,000 of fiscal year 2023 Missile Defense Agency funds available to Israel to buy Iron Dome components, along with co-development and co-production of Israeli cooperative missile defense programs.', 'israel_military_aid', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr7776enr/html/BILLS-117hr7776enr.htm', 340);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'israel_military_aid' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'israel_military_aid', 20, false, 'yea_supports', 'Div. A, Sec. 1659. Sec. 1659 makes up to $80,000,000 of fiscal year 2023 Missile Defense Agency funds available to Israel to buy Iron Dome components, along with co-development and co-production of Israeli cooperative missile defense programs. This is the enacted text. Batch 5 section mapping (Dec 2026); weight 20, the lowest weight this bills other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr7776enr/html/BILLS-117hr7776enr.htm');
  END IF;
END $$;

-- H.R. 4346 · 117th · H.R. 4346 as enacted (Chips and Science Act; GovInfo BILLS-117hr4346enr)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 117 AND number = 'H.R. 4346' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 5: vr_measures H.R. 4346 (117th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Expansion clawback and foreign talent program ban') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Expansion clawback and foreign talent program ban', 'Div. A, Sec. 103; Div. B, Sec. 10632: Sec. 103 requires each CHIPS award recipient to agree not to expand chip making in a foreign country of concern, such as China, and adds an expansion clawback; Sec. 10632 makes federal research agencies bar staff on research awards from joining malign foreign talent recruitment programs.', 'china_policy', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr4346enr/html/BILLS-117hr4346enr.htm', 300);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'china_policy' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'china_policy', 20, false, 'yea_supports', 'Div. A, Sec. 103; Div. B, Sec. 10632. Sec. 103 requires each CHIPS award recipient to agree not to expand chip making in a foreign country of concern, such as China, and adds an expansion clawback; Sec. 10632 makes federal research agencies bar staff on research awards from joining malign foreign talent recruitment programs. This is the enacted text. Batch 5 section mapping (Dec 2026); weight 20, the lowest weight this bills other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr4346enr/html/BILLS-117hr4346enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Advanced nuclear technology research and demonstration') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Advanced nuclear technology research and demonstration', 'Div. B, Sec. 10781: Sec. 10781 creates a Department of Energy program to research, develop and demonstrate advanced nuclear reactor technologies.', 'nuclear_power', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr4346enr/html/BILLS-117hr4346enr.htm', 310);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'nuclear_power' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'nuclear_power', 20, false, 'yea_supports', 'Div. B, Sec. 10781. Sec. 10781 creates a Department of Energy program to research, develop and demonstrate advanced nuclear reactor technologies. This is the enacted text. Batch 5 section mapping (Dec 2026); weight 20, the lowest weight this bills other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr4346enr/html/BILLS-117hr4346enr.htm');
  END IF;
END $$;

-- H.R. 3684 · 117th · H.R. 3684 as enacted (Infrastructure Investment and Jobs Act; GovInfo BILLS-117hr3684enr)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 117 AND number = 'H.R. 3684' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 5: vr_measures H.R. 3684 (117th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Abandoned mine cleanup funds') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Abandoned mine cleanup funds', 'Div. D, Secs. 40701, 40704: Sec. 40701 authorizes $11,293,000,000 for the Abandoned Mine Reclamation Fund, and Sec. 40704 sets up a program to inventory, assess and reclaim abandoned hardrock mines.', 'mine_cleanup', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr3684enr/html/BILLS-117hr3684enr.htm', 300);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'mine_cleanup' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'mine_cleanup', 20, false, 'yea_supports', 'Div. D, Secs. 40701, 40704. Sec. 40701 authorizes $11,293,000,000 for the Abandoned Mine Reclamation Fund, and Sec. 40704 sets up a program to inventory, assess and reclaim abandoned hardrock mines. This is the enacted text. Batch 5 section mapping (Dec 2026); weight 20, the lowest weight this bills other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr3684enr/html/BILLS-117hr3684enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Civil nuclear credit program') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Civil nuclear credit program', 'Div. D, Sec. 40323: Sec. 40323 creates a civil nuclear credit program that pays certified nuclear reactors in competitive power markets to keep running.', 'nuclear_power', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr3684enr/html/BILLS-117hr3684enr.htm', 310);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'nuclear_power' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'nuclear_power', 20, false, 'yea_supports', 'Div. D, Sec. 40323. Sec. 40323 creates a civil nuclear credit program that pays certified nuclear reactors in competitive power markets to keep running. This is the enacted text. Batch 5 section mapping (Dec 2026); weight 20, the lowest weight this bills other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr3684enr/html/BILLS-117hr3684enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'State and local cybersecurity grants') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'State and local cybersecurity grants', 'Div. G, Sec. 70612: Sec. 70612 creates a State and Local Cybersecurity Grant Program under the Homeland Security Act to help state and local governments defend against cyber threats.', 'cybersecurity', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr3684enr/html/BILLS-117hr3684enr.htm', 320);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cybersecurity' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'cybersecurity', 20, false, 'yea_supports', 'Div. G, Sec. 70612. Sec. 70612 creates a State and Local Cybersecurity Grant Program under the Homeland Security Act to help state and local governments defend against cyber threats. This is the enacted text. Batch 5 section mapping (Dec 2026); weight 20, the lowest weight this bills other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr3684enr/html/BILLS-117hr3684enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Western water storage and conveyance projects') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Western water storage and conveyance projects', 'Div. D, Secs. 40901, 40902: Sec. 40901 authorizes $1,150,000,000 for water storage, groundwater storage and conveyance projects for fiscal years 2022 through 2026, and Sec. 40902 sets the rules for which projects can be funded.', 'water_storage', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr3684enr/html/BILLS-117hr3684enr.htm', 330);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water_storage' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water_storage', 20, false, 'yea_supports', 'Div. D, Secs. 40901, 40902. Sec. 40901 authorizes $1,150,000,000 for water storage, groundwater storage and conveyance projects for fiscal years 2022 through 2026, and Sec. 40902 sets the rules for which projects can be funded. This is the enacted text. Batch 5 section mapping (Dec 2026); weight 20, the lowest weight this bills other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr3684enr/html/BILLS-117hr3684enr.htm');
  END IF;
END $$;
