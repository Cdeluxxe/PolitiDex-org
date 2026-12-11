-- ────────────────────────────────────────────────────────────────────────────
-- Big-bill deep mapping, batch 4 (Dec 2026): H.R. 2670 (118th), H.R. 5009 (118th), H.R. 1968 (119th), H.R. 471 (119th), H.R. 11235 (119th)
-- ────────────────────────────────────────────────────────────────────────────
-- MERGE ORDER. This is migration 20270101001011. It sorts after 001010 (batch 3, merged). Key batch 10 may use 001012.
--
-- WHAT IT ADDS (official texts on GovInfo, the text each recorded vote was on):
--   1. vr_measure_provisions rows (preview only; per-provision scoring is not live) naming the section
--      each topic rests on.
--   2. vr_measure_issues rows (is_primary = false, weight 20) for H.R. 2670, H.R. 5009, H.R. 1968 and H.R. 471.
--   3. H.R. 11235 (Stop Insider Trading Act, passed the House 296-126, Roll no. 346 on Dec. 9, 2026) is not yet in
--      the Voting Record: its block creates the vr_measures row when missing (status passed_house) and maps
--      stock_trading_ban (primary, 100) and gov_transparency (60), the same keys and weights as H.R. 7008.
--      No roll call, vr_positions or member vote is written here.
--   Rule (owner, Dec 9, 2026): a clear supports or opposes side plus a cited section is scored. Tag-only
--   (db/bill-topic-tags.json) is only for incidental mentions with no side or a section that cuts both ways.
--   Minor-level effects (noted in each rationale): H.R. 2670 immig_fentanyl (Sec. 1013), H.R. 5009 edu_parental (Sec. 599B).
--   No new issue keys.
--
-- Idempotent: a missing measure (other than H.R. 11235) raises a NOTICE and is skipped; an existing
-- (measure_id, issue_key, support_meaning) is not inserted twice; each provision is guarded by NOT EXISTS on its label.
-- pack-generation: derived — every inserted vr_measure_issues row moves mappingVersion() in
--   netlify/lib/vr-pack.ts.

