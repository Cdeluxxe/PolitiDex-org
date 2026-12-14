-- ────────────────────────────────────────────────────────────────────────────
-- Key sweep, batch 2 (Dec 2026): ten new keys and their vote rows (data only)
-- ──────────────────────────────────────────────────────────────────────────────
-- MERGE ORDER. This is migration 20270101001012. Batch 4 uses 20270101001011 and merges first. A migration
-- that sorts before one already applied makes the Netlify preview fail, so renumber this one if needed.
--
-- WHAT IT ADDS. The ten keys below go into dd_issue_keys (the same ON CONFLICT DO NOTHING insert as
-- 20261231000100), and 21 vr_measure_issues rows:
--   offshore_drilling, line_item_veto, one_subject_rule, civics_education, ai_content_labels,
--   fisa_surveillance, building_appliance_efficiency, daylight_saving_time, travel_tourism, financial_regulation.
-- Introduced bills that are not on file yet get a vr_measures row (no roll call, no position, no
-- sponsorship row), as in 20270101000600. Measures already on file (with or without a roll call) only get
-- the new issue row, as in 20270101000900: a measure that already has a roll call now also reads on the
-- new key. No existing row, primary flag, position or weight changes. No scoring, threshold or ground-truth
-- logic changes. H.R. 7128 and H.R. 2478 are tag-only on financial_regulation (db/bill-topic-tags.json), so
-- they have no row here.
--
-- THE SOURCE. Direction is read off each bill's official title, CRS summary or text on GovInfo
-- (read 2026-12-11); source_url is that text.
--
-- Idempotent: a missing on-file measure raises a NOTICE and is skipped; an existing (measure_id, issue_key)
-- pair is not inserted twice.
-- pack-generation: derived — every inserted row moves mappingVersion() in netlify/lib/vr-pack.ts.

INSERT INTO "dd_issue_keys" ("issue_key") VALUES ('ai_content_labels'), ('building_appliance_efficiency'), ('civics_education'), ('daylight_saving_time'), ('financial_regulation'), ('fisa_surveillance'), ('line_item_veto'), ('offshore_drilling'), ('one_subject_rule'), ('travel_tourism')
ON CONFLICT ("issue_key") DO NOTHING;


-- H.R. 2848 · 119th · offshore_drilling
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 2848'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'offshore_drilling: vr_measures H.R. 2848 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'offshore_drilling') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'offshore_drilling', 60, false, 'yea_opposes',
       'Introduced text: bars the Interior Secretary from issuing or extending oil and gas leases on the outer Continental Shelf in the Arctic. A yea works against offshore drilling, so it is scored Opposes.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr2848ih/html/BILLS-119hr2848ih.htm');
  END IF;
END $$;

-- S. 1445 · 119th · offshore_drilling
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'senate' AND congress = 119 AND number = 'S. 1445'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'offshore_drilling: vr_measures S. 1445 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'offshore_drilling') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'offshore_drilling', 60, false, 'yea_opposes',
       'Introduced text: bars the Interior Secretary from issuing or extending oil and gas leases on the outer Continental Shelf in the Arctic. A yea works against offshore drilling, so it is scored Opposes.',
       'https://www.govinfo.gov/content/pkg/BILLS-119s1445is/html/BILLS-119s1445is.htm');
  END IF;
END $$;

-- H.R. 2881 · 119th · offshore_drilling
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 2881'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'offshore_drilling: vr_measures H.R. 2881 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'offshore_drilling') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'offshore_drilling', 60, false, 'yea_opposes',
       'Introduced text: bars the Interior Secretary from issuing or extending oil and gas leases on the outer Continental Shelf in the North Atlantic, Mid-Atlantic, South Atlantic and Straits of Florida planning areas. A yea works against offshore drilling, so it is scored Opposes.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr2881ih/html/BILLS-119hr2881ih.htm');
  END IF;
END $$;

-- S. 1486 · 119th · offshore_drilling
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'senate' AND congress = 119 AND number = 'S. 1486'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'offshore_drilling: vr_measures S. 1486 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'offshore_drilling') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'offshore_drilling', 60, false, 'yea_opposes',
       'Introduced text: bars the Interior Secretary from issuing or extending oil and gas leases on the outer Continental Shelf in the North Atlantic, Mid-Atlantic, South Atlantic and Straits of Florida planning areas. A yea works against offshore drilling, so it is scored Opposes.',
       'https://www.govinfo.gov/content/pkg/BILLS-119s1486is/html/BILLS-119s1486is.htm');
  END IF;
END $$;

-- H.R. 6068 · 119th · offshore_drilling
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 6068'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'offshore_drilling: vr_measures H.R. 6068 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'offshore_drilling') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'offshore_drilling', 60, false, 'yea_opposes',
       'Introduced text: extends the Gulf of Mexico leasing moratorium to 2032 and bars oil and gas leasing, seismic testing and exploration permits in the Straits of Florida and part of the South Atlantic planning area until June 30, 2032. A yea works against offshore drilling, so it is scored Opposes.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr6068ih/html/BILLS-119hr6068ih.htm');
  END IF;
