-- ────────────────────────────────────────────────────────────────────────────
-- Big-bill deep mapping, batch 3 (Dec 2026): H.R. 3746 (118th), H.R. 7888 (118th), S. 2938 (117th), H.R. 5376 (117th), H.R. 815 (118th)
-- ────────────────────────────────────────────────────────────────────────────
-- MERGE ORDER. This is migration 20270101001010. It must merge AFTER the replacement for #1557 (001008) and
-- AFTER #1562 (001009). A migration that sorts before one already applied makes the Netlify preview fail.
--
-- WHAT IT ADDS (all enacted law; GovInfo enrolled texts BILLS-118hr3746enr, BILLS-118hr7888enr,
-- BILLS-117s2938enr, BILLS-117hr5376enr, BILLS-118hr815enr, the text each recorded vote was on).
--   1. vr_measure_provisions rows (preview only; per-provision scoring is not live) naming the section
--      each topic rests on.
--   2. vr_measure_issues rows (is_primary = false, weight 20, weight is not read by live scoring).
--   Rule (owner, Dec 9, 2026): a clear supports or opposes side plus a cited section is scored. Tag-only
--   (db/bill-topic-tags.json) is only for incidental mentions with no side or a section that cuts both ways.
--   Minor-level effects (noted in each rationale): H.R. 7888 immig_fentanyl (Sec. 23) and border_security (Sec. 24).
--   No new issue keys.
--
-- Idempotent: a missing measure raises a NOTICE and is skipped; an existing (measure_id, issue_key,
-- support_meaning) is not inserted twice; each provision is guarded by NOT EXISTS on its label.
-- pack-generation: derived — every inserted vr_measure_issues row moves mappingVersion() in
--   netlify/lib/vr-pack.ts.

-- H.R. 3746 · 118th · H.R. 3746 as enacted (Fiscal Responsibility Act of 2023; GovInfo BILLS-118hr3746enr)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 118 AND number = 'H.R. 3746' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 3: vr_measures H.R. 3746 (118th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'SNAP work rule age cutoff and new exemptions') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'SNAP work rule age cutoff and new exemptions', 'Division C, Title II, Sec. 311: Sec. 311 sets the age above which adults are exempt from the SNAP work rule at 51 in fiscal year 2023, 53 in 2024 and 55 from 2025, and exempts homeless people, veterans and young adults who aged out of foster care.', 'safety_net_work_requirements', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-118hr3746enr/html/BILLS-118hr3746enr.htm', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'safety_net_work_requirements' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'safety_net_work_requirements', 20, false, 'yea_supports', 'Division C, Title II, Sec. 311. Sec. 311 sets the age above which adults are exempt from the SNAP work rule at 51 in fiscal year 2023, 53 in 2024 and 55 from 2025, and exempts homeless people, veterans and young adults who aged out of foster care. This is the enacted text. Batch 3 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-118hr3746enr/html/BILLS-118hr3746enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'End of the student loan payment pause') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'End of the student loan payment pause', 'Division B, Title IV, Sec. 271: Sec. 271 ends the CARES Act pause on federal student loan payments and interest 60 days after June 30, 2023, and bars the Education Secretary from extending it without a new law.', 'student_debt_college_access', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-118hr3746enr/html/BILLS-118hr3746enr.htm', 110);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'student_debt_college_access' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'student_debt_college_access', 20, false, 'yea_opposes', 'Division B, Title IV, Sec. 271. Sec. 271 ends the CARES Act pause on federal student loan payments and interest 60 days after June 30, 2023, and bars the Education Secretary from extending it without a new law. This is the enacted text. Batch 3 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-118hr3746enr/html/BILLS-118hr3746enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Rescission of IRS funding from the Inflation Reduction Act') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Rescission of IRS funding from the Inflation Reduction Act', 'Division B, Title II, Sec. 251: Sec. 251 rescinds $1,389,525,000 of the unobligated Internal Revenue Service funds that section 10301 of the Inflation Reduction Act of 2022 provided.', 'irs_funding', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-118hr3746enr/html/BILLS-118hr3746enr.htm', 120);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'irs_funding' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'irs_funding', 20, false, 'yea_opposes', 'Division B, Title II, Sec. 251. Sec. 251 rescinds $1,389,525,000 of the unobligated Internal Revenue Service funds that section 10301 of the Inflation Reduction Act of 2022 provided. This is the enacted text. Batch 3 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-118hr3746enr/html/BILLS-118hr3746enr.htm');
  END IF;