-- H.R. 2670 · 118th · H.R. 2670 as enacted (National Defense Authorization Act for Fiscal Year 2024; GovInfo BILLS-118hr2670enr)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 118 AND number = 'H.R. 2670' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 4: vr_measures H.R. 2670 (118th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'DEI hiring freeze, pay cap and CRT funding bar') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'DEI hiring freeze, pay cap and CRT funding bar', 'Div. A, Secs. 529B, 576, 1101: Sec. 529B bars new DEI positions and filling DEI vacancies at the Defense Department until a GAO study is done, Sec. 576 bars funds in the Act from being used to endorse critical race theory at Defense Department schools and in military training, and Sec. 1101 caps pay for civilian DEI jobs at the GS-10 level.', 'end_dei', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-118hr2670enr/html/BILLS-118hr2670enr.htm', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'end_dei' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'end_dei', 20, false, 'yea_supports', 'Div. A, Secs. 529B, 576, 1101. Sec. 529B bars new DEI positions and filling DEI vacancies at the Defense Department until a GAO study is done, Sec. 576 bars funds in the Act from being used to endorse critical race theory at Defense Department schools and in military training, and Sec. 1101 caps pay for civilian DEI jobs at the GS-10 level. This is the enacted text. Batch 4 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-118hr2670enr/html/BILLS-118hr2670enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Ukraine Security Assistance Initiative extension') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Ukraine Security Assistance Initiative extension', 'Div. A, Sec. 1241: Sec. 1241 extends the Ukraine Security Assistance Initiative to December 31, 2026 and authorizes $300,000,000 for it in each of fiscal years 2024 and 2025.', 'ukraine_aid', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-118hr2670enr/html/BILLS-118hr2670enr.htm', 110);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'ukraine_aid' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'ukraine_aid', 20, false, 'yea_supports', 'Div. A, Sec. 1241. Sec. 1241 extends the Ukraine Security Assistance Initiative to December 31, 2026 and authorizes $300,000,000 for it in each of fiscal years 2024 and 2025. This is the enacted text. Batch 4 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-118hr2670enr/html/BILLS-118hr2670enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Taiwan defense ties and cyber cooperation') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Taiwan defense ties and cyber cooperation', 'Div. A, Secs. 1307, 1308, 1518: Sec. 1307 states the sense of Congress on defense ties with Taiwan, Sec. 1308 adds oversight of the Taiwan Enhanced Resilience Act security programs, and Sec. 1518 directs the Defense Department to seek military cybersecurity cooperation with Taiwan.', 'taiwan_support', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-118hr2670enr/html/BILLS-118hr2670enr.htm', 120);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'taiwan_support' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'taiwan_support', 20, false, 'yea_supports', 'Div. A, Secs. 1307, 1308, 1518. Sec. 1307 states the sense of Congress on defense ties with Taiwan, Sec. 1308 adds oversight of the Taiwan Enhanced Resilience Act security programs, and Sec. 1518 directs the Defense Department to seek military cybersecurity cooperation with Taiwan. This is the enacted text. Batch 4 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-118hr2670enr/html/BILLS-118hr2670enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Sea-launched nuclear cruise missile and Sentinel silos') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Sea-launched nuclear cruise missile and Sentinel silos', 'Div. A, Secs. 1640, 1641; Div. C, Sec. 3101: Sec. 1640 requires a program to develop a nuclear-armed, sea-launched cruise missile, Sec. 1641 requires at least 150 operable Sentinel missile silos at each of three bases, and Sec. 3101 authorizes funds for the National Nuclear Security Administration.', 'nuclear_weapons', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-118hr2670enr/html/BILLS-118hr2670enr.htm', 130);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'nuclear_weapons' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'nuclear_weapons', 20, false, 'yea_supports', 'Div. A, Secs. 1640, 1641; Div. C, Sec. 3101. Sec. 1640 requires a program to develop a nuclear-armed, sea-launched cruise missile, Sec. 1641 requires at least 150 operable Sentinel missile silos at each of three bases, and Sec. 3101 authorizes funds for the National Nuclear Security Administration. This is the enacted text. Batch 4 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-118hr2670enr/html/BILLS-118hr2670enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Higher target funding for military child care') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Higher target funding for military child care', 'Div. A, Sec. 582: Sec. 582 raises the target funding level for military child care to not less than 115 percent of the level set in 10 U.S.C. 1791.', 'child_care', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-118hr2670enr/html/BILLS-118hr2670enr.htm', 140);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'child_care' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'child_care', 20, false, 'yea_supports', 'Div. A, Sec. 582. Sec. 582 raises the target funding level for military child care to not less than 115 percent of the level set in 10 U.S.C. 1791. This is the enacted text. Batch 4 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-118hr2670enr/html/BILLS-118hr2670enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Parental leave for reserve members') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Parental leave for reserve members', 'Div. A, Sec. 601: Sec. 601 gives members of certain reserve components parental leave of up to 12 inactive-duty training periods in the year after a birth or adoption.', 'military_pay_families', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-118hr2670enr/html/BILLS-118hr2670enr.htm', 150);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'military_pay_families' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'military_pay_families', 20, false, 'yea_supports', 'Div. A, Sec. 601. Sec. 601 gives members of certain reserve components parental leave of up to 12 inactive-duty training periods in the year after a birth or adoption. This is the enacted text. Batch 4 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-118hr2670enr/html/BILLS-118hr2670enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Defense strategy to disrupt fentanyl trafficking') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Defense strategy to disrupt fentanyl trafficking', 'Div. A, Sec. 1013: Sec. 1013 requires the Defense Secretary to develop a strategy to address national security threats caused by fentanyl trafficking. Minor-level effect.', 'immig_fentanyl', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-118hr2670enr/html/BILLS-118hr2670enr.htm', 160);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'immig_fentanyl' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'immig_fentanyl', 20, false, 'yea_supports', 'Div. A, Sec. 1013. Sec. 1013 requires the Defense Secretary to develop a strategy to address national security threats caused by fentanyl trafficking. Minor-level effect. This is the enacted text. Batch 4 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-118hr2670enr/html/BILLS-118hr2670enr.htm');
  END IF;
