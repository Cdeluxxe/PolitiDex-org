-- ────────────────────────────────────────────────────────────────────────────
-- Big-bill deep mapping, batch 9 (Dec 2026): S. 1071 (119th), the FY2026 NDAA as enacted (P.L. 119-60)
-- ────────────────────────────────────────────────────────────────────────────
-- MERGE ORDER. This is migration 20270101001029, the number assigned to batch 9. Main's highest is 001027.
-- 001028 is held by other work; a migration that sorts before one already applied fails the deploy, so if
-- 001028 lands after this one, this file must be renumbered.
--
-- WHAT IT ADDS (official text on GovInfo, BILLS-119s1071enr, the text of House roll 320 (312-112) and the
-- Senate concurrence (77-20)):
--   1. vr_measure_provisions rows naming the section each topic rests on, each with a provision weight level
--      (0 neutral, 1 minor, 2 standard, 4 major) and a one-line reason.
--   2. vr_measure_issues rows (is_primary = false, weight 20).
--   No new issue keys. No rows on no-pole or *_balance keys. No votes, measures or positions. Close calls are
--   NOT in this file; they are listed in the PR for the owner.
--   'S. 1071' (119th) matches more than one vr_measures row, so every row gets the same rows, the same way
--   20260911000000 added israel_support.
--
-- Idempotent: no matching measure raises a NOTICE; an existing (measure_id, issue_key) is not inserted twice;
-- each provision is guarded by NOT EXISTS on its label.
-- pack-generation: derived — every inserted vr_measure_issues row moves mappingVersion() in
--   netlify/lib/vr-pack.ts.

