-- ────────────────────────────────────────────────────────────────────────────
-- Big-bill deep mapping, batch 1B (Dec 2026): H.R. 7148, H.R. 7567, H.R. 8595, H.R. 3838
-- ────────────────────────────────────────────────────────────────────────────
-- MERGE ORDER. This is migration 20270101001006. Main has 001000 (BAAJA); #1537 (batch 1A) is 001002,
-- batch 10 is 001003, BAAJA rolls 001004 and the weights PR 001005. A migration that sorts before one
-- already applied makes the Netlify preview fail, so merge those first. This PR also carries the three
-- batch 1A keys (military_pay_families, nuclear_weapons, military_cyber_ai) with their register and stance
-- vocab files, copied unchanged from #1537, because H.R. 3838 and H.R. 7148 use them; merging main after
-- #1537 lands makes that a no-op.
--
-- WHAT IT ADDS (all 119th Congress; GovInfo texts BILLS-119hr7148enr, BILLS-119hr7567eh,
-- BILLS-119hr8595eh, BILLS-119hr3838eh).
--   1. The three batch 1A keys, if missing, in dd_issue_keys.
--   2. vr_measure_provisions rows (preview only; per-provision scoring is not live) naming the section
--      each topic rests on.
--   3. vr_measure_issues rows (is_primary = false, weight 20, weight is not read by live scoring). Where
--      different sections of one bill push opposite ways on a topic, each clear-sided section gets its
--      own row (one yea_supports, one yea_opposes); the unique index is (measure_id, issue_key,
--      support_meaning), so both fit. The weights PR sums them.
--   Rule (owner, Dec 9, 2026): a clear supports or opposes side plus a cited section is scored. Tag-only
--   (db/bill-topic-tags.json) is only for incidental mentions with no side (none left in this batch: H.R. 8595 russia_sanctions was
--   moved to scored Supports on Dec 10, 2026, owner ruling: cutting Russia off from U.S. money counts as backing pressure).
--   Not scored on purpose: H.R. 8595 Sec. 7067(a) (flag rule; the text does not name a flag),
--   usaid_foreign_aid and iran_policy. H.R. 7567's three pesticide sections that were removed from the
--   bill (10205-10207) are not in the House-passed text and are not added.
--   Minor-level effects (noted in each rationale): H.R. 7148 free_speech (Div. E Secs. 106-107, a yearly
--   IRS rider) and H.R. 3838 gun_rights (Sec. 1704, sale of surplus pistols).
--
-- Idempotent: a missing measure raises a NOTICE and is skipped; an existing (measure_id, issue_key,
-- support_meaning) is not inserted twice; each provision is guarded by NOT EXISTS on its label.
-- pack-generation: derived — every inserted vr_measure_issues row moves mappingVersion() in
--   netlify/lib/vr-pack.ts.

INSERT INTO "dd_issue_keys" ("issue_key") VALUES ('military_pay_families'), ('nuclear_weapons'), ('military_cyber_ai')
ON CONFLICT ("issue_key") DO NOTHING;

