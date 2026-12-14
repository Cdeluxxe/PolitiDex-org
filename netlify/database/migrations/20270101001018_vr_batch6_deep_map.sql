-- ────────────────────────────────────────────────────────────────────────────
-- Big-bill deep mapping, batch 6 (Dec 2026): S. 3373 (117th), H.R. 1319 (117th), H.R. 1 (117th)
-- ────────────────────────────────────────────────────────────────────────────
-- MERGE ORDER. This is migration 20270101001018. It sorts after 001015 (batch 5, merged) and after the numbers
-- held by open PRs: 001016 (#1593, key batch 11) and 001013 / 001017 (#1587, DOGE). A migration that sorts
-- before an applied one fails the deploy, so if any of those land after this one they must be renumbered.
--
-- WHAT IT ADDS (official texts on GovInfo, the text each recorded vote was on: S. 3373 and H.R. 1319 enrolled,
-- H.R. 1 as engrossed in the House):
--   1. vr_measure_provisions rows (preview only; per-provision scoring is not live) naming the section
--      each topic rests on.
--   2. vr_measure_issues rows (is_primary = false, weight 20) for S. 3373, H.R. 1319 and H.R. 1 (117th).
--   Rule (owner, Dec 9, 2026): a clear supports or opposes side plus a cited section is scored. Tag-only
--   (db/bill-topic-tags.json) is only for incidental mentions with no side or a section that cuts both ways.
--   No new issue keys. No rows on no-pole or *_balance keys.
--
-- Idempotent: a missing measure raises a NOTICE and is skipped; an existing
-- (measure_id, issue_key, support_meaning) is not inserted twice; each provision is guarded by NOT EXISTS on its label.
-- pack-generation: derived — every inserted vr_measure_issues row moves mappingVersion() in
--   netlify/lib/vr-pack.ts.

-- S. 3373 · 117th · S. 3373 (Sergeant First Class Heath Robinson Honoring our Promise to Address Comprehensive Toxics Act of 2022; GovInfo BILLS-117s3373enr)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'senate' AND congress = 117 AND number = 'S. 3373' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 6: vr_measures S. 3373 (117th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Rural recruitment and hiring plan for VA health care') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Rural recruitment and hiring plan for VA health care', 'Title IX, Sec. 901: Sec. 901 requires the Secretary of Veterans Affairs to develop and carry out a national rural recruitment and hiring plan to recruit health care professionals for rural and highly rural VA outpatient clinics and medical centers.', 'health_rural', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117s3373enr/html/BILLS-117s3373enr.htm', 300);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'health_rural' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'health_rural', 20, false, 'yea_supports', 'Title IX, Sec. 901. Sec. 901 requires the Secretary of Veterans Affairs to develop and carry out a national rural recruitment and hiring plan to recruit health care professionals for rural and highly rural VA outpatient clinics and medical centers. This is the enacted text. Batch 6 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-117s3373enr/html/BILLS-117s3373enr.htm');
  END IF;
END $$;

-- H.R. 1319 · 117th · H.R. 1319 (American Rescue Plan Act of 2021; GovInfo BILLS-117hr1319enr)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 117 AND number = 'H.R. 1319' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 6: vr_measures H.R. 1319 (117th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Emergency Connectivity Fund for schools and libraries') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Emergency Connectivity Fund for schools and libraries', 'Title VII, Sec. 7402: Sec. 7402 appropriates $7,171,000,000 to the Emergency Connectivity Fund to pay for internet service and connected devices for students and library patrons through eligible schools and libraries.', 'broadband', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm', 300);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'broadband' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'broadband', 20, false, 'yea_supports', 'Title VII, Sec. 7402. Sec. 7402 appropriates $7,171,000,000 to the Emergency Connectivity Fund to pay for internet service and connected devices for students and library patrons through eligible schools and libraries. This is the enacted text. Batch 6 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Federal Transit Administration grants') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Federal Transit Administration grants', 'Title III, Sec. 3401: Sec. 3401 appropriates $30,461,355,534 for Federal Transit Administration grants to transit agencies.', 'transit', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm', 310);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'transit' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'transit', 20, false, 'yea_supports', 'Title III, Sec. 3401. Sec. 3401 appropriates $30,461,355,534 for Federal Transit Administration grants to transit agencies. This is the enacted text. Batch 6 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Mental health and substance use block grants') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Mental health and substance use block grants', 'Title II, Secs. 2701, 2702: Sec. 2701 appropriates $1,500,000,000 for block grants for community mental health services, and Sec. 2702 appropriates $1,500,000,000 for block grants for the prevention and treatment of substance abuse.', 'health_mental', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm', 320);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'health_mental' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'health_mental', 20, false, 'yea_supports', 'Title II, Secs. 2701, 2702. Sec. 2701 appropriates $1,500,000,000 for block grants for community mental health services, and Sec. 2702 appropriates $1,500,000,000 for block grants for the prevention and treatment of substance abuse. This is the enacted text. Batch 6 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Postpartum coverage option and incentive to expand Medicaid') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Postpartum coverage option and incentive to expand Medicaid', 'Title IX, Secs. 9812, 9814: Sec. 9812 lets states extend Medicaid coverage for women for 12 months after pregnancy, and Sec. 9814 raises the federal Medicaid matching rate by 5 percentage points for a state that begins covering the Medicaid expansion group.', 'medicaid', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm', 330);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'medicaid' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'medicaid', 20, false, 'yea_supports', 'Title IX, Secs. 9812, 9814. Sec. 9812 lets states extend Medicaid coverage for women for 12 months after pregnancy, and Sec. 9814 raises the federal Medicaid matching rate by 5 percentage points for a state that begins covering the Medicaid expansion group. This is the enacted text. Batch 6 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Food supply chain aid and farm loan payments') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Food supply chain aid and farm loan payments', 'Title I, Secs. 1001, 1005: Sec. 1001 appropriates $4,000,000,000 for the food supply chain and agriculture pandemic response, including buying and distributing farm products, and Sec. 1005 pays up to 120 percent of the outstanding farm loan debt of each socially disadvantaged farmer or rancher.', 'rural_ag', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm', 340);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'rural_ag' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'rural_ag', 20, false, 'yea_supports', 'Title I, Secs. 1001, 1005. Sec. 1001 appropriates $4,000,000,000 for the food supply chain and agriculture pandemic response, including buying and distributing farm products, and Sec. 1005 pays up to 120 percent of the outstanding farm loan debt of each socially disadvantaged farmer or rancher. This is the enacted text. Batch 6 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Emergency grants for rural health care') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Emergency grants for rural health care', 'Title I, Sec. 1002: Sec. 1002 sets up an emergency pilot program of rural development grants for rural health care, run by the Secretary of Agriculture.', 'health_rural', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm', 350);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'health_rural' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'health_rural', 20, false, 'yea_supports', 'Title I, Sec. 1002. Sec. 1002 sets up an emergency pilot program of rural development grants for rural health care, run by the Secretary of Agriculture. This is the enacted text. Batch 6 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'VA medical care funds, retraining and no copays') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'VA medical care funds, retraining and no copays', 'Title VIII, Secs. 8002, 8006, 8007: Sec. 8002 appropriates $14,482,000,000 for VA medical care and health needs, Sec. 8006 gives eligible veterans up to 12 months of retraining assistance, and Sec. 8007 bars VA copayments and cost sharing during the COVID-19 emergency period.', 'veterans', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm', 360);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'veterans' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'veterans', 20, false, 'yea_supports', 'Title VIII, Secs. 8002, 8006, 8007. Sec. 8002 appropriates $14,482,000,000 for VA medical care and health needs, Sec. 8006 gives eligible veterans up to 12 months of retraining assistance, and Sec. 8007 bars VA copayments and cost sharing during the COVID-19 emergency period. This is the enacted text. Batch 6 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Tax-free student loan forgiveness and college relief fund') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Tax-free student loan forgiveness and college relief fund', 'Title IX, Sec. 9675; Title II, Sec. 2003: Sec. 9675 keeps student loans forgiven from 2021 through 2025 out of taxable income, and Sec. 2003 appropriates $39,584,570,000 to the Higher Education Emergency Relief Fund for colleges and their students.', 'student_debt_college_access', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm', 370);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'student_debt_college_access' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'student_debt_college_access', 20, false, 'yea_supports', 'Title IX, Sec. 9675; Title II, Sec. 2003. Sec. 9675 keeps student loans forgiven from 2021 through 2025 out of taxable income, and Sec. 2003 appropriates $39,584,570,000 to the Higher Education Emergency Relief Fund for colleges and their students. This is the enacted text. Batch 6 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Genomic sequencing and disease surveillance') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Genomic sequencing and disease surveillance', 'Title II, Sec. 2402: Sec. 2402 appropriates $1,750,000,000 to strengthen and expand genomic sequencing, analytics and disease surveillance.', 'pandemic_preparedness', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm', 380);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'pandemic_preparedness', 20, false, 'yea_supports', 'Title II, Sec. 2402. Sec. 2402 appropriates $1,750,000,000 to strengthen and expand genomic sequencing, analytics and disease surveillance. This is the enacted text. Batch 6 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Cybersecurity and Infrastructure Security Agency funds') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Cybersecurity and Infrastructure Security Agency funds', 'Title IV, Sec. 4009: Sec. 4009 appropriates $650,000,000 to the Cybersecurity and Infrastructure Security Agency for cybersecurity risk mitigation.', 'cybersecurity', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm', 390);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cybersecurity' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'cybersecurity', 20, false, 'yea_supports', 'Title IV, Sec. 4009. Sec. 4009 appropriates $650,000,000 to the Cybersecurity and Infrastructure Security Agency for cybersecurity risk mitigation. This is the enacted text. Batch 6 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Tax credits for paid sick and family leave') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Tax credits for paid sick and family leave', 'Title IX, Sec. 9641: Sec. 9641 adds payroll tax credits for employers that give paid sick leave and paid family leave.', 'paid_leave', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm', 400);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'paid_leave' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'paid_leave', 20, false, 'yea_supports', 'Title IX, Sec. 9641. Sec. 9641 adds payroll tax credits for employers that give paid sick leave and paid family leave. This is the enacted text. Batch 6 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'State and local fiscal recovery funds for government services') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'State and local fiscal recovery funds for government services', 'Title IX, Sec. 9901: Sec. 9901 creates the Coronavirus State and Local Fiscal Recovery Funds, which may be used, among other things, for the provision of government services to the extent of revenue lost to the COVID-19 emergency.', 'gov_services', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm', 410);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_services' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_services', 20, false, 'yea_supports', 'Title IX, Sec. 9901. Sec. 9901 creates the Coronavirus State and Local Fiscal Recovery Funds, which may be used, among other things, for the provision of government services to the extent of revenue lost to the COVID-19 emergency. This is the enacted text. Batch 6 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Global health response through foreign aid') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Global health response through foreign aid', 'Title X, Sec. 10003: Sec. 10003 appropriates $8,675,000,000 to the Secretary of State under the Foreign Assistance Act of 1961 for health programs to prevent, prepare for and respond to coronavirus abroad. A yea funds foreign aid, the opposite of this topic''s cut-aid side.', 'usaid_foreign_aid', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm', 420);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'usaid_foreign_aid' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'usaid_foreign_aid', 20, false, 'yea_opposes', 'Title X, Sec. 10003. Sec. 10003 appropriates $8,675,000,000 to the Secretary of State under the Foreign Assistance Act of 1961 for health programs to prevent, prepare for and respond to coronavirus abroad. A yea funds foreign aid, the opposite of this topic''s cut-aid side. This is the enacted text. Batch 6 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1319enr/html/BILLS-117hr1319enr.htm');
  END IF;