END $$;

-- H.R. 1979 · 119th · line_item_veto
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 1979'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 1979', 'Legislative Line Item Veto Act of 2025',
      'Legislative Line Item Veto Act of 2025', 'Would let the President propose canceling single spending and tax items, with Congress voting on each cancellation.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/1979', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/1979', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1979.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1979ih/html/BILLS-119hr1979ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'line_item_veto') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'line_item_veto', 100, true, 'yea_supports', 'Introduced text: within 30 days after a spending or tax bill is enacted, the President may send a special message proposing to cancel dollar amounts of budget authority, direct spending items or targeted tax benefits, and Congress votes on an approval bill. A yea gives the President that power, so it is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr1979ih/html/BILLS-119hr1979ih.htm');
  END IF;
END $$;

-- H.J.Res. 8 · 119th · line_item_veto
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.J.Res. 8'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'line_item_veto: vr_measures H.J.Res. 8 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'line_item_veto') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'line_item_veto', 60, false, 'yea_supports',
       'CRS summary: proposes a constitutional amendment that lets the President use a line item veto to reduce an appropriation, which Congress may disapprove by a two-thirds vote of each chamber. A yea gives the President that power, so it is scored Supports.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hjres8ih/html/BILLS-119hjres8ih.htm');
  END IF;
END $$;

-- H.R. 4324 · 119th · one_subject_rule
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 4324'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 4324', 'One Subject at a Time Act',
      'One Subject at a Time Act', 'Would limit each bill to one subject and void unrelated provisions.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/4324', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/4324', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr4324.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4324ih/html/BILLS-119hr4324ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'one_subject_rule') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'one_subject_rule', 100, true, 'yea_supports', 'CRS summary: each bill or joint resolution may cover no more than one subject, and the subject must be clearly stated in the title; a law with two or more unrelated subjects in its title is void, and so are provisions outside the title''s subject. A yea enacts that rule, so it is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4324ih/html/BILLS-119hr4324ih.htm');
  END IF;
END $$;

-- H.R. 8402 · 119th · civics_education
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 8402'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 8402', 'Civics Learning Act of 2026',
      'Civics Learning Act of 2026', 'Would widen federal civics grants, including hands-on civic engagement and Constitution history.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/8402', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/8402', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr8402.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8402ih/html/BILLS-119hr8402ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'civics_education') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'civics_education', 100, true, 'yea_supports', 'Introduced text: amends Sec. 2233 of the Elementary and Secondary Education Act to prioritize civics learning and teaching, including at high-need schools, with hands-on civic engagement and Constitution history activities. A yea expands civics education, so it is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr8402ih/html/BILLS-119hr8402ih.htm');
  END IF;
END $$;

-- S. 2841 · 119th · civics_education
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 2841'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 2841', 'CIVICS Act of 2025',
      'CIVICS Act of 2025', 'Would require federal civics grants to include hands-on civic engagement and teaching on the Constitution and Bill of Rights.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/2841', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/2841', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s2841.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s2841is/html/BILLS-119s2841is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'civics_education') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'civics_education', 100, true, 'yea_supports', 'Introduced text: American History and Civics Education national activities must include hands-on civic engagement and programs on the history and principles of the Constitution, including the Bill of Rights. A yea expands civics education, so it is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119s2841is/html/BILLS-119s2841is.htm');
  END IF;
END $$;

-- H.R. 10786 · 119th · civics_education
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 10786'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 10786', 'Civic Literacy in Higher Education Act',
      'Civic Literacy in Higher Education Act', 'Would require college students who are citizens by birth to pass the naturalization test to graduate.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/10786', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/10786', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10786.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10786ih/html/BILLS-119hr10786ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'civics_education') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'civics_education', 100, true, 'yea_supports', 'Introduced text: a college must require, as a condition of graduation, that a student who is a U.S. citizen by birth pass the U.S. naturalization civics test, proctored and without books or notes. A yea requires civics knowledge for a degree, so it is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr10786ih/html/BILLS-119hr10786ih.htm');
  END IF;
END $$;

-- H.R. 6571 · 119th · ai_content_labels
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 6571'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 6571', 'REAL Act',
      'REAL Act', 'Would require federal officials to label content they publish that was made or changed with AI.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/6571', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/6571', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr6571.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6571ih/html/BILLS-119hr6571ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'ai_content_labels') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'ai_content_labels', 100, true, 'yea_supports', 'Introduced text: a Federal official may not publish content made or changed with generative AI unless it carries a clear disclaimer saying so and how it was made. A yea requires the label, so it is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr6571ih/html/BILLS-119hr6571ih.htm');
  END IF;
END $$;

-- H.R. 9578 · 119th · ai_content_labels
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'house' AND congress = 119 AND number = 'H.R. 9578'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'house', 'H.R. 9578', 'Spot the Fakes Act',
      'Spot the Fakes Act', 'Would require AI-generated content to be labeled in its metadata or by other technical means.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/house-bill/9578', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/house-bill/9578', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr9578.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9578ih/html/BILLS-119hr9578ih.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'ai_content_labels') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'ai_content_labels', 100, true, 'yea_supports', 'Introduced text: a person who owns or controls AI-generated content must label it as AI-generated in its metadata or by other technical means, enforced by the Federal Trade Commission. A yea requires the label, so it is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr9578ih/html/BILLS-119hr9578ih.htm');
  END IF;