-- H.R. 7148 · 119th · H.R. 7148 as enacted (Consolidated Appropriations Act, 2026; GovInfo BILLS-119hr7148enr)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 7148' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 1B: vr_measures H.R. 7148 (119th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Defense appropriations for fiscal year 2026') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Defense appropriations for fiscal year 2026', 'Div. A (Department of Defense Appropriations Act, 2026), Titles I-VIII: Division A is the full-year fiscal 2026 Defense Department appropriation.', 'strong_defense', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Israeli Cooperative Programs') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Israeli Cooperative Programs', 'Div. A, Sec. 8071: Sec. 8071 provides $500,000,000 for Israeli Cooperative Programs, including Iron Dome.', 'israel_support', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm', 110);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Military pay and allowances funding') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Military pay and allowances funding', 'Div. A, Title I (Military Personnel): Title I funds military pay, allowances and moves for each service; the Military Personnel, Army account alone is $54,538,366,000.', 'military_pay_families', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm', 120);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'military_pay_families' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'military_pay_families', 20, false, 'yea_supports', 'Div. A, Title I (Military Personnel). Title I funds military pay, allowances and moves for each service; the Military Personnel, Army account alone is $54,538,366,000. This is the enacted text. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Taiwan Security Cooperation Initiative funding') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Taiwan Security Cooperation Initiative funding', 'Div. A, Sec. 8143: Sec. 8143 sets aside $1,000,000,000 of defense funds for the Taiwan Security Cooperation Initiative.', 'taiwan_support', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm', 130);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'taiwan_support' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'taiwan_support', 20, false, 'yea_supports', 'Div. A, Sec. 8143. Sec. 8143 sets aside $1,000,000,000 of defense funds for the Taiwan Security Cooperation Initiative. This is the enacted text. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Child care block grant and Head Start funding') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Child care block grant and Head Start funding', 'Div. B, Title II (Administration for Children and Families): Div. B provides $8,831,387,000 for the Child Care and Development Block Grant and $12,356,820,000 for Head Start.', 'child_care', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm', 140);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'child_care' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'child_care', 20, false, 'yea_supports', 'Div. B, Title II (Administration for Children and Families). Div. B provides $8,831,387,000 for the Child Care and Development Block Grant and $12,356,820,000 for Head Start. This is the enacted text. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Title I school funding') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Title I school funding', 'Div. B, Title III (Education for the Disadvantaged): Div. B provides $19,127,790,000 under Education for the Disadvantaged, which funds Title I grants to school districts.', 'public_schools', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm', 150);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'public_schools' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'public_schools', 20, false, 'yea_supports', 'Div. B, Title III (Education for the Disadvantaged). Div. B provides $19,127,790,000 under Education for the Disadvantaged, which funds Title I grants to school districts. This is the enacted text. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Substance use treatment and State Opioid Response grants') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Substance use treatment and State Opioid Response grants', 'Div. B, Title II (Substance Abuse Treatment): Div. B funds substance use treatment programs, including State Opioid Response Grants.', 'opioid_crisis', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm', 160);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'opioid_crisis' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'opioid_crisis', 20, false, 'yea_supports', 'Div. B, Title II (Substance Abuse Treatment). Div. B funds substance use treatment programs, including State Opioid Response Grants. This is the enacted text. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Homeless Assistance Grants') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Homeless Assistance Grants', 'Div. D, Title II (Homeless Assistance Grants): Div. D provides $4,417,000,000 for Homeless Assistance Grants under the McKinney-Vento Act.', 'homeless', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm', 170);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'homeless' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'homeless', 20, false, 'yea_supports', 'Div. D, Title II (Homeless Assistance Grants). Div. D provides $4,417,000,000 for Homeless Assistance Grants under the McKinney-Vento Act. This is the enacted text. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'IRS may not target people for speech or beliefs') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'IRS may not target people for speech or beliefs', 'Div. E, Title I, Secs. 106-107: Sec. 106 bars the IRS from using funds to target citizens for exercising First Amendment rights, and Sec. 107 bars targeting groups for regulatory scrutiny based on ideology.', 'free_speech', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm', 180);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'free_speech' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'free_speech', 20, false, 'yea_supports', 'Div. E, Title I, Secs. 106-107. Sec. 106 bars the IRS from using funds to target citizens for exercising First Amendment rights, and Sec. 107 bars targeting groups for regulatory scrutiny based on ideology. This is the enacted text. Minor-level effect. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Foreign Military Financing for Israel') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Foreign Military Financing for Israel', 'Div. F, Sec. 7041(c): Sec. 7041(c) makes not less than $3,300,000,000 in Foreign Military Financing available for grants to Israel.', 'israel_military_aid', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm', 190);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'israel_military_aid' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'israel_military_aid', 20, false, 'yea_supports', 'Div. F, Sec. 7041(c). Sec. 7041(c) makes not less than $3,300,000,000 in Foreign Military Financing available for grants to Israel. This is the enacted text. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Indo-Pacific Strategy and Countering PRC Influence Fund') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Indo-Pacific Strategy and Countering PRC Influence Fund', 'Div. F, Sec. 7043(b): Sec. 7043(b) makes not less than $1,800,000,000 available for the Indo-Pacific Strategy and funds a Countering PRC Influence Fund.', 'china_policy', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm', 200);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'china_policy' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'china_policy', 20, false, 'yea_supports', 'Div. F, Sec. 7043(b). Sec. 7043(b) makes not less than $1,800,000,000 available for the Indo-Pacific Strategy and funds a Countering PRC Influence Fund. This is the enacted text. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'No aid to governments that back the annexation of Crimea') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'No aid to governments that back the annexation of Crimea', 'Div. F, Sec. 7047(b): Sec. 7047(b) bars aid to governments that take steps to support Russia''s annexation of Crimea or other Ukrainian territory, and bars funds for any action that recognizes Russian sovereignty over that territory.', 'ukraine_policy', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm', 210);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'ukraine_policy' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'ukraine_policy', 20, false, 'yea_supports', 'Div. F, Sec. 7047(b). Sec. 7047(b) bars aid to governments that take steps to support Russia''s annexation of Crimea or other Ukrainian territory, and bars funds for any action that recognizes Russian sovereignty over that territory. This is the enacted text. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Abortion funding limits') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Abortion funding limits', 'Div. B, Secs. 506-507; Div. E, Sec. 613; Div. F, Sec. 7018: Div. B Secs. 506-507 carry the Hyde limits on abortion funding, Div. E Sec. 613 bars federal employee health plans from paying for abortions, and Div. F Sec. 7018 bars foreign aid from paying for abortions.', 'pro_life', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm', 220);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'National Flood Insurance Program extension') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'National Flood Insurance Program extension', 'Div. I, Sec. 5004: Sec. 5004 extends the National Flood Insurance Program through September 30, 2026.', 'disaster_resilience', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm', 230);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'disaster_resilience' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'disaster_resilience', 20, false, 'yea_supports', 'Div. I, Sec. 5004. Sec. 5004 extends the National Flood Insurance Program through September 30, 2026. This is the enacted text. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Federal cybersecurity authorities extended') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Federal cybersecurity authorities extended', 'Div. I, Secs. 5007-5009: Secs. 5007-5009 extend the national cybersecurity protection system, the Cybersecurity Information Sharing Act of 2015 and the state and local cybersecurity grant program through September 30, 2026.', 'cybersecurity', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm', 240);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cybersecurity' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'cybersecurity', 20, false, 'yea_supports', 'Div. I, Secs. 5007-5009. Secs. 5007-5009 extend the national cybersecurity protection system, the Cybersecurity Information Sharing Act of 2015 and the state and local cybersecurity grant program through September 30, 2026. This is the enacted text. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'E-Verify extension') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'E-Verify extension', 'Div. I, Sec. 5014: Sec. 5014 extends the E-Verify program through September 30, 2026.', 'e_verify', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm', 250);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'e_verify' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'e_verify', 20, false, 'yea_supports', 'Div. I, Sec. 5014. Sec. 5014 extends the E-Verify program through September 30, 2026. This is the enacted text. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Religious worker and H-2B visa extensions') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Religious worker and H-2B visa extensions', 'Div. I, Secs. 5015-5016: Sec. 5015 extends the non-minister religious worker visa program, and Sec. 5016 lets the Homeland Security Secretary issue more H-2B seasonal work visas in fiscal 2026 when U.S. workers are not available.', 'immig_legal', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm', 260);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'immig_legal' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'immig_legal', 20, false, 'yea_supports', 'Div. I, Secs. 5015-5016. Sec. 5015 extends the non-minister religious worker visa program, and Sec. 5016 lets the Homeland Security Secretary issue more H-2B seasonal work visas in fiscal 2026 when U.S. workers are not available. This is the enacted text. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Medicaid buy-in for working adults with disabilities') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Medicaid buy-in for working adults with disabilities', 'Div. J, Title I, Sec. 6102: Sec. 6102 removes the under-65 age limit on Medicaid buy-in groups for working adults with disabilities.', 'medicaid', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm', 270);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'medicaid' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'medicaid', 20, false, 'yea_supports', 'Div. J, Title I, Sec. 6102. Sec. 6102 removes the under-65 age limit on Medicaid buy-in groups for working adults with disabilities. This is the enacted text. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Medicare extenders and telehealth') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Medicare extenders and telehealth', 'Div. J, Title II (Secs. 6201-6228, including Sec. 6209): Title II extends Medicare payment programs, and Sec. 6209 extends Medicare telehealth flexibilities through December 31, 2027.', 'medicare', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm', 280);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'medicare' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'medicare', 20, false, 'yea_supports', 'Div. J, Title II (Secs. 6201-6228, including Sec. 6209). Title II extends Medicare payment programs, and Sec. 6209 extends Medicare telehealth flexibilities through December 31, 2027. This is the enacted text. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Rural hospitals and health workers') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Rural hospitals and health workers', 'Div. I, Sec. 5013; Div. J, Secs. 6201-6202: Sec. 5013 extends a program for rural health care workers; Secs. 6201-6202 extend Medicare support for low-volume and Medicare-dependent rural hospitals.', 'health_rural', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm', 290);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'TANF extension') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'TANF extension', 'Div. J, Title III, Sec. 6304: Sec. 6304 continues the Temporary Assistance for Needy Families program through December 31, 2026.', 'family_support', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm', 300);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'family_support' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'family_support', 20, false, 'yea_supports', 'Div. J, Title III, Sec. 6304. Sec. 6304 continues the Temporary Assistance for Needy Families program through December 31, 2026. This is the enacted text. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'National health security programs') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'National health security programs', 'Div. J, Title IV, Subtitle A, Sec. 6403: Sec. 6403 moves the end date of several Public Health Service Act programs (Secs. 319, 319L, 319L-1 and 2811A-2811C) from January 30, 2026 to December 31, 2026.', 'pandemic_preparedness', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm', 310);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'pandemic_preparedness', 20, false, 'yea_supports', 'Div. J, Title IV, Subtitle A, Sec. 6403. Sec. 6403 moves the end date of several Public Health Service Act programs (Secs. 319, 319L, 319L-1 and 2811A-2811C) from January 30, 2026 to December 31, 2026. This is the enacted text. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Pharmacy benefit manager oversight') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Pharmacy benefit manager oversight', 'Div. J, Title VII, Secs. 6701-6702: Sec. 6701 sets oversight rules for pharmacy benefit managers, and Sec. 6702 requires full pass-through of drug rebates to the health plan.', 'health_drug_prices', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7148enr/html/BILLS-119hr7148enr.htm', 320);
  END IF;