END $$;

-- H.R. 7888 · 118th · H.R. 7888 as enacted (Reforming Intelligence and Securing America Act; GovInfo BILLS-118hr7888enr)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 118 AND number = 'H.R. 7888' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 3: vr_measures H.R. 7888 (118th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Two-year extension of Section 702 and wider provider definition') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Two-year extension of Section 702 and wider provider definition', 'Secs. 19 and 25: Sec. 19 extends the Section 702 collection authority for two years from enactment, and Sec. 25 widens the definition of electronic communication service provider to cover other providers with access to equipment that transmits or stores communications.', 'privacy_rights', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-118hr7888enr/html/BILLS-118hr7888enr.htm', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Limits on FBI queries and a repeal of abouts collection') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Limits on FBI queries and a repeal of abouts collection', 'Secs. 2, 3 and 22: Sec. 2 requires FBI supervisor or attorney approval before a query using a United States person term, Sec. 3 bars FBI queries solely designed to find evidence of a crime (with exceptions), and Sec. 22 repeals the authority to resume abouts collection.', 'privacy_rights', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-118hr7888enr/html/BILLS-118hr7888enr.htm', 110);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Annual FBI report to Congress on Section 702 queries') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Annual FBI report to Congress on Section 702 queries', 'Sec. 11: Sec. 11 requires the FBI Director to send the intelligence and judiciary committees an annual report that includes the number of United States person queries.', 'congress_oversight', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-118hr7888enr/html/BILLS-118hr7888enr.htm', 120);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Drug production and financing counted as foreign intelligence') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Drug production and financing counted as foreign intelligence', 'Sec. 23: Sec. 23 adds the international production, distribution or financing of illicit synthetic drugs, opioids, cocaine and their precursors to the definition of foreign intelligence in FISA.', 'immig_fentanyl', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-118hr7888enr/html/BILLS-118hr7888enr.htm', 130);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'immig_fentanyl' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'immig_fentanyl', 20, false, 'yea_supports', 'Sec. 23. Sec. 23 adds the international production, distribution or financing of illicit synthetic drugs, opioids, cocaine and their precursors to the definition of foreign intelligence in FISA. This is the enacted text. Minor-level effect. Batch 3 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-118hr7888enr/html/BILLS-118hr7888enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Vetting of non-U.S. persons seeking to travel to the United States') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Vetting of non-U.S. persons seeking to travel to the United States', 'Sec. 24: Sec. 24 requires Section 702 procedures to let agencies vet all non-U.S. persons being processed for travel to the United States, using terms that are not United States person query terms.', 'border_security', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-118hr7888enr/html/BILLS-118hr7888enr.htm', 140);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'border_security' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'border_security', 20, false, 'yea_supports', 'Sec. 24. Sec. 24 requires Section 702 procedures to let agencies vet all non-U.S. persons being processed for travel to the United States, using terms that are not United States person query terms. This is the enacted text. Minor-level effect. Batch 3 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-118hr7888enr/html/BILLS-118hr7888enr.htm');
  END IF;
END $$;