END $$;

-- H.R. 5009 · 118th · H.R. 5009 as enacted (Servicemember Quality of Life Improvement and National Defense Authorization Act for Fiscal Year 2025; GovInfo BILLS-118hr5009enr)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 118 AND number = 'H.R. 5009' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 4: vr_measures H.R. 5009 (118th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'New basic pay tables from April 2025') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'New basic pay tables from April 2025', 'Div. A, Sec. 601: Sec. 601 sets new monthly basic pay rates for each pay grade of the uniformed services, effective April 1, 2025.', 'military_pay_families', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-118hr5009enr/html/BILLS-118hr5009enr.htm', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'military_pay_families' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'military_pay_families', 20, false, 'yea_supports', 'Div. A, Sec. 601. Sec. 601 sets new monthly basic pay rates for each pay grade of the uniformed services, effective April 1, 2025. This is the enacted text. Batch 4 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-118hr5009enr/html/BILLS-118hr5009enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Child care worker pay and fees') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Child care worker pay and fees', 'Div. A, Secs. 583, 633: Sec. 583 requires competitive pay for civilian child care workers at military child development centers, and Sec. 633 requires reduced fees at those centers for the children of child care employees.', 'child_care', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-118hr5009enr/html/BILLS-118hr5009enr.htm', 110);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'child_care' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'child_care', 20, false, 'yea_supports', 'Div. A, Secs. 583, 633. Sec. 583 requires competitive pay for civilian child care workers at military child development centers, and Sec. 633 requires reduced fees at those centers for the children of child care employees. This is the enacted text. Batch 4 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-118hr5009enr/html/BILLS-118hr5009enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'DEI hiring freeze and CRT funding bar') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'DEI hiring freeze and CRT funding bar', 'Div. A, Secs. 559E, 1115: Sec. 1115 bars new DEI positions and filling DEI vacancies at the Defense Department until a GAO study is done, and Sec. 559E bars funds in the Act from being used to endorse critical race theory at Defense Department schools and in military training.', 'end_dei', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-118hr5009enr/html/BILLS-118hr5009enr.htm', 120);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'end_dei' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'end_dei', 20, false, 'yea_supports', 'Div. A, Secs. 559E, 1115. Sec. 1115 bars new DEI positions and filling DEI vacancies at the Defense Department until a GAO study is done, and Sec. 559E bars funds in the Act from being used to endorse critical race theory at Defense Department schools and in military training. This is the enacted text. Batch 4 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-118hr5009enr/html/BILLS-118hr5009enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Parent notice of third-grade reading gaps') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Parent notice of third-grade reading gaps', 'Div. A, Sec. 599B: Sec. 599B requires Defense Department elementary schools to notify parents when a student is not reading at grade level at the end of third grade. Minor-level effect.', 'edu_parental', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-118hr5009enr/html/BILLS-118hr5009enr.htm', 130);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'edu_parental' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'edu_parental', 20, false, 'yea_supports', 'Div. A, Sec. 599B. Sec. 599B requires Defense Department elementary schools to notify parents when a student is not reading at grade level at the end of third grade. Minor-level effect. This is the enacted text. Batch 4 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-118hr5009enr/html/BILLS-118hr5009enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Taiwan Security Cooperation Initiative') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Taiwan Security Cooperation Initiative', 'Div. A, Secs. 1322, 1323: Sec. 1323 sets up the Taiwan Security Cooperation Initiative to give Taiwan''s military and security forces assistance, and Sec. 1322 allows a joint military trauma care program with Taiwan.', 'taiwan_support', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-118hr5009enr/html/BILLS-118hr5009enr.htm', 140);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'taiwan_support' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'taiwan_support', 20, false, 'yea_supports', 'Div. A, Secs. 1322, 1323. Sec. 1323 sets up the Taiwan Security Cooperation Initiative to give Taiwan''s military and security forces assistance, and Sec. 1322 allows a joint military trauma care program with Taiwan. This is the enacted text. Batch 4 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-118hr5009enr/html/BILLS-118hr5009enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Public list of Chinese military companies') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Public list of Chinese military companies', 'Div. A, Sec. 1346: Sec. 1346 widens the public reporting of Chinese military companies operating in the United States, including a reason for each company added or removed.', 'china_policy', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-118hr5009enr/html/BILLS-118hr5009enr.htm', 150);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'china_policy' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'china_policy', 20, false, 'yea_supports', 'Div. A, Sec. 1346. Sec. 1346 widens the public reporting of Chinese military companies operating in the United States, including a reason for each company added or removed. This is the enacted text. Batch 4 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-118hr5009enr/html/BILLS-118hr5009enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Nuclear bombers, sea-launched missile and Sentinel') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Nuclear bombers, sea-launched missile and Sentinel', 'Div. A, Secs. 1626, 1627, 1629; Div. C, Sec. 3101: Sec. 1626 lets the Air Force convert B-52 bombers back to carry nuclear weapons, Sec. 1627 updates the nuclear-armed sea-launched cruise missile program, Sec. 1629 sets oversight rules for the Sentinel missile program, and Sec. 3101 authorizes funds for the National Nuclear Security Administration.', 'nuclear_weapons', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-118hr5009enr/html/BILLS-118hr5009enr.htm', 160);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'nuclear_weapons' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'nuclear_weapons', 20, false, 'yea_supports', 'Div. A, Secs. 1626, 1627, 1629; Div. C, Sec. 3101. Sec. 1626 lets the Air Force convert B-52 bombers back to carry nuclear weapons, Sec. 1627 updates the nuclear-armed sea-launched cruise missile program, Sec. 1629 sets oversight rules for the Sentinel missile program, and Sec. 3101 authorizes funds for the National Nuclear Security Administration. This is the enacted text. Batch 4 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-118hr5009enr/html/BILLS-118hr5009enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Defense AI initiatives') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Defense AI initiatives', 'Div. A, Secs. 1531, 1533, 1534: Sec. 1531 sets up an initiative to make military AI systems easier to use, Sec. 1533 covers budgeting for AI data, and Sec. 1534 evaluates AI-enabled systems.', 'military_cyber_ai', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-118hr5009enr/html/BILLS-118hr5009enr.htm', 170);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'military_cyber_ai' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'military_cyber_ai', 20, false, 'yea_supports', 'Div. A, Secs. 1531, 1533, 1534. Sec. 1531 sets up an initiative to make military AI systems easier to use, Sec. 1533 covers budgeting for AI data, and Sec. 1534 evaluates AI-enabled systems. This is the enacted text. Batch 4 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-118hr5009enr/html/BILLS-118hr5009enr.htm');
  END IF;