END $$;

-- H.R. 8595 · 119th · H.R. 8595 as passed by the House on July 15, 2026 (GovInfo BILLS-119hr8595eh)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 8595' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 1B: vr_measures H.R. 8595 (119th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Proof of citizenship to register to vote') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Proof of citizenship to register to vote', 'Div. B, Sec. 102 (SAVE America Act): Sec. 102 amends the National Voter Registration Act to require documentary proof of U.S. citizenship to register to vote in federal elections.', 'proof_of_citizenship', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'proof_of_citizenship' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'proof_of_citizenship', 20, false, 'yea_supports', 'Div. B, Sec. 102 (SAVE America Act). Sec. 102 amends the National Voter Registration Act to require documentary proof of U.S. citizenship to register to vote in federal elections. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Photo ID to vote') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Photo ID to vote', 'Div. B, Sec. 103 (SAVE America Act): Sec. 103 adds a new section 303A to the Help America Vote Act requiring voters to show photo identification to vote in federal elections.', 'voter_id', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm', 110);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Foreign Military Financing for Israel') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Foreign Military Financing for Israel', 'Div. A, Sec. 7041(c): Sec. 7041(c) makes not less than $3,300,000,000 in Foreign Military Financing available for grants to Israel, to be paid out within 30 days.', 'israel_military_aid', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm', 120);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'israel_military_aid' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'israel_military_aid', 20, false, 'yea_supports', 'Div. A, Sec. 7041(c). Sec. 7041(c) makes not less than $3,300,000,000 in Foreign Military Financing available for grants to Israel, to be paid out within 30 days. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Indo-Pacific Strategy and Countering PRC Influence Fund') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Indo-Pacific Strategy and Countering PRC Influence Fund', 'Div. A, Sec. 7043(b): Sec. 7043(b) makes not less than $1,800,000,000 available for the Indo-Pacific Strategy and not less than $400,000,000 for a Countering PRC Influence Fund.', 'china_policy', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm', 130);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'china_policy' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'china_policy', 20, false, 'yea_supports', 'Div. A, Sec. 7043(b). Sec. 7043(b) makes not less than $1,800,000,000 available for the Indo-Pacific Strategy and not less than $400,000,000 for a Countering PRC Influence Fund. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Taiwan relations') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Taiwan relations', 'Div. A, Title I (American Institute in Taiwan); Sec. 7043: Title I funds the American Institute in Taiwan under the Taiwan Relations Act, and Sec. 7043 bars funds for maps that wrongly show Taiwan''s territory.', 'taiwan_support', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm', 140);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'taiwan_support' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'taiwan_support', 20, false, 'yea_supports', 'Div. A, Title I (American Institute in Taiwan); Sec. 7043. Title I funds the American Institute in Taiwan under the Taiwan Relations Act, and Sec. 7043 bars funds for maps that wrongly show Taiwan''s territory. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'No funds for international climate funds or the Paris Agreement') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'No funds for international climate funds or the Paris Agreement', 'Div. A, Sec. 7061: Sec. 7061 bars funds for the Green Climate Fund, the Clean Technology Fund and the Loss and Damages Fund, and for carrying out the Paris Agreement.', 'climate_action', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm', 150);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'climate_action' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'climate_action', 20, false, 'yea_opposes', 'Div. A, Sec. 7061. Sec. 7061 bars funds for the Green Climate Fund, the Clean Technology Fund and the Loss and Damages Fund, and for carrying out the Paris Agreement. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'No funds for DEI programs') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'No funds for DEI programs', 'Div. A, Sec. 7067(b)-(d): Sec. 7067 bars funds for training that promotes treating people differently by race or sex, and for anything that goes against Executive Order 14151 on ending DEI programs.', 'end_dei', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm', 160);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'end_dei' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'end_dei', 20, false, 'yea_supports', 'Div. A, Sec. 7067(b)-(d). Sec. 7067 bars funds for training that promotes treating people differently by race or sex, and for anything that goes against Executive Order 14151 on ending DEI programs. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Counter-fentanyl programs') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Counter-fentanyl programs', 'Div. A, Sec. 7036(a): Sec. 7036(a) makes not less than $175,000,000 available to counter the flow of fentanyl, its precursors and other synthetic drugs into the United States.', 'immig_fentanyl', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm', 170);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'immig_fentanyl' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'immig_fentanyl', 20, false, 'yea_supports', 'Div. A, Sec. 7036(a). Sec. 7036(a) makes not less than $175,000,000 available to counter the flow of fentanyl, its precursors and other synthetic drugs into the United States. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Limits on United Nations funding') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Limits on United Nations funding', 'Div. A, Sec. 7048: Sec. 7048 bars funds for the UN Relief and Works Agency and other UN bodies, and ties some UN contributions to conditions.', 'america_first_fp', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm', 180);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'america_first_fp' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'america_first_fp', 20, false, 'yea_supports', 'Div. A, Sec. 7048. Sec. 7048 bars funds for the UN Relief and Works Agency and other UN bodies, and ties some UN contributions to conditions. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Abortion and family planning limits') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Abortion and family planning limits', 'Div. A, Secs. 7018, 7057(a), 7058(b): Sec. 7018 bars foreign aid from paying for abortions, Sec. 7057(a) bars funds for the UN Population Fund, and Sec. 7058(b) caps family planning funds at $461,000,000.', 'pro_life', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm', 190);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Global health security funding') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Global health security funding', 'Div. A, Sec. 7058(c): Sec. 7058(c) requires Global Health Programs funds to go to global health security programs that help countries prevent, detect and respond to infectious disease outbreaks, and lets up to $200,000,000 be used in a severe international outbreak.', 'pandemic_preparedness', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm', 200);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'pandemic_preparedness', 20, false, 'yea_supports', 'Div. A, Sec. 7058(c). Sec. 7058(c) requires Global Health Programs funds to go to global health security programs that help countries prevent, detect and respond to infectious disease outbreaks, and lets up to $200,000,000 be used in a severe international outbreak. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'No funds for the WHO pandemic accord') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'No funds for the WHO pandemic accord', 'Div. A, Sec. 7048: Sec. 7048 bars funds for the World Health Organization Pandemic Prevention, Preparedness and Response Accord until the Senate ratifies it, and bars funds that go against the order withdrawing the United States from the World Health Organization.', 'pandemic_preparedness', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm', 210);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'pandemic_preparedness', 20, false, 'yea_opposes', 'Div. A, Sec. 7048. Sec. 7048 bars funds for the World Health Organization Pandemic Prevention, Preparedness and Response Accord until the Senate ratifies it, and bars funds that go against the order withdrawing the United States from the World Health Organization. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'No aid to governments that back the annexation of Crimea') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'No aid to governments that back the annexation of Crimea', 'Div. A, Sec. 7047(b): Sec. 7047(b) bars aid to governments that take steps to support Russia''s annexation of Crimea or other Ukrainian territory, and bars funds for any action that recognizes Russian sovereignty over that territory.', 'ukraine_policy', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm', 220);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'ukraine_policy' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'ukraine_policy', 20, false, 'yea_supports', 'Div. A, Sec. 7047(b). Sec. 7047(b) bars aid to governments that take steps to support Russia''s annexation of Crimea or other Ukrainian territory, and bars funds for any action that recognizes Russian sovereignty over that territory. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'No aid to Russia''s central government; no funds to buy Russian goods through multilateral groups') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'No aid to Russia''s central government; no funds to buy Russian goods through multilateral groups', 'Div. A, Secs. 7047(a) and 7048(j): Sec. 7047(a) bars funds for assistance for the central Government of the Russian Federation. Sec. 7048(j) bars funds for the procurement by any UN-system or other multilateral organization of goods or services originating in, or produced by, any person in the Russian Federation, including shell or front companies, except when required for health and safety-related activities.', 'russia_sanctions', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm', 230);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'russia_sanctions' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'russia_sanctions', 20, false, 'yea_supports', 'Div. A, Secs. 7047(a) and 7048(j). Sec. 7047(a) bars funds for assistance for the central Government of the Russian Federation. Sec. 7048(j) bars funds for the procurement by any UN-system or other multilateral organization of goods or services originating in, or produced by, any person in the Russian Federation, including shell or front companies, except when required for health and safety-related activities. Neither section creates or lifts a formal sanction; owner ruling (Dec 10, 2026): cutting Russia off from U.S. money counts as backing pressure on Russia, so a yea is scored Supports. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8595eh/html/BILLS-119hr8595eh.htm');
  END IF;