-- S. 2938 · 117th · S. 2938 as enacted (Bipartisan Safer Communities Act; GovInfo BILLS-117s2938enr)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'senate' AND congress = 117 AND number = 'S. 2938' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 3: vr_measures S. 2938 (117th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Federal crimes for straw purchasing and firearms trafficking') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Federal crimes for straw purchasing and firearms trafficking', 'Division A, Title II, Sec. 12004: Sec. 12004 makes straw purchasing and trafficking in firearms federal crimes, with prison terms of up to 15 years and up to 25 years where the person has reasonable cause to believe the gun will be used in a felony, a terrorism crime or a drug trafficking crime.', 'tough_on_crime', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117s2938enr/html/BILLS-117s2938enr.htm', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tough_on_crime' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'tough_on_crime', 20, false, 'yea_supports', 'Division A, Title II, Sec. 12004. Sec. 12004 makes straw purchasing and trafficking in firearms federal crimes, with prison terms of up to 15 years and up to 25 years where the person has reasonable cause to believe the gun will be used in a felony, a terrorism crime or a drug trafficking crime. This is the enacted text. Batch 3 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-117s2938enr/html/BILLS-117s2938enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Added funding for state and local law enforcement grants') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Added funding for state and local law enforcement grants', 'Division B, Title I (State and Local Law Enforcement Assistance; Community Oriented Policing Services): Division B, Title I adds $1.4 billion for Office of Justice Programs grants (including $750 million for Byrne JAG formula grants and $200 million for STOP School Violence Act grants) and $100 million for Community Oriented Policing Services grants.', 'back_police', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117s2938enr/html/BILLS-117s2938enr.htm', 110);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'back_police' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'back_police', 20, false, 'yea_supports', 'Division B, Title I (State and Local Law Enforcement Assistance; Community Oriented Policing Services). Division B, Title I adds $1.4 billion for Office of Justice Programs grants (including $750 million for Byrne JAG formula grants and $200 million for STOP School Violence Act grants) and $100 million for Community Oriented Policing Services grants. This is the enacted text. Batch 3 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-117s2938enr/html/BILLS-117s2938enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Juvenile records checks, dealer definition and dating-partner rule') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Juvenile records checks, dealer definition and dating-partner rule', 'Division A, Title II, Secs. 12001, 12002, 12005: Sec. 12001 allows up to 10 business days to look into possible disqualifying juvenile records for buyers under 21, Sec. 12002 changes the "engaged in the business" test to selling to predominantly earn a profit, and Sec. 12005 adds current or recent dating partners to the misdemeanor domestic violence gun bar.', 'gun_safety', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117s2938enr/html/BILLS-117s2938enr.htm', 120);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'School safety clearinghouse and STOP School Violence grants') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'School safety clearinghouse and STOP School Violence grants', 'Division A, Title III, Sec. 13302; Division B, Title I: Sec. 13302 creates a Federal Clearinghouse on School Safety Evidence-based Practices, and Division B, Title I adds $200 million for STOP School Violence Act grants.', 'school_safety', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117s2938enr/html/BILLS-117s2938enr.htm', 130);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Children and family mental health services') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Children and family mental health services', 'Division A, Title I, Secs. 11001 and 11005: Sec. 11001 adds planning grants for States in the community mental health services demonstration program, and Sec. 11005 expands pediatric mental health care access grants.', 'health_mental', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117s2938enr/html/BILLS-117s2938enr.htm', 140);
  END IF;
END $$;