END $$;

-- H.R. 7888 · 118th · fisa_surveillance
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 118 AND number = 'H.R. 7888'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'fisa_surveillance: vr_measures H.R. 7888 (118th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'fisa_surveillance') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'fisa_surveillance', 60, false, 'yea_supports',
       'Enacted text: Sec. 19 extends the Section 702 collection authority for two years and Sec. 25 widens the provider definition. Secs. 2, 3 and 22 also add limits on FBI queries, so the bill cuts both ways; it is scored by what a yea keeps alive, the 702 authority. Close call; batch 3 maps those limits on privacy_rights.',
       'https://www.govinfo.gov/content/pkg/BILLS-118hr7888enr/html/BILLS-118hr7888enr.htm');
  END IF;
END $$;

-- H.R. 2670 · 118th · fisa_surveillance
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 118 AND number = 'H.R. 2670'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'fisa_surveillance: vr_measures H.R. 2670 (118th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'fisa_surveillance') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'fisa_surveillance', 20, false, 'yea_supports',
       'Enacted text: Sec. 7902 extends the Section 702 sunset in the FISA Amendments Act of 2008 from December 31, 2023 to April 19, 2024. A short extension inside an omnibus defense law, so weight 20.',
       'https://www.govinfo.gov/content/pkg/BILLS-118hr2670enr/html/BILLS-118hr2670enr.htm');
  END IF;
END $$;

-- H.R. 4690 · 119th · building_appliance_efficiency
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 4690'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'building_appliance_efficiency: vr_measures H.R. 4690 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'building_appliance_efficiency') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'building_appliance_efficiency', 60, false, 'yea_opposes',
       'Introduced text: repeals the revised Federal building energy efficiency performance standards (Sec. 305(a)(3)(D) of the Energy Conservation and Production Act) and says they have no force or effect. A yea repeals efficiency standards, so it is scored Opposes.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr4690ih/html/BILLS-119hr4690ih.htm');
  END IF;
END $$;

-- H.R. 4758 · 119th · building_appliance_efficiency
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 4758'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'building_appliance_efficiency: vr_measures H.R. 4758 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'building_appliance_efficiency') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'building_appliance_efficiency', 60, false, 'yea_opposes',
       'Introduced text: repeals Secs. 50122, 50123 and 50131 of Public Law 117-169 (the high-efficiency electric home rebate program, home efficiency contractor training grants and aid for adopting building energy codes) and rescinds unobligated balances. A yea repeals the home efficiency programs, so it is scored Opposes.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr4758ih/html/BILLS-119hr4758ih.htm');
  END IF;
END $$;

-- H.R. 139 · 119th · daylight_saving_time
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 139'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'daylight_saving_time: vr_measures H.R. 139 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'daylight_saving_time') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'daylight_saving_time', 100, NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND is_primary), 'yea_supports',
       'Introduced text and CRS summary: makes daylight saving time the new, permanent standard time; states with areas that are exempt may choose the standard time for those areas. A yea makes daylight saving time permanent, so it is scored Supports.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr139ih/html/BILLS-119hr139ih.htm');
  END IF;
END $$;

-- H.R. 8897 · 119th · travel_tourism
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 8897'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'travel_tourism: vr_measures H.R. 8897 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'travel_tourism') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'travel_tourism', 100, NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND is_primary), 'yea_supports',
       'Introduced text: the TSA must run a two-year pilot at five or more airports with alternative screening lanes for passengers traveling with children 12 and under, to ease family travel. A yea eases travel, so it is scored Supports.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr8897ih/html/BILLS-119hr8897ih.htm');
  END IF;
END $$;

-- S. 195 · 119th · travel_tourism
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 195'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 195', 'American Music Tourism Act of 2025',
      'American Music Tourism Act of 2025', 'Would add music tourism to the Commerce Department''s travel and tourism promotion duties.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/195', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/195', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s195.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s195is/html/BILLS-119s195is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'travel_tourism') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'travel_tourism', 100, true, 'yea_supports', 'Introduced text: adds music tourism to the Commerce Department''s travel and tourism duties, to identify and promote music tourism sites and events at home and from abroad. A yea promotes tourism, so it is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119s195is/html/BILLS-119s195is.htm');
  END IF;
END $$;

-- H.R. 6955 · 119th · financial_regulation
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 6955'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'financial_regulation: vr_measures H.R. 6955 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'financial_regulation') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'financial_regulation', 85, false, 'yea_supports',
       'CRS summary: lessens and changes banking rules — a three-year capital phase-in for new banks, a lower leverage ratio for some rural community banks, tailored supervision, easier bank mergers and higher asset thresholds. A yea eases bank rules, so it is scored Supports. Weight 85 copies the gov_regulation row on the same text.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr6955eh/html/BILLS-119hr6955eh.htm');
  END IF;
END $$;
