-- -----------------------------------------------------------------------------
-- Executive Enactment Record - wave 38: Trump action leads, batch 1, group 2
-- Trump action leads, batch 1: presidential documents published in the Federal
-- Register that were not yet on the record. Mapped rows carry a direction on a
-- canonical issue key; routine administrative documents are recorded unmapped.
-- -----------------------------------------------------------------------------
-- Curated source of truth: db/exec-action-seed.json. Inserts are guarded and
-- re-applying is a no-op. Issue mappings carry no weight.
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  m_id integer;
  pos  integer;
  u    text;
BEGIN
  -- 1. Presidential Memorandum, 91 FR 21241 - Authorizing Enbridge Pipelines (Southern Lights) L.L.C. To Operate and Maintain Existing Pipeline Facilities at Pembina County, North Dakota, at the International Boundary Between the United States and Canada
  u := 'https://www.federalregister.gov/documents/2026/04/20/2026-07731/authorizing-enbridge-pipelines-southern-lights-llc-to-operate-and-maintain-existing-pipeline';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 21241' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 21241',
       'Authorizing Enbridge Pipelines (Southern Lights) L.L.C. To Operate and Maintain Existing Pipeline Facilities at Pembina County, North Dakota, at the International Boundary Between the United States and Canada',
       'Authorizing Enbridge Pipelines (Southern Lights) L.L.C. To Operate and Maintain Existing Pipeline Facilities at Pembina County, North Dakota, at the International Boundary Between the United States and Canada',
       'Signed 2026-04-15 and published at 91 FR 21241 on 2026-04-20. Authorizing Enbridge Pipelines (Southern Lights) L.L.C. To Operate and Maintain Existing Pipeline Facilities at Pembina County, North Dakota, at the International Boundary Between the United States and Canada',
       NULL, TIMESTAMPTZ '2026-04-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 21241", "frDocumentNumber": "2026-07731"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-04-15T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 21241 on 2026-04-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-04-20T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 21241 document record, 91 FR 21241', u, 'Signed April 15, 2026 and published April 20, 2026 at 91 FR 21241. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-04-20T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 2. Presidential Memorandum, 91 FR 22429 - Eligibility of the Board of Peace To Receive Defense Articles and Defense Services Under the Foreign Assistance Act of 1961 and the Arms Export Control Act
  u := 'https://www.federalregister.gov/documents/2026/04/24/2026-08126/eligibility-of-the-board-of-peace-to-receive-defense-articles-and-defense-services-under-the-foreign';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 22429' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 22429',
       'Eligibility of the Board of Peace To Receive Defense Articles and Defense Services Under the Foreign Assistance Act of 1961 and the Arms Export Control Act',
       'Eligibility of the Board of Peace To Receive Defense Articles and Defense Services Under the Foreign Assistance Act of 1961 and the Arms Export Control Act',
       'Signed 2026-04-08 and published at 91 FR 22429 on 2026-04-24. Eligibility of the Board of Peace To Receive Defense Articles and Defense Services Under the Foreign Assistance Act of 1961 and the Arms Export Control Act',
       NULL, TIMESTAMPTZ '2026-04-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 22429", "frDocumentNumber": "2026-08126"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-04-08T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 22429 on 2026-04-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-04-24T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 22429 document record, 91 FR 22429', u, 'Signed April 8, 2026 and published April 24, 2026 at 91 FR 22429. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-04-24T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 3. Presidential Memorandum, 91 FR 18273 - Sequestration Order for Fiscal Year 2027 Pursuant to Section 251A of the Balanced Budget and Emergency Deficit Control Act, as Amended
  u := 'https://www.federalregister.gov/documents/2026/04/09/2026-06962/sequestration-order-for-fiscal-year-2027-pursuant-to-section-251a-of-the-balanced-budget-and';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 18273' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 18273',
       'Sequestration Order for Fiscal Year 2027 Pursuant to Section 251A of the Balanced Budget and Emergency Deficit Control Act, as Amended',
       'Sequestration Order for Fiscal Year 2027 Pursuant to Section 251A of the Balanced Budget and Emergency Deficit Control Act, as Amended',
       'Signed 2026-04-03 and published at 91 FR 18273 on 2026-04-09. Sequestration Order for Fiscal Year 2027 Pursuant to Section 251A of the Balanced Budget and Emergency Deficit Control Act, as Amended',
       NULL, TIMESTAMPTZ '2026-04-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 18273", "frDocumentNumber": "2026-06962"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-04-03T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 18273 on 2026-04-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-04-09T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 18273 document record, 91 FR 18273', u, 'Signed April 3, 2026 and published April 9, 2026 at 91 FR 18273. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-04-09T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 4. Presidential Memorandum, 91 FR 3019 - Presidential Determination on Designation of the Republic of Peru as a Major Non-NATO Ally
  u := 'https://www.federalregister.gov/documents/2026/01/23/2026-01422/presidential-determination-on-designation-of-the-republic-of-peru-as-a-major-non-nato-ally';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 3019' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 3019',
       'Presidential Determination on Designation of the Republic of Peru as a Major Non-NATO Ally',
       'Presidential Determination on Designation of the Republic of Peru as a Major Non-NATO Ally',
       'Signed 2026-01-14 and published at 91 FR 3019 on 2026-01-23. Presidential Determination on Designation of the Republic of Peru as a Major Non-NATO Ally',
       NULL, TIMESTAMPTZ '2026-01-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 3019", "frDocumentNumber": "2026-01422"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-01-14T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 3019 on 2026-01-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-01-23T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 3019 document record, 91 FR 3019', u, 'Signed January 14, 2026 and published January 23, 2026 at 91 FR 3019. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-01-23T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 5. Presidential Memorandum, 91 FR 3017 - Presidential Determination on Designation of the Kingdom of Saudi Arabia as a Major Non-NATO Ally
  u := 'https://www.federalregister.gov/documents/2026/01/23/2026-01421/presidential-determination-on-designation-of-the-kingdom-of-saudi-arabia-as-a-major-non-nato-ally';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 3017' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 3017',
       'Presidential Determination on Designation of the Kingdom of Saudi Arabia as a Major Non-NATO Ally',
       'Presidential Determination on Designation of the Kingdom of Saudi Arabia as a Major Non-NATO Ally',
       'Signed 2026-01-13 and published at 91 FR 3017 on 2026-01-23. Presidential Determination on Designation of the Kingdom of Saudi Arabia as a Major Non-NATO Ally',
       NULL, TIMESTAMPTZ '2026-01-13T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 3017", "frDocumentNumber": "2026-01421"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-01-13T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 3017 on 2026-01-13. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-01-23T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 3017 document record, 91 FR 3017', u, 'Signed January 13, 2026 and published January 23, 2026 at 91 FR 3017. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-01-23T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 6. Presidential Memorandum, 91 FR 895 - Regarding the Acquisition of Certain Assets of EMCORE Corporation by HieFo Corporation
  u := 'https://www.federalregister.gov/documents/2026/01/08/2026-00248/regarding-the-acquisition-of-certain-assets-of-emcore-corporation-by-hiefo-corporation';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 895' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 895',
       'Regarding the Acquisition of Certain Assets of EMCORE Corporation by HieFo Corporation',
       'Regarding the Acquisition of Certain Assets of EMCORE Corporation by HieFo Corporation',
       'Signed 2026-01-02 and published at 91 FR 895 on 2026-01-08. Blocked a company controlled by a Chinese citizen from owning the digital chip and wafer design and fabrication business it bought from EMCORE Corporation in 2024, and ordered it to give up those assets, citing national security.',
       NULL, TIMESTAMPTZ '2026-01-02T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 895", "frDocumentNumber": "2026-00248"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'china_policy', true, 'yea_supports', 'The order prohibits the transaction and HieFo''s ownership of any interest in the EMCORE assets, finding credible evidence that HieFo, controlled by a citizen of the People''s Republic of China, might take action that threatens to impair national security.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-01-02T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 895 on 2026-01-02. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-01-08T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 895 document record, 91 FR 895', u, 'Signed January 2, 2026 and published January 8, 2026 at 91 FR 895. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-01-08T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 7. Presidential Memorandum, 91 FR 1661 - Delegation of Authority Under Section 614(a)(2) of the Foreign Assistance Act of 1961
  u := 'https://www.federalregister.gov/documents/2026/01/14/2026-00698/delegation-of-authority-under-section-614a2-of-the-foreign-assistance-act-of-1961';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 1661' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 1661',
       'Delegation of Authority Under Section 614(a)(2) of the Foreign Assistance Act of 1961',
       'Delegation of Authority Under Section 614(a)(2) of the Foreign Assistance Act of 1961',
       'Signed 2025-12-26 and published at 91 FR 1661 on 2026-01-14. Delegation of Authority Under Section 614(a)(2) of the Foreign Assistance Act of 1961',
       NULL, TIMESTAMPTZ '2025-12-26T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 1661", "frDocumentNumber": "2026-00698"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-12-26T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 1661 on 2025-12-26. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-01-14T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 1661 document record, 91 FR 1661', u, 'Signed December 26, 2025 and published January 14, 2026 at 91 FR 1661. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-01-14T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 8. Presidential Memorandum, 90 FR 58495 - Authorizing the General Services Administration To Modernize, Expand, and Continue To Operate and Maintain a Pedestrian and Vehicular International Border Crossing at the Lan Luis I Land Port of Entry
  u := 'https://www.federalregister.gov/documents/2025/12/16/2025-23091/authorizing-the-general-services-administration-to-modernize-expand-and-continue-to-operate-and';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 58495' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 58495',
       'Authorizing the General Services Administration To Modernize, Expand, and Continue To Operate and Maintain a Pedestrian and Vehicular International Border Crossing at the Lan Luis I Land Port of Entry',
       'Authorizing the General Services Administration To Modernize, Expand, and Continue To Operate and Maintain a Pedestrian and Vehicular International Border Crossing at the Lan Luis I Land Port of Entry',
       'Signed 2025-12-10 and published at 90 FR 58495 on 2025-12-16. Authorizing the General Services Administration To Modernize, Expand, and Continue To Operate and Maintain a Pedestrian and Vehicular International Border Crossing at the Lan Luis I Land Port of Entry',
       NULL, TIMESTAMPTZ '2025-12-10T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 58495", "frDocumentNumber": "2025-23091"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-12-10T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 58495 on 2025-12-10. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-12-16T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 58495 document record, 90 FR 58495', u, 'Signed December 10, 2025 and published December 16, 2025 at 90 FR 58495. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-12-16T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 9. Presidential Memorandum, 90 FR 59713 - Presidential Determination With Respect to the Efforts of Foreign Governments Regarding Trafficking in Persons
  u := 'https://www.federalregister.gov/documents/2025/12/19/2025-23569/presidential-determination-with-respect-to-the-efforts-of-foreign-governments-regarding-trafficking';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 59713' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 59713',
       'Presidential Determination With Respect to the Efforts of Foreign Governments Regarding Trafficking in Persons',
       'Presidential Determination With Respect to the Efforts of Foreign Governments Regarding Trafficking in Persons',
       'Signed 2025-11-21 and published at 90 FR 59713 on 2025-12-19. Presidential Determination With Respect to the Efforts of Foreign Governments Regarding Trafficking in Persons',
       NULL, TIMESTAMPTZ '2025-11-21T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 59713", "frDocumentNumber": "2025-23569"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-11-21T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 59713 on 2025-11-21. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-12-19T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 59713 document record, 90 FR 59713', u, 'Signed November 21, 2025 and published December 19, 2025 at 90 FR 59713. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-12-19T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 10. Presidential Memorandum, 90 FR 54223 - Letter From the President to United States Steel Corporation Senior Vice President, General Counsel and Secretary Scot Duncan
  u := 'https://www.federalregister.gov/documents/2025/11/25/2025-21204/letter-from-the-president-to-united-states-steel-corporation-senior-vice-president-general-counsel';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 54223' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 54223',
       'Letter From the President to United States Steel Corporation Senior Vice President, General Counsel and Secretary Scot Duncan',
       'Letter From the President to United States Steel Corporation Senior Vice President, General Counsel and Secretary Scot Duncan',
       'Signed 2025-11-20 and published at 90 FR 54223 on 2025-11-25. Letter From the President to United States Steel Corporation Senior Vice President, General Counsel and Secretary Scot Duncan',
       NULL, TIMESTAMPTZ '2025-11-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 54223", "frDocumentNumber": "2025-21204"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-11-20T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 54223 on 2025-11-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-11-25T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 54223 document record, 90 FR 54223', u, 'Signed November 20, 2025 and published November 25, 2025 at 90 FR 54223. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-11-25T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 11. Presidential Memorandum, 90 FR 59711 - Delegation of Authority Under Section 208(d)(6) of the Compact of Free Association Amendments Act of 2024
  u := 'https://www.federalregister.gov/documents/2025/12/19/2025-23568/delegation-of-authority-under-section-208d6-of-the-compact-of-free-association-amendments-act-of';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 59711' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 59711',
       'Delegation of Authority Under Section 208(d)(6) of the Compact of Free Association Amendments Act of 2024',
       'Delegation of Authority Under Section 208(d)(6) of the Compact of Free Association Amendments Act of 2024',
       'Signed 2025-11-20 and published at 90 FR 59711 on 2025-12-19. Delegation of Authority Under Section 208(d)(6) of the Compact of Free Association Amendments Act of 2024',
       NULL, TIMESTAMPTZ '2025-11-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 59711", "frDocumentNumber": "2025-23568"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-11-20T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 59711 on 2025-11-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-12-19T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 59711 document record, 90 FR 59711', u, 'Signed November 20, 2025 and published December 19, 2025 at 90 FR 59711. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-12-19T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 12. Presidential Memorandum, 90 FR 59709 - Presidential Determination Pursuant to Section 1245(d)(4)(B) and (C) of the National Defense Authorization Act for Fiscal Year 2012
  u := 'https://www.federalregister.gov/documents/2025/12/19/2025-23567/presidential-determination-pursuant-to-section-1245d4b-and-c-of-the-national-defense-authorization';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 59709' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 59709',
       'Presidential Determination Pursuant to Section 1245(d)(4)(B) and (C) of the National Defense Authorization Act for Fiscal Year 2012',
       'Presidential Determination Pursuant to Section 1245(d)(4)(B) and (C) of the National Defense Authorization Act for Fiscal Year 2012',
       'Signed 2025-11-05 and published at 90 FR 59709 on 2025-12-19. Found that oil supplies from countries other than Iran are sufficient to allow a significant cut in purchases of Iranian oil, keeping the basis for sanctions on Iran''s oil sales in place, as earlier determinations also found.',
       NULL, TIMESTAMPTZ '2025-11-05T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 59709", "frDocumentNumber": "2025-23567"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'iran_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'iran_policy', true, 'yea_supports', 'The determination finds, as earlier determinations also found, that there is a sufficient supply of petroleum and petroleum products from countries other than Iran to permit a significant reduction in the volume purchased from Iran. This sustains pressure on Iran''s oil revenue, recorded as advances on iran_policy.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-11-05T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 59709 on 2025-11-05. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-12-19T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 59709 document record, 90 FR 59709', u, 'Signed November 5, 2025 and published December 19, 2025 at 90 FR 59709. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-12-19T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 13. Presidential Memorandum, 90 FR 48167 - Decision of the President and Statement of Reasons
  u := 'https://www.federalregister.gov/documents/2025/10/08/2025-19510/decision-of-the-president-and-statement-of-reasons';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 48167' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 48167',
       'Decision of the President and Statement of Reasons',
       'Decision of the President and Statement of Reasons',
       'Signed 2025-10-06 and published at 90 FR 48167 on 2025-10-08. Approved the Ambler Road project in Alaska on appeal and told federal agencies to promptly issue the authorizations needed to build it.',
       NULL, TIMESTAMPTZ '2025-10-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 48167", "frDocumentNumber": "2025-19510"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'permitting_reform', true, 'yea_supports', 'The decision approves the applicant''s appeal under section 1106(a) of ANILCA and the 2016 revised application for the Ambler Road Project, and directs each Federal agency concerned to promptly issue the necessary authorizations.', u);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'infrastructure') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'infrastructure', false, 'yea_supports', 'The decision approves the application for a transportation system known as the Ambler Road Project.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-10-06T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 48167 on 2025-10-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-10-08T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 48167 document record, 90 FR 48167', u, 'Signed October 6, 2025 and published October 8, 2025 at 90 FR 48167. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-10-08T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 14. Presidential Memorandum, 90 FR 49005 - Presidential Determination on Refugee Admissions for Fiscal Year 2026
  u := 'https://www.federalregister.gov/documents/2025/10/31/2025-19752/presidential-determination-on-refugee-admissions-for-fiscal-year-2026';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 49005' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 49005',
       'Presidential Determination on Refugee Admissions for Fiscal Year 2026',
       'Presidential Determination on Refugee Admissions for Fiscal Year 2026',
       'Signed 2025-09-30 and published at 90 FR 49005 on 2025-10-31. Set the fiscal year 2026 refugee admissions ceiling at up to 7,500, with admissions allocated primarily to Afrikaners from South Africa under Executive Order 14204 and other victims of unjust discrimination.',
       NULL, TIMESTAMPTZ '2025-09-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 49005", "frDocumentNumber": "2025-19752"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'immig_legal') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'immig_legal', true, 'yea_opposes', 'The determination authorizes the admission of up to 7,500 refugees during fiscal year 2026. Recorded as opposes on immig_legal, matching how the fiscal year 2021 ceiling of up to 15,000 was recorded.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-09-30T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 49005 on 2025-09-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-10-31T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 49005 document record, 90 FR 49005', u, 'Signed September 30, 2025 and published October 31, 2025 at 90 FR 49005. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-10-31T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 15. Presidential Memorandum, 90 FR 49007 - Presidential Determination on Transferring the United States Program of Initial Refugee Resettlement
  u := 'https://www.federalregister.gov/documents/2025/10/31/2025-19753/presidential-determination-on-transferring-the-united-states-program-of-initial-refugee-resettlement';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 49007' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 49007',
       'Presidential Determination on Transferring the United States Program of Initial Refugee Resettlement',
       'Presidential Determination on Transferring the United States Program of Initial Refugee Resettlement',
       'Signed 2025-09-30 and published at 90 FR 49007 on 2025-10-31. Presidential Determination on Transferring the United States Program of Initial Refugee Resettlement',
       NULL, TIMESTAMPTZ '2025-09-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 49007", "frDocumentNumber": "2025-19753"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-09-30T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 49007 on 2025-09-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-10-31T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 49007 document record, 90 FR 49007', u, 'Signed September 30, 2025 and published October 31, 2025 at 90 FR 49007. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-10-31T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 16. Presidential Memorandum, 90 FR 47225 - Countering Domestic Terrorism and Organized Political Violence
  u := 'https://www.federalregister.gov/documents/2025/09/30/2025-19141/countering-domestic-terrorism-and-organized-political-violence';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 47225' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 47225',
       'Countering Domestic Terrorism and Organized Political Violence',
       'Countering Domestic Terrorism and Organized Political Violence',
       'Signed 2025-09-25 and published at 90 FR 47225 on 2025-09-30. Ordered federal terrorism task forces to investigate and prosecute groups behind political violence, let the Attorney General recommend designating them as domestic terrorist organizations, and made domestic terrorism a national priority for law enforcement grants.',
       NULL, TIMESTAMPTZ '2025-09-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 47225", "frDocumentNumber": "2025-19141"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'tough_on_crime', true, 'yea_supports', 'Section 2 directs the Joint Terrorism Task Forces to investigate, prosecute and disrupt entities engaged in political violence; section 3 allows recommendations for domestic terrorist organization designations; section 4 designates domestic terrorism a national priority area for grant funding.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-09-25T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 47225 on 2025-09-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-09-30T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 47225 document record, 90 FR 47225', u, 'Signed September 25, 2025 and published September 30, 2025 at 90 FR 47225. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-09-30T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 17. Presidential Memorandum, 90 FR 46317 - Designating Antifa as a Domestic Terrorist Organization
  u := 'https://www.federalregister.gov/documents/2025/09/25/2025-18709/designating-antifa-as-a-domestic-terrorist-organization';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 46317' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 46317',
       'Designating Antifa as a Domestic Terrorist Organization',
       'Designating Antifa as a Domestic Terrorist Organization',
       'Signed 2025-09-22 and published at 90 FR 46317 on 2025-09-25. Designated Antifa a domestic terrorist organization and ordered agencies to use all applicable authorities to investigate, disrupt and dismantle its illegal operations, including prosecutions.',
       NULL, TIMESTAMPTZ '2025-09-22T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 46317", "frDocumentNumber": "2025-18709"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tough_on_crime') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'tough_on_crime', true, 'yea_supports', 'The order designates Antifa as a domestic terrorist organization and directs departments and agencies to investigate, disrupt, and dismantle illegal operations conducted by Antifa, including investigatory and prosecutorial actions.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-09-22T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 46317 on 2025-09-22. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-09-25T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 46317 document record, 90 FR 46317', u, 'Signed September 22, 2025 and published September 25, 2025 at 90 FR 46317. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-09-25T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 18. Presidential Memorandum, 90 FR 44953 - Presidential Determination on Major Drug Transit or Major Illicit Drug Producing Countries for Fiscal Year 2026
  u := 'https://www.federalregister.gov/documents/2025/09/17/2025-18078/presidential-determination-on-major-drug-transit-or-major-illicit-drug-producing-countries-for';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 44953' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 44953',
       'Presidential Determination on Major Drug Transit or Major Illicit Drug Producing Countries for Fiscal Year 2026',
       'Presidential Determination on Major Drug Transit or Major Illicit Drug Producing Countries for Fiscal Year 2026',
       'Signed 2025-09-08 and published at 90 FR 44953 on 2025-09-17. Presidential Determination on Major Drug Transit or Major Illicit Drug Producing Countries for Fiscal Year 2026',
       NULL, TIMESTAMPTZ '2025-09-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 44953", "frDocumentNumber": "2025-18078"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-09-08T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 44953 on 2025-09-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-09-17T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 44953 document record, 90 FR 44953', u, 'Signed September 8, 2025 and published September 17, 2025 at 90 FR 44953. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-09-17T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 19. Presidential Memorandum, 90 FR 41499 - Authorizing Cameron County, Texas, To Construct, Maintain, and Operate a Pedestrian Border Crossing at the Gateway International Bridge Land Port of Entry
  u := 'https://www.federalregister.gov/documents/2025/08/25/2025-16320/authorizing-cameron-county-texas-to-construct-maintain-and-operate-a-pedestrian-border-crossing-at';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 41499' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 41499',
       'Authorizing Cameron County, Texas, To Construct, Maintain, and Operate a Pedestrian Border Crossing at the Gateway International Bridge Land Port of Entry',
       'Authorizing Cameron County, Texas, To Construct, Maintain, and Operate a Pedestrian Border Crossing at the Gateway International Bridge Land Port of Entry',
       'Signed 2025-08-20 and published at 90 FR 41499 on 2025-08-25. Authorizing Cameron County, Texas, To Construct, Maintain, and Operate a Pedestrian Border Crossing at the Gateway International Bridge Land Port of Entry',
       NULL, TIMESTAMPTZ '2025-08-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 41499", "frDocumentNumber": "2025-16320"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-08-20T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 41499 on 2025-08-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-25T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 41499 document record, 90 FR 41499', u, 'Signed August 20, 2025 and published August 25, 2025 at 90 FR 41499. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-08-25T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 20. Presidential Memorandum, 90 FR 40021 - Extension of Waiver of Section 907 of the FREEDOM Support Act with Respect to Assistance to the Government of Azerbaijan
  u := 'https://www.federalregister.gov/documents/2025/08/15/2025-15682/extension-of-waiver-of-section-907-of-the-freedom-support-act-with-respect-to-assistance-to-the';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 40021' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 40021',
       'Extension of Waiver of Section 907 of the FREEDOM Support Act with Respect to Assistance to the Government of Azerbaijan',
       'Extension of Waiver of Section 907 of the FREEDOM Support Act with Respect to Assistance to the Government of Azerbaijan',
       'Signed 2025-08-08 and published at 90 FR 40021 on 2025-08-15. Extension of Waiver of Section 907 of the FREEDOM Support Act with Respect to Assistance to the Government of Azerbaijan',
       NULL, TIMESTAMPTZ '2025-08-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 40021", "frDocumentNumber": "2025-15682"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-08-08T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 40021 on 2025-08-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-15T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 40021 document record, 90 FR 40021', u, 'Signed August 8, 2025 and published August 15, 2025 at 90 FR 40021. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-08-15T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 21. Presidential Memorandum, 90 FR 40023 - Establishing a Trump Route for International Peace and Prosperity Working Group
  u := 'https://www.federalregister.gov/documents/2025/08/15/2025-15683/establishing-a-trump-route-for-international-peace-and-prosperity-working-group';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 40023' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 40023',
       'Establishing a Trump Route for International Peace and Prosperity Working Group',
       'Establishing a Trump Route for International Peace and Prosperity Working Group',
       'Signed 2025-08-08 and published at 90 FR 40023 on 2025-08-15. Establishing a Trump Route for International Peace and Prosperity Working Group',
       NULL, TIMESTAMPTZ '2025-08-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 40023", "frDocumentNumber": "2025-15683"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-08-08T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 40023 on 2025-08-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-15T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 40023 document record, 90 FR 40023', u, 'Signed August 8, 2025 and published August 15, 2025 at 90 FR 40023. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-08-15T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 22. Presidential Memorandum, 90 FR 40013 - Delegation of Authority Under Section 404 (c) of the Child Soldiers Prevention Act of 2008
  u := 'https://www.federalregister.gov/documents/2025/08/15/2025-15656/delegation-of-authority-under-section-404-c-of-the-child-soldiers-prevention-act-of-2008';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 40013' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 40013',
       'Delegation of Authority Under Section 404 (c) of the Child Soldiers Prevention Act of 2008',
       'Delegation of Authority Under Section 404 (c) of the Child Soldiers Prevention Act of 2008',
       'Signed 2025-08-04 and published at 90 FR 40013 on 2025-08-15. Delegation of Authority Under Section 404 (c) of the Child Soldiers Prevention Act of 2008',
       NULL, TIMESTAMPTZ '2025-08-04T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 40013", "frDocumentNumber": "2025-15656"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-08-04T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 40013 on 2025-08-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-15T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 40013 document record, 90 FR 40013', u, 'Signed August 4, 2025 and published August 15, 2025 at 90 FR 40013. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-08-15T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 23. Presidential Memorandum, 90 FR 40019 - Presidential Determination and Certification with Respect to the Child Soldiers Prevention Act of 2008
  u := 'https://www.federalregister.gov/documents/2025/08/15/2025-15680/presidential-determination-and-certification-with-respect-to-the-child-soldiers-prevention-act-of';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 40019' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 40019',
       'Presidential Determination and Certification with Respect to the Child Soldiers Prevention Act of 2008',
       'Presidential Determination and Certification with Respect to the Child Soldiers Prevention Act of 2008',
       'Signed 2025-08-04 and published at 90 FR 40019 on 2025-08-15. Presidential Determination and Certification with Respect to the Child Soldiers Prevention Act of 2008',
       NULL, TIMESTAMPTZ '2025-08-04T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 40019", "frDocumentNumber": "2025-15680"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-08-04T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 40019 on 2025-08-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-08-15T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 40019 document record, 90 FR 40019', u, 'Signed August 4, 2025 and published August 15, 2025 at 90 FR 40019. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-08-15T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 24. Presidential Memorandum, 90 FR 31125 - Regarding the Acquisition of Jupiter Systems, LLC by Suirui International Co., Limited
  u := 'https://www.federalregister.gov/documents/2025/07/11/2025-13123/regarding-the-acquisition-of-jupiter-systems-llc-by-suirui-international-co-limited';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 31125' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 31125',
       'Regarding the Acquisition of Jupiter Systems, LLC by Suirui International Co., Limited',
       'Regarding the Acquisition of Jupiter Systems, LLC by Suirui International Co., Limited',
       'Signed 2025-07-08 and published at 90 FR 31125 on 2025-07-11. Blocked the purchase of Jupiter Systems by Suirui International, a subsidiary of a Chinese company, and ordered the buyers to give up their interest, citing national security.',
       NULL, TIMESTAMPTZ '2025-07-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 31125", "frDocumentNumber": "2025-13123"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'china_policy', true, 'yea_supports', 'The order prohibits the transaction and ownership by the purchasers, Suirui Group of China and Suirui International of Hong Kong, of any interest in Jupiter, finding credible evidence the acquisition might threaten national security.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-07-08T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 31125 on 2025-07-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-07-11T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 31125 document record, 90 FR 31125', u, 'Signed July 8, 2025 and published July 11, 2025 at 90 FR 31125. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-07-11T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 25. Presidential Memorandum, 90 FR 29401 - Authorizing Junction Pipeline Company, LLC To Construct, Connect, Operate, and Maintain Pipeline Facilities at Toole County, Montana, at the International Boundary Between the United States and Canada
  u := 'https://www.federalregister.gov/documents/2025/07/03/2025-12509/authorizing-junction-pipeline-company-llc-to-construct-connect-operate-and-maintain-pipeline';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 29401' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 29401',
       'Authorizing Junction Pipeline Company, LLC To Construct, Connect, Operate, and Maintain Pipeline Facilities at Toole County, Montana, at the International Boundary Between the United States and Canada',
       'Authorizing Junction Pipeline Company, LLC To Construct, Connect, Operate, and Maintain Pipeline Facilities at Toole County, Montana, at the International Boundary Between the United States and Canada',
       'Signed 2025-06-30 and published at 90 FR 29401 on 2025-07-03. Granted Junction Pipeline Company a permit to build and run a new pipeline crossing at the Canadian border in Toole County, Montana, to import crude oil from Canada.',
       NULL, TIMESTAMPTZ '2025-06-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 29401", "frDocumentNumber": "2025-12509"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'energy_production', true, 'yea_supports', 'The permit grants permission to construct, connect, operate and maintain pipeline border facilities for the import from Canada of crude oil.', u);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'permitting_reform', false, 'yea_supports', 'A presidential permit is the federal approval required for cross-border pipeline facilities; granting it allows construction of the new crossing.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-06-30T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 29401 on 2025-06-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-07-03T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 29401 document record, 90 FR 29401', u, 'Signed June 30, 2025 and published July 3, 2025 at 90 FR 29401. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-07-03T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 26. Presidential Memorandum, 90 FR 29405 - Authorizing South Bow (USA) LP To Operate and Maintain Pipeline Facilities at Cavalier County, North Dakota, at the International Boundary Between the United States and Canada
  u := 'https://www.federalregister.gov/documents/2025/07/03/2025-12510/authorizing-south-bow-usa-lp-to-operate-and-maintain-pipeline-facilities-at-cavalier-county-north';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 29405' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 29405',
       'Authorizing South Bow (USA) LP To Operate and Maintain Pipeline Facilities at Cavalier County, North Dakota, at the International Boundary Between the United States and Canada',
       'Authorizing South Bow (USA) LP To Operate and Maintain Pipeline Facilities at Cavalier County, North Dakota, at the International Boundary Between the United States and Canada',
       'Signed 2025-06-30 and published at 90 FR 29405 on 2025-07-03. Authorizing South Bow (USA) LP To Operate and Maintain Pipeline Facilities at Cavalier County, North Dakota, at the International Boundary Between the United States and Canada',
       NULL, TIMESTAMPTZ '2025-06-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 29405", "frDocumentNumber": "2025-12510"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-06-30T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 29405 on 2025-06-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-07-03T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 29405 document record, 90 FR 29405', u, 'Signed June 30, 2025 and published July 3, 2025 at 90 FR 29405. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-07-03T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 27. Presidential Memorandum, 90 FR 29409 - Authorizing Steel Reef US Pipelines LLC To Operate and Maintain Pipeline Facilities at Burke County, North Dakota, at the International Boundary Between the United States and Canada
  u := 'https://www.federalregister.gov/documents/2025/07/03/2025-12511/authorizing-steel-reef-us-pipelines-llc-to-operate-and-maintain-pipeline-facilities-at-burke-county';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 29409' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 29409',
       'Authorizing Steel Reef US Pipelines LLC To Operate and Maintain Pipeline Facilities at Burke County, North Dakota, at the International Boundary Between the United States and Canada',
       'Authorizing Steel Reef US Pipelines LLC To Operate and Maintain Pipeline Facilities at Burke County, North Dakota, at the International Boundary Between the United States and Canada',
       'Signed 2025-06-30 and published at 90 FR 29409 on 2025-07-03. Authorizing Steel Reef US Pipelines LLC To Operate and Maintain Pipeline Facilities at Burke County, North Dakota, at the International Boundary Between the United States and Canada',
       NULL, TIMESTAMPTZ '2025-06-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 29409", "frDocumentNumber": "2025-12511"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-06-30T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 29409 on 2025-06-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-07-03T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 29409 document record, 90 FR 29409', u, 'Signed June 30, 2025 and published July 3, 2025 at 90 FR 29409. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-07-03T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 28. Presidential Memorandum, 90 FR 27435 - Presidential Permit Authorizing the City of Eagle Pass, Texas, To Expand and Continue To Maintain and Operate a Vehicular and Pedestrian Border Crossing at the Camino Real International Bridge Land Port of Entry
  u := 'https://www.federalregister.gov/documents/2025/06/26/2025-11905/presidential-permit-authorizing-the-city-of-eagle-pass-texas-to-expand-and-continue-to-maintain-and';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 27435' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 27435',
       'Presidential Permit Authorizing the City of Eagle Pass, Texas, To Expand and Continue To Maintain and Operate a Vehicular and Pedestrian Border Crossing at the Camino Real International Bridge Land Port of Entry',
       'Presidential Permit Authorizing the City of Eagle Pass, Texas, To Expand and Continue To Maintain and Operate a Vehicular and Pedestrian Border Crossing at the Camino Real International Bridge Land Port of Entry',
       'Signed 2025-06-20 and published at 90 FR 27435 on 2025-06-26. Presidential Permit Authorizing the City of Eagle Pass, Texas, To Expand and Continue To Maintain and Operate a Vehicular and Pedestrian Border Crossing at the Camino Real International Bridge Land Port of Entry',
       NULL, TIMESTAMPTZ '2025-06-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 27435", "frDocumentNumber": "2025-11905"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-06-20T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 27435 on 2025-06-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-06-26T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 27435 document record, 90 FR 27435', u, 'Signed June 20, 2025 and published June 26, 2025 at 90 FR 27435. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-06-26T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 29. Presidential Memorandum, 90 FR 26185 - Regarding the Proposed Acquisition of United States Steel Corporation by Nippon Steel Corporation
  u := 'https://www.federalregister.gov/documents/2025/06/20/2025-11372/regarding-the-proposed-acquisition-of-united-states-steel-corporation-by-nippon-steel-corporation';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 26185' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 26185',
       'Regarding the Proposed Acquisition of United States Steel Corporation by Nippon Steel Corporation',
       'Regarding the Proposed Acquisition of United States Steel Corporation by Nippon Steel Corporation',
       'Signed 2025-06-13 and published at 90 FR 26185 on 2025-06-20. Regarding the Proposed Acquisition of United States Steel Corporation by Nippon Steel Corporation',
       NULL, TIMESTAMPTZ '2025-06-13T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 26185", "frDocumentNumber": "2025-11372"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-06-13T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 26185 on 2025-06-13. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-06-20T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 26185 document record, 90 FR 26185', u, 'Signed June 13, 2025 and published June 20, 2025 at 90 FR 26185. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-06-20T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 30. Presidential Memorandum, 90 FR 26189 - Authorizing the City of Laredo, Texas, To Expand and Continue To Maintain, and Operate a Vehicular Border Crossing at the Laredo-Colombia Solidarity International Bridge Land Port of Entry
  u := 'https://www.federalregister.gov/documents/2025/06/20/2025-11389/authorizing-the-city-of-laredo-texas-to-expand-and-continue-to-maintain-and-operate-a-vehicular';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 26189' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 26189',
       'Authorizing the City of Laredo, Texas, To Expand and Continue To Maintain, and Operate a Vehicular Border Crossing at the Laredo-Colombia Solidarity International Bridge Land Port of Entry',
       'Authorizing the City of Laredo, Texas, To Expand and Continue To Maintain, and Operate a Vehicular Border Crossing at the Laredo-Colombia Solidarity International Bridge Land Port of Entry',
       'Signed 2025-06-13 and published at 90 FR 26189 on 2025-06-20. Authorizing the City of Laredo, Texas, To Expand and Continue To Maintain, and Operate a Vehicular Border Crossing at the Laredo-Colombia Solidarity International Bridge Land Port of Entry',
       NULL, TIMESTAMPTZ '2025-06-13T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 26189", "frDocumentNumber": "2025-11389"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-06-13T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 26189 on 2025-06-13. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-06-20T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 26189 document record, 90 FR 26189', u, 'Signed June 13, 2025 and published June 20, 2025 at 90 FR 26189. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-06-20T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 31. Presidential Memorandum, 90 FR 26171 - Authorizing Green Corridors, LLC, To Construct, Maintain, and Operate a Commercial Elevated Guideway Border Crossing Near Laredo, Texas, at the International Boundary Between the United States and Mexico
  u := 'https://www.federalregister.gov/documents/2025/06/18/2025-11354/authorizing-green-corridors-llc-to-construct-maintain-and-operate-a-commercial-elevated-guideway';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 26171' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 26171',
       'Authorizing Green Corridors, LLC, To Construct, Maintain, and Operate a Commercial Elevated Guideway Border Crossing Near Laredo, Texas, at the International Boundary Between the United States and Mexico',
       'Authorizing Green Corridors, LLC, To Construct, Maintain, and Operate a Commercial Elevated Guideway Border Crossing Near Laredo, Texas, at the International Boundary Between the United States and Mexico',
       'Signed 2025-06-09 and published at 90 FR 26171 on 2025-06-18. Authorizing Green Corridors, LLC, To Construct, Maintain, and Operate a Commercial Elevated Guideway Border Crossing Near Laredo, Texas, at the International Boundary Between the United States and Mexico',
       NULL, TIMESTAMPTZ '2025-06-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 26171", "frDocumentNumber": "2025-11354"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-06-09T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 26171 on 2025-06-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-06-18T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 26171 document record, 90 FR 26171', u, 'Signed June 9, 2025 and published June 18, 2025 at 90 FR 26171. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-06-18T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 32. Presidential Memorandum, 90 FR 24045 - Sequestration Order for Fiscal Year 2026 Pursuant to Section 251A of the Balanced Budget and Emergency Deficit Control Act, as Amended
  u := 'https://www.federalregister.gov/documents/2025/06/05/2025-10392/sequestration-order-for-fiscal-year-2026-pursuant-to-section-251a-of-the-balanced-budget-and';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 24045' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 24045',
       'Sequestration Order for Fiscal Year 2026 Pursuant to Section 251A of the Balanced Budget and Emergency Deficit Control Act, as Amended',
       'Sequestration Order for Fiscal Year 2026 Pursuant to Section 251A of the Balanced Budget and Emergency Deficit Control Act, as Amended',
       'Signed 2025-05-30 and published at 90 FR 24045 on 2025-06-05. Sequestration Order for Fiscal Year 2026 Pursuant to Section 251A of the Balanced Budget and Emergency Deficit Control Act, as Amended',
       NULL, TIMESTAMPTZ '2025-05-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 24045", "frDocumentNumber": "2025-10392"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-05-30T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 24045 on 2025-05-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-06-05T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 24045 document record, 90 FR 24045', u, 'Signed May 30, 2025 and published June 5, 2025 at 90 FR 24045. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-06-05T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 33. Presidential Memorandum, 90 FR 23853 - Unified Command Plan Change
  u := 'https://www.federalregister.gov/documents/2025/06/04/2025-10323/unified-command-plan-change';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 23853' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 23853',
       'Unified Command Plan Change',
       'Unified Command Plan Change',
       'Signed 2025-05-23 and published at 90 FR 23853 on 2025-06-04. Unified Command Plan Change',
       NULL, TIMESTAMPTZ '2025-05-23T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 23853", "frDocumentNumber": "2025-10323"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-05-23T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 23853 on 2025-05-23. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-06-04T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 23853 document record, 90 FR 23853', u, 'Signed May 23, 2025 and published June 4, 2025 at 90 FR 23853. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-06-04T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 34. Presidential Memorandum, 90 FR 22835 - Presidential Determination Pursuant to Section 1245(d)(4)(B) and (C) of the National Defense Authorization Act for Fiscal Year 2012
  u := 'https://www.federalregister.gov/documents/2025/05/29/2025-09872/presidential-determination-pursuant-to-section-1245d4b-and-c-of-the-national-defense-authorization';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 22835' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 22835',
       'Presidential Determination Pursuant to Section 1245(d)(4)(B) and (C) of the National Defense Authorization Act for Fiscal Year 2012',
       'Presidential Determination Pursuant to Section 1245(d)(4)(B) and (C) of the National Defense Authorization Act for Fiscal Year 2012',
       'Signed 2025-05-12 and published at 90 FR 22835 on 2025-05-29. Found that oil supplies from countries other than Iran are sufficient to allow a significant cut in purchases of Iranian oil, keeping the basis for sanctions on Iran''s oil sales in place, as earlier determinations also found.',
       NULL, TIMESTAMPTZ '2025-05-12T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 22835", "frDocumentNumber": "2025-09872"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'iran_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'iran_policy', true, 'yea_supports', 'The determination finds, as earlier determinations also found, that there is a sufficient supply of petroleum and petroleum products from countries other than Iran to permit a significant reduction in the volume purchased from Iran. This sustains pressure on Iran''s oil revenue, recorded as advances on iran_policy.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-05-12T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 22835 on 2025-05-12. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-05-29T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 22835 document record, 90 FR 22835', u, 'Signed May 12, 2025 and published May 29, 2025 at 90 FR 22835. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-05-29T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 35. Presidential Memorandum, 90 FR 13045 - Revisions to the 2022 Unified Command Plan
  u := 'https://www.federalregister.gov/documents/2025/03/20/2025-04869/revisions-to-the-2022-unified-command-plan';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 13045' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 13045',
       'Revisions to the 2022 Unified Command Plan',
       'Revisions to the 2022 Unified Command Plan',
       'Signed 2025-03-14 and published at 90 FR 13045 on 2025-03-20. Revisions to the 2022 Unified Command Plan',
       NULL, TIMESTAMPTZ '2025-03-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 13045", "frDocumentNumber": "2025-04869"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-03-14T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 13045 on 2025-03-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-03-20T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 13045 document record, 90 FR 13045', u, 'Signed March 14, 2025 and published March 20, 2025 at 90 FR 13045. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-03-20T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 36. Presidential Memorandum, 90 FR 8477 - Memorandum To Resolve the Backlog of Security Clearances for Executive Office of the President Personnel
  u := 'https://www.federalregister.gov/documents/2025/01/30/2025-02033/memorandum-to-resolve-the-backlog-of-security-clearances-for-executive-office-of-the-president';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 8477' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 8477',
       'Memorandum To Resolve the Backlog of Security Clearances for Executive Office of the President Personnel',
       'Memorandum To Resolve the Backlog of Security Clearances for Executive Office of the President Personnel',
       'Signed 2025-01-20 and published at 90 FR 8477 on 2025-01-30. Memorandum To Resolve the Backlog of Security Clearances for Executive Office of the President Personnel',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 8477", "frDocumentNumber": "2025-02033"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 8477 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-30T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 8477 document record, 90 FR 8477', u, 'Signed January 20, 2025 and published January 30, 2025 at 90 FR 8477. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-01-30T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 37. Presidential Memorandum, 90 FR 8485 - Promoting Beautiful Federal Civic Architecture
  u := 'https://www.federalregister.gov/documents/2025/01/30/2025-02037/promoting-beautiful-federal-civic-architecture';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 8485' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 90 FR 8485',
       'Promoting Beautiful Federal Civic Architecture',
       'Promoting Beautiful Federal Civic Architecture',
       'Signed 2025-01-20 and published at 90 FR 8485 on 2025-01-30. Promoting Beautiful Federal Civic Architecture',
       NULL, TIMESTAMPTZ '2025-01-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "90 FR 8485", "frDocumentNumber": "2025-02037"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2025-01-20T00:00:00Z', u, 'Signed Presidential Memorandum, 90 FR 8485 on 2025-01-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2025-01-30T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 90 FR 8485 document record, 90 FR 8485', u, 'Signed January 20, 2025 and published January 30, 2025 at 90 FR 8485. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2025-01-30T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 38. Presidential Memorandum, 86 FR 29927 - Sequestration Order for Fiscal Year 2022 Pursuant to Section 251A of the Balanced Budget and Emergency Deficit Control Act, as Amended
  u := 'https://www.federalregister.gov/documents/2021/06/03/2021-11819/sequestration-order-for-fiscal-year-2022-pursuant-to-section-251a-of-the-balanced-budget-and';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 86 FR 29927' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 86 FR 29927',
       'Sequestration Order for Fiscal Year 2022 Pursuant to Section 251A of the Balanced Budget and Emergency Deficit Control Act, as Amended',
       'Sequestration Order for Fiscal Year 2022 Pursuant to Section 251A of the Balanced Budget and Emergency Deficit Control Act, as Amended',
       'Signed 2021-05-28 and published at 86 FR 29927 on 2021-06-03. Sequestration Order for Fiscal Year 2022 Pursuant to Section 251A of the Balanced Budget and Emergency Deficit Control Act, as Amended',
       NULL, TIMESTAMPTZ '2021-05-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "86 FR 29927", "frDocumentNumber": "2021-11819"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2021-05-28T00:00:00Z', u, 'Signed Presidential Memorandum, 86 FR 29927 on 2021-05-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2021-06-03T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 86 FR 29927 document record, 86 FR 29927', u, 'Signed May 28, 2021 and published June 3, 2021 at 86 FR 29927. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2021-06-03T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

END $$;
