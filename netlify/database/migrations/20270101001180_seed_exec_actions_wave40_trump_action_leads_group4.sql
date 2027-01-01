-- -----------------------------------------------------------------------------
-- Executive Enactment Record - wave 40: Trump action leads, batch 1, group 4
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
  -- 1. Presidential Memorandum, 85 FR 45749 - Delegation of Authority Under the Better Utilization of Investments Leading to Development Act of 2018
  u := 'https://www.federalregister.gov/documents/2020/07/29/2020-16601/delegation-of-authority-under-the-better-utilization-of-investments-leading-to-development-act-of';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 45749' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 45749',
       'Delegation of Authority Under the Better Utilization of Investments Leading to Development Act of 2018',
       'Delegation of Authority Under the Better Utilization of Investments Leading to Development Act of 2018',
       'Signed 2020-07-07 and published at 85 FR 45749 on 2020-07-29. Delegation of Authority Under the Better Utilization of Investments Leading to Development Act of 2018',
       NULL, TIMESTAMPTZ '2020-07-07T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 45749", "frDocumentNumber": "2020-16601"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-07-07T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 45749 on 2020-07-07. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-07-29T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 45749 document record, 85 FR 45749', u, 'Signed July 7, 2020 and published July 29, 2020 at 85 FR 45749. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-07-29T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 2. Presidential Memorandum, 85 FR 38747 - Presidential Determination Pursuant to Section 303 of the Defense Production Act of 1950, as Amended
  u := 'https://www.federalregister.gov/documents/2020/06/29/2020-14090/presidential-determination-pursuant-to-section-303-of-the-defense-production-act-of-1950-as-amended';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 38747' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 38747',
       'Presidential Determination Pursuant to Section 303 of the Defense Production Act of 1950, as Amended',
       'Presidential Determination Pursuant to Section 303 of the Defense Production Act of 1950, as Amended',
       'Signed 2020-06-24 and published at 85 FR 38747 on 2020-06-29. Cleared the way for Defense Production Act support to expand domestic production of ultra-high and high temperature composites used in hypersonic, strategic missile and space launch systems.',
       NULL, TIMESTAMPTZ '2020-06-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 38747", "frDocumentNumber": "2020-14090"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'strong_defense', true, 'yea_supports', 'The determination finds the industrial base production capability for ultra-high and high temperature composites for hypersonic, strategic missile, and space launch systems essential to the national defense.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-06-24T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 38747 on 2020-06-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-06-29T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 38747 document record, 85 FR 38747', u, 'Signed June 24, 2020 and published June 29, 2020 at 85 FR 38747. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-06-29T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 3. Presidential Memorandum, 85 FR 36995 - Presidential Determination Pursuant to Section 1245(d)(4)(B) and (C) of the National Defense Authorization Act for Fiscal Year 2012
  u := 'https://www.federalregister.gov/documents/2020/06/19/2020-13389/presidential-determination-pursuant-to-section-1245d4b-and-c-of-the-national-defense-authorization';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 36995' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 36995',
       'Presidential Determination Pursuant to Section 1245(d)(4)(B) and (C) of the National Defense Authorization Act for Fiscal Year 2012',
       'Presidential Determination Pursuant to Section 1245(d)(4)(B) and (C) of the National Defense Authorization Act for Fiscal Year 2012',
       'Signed 2020-06-05 and published at 85 FR 36995 on 2020-06-19. Found that oil supplies from countries other than Iran are sufficient to allow a significant cut in purchases of Iranian oil, keeping the basis for sanctions on Iran''s oil sales in place, as earlier determinations also found.',
       NULL, TIMESTAMPTZ '2020-06-05T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 36995", "frDocumentNumber": "2020-13389"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'iran_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'iran_policy', true, 'yea_supports', 'The determination finds, as earlier determinations also found, that there is a sufficient supply of petroleum and petroleum products from countries other than Iran to permit a significant reduction in the volume purchased from Iran. This sustains pressure on Iran''s oil revenue, recorded as advances on iran_policy.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-06-05T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 36995 on 2020-06-05. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-06-19T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 36995 document record, 85 FR 36995', u, 'Signed June 5, 2020 and published June 19, 2020 at 85 FR 36995. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-06-19T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 4. Presidential Memorandum, 85 FR 34955 - Providing Continued Federal Support for Governors' Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery
  u := 'https://www.federalregister.gov/documents/2020/06/05/2020-12431/providing-continued-federal-support-for-governors-use-of-the-national-guard-to-respond-to-covid-19';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 34955' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 34955',
       'Providing Continued Federal Support for Governors'' Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Providing Continued Federal Support for Governors'' Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Signed 2020-06-02 and published at 85 FR 34955 on 2020-06-05. Continued federal funding for National Guard forces that governors activated to respond to COVID-19, so states kept federal help paying for Guard emergency work.',
       NULL, TIMESTAMPTZ '2020-06-02T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 34955", "frDocumentNumber": "2020-12431"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'pandemic_preparedness', true, 'yea_supports', 'The memorandum provides continued federal support under the Stafford Act for governors'' use of National Guard forces to respond to COVID-19.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-06-02T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 34955 on 2020-06-02. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-06-05T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 34955 document record, 85 FR 34955', u, 'Signed June 2, 2020 and published June 5, 2020 at 85 FR 34955. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-06-05T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 5. Presidential Memorandum, 85 FR 31665 - Providing Continued Federal Support for Governors' Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery
  u := 'https://www.federalregister.gov/documents/2020/05/26/2020-11427/providing-continued-federal-support-for-governors-use-of-the-national-guard-to-respond-to-covid-19';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 31665' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 31665',
       'Providing Continued Federal Support for Governors'' Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Providing Continued Federal Support for Governors'' Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Signed 2020-05-20 and published at 85 FR 31665 on 2020-05-26. Continued federal funding for National Guard forces that governors activated to respond to COVID-19, so states kept federal help paying for Guard emergency work.',
       NULL, TIMESTAMPTZ '2020-05-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 31665", "frDocumentNumber": "2020-11427"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'pandemic_preparedness', true, 'yea_supports', 'The memorandum provides continued federal support under the Stafford Act for governors'' use of National Guard forces to respond to COVID-19.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-05-20T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 31665 on 2020-05-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-05-26T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 31665 document record, 85 FR 31665', u, 'Signed May 20, 2020 and published May 26, 2020 at 85 FR 31665. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-05-26T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 6. Presidential Memorandum, 85 FR 29591 - Delegation of Functions and Authorities Under Section 1260J of the National Defense Authorization Act for Fiscal Year 2020
  u := 'https://www.federalregister.gov/documents/2020/05/18/2020-10749/delegation-of-functions-and-authorities-under-section-1260j-of-the-national-defense-authorization';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 29591' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 29591',
       'Delegation of Functions and Authorities Under Section 1260J of the National Defense Authorization Act for Fiscal Year 2020',
       'Delegation of Functions and Authorities Under Section 1260J of the National Defense Authorization Act for Fiscal Year 2020',
       'Signed 2020-05-12 and published at 85 FR 29591 on 2020-05-18. Delegation of Functions and Authorities Under Section 1260J of the National Defense Authorization Act for Fiscal Year 2020',
       NULL, TIMESTAMPTZ '2020-05-12T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 29591", "frDocumentNumber": "2020-10749"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-05-12T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 29591 on 2020-05-12. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-05-18T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 29591 document record, 85 FR 29591', u, 'Signed May 12, 2020 and published May 18, 2020 at 85 FR 29591. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-05-18T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 7. Presidential Memorandum, 85 FR 28839 - Providing Continued Federal Support for Governors' Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery
  u := 'https://www.federalregister.gov/documents/2020/05/13/2020-10437/providing-continued-federal-support-for-governors-use-of-the-national-guard-to-respond-to-covid-19';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 28839' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 28839',
       'Providing Continued Federal Support for Governors'' Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Providing Continued Federal Support for Governors'' Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Signed 2020-05-08 and published at 85 FR 28839 on 2020-05-13. Continued federal funding for National Guard forces that governors activated to respond to COVID-19, so states kept federal help paying for Guard emergency work.',
       NULL, TIMESTAMPTZ '2020-05-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 28839", "frDocumentNumber": "2020-10437"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'pandemic_preparedness', true, 'yea_supports', 'The memorandum provides continued federal support under the Stafford Act for governors'' use of National Guard forces to respond to COVID-19.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-05-08T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 28839 on 2020-05-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-05-13T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 28839 document record, 85 FR 28839', u, 'Signed May 8, 2020 and published May 13, 2020 at 85 FR 28839. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-05-13T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 8. Presidential Memorandum, 85 FR 26317 - Providing Continued Federal Support for Governors' Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery
  u := 'https://www.federalregister.gov/documents/2020/05/01/2020-09540/providing-continued-federal-support-for-governors-use-of-the-national-guard-to-respond-to-covid-19';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 26317' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 26317',
       'Providing Continued Federal Support for Governors'' Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Providing Continued Federal Support for Governors'' Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Signed 2020-04-28 and published at 85 FR 26317 on 2020-05-01. Continued federal funding for National Guard forces that governors activated to respond to COVID-19, so states kept federal help paying for Guard emergency work.',
       NULL, TIMESTAMPTZ '2020-04-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 26317", "frDocumentNumber": "2020-09540"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'pandemic_preparedness', true, 'yea_supports', 'The memorandum provides continued federal support under the Stafford Act for governors'' use of National Guard forces to respond to COVID-19.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-04-28T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 26317 on 2020-04-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-05-01T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 26317 document record, 85 FR 26317', u, 'Signed April 28, 2020 and published May 1, 2020 at 85 FR 26317. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-05-01T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 9. Presidential Memorandum, 85 FR 23203 - Providing Continued Federal Support for Governors' Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery
  u := 'https://www.federalregister.gov/documents/2020/04/24/2020-08958/providing-continued-federal-support-for-governors-use-of-the-national-guard-to-respond-to-covid-19';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 23203' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 23203',
       'Providing Continued Federal Support for Governors'' Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Providing Continued Federal Support for Governors'' Use of the National Guard To Respond to COVID-19 and To Facilitate Economic Recovery',
       'Signed 2020-04-20 and published at 85 FR 23203 on 2020-04-24. Continued federal funding for National Guard forces that governors activated to respond to COVID-19, so states kept federal help paying for Guard emergency work.',
       NULL, TIMESTAMPTZ '2020-04-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 23203", "frDocumentNumber": "2020-08958"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'pandemic_preparedness', true, 'yea_supports', 'The memorandum provides continued federal support under the Stafford Act for governors'' use of National Guard forces to respond to COVID-19.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-04-20T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 23203 on 2020-04-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-04-24T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 23203 document record, 85 FR 23203', u, 'Signed April 20, 2020 and published April 24, 2020 at 85 FR 23203. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-04-24T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 10. Presidential Memorandum, 85 FR 35797 - Delegation of Authorities Under the National Defense Authorization Act for Fiscal Year 2020 and the Eastern Mediterranean Security and Energy Partnership Act of 2019
  u := 'https://www.federalregister.gov/documents/2020/06/12/2020-12859/delegation-of-authorities-under-the-national-defense-authorization-act-for-fiscal-year-2020-and-the';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 35797' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 35797',
       'Delegation of Authorities Under the National Defense Authorization Act for Fiscal Year 2020 and the Eastern Mediterranean Security and Energy Partnership Act of 2019',
       'Delegation of Authorities Under the National Defense Authorization Act for Fiscal Year 2020 and the Eastern Mediterranean Security and Energy Partnership Act of 2019',
       'Signed 2020-04-14 and published at 85 FR 35797 on 2020-06-12. Delegation of Authorities Under the National Defense Authorization Act for Fiscal Year 2020 and the Eastern Mediterranean Security and Energy Partnership Act of 2019',
       NULL, TIMESTAMPTZ '2020-04-14T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 35797", "frDocumentNumber": "2020-12859"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-04-14T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 35797 on 2020-04-14. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-06-12T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 35797 document record, 85 FR 35797', u, 'Signed April 14, 2020 and published June 12, 2020 at 85 FR 35797. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-06-12T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 11. Presidential Memorandum, 85 FR 21737 - Providing Federal Support for Governors' Use of the National Guard To Respond to COVID-19
  u := 'https://www.federalregister.gov/documents/2020/04/17/2020-08397/providing-federal-support-for-governors-use-of-the-national-guard-to-respond-to-covid-19';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 21737' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 21737',
       'Providing Federal Support for Governors'' Use of the National Guard To Respond to COVID-19',
       'Providing Federal Support for Governors'' Use of the National Guard To Respond to COVID-19',
       'Signed 2020-04-13 and published at 85 FR 21737 on 2020-04-17. Continued federal funding for National Guard forces that governors activated to respond to COVID-19, so states kept federal help paying for Guard emergency work.',
       NULL, TIMESTAMPTZ '2020-04-13T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 21737", "frDocumentNumber": "2020-08397"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'pandemic_preparedness', true, 'yea_supports', 'The memorandum provides continued federal support under the Stafford Act for governors'' use of National Guard forces to respond to COVID-19.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-04-13T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 21737 on 2020-04-13. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-04-17T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 21737 document record, 85 FR 21737', u, 'Signed April 13, 2020 and published April 17, 2020 at 85 FR 21737. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-04-17T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 12. Presidential Memorandum, 85 FR 21735 - Authorizing the Exercise of Authority Under Public Law 85-804
  u := 'https://www.federalregister.gov/documents/2020/04/17/2020-08394/authorizing-the-exercise-of-authority-under-public-law-85-804';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 21735' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 21735',
       'Authorizing the Exercise of Authority Under Public Law 85-804',
       'Authorizing the Exercise of Authority Under Public Law 85-804',
       'Signed 2020-04-10 and published at 85 FR 21735 on 2020-04-17. Authorized agencies to use emergency contracting powers under Public Law 85-804 to speed up contracts for the COVID-19 response, after the March 2020 national emergency declaration.',
       NULL, TIMESTAMPTZ '2020-04-10T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 21735", "frDocumentNumber": "2020-08394"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'pandemic_preparedness', true, 'yea_supports', 'The memorandum authorizes the exercise of authority under Public Law 85-804 in connection with the national emergency declared on March 13, 2020, over the COVID-19 outbreak.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-04-10T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 21735 on 2020-04-10. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-04-17T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 21735 document record, 85 FR 21735', u, 'Signed April 10, 2020 and published April 17, 2020 at 85 FR 21735. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-04-17T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 13. Presidential Memorandum, 85 FR 20383 - Providing Federal Support for Governors' Use of the National Guard To Respond to COVID-19
  u := 'https://www.federalregister.gov/documents/2020/04/10/2020-07801/providing-federal-support-for-governors-use-of-the-national-guard-to-respond-to-covid-19';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 20383' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 20383',
       'Providing Federal Support for Governors'' Use of the National Guard To Respond to COVID-19',
       'Providing Federal Support for Governors'' Use of the National Guard To Respond to COVID-19',
       'Signed 2020-04-07 and published at 85 FR 20383 on 2020-04-10. Continued federal funding for National Guard forces that governors activated to respond to COVID-19, so states kept federal help paying for Guard emergency work.',
       NULL, TIMESTAMPTZ '2020-04-07T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 20383", "frDocumentNumber": "2020-07801"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'pandemic_preparedness', true, 'yea_supports', 'The memorandum provides continued federal support under the Stafford Act for governors'' use of National Guard forces to respond to COVID-19.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-04-07T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 20383 on 2020-04-07. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-04-10T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 20383 document record, 85 FR 20383', u, 'Signed April 7, 2020 and published April 10, 2020 at 85 FR 20383. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-04-10T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 14. Presidential Memorandum, 85 FR 19637 - Providing an Order of Succession Within the Pension Benefit Guaranty Corporation
  u := 'https://www.federalregister.gov/documents/2020/04/07/2020-07452/providing-an-order-of-succession-within-the-pension-benefit-guaranty-corporation';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 19637' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 19637',
       'Providing an Order of Succession Within the Pension Benefit Guaranty Corporation',
       'Providing an Order of Succession Within the Pension Benefit Guaranty Corporation',
       'Signed 2020-04-02 and published at 85 FR 19637 on 2020-04-07. Providing an Order of Succession Within the Pension Benefit Guaranty Corporation',
       NULL, TIMESTAMPTZ '2020-04-02T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 19637", "frDocumentNumber": "2020-07452"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-04-02T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 19637 on 2020-04-02. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-04-07T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 19637 document record, 85 FR 19637', u, 'Signed April 2, 2020 and published April 7, 2020 at 85 FR 19637. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-04-07T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 15. Presidential Memorandum, 85 FR 19639 - Providing Federal Support for Governors' Use of the National Guard To Respond to COVID-19
  u := 'https://www.federalregister.gov/documents/2020/04/07/2020-07453/providing-federal-support-for-governors-use-of-the-national-guard-to-respond-to-covid-19';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 19639' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 19639',
       'Providing Federal Support for Governors'' Use of the National Guard To Respond to COVID-19',
       'Providing Federal Support for Governors'' Use of the National Guard To Respond to COVID-19',
       'Signed 2020-04-02 and published at 85 FR 19639 on 2020-04-07. Continued federal funding for National Guard forces that governors activated to respond to COVID-19, so states kept federal help paying for Guard emergency work.',
       NULL, TIMESTAMPTZ '2020-04-02T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 19639", "frDocumentNumber": "2020-07453"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'pandemic_preparedness', true, 'yea_supports', 'The memorandum provides continued federal support under the Stafford Act for governors'' use of National Guard forces to respond to COVID-19.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-04-02T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 19639 on 2020-04-02. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-04-07T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 19639 document record, 85 FR 19639', u, 'Signed April 2, 2020 and published April 7, 2020 at 85 FR 19639. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-04-07T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 16. Presidential Memorandum, 85 FR 22343 - Delegation of Certain Functions and Authorities Under the National Defense Authorization Act for Fiscal Year 2020
  u := 'https://www.federalregister.gov/documents/2020/04/22/2020-08643/delegation-of-certain-functions-and-authorities-under-the-national-defense-authorization-act-for';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 22343' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 22343',
       'Delegation of Certain Functions and Authorities Under the National Defense Authorization Act for Fiscal Year 2020',
       'Delegation of Certain Functions and Authorities Under the National Defense Authorization Act for Fiscal Year 2020',
       'Signed 2020-03-31 and published at 85 FR 22343 on 2020-04-22. Delegation of Certain Functions and Authorities Under the National Defense Authorization Act for Fiscal Year 2020',
       NULL, TIMESTAMPTZ '2020-03-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 22343", "frDocumentNumber": "2020-08643"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-03-31T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 22343 on 2020-03-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-04-22T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 22343 document record, 85 FR 22343', u, 'Signed March 31, 2020 and published April 22, 2020 at 85 FR 22343. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-04-22T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 17. Presidential Memorandum, 85 FR 18411 - Providing Federal Support for Governors' Use of the National Guard To Respond to COVID-19
  u := 'https://www.federalregister.gov/documents/2020/04/01/2020-06989/providing-federal-support-for-governors-use-of-the-national-guard-to-respond-to-covid-19';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 18411' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 18411',
       'Providing Federal Support for Governors'' Use of the National Guard To Respond to COVID-19',
       'Providing Federal Support for Governors'' Use of the National Guard To Respond to COVID-19',
       'Signed 2020-03-30 and published at 85 FR 18411 on 2020-04-01. Continued federal funding for National Guard forces that governors activated to respond to COVID-19, so states kept federal help paying for Guard emergency work.',
       NULL, TIMESTAMPTZ '2020-03-30T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 18411", "frDocumentNumber": "2020-06989"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'pandemic_preparedness', true, 'yea_supports', 'The memorandum provides continued federal support under the Stafford Act for governors'' use of National Guard forces to respond to COVID-19.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-03-30T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 18411 on 2020-03-30. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-04-01T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 18411 document record, 85 FR 18411', u, 'Signed March 30, 2020 and published April 1, 2020 at 85 FR 18411. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-04-01T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 18. Presidential Memorandum, 85 FR 18409 - Providing Federal Support for Governors' Use of the National Guard To Respond to COVID-19
  u := 'https://www.federalregister.gov/documents/2020/04/01/2020-06987/providing-federal-support-for-governors-use-of-the-national-guard-to-respond-to-covid-19';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 18409' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 18409',
       'Providing Federal Support for Governors'' Use of the National Guard To Respond to COVID-19',
       'Providing Federal Support for Governors'' Use of the National Guard To Respond to COVID-19',
       'Signed 2020-03-28 and published at 85 FR 18409 on 2020-04-01. Continued federal funding for National Guard forces that governors activated to respond to COVID-19, so states kept federal help paying for Guard emergency work.',
       NULL, TIMESTAMPTZ '2020-03-28T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 18409", "frDocumentNumber": "2020-06987"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'pandemic_preparedness', true, 'yea_supports', 'The memorandum provides continued federal support under the Stafford Act for governors'' use of National Guard forces to respond to COVID-19.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-03-28T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 18409 on 2020-03-28. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-04-01T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 18409 document record, 85 FR 18409', u, 'Signed March 28, 2020 and published April 1, 2020 at 85 FR 18409. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-04-01T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 19. Presidential Memorandum, 85 FR 16997 - Providing Federal Support for Governors' Use of the National Guard To Respond to COVID-19
  u := 'https://www.federalregister.gov/documents/2020/03/26/2020-06476/providing-federal-support-for-governors-use-of-the-national-guard-to-respond-to-covid-19';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 16997' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 16997',
       'Providing Federal Support for Governors'' Use of the National Guard To Respond to COVID-19',
       'Providing Federal Support for Governors'' Use of the National Guard To Respond to COVID-19',
       'Signed 2020-03-22 and published at 85 FR 16997 on 2020-03-26. Continued federal funding for National Guard forces that governors activated to respond to COVID-19, so states kept federal help paying for Guard emergency work.',
       NULL, TIMESTAMPTZ '2020-03-22T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 16997", "frDocumentNumber": "2020-06476"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'pandemic_preparedness') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'pandemic_preparedness', true, 'yea_supports', 'The memorandum provides continued federal support under the Stafford Act for governors'' use of National Guard forces to respond to COVID-19.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-03-22T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 16997 on 2020-03-22. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-03-26T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 16997 document record, 85 FR 16997', u, 'Signed March 22, 2020 and published March 26, 2020 at 85 FR 16997. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-03-26T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 20. Presidential Memorandum, 85 FR 16995 - Delegation of Functions Under 31 U.S.C. 5302
  u := 'https://www.federalregister.gov/documents/2020/03/25/2020-06398/delegation-of-functions-under-31-usc-5302';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 16995' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 16995',
       'Delegation of Functions Under 31 U.S.C. 5302',
       'Delegation of Functions Under 31 U.S.C. 5302',
       'Signed 2020-03-20 and published at 85 FR 16995 on 2020-03-25. Delegation of Functions Under 31 U.S.C. 5302',
       NULL, TIMESTAMPTZ '2020-03-20T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 16995", "frDocumentNumber": "2020-06398"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-03-20T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 16995 on 2020-03-20. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-03-25T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 16995 document record, 85 FR 16995', u, 'Signed March 20, 2020 and published March 25, 2020 at 85 FR 16995. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-03-25T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 21. Presidential Memorandum, 85 FR 13719 - Regarding the Acquisition of StayNTouch, Inc. by Beijing Shiji Information Technology Co., Ltd.
  u := 'https://www.federalregister.gov/documents/2020/03/10/2020-05011/regarding-the-acquisition-of-stayntouch-inc-by-beijing-shiji-information-technology-co-ltd';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 13719' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 13719',
       'Regarding the Acquisition of StayNTouch, Inc. by Beijing Shiji Information Technology Co., Ltd.',
       'Regarding the Acquisition of StayNTouch, Inc. by Beijing Shiji Information Technology Co., Ltd.',
       'Signed 2020-03-06 and published at 85 FR 13719 on 2020-03-10. Blocked Beijing Shiji Information Technology''s purchase of StayNTouch and ordered the Chinese company to sell off all its interests in StayNTouch within 120 days, citing national security.',
       NULL, TIMESTAMPTZ '2020-03-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 13719", "frDocumentNumber": "2020-05011"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'china_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'china_policy', true, 'yea_supports', 'The order prohibits the acquisition of StayNTouch by Beijing Shiji Information Technology and requires the purchaser to divest all interests in StayNTouch and its assets.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-03-06T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 13719 on 2020-03-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-03-10T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 13719 document record, 85 FR 13719', u, 'Signed March 6, 2020 and published March 10, 2020 at 85 FR 13719. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-03-10T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 22. Presidential Memorandum, 85 FR 13469 - Delegation of Authority to Re-establish the Presidential Advisory Council on Combating Antibiotic- Resistant Bacteria
  u := 'https://www.federalregister.gov/documents/2020/03/06/2020-04809/delegation-of-authority-to-re-establish-the-presidential-advisory-council-on-combating-antibiotic-';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 13469' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 13469',
       'Delegation of Authority to Re-establish the Presidential Advisory Council on Combating Antibiotic- Resistant Bacteria',
       'Delegation of Authority to Re-establish the Presidential Advisory Council on Combating Antibiotic- Resistant Bacteria',
       'Signed 2020-03-03 and published at 85 FR 13469 on 2020-03-06. Delegation of Authority to Re-establish the Presidential Advisory Council on Combating Antibiotic- Resistant Bacteria',
       NULL, TIMESTAMPTZ '2020-03-03T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 13469", "frDocumentNumber": "2020-04809"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-03-03T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 13469 on 2020-03-03. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-03-06T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 13469 document record, 85 FR 13469', u, 'Signed March 3, 2020 and published March 6, 2020 at 85 FR 13469. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-03-06T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 23. Presidential Memorandum, 85 FR 13717 - Delegation of Certain Functions and Authorities Under the National Defense Authorization Act for Fiscal Year 2020
  u := 'https://www.federalregister.gov/documents/2020/03/09/2020-04926/delegation-of-certain-functions-and-authorities-under-the-national-defense-authorization-act-for';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 13717' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 13717',
       'Delegation of Certain Functions and Authorities Under the National Defense Authorization Act for Fiscal Year 2020',
       'Delegation of Certain Functions and Authorities Under the National Defense Authorization Act for Fiscal Year 2020',
       'Signed 2020-02-21 and published at 85 FR 13717 on 2020-03-09. Delegation of Certain Functions and Authorities Under the National Defense Authorization Act for Fiscal Year 2020',
       NULL, TIMESTAMPTZ '2020-02-21T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 13717", "frDocumentNumber": "2020-04926"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-02-21T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 13717 on 2020-02-21. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-03-09T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 13717 document record, 85 FR 13717', u, 'Signed February 21, 2020 and published March 9, 2020 at 85 FR 13717. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-03-09T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 24. Presidential Memorandum, 85 FR 8129 - Sequestration Order for Fiscal Year 2021 Pursuant to Section 251A of the Balanced Budget and Emergency Deficit Control Act, as Amended
  u := 'https://www.federalregister.gov/documents/2020/02/13/2020-03044/sequestration-order-for-fiscal-year-2021-pursuant-to-section-251a-of-the-balanced-budget-and';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 8129' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 8129',
       'Sequestration Order for Fiscal Year 2021 Pursuant to Section 251A of the Balanced Budget and Emergency Deficit Control Act, as Amended',
       'Sequestration Order for Fiscal Year 2021 Pursuant to Section 251A of the Balanced Budget and Emergency Deficit Control Act, as Amended',
       'Signed 2020-02-10 and published at 85 FR 8129 on 2020-02-13. Sequestration Order for Fiscal Year 2021 Pursuant to Section 251A of the Balanced Budget and Emergency Deficit Control Act, as Amended',
       NULL, TIMESTAMPTZ '2020-02-10T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 8129", "frDocumentNumber": "2020-03044"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-02-10T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 8129 on 2020-02-10. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-02-13T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 8129 document record, 85 FR 8129', u, 'Signed February 10, 2020 and published February 13, 2020 at 85 FR 8129. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-02-13T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 25. Presidential Memorandum, 85 FR 10033 - Delegation of Certain Authority Under the Federal Service Labor-Management Relations Statute
  u := 'https://www.federalregister.gov/documents/2020/02/21/2020-03578/delegation-of-certain-authority-under-the-federal-service-labor-management-relations-statute';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 10033' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 10033',
       'Delegation of Certain Authority Under the Federal Service Labor-Management Relations Statute',
       'Delegation of Certain Authority Under the Federal Service Labor-Management Relations Statute',
       'Signed 2020-01-29 and published at 85 FR 10033 on 2020-02-21. Let the Secretary of Defense exclude Defense Department agencies or units from the federal labor law that gives civilian employees collective bargaining rights.',
       NULL, TIMESTAMPTZ '2020-01-29T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 10033", "frDocumentNumber": "2020-03578"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'union_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'union_rights', true, 'yea_opposes', 'The memorandum delegates authority under 5 U.S.C. 7103(b) to issue orders excluding Department of Defense agencies or subdivisions from Federal Service Labor-Management Relations Statute coverage. Recorded as opposes on union_rights, as with Executive Order 14251.', u);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'strong_defense') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'strong_defense', false, 'yea_supports', 'Section 1 states that the Department of Defense requires maximum flexibility and should not be forced to sacrifice its national security mission where collective bargaining is incompatible with its missions.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-01-29T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 10033 on 2020-01-29. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-02-21T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 10033 document record, 85 FR 10033', u, 'Signed January 29, 2020 and published February 21, 2020 at 85 FR 10033. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-02-21T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 26. Presidential Memorandum, 85 FR 6731 - Presidential Determination on Waiving a Restriction on United States Assistance to Bolivia Under Section 706 of the Foreign Relations Authorization Act, Fiscal Year 2003
  u := 'https://www.federalregister.gov/documents/2020/02/06/2020-02473/presidential-determination-on-waiving-a-restriction-on-united-states-assistance-to-bolivia-under';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 85 FR 6731' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 85 FR 6731',
       'Presidential Determination on Waiving a Restriction on United States Assistance to Bolivia Under Section 706 of the Foreign Relations Authorization Act, Fiscal Year 2003',
       'Presidential Determination on Waiving a Restriction on United States Assistance to Bolivia Under Section 706 of the Foreign Relations Authorization Act, Fiscal Year 2003',
       'Signed 2020-01-06 and published at 85 FR 6731 on 2020-02-06. Presidential Determination on Waiving a Restriction on United States Assistance to Bolivia Under Section 706 of the Foreign Relations Authorization Act, Fiscal Year 2003',
       NULL, TIMESTAMPTZ '2020-01-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "85 FR 6731", "frDocumentNumber": "2020-02473"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2020-01-06T00:00:00Z', u, 'Signed Presidential Memorandum, 85 FR 6731 on 2020-01-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2020-02-06T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 85 FR 6731 document record, 85 FR 6731', u, 'Signed January 6, 2020 and published February 6, 2020 at 85 FR 6731. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2020-02-06T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 27. Proclamation 9974 - To Take Certain Actions Under the African Growth and Opportunity Act and for Other Purposes
  u := 'https://www.federalregister.gov/documents/2019/12/30/2019-28285/to-take-certain-actions-under-the-african-growth-and-opportunity-act-and-for-other-purposes';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 9974' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9974',
       'To Take Certain Actions Under the African Growth and Opportunity Act and for Other Purposes',
       'To Take Certain Actions Under the African Growth and Opportunity Act and for Other Purposes',
       'Signed 2019-12-26 and published at 84 FR 72187 on 2019-12-30. To Take Certain Actions Under the African Growth and Opportunity Act and for Other Purposes',
       NULL, TIMESTAMPTZ '2019-12-26T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation": "9974", "frCitation": "84 FR 72187", "frDocumentNumber": "2019-28285"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2019-12-26T00:00:00Z', u, 'Signed Proclamation 9974 on 2019-12-26. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2019-12-30T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Proclamation 9974 document record, 84 FR 72187', u, 'Signed December 26, 2019 and published December 30, 2019 at 84 FR 72187. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2019-12-30T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 28. Presidential Memorandum, 84 FR 64699 - Ocean Mapping of the United States Exclusive Economic Zone and the Shoreline and Nearshore of Alaska
  u := 'https://www.federalregister.gov/documents/2019/11/22/2019-25618/ocean-mapping-of-the-united-states-exclusive-economic-zone-and-the-shoreline-and-nearshore-of-alaska';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 84 FR 64699' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 84 FR 64699',
       'Ocean Mapping of the United States Exclusive Economic Zone and the Shoreline and Nearshore of Alaska',
       'Ocean Mapping of the United States Exclusive Economic Zone and the Shoreline and Nearshore of Alaska',
       'Signed 2019-11-19 and published at 84 FR 64699 on 2019-11-22. Ocean Mapping of the United States Exclusive Economic Zone and the Shoreline and Nearshore of Alaska',
       NULL, TIMESTAMPTZ '2019-11-19T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "84 FR 64699", "frDocumentNumber": "2019-25618"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2019-11-19T00:00:00Z', u, 'Signed Presidential Memorandum, 84 FR 64699 on 2019-11-19. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2019-11-22T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 84 FR 64699 document record, 84 FR 64699', u, 'Signed November 19, 2019 and published November 22, 2019 at 84 FR 64699. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2019-11-22T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 29. Presidential Memorandum, 84 FR 63789 - Delegation of Removal Authority Over the Federal Service Impasses Panel
  u := 'https://www.federalregister.gov/documents/2019/11/18/2019-25118/delegation-of-removal-authority-over-the-federal-service-impasses-panel';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 84 FR 63789' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 84 FR 63789',
       'Delegation of Removal Authority Over the Federal Service Impasses Panel',
       'Delegation of Removal Authority Over the Federal Service Impasses Panel',
       'Signed 2019-11-12 and published at 84 FR 63789 on 2019-11-18. Delegation of Removal Authority Over the Federal Service Impasses Panel',
       NULL, TIMESTAMPTZ '2019-11-12T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "84 FR 63789", "frDocumentNumber": "2019-25118"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2019-11-12T00:00:00Z', u, 'Signed Presidential Memorandum, 84 FR 63789 on 2019-11-12. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2019-11-18T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 84 FR 63789 document record, 84 FR 63789', u, 'Signed November 12, 2019 and published November 18, 2019 at 84 FR 63789. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2019-11-18T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 30. Presidential Memorandum, 84 FR 65903 - Presidential Determination on Refugee Admissions for Fiscal Year 2020
  u := 'https://www.federalregister.gov/documents/2019/11/29/2019-26082/presidential-determination-on-refugee-admissions-for-fiscal-year-2020';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 84 FR 65903' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 84 FR 65903',
       'Presidential Determination on Refugee Admissions for Fiscal Year 2020',
       'Presidential Determination on Refugee Admissions for Fiscal Year 2020',
       'Signed 2019-11-01 and published at 84 FR 65903 on 2019-11-29. Set the fiscal year 2020 refugee admissions ceiling at up to 18,000.',
       NULL, TIMESTAMPTZ '2019-11-01T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "84 FR 65903", "frDocumentNumber": "2019-26082"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'immig_legal') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'immig_legal', true, 'yea_opposes', 'The determination authorizes the admission of up to 18,000 refugees during fiscal year 2020. Recorded as opposes on immig_legal, matching how the fiscal year 2021 ceiling of up to 15,000 was recorded.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2019-11-01T00:00:00Z', u, 'Signed Presidential Memorandum, 84 FR 65903 on 2019-11-01. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2019-11-29T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 84 FR 65903 document record, 84 FR 65903', u, 'Signed November 1, 2019 and published November 29, 2019 at 84 FR 65903. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2019-11-29T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 31. Proclamation 9955 - To Modify Duty-Free Treatment Under the Generalized System of Preferences and for Other Purposes
  u := 'https://www.federalregister.gov/documents/2019/10/31/2019-24008/to-modify-duty-free-treatment-under-the-generalized-system-of-preferences-and-for-other-purposes';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 9955' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('proclamation', NULL, 'executive', 'Proclamation 9955',
       'To Modify Duty-Free Treatment Under the Generalized System of Preferences and for Other Purposes',
       'To Modify Duty-Free Treatment Under the Generalized System of Preferences and for Other Purposes',
       'Signed 2019-10-25 and published at 84 FR 58567 on 2019-10-31. To Modify Duty-Free Treatment Under the Generalized System of Preferences and for Other Purposes',
       NULL, TIMESTAMPTZ '2019-10-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"proclamation": "9955", "frCitation": "84 FR 58567", "frDocumentNumber": "2019-24008"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2019-10-25T00:00:00Z', u, 'Signed Proclamation 9955 on 2019-10-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2019-10-31T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Proclamation 9955 document record, 84 FR 58567', u, 'Signed October 25, 2019 and published October 31, 2019 at 84 FR 58567. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2019-10-31T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 32. Presidential Memorandum, 84 FR 59917 - Presidential Determination Pursuant to Section 1245(d)(4)(B) and (C) of the National Defense Authorization Act for Fiscal Year 2012
  u := 'https://www.federalregister.gov/documents/2019/11/07/2019-24425/presidential-determination-pursuant-to-section-1245d4b-and-c-of-the-national-defense-authorization';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 84 FR 59917' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 84 FR 59917',
       'Presidential Determination Pursuant to Section 1245(d)(4)(B) and (C) of the National Defense Authorization Act for Fiscal Year 2012',
       'Presidential Determination Pursuant to Section 1245(d)(4)(B) and (C) of the National Defense Authorization Act for Fiscal Year 2012',
       'Signed 2019-10-25 and published at 84 FR 59917 on 2019-11-07. Found that oil supplies from countries other than Iran are sufficient to allow a significant cut in purchases of Iranian oil, keeping the basis for sanctions on Iran''s oil sales in place, as earlier determinations also found.',
       NULL, TIMESTAMPTZ '2019-10-25T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "84 FR 59917", "frDocumentNumber": "2019-24425"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'iran_policy') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'iran_policy', true, 'yea_supports', 'The determination finds, as earlier determinations also found, that there is a sufficient supply of petroleum and petroleum products from countries other than Iran to permit a significant reduction in the volume purchased from Iran. This sustains pressure on Iran''s oil revenue, recorded as advances on iran_policy.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2019-10-25T00:00:00Z', u, 'Signed Presidential Memorandum, 84 FR 59917 on 2019-10-25. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2019-11-07T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 84 FR 59917 document record, 84 FR 59917', u, 'Signed October 25, 2019 and published November 7, 2019 at 84 FR 59917. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2019-11-07T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 33. Presidential Memorandum, 84 FR 59519 - Presidential Determination and Certification With Respect to the Child Soldiers Prevention Act of 2008
  u := 'https://www.federalregister.gov/documents/2019/11/04/2019-24195/presidential-determination-and-certification-with-respect-to-the-child-soldiers-prevention-act-of';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 84 FR 59519' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 84 FR 59519',
       'Presidential Determination and Certification With Respect to the Child Soldiers Prevention Act of 2008',
       'Presidential Determination and Certification With Respect to the Child Soldiers Prevention Act of 2008',
       'Signed 2019-10-18 and published at 84 FR 59519 on 2019-11-04. Presidential Determination and Certification With Respect to the Child Soldiers Prevention Act of 2008',
       NULL, TIMESTAMPTZ '2019-10-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "84 FR 59519", "frDocumentNumber": "2019-24195"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2019-10-18T00:00:00Z', u, 'Signed Presidential Memorandum, 84 FR 59519 on 2019-10-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2019-11-04T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 84 FR 59519 document record, 84 FR 59519', u, 'Signed October 18, 2019 and published November 4, 2019 at 84 FR 59519. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2019-11-04T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 34. Presidential Memorandum, 84 FR 59521 - Presidential Determination With Respect to the Efforts of Foreign Governments Regarding Trafficking in Persons
  u := 'https://www.federalregister.gov/documents/2019/11/04/2019-24196/presidential-determination-with-respect-to-the-efforts-of-foreign-governments-regarding-trafficking';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 84 FR 59521' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 84 FR 59521',
       'Presidential Determination With Respect to the Efforts of Foreign Governments Regarding Trafficking in Persons',
       'Presidential Determination With Respect to the Efforts of Foreign Governments Regarding Trafficking in Persons',
       'Signed 2019-10-18 and published at 84 FR 59521 on 2019-11-04. Presidential Determination With Respect to the Efforts of Foreign Governments Regarding Trafficking in Persons',
       NULL, TIMESTAMPTZ '2019-10-18T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "84 FR 59521", "frDocumentNumber": "2019-24196"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2019-10-18T00:00:00Z', u, 'Signed Presidential Memorandum, 84 FR 59521 on 2019-10-18. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2019-11-04T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 84 FR 59521 document record, 84 FR 59521', u, 'Signed October 18, 2019 and published November 4, 2019 at 84 FR 59521. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2019-11-04T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 35. Presidential Memorandum, 84 FR 56095 - Executive Orders 13836, 13837, and 13839
  u := 'https://www.federalregister.gov/documents/2019/10/21/2019-23021/executive-orders-13836-13837-and-13839';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 84 FR 56095' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 84 FR 56095',
       'Executive Orders 13836, 13837, and 13839',
       'Executive Orders 13836, 13837, and 13839',
       'Signed 2019-10-11 and published at 84 FR 56095 on 2019-10-21. After a court injunction was lifted, told agencies still bargaining with federal unions to follow the 2018 collective bargaining orders, while letting agreements signed during the injunction stand.',
       NULL, TIMESTAMPTZ '2019-10-11T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "84 FR 56095", "frDocumentNumber": "2019-23021"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'union_rights') THEN
      INSERT INTO vr_measure_issues
        (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
      VALUES (m_id, 'union_rights', true, 'yea_opposes', 'The memorandum says agencies that remain engaged in collective bargaining negotiations shall comply with the terms of Executive Orders 13836, 13837 and 13839, which Executive Order 13836 is recorded as opposing on union_rights, while agencies adhere to agreements executed while the injunction was in effect.', u);
    END IF;
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2019-10-11T00:00:00Z', u, 'Signed Presidential Memorandum, 84 FR 56095 on 2019-10-11. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2019-10-21T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 84 FR 56095 document record, 84 FR 56095', u, 'Signed October 11, 2019 and published October 21, 2019 at 84 FR 56095. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2019-10-21T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 36. Presidential Memorandum, 84 FR 52353 - Delegation of Functions and Authorities Under the Better Utilization of Investments Leading to Development Act of 2018
  u := 'https://www.federalregister.gov/documents/2019/10/01/2019-21504/delegation-of-functions-and-authorities-under-the-better-utilization-of-investments-leading-to';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 84 FR 52353' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 84 FR 52353',
       'Delegation of Functions and Authorities Under the Better Utilization of Investments Leading to Development Act of 2018',
       'Delegation of Functions and Authorities Under the Better Utilization of Investments Leading to Development Act of 2018',
       'Signed 2019-09-24 and published at 84 FR 52353 on 2019-10-01. Delegation of Functions and Authorities Under the Better Utilization of Investments Leading to Development Act of 2018',
       NULL, TIMESTAMPTZ '2019-09-24T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "84 FR 52353", "frDocumentNumber": "2019-21504"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2019-09-24T00:00:00Z', u, 'Signed Presidential Memorandum, 84 FR 52353 on 2019-09-24. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2019-10-01T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 84 FR 52353 document record, 84 FR 52353', u, 'Signed September 24, 2019 and published October 1, 2019 at 84 FR 52353. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2019-10-01T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 37. Presidential Memorandum, 84 FR 48227 - Providing an Order of Secession Within the Council on Environmental Quality
  u := 'https://www.federalregister.gov/documents/2019/09/12/2019-19930/providing-an-order-of-secession-within-the-council-on-environmental-quality';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 84 FR 48227' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 84 FR 48227',
       'Providing an Order of Secession Within the Council on Environmental Quality',
       'Providing an Order of Secession Within the Council on Environmental Quality',
       'Signed 2019-09-06 and published at 84 FR 48227 on 2019-09-12. Providing an Order of Secession Within the Council on Environmental Quality',
       NULL, TIMESTAMPTZ '2019-09-06T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "84 FR 48227", "frDocumentNumber": "2019-19930"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2019-09-06T00:00:00Z', u, 'Signed Presidential Memorandum, 84 FR 48227 on 2019-09-06. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2019-09-12T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 84 FR 48227 document record, 84 FR 48227', u, 'Signed September 6, 2019 and published September 12, 2019 at 84 FR 48227. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2019-09-12T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 38. Presidential Memorandum, 84 FR 44679 - Presidential Determination on Major Drug Transit or Major Illicit Drug Producing Countries for Fiscal Year 2020
  u := 'https://www.federalregister.gov/documents/2019/08/27/2019-18595/presidential-determination-on-major-drug-transit-or-major-illicit-drug-producing-countries-for';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 84 FR 44679' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 84 FR 44679',
       'Presidential Determination on Major Drug Transit or Major Illicit Drug Producing Countries for Fiscal Year 2020',
       'Presidential Determination on Major Drug Transit or Major Illicit Drug Producing Countries for Fiscal Year 2020',
       'Signed 2019-08-08 and published at 84 FR 44679 on 2019-08-27. Presidential Determination on Major Drug Transit or Major Illicit Drug Producing Countries for Fiscal Year 2020',
       NULL, TIMESTAMPTZ '2019-08-08T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "84 FR 44679", "frDocumentNumber": "2019-18595"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2019-08-08T00:00:00Z', u, 'Signed Presidential Memorandum, 84 FR 44679 on 2019-08-08. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2019-08-27T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 84 FR 44679 document record, 84 FR 44679', u, 'Signed August 8, 2019 and published August 27, 2019 at 84 FR 44679. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2019-08-27T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

  -- 39. Presidential Memorandum, 84 FR 43035 - Designation of the Federative Republic of Brazil as a Major Non-NATO Ally
  u := 'https://www.federalregister.gov/documents/2019/08/19/2019-17998/designation-of-the-federative-republic-of-brazil-as-a-major-non-nato-ally';
  SELECT id INTO m_id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 84 FR 43035' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures
      (measure_type, congress, chamber, number, title, short_title, summary,
       parent_id, introduced_at, sponsor_id, status, source_url, source_label, external_ids)
    VALUES
      ('memorandum', NULL, 'executive', 'Presidential Memorandum, 84 FR 43035',
       'Designation of the Federative Republic of Brazil as a Major Non-NATO Ally',
       'Designation of the Federative Republic of Brazil as a Major Non-NATO Ally',
       'Signed 2019-07-31 and published at 84 FR 43035 on 2019-08-19. Designation of the Federative Republic of Brazil as a Major Non-NATO Ally',
       NULL, TIMESTAMPTZ '2019-07-31T00:00:00Z', NULL, 'enacted',
       u, 'Federal Register',
       '{"frCitation": "84 FR 43035", "frDocumentNumber": "2019-17998"}'::jsonb)
    RETURNING id INTO m_id;
  END IF;
  IF m_id IS NOT NULL THEN
    INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
    VALUES (m_id, 'trump', 'issued', true, TIMESTAMPTZ '2019-07-31T00:00:00Z', u, 'Signed Presidential Memorandum, 84 FR 43035 on 2019-07-31. Sole authorship.')
    ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
    SELECT id INTO pos FROM vr_positions WHERE measure_id = m_id AND politician_id = 'trump' AND action_type = 'issued' LIMIT 1;
    INSERT INTO vr_exec_action_status (position_id, status, effective_at, authority, source_label, source_url, note)
    SELECT pos, 'in_force', TIMESTAMPTZ '2019-08-19T00:00:00Z', 'Issued by the President and published in the Federal Register', 'Federal Register — Presidential Memorandum, 84 FR 43035 document record, 84 FR 43035', u, 'Signed July 31, 2019 and published August 19, 2019 at 84 FR 43035. The register''s disposition record for proclamations and memoranda carries no disposition notes, so later presidential documents were read directly for any revocation. This describes the document''s status in the register and is not a statement about any challenge to it.'
     WHERE NOT EXISTS (SELECT 1 FROM vr_exec_action_status WHERE position_id = pos AND status = 'in_force' AND effective_at = TIMESTAMPTZ '2019-08-19T00:00:00Z')
       AND pos IS NOT NULL;
  END IF;

END $$;