END $$;

-- H.R. 1 · 117th · H.R. 1 (For the People Act of 2021; GovInfo BILLS-117hr1eh)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 117 AND number = 'H.R. 1' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 6: vr_measures H.R. 1 (117th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'No-excuse absentee voting for all voters') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'No-excuse absentee voting for all voters', 'Div. A, Sec. 1621: Sec. 1621 adds a new section 307 to the Help America Vote Act so that any voter eligible to vote in a federal election may vote by absentee ballot, with no added condition or excuse required.', 'mail_voting', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1eh/html/BILLS-117hr1eh.htm', 300);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'mail_voting' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'mail_voting', 20, false, 'yea_supports', 'Div. A, Sec. 1621. Sec. 1621 adds a new section 307 to the Help America Vote Act so that any voter eligible to vote in a federal election may vote by absentee ballot, with no added condition or excuse required. This is the text the House passed (engrossed). Batch 6 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1eh/html/BILLS-117hr1eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Sworn statement in place of voter ID') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Sworn statement in place of voter ID', 'Div. A, Sec. 1903: Sec. 1903 requires a state that asks voters to show identification to let a voter sign a sworn written statement of identity instead. A yea loosens voter ID rules, the opposite of this topic''s side.', 'voter_id', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1eh/html/BILLS-117hr1eh.htm', 310);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'voter_id' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'voter_id', 20, false, 'yea_opposes', 'Div. A, Sec. 1903. Sec. 1903 requires a state that asks voters to show identification to let a voter sign a sworn written statement of identity instead. A yea loosens voter ID rules, the opposite of this topic''s side. This is the text the House passed (engrossed). Batch 6 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1eh/html/BILLS-117hr1eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Independent commissions draw congressional maps') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Independent commissions draw congressional maps', 'Div. A, Secs. 2401, 2411: Sec. 2401 requires congressional redistricting to follow a plan drawn by an independent state redistricting commission, and Sec. 2411 sets up those commissions.', 'redistricting_gerrymandering', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1eh/html/BILLS-117hr1eh.htm', 320);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'redistricting_gerrymandering' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'redistricting_gerrymandering', 20, false, 'yea_supports', 'Div. A, Secs. 2401, 2411. Sec. 2401 requires congressional redistricting to follow a plan drawn by an independent state redistricting commission, and Sec. 2411 sets up those commissions. This is the text the House passed (engrossed). Batch 6 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1eh/html/BILLS-117hr1eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Foreign money ban widened') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Foreign money ban widened', 'Div. B, Secs. 4101, 4104: Sec. 4101 widens the ban on foreign nationals taking part in election spending decisions, and Sec. 4104 extends the foreign money ban to state and local ballot initiatives and referenda.', 'foreign_election_interference', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1eh/html/BILLS-117hr1eh.htm', 330);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'foreign_election_interference' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'foreign_election_interference', 20, false, 'yea_supports', 'Div. B, Secs. 4101, 4104. Sec. 4101 widens the ban on foreign nationals taking part in election spending decisions, and Sec. 4104 extends the foreign money ban to state and local ballot initiatives and referenda. This is the text the House passed (engrossed). Batch 6 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1eh/html/BILLS-117hr1eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Findings backing D.C. statehood') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Findings backing D.C. statehood', 'Div. A, Sec. 2201: Sec. 2201 states Congress''s findings that the residents of the District of Columbia deserve voting representation in Congress and local self-government, which only statehood can provide.', 'dc_statehood', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1eh/html/BILLS-117hr1eh.htm', 340);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'dc_statehood' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'dc_statehood', 20, false, 'yea_supports', 'Div. A, Sec. 2201. Sec. 2201 states Congress''s findings that the residents of the District of Columbia deserve voting representation in Congress and local self-government, which only statehood can provide. This is the text the House passed (engrossed). Batch 6 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1eh/html/BILLS-117hr1eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Code of conduct for all federal judges and justices') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Code of conduct for all federal judges and justices', 'Div. C, Sec. 7001: Sec. 7001 requires the Judicial Conference to issue a code of conduct that applies to each justice and judge of the United States.', 'scotus_ethics', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1eh/html/BILLS-117hr1eh.htm', 350);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'scotus_ethics' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'scotus_ethics', 20, false, 'yea_supports', 'Div. C, Sec. 7001. Sec. 7001 requires the Judicial Conference to issue a code of conduct that applies to each justice and judge of the United States. This is the text the House passed (engrossed). Batch 6 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1eh/html/BILLS-117hr1eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Longer revolving-door limits') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Longer revolving-door limits', 'Div. C, Secs. 8003, 8005: Sec. 8003 adds enhanced revolving-door requirements for certain executive branch employees, and Sec. 8005 lengthens the ban on senior employees lobbying their former agency from one year to two years.', 'lobbying_revolving_door', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1eh/html/BILLS-117hr1eh.htm', 360);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lobbying_revolving_door' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lobbying_revolving_door', 20, false, 'yea_supports', 'Div. C, Secs. 8003, 8005. Sec. 8003 adds enhanced revolving-door requirements for certain executive branch employees, and Sec. 8005 lengthens the ban on senior employees lobbying their former agency from one year to two years. This is the text the House passed (engrossed). Batch 6 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr1eh/html/BILLS-117hr1eh.htm');
  END IF;
END $$;
