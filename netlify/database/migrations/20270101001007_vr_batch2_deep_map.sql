-- ────────────────────────────────────────────────────────────────────────────
-- Big-bill deep mapping, batch 2 (Dec 2026): H.R. 3633, H.R. 6644, H.R. 6955, H.R. 7757
-- ────────────────────────────────────────────────────────────────────────────
-- MERGE ORDER. This is migration 20270101001007. It must merge AFTER #1549 (batch 1B, 001006). A migration
-- that sorts before one already applied makes the Netlify preview fail, so #1549 goes first.
--
-- WHAT IT ADDS (all 119th Congress; GovInfo texts BILLS-119hr3633eh, BILLS-119hr6644enr,
-- BILLS-119hr6955eh, BILLS-119hr7757eh, the versions each recorded vote was on).
--   1. vr_measure_provisions rows (preview only; per-provision scoring is not live) naming the section
--      each topic rests on.
--   2. vr_measure_issues rows (is_primary = false, weight 20, weight is not read by live scoring).
--   Rule (owner, Dec 9, 2026): a clear supports or opposes side plus a cited section is scored. Tag-only
--   (db/bill-topic-tags.json) is only for incidental mentions with no side: H.R. 7757 opioid_crisis (Sec. 514).
--   Minor-level effects (noted in each rationale): H.R. 6644 and H.R. 6955 congress_oversight (annual testimony).
--   No new issue keys. H.R. 9237 is not in this batch: its engrossed text is not yet on GovInfo.
--
-- Idempotent: a missing measure raises a NOTICE and is skipped; an existing (measure_id, issue_key,
-- support_meaning) is not inserted twice; each provision is guarded by NOT EXISTS on its label.
-- pack-generation: derived — every inserted vr_measure_issues row moves mappingVersion() in
--   netlify/lib/vr-pack.ts.

-- H.R. 3633 · 119th · H.R. 3633 as passed by the House on July 17, 2025 (CLARITY Act; GovInfo BILLS-119hr3633eh)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 3633' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 2: vr_measures H.R. 3633 (119th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Ban on a Federal Reserve digital currency') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Ban on a Federal Reserve digital currency', 'Title VI (Anti-CBDC Surveillance State Act), Secs. 602-604: Secs. 602-604 bar Federal Reserve banks from offering or issuing a central bank digital currency, directly or indirectly.', 'crypto_cbdc', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3633eh/html/BILLS-119hr3633eh.htm', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Digital commodities exempt from State securities laws') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Digital commodities exempt from State securities laws', 'Title III, Sec. 308: Sec. 308 makes every digital commodity a covered security under Section 18(b) of the Securities Act of 1933, which takes it out of State securities registration rules; Sec. 308(b) keeps State anti-fraud authority.', 'states_federal_power', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3633eh/html/BILLS-119hr3633eh.htm', 110);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'states_federal_power' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'states_federal_power', 20, false, 'yea_opposes', 'Title III, Sec. 308. Sec. 308 makes every digital commodity a covered security under Section 18(b) of the Securities Act of 1933, which takes it out of State securities registration rules; Sec. 308(b) keeps State anti-fraud authority. A yea enacts it. Batch 2 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr3633eh/html/BILLS-119hr3633eh.htm');
  END IF;
END $$;