END $$;

-- H.R. 7567 · 119th · H.R. 7567 as passed by the House on April 30, 2026 (GovInfo BILLS-119hr7567eh)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 7567' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 1B: vr_measures H.R. 7567 (119th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'SNAP online buying made permanent') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'SNAP online buying made permanent', 'Title IV, Subtitle A, Sec. 4111: Sec. 4111 makes the SNAP online purchasing program permanent.', 'snap_benefits', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'snap_benefits' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'snap_benefits', 20, false, 'yea_supports', 'Title IV, Subtitle A, Sec. 4111. Sec. 4111 makes the SNAP online purchasing program permanent. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'ReConnect rural broadband') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'ReConnect rural broadband', 'Title VI, Subtitle B (Secs. 6201-6207): Sec. 6201 renames and updates the ReConnect Rural Broadband Program of loans and grants, and Secs. 6202-6204 cover middle-mile lines and community connect grants.', 'broadband', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm', 110);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'broadband' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'broadband', 20, false, 'yea_supports', 'Title VI, Subtitle B (Secs. 6201-6207). Sec. 6201 renames and updates the ReConnect Rural Broadband Program of loans and grants, and Secs. 6202-6204 cover middle-mile lines and community connect grants. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Expanding Childcare in Rural America Initiative') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Expanding Childcare in Rural America Initiative', 'Title VI, Sec. 6305: Sec. 6305 sets up an initiative to expand child care in rural areas.', 'child_care', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm', 120);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'child_care' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'child_care', 20, false, 'yea_supports', 'Title VI, Sec. 6305. Sec. 6305 sets up an initiative to expand child care in rural areas. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Rural telemedicine and health facilities') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Rural telemedicine and health facilities', 'Title VI, Secs. 6102, 6417: Sec. 6102 updates distance learning and telemedicine loans and grants, and Sec. 6417 lets rural health care facilities refinance debt with USDA help.', 'health_rural', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm', 130);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'health_rural' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'health_rural', 20, false, 'yea_supports', 'Title VI, Secs. 6102, 6417. Sec. 6102 updates distance learning and telemedicine loans and grants, and Sec. 6417 lets rural health care facilities refinance debt with USDA help. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Rural water and wastewater') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Rural water and wastewater', 'Title VI, Subtitle D, Secs. 6401-6407: Sec. 6401 extends water, waste disposal and wastewater facility grants through 2031, with more rural water help in Secs. 6402-6407.', 'infrastructure', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm', 140);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'infrastructure' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'infrastructure', 20, false, 'yea_supports', 'Title VI, Subtitle D, Secs. 6401-6407. Sec. 6401 extends water, waste disposal and wastewater facility grants through 2031, with more rural water help in Secs. 6402-6407. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Forest categorical exclusions') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Forest categorical exclusions', 'Title VIII, Subtitle D, Secs. 8401, 8406: Sec. 8401 creates a categorical exclusion from environmental review for removing hazard trees, and Sec. 8406 does the same for electric utility line rights-of-way.', 'permitting_reform', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm', 150);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'permitting_reform' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'permitting_reform', 20, false, 'yea_supports', 'Title VIII, Subtitle D, Secs. 8401, 8406. Sec. 8401 creates a categorical exclusion from environmental review for removing hazard trees, and Sec. 8406 does the same for electric utility line rights-of-way. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Wildfire risk reduction') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Wildfire risk reduction', 'Title VIII, Subtitle B, Secs. 8201-8202: Sec. 8201 extends cross-boundary wildfire mitigation through 2031, and Sec. 8202 authorizes funds for hazardous fuel reduction on federal land.', 'disaster_resilience', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm', 160);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'disaster_resilience' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'disaster_resilience', 20, false, 'yea_supports', 'Title VIII, Subtitle B, Secs. 8201-8202. Sec. 8201 extends cross-boundary wildfire mitigation through 2031, and Sec. 8202 authorizes funds for hazardous fuel reduction on federal land. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Farm equipment exempt from Clean Air Act engine standards') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Farm equipment exempt from Clean Air Act engine standards', 'Title XII, Sec. 12422: Sec. 12422 exempts farm tractors and self-propelled farm equipment from Clean Air Act emission standards.', 'gov_regulation', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm', 170);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_regulation' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_regulation', 20, false, 'yea_supports', 'Title XII, Sec. 12422. Sec. 12422 exempts farm tractors and self-propelled farm equipment from Clean Air Act emission standards. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'States barred from setting rules for out-of-state livestock') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'States barred from setting rules for out-of-state livestock', 'Title XII, Sec. 12006: Sec. 12006 bars states and localities from setting production standards on livestock raised in other states.', 'states_federal_power', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm', 180);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'states_federal_power' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'states_federal_power', 20, false, 'yea_opposes', 'Title XII, Sec. 12006. Sec. 12006 bars states and localities from setting production standards on livestock raised in other states. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Foreign ownership of farmland') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Foreign ownership of farmland', 'Title XII, Subtitle C (Secs. 12301-12306): Sec. 12306 directs rules to bar foreign adversaries and state sponsors of terrorism from buying U.S. farmland, and Secs. 12301-12305 tighten reporting and CFIUS review of foreign farmland purchases.', 'foreign_farmland_ownership', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm', 190);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'foreign_farmland_ownership' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'foreign_farmland_ownership', 20, false, 'yea_supports', 'Title XII, Subtitle C (Secs. 12301-12306). Sec. 12306 directs rules to bar foreign adversaries and state sponsors of terrorism from buying U.S. farmland, and Secs. 12301-12305 tighten reporting and CFIUS review of foreign farmland purchases. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Rural Energy for America Program') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Rural Energy for America Program', 'Title IX, Secs. 9007, 9015: Sec. 9007 updates the Rural Energy for America Program, which pays for renewable energy and energy savings on farms, and Sec. 9015 adds waste energy recovery to it.', 'climate_action', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm', 200);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'climate_action' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'climate_action', 20, false, 'yea_supports', 'Title IX, Secs. 9007, 9015. Sec. 9007 updates the Rural Energy for America Program, which pays for renewable energy and energy savings on farms, and Sec. 9015 adds waste energy recovery to it. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Limits on farm solar funding and engine standards') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Limits on farm solar funding and engine standards', 'Title IX, Sec. 9012; Title XII, Sec. 12422: Sec. 9012 limits USDA funding for ground-mounted solar systems on farmland, and Sec. 12422 exempts farm tractors and self-propelled farm equipment from Clean Air Act emission standards.', 'climate_action', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm', 210);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'climate_action' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'climate_action', 20, false, 'yea_opposes', 'Title IX, Sec. 9012; Title XII, Sec. 12422. Sec. 9012 limits USDA funding for ground-mounted solar systems on farmland, and Sec. 12422 exempts farm tractors and self-propelled farm equipment from Clean Air Act emission standards. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Hemp THC test tightened') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Hemp THC test tightened', 'Title X, Sec. 10005(a): Sec. 10005(a) changes the hemp THC limit to total THC, counting THCA, and makes growers state whether they grow industrial hemp, which narrows what counts as legal hemp.', 'cannabis_reform', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm', 220);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cannabis_reform' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'cannabis_reform', 20, false, 'yea_opposes', 'Title X, Sec. 10005(a). Sec. 10005(a) changes the hemp THC limit to total THC, counting THCA, and makes growers state whether they grow industrial hemp, which narrows what counts as legal hemp. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Endangered species steps in pesticide reviews') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Endangered species steps in pesticide reviews', 'Title X, Sec. 10204(b): Sec. 10204(b) requires interim pesticide registration review decisions to include measures to reduce harm to endangered species and their critical habitat.', 'pesticide_rules', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm', 230);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pesticide_rules' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'pesticide_rules', 20, false, 'yea_supports', 'Title X, Sec. 10204(b). Sec. 10204(b) requires interim pesticide registration review decisions to include measures to reduce harm to endangered species and their critical habitat. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Pesticide review deadline pushed to 2031') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Pesticide review deadline pushed to 2031', 'Title X, Sec. 10204(a): Sec. 10204(a) pushes the deadline for pesticide registration reviews from 2022 to 2031, giving EPA more time before reviews are due.', 'pesticide_rules', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm', 240);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pesticide_rules' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'pesticide_rules', 20, false, 'yea_opposes', 'Title X, Sec. 10204(a). Sec. 10204(a) pushes the deadline for pesticide registration reviews from 2022 to 2031, giving EPA more time before reviews are due. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm');
  END IF;
