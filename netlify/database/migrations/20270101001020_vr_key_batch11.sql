-- ────────────────────────────────────────────────────────────────────────────
-- Key batch 11 (Dec 2026): four new keys and their bill rows (data only)
-- ────────────────────────────────────────────────────────────────────────────
-- MERGE ORDER. This is migration 20270101001020 (001016 when first opened as #1593). Main's highest is
-- 001018 (batch 6). Planned order: #1602 batch 7 (001019), then this one (001020), then the DOGE rebuild
-- (001021). A migration that sorts before one already applied makes the Netlify preview fail.
--
-- WHAT IT ADDS. The four keys below go into dd_issue_keys (the same ON CONFLICT DO NOTHING insert as
-- 20261231000100), and 5 vr_measure_issues rows:
--   disability_services, cancer_screening, tribal_water_rights, illegal_fishing.
-- S. 4890 (introduced only) gets a vr_measures row if it is not on file (no roll call, no position, no
-- sponsorship row), as in 20270101000600. Measures already on file only get the new issue row, as in
-- 20270101000900: a measure that already has a roll call (H.R. 8884, H.R. 4541) now also reads on the new
-- key. No existing row, primary flag, position or weight changes. No scoring, threshold or ground-truth
-- logic changes. H.R. 2304 and three Utah bills are tag-only on disability_services
-- (db/bill-topic-tags.json), so they have no row here.
--
-- THE SOURCE. Direction is read off each bill's official text on GovInfo (read 2026-12-11); source_url
-- is that text.
--
-- Idempotent: a missing on-file measure raises a NOTICE and is skipped; an existing (measure_id, issue_key)
-- pair is not inserted twice.
-- pack-generation: derived — every inserted row moves mappingVersion() in netlify/lib/vr-pack.ts.

INSERT INTO "dd_issue_keys" ("issue_key") VALUES ('cancer_screening'), ('disability_services'), ('illegal_fishing'), ('tribal_water_rights')
ON CONFLICT ("issue_key") DO NOTHING;


-- H.R. 8884 · 119th · disability_services
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 8884'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'disability_services: vr_measures H.R. 8884 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'disability_services') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'disability_services', 60, false, 'yea_supports',
       'Passed-House text: Sec. 2(a)-(b) revives Social Security''s disability insurance demonstration project authority through December 31, 2030 (projects end December 31, 2031), and Sec. 2(d) bars a project from lowering a participant''s total income. A yea extends work-test programs for disability insurance recipients, so it is scored Supports.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr8884rfs/html/BILLS-119hr8884rfs.htm');
  END IF;
END $$;

-- H.R. 4541 · 119th · cancer_screening
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 4541'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'cancer_screening: vr_measures H.R. 4541 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cancer_screening') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'cancer_screening', 100, NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND is_primary), 'yea_supports',
       'Passed-House text: Sec. 102 extends the EARLY Act''s young women''s breast health education program through 2031, and Sec. 202 widens the National Breast and Cervical Cancer Early Detection Program to prevention, screening support and navigation, and better access to screening and diagnostic services. A yea extends and widens cancer screening programs, so it is scored Supports.',
       'https://www.govinfo.gov/content/pkg/BILLS-119hr4541rds/html/BILLS-119hr4541rds.htm');
  END IF;
END $$;

-- S. 240 · 119th · tribal_water_rights
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'senate' AND congress = 119 AND number = 'S. 240'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'tribal_water_rights: vr_measures S. 240 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tribal_water_rights') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'tribal_water_rights', 60, false, 'yea_supports',
       'Enacted text: Sec. 2 amends the Crow Tribe Water Rights Settlement Act of 2010, replacing the MR&I System with MR&I Projects and setting up an MR&I Projects Account in the Crow Settlement Fund (Sec. 2(b)-(c)) for the Tribe''s water projects. A yea carries out the settlement, so it is scored Supports.',
       'https://www.govinfo.gov/content/pkg/BILLS-119s240enr/html/BILLS-119s240enr.htm');
  END IF;
END $$;

-- S. 4890 · 119th · tribal_water_rights
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 4890'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 4890', 'Protecting Indian Water Rights Settlements Act of 2026',
      'Protecting Indian Water Rights Settlements Act of 2026', 'Would add yearly money to the Indian Water Rights Settlement Completion Fund to pay for current and new Tribal water settlements.', 'introduced',
      'https://www.congress.gov/bill/119th-congress/senate-bill/4890', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/4890', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4890.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s4890is/html/BILLS-119s4890is.htm'))
    RETURNING id INTO m_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tribal_water_rights') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'tribal_water_rights', 100, true, 'yea_supports', 'Introduced text: Sec. 2 adds two subaccounts to the Indian Water Rights Settlement Completion Fund (Sec. 70101 of the Infrastructure Investment and Jobs Act), with $45,000,000 deposited each year through 2035 in the first, to pay the United States'' ongoing duties under named Tribal water rights settlements, and a second for new and continuing settlements. A yea funds Tribal water settlements, so it is scored Supports.', 'https://www.govinfo.gov/content/pkg/BILLS-119s4890is/html/BILLS-119s4890is.htm');
  END IF;
END $$;

-- S. 283 · 119th · illegal_fishing
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'senate' AND congress = 119 AND number = 'S. 283'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'illegal_fishing: vr_measures S. 283 (119th) not on file; skipped';
  ELSIF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'illegal_fishing') THEN
    INSERT INTO vr_measure_issues
      (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES
      (m_id, 'illegal_fishing', 100, NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND is_primary), 'yea_supports',
       'Enacted text: Sec. 2(b) directs NOAA and NIST, with Customs and Border Protection and the Coast Guard, to build a chemical-analysis method and field kit to find where seafood came from, to support enforcement against illegal, unreported or unregulated fishing and seafood fraud, starting with red snapper and tuna. A yea strengthens that enforcement, so it is scored Supports.',
       'https://www.govinfo.gov/content/pkg/BILLS-119s283enr/html/BILLS-119s283enr.htm');
  END IF;
END $$;