-- S. 1071 · 119th · S. 1071 (National Defense Authorization Act for Fiscal Year 2026; GovInfo BILLS-119s1071enr)
DO $$
DECLARE m record; n integer := 0;
BEGIN
  FOR m IN SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S. 1071' AND measure_type = 'bill' ORDER BY id LOOP
    n := n + 1;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m.id AND label = 'Ends Defense Department DEI offices and programs') THEN
      INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order, weight_level, weight_reason)
      VALUES (m.id, 'Ends Defense Department DEI offices and programs', 'Sec. 901: Sec. 901 repeals the Defense Department''s Chief Diversity Officer, the program on diversity in military leadership and the senior advisors for diversity and inclusion, strikes diversity and inclusion reporting from 10 U.S.C. 113, and in subsection (f) bars the Secretary of Defense from keeping any DEI or accessibility office, or a chief diversity officer, or any substantially similar office or officer.', 'end_dei', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119s1071enr/html/BILLS-119s1071enr.htm', 300, 4, 'Department-wide: closes every DEI office and officer at the Defense Department and repeals the laws that set them up.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m.id AND issue_key = 'end_dei') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES (m.id, 'end_dei', 20, false, 'yea_supports', 'Sec. 901. Sec. 901 repeals the Defense Department''s Chief Diversity Officer, the program on diversity in military leadership and the senior advisors for diversity and inclusion, strikes diversity and inclusion reporting from 10 U.S.C. 113, and in subsection (f) bars the Secretary of Defense from keeping any DEI or accessibility office, or a chief diversity officer, or any substantially similar office or officer. This is the enacted text both chambers voted on (enrolled, P.L. 119-60). Batch 9 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1071enr/html/BILLS-119s1071enr.htm');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m.id AND label = 'Tougher rules on Chinese military companies and U.S. investment in China') THEN
      INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order, weight_level, weight_reason)
      VALUES (m.id, 'Tougher rules on Chinese military companies and U.S. investment in China', 'Secs. 1262, 1263, 8521: Sec. 1262 widens the Section 1260H list of Chinese military companies to firms owned, controlled or acting for the People''s Liberation Army, Chinese security services or the Ministry of State Security, whether they operate inside or outside China; Sec. 1263 adds more entities to that list; and Sec. 8521 adds a new title VIII to the Defense Production Act letting the Treasury Secretary bar U.S. persons from knowingly making covered investments in prohibited technologies tied to a country of concern, including China, and requiring notice of other covered investments.', 'china_policy', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119s1071enr/html/BILLS-119s1071enr.htm', 310, 4, 'Sets a new national program to bar or report U.S. investments in sensitive technology tied to China, plus a wider list of Chinese military companies.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m.id AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES (m.id, 'china_policy', 20, false, 'yea_supports', 'Secs. 1262, 1263, 8521. Sec. 1262 widens the Section 1260H list of Chinese military companies to firms owned, controlled or acting for the People''s Liberation Army, Chinese security services or the Ministry of State Security, whether they operate inside or outside China; Sec. 1263 adds more entities to that list; and Sec. 8521 adds a new title VIII to the Defense Production Act letting the Treasury Secretary bar U.S. persons from knowingly making covered investments in prohibited technologies tied to a country of concern, including China, and requiring notice of other covered investments. This is the enacted text both chambers voted on (enrolled, P.L. 119-60). Batch 9 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1071enr/html/BILLS-119s1071enr.htm');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m.id AND label = '$400 million a year for Ukraine security assistance') THEN
      INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order, weight_level, weight_reason)
      VALUES (m.id, '$400 million a year for Ukraine security assistance', 'Sec. 1243: Sec. 1243 amends section 1250 of the FY2016 NDAA (the Ukraine Security Assistance Initiative) to authorize $400,000,000 for fiscal year 2026 and $400,000,000 for fiscal year 2027, extends the program''s end date past December 31, 2026, and lets its funds be used for programs that run up to two fiscal years after the year they are made available.', 'ukraine_aid', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119s1071enr/html/BILLS-119s1071enr.htm', 320, 2, 'Authorizes $400 million in each of two years for one aid program, a set amount inside a much larger bill.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m.id AND issue_key = 'ukraine_aid') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES (m.id, 'ukraine_aid', 20, false, 'yea_supports', 'Sec. 1243. Sec. 1243 amends section 1250 of the FY2016 NDAA (the Ukraine Security Assistance Initiative) to authorize $400,000,000 for fiscal year 2026 and $400,000,000 for fiscal year 2027, extends the program''s end date past December 31, 2026, and lets its funds be used for programs that run up to two fiscal years after the year they are made available. This is the enacted text both chambers voted on (enrolled, P.L. 119-60). Batch 9 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1071enr/html/BILLS-119s1071enr.htm');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m.id AND label = 'Up to $1 billion for Taiwan security cooperation') THEN
      INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order, weight_level, weight_reason)
      VALUES (m.id, 'Up to $1 billion for Taiwan security cooperation', 'Secs. 1265, 1266: Sec. 1265 amends the Taiwan Security Cooperation Initiative (section 1323 of the FY2025 NDAA) so not more than $1,000,000,000 of fiscal year 2026 Defense funds may be made available for it, and adds medical and combat casualty care to what it covers; Sec. 1266 directs the Secretary of Defense to seek a joint program with Taiwan to field uncrewed and counter-uncrewed systems.', 'taiwan_support', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119s1071enr/html/BILLS-119s1071enr.htm', 330, 2, 'Makes up to $1 billion available for Taiwan and starts a joint drone program, a set program inside a much larger bill.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m.id AND issue_key = 'taiwan_support') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES (m.id, 'taiwan_support', 20, false, 'yea_supports', 'Secs. 1265, 1266. Sec. 1265 amends the Taiwan Security Cooperation Initiative (section 1323 of the FY2025 NDAA) so not more than $1,000,000,000 of fiscal year 2026 Defense funds may be made available for it, and adds medical and combat casualty care to what it covers; Sec. 1266 directs the Secretary of Defense to seek a joint program with Taiwan to field uncrewed and counter-uncrewed systems. This is the enacted text both chambers voted on (enrolled, P.L. 119-60). Batch 9 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1071enr/html/BILLS-119s1071enr.htm');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m.id AND label = 'New Defense Department teams and rules for military AI') THEN
      INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order, weight_level, weight_reason)
      VALUES (m.id, 'New Defense Department teams and rules for military AI', 'Secs. 1533, 1534, 1535: Sec. 1533 has the Secretary of Defense set up a cross-functional team for artificial intelligence model assessment and oversight that builds a standard framework to evaluate AI models used by the Department; Sec. 1534 sets up digital sandbox environments for testing AI; and Sec. 1535 creates an Artificial Intelligence Futures Steering Committee.', 'military_cyber_ai', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119s1071enr/html/BILLS-119s1071enr.htm', 340, 2, 'Creates new Department-wide AI oversight and testing bodies, a standard-sized program change.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m.id AND issue_key = 'military_cyber_ai') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES (m.id, 'military_cyber_ai', 20, false, 'yea_supports', 'Secs. 1533, 1534, 1535. Sec. 1533 has the Secretary of Defense set up a cross-functional team for artificial intelligence model assessment and oversight that builds a standard framework to evaluate AI models used by the Department; Sec. 1534 sets up digital sandbox environments for testing AI; and Sec. 1535 creates an Artificial Intelligence Futures Steering Committee. This is the enacted text both chambers voted on (enrolled, P.L. 119-60). Batch 9 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1071enr/html/BILLS-119s1071enr.htm');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m.id AND label = 'Family separation allowance raised to $300 a month') THEN
      INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order, weight_level, weight_reason)
      VALUES (m.id, 'Family separation allowance raised to $300 a month', 'Sec. 622: Sec. 622 amends 37 U.S.C. 427(a)(1) to raise the monthly family separation allowance for service members kept away from their families from $250 to $300.', 'military_pay_families', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119s1071enr/html/BILLS-119s1071enr.htm', 350, 1, 'A $50-a-month raise in one allowance.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m.id AND issue_key = 'military_pay_families') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES (m.id, 'military_pay_families', 20, false, 'yea_supports', 'Sec. 622. Sec. 622 amends 37 U.S.C. 427(a)(1) to raise the monthly family separation allowance for service members kept away from their families from $250 to $300. This is the enacted text both chambers voted on (enrolled, P.L. 119-60). Batch 9 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1071enr/html/BILLS-119s1071enr.htm');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m.id AND label = 'Military in-home child care help extended') THEN
      INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order, weight_level, weight_reason)
      VALUES (m.id, 'Military in-home child care help extended', 'Secs. 586, 641: Sec. 586 extends the pilot program that gives service members financial help for in-home child care through December 31, 2029, and Sec. 641 requires the Secretary of Defense to review every year the financial assistance limits for child care and youth program providers, including the monthly maximum per child.', 'child_care', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119s1071enr/html/BILLS-119s1071enr.htm', 360, 1, 'Extends one pilot program and adds a yearly review; a small change.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m.id AND issue_key = 'child_care') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES (m.id, 'child_care', 20, false, 'yea_supports', 'Secs. 586, 641. Sec. 586 extends the pilot program that gives service members financial help for in-home child care through December 31, 2029, and Sec. 641 requires the Secretary of Defense to review every year the financial assistance limits for child care and youth program providers, including the monthly maximum per child. This is the enacted text both chambers voted on (enrolled, P.L. 119-60). Batch 9 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1071enr/html/BILLS-119s1071enr.htm');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m.id AND label = 'Advanced nuclear power for military bases') THEN
      INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order, weight_level, weight_reason)
      VALUES (m.id, 'Advanced nuclear power for military bases', 'Secs. 319, 321: Sec. 319 has the Secretary of Defense set up an Advanced Nuclear Transition Working Group, and Sec. 321 starts a ten-year Navy pilot program at one or more naval installations to test how small modular or mobile reactors could meet installation energy needs.', 'nuclear_power', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119s1071enr/html/BILLS-119s1071enr.htm', 370, 1, 'A working group and one pilot program; a small change.');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m.id AND issue_key = 'nuclear_power') THEN
      INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
      VALUES (m.id, 'nuclear_power', 20, false, 'yea_supports', 'Secs. 319, 321. Sec. 319 has the Secretary of Defense set up an Advanced Nuclear Transition Working Group, and Sec. 321 starts a ten-year Navy pilot program at one or more naval installations to test how small modular or mobile reactors could meet installation energy needs. This is the enacted text both chambers voted on (enrolled, P.L. 119-60). Batch 9 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-119s1071enr/html/BILLS-119s1071enr.htm');
    END IF;
  END LOOP;
  IF n = 0 THEN
    RAISE NOTICE 'batch 9: vr_measures S. 1071 (119th) not on file; skipped';
  END IF;
END $$;