END $$;

-- H.R. 3838 · 119th · H.R. 3838 as passed by the House on September 10, 2025 (231-196; GovInfo BILLS-119hr3838eh)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 3838' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 1B: vr_measures H.R. 3838 (119th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Golden Dome missile defense') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Golden Dome missile defense', 'Div. A, Sec. 1642: Sec. 1642 requires a plan to build and field the Golden Dome next-generation air and missile defense system.', 'strong_defense', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Military allowances') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Military allowances', 'Div. A, Title VI, Subtitle C (Secs. 621-626): Sec. 621 leaves the housing allowance out of income when figuring the basic needs allowance, Sec. 622 sets the family separation allowance at $400 a month, and Secs. 623-626 review food and housing allowances.', 'military_pay_families', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm', 110);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'military_pay_families' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'military_pay_families', 20, false, 'yea_supports', 'Div. A, Title VI, Subtitle C (Secs. 621-626). Sec. 621 leaves the housing allowance out of income when figuring the basic needs allowance, Sec. 622 sets the family separation allowance at $400 a month, and Secs. 623-626 review food and housing allowances. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Military child care') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Military child care', 'Div. A, Title V, Subtitle H (Secs. 572-574): Secs. 572-573 set up pilot programs to raise child care payments and add infant and toddler slots in high-cost areas, and Sec. 574 extends help for in-home child care.', 'child_care', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm', 120);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'child_care' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'child_care', 20, false, 'yea_supports', 'Div. A, Title V, Subtitle H (Secs. 572-574). Secs. 572-573 set up pilot programs to raise child care payments and add infant and toddler slots in high-cost areas, and Sec. 574 extends help for in-home child care. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'No DEI programs at the Defense Department') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'No DEI programs at the Defense Department', 'Div. A, Secs. 525, 901: Sec. 525 bars funds in the Act for diversity, equity and inclusion programs, and Sec. 901 ends the Defense Department''s DEI programs and reporting rules.', 'end_dei', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm', 130);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'end_dei' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'end_dei', 20, false, 'yea_supports', 'Div. A, Secs. 525, 901. Sec. 525 bars funds in the Act for diversity, equity and inclusion programs, and Sec. 901 ends the Defense Department''s DEI programs and reporting rules. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Limits on gender transition care and gender identity questions') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Limits on gender transition care and gender identity questions', 'Div. A, Secs. 578, 599A, 713: Sec. 578 bars gender transition procedures for minor dependents through the Exceptional Family Member Program, Sec. 713 bars TRICARE from covering gender-related medical treatment, and Sec. 599A bars Defense Department forms from asking about gender identity.', 'lgbtq_rights', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm', 140);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lgbtq_rights' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lgbtq_rights', 20, false, 'yea_opposes', 'Div. A, Secs. 578, 599A, 713. Sec. 578 bars gender transition procedures for minor dependents through the Exceptional Family Member Program, Sec. 713 bars TRICARE from covering gender-related medical treatment, and Sec. 599A bars Defense Department forms from asking about gender identity. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Women''s sports at the service academies') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Women''s sports at the service academies', 'Div. A, Sec. 549K: Sec. 549K bars male cadets and midshipmen from women''s athletic programs at the service academies.', 'trans_athletes', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm', 150);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'trans_athletes' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'trans_athletes', 20, false, 'yea_opposes', 'Div. A, Sec. 549K. Sec. 549K bars male cadets and midshipmen from women''s athletic programs at the service academies. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'No new COVID-19 vaccine mandate') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'No new COVID-19 vaccine mandate', 'Div. A, Sec. 526: Sec. 526 bars the Defense Secretary from issuing a new COVID-19 vaccine mandate for service members.', 'medical_freedom', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm', 160);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'medical_freedom' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'medical_freedom', 20, false, 'yea_supports', 'Div. A, Sec. 526. Sec. 526 bars the Defense Secretary from issuing a new COVID-19 vaccine mandate for service members. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Collective bargaining for defense civilians') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Collective bargaining for defense civilians', 'Div. A, Sec. 1110: Sec. 1110 bars fiscal year 2026 defense funds from carrying out Executive Order 14251, which removed many federal workers from union bargaining.', 'union_rights', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm', 170);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'union_rights' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'union_rights', 20, false, 'yea_supports', 'Div. A, Sec. 1110. Sec. 1110 bars fiscal year 2026 defense funds from carrying out Executive Order 14251, which removed many federal workers from union bargaining. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'End of electric vehicle preference') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'End of electric vehicle preference', 'Div. A, Sec. 324: Sec. 324 removes the Defense Department''s preference for buying electric or hybrid vehicles.', 'ev_mandates', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm', 180);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'ev_mandates' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'ev_mandates', 20, false, 'yea_opposes', 'Div. A, Sec. 324. Sec. 324 removes the Defense Department''s preference for buying electric or hybrid vehicles. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Nuclear energy for military bases') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Nuclear energy for military bases', 'Div. A, Title III, Subtitle B (Secs. 311, 316, 318, 321): Sec. 316 sets up an Advanced Nuclear Technologies Transition Working Group, Sec. 318 starts a Navy pilot program on base nuclear energy, and Sec. 321 studies small modular reactors.', 'nuclear_power', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm', 190);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'nuclear_power' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'nuclear_power', 20, false, 'yea_supports', 'Div. A, Title III, Subtitle B (Secs. 311, 316, 318, 321). Sec. 316 sets up an Advanced Nuclear Technologies Transition Working Group, Sec. 318 starts a Navy pilot program on base nuclear energy, and Sec. 321 studies small modular reactors. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Defense help securing the southern border') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Defense help securing the southern border', 'Div. A, Sec. 1043: Sec. 1043 lets the Defense Secretary sign contracts to help U.S. Customs and Border Protection secure the southern land border.', 'border_security', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm', 200);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'border_security' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'border_security', 20, false, 'yea_supports', 'Div. A, Sec. 1043. Sec. 1043 lets the Defense Secretary sign contracts to help U.S. Customs and Border Protection secure the southern land border. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Penalties for unlawful entry onto military property') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Penalties for unlawful entry onto military property', 'Div. A, Sec. 1733G: Sec. 1733G raises penalties for unlawfully entering military property and for breaking national defense area security rules, up to two years in prison.', 'tough_on_crime', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm', 210);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tough_on_crime' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'tough_on_crime', 20, false, 'yea_supports', 'Div. A, Sec. 1733G. Sec. 1733G raises penalties for unlawfully entering military property and for breaking national defense area security rules, up to two years in prison. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Sale of surplus military pistols') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Sale of surplus military pistols', 'Div. A, Sec. 1704: Sec. 1704 adds surplus .45 caliber M45 pistols, parts and ammunition to what the Army can transfer for sale to the public through the Civilian Marksmanship Program.', 'gun_rights', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm', 220);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gun_rights' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gun_rights', 20, false, 'yea_supports', 'Div. A, Sec. 1704. Sec. 1704 adds surplus .45 caliber M45 pistols, parts and ammunition to what the Army can transfer for sale to the public through the Civilian Marksmanship Program. A yea enacts it. Minor-level effect. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Israel defense cooperation') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Israel defense cooperation', 'Div. A, Title XII, Subtitle B (Secs. 1211-1217): Sec. 1211 extends the war reserve stockpile for Israel to 2029, Secs. 1212-1213 extend joint anti-tunnel and counter-drone work, and Secs. 1216-1217 add defense innovation and industrial base ties.', 'israel_support', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm', 230);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'israel_support' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'israel_support', 20, false, 'yea_supports', 'Div. A, Title XII, Subtitle B (Secs. 1211-1217). Sec. 1211 extends the war reserve stockpile for Israel to 2029, Secs. 1212-1213 extend joint anti-tunnel and counter-drone work, and Secs. 1216-1217 add defense innovation and industrial base ties. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Taiwan security cooperation') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Taiwan security cooperation', 'Div. A, Secs. 1313, 1320-1324: Sec. 1313 makes up to $1,000,000,000 available in fiscal year 2026 for the Taiwan Security Cooperation Initiative, and Secs. 1321-1324 add defense industry ties and resilience support.', 'taiwan_support', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm', 240);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'taiwan_support' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'taiwan_support', 20, false, 'yea_supports', 'Div. A, Secs. 1313, 1320-1324. Sec. 1313 makes up to $1,000,000,000 available in fiscal year 2026 for the Taiwan Security Cooperation Initiative, and Secs. 1321-1324 add defense industry ties and resilience support. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Ukraine Security Assistance Initiative') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Ukraine Security Assistance Initiative', 'Div. A, Sec. 1302: Sec. 1302 authorizes $300,000,000 a year for fiscal years 2026 and 2027 for the Ukraine Security Assistance Initiative, extends it to 2028, and requires a presidential national-interest finding before funds are spent.', 'ukraine_aid', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm', 250);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'ukraine_aid' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'ukraine_aid', 20, false, 'yea_supports', 'Div. A, Sec. 1302. Sec. 1302 authorizes $300,000,000 a year for fiscal years 2026 and 2027 for the Ukraine Security Assistance Initiative, extends it to 2028, and requires a presidential national-interest finding before funds are spent. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Limits on Chinese technology and arms sales') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Limits on Chinese technology and arms sales', 'Div. A, Secs. 821, 870, 1735: Secs. 821 and 870 bar the Defense Department from buying computers, printers and other technology from Chinese-controlled companies, and Sec. 1735 requires a strategy to counter China''s arms sales.', 'china_policy', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm', 260);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'china_policy' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'china_policy', 20, false, 'yea_supports', 'Div. A, Secs. 821, 870, 1735. Secs. 821 and 870 bar the Defense Department from buying computers, printers and other technology from Chinese-controlled companies, and Sec. 1735 requires a strategy to counter China''s arms sales. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Cyber education and telecom security') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Cyber education and telecom security', 'Div. A, Secs. 1502, 1513: Sec. 1502 writes the National Centers of Academic Excellence in Cybersecurity into law, and Sec. 1513 updates cyber security rules for Navy telecom contracts.', 'cybersecurity', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm', 270);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cybersecurity' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'cybersecurity', 20, false, 'yea_supports', 'Div. A, Secs. 1502, 1513. Sec. 1502 writes the National Centers of Academic Excellence in Cybersecurity into law, and Sec. 1513 updates cyber security rules for Navy telecom contracts. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Military cyber forces and AI') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Military cyber forces and AI', 'Div. A, Title XV, Subtitles A and D (Secs. 1503-1506, 1531-1533): Secs. 1503-1506 assess cyber operations support and Joint Task Force-Cyber, and Secs. 1531-1533 set AI security policy and generative AI use for national security.', 'military_cyber_ai', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm', 280);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'military_cyber_ai' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'military_cyber_ai', 20, false, 'yea_supports', 'Div. A, Title XV, Subtitles A and D (Secs. 1503-1506, 1531-1533). Secs. 1503-1506 assess cyber operations support and Joint Task Force-Cyber, and Secs. 1531-1533 set AI security policy and generative AI use for national security. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Nuclear weapons complex') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Nuclear weapons complex', 'Div. C, Secs. 3101, 3112, 3125: Sec. 3101 authorizes funds for the National Nuclear Security Administration, Sec. 3112 covers stockpile responsiveness and rapid capabilities, and Sec. 3125 requires a plan to modernize the nuclear security enterprise.', 'nuclear_weapons', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm', 290);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'nuclear_weapons' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'nuclear_weapons', 20, false, 'yea_supports', 'Div. C, Secs. 3101, 3112, 3125. Sec. 3101 authorizes funds for the National Nuclear Security Administration, Sec. 3112 covers stockpile responsiveness and rapid capabilities, and Sec. 3125 requires a plan to modernize the nuclear security enterprise. A yea enacts it. Batch 1B section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3838eh/html/BILLS-119hr3838eh.htm');
  END IF;
END $$;