END $$;

-- H.R. 1968 · 119th · H.R. 1968 as enacted (Full-Year Continuing Appropriations and Extensions Act, 2025; GovInfo BILLS-119hr1968enr)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 1968' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 4: vr_measures H.R. 1968 (119th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Delay of Medicaid DSH payment cuts') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Delay of Medicaid DSH payment cuts', 'Div. B, Title II, Sec. 2401: Sec. 2401 delays the scheduled cuts to Medicaid payments for hospitals that serve many low-income patients (DSH payments), moving them out through 2028.', 'medicaid', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1968enr/html/BILLS-119hr1968enr.htm', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'medicaid' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'medicaid', 20, false, 'yea_supports', 'Div. B, Title II, Sec. 2401. Sec. 2401 delays the scheduled cuts to Medicaid payments for hospitals that serve many low-income patients (DSH payments), moving them out through 2028. This is the enacted text. Batch 4 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1968enr/html/BILLS-119hr1968enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Telehealth and community health center extensions') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Telehealth and community health center extensions', 'Div. B, Title II, Secs. 2101, 2207: Sec. 2101 extends funding for community health centers, and Sec. 2207 extends Medicare telehealth flexibilities, including care from home, through September 30, 2025.', 'healthcare', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1968enr/html/BILLS-119hr1968enr.htm', 110);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'healthcare' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'healthcare', 20, false, 'yea_supports', 'Div. B, Title II, Secs. 2101, 2207. Sec. 2101 extends funding for community health centers, and Sec. 2207 extends Medicare telehealth flexibilities, including care from home, through September 30, 2025. This is the enacted text. Batch 4 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1968enr/html/BILLS-119hr1968enr.htm');
  END IF;