-- H.R. 5376 · 117th · H.R. 5376 as enacted (Inflation Reduction Act of 2022; GovInfo BILLS-117hr5376enr)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 117 AND number = 'H.R. 5376' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 3: vr_measures H.R. 5376 (117th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Corporate alternative minimum tax') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Corporate alternative minimum tax', 'Title I, Subtitle A, Sec. 10101: Sec. 10101 sets a minimum tax of 15 percent of adjusted financial statement income for corporations whose average annual income over three years is above $1,000,000,000.', 'corporate_tax_rate', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr5376enr/html/BILLS-117hr5376enr.htm', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'corporate_tax_rate' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'corporate_tax_rate', 20, false, 'yea_supports', 'Title I, Subtitle A, Sec. 10101. Sec. 10101 sets a minimum tax of 15 percent of adjusted financial statement income for corporations whose average annual income over three years is above $1,000,000,000. This is the enacted text. Batch 3 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr5376enr/html/BILLS-117hr5376enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Medicare Part D out-of-pocket cap, vaccines and low-income help') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Medicare Part D out-of-pocket cap, vaccines and low-income help', 'Title I, Subtitle B, Secs. 11201, 11401 and 11404: Sec. 11201 redesigns Part D with a yearly out-of-pocket threshold of $2,000 for 2025, Sec. 11401 covers adult vaccines recommended by the ACIP under Part D, and Sec. 11404 raises the income limit for full Part D low-income subsidies to 150 percent from 2024.', 'medicare', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr5376enr/html/BILLS-117hr5376enr.htm', 110);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'medicare' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'medicare', 20, false, 'yea_supports', 'Title I, Subtitle B, Secs. 11201, 11401 and 11404. Sec. 11201 redesigns Part D with a yearly out-of-pocket threshold of $2,000 for 2025, Sec. 11401 covers adult vaccines recommended by the ACIP under Part D, and Sec. 11404 raises the income limit for full Part D low-income subsidies to 150 percent from 2024. This is the enacted text. Batch 3 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr5376enr/html/BILLS-117hr5376enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Credit for existing nuclear plants and uranium fuel supply') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Credit for existing nuclear plants and uranium fuel supply', 'Title I, Subtitle D, Sec. 13105; Title V, Sec. 50173: Sec. 13105 creates a zero-emission nuclear power production credit for electricity sold from qualified nuclear plants, and Sec. 50173 appropriates $700,000,000 for high-assay low-enriched uranium supply and related Energy Act programs.', 'nuclear_power', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr5376enr/html/BILLS-117hr5376enr.htm', 120);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'nuclear_power' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'nuclear_power', 20, false, 'yea_supports', 'Title I, Subtitle D, Sec. 13105; Title V, Sec. 50173. Sec. 13105 creates a zero-emission nuclear power production credit for electricity sold from qualified nuclear plants, and Sec. 50173 appropriates $700,000,000 for high-assay low-enriched uranium supply and related Energy Act programs. This is the enacted text. Batch 3 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr5376enr/html/BILLS-117hr5376enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Wildfire fuels reduction, coastal resilience and drought mitigation') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Wildfire fuels reduction, coastal resilience and drought mitigation', 'Title II, Sec. 23001; Title IV, Sec. 40001; Title V, Sec. 50233: Sec. 23001 appropriates $1,800,000,000 for hazardous fuels reduction in the wildland-urban interface, Sec. 40001 appropriates $2,600,000,000 for coastal communities and climate resilience, and Sec. 50233 appropriates $4,000,000,000 for drought mitigation grants.', 'disaster_resilience', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr5376enr/html/BILLS-117hr5376enr.htm', 130);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'disaster_resilience' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'disaster_resilience', 20, false, 'yea_supports', 'Title II, Sec. 23001; Title IV, Sec. 40001; Title V, Sec. 50233. Sec. 23001 appropriates $1,800,000,000 for hazardous fuels reduction in the wildland-urban interface, Sec. 40001 appropriates $2,600,000,000 for coastal communities and climate resilience, and Sec. 50233 appropriates $4,000,000,000 for drought mitigation grants. This is the enacted text. Batch 3 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr5376enr/html/BILLS-117hr5376enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Voluntary water use reduction in drought states') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Voluntary water use reduction in drought states', 'Title V, Sec. 50233: Sec. 50233 funds grants for voluntary reductions in diversions or water use and for system conservation projects that reduce water use, with priority for the Colorado River Basin.', 'water', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr5376enr/html/BILLS-117hr5376enr.htm', 140);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water', 20, false, 'yea_supports', 'Title V, Sec. 50233. Sec. 50233 funds grants for voluntary reductions in diversions or water use and for system conservation projects that reduce water use, with priority for the Colorado River Basin. This is the enacted text. Batch 3 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr5376enr/html/BILLS-117hr5376enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Domestic water supply projects for disadvantaged communities') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Domestic water supply projects for disadvantaged communities', 'Title V, Sec. 50231: Sec. 50231 appropriates $550,000,000 for planning, design or construction of water projects that bring domestic water supplies to communities and households without reliable access.', 'water_storage', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr5376enr/html/BILLS-117hr5376enr.htm', 150);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water_storage' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'water_storage', 20, false, 'yea_supports', 'Title V, Sec. 50231. Sec. 50231 appropriates $550,000,000 for planning, design or construction of water projects that bring domestic water supplies to communities and households without reliable access. This is the enacted text. Batch 3 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr5376enr/html/BILLS-117hr5376enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Conservation money for national parks and public lands') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Conservation money for national parks and public lands', 'Title V, Secs. 50221, 50222 and 50224: Secs. 50221 and 50222 each appropriate $250,000,000 for conservation, resilience and ecosystem restoration on National Park Service and Bureau of Land Management lands, and Sec. 50224 appropriates $200,000,000 for park deferred maintenance.', 'lands_preserve', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr5376enr/html/BILLS-117hr5376enr.htm', 160);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_preserve' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'lands_preserve', 20, false, 'yea_supports', 'Title V, Secs. 50221, 50222 and 50224. Secs. 50221 and 50222 each appropriate $250,000,000 for conservation, resilience and ecosystem restoration on National Park Service and Bureau of Land Management lands, and Sec. 50224 appropriates $200,000,000 for park deferred maintenance. This is the enacted text. Batch 3 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr5376enr/html/BILLS-117hr5376enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Farm loan relief for at-risk farm operations') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Farm loan relief for at-risk farm operations', 'Title II, Subtitle C, Sec. 22006: Sec. 22006 appropriates $3,100,000,000 for relief to distressed Farm Service Agency borrowers whose agricultural operations are at financial risk.', 'rural_ag', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr5376enr/html/BILLS-117hr5376enr.htm', 170);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'rural_ag' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'rural_ag', 20, false, 'yea_supports', 'Title II, Subtitle C, Sec. 22006. Sec. 22006 appropriates $3,100,000,000 for relief to distressed Farm Service Agency borrowers whose agricultural operations are at financial risk. This is the enacted text. Batch 3 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr5376enr/html/BILLS-117hr5376enr.htm');
  END IF;