-- H.R. 6644 · 119th · H.R. 6644 as enacted (21st Century ROAD to Housing Act; GovInfo BILLS-119hr6644enr)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 6644' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 2: vr_measures H.R. 6644 (119th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Bar on a Federal Reserve digital currency') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Bar on a Federal Reserve digital currency', 'Title XI, Sec. 1101: Sec. 1101 bars the Federal Reserve from issuing a central bank digital currency.', 'crypto_cbdc', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6644enr/html/BILLS-119hr6644enr.htm', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Homes are for people, not corporations') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Homes are for people, not corporations', 'Title X, Sec. 1001: Sec. 1001 bars large institutional investors from buying more single-family homes, except for listed purchases such as new builds, renovations for sale and build-to-rent programs.', 'institutional_homebuyers', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6644enr/html/BILLS-119hr6644enr.htm', 110);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'institutional_homebuyers' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'institutional_homebuyers', 20, false, 'yea_supports', 'Title X, Sec. 1001. Sec. 1001 bars large institutional investors from buying more single-family homes, except for listed purchases such as new builds, renovations for sale and build-to-rent programs. This is the enacted text. Batch 2 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6644enr/html/BILLS-119hr6644enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Homelessness aid flexibility and housing for unhoused disabled veterans') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Homelessness aid flexibility and housing for unhoused disabled veterans', 'Title V, Sec. 503; Title VI, Sec. 602: Sec. 503 lets homeless assistance recipients ask to waive a spending cap for fiscal years 2027-2030, and Sec. 602 leaves VA disability pay out of income checks for the HUD-VASH supported housing program.', 'homeless', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6644enr/html/BILLS-119hr6644enr.htm', 120);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'homeless' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'homeless', 20, false, 'yea_supports', 'Title V, Sec. 503; Title VI, Sec. 602. Sec. 503 lets homeless assistance recipients ask to waive a spending cap for fiscal years 2027-2030, and Sec. 602 leaves VA disability pay out of income checks for the HUD-VASH supported housing program. This is the enacted text. Batch 2 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6644enr/html/BILLS-119hr6644enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Veterans housing and VA loan disclosures') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Veterans housing and VA loan disclosures', 'Title VI, Secs. 602-603: Sec. 602 leaves VA disability pay out of income checks for HUD-VASH housing, and Sec. 603 adds VA-guaranteed loans to the FHA informed-choice disclosure.', 'veterans', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6644enr/html/BILLS-119hr6644enr.htm', 130);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'veterans' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'veterans', 20, false, 'yea_supports', 'Title VI, Secs. 602-603. Sec. 602 leaves VA disability pay out of income checks for HUD-VASH housing, and Sec. 603 adds VA-guaranteed loans to the FHA informed-choice disclosure. This is the enacted text. Batch 2 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6644enr/html/BILLS-119hr6644enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Reforming Disaster Recovery Act') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Reforming Disaster Recovery Act', 'Title V, Sec. 504: Sec. 504 makes HUD lead its disaster recovery work under the national response and recovery frameworks and sets up a Long-Term Disaster Recovery Fund.', 'disaster_resilience', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6644enr/html/BILLS-119hr6644enr.htm', 140);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'disaster_resilience' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'disaster_resilience', 20, false, 'yea_supports', 'Title V, Sec. 504. Sec. 504 makes HUD lead its disaster recovery work under the national response and recovery frameworks and sets up a Long-Term Disaster Recovery Fund. This is the enacted text. Batch 2 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6644enr/html/BILLS-119hr6644enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Annual HUD testimony to Congress') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Annual HUD testimony to Congress', 'Title VII, Sec. 701: Sec. 701 requires the HUD Secretary to testify every year before the House Financial Services and Senate Banking committees on the department’s programs, housing conditions and finances.', 'congress_oversight', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6644enr/html/BILLS-119hr6644enr.htm', 150);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'congress_oversight' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'congress_oversight', 20, false, 'yea_supports', 'Title VII, Sec. 701. Sec. 701 requires the HUD Secretary to testify every year before the House Financial Services and Senate Banking committees on the department’s programs, housing conditions and finances. This is the enacted text. Minor-level effect. Batch 2 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6644enr/html/BILLS-119hr6644enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Longer exam cycles for more community banks') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Longer exam cycles for more community banks', 'Title IX, Sec. 903: Sec. 903 raises the asset limit for the longer federal bank exam cycle from $3,000,000,000 to $6,000,000,000.', 'gov_regulation', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6644enr/html/BILLS-119hr6644enr.htm', 160);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_regulation' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_regulation', 20, false, 'yea_supports', 'Title IX, Sec. 903. Sec. 903 raises the asset limit for the longer federal bank exam cycle from $3,000,000,000 to $6,000,000,000. This is the enacted text. Batch 2 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6644enr/html/BILLS-119hr6644enr.htm');
  END IF;
END $$;

-- H.R. 6955 · 119th · H.R. 6955 as passed by the House on July 21, 2026 (Main Street Capital Access Act; GovInfo BILLS-119hr6955eh)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 6955' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 2: vr_measures H.R. 6955 (119th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Annual CDFI Fund testimony to Congress') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Annual CDFI Fund testimony to Congress', 'Title I, Sec. 103: Sec. 103 requires the Treasury Secretary or a designee to testify each year, at the committee chairs’ discretion, on the operations of the CDFI Fund.', 'congress_oversight', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6955eh/html/BILLS-119hr6955eh.htm', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'congress_oversight' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'congress_oversight', 20, false, 'yea_supports', 'Title I, Sec. 103. Sec. 103 requires the Treasury Secretary or a designee to testify each year, at the committee chairs’ discretion, on the operations of the CDFI Fund. A yea enacts it. Minor-level effect. Batch 2 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6955eh/html/BILLS-119hr6955eh.htm');
  END IF;
END $$;

-- H.R. 7757 · 119th · H.R. 7757 as passed by the House on June 29, 2026 (KIDS Act; GovInfo BILLS-119hr7757eh)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 7757' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 2: vr_measures H.R. 7757 (119th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'AI chatbot rules for minors') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'AI chatbot rules for minors', 'Title IV, Secs. 403-405: Sec. 403 bars a chatbot from telling a covered user it is a licensed professional unless true; Secs. 404-405 require chatbot disclosures and provider policies.', 'ai_regulation', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7757eh/html/BILLS-119hr7757eh.htm', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'ai_regulation' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'ai_regulation', 20, false, 'yea_supports', 'Title IV, Secs. 403-405. Sec. 403 bars a chatbot from telling a covered user it is a licensed professional unless true; Secs. 404-405 require chatbot disclosures and provider policies. A yea enacts it. Batch 2 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr7757eh/html/BILLS-119hr7757eh.htm');
  END IF;
END $$;
