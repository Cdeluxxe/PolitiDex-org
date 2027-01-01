-- -----------------------------------------------------------------------------
-- Executive Enactment Record - wave 39: Trump action leads, batch 1, group 3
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
  -- 1. Presidential Memorandum, 86 FR 6843 - Declassification of Certain Materials Related to the FBI's Crossfire Hurricane Investigation
  u := 'https://www.federalregister.gov/documents/2021/01/25/2021-01717/declassification-of-certain-materials-related-to-the-fbis-crossfire-hurricane-investigation';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 86 FR 6843' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 86 FR 6843',
       'Declassification of Certain Materials Related to the FBI''s Crossfire Hurricane Investigation',
       'Declassification of Certain Materials Related to the FBI''s Crossfire Hurricane Investigation',
       'Signed 2021-01-19 and published at 86 FR 6843 on 2021-01-25. Ordered the declassification and release, as fully as possible, of FBI Crossfire Hurricane investigation materials, while accepting the redactions the FBI said were crucial to keep classified.',
       NULL, TIMESTAMPTZ '2021-01-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "86 FR 6843", "frDocumentNumber": "2021-01717"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'gov_transparency', true, 'yea_supports', 'The memorandum states that the materials in the binder should be declassified as fully as possible and accepts the redactions proposed by the FBI on January 17, 2021.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2021-01-19T00:00:00Z', u, 'Signed Presidential Memorandum, 86 FR 6843 on 2021-01-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-25T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 86 FR 6843 document record, 86 FR 6843', u, 'Signed January 19, 2021 and published January 25, 2021 at 86 FR 6843. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2021-01-25T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 2. Presidential Memorandum, 86 FR 7789 - Presidential Determination on the Pursuant to Section 1245(d)(4)(B) and (C) of the National Defense Authorization Act for FY 2012
  u := 'https://www.federalregister.gov/documents/2021/02/02/2021-02251/presidential-determination-on-the-pursuant-to-section-1245d4b-and-c-of-the-national-defense';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 86 FR 7789' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 86 FR 7789',
       'Presidential Determination on the Pursuant to Section 1245(d)(4)(B) and (C) of the National Defense Authorization Act for FY 2012',
       'Presidential Determination on the Pursuant to Section 1245(d)(4)(B) and (C) of the National Defense Authorization Act for FY 2012',
       'Signed 2021-01-14 and published at 86 FR 7789 on 2021-02-02. Found that oil supplies from countries other than Iran are sufficient to allow a significant cut in purchases of Iranian oil, keeping the basis for sanctions on Iran''s oil sales in place, as earlier determinations also found.',
       NULL, TIMESTAMPTZ '2021-01-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "86 FR 7789", "frDocumentNumber": "2021-02251"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'iran_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'iran_policy', true, 'yea_supports', 'The determination finds, as earlier determinations also found, that there is a sufficient supply of petroleum and petroleum products from countries other than Iran to permit a significant reduction in the volume purchased from Iran. This sustains pressure on Iran''s oil revenue, recorded as advances on iran_policy.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2021-01-14T00:00:00Z', u, 'Signed Presidential Memorandum, 86 FR 7789 on 2021-01-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2021-02-02T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 86 FR 7789 document record, 86 FR 7789', u, 'Signed January 14, 2021 and published February 2, 2021 at 86 FR 7789. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2021-02-02T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 3. Presidential Memorandum, 86 FR 7787 - Delegation of Authority Under Section 614(a)(2) of the Foreign Assistance Act of 1961
  u := 'https://www.federalregister.gov/documents/2021/02/02/2021-02250/delegation-of-authority-under-section-614a2-of-the-foreign-assistance-act-of-1961';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 86 FR 7787' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 86 FR 7787',
       'Delegation of Authority Under Section 614(a)(2) of the Foreign Assistance Act of 1961',
       'Delegation of Authority Under Section 614(a)(2) of the Foreign Assistance Act of 1961',
       'Signed 2021-01-13 and published at 86 FR 7787 on 2021-02-02. Delegation of Authority Under Section 614(a)(2) of the Foreign Assistance Act of 1961',
       NULL, TIMESTAMPTZ '2021-01-13T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "86 FR 7787", "frDocumentNumber": "2021-02250"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2021-01-13T00:00:00Z', u, 'Signed Presidential Memorandum, 86 FR 7787 on 2021-01-13. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2021-02-02T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 86 FR 7787 document record, 86 FR 7787', u, 'Signed January 13, 2021 and published February 2, 2021 at 86 FR 7787. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2021-02-02T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 4. Presidential Memorandum, 86 FR 2949 - Providing an Order of Succession Within the United States International Development Finance Corporation
  u := 'https://www.federalregister.gov/documents/2021/01/13/2021-00829/providing-an-order-of-succession-within-the-united-states-international-development-finance';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 86 FR 2949' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 86 FR 2949',
       'Providing an Order of Succession Within the United States International Development Finance Corporation',
       'Providing an Order of Succession Within the United States International Development Finance Corporation',
       'Signed 2021-01-08 and published at 86 FR 2949 on 2021-01-13. Providing an Order of Succession Within the United States International Development Finance Corporation',
       NULL, TIMESTAMPTZ '2021-01-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "86 FR 2949", "frDocumentNumber": "2021-00829"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2021-01-08T00:00:00Z', u, 'Signed Presidential Memorandum, 86 FR 2949 on 2021-01-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-13T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 86 FR 2949 document record, 86 FR 2949', u, 'Signed January 8, 2021 and published January 13, 2021 at 86 FR 2949. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2021-01-13T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 5. Presidential Memorandum, 86 FR 435 - Authorizing the City of Pharr, Texas, To Construct, Connect, Operate, and Maintain Bridge Facilities at the International Boundary Between the United States and Mexico
  u := 'https://www.federalregister.gov/documents/2021/01/06/2021-00041/authorizing-the-city-of-pharr-texas-to-construct-connect-operate-and-maintain-bridge-facilities-at';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 86 FR 435' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 86 FR 435',
       'Authorizing the City of Pharr, Texas, To Construct, Connect, Operate, and Maintain Bridge Facilities at the International Boundary Between the United States and Mexico',
       'Authorizing the City of Pharr, Texas, To Construct, Connect, Operate, and Maintain Bridge Facilities at the International Boundary Between the United States and Mexico',
       'Signed 2020-12-31 and published at 86 FR 435 on 2021-01-06. Authorizing the City of Pharr, Texas, To Construct, Connect, Operate, and Maintain Bridge Facilities at the International Boundary Between the United States and Mexico',
       NULL, TIMESTAMPTZ '2020-12-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "86 FR 435", "frDocumentNumber": "2021-00041"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-12-31T00:00:00Z', u, 'Signed Presidential Memorandum, 86 FR 435 on 2020-12-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2021-01-06T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 86 FR 435 document record, 86 FR 435', u, 'Signed December 31, 2020 and published January 6, 2021 at 86 FR 435. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2021-01-06T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 6. Proclamation 10128 - To Take Certain Actions Under the African Growth and Opportunity Act and for Other Purposes
  u := 'https://www.federalregister.gov/documents/2020/12/29/2020-28878/to-take-certain-actions-under-the-african-growth-and-opportunity-act-and-for-other-purposes';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 10128' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10128',
       'To Take Certain Actions Under the African Growth and Opportunity Act and for Other Purposes',
       'To Take Certain Actions Under the African Growth and Opportunity Act and for Other Purposes',
       'Signed 2020-12-22 and published at 85 FR 85491 on 2020-12-29. To Take Certain Actions Under the African Growth and Opportunity Act and for Other Purposes',
       NULL, TIMESTAMPTZ '2020-12-22T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation": "10128", "frCitation": "85 FR 85491", "frDocumentNumber": "2020-28878"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-12-22T00:00:00Z', u, 'Signed Proclamation 10128 on 2020-12-22. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-12-29T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Proclamation 10128 document record, 85 FR 85491', u, 'Signed December 22, 2020 and published December 29, 2020 at 85 FR 85491. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-12-29T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 7. Presidential Memorandum, 85 FR 82873 - National Strategy for Space Nuclear Power and Propulsion
  u := 'https://www.federalregister.gov/documents/2020/12/21/2020-28272/national-strategy-for-space-nuclear-power-and-propulsion';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 82873' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 82873',
       'National Strategy for Space Nuclear Power and Propulsion',
       'National Strategy for Space Nuclear Power and Propulsion',
       'Signed 2020-12-16 and published at 85 FR 82873 on 2020-12-21. Set a national strategy to develop and use nuclear power and propulsion systems, including radioisotope systems and fission reactors, for spacecraft, rovers and lunar surface operations.',
       NULL, TIMESTAMPTZ '2020-12-16T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 82873", "frDocumentNumber": "2020-28272"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'nuclear_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'nuclear_power', true, 'yea_supports', 'Space Policy Directive-6 sets policy and a strategy for space nuclear power and propulsion systems, including radioisotope power systems and fission reactors used for power or propulsion.', u);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tech_innovation') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'tech_innovation', false, 'yea_supports', 'The directive states that space nuclear systems can allow operation in environments in which solar and chemical power are inadequate.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-12-16T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 82873 on 2020-12-16. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-12-21T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 82873 document record, 85 FR 82873', u, 'Signed December 16, 2020 and published December 21, 2020 at 85 FR 82873. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-12-21T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 8. Presidential Memorandum, 85 FR 81775 - Providing an Order of Succession Within the Office of Personnel Management
  u := 'https://www.federalregister.gov/documents/2020/12/16/2020-27893/providing-an-order-of-succession-within-the-office-of-personnel-management';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 81775' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 81775',
       'Providing an Order of Succession Within the Office of Personnel Management',
       'Providing an Order of Succession Within the Office of Personnel Management',
       'Signed 2020-12-10 and published at 85 FR 81775 on 2020-12-16. Providing an Order of Succession Within the Office of Personnel Management',
       NULL, TIMESTAMPTZ '2020-12-10T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 81775", "frDocumentNumber": "2020-27893"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-12-10T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 81775 on 2020-12-10. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-12-16T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 81775 document record, 85 FR 81775', u, 'Signed December 10, 2020 and published December 16, 2020 at 85 FR 81775. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-12-16T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 9. Presidential Memorandum, 85 FR 78945 - Extension of Governors' Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery
  u := 'https://www.federalregister.gov/documents/2020/12/08/2020-27068/extension-of-governors-use-of-the-national-guard-to-respond-to-covid-19-and-to-facilitate-economic';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 78945' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 78945',
       'Extension of Governors'' Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Extension of Governors'' Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Signed 2020-12-03 and published at 85 FR 78945 on 2020-12-08. Extended federal funding for National Guard forces that governors activated to respond to COVID-19, with the federal government covering 75 percent of the cost in nearly all states through March 31, 2021.',
       NULL, TIMESTAMPTZ '2020-12-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 78945", "frDocumentNumber": "2020-27068"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'pandemic_preparedness', true, 'yea_supports', 'The memorandum directs FEMA to fund emergency assistance activities that states and territories undertake using their National Guard forces to prevent, mitigate and respond to COVID-19, under the Stafford Act.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-12-03T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 78945 on 2020-12-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-12-08T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 78945 document record, 85 FR 78945', u, 'Signed December 3, 2020 and published December 8, 2020 at 85 FR 78945. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-12-08T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 10. Presidential Memorandum, 85 FR 78947 - Extension of Governors' Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery
  u := 'https://www.federalregister.gov/documents/2020/12/08/2020-27069/extension-of-governors-use-of-the-national-guard-to-respond-to-covid-19-and-to-facilitate-economic';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 78947' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 78947',
       'Extension of Governors'' Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Extension of Governors'' Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Signed 2020-12-03 and published at 85 FR 78947 on 2020-12-08. Extended federal funding for National Guard forces that governors activated to respond to COVID-19, with the federal government covering 75 percent of the cost in nearly all states through March 31, 2021.',
       NULL, TIMESTAMPTZ '2020-12-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 78947", "frDocumentNumber": "2020-27069"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'pandemic_preparedness', true, 'yea_supports', 'The memorandum directs FEMA to fund emergency assistance activities that states and territories undertake using their National Guard forces to prevent, mitigate and respond to COVID-19, under the Stafford Act.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-12-03T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 78947 on 2020-12-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-12-08T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 78947 document record, 85 FR 78947', u, 'Signed December 3, 2020 and published December 8, 2020 at 85 FR 78947. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-12-08T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 11. Presidential Memorandum, 85 FR 54883 - Extension of the Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery
  u := 'https://www.federalregister.gov/documents/2020/09/02/2020-19599/extension-of-the-use-of-the-national-guard-to-respond-to-covid-19-and-to-facilitate-economic';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 54883' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 54883',
       'Extension of the Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Extension of the Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Signed 2020-08-29 and published at 85 FR 54883 on 2020-09-02. Extended federal funding for National Guard forces that governors activated to respond to COVID-19, with the federal government covering 75 percent of the cost in nearly all states through March 31, 2021.',
       NULL, TIMESTAMPTZ '2020-08-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 54883", "frDocumentNumber": "2020-19599"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'pandemic_preparedness', true, 'yea_supports', 'The memorandum directs FEMA to fund emergency assistance activities that states and territories undertake using their National Guard forces to prevent, mitigate and respond to COVID-19, under the Stafford Act.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-08-29T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 54883 on 2020-08-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-09-02T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 54883 document record, 85 FR 54883', u, 'Signed August 29, 2020 and published September 2, 2020 at 85 FR 54883. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-09-02T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 12. Presidential Memorandum, 85 FR 49223 - Extension of the Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery
  u := 'https://www.federalregister.gov/documents/2020/08/12/2020-17784/extension-of-the-use-of-the-national-guard-to-respond-to-covid-19-and-to-facilitate-economic';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 49223' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 49223',
       'Extension of the Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Extension of the Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Signed 2020-08-07 and published at 85 FR 49223 on 2020-08-12. Extended federal funding for National Guard forces that governors activated to respond to COVID-19, with the federal government covering 75 percent of the cost in nearly all states through March 31, 2021.',
       NULL, TIMESTAMPTZ '2020-08-07T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 49223", "frDocumentNumber": "2020-17784"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'pandemic_preparedness', true, 'yea_supports', 'The memorandum directs FEMA to fund emergency assistance activities that states and territories undertake using their National Guard forces to prevent, mitigate and respond to COVID-19, under the Stafford Act.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-08-07T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 49223 on 2020-08-07. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-08-12T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 49223 document record, 85 FR 49223', u, 'Signed August 7, 2020 and published August 12, 2020 at 85 FR 49223. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-08-12T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 13. Presidential Memorandum, 85 FR 49225 - Extension of the Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery
  u := 'https://www.federalregister.gov/documents/2020/08/12/2020-17786/extension-of-the-use-of-the-national-guard-to-respond-to-covid-19-and-to-facilitate-economic';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 49225' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 49225',
       'Extension of the Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Extension of the Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Signed 2020-08-07 and published at 85 FR 49225 on 2020-08-12. Extended federal funding for National Guard forces that governors activated to respond to COVID-19, with the federal government covering 75 percent of the cost in nearly all states through March 31, 2021.',
       NULL, TIMESTAMPTZ '2020-08-07T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 49225", "frDocumentNumber": "2020-17786"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'pandemic_preparedness', true, 'yea_supports', 'The memorandum directs FEMA to fund emergency assistance activities that states and territories undertake using their National Guard forces to prevent, mitigate and respond to COVID-19, under the Stafford Act.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-08-07T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 49225 on 2020-08-07. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-08-12T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 49225 document record, 85 FR 49225', u, 'Signed August 7, 2020 and published August 12, 2020 at 85 FR 49225. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-08-12T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 14. Presidential Memorandum, 85 FR 49227 - Extension of the Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery
  u := 'https://www.federalregister.gov/documents/2020/08/12/2020-17788/extension-of-the-use-of-the-national-guard-to-respond-to-covid-19-and-to-facilitate-economic';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 49227' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 49227',
       'Extension of the Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Extension of the Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Signed 2020-08-07 and published at 85 FR 49227 on 2020-08-12. Extended federal funding for National Guard forces that governors activated to respond to COVID-19, with the federal government covering 75 percent of the cost in nearly all states through March 31, 2021.',
       NULL, TIMESTAMPTZ '2020-08-07T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 49227", "frDocumentNumber": "2020-17788"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'pandemic_preparedness', true, 'yea_supports', 'The memorandum directs FEMA to fund emergency assistance activities that states and territories undertake using their National Guard forces to prevent, mitigate and respond to COVID-19, under the Stafford Act.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-08-07T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 49227 on 2020-08-07. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-08-12T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 49227 document record, 85 FR 49227', u, 'Signed August 7, 2020 and published August 12, 2020 at 85 FR 49227. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-08-12T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 15. Presidential Memorandum, 85 FR 47885 - Extension of the Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery
  u := 'https://www.federalregister.gov/documents/2020/08/06/2020-17370/extension-of-the-use-of-the-national-guard-to-respond-to-covid-19-and-to-facilitate-economic';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 47885' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 47885',
       'Extension of the Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Extension of the Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Signed 2020-08-03 and published at 85 FR 47885 on 2020-08-06. Extended federal funding for National Guard forces that governors activated to respond to COVID-19, with the federal government covering 75 percent of the cost in nearly all states through March 31, 2021.',
       NULL, TIMESTAMPTZ '2020-08-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 47885", "frDocumentNumber": "2020-17370"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'pandemic_preparedness', true, 'yea_supports', 'The memorandum directs FEMA to fund emergency assistance activities that states and territories undertake using their National Guard forces to prevent, mitigate and respond to COVID-19, under the Stafford Act.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-08-03T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 47885 on 2020-08-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-08-06T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 47885 document record, 85 FR 47885', u, 'Signed August 3, 2020 and published August 6, 2020 at 85 FR 47885. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-08-06T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 16. Presidential Memorandum, 85 FR 47887 - Extension of the Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery
  u := 'https://www.federalregister.gov/documents/2020/08/06/2020-17371/extension-of-the-use-of-the-national-guard-to-respond-to-covid-19-and-to-facilitate-economic';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 47887' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 47887',
       'Extension of the Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Extension of the Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Signed 2020-08-03 and published at 85 FR 47887 on 2020-08-06. Extended federal funding for National Guard forces that governors activated to respond to COVID-19, with the federal government covering 75 percent of the cost in nearly all states through March 31, 2021.',
       NULL, TIMESTAMPTZ '2020-08-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 47887", "frDocumentNumber": "2020-17371"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'pandemic_preparedness', true, 'yea_supports', 'The memorandum directs FEMA to fund emergency assistance activities that states and territories undertake using their National Guard forces to prevent, mitigate and respond to COVID-19, under the Stafford Act.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-08-03T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 47887 on 2020-08-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-08-06T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 47887 document record, 85 FR 47887', u, 'Signed August 3, 2020 and published August 6, 2020 at 85 FR 47887. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-08-06T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 17. Presidential Memorandum, 85 FR 47889 - Extension of the Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery
  u := 'https://www.federalregister.gov/documents/2020/08/06/2020-17386/extension-of-the-use-of-the-national-guard-to-respond-to-covid-19-and-to-facilitate-economic';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 47889' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 47889',
       'Extension of the Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Extension of the Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Signed 2020-08-03 and published at 85 FR 47889 on 2020-08-06. Extended federal funding for National Guard forces that governors activated to respond to COVID-19, with the federal government covering 75 percent of the cost in nearly all states through March 31, 2021.',
       NULL, TIMESTAMPTZ '2020-08-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 47889", "frDocumentNumber": "2020-17386"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'pandemic_preparedness', true, 'yea_supports', 'The memorandum directs FEMA to fund emergency assistance activities that states and territories undertake using their National Guard forces to prevent, mitigate and respond to COVID-19, under the Stafford Act.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-08-03T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 47889 on 2020-08-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-08-06T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 47889 document record, 85 FR 47889', u, 'Signed August 3, 2020 and published August 6, 2020 at 85 FR 47889. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-08-06T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 18. Presidential Memorandum, 85 FR 72889 - Delegation of Authority for Fiscal Year 2021 Cost Estimates and Annual Reports to the Congress for the Land and Water Conservation Fund
  u := 'https://www.federalregister.gov/documents/2020/11/13/2020-25295/delegation-of-authority-for-fiscal-year-2021-cost-estimates-and-annual-reports-to-the-congress-for';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 72889' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 72889',
       'Delegation of Authority for Fiscal Year 2021 Cost Estimates and Annual Reports to the Congress for the Land and Water Conservation Fund',
       'Delegation of Authority for Fiscal Year 2021 Cost Estimates and Annual Reports to the Congress for the Land and Water Conservation Fund',
       'Signed 2020-11-09 and published at 85 FR 72889 on 2020-11-13. Delegation of Authority for Fiscal Year 2021 Cost Estimates and Annual Reports to the Congress for the Land and Water Conservation Fund',
       NULL, TIMESTAMPTZ '2020-11-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 72889", "frDocumentNumber": "2020-25295"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-11-09T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 72889 on 2020-11-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-11-13T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 72889 document record, 85 FR 72889', u, 'Signed November 9, 2020 and published November 13, 2020 at 85 FR 72889. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-11-13T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 19. Presidential Memorandum, 85 FR 74255 - Delegation of Authority Under Section 506(a)(1) of the Foreign Assistance Act of 1961, as Amended
  u := 'https://www.federalregister.gov/documents/2020/11/20/2020-25860/delegation-of-authority-under-section-506a1-of-the-foreign-assistance-act-of-1961-as-amended';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 74255' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 74255',
       'Delegation of Authority Under Section 506(a)(1) of the Foreign Assistance Act of 1961, as Amended',
       'Delegation of Authority Under Section 506(a)(1) of the Foreign Assistance Act of 1961, as Amended',
       'Signed 2020-11-07 and published at 85 FR 74255 on 2020-11-20. Delegation of Authority Under Section 506(a)(1) of the Foreign Assistance Act of 1961, as Amended',
       NULL, TIMESTAMPTZ '2020-11-07T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 74255", "frDocumentNumber": "2020-25860"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-11-07T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 74255 on 2020-11-07. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-11-20T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 74255 document record, 85 FR 74255', u, 'Signed November 7, 2020 and published November 20, 2020 at 85 FR 74255. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-11-20T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 20. Proclamation 10107 - To Modify Duty-Free Treatment Under the Generalized System of Preferences and for Other Purposes
  u := 'https://www.federalregister.gov/documents/2020/11/04/2020-24589/to-modify-duty-free-treatment-under-the-generalized-system-of-preferences-and-for-other-purposes';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 10107' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10107',
       'To Modify Duty-Free Treatment Under the Generalized System of Preferences and for Other Purposes',
       'To Modify Duty-Free Treatment Under the Generalized System of Preferences and for Other Purposes',
       'Signed 2020-10-30 and published at 85 FR 70027 on 2020-11-04. To Modify Duty-Free Treatment Under the Generalized System of Preferences and for Other Purposes',
       NULL, TIMESTAMPTZ '2020-10-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation": "10107", "frCitation": "85 FR 70027", "frDocumentNumber": "2020-24589"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-10-30T00:00:00Z', u, 'Signed Proclamation 10107 on 2020-10-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-11-04T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Proclamation 10107 document record, 85 FR 70027', u, 'Signed October 30, 2020 and published November 4, 2020 at 85 FR 70027. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-11-04T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 21. Presidential Memorandum, 85 FR 71213 - Certification Pursuant to Section 6(E) of the Comprehensive Peace inSudan Act of 2004 (Public Law 108-497), as Amended by the DarfurPeace and Accountability Act of 2006 (Public Law 109-344)
  u := 'https://www.federalregister.gov/documents/2020/11/06/2020-24901/certification-pursuant-to-section-6e-of-the-comprehensive-peace-insudan-act-of-2004-public-law';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 71213' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 71213',
       'Certification Pursuant to Section 6(E) of the Comprehensive Peace inSudan Act of 2004 (Public Law 108-497), as Amended by the DarfurPeace and Accountability Act of 2006 (Public Law 109-344)',
       'Certification Pursuant to Section 6(E) of the Comprehensive Peace inSudan Act of 2004 (Public Law 108-497), as Amended by the DarfurPeace and Accountability Act of 2006 (Public Law 109-344)',
       'Signed 2020-10-26 and published at 85 FR 71213 on 2020-11-06. Certification Pursuant to Section 6(E) of the Comprehensive Peace inSudan Act of 2004 (Public Law 108-497), as Amended by the DarfurPeace and Accountability Act of 2006 (Public Law 109-344)',
       NULL, TIMESTAMPTZ '2020-10-26T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 71213", "frDocumentNumber": "2020-24901"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-10-26T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 71213 on 2020-10-26. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-11-06T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 71213 document record, 85 FR 71213', u, 'Signed October 26, 2020 and published November 6, 2020 at 85 FR 71213. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-11-06T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 22. Presidential Memorandum, 85 FR 68715 - Delegation of Authority Under Section 404(c) of the Child Soldiers Prevention Act of 2008
  u := 'https://www.federalregister.gov/documents/2020/10/30/2020-24246/delegation-of-authority-under-section-404c-of-the-child-soldiers-prevention-act-of-2008';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 68715' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 68715',
       'Delegation of Authority Under Section 404(c) of the Child Soldiers Prevention Act of 2008',
       'Delegation of Authority Under Section 404(c) of the Child Soldiers Prevention Act of 2008',
       'Signed 2020-10-14 and published at 85 FR 68715 on 2020-10-30. Delegation of Authority Under Section 404(c) of the Child Soldiers Prevention Act of 2008',
       NULL, TIMESTAMPTZ '2020-10-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 68715", "frDocumentNumber": "2020-24246"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-10-14T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 68715 on 2020-10-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-10-30T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 68715 document record, 85 FR 68715', u, 'Signed October 14, 2020 and published October 30, 2020 at 85 FR 68715. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-10-30T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 23. Presidential Memorandum, 85 FR 69117 - Presidential Determination and Certification With Respect to the Child Soldiers Prevention Act of 2008
  u := 'https://www.federalregister.gov/documents/2020/10/30/2020-24292/presidential-determination-and-certification-with-respect-to-the-child-soldiers-prevention-act-of';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 69117' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 69117',
       'Presidential Determination and Certification With Respect to the Child Soldiers Prevention Act of 2008',
       'Presidential Determination and Certification With Respect to the Child Soldiers Prevention Act of 2008',
       'Signed 2020-10-14 and published at 85 FR 69117 on 2020-10-30. Presidential Determination and Certification With Respect to the Child Soldiers Prevention Act of 2008',
       NULL, TIMESTAMPTZ '2020-10-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 69117", "frDocumentNumber": "2020-24292"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-10-14T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 69117 on 2020-10-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-10-30T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 69117 document record, 85 FR 69117', u, 'Signed October 14, 2020 and published October 30, 2020 at 85 FR 69117. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-10-30T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 24. Presidential Memorandum, 85 FR 65631 - Delegation of Authority Under 15 U.S.C. 634c(b)(3)(B)
  u := 'https://www.federalregister.gov/documents/2020/10/15/2020-23026/delegation-of-authority-under-15-usc-634cb3b';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 65631' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 65631',
       'Delegation of Authority Under 15 U.S.C. 634c(b)(3)(B)',
       'Delegation of Authority Under 15 U.S.C. 634c(b)(3)(B)',
       'Signed 2020-10-09 and published at 85 FR 65631 on 2020-10-15. Delegation of Authority Under 15 U.S.C. 634c(b)(3)(B)',
       NULL, TIMESTAMPTZ '2020-10-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 65631", "frDocumentNumber": "2020-23026"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-10-09T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 65631 on 2020-10-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-10-15T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 65631 document record, 85 FR 65631', u, 'Signed October 9, 2020 and published October 15, 2020 at 85 FR 65631. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-10-15T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 25. Presidential Memorandum, 85 FR 63981 - Authorizing Express Pipeline, LLC, To Operate and Maintain Existing Pipeline Facilities at the International Boundary Between the United States and Canada
  u := 'https://www.federalregister.gov/documents/2020/10/08/2020-22511/authorizing-express-pipeline-llc-to-operate-and-maintain-existing-pipeline-facilities-at-the';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 63981' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 63981',
       'Authorizing Express Pipeline, LLC, To Operate and Maintain Existing Pipeline Facilities at the International Boundary Between the United States and Canada',
       'Authorizing Express Pipeline, LLC, To Operate and Maintain Existing Pipeline Facilities at the International Boundary Between the United States and Canada',
       'Signed 2020-10-03 and published at 85 FR 63981 on 2020-10-08. Authorizing Express Pipeline, LLC, To Operate and Maintain Existing Pipeline Facilities at the International Boundary Between the United States and Canada',
       NULL, TIMESTAMPTZ '2020-10-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 63981", "frDocumentNumber": "2020-22511"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-10-03T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 63981 on 2020-10-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-10-08T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 63981 document record, 85 FR 63981', u, 'Signed October 3, 2020 and published October 8, 2020 at 85 FR 63981. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-10-08T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 26. Presidential Memorandum, 85 FR 63985 - Authorizing Front Range Pipeline, LLC, To Operate and Maintain Existing Pipeline Facilities at the International Boundary Between the United States and Canada
  u := 'https://www.federalregister.gov/documents/2020/10/08/2020-22521/authorizing-front-range-pipeline-llc-to-operate-and-maintain-existing-pipeline-facilities-at-the';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 63985' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 63985',
       'Authorizing Front Range Pipeline, LLC, To Operate and Maintain Existing Pipeline Facilities at the International Boundary Between the United States and Canada',
       'Authorizing Front Range Pipeline, LLC, To Operate and Maintain Existing Pipeline Facilities at the International Boundary Between the United States and Canada',
       'Signed 2020-10-03 and published at 85 FR 63985 on 2020-10-08. Authorizing Front Range Pipeline, LLC, To Operate and Maintain Existing Pipeline Facilities at the International Boundary Between the United States and Canada',
       NULL, TIMESTAMPTZ '2020-10-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 63985", "frDocumentNumber": "2020-22521"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-10-03T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 63985 on 2020-10-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-10-08T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 63985 document record, 85 FR 63985', u, 'Signed October 3, 2020 and published October 8, 2020 at 85 FR 63985. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-10-08T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 27. Presidential Memorandum, 85 FR 63989 - Authorizing NuStar Logistics, L.P., To Operate and Maintain Existing Pipeline Facilities at the International Boundary Between the United States and Mexico
  u := 'https://www.federalregister.gov/documents/2020/10/08/2020-22526/authorizing-nustar-logistics-lp-to-operate-and-maintain-existing-pipeline-facilities-at-the';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 63989' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 63989',
       'Authorizing NuStar Logistics, L.P., To Operate and Maintain Existing Pipeline Facilities at the International Boundary Between the United States and Mexico',
       'Authorizing NuStar Logistics, L.P., To Operate and Maintain Existing Pipeline Facilities at the International Boundary Between the United States and Mexico',
       'Signed 2020-10-03 and published at 85 FR 63989 on 2020-10-08. Authorizing NuStar Logistics, L.P., To Operate and Maintain Existing Pipeline Facilities at the International Boundary Between the United States and Mexico',
       NULL, TIMESTAMPTZ '2020-10-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 63989", "frDocumentNumber": "2020-22526"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-10-03T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 63989 on 2020-10-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-10-08T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 63989 document record, 85 FR 63989', u, 'Signed October 3, 2020 and published October 8, 2020 at 85 FR 63989. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-10-08T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 28. Presidential Memorandum, 85 FR 62191 - Authorizing the Alaska to Alberta Railway Development Corporation To Construct, Connect, Operate, and Maintain Railway Facilities at the International Boundary Between the United States and Canada
  u := 'https://www.federalregister.gov/documents/2020/10/02/2020-21964/authorizing-the-alaska-to-alberta-railway-development-corporation-to-construct-connect-operate-and';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 62191' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 62191',
       'Authorizing the Alaska to Alberta Railway Development Corporation To Construct, Connect, Operate, and Maintain Railway Facilities at the International Boundary Between the United States and Canada',
       'Authorizing the Alaska to Alberta Railway Development Corporation To Construct, Connect, Operate, and Maintain Railway Facilities at the International Boundary Between the United States and Canada',
       'Signed 2020-09-28 and published at 85 FR 62191 on 2020-10-02. Granted the Alaska to Alberta Railway Development Corporation a permit to build and run a new railway crossing at the Canadian border.',
       NULL, TIMESTAMPTZ '2020-09-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 62191", "frDocumentNumber": "2020-21964"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'infrastructure') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'infrastructure', true, 'yea_supports', 'The permit grants permission to construct, connect, operate and maintain railway border facilities at the international border.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-09-28T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 62191 on 2020-09-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-10-02T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 62191 document record, 85 FR 62191', u, 'Signed September 28, 2020 and published October 2, 2020 at 85 FR 62191. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-10-02T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 29. Presidential Memorandum, 85 FR 71209 - Presidential Determination With Respect to the Efforts of Foreign Governments Regarding Trafficking in Persons
  u := 'https://www.federalregister.gov/documents/2020/11/06/2020-24894/presidential-determination-with-respect-to-the-efforts-of-foreign-governments-regarding-trafficking';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 71209' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 71209',
       'Presidential Determination With Respect to the Efforts of Foreign Governments Regarding Trafficking in Persons',
       'Presidential Determination With Respect to the Efforts of Foreign Governments Regarding Trafficking in Persons',
       'Signed 2020-09-28 and published at 85 FR 71209 on 2020-11-06. Presidential Determination With Respect to the Efforts of Foreign Governments Regarding Trafficking in Persons',
       NULL, TIMESTAMPTZ '2020-09-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 71209", "frDocumentNumber": "2020-24894"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-09-28T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 71209 on 2020-09-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-11-06T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 71209 document record, 85 FR 71209', u, 'Signed September 28, 2020 and published November 6, 2020 at 85 FR 71209. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-11-06T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 30. Presidential Memorandum, 85 FR 60351 - Presidential Determination on Major Drug Transit or Major Illicit Drug Producing Countries for Fiscal Year 2021
  u := 'https://www.federalregister.gov/documents/2020/09/25/2020-21390/presidential-determination-on-major-drug-transit-or-major-illicit-drug-producing-countries-for';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 60351' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 60351',
       'Presidential Determination on Major Drug Transit or Major Illicit Drug Producing Countries for Fiscal Year 2021',
       'Presidential Determination on Major Drug Transit or Major Illicit Drug Producing Countries for Fiscal Year 2021',
       'Signed 2020-09-16 and published at 85 FR 60351 on 2020-09-25. Presidential Determination on Major Drug Transit or Major Illicit Drug Producing Countries for Fiscal Year 2021',
       NULL, TIMESTAMPTZ '2020-09-16T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 60351", "frDocumentNumber": "2020-21390"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-09-16T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 60351 on 2020-09-16. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-09-25T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 60351 document record, 85 FR 60351', u, 'Signed September 16, 2020 and published September 25, 2020 at 85 FR 60351. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-09-25T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 31. Proclamation 10071 - Revision to United States Marine Scientific Research Policy
  u := 'https://www.federalregister.gov/documents/2020/09/18/2020-20847/revision-to-united-states-marine-scientific-research-policy';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 10071' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 10071',
       'Revision to United States Marine Scientific Research Policy',
       'Revision to United States Marine Scientific Research Policy',
       'Signed 2020-09-09 and published at 85 FR 59165 on 2020-09-18. Revision to United States Marine Scientific Research Policy',
       NULL, TIMESTAMPTZ '2020-09-09T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation": "10071", "frCitation": "85 FR 59165", "frDocumentNumber": "2020-20847"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-09-09T00:00:00Z', u, 'Signed Proclamation 10071 on 2020-09-09. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-09-18T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Proclamation 10071 document record, 85 FR 59165', u, 'Signed September 9, 2020 and published September 18, 2020 at 85 FR 59165. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-09-18T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 32. Presidential Memorandum, 85 FR 56155 - Cybersecurity Principles for Space Systems
  u := 'https://www.federalregister.gov/documents/2020/09/10/2020-20150/cybersecurity-principles-for-space-systems';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 56155' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 56155',
       'Cybersecurity Principles for Space Systems',
       'Cybersecurity Principles for Space Systems',
       'Signed 2020-09-04 and published at 85 FR 56155 on 2020-09-10. Set cybersecurity principles for space systems, directing that satellites and ground networks be protected from cyber attacks that could disrupt or destroy them.',
       NULL, TIMESTAMPTZ '2020-09-04T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 56155", "frDocumentNumber": "2020-20150"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cybersecurity') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'cybersecurity', true, 'yea_supports', 'Space Policy Directive-5 states it is essential to protect space systems from cyber incidents and sets principles to address malicious cyber activities that can deny, degrade or disrupt space operations.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-09-04T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 56155 on 2020-09-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-09-10T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 56155 document record, 85 FR 56155', u, 'Signed September 4, 2020 and published September 10, 2020 at 85 FR 56155. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-09-10T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 33. Presidential Memorandum, 85 FR 60349 - Delegation of Certain Functions and Authorities Under the Global Fragility Act of 2019
  u := 'https://www.federalregister.gov/documents/2020/09/25/2020-21389/delegation-of-certain-functions-and-authorities-under-the-global-fragility-act-of-2019';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 60349' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 60349',
       'Delegation of Certain Functions and Authorities Under the Global Fragility Act of 2019',
       'Delegation of Certain Functions and Authorities Under the Global Fragility Act of 2019',
       'Signed 2020-09-04 and published at 85 FR 60349 on 2020-09-25. Delegation of Certain Functions and Authorities Under the Global Fragility Act of 2019',
       NULL, TIMESTAMPTZ '2020-09-04T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 60349", "frDocumentNumber": "2020-21389"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-09-04T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 60349 on 2020-09-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-09-25T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 60349 document record, 85 FR 60349', u, 'Signed September 4, 2020 and published September 25, 2020 at 85 FR 60349. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-09-25T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 34. Presidential Memorandum, 85 FR 55585 - Providing an Order of Succession Within the General Services Administration
  u := 'https://www.federalregister.gov/documents/2020/09/08/2020-19963/providing-an-order-of-succession-within-the-general-services-administration';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 55585' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 55585',
       'Providing an Order of Succession Within the General Services Administration',
       'Providing an Order of Succession Within the General Services Administration',
       'Signed 2020-09-02 and published at 85 FR 55585 on 2020-09-08. Providing an Order of Succession Within the General Services Administration',
       NULL, TIMESTAMPTZ '2020-09-02T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 55585", "frDocumentNumber": "2020-19963"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-09-02T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 55585 on 2020-09-02. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-09-08T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 55585 document record, 85 FR 55585', u, 'Signed September 2, 2020 and published September 8, 2020 at 85 FR 55585. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-09-08T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 35. Presidential Memorandum, 85 FR 60347 - Delegation of Authority To Submit to the Congress the Notifications and Explanations Specified in the Resolution of Advice and Consent to Ratification of the Agreement Between the United States of America and the International Atomic Energy Agency for the Application of Safeguards in the United States of America
  u := 'https://www.federalregister.gov/documents/2020/09/25/2020-21388/delegation-of-authority-to-submit-to-the-congress-the-notifications-and-explanations-specified-in';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 60347' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 60347',
       'Delegation of Authority To Submit to the Congress the Notifications and Explanations Specified in the Resolution of Advice and Consent to Ratification of the Agreement Between the United States of America and the International Atomic Energy Agency for the Application of Safeguards in the United States of America',
       'Delegation of Authority To Submit to the Congress the Notifications and Explanations Specified in the Resolution of Advice and Consent to Ratification of the Agreement Between the United States of America and the International Atomic Energy Agency for the Application of Safeguards in the United States of America',
       'Signed 2020-09-02 and published at 85 FR 60347 on 2020-09-25. Delegation of Authority To Submit to the Congress the Notifications and Explanations Specified in the Resolution of Advice and Consent to Ratification of the Agreement Between the United States of America and the International Atomic Energy Agency for the Application of Safeguards in the United States of America',
       NULL, TIMESTAMPTZ '2020-09-02T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 60347", "frDocumentNumber": "2020-21388"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-09-02T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 60347 on 2020-09-02. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-09-25T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 60347 document record, 85 FR 60347', u, 'Signed September 2, 2020 and published September 25, 2020 at 85 FR 60347. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-09-25T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 36. Presidential Memorandum, 85 FR 46997 - Authorizing NuStar Logistics, L.P., To Construct, Connect, Operate, and Maintain Pipeline Facilities at the International Boundary Between the United States and Mexico
  u := 'https://www.federalregister.gov/documents/2020/08/03/2020-17016/authorizing-nustar-logistics-lp-to-construct-connect-operate-and-maintain-pipeline-facilities-at-the';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 46997' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 46997',
       'Authorizing NuStar Logistics, L.P., To Construct, Connect, Operate, and Maintain Pipeline Facilities at the International Boundary Between the United States and Mexico',
       'Authorizing NuStar Logistics, L.P., To Construct, Connect, Operate, and Maintain Pipeline Facilities at the International Boundary Between the United States and Mexico',
       'Signed 2020-07-29 and published at 85 FR 46997 on 2020-08-03. Granted NuStar Logistics a permit to build and run a new pipeline crossing at the Mexican border in Hidalgo County, Texas, to carry hydrocarbons and petroleum products.',
       NULL, TIMESTAMPTZ '2020-07-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 46997", "frDocumentNumber": "2020-17016"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'energy_production', true, 'yea_supports', 'The permit grants permission to construct, connect, operate and maintain pipeline border facilities for the transport of hydrocarbons and petroleum products between the United States and Mexico.', u);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'permitting_reform', false, 'yea_supports', 'A presidential permit is the federal approval required for cross-border pipeline facilities; granting it allows construction of the new crossing.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-07-29T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 46997 on 2020-07-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-08-03T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 46997 document record, 85 FR 46997', u, 'Signed July 29, 2020 and published August 3, 2020 at 85 FR 46997. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-08-03T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 37. Presidential Memorandum, 85 FR 47001 - Authorizing NuStar Logistics, L.P., To Operate and Maintain Existing Pipeline Facilities at the International Boundary Between the United States and Mexico
  u := 'https://www.federalregister.gov/documents/2020/08/03/2020-17034/authorizing-nustar-logistics-lp-to-operate-and-maintain-existingpipeline-facilities-at-the';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 47001' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 47001',
       'Authorizing NuStar Logistics, L.P., To Operate and Maintain Existing Pipeline Facilities at the International Boundary Between the United States and Mexico',
       'Authorizing NuStar Logistics, L.P., To Operate and Maintain Existing Pipeline Facilities at the International Boundary Between the United States and Mexico',
       'Signed 2020-07-29 and published at 85 FR 47001 on 2020-08-03. Authorizing NuStar Logistics, L.P., To Operate and Maintain Existing Pipeline Facilities at the International Boundary Between the United States and Mexico',
       NULL, TIMESTAMPTZ '2020-07-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 47001", "frDocumentNumber": "2020-17034"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-07-29T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 47001 on 2020-07-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-08-03T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 47001 document record, 85 FR 47001', u, 'Signed July 29, 2020 and published August 3, 2020 at 85 FR 47001. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-08-03T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 38. Presidential Memorandum, 85 FR 47009 - Authorizing the Kansas City Southern Railway Company To Construct, Connect, Operate, and Maintain Railway Bridge Facilities at the International Boundary Between the United States and Mexico
  u := 'https://www.federalregister.gov/documents/2020/08/03/2020-17040/authorizing-the-kansas-city-southern-railway-company-to-construct-connect-operate-and-maintain';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 47009' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 47009',
       'Authorizing the Kansas City Southern Railway Company To Construct, Connect, Operate, and Maintain Railway Bridge Facilities at the International Boundary Between the United States and Mexico',
       'Authorizing the Kansas City Southern Railway Company To Construct, Connect, Operate, and Maintain Railway Bridge Facilities at the International Boundary Between the United States and Mexico',
       'Signed 2020-07-29 and published at 85 FR 47009 on 2020-08-03. Granted the Kansas City Southern Railway Company a permit to build and run a new railway bridge crossing at the Mexican border at Laredo.',
       NULL, TIMESTAMPTZ '2020-07-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 47009", "frDocumentNumber": "2020-17040"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'infrastructure') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'infrastructure', true, 'yea_supports', 'The permit grants permission to construct, connect, operate and maintain railway bridge border facilities at the international border.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-07-29T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 47009 on 2020-07-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-08-03T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 47009 document record, 85 FR 47009', u, 'Signed July 29, 2020 and published August 3, 2020 at 85 FR 47009. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-08-03T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 39. Presidential Memorandum, 85 FR 47005 - Authorizing TransCanada Keystone Pipeline, L.P., To Operate and Maintain Existing Pipeline Facilities at the International Boundary Between the United States and Canada
  u := 'https://www.federalregister.gov/documents/2020/08/03/2020-17045/authorizing-transcanada-keystone-pipeline-lp-to-operate-and-maintain-existing-pipeline-facilities-at';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 47005' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 47005',
       'Authorizing TransCanada Keystone Pipeline, L.P., To Operate and Maintain Existing Pipeline Facilities at the International Boundary Between the United States and Canada',
       'Authorizing TransCanada Keystone Pipeline, L.P., To Operate and Maintain Existing Pipeline Facilities at the International Boundary Between the United States and Canada',
       'Signed 2020-07-29 and published at 85 FR 47005 on 2020-08-03. Authorizing TransCanada Keystone Pipeline, L.P., To Operate and Maintain Existing Pipeline Facilities at the International Boundary Between the United States and Canada',
       NULL, TIMESTAMPTZ '2020-07-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 47005", "frDocumentNumber": "2020-17045"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-07-29T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 47005 on 2020-07-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-08-03T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 47005 document record, 85 FR 47005', u, 'Signed July 29, 2020 and published August 3, 2020 at 85 FR 47005. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-08-03T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

END $$;
