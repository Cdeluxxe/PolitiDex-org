-- -----------------------------------------------------------------------------
-- Executive Enactment Record - wave 37: Trump action leads, batch 1, group 1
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
  -- 1. Proclamation 11084 - Granting Pardon to Joe Louis
  u := 'https://www.federalregister.gov/documents/2026/12/08/2026-24997/granting-pardon-to-joe-louis';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 11084' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11084',
       'Granting Pardon to Joe Louis',
       'Granting Pardon to Joe Louis',
       'Signed 2026-12-02 and published at 91 FR 80347 on 2026-12-08. Granted a posthumous pardon to Joe Louis, the heavyweight boxing champion, so that he is in good standing in the eyes of the Federal Government, a use of the pardon power that cuts against limiting it.',
       NULL, TIMESTAMPTZ '2026-12-02T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation": "11084", "frCitation": "91 FR 80347", "frDocumentNumber": "2026-24997"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pardon_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'pardon_power', true, 'yea_opposes', 'The proclamation grants Joe Louis a pardon so that there may never be any doubt that he was, is, and will be in good standing in the eyes of the American people and the Federal Government. pardon_power is about limiting the pardon power; granting this pardon uses that power, so the action works against limiting it and is recorded as opposes.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-12-02T00:00:00Z', u, 'Signed Proclamation 11084 on 2026-12-02. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-12-08T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Proclamation 11084 document record, 91 FR 80347', u, 'Signed December 2, 2026 and published December 8, 2026 at 91 FR 80347. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-12-08T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 2. Presidential Memorandum, 91 FR 80343 - Presidential Determination Pursuant to Section 907 of the FREEDOM Support Act
  u := 'https://www.federalregister.gov/documents/2026/12/08/2026-24970/presidential-determination-pursuant-to-section-907-of-the-freedom-support-act';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 80343' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 80343',
       'Presidential Determination Pursuant to Section 907 of the FREEDOM Support Act',
       'Presidential Determination Pursuant to Section 907 of the FREEDOM Support Act',
       'Signed 2026-12-01 and published at 91 FR 80343 on 2026-12-08. Presidential Determination Pursuant to Section 907 of the FREEDOM Support Act',
       NULL, TIMESTAMPTZ '2026-12-01T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 80343", "frDocumentNumber": "2026-24970"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-12-01T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 80343 on 2026-12-01. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-12-08T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 80343 document record, 91 FR 80343', u, 'Signed December 1, 2026 and published December 8, 2026 at 91 FR 80343. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-12-08T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 3. Presidential Memorandum, 91 FR 77735 - Presidential Determination With Respect to the Efforts of Foreign Governments Regarding Trafficking in Persons
  u := 'https://www.federalregister.gov/documents/2026/12/02/2026-24498/presidential-determination-with-respect-to-the-efforts-of-foreign-governments-regarding-trafficking';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 77735' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 77735',
       'Presidential Determination With Respect to the Efforts of Foreign Governments Regarding Trafficking in Persons',
       'Presidential Determination With Respect to the Efforts of Foreign Governments Regarding Trafficking in Persons',
       'Signed 2026-11-20 and published at 91 FR 77735 on 2026-12-02. Presidential Determination With Respect to the Efforts of Foreign Governments Regarding Trafficking in Persons',
       NULL, TIMESTAMPTZ '2026-11-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 77735", "frDocumentNumber": "2026-24498"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-11-20T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 77735 on 2026-11-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-12-02T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 77735 document record, 91 FR 77735', u, 'Signed November 20, 2026 and published December 2, 2026 at 91 FR 77735. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-12-02T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 4. Presidential Memorandum, 91 FR 77763 - Presidential Determination on Eligibility of the Syrian Arab Republic To Receive Defense Articles and Defense Services Under the Foreign Assistance Act of 1961 and the Arms Export Control Act
  u := 'https://www.federalregister.gov/documents/2026/12/02/2026-24499/presidential-determination-on-eligibility-of-the-syrian-arab-republic-to-receive-defense-articles';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 77763' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 77763',
       'Presidential Determination on Eligibility of the Syrian Arab Republic To Receive Defense Articles and Defense Services Under the Foreign Assistance Act of 1961 and the Arms Export Control Act',
       'Presidential Determination on Eligibility of the Syrian Arab Republic To Receive Defense Articles and Defense Services Under the Foreign Assistance Act of 1961 and the Arms Export Control Act',
       'Signed 2026-11-20 and published at 91 FR 77763 on 2026-12-02. Presidential Determination on Eligibility of the Syrian Arab Republic To Receive Defense Articles and Defense Services Under the Foreign Assistance Act of 1961 and the Arms Export Control Act',
       NULL, TIMESTAMPTZ '2026-11-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 77763", "frDocumentNumber": "2026-24499"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-11-20T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 77763 on 2026-11-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-12-02T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 77763 document record, 91 FR 77763', u, 'Signed November 20, 2026 and published December 2, 2026 at 91 FR 77763. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-12-02T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 5. Presidential Memorandum, 91 FR 73645 - Presidential Determination Concerning Wildfire Suppression Activities in the United States
  u := 'https://www.federalregister.gov/documents/2026/11/16/2026-23349/presidential-determination-concerning-wildfire-suppression-activities-in-the-united-states';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 73645' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 73645',
       'Presidential Determination Concerning Wildfire Suppression Activities in the United States',
       'Presidential Determination Concerning Wildfire Suppression Activities in the United States',
       'Signed 2026-11-10 and published at 91 FR 73645 on 2026-11-16. Exempted federal wildfire fighting, including dropping fire retardant from aircraft, from federal, state and local water pollution control requirements for one year, from November 10, 2026 to November 10, 2027.',
       NULL, TIMESTAMPTZ '2026-11-10T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 73645", "frDocumentNumber": "2026-23349"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'water') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'water', true, 'yea_opposes', 'Under section 313(a) of the Federal Water Pollution Control Act, the determination exempts firefighting activities conducted by the Forest Service, the Department of the Interior and other agencies, including the aerial use, deployment and discharge of fire retardants, from requirements respecting the control and abatement of water pollution, for one year. Weakening water pollution controls is recorded as opposes on water, as with Executive Order 13778.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-11-10T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 73645 on 2026-11-10. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-11-16T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 73645 document record, 91 FR 73645', u, 'Signed November 10, 2026 and published November 16, 2026 at 91 FR 73645. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-11-16T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 6. Presidential Memorandum, 91 FR 69203 - Delegation of Authority Under Section 8335 of the National Defense Authorization Act for Fiscal Year 2026
  u := 'https://www.federalregister.gov/documents/2026/11/02/2026-22386/delegation-of-authority-under-section-8335-of-the-national-defense-authorization-act-for-fiscal-year';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 69203' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 69203',
       'Delegation of Authority Under Section 8335 of the National Defense Authorization Act for Fiscal Year 2026',
       'Delegation of Authority Under Section 8335 of the National Defense Authorization Act for Fiscal Year 2026',
       'Signed 2026-10-28 and published at 91 FR 69203 on 2026-11-02. Delegation of Authority Under Section 8335 of the National Defense Authorization Act for Fiscal Year 2026',
       NULL, TIMESTAMPTZ '2026-10-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 69203", "frDocumentNumber": "2026-22386"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-10-28T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 69203 on 2026-10-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-11-02T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 69203 document record, 91 FR 69203', u, 'Signed October 28, 2026 and published November 2, 2026 at 91 FR 69203. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-11-02T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 7. Presidential Memorandum, 91 FR 73425 - Presidential Determination Pursuant to Section 1245(d)(4)(B) and (C) of the National Defense Authorization Act for Fiscal Year 2012
  u := 'https://www.federalregister.gov/documents/2026/11/13/2026-23233/presidential-determination-pursuant-to-section-1245d4b-and-c-of-the-national-defense-authorization';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 73425' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 73425',
       'Presidential Determination Pursuant to Section 1245(d)(4)(B) and (C) of the National Defense Authorization Act for Fiscal Year 2012',
       'Presidential Determination Pursuant to Section 1245(d)(4)(B) and (C) of the National Defense Authorization Act for Fiscal Year 2012',
       'Signed 2026-10-28 and published at 91 FR 73425 on 2026-11-13. Found that oil supplies from countries other than Iran are sufficient to allow a significant cut in purchases of Iranian oil, keeping the basis for sanctions on Iran''s oil sales in place, as earlier determinations also found.',
       NULL, TIMESTAMPTZ '2026-10-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 73425", "frDocumentNumber": "2026-23233"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'iran_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'iran_policy', true, 'yea_supports', 'The determination finds, as earlier determinations also found, that there is a sufficient supply of petroleum and petroleum products from countries other than Iran to permit a significant reduction in the volume purchased from Iran. This sustains pressure on Iran''s oil revenue, recorded as advances on iran_policy.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-10-28T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 73425 on 2026-10-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-11-13T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 73425 document record, 91 FR 73425', u, 'Signed October 28, 2026 and published November 13, 2026 at 91 FR 73425. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-11-13T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 8. Presidential Memorandum, 91 FR 68011 - Presidential Determination Pursuant to Section 303 of the Defense Production Act of 1950, as Amended, on Domestic Petroleum Production, Refining, and Logistics Capacity
  u := 'https://www.federalregister.gov/documents/2026/10/28/2026-22052/presidential-determination-pursuant-to-section-303-of-the-defense-production-act-of-1950-as-amended';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 68011' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 68011',
       'Presidential Determination Pursuant to Section 303 of the Defense Production Act of 1950, as Amended, on Domestic Petroleum Production, Refining, and Logistics Capacity',
       'Presidential Determination Pursuant to Section 303 of the Defense Production Act of 1950, as Amended, on Domestic Petroleum Production, Refining, and Logistics Capacity',
       'Signed 2026-10-22 and published at 91 FR 68011 on 2026-10-28. Cleared the way for Defense Production Act support to expand domestic oil production, refining and pipelines, storage and terminals, building on the January 2025 national energy emergency declared in Executive Order 14156.',
       NULL, TIMESTAMPTZ '2026-10-22T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 68011", "frDocumentNumber": "2026-22052"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'energy_production', true, 'yea_supports', 'The determination finds domestic petroleum production, refining and logistics capacity essential and that industry cannot provide it in time without Presidential action, allowing purchases, purchase commitments and other support under section 303.', u);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'strong_defense', false, 'yea_supports', 'The determination states that ensuring resilient domestic petroleum production, refining and logistics capacity is central to United States defense readiness, and that without action defense capabilities will remain vulnerable to disruption.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-10-22T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 68011 on 2026-10-22. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-10-28T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 68011 document record, 91 FR 68011', u, 'Signed October 22, 2026 and published October 28, 2026 at 91 FR 68011. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-10-28T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 9. Presidential Memorandum, 91 FR 65435 - Establishment of a Committee of Inquiry To Investigate Allegations of False Statements by Lisa DeNell Cook
  u := 'https://www.federalregister.gov/documents/2026/10/14/2026-21061/establishment-of-a-committee-of-inquiry-to-investigate-allegations-of-false-statements-by-lisa';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 65435' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 65435',
       'Establishment of a Committee of Inquiry To Investigate Allegations of False Statements by Lisa DeNell Cook',
       'Establishment of a Committee of Inquiry To Investigate Allegations of False Statements by Lisa DeNell Cook',
       'Signed 2026-10-07 and published at 91 FR 65435 on 2026-10-14. Establishment of a Committee of Inquiry To Investigate Allegations of False Statements by Lisa DeNell Cook',
       NULL, TIMESTAMPTZ '2026-10-07T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 65435", "frDocumentNumber": "2026-21061"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-10-07T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 65435 on 2026-10-07. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-10-14T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 65435 document record, 91 FR 65435', u, 'Signed October 7, 2026 and published October 14, 2026 at 91 FR 65435. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-10-14T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 10. Presidential Memorandum, 91 FR 63473 - Presidential Determination on the Revocation of Presidential Determinations Related to Lebanon
  u := 'https://www.federalregister.gov/documents/2026/10/05/2026-20439/presidential-determination-on-the-revocation-of-presidential-determinations-related-to-lebanon';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 63473' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 63473',
       'Presidential Determination on the Revocation of Presidential Determinations Related to Lebanon',
       'Presidential Determination on the Revocation of Presidential Determinations Related to Lebanon',
       'Signed 2026-09-30 and published at 91 FR 63473 on 2026-10-05. Presidential Determination on the Revocation of Presidential Determinations Related to Lebanon',
       NULL, TIMESTAMPTZ '2026-09-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 63473", "frDocumentNumber": "2026-20439"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-09-30T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 63473 on 2026-09-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-10-05T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 63473 document record, 91 FR 63473', u, 'Signed September 30, 2026 and published October 5, 2026 at 91 FR 63473. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-10-05T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 11. Presidential Memorandum, 91 FR 63119 - Presidential Determination on Refugee Admissions for Fiscal Year 2027
  u := 'https://www.federalregister.gov/documents/2026/10/02/2026-20318/presidential-determination-on-refugee-admissions-for-fiscal-year-2027';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 63119' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 63119',
       'Presidential Determination on Refugee Admissions for Fiscal Year 2027',
       'Presidential Determination on Refugee Admissions for Fiscal Year 2027',
       'Signed 2026-09-25 and published at 91 FR 63119 on 2026-10-02. Set the fiscal year 2027 refugee admissions ceiling at up to 17,500, with admissions allocated primarily to Afrikaners from South Africa under Executive Order 14204.',
       NULL, TIMESTAMPTZ '2026-09-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 63119", "frDocumentNumber": "2026-20318"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'immig_legal') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'immig_legal', true, 'yea_opposes', 'The determination authorizes the admission of up to 17,500 refugees during fiscal year 2027, primarily allocated among Afrikaners from South Africa. Recorded as opposes on immig_legal, matching how the fiscal year 2021 ceiling of up to 15,000 was recorded.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-09-25T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 63119 on 2026-09-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-10-02T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 63119 document record, 91 FR 63119', u, 'Signed September 25, 2026 and published October 2, 2026 at 91 FR 63119. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-10-02T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 12. Presidential Memorandum, 91 FR 59687 - Presidential Determination on Major Drug Transit or Major Illicit Drug Producing Countries for Fiscal Year 2027
  u := 'https://www.federalregister.gov/documents/2026/09/18/2026-19251/presidential-determination-on-major-drug-transit-or-major-illicit-drug-producing-countries-for';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 59687' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 59687',
       'Presidential Determination on Major Drug Transit or Major Illicit Drug Producing Countries for Fiscal Year 2027',
       'Presidential Determination on Major Drug Transit or Major Illicit Drug Producing Countries for Fiscal Year 2027',
       'Signed 2026-09-11 and published at 91 FR 59687 on 2026-09-18. Presidential Determination on Major Drug Transit or Major Illicit Drug Producing Countries for Fiscal Year 2027',
       NULL, TIMESTAMPTZ '2026-09-11T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 59687", "frDocumentNumber": "2026-19251"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-09-11T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 59687 on 2026-09-11. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-09-18T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 59687 document record, 91 FR 59687', u, 'Signed September 11, 2026 and published September 18, 2026 at 91 FR 59687. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-09-18T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 13. Presidential Memorandum, 91 FR 55231 - Presidential Determination on Provision of Atomic Information to Finland and Sweden
  u := 'https://www.federalregister.gov/documents/2026/08/26/2026-17477/presidential-determination-on-provision-of-atomic-information-to-finland-and-sweden';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 55231' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 55231',
       'Presidential Determination on Provision of Atomic Information to Finland and Sweden',
       'Presidential Determination on Provision of Atomic Information to Finland and Sweden',
       'Signed 2026-08-21 and published at 91 FR 55231 on 2026-08-26. Presidential Determination on Provision of Atomic Information to Finland and Sweden',
       NULL, TIMESTAMPTZ '2026-08-21T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 55231", "frDocumentNumber": "2026-17477"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-08-21T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 55231 on 2026-08-21. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-08-26T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 55231 document record, 91 FR 55231', u, 'Signed August 21, 2026 and published August 26, 2026 at 91 FR 55231. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-08-26T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 14. Presidential Memorandum, 91 FR 54929 - The National Space Transportation Policy
  u := 'https://www.federalregister.gov/documents/2026/08/25/2026-17372/the-national-space-transportation-policy';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 54929' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 54929',
       'The National Space Transportation Policy',
       'The National Space Transportation Policy',
       'Signed 2026-08-20 and published at 91 FR 54929 on 2026-08-25. The National Space Transportation Policy',
       NULL, TIMESTAMPTZ '2026-08-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 54929", "frDocumentNumber": "2026-17372"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-08-20T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 54929 on 2026-08-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-08-25T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 54929 document record, 91 FR 54929', u, 'Signed August 20, 2026 and published August 25, 2026 at 91 FR 54929. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-08-25T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 15. Presidential Memorandum, 91 FR 50465 - Presidential Determination Pursuant to Section 101 of the Defense Production Act of 1950, as Amended, on Recoverable Critical Minerals and Materials
  u := 'https://www.federalregister.gov/documents/2026/08/04/2026-15859/presidential-determination-pursuant-to-section-101-of-the-defense-production-act-of-1950-as-amended';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 50465' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 50465',
       'Presidential Determination Pursuant to Section 101 of the Defense Production Act of 1950, as Amended, on Recoverable Critical Minerals and Materials',
       'Presidential Determination Pursuant to Section 101 of the Defense Production Act of 1950, as Amended, on Recoverable Critical Minerals and Materials',
       'Signed 2026-07-30 and published at 91 FR 50465 on 2026-08-04. Let the government use Defense Production Act priority authority over recoverable critical minerals and materials, such as battery black mass, used magnets and scrap, to secure domestic supply.',
       NULL, TIMESTAMPTZ '2026-07-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 50465", "frDocumentNumber": "2026-15859"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'lands_energy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'lands_energy', true, 'yea_supports', 'The determination finds recoverable critical minerals and materials essential and directs the Secretary of Commerce to take action under section 101 of the Defense Production Act.', u);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'strong_defense', false, 'yea_supports', 'Section 1 states that America''s inadequate supply of critical minerals and materials poses an increasing risk to national defense and security, and that reliance on imports threatens supply chain disruptions.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-07-30T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 50465 on 2026-07-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-08-04T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 50465 document record, 91 FR 50465', u, 'Signed July 30, 2026 and published August 4, 2026 at 91 FR 50465. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-08-04T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 16. Presidential Memorandum, 91 FR 50467 - Authorizing Cameron County, Texas, To Own, Operate, and Maintain the Brownsville and Matamoros Bridge in Brownsville, Texas
  u := 'https://www.federalregister.gov/documents/2026/08/04/2026-15860/authorizing-cameron-county-texas-to-own-operate-and-maintain-the-brownsville-and-matamoros-bridge-in';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 50467' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 50467',
       'Authorizing Cameron County, Texas, To Own, Operate, and Maintain the Brownsville and Matamoros Bridge in Brownsville, Texas',
       'Authorizing Cameron County, Texas, To Own, Operate, and Maintain the Brownsville and Matamoros Bridge in Brownsville, Texas',
       'Signed 2026-07-30 and published at 91 FR 50467 on 2026-08-04. Authorizing Cameron County, Texas, To Own, Operate, and Maintain the Brownsville and Matamoros Bridge in Brownsville, Texas',
       NULL, TIMESTAMPTZ '2026-07-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 50467", "frDocumentNumber": "2026-15860"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-07-30T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 50467 on 2026-07-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-08-04T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 50467 document record, 91 FR 50467', u, 'Signed July 30, 2026 and published August 4, 2026 at 91 FR 50467. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-08-04T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 17. Presidential Memorandum, 91 FR 47715 - Presidential Determination on the Proposed Agreement for Cooperation Between the Government of the United States of America and the Government of the Kingdom of Saudi Arabia Concerning Peaceful Uses of Nuclear Energy
  u := 'https://www.federalregister.gov/documents/2026/07/28/2026-15273/presidential-determination-on-the-proposed-agreement-for-cooperation-between-the-government-of-the';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 47715' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 47715',
       'Presidential Determination on the Proposed Agreement for Cooperation Between the Government of the United States of America and the Government of the Kingdom of Saudi Arabia Concerning Peaceful Uses of Nuclear Energy',
       'Presidential Determination on the Proposed Agreement for Cooperation Between the Government of the United States of America and the Government of the Kingdom of Saudi Arabia Concerning Peaceful Uses of Nuclear Energy',
       'Signed 2026-07-16 and published at 91 FR 47715 on 2026-07-28. Presidential Determination on the Proposed Agreement for Cooperation Between the Government of the United States of America and the Government of the Kingdom of Saudi Arabia Concerning Peaceful Uses of Nuclear Energy',
       NULL, TIMESTAMPTZ '2026-07-16T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 47715", "frDocumentNumber": "2026-15273"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-07-16T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 47715 on 2026-07-16. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-07-28T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 47715 document record, 91 FR 47715', u, 'Signed July 16, 2026 and published July 28, 2026 at 91 FR 47715. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-07-28T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 18. Presidential Memorandum, 91 FR 40351 - Presidential Determination Concerning the Department of the Air Force's Rehabilitation and Revitalization of the Joint Base Andrews Golf Course
  u := 'https://www.federalregister.gov/documents/2026/07/01/2026-13408/presidential-determination-concerning-the-department-of-the-air-forces-rehabilitation-and';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 40351' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 40351',
       'Presidential Determination Concerning the Department of the Air Force''s Rehabilitation and Revitalization of the Joint Base Andrews Golf Course',
       'Presidential Determination Concerning the Department of the Air Force''s Rehabilitation and Revitalization of the Joint Base Andrews Golf Course',
       'Signed 2026-06-26 and published at 91 FR 40351 on 2026-07-01. Presidential Determination Concerning the Department of the Air Force''s Rehabilitation and Revitalization of the Joint Base Andrews Golf Course',
       NULL, TIMESTAMPTZ '2026-06-26T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 40351", "frDocumentNumber": "2026-13408"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-06-26T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 40351 on 2026-06-26. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-07-01T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 40351 document record, 91 FR 40351', u, 'Signed June 26, 2026 and published July 1, 2026 at 91 FR 40351. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-07-01T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 19. Presidential Memorandum, 91 FR 41519 - Presidential Determination on Assistance to Venezuela Consistent With the Trafficking Victims Protection Act of 2000
  u := 'https://www.federalregister.gov/documents/2026/07/06/2026-13631/presidential-determination-on-assistance-to-venezuela-consistent-with-the-trafficking-victims';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 41519' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 41519',
       'Presidential Determination on Assistance to Venezuela Consistent With the Trafficking Victims Protection Act of 2000',
       'Presidential Determination on Assistance to Venezuela Consistent With the Trafficking Victims Protection Act of 2000',
       'Signed 2026-06-26 and published at 91 FR 41519 on 2026-07-06. Presidential Determination on Assistance to Venezuela Consistent With the Trafficking Victims Protection Act of 2000',
       NULL, TIMESTAMPTZ '2026-06-26T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 41519", "frDocumentNumber": "2026-13631"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-06-26T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 41519 on 2026-06-26. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-07-06T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 41519 document record, 91 FR 41519', u, 'Signed June 26, 2026 and published July 6, 2026 at 91 FR 41519. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-07-06T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 20. Presidential Memorandum, 91 FR 36745 - Presidential Determination and Delegation of Authority Under Section 708 of the Defense Production Act of 1950, as Amended
  u := 'https://www.federalregister.gov/documents/2026/06/17/2026-12286/presidential-determination-and-delegation-of-authority-under-section-708-of-the-defense-production';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 36745' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 36745',
       'Presidential Determination and Delegation of Authority Under Section 708 of the Defense Production Act of 1950, as Amended',
       'Presidential Determination and Delegation of Authority Under Section 708 of the Defense Production Act of 1950, as Amended',
       'Signed 2026-06-11 and published at 91 FR 36745 on 2026-06-17. Let the Secretary of War approve voluntary agreements among munitions makers to expand production of munitions, missiles and equipment, citing limited capacity and supply chain bottlenecks.',
       NULL, TIMESTAMPTZ '2026-06-11T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 36745", "frDocumentNumber": "2026-12286"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'strong_defense', true, 'yea_supports', 'The determination finds constraints in the munitions industrial base may impair production of munitions, missiles and equipment required for the national defense, and delegates section 708 authority to make voluntary agreements and plans of action.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-06-11T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 36745 on 2026-06-11. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-06-17T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 36745 document record, 91 FR 36745', u, 'Signed June 11, 2026 and published June 17, 2026 at 91 FR 36745. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-06-17T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 21. Proclamation 11033 - Granting Pardon to Stephen E. Buyer
  u := 'https://www.federalregister.gov/documents/2026/06/10/2026-11741/granting-pardon-to-stephen-e-buyer';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 11033' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11033',
       'Granting Pardon to Stephen E. Buyer',
       'Granting Pardon to Stephen E. Buyer',
       'Signed 2026-06-04 and published at 91 FR 35365 on 2026-06-10. Granted a full, complete and unconditional pardon to Stephen E. Buyer, a former member of Congress, a use of the pardon power that cuts against limiting it.',
       NULL, TIMESTAMPTZ '2026-06-04T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation": "11033", "frCitation": "91 FR 35365", "frDocumentNumber": "2026-11741"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pardon_power') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'pardon_power', true, 'yea_opposes', 'The proclamation grants a full, complete, and unconditional pardon to Stephen E. Buyer. pardon_power is about limiting the pardon power; granting this pardon uses that power, so the action works against limiting it and is recorded as opposes.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-06-04T00:00:00Z', u, 'Signed Proclamation 11033 on 2026-06-04. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-06-10T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Proclamation 11033 document record, 91 FR 35365', u, 'Signed June 4, 2026 and published June 10, 2026 at 91 FR 35365. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-06-10T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 22. Presidential Memorandum, 91 FR 31645 - Emergency Presidential Determination on Refugee Admissions for Fiscal Year 2026
  u := 'https://www.federalregister.gov/documents/2026/05/27/2026-10598/emergency-presidential-determination-on-refugee-admissions-for-fiscal-year-2026';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 31645' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 31645',
       'Emergency Presidential Determination on Refugee Admissions for Fiscal Year 2026',
       'Emergency Presidential Determination on Refugee Admissions for Fiscal Year 2026',
       'Signed 2026-05-21 and published at 91 FR 31645 on 2026-05-27. Emergency Presidential Determination on Refugee Admissions for Fiscal Year 2026',
       NULL, TIMESTAMPTZ '2026-05-21T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 31645", "frDocumentNumber": "2026-10598"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-05-21T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 31645 on 2026-05-21. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-05-27T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 31645 document record, 91 FR 31645', u, 'Signed May 21, 2026 and published May 27, 2026 at 91 FR 31645. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-05-27T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 23. Proclamation 11030 - To Implement Certain Provisions in the Consolidated Appropriations Act, 2026, and for Other Purposes
  u := 'https://www.federalregister.gov/documents/2026/05/22/2026-10398/to-implement-certain-provisions-in-the-consolidated-appropriations-act-2026-and-for-other-purposes';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 11030' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 11030',
       'To Implement Certain Provisions in the Consolidated Appropriations Act, 2026, and for Other Purposes',
       'To Implement Certain Provisions in the Consolidated Appropriations Act, 2026, and for Other Purposes',
       'Signed 2026-05-19 and published at 91 FR 30469 on 2026-05-22. To Implement Certain Provisions in the Consolidated Appropriations Act, 2026, and for Other Purposes',
       NULL, TIMESTAMPTZ '2026-05-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation": "11030", "frCitation": "91 FR 30469", "frDocumentNumber": "2026-10398"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-05-19T00:00:00Z', u, 'Signed Proclamation 11030 on 2026-05-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-05-22T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Proclamation 11030 document record, 91 FR 30469', u, 'Signed May 19, 2026 and published May 22, 2026 at 91 FR 30469. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-05-22T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 24. Presidential Memorandum, 91 FR 27177 - Presidential Determination Pursuant to Section 1245(d)(4)(B) and (C) of the National Defense Authorization Act for Fiscal Year 2012
  u := 'https://www.federalregister.gov/documents/2026/05/13/2026-09624/presidential-determination-pursuant-to-section-1245d4b-and-c-of-the-national-defense-authorization';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 27177' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 27177',
       'Presidential Determination Pursuant to Section 1245(d)(4)(B) and (C) of the National Defense Authorization Act for Fiscal Year 2012',
       'Presidential Determination Pursuant to Section 1245(d)(4)(B) and (C) of the National Defense Authorization Act for Fiscal Year 2012',
       'Signed 2026-05-07 and published at 91 FR 27177 on 2026-05-13. Found that oil supplies from countries other than Iran are sufficient to allow a significant cut in purchases of Iranian oil, keeping the basis for sanctions on Iran''s oil sales in place, as earlier determinations also found.',
       NULL, TIMESTAMPTZ '2026-05-07T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 27177", "frDocumentNumber": "2026-09624"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'iran_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'iran_policy', true, 'yea_supports', 'The determination finds, as earlier determinations also found, that there is a sufficient supply of petroleum and petroleum products from countries other than Iran to permit a significant reduction in the volume purchased from Iran. This sustains pressure on Iran''s oil revenue, recorded as advances on iran_policy.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-05-07T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 27177 on 2026-05-07. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-05-13T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 27177 document record, 91 FR 27177', u, 'Signed May 7, 2026 and published May 13, 2026 at 91 FR 27177. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-05-13T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 25. Presidential Memorandum, 91 FR 24333 - Authorizing Bridger Pipeline Expansion LLC To Construct, Connect, Operate, and Maintain Pipeline Facilities at the International Boundary at Phillips County, Montana, Between the United States and Canada
  u := 'https://www.federalregister.gov/documents/2026/05/05/2026-08909/authorizing-bridger-pipeline-expansion-llc-to-construct-connect-operate-and-maintain-pipeline';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 24333' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 24333',
       'Authorizing Bridger Pipeline Expansion LLC To Construct, Connect, Operate, and Maintain Pipeline Facilities at the International Boundary at Phillips County, Montana, Between the United States and Canada',
       'Authorizing Bridger Pipeline Expansion LLC To Construct, Connect, Operate, and Maintain Pipeline Facilities at the International Boundary at Phillips County, Montana, Between the United States and Canada',
       'Signed 2026-04-30 and published at 91 FR 24333 on 2026-05-05. Granted Bridger Pipeline Expansion a permit to build and run a new crude oil pipeline crossing at the Canadian border in Phillips County, Montana.',
       NULL, TIMESTAMPTZ '2026-04-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 24333", "frDocumentNumber": "2026-08909"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'energy_production', true, 'yea_supports', 'The permit grants permission to construct, connect, operate and maintain pipeline border facilities for the transport of crude oil and petroleum products between the United States and Canada.', u);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'permitting_reform', false, 'yea_supports', 'A presidential permit is the federal approval required for cross-border pipeline facilities; granting it allows construction of the new crossing.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-04-30T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 24333 on 2026-04-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-05-05T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 24333 document record, 91 FR 24333', u, 'Signed April 30, 2026 and published May 5, 2026 at 91 FR 24333. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-05-05T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 26. Presidential Memorandum, 91 FR 21925 - Presidential Determination Concerning the Air Force's Jet Fighter Training Operations in Idaho, Oregon, and Nevada
  u := 'https://www.federalregister.gov/documents/2026/04/23/2026-08009/presidential-determination-concerning-the-air-forces-jet-fighter-training-operations-in-idaho-oregon';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 21925' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 21925',
       'Presidential Determination Concerning the Air Force''s Jet Fighter Training Operations in Idaho, Oregon, and Nevada',
       'Presidential Determination Concerning the Air Force''s Jet Fighter Training Operations in Idaho, Oregon, and Nevada',
       'Signed 2026-04-20 and published at 91 FR 21925 on 2026-04-23. Presidential Determination Concerning the Air Force''s Jet Fighter Training Operations in Idaho, Oregon, and Nevada',
       NULL, TIMESTAMPTZ '2026-04-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 21925", "frDocumentNumber": "2026-08009"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-04-20T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 21925 on 2026-04-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-04-23T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 21925 document record, 91 FR 21925', u, 'Signed April 20, 2026 and published April 23, 2026 at 91 FR 21925. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-04-23T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 27. Presidential Memorandum, 91 FR 21927 - Presidential Determination Pursuant to Section 303 of the Defense Production Act of 1950, as Amended, on Coal Supply Chains and Baseload Power Generation Capacity
  u := 'https://www.federalregister.gov/documents/2026/04/23/2026-08010/presidential-determination-pursuant-to-section-303-of-the-defense-production-act-of-1950-as-amended';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 21927' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 21927',
       'Presidential Determination Pursuant to Section 303 of the Defense Production Act of 1950, as Amended, on Coal Supply Chains and Baseload Power Generation Capacity',
       'Presidential Determination Pursuant to Section 303 of the Defense Production Act of 1950, as Amended, on Coal Supply Chains and Baseload Power Generation Capacity',
       'Signed 2026-04-20 and published at 91 FR 21927 on 2026-04-23. Cleared the way for Defense Production Act support for coal supply chains and coal-fired baseload power plants, including mining, transport, stockpiles and plant life extensions.',
       NULL, TIMESTAMPTZ '2026-04-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 21927", "frDocumentNumber": "2026-08010"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'energy_production', true, 'yea_supports', 'The determination finds coal supply chains and coal-fired baseload power essential and that industry cannot provide it in time without Presidential action, allowing support under section 303 of the Defense Production Act.', u);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'strong_defense', false, 'yea_supports', 'The determination frames the capacity as essential to the national defense.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-04-20T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 21927 on 2026-04-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-04-23T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 21927 document record, 91 FR 21927', u, 'Signed April 20, 2026 and published April 23, 2026 at 91 FR 21927. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-04-23T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 28. Presidential Memorandum, 91 FR 21929 - Presidential Determination Pursuant to Section 303 of the Defense Production Act of 1950, as Amended, on Development, Manufacturing, and Deployment of Large- Scale Energy and Energy Related Infrastructure
  u := 'https://www.federalregister.gov/documents/2026/04/23/2026-08011/presidential-determination-pursuant-to-section-303-of-the-defense-production-act-of-1950-as-amended';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 21929' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 21929',
       'Presidential Determination Pursuant to Section 303 of the Defense Production Act of 1950, as Amended, on Development, Manufacturing, and Deployment of Large- Scale Energy and Energy Related Infrastructure',
       'Presidential Determination Pursuant to Section 303 of the Defense Production Act of 1950, as Amended, on Development, Manufacturing, and Deployment of Large- Scale Energy and Energy Related Infrastructure',
       'Signed 2026-04-20 and published at 91 FR 21929 on 2026-04-23. Cleared the way for Defense Production Act support for developing, manufacturing and deploying large-scale energy and energy-related infrastructure.',
       NULL, TIMESTAMPTZ '2026-04-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 21929", "frDocumentNumber": "2026-08011"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'energy_production', true, 'yea_supports', 'The determination finds large-scale energy infrastructure essential and that industry cannot provide it in time without Presidential action, allowing support under section 303 of the Defense Production Act.', u);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'strong_defense', false, 'yea_supports', 'The determination frames the capacity as essential to the national defense.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-04-20T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 21929 on 2026-04-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-04-23T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 21929 document record, 91 FR 21929', u, 'Signed April 20, 2026 and published April 23, 2026 at 91 FR 21929. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-04-23T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 29. Presidential Memorandum, 91 FR 21933 - Presidential Determination Pursuant to Section 303 of the Defense Production Act of 1950, as Amended, on Domestic Petroleum Production, Refining, and Logistics Capacity
  u := 'https://www.federalregister.gov/documents/2026/04/23/2026-08016/presidential-determination-pursuant-to-section-303-of-the-defense-production-act-of-1950-as-amended';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 21933' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 21933',
       'Presidential Determination Pursuant to Section 303 of the Defense Production Act of 1950, as Amended, on Domestic Petroleum Production, Refining, and Logistics Capacity',
       'Presidential Determination Pursuant to Section 303 of the Defense Production Act of 1950, as Amended, on Domestic Petroleum Production, Refining, and Logistics Capacity',
       'Signed 2026-04-20 and published at 91 FR 21933 on 2026-04-23. Cleared the way for Defense Production Act support to expand domestic oil production, refining and pipelines, storage and terminals, building on the January 2025 national energy emergency declared in Executive Order 14156.',
       NULL, TIMESTAMPTZ '2026-04-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 21933", "frDocumentNumber": "2026-08016"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'energy_production', true, 'yea_supports', 'The determination finds domestic oil production, refining and logistics essential and that industry cannot provide it in time without Presidential action, allowing support under section 303 of the Defense Production Act.', u);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'strong_defense', false, 'yea_supports', 'The determination frames the capacity as essential to the national defense.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-04-20T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 21933 on 2026-04-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-04-23T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 21933 document record, 91 FR 21933', u, 'Signed April 20, 2026 and published April 23, 2026 at 91 FR 21933. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-04-23T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 30. Presidential Memorandum, 91 FR 21935 - Presidential Determination Pursuant to Section 303 of the Defense Production Act of 1950, as Amended, on Natural Gas Transmission, Processing, Storage, and Liquefied Natural Gas Capacity
  u := 'https://www.federalregister.gov/documents/2026/04/23/2026-08017/presidential-determination-pursuant-to-section-303-of-the-defense-production-act-of-1950-as-amended';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 21935' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 21935',
       'Presidential Determination Pursuant to Section 303 of the Defense Production Act of 1950, as Amended, on Natural Gas Transmission, Processing, Storage, and Liquefied Natural Gas Capacity',
       'Presidential Determination Pursuant to Section 303 of the Defense Production Act of 1950, as Amended, on Natural Gas Transmission, Processing, Storage, and Liquefied Natural Gas Capacity',
       'Signed 2026-04-20 and published at 91 FR 21935 on 2026-04-23. Cleared the way for Defense Production Act support for natural gas pipelines, processing, storage and LNG export capacity.',
       NULL, TIMESTAMPTZ '2026-04-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 21935", "frDocumentNumber": "2026-08017"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'energy_production', true, 'yea_supports', 'The determination finds natural gas and LNG capacity essential and that industry cannot provide it in time without Presidential action, allowing support under section 303 of the Defense Production Act.', u);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'strong_defense', false, 'yea_supports', 'The determination frames the capacity as essential to the national defense.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-04-20T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 21935 on 2026-04-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-04-23T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 21935 document record, 91 FR 21935', u, 'Signed April 20, 2026 and published April 23, 2026 at 91 FR 21935. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-04-23T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 31. Presidential Memorandum, 91 FR 21931 - Presidential Determination Pursuant to Section 303 of the Defense Production Act of 1950, as Amended, on Grid Infrastructure, Equipment, and Supply Chain Capacity
  u := 'https://www.federalregister.gov/documents/2026/04/23/2026-08013/presidential-determination-pursuant-to-section-303-of-the-defense-production-act-of-1950-as-amended';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 21931' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 21931',
       'Presidential Determination Pursuant to Section 303 of the Defense Production Act of 1950, as Amended, on Grid Infrastructure, Equipment, and Supply Chain Capacity',
       'Presidential Determination Pursuant to Section 303 of the Defense Production Act of 1950, as Amended, on Grid Infrastructure, Equipment, and Supply Chain Capacity',
       'Signed 2026-04-20 and published at 91 FR 21931 on 2026-04-23. Cleared the way for Defense Production Act support for building electric grid infrastructure and its supply chains, including transformers, transmission lines and substations.',
       NULL, TIMESTAMPTZ '2026-04-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 21931", "frDocumentNumber": "2026-08013"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'energy_production', true, 'yea_supports', 'The determination finds grid infrastructure and its upstream supply chains essential and limited, allowing support under section 303 of the Defense Production Act.', u);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'grid_reliability') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'grid_reliability', false, 'yea_supports', 'The determination states that America''s aging and constrained electric grid infrastructure poses an increasing threat, and that capacity to produce transformers, high-voltage transmission components and substations is dangerously limited.', u);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'strong_defense', false, 'yea_supports', 'The determination states that America''s aging and constrained electric grid infrastructure poses an increasing threat to national defense.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-04-20T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 21931 on 2026-04-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-04-23T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 21931 document record, 91 FR 21931', u, 'Signed April 20, 2026 and published April 23, 2026 at 91 FR 21931. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-04-23T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 32. Presidential Memorandum, 91 FR 21209 - Authorizing Bakken Pipeline Company LP To Construct, Connect, Operate, and Maintain Pipeline Facilities at Burke County, North Dakota, at the International Boundary Between the United States and Canada
  u := 'https://www.federalregister.gov/documents/2026/04/20/2026-07716/authorizing-bakken-pipeline-company-lp-to-construct-connect-operate-and-maintain-pipeline-facilities';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 21209' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 21209',
       'Authorizing Bakken Pipeline Company LP To Construct, Connect, Operate, and Maintain Pipeline Facilities at Burke County, North Dakota, at the International Boundary Between the United States and Canada',
       'Authorizing Bakken Pipeline Company LP To Construct, Connect, Operate, and Maintain Pipeline Facilities at Burke County, North Dakota, at the International Boundary Between the United States and Canada',
       'Signed 2026-04-15 and published at 91 FR 21209 on 2026-04-20. Granted Bakken Pipeline Company a permit to build and run a new crude oil pipeline crossing at the Canadian border near Portal, North Dakota.',
       NULL, TIMESTAMPTZ '2026-04-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 21209", "frDocumentNumber": "2026-07716"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'energy_production') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'energy_production', true, 'yea_supports', 'The permit grants permission to construct, connect, operate and maintain pipeline border facilities for the transport of crude oil and petroleum products between the United States and Canada.', u);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'permitting_reform') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'permitting_reform', false, 'yea_supports', 'A presidential permit is the federal approval required for cross-border pipeline facilities; granting it allows construction of the new crossing.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-04-15T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 21209 on 2026-04-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-04-20T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 21209 document record, 91 FR 21209', u, 'Signed April 15, 2026 and published April 20, 2026 at 91 FR 21209. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-04-20T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 33. Presidential Memorandum, 91 FR 21213 - Authorizing Bakken Pipeline Company LP To Operate and Maintain Existing Pipeline Facilities at Burke County, North Dakota, at the International Boundary Between the United States and Canada
  u := 'https://www.federalregister.gov/documents/2026/04/20/2026-07717/authorizing-bakken-pipeline-company-lp-to-operate-and-maintain-existing-pipeline-facilities-at-burke';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 21213' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 21213',
       'Authorizing Bakken Pipeline Company LP To Operate and Maintain Existing Pipeline Facilities at Burke County, North Dakota, at the International Boundary Between the United States and Canada',
       'Authorizing Bakken Pipeline Company LP To Operate and Maintain Existing Pipeline Facilities at Burke County, North Dakota, at the International Boundary Between the United States and Canada',
       'Signed 2026-04-15 and published at 91 FR 21213 on 2026-04-20. Authorizing Bakken Pipeline Company LP To Operate and Maintain Existing Pipeline Facilities at Burke County, North Dakota, at the International Boundary Between the United States and Canada',
       NULL, TIMESTAMPTZ '2026-04-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 21213", "frDocumentNumber": "2026-07717"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-04-15T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 21213 on 2026-04-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-04-20T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 21213 document record, 91 FR 21213', u, 'Signed April 15, 2026 and published April 20, 2026 at 91 FR 21213. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-04-20T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 34. Presidential Memorandum, 91 FR 21217 - Authorizing Enbridge Energy Company, Inc. To Operate and Maintain Existing Pipeline Facilities at St. Clair County, Michigan, at the International Boundary Between the United States and Canada
  u := 'https://www.federalregister.gov/documents/2026/04/20/2026-07718/authorizing-enbridge-energy-company-inc-to-operate-and-maintain-existing-pipeline-facilities-at-st';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 21217' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 21217',
       'Authorizing Enbridge Energy Company, Inc. To Operate and Maintain Existing Pipeline Facilities at St. Clair County, Michigan, at the International Boundary Between the United States and Canada',
       'Authorizing Enbridge Energy Company, Inc. To Operate and Maintain Existing Pipeline Facilities at St. Clair County, Michigan, at the International Boundary Between the United States and Canada',
       'Signed 2026-04-15 and published at 91 FR 21217 on 2026-04-20. Authorizing Enbridge Energy Company, Inc. To Operate and Maintain Existing Pipeline Facilities at St. Clair County, Michigan, at the International Boundary Between the United States and Canada',
       NULL, TIMESTAMPTZ '2026-04-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 21217", "frDocumentNumber": "2026-07718"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-04-15T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 21217 on 2026-04-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-04-20T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 21217 document record, 91 FR 21217', u, 'Signed April 15, 2026 and published April 20, 2026 at 91 FR 21217. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-04-20T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 35. Presidential Memorandum, 91 FR 21221 - Authorizing Enbridge Energy, Limited Partnership To Operate and Maintain Existing Pipeline Facilities at Pembina County, North Dakota, at the International Boundary Between the United States and Canada
  u := 'https://www.federalregister.gov/documents/2026/04/20/2026-07719/authorizing-enbridge-energy-limited-partnership-to-operate-and-maintain-existing-pipeline-facilities';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 21221' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 21221',
       'Authorizing Enbridge Energy, Limited Partnership To Operate and Maintain Existing Pipeline Facilities at Pembina County, North Dakota, at the International Boundary Between the United States and Canada',
       'Authorizing Enbridge Energy, Limited Partnership To Operate and Maintain Existing Pipeline Facilities at Pembina County, North Dakota, at the International Boundary Between the United States and Canada',
       'Signed 2026-04-15 and published at 91 FR 21221 on 2026-04-20. Authorizing Enbridge Energy, Limited Partnership To Operate and Maintain Existing Pipeline Facilities at Pembina County, North Dakota, at the International Boundary Between the United States and Canada',
       NULL, TIMESTAMPTZ '2026-04-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 21221", "frDocumentNumber": "2026-07719"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-04-15T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 21221 on 2026-04-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-04-20T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 21221 document record, 91 FR 21221', u, 'Signed April 15, 2026 and published April 20, 2026 at 91 FR 21221. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-04-20T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 36. Presidential Memorandum, 91 FR 21225 - Authorizing Enbridge Energy, Limited Partnership To Operate and Maintain Existing Pipeline Facilities at Pembina County, North Dakota, at the International Boundary Between the United States and Canada
  u := 'https://www.federalregister.gov/documents/2026/04/20/2026-07724/authorizing-enbridge-energy-limited-partnership-to-operate-and-maintain-existing-pipeline-facilities';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 21225' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 21225',
       'Authorizing Enbridge Energy, Limited Partnership To Operate and Maintain Existing Pipeline Facilities at Pembina County, North Dakota, at the International Boundary Between the United States and Canada',
       'Authorizing Enbridge Energy, Limited Partnership To Operate and Maintain Existing Pipeline Facilities at Pembina County, North Dakota, at the International Boundary Between the United States and Canada',
       'Signed 2026-04-15 and published at 91 FR 21225 on 2026-04-20. Authorizing Enbridge Energy, Limited Partnership To Operate and Maintain Existing Pipeline Facilities at Pembina County, North Dakota, at the International Boundary Between the United States and Canada',
       NULL, TIMESTAMPTZ '2026-04-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 21225", "frDocumentNumber": "2026-07724"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-04-15T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 21225 on 2026-04-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-04-20T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 21225 document record, 91 FR 21225', u, 'Signed April 15, 2026 and published April 20, 2026 at 91 FR 21225. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-04-20T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 37. Presidential Memorandum, 91 FR 21229 - Authorizing Enbridge Energy, Limited Partnership To Operate and Maintain Existing Pipeline Facilities at Pembina County, North Dakota, at the International Boundary Between the United States and Canada
  u := 'https://www.federalregister.gov/documents/2026/04/20/2026-07725/authorizing-enbridge-energy-limited-partnership-to-operate-and-maintain-existing-pipeline-facilities';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 21229' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 21229',
       'Authorizing Enbridge Energy, Limited Partnership To Operate and Maintain Existing Pipeline Facilities at Pembina County, North Dakota, at the International Boundary Between the United States and Canada',
       'Authorizing Enbridge Energy, Limited Partnership To Operate and Maintain Existing Pipeline Facilities at Pembina County, North Dakota, at the International Boundary Between the United States and Canada',
       'Signed 2026-04-15 and published at 91 FR 21229 on 2026-04-20. Authorizing Enbridge Energy, Limited Partnership To Operate and Maintain Existing Pipeline Facilities at Pembina County, North Dakota, at the International Boundary Between the United States and Canada',
       NULL, TIMESTAMPTZ '2026-04-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 21229", "frDocumentNumber": "2026-07725"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-04-15T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 21229 on 2026-04-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-04-20T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 21229 document record, 91 FR 21229', u, 'Signed April 15, 2026 and published April 20, 2026 at 91 FR 21229. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-04-20T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 38. Presidential Memorandum, 91 FR 21233 - Authorizing Enbridge Energy, Limited Partnership To Operate and Maintain Three Existing Pipeline Facilities at Pembina County, North Dakota, at the International Boundary Between the United States and Canada
  u := 'https://www.federalregister.gov/documents/2026/04/20/2026-07729/authorizing-enbridge-energy-limited-partnership-to-operate-and-maintain-three-existing-pipeline';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 21233' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 21233',
       'Authorizing Enbridge Energy, Limited Partnership To Operate and Maintain Three Existing Pipeline Facilities at Pembina County, North Dakota, at the International Boundary Between the United States and Canada',
       'Authorizing Enbridge Energy, Limited Partnership To Operate and Maintain Three Existing Pipeline Facilities at Pembina County, North Dakota, at the International Boundary Between the United States and Canada',
       'Signed 2026-04-15 and published at 91 FR 21233 on 2026-04-20. Authorizing Enbridge Energy, Limited Partnership To Operate and Maintain Three Existing Pipeline Facilities at Pembina County, North Dakota, at the International Boundary Between the United States and Canada',
       NULL, TIMESTAMPTZ '2026-04-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 21233", "frDocumentNumber": "2026-07729"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-04-15T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 21233 on 2026-04-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-04-20T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 21233 document record, 91 FR 21233', u, 'Signed April 15, 2026 and published April 20, 2026 at 91 FR 21233. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-04-20T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 39. Presidential Memorandum, 91 FR 21237 - Authorizing Enbridge Energy, Limited Partnership To Operate and Maintain Existing Pipeline Facilities at St. Clair County, Michigan, at the International Boundary Between the United States and Canada
  u := 'https://www.federalregister.gov/documents/2026/04/20/2026-07730/authorizing-enbridge-energy-limited-partnership-to-operate-and-maintain-existing-pipeline-facilities';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 91 FR 21237' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 91 FR 21237',
       'Authorizing Enbridge Energy, Limited Partnership To Operate and Maintain Existing Pipeline Facilities at St. Clair County, Michigan, at the International Boundary Between the United States and Canada',
       'Authorizing Enbridge Energy, Limited Partnership To Operate and Maintain Existing Pipeline Facilities at St. Clair County, Michigan, at the International Boundary Between the United States and Canada',
       'Signed 2026-04-15 and published at 91 FR 21237 on 2026-04-20. Authorizing Enbridge Energy, Limited Partnership To Operate and Maintain Existing Pipeline Facilities at St. Clair County, Michigan, at the International Boundary Between the United States and Canada',
       NULL, TIMESTAMPTZ '2026-04-15T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "91 FR 21237", "frDocumentNumber": "2026-07730"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2026-04-15T00:00:00Z', u, 'Signed Presidential Memorandum, 91 FR 21237 on 2026-04-15. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2026-04-20T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 91 FR 21237 document record, 91 FR 21237', u, 'Signed April 15, 2026 and published April 20, 2026 at 91 FR 21237. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2026-04-20T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

END $$;