END $$;

-- H.R. 471 · 119th · H.R. 471 as passed by the House on January 23, 2025 (Fix Our Forests Act, 279-141; GovInfo BILLS-119hr471eh)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 471' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 4: vr_measures H.R. 471 (119th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Limits on court orders against forest projects') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Limits on court orders against forest projects', 'Title I, Sec. 121: Sec. 121 bars a court from blocking a covered forest management action unless the plaintiff shows a likely win and the action poses a risk of substantial environmental harm, and it limits when a court may set such an action aside.', 'judicial_check', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-119hr471eh/html/BILLS-119hr471eh.htm', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'judicial_check' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'judicial_check', 20, false, 'yea_opposes', 'Title I, Sec. 121. Sec. 121 bars a court from blocking a covered forest management action unless the plaintiff shows a likely win and the action poses a risk of substantial environmental harm, and it limits when a court may set such an action aside. This is the House-passed text. Batch 4 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr471eh/html/BILLS-119hr471eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Shared stewardship with states and tribes') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Shared stewardship with states and tribes', 'Title I, Secs. 104, 114: Sec. 104 requires the Forest Service or Interior to sign a shared stewardship agreement within 90 days of a request from a governor or tribe to jointly cut wildfire risk, and Sec. 114 raises the sale size that local forest offices can approve from $10,000 to $55,000.', 'lands_local', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr471eh/html/BILLS-119hr471eh.htm', 110);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_local' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_local', 20, false, 'yea_supports', 'Title I, Secs. 104, 114. Sec. 104 requires the Forest Service or Interior to sign a shared stewardship agreement within 90 days of a request from a governor or tribe to jointly cut wildfire risk, and Sec. 114 raises the sale size that local forest offices can approve from $10,000 to $55,000. This is the House-passed text. Batch 4 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr471eh/html/BILLS-119hr471eh.htm');
  END IF;
END $$;

-- H.R. 11235 · 119th · H.R. 11235 as introduced and passed by the House on December 9, 2026 under suspension (296-126, Roll no. 346; GovInfo BILLS-119hr11235ih)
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
    VALUES (m_id, 'stock_trading_ban', 100, true, 'yea_supports', 'Sec. 2 (new 5 U.S.C. 13152(a)). Sec. 2 adds 5 U.S.C. 13152(a), which bars members of Congress, the President, the Vice President, Supreme Court justices and their spouses and dependent children from buying covered investments, meaning stock in publicly traded companies and similar holdings. The House passed this text under suspension of the rules on December 9, 2026, 296-126 (Roll no. 346). Batch 4 mapping (Dec 2026); weights match H.R. 7008, the earlier Stop Insider Trading Act.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11235ih/html/BILLS-119hr11235ih.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Public notice before a stock sale') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Public notice before a stock sale', 'Sec. 2 (new 5 U.S.C. 13152(b)): Sec. 2 adds 5 U.S.C. 13152(b), which requires a public notice 7 to 14 days before a covered individual sells a covered investment, posted on a public website.', 'gov_transparency', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11235ih/html/BILLS-119hr11235ih.htm', 110);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_transparency' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', 60, false, 'yea_supports', 'Sec. 2 (new 5 U.S.C. 13152(b)). Sec. 2 adds 5 U.S.C. 13152(b), which requires a public notice 7 to 14 days before a covered individual sells a covered investment, posted on a public website. The House passed this text under suspension of the rules on December 9, 2026, 296-126 (Roll no. 346). Batch 4 mapping (Dec 2026); weights match H.R. 7008, the earlier Stop Insider Trading Act.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr11235ih/html/BILLS-119hr11235ih.htm');
  END IF;
END $$;