END $$;

-- H.R. 815 · 118th · H.R. 815 as enacted (Israel, Ukraine and Indo-Pacific security supplemental and related divisions; GovInfo BILLS-118hr815enr)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 118 AND number = 'H.R. 815' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 3: vr_measures H.R. 815 (118th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Missile defense and military financing for Israel') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Missile defense and military financing for Israel', 'Division A, Title I (Defense-Wide procurement) and Title III (Foreign Military Financing): Division A, Title I sets aside $4,000,000,000 for Iron Dome and David’s Sling and $1,200,000,000 for Iron Beam, and Title III provides $3,500,000,000 in Foreign Military Financing for Israel.', 'israel_military_aid', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-118hr815enr/html/BILLS-118hr815enr.htm', 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'israel_military_aid' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'israel_military_aid', 20, false, 'yea_supports', 'Division A, Title I (Defense-Wide procurement) and Title III (Foreign Military Financing). Division A, Title I sets aside $4,000,000,000 for Iron Dome and David’s Sling and $1,200,000,000 for Iron Beam, and Title III provides $3,500,000,000 in Foreign Military Financing for Israel. This is the enacted text. Batch 3 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-118hr815enr/html/BILLS-118hr815enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Humanitarian aid funding') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Humanitarian aid funding', 'Division A, Title III (humanitarian assistance): Division A, Title III appropriates $5,655,000,000 and $3,495,000,000 to address humanitarian needs of vulnerable populations, including emergency food and shelter.', 'usaid_foreign_aid', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-118hr815enr/html/BILLS-118hr815enr.htm', 110);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'usaid_foreign_aid' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'usaid_foreign_aid', 20, false, 'yea_opposes', 'Division A, Title III (humanitarian assistance). Division A, Title III appropriates $5,655,000,000 and $3,495,000,000 to address humanitarian needs of vulnerable populations, including emergency food and shelter. This is the enacted text. Batch 3 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-118hr815enr/html/BILLS-118hr815enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Taiwan and Indo-Pacific deterrence and data limits') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Taiwan and Indo-Pacific deterrence and data limits', 'Division C, Titles I and III; Division I, Sec. 2: Division C appropriates $1,900,000,000 to respond to the situation in Taiwan, $2,155,000,000 for the submarine industrial base and $2,000,000,000 in Indo-Pacific Foreign Military Financing, and Division I, Sec. 2 bars data brokers from selling sensitive data on U.S. individuals to foreign adversary countries.', 'china_policy', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-118hr815enr/html/BILLS-118hr815enr.htm', 120);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'china_policy' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'china_policy', 20, false, 'yea_supports', 'Division C, Titles I and III; Division I, Sec. 2. Division C appropriates $1,900,000,000 to respond to the situation in Taiwan, $2,155,000,000 for the submarine industrial base and $2,000,000,000 in Indo-Pacific Foreign Military Financing, and Division I, Sec. 2 bars data brokers from selling sensitive data on U.S. individuals to foreign adversary countries. This is the enacted text. Batch 3 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-118hr815enr/html/BILLS-118hr815enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Ban on selling Americans’ sensitive data to foreign adversaries') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Ban on selling Americans’ sensitive data to foreign adversaries', 'Division I, Sec. 2: Division I, Sec. 2 makes it unlawful for a data broker to sell, license, trade, transfer or give access to personally identifiable sensitive data of a United States individual to a foreign adversary country or an entity it controls, with enforcement by the Federal Trade Commission.', 'privacy_rights', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-118hr815enr/html/BILLS-118hr815enr.htm', 130);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'privacy_rights' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'privacy_rights', 20, false, 'yea_supports', 'Division I, Sec. 2. Division I, Sec. 2 makes it unlawful for a data broker to sell, license, trade, transfer or give access to personally identifiable sensitive data of a United States individual to a foreign adversary country or an entity it controls, with enforcement by the Federal Trade Commission. This is the enacted text. Batch 3 section mapping (Dec 2026); weight 20, the lowest weight this bill''s other secondary rows use.', 'https://www.govinfo.gov/content/pkg/BILLS-118hr815enr/html/BILLS-118hr815enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Foreign adversary controlled applications') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Foreign adversary controlled applications', 'Division H, Sec. 2: Division H, Sec. 2 makes it unlawful to distribute, maintain or update a foreign adversary controlled application, such as through an app store or hosting service, in the United States.', 'tiktok_ban', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-118hr815enr/html/BILLS-118hr815enr.htm', 140);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Sanctions and anti-money laundering for fentanyl trafficking') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)
    VALUES (m_id, 'Sanctions and anti-money laundering for fentanyl trafficking', 'Division E (FEND Off Fentanyl Act), Secs. 3103 and 3201: Division E, Sec. 3103 imposes sanctions on transnational criminal organizations involved in fentanyl trafficking, and Sec. 3201 designates illicit fentanyl transactions of sanctioned persons as of primary money laundering concern.', 'immig_fentanyl', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-118hr815enr/html/BILLS-118hr815enr.htm', 150);
  END IF;
END $$;
